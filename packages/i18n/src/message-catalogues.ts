import { ERROR_MESSAGES, type ErrorReason } from "@ideaproxima/domain";
import { VALIDATION_MESSAGES } from "../catalogs/en/validation";
import { emails } from "../catalogs/en/emails";
import { DEFAULT_LOCALE, LOCALES, type Locale } from "./locales";
import { PRODUCT_DRAFTS } from "./drafts";

export type ValidationMessage = keyof typeof VALIDATION_MESSAGES;
export type MessageId =
  `errors.${ErrorReason}` | `validation.${ValidationMessage}` | `emails.${keyof typeof emails}`;

export const SOURCE_MESSAGES = { errors: ERROR_MESSAGES, validation: VALIDATION_MESSAGES, emails };

export const MESSAGE_CATALOGUES: Partial<Record<Locale, Record<string, Readonly<Record<string, string>>>>> =
  Object.fromEntries(
    LOCALES.map(({ tag }) => {
      if (tag === DEFAULT_LOCALE) return [tag, SOURCE_MESSAGES];
      const draft = PRODUCT_DRAFTS[tag];
      return [
        tag,
        { errors: draft?.errors ?? {}, validation: draft?.validation ?? {}, emails: draft?.emails ?? {} },
      ];
    }),
  );
