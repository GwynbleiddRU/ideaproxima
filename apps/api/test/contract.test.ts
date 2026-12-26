import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { RATE_LIMIT_POLICIES } from "@ideaproxima/domain";
import { ENDPOINTS, defineEndpoint, buildOpenApiDocument, type EndpointSpec } from "@ideaproxima/contracts";
import { API_DOCS_PATHS, renderApiDocs } from "../../../scripts/docs/api-reference";
import { renderChangelog } from "../../../scripts/docs/api-changelog";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";
import { assertContract, createHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await createHarness();
});
afterAll(() => h.close());

/** The app itself, for requests outside /v1 (the harness's `call` is scoped to /v1 and checks contracts). */
const bareApp = () => createApp({ db: h.db, config: loadConfig({ NODE_ENV: "test" }) });

describe("the endpoint catalogue is the API", () => {
  it("declares caching for every GET and keeps credential and moderation operations unshared", () => {
    for (const spec of Object.values(ENDPOINTS) as EndpointSpec[]) {
      if (spec.method !== "GET") continue;
      expect(spec.cache, spec.path).toBeDefined();
      if (spec.auth === "member" || /^\/v1\/(me|auth|moderation)(\/|$)/.test(spec.path))
        expect(spec.cache?.scope, spec.path).not.toBe("public");
    }
  });

  it("revalidates each locale and encoding and compresses only larger JSON bodies", async () => {
    const app = bareApp();
    const get = (path: string, headers: Record<string, string> = {}) => app.request(path, { headers });
    const plain = await get("/v1/vocabulary");
    const zipped = await get("/v1/vocabulary", { "accept-encoding": "gzip" });
    expect(zipped.headers.get("content-encoding")).toBe("gzip");
    expect(await new Response(zipped.body!.pipeThrough(new DecompressionStream("gzip"))).text()).toBe(
      await plain.text(),
    );
    const tag = plain.headers.get("etag")!;
    expect(zipped.headers.get("etag")).toBe(tag);
    const cached = await get("/v1/vocabulary", {
      "if-none-match": tag,
      "accept-encoding": "gzip",
      "x-request-id": "cache-revalidation",
    });
    expect(cached.status).toBe(304);
    expect(cached.headers.get("x-request-id")).toBe("cache-revalidation");
    expect(await cached.text()).toBe("");
    for (const header of ["etag", "cache-control", "vary"])
      expect(cached.headers.get(header)).toBe(plain.headers.get(header));
    expect((await get("/v1/vocabulary", { "accept-language": "ru", "if-none-match": tag })).status).toBe(200);
    expect(
      (await get("/v1/locales", { "accept-encoding": "gzip" })).headers.get("content-encoding"),
    ).toBeNull();
    expect((await get("/v1/locales")).headers.get("vary")).not.toContain("Accept-Language");
  });
  it("lists exactly the routes the server exposes", () => {
    const app = createApp({ db: h.db, config: loadConfig({}) });
    const served = new Set(
      app.routes
        .filter((r) => r.method !== "ALL" && (r.path === "/v1" || r.path.startsWith("/v1/")))
        .map((r) => `${r.method} ${r.path}`),
    );
    const catalogued = new Set(
      Object.values(ENDPOINTS as Record<string, EndpointSpec>).map((e) => `${e.method} ${e.path}`),
    );
    expect([...served].filter((r) => !catalogued.has(r))).toEqual([]);
    expect([...catalogued].filter((r) => !served.has(r))).toEqual([]);
  });

  it("declares the limits of every read, member mutation and public credential operation", () => {
    const credentials: Record<string, string[]> = {
      register: ["auth.register"],
      federationStart: ["auth.login"],
      federationLink: ["auth.login"],
      federationCallback: ["auth.login"],
      federationRegister: ["auth.register"],
      login: ["auth.login", "auth.login.failures"],
      logout: [],
      setupTotp: ["auth.login"],
      confirmTotp: ["auth.login"],
      removeTotp: ["auth.login"],
      verifyFactor: ["auth.login"],
      downloadExport: ["auth.login"],
      deleteAccount: ["auth.login", "write.any"],
      verifyEmail: ["auth.recovery"],
      resendVerification: ["auth.recovery"],
      requestPasswordReset: ["auth.recovery"],
      confirmPasswordReset: ["auth.recovery"],
      requestEmailChange: ["auth.recovery"],
      confirmEmailChange: ["auth.recovery"],
    };
    for (const [name, spec] of Object.entries(ENDPOINTS)) {
      for (const policy of spec.limits) expect(Object.hasOwn(RATE_LIMIT_POLICIES, policy), name).toBe(true);
      expect(spec.limits, name).not.toContain("net.requests");
      if (name === "telemetry") {
        expect(spec).toMatchObject({ auth: "public", mutates: false, limits: ["telemetry"] });
      } else if (!spec.mutates) {
        expect(
          spec.limits.every((policy) => policy.startsWith("read.")),
          name,
        ).toBe(true);
      } else if (spec.auth === "public" || Object.hasOwn(credentials, name)) {
        expect(spec.limits, name).toEqual(credentials[name]);
      } else {
        expect(spec.limits, name).toEqual([
          "write.any",
          expect.stringMatching(/^(write\.(signal|discussion|knowledge|idea)|moderation\.report)$/),
        ]);
      }
    }
    expect(defineEndpoint({ ...ENDPOINTS.search, method: "POST", mutates: false }).mutates).toBe(false);
  });

  it("produces an OpenAPI document whose every reference resolves", async () => {
    const doc = buildOpenApiDocument() as {
      paths: Record<string, Record<string, unknown>>;
      components: { schemas: Record<string, unknown> };
    };
    const operations = Object.values(doc.paths).flatMap((p) => Object.keys(p));
    expect(operations).toHaveLength(Object.keys(ENDPOINTS).length);
    const refs = [...JSON.stringify(doc).matchAll(/"\$ref":"#\/components\/schemas\/([^"]+)"/g)].map(
      (m) => m[1]!,
    );
    expect(refs.length).toBeGreaterThan(50);
    expect(refs.filter((r) => !(r in doc.components.schemas))).toEqual([]);
    const served = await h.call("GET", "/openapi.json");
    expect(served.body).toEqual(JSON.parse(JSON.stringify(doc)));
  });

  it("has an up-to-date generated reference in docs/developer (run `npm run docs:api` if this fails)", () => {
    const root = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
    const read = (p: string) => readFileSync(join(root, p), "utf8").replace(/\r\n/g, "\n");
    const { doc, openapi, markdown } = renderApiDocs();
    expect(read(API_DOCS_PATHS.changelog)).toBe(renderChangelog(doc));
    expect(read(API_DOCS_PATHS.openapi) === openapi, `${API_DOCS_PATHS.openapi} is stale`).toBe(true);
    expect(read(API_DOCS_PATHS.markdown) === markdown, `${API_DOCS_PATHS.markdown} is stale`).toBe(true);
  });

  it("serves a database-backed health check", async () => {
    expect((await h.call("GET", "/health")).body).toEqual({ ok: true, database: "up" });
  });

  it("serves an index at /v1 whose links resolve, and sends the bare root there", async () => {
    const index = await h.call("GET", "");
    expect(index.status).toBe(200);
    for (const link of Object.values(index.body.links as Record<string, string>)) {
      const path = link.replace("{query}", "energy").replace(/^\/v1/, "");
      expect((await h.call("GET", path)).status, link).toBe(200);
    }
    const root = await bareApp().request("/");
    expect(root.status).toBe(302);
    expect(root.headers.get("location")).toBe("/v1");
  });

  it("answers unknown paths with a 404 that points to the index", async () => {
    const res = await bareApp().request("/nothing-here");
    expect(res.status).toBe(404);
    expect(((await res.json()) as { error: { message: string } }).error.message).toMatch(/GET \/v1/);
  });
});

describe("the contract check itself", () => {
  const person = { id: "0190f5c2-1234-7abc-8def-0123456789ab", handle: "x", displayName: "X" };
  const okBody = { stances: ["important"] };
  const path = `/v1/ideas/${person.id}/stances/important`;

  it("accepts a conforming response", () => {
    expect(() => assertContract("PUT", path, 200, okBody)).not.toThrow();
  });

  it("rejects undocumented fields, wrong shapes, undocumented statuses and uncatalogued routes", () => {
    expect(() => assertContract("PUT", path, 200, { ...okBody, secret: 1 })).toThrow(/not in its contract/);
    expect(() => assertContract("PUT", path, 200, { stances: ["nonsense"] })).toThrow(/does not match/);
    expect(() => assertContract("PUT", path, 201, okBody)).toThrow(/not documented/);
    expect(() => assertContract("GET", "/v1/not-catalogued", 200, {})).toThrow(
      /not in the endpoint catalogue/,
    );
    expect(() => assertContract("GET", "/v1/ideas", 404, { oops: true })).toThrow(/error envelope/);
  });
});
