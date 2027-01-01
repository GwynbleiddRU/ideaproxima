import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import console from "node:console";
import { readFileSync } from "node:fs";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { pathToFileURL, URL } from "node:url";
import { checkImage } from "./check-web-image.mjs";
import { gate } from "./dependencies/run.mjs";
import { target } from "./dependencies/scan.mjs";

// Keep command output private. In particular, never dump Compose config, database
// diagnostics or the environment of an unhealthy container to the workflow log.
export function docker(...args) {
  const result = spawnSync("docker", args, { encoding: "utf8", timeout: 900000 });
  if (result.status !== 0) throw new Error(`Docker ${args[0]} failed, exit ${result.status}`);
  return result.stdout.trim();
}

export function stack(project, overlay) {
  const flags = ["compose", "-p", project, "-f", "deploy/compose.production.yml"];
  if (overlay) flags.push("-f", overlay);
  process.env.COMPOSE_DISABLE_ENV_FILE = "1";
  return (...args) => docker(...flags, ...args);
}

const inspect = (image, format) => docker("image", "inspect", "--format", format, image);

function packageRelease(project, source, other) {
  const image = `${project}-release:${source.split(":")[1].slice(0, 16)}-${other.split(":")[1].slice(0, 16)}`;
  docker(
    "build",
    "-q",
    "-f",
    "deploy/Dockerfile.release",
    "--build-arg",
    `SOURCE=${source}`,
    "--build-arg",
    `OTHER=${other}`,
    "-t",
    image,
    "deploy",
  );
  const id = inspect(image, "{{.Id}}");
  checkImage(id);
  console.info("Packaged", image, id);
  return image;
}

// Run identical requests inside the API container and through the reader-facing edge.
export async function checkMaps(compose, origin, chunks) {
  const paths = [...chunks.map((chunk) => chunk + ".map"), "/assets/AboutPage-ZIay3dHN.js.map"];
  async function probe(base, urls) {
    for (const path of urls) {
      for (const method of ["GET", "HEAD"]) {
        const response = await globalThis.fetch(base + path, {
          method,
          redirect: "error",
          signal: globalThis.AbortSignal.timeout(5000),
        });
        if (response.status !== 404 || !response.headers.get("cache-control")?.includes("no-store")) {
          throw new Error("Expected uncached 404 for " + path);
        }
        await response.body?.cancel();
      }
    }
  }
  compose(
    "exec",
    "-T",
    "api",
    "node",
    "--input-type=module",
    "-e",
    `await (${probe})("http://127.0.0.1:3000", ${JSON.stringify(paths)})`,
  );
  await probe(origin, paths);
}

async function smoke(compose, origin, image) {
  async function get(path, status = 200) {
    const response = await globalThis.fetch(origin + path, {
      redirect: "error",
      signal: globalThis.AbortSignal.timeout(5000),
      cache: "no-store",
    });
    assert.equal(response.status, status, path);
    return response;
  }
  // Caddy can still be obtaining its certificate on first deployment.
  for (let attempt = 1; ; attempt++) {
    try {
      await get("/readyz");
      break;
    } catch (error) {
      if (attempt === 30) throw error;
      await delay(2000);
    }
  }
  await get("/livez");
  await get("/v1/health");
  assert.equal((await (await get("/v1")).json()).apiVersion, "v1");
  assert.ok(Array.isArray((await (await get("/v1/ideas")).json()).items));
  await get("/metrics", 404);
  const html = await (await get("/")).text();
  assert.ok(html.includes('<div id="root">'), "Missing application root");
  const entry = docker("run", "--rm", image, "cat", "apps/web/dist/index.html").match(
    /src="(\/assets\/[^"]+\.js)"/,
  )?.[1];
  assert.ok(entry && html.includes(entry), "Unexpected web release");
  const script = await get(entry);
  assert.ok(!script.headers.has("sourcemap") && !script.headers.has("x-sourcemap"));
  await checkMaps(compose, origin, [entry]);
  console.info("Smoke passed", entry);
}

export async function release(project, compose, candidate) {
  const origin = new URL(process.env.PUBLIC_BASE_URL).origin;
  const digest = inspect(candidate, "{{.Id}}");
  // Only the disposable rehearsal uses synthetic revisions and no operator state.
  const verifyDependencies = () => {
    if (!/^ipx-smoke-[0-9a-f]{10}$/.test(project)) gate(process.env.Q76_STATE_DIR, target(digest));
  };
  verifyDependencies();
  const source = `${project}-base:${digest.slice(7)}`;
  docker("tag", digest, source);
  console.info("Candidate", candidate, digest);
  process.env.RELEASE_IMAGE = source;
  delete process.env.ROLLBACK_MIGRATION;
  const active = compose("ps", "-aq", "api");
  const previous =
    active && docker("inspect", "--format", '{{index .Config.Labels "org.ideaproxima.source"}}', active);
  checkImage(digest);
  if (active) {
    assert.ok(previous.startsWith(project + "-base:"), "Previous build unavailable");
    const previousId = inspect(previous, "{{.Id}}");
    assert.equal(previous, project + "-base:" + previousId.slice(7), "Previous build unavailable");
    if (previousId !== digest) checkImage(previousId);
  }
  const image = packageRelease(project, source, previous || source);
  // Prepare the reverse pair before touching the database. A tab may have
  // loaded candidate HTML by the time a later smoke check fails.
  const rollback = previous && packageRelease(project, previous, source);
  const head = docker(
    "run",
    "--rm",
    source,
    "node",
    "--input-type=module",
    "-e",
    'import {readMigrationFiles} from "drizzle-orm/migrator"; const m=readMigrationFiles({migrationsFolder:"apps/api/drizzle"}).at(-1); console.log(m.folderMillis+":"+m.hash)',
  );
  assert.match(head, /^\d+:[a-f0-9]{64}$/);

  function up(...services) {
    console.info("Starting", ...services);
    compose("up", "-d", "--no-deps", "--wait", "--wait-timeout", "120", ...services);
  }
  async function roll(target) {
    process.env.RELEASE_IMAGE = target;
    up("worker");
    up("api");
    up("caddy");
    await smoke(compose, origin, target);
    compose(
      "exec",
      "-T",
      "worker",
      "node",
      "--input-type=module",
      "-e",
      readFileSync(new URL("./check-worker.mjs", import.meta.url), "utf8"),
    );
    console.info("Worker schedules passed");
  }

  process.env.RELEASE_IMAGE = image;
  verifyDependencies();
  console.info("Pre-release dump", compose("run", "--rm", "-T", "backup"));
  up("moderation-screen", "moderation-judge");
  try {
    for (const command of ["migrate", "seed"]) {
      console.info("Running", command);
      compose("run", "--rm", "-T", "--no-deps", "api", "node", `apps/api/dist/${command}.js`);
    }
    await roll(image);
  } catch (error) {
    if (!rollback) {
      // First install has no known good version. Never expose a failed install.
      compose("rm", "-s", "-f", "caddy", "api", "worker");
      throw error;
    }
    console.error("Candidate failed, restoring", previous);
    process.env.ROLLBACK_MIGRATION = head;
    await roll(rollback);
    console.info("Rollback verified", previous);
    throw error;
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [repository, tag] = process.argv.slice(2);
  assert.match(tag, /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/);
  assert.match(repository, /^[a-z0-9][a-z0-9.:_/-]+$/);
  assert.equal(new URL(process.env.PUBLIC_BASE_URL).protocol, "https:");
  const candidate = `${repository}:${tag}`;
  docker("pull", candidate);
  console.info("Registry digest", inspect(candidate, "{{index .RepoDigests 0}}"));
  await release("ideaproxima-production", stack("ideaproxima-production"), candidate);
}
