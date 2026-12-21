import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { MODERATABLE_KINDS } from "@ideaproxima/contracts";
import { ideas, people, evidence, outcomes, argumentsTable } from "../../db/schema";
import type { Ctx } from "../shared/context";

/** Purge every query, locale and encoding variant of these origin-relative paths. */
export interface CachePurger {
  purge(urls: string[]): Promise<void>;
}

export const purgePayload = z.strictObject({
  kind: z.enum(MODERATABLE_KINDS),
  id: z.uuid(),
  ideaIds: z.array(z.uuid()),
  author: z.uuid().nullable(),
});

export async function purgeVisibility(ctx: Ctx, { kind, id, ideaIds, author }: z.infer<typeof purgePayload>) {
  if (!ctx.cachePurger) return;
  const urls = new Set<string>(["/sitemap.xml"]);
  const detail = (path: string, page = true) => {
    urls.add("/v1" + path);
    if (page) urls.add(path);
  };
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
  if (kind === "idea") {
    const [row] = await ctx.db
      .select({ shard: sql<number>`1 + count(*) / 50000` })
      .from(ideas)
      .where(sql`ideas.id < ${id}`);
    urls.add(`/sitemaps/ideas-${row!.shard}.xml`);
  }
  if (author) {
    const [row] = await ctx.db
      .select({
        handle: people.handle,
        shard: sql<number>`(select 1 + count(*) / 50000 from people p where p.id < people.id)`,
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
