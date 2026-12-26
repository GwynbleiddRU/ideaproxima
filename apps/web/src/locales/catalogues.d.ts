declare module "virtual:web-catalogues" {
  import type { Messages } from "@lingui/core";
  import type { Locale } from "@ideaproxima/i18n/locales";

  export const pseudoAvailable: boolean;
  export const loadCatalogue: (
    locale: Locale | "en-XA",
    scope: "main" | "home" | "extended",
  ) => Promise<{
    english: Messages;
    translated: Messages;
  }>;
}
