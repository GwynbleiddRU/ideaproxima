import { lazy, Suspense, useState } from "react";
import type { ModerationTarget } from "@ideaproxima/contracts";
import { useSession } from "@/api/session";
import { useMessage } from "@/locales/react";
import { loadExtendedEnglish } from "@/locales/runtime";
import { Button } from "@/ui/Button";

const ReportDialog = lazy(async () => {
  const [dialog] = await Promise.all([import("./ReportDialog"), loadExtendedEnglish()]);
  return dialog;
});
export type ReportField =
  | "displayName"
  | "affiliation"
  | "bio"
  | "changeNote"
  | "decisionNote"
  | "limitations"
  | "locator"
  | "withdrawnReason"
  | "organization"
  | "url"
  | "rationale"
  | "note";
export type ReportSubject = ModerationTarget & { fields?: readonly ReportField[]; field?: ReportField };

export function ReportButton({ kind, id, fields, field }: ReportSubject) {
  const { me } = useSession();
  const t = useMessage();
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  if (!me) return null;
  const subject = t(`report.${kind}`);
  const title = t("report.action", { subject });
  return (
    <>
      <Button size="sm" variant="quiet" onClick={() => setOpen(true)}>
        {title}
      </Button>
      {sent && <span role="status">{t("report.sent")}</span>}
      {open && (
        <Suspense fallback={null}>
          <ReportDialog
            title={title}
            target={{ kind, id, field }}
            fields={fields}
            onClose={() => setOpen(false)}
            onSent={() => {
              setSent(true);
              setOpen(false);
            }}
          />
        </Suspense>
      )}
    </>
  );
}
