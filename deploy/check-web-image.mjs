import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";
import { checkContent, checkPath } from "../apps/web/check-dist.mjs";

// Inspect docker save, never execute the candidate or unpack its paths on the host.
// Consume one layer at a time. Unknown formats and over-budget reads fail closed.
function tar(args, input) {
  return execFileSync("tar", args, {
    input,
    maxBuffer: 128 * 1024 * 1024,
    stdio: ["pipe", "pipe", "ignore"],
  });
}

function inspectLayer(bytes) {
  const gzip = bytes[0] === 0x1f && bytes[1] === 0x8b;
  const list = tar([gzip ? "-tzvf" : "-tvf", "-"], bytes)
    .toString()
    .split(/\r?\n/);
  const files = [];
  for (const line of list) {
    const name = line.match(/\s((?:\.\/)?app\/apps\/web(?:\/.*)?)$/)?.[1];
    if (!name || line.startsWith("d")) continue;
    assert.ok(line.startsWith("-"), "Unexpected frontend link");
    const path = name.replace(/^(?:\.\/)?app\/apps\/web\//, "");
    if (path === "package.json") continue;
    assert.ok(path.startsWith("dist/"), "Unexpected frontend source in image");
    checkPath(path.slice(5));
    files.push(name);
  }
  // Only allowlisted regular files are passed as literal member arguments.
  if (files.length) checkContent(tar([gzip ? "-xzOf" : "-xOf", "-", ...files], bytes));
  return files;
}

export function checkArchive(archive) {
  const read = (name) => tar(["-xOf", archive, name]);
  const manifest = JSON.parse(read("manifest.json"));
  assert.equal(manifest.length, 1, "Expected one Docker image");
  const { Layers } = manifest[0];
  const files = [];
  for (const layer of Layers) {
    assert.match(layer, /^(?:blobs\/sha256\/[a-f0-9]{64}|[a-f0-9]{64}\/layer\.tar)$/);
    files.push(...inspectLayer(read(layer)));
  }
  assert.ok(
    files.some((path) => path.endsWith("/index.html")) && files.some((path) => path.endsWith(".js")),
    "Missing frontend distribution",
  );
  console.info("Checked frontend in", Layers.length, "layers,", files.length, "file entries");
}

export function checkImage(id) {
  const dir = mkdtempSync(join(tmpdir(), "ipx-web-"));
  try {
    const archive = join(dir, "image.tar");
    execFileSync("docker", ["save", "-o", archive, id], { stdio: "ignore" });
    checkArchive(archive);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) checkArchive(process.argv[2]);
