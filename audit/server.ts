/**
 * A fresh, isolated ideaproxima for browser tests: a throwaway PGlite database seeded with the demo data,
 * serving the production build (apps/web/dist + apps/api/dist; `npm run build` first) on port 3100.
 * Rate limits are off so tests can sign in repeatedly. It never touches apps/api/.data.
 */
import { randomBytes } from "node:crypto";
import { createInterface } from "node:readline";
import { seedAssessmentCase } from "./assessment-fixture";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(fileURLToPath(new URL("..", import.meta.url)));
const dataDir = mkdtempSync(join(tmpdir(), "ipx-audit-"));
const env = {
  ...process.env,
  DATABASE_URL: `pglite:${dataDir}`,
  PORT: process.env.AUDIT_PORT ?? "3100",
  NODE_ENV: "production",
  SECRETS_KEY: randomBytes(32).toString("base64"),
  STAFF_MFA_REQUIRED: "false", // Established moderation scenarios exercise independent roles. Factor enforcement has its own fixture.
  PUBLIC_BASE_URL: "http://127.0.0.1:" + (process.env.AUDIT_PORT ?? "3100"),
  MAIL_TRANSPORT: "log",
  JOBS_MODE: "inline",
  COOKIE_SECURE: "false",
  ALLOW_INSECURE_COOKIES: "true",
  ALLOW_PGLITE_IN_PRODUCTION: "true",
  LOCAL_ERASURES_ONLY: "true",
  LOG_REQUESTS: "false",
  RATE_LIMITS: "off",
  REGISTRATION_CHALLENGE: "none",
  RATE_LIMIT_KEY_SECRET: randomBytes(32).toString("hex"),
  WEB_ROOT: process.env.AUDIT_WEB_ROOT ?? join(root, "apps/web/dist"),
};

const seed = spawnSync(process.execPath, [join(root, "apps/api/dist/seed.js"), "--demo"], {
  env,
  stdio: "inherit",
});
if (seed.status !== 0) {
  console.error("Seeding failed. Did you run `npm run build`?");
  process.exit(seed.status ?? 1);
}

// Roles belong only to the throwaway audit database. The reporter also has a staff role
// so the appeal exercises the independent-review rule for a moderator who filed the report.
for (const handle of ["demo-teodor", "demo-idris", "demo-lucia"]) {
  const role = spawnSync(process.execPath, [join(root, "apps/api/dist/set-role.js"), handle, "moderator"], {
    env,
    stdio: "inherit",
  });
  if (role.status !== 0) throw new Error("Could not prepare moderation audit roles");
}
await seedAssessmentCase(env.DATABASE_URL);
const server = spawn(process.execPath, [join(root, "apps/api/dist/main.js")], {
  env,
  stdio: ["ignore", "pipe", "inherit"],
});

// Act as the test mailbox only for this throwaway origin. Consume real links in memory.
// The account-mail journeys use independent servers and confirm through the UI themselves.
const prefix = env.PUBLIC_BASE_URL + "/verify-email#";
createInterface({ input: server.stdout }).on("line", (line) => {
  if (!line.startsWith(prefix)) return;
  const token = line.slice(prefix.length).trim();
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return;
  void fetch(env.PUBLIC_BASE_URL + "/v1/auth/verify-email", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ token }),
    redirect: "error",
  })
    .then((response) => {
      if (!response.ok) throw new Error("Verification failed");
    })
    .catch(() => console.error("Could not confirm an audit mailbox"));
});

let cleaned = false;
function cleanup() {
  if (cleaned) return;
  cleaned = true;
  server.kill();
  rmSync(dataDir, { recursive: true, force: true, maxRetries: 3 });
}
server.on("exit", (code) => {
  cleanup();
  process.exit(code ?? 0);
});
for (const signal of ["SIGINT", "SIGTERM"] as const) process.on(signal, cleanup);
process.on("exit", cleanup);
