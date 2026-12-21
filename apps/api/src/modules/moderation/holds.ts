import { and, eq, inArray, isNull, sql, type SQL, type SQLWrapper } from "drizzle-orm";
import type { ModeratableKind } from "@ideaproxima/contracts";
import { decideModeration } from "@ideaproxima/domain";
import { moderationHolds as holds } from "../../db/schema";
import { queryRows } from "../../db/client";
import { inTransaction, isModerator, type Ctx } from "../shared/context";
import { enqueue } from "../jobs/queue";
import { recordActivity } from "../shared/activity";
import { flagCase, lockFlagTarget, subjectAuthor } from "./cases";
import { activeGrants, assessmentMode } from "./control";
import { surfaces } from "./surfaces";

const healthy = sql`screening_control.tripped_at is null and screening_control.healthy_until > clock_timestamp()`;
const active = sql`screening_hold.released_at is null and screening_hold.expires_at > clock_timestamp() and screening_hold.created_at >= screening_control.healthy_since and ${healthy}`;

function heldLanguages(ctx: Ctx) {
  const settings = ctx.moderation;
  return !settings || settings.mode !== "enforce" || settings.cutoffs.hide === null || isModerator(ctx)
    ? []
    : [
        ...new Set(
          activeGrants(settings)
            .map((g) => g.language)
            .filter((language) => assessmentMode(settings, language) === "enforce"),
        ),
      ];
}

/** Correlated outer IDs must be qualified even in a single-table Drizzle select. */
export function heldFromViewer(ctx: Ctx, kind: string | SQL, id: SQLWrapper) {
  const languages = heldLanguages(ctx);
  if (!languages.length) return sql`false`;
  return sql`exists(select 1 from moderation_holds screening_hold join moderation_control screening_control on screening_control.name='screening'
    where screening_hold.subject_kind=${kind} and screening_hold.subject_id=${id} and ${inArray(sql`screening_hold.language`, languages)} and screening_hold.author_id is distinct from ${ctx.actor?.id ?? null}::uuid and ${active})`;
}

/** Recheck durable whole-subject visibility in the same snapshot as the deadline so a hold-to-hide
 * transition between DTO hydration queries cannot expose the original text. */
export async function obscuredIds(ctx: Ctx, kind: ModeratableKind, ids: string[]) {
  const languages = heldLanguages(ctx);
  if (!languages.length || !ids.length) return new Set<string>();
  const rows = await queryRows<{ id: string }>(
    ctx.db,
    sql`select distinct screening_hold.subject_id as id from moderation_holds screening_hold join moderation_control screening_control on screening_control.name='screening'
    where screening_hold.subject_kind=${kind} and ${inArray(sql`screening_hold.subject_id`, ids)} and ${inArray(sql`screening_hold.language`, languages)} and screening_hold.author_id is distinct from ${ctx.actor?.id ?? null}::uuid and ${active}
    union select v.subject_id from content_visibility v where v.subject_kind=${kind} and ${inArray(sql`v.subject_id`, ids)} and v.field=''`,
  );
  return new Set(rows.map((r) => r.id));
}

export function visibleSubject(ctx: Ctx, kind: ModeratableKind) {
  const { table, id } = surfaces[kind];
  const qualified = sql`${table}.${sql.identifier(id.name)}`;
  if (kind === "idea") return visibleIdea(ctx, sql`ideas.current_revision_id`);
  return sql`not ${heldFromViewer(ctx, kind, qualified)}`;
}

export const visibleIdea = (ctx: Ctx, currentRevision: SQL) =>
  sql`not ${heldFromViewer(ctx, "revision", currentRevision)}`;

/** Called by the publishing transaction after its registry triggers enqueue the changed fields. The
 * immutable revision covers both the history and its current idea projection. Unknown-language notes publish. */
export async function holdPublication(
  tx: Ctx,
  kind: ModeratableKind,
  id: string,
  language: string,
  ideaIds: string[],
) {
  const settings = tx.moderation;
  if (!settings || assessmentMode(settings, language) !== "enforce" || !settings.grants.length || !tx.actor)
    return;
  const tier = (await subjectAuthor(tx, tx.actor.id))?.tier ?? "anonymous";
  const policy = decideModeration(
    {},
    {
      mode: "enforce",
      language,
      tier,
      grants: activeGrants(settings),
      pending: { healthy: true, elapsedSeconds: 0, maxSeconds: settings.holdMaxSeconds },
    },
    settings.cutoffs,
  );
  if (policy.action !== "hold") return;
  const group = surfaces[kind];
  const fields = [...Object.keys(group.whole ?? {}), ...(group.languageFields ?? [])];
  const keys = fields.map((field) => kind + ":" + id + ":" + field);
  if (!keys.length) return;
  const inserted = await queryRows<{ id: string; expires: string }>(
    tx.db,
    sql`
    insert into moderation_holds(job_id, subject_kind,subject_id,field,language,author_id,created_at,expires_at)
    select j.id,${kind},${id}::uuid,j.payload->>'field',${language},${tx.actor.id}::uuid,clock_timestamp(),
      clock_timestamp() + make_interval(secs => ${settings.holdMaxSeconds})
    from jobs j join moderation_control screening_control on screening_control.name='screening'
    where j.kind='moderation.assess' and j.state='pending' and ${inArray(sql`j.dedupe_key`, keys)} and ${healthy}
    on conflict do nothing returning moderation_holds.job_id as id,moderation_holds.expires_at::text as expires`,
  );
  for (const hold of inserted) {
    await enqueue(tx, {
      kind: "moderation.release",
      payload: { jobId: hold.id },
      runAt: new Date(hold.expires),
    });
  }
  if (inserted.length)
    await recordActivity(
      { ...tx, actor: null },
      { action: "review.held", subject: { kind, id }, ideaIds, payload: { automated: true } },
    );
}

export async function holdStatus(tx: Ctx, jobId: string) {
  const [row] = await queryRows<{ active: boolean; released: boolean }>(
    tx.db,
    sql`
    select coalesce(${active},false) as active,screening_hold.released_at is not null as released
    from moderation_holds screening_hold left join moderation_control screening_control on screening_control.name='screening' where screening_hold.job_id=${jobId}`,
  );
  return row;
}

/** Release by assessment job ID so a retry cannot release a replacement publication. */
export async function releaseHold(tx: Ctx, jobId: string, flag: boolean) {
  const [hold] = await tx.db.select().from(holds).where(eq(holds.jobId, jobId));
  if (!hold || hold.releasedAt) return;
  const { subjectKind: kind, subjectId: id, field } = hold;
  const target = { kind, id, ...(Object.hasOwn(surfaces[kind].fields ?? {}, field) && { field }) };
  await lockFlagTarget(tx, target);
  const updated = await tx.db
    .update(holds)
    .set({ releasedAt: sql`clock_timestamp()` })
    .where(and(eq(holds.jobId, jobId), isNull(holds.releasedAt)))
    .returning({ id: holds.jobId });
  if (!updated.length) return;
  if (flag) await flagCase(tx, target, "standard", jobId);
  await enqueue(tx, {
    kind: "cache.purge",
    priority: 10,
    payload: { kind, id, ideaIds: [], author: hold.authorId },
  });
  await recordActivity(
    { ...tx, actor: null },
    { action: "review.released", subject: { kind, id }, payload: { automated: true } },
  );
}

export function expireHold(ctx: Ctx, jobId: string) {
  return inTransaction(ctx, async (tx) => {
    const status = await holdStatus(tx, jobId);
    if (status && !status.released) {
      if (status.active) throw new Error("Hold deadline has not elapsed");
      await releaseHold(tx, jobId, true);
    }
  });
}
