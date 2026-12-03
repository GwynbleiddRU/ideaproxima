import { ERROR_MESSAGES, type ErrorReason } from "@ideaproxima/domain";
import { VALIDATION_MESSAGES } from "../catalogs/en/validation";
import { errors } from "../catalogs/ru/errors";
import { validation } from "../catalogs/ru/validation";
import { emails } from "../catalogs/en/emails";
import { emails as ruMail } from "../catalogs/ru/emails";
import { emails as zhHansMail } from "../catalogs/zh-Hans/emails";
import { emails as esMail } from "../catalogs/es/emails";
import { emails as arMail } from "../catalogs/ar/emails";
import { emails as ptBRMail } from "../catalogs/pt-BR/emails";
import { emails as idMail } from "../catalogs/id/emails";
import { emails as frMail } from "../catalogs/fr/emails";
import { emails as jaMail } from "../catalogs/ja/emails";
import { emails as deMail } from "../catalogs/de/emails";
import { emails as hiMail } from "../catalogs/hi/emails";
import { emails as koMail } from "../catalogs/ko/emails";
import type { Locale } from "./locales";

export type ValidationMessage = keyof typeof VALIDATION_MESSAGES;
export type MessageId =
  `errors.${ErrorReason}` | `validation.${ValidationMessage}` | `emails.${keyof typeof emails}`;

export const MESSAGE_CATALOGUES: Partial<Record<Locale, Record<string, Readonly<Record<string, string>>>>> = {
  en: { errors: ERROR_MESSAGES, validation: VALIDATION_MESSAGES, emails },
  ru: { errors, validation, emails: ruMail },
  "zh-Hans": { emails: zhHansMail },
  es: { emails: esMail },
  ar: { emails: arMail },
  "pt-BR": { emails: ptBRMail },
  id: { emails: idMail },
  fr: { emails: frMail },
  ja: { emails: jaMail },
  de: { emails: deMail },
  hi: { emails: hiMail },
  ko: { emails: koMail },
};
