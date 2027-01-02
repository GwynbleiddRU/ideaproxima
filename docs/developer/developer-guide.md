# Developer guide

How to set up, understand, change and test Ideaproxima. The decisions behind the architecture, and the reasons
for them, are recorded in [`docs/agents/architecture.md`](../agents/architecture.md). This guide is the practical
companion.

## Contents

1. [Prerequisites and setup](#prerequisites-and-setup)
2. [Repository map](#repository-map)
3. [Architecture in brief](#architecture-in-brief)
4. [The web app](#the-web-app)
5. [API conventions](#api-conventions)
6. [Text and languages](#text-and-languages)
7. [Everyday commands](#everyday-commands)
8. [Common changes, step by step](#common-changes-step-by-step)
9. [Testing](#testing)
10. [Database and migrations](#database-and-migrations)
11. [Code conventions](#code-conventions)
12. [Troubleshooting](#troubleshooting)

## Prerequisites and setup

- **Node.js ≥ 22.19** (CI runs 22 and 24) and npm.
- **Docker** (optional): to run the whole stack in containers, to develop or test against a real PostgreSQL
  server, or to build the production image. Local development needs no database server: it uses
  [PGlite](https://pglite.dev), which is real Postgres compiled to WASM, running in-process.

```bash
npm ci
npm run db:seed:demo   # migrations + base topics + an illustrative demo dataset (labelled fictional)
npm run dev            # → http://localhost:3000: the web app, with the API at /v1
```

`npm run dev` (`scripts/dev.ts`) runs two processes with prefixed output: the API on :3001 (`tsx watch`,
restarts on change) and, once the API is healthy, Vite on :3000 (hot module reload), which proxies `/v1` to the
API. The browser sees one origin, exactly as in production. Ctrl+C stops both. The API itself is documented at
`/v1` (its index), `/v1/openapi.json` and in the [API reference](api-reference.md).

Demo accounts: `demo-mira@demo.ideaproxima.invalid` (or any other `demo-*` handle) with password
`demo-password-123`. Local data lives in `apps/api/.data/pglite`. Delete that directory to start fresh.

Copy `apps/api/.env.example` to `apps/api/.env` to override configuration. The server and every script read it
when it exists (`src/load-env.ts`); variables already set in your shell take precedence. All variables are
documented in [operations.md](operations.md#configuration).

### Ways to run it

| Goal                                   | Command                                                                       | Database                                    |
| -------------------------------------- | ----------------------------------------------------------------------------- | ------------------------------------------- |
| Develop (fastest loop)                 | `npm run dev`                                                                 | PGlite in `apps/api/.data/pglite`           |
| Try the production build locally       | `npm run build`, then `npm start` (API on :3000)                              | PGlite in `apps/api/.data/pglite`           |
| Develop against real PostgreSQL        | `npm run db:up`, set `DATABASE_URL` in `apps/api/.env` (below), `npm run dev` | compose PostgreSQL, host port 5433          |
| Run the tests on real PostgreSQL       | `npm run db:up`, then `npm run test:pg`                                       | a throwaway database per test file          |
| Run the local API and dedicated worker | `docker compose up --build` (`--profile demo` adds demo data)                 | compose PostgreSQL (`postgres-data` volume) |

Local Compose uses the shared image with development credentials and HTTP cookie overrides. Set a persistent `SECRETS_KEY` in the root Compose `.env` before starting it. See the [configuration table](operations.md#configuration).

For host development against Compose PostgreSQL, set `DATABASE_URL=postgres://ideaproxima:ideaproxima@localhost:5433/ideaproxima` in `apps/api/.env`, then run
`npm run db:migrate` before starting the API. Apply new migrations before restarting.

Code runs on the host during development and in containers for everything else
([ADR-19](../agents/architecture.md#adr-19-run-the-stack-in-containers-develop-on-the-host)). Containers mounting
the source tree make file watching slow on Windows and macOS, and esbuild's binaries differ between the host and
Linux. `docker compose up` and `npm run dev` both use port 3000: stop one, or move the container with
`APP_PORT=3002 docker compose up` in a POSIX shell. Port 3001 belongs to the development API.

### Dependency policy

**Security deadlines · Q76, effective 2026-12-31.** Fix or remove affected
components within 72 hours for critical, seven days for high, 30 days for
moderate and 90 days for low findings. Count elapsed time from the later
of first credible notice and first affected use in this project. A new
scan or delayed patch does not restart the clock. Contain active exploitation
immediately at any severity and alert the owner. Escalate unavailable fixes.
Track verification and rollout in the [advisory register](../agents/production/launch-risks.md#dependency-deadlines).
Verify all [recorded fixes](../agents/production/launch-risks.md#dependency-verification)
on the release candidate before launch, even if a deadline is later.

Check advisories daily, triage weekly, batch routine compatible updates
monthly and review majors, pins and support dates quarterly. Apply shorter
security deadlines first. [DEP-01](../agents/production/launch-remediation.md#dep-01)
tracks automation and evidence. Run `node --test deploy/dependencies/policy.test.mjs`
for local clock, scanner and release tests. Use the [private scanner runbook](../../deploy/dependencies/README.md)
for operation. Keep the existing high-severity CI gate.

- **Install scripts** are denied explicitly in the root `package.json` (`allowScripts`, npm ≥ 11): esbuild and
  `@parcel/watcher` (via sass) get their platform binaries through optional dependencies, and Vite never uses the
  watcher. The Docker build uses `--ignore-scripts` for the same reason. Approve a new entry only for a package that genuinely
  cannot work without its script.
- **The web app's packages are all `devDependencies`**: it is bundled at build time, so the production image
  installs none of them.
- **`overrides`** pin fixed versions of two vulnerable transitive dev tools until their parents update: esbuild
  under drizzle-kit's `@esbuild-kit/core-utils`, and minimatch under typescript-eslint. When `npm audit` stays
  clean without an entry (and `npm run check` plus `npm run db:generate` still pass), remove it.

## Repository map

```
concept.txt                    product concept — the highest authority for direction
packages/domain/               pure domain: vocabulary, invariants, permission policy, baseline metrics (no I/O)
  src/vocabulary/              stages, sections, claim roles/statuses, dimensions, stances, relation types, lenses…
  src/rules/                   content rules, lifecycle rules, relation rules, rating rules, permissions
  src/metrics/baseline.ts      provisional derived metrics ("baseline-v0") and the WeightPolicy seam
packages/i18n/                 locale negotiation, ICU messages and catalogue overlays
packages/contracts/            the API boundary
  src/requests.ts              zod request schemas (validated by the server, reusable by clients)
  src/responses.ts             zod response schemas (+ inferred types)
  src/endpoints.ts             the endpoint catalogue — every route, declared once
  src/openapi.ts               builds the OpenAPI 3.1 document from the above
apps/api/                      the HTTP API (also serves the built web app: src/http/web.ts)
  src/app.ts                   createApp(): middleware stack and route mounting
  src/main.ts                  Node server entry point
  src/worker.ts                dedicated background worker
  src/config.ts                environment configuration
  src/db/schema/               the relational model (start at index.ts)
  src/db/client.ts             opens PGlite or PostgreSQL from a URL
  src/http/                    routes, input validation, error mapping, rate limiting
  src/modules/<area>/          application services, one folder per domain area
  drizzle/                     SQL migrations (0000 generated, 0001 hand-written history guards)
  scripts/                     migrations, seeds, role and job operators, erasure and rebuild commands
  test/                        integration tests (real Postgres, real HTTP app)
apps/web/                      the web app (see "The web app" below)
audit/                         browser audit: Playwright e2e, axe accessibility, performance budgets, screenshots
scripts/                       repo tooling: dev runner, test runner, API docs generator, doc link checker
docs/user/                     documentation for users
docs/developer/                developer docs, generated API reference, changelog and OpenAPI
docs/agents/                   documentation for AI agents: decisions, domain reasoning, open questions, roadmap
prompts/                       task briefs for agent work
Dockerfile                     one image for API (serves the web app), worker and operator commands
docker-compose.yml             local PostgreSQL → migrate job → app and worker, or only PostgreSQL
deploy/                        one-host reference deployment, local rehearsal and rollback
.github/workflows/ci.yml       checks, PostgreSQL, browser audit, production stack rehearsal and image publishing
.github/workflows/release.yml  owner-triggered deployment by image tag
```

## Architecture in brief

The API and worker share a codebase and database. `npm start` starts the API with inline jobs by default.
For `JOBS_MODE=worker`, run [a separate worker](operations.md#background-jobs) against the same PostgreSQL
database. Compose does this after migration. With `JOBS_MODE=off`, tests can drain jobs explicitly.

```
packages/domain  ←  packages/contracts, packages/i18n  ←  apps/api (http → modules → Drizzle → Postgres)
```

**Request flow.** With limits enabled, eligible `/v1` requests spend one network unit before CORS preflight or body rejection.
For routes that use a session, middleware resolves it (Bearer token or HttpOnly cookie) into an `Actor` and builds a
`Ctx` (`{ db, actor, weights }`). A thin route validates input with a contract schema and calls one service
function. A typical domain write follows this sequence.

1. Check permissions (`authorize`).
2. Open a transaction (`inTransaction`).
3. Enforce domain rules from `@ideaproxima/domain`.
4. Write the fact and any projection.
5. Append to the activity ledger (`recordActivity`).
6. Refresh derived metrics when signals change (`refreshIdeaMetrics`).
7. Return a DTO.

`DomainError` codes are mapped to HTTP statuses in one place (`src/http/errors.ts`).

**Data categories**

| Tier        | Examples                                                                                    | Rule                                                                                                                 |
| ----------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| Facts       | revisions, evaluations, stances, evidence, stage transitions, outcomes, the activity ledger | Append-only. Postgres triggers reject UPDATE/DELETE except supersession, withdrawal and moderation markers.          |
| Projections | `ideas.title/summary/stage/…`, `idea_topics`                                                | Current state for querying, rewritten only by the service that appends the underlying fact, in the same transaction. |
| Derived     | `idea_metrics`, `search_documents`                                                          | Rebuild with `npm run metrics:rebuild` or `npm run search:rebuild` respectively.                                     |
| Operational | sessions, jobs, schedule slots                                                              | Mutable service state. Keep durable domain history in facts and the ledger.                                          |

**Concurrency.** Writes that check before they insert (idempotent stances, ratings and involvements; "find or
create" sources; slugs) and metric refreshes take **transaction-scoped advisory locks** per logical key
(`modules/shared/locks.ts`). Revision publishing and stage transitions lock the idea row (`FOR NO KEY UPDATE`).
`apps/api/test/concurrency.test.ts` proves these under real parallelism on PostgreSQL.

More depth: [data model](../agents/data-model.md), [domain model](../agents/domain-model.md), [ADRs](../agents/architecture.md#decision-log-adrs).

## The web app

`apps/web` is a single-page application: React 19 and TypeScript, SCSS modules, built by Vite. In development
Vite serves it and proxies `/v1`; in production the API process serves the built files (`apps/web/dist`) from
memory, precompressed, with long-lived caching for hashed assets and a Content-Security-Policy. Either way the
browser sees one origin: no CORS, and a first-party session cookie
([ADR-20](../agents/architecture.md#adr-20-the-web-app-a-spa-served-by-the-api-process)).

```
apps/web/src/
  main.tsx          bootstrap: fonts, global styles, query client, router
  app/              route tree (lazy pages, loaders, search-param parsers), Shell (header, nav, footer), errors
  api/              data layer: http.ts (fetch + ApiError), keys.ts (query keys), one module per API area —
                    ideas, knowledge, signals, graph, practice, discussion, people, catalog, session — exporting
                    query options and mutation hooks
  ui/               design-system primitives with no domain knowledge: Button, Chip, Badge, Field, Dialog, Meter,
                    Dropdown, InfoTip, Segmented, Toast, Avatar, Logo, Feedback (skeleton, empty, error)
  components/       domain components shared by pages: IdeaCard (tile and row), Stage (badge, progress), Ratings,
                    status badges, Markdown, RelationGraph, EvaluateDialog, ModerateButton, ActivityFeed (icons,
                    day headings, folded repeats), PageHeader, knowledge/ (claims, evidence, arguments)
  pages/<area>/     one folder per route, each a lazy-loaded chunk: home, explore, idea (layout + six tabs), editor,
                    topics, knowledge (claim, source), people, search, activity, about, auth
  lib/              pure helpers: format, vocabulary, diff, markdown, graph-layout, activity (folding), topic-icons,
                    theme, hooks
  styles/           _tokens.scss (palettes, type and spacing scales), _mixins.scss, global.scss
apps/web/test/      unit tests of the pure helpers (part of npm test)
```

Dependencies point one way: `pages → components → ui → lib`, and anything may use `api/`. `ui/` never imports
`api/` or `components/`.

**Data.** Server state lives in TanStack Query; there is no other global store. Each API module exports query
options (`ideaQueries.detail(slug)`) and mutation hooks built on `useApiMutation(fn, invalidates, meta)`, which
refreshes the query keys it lists. Keys are hierarchical (`["idea", slug, "claims"]`), so invalidating
`keys.idea(slug)` refreshes an idea and everything under it. Error and success toasts are global; a form that shows
field errors passes `meta: { inlineErrors: true }` and reads `ApiError.fieldErrors`. The client imports only DTO types
and the standalone route table from the contracts workspace. Labels, limits and vocabularies come from
`@ideaproxima/domain`.

**Routing.** TanStack Router with a code-based tree (`app/router.tsx`). Every page is `lazyRouteComponent(...)`;
loaders `ensureQueryData` what a page needs and also run on link hover or focus (`defaultPreload: "intent"`), so
most navigations render from cache. Search parameters go through small parsers in `app/search-params.ts` that keep
only known values (and accept only same-site post-login redirects). Components read parameters with
`getRouteApi("/ideas/$idea")` or `useSearch({ from })`. Pages that need an account use `beforeLoad:
requireSession`; actions that need one go through `useAuthGate()`, which sends visitors to sign in and back.

**Public documents.** Declare paths in `packages/contracts/src/routes.ts` and use those constants in
`app/router.tsx`. Group new routes by public shell, idea tab, utility or entity. The route test compares
the mounted router with `documentPaths()`. Utility paths receive `noindex` and a robots exclusion.
The production server recognises documents with any Accept header. Static files and client-only routes
need no database access. Check this behaviour on the API serving the build, since Vite serves its own shell.

For an entity, add its anonymous service lookup in `apps/api/src/http/pages.ts`. Preserve the head and body
comments in `apps/web/index.html`. Escape text and attributes, encode each path segment and use the JSON-LD
serializer for structured data. The interface starts in English. Known content languages belong to the
preview body, Open Graph and structured data. The server uses `PUBLIC_BASE_URL` for absolute links.
React takes over the title and replaces the body on mount. The initial metadata is removed on navigation.

Keep the sitemap query in `modules/catalog/sitemap.ts` and purge paths in `modules/moderation/cache-purge.ts`
in sync. The first 50,000 recorded IDs form shard 1 even when some are hidden. The profile query uses
public knowledge contributions and registered sources, excluding inactive accounts. Exercise visibility
with a warmed page and shard as well as a fresh origin read.

**Policy and help pages.** The Vite build loads `docs/user/` Markdown as text. Publish an approved
translation as `<name>.<locale>.md` alongside the English file. When the locale has no file, the page
shows the English text with a language note. Link between public documents with their Markdown filenames
and optional heading anchors. The renderer maps those links to app routes. Keep repository-only links
out of the displayed documents. Owner-supplied legal and contact text is marked `TODO(owner)` until supplied.
Keep drafts outside the [import pattern](../../apps/web/src/pages/PolicyPage.tsx). The build has no approval
check. English fallback and passing interface checks leave the [48 policy approvals](../agents/production/launch-remediation.md#i18n-02) outstanding.

**Browser telemetry.** The web app reports one bounded error per document and samples vitals on 10% of
page loads. It uses the dependency-free route table for patterns and loads `web-vitals` separately to
measure LCP, INP, CLS and TTFB, including browser-specific lifecycle differences. The built app sends
beacons to the same-origin `POST /v1/telemetry`. The body contract rejects raw error messages, URLs,
and extra fields. See the [browser audit](../../audit/README.md) for running the Chromium, Firefox,
WebKit and phone projects against the built app.

**Styling.** One SCSS module per component. Colours are CSS custom properties from `_tokens.scss`, with light and
dark palettes tuned separately; `html[data-theme]` overrides the OS preference. Use tokens, never raw colours, and
`@use "mixins" as *;` for breakpoints (`up(md)`), `focus-ring`, `serif`, `eyebrow` and `card`. Status colours
(`--status-*`) always come with a label and an icon. Text colours meet WCAG AA in both themes; the browser audit
checks this.

**UI conventions** (from the audit-driven redesign of 2026-11-16):

- One display size — the home hero and an idea's title. Every other page uses `PageHeader` (the index size), so
  content starts on the first screen.
- Below `MIN_RATINGS_FOR_CONFIDENCE` evaluations a measure shows "too early" with dots (`Dots`, ●○○ = 1 of 3), never
  a bar: absence of data must not look like a low score, and the dots say what would change it.
- Show only the facts that exist: no "0 claims" or "☆ 0"; empty states say what would fill them and link there.
- One idea component (`IdeaCard`, `layout="card" | "row"`) everywhere; attention (★) stays apart from quality.
- Feeds go through `ActivityFeed`: an icon per kind of action, day headings for long feeds, and consecutive
  identical actions folded (`lib/activity.ts`) — presentation only, the ledger is unchanged.

**What the UI must never do** (from the concept): compute rankings, statuses or scores itself; show a rating without
its number of raters and its spread; show "too early to tell" as anything else; combine attention (counts) and
assessed quality (meters) or make them look alike; show missing data as zero.

**Adding a page.** Create `pages/<area>/XPage.tsx` and its `.module.scss`, add a route in `app/router.tsx` with
`lazyRouteComponent` and a loader for its main query, and link to it with `<Link to="/x">` (checked by the type
system). Add it to `audit/e2e/screenshots.spec.ts` and, for a main page, to `accessibility.spec.ts`.

## API conventions

The complete, generated list of endpoints and shapes is the [API reference](api-reference.md). The OpenAPI document
is [`api/openapi.json`](api/openapi.json) and is also served live at `GET /v1/openapi.json`.

- **Base path `/v1`.** JSON in and out. Write requests must send `Content-Type: application/json`; this is also a
  CSRF defence. Request bodies are limited to 1 MiB by default.
- **Authentication.** Immediate registration (201) and completed password login return a session and set an
  HttpOnly, SameSite=Lax cookie `ip_session`. Browsers rely on the cookie; other clients send
  `Authorization: Bearer <token>`. Sessions are server-side and revocable.
  Verified-first registration returns 202 with `{ ok: true }` and no session. A login response with
  `mfaRequired: true` carries a challenge token. Finish the second factor before using the session.
- **Resources and actions.** Reads are resource-oriented. Writes are named domain operations (propose a revision,
  decide on it, transition a stage, withdraw evidence, retract a relation). There is no generic update of an idea:
  content changes are revisions, and stage changes are transitions.
- **Identifiers.** Resources are identified by UUIDs. Path parameters named after a resource (`:claim`,
  `:revision`, `:evidence`, …) must be UUIDs; anything else is a 404. `:idea` accepts an id or a slug, people are
  addressed by `:handle`, topics by `:slug`, and stances/involvements by their vocabulary key (`:kind`,
  `:capacity`).
- **Errors** use `{ "error": { "code", "message", "details", "requestId"? } }`. Use `details.reason` for stable
  branching and `message` for display. Validation issues carry a field path, code, message and parameters.
  The API echoes a valid
  `X-Request-Id` or generates a UUIDv7 and sends it in the response header and error envelope.

  | Status | `code`               | Meaning                                                                                   |
  | ------ | -------------------- | ----------------------------------------------------------------------------------------- |
  | 400    | `validation_failed`  | Malformed input. `details.issues[{ path, message }]` lists problems.                      |
  | 401    | `unauthenticated`    | No valid session (or wrong credentials on login).                                         |
  | 403    | `forbidden`          | Signed in, but not allowed.                                                               |
  | 404    | `not_found`          | No such resource, or hidden by moderation.                                                |
  | 405    | `validation_failed`  | A Hono handler rejected the HTTP method.                                                  |
  | 409    | `conflict`           | Duplicate, or concurrent modification (revisions return `details.currentRevisionId`).     |
  | 413    | `payload_too_large`  | Request body over the limit.                                                              |
  | 422    | `invariant_violated` | Well-formed but breaks a domain rule (e.g. a stage without proof; `details.requirement`). |
  | 429    | `rate_limited`       | Too many requests. `Retry-After` header and `details.retryAfterSeconds`.                  |
  | 500    | `internal_error`     | Unexpected failure, correlated with the request ID in the logs.                           |
  | 503    | `unavailable`        | Hash queue full, database timeout or retry exhausted. Retry after `Retry-After` (1 s).    |

- **Pagination.** Lists return `{ items, nextCursor }`. Send the opaque cursor back with the original filters and identity. The default limit is 20 and the maximum is 100. Metric and stage-based discovery lenses hold the ordering fixed for a traversal. Each page checks current visibility. A generation is available for ten minutes from publication. On HTTP 400 for an invalid cursor, remove the cursor and restart. Search retains its 10,000 offset ceiling.
- **Related lists.** Claim detail embeds first pages of evidence and arguments. Continue them at `/v1/claims/:claim/evidence` and `/v1/claims/:claim/arguments`. Profile involvements continue at `/v1/people/:handle/involvements`. Pass a reply cursor to `/v1/arguments/:argument`. Topics remain a plain list. A graph with `truncated: true` contains the nearest 500 visible nodes.
- **Idea viewer.** Read public detail and, when signed in, `GET /v1/ideas/:idea/viewer` in parallel. Keep the viewer query keyed to the signed-in person. The response carries `Cache-Control: private, no-store`.
- **Revalidation.** Cacheable GETs return a weak ETag across encodings. Send it in `If-None-Match` to receive a bodyless 304 for an unchanged representation. Localized responses vary on `Accept-Language`, including idea lists with locale-bound cursors. The API negotiates gzip or deflate for JSON above 1,024 bytes.
  The web client's GET requests use Fetch's `no-cache` mode so a refetch validates the browser's stored representation with current credentials. TanStack Query controls when the client refetches.
- **Idempotency.** `PUT`/`DELETE` of stances and involvements are idempotent, even under concurrent double
  submission. Repeating an identical evaluation is a no-op (`changed: []`). Registering a source whose DOI/URL
  already exists returns it (200 rather than 201). Event submissions can duplicate on retry.
  There is no idempotency key or scoped API key support yet.
- **Registration.** Fetch `GET /v1/auth/challenge` when opening the form. A JSON null means the client can
  omit `challenge`. Otherwise find the integer specified in the endpoint reference, add it as `number` to
  the returned object, and send the whole object as `challenge` with the registration. Fetch fresh work
  after a failed submission or expiry. For a 429, wait for the server's retry delay first.
- **Optimistic concurrency.** Publishing a revision requires `baseRevisionId` to be the current revision.
  Otherwise the response is 409.
- **Derived values** live under `signals` / `derived`, carry `algorithm`, and are `null`/absent when there is no
  data. Never present them as recorded facts.
- **Versioning.** The owner froze [v1](../../packages/contracts/baseline/v1.json) on 2026-12-27.
  Existing requests must still work. Old decoders must accept every new response. New endpoints,
  optional inputs and wider request enums can be compatible. Removing a status, adding null to a
  response, extending a closed response enum or adding a property to a closed object breaks clients.
  Prefer a separate endpoint. Breaking changes require an owner-approved parallel `/v2`.
- **Deprecation.** Use a notice such as
  `{ since: "2027-01-01", sunset: "2028-01-01", replacement: "GET /v1/example" }`.
  Set `deprecated: notice` on an endpoint or append `.meta(deprecatedField(notice))` to a field's
  final Zod schema. The reference lists affected operations, fields and replacements. OpenAPI
  includes `deprecated: true` and `x-deprecation`. All responses on the affected operation carry
  `Deprecation` (an `@` followed by Unix seconds) and `Sunset` (HTTP date), both at midnight UTC.
  An endpoint notice takes precedence. Otherwise the field with the earliest sunset supplies both dates,
  even when omitted from a particular request or response. Sunset is a migration target. Keep the
  old contract throughout v1.
- **Release history.** Never edit `packages/contracts/baseline/v1.json`. For each subsequent contract
  release, copy that release's generated OpenAPI to `packages/contracts/baseline/v1.YYYY-MM-DD.json`
  and rerun `npm run docs:api`. The [changelog](api-changelog.md) compares adjacent snapshots and
  the current catalogue. Tests compare against every snapshot. They cover the schema subset emitted
  by the builder. Review changes in semantics, Zod refinements, authorization and defaults separately.

### Logging

Use the process logger in `apps/api/src/observability/logger.ts`. Request events use the matched route pattern
and an authenticated actor's ID. Keep raw paths, headers, cookies, bodies, search terms, e-mail addresses and
client network keys out of logs. Unexpected errors use a fixed message, the request ID and any SQLSTATE.
Keep exception objects, error strings, stacks, SQL and database parameters out of those events.
Report unexpected 500s and fatal process errors through `ErrorReporter`. The optional transport receives
the same redacted fields.

### Transaction retries

`inTransaction()` replays the entire outer transaction once after a deadlock or a serialisation failure,
with 20–50 ms of jitter. Nested calls create savepoints. Keep irreversible I/O outside transaction callbacks
so replaying a callback only repeats work that PostgreSQL rolled back.

## Text and languages

[Locale metadata](../../packages/i18n/src/locales.ts) defines twelve product locales, all currently beta.
English is the source and fallback. Use `npm run i18n:status` to inspect coverage.

- Add new interface text to the English source in `apps/web/src/locales/messages.ts`. Use an explicit typed ID
  with `useMessage()` or `LocalizedText` for copy with links or emphasis. Note the context and any placeholders
  in the catalogue. Vite compiles ICU messages into lazy locale chunks. The literal-text lint rule applies
  to every directory under `apps/web/src` and checks JSX content and readable props. Reuse the catalogue
  for labels held in configuration or returned by callbacks too. Pass a typed `toast.*` ID in mutation
  metadata so the success toast uses the language active when the request finishes.
- Discovery, history and secondary pages load their catalogue sections with the route.
  Keep copy used by the shell and the initial idea view in the main catalogue chunk. The group of deferred
  namespaces is defined in `apps/web/localization-plugin.ts`.
- Add a domain error reason and English message to [the source catalogue](../../packages/domain/src/errors.en.ts).
  Pass its named arguments as parameters to `DomainError`. Add validation copy to the English validation
  catalogue and map the Zod issue in the HTTP validation layer. Run `npm run i18n:compile` after changing an ICU
  message. The tests compare the compiled messages against their sources.
- Add a vocabulary term in the domain with its English labels and run `npm run i18n:extract`. Keep the stable
  vocabulary identifiers in the domain. The generated English catalogue supplies the translation keys. Use
  `useVocabulary()` or `vocabularyField()` to overlay web labels on the existing domain text.
- To add a product language, add its tag, endonym, direction, status, fallback and formatting locale to the locale
  metadata. Add its glossary and its API, vocabulary, topic and email draft under `packages/i18n`. Add the
  interface draft under `apps/web/src/locales/drafts`. Register the catalogues and run `npm run i18n:compile`.
  Run `npm run i18n:status` for usable coverage and `npm run i18n:check` for individual diagnostics. Invalid
  or missing beta messages fall back to English. Checks for the English source and released locales fail CI.
  Record native sign-off before promoting a locale. Run `npm run db:seed` to install base topic translations
  in an existing database. Existing translations entered by administrators take precedence when reseeding.
- Use `?hl=en-XA` in the Vite development server to expose hard-coded copy and test longer labels. This
  pseudo-locale uses English formatting and never becomes an account or API locale.
- The API resolves a supported `?locale=` override, the account preference, `Accept-Language`, then English.
  Save canonical tags from `GET /v1/locales`. Send `{ "locale": null }` to `PATCH /v1/me` to clear a preference.
  The language of contributed content has its own [plan](../agents/production/06-multilingual-content-and-search.md).
- The web app resolves `?hl=`, the device preference, the account preference, browser languages, then English.
  Keep URLs canonical. Use logical CSS properties and isolate user text with `dir="auto"` until the content
  language is available. Topic query keys include the display locale.

## Everyday commands

| Command                                                 | Purpose                                                                      |
| ------------------------------------------------------- | ---------------------------------------------------------------------------- |
| `npm run dev`                                           | Web app on :3000 (Vite, hot reload) + API on :3001 (restarts), `/v1` proxied |
| `npm run check`                                         | Check types, lint, formatting, doc links, locales, tests and builds          |
| `npm test`                                              | All tests on PGlite, with contract and endpoint-coverage checks              |
| `npm run test:pg`                                       | All tests on PostgreSQL (`npm run db:up` first)                              |
| `npm run test:watch`                                    | Vitest watch mode (no coverage enforcement)                                  |
| `npm run test:e2e`                                      | Build, then the browser audit: e2e flows, accessibility, performance budgets |
| `npm run audit:screenshots`                             | Build, then Chromium screenshots in desktop/mobile × light/dark              |
| `npm test -- apps/api/test/ideas.test.ts`               | A subset                                                                     |
| `npm run typecheck` / `npm run lint` / `npm run format` | Static checks / auto-format                                                  |
| `npm run docs:api`                                      | Regenerate the API reference, OpenAPI and changelog                          |
| `npm run docs:check`                                    | Verify every relative link and `#anchor` in the Markdown documentation       |
| `npm run db:generate`                                   | Generate a migration after changing `apps/api/src/db/schema`                 |
| `npm run db:migrate`                                    | Apply migrations to `DATABASE_URL`                                           |
| `npm run db:seed` / `npm run db:seed:demo`              | Base topics / plus demo data                                                 |
| `npm run metrics:rebuild`                               | Recompute all derived metrics from facts                                     |
| `npm run admin:set-role -- <handle> <role>`             | Operator: set a person's role (e.g. appoint the first admin)                 |
| `npm run db:up`                                         | Start the docker-compose PostgreSQL (port 5433)                              |
| `docker compose up --build`                             | The whole stack in containers on port 3000 (`--profile demo` adds demo data) |
| `npm run build` / `npm start`                           | Build `apps/web/dist` + `apps/api/dist` / start the API on :3000             |

## Common changes, step by step

### Add a job

1. Define the payload schema with zod and the handler in the module that owns the work. Register it once
   with `jobRegistry.register(kind, schema, handler)` in `modules/jobs/registry.ts` for both the inline and dedicated worker.
   The handler receives `(ctx, parsedPayload, claim)`. Use fixed kind and queue names for metric labels.
2. Call `await enqueue(tx, { kind, payload, dedupeKey })` inside the fact's existing transaction.
   Supply a dedupe key when one pending execution can cover every write for that key. The return value is
   the inserted UUID or `null` when coalesced. Set `queue`, `priority`, `runAt` or `maxAttempts` as needed.
3. Make the effect idempotent across retries. For work lasting over 60 seconds, call
   `await extendLease(ctx, claim)` before expiry and stop if ownership is lost. For a recurring kind,
   add a schedule with a unique name and a positive interval in milliseconds to `modules/jobs/schedules.ts`.
4. Test the write rolling back, run the handler twice against the same effect, and call `await drainJobs(ctx)`
   before asserting results. Named queues can be passed as the third argument. Use PostgreSQL to prove races.

### Add an endpoint

1. **Contract** (`packages/contracts`): a request schema in `requests.ts` (register body schemas in
   `requestRegistry` at the bottom). Reuse or add a response schema in `responses.ts` (wrap it in `named(...)` if
   it should be a named component).
2. **Catalogue**: an entry in `ENDPOINTS` (`endpoints.ts`) with method, path, tag, summary, `auth`, `who`, query,
   body, response, status and notable errors. Declare its L2 `limits`. Member mutations take `write.any`
   and one specific policy. Public credential operations take their auth policy, and logout is exempt.
   Reads take an empty list unless they perform search or heavy work. Set `mutates: false` on read-only POSTs.
   Declare `cache` for every GET. Use `catalogue` for stable public metadata, `content` for anonymous archive reads, `privateRead` for caller-specific data and `uncached` for probes or challenges. The central middleware applies credential and visibility safeguards. The generated reference and OpenAPI expose the declaration.
3. **Service** in the owning module: `authorize` → `inTransaction` → domain rules (and `lockKey` if you check
   before writing) → write the fact → projections → `recordActivity` → `refreshIdeaMetrics` if an idea's signals
   change → return the DTO.
4. **Route** in `apps/api/src/http/routes/*`: parse with `jsonBody`/`queryOf`/`uuidParam`, call the service,
   return the DTO with the documented status.
5. **Test** in `apps/api/test` through `createHarness()`. Responses are contract-checked automatically.
6. `npm run docs:api`, then `npm run check`.

The suite fails if a route is missing from the catalogue (or vice versa), if a response does not match its schema
exactly, if the generated docs are stale, or if a catalogued endpoint is never exercised.

A 429 carries the policy, scope, quota, period and `retryAfterSeconds` in `error.details`. Wait at least
that many seconds (also sent as `Retry-After`) before resubmitting. Web forms pass the mutation error to
the button's `retryError` prop. The HTTP client reads the delay once when the response arrives.

### Change the database schema

Use **expand, migrate, contract** across releases. The previous API and worker must keep working after
the new migration and seed, including when a release fails. The release procedure never runs down migrations.

1. Edit `apps/api/src/db/schema/*.ts`. Decide the tier of anything new. First add compatible structures,
   with nullable columns or safe defaults for old writers. Backfill resumably and keep both representations
   current while older code can still write. Switch readers and writers before removing the old structures.
2. `npm run db:generate` creates `apps/api/drizzle/NNNN_*.sql`. Review it. **Never edit an applied migration.**
3. For a new **fact** table, protect it: `cd apps/api && npx drizzle-kit generate --custom --name=<name>`, then add
   `ip_forbid_change` / `ip_guard_columns(...)` triggers as in `0001_history_guards.sql`.
4. Tests apply all migrations to fresh databases. Also upgrade a populated staging copy and exercise
   both versions, including pending jobs and rollback. Drop or tighten a structure only in a later release
   whose immediate predecessor no longer needs it. Compare against the actual deployed image when skipping
   releases. See the [release rehearsal](../../deploy/README.md#rehearse-locally).

### Add a vocabulary value (stage, relation type, stance kind, …)

Edit `packages/domain/src/vocabulary/*`. Database CHECK constraints are generated from the same constants, so run
`npm run db:generate` and commit the migration. Update tests, `npm run docs:api`, and the user guide if the
meaning changed.

### Add an evaluation dimension

Add it to `DIMENSIONS` (`packages/domain/src/vocabulary/signals.ts`) with `appliesTo`, a question and a scale. No
migration is needed. Dimensions applying to ideas appear in `idea_metrics` as `rating.<key>`.

### Add a derived metric or a lens

Compute metrics only in `apps/api/src/modules/metrics/service.ts`, under the algorithm label. Add the lens to
`LENS_KEYS`/`LENS_INFO` (with an honest description of what it measures) and its query plan in
`apps/api/src/modules/ideas/queries.ts`. Never read stances (popularity) inside a quality metric.

## Testing

| Layer                 | Where                            | What it protects                                                                                                            |
| --------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Domain unit tests     | `packages/domain/test`           | Vocabulary integrity, lifecycle and relation rules, rating validation, the permission matrix, baseline metrics, text rules. |
| API integration tests | `apps/api/test`                  | Real HTTP app + real Postgres: validation, authorization, services, SQL, constraints, history triggers, concurrency.        |
| Contract checks       | `apps/api/test/harness.ts`       | Every successful response equals its schema-parsed form; every call hits a catalogued endpoint; errors use the envelope.    |
| Catalogue and docs    | `apps/api/test/contract.test.ts` | Catalogue ↔ routes identical; OpenAPI references resolve; generated docs are current.                                       |
| Endpoint coverage     | `scripts/run-tests.ts`           | A full run fails if any catalogued endpoint was never exercised.                                                            |
| Web unit tests        | `apps/web/test`                  | The web app's pure logic: line diff, Markdown safety and claim anchors, graph layering, URL parsing, error messages.        |
| Browser audit         | `audit/e2e`                      | Built web app in Chromium, Firefox, WebKit and phone WebKit. See the project coverage below.                                |

**Two databases.** By default each test file boots an in-memory PGlite and runs every migration (fast, no
infrastructure). `npm run test:pg` runs the same suite against PostgreSQL 17 (docker compose): each test file
creates and drops its own database there. Only real Postgres exercises multiple connections, row locks, advisory
locks and real races, so run both before changing transactions or locking. Point at another server with
`TEST_DATABASE_URL=postgres://user:pass@host:port/postgres` (the user needs `CREATEDB`).

**Writing a test:**

```ts
import { afterAll, beforeAll, expect, it } from "vitest";
import { createHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await createHarness();
});
afterAll(() => h.close());

it("does the thing", async () => {
  const alice = await h.user("alice"); // verified fixture with { token, id, handle }
  const idea = await h.idea(alice.token, { title: "An idea title" });
  const res = await h.call("PUT", `/ideas/${idea.id}/stances/important`, { token: alice.token });
  expect(res.status).toBe(200); // the body was already contract-checked
});
```

`h.user(handle, "moderator" | "admin")` creates privileged users. Use
`h.user(handle, "member", { verified: false })` for the unverified state or follow the
[mail test](../../apps/api/test/account-mail.test.ts) to exercise actual confirmation.
The shared browser audit server consumes verification links locally. The account mail
journeys use separate servers and verify explicitly in the browser.
`createHarness({ RATE_LIMITS: "on", RATE_LIMIT_OVERRIDES: … })` overrides
configuration. `h.db` gives direct database access for asserting on facts and triggers.

**Browser audit.** Install all three engines with `npx playwright install chromium firefox webkit`.
After interface changes run `npm run test:e2e` separately from `npm run check`. It builds the app and
[runs four projects](../../audit/run-e2e.mjs) in parallel with separate ports, one worker per project
and zero retries. Use free ports so local Playwright cannot reuse a running server.

- Desktop `chromium`, `firefox` and `webkit` exercise reading and contribution flows.
  Only Chromium runs the first-visit performance budgets.
- `webkit-phone` emulates an iPhone 13 and runs accessibility, localization, policies and public web specs.
  All four projects run axe WCAG 2.1 AA checks in both themes.
- `npm run audit:screenshots` runs the separate Chromium screenshot project for visual review.

[CI](../../.github/workflows/ci.yml) runs one job per project. It checks the unstamped build
(`unknown`), then rebuilds with the full Git SHA and repeats `@telemetry` with the workflow SHA
as the independent expectation. See [local telemetry checks](../../audit/README.md#telemetry-revisions).

## Database and migrations

- **Local:** PGlite files in `apps/api/.data/pglite`, migrated automatically on `npm run dev`. Reset by deleting
  the directory.
- **Local PostgreSQL:** `npm run db:up`, then in `apps/api/.env`:
  `DATABASE_URL=postgres://ideaproxima:ideaproxima@localhost:5433/ideaproxima`, followed by `npm run db:migrate`
  and `npm run db:seed:demo`. A real server is **not** migrated on startup; migrating is an explicit step.
- **Inspect:** `docker compose exec postgres psql -U ideaproxima`.
- **Drift check:** `cd apps/api && npx drizzle-kit generate` must report "No schema changes" on a clean tree (CI
  enforces this).

## Code conventions

- TypeScript strict mode with `noUncheckedIndexedAccess`; type-only imports (`import type`) are enforced by ESLint.
- **Vocabulary lives in `@ideaproxima/domain`.** Never duplicate stage names, dimensions etc. elsewhere.
- **Every permission decision goes through `authorize()`** (`packages/domain/src/rules/permissions.ts`).
- **Every domain write records an activity** in the same transaction. Every write that changes an idea's signals
  calls `refreshIdeaMetrics`.
- **Never** update or delete recorded facts (the triggers will refuse anyway), write derived values outside
  their owning module (`modules/metrics` or `modules/search`), or fold popularity into quality.
- Services throw `DomainError(code, reason, params?, details?)`. Routes never build error responses themselves.
- No repository layer: services use Drizzle directly. Complex reads are explicit SQL (`sql` + `queryRows`).
- Comments explain _why_. The documents in `docs/agents/` record decisions; update them when you change one.

### Register a new moderation surface

Add the text column, subject identifier, author and field language to `modules/moderation/surfaces.ts`. Add a migration extending the table’s `assessment_write` trigger for inserts and edits. The job carries the registry field name. Extend the HTTP fixture in `visibility.test.ts` with a distinct marker and check that the write enqueues exactly one pending job for the field. Moderator statements of reasons are excluded. For a new contribution with a recorded language, call `holdPublication` after the insert in the publication transaction. Test its normal response, all public projections (including ledger labels and search), author and staff access, deadline release and human review under a synthetic grant.

## Troubleshooting

| Symptom                                                  | Cause / fix                                                                                               |
| -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `docs/developer/api-reference.md is stale`               | You changed a schema or the catalogue: `npm run docs:api`.                                                |
| `X answered 200 but is not in the endpoint catalogue`    | Add the route to `ENDPOINTS`.                                                                             |
| `response contains fields that are not in its contract`  | Add the field to the response schema (and regenerate docs), or stop returning it.                         |
| `Endpoint coverage: … never exercised`                   | Add a test calling that endpoint.                                                                         |
| `restrict_violation … append-only`                       | Code tried to rewrite a recorded fact. Supersede, withdraw or hide instead.                               |
| `npm run test:pg` cannot connect                         | `npm run db:up` and wait for the container to be healthy (`docker compose ps`).                           |
| PGlite error about its data directory                    | Another process (e.g. a running `npm run dev`) holds `apps/api/.data/pglite`; stop it.                    |
| Formatting fails on Windows                              | Line endings: the repo enforces LF via `.gitattributes`; run `npm run format`.                            |
| `npm warn install-scripts` during install                | A new dependency ships an install script. Decide it explicitly ([dependency policy](#dependency-policy)). |
| `port is already allocated` / `EADDRINUSE :3000`         | `npm run dev` and the compose app both want 3000. Stop one, or `APP_PORT=3002 docker compose up`.         |
| `localhost:3000` refuses to connect during `npm run dev` | Vite listens on 127.0.0.1. Open `http://127.0.0.1:3000` if your system resolves localhost to IPv6 only.   |
| `npm start` shows an old interface                       | The server reads `apps/web/dist` at startup: `npm run build`, then restart it.                            |
| Playwright asks for a browser                            | `npx playwright install chromium firefox webkit` after installing or upgrading Playwright.                |
