import { readFileSync } from "node:fs";
import { productVocabulary } from "@ideaproxima/domain";
import { DEFAULT_LOCALE, LOCALES } from "@ideaproxima/i18n/locales";
import { PRODUCT_DRAFTS } from "../../packages/i18n/src/drafts";
import { MESSAGE_CATALOGUES, SOURCE_MESSAGES } from "../../packages/i18n/src/message-catalogues";
import { extractVocabulary } from "../../packages/i18n/src/vocabulary";
import { BASE_TOPICS } from "../../packages/i18n/catalogs/en/topics";
import vocabulary from "../../packages/i18n/catalogs/en/vocabulary.json";
import glossary from "../../packages/i18n/glossary/en.json";
import { UI_DRAFTS } from "../../apps/web/src/locales/drafts";
import { englishMessages } from "../../apps/web/src/locales/messages";
import { checkCatalogue, type Catalogue } from "../../packages/i18n/build/catalogue-quality";

const statusOnly = process.argv.includes("--status");
const sections = {
  ui: englishMessages,
  vocabulary,
  topics: Object.fromEntries(
    BASE_TOPICS.flatMap(({ slug, name, description }) => [
      [slug + ".name", name],
      [slug + ".description", description],
    ]),
  ),
  ...SOURCE_MESSAGES,
  glossary,
};
type Section = keyof typeof sections;
const plain = new Set<Section>(["vocabulary", "topics", "glossary"]);
const rows: Record<string, string>[] = [];
let failures = 0;
const extracted = extractVocabulary(productVocabulary());
if (JSON.stringify(extracted) !== JSON.stringify(vocabulary)) {
  console.error("English vocabulary is stale. Run npm run i18n:extract.");
  failures++;
}
for (const { tag, intl, status } of LOCALES) {
  const strict = status === "released" || tag === DEFAULT_LOCALE;
  const draft: Partial<Record<Section, Catalogue>> =
    tag === DEFAULT_LOCALE
      ? sections
      : {
          ...PRODUCT_DRAFTS[tag],
          ...MESSAGE_CATALOGUES[tag],
          ui: UI_DRAFTS[tag],
          glossary: JSON.parse(
            readFileSync(new URL(`../../packages/i18n/glossary/${tag}.json`, import.meta.url), "utf8"),
          ) as Catalogue,
        };
  const row: Record<string, string> = { locale: tag, status };
  for (const [section, source] of Object.entries(sections) as [Section, Catalogue][]) {
    const result = checkCatalogue(source, draft[section] ?? {}, intl, plain.has(section) ? "text" : "icu");
    row[section] = result.valid + "/" + Object.keys(source).length;
    for (const { id, detail } of result.issues) {
      const message = `${tag}/${section}/${id}: ${detail}`;
      if (strict) {
        failures++;
        console.error(message);
      } else if (!statusOnly) console.warn(message);
    }
  }
  rows.push(row);
}
// eslint-disable-next-line no-console -- Keep the per-locale coverage columns aligned in the CLI.
console.table(rows);
if (failures) process.exitCode = 1;
