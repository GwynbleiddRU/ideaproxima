import { MoreItems } from "@/components/MoreItems";
import { contentAttrs } from "@/lib/content-language";
import { vocabularyField } from "@/lib/vocabulary";
import { useMessage } from "@/locales/react";
import { useInfiniteQuery } from "@tanstack/react-query";
import { useState, type CSSProperties, type FormEvent } from "react";
import { ThumbsUp } from "lucide-react";
import type { ArgumentDto } from "@ideaproxima/contracts";
import { ARGUMENT_STANCE_INFO, ARGUMENT_STANCES, LIMITS, type ArgumentStance } from "@ideaproxima/domain";
import { useMarkUseful } from "@/api/discussion";
import { isApiError } from "@/api/http";
import { knowledgeQueries, useCreateArgument, useWithdrawArgument } from "@/api/knowledge";
import { useSession } from "@/api/session";
import { useAuthGate } from "@/components/auth";
import { EvaluateDialog } from "@/components/EvaluateDialog";
import forms from "@/components/forms.module.scss";
import { MetaLine, PersonLink, TimeAgo } from "@/components/meta";
import { ModerateButton } from "@/components/ModerateButton";
import { RatingMeter } from "@/components/Ratings";
import { ReasonDialog } from "@/components/ReasonDialog";
import { argumentStanceColor, ArgumentStanceBadge } from "@/components/status";
import { cx } from "@/lib/cx";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { control, Field, Fieldset } from "@/ui/Field";
import { FormError, Skeleton } from "@/ui/Feedback";
import styles from "./knowledge.module.scss";

type Keys = readonly (readonly unknown[])[];

/** "Useful" — a binary evaluation. Pressed state is remembered for this visit; counts come from the API. */
export function UsefulButton({
  kind,
  id,
  count,
  invalidate,
}: {
  kind: "comment" | "argument";
  id: string;
  count: number;
  invalidate: Keys;
}) {
  const t = useMessage();
  const gate = useAuthGate();
  const mark = useMarkUseful(invalidate);
  const [marked, setMarked] = useState(false);
  return (
    <Button
      variant="quiet"
      size="sm"
      icon={<ThumbsUp />}
      aria-pressed={marked}
      className={cx(marked && styles.usefulOn)}
      retryError={mark.error}
      loading={mark.isPending}
      onClick={() =>
        gate(() => mark.mutate({ kind, id, useful: !marked }, { onSuccess: () => setMarked(!marked) }))
      }
    >
      {count > 0 ? t("idea.argument.usefulCount", { count }) : t("idea.argument.useful")}
    </Button>
  );
}

/** A structured argument for, against, or qualifying an idea, a claim or another argument. */
export function ArgumentCard({
  argument,
  invalidate,
  depth = 0,
}: {
  argument: ArgumentDto;
  invalidate: Keys;
  depth?: number;
}) {
  const t = useMessage();
  const { me, isModerator } = useSession();
  const gate = useAuthGate();
  const [open, setOpen] = useState(false);
  const [dialog, setDialog] = useState<"assess" | "withdraw" | "reply" | null>(null);
  const withdraw = useWithdrawArgument([...invalidate, ["argument", argument.id]]);
  const withdrawn = !!argument.withdrawnAt;
  const style = { "--stance": argumentStanceColor(argument.stance) } as CSSProperties;

  return (
    <article className={cx(styles.argument, withdrawn && styles.withdrawn)} style={style}>
      <header className={styles.argumentHead}>
        <ArgumentStanceBadge stance={argument.stance} />
        {withdrawn && <Badge tone="danger">{t("common.withdrawn")}</Badge>}
        {argument.hidden && <Badge tone="warning">{t("common.hidden")}</Badge>}
      </header>
      <h3 {...contentAttrs(argument.language)} className={styles.argumentTitle}>
        {argument.title}
      </h3>
      <p {...contentAttrs(argument.language)} className={styles.argumentBody}>
        {argument.body}
      </p>
      {argument.derived.strength && (
        <div className={styles.argumentMeter}>
          <RatingMeter dimension="strength" summary={argument.derived.strength} size="sm" />
        </div>
      )}
      <footer className={styles.footer}>
        <MetaLine>
          <span>
            <PersonLink person={argument.author} />
          </span>
          <TimeAgo iso={argument.createdAt} />
        </MetaLine>
        <div className={styles.footerActions}>
          <UsefulButton
            kind="argument"
            id={argument.id}
            count={argument.derived.usefulCount}
            invalidate={invalidate}
          />
          {!withdrawn && (
            <Button variant="quiet" size="sm" onClick={() => gate(() => setDialog("assess"))}>
              {t("common.assess")}
            </Button>
          )}
          {depth < 3 && !withdrawn && (
            <Button variant="quiet" size="sm" onClick={() => gate(() => setDialog("reply"))}>
              {t("idea.argument.respond")}
            </Button>
          )}
          {argument.replyCount > 0 && (
            <Button variant="quiet" size="sm" aria-expanded={open} onClick={() => setOpen(!open)}>
              {t(open ? "idea.argument.hideResponses" : "idea.argument.showResponses", {
                count: argument.replyCount,
              })}
            </Button>
          )}
          {!withdrawn && (isModerator || me?.id === argument.author.id) && (
            <Button variant="quiet" size="sm" onClick={() => setDialog("withdraw")}>
              {t("common.withdraw")}
            </Button>
          )}
          <ModerateButton kind="argument" id={argument.id} hidden={argument.hidden} />
        </div>
      </footer>
      {dialog === "reply" && (
        <div className={styles.replyForm}>
          <ArgumentComposer
            target={{ kind: "argument", id: argument.id }}
            invalidate={[...invalidate, ["argument", argument.id]]}
            onDone={() => {
              setDialog(null);
              setOpen(true);
            }}
            compact
          />
        </div>
      )}
      {open && <Replies id={argument.id} invalidate={invalidate} depth={depth + 1} />}
      <EvaluateDialog
        open={dialog === "assess"}
        onClose={() => setDialog(null)}
        target={{ kind: "argument", id: argument.id }}
        subject={<bdi {...contentAttrs(argument.language)}>{argument.title}</bdi>}
        invalidate={invalidate}
      />
      <ReasonDialog
        open={dialog === "withdraw"}
        onClose={() => setDialog(null)}
        title={t("idea.argument.withdrawTitle")}
        description={t("idea.argument.withdrawHelp")}
        confirmLabel={t("common.withdraw")}
        danger
        onConfirm={(reason) => withdraw.mutateAsync({ argumentId: argument.id, reason })}
      />
    </article>
  );
}

function Replies({ id, invalidate, depth }: { id: string; invalidate: Keys; depth: number }) {
  const replies = useInfiniteQuery(knowledgeQueries.replies(id));
  const { data, isPending } = replies;
  if (isPending) return <Skeleton lines={2} />;
  return (
    <div className={styles.replies}>
      {data?.map((reply) => (
        <ArgumentCard
          key={reply.id}
          argument={reply}
          invalidate={[...invalidate, ["argument", id]]}
          depth={depth}
        />
      ))}
      <MoreItems query={replies} />
    </div>
  );
}

/** New argument: stance, a one-line claim of the argument, and the reasoning. */
export function ArgumentComposer({
  target,
  invalidate,
  onDone,
  compact,
  initialStance,
}: {
  target: { kind: "idea" | "claim" | "argument"; id: string };
  invalidate: Keys;
  onDone?: () => void;
  compact?: boolean;
  /** Preselect a stance, e.g. when opened from the "against" column. */
  initialStance?: ArgumentStance;
}) {
  const t = useMessage();
  const create = useCreateArgument(invalidate);
  const [stance, setStance] = useState<ArgumentStance>(
    initialStance ?? (target.kind === "argument" ? "opposes" : "supports"),
  );
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const errors = isApiError(create.error) ? create.error.fieldErrors : {};

  const submit = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(
      { target, stance, title: title.trim(), body: body.trim() },
      {
        onSuccess: () => {
          setTitle("");
          setBody("");
          onDone?.();
        },
      },
    );
  };

  return (
    <form onSubmit={submit} className={cx(forms.form, forms.tight)}>
      <Fieldset legend={target.kind === "argument" ? t("idea.argument.reply") : t("idea.argument.write")}>
        <div className={forms.choices}>
          {ARGUMENT_STANCES.map((s) => (
            <label key={s} className={forms.choice}>
              <input
                type="radio"
                name={`stance-${target.id}`}
                checked={stance === s}
                onChange={() => setStance(s)}
              />
              <strong>{vocabularyField("argumentStances", s, "label", ARGUMENT_STANCE_INFO[s].label)}</strong>
              {!compact && (
                <span>
                  {vocabularyField("argumentStances", s, "description", ARGUMENT_STANCE_INFO[s].description)}
                </span>
              )}
            </label>
          ))}
        </div>
      </Fieldset>
      <Field label={t("idea.argument.title")} error={errors.title}>
        {(p) => (
          <input
            {...p}
            className={control}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            maxLength={LIMITS.argumentTitle.max}
            required
          />
        )}
      </Field>
      <Field label={t("idea.argument.reasoning")} error={errors.body} hint={t("idea.argument.reasoningHint")}>
        {(p) => (
          <textarea
            {...p}
            className={control}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={LIMITS.argumentBody.max}
            required
            rows={compact ? 3 : 5}
          />
        )}
      </Field>
      <FormError error={create.error} />
      <div className={forms.actions}>
        {onDone && <Button onClick={onDone}>{t("common.cancel")}</Button>}
        <Button type="submit" variant="primary" retryError={create.error} loading={create.isPending}>
          {t("idea.argument.post")}
        </Button>
      </div>
    </form>
  );
}
