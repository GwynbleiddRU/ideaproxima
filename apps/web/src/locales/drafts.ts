import type { Locale } from "@ideaproxima/i18n/locales";
import zhHans from "./drafts/zh-Hans.json" with { type: "json" };
import es from "./drafts/es.json" with { type: "json" };
import ar from "./drafts/ar.json" with { type: "json" };
import ptBR from "./drafts/pt-BR.json" with { type: "json" };
import id from "./drafts/id.json" with { type: "json" };
import fr from "./drafts/fr.json" with { type: "json" };
import ja from "./drafts/ja.json" with { type: "json" };
import ru from "./drafts/ru.json" with { type: "json" };
import de from "./drafts/de.json" with { type: "json" };
import hi from "./drafts/hi.json" with { type: "json" };
import ko from "./drafts/ko.json" with { type: "json" };

export const UI_DRAFTS: Partial<Record<Locale, Readonly<Record<string, string>>>> = {
  "zh-Hans": zhHans,
  es,
  ar,
  "pt-BR": ptBR,
  id,
  fr,
  ja,
  ru,
  de,
  hi,
  ko,
};
