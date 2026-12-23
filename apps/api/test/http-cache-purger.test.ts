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
