import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { assess, initialState, metrics, recordScan, requireRelease, review } from "./policy.mjs";
import { gate, update } from "./run.mjs";
import { actionPins, imageFindings, intelligence, npmFindings } from "./scan.mjs";

const now = Date.parse("2027-01-02T00:00:00Z");
const day = 86400000;
const target = {
  revision: "a".repeat(40),
  digest: "sha256:" + "b".repeat(64),
  imageId: "sha256:" + "c".repeat(64),
};
const sample = {
  id: "GHSA-test-case-0001",
  component: "fixture",
  notice: now - day,
  severity: "low",
  patch: true,
  exposure: "build",
};
function observed(change = {}) {
  const state = initialState();
  recordScan(state, target, [{ ...sample, ...change }], now, true);
  return state;
}

test("all historical deadlines and regressions are checked before release", () => {
  const state = initialState();
  assert.equal(state.cases.length, 10);
  assert.deepEqual(
    state.cases.map((item) => new Date(item.due).toISOString().slice(0, 19)),
    [
      "2027-03-12T13:22:23",
      "2027-02-28T19:39:25",
      "2027-01-13T15:09:34",
      "2026-12-13T18:12:18",
      "2027-03-07T18:05:52",
      "2027-03-08T18:11:53",
      "2027-01-16T17:27:26",
      "2027-01-24T00:36:06",
      "2027-01-24T00:36:06",
      "2027-01-24T21:54:00",
    ],
  );
  assert.throws(() => requireRelease(state, target, now), /Missing/);
  recordScan(state, target, [], now, true);
  requireRelease(state, target, now);
  const partial = globalThis.structuredClone(state);
  delete partial.scan.failures;
  assert.throws(() => requireRelease(partial, target, now), /Missing/);
  const corrupt = globalThis.structuredClone(state);
  corrupt.cases[3].priority = "low";
  corrupt.cases[3].due = corrupt.cases[3].notice + 90 * day;
  assert.throws(() => requireRelease(corrupt, target, now));
  for (const field of ["revision", "digest", "imageId"]) {
    assert.throws(
      () => requireRelease(state, { ...target, [field]: target[field].replace(/.$/, "d") }, now),
      /Wrong/,
    );
  }
  for (const old of state.cases) {
    const copy = globalThis.structuredClone(state);
    recordScan(copy, target, [{ ...old, notice: now, patch: true }], now + 1, true);
    assert.throws(() => requireRelease(copy, target, now + 1), /Unresolved/);
    const row = copy.cases.find((x) => x.id === old.id && x.component === old.component);
    assert.equal(row.due, old.due);
    assert.equal(row.repairs.length, 1);
  }
  state.cases.pop();
  assert.throws(() => requireRelease(state, target, now), /Incomplete/);
});

for (const [severity, days] of Object.entries({ critical: 3, high: 7, moderate: 30, low: 90 })) {
  test(severity + " uses later of notice and first affected use and blocks at the exact deadline", () => {
    for (const firstUse of [now - 2 * day, now]) {
      const state = observed({ severity });
      review(state, { ...sample, firstUse }, now);
      const due = Math.max(firstUse, sample.notice) + days * day;
      const row = state.cases.at(-1);
      assert.equal(row.due, due);
      recordScan(state, target, [{ ...sample, severity }], due - 1, true);
      assert.equal(assess(state, due - 1).due.length, 0);
      assert.equal(assess(state, due).due.length, 1);
      assert.equal(assess(state, due + 1).due.length, 1);
      assert.throws(() => requireRelease(state, target, due), /Unresolved/);
      if (days > 7) requireRelease(state, target, due - 1);
      else assert.throws(() => requireRelease(state, target, due - 1), /Unresolved/);
    }
  });
}

test("repeats and severity changes only shorten clocks, including before triage", () => {
  const state = observed();
  const length = state.cases.length;
  assert.throws(() => requireRelease(state, target, now), /Unresolved/);
  recordScan(state, target, [{ ...sample, severity: "high" }], now + 1, true);
  recordScan(state, target, [{ ...sample, version: "2", notice: now + 2 }], now + 2, true);
  review(state, { ...sample, firstUse: now - day }, now + 2);
  assert.equal(state.cases.length, length);
  assert.equal(state.cases.at(-1).due, now + 6 * day);
  review(state, { ...sample, firstUse: now, notice: now }, now + 2);
  assert.equal(state.cases.at(-1).due, now + 6 * day);
  recordScan(state, target, [{ ...sample, exploited: true }], now + 3, true);
  assert.equal(state.cases.at(-1).due, now + 2 * day);
});

test("no patch, containment or disappearance can substitute for a verified repair", () => {
  const state = observed({ patch: false });
  review(state, { ...sample, firstUse: now, mitigation: "isolated in drill" }, now);
  assert.match(metrics(state, now), /ipx_dependency_no_patch 1/);
  const proof = { ...sample, repair: { revision: target.revision, tests: "regression suite 123" } };
  assert.throws(() => review(state, proof, now), /later clean/);
  assert.throws(() => requireRelease(state, target, now), /Unresolved/);
  recordScan(state, target, [], now + 1, false);
  assert.throws(() => review(state, proof, now + 2), /later clean/);
  recordScan(state, target, [], now + 2, true);
  assert.throws(() => requireRelease(state, target, now + 2), /Unresolved/);
  assert.throws(() =>
    review(state, { ...proof, repair: { ...proof.repair, revision: "d".repeat(40) } }, now + 3),
  );
  review(state, proof, now + 3);
  assert.equal(state.cases.at(-1).repairs[0].rollout, null);
  requireRelease(state, target, now + 3);
  recordScan(state, target, [sample], now + 4, true);
  assert.equal(assess(state, now + 4).open.length, 1);
});

test("low-rated active exploitation immediately signals Q32 even after mitigation", () => {
  const state = observed();
  review(
    state,
    { ...sample, firstUse: now, exploited: true, mitigation: "disabled affected path in fixture" },
    now,
  );
  assert.equal(state.cases.at(-1).due, now + 3 * day);
  assert.match(metrics(state, now), /ipx_dependency_urgent 1/);
  recordScan(state, target, [sample], now + 1, true);
  assert.equal(assess(state, now + 1).urgent.length, 1);
  assert.throws(() => requireRelease(state, target, now + 1), /Unresolved/);
});

test("a missed, future, stale, interrupted or partial scan cannot reuse the last success", async (t) => {
  const directory = mkdtempSync(join(tmpdir(), "ipx-policy-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const env = {
    directory,
    inputs: directory,
    now: () => now,
    identify: () => target,
    scan: async () => ({ findings: [], failures: [] }),
  };
  const scrape = () => readFileSync(join(directory, "dependencies.prom"), "utf8");
  assert.throws(() => gate(directory, target, now));
  await update("init", null, env);
  await assert.rejects(update("init", null, env));
  await update("scan", null, env);
  gate(directory, target, now + day - 1);
  assert.throws(() => gate(directory, target, now - 1));
  assert.throws(() => gate(directory, target, now + day));
  const receipt = join(directory, "rollout.json");
  writeFileSync(receipt, JSON.stringify({ image: "fixture" }));
  await assert.rejects(update("rollout", receipt, env), /receipt required/);
  writeFileSync(receipt, JSON.stringify({ image: "fixture", receipt: "synthetic smoke 12" }));
  await update("rollout", receipt, env);
  assert.equal(
    JSON.parse(readFileSync(join(directory, "ledger.json"))).cases[0].repairs[0].rollout.digest,
    target.digest,
  );
  await assert.rejects(
    update("scan", null, {
      ...env,
      scan: async () => {
        throw new Error("offline");
      },
    }),
  );
  assert.match(scrape(), /ipx_dependency_scan_ok 0/);
  assert.throws(() => gate(directory, target, now));
  await assert.rejects(
    update("scan", null, {
      ...env,
      scan: async () => ({ findings: [{ ...sample, exploited: true }], failures: ["actions"] }),
    }),
  );
  assert.match(scrape(), /ipx_dependency_urgent 1/);
  assert.match(scrape(), /ipx_dependency_scan_ok 0/);
  const input = join(directory, "review.json");
  writeFileSync(input, JSON.stringify({ ...sample, mitigation: "isolated", firstUse: now }));
  await update("review", input, env);
  assert.throws(() => gate(directory, target, now));
});

test("known exploitation overrides low rating and survives unrelated intelligence failure", async () => {
  const cve = "CVE-2026-1234";
  const catalog = { count: 1, vulnerabilities: [{ cveID: cve }] };
  const input = [{ ...sample }, { ...sample, component: "other" }];
  let requests = 0;
  await intelligence(input, async () =>
    ++requests === 1 ? catalog : { ghsa_id: sample.id, cve_id: cve, published_at: sample.notice },
  );
  assert.equal(requests, 2);
  const state = initialState();
  recordScan(state, target, input, now, true);
  assert.equal(assess(state, now).urgent.length, 2);
  const known = { ...sample, cve };
  await assert.rejects(
    intelligence([{ ...sample }, known], async (url) => {
      if (url.includes("cisa.gov")) return catalog;
      throw new Error("offline");
    }),
  );
  assert.equal(known.exploited, true);
});

test("reject malformed or failed scanner reports and unpinned Actions", () => {
  const report = {
    auditReportVersion: 2,
    metadata: { dependencies: { total: 1 }, vulnerabilities: { total: 1 } },
    vulnerabilities: {
      fixture: {
        via: [{ url: "https://github.com/advisories/" + sample.id, severity: "low" }],
        nodes: ["node_modules/fixture"],
        fixAvailable: false,
      },
    },
  };
  const lock = { packages: { "node_modules/fixture": { dev: true } } };
  assert.equal(npmFindings(report, 1, lock)[0].patch, false);
  assert.throws(() => npmFindings(report, 0, lock));
  assert.throws(() => npmFindings({ ...report, error: {} }, 1, lock));
  assert.throws(() => actionPins(["- uses: actions/checkout@latest"]));
  assert.equal(actionPins(["- uses: actions/checkout@" + target.revision + " # v4.3.1"]).size, 1);
  const image = {
    SchemaVersion: 2,
    Metadata: { ImageID: target.imageId },
    CreatedAt: now,
    Results: [
      { Class: "os-pkgs" },
      {
        Type: "node-pkg",
        Vulnerabilities: [{ VulnerabilityID: "CVE-1", PkgName: "fixture", Severity: "MEDIUM" }],
      },
    ],
  };
  assert.equal(imageFindings(image, target.imageId, now)[0].severity, "moderate");
  assert.throws(() => imageFindings(image, target.imageId, now + day));
  assert.throws(() => imageFindings(image, target.digest, now));
  assert.throws(() => imageFindings({ ...image, Results: [] }, target.imageId, now));
});
