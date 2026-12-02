import { useState, useEffect } from "react";
import { LOCALES } from "@ideaproxima/i18n/locales";
import { ChevronDown, Globe } from "lucide-react";
import { languageName } from "@/lib/content-language";
import { useLocale, useMessage } from "@/locales/react";
import { Field, control } from "@/ui/Field";
import { Button } from "@/ui/Button";
import styles from "./IdeaEditor.module.scss";

export function Declaration({
  language,
  sample,
  onChange,
}: {
  language: string;
  sample: string;
  onChange: (tag: string) => void;
}) {
  const locale = useLocale();
  const t = useMessage();
  const [prediction, setPrediction] = useState<{ sample: string; tag?: string }>();
  useEffect(() => {
    if (sample.length < 20) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void import("@ideaproxima/i18n/detect")
        .then(({ detectLanguage }) => {
          if (active) setPrediction({ sample, tag: detectLanguage(sample) });
        })
        .catch(() => {
          /* The author can still declare a language if the model fails to load. */
        });
    }, 400);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [sample]);
  const tag = prediction?.sample === sample ? prediction.tag : undefined;
  const suggestion = tag && tag !== language.split("-")[0] ? tag : undefined;
  const choices = [...new Set([...LOCALES.map((l) => l.tag), language, "und"])];
  return (
    <div className={styles.declaration}>
      <Field label={t("content.declare")}>
        {(props) => (
          <div className={styles.selectWrap}>
            <Globe aria-hidden />
            <select
              {...props}
              className={control}
              value={language}
              onChange={(e) => onChange(e.target.value)}
            >
              {choices.map((value) => (
                <option key={value} value={value}>
                  {value === "und" ? t("content.unknown") : languageName(value, locale)}
                </option>
              ))}
            </select>
            <ChevronDown aria-hidden />
          </div>
        )}
      </Field>
      {suggestion && (
        <p className={styles.suggestion}>
          {t("content.suggest", { language: languageName(suggestion, locale) })}
          <Button size="sm" onClick={() => onChange(suggestion)}>
            {t("content.use", { language: languageName(suggestion, locale) })}
          </Button>
        </p>
      )}
    </div>
  );
}
