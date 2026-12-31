import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { execFileSync, spawn } from "node:child_process";
import console from "node:console";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { createReadStream, createWriteStream } from "node:fs";
import { open, stat } from "node:fs/promises";
import process from "node:process";
import { pipeline } from "node:stream/promises";
import { URL } from "node:url";
import postgres from "postgres";

const env = process.env;
const command = process.argv[2];
const archive = "/transfer/newest";
const dump = "/tmp/recovery.dump";
const bucket = "vault:" + env.BACKUP_BUCKET;
const objectName = /^\d{13}-[0-9a-f]{16}\.ipx$/;

// Keep the existing secret format. Never pass the URL, database login or dump key to rclone.
export function storageEnv(url, region) {
  const endpoint = new URL(url);
  assert.ok(endpoint.protocol === "https:" || endpoint.origin === "http://fixture-store:9000");
  assert.ok(endpoint.username && endpoint.password);
  assert.ok(endpoint.pathname === "/" && !endpoint.search && !endpoint.hash);
  return {
    PATH: env.PATH,
    HOME: "/tmp",
    RCLONE_CONFIG_VAULT_TYPE: "s3",
    RCLONE_CONFIG_VAULT_PROVIDER: "Other",
    RCLONE_CONFIG_VAULT_ENDPOINT: endpoint.origin,
    RCLONE_CONFIG_VAULT_REGION: region || "us-east-1",
    RCLONE_CONFIG_VAULT_ACCESS_KEY_ID: decodeURIComponent(endpoint.username),
    RCLONE_CONFIG_VAULT_SECRET_ACCESS_KEY: decodeURIComponent(endpoint.password),
    RCLONE_CONFIG_VAULT_NO_CHECK_BUCKET: "true",
  };
}

export function retained(names, now) {
  const days = new Set(),
    months = new Set(),
    keep = new Set();
  const today = new Date(now).toISOString().slice(0, 10);
  const oldest = new Date(Date.parse(today) - 29 * 86400000).toISOString().slice(0, 10);
  const month = today.slice(0, 7);
  const first = new Date(Date.UTC(+today.slice(0, 4), +today.slice(5, 7) - 12, 1)).toISOString().slice(0, 7);
  for (const name of names.toSorted().reverse()) {
    assert.match(name, objectName);
    const date = new Date(Number(name.slice(0, 13))).toISOString();
    const d = date.slice(0, 10),
      m = date.slice(0, 7);
    assert.ok(d <= today && m <= month);
    if (d >= oldest && !days.has(d)) {
      days.add(d);
      keep.add(name);
    }
    if (m >= first && !months.has(m)) {
      months.add(m);
      keep.add(name);
    }
  }
  return keep;
}

function list(client) {
  const names = JSON.parse(client("lsjson", bucket, "--no-modtime", "--no-mimetype")).map((item) => {
    assert.equal(item.IsDir, false);
    assert.match(item.Path, objectName);
    return item.Path;
  });
  return names.sort();
}

export async function counts(sql) {
  const [row] = await sql`select (select count(*) from people) as people,
    (select count(*) from accounts) as accounts, (select count(*) from ideas) as ideas,
    (select count(*) from idea_revisions) as revisions, (select count(*) from activities) as activities,
    (select count(*) from evaluations) as evaluations, (select count(*) from erasure_log) as erasures`;
  return { ...row };
}

function key() {
  const value = Buffer.from(env.BACKUP_KEY, "base64");
  assert.equal(value.length, 32);
  return value;
}

// Header is authenticated together with the object name. The last 16 bytes
// are the GCM tag. Never hand plaintext to pg_restore before finalisation.
const headerSize = 1024;
async function capture() {
  const db = postgres(env.DATABASE_URL, { max: 1 });
  try {
    return await db.begin("isolation level repeatable read read only", async (sql) => {
      const [{ snapshot, captured }] = await sql`select pg_export_snapshot() as snapshot,
        floor(extract(epoch from transaction_timestamp()) * 1000)::bigint as captured`;
      const name = captured + "-" + randomBytes(8).toString("hex") + ".ipx";
      const header = Buffer.alloc(headerSize, 32);
      const iv = randomBytes(12);
      const json = JSON.stringify({ name, iv: iv.toString("hex"), rows: await counts(sql) });
      assert.ok(json.length < header.length);
      header.write(json);
      const cipher = createCipheriv("aes-256-gcm", key(), iv);
      cipher.setAAD(header);
      const connection = new URL(env.DATABASE_URL);
      const password = decodeURIComponent(connection.password);
      connection.password = "";
      assert.ok(!connection.searchParams.has("password"));
      const handle = await open("/tmp/backup", "wx", 0o600);
      try {
        await handle.write(header);
        const child = spawn(
          "pg_dump",
          ["--format=custom", "--no-password", "--snapshot=" + snapshot, "--dbname=" + connection.href],
          { env: { PATH: env.PATH, PGPASSWORD: password }, stdio: ["ignore", "pipe", "ignore"] },
        );
        const exited = new Promise((resolve, reject) => {
          child.on("error", reject);
          child.on("close", (code) => (code === 0 ? resolve() : reject(new Error("pg_dump failed"))));
        });
        await Promise.all([
          exited,
          pipeline(child.stdout, cipher, createWriteStream("/tmp/backup", { flags: "a" })),
        ]);
        await handle.write(cipher.getAuthTag(), 0, 16, (await handle.stat()).size);
      } finally {
        await handle.close();
      }
      return name;
    });
  } finally {
    await db.end();
  }
}

export async function unseal(name) {
  assert.match(name, objectName);
  const size = (await stat(archive)).size;
  assert.ok(size > headerSize + 16);
  const header = Buffer.alloc(headerSize),
    tag = Buffer.alloc(16);
  const handle = await open(archive, "r");
  try {
    await handle.read(header, 0, headerSize, 0);
    await handle.read(tag, 0, 16, size - 16);
  } finally {
    await handle.close();
  }
  const meta = JSON.parse(header.toString());
  assert.equal(meta.name, name);
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(meta.iv, "hex"));
  decipher.setAAD(header);
  decipher.setAuthTag(tag);
  await pipeline(
    createReadStream(archive, { start: headerSize, end: size - 17 }),
    decipher,
    createWriteStream(dump, { flags: "wx", mode: 0o600 }),
  );
  execFileSync(
    "pg_restore",
    ["--exit-on-error", "--no-owner", "--no-privileges", "--dbname=postgres", dump],
    { stdio: "ignore" },
  );
  return meta.rows;
}

async function store() {
  assert.match(env.BACKUP_BUCKET, /^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$/);
  const credentials = storageEnv(env.MC_HOST_vault, env.BACKUP_REGION);
  const client = (...args) =>
    execFileSync("rclone", ["--config", "/dev/null", ...args], {
      env: credentials,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
    });
  if (command === "capture") {
    const name = await capture();
    client("copyto", "/tmp/backup", bucket + "/" + name, "--immutable");
    console.info(name);
  } else if (command === "fetch") {
    const name = list(client).at(-1);
    assert.match(name, objectName);
    client("copyto", bucket + "/" + name, archive);
    console.info(name);
  } else if (command === "retain") {
    const names = list(client);
    assert.equal(names.at(-1), process.argv[3]);
    const keep = retained(names, Date.now());
    for (const name of names) if (!keep.has(name)) client("deletefile", bucket + "/" + name);
  } else throw new Error("Unknown operation");
}
if (import.meta.main)
  store().catch(() => {
    console.error("Backup storage operation failed", command);
    process.exitCode = 1;
  });
