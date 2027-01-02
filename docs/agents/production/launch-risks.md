# Step 41 · Launch risks

Working register opened 2026-12-29. The [candidate report](launch-readiness.md) remains
the inventory during the interview. No dated risk acceptance has been recorded.

## Remaining launch gates

**2026-12-31 · Open.** The [queue](launch-remediation.md#execution-order)
assigns every finding. None of the following is temporarily accepted.
An owner exception, where allowed, requires a separate dated record of
the ID, affected users, likelihood, impact, existing and additional
controls, accountable person, explicit response, expiry, review and
repair deadline. Mandatory gates remain binding.

| Risk      | Exposure and consequence                                                                                    | Required disposition                                                         |
| --------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| COST-R1   | All priced public options exceed funding. A suspended server or expired domain interrupts access.           | Keep private. COST-01 needs a fully funded and capped quote.                 |
| BUILD-R1  | Previously published images expose frontend source. A clean hosted candidate and real rollback are missing. | Resolve WEB-R1 and verify the replacement under CI-01 and REL-01.            |
| READ-R1   | Browse and search exceeded budgets. 178 burst requests failed and results diverged from committed votes.    | Fix and repeat GD-01–04. Monitor ledger growth. No silent retries of writes. |
| LIVE-R1   | One lost API stopped all reads. Shared resources can starve the judge, while worker loss hides queue age.   | HA-01, CAP-01 and OBS-01–04 must pass. Q15 changes the target only.          |
| SEC-R1    | Early rejects missed accounting. ASVS control failures and evidence gaps remain.                            | SEC-L1, SEC-A–E and DEP-01 before launch. Preserve every passing control.    |
| CLIENT-R1 | Firefox and telemetry need hosted candidate proof. Real devices and regional access remain unverified.      | WEB-02–04, CI-01, EDGE-01, I18N-01 and DOC-01.                               |

Keep SEC-13 and API-2 deferred under their original post-launch triggers.
Keep shadow operation and Q51 policy approval mandatory. Never count
previous acceptance of a product preference as acceptance of these risks.

## SEC-2

**Fix before launch · open.** On 2026-12-29 the owner chose email confirmation before
account creation and anonymous public reading ([Q13](launch-owner-decisions.md#interview-position)).
This supersedes the earlier immediate sign-in preference. No temporary acceptance.

At `d35a742` the duplicate-address response disclosed membership. Anyone who knows a
member's email could learn they use the service. Exposure is reproducible under the
current default. Frequency of abuse is unknown. Impact depends on the sensitivity of
membership. Registration quotas and proof of work limit attempts but leave the distinction.
Read-only access alone cannot prevent disclosure.

Plan 04 and release engineering own [REG-02](launch-remediation.md#reg-02).
Verify uniform responses and real delivery before rollout. Track unverified contribution
permissions separately under [REG-01](launch-remediation.md#reg-01). The owner retains
the launch decision.

## Dependency deadlines

**Q76 · A selected 2026-12-31 · plan 10 D.** The [candidate report](launch-readiness.md#3-security)
recorded these three findings on 2026-12-27. The current [CI gate](../../../.github/workflows/ci.yml)
fails at high severity. [Dependabot](../../../.github/dependabot.yml) checks weekly.
Neither sets a repair deadline. [OWASP ASVS 5.0.0](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv)
15.1.1 and 15.2.1 require an update policy and evidence of timely action.
The owner approved these project deadlines. No risk accepted.

**2027-01-01 · local automation.** The [private ledger](../../../deploy/dependencies/README.md)
seeds these cases and DEP-R4 from the [reviewed clocks](../../../deploy/dependencies/backlog.mjs).
The [release check](10-deployment-and-operations.md#dep-01-item-3) requires
a complete result less than 24 hours old for the exact revision and image.
Deployment and human escalation remain unverified.

| Severity | Critical | High   | Moderate | Low     |
| -------- | -------- | ------ | -------- | ------- |
| Fix by   | 72 hours | 7 days | 30 days  | 90 days |

Use elapsed calendar time from the later of first credible notice (including
public disclosure) and first affected use in this project. A later scan,
patch release or version change within the affected range never resets time.
Contain active exploitation immediately regardless of rating. Disable
or isolate the affected path immediately if needed. Page under Q32.
Apply critical priority without extending an earlier deadline.
Start containment and remediation in parallel. Require a tested fix or
removal by the deadline. If no compatible fix exists, isolate, escalate and
record the unresolved finding. Mitigation cannot silently close or extend it.

The owner is accountable for review and release. Codex can prepare targeted
changes and tests. Plan daily automated checks for new advisories, weekly
triage, monthly routine patch and minor updates, and quarterly review of
majors, pins and support dates. Include runtime, build, CI and image
components. Review constraints before upgrades. Preserve the high/critical
gate and block releases with overdue findings. No new subscription assumed.
Measure hosted runner usage. Track fixes through rollout by digest.

### DEP-R4 · CI 38 security failure

[CI 38](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52992191829/job/164077300119)
failed on [GHSA-2xrw-5p2q-h55j](https://github.com/advisories/GHSA-2xrw-5p2q-h55j)
at `be7aa87`. ESLint loads `js-yaml` through `@eslint/eslintrc` in the
development tree. The runtime install omits dev dependencies. Version
4.3.2 was locked on 2026-11-16. The advisory was published on December 6
and updated on December 30. The seven-day window from publication had
already elapsed when Q76 took effect. On December 31 a clean install
resolved 4.3.3 and passed `npm audit --audit-level=high`. Verify the
replacement commit in hosted CI. Reassess the four lower-severity
package findings under [DEP-01](launch-remediation.md#dep-01) before release.

### Dependency verification

**2027-01-01 UTC · DEP-01 items 1–2 · fixed locally, rollout pending.**
At `73d33c8`, npm reported four package entries (three moderate, one low).
There were eight distinct GitHub advisories. One applies to two packages.
The [tested lockfile](../../../package-lock.json) returned zero findings
including low severity. [Plan 10](10-deployment-and-operations.md#dep-01)
records the install and build checks. The owner remains accountable for
release. No waiver, live patch or containment claim.

| ID     | Advisory                                                                 | Severity | Affected package before patch                              | First fixed        | Due UTC             |
| ------ | ------------------------------------------------------------------------ | -------- | ---------------------------------------------------------- | ------------------ | ------------------- |
| DEP-R1 | [GHSA-fchq-xxfc-3c5m](https://github.com/advisories/GHSA-fchq-xxfc-3c5m) | Low      | hono 4.13.18                                               | 4.13.26            | 2027-03-12 13:22:23 |
| DEP-R2 | [GHSA-3924-r96c-gp9w](https://github.com/advisories/GHSA-3924-r96c-gp9w) | Low      | minimatch 11.0.8                                           | 11.0.10            | 2027-02-28 19:39:25 |
| DEP-R3 | [GHSA-px8p-9vwx-vf98](https://github.com/advisories/GHSA-px8p-9vwx-vf98) | Moderate | fflate 0.8.2                                               | 0.8.3              | 2027-01-13 15:09:34 |
| DEP-R5 | [GHSA-2mvf-44v5-7m6v](https://github.com/advisories/GHSA-2mvf-44v5-7m6v) | Low      | minimatch 11.0.8                                           | 11.0.11            | 2027-03-07 18:05:52 |
| DEP-R6 | [GHSA-49wm-jrhm-7jr8](https://github.com/advisories/GHSA-49wm-jrhm-7jr8) | Low      | minimatch 11.0.8                                           | 11.0.12            | 2027-03-08 18:11:53 |
| DEP-R7 | [GHSA-x3pc-7mcg-p4r2](https://github.com/advisories/GHSA-x3pc-7mcg-p4r2) | Moderate | minimatch 11.0.8                                           | 11.0.14            | 2027-01-16 17:27:26 |
| DEP-R8 | [GHSA-69rp-mmxg-f33g](https://github.com/advisories/GHSA-69rp-mmxg-f33g) | Moderate | minimatch 11.0.8 and @isaacs/nonrecursive-glob-match 1.1.0 | 11.0.23 and 1.1.11 | 2027-01-24 00:36:06 |
| DEP-R9 | [GHSA-p9q2-3w37-w9wr](https://github.com/advisories/GHSA-p9q2-3w37-w9wr) | Moderate | minimatch 11.0.8                                           | 11.0.25            | 2027-01-24 21:54:00 |

**Clock evidence.** Hono and both matcher packages were present at
`a271920` on 2026-11-15 UTC (November 16 locally). Use the earlier
upstream repository advisory `published_at` timestamps for
[Hono](https://github.com/honojs/hono/security/advisories/GHSA-fchq-xxfc-3c5m)
and [minimatch](https://github.com/isaacs/minimatch/security/advisories)
when the global database entry appeared later. For fflate the July 22
disclosure predates first use at `dc23290` on 2026-12-14 15:09:34 UTC.
Keep any earlier credible notice if found. Track DEP-R4 separately above.

**Exposure.** The [API](../../../apps/api/src/main.ts) uses the Node
adapter. No Lambda adapter import was found. The [exporter](../../../apps/api/src/modules/identity/exports.ts)
creates ZIPs. Only the [account tests](../../../apps/api/test/account-leaving.test.ts)
use `unzipSync` in the API tree. The matcher findings affect development
tooling under typescript-eslint. The separate ESLint 3.1.5 matcher falls
outside the reported ranges. Lower expected exposure changes no deadline.

## PERF-WR1

**Fix before launch · GD-03/04 · 2026-12-31.** A vote can commit after
the client loses confirmation. A user can retry unnecessarily or see an
old total. The [growth test](game-day.md#growth-measurement) also lost
readiness. Compare both refresh modes, prove outcome reconciliation,
immediate personal state and bounded aggregate delay under [PERF-W1](launch-remediation.md#perf-w1).
Q77 permits background refresh only after testing. No performance failure accepted.

## EDGE-R1

**Control before launch · Q80 · 2026-12-31.** A provider that follows
origin cache headers by default could serve a stale idea even after a
moderator hides it. Credential mishandling could expose private reads.
Use explicit static-only rules and require [EDGE-01](launch-remediation.md#edge-01)
on the actual provider. International latency remains unknown. Measure
it separately and keep the restriction after successful staging tests.

## WEB-R1

**Confirmed source exposure · 2026-12-31 UTC · owner action required.**
GitHub reported the repository public. At `f9d920f`, the command
`git ls-tree -r --name-only origin/main -- apps/web/src` listed 186 files.
Both [published images](10-deployment-and-operations.md#web-01)
were anonymously accessible. No production site was probed. These checks do
not establish traffic, third-party downloads or secret disclosure.

- **Decision 9.** To meet Q81, make the development repository private before
  publishing more changes. If a public project is desired, publish a separately
  reviewed subset with clean history after the owner chooses a software licence.
  Review runner costs, branch protections and collaborators first. Existing copies
  can persist and [public forks remain public](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/managing-repository-settings/setting-repository-visibility).
- **Registry and artifacts.** A repository change cannot close this path alone.
  GitHub [does not allow public packages to revert to private](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility).
  Prefer a new private package with reviewed workflow permissions and a verified
  clean baseline. The current main workflow still publishes to the original path.
  Before any push, obtain approval for the destination and reconcile CI and release
  settings. Inventory old tags, manifests, build archives, debug traces and caches.
  Keep restricted incident evidence and obtain explicit authority to withdraw
  affected versions and artifacts and [purge caches](../../../deploy/edge.md#before-connecting-a-cdn).
  Confirm anonymous access is gone and retest known URLs. No visibility,
  licensing, removal, deployment or residual-risk decision has been made.

## DB-R1

**Open launch dependency · Q78 confirmed · 2026-12-31.** Neither management
option has proved automated maintenance, recovery, security and the full
[monthly budget](launch-infrastructure.md#conditional-budget) together.
Self-management moves maintenance and recovery to
the operator and may concentrate failures on one host. The renewal month
can exceed the budget even when ordinary months fit. Require [DB-01](launch-remediation.md#db-01)
and a full cost reconciliation. No relaxation of recovery objectives,
provider selection or risk acceptance.

## AUTH-R1

**Open launch dependency · Q53–54 · 2026-12-30 · Decisions 8 and 13.** Assuming
that a Russian host makes any sign-in route eligible risks exposing covered
users to an unqualified authorization flow. Overly broad restrictions may
prevent foreign contributors from joining or recovering accounts. Both
registration and recovery need evidence. [Article 13.55](https://www.consultant.ru/document/cons_doc_LAW_34661/eecaf3bcdcd8f21011f025127298179a3bfd8877/)
sets an individual penalty of RUB 10,000–20,000 where the underlying duty
applies and is breached. Applicability remains conditional. Require
[AUTH-01](launch-remediation.md#auth-01) before relying on any route.
Keep operator citizenship private. The worldwide policy requires international
signup and recovery without a Russian number. A provider challenge that demands
one could lock out returning users even after successful signup. No risk accepted.

## LEG-R1

**Mandatory blocker · open 2026-12-29 · owner decisions 8 and 16.** Terms acceptance
alone does not establish a basis for every use or publication of personal data.
Release without review could expose users' identities or leave the operator unable to
honour a request to restrict further dissemination. Scope remains uncertain, particularly
for attribution after deletion, exports and caches. Visibility controls and profile
erasure do not remove identifying text from every historical record.

**Q55 · 2026-12-30.** CC BY 4.0 covers eligible original writing. A retained
person ID can still connect old and new credits, and deleting the account
removes the account-level terms record. Missing rights evidence could expose
contributors or cause incorrect licensing of revisions. Require
[LIC-01](launch-remediation.md#lic-01) before public contribution and
clear database rights separately before export.

**Q60 · 2026-12-31 · Post-launch Step 44.** A database-wide CC BY label
can obscure author credit, privacy restrictions or third-party rights.
Require [EXP-01](launch-remediation.md#exp-01) before export. The licence
choice alone does not establish ownership or authorize redistribution.

**Q56 · 2026-12-30.** A chosen pseudonym may identify an author. A stale
backup could republish withdrawn credit, or an impostor could remove it.
Require explicit opt-in, a verified withdrawal path without an account and
replay tests under [LIC-02](launch-remediation.md#lic-02). No risk accepted.

**Q57 · 2026-12-30.** Treating submission as public licensing could expose
material held for review. Treating archival permission as blanket retention
authority could defeat lawful removals. Require [LIC-01](launch-remediation.md#lic-01)
to distinguish submission, first publication and subsequent restrictions.
The licence decision leaves PRIV-2 open.

**Q58 · 2026-12-31.** An attributed excerpt can still exceed its lawful
purpose. A page-wide CC BY label could mislead downstream users. Check the
exclusion wherever borrowed text appears and reassess export rights. See
[LIC-01](launch-remediation.md#lic-01). No risk accepted.

Under Q52 Codex performs [LEG-01](launch-remediation.md#leg-01). The owner
approves the final policies. Independent human review is optional after launch.
AI analysis may miss legal changes, language errors or a jurisdiction-specific
duty. Preserve source evidence and check the [service classification](launch-legal-review.md#initial-website-review)
before relying on the proposed retention periods or cost estimates.
Verify each required control, including any withdrawal
path, before enabling the affected flow. No risk accepted.

## RET-R1

**Fix before launch · Q63 · 2026-12-31 · PRIV-2.** An abandoned signup
can leave a mailbox, profile and password hash or external identifier in
the live database for about a month after the link stops working. A data
exposure would affect people who never opened accounts. Expiry prevents
verification. Current cleanup can exceed 30 days after expiry. Require
the first hourly cleanup after the 48-hour window. Retain only anonymous
aggregate statistics and legally required records. Verify
purpose, applicable deadlines, provider copies and recovery treatment under
[RET-01](launch-remediation.md#ret-01). No risk accepted.

**Q64 · 2026-12-31.** Shortening token retention in isolation can silently
drop queued password reset or email change warnings. A later account address
may be the wrong recipient. Require [RET-02](launch-remediation.md#ret-02)
delivery and failure tests before enabling the shorter schedule. No risk accepted.

## RET-R2

**Fix before launch · Q65 · 2026-12-31.** The member history list excludes events at least
90 days old. A new account ZIP can contain older events pending physical
purge. A prepared ZIP can also outlive an event's window. Verify
[RET-03](launch-remediation.md#ret-03) before publishing a
retention promise. The difference is based on code inspection. No production
export was examined and no risk accepted.

## RET-R3

**Fix before launch · Q66 · 2026-12-31.** Security event network identifiers
currently remain linkable for the full event lifetime. A shared network can
also yield misleading correlations. Require [RET-04](launch-remediation.md#ret-04)
to prove seven-day access expiry, independent field cleanup, restricted and
audited comparisons and recovery behaviour. Current access controls for the
member history endpoint alone do not prove privileged reads are audited.
No risk accepted.

## RET-R4

**Fix before launch · Q67 · 2026-12-31.** Ended session rows remain for
another 30 days under the current cleanup and can enter account exports.
Require [RET-05](launch-remediation.md#ret-05) and a replay test before
promising hourly cleanup. No risk accepted.

## RET-R5

**Open launch blocker · 2026-12-31.** Ordinary private moderation evidence
is embedded in protected facts with no scheduled expiry. Indefinite storage
exposes reporters and authors. Premature removal could defeat an appeal.
Q68 limits necessary final checks to seven days after the appeal window and
all reviews close, with earlier removal on completion. Require
[RET-06](launch-remediation.md#ret-06) before launch. No guard change or risk
acceptance authorized.

## RET-R6

**Fix before real assessments · Q69 · 2026-12-31.** Individual model labels
can be associated with an author through the subject. Unbounded cache reuse
can keep a mistaken classification in circulation. A result without a case
ID may still be needed to explain a decision. Require [RET-07](launch-remediation.md#ret-07)
to verify the 30-day cutoff including cached results, preserve anonymous
statistics and isolate necessary case, appeal and legal evidence. No risk accepted.

## RET-R7

**Fix before launch · Q70 · 2026-12-31.** A worker can record exception
text in a job and show it in the operator listing even after a later
successful attempt. Sensitive data could outlive a separate removal rule.
Queue alerts can group additional failures and clear when rows expire.
Verify sanitization at write time, removal of unnecessary personal data,
safe expiry and administrator follow-up under [RET-08](launch-remediation.md#ret-08).
No actual private data exposure was verified. No risk accepted.

## RET-R8

**Verify before launch · Q71 · 2026-12-31.** Request IDs can connect errors
to signed-in activity. Spools and provider copies could outlive the 14-day
limit. The privacy draft still says 30 days. Verify automatic deletion,
restricted access, sanitization and identifier minimization across all
copies under [RET-09](launch-remediation.md#ret-09). No risk accepted.

## RET-R9

**Verify before relay selection · Q72 · 2026-12-31.** Retries, bounce
diagnostics and provider archives could retain addresses or actionable
links past their deadlines. Disabling tracking does not establish expiry.
Require [RET-10](launch-remediation.md#ret-10) evidence for the 14-day
limit and earlier signup and link deadlines. No risk accepted.

## RET-R10

**Verify before launch · Q73 · 2026-12-31.** Moving a resolved message
to Trash can leave retrievable copies. Age-only cleanup can destroy
active enquiries or required evidence. Verify classification, final
removal within 14 days of resolution and fallback for missed automation
under [RET-11](launch-remediation.md#ret-11). No risk accepted.

## RET-R11

**Fix before launch · Q74 · 2026-12-31.** Monthly backups still outlive
the approved 30 daily copies. Older copies
can retain private records after live deletion. A verified restore
timestamp can precede a pruning failure. Require age and version evidence
plus restored-data checks under [RET-12](launch-remediation.md#ret-12).
No change to the recovery objectives and no risk accepted.

## RET-R12

**Resolve before real processing · Q75 · 2026-12-31.** A recovery receipt
does not document all required destruction evidence. Missing records
or indiscriminate preservation can each breach applicable duties. Verify
scope, signing, restricted storage and expiry. Prove only the owner can
approve a discretionary exception, every action is logged and a missed
30-day review ends it under [RET-13](launch-remediation.md#ret-13).
No risk accepted.

## TERMS-R1

**Open launch dependency · Q61 · 2026-12-31 · PRIV-2.** An overwritten
version or missing locale could lead to enforcement of a different appeal
window or licence from the text accepted. Require [TERMS-01](launch-remediation.md#terms-01)
before relying on the record. Test a disputed earlier acceptance and restrict
access to historical evidence. No risk accepted.

## LIC-R1

**Open · Q59 · 2026-12-31.** An author may believe a proposal is private
until acceptance. Early disclosure can expose secrets or jeopardize patent
rights, even if a steward later rejects the text. Require [LIC-03](launch-remediation.md#lic-03)
before publication. Verify all write paths without breaking supported v1
clients. Confirmation cannot guarantee patentability or undo disclosure.
No risk accepted.

## DRAFT-R1

**Investigate before launch · 2026-12-31.** Two contributors sharing a
browser profile may see one another's unsent ideas. Exposure could reveal
confidential work or enable an accidental publication. Static inspection
found a common storage key. Frequency and actual cross-account behaviour
remain unverified. Codex to reproduce with [DRAFT-01](launch-remediation.md#draft-01)
and correct confirmed leakage before launch. No risk accepted.

## ERASE-R1

**Open launch blocker · Q44 · 2026-12-30.** The current manual tool does not
verify project owner approval. An operator with sufficient credentials could
erase the wrong account. The personal security history removed by erasure cannot
serve as the approval audit. Require [ERASE-01](launch-remediation.md#erase-01)
and verify the [runbook](../../developer/runbooks/legal-removal.md). The owner
alone approves new manual erasures. Review missed-deadline handling during
absence under LEG-01. Preserve self-service and verified recovery replay.
No risk accepted.

## I18N-R1

**Open · Q47 · 2026-12-30 · Decisions 2 and 3.** All twelve languages are
planned for launch. An inaccurate beta translation could mislead readers about
account recovery, moderation or appeal rights. Preserve beta labels, verify
critical journeys and obtain native approval before promotion under
[I18N-01](launch-remediation.md#i18n-01). Q48 permits progressive native review
starting with English and Russian. Independent checks of critical workflows
remain due before launch. The English-only policy bodies require separate
review. Q49 selects English for product copy and transactional emails only.

**Finding · 2026-12-31.** Three API translations and one web string describe
an invalid link as valid. Verify the [I18N-01](launch-remediation.md#i18n-01)
corrections before launch. The observed error is in copy. No successful
verification by an invalid link has been observed.

**Mandatory blocker · Q50–52 · 2026-12-30.** Publishing a filename-matched draft
or an obsolete translation could misstate a user's rights. Require Codex
review and owner approval of [all 48 current versions](launch-legal-review.md#policy-approval-tracker)
and [I18N-02](launch-remediation.md#i18n-02) delivery evidence before public
launch. Fallback cannot clear the blocker. Optional external review has no
committed cost or date.
No risk accepted.

## MAIL-R1

**Q82 · 2026-12-31.** A reply could copy an active link into correspondence.
Require a fresh, empty support message and a separate send-only identity.
Forwarding remains possible. Verify handling of accidental disclosure
without reproducing the link in tickets, logs or replies under
[MAIL-01](launch-remediation.md#mail-01). No live mailbox verified.

**Open · 2026-12-30 · decision 16.** A time-sensitive notice may go unanswered
while the sole mailbox operator is unavailable. The owner will choose an emergency
correspondence backup before launch under Q24. Q43 limits action to logged
acknowledgement, requests for temporary protection and professional escalation
under reviewed procedures. A request requiring disclosure, deletion or a binding
decision can still go unanswered during an absence. Identify an authorized
responder and verify the [procedure](launch-legal-review.md#emergency-correspondence).
No appointment, access or operational coverage is implied.

The owner must confirm responsibilities, escalation and the authorized responder
for each urgent category. Check deadlines in the [notice review](launch-legal-review.md#public-operator-information)
and complete the [absence drill](launch-remediation.md#mail-01). Keep coverage open
until proved. This role does not fill technical on-call or independent appeal duties.
No risk accepted.

## OPS-R1

**Open · 2026-12-30 · decision 12.** The owner is primary administrator and sole
production recovery cutover authority. An outage during an absence may exceed four
hours even if the data is restored sooner. The Q24 emergency contact has no authority
to restore service. Codex cannot provide unattended human coverage.

Q26 confirms a planned technical backup with temporary, restricted, audited access.
Q32 places the owner first on critical alerts 24/7. The backup is contacted only
after 30 minutes without owner acknowledgement. Measure the remaining recovery
time after detection and escalation. Neither automated recovery nor acknowledgement
authorizes production database cutover. Q28 permits an
exceptional overnight call only when owner approval is necessary to meet the
four-hour objective. Owner reachability and response time remain unproved.
Verify the [overnight escalation path](launch-remediation.md#obs-02) with both a
timely response and a missed contact.
The owner must name the person and approve a defined scope. Verify access expiry,
audit integrity and the independent alert route in [OPS-01](launch-remediation.md#ops-01).
Test an owner absence in [REC-01](launch-remediation.md#rec-01), including time to
obtain authorization. If the owner remains unreachable, keep recovery isolated
and record any missed objective. An alert acknowledgement cannot authorize cutover.
If the deadline cannot be met, report the gap for a separate owner decision. Preserve
the [recovery gate](../../../deploy/recovery/README.md#recovery-gate). No risk accepted.

## OPS-R2

**Open · 2026-12-30 · decision 12.** Urgent push and email may both miss a responder
when the phone loses data access. Both candidate VPSs also share Beget. A provider
outage could obscure the original incident. Q29 selects the channels. No delivery
rate, VPS capacity or provider independence has been verified.

**Q79 · 2026-12-31.** The [chosen pilot](launch-infrastructure.md#notification-placement)
keeps the existing projects online. An independent receiver removes
the application and push hosts from the email and escalation path.
That receiver can itself fail. Test missed heartbeats, independent
owner contact, durable pending deadlines and recovery without duplicate
escalation. Price any required redundancy before claiming affordability.

The [Q30 comparison](launch-infrastructure.md#iphone-alert-channel) identifies shared
Apple push and device dependencies. Telegram on the same iPhone cannot cover every
ntfy failure. Verify independent email access from a second device and real delivery
on the administrator's networks before counting either channel as reliable.

The primary and backup administrators must prove [OBS-02](launch-remediation.md#obs-02)
on their actual networks, including loss of ntfy and loss of mobile data. Keep
independent probes, route email outside the push host and test escalation when
the owner does not acknowledge. Under Q32 even a failed delivery cannot page the
backup before 30 minutes. A missing alternate could leave the alert unattended
even when the timer works.
Verify the [deadline and alternate](launch-remediation.md#obs-03) before closing
this risk. Preserve the Q28 overnight call limit.
No risk accepted.

## MOD-R1

**Mandatory staffing gap · 2026-12-30 · decisions 10 and 17.** Q33 assigns the
owner to initial review. An absence, language gap or conflict can leave a report
unreviewed or an appeal without an eligible decision maker. The [permission policy](../../../packages/domain/src/rules/permissions.ts)
protects independent review. Shadow assessments do not substitute for a reviewer.

Q34 commits to identifying one independent moderator. If the owner appeals a
decision about their own content, neither the owner nor the original reviewer may
decide it. A reserve may also be conflicted. The existing moderator role exposes
private evidence beyond the assigned appeal. Q45 requires narrower access.

Q35 designates the planned independent moderator as substitute for first review.
An appeal during the owner's absence can still leave no eligible reviewer. Confirm
reserve availability and test the handover. Q36 requires immediate alerts and
30-minute escalation. The existing overdue alarm fires only after four hours.
The [queue](../../../apps/api/src/modules/moderation/cases.ts) can also filter
cases by the moderator's saved languages. Confirm [critical intake coverage](launch-remediation.md#mod-02)
for every language, including unknown languages, independently of queue filters.

**Q37 · 2026-12-30.** The owner reads Russian and English. Other coverage
remains unverified. A mistranslated denial or quotation can invert the meaning
of a threat, and a page translator can expose private reports. Keep originals
available to eligible reviewers. Require [offline checks](launch-remediation.md#mod-03)
before reliance. The cost of additional human coverage is open.

**Q38 · 2026-12-30.** Proficient review of originals is required for ambiguous
or high-impact decisions and appeals. A single proficient reviewer may be
ineligible on appeal. The requested temporary restriction could suppress
legitimate speech indefinitely in less staffed languages or enable abuse via
reports. [MOD-04](launch-remediation.md#mod-04) tracks the controls.
Recruitment must remain voluntary and separate from the author's case.

**Q39 · 2026-12-30.** Human referral now requires temporary non-public review
in the launch plan. A referral cannot recall copies already seen.
The [screening assessment](launch-remediation.md#mod-05) found both missed
violations and false alarms in historical tests. Neither keywords nor models
have approval to suppress content. Pre-referral exposure remains unresolved.

**Q40 · 2026-12-30.** The 48-hour maximum for proficient review cannot extend
the four-hour critical response target. Delayed expiry can unfairly restrict
authors. An unconditional restore can expose independently hidden material.
A missed deadline provides no evidence about the content.

**Q41 · 2026-12-30.** Only the temporary restriction expires automatically.
Keep the review open, notify the author and escalate. Without a separate
protective decision, unreviewed content can become public again. Retain the
critical response route and verify [deadline and concurrency tests](launch-remediation.md#mod-04)
before rollout, including late delivery and overlapping safety restrictions.

**Q42 · 2026-12-30.** Four hours for critical, 48 hours for standard and seven
days for low-priority cases remain response targets. Completed decisions alone
can mask an overdue queue. Include open-case age and handover timing in
[MOD-01](launch-remediation.md#mod-01). Verify urgent notice coverage separately
under [MAIL-01](launch-remediation.md#mail-01).

**Q45 · 2026-12-30.** A volunteer could see reporter IDs, private notes or
unrelated case history through the current general moderator role. Restrict
evidence at the API boundary, limit temporary cover, log every access and
prove denial after revocation under [MOD-06](launch-remediation.md#mod-06).
Review free-text identification and reviewer locations before granting access.

**Q46 · 2026-12-30.** The specially trained independent moderator will
coordinate urgent child-safety reporting if the owner is unreachable. The
appointment, reviewed procedure, training and audited restricted access
remain unverified. If both handlers are conflicted or absent, the general
reserve has no automatic authority. Verify a qualified fallback and exercise
[MOD-07](launch-remediation.md#mod-07) before launch.

The owner must confirm appointments, conflict handling and absence coverage.
Verify the [staffing drill](launch-remediation.md#mod-01) before launch. Keep private
reports restricted to authorized staff and retain the named decision policy.
No risk accepted.
