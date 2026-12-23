import { defineConfig } from "tsup";

// Bundles the server and the operator commands into dist/. Workspace packages (@ideaproxima/*) are TypeScript
// source and are inlined; third-party dependencies stay external (PGlite in particular loads its WASM files from
// node_modules). Migrations are read at runtime from ../drizzle relative to dist/.
export default defineConfig({
  entry: {
    main: "src/main.ts",
    worker: "src/worker.ts",
    jobs: "scripts/jobs.ts",
    migrate: "scripts/migrate.ts",
    seed: "scripts/seed.ts",
    "set-role": "scripts/set-role.ts",
    "erase-account": "scripts/erase-account.ts",
    "erasure-journal": "scripts/erasure-journal.ts",
    "rebuild-search": "scripts/rebuild-search.ts",
    "rebuild-metrics": "scripts/rebuild-metrics.ts",
  },
  format: ["esm"],
  target: "node22",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  noExternal: [/^@ideaproxima\//],
  external: ["tinyld"], // Runtime dependency of the shared content-language detector.
});
