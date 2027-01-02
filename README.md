# Ideaproxima

A persistent, open repository of humanity's possible futures: a knowledge system where ideas are proposed,
developed, examined, tested, implemented and learned from, and where scientists, engineers and funders can find
ideas _and what they are connected to_.

- **Facts are never rewritten.** Revisions, ratings, evidence and stage changes are append-only, enforced by the
  database.
- **Popularity is not quality.** Attention and multi-dimensional evaluations are separate signals, never combined
  into one score.
- **Knowledge, not posts.** Ideas are made of shared claims, evidence with stated limitations, arguments, typed
  relations to other ideas, and recorded real-world initiatives and outcomes.

The product concept is in [concept.txt](concept.txt).

## Quick start

`http://localhost:3000` is the application: the web interface, with the API under `/v1` on the same origin.

**For development** (Node.js ≥ 22.19 and npm). The API runs [PGlite](https://pglite.dev),
PostgreSQL compiled to WASM, in-process. Jobs run inline by default.

```bash
npm ci
npm run db:seed:demo   # migrations + base topics + an illustrative, clearly-labelled demo dataset
npm run dev            # → http://localhost:3000, with hot reload for the web app and the API
```

**With Docker Compose for local testing.** PostgreSQL 17 starts first. After migration, the API and dedicated worker use the same
image. Before the first start, set `SECRETS_KEY` in the local Compose `.env` file to a securely generated, base64-encoded 32-byte key. Reuse it across restarts.

```bash
docker compose --profile demo up --build   # → http://localhost:3000, with the demo dataset
docker compose up --build                  # alternative that skips demo seeding, retaining any existing data
```

Demo login: `demo-mira@demo.ideaproxima.invalid` / `demo-password-123`. Other ways to run it (production build
locally, against a real PostgreSQL) are in the [developer guide](docs/developer/developer-guide.md#ways-to-run-it).

For the production reference, see the [release guide](deploy/README.md) and [edge requirements](deploy/edge.md).

## Documentation

| Folder                                      | For                       | Contents                                                                                                                                                                                                           |
| ------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [docs/user/](docs/user/README.md)           | Users                     | The [user guide](docs/user/user-guide.md): what everything is, the rules it follows, how to read the numbers.                                                                                                      |
| [docs/developer/](docs/developer/README.md) | Developers and operators  | The [developer guide](docs/developer/developer-guide.md), the [operations guide](docs/developer/operations.md), and the [API reference](docs/developer/api-reference.md) (generated; also `GET /v1/openapi.json`). |
| [docs/agents/](docs/agents/README.md)       | AI agents and maintainers | Reading order, non-negotiable rules, decision records (_why_ things are as they are), domain and data-model reasoning, open questions, roadmap.                                                                    |
| `prompts/`                                  | AI agents                 | Task briefs for agents: the production-readiness prompts, the scoring-system sketch and the brief the web app was built from. Named, not linked, from other documents.                                             |
| [audit/](audit/README.md)                   | Developers                | The browser audit: end-to-end flows, accessibility scans, performance budgets and a screenshot set.                                                                                                                |

## Repository layout

```
packages/domain      pure domain: vocabulary, invariants, permission policy, baseline metrics (no I/O)
packages/contracts   the API contract: request/response schemas, endpoint catalogue, OpenAPI builder
packages/i18n        twelve product locales, language negotiation and catalogues with English fallback
apps/api             the API: Hono HTTP layer → domain services → Drizzle → PostgreSQL / PGlite; serves the web app
apps/web             the web app: React + TypeScript + SCSS modules, Vite, TanStack Router and Query
audit/               browser audit with Playwright: e2e flows, axe accessibility, performance budgets, screenshots
scripts/             dev runner, test runner (with contract coverage), docs generator and link checker
docs/user/           documentation for users
docs/developer/      documentation for developers and operators (generated reference, changelog and OpenAPI)
docs/agents/         documentation for AI agents: decision records, domain reasoning, open questions, roadmap
Dockerfile           the application image shared by API, worker and operator commands
deploy/              one-host production reference and isolated release rehearsal
docker-compose.yml   the whole stack in containers (or only PostgreSQL: npm run db:up)
prompts/             task briefs for agent work
```

## Commands

Use [the testing guide](docs/developer/developer-guide.md#testing) for browser setup and PostgreSQL tests.
`npm start` starts only the API. With `JOBS_MODE=worker`, also start the [dedicated worker](docs/developer/operations.md#background-jobs)
against the same PostgreSQL database. `JOBS_MODE=off` leaves processing to explicit drains.

| Command                                      | What it does                                                                     |
| -------------------------------------------- | -------------------------------------------------------------------------------- |
| `npm run dev`                                | web app (Vite, :3000) + API (:3001, proxied at /v1), both reloading on change    |
| `npm run check`                              | check types, lint, formatting, doc links, locales, tests and builds              |
| `npm run test:e2e`                           | build and audit Chromium, Firefox, WebKit and phone WebKit                       |
| `npm run audit:screenshots`                  | build, then Chromium screenshots (desktop/mobile × light/dark)                   |
| `npm test` / `npm run test:pg`               | all tests on PGlite / on PostgreSQL (with contract and endpoint-coverage checks) |
| `npm run build` / `npm start`                | build the app / start the API serving the web app on :3000                       |
| `docker compose up --build`                  | the whole stack in containers (`--profile demo` adds demo data)                  |
| `npm run db:generate` / `npm run db:migrate` | generate / apply migrations                                                      |
| `npm run db:seed` / `npm run db:seed:demo`   | migrate and seed base topics / include fictional demo data                       |
| `npm run docs:api`                           | regenerate the API reference, changelog and OpenAPI                              |
| `npm run admin:set-role -- <handle> admin`   | appoint the first admin of a new database                                        |

## Status

The [deployment guide](deploy/README.md) covers the reference stack, manual release workflow,
automatic rollback and local rehearsal. The [monitoring guide](deploy/observability/README.md)
covers dashboards, alerts and independent uptime probes. The [recovery guide](deploy/recovery/README.md)
describes encrypted backups, erasure replay and restore drills. Production rollout remains an owner decision.
The [operator runbooks](docs/developer/operations.md#runbooks) cover incident response and data expiry.
The [game-day report](docs/agents/production/game-day.md) records the local failure drills and missed growth budgets.
See the [launch review](docs/agents/production/launch-readiness.md) for current blockers and the [roadmap](docs/agents/roadmap.md) for longer-term work.
