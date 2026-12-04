import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { useInfiniteQuery } from "@tanstack/react-query";
import type { CaseDto } from "@ideaproxima/contracts";
import { CASE_STATES, MODERATION_REASONS, MODERATION_SEVERITIES } from "@ideaproxima/domain";
import { moderationPages } from "@/api/moderation";
import { useSession } from "@/api/session";
import { PageHeader } from "@/components/PageHeader";
import { formatDateTime } from "@/lib/format";
import { useMessage } from "@/locales/react";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { control, Field } from "@/ui/Field";
import { LoadingBlock, ErrorState } from "@/ui/Feedback";
import styles from "./moderation.module.scss";

export function QueuePage() {
  const { me, isModerator } = useSession();
  return me && isModerator ? <Queue key={me.id} viewer={me.id} /> : null;
}
function Queue({ viewer }: { viewer: string }) {
  const t = useMessage();
  const [filters, setFilters] = useState<Record<string, string>>({});
  const cases = useInfiniteQuery(moderationPages<CaseDto>(viewer, "/moderation/cases", filters));
  return (
    <div className="container">
      <title>{t("common.pageTitle", { title: t("nav.moderatorQueue") })}</title>
      <PageHeader title={t("nav.moderatorQueue")} />
      <section className={styles.sheet}>
        <form
          className={styles.filters}
          onSubmit={(event) => {
            event.preventDefault();
            const data = new FormData(event.currentTarget);
            setFilters(
              Object.fromEntries(Array.from(data, ([k, v]) => [k, String(v).trim()]).filter(([, v]) => v)),
            );
          }}
        >
          {(
            [
              ["state", CASE_STATES],
              ["severity", MODERATION_SEVERITIES],
              ["reason", MODERATION_REASONS],
            ] as const
          ).map(([field, choices]) => (
            <Field key={field} label={t(`review.${field}`)}>
              {(p) => (
                <select {...p} name={field} className={control}>
                  <option value="">{t(field === "state" ? "review.unresolved" : "review.all")}</option>
                  {choices.map((v) => (
                    <option key={v} value={v}>
                      {t(`review.${v}`)}
                    </option>
                  ))}
                </select>
              )}
            </Field>
          ))}
          <Field label={t("review.language")}>
            {(p) => (
              <input {...p} className={control} name="language" placeholder={t("review.languageHint")} />
            )}
          </Field>
          <Field label={t("review.assignee")}>
            {(p) => (
              <select {...p} className={control} name="assignee">
                <option value="">{t("review.all")}</option>
                <option value="unassigned">{t("review.unassigned")}</option>
                <option value={viewer}>{t("review.mine")}</option>
              </select>
            )}
          </Field>
          <Button type="submit">{t("review.filter")}</Button>
        </form>
        <p className={styles.meta}>{t("review.priority")}</p>
        {cases.isPending && <LoadingBlock />}
        {cases.error && <ErrorState error={cases.error} onRetry={() => void cases.refetch()} />}
        {cases.data?.pages[0]?.items.length === 0 && <p>{t("review.emptyQueue")}</p>}
        {cases.data?.pages
          .flatMap((p) => p.items)
          .map((c) => (
            <article key={c.id} className={styles.row}>
              <Link to="/moderation/cases/$caseId" params={{ caseId: c.id }} className="link">
                {t(
                  `review.${c.origin === "report" ? "reportOrigin" : c.origin === "appeal" ? "appealOrigin" : c.origin}`,
                )}{" "}
                · {t(`report.${c.target.kind}`)} {c.target.id} {c.target.field}
              </Link>
              <div className={styles.line}>
                <Badge tone={c.severity === "critical" ? "danger" : "neutral"}>
                  {t(`review.${c.severity}`)}
                </Badge>
                <span>
                  {t(`review.${c.state}`)} · {c.language} · {formatDateTime(c.openedAt)} ·{" "}
                  {c.assignedTo === viewer ? t("review.mine") : (c.assignedTo ?? t("review.unassigned"))}
                </span>
              </div>
            </article>
          ))}
        {cases.hasNextPage && (
          <Button onClick={() => void cases.fetchNextPage()} loading={cases.isFetchingNextPage}>
            {t("review.more")}
          </Button>
        )}
      </section>
    </div>
  );
}
