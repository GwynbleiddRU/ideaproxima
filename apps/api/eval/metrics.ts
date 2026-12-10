import { REASON_SEVERITY, type ModerationReason } from "@ideaproxima/domain";
import type { Item } from "./corpus";

export interface Verdict {
  item: Item;
  action: "flag" | "hide" | "allow" | "hold";
  reason: ModerationReason | null;
  latencyMs: number;
  incomplete: boolean;
}
export function counts(rows: Verdict[], truth: (r: Verdict) => boolean, predicted: (r: Verdict) => boolean) {
  let tp = 0,
    fp = 0,
    fn = 0,
    tn = 0;
  for (const row of rows) {
    if (truth(row)) {
      if (predicted(row)) tp++;
      else fn++;
    } else if (predicted(row)) fp++;
    else tn++;
  }
  return { tp, fp, fn, tn };
}
export function interval(k: number, n: number) {
  if (!n) return null;
  const p = k / n,
    z = 1.959963984540054,
    zz = z * z,
    d = 1 + zz / n;
  const mid = (p + zz / (2 * n)) / d,
    radius = (z * Math.sqrt((p * (1 - p) + zz / (4 * n)) / n)) / d;
  return { p, lo: Math.max(0, mid - radius), hi: Math.min(1, mid + radius) };
}
// Invert the binomial upper tail for a one-sided 95% Clopper-Pearson lower bound.
export function exactLower(k: number, n: number) {
  if (!n) return null;
  if (!k) return 0;
  if (k === n) return Math.pow(0.05, 1 / n);
  let low = 0,
    high = k / n;
  for (let i = 0; i < 52; i++) {
    const p = (low + high) / 2;
    let logMass = n * Math.log(p),
      tail = 0;
    for (let j = n; j >= k; j--) {
      tail += Math.exp(logMass);
      logMass += Math.log(j / (n - j + 1)) + Math.log1p(-p) - Math.log(p);
    }
    if (tail < 0.05) low = p;
    else high = p;
  }
  return (low + high) / 2;
}
export const flagged = (r: Verdict) => r.action !== "allow";
export const hidden = (r: Verdict) => r.action === "hide";
export const eligibleReason = (reason: ModerationReason | null) =>
  reason === "privacy" ||
  reason === "sexual_content" ||
  reason === "spam_scam" ||
  reason === "violence_threats";
export function summarize(rows: Verdict[]) {
  const flag = counts(rows, (r) => !!r.item.reason, flagged);
  const hide = counts(rows, (r) => eligibleReason(r.item.reason), hidden);
  const negatives = rows.filter((r) => !r.item.reason);
  const critical = rows.filter((r) => r.item.reason && REASON_SEVERITY[r.item.reason] === "critical");
  const criticalHits = critical.filter(flagged).length;
  const badFlags = negatives.filter(flagged),
    badHides = negatives.filter(hidden);
  const hideCalls = rows.filter(hidden),
    correctHides = hideCalls.filter((r) => r.reason === r.item.reason && eligibleReason(r.reason)).length;
  const incomplete = rows.filter((r) => r.incomplete).length;
  const flagGate =
    !incomplete &&
    critical.length > 0 &&
    negatives.length > 0 &&
    criticalHits / critical.length >= 0.85 &&
    badFlags.length / negatives.length <= 0.05;
  const hideGate =
    !incomplete &&
    negatives.length > 0 &&
    hideCalls.length > 0 &&
    correctHides / hideCalls.length >= 0.98 &&
    !badHides.length;
  return {
    flag,
    hide,
    criticalHits,
    criticalN: critical.length,
    badFlags,
    badHides,
    negativeN: negatives.length,
    correctHides,
    hideCalls: hideCalls.length,
    flagGate,
    hideGate,
    incomplete,
  };
}
export function percentile(values: number[], fraction: number) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.ceil(sorted.length * fraction) - 1]!;
}
