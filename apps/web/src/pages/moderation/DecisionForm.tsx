import { useState } from "react";
import { LIMITS, MODERATION_REASONS } from "@ideaproxima/domain";
import { http } from "@/api/http";
import type { Decision, ReviewCase } from "@/api/moderation";
import { useApiMutation } from "@/api/mutation";
import forms from "@/components/forms.module.scss";
import { useMessage } from "@/locales/react";
import { Button } from "@/ui/Button";
import { control, Field } from "@/ui/Field";
import { FormError } from "@/ui/Feedback";

type Action = Exclude<Decision["outcome"], "account_action"> | NonNullable<Decision["accountAction"]>;

function choices(review: ReviewCase, original?: Decision): Action[] {
  if (original) {
    const reverse: Partial<Record<Action, Action>> = {
      hide: "restore",
      restore: "hide",
      redact: "unredact",
      unredact: "redact",
      restrict: "unrestrict",
      unrestrict: "restrict",
      deactivate: "reactivate",
      reactivate: "deactivate",
      hide_contributions: "restore_contributions",
    };
    const previous = original.accountAction ?? original.outcome;
    const inverse = previous === "account_action" ? undefined : reverse[previous];
    return inverse ? ["no_action", inverse] : ["no_action"];
  }
  if (review.confirmationOf)
    return review.target.field ? ["redact", "unredact", "no_action"] : ["hide", "restore", "no_action"];
  if (review.target.field) return ["no_action", "redact", "unredact"];
  if (review.target.kind === "person")
    return ["no_action", "restrict", "unrestrict", "deactivate", "reactivate"];
  return ["no_action", "hide", "restore"];
}

type Props = { review: ReviewCase; original?: Decision } | { handle: string; onDone: () => void };
export function DecisionForm(props: Props) {
  const t = useMessage();
  const account = "handle" in props;
  const options: Action[] = account
    ? ["restrict", "unrestrict", "hide_contributions"]
    : choices(props.review, props.original);
  const [action, setAction] = useState<Action>(options[0]!);
  const submit = useApiMutation(
    (data: FormData) => {
      const body = {
        statement: String(data.get("statement")).trim(),
        reason: action === "no_action" ? "none" : String(data.get("reason")),
        internalNote: String(data.get("internalNote") ?? "").trim(),
      };
      const until = action === "restrict" ? new Date(String(data.get("until"))).toISOString() : undefined;
      if (account) {
        const path =
          action === "hide_contributions"
            ? `/moderation/people/${props.handle}/hide-contributions`
            : `/people/${props.handle}/${action}`;
        return http.post(path, { ...body, until });
      }
      const accountAction =
        action === "restrict" ||
        action === "unrestrict" ||
        action === "deactivate" ||
        action === "reactivate";
      return http.post(
        `/moderation/cases/${props.review.id}/decision`,
        accountAction
          ? {
              ...body,
              outcome: "account_action",
              action: {
                kind: action,
                until,
                keepProfile: action === "deactivate" ? data.has("keepProfile") : undefined,
              },
            }
          : { ...body, outcome: action },
      );
    },
    [[]],
    { inlineErrors: true, success: "toast.decisionRecorded" },
  );
  return (
    <form
      className={forms.form}
      onSubmit={(event) => {
        event.preventDefault();
        submit.mutate(new FormData(event.currentTarget), { onSuccess: account ? props.onDone : undefined });
      }}
    >
      <Field label={t(account ? "review.account_action" : "review.outcome")}>
        {(p) => (
          <select
            {...p}
            value={action}
            onChange={(e) => setAction(e.target.value as Action)}
            className={control}
          >
            {options.map((a) => (
              <option key={a} value={a}>
                {t(!account && props.review.appeal && a === "no_action" ? "review.uphold" : `review.${a}`)}
              </option>
            ))}
          </select>
        )}
      </Field>
      {action === "restrict" && (
        <Field label={t("review.restrictUntil")} hint={t("review.restrictHelp")}>
          {(p) => <input {...p} type="datetime-local" name="until" required className={control} />}
        </Field>
      )}
      {action === "deactivate" && (
        <label>
          <input type="checkbox" name="keepProfile" /> {t("review.keepProfile")}
        </label>
      )}
      {action === "hide_contributions" && <p>{t("review.cleanupHelp")}</p>}
      {action !== "no_action" && (
        <Field label={t("review.reason")}>
          {(p) => (
            <select
              {...p}
              name="reason"
              className={control}
              required
              defaultValue={
                account
                  ? ""
                  : (props.original?.reason ??
                    props.review.reports[0]?.reason ??
                    props.review.noticeReason ??
                    "")
              }
            >
              <option value="">{t("review.choose")}</option>
              {MODERATION_REASONS.map((r) => (
                <option key={r} value={r}>
                  {t(`review.${r}`)}
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
      <Field label={t("review.statement")} hint={t("review.publicHelp")}>
        {(p) => (
          <textarea
            {...p}
            name="statement"
            required
            minLength={3}
            maxLength={LIMITS.rationale.max}
            className={control}
          />
        )}
      </Field>
      <details>
        <summary>{t("review.staff")}</summary>
        <Field label={t("review.staff")}>
          {(p) => <textarea {...p} name="internalNote" maxLength={1000} className={control} />}
        </Field>
      </details>
      <FormError error={submit.error} />
      <div>
        <Button
          type="submit"
          variant={action === "hide_contributions" ? "danger" : "primary"}
          retryError={submit.error}
          loading={submit.isPending}
        >
          {t(account ? `review.${action}` : "review.record")}
        </Button>
      </div>
    </form>
  );
}
