import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import console from "node:console";
import { randomBytes } from "node:crypto";
import { renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { fileURLToPath, URL } from "node:url";

export const pg = "postgres:17-alpine";
export const id = () => "ipx-recovery-" + randomBytes(8).toString("hex");
export const initdb =
  "POSTGRES_INITDB_ARGS=--encoding=UTF8 --locale-provider=builtin --builtin-locale=C.UTF-8";
export const variables = (...keys) => keys.flatMap((key) => ["-e", key]);
const env = process.env;
export function docker(...args) {
  const r = spawnSync("docker", args, { encoding: "utf8", timeout: 14400000 });
  if (r.status !== 0) {
    // Surface only our fixed stage labels, never child diagnostics or URLs.
    const fault = r.stderr?.match(
      /Recovery blocked at (dump authentication and restore|erasure replay|counts and schema|watermark recheck|API smoke|rebuild|PITR boundary|scratch connection)/,
    );
    throw new Error(fault?.[0] ?? "Docker " + args[0] + " failed");
  }
  return r.stdout.trim();
}

export async function ready(container) {
  for (let i = 0; i < 240; i++) {
    try {
      if (
        docker(
          "exec",
          container,
          "psql",
          "-XAt",
          "-h",
          "127.0.0.1",
          "-U",
          "postgres",
          "-c",
          "select not pg_is_in_recovery()",
        ) === "t"
      )
        return;
    } catch {
      /* initdb or WAL recovery */
    }
    await delay(500);
  }
  throw new Error("PostgreSQL readiness timeout");
}

export function store(command, ...args) {
  const network = env.BACKUP_NETWORK ?? "bridge";
  const inputs = variables("MC_HOST_vault", "BACKUP_BUCKET", "BACKUP_REGION");
  if (command === "capture") inputs.push(...variables("DATABASE_URL", "BACKUP_KEY"));
  if (command === "fetch") inputs.push("-v", args.shift() + ":/transfer");
  return docker(
    "run",
    "--rm",
    "--pull=never",
    "--network",
    network,
    ...inputs,
    env.RECOVERY_IMAGE,
    "archive.mjs",
    command,
    ...args,
  );
}

export const journal = (readOnly) => [
  ...variables("ERASURE_JOURNAL_KEY"),
  "-e",
  "ERASURE_JOURNAL_DIR=/journal",
  "-e",
  "ERASURE_RECEIPT_DIR=/receipts",
  "-v",
  env.ERASURE_JOURNAL_DIR + ":/journal" + (readOnly ? ":ro" : ""),
  "-v",
  env.ERASURE_RECEIPT_DIR + ":/receipts" + (readOnly ? ":ro" : ""),
];

export async function scratch({ name, volume, physical, expectErasure }) {
  const network = id(),
    db = id();
  env.PGPASSWORD = physical?.password ?? randomBytes(32).toString("hex");
  env.POSTGRES_PASSWORD = env.PGPASSWORD;
  docker("network", "create", "--internal", network);
  try {
    const options = physical
      ? [
          "-v",
          physical.archive + ":/archive:ro",
          "--entrypoint",
          "sh",
          pg,
          "-ec",
          'cp -a /archive/base/. "$PGDATA/" && touch "$PGDATA/recovery.signal" && exec docker-entrypoint.sh postgres "$@"',
          "recover",
          "-c",
          "restore_command=cp /archive/%f %p",
          "-c",
          "recovery_target_xid=" + physical.xid,
          "-c",
          "recovery_target_inclusive=on",
          "-c",
          "recovery_target_action=promote",
          "-c",
          "track_commit_timestamp=on",
        ]
      : ["-e", initdb, "-e", "POSTGRES_PASSWORD", pg];
    docker(
      "run",
      "-d",
      "--name",
      db,
      "--network",
      network,
      "--network-alias",
      "scratch",
      "-e",
      "PGPASSWORD",
      ...options,
    );
    await ready(db);
    const extra = physical
      ? [
          "-e",
          "TARGET_XID=" + physical.xid,
          "-e",
          "TARGET_TIME=" + physical.time,
          "-e",
          "TARGET_COUNTS=" + physical.counts,
        ]
      : ["-v", volume + ":/transfer:ro", "-e", "BACKUP_KEY"];
    if (expectErasure) extra.push("-e", "EXPECT_ERASURE=" + expectErasure, "-e", "EXPECT_WATERMARK");
    const output = docker(
      "run",
      "--rm",
      "--network",
      network,
      ...journal(true),
      "-e",
      "PGHOST=scratch",
      "-e",
      "PGUSER=postgres",
      "-e",
      "PGPASSWORD",
      ...extra,
      env.RECOVERY_IMAGE,
      "verify.mjs",
      name,
    );
    assert.ok(output.endsWith("Recovery verified"));
    console.info(output);
  } finally {
    try {
      docker("rm", "-fv", db);
    } finally {
      docker("network", "rm", network);
    }
  }
}

export async function drill({ captured, expectErasure, beforeVerify } = {}) {
  const volume = id();
  docker("volume", "create", volume);
  try {
    const name = store("fetch", volume);
    if (captured) assert.equal(name, captured);
    const time = Number(name.split("-")[0]);
    assert.ok(time <= Date.now() && time > 0);
    beforeVerify?.(volume);
    await scratch({ name, volume, expectErasure });
    const metric = join(env.METRICS_INPUT_DIR, "verified-backup.prom");
    const tmp = metric + "." + id();
    writeFileSync(tmp, "ipx_last_verified_backup_timestamp_seconds " + Math.floor(time / 1000) + "\n", {
      mode: 0o644,
    });
    renameSync(tmp, metric);
    console.info("Verified capture", new Date(time).toISOString());
    if (captured) store("retain", name);
  } finally {
    docker("volume", "rm", volume);
  }
}

if (import.meta.main) {
  const mode = process.argv[2];
  assert.ok(["nightly", "weekly"].includes(mode));
  for (const key of [
    "RECOVERY_IMAGE",
    "ERASURE_JOURNAL_KEY",
    "ERASURE_JOURNAL_DIR",
    "ERASURE_RECEIPT_DIR",
    "METRICS_INPUT_DIR",
    "BACKUP_KEY",
    "MC_HOST_vault",
    "BACKUP_BUCKET",
  ])
    assert.ok(env[key], "Missing " + key);
  if (mode === "nightly") assert.ok(env.DATABASE_URL);
  if (mode === "weekly") {
    // Exercise a known post-backup deletion even in weeks with no real erasures.
    const rehearsal = fileURLToPath(new URL("./rehearse.mjs", import.meta.url));
    const result = spawnSync(process.execPath, [rehearsal, env.RECOVERY_IMAGE], { stdio: "inherit" });
    assert.equal(result.status, 0, "Synthetic recovery failed");
  }
  await drill({ captured: mode === "nightly" ? store("capture") : undefined });
}
