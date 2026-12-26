import type { Locale } from "./locales";
import zhHans from "../catalogs/zh-Hans/draft.json" with { type: "json" };
import es from "../catalogs/es/draft.json" with { type: "json" };
import ar from "../catalogs/ar/draft.json" with { type: "json" };
import ptBR from "../catalogs/pt-BR/draft.json" with { type: "json" };
import id from "../catalogs/id/draft.json" with { type: "json" };
import fr from "../catalogs/fr/draft.json" with { type: "json" };
import ja from "../catalogs/ja/draft.json" with { type: "json" };
import ru from "../catalogs/ru/draft.json" with { type: "json" };
import de from "../catalogs/de/draft.json" with { type: "json" };
import hi from "../catalogs/hi/draft.json" with { type: "json" };
import ko from "../catalogs/ko/draft.json" with { type: "json" };

interface ProductDraft {
  emails: Readonly<Record<string, string>>;
  errors: Readonly<Record<string, string>>;
  validation: Readonly<Record<string, string>>;
  topics: Readonly<Record<string, string>>;
  vocabulary: Readonly<Record<string, string>>;
}

export const PRODUCT_DRAFTS: Partial<Record<Locale, ProductDraft>> = {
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
