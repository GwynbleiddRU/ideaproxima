import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { mkdtempSync, readdirSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const directory = mkdtempSync(join(tmpdir(), "ipx-preflight-"));
try {
  const kept = ["20261226T000000Z-fixture.dump", "20261226T000000Z-fixture.partial", "foreign.dump"];
  const removed = ["20260101T000000Z-fixture.dump", "20260101T000000Z-fixture.partial"];
  for (const name of [...kept, ...removed]) writeFileSync(join(directory, name), "fixture");
  for (const name of [...removed, "foreign.dump"]) {
    const old = new Date(Date.now() - 31 * 86_400_000);
    utimesSync(join(directory, name), old, old);
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    execFileSync("sh", ["deploy/preflight-retention.sh", directory.replaceAll("\\", "/")]);
    assert.deepEqual(readdirSync(directory).sort(), kept.toSorted());
  }
  console.info("Preflight retention removed expired release files and kept fresh and unrelated files.");
} finally {
  rmSync(directory, { recursive: true, force: true });
}
