# Step 41 · Launch remediation

Working register during the [owner interview](launch-owner-decisions.md). Step 41 remains
in progress and the [verdict](launch-readiness.md) remains **Not ready**. The entries
below supplement the historical review. Completed numbered steps stay closed.

## Execution order

**2027-01-02.** Planning baseline complete through Q82.
Step 41 stays **In progress** and **Not ready**. Next is **[REG-02](#reg-02),
verified-first signup**. Local evidence covers wave 1 and the REG-01 backend.
No live access, new choice or launch review is needed to start.
This queue supersedes the older repeat-review handoffs.

One focused correction or evidence pass per chat. Use the owning plan
and its notes. Do not reopen completed numbered steps. In each wave
work left to right on the first unblocked local part. Record partial
proof, the missing dependency and next eligible ID. Never wait for a
host before fixing a local defect. Complete remote acceptance later
against the exact corrected candidate. Keep completed work unless
a dependency changes. Do not advance to Step 42.

| Wave                       | Order within the wave                                                                                                        | Exit evidence or dependency                                                                                                                                                                                                                         |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1 · Local release blockers | [DEP-01](#dep-01), REC-02, WEB-01, WEB-02, WEB-03, SEC-L1, OBS-04, DOC-01                                                    | Clean install, reproducible recovery inputs, tested builds, browser and request regressions, reliable queue signal. Record inaccessible registries separately.                                                                                      |
| 2 · Security and workload  | REG-01, REG-02, SEC-A through SEC-D, PERF-W1, PERF-R1, PERF-R2, PERF-L1, CAP-01, OBS-01, HA-01                               | Preserve existing users and v1. Establish comparable local performance and failure evidence before buying compute.                                                                                                                                  |
| 3 · Privacy and operations | DRAFT-01, ERASE-01, RET-01 through RET-13, REC-03, DB-01, AUTO-01, OPS-01, OBS-03, OBS-02, REL-01, EDGE-01                   | Prepare synthetic fixtures, local corrections and drills. External storage, routing, accounts and people are later gates.                                                                                                                           |
| 4 · Policy and people      | LEG-01 analysis, AUTH-01, TERMS-01, LIC-01 through LIC-03, MAIL-01, MOD-01 through MOD-07, I18N-01, I18N-02                  | Review designs before UI changes. Obtain identity wording, lawful flows, staff and exact version approvals separately. Test the final texts after reconciling actual behaviour.                                                                     |
| 5 · Explicit authorization | COST-01, CI-01, REL-01, SEC-E, EDGE-01, WEB-04, HA-01, CAP-01, DB-01, REC-03, OBS-01 through OBS-04, AUTO-01, OPS-01, REC-01 | Verify clean published digest, staging, paid and external dependencies, real devices, coverage, alerts and elapsed drills. Repeat all provider-dependent items in waves 2–4 including authentication, mail, retention, rights and all 48 documents. |
| 6 · Final evidence         | DOC-01 reconciliation, then FINAL-01                                                                                         | One final review when mandatory evidence is ready. Carry forward only unaffected dated evidence. Owner decides launch.                                                                                                                              |

**Scheduling rules.** Wave 5 is a checklist of outstanding evidence.
Quote and approve staging separately from production. Run local storage
and failover fixtures before requesting trials. Once the authorized
environment works, start weekly drills and calendar observation while
subsequent sessions address other eligible items. Affected evidence must
be refreshed after a change. Do not count manual drills as scheduled
ones. A blocked legal or policy path can remain under review while
independent fixes continue. [EXP-01](#exp-01) is for Step 44.
Reserve 42–47 and T1/T2 for their [documented triggers](launch-readiness.md#2-sequence-and-deferred-work).

**Defaults for every brief.** Each ID is a tracked task brief. Use its
named plan, evidence, file links, tests and gates. Unless specified
otherwise, pre-launch items are mandatory, local work can begin when
inputs are ready, and no new owner choice is needed beyond the
[register](launch-owner-decisions.md). Use GPT-6.2 Astra at high effort
for security, recovery, policy-sensitive code and concurrency. Use
GPT-6.2 Sol at medium effort for bounded documentation and fixture work.
For Q52 analysis use the owner's review setting in [I18N-02](#i18n-02).
For entries without an estimate reserve 1–2 engineer-days for a bounded
test or 3–5 for a complex cross-service change, excluding reviews,
provider setup and calendar waits. Split larger briefs before coding.
Provider trials and people require authorization, current quotes, named
participants and redacted receipts. No permission to spend, publish,
contact others, deploy, accept risks or promote a database is implied.

Record baseline and retest, exact SHA, config, fixtures, relevant commands,
counts, failures and next ID here and in the owning plan. Run `npm run check`
plus applicable PostgreSQL, browser, migration and contract checks from
[AGENTS.md](../../../AGENTS.md). Compare identical workloads. Keep the
last compatible build and evidence. On failed checks block promotion,
revert the affected change safely or roll forward compatible schema
repairs. Preserve facts, secrets, existing accounts and erasure history.
Any unverified control remains open.

### Coverage cross-check

The [December 27 matrix](launch-readiness.md#1-audit-dispositions) is
the per-ID historical oracle at `d35a742`. All 58 rows are assigned
below, including regression coverage for previous passes. No promotion
of old results to a changed build.

| Audit group | Previous passes to preserve                                                   | Open or deferred work                                                              |
| ----------- | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| SEC (13)    | 1, 3–12 through request, session, MFA and throttling tests                    | 2 REG-01/02. 13 scoped clients at Step 43. SEC-L1 is an additional pipeline issue. |
| MOD (8)     | 1–8 through visibility, case, notice, appeal and enforcement regression tests | MOD-01–07, RET-06/07 and CAP-01 extend the prior checks. Shadow only.              |
| I18N (8)    | 1–8 through multilingual search, catalogue, slug, locale and layout tests     | I18N-01/02, WEB-04 and MAIL-01                                                     |
| PERF (11)   | 2, 3, 5–9, 11 through database, pagination and cache tests                    | 1 PERF-W1, 4 PERF-R2, 10 PERF-L1. PERF-R1 also required.                           |
| OPS (8)     | 1–5 through monitoring, deadline, drain and worker tests                      | 6 CI-01/REL-01/WEB-01/REC-02, 7 DB-01/REC-01/03, 8 HA-01                           |
| API (2)     | 1 frozen baseline and client compatibility                                    | 2 retried POSTs at Step 42                                                         |
| PRIV (3)    | 1 export, deletion and protected history tests                                | 2 LEG-01/TERMS-01/LIC-01–03, 3 RET-01–13/ERASE-01                                  |
| WEB (5)     | 1, 3, 5 through previews, telemetry and old-tab rollback                      | 2 MAIL-01/I18N-02, 4 WEB-02/03/04                                                  |

Totals 45 pass, ten fail, one waiting, two scheduled after launch.
Reconcile all [70 ASVS rows](#asvs-remediation) and all [20 owner
decisions](launch-owner-decisions.md#inherited-decisions). GD-01/02
map to PERF-R1/R2, GD-03/04 to PERF-W1, GD-05 to HA-01 and OBS-01,
GD-06 to CAP-01, GD-07 to DB-01 and REC-01–03, GD-08 to OBS-02/03,
GD-09 to OBS-04. Use each [game-day closure test](game-day.md#open-issues).

## Additional correction briefs

### REC-02

**Local pass · 2026-12-31.** The owner prioritized REC-02 after CI 39.
See [plan 10 evidence](10-deployment-and-operations.md#rec-02--2026-12-31).
The replacement uses one pinned image for both roles. Verify the hosted
rehearsal against this change and preserve the separate CI-01 release gate.
See [DEP-01](#dep-01) for the subsequent dependency work including the
[CI 38 follow-up](launch-risks.md#dep-r4--ci-38-security-failure).

**Clean recovery images · OPS-6/7, GD-07 · 10 C/D · high, 1–3 days.**
[Run 33](launch-readiness.md#13-final-run) stopped at the client pull.
The local fixture server pin also failed a fresh pull. Identify both
pins in the [Dockerfile](../../../deploy/recovery/Dockerfile) and
[rehearsal](../../../deploy/recovery/rehearse.mjs). Verify registry,
architecture, maintenance, licence, provenance and permissions from
a clean runner without cached layers. Retain accessible verified pins
or qualify a maintained compatible client and fixture by digest. Do
not float tags or erase local caches. Exercise every command used by
archive and restore. Require fresh pulls, reproducible tools built from
the candidate, retention tests, encrypted dump and PITR drills, marker
ordering, missing receipt and corrupt backup refusal. Test an unavailable
image fails closed. Keep prior tools for every retained generation.
Capture both digests, clean runner logs and version output. CI-01 owns
the final hosted run.

### WEB-02

**Local pass · 2027-01-01 UTC.** At `6370ca9` the full baseline failed
three Firefox navigations including the dark reviewer. The isolated
selection passed. [Plan 13 B](13-public-web.md#web-02) records traces,
protocol events and timings. After the correction three fresh 13-test
selections and the entire matrix passed without retries (375 passes,
four optional pseudo-locale skips). Require a hosted repeat on the
authorized candidate under [CI-01](#ci-01). Next local task is [WEB-03](#web-03).

**Firefox navigation · WEB-4 · 13 B · high, 2–4 days.** Use the
[four failures](launch-readiness.md#9-public-web) and their linked specs.
Compare full-suite and isolated load with the same worker count, seeds
and no retries. Capture outstanding resources, page lifecycle, navigation
events and app readiness on failure. Fix the demonstrated cause. Preserve
load assertions where relevant and all accessibility checks. No global
timeout increase or retry masking. Require both themes, small phone,
home, confirmation and independent appeal, three consecutive targeted
passes and a complete four-project run with zero unexpected failures
or retries. Report optional skips, counts and timings. Repeat on CI.

### WEB-03

**Local pass · 2027-01-02 UTC.** [Plan 13 B](13-public-web.md#web-03)
records both revision modes, eight expected wrong-SHA failures and
the cached run 41 digest comparison. Keep hosted checks and the
exact replacement digest open under [CI-01](#ci-01). Next local
task is [SEC-L1](#sec-l1).

**Revision telemetry · WEB-3/4 · 13 B · medium, 0.5–1 day.** The
[image diagnostic](launch-readiness.md#13-final-run) failed eight checks.
Pass an independently known expected revision from the build harness to
[policies.spec.ts](../../../audit/e2e/policies.spec.ts). Exercise both
unstamped and full-SHA bundles across four projects. Require both events
once each where expected, exact revision, redaction and no private URL,
with a wrong-SHA negative test. Never derive the expected revision from
the beacon itself. Keep both modes in CI and retest the published digest.

### SEC-L1

**Local pass · 2027-01-02 UTC.** At `0f8e77b` both oversize fixtures
reproduced 413, 200, 429. After the fix both returned 413, 429, 429.
[Plan 03 B](03-rate-limiting.md#sec-l1) records preflight, trusted identity,
exemptions, limits and PostgreSQL concurrency. Confirm ingress and
repeat on the authorized candidate. Next local task is [OBS-04](#obs-04).

**Early rejection accounting · 00 H2, 03 B · high, 1–2 days.** Reproduce
[413 then 200 then 429](launch-readiness.md#3-security) on a fresh synthetic
fixture. In [app.ts](../../../apps/api/src/app.ts) establish trusted
identity and charge L1 once before body handling or CORS can finish an
eligible API request. Preserve preflight semantics, safe CORS on errors,
size rejection, documented exemptions and cheap failure before session
or database work beyond the limiter. Test missing and malformed identity,
OPTIONS, oversize, ordinary, denied and exempt paths plus concurrent
PostgreSQL instances. A one-unit budget must be spent on the initial
oversize request, with the next eligible read denied. Assert no double
charge and retain all 111 existing endpoint declarations.

### OBS-04

**Local pass · 2027-01-02 UTC.** [Plan 10 B/F](10-deployment-and-operations.md#obs-04)
records the boundary, fresh maximum, separate missing signal and firing
and clearing with the worker stopped. Repeat on the authorized candidate.
Verify both tickets with a person under [OBS-02](#obs-02).
Next local task is [DOC-01](#doc-01).

**Lost worker signal · GD-09 · 08 C, 10 B/F · medium, 1–2 days.**
The [110.995-second backlog](launch-readiness.md#5-operations) was
visible only on API during worker loss. Correct [AssessmentQueueLate](../../../deploy/alerts/origin.yml)
to take the maximum fresh age across healthy API and worker observations.
Retain the >60 s ticket threshold at the next evaluation. Reconcile
the conflicting five-minute text, dashboard and rehearsal. Test 60,
61, absent worker, duplicate instances, drain and loss of all inputs
using promtool and the isolated stack. Missing telemetry must raise a
separate alert. Require firing and clearing with the worker absent and
a human receipt under OBS-02.

### DOC-01

**Local pass · 2027-01-02 UTC.** At `cc3591e` plus the guide changes,
[section 12](launch-readiness.md#12-documentation) records the cross-plan audit
and [plan 14](14-launch-readiness.md#doc-01) records commands and results.
Seven owner markers and 0/48 approvals remain under LEG-01 and I18N-02.
Repeat DOC-01 on the final candidate in wave 6. Next local work is
[REG-01](#reg-01) within Step 41.

**Guide accuracy · 10 B, 13 B, 14 §12 · low, 0.5 day.** Recheck
[known discrepancies](launch-readiness.md#12-documentation). Reconcile
`CLAUDE.md`, root README and developer testing guide with Node ≥22.19,
worker modes, locales, generated changelog, browser matrix and OBS-04.
Check example commands, owner placeholders and operating procedures
against the corrected code. Run formatting and link checks. Repeat the
cross-plan audit at handoff. Preserve generated files.

### HA-01

**Service loss · GD-05, OPS-8 · 10 A/B/F · high, 3–5 days.** The
single API produced 783 gateway failures. Extend [rehearsal](../../../deploy/rehearse.mjs)
and routing to drain between ready instances. Test process loss, whole
host loss, stale routing and failback with international probes. Measure
interruption, queue catch-up, session revocation across instances, shared
limits and write outcomes. Prove a surviving serving path, no split
writers and no automated database promotion. Repeat the 100-reader
journey after loss, Q16 release drill and OBS-01 monthly calculation.
Keep GD-05 open until failover and 99.5% are evidenced. Keep a working
single-host rollback only for controlled tests. Never declare it redundant.

### REC-03

**Independent erasure stores · GD-07, PRIV-1 · 10 C/E · high, 3–5 days.**
Test two independent stores against the [directory protocol](../../../deploy/recovery/README.md#provision-before-enabling-erasure)
with the actual worker and read-only recovery identities. Require atomic
exclusive creation, file and directory sync through power loss, current
consistent listings, protected prior entries and separately administered
receipts outside the primary domain. Deny overwrite, deletion and rollback
at the storage layer. Simulate stale paired snapshots, missing recent
receipts, reused credentials, unavailable mounts and credential rotation.
Require detection, no premature success and no reopening on uncertainty.
Use service-side append-only enforcement or reject the supplier. [Yandex
version locks](https://yandex.cloud/ru/docs/storage/concepts/object-lock)
and [Selectel locks](https://docs.selectel.ru/s3/buckets/object-lock/)
protect versions. Neither establishes the required filesystem or current
listing semantics. A different adapter needs separate design and full
replay evidence. Record permissions, site separation, cost and results
before REC-01. Preserve existing journals on every failed migration.

### WEB-04

**Regional and device evidence · 03 C, 05 C2, 06 C, 13 B · medium,
1–2 days plus device access.** Reproduce the 418 px Russian header
at 375 px. Test 320, 375 and 418 px plus RTL, zoom and keyboard access.
Require no horizontal loss of controls. Preview larger changes for
approval. Measure normal registration on real low-end mobile and the
owner's iPhone using the documented settings. Record device, completion
times, failures and expiry recovery. Require completion before expiry,
responsive controls and no duplicate account. Repeat the [regional
matrix](launch-infrastructure.md#reachability-and-eligibility), crawler,
preview, full file integrity and I18N-01 journeys. Reject persistent
regional failures. Use synthetic data and separate device authorization.

### COST-01

**Purchase gate · decision 12 · 10 A–F · medium, 1–2 days plus quotes.**
Use the [scenario ledger](launch-infrastructure.md#cost-ledger). Replace
assumptions with itemized quotes for the actual individual and payment
route. Verify taxes, FX, volume, retention, renewals, IPs, locations,
availability, traffic limits, overage blocks, restore space and cancellation.
Obtain capped trial approval after local sizing and before any activation.
Check full recurring bills under normal, incident and renewal conditions
and cumulative setup. Require ≤USD 50 setup and monthly USD 50 or ≤60
only with a documented material benefit. Reconcile actual metering in
staging. If a limit fails remain private and submit a lower quote or
document a separate funding dependency. No automatic purchase or resize.

### CI-01

**2026-12-31 · [Run 40 verified](10-deployment-and-operations.md#ci-01--2026-12-31).**
Repeat the [registry verification](../../../deploy/README.md#verify-the-published-image-and-sbom)
on the workflow correction and every release candidate. Keep the published
run 40 receipts separate from subsequent pushes. Stage REL-01 only with
separate authorization.

**Hosted artifact chain · OPS-6 · 10 A/C/D · high, 1–2 days plus authorization.**
After REC-02 and local fixes, reconcile the exact branch and workflow
permissions in [CI](../../../.github/workflows/ci.yml). A main push can
publish automatically. Obtain explicit authority covering both actions
before triggering it. Require a green clean hosted run on the chosen SHA,
both Node jobs, PostgreSQL, all browsers, protected monitoring, recovery
and rollback. Check the actual [image scan](../../../deploy/scan-image.sh),
no secrets or high/critical findings, three advisory dispositions and a
nonempty CycloneDX SBOM attached to the same immutable registry digest.
Verify revision labels and independent clean pull by digest. Boot in
an isolated Compose project with synthetic secrets and real pinned models.
Check migrations, guards, health, private ports and headers. Record run,
digest, scan, SBOM checksum and smoke receipts. Exercise REL-01 on a
separately approved staging runner with no production credentials. Block
rollout on missing or substituted artifacts. Keep prior verified digests.

### FINAL-01

**One final review · 14 · high, 1–2 days after evidence.** Only after
the queue and outside gates pass, use the [plan 14 checklist](14-launch-readiness.md#the-checklist)
against a single candidate and digest. Reconcile the 58, 70, nine and
20 inventories, 48 policy approvals and new requirements. Rerun affected
checks, record evidence dates, deviations and remaining blockers in the
[report](launch-readiness.md). Include the private cold-start and live
provider evidence separately. Require no unresolved mandatory row,
no unexplained skips or stale receipts. Keep Step 41 open on any gap
and return the first specific fix. The owner alone decides whether to
launch. A recorded launch date gates the post-launch sequence.

## ASVS remediation

**2026-12-31 · Plan 10 D.** Reconciled the [December 27 evidence for
`d35a742`](launch-readiness.md#3-security) against [ASVS 5.0.0 Level 1](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv).
The following briefs cover the 15 failed and four waiting requirements.
Carry forward 39 passes and 12 exclusions subject to changes in scope.
All below require resolution before launch. A test gap alone establishes
no defect. Attach the exact candidate, test and result to each ID.

Run DEP-01 first. Split SEC-A through SEC-D into independent corrections
on the patched tree, followed by SEC-E on the release candidate. Codex
can prepare local changes without infrastructure. Use GPT-6.2 Astra at
high reasoning effort in separate engineering sessions. Preserve existing
accounts, MFA enrolments, supported callers and the frozen v1 contract.
Run `npm run check`, PostgreSQL tests for transactional changes and the
browser audit for interface or browser behaviour. Stop an incompatible
rollout, retain the last verified compatible build and isolate unsafe
paths until fixed. Never waive a finding solely to keep compatibility.

### DEP-01

**15.1.1 and 15.2.1 · Q76 · 10 D · 2027-01-01.**
[Items 1–2 passed locally](10-deployment-and-operations.md#dep-01).
The [dated advisory register](launch-risks.md#dependency-verification)
includes the five additional matcher advisories. Require zero matches
for all eight IDs. Keep CI-01 verification of the published candidate
separate. [Item 3 local evidence](10-deployment-and-operations.md#dep-01-item-3)
covers automated checks and the isolated alert. Verify the approved
host schedule, private state recovery and real owner delivery later.
Follow the [current queue](#execution-order) for local work.

1. Recheck advisory ranges and maintained versions. In a clean worktree
   update the API's exact fflate pin and refresh only the required Hono
   and scoped minimatch resolutions in the lockfile. Follow the
   [dependency policy](../../developer/developer-guide.md#dependency-policy).
   Review the full dependency diff. Keep unrelated pins and script restrictions.
2. Verify a clean install, `npm ls hono minimatch fflate --all`, the full
   audit including low findings, CI gates, lint, API routing, exports,
   erasure, contract tests and the release build. Require zero remaining
   matches for the recorded IDs. Recheck the image scan and digest-linked
   SBOM after the separately authorized build and publication. Revert
   manifest and lock together on incompatibility and keep release blocked.
3. Automate the [approved policy](../../developer/developer-guide.md#dependency-policy). Track first
   affected use, notice, severity, exposure, owner, due time, mitigation,
   verified fix and rollout evidence. Test exactly due, overdue, changed
   severity, missing scan, missing patch and repeat detection. A stale
   or failed scan must alert and cannot count as success. Preserve
   existing CI security gates and verify the dated backlog at release.
   Rehearse immediate containment and Q32 paging even for a low-rated
   component under active exploitation. Require separate proof of repair.

### SEC-A

**Browser and request controls · 03 B, 04 B–D, 13 A/B · high, 2–4 days.**

- **1.2.2 · Coverage gap.** Trace evidence and initiative URLs through
  contracts, API and web renderers. Allow safe schemes per context, encode
  dynamic components and render legacy unsafe values inert. Test links,
  Markdown, server metadata and API clients using synthetic fixtures.
- **3.3.1 · Confirmed naming gap.** Trace `ip_session` in HTTP cookies,
  [login contract](../../../packages/contracts/src/endpoints.ts) and clients.
  Plan a compatible secure prefixed cookie transition. Verify scope, renewal,
  logout, duplicate handling, secure defaults and legacy session continuity.
  Document any unresolved compatibility constraint before claiming coverage.
- **3.5.1 and 3.5.3 · Control and exception gaps.** Verify browser origin
  checks on all cookie mutations including bodyless logout. Test legitimate
  first-party and bearer clients. Protect one-use GET downloads and OAuth
  callbacks against unintended consumption. Confirm expected navigation,
  provider state and browser request metadata rules with real browser tests.
  Keep any unresolved v1 exception visible for review.

### SEC-B

**Authentication · 04 A–D · high, 3–5 days.** Coordinate with [REG-02](#reg-02).

- **6.2.4 · Missing demonstrated coverage.** Provide a locally available,
  licensed, policy-filtered common-password list covering at least 3,000
  qualifying entries. Enforce on creation, change and reset. Verify coverage
  and offline operation without retaining submitted passwords.
- **6.2.8 · Confirmed normalization.** The [current verifier](../../../apps/api/src/modules/identity/crypto.ts)
  applies NFKC. Version credential handling for exact new inputs. Keep
  legacy verification constrained to legacy records. Test distinct Unicode
  inputs, transition, rollback and continued access for existing members.
- **7.2.4 · Incomplete proof.** Inventory every authentication and step-up
  path including factor enrolment. Verify replacement of the current
  session at reauthentication, rejection of the old token across instances
  and concurrent requests, and preservation of unrelated valid sessions.

### SEC-C

**Provider and algorithm assurance · 04 A/C/D · medium, 1–2 days.**

- **9.1.2 and 9.2.1 · Missing tests.** For every enabled [AUTH-01](#auth-01)
  provider, record permitted algorithms and test library rejection of
  disallowed signatures and expired or premature token claims using
  synthetic local fixtures. Require no session or account link on failure.
- **11.4.1 · Review and documentation.** Inventory approved primitives by
  use. Document TOTP interoperability and optional breach lookup separately.
  Check existing enrolments and recovery against established libraries and
  reference vectors. Resolve any unsupported use before sign-off.

### SEC-D

**Private data and response handling · 04 B/C, 13 A/B · high, 2–3 days.**

- **4.1.1 · Missing matrix.** Test MIME types and applicable charsets for
  API, HTML, assets, XML, ZIP and errors. Repeat provider responses in SEC-E.
- **14.2.1 · Provider and logging evidence.** Trace OAuth codes through
  callback, redirects, browser history, referrers and [RET-09](#ret-09)
  sinks. Use a provider-supported safer delivery mode where compatible.
  Test redaction with synthetic markers. Redaction alone cannot establish
  URL compliance. Document any residual protocol constraint.
- **14.3.1 · Missing browser proof.** With [DRAFT-01](#draft-01), test
  logout online and offline, expiry, browser history, multiple tabs and
  account switching. Clear private views, caches and client storage.
  Verify no previous member's data appears on return or reconnection.

### SEC-E

**3.4.1, 12.1.1, 12.2.1 and 12.2.2 · Provider evidence · 10 D.**
Medium, 0.5–1 day after separately authorized DNS and edge setup. Check
the public domain and all enabled endpoints for trusted certificates,
HTTPS enforcement without insecure fallback, TLS 1.3 preference with
approved TLS versions only and at least one year of HSTS on all HTTPS
response classes. Verify SEC-D response and log checks, including provider
errors. Record dated external results, endpoint, configuration and release.
On failure keep access closed and restore a verified edge configuration.

## EDGE-01

**Prove edge controls and purge · mandatory · 09 C, 10 D, 14 §6 · SEC-1,
PERF-8, OPS-6.** The [review](launch-readiness.md#6-moderation) has
stub evidence only. Q80 sets [static assets only](launch-infrastructure.md#public-delivery-options).
Provider selection, authorized isolated staging and actual cost remain open.

**Brief.** Trace [purge paths](../../../apps/api/src/modules/moderation/cache-purge.ts)
and the [HTTP adapter](../../../apps/api/src/modules/moderation/http-cache-purger.ts)
through a provider bridge following [deploy/edge.md](../../../deploy/edge.md).
Test bounded retries, a 400-path batch, partial acknowledgement and
lost responses locally. Return 204 only on effective invalidation. Do
not leak credentials on errors. Keep the application contract frozen.

**Acceptance.** On isolated provider staging warm synthetic HTML, API,
preview and sitemap variants by ID, slug, language, query and encoding.
Verify anonymous, member and moderator responses in both fill orders,
with cookies and bearer credentials. Require zero private or rate-limit
header leaks. Measure worst hide-to-purge and restore delays in each
region. Require zero stale hits after acknowledgement, including on
origin failure. Clear test entries and verify launch rules separately.

**Q80 launch profile.** Use the exact active and previous release asset
lists. Demonstrate repeat hits for eligible hashed files, correct bytes
for supported encodings and zero shared hits or stored entries for HTML,
previews, sitemaps, API, debug files, missing assets and requests with
credentials. Verify origin receipt on repeated dynamic reads even when
public cache headers are present. Test visibility changes, failover,
origin errors, upgrade and rollback. Include regional measurements and
the 100-reader test without any cache savings for API traffic. Check
origin authentication, trusted client addresses, distinct budgets, flood
and bot controls, [SEC-E](#sec-e), geographic access and protected
fallback at the spending limit. Preserve results for the tested digest.
Disable sharing and clear affected entries on any failed or uncertain
purge. Keep the launch gate open if provider proof is missing.

**Scheduling.** GPT-6.2 Astra at high effort, high complexity, estimate
3–5 engineering days plus provider setup. Codex can extend the local
`visibility` and `http-cache-purger` suites first. Run `npm run check`
and exercise the real provider only with separate authorization.

## WEB-01

**Local pass · 2026-12-31 UTC.** See [packaging and rollback evidence](10-deployment-and-operations.md#web-01)
and [debugging and browser evidence](13-public-web.md#web-01). The
[existing exposure](launch-risks.md#web-r1) requires owner decisions.
Keep publication blocked pending those decisions. Verify the exact
authorized candidate under CI-01, REL-01 and EDGE-01.

**Keep frontend source private · Q81 confirmed · 10 A/D, 13 B · OPS-6, WEB-5.**
Mandatory before public packaging. At `b6452de` an [in-memory production build](launch-infrastructure.md#frontend-source-distribution)
included 120 exact frontend source files in maps. The owner retains
publication authority. Decision 9 remains separate.

**Brief.** Codex can disable production maps in the [Vite build](../../../apps/web/vite.config.ts)
and extend tests independently after planning. Keep local debugging.
Check [static serving](../../../apps/api/src/http/web.ts), the
[base](../../../Dockerfile) and [paired release](../../../deploy/Dockerfile.release)
images. Prevent debug files entering distributable layers. Gate
[CI upload](../../../.github/workflows/ci.yml) and verify the actual
[exported archive](../../../deploy/scan-image.sh). Check both inputs
to [release](../../../deploy/release.mjs) before migration. Refuse an
unsafe older image in either direction. A later layer hiding files
cannot remove them from earlier layers. Preserve Q80 and old-tab support.

**Acceptance.** Require zero frontend source files, external or inline
maps and source map references in public web artifacts. Cover ordinary
and SHA-stamped builds. Inspect both release directions and require 404
for known map paths at the origin and edge. Test contaminated prior
and candidate inputs and prove rejection before any rollout. Verify
the current and previous lazy chunks across rollback and resolve a
local development breakpoint to the original source. Run
`npm run check`, `npm run test:e2e` and isolated release rehearsals.
Keep the last compliant digest on failure. Remove unexpected public
artifacts and clear caches under authorized incident procedures.

**Scheduling.** GPT-6.2 Sol at medium effort, moderate complexity,
0.5–1 engineering day plus release evidence. No external publication
or registry change without separate authorization.

## REG-01

**Local backend · 2027-01-02 UTC.** At `b120940dff3e13dec1955e6b26450452e7396e16`
an unverified bio edit returned 200. With this correction all 113 paired
requests returned 403 before verification and succeeded afterwards. The
[plan 04 record](04-accounts-and-trust.md#reg-01) covers the fixtures, failures,
commands, two-instance invalidation and checks. No change to signup mode.
Keep interface feedback behind owner preview. Authorized isolated staging
must still prove effective settings and both access outcomes on the exact
candidate. [REG-02](#reg-02) is next locally. SEC-2 stays open.

**Require verified email for contributions.** Mandatory before launch under Q12,
2026-12-29. Plan 04 A/B and the domain permission policy, with 04 C for federation.
Related to [SEC-2](launch-readiness.md#1-audit-dispositions). The disclosure at registration
requires separate evidence. This change does not resolve it.

**Evidence at `eed2666`.** [Session resolution](../../../apps/api/src/modules/identity/service.ts)
reads verification time but only uses it for the [trust tier](../../../packages/domain/src/rules/rate-limits.ts).
The [permission policy](../../../packages/domain/src/rules/permissions.ts) allows active
members to contribute and vote without checking verification. New verified accounts can
also have the new tier. The mixed profile endpoint checks for a signed-in actor and can
publish text. The verified-first signup path alone cannot cover existing accounts.

**Implementation brief.** In a focused engineering session, trace all public write routes
to services. Carry the account's verified state through session resolution and cache,
then enforce Q12 in the shared permission policy for all user roles. Include proposals,
steward actions, claims, evidence, arguments, sources, comments, initiatives, outcomes,
relations, signals, expertise and public profile changes. Cover direct API clients.
Keep anonymous reads and private verification, security, recovery, export and deletion
available. Separate private preferences from public edits. Reject mixed denied changes
atomically. Review private reporting and appeal access with plan 07 before changing those
rights. Preserve the [frozen v1 contract](../architecture.md#adr-31-the-frozen-v1-contract),
existing accounts, recorded facts and current development defaults. Follow the
[OWASP authorization guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).

**Acceptance.** Exercise the full action matrix and HTTP paths with unverified and
verified users of the same age and role. Require zero unauthorized writes, ledger events,
jobs, search or metric changes. Verify access after confirmation across cached cookie and
bearer sessions, including multiple instances, and preserve all other permission limits.
Include a pre-existing account and both verified-provider and manual email flows. Run
`npm run check` and the PostgreSQL suite for concurrency and invalidation. Review browser
feedback separately with the interface preview rule. Prove the effective launch settings
and denied and successful requests on isolated staging with redacted evidence.

**Scheduling.** Codex can implement the backend rule after planning.
Estimate 2–3 engineering days, high complexity. Use GPT-6.2 Astra at high reasoning effort.
Use Q13 for the release rehearsal. On regression keep public writes
closed while reverting the application. Retain all verification records and history.

## REG-02

**Deploy verified-first registration and preserve anonymous reading.** Mandatory before launch
under Q13. Plans 04 A/C and 10 A. [SEC-2](launch-risks.md#sec-2) remains open until verified.
At `bd4e68e` the [API](../../../apps/api/src/config.ts) defaults to immediate sign-in and
[production Compose](../../../deploy/compose.production.yml) omits `REGISTRATION_MODE`.
The [signup route](../../../apps/api/src/http/routes/identity.ts) already supports both modes.

**Implementation brief.** Set verified-first explicitly for production Compose, document
the release setting in `deploy/.env.example` and update operations. Check the effective mode
in the isolated release rehearsal without logging configuration or tokens. Keep development
defaults, both existing v1 response paths, the frozen baseline and existing accounts intact.
Adapt synthetic signup fixtures to confirm via a private test mailbox. Preserve proof of work,
minimum age and versioned consent. Check [federation](../../../apps/api/src/modules/identity/federation.ts)
separately for trusted verified claims and the browser-bound fallback.

**Acceptance.** Extend [mail tests](../../../apps/api/test/account-mail.test.ts) and the
[browser journey](../../../audit/e2e/account-mail.spec.ts). Valid attempts with a fresh handle
and either a new or registered address must return identical 202 bodies without a session cookie.
Check for distinguishing response headers and repeat alternating timing samples. Follow
[OWASP registration guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html).
Before confirmation require zero new accounts, public identities, registration events or
sessions. Check expired, replayed and concurrently consumed links, delivery failure and retry.
One successful confirmation creates one account and allows sign-in. Existing accounts remain
unchanged. Confirm signed-out browsing, search and public idea reads with hidden content excluded.
Run `npm run check`, PostgreSQL concurrency tests, the browser suite and isolated Compose smoke.
Retain redacted evidence tied to the candidate digest. Real provider delivery in target regions
requires separately authorized staging. Verify REG-01 before launch.

**Scheduling.** Codex can implement locally after planning, independently of provider selection.
Estimate 1–2 engineering days, medium complexity. Use GPT-6.2 Astra at high reasoning effort.
If rollback restores immediate registration, keep signup closed until the verified-first
flow passes again. Preserve public reads, existing sign-in and pending verification records.

## AUTH-01

**Qualify launch sign-in paths · Q53–54 · 2026-12-30 · Decisions 8 and 13,
plans 04 A–C and 10 D.** Apply the [scenario analysis](launch-legal-review.md#sign-in-scenarios)
and Q54 choice before enabling production credentials. Review is required
for every enabled route. Preserve the supported v1 contract, existing accounts
and provider adapters. Use one worldwide policy. Prefer eligible local email
and password. Keep Google, GitHub and ORCID off for launch. Investigate Yandex ID.

**Evidence.** At `5503fe1` the [federation routes](../../../apps/api/src/http/routes/federation.ts)
and [identity routes](../../../apps/api/src/http/routes/identity.ts) are separate.
Disabling an OAuth client does not disable password sign-in. Under the
[current reset behaviour](../../../apps/api/src/modules/identity/tokens.ts)
a passwordless member can set a password. Prove eligibility for every route
to a session, including recovery. No citizenship input, storage or inference.

**Brief.** Compare each proposed authorization system with the ownership
and information protection conditions. Document controller evidence, data
destinations, notice basis, scope, cost, recovery and reachability. Record
only the method disposition and unresolved conditions in git. Test verification
email and password reset independently from OAuth. Check actual provider
eligibility before relying on a domain name, claim or provider label. Apply
the selected policy server-side to discovery, registration, login, linking,
callbacks, pending verification, password creation and recovery. Avoid stranding
accounts when a previously enabled method is removed.

**Acceptance.** Extend [federation tests](../../../apps/api/test/federation.test.ts)
and [account mail tests](../../../apps/api/test/account-mail.test.ts) using
synthetic identities. Exercise a local account, provider with verified email,
Yandex without a verified claim, expired or changed policy during a pending
flow, reset for an identity without a password, lost provider, staff MFA and
attempted sign-in through a disabled path. Confirm no disallowed session,
no cross-account linking, no duplicate address disclosure, no premature
creation, and successful authorized access and recovery. Verify anonymous
reads and [REG-01](#reg-01) and [REG-02](#reg-02). Exercise Russia and
international locations and ambiguous routing. Verify real callback, link
delivery and recovery only in separately authorized staging. Start abroad
with only a non-Russian mailbox, verify it, create the account, sign out,
reset a lost password on a fresh browser and sign in again. Include repeat
challenges and loss of provider access. For Yandex test a simplified account
through consent, callback, mailbox verification and recovery. Record region,
mail domain class, challenge type and outcome without identifiers. Prove an
eligible end-to-end route without a Russian number for every supported market.
Block launch if no such route exists. A mock cannot
prove eligibility or international availability.

**Scheduling.** GPT-6.3 Astra at max reasoning effort for the legal and
website comparison. Allow one engineering day for the access inventory and
synthetic test design. Estimate implementation after provider proof.
Run `npm run check`, `npm run test:pg` for transaction changes and
`npm run test:e2e` for changed sign-in journeys. On failure keep affected
methods disabled, protect existing accounts and keep the launch gate open
until an eligible worldwide path is demonstrated.

## Performance corrections before sizing

Use the [December 26 growth results](game-day.md#growth-measurement) for
`d2fbc17` as historical evidence. Each correction below is a separate
mandatory pre-launch engineering session. Codex can prepare them locally.
Use GPT-6.2 Astra at high effort. Run DEP-01 first, then establish a
baseline on the patched tree. Prioritize writes, timeline and search
before increasing capacity. Instrument the ledger before the next sizing
decision. Repeat the combined test with [CAP-01](#cap-01) and the
[100-reader journey](launch-infrastructure.md#publicity-spikes).

Use isolated, equivalent fresh copies for each comparison. Preserve the
[four scenarios](../../../load/scenarios.js), order, counts, limits,
timeouts and fixture distribution. Report cold and warm runs, errors,
missed starts, CPU, memory, query plans, lock and pool waits and readiness.
Compare individually and together. Run `npm run check` and `npm run test:pg`
for SQL and transactional changes. Keep history guards and v1 intact.
Rollback to the last compatible implementation if correctness regresses.
Failed budgets remain open regardless of relative improvement.

## PERF-W1

**GD-03/04, PERF-1 · 02 B and 09 B/C · high, 3–5 engineering days.**
Q77 confirmed 2026-12-31 subject to testing. Compare the
[two refresh modes](launch-infrastructure.md#metric-freshness-and-write-latency)
on isolated synthetic data. Keep the synchronous default pending successful
qualification and separately authorized rollout. Verify effective configuration.
The [reference Compose file](../../../deploy/compose.production.yml)
does not pass the refresh switch. A worker alone does not select async.

Trace [stance and evaluation transactions](../../../apps/api/src/modules/signals/service.ts),
activity recording, [queue locks](../../../apps/api/src/modules/jobs/queue.ts)
and [metric computation](../../../apps/api/src/modules/metrics/service.ts).
Record per-idea waits, coalescing, completion age, retries and final values.
Keep facts, activity and required refresh scheduling atomic. Test concurrent
votes on one idea and on separate ideas, changes during a running job,
rollback, timeout, retry, worker interruption and successful catch-up.
Extend [maintenance tests](../../../apps/api/test/maintenance.test.ts).
Pause the worker. Confirm the committed contribution and the writer's
choice are immediately readable where authorized. Apply a moderation
decision and check its immediate effect on direct reads, timelines, search
and cached views for the author and other readers. Verify that delayed
refresh cannot expose restricted material or undo moderation after restart.

**Acceptance.** For 60 signed-in writes and 200 distinct concurrent votes
separately require p95 ≤250 ms, errors below 0.1% and continuous readiness.
Match synthetic client outcomes to committed facts and activities after
draining. Reconcile ambiguous outcomes from authoritative personal state
before retrying. Do not equate origin status counts with committed changes.
Prove no duplicate effect, missing activity or silent late vote. Preserve
immediate personal state and verify final aggregates against a full rebuild.
For queued mode require p95 below two seconds from commit to correct
aggregate at the origin. Measure each affected write, including every
write sharing a refresh. For each workload separately report the fraction
visible within two seconds, p95, maximum and missing observations. Require
at least 95% on time. Count missing updates as misses. Use fixture-specific
commit markers and observed values or a later correct state incorporating
the write. A job completion or unchanged row timestamp cannot prove freshness.
Measure worker outage and catch-up separately, including oldest outstanding
age. Report browser cache delay and ranking snapshots separately. Revert to
synchronous refresh on failed qualification, drain pending work safely and reconcile.

## PERF-R1

**Timeline · GD-01 · 09 A/B · high, 2–4 engineering days.** At 20 million
activities, 24 of 36 timeline requests failed. Inspect [ideaTimeline and
page](../../../apps/api/src/modules/history/service.ts) for array membership,
visibility, sort, keyset and enrichment costs. Compare PostgreSQL execution
plans and buffers for sparse and popular ideas. Evaluate indexed containment
first, then a rebuildable per-idea lookup only if measured plans justify it.
Preserve current visibility, redactions, public moderation records, stable
pagination and multi-idea activities. Verify identical ordered results and
zero skipped or duplicated rows. Require browse p95 ≤150 ms and errors
below 0.1% across 324 requests including all timeline requests. Preserve
the previous query while validating any new index and its write costs.

## PERF-R2

**Search · GD-02, PERF-4 · 06 B and 09 B · high, 2–4 engineering days.**
Profile [per-kind selection](../../../apps/api/src/modules/search/service.ts)
and [language expressions](../../../apps/api/src/modules/search/query.ts).
Measure matching, ranking, sorting and result loading per language. Compare
indexed filtering and reuse of query expressions before increasing hardware.
Reject shortcuts that silently truncate candidates or bypass access filters.
Test all twelve languages, hidden content, locale fallback, stable ordering
and continuation. Require equivalent results, p95 ≤300 ms and errors below
0.1% on the original 60 queries. Revert the query on correctness loss.

## PERF-L1

**Ledger monitoring · PERF-10 · 09 A and 10 B · medium, 1–2 days.**
Extend [inventory](../../../load/inventory.sql) with recurring bounded
row estimates and per-index and total index bytes for the activity ledger.
Record the database memory budget and its source. Use private aggregate
metrics and a dashboard. Alert on missing samples or unknown memory and
test below, at and above both thresholds with synthetic values. Verify
human delivery with [OBS-02](#obs-02). Monitor from launch and keep a
manual sizing check if collection fails. Revisit partitioning under T2
at roughly 50 million rows or indexes exceeding available memory. Leave
partitioning itself for the documented trigger.

## CAP-01

**Measure shadow moderation capacity · GD-06 · plans 08 A/C and 10 F.** Required before launch.
On [game day](game-day.md#candidate-and-isolation) the judge reached its 5 GiB ceiling and
19 of 20 repeated comments were cache hits per model. The short CPU sample cannot size
production. Q14 sets [50 and 250 submissions per day](launch-infrastructure.md#written-contributions).

**Implementation brief.** Extend the isolated [load fixtures](../../../load/scenarios.js)
with deterministic, distinct multilingual texts, short comments and multi-field ideas.
Exercise the normal HTTP and worker paths with both pinned models, shadow and `judge_all`.
Use identical fixture seeds, field lengths, arrival times, CPU and memory limits before
and after any tuning. Include a clustered arrival window. Label compressed replay with
its actual duration and rate. Report cache hits separately and verify cold inputs really
reach each model. Measure the [worker](../../../apps/api/src/modules/moderation/assess.ts)
and model servers alongside the reader workload.

**Acceptance.** At the initial load require oldest pending assessment under 60 seconds,
all scheduled work accounted for, no exhausted jobs, no automated actions, healthy probes
and read/write budgets intact. Require measured positive memory headroom under simultaneous
load. At 250 report any breaches and time to drain. Stop on exhaustion or loss of readiness.
Record hardware, revision, model hashes, queue age, throughput, memory peaks, OOM events
and API p95s. Repeat on the selected hardware before claiming capacity. Run `npm run check`
and exercise the fixture with a worker interruption and retry.

**Scheduling.** Codex can build the harness locally after planning. Target-host evidence
requires separately authorized infrastructure. Allow 2–3 engineering days plus observation
time, high complexity. Use GPT-6.2 Astra at high reasoning effort. Revert experimental
limits on failure and drain synthetic jobs in isolation. Keep production modes unchanged.

## OBS-01

**Align read monitoring with Q15 · GD-05 · plan 10 B/F.** Required before launch.
The [origin rule](../../../deploy/alerts/origin.yml) counts API `GET` and `HEAD` requests
on `/v1` and its descendants. It misses gateway errors while the API is down.
The [held outage](launch-readiness.md#5-operations) produced 783 HTTP 502s.

**Implementation brief.** Keep the current early warning above 1.44% 5xx in both the
five-minute and one-hour windows. Update its description, dashboard and [rehearsal
guide](../../../deploy/observability/README.md) to show 2.88× the initial 0.5% allowance.
The same threshold represents 14.4× at 99.9%. Moving it to 7.2% to retain 14.4× at
launch would delay detection. Preserve independent error, readiness and external alerts.

**Acceptance.** Test the rules with promtool and the rehearsal harness. Require no fire at
the threshold or with only one window above it, firing at 2% in both and clearing on
recovery. Produce a calendar-month report from public edge read counts, using total 5xx
divided by total eligible reads. Include gateway failures once, avoid double counting
origin errors and flag missing coverage or zero traffic as unknown. Validate five versus
six failures per thousand. Report regional DNS, TLS, timeout and content failures separately
using independent probes. Record the revision, time ranges, counts, outage timeline and
human receipt and resolution. A healthy API alone cannot close GD-05.

**Scheduling.** Codex can implement local fixtures after planning. Use GPT-6.2 Sol at
medium reasoning effort for 10 B, moderate complexity, 1–2 engineering days. Run
`npm run check`. Plan 10 F needs the authorized topology, international monitors and
assigned responders for end-to-end testing. Restore the previous rules and dashboard
together on regression and retain the independent probes.

## REL-01

**Time workflow release and rollback · OPS-6, WEB-5 and GD-05 · plan 10 A/D.**
Required before launch. The [December 27 review](launch-readiness.md#5-operations)
found a synthetic rehearsal in run 33 and no dispatched release of a published digest.
Q16 sets a five-minute limit. The earlier manual restart timing cannot establish it.

**Implementation brief.** Instrument the [local rehearsal](../../../deploy/rehearse.mjs)
with loopback probes. On staging, record a timeline alongside [release.mjs](../../../deploy/release.mjs). Probe HTML,
its referenced assets and an uncached public idea read each second from outside the
host. Exercise a normal upgrade and separately force the existing smoke failure to
trigger rollback on isolated staging. Preserve readiness checks and both asset generations.

**Acceptance.** For each exercise, bound each interruption by the last passing sample
before failure and the first passing sample after it. Merge overlapping intervals and
require at most 300 seconds total per exercise, including recovery. Missing probe data
requires another run. Record workflow ID, both digests, timestamps, regional results,
old-tab checks and verified rollback to the previous application with migrations intact.
Require a failed staging workflow on the injected fault. The local harness should still
exit successfully when it verifies the expected rollback. Keep the first installation
separate because it has no prior image. If timing fails, block rollout and test a
readiness-gated replacement before retiring the previous API.

**Scheduling.** Codex can prepare local timing and failure fixtures after planning.
Use GPT-6.2 Astra at high reasoning effort for 10 A, moderate complexity, 1–2 engineering
days. Run `npm run check` and the isolated upgrade and rollback rehearsal. Workflow proof
depends on hosted CI, published digests, authorized staging and separate dispatch approval.
The release operator records the advance notice and low-traffic window before rollout.

## LEG-01

**Review legal requirements and website behaviour · PRIV-2 · plans 04 B/C and 13 B.**
High priority before launch. The [candidate report](launch-readiness.md#1-audit-dispositions)
records missing policy approvals. [Terms](../../user/terms.md) still lack an operator,
governing law and contribution licence. Q55–58 supply the rights choices for
drafting under [LIC-01](#lic-01). Q19 establishes personal funding only.

**Implementation brief.** Trace anonymous reading, account creation, sign-in, linking,
saved reading languages, ranking and public attribution using the contracts and actual
API and web paths. Document each actor, data field, recipient, location, retention
and deletion path. Separate Google, GitHub, Yandex and local sign-in. Distinguish an
email ownership check from authentication. Attach the [jurisdiction questions](launch-infrastructure.md#legal-review-before-collecting-real-data)
and current policy drafts. Include age 16, worldwide access, publication rights, the
operator's disclosures and applicable notices. Exclude future donation processing.

**Acceptance.** Match each enabled flow to evidence from a synthetic walkthrough.
Record open issues, responsible reviewer, dated conclusions and owner approval by
policy version. Keep sensitive identity details and privileged advice out of git.
Require explicit resolution or a tested restriction for each affected flow before
activation. A completed brief alone cannot clear PRIV-2 or authorize a provider.

**Q62 · 2026-12-31.** Carry the [dispute procedure](launch-legal-review.md#dispute-forum)
into all twelve terms versions. Check related contact, moderation and appeal
copy. Walk through an unauthenticated legal enquiry, an international
claim and urgent relief without an internal appeal. Verify voluntary contact,
no compulsory arbitration, no exclusive venue or new waiting period and
preservation of mandatory remedies and deadlines. Test routing with synthetic
messages only. Check Q43 limits on who can respond or bind the operator.

**Q20 revised by Q52 · 2026-12-30.** Expand the [initial assessment](launch-legal-review.md#initial-website-review) with draft
clauses, redacted walkthroughs and the unresolved risk list. Separate terms acceptance,
processing grounds and permission for public dissemination. Complete Codex review
before launch and track required corrections against the reviewed version.
Resolve service classification, sign-in eligibility and separate notice
obligations before enabling affected operations. Reconcile retention,
erasure, staffing and costs. Run a synthetic 24/72-hour privacy incident
exercise with restricted records and no external messages.

**Scheduling.** Codex can prepare the fact sheet independently during planning. Use
GPT-6.3 Astra at max reasoning effort for legal and site review. Allow 1–2 engineering
days plus review time. Run formatting and documentation checks and compare the inventory
to the endpoint catalogue. The owner confirms operator facts and approves the texts.
Human legal review is optional after launch. No consultation or fee
is authorized. Keep drafts unpublished and revisit conclusions when the operator,
providers, markets or funding model change.

## RET-01

**Abandoned signup data · Q63 confirmed · 2026-12-31 · plans 04 and 10.**
Implement the [decision](launch-legal-review.md#abandoned-registrations)
before launch. After 48 hours reject verification immediately. On the first
hourly cleanup at or after expiry delete the whole expired, unused signup
row without a person, including its email, token digest and pending payload.
Keep only anonymous aggregates and records LEG-01 identifies as legally
required, restricted to documented fields, authority and duration. No
per-attempt statistics, link identifiers or reversible labels. Distinguish
used and superseded tokens, account verification, email changes and password
resets. Preserve terms evidence for verified accounts under [TERMS-01](#terms-01).

**Brief.** Extend the [token purge](../../../apps/api/src/modules/identity/tokens.ts)
using bounded batches. Review indexes and the [worker schedule](../../../apps/api/src/modules/jobs/schedules.ts).
Check for residual references in mail jobs, diagnostics and error logs.
Record aggregate overdue counts and oldest age. Alert on missed cleanup and
reconcile overdue rows before reopening a restored database. Never log the
address, profile, secret, link or credential. Reconcile the public notice,
data map, [expiry runbook](../../developer/runbooks/retention.md) and provider
and backup rules. A live purge cannot remove copies already held elsewhere.

**Acceptance.** Extend [account mail tests](../../../apps/api/test/account-mail.test.ts)
and federation coverage. Exercise both signup paths just before, at and
after expiry, a new attempt with the same address, verification racing
cleanup, delayed mail, repeated and missed runs, backlog over 500 rows
and recovery. No valid replacement deleted, expired verification accepted
or orphaned pending payload. Prove removal on the first hourly run including
exact equality with the cutoff. Test worker downtime, catch-up and a second
pass without duplicate counting. Check the retry path and v1 error compatibility
when a purged link is unknown. Run the full suite and PostgreSQL races.
Allow 1–2 engineering days after policy and classification review.

## RET-02

**Inactive account links and security notices · Q64 · 2026-12-31 · plans 04 and 10.**
Before launch, combine the [account link policy](launch-legal-review.md#account-link-diagnostics)
with [RET-01](#ret-01). Active lifetimes stay 48 hours for verification,
one hour for reset and 24 hours for address changes. Remove each remaining
link record on the first hourly run after use, replacement, revocation or
expiry, whichever happens first. No per-link diagnostic archive.

**Dependency first.** At `5bb0dbc`, [identity flows](../../../apps/api/src/modules/identity/tokens.ts)
queue password reset completion and previous-mailbox warnings by token ID.
The [mail worker](../../../apps/api/src/modules/mail/jobs.ts) returns when that
row is absent. Separate these warnings from actionable link mail before
shortening retention. Capture the intended recipient at the original event
in the same transaction. Use a protected, short-lived delivery record with
an independent job reference. No credentials, link identifiers or sensitive
job payloads. Remove delivery data on success or terminal disposition.
Monitor failures and escalate exhausted retries without exposing recipients.
Drain or migrate outstanding jobs before rollout. Keep retry and restore
handling safe for duplicate delivery and changed or erased accounts.

**Acceptance.** Extend [account mail tests](../../../apps/api/test/account-mail.test.ts)
with a paused sender, link use, hourly cleanup, address change and retry.
Confirm delivery to the intended mailbox and no actionable stale link.
Exercise rollback, duplicates, permanent delivery failure, a worker outage
and restoration. Preserve used and expired outcomes before cleanup and the
invalid outcome after deletion. In [account access](../../../apps/web/src/pages/auth/AccountAccessPages.tsx),
offer a new reset request, restart verified-first signup or return to settings
for an address change as applicable. Avoid implying an unverified person has
an account. Verify all twelve locales under [I18N-01](#i18n-01) without
revealing membership. Check the privacy notice and runbook. Run contract,
PostgreSQL race and browser suites with synthetic mail. Allow 2–3 engineering
days plus separate authorized delivery checks.

## RET-03

**Private account security history · Q65 confirmed · 2026-12-31 · plans 04 and 10.**
Apply the [90-day window](launch-legal-review.md#account-security-history)
across settings, export generation and delivery, cleanup, guide and notice.
Use one cutoff rule for member access. Exclude events at or before the
cutoff independently of physical cleanup. Keep automatic daily removal,
monitor backlog and check overdue events before reopening a restore.
Erase linked history and outstanding ZIPs with account erasure. Document
any legally required exceptions separately. Establish the
purpose of each stored field under LEG-01. Review network identifiers and
unlinked failures separately. Preserve earlier erasure of linked events.
Check whether statutory access requests need any separate handling.

**Acceptance.** Extend [account security tests](../../../apps/api/test/account-security.test.ts)
and [export tests](../../../apps/api/test/account-leaving.test.ts). Seed events
on both sides of and exactly at the chosen cutoff. Delay the worker and confirm
a fresh ZIP and list apply the same window and exclude network identifiers.
Build a ZIP with an event about to age out and download after the cutoff.
Ensure older or restored ZIPs cannot bypass the rule. Preserve single-use
delivery, owner checks, the seven-day availability period and request limit.
Test another account, empty history, pagination, catch-up, deletion racing
with generation or download, journal replay and recovery.
Keep session expiry, job retention and the separate erasure audit unchanged.
Run the repository suite and PostgreSQL checks before launch.

## RET-04

**Seven-day network identifiers · Q66 · 2026-12-31 · plans 04 and 10.**
Before launch, apply the [network identifier decision](launch-legal-review.md#network-identifiers)
after LEG-01 field review. Scope this to the existing protected security
event field. Limit access to a documented incident, named investigator
and time-limited authorization. No default moderator or volunteer access.
Prefer a scoped comparison result over disclosing the stored value. A
network match alone cannot justify sanctions.

**Expiry.** Start at event creation. Deny reads at seven days independently
of worker progress. Clear the nullable field in bounded batches, including
unlinked failures, legacy rows and restored data. Schedule cleanup at least
hourly. Monitor lag, verify overdue clearing before reopening a restore and
document physical cleanup delay. Preserve earlier erasure of linked records,
the remaining Q65 event and independent live abuse controls. Isolate records
required by law. Check backup retention separately.

**Access evidence.** Restrict database grants and mediated reads, including
emergency, operator and service paths. Record actor, time, case reference,
reason, scope, decision and outcome in a restricted tamper-evident audit.
Log attempts and denials. Deny investigation reads when audit capture fails.
Exclude addresses, digests and raw query results from logs, alerts and
exports. Verify privileged database access independently of application logs.
Document reviewers and retention of audit records before rollout.

**Acceptance.** Extend [account security tests](../../../apps/api/test/account-security.test.ts).
Exercise authorized and denied lookups, expired grants, audit outage, exact
seven-day boundary, delayed cleanup, clock-consistent retries, >500 rows,
erasure, unlinked failures and restore. Verify no protected identifier
appears in member responses or ZIPs, 90-day history still works, and
rate limits and registration checks still pass. Test least-privilege
database roles on PostgreSQL, run the full suite and review redacted
access evidence. No live access or production inspection authorized.

## RET-05

**Ended sessions · Q67 confirmed · 2026-12-31 · plans 04 and 10.** Before
launch replace the [30-day threshold](../../../apps/api/src/modules/identity/purge.ts)
with eligibility at the earlier of expiry and revocation. Keep the existing
hourly schedule and bounded batches. Preserve active sessions, valid second
factor setup, separate export expiry and prior account erasure. Retain only
independently required legal records outside the session store. No change
to authentication lifetime, Q65 or Q66.

**Acceptance.** Update [maintenance fixtures](../../../apps/api/test/maintenance.test.ts)
that currently expect recent revocations and expirations to survive. Exercise
the exact boundary, a future expiry with earlier revocation, an active login,
pending factor verification, concurrent revocation, >500 ended sessions,
duplicate runs, worker outage and catch-up. Check [cache invalidation](../../../apps/api/test/session-cache.test.ts)
and PostgreSQL notifications on delete. Verify invalidation independently
of cleanup. Reconcile overdue rows before reopening a restore. Check export
generation and queued downloads for copies of removed session metadata.
Update the retention map, privacy text, metrics and [runbook](../../developer/runbooks/retention.md).
Allow one engineering day plus integration checks. Run the full suite and
PostgreSQL races. Coordinate with RET-03 to avoid duplicate export work.

## RET-06

**Private moderation evidence · Q68 confirmed · 2026-12-31 · plans 07 and 10.**
Apply the [handling period](launch-legal-review.md#private-moderation-evidence)
after LEG-01 field review. Inventory reporter text, internal notes, appeal text,
external references, notifications, attachments if any, logs, backups and
derived copies. Verify the deadline against notice delivery and eligibility.
Do not delete evidence from active cases or merely because six months have
elapsed since a decision. Review overdue cases and missing notices separately.

**Deadline.** Start at the later of the last applicable appeal deadline and
closure of all linked reviews, appeals and confirmations. Remove ordinary
private evidence then unless a necessary final check remains. Record its
purpose, authorized reviewer, start, deadline and completion without copying
the evidence. Restrict access to that check. Remove on completion or within
seven days of eligibility, whichever is earlier. Schedule removal to meet
the ceiling. Alert on impending misses and block access at expiry even during
an outage. No automatic extension. Handle a valid new appeal, statutory
preservation or earlier mandatory removal separately. A released hold
does not grant a fresh seven days.

**Design before implementation.** Keep immutable decision and case facts.
Separate expirable private text into restricted operational storage with
case-specific, audited access under MOD-06. Never bypass guards, rewrite
existing facts or edit applied migrations. Resolve any already embedded
material through a separately reviewed lawful procedure before using real
evidence. Preserve frozen clients and prevent copies in public activity.

**Acceptance.** Test synthetic late notice, last-day appeal, unresolved
review, no appeal, overlapping deadlines, legal hold and release, mandatory
early removal, duplicate cleanup, recovery replay and simultaneous appeal
filing. Check immediate removal, completion on day two, an unfinished check
at exactly day seven, missed jobs and a hold released after the deadline.
Reconcile eligibility transactionally. Verify eligible private text
is gone, facts and conflict checks remain intact, access is logged without
the evidence, and no restored copy resurfaces. Exercise PostgreSQL races,
the full suite and review workflows. Size implementation after design.

## RET-07

**Individual AI assessment data · Q69 confirmed · 2026-12-31 · plans 07 and 08.**
Implement the [30-day limit](launch-legal-review.md#routine-ai-assessments)
and verify legal obligations before storing real assessment data. Map fact fields,
cache lookups, case evidence, job replay, evaluation samples and recovery
copies. Identify evidence actually used by reviewers even without a case
reference. Apply RET-06 where ordinary case evidence is needed. Avoid
extending retention for unrelated results or resetting age on cache reads.

**Deadline and exceptions.** Measure 30 days from original assessment creation.
At the cutoff exclude expired rows from ordinary views, sampling and cache
reads even if cleanup lags. Remove individual results and linkable references
on schedule. Retain anonymous aggregate statistics without subject or job IDs,
hashes, exact timestamps or identifying low-count groups. Count independent
observations once. Separate only necessary evidence with a case or hold
reference, purpose, access policy and release condition. No reuse of an
exception as routine classifier input. Reconcile overdue removal on restore.

**Design and proof.** Separate short-lived details and links from minimal
permanent facts. Preserve existing guards, historical data, duplicate-job
protection and v1. Address legacy records under the reviewed procedure.
Test [assessment fixtures](../../../apps/api/test/assessment.test.ts) for
cache hit before expiry, miss at and after expiry, delayed jobs, replay, unlinked
results displayed in cases, active appeals, final checks, legal holds,
earlier removal and restore. Prove an assigned reviewer can still retrieve
necessary evidence after 30 days until its separate deadline. Verify no
expired detail returns through case views or cache lookups. Check that aggregate reports
contain no linkable identifiers. Run the full suite and PostgreSQL races.
Keep Step 47 and all activation gates unchanged.

## RET-08

**Background job records · Q70 confirmed · 2026-12-31 · plans 02 and 10.**
Keep the hourly purge using `finished_at` and batches of 500. Completed
jobs expire after seven days and failed jobs after 30 days.
Review [current storage](launch-legal-review.md#background-job-records)
by job kind, including retained payloads, deduplication keys, earlier errors
and retry eligibility. Store safe error codes or approved summaries before
persistence. Exclude credentials, mailbox addresses and raw user content.
Clear obsolete failure text after success. Remove unnecessary references
under their own shorter deadlines. Preserve pending and running work and
escalate stuck or unresolved jobs before loss of recovery options.

**Administrator alerts.** Use [OBS-02](#obs-02) to demonstrate delivery of
[DeadLetterJob and JobBacklog](../../../deploy/alerts/origin.yml) tickets
for terminal failures and work overdue by over five minutes. Track each
unresolved failure privately through resolution. A second failure in an
already firing queue must reach administrators. A falling gauge after
purge cannot close the investigation. Keep payloads, identifiers and raw
errors out of alert messages. Escalate critical technical impact under
Q32 immediately to the owner, then to the backup administrator after
30 minutes without acknowledgement. Preserve Q28 overnight call limits.

**Acceptance.** Extend [job tests](../../../apps/api/test/jobs.test.ts) and
[maintenance fixtures](../../../apps/api/test/maintenance.test.ts). Inject
synthetic sensitive text into errors and check stored rows after each
attempt, operator output, logs, alerts and tickets. Rehearse two failures
in one queue, purge while unresolved and verified closure. Test successful
retry, permanent failure, cancellation of expired
work, age boundaries, delayed purge, a batch over 500, duplicate delivery,
concurrent retry and recovery. Confirm no live moderation restriction or
required case evidence is lost when a job expires. Check that a retry cannot
resend an invalid link or silently lose a security notice under RET-02.
Reconcile operations, privacy notice and expiry runbook. Run the full suite
and PostgreSQL races before launch.

## RET-09

**Private operational logs · Q71 confirmed · 2026-12-31 · plan 10.**
Automatically delete routine private records 14 days from event time.
Inventory [request and error data](launch-legal-review.md#private-operational-logs)
in container logs, host spools, collectors, browser diagnostics, optional
reporters and provider copies. Remove unnecessary actor IDs, restrict access
to authorized operators and sanitize errors before writing. Keep credentials, raw
URLs, message contents and unnecessary network identifiers out of logs.

**Acceptance.** Extend [observability tests](../../../apps/api/test/observability.test.ts)
for signed-in requests and sensitive exceptions. Verify denied access and
use synthetic markers on both sides of 14 days. Check automatic deletion
even at low traffic, after restart and on delayed
forwarding. Size rotation alone cannot prove age limits. Verify provider
settings or contractual limits for inaccessible copies. Measure daily
volume and peak disk use. Preserve anonymous aggregates, including monthly
monitoring, and only legally required exceptions under documented controls.
Replace the privacy draft's 30 days in all launch texts before approval.

## RET-10

**Transactional email records · Q72 confirmed · 2026-12-31 · plans 04 and 10.**
Expire routine delivery metadata within 14 days of first submission.
Retries and forwarded copies must preserve the original deadline.
Apply earlier Q63 and Q64 deadlines where relevant. Isolate mandatory
legal records with a documented basis and duration. Disable open and click
tracking, avoid unnecessary archives and exclude message bodies and
security tokens from all diagnostics, including quoted bounce content.
For each [relay candidate](launch-infrastructure.md#transactional-mail),
obtain documented limits and deletion controls for delivery queues, sent
copies, recipient logs, returned messages, suppression lists and backups.
Record processing locations, access, downstream processors and legal duties.
Check the [selected limits](launch-legal-review.md#transactional-email-records)
against RET-01, RET-02, RET-08 and RET-09 before authorizing real data.

**Acceptance.** With separate authorization use controlled test recipients
to verify delivery, temporary rejection and permanent failure. Inspect
delivered messages for tracking pixels and rewritten links. Verify a retry
near expiry, an abandoned registration and an invalidated link. Inject
synthetic body and token markers into a returned message and check that
neither reaches logs, alerts or tickets. Prove security notices still
arrive and invalid links stay unusable. Obtain contractual evidence for
inaccessible stores. Record unresolved gaps before provider selection.

## RET-11

**Ordinary correspondence · Q73 confirmed · 2026-12-31 · plans 10 and 13.**
Delete routine correspondence within 14 days after resolution. Automate
where possible with a monitored manual fallback. Preserve active enquiries,
necessary case evidence and legally required records under their own rules.
With [MAIL-01](#mail-01), classify [contact messages](launch-legal-review.md#ordinary-correspondence)
by purpose, record resolution and the deadline, and review overdue open
threads. Keep the application out of the mailbox. Verify removal from
inbox, sent mail, drafts, archives, attachments, trash and controlled
device copies. Confirm provider recovery windows and deletion after restore.

**Acceptance.** Use synthetic resolved and active conversations, a misrouted
legal notice and a mixed thread with case evidence. Check that the right
copies expire, necessary evidence is segregated and no active request is
lost. Include sent attachments, a reopened enquiry, provider trash and a
failed automated deletion. Rehearse fallback before the deadline and
owner absence under Q24 and Q43. Escalate missed deadlines immediately.
Retain aggregate counts for verification without copying private messages.

## RET-12

**Database backup retention · Q74 confirmed · 2026-12-31 · plans 04 and 10.**
Change [retained](../../../deploy/recovery/archive.mjs) to keep the newest
verified nightly full dump per UTC date for today and the previous 29 dates.
Remove monthly selection. Alert on missing dates. Verify independent
lifecycle enforcement within 30 days even when the nightly job fails.
Inventory legacy monthly copies and obligations before any authorized
transition. Never delete existing backups as part of this planning task.
Map the [selected window](launch-legal-review.md#database-backup-retention)
across logical dumps, preflight volumes, object versions, provider snapshots,
transaction logs and recovery scratch space. Confirm any base backup needed
for a full 14-day recovery window. Resolve incompatible lifetimes
before deployment. Never break a recovery chain to enforce an age limit.
Handle mandatory evidence separately. Keep the journal and receipts through
every restorable copy. No authorization to prune protected history.

**Acceptance.** Extend [retention fixtures](../../../deploy/recovery/retention.test.mjs)
for UTC boundaries, duplicate captures, missed runs, failed verification,
version expiry and provider cleanup delays. Alert on failed pruning even
when the verification timestamp is fresh. With [REC-01](#rec-01), restore
the oldest and newest eligible copies privately. Reapply erasures and all
due expiry rules before readmission, including notices queued before
invalidation. Check for recovered personal data and stale credentials.
Test a snapshot with a pending registration link later consumed and the
resulting account erased. Also test a revoked session, expired export,
expired private evidence, case restrictions and overdue jobs. Use current
time and independent evidence of post-snapshot invalidations. If evidence
is missing, keep affected access disabled and the destination isolated.
Recheck just before admission. Confirm a second pass is safe and preserve
public history, active restrictions and independently required evidence.
Measure time, loss window, storage and transfer costs. Align the privacy
draft and deployment guides only with proved behaviour.

## RET-13

**Destruction proof and preservation · Q75 confirmed · 2026-12-31 · plans 04 and 10.**
With LEG-01 map [destruction evidence](launch-legal-review.md#proof-of-destruction)
to each deletion flow. Prepare a synthetic signed-act template and event
extract. Confirm required fields, signature, processor evidence and proof
of destruction across copies. Isolate required proof for three years from
destruction where applicable. Verify expiry and access separately from the
erasure journal. No safe journal pruning procedure exists today.

**Discretionary preservation.** Require authenticated owner approval per
[concrete dispute](launch-legal-review.md#dispute-evidence). Record lawful
grounds, necessity, exact evidence, authorized readers, original deadline
and end date. Restrict reads by case. Record every action, including
attempts, denials, reads, changes, reviews and final disposition, in a
protected audit trail without copying evidence into logs. Remind the owner
before review. Require fresh owner approval at least every 30 days. End
earlier if the purpose or basis lapses. Never renew automatically.

**Acceptance.** Test concurrent cleanup and approval, unauthorized access,
a missing review on day 30, a separate binding order during owner absence,
conflicting deadlines and recovery after release. Use current decisions
on restore under [RET-12](#ret-12). At release reapply original deadlines
and remove overdue data immediately unless independently required. A second
hold protects only its own scope. Never reinstate credentials, pause routine
account erasure or extend whole backups. Verify the audit trail for each path.

## TERMS-01

**Evidence of accepted terms · Q61 · 2026-12-31 · PRIV-2, plans 04 and 13.**
Mandatory before launch. Apply the [accepted-language rule](launch-legal-review.md#language-discrepancies)
with [I18N-02](#i18n-02), LEG-01 and REG-02. Use synthetic approved fixtures
for implementation until the owner approves the actual policy versions.

**Gap at `94d2225`.** [Registration](../../../apps/api/src/modules/identity/registration.ts)
accepts an omitted version with a checked box when terms are configured.
The [verification flow](../../../apps/api/src/modules/identity/tokens.ts)
carries the pending acceptance to account creation. The
[schema](../../../apps/api/src/db/schema/people.ts) lacks the accepted locale
and re-acceptance replaces the account's version and timestamp.
[Terms links](../../../apps/web/src/components/TermsConfirmation.tsx) point
to current pages. Test what a separate browser tab actually displays.

**Implementation brief.** Archive each approved text once by document,
version, actual language and digest. Bind the rendered document to an
authenticated or pending registration context. Link each explicit acceptance
to that exact artifact, account reference and server timestamp. Preserve
earlier events under the reviewed retention and erasure rules. Minimize
identifiers. Treat the latest account fields as a summary. Do not infer proof
from preference, browser headers or an undisplayed default. Keep other
consents separate. For legacy data mark missing evidence as unknown.

Preserve [v1 compatibility](../architecture.md#adr-31-the-frozen-v1-contract).
Investigate server-side binding when old clients omit the optional version.
If the exact presentation cannot be established, require fresh acceptance
through a supported path before applying terms. Escalate any incompatibility
before changing the contract. Preserve verification before account creation.

**Acceptance.** Exercise local and federated registration, verification,
later acceptance and the account export. Cover all twelve languages, stale
tabs, missing or tampered references, locale changes, duplicate requests
and terms replaced between signup and verification. Never assign a newer
text to an earlier click. Verify rollback and concurrent retries and retrieve
both historical texts after a second acceptance. In a synthetic discrepancy
case, reproduce the accepted appeal window after the user changes language.
Check erasure and recovery against approved retention. Run the full suite,
PostgreSQL races, browser and contract checks. Estimate 2–4 engineering days
after compatibility design and approval of any interface preview.

## LIC-01

**Prove contribution rights and attribution · Q55–58 · Updated 2026-12-31 · PRIV-2,
decision 8, plans 04 B and 13 B.** Required before public contributions.
Coordinate with [LEG-01](#leg-01) and [I18N-02](#i18n-02). Codex can map
text fields and revision paths now. Apply [Q56 credit rules](#lic-02) and
the [Q57 archive grant](launch-legal-review.md#archive-permissions). Obtain
owner approval for final notices and interface previews.

**Brief.** Show [CC BY 4.0](launch-legal-review.md#public-reuse) before
submission alongside the limited platform grant. Record the platform permission
at submission and the public licence at first authorized publication of each
eligible revision. Distinguish an unpublished submission from a published
revision later hidden. Explain ownership, commercial reuse, adaptations, attribution,
withdrawal limits and exclusions. Separate third-party material, personal data
and private submissions. Identify publication authority for every author.
Trace each revision to the applicable terms, locale, licence and acceptance
event, including after account erasure. Minimize retained evidence and verify
its legal basis. Never infer historic grants from the latest account setting.

**Q58.** Reflect [quotation rules](launch-legal-review.md#third-party-material)
in the content policy, terms, evidence editor and moderation guidance. Distinguish
an original summary from a marked excerpt. Identify the author and source,
purpose and extent. Present the exclusion beside the credit. Do not rely on
a word count or assume that a link grants copying rights. Keep borrowed text
outside the contributor’s grants. Review disputed excerpts under the existing
intellectual property process, with no new automatic enforcement.

**Acceptance.** Test two authors, a translation, a quoted excerpt, a terms
change, missing grant, credit removal, deletion, moderation and restore.
Verify that review-only copies and rejected unpublished text receive no public
licence. Test first publication after review and duplicate publication attempts.
After closure, retain lawful history under the platform grant. Verify a later
legal restriction suppresses access across all public views and after restore
without rewriting past licence events or reviving a removed credit.
Verify credit, source, applicable notices, licence link and change history
across public pages and API representations. Preserve v1 and append-only
facts. No obsolete identity resurfaces in caches, search or restored views.
Exclude material without established rights from licensed redistribution.
Check an original summary, attributed quotation, translated passage, missing
source and wholesale copy. Verify a reviewer can distinguish these cases.
Preserve third-party credit after deletion of the submitting account.
Check the approved wording and record synthetic evidence with candidate SHA.
Carry the same fixtures into Step 44 for export testing after launch.

## LIC-02

**Optional credit after erasure · Q56 · 2026-12-30 · PRIV-2, plans 04 and 13.**
Before launch, extend the [current default](launch-legal-review.md#attribution-after-deletion)
after LEG-01 review and owner approval of the deletion preview. Preserve LIC-01,
ERASE-01, v1 clients and the 14-day self-service grace period.

**Brief.** Offer a separate, unchecked choice to enter a public pseudonym.
Show the exact result. Never infer permission from a profile or prior request.
Use “Former contributor” when no valid instruction exists, including manual
erasure and older clients. Never delay erasure over optional credit. Bind
the choice to this deletion request and clear it on cancellation. Keep the
revocable byline separate from credentials, handles, immutable facts and
public audit events. Do not retain email or a login for credit management.

**Proposed withdrawal route.** Give the author a private single-use receipt
that can only remove the byline. Store a verifier, keep the receipt out of
URLs and logs and require confirmation. Provide a privacy mailbox route
with proportionate proof for lost receipts. Reject impersonation and avoid
revealing private identity or account existence. Record withdrawal in the
restricted recovery process. Reconcile choices and withdrawals before serving
a restored copy. Suppress optional credit if authority cannot be confirmed.

**Evidence.** Test default, opt-in, invalid pen name, cancellation and fresh
request, manual erasure, lost receipt, wrong or reused receipt, simultaneous
withdrawal and restore from before withdrawal. Verify correct credit across
pages, API, caches, search and future Step 44 fixtures. Ensure no restored
login, former profile, removed credit or mutation of contribution facts.
Run the account suite, PostgreSQL races, browser checks and restore rehearsal
on synthetic data. Allow 3–5 engineering days plus review, subject to design.

## LIC-03

**Confirm sensitive disclosures · Q59 · 2026-12-31 · plans 12 and 13.**
Before launch, obtain owner approval of a static preview for the
[disclosure notice](launch-legal-review.md#confidentiality-and-patent-risks).
In [new idea](../../../apps/web/src/pages/editor/NewIdeaPage.tsx) and
[edit](../../../apps/web/src/pages/editor/EditIdeaPage.tsx) flows require
an initially unchecked confirmation per submission. Cover title, body,
tags and change note. Clear confirmation when the submission changes,
including on draft recovery or rebase. Keep short warnings on other public
writing, including evidence, comments and public decision notes.

**Compatibility first.** [Current requests](../../../packages/contracts/src/requests.ts)
carry no per-submission confirmation. Inventory clients before implementation.
Prototype a separate authenticated confirmation step tied to the author,
action, target, base, exact submission and notice version. Test unchanged
v1 requests against this authorization, including a supported way for old
clients to complete the step. Follow [ADR-31](../architecture.md#adr-31-the-frozen-v1-contract).
Do not silently require a new field, equate a POST with confirmation or
rely on a browser checkbox alone. If compatibility cannot be demonstrated,
return the conflict for owner decision before changing the contract.

**Acceptance.** Cover `proposeIdea` and every `submitRevision` intent.
Missing, expired, wrong-author, changed or reused approval must create no
fact, activity or public preview. Consume the authorization atomically with
the write. Test concurrent reuse, rollback and safe retry. Keep minimal
evidence without copying submission text into logs. Verify a proposal can
be public immediately. For `decideRevision`, check the author's original
confirmation for new proposals and preserve it on unchanged acceptance.
The steward cannot confirm on someone else's behalf. Review legacy proposals
without inventing evidence. Preserve LIC-01 publication history after rejection.
Test direct API, old clients, all twelve UI languages and short notices
without extra confirmation on other writing. Run contract, PostgreSQL and
browser checks. Allow one engineering day to test feasibility before sizing
implementation. Coordinate with [DRAFT-01](#draft-01) and [I18N-01](#i18n-01).

## EXP-01

**Public database attribution · Q60 · 2026-12-31 · Decision 8, plan 12 D.**
Post-launch Step 44 only. Keep the existing launch and sequence gates.
Verify which compilation and database rights the operator controls. Apply
[CC BY 4.0](launch-legal-review.md#database-rights) within that scope.
Require field-level permission and privacy review before redistribution,
including public profile fields. Do not treat public readability as approval.

**Acceptance.** In synthetic snapshots, verify archive attribution and a
licence link in the manifest. Reconstruct the credit for a multi-author
revision from exported data alone, including source, modification notices,
an opted-in pen name and a subsequent withdrawal. Check that the next
snapshot reflects the withdrawal. Include an uncleared quotation, a hidden
record, held content and private fields. Assert no restricted text or
identifiers appear in the files or manifest. Withhold an inseparable record.
Fail validation if project attribution replaces author credits or an
exception inherits the collection licence. Retain the checked manifest,
fixture results, rights inventory and owner release decision. Reuse these
checks for archival deposits. No dataset is being released in Step 41A.

## DRAFT-01

**Check unsent idea isolation · 2026-12-31 · plan 13, privacy review.**
At `aa44249` [new ideas](../../../apps/web/src/pages/editor/NewIdeaPage.tsx)
use a constant draft key. The [editor](../../../apps/web/src/pages/editor/IdeaEditor.tsx)
restores by key and saves to local storage after 400 ms. Submission success
clears the key. Static finding only. See [DRAFT-R1](launch-risks.md#draft-r1).

**Brief and acceptance.** With synthetic accounts in one disposable browser
profile, type a unique draft as A, wait for autosave, leave without submitting,
sign out, sign in as B and open the editor. Check reload, expiry, account switch
in a second tab, a pending save during logout and a legacy unowned draft.
Record a redacted before/after browser test. B must never see, overwrite or
submit A's draft through the app. If reproduced, isolate storage and cancel
stale saves on account changes. Never assign a legacy draft to the next user.
Preserve same-author recovery and verify successful submission clears the
correct draft. Document shared-device limits and obtain preview approval for
interface changes. Run browser checks and the repository suite. Allow one
engineering day to reproduce and scope the fix. No production data needed.

## ERASE-01

**Owner-only manual erasure · Q44 · 2026-12-30 · Plans 04 and 10.**
Required before launch. At `786ad62` the [manual command](../../../apps/api/scripts/erase-account.ts)
accepts a person UUID and passes a null actor. The
[erasure service](../../../apps/api/src/modules/identity/erasure.ts) uses the same
operator mode for a new manual request and [journal replay](../../../apps/api/scripts/erasure-journal.ts).
The journal proves prior erasure for recovery. It does not record owner approval
of a new manual action. See [ERASE-R1](launch-risks.md#erase-r1).

**Brief.** Require verified requester identity or authority, a checked target
and scope, authenticated project owner approval and explicit confirmation for
that account before a new manual erasure. Bind a time-limited, single-use
approval to the case, account and environment. Enforce it at the manual entry
point and execution boundary. Restrict command and database privileges. Keep
approval evidence outside the erased account's security history. Record actor,
time, opaque case and target references, checks, confirmation, attempts,
denials, transaction result and independent receipt status in a restricted
audit trail. Exclude credentials, identity documents and private request text.
Use [LEG-01](#leg-01) to confirm retention and handling during an absence.

**Acceptance.** Use disposable accounts only. Deny missing, expired, wrong-target,
reused and non-owner approvals, including a direct invocation with just a UUID.
Fail safely if required audit records cannot be written. Race duplicate requests
and verify a single committed erasure. Check rollback and a crash before journal
acknowledgement. Reconcile the receipt without a second erasure. Verify the
[self-service tests](../../../apps/api/test/account-leaving.test.ts), including
sign-in cancellation before day 14 and scheduled erasure when due. Preserve
verified replay of already acknowledged erasures only, with no arbitrary target
or new approval prompt during restore. Rehearse the [recovery gate](../../../deploy/recovery/README.md#recovery-gate)
with an approved synthetic fixture. Keep production cutover owner-controlled.

**Scheduling.** GPT-6.2 Astra at high reasoning effort, high complexity, estimated
2–4 engineering days plus recovery rehearsal. Codex can implement local controls
and tests. The owner verifies the production identity and access arrangements.
Run `npm run check`, `npm run test:pg` and an isolated recovery drill. If checks
fail, block new manual operations and preserve scheduled deletion and the journal.
Reconcile committed actions using the [runbook](../../developer/runbooks/legal-removal.md).

## MAIL-01

**Verify contact routing and separation · decision 16 · plans 13 B and 10 D/E.**
Required before launch. The [candidate report](launch-readiness.md#11-owner-decisions)
records placeholders. Q23 approved [six aliases](launch-infrastructure.md#project-contacts)
and one owner-monitored inbox with MFA. Q82 approves the
[sender policy](launch-infrastructure.md#automated-sender-and-replies). Provider proof is open.

**Brief.** Prepare synthetic fixtures for the [contact page](../../user/contact.md)
and [security reporting route](../../../deploy/edge.md#vulnerability-reports).
Use the approved security alias for `SECURITY_CONTACT` with a `mailto:` URI, set
`SECURITY_EXPIRES` within one year and assign renewal. Test the unconfigured 404,
then verify the configured contact, expiry and linked policy over HTTPS. Check that
the public pages expose only approved fields. Retain placeholders until Q22 review.

**Operational evidence.** After separate authorization and domain verification,
require a successful controlled inbound message and correct reply from each alias,
six of six, with redacted timestamps and human acknowledgement. Check mailbox MFA,
recovery, access restrictions, filtering and absence escalation. Verify from provider
permissions that application credentials cannot read or administer the mailbox.
Rehearse revoking the automated sender independently. Record handling of an urgent
notice under [LEG-01](#leg-01). Verify automated delivery separately under [REG-02](#reg-02).

**Q82 · Confirmed 2026-12-31.** Require `MAIL_FROM=no-reply@ideaproxima.org`
for launch. Preserve synthetic addresses in tests. Use send-only credentials
with no mailbox access. Never route direct replies or bounces to support.
Add a shared localized footer to the [seven account messages](../../../apps/api/src/modules/mail/templates/account.ts)
and the separately rendered [moderation notice](../../../apps/api/src/modules/mail/jobs.ts).
Use a prominent `mailto:support@ideaproxima.org` link with no parameters
and a visible plain address. Explain how to start a new message without
quoting or forwarding the original. Preserve accessible appeal instructions.

Test all 8 message types × 12 locales × HTML and plain text (192 bodies),
including English fallback and right-to-left rendering. Assert the exact
support destination, no prefilled fields or tracking and no support
`Reply-To`. Keep required action links in the intended message only.
Use synthetic verification, reset, address change and export links.
Test direct reply rejection, a new support message,
an accidental forward and a delivery failure separately. Require no
live tokens in diagnostics or support links, no personal address leakage
and no silent loss of messages accepted for support. Verify [RET-10](#ret-10)
and [RET-11](#ret-11) independently. Confirm moderation appeals stay in product.

**Q24 · Absence drill.** Record the backup's agreement and authorized duties privately.
Test a synthetic urgent notice with the owner unreachable throughout. Verify escalation
without exposing correspondence or credentials, acknowledgement by the backup and
timely completion by an authorized responder. Test a missed backup acknowledgement
and a normal owner response. Record redacted timings, denied access outside the role
and expiry of any separately approved case access. Require a path that works without
the absent owner granting access. An alert alone cannot close [MAIL-R1](launch-risks.md#mail-r1).

**Q43 · Limited authority.** Complete [Codex review](launch-legal-review.md#emergency-correspondence)
of the procedure and templates. Simulate acknowledgement, a request to an
authorized moderator for temporary protection and escalation to a designated
legal professional. Require a separate moderator decision. Use synthetic
recipients. Verify refusal and escalation of demands for personal data,
permanent deletion, admissions or commitments outside the backup's authority.
Check the backup cannot browse unrelated messages or use administrator credentials.
Reconcile every action and denied attempt against a restricted log with actor,
time, opaque case reference, procedure version, action and outcome. Exclude
message bodies and attachments. Test access expiry, revocation and owner handback.
Record any deadline with no authorized responder as a coverage gap.

**Scheduling.** GPT-6.2 Sol at medium reasoning effort, moderate complexity, 1–2
engineering days plus provider setup and owner tests. Codex can prepare local fixtures
after planning. Run `npm run check` and browser tests for changed public pages.
Provider setup, external messages and publication need authorization. On failure
keep launch blocked, preserve notices and restore the last verified routing if available.

## AUTO-01

**Verify routine automation and bounded recovery · OPS-8, GD-05 and GD-08 · plan 10 A/B/F.**
High priority. [Q25](launch-infrastructure.md#technical-administration) assigns primary
administration. The held API outage in [game day](game-day.md#open-issues) required
manual restart. No human alert path was proved. A restart policy cannot restore a lost host.

**Brief.** Extend the isolated [rehearsal](../../../deploy/rehearse.mjs) with an
unexpected API exit and a separate unresponsive process. Check public reads, worker
progress and readiness. Verify deliberate stops remain stopped. Compare a local hang
with a shared database outage before adding any automatic restart. Prefer the selected
platform's supervisor. Bound retries, respect maintenance and recovery fencing, and
escalate persistent failures. Do not expose a container management socket to the app.

**Acceptance.** On isolated staging, prove recovery from a crash without manual action,
record downtime and compare before and after against the same probe schedule. For a
local hang require bounded remediation or timely escalation. Simulate a dependency
failure and a fenced restore. Require no restart loop, no reactivated writers, no
unapproved cutover and no duplicate committed work. Test missed scheduled jobs,
stale success timestamps and safe reruns. Record limits, timings, dashboard evidence
and firing and clearing at a human receiver. Verify host failover independently on
the selected topology. Retain all 21 alert tests and [OBS-01](#obs-01).

**Q32 follow-up · proposed evidence.** Generate a redacted incident summary from
test results. Include the trigger, attempted actions, recovery checks, unresolved
conditions and elapsed time. Distinguish automatic recovery, human intervention
and failed recovery. For a database incident include the REC-01 evidence required
for an owner decision. Verify the same actions, notifications and escalation when
no AI service is available. The briefing must never acknowledge its own alert.

**Scheduling.** Codex can build local tests after planning. Use GPT-6.2 Astra at high
reasoning effort for 10 A/F, high complexity, 2–3 engineering days plus host testing.
Run `npm run check` and isolated failure rehearsals. Host changes, receiver setup and
external messages require separate authorization. On regression disable the added
automation, retain monitoring and use the rehearsed manual procedure.

## DB-01

**Qualify database management · Q78 confirmed · 10 C/F · OPS-7, GD-07.**
Mandatory before selection. Compare the [management options](launch-infrastructure.md#database-management-options)
on identical PostgreSQL 17 fixtures. Require automated maintenance and
tested PITR under either model. Codex can prepare isolated comparisons. External
accounts, provisioned hosts and production changes require separate authority.

**Brief.** Verify database permissions, collation, migrations, TLS, restricted
network access, maintenance and patch coverage. Identify independent physical
base backups and WAL archive, logical backups, journal, receipts and keys.
For self-management test a maintained backup tool such as [pgBackRest](https://pgbackrest.org/user-guide.html)
on a disposable fixture. Keep application and inference limits in force.
Automate routine vacuuming, statistics, backup verification, retention
and patch checks. Rehearse staged updates and rollback. Monitor disk
pressure, stalled maintenance, queue delays, last durable remote transaction
and archive gaps. Test independent alerts for missed backups and lag.
Stop accepting writes before the gap between acknowledged commits and
verified remote recovery exceeds five minutes. Fail closed if that gap
cannot be bounded. Record the effect on availability.

**Acceptance.** Demonstrate recovery at the oldest required boundary
and a recent transaction with the primary unavailable. Test low traffic,
peak writes, archive interruption and a failed restore. Simulate a silent
uploader stall and loss of lag telemetry. Prove the write fence, independent
page and recovery of acknowledged transactions within the loss limit.
Verify a continuous 14-day window and all [REC-01](#rec-01) and
[RET-12](#ret-12) gates.
Require staffed recovery and release drills, protected independent
receipt storage and daily cost evidence including peak billing months.
Reject unaffordable or unproved variants. Keep the last verified recovery
chain intact and any candidate isolated on failure. Disable automatic
production promotion. Only the owner may approve production cutover.

**Scheduling.** GPT-6.2 Astra at high effort, high complexity. Estimate
3–5 engineering days for the comparison harness, plus archive history,
three scheduled weekly drills and provider verification. Add actual setup
and recurring costs to all scenarios before crediting savings.

## REC-01

**Prove recoverability · OPS-7 and GD-07 · plan 10 C/F.** Mandatory. [Step 41](launch-readiness.md#5-operations)
has small local restores only. Prepare a repeatable, redacted record for the
[recovery jobs](../../../deploy/recovery/README.md), including a representative
synthetic dataset and a deletion after capture. Distinguish scratch verification
from the retained private destination used for provider recovery.

**Acceptance.** On approved isolated infrastructure, fence all writers, recover
to a verified transaction boundary, replay the erasure journal, complete
[RET-12](#ret-12) cleanup and rebuild metrics and search. Compare counts,
guards, recorded commits and journal watermark. Require
no restored deleted credentials, no outbound delivery, at most 300 seconds lost and
at most four hours through simulated owner-approved readmission. Time the approval
step. A missing receipt, failed check or absent approval must keep the target isolated.
Record provider, revision, dataset size, timestamps, storage independence, retention,
results and alert delivery. Verify three consecutive scheduled weekly passes with
distinct dated evidence. Manual repeats cannot replace elapsed weeks.

**Scheduling.** GPT-6.2 Astra at high reasoning effort, high complexity. Allow 2–4
engineering days plus three scheduled weekly runs. Codex can prepare fixtures and
failure checks locally. Verify recovery image availability, provider selection,
separate storage and authorization before external trials. Run recovery tests and
`npm run check` for fixture changes. On failure preserve evidence and keep the
recovery destination fenced. Never overwrite the source or route production traffic
as part of a drill.

## OPS-01

**Rehearse emergency administrator access · GD-07/08 · plan 10 C/D/E.** Required
before launch under [Q26](launch-infrastructure.md#emergency-administration).
The [recovery gate](../../../deploy/recovery/README.md#recovery-gate) reserves
production cutover for the owner. The [alert receiver](../../../deploy/observability/alertmanager.yml)
routes to a webhook. Neither a backup assignment nor a working escalation is proved.

**Brief.** Prepare an action and permission checklist for primary and backup identities.
Include a finite grant lifetime, explicit incident reference, MFA, named operator,
automatic session termination, immediate revocation and owner notification. Record
activation, attempted actions, target, time, outcome, denied requests, approval and
expiry in a protected audit destination outside the backup's control. Redact secrets
and private payloads. Keep personal contact and recovery details out of git.

**Acceptance.** In isolated staging, simulate an unreachable owner. Prove one approved
remediation works during the grant and fails before activation, after expiry and on
early revocation, including for existing sessions. Verify no direct or indirect
cutover permission, grant extension or log alteration. Match every scripted action
to a protected event. Fail closed if auditing cannot be assured. Rehearse escalation
to the owner with [REC-01](#rec-01). Require explicit owner approval tied to the
specific target and recovery point before simulated admission. Record the elapsed
time and an independent negative case with no approval and no admission.

**Scheduling.** Codex can draft the procedure and synthetic checks after planning.
Owner selects the backup, scope and provider before a separately authorized rehearsal.
Use GPT-6.2 Astra at high reasoning effort for 10 C, high complexity, 1–3 engineering
days plus the joint drill. Run documentation checks and `npm run check` for tooling
changes. On failure revoke the grant, close active sessions, preserve the audit trail
and keep [OPS-R1](launch-risks.md#ops-r1) open.

## OBS-02

**Verify human alert delivery and escalation · GD-08 · plan 10 B/F.** Mandatory.
The [previous exercise](launch-readiness.md#5-operations) reached a private test
receiver. Q32 routes critical technical alerts to the owner first around the clock.
Confirm the roster and escalation channel before a live delivery test.

**Brief.** Extend the [alert rehearsal](../../../deploy/observability/README.md#rehearse-alerts)
with a routing checklist for the [origin](../../../deploy/alerts/origin.yml) and
[external](../../../deploy/alerts/external.yml) rules. At `803b705` all 21 require
human delivery evidence. Preserve the current classification during planning.

- **10 pages.** ReadAvailabilityBurn, ApiServerErrors, InstanceNotReady,
  MailAttemptFailures, CriticalCaseOverdue, ModerationBreakerTripped,
  DatabaseConnectionsHigh, DatabaseReplicationLate, VerifiedBackupOverdue and
  PublicEndpointUnavailable. Route urgent issues to the responsible person on duty.
  Critical moderation needs an authorized reviewer. A technical role confers no
  case access. An overdue alert cannot substitute for timely case intake.
- **11 tickets.** RouteLatencyBudget, JobBacklog, DeadLetterJob,
  BrowserReleaseRegression, AssessmentQueueLate, ModerationOverturns, AbuseSpike,
  DatabaseDiskHigh, DomainExpiry, MonitoringInputUnavailable and CertificateExpiry.
  Assign each to a monitored queue with human review and escalation if conditions worsen.

**Acceptance.** Refresh the historical inventory before the drill. The local
rules now have 25 origin and two external alerts, including the five
[dependency alerts](10-deployment-and-operations.md#dep-01-item-3) and
the new `AssessmentQueueTelemetryMissing` ticket. Test that ticket and
`AssessmentQueueLate` separately. Exercise every rule firing and clearing. Capture redacted timestamps,
rule, dashboard, recipient role and human acknowledgement for the full candidate inventory. Separately
test day and night routes, timely and missed acknowledgements, lost primary
channel and an origin outage. Verify external probes and certificate checks remain
independent. Include [OBS-01](#obs-01) and repeat [GD-09](#obs-04)
on the authorized candidate. Rehearse [REC-01](#rec-01) overnight with a measured allowance for owner
approval. Log any missed deadline. Never treat a webhook response as human approval.

**Q28 and Q32 · Overnight drill.** Verify a critical alert reaches the owner at
night. Prove the backup receives nothing before 30 minutes and nothing after a
timely owner acknowledgement. After an eligible escalation, simulate two restores
requiring approval. Only the one that cannot wait until morning should prompt an
overnight call. Record the outage
start, [call timing calculation](launch-infrastructure.md#overnight-coverage), call,
owner decision, final checks and readmission. Repeat with no answer. Require the
target to stay isolated on silence or refusal. Use simulated calls locally and obtain
separate authorization before contacting anyone in a live rehearsal.

**Q29 · Push and email trial.** First test routing with local mock receivers.
Reject unauthenticated subscriptions and wrong-role requests. Verify that only
approved metadata leaves the incident receiver. After separate authorization,
pilot [ntfy on one shared VPS](launch-infrastructure.md#alert-delivery-options).
Compare resource use and existing project latency before and during the trial.
Under [Q79](launch-infrastructure.md#notification-placement), establish a
week of baseline peaks and compare equivalent load with caps on CPU,
memory, disk and transfer. Record incremental billing. Stop on any
regression, out-of-memory kill or exposure of another project's data.
Switch off the PC, stop the origin, then separately isolate Beget and
the iOS upstream. Require independent detection and email when push
fails. Prove no raw annotations, application credentials or case details
reach the relay. Restrict its own credentials to the required topics.
Measure end-to-end delivery on each duty phone using Russian residential Wi-Fi
and cellular data. Include a locked screen, power saving, network handover, restart,
quiet hours and reconnection. Record firing, push arrival, email arrival, human
acknowledgement and resolution separately. Identify the network without retaining
private phone details.

For each device and network under normal connectivity, aim for all 20 synthetic
pages within 60 seconds of dispatch and all independent email copies within five
minutes. These are proposed pilot thresholds. Report every miss and worst delay. This small sample
cannot establish monthly reliability. Stop ntfy and verify the email path still
works. Separately simulate loss of both data paths and require escalation to a
reachable authorized responder within the agreed incident deadline. Test a lost
or revoked device. Remove the pilot and revoke test credentials if it fails.

**Q30 · iPhone comparison.** Start with ntfy on the owner's iPhone 13 Pro Max.
Verify installation, Focus, lock-screen privacy and notification sounds. Confirm
that critical alerts reach the owner during Sleep Focus while tickets stay quiet.
With separately authorized test endpoints, send matched synthetic incidents to ntfy
and Telegram under identical network and device conditions. Keep the independent
email copy. Compare phone display delay, worst delay, missing and duplicate alerts,
and operator acknowledgement. Log upstream failure separately from the phone's
failure to fetch a message. Do not equate server acceptance with a displayed alert.
Prefer ntfy if both meet the pilot thresholds. If only Telegram passes, document
privacy review and recheck regional access before switching. If neither passes,
keep GD-08 open and test another path. Repeat qualification for the backup's device.

**Scheduling.** GPT-6.2 Sol at medium reasoning effort for 10 B, moderate complexity,
1–2 engineering days plus joint drills. Codex can prepare isolated routing fixtures
after planning. Run `npm run check` and the local rehearsal. Production-like delivery
requires authorized staging, named participants, confirmed channels and separate
authorization to contact recipients. Retain the previous verified route during changes.
Revert on delivery failure and keep GD-08 open until all required evidence exists.

## OBS-03

**Enforce the 30-minute acknowledgement deadline · GD-08 · plan 10 B/F.** Required
under [Q32](launch-infrastructure.md#critical-technical-alerts). At `e327c1b` the
[route](../../../deploy/observability/alertmanager.yml) groups by alert name and
repeats after four hours. The private test inbox does not prove a person responded.

**Brief.** Evaluate existing receiver capabilities first. Bind each critical incident
to its first dispatch, deadline and owner. Preserve state across receiver restarts.
Only authenticated owner acknowledgement can prevent the initial backup page.
Keep incident ownership, resolution and database approval distinct. Start eligible
[AUTO-01](#auto-01) actions alongside push and independent email to the owner.
Retry delivery failures to the owner without paging the backup early or resetting time.

**Acceptance.** Use synthetic events and a controlled clock. Verify a response at
29 min 59 s prevents escalation. With no acknowledgement verify no backup contact
at 15 minutes and exactly one escalation at 30 minutes. Test concurrent expiry and
acknowledgement against the recorded deadline. Retries, grouping and restarts must neither reset
the deadline nor duplicate escalation. Test a late response and a second incident
with the same alert name. Confirm automated recovery cannot acknowledge an alert,
trigger a phone call outside Q28 or authorize cutover. Repeat with the actual receiver
in [OBS-02](#obs-02) and record redacted dispatch, acknowledgement, escalation and
recovery timestamps. Verify receipt by the designated alternate.

**Q79 failure drill.** Simulate receiver loss during an unacknowledged
incident. Verify an independent monitor alerts the owner directly,
restore pending state and prove exactly one eligible escalation at the
original deadline. Repeat after acknowledgement and require no escalation.
If a single receiver cannot pass, price and test a redundant route.

**Scheduling.** GPT-6.2 Sol at medium reasoning effort for 10 B, moderate complexity,
1–2 engineering days for receiver configuration and tests. Re-estimate if custom
software is needed. Codex can prepare isolated fixtures after planning. Run
`npm run check` and alert rehearsals. External tests require the Q32 route, named
participants and separate authorization. Preserve the prior notification route
and pending incidents on rollback. Keep the gate open if escalation fails.

## MOD-01

**Prove moderation staffing and independent review · MOD-4 · plan 07 B–D.**
Required before launch. The [December 27 review](launch-readiness.md#6-moderation)
records synthetic workflow coverage and an outstanding staffing check. Q33 assigns
first review to the owner. AI stays in shadow. Neither operations backup role
automatically carries moderation authority.

**Current behaviour at `a35e27a`.** [Report handling](../../../apps/api/src/modules/moderation/cases.ts)
uses [priority rules](../../../packages/domain/src/rules/moderation.ts) based on severity,
weighted reports, author trust tier and waiting time. [Case detail](../../../apps/web/src/pages/moderation/CasePage.tsx)
shows available classifier assessments. Shadow observations do not open cases,
increase queue priority, hold publication or hide material. Review the evidence
even when inference is unavailable. Follow the [moderator handbook](../../developer/operations.md#moderator-handbook).

**Brief.** Prepare a private roster and conflict checklist by role, language and
coverage period. Identify who handles reports when the owner is absent or involved.
Name an eligible independent reviewer per appeal. With a deactivated author, account
for the staff member who records the appeal via private contact. If intake and the
original decision involve different people, both are excluded. Arrange another
eligible reviewer. Confirm willingness to be named publicly as a deciding moderator
and to handle private evidence. No staff appointment is implied by these tests.

**Q34 · Conflict coverage plan · 2026-12-30.** The owner will identify the independent
moderator. Propose a third trusted person available on request as a reserve. Agree
coverage before launch. Confirm availability, training, privacy duties, language
competence, role permissions and MFA for each person. Recheck eligibility on each
case, including the reserve. Keep the roster private. Confirm actual cost before
relying on a volunteer arrangement.

| Situation                                                                      | First decision        | Eligible appeal reviewer if otherwise uninvolved            |
| ------------------------------------------------------------------------------ | --------------------- | ----------------------------------------------------------- |
| Ordinary report about a member                                                 | Owner                 | Independent moderator                                       |
| Ordinary report during owner absence                                           | Independent moderator | Eligible reserve or eligible owner back in time             |
| Report about the owner's contribution                                          | Independent moderator | Reserve because the owner is the author                     |
| Report filed by the owner                                                      | Independent moderator | Reserve because the owner filed the report                  |
| Owner decided and independent moderator recorded a deactivated author's appeal | Owner                 | Reserve because both decision and intake staff are excluded |
| Both regular reviewers conflicted at initial review                            | Eligible reserve      | Another eligible reviewer must be found if appealed         |

These are staffing examples. Follow [case eligibility](../../../apps/api/src/modules/moderation/cases.ts)
and [contact intake](../../../apps/api/src/modules/moderation/appeals.ts) for the actual actors.
If nobody qualifies, flag the unassigned case for urgent staffing, preserve the
deadline and record any breach. Never bypass a conflict through another account.
Keep an independent route for urgent safety escalation.

**Q35 · Absence procedure.** Before a planned absence, transfer duty and outstanding
deadlines privately, redirect alerts and release active claims for eligible staff
to reclaim. Confirm acceptance of the handover. During an unexpected absence the
[assignment check](../../../apps/api/src/modules/moderation/cases.ts) protects an active
claim for up to 30 minutes from the last claim or renewal. Test both a released claim
and a timed-out claim. Escalate urgent safety concerns immediately through the
authorized procedure even while a claim is active. Preserve the original case clock.

The substitute cannot decide an appeal against their own action. Route these appeals
to a different eligible moderator without waiting for the owner's return if that
would miss a deadline. Test a conflict during the absence and recheck eligibility
at handback. Verify no duplicate decisions and no private evidence in notifications.
Record the next responsible person and outstanding deadlines for every open case.

**Access caveat.** The [permission policy](../../../packages/domain/src/rules/permissions.ts)
grants moderators queue and case review beyond a single appeal. An assignment or
language filter does not restrict evidence access. Q45 requires [MOD-06](#mod-06)
before independent, reserve or volunteer access. Test denial of unrelated cases.
No operational credentials are needed to review appeals.

**Acceptance.** Use separate synthetic sessions for author, reporter, first reviewer
and appeal reviewer. Exercise ordinary and contact appeals. Verify that authors,
reporters, original decision makers and contact intake staff cannot decide the
affected case or appeal. Confirm an eligible reviewer can reverse a hide, anonymous
visibility updates and private evidence stays out of notices and the public log.
Include a synthetic appeal by the owner after the independent moderator's decision.
Require denial for both and successful review by the eligible reserve. Repeat with
the reserve conflicted and verify the case stays open without an unauthorized decision.
Repeat with the owner absent and with inference unavailable. Record redacted
coverage, acknowledgement and decision times. Keep technical paging separate.

**Q40 and Q42 · 2026-12-30.** Measure opening to decision against four hours
for critical cases, 48 hours for standard cases and seven days for low-priority
cases. The [decision metric](../../../apps/api/src/modules/moderation/service.ts)
records elapsed time on commit. It cannot reveal cases still waiting. Include
the age of open cases by severity in the staffing drill, regardless of language
filter or claim. Test each boundary with a pending case and a decided case.
Record any missed target even if the case is later resolved. Do not equate
acknowledgement with a decision. Verify that referral at hour 40 of a standard
case leaves eight hours on its original target. The separate [restriction](#mod-04)
expires at hour 88 if still unresolved. Route urgent notices under [LEG-01](#leg-01)
without waiting for a queue target. Preserve immediate protective action.

**Scheduling.** GPT-6.2 Astra at high reasoning effort, moderate complexity, 1–2
engineering days plus staffing and drills. Codex can prepare fixtures and the roster
template after planning. Start with `moderation-cases.test.ts` and
`moderation-workflow.test.ts` in [API tests](../../../apps/api/test). Run
`npm run check` for changes and exercise the separate browser actors for UI changes.
The owner appoints reviewers and authorizes any role changes separately. If coverage
fails, leave [MOD-R1](launch-risks.md#mod-r1) open, remove temporary test access
and preserve conflict checks and existing case history.

## MOD-02

**Implement immediate critical case notification · MOD-4, GD-08 · plans 07 B and 10 B/F.**
Required before launch under Q36. The [policy](../../user/content-policy.md)
prioritizes child safety, violent threats and privacy reports. At `7a5ef81`,
[`CriticalCaseOverdue`](../../../deploy/alerts/origin.yml) selects the worker's
[oldest undecided critical case age](../../../apps/api/src/modules/moderation/control.ts)
above 14,400 seconds. This detects a missed target. It cannot provide timely intake
or distinguish a second critical case while the first remains open.

**Q36 · 2026-12-30.** Preserve the overdue alarm. Notify the owner immediately
at all hours when a case opens as critical or becomes critical. Escalate to the
independent moderator after 30 minutes from first dispatch without acknowledgement.
When the owner is absent or conflicted, notify the eligible independent moderator
immediately. Skip conflicted people even on retries, escalation and handover.
Propose the eligible reserve as alternate during absences and conflicts. If no one
qualifies, raise a staffing alert without exposing case information. No technical
administrator gains moderation authority. For child-safety cases apply the
additional [training and authorization requirements](#mod-07) before routing.

**Brief.** Trigger delivery only after the case transaction commits. Reuse the
[eligibility rules](../../../apps/api/src/modules/moderation/cases.ts) and check
again before sending. Keep evidence, identities and links out of notifications.
Require explicit acknowledgement by an eligible moderator. Keep this timer separate
from the 30-minute case claim and from technical incidents. Preserve the case's
original decision deadline across retries and handover. Never wait for escalation
to take an already required immediate safety action. Preserve shadow mode.

**Acceptance.** In isolated fixtures, exercise two concurrent critical cases, a
duplicate report, escalation from standard, a rolled-back write, worker outage and
missed acknowledgement. Expect zero sends on rollback or to conflicted reviewers.
Test a timely acknowledgement at 29 min 59 s and a single escalation at 30 min
when missing. Include an absent owner, a new conflict after dispatch, an appeal
against the substitute's decision, no eligible reserve and cases outside the
default language filter, including `und`. Verify prompt dispatch for each distinct
case and no duplicate incident on retry. Record dispatch, human acknowledgement
and decision timestamps. Check the original overdue alarm still
fires and clears. Add any new alerts to [OBS-02](#obs-02) and prove human delivery.

**Scheduling.** GPT-6.2 Astra at high reasoning effort for 07 B. Estimate 2–3
engineering days, moderate complexity, plus authorized delivery drills. Codex can
prepare local fixtures after planning. Live tests require a confirmed roster and
separate authorization. Verify backup coverage independently of technical paging.
Run `npm run check` and PostgreSQL tests for transaction or concurrency changes.
On failure disable the added route, keep the existing alarm and require staffed
queue checks until delivery is verified.

## MOD-03

**Private translation pilot · Q37–38 · 2026-12-30 · Proposed for plan 07.**
Identify eligible language reviewers with [MOD-01](#mod-01). Q38 allows on-device
assistance for triage and straightforward low-risk cases. Exercise a low-risk case
with independent supporting evidence, an ambiguous quote, a high-impact decision
and an appeal. For the last three require a proficient human to review the original
before final disposition. Check appeal independence even when only one person
speaks the language. Escalate a coverage gap immediately. Preserve required
urgent safety action and the existing deadlines.
Prove human coverage before launch for cases where translation cannot be relied on.
The [pilot](launch-infrastructure.md#private-moderation-translation) is optional
if staff can cover every case directly. Keep [critical routing](#mod-02)
independent of language filters, model availability and download delays.

**Brief.** Start with a synthetic offline harness. Before any interface work
obtain mock-up approval for the [case view](../../../apps/web/src/pages/moderation/CasePage.tsx).
Translate only a passage selected by authorized staff on an approved device.
Keep the original visible and authoritative. Label machine output, keep it in
memory only and discard it on navigation, logout or loss of access. Never put
case text or translations into telemetry, error reports, clipboard automation,
storage or alert payloads. No remote translation fallback, public output,
automatic judgment or change to the frozen API. Keep shadow mode.

**Acceptance.** On each candidate device record versions, pair, pack size,
download success from Russia, latency and memory. After prefetch, test offline,
with a missing pack and with network inspection using unique synthetic markers.
Require zero marker leakage or persistence, including on failure. Prove session
cleanup, explicit unavailability and immediate routing to eligible humans.
Test all ten pairs into English with fluent reviewers on at least 20 synthetic
examples per pair including negation, threats, quoted speech, slang and mixed
scripts. Record missed threats and false accusations per pair. Block reliance
on any pair with an unresolved reversal of meaning. A small pilot cannot prove
safety. Verify that appeals retain reviewer independence and urgent protection
never waits for translation. Disable failed pairs and use human review.

**Scheduling.** GPT-6.2 Astra at high reasoning effort. Estimate 1–2 engineering
days for the local pilot, moderate complexity. Schedule reviewer time and any
approved integration separately. Codex can prepare synthetic cases and checks.
The owner must authorize real-data handling and arrange reviewers. Run
`npm run check` and `npm run test:e2e` for any later interface change.

## MOD-04

**Author notice and temporary visibility · Q38–41 · 2026-12-30 · Required before launch.**
An eligible named human moderator who determines that additional proficient
review is required must temporarily restrict public visibility at referral.
Record the referral, rationale, time and original visibility atomically. Show
the author the Q38 notice. Route immediately to an eligible proficient reviewer.
Check independence again for appeals. Keep this procedural action separate from
any finding of a violation. Preserve the twelve reasons and their severities.

The [approved policy](../../user/content-policy.md) keeps doubtful cases visible.
The [automated hold](../../../apps/api/src/modules/moderation/holds.ts) belongs
to screening in enforcement mode. Do not repurpose it for human review, enable
enforcement or let reports, language, an appeal filing or a translation alone
change visibility. Preserve existing protective actions and appeal rights.

**Q40 timing.** Compute one deadline 48 elapsed hours from the first temporary
restriction for this review. Show the deadline to the author and reviewer.
Reassignment, duplicate reports, retries and outages cannot extend it. Preserve
the [critical alert path](#mod-02) and original four-hour critical response
target. The [queue targets](../../developer/operations.md#moderator-handbook)
still apply even if the case was already open when referred. The seven-day
low-priority target cannot extend this restriction.

**Q41 expiry.** At the deadline automatically lift only the temporary restriction.
Keep an unfinished case or appeal open for proficient review. Notify the author
that review continues and describe the effective visibility, including any
remaining restrictions. Escalate the overdue review to eligible staff, skipping
conflicted recipients. Raise a staffing alert if no eligible reviewer is available.
Preserve earlier alerts and deadlines. Do not reopen an already resolved case.

**Implementation constraints.** Derive effective visibility from the deadline
and current independent restrictions even while workers are stopped. Never
blindly restore a snapshot taken at referral. Bound cache lifetimes accordingly.
The [visibility writer](../../../apps/api/src/modules/moderation/visibility.ts)
tracks one active decision per target and field. Preserve its lock and decision
identity checks so stale expiry work cannot undo a subsequent decision or
decide an appeal. Record expiry durably and deliver notices and escalation
with retry and deduplication per referral. Reconcile overdue work on restart.
Verify search and cache recovery. Review proposed policy wording with the owner and
include it in the [policy review](launch-legal-review.md#materials-and-outcome).

**Proposed brief for plan 07 B–D.** Preview the author-only **On moderation**
status and explanation page in a mock-up for approval. Explain the specific
reason for referral, next action, expected timing and recourse without revealing
reporters, private notes or classifier output. Invite volunteers to apply to help
the wider language queue. Applying grants no permissions, private evidence,
priority or influence over one's own case. Retain vetting and conflict checks.

**Acceptance.** Exercise eligible and conflicted reviewers, author,
anonymous and signed-in readers, direct API access, discovery, search, feeds,
cached pages and exports. Verify restricted text is absent on every public path
and the author sees the correct status and working link. Check the named action,
reason, time, escalation, expiry, restoration and appeal history across retries
and outages. Preserve append-only originals and the frozen v1 contract. Test
that a volunteer cannot self-assign and a report alone cannot suppress a post.
Test at 47 h 59 min 59 s and exactly 48 h with a stopped worker, duplicate
referral, concurrent human decision, pre-existing redaction and pending appeal.
Verify immediate return to public view when unrestricted, continued masking
of independently redacted fields and continued hiding for an independent safety
decision. For each unresolved expiry require one author notice reflecting the
actual result, one escalation and a still-open case after retries. Verify no
stale notification after early resolution. A critical case referred three
hours after opening still has only one hour left on its response target.
Run `npm run check`, PostgreSQL concurrency tests and `npm run test:e2e`.
On rollback stop new restrictions and reconcile open cases individually without
releasing independently hidden material. Estimate after the policy decision.

## MOD-05

**Pre-publication screening assessment · Q39 · 2026-12-30 · Plan 08 E.**
The owner wants to reduce exposure before a human decides. A referral under
[MOD-04](#mod-04) can occur after publication. A background classifier cannot
guarantee that no reader sees the text first. Keep launch screening in shadow.
No new launch gate or authorisation to change modes follows from this inquiry.

**Evidence.** [Step 23](08-ai-moderation.md#step-23--phase-b--2026-12-10)
recorded these synthetic results on 2026-12-10 (`70b971d`). At the strictest
calibration cutoff, only 11 of 22 candidate hides matched the reference reason.
The [combined route](../../../apps/api/eval/reports/qwen3guard-judge_all.md)
flagged 62 of 252 permitted but difficult examples in held-out evaluation.
These are simulated flags, not actual removals. The
[spam rules](../../../apps/api/src/modules/moderation/classifiers/rules.ts)
combine solicitation, links, payment patterns, repetition and posting context.
[Rules alone](../../../apps/api/eval/reports/rules-screen_only.md) flagged
2 of 15 violations and 0 of 6 critical examples in each language. A keyword
can also appear in a quotation or prevention advice. The
[hide cutoff](../../../packages/domain/src/rules/moderation.ts) remains disabled.

**Recommendation and test.** Compare rules, local models and their combination
offline on labelled original-language examples. Include benign quotes, negation,
mixed scripts, repeated spam and independently sampled unflagged content.
Report errors, reviewer workload, delay, resource use and publication timing.
Do not upload private text or introduce another always-on service. Use the
[existing evaluation gates](08-ai-moderation.md) and Step 47 after at least
14 days of real traffic. For each proposed language and reason require independent
review, zero hard-negative hides and a one-sided 95% exact precision lower bound
of at least 98% (at least 149 independent predictions even with zero errors).
Insufficient evidence leaves the mode unchanged. No keyword shortcut.

**Later only.** Require explicit owner approval per eligible group. Existing
pre-publication holds cover new or restricted accounts only under active
enforcement, expire within ten minutes and allow publication during outages.
Verify these limits, human confirmation, author notice, appeal, circuit breaker
and rollback to shadow before any activation. A guarantee for every contribution
would require a separate publication policy and staffing decision. Use the
Step 47 evaluation estimate. No new spending or production work authorised.

## MOD-06

**Case-specific evidence access · Q45 · 2026-12-30 · Plan 07 B–D.**
Required before launch and before reviewer grants. At `eac6b19` the
[permission policy](../../../packages/domain/src/rules/permissions.ts) allows
general moderation review. [Case detail](../../../apps/api/src/modules/moderation/cases.ts)
checks that permission without requiring assignment. The
[case page](../../../apps/web/src/pages/moderation/CasePage.tsx) displays
reporter IDs and notes. The [v1 case schema](../../../packages/contracts/src/responses.ts)
requires a reporter ID on each report.

**Brief.** Apply the [Q45 matrix](launch-owner-decisions.md#interview-position)
in domain policy and server queries. Keep full-detail operations restricted
to roles entitled to their entire payload. Use an additive limited resource
under [ADR-31](../architecture.md#adr-31-the-frozen-v1-contract) for narrower
access. Never invent IDs, edit the baseline or rely on client-side masking.
Scope queue, claim, detail, history, hidden subjects, evidence, decisions and
appeal reads. Enforce assignment separately from a renewable queue claim.
Prevent self-assignment from expanding access. Limit independent cover to an
authorized period and record the reason for each necessary identity reveal.
Keep reporter and conflict checks server-side even when identities are withheld.

For volunteers supply only necessary, reviewed excerpts. Withhold raw reports,
contact details, staff notes, external references, unrelated history and any
free text that could identify the reporter. If safe redaction is uncertain,
refer to an eligible authorized reviewer. Apply the same limits before local
translation. Require specific permission for appeal evidence and check conflicts.
Invalidate access on reassignment, expiry, loss of eligibility and handback.
Clear client caches and prevent shared caching of private responses.

**Audit and proof.** Record allowed and denied access in a restricted log with
actor, role, time, opaque case or query reference, operation, scope, justification
where needed and outcome. Omit evidence, identities of reporters and message text.
Do not disclose private evidence if access cannot be logged. Exercise every
matrix cell against the API and UI, including old clients, pagination, direct
URLs, revoked assignments, active absence cover and simultaneous handback.
Require zero unauthorized records or identifying fields in responses, caches,
alerts and logs. Verify audit coverage against every attempt, including denied
requests. Preserve independent review and existing public decision history.

**Scheduling.** GPT-6.2 Astra at high reasoning effort, high complexity.
Estimate 4–7 engineering days across focused contract, service and interface
changes plus Codex review. Owner approves role grants, mock-ups and
audit retention. Codex can prepare synthetic fixtures independently. Require
`npm run docs:api`, `npm run check`, `npm run test:pg` and `npm run test:e2e`.
On failure suspend limited grants, retain audit evidence and route cases only
to eligible staff. Never fall back to general moderator access.

## MOD-07

**Child-safety reporting coverage · Q46 · 2026-12-30 · Plans 07 C and 10 E.**
Required before launch under the [moderation gate](launch-readiness.md#6-moderation).
The owner coordinates urgent reporting. The independent moderator covers owner
unreachability only after appointment, specific training and authorization under
the [reviewed, owner-approved procedure](launch-legal-review.md#reviewer-access-and-child-safety).
Keep the roster, verified contacts and training evidence private.

**Brief.** Update the [runbook](../../developer/runbooks/legal-removal.md) with
approved steps by incident type, urgent contacts, deadlines, minimum disclosure,
preservation, handover and conflict coverage. Apply [MOD-02](#mod-02) routing.
Immediately route to the trained alternate during known absence or conflict.
Otherwise retain escalation after 30 minutes without acknowledgement. Never
delay protective action or an earlier required response for a timer. If both
are unavailable or conflicted, invoke the reviewed contingency and alert on
the coverage gap without evidence. A reserve moderator needs separate training
and authorization. Preserve appeal independence and owner-only manual erasure.

**Acceptance.** Use synthetic placeholders and simulated recipients only.
Exercise normal response, absence, missed acknowledgement, a conflicted
alternate, no qualified responder and handback. Verify immediate restriction,
search and cache removal, and that Q41 expiry cannot lift a safety restriction.
Check [MOD-06](#mod-06) denial for general volunteers, correspondence backups
and expired grants. No material in notifications, translations or audit logs.
Reconcile all access, denials, protective actions, escalation, reporting steps
and handover with a restricted log of actors, times, opaque references, procedure
version and outcomes. Compare the full timeline with approved deadlines.

**Scheduling.** GPT-6.2 Astra at high reasoning effort for 07 C. Allow one
engineering day for fixtures and the drill script plus training, review and
rehearsal time. Codex prepares the local exercise and reviews the procedure.
The owner appoints trained responders and approves the procedure.
Check links and formatting for the runbook. Test routing and permissions with
MOD-02 and MOD-06. On failure revoke test access, retain protective restrictions
and keep the gate open until an authorized response path passes.

## I18N-01

**Launch catalogues and native review · Q47–49 · 2026-12-30 · Plan 05 D.**
Offer English (`en`), Simplified Chinese (`zh-Hans`), Spanish (`es`), Arabic
(`ar`), Brazilian Portuguese (`pt-BR`), Indonesian (`id`), French (`fr`),
Japanese (`ja`), Russian (`ru`), German (`de`), Hindi (`hi`) and Korean (`ko`).
The [language selector](../../../apps/web/src/components/LanguageSwitcher.tsx)
labels beta entries. No recorded native approval for any locale, including English.

**Evidence.** On `656a25d` on 2026-12-30, `npm run i18n:check` passed. Each
of the twelve beta locales covered 1,165 UI messages, 309 vocabulary entries,
24 topic strings, 123 errors, 17 validation messages, 18 email strings and
14 glossary entries. This establishes structural coverage only. Carry forward
the [browser results](launch-readiness.md#7-languages) for `d35a742` from
2026-12-27 separately. No fresh browser or native review was performed.

**Q49 · English source and fallback.** At `1430901` the [web runtime](../../../apps/web/src/locales/runtime.ts)
uses English for missing messages. The [locale registry](../../../packages/i18n/src/locales.ts)
and [shared translator](../../../packages/i18n/src/translator.ts) supply English
fallback for [API errors](../../../apps/api/src/http/errors.ts),
[account mail](../../../apps/api/src/modules/mail/templates/account.ts) and
[moderation mail](../../../apps/api/src/modules/mail/jobs.ts). No runtime change
is requested. Exercise a missing translation in isolated fixtures for each
surface. Verify available localized text still wins, English substitutions
and plurals render correctly, action links work and contributed text is unchanged.
Check [policy documents](launch-legal-review.md#policy-languages) separately.

**Before launch.** Verify critical workflows independently of catalogue approval.
At `d9fadbc` the [draft screen journey](../../../audit/e2e/localization.spec.ts)
loops over German, Arabic and Japanese. The [account mail](../../../audit/e2e/account-mail.spec.ts)
and [moderation](../../../audit/e2e/moderation.spec.ts) tests provide separate
behavioural checks. Existing results do not establish end-to-end coverage of
these critical actions in all twelve locales.

Start with English and Russian, then run the same synthetic scenarios for the
other ten on the corrected candidate. Check registration and verification
before contribution, sign-in and second factor, password recovery, reporting,
restriction notices and independent appeals. For each locale record revision,
workflow, observed language and fallback, expected and actual outcome, defects
and retest. Check the user-visible instructions against the intended action
and verify the resulting account or case state independently of the displayed
string. Exercise invalid links and denied actions as well as success. Require
usable controls, correct outcomes and resolution of misleading critical copy.
Escalate uncertain wording for targeted review. Track policy coverage separately.

**Invalid links · static finding at `b69ffed`, 2026-12-31.** The API
`errors.token_invalid` translations in [Spanish](../../../packages/i18n/catalogs/es/draft.json),
[Brazilian Portuguese](../../../packages/i18n/catalogs/pt-BR/draft.json) and
[Hindi](../../../packages/i18n/catalogs/hi/draft.json) say the link is valid.
The [Hindi web copy](../../../apps/web/src/locales/drafts/hi.json) also
reverses `auth.invalid`. Correct the sources, regenerate with `npm run i18n:compile`
and verify API and browser wording independently, including a missing link,
a purged signup under RET-01 and expired and used tokens. Require an accurate
retry instruction and no account creation. Preserve English source and reason codes.

**Progressive review.** No full native sign-off is required before launch.
Recruit English and Russian reviewers first. Prepare a packet per language
with revision, draft, glossary and synthetic journeys. Have the native reviewer
check meaning, placeholders, plurals, direction, emails and fallback labels.
Record reviewer, revision, date, findings, fixes and explicit approval for
each promotion. Keep unapproved catalogues beta and record remaining gaps.
Never treat a catalogue approval as approval of policy text.

**Scheduling.** GPT-6.2 Astra at high reasoning effort for the cross-language
workflow tests after registration and moderation changes, moderate complexity,
estimated 2–3 engineering days. GPT-6.2 Sol at medium reasoning effort for
packet preparation, estimated one engineering day plus one native reviewer-day
per catalogue under [plan 05](05-localization.md). Reviewer availability and
fees are unknown. The owner arranges reviewers. Verify the selector, negotiation,
`/v1/locales` status and fallback against the catalogue after changes. Run
`npm run check` and repeat affected browser, accessibility and performance
checks after interface changes, including German, Arabic and Japanese. Withhold
promotion on failure and preserve all twelve language choices.

## I18N-02

**Mandatory launch task · Q50–52 · 2026-12-30 · Plans 05 D, 13 B and 14.**
Coordinate with [LEG-01](#leg-01). All tasks below must pass before opening
the platform publicly. Stage work privately and record progress in the
[approval tracker](launch-legal-review.md#policy-approval-tracker).

- [ ] Reconcile the four source documents with the launch candidate.
- [ ] Prepare full versions of all four in each of the [twelve locales](#i18n-01).
- [ ] Complete Codex legal, translation and site checks and obtain owner approval for each exact
      version. Resolve findings and record dated evidence for all 48 entries.
- [ ] Verify all 48 approved versions on the candidate and reconcile the
      document revisions against the tracker. Record candidate SHA, digest
      and delivery test results in the launch report. Confirm 48/48 before
      checking off [plan 14](14-launch-readiness.md#7-languages).

**Current gap at `1234d11`.** The [policy page](../../../apps/web/src/pages/PolicyPage.tsx)
eagerly imports matching Markdown in `docs/user/` and selects translations by
filename. It has no review status check. Keep working drafts outside that
import pattern. The [fallback message](../../../apps/web/src/locales/messages.ts)
says only English is available. That becomes misleading when some translations
are live. Use a notice in the requested language that explains this specific
document is shown in English and identifies its effective version.

**Brief.** Reconcile each source with implemented behaviour before translating.
Prepare a glossary, source revision and clause mapping for all eleven translations
per document. Track locale, document, revision, review outcome, reviewer reference,
owner authorization, effective date and any [fallback clearance](launch-legal-review.md#policy-languages).
Keep privileged advice private. Publish only approved current files. Check
revision parity on source changes. Reopen affected entries after edits.
An English fallback cannot satisfy the launch gate, even where permissible.
Never silently substitute a draft. Verify [TERMS-01](#terms-01) for the
exact approved terms version and language at every acceptance.

**Acceptance.** Extend [policy tests](../../../audit/e2e/policies.spec.ts) and
[locale journeys](../../../audit/e2e/localization.spec.ts) currently expecting
English fallback for Russian or German, Arabic and Japanese. Verify all 48
combinations against the approved publication list. Require the exact approved
locale on each page. In separate negative fixtures ensure a missing file,
stale translation or fallback fails the launch check. Test denied and permitted
fallback behaviour separately from launch acceptance. Verify localized
notice, article language and direction, working links, version and absence of
unapproved drafts from public bundles. Recheck direct links, registration,
privacy collection points and appeal notices. Preserve existing help routing.

**Scheduling.** GPT-6.2 Astra at high reasoning effort for engineering.
Estimate 2–4 engineering days for delivery controls and tests, excluding
drafting, translation and review. Use GPT-6.3 Astra at max for clause and
website analysis. The owner approves publication. Preview interface
changes before implementation. Run `npm run check` and `npm run test:e2e`.
On failure restore only a still-approved version or suspend the affected flow.

**Optional after launch.** If the owner commissions independent human review,
supply the versioned comparison and record corrections against the affected
documents. No fee, external contact or automatic publication is authorized.
