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
  fixture = id(),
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
  RCLONE_AUTH_KEY: '"' + user + "," + credential + '"',
  MC_HOST_vault: "http://" + user + ":" + credential + "@fixture-store:9000",
  BACKUP_REGION: "us-east-1",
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
const bucket = "/transfer/test-backups";
const fixtureCommand = (...args) => docker("exec", fixture, ...args);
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
    fixture,
    "--network",
    network,
    "--network-alias",
    "fixture-store",
    ...variables("RCLONE_AUTH_KEY"),
    "--entrypoint",
    "rclone",
    image,
    "serve",
    "s3",
    "/transfer",
    "--config",
    "/dev/null",
    // The test seeds an expired object directly in the disposable bucket.
    "--dir-cache-time",
    "0s",
    "--addr",
    ":9000",
  );
  fixtureCommand("mkdir", bucket);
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
  console.info("Preparing isolated PostgreSQL, WAL and authenticated S3");
  await prepare();
  console.info("Capturing encrypted custom dump");
  const captured = store("capture");
  assert.match(captured, /^\d{13}-[0-9a-f]{16}\.ipx$/);
  // An expired object exercises deletion. A failed list must leave both objects alone.
  const expired = "1000000000000-0123456789abcdef.ipx";
  fixtureCommand("cp", bucket + "/" + captured, bucket + "/" + expired);
  const endpoint = process.env.MC_HOST_vault;
  try {
    process.env.MC_HOST_vault = "http://invalid:invalid@fixture-store:9000";
    assert.throws(() => store("retain", captured), /Docker run failed/);
    process.env.MC_HOST_vault = endpoint;
    process.env.RECOVERY_IMAGE = id() + ":unavailable";
    assert.throws(() => store("retain", captured), /Docker run failed/);
  } finally {
    process.env.MC_HOST_vault = endpoint;
    process.env.RECOVERY_IMAGE = image;
  }
  assert.deepEqual(fixtureCommand("ls", bucket).split("\n").sort(), [expired, captured]);
  assert.ok(!existsSync(metric));
  console.info("Invalid credentials and unavailable tools rejected, both objects intact");
  const expectErasure = await cutover();
  const start = Date.now();
  await drill({ captured, expectErasure });
  assert.equal(fixtureCommand("ls", bucket), captured);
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
  fixtureFiles("mkdir /archive/receipt && mv /receipts/" + "?".repeat(64) + " /archive/receipt/");
  await assert.rejects(drill(), /erasure replay/);
  assert.ok(!existsSync(metric));
  console.info("Missing receipt rejected, no metric");
  fixtureFiles("mv /archive/receipt/* /receipts/ && mv /journal/" + "?".repeat(64) + " /archive/missing");
  await assert.rejects(drill(), /erasure replay/);
  assert.ok(!existsSync(metric));
  console.info("Missing journal entry rejected, no metric");
} finally {
  for (const name of [primary, fixture]) {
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
