# 14 — Launch readiness

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/14-launch-readiness-prompt.md`.

| Status     | Step 41 in progress · [Not ready](launch-readiness.md) · REG-01 local checks 2027-01-02 |
| ---------- | --------------------------------------------------------------------------------------- |
| Depends on | Every step before it in the [sequence](README.md#sequence-and-status) (steps 1–40)      |
| Unblocks   | The owner's launch decision                                                             |
| Size       | 1 session (step 41) · 1–2 engineer-days                                                 |

## Outcome

**Current scope.** The [execution order](launch-remediation.md#execution-order)
supersedes earlier instructions below to resume a full review. Work one
correction at a time under Step 41. Next is REG-02.
Use the original checklist for FINAL-01 once blockers have new evidence.

A written, evidence-backed answer to one question: **can the platform be opened to the public now?** The
answer is `Ready`, `Ready with accepted risks` (each residual risk has dated owner acceptance), or
`Not ready` (each blocker named, with the plan and phase that must fix it). The decision to launch stays the
owner's.

This session verifies; it does not build. A gap that takes less than about half a day to close and lies
inside an existing plan's scope may be fixed here, recorded under that plan's `## Implementation notes`;
anything larger becomes a blocker.

## Deliverable

`docs/agents/production/launch-readiness.md`: one section per area below, each item with its status
(`pass`, `fail`, `accepted risk`, `scheduled after launch`, `waiting`), the evidence (a test name, a command and its
output, a document) and, for a failure, the owning plan and phase. The verdict at the top.

## The checklist

### 1. Every finding has a disposition

Use exactly one row per ID in the [audit](api-audit.md). For a launch requirement name its closing step and proving test or measurement on the release candidate. Record API-2 (42), SEC-13 (43) and the partitioning part of PERF-10 (T2) as scheduled after launch, with the interim behaviour and owner. For PERF-10 verify the size monitoring and trigger now. A scheduled item is open and cannot count as a pass. A missing pre-launch proof blocks the verdict.
Repeat the four measured probes of the audit by hand and record the new numbers: login timing for known and
unknown e-mails; the hidden-claim ledger leak; slugs for Russian, Chinese and Arabic titles; search for
`двигатель` and inside a Chinese title.

### 2. The sequence is complete

Steps 1–40 are `Done`. Every plan's `## Implementation notes` has been read, and every deferred item in them
is either done or listed here.

### 3. Security

- Review Level 1 of OWASP ASVS 5.0.0. Record each versioned requirement ID, applicability, evidence and unresolved gaps for this candidate. [OWASP ASVS](https://asvs.owasp.org/)
- `npm audit` with no high or critical advisories; the image scan, the SBOM and secret scanning green in CI.
- On the production compose stack, booted from the published image: response headers (CSP, HSTS at the edge,
  `X-Content-Type-Options`, `Referrer-Policy`, `frame-ancestors`), cookie flags (`Secure`, `HttpOnly`,
  `SameSite`), CORS, `/metrics` and the inference ports unreachable from outside.
- Every endpoint declares its limits (the contract test) and every `/v1` request passes L1.
- Hostile-input tests exist for every place where user text reaches HTML outside React (plan 13's metadata,
  e-mail templates).
- Federated sign-in: `state`, PKCE, OIDC `nonce` where applicable, and a redirect target limited to same-origin paths.
- Staff actions require a recent second factor in the production configuration.
- A sample of logs from the game day contains no e-mail address, token, raw network address or search term
  (search the log with patterns).

### 4. Privacy

Exercise retention jobs for sessions, security events, jobs, tokens, rate-limit keys and personal exports.
Step 42 verifies retention for idempotency keys. Verify export and deletion end to end and erasure replay
in the restore drill. Reconcile the published privacy notice with the operations guide's data map.

### 5. Operations

Release and rollback performed by the workflow; three consecutive weekly restore drills passed (or the date
they will have); every alert made to fire once and reach a person; runbooks exist and each was rehearsed;
the game-day report's failures closed or accepted; dashboards live.

### 6. Moderation

The content policy approved by the owner and published in the product; reason codes final; time targets and
the queue's staffing known (the owner); the child-safety and legal-notice runbooks; the AI's mode at launch
per language, matching the gate results (decision 17); the circuit breaker and the fail-open path tested; a
hidden subject's URLs purged from the edge (the `cache.purge` job and the CDN adapter); every text surface in
the registry screened and hideable (the table-driven tests of plans 07 and 08).

### 7. Languages

`i18n:check` green; each language's status (`released` or `beta`) and reviewer; the browser audit, axe and the
performance budget passing in `de`, `ar` and `ja`; which policy texts are translated.

- [ ] **Mandatory before public launch · Q51–52 · 2026-12-30.** Complete
      [I18N-02](launch-remediation.md#i18n-02). Verify **48/48** current versions
      of the terms, privacy notice, content policy and contact page across all
      twelve languages. Match each [approval record](launch-legal-review.md#policy-approval-tracker)
      to the version served by the candidate, including dated Codex review and
      owner approval. Any missing, changed, unapproved or fallback-only entry
      keeps Step 41 **In progress** and the verdict **Not ready**. Interface
      beta status remains independent.

**Optional after launch · Q52.** An independent human legal or translation
review may assess the published versions and actual service. Record findings,
correct defects and reapprove changed versions. No outside review appointment
or fee is a launch prerequisite. The owner retains the launch decision.

### 8. Performance and capacity

The load test at the reference size on the production layout meets its budgets (plans 09 and 10); the
capacity tables of plans 08 and 09 hold measured values; the first-visit budget holds in a non-English locale.

### 9. The public web

Entity pages return real status codes and metadata; a link preview works for an idea (a plain HTTP fetch
shows title and summary); the sitemap lists no hidden content; the end-to-end suite passes on Chromium,
Firefox and WebKit; accessibility passes in both themes; no `TODO(owner)` remains in `docs/user/terms.md`,
`privacy.md` or `contact.md`.

### 10. Contract

`/v1` is frozen (the baseline committed with the owner's go-ahead, step 40) and the compatibility test is
green; the generated reference is fresh.

### 11. Owner decisions

Each row of the program's [decisions table](README.md#decisions-for-the-owner): decided, or explicitly
accepted with its default. The licences, the legal texts, the providers and the on-call arrangement are
launch conditions; the code licence is a condition for publishing the repository, not for the launch.

### 12. Documentation

`AGENTS.md`, `CLAUDE.md`, the root `README.md`, the guides and the agent documentation describe the system as it now is
(spot-check each plan's "Documentation to update" list); `npm run docs:check` passes.

### 13. The final run

`npm run check`, `npm run test:pg` and `npm run test:e2e` pass; the CI workflow is green on `main`; the
production compose stack boots from the published image with the example environment (test values for
secrets) and passes the smoke test.

## Rules

- Record the candidate Git SHA, image digest, effective modes and evidence dates. Re-run affected checks if the candidate changes, including after a small fix. Each pass needs a reproducible reference. An unmet mandatory gate or pending acceptance yields `Not ready`. Keep step 41 open until mandatory evidence exists and any residual risks have explicit owner acceptance.
- Never launch, deploy to production, switch a production mode or commit the `/v1` baseline.
- Do not soften a failure into an accepted risk; only the owner accepts risks.
- Calendar gates that have not elapsed (restore drills, reviews) are `waiting`, with the date they can pass.

## Documentation to update

The new `launch-readiness.md`; the program README (step 41's status); each plan touched by a small fix (its
`## Implementation notes`).

## Implementation notes

### Step 41 · Review checkpoint · 2026-12-27

**Not ready.** Verified Steps 1–40 on local `main` at
`9ebc048facb9f476380c9eee5563f3ba2f4af3e5`. Updated the sequence and this plan and added
[the launch report](launch-readiness.md). It maps all 58 findings, 70 ASVS Level 1 requirements,
the nine game-day issues and all 20 owner decisions. No product fixes or production actions.

On a clean clone, `npm run check` passed (439 tests, six PostgreSQL-only skips) and
`npm run test:pg -- --maxWorkers=4` passed 445. Both covered all 111 endpoints.
`npm run test:e2e` failed two Firefox navigations. The [final run](launch-readiness.md#13-final-run)
records browser evidence, hosted CI failure and the denied registry pull. The local Compose smoke,
rollback and isolated recovery drills passed. They cannot establish published-image or weekly evidence.

**Resume Step 41 only** with `prompts/api/14-launch-readiness-prompt.md`. Recheck the candidate
and published digest, green CI, Firefox, security and retention gaps, representative load and recovery,
consecutive weekly drills, CDN, human paging and provider evidence. Obtain the outstanding owner
decisions and dated dispositions listed in the report. Repeat affected checks on any changed candidate.
Keep this row open while mandatory evidence is missing. Launch is the owner's decision.
Step 42 requires a recorded launch date.

### Step 41 · Candidate recheck · 2026-12-27

**Not ready.** Updated `README.md` in this directory, this plan and `launch-readiness.md` for
Step 41 only. Local and remote `main` matched checkpoint
`a9b54f6f0037e8ff9d0068ee7faa5c7f1322584c`. The diff from Step 40 contains only review
documents. Rechecked the 40 preceding rows, unchanged contract hashes, 58 audit dispositions,
70 Level 1 IDs, 20 decisions and all nine game-day issues. The four original probes passed.
The duplicate-email response and pre-limiter rejection still reproduce. No new growth result,
weekly receipt, provider evidence or dated launch-risk acceptance was found.

On a clean clone, `npm run check` passed 439 tests with six PostgreSQL-only skips and
`npm run test:pg -- --maxWorkers=4` passed 445. Both covered all 111 endpoints.
The [final run](launch-readiness.md#13-final-run) records `npm run test:e2e` failures and hosted
run 32. The hosted rehearsal timed out on the previous build before upgrade. CI skipped
image scanning, SBOM and publication. The exact SHA pull returned `denied`.
The [report](launch-readiness.md) distinguishes the local image, scans, rollback, private
alert and synthetic restores from the outstanding release and operational gates.
No product fixes, baseline changes, pushes or production actions.

**Resume Step 41 only** with `prompts/api/14-launch-readiness-prompt.md`. Verify the current SHA,
green CI, published digest, smoke and rollback, browser reliability and the security and
retention gaps. Require representative load and recovery results, three consecutive weekly
drills, CDN and human alert evidence. Check decisions 2, 8, 12 and 16, staffing and dated
risk dispositions. Repeat affected checks. Keep the row open while required evidence is
missing. Only the owner can decide to launch. Step 42 remains gated on a recorded launch date.

### Step 41 · Recovery image and browser recheck · 2026-12-27

**Not ready.** Local and remote `main` matched the incoming checkpoint
`6a3d889170fcfaba5d24f08cb62c90832dc5daf5`. Updated the Step 41 row in `README.md`, this plan
and [the report](launch-readiness.md). Steps 1–40 remain Done. Only the three review files
changed since the freeze. Both OpenAPI hashes match. Reconciled all 58 audit findings,
70 ASVS Level 1 IDs, 20 decisions and nine game-day issues. The four original probes passed.
The duplicate-email disclosure and rejection before L1 still reproduce.

On a clean clone, `npm run check` passed 439 tests with six PostgreSQL-only skips.
`npm run test:pg -- --maxWorkers=4` passed all 445. Both covered all 111 endpoints.
`npm run test:e2e` failed the dark Firefox appeal journey. The other 370 tests passed
and four optional pseudo-locale tests skipped.
See the [final run](launch-readiness.md#13-final-run) for the separate SHA-stamped audit,
telemetry expectations and focused retests. No product, test or baseline edits in this commit.

[Run 33](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52041749282) passed upgrade,
rollback and monitoring but failed to fetch the pinned MinIO client. Both recovery pins were
cached locally and both registry lookups returned `insufficient_scope`. Local Compose, Trivy,
test alert delivery, retention and synthetic restores passed. CI skipped image scanning,
SBOM generation and publication. The exact GHCR pull returned `denied`. No push or live action.

**Resume Step 41 only** with `prompts/api/14-launch-readiness-prompt.md`. Verify fresh access
to both recovery images, green CI, published digest, smoke, edge and workflow evidence.
Recheck browser reliability, security, retention, representative load and recovery, three
weekly passes, CDN purge and human paging. Confirm decisions 2, 8, 12 and 16, staffing
and dated risk dispositions. Repeat affected checks for the current candidate. Keep the
row open while mandatory evidence is missing. Launch remains the owner's decision.
Step 42 requires a recorded launch date.

### Step 41 · Local candidate and elapsed restore slot · 2026-12-27

**Not ready.** Resumed local `main` at `d35a7428d815dfc9003e83280097eb1b3e98841e`.
Remote `main` was still its parent `6a3d889`. Only the Step 41 row in this directory's
`README.md`, this plan and [the report](launch-readiness.md) changed since Step 40 and
in this review. Verified Steps 1–40, the matching OpenAPI hashes, all 58 audit dispositions,
70 Level 1 IDs, 20 decisions and nine game-day issues. The four probes passed. Duplicate
registration still discloses an existing address and oversized requests still bypass L1.

In a clean clone, `npm run check` passed 439 tests with six PostgreSQL-only skips.
`npm run test:pg -- --maxWorkers=4` passed all 445. Both covered all 111 endpoints.
`npm run test:e2e` had 367 passes, four Firefox navigation timeouts and four optional skips.
The [final run](launch-readiness.md#13-final-run)
separates 21 passing Firefox checks on fresh fixtures with retries disabled from the full suite and the eight telemetry
expectation failures against the actual local image bundle. No test or product changes.

No hosted push run for the local SHA. [Run 33](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52041749282)
on the parent failed on the pinned MinIO client. Registry lookups and pulls failed for both
recovery pins. GHCR denied both full SHA pulls. Local source and image scans, SBOM, Compose
smoke and rollback, private monitoring, test alert, retention and synthetic restores passed.
At review time the December 27 weekly slot had elapsed with no receipt found. With no
scheduled successes evidenced, the next possible three Sundays are 2027-01-03, 2027-01-10 and 2027-01-17.
No dated launch-risk acceptance, publication, rollout or change to the frozen baseline.

**Resume Step 41 only** with `prompts/api/14-launch-readiness-prompt.md`. Check the current
local and remote SHAs, fresh pulls of both recovery pins, hosted CI and the published
digest. Require published-image smoke, edge and release workflow proof, reliable browsers,
security and privacy closure, representative load and recovery, three weekly receipts,
CDN purge and human paging. Recheck decisions 2, 8, 12 and 16, staffing and dated risk
dispositions. Repeat affected checks and keep the row open until mandatory evidence exists.
The owner decides whether to launch. Step 42 requires a recorded launch date.

### Step 41A · Owner decisions and remediation plan · 2026-12-31

Local interview started at `5a236d1`. The [register](launch-owner-decisions.md)
records Q01–82 through `d8ce3d3`. Preserve December 27 candidate
`d35a742`, December 26 game day `d2fbc17` and December 27 hosted run
33 on `6a3d889` as separate historical evidence. No corrective application
change or repeated release review in this planning session.

Use the [four scenarios](launch-infrastructure.md#four-deployment-scenarios),
[risk register](launch-risks.md), [policy tracker](launch-legal-review.md#policy-approval-tracker)
and [coverage cross-check](launch-remediation.md#coverage-cross-check).
0/48 current policy versions approved. No dated launch-risk acceptance.
The least costly public candidate priced exceeds both monthly limits.
Keep testing privately. Reprice after local corrections before staging.

The initial working-tree check passed typechecking and lint and stopped
at the pre-existing plan 08 spacing edit. Preserve it and local skills.
The next session must implement
the [dependency patch](launch-remediation.md#dep-01) and record actual
evidence. Do not start Step 42, publish, spend or deploy.

**Local verification · 2026-12-31.** In a clean local clone of `c61ad2a`,
`npm ci --ignore-scripts --prefer-offline --no-audit --no-fund` and
`npm run check` passed. Checked types, lint, formatting, 1,909 links in
71 tracked Markdown files, 12 locales, all 111 endpoint contracts and
both builds. PGlite passed 439 tests in 58 files. Six PostgreSQL-only
tests were skipped. The register cross-check found Q01–82 in order and
mapped all 20 original decisions, 58 audit findings, 70 ASVS requirements
and nine game-day issues. Mapping does not close a finding. No new browser,
PostgreSQL, recovery, load, hosted or provider evidence was collected.

### Step 41 · REC-02 · 2026-12-31

The owner requested this correction after CI 39 on `4d7c896`. The
[recovery rehearsal](10-deployment-and-operations.md#rec-02--2026-12-31)
passed locally with the new storage tool. Check the recovery, image scan,
browser and publication jobs on this commit before relying on hosted
evidence. The manual fixture does not count as a scheduled drill.
Continue with [DEP-01 items 1–2](launch-remediation.md#dep-01), including
the current advisory set. Keep the owner launch gate and Step 42 closed.

### Step 41 · CI-01 · 2026-12-31

The owner authorized publication, verification and the main workflow fix.
[Run 40 evidence](10-deployment-and-operations.md#ci-01--2026-12-31)
covers `a0e13ad`, including REC-02 on a fresh runner. Confirm the new
publication checks against the exact subsequent push. Keep each digest and
its SBOM with its own run. The separate staging rehearsal, outstanding
dependency fixes, Firefox stability and launch decision remain open.
Next local task is [DEP-01 items 1–2](launch-remediation.md#dep-01).

### Step 41 · WEB-01 · 2026-12-31 UTC

The owner prioritized [WEB-01](launch-remediation.md#web-01). Local
[release checks](10-deployment-and-operations.md#web-01) and
[browser checks](13-public-web.md#web-01) cover the correction.
Public repository and package exposure remains [open](launch-risks.md#web-r1).
Require explicit owner action before any publication, visibility change,
withdrawal or deployment. Repeat on the authorized candidate and real
edge. Continue locally with [DEP-01 items 1–2](launch-remediation.md#dep-01).
Step 42 remains closed.

### Step 41 · DEP-01 items 1–2 · 2027-01-01 UTC

[Plan 10](10-deployment-and-operations.md#dep-01) records the local
patch and tests. The full audit cleared all [eight advisory IDs](launch-risks.md#dependency-verification).
Keep the original deadlines, CI security checks, frozen v1 and owner
release gate. Continue with [DEP-01 item 3](launch-remediation.md#dep-01)
only. Verify the approved release by digest under CI-01 after publication
is authorized. No change to the launch verdict or Step 42.

### Step 41 · DEP-01 item 3 · 2027-01-01 UTC

[Local policy checks](10-deployment-and-operations.md#dep-01-item-3)
cover the dated backlog, scan failures, release refusal and a private
Q32 fixture. Keep hosted CI, authenticated feed reliability, scheduled
operation, human receipt, escalation and verified rollout open. No
production monitoring or notification was enabled. Next local work is
[WEB-02](launch-remediation.md#web-02). Step 42 remains closed.

### Step 41 · WEB-02 · 2027-01-01 UTC

[Plan 13 B](13-public-web.md#web-02) records the missing Firefox
navigation commit event, native load checks and three consecutive
targeted passes. The four-project local run passed with zero retries.
Repeat on hosted CI when authorized. Continue within Step 41 with
[WEB-03](launch-remediation.md#web-03) only. No launch or Step 42.

### Step 41 · WEB-03 · 2027-01-02 UTC

[Plan 13 B](13-public-web.md#web-03) records both local revision modes,
the wrong-SHA control and the historical digest comparison. Confirm
the updated workflow and retest the exact published candidate under
[CI-01](launch-remediation.md#ci-01) after explicit authorization.
Continue locally with [SEC-L1](launch-remediation.md#sec-l1) only.
Step 41 remains open. Step 42 requires launch.

### Step 41 · SEC-L1 · 2027-01-02 UTC

[Plan 03 B](03-rate-limiting.md#sec-l1) records the local accounting
correction and two-instance PostgreSQL results. Repeat the checks on
the authorized candidate and verify the actual proxy chain separately.
Security review remains open. Continue with [OBS-04](launch-remediation.md#obs-04)
within Step 41. No launch or risk acceptance.

### Step 41 · OBS-04 · 2027-01-02 UTC

[Plan 10 B/F](10-deployment-and-operations.md#obs-04) records the local
GD-09 correction, loss of all inputs and worker-absent recovery.
Require a repeat on the authorized candidate and human receipt under
[OBS-02](launch-remediation.md#obs-02). Continue with
[DOC-01](launch-remediation.md#doc-01) only. Step 41 remains open.

### DOC-01

**Step 41 · 2027-01-02 UTC.** Started on local main at
`cc3591e9cd237ec464d51f228c8077c8eca7f12c`. Verified [OBS-04](10-deployment-and-operations.md#obs-04)
from the collector, rules, dashboard and fixtures. Matched Step 40 at `9ebc048`
and the unchanged [v1 hashes](launch-readiness.md#10-contract). Reviewed the
[plan documentation lists](launch-readiness.md#12-documentation) against the checkout.
Counted 40 completed steps, 58 distinct audit IDs, 70 ASVS IDs, nine game-day
issues, 20 inherited decisions and Q01–82. Counts check coverage only.

Aligned both root agent guides, README, architecture, developer guide, operations
and moderation incident procedure. Corrected the Node floor, job modes, locale
status, generated outputs, Compose port conflict, [browser matrix](13-public-web.md#doc-01)
and [assessment alerts](10-deployment-and-operations.md#doc-01).

| Local check                                       | Result                                                                                                                                                                                                                                            |
| ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Command inventory                                 | Across 17 Markdown files (root guides, developer and operations guides, runbooks, audit, deployment and observability READMEs), all 28 distinct npm script names exist in the root manifest and all 14 referenced Node paths resolve after build. |
| Disposable PGlite with jobs off                   | `npm run db:seed:demo` seeded six people and seven ideas. `node dist/jobs.js list --state failed` from `apps/api` returned an empty list. `npm test -- apps/api/test/ideas.test.ts` passed 14 tests.                                              |
| `docker compose --profile demo config --services` | PostgreSQL, migration, API, worker and demo seed. No stack started.                                                                                                                                                                               |
| `node audit/run-e2e.mjs --list`                   | 106 Chromium, 102 Firefox, 102 WebKit and 69 phone entries including optional tests. `npx playwright test -c audit/playwright.config.ts --project=screenshots --list` listed 81 separately. Discovery only.                                       |
| `promtool test rules`                             | Network disabled, cached Prometheus v3.5.0, read-only `deploy/alerts`. Both `assessment.test.yml` and `dependencies.test.yml` passed. No delivery test.                                                                                           |

Used a clean local clone with `npm ci --prefer-offline --ignore-scripts --no-audit --no-fund`
to preserve the existing plan 08 spacing edit and untracked skills. Baseline
`npm run check` passed with 2,056 links in 72 Markdown files, 445 tests
in 58 files, six PostgreSQL-only skips and all 111 endpoints exercised
and contract-checked. Both builds passed, including 167 frontend files.
The corrected `npm run check` passed the same tests, endpoint and build
checks, including all twelve catalogues, with 2,110 links in 72 Markdown
files. A separate Prettier check confirmed the existing plan 08 edit
still fails formatting in the original working tree. No change to v1,
generated files, application code, CI or security checks.

Seven public owner placeholders remain. [I18N-02](launch-remediation.md#i18n-02)
requires 48/48 current versions approved and served, currently 0/48.
Repeat DOC-01 in wave 6. Continue with [REG-01](launch-remediation.md#reg-01)
only. Step 41 remains **Not ready**. No release, live alerts or risk acceptance.

### Step 41 · REG-01 · 2027-01-02 UTC

Verified DOC-01 at `b120940`. [Plan 04](04-accounts-and-trust.md#reg-01)
records local Q12 enforcement, private access, all-role write tests and
two-instance confirmation. UI feedback and redacted staging proof remain
gated. SEC-2 and the 0/48 policy approval gap remain open. Continue with
[REG-02](launch-remediation.md#reg-02) only. No risk accepted or launch authorized.
