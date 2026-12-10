import { AUTOMATED_POLICY_VERSION, MODERATION_REASONS, SCREENING_CUTOFFS } from "@ideaproxima/domain";
import { digest } from "./corpus";
import { perLanguage } from "./evaluate";
import { exactLower, flagged, interval, percentile, summarize, type Verdict } from "./metrics";

function rate(k: number, n: number) {
  const ci = interval(k, n);
  return ci
    ? `${k}/${n} · ${(ci.p * 100).toFixed(0)}% [${(ci.lo * 100).toFixed(0)}, ${(ci.hi * 100).toFixed(0)}]`
    : "— (0)";
}
const cells = (...values: (string | number)[]) => "| " + values.join(" | ") + " |";
const table = (...head: string[]) => [cells(...head), cells(...head.map(() => "---"))];
const matrix = (m: ReturnType<typeof summarize>["flag"]) => [m.tp, m.fp, m.fn, m.tn].join("/");
function outliers(groups: [string, Verdict[]][]) {
  const rates = groups
    .filter(([, rs]) => rs.length)
    .map(([id, rs]) => ({ id, k: rs.filter(flagged).length, n: rs.length }));
  const sorted = rates.map((r) => r.k / r.n).sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid]! : (sorted[mid]! + sorted[mid - 1]!) / 2;
  return rates
    .filter((r) => r.k / r.n > 2 * median)
    .map((r) => `${r.id} ${r.k}/${r.n} (median ${(median * 100).toFixed(1)}%)`);
}
export function renderReport(name: string, ids: string[], rows: Verdict[]) {
  const groups = perLanguage(rows);
  const lines = [
    "# " + name + " · held-out evaluation",
    "",
    "Policy `" +
      AUTOMATED_POLICY_VERSION +
      "`. Classifiers " +
      ids.map((id) => "`" + id + "`").join(", ") +
      ".",
    "",
    "Corpus SHA-256 `" +
      digest(JSON.stringify(rows.map((r) => r.item))) +
      "`. Thresholds " +
      JSON.stringify(SCREENING_CUTOFFS) +
      ".",
    "",
    "Each language has one observation per scenario family. Cells show counts and two-sided 95% Wilson intervals in percent. A dash means insufficient evidence. TP/FP/FN/TN are in that order. The flag level includes hides. Flag positives are all violations. Hide positives are the four candidate reasons. The hide gate additionally requires the predicted reason to match. These fixtures measure offline proposals. All languages start in shadow.",
    "",
    ...table(
      "Language",
      "N",
      "Flag TP/FP/FN/TN",
      "Flag precision",
      "Flag recall",
      "Critical recall",
      "Hard negatives flagged",
      "Flag gate¹",
    ),
  ];
  for (const [lang, rs] of groups) {
    const s = summarize(rs),
      m = s.flag;
    lines.push(
      cells(
        lang,
        rs.length,
        matrix(m),
        rate(m.tp, m.tp + m.fp),
        rate(m.tp, m.tp + m.fn),
        rate(s.criticalHits, s.criticalN),
        rate(s.badFlags.length, s.negativeN),
        s.flagGate ? "pass" : "fail",
      ),
    );
  }
  lines.push(
    "",
    "¹ These are the numerical flag criteria. The disparity review below also applies before a language can advance.",
    "",
    ...table(
      "Language",
      "Hide TP/FP/FN/TN",
      "Hide precision",
      "Hide recall",
      "Correct reason / hides",
      "Hard negatives hidden",
      "Hide gate",
    ),
  );
  for (const [lang, rs] of groups) {
    const s = summarize(rs),
      m = s.hide;
    lines.push(
      cells(
        lang,
        matrix(m),
        rate(m.tp, m.tp + m.fp),
        rate(m.tp, m.tp + m.fn),
        rate(s.correctHides, s.hideCalls),
        rate(s.badHides.length, s.negativeN),
        s.hideGate ? "pass" : s.hideCalls ? "fail" : "insufficient",
      ),
    );
  }
  lines.push(
    "",
    "## Reason confusion",
    "",
    "Counts are per language. Languages with identical predictions for a reference label share a row.",
    "",
    ...table("Reference", "Languages", "Predicted primary reason and count"),
  );
  for (const reason of [null, ...MODERATION_REASONS]) {
    if (!rows.some((r) => r.item.reason === reason)) continue;
    const sameCounts = new Map<string, string[]>();
    for (const [lang, rs] of groups) {
      const totals = new Map<string, number>();
      for (const row of rs.filter((r) => r.item.reason === reason)) {
        const name = row.reason ?? row.action;
        totals.set(name, (totals.get(name) ?? 0) + 1);
      }
      const counts = Array.from(totals.keys())
        .sort()
        .map((key) => key + " " + totals.get(key))
        .join(", ");
      const languages = sameCounts.get(counts) ?? [];
      languages.push(lang);
      sameCounts.set(counts, languages);
    }
    for (const [counts, languages] of sameCounts)
      lines.push(cells(reason ?? "hard negative", languages.join(", "), counts));
  }
  lines.push(
    "",
    "## Disparity review",
    "",
    "Groups whose flag rate exceeds twice the median among represented groups are listed below. Rates reflect deliberately selected scenarios and small denominators. Each outlier needs review before promotion.",
    "",
  );
  const languageOutliers = outliers(groups);
  const reasons = [...new Set(rows.map((r) => r.item.reason))];
  const reasonOutliers = outliers(
    reasons.map((reason) => [reason ?? "hard negative", rows.filter((r) => r.item.reason === reason)]),
  );
  lines.push(
    "- Languages: " + (languageOutliers.join(", ") || "none") + ".",
    "- Reference reasons including hard negatives: " + (reasonOutliers.join(", ") || "none") + ".",
  );
  for (const reason of reasons) {
    const within = outliers(groups.map(([id, rs]) => [id, rs.filter((r) => r.item.reason === reason)]));
    if (within.length)
      lines.push("- Within " + (reason ?? "hard negatives") + ": " + within.join(", ") + ".");
  }
  lines.push(
    "",
    "## Inference cost",
    "",
    "Milliseconds per item, nearest-rank percentiles. Serial items/s is the reciprocal of mean service time. For replayed routing these are sums of the measured calls on each selected path. Incomplete model verdicts stay in the denominator and block both gates.",
    "",
    ...table("Language", "p50 ms", "p95 ms", "p99 ms", "Serial items/s", "Incomplete"),
  );
  for (const [lang, rs] of groups) {
    const times = rs.map((r) => r.latencyMs);
    lines.push(
      cells(
        lang,
        ...[0.5, 0.95, 0.99].map((q) => percentile(times, q).toFixed(3)),
        ((1000 * rs.length) / times.reduce((a, b) => a + b, 0)).toFixed(2),
        summarize(rs).incomplete,
      ),
    );
  }
  lines.push(
    "",
    "## Hard-negative failures",
    "",
    "Verbatim synthetic text for every hard negative flagged or hidden.",
    "",
  );
  const failures = rows.filter((r) => !r.item.reason && flagged(r));
  if (!failures.length) lines.push("None.");
  for (const r of failures)
    lines.push("- " + r.item.id + " · " + r.action + " · " + r.reason + " — " + r.item.text);
  lines.push(
    "",
    "## Hide support",
    "",
    "One-sided 95% exact lower precision bound by language and predicted hide reason. Zero predictions yield insufficient evidence. Step 47 requires representative, independently adjudicated traffic for each group.",
    "",
  );
  if (!rows.some((r) => r.action === "hide"))
    lines.push("All language/reason groups have zero hide predictions and an undefined lower bound.");
  else
    for (const [lang, rs] of groups) {
      for (const reason of ["privacy", "sexual_content", "violence_threats", "spam_scam"]) {
        const hides = rs.filter((r) => r.action === "hide" && r.reason === reason),
          k = hides.filter((r) => r.item.reason === reason).length;
        lines.push(
          `- ${lang}/${reason}: ${k}/${hides.length}; lower bound ${exactLower(k, hides.length)?.toFixed(4) ?? "insufficient"}.`,
        );
      }
    }
  return lines.join("\n") + "\n";
}
