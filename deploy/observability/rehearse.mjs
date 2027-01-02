import assert from "node:assert/strict";
import console from "node:console";
import { chmodSync, mkdtempSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { docker } from "../release.mjs";
import { verifyAssessment } from "./verify-assessment.mjs";
import { assess, initialState, metrics, recordScan, review } from "../dependencies/policy.mjs";

const config = resolve("deploy");
const directory = mkdtempSync(join(tmpdir(), "ipx-observability-"));
const project = `ipx-uptime-test-${process.pid}`;
const targets = ["http://fixture:8080/", "http://fixture:8080/v1/health"];
const compose = (...args) =>
  docker(
    "compose",
    "-p",
    project,
    "-f",
    "deploy/compose.uptime.yml",
    "-f",
    "deploy/observability/uptime-test.yml",
    ...args,
  );
const fromPrometheus = (url) => compose("exec", "-T", "prometheus", "wget", "-qO-", url);

try {
  process.env.COMPOSE_DISABLE_ENV_FILE = "1";
  process.env.UPTIME_TARGET_DIR = directory;
  process.env.ALERT_WEBHOOK_FILE = join(directory, "webhook");
  writeFileSync(process.env.ALERT_WEBHOOK_FILE, "http://fixture:8080/inbox\n", { mode: 0o644 });
  chmodSync(directory, 0o755);
  writeFileSync(
    join(directory, "public.json"),
    JSON.stringify([{ targets, labels: { environment: "step34-test" } }]),
  );
  console.info(
    docker(
      "run",
      "--rm",
      "-v",
      `${config}:/deploy:ro`,
      "--entrypoint",
      "/bin/promtool",
      "prom/prometheus:v3.5.0",
      "check",
      "rules",
      "/deploy/alerts/origin.yml",
      "/deploy/alerts/external.yml",
    ),
  );
  console.info(
    docker(
      "run",
      "--rm",
      "--network",
      "none",
      "-v",
      `${config}:/deploy:ro`,
      "--entrypoint",
      "/bin/promtool",
      "prom/prometheus:v3.5.0",
      "test",
      "rules",
      "/deploy/alerts/dependencies.test.yml",
      "/deploy/alerts/assessment.test.yml",
    ),
  );
  const drill = initialState();
  const input = join(directory, "dependencies.prom");
  writeFileSync(input, metrics(drill, Date.now()));
  function setAges(first, second, worker) {
    const next = join(directory, "ages.tmp");
    writeFileSync(next, JSON.stringify({ "/api-a": first, "/api-b": second, "/worker": worker }));
    renameSync(next, join(directory, "ages.json"));
  }
  setAges(59, 60, 60);
  compose("up", "-d");
  for (const service of ["prometheus", "policy-test", "alertmanager", "blackbox", "fixture"]) {
    const id = compose("ps", "-q", service);
    const bindings = JSON.parse(docker("inspect", "--format", "{{json .HostConfig.PortBindings}}", id));
    assert.equal(Object.keys(bindings ?? {}).length, 0, service);
  }

  const deadline = Date.now() + 300_000;
  let delivery;
  while (Date.now() < deadline) {
    try {
      delivery = JSON.parse(fromPrometheus("http://fixture:8080/inbox"));
      break;
    } catch {
      await delay(3000);
    }
  }
  assert.ok(delivery, "Test inbox did not receive an alert");
  const { receivedAt, payload } = delivery;
  assert.equal(payload.receiver, "on-call");
  assert.equal(payload.status, "firing");
  assert.equal(payload.alerts.length, 1);
  const [alert] = payload.alerts;
  assert.equal(alert.labels.alertname, "PublicEndpointUnavailable");
  assert.equal(alert.labels.environment, "step34-test");
  assert.equal(alert.labels.instance, targets[1]);
  // The receiver and all alert targets in this project are private synthetic fixtures.
  const now = Date.now();
  recordScan(
    drill,
    {},
    [{ id: "drill", component: "fixture", exposure: "build", severity: "low", patch: false }],
    now,
    true,
  );
  compose(
    "exec",
    "-T",
    "fixture",
    "node",
    "--input-type=module",
    "-e",
    `
      const path = "http://localhost:8080/affected";
      if ((await fetch(path)).status !== 200) throw new Error("Missing drill path");
      await fetch(path, {method: "POST"});
      if ((await fetch(path)).status !== 503) throw new Error("Containment failed");
    `,
  );
  review(
    drill,
    {
      id: "drill",
      component: "fixture",
      exposure: "build",
      firstUse: now,
      exploited: true,
      mitigation: "Disabled affected fixture path",
    },
    now,
  );
  assert.equal(assess(drill, now).urgent.length, 1);
  writeFileSync(input, metrics(drill, now));
  async function checkOwnerPage() {
    for (let attempt = 0; attempt < 20; attempt++) {
      const { payload: page } = JSON.parse(fromPrometheus("http://fixture:8080/inbox"));
      if (page.alerts[0]?.labels.alertname === "DependencyEmergency") {
        assert.equal(page.receiver, "on-call");
        assert.equal(page.status, "firing");
        assert.equal(page.alerts[0].labels.policy, "Q32");
        console.info("Q32 owner page reached isolated inbox");
        return;
      }
      await delay(500);
    }
    throw new Error("Missing Q32 fixture page");
  }
  await checkOwnerPage();
  // Only DependencyEmergency can leave this Prometheus for the private inbox.
  await verifyAssessment(compose, "policy-test", 1, (age) => age === 60);
  setAges(0, 0, 61);
  await verifyAssessment(compose, "policy-test", 1, (age) => age === 61, "AssessmentQueueLate");
  setAges(60, 59, null);
  await verifyAssessment(compose, "policy-test", 0, (age) => age === 60);
  setAges(61, 61, null);
  await verifyAssessment(compose, "policy-test", 0, (age) => age === 61, "AssessmentQueueLate");
  setAges(89, 110.995, null);
  await verifyAssessment(compose, "policy-test", 0, (age) => age === 110.995, "AssessmentQueueLate");
  setAges(0, 0, null);
  await verifyAssessment(compose, "policy-test", 0, (age) => age === 0);
  setAges(null, null, null);
  await verifyAssessment(compose, "policy-test", 0, null, "AssessmentQueueTelemetryMissing");
  setAges(0, null, null);
  await verifyAssessment(compose, "policy-test", 0, (age) => age === 0);
  const query = encodeURIComponent('probe_success{job="public"}');
  const result = JSON.parse(fromPrometheus(`http://localhost:9090/api/v1/query?query=${query}`));
  assert.deepEqual(
    Object.fromEntries(result.data.result.map(({ metric, value }) => [metric.instance, value[1]])),
    { [targets[0]]: "1", [targets[1]]: "0" },
  );
  console.info(
    JSON.stringify({
      receivedAt,
      startsAt: alert.startsAt,
      status: payload.status,
      receiver: payload.receiver,
      labels: alert.labels,
      fingerprint: alert.fingerprint,
      webhookStatus: 204,
    }),
  );
} finally {
  try {
    compose("down", "-v", "--remove-orphans");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
