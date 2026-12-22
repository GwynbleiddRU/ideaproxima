import { policyPages } from "@ideaproxima/contracts/routes";
import type { Locale } from "@ideaproxima/i18n/locales";
import { useRouterState } from "@tanstack/react-router";
import { Markdown } from "@/components/Markdown";
import { PolicyLinks } from "@/components/PolicyLinks";
import { useLocale, useMessage } from "@/locales/react";
import { policyFiles, policyHtml, splitPolicy } from "./policy-documents";
import styles from "./PolicyPage.module.scss";

const documents = import.meta.glob<string>(
  "../../../../docs/user/{content-policy,terms,privacy,contact,user-guide}*.md",
  {
    eager: true,
    import: "default",
    query: "?raw",
  },
);

const fallback: Record<Exclude<Locale, "en">, string> = {
  "zh-Hans": "该文档目前仅提供英文版。",
  es: "Por ahora, este documento solo está disponible en inglés.",
  ar: "هذه الوثيقة متاحة حاليًا باللغة الإنجليزية فقط.",
  "pt-BR": "Este documento está disponível apenas em inglês no momento.",
  id: "Dokumen ini saat ini hanya tersedia dalam bahasa Inggris.",
  fr: "Ce document est actuellement disponible uniquement en anglais.",
  ja: "この文書は現在、英語版のみご利用いただけます。",
  ru: "Этот документ пока доступен только на английском языке.",
  de: "Dieses Dokument ist derzeit nur auf Englisch verfügbar.",
  hi: "यह दस्तावेज़ फ़िलहाल केवल अंग्रेज़ी में उपलब्ध है।",
  ko: "이 문서는 현재 영어로만 제공됩니다.",
};

export function PolicyPage() {
  const t = useMessage();
  const locale = useLocale();
  const path = useRouterState({ select: (state) => state.location.pathname.replace(/^\/+|\/+$/g, "") });
  const name = (Object.keys(policyPages) as (keyof typeof policyPages)[]).find(
    (key) => policyPages[key] === path,
  )!;
  const file = "../../../../docs/user/" + policyFiles[name];
  const translation = locale === "en" ? undefined : documents[`${file}.${locale}.md`];
  const language = translation ? locale : "en";
  const source = translation ?? documents[file + ".md"]!;
  const [, title, body] = /^# ([^\r\n]+)\r?\n([\s\S]*)$/.exec(source)!;

  return (
    <div className={`container ${styles.layout}`}>
      <title>{t("common.pageTitle", { title })}</title>
      <PolicyLinks className={styles.navigation} />
      <article lang={language} dir="auto" className={styles.article}>
        <h1>{title}</h1>
        {locale !== "en" && !translation && (
          <p className={styles.fallback} lang={locale} dir="auto">
            {fallback[locale]}
          </p>
        )}
        {splitPolicy(body!).map((block, index) =>
          typeof block === "string" ? (
            <Markdown key={index} source={block} language={language} transformHtml={policyHtml} />
          ) : (
            <div
              key={index}
              className={styles.table}
              role="region"
              aria-label={t("policy.table")}
              tabIndex={0}
            >
              <table>
                <thead>
                  <tr>
                    {block.head.map((cell, column) => (
                      <th key={column} scope="col">
                        <Markdown source={cell} language={language} transformHtml={policyHtml} />
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {block.rows.map((row, i) => (
                    <tr key={i}>
                      {row.map((cell, column) => (
                        <td key={column}>
                          <Markdown source={cell} language={language} transformHtml={policyHtml} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ),
        )}
      </article>
    </div>
  );
}
