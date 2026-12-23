import type { CachePurger } from "./cache-purge";

/** The edge bridge acknowledges completed, idempotent path invalidation with HTTP 204. */
export function configuredCachePurger(env = process.env): CachePurger | undefined {
  const { CACHE_PURGE_URL: endpoint, CACHE_PURGE_TOKEN: token } = env;
  if (!endpoint && !token) return;
  if (!endpoint || !token) throw new Error("CACHE_PURGE_URL and CACHE_PURGE_TOKEN are required together");
  const url = URL.canParse(endpoint) ? new URL(endpoint) : undefined;
  if (url?.protocol !== "https:" || url.username || url.password || url.search || url.hash)
    throw new Error("CACHE_PURGE_URL must be an HTTPS URL without credentials, query or fragment");
  if (!/^[\x21-\x7e]+$/.test(token)) throw new Error("Invalid CACHE_PURGE_TOKEN");

  return {
    async purge(paths) {
      if (!paths.length) return;
      const response = await fetch(url, {
        method: "POST",
        headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
        body: JSON.stringify({ paths }),
        redirect: "error",
        signal: AbortSignal.timeout(5000),
      }).catch(() => {
        throw new Error("Cache purge request failed");
      });
      await response.body?.cancel();
      if (response.status !== 204) throw new Error(`Cache purge returned HTTP ${response.status}`);
    },
  };
}
