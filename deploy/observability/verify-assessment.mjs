import assert from "node:assert/strict";
import console from "node:console";
import { readFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";

const dashboard = JSON.parse(readFileSync("deploy/dashboards/operations.json", "utf8"));
const age = "ipx:assessment_queue_age_seconds";
assert.ok(dashboard.panels.some((panel) => panel.targets?.some((target) => target.expr === age)));

// Read the recording rule, target health and both alert states at one Prometheus instant.
export async function verifyAssessment(compose, service, workersUp, expectedAge, expectedAlert) {
  const expression = [
    age,
    'up{job="worker"}',
    'ALERTS{alertname=~"AssessmentQueue(Late|TelemetryMissing)"}',
  ].join(" or ");
  const url = "http://localhost:9090/api/v1/query?query=" + encodeURIComponent(expression);
  const deadline = Date.now() + 90_000;
  for (;;) {
    const { data } = JSON.parse(compose("exec", "-T", service, "wget", "-qO-", url));
    const ages = [];
    const workers = [];
    const alerts = [];
    for (const { metric, value } of data.result) {
      if (metric.__name__ === age) ages.push(Number(value[1]));
      if (metric.__name__ === "up") workers.push(Number(value[1]));
      if (metric.__name__ === "ALERTS") alerts.push(metric);
    }
    const observation = JSON.stringify({ service, ages, workers, alerts });
    if (
      workers.length === 1 &&
      workers[0] === workersUp &&
      (expectedAge === null ? ages.length === 0 : ages.length === 1 && expectedAge(ages[0])) &&
      (expectedAlert
        ? alerts.length === 1 &&
          alerts[0].alertname === expectedAlert &&
          alerts[0].alertstate === "firing" &&
          alerts[0].severity === "ticket"
        : alerts.length === 0)
    ) {
      console.info(observation);
      return;
    }
    assert.ok(Date.now() < deadline, "Unexpected assessment signal " + observation);
    await delay(1000);
  }
}
