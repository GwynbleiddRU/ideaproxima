import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { eq, sql } from "drizzle-orm";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";
import { openDatabase, queryRows } from "../src/db/client";
import { postgresSessionListener } from "../src/db/session-listener";
import { accounts, people } from "../src/db/schema";
import { hashToken } from "../src/modules/identity/crypto";
import { resolveSession } from "../src/modules/identity/service";
import { SessionCache } from "../src/modules/identity/session-cache";
import { createHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await createHarness();
});
afterAll(() => h.close());

it("discards a lookup spanning invalidation and checks both expiry and listener health on hits", async () => {
  const member = await h.user("cache-race");
  const session = (await resolveSession(h.db, member.token))!;
  const cache = new SessionCache();
  cache.confirmListener(Infinity);
  const hash = session.tokenHash;
  const load = vi.fn(async () => session);
  const pending = cache.read(hash, load);
  cache.invalidate(session.sessionId);
  await pending;
  await cache.read(hash, load);
  await cache.read(hash, load);
  expect(load).toHaveBeenCalledTimes(2);
  cache.confirmListener(0);
  await cache.read(hash, load);
  await cache.read(hash, load);
  expect(load).toHaveBeenCalledTimes(4);
  cache.confirmListener(Infinity);
  const expiring = vi.fn(async () => ({ ...session, expiresAt: new Date(0) }));
  await cache.read(hash, expiring);
  await cache.read(hash, expiring);
  expect(expiring).toHaveBeenCalledTimes(2);
});

it.runIf(process.env.TEST_DATABASE_URL)(
  "rejects revoked sessions on two APIs with live and disconnected PostgreSQL listeners",
  async () => {
    const [database] = await queryRows<{ name: string }>(h.db, sql`select current_database() as name`);
    const url = new URL(process.env.TEST_DATABASE_URL!);
    url.pathname = "/" + database!.name;
    const second = await openDatabase(url.href);
    const processes = () =>
      queryRows<{ pid: number }>(
        h.db,
        sql`select a.pid from pg_stat_activity a where a.datname=current_database() and a.application_name='ipx-session-listener'`,
      );
    const original = new Set((await processes()).map((p) => p.pid));
    const listener = await postgresSessionListener(url.href);
    const app = createApp({
      db: second.db,
      sessionCache: listener.cache,
      config: loadConfig({ NODE_ENV: "test", RATE_LIMITS: "off" }),
    });
    const owner = await h.user("cache-owner");
    const idea = await h.idea(owner.token);
    const path = "/ideas/" + idea.id + "/viewer";
    const status = async (token: string) =>
      (await app.request("/v1" + path, { headers: { authorization: "Bearer " + token } })).status;
    const both = async (token: string) =>
      Promise.all([h.call("GET", path, { token }).then((r) => r.status), status(token)]);
    const live = await h.user("cache-connected");
    const lost = await h.user("cache-disconnected");
    const warm = async (token: string) => {
      expect(await both(token)).toEqual([200, 200]);
      const miss = vi.fn(async () => null);
      expect(await listener.cache.read(hashToken(token), miss)).toBeTruthy();
      expect(miss).not.toHaveBeenCalled();
    };
    const revoke = async (token: string) => {
      expect((await h.call("POST", "/auth/logout", { token })).status).toBe(200);
      const start = performance.now();
      await expect.poll(() => both(token), { interval: 10, timeout: 950 }).toEqual([401, 401]);
      expect(performance.now() - start).toBeLessThan(1000);
    };
    try {
      await warm(live.token);
      await h.db
        .update(accounts)
        .set({ restrictedUntil: new Date(Date.now() + 60_000) })
        .where(eq(accounts.personId, live.id));
      const tier = (cache: SessionCache) =>
        cache
          .read(hashToken(live.token), () => resolveSession(second.db, live.token))
          .then((s) => s?.actor.trust);
      await expect
        .poll(() => Promise.all([tier(h.sessionCache), tier(listener.cache)]), { interval: 10, timeout: 950 })
        .toEqual(["restricted", "restricted"]);
      await revoke(live.token);
      await warm(lost.token);
      const pid = (await processes()).find((p) => !original.has(p.pid))!.pid;
      const disconnect = vi.spyOn(listener.cache, "disconnect");
      await second.db.execute(sql`select pg_terminate_backend(${pid})`);
      await expect
        .poll(() => disconnect.mock.calls.length, { interval: 10, timeout: 950 })
        .toBeGreaterThan(0);
      // Prove the automatic subscription is usable on a new socket before testing a sustained outage.
      await expect
        .poll(async () => (await processes()).some((p) => !original.has(p.pid) && p.pid !== pid), {
          interval: 25,
          timeout: 4000,
        })
        .toBe(true);
      await warm(lost.token);
      // Keep this instance's listener offline throughout the write, while its query pool stays live.
      await listener.close();
      expect(await status(lost.token)).toBe(200);
      const miss = vi.fn(async () => null);
      await listener.cache.read(hashToken(lost.token), miss);
      expect(miss).toHaveBeenCalledOnce();
      await revoke(lost.token);
      const recovered = await second.sessionCache();
      expect(
        await recovered.read(hashToken(lost.token), () => resolveSession(second.db, lost.token)),
      ).toBeNull();
    } finally {
      await listener.close();
      await second.close();
    }
  },
);

it("reads account restrictions and deactivations after committed changes", async () => {
  const member = await h.user("cache-account");
  const idea = await h.idea(member.token);
  const path = "/ideas/" + idea.id + "/viewer";
  expect((await h.call("GET", path, { token: member.token })).status).toBe(200);
  await h.db
    .update(accounts)
    .set({ restrictedUntil: new Date(Date.now() + 60_000) })
    .where(eq(accounts.personId, member.id));
  const tier = async () =>
    (await h.sessionCache.read(hashToken(member.token), () => resolveSession(h.db, member.token)))?.actor
      .trust;
  await expect.poll(tier, { timeout: 950, interval: 10 }).toBe("restricted");
  await h.db.update(people).set({ deactivatedAt: new Date() }).where(eq(people.id, member.id));
  await expect
    .poll(async () => (await h.call("GET", path, { token: member.token })).status, {
      timeout: 950,
      interval: 10,
    })
    .toBe(401);
});
