import assert from "node:assert/strict";
import { backlog } from "./backlog.mjs";

const day = 86_400_000;
const windows = { critical: 3, high: 7, moderate: 30, low: 90 };
const key = ({ id, component }) => JSON.stringify([id, component]);
const earlier = (a, b) => (a == null ? b : b == null ? a : Math.min(a, b));

export function instant(value, now) {
  const time = typeof value === "string" && value.endsWith("Z") ? Date.parse(value) : value;
  assert.ok(Number.isSafeInteger(time) && time > 0 && time <= now, "Invalid or future timestamp");
  return time;
}

function clock(row) {
  const { firstUse, notice, priority } = row;
  assert.ok(Object.hasOwn(windows, priority));
  return Math.max(firstUse ?? notice, notice) + windows[priority] * day;
}

// One case per advisory and component. Neither version nor scanner path is part of the key.
function observe(state, finding, now) {
  const { id, component, severity, exposure, patch, exploited = false } = finding;
  assert.ok([id, component, exposure].every((value) => typeof value === "string" && value.trim()));
  assert.ok(Object.hasOwn(windows, severity));
  assert.equal(typeof patch, "boolean");
  const notice = instant(finding.notice ?? now, now);
  let row = state.cases.find((item) => key(item) === key(finding));
  if (!row) {
    row = {
      id,
      component,
      owner: "project-owner",
      exposure,
      firstUse: null,
      notice,
      firstSeen: now,
      repairs: [],
      mitigation: null,
    };
    state.cases.push(row);
  }
  row.notice = Math.min(row.notice, notice);
  // Several installed copies may report different fix availability in a single scan.
  row.patch = row.lastSeen === now ? row.patch && patch : patch;
  row.lastSeen = now;
  row.exploited = Boolean(exploited || (row.open && row.exploited));
  row.severity = severity;
  const priority = row.exploited ? "critical" : severity;
  if (!row.priority || windows[priority] < windows[row.priority]) row.priority = priority;
  row.open = true;
  // Until triage establishes first affected use we show a provisional clock and block release.
  row.due = row.firstUse === null ? clock(row) : Math.min(row.due, clock(row));
  return row;
}

export function initialState() {
  const state = { cases: [], scan: null };
  for (const entry of backlog) {
    const firstUse = Date.parse(entry.firstUse);
    const at = Math.max(firstUse, Date.parse(entry.notice));
    const row = observe(state, { ...entry, patch: true }, at);
    row.firstUse = firstUse;
    row.due = clock(row);
    row.open = false;
    row.repairs.push({ revision: entry.revision, tests: "DEP-01 items 1–2 and DEP-R4", rollout: null });
  }
  return state;
}

export function assess(state, now) {
  assert.ok(Array.isArray(state.cases));
  const keys = new Set(state.cases.map(key));
  assert.ok(
    keys.size === state.cases.length && backlog.every((entry) => keys.has(key(entry))),
    "Incomplete dependency register",
  );
  for (const row of state.cases) {
    instant(row.notice, now);
    instant(row.lastSeen, now);
    instant(row.firstSeen, row.lastSeen);
    if (row.firstUse !== null) instant(row.firstUse, row.firstSeen);
    assert.ok(
      row.owner &&
        row.exposure &&
        typeof row.open === "boolean" &&
        typeof row.patch === "boolean" &&
        typeof row.exploited === "boolean" &&
        Object.hasOwn(windows, row.severity) &&
        windows[row.priority] <= windows[row.severity] &&
        (!row.exploited || row.priority === "critical") &&
        Number.isSafeInteger(row.due) &&
        row.due === clock(row),
    );
    if (!row.open) {
      const fix = row.repairs.at(-1);
      assert.ok(fix?.tests && /^[a-f0-9]{40}$/.test(fix.revision), "Missing repair evidence");
    }
  }
  const scan = state.scan;
  const open = state.cases.filter((row) => row.open);
  const openKeys = new Set(open.map(key));
  const fresh =
    scan?.ok === true &&
    Array.isArray(scan.failures) &&
    scan.failures.length === 0 &&
    Array.isArray(scan.seen) &&
    scan.seen.every((id) => openKeys.has(id)) &&
    Number.isSafeInteger(scan.at) &&
    scan.at <= now &&
    now - scan.at < day;
  const due = open.filter((row) => now >= row.due);
  const urgent = open.filter((row) => row.priority === "critical");
  const blocked = open.filter(
    (row) =>
      !row.patch ||
      row.firstUse === null ||
      windows[row.priority] <= 7 ||
      row.exploited ||
      now >= row.due ||
      !scan?.seen?.includes(key(row)) ||
      backlog.some((item) => key(item) === key(row)),
  );
  return { fresh, open, due, urgent, blocked };
}

export function recordScan(state, subject, findings, now, ok) {
  if (state.scan) instant(state.scan.at, now);
  const seen = new Set();
  for (const finding of findings) {
    const row = observe(state, finding, now);
    seen.add(key(row));
  }
  state.scan = { ...subject, at: now, ok, failures: [], seen: [...seen] };
}

// An operator can report exploitation between scans. Containment and acknowledgement cannot close a case.
export function review(state, input, now) {
  const status = assess(state, now);
  let row = state.cases.find((item) => key(item) === key(input));
  if (input.exploited === true) {
    row = observe(
      state,
      {
        ...input,
        patch: row?.patch ?? false,
        severity: row?.severity ?? "critical",
        exposure: row?.exposure ?? input.exposure,
      },
      now,
    );
  }
  assert.ok(row, "Unknown dependency finding");
  if (input.notice) row.notice = Math.min(row.notice, instant(input.notice, now));
  const wasProvisional = row.firstUse === null;
  if (input.firstUse) {
    row.firstUse = earlier(row.firstUse, instant(input.firstUse, row.firstSeen));
  }
  if (input.exposure) row.exposure = input.exposure;
  if (input.mitigation) row.mitigation = { at: now, evidence: input.mitigation };
  row.due = wasProvisional ? clock(row) : Math.min(row.due, clock(row));
  if (input.repair) {
    const { revision, tests } = input.repair;
    assert.ok(
      row.open &&
        row.firstUse !== null &&
        status.fresh &&
        state.scan.at > row.lastSeen &&
        !state.scan.seen.includes(key(row)) &&
        revision === state.scan.revision &&
        typeof tests === "string" &&
        tests.trim(),
      "Require a later clean scan and matching test evidence",
    );
    row.repairs.push({ revision, tests, at: now, rollout: null });
    row.open = false;
  }
}

export function requireRelease(state, subject, now) {
  const status = assess(state, now);
  assert.ok(status.fresh, "Missing, failed or stale dependency scan");
  assert.match(subject.revision, /^[a-f0-9]{40}$/);
  assert.match(subject.digest, /^sha256:[a-f0-9]{64}$/);
  assert.match(subject.imageId, /^sha256:[a-f0-9]{64}$/);
  assert.ok(
    state.scan.digest === subject.digest &&
      state.scan.revision === subject.revision &&
      state.scan.imageId === subject.imageId,
    "Wrong dependency scan target",
  );
  assert.equal(status.blocked.length, 0, "Unresolved dependency gate");
}

export function metrics(state, now) {
  const { fresh, open, urgent } = assess(state, now);
  const next = open.length ? Math.min(...open.map((row) => row.due)) : 0;
  return [
    "ipx_dependency_scan_ok " + Number(fresh),
    "ipx_dependency_scan_timestamp_seconds " + (state.scan?.at ?? 0) / 1000,
    "ipx_dependency_open " + open.length,
    "ipx_dependency_next_due_timestamp_seconds " + next / 1000,
    "ipx_dependency_no_patch " + open.filter((row) => !row.patch).length,
    "ipx_dependency_urgent " + urgent.length,
    "",
  ].join("\n");
}
