import { existsSync, mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import type { SQL } from "drizzle-orm";
import type { PgDatabase, PgQueryResultHKT } from "drizzle-orm/pg-core";
import * as schema from "./schema";
import { SessionCache } from "../modules/identity/session-cache";
import { postgresSessionListener } from "./session-listener";

export type Schema = typeof schema;
/** Driver-agnostic database handle. Transactions (`db.transaction(tx => …)`) yield the same type. */
export type Database = PgDatabase<PgQueryResultHKT, Schema>;

export interface DatabaseHandle {
  db: Database;
  driver: "pglite" | "postgres";
  migrate(): Promise<void>;
  sessionCache(): Promise<SessionCache>;
  close(force?: boolean): Promise<void>;
}

export interface DatabaseOptions {
  moderationAiMode?: "off" | "shadow" | "flag" | "enforce";
  maxConnections?: number;
  statementTimeoutMs?: number;
  lockTimeoutMs?: number;
  idleInTransactionTimeoutMs?: number;
  connectTimeoutMs?: number;
}

/**
 * Opens a database from a URL:
 *   pglite:memory              in-memory Postgres (tests)
 *   pglite:<directory>         file-backed embedded Postgres (local development, zero infrastructure)
 *   postgres://… / postgresql://…   a real PostgreSQL server (staging, production)
 *
 * Both drivers run the same schema and the same SQL migrations, so behaviour in tests matches production
 * (PGlite *is* Postgres compiled to WASM, not an emulation).
 */
export async function openDatabase(url: string, options: DatabaseOptions = {}): Promise<DatabaseHandle> {
  const migrationsFolder = findMigrationsFolder();
  const listeners: (() => Promise<void>)[] = [];
  const timeouts = Object.entries({
    statement_timeout: options.statementTimeoutMs,
    lock_timeout: options.lockTimeoutMs,
    idle_in_transaction_session_timeout: options.idleInTransactionTimeoutMs,
  }).filter((entry): entry is [string, number] => entry[1] !== undefined);

  const settings = {
    ...Object.fromEntries(timeouts),
    // The existing enqueue triggers use this session setting as an on/off switch.
    "ideaproxima.moderation_ai_mode":
      options.moderationAiMode && options.moderationAiMode !== "off" ? "shadow" : "off",
  };

  if (url.startsWith("pglite:")) {
    const { PGlite } = await import("@electric-sql/pglite");
    const { drizzle } = await import("drizzle-orm/pglite");
    const { migrate } = await import("drizzle-orm/pglite/migrator");
    const location = url.slice("pglite:".length);
    if (location !== "memory") mkdirSync(location, { recursive: true });
    const client = location === "memory" ? new PGlite() : new PGlite(location);
    try {
      // set_config(..., false) is the parameterized form of session-level SET.
      for (const [name, value] of Object.entries(settings)) {
        await client.query("select pg_catalog.set_config($1, $2, false)", [name, String(value)]);
      }
    } catch (error) {
      await client.close();
      throw error;
    }
    const db = drizzle(client, { schema });
    return {
      db: db as unknown as Database,
      driver: "pglite",
      migrate: () => migrate(db, { migrationsFolder }),
      async sessionCache() {
        const cache = new SessionCache();
        const unlisten = await client.listen("ip_session_changed", (payload) => cache.invalidate(payload));
        cache.confirmListener(Infinity);
        listeners.push(async () => {
          cache.disconnect();
          await unlisten();
        });
        return cache;
      },
      async close() {
        for (const close of listeners) await close();
        await client.close();
      },
    };
  }

  if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
    const { default: postgres } = await import("postgres");
    const { drizzle } = await import("drizzle-orm/postgres-js");
    const { migrate } = await import("drizzle-orm/postgres-js/migrator");
    const client = postgres(url, {
      max: options.maxConnections ?? 10,
      ...(options.connectTimeoutMs === undefined
        ? {}
        : { connect_timeout: options.connectTimeoutMs / 1_000 }),
      connection: settings,
      onnotice: () => {},
    });
    const db = drizzle(client, { schema });
    return {
      db: db as unknown as Database,
      driver: "postgres",
      migrate: () => migrate(db, { migrationsFolder }),
      async sessionCache() {
        const listener = await postgresSessionListener(url);
        listeners.push(listener.close);
        return listener.cache;
      },
      async close(force) {
        for (const close of listeners) await close();
        await client.end(force ? { timeout: 0 } : undefined);
      },
    };
  }

  throw new Error("Unsupported DATABASE_URL. Use pglite:memory, pglite:<dir> or postgres://…");
}

/** Works both from source (src/db) and from the bundled build (dist). */
export function findMigrationsFolder(): string {
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    resolve(here, "../../drizzle"),
    resolve(here, "../drizzle"),
    resolve(process.cwd(), "drizzle"),
  ];
  const found = candidates.find((dir) => existsSync(resolve(dir, "meta/_journal.json")));
  if (!found) throw new Error(`Migrations folder not found (looked in ${candidates.join(", ")})`);
  return found;
}

/** Runs raw SQL and returns rows regardless of driver (postgres-js returns an array, PGlite returns { rows }). */
export async function queryRows<T>(db: Database, query: SQL): Promise<T[]> {
  const result = (await db.execute(query)) as unknown;
  if (Array.isArray(result)) return result as T[];
  return ((result as { rows?: T[] }).rows ?? []) as T[];
}
