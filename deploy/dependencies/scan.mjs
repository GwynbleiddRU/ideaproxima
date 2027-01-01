import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { URL } from "node:url";
import { instant } from "./policy.mjs";

const options = { maxBuffer: 64 * 1024 * 1024, timeout: 600000, stdio: ["ignore", "pipe", "pipe"] };
const run = (command, ...args) => execFileSync(command, args, options).toString().trim();
const docker = (...args) => run("docker", ...args);
const api = "https://api.github.com/advisories";
const day = 86400000;

async function get(url) {
  const headers = {};
  if (url.startsWith(api) && process.env.Q76_GITHUB_TOKEN)
    headers.Authorization = "Bearer " + process.env.Q76_GITHUB_TOKEN;
  const res = await globalThis.fetch(url, {
    headers,
    signal: globalThis.AbortSignal.timeout(20000),
    redirect: "error",
  });
  assert.ok(
    res.ok && !res.headers.get("link")?.includes('rel="next"'),
    "Unavailable or truncated advisory feed",
  );
  return res.json();
}

export function npmFindings(report, status, lock) {
  assert.equal(report.auditReportVersion, 2);
  assert.ok(!report.error && report.metadata.dependencies.total > 0);
  const items = Object.entries(report.vulnerabilities);
  assert.equal(items.length, report.metadata.vulnerabilities.total);
  assert.equal(status, items.length ? 1 : 0);
  const findings = [];
  for (const [component, issue] of items) {
    const build = issue.nodes.every((path) => lock.packages[path].dev);
    for (const advisory of issue.via) {
      if (typeof advisory === "string") continue; // npm also lists parents affected through the same dependency.
      const id = advisory.url.match(/\/(GHSA-[\w-]+)$/)?.[1];
      assert.ok(id);
      findings.push({
        component,
        id,
        severity: advisory.severity,
        patch: Boolean(issue.fixAvailable),
        exposure: build ? "build" : "runtime",
      });
    }
  }
  assert.ok(!items.length || findings.length);
  return findings;
}

function npmScan() {
  const windows = process.platform === "win32";
  const args = [
    "audit",
    "--json",
    "--audit-level=low",
    "--include=dev",
    "--include=optional",
    "--include=peer",
  ];
  if (windows) args.unshift(join(dirname(process.execPath), "node_modules/npm/bin/npm-cli.js"));
  const result = spawnSync(windows ? process.execPath : "npm", args, options);
  const lock = JSON.parse(readFileSync("package-lock.json"));
  return npmFindings(JSON.parse(result.stdout), result.status, lock);
}

export function actionPins(workflows) {
  const pins = new Set();
  for (const text of workflows) {
    for (const line of text.split("\n")) {
      if (!/^\s*(-\s*)?uses\s*:/.test(line)) continue;
      const match = line.match(/uses:\s+([\w.-]+\/[\w.-]+)@[a-f0-9]{40}\s+# v(\d+\.\d+\.\d+)\s*$/);
      assert.ok(match, "Review unrecognised GitHub Action pin");
      pins.add(match[1] + "@" + match[2]);
    }
  }
  assert.ok(pins.size > 0);
  return pins;
}

async function actionsScan() {
  const dir = ".github/workflows";
  const workflows = readdirSync(dir)
    .filter((name) => /\.ya?ml$/.test(name))
    .map((name) => readFileSync(join(dir, name), "utf8"));
  const findings = [];
  const pins = [...actionPins(workflows)];
  const advisories = await get(
    api + "?ecosystem=actions&per_page=100&affects=" + encodeURIComponent(pins.join(",")),
  );
  assert.ok(Array.isArray(advisories));
  const components = new Set(pins.map((pin) => pin.split("@")[0].toLowerCase()));
  for (const a of advisories) {
    const affected = a.vulnerabilities.filter((v) => components.has(v.package.name.toLowerCase()));
    assert.ok(affected.length > 0);
    for (const match of affected)
      findings.push({
        component: match.package.name,
        id: a.ghsa_id,
        severity: a.severity === "medium" ? "moderate" : a.severity,
        notice: a.published_at,
        patch: Boolean(match.first_patched_version),
        cve: a.cve_id,
        exposure: "ci",
      });
  }
  return findings;
}

export function imageFindings(report, config, now) {
  assert.equal(report.SchemaVersion, 2);
  assert.equal(report.Metadata.ImageID, config);
  assert.ok(now - instant(report.CreatedAt, now) < day);
  assert.ok(
    report.Results.some((r) => r.Class === "os-pkgs") && report.Results.some((r) => r.Type === "node-pkg"),
    "Incomplete runtime scan",
  );
  return report.Results.flatMap((result) =>
    (result.Vulnerabilities ?? []).map((v) => ({
      id: v.VulnerabilityID,
      component: v.PkgName,
      exposure: "image",
      notice: v.PublishedDate,
      severity: v.Severity === "MEDIUM" ? "moderate" : v.Severity.toLowerCase(),
      patch: Boolean(v.FixedVersion),
      cve: v.VulnerabilityID,
    })),
  );
}

export function target(image) {
  const revision = run("git", "rev-parse", "HEAD");
  assert.match(revision, /^[a-f0-9]{40}$/);
  assert.equal(
    run("git", "status", "--porcelain", "--untracked-files=no"),
    "",
    "Use a clean scanner checkout",
  );
  const [info] = JSON.parse(docker("image", "inspect", image));
  assert.equal(
    info.Config.Labels["org.opencontainers.image.revision"],
    revision,
    "Scan source and image together",
  );
  const digests = new Set(info.RepoDigests?.map((ref) => ref.split("@")[1]));
  // Never pick an arbitrary registry manifest when one image has several names.
  const requested = image.split("@")[1];
  if (requested) assert.ok(digests.has(requested), "Missing requested image digest");
  else assert.ok(digests.size <= 1, "Ambiguous image digest");
  const digest = requested ?? [...digests][0] ?? info.Id;
  return { revision, digest, imageId: info.Id };
}

function imageScan(imageId) {
  const scanner = readFileSync(new URL("../scan-image.sh", import.meta.url), "utf8").match(
    /^scanner=(aquasec\/trivy@sha256:[a-f0-9]{64})$/m,
  )?.[1];
  assert.ok(scanner);
  const dir = mkdtempSync(join(tmpdir(), "ipx-q76-"));
  try {
    const archive = join(dir, "candidate.tar");
    docker("save", "-o", archive, imageId);
    const manifest = JSON.parse(run("tar", "-xOf", archive, "manifest.json"));
    assert.equal(manifest.length, 1);
    const config =
      "sha256:" +
      createHash("sha256")
        .update(execFileSync("tar", ["-xOf", archive, manifest[0].Config], options))
        .digest("hex");
    const report = JSON.parse(
      docker(
        "run",
        "--rm",
        "-v",
        dir + ":/scan:ro",
        scanner,
        "image",
        "--scanners",
        "vuln",
        "--format",
        "json",
        "--no-progress",
        "--input",
        "/scan/candidate.tar",
      ),
    );
    return imageFindings(report, config, Date.now());
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

export async function intelligence(findings, request = get) {
  const kev = await request(
    "https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json",
  );
  assert.ok(kev.count > 0 && kev.vulnerabilities.length === kev.count);
  const exploited = new Set(kev.vulnerabilities.map((v) => v.cveID));
  assert.ok([...exploited].every((id) => /^CVE-\d{4}-\d+$/.test(id)));
  // Match known CVEs before doing more lookups, even if a later request fails.
  for (const finding of findings) finding.exploited = exploited.has(finding.cve);
  const advisories = new Map();
  for (const finding of findings) {
    if (finding.cve || !finding.id.startsWith("GHSA-")) continue;
    if (!advisories.has(finding.id)) {
      const advisory = await request(api + "/" + finding.id);
      assert.equal(advisory.ghsa_id, finding.id);
      advisories.set(finding.id, advisory);
    }
    const advisory = advisories.get(finding.id);
    finding.notice = advisory.published_at;
    finding.cve = advisory.cve_id;
    finding.exploited = exploited.has(finding.cve);
  }
}

// Keep positive results from successful sources even when a different feed fails.
export async function collect(imageId) {
  const findings = [];
  const failures = [];
  for (const [name, scan] of [
    ["npm", npmScan],
    ["actions", actionsScan],
    ["image", () => imageScan(imageId)],
  ]) {
    try {
      findings.push(...(await scan()));
    } catch {
      failures.push(name);
    }
  }
  try {
    await intelligence(findings);
  } catch {
    failures.push("intelligence");
  }
  return { findings, failures };
}
