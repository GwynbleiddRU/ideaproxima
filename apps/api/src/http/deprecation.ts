import type { Deprecation } from "@ideaproxima/contracts";
import type { MiddlewareHandler } from "hono";
import { matchedRoutes } from "hono/route";
import type { AppEnv } from "./env";

type Operation = {
  "x-deprecation"?: Deprecation;
  "x-deprecated-fields"?: Deprecation[];
};

/** Build once from the same document the HTTP route serves. No response body inspection. */
export function deprecationHeaders(document: Record<string, unknown>): MiddlewareHandler<AppEnv> | undefined {
  const routes = new Map<string, { since: string; sunset: string }>();
  const paths = document.paths as Record<string, Record<string, Operation>>;
  for (const [path, methods] of Object.entries(paths)) {
    for (const [method, operation] of Object.entries(methods)) {
      const fields = operation["x-deprecated-fields"] ?? [];
      const notice =
        operation["x-deprecation"] ?? fields.toSorted((a, b) => a.sunset.localeCompare(b.sunset))[0];
      if (!notice) continue;
      const key = method.toUpperCase() + " " + path.replace(/\{(\w+)\}/g, ":$1");
      routes.set(key, {
        since: "@" + Date.parse(notice.since) / 1000,
        sunset: new Date(notice.sunset).toUTCString(),
      });
    }
  }
  if (!routes.size) return;
  return async (c, next) => {
    await next();
    const route = matchedRoutes(c).findLast((match) => match.method !== "ALL");
    const dates = route && routes.get(route.method + " " + route.path);
    if (dates) {
      c.header("Deprecation", dates.since);
      c.header("Sunset", dates.sunset);
    }
  };
}
