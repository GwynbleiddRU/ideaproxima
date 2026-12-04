import { useInfiniteQuery } from "@tanstack/react-query";
import { http } from "@/api/http";
import { moderationPages, type Notice } from "@/api/moderation";
import { useApiMutation } from "@/api/mutation";
import { useSession } from "@/api/session";
import { PageHeader } from "@/components/PageHeader";
import forms from "@/components/forms.module.scss";
import { formatDateTime } from "@/lib/format";
import { useMessage } from "@/locales/react";
import { Badge } from "@/ui/Badge";
import { Button } from "@/ui/Button";
import { control, Field } from "@/ui/Field";
import { ErrorState, FormError, LoadingBlock } from "@/ui/Feedback";
import styles from "./moderation.module.scss";

export function NoticesPage() {
  const { me } = useSession();
  return me ? <Inbox key={me.id} viewer={me.id} /> : null;
}

function Inbox({ viewer }: { viewer: string }) {
  const t = useMessage();
  const notices = useInfiniteQuery(moderationPages<Notice>(viewer, "/me/moderation"));
  return (
    <div className="container">
      <title>{t("common.pageTitle", { title: t("nav.moderationNotices") })}</title>
      <PageHeader eyebrow={t("nav.account")} title={t("nav.moderationNotices")} />
      <div className={styles.stack}>
        {notices.isPending && <LoadingBlock />}
        {notices.error && <ErrorState error={notices.error} onRetry={() => void notices.refetch()} />}
        {notices.data?.pages[0]?.items.length === 0 && <p>{t("review.emptyInbox")}</p>}
        {notices.data?.pages
          .flatMap((p) => p.items)
          .map((notice) => (
            <NoticeCard key={notice.id} notice={notice} />
          ))}
        {notices.hasNextPage && (
          <Button loading={notices.isFetchingNextPage} onClick={() => void notices.fetchNextPage()}>
            {t("review.more")}
          </Button>
        )}
      </div>
    </div>
  );
}
function NoticeCard({ notice }: { notice: Notice }) {
  const t = useMessage();
  const appeal = useApiMutation(
    (statement: string) => http.post(`/moderation/decisions/${notice.id}/appeal`, { statement }),
    [["moderation"]],
    { inlineErrors: true },
  );
  return (
    <article className={styles.sheet}>
      <div className={styles.line}>
        <Badge>
          {t(notice.recipient === "author" ? "review.recipientAuthor" : "review.recipientReporter")}
        </Badge>
        <span className={styles.meta}>
          {formatDateTime(notice.createdAt)} · {t(notice.automated ? "review.automated" : "review.human")}
        </span>
      </div>
      <h2>{t(`review.result.${notice.accountAction ?? notice.outcome}`)}</h2>
      <p className={styles.meta}>
        {t(`report.${notice.target.kind}`)} {notice.target.id} {notice.target.field} ·{" "}
        {t("review.decisionId", { id: notice.id })}
        {notice.reason && <> · {t(`review.${notice.reason}`)}</>}
      </p>
      <p lang={notice.language} dir="auto">
        {notice.redacted ? t("review.redacted") : notice.statement}
      </p>
      {notice.restrictedUntil && <p>{t("review.until", { date: formatDateTime(notice.restrictedUntil) })}</p>}
      {notice.recipient === "author" && notice.appealStatus === "available" && (
        <form
          className={forms.form}
          onSubmit={(event) => {
            event.preventDefault();
            appeal.mutate(String(new FormData(event.currentTarget).get("statement")).trim());
          }}
        >
          <h3>{t("review.appeal")}</h3>
          <p>{t("review.appealHelp")}</p>
          <Field label={t("review.appealText")}>
            {(p) => (
              <textarea {...p} name="statement" className={control} required minLength={3} maxLength={1000} />
            )}
          </Field>
          <FormError error={appeal.error} />
          <div>
            <Button type="submit" variant="primary" loading={appeal.isPending} retryError={appeal.error}>
              {t("review.submitAppeal")}
            </Button>
          </div>
        </form>
      )}
      {notice.appealStatus && notice.appealStatus !== "available" && (
        <p role="status">{t(`review.${notice.appealStatus}`)}</p>
      )}
    </article>
  );
}
