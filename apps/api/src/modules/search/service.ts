import { heldFromViewer, visibleIdea } from "../moderation/holds";
import { inArray, sql } from "drizzle-orm";
import type { SearchQuery, SearchResults } from "@ideaproxima/contracts";
import { SEARCH_KINDS, type SearchKind } from "@ideaproxima/domain";
import { queryRows, type Database } from "../../db/client";
import { argumentsTable, claims, sources } from "../../db/schema";
import { listIdeaItems } from "../ideas/queries";
import { argumentDtos, claimDtos, sourceDto } from "../knowledge/service";
import { isModerator, type Ctx } from "../shared/context";
import { encodeCursor, offsetFrom, splitPage } from "../shared/pagination";
import { personRefs } from "../shared/refs";
import { searchExpressions } from "./query";

async function rankedPage(ctx: Ctx, kind: SearchKind, query: SearchQuery, locale: string) {
  const limit = Math.min(query.limit, 25);
  const offset = offsetFrom(query.cursor);
  const { match, rank } = searchExpressions(query.q, locale, kind, isModerator(ctx));
  const rows = await queryRows<{ id: string }>(
    ctx.db,
    sql`select d.subject_id as id from search_documents d
    where d.subject_kind = ${kind} and ${match}
      and ${isModerator(ctx) && kind !== "person" ? sql`true` : sql`d.visible`}
      and ${kind === "idea" ? sql`exists(select 1 from ideas i where i.id=d.subject_id and ${visibleIdea(ctx, sql`i.current_revision_id`)})` : sql`not ${heldFromViewer(ctx, kind, sql`d.subject_id`)}`}
      ${query.language ? sql`and ${inArray(sql`d.language`, query.language)}` : sql.empty()}
    order by ${rank} desc, d.sort_at desc, d.subject_id desc limit ${limit + 1} offset ${offset}`,
  );
  const { items, hasMore } = splitPage(rows, limit);
  return { ids: items.map((r) => r.id), next: hasMore ? encodeCursor({ o: offset + limit }) : null };
}

function inRankOrder<T extends { id: string }>(ids: string[], rows: T[]) {
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)!);
}

async function searchSnapshot(ctx: Ctx, query: SearchQuery, locale: string): Promise<SearchResults> {
  const result: SearchResults = {
    ideas: [],
    claims: [],
    arguments: [],
    sources: [],
    people: [],
    nextCursors: { idea: null, claim: null, argument: null, source: null, person: null },
  };
  for (const kind of query.kind ? [query.kind] : SEARCH_KINDS) {
    const { ids, next } = await rankedPage(ctx, kind, query, locale);
    result.nextCursors[kind] = next;
    if (!ids.length) continue;
    switch (kind) {
      case "idea":
        result.ideas = await listIdeaItems(ctx, ids);
        break;
      case "claim": {
        const rows = await ctx.db.select().from(claims).where(inArray(claims.id, ids));
        const dtos = await claimDtos(ctx, rows);
        result.claims = ids.map((id) => {
          const c = dtos.get(id)!;
          return {
            id,
            statement: c.statement,
            language: c.language,
            ideaCount: c.ideaCount,
            status: c.derived.status,
          };
        });
        break;
      }
      case "argument": {
        const rows = await ctx.db.select().from(argumentsTable).where(inArray(argumentsTable.id, ids));
        result.arguments = await argumentDtos(ctx, inRankOrder(ids, rows));
        break;
      }
      case "source": {
        const rows = await ctx.db.select().from(sources).where(inArray(sources.id, ids));
        const refs = await personRefs(
          ctx,
          rows.map((r) => r.registeredBy),
        );
        result.sources = inRankOrder(ids, rows).map((r) => sourceDto(r, refs));
        break;
      }
      case "person": {
        const refs = await personRefs(ctx, ids);
        result.people = ids.map((id) => refs.get(id)!);
        break;
      }
    }
  }
  return result;
}

/** Ranking, visibility and DTO hydration must see the same committed facts. */
export function search(ctx: Ctx, query: SearchQuery, locale: string) {
  return ctx.db.transaction(
    (tx) => searchSnapshot({ ...ctx, db: tx as unknown as Database }, query, locale),
    { isolationLevel: "repeatable read", accessMode: "read only" },
  );
}
