// Writes the current API reference, OpenAPI and changelog. Never update historical snapshots here.
// Run after changing any request/response schema or the endpoint catalogue: `npm run docs:api`.
// A test fails while they are stale.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { API_DOCS_PATHS, renderApiDocs } from "./docs/api-reference";
import { renderChangelog } from "./docs/api-changelog";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const { doc, openapi, markdown } = renderApiDocs();
const changelog = renderChangelog(doc);
mkdirSync(dirname(join(root, API_DOCS_PATHS.openapi)), { recursive: true });
writeFileSync(join(root, API_DOCS_PATHS.openapi), openapi);
writeFileSync(join(root, API_DOCS_PATHS.markdown), markdown);
writeFileSync(join(root, API_DOCS_PATHS.changelog), changelog);
console.info("Wrote " + Object.values(API_DOCS_PATHS).join(", "));
