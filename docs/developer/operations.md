# Operations guide

For the one-host installation, start with [deployment and rollback](../../deploy/README.md).
It covers prerequisites, the manual release workflow, recovery from a failed rollout and the local rehearsal.
Use the [monitoring guide](../../deploy/observability/README.md) to configure private scraping, import
the dashboard, route alerts and run the external uptime probe. Verify [automatic deletion
after 14 days](../agents/production/launch-remediation.md#ret-09) for private request and error logs before launch.
The procedures below cover configuration, operator commands and ongoing maintenance.

## Contents

1. [What runs in production](#what-runs-in-production)
2. [Configuration](#configuration)
3. [Deploying with Docker](#deploying-with-docker)
4. [Deploying without Docker](#deploying-without-docker)
5. [First admin and roles](#first-admin-and-roles)
6. [Database: migrations, backups, restore](#database-migrations-backups-restore)
7. [Security checklist](#security-checklist)
8. [Tuning rate limits](#tuning-rate-limits)
9. [Monitoring](#monitoring)
10. [Maintenance tasks](#maintenance-tasks)
11. [Runbooks](#runbooks)
12. [Data map and retention](#data-map-and-retention)
13. [Scaling](#scaling)

## What runs in production

- **One stateless API** (Node.js ≥ 22.19) runs `apps/api/dist/main.js`. On `PORT` it serves the API at `/v1` and the
  built web app (`apps/web/dist`) outside `/v1`. The web app's files are read once at startup and served from
  memory, brotli- or gzip-compressed: hashed assets (`/assets/*`) with `Cache-Control: immutable` for a year, the
  HTML shell with `no-cache` and a Content-Security-Policy. At launch allow shared caching only
  for verified versioned static assets under the [edge rules](../../deploy/edge.md).
- **One dedicated worker** runs `apps/api/dist/worker.js` from the same image. It alone connects to both private inference servers. Caddy handles public HTTPS.
- **One external PostgreSQL database**, version 17 in the reference deployment. The API supports 16 or newer with UTF8 encoding and the ICU locale provider. PostgreSQL 17 also supports the built-in provider with locale `C.UTF-8`. Compose sets the required initdb flags for a fresh local volume. For incompatible locales, provision a compatible database, restore a tested backup and verify readiness before switching traffic. Changing the Compose environment only affects new volumes.
- **PGlite is for development and tests only.** Do not run production on `pglite:` URLs (single process, no
  replication or backup tooling). Readiness accepts the bundled PGlite database's fixed UTF8 encoding, libc provider, `C` collation and `C.UTF-8` character type.

## Configuration

All configuration comes from environment variables. The server and the operator commands also read
`apps/api/.env` when it exists; variables already set in the environment take precedence. The Docker image never
contains that file.

Invalid settings stop startup with one error listing the affected variables. Boolean settings accept
`true`, `false`, `1` or `0`. Omit settings to use their defaults.

| Variable                             | Default                                         | Meaning                                                                                                                                                                                                                          |
| ------------------------------------ | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DATABASE_URL`                       | `pglite:./.data/pglite`                         | `postgres://user:pass@host:5432/db` in production. `pglite:memory` or `pglite:<dir>` for development.                                                                                                                            |
| `ALLOW_PGLITE_IN_PRODUCTION`         | `false`                                         | Explicit exception for isolated local runs with PGlite and production defaults.                                                                                                                                                  |
| `PORT`                               | `3000`                                          | HTTP port.                                                                                                                                                                                                                       |
| `INTERNAL_PORT`                      | unset                                           | Enables the private Prometheus listener on a port distinct from `PORT`.                                                                                                                                                          |
| `NODE_ENV`                           | —                                               | Set `production` in production (makes cookies Secure by default).                                                                                                                                                                |
| `APP_COMMIT`                         | `unknown`                                       | Short or full Git commit hash recorded at startup. Also a Docker build argument.                                                                                                                                                 |
| `ROLLBACK_MIGRATION`                 | unset                                           | Release tooling only. Allow the candidate's exact newer timestamp:hash on rollback if the bundled migration is also present.                                                                                                     |
| `DB_POOL_MAX`                        | `10`                                            | Maximum connections per API instance on PostgreSQL.                                                                                                                                                                              |
| `DB_STATEMENT_TIMEOUT_MS`            | `5000`                                          | Maximum execution time per API statement. Zero disables it.                                                                                                                                                                      |
| `DB_LOCK_TIMEOUT_MS`                 | `3000`                                          | Maximum wait per API database lock, including advisory locks. Zero disables it.                                                                                                                                                  |
| `DB_IDLE_IN_TX_TIMEOUT_MS`           | `10000`                                         | Maximum idle time inside an API transaction. Zero disables it.                                                                                                                                                                   |
| `DB_CONNECT_TIMEOUT_MS`              | `5000`                                          | PostgreSQL connection establishment deadline in milliseconds.                                                                                                                                                                    |
| `SHUTDOWN_DELAY_MS`                  | `5000`                                          | Wait after readiness fails so the load balancer can stop routing. Zero closes the listeners immediately.                                                                                                                         |
| `SHUTDOWN_TIMEOUT_MS`                | `25000`                                         | Maximum time to wait for active HTTP connections after closing the listeners.                                                                                                                                                    |
| `SESSION_TTL_DAYS`                   | `30`                                            | Session lifetime.                                                                                                                                                                                                                |
| `STAFF_MFA_REQUIRED`                 | `true` in production, otherwise `false`         | Require a second factor within twelve hours for staff authority. Members may enrol voluntarily.                                                                                                                                  |
| `SECRETS_KEY`                        | required in production                          | A stable base64-encoded 32-byte random key for AES-256-GCM authenticator seeds. Set it in development to enable enrolment.                                                                                                       |
| `COOKIE_SECURE`                      | `true` when `NODE_ENV=production`, else `false` | Mark the session cookie Secure (HTTPS only).                                                                                                                                                                                     |
| `ALLOW_INSECURE_COOKIES`             | `false`                                         | Explicit exception for local HTTP runs with production defaults and `COOKIE_SECURE=false`.                                                                                                                                       |
| `CORS_ORIGINS`                       | empty (same-origin only)                        | Comma-separated browser origins allowed to call the API with credentials.                                                                                                                                                        |
| `TRUST_PROXY_HOPS`                   | `0`                                             | Trusted reverse proxies on every ingress path. Count from the right of `X-Forwarded-For`. Zero or a short chain uses the socket peer.                                                                                            |
| `CLIENT_IP_HEADER`                   | unset                                           | Single-value header overwritten by the edge, e.g. `cf-connecting-ip`, `fly-client-ip` or `x-real-ip`. Takes precedence over hop counting. A missing header uses the socket peer.                                                 |
| `TRUST_PROXY`                        | `false`                                         | Deprecated for one release. `true` warns at startup and defaults `TRUST_PROXY_HOPS` to one (the last entry).                                                                                                                     |
| `RATE_LIMIT_IPV6_PREFIX`             | `64`                                            | IPv6 network prefix length (0–128). IPv4-mapped addresses share their IPv4 bucket. Invalid addresses share one unknown bucket.                                                                                                   |
| `TRUST_REQUIRE_VERIFIED_EMAIL`       | `false`                                         | Require verified email for promotion from new to member. Enable after existing members have been invited to verify.                                                                                                              |
| `RATE_LIMITS`                        | `on`                                            | Set `off` to disable both layers for tests or local load experiments.                                                                                                                                                            |
| `RATE_LIMIT_STORE`                   | `memory`                                        | L2 store, `memory` or `postgres`. L1 always uses memory.                                                                                                                                                                         |
| `RATE_LIMIT_KEY_SECRET`              | generated per process in local memory mode      | Required in production and with the PostgreSQL store. Use the same private random secret on every instance. Rotation gives networks and emails fresh budgets.                                                                    |
| `REGISTRATION_CHALLENGE`             | `pow` in production, `none` locally             | Enables the registration proof independently of rate limiting. Local Compose defaults to `none`.                                                                                                                                 |
| `CHALLENGE_SECRET`                   | generated per process outside production        | Required with production proof of work. Supply at least 32 characters from a secure random source, shared across instances.                                                                                                      |
| `RATE_LIMIT_SCALE`                   | `1`                                             | Positive multiplier applied to read and write quotas after overrides.                                                                                                                                                            |
| `RATE_LIMIT_OVERRIDES`               | `{}`                                            | JSON rule replacements by policy and base tier.                                                                                                                                                                                  |
| `PASSWORD_HASH_CONCURRENCY`          | `3`                                             | Maximum simultaneous scrypt operations per process. Minimum one.                                                                                                                                                                 |
| `PASSWORD_HASH_QUEUE`                | `32`                                            | Maximum waiting scrypt operations. Zero allows only active slots. Overflow returns 503 `unavailable` with `Retry-After: 1`.                                                                                                      |
| `MAX_BODY_BYTES`                     | `1048576`                                       | Maximum request body size.                                                                                                                                                                                                       |
| `LOG_REQUESTS`                       | `true` (unless `NODE_ENV=test`)                 | One log line per request.                                                                                                                                                                                                        |
| `LOG_LEVEL`                          | `info`                                          | Minimum log level. Values are `fatal`, `error`, `warn`, `info`, `debug`, `trace` and `silent`.                                                                                                                                   |
| `LOG_FORMAT`                         | `json` in production, else `pretty`             | Log format on stdout. Pretty formatting requires the development dependency; production-only installations emit JSON.                                                                                                            |
| `SENTRY_DSN`                         | unset                                           | Optional HTTP(S) DSN for forwarding redacted unexpected errors and fatal process events.                                                                                                                                         |
| `WEB_ROOT`                           | `apps/web/dist`, when it has been built         | Directory of the built web app to serve at `/`. `off` serves the API only (`GET /` then redirects to the `/v1` index).                                                                                                           |
| `JOBS_MODE`                          | `inline`                                        | Execute jobs in the API (`inline`), a dedicated process (`worker`), or only through explicit drains (`off`).                                                                                                                     |
| `MODERATION_AI_MODE`                 | `off`                                           | Any screening mode requires a dedicated worker. Shadow records observations, flag permits review cases, and enforce requires a calibrated cutoff and explicit grants.                                                            |
| `MODERATION_AI_LANGUAGES`            | `{"*":"shadow"}`                                | JSON map of canonical field-language tags or `*` to off, shadow, flag or enforce. Unknown language is capped at flag. The lower of the global and language setting wins. Missing entries fall back to the wildcard, then shadow. |
| `MODERATION_HOLD_MAX_SECONDS`        | `600`                                           | Maximum hold duration in seconds (1–600). Readers enforce the deadline.                                                                                                                                                          |
| `MODERATION_MAX_AUTO_HIDES_PER_HOUR` | `20`                                            | Shared hourly cap for automated visibility decisions.                                                                                                                                                                            |
| `MODERATION_ROUTING`                 | `judge_all`                                     | Choose `judge_all`, `screen_only` or `cascade`. Cascade checks every idea, every non-safe screen and a stable 5% sample of other screen negatives.                                                                               |
| `MODERATION_SHADOW_CLASSIFIERS`      | empty                                           | Comma-separated worker roles (`rules`, `screen`, `judge`) to run as observation-only on all assessed fields. A listed role is excluded from active decisions.                                                                    |
| `METRICS_REFRESH_MODE`               | `sync`                                          | Compute signals during the write, or set `async` to enqueue one pending refresh per affected idea.                                                                                                                               |
| `JOBS_CONCURRENCY`                   | `4`                                             | Maximum active handlers per worker process.                                                                                                                                                                                      |
| `JOBS_QUEUES`                        | `default,mail`                                  | Comma-separated queue names with optional per-process caps, e.g. `default,mail,moderation=1`.                                                                                                                                    |
| `MINIMUM_AGE`                        | `16`                                            | Registration requires confirmation of this age in both modes. Set to 0 to disable the age check.                                                                                                                                 |
| `LEGAL_TERMS_VERSION`                | Unset                                           | Set an identifier of up to 100 characters only after publishing the terms and privacy notice. Changing it prompts members to review and accept the new version at sign-in.                                                       |
| `REGISTRATION_MODE`                  | `immediate`                                     | Immediate creates a session at registration. Use `verified-first` to create the account after mailbox confirmation.                                                                                                              |
| `OAUTH_COOKIE_SECRET`                | Unset                                           | Private random signing key of at least 32 characters, shared by the API instances when any provider is enabled.                                                                                                                  |
| `GOOGLE_CLIENT_ID`                   | Unset                                           | Google web application ID.                                                                                                                                                                                                       |
| `GOOGLE_CLIENT_SECRET`               | Unset                                           | Google web application secret.                                                                                                                                                                                                   |
| `GITHUB_CLIENT_ID`                   | Unset                                           | GitHub OAuth app ID.                                                                                                                                                                                                             |
| `GITHUB_CLIENT_SECRET`               | Unset                                           | GitHub OAuth app secret.                                                                                                                                                                                                         |
| `YANDEX_CLIENT_ID`                   | Unset                                           | Yandex user-login application ID.                                                                                                                                                                                                |
| `YANDEX_CLIENT_SECRET`               | Unset                                           | Yandex application secret.                                                                                                                                                                                                       |
| `PASSWORD_BREACH_CHECK`              | `off`                                           | `hibp` checks a five-character password hash prefix at creation, change and reset. The request times out after 1.5 seconds and an outage permits the password.                                                                   |
| `PUBLIC_BASE_URL`                    | Local web origin in development                 | Public HTTP(S) origin used for account links. Required in production. Use HTTPS for a public site.                                                                                                                               |
| `MAIL_TRANSPORT`                     | `log` locally, `smtp` in production             | The development adapter prints private test messages and links to the local console. Public production deployments require SMTP.                                                                                                 |
| `MAIL_FROM`                          | Required for SMTP                               | Verified sender address.                                                                                                                                                                                                         |
| `SMTP_URL`                           | Required for SMTP                               | Private SMTP connection URL. Use TLS and supply credentials through the deployment secret store.                                                                                                                                 |
| `JOBS_STATEMENT_TIMEOUT_MS`          | `60000`                                         | Dedicated worker and queue operator statement deadline. Inline handlers share the API database settings.                                                                                                                         |

## Background jobs

For dedicated execution, apply the release migrations first. Set `JOBS_MODE=worker` on both processes,
point them at the same PostgreSQL database, and start `node apps/api/dist/worker.js` alongside the API.
Give each process its own private metrics port when sharing a network namespace. On termination the worker
stops polling and drains its handlers. At the deadline it releases unfinished leases for reclamation.
A crashed worker's leases expire after 60 seconds.

Compose starts both processes after migration. The worker's private health check scrapes port 9100.
Hourly schedules purge sessions expired or revoked over 30 days ago and apply job retention.
Every minute the worker removes rate-limit timestamps that expired more than a minute ago.
Daily reconciliation samples up to 25 ideas, repairs their metrics and increments
`metrics_reconcile_drift_total` once per repaired idea. Ideas with an outstanding refresh are skipped.

Q77 permits asynchronous aggregate refresh only after [qualification](../agents/production/launch-remediation.md#perf-w1).
Contributions, personal choices, moderation and visibility changes must remain
immediate and durable. The worker refreshes aggregate signals. Ranked lists
can reuse a generation for one minute and continuations for ten minutes.
A new idea can have `signals.computedAt = null`;
afterward this field reports the most recent change among its stored metric rows. Scrape the worker
for refresh duration and drift, and monitor oldest pending age for backlog.
Require aggregate visibility at the origin within two seconds of commit for
at least 95% of affected writes. Measure per write even when refresh jobs
are shared. Run the rebuild command for an immediate recomputation in either mode.

Run the operator command against the same database. Listing shows the 100 newest matching IDs.
A manual retry grants one additional attempt. Pending work with the same key covers the retry.

```sh
node apps/api/dist/jobs.js list --state failed
node apps/api/dist/jobs.js retry <id>
node apps/api/dist/jobs.js retry --kind <kind>
node apps/api/dist/jobs.js purge
```

Purge removes completed jobs older than seven days and failed jobs older than 30 days, in batches of 500.
Treat failed-job listings as sensitive. Exception text may survive a successful retry.
Track unresolved failures separately from queue age. Before launch, verify error sanitization,
data minimization and administrator delivery under [RET-08](../agents/production/launch-remediation.md#ret-08).

The private listener exports `jobs_enqueued_total{kind}`, `jobs_finished_total{kind,outcome}` and
`job_duration_seconds{kind}` per process. Each scrape also reads `jobs_pending`, `jobs_failed` and
`jobs_oldest_pending_seconds` by queue from the shared database. Age starts at the due time. Never sum
replicas of these gauges. The general `JobBacklog` ticket uses the maximum worker age per queue
above 300 seconds. `DeadLetterJob` checks for any failed work on worker scrapes. For moderation,
use the [separate assessment signal](#private-screening-and-human-review) even if the worker is down.

### Private screening and human review

The worker records a contextual rules assessment alongside the two model assessments. The rules use a bounded sample of the author's last hour of contributions, plus link, contact and payment patterns. Maintain the hostname lists in `classifiers/rules.ts`; a change needs a new classifier version and evaluation. Step 23 calibrated the spam review cutoff at 0.5. The policy has no eligible hide threshold. The [evaluation protocol](../../apps/api/eval/README.md) includes the private-network capture and report commands.

Verify the mounted files with `npm run models:verify`. Add `-- --upstream` to repeat the official chat-template comparison at the manifest revisions. For local shadow operation, set `MODERATION_AI_MODE=shadow` and run `docker compose --profile ai up --build -d`. The two servers verify each GGUF before loading it. Only the worker joins their private network. It requests both assessments with one moderation job running at a time by default. If setting `JOBS_QUEUES` explicitly, include `moderation=1` on the worker that should perform inference.

Watch `moderation_assessments_total` by label, language and classifier, `moderation_inference_seconds`, and `jobs_oldest_pending_seconds{queue="moderation"}`. Other content languages share the `other` metric label. Facts retain the field’s recorded language. If a server stops, publication continues. Check its file hash, available memory and private health endpoint, restore the service and run `node apps/api/dist/jobs.js retry --kind moderation.assess` for exhausted jobs. Set the mode to `off` on both processes and recreate them to suspend screening. Pending jobs can resume when shadow is enabled again.

**False-positive wave.** Lower the affected language cap to `shadow` and recreate both the app and worker with that configuration. For a cross-language incident, set the global mode to `shadow` on the app and worker and recreate both. Record the time, field languages, policy version and classifier IDs. Review the existing cases individually. A flag keeps the contribution visible. Check hard negatives and a sample of screen negatives against independent human labels before requesting approval to raise the cap again. A new model or policy must repeat the golden-set evaluation.

**Enforcement controls.** All twelve launch languages start in shadow. Production defaults to off, has no grants and has a null hide cutoff. Promotion requires Step 47 real-traffic evidence and owner approval for each language, reason and tier. Keep the app and worker on matching policy and language settings.

`MODERATION_HOLD_MAX_SECONDS` accepts 1–600 seconds and defaults to 600. Only a permitted new or restricted author may be held. The worker checks its active private classifiers every ten seconds. A missing or expired 30-second heartbeat, a tripped breaker, or the publication deadline makes the text public even if the worker has stopped. A separate default-queue job flags an expired hold for review. Restart the worker to process any backlog. For an automated decision the author can appeal immediately. In the linked critical case a moderator chooses hide or redact to confirm, or restore or unredact to overturn.

`MODERATION_MAX_AUTO_HIDES_PER_HOUR` defaults to 20 across all workers. The candidate that would exceed the limit stays visible. More than five overturns among the latest 50 human confirmations also trips the breaker. Read `moderation_breaker_tripped{cause="volume"}` and `moderation_breaker_tripped{cause="overturns"}` on the private metrics endpoint. Inspect the decisions, correct the cause and verify model health. Retrieve the active trip with the following read-only query.

```sql
SELECT to_char(c.tripped_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"') AS trip, c.cause
FROM moderation_control c WHERE c.name = 'screening' AND c.tripped_at IS NOT NULL;
```

The operator can then run `node apps/api/dist/jobs.js reset-moderation-breaker <trip>` with that exact timestamp. A restart preserves the trip. Reset starts a fresh confirmation window and requires a fresh heartbeat for holds. The preceding hour’s hides still count toward the volume limit. Reset grants no language or reason permission.

**Per-language reporting.** Run this staff query for a bounded assessment interval (UTC parameters). Each target case counts once per language, including signals attached to an existing report. A dismissal means a human recorded `no_action`. Open cases stay out of the reviewed denominator. An action in a mixed-signal case is a case-level outcome and needs independent labelling for classifier calibration.

```sql
WITH flagged AS (
  SELECT DISTINCT a.language, a.case_id
  FROM moderation_assessments a
  WHERE a.case_id IS NOT NULL AND a.created_at >= $1 AND a.created_at < $2
)
SELECT f.language, count(*) AS flagged_cases, count(d.id) AS reviewed,
       count(d.id) FILTER (WHERE d.outcome = 'no_action') AS dismissed,
       count(d.id) FILTER (WHERE d.outcome <> 'no_action')::numeric
         / nullif(count(d.id), 0) AS action_share
FROM flagged f JOIN moderation_cases c ON c.id = f.case_id
LEFT JOIN moderation_decisions d ON d.id = c.decision_id AND NOT d.automated
GROUP BY f.language ORDER BY f.language;
```

**[Moderation alerts](../../deploy/alerts/origin.yml).** The private scrape publishes queue age and breaker state. Confirmation cases link to the original decision through `moderation_cases.confirmation_of`. Plan 10 owns deployment of the alert rules.

For assessments, use `ipx:assessment_queue_age_seconds` in the
[operations dashboard](../../deploy/dashboards/operations.json). Each successful API
or worker scrape reads the shared queue. The maximum uses only the latest healthy
scrape per instance, less than 60 seconds old. An empty queue reports zero.
If none qualify, `AssessmentQueueTelemetryMissing` replaces any delay ticket.
Check private targets and database access before declaring recovery. Both tickets
update every 30 seconds with no hold. Notification grouping is separate.
See the [isolated rehearsal](../../deploy/observability/README.md#rehearse-alerts).

| Alert                      | Condition and recovery                                                                                                                                           | Operator response                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------- |
| Assessment queue delayed   | `AssessmentQueueLate` fires above 60 seconds at the next evaluation. A fresh maximum of 60 seconds or less clears it.                                            | Check worker queue membership, private model health, retries and available CPU or memory. Verify a new private assessment after recovery. |
| Moderation breaker tripped | Page on the transition to breaker-imposed flag mode, including the trip time and cause. Keep firing until the operator verifies recovery and resets the breaker. | Keep flag-only review, inspect recent actions and follow the false-positive procedure.                                                    |
| Automated hides overturned | `ModerationOverturns` checks the latest 50 reviewed confirmations since reset across languages. It fires above 10%. A smaller window gives no usable ratio.      | Keep human review. Inspect cases and model versions by language with the owner before changing any cap.                                   |

## Deploying with Docker

Use the [release procedure](../../deploy/README.md#publish-and-release) for the external database,
dedicated worker, Caddy and private inference services. The image contains the API, web build, worker,
operator commands, production dependencies and migrations. It runs as the unprivileged `node` user.
The API health check uses `/readyz`. The worker checks its private metrics listener.

For local development, `docker compose up --build` starts a local PostgreSQL instance, a one-off migration
and base seed, the app and worker. The `demo` profile adds fictional content. Keep those local credentials,
HTTP cookie overrides and host database port out of deployments.

## Deploying without Docker

Build before loading production secrets. The build needs development dependencies.

```bash
npm ci --include=dev
npm run build
```

For runtime, provision the private settings from the [reference deployment](../../deploy/compose.production.yml),
including `NODE_ENV=production`, `DATABASE_URL`, `JOBS_MODE=worker` and the required secrets for each role.
Keep the worker's journal credentials private to that service. Give each service a distinct private
`INTERNAL_PORT` when sharing a host network. Apply migrations and seed the base topics once per release.

```bash
node apps/api/dist/migrate.js
node apps/api/dist/seed.js
```

Start `node apps/api/dist/main.js` and `node apps/api/dist/worker.js` as separate supervised services.
Check API readiness and both private metrics listeners.

`apps/api/dist/` must stay next to `apps/api/drizzle/` (migrations are read at runtime) and `apps/web/dist/` (or set
`WEB_ROOT`).

### Shutdown

On SIGINT or SIGTERM the process marks itself draining and readiness responds 503 immediately. After
`SHUTDOWN_DELAY_MS` it closes both listeners to new connections and lets active requests finish for up to
`SHUTDOWN_TIMEOUT_MS`. At the deadline it closes any remaining HTTP connections and forces the
PostgreSQL pool closed. It closes the database, flushes pending error reports and exits 0. An uncaught exception
or unhandled rejection emits a redacted fatal event and exits 1. Compose gives the app 40 seconds by default.
When changing either shutdown setting, set the orchestrator's grace period above their sum with time for cleanup.

## First admin and roles

A fresh deployment has no admin, and nobody can become one through the API. After the first person registers,
an operator promotes them:

```bash
node apps/api/dist/set-role.js <handle> admin              # production build / container
npm run admin:set-role -- <handle> admin                   # from a repository checkout
```

From then on, admins change roles through `PUT /v1/people/:handle/role` (never their own). Every role change is
recorded publicly in the activity ledger (`GET /v1/activity?action=person.role_changed`). Operator changes appear
with no actor.

## Database: migrations, backups, restore

- **Migrations** are plain SQL in `apps/api/drizzle/`, applied in order and tracked in the `drizzle` schema.
  `migrate.js` is safe to run repeatedly. Never edit an applied migration; add a new one.
- **The API never migrates a PostgreSQL database by itself** (only embedded PGlite in development). Migrating is
  an explicit release step, so several instances can never race on it.
- **Timeouts:** the API applies the configured pool and per-session settings. Operator commands retain their
  driver and database defaults for long migrations and metric rebuilds. PGlite accepts the session settings
  but uses one in-process connection, and its embedded runtime did not interrupt `pg_sleep` at the statement deadline.
  Use PostgreSQL to verify enforced database deadlines and contention.
- **History guards:** migration `0001_history_guards.sql` installs triggers that make recorded facts
  append-only. They also stop accidental `UPDATE`/`DELETE` by operators. That is intended.
- Managed and self-managed PostgreSQL 17 require automated maintenance and
  [verified recovery](../agents/production/launch-remediation.md#db-01).
  Require at least 14 days of PITR and a separate encrypted nightly dump in another
  region or provider. Keep 30 daily full backups and discontinue monthly full backups.
  The current job still retains monthly copies. Require [RET-12](../agents/production/launch-remediation.md#ret-12)
  before launch. Follow the [recovery guide](../../deploy/recovery/README.md)
  for the scheduled jobs, storage credentials, erasure gate and restore verification. Only successful
  verification updates the capture timestamp monitored by the 26-hour alert.
- Restore to an isolated destination. Reconcile erasures and expired private data,
  rebuild both metrics and search and verify
  private API reads before traffic. Measure the loss window against five minutes and recovery against
  four hours. Three consecutive weekly passes are a launch requirement.

## Security checklist

Use the [edge requirements](../../deploy/edge.md) before configuring a CDN and the
[rotation procedure](../../deploy/secret-rotation.md) before replacing deployment credentials.
CI gates releases on high-severity dependency findings, source and image secret scans, and candidate
image vulnerability scans. Look up the CycloneDX SBOM by the published image digest.
Check the [dependency deadlines](developer-guide.md#dependency-policy) and
[advisory register](../agents/production/launch-risks.md#dependency-verification) separately.
Follow the [dependency runbook](../../deploy/dependencies/README.md) for private
scans, missing receipt alerts, case review, release checks and rollout evidence.
Contain active exploitation immediately at any severity and page the owner.
Escalate after 30 minutes without acknowledgement. Record containment and
verified repair separately. Block launch until all recorded fixes are verified on the candidate.

Production registration uses a five-minute, network-bound proof of work. Provision a separate random
`CHALLENGE_SECRET` on every API instance and keep their clocks synchronized with PostgreSQL.
Rotating the secret invalidates outstanding challenges. The minute maintenance job purges expired replay receipts.

- [ ] `NODE_ENV=production` and HTTPS in front of the API (cookies are then `Secure`, `HttpOnly`, `SameSite=Lax`).
- [ ] Before enabling forwarded addresses, verify on staging that the origin is reachable only through your
      trusted proxies. For hop counting, check that every ingress path has the same configured hop count and
      that each proxy appends its peer. For a single-value header, check that the edge overwrites it.
      Keep the socket default until you verify the topology. Keep addresses and network keys out of logs.
- [ ] `CORS_ORIGINS` lists exactly your frontend origins, or is empty when the frontend is served from the same
      origin.
- [ ] The database user has only the privileges the API needs. Keep `DATABASE_URL` in a secret store.
- [ ] For multiple instances, select `RATE_LIMIT_STORE=postgres` and provision `RATE_LIMIT_KEY_SECRET` from
      the deployment secret store. Keep the edge request ceiling enabled.
- [ ] Deliver a verification link and complete password recovery through the selected mail provider. Exercise sign-in and explicit linking with the deployment credentials for each configured provider.

## Tuning rate limits

Start with the [policy table](../agents/production/03-rate-limiting.md#policies). Investigate sustained denials
by policy before changing quotas. Review member write traffic if more than 1% of it is denied. The counter
aggregates trust tiers and counts each checked rule. On a store failure, reads and ordinary writes proceed
and credential checks return 503. Investigate `fail_open` and `fail_closed` outcomes and the matching warning.

For example, `{"write.discussion":{"new":[{"limit":8,"periodSeconds":60},{"limit":40,"periodSeconds":86400}]}}`
changes both windows for new accounts. Keep the catalogue's rule order and count. Apply the configuration on
every instance and restart together. The per-network ceiling is independent of the read/write scale.

### Upgrading the search index

Stop instances using the old schema before applying migrations 0012–0013. The release migration command creates the new index, drops the English generated columns and fills missing documents in batches before the new API starts. Rerun the migration command after an interruption. Local PGlite startup also fills missing documents. A full rebuild uses the same per-subject lock as normal writes and can run alongside the new API.

Every 24 hours, `search.reconcile` samples up to five facts of each searchable kind. It repairs missing or stale documents. Monitor `search_reconcile_drift_total` for repairs. A `segmenter` readiness failure means the Node runtime lacks the expected Chinese word segmentation. Use the full-ICU runtime from the production image.

## Monitoring

- **Probes:** `GET /livez` returns 200 without querying PostgreSQL. `GET /readyz` returns 200 when the
  database answers, its version, encoding and locale meet the requirements, the latest migration matches the bundle or the precise rollback exception described above, and ICU segments the startup Chinese sample. A 503 response names the failed check
  (`database`, `database_locale`, `migrations`, `segmenter` or `draining`). For `database_locale`, check the server version, encoding and locale provider against the requirements above. Use readiness for load balancers and container orchestration.
  The public `GET /v1/health` contract continues to report database connectivity only.
- **Logs:** stdout carries one completion event per request when `LOG_REQUESTS=true`. The event records
  `requestId`, `method`, `route`, `status`, `durationMs`, `actorId` and `bytesOut` (`null` when the
  response length is unavailable at dispatch). Static files log at `debug`. Unexpected errors emit a separate
  event with the same request ID and the SQLSTATE when available.
- **Error reporting:** startup logs the version, Git commit, driver and resolved settings with connection
  strings and filesystem paths masked. With `SENTRY_DSN` set, the process also forwards the fixed error
  message, source, SQLSTATE and request ID when present. The transport bounds pending sends and skips
  delivery during Sentry's `Retry-After` window. It uses the [Sentry envelope protocol](https://develop.sentry.dev/sdk/foundations/envelopes/).
- **Metrics:** scrape `GET /metrics` on `INTERNAL_PORT`. The listener binds to all container interfaces.
  Keep it on the monitoring network. The Compose file publishes only the app's public HTTP port for that
  service. Leave the internal port out of host port mappings and public proxy routes.
- **Moderation and governance:** the public activity feed (`/v1/activity?action=moderation.`) shows every
  moderation action. New reasons appear in the activity’s `note` field. To redact a note, send a moderator request to `POST /v1/moderation` with the activity ID, kind `activity_note`, field `note`, action `hide` and a reason. Use `restore` with the same target to reveal it again.

| Metric                          | Type      | Labels                                                                                                      |
| ------------------------------- | --------- | ----------------------------------------------------------------------------------------------------------- |
| `http_requests_total`           | Counter   | `method`, `route`, `status`                                                                                 |
| `http_request_duration_seconds` | Histogram | `method`, `route`, `status_class`                                                                           |
| `http_requests_in_flight`       | Gauge     | None                                                                                                        |
| `db_errors_total`               | Counter   | `code` (two-character SQLSTATE class observed at the HTTP boundary)                                         |
| `rate_limit_decisions_total`    | Counter   | `policy` (catalogue name), `outcome` (`allowed`, `denied`, `fail_open`, `fail_closed`)                      |
| `password_hash_queue_depth`     | Gauge     | None                                                                                                        |
| Node process defaults           | Various   | Runtime metrics from `prom-client`, including event-loop lag, heap, GC and file descriptors where supported |

HTTP metrics describe public requests. Route labels come from registered patterns and use `unmatched` for
requests without a registered route, including web files served by middleware. The duration buckets are
5, 10, 25, 50, 100, 250 and 500 ms,
then 1, 2.5, 5 and 10 seconds.

## Maintenance tasks

| Task                                                                                 | How                                                                           |
| ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Rebuild multilingual search after an analyser change or restore                      | `node apps/api/dist/rebuild-search.js` (`npm run search:rebuild` from source) |
| Recompute derived metrics (after changing the metrics algorithm, or after a restore) | `node apps/api/dist/rebuild-metrics.js`                                       |
| Seed base topics on a new database                                                   | `node apps/api/dist/seed.js` (idempotent)                                     |
| Appoint or change roles without an admin                                             | `node apps/api/dist/set-role.js <handle> <member\|moderator\|admin>`          |
| Deactivate an abusive account                                                        | A moderator or admin calls `POST /v1/people/:handle/deactivate` with a reason |

### Federated sign-in

For initial launch apply [AUTH-01](../agents/production/launch-remediation.md#auth-01)
worldwide. Prefer local email and password if eligible. Keep Google and GitHub off.
Yandex ID is under investigation. Require working international registration
and recovery without a Russian phone number before launch. The configuration
reference below describes available adapters.

Register the exact callback URL under `PUBLIC_BASE_URL`, for example `https://archive.example/v1/auth/oauth/google/callback`. The available provider path values are `google`, `github` and `yandex`. Their scopes are `openid email`, `user:email` and `login:info`. Each provider requires its own client ID and secret. All default to disabled. Production requires HTTPS and secure cookies. Rotating the shared OAuth cookie secret invalidates in-flight sign-in and registration cookies. Keep authorization codes and callback query strings out of proxy logs.

Decision 13 keeps ORCID disabled until its S256 enforcement is verified, including rejection of an incorrect verifier. Tests exercise the candidate flow with a fake provider. [ORCID discovery](https://orcid.org/.well-known/openid-configuration) · [Google OIDC](https://developers.google.com/identity/openid-connect/openid-connect) · [GitHub OAuth](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/authorizing-oauth-apps) · [Yandex PKCE](https://www.yandex.com/dev/id/doc/en/codes/code-url)

### Account mail

Launch requires `REGISTRATION_MODE=verified-first`. The current production Compose file
does not pass the setting to the API. [REG-02](../agents/production/launch-remediation.md#reg-02)
tracks that gap. Verify the effective flow before opening registration.
[Public edits require verified email](../agents/production/launch-remediation.md#reg-01)
in both signup modes, independent of the trust tier setting. Include existing staff in
verification checks before rollout. If reverting to an older build without this guard,
keep public writes closed and preserve verification records and contribution history.

Configure the same public origin, SMTP connection and private `RATE_LIMIT_KEY_SECRET` on the app and workers.
Include `mail` in the queues processed by at least one worker. SMTP receives a stable Message-ID for each job.
Delivery is at least once. Retries reuse the link while its token is live. The development log transport
prints working links and is intended for a private local console. Keep SMTP credentials and the worker key
out of logs. Verify sender-domain SPF, DKIM and DMARC with the chosen provider before public deployment.
After inviting existing members to verify, operators can set `TRUST_REQUIRE_VERIFIED_EMAIL=true` across API instances. The default is false. The age setting operates independently.

Keep `LEGAL_TERMS_VERSION` unset until the approved texts are served.
Before launch verify [TERMS-01](../agents/production/launch-remediation.md#terms-01).
The current account fields alone cannot identify each accepted translation.
For a dispute, retrieve the exact approved terms and language accepted at the
relevant time. English is the drafting reference. A later locale preference
or deployment must never replace that evidence.

The daily `trust.recompute` job rebuilds the established marker. The daily `security_events.purge` removes events at least 90 days old. Owner-facing reads enforce the same cutoff between purges. The API exposes security history only to its owner. Any operator investigation must have a documented reason.

## Moderator handbook

Choose **Moderator queue** from the account menu, or request `GET /v1/moderation/cases`. Start with critical cases (target four hours), then standard (48 hours) and low (seven days). Filter by severity, reason, target language, assignee or state. Unknown field languages use `und`. Report weight and waiting time affect the order.

Read the subject, reports, author history and earlier decisions in case detail. Choose **Show more** for older evidence. API clients pass the last returned ID as `beforeReport` or `beforeDecision`. Claim the case for 30 minutes. Claim again to renew or release it when handing it over. Leave cases you reported or authored to another moderator.

Apply the [content policy](../user/content-policy.md). Choose `no_action` with reason `none` for permitted or doubtful content. Hide a whole subject or redact a particular field for a policy violation. State the reason in public terms without quoting the harmful text, naming the reporter or including private evidence. The internal note is visible only to moderators. Restore and unredact decisions retain the earlier history.

For suspected child-safety material, restrict access immediately and follow the [restricted handling procedure](runbooks/legal-removal.md). Hide confirmed material immediately. The project owner coordinates urgent reporting. When the owner is unreachable, the specially trained independent moderator coordinates under reviewed, owner-approved procedures. Limit access and log every action. Appointment, training and approval of the jurisdiction-specific procedure remain open under [MOD-07](../agents/production/launch-remediation.md#mod-07).

For a legal notice, use the operator’s private contact channel and refer questions of validity or required erasure to the operator. Only the project owner may approve manual account erasure. Record the target, reason and a non-identifying sender reference through `POST /v1/moderation/notices`. The reference survives in the staff decision basis.

For a deactivated author who contacts the operator, verify their identity against the account through the private contact channel. Use the same endpoint with the original decision ID, appellant ID, reference and their statement. A reviewer independent of the intake moderator and original decision maker can uphold the decision with `no_action` or reverse its original action. Reinstatement preserves profile redactions.

Set **Public review languages** on your account profile, or use `PATCH /v1/me` with `languages`. An empty list includes every language. An explicit queue language overrides the list. Use `moderation_decision_seconds{severity}` to monitor the four-hour, 48-hour and seven-day targets. Public time-range statistics use the decision date for outcomes and the filing date for appeals.

From case detail or the member’s profile, open the account actions and choose **Restrict posting**, **Lift posting restriction** or **Hide visible contributions**. Record the policy reason and public explanation. Restriction dates use local time. Bulk clean-up runs on the default job queue. Each transaction processes at most 32 contributions on one registered surface and records an itemised activity for each change. Retrying a committed page preserves subsequent decisions. The appeal restoration job restores rows that still point to the original bulk decision. Follow the existing dead-letter replay procedure for failed jobs.

### Legally required erasure

The archive is append-only by design: moderation _hides_ content, it never deletes it. When the law requires
real deletion (a court order, or a data-protection request that cannot be met by anonymising the person's
profile), an operator performs a deliberate, recorded procedure inside one transaction:

```sql
BEGIN;
ALTER TABLE comments DISABLE TRIGGER comments_guard;          -- only the table(s) concerned
UPDATE comments SET body = '[removed: legal request #123]' WHERE id = '…';
ALTER TABLE comments ENABLE TRIGGER comments_guard;
WITH erased AS (
  INSERT INTO activities (action, subject_kind, subject_id)
  VALUES ('moderation.erased', 'comment', '…') RETURNING activities.id
)
INSERT INTO activity_notes (activity_id, note) SELECT erased.id, 'legal request #123' FROM erased;
COMMIT;
```

For account erasure, the self-service request revokes all sessions and queues the worker for fourteen days later. Manual account erasure requires identity verification, explicit project owner confirmation for the target account and a complete restricted audit trail. Follow the [erasure procedure](runbooks/legal-removal.md). The current command does not enforce these controls. [ERASE-01](../agents/production/launch-remediation.md#erase-01) tracks the gap.

Erasure removes credentials, pending mailbox registrations, export data and private security history. The pseudonymous person still owns the original contributions. The public `person.deleted` entry contains no identifying payload.

The current service assigns “Former contributor” to everyone on erasure.
Q56 keeps this default and adds an optional continuing pen name to the launch
requirements. [LIC-02](../agents/production/launch-remediation.md#lic-02)
tracks the unimplemented choice, withdrawal via receipt or privacy request
and restore checks. A retained person ID can still link contributions.

Restrict the pseudonymous `erasure_log` to operators and retain it through the longest restorable backup.
Configure `ERASURE_JOURNAL_DIR`, `ERASURE_RECEIPT_DIR` and `ERASURE_JOURNAL_KEY` for the worker and manual
operator. Use the worker environment for `erase-account.js`. Set `LOCAL_ERASURES_ONLY=true` only for
local fixtures. Follow [journal provisioning and recovery](../../deploy/recovery/README.md) to import
prior erasures, verify the watermark and replay idempotently. Keep the service isolated on any gap.

Generate `SECRETS_KEY` once with a cryptographically secure generator (for example `openssl rand -base64 32`). Store it in the deployment secret store and protect its backup with the database backup. Every API instance must use the same key. Changing it without re-encrypting the seeds invalidates existing authenticator codes. The export worker needs the configured mail transport and stable mail-link key. It sends a one-time link in a URL fragment. A signed-in owner downloads the ZIP with an explicit request. The hourly purge removes expired exports.

## Runbooks

The [game-day report](../agents/production/game-day.md) records the local alert deliveries, recovery
boundaries and outstanding failures. During a single-instance outage check the public probe as well
as origin metrics. Caddy can return 502 before a request reaches the API.

- [Deploy and roll back](runbooks/release.md)
- [Database failover and restore](runbooks/database-recovery.md)
- [Spam or abuse wave](runbooks/abuse.md)
- [Inference outage or misbehaviour](runbooks/moderation-model.md)
- [Legal removal and account erasure](runbooks/legal-removal.md)
- [Account or key compromise](runbooks/compromise.md)
- [Secret rotation](runbooks/secret-rotation.md)
- [Mail delivery failure](runbooks/mail-delivery.md)
- [Data expiry](runbooks/retention.md)

## Data map and retention

These are engineering rules for the current deployment. The owner approves the public
[privacy notice](../user/privacy.md), provider agreements and handling rules for legal records.
Schedule intervals add to the stated ages. Keep the worker, collector and host jobs monitored.

**Launch requirement · Q63–64.** The token schedule below still needs revision.
[RET-01](../agents/production/launch-remediation.md#ret-01)
requires removal on the first hourly cleanup after 48 hours, retaining only
anonymous aggregate statistics and legally required records for abandoned signups.
[RET-02](../agents/production/launch-remediation.md#ret-02) requires deletion of
other link records on the first hourly pass after use, replacement, revocation
or expiry. Verify delayed security notices independently of token storage before
enabling this schedule. Check catch-up after outages and before reopening a restore.

**Private security history · Q65.** The 90-day window applies to account
settings and exports. The export currently lacks the history cutoff.
[RET-03](../agents/production/launch-remediation.md#ret-03) tracks delayed
downloads, automatic cleanup and earlier erasure of linked events and ZIPs.
Handle mandatory preservation separately.

**Network identifiers · Q66.** The current schedule retains the network
field with the event. [RET-04](../agents/production/launch-remediation.md#ret-04)
requires a separate seven-day cutoff, restricted investigation access and
an audit of all access. Verify clearing on restored copies before reopening.
Keep addresses and identifiers out of the audit itself.

**Ended sessions · Q67.** The current 30-day post-session threshold below
must change before launch. [RET-05](../agents/production/launch-remediation.md#ret-05)
requires the first hourly cleanup after expiry or revocation, preserving
active sessions and separately required legal records. Invalidation must
work even when the worker is down.

**Private moderation evidence · Q68.** The current storage below lacks
expiry. [RET-06](../agents/production/launch-remediation.md#ret-06) requires
removal after the applicable appeal window and reviews close, with at most
seven additional days for necessary final checks. Remove sooner on completion.
Preserve independent legal holds and public facts. Do not disable history guards.

**AI moderation assessments · Q69.** The current storage below lacks expiry.
[RET-07](../agents/production/launch-remediation.md#ret-07) requires a 30-day
limit from creation for individual assessments, including cache use. Preserve
anonymous statistics. Restrict necessary case, appeal and legally required
evidence separately. No production mode change follows from this policy.

### PostgreSQL

| Tables                                                                                                                                                                                                                                                             | What and why                                                                                                                                             | Retention and enforcing mechanism                                                                                                                                                                                                          | Responsible operator and procedure                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------- |
| `people`                                                                                                                                                                                                                                                           | Handle, name, languages, role, capacities, biography and affiliation for public attribution and discovery                                                | Profile through account lifetime. `account.erase` replaces identifying profile fields and retains the former contributor row and identifier for history                                                                                    | Identity operator, [legal removal](runbooks/legal-removal.md)                                              |
| `accounts`, `account_identities`                                                                                                                                                                                                                                   | Mailbox, password hash, external identity subject, preferences, trust, restrictions, age and terms confirmations for access and account administration   | Account lifetime. `account.erase` removes the account and cascades identities after the 14-day self-service grace period, or on authorised operator action                                                                                 | Identity operator, [legal removal](runbooks/legal-removal.md)                                              |
| `account_totp`                                                                                                                                                                                                                                                     | Encrypted authenticator seed, recovery-code digests, setup session and replay marker                                                                     | Disable or `account.erase` removes enrolment. Hourly `sessions.purge` removes unconfirmed enrolment when its setup session is no longer active                                                                                             | Identity operator, [compromise](runbooks/compromise.md)                                                    |
| `account_tokens`                                                                                                                                                                                                                                                   | Token digest, current or prior mailbox and pending registration profile, credentials, consent and provider binding for mail flows                        | Links valid for 1, 24 or 48 hours by purpose. Daily `account_tokens.purge` removes rows 30 days after expiry. Erasure removes matching account and mailbox rows earlier                                                                    | Identity operator, [data expiry](runbooks/retention.md)                                                    |
| `sessions`                                                                                                                                                                                                                                                         | Account, token digest, recognized client family, dates and second-factor status for session management                                                   | Hourly `sessions.purge` removes rows 30 days after expiry or revocation, whichever comes first. `account.erase` removes them immediately at erasure                                                                                        | Identity operator, [compromise](runbooks/compromise.md)                                                    |
| `security_events`                                                                                                                                                                                                                                                  | Account where known, keyed network digest, client family and events for private security history                                                         | Daily `security_events.purge` at 90 days. `account.erase` removes linked rows earlier                                                                                                                                                      | Security operator, [data expiry](runbooks/retention.md)                                                    |
| `account_exports`                                                                                                                                                                                                                                                  | Owner, token digest and ZIP containing the account data and activity supplied for access requests                                                        | Seven days from request, reset when built. Successful download clears the ZIP. Hourly `sessions.purge` removes expired rows. `account.erase` cascades                                                                                      | Identity operator, [data expiry](runbooks/retention.md)                                                    |
| `rate_limits`, `used_registration_challenges`                                                                                                                                                                                                                      | Keyed network and mailbox buckets or account budgets, and one-use proof salts for abuse defence                                                          | Minute schedule `rate_limits.purge` removes elapsed budgets one minute after debt ends and proof receipts at expiry. Proofs last five minutes                                                                                              | Worker operator, [abuse](runbooks/abuse.md)                                                                |
| `jobs`, `moderation_holds`                                                                                                                                                                                                                                         | Task references and bounded errors for retries, plus temporary publication state linked to an author and subject                                         | Hourly `jobs.purge` deletes done and failed rows after 7 and 30 days from completion respectively, cascading holds. Pending and running work stays until processed. Readers honor the hold deadline even if processing stops               | Worker operator, [data expiry](runbooks/retention.md) and [inference outage](runbooks/moderation-model.md) |
| `ideas`, `idea_revisions`, `idea_topics`, `idea_stewards`, `stage_transitions`, `idea_relations`, `claims`, `idea_claims`, `sources`, `evidence`, `arguments`, `comments`, `initiatives`, `outcomes`, `evaluations`, `stances`, `involvements`, `person_expertise` | Contributions, attribution, expertise, links, citations, signal and stewardship facts for the archive                                                    | Archive lifetime, no scheduled purge. Visibility acts on covered surfaces. `account.erase` changes the profile behind attribution, and contributed text may still identify people                                                          | Archive and moderation operators, [legal removal](runbooks/legal-removal.md)                               |
| `activities`, `activity_notes`, `content_visibility`                                                                                                                                                                                                               | Actor and subject references, activity ledger, notes and current visibility for attribution and enforcement                                              | Archive lifetime. Visibility filters public reads. Identifying text requires individual review. No scheduled purge                                                                                                                         | Moderation operator, [legal removal](runbooks/legal-removal.md)                                            |
| `moderation_cases`, `reports`, `moderation_decisions`, `appeals`, `moderation_assessments`                                                                                                                                                                         | Case parties and staff, private reports and notes, appeals, reason statements, model labels, hashes and subject references for review and accountability | No automatic purge. Case and assessment history is retained. The owner must approve a retention policy and guarded procedure for private evidence before launch                                                                            | Moderation lead and legal operator, [legal removal](runbooks/legal-removal.md)                             |
| `search_documents`                                                                                                                                                                                                                                                 | Extracted profile and contribution text and identifiers for search                                                                                       | Updated with source edits, visibility and erasure. `search.reconcile` repairs sampled drift daily. Rebuild regenerates from current data                                                                                                   | Search operator, [database recovery](runbooks/database-recovery.md)                                        |
| `idea_metrics`, `lens_statistics`, `ranking_entries`, `ranking_generations`                                                                                                                                                                                        | Derived signals, idea IDs, aggregates and ranking snapshots for discovery                                                                                | Current projections follow their sources. `metrics.decay_attention` applies the 30-day attention window daily. `metrics.lens_statistics` clears expired ranking generations and their entries every minute. Continuations last ten minutes | Metrics operator, [data expiry](runbooks/retention.md)                                                     |
| `erasure_log`                                                                                                                                                                                                                                                      | Pseudonymous person ID and erasure time to replay deletions from older copies                                                                            | At least through all restorable copies. No current safe pruning procedure. Replay verifies the whole protected receipt set                                                                                                                 | Recovery operator, [database recovery](runbooks/database-recovery.md)                                      |

`topics`, `topic_translations`, `job_schedules` and `moderation_control` store taxonomy, schedules
and health or breaker state. They have no account fields.

### Other copies and processors

| Store                                                                                   | What and why                                                                                                                                                                                                                                                                                                                           | Retention and enforcing mechanism                                                                                                                                                                                                                                                                                              | Responsible operator and procedure                                                                                         |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------- |
| API memory and browser cookies                                                          | Session cache, in-memory network budgets, session token, short-lived federated sign-in state or pending signup, and language preferences                                                                                                                                                                                               | Cached sessions usable for at most 30 seconds, physically evicted on reread, invalidation, capacity pressure, listener disconnect or process exit. Memory budgets swept every 30 seconds when expired. Browser expires cookies per flow or account session lifetime. Preferences can be cleared in the browser                 | Identity and edge operators, [compromise](runbooks/compromise.md)                                                          |
| Origin stdout, collector, host spools, optional error reporter and provider diagnostics | Redacted errors and request diagnostics, request IDs, route patterns, status, release and optional actor IDs for security and incident response. Browser beacons provide bounded anonymous diagnostics and aggregate vitals. Raw network data is processed at ingress. Access logging is disabled in the reference Caddy configuration | Q71 requires automatic deletion after 14 days from event time across copies, restricted access, sanitized errors and no unnecessary user IDs. Verify before launch. Preserve anonymous aggregates and legally required records. Exclude credentials and callback URLs                                                          | Observability operator, [data expiry](runbooks/retention.md)                                                               |
| SMTP provider, sign-in providers and operator correspondence                            | Address, message and delivery data, federated login identifiers and contact or incident records to deliver mail, authenticate and respond to requests                                                                                                                                                                                  | Q72 delivery metadata ≤14 days from first submission. No tracking, unnecessary archives, bodies or tokens in diagnostics. Q73 routine correspondence ≤14 days from resolution. Preserve active enquiries, necessary evidence, shorter deadlines and legal duties. Verify provider expiry. Sign-in rules pending                | Service owner, [mail delivery](runbooks/mail-delivery.md) and [legal removal](runbooks/legal-removal.md)                   |
| Inference processes and optional shared cache                                           | Content transiently sent to private classifiers, or public responses temporarily cached at the edge                                                                                                                                                                                                                                    | Inference prompt logging disabled. Cache uses origin expiry and `cache.purge` after visibility changes. Shared HTML and API caching remain disabled pending provider evidence                                                                                                                                                  | Worker and edge operators, [inference outage](runbooks/moderation-model.md) and [legal removal](runbooks/legal-removal.md) |
| Release preflight volume                                                                | Private database dumps for deployment preflight                                                                                                                                                                                                                                                                                        | Hourly [host job](../../deploy/preflight-retention.crontab) removes matching complete or partial files at 30 days                                                                                                                                                                                                              | Release operator, [data expiry](runbooks/retention.md)                                                                     |
| Off-site dumps, WAL archive, restore scratch space, erasure journal and receipts        | Database snapshots, captured writes and protected deletion markers for disaster recovery                                                                                                                                                                                                                                               | Q74 requires 30 daily full dumps and no monthly copies. Nightly code retains 12 monthly generations. Verify lifecycle and version expiry. Require verified PITR for 14 days or more. Destroy scratch copies after verification. Keep journal and receipts through every restorable copy. No safe journal pruning procedure yet | Recovery operator, [database recovery](runbooks/database-recovery.md)                                                      |

## Scaling

### Measuring the origin

The [load fixture](../../load/compose.yml) runs a private Compose network with one 2-vCPU API and a 4-vCPU PostgreSQL database. The default fixture has 100,000 ideas. For a smoke run, pass `--ideas 200` to the seed command and set `IDEAS=200` for k6. The seed requires an empty database named `ipx_load_<name>`. It writes facts in one transaction, prepares metrics with the existing writer in batches and runs the search rebuild. Use `--rebuild-only` after an interrupted projection build. Fixture sessions expire after seven days. Use `--sessions-only` to renew them.

For a host-side run, set `DATABASE_URL` to an isolated local PostgreSQL fixture database and use `npm run db:seed:load -- --ideas 200`. To reproduce the growth run in containers, start in the repository root in a POSIX shell:

```sh
export COMPOSE_PROJECT_NAME=ipx-load COMPOSE_FILE=load/compose.yml
export SECRETS_KEY="$(openssl rand -base64 32)" LOAD_SECRET="$(openssl rand -hex 32)"
docker compose build seed ipx-load-api
docker compose up -d --wait postgres
docker compose run --rm seed
docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U ideaproxima -d ipx_load_growth -f /load/inventory.sql
```

For comparisons, start each run on a fresh copy of the prepared fixture. Keep the source database idle while PostgreSQL copies it. The session seed and the idea count must match on k6. For example:

```sh
export LOAD_DATABASE=ipx_load_run1
docker compose exec -T postgres createdb -U ideaproxima -T ipx_load_growth "$LOAD_DATABASE"
docker compose up -d --wait ipx-load-api
docker compose exec -T postgres psql -X -U ideaproxima -d "$LOAD_DATABASE" -c 'select pg_stat_statements_reset()'
for SCENARIO in browse search signed-in viral; do
  export SCENARIO
  docker compose run --rm k6
  docker compose exec -T postgres psql -X -U ideaproxima -d "$LOAD_DATABASE" -f /load/top-statements.sql
done
docker compose exec -T postgres psql -X -v ON_ERROR_STOP=1 -U ideaproxima -d "$LOAD_DATABASE" -f /load/plans.sql
docker compose down
```

k6 reports HTTP duration per request, including failures, and exits nonzero on a missed budget. Keep the failed results. Each scenario runs separately at fixed concurrency. The signed-in workload uses distinct actors from the 200-person vote burst. Read the API status counts alongside the percentiles. The fixture keeps synchronous metric refresh, raises rate-limit allowances for the single k6 client and runs without a worker. The project volume retains the source dataset across `down`. Use a new `LOAD_DATABASE` for each comparison. The emerging lens has a rolling 30-day window, so replay both revisions against same-age copies when comparing on a later date.

Both Compose databases preload `pg_stat_statements`. On an existing development volume, recreate the PostgreSQL container with the updated Compose settings, then run `CREATE EXTENSION IF NOT EXISTS pg_stat_statements` in the database to inspect. Reset statistics only on a dedicated benchmark instance. [Growth baseline and capacity](../agents/production/09-read-scalability.md#capacity-model)

After applying migration 0029 to an existing populated database, run `npm run metrics:rebuild` before directing discovery traffic to it. The operator rebuild fills the rolling window, recomputes the median and publishes fresh lens generations. With a worker running, `metrics.decay_attention` batches the 30-day window daily and `metrics.lens_statistics` refreshes the median and purges expired generations every minute. First-page requests share generations published in the last minute. A cold lens builds once under a per-lens lock. Continuations may use that generation for ten minutes. With jobs off, publication also reclaims expired generations of that lens.

For the phase B measurements, `load/read-plans.mjs` uses each checkout's services, captures their bound SQL with Drizzle and runs `EXPLAIN (ANALYZE, BUFFERS)` on distinct reads. It rolls back the diagnostic graph and rebuttal chain. Run it with `node --import tsx load/read-plans.mjs` and a dedicated Step 29 copy in `DATABASE_URL`. Run `load/step-29-plans.sql` after the browse workload for the page at position 10,000 and the maintenance plans. Keep the four k6 workloads separate and reset statement statistics before the first workload.

### Verify an anonymous link preview

Set `PUBLIC_BASE_URL` to the external HTTP(S) origin. It supplies canonical, image and sitemap URLs
independently of the request host. Against a built instance with the demo data, run

```sh
curl -i --compressed -H 'Accept: */*' "$PUBLIC_BASE_URL/ideas/water-cleaning-nanorobots"
curl -i "$PUBLIC_BASE_URL/robots.txt"
curl -i "$PUBLIC_BASE_URL/sitemap.xml"
```

For another instance substitute a visible idea slug. Expect 200 with a title, summary and topic links
in the raw HTML. The canonical and Open Graph URLs must use the slug even for an ID request. Fetch the
image at `/preview.png`. Follow an index entry and verify its absolute links. Anonymous documents and
XML use `s-maxage=30` and weak ETags. An unchanged `If-None-Match` returns 304. A missing, hidden or
held idea returns 404 with `noindex` and `no-store`, including for staff. Verify removal from a previously
warmed shard after the purge worker runs when the deployment has an edge adapter.

### Browser telemetry

`POST /v1/telemetry` receives anonymous same-origin beacons, limited to 30 per minute per network key.
It ignores session credentials and persists only the rate limiter's budget state when using the shared
PostgreSQL store. It emits `web_errors_total{route,release}`, `web_vitals_seconds{metric,route}` for LCP,
INP and TTFB, and `web_cls{route}` for layout shift. Error reports appear at warn level with the request ID.
The diagnostics use fixed error descriptions, a route pattern and optional build asset coordinates.
Browser text, full URLs, account identifiers and user agent strings are excluded.

Set `APP_COMMIT` consistently at build and runtime. The image sets the browser release from the same
build argument. Reports claiming another release use the bounded `unknown` label. Aggregate vitals
report browser-supported measurements only, and the 10% sample represents full document loads.

### Scaling the deployment

Configure a shared proxy to bypass **lookup and storage** whenever a request contains `Cookie` or `Authorization`, even if the value is empty or the session has expired. Cache only explicitly public successful GETs, keyed by the full URL including its query and by the origin's `Vary` headers. Honor `private, no-store` and `Set-Cookie`. A fresh anonymous hit can otherwise mask a member's language preference or a moderator's view. The default `cache.purge` handler completes without an external call. The plan 10 adapter must evict every query and representation variant of each supplied path. Content lists and search expire within one minute.

Budget one dedicated session-listener connection per API in addition to its query pool. It reissues LISTEN every 350 ms and permits cached reads for at most 750 ms after the start of the last confirmed round trip. Socket loss, reconnection or expiry flushes the 10,000-entry LRU. An unhealthy listener sends reads to the primary. Individual entries expire within 30 seconds and by session expiry. For a repeatable read comparison, use `load/cache-reads.mjs` on the local `ipx_load_step30` growth copy. [Phase C measurements](../agents/production/09-read-scalability.md#phase-c-growth-comparison)

Multiple API instances can share endpoint budgets with `RATE_LIMIT_STORE=postgres` behind a load balancer. Known future steps, in the order they are likely to be needed:

1. Evaluate the existing `METRICS_REFRESH_MODE=async` with a dedicated worker when signal writes exceed the
   latency or contention thresholds in the scaling notes. Measure write-to-visible lag alongside throughput.
2. Keep shared HTML and API caching disabled at launch. Revisit anonymous public reads only if
   [international measurements](../agents/production/launch-infrastructure.md#public-delivery-options)
   justify it and the [edge requirements](../../deploy/edge.md) still pass.
3. Read replicas for public read traffic when the documented threshold is reached.
4. Semantic search (pgvector) in the same database.

Details: [`docs/agents/architecture.md`](../agents/architecture.md#scaling-notes-apply-when-needed-not-before).
