import { and, desc, eq, lt, sql } from "drizzle-orm";
import { enqueueSelected } from "../jobs/queue";
import type { ModerationNotice } from "@ideaproxima/contracts";
import type { z } from "zod";
import { authorize, DomainError } from "@ideaproxima/domain";
import { isUuid } from "../../lib/ids";
import { appeals, moderationCases as cases, moderationDecisions as decisions } from "../../db/schema";
import { encodeCursor, keysetFrom, splitPage } from "../shared/pagination";
import type { Ctx } from "../shared/context";
import { caseTarget } from "./cases";

/** The inbox is a projection of immutable decisions. Mail jobs carry only recipient and decision IDs. */
export async function queueDecisionMail(
  tx: Ctx,
  caseId: string,
  decisionId: string,
  authorId: string | null,
  originalCaseId?: string,
) {
  await enqueueSelected(
    tx,
    "mail.send",
    "mail",
    sql`
    select jsonb_build_object('template','moderation','decisionId',${decisionId}::uuid,'personId',a.person_id,'locale','en') as payload
    from (select ${authorId}::uuid as person_id union select r.reporter_id from reports r where r.case_id=${originalCaseId ?? caseId}::uuid) recipients
    join accounts a on a.person_id=recipients.person_id`,
  );
}

async function noticesFor(ctx: Ctx, personId: string, limit: number, before?: string, decisionId?: string) {
  const recipients = sql`${cases.id} in (
    select c.id from moderation_cases c where c.author_id=${personId}
    union all select r.case_id from reports r where r.reporter_id=${personId}
    union all select c.id from reports r join moderation_decisions d on d.case_id=r.case_id
      join moderation_cases c on c.confirmation_of=d.id where r.reporter_id=${personId}
    union all select a.case_id from reports r join moderation_decisions d on d.case_id=r.case_id
      join appeals a on a.decision_id=d.id where r.reporter_id=${personId}
    union all select a.case_id from reports r join moderation_decisions machine on machine.case_id=r.case_id
      join moderation_cases c on c.confirmation_of=machine.id join appeals a on a.decision_id=c.decision_id where r.reporter_id=${personId})`;
  const rows = await ctx.db
    .select({
      decision: decisions,
      subject: cases,
      appealId: appeals.id,
      resolution: sql<
        string | null
      >`(select d.outcome from moderation_decisions d where d.appeal_of=${decisions.id})`,
      expired: sql<boolean>`now() > ${decisions.createdAt} + interval '6 months'`,
      redacted: sql<boolean>`exists(select 1 from content_visibility v where v.subject_kind='activity_note' and v.subject_id=${decisions.id} and v.field='note')`,
    })
    .from(decisions)
    .innerJoin(cases, eq(cases.id, decisions.caseId))
    .leftJoin(appeals, eq(appeals.decisionId, decisions.id))
    .where(
      and(
        recipients,
        before ? lt(decisions.id, before) : undefined,
        decisionId ? eq(decisions.id, decisionId) : undefined,
      ),
    )
    .orderBy(desc(decisions.id))
    .limit(limit);
  return rows.map(
    ({ decision: d, subject, appealId, resolution, expired, redacted }): z.infer<typeof ModerationNotice> => {
      const author = subject.authorId === personId;
      return {
        id: d.id,
        caseId: d.caseId,
        outcome: d.outcome,
        accountAction: d.accountAction,
        restrictedUntil: author ? (d.basis.until ?? null) : null,
        appealOf: d.appealOf,
        reason: d.reason,
        statement: redacted ? "" : d.statement,
        ...(redacted ? { redacted: true } : {}),
        language: d.language,
        decidedBy: d.decidedBy,
        automated: d.automated,
        createdAt: d.createdAt.toISOString(),
        target: caseTarget(subject),
        recipient: author ? "author" : "reporter",
        appealStatus: !author
          ? null
          : resolution
            ? resolution === "no_action"
              ? "upheld"
              : "overturned"
            : appealId
              ? "pending"
              : expired
                ? "expired"
                : "available",
      };
    },
  );
}

export async function moderationInbox(ctx: Ctx, query: { limit: number; cursor?: string }) {
  authorize(ctx.actor, "account.manage");
  const cursor = keysetFrom(query.cursor);
  if (cursor && !isUuid(cursor.id)) throw new DomainError("validation_failed", "invalid_cursor");
  const rows = await noticesFor(ctx, ctx.actor.id, query.limit + 1, cursor?.id);
  const { items, hasMore } = splitPage(rows, query.limit);
  const last = items.at(-1);
  return { items, nextCursor: hasMore && last ? encodeCursor({ id: last.id, t: last.createdAt }) : null };
}

export async function noticeForDelivery(ctx: Ctx, personId: string, decisionId: string) {
  return (await noticesFor(ctx, personId, 1, undefined, decisionId))[0];
}
