import { z } from "zod";
import { and, asc, gt, eq, sql } from "drizzle-orm";
import { MODERATABLE_KINDS } from "@ideaproxima/contracts";
import {
  ideaClaims,
  ideaRevisions,
  topics,
  ideas,
  people,
  evidence,
  outcomes,
  argumentsTable,
} from "../../db/schema";
import { shardSize } from "../catalog/sitemap";
import type { Ctx } from "../shared/context";

/** Purge every query, locale and encoding variant of these origin-relative paths. */
export interface CachePurger {
  purge(urls: string[]): Promise<void>;
}

export const purgePayload = z.strictObject({
  kind: z.enum([...MODERATABLE_KINDS, "topic", "idea_claim"]),
  id: z.uuid(),
  ideaIds: z.array(z.uuid()),
  author: z.uuid().nullable(),
  publication: z.boolean().optional(),
  field: z.string().optional(),
});

export async function purgeVisibility(
  ctx: Ctx,
  { kind, id, ideaIds, author, publication, field }: z.infer<typeof purgePayload>,
) {
  if (!ctx.cachePurger) return;
  const urls = new Set<string>(["/sitemap.xml"]);
  const detail = (path: string, page = true) => {
    urls.add("/v1" + path);
    if (page) urls.add(path);
  };
  // A steward removing a link need not be the contributor who created it.
  if (kind === "idea_claim") {
    const [link] = await ctx.db
      .select({ author: ideaClaims.addedBy })
      .from(ideaClaims)
      .where(eq(ideaClaims.id, id));
    if (link) author = link.author;
  }
  if (kind === "revision" && !ideaIds.length) {
    const [revision] = await ctx.db
      .select({ ideaId: ideaRevisions.ideaId })
      .from(ideaRevisions)
      .where(eq(ideaRevisions.id, id));
    if (revision) ideaIds = [revision.ideaId];
  }
  if (kind === "topic") {
    const [topic] = await ctx.db
      .select({
        slug: topics.slug,
        shard: sql<number>`(select 1+count(*)/${shardSize} from topics t where t.id<topics.id)`,
      })
      .from(topics)
      .where(eq(topics.id, id));
    if (topic) {
      detail("/topics/" + encodeURIComponent(topic.slug));
      urls.add(Number(topic.shard) === 1 ? "/sitemaps/topics.xml" : `/sitemaps/topics-${topic.shard}.xml`);
    }
  }
  // An idea embeds its proposer's projected name. Redactions also invalidate those cards.
  if (kind === "person" && (!field || field === "displayName")) {
    let after: string | undefined;
    for (;;) {
      const batch: { id: string; slug: string }[] = await ctx.db
        .select({ id: ideas.id, slug: ideas.slug })
        .from(ideas)
        .where(and(eq(ideas.proposedBy, id), after ? gt(ideas.id, after) : undefined))
        .orderBy(asc(ideas.id))
        .limit(200);
      if (!batch.length) break;
      await ctx.cachePurger.purge(
        batch.flatMap((row) => ["/ideas/" + row.id, "/ideas/" + encodeURIComponent(row.slug)]),
      );
      if (batch.length < 200) break;
      after = batch.at(-1)!.id;
    }
  }
  if (ideaIds.length) {
    const parents = await ctx.db
      .select({ id: ideas.id, slug: ideas.slug })
      .from(ideas)
      .where(
        sql`ideas.id = any(array(select jsonb_array_elements_text(${JSON.stringify(ideaIds)}::jsonb)::uuid))`,
      );
    for (const parent of parents) {
      for (const key of [parent.id, encodeURIComponent(parent.slug)]) {
        detail("/ideas/" + key);
        if (kind === "revision") detail(`/ideas/${key}/revisions/${id}`, false);
      }
    }
  }
  if (kind === "claim" || kind === "source" || kind === "initiative" || kind === "argument")
    detail(`/${kind}s/${id}`, kind === "claim" || kind === "source");
  if (kind === "evidence") {
    const [row] = await ctx.db.select({ claim: evidence.claimId }).from(evidence).where(eq(evidence.id, id));
    if (row) detail("/claims/" + row.claim);
  }
  if (kind === "argument") {
    const [row] = await ctx.db
      .select({ claim: argumentsTable.claimId, parent: argumentsTable.parentArgumentId })
      .from(argumentsTable)
      .where(eq(argumentsTable.id, id));
    if (row?.claim) detail("/claims/" + row.claim);
    if (row?.parent) detail("/arguments/" + row.parent, false);
  }
  if (kind === "outcome") {
    const [row] = await ctx.db
      .select({ initiative: outcomes.initiativeId })
      .from(outcomes)
      .where(eq(outcomes.id, id));
    if (row) detail("/initiatives/" + row.initiative, false);
  }
  // Shards cover 50,000 recorded IDs in key order. Filtering visibility inside each range
  // preserves its boundaries when an entry is hidden. Resolve ranks off the request path.
  if (kind === "idea" || (kind === "revision" && ideaIds.length)) {
    const [row] = await ctx.db
      .select({ shard: sql<number>`1 + count(*) / ${shardSize}` })
      .from(ideas)
      .where(sql`ideas.id < ${kind === "idea" ? id : ideaIds[0]}`);
    urls.add(`/sitemaps/ideas-${row!.shard}.xml`);
  }
  // Removing a parent can invalidate the only contribution of other people, including link authors.
  if (kind === "revision" || (!publication && (kind === "idea" || kind === "claim"))) {
    const [row] = await ctx.db
      .select({ pages: sql<number>`ceil(count(*)::numeric / ${shardSize})::int` })
      .from(people);
    for (let n = 1; n <= row!.pages; n++) urls.add(`/sitemaps/people-${n}.xml`);
  }
  if (author) {
    const [row] = await ctx.db
      .select({
        handle: people.handle,
        shard: sql<number>`(select 1 + count(*) / ${shardSize} from people p where p.id < people.id)`,
      })
      .from(people)
      .where(eq(people.id, author));
    if (row) {
      detail("/people/" + row.handle);
      urls.add(`/sitemaps/people-${row.shard}.xml`);
    }
  }
  await ctx.cachePurger.purge([...urls]);
}
