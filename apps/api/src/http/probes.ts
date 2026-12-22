import { segmentationReady } from "../modules/search/analysis";
import { is, sql } from "drizzle-orm";
import { PgliteDatabase } from "drizzle-orm/pglite";
import { readMigrationFiles, type MigrationMeta } from "drizzle-orm/migrator";
import type { Hono } from "hono";
import { findMigrationsFolder, queryRows, type Database } from "../db/client";
import { sqlState } from "../db/errors";
import type { AppEnv } from "./env";
import { recordDatabaseError } from "./errors";

type FailedCheck = "database" | "migrations" | "database_locale" | "draining" | "segmenter";
type DatabaseCheck = Exclude<FailedCheck, "draining" | "segmenter"> | null;
const PROBE_TIMEOUT_MS = 2_000;
let latest: MigrationMeta | undefined;

async function checkDatabase(
  db: Database,
  bundled: MigrationMeta,
  rollback?: string,
): Promise<DatabaseCheck> {
  try {
    // PG16 has no datlocale column. Read it by key only for PG17's built-in provider.
    // Embedded PGlite ships a fixed libc C/C.UTF-8 database for development.
    const [applied] = await queryRows<{
      hash: string;
      created_at: string | number | bigint;
      compatible: boolean;
      bundled_applied: boolean;
    }>(
      db,
      sql`select __drizzle_migrations.hash, __drizzle_migrations.created_at,
        exists (select 1 from drizzle.__drizzle_migrations as required
          where required.created_at = ${bundled.folderMillis} and required.hash = ${bundled.hash}) as bundled_applied,
        (current_setting('server_version_num')::int >= 160000
          and pg_encoding_to_char(d.encoding) = 'UTF8'
          and (d.datlocprovider = 'i'
            or (d.datlocprovider = 'b' and to_jsonb(d)->>'datlocale' = 'C.UTF-8')
            or (${is(db, PgliteDatabase)} and d.datlocprovider = 'c' and d.datcollate = 'C' and d.datctype = 'C.UTF-8'))) as compatible
        from drizzle.__drizzle_migrations
        cross join pg_catalog.pg_database as d where d.datname = current_database()
        order by __drizzle_migrations.created_at desc, __drizzle_migrations.id desc limit 1`,
    );
    if (!applied?.bundled_applied) return "migrations";
    // A rollback may leave exactly the reviewed candidate's additive migrations in place.
    const timestamp = Number(applied.created_at);
    const exact = timestamp === bundled.folderMillis && applied.hash === bundled.hash;
    if (!exact && !(timestamp > bundled.folderMillis && rollback === `${timestamp}:${applied.hash}`))
      return "migrations";
    return applied.compatible ? null : "database_locale";
  } catch (error) {
    const code = sqlState(error);
    if (code === "42P01" || code === "3F000") return "migrations";
    recordDatabaseError(error);
    return "database";
  }
}

export function addProbes(app: Hono<AppEnv>, db: Database, isDraining: () => boolean, rollback?: string) {
  const segmenterOk = segmentationReady();
  const bundled = (latest ??= readMigrationFiles({ migrationsFolder: findMigrationsFolder() }).at(-1));
  if (!bundled) throw new Error("No bundled migrations found");

  // Share one query even after a probe times out, so probes cannot pile up behind a busy pool.
  let pending: Promise<DatabaseCheck> | undefined;
  const databaseCheck = () =>
    (pending ??= new Promise<DatabaseCheck>((resolve) => {
      const timer = setTimeout(() => resolve("database"), PROBE_TIMEOUT_MS);
      timer.unref();
      void checkDatabase(db, bundled, rollback).then((result) => {
        clearTimeout(timer);
        pending = undefined;
        resolve(result);
      });
    }));

  app.get("/livez", (c) => c.json({ ok: true }, 200, { "Cache-Control": "no-store" }));
  app.get("/readyz", async (c) => {
    c.header("Cache-Control", "no-store");
    let check: FailedCheck | null = isDraining()
      ? "draining"
      : segmenterOk
        ? await databaseCheck()
        : "segmenter";
    if (isDraining()) check = "draining";
    return check ? c.json({ ok: false, check }, 503) : c.json({ ok: true });
  });
}
