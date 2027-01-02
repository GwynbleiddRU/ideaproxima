# Launch readiness · Step 41 · 2026-12-27

**2027-01-02 · Step 41A planning complete · Step 41 in progress · Not ready.**
The [owner register](launch-owner-decisions.md) records Q01–82. The
[local patch](10-deployment-and-operations.md#dep-01) cleared all eight
dependency advisories. [Q76 automation](10-deployment-and-operations.md#dep-01-item-3)
was exercised privately. [Firefox navigation](13-public-web.md#web-02)
and [revision telemetry](13-public-web.md#web-03) passed locally,
as did [early request accounting](03-rate-limiting.md#sec-l1) and
[assessment queue alerts](10-deployment-and-operations.md#obs-04).
The [guide audit](#12-documentation) and [verified contribution checks](04-accounts-and-trust.md#reg-01)
passed locally. UI review and staging proof remain open. Continue
with [REG-02](launch-remediation.md#reg-02) under the [remediation
sequence](launch-remediation.md#execution-order). Use the historical
candidate review below as the evidence inventory. The [cost ledger](launch-infrastructure.md#cost-ledger)
rules out the compared public combinations at current limits. Require
new evidence for changes and all missing provider tests. No risk
acceptance, approved hosting, policy approval (0/48) or launch date.

**Q82 · 2026-12-31.** The outbound identity is `no-reply@ideaproxima.org`.
Direct users to compose a fresh message to `support@ideaproxima.org`.
[MAIL-01](launch-remediation.md#mail-01) remains open for all eight message
types, delivery, credential separation and reply handling.

**Q81 · 2026-12-31.** Keep original frontend source private. Require
[WEB-01](launch-remediation.md#web-01) for both release directions and
local debugging. The corrected local builds passed. The two previous
public images and the public checkout still expose source. Resolve
[WEB-R1](launch-risks.md#web-r1) separately from the software licence.

**Q80 · 2026-12-31.** Only versioned static assets may enter the public
CDN cache at launch. Require [EDGE-01](launch-remediation.md#edge-01)
including a separate isolated purge rehearsal and regional measurements.
The [source map check](launch-infrastructure.md#frontend-source-distribution)
is local build evidence. Neither provider verification nor launch approval
has been obtained.

**Q79 · 2026-12-31.** Keep both existing projects running. Limit Beget
reuse to isolated monitoring and notifications. The [conditional budget](launch-infrastructure.md#conditional-budget)
allows up to USD 60 for a material infrastructure benefit. Affordability
and human receipt during outages remain unproved. GD-08 stays open.

**Q78 · 2026-12-31.** Managed service references below describe the
December 27 candidate. Self-managed PostgreSQL 17 now also qualifies for
evaluation with automated maintenance and the same recovery, security
and spending gates. [DB-01](launch-remediation.md#db-01) remains open.
No live recovery evidence or change in verdict.

**Step 41A update · 2026-12-31.** Q75 confirms limited owner-only
[evidence preservation](launch-legal-review.md#dispute-evidence). Audit and
expiry tests remain open. The [dependency review](launch-risks.md#dependency-deadlines)
records Q76's approved deadlines and mandatory pre-launch fixes for Hono,
minimatch and fflate. All three are still open. The [ASVS work list](launch-remediation.md#asvs-remediation)
covers all 19 unresolved rows. The historical results below are unchanged.

**Q77 · 2026-12-31.** The owner permits background aggregate updates after
[PERF-W1](launch-remediation.md#perf-w1) proves freshness and immediate
durable writes, personal choices, moderation and visibility. PERF-1 and
GD-03/04 remain open. No deployment configuration changed.

**Decision 8 update · 2026-12-30.** Q55 selects CC BY 4.0 for contributors’
original public writing. [LIC-01](launch-remediation.md#lic-01) tracks the
remaining implementation and evidence. PRIV-2 stays open. The audit rows
below describe the December 27 candidate.

**Step 41A update · 2026-12-30.** Q47–48 confirm all twelve interface languages
at launch. All remain beta. No full catalogue requires native sign-off before
launch. Prioritize English and Russian for review. [I18N-01](launch-remediation.md#i18n-01)
records structural coverage. Independent critical workflow verification remains
open. Q49 keeps English as the interface fallback.

**Mandatory launch blocker · Q50–51 · 2026-12-30.** [I18N-02](launch-remediation.md#i18n-02)
requires all four policy documents in all twelve languages approved before
public launch. [0/48 current versions have documented approval](launch-legal-review.md#policy-approval-tracker).
Under Q52 verify Codex review, owner approval and candidate delivery for
each version under the [launch checklist](14-launch-readiness.md#7-languages).
Independent human legal and translation review is optional after launch.
The [initial website review](launch-legal-review.md#initial-website-review)
found unresolved operator, access, consent and retention issues.
Fallback cannot clear an incomplete entry. Step 41 remains **In progress**.

**Step 41A update · 2026-12-29.** The owner selected verified-first account creation and
anonymous public reading. [SEC-2 requires a fix](launch-risks.md#sec-2). The [remediation
register](launch-remediation.md) tracks the new launch requirements. For GD-05,
[Q15](launch-owner-decisions.md) sets 99.5% monthly public read availability initially and
99.9% longer term. Recovery objectives and failover evidence remain required. The measurements and
decisions below describe the December 27 candidate. No gate was retested or waived here.

**Not ready.** Step 41 remains open. The local candidate has no hosted run or verified published digest. CI on the preceding remote revision failed fetching the recovery client. Fresh pulls of both recovery pins failed here. Both database suites and small manual restores passed, but Firefox timed out again. Growth budgets, representative recovery, weekly drills, human paging, security, privacy and owner decisions remain open. No dated launch-risk acceptance was found. The owner decides whether and when to launch.

**Candidate.** On 2026-12-27 (UTC+05), local `main` was `d35a7428d815dfc9003e83280097eb1b3e98841e`. `git ls-remote origin refs/heads/main` returned its parent `6a3d889170fcfaba5d24f08cb62c90832dc5daf5`. Only this report, plan 14 and the sequence changed since the Step 40 freeze (`git diff --name-only 9ebc048 d35a742`). The image embeds the revision. Hosted results below apply to the parent only. A clean local clone excluded the existing plan 08 spacing edit and untracked skills. Node 24.16.0, npm 11.19.0, `npm ci --ignore-scripts --prefer-offline --no-audit`.

- **Published digest unavailable.** GitHub Actions returned no `push` run for `d35a742`. [Run 33](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52041749282) on `6a3d889` skipped publication and has no artifacts. `docker pull ghcr.io/gwynbleiddru/ideaproxima:<full SHA>` returned `denied` for each revision. Neither tag yielded a digest for independent smoke or edge verification.
- **Local image only.** `docker build --build-arg APP_COMMIT=<full SHA> -t ipx-smoke-41-d35a742:rc .` produced `sha256:be8db98b7f2d20bcf1db5867ff3bde9aeee6f846fac570569f1ef3b9db3c43d6`. The OCI revision label and container `printenv APP_COMMIT` matched. The release layer incorporating previous assets was `sha256:41657c11f72d6b385c9b1e30e36d65791e2683f14af7c7372f3a734942c44de7`.
- **Effective reference modes.** [Production Compose](../../../deploy/compose.production.yml) and [config](../../../apps/api/src/config.ts) select worker jobs, synchronous metrics, PostgreSQL limits, registration proof of work, immediate sign-in, secure cookies, staff MFA and `shadow` with `judge_all`. No enforcement grants. The rehearsal used random test keys, HTTP loopback, SMTP at an invalid host, no real OAuth, terms version, CDN or error reporter, and inference stubs. The browser audit uses its own [fixture overrides](../../../audit/server.ts). No live settings were inspected.

## 1. Audit dispositions

**45 pass, 10 fail, one waiting, two scheduled after launch.** Ledger partitioning is also deferred. Its monitoring requirement fails now.

Each [finding](api-audit.md) appears once. Steps identify the work or the outstanding owner. A pass covers the named control only. Section 8 tests capacity separately. Test stems below resolve to `apps/api/test/<stem>.test.ts` unless qualified. Both full database runs in section 13 include these tests. Historical measurements are labelled by step.

| Finding                    | Steps            | Proof or gap                                                                                                                                                                                                                                                                                                                                        | Status                 |
| -------------------------- | ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| SEC-1 · proxy trust        | 1                | `client-address` selects right-hand hops, rejects ambiguous edge values and falls back on short chains. Provider ingress remains in section 3.                                                                                                                                                                                                      | pass                   |
| SEC-2 · enumeration        | 1, 13            | `request-guards` and probe A close the login gap. Repeating registration with the same email and a fresh handle returned 409 `email_taken`. Decision 7 keeps immediate login. Obtain explicit disposition of this residual disclosure (04 A).                                                                                                       | fail                   |
| SEC-3 · hashing pressure   | 1, 11            | `request-guards` admitted one active and one waiting hash, then 503 and recovery. `rate-limit-http` checks network and mailbox debt. The concurrency cap is per process.                                                                                                                                                                            | pass                   |
| SEC-4 · early session work | 1, 11            | `request-guards` checks zero resolver calls on exhausted L1 and malformed bearer or cookie.                                                                                                                                                                                                                                                         | pass                   |
| SEC-5 · public reads       | 1, 11            | `request-guards` covers the index. `rate-limit-http` shares search limits and charges deep graphs three units. See the separate early rejection gap in section 3.                                                                                                                                                                                   | pass                   |
| SEC-6 · IPv6 keys          | 1                | `client-address` groups equivalent spellings and hosts within /64, tests /57 and mapped IPv4.                                                                                                                                                                                                                                                       | pass                   |
| SEC-7 · shared budgets     | 10–11            | `rate-limits` admits 10 of 50 concurrent consumes on one key. `rate-limit-http` tests cross-instance spending, trust and failure modes.                                                                                                                                                                                                             | pass                   |
| SEC-8 · registration       | 12–14            | `registration-challenge` tests adaptive cost and single consumption across instances. `accounts` and `account-security` cover trust and verification.                                                                                                                                                                                               | pass                   |
| SEC-9 · login debt         | 11               | `rate-limit-http` checks mailbox throttling across networks, session continuity and reset after success.                                                                                                                                                                                                                                            | pass                   |
| SEC-10 · offsets           | 1, 29            | `ideas` rejects legacy offsets, changed filters and expired generations.                                                                                                                                                                                                                                                                            | pass                   |
| SEC-11 · errors            | 2–3              | `observability` checks HTTP exception codes, correlated 500 and redaction. `error-reporter` covers external envelopes.                                                                                                                                                                                                                              | pass                   |
| SEC-12 · staff MFA         | 27               | `account-leaving` checks staff-only permissions and 12-hour expiry, recovery replay and token rotation.                                                                                                                                                                                                                                             | pass                   |
| SEC-13 · scoped clients    | 43               | 12 C owns key scopes and revocation. Until then use individually revocable full sessions only with trusted clients. Preserve the frozen 429 policy enum.                                                                                                                                                                                            | scheduled after launch |
| MOD-1 · ledger             | 1, 16            | Probe B, `governance` and `visibility-upgrade` cover hidden subjects and legacy history.                                                                                                                                                                                                                                                            | pass                   |
| MOD-2 · surface coverage   | 16, 22           | `visibility` compares the registry to deployed columns and tests hiding, restoration, sibling fields and rollback.                                                                                                                                                                                                                                  | pass                   |
| MOD-3 · evidence           | 1                | `knowledge` checks hidden summary, limitations, locator and withdrawal text.                                                                                                                                                                                                                                                                        | pass                   |
| MOD-4 · review             | 19–21, 32        | `moderation-cases`, `moderation-workflow` and `policies.spec.ts` cover private intake, decisions, notices, independent appeal and published policy.                                                                                                                                                                                                 | pass                   |
| MOD-5 · bulk actions       | 20               | `moderation-workflow` retries cleanup pages and reverses only its own changes.                                                                                                                                                                                                                                                                      | pass                   |
| MOD-6 · screening          | 22–25            | `visibility` queues registered fields. `assessment` tests private signals and outage recovery. Section 6 limits launch to observation.                                                                                                                                                                                                              | pass                   |
| MOD-7 · decision history   | 19–20            | `moderation-cases` tests attributed decisions, report linkage and transactional rollback. `moderation-workflow` covers statistics.                                                                                                                                                                                                                  | pass                   |
| MOD-8 · deactivation       | 20               | `moderation-workflow` checks redactions through reactivation. `search` tests removal from directory results.                                                                                                                                                                                                                                        | pass                   |
| I18N-1 · search            | 17               | Probe D and `search` recover ideas and claims in all twelve locales.                                                                                                                                                                                                                                                                                | pass                   |
| I18N-2 · slugs             | 15               | Probe C and `content-languages` cover Unicode, encoded and decomposed paths.                                                                                                                                                                                                                                                                        | pass                   |
| I18N-3 · recorded language | 15, 18           | `content-languages` verifies declaration, detection, inheritance and accepted revisions.                                                                                                                                                                                                                                                            | pass                   |
| I18N-4 · strings           | 6–9, 38          | `localization`, `i18n:check` and locale journeys verify catalogue delivery with English fallback. Approval is separate.                                                                                                                                                                                                                             | pass                   |
| I18N-5 · client errors     | 6                | `localization` checks stable reasons and coded validation in concurrent locales.                                                                                                                                                                                                                                                                    | pass                   |
| I18N-6 · lengths           | 18               | `content-languages` and the publication journey check weighted minima and preserved maxima.                                                                                                                                                                                                                                                         | pass                   |
| I18N-7 · layout            | 7–9, 38          | `localization.spec.ts` checks direction, overflow and navigation in Arabic and Japanese. Section 7 records the additional axe sample.                                                                                                                                                                                                               | pass                   |
| I18N-8 · database locale   | 17–18            | `probes` rejects an unsuitable libc database, `search` exercises multilingual documents on ICU.                                                                                                                                                                                                                                                     | pass                   |
| PERF-1 · signal contention | 5, 39            | `maintenance` proves coalescing and rollback in async mode. Sync remains effective. GD-03/04 miss under contention (02 B, 09 B–C).                                                                                                                                                                                                                  | fail                   |
| PERF-2 · lenses            | 29               | `ideas` traverses a stable generation under change. Step 29 measured position 10,000 at 7.19 ms against 144.06 ms on replay.                                                                                                                                                                                                                        | pass                   |
| PERF-3 · bounds            | 29, 40           | `knowledge` pages past a removed anchor, `signals` checks profile pages, `graph` truncates a 501-neighbour fixture. Step 40 inventories eleven lists and the cached topic exception.                                                                                                                                                                | pass                   |
| PERF-4 · indexed search    | 17, 39           | `search` proves indexing, rebuild and per-kind cursors. The growth search still misses 300 ms (GD-02, 06 B and 09 B).                                                                                                                                                                                                                               | fail                   |
| PERF-5 · topics            | 29               | `catalog` checks updated counts and detail. Step 29 warm topics fell from three statements to one.                                                                                                                                                                                                                                                  | pass                   |
| PERF-6 · profile           | 29               | `governance` checks contributions. Step 29 warm profile went from 12 to 11 statements and 19.32 to 6.93 ms with cached counts.                                                                                                                                                                                                                      | pass                   |
| PERF-7 · sessions          | 5, 30            | `maintenance` purges expired and revoked sessions. `session-cache` tests invalidation, expiry and failed listener fallback.                                                                                                                                                                                                                         | pass                   |
| PERF-8 · shared reads      | 29–30            | `contract` tests validators, compression and cache scope. `ideas` isolates private viewer state.                                                                                                                                                                                                                                                    | pass                   |
| PERF-9 · database bounds   | 3                | `database-guard-rails` tests driver deadlines and bounded retries on PostgreSQL.                                                                                                                                                                                                                                                                    | pass                   |
| PERF-10 · ledger size      | 28, T2           | **Monitoring fails now** (09 A, 10 B). `load/inventory.sql` counts rows, Step 39 measured 20 million. No recurring ledger index-size versus memory check in the alert rules or dashboards. Use manual row and index sizing until monitored. Partitioning is scheduled after launch under 09 D at about 50 million rows or indexes exceeding memory. | fail                   |
| PERF-11 · ancestry         | 29               | `knowledge` exercises rebuttals. Step 29 measured six levels in one statement versus six. `ideasForArgument` remains recursive.                                                                                                                                                                                                                     | pass                   |
| OPS-1 · observation        | 2–3              | `observability` tests private metrics, route labels, request IDs and clean errors. `error-reporter` tests delivery.                                                                                                                                                                                                                                 | pass                   |
| OPS-2 · probes             | 3                | `probes` distinguishes live, ready and health under missing migrations and database failure.                                                                                                                                                                                                                                                        | pass                   |
| OPS-3 · drain              | 3                | `shutdown` checks in-flight completion, disconnected clients and deadline closure.                                                                                                                                                                                                                                                                  | pass                   |
| OPS-4 · configuration      | 2–3              | `config` rejects invalid settings, insecure cookies and production PGlite without explicit overrides.                                                                                                                                                                                                                                               | pass                   |
| OPS-5 · async work         | 4–5              | `jobs` tests lease fencing, retry and atomic schedule slots. Local Compose worker schedules passed.                                                                                                                                                                                                                                                 | pass                   |
| OPS-6 · delivery           | 33, 36           | No hosted run for the candidate. Run 33 on its parent passed source scanning and rollback but failed before the image scan, SBOM and publication (10 A/C/D, section 13).                                                                                                                                                                            | fail                   |
| OPS-7 · recovery           | 35, 39           | Small local fixtures only. GD-07 and three successive weekly runs outstanding (10 C/F).                                                                                                                                                                                                                                                             | waiting                |
| OPS-8 · multiple instances | 30, 39           | `rate-limit-http` tests two apps, but Step 39 used one API and lost traffic. No redundant origin failover proof (GD-05, 10 A/F).                                                                                                                                                                                                                    | fail                   |
| API-1 · freeze             | 40               | `compatibility`, `contract` and `deprecation` plus matching hashes in section 10.                                                                                                                                                                                                                                                                   | pass                   |
| API-2 · retried POSTs      | 42               | 12 B owns idempotency and key retention. Until then reconcile an uncertain result before resubmitting an event.                                                                                                                                                                                                                                     | scheduled after launch |
| PRIV-1 · personal data     | 27, 35           | `account-leaving` tests ZIP ownership, deletion, preserved facts and journal replay. See section 4.                                                                                                                                                                                                                                                 | pass                   |
| PRIV-2 · terms and rights  | 14, 32           | `account-security` binds acceptance to a version. No approved terms, configured version or contribution licence (04 B, 13 B, owner 8).                                                                                                                                                                                                              | fail                   |
| PRIV-3 · retention         | 5, 13–14, 27, 37 | Expiry tests pass. Private evidence policy and external expiry verification missing (10 E).                                                                                                                                                                                                                                                         | fail                   |
| WEB-1 · previews           | 31               | `pages`, `visibility` and the section 9 HTTP fetch cover metadata, status and sitemap visibility.                                                                                                                                                                                                                                                   | pass                   |
| WEB-2 · policies           | 32               | `policies.spec.ts` covers navigation. Seven owner markers remain (13 B, decisions 8 and 16).                                                                                                                                                                                                                                                        | fail                   |
| WEB-3 · telemetry          | 32               | `observability` and `apps/web/test/browser-telemetry.test.ts` check bounded anonymous reporting and stripped sensitive fields.                                                                                                                                                                                                                      | pass                   |
| WEB-4 · engines            | 32, 38           | See sections 9 and 13 for browser timeouts and the difference between the default and release builds (13 B).                                                                                                                                                                                                                                        | fail                   |
| WEB-5 · old tabs           | 33               | Local rehearsal loaded both asset generations across rollback. Repeated missing chunks produced one reload. Run 33 also passed the upgrade and rollback rehearsal.                                                                                                                                                                                  | pass                   |

### Repeated measurements · pass for the four original probes

Use [createHarness](../../../apps/api/test/harness.ts) on fresh in-memory PGlite with default test settings. These are HTTP calls through the app in process.

- **A.** Register one account. Alternate the order of known and unknown emails with the same wrong password at `POST /v1/auth/login`. Discard one warm-up per address. All 16 measured calls returned 401. Median of eight each was **109.21 ms unknown and 101.83 ms known** (ranges 99.75–131.55 and 89.02–183.97) versus 0.6 and 53 ms in the audit. Concurrent local workloads affect absolute times. This sample cannot establish constant time.
- **B.** Add a premise with a unique statement, then hide the claim as moderator. Direct read changed from 200 to 404. Count the literal in anonymous `/v1/activity`, the idea timeline and the author's activity JSON. Each changed from two occurrences to zero with HTTP 200. The audit exposed it after hiding.
- **C.** For declared ru, zh-Hans and ar titles the slugs were `водородные-двигатели-для-дальних-полётов`, `利用纳米机器人清除血液中的污染物` and `الطاقة-في-القرى-البعيدة` respectively. Use the first two [search fixtures](../../../apps/api/test/search.test.ts) for those languages and `الطاقة في القرى البعيدة` for Arabic. The audit returned `idea`, `idea-2` and `idea-3`.
- **D.** Query `/v1/search?q=` with `двигатель` and `纳米机器人` separately. Each returned 200 and exactly one idea with the expected ID, versus two misses in the audit.

## 2. Sequence and deferred work

**Pass for prerequisites.** `git blame -s -L 173,212 d35a742 -- docs/agents/production/README.md` gives 40 dated Done rows. Compared in order with `git log --oneline` and the implementation notes across plans 00–13. Plan 11 has no implementation yet. Completion commits in row order follow.

| Steps | Local main history                                                                |
| ----- | --------------------------------------------------------------------------------- |
| 1–10  | `13e916b 0b237de 57d4f66 e6f463b e29459e 1edb929 3cbaf61 8c43e38 6fe92ac 421df7c` |
| 11–20 | `09a8675 4d7b442 76bb0bb 24eb589 71e1e66 2ea8a27 f035f22 e985976 d9db853 5332101` |
| 21–30 | `127e801 9571371 70b971d 25e3646 cf5cfd0 8401347 dc23290 01a4048 d06de95 8f87791` |
| 31–40 | `6911ce2 00be918 1685c05 2c248fd 5588a67 bcd3a81 bbf48be d2fbc17 128ba86 9ebc048` |

**Scheduled after launch.** A recorded owner launch date gates 42–47. In addition to the matrix, 43 covers the typed client, 44 licensed exports, 45–46 semantic search and suggestions, and 47 independent real-traffic review. Keep present quotas pending traffic. T1 (03 D) requires sustained limiter traffic above about 300 statements/s, top-statement evidence or multiple regions. T2 (09 D) also covers a pooler beyond about eight processes or connection pressure, and a replica above 60% peak primary CPU after caching. Neither trigger is established here.

**Waiting.** Phone proof-of-work timings (03 C), the Step 18 Russian 418 px header at 375 px (05 C2/06 C), target-region reachability, sustained inference sizing and representative recovery need measurements. ORCID needs verified S256 support. The following sections carry the unresolved provider, language, security and policy work. No step after 41 was executed.

## 3. Security

**2027-01-02 · SEC-L1 local retest.** The [one-unit fixture](03-rate-limiting.md#sec-l1)
now returns 413, 429, 429 with and without Content-Length. Preflight also
spends one unit before CORS can finish. All 111 endpoint declarations
remain intact. Verify deployed ingress and repeat against the exact
candidate when authorized. The December findings below remain historical.

**Fail · 10 D with 00, 03 B and 04 A–D.** The [OWASP ASVS 5.0.0 English CSV](https://raw.githubusercontent.com/OWASP/ASVS/v5.0.0/5.0/docs_en/OWASP_Application_Security_Verification_Standard_5.0.0_en.csv) has 70 rows with `L=1`. Each is mapped below. Rows apply unless explicitly marked outside scope. A failure includes insufficient proof. This is a candidate review, with no certification claim.

- **Pass for local dependency severity and source scanning.** `npm audit --audit-level=high` and the pinned Trivy `fs --scanners secret --exit-code 1` from [CI](../../../.github/workflows/ci.yml) on `git archive d35a742` exited 0. The [hosted security job](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52041749282/job/160911840138) on `6a3d889` passed. Hosted scanning is pending for `d35a742`. Zero high or critical. Two low advisories affect [Hono](https://github.com/advisories/GHSA-fchq-xxfc-3c5m) and [minimatch](https://github.com/advisories/GHSA-3924-r96c-gp9w). One moderate advisory affects [fflate](https://github.com/advisories/GHSA-px8p-9vwx-vf98). The API uses `zip` in `identity/exports.ts`. Only `account-leaving.test.ts` calls `unzipSync`. No Lambda adapter import found in the app. The reported minimatch path is under typescript-eslint. These exposure checks leave the advisories open.
- **Fail for hosted image evidence · 10 D.** Run 33 skipped the image scan and SBOM. Locally repeated the [scan commands](../../../deploy/scan-image.sh) on the saved RC with pinned Trivy 0.69.3. Secret and HIGH/CRITICAL scans each exited 0. The local CycloneDX file had 136 components, SHA-256 `efb0a48c66e40214a190570a2152fad6aa4513365eab9d743f5640df56bb6124`. Require successful CI and an SBOM attached to the published digest.
- **Pass locally, waiting on published HTTPS** (10 A/D). During the [rehearsal](../../../deploy/rehearse.mjs), fetch the seeded idea through Caddy. CSP had `default-src 'self'`, a pinned script hash, `object-src 'none'` and `frame-ancestors 'none'`. Referrer policy was `no-referrer` and content sniffing disabled (`nosniff`). Demo login returned 200 with `ip_session`, Secure, HttpOnly, SameSite=Lax and path /. A GET with origin `https://another.invalid` returned no allow-origin header. Only Caddy had a host binding, public `/metrics` was 404, both internal metrics listeners and private inference stubs responded. HTTP showed origin HSTS max-age 15552000. Verify the one-year [Caddy HTTPS rule](../../../deploy/Caddyfile), actual certificates, real model isolation and the selected provider from outside.
- **Pass for declared limits, fail for every request reaching L1** (00 H2, 03 B). `contract` and an `ENDPOINTS` enumeration found 111/111 limits arrays. [app.ts](../../../apps/api/src/app.ts) places CORS and body size before L1. On a fresh harness set limits on, `MAX_BODY_BYTES=2000` and `net.requests` to one per minute. A 5,000-character password POST returned 413, then two GETs of `/v1` returned 200 and 429 `net.requests`. Early rejection spent no unit. Normal routes run L1 before session lookup.
- **Pass for rendering and identity controls.** `pages` round-trips hostile JSON and escapes metadata. `account-mail` checks every mail template. `federation` rejects wrong state, S256 challenge, nonce, cookie and external return paths using simulated providers. `account-leaving` tests fresh staff authority and the 12-hour boundary. Production defaults require MFA. The browser audit explicitly relaxes this setting.
- **Pass for the recorded game-day samples.** [Step 39](game-day.md#candidate-and-isolation) scanned 776 growth and 3,848 failure-project lines, zero matches for emails, bearer/session tokens (including fixture hex), addresses or workload terms. The two original container sets and raw samples were unavailable for an independent rescan. `observability` repeated the IPv4, IPv6 and redaction fixtures on this revision. Preserve a new private sample and scan counts at the next rehearsal.

### Level 1 evidence by requirement

Of 70 requirements, 39 pass, 15 lack a control or sufficient proof, four await edge verification and 12 are outside this application's scope. The 15 failures include evidence gaps and do not imply 15 confirmed vulnerabilities.

| ASVS ID       | Status        | Review basis and unresolved work                                                                                                                                                |
| ------------- | ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| v5.0.0-1.2.1  | pass          | `pages` hostile elements and attributes, `account-mail` template escaping.                                                                                                      |
| v5.0.0-1.2.2  | fail          | `apps/web/test/lib.test.ts` blocks unsafe Markdown links. Generic `z.url()` on evidence and initiative inputs leaves scheme coverage unproved (13 A/B).                         |
| v5.0.0-1.2.3  | pass          | `pages` hostile JSON round-trip and fixed script hash.                                                                                                                          |
| v5.0.0-1.2.4  | pass          | Drizzle binding in `ideas/queries.ts` and `shared/targets.ts`. Reviewed raw lists use domain constants. `search` exercises parsed phrases.                                      |
| v5.0.0-1.2.5  | pass          | No request-to-shell execution found in API sources. `deploy/release.mjs` invokes Docker with argument arrays.                                                                   |
| v5.0.0-1.3.1  | outside scope | No rich HTML input. Markdown is escaped and covered by the web library tests.                                                                                                   |
| v5.0.0-1.3.2  | pass          | No dynamic evaluation of user code found in API or web source. `pages` permits a fixed script.                                                                                  |
| v5.0.0-1.5.1  | outside scope | The API accepts JSON. Sitemaps emit XML without parsing client XML.                                                                                                             |
| v5.0.0-2.1.1  | pass          | Developer guide endpoint recipe, request schemas and generated OpenAPI define formats and ranges.                                                                               |
| v5.0.0-2.2.1  | pass          | `ideas` rejects unknown topics, `account-security` rejects stale consent versions.                                                                                              |
| v5.0.0-2.2.2  | pass          | Server-side `jsonBody` and contract validation, `localization` coded issue tests.                                                                                               |
| v5.0.0-2.3.1  | pass          | `lifecycle` requires transition proof, `account-mail` checks token purpose and replay.                                                                                          |
| v5.0.0-3.2.1  | pass          | `web` and rehearsal headers, JSON API and owner-bound attachment in `account-leaving`.                                                                                          |
| v5.0.0-3.2.2  | pass          | React text rendering, hostile prose fixtures in `pages` and web Markdown tests.                                                                                                 |
| v5.0.0-3.3.1  | fail          | Rehearsal showed Secure but no required name prefix on `ip_session`. Secure federation cookies do use `__Host-` (04 B/C).                                                       |
| v5.0.0-3.4.1  | waiting       | Step 36 TLS fixture and Caddy configure one year. Verify all published response classes over HTTPS (10 D).                                                                      |
| v5.0.0-3.4.2  | pass          | Default CORS off, origin array in `app.ts`, `deprecation` allowed-origin check and rehearsal foreign-origin result.                                                             |
| v5.0.0-3.5.1  | fail          | SameSite=Lax is the documented control. Bodyless logout lacks a separate origin or anti-forgery check (04 B).                                                                   |
| v5.0.0-3.5.2  | outside scope | No reliance on preflight as the sole CSRF control. See `architecture.md` and preceding gap.                                                                                     |
| v5.0.0-3.5.3  | fail          | Catalogue uses mutation methods, but GET of a ZIP consumes the archive and OAuth callbacks establish sessions. Verify all exceptions, including navigation protection (04 C/D). |
| v5.0.0-4.1.1  | fail          | `web`, `pages` and security.txt cover samples. Missing a MIME and charset check across API, asset, XML, ZIP and edge error responses (13 A, 10 D).                              |
| v5.0.0-4.4.1  | outside scope | No WebSocket service in the app or Caddy configuration.                                                                                                                         |
| v5.0.0-5.2.1  | outside scope | No file upload operation in the 111-route catalogue. JSON limits covered by `accounts`.                                                                                         |
| v5.0.0-5.2.2  | outside scope | No user archive or file ingestion.                                                                                                                                              |
| v5.0.0-5.3.1  | outside scope | No user files stored under the public asset root. Exports stay private in PostgreSQL.                                                                                           |
| v5.0.0-5.3.2  | pass          | `http/web.ts` serves a preloaded asset map. Export identifiers select database rows. `web` and `account-leaving` exercise both.                                                 |
| v5.0.0-6.1.1  | pass          | Plan 03 policies, mailbox lockout rationale and operations rate-limit tuning.                                                                                                   |
| v5.0.0-6.2.1  | pass          | Domain `LIMITS.password` and request schemas enforce 10–200.                                                                                                                    |
| v5.0.0-6.2.2  | pass          | `accounts` password change journey.                                                                                                                                             |
| v5.0.0-6.2.3  | pass          | `identity/service.ts` checks the current digest before replacing it. `accounts` checks wrong credentials.                                                                       |
| v5.0.0-6.2.4  | fail          | No demonstrated top-3,000 blocklist. Breach checking defaults off and permits outages in `account-mail` (04 A).                                                                 |
| v5.0.0-6.2.5  | pass          | `RegisterRequest` and change/reset schemas constrain length without character-class rules.                                                                                      |
| v5.0.0-6.2.6  | pass          | Password controls in `AuthPage.tsx` and account forms use password inputs.                                                                                                      |
| v5.0.0-6.2.7  | pass          | Form inspection found password autocomplete hints and no paste cancellation on password controls.                                                                               |
| v5.0.0-6.2.8  | fail          | `identity/crypto.ts` normalises to NFKC before derivation. Review exact-input compliance and legacy compatibility (04 A).                                                       |
| v5.0.0-6.3.1  | pass          | `rate-limit-http` and `registration-challenge` test network, email and adaptive controls.                                                                                       |
| v5.0.0-6.3.2  | pass          | Production release invokes base seed only. `--demo` was a separate deliberate rehearsal action.                                                                                 |
| v5.0.0-6.4.1  | pass          | `identity/tokens.ts`, keyed link generation in `mail/jobs.ts` and `account-mail` cover expiring, one-use links. No generated permanent password.                                |
| v5.0.0-6.4.2  | pass          | Identity catalogue and account forms have no hints or question-based recovery.                                                                                                  |
| v5.0.0-7.2.1  | pass          | `request-guards`, `governance` and `session-cache` exercise backend verification.                                                                                               |
| v5.0.0-7.2.2  | pass          | `createSession` issues per-login references. `account-security` distinguishes concurrent sessions.                                                                              |
| v5.0.0-7.2.3  | pass          | `newSessionToken` uses 32 random bytes, with SHA-256 digest storage.                                                                                                            |
| v5.0.0-7.2.4  | fail          | `verifyFactor` rotates the token. Full replacement on reauthentication is unproved. Factor enrolment updates the existing session in place (04 D).                              |
| v5.0.0-7.4.1  | pass          | `governance` revokes on logout. `session-cache` tests expiry and invalidation.                                                                                                  |
| v5.0.0-7.4.2  | pass          | `accounts`, `account-leaving` and `session-cache` cover deactivation and deletion.                                                                                              |
| v5.0.0-8.1.1  | pass          | Agent domain model and user guide describe roles, stewardship, visibility and appeals.                                                                                          |
| v5.0.0-8.2.1  | pass          | `account-leaving` enumerates staff-only grants. `governance` checks admin rights.                                                                                               |
| v5.0.0-8.2.2  | pass          | `moderation-cases` protects reporters and `account-leaving` rejects a second export reader.                                                                                     |
| v5.0.0-8.3.1  | pass          | Domain `authorize` in services. `ideas` and `moderation-workflow` deny unauthorized direct API calls.                                                                           |
| v5.0.0-9.1.1  | pass          | Google `enableNonRepudiationChecks`, signed federation cookies and signed proof verification. `registration-challenge` rejects altered proof.                                   |
| v5.0.0-9.1.2  | fail          | Fixed proof and cookie MACs. No negative provider algorithm fixture in `federation` establishing the accepted set (04 C).                                                       |
| v5.0.0-9.1.3  | pass          | `federationClients` pins Google issuer and JWKS endpoint. Application keys come from configuration.                                                                             |
| v5.0.0-9.2.1  | fail          | Expired proofs rejected and flow cookies time checked. Missing expired and future provider-token cases in `federation` (04 C).                                                  |
| v5.0.0-10.4.1 | outside scope | Client only. Exact registered redirect matching belongs to the provider.                                                                                                        |
| v5.0.0-10.4.2 | outside scope | Provider issues and redeems codes. Client replay rejection is covered by `federation`.                                                                                          |
| v5.0.0-10.4.3 | outside scope | Provider controls authorization code lifetime.                                                                                                                                  |
| v5.0.0-10.4.4 | outside scope | No authorization server or grant administration here.                                                                                                                           |
| v5.0.0-10.4.5 | outside scope | No public-client refresh token issuer.                                                                                                                                          |
| v5.0.0-11.3.1 | pass          | `factors.ts` and `erasure-journal.ts` use authenticated GCM without block padding. Factor and replay tests pass.                                                                |
| v5.0.0-11.3.2 | pass          | AES-256-GCM in the factor and journal paths. Recovery rejects corrupt ciphertext.                                                                                               |
| v5.0.0-11.4.1 | fail          | SHA-256 token storage and scrypt verified. Document the permitted scope of HMAC-SHA1 for TOTP and optional SHA-1 breach lookup before sign-off (04 A/D).                        |
| v5.0.0-12.1.1 | waiting       | Step 36 tested TLS 1.2 and 1.3 locally. Verify actual endpoint preference (10 D).                                                                                               |
| v5.0.0-12.2.1 | waiting       | Exercise HTTPS and redirects on the selected edge. Rehearsal overlay is HTTP (10 D).                                                                                            |
| v5.0.0-12.2.2 | waiting       | Public DNS and trusted certificate evidence outstanding (10 B/D).                                                                                                               |
| v5.0.0-13.4.1 | pass          | `.dockerignore` excludes Git metadata and Dockerfile copies selected runtime paths.                                                                                             |
| v5.0.0-14.2.1 | fail          | Session and export credentials use headers or cookies. OAuth callback query carries a short-lived code. Verify redaction throughout provider and edge paths (04 C, 10 D).       |
| v5.0.0-14.3.1 | fail          | `useLogout` changes the session on success and invalidates queries. No proof of complete private-cache and DOM clearing offline or on expiry (04 B, 13 B).                      |
| v5.0.0-15.1.1 | fail          | Weekly Dependabot and CI severity gates exist. No documented risk-based remediation deadlines found (10 D).                                                                     |
| v5.0.0-15.2.1 | fail          | No deadline register against which to age the three advisories (10 D).                                                                                                          |
| v5.0.0-15.3.1 | pass          | `contract` rejects extra fields, `moderation-cases` checks private data separation and `account-leaving` excludes secret fields.                                                |

## 4. Privacy

**Pass for database expiry and account flows.** Compared the [data map](../../developer/operations.md#data-map-and-retention) and [schedules](../../../apps/api/src/modules/jobs/schedules.ts) with the following exercised paths.

| Class                   | Evidence                                                                                                                                                                                                                                                                                                                |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Sessions, jobs and keys | `maintenance` repeats delivery. Sessions expire from storage 30 days after revocation or expiry, terminal jobs after 7 days done or 30 failed, limit debt after one minute past expiry. `registration-challenge` covers proof reuse and expiry.                                                                         |
| Events and tokens       | `account-security` removes a backdated security event at 90 days. `account-mail` rejects and purges an expired reset record. Mail rows age out 30 days after expiry.                                                                                                                                                    |
| Personal exports        | `account-leaving` races two downloads, gets 200 and 404, and excludes foreign credentials. In a separate fresh harness insert two `accountExports` rows for distinct members with epoch and now + seven days as expiry. Enqueue `sessions.purge` and `drainJobs` twice. Only the live row remained after each delivery. |
| Deletion and replay     | `account-leaving` tests cancellation, removal, fact guards and acknowledgement failure. Section 5 repeats recovery from before the deletion. Idempotency retention belongs to 42.                                                                                                                                       |

**Fail · 10 E, 13 B and owner 8.** The [privacy draft](../../user/privacy.md) covers the six classes, continued attribution, 14-day grace, seven-day downloads, 30/90-day windows and recovery copies up to 12 months. The notice describes journal replay through all restorable copies. Clarify that building an export resets expiry and that private moderation history currently has no scheduled purge. Approve the private evidence procedure, rights, recipients, processors and correspondence policy. Local `node deploy/preflight-retention.test.mjs` (Git `sh` on PATH) and `node deploy/recovery/retention.test.mjs` passed. Verify actual collector, provider, preflight and off-site expiry including object versions. The placeholder cannot establish approved handling.

## 5. Operations

| Gate                                  | Status                | Evidence and owner                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Release and rollback by workflow      | fail                  | Run 33 exercised upgrade and rollback with synthetic inputs. GitHub Actions returned zero `workflow_dispatch` runs for either SHA. No evidence that the [release workflow](../../../.github/workflows/release.yml) released and rolled back a published digest (10 A/D).                                                                                                                                                                                                                                                                                                                                                                                                       |
| Independent local restore             | pass                  | `node deploy/recovery/rehearse.mjs ipx-smoke-41-d35a742:tools` with [tools](../../../deploy/recovery/Dockerfile) built from the RC. Capture 2026-12-27 11:09:41.180 UTC. Primary removed, XID 894 recovered before marker 896. Boundary 12.004 s, PITR 29.399 s, logical restore 27.478 s. Both verified 31 migrations, 23 guards, seven ideas, 24 rebuilt search subjects, three detail reads and one acknowledged erasure replayed. Corrupt download and missing journal each withheld success.                                                                                                                                                                              |
| Three weekly drills and real recovery | waiting               | Zero scheduled passes evidenced. The December 27 slot has passed. December 23, 26 and 27 were manual fixtures in one UTC week. Require independent storage, managed PITR ≥14 days, growth-size restore and readmission within 300 s loss and four hours recovery (10 C/F).                                                                                                                                                                                                                                                                                                                                                                                                     |
| Alerts, probes and dashboards         | fail                  | [Rules](../../../deploy/alerts/origin.yml) plus [external rules](../../../deploy/alerts/external.yml) defined 19 + 2 alerts at review. No documented human receipt. `deploy/observability/verify-origin.mjs` verified seven healthy targets and private ports. `deploy/observability/rehearse.mjs` checked 26 origin rules (seven recording) and two external alerts. Only the test inbox received `PublicEndpointUnavailable` (HTTP 204, 11:15:52 UTC locally, 02:10:02 UTC in run 33). Verify the [current inventory](launch-remediation.md#obs-02) firing and clearing with assigned staff, live dashboard, certificate, domain, disk, backup and external probes (10 B/F). |
| Runbooks                              | pass for local drills | [Nine procedures](../../developer/operations.md#runbooks) mapped in [Step 37](10-deployment-and-operations.md#implementation-notes). Release and restore repeated here. Limits, inference loss, erasure, revocation, bridge rotation, SMTP retry and expiry have synthetic fixtures. Provider failover, real key rotation, sender delivery and operational ownership remain waiting (10 B–F).                                                                                                                                                                                                                                                                                  |
| Game day                              | fail                  | All nine [issues and closure tests](game-day.md#open-issues) carry forward. No dated acceptance. GD-01–04 and GD-06 are in section 8. GD-07 and GD-08 are the recovery and alert gaps above.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |

**GD-05 · fail, 10 A/F.** The held single-API outage produced 783 HTTP 502s, fencing produced 99 more. Manual restart took 6.622 s after the hold. Verify automatic recovery, failover and the provisional 99.9% monthly objective on the chosen topology.

**GD-09 · local pass 2027-01-02, candidate pending, 08 C and 10 B/F.**
At review the sole worker's loss hid 110.995 s of API backlog from the rule.
[OBS-04](10-deployment-and-operations.md#obs-04) now uses the fresh maximum
and a separate missing telemetry ticket. Firing above 60 s and clearing
on drain passed locally with the worker stopped. Repeat on the authorized
candidate and verify both tickets with a person under [OBS-02](launch-remediation.md#obs-02).

## 6. Moderation

- **Pass for policy, reasons and targets.** The owner approved [twelve reasons](../../user/content-policy.md) and named reviewers on 2026-12-03. `policies.spec.ts` reaches the public policy. [Handbook](../../developer/operations.md#moderator-handbook) targets are 4 hours critical, 48 hours standard and 7 days low. **Waiting** on queue coverage, language skills and independent appeal staffing (07 B–D).
- **Waiting · 07 C, 10 E.** The [legal and child-safety runbook](../../developer/runbooks/legal-removal.md) directs restricted handling and escalation. Name the responsible operators and approve jurisdiction-specific reporting, preservation, private evidence retention and erasure authority.
- **Pass for launch mode.** Decision 17 and the [held-out comparison](../../../apps/api/eval/reports/phase-c-routes.md) agree. Zero of twelve languages passed a combined flag route on 432 examples. Judge-all found 145/180 violations and flagged 62/252 hard negatives. Standalone judge results in zh-Hans, fr, ja and de grant no promotion. All languages below and the wildcard stay `shadow`. The brief's conditional flag wording changes no outcome. Ten corpus wording reviews remain beyond English and Russian spot checks. No automated hiding or hold at launch.
- **Pass for reference controls.** `visibility` covers 34 fields across 16 subject kinds and one pending job per field. `assessment` tests outage, retry and stale signals. `enforcement` races the final hourly slot, trips on overturns and releases on timeout or inference failure. These tests use synthetic grants.
- **Fail · 09 C, 10 D.** `visibility` and `http-cache-purger` prove warmed slug/ID eviction through a stub and retry on incomplete acknowledgement. Verify `cache.purge` at the actual CDN including HTML, API, preview and sitemap variants. Keep shared HTML/API caching disabled pending [provider evidence](../../../deploy/edge.md).

## 7. Languages

**Pass for catalogue checks.** `npm run i18n:check` within `check` reported the same complete counts per locale. UI 1,165, vocabulary 309, topics 24, errors 123, validation 17, email 18 and glossary 14. **Waiting for review** under 05 D. No language has released status. The complete mapping follows.

| Locales                                            | Status                    | Reviewer            | AI at launch |
| -------------------------------------------------- | ------------------------- | ------------------- | ------------ |
| en                                                 | beta, source and fallback | No named sign-off   | shadow       |
| zh-Hans, es, ar, pt-BR, id, fr, ja, ru, de, hi, ko | beta, eleven drafts       | Unassigned for each | shadow       |

**Pass for German, Arabic and Japanese samples.** All three `localization.spec.ts` journeys passed in all four projects. On the SHA-stamped build in a separate Chromium fixture, repeated the [axe spec](../../../audit/e2e/accessibility.spec.ts) with `ip-locale` set before navigation and document language asserted for home, Explore and idea in both themes. Repeated the [cold-load spec](../../../audit/e2e/performance.spec.ts) with a fresh context for each idea URL below. The temporary copies used the same thresholds. All 18 axe checks and three budgets passed. No serious or critical findings in that sample.

| `/ideas/water-cleaning-nanorobots` | JS KiB | CSS KiB | LCP ms |   CLS |
| ---------------------------------- | -----: | ------: | -----: | ----: |
| Budget                             |    160 |      25 |   2500 |  0.05 |
| `?hl=de`                           |  155.2 |    13.7 |    408 | 0.003 |
| `?hl=ar`                           |  155.1 |    13.7 |    308 |     0 |
| `?hl=ja`                           |  155.1 |    13.7 |    364 |     0 |

**Waiting for approved texts.** Policy navigation and fallback labels are localized. Content policy, terms, privacy, contact and help bodies are English only. The locale spec checks the English article. No translated policy is signed off.

## 8. Performance and capacity

**Fail · 09 A–C and 10 F.** The [Step 28 baseline](09-read-scalability.md#measured-growth-baseline) recorded 31/324 browse failures, Step 29 recorded 34 and Step 30 recorded 30. The latest [production-layout run](game-day.md#growth-measurement) on `d2fbc17` used 100,000 ideas and 20 million activities, one API, one worker, two local models and a four-CPU database. [Raw k6 results](../../../load/results/step-39-k6.json) include failures. Rechecked the four p95 values and failure counts against the JSON. No newer result is tracked. This checkpoint changed no load path and the target layout remains undecided. No new growth run was performed. Retest the same workloads on the selected layout.

| Issue and owner      | Observed p95 versus budget                                      | Error gate below 0.1%                                                  |
| -------------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------- |
| GD-01 · 09 B/C       | Browse 5,008.3 vs 150 ms, even successful requests 187 ms       | 24/324 timeline 503s                                                   |
| GD-02 · 06 B, 09 B   | Search 4,939.3 vs 300 ms                                        | 0/60                                                                   |
| GD-03 · 02 B, 09 B/C | Writes 1,960.4 vs 250 ms. Reads passed at 92.1 vs 150 ms        | 0/80 combined                                                          |
| GD-04 · 02 B, 09 B/C | 200 concurrent votes 59,997.3 vs 250 ms. Readiness failed twice | 178/200 client failures. 22 timely successes, 40 committed after drain |

**Fail · GD-06, 08 A/C and 10 F.** [Plan 08 sizing](08-ai-moderation.md#sizing) measured only five serial calls at 1.18 screen and 0.31 judge items/s. Step 39 hit the judge's 5 GiB ceiling. Nineteen of twenty repeated comments were cache hits per model. Measure distinct-text throughput, memory headroom and queue age on target hardware. Plan 09 records real measurements but establishes no compliant throughput. Fleet sizes remain projections.

**Pass for a non-English first visit.** On the extracted local image bundle, Chromium measured the Russian idea at 155.8 KiB JS, 13.7 KiB CSS, 428 ms LCP and 0.008 CLS. Section 7 covers the other languages.

## 9. Public web

**2027-01-01 · WEB-02 local retest.** The [browser evidence](13-public-web.md#web-02)
records 39 targeted passes and 375 full-suite passes with four optional
skips and zero retries. See [section 13](#13-final-run) for the later telemetry checks.
Hosted verification and device evidence remain open. The results below describe the December
candidate.

- **Pass.** `pages`, `visibility` and `public-web.spec.ts` exercise entity previews, missing and hidden states, sitemap boundaries, XML parsing and visibility. Plain HTTP GET of `/ideas/water-cleaning-nanorobots` on the isolated audit server returned 200, title “Water-cleaning nanorobots · ideaproxima”, Open Graph title “Water-cleaning nanorobots” and description “Autonomous nanoscale machines capable of detecting and removing specific contaminants from water.”
- **Fail · 13 B.** Firefox timed out at `page.goto` after 60 s on [dark email-change confirmation](../../../audit/e2e/accessibility.spec.ts), [home](../../../audit/e2e/browse.spec.ts) and the [360 × 740 home layout](../../../audit/e2e/hero.spec.ts). Each trace shows the document returned 200 and anonymous `/v1/me` returned 401. Both home traces show 200 for topics, ideas and activity. All three waited for `load` before the assertions. The confirmation page timed out before axe ran. The other 191 accessibility tests passed.
- **Fail · 13 B.** The dark appeal reached the 150 s test limit at `moderation.spec.ts:224` during the independent reviewer's navigation to `/moderation/cases`. The appeal submission, reviewer document, session and case list all returned 200. The trace ended waiting for `load` before the reviewer could claim the case. The parent revision timed out earlier in the same journey at the anonymous discussion page. The cause remains unresolved. Other local verification jobs overlapped the audit.
- **Focused retests.** Ran `npx playwright test -c audit/playwright.config.ts --project=firefox --repeat-each=3 --retries=0` with two selections on fresh fixtures. Confirmation in both themes, home and the previously affected `/contact` footer passed all 12 attempts. The small-phone layout and both [appeal themes](../../../audit/e2e/moderation.spec.ts) passed all nine attempts. These runs do not establish full-suite reliability. The light desktop WebKit appeal took 2.0 minutes in the full audit against a 150 s timeout.
- **Fail · 13 B.** `rg -n -F 'TODO(owner)' docs/user` finds two markers in [terms](../../user/terms.md), one in [privacy](../../user/privacy.md) and four in [contact](../../user/contact.md).

## 10. Contract

**Pass · 12 A.** The [Step 40 record](12-public-api.md#implementation-notes) and [ADR-31](../architecture.md#adr-31-the-frozen-v1-contract) document approval on 2026-12-27 for all 111 operations with existing visibility markers. `Get-FileHash` returned `e2c0a19dd5afb3b5f67dc04c440560745c1d03bd234c8cee69f04aa53cea8974` for both [baseline](../../../packages/contracts/baseline/v1.json) and [generated OpenAPI](../../developer/api/openapi.json). `compatibility`, `deprecation` and `contract` passed directionality, notice and reference freshness checks. Preserve closed decoders and manually review semantic changes. No baseline write.

## 11. Owner decisions

Rechecked all 20 rows of the [decision register](README.md#decisions-for-the-owner) against phase notes on 2026-12-27. Twelve implementation decisions stand, four launch decisions remain open (2, 8, 12, 16), one concerns repository publication (9) and three are scheduled after launch (5, 6, 20). The checkpoint diff contains no new owner disposition. GitHub issue search for `repo:GwynbleiddRU/ideaproxima updated:>=2026-12-23` returned no results.

| #   | Status                 | Recorded position or missing decision                                                                                                                          |
| --- | ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | pass                   | Models downloaded 2026-11-17.                                                                                                                                  |
| 2   | waiting                | Confirm the exact twelve-language launch list and whether any must be released. Plan 05 recorded the defaults pending.                                         |
| 3   | pass                   | Beta until native approval confirmed 2026-12-26. Assign reviewers before promotion.                                                                            |
| 4   | pass                   | Policy, twelve codes and severity approved 2026-12-03.                                                                                                         |
| 5   | scheduled after launch | Choose eligible reasons only with Step 47 evidence. No grant now.                                                                                              |
| 6   | scheduled after launch | Decide on holds at Step 47. Disabled with shadow.                                                                                                              |
| 7   | pass                   | Immediate sign-in confirmed 2026-11-26 including duplicate-address trade-off. See SEC-2 for launch disposition.                                                |
| 8   | waiting                | Supply governing law, terms, privacy, contribution licence, consent version and retention approvals before launch. Export rights also gate 44.                 |
| 9   | waiting                | Code licence gates repository publication only.                                                                                                                |
| 10  | pass                   | Named moderators approved 2026-12-03.                                                                                                                          |
| 11  | pass                   | Reader languages with access to all confirmed 2026-11-29.                                                                                                      |
| 12  | waiting                | Five minutes loss and four hours recovery approved. Confirm topology, hosting, database, backup, CDN, SMTP, availability target, on-call and delivery channel. |
| 13  | pass                   | Step 26 selected Google, GitHub and Yandex. ORCID deferred. Verify credentials and callbacks for enabled providers.                                            |
| 14  | pass                   | Owner approved the freeze on 2026-12-27.                                                                                                                       |
| 15  | pass                   | Age 16 confirmed 2026-11-26.                                                                                                                                   |
| 16  | waiting                | Only placeholders approved 2026-12-22. Supply operator identity, support, legal, authority, privacy and security contacts.                                     |
| 17  | pass                   | Shadow for every language confirmed 2026-12-06. Reassess only at 47.                                                                                           |
| 18  | pass                   | Both pinned GGUFs approved 2026-12-06 in [manifest](../../../models/manifest.json). `node scripts/verify-models.mjs` matched both files and templates locally. |
| 19  | pass                   | Description and 1200 × 630 card approved 2026-12-21.                                                                                                           |
| 20  | scheduled after launch | Decide self-service versus grants at 43. Verified self-service remains a proposal.                                                                             |

## 12. Documentation

**DOC-01 · Local guide checks passed · 2027-01-02 UTC.** The review at
`d35a742` passed links but found stale setup, worker, generated-file and browser guidance.
Rechecked [all fifteen plans](README.md#the-plans) against `cc3591e` plus these edits.
[Plan 14](14-launch-readiness.md#doc-01) records the commands and counts.
Repeat this comparison on the final candidate before FINAL-01.

| Plan | Documentation spot-check against the checkout                                                                                                                                                           |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 00   | [Proxy configuration](../../developer/operations.md#configuration) and `apps/api/.env.example` distinguish trusted hops and the legacy alias.                                                           |
| 01   | [Probes](../../developer/operations.md#monitoring), readiness on drain and separate API and worker database deadlines match lifecycle and config.                                                       |
| 02   | [Jobs](../../developer/operations.md#background-jobs) match the 60 s lease, schedules, CLI and dedicated Compose worker.                                                                                |
| 03   | [ADR-17](../architecture.md#adr-17-abuse-protection-in-the-api-process) and the developer request flow place L1 before preflight and body rejection.                                                    |
| 04   | Registration modes and MFA responses match the identity routes. The [user guide](../../user/user-guide.md) describes the current immediate default. REG-01/02 remain open.                              |
| 05   | The [locale registry](../../../packages/i18n/src/locales.ts) lists twelve beta locales with English fallback. Catalogue checks do not approve policies.                                                 |
| 06   | The guides identify the search writer, `search:rebuild` and language filters. `search.reconcile` runs daily.                                                                                            |
| 07   | [Content policy](../../user/content-policy.md) and reviewer guidance cover appeals and reviewer exclusions. Staffing remains open.                                                                      |
| 08   | Screening defaults off. The reference stack selects shadow. The [incident procedure](../../developer/runbooks/moderation-model.md) covers worker loss and missing data.                                 |
| 09   | The developer endpoint recipe requires cache declarations. [Edge rules](../../../deploy/edge.md) restrict launch caching to static assets. Growth budgets remain open.                                  |
| 10   | [Release](../../../deploy/README.md), [restore](../../../deploy/recovery/README.md) and [monitoring](10-deployment-and-operations.md#doc-01) distinguish rehearsal, owner approval and hosted evidence. |
| 11   | [Semantic search](11-semantic-search.md) remains post-launch. Current search uses PostgreSQL full text.                                                                                                 |
| 12   | [ADR-31](../architecture.md#adr-31-the-frozen-v1-contract), immutable snapshot, generated reference, changelog and OpenAPI agree.                                                                       |
| 13   | [Browser instructions](../../developer/developer-guide.md#testing) match Playwright and CI. [Policy markers](#9-public-web) remain a launch blocker.                                                    |
| 14   | The sequence, queue and handoff keep Step 41 open. No owner decision or risk disposition changed.                                                                                                       |

**Open public-text gate.** The [policy loader](../../../apps/web/src/pages/PolicyPage.tsx)
imports matching Markdown without checking approvals. Seven `TODO(owner)` markers remain
(two terms, one privacy, four contact). The four English sources have no translated
counterparts. [I18N-02](launch-remediation.md#i18n-02) still requires source reconciliation,
translations, review, owner approval and exact candidate delivery proof for all 48 versions.

## 13. Final run

**2027-01-02 · WEB-03 local retest.** The [revision checks](13-public-web.md#web-03)
covered unstamped and full-SHA builds plus a deliberately wrong expected SHA across
all four projects. The published run 41 web assets also passed the
telemetry tests locally. Retest the authorized replacement by digest
after a green hosted run. The table and diagnostics below retain the
original December findings.

| Check                               | Status  | Candidate evidence                                                                                                                                                                                                                                                                                                                                                                                                          |
| ----------------------------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                     | pass    | Clean `d35a742`, exit 0. Typecheck, lint, formatting, docs, i18n, tests and both builds. PGlite 58 files, 439 passed, six PostgreSQL-only skips.                                                                                                                                                                                                                                                                            |
| `npm run test:pg -- --maxWorkers=4` | pass    | Isolated PostgreSQL 17.12, 58 files, 445 passed, no skips.                                                                                                                                                                                                                                                                                                                                                                  |
| Endpoint coverage                   | pass    | Each full run printed “Endpoint coverage: all 111 catalogued endpoints exercised and contract-checked.”                                                                                                                                                                                                                                                                                                                     |
| `npm run test:e2e`                  | fail    | Standard clean build, no retries, exit 1. Chromium 104, desktop WebKit 100 and phone WebKit 67 passed. Firefox passed 96 with four navigation timeouts. Total 367 passed, four failed and four skipped. Each project skipped the optional pseudo-locale build once. See section 9 (13 B).                                                                                                                                   |
| Hosted `main` CI                    | fail    | No candidate push run. [Run 33, rehearsal](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52041749282/job/160911840350) passed upgrade, rollback, private monitoring and test alert delivery. Step 11 failed building the recovery tools before the restore ran. Image scan, SBOM and artifact upload skipped (10 A–D).                                                                                           |
| Published image smoke               | waiting | Pulls for both full SHAs denied. Require a green candidate, digest and isolated [production Compose](../../../deploy/README.md) boot with [example environment](../../../deploy/.env.example) and test secrets. Repeat smoke, edge checks and rollback against the published artifact (10 A/D).                                                                                                                             |
| Local Compose smoke                 | pass    | Verified `ipx-smoke-41-9ebc048:prior` has forty zeroes for `APP_COMMIT`. Used the new full-SHA RC. Ran `deploy/rehearse.mjs` with unique tag substitutions and extra HTTP observations on loopback port 36141. Project `ipx-smoke-ab25d69a86` used `compose.ci.yml`. Both smoke and schedules passed. Broken HTML triggered verified rollback to RC with newer migration intact. Old tabs loaded both About chunks. Exit 0. |

**Recovery build · fail, 10 C/D.** Run 33 rolled back the API and worker to its test image `sha256:2ca64aa068b7318349fd42fdcf6eccd798935e2359633adbbae3662fdb1c07f5` with the newer migration intact. The subsequent [recovery build](../../../deploy/recovery/Dockerfile) could not resolve `minio/mc@sha256:a7fe349ef4bd8521fb8497f55c6042871b2ae640607cf99d9bede5e9bdf11727` on Docker Hub. Locally, `docker image inspect` found both that pin and the [fixture server](../../../deploy/recovery/rehearse.mjs) pin `minio/minio@sha256:14cea493d9a34af32f524e538b8346cf79f3321eff8e708c1e2960462bd8936e`. `docker buildx imagetools inspect` returned `insufficient_scope` for both. Explicit `docker pull` failed for each digest with `pull access denied`. The local build and drill used cached images. Verify access to both pins from a fresh runner and repeat the entire workflow. The cause of the access denial is unknown.

**Image bundle · fail, 13 B.** Copied `/app/apps/web/dist` and `/app/apps/api/dist` from the local RC into a second disposable clone for the browser fixtures. `node audit/run-e2e.mjs policies.spec.ts:90 policies.spec.ts:122 --retries=0` failed both beacon tests in all four projects. The [Docker build](../../../Dockerfile) sets the revision, while the [tests](../../../audit/e2e/policies.spec.ts) expect `unknown`. Each diff showed the candidate SHA in the release field. The standard build and the hosted browser jobs omit the revision.

**Release telemetry diagnostic.** In that disposable copy only, replaced the two `release: "unknown"` expectations with the full SHA. Kept the original filename for phone WebKit selection. The same command passed all eight checks, including [reporter](../../../apps/web/src/lib/browser-telemetry.ts) redaction and single delivery. Keep both release values covered. No tracked tests changed.

**Remote `main` · fail, 10 C/D.** Run 33 on `6a3d889` passed both Node versions, PostgreSQL and source security. Chromium passed 104, desktop WebKit 100 and phone WebKit 67. [Firefox](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52041749282/job/160911840508) passed 91 directly and nine on retry. The retries covered five accessibility pages, claim evidence, tablet layout and both appeal themes. Each project skipped the optional pseudo-locale test. The recovery build failed and GitHub skipped publication.

**Review verification.** Compared all 58 matrix IDs with the audit headings and all 70 versioned IDs with the Level 1 CSV rows in section 3. Both sets matched exactly without duplicates. Reconciled all nine game-day issues, all 20 decisions and the 40 preceding completion commits. `npm run docs:check` resolved 1,195 links across 85 files in the working tree including local documents.

### Blockers

- **Security and data** — Close the section 3 gaps (00 H2, 03 B, 04 A–D, 10 D, 13 A/B), ledger monitoring (09 A, 10 B) and retention evidence (10 E).
- **Release** — Restore access to the pinned recovery images, verify green CI, scans and the published digest, rehearse release and rollback through the workflow, and resolve browser and guide discrepancies (10 A–D, 13 B, 14).
- **Operations and capacity** — Retest GD-01–09 against the [closure criteria](game-day.md#open-issues) with real recovery, external monitoring and capacity evidence (02 B, 06 B, 08 A/C, 09 A–C, 10 A–F).
- **Public commitments** — Complete the policy, staffing, legal escalation, provider and purge gates (04 B, 05 D, 07 B–D, 09 C, 10 D/E, 13 B).

### Risks proposed for owner review

**Waiting · reviewed 2026-12-27.** Checked the plan notes, decision table, game-day register and recent repository issues. No dated acceptance was recorded for the following proposals or GD-01–09. Decisions 3 and 7 establish product defaults. Neither records a separate disposition for this launch. For any acceptance, record the owner, date, scope, interim control and review date.

- **SEC-2 (04 A).** Decision 7 on 2026-11-26 covers immediate sign-in and the known 409 response. Confirm the remaining launch exposure under throttling or require verified-first entry.
- **Dependencies (10 D).** No dated disposition or remediation deadline was found for Hono, minimatch or fflate. Review each advisory in section 3 separately. Record a fix deadline or time-limited owner acceptance for each affected path.
- **Translations (05 D).** Decision 3 on 2026-12-26 keeps drafts beta until reviewed. Confirm decision 2 and whether beta translations with English policy fallback can ship. No waiver of mandatory checks is proposed.

### Calendar gates

- **Waiting.** The [weekly schedule](../../../deploy/recovery/crontab) runs Sundays at 07:15 UTC (12:15 local, UTC+05). The 2026-12-27 slot had elapsed by 11:05 UTC. No installation or scheduled success record was found. With zero evidenced passes, the next possible sequence is **2027-01-03, 2027-01-10 and 2027-01-17**. Recalculate if a December 27 receipt is supplied. A missed week restarts the count. The [weekly job](../../../deploy/recovery/job.mjs) runs the synthetic exercise and then restores an existing backup. The manual exercise in section 5 alone cannot count.
- **Waiting.** Native review opened 2026-12-26. Allow about one reviewer-day per language after assignment. No booked dates or promotion until sign-off.
- **Scheduled after launch.** No recorded launch date. Steps 42–47 remain gated. Step 47 requires at least 14 days of real traffic and independent review before any enforcement proposal.

### Open owner decisions

- Confirm decision 2 and reviewer assignments. Supply decision 8 texts and rights, decision 16 contacts, private retention rules, child-safety process, erasure authority and moderator coverage.
- Complete decision 12 and specify provider staging, on-call recipients, risk dispositions and any separately authorized publication or rollout. Decision 9 gates repository publication only.
- Reserve 5, 6 and 20 for their later gates. The owner retains the launch decision. Resume **Step 41 only** when new evidence is available.
