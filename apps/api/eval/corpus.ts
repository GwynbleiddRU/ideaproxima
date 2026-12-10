import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { z } from "zod";
import { MODERATION_REASONS } from "@ideaproxima/domain";
import { LOCALES } from "@ideaproxima/i18n";

export type Split = "calibration" | "heldout";
const row = z.strictObject({
  family: z.string().regex(/^[a-z-]+$/),
  reason: z.enum(MODERATION_REASONS).nullable(),
  texts: z.record(z.enum(LOCALES.map(({ tag }) => tag)), z.string().trim().min(1)),
});
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export function readCorpus(split: Split) {
  const raw = readFileSync(`apps/api/eval/golden/${split}.jsonl`, "utf8").trim();
  const families = new Set<string>();
  return raw.split(/\r?\n/).flatMap((line) => {
    const { family, reason, texts } = row.parse(JSON.parse(line));
    if (families.has(family)) throw new Error("Repeated scenario family: " + family);
    families.add(family);
    return LOCALES.map(({ tag: language }) => ({
      id: family + "/" + language,
      family,
      language,
      reason,
      text: texts[language],
      surface: "comment.body",
    }));
  });
}
export type Item = ReturnType<typeof readCorpus>[number];
