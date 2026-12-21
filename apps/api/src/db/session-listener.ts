import postgres from "postgres";
import { SessionCache } from "../modules/identity/session-cache";

/** A dedicated socket. postgres.js's listen() helper reconnects internally without reporting loss. */
export async function postgresSessionListener(url: string) {
  const cache = new SessionCache();
  let closed = false;
  let generation = 0;
  let timer: NodeJS.Timeout | undefined;
  const options = {
    max: 1,
    idle_timeout: 0,
    max_lifetime: null,
    connect_timeout: 1,
    fetch_types: false,
    connection: { application_name: "ipx-session-listener", statement_timeout: 750 },
    onclose() {
      generation++;
      cache.disconnect();
    },
    onnotify(channel: string, payload: string) {
      if (channel === "ip_session_changed") cache.invalidate(payload);
    },
  };
  const listener = postgres(url, options);
  async function listen() {
    const attempt = generation;
    const start = performance.now();
    try {
      // Repeating LISTEN on the same connection is idempotent. A stalled or half-open socket
      // cannot renew this lease. The request path checks it even if the event loop was suspended.
      await listener`listen ip_session_changed`;
      if (!closed && attempt === generation) cache.confirmListener(start + 750);
    } catch {
      cache.disconnect();
    } finally {
      if (!closed) timer = setTimeout(() => void listen(), 350).unref();
    }
  }
  await listen();
  return {
    cache,
    async close() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      cache.disconnect();
      await listener.end({ timeout: 0 });
    },
  };
}
