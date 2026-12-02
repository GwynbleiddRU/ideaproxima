import { isLocale, localeInfo } from "@ideaproxima/i18n/locales";

export function contentAttrs(lang = "und") {
  if (isLocale(lang)) return { lang, dir: localeInfo(lang).direction };
  if (lang !== "und") {
    try {
      const locale = new Intl.Locale(lang) as Intl.Locale & {
        getTextInfo?: () => { direction: string };
        textInfo?: { direction: string };
      };
      const direction = locale.getTextInfo?.().direction ?? locale.textInfo?.direction;
      if (direction) return { lang, dir: direction };
      if (!locale.script && isLocale(locale.language))
        return { lang, dir: localeInfo(locale.language).direction };
    } catch {
      // Private-use tags have no known direction. Let the browser use the first strong character.
    }
  }
  return { lang, dir: "auto" };
}

export function languageName(tag: string, locale: string) {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(tag) ?? tag;
  } catch {
    // Private-use BCP 47 tags may have no Intl representation.
    return tag;
  }
}
