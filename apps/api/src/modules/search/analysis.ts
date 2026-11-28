const configurations: Readonly<Record<string, string>> = {
  ar: "arabic",
  de: "german",
  en: "english",
  es: "spanish",
  fr: "french",
  hi: "hindi",
  id: "indonesian",
  pt: "portuguese",
  ru: "russian",
};
export const analyzerVersion = "fts-v1";
export function configuration(language: string) {
  const base = language.split("-")[0]!;
  return Object.hasOwn(configurations, base) ? configurations[base]! : "simple";
}

const segmenters = new Map<string, Intl.Segmenter>();
function wordSegmenter(lang: string) {
  let segmenter = segmenters.get(lang);
  if (!segmenter) {
    segmenter = new Intl.Segmenter(lang, { granularity: "word" });
    segmenters.set(lang, segmenter);
  }
  return segmenter;
}

export function segmentationReady() {
  const words = [...wordSegmenter("zh").segment("利用纳米机器人清除血液中的污染物")].filter(
    (s) => s.isWordLike,
  );
  return words.some((s) => s.segment === "纳米") && words.length > 1;
}

const cjk = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}ー]+/gu;
function tokens(run: string, language: string, bigrams: boolean) {
  if (bigrams) {
    const chars = [...run];
    return chars.length === 1
      ? run
      : chars
          .slice(1)
          .map((next, i) => chars[i]! + next)
          .join(" ");
  }
  const locale = /\p{Script=Hangul}/u.test(run)
    ? "ko"
    : language.startsWith("ja") || /[\p{Script=Katakana}\p{Script=Hiragana}]/u.test(run)
      ? "ja"
      : "zh";
  return [...wordSegmenter(locale).segment(run)].map((s) => s.segment).join(" ");
}

/** Preserve websearch operators. Expanded unquoted CJK runs form one phrase, including after a minus. */
export function prepare(
  text: string,
  language: string,
  mode: "native" | "folded",
  input: "document" | "query" = "document",
) {
  const simple = mode === "folded";
  let normalized = text.normalize("NFKC").toLowerCase();
  if (simple || language.startsWith("ru")) normalized = normalized.replaceAll("ё", "е");
  if (simple || language.startsWith("ar"))
    normalized = normalized
      .replace(/\u0640|[\u064b-\u0652]|\u0670/gu, "")
      .replace(/[أإآٱ]/gu, "ا")
      .replace(/[ىی]/gu, "ي");
  if (simple)
    normalized = normalized.replace(/\p{Script=Latin}\p{M}*/gu, (ch) =>
      ch.normalize("NFD").replace(/\p{M}/gu, ""),
    );
  return normalized
    .split('"')
    .map((part, i) =>
      part.replace(cjk, (run, offset: number) => {
        let words = tokens(run, language, simple);
        if (input === "query" && i % 2 === 0 && words.includes(" ")) words = '"' + words + '"';
        // ICU and PostgreSQL must agree on the boundary in mixed-script terms such as DNA纳米.
        if (/[\p{L}\p{M}\p{N}]/u.test(part.charAt(offset - 1))) words = " " + words;
        if (/[\p{L}\p{M}\p{N}]/u.test(part.charAt(offset + run.length))) words += " ";
        return words;
      }),
    )
    .join('"');
}

/** A short query identifies scripts more reliably than languages. Always query the folded vector too. */
export function queryLanguages(q: string, locale: string) {
  const languages = new Set<string>();
  if (/\p{Script=Cyrillic}/u.test(q)) languages.add("ru");
  if (/\p{Script=Arabic}/u.test(q)) languages.add("ar");
  if (/\p{Script=Devanagari}/u.test(q)) languages.add("hi");
  if (/\p{Script=Han}/u.test(q)) languages.add("zh");
  if (/[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(q)) languages.add("ja");
  if (/\p{Script=Hangul}/u.test(q)) languages.add("ko");
  if (/\p{Script=Latin}/u.test(q)) {
    languages.add("en");
    const base = locale.split("-")[0]!;
    if (["de", "es", "fr", "id", "pt"].includes(base)) languages.add(base);
  }
  return [...languages];
}
