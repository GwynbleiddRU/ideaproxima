import { visibleSubject } from "../moderation/holds";
import { and, asc, eq, inArray, isNull } from "drizzle-orm";
import type { IdeaRef, PersonRef, RatingSummaryDto, TopicRef } from "@ideaproxima/contracts";
import type { RatingSummary } from "@ideaproxima/domain";
import type { Database } from "../../db/client";
import { ideas, ideaTopics, people, topics } from "../../db/schema";
import { fieldRedactions } from "../moderation/visibility";
import { isModerator, type Ctx } from "./context";

/** Batch loaders used to hydrate DTOs without N+1 queries. */

const unique = (ids: Iterable<string | null | undefined>) => [
  ...new Set([...ids].filter((x): x is string => !!x)),
];

export async function personRefs(
  ctx: Ctx,
  ids: Iterable<string | null | undefined>,
): Promise<Map<string, PersonRef>> {
  const list = unique(ids);
  if (!list.length) return new Map();
  const rows = await ctx.db
    .select({ id: people.id, handle: people.handle, displayName: people.displayName })
    .from(people)
    .where(inArray(people.id, list));
  return new Map((await personRefDtos(ctx, rows)).map((r) => [r.id, r]));
}

export async function personRefDtos(ctx: Ctx, rows: PersonRef[]): Promise<PersonRef[]> {
  const project = await fieldRedactions(
    ctx,
    "person",
    rows.map((r) => r.id),
  );
  return rows.map(({ id, handle, displayName }) => ({ id, ...project(id, { handle, displayName }) }));
}

/** Idea refs. Hidden ideas are omitted unless `includeHidden` (moderators). */
export async function ideaRefs(
  ctx: Ctx,
  ids: Iterable<string | null | undefined>,
): Promise<Map<string, IdeaRef>> {
  const list = unique(ids);
  if (!list.length) return new Map();
  const rows = await ctx.db
    .select({
      id: ideas.id,
      slug: ideas.slug,
      title: ideas.title,
      language: ideas.language,
      stage: ideas.stage,
    })
    .from(ideas)
    .where(
      isModerator(ctx)
        ? inArray(ideas.id, list)
        : and(inArray(ideas.id, list), isNull(ideas.hiddenAt), visibleSubject(ctx, "idea")),
    );
  return new Map(rows.map((r) => [r.id, r]));
}

export async function topicRefsByIdea(
  db: Database,
  ideaIds: readonly string[],
): Promise<Map<string, TopicRef[]>> {
  const out = new Map<string, TopicRef[]>();
  if (!ideaIds.length) return out;
  const rows = await db
    .select({ ideaId: ideaTopics.ideaId, id: topics.id, slug: topics.slug, name: topics.name })
    .from(ideaTopics)
    .innerJoin(topics, eq(topics.id, ideaTopics.topicId))
    .where(inArray(ideaTopics.ideaId, [...ideaIds]))
    .orderBy(asc(ideaTopics.position));
  for (const r of rows) {
    const list = out.get(r.ideaId) ?? [];
    list.push({ id: r.id, slug: r.slug, name: r.name });
    out.set(r.ideaId, list);
  }
  return out;
}

/** A person ref that is always present, even if the row was somehow not loaded (defensive for history views). */
export const refOrUnknown = (map: Map<string, PersonRef>, id: string | null | undefined): PersonRef =>
  (id && map.get(id)) || { id: id ?? "", handle: "unknown", displayName: "Unknown contributor" };

export const iso = (d: Date): string => d.toISOString();
export const isoOrNull = (d: Date | null | undefined): string | null => (d ? d.toISOString() : null);

export const ratingDto = (s: RatingSummary | null | undefined): RatingSummaryDto | null =>
  s ? { value: s.normalizedMean, mean: s.mean, dispersion: s.normalizedSd, n: s.n } : null;
