import { policyPages } from "@ideaproxima/contracts/routes";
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
            {t("policy.fallback")}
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
