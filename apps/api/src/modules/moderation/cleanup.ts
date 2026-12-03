import { and, eq, gt, or, sql, type SQL } from "drizzle-orm";
import { z } from "zod";
import { MODERATABLE_KINDS, type ModeratableKind } from "@ideaproxima/contracts";
import {
  activities,
  contentVisibility,
  jobs,
  moderationCases,
  moderationDecisions,
  outcomes,
  stageTransitions,
} from "../../db/schema";
import { enqueue, type Claim } from "../jobs/queue";
import { refreshIdeaMetrics } from "../metrics/service";
import { recordActivity } from "../shared/activity";
import { inTransaction, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";
import { moderationIdeaIds } from "./service";
import { surfaces } from "./surfaces";
import { setVisibility } from "./visibility";

export const cleanupPayload = z.object({
  decisionId: z.uuid(),
  surface: z.number().int().nonnegative().default(0),
  after: z.uuid().optional(),
  processed: z.boolean().optional(),
});
const batchSize = 32;
const targets = MODERATABLE_KINDS.flatMap((kind) => {
  const group = surfaces[kind];
  return [...(group.whole ? [""] : []), ...Object.keys(group.fields ?? {})].map((field) => ({ kind, field }));
});

async function candidates(
  tx: Ctx,
  kind: ModeratableKind,
  field: string,
  author: string,
  reviewer: string,
  cutoff: SQL,
  after?: string,
) {
  const group = surfaces[kind];
  const owner = group.fieldAuthors?.[field] ?? group.author;
  const owned =
    kind === "idea" && !field
      ? or(sql`${owner}=${author}`, sql`${group.otherWholeAuthor}=${author}`)
      : sql`${owner}=${author}`;
  const created =
    kind === "stage_transition"
      ? stageTransitions.occurredAt
      : kind === "outcome"
        ? outcomes.recordedAt
        : kind === "activity_note"
          ? sql`(select a.occurred_at from activities a where a.id=${group.id})`
          : sql`${group.table}.created_at`;
  const column = group.fields?.[field];
  return tx.db
    .selectDistinct({ id: sql<string>`${group.id}` })
    .from(group.table)
    .where(
      and(
        owned,
        sql`${created} <= ${cutoff}`,
        after ? gt(group.id, after) : undefined,
        !field && group.otherWholeAuthor
          ? sql`${group.otherWholeAuthor} is distinct from ${reviewer} and ${group.author} is distinct from ${reviewer}`
          : undefined,
        sql`not exists(select 1 from reports r where r.reporter_id=${reviewer} and r.subject_kind=${kind} and r.subject_id=${group.table}.${sql.identifier(group.id.name)} and r.field=${field})`,
        column ? sql`nullif(${column},'') is not null` : undefined,
        group.whole ? sql`${group.table.hiddenAt} is null` : undefined,
      ),
    )
    .orderBy(group.id)
    .limit(batchSize);
}

/** One surface and at most 32 subjects per transaction. A retried lease sees the committed page marker. */
export async function cleanupPage(ctx: Ctx, payload: z.infer<typeof cleanupPayload>, job: Claim) {
  await inTransaction(ctx, async (tx) => {
    const [page] = await tx.db
      .select({ payload: jobs.payload })
      .from(jobs)
      .where(eq(jobs.id, job.id))
      .for("update");
    if (!page || cleanupPayload.parse(page.payload).processed) return;
    const [review] = await tx.db
      .select({ d: moderationDecisions, author: moderationCases.authorId })
      .from(moderationDecisions)
      .innerJoin(moderationCases, eq(moderationCases.id, moderationDecisions.caseId))
      .where(eq(moderationDecisions.id, payload.decisionId));
    if (!review?.author || !review.d.decidedBy) return;
    const { d, author } = review;
    await lockKey(tx, "cleanup", d.appealOf ?? d.id);
    const [reversed] = await tx.db
      .select({ id: moderationDecisions.id })
      .from(moderationDecisions)
      .where(
        and(eq(moderationDecisions.appealOf, d.id), eq(moderationDecisions.outcome, "restore_contributions")),
      );
    if (reversed) return;
    const surface = targets[payload.surface];
    if (!surface) return;
    const { kind, field } = surface;
    const restore = d.outcome === "restore_contributions";
    const cutoff = sql`(select d.created_at from moderation_decisions d where d.id=${d.id})`;
    const rows = restore
      ? await tx.db
          .select({ id: contentVisibility.subjectId })
          .from(contentVisibility)
          .where(
            and(
              eq(contentVisibility.decisionId, d.appealOf!),
              eq(contentVisibility.subjectKind, kind),
              eq(contentVisibility.field, field),
              payload.after ? gt(contentVisibility.subjectId, payload.after) : undefined,
            ),
          )
          .orderBy(contentVisibility.subjectId)
          .limit(batchSize)
      : await candidates(tx, kind, field, author, d.decidedBy!, cutoff, payload.after);
    const changedIdeas = new Set<string>();
    for (const { id } of rows) {
      const target = { kind, id, field };
      if (!restore) {
        // A later individual decision takes precedence, including a restoration that removed the sparse row.
        await lockKey(tx, "visibility", kind, id);
        const [newer] = await tx.db
          .select({ id: activities.id })
          .from(activities)
          .where(
            and(
              eq(activities.subjectKind, kind),
              eq(activities.subjectId, id),
              sql`${activities.action} like 'moderation.%' and ${activities.occurredAt} > ${cutoff} and coalesce(${activities.payload}->>'bulkDecisionId','') <> ${d.id}`,
            ),
          )
          .limit(1);
        if (newer) continue;
      }
      const changed = await setVisibility(tx, target, restore ? null : field ? "redacted" : "hidden", d.id, {
        ifChanged: true,
        expectedDecision: restore ? d.appealOf! : undefined,
      });
      if (!changed) continue;
      const ideaIds = await moderationIdeaIds(tx, kind, id);
      await recordActivity(tx, {
        actorId: d.decidedBy!,
        action: "moderation.cleanup_item",
        subject: { kind, id },
        ideaIds,
        payload: {
          bulkDecisionId: d.id,
          field,
          outcome: restore ? (field ? "unredact" : "restore") : field ? "redact" : "hide",
        },
      });
      if (!field) for (const ideaId of ideaIds) changedIdeas.add(ideaId);
    }
    if (changedIdeas.size) await refreshIdeaMetrics(tx, [...changedIdeas]);
    const more = rows.length === batchSize;
    const next = more ? payload.surface : payload.surface + 1;
    if (next < targets.length)
      await enqueue(tx, {
        kind: "moderation.cleanup",
        payload: { decisionId: d.id, surface: next, after: more ? rows.at(-1)!.id : undefined },
      });
    await tx.db
      .update(jobs)
      .set({ payload: { ...payload, processed: true } })
      .where(eq(jobs.id, job.id));
  });
}
