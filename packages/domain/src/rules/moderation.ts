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
