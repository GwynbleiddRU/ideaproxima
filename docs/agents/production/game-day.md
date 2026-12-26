# Step 39 game day · 2026-12-26

**Each growth workload missed at least one budget.** Signed-in reads passed individually.
Both recovery objectives passed on small local fixtures. The [open issues](#open-issues) require
retesting or dated owner acceptance before launch. No launch risk was accepted in this rehearsal.

## Candidate and isolation

- Local `main` at `d2fbc1713e6b9f3e8e6f2ef4db7f04e088fcd4fa`, built with the full SHA as
  `APP_COMMIT`. Docker image ID `sha256:6b5e803722a0280131aaef1dba90a3e9c2e5fd90809acbfc1ab22dcb712cdb04`.
  [Recovery tools](../../../deploy/recovery/Dockerfile) built from that image,
  `sha256:bdd078ed5878efdb3d4aa2d5f42d17ae49c6459704b7ce6927bc367365b8d329`.
  These are local images. No registry publication or deployment.
- Docker Desktop engine 29.7.2, 16 logical CPUs and 15.15 GiB available to Linux. Two isolated
  Compose projects, `ipx39growth` and `ipx39drill`, used the [production layout](../../../deploy/compose.production.yml)
  and [origin monitoring](../../../deploy/compose.observability.yml). Each ran Caddy, one API and
  one dedicated worker (each 1.5 CPUs and 768 MiB), both pinned Qwen servers (2 CPUs each,
  2 and 5 GiB) and a private PostgreSQL 17.12 service capped at 4 CPUs. Node 22.24.0, sync metrics,
  PostgreSQL endpoint limits, shadow moderation and default pool and statement deadlines.
- For local replay, override Caddy to HTTP on port 80 with no host bindings. Give it the
  `ipx-load-api` alias on the internal edge network and set k6 `ORIGIN=http://ipx-load-api`.
  Keep the database and monitoring on private networks. Use fresh keys, an invalid mail host,
  separate journal and receipt volumes and a private HTTP 204 webhook inbox. Scale quotas by
  1,000 for the single load client as in [plan 09](09-read-scalability.md#measured-growth-baseline).
  Disk and domain inputs were fixtures. No public TLS, CDN, hosted on-call or mail path was exercised.
- All seven scrape targets were up during the growth run. Caddy returned 200 for readiness,
  health and locales, and 404 for metrics. Both model file hashes passed startup verification.
  Peak cgroup usage including cache was 1,870,049,280 bytes for screen and 5,368,713,216 for
  judge. The judge hit its memory ceiling with zero OOM kills. All 20 comment jobs finished.
  Their identical text allowed 19 cache hits per model. The first uncached screen took 2,337 ms
  and judge 7,915 ms. These two observations cannot establish sustained inference capacity.
- A pattern scan of 776 API and worker output lines through 16:52:39 UTC found zero email,
  bearer or session token, network address or workload search-term matches. The scan included
  43-character hexadecimal fixture tokens. Repeating the check on 3,848 lines from the failure
  project through 17:11:52 also found zero matches.

## Growth measurement

Use the [fixture procedure](../../developer/operations.md#measuring-the-origin) and the
[original scenarios](../../../load/scenarios.js). The stopped Step 28 source was mounted read-only.
A private copy of `ipx_load_growth` received migrations, base topics and renewed fixture sessions
with `seed-load.ts --sessions-only`. Ran the metrics module's `decayAttention` and
`refreshLensStatistics` before traffic. Inventory confirmed 200,000 accounts, 100,000 ideas in
12 languages, 400,000 claims (100,000 shared), 3 million evaluations, 8 million stances,
1 million comments, 20 million activities, 700,000 search documents and 2.1 million metric
rows after backfill.

k6 1.6.1 ran each scenario once, in order, 16:48:49–16:52:25 UTC. All iterations completed.
[Raw summaries and route counts](../../../load/results/step-39-k6.json) include failed requests.
In k6's `http_req_failed` rate, `passes` counts observations of failure. The two extra operator
health and locale probes are excluded from browse counts.

| Workload            | VUs | Requests | Attempts/s |   p50 ms |   p95 ms |   p99 ms | Client failures |
| ------------------- | --: | -------: | ---------: | -------: | -------: | -------: | --------------: |
| Browse              |   3 |      324 |       5.48 |     16.3 |  5,008.3 |  5,010.9 |      24 (7.41%) |
| Search              |   4 |       60 |       1.58 |  2,637.5 |  4,939.3 |  5,307.8 |               0 |
| Signed-in, combined |   2 |       80 |       1.50 |  1,688.8 |  1,902.5 |  2,294.6 |               0 |
| Viral votes         | 200 |      200 |       3.33 | 37,425.0 | 59,997.3 | 59,998.1 |       178 (89%) |

- Read p95 target ≤150 ms. All 24 browse failures were timeline 503s, out of 36 timeline
  requests. Even successful browse requests had a 187.0 ms p95. Signed-in reads passed at
  92.1 ms across 20 requests.
- Search p95 exceeded 300 ms. The 60 signed-in writes exceeded 250 ms at 1,960.4 ms p95.
  Search and signed-in traffic met the error target of less than 0.1%.
- For the burst, the origin had logged 22 successes and 152 failures at client exit. Once
  drained it had 40 HTTP 200s and 160 HTTP 503s. Only 22 voters received success within the
  client deadline. Readiness failed at 16:51:36 and 16:52:06 and passed at 16:52:36. The API
  did not restart. This brief failure stayed below the two-minute paging hold.
- `ReadAvailabilityBurn` fired at 16:50:01.649 and reached the inbox at 16:50:31.652 UTC
  (fingerprint `5edd8229d495c6b6`). The rule requires over 1.44% read errors in both windows.
  The short run had no full hour of history. `ApiServerErrors` fired at 16:55:01.649 after
  five minutes over 1% in the rolling window and reached the inbox at 16:55:31.642.
  Monthly availability remains unproven. The growth project had no verified backup input
  and paged for it at startup. The recovery test below used its own verified capture.

## Failure drills

The second project used the same candidate and resource limits with a fresh `--ideas 200`
fixture, 400 synthetic accounts and a streaming PostgreSQL standby. It exercised the
[runbooks](../../developer/operations.md#runbooks) under continuous k6 traffic. From 16:53:26 UTC
one VU repeated the original nine-request `browse()` iteration with `IDEAS=200` and 2.25 s
between iterations. This paced load approximates the four requests/s launch estimate.
Failure intervals are separate from the growth percentiles. The [origin rules](../../../deploy/alerts/origin.yml)
used their normal thresholds and 30 s evaluations. Times below are UTC. A receipt means the
local Alertmanager webhook received a firing notification. No human paging was attempted.

| k6 request window (UTC, end exclusive)                                | HTTP 200 | HTTP 502 |
| --------------------------------------------------------------------- | -------: | -------: |
| 16:53:26–16:57:12, API kill and restart                               |      117 |      783 |
| 16:57:12–17:10:02, screen and worker outages, capture, delayed replay |    3,024 |        0 |
| 17:10:02–17:10:38, fenced switchover                                  |       45 |       99 |
| 17:10:38–17:11:16, restored service and independent dump verification |      153 |        0 |

The k6 CSV sample through 17:11:15 contained 4,221 requests, about 3.95/s. Every 502
occurred during a deliberate interruption of the single API.

| Fault                      | Rule                                  | Firing start | Inbox receipt | Fingerprint        |
| -------------------------- | ------------------------------------- | ------------ | ------------- | ------------------ |
| API kill                   | InstanceNotReady, API                 | 16:56:31.649 | 16:57:01.655  | `46b279d93ae3fcf9` |
| API kill                   | InstanceNotReady, readiness           | 16:56:31.649 | 16:57:01.664  | `0473d4469f5d27b6` |
| Screen stopped             | DeadLetterJob, moderation             | 16:59:01.649 | 16:59:31.640  | `cb3c3f0432137d33` |
| Screen stopped             | MonitoringInputUnavailable, inference | 17:02:31.649 | 17:03:01.637  | `1f1239e017070631` |
| Worker kill                | InstanceNotReady, worker              | 17:07:01.649 | 17:07:31.622  | `e90c2adf256e6f37` |
| Worker recovery            | AssessmentQueueLate                   | 17:08:01.649 | 17:08:31.619  | `339fc724ffb28ba9` |
| Missing verified timestamp | VerifiedBackupOverdue                 | 17:09:01.649 | 17:09:31.616  | `7715d718236695cc` |
| Paused WAL replay          | DatabaseReplicationLate               | 17:09:31.649 | 17:10:01.615  | `1881ee3aa3851cf7` |

**API.** At 16:53:51 Compose sent SIGKILL to the sole API (exit 137). This deliberate operator
stop held it down through the two-minute alert threshold. Readiness, database health and an
anonymous detail changed from 200 to 502. The edge still rejected metrics with 404. Started
the same container with Compose at 16:57:04.905. At 16:57:11.527 all three probes returned
200 again and the image ID matched. The interval included 783 k6 requests returning 502.
The interval includes the deliberate hold. Manual recovery took 6.622 s from the restart
command. Automatic restart time remains unmeasured.

**Inference.** Stopped the private screen at 16:57:15. The judge stayed healthy. A synthetic
idea returned 201 and a separate anonymous read returned 200. After seeing retries, capped
the five synthetic moderation jobs at three attempts instead of eight to exercise exhaustion
within this drill. All five failed on attempt three. No production setting or history guard changed.
The missing inference scrape passed the five-minute hold. Restarted the screen at 17:03:05,
waited for health, restarted the worker and ran `jobs.js retry --kind moderation.assess`.
It retried five jobs and coalesced zero. By 17:04:09 all five had completed on attempt four,
producing 18 shadow observations without a case or decision. For six uncached inputs each,
screen latency had median 748 ms (323–1,561) and judge 3,344.5 ms (1,151–7,918).

**Worker.** With all seven targets up, published another idea and killed the worker at
17:04:26 during an assessment. A further idea returned 201 while the worker was down and
200 anonymously. Seven moderation jobs waited. One running lease expired at 17:05:23.
At 17:06:34 the API scrape reported 110.995 s for the oldest due assessment. The worker
was unreachable. `AssessmentQueueLate` had no series because its rule selects only the worker.
The [operations guide](../../developer/operations.md#private-screening-and-human-review) also
describes a five-minute hold and clear period for this rule that the deployed rule lacks.
Restarted the worker at 17:07:32. The queue alert fired only after the worker returned.
By 17:08:14 the expired job had succeeded on its second claim. Nine other jobs for the
two new ideas finished on their first claim. Across the three ideas there were 54 shadow
assessments for 15 jobs, zero duplicate job/surface/classifier groups, zero cases and zero
decisions. Browse traffic recorded no further 502s through worker recovery.

## Recovery evidence

**Backup preparation.** A first verification of the 16:52:38.419 fixture dump failed closed
at erasure replay. The standalone verifier was given unqualified Docker volume names. Using
the actual project-prefixed journal and receipt volumes verified the same capture. It checked
400 people, 400 accounts, 200 ideas and revisions, 40,000 activities and 6,000 evaluations,
31 migrations and 23 guards. It rebuilt 200 ideas and 1,400 search subjects and passed three
detail reads. The exporter reported `1798303958`. At 17:08:20.766 we took a new encrypted
dump under browse traffic and erased one synthetic account after capture. The independent
receipt listing acknowledged it by 17:08:25. Withheld the old verified timestamp at 17:08:40
to exercise the missing-input branch of the 26-hour rule.

**Database failover.** A second PostgreSQL 17 container streamed asynchronously from a
`pg_basebackup -R` copy. Paused replay at 17:08:26, committed a marker and verified the
standby had received WAL beyond its replay position but still lacked the marker. Submitted
the measured marker age of 35.388 s to the private provider input, above the 30 s limit.
After alert delivery, resumed replay and checked that received and replayed LSNs matched.
This tests manual promotion after catch-up. It provides no bound for loss during a sudden
failure with an already lagging replica.

| Recovery gate | Result                                                                                                                                                                                                                                                                                                      |
| ------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fence         | Stopped API and worker. Committed marker XID 1713 at 17:10:09.107573 and checked standby replay through flush LSN `0/64157A8`                                                                                                                                                                               |
| Loss boundary | Killed the old primary at 17:10:10.399 UTC, verified it stayed stopped. Last marker age 1.292 s, zero observed marker loss                                                                                                                                                                                  |
| Promote       | `pg_promote` succeeded. Recovery mode off, XID and commit time matched. Both copies had 400 people, 399 accounts, 203 ideas, 203 revisions, 40,004 activities, 6,000 evaluations and one erasure                                                                                                            |
| Admit         | Moved the private database alias to the promoted container. Verified 31 migrations and 23 guards. One receipt, zero replays needed. Rebuilt 203 ideas and 1,403 search subjects. Zero failed jobs, expired sessions or overdue security events. Private readiness, three details and final watermark passed |
| Elapsed       | 34.404 s from beginning to fence writers through Caddy health, readiness and detail at 17:10:37.279. A subsequent authenticated stance returned 200 and appeared exactly once on the promoted database                                                                                                      |

**Fresh logical restore.** With the original primary still stopped, ran the [recovery job](../../../deploy/recovery/job.mjs)
against the latest encrypted MinIO object on a new internal scratch network. From 17:10:43.868
through verification and cleanup took 17.293 s. The capture was 109.634 s old at primary stop.
Exact counts before replay were 400 people and accounts, 203 ideas and revisions, 40,003
activities, 6,000 evaluations and zero erasures. All 31 migrations and 23 guards passed.
The verifier replayed one acknowledged deletion, then zero on retry. It verified absent
credentials, deactivation and one deletion event, rebuilt 203 ideas and 1,403 search subjects,
read three details, then rechecked the same watermark as the promoted database
(`ab6f729cce5b3a23a85dfe2a8ab46c1e4630063c40eb2a4785fe567b29710970`).
Only then did the job publish the capture timestamp `1798304900`. At 17:12:39 all seven
scrape targets were up and Prometheus had no firing alerts. Readiness and `pg_up` were 1,
the exporter showed the new capture time and the old primary was still fenced.

**Independent point-in-time recovery.** Ran `node deploy/recovery/rehearse.mjs ipx-step39:tools`
while the browse loop was active. This [separate fixture](../../../deploy/recovery/rehearse.mjs)
uses seven demo ideas, WAL and MinIO. The primary and its volume were removed before recovery.
The test deliberately selected a point before an acknowledged erasure.

| Check             | Observation                                                                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Archived through  | XID 896, WAL `000000010000000000000004`. The later marker was absent after PITR                                                                                                   |
| Recovered         | XID 894 committed at 16:54:25.940 UTC, matched by xmin and commit time                                                                                                            |
| Primary stopped   | 16:54:29.812 UTC. Boundary age 3.872 s against 300 s                                                                                                                              |
| Elapsed           | PITR 12.518 s including stop and cleanup against 14,400 s. Independent logical restore 14.310 s from the 16:54:25.394 capture                                                     |
| Both verifiers    | Exact counts of 6 people, 6 accounts, 7 ideas, 9 revisions, 105 activities, 67 evaluations and zero erasures before replay. 31 migration hashes and timestamps, 23 enabled guards |
| Replay and smoke  | One acknowledged, one replayed, zero on retry. Account gone, person inactive, one deletion event. Rebuilt 7 ideas and 24 search subjects. Readiness and three idea details passed |
| Watermark         | `a1a26aa00f25fe7cb78c9fb9a0705a5e492bbbe5845152963d9a23907ce7d278` before loss and after both recoveries                                                                          |
| Negative controls | Corrupted encrypted download and missing journal entry each blocked verification. Neither emitted a success metric                                                                |

These elapsed times exclude detection and traffic switching. Nightly logical capture alone
cannot demonstrate a five-minute loss window.

## Open issues

The following local issues remain open for the [launch review](14-launch-readiness.md).
No issues were published externally.

| ID    | Owner                         | Failure or evidence gap                                                   | Closure test                                                                                                                                 |
| ----- | ----------------------------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| GD-01 | Plan 09, reads                | Timeline 503s and browse tail                                             | Repeat all 324 requests with p95 ≤150 ms and errors below 0.1%                                                                               |
| GD-02 | Plan 09, search               | Multilingual search exceeded its budget                                   | Same 60 queries at p95 ≤300 ms with errors below 0.1%                                                                                        |
| GD-03 | Plans 02 and 09, writes       | Signed-in writes exceeded their budget                                    | Repeat 60 writes at p95 ≤250 ms while retaining read and error budgets                                                                       |
| GD-04 | Plans 02 and 09, contention   | 178 burst failures, late completions and lost readiness                   | Repeat 200 concurrent distinct votes at p95 ≤250 ms, errors below 0.1%, healthy probes and matching client and committed outcomes            |
| GD-05 | Plan 10, availability         | Single API loses all traffic during a held outage                         | Prove failover and the provisional 99.9% monthly objective on the selected topology or record owner disposition                              |
| GD-06 | Plans 08 and 10, sizing       | Judge reached its memory limit. Most growth comments reused inference     | Repeat with distinct texts and monitor peak memory, queue age and throughput on the chosen host                                              |
| GD-07 | Plan 10, recovery             | No growth-size or managed-provider recovery proof                         | Verify representative recovery within 300 s loss and four hours through readmission, independent storage and three consecutive weekly passes |
| GD-08 | Plan 10, monitoring           | Only the private test receiver was exercised                              | Name on-call, verify the external probes, dashboards and every rule reaching a person before launch                                          |
| GD-09 | Plans 08 and 10, queue alerts | The sole worker's loss removes the input for the assessment backlog alert | Align the documented and configured timing, then verify firing and clearing with the worker absent and queue age available from the API      |
