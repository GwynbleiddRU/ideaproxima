import { createHash } from "node:crypto";
import { cacheControl, content, ENDPOINTS, type EndpointSpec } from "@ideaproxima/contracts";
import type { Context, MiddlewareHandler } from "hono";
import { compress } from "hono/compress";
import { etag } from "hono/etag";
import { matchedRoutes } from "hono/route";
import type { AppEnv } from "./env";

const reads = new Map<string, EndpointSpec>(
  Object.values(ENDPOINTS)
    .filter((spec) => spec.method === "GET")
    .map((spec) => [spec.path, spec]),
);
const compressBody = compress({
  threshold: 1025,
  contentTypeFilter: /^(application\/(json|xml)|text\/html)/,
});
const validate = etag({
  weak: true,
  retainedHeaders: [
    "cache-control",
    "etag",
    "vary",
    "content-language",
    "content-security-policy",
    "x-request-id",
    "ratelimit",
    "ratelimit-policy",
    "access-control-allow-origin",
    "access-control-allow-credentials",
    "access-control-expose-headers",
  ],
});
const done = async () => {};

export const apiCache: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  const route = matchedRoutes(c).findLast((match) => match.method !== "ALL");
  const spec = route && c.req.method === "GET" ? reads.get(route.path) : undefined;
  return applyCache(c, spec);
};

export const pageCache: MiddlewareHandler<AppEnv> = async (c, next) => {
  await next();
  return applyCache(c);
};

async function applyCache(c: Context<AppEnv>, spec?: EndpointSpec) {
  const page = c.get("webRoute") === "web";
  const headers = c.req.raw.headers;
  const privateResponse =
    headers.has("cookie") ||
    headers.has("authorization") ||
    c.res.headers.has("set-cookie") ||
    !!c.get("ctx")?.actor ||
    !c.res.ok ||
    (page && c.res.headers.has("cache-control")) ||
    spec?.auth === "member" ||
    /^\/v1\/(me|moderation)(\/|$)/.test(c.req.path);
  const rule = privateResponse ? { scope: "private" as const } : page ? content : spec?.cache;
  c.header("Cache-Control", cacheControl(rule));
  if (!c.res.body || (!page && !c.res.headers.get("content-type")?.startsWith("application/json"))) return;
  c.header("Vary", "Accept-Encoding", { append: true });
  if (rule?.scope !== "public" && !headers.has("accept-encoding")) return;
  // Hono JSON responses can omit Content-Length. Measure the encoded bytes once for both decisions.
  const bytes = await c.res.arrayBuffer();
  c.res = new Response(bytes, c.res);
  c.header("Content-Length", String(bytes.byteLength));
  if (rule?.scope === "public") {
    c.header("ETag", `W/"${createHash("sha256").update(new Uint8Array(bytes)).digest("base64url")}"`);
    await validate(c, done);
  }
  if (c.res.body) await compressBody(c, done);
}
