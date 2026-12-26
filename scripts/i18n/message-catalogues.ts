import type { CompiledMessage } from "@lingui/message-utils/compileMessage";
import { compileMessageOrThrow } from "@lingui/message-utils/compileMessage";
import { MESSAGE_CATALOGUES, SOURCE_MESSAGES } from "../../packages/i18n/src/message-catalogues";
import { DEFAULT_LOCALE, LOCALES } from "@ideaproxima/i18n/locales";
import { compileOverrides, type Catalogue } from "../../packages/i18n/build/catalogue-quality";

type CompiledCatalogue = Record<string, CompiledMessage>;

export function compileMessageCatalogues(): Record<string, CompiledCatalogue> {
  const result: Record<string, CompiledCatalogue> = {};
  for (const { tag, intl } of LOCALES) {
    const groups = MESSAGE_CATALOGUES[tag] ?? {};
    const messages: CompiledCatalogue = {};
    for (const [group, source] of Object.entries(SOURCE_MESSAGES) as [string, Catalogue][]) {
      const entries =
        tag === DEFAULT_LOCALE
          ? Object.fromEntries(Object.entries(source).map(([id, text]) => [id, compileMessageOrThrow(text)]))
          : compileOverrides(source, groups[group] ?? {}, intl);
      for (const [id, compiled] of Object.entries(entries)) messages[`${group}.${id}`] = compiled;
    }
    result[tag] = messages;
  }
  return result;
}
