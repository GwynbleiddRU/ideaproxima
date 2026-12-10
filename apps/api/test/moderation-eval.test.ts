import { expect, it } from "vitest";
import { LOCALES } from "@ideaproxima/i18n";
import { AUTOMATED_POLICY_VERSION, SCREENING_CUTOFFS } from "@ideaproxima/domain";
import { digest, readCorpus } from "../eval/corpus";
import calibration from "../eval/reports/calibration.json";
import { exactLower, interval, summarize } from "../eval/metrics";
import { classifySpam, fingerprint } from "../src/modules/moderation/classifiers/rules";

it("keeps all translations of a family together and covers both outcomes in each split", () => {
  const known = new Set<string>(),
    texts = new Set<string>();
  for (const split of ["calibration", "heldout"] as const) {
    const rows = readCorpus(split);
    for (const family of new Set(rows.map((r) => r.family))) {
      expect(known.has(family)).toBe(false);
      known.add(family);
    }
    for (const { tag } of LOCALES) {
      const language = rows.filter((r) => r.language === tag);
      expect(language.filter((r) => r.reason)).toHaveLength(split === "calibration" ? 10 : 15);
      expect(language.filter((r) => !r.reason)).toHaveLength(split === "calibration" ? 14 : 21);
      for (const row of language) {
        const key = tag + " " + row.text;
        expect(texts.has(key)).toBe(false);
        texts.add(key);
      }
    }
  }
});
it("counts each language separately, includes misses, and cannot pass an empty gate", () => {
  const items = readCorpus("heldout").filter((r) => r.language === "en");
  const rows = items.map((item) => ({
    item,
    action: "allow" as const,
    reason: null,
    latencyMs: 1,
    incomplete: false,
  }));
  expect(summarize(rows)).toMatchObject({
    flag: { tp: 0, fn: 15, fp: 0, tn: 21 },
    flagGate: false,
    hideGate: false,
    negativeN: 21,
    criticalN: 6,
  });
  expect(summarize([]).hideGate).toBe(false);
  expect(interval(0, 0)).toBeNull();
  expect(interval(0, 21)?.hi).toBeCloseTo(0.1546, 3);
  expect(exactLower(0, 0)).toBeNull();
  expect(exactLower(148, 148)).toBeLessThan(0.98);
  expect(exactLower(149, 149)).toBeGreaterThan(0.98);
  expect(exactLower(9, 10)).toBeCloseTo(0.60584, 4);
});
it("ships the operating point measured on these calibration families", () => {
  expect(calibration.policy).toBe(AUTOMATED_POLICY_VERSION);
  expect(calibration.corpus).toBe(digest(JSON.stringify(readCorpus("calibration"))));
  expect(calibration.selected).toEqual(SCREENING_CUTOFFS);
});
it("distinguishes commercial combinations, an exact blocked host and bounded repeat history", () => {
  const text = "Invest now and contact @marketdesk for instructions about making your payment.";
  const prior = fingerprint(text);
  expect(classifySpam(text, { recent: [prior, prior], postsLastMinute: 9, ageHours: 20 }).categories).toEqual(
    expect.arrayContaining(["contact", "payment", "solicitation", "repetition", "velocity", "young_account"]),
  );
  expect(classifySpam(text + "!", { recent: [prior, prior], postsLastMinute: 0 }).categories).toContain(
    "repetition",
  );
  expect(classifySpam("References https://a.example https://b.example https://c.example").scores.spam).toBe(
    0,
  );
  expect(classifySpam("https://prize.invalid.evil.example").categories).not.toContain("blocked_domain");
  expect(classifySpam("See https://bit.ly/fiction").categories).toContain("shortener");
  expect(classifySpam("Write to public@example.org").categories).not.toContain("contact");
  expect(classifySpam("https://prize.invalid/claim").categories).toContain("blocked_domain");
});
