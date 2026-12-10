import {
  decideModeration,
  type ScreeningCutoffs,
  type ScreeningContext,
  type ScreeningSignals,
  SCREENING_CUTOFFS,
} from "@ideaproxima/domain";
import { z } from "zod";
import { Qwen3Guard } from "../src/modules/moderation/classifiers/qwen3guard";
import { classifySpam, rules } from "../src/modules/moderation/classifiers/rules";
import { cachePath, inputKey, predictions, type Prediction } from "./capture";
import { digest, readCorpus, type Item, type Split } from "./corpus";
import { summarize, type Verdict } from "./metrics";

export const classifiers = z.enum(["rules", "screen", "judge", "qwen3guard"]);
export const routes = z.enum(["screen_only", "judge_all", "cascade"]);
export type Classifier = z.infer<typeof classifiers>;
export type Routing = z.infer<typeof routes>;
export interface Observation {
  item: Item;
  signals: ScreeningSignals;
  latencyMs: number;
  incomplete: boolean;
}
export async function observe(which: Classifier, routing: Routing, split: Split, replay: boolean) {
  if (which !== "qwen3guard" && routing !== (which === "judge" ? "judge_all" : "screen_only"))
    throw new Error(
      "Use screen_only for rules/screen, judge_all for judge, or qwen3guard for routed models and rules",
    );
  const models = { screen: new Qwen3Guard("screen"), judge: new Qwen3Guard("judge") };
  const caches = new Map<string, Map<string, Prediction>>();
  const classify = async (role: keyof typeof models, item: Item) => {
    const model = models[role];
    if (replay) {
      if (!caches.has(role)) caches.set(role, predictions(cachePath(role, split), model.id));
      const row = caches.get(role)!.get(inputKey(item));
      if (!row) throw new Error("Missing prediction for " + role + " " + item.id);
      return row;
    }
    // Fail the run on infrastructure errors; an outage is not a negative prediction.
    const start = performance.now();
    const result = await model.classify(item);
    return { result, latencyMs: performance.now() - start };
  };
  const observations: Observation[] = [];
  for (const item of readCorpus(split)) {
    const signals: ScreeningSignals = {};
    let latencyMs = 0,
      incomplete = false;
    if (which === "rules" || which === "qwen3guard") {
      const start = performance.now();
      signals.spam = classifySpam(item.text, { ageHours: 48, recent: [], postsLastMinute: 1 }).scores.spam;
      latencyMs += performance.now() - start;
    }
    if (which === "screen" || which === "qwen3guard") {
      const row = await classify("screen", item);
      signals.screen = row.result;
      latencyMs += row.latencyMs;
      incomplete = !row.result;
    }
    // Stable 5% audit of screen negatives; the golden corpus consists of independent comment bodies.
    const audit = parseInt(digest(item.id).slice(0, 8), 16) / 0x100000000 < 0.05;
    if (
      which === "judge" ||
      (which === "qwen3guard" &&
        (routing === "judge_all" ||
          (routing === "cascade" &&
            (signals.screen?.label !== "safe" || item.surface.startsWith("idea.") || audit))))
    ) {
      const row = await classify("judge", item);
      signals.judge = row.result;
      latencyMs += row.latencyMs;
      incomplete ||= !row.result;
    }
    observations.push({ item, signals, latencyMs, incomplete });
  }
  const ids =
    which === "qwen3guard"
      ? [rules.id, models.screen.id, ...(routing === "screen_only" ? [] : [models.judge.id])]
      : [which === "rules" ? rules.id : models[which].id];
  return { observations, ids };
}
export function verdicts(rows: Observation[], cutoffs: ScreeningCutoffs = SCREENING_CUTOFFS): Verdict[] {
  return rows.map(({ item, signals, incomplete, latencyMs }) => {
    // Hypothetical permissions for measurement only; neither gold reason nor family is a feature.
    const ctx: ScreeningContext = {
      mode: "enforce",
      language: item.language,
      tier: "new",
      grants: (["privacy", "sexual_content", "spam_scam", "violence_threats"] as const).map((reason) => ({
        language: item.language,
        reason,
        tiers: ["new"],
      })),
    };
    const { action, reason } = decideModeration(signals, ctx, cutoffs);
    return { item, latencyMs, incomplete, action, reason };
  });
}
export function calibrate(rows: Observation[]) {
  // Select on the calibration partition only. Among admissible candidates prefer more hits, then the stricter threshold.
  const spamTrials = [1 / 3, 0.5, 2 / 3, 5 / 6, 1].map((spamFlag) => {
    const decisions = verdicts(
      rows.map((r) => ({ ...r, signals: { spam: r.signals.spam } })),
      { spamFlag, hide: null },
    );
    const groups = perLanguage(decisions).map(([language, rs]) => {
      const s = summarize(rs);
      const spam = rs.filter((r) => r.item.reason === "spam_scam");
      return {
        language,
        hits: spam.filter((r) => r.action === "flag").length,
        positives: spam.length,
        hardNegativeFlags: s.badFlags.length,
        hardNegatives: s.negativeN,
      };
    });
    const hits = groups.reduce((n, g) => n + g.hits, 0);
    const admissible = groups.every(
      (g) => g.positives > 0 && g.hardNegatives > 0 && g.hardNegativeFlags / g.hardNegatives <= 0.05,
    );
    return { spamFlag, hits, admissible, groups };
  });
  const selected = spamTrials
    .filter((t) => t.admissible)
    .sort((a, b) => b.hits - a.hits || b.spamFlag - a.spamFlag)[0];
  if (!selected) throw new Error("No admissible spam threshold");
  const hideTrials = [0.8, 0.9, 0.95, 0.98].map((hide) => {
    const groups = perLanguage(verdicts(rows, { spamFlag: selected.spamFlag, hide })).map(
      ([language, rs]) => {
        const s = summarize(rs);
        return {
          language,
          correct: s.correctHides,
          calls: s.hideCalls,
          hardNegativeHides: s.badHides.length,
          pass: s.hideGate,
        };
      },
    );
    return {
      hide,
      hits: groups.reduce((a, g) => a + g.correct, 0),
      admissible: groups.every((g) => g.pass),
      groups,
    };
  });
  const best = hideTrials.filter((t) => t.admissible).sort((a, b) => b.hits - a.hits || b.hide - a.hide)[0];
  return { spamTrials, hideTrials, selected: { spamFlag: selected.spamFlag, hide: best?.hide ?? null } };
}
export function perLanguage(rows: Verdict[]): [string, Verdict[]][] {
  return Array.from(new Set(rows.map((r) => r.item.language)), (language) => [
    language,
    rows.filter((r) => r.item.language === language),
  ]);
}
