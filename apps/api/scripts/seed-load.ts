import { parseArgs } from "node:util";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import postgres from "postgres";
import { uniformWeights } from "@ideaproxima/domain";
import { openDatabase } from "../src/db/client";
import { ensureBaseTopics } from "../src/db/reference-data";
import { hashToken } from "../src/modules/identity/crypto";
import { rebuildFixtureMetrics } from "./load-metrics";
import { rebuildSearch } from "../src/modules/search/indexing";

// Only an explicitly named, disposable local PostgreSQL database accepts the fixture.
const url = URL.parse(process.env.DATABASE_URL ?? "");
if (
  !url ||
  !["postgres:", "postgresql:"].includes(url.protocol) ||
  !["localhost", "127.0.0.1", "postgres"].includes(url.hostname) ||
  !/^\/ipx_load_\w+$/.test(url.pathname)
)
  throw new Error("Use a dedicated local DATABASE_URL with a database named ipx_load_<name>.");
const { values } = parseArgs({
  options: {
    ideas: { type: "string", default: "100000" },
    "rebuild-only": { type: "boolean" },
    "sessions-only": { type: "boolean" },
  },
});
const ideas = Number(values.ideas);
const secret = process.env.LOAD_SECRET || randomBytes(32).toString("hex");
if (!/^[a-f0-9]{64}$/.test(secret)) throw new Error("LOAD_SECRET must be 32 random bytes in hex.");
if (!Number.isSafeInteger(ideas) || ideas < 200 || ideas > 1000000)
  throw new Error("--ideas must be an integer between 200 and 1000000.");
const database = await openDatabase(url.href);
const sql = postgres(url.href, { max: 1, onnotice: () => {} });
try {
  await database.migrate();
  await ensureBaseTopics(database.db);
  if (!values["rebuild-only"] && !values["sessions-only"]) {
    const seed = await readFile(new URL("seed-load.sql", import.meta.url), "utf8");
    await sql.begin(async (tx) => {
      await tx`select pg_advisory_xact_lock(hashtext('ipx_load_seed'))`;
      const [row] = await tx`select exists(select 1 from people) or exists(select 1 from ideas) as occupied`;
      if (row!.occupied)
        throw new Error("Expected an empty fixture. Use --rebuild-only to retry projections.");
      await tx`select set_config('ipx_load.ideas', ${String(ideas)}, true)`;
      await tx.unsafe(seed).simple();
    });
    console.info("Fixture facts committed.");
  }
  if (!values["sessions-only"]) {
    await sql.unsafe("analyze");
    const ctx = { db: database.db, actor: null, weights: uniformWeights };
    console.info(`Rebuilt metrics for ${await rebuildFixtureMetrics(ctx)} ideas.`);
    console.info(`Rebuilt search for ${await rebuildSearch(ctx)} subjects.`);
    await sql.unsafe("analyze");
  }
  // The HTTP entry point accepts 43-character tokens. Store only their standard SHA-256 digests.
  const hashes = Array.from({ length: 400 }, (_, i) =>
    hashToken(hashToken(`${secret}-${i + 1}`).slice(0, 43)),
  );
  await sql.begin(async (tx) => {
    const sessions = await tx`insert into sessions(id,person_id,token_hash,expires_at)
    select p.id,p.id,s.digest,now()+interval '7 days' from jsonb_array_elements_text(${sql.json(hashes)}) with ordinality s(digest,i)
    join people p on p.handle='load-' || s.i
    on conflict(id) do update set token_hash=excluded.token_hash, expires_at=excluded.expires_at`;
    if (sessions.count !== 400) throw new Error("Expected 400 fixture identities.");
  });
  console.info(
    process.env.LOAD_SECRET ? "Fixture sessions ready." : `Fixture sessions ready. LOAD_SECRET=${secret}`,
  );
} finally {
  await sql.end();
  await database.close();
}
