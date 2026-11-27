import { detectAll } from "tinyld";
import { inArray } from "drizzle-orm";
import { canonicalLanguage, DomainError } from "@ideaproxima/domain";
import { LOCALES } from "@ideaproxima/i18n";
import type { Database } from "../../db/client";
import { ideas } from "../../db/schema";

const supported = new Set(LOCALES.map(({ tag }) => new Intl.Locale(tag).language));

/** Cap the sample so long descriptions cost the same as a few paragraphs. */
export function detectLanguage(text: string): string | undefined {
  const sample = text.trim().slice(0, 2048);
  if ([...sample].length < 20) return;
  const letters = sample.match(/\p{L}/gu) ?? [];
  if (letters.length < 10) return;
  const count = (script: RegExp) => letters.filter((letter) => script.test(letter)).length;
  if (count(/\p{Script=Hangul}/u) > letters.length / 2) return "ko";
  const kana = count(/[\p{Script=Hiragana}\p{Script=Katakana}]/u);
  if (kana >= 2 && kana + count(/\p{Script=Han}/u) > letters.length / 2) return "ja";

  const [first, second] = detectAll(sample);
  if (
    !first ||
    !supported.has(first.lang) ||
    first.accuracy < 0.5 ||
    first.accuracy - (second?.accuracy ?? 0) < 0.2
  )
    return;
  // This model recognises Hindi but lacks Marathi and Nepali. Require Hindi
  // grammatical evidence before accepting a Devanagari prediction.
  if (first.lang === "hi" && !/(?:^|\s)(?:है|हैं|था|थी|होगा|होगी|होंगे)(?=[\s।.!?]|$)/u.test(sample)) return;
  return first.lang;
}

export function contributionLanguage(declared: string | undefined, text: string): string | undefined {
  if (declared === undefined) return detectLanguage(text);
  const tag = canonicalLanguage(declared);
  if (!tag) throw new DomainError("validation_failed", "invalid_request");
  return tag;
}

/** A shared claim can belong to ideas in different languages. Inherit only an unambiguous value. */
export async function inheritedLanguage(db: Database, ideaIds: string[]): Promise<string> {
  if (!ideaIds.length) return "und";
  const rows = await db
    .selectDistinct({ language: ideas.language })
    .from(ideas)
    .where(inArray(ideas.id, ideaIds))
    .limit(2);
  return rows.length === 1 ? rows[0]!.language : "und";
}
