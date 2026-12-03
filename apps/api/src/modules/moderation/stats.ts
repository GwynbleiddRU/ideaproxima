import { sql } from "drizzle-orm";
import type { StatsQuery, ModerationStats } from "@ideaproxima/contracts";
import type { z } from "zod";
import { queryRows } from "../../db/client";
import type { Ctx } from "../shared/context";

export async function moderationStats(ctx: Ctx, query: z.infer<typeof StatsQuery>) {
  const from = query.from ?? "-infinity",
    to = query.to ?? "infinity";
  const [stats] = await queryRows<z.infer<typeof ModerationStats>>(
    ctx.db,
    sql`
    with reviewed as (
      select coalesce(d.reason,'unclassified') as reason,d.outcome,c.origin,d.automated,d.appeal_of,
        extract(epoch from (d.created_at-c.opened_at)) as seconds
      from moderation_decisions d join moderation_cases c on c.id=d.case_id
      where d.created_at >= ${from}::timestamptz and d.created_at < ${to}::timestamptz
    ), totals as (
      select r.reason,r.outcome,r.origin,count(*) as n from reviewed r
      group by grouping sets ((r.reason),(r.outcome),(r.origin))
    )
    select count(*)::int as total,
      (select coalesce(jsonb_object_agg(t.reason,t.n),'{}') from totals t where t.reason is not null) as "byReason",
      (select coalesce(jsonb_object_agg(t.outcome,t.n),'{}') from totals t where t.outcome is not null) as "byOutcome",
      (select coalesce(jsonb_object_agg(t.origin,t.n),'{}') from totals t where t.origin is not null) as "byOrigin",
      avg(r.automated::int)::float8 as "automatedShare",
      percentile_cont(0.5) within group (order by r.seconds) as "medianDecisionSeconds",
      percentile_cont(0.9) within group (order by r.seconds) as "p90DecisionSeconds",
      jsonb_build_object('filed',(select count(*) from appeals a where a.created_at >= ${from}::timestamptz and a.created_at < ${to}::timestamptz),
        'upheld',count(*) filter(where r.appeal_of is not null and r.outcome='no_action'),
        'overturned',count(*) filter(where r.appeal_of is not null and r.outcome<>'no_action')) as appeals
    from reviewed r`,
  );
  return stats!;
}
