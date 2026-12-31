import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { URL } from "node:url";
import { checkContent, checkPath } from "../apps/web/check-dist.mjs";

test("only reviewed public files and hashed scripts, styles and fonts", () => {
  for (const path of [
    "index.html",
    "assets/app-JN_92d-1.js",
    "assets/app-JN_92d-1.css",
    "assets/font-12345678.woff2",
  ])
    checkPath(path);
  for (const path of [
    "app.js.map",
    "assets/app.js.MAP.gz",
    "src/main.tsx",
    "assets/private.scss",
    "assets/debug.js",
  ])
    assert.throws(() => checkPath(path), /Unexpected frontend file/);
});

test("rejects inline, external and renamed maps and verbatim source without printing contents", () => {
  checkContent("console.log('hello')");
  for (const content of [
    "//# sourceMappingURL=app.js.map",
    "/*# sourceMappingURL = data:application/json;base64,e30= */",
    "//@ sourceURL=/src/debug.ts",
    '{"version":3,"sources":["app.ts"],"mappings":"AAAA"}',
    '{"version":3,"sections":[{"offset":{"line":0,"column":0}}]}',
  ])
    assert.throws(() => checkContent(content), /Frontend source map/);
  const source = readFileSync(new URL("../apps/web/src/main.tsx", import.meta.url));
  assert.throws(() => checkContent(source), /Original frontend source/);
});
