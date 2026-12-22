import { MODERATION_REASONS } from "@ideaproxima/domain";
import type { ReportRequest } from "@ideaproxima/contracts";
import { useMutation } from "@tanstack/react-query";
import type { ReportField, ReportSubject } from "./ReportButton";
import { http } from "@/api/http";
import { useMessage } from "@/locales/react";
import { Button } from "@/ui/Button";
import { Dialog } from "@/ui/Dialog";
import { control, Field } from "@/ui/Field";
import { FormError } from "@/ui/Feedback";
import forms from "./forms.module.scss";

export default function ReportDialog({
  target,
  fields,
  title,
  onClose,
  onSent,
}: {
  target: ReportSubject;
  fields?: readonly ReportField[];
  title: string;
  onClose: () => void;
  onSent: () => void;
}) {
  const t = useMessage();
  const report = useMutation({
    mutationFn: (body: ReportRequest) => http.post("/reports", body),
    meta: { inlineErrors: true },
    onSuccess: onSent,
  });
  return (
    <Dialog open onClose={onClose} title={title} description={t("review.privacyHelp")} size="sm">
      <form
        className={forms.form}
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          const reason = MODERATION_REASONS.find((r) => r === data.get("reason"));
          if (reason)
            report.mutate({
              target: { ...target, field: String(data.get("field") || target.field || "") || undefined },
              reason,
              note: String(data.get("note")).trim(),
            });
        }}
      >
        <a className="link" href="/policies/content" target="_blank" rel="noreferrer">
          {t("policy.content")}
        </a>
        {fields?.length ? (
          <Field label={t("review.part")}>
            {(p) => (
              <select {...p} className={control} name="field">
                <option value="">{t("review.whole")}</option>
                {fields.map((f) => (
                  <option key={f} value={f}>
                    {t(`review.${f}`)}
                  </option>
                ))}
              </select>
            )}
          </Field>
        ) : null}
        <Field label={t("review.reason")}>
          {(p) => (
            <select {...p} className={control} name="reason" required defaultValue="">
              <option disabled value="">
                {t("review.choose")}
              </option>
              {MODERATION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {t(`review.${r}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label={t("review.privateNote")}>
          {(p) => <textarea {...p} className={control} name="note" maxLength={1000} />}
        </Field>
        <FormError error={report.error} />
        <div className={forms.actions}>
          <Button onClick={onClose}>{t("common.cancel")}</Button>
          <Button type="submit" variant="primary" loading={report.isPending} retryError={report.error}>
            {t("review.send")}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
