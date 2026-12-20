import { visibleSubject, visibleIdea } from "../moderation/holds";
import { searchExpressions } from "../search/query";
import { obscuredIds } from "../moderation/holds";
import { fieldRedactions } from "../moderation/visibility";
import { and, asc, count, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import type {
  IdeaDetail,
  ViewerState,
  RevisionsQuery,
  PageQuery,
  IdeaListItem,
  ListIdeasQuery,
  Page,
  RevisionDto,
  StageTransitionDto,
} from "@ideaproxima/contracts";
import {
  DomainError,
  IMPLEMENTING_INITIATIVE_KINDS,
  TESTING_INITIATIVE_KINDS,
  isDimensionKey,
  normalizeTag,
  normalizeIdeaSlug,
  readIdeaContent,
  notFound,
  stageRequirements,
  type StageEvidenceFacts,
} from "@ideaproxima/domain";
import { queryRows, type Database } from "../../db/client";
import {
  evaluations,
  ideaRevisions,
  ideaStewards,
  ideas,
  involvements,
  stageTransitions,
  stances,
} from "../../db/schema";
import { rankingGeneration } from "../metrics/rankings";
import { emptySignals, loadSignals } from "../metrics/service";
import { isModerator, type Ctx } from "../shared/context";
import { factPage, encodeCursor, fingerprint, scopedCursor, splitPage } from "../shared/pagination";
import { iso, isoOrNull, personRefs, refOrUnknown, topicRefsByIdea } from "../shared/refs";
import { isUuid } from "../../lib/ids";

export type IdeaRow = typeof ideas.$inferSelect;

/** Finds an idea by id or slug. Hidden ideas are invisible except to moderators. */
export async function findIdea(ctx: Ctx, ref: string): Promise<IdeaRow> {
  const where = isUuid(ref) ? eq(ideas.id, ref) : eq(ideas.slug, normalizeIdeaSlug(ref));
  const [idea] = await ctx.db
    .select()
    .from(ideas)
    .where(and(where, visibleSubject(ctx, "idea")))
    .limit(1);
  if (!idea || (idea.hiddenAt && !isModerator(ctx))) throw notFound("idea_not_found");
  return idea;
}

/**
 * Locks the idea row for the rest of the transaction: serialises revision and stage writes per idea.
 * FOR NO KEY UPDATE (not FOR UPDATE) so it does not block concurrent inserts that merely reference the idea
 * (stances, evaluations, comments take FOR KEY SHARE on it through their foreign keys).
 */
export async function lockIdea(ctx: Ctx, ideaId: string): Promise<IdeaRow> {
  const [idea] = await ctx.db
    .select()
    .from(ideas)
    .where(and(eq(ideas.id, ideaId), visibleSubject(ctx, "idea")))
    .for("no key update");
  if (!idea || (idea.hiddenAt && !isModerator(ctx))) throw notFound("idea_not_found");
  return idea;
}

export async function currentStewardIds(db: Database, ideaId: string): Promise<string[]> {
  const rows = await db
    .select({ personId: ideaStewards.personId })
    .from(ideaStewards)
    .where(and(eq(ideaStewards.ideaId, ideaId), isNull(ideaStewards.revokedAt)));
  return rows.map((r) => r.personId);
}

export async function isSteward(ctx: Ctx, ideaId: string): Promise<boolean> {
  if (!ctx.actor) return false;
  return (await currentStewardIds(ctx.db, ideaId)).includes(ctx.actor.id);
}

/** Hydrates list items for the given idea ids, preserving the given order and skipping hidden ideas. */
export async function listIdeaItems(ctx: Ctx, ids: readonly string[]): Promise<IdeaListItem[]> {
  if (!ids.length) return [];
  const rows = await ctx.db
    .select()
    .from(ideas)
    .where(
      isModerator(ctx)
        ? inArray(ideas.id, [...ids])
        : and(inArray(ideas.id, [...ids]), isNull(ideas.hiddenAt), visibleSubject(ctx, "idea")),
    );
  const byId = new Map(rows.map((r) => [r.id, r]));
  const [people, topicMap, signals] = await Promise.all([
    personRefs(
      ctx,
      rows.map((r) => r.proposedBy),
    ),
    topicRefsByIdea(
      ctx.db,
      rows.map((r) => r.id),
    ),
    loadSignals(
      ctx.db,
      rows.map((r) => r.id),
    ),
  ]);
  return ids
    .map((id) => byId.get(id))
    .filter((r): r is IdeaRow => !!r)
    .map((r) => ({
      id: r.id,
      slug: r.slug,
      language: r.language,
      title: r.title,
      summary: r.summary,
      stage: r.stage,
      stageChangedAt: iso(r.stageChangedAt),
      topics: topicMap.get(r.id) ?? [],
      tags: r.tags,
      proposedBy: refOrUnknown(people, r.proposedBy),
      createdAt: iso(r.createdAt),
      updatedAt: iso(r.updatedAt),
      signals: signals.get(r.id) ?? emptySignals(),
    }));
}

// ---------------------------------------------------------------- lenses

export async function listIdeas(ctx: Ctx, query: ListIdeasQuery, locale = "en"): Promise<Page<IdeaListItem>> {
  const scope = fingerprint([
    query.lens,
    query.topic,
    query.stage,
    query.tag,
    query.q,
    locale,
    [...new Set(query.language)].sort(),
    ctx.actor?.id,
    isModerator(ctx),
  ]);
  const cursor = scopedCursor(query.cursor, scope);
  const joins: SQL[] = [];
  let sort = sql`i.created_at`;
  let generation: string | undefined;
  const where: SQL[] = [
    isModerator(ctx) ? sql`true` : sql`i.hidden_at is null`,
    visibleIdea(ctx, sql`i.current_revision_id`),
  ];
  if (query.topic) {
    where.push(sql`exists (select 1 from idea_topics it join topics t on t.id = it.topic_id
      where it.idea_id = i.id and (t.slug = ${query.topic} or t.parent_id = (select p.id from topics p where p.slug = ${query.topic})))`);
  }
  if (query.language) where.push(inArray(sql`i.language`, query.language));
  if (query.stage) where.push(sql`i.stage = ${query.stage}`);
  if (query.tag) where.push(sql`${normalizeTag(query.tag)} = any(i.tags)`);
  if (query.q) {
    joins.push(sql`join search_documents d on d.subject_kind = 'idea' and d.subject_id = i.id`);
    if (!isModerator(ctx)) where.push(sql`d.visible`);
    where.push(searchExpressions(query.q, locale, "idea", isModerator(ctx)).match);
  }

  if (query.lens === "newest") {
    if (cursor) {
      if (cursor.g || cursor.v !== undefined) throw new DomainError("validation_failed", "invalid_cursor");
      where.push(sql`(i.created_at,i.id) < (select a.created_at,a.id from ideas a where a.id=${cursor.id})`);
    }
  } else {
    if (cursor && (!cursor.g || !isUuid(cursor.g) || !Number.isFinite(cursor.v)))
      throw new DomainError("validation_failed", "invalid_cursor");
    generation = await rankingGeneration(ctx, query.lens, cursor?.g);
    joins.push(sql`join ranking_entries r on r.idea_id=i.id and r.generation=${generation}`);
    sort = sql`r.value`;
    if (cursor) where.push(sql`(r.value,r.idea_id)<(${cursor.v},${cursor.id})`);
  }
  const rows = await queryRows<{ id: string; value: number }>(
    ctx.db,
    sql`select i.id, ${generation ? sort : sql`0`} as value from ideas i ${sql.join(joins, sql` `)}
      where ${sql.join(where, sql` and `)} order by ${sort} desc, ${generation ? sql`r.idea_id` : sql`i.id`} desc limit ${query.limit + 1}`,
  );
  // A purge may commit between validating a continuation and reading its entries.
  if (!rows.length && cursor?.g && query.lens !== "newest")
    await rankingGeneration(ctx, query.lens, cursor.g);
  const { items, hasMore } = splitPage(rows, query.limit);
  return {
    items: await listIdeaItems(
      ctx,
      items.map((r) => r.id),
    ),
    nextCursor: hasMore
      ? encodeCursor({
          f: scope,
          id: items[items.length - 1]!.id,
          g: generation,
          v: generation ? items[items.length - 1]!.value : undefined,
        })
      : null,
  };
}

// ---------------------------------------------------------------- detail

export async function gatherStageFacts(db: Database, ideaId: string): Promise<StageEvidenceFacts> {
  const list = (xs: readonly string[]) => sql.raw(xs.map((x) => `'${x}'`).join(", "));
  const [facts] = await queryRows<StageEvidenceFacts>(
    db,
    sql`
      with stewards as (select person_id from idea_stewards where idea_id = ${ideaId} and revoked_at is null)
      select
        (select count(distinct p) from (
           select evaluator_id as p from evaluations where idea_id = ${ideaId}
           union select author_id from arguments where idea_id = ${ideaId} and hidden_at is null
         ) x where p not in (select person_id from stewards))::int as "independentReviewers",
        (select count(*) from initiatives n where n.idea_id = ${ideaId} and n.hidden_at is null
           and n.kind in (${list(TESTING_INITIATIVE_KINDS)})
           and exists (select 1 from outcomes o where o.initiative_id = n.id))::int as "testsWithOutcomes",
        (select count(*) from initiatives n where n.idea_id = ${ideaId} and n.hidden_at is null
           and n.kind in (${list(IMPLEMENTING_INITIATIVE_KINDS)}) and n.status in ('active', 'completed'))::int as "implementations",
        (select count(*) from outcomes o join initiatives n on n.id = o.initiative_id
           where n.idea_id = ${ideaId} and n.hidden_at is null and length(trim(o.lessons)) > 0)::int as "outcomesWithLessons"
    `,
  );
  return facts!;
}

export async function getIdeaDetail(ctx: Ctx, ref: string): Promise<IdeaDetail> {
  const idea = await findIdea(ctx, ref);
  const [[item], [revision], stewardRows, facts, [pending]] = await Promise.all([
    listIdeaItems(ctx, [idea.id]),
    ctx.db.select().from(ideaRevisions).where(eq(ideaRevisions.id, idea.currentRevisionId!)),
    ctx.db
      .select()
      .from(ideaStewards)
      .where(and(eq(ideaStewards.ideaId, idea.id), isNull(ideaStewards.revokedAt)))
      .orderBy(asc(ideaStewards.grantedAt)),
    gatherStageFacts(ctx.db, idea.id),
    ctx.db
      .select({ n: count() })
      .from(ideaRevisions)
      .where(and(eq(ideaRevisions.ideaId, idea.id), eq(ideaRevisions.status, "proposed"))),
  ]);
  const refs = await personRefs(ctx, [revision!.authorId, ...stewardRows.map((s) => s.personId)]);

  const redact = await fieldRedactions(ctx, "revision", [revision!.id]);

  return {
    ...item!,
    revision: {
      id: revision!.id,
      number: revision!.number,
      author: refOrUnknown(refs, revision!.authorId),
      createdAt: iso(revision!.decidedAt ?? revision!.createdAt),
      ...redact(revision!.id, { changeNote: revision!.changeNote }),
    },
    sections: revision!.content.sections,
    stewards: stewardRows.map((s) => ({
      person: refOrUnknown(refs, s.personId),
      role: s.role,
      since: iso(s.grantedAt),
    })),
    hidden: !!idea.hiddenAt,
    stageRequirements: stageRequirements(facts),
    pendingRevisionProposals: pending?.n ?? 0,
  };
}

export async function getIdeaViewer(ctx: Ctx, ref: string): Promise<ViewerState> {
  if (!ctx.actor) throw new DomainError("unauthenticated", "sign_in_required");
  const idea = await findIdea(ctx, ref);
  const actorId = ctx.actor.id;
  const [steward, myStances, myRatings, myInvolvements] = await Promise.all([
    isSteward(ctx, idea.id),
    ctx.db
      .select({ kind: stances.kind })
      .from(stances)
      .where(and(eq(stances.ideaId, idea.id), eq(stances.personId, actorId), isNull(stances.retractedAt))),
    ctx.db
      .select({
        dimension: evaluations.dimension,
        value: evaluations.value,
        confidence: evaluations.confidence,
      })
      .from(evaluations)
      .where(
        and(
          eq(evaluations.ideaId, idea.id),
          eq(evaluations.evaluatorId, actorId),
          isNull(evaluations.supersededAt),
        ),
      ),
    ctx.db
      .select({ capacity: involvements.capacity, status: involvements.status })
      .from(involvements)
      .where(
        and(
          eq(involvements.ideaId, idea.id),
          eq(involvements.personId, actorId),
          isNull(involvements.supersededAt),
        ),
      ),
  ]);
  return {
    isSteward: steward,
    stances: myStances.map((s) => s.kind),
    ratings: myRatings.flatMap((r) =>
      isDimensionKey(r.dimension) ? [{ ...r, dimension: r.dimension }] : [],
    ),
    involvements: myInvolvements,
  };
}

// ---------------------------------------------------------------- history

type RevisionRow = typeof ideaRevisions.$inferSelect;

async function revisionDtos(ctx: Ctx, rows: RevisionRow[]): Promise<RevisionDto[]> {
  const refs = await personRefs(
    ctx,
    rows.flatMap((r) => [r.authorId, r.decidedBy]),
  );
  const held = await obscuredIds(
    ctx,
    "revision",
    rows.map((r) => r.id),
  );
  const project = await fieldRedactions(
    ctx,
    "revision",
    rows.map((r) => r.id),
  );
  return rows.map((r) => {
    const hidden = (!!r.hiddenAt || held.has(r.id)) && !isModerator(ctx);
    return {
      id: r.id,
      ideaId: r.ideaId,
      hidden: !!r.hiddenAt || hidden,
      number: r.number,
      status: r.status,
      author: refOrUnknown(refs, r.authorId),
      baseRevisionId: r.baseRevisionId,
      ...project(r.id, { changeNote: r.changeNote, decisionNote: r.decisionNote }),
      createdAt: iso(r.createdAt),
      decidedBy: r.decidedBy ? refOrUnknown(refs, r.decidedBy) : null,
      decidedAt: isoOrNull(r.decidedAt),
      ...(hidden ? { redacted: true as const, changeNote: "", decisionNote: "" } : {}),
      content: hidden
        ? { language: "und", title: "", summary: "", topics: [], tags: [], sections: {} }
        : readIdeaContent(r.content),
    };
  });
}

export async function listRevisions(ctx: Ctx, ideaRef: string, query: RevisionsQuery) {
  const idea = await findIdea(ctx, ideaRef);
  const { status } = query;
  const page = factPage(
    query,
    `revisions:${idea.id}:${status ?? "all"}`,
    [ideaRevisions.number, ideaRevisions.id],
    true,
  );
  const rows = await ctx.db
    .select()
    .from(ideaRevisions)
    .where(and(page.after, eq(ideaRevisions.ideaId, idea.id), status && eq(ideaRevisions.status, status)))
    .orderBy(...page.order)
    .limit(page.take);
  const { items, nextCursor } = page.slice(rows, (r) => r.id);
  return {
    items: (await revisionDtos(ctx, items)).map(({ content: _content, ...rest }) => rest),
    nextCursor,
  };
}

export async function getRevision(ctx: Ctx, ideaRef: string, revisionId: string): Promise<RevisionDto> {
  const idea = await findIdea(ctx, ideaRef);
  const [row] = await ctx.db
    .select()
    .from(ideaRevisions)
    .where(and(eq(ideaRevisions.ideaId, idea.id), eq(ideaRevisions.id, revisionId)));
  if (!row) throw notFound("revision_not_found");
  return (await revisionDtos(ctx, [row]))[0]!;
}

export async function listStageHistory(ctx: Ctx, ideaRef: string, query: PageQuery) {
  const idea = await findIdea(ctx, ideaRef);
  const page = factPage(query, `stages:${idea.id}`, [stageTransitions.occurredAt, stageTransitions.id]);
  const result = await ctx.db
    .select()
    .from(stageTransitions)
    .where(and(eq(stageTransitions.ideaId, idea.id), page.after))
    .orderBy(...page.order)
    .limit(page.take);
  const { items: rows, nextCursor } = page.slice(result, (r) => r.id);
  const refs = await personRefs(
    ctx,
    rows.map((r) => r.decidedBy),
  );
  const project = await fieldRedactions(
    ctx,
    "stage_transition",
    rows.map((r) => r.id),
  );
  return {
    items: rows.map((r) => ({
      ...stageTransitionDto(r, refs),
      ...project(r.id, { rationale: r.rationale }),
    })),
    nextCursor,
  };
}

export const stageTransitionDto = (
  r: typeof stageTransitions.$inferSelect,
  refs: Awaited<ReturnType<typeof personRefs>>,
): StageTransitionDto => ({
  id: r.id,
  from: r.fromStage,
  to: r.toStage,
  rationale: r.rationale,
  decidedBy: refOrUnknown(refs, r.decidedBy),
  occurredAt: iso(r.occurredAt),
  initiativeId: r.initiativeId,
});
