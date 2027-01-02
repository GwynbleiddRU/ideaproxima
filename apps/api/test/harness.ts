import { appendFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { eq } from "drizzle-orm";
import {
  ErrorResponse,
  RateLimitedResponse,
  matchEndpoint,
  cacheControl,
  type AuthResponse,
  type IdeaDetail,
} from "@ideaproxima/contracts";
import { uniformWeights, type PersonRole } from "@ideaproxima/domain";
import { createApp } from "../src/app";
import type { SessionCache } from "../src/modules/identity/session-cache";
import type { FederationClients } from "../src/modules/identity/federation";
import { loadConfig, type AppConfig } from "../src/config";
import type { Database } from "../src/db/client";
import { ensureBaseTopics } from "../src/db/reference-data";
import { accounts, people } from "../src/db/schema";
import type { Ctx } from "../src/modules/shared/context";
import { openTestDatabase } from "./database";

/**
 * Integration harness: a fresh, fully migrated Postgres database (in-memory PGlite by default, or a throwaway
 * database on a real server when TEST_DATABASE_URL is set — see ./database.ts) and the real HTTP app.
 * Tests talk HTTP via `app.request()` — no port, no mocks — so they exercise validation, authorization,
 * services, SQL, constraints and triggers together.
 */
export interface Harness {
  sessionCache: SessionCache;
  db: Database;
  ctx: Ctx;
  driver: "pglite" | "postgres";
  call<T = any>(
    method: string,
    path: string,
    opts?: { body?: unknown; token?: string; headers?: Record<string, string> },
  ): Promise<{ status: number; headers: Headers; body: T }>;
  /** Contributor fixtures are verified unless a test needs the immediate-signup state. */
  user(
    handle: string,
    role?: PersonRole,
    options?: { verified?: boolean },
  ): Promise<{ token: string; id: string; handle: string }>;
  idea(
    token: string,
    overrides?: Partial<{
      language: string;
      title: string;
      summary: string;
      topics: string[];
      tags: string[];
      sections: Record<string, string>;
    }>,
  ): Promise<IdeaDetail>;
  close(): Promise<void>;
}

/**
 * CONTRACT CHECK on every call made through the harness:
 *  - successful responses must match the response schema declared in the endpoint catalogue — exactly: the
 *    schema-parsed body must deep-equal the raw body, so undocumented extra fields fail as well as missing ones;
 *  - error responses must use the standard error envelope.
 * Calls to existing routes that are missing from the catalogue fail too (unknown paths still 404 normally).
 */
export function assertContract(method: string, fullPath: string, status: number, body: unknown) {
  const path = fullPath.split("?")[0]!;
  if (status >= 400) {
    const parsed = (status === 429 ? RateLimitedResponse : ErrorResponse).safeParse(body);
    if (!parsed.success)
      throw new Error(`${method} ${path} → ${status} without the error envelope: ${JSON.stringify(body)}`);
    return;
  }
  const match = matchEndpoint(method, path);
  if (!match) throw new Error(`${method} ${path} answered ${status} but is not in the endpoint catalogue.`);
  const [name, spec] = match;
  if (process.env.CONTRACT_COVERAGE_FILE)
    appendFileSync(
      process.env.CONTRACT_COVERAGE_FILE,
      `${name}
`,
    );
  const statuses = Array.isArray(spec.status) ? spec.status : [spec.status ?? 200];
  if (!statuses.includes(status)) {
    throw new Error(`${name}: status ${status} is not documented (expected ${statuses.join(" or ")}).`);
  }
  const parsed = (spec.responseByStatus?.[status] ?? spec.response).safeParse(body);
  if (!parsed.success) {
    throw new Error(`${name}: response does not match its contract:\n${parsed.error.message}`);
  }
  if (!isDeepStrictEqual(parsed.data, body)) {
    throw new Error(`${name}: response contains fields that are not in its contract.`);
  }
}

export async function createHarness(
  overrides: NodeJS.ProcessEnv = {},
  moderation?: Partial<AppConfig["moderation"]>,
  federation?: FederationClients,
): Promise<Harness> {
  const config = loadConfig({
    NODE_ENV: "test",
    JOBS_MODE: "off",
    METRICS_REFRESH_MODE: process.env.TEST_METRICS_REFRESH_MODE ?? "sync",
    SESSION_TTL_DAYS: "1",
    // The suite makes many requests from one "address"; rate limits get their own test.
    RATE_LIMITS: "off",
    ...overrides,
  });
  Object.assign(config.moderation, moderation);
  const testDb = await openTestDatabase({ moderationAiMode: config.moderation.mode });
  const database = testDb.handle;
  await ensureBaseTopics(database.db);
  const sessionCache = await database.sessionCache();
  const app = createApp({ db: database.db, sessionCache, config, federation });

  const call: Harness["call"] = async (method, path, opts = {}) => {
    const headers: Record<string, string> = { ...opts.headers };
    if (opts.body !== undefined) headers["content-type"] = "application/json";
    if (opts.token) headers.authorization = `Bearer ${opts.token}`;
    const res = await app.request(`/v1${path}`, {
      method,
      headers,
      body: opts.body === undefined ? undefined : JSON.stringify(opts.body),
    });
    const requestHeaders = new Headers(headers);
    const spec = matchEndpoint(method, ("/v1" + path).split("?")[0]!)?.[1];
    const privateResponse =
      !res.ok ||
      requestHeaders.has("cookie") ||
      requestHeaders.has("authorization") ||
      res.headers.has("set-cookie") ||
      spec?.auth === "member";
    if (method === "GET" || privateResponse) {
      const expected = privateResponse ? "private, no-store" : cacheControl(spec?.cache);
      if (res.headers.get("cache-control") !== expected)
        throw new Error(
          `${method} ${path}: expected Cache-Control ${expected}, got ${res.headers.get("cache-control")}`,
        );
    }
    const body =
      res.headers.get("content-type") === "application/zip"
        ? new Uint8Array(await res.arrayBuffer())
        : await res.text().then((text) => (text ? JSON.parse(text) : null));
    assertContract(method, `/v1${path}`, res.status, body);
    return { status: res.status, headers: res.headers, body };
  };

  let n = 0;
  return {
    sessionCache,
    db: database.db,
    ctx: {
      db: database.db,
      actor: null,
      weights: uniformWeights,
      metricsRefreshMode: config.jobs.metricsRefreshMode,
      moderation: config.moderation,
    },
    driver: testDb.driver,
    call,
    async user(handle, role = "member", { verified = true } = {}) {
      const res = await call<AuthResponse>("POST", "/auth/register", {
        body: {
          confirmAge: true,
          handle,
          displayName: handle.replace(/-/g, " "),
          email: `${handle}@example.test`,
          password: "correct horse battery",
        },
      });
      if (res.status !== 201) throw new Error(`register failed: ${JSON.stringify(res.body)}`);
      if (verified)
        await database.db
          .update(accounts)
          .set({ emailVerifiedAt: new Date() })
          .where(eq(accounts.personId, res.body.person.id));
      if (role !== "member")
        await database.db.update(people).set({ role }).where(eq(people.id, res.body.person.id));
      return { token: res.body.token, id: res.body.person.id, handle };
    },
    async idea(token, overrides = {}) {
      n++;
      const res = await call<IdeaDetail>("POST", "/ideas", {
        token,
        body: {
          title: overrides.title ?? `Test idea number ${n}`,
          language: overrides.language,
          summary: overrides.summary ?? "A sufficiently long summary of a possible future for testing.",
          topics: overrides.topics ?? ["technology"],
          tags: overrides.tags ?? [],
          sections: overrides.sections ?? {},
        },
      });
      if (res.status !== 201) throw new Error(`idea failed: ${JSON.stringify(res.body)}`);
      return res.body;
    },
    close: async () => {
      await app.closeRateLimits();
      await testDb.dispose();
    },
  };
}
