import assert from "node:assert/strict";
import console from "node:console";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { fileURLToPath, pathToFileURL, URL } from "node:url";

// Only Vite's hashed output and the reviewed public files belong in a release.
export function checkPath(path) {
  assert.match(
    path,
    /^(?:index\.html|favicon\.svg|preview\.png|sign-in-providers\.svg|assets\/[\w.-]+-[\w-]{8}\.(?:js|css|woff2))$/,
    "Unexpected frontend file: " + path,
  );
}

const sources = [];
visit(fileURLToPath(new URL("./src", import.meta.url)), (_, bytes) => {
  const text = bytes.toString().replaceAll("\r\n", "\n");
  if (text.trim()) sources.push(text);
});

export function checkContent(bytes) {
  const text = bytes.toString().replaceAll("\r\n", "\n");
  const debug =
    /sourceMappingURL\s*=|sourceURL\s*=|"sourcesContent"\s*:|"mappings"\s*:|"sections"\s*:\s*\[\s*\{\s*"offset"/i;
  if (debug.test(text)) throw new Error("Frontend source map or debug reference");
  if (sources.some((source) => text.includes(source))) throw new Error("Original frontend source");
}

function visit(root, callback, prefix = "") {
  for (const entry of readdirSync(join(root, prefix), { withFileTypes: true })) {
    const path = prefix + entry.name;
    if (entry.isDirectory()) visit(root, callback, path + "/");
    else {
      assert.ok(entry.isFile(), "Unexpected frontend link: " + path);
      callback(path, readFileSync(join(root, path)));
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const files = new Set();
  visit(fileURLToPath(new URL("./dist", import.meta.url)), (path, bytes) => {
    checkPath(path);
    checkContent(bytes);
    files.add(path);
  });
  assert.ok(files.has("index.html") && [...files].some((path) => path.endsWith(".js")));
  console.info("Checked frontend distribution", files.size, "files");
}
