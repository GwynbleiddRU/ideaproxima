import { detectAll } from "tinyld";
import { LOCALES } from "./locales";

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
