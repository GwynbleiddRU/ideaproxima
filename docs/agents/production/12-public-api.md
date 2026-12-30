# 12 — The public API: contract freeze, keys, open data

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/12-public-api-prompt.md`.

| Status     | Phase A done 2026-12-27. Phases B–D await the owner's recorded launch.                                                                                                                                                                                                                                                                                                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | Phase A: every step that changes a response shape (steps 1–39, in particular plans [03](03-rate-limiting.md), [04](04-accounts-and-trust.md), [05](05-localization.md), [06](06-multilingual-content-and-search.md), [07](07-moderation-core.md), [08](08-ai-moderation.md), [09](09-read-scalability.md), [13](13-public-web.md)); later phases: [02](02-background-jobs.md), [03](03-rate-limiting.md), [09](09-read-scalability.md) C (session cache for revocation) |
| Unblocks   | The launch (phase A); integrations and research use (phases B–D)                                                                                                                                                                                                                                                                                                                                                                                                        |
| Size       | 4 sessions (step 40 before the launch; steps 42–44 after it) · 8–12 engineer-days                                                                                                                                                                                                                                                                                                                                                                                       |

## Outcome

`/v1` becomes a promise: after launch it only changes additively. Researchers and integrators get credentials
that are scoped, revocable and metered instead of a member's session token; a retried request cannot create a
duplicate; and the public facts of the archive are downloadable under a stated licence
([audit](api-audit.md): API-1, API-2, SEC-13; roadmap P1-7, P3-17).

## Phase A — The freeze

The owner froze `/v1` on 2026-12-27. The [implementation notes](#implementation-notes) record
the checklist review and the interpretation of visibility markers. Keep every released client working.

**The freeze checklist.** `/v1` is declared frozen when all of these are merged:

| Change                                                                 | From plan                                                                           |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `ActivityDto`: `subject.hidden`, `subject.label`, text-free payloads   | [00](00-immediate-hardening.md), [07](07-moderation-core.md)                        |
| Error envelope: `requestId`, `details.reason`, coded validation issues | [01](01-operational-foundations.md), [05](05-localization.md)                       |
| 429 details and rate-limit headers; `limits` in the catalogue          | [03](03-rate-limiting.md)                                                           |
| Registration: challenge, terms acceptance, minimum age, locale         | [03](03-rate-limiting.md), [04](04-accounts-and-trust.md), [05](05-localization.md) |
| `language` on content; `redacted` and `moderation` markers on DTOs     | [06](06-multilingual-content-and-search.md), [07](07-moderation-core.md)            |
| `limits` and `mutates` in the catalogue; `POST /v1/telemetry`          | [03](03-rate-limiting.md), [13](13-public-web.md)                                   |
| Pagination of the eleven unbounded lists; graph truncation             | [09](09-read-scalability.md)                                                        |
| Viewer state moved to `GET /v1/ideas/:idea/viewer`                     | [09](09-read-scalability.md)                                                        |
| Search: `kind`, `language`, per-kind cursors                           | [06](06-multilingual-content-and-search.md)                                         |

Work in this phase:

1. A **compatibility test**: commit the OpenAPI document at the freeze as
   `packages/contracts/baseline/v1.json`; a test compares the current document with it and fails on any
   removal, rename, type change, newly required request field, or response field that stopped being returned.
   Compare request and response schemas directionally, resolving references. Existing valid requests stay
   valid and old clients can still read every new response. Test narrowed request enums, newly nullable
   responses, widened closed response enums, a removed success status, an added endpoint and an optional
   request parameter. Test an actual previous client against a new response before classifying a new response
   property as compatible, especially where the old decoder requires an exact shape.
2. **Deprecation policy** in the developer guide: a field or endpoint is first marked deprecated in the
   catalogue (`deprecated: { since, sunset, replacement }`), which adds `Deprecation` and `Sunset` response
   headers and a note in the generated reference; removal only happens in `/v2`.
3. A **changelog** generated from catalogue differences between releases
   (`docs/developer/api-changelog.md`).
4. Record the freeze as a non-negotiable in `docs/agents/README.md` and as an ADR.

## Phase B — Idempotent creation

`Idempotency-Key` (a client-generated string of 16–128 characters) is accepted on every `POST` that records an
event: ideas, revisions, claims, evidence, arguments, comments, relations, initiatives, outcomes, reports.

```sql
create table idempotency_keys (                -- operational; purged after 24 hours
  actor_id uuid not null, key text not null,
  endpoint text not null, request_hash text not null,
  status integer, response jsonb,
  created_at timestamptz not null default now(),
  primary key (actor_id, key)
);
```

- Authenticate and authorize every attempt. Acquire a nonblocking transaction-scoped lock on actor and key to implement the in-progress response. In the domain-write transaction store the fingerprint (method, canonical resource including path parameters, validated payload), response status and result reference. Replay must apply current visibility and permissions before returning any data. Rollback releases the lock and leaves no reserved key.
- A repeat with the same key and the same request returns the original result subject to current visibility with `Idempotent-Replay: true`.
- The same key with a different request is 422 `invariant_violated`, reason `idempotency_key_reused`.
- A repeat while the first is still running is 409 `conflict`, reason `request_in_progress`.

The web app sends a key per form submission, which removes double-submit duplicates on poor connections.
State-style writes (stances, involvements, evaluations) are already idempotent and ignore the header.

## Phase C — API keys

```sql
create table api_keys (
  id uuid primary key, person_id uuid not null references people(id),
  name text not null, prefix text not null unique,        -- shown in lists: 'ipx_3f9a2c'
  key_hash text not null,                                  -- SHA-256 of the full key
  scopes text[] not null,
  created_at timestamptz not null default now(),
  last_used_at timestamptz, expires_at timestamptz, revoked_at timestamptz
);
```

- Format `ipx_<prefix>_<secret>`: a recognisable prefix (secret scanners can match it), shown once at
  creation. Sent as `Authorization: Bearer ipx_…`; the session middleware tells the two kinds apart by the
  prefix and never queries sessions for a key or keys for a session token.
- Scopes: `read` (public data plus the owner's own), `write:signals`, `write:content`. A key never has
  moderation or account-management power, whatever its owner's role.
- Requests made with a key act as the owner (attribution stays honest) and are marked in the ledger payload
  (`via: "api_key"`), so automated contributions are distinguishable from manual ones.
- Limits: policies `api.read` and `api.write` per key in [03](03-rate-limiting.md)'s catalogue, plus a daily
  quota; usage counters per key per day for the owner to see.
- Endpoints: `GET /v1/me/api-keys`, `POST /v1/me/api-keys`, `DELETE /v1/me/api-keys/:key`. Creating a key
  requires a verified e-mail and, when enabled, a recent second factor.
- Public reads stay possible without a key (the archive is a public good), within the anonymous limits.

A **typed client** generated from `ENDPOINTS` (`packages/client`: fetch-based, no runtime dependency) replaces
the hand-written modules in `apps/web/src/api` and is the reference client for integrators (roadmap P1-7).

## Phase D — Open data

- A weekly job exports the **public facts**, and only those: no accounts, e-mail addresses, sessions, security
  events, reports, internal notes, or anything hidden, held or redacted. Derived data is excluded, because it
  can be recomputed and must not be mistaken for ground truth.
- Format: one compressed JSON Lines file per table plus a manifest with schema version, row counts, checksums
  and the licence; stored in object storage; listed by `GET /v1/exports`.
- Verify which public identifiers can be redistributed. Apply the approved
  [deleted-account credit policy](launch-legal-review.md#attribution-after-deletion) to each revision.
- Q60 selects CC BY 4.0 for database rights held by Ideaproxima. Identify the
  archive, snapshot, source, changes and licence in the manifest. Under Q55,
  separately carry [LIC-01](launch-remediation.md#lic-01) credit, source, licence,
  changes and exceptions for original public writing. Verify the rights holder
  and clear personal data separately before publishing any files.
- Under [Q58](launch-legal-review.md#third-party-material), keep quotations outside
  the contributor’s CC BY grant. Test an excerpt that loses its critical context
  when exported. Omit uncleared text or withhold the record if inseparable.
- The yearly archival snapshot (roadmap P3-18) is one of these exports deposited with a long-term archive.

Webhooks and OAuth for third-party applications are deliberately out of scope until someone needs them.

## Phases

| Phase | Scope                                                                                        | Days |
| ----- | -------------------------------------------------------------------------------------------- | ---- |
| A     | Freeze checklist verified, baseline and compatibility test, deprecation mechanism, changelog | 2–3  |
| B     | Idempotency keys, web app sends them                                                         | 1–2  |
| C     | API keys, scopes, limits, usage; generated typed client                                      | 3–4  |
| D     | Open-data export job and index                                                               | 2–3  |

## Verification

- The compatibility test fails on a deliberately breaking fixture and passes on an additive one.
- Idempotency: sequential replay, concurrent duplicates (`npm run test:pg`), key reuse with another body.
- Keys: scope enforcement per endpoint (a table-driven test over the catalogue), revocation takes effect
  immediately, a key never reaches a moderation endpoint.
- An export contains no private column and no hidden subject (a test that seeds both and inspects the files).
- [EXP-01](launch-remediation.md#exp-01) verifies database and item attribution separately.
- `npm run check`, `npm run test:pg`.

## Decisions for the owner

1. Decision 14 approved the 2026-12-27 freeze. The launch decision remains separate.
2. Q55 and Q60 select CC BY 4.0 for original public text and applicable
   [database rights](launch-legal-review.md#database-rights). Confirm the eligible
   fields, rights evidence and release separately before exporting.
3. Whether API keys are self-service (default) or granted on request at first.

## Implementation notes

### Step 40 · Phase A · 2026-12-27

Local `main` began at `128ba86372a9df7ffcb306978514ee380b622f29`. Verified all 39 Done rows
against their commits with `git blame` and `git log`. Checked Step 39's handoff, [game-day report](game-day.md)
and [k6 results](../../../load/results/step-39-k6.json), including 24 failures in 324 browse requests.

**Decision 14.** The owner approved freezing all 111 existing operations on 2026-12-27 with the
existing visibility flags, including operations outside the web interface. [ADR-31](../architecture.md#adr-31-the-frozen-v1-contract)
records the promise. The [snapshot](../../../packages/contracts/baseline/v1.json) matches the generated
OpenAPI at the starting commit byte for byte. SHA-256
`e2c0a19dd5afb3b5f67dc04c440560745c1d03bd234c8cee69f04aa53cea8974`.

| Checklist item          | Status                          | Evidence on main                                                                                                                                                                                                                                                                  |
| ----------------------- | ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Activity                | Merged                          | `Activity.subject.hidden` and nullable `label` resolve at read time. The shared `activityPayload` allow-list filters new and legacy payloads. Visibility and upgrade tests cover hidden prose.                                                                                    |
| Errors                  | Merged                          | `Error` declares optional `requestId`, required `details.reason` and coded issues with path, message and params. The HTTP mapper supplies the request ID.                                                                                                                         |
| Rate limits             | Merged                          | Shared 429 response with typed details and required `Retry-After`. The two rate-limit headers are optional. Catalogue policies resolve against the domain table.                                                                                                                  |
| Registration            | Merged                          | Challenge, versioned terms, age confirmation and locale are represented. Required proof and confirmations depend on configuration.                                                                                                                                                |
| Language and moderation | Merged with owner clarification | Content carries language. Hidden subjects use `hidden` or omission, redacted fields use `redacted` and decisions have separate records. Plan 07 shipped no literal `moderation` property. The owner accepted this mapping.                                                        |
| Catalogue and telemetry | Merged                          | Each operation declares limits and resolves `mutates`. The public telemetry POST is non-mutating and has its own budget.                                                                                                                                                          |
| Pagination and graph    | Merged                          | Seven idea collections (claims, arguments, relations, involvements, initiatives, revisions and stages), claim evidence and arguments, argument replies and profile involvements page with cursors. Topics remain a cached array by design. Graphs report truncation at 500 nodes. |
| Viewer                  | Merged                          | Public idea detail excludes the viewer. Member `GET /v1/ideas/:idea/viewer` is private and no-store.                                                                                                                                                                              |
| Search                  | Merged                          | `SearchQuery` supports kind and language and requires kind for continuation. `SearchResults.nextCursors` covers idea, claim, argument, source and person.                                                                                                                         |

**Catalogue review.** Compared all 111 operations across the eight tags with the hand-written API
modules, page and component calls, account download, links, provider redirects and telemetry beacon.
The review included uses beyond direct web calls.

| Area       | Operations reviewed | Web and independent client uses                                                                                                                       |
| ---------- | ------------------: | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Catalog    |                  12 | Index and health for discovery and probes. Locales and vocabulary for clients without the bundled dictionaries. Topic translation for administration. |
| Identity   |                  39 | The identity provider returns through the callback. Session tokens support non-browser clients.                                                       |
| Ideas      |                  13 | Detail and private viewer are fetched separately.                                                                                                     |
| Knowledge  |                  14 | Standalone source registration supports reuse. The web can embed a source with evidence.                                                              |
| Signals    |                   8 | The web uses state writes and reads. An identical evaluation is a no-op.                                                                              |
| Graph      |                   4 | Relation lists and traversal serve different navigation needs.                                                                                        |
| Practice   |                   5 | Direct initiative lookup complements the web's paged idea view.                                                                                       |
| Discussion |                  16 | External notices support staff intake. Aggregate moderation statistics support transparency.                                                          |

Compared the 325 distinct schema property names against TypeScript and TSX source tokens as a
cross-check. A name match alone cannot establish usage. The 29 absent names include indirect
values such as the challenge signature, audit and lifecycle metadata, statistics, vocabulary
metadata, quota periods and per-kind cursors. The web uses only the first grouped search page.
Retained these fields for protocol, history and independent readers. No removal was proposed.

**Implementation.** The compatibility check resolves local references on each side and compares
requests from old to new and responses from new to old. Fixtures cover removed or renamed
operations, required inputs, changed types, enum direction, nullability, missing fields, status
and header removal, and additive routes and optional inputs. The existing web HTTP reader
accepted `{ ok: true, extra: 1 }`. The strict telemetry decoder from the starting revision rejected
it. Closed responses reject added properties. Open responses allow compatible fields. The check
is specific to the builder's schema vocabulary. Review semantic changes and custom refinements manually.

`packages/contracts/src` supplies endpoint and field notices. The API indexes them once at startup,
including references, and exposes both date headers through CORS. No live operation is deprecated.
`scripts/docs` and `scripts/generate-api-docs.ts` produce the reference and [release deltas](../../developer/api-changelog.md).
API tests cover compatibility, freshness, headers and CORS. The web reader fixture is in `apps/web/test/lib.test.ts`.
Updated the repository rules, agent guides, roadmap, developer and user guides.

**Checks.** The initial working-tree check passed typechecking and lint and stopped at Prettier on
the pre-existing plan 08 spacing edit. Kept that edit and the untracked local skills out of the
staged export. `npm run docs:api` reproduced the approved OpenAPI. After correcting the changelog
fixture's shared array and the CORS header expectation, `npm run test:pg -- --maxWorkers=4` passed
445 tests on isolated PostgreSQL 17.12. On the clean index export, `npm run check` passed typechecking,
lint, formatting, documentation links, locale checks, tests and both builds. PGlite passed 439 tests
with six PostgreSQL-only skips. Each full suite exercised and contract-checked all 111 endpoints.

**For Step 43.** The frozen 429 response has a closed `error.details.policy` enum. It currently
comes from all domain policy names. Adding internal key budgets must preserve the response vocabulary
for existing clients. Review the wire representation before adding those policies.

**Launch blockers and next step.** API-1 has no remaining freeze blocker. API-2 and SEC-13
remain for Steps 42 and 43. All nine [game-day issues](game-day.md#open-issues) carry forward.
Step 39's missed growth budgets, consecutive weekly restore evidence,
provider and CDN verification, on-call assignment and human alert delivery still need review.
Legal text, contact details, licence and publication decisions remain with the owner. Native sign-off
remains outstanding for beta translations. This freeze grants no launch or rollout approval.
Next is Step 41, plan 14, the single launch-readiness review with `prompts/api/14-launch-readiness-prompt.md`.
The owner decides whether to launch after the report. Steps 42–47 require a recorded launch date.
