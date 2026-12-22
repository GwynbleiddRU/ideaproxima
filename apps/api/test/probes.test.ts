import { sql } from "drizzle-orm";
import { expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";
import { openDatabase } from "../src/db/client";
import { openTestDatabase } from "./database";

const config = loadConfig({ NODE_ENV: "test" });

it.skipIf(!process.env.TEST_DATABASE_URL)(
  "refuses a migrated PostgreSQL database using the libc provider",
  async () => {
    const database = await openTestDatabase({}, true, "libc");
    try {
      const app = createApp({ db: database.handle.db, config });
      const ready = await app.request("/readyz");
      expect(ready.status).toBe(503);
      expect(await ready.json()).toEqual({ ok: false, check: "database_locale" });
      expect((await app.request("/livez")).status).toBe(200);
    } finally {
      await database.dispose();
    }
  },
);

it("keeps liveness independent of the database and preserves the health 503 contract", async () => {
  const database = await openDatabase("pglite:memory");
  try {
    const app = createApp({ db: database.db, config });
    expect(await (await app.request("/readyz")).json()).toEqual({ ok: false, check: "migrations" });
    const execute = vi.spyOn(database.db, "execute").mockRejectedValue(new Error("disconnected"));
    const response = await app.request("/livez", { headers: { "X-Request-Id": "liveness-id" } });
    expect(response.status).toBe(200);
    expect(response.headers.get("X-Request-Id")).toBe("liveness-id");
    expect(await response.json()).toEqual({ ok: true });
    expect(execute).not.toHaveBeenCalled();
    const readiness = await app.request("/readyz");
    expect(readiness.status).toBe(503);
    expect(await readiness.json()).toEqual({ ok: false, check: "database" });
    const health = await app.request("/v1/health");
    expect(health.status).toBe(503);
    expect(await health.json()).toEqual({ ok: false, database: "down" });
  } finally {
    await database.close();
  }
});

it("fails readiness when the runtime treats the Chinese sample as one word", async () => {
  const database = await openTestDatabase();
  const whole = new Intl.Segmenter("en", { granularity: "word" }).segment("unsegmented");
  const segment = vi.spyOn(Intl.Segmenter.prototype, "segment").mockReturnValue(whole);
  try {
    const app = createApp({ db: database.handle.db, config });
    const ready = await app.request("/readyz");
    expect(ready.status).toBe(503);
    expect(await ready.json()).toEqual({ ok: false, check: "segmenter" });
    expect((await app.request("/livez")).status).toBe(200);
  } finally {
    segment.mockRestore();
    await database.dispose();
  }
});

it("allows only the specified newer migration on rollback and still requires the bundled head", async () => {
  const database = await openTestDatabase();
  try {
    const { db } = database.handle;
    const hash = "a".repeat(64);
    const timestamp = 9999999999999;
    const readiness = async (head?: string) => {
      const settings = loadConfig({ NODE_ENV: "test", ROLLBACK_MIGRATION: head });
      return (await createApp({ db, config: settings }).request("/readyz")).status;
    };
    const head = `${timestamp}:${hash}`;
    expect(await readiness(head)).toBe(200);
    await db.execute(
      sql`insert into drizzle.__drizzle_migrations (hash, created_at) values (${hash}, ${timestamp})`,
    );
    expect(await readiness()).toBe(503);
    expect(await readiness(`${timestamp}:${"b".repeat(64)}`)).toBe(503);
    expect(await readiness(head)).toBe(200);
    await db.execute(
      sql`delete from drizzle.__drizzle_migrations where __drizzle_migrations.created_at < ${timestamp}`,
    );
    expect(await readiness(head)).toBe(503);
  } finally {
    await database.dispose();
  }
});

it("requires the newest bundled migration and keeps public health independent of the ledger", async () => {
  const database = await openTestDatabase();
  try {
    const { db } = database.handle;
    const app = createApp({ db, config });
    const ready = await app.request("/readyz");
    expect(ready.status).toBe(200);
    expect(ready.headers.get("Cache-Control")).toBe("no-store");
    expect(await ready.json()).toEqual({ ok: true });
    await db.execute(sql`delete from drizzle.__drizzle_migrations
      where __drizzle_migrations.id = (
        select latest.id from drizzle.__drizzle_migrations as latest
        order by latest.created_at desc limit 1
      )`);
    const behind = await app.request("/readyz");
    expect(behind.status).toBe(503);
    expect(await behind.json()).toEqual({ ok: false, check: "migrations" });
    expect(await (await app.request("/v1/health")).json()).toEqual({ ok: true, database: "up" });
  } finally {
    await database.dispose();
  }
});
