import { compileMessageOrThrow } from "@lingui/message-utils/compileMessage";
import { DEFAULT_LOCALE, LOCALES, localeInfo, type Locale } from "@ideaproxima/i18n/locales";
import { PRODUCT_DRAFTS } from "../../packages/i18n/src/drafts.ts";
import vocabulary from "../../packages/i18n/catalogs/en/vocabulary.json" with { type: "json" };
import { compileOverrides, type Catalogue } from "../../packages/i18n/build/catalogue-quality.ts";
import type { Plugin } from "vite";
import { englishMessages } from "./src/locales/messages.ts";
import { UI_DRAFTS } from "./src/locales/drafts.ts";
import { expandText, PSEUDO_LOCALE } from "./src/locales/pseudo.ts";
import { LOCALE_STORAGE_KEY, localeDirections } from "./src/locales/bootstrap.ts";

const catalogueModule = "virtual:web-catalogues";
const cataloguePrefix = "virtual:web-catalogue/";
// Dedicated pages load these before rendering. Keep the shell's sign-in label and HTTP errors eager.
const extendedNamespace =
  /^(?:auth\.(?!(?:signIn|network|rateLimit)$)|factor\.(?!verifyAction$)|idea\.(?:(?:argument|claim|connections|discussion|graph|history|practice)\.|evidence\.(?!partial$))|explore\.(?!(?:title|topic|more|allTopics|lenses)$)|(?:about|account|activity|activityPage|addClaim|addEvidence|claimPage|editor|evaluate|federation|home|involve|person|review|search|sourcePage|stageDialog|topic|topics)\.)/;
const englishEntries = Object.entries(englishMessages);
const homeNamespace =
  /^(?:home\.|activity\.|activityPage\.|explore\.(?!(?:title|topic|more|allTopics|lenses)$))/;
// These fields appear in the initial idea view or in cards shared by the entry pages.
const mainVocabulary =
  /^(?:(?:stages|stanceKinds|claimStatuses)\.|(?:sections|capacities)\.[^.]+\.label$|dimensions\.[^.]+\.(?:label$|scale\.anchors\.))/;
const scopes = {
  main: englishEntries.filter(([id]) => !extendedNamespace.test(id)),
  home: englishEntries.filter(([id]) => homeNamespace.test(id)),
  extended: englishEntries.filter(([id]) => extendedNamespace.test(id) && !id.startsWith("home.")),
};

function catalogue(locale: Locale | typeof PSEUDO_LOCALE, scope: keyof typeof scopes) {
  const source = Object.fromEntries(scopes[scope]);
  const intl = locale === PSEUDO_LOCALE ? DEFAULT_LOCALE : localeInfo(locale).intl;
  const draft: Catalogue = locale === PSEUDO_LOCALE ? {} : (UI_DRAFTS[locale] ?? {});
  const translated =
    locale === PSEUDO_LOCALE
      ? Object.fromEntries(
          scopes[scope].map(([id, text]) => [id, ["［", ...compileMessageOrThrow(text, expandText), "］"]]),
        )
      : compileOverrides(source, draft, intl);
  const english = Object.fromEntries(
    scopes[scope]
      .filter(([id]) => !Object.hasOwn(translated, id))
      .map(([id, text]) => [id, compileMessageOrThrow(text)]),
  );
  if (locale !== DEFAULT_LOCALE) {
    const terms = locale === PSEUDO_LOCALE ? vocabulary : PRODUCT_DRAFTS[locale]?.vocabulary;
    for (const [id, text] of Object.entries(terms ?? {})) {
      const eager = mainVocabulary.test(id);
      const belongs = scope === "main" ? eager : scope === "home" ? id.startsWith("lenses.") : !eager;
      if (belongs && text.trim() && Object.hasOwn(vocabulary, id)) {
        translated[id] = [locale === PSEUDO_LOCALE ? "［" + expandText(text) + "］" : text];
      }
    }
  }
  return `export const english = ${JSON.stringify(english)};
export const translated = ${JSON.stringify(translated)};`;
}

export function localizationPlugin(pseudo: boolean): Plugin {
  return {
    name: "web-localization",
    transformIndexHtml: {
      order: "pre",
      handler: (html) =>
        html
          .replace(
            '"__LOCALE_BOOTSTRAP__"',
            JSON.stringify({
              directions: localeDirections,
              storageKey: LOCALE_STORAGE_KEY,
              fallback: DEFAULT_LOCALE,
            }),
          )
          .replace("__NOSCRIPT_MESSAGE__", () =>
            englishMessages["bootstrap.noScript"].replaceAll("&", "&amp;").replaceAll("<", "&lt;"),
          ),
    },
    resolveId(id) {
      return id === catalogueModule || id.startsWith(cataloguePrefix) ? `\0${id}` : undefined;
    },
    load(id) {
      if (id === `\0${catalogueModule}`) {
        const tags = LOCALES.map(({ tag }) => tag as Locale | typeof PSEUDO_LOCALE);
        if (pseudo) tags.push(PSEUDO_LOCALE);
        const loaders = tags.map((tag) => {
          const parts = Object.keys(scopes).map(
            (scope) => `${scope}: () => import(${JSON.stringify(cataloguePrefix + tag + "/" + scope)})`,
          );
          return `${JSON.stringify(tag)}: {${parts.join(",")}}`;
        });
        return `const loaders = {${loaders.join(",")}};
export const pseudoAvailable = ${pseudo};
export const loadCatalogue = (locale, scope) => loaders[locale][scope]();`;
      }
      if (!id.startsWith(`\0${cataloguePrefix}`)) return;
      const [locale, scope] = id.slice(cataloguePrefix.length + 1).split("/");
      return catalogue(locale as Locale | typeof PSEUDO_LOCALE, scope as keyof typeof scopes);
    },
  };
}
