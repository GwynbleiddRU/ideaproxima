import { sql } from "drizzle-orm";
import { queryRows } from "../src/db/client";
import { recomputeIdeaMetrics } from "../src/modules/metrics/service";
import { KNOWLEDGE_ACTIONS } from "../src/modules/shared/activity";
import { inTransaction, type Ctx } from "../src/modules/shared/context";

/** Use the operator's metric writer. Limit its two correlated scans to the input batch
 * while preparing a large fixture. The origin only ever sees the ordinary public tables. */
export async function rebuildFixtureMetrics(ctx: Ctx) {
  const rows = await queryRows<{ id: string }>(ctx.db, sql`select i.id from ideas i order by i.id`);
  const actions = sql.join(
    KNOWLEDGE_ACTIONS.map((a) => sql`${a}`),
    sql`, `,
  );
  for (let start = 0; start < rows.length; start += 200) {
    const ids = rows.slice(start, start + 200).map((row) => row.id);
    await inTransaction(ctx, async (tx) => {
      // The writer uses the ledger only for distinct knowledge contributors, and
      // evaluations only for idea ratings and evaluators. Both inputs are complete for ids.
      const batch = sql`array[${sql.join(
        ids.map((id) => sql`${id}`),
        sql`, `,
      )}]::uuid[]`;
      await tx.db.execute(sql`create temporary table activities on commit drop as
        select a.idea_ids, a.actor_id, a.action from public.activities a
        where a.idea_ids && ${batch} and a.action in (${actions})`);
      await tx.db.execute(sql`create temporary table evaluations on commit drop as
        select e.* from public.evaluations e where e.target_id = any(${batch}) and e.idea_id is not null`);
      await tx.db.execute(sql`create index on evaluations (idea_id)`);
      await tx.db.execute(sql`analyze pg_temp.activities`);
      await tx.db.execute(sql`analyze pg_temp.evaluations`);
      await recomputeIdeaMetrics(tx, ids);
    });
    if ((start + 200) % 5000 === 0) console.info(`Prepared metrics for ${start + 200} ideas.`);
  }
  return rows.length;
}
