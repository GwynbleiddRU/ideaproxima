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

## REC-01

**Prove recoverability · OPS-7 and GD-07 · plan 10 C/F.** Mandatory. [Step 41](launch-readiness.md#5-operations)
has small local restores only. Prepare a repeatable, redacted record for the
[recovery jobs](../../../deploy/recovery/README.md), including a representative
synthetic dataset and a deletion after capture. Distinguish scratch verification
from the retained private destination used for provider recovery.

**Acceptance.** On approved isolated infrastructure, fence all writers, recover
to a verified transaction boundary, replay the erasure journal and rebuild metrics
and search. Compare counts, guards, recorded commits and journal watermark. Require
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

**Acceptance.** Exercise every rule firing and clearing. Capture redacted timestamps,
rule, dashboard, recipient role and human acknowledgement for 21 of 21. Separately
test day and night routes, timely and missed acknowledgements, lost primary
channel and an origin outage. Verify external probes and certificate checks remain
independent. Include [OBS-01](#obs-01) and retest AssessmentQueueLate after GD-09
is fixed. Rehearse [REC-01](#rec-01) overnight with a measured allowance for owner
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

**Scheduling.** GPT-6.2 Sol at medium reasoning effort for 10 B, moderate complexity,
1–2 engineering days for receiver configuration and tests. Re-estimate if custom
software is needed. Codex can prepare isolated fixtures after planning. Run
`npm run check` and alert rehearsals. External tests require the Q32 route, named
participants and separate authorization. Preserve the prior notification route
and pending incidents on rollback. Keep the gate open if escalation fails.
