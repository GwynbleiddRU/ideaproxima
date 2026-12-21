// Run at both revisions on the same local growth copy. Only a disposable fixture session is written.
import { performance } from "node:perf_hooks";
import { URL } from "node:url";
import process from "node:process";
import console from "node:console";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { createApp } from "../apps/api/src/app.ts";
import { loadConfig } from "../apps/api/src/config.ts";
import { openDatabase } from "../apps/api/src/db/client.ts";
import { resolveSession } from "../apps/api/src/modules/identity/service.ts";
import { newSessionToken, hashToken } from "../apps/api/src/modules/identity/crypto.ts";

const url = new URL(process.env.DATABASE_URL);
if (url.hostname !== "127.0.0.1" || url.pathname !== "/ipx_load_step30")
  throw new Error("Use the local Step 30 growth copy.");
const db = await openDatabase(url.href);
const sql = postgres(url.href, { max: 1 });
const token = newSessionToken();
const config = loadConfig({ NODE_ENV: "test", RATE_LIMITS: "off" });
try {
  await db.migrate();
  await sql`insert into sessions(person_id,token_hash,expires_at) select p.id,${hashToken(token)},now()+interval '1 hour' from people p where p.handle='load-1'`;
  const sessionCache = await db.sessionCache?.();
  const app = createApp({ db: db.db, config, sessionCache });
  let plan;
  const traced = drizzle(sql, {
    logger: {
      logQuery(query, params) {
        plan = { query, params };
      },
    },
  });
  await resolveSession(traced, token);
  const rows = await sql.unsafe("EXPLAIN (ANALYZE, BUFFERS) " + plan.query, plan.params);
  console.log(rows.map((r) => r["QUERY PLAN"].replaceAll(hashToken(token), "[fixture digest]")).join("\n"));
  const sessionReads = async () =>
    Number(
      (
        await sql`select coalesce(sum(s.calls),0) as n from pg_stat_statements s where s.dbid = (select d.oid from pg_database d where d.datname=current_database()) and s.query like 'select %from "sessions" inner join "people"%'`
      )[0].n,
    );
  for (const [label, path, headers, shared] of [
    ["anonymous hot idea", "/v1/ideas/load-1", {}, true],
    ["signed-in locales", "/v1/locales", { authorization: "Bearer " + token }, false],
    ["compressed vocabulary", "/v1/vocabulary", { "accept-encoding": "gzip" }, false],
  ]) {
    let cached,
      etag,
      bytes = 0,
      origins = 0;
    const times = [];
    const before = await sessionReads();
    for (let i = 0; i < 40; i++) {
      const start = performance.now();
      if (!cached) {
        const res = await app.request(path, { headers });
        if (res.status !== 200) throw new Error(label + " returned " + res.status);
        const body = await res.arrayBuffer();
        bytes += body.byteLength;
        origins++;
        etag = res.headers.get("etag");
        if (shared && res.headers.get("cache-control")?.startsWith("public")) cached = body;
      }
      times.push(performance.now() - start);
    }
    times.sort((a, b) => a - b);
    const conditional = await app.request(path, {
      headers: { ...headers, "if-none-match": etag ?? '"absent"' },
    });
    console.log(
      JSON.stringify({
        label,
        origins,
        bytes,
        sessionSelects: (await sessionReads()) - before,
        p50: times[19],
        p95: times[37],
        p99: times[39],
        conditionalStatus: conditional.status,
        conditionalBytes: (await conditional.arrayBuffer()).byteLength,
      }),
    );
  }
} finally {
  await sql`delete from sessions where sessions.token_hash=${hashToken(token)}`;
  await db.close();
  await sql.end();
}
