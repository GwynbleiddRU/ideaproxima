import assert from "node:assert/strict";
import console from "node:console";
import { randomBytes } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { docker, drill, id, initdb, journal, pg, ready, scratch, store, variables } from "./job.mjs";

const image = process.argv[2];
assert.ok(image, "Pass the recovery tools image");
const primary = id(),
  minio = id(),
  network = id(),
  archive = id(),
  entries = id(),
  receipts = id();
const directory = mkdtempSync(join(tmpdir(), "ipx-recovery-"));
const secret = () => randomBytes(32).toString("base64");
const password = randomBytes(24).toString("hex");
const user = randomBytes(8).toString("hex");
const credential = randomBytes(24).toString("hex");
Object.assign(process.env, {
  RECOVERY_IMAGE: image,
  BACKUP_NETWORK: network,
  BACKUP_KEY: secret(),
  BACKUP_BUCKET: "test-backups",
  MINIO_ROOT_USER: user,
  MINIO_ROOT_PASSWORD: credential,
  MC_HOST_vault: "http://" + user + ":" + credential + "@fixture-store:9000",
  POSTGRES_PASSWORD: password,
  PGPASSWORD: password,
  DATABASE_URL: "postgres://postgres:" + password + "@primary/postgres",
  ERASURE_JOURNAL_DIR: entries,
  ERASURE_RECEIPT_DIR: receipts,
  ERASURE_JOURNAL_KEY: secret(),
  METRICS_INPUT_DIR: directory,
});
const metric = join(directory, "verified-backup.prom");
const sql = (statement) =>
  docker("exec", primary, "psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-c", statement);
const operator = (cmd, ...args) =>
  docker(
    "run",
    "--rm",
    "--network",
    network,
    "-e",
    "DATABASE_URL",
    ...journal(false),
    image,
    "apps/api/dist/" + cmd + ".js",
    ...args,
  );
const volumes = [entries, receipts, archive];
const fixtureFiles = (script) =>
  docker(
    "run",
    "--rm",
    "--network",
    "none",
    "-v",
    archive + ":/archive",
    "-v",
    entries + ":/journal",
    "-v",
    receipts + ":/receipts",
    pg,
    "sh",
    "-ec",
    script,
  );

async function prepare() {
  docker("network", "create", "--internal", network);
  for (const name of volumes) docker("volume", "create", name);
  fixtureFiles("chown postgres /archive && chown 1000 /journal /receipts");
  docker(
    "run",
    "-d",
    "--name",
    minio,
    "--network",
    network,
    "--network-alias",
    "fixture-store",
    ...variables("MINIO_ROOT_USER", "MINIO_ROOT_PASSWORD"),
    "minio/minio@sha256:14cea493d9a34af32f524e538b8346cf79f3321eff8e708c1e2960462bd8936e",
    "server",
    "/data",
  );
  docker(
    "run",
    "-d",
    "--name",
    primary,
    "--network",
    network,
    "--network-alias",
    "primary",
    "-e",
    initdb,
    ...variables("POSTGRES_PASSWORD", "PGPASSWORD"),
    "-v",
    archive + ":/archive",
    pg,
    "postgres",
    "-c",
    "track_commit_timestamp=on",
    "-c",
    "archive_mode=on",
    "-c",
    "archive_command=test ! -f /archive/%f && cp %p /archive/%f",
  );
  await ready(primary);
  docker(
    "run",
    "--rm",
    "--network",
    network,
    "-e",
    "MC_HOST_vault",
    "--entrypoint",
    "mc",
    image,
    "mb",
    "vault/test-backups",
  );
  operator("seed", "--demo");
  operator("erasure-journal", "init");
  sql("create table recovery_probe(n integer primary key)");
  docker(
    "exec",
    "-u",
    "postgres",
    primary,
    "pg_basebackup",
    "-U",
    "postgres",
    "-D",
    "/archive/base",
    "-c",
    "fast",
    "-X",
    "stream",
  );
}

async function cutover() {
  const target = sql("insert into recovery_probe values (1) returning xmin::text").split("\n")[0];
  assert.match(target, /^\d+$/);
  const time = new Date(
    sql("select pg_xact_commit_timestamp(p.xmin) from recovery_probe p where p.n=1"),
  ).toISOString();
  const counts = sql(`select json_build_object('people',(select count(*)::text from people),
    'accounts',(select count(*)::text from accounts),'ideas',(select count(*)::text from ideas),
    'revisions',(select count(*)::text from idea_revisions),'activities',(select count(*)::text from activities),
    'evaluations',(select count(*)::text from evaluations),'erasures',(select count(*)::text from erasure_log))`);
  const expectErasure = sql("select p.id from people p where p.handle='demo-mira'");
  operator("erase-account", expectErasure);
  const receipt = JSON.parse(operator("erasure-journal", "verify"));
  assert.equal(receipt.acknowledged, 1);
  console.info("Acknowledged before outage", receipt.watermark);
  process.env.EXPECT_WATERMARK = receipt.watermark;
  const later = sql("insert into recovery_probe values (2) returning xmin::text").split("\n")[0];
  const file = sql("select pg_walfile_name(pg_current_wal_insert_lsn())");
  assert.match(file, /^[0-9A-F]{24}$/);
  sql("select pg_switch_wal()");
  for (let i = 0; i < 60; i++) {
    if (sql("select a.last_archived_wal from pg_stat_archiver a") === file) break;
    await delay(250);
  }
  assert.equal(sql("select a.last_archived_wal from pg_stat_archiver a"), file);
  console.info("Archived through later marker", later, file);
  const start = Date.now();
  docker("stop", primary);
  const stopped = docker("inspect", "--format", "{{.State.FinishedAt}}", primary);
  assert.equal(docker("inspect", "--format", "{{.State.Running}}", primary), "false");
  docker("rm", "-v", primary);
  delete process.env.DATABASE_URL;
  const loss = Date.parse(stopped) - Date.parse(time);
  console.info("Primary removed, stopped", stopped, "target age ms", loss);
  await scratch({ name: "pitr", physical: { password, archive, xid: target, time, counts }, expectErasure });
  const elapsed = Date.now() - start;
  console.info("PITR elapsed ms including stop and cleanup", elapsed);
  assert.ok(loss >= 0 && loss <= 300000 && elapsed <= 14400000);
  return expectErasure;
}

try {
  console.info("Preparing isolated PostgreSQL, WAL and MinIO");
  await prepare();
  console.info("Capturing encrypted custom dump");
  const captured = store("capture");
  const expectErasure = await cutover();
  const start = Date.now();
  await drill({ captured, expectErasure });
  console.info("Logical restore elapsed ms", Date.now() - start);
  assert.equal(
    readFileSync(metric, "utf8"),
    "ipx_last_verified_backup_timestamp_seconds " + Math.floor(+captured.slice(0, 13) / 1000) + "\n",
  );
  rmSync(metric);
  await assert.rejects(
    drill({
      beforeVerify(volume) {
        docker(
          "run",
          "--rm",
          "--network",
          "none",
          "-v",
          volume + ":/transfer",
          pg,
          "sh",
          "-ec",
          "printf corrupt >> /transfer/newest",
        );
      },
    }),
    /dump authentication and restore/,
  );
  assert.ok(!existsSync(metric));
  console.info("Corrupted download rejected, no metric");
  fixtureFiles(
    "mv /journal/???????????????????????????????????????????????????????????????? /archive/missing",
  );
  await assert.rejects(drill(), /erasure replay/);
  assert.ok(!existsSync(metric));
  console.info("Missing journal entry rejected, no metric");
} finally {
  for (const name of [primary, minio]) {
    try {
      docker("rm", "-fv", name);
    } catch {
      /* primary already removed */
    }
  }
  for (const name of volumes) docker("volume", "rm", name);
  docker("network", "rm", network);
  rmSync(directory, { recursive: true, force: true });
}
