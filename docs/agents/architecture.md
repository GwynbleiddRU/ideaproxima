# Architecture

## Shape

A **modular monolith** in an npm-workspaces monorepo. One deployable image serves the built web
app through the API and supplies the dedicated worker and operator commands. Both processes use the same
PostgreSQL database. The API can also run jobs inline (the default) or disable automatic processing for tests.

```
packages/domain      pure TypeScript. Vocabulary, invariants, permission policy, provisional metrics.
      ▲              No I/O, no dependencies. Imported by the API, scripts and the web app (labels, limits).
      │
packages/i18n        → domain. Locale negotiation, validated ICU messages, vocabulary and topic drafts.
packages/contracts   → domain. zod schemas, the endpoint catalogue, and the OpenAPI builder.
      ▲              The API boundary. The web app imports its types (not its runtime schemas).
      │
apps/api             Hono HTTP layer → module services → Drizzle → Postgres (or PGlite). Serves apps/web/dist.
apps/web             React SPA (Vite, TanStack Router + Query, SCSS modules). Uses i18n metadata and Lingui.
                     Talks to the API over /v1 only.
```

Around them: `scripts/` (dev runner, test runner with endpoint-coverage enforcement, API docs generator, doc link
checker), `audit/` (browser audit: Playwright e2e, axe accessibility, performance budgets, screenshots), `docs/` (`user/`, `developer/`
and `agents/` documentation; `developer/api-reference.md`, `developer/api-changelog.md` and `developer/api/openapi.json` are generated from the
contract), `prompts/` (task briefs for agents), `docker-compose.yml` (the whole stack, or only PostgreSQL), `Dockerfile` (the product image), `.github/workflows/ci.yml`.

Inside `apps/api`:

```
src/http/            routes (thin: parse → call service → return DTO), input validation, error→status mapping
src/modules/<area>/  application services: authorization, invariants, transactions, ledger writes, DTO assembly
  shared/            context (Ctx), activity ledger, batch ref loaders, pagination, polymorphic target resolution
  metrics/           owns idea_metrics
  search/            owns search_documents
  jobs/              shared queue, leases, schedules and runner
src/db/schema/       the relational model; src/db/client.ts opens PGlite or Postgres from a URL
drizzle/             SQL migrations (0000 generated from schema, 0001 hand-written history guards)
```

Modules: `identity` (accounts, sessions, profiles, expertise), `catalog` (topics, vocabulary), `ideas` (ideas,
revisions, stewardship, lifecycle, lenses), `knowledge` (claims, sources, evidence, arguments), `signals`
(evaluations, stances, involvements), `graph` (relations, traversal), `practice` (initiatives, outcomes),
`discussion` (comments), `moderation`, `history` (timelines, activity feed), `search`, `metrics`.

### Request flow

1. Middleware resolves the session (Bearer token or HttpOnly cookie) into an `Actor` and builds a `Ctx`
   (`{ db, actor, weights }`).
2. The route validates input with a `@ideaproxima/contracts` schema and calls one service function.
3. For a domain write, the service checks `authorize(...)`, opens a transaction (`inTransaction`), enforces rules from
   `@ideaproxima/domain`, writes the fact, writes any projection, appends to the activity ledger, refreshes derived
   metrics for affected ideas, and returns a DTO.
4. Errors are `DomainError`s with stable codes and reasons. `src/http/errors.ts` is the single place that maps codes to HTTP
   statuses. Postgres constraint violations that slip through (e.g. races) map to 409/422/400.

## Decision log (ADRs)

Each entry: the decision, why, and what would make us revisit it.

### ADR-1 PostgreSQL, replacing MongoDB

The domain is a **knowledge graph with strong integrity needs**: claims shared across ideas, evidence linked to
claims, typed idea-to-idea edges, evaluations that must reference real targets, append-only history. Postgres
gives us foreign keys, partial unique indexes (the "one current row" pattern), CHECK constraints generated from
the vocabulary, triggers that make history immutable, recursive CTEs for graph traversal, full-text search, and a
clear path to semantic search (pgvector). The MVP's MongoDB documents (mutable ideas with embedded history and
overwritten stats) could not provide these guarantees.
_Revisit if:_ never for the core. Add specialised stores (search index, graph analytics) beside it if needed.

### ADR-2 PGlite for local development and tests

PGlite is real Postgres compiled to WASM, running in-process. Local dev needs zero infrastructure
(`npm run dev` just works), and every integration test gets a fresh in-memory database running the **same SQL
migrations** as production. Production uses a real Postgres server; the driver is chosen by `DATABASE_URL`.
_Caveat:_ PGlite is single-connection, so concurrency behaviour (row locks, races) is only exercised on real
Postgres. That is why `npm run test:pg` and the CI `postgres` job run the whole suite on PostgreSQL 17. It is not
optional: it found real races that PGlite hid (ADR-16).

### ADR-3 Standalone HTTP API (Hono), not framework server actions

The MVP put logic behind Next.js server actions. The concept wants a public good: an open API for researchers and
integrations, and a UI that will be rebuilt. Hono exposes a standard `fetch` handler, so the same app can run as
a Node server, be mounted inside a frontend framework's route handler (TanStack Start, Next, …) for a single
deployable, or be tested with `app.request()` without opening a port.
_Revisit if:_ we need a different transport (GraphQL, gRPC). Add it beside, calling the same services.

### ADR-4 Drizzle ORM, no repository layer

Drizzle is a typed SQL builder. A repository abstraction over it would add indirection without value at this size.
Services use Drizzle directly. Complex reads (lenses, graph traversal, aggregates) are explicit SQL via
`sql` templates and `queryRows`. Migrations are generated SQL files committed to the repo; database guarantees
Drizzle cannot express live in hand-written migrations (`drizzle-kit generate --custom`).

### ADR-5 Three tiers of data: facts → projections → derived

- **Facts** (append-only): what happened. Authoritative forever.
- **Projections** (current state): `ideas.title/summary/tags/stage/current_revision_id`, `idea_topics`. Rewritten
  only by the service that appends the underlying fact, in the same transaction. They exist for querying.
- **Derived** (`idea_metrics`, `search_documents`): the metrics and search modules each own one table.
  Both tables label the algorithm and can be rebuilt from facts.
  This is what lets the future scoring system evolve without a destructive redesign: it only ever replaces derived
  data.

### ADR-6 An activity ledger, not event sourcing

Every domain action appends an `activities` row (actor, action, subject, idea_ids, payload) in the same transaction
as the fact. It powers idea timelines, contribution histories, the public moderation log and future
notifications. State is _not_ rebuilt from the ledger. Facts live in their own well-typed tables, which keeps
queries simple and avoids event-sourcing complexity.

### ADR-7 Evaluations are long/narrow observations with exactly-one-FK targets

One row per (person, target, dimension, moment). Re-rating supersedes the previous row (`superseded_at`); a partial
unique index guarantees one _current_ row per (person, target, dimension). The target is exactly one of six typed
FK columns (real referential integrity) plus generated `target_kind`/`target_id` columns (uniform access for
scoring). Adding or retiring a dimension needs no migration.

### ADR-8 Claims are shared across ideas

A claim ("nanoscale devices can harvest energy from their medium") can underpin many ideas, and evidence attached
once informs all of them. This cross-idea sharing turns the archive into a knowledge graph a scientist can
navigate. The role a claim plays (premise, mechanism, prerequisite, consequence, risk) lives on the `idea_claims`
link, not on the claim.

### ADR-9 Lifecycle stage and epistemic maturity are different axes

Concept: imagined → developed → examined → tested → implemented → learned from (what has been _done_). The design's
"maturity" (speculative → research-supported → demonstrated) is what is _known_. The two are separate: the stage is
recorded through proof-backed transitions, and epistemic state is derived from claims and evidence.

### ADR-10 Stances are separate from evaluations

Stances are the concept's "community voting" (one signal: what people care about). Evaluations are deliberate
assessments. Separate tables make it structurally hard to let popularity leak into quality.

### ADR-11 Opaque cursors

Clients pass opaque `nextCursor` values back unchanged. Chronological streams and bounded resource lists seek from immutable keys. Fact-list anchors resolve their original database ordering columns by ID, preserving sub-millisecond precision even after withdrawal. Mutable discovery lenses share immutable generations across filters. A cursor binds its generation, ordering value, ID, filters, locale and caller scope. The server applies current origin visibility before paging and again during idea hydration. A generation expires ten minutes after publication. An invalid continuation returns HTTP 400 and the client restarts without a cursor. Search retains its bounded offset.

### ADR-12 Server-side sessions, scrypt

Passwordless federation uses the same revocable sessions. Mailbox recovery can set the first password. See [ADR-28](#adr-28-federated-sign-in-and-explicit-linking).

Enrolled accounts receive a five-minute challenge after the password or provider check. Only the factor-completion endpoint accepts it. Successful verification rotates the bearer secret and promotes the session. See [ADR-29](#adr-29-second-factors-and-account-erasure).

Sessions are rows (only SHA-256 token hashes stored), so they are revocable (logout, moderation, compromise).
Passwords use Node's built-in scrypt with parameters stored in the hash. No native dependencies. Browser clients
use an HttpOnly SameSite=Lax cookie; other clients send `Authorization: Bearer`. JSON-only request bodies plus
SameSite cookies are the CSRF defence.

On 2026-12-29 the owner superseded the 2026-11-26 immediate sign-in choice for launch.
Public reading stays anonymous. The [permission policy](../../packages/domain/src/rules/permissions.ts)
requires verified email for public contributions by all roles, including existing accounts.
The session actor carries the account's verification flag independently of the trust tier.
Only ordinary reads use cached member sessions. Writes reload the account, and a committed
change to verification invalidates all its active sessions' cache entries.
Private preferences, reports and appeals retain their own rules. A mixed profile request
requires public edit permission before either part is saved.
The application still defaults to immediate sign-in, which can reveal a registered address (409).
[Launch remediation](production/launch-remediation.md) tracks enforcement and deployment of verified-first
registration with a common 202 response. Mailbox recovery always gives the same acknowledgement. Account
links carry a one-use credential in the URL fragment. The browser submits it as JSON only after a user action.
Dispatch runs on the mail queue. The worker derives the credential from a private key and the token row ID,
and stores only its SHA-256 digest. Changing credentials and consuming the link commit together. Password
reset revokes every session. Mailbox and credential operations stay outside the public activity ledger.

The owner set the minimum registration age to 16. Both registration modes capture the confirmed age threshold and time. Verified-first sign-up carries this evidence in the pending token until the account exists. Published terms have their own version and acceptance time. Older records retain unknown values. A new version prompts review at sign-in.

Session and security lists are private, keyset-paged and scoped to the authenticated person. Session lookups update last use only when at least ten minutes have elapsed, with the same condition on the update for concurrent readers. Credential changes and revocations commit with their private security events. The daily trust job uses the knowledge-action catalogue, account age and moderation history. It preserves an eligible account’s original establishment time across recomputations.

### ADR-13 UUIDv7 identifiers

Time-ordered (compact B-tree indexes, natural ledger ordering), globally unique across tables (polymorphic
references are unambiguous), generated in-process with a monotonic counter. Ideas also have human-readable slugs.
The API accepts either an id or a slug for `:idea`.

### ADR-14 The contract is executable: zod schemas for requests and responses, plus an endpoint catalogue

_(Revised 2026-11-15. Responses were TypeScript-only types at first.)_ Requests **and** responses are zod schemas
in `packages/contracts`, and `ENDPOINTS` declares every route once (method, path, access, query, body, response,
status). From that single source:

- the server validates requests;
- `buildOpenApiDocument()` produces OpenAPI 3.1, served at `/v1/openapi.json`;
- `npm run docs:api` generates `docs/developer/api-reference.md`;
- the test harness validates **every** successful response, exactly: the schema-parsed body must deep-equal the
  raw body, so undocumented extra fields fail too.

Tests also assert that catalogue and routes are identical and that the generated docs are fresh, and the runner
fails a full run if any catalogued endpoint is never exercised. Result: the API, its tests and its documentation
cannot drift apart. Client-side, schemas are non-strict (unknown fields ignored), so additive changes stay safe.
_Revisit if:_ the catalogue becomes a bottleneck. Generating routes from it would remove the remaining duplication
(path strings), at the cost of framework coupling.

### ADR-15 Metric refresh and consistency

By default, `refreshIdeaMetrics` recomputes the affected ideas inside the fact's transaction. In
`METRICS_REFRESH_MODE=async`, it enqueues one `metrics.refresh` per affected idea in that transaction
(ADR-23). A pending refresh covers subsequent writes. Writes during execution can enqueue a successor.
Both paths and the operator rebuild use the same computation and per-idea lock. It upserts changed values
and removes obsolete keys atomically. Unchanged rows keep their timestamps.

Async stance and evaluation responses still include the writer's current state. Idea signals and lens
rankings can lag until the worker catches up. `signals.computedAt` is the latest change timestamp among the
stored keys, or null before the first refresh. The rebuild command completes its work in either mode.

### ADR-16 Concurrency: advisory locks per logical key

Discovered by running the suite on real PostgreSQL (PGlite serialises everything and hid it): concurrent writes
failed with 409s. Two people voting at once collided in the metrics refresh (delete/insert of the same
`idea_metrics` rows), and a double-submitted idempotent PUT raced its own check-then-insert. Fix:
transaction-scoped advisory locks (`modules/shared/locks.ts`, `pg_advisory_xact_lock(hashtextextended(key))`):

- per (person, target) for evaluations, stances and involvements;
- per DOI/URL for "find or create" sources;
- per slug base for idea proposals;
- per idea for metric refreshes, acquired in sorted order to rule out deadlocks.

A refresh that waits then reads everything committed before it (READ COMMITTED takes a new snapshot per
statement), so the last refresh always sees all facts. The idea row lock for revisions and transitions is
`FOR NO KEY UPDATE`, so it no longer blocks inserts that merely reference the idea.
`apps/api/test/concurrency.test.ts` proves all of this under `npm run test:pg`.
_Revisit if:_ lock contention on very hot ideas becomes measurable. Move metric refresh to a queue (scaling notes).

### ADR-17 Abuse protection in the API process

Each `/v1` request, including OPTIONS, goes through `net.requests` once in bounded process memory
before CORS can finish preflight, the body limit can reject input or a session can be looked up.
An exhausted budget returns 429 with the configured CORS policy. Network keys come from the
socket peer or a configured trusted proxy, with IPv6 grouped by prefix. Only correctly shaped tokens reach
the database. After session resolution the endpoint catalogue selects the applicable GCRA policies and the
actor's trust tier supplies the quotas. Trust gates rate limits and pre-moderation only.

L2 uses process memory or a shared PostgreSQL store on the application pool. A failed business transaction
still spends its request budget. Networks and normalized emails are keyed with HMAC-SHA-256. Store failures
allow ordinary reads and writes through and return 503 for credential checks. Login peeks before hashing,
charges wrong credentials for both known and unknown accounts, and clears failure debt on success. The
process-wide hashing queue, body limit, and JSON-only writes still apply.

Production registration requires a signed five-minute proof bound to the trusted network. Challenge
issuance reads the daily registration budget. Verification checks the work against the budget before the
current attempt, then claims the salt in a logged PostgreSQL table before password hashing. This keeps a
consumed proof spent across instances, failed registrations and restarts. A same-origin worker solves it
while the registration form is open.

See the [policy table and measurements](production/03-rate-limiting.md#policies) and the
[configuration and proxy checklist](../developer/operations.md#configuration).

### ADR-18 Operator commands and explicit migrations

The production build bundles operator commands next to the server (`dist/migrate.js`, `seed.js`, `set-role.js`,
`rebuild-metrics.js`). A real PostgreSQL database is never migrated by an API instance at startup; migrating is a
release step, so instances cannot race. The first admin is appointed with `set-role.js`, a deliberate operator act
recorded in the public ledger with no actor, because no one exists yet who could do it through the API.

### ADR-19 Run the stack in containers; develop on the host

`docker compose up` runs PostgreSQL locally and uses the application image for the one-off `migrate` job
(ADR-18), the API and the worker. CI rehearses the [production layout](../../deploy/README.md) with an isolated database and private
model stand-ins. The inner development loop stays on the host (`npm run dev` on
PGlite, or against the compose PostgreSQL): file watching across Windows and macOS bind mounts is slow and
unreliable, `node_modules` holds platform-specific binaries (esbuild) that differ between the host and a Linux
container, and debuggers and editors work best against local processes. A new component gets its own compose
service when it is a separate process; the web app is not (ADR-20), so the web app needs no separate service. A dev
container can be added if contributors ever need a fully reproducible toolchain; nothing requires one now.

The one-host reference runs Caddy in front of one API. The worker uses the same image with a different
command and reaches two private inference servers. PostgreSQL is external. Only Caddy publishes ports.
The edge network joins Caddy and the API. The worker reaches the model servers on an internal network
that Prometheus joins when the observability overlay is enabled.
Database retention runs through worker schedules. An independent host job expires preflight dumps
between releases using only the existing dump volume. See the [data map](../developer/operations.md#data-map-and-retention)
for ownership and enforcement.
The reference containers use read-only roots, resource ceilings and a reduced capability set. Caddy
replaces the client address header at ingress. See the [edge requirements](../../deploy/edge.md) for
CDN admission, shared-cache bypass and the worker's HTTPS purge bridge.
The [observability overlay](../../deploy/observability/README.md) scrapes private service endpoints and
routes alerts without publishing monitoring ports. A separate probe and alert router run outside the
For the shared moderation queue, follow the [assessment alerts](../developer/operations.md#private-screening-and-human-review)
even during worker loss. A missing observation cannot establish recovery.
origin provider.
The [game-day measurements](production/game-day.md) show the availability cost of one API.
Caddy returns 502 while that instance is down, so origin request counters alone miss the outage.
The [recovery host](../../deploy/recovery/README.md) restores each encrypted nightly dump in isolation.
Only a verified capture advances the backup gauge. Account erasure reserves an encrypted entry outside
the database failure domain before commit and acknowledges it independently after commit. A restore
must reconcile the complete receipt set before admitting traffic. The operator and worker share this
protocol. Replay uses the existing erasure transaction with the external stores mounted read-only.
CI publishes a tested image by commit. The release host packages its assets with those of the deployed
version, then takes a dump, migrates, seeds, rolls the worker and API and checks readiness and public reads.
A failed rollout restores the previous binaries. Migrations follow expand, migrate, contract so the previous
version can use the upgraded database. On rollback readiness permits the reviewed newer ledger head only
when the previous version's own migration is also present.

### ADR-20 The web app: a SPA served by the API process

`apps/web` is a single-page application (React 19, TypeScript, SCSS modules, Vite). In production the API process
serves its build on the public listener outside `/v1` (`src/http/web.ts`): files are loaded into memory at startup,
compressed in the background (brotli/gzip, fast fallback on the first request), hashed assets are cached for a
year, and the HTML shell carries a CSP that allows its one inline script by hash. In development Vite serves the
app and proxies `/v1` to the API (`scripts/dev.ts` starts both). Consequences: one origin everywhere (no CORS, a
first-party HttpOnly session cookie, no token in JavaScript), one image, one public port.

Why a SPA and not SSR (Next, TanStack Start): the product is an interactive research tool whose pages are mostly
read-then-act; a SPA with per-route code splitting and data preloading on intent renders from cache on most
navigations and avoids a second server runtime.

Step 31 adds anonymous HTML for idea, topic, profile, claim and source links. The API renders a small
document from public service lookups after the network limit and before session resolution. This keeps
link previews independent of the visitor's account. The same visibility rules apply to sitemap entries.
The hash-authorized bootstrap is unchanged. React replaces the static content on mount without hydration.
Unknown paths and unavailable entities return the app shell with HTTP 404 and `noindex`.

The policy and help routes use the same path table and lazy-load the public `docs/user` Markdown.
Browser telemetry shares the origin and uses those route patterns with a narrow public API schema.
The reporter sends controlled diagnostics and sampled vitals, and the API writes only aggregate metrics
and bounded error logs.

Inside: TanStack Query is the only state store (server state); TanStack Router gives type-checked links and search
parameters; every page is a lazy chunk and React/TanStack live in stable vendor chunks. The UI imports DTO types
and the dependency-free `@ideaproxima/contracts/routes` table, plus vocabularies from `@ideaproxima/domain`, so no zod reaches the browser and labels
never drift from the API. Forms rely on native constraints (limits from `LIMITS`) plus the API's field-level
validation errors. Narrative Markdown is rendered by micromark, which escapes raw HTML and drops dangerous URL
protocols. Quality gates: `apps/web/test` (pure logic) and `audit/` (Playwright flows, axe WCAG 2.1 AA in both
themes, first-visit budgets: JS ≤ 160 KB compressed, LCP ≤ 2.5 s, CLS ≤ 0.05).

### ADR-21 Request observability and the internal listener

One Zod configuration schema validates startup settings before opening the database or listeners. It
groups settings by owner and requires explicit production overrides for PGlite and insecure cookies.

The public app uses Pino events with an allowlist of fields. An inbound ID that matches
`^[A-Za-z0-9_-]{8,64}$` is echoed, and other requests receive a UUIDv7. The header, error envelope and logs
carry the same ID. Error events omit the exception object to avoid leaking credentials or query parameters.

One `prom-client` registry collects process metrics and application counters. Public HTTP labels are
bounded by the route definitions and a fixed set of methods. The optional `INTERNAL_PORT` listener
serves the registry separately from the public API and SPA, without publishing a Compose port.

### ADR-22 Readiness, process drain and database deadlines

Liveness checks that the process can answer HTTP. Readiness reads the newest Drizzle ledger entry and compares
its timestamp and hash with the bundled migration. It fails while draining, and concurrent probes share one
database check. This keeps the load balancer away from an unready process while the public `/v1/health` endpoint
continues to report database connectivity.

On termination the API fails readiness before closing its listeners. It lets active requests finish up to the
configured deadline before closing the database. The API passes database deadlines to `openDatabase()`.
Operator commands keep their existing driver defaults. The outermost transaction can retry a deadlock or
serialisation failure once after rollback, while savepoints leave the retry to the outer transaction.

The error reporter logs unexpected HTTP errors and fatal process errors using safe fields. An explicitly configured
Sentry destination can receive those fields through a bounded transport loaded at startup.

### ADR-23 Transactional background jobs

A service enqueues through its transaction's database handle. A rollback discards the job with its fact.
PostgreSQL and PGlite share the implementation. An atomic `FOR UPDATE SKIP LOCKED` claim gives a worker
a 60-second lease. Settlement and extension require the same worker, attempt and a live lease. Handlers
must tolerate redelivery after a crash between their side effect and completion.

A partial unique index coalesces pending work per kind and key. A running job can have a pending successor.
Enqueue, retry and recovery serialize entry into that index per key. An expired or unsuccessful attempt
can retire in favour of pending work. A schedule advances its database slot and enqueues in one transaction.
The API runs the poller inline by default. A dedicated worker uses the same registry and queue functions.
These tables hold disposable operational state. The domain fact and its history survive job retention.

### ADR-24 Product language is negotiated at the API boundary

English vocabulary and error source messages live in the domain. The i18n workspace overlays vocabulary strings
by stable key and formats precompiled ICU messages with Lingui. The contract depends only on the domain and
describes locale tags and coded errors. The API validates saved preferences against the supported locale list.

Catalogue reads and error messages resolve a supported query override, the signed-in account's preference,
then `Accept-Language` and English. Localised reads vary on `Accept-Language`. The shared cache bypasses lookup and storage whenever the request carries a cookie or authorization header.
Signed-in catalogue reads and all error responses are excluded from shared caches. Topic translations are
mutable catalogue rows. Idea references keep canonical topic names. An administrator's translation change
records its topic and locale in the ledger. [Localisation plan](production/05-localization.md)

The web app resolves the page's `?hl=` override, the local device preference, the account preference, the
browser languages and English. Vite compiles explicit ICU IDs and vocabulary overrides into lazy sections
for the selected locale. English fallback messages use English plural rules. The document language and direction follow
the selected locale. Content wrappers use bidirectional isolation. Step 18 will mark each block with its recorded language and direction. Topic reads use explicit locale parameters and locale-specific cache keys.

### ADR-25 Content language and permanent idea URLs

The revision records the author's BCP 47 declaration. Its accepted value is projected onto the idea.
Contributions use the supplied tag, then confident detection, then the language shared by their associated ideas.
`und` represents an unknown language. A later edit of an idea never relabels someone else's contribution.
Content language is independent of the reader's interface locale. Search uses these facts to select a PostgreSQL analyser.

Idea URLs preserve the original title's script. Creation and lookup share Unicode normalization.
Creation limits the title portion to 80 graphemes. Lookup keeps the entire collision suffix.
The slug and ID remain valid through every revision. Topic slugs and handles retain their ASCII rules.

### ADR-26 Extension-free multilingual full-text search

PostgreSQL's built-in configurations stem text in nine product languages. ICU supplies word boundaries for Chinese and Japanese. The folded vector indexes consecutive character pairs in Chinese, Japanese and Korean so a term can match across a dictionary boundary or before an attached particle. All other languages use the simple configuration. A Latin-script query uses English and the reader's Latin-script locale when applicable. Quotes and exclusions use PostgreSQL websearch syntax.

An accepted idea revision, a searchable contribution and a visibility change update the index in the same transaction as the facts. A per-subject lock serializes these writers with rebuilds. People have a moderator name vector and a public vector that omits a redacted display name. Both retain the handle. Deactivated accounts are excluded for every reader. Source titles and profile names have no recorded language and use `und`. Search ranks matches within each kind and breaks ties by subject creation time and ID. Idea lenses retain their own ordering when filtered by text.

### ADR-27 Shadow moderation records private classifier observations

In shadow mode a database trigger enqueues a subject and field in the transaction that changes the text. A dedicated worker reads the field, calls both private inference services and checks the current field under a row lock before appending an assessment. A failed request retries through the job queue. The API can publish while either model is offline.

The append-only fact identifies the classifier, policy, language, content hash and most severe chunk. Only interchangeable text inference is reusable. Human moderation, public visibility, evaluations, reputation and quality metrics have independent writers. A later policy that acts must check the current revision, author context and human decisions under lock and pass its language-specific gate.

The worker also records spam indicators. It recomputes account age, recent posting volume and repetition for each subject. Offline evaluation applies the pure, versioned domain policy to the observed signals. Threshold selection and evaluation use separate scenario families across all twelve languages. The owner starts every language in shadow after validation. [Evaluation protocol](../../apps/api/eval/README.md)

Flag mode can attach an immutable classifier assessment to an open human review case. The subject field chooses the language cap. The worker checks the field and the job lease under lock, shares the target lock with human reports, and respects a human decision recorded since the job was enqueued. Shadow classifiers run separately. Case evidence is available only through the staff detail endpoint. Decision 17 keeps every launch language in shadow. [Phase C routing evidence](../../apps/api/eval/reports/phase-c-routes.md)

Phase D adds a gated enforcement path. The publication transaction creates a separate deadline for each pending assessment on an eligible contribution. A reader checks that deadline and the worker’s health lease. The author and staff can read the original during a hold. Permanent visibility still has one writer. An automatic hide commits the visibility change, labelled decision, ledger entry, notice job, assessments and critical confirmation case together. An immediate appeal uses that same review. The hourly hide budget and rolling human overturn window are shared across workers. The production grant list is empty and the calibrated hide cutoff is null.

### ADR-28 Federated sign-in and explicit linking

Each credential belongs to one account and is identified by its provider and stable subject. A verified mailbox match sends the person to their existing sign-in method and Account settings. Linking starts with a JSON POST and finishes in the initiating active session. When a provider supplies no verified mailbox, the verification email and the originating browser must both be present to create the account. Registration records consent and age evidence through the shared policy.

The confidential server uses `openid-client` for authorization-code exchange and S256 PKCE. The short-lived signed HttpOnly flow cookie binds provider, state, nonce, verifier, session and local destination. OIDC clients verify the signed ID token against provider keys. GitHub and Yandex supply the stable ID via authenticated profile endpoints. Provider tokens are discarded after the exchange. Decision 13 keeps ORCID disabled pending verified S256 support.

### ADR-29 Second factors and account erasure

The API encrypts each authenticator seed with AES-256-GCM and binds it to the person ID as authenticated data. The account lock serialises confirmation, recovery-code consumption and removal. Each successfully used TOTP time step expires for that account. The permission policy asks whether the action needs staff authority in the given context. With staff MFA enabled, that authority requires a session verified within twelve hours. Authorship and stewardship continue to grant their ordinary permissions.

An export job reads the owner's data and sends an owner-bound, single-use download link. Deletion scheduling ends all sessions. The account lock orders erasure and completed sign-in against the same fourteen-day database deadline. Both scheduled and operator erasure use one transaction to remove credentials, replace the public identity, refresh search and record the pseudonymous erasure journal and ledger entry. Historical contributions keep their person ID.

### ADR-30 Catalogue coverage and native sign-off

The English source and released locales must pass the catalogue check. Beta catalogues report missing and
unknown keys, invalid ICU, changed placeholders and incomplete plural categories. The builds omit unusable
ICU overrides so the formatter can render the English fallback. The web loads the main locale section and
defers reading and account sections until their screens open. A native reviewer signs off each translation
before its locale can be released. Draft generation runs offline from the product.

### ADR-31 The frozen v1 contract

On 2026-12-27 the owner approved Decision 14 for the [111-operation contract](../../packages/contracts/baseline/v1.json).
The [review](production/12-public-api.md#implementation-notes) retains the existing visibility flags and
the operations used outside the web interface. This decision covers compatibility only. Launch requires
its own review and owner decision.

An old client must still be able to send every documented request and decode every result. The browser
accepts extra properties, but a strict telemetry reader rejects them and many published response objects
are closed. Use a new resource for additional data in those cases. Keep deprecated shapes in service for
the lifetime of v1. A breaking change requires an owner decision and a parallel v2.

The suite checks the original snapshot and subsequent releases independently of today's catalogue and
response tests. The [changelog](../developer/api-changelog.md) compares adjacent snapshots. Release
instructions and the limits of automated comparison are in the [developer guide](../developer/developer-guide.md#api-conventions).

## How to extend safely

- **New vocabulary value** (stage, relation type, stance kind, …): add it in `packages/domain/src/vocabulary/*`,
  run `npm run db:generate` (the CHECK constraint changes), update tests and the relevant document in `docs/`.
- **New evaluation dimension:** add it to `DIMENSIONS` with `appliesTo` and a scale. No migration. If it applies to
  ideas, it automatically appears in `idea_metrics` as `rating.<key>` after a rebuild.
- **New endpoint:** add request/response schemas and an `ENDPOINTS` entry in `packages/contracts`, a service
  function in the owning module (authorize → transaction → `lockKey` if you check before writing → fact →
  projection → `recordActivity` → `refreshIdeaMetrics` if signals change), then a thin route. Add an integration
  test in `apps/api/test`, run `npm run docs:api`. Full recipe: `docs/developer/developer-guide.md`.
- **New table:** add it under `src/db/schema/`, export it from `index.ts`, `npm run db:generate`, and decide its
  category (fact / projection / derived / operational). If it is a fact, add it to the history guards in a new custom migration.
- **New derived metric or lens:** compute it in `modules/metrics/service.ts` (new metric key, same algorithm label,
  or a new algorithm label), and add a lens plan in `modules/ideas/queries.ts` plus `LENS_INFO` in the domain.
  Every lens must state honestly what it measures.
- **Never:** write derived values outside `modules/metrics`; add an UPDATE that rewrites a recorded fact; read
  popularity inside a quality metric; skip `recordActivity` on a domain write.

## Scaling notes (apply when needed, not before)

- The API declares anonymous GET freshness in the endpoint catalogue. Content has a 30-second shared lifetime and 30 seconds of stale revalidation. Visibility changes enqueue a transactional purge for detail URLs and sitemap shards. The worker's provider adapter belongs to plan 10.
- Ordinary member reads reuse a bounded token-hash LRU while a dedicated PostgreSQL connection confirms its subscription. A committed session, role, account preference or trust change invalidates affected session IDs. Listener loss clears the cache. An invalidation during a database read prevents that read from refilling it. Writes, staff sessions and account management always resolve against the primary. PGlite delivers the same committed notifications in process.

- Use the [growth fixture and origin workloads](../developer/operations.md#measuring-the-origin) for comparable
  measurements. The [plan 09 capacity model](production/09-read-scalability.md#capacity-model) records the baseline.
- Consider async refresh at sustained rates above five signal writes per second on one idea, or when write
  p95 exceeds 150 ms and PostgreSQL shows metric lock waits. Measure write-to-visible lag against the 2 s p95 target.
- The metrics writer materialises 30-day attention, the visible-idea attention median and lens generations. Readers seek on `(generation, value, idea_id)`. Compound orders use a dense rank over the original criteria and retain the descending ID tie-break.
- Evidence counts per idea are subqueries over `idea_claims` → `evidence`. Materialise them if idea pages slow down.
- Graph traversal expands visible breadth-first frontiers to depth 4 and 500 nodes. The response flags truncation when an additional visible node is reachable. Add a closure table or a graph-analytics sidecar only if
  deeper or global graph analytics are needed.
- Full-text search uses GIN indexes on the two vectors in `search_documents`. Semantic search plugs in as an additional
  query in `modules/search` (pgvector).
- Split a module into its own service only if a team boundary or scaling profile demands it. The module
  boundaries are already the seams.

## Security posture and known gaps

In place:

- sessions: hashed session tokens, revocable server-side sessions, password change revoking other sessions;
- credentials: scrypt passwords, uniform login error;
- requests: JSON-only bodies, body size limit, rate limits on authentication and writes, SameSite cookies,
  `secureHeaders`, optional CORS allow-list;
- authorization: one policy (including account moderation rules: moderators act on members, admins on anyone,
  nobody on themselves);
- moderation: hidden content excluded from public reads and the public feed, account deactivation.

Account verification and recovery use the transactional mail queue. Distributed rate limiting is available for multi-instance deployments. Federation follows ADR-28. Further abuse controls are scheduled in the roadmap. (Markdown is rendered safely in the web app: raw HTML is
escaped, dangerous protocols dropped; the HTML shell carries a strict CSP.)

## Verification

`npm run check` = typecheck (all packages, tests and scripts) + ESLint + Prettier check + documentation links +
catalogue checks + tests + production build.
The tests are domain unit tests, API integration tests on in-memory Postgres (contract checks on every response,
enforced endpoint coverage) and web-app unit tests. `npm run test:e2e` runs the browser audit (ADR-20). `npm run test:pg` runs the same suite on PostgreSQL 17 (docker compose);
CI runs both, the browser audit, and the full Docker stack (ADR-19) with a smoke test. `npx drizzle-kit generate` in `apps/api` must report "No schema changes" on
a clean tree.
