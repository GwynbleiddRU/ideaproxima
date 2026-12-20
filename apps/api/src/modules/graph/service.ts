import type { PageQuery } from "@ideaproxima/contracts";
import { factPage } from "../shared/pagination";
import { visibleIdea } from "../moderation/holds";
import { fieldRedactions } from "../moderation/visibility";
import { and, eq, isNull, or, sql } from "drizzle-orm";
import type { GraphDto, GraphQuery, ProposeRelationRequest, RelationDto } from "@ideaproxima/contracts";
import {
  BASELINE_ALGORITHM,
  BUILDS_ON_RELATION_TYPES,
  DomainError,
  authorize,
  describeRelationFrom,
  normalizeRelation,
  notFound,
} from "@ideaproxima/domain";
import { queryRows } from "../../db/client";
import { ideaRelations } from "../../db/schema";
import { currentStewardIds, findIdea } from "../ideas/queries";
import { summarizeTargets } from "../metrics/service";
import { recordActivity } from "../shared/activity";
import { inTransaction, isModerator, type Ctx } from "../shared/context";
import { ideaRefs, iso, personRefs, ratingDto, refOrUnknown, topicRefsByIdea } from "../shared/refs";

type RelationRow = typeof ideaRelations.$inferSelect;

async function relationDtos(ctx: Ctx, rows: RelationRow[]): Promise<RelationDto[]> {
  const [ideasMap, refs, summaries] = await Promise.all([
    ideaRefs(
      ctx,
      rows.flatMap((r) => [r.fromIdeaId, r.toIdeaId]),
    ),
    personRefs(
      ctx,
      rows.map((r) => r.proposedBy),
    ),
    summarizeTargets(
      ctx,
      rows.map((r) => r.id),
      ["validity"],
    ),
  ]);
  const project = await fieldRedactions(
    ctx,
    "relation",
    rows.map((r) => r.id),
  );
  // Relations touching a hidden idea are omitted: they would leak its existence.
  return rows
    .filter((r) => ideasMap.has(r.fromIdeaId) && ideasMap.has(r.toIdeaId))
    .map((r) => ({
      id: r.id,
      type: r.type,
      from: ideasMap.get(r.fromIdeaId)!,
      to: ideasMap.get(r.toIdeaId)!,
      ...project(r.id, { rationale: r.rationale }),
      proposedBy: refOrUnknown(refs, r.proposedBy),
      createdAt: iso(r.createdAt),
      derived: { algorithm: BASELINE_ALGORITHM, validity: ratingDto(summaries.get(r.id)?.validity) },
    }));
}

export async function proposeRelation(ctx: Ctx, input: ProposeRelationRequest): Promise<RelationDto> {
  authorize(ctx.actor, "knowledge.contribute");
  const edge = normalizeRelation(input);
  const row = await inTransaction(ctx, async (tx) => {
    await findIdea(tx, edge.fromIdeaId);
    await findIdea(tx, edge.toIdeaId);
    const [dup] = await tx.db
      .select({ id: ideaRelations.id })
      .from(ideaRelations)
      .where(
        and(
          eq(ideaRelations.fromIdeaId, edge.fromIdeaId),
          eq(ideaRelations.toIdeaId, edge.toIdeaId),
          eq(ideaRelations.type, edge.type),
          isNull(ideaRelations.retractedAt),
        ),
      );
    if (dup) throw new DomainError("conflict", "relation_exists");
    const [created] = await tx.db
      .insert(ideaRelations)
      .values({ ...edge, rationale: input.rationale ?? "", proposedBy: ctx.actor!.id })
      .returning();
    await recordActivity(tx, {
      action: "relation.proposed",
      ideaIds: [edge.fromIdeaId, edge.toIdeaId],
      subject: { kind: "relation", id: created!.id },
      payload: edge as unknown as Record<string, unknown>,
    });
    return created!;
  });
  return (await relationDtos(ctx, [row]))[0]!;
}

export async function retractRelation(ctx: Ctx, relationId: string): Promise<void> {
  await inTransaction(ctx, async (tx) => {
    const [rel] = await tx.db.select().from(ideaRelations).where(eq(ideaRelations.id, relationId));
    if (!rel || rel.retractedAt) throw notFound("relation_not_found");
    const stewards = [
      ...(await currentStewardIds(tx.db, rel.fromIdeaId)),
      ...(await currentStewardIds(tx.db, rel.toIdeaId)),
    ];
    authorize(ctx.actor, "structure.curate", {
      isCreator: rel.proposedBy === ctx.actor?.id,
      isSteward: stewards.includes(ctx.actor?.id ?? ""),
    });
    await tx.db
      .update(ideaRelations)
      .set({ retractedAt: sql`now()`, retractedBy: ctx.actor!.id })
      .where(eq(ideaRelations.id, rel.id));
    await recordActivity(tx, {
      action: "relation.retracted",
      ideaIds: [rel.fromIdeaId, rel.toIdeaId],
      subject: { kind: "relation", id: rel.id },
      payload: { type: rel.type },
    });
  });
}

/** Relations of one idea, each phrased from that idea's point of view ("requires" / "is required by"). */
export async function listIdeaRelations(ctx: Ctx, ideaRef: string, query: PageQuery) {
  const idea = await findIdea(ctx, ideaRef);
  const page = factPage(query, "relations:" + idea.id, [ideaRelations.createdAt, ideaRelations.id]);
  const rows = await ctx.db
    .select()
    .from(ideaRelations)
    .where(
      and(
        page.after,
        isModerator(ctx)
          ? undefined
          : sql`exists(select 1 from ideas neighbour where neighbour.id=
          case when idea_relations.from_idea_id=${idea.id} then idea_relations.to_idea_id else idea_relations.from_idea_id end
          and neighbour.hidden_at is null and ${visibleIdea(ctx, sql`neighbour.current_revision_id`)})`,
        or(eq(ideaRelations.fromIdeaId, idea.id), eq(ideaRelations.toIdeaId, idea.id)),
        isNull(ideaRelations.retractedAt),
      ),
    )
    .orderBy(...page.order)
    .limit(page.take);
  const { items, nextCursor } = page.slice(rows, (r) => r.id);
  const dtos = await relationDtos(ctx, items);
  return {
    nextCursor,
    items: dtos.map((d) => {
      const view = describeRelationFrom({ fromIdeaId: d.from.id, toIdeaId: d.to.id, type: d.type }, idea.id);
      // Symmetric relations are stored in canonical id order, so "other" must come from the endpoint ids, never
      // from the stored direction.
      return {
        ...d,
        phrase: view.phrase,
        direction: view.direction,
        other: d.from.id === view.otherIdeaId ? d.from : d.to,
      };
    }),
  };
}

/**
 * Traverses the idea graph from a focal idea.
 *  - downstream: ideas that build on the focus (requires / applies / extends / derived_from, followed in reverse):
 *    "if this is realised, what does it unlock?"
 *  - upstream:   what the focus builds on: "what must exist first?"
 *  - both:       the undirected neighbourhood over every relation type.
 * Expands one visible frontier at a time; the result includes at most 500 nearest nodes.
 */
export async function traverseGraph(ctx: Ctx, ideaRef: string, query: GraphQuery): Promise<GraphDto> {
  const focus = await findIdea(ctx, ideaRef);
  const buildsOn = sql.raw(BUILDS_ON_RELATION_TYPES.map((t) => `'${t}'`).join(", "));
  const distance = new Map([[focus.id, 0]]);
  let frontier = [focus.id];
  let truncated = false;
  for (let depth = 1; depth <= query.depth && frontier.length; depth++) {
    const directions = [];
    if (query.direction !== "upstream")
      directions.push(sql`select r.from_idea_id as id from idea_relations r
      where r.to_idea_id in ${frontier} and r.retracted_at is null ${query.direction === "both" ? sql`` : sql`and r.type in (${buildsOn})`}`);
    if (query.direction !== "downstream")
      directions.push(sql`select r.to_idea_id as id from idea_relations r
      where r.from_idea_id in ${frontier} and r.retracted_at is null ${query.direction === "both" ? sql`` : sql`and r.type in (${buildsOn})`}`);
    const remaining = 500 - distance.size;
    const rows = await queryRows<{ id: string }>(
      ctx.db,
      sql`select distinct i.id from (${sql.join(directions, sql` union all `)}) n
      join ideas i on i.id=n.id where i.id not in ${[...distance.keys()]} and
      ${isModerator(ctx) ? sql`true` : sql`i.hidden_at is null and ${visibleIdea(ctx, sql`i.current_revision_id`)}`}
      order by i.id limit ${remaining + 1}`,
    );
    frontier = rows.slice(0, remaining).map((r) => r.id);
    for (const id of frontier) distance.set(id, depth);
    if (rows.length > remaining) {
      truncated = true;
      break;
    }
  }
  const ids = [...distance.keys()];
  const typeFilter = query.direction === "both" ? sql`` : sql`and r.type in (${buildsOn})`;
  const edges = ids.length
    ? await queryRows<{ id: string; type: RelationRow["type"]; from_idea_id: string; to_idea_id: string }>(
        ctx.db,
        sql`select r.id, r.type, r.from_idea_id, r.to_idea_id from idea_relations r
            where r.retracted_at is null and r.from_idea_id in ${ids} and r.to_idea_id in ${ids} ${typeFilter}`,
      )
    : [];
  const [refs, topicMap] = await Promise.all([ideaRefs(ctx, ids), topicRefsByIdea(ctx.db, ids)]);
  return {
    focusId: focus.id,
    truncated,
    nodes: ids
      .filter((id) => refs.has(id))
      .map((id) => ({
        ...refs.get(id)!,
        distance: distance.get(id)!,
        topics: (topicMap.get(id) ?? []).map((t) => t.slug),
      }))
      .sort((a, b) => a.distance - b.distance || a.title.localeCompare(b.title)),
    edges: edges
      .filter((e) => refs.has(e.from_idea_id) && refs.has(e.to_idea_id))
      .map((e) => ({ id: e.id, type: e.type, from: e.from_idea_id, to: e.to_idea_id })),
  };
}
