import { Hono } from "hono";
import { z } from "zod";
import { expect, it } from "vitest";
import { deprecatedField, ENDPOINTS, responseRegistry } from "@ideaproxima/contracts";
import { renderApiDocs } from "../../../scripts/docs/api-reference";
import { deprecationHeaders } from "../src/http/deprecation";
import type { AppEnv } from "../src/http/env";

const notice = { since: "2026-01-01", sunset: "2028-01-01", replacement: "the new route" };
const field = { since: "2026-12-27", sunset: "2027-12-27", replacement: "displayName" };

it("publishes endpoint and field notices and sends dates only on affected operations", async () => {
  const { doc, markdown } = renderApiDocs({
    legacy: { ...ENDPOINTS.health, deprecated: notice },
    topic: {
      ...ENDPOINTS.getTopic,
      response: z.object({ rows: z.array(z.object({ name: z.string().meta(deprecatedField(field)) })) }),
    },
    search: {
      ...ENDPOINTS.search,
      query: z.object({ q: z.string().optional().meta(deprecatedField(field)) }),
    },
    topics: ENDPOINTS.listTopics,
  });
  expect(markdown).toContain("Deprecated since 2026-01-01. Sunset 2028-01-01. Use the new route.");
  expect(markdown).toContain(
    "rows[].name` — Deprecated since 2026-12-27. Sunset 2027-12-27. Use displayName.",
  );
  expect(markdown).toContain("query q` — Deprecated");
  expect(doc.paths["/v1/health"]!.get).toMatchObject({ deprecated: true, "x-deprecation": notice });
  expect(doc.paths["/v1/search"]!.get!.parameters[0]!.schema).toMatchObject({
    deprecated: true,
    "x-deprecation": field,
  });

  const app = new Hono<AppEnv>();
  app.use("/v1/*", deprecationHeaders(doc)!);
  app.get("/v1/health", (c) => c.json({ ok: true }));
  app.get("/v1/topics/:slug", (c) => c.body(null, 304));
  app.get("/v1/topics", (c) => c.json([]));
  app.get("/v1/search", (c) => c.json({}));
  const legacy = await app.request("/v1/health");
  expect(legacy.headers.get("Deprecation")).toBe("@1767225600");
  expect(legacy.headers.get("Sunset")).toBe("Sat, 01 Jan 2028 00:00:00 GMT");
  for (const path of ["/v1/topics/example", "/v1/search?q=abc"]) {
    const response = await app.request(path);
    expect(response.headers.get("Deprecation")).toBe("@" + Date.parse(field.since) / 1000);
    expect(response.headers.get("Sunset")).toBe("Mon, 27 Dec 2027 00:00:00 GMT");
  }
  expect((await app.request("/v1/topics")).headers.has("Sunset")).toBe(false);
});

it("follows a shared response reference and lists the replacement in its schema", () => {
  const person = z.object({ name: z.string().meta(deprecatedField(field)) });
  responseRegistry.add(person, { id: "OldPerson" });
  try {
    const { doc, markdown } = renderApiDocs({
      people: { ...ENDPOINTS.listTopics, response: z.array(person) },
    });
    expect(doc.paths["/v1/topics"]!.get!["x-deprecated-fields"]).toEqual([
      { field: "OldPerson.name", ...field },
    ]);
    expect(markdown).toContain("| `name` | string | yes | Deprecated since 2026-12-27.");
  } finally {
    responseRegistry.remove(person);
  }
});

it("rejects malformed or contradictory dates and missing replacement guidance", () => {
  expect(() => deprecatedField({ ...notice, since: "2026-02-30" })).toThrow();
  expect(() => deprecatedField({ ...notice, sunset: notice.since })).toThrow();
  expect(() => deprecatedField({ ...notice, replacement: " " })).toThrow();
});
