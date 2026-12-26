import { expect, it, vi } from "vitest";
import { configuredCachePurger } from "../src/modules/moderation/http-cache-purger";

it("requires a complete HTTPS purge configuration without URL credentials", () => {
  expect(configuredCachePurger({})).toBeUndefined();
  expect(() => configuredCachePurger({ CACHE_PURGE_TOKEN: "fixture" })).toThrow(/required together/);
  expect(() =>
    configuredCachePurger({ CACHE_PURGE_TOKEN: "fixture", CACHE_PURGE_URL: "https://user:pass@edge.test" }),
  ).toThrow(/HTTPS URL without credentials/);
});

it("rejects incomplete purges and transport failures without logging provider details", async () => {
  const purger = configuredCachePurger({
    CACHE_PURGE_URL: "https://edge.test/purge",
    CACHE_PURGE_TOKEN: "fixture",
  })!;
  const transport = vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValueOnce(new Response("provider details", { status: 202 }))
    .mockRejectedValueOnce(new Error("provider details"))
    .mockResolvedValueOnce(new Response(null, { status: 204 }));
  try {
    await expect(purger.purge(["/ideas/fixture"])).rejects.toThrow(/^Cache purge returned HTTP 202$/);
    await expect(purger.purge(["/ideas/fixture"])).rejects.toThrow(/^Cache purge request failed$/);
    await expect(purger.purge(["/ideas/fixture"])).resolves.toBeUndefined();
  } finally {
    transport.mockRestore();
  }
});

it("accepts a replacement bridge credential and rejects the revoked credential", async () => {
  const endpoint = "https://edge.test/purge";
  const previous = configuredCachePurger({ CACHE_PURGE_URL: endpoint, CACHE_PURGE_TOKEN: "previous" })!;
  const next = configuredCachePurger({ CACHE_PURGE_URL: endpoint, CACHE_PURGE_TOKEN: "next" })!;
  const acceptedTokens = new Set(["Bearer previous"]);
  const transport = vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
    const token = new Headers(init?.headers).get("authorization");
    return new Response(null, { status: token && acceptedTokens.has(token) ? 204 : 401 });
  });
  try {
    await expect(previous.purge(["/ideas/fixture"])).resolves.toBeUndefined();
    acceptedTokens.add("Bearer next");
    await expect(next.purge(["/ideas/fixture"])).resolves.toBeUndefined();
    acceptedTokens.delete("Bearer previous");
    await expect(previous.purge(["/ideas/fixture"])).rejects.toThrow(/^Cache purge returned HTTP 401$/);
    await expect(next.purge(["/ideas/fixture"])).resolves.toBeUndefined();
  } finally {
    transport.mockRestore();
  }
});
