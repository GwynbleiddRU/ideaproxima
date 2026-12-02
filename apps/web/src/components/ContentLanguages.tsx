import { Languages } from "lucide-react";
import { useSession } from "@/api/session";
import { languageName } from "@/lib/content-language";
import { useLocale, useMessage } from "@/locales/react";
import { Segmented } from "@/ui/Segmented";
import styles from "./ContentLanguages.module.scss";

export function useReadingLanguages() {
  const { account } = useSession();
  const locale = useLocale();
  return account?.preferences.contentLanguages ?? (locale === "en" ? ["en"] : [locale, "en"]);
}

export function LanguageLabel({ language }: { language: string }) {
  const locale = useLocale();
  const t = useMessage();
  return (
    <span className={styles.label}>
      <Languages aria-hidden />
      {language === "und" ? t("content.unknown") : languageName(language, locale)}
    </span>
  );
}

export function LanguageFilter({
  languages,
  all,
  onChange,
}: {
  languages: string[];
  all: boolean;
  onChange: (all: boolean) => void;
}) {
  const t = useMessage();
  const locale = useLocale();
  return (
    <div className={styles.filter}>
      <div>
        <strong>{t("content.languages")}</strong>
        <small>
          {all
            ? t("content.showingAll")
            : new Intl.ListFormat(locale).format(languages.map((tag) => languageName(tag, locale)))}
        </small>
      </div>
      <Segmented
        label={t("content.languages")}
        value={all ? "all" : "mine"}
        onChange={(value) => onChange(value === "all")}
        options={[
          { value: "mine", label: t("content.mine") },
          { value: "all", label: t("content.all") },
        ]}
      />
    </div>
  );
}
