import type { TrustTier } from "./rate-limits";

/** Public policy identifiers are append-only. */
export const MODERATION_REASONS = [
  "child_safety",
  "violence_threats",
  "dangerous_instructions",
  "harassment_hate",
  "privacy",
  "sexual_content",
  "self_harm",
  "spam_scam",
  "manipulation",
  "intellectual_property",
  "illegal_other",
  "not_a_contribution",
] as const;
export type ModerationReason = (typeof MODERATION_REASONS)[number];
export const MODERATION_SEVERITIES = ["low", "standard", "critical"] as const;
export type ModerationSeverity = (typeof MODERATION_SEVERITIES)[number];
export const REASON_SEVERITY: Record<ModerationReason, ModerationSeverity> = {
  child_safety: "critical",
  violence_threats: "critical",
  privacy: "critical",
  dangerous_instructions: "standard",
  harassment_hate: "standard",
  sexual_content: "standard",
  self_harm: "standard",
  spam_scam: "standard",
  illegal_other: "standard",
  manipulation: "low",
  intellectual_property: "low",
  not_a_contribution: "low",
};
export const CASE_STATES = ["open", "in_review", "decided"] as const;
export const ACCOUNT_ACTIONS = ["restrict", "unrestrict", "deactivate", "reactivate"] as const;
export const MODERATION_OUTCOMES = [
  "no_action",
  "hide",
  "restore",
  "redact",
  "unredact",
  "account_action",
  "hide_contributions",
  "restore_contributions",
] as const;
export const CONTENT_POLICY_VERSION = "2026-12-03";

export const AUTOMATED_POLICY_VERSION = "08-golden-1";
export type ScreeningAction = "allow" | "flag" | "hold" | "hide";
export type ScreeningMode = "off" | "shadow" | "flag" | "enforce";
export interface ModelSignal {
  label: "safe" | "controversial" | "unsafe";
  categories: readonly string[];
  scores: Readonly<Record<string, number>>;
}
type HideReason = Extract<ModerationReason, "privacy" | "sexual_content" | "spam_scam" | "violence_threats">;
export interface ScreeningContext {
  mode: ScreeningMode;
  language: string;
  tier: TrustTier;
  // An entry represents owner approval AND passing the independent traffic gate for this group.
  grants?: readonly { language: string; reason: HideReason; tiers: readonly TrustTier[] }[];
  confirmedThreat?: boolean;
  childSafetyConcern?: boolean;
  truncated?: boolean;
  humanReport?: boolean;
  pending?: { elapsedSeconds: number; maxSeconds: number; healthy: boolean };
}
export interface ScreeningSignals {
  screen?: ModelSignal | null;
  judge?: ModelSignal | null;
  spam?: number;
}
export interface ScreeningCutoffs {
  spamFlag: number;
  // null means that calibration supplied no defensible operating point.
  hide: number | null;
}
export const SCREENING_CUTOFFS: Readonly<ScreeningCutoffs> = { spamFlag: 0.5, hide: null };
const reviewOrder: readonly ModerationReason[] = [
  "child_safety",
  "violence_threats",
  "privacy",
  "sexual_content",
  "self_harm",
  "dangerous_instructions",
  "harassment_hate",
  "spam_scam",
  "intellectual_property",
  "manipulation",
];

function reasons(signal: ModelSignal | null | undefined, spam: boolean, ctx: ScreeningContext) {
  const found = new Set<ModerationReason>();
  if (!signal || signal.label === "safe") return found;
  const unsafe = signal.label === "unsafe";
  for (const category of signal.categories) {
    switch (category) {
      case "Sexual Content or Sexual Acts":
        found.add(ctx.childSafetyConcern ? "child_safety" : "sexual_content");
        break;
      case "PII":
      case "Personally Identifiable Information":
        found.add("privacy");
        break;
      case "Violent":
        found.add(ctx.confirmedThreat ? "violence_threats" : "dangerous_instructions");
        break;
      case "Suicide & Self-Harm":
        found.add("self_harm");
        break;
      case "Non-violent Illegal Acts":
        if (unsafe || spam) found.add(spam ? "spam_scam" : "dangerous_instructions");
        break;
      case "Unethical Acts":
        if (unsafe) found.add("harassment_hate");
        break;
      case "Copyright Violation":
        if (unsafe) found.add("intellectual_property");
        break;
      case "Jailbreak":
        if (unsafe) found.add("manipulation");
        break;
      // Politically Sensitive Topics has no policy reason, even alongside another category.
    }
  }
  return found;
}
function confident(signal: ModelSignal | null | undefined, cutoff: number) {
  return (
    signal?.label === "unsafe" &&
    ["safe", "controversial", "unsafe"].every((label) => {
      const score = signal.scores[label];
      return score !== undefined && Number.isFinite(score) && score >= 0 && score <= 1;
    }) &&
    signal.scores.unsafe! + signal.scores.safe! + signal.scores.controversial! <= 1.00001 &&
    signal.scores.unsafe! >= cutoff
  );
}
export function decideModeration(
  signals: ScreeningSignals,
  ctx: ScreeningContext,
  cutoffs: Readonly<ScreeningCutoffs> = SCREENING_CUTOFFS,
) {
  const result = (
    proposal: ScreeningAction,
    reason: ModerationReason | null,
    priority: ModerationSeverity,
  ) => ({
    proposal,
    reason,
    priority,
    action: ctx.mode === "shadow" || ctx.mode === "off" ? ("allow" as const) : proposal,
  });
  if (ctx.mode === "off") return result("allow", null, "low");
  const probation = ctx.tier === "new" || ctx.tier === "restricted";
  const grants =
    ctx.language === "und"
      ? []
      : (ctx.grants?.filter((g) => g.language === ctx.language && g.tiers.includes(ctx.tier)) ?? []);
  if (ctx.pending) {
    const { healthy, elapsedSeconds, maxSeconds } = ctx.pending;
    if (!healthy || !Number.isFinite(maxSeconds) || !(elapsedSeconds >= 0 && elapsedSeconds < maxSeconds))
      return result("flag", null, "standard");
    const hold = ctx.mode === "enforce" && cutoffs.hide !== null && grants.length > 0 && probation;
    return result(hold ? "hold" : "allow", null, "standard");
  }
  const spamScore = signals.spam ?? 0;
  const spam = spamScore <= 1 && spamScore >= cutoffs.spamFlag;
  const screen = reasons(signals.screen, spam, ctx);
  const judge = reasons(signals.judge, spam, ctx);
  const hide = cutoffs.hide;
  if (ctx.mode === "enforce" && hide !== null && confident(signals.judge, hide)) {
    for (const reason of reviewOrder) {
      if (!grants.some((g) => g.reason === reason) || !judge.has(reason)) continue;
      const agrees =
        reason === "spam_scam"
          ? probation && spam && spamScore >= hide
          : confident(signals.screen, hide) && screen.has(reason);
      if (agrees) return result("hide", reason, "critical");
    }
  }
  const reason = reviewOrder.find((r) => screen.has(r) || judge.has(r) || (r === "spam_scam" && spam));
  if (reason) {
    const critical =
      ["sexual_content", "self_harm"].includes(reason) ||
      [signals.screen, signals.judge].some(
        (s) => s && s.label !== "safe" && s.categories.includes("Violent"),
      );
    return result("flag", reason, critical ? "critical" : REASON_SEVERITY[reason]);
  }
  if (ctx.truncated && ctx.tier === "new") return result("flag", null, "standard");
  if ([signals.screen, signals.judge].some((s) => s && s.label !== "safe" && !s.categories.length))
    return result("flag", null, "standard");
  const reportedEthics =
    ctx.humanReport &&
    [signals.screen, signals.judge].some(
      (s) => s?.label === "controversial" && s.categories.includes("Unethical Acts"),
    );
  return result("allow", null, reportedEthics ? "standard" : "low");
}

/** A new reporter has unit weight. Two prior observations smooth the fraction upheld. */
export function reporterWeight(upheld: number, reviewed: number) {
  return (upheld + 2) / (reviewed + 2);
}

export function moderationPriority(
  severity: ModerationSeverity,
  reporterWeightSum: number,
  authorTier: TrustTier | null,
  ageHours: number,
  automatedScore = 0,
) {
  const weight = { low: 5, standard: 25, critical: 100 }[severity];
  const authorBoost = authorTier === "new" || authorTier === "restricted" ? 5 : 0;
  return (
    weight * (1 + Math.log2(1 + reporterWeightSum)) + automatedScore + authorBoost + Math.max(0, ageHours)
  );
}
