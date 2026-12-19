/* global __ENV */
import http from "k6/http";
import exec from "k6/execution";
import crypto from "k6/crypto";

const origin = __ENV.ORIGIN || "http://ipx-load-api:3000";
if (!/^http:\/\/(?:127\.0\.0\.1|localhost|ipx-load-api)(?::\d+)?$/.test(origin))
  throw new Error("Select the isolated local fixture origin.");
const root = origin + "/v1";
const count = Number(__ENV.IDEAS || 100000);
const workloads = {
  browse: { exec: "browse", vus: 3, iterations: 12, budgets: { read: 150 } },
  search: { exec: "search", vus: 4, iterations: 15, budgets: { search: 300 } },
  "signed-in": { exec: "signedIn", vus: 2, iterations: 10, budgets: { read: 150, write: 250 } },
  viral: { exec: "viral", vus: 200, iterations: 1, budgets: { write: 250 } },
};
const name = __ENV.SCENARIO || "browse";
const workload = workloads[name];
if (!workload) throw new Error("Choose browse, search, signed-in or viral.");
if (["signed-in", "viral"].includes(name) && !__ENV.LOAD_SECRET)
  throw new Error("Supply the fixture session prefix.");
const thresholds = {
  http_req_failed: ["rate<0.001"],
  iterations: [`count==${workload.vus * workload.iterations}`],
};
for (const [kind, budget] of Object.entries(workload.budgets))
  thresholds[`http_req_duration{kind:${kind}}`] = [`p(95)<=${budget}`];

export const options = {
  scenarios: {
    [name]: {
      executor: "per-vu-iterations",
      exec: workload.exec,
      vus: workload.vus,
      iterations: workload.iterations,
      maxDuration: "15m",
      gracefulStop: "1m",
    },
  },
  thresholds,
  summaryTrendStats: ["med", "p(95)", "p(99)", "max"],
  discardResponseBodies: true,
};
http.setResponseCallback(http.expectedStatuses({ min: 200, max: 299 }));

function ideaNumber() {
  return 1 + (((exec.scenario.iterationInTest + 1) * 7919) % count);
}
function params(kind, operation, actor) {
  const headers = actor
    ? {
        Authorization: "Bearer " + crypto.sha256(`${__ENV.LOAD_SECRET}-${actor}`, "hex").slice(0, 43),
        "Content-Type": "application/json",
      }
    : {};
  return { tags: { kind, name: operation }, headers, redirects: 0 };
}
export function browse() {
  const lenses = ["newest", "attention", "neglected", "emerging"];
  const lens = lenses[exec.scenario.iterationInTest % lenses.length];
  http.get(`${root}/ideas?lens=${lens}&limit=20`, params("read", lens));
  const idea = `${root}/ideas/load-${ideaNumber()}`;
  const parts = [
    "",
    "/claims",
    "/involvements",
    "/arguments",
    "/comments?limit=100",
    "/revisions",
    "/timeline?limit=25",
  ];
  http.batch(parts.map((part) => ["GET", idea + part, null, params("read", "idea" + part)]));
  http.get(root + "/topics", params("read", "topics"));
}
export function search() {
  const queries = [
    ["en", "rainwater"],
    ["ru", "дождевой"],
    ["de", "Regenwasser"],
    ["ja", "雨水"],
    ["en", "rainwater 121"],
    ["de", "Regenwasser 154"],
  ];
  const [locale, term] = queries[exec.scenario.iterationInTest % queries.length];
  http.get(
    `${root}/search?locale=${locale}&limit=20&q=${encodeURIComponent(term)}`,
    params("search", "search"),
  );
}
export function signedIn() {
  const n = ideaNumber();
  const idea = `${root}/ideas/load-${n}`;
  const actor = 200 + exec.vu.idInTest;
  http.get(idea, params("read", "viewer detail", actor));
  http.put(idea + "/stances/worth_researching", null, params("write", "stance", actor));
  const id = "00000000-0000-4000-8002-" + n.toString(16).padStart(12, "0");
  http.post(
    root + "/evaluations",
    JSON.stringify({
      target: { kind: "idea", id },
      ratings: [{ dimension: "impact", value: 4 }],
    }),
    params("write", "evaluation", actor),
  );
  http.post(
    idea + "/comments",
    JSON.stringify({ kind: "question", body: "Which storage sites would suit a pilot?" }),
    params("write", "comment", actor),
  );
}
export function viral() {
  http.put(
    root + "/ideas/load-1/stances/worth_researching",
    null,
    params("write", "viral vote", exec.vu.idInTest),
  );
}

export function handleSummary(data) {
  const metrics = Object.fromEntries(
    Object.entries(data.metrics)
      .filter(
        ([metric]) =>
          (metric.startsWith("http_req_") && /duration|failed/.test(metric)) ||
          ["http_reqs", "iterations"].includes(metric),
      )
      .map(([metric, result]) => [metric, result.values]),
  );
  return {
    stdout:
      JSON.stringify({ scenario: name, elapsedMs: data.state.testRunDurationMs, metrics }, null, 2) + "\n",
  };
}
