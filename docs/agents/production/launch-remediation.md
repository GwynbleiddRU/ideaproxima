# Step 41 · Launch remediation

Working register during the [owner interview](launch-owner-decisions.md). Step 41 remains
in progress and the [verdict](launch-readiness.md) remains **Not ready**. The entries
below supplement the historical review. Completed numbered steps stay closed.

## REG-01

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

**Prepare the operator and legal review brief · PRIV-2 · plans 04 B/C and 13 B.**
High priority before launch. The [candidate report](launch-readiness.md#1-audit-dispositions)
records missing policy approvals. [Terms](../../user/terms.md) still lack an operator,
governing law and contribution licence. Q19 establishes personal funding only.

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

**Q20 · 2026-12-29.** Expand the [initial brief](launch-legal-review.md) with draft
clauses, redacted walkthroughs and the unresolved risk list. Separate terms acceptance,
processing grounds and permission for public dissemination. Obtain professional review
before launch and track required corrections against the reviewed version.

**Scheduling.** Codex can prepare the fact sheet independently during planning. Use
GPT-6.2 Astra at high reasoning effort for 04 B/C, moderate complexity, 1–2 engineering
days plus review time. Run formatting and documentation checks and compare the inventory
to the endpoint catalogue. The owner supplies private operator facts to the reviewer,
arranges professional review and approves final texts and law. No consultation or fee
is authorized. Keep drafts unpublished and revisit conclusions when the operator,
providers, markets or funding model change.

## MAIL-01

**Verify contact routing and separation · decision 16 · plans 13 B and 10 D/E.**
Required before launch. The [candidate report](launch-readiness.md#11-owner-decisions)
records placeholders. Q23 approved [six aliases](launch-infrastructure.md#project-contacts)
and one owner-monitored inbox with MFA. The sender and provider remain open.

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

**Q24 · Absence drill.** Record the backup's agreement and authorized duties privately.
Test a synthetic urgent notice with the owner unreachable throughout. Verify escalation
without exposing correspondence or credentials, acknowledgement by the backup and
timely completion by an authorized responder. Test a missed backup acknowledgement
and a normal owner response. Record redacted timings, denied access outside the role
and expiry of any separately approved case access. Require a path that works without
the absent owner granting access. An alert alone cannot close [MAIL-R1](launch-risks.md#mail-r1).

**Scheduling.** GPT-6.2 Sol at medium reasoning effort, moderate complexity, 1–2
engineering days plus provider setup and owner tests. Codex can prepare local fixtures
after planning. Run `npm run check` and browser tests for changed public pages.
Provider setup, external messages and publication need authorization. On failure
keep launch blocked, preserve notices and restore the last verified routing if available.
