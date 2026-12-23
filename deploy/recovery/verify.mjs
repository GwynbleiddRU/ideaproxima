import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import console from "node:console";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { readMigrationFiles } from "drizzle-orm/migrator";
import postgres from "postgres";
import { counts, unseal } from "./archive.mjs";

const env = process.env;
const dist = "apps/api/dist/";
let stage = "scratch connection";

async function schema(sql) {
  const expected = readMigrationFiles({ migrationsFolder: "apps/api/drizzle" }).map((m) => [
    m.hash,
    String(m.folderMillis),
  ]);
  const applied = await sql`select m.hash,m.created_at from drizzle.__drizzle_migrations m order by m.id`;
  assert.deepEqual(
    applied.map((m) => [m.hash, String(m.created_at)]),
    expected,
  );
  const immutable =
    "activities activity_notes stage_transitions reports moderation_decisions appeals moderation_assessments".split(
      " ",
    );
  const guarded =
    "idea_revisions evaluations stances involvements claims idea_claims evidence arguments comments idea_relations idea_stewards person_expertise initiatives sources outcomes".split(
      " ",
    );
  const guards = await sql`select t.tgname,c.relname,p.proname from pg_catalog.pg_trigger t
    join pg_catalog.pg_class c on t.tgrelid=c.oid join pg_catalog.pg_proc p on t.tgfoid=p.oid
    where c.relnamespace='public'::regnamespace and p.pronamespace='public'::regnamespace
    and t.tgenabled in ('O','A') and ((t.tgtype & 25)=25 or (c.relname='ideas' and (t.tgtype & 9)=9))
    and p.proname in ('ip_forbid_change','ip_guard_columns')`;
  assert.ok(
    guards.some(
      (g) => g.relname === "ideas" && g.tgname === "ideas_no_delete" && g.proname === "ip_forbid_change",
    ),
  );
  for (const name of [...immutable, ...guarded]) {
    const fixed = immutable.includes(name);
    assert.ok(
      guards.some(
        (g) =>
          g.relname === name &&
          g.tgname === name + (fixed ? "_append_only" : "_guard") &&
          g.proname === (fixed ? "ip_forbid_change" : "ip_guard_columns"),
      ),
    );
  }
  console.info("Migration hashes and history guards", expected.length, guards.length);
}

function operator(script, ...args) {
  return execFileSync("node", [dist + script + ".js", ...args], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

async function smoke() {
  const api = spawn("node", [dist + "main.js"], { stdio: "ignore" });
  try {
    const get = async (path) => {
      const response = await globalThis.fetch("http://127.0.0.1:3000" + path, {
        signal: globalThis.AbortSignal.timeout(5000),
      });
      assert.equal(response.status, 200);
      return response.json();
    };
    for (let i = 0; i < 60; i++) {
      if (api.exitCode !== null) throw new Error("API exited");
      if (await get("/readyz").catch(() => null)) break;
      await delay(250);
    }
    assert.ok((await get("/readyz")).ok);
    const { items } = await get("/v1/ideas?limit=3");
    assert.ok(items.length > 0);
    for (const item of items) {
      const idea = await get("/v1/ideas/" + item.id);
      assert.equal(idea.id, item.id);
      assert.ok(idea.title && idea.revision.id);
    }
    console.info("Ready, idea details", items.length);
  } finally {
    api.kill("SIGTERM");
  }
}

async function verify() {
  assert.equal(env.PGHOST, "scratch");
  env.DATABASE_URL = "postgres://postgres:" + env.PGPASSWORD + "@scratch/postgres";
  const sql = postgres(env.DATABASE_URL, { max: 1 });
  try {
    const name = process.argv[2];
    let expected;
    if (name === "pitr") {
      stage = "PITR boundary";
      const markers =
        await sql`select p.xmin::text as xid,pg_xact_commit_timestamp(p.xmin) as committed from recovery_probe p order by p.n`;
      assert.equal(markers.length, 1);
      assert.equal(markers[0].xid, env.TARGET_XID);
      assert.equal(markers[0].committed.toISOString(), env.TARGET_TIME);
      expected = JSON.parse(env.TARGET_COUNTS);
      console.info("Recovered through", markers[0].xid, env.TARGET_TIME);
    } else {
      stage = "dump authentication and restore";
      expected = await unseal(name);
    }
    stage = "counts and schema";
    const rows = await counts(sql);
    assert.deepEqual(rows, expected);
    console.info("Exact counts", JSON.stringify(rows));
    await schema(sql);
    stage = "erasure replay";
    const replay = JSON.parse(operator("erasure-journal", "replay"));
    console.info("Journal", JSON.stringify(replay));
    if (env.EXPECT_ERASURE) {
      assert.equal(replay.replayed, 1);
      assert.equal(replay.watermark, env.EXPECT_WATERMARK);
      assert.equal(JSON.parse(operator("erasure-journal", "replay")).replayed, 0);
      const [proof] = await sql`select p.deactivated_at, a.person_id,
        (select count(*) from activities e where e.action='person.deleted' and e.subject_id=p.id) as events
        from people p left join accounts a on a.person_id=p.id where p.id=${env.EXPECT_ERASURE}`;
      assert.ok(proof.deactivated_at && !proof.person_id && Number(proof.events) === 1);
    }
    stage = "rebuild";
    console.info(operator("rebuild-metrics"), operator("rebuild-search"));
    stage = "API smoke";
    await smoke();
    stage = "watermark recheck";
    const final = JSON.parse(operator("erasure-journal", "verify"));
    assert.equal(final.watermark, replay.watermark);
    assert.equal(final.replayed, 0);
    console.info("Recovery verified");
  } finally {
    await sql.end();
  }
}
verify().catch(() => {
  console.error("Recovery blocked at", stage);
  process.exitCode = 1;
});
