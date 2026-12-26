import { setupI18n, type Values } from "@lingui/core";
import { DEFAULT_LOCALE, intlLocale, localeInfo, type Locale } from "@ideaproxima/i18n/locales";
import { loadCatalogue, pseudoAvailable } from "virtual:web-catalogues";
import type { MessageId } from "./messages";
import { PSEUDO_LOCALE } from "./pseudo";
import { resolveLocale } from "./preferences";

const english = setupI18n();
export const webI18n = setupI18n();
let current: Locale = DEFAULT_LOCALE;
let request = 0;

type DisplayLocale = Parameters<typeof loadCatalogue>[0];
type Scope = Parameters<typeof loadCatalogue>[1];
type LocaleCatalogue = Awaited<ReturnType<typeof loadCatalogue>>;

export function resolveDisplayLocale(...preferences: Parameters<typeof resolveLocale>): DisplayLocale {
  return pseudoAvailable && preferences[0] === PSEUDO_LOCALE ? PSEUDO_LOCALE : resolveLocale(...preferences);
}

const scopes = new Set<Scope>(["main"]);
const installed = new Map<string, Set<Scope>>();

function install(locale: DisplayLocale, scope: Scope, catalogue: LocaleCatalogue) {
  const ready = installed.get(locale) ?? new Set<Scope>();
  if (ready.has(scope)) return;
  english.load(DEFAULT_LOCALE, catalogue.english);
  webI18n.load(locale, catalogue.translated);
  ready.add(scope);
  installed.set(locale, ready);
}

/** Route modules wait for the catalogue sections their screens use. */
export async function loadRouteCatalogue(scope: "extended" | "home" = "extended") {
  scopes.add(scope);
  const locale = webI18n.locale as DisplayLocale;
  if (!installed.get(locale)?.has(scope)) {
    install(locale, scope, await loadCatalogue(locale, scope));
    if (locale !== webI18n.locale) await loadRouteCatalogue(scope);
  }
}

export async function prepareLocale(locale: DisplayLocale) {
  // A route may start loading while the language is being prepared.
  const prepared = new Map<Scope, LocaleCatalogue>();
  while (prepared.size < scopes.size) {
    await Promise.all(
      [...scopes]
        .filter((scope) => !prepared.has(scope))
        .map(async (scope) => {
          prepared.set(scope, await loadCatalogue(locale, scope));
        }),
    );
  }
  return prepared;
}

export async function activateLocale(locale: DisplayLocale) {
  const selection = ++request;
  if (webI18n.locale === locale) return;
  const catalogue = await prepareLocale(locale);
  // A slow catalogue must not overwrite a more recent selection.
  if (selection === request) setActiveLocale(locale, catalogue);
}

export function activatePreparedLocale(
  locale: DisplayLocale,
  catalogue: ReadonlyMap<Scope, LocaleCatalogue>,
) {
  ++request;
  if (webI18n.locale !== locale) setActiveLocale(locale, catalogue);
}

function setActiveLocale(locale: DisplayLocale, catalogue: ReadonlyMap<Scope, LocaleCatalogue>) {
  for (const [scope, section] of catalogue) install(locale, scope, section);
  if (!english.locale) english.activate(DEFAULT_LOCALE);
  current = locale === PSEUDO_LOCALE ? DEFAULT_LOCALE : locale;
  const info = localeInfo(current);
  if (typeof document !== "undefined") {
    document.documentElement.lang = locale;
    document.documentElement.dir = info.direction;
  }
  webI18n.activate(locale, [intlLocale(current)]);
}

export const activeLocale = () => current;

export function message(id: MessageId, values?: Values): string {
  return messageCatalogue(id)._(id, values);
}

export function messageCatalogue(id: MessageId) {
  return Object.hasOwn(webI18n.messages, id) ? webI18n : english;
}

export function vocabularyText(id: string, fallback: string): string {
  return Object.hasOwn(webI18n.messages, id) ? webI18n._(id) : fallback;
}

export const formatCount = (id: Extract<MessageId, `count.${string}`>, count: number) =>
  message(id, { count });
