import assert from "node:assert/strict";
import console from "node:console";
import { existsSync, mkdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { assess, initialState, metrics, recordScan, requireRelease, review } from "./policy.mjs";
import { collect, target } from "./scan.mjs";

function replace(path, text, mode) {
  const temp = path + "." + process.pid + ".tmp";
  writeFileSync(temp, text, { mode, flush: true });
  renameSync(temp, path);
}

const read = (path) => JSON.parse(readFileSync(path, "utf8"));

export function gate(directory, subject, now = Date.now()) {
  const file = join(directory, "ledger.json");
  assert.ok(!existsSync(file + ".lock"), "Dependency update in progress");
  requireRelease(read(file), subject, now);
}

// The operator owns this private directory. Never regenerate history after loss.
export async function update(
  command,
  value,
  { directory, inputs, now = Date.now, scan = collect, identify = target },
) {
  const file = join(directory, "ledger.json");
  const output = join(inputs, "dependencies.prom");
  const save = (state) => replace(file, JSON.stringify(state, null, 2) + "\n", 0o600);
  mkdirSync(file + ".lock");
  let state;
  try {
    if (command === "init") {
      writeFileSync(file, JSON.stringify(initialState()), { flag: "wx", mode: 0o600 });
      return;
    }
    state = read(file);
    assess(state, now());
    if (command === "scan") {
      // Invalidate yesterday's receipt even if the scanner crashes mid-run.
      state.scan = { ok: false, at: now(), seen: [], failures: ["interrupted"] };
      save(state);
      const subject = identify(value);
      const { findings, failures } = await scan(subject.imageId);
      recordScan(state, subject, findings, now(), failures.length === 0);
      state.scan.failures = failures;
      replace(output, metrics(state, now()), 0o644);
      save(state);
      assert.equal(failures.length, 0, "Incomplete dependency scan: " + failures.join(", "));
    } else if (command === "review") {
      review(state, read(value), now());
      save(state);
      replace(output, metrics(state, now()), 0o644);
    } else if (command === "rollout") {
      const { image, receipt } = read(value);
      assert.ok(typeof receipt === "string" && receipt.trim(), "Deployment receipt required");
      const subject = identify(image);
      requireRelease(state, subject, now());
      for (const row of state.cases) {
        if (!row.open) row.repairs.at(-1).rollout ??= { ...subject, at: now(), receipt };
      }
      save(state);
    } else throw new Error("Unknown dependency command");
    return assess(state, now());
  } catch (error) {
    if (command === "scan") {
      let failed = "ipx_dependency_scan_ok 0\n";
      if (state?.scan?.ok === false) {
        try {
          failed = metrics(state, now());
        } catch {
          /* Corrupt ledger. Preserve the failure signal. */
        }
      }
      replace(output, failed, 0o644);
    }
    throw error;
  } finally {
    rmdirSync(file + ".lock");
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [command, value] = process.argv.slice(2);
  const { Q76_STATE_DIR: directory, METRICS_INPUT_DIR: inputs, DEPENDENCY_IMAGE: image } = process.env;
  try {
    if (command === "gate") gate(directory, target(value ?? image));
    else {
      const result = await update(command, value ?? image, { directory, inputs });
      if (result) {
        console.info(
          "Dependency cases",
          result.open.length,
          "due",
          result.due.length,
          "urgent",
          result.urgent.length,
        );
        if (!result.fresh || result.blocked.length) process.exitCode = 1;
      }
    }
  } catch {
    console.error("Dependency policy check failed. Inspect private scan state and operator inputs.");
    process.exitCode = 1;
  }
}
