import { useInfiniteQuery } from "@tanstack/react-query";
import { getRouteApi, Link } from "@tanstack/react-router";
import { http } from "@/api/http";
import type { Decision, ReviewCase } from "@/api/moderation";
import { useApiMutation } from "@/api/mutation";
import { useSession } from "@/api/session";
import { PageHeader } from "@/components/PageHeader";
import { PersonLink } from "@/components/meta";
import { formatDateTime, formatNumber } from "@/lib/format";
import { useMessage } from "@/locales/react";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { ErrorState, FormError, LoadingBlock } from "@/ui/Feedback";
import { AccountActions } from "./AccountActions";
import { DecisionForm } from "./DecisionForm";
import styles from "./moderation.module.scss";

const route = getRouteApi("/moderation/cases/$caseId");
export function CasePage() {
  const { caseId } = route.useParams();
  const { me, isModerator } = useSession();
  return isModerator && me ? <CaseView key={caseId + me.id} caseId={caseId} viewer={me.id} /> : null;
}
function DecisionEntry({ decision }: { decision: Decision }) {
  const t = useMessage();
  return (
    <div className={styles.row}>
      <strong>
        {t(`review.${decision.accountAction ?? decision.outcome}`)}
        {decision.reason && <> · {t(`review.${decision.reason}`)}</>}
      </strong>
      <small>
        {t("review.decisionId", { id: decision.id })} · {formatDateTime(decision.createdAt)}
      </small>
      <blockquote lang={decision.language} dir="auto">
        {decision.statement}
      </blockquote>
      {decision.internalNote && (
        <p>
          {t("review.staff")} · <bdi>{decision.internalNote}</bdi>
        </p>
      )}
    </div>
  );
}
function CaseView({ caseId, viewer }: { caseId: string; viewer: string }) {
  const t = useMessage();
  const { isAdmin } = useSession();
  const path = `/moderation/cases/${caseId}`;
  const detail = useInfiniteQuery({
    queryKey: ["moderation", viewer, path],
    initialPageParam: {} as { beforeReport?: string; beforeDecision?: string },
    queryFn: ({ signal, pageParam }) => http.get<ReviewCase>(path, pageParam, signal),
    getNextPageParam: (last, pages, params) => {
      const loadedReports = pages.reduce((n, p) => n + p.reports.length, 0);
      const loadedDecisions = pages.reduce((n, p) => n + p.decisions.length, 0);
      if (loadedReports >= last.reportCount && loadedDecisions >= last.decisionCount) return undefined;
      return {
        beforeReport: last.reports.at(-1)?.id ?? params.beforeReport,
        beforeDecision: last.decisions.at(-1)?.id ?? params.beforeDecision,
      };
    },
    staleTime: 0,
    refetchInterval: 30000,
  });
  const lease = useApiMutation(
    (action: "claim" | "release") => http.post(path + "/" + action),
    [["moderation"]],
    { inlineErrors: true },
  );
  const review = detail.data?.pages[0];
  if (!detail.data || !review)
    return detail.error ? (
      <ErrorState error={detail.error} onRetry={() => void detail.refetch()} />
    ) : (
      <LoadingBlock />
    );
  const reports = detail.data.pages.flatMap((p) => p.reports);
  const decisions = detail.data.pages.flatMap((p) => p.decisions);
  const original = decisions.find((decision) => decision.id === review.appeal?.decisionId);
  const involved =
    review.authorId === viewer ||
    reports.some((report) => report.reporterId === viewer) ||
    original?.decidedBy === viewer;
  const mine = review.assignedTo === viewer;
  const title = t(
    review.appeal ? "review.reviewAppeal" : review.confirmationOf ? "review.confirmAutomated" : "review.case",
  );
  return (
    <div className="container">
      <title>{t("common.pageTitle", { title })}</title>
      <PageHeader
        eyebrow={
          <Link className="link" to="/moderation/cases">
            {t("nav.moderatorQueue")}
          </Link>
        }
        title={title}
      />
      <div className={styles.layout}>
        <article className={styles.sheet}>
          <div className={styles.line}>
            <Badge tone={review.severity === "critical" ? "danger" : "neutral"}>
              {t(`review.${review.severity}`)}
            </Badge>
            <span>
              {t(`report.${review.target.kind}`)} {review.target.id} {review.target.field} · {review.language}
            </span>
          </div>
          <h2>{t("review.snapshot")}</h2>
          {Object.entries(review.snapshot)
            .filter(([, v]) => v)
            .map(([field, value]) => (
              <div key={field}>
                <small>{field}</small>
                <blockquote dir="auto" lang={review.language}>
                  {value}
                </blockquote>
              </div>
            ))}
          {review.author && (
            <>
              <div>
                <PersonLink person={review.author.person} /> · {t(`account.tier.${review.author.tier}`)}
              </div>
              <details>
                <summary>{t("review.history", { count: review.author.priorDecisions })}</summary>
                {review.author.recentDecisions.map((decision) => (
                  <p key={decision.id}>
                    <Link
                      to="/moderation/cases/$caseId"
                      params={{ caseId: decision.caseId }}
                      className="link"
                    >
                      {t(`review.${decision.outcome}`)} · {formatDateTime(decision.createdAt)}
                    </Link>
                  </p>
                ))}
              </details>
            </>
          )}
          {review.assessments.length > 0 && (
            <section className={styles.assessments}>
              <h3>{t("review.assessments")}</h3>
              {review.assessments.map((a) => {
                const score = a.scores[a.label];
                const [name, build] = a.classifier.split("@");
                return (
                  <div key={a.id} className={styles.assessment}>
                    <div className={styles.line}>
                      <strong title={a.classifier}>
                        {name?.replace(/\.gguf$/, "")}
                        {!build || build.includes("/") ? "" : "@" + build}
                      </strong>
                      <Badge tone="neutral">{t(`review.label.${a.label}`)}</Badge>
                    </div>
                    {a.categories.length > 0 && <div dir="auto">{a.categories.join(", ")}</div>}
                    <div className={styles.meta}>
                      {a.scores.spam !== undefined
                        ? t("review.spamScore", { score: formatNumber(a.scores.spam) })
                        : score === undefined
                          ? t("review.noScore")
                          : t("review.labelScore", { score: formatNumber(score) })}
                      {" · "}
                      {t(`review.mode.${a.mode}`)}
                      <div>
                        <bdi>{a.surface}</bdi> · {t("review.chunk", { chunk: a.chunk + 1, total: a.chunks })}{" "}
                        · <bdi>{a.language}</bdi>
                      </div>
                      {a.truncated && <div>{t("review.truncated")}</div>}
                      <div>
                        {formatDateTime(a.createdAt)}
                        {a.flagged && (
                          <>
                            {" "}
                            · {t("review.flagged")}
                            {a.reason && <> · {t(`review.${a.reason}`)}</>}
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </section>
          )}
          {reports.length > 0 && (
            <section>
              <h3>{t("review.reports")}</h3>
              {reports.map((report) => (
                <div key={report.id} className={styles.row}>
                  <small>
                    {report.reporterId} · {t(`review.${report.reason}`)} · {formatDateTime(report.createdAt)}
                  </small>
                  <p lang={report.language} dir="auto">
                    {report.note}
                  </p>
                </div>
              ))}
            </section>
          )}
          {review.reference && (
            <p>
              {t("review.reference")} · {review.reference}
            </p>
          )}
          {review.appeal && (
            <>
              <h3>{t("review.appealEvidence")}</h3>
              <blockquote dir="auto" lang={review.appeal.language}>
                {review.appeal.statement}
              </blockquote>
              <h3>{t("review.original")}</h3>
              {original ? <DecisionEntry decision={original} /> : <p>{t("review.originalMissing")}</p>}
            </>
          )}
          {decisions.some((decision) => decision !== original) && (
            <section>
              <h3>{t("review.previous")}</h3>
              {decisions
                .filter((decision) => decision !== original)
                .map((decision) => (
                  <DecisionEntry key={decision.id} decision={decision} />
                ))}
            </section>
          )}
          {detail.hasNextPage && (
            <Button onClick={() => void detail.fetchNextPage()} loading={detail.isFetchingNextPage}>
              {t("review.more")}
            </Button>
          )}
          {detail.error && <ErrorState error={detail.error} />}
          {review.author && !involved && (isAdmin || review.author.tier !== "staff") && (
            <AccountActions handle={review.author.person.handle} />
          )}
        </article>
        <aside className={styles.sheet}>
          <h2>{t("review.caseDecision")}</h2>
          <p>
            {t(`review.${review.state}`)}
            {review.assignedUntil && (
              <> · {t("review.leased", { date: formatDateTime(review.assignedUntil) })}</>
            )}
          </p>
          {review.state !== "decided" &&
            (involved ? (
              <p>{t("review.independent")}</p>
            ) : (
              <>
                {(!review.assignedTo || mine) && (
                  <div className={styles.line}>
                    <Button onClick={() => lease.mutate("claim")} loading={lease.isPending}>
                      {t(mine ? "review.renew" : "review.claim")}
                    </Button>
                    {mine && (
                      <Button onClick={() => lease.mutate("release")} disabled={lease.isPending}>
                        {t("review.release")}
                      </Button>
                    )}
                  </div>
                )}
                <FormError error={lease.error} />
                {mine && (!review.appeal || original) && <DecisionForm review={review} original={original} />}
              </>
            ))}
        </aside>
      </div>
    </div>
  );
}
