import { visibleIdea } from "../moderation/holds";
import { BASELINE_ALGORITHM, LENS_KEYS, type LensKey, DomainError } from "@ideaproxima/domain";
import { sql } from "drizzle-orm";
import { queryRows } from "../../db/client";
import { rankingGenerations } from "../../db/schema";
import { inTransaction, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";

export async function refreshLensStatistics(ctx: Ctx) {
  await ctx.db.execute(sql`insert into lens_statistics (metric, value, algorithm, computed_at)
    select 'attention.median', percentile_cont(0.5) within group (order by coalesce(m.value, 0)),
      ${BASELINE_ALGORITHM}, now()
    from ideas i left join idea_metrics m on m.idea_id=i.id and m.metric='attention'
    where i.hidden_at is null and ${visibleIdea({ ...ctx, actor: null }, sql`i.current_revision_id`)}
    on conflict (metric) do update set (value, algorithm, computed_at) =
      (excluded.value, excluded.algorithm, excluded.computed_at)`);
  await ctx.db.execute(
    sql`delete from ranking_generations g where g.published_at <= now() - interval '10 minutes'`,
  );
}

type RankedLens = Exclude<LensKey, "newest">;

/** Store the complete lens ordering once, shared by every language, topic and permission tier.
 * Composite sorts retain their secondary criteria through dense_rank; ID resolves remaining ties. */
function rankingSource(lens: RankedLens) {
  switch (lens) {
    case "in_practice":
      return sql`select i.id, extract(epoch from i.stage_changed_at)::float8 from ideas i
        where i.stage in ('tested','implemented','learned_from')`;
    case "potential":
    case "evidence":
    case "feasible": {
      const metric = {
        potential: "rating.impact",
        evidence: "rating.evidence",
        feasible: "rating.feasibility",
      }[lens];
      return sql`select m.idea_id, -dense_rank() over(order by m.value desc, m.sample_size desc)
        from idea_metrics m where m.metric=${metric}`;
    }
    case "contested":
      return sql`select m.idea_id, m.value from idea_metrics m where m.metric='contestation' and m.value>0`;
    case "neglected":
      return sql`select m.idea_id, -dense_rank() over(order by coalesce(a.value,0), m.value desc)
        from idea_metrics m left join idea_metrics a on a.idea_id=m.idea_id and a.metric='attention'
        where m.metric='rating.impact' and m.value>=0.6 and coalesce(a.value,0) <=
          (select s.value from lens_statistics s where s.metric='attention.median')`;
    case "attention":
    case "needs_review":
    case "developed":
    case "emerging": {
      const metric = {
        attention: "attention",
        needs_review: "count.evaluators",
        developed: "completeness",
        emerging: "attention.30d",
      }[lens];
      const secondary = lens === "developed" ? "count.claims" : lens === "emerging" ? "attention" : null;
      const order = lens === "needs_review" ? sql`coalesce(m.value,0) asc` : sql`coalesce(m.value,0) desc`;
      return sql`select i.id, -dense_rank() over(order by ${order},
        ${secondary ? sql`coalesce(s.value,0) desc,` : sql``} i.created_at desc)
        from ideas i left join idea_metrics m on m.idea_id=i.id and m.metric=${metric}
        ${secondary ? sql`left join idea_metrics s on s.idea_id=i.id and s.metric=${secondary}` : sql``}
        ${lens === "needs_review" ? sql`where coalesce(m.value,0)<3` : sql``}`;
    }
  }
}

async function latestGeneration(ctx: Ctx, lens: RankedLens, requested?: string) {
  return (
    await queryRows<{ id: string }>(
      ctx.db,
      sql`select g.id from ranking_generations g where g.lens=${lens} and
      ${
        requested
          ? sql`g.id=${requested} and g.published_at > now() - interval '10 minutes'`
          : sql`g.published_at > now() - interval '1 minute'`
      } order by g.published_at desc limit 1`,
    )
  )[0]?.id;
}

export async function rankingGeneration(ctx: Ctx, lens: RankedLens, requested?: string) {
  const existing = await latestGeneration(ctx, lens, requested);
  if (existing) return existing;
  if (requested) throw new DomainError("validation_failed", "invalid_cursor");
  return publishGeneration(ctx, lens, false);
}

async function publishGeneration(ctx: Ctx, lens: RankedLens, force: boolean) {
  return inTransaction(ctx, async (tx) => {
    await lockKey(tx, "ranking", lens);
    if (!force) {
      const concurrent = await latestGeneration(tx, lens);
      if (concurrent) return concurrent;
    }
    if (
      lens === "neglected" &&
      !(
        await queryRows(
          tx.db,
          sql`select s.metric from lens_statistics s where s.metric='attention.median' and s.computed_at > now()-interval '1 minute'`,
        )
      ).length
    )
      await refreshLensStatistics(tx);
    const [generation] = await tx.db
      .insert(rankingGenerations)
      .values({ lens, algorithm: BASELINE_ALGORITHM })
      .returning();
    await tx.db.execute(sql`insert into ranking_entries (generation,idea_id,value)
      select ${generation!.id}, ranked.idea_id, ranked.value from (${rankingSource(lens)}) ranked(idea_id,value)`);
    // Jobs can be disabled. Also reclaim this lens's old generations on publication.
    await tx.db.execute(
      sql`delete from ranking_generations g where g.lens=${lens} and g.published_at<=now()-interval '10 minutes'`,
    );
    return generation!.id;
  });
}

/** Operator rebuild publishes a fresh generation for each lens. Existing cursors retain their deadline. */
export async function rebuildRankings(ctx: Ctx) {
  for (const lens of LENS_KEYS) if (lens !== "newest") await publishGeneration(ctx, lens, true);
}
