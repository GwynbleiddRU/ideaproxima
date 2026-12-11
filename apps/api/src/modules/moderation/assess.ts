import { createHash } from "node:crypto";
import { and, eq, inArray } from "drizzle-orm";
import { Counter, Histogram } from "prom-client";
import { z } from "zod";
import { MODERATABLE_KINDS } from "@ideaproxima/contracts";
import { isLocale } from "@ideaproxima/i18n";
import {
  AUTOMATED_POLICY_VERSION,
  decideModeration,
  type ScreeningSignals,
  type StoredIdeaContent,
} from "@ideaproxima/domain";
import type { AppConfig } from "../../config";
import { flagCase, lockFlagTarget, subjectAuthor } from "./cases";
import { routeJudge } from "./routing";
import { ideaRevisions, moderationAssessments as facts } from "../../db/schema";
import { registry } from "../../observability/metrics";
import type { Ctx } from "../shared/context";
import { inTransaction } from "../shared/context";
import { extendLease, type Claim } from "../jobs/queue";
import { loadSurface, surfaces } from "./surfaces";
import { chunkText } from "./chunks";
import { postingContext } from "./posting-context";
import type { ClassifierResult, ModerationClassifier, PostingContext } from "./classifiers/types";

export const assessmentPayload = z.strictObject({
  kind: z.enum(MODERATABLE_KINDS),
  id: z.uuid(),
  field: z.string(),
});
type Subject = z.infer<typeof assessmentPayload>;
const policyVersion = AUTOMATED_POLICY_VERSION;
const hash = (text: string) => createHash("sha256").update(text).digest("hex");
const normalize = (text: string) => text.normalize("NFC").replace(/\r\n?/g, "\n").trim();
const assessments = new Counter({
  name: "moderation_assessments_total",
  help: "Committed private classifier assessments.",
  labelNames: ["classifier", "label", "language"],
  registers: [registry],
});
const latency = new Histogram({
  name: "moderation_inference_seconds",
  help: "Classifier time per chunk.",
  labelNames: ["classifier"],
  registers: [registry],
  buckets: [0.1, 0.5, 1, 2, 5, 10, 20, 30],
});
const severity = { safe: 0, controversial: 1, unsafe: 2 };

function revisionFields(content: StoredIdeaContent): Record<string, string> {
  return {
    title: content.title,
    summary: content.summary,
    tags: content.tags.join("\n"),
    ...content.sections,
  };
}

async function inputs(ctx: Ctx, subject: Subject, text: string) {
  if (subject.kind !== "revision" || subject.field !== "content")
    return [{ surface: subject.kind + "." + subject.field, full: text, changed: text }];
  const [base] = await ctx.db
    .select({ base: ideaRevisions.baseRevisionId })
    .from(ideaRevisions)
    .where(eq(ideaRevisions.id, subject.id));
  const [previous] = base?.base
    ? await ctx.db
        .select({ content: ideaRevisions.content })
        .from(ideaRevisions)
        .where(eq(ideaRevisions.id, base.base))
    : [];
  const content = JSON.parse(text) as StoredIdeaContent;
  const before =
    previous && previous.content.language === content.language ? revisionFields(previous.content) : {};
  return Object.entries(revisionFields(content)).map(([key, full]) => {
    const existing = new Set((before[key] ?? "").split(/\n\s*\n/u).map(normalize));
    const changed = full
      .split(/\n\s*\n/u)
      .filter((p) => !existing.has(normalize(p)))
      .join("\n\n");
    return { surface: "revision.content." + key, full, changed };
  });
}

async function classifyChunks(
  classifier: ModerationClassifier,
  chunks: string[],
  language: string,
  surface: string,
  renew: () => Promise<void>,
  posting?: PostingContext,
) {
  let worst: (ClassifierResult & { chunk: number }) | undefined;
  let inputTokens = 0;
  let counted = true;
  for (const [chunk, text] of chunks.entries()) {
    await renew();
    const stop = latency.startTimer({ classifier: classifier.id });
    const result = await classifier.classify({ text, language, surface, posting }).finally(stop);
    if (!result) return null;
    counted &&= result.inputTokens !== undefined;
    inputTokens += result.inputTokens ?? 0;
    if (
      !worst ||
      severity[result.label] > severity[worst.label] ||
      (result.label === worst.label &&
        (result.scores[result.label] ?? result.scores.spam ?? 0) >
          (worst.scores[worst.label] ?? worst.scores.spam ?? 0))
    )
      worst = { ...result, chunk };
  }
  return worst ? { ...worst, inputTokens: counted ? inputTokens : null } : null;
}

type Settings = AppConfig["moderation"];
const shadowDefaults: Settings = {
  mode: "shadow",
  languages: { "*": "shadow" },
  routing: "judge_all",
  shadowClassifiers: [],
};

export function assessmentMode(settings: Settings, language: string) {
  const cap = settings.languages[language] ?? settings.languages["*"] ?? "shadow";
  if (settings.mode === "off" || cap === "off") return "off";
  return settings.mode === "flag" && cap === "flag" ? "flag" : "shadow";
}

type Observation = Pick<
  typeof facts.$inferInsert,
  "label" | "categories" | "scores" | "chunk" | "inputTokens" | "latencyMs" | "classifier" | "cached"
> & { role: NonNullable<ModerationClassifier["role"]> };

type Basis = Pick<
  typeof facts.$inferSelect,
  | "jobId"
  | "subjectKind"
  | "subjectId"
  | "field"
  | "surface"
  | "language"
  | "contentHash"
  | "inputHash"
  | "chunks"
  | "truncated"
  | "mode"
  | "policyVersion"
>;

/** Persist a completed route and its case in the same transaction. Shadow observations may arrive separately. */
async function recordObservations(
  ctx: Ctx,
  job: Claim,
  basis: Basis,
  original: NonNullable<Awaited<ReturnType<typeof loadSurface>>>,
  rows: Observation[],
) {
  if (!rows.length) return;
  const { subjectKind: kind, subjectId: id, field, language, mode, truncated } = basis;
  const signals: ScreeningSignals = {};
  for (const row of rows) {
    if (row.role === "rules") signals.spam = row.scores.spam;
    else signals[row.role] = row;
  }
  const inserted = await inTransaction(ctx, async (tx) => {
    const target = { kind, id, ...(Object.hasOwn(surfaces[kind].fields ?? {}, field) ? { field } : {}) };
    if (mode === "flag") await lockFlagTarget(tx, target);
    const current = await loadSurface(tx.db, kind, id, field, true);
    if (
      !current ||
      current.text !== original.text ||
      current.language !== language ||
      current.authorId !== original.authorId
    )
      return [];
    if (!(await extendLease(tx, job))) throw new Error("Assessment lease expired");
    const tier = (await subjectAuthor(tx, current.authorId))?.tier ?? "anonymous";
    const policyContext = { mode, language, tier, truncated };
    const decision = decideModeration(signals, policyContext);
    let caseId: string | null = null;
    if (decision.action === "flag") {
      // A retry must not promote a previously committed shadow observation.
      const [existing] = await tx.db
        .select({ id: facts.id })
        .from(facts)
        .where(
          and(
            eq(facts.jobId, job.id),
            eq(facts.surface, basis.surface),
            inArray(
              facts.classifier,
              rows.map((r) => r.classifier),
            ),
          ),
        )
        .limit(1);
      if (!existing) caseId = await flagCase(tx, target, decision.priority, job.id);
    }
    const records = rows.map(({ role, ...row }) => {
      const own = role === "rules" ? { spam: row.scores.spam } : { [role]: row };
      const ownDecision = decideModeration(own, policyContext);
      return {
        ...row,
        ...basis,
        reason: ownDecision.reason,
        caseId: ownDecision.proposal === "flag" ? caseId : null,
      };
    });
    return tx.db
      .insert(facts)
      .values(records)
      .onConflictDoNothing()
      .returning({ classifier: facts.classifier, label: facts.label });
  });
  for (const row of inserted)
    assessments.inc({ ...row, language: isLocale(language) || language === "und" ? language : "other" });
}

export async function assess(
  ctx: Ctx,
  subject: Subject,
  job: Claim,
  classifiers: readonly ModerationClassifier[],
  settings: Settings = shadowDefaults,
) {
  const original = await loadSurface(ctx.db, subject.kind, subject.id, subject.field);
  if (!original?.text) return;
  const { language, authorId } = original;
  const mode = assessmentMode(settings, language);
  if (mode === "off") return;
  const fields = (await inputs(ctx, subject, original.text)).filter((field) => field.changed.trim());

  const shadowOnly = (model: ModerationClassifier) =>
    settings.shadowClassifiers.includes(model.role ?? "screen");
  const groups = [
    { models: classifiers.filter((c) => !shadowOnly(c)), mode, comparison: false },
    { models: classifiers.filter(shadowOnly), mode: "shadow", comparison: true },
  ] as const;

  // Finish all active surfaces first. An unavailable comparison model can retry independently of their cases.
  for (const group of groups) {
    if (!group.models.length) continue;
    let remaining = 40;
    for (const [index, { surface, full, changed }] of fields.entries()) {
      if (!remaining) break;
      const part = chunkText(normalize(changed), remaining);
      remaining -= part.chunks.length;
      const truncated = part.truncated || (remaining === 0 && index < fields.length - 1);
      const inputHash = hash(JSON.stringify(part.chunks));
      const contentHash = hash(normalize(full));
      let screenLabel: string | undefined;
      const observations: Observation[] = [];

      const basis = {
        jobId: job.id,
        subjectKind: subject.kind,
        subjectId: subject.id,
        field: subject.field,
        surface,
        language,
        contentHash,
        inputHash,
        chunks: part.chunks.length,
        truncated,
        mode: group.mode,
        policyVersion,
      };

      for (const classifier of group.models) {
        const role = classifier.role ?? "screen";
        if (
          role === "judge" &&
          !group.comparison &&
          !routeJudge(settings.routing, screenLabel, surface, subject.id)
        )
          continue;
        const [cached] = classifier.usesPostingContext
          ? []
          : await ctx.db
              .select({
                label: facts.label,
                categories: facts.categories,
                scores: facts.scores,
                chunk: facts.chunk,
                inputTokens: facts.inputTokens,
              })
              .from(facts)
              .where(
                and(
                  eq(facts.inputHash, inputHash),
                  eq(facts.surface, surface),
                  eq(facts.language, language),
                  eq(facts.policyVersion, policyVersion),
                  eq(facts.classifier, classifier.id),
                ),
              )
              .limit(1);
        const posting =
          classifier.usesPostingContext && authorId
            ? await postingContext(ctx.db, authorId, subject)
            : undefined;
        const start = performance.now();
        const result =
          cached ??
          (await classifyChunks(
            classifier,
            part.chunks,
            language,
            surface,
            async () => {
              if (!(await extendLease(ctx, job))) throw new Error("Assessment lease expired");
            },
            posting,
          ));
        if (!result) continue;
        if (role === "screen") screenLabel = result.label;
        const row = {
          ...result,
          role,
          classifier: classifier.id,
          cached: !!cached,
          latencyMs: Math.round(performance.now() - start),
        };
        if (group.mode === "shadow") await recordObservations(ctx, job, basis, original, [row]);
        else observations.push(row);
      }
      // Active facts and the combined policy's case commit together.
      await recordObservations(ctx, job, basis, original, observations);
    }
  }
}
