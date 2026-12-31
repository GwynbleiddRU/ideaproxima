import assert from "node:assert/strict";
import console from "node:console";
import { randomBytes } from "node:crypto";
import process from "node:process";

import { chromium, expect } from "@playwright/test";
import { checkMaps, docker, release, stack } from "./release.mjs";

const project = "ipx-smoke-" + randomBytes(5).toString("hex");
const port = process.env.APP_PORT ?? "33333";
const origin = `http://127.0.0.1:${port}`;
const password = randomBytes(24).toString("hex");
const repository = process.env.REHEARSAL_REPOSITORY ?? "ipx-smoke33";
const previous = repository + ":previous";
const candidate = repository + ":candidate";
const broken = project + ":broken";
Object.assign(process.env, {
  APP_PORT: port,
  MODEL_DIR: "/unused",
  ERASURE_JOURNAL_KEY: randomBytes(32).toString("base64"),
  ERASURE_JOURNAL_DIR: "/unused/journal",
  ERASURE_RECEIPT_DIR: "/unused/receipts",
  RELEASE_IMAGE: previous,
  PUBLIC_BASE_URL: origin,
  POSTGRES_PASSWORD: password,
  DATABASE_URL: `postgres://postgres:${password}@postgres/postgres`,
  SECRETS_KEY: randomBytes(32).toString("base64"),
  CHALLENGE_SECRET: randomBytes(32).toString("hex"),
  RATE_LIMIT_KEY_SECRET: randomBytes(32).toString("hex"),
  SMTP_URL: "smtp://mail.invalid",
  MAIL_FROM: "test@example.invalid",
  SECURITY_CONTACT: "mailto:security@example.invalid",
  SECURITY_EXPIRES: "2027-01-01T00:00:00Z",
});
for (const key of [
  "SENTRY_DSN",
  "LEGAL_TERMS_VERSION",
  "OAUTH_COOKIE_SECRET",
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "YANDEX_CLIENT_ID",
  "YANDEX_CLIENT_SECRET",
  "CACHE_PURGE_URL",
  "CACHE_PURGE_TOKEN",
])
  delete process.env[key];
const compose = stack(project, "deploy/compose.ci.yml");
// Check the actual reference file as well as running containers. The overlay
// replaces Caddy's bindings, so checking the overlay alone would miss a leak.
const reference = JSON.parse(stack(project)("config", "--format", "json"));
for (const [service, config] of Object.entries(reference.services)) {
  const targets = (config.ports ?? []).map((port) => port.target).sort((a, b) => a - b);
  assert.deepEqual(targets, service === "caddy" ? [80, 443, 443] : []);
  assert.equal(config.read_only, true, service);
  assert.deepEqual(config.cap_drop, ["ALL"], service);
  assert.deepEqual(config.cap_add ?? [], service === "caddy" ? ["NET_BIND_SERVICE"] : [], service);
  assert.ok(config.cpus > 0 && config.mem_limit > 0, service);
  assert.ok(config.security_opt.includes("no-new-privileges:true"), service);
}
assert.equal(reference.networks.inference.internal, true);
assert.deepEqual(
  Object.entries(reference.services)
    .filter(([, service]) => service.networks.edge !== undefined)
    .map(([name]) => name)
    .sort(),
  ["api", "caddy"],
);
assert.deepEqual(Object.keys(reference.services.caddy.networks), ["edge"]);
const { fetch } = globalThis;
const query = (sql) => compose("exec", "-T", "postgres", "psql", "-X", "-U", "postgres", "-Atc", sql);
const chunk = (image) =>
  docker(
    "run",
    "--rm",
    image,
    "sh",
    "-c",
    "cd apps/web/dist && echo /assets/$(basename assets/AboutPage-*.js)",
  );
const first = chunk(previous);
const second = chunk(candidate);
assert.notEqual(first, second);

async function rejectUnsafeInputs() {
  const dirty = project + ":dirty";
  docker(
    "build",
    "-q",
    "-f",
    "deploy/Dockerfile.unsafe-web",
    "--build-arg",
    `BASE=${previous}`,
    "-t",
    dirty,
    "deploy",
  );
  const id = docker("image", "inspect", "--format", "{{.Id}}", dirty);
  const source = project + "-base:" + id.slice(7);
  docker("tag", id, source);
  const fixture = docker("create", "--label", "org.ideaproxima.source=" + source, dirty);
  try {
    // Nothing may run against the stack except discovering the previous container.
    for (const input of [dirty, candidate]) {
      const discover = (...args) => {
        assert.deepEqual(args, ["ps", "-aq", "api"]);
        return input === dirty ? "" : fixture;
      };
      await assert.rejects(
        release(project, discover, input),
        /Unexpected frontend file: assets\/hidden\.js\.map/,
      );
    }
    console.info("Rejected hidden maps in candidate and previous image before rollout");
  } finally {
    docker("rm", fixture);
    docker("image", "rm", source, dirty);
    process.env.RELEASE_IMAGE = previous;
  }
}

async function verifyChunks() {
  const paths = [first, second];
  for (const path of paths) {
    const response = await fetch(origin + path);
    assert.equal(response.status, 200);
    assert.match(response.headers.get("content-type"), /javascript/);
    assert.match(response.headers.get("cache-control"), /immutable/);
    assert.ok(!response.headers.has("sourcemap") && !response.headers.has("x-sourcemap"));
  }
  await checkMaps(compose, origin, paths);
  console.info("Both lazy chunks available without maps");
}

async function openTab(browser) {
  const page = await browser.newPage({ locale: "en-US" });
  let documents = 0;
  page.on("request", (request) => {
    if (request.isNavigationRequest()) documents++;
  });
  await page.goto(origin);
  const about = page.locator('a[href="/about"]').first();
  await about.waitFor();
  return async (expected) => {
    const response = page.waitForResponse((r) => r.url() === origin + expected);
    await about.click();
    assert.equal((await response).status(), 200);
    await expect(page.locator("h1")).toHaveText(/A collective memory/);
    assert.equal(documents, 1);
    console.info("Old tab loaded", expected, "without reloading");
    await page.close();
  };
}

async function missingChunk(browser) {
  const page = await browser.newPage();
  let documents = 0;
  let misses = 0;
  page.on("request", (request) => {
    if (request.isNavigationRequest()) documents++;
  });
  await page.route(origin + second, (route) => {
    misses++;
    return route.fulfill({ status: 404 });
  });
  await page.goto(origin + "/about", { waitUntil: "commit" });
  await expect.poll(() => misses).toBe(2);
  await page.waitForLoadState("networkidle");
  assert.equal(documents, 2);
  assert.equal(misses, 2);
  console.info("Repeated chunk 404, exactly one reload");
  await page.close();
}

async function verifyStack() {
  const services = ["api", "worker", "postgres", "moderation-screen", "moderation-judge", "caddy"];
  for (const name of services) {
    const id = compose("ps", "-q", name);
    const ports = JSON.parse(docker("inspect", "--format", "{{json .HostConfig.PortBindings}}", id));
    assert.deepEqual(Object.keys(ports ?? {}), name === "caddy" ? ["80/tcp"] : []);
    if (name !== "postgres") {
      const { ReadonlyRootfs, CapDrop, SecurityOpt, NanoCpus, Memory } = JSON.parse(
        docker("inspect", "--format", "{{json .HostConfig}}", id),
      );
      assert.equal(ReadonlyRootfs, true, name);
      assert.deepEqual(CapDrop, ["ALL"], name);
      assert.ok(SecurityOpt.includes("no-new-privileges:true") && NanoCpus > 0 && Memory > 0, name);
    }
  }
  for (const name of ["worker", "api"])
    compose("exec", "-T", name, "wget", "-qO", "/dev/null", "http://127.0.0.1:9100/metrics");
  for (const role of ["screen", "judge"])
    compose("exec", "-T", "worker", "wget", "-qO", "/dev/null", `http://moderation-${role}:8080/health`);
  compose("run", "--no-deps", "--rm", "-T", "api", "node", "apps/api/dist/seed.js", "--demo");
  const ideas = await (await fetch(origin + "/v1/ideas")).json();
  assert.ok(ideas.items.length > 0);
  const preview = await fetch(origin + "/ideas/water-cleaning-nanorobots");
  assert.equal(preview.status, 200);
  assert.match(preview.headers.get("cache-control"), /s-maxage=30/);
  assert.match((await fetch(origin + "/index.html")).headers.get("cache-control"), /no-cache/);
  const disclosure = await fetch(origin + "/.well-known/security.txt");
  assert.equal(disclosure.status, 200);
  assert.match(disclosure.headers.get("content-type"), /^text\/plain/);
  assert.match(
    await disclosure.text(),
    /^Contact: mailto:security@example\.invalid\nExpires: 2027-01-01T00:00:00Z/m,
  );
  assert.equal((await fetch(origin + "/.well-known/security-policy.txt")).status, 200);
  assert.equal((await fetch(origin + "/metrics")).status, 404);
  console.info("Private ports, model stand-ins, demo reads and HTML caching passed");
}

const browser = await chromium.launch();
try {
  await rejectUnsafeInputs();
  compose("up", "-d", "--wait", "postgres");
  await release(project, compose, previous);
  const loadFirst = await openTab(browser);
  const loadAcrossBoth = await openTab(browser);
  await release(project, compose, candidate);
  await verifyChunks();
  await loadFirst(first);
  await verifyStack();
  await missingChunk(browser);
  const loadSecond = await openTab(browser);
  docker(
    "build",
    "-q",
    "-f",
    "deploy/Dockerfile.failure",
    "--build-arg",
    `BASE=${previous}`,
    "-t",
    broken,
    "deploy",
  );
  await assert.rejects(release(project, compose, broken), /Missing application root/);
  await verifyChunks();
  assert.equal(query("select to_regclass('public.ci_release_marker') is not null"), "t");
  for (const service of ["worker", "api"]) {
    assert.equal(
      compose("exec", "-T", service, "printenv", "APP_COMMIT"),
      docker("run", "--rm", candidate, "printenv", "APP_COMMIT"),
    );
  }
  await loadSecond(second);
  await loadAcrossBoth(first);
  console.info("Both processes restored with the newer migration still applied");
} finally {
  await browser.close();
  compose("down", "-v", "--remove-orphans");
}
