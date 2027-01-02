import assert from "node:assert/strict";
import console from "node:console";
import { randomBytes } from "node:crypto";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";
import { docker } from "../release.mjs";
import { verifyAssessment } from "./verify-assessment.mjs";

const image = process.argv[2];
assert.ok(image, "Pass the locally built candidate image");
const directory = mkdtempSync(join(tmpdir(), "ipx-origin-monitoring-"));
const project = `ipx-origin-metrics-${process.pid}`;
const password = randomBytes(24).toString("hex");
const port = process.env.APP_PORT ?? "33434";
const origin = `http://127.0.0.1:${port}`;
Object.assign(process.env, {
  APP_PORT: port,
  COMPOSE_DISABLE_ENV_FILE: "1",
  MODEL_DIR: "/unused",
  ERASURE_JOURNAL_KEY: randomBytes(32).toString("base64"),
  ERASURE_JOURNAL_DIR: "/unused/journal",
  ERASURE_RECEIPT_DIR: "/unused/receipts",
  RELEASE_IMAGE: image,
  PUBLIC_BASE_URL: origin,
  POSTGRES_PASSWORD: password,
  DATABASE_URL: `postgres://postgres:${password}@postgres/postgres`,
  SECRETS_KEY: randomBytes(32).toString("base64"),
  CHALLENGE_SECRET: randomBytes(32).toString("hex"),
  RATE_LIMIT_KEY_SECRET: randomBytes(32).toString("hex"),
  SMTP_URL: "smtp://mail.invalid",
  MAIL_FROM: "test@example.invalid",
  METRICS_PG_URI: "postgres:5432/postgres?sslmode=disable",
  METRICS_PG_USER: "metrics",
  METRICS_PG_PASSWORD_FILE: join(directory, "password"),
  METRICS_INPUT_DIR: directory,
  ALERT_WEBHOOK_FILE: join(directory, "webhook"),
});
delete process.env.SENTRY_DSN;
delete process.env.CACHE_PURGE_URL;
delete process.env.CACHE_PURGE_TOKEN;
const compose = (...args) =>
  docker(
    "compose",
    "-p",
    project,
    "-f",
    "deploy/compose.production.yml",
    "-f",
    "deploy/compose.ci.yml",
    "-f",
    "deploy/compose.observability.yml",
    ...args,
  );
const query = (expression) => {
  const url = `http://localhost:9090/api/v1/query?query=${encodeURIComponent(expression)}`;
  const result = JSON.parse(compose("exec", "-T", "prometheus", "wget", "-qO-", url));
  return result.data.result.map(({ value }) => Number(value[1]));
};
try {
  const now = Math.floor(Date.now() / 1000);
  chmodSync(directory, 0o755);
  writeFileSync(process.env.METRICS_PG_PASSWORD_FILE, password);
  writeFileSync(process.env.ALERT_WEBHOOK_FILE, "http://blackbox:9115/test-only\n");
  writeFileSync(
    join(directory, "fixture.prom"),
    [
      "ipx_database_disk_used_ratio 0.25",
      "ipx_database_replication_lag_seconds 0",
      `ipx_domain_expiry_timestamp_seconds ${now + 30 * 86400}`,
      `ipx_operational_inputs_updated_timestamp_seconds ${now}`,
      `ipx_last_verified_backup_timestamp_seconds ${now}`,
      'ipx_browser_release{role="current",release="fixture"} 1',
      "",
    ].join("\n"),
  );
  compose("up", "-d", "--wait", "postgres");
  compose(
    "exec",
    "-T",
    "postgres",
    "psql",
    "-X",
    "-v",
    "ON_ERROR_STOP=1",
    "-U",
    "postgres",
    "-c",
    `create role metrics login password '${password}'; grant pg_monitor to metrics;`,
  );
  compose("run", "--rm", "-T", "api", "node", "apps/api/dist/migrate.js");
  compose(
    "up",
    "-d",
    "--wait",
    "api",
    "worker",
    "moderation-screen",
    "moderation-judge",
    "caddy",
    "prometheus",
    "blackbox",
    "alertmanager",
    "postgres-exporter",
    "operational-inputs",
  );
  for (const service of [
    "api",
    "worker",
    "moderation-screen",
    "moderation-judge",
    "prometheus",
    "blackbox",
    "alertmanager",
    "postgres-exporter",
    "operational-inputs",
  ]) {
    const id = compose("ps", "-q", service);
    const bindings = JSON.parse(docker("inspect", "--format", "{{json .HostConfig.PortBindings}}", id));
    assert.equal(Object.keys(bindings ?? {}).length, 0, service);
  }
  assert.equal((await globalThis.fetch(`${origin}/metrics`)).status, 404);
  const checks = [
    ['count(up{job=~"api|worker|inference|postgres|operational-inputs|readiness"} == 1)', (v) => v === 7],
    ['probe_success{job="readiness"}', (v) => v === 1],
    ['pg_up{job="postgres"}', (v) => v === 1],
    ["ipx:database_connection_ratio", (v) => v > 0 && v < 1],
    ['moderation_oldest_critical_seconds{job="worker"}', (v) => v === 0],
    ["ipx_database_disk_used_ratio", (v) => v === 0.25],
  ];
  const deadline = Date.now() + 90_000;
  for (;;) {
    const results = checks.map(([expression, matches]) => ({
      expression,
      matches,
      values: query(expression),
    }));
    if (results.every(({ matches, values }) => values.length === 1 && matches(values[0]))) {
      console.info(JSON.stringify(results.map(({ expression, values }) => ({ expression, values }))));
      break;
    }
    assert.ok(Date.now() < deadline, JSON.stringify(results));
    await delay(3000);
  }

  // Only the disposable PostgreSQL fixture is modified. Keep the worker stopped
  // through both evaluations so recovery cannot hide a worker-only rule.
  const fixture = (sql) =>
    compose("exec", "-T", "postgres", "psql", "-X", "-v", "ON_ERROR_STOP=1", "-U", "postgres", "-c", sql);
  await verifyAssessment(compose, "prometheus", 1, (age) => age === 0);
  compose("stop", "worker");
  fixture(`insert into jobs (id, queue, kind, run_at)
    values (gen_random_uuid(), 'moderation', 'assessment.fixture', now() - interval '61 seconds')`);
  await verifyAssessment(compose, "prometheus", 0, (age) => age >= 61, "AssessmentQueueLate");
  fixture("update jobs set state = 'done', finished_at = now() where jobs.kind = 'assessment.fixture'");
  await verifyAssessment(compose, "prometheus", 0, (age) => age === 0);
} finally {
  try {
    compose("down", "-v", "--remove-orphans");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
