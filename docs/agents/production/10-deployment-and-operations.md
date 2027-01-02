# 10 — Production deployment and operations

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/10-deployment-and-operations-prompt.md`.

| Status     | Phases A–F done. Step 39 completed 2026-12-26. Growth budgets missed. See [open game-day issues](game-day.md#open-issues).                               |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | Every application step before it (steps 1–32): it deploys, observes and stresses what plans 01–09 and 13 build; phase F also the translations of step 38 |
| Unblocks   | The launch                                                                                                                                               |
| Size       | 6 sessions (steps 33–37 and 39) · 13–19 engineer-days                                                                                                    |

## Outcome

A release is one reviewed, repeatable procedure; the data can be restored and that has been proven; the people
on call learn about a problem from an alert, not from a user; and the legal minimum for operating a public
service worldwide is in place ([audit](api-audit.md): OPS-6, OPS-7, OPS-8, PRIV-3; roadmap P0-3).

## Target topology

```text
 readers ─▶ CDN / WAF ─ TLS, HTTP/3, versioned static assets only, flood and bot rules
               │
               ▼
        load balancer ──▶ api × N       stateless: web app + /v1          ┐ one image,
                          worker × M    jobs: mail, metrics, moderation   ┘ two commands
                          inference × K llama-server, private network only  (plan 08)
                               │
          PostgreSQL primary ── point-in-time recovery, automated backups ──▶ replica (when triggered)
          object storage      backups, exports, model files
          mail provider       SMTP or API
          (Valkey/Redis)      only when the rate-limit store needs it (plan 03, phase D)
```

Start in one region. Under [Q80](launch-infrastructure.md#public-delivery-options)
all live reads and writes reach the origin. Measure international performance with
only static assets cached. A second region remains a separate decision.

### Stages

| Stage                     | Compute                                                                     | Database                                            | Notes                                                 |
| ------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------- | ----------------------------------------------------- |
| Launch (≤ 10,000 monthly) | Size API, worker and both models together under load                        | PostgreSQL 17 under Q78 with point-in-time recovery | Prove capacity, recovery and peak monthly cost        |
| Growth (~100,000)         | API × 2–3 (2 vCPU, 2 GB), worker × 1–2, one 8-core, 16 GB inference machine | 4–8 vCPU, 16–32 GB, one replica, a pooler           | Rate-limit store on PostgreSQL                        |
| Large (~1,000,000)        | API × 4–6 autoscaled, workers × 3–4, one GPU inference node                 | 16+ vCPU, 64 GB, two replicas, partitioned ledger   | Valkey for limits; consider a second region for reads |

Order of magnitude for running costs, which vary three- to five-fold between budget and hyperscale providers:
tens of dollars a month at launch, a few hundred at growth, low thousands at large. Sizes come from the
capacity model in [09](09-read-scalability.md) and the inference sizing in [08](08-ai-moderation.md); replace
them with measured values.

### Platform

The application is twelve-factor already (configuration from the environment, stateless processes, one image),
so the platform is a choice, not a constraint:

- **Launch reference: one virtual machine with Docker Compose and Caddy** for TLS, plus PostgreSQL 17.
  Q78 supersedes the managed-only assumption in the historical notes below. Qualify managed or
  self-managed service under [DB-01](launch-remediation.md#db-01) within the overall
  [USD 50 monthly budget, up to USD 60 for a material improvement](launch-infrastructure.md#conditional-budget).
- **Growth:** a managed container platform (any of the mainstream ones) running the same image with separate
  `api` and `worker` services. Moving there is configuration.
- **Kubernetes:** only with a team to operate it.

Deliverable: `deploy/` with `compose.production.yml` (api, worker, inference, Caddy; the database is
external), a `Caddyfile`, an example environment file listing every secret, and `deploy/README.md`.

## Work

### A. Release pipeline

- CI builds the image once per commit on `main`, tags it with the commit SHA (and the version on a tag), and
  pushes it to a registry (GitHub Container Registry). The commit is baked in (`APP_COMMIT`, plan 01).
- A release workflow, triggered manually with an image tag: back up → run `migrate.js` and `seed.js` (the
  existing release step) → roll `worker` → roll `api` one instance at a time, waiting for `/readyz` → smoke
  test (the checks CI's stack job already has, against production) → on failure, roll back to the previous
  tag.
- **Migrations must be compatible with the previous release** (expand, migrate, contract): add columns and
  tables first, switch code, remove old structures in a later release. A rollback then never needs a down
  migration. Add this rule to the developer guide and to the migration recipe.
- The CI stack job runs the production compose file with separate `worker` and inference stand-ins, so
  multi-process behaviour is tested on every change (OPS-8).
- **Releases must not break open tabs (WEB-5).** Every build replaces the content-hashed chunks under
  `/assets/`, so a tab opened before a release, or a request that reaches an old instance during a rolling
  release, can ask for a chunk that no longer exists. Three measures together:
  1. The image also carries the previous release's `assets/` (the release build copies them from the previous
     image tag into the new build's `dist/assets/`; hashed names never collide), so both versions' chunks are
     served during and after a release. Chunks older than two releases are dropped.
  2. The web app listens for Vite's `vite:preloadError` event and reloads the page once (guarded by a flag in
     `sessionStorage`, so a real failure cannot loop), which picks up the new `index.html`.
  3. `index.html` and every server-rendered page stay `no-cache` or short-lived (plan 09's classes), so no
     cache serves an old shell that points at removed chunks.

  A test builds twice, serves the second build with the first build's chunks present, and loads a lazy route
  from a page of the first build; another forces a chunk 404 and asserts exactly one reload.

  Q81 requires [WEB-01](launch-remediation.md#web-01) before public packaging.
  Keep frontend source maps local. Verify both original builds and both
  combinations of their assets before rolling either direction.

### B. Observability stack

- Metrics: Prometheus-compatible scraping of `api`, `worker`, `llama-server` and PostgreSQL (through a standard
  exporter), into a hosted or self-hosted backend. Dashboards kept as code in `deploy/dashboards/`: traffic and
  latency by route, errors, database, jobs, rate limits, moderation.
- Send sanitized JSON logs to a restricted collector. Remove unnecessary user IDs.
  [Q71](launch-legal-review.md#private-operational-logs) requires automatic deletion of routine
  private request and error logs across copies after 14 days. Preserve anonymous aggregate
  statistics and legally required records. [Verify before launch](launch-remediation.md#ret-09).
- Alerts, kept as code in `deploy/alerts/`:

  | Alert                   | Condition                                                                                                          |
  | ----------------------- | ------------------------------------------------------------------------------------------------------------------ |
  | Availability            | Monthly read error budget burn on `/v1` at 99.5% initially and 99.9% longer term                                   |
  | Latency                 | p95 above budget for 10 minutes                                                                                    |
  | Errors                  | 5xx above 1 % for 5 minutes                                                                                        |
  | Readiness               | Any instance not ready for 2 minutes                                                                               |
  | Jobs                    | Oldest pending job above 5 minutes; any failed job                                                                 |
  | Mail                    | `mail.send` failures above 5 % for 30 minutes (verification and recovery depend on it)                             |
  | Web                     | Browser error reports for a release above twice the previous release's rate ([13](13-public-web.md))               |
  | Moderation              | A critical case older than 4 hours; assessment queue above 60 s; circuit breaker tripped; overturn rate above 10 % |
  | Abuse                   | `net.requests` rejections or registrations above 5× the weekly norm                                                |
  | Database                | Connections above 80 %; replication lag above 30 s; disk above 75 %                                                |
  | Backups                 | Newest verified backup older than 26 hours                                                                         |
  | Certificates and domain | Expiry within 14 days                                                                                              |

- An uptime probe from outside the hosting provider, hitting the home page and `/v1/health`.

### C. Backups that are known to work

- Automated database maintenance and verified point-in-time recovery, 14 days or more.
- A nightly logical dump (`pg_dump --format=custom`) encrypted and copied to object storage at a **different
  provider or region**. Q74 on 2026-12-31 requires 30 daily copies and no monthly
  full backups. [RET-12](launch-remediation.md#ret-12) must replace the Step 35
  monthly retention and prove expiry across copies before launch.
- **A weekly automated restore drill**: restore the newest dump into a scratch database, run
  `rebuild-metrics` and `rebuild-search`, then verify: migration state, row counts within tolerance of
  production, the history-guard triggers exist, a sample of ideas renders through the API. The drill's success
  is the "backups" metric the alert watches. An unrehearsed backup is not a backup.
- **A restore never resurrects a deleted account.** Maintain an encrypted, access-controlled erasure journal outside the primary failure domain from each committed erasure, with a verified replication watermark. Before admitting traffic after recovery, reconcile to the last acknowledged erasure, then replay missing erasures idempotently. If continuity cannot be established, keep the restored service isolated. The drill includes one such erasure and
  checks it. Remove expired private data and verify post-snapshot invalidations
  before reopening. The privacy notice states how long backups keep data of deleted accounts (at most the longest
  backup retention).
- On an isolated staging restore with the primary unavailable, recover to a known recent transaction using point-in-time recovery. Record the latest recovered transaction and elapsed time through erasure replay, rebuilds and the smoke test. A nightly dump alone cannot establish a five-minute data-loss objective.
- Recovery objectives confirmed by the owner at Step 35: lose at most 5 minutes of data, be back within 4 hours.
- The archive is meant to outlive the platform (roadmap P3-18): once a year, publish a snapshot of the public
  facts to a long-term archive. Planned with the open-data work in [12](12-public-api.md).

### D. Security of the supply chain and the runtime

- Dependency updates by a bot, weekly, grouped, respecting the documented pins; `npm audit` fails CI on high
  severity; a scheduled image scan; a software bill of materials attached to each image; secret scanning;
  GitHub Actions pinned by commit.
- Apply the [Q76 dependency deadlines](../../developer/developer-guide.md#dependency-policy)
  and immediate containment rule. Verify [DEP-01](launch-remediation.md#dep-01)
  before launch, including all [recorded findings](launch-risks.md#dependency-verification).
- Runtime: the container already runs as an unprivileged user; add a read-only root filesystem, dropped
  capabilities, memory and CPU limits, and network rules so that only `api` is reachable from the load
  balancer and the inference and internal ports are reachable from nowhere else.
- Edge: HSTS (preload once stable), TLS 1.2 or newer, the WAF rules that implement layer L0 of
  [03](03-rate-limiting.md), `TRUST_PROXY_HOPS` or `CLIENT_IP_HEADER` set to match the edge exactly, and the
  `CachePurger` adapter of [09](09-read-scalability.md) for the chosen CDN's purge API, so content hidden by a
  moderator is purged. Measure hide-to-purge time with synthetic content on isolated staging.
  Keep HTML and API caching off at public launch even after the drill. Bypass shared-cache
  lookup and storage for requests carrying Cookie or Authorization. Do not cache per-identity rate-limit
  headers or Set-Cookie. Verify with anonymous, member and moderator requests in both cache-fill orders.
- Secrets live in the platform's secret store; a rotation runbook covers the database password,
  `SECRETS_KEY`, `RATE_LIMIT_KEY_SECRET`, `CHALLENGE_SECRET` and mail credentials.
- A `security.txt` and a short vulnerability-disclosure policy.

### E. Runbooks and compliance

Runbooks in `docs/developer/runbooks/`, each one page, each rehearsed once: deploy and roll back; database
failover and restore; a spam or abuse wave; the moderation model down or misbehaving; a legal removal or
erasure request; a suspected account or key compromise; secret rotation; mail delivery failing.

Compliance documents: a **data map** in the operations guide (every table and log that holds personal data,
what it holds, why, for how long, and which job enforces the period), which plan 14 checks; and the retention
jobs that are still missing. The terms, privacy notice and contact page already exist as skeletons, written
by [13](13-public-web.md) at step 32; this phase checks that the privacy skeleton names every item of the data
map.

Compliance, as far as engineering can take it (the texts and the legal judgement are the owner's):

| Topic                                    | In place after this program                                                                                                                                                                                    | Owner decides                                                                         |
| ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| Privacy (GDPR and similar laws)          | See plan 04 export and erasure. Targets include hourly ended session cleanup, 90-day events, seven-day network identifiers, 7–30 days for jobs and minutes for rate-limit keys. Verify using RET-03 to RET-05. | Privacy notice; processors and their agreements                                       |
| Cookies                                  | Only the strictly necessary session cookie; no analytics, no third-party scripts                                                                                                                               | Whether to add privacy-respecting analytics                                           |
| Platform regulation (EU DSA and similar) | Reporting, statements of reasons, appeals, public statistics (plan 07); disclosure of automated moderation (plan 08)                                                                                           | Legal representative and contact points; terms                                        |
| Child-safety material                    | Zero-tolerance reason code, immediate hide, evidence preservation runbook                                                                                                                                      | The reporting duty in the operating jurisdiction                                      |
| Licences                                 | The mechanism to record acceptance (plan 04)                                                                                                                                                                   | Code licence; contribution licence (questions 12, 25)                                 |
| Reachability                             | No third-party fonts, scripts or CAPTCHAs; self-hosted everything on the request path                                                                                                                          | Hosting and mail providers that reach each target country; data-residency obligations |

### F. A game day before launch

Run the load test of plan 09 against the production layout, then rehearse failures while it runs: kill an API
instance, kill the worker, stop the inference service, fail the database over, restore from backup into a
fresh environment. Each must end with the documented alert firing and the runbook working. Record the results.

## Phases

| Phase | Scope                                                                                    | Days |
| ----- | ---------------------------------------------------------------------------------------- | ---- |
| A     | `deploy/`, image publishing, release workflow, multi-process CI, release-safe web assets | 3–4  |
| B     | Dashboards, alerts, uptime probe                                                         | 3–4  |
| C     | Backup jobs and the automated restore drill                                              | 2–3  |
| D     | Supply-chain and runtime hardening, edge configuration                                   | 2–3  |
| E     | Runbooks, retention jobs, the data map                                                   | 2–3  |
| F     | Game day and its report                                                                  | 1–2  |

## Verification

- A release and a rollback performed end to end on a staging environment from the workflow alone.
- The restore drill has passed three consecutive weekly runs.
- Every alert has been made to fire once, deliberately, and reached a person.
- The game-day report exists and every failed expectation has an issue.

## Documentation to update

`docs/developer/operations.md` (it becomes the entry point to `deploy/` and the runbooks),
`docs/agents/architecture.md` (ADR-19 extended: production layout and the compatibility rule for migrations),
`docs/agents/roadmap.md` (P0-3), `README.md`.

## Decisions for the owner

1. Hosting, CDN and mail providers (each must reach the target countries).
2. Recovery objectives and the availability target.
3. Who is on call, and through which channel alerts arrive.
4. The legal texts and the licences.

## Implementation notes

### Step 33 · Phase A · 2026-12-23

Started on local `main` at `00be918460e0a8b351e078c20399d753ca2be433`. Rows 1–32 were Done and matched
local history. Checked Step 32's public pages, telemetry tests and cross-browser projects. The baseline
`npm run check` passed typechecking and lint and stopped at Prettier on the existing plan 08 spacing edit.
That edit and the three untracked local skill files stayed outside this commit.

**Decision 12.** The owner approved provisional assumptions for rehearsal on one Compose VM with
managed PostgreSQL, a five-minute data loss objective, four-hour recovery and 99.9% monthly availability.
These targets remain unproven. Hosting, CDN, mail, the on-call person and alert channel remain open.
The owner retains publication, deployment, legal and licence decisions. No production service was contacted.

**Delivery.** [CI](../../../.github/workflows/ci.yml) already exercised a separate worker in local Compose.
The new stack job runs [the production layout](../../../deploy/README.md) with a PostgreSQL 17 overlay,
Caddy on loopback and two private inference stand-ins. It checks production port declarations and actual
container bindings. Only Caddy published a port. Both internal metrics checks succeeded, the worker reached
both model stubs and public `/metrics` returned 404. The model files and embedded templates matched
`npm run models:verify`. The real pinned server image contains the verification and health probe tools.

The root Dockerfile labels the commit. The publishing job loads the tested artifact after all jobs pass,
tags by SHA on main and aliases that SHA on a version tag. The [release workflow](../../../.github/workflows/release.yml)
uses a protected, dedicated host runner. Both workflows parsed and Bash syntax checks passed for the new jobs.
Local verification ran the shared release function with local images. Hosted Actions, registry publication
and pull, live TLS and production deployment were outside the local authorization.

**Release rehearsal.** Two Docker builds of this working tree used different release identifiers (40 zeroes
and the starting SHA). The release host combines original images at rollout because the previous deployed
revision can differ from the previous CI build. It prepares the reverse pair before migration, with no
recursive copy of older assets. The table records local Docker image IDs from the final
`node deploy/rehearse.mjs` run on Docker Desktop with Compose 5.5.0.

| Image                                           | Local image ID                                                            |
| ----------------------------------------------- | ------------------------------------------------------------------------- |
| Previous build                                  | `sha256:777f8ed8bb3754fa8ee01ba8605559f3e51d3b8e7bdca773a388bab213d3fa5d` |
| Candidate build                                 | `sha256:0c92a9689ad3472f623360ace514e36c58f674255ba723a5d6255f6402a56d48` |
| Released candidate with previous chunks         | `sha256:32d03c9719358815ab7e6c8da27f6143574411bff7cf67ee2e80c5159604782a` |
| Deliberately broken release                     | `sha256:e5ac71c0f40eb411cbe539b7befa58614d3ec55e0586c870dce091ffc1e9a641` |
| Restored candidate with failed release's chunks | `sha256:f177a221442ba0c20dd741da334cecb97594a16ef07df6e385167728ab13064b` |

Each attempt took a custom dump and listed its contents, checked the model services, ran `migrate.js` and
`seed.js`, waited for the worker and API health checks in order and tested through Caddy. Smoke covered
liveness, readiness, database health, v1, idea list, HTML and entry script. The worker check found completed
session purge, job purge and metric reconciliation. Demo content was seeded only in the temporary project.
The single API can interrupt requests during replacement. The dump listing provides no restore evidence.
Phase C owns the verified recovery drill.

The failure fixture added a table in an image-only migration and broke the HTML root. Smoke rejected it.
Automatic rollback returned both processes to the candidate build and repeated smoke successfully with
the fixture table still present. The old readiness comparison would have rejected the upgraded database.
`apps/api/src/http/probes.ts` now accepts only the explicitly supplied newer timestamp and hash on rollback
and requires its own migration too. Tests cover missing and mismatched heads. The developer guide and ADR-19
record expand, migrate, contract. The operations guide, root README and roadmap P0-3 link to deployment.

**Open tabs.** Chromium loaded `AboutPage-Be3UeWIv.js` from the first tab after release. After rollback
tabs from both builds loaded their lazy routes, including `AboutPage-BUvqaXIz.js`, without a new document.
Two consecutive chunk 404s produced exactly one reload through the guarded listener in `apps/web/src/main.tsx`.
The shell revalidated and the demo idea preview retained its 30-second shared cache lifetime. The rehearsal
exited zero. Disposable containers, volumes and local test image tags were removed.

**Checks.** `npm run check` passed with only the pre-existing plan 08 edit temporarily excluded from
Prettier. The ignore file was restored byte-for-byte. PGlite passed 409 tests with six PostgreSQL-only
skips. `npm run test:pg` passed all 415 on isolated PostgreSQL 17.12. Each full run exercised and
contract-checked all 111 endpoints. No contract or schema change was needed.

The first `npm run test:e2e -- --retries=1` run had a Firefox home navigation timeout that passed on retry
and a repeated Firefox navigation failure to `/account` after federated signup. The full rerun on fresh
ports passed all 359 checks without retries (Chromium 101, Firefox 97, desktop WebKit 97, phone WebKit 64).
The sampled idea route transferred 159.8 KiB of JavaScript in English and 159.9 KiB in Russian against
the 160 KiB limit.

**Next eligible step.** Step 34, plan 10 phase B, uses GPT-6.2 Sol at medium reasoning effort with
`prompts/api/10-deployment-and-operations-prompt.md`. Confirm a planned test receiver with the owner
before delivering an alert. Record delivery evidence. The operational on-call assignment remains open.

### Step 34 · Phase B · 2026-12-23

Started on local `main` at `1685c05791f9fc8685bf3d712d3decedd0e03905`. Verified that rows 1–33
were Done and matched their phase commits in local history. Step 33's production layout, smoke and
rollback code and readiness tests were present. The local plan 08 spacing edit and three local skill
files were preserved outside this phase.

**Decision 12.** The owner approved an isolated local webhook inbox for the test. The on-call assignment,
production receiver and providers remain open. The 99.9% availability target remains the Step 33
provisional target.

**Delivery.** The [monitoring guide](../../../deploy/observability/README.md) links the Compose overlays,
Grafana dashboard and alert rules and documents every trigger. The read burn threshold is 14.4× in
both the five-minute and one-hour windows. Read, search and write p95 budgets come from plan 09.
Mail counts retry and terminal failure attempts. The browser comparison uses an operator-maintained
release pair and accepted report rates. Private moderation metrics reuse the breaker's last-50
review calculation and expose the oldest undecided critical case. Database disk, replica lag and
domain expiry come from provider inputs. The verified-backup alert expects the capture timestamp of a
backup that passed its automated restore verification. Phase C supplies that writer.

| Alert delivery evidence | Observation                                                                                  |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| Scenario                | Isolated uptime project with home probe success `1` and health probe success `0` on HTTP 503 |
| Alert                   | `PublicEndpointUnavailable`, `severity=page`, `environment=step34-test`, `status=firing`     |
| Instance                | `http://fixture:8080/v1/health`                                                              |
| Alertmanager receiver   | `on-call`, configured to the private test inbox                                              |
| Firing start (UTC)      | `2026-12-23T14:56:52.960Z`                                                                   |
| Webhook received (UTC)  | `2026-12-23T14:57:22.965Z`, HTTP `204`, fingerprint `18eace80335f3574`                       |

The timestamp labeled `startsAt` in the received notification is Prometheus's firing start, after
the two-minute hold. The rehearsal asserted exactly one alert in the payload. No ports were published
by the probe, Prometheus, Alertmanager or inbox. This verified the webhook path in a local rehearsal.
Production-provider reachability, paging a person and live certificate and registrar signals remain
deployment and game-day checks.

**Origin smoke.** The built candidate with PostgreSQL 17 and private inference stand-ins passed
`node deploy/observability/verify-origin.mjs ipx-step34:candidate`. All seven scrape targets were up.
API readiness and exporter database health each returned `1`. The least-privilege exporter reported a
connection ratio of `0.08` on the final run, the provider fixture produced a disk ratio of `0.25`, and the empty critical
queue produced an age of `0`. Public `/metrics` returned 404. The monitoring containers and internal
processes had no port bindings. Promtool validated 26 origin rules (including seven recording rules) and
two external rules. The two local rehearsals are stack job steps in CI. Hosted CI remains unverified.

**Repository checks.** The unmodified check stopped at Prettier on the preserved plan 08 spacing edit.
`npm run check` passed with that file temporarily excluded from Prettier, and the ignore file was
restored byte-for-byte. PGlite passed 409 tests with six PostgreSQL-only skips. `npm run test:pg`
passed all 415 tests against an isolated PostgreSQL 17 container. Both full runs exercised and
contract-checked all 111 endpoints. There was no interface or contract change.

**Next eligible step.** Step 35, plan 10 phase C, uses GPT-6.2 Astra at high reasoning effort with the
same prompt. Confirm the recovery objectives and isolated backup and PITR test facilities with the owner.

### Step 35 · Phase C · 2026-12-23

Started on local `main` at `2c248fd5a780263cd765a4bac310d2bd9c1657bc`. Confirmed rows 1–34 were Done
and matched the phase history. Checked the Step 34 delivery notes, private monitoring overlay, textfile
collector and 26-hour verified-capture alert. The unmodified baseline passed typechecking and lint and
stopped at Prettier on the existing plan 08 spacing edit. Preserved that edit and all three local skill files.

**Decision 12.** The owner confirmed a five-minute loss window and four-hour recovery objective and
approved synthetic data on local Docker with PostgreSQL 17, MinIO, separate storage and removal of the
disposable primary. No production service was contacted. The 99.9% availability target remains provisional.

**Delivery.** [Recovery jobs and operator instructions](../../../deploy/recovery/README.md) include a nightly
encrypted custom dump, 30 daily and 12 monthly retention, a weekly independent drill and the Step 34
metric writer. Verification also runs every night because a weekly-only success would age past 26 hours.
Only the verified object's original capture timestamp is published. The weekly job also runs the
[CI outage rehearsal](../../../deploy/recovery/rehearse.mjs) so it always exercises a post-backup deletion.
The [stack job](../../../.github/workflows/ci.yml) runs the retention check and rehearsal.

The worker and operator reserve an encrypted record before the erasure transaction commits and acknowledge
it after commit on independent storage. This is a retry-safe exception to the usual no-I/O transaction
guidance. A savepoint cannot acknowledge a deletion. A retry can complete a missed receipt using the
committed log. The [journal command](../../../apps/api/scripts/erasure-journal.ts) verifies the entire
acknowledged set, including the restored database log, and reconciles active credentials in batches of 500.
Unknown commit outcomes keep recovery closed. The production worker requires both mounts. Local Compose
and the browser fixture opt into local-only erasure. ADR-19, P0-3, the deployment, monitoring and operations
guides, root README and [privacy skeleton](../../user/privacy.md) record the change.

**Measured recovery.** The final local `node deploy/recovery/rehearse.mjs ipx-step35:tools` used candidate
`sha256:6487289222a31b09616c6659d398b72ed148a00dddfd24d1627cf014bb979925` and recovery tools
`sha256:7a329feb7791c3a2b302d1ec2707ae644b662bc9aafea9879120ccc026e2fe53`. The rehearsal took
`pg_basebackup`, confirmed archival through marker 896 in WAL file `000000010000000000000004`,
then stopped and removed the source container and its data volume before either restore.

| Observation                                    | Result                                                                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Encrypted dump capture and metric              | 2026-12-23 15:17:17.896 UTC, `ipx_last_verified_backup_timestamp_seconds 1798039037`                                                                                                       |
| Last recovered transaction                     | XID 894, committed 2026-12-23 15:17:18.413 UTC, matched by restored xmin and commit time                                                                                                   |
| Primary stopped                                | 2026-12-23 15:17:22.249 UTC                                                                                                                                                                |
| PITR loss window                               | 3.836 s to primary stop, within 300 s. Later marker 896 absent. The intervening account erasure was replayed                                                                               |
| PITR elapsed                                   | 12.056 s from issuing stop through physical restore, replay, rebuilds, API smoke, final reconciliation and cleanup, within 14,400 s                                                        |
| Independent logical restore                    | 16.067 s including fetch, verification, cleanup and retention. That capture was 4.353 s old at stop on this fixture                                                                        |
| Both restores before replay                    | Exact counts of 6 people, 6 accounts, 7 ideas, 9 revisions, 105 activities, 67 evaluations and 0 erasure rows. All 31 migration hashes and timestamps and 23 enabled history guards passed |
| Both restores after replay                     | 1 acknowledged, 1 replayed, 0 on retry. Account gone, person deactivated, exactly 1 deletion activity. Metrics for 7 ideas, search for 24 subjects, readiness and 3 idea details passed    |
| Watermark before outage and on both recoveries | `45cdba854debfe9adb40905bfc5f3ad80030824dcd4f48a6773852ee323d270f`                                                                                                                         |
| Negative drills                                | Corrupt encrypted download failed authentication. Missing journal entry failed reconciliation. Neither emitted a verified timestamp                                                        |

These are forced point-in-time boundaries on the demo dataset. The operator chose a point before the
deletion even though WAL included the later marker. The times exclude incident detection and switching
traffic. The logical dump age in this rehearsal cannot establish the five-minute objective for nightly dumps.
The first logical restore stopped before verification. Setting the scratch client role explicitly fixed it.

**Checks.** With only plan 08 temporarily excluded from Prettier, `npm run check` passed. The ignore
file was restored byte-for-byte. PGlite passed 410 tests with six PostgreSQL-only skips. `npm run test:pg`
passed all 416 tests on a disposable PostgreSQL 17 instance. Both full runs exercised and contract-checked
all 111 endpoints. No contract or schema changed. The new account test covers a failed reservation,
rollback, acknowledgement retry and a nested transaction. `node deploy/recovery/retention.test.mjs`
passed across a year boundary. The CI YAML parsed and the new stack commands passed locally.
`node deploy/observability/verify-origin.mjs ipx-step35:candidate` passed with seven private targets up.
The rehearsal containers, networks and volumes were removed.

The privacy retention text ships in the web build. The initial browser server needed the local PGlite
setting. After that fix, Firefox timed out navigating to confirm an email change and failed to navigate
to the account after federated signup. The latter also failed on a separate Firefox run, as seen at
Step 33. On fresh ports `npm run test:e2e -- --retries=2` exited 0 with 359 checks. Chromium passed 101,
desktop WebKit 97 and phone WebKit 64. Firefox passed 96 on the first attempt and federated signup on
the second retry. That intermittent navigation remains open.

**Launch evidence still needed.** The host schedule is supplied for owner installation. This local run
does not count as three consecutive weekly passes. Require evidence of those passes, managed PITR for
at least 14 days, actual cross-provider or cross-region storage, protected current receipt listings,
production-scale recovery and hosted CI. Providers, on-call, production receiver, legal text, licences,
publication and deployment remain with the owner.

**Next eligible step.** Step 36, plan 10 phase D, uses GPT-6.2 Sol at medium reasoning effort with
`prompts/api/10-deployment-and-operations-prompt.md`. Confirm the owner’s CDN choice and isolated
staging purge facilities or record missing provider evidence. Do not deploy to production.

### Step 36 · Phase D · 2026-12-23

Started on local `main` at `5588a67ef0c58b8e6b223e1f8a1ef7b89e151082`. Matched steps 1–35
against the sequence and local history. Step 35's independent restore and erasure replay are recorded
above and present in the checkout. The baseline and final live-tree `npm run check` passed typechecking
and lint and stopped at Prettier on the existing plan 08 spacing edit. That edit and the local skills
stayed outside the commit.

**Supply chain.** Weekly grouped Dependabot updates preserve the TypeScript, PGlite and Playwright
constraints. GitHub Action pins were checked against their upstream tag refs. CI gates on npm audit,
tracked-source and candidate-image secret scans, and high or critical candidate-image findings.
The Tuesday job rescans the published default-branch image with refreshed advisories. The publish
job attaches the candidate's CycloneDX SBOM by OCI subject. Version tags point at the same manifest.

`npm audit --audit-level=high` initially found a critical transitive `cross-spawn` advisory. Updating
the lockfile entry to 7.1.2 cleared the gate with one moderate and two low findings remaining. Trivy
found high or critical findings in the base image's unused npm toolchain and Alpine BusyBox packages.
Removing the runtime package managers and refreshing Alpine packages cleared the image gate. The source
and image secret scans passed. The final candidate, local image ID
`sha256:d2b501abf42c41a9befb54c7ea33d0f0aa112d6d5f365bdc8561d294a9baa8b1`, produced a
CycloneDX 1.6 SBOM with 136 components. A disposable loopback OCI registry confirmed attachment
and discovery through both the candidate and version alias at the same digest. Actionlint passed
with the existing custom runner label allowed.

**Runtime.** The reference services have read-only roots, resource limits and dropped capabilities.
Caddy keeps the bind capability needed by its upstream binary. Only Caddy publishes ports. The edge
network contains Caddy and the API, and inference is on a separate internal network. The local release
rehearsal passed port and running-container hardening assertions, warmed-tab asset continuity, the
guarded reload and rollback after the synthetic failed release. The origin monitoring check found all
seven private targets up. A loopback Caddy fixture served `security.txt` over TLS 1.2 and 1.3 with a
one-year HTTPS HSTS header. The reporting address and expiry are configured per deployment. The
[secret rotation procedure](../../../deploy/secret-rotation.md) covers the stable TOTP key and operational credentials.

**Edge and owner evidence.** The owner confirmed no selected CDN or isolated staging purge facility.
The [edge requirements](../../../deploy/edge.md) specify L0 controls, trusted origin access, the
credential bypass rules and the staging timing procedure. The worker's provider-neutral HTTPS
adapter was exercised through the existing visibility job against a warmed cache stub. The job
cleared ID, slug and sitemap entries. Member and moderator requests bypassed anonymous cache entries
in both cache-fill orders. Unconfirmed acknowledgement and transport errors remained retryable with
redacted messages. A real provider's WAF rules, client-address forwarding, cache header handling and
hide-to-purge latency remain unverified. Shared HTML and API caching stay disabled pending that evidence.

**Application checks.** Full `npm run check` passed on a clean export of the staged implementation.
PGlite passed 412 tests with six PostgreSQL-only skips and exercised and contract-checked all 111
endpoints. The phase changes
no schema, SQL or endpoint contract. Hosted CI and GHCR issuance remain unverified on this local-only
handoff. No publication or production deployment was performed.

**Next eligible step.** Step 37, plan 10 phase E, uses GPT-6.2 Sol at medium reasoning effort with
`prompts/api/10-deployment-and-operations-prompt.md`. Trace retained data to its purge job, owner and
runbook. Preserve the owner decision markers and the CDN launch evidence recorded here.

### Step 37 · Phase E · 2026-12-26

Verified the sequence and local history for Steps 1–36 from
`bcd3a81983b520f77a269c20109bb90d812e289c` on `main`. The unfiltered baseline passed typechecking and
lint, then stopped at Prettier on the existing plan 08 spacing edit. No code change was needed for
that baseline issue.

**Data map and expiry.** The [operations guide](../../developer/operations.md#data-map-and-retention)
accounts for all 48 schema tables, including four administrative tables without account fields. It lists
the current expiry or archive rule, responsible operator role and runbook for each class. It also covers
browser and memory data, diagnostics, provider copies, inference, edge caches, and the independent recovery
stores. The [privacy skeleton](../../user/privacy.md) describes the classes in user terms and retains the
existing owner marker. Private moderation evidence has no scheduled purge. The owner still needs to
approve its retention policy and a procedure that preserves the history guarantees.

The existing worker schedules cover operational database expiry. Release preflight copies had a
documented limit with no scheduled expiry between releases. The new hourly [host job](../../../deploy/preflight-retention.crontab)
mounts only the named, existing dump volume and has no network or database credentials. It removes
matching dumps and abandoned partials after 30 days. The local fixture removed both expired file types
on its first pass and preserved fresh and unrelated files across two passes. The backup pruning test
passed separately. Compose accepted the new job configuration. The Docker Linux engine was unavailable
for a fresh container run.

**Runbook rehearsal evidence.**

| Procedure                         | Evidence                                                                                                                                                                                      |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Release and rollback              | Step 36's disposable release rehearsal verified the failed candidate, previous digest and existing browser tab.                                                                               |
| Database recovery                 | Step 35's isolated PostgreSQL restore, negative journal and dump drills and measured recovery boundary. Managed-provider failover remains for the selected provider.                          |
| Abuse wave                        | Existing registration and endpoint-limit fixtures exercised throttling, active budgets and expiry with synthetic accounts.                                                                    |
| Inference outage and misbehaviour | The assessment and enforcement suites verified publication during outage, redelivery, release on expiry and the breaker reset.                                                                |
| Legal removal and erasure         | Visibility tests exercised warmed-cache removal through a stub. Account tests exercised erasure and acknowledgement retry. Step 35 demonstrated post-backup replay.                           |
| Compromise                        | Security and session-cache tests exercised session revocation and invalidation.                                                                                                               |
| Rotate secrets                    | An isolated bridge fixture accepted the old and then replacement bearer credential during overlap, rejected the revoked credential and accepted the replacement again. This is stub evidence. |
| Mail delivery                     | The loopback SMTP fixture rejected DATA with 451, then accepted retries with the same Message-ID. The account mail tests cover verification link consumption.                                 |
| Data expiry                       | Worker tests verified expired sessions, rate-limit debt and job rows disappear and current rows survive repeated delivery. The host fixtures covered preflight dumps and backup generations.  |

**Checks.** `npm run check` passed typechecking, lint, formatting, documentation links, tests and build
with only the pre-existing plan 08 spacing edit temporarily excluded from formatting. The ignore file
was restored byte-for-byte. The suite passed 413 tests with six PostgreSQL-only skips and exercised and
contract-checked all 111 endpoints. The four targeted SMTP and bridge tests passed separately.
A direct Chromium check on the isolated audit server verified the rendered privacy heading, six data
classes and the owner marker. No application SQL, transaction, schema or endpoint contract changed.
The full browser audit `npm run test:e2e -- --retries=2` exited 0 on isolated ports with 359 checks.
Chromium passed 101, desktop WebKit 97 and phone WebKit 64. Firefox passed 95 on the first attempt.
Confirm-email-change accessibility in dark mode and federated signup both passed on the first retry.

Hosted CI, operator assignments, approved legal text and processor policies remain open. Install the
host expiry schedule and confirm provider and collector lifecycles at rollout. The real CDN evidence
and shared-cache gate from Step 36 still apply. No publication or production deployment was performed.

**Next numbered step.** Step 38, plan 05 phase D, uses GPT-6.2 Sol at medium reasoning effort with
`prompts/api/05-localization-prompt.md`. Confirm Decision 3 on native reviewers. Draft catalogues
remain beta pending native sign-off. Step 39 follows Step 38.

### Step 39 · Phase F · 2026-12-26

Verified rows 1–38 against the sequence and local history on `main` at
`d2fbc1713e6b9f3e8e6f2ef4db7f04e088fcd4fa`. Read Step 38's handoff and reproduced all
twelve catalogues' coverage with `npm run i18n:status`. Native approval remains outstanding.
The [game-day report](game-day.md) records the image IDs, fixture sizes, alert receipts,
runbook results and nine local issues. [k6 summaries](../../../load/results/step-39-k6.json)
retain failed requests. The root README, ADR-19, P0-3 and the monitoring and operations guides
link the evidence. No application, contract or deployed configuration changed.

| Test                                                 | Result                                                                                                                                                                                                                                                                         |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Production layout, 100,000 ideas                     | All four `k6 run /load/scenarios.js` workloads finished and missed thresholds. Browse p95 5,008 ms, search 4,939 ms, signed-in reads 92 ms and writes 1,960 ms, viral 59,997 ms. Browse failed 24/324 and viral 178/200                                                        |
| Continuous browse, initially 200 ideas               | API and worker SIGKILL, stopped screen, PostgreSQL promotion and isolated encrypted restore each fired an alert delivered to the local webhook. Manual API recovery took 6.622 s after the hold. The worker reclaimed the lease. Five exhausted assessments completed on retry |
| Standby promotion                                    | Last confirmed transaction matched, boundary age 1.292 s. Fencing through readmission 34.404 s. Fresh logical restore 17.293 s with one post-capture erasure replayed and zero on retry                                                                                        |
| `node deploy/recovery/rehearse.mjs ipx-step39:tools` | Independent seven-idea PITR recovered XID 894, loss window 3.872 s, elapsed 12.518 s. Logical recovery 14.310 s. Corruption and a missing journal both blocked verification                                                                                                    |

**Scope and limits.** Used the real pinned models in shadow, internal HTTP and one scaled
load client. Reused the Step 28 synthetic archive through a read-only source mount. The
failure drills used the smaller fixture so both rebuilds and replay could be checked.
The five test jobs had a three-attempt cap for exhaustion. The replica lag input came from
a delayed marker. A private inbox stood in for the on-call channel. The assessment age alert
only fired after the worker returned. These results leave the growth objectives, target-host
sizing, provider failover and the provisional 99.9% availability target open.

**Checks.** The working-tree baseline passed typechecking and lint and stopped at Prettier
on the existing plan 08 spacing edit. `npm run check` passed on a clean export with the
Step 39 files, including 415 PGlite suite passes and six PostgreSQL-only skips. The first
isolated test container omitted the root ESLint config, failing two web tests. With the
file mounted, `npm run test:pg -- --maxWorkers=4` passed all 421 on PostgreSQL 17.
Both full suites exercised and contract-checked all 111 endpoints. Recovery retention
and both negative tests passed. No hosted CI or production action was attempted.

**Owner and launch gates.** Keep the approved five-minute loss and four-hour recovery
objectives. Require three consecutive weekly passes, actual provider and CDN evidence,
on-call assignment and delivery to a person. Hosting, CDN and mail selection, legal
texts, contact details, licences, publication, rollout and risk acceptance remain with the owner.

**Next numbered step.** Step 40, plan 12 phase A, uses GPT-6.2 Astra at high reasoning
effort with `prompts/api/12-public-api-prompt.md`. Review the checklist and obtain the
owner's Decision 14 before committing a frozen `/v1` baseline.

### Step 41A · Availability decision · 2026-12-29

[Q15](launch-owner-decisions.md) confirms 99.5% monthly public read availability initially
and 99.9% longer term, superseding the provisional target in earlier measurements. Keep
the five-minute loss and four-hour recovery limits, load gates and failover tests.
The [current rule](../../../deploy/alerts/origin.yml) still describes 99.9%.
[OBS-01](launch-remediation.md#obs-01) covers the monitoring change and verification.

### REC-02 · 2026-12-31

[CI 39](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52993006429/job/164080086928)
failed to resolve the MinIO client before restore. Docker Hub denied both
old pins and Quay returned 401 for both digests. Preserve cached tools
for older generations. The [tools build](../../../deploy/recovery/Dockerfile)
now uses one upstream rclone binary for client and isolated S3 fixture.

Verified a fresh Docker Hub pull on Linux amd64. The `rclone/rclone:1.76.1`
index matched `sha256:62dae32d3bf7a5d665b6bdb184ae8a154f94a4ef3481de0172d9f25768166134`,
with amd64 manifest `sha256:4210019c0fae52884a114ea46cff9430ebe50adab4a093a10ee95941e7203417`.
OCI labels identify [source revision](https://github.com/rclone/rclone/commit/90b51bb9bccc1df9ab0edb9524b30345315ab00b)
and MIT licence. Checked the static binary at runtime as UID/GID 1000,
rclone v1.76.1, Node v22.24.0. No signature verification claimed.

Built the application at `4d7c896` and rebuilt the tools with `--no-cache`.
Ran [retention and configuration tests](../../../deploy/recovery/retention.test.mjs)
and the [synthetic rehearsal](../../../deploy/recovery/rehearse.mjs).
The first attempt exposed stale fixture listings after direct file seeding.
With the fixture directory cache disabled, listing, upload, download and
deletion of only the expired object passed. Wrong credentials and an
unavailable tools image preserved both objects. After removing the primary,
WAL replay included transaction 894 and excluded 896. Target age 3,784 ms,
PITR 12,386 ms, logical restore and retention 15,041 ms. Both paths checked
31 migrations, 23 guards, seven counts and a single acknowledged erasure
with idempotent replay, both rebuilds and three idea details. Corruption,
a missing receipt and a missing journal entry each prevented a success metric.
These are local fixture observations. Provider access, production volumes,
scheduled recovery, publication evidence and owner-approved cutover remain separate.

### CI-01 · 2026-12-31

[Run 40](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52997065643)
on `a0e13ad0f84f254768ca1b2eaf2337ef47ce0b53` passed all ten jobs after
two publication-only retries. The first push returned `denied` after
uploading layers. The second returned a digest but the SHA tag was not
yet resolvable by ORAS. The third used the same tested artifact and
permissions and succeeded. The cause of the initial denial is unconfirmed.
Keep the existing package write scope. The [publisher](../../../deploy/publish.mjs)
uses bounded retries and verifies by digest before accepting a release.

| Independent receipt                               | Value                                                                     |
| ------------------------------------------------- | ------------------------------------------------------------------------- |
| Image index                                       | `sha256:a475ab546f4ae4faecf738b171463d66183eece7a6b7c3bd58b460605b6549cc` |
| Linux amd64 configuration                         | `sha256:6253f55a4a52898f2ebf022afc4aafa5f1ade25bda915e18fb80aac7336bd39f` |
| SBOM attachment manifest                          | `sha256:d9897a8350b0771ec55dce420aaa7bbec6fad365acebdc59d938c4cce7ef7a3c` |
| CycloneDX 1.6 file, 183,554 bytes, 136 components | `sha256:5e22e32bbb10931de081448235454ea37e98bb124f98d3c79e3ce6b8118f7358` |

Verified the registry tag, attached subject, downloaded file checksum,
Trivy configuration ID and revision against an independent digest pull.
Booted the image under isolated production Compose with synthetic secrets,
PostgreSQL 17 and both verified GGUF models. Checked 31 migration hashes,
23 active history guards, initialized journal, worker and model health,
loopback-only Caddy, private metrics, demo reads, cache headers and
external metrics denial. Removed the disposable project.

The hosted stack passed release rollback, alerting, recovery after removing
the primary (3,413 ms target age, 15,682 ms PITR and 17,580 ms logical),
negative restore tests, image secret and high/critical scans. PostgreSQL
passed 445 tests. Eight Firefox tests needed a retry. The high threshold
does not close [lower-severity work](launch-risks.md#dependency-deadlines).
Release remains gated on [CI-01](launch-remediation.md#ci-01) evidence for
the final candidate and separate staging approval.

### WEB-01

**2026-12-31 UTC · local correction for Q81, plans 10 A/D and 13 B.**
[Run 40](#ci-01--2026-12-31) and [run 41](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/53002334746)
predate the fix. Anonymous GHCR manifest HEAD returned 200 and the expected
digest for both. Run 41 on `f9d920f` published
`sha256:f8b7082de9368bc8bee84c1132a4db6ef4c8389e0e8ba7e8159403641dcd68ef`.
Each local digest pull contained 73 frontend maps, 66 with embedded source.
The [archive check](../../../deploy/check-web-image.mjs) rejected run 41 on
`assets/AboutPage-ZIay3dHN.js.map`. Neither is a safe rollback baseline.
See [owner actions](launch-risks.md#web-r1).

**Reproduction.** Use the [CI stack commands](../../../.github/workflows/ci.yml)
with an isolated Compose project, unused loopback port and distinct fixture
tags. Here `REHEARSAL_REPOSITORY` selected a disposable repository. Build
`previous` and `candidate` from the correction with synthetic 40-digit
`APP_COMMIT` values of all zeros and all ones. Keep local IDs separate
from registry digests.

| Check               | Local evidence                                                                                                                                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Both originals      | 15 layers and 167 web files each. Zero source files, maps or debug references detected.                                                                                                                                         |
| Exported candidate  | Configuration `sha256:98df70e91445d8bd589432751bfbc3d5a972cccbd4048dae7e758c4e0c112aa0`. Windows Node 24 and Linux Node 22 archive checks passed.                                                                               |
| Security            | Pinned Trivy secret and high/critical gates passed. CycloneDX lists 136 components and the matching configuration. Used the same scan commands with native Docker mounts after Git Bash translated the volume path incorrectly. |
| Unsafe inputs       | A [map deleted in a later layer](../../../deploy/Dockerfile.unsafe-web) blocked both a dirty candidate and a clean candidate with dirty prior. The test permitted only Compose discovery.                                       |
| Both directions     | Each normal pair passed across 16 layers and 330 web file entries including duplicate paths. Both pairs for the simulated broken release passed the file gate before migration.                                                 |
| Live isolated stack | API loopback and Caddy returned GET and HEAD 404 with no-store for the entry map, published map and both lazy maps. Both chunks returned immutable JavaScript.                                                                  |

The [rehearsal](../../../deploy/rehearse.mjs) applied an additive migration,
detected a broken shell, restored both processes and preserved the migration.
Old tabs loaded `AboutPage-D0FOUmcD.js` and `AboutPage-CFORHXst.js` without
reloading. Forced repeated chunk misses caused exactly one reload. No real
CDN, staging, deployment, registry write or cache purge. Require authorized
CI-01, REL-01 and EDGE-01 evidence on the actual candidate.

### DEP-01

**2027-01-01 UTC · items 1–2 · local verification.** The clean
`73d33c8` baseline passed `npm run check` with 440 tests, six driver-only
skips and 111 contract-checked endpoints. The full npm audit identified
[eight unique advisories](launch-risks.md#dependency-verification).

| Resolution                      | Before  | Verified | Reason                                                         |
| ------------------------------- | ------- | -------- | -------------------------------------------------------------- |
| API fflate                      | 0.8.2   | 0.8.4    | Exact workspace pin.                                           |
| API Hono                        | 4.13.18 | 4.13.28  | Maintained 4.x release within the API and Node adapter ranges. |
| typescript-estree minimatch     | 11.0.8  | 11.0.33  | Existing scoped override. ESLint retains 3.1.5.                |
| @isaacs/nonrecursive-glob-match | 1.1.0   | 1.1.15   | Required by minimatch, also clears DEP-R8.                     |
| Nested brace-expansion          | 5.0.13  | 5.1.6    | Required by the new minimatch range.                           |

Only the [API pin](../../../apps/api/package.json) and these five
[lockfile](../../../package-lock.json) resolutions changed in the dependency
tree. Keep both files together on rollback. No override, lifecycle script,
CI threshold, migration, account data or v1 baseline changed.

- Clean `npm ci --ignore-scripts` and `npm run check` passed on Windows
  Node 24.16.0 / npm 11.13.0 and Linux Node 22.19.0 / npm 10.9.3.
  Each passed 440 tests in 58 files with six PostgreSQL-only skips.
  All 111 endpoints were exercised and contract-checked. No schema drift
  from `npm run db:generate`. The isolated checkouts excluded an unrelated
  local edit to plan 08.
- `npm ls hono minimatch fflate --all` and the matcher subtree confirmed
  the table. The full audit including development, optional, peer and low
  findings, the existing high gate and the production-only audit all
  returned zero vulnerabilities. The focused run passed 49 tests across
  contract, compatibility, account-leaving, rate-limit-http and web.
  Coverage includes routing, owner-only ZIP download and single use,
  erasure, journal failure, retry and replay.
- The disposable Linux release build used an all-zero revision.
  The pinned Trivy secret and high/critical image checks passed.
  WEB-01 inspected 15 layers and 167 web files. CycloneDX listed 136
  components including both patched runtime packages. The dev matchers
  were absent. The SBOM image ID matched the exported configuration
  `sha256:e86db0cdfad00445c0e1c7a5d867f95b672ac801dd3b1339a42d718ed78a2e2c`.

### DEP-01 item 3

**2027-01-01 UTC · Q76 · local checks.** Rechecked `b743d8c` with
Node 24.16 and npm 11.13. Clean install with scripts disabled,
`npm ls` and full audit including dev, optional, peer and low severity
confirmed zero findings. Hono 4.13.28, fflate 0.8.4, minimatch 11.0.33
with @isaacs/nonrecursive-glob-match 1.1.15, ESLint's minimatch 3.1.5
and js-yaml 4.3.3 remained installed. No lockfile or application changes.

The [private scanner](../../../deploy/dependencies/README.md) checks
npm, pinned Actions, image packages and known exploitation twice daily
when installed. Ten component records cover nine historical advisories
including DEP-R4. Check first use and any earlier disclosure against
history during triage. The provisional clock blocks release pending
review. Rescans and downgrades cannot extend an established deadline.
Keep mitigation, tested repair and verified rollout separate.

- `node --test deploy/dependencies/policy.test.mjs` passed 11 tests.
  Cases included the millisecond before, at and after each deadline,
  priority changes, repeated reports and regressions, missing patches,
  incomplete, failed, missing and stale scans, mismatched targets,
  unavailable intelligence, containment and distinct proof of repair.
- Scanned a disposable local Linux image built at `b743d8c`
  (`sha256:063e05113c13e3486c3e333f418b55095de9d2a23f97217273377c3c84089aca`).
  One complete run found no open cases. Anonymous GitHub API throttling
  later produced incomplete Actions scans. The private metrics switched
  to failure. The release entry point refused the incomplete result
  before calling the rejecting Compose fixture. After the quota reset,
  a fresh run at 13:27 UTC completed all sources and the matching
  image gate passed with zero open cases. No waiver or cached success.
- Existing high-severity, secret and image gates remain in place.
  The new CI tests need no external access. The operational scanner
  runs on the private host to retain clocks and limit hosted usage.
- `node deploy/observability/rehearse.mjs` passed. Promtool checked 31
  origin and two external rules and three controlled-clock scenarios.
  The drill isolated a low-rated affected fixture path (HTTP 200 to
  503). Synthetic metrics reached Prometheus, the origin rule fired
  and Alertmanager delivered the Q32 page to the isolated on-call
  inbox. The independent outage fixture still received its alert.
- Before and after, `npm run check` passed in clean local copies
  excluding the unrelated plan 08 edit. Both passed 440 tests in 58
  files with six PostgreSQL-only skips. All 111 endpoints were
  exercised and contract-checked. The separate deployment tests passed
  with the POSIX retention test run in offline Linux because the
  Windows shell lacked `sh`.

Keep the [publication gate](launch-risks.md#web-r1) in place. Require
authorized host setup, authenticated feed reliability, schedule and
ledger recovery checks, hosted CI, a fresh scan, digest-linked SBOM and
deployment receipt for the actual candidate. Verify real owner delivery,
acknowledgement and 30-minute backup escalation under
[OBS-03](launch-remediation.md#obs-03). No live notification or release.
Continue locally with [WEB-02](launch-remediation.md#web-02).

### OBS-04

**2027-01-02 UTC · Step 41 · 08 C and 10 B/F.** Verified local
`main` at `d8f8aa3`, including SEC-L1 ordering and one-unit tests,
Step 40's frozen snapshot and the original [GD-09](game-day.md#open-issues).
The old rule missed 61 and 110.995 seconds with no worker sample in
[promtool](../../../deploy/alerts/assessment.test.yml). It also accepted a
120-second worker observation with `up=0`. The API already read the same
database. A successful empty query used to omit the series.

The [collector](../../../apps/api/src/modules/jobs/metrics.ts) emits zero
after a successful read of an empty moderation queue. No new query.
The [origin rules](../../../deploy/alerts/origin.yml) take one maximum
across API and worker ages from the same scrape as `up=1`, matched on
job and instance. Expire samples at two production scrape intervals
(60 seconds), before Prometheus's normal lookback could reuse them.
The recording rule precedes both tickets in the same 30-second group.
[Dashboard panel 8](../../../deploy/dashboards/operations.json) reads the
same result. The [runbook](../../developer/operations.md#private-screening-and-human-review)
and [rehearsal](../../../deploy/observability/README.md#rehearse-alerts)
now distinguish missing data from drain. No five-minute hold or clear delay.

| Local verification                                                          | Result                                                                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `node deploy/observability/rehearse.mjs`                                    | Promtool 3.5.0 checked 33 origin rules (eight recording) and two external rules. Dependency and assessment suites passed, including missing targets, mismatched and stale samples. Isolated uptime and Q32 inbox checks still passed.                                                                                                                           |
| Synthetic Prometheus                                                        | 60 s clear, 61 s firing from worker alone above threshold. With worker down, 60 clear, two API values of 61 produced one ticket, 89 and 110.995 produced one at 110.995. Zero cleared. Losing all targets fired only `AssessmentQueueTelemetryMissing` of the pair. One healthy zero cleared it.                                                                |
| `node deploy/observability/verify-origin.mjs ipx-smoke-obs04:d8f8aa3-local` | Local image ID `sha256:23ea92c5e5bffc91267bb6cd1e52f0cc5e76f652f476629b1638ec9a80ac56a1`, PostgreSQL 17, seven healthy targets, private ports and public metrics 404. Stopped the worker and inserted a synthetic due job. API age 84.994265 s fired one delay ticket. Marking that fixture done returned zero and cleared both tickets with worker still down. |

Baseline and corrected `npm run check` passed in a clean local clone,
excluding the unrelated plan 08 edit and untracked skills. Both passed
445 tests in 58 files with six PostgreSQL-only skips. All 111 endpoints
were exercised and contract-checked. The final build checked 167 frontend
files. No change to v1, application SQL, CI gates or production routing.

The initial origin run supplied a blank optional DSN and failed at migration.
The rehearsal now unsets external reporting and purge settings and passed.
These observations verify Prometheus state. Repeat on the authorized
candidate and prove human receipt under [OBS-02](launch-remediation.md#obs-02).
No live alerts or risk acceptance. Continue with [DOC-01](launch-remediation.md#doc-01)
within Step 41.

### DOC-01

**Step 41 · 10 B · 2027-01-02 UTC.** Rechecked [OBS-04](#obs-04) at `cc3591e`.
The [runbook](../../developer/runbooks/moderation-model.md) now uses panel 8's
fresh maximum during worker loss. `JobBacklog` still checks worker observations
above 300 seconds. It cannot replace either assessment ticket. Offline promtool
3.5.0 passed both assessment and dependency fixtures. The [operator guide](../../developer/operations.md#background-jobs)
also distinguishes the global 50-confirmation window from manual language review
and names both supervised processes outside Compose. See [check results](14-launch-readiness.md#doc-01).
Human receipt remains under [OBS-02](launch-remediation.md#obs-02). Continue with REG-01
within Step 41.
