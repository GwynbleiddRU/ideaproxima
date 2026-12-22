// Run inside the worker container. A clean install schedules all three at startup.
import postgres from "postgres";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

const sql = postgres(process.env.DATABASE_URL, {
  max: 1,
  connect_timeout: 5,
  connection: { statement_timeout: 5000 },
});
try {
  for (let attempt = 0; attempt < 30; attempt++) {
    const [result] = await sql`select count(distinct jobs.kind)::int as completed from jobs
      where jobs.kind in ('sessions.purge','jobs.purge','metrics.reconcile') and jobs.state='done'
      and jobs.finished_at >= now() - interval '26 hours'`;
    if (result.completed === 3) break;
    if (attempt === 29) throw new Error("Missing scheduled job completions");
    await delay(1000);
  }
} finally {
  await sql.end();
}
