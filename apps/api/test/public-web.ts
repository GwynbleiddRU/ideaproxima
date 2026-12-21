import { copyFileSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll } from "vitest";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";
import type { Harness } from "./harness";

export const origin = "https://archive.example.test";
const webRoot = mkdtempSync(join(tmpdir(), "ipx-preview-"));
copyFileSync(new URL("../../web/index.html", import.meta.url), join(webRoot, "index.html"));
copyFileSync(new URL("../../web/public/preview.png", import.meta.url), join(webRoot, "preview.png"));
afterAll(() => rmSync(webRoot, { recursive: true, force: true }));

export function publicWeb(h: Harness, overrides: NodeJS.ProcessEnv = {}) {
  const config = loadConfig({
    NODE_ENV: "test",
    PUBLIC_BASE_URL: origin + "/",
    RATE_LIMITS: "off",
    ...overrides,
  });
  Object.assign(config.moderation, h.ctx.moderation);
  return createApp({ db: h.db, config, webRoot });
}

export function proxy(h: Harness) {
  const web = publicWeb(h);
  const stored = new Map<string, string>();
  return {
    stored,
    async read(path: string) {
      if (stored.has(path)) return stored.get(path)!;
      const res = await web.request(path, { headers: { accept: "*/*" } });
      const body = await res.text();
      if (res.headers.get("cache-control")?.startsWith("public,")) stored.set(path, body);
      return body;
    },
    async purge(urls: string[]) {
      for (const path of urls) stored.delete(path);
    },
  };
}
