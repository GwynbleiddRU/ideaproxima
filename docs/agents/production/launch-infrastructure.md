# Step 41A · Infrastructure planning

## Four deployment scenarios

**Decision basis · 2026-12-31.** Use A now. Qualify B first on synthetic
data if its price drops. C is the preferred reliability layout if funding
changes. D is an upgrade model for measured pressure. **No public option
has proved the budget or launch gates.** Earlier single-host totals are
partial comparisons. This section controls the recommendation. Prices
are estimates for an individual in Russia, without annual discounts or
donations. No supplier, capacity reservation, trial or spend is approved.

### Cost ledger

RUB per month unless indicated. Apply the [31 December rate](#database-management-options)
of ₽83.0028/USD to compare with the [monthly ceilings](#conditional-budget).
Count one domain payment in the month invoiced. Annual figures use 12
ordinary months plus the indicated single domain charge. A is local only
and has no rented services. Zeroes below are conditional on the assumptions
and checks that follow. Unconfirmed costs are purchase blockers.

| Service or allocation                                                                                                                                                 |              B lean |         C resilient |              D growth |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------: | ------------------: | --------------------: |
| Main compute, or two API hosts in D                                                                                                                                   |                2200 |                2200 |                  2679 |
| Alternate compute, or database pair in D                                                                                                                              |                1579 |                3150 |                  2679 |
| Separate CPU inference and workers                                                                                                                                    |                   0 |                   0 |                  5350 |
| Recovery drill host (shared with alternate in B)                                                                                                                      |                   0 |                 919 |                  1579 |
| Protected erasure journal host                                                                                                                                        |                 299 |                 299 |                   299 |
| Independently administered receipt host                                                                                                                               |                 399 |                 399 |                   399 |
| Independent alert receiver                                                                                                                                            |                 299 |                 299 |                   299 |
| Contact mailbox and six aliases                                                                                                                                       |                 180 |                 180 |                   180 |
| Static CDN, one resource                                                                                                                                              |                 301 |                 301 |                   301 |
| Encrypted dumps, physical bases and WAL                                                                                                                               |              187.70 |              187.70 |                948.02 |
| Object operations reserve, planning allowance                                                                                                                         |                 100 |                 100 |                   200 |
| Object download overage                                                                                                                                               |                   0 |                   0 |                167.99 |
| Transactional email                                                                                                                                                   |                   0 |                   0 |                240.96 |
| CI compute overage                                                                                                                                                    |                   0 |                   0 |                348.61 |
| DNS, certificates, registry, DNS switching, private tunnels, additional IPv4, snapshots, WAF licence, staging runner rent, overseas probes, Beget and ntfy increments |                   0 |                   0 |                     0 |
| **Ordinary bill**                                                                                                                                                     |         **5544.70** |         **8034.70** |          **15670.58** |
| Registration month (+1640)                                                                                                                                            |             7184.70 |             9674.70 |              17310.58 |
| Renewal month (+1780)                                                                                                                                                 |             7324.70 |             9814.70 |              17450.58 |
| First year / renewal year                                                                                                                                             | 68176.40 / 68316.40 | 98056.40 / 98196.40 | 189686.96 / 189826.96 |

| USD estimate                      | A private |          B lean |       C resilient |          D growth |
| --------------------------------- | --------: | --------------: | ----------------: | ----------------: |
| Ordinary month                    |         0 |           66.80 |             96.80 |            188.80 |
| Registration / renewal month      |         0 |   86.56 / 88.25 |   116.56 / 118.25 |   208.55 / 210.24 |
| First year / renewal year         |         0 | 821.37 / 823.06 | 1181.36 / 1183.05 | 2285.31 / 2286.99 |
| Renewal-month shortfall at USD 60 |         0 |           28.25 |             58.25 |            150.24 |

**Hard constraint.** B already exceeds USD 50 by USD 16.80 routinely.
Even without the receiver and object operation reserve, its renewal
month would be ₽6,925.70. B's two large machines and renewal alone
cost ₽5,559. The conditional USD 60 cannot cover those three charges.
Spreading renewal payments would not fix B's ordinary bill. This rules
out these combinations at today's estimates. It does not prove a global
minimum. A qualifying quote must include recovery, fees, tax, worst
billing periods and working spending controls. No gate may be traded
for a lower price.

### Compute and purchasing evidence

- **F16 and F8.** [Fatmetal monthly plans](https://fatmetal.ru/pricing/vps)
  Профи, 6 shared 2 GHz vCPUs, 16 GB, 200 GB NVMe, ₽2,200 and Бизнес,
  4 vCPUs, 8 GB, 100 GB NVMe, ₽1,100. Russia, IPv4, 1 Gbit/s for 20 TB
  combined then 100 Mbit/s. [Terms](https://fatmetal.ru/legal/service-terms)
  confirm sharing and basic filtering. [Individual agreement](https://fatmetal.ru/legal/user-agreement)
  includes 5% VAT and gives checkout precedence. [Cards and SBP](https://fatmetal.ru/products/vps)
  are listed. Confirm sustained CPU inference permission, CPU flags,
  storage durability, actual site and provider independence.
- **S1, S4 and S8.** [FirstVDS SSD 10.0](https://firstvds.ru/docs/tariffs.html)
  Прогрев 1/1/15 at ₽299, Разгон 2/4/60 at ₽919, Отрыв 4/8/80 at
  ₽1,579 (vCPU/GB RAM/GB SSD). Use one included IPv4 and the unmetered
  100 Mbit/s option. Verify [Moscow placement and basic filtering](https://firstvds.ru/products/vds_vps_hosting),
  [card payment](https://firstvds.ru/technology/sposoby-oplaty-uslug)
  and net sustained throughput. No panel or snapshot option.
- **C16.** [Coopertino CloudVDS-6](https://coopertino.ru/vds-vps-virtual-server/)
  in Moscow lists 8 CPUs, 16 GB, 160 GB NVMe, one IP, up to 1 Gbit/s
  for ₽3,150/month or ₽315/day. Confirm transfer allowance and stop at
  a bounded quote. Compare [HOSTKEY's Russian inventory](https://hostkey.ru/documentation/server_order/vps_list/)
  before relying on generic offers. Its 12 GB vm.medium saves only
  ₽100 versus F16. A [RootVDS Moscow dedicated example](https://rootvds.ru/services/dedicated/all/)
  with Xeon E3, 16 GB, two 4 TB HDDs and 50 TB traffic costs ₽12,750
  alone. Neither dedicated hardware nor a managed database solves this budget.
- **R1.** [RUVDS Старт Хит SSD](https://ruvds.com/ru/vps_start/)
  lists Linux, one CPU, 1 GB, 20 GB SSD, one IP, ₽399/month and
  unlimited traffic. Require Russian placement, confirmed speed,
  individual eligibility and secure administration. Use only for receipts.
- These are list prices. Verify current stock, true month length,
  individual account and address eligibility, invoice tax, payment
  methods, fees, bandwidth limits, shared CPU policy, support and
  cancellation for every supplier. Assume quoted RUB as paid and
  zero payment fees only for the comparison. A 5% increase adds ₽366.24
  at B renewal. Never rely on foreign card access alone.

### Shared controls and cost assumptions

1. **Network.** [Timeweb DNS](https://timeweb.com/ru/services/hosting/dns/)
   advertises free hosting. Verify domain-only entitlement, change API,
   cache lifetimes and independent fallback. [Fatmetal DNS](https://fatmetal.ru/products/dns)
   is bundled with paid service but shares its outage. Use [free TLS](https://letsencrypt.org/about/)
   with tested renewal and [static delivery](#public-delivery-options).
   Model under 250 GB CDN traffic, one billion requests and included
   origin transfer. Test direct dynamic routes separately. For example
   7,500 daily API calls at 50 KiB over 31 days are about 11.1 GiB
   before assets, writes and operational transfers. Multiply by ten at
   growth and measure actual response sizes. Use encrypted private
   links on included IPs. Account for all WAL, probes and restore traffic.
2. **Protection.** Budget the included network filtering and a local
   compatible proxy using [OWASP CRS](https://coreruleset.org/docs/) with
   explicit connection, bot and HTTP rate controls. This requires
   engineering, CPU and real L0 verification. Rule licensing is free.
   A local filter cannot absorb upstream saturation. [Fatmetal enhanced
   protection](https://fatmetal.ru/ddos-protection) starts at ₽3,200/month
   for L3–4. Its L7 offer was marked forthcoming. [Timeweb Cloud WAF](https://timeweb.cloud/services/waf)
   starts at ₽30,000. Reject the design if baseline protection fails.
3. **Storage.** Apply [Yandex Standard examples](https://yandex.cloud/ru/docs/storage/pricing)
   including VAT. B/C assume 30 × 1 GB encrypted logical, 30 GB bases,
   20 GB compressed WAL. D assumes 30 × 5 GB, 150 GB bases and 100 GB
   WAL. At ₽2.376 after 1 GB free the estimates are ₽187.70 and ₽948.02.
   Model 60/60/200 GB monthly downloads including drills, first 100 GB
   free then ₽1.67994/GB in this band. Confirm rates, account allowance,
   failed requests and restore traffic. Model operation reserves above
   10,000 writes/lists and 100,000 reads, replace with actual counts and
   tariffs. A forced WAL switch every 180 seconds can produce 14,880
   segments in 31 days, about 232.5 GiB at 16 MiB each before compression.
   Never size from dumps alone. Measure quiet and busy archives and
   overlap while pruning. Keep 30 daily full dumps, no monthly full dumps,
   continuous ≥14 days PITR. Measure headroom before enabling writes.
4. **Erasure and alerts.** Include two independent private stores on
   S1 and R1 plus another S1 for [notification dispatch](#notification-placement).
   Price is for machines only. Neither a normal mount nor a VM snapshot
   proves non-rollback. Require [REC-03](launch-remediation.md#rec-03).
   No public ports on storage. Keep signed-off remote listings, admin
   roles, recovery keys and failure tests separate. Verify Beget probes
   and push at zero incremental rent. Validate [international checks](#monitoring-locations).
   [HetrixTools Professional](https://hetrixtools.com/pricing/uptime-monitor/)
   adds USD 9.95/month if eligible and necessary. Price replacement
   alerting if free limits, regional access or independence fail.
5. **Messaging and delivery.** Use [contacts](#project-contacts) and
   [Postbox](#transactional-mail) with separate credentials. Model
   2,000/2,000/5,000 accepted messages monthly. D costs 3 × ₽80.32.
   Prove daily peaks, security reserve, quotas and retention first.
   [CI](#build-and-registry-costs) assumes 20/20/40 runs. Assume no
   paid registry storage, runner rental or extra artifacts. Use a
   disposable trusted release runner on isolated operator capacity only
   during owner-led releases, with separate access controls. Verify
   eligibility and costs for the selected login method. A paid identity
   provider, external legal obligation or staffing fee requires repricing.
6. **Setup.** A needs no purchase. For each B/C/D comparison start
   with the same small synthetic pilot using two C16 days plus one isolated
   CDN package, ₽630 + ₽301 = ₽931 (USD 11.22) once, before transfer
   and activation. No setup fees assumed. Verify daily cancellation
   and all minimum deposits. This is a feasibility trial only. Do not
   multiply it by three. Reuse paid private infrastructure sequentially
   for drills before opening traffic. A month of B alone exceeds the
   USD 50 setup limit. No full staging package or ongoing spend approved.

### A · Private testing now

```text
Local browser -> loopback API -> synthetic PostgreSQL 17
                      worker -> screen + judge on CPU
                   test mail -> local sink
```

One [development PC](#development-pc), zero rental. Use Docker's measured
15.15 GiB and 16 logical CPUs. Try the 8.75 GiB application limits plus
3 GiB PostgreSQL and leave about 3.4 GiB for other guest work. Check NVMe
space before each fixture. Local-only transfer, no public IP, local
metrics and synthetic journal and recovery targets. Power cost equals
metered kWh × local tariff. Owner starts it on demand. Low administration.
Suitable for development and demonstrations. No independent failure
domain, public uptime, overnight response or scheduled recovery proof.

### B · Lean public candidate for qualification

```text
Readers -> static CDN / protected live routes -> F16 API + worker + both models + PG17
                                            -> S8 alternate API + standby + isolated drills
F16 -> encrypted backup storage    worker -> S1 journal / R1 receipts
Overseas + Beget probes -> S1 receiver -> Beget ntfy and independent email
```

Five new servers plus limited Beget reuse. F16 shares compute across
PostgreSQL and the application. Start with 8.75 GiB reference limits,
3 GiB database and 1 GiB monitoring/proxy allowance. Measure usable RAM.
S8 allows about 1 GiB alternate API and proxy, 2 GiB standby and 2.5 GiB
scratch target, with the balance for OS and monitoring. Keep scratch
credentials and network isolated. Hold a live secondary API against
the primary. Test cross-provider latency and health-based traffic switching.
A complete primary loss also needs worker and inference replacement.
One C16 replacement day adds ₽315 if available. Require a timed cold
rebuild with reserved capacity or reject B. A database promotion always
requires owner approval. Drill contention, shared administration on
FirstVDS and loss of that provider can compromise recovery or dispatch.
No credit for availability before proof. High owner workload. This is
the cheapest full role allocation compared, already over budget.

### C · Preferred resilient candidate if affordable

```text
Readers -> static CDN / protected live routes -> F16 primary + C16 alternate
F16 PG17 -> C16 standby       active worker -> local models on active host
Backup storage -> S4 private recovery host      journal / receipts / alerts as B
```

Six new servers plus Beget reuse. Keep API and models ready on both
sites with B's main memory budget at each. Use a single active worker
group initially. Avoid duplicate schedules and require fencing. S4
reserves 4 GB and 60 GB for verification only. Reject if restored data,
WAL, rebuilds and scratch do not fit. Confirm genuinely different sites
and upstream networks. Removes B's cold model replacement and moves
drills off the standby for ₽2,490 more per month. More patching but less
emergency provisioning. A shared DNS, network, object store or admin
failure is still possible. Owner and trained backup must rehearse it.

### D · Growth by measured trigger

```text
Readers -> static CDN / live traffic switch -> F8 + S8 API pair
API pair -> F8 PG17 -> S8 standby    F16 + C16 -> private workers and model pairs
Backups -> separate S8 drills         journal / receipts / alerts as B
```

Ten new servers plus Beget reuse. Keep PG17 authoritative. Reserve
about 2 GiB per API and proxy, 5 GiB per database, 9 GiB per model
and worker host for services and 5 GiB on the drill host. Validate
pool limits and host loss at 10,000 monthly users, 75,000 API calls/day,
100 readers and the 150/200 stress levels. Add only the tier shown to
be limiting. Prefer C until it fails measured capacity. Separate hosts
reduce contention and add network, deployment and on-call overhead.
Reconfirm provider independence of journal, receiver and alternate
services. Require a new funding decision. Never assume donations.

### Sizing and savings tests

All public scenarios keep the same image, private CPU inference,
shadow in twelve languages, `judge_all`, 300-second maximum loss,
four hours through owner-approved readmission, 99.5% public reads,
three scheduled weekly passes and the [remediation gates](launch-remediation.md#execution-order).
There is no measured sustainable public throughput yet. Test B and C for
500–1,000 monthly users and 50 written submissions/day, plus 250/day
stress. All resource splits are trial budgets. Reference limits sum to
7.5 vCPUs including Caddy before PostgreSQL. F16 can contend at peak.
Set separate database, API and model budgets and cap inference threads.
Propose 20% measured RAM and CPU headroom under concurrent normal load,
no swap pressure, no OOM and bounded queue age. Do not assume limits
equal usage. Current judge limit needs remeasurement before deployment.

| Memory class | Trial decision                                                                       |
| ------------ | ------------------------------------------------------------------------------------ |
| 8 GB         | App, database or drill role separately. Below combined limits.                       |
| 12 GB        | Test private inference alone. Combined database and app leave little reserve.        |
| 16 GB        | First colocated trial after fixes. Validate OS, database, model and restore peaks.   |
| 24 GB        | Next colocated trial if measurements show memory pressure. Check costs first.        |
| 32 GB        | Growth or larger fixtures only with measured need. Local Docker currently sees less. |

At the historical 0.31 judge items/s, five unique field jobs per
submission imply about 13.4 minutes of serial judging per day at 50
and 67.2 at 250. A 20-field burst alone takes about 65 seconds before
other work. Test distinct input and queue drain under [CAP-01](launch-remediation.md#cap-01).
No current evidence justifies a GPU. The PC must stay optional.
Fix the database paths first. Reprice when p95s, 60-second queue age,
storage, memory, availability or recovery limits are threatened.

- Sharing API, worker and PG saves at least one F8 allocation (₽1,100)
  against adding a separate small host. Use private connectivity and
  resource isolation. Require workload and failover tests before credit.
- Local CPU avoids a dedicated rental. Moving inference to another F16
  adds ₽2,200 but frees about 7 GiB of configured limits. Private links,
  model access controls and outage tests remain necessary. Desktop-only
  service fails overnight coverage.
- One alias mailbox saves ₽900 against six Standard boxes at list price.
  Test MFA, access and absence handling. Reusing Beget for push avoids
  another S1 (₽299) if headroom and isolation pass. Combining alerts
  with the origin fails the outage test.
- On-demand C16 for two days instead of a permanent staging C16 saves
  ₽2,520 in that month. Automate cleanup after evidence capture and
  preserve all scheduled checks on permanent infrastructure. Compare
  an eligible free static CDN against ₽301 only after regional, privacy,
  purge, abuse and traffic proofs. No such plan is qualified yet.
- Investigate cheaper independently protected storage before renting
  two journal hosts. The upper saving is ₽698 less replacement charges.
  Even removing both charges entirely leaves B at ₽6,626.70 in renewal
  month. A redesign needs durability, permission and recovery tests first.

## Initial budget analysis · 2026-12-29

[Q01](launch-owner-decisions.md) sets USD 50 per month by default, with a
[conditional exception under Q79](#conditional-budget). Private testing looks
affordable. A public deployment meeting every [launch condition](launch-readiness.md)
within that amount remains unproven. Only the domain provider is selected. Compare offers available
to an individual operating from Russia. Under Q07, plan for Russian cards or SBP domestically
and an Armenian card for eligible international services. Verify provider-specific payment
and renewal terms. Include conversion costs in the USD ceiling.

**Q08 · One-time setup.** Minimize spending within a separate USD 50 total limit. Use
local synthetic fixtures first. Itemize any activation fees and time-limited staging
or initial recovery tests, including storage, transfer, tax and cleanup time. Check
the combined cost of all setup sessions before provisioning. Every purchase needs
separate authorization. No setup funds have been committed in this interview.

Keep first-year domain registration, subsequent renewals, scheduled recovery drills
and ongoing services in the monthly operating budget. Check each month separately.

**Q19 · Funding.** Model the first year with personal funding and zero donations.
Exclude donation collection from launch. Show any excess over the applicable
ceiling as a funding gap. For a future budget review, distinguish one-time gifts from reliable
monthly funds after fees and any applicable obligations. Estimate how long existing
reserves would sustain the higher bill if donations stopped. Recheck legal, tax,
payment provider and privacy requirements before collection. The owner may raise the
cap based on donations. No automatic scaling expenditure is authorized.

### Conditional budget

**Q79 · 2026-12-31.** Minimize cost within USD 50 per month. Allow up to
USD 60 only for a material improvement. Compare the same workload and
failure drill at both prices. Document a specific gain such as keeping
escalation working through a host outage, meeting a recovery objective
or avoiding measured memory exhaustion. Prefer the cheaper configuration
when both deliver the same result. Preserve all launch gates.

At the [31 December rate](#database-management-options) the two ceilings
are ₽4,150.14 and ₽4,980.17. A ₽1,780 renewal leaves ₽2,370.14 or
₽3,200.17 for everything else. Budget with actual payment costs and
headroom. Theoretical yearly maxima are USD 600 normally or USD 720
if justified every month, plus USD 50 total setup. No averaging across
months, automatic purchases or reliance on future donations.

### Public read availability

Q15 sets an internal monthly target of **99.5% initially** and **99.9% longer term**.
At 1,000 counted reads that allows five failures initially and one later. With uniform
traffic, a complete interruption of 3 h 36 min in 30 days would consume the initial
budget. At 99.9% the equivalent is 43 min 12 s. A busy period can consume it much faster.
Count failed reads during releases in the monthly figures.

Keep the five-minute maximum data loss and four-hour recovery limit. Even a restore
within four hours could exhaust the monthly allowance. Test automatic restart, failover,
release and rollback from independent international probes. Report failures seen at
the edge as well as inside the API. See [OBS-01](launch-remediation.md#obs-01).
The separate load-test error gate remains below 0.1%.

**Q16 · Routine releases.** Give advance notice and schedule changes for a measured
low-traffic period. Limit actual interruption to five minutes per routine release.
Four full interruptions would use 20 of the 216 equivalent minutes at uniform traffic.
Time spent preparing a release while users retain service does not consume that limit.
Verify both [rollout and rollback](launch-remediation.md#rel-01) before relying on a
single API. For zero-downtime releases as usage grows, test a second API behind a
load balancer, check readiness before routing traffic and drain the old instance.
Price overlapping resources separately. Release continuity alone cannot prove host failover.

### Technical administration

**Q25 · 2026-12-30.** The owner is the primary administrator. Use Codex for reviewed
code, rehearsals, troubleshooting and runbooks. Production schedules must run without
an active Codex session or the development PC. The following is a plan based on the
repository at `9ee97c0`. No production configuration has been verified.

- **Process availability.** [Production Compose](../../../deploy/compose.production.yml)
  configures restart policies for the API, worker, classifiers and Caddy.
  [Docker restart policies](https://docs.docker.com/engine/containers/start-containers-automatically/)
  handle exits. A [failed health check](https://docs.docker.com/reference/dockerfile/#healthcheck)
  can leave a running process unhealthy. Test both cases, dependency outages and
  deliberate maintenance stops in [AUTO-01](launch-remediation.md#auto-01).
- **Routine work.** Install and monitor the [hourly dump cleanup](../../../deploy/preflight-retention.crontab)
  and [recovery schedule](../../../deploy/recovery/crontab) on their respective hosts
  after authorization. Check for missed jobs as well as reported failures. Automate
  disk, certificate, domain and patch checks. Prepare reviewed upgrade proposals.
  Keep the [release trigger](../../../.github/workflows/release.yml) manual. Its
  [rollback](../../../deploy/README.md#after-a-failure) handles application images.
- **Database recovery.** The recovery host schedules nightly backup verification at
  01:15 UTC and a separate Sunday drill at 07:15 UTC. A nightly dump alone cannot
  meet the five-minute loss limit. Verify point-in-time recovery separately.
  Automate checks on an isolated target and present the measured recovery point,
  journal verification and smoke results to the owner. The [recovery gate](../../../deploy/recovery/README.md#recovery-gate)
  reserves production cutover for the owner. Include detection and approval time in
  the four-hour objective. An unavailable owner can still delay readmission even
  with a technical backup.

### Automation and human response

**Q32 · Confirmed 2026-12-30.** Minimize manual recovery work and keep the alert
path independent of AI. Page the owner first 24/7. Contact the technical backup
only after 30 minutes without owner acknowledgement. Keep the Q28 phone exception
and owner-only cutover approval. The backup's emergency role and permissions remain
subject to [OPS-01](launch-remediation.md#ops-01).

**Recovery boundaries.**

- **Process failure.** Use bounded restarts for eligible failed services and verify
  actual reads, write safety and worker progress. A rejected release can use the
  [existing image rollback](../../../deploy/README.md#after-a-failure). Preserve
  the database. Test a shared dependency outage to prevent a restart loop.
- **Database host failure.** A healthy synchronized replica may allow failover.
  [Yandex Cloud documents](https://yandex.cloud/en/docs/managed-postgresql/concepts/high-availability)
  automatic failover for replicated clusters. Check cost, synchronization, fencing,
  application reconnection and compatibility with owner approval before selection.
  No automatic production promotion is authorized. A replica can also replicate
  an unwanted write.
- **Data loss or corruption.** Identify a safe [PostgreSQL recovery point](https://www.postgresql.org/docs/17/continuous-archiving.html).
  Isolate the source and restore into a separate private target. Automate validation,
  erasure replay, both rebuilds and evidence collection under [REC-01](launch-remediation.md#rec-01).
  Present the last recovered commit, possible loss, checks and time remaining.
  Require owner approval before switching traffic. The scheduled [verification jobs](../../../deploy/recovery/README.md#recovery-gate)
  discard their scratch target. Their success does not restore production.

**Optional AI assistance.** Start with a deterministic incident summary, including
timestamps, attempted actions, observed health and the next runbook step. This adds
no model subscription or inference dependency. If manual diagnosis still costs time,
evaluate an adviser on synthetic incident replays. Use only approved redacted signals,
treat log text as untrusted and compare suggestions with known outcomes. Give the
model no credentials, command execution, acknowledgement, alert suppression, spending
or cutover authority. Test incorrect advice and model outages. Require the same alerts,
checks and recovery actions with AI absent. See [OWASP guidance on excessive agency](https://genai.owasp.org/llm2026/llm032026-excessive-agency/).
Do not count advisory AI as staffing or repurpose the shadow moderation models.
Price any optional model separately before adoption. The fraction of incidents that
can be resolved automatically is unknown. Record it by failure type in drills and
later from real incidents.

### Emergency administration

**Q26 · 2026-12-30.** The owner will select a technically capable backup administrator
before launch. Grant only temporary, restricted, audited emergency privileges. The
owner alone can approve production database cutover. The correspondence backup role
carries no administrative access.

**Proposed implementation.** Prefer a named identity with MFA and no standing
privileges. Predefine the allowed actions with the owner so an urgent response can
start while the owner is unreachable. Candidate actions include inspecting redacted
health data and invoking a tested restart of an eligible service. Permit isolated
recovery preparation only through a separately approved procedure. Exclude general
host administration, credential sharing and access to change the database target,
redirect production traffic or modify audit records. Verify effective permissions
across the hosting panel, deployment runner and recovery tools.

Compare provider support for automatic expiry, session termination and protected
audit export. Price required features, log retention and notifications before crediting
coverage. If the panel only grants broad rights, evaluate a small set of predefined
operations under a separate identity. Keep access disabled until [OPS-01](launch-remediation.md#ops-01)
passes. Design reference checked 2026-12-30, [NIST SP 800-53 Rev. 5](https://nvlpubs.nist.gov/nistpubs/SpecialPublications/NIST.SP.800-53r5.pdf),
controls AC-2(2), AC-6(9) and AU-9.

### Overnight coverage

**Q32 supersedes Q27.** Critical technical push notifications and backup email go
to the owner at all hours. Keep nonurgent tickets quiet overnight. Verify the
backup can respond after a missed acknowledgement, including overnight, without
requiring the owner to activate previously approved emergency procedures.

The [current alert route](../../../deploy/observability/alertmanager.yml) sends to
one webhook and repeats after four hours. The file defines no human
acknowledgement escalation. A repeat at the recovery deadline would be too late.
Test a receiver with owner-first routing, explicit acknowledgement and a separate fallback
path. See [OBS-02](launch-remediation.md#obs-02). Include any paging fees in Q01.

**Q28 phone limit retained.** After escalation the backup may call the owner
overnight only if explicit owner approval is needed and waiting would jeopardize recovery within
four hours. A failed automatic restart or a missed alert acknowledgement alone does
not trigger a call to the owner.

Calculate the latest safe call time from the outage start plus four hours, less the
rehearsed time needed to reach the owner, confirm the decision, complete remaining
checks and admit traffic, including a safety margin. If the latest safe call time
precedes backup eligibility, record a recovery gap. Never page the backup early.
For a 02:00 outage the deadline remains 06:00. Use the actual remaining
work to decide when to call. Record the decision separately from call receipt.
Without explicit approval the restored database stays isolated.

### Critical technical alerts

**Q32 · 2026-12-30.** At detection start the applicable [bounded recovery procedure](launch-remediation.md#auto-01)
immediately. Dispatch push and independent email in parallel without waiting for
recovery to finish. The owner has 30 minutes from first dispatch to acknowledge.
A retry, recovery attempt or channel failure must preserve that deadline. Record
the outage onset separately because detection and dispatch delays count towards
the four-hour recovery objective.

Require explicit owner acknowledgement. Page the technical backup at 30 minutes
only if missing. A delivery receipt, an automated fix and an acknowledgement
are separate events. The [Alertmanager repeat interval](https://prometheus.io/docs/alerting/latest/configuration/)
controls notification repeats. Track acknowledgement at the incident receiver
independently of that interval. Keep the timer and fallback operational if either
the origin or the ntfy host is down. Check cost and reliability under [OBS-03](launch-remediation.md#obs-03).

If an outage starts at 02:00 and dispatch occurs at 02:03, the backup becomes
eligible at 02:33. At most 3 h 27 min then remain for the four-hour objective.
An owner acknowledgement prevents the backup page and grants no cutover authority.
Track moderation and legal time limits separately from this technical response target.

### Alert delivery options

**Q29 and Q32 · Confirmed 2026-12-30.** Send critical technical alerts to the owner
by mobile push and email. Keep tickets quiet overnight. Assess [open-source ntfy](https://ntfy.sh/)
on whichever existing Beget VPS has more measured headroom and better isolation.
Estimated incremental software and rental cost is USD 0 per month and USD 0 per year
if reuse passes the [shared host checks](#existing-services) without a plan upgrade.
Price any extra relay, mailbox, storage and transfer separately. No host inspected.

**Proposed delivery path.** [Alertmanager](https://prometheus.io/docs/alerting/latest/configuration/)
supports email and webhooks. Send the email copy independently of ntfy so a crashed
push service cannot suppress fallback. Send eligible escalations to the backup's
own verified address. Keep the owner's correspondence mailbox private.
Keep an independent external alert route if Beget or the origin is down. Neither
Beget city fulfils the international monitoring requirement.

The [ntfy publisher](https://docs.ntfy.sh/publish/) supports an Alertmanager template.
Inspect the payload before sending it to the shared host. Prefer filtering at source
to allow only severity, service label, state and an opaque incident reference.
If the built-in integration cannot keep raw annotations and internal URLs private,
use a small relay outside the shared host. Require HTTPS, [deny anonymous access](https://docs.ntfy.sh/config/)
and isolate publisher and subscriber credentials per role. Limit cached data and
avoid recording tokens, user content or approval links. Route acknowledgement
through the incident receiver. A successful publish proves no human receipt.

**Phone and network checks · 2026-12-30.**

- [Android instant delivery](https://docs.ntfy.sh/subscribe/phone/) uses a persistent
  foreground service for a self-hosted instance. [ntfy documents](https://docs.ntfy.sh/config/)
  that this path avoids Firebase Cloud Messaging. Test power saving and background
  restrictions on the actual device.
- With the standard iOS app, fast delivery uses an upstream poll request through
  ntfy.sh and Firebase/APNs. The phone fetches the content from the private instance.
  Without the upstream, delivery can take hours. Review metadata, dependencies and
  observed delays before relying on this path.
- [MTS](https://moskva.mts.ru/personal/belyj-spisok-servisov) and
  [Beeline](https://spb.beeline.ru/whitelist-unlock/) describe selective mobile access
  during temporary restrictions. A domestic VPS alone cannot guarantee reachability.
  Push and email on the same offline phone can both fail. Verify the alternate
  responder path during a data outage under [OBS-02](launch-remediation.md#obs-02).
  No live Russian delivery result is available.

### Notification placement

**Q79 · Delegated choice · 2026-12-31.** Pilot ntfy on the less busy
Beget VPS after isolation checks. Prefer the other city from the origin
when capacity is comparable. Keep both projects running. Leave the second
VPS available for an optional domestic cross-check. Do not expose private
metrics, grant access to either project or place database keys on the relay.

| Placement          | Incremental rent | What happens during an outage                                                                                                            |
| ------------------ | ---------------: | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Development PC     |            USD 0 | Sleep, power loss or a home connection failure stops delivery. Use for simulations only.                                                 |
| Application VPS    | USD 0 if it fits | The same reboot, host loss or memory pressure can silence push. Keep only the origin collector and outbound alert sender here.           |
| Existing Beget VPS | USD 0 if it fits | Can still deliver during origin loss. A Beget outage or another project's peak can disable it. Require independent email and escalation. |

**Traffic estimate.** At 100 redacted deliveries per day including retries
and clears, 4 KiB each for 31 days is 12.1 MiB per hop before transport
overhead. This is a sizing example. The [external probe](../../../deploy/observability/external-prometheus.yml)
checks two targets every 30 seconds, or 178,560 requests in 31 days.
At 16 KiB per response on average that is 2.72 GiB before overhead.
Record actual transfer and memory for ntfy, Prometheus, Blackbox and
Alertmanager separately. The [uptime stack](../../../deploy/compose.uptime.yml)
currently declares no resource limits. A small message body says little
about the cost of retaining metrics.

**Pilot design.** Route origin alerts and independent probe failures to a
receiver outside the application and Beget providers. Keep dispatch time,
authenticated acknowledgement and the Q32 deadline there. Send email
directly and publish only redacted metadata to ntfy over authenticated
HTTPS in parallel. Never require the phone to reach the failed application
to acknowledge. The [current webhook](../../../deploy/observability/alertmanager.yml)
supports a single destination. Filtering, delivery and the timer still
need proof. Use a short tested cache for the [iPhone fetch](https://docs.ntfy.sh/config/#ios-instant-notifications),
deny anonymous access and disable attachments. Keep a direct independent
owner alert on receiver failure. Test loss of the receiver during a pending
incident under [OBS-03](launch-remediation.md#obs-03).

Use the Beget probe stack only with an origin outside Beget. Retain
[independent overseas checks](#monitoring-locations) of the website,
relay and receiver. [HetrixTools](https://hetrixtools.com/pricing/uptime-monitor/)
lists webhooks on all plans. Check authenticated delivery, independent
email and missed heartbeat detection before relying on it. If the origin
is also at Beget, move external monitoring and push to another provider
and reassess shared failures.

**Price test.** First qualify any included incident receiver against Q32.
For a separate receiver only, [FirstVDS SSD Прогрев 10.0](https://firstvds.ru/docs/tariffs.html)
lists one CPU, 1 GB RAM, 15 GB SSD, IPv4 and 100 Mbit/s at ₽299/month
(USD 3.60, USD 43.23/year). Require a different provider from the origin,
verify Russian location, ordinary billing, tax, patching, capacity and
recovery. One small VPS alone does not assure durable escalation.

Adding ₽299 to the [partial HOSTKEY estimate](#database-management-options)
gives ₽2,766.70 (USD 33.33) normally, ₽4,546.70 (USD 54.78) with renewal
and ₽34,980.40 (USD 421.44) in a renewal year. A tested independent
receiver could justify the higher ceiling in that month. Only ₽433.47
remains then at USD 60, before the edge, erasure stores, standby, drills,
mail usage, CI, extra traffic and fees. No configuration is yet qualified.

### iPhone alert channel

**Q30 · 2026-12-30.** The owner uses an iPhone 13 Pro Max. Test self-hosted ntfy
first and send a separate email copy at dispatch. Keep Telegram as a comparison
candidate. Select one primary route after [OBS-02](launch-remediation.md#obs-02).
The choice below reflects documented dependencies and reported network conditions.
No delivery speed has been measured on the owner's phone.

| Factor                   | Self-hosted ntfy on Beget                                                                                                                                      | Telegram bot                                                                                                                                                                                                          |
| ------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Incremental cost         | [Free iOS app](https://apps.apple.com/ru/app/ntfy/id1625396347). Estimate USD 0 monthly if existing capacity and upstream limits suffice.                      | [Free bot platform](https://core.telegram.org/bots) for ordinary low-volume use. No dedicated relay host needed for the native integration.                                                                           |
| Operations               | Maintain TLS, access controls, updates and availability of the VPS.                                                                                            | [Alertmanager](https://prometheus.io/docs/alerting/latest/configuration/) has a Telegram receiver. Protect the bot token and restrict recipients. Verify the pinned release.                                          |
| Data handling            | The [iOS relay](https://docs.ntfy.sh/config/#ios-instant-notifications) receives the message ID and hashed topic URL. The phone retrieves the body from Beget. | The Bot API receives the alert text. [Telegram stores cloud chats](https://telegram.org/privacy?setln=en). Use only minimal operational metadata.                                                                     |
| Russian network exposure | Verify both the foreign wake-up path and the phone's connection to Beget. Loss of either can delay display.                                                    | [Interfax reported regulator restrictions](https://m.interfax.ru/1072012) and [TASS reported throttling in November 2026](https://tass.ru/info/28322257). Verify API submission and actual phone delivery separately. |

Prefer ntfy for control over alert contents and separation from personal messaging.
The [standard ntfy iOS delivery path](https://docs.ntfy.sh/config/#ios-instant-notifications)
and [Telegram push](https://core.telegram.org/api/push-updates) both use Apple Push
Notification service. Running both on one phone leaves shared device and network
risks. Email sent independently of Beget should also be accessible on another device.
Check the installed iOS version and [Focus settings](https://support.apple.com/guide/iphone/iph21d43af5b/ios).
Test locked-screen delivery to the owner day and night. Verify the backup receives
only eligible escalations. Keep exceptional approval calls under Q28 separate.

### Audience and demand

**Q09 · 2026-12-29.** Size initial service for 500–1,000 monthly users, including
anonymous readers, with a path to 10,000 using the same architecture. These estimates
use [plan 09](09-read-scalability.md#capacity-model) and [plan 08](08-ai-moderation.md#sizing).
They describe demand under assumptions. Q14 sets the initial written contribution workload
separately. The older field and write estimates below are for comparison only. Sustainable
throughput remains unproved.

| Monthly users | Daily users | Writes/day | Texts for screening/day | API calls/day including traffic allowance | Modelled peak calls/s |
| ------------: | ----------: | ---------: | ----------------------: | ----------------------------------------: | --------------------: |
|           500 |          75 |         49 |                   11–56 |                                     3,750 |                  0.22 |
|         1,000 |         150 |         98 |                  23–113 |                                     7,500 |                  0.43 |
|        10,000 |       1,500 |        975 |               225–1,125 |                                    75,000 |                  4.34 |

Assume 15% daily participation, 0.65 writes and 0.15–0.75 texts per daily user. A write
can be a vote or contain multiple text fields. Count 25 API calls per daily user, then
allow an equal amount for crawlers and other traffic without counting anonymous users
twice. Use five times the daily mean for the ordinary peak and assume no CDN savings.
Short publicity bursts can exceed this estimate. Revisit the volume and traffic mix with
aggregate observations. Keep both models in shadow with `judge_all`.

Keep the application image, dedicated worker and PostgreSQL. Correct query and lock
bottlenecks first. Compare the same workloads at both audience levels, then test larger
allocations or additional API instances behind a draining load balancer if needed. Require
the [game-day closure tests](game-day.md#open-issues), including the 200-vote burst,
regardless of audience. Verify cost and failover separately at each size.

### Written contributions

**Q14 · 2026-12-29.** Use up to 50 written submissions per day initially and 250 per day
for stress testing. That is 1,500 and 7,500 submissions respectively over 30 days at those
rates. Count one submitted idea, revision, comment, argument, claim or evidence item once.
Keep votes and other non-text writes in the database workload. Do not treat 50 as a quota.

The [field coverage test](../../../apps/api/test/visibility.test.ts) checks one pending job
per registered field. On [game day](game-day.md#failure-drills), three synthetic ideas
generated 15 jobs and 54 shadow assessments. With the same five-job mix, 50 submissions
would generate 250 jobs and 250 submissions would generate 1,250 jobs. This example is
neither an upper bound nor a measured daily traffic mix. Count actual model calls separately.

Use [CAP-01](launch-remediation.md#cap-01) for capacity evidence. After launch compare weekly
aggregate submissions, jobs per submission, burst rates, queue age and resource peaks with
these assumptions. Recalculate costs and rerun the measured workload if volumes or the
mix change materially. Keep user text and identifiers out of sizing reports.

### Metric freshness and write latency

**Q77 · A selected 2026-12-31.** [Step 39 on 2026-12-26](game-day.md#growth-measurement)
tested `d2fbc17` with 100,000 ideas and 200,000 accounts. This growth
fixture is larger than Q09's initial user base. It supplies regression
targets. Use Q09 and Q10 for launch demand. No new load test during planning.

- **GD-01 and GD-02.** Browse p95 was 5,008.3 ms. All 24 failures among
  324 requests were timeline responses. Search p95 was 4,939.3 ms for
  60 queries. Investigate these read paths independently of write changes.
- **GD-03 and GD-04.** The 60 signed-in writes reached 1,960.4 ms p95
  against 250 ms. During 200 concurrent votes on one idea, p95 approached
  60 seconds and readiness failed twice. Only 22 timely successes reached
  clients. The [launch review](launch-readiness.md) records 40 committed
  after drain. A timeout can leave the voter unsure whether to retry.
  The earlier [Step 30 measurements](09-read-scalability.md) identified
  synchronous recomputation and lock waits as major costs.

At `447913f` the [reference deployment](../../../deploy/compose.production.yml)
uses a worker but leaves the [refresh setting](../../../apps/api/src/config.ts)
at synchronous. The [existing alternative](../../../apps/api/src/modules/metrics/service.ts)
allows many changes on one idea to share a pending recomputation. The
[write path](../../../apps/api/src/modules/signals/service.ts) commits a
stance or evaluation and its activity with that refresh request. It returns
the member's own choice immediately. Public counts and rating summaries
can lag. A new idea can initially have no computed signals.

- **A · Allow queued aggregate refresh after proof, selected.** Target
  p95 under two seconds from commit to updated aggregate at the origin,
  measured per affected write even when several share one refresh.
  Keep actual contributions, personal state, access, moderation and
  visibility decisions immediate. Reuse the dedicated worker. Test queue
  delay, contention, failure recovery and capacity before adoption.
- **B · Require synchronous aggregate refresh.** Totals update within the
  write transaction. Optimize computation and locking within that tighter
  constraint. More capacity may be needed. No price or performance
  improvement established for either option.

The [Step 5 light test](02-background-jobs.md) on 2026-11-25 measured 299 ms p95 from
response to visible attention over 20 changes. It cannot establish the
commit-to-visibility budget under contention. [Ranked lists](../../../apps/api/src/modules/metrics/rankings.ts)
reuse a generation for up to one minute and keep pagination stable for
up to ten minutes. Measure list ordering and client cache delays separately.
Use [PERF-W1](launch-remediation.md#perf-w1) before buying additional capacity.

### Publicity spikes

**Q10 · 2026-12-29.** The owner set a target of 100 simultaneous readers within USD 50
per month and requested stress tests above that level. The [existing browse scenario](../../../load/scenarios.js)
uses three virtual users with nine API calls per iteration. Its 200-user scenario tests
votes on one idea. Neither demonstrates the reader target.

**Proposed test · plans 09 A and 10 F.** Preserve the reference scenarios. On an isolated
fixture, stagger 100 anonymous readers over 60 seconds and hold for ten minutes. Schedule
one nine-call browse sequence per reader every 30 seconds, about 30 requests/s at steady
state. Record missed starts as well as completions. Separately replay 100 arrivals at one
shared idea over ten seconds. These timings are test assumptions. Use the same fixture,
quotas, schedule and hardware before and after each correction. Report cold and warm runs,
edge and origin counts, throttling and per-route failures. Check full page loading separately.

At 100 readers require all scheduled journeys to complete, read p95 ≤150 ms at the origin,
errors below 0.1% and continuous readiness. First test without shared cache. Repeat through
the selected edge after isolation and purge verification. On isolated infrastructure step
up to 150 and 200 readers, stopping on sustained failure or resource exhaustion. Record the
first missed budget, queue age and time to recover at 100 readers without manual intervention.
Higher loads explore limits and imply no commitment to provision extra capacity.

### Cost checks

Public prices checked 2026-12-29 in USD. These examples test the budget. They do not establish
eligibility, local tax, currency fees, renewal price or a complete operating cost.
After Q02, treat the foreign examples below as price comparisons only.

| Illustrative input  |     Monthly | Basis                                                                                                                                                                                                                    |
| ------------------- | ----------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| One 24 GB host      | From $23.37 | [OVHcloud worldwide VPS-4](https://www.ovhcloud.com/en/vps/), 8 vCores, 200 GB NVMe, weekly backup. Check regional traffic limits and commitment at checkout.                                                            |
| Independent storage |      ~$3.48 | [Backblaze B2](https://www.backblaze.com/cloud-storage/pricing) at $6.95/TB per 30 days for an assumed 0.5 TB average, before free allowance. Egress above 3× average storage costs $0.01/GB.                            |
| Partial subtotal    |     ~$26.85 | Leaves ~$23.15 for all other costs, including database if external, redundancy, independent journal, recovery tests, domain, DNS, protection, mail, external alerts, CI, registry, taxes and fees. None is assumed free. |

The storage assumption would cover 42 captures averaging about 11.9 GB each before versions,
overlap and other objects. Measure compressed dump size, daily changes, restore downloads and
scratch space. Use [Q74](#backup-retention-comparison) for launch sizing. A weekly host backup alone cannot meet
the five-minute loss objective.

For comparison, [DigitalOcean PostgreSQL Standard](https://www.digitalocean.com/pricing/managed-databases)
lists 2 vCPUs, 4 GiB and 60 GiB at $60.90 monthly. Its
[seven-day restore window](https://docs.digitalocean.com/products/databases/postgresql/details/features/)
also falls short of the [14-day recovery requirement](../../../deploy/README.md#before-the-first-release).
This rules out that example. It does not establish a market minimum.

### What must be proved

- The [reference services](../../../deploy/compose.production.yml) have memory limits totalling
  8.75 GiB for two classifiers, API, worker and Caddy, excluding PostgreSQL, monitoring and
  the operating system. Limits are not measured demand. The [game day](game-day.md#candidate-and-isolation)
  on `d2fbc17` measured separate peaks of about 1.74 and 5 GiB including cache. The judge hit
  its limit. Test distinct texts with CPU inference and resource isolation before sizing.
- A single host running PostgreSQL as well would share its failure domain with the application.
  Under Q78 self-management requires automated maintenance,
  continuous off-host recovery records, independent erasure receipts and measured restoration.
  Keep the approved five-minute loss and four-hour recovery limits, three weekly passes and
  failover evidence in scope.
- Investigate query latency and voting contention before paying for more compute. Price
  all four scenarios after establishing constraints. Aim for $40 or less in routine monthly
  charges to leave $10 headroom. This is a planning target only. Require spending controls
  and check peak bills including annual renewals before declaring a fit.

## Hosting geography

**Owner direction · 2026-12-29.** Use a Russian primary server and database for worldwide
public access, with independent international monitoring. The owner will operate personally.
Exclude business-only offers from the individual budget. Require monitoring outside the
origin provider that can report an outage even when the Russian host is unreachable.

**Proposed layout.** Keep the API, worker, PostgreSQL, private inference and data collection in
one region. Price independent encrypted backups and erasure receipts with a second domestic
provider or region. Keep separate credentials and verify the journal's storage semantics.
Use a portable domain, independent external probes and globally reachable HTTPS. No region,
provider or production configuration has passed verification.

| Placement             | Benefit                                                                                     | Limitation and decision                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Russian origin        | Simplifies domestic collection and administration under the current single-database design. | Foreign readers and crawlers can encounter slow or failed responses. Test this first.                                                                                                                  |
| Foreign origin        | Keeps many international readers off cross-border routes into Russia.                       | Risks domestic administration and user access. Foreign-only collection is unresolved for Russian citizens. Reconsider only after legal and provider review.                                            |
| Split public delivery | Static assets can load closer to distant readers.                                           | A foreign proxy can receive IP addresses and cookies. It cannot repair a failed live API path. Verify transfers and regional access. Keep shared HTML and API caching off throughout launch under Q80. |

### Public delivery options

**Q80 · A selected 2026-12-31.** Limit the content delivery network (CDN)
cache to verified versioned scripts, styles and fonts at launch. Keep
HTML, previews, sitemaps and all API responses live at the origin. Retain
[real staging purge and isolation tests](launch-remediation.md#edge-01),
flood protection and traffic limits. Assume zero CDN reduction in origin
API demand at [100 simultaneous readers](#publicity-spikes). A proxy can
still receive IP addresses and credentials on bypassed routes. Review
its processing separately.

**Why explicit bypass matters.** The [contract](../../../packages/contracts/src/endpoints.ts)
allows 30 seconds in shared caches and another 30 of stale revalidation
for public content. [Page and API middleware](../../../apps/api/src/http/cache.ts)
apply public rules to eligible anonymous responses. Configure bypass
before lookup and storage regardless of these headers. Preserve v1 and
browser semantics. Test the effective policy at every provider tier.

**International measurement plan.** Reuse the [browser audit routes](../../../audit/e2e/performance.spec.ts)
and [regional matrix](#reachability-and-eligibility). On the same release,
fixtures, networks and device profiles compare a protected origin baseline
with static-only delivery. Separate cold and repeat visits, peak and quiet
periods. Record sample counts, errors, incomplete pages, asset hit ratios,
bytes, p75 largest contentful paint (LCP), p95 first byte and p95 API
time per region. Repeat after launch with synthetic probes. Do not infer
international speed from the [local audit](13-public-web.md) or collect
visitor identifiers for this comparison.

**Later review only.** Investigate repeated regional p75 LCP above
2.5 seconds as a proposed diagnostic trigger using the [Web Vitals
guidance](https://web.dev/articles/defining-core-web-vitals-thresholds).
Preserve the existing local budgets and origin latency tests separately.
Consider an anonymous cache trial only if repeated public reads explain
the delay after query and network fixes. Compare against static-only on
the same workload. Require a reproducible gain, no private or stale
responses, verified hide and restore, Q77 freshness and a new scope
decision before changing public behaviour. Never share signed-in reads.

**Price comparison.** [Timeweb Cloud](https://timeweb.cloud/docs/cdn/billing)
lists ₽1 per resource plus ₽300 monthly prepaid for 250 GB. One resource
costs ₽301 (USD 3.63 monthly, USD 43.52 annually) for either scope before
overages. Extra traffic is ₽0.60/GB and requests above one billion per
account cost ₽1.50 per 10,000. Confirm taxes, customer eligibility and
actual regions. The [traffic limit](https://timeweb.cloud/docs/cdn/limit)
suspends service by calendar month while the package renews on its billing
date. Test alerts and a protected fallback before reaching the limit.
Verify separate request caps and price [DDoS protection](https://timeweb.cloud/services/cdn)
independently. The registrar choice does not select this CDN.

Adding that resource to the [receiver example](#notification-placement)
gives ₽3,067.70 normally, ₽4,847.70 (USD 58.40) at renewal and ₽38,592.40
(USD 464.95) in a renewal year. Only ₽132.47 (USD 1.60) remains in the
peak month under Q79 before the other exclusions. Do not approve the
stack on this subtotal. Include a separate staging package when needed.

Timeweb documents [path clearing](https://timeweb.cloud/docs/cdn/clear)
and [stale replay during outages](https://timeweb.cloud/docs/cdn/settings/cache).
Disable stale replay for moderated material. Verify API entitlement,
purge confirmation and credential bypass. For comparison, [Yandex Cloud CDN](https://yandex.cloud/ru/docs/cdn/concepts/limits)
lists one purge request per minute and ten paths per request. A single
[name redaction](../../../apps/api/src/modules/moderation/cache-purge.ts)
can submit 400 paths for 200 ideas in one batch. At those limits,
40 separate path requests cannot finish inside the [five-second bridge
timeout](../../../apps/api/src/modules/moderation/http-cache-purger.ts).
Test a confirmed broader purge or reject that path. Never mark a queued
request complete solely on submission.

### Frontend source distribution

**WEB-01 follow-up · 2026-12-31 UTC.** The [corrected builds](10-deployment-and-operations.md#web-01)
disable maps. The comparison below predates the fix. See [WEB-R1](launch-risks.md#web-r1)
for confirmed exposure and outstanding owner decisions.

**Q81 · A selected 2026-12-31.** At `b6452de` the
[web build](../../../apps/web/vite.config.ts) enables production source
maps. The [runtime image](../../../Dockerfile) copies the whole web output.
The [server](../../../apps/api/src/http/web.ts) serves files under
`/assets/` with a one-year immutable lifetime, including maps. The
[release image](../../../deploy/Dockerfile.release) also copies the
other release's assets. A CDN exclusion alone leaves origin access.
No live site or published image was tested.

From `apps/web` on Node 24.16.0 and Vite 8.3.8, call Vite's `build`
with `build.write: false`. Use the existing configuration, then override
only `build.sourcemap`. Count map assets, external JS references and
distinct map sources resolving inside `apps/web/src` whose embedded
UTF-8 text matches the local file exactly. All runs emitted 114 JS,
28 CSS and 21 font files. Raw map bytes are separate from routine page
transfer. No build output was replaced.

| Mode     | Map files | Map bytes | JS references | Exact source files |
| -------- | --------: | --------: | ------------: | -----------------: |
| Baseline |        73 | 4,318,079 |            73 |                120 |
| Hidden   |        73 | 4,318,079 |             0 |                120 |
| Disabled |         0 |         0 |             0 |                  0 |

Both map-producing builds embedded content in 66 maps. In 51 maps
at least one frontend file matched exactly. [Vite's hidden mode](https://vite.dev/config/build-options.html#build-sourcemap)
only removes references. [Browser debugging](https://developer.chrome.com/docs/devtools/javascript/source-maps)
can use the original source when maps are available.

Keep original source private. Exclude maps from all public builds.
Retain local debugging with no extra hosting charge. Verify a local
breakpoint resolves to the original component. If ever needed for a
specific incident, use a separate private build for [manual debugging](https://developer.chrome.com/docs/devtools/developer-resources).
Compiled browser code remains readable. The [release script](../../../deploy/release.mjs)
combines both images in each direction. [WEB-01](launch-remediation.md#web-01)
must reject an unsafe older input even when the candidate is clean.
The licence and repository publication decision remains open.

### Build and registry costs

**2026-12-31 · Cost evidence only.** Use a private repository scenario
without changing visibility. [Run 33](https://github.com/GwynbleiddRU/ideaproxima/actions/runs/52041749282)
on `6a3d889` has nine executed jobs. Subtract the first timestamp from
the last in each job log and round each interval up to a minute.
Security used about 1 minute, PostgreSQL 2, the two checks 3 each,
Chromium 5, Firefox 20, WebKit 7, phone WebKit 4 and the stack 8.
That gives **53 estimated runner-minutes**. This excludes unlogged
time. Recovery failed before image scanning, artifact upload and
publication. Measure a successful run and compare the actual usage report.

[GitHub Free](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
lists USD 12 included monthly compute, 500 MB artifact storage and
10 GB cache per repository. [Standard Linux x64](https://docs.github.com/en/billing/reference/actions-runner-pricing)
at USD 0.006 per rounded job-minute gives 2,000 equivalent minutes if
the full allowance is available. Model 65 minutes per complete run plus
100 monthly minutes for retries and scheduled jobs. With the full allowance:

| Runs/month | Minutes | Compute overage/month | Annualized |
| ---------: | ------: | --------------------: | ---------: |
|         20 |   1,400 |                 USD 0 |      USD 0 |
|         40 |   2,700 |              USD 4.20 |  USD 50.40 |

These are assumptions. At 20 runs with no remaining compute allowance,
the same usage costs USD 8.40 before fees. Count push and pull request
runs separately. Check actual plan, other projects, access from Russia,
payment eligibility, tax and [spending stops](https://docs.github.com/en/billing/how-tos/set-up-budgets).
Default to no paid overage. If blocked, pause optional runs and keep the
required checks intact. No publication or billing change authorized.

[CI](../../../.github/workflows/ci.yml) retains the candidate archive
and SBOM for one day and failed browser artifacts for seven. Measure
actual stored size and hours. For example, 20 uploads of 300 MB each
held 24 hours average 200 MB over 30 days before failure artifacts and
other usage. [GitHub Container Registry](https://docs.github.com/en/billing/concepts/product-billing/github-packages)
currently lists image storage and bandwidth as free. Recheck registry
access, package privacy and rates before selection. Price the self-hosted
release runner and host transfer separately. Keep it isolated from
untrusted change builds and both shared Beget projects.

### Reachability and eligibility

[Selectel](https://docs.selectel.ru/en/dedicated/troubleshooting/tspu/) documents intermittent
and persistent cross-border HTTPS problems even when simple connectivity checks succeed.
One [operator report](https://jsvar.com/en/blog/russia-website-hosting-tspu-googlebot) describes
failed international requests and crawling after moving to Russia. Its sample cannot establish
a worldwide failure rate. In the other direction,
[Cloudflare](https://developers.cloudflare.com/support/troubleshooting/general-troubleshooting/service-disruption/)
reports transfers stalling around 16 KB per connection on affected Russian networks.
Avoid depending solely on that proxy. No Ideaproxima address was tested.

On separately authorized staging, compare actual candidates using the same synthetic archive
from Russia (fixed and mobile), Europe, North America, East and South Asia, Latin America
and Africa. Record network, time, DNS, TLS, complete asset hashes, page render, search,
sign-in, write/readback and crawler access to robots, sitemap and previews. Include the
operator console and recovery path from Russia. Repeat over peak and quiet hours, inspect
per-region failures and p95s and reject persistent regional failures. Keep origin benchmarks
separate from international round trips. Do not infer monthly availability from a short test.

An issuer country does not establish a customer's place of business. For example,
[AWS announced a restriction on new Russia-based accounts](https://www.aboutamazon.com/news/aws/updates-to-amazons-retail-entertainment-and-aws-businesses-in-russia-and-belarus).
Verify current eligibility, sanctions, billing details, renewal, support and export access
for the actual operator with each supplier. The Armenian card alone proves none of these.

### Legal review before collecting real data

**Q52 · 2026-12-30.** Codex performs the pre-launch assessment. Independent
human legal review is optional after launch and carries no committed fee.
The [service classification review](launch-legal-review.md#initial-website-review)
may affect the retention schedule and technical requirements. Reprice
them against the [monthly budget](#conditional-budget) before confirming feasibility.

- [152-FZ Article 18(5)](https://www.consultant.ru/document/cons_doc_LAW_61801/cbf4e15b7c330f9372e876cdf2bc928bad7950ef/)
  restricts specified database operations abroad when collecting Russian citizens' personal
  data, subject to statutory exceptions. See also the [official explanation](https://epp.genproc.gov.ru/ru/proc_68/activity/legal-education/explain/e5648145/).
  [Registration](../../../packages/contracts/src/requests.ts) and [accounts](../../../apps/api/src/db/schema/people.ts)
  have no citizenship field. Language and IP cannot establish citizenship. Use a common
  collection location pending assessment. Avoid collecting new identity data just for routing.
- Assess processing notice under [Article 22](https://www.consultant.ru/document/cons_doc_LAW_61801/d996966e22e1320c9de1ab82d9f6be12c3d9d765/)
  and separately assess prior notice and other conditions for cross-border transfers under
  [Article 12](https://www.consultant.ru/document/cons_doc_LAW_61801/e4ebbe1780de623c7cf32a59ca82a7bb523a25dd/).
  Map public attribution, mail, OAuth, support, CDN, telemetry, backups and remote access.
  Keep foreign processing of personal data out of the default design pending review.
- [149-FZ Article 8(10)](https://www.consultant.ru/document/cons_doc_LAW_61798/78b773a28f3ad19eb234697b20ab1d48c09f748a/)
  concerns certain Russian owners and users located in Russia. Review local authentication
  and each configured provider before activation. Residence alone does not establish
  citizenship. Check obligations in target markets separately and document the basis.
- [Article 10.2-2](https://www.consultant.ru/document/cons_doc_LAW_61798/2a69c627d62738291fe0a0fd4c1253385e730784/)
  addresses recommendations based on processing user preferences. Distinguish explicit
  [language filters](../../user/user-guide.md) and archive-wide rankings from features
  that analyse personal preferences. Request a scope assessment for the actual flows.
  The [Moscow prosecutor's explanation](https://epp.genproc.gov.ru/ru/proc_77/activity/legal-education/about-law/e8698102/)
  discusses enforcement for authentication and recommendation rules. Neither applicability
  nor an exemption follows from personal funding. See [LEG-01](launch-remediation.md#leg-01).

### Sign-in deployment options

**Q53 · 2026-12-30.** The [scenario review](launch-legal-review.md#sign-in-scenarios)
keeps the owner's personal status private. [Provider credentials](../../../apps/api/src/config.ts)
are optional and global. The [provider list](../../../apps/api/src/http/routes/federation.ts)
uses configured clients and PKCE capability. Local registration, password login
and recovery have separate paths. No deployed configuration was changed.

- **One worldwide policy, selected Q54 on 2026-12-30.** Prefer local email
  and password if eligible. Require international signup and recovery without
  a Russian phone number. Investigate [Yandex ID](launch-legal-review.md#yandex-id)
  as an optional provider. Require email verification before account creation.
  Defer Google and GitHub globally at first. No country lookup service or
  citizenship data needed. A single external dependency can exclude users
  or disrupt sign-in. Test international reachability and a compliant
  recovery path before relying on it. If necessary compare a second qualifying
  method. Do not silently relax the open-registration requirement.
- **Additional methods by location, declined.** Keep eligible routes available worldwide
  and consider Google and GitHub only where independently cleared. Requires
  trustworthy coarse location signals and a server-side policy at every step.
  Apply the stricter set on uncertainty. Test travel, mobile networks, stale
  sessions and changed location during callbacks. Avoid retaining location
  history. Account continuity and transfer exposure complicate this option.

No separate provider API fee for the existing local password check. Include
the cost of verification and recovery email under mail. Fees, access terms and
limits of qualifying external services remain unverified. Registration and
recovery frequency drive costs. Written contributions per day do not bound
login events. For a metered route price fixed fees plus billable attempts
including retries, abuse and taxes in the peak month. Do not count unpriced
methods as free in the USD 50 assessment. See [AUTH-01](launch-remediation.md#auth-01).

### Domestic recovery and cost check

[Selectel PostgreSQL](https://docs.selectel.ru/managed-databases/postgresql/backups/) documents
seven days of point-in-time recovery. [Yandex Cloud](https://yandex.cloud/ru/docs/managed-postgresql/concepts/backup)
allows 7–60 days, so investigate 14 or more. Measure WAL upload lag and full recovery.
Retention does not prove a five-minute loss bound.

At the [Bank of Russia reference rate for 2026-12-29](https://www.cbr.ru/currency_base/daily/?UniDbQuery.Posted=True&UniDbQuery.To=29.12.2026)
of RUB 81.9726 per USD, the monthly ceiling is about RUB 4,099 before conversion fees.
One 2-vCPU, 8 GB host at the [published Yandex example rates](https://yandex.cloud/ru/docs/managed-postgresql/pricing)
would cost 720 × (2 × 1.8792 + 8 × 0.5072) = RUB 5,627.52 (about USD 68.65)
for compute alone over 30 days including VAT. This example exceeds the budget. Check smaller
classes and competing services before deciding feasibility. Q78 preserves the recovery window.

### Database management options

**Q78 · A selected 2026-12-31.** The current
[deployment requirement](../../../deploy/README.md#before-the-first-release)
is managed or self-managed PostgreSQL 17 with automated maintenance
and at least 14 days of point-in-time recovery
(PITR). Q74 also requires 30 daily full dumps on independent storage and no monthly
full dumps. The [Bank of Russia reference for 31 December](https://www.cbr.ru/currency_base/daily/?UniDbQuery.Posted=True&UniDbQuery.To=31.12.2026)
is ₽83.0028 per dollar. The USD 50 baseline is ₽4,150.14 before fees. After
[Timeweb renewal](https://timeweb.com/ru/services/domains/prolongation/)
at ₽1,780, that leaves ₽2,370.14 before the [Q79 exception](#conditional-budget). Recheck
actual payment rates. Monthly averaging would conceal the annual charge.

**Managed comparison.** Estimates assume one database host for 720 hours,
without discounts. Prices are illustrative, with VAT where included.

- [Yandex Cloud](https://yandex.cloud/ru/docs/managed-postgresql/concepts/instance-types)
  lists a smaller `c3-c2-m4` (two vCPUs, 4 GB). New fractional b2 clusters
  are unavailable. Applying the [published Ice Lake example rates](https://yandex.cloud/ru/docs/managed-postgresql/pricing)
  to 2 × ₽1.8792 and 4 × ₽0.5072 per hour gives ₽4,166.78 before storage.
  Verify class-specific rates. The documented 8 GB example above costs
  ₽5,627.52 for compute. [PITR supports configurable retention](https://yandex.cloud/ru/docs/managed-postgresql/concepts/backup)
  but archived transactions can lag. Verify the last durable remote commit.
- [Cloud.ru](https://cloud.ru/products/evolution-managed-postgresql)
  advertises PITR. At [published rates including VAT](https://cloud.ru/documents/tariffs/evolution/managed-postgresql)
  a hypothetical 2-vCPU, 4 GB, 20 GB SSD Standard node costs
  720 × (2 × ₽1.49145 + 4 × ₽0.4026 + 20 × ₽0.016836) = ₽3,549.61.
  It leaves ₽600.53 in an ordinary month and exceeds the renewal-month
  allowance alone. Confirm a purchasable shape, version 17, 14-day coverage,
  permissions and individual eligibility. This is not a verified minimum.
- [Beget](https://beget.com/ru/cloud/dbaas) lists PostgreSQL 15 and 16.
  [Selectel](https://docs.selectel.ru/managed-databases/postgresql/backups/)
  documents seven days of PITR. [Timeweb Cloud](https://timeweb.cloud/docs/dbaas/dbaas-manage/backup)
  describes physical backups restored to capture time. These sources do
  not establish the required combination of version and recovery window.

**Self-managed comparison.** A separate managed bill could be avoided
by running PostgreSQL on a Russian VPS. The owner and backup administrator
would own patching, replication, archive integrity, monitoring and recovery.
Colocation adds database contention and simultaneous host loss. Q79
excludes both shared Beget VPSs from database and recovery duties.

For a price sensitivity check, [HOSTKEY vm.medium](https://hostkey.ru/vps/)
lists 6 vCPU, 12 GB, 160 GB SSD, IPv4 and 3 TB at 1 Gbit/s for ₽2,100
monthly. Verify Russian inventory, CPU sharing, IPv4 price, taxes, renewal
and overage before relying on that listing. Twelve GB is tight with the
8.75 GiB reference limits, the judge at its limit, PostgreSQL and the OS.
[FirstVDS SSD Улёт 10.0](https://firstvds.ru/docs/tariffs.html) lists 8 CPUs,
12 GB, 120 GB, one IPv4 and 100 Mbit/s unlimited for ₽2,629. That plus
domain renewal alone is ₽4,409. Confirm location and order terms.

Using HOSTKEY as a **partial estimate**, one [Timeweb Standard mailbox](https://timeweb.com/ru/services/mail/)
at ₽180 and [30 one-GB dumps](#backup-retention-comparison) at ₽68.90
would leave just ₽21.24 in renewal month. For an illustrative 80 GB
total storage footprint (30 GB dumps, 30 GB physical bases, 20 GB
transaction logs), [standard storage](https://yandex.cloud/ru/docs/storage/pricing)
at the example rate is ₽187.70 after one free GB. That gives ₽2,467.70
in a normal month and ₽4,247.70 in renewal month, already USD 51.18.
These are assumptions, not measurements. This excludes standby capacity,
independent erasure stores, traffic, monitoring, transactional mail, CI,
restore drills and fees. Neither example proves a USD 50 public launch.

**Decision scope.** [PostgreSQL 17 continuous archiving](https://www.postgresql.org/docs/17/continuous-archiving.html)
requires physical base backups and a continuous sequence of write-ahead
logs (WAL). A nightly logical dump cannot supply PITR. [Streaming replication](https://www.postgresql.org/docs/17/warm-standby.html)
is asynchronous by default and cannot by itself establish the loss limit.
Test quiet periods, sustained writes and delayed uploads under [DB-01](launch-remediation.md#db-01).

**Operational requirements.** Verify [autovacuum](https://www.postgresql.org/docs/17/routine-vacuuming.html)
under load. Compare [archive statistics](https://www.postgresql.org/docs/17/monitoring-stats.html)
with independent remote checks and timed restores. Track the oldest
acknowledged write missing from remote storage, including quiet periods.
Check maintenance failures, patch readiness, access controls and trained
coverage. Rehearse [fencing the former primary](https://www.postgresql.org/docs/17/warm-standby-failover.html)
to prevent two active writers. Reject automatic production promotion.

Both options preserve PostgreSQL 17, the 14-day recovery window, 30 daily full
dumps, five-minute maximum loss, four-hour recovery, three consecutive
weekly passes, deletion replay, privacy checks and owner-only cutover.
No provider, spending, deployment or residual risk is authorized.

### Backup retention comparison

**Q74 · Confirmed 2026-12-31.** Budget for 30 daily encrypted full dumps
without monthly full copies. At `c4542ef` the local command
`node deploy/recovery/retention.test.mjs` passed. For each UTC date of
2026 at 02:00, pass 400 synthetic names spaced one day apart ending at
that time to [retained](../../../deploy/recovery/archive.mjs). The current
rule keeps 39–41 distinct captures after pruning. Overlap explains the
difference from the conservative 42-copy sizing example.

Using the [Yandex Object Storage pricing example](https://yandex.cloud/ru/docs/storage/pricing)
of ₽2.376 per GB-month including VAT with the first standard GB free,
assume one new 1 GB encrypted dump daily and no other allowance use.
Estimated storage at steady occupancy is ₽30.89 for 14 copies, ₽68.90
for 30 and ₽90.29–95.04 for 39–41. These are illustrative values.
Check actual rates, measured size, versions, temporary overlap, database
backup charges, operations and restore downloads separately. Use an
independent provider or region as required by the [recovery plan](../../../deploy/recovery/README.md).
No storage purchased. The [approved schedule](launch-legal-review.md#database-backup-retention)
requires implementation and provider verification.

## Development PC

**Q04 · 2026-12-29.** Use the existing PC on demand for scenario A. The public service,
moderation worker and both classifiers, scheduled recovery, erasure journal, alerts and
international monitoring must all work while it is off. No live data or production credentials
are needed for local tests.

| Resource             | Local observation                                                                              | Planning consequence                                                                                                                                              |
| -------------------- | ---------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| CPU and memory       | Ryzen 7 7700, 8 cores and 16 threads, 32 GiB installed, about 16.7 GiB available at inspection | Run intensive tests separately to reduce contention.                                                                                                              |
| Docker Desktop Linux | 16 logical CPUs and 15.15 GiB visible to the engine                                            | Budget against the engine limit for container tests. The host and engine share physical RAM.                                                                      |
| GPU                  | GeForce RTX 5070, 12,227 MiB reported, 10,548 MiB free at inspection                           | A candidate for optional offline inference benchmarks. The current [local Compose file](../../../docker-compose.yml) requests no GPU. No GPU throughput measured. |
| Storage              | 2 TB NVMe with 78.6 GiB free, 2 TB USB HDD with no free space                                  | Check actual free space before cloning a fixture or rehearsing recovery. No cleanup performed.                                                                    |

Inventory used Windows CIM and volume queries, `nvidia-smi` and `docker info`.
`node scripts/verify-models.mjs` matched both pinned files and chat templates. Together the
weights occupy 3.28 GiB on disk. GPU fit also depends on runtime buffers, context and other
applications. Use the existing CPU path for comparable results.

- **Suitable now.** Development, builds, isolated PostgreSQL 17 tests, browser tests, private
  demonstrations, synthetic mail and small restore rehearsals. The [December 4 CPU sample](08-ai-moderation.md#sizing)
  measured 1.18 screen and 0.31 judge items/s separately over five requests. Reuse this machine
  for distinct-text experiments. Measure throughput, queue age and memory before extrapolating.
- **Check space first.** The [growth source](09-read-scalability.md#measured-growth-baseline)
  occupied about 10.1 GiB. Three equivalent copies alone would take about 30.2 GiB before WAL,
  rebuilds, images and scratch space. Budget for the [encrypted and decrypted dumps plus a restored cluster](../../../deploy/recovery/README.md#schedule-on-a-separate-recovery-host)
  when testing recovery. Run one disposable workload at a time. Preserve existing volumes.
- **Limits.** [Step 39](game-day.md#growth-measurement) exercised the growth fixture with the
  same Docker CPU and memory allocation and missed budgets. Local comparisons can guide fixes.
  Production sizing, provider recovery and weekly scheduled evidence still require independent
  infrastructure. No growth or recovery drill was repeated for this inventory.

Incremental rental and hardware purchase for local synthetic tests are USD 0. Electricity
depends on measured wall power, run hours and local tariff. No permanent staging server is
assumed. Allow separately for temporary external staging and the scheduled recovery environment.

## Private moderation translation

**Research · 2026-12-30 · Q37.** The owner reads Russian and English directly.
Test translation into English for the other ten [interface languages](../../../packages/i18n/src/locales.ts)
first. These are Simplified Chinese, Spanish, Arabic, Brazilian Portuguese,
Indonesian, French, Japanese, German, Hindi and Korean. Reports, appeals and
quoted material may use different or additional languages. Route unknown or
mixed text to an eligible human when meaning is uncertain.

1. **Desktop first.** Windows reports Edge 159.0.4402.72. Test the
   [Edge Translator API](https://learn.microsoft.com/en-us/microsoft-edge/web-ai/translator-api)
   for each pair. The API can work offline after model download. Keep
   [ordinary page translation](https://learn.microsoft.com/en-us/legal/microsoft-edge/privacy#translate)
   off on staff pages because it can send page text to Microsoft. As a second
   candidate, [Chrome's desktop Translator API](https://developer.chrome.com/docs/ai/translator-api)
   lists all ten source languages. Check availability at runtime and verify
   `zh-Hans` and `pt-BR` with real variant examples even if the API only
   accepts `zh` and `pt`. Display the original beside a labelled temporary
   translation of a selected passage. No copying to online tools or extensions.
2. **Phone for non-sensitive excerpts.** Apple's
   [Translate app list](https://www.apple.com/ios/feature-availability/)
   includes all ten. On the iPhone 13 Pro Max, verify installed OS and regional
   pack availability, download both languages and set
   [On-Device Translation to Always](https://support.apple.com/en-ae/guide/iphone/iphddb6e7264/ios).
   Automatic can use servers if a pack is absent. Disable
   [improvement sharing](https://www.apple.com/legal/privacy/data/en/translation/).
   Limit manual use to synthetic or non-sensitive public text. Clipboard,
   history and sync exposure are unresolved for confidential material.
3. **Offline fallback for testing.** [Meta M2M100 418M](https://huggingface.co/facebook/m2m100_418M)
   lists the ten languages, English and Russian under an MIT model licence.
   One [checkpoint](https://huggingface.co/facebook/m2m100_418M/tree/main)
   is 1.94 GB on disk. Runtime memory and speed need measurement. The
   [development PC](#development-pc) with 32 GiB RAM and 12 GB VRAM is a
   plausible on-demand synthetic test host. Pin and verify model and runtime
   before testing. This adds packaging and maintenance work.

**Budget.** Estimate USD 0 for additional translation API fees, hardware and
monthly rental using existing devices. Excludes electricity, downloads, engineering
and fluent reviewer time. No dedicated GPU server, shared Beget workload or
always-on PC required. No model was installed or tested. Downloads from Russia,
offline operation, confidentiality and accuracy must pass [MOD-03](launch-remediation.md#mod-03)
before reliance. Q38 permits on-device assistance for triage and straightforward
low-risk cases. Budget for proficient human review of originals in ambiguous or
high-impact cases and every appeal. These options concern staff assistance only. They leave public
content translation, native locale approval and enforcement unchanged.

## Existing services

**Q17 · Owner inventory and provider checks · 2026-12-29.** Two VPSs each have two CPU
cores, 4 GB RAM and 40 GB NVMe. Both serve other projects. Available resources at peak
load, billing and isolation between projects remain unverified. No VPS
was accessed. Their memory cannot be pooled for a single judge process. Its recorded
5 GiB peak including cache exceeds either machine's entire RAM. See the [capacity
evidence](#what-must-be-proved) and [CAP-01](launch-remediation.md#cap-01).

Before any authorized trial, compare a representative week of CPU, available memory,
swap, disk, I/O and network peaks including deployments of the existing projects.
Set resource caps, separate service permissions and stop the trial on any regression
to those projects. Show the incremental bill, any existing subscription needed solely
for this role and the cost of replacing it if the other project closes. Credit no savings yet.

### Existing VPS options

**Q79 · A selected 2026-12-31.** Keep both projects
in place and evaluate only isolated public probes or redacted alerts
on spare capacity. A shared administrator account, disk exhaustion or
an unrelated deployment could affect private data or recovery. Keep
databases, backups and recovery keys off shared project hosts.

Exclude relocation and dedicated database or recovery roles. For scale,
[FirstVDS NVMe Разгон 10.0](https://firstvds.ru/docs/tariffs.html)
lists two CPUs, 4 GB and 60 GB at ₽1,069 per month (USD 12.88 at the
[31 December rate](#database-management-options)). This is a comparator,
not a Beget quote or a saving. No migration or trial authorized.

[Beget bills VPSs hourly](https://beget.com/ru/kb/manual/virtual-servers).
Check a 744-hour month at the account's normal tariff. Exclude
[temporary December concessions](https://beget.com/ru/news/2026/billing-resumption).
Beget's [November recovery report](https://beget.com/ru/news/2026/beget-recovery)
describes restoring cloud provisioning and monitoring in stages.
Do not rely on creating a replacement VPS there during a provider outage.
Keep an independent recovery route and overseas probes regardless of
which city is used. No impact on either specific VPS is inferred.

### Monitoring locations

**Q18 · 2026-12-29.** The owner identified Beget VPSs in Saint Petersburg and Moscow,
both in Russia. Compare public HTTPS responses from the two cities if useful. Either
can observe a local outage. A provider-wide incident could interrupt both. Neither
tests access from abroad. Keep private user data, application credentials and backups
off these shared hosts.

The [external uptime stack](../../../deploy/compose.uptime.yml) checks the home page and
`/v1/health` from [another provider](../../../deploy/observability/README.md#external-uptime).
If the origin is outside Beget, evaluate one VPS for this role after testing capacity,
isolating the alert webhook and ensuring a separate alert path if the VPS disappears.
If the origin is at Beget, run that stack elsewhere. In either case verify international
access independently, including per-region failures that a global average may hide.

**Foreign probe candidate checked 2026-12-29.** [HetrixTools Free](https://hetrixtools.com/pricing/uptime-monitor/)
lists USD 0, 15 monitors, four of twelve locations and one-minute checks. It requires a
dashboard login every 90 days. The [terms](https://hetrixtools.com/terms-of-service/)
allow suspension for inactivity. Verify eligibility for a Russia-based individual,
permitted production use, dashboard access, regional selection and human alert delivery
before counting on this offer. Use only public URLs with no tokens. Keep a priced
fallback in the comparison. These checks supplement the [regional tests](#reachability-and-eligibility)
and the 21 alert rehearsals. No account or monitor was created.

### Project contacts

**Q23 · Confirmed 2026-12-29.** The owner will monitor all six addresses below at
`ideaproxima.org` in one private project mailbox with mandatory multifactor
authentication. Route by original recipient and flag time-sensitive notices.
Keep the mailbox login private.

| Alias          | Purpose                                           |
| -------------- | ------------------------------------------------- |
| `support@`     | General questions and account access              |
| `privacy@`     | Data access, correction and erasure               |
| `legal@`       | Legal and rights-holder notices                   |
| `authorities@` | Official requests requiring verification          |
| `security@`    | Confidential vulnerability reports                |
| `moderation@`  | Moderation enquiries and help accessing reporting |

Use the in-product process for formal reports and appeals. Keep automated mail on a
separate sender credential with no access to the inbox. Avoid personal forwarding,
shared passwords and catch-all delivery. One mailbox concentrates sensitive mail and
shares a single failure point. Split roles before delegating access to staff who
should see only their own queues.

**Q73 · Confirmed 2026-12-31.** Require deletion of ordinary correspondence
within 14 days after resolution across folders, sent messages, attachments
and trash. Automate eligible deletions wherever possible. Verify final
removal, provider copies and manual fallback under [RET-11](launch-remediation.md#ret-11).
Protect active enquiries, necessary case evidence and legally required records.

**Q24 · Emergency correspondence · 2026-12-30.** The owner will identify a trusted
backup before launch. The backup has no standing mailbox, database or server access.
Propose a separate notification containing only an opaque reference and a callback
instruction when the owner misses an acknowledgement. Exclude sender, subject, body,
attachments and access links. Route it early enough for an authorized person to act
within the reviewed deadline. Do not wait 24 hours to start escalation.

**Q43 · Limited authority.** Use the [reviewed procedure](launch-legal-review.md#emergency-correspondence)
once approved. Provide a restricted way to acknowledge a specific notice,
request moderator action or escalate to the designated professional. Keep an
audit record of every action. Verify case access can expire without relying on
the owner's return. Do not expose the shared mailbox or automate disclosure.
The route, reviewer availability and potential fees remain unverified.

[Timeweb's filter guide](https://timeweb.com/ru/docs/pochta/web-interface-timeweb-mail/rabota-s-filtrami/)
documents sorting and forwarding. It does not establish a content-free escalation
on missed acknowledgement. Verify that capability separately. Avoid forwarding full
messages or giving a monitoring tool unrestricted mailbox access. Cost any additional
service before selection. Keep the [technical on-call webhook](../../../deploy/observability/alertmanager.yml)
separate from correspondence routing.

**Price check · 2026-12-29.** [Timeweb's alias guide](https://timeweb.com/ru/docs/pochta/osnovnye-voprosy-po-rabote-s-pochtoj/aliasy-dlya-yashchika/)
documents ten free aliases per mailbox and replies from aliases in webmail. At the
[listed Standard price](https://timeweb.com/ru/services/mail/), one mailbox costs
₽180 per month or ₽2,160 for twelve months. Two cost ₽360 per month or ₽4,320 for
twelve months. These estimates exclude the automated sender. Confirm alias availability
on the specific plan, standalone eligibility and any required paid base service under
the [mail rules](https://timeweb.com/ru/docs/pochta/ogranicheniya-pochty/). Do not
count the existing [Beget VPSs](https://beget.com/ru/kb/manual/pochta) as including
mail without account-specific evidence.

**Mailbox security checked 2026-12-29.** [Timeweb Mail](https://timeweb.com/ru/docs/pochta/web-interface-timeweb-mail/nastrojka-2fa/)
documents webmail login codes via Telegram or SMS to Russian numbers. Multiple methods
are supported. Confirm access to an appropriate factor and recovery method. The guide
does not establish equivalent protection for IMAP, POP3 or SMTP. Check those paths and
provider administration separately. Require protected access or disable unused paths.
Do not give the application any credential for this mailbox. Verify the provider and
sender independently under [MAIL-01](launch-remediation.md#mail-01).

Before publication, verify each alias from a controlled external inbox, including
correct replies without personal address leakage, spam filtering, multifactor access,
recovery and timely human receipt. Rehearse a [rights-holder notice](launch-legal-review.md#public-operator-information)
and verify the backup contact path. Confirm retention and document the provider.
No mailbox, name or paid plan has been provisioned.

### Automated sender and replies

**Q82 · Decision 16 · A selected 2026-12-31.** The
[sender](../../../apps/api/src/modules/mail/sender.ts) uses one
`MAIL_FROM` and no explicit `Reply-To`. [RFC 5322 §3.6.2](https://www.rfc-editor.org/rfc/rfc5322.html#section-3.6.2)
directs ordinary replies to the sender by default. [Mail jobs](../../../apps/api/src/modules/mail/jobs.ts)
include action links for verification, reset, address changes and export.
The [templates](../../../apps/api/src/modules/mail/templates/account.ts)
include them in both plain text and HTML. [Outlook](https://support.microsoft.com/en-us/outlook/change-how-the-original-message-appears-in-replies-and-forwards)
can quote the original message in a reply. This could copy a live link
into the support mailbox.

Use `no-reply@ideaproxima.org` with dedicated send-only credentials and
no reply forwarding to support. Display a prominent localized invitation
to start a new message using exactly `mailto:support@ideaproxima.org`.
Display the address for clients without a mail handler. Never prefill
subject, body, personal details, case references or security links.
Explain that replies are unavailable and warn against sharing links.
Keep the in-product appeal route and help for users who cannot sign in.
Verify rejection of direct replies before accepting the body. Handle
delivery failures separately. Test accidental forwards independently.

Preserve Q23's single private mailbox and six aliases. No extra
inbox is assumed. Confirm the provider allows a separate outbound identity
and price any charge before selection. Test [MAIL-01](launch-remediation.md#mail-01),
including accidental forwards, Q72 diagnostics and Q73 correspondence
retention. No provisioning or sending authorized.

### Transactional mail

The owner uses multiple Gmail and Mail.ru SMTP accounts. The [sender](../../../apps/api/src/modules/mail/sender.ts)
uses one configured SMTP transport and sender address. With Q13, a sending outage
can block new accounts. Size for registration attempts, resends, recovery, address
changes and bursts independently of written contributions.

- [Personal Gmail](https://support.google.com/mail/answer/22839?hl=en) can suspend
  sending for 1–24 hours after exceeding 500 messages per day. [Mail.ru](https://help.mail.ru/mail/letters/sent/send/)
  documents per-mailbox hourly throttling without a numeric allowance on that page.
  Avoid rotating personal accounts to work around limits. They remain possible test
  recipients with owner approval.
- Prefer one authenticated sender on `ideaproxima.org`. [Timeweb Standard](https://timeweb.com/ru/services/mail/)
  lists ₽180 per mailbox monthly, ₽2,160 yearly at that rate. The [mail cluster rules](https://timeweb.com/ru/docs/pochta/ogranicheniya-pochty/)
  specify matching login and sender, 2,000 messages daily across mailboxes and five
  per second. They also mention a paid hosting, VDS or dedicated server prerequisite.
  Verify whether those terms apply to standalone Standard, individual eligibility
  and permitted transactional sending before budgeting for it. Domain registration
  alone gives no verified SMTP entitlement.
- Compare against a dedicated transactional relay. Verify TLS, SPF, DKIM and
  [DMARC alignment](https://support.google.com/a/answer/81126?hl=en), processor and
  retention terms, bounce handling, throttling and timely delivery to controlled
  domestic and international inboxes before launch. No provider selected or mail sent.

**Relay comparison · 2026-12-31.** Keep Timeweb for the domain as decided.
Evaluate [Yandex Cloud Postbox SMTP](https://yandex.cloud/ru/docs/postbox/operations/send-email)
for automated sending separately from the contact mailbox. [Individual billing](https://yandex.cloud/ru/docs/getting-started/individuals/registration)
is subject to verification. Confirm account eligibility and service access.
[Published prices](https://yandex.cloud/ru/docs/postbox/pricing) include VAT
in rubles. The first 2,000 monthly outbound messages are free, then about
₽80.32 per thousand through 10,000. At 3,000 accepted single-recipient
messages the sending charge is about ₽80.32 even if some fail downstream.
Exclude dedicated IPs and optional logs from this example. [Default quotas](https://yandex.cloud/ru/docs/postbox/concepts/limits)
are one message per second and 200 per rolling 24 hours. Test bursts and
reserve capacity for security notices. No reliance on a quota increase.

[Timeweb's troubleshooting guide](https://timeweb.com/ru/docs/pochta/spam-i-blokirovki/analiz-logov-pri-blokirovke-za-spam/)
describes mail logs in a hosting context. It does not confirm standalone
SMTP retention. Postbox exposes [delivery history](https://yandex.cloud/ru/docs/postbox/operations/messages)
and [suppression lists](https://yandex.cloud/ru/docs/postbox/concepts/suppression-list)
separately from [optional paid logging](https://yandex.cloud/ru/docs/postbox/operations/logs-write).
A blocking period of up to 14 days for repeated bounces does not establish
record deletion. Neither candidate has demonstrated [Q72 coverage](launch-legal-review.md#transactional-email-records).
Verify expiry, content handling and separate anti-abuse records under
[RET-10](launch-remediation.md#ret-10) before committing to any service.

**Q72 · Confirmed 2026-12-31.** Require routine delivery metadata deletion
within 14 days of first submission, including retries. Preserve earlier
deadlines and mandatory legal obligations. Avoid unnecessary archives and
exclude message bodies and tokens from diagnostics. Keep Postbox
[engagement statistics](https://yandex.cloud/ru/docs/postbox/operations/create-configuration)
off if selected. Enabling them can add an [open pixel](https://yandex.cloud/ru/docs/postbox/concepts/mail-opened)
and [redirect HTML links](https://yandex.cloud/ru/docs/postbox/concepts/click-tracking).
Check all configurations, including defaults, and verify delivered fixtures.
Delivery statistics are separate and require independent retention evidence.

## Domain choice

**Research · 2026-12-29, around 15:22 UTC.** Direct HTTPS requests to the
[IANA-listed registries](https://data.iana.org/rdap/dns.json) returned HTTP 404 for
[ideaproxima.org at PIR](https://rdap.publicinterestregistry.org/rdap/domain/ideaproxima.org)
and [ideaproxima.com at Verisign](https://rdap.verisign.com/com/v1/domain/ideaproxima.com).
PIR returned an object-not-found result. Verisign repeated 404 with an empty body.
[RDAP 404](https://datatracker.ietf.org/doc/html/rfc7480#section-5.3) indicates no matching
record. Both appear unregistered. Recheck availability, any reservation or premium price,
registrant eligibility and the final total at checkout. No reservation or purchase occurred.

| Published retail price in RUB                                |                    First year | One-year renewal |
| ------------------------------------------------------------ | ----------------------------: | ---------------: |
| [Timeweb .org](https://timeweb.com/ru/services/domains/org/) |                         1,640 |            1,780 |
| [Timeweb .com](https://timeweb.com/ru/services/domains/com/) | 1,560 promotional, 1,950 list |            1,810 |
| [Beget .org](https://beget.com/ru/domains)                   |                         1,740 |            2,300 |
| [Beget .com](https://beget.com/ru/domains)                   |                         1,490 |            1,790 |

**Owner choice · Q06 · 2026-12-29.** Use Timeweb for `ideaproxima.org` alone. It fits the
open research archive and [PIR permits individual registrants](https://pir.org/for-orgs/faq/).
Timeweb's [standard renewal](https://timeweb.com/ru/services/domains/prolongation/) is the
lowest of these four offers. A second name could redirect mistyped visits but would raise
combined Timeweb renewals to RUB 3,590 (about USD 43.80) at current prices.

At the December 29 reference rate above, allow USD 20.01 to register the .org and USD 21.71
to renew annually (USD 1.81 per month on average). The renewal leaves about USD 28.29
for everything else that month if paid in one transaction. For the USD 50 baseline, verify
that a [registrar balance](https://timeweb.com/ru/docs/domeny/registraciya-i-prodlenie/registraciya-i-prodlenie-domena/)
can be funded in smaller amounts before relying on that option. Count each actual payment
once and check exchange rates, fees and future prices before renewal.

[Timeweb payment terms](https://timeweb.com/ru/docs/oplata-uslug/sposoby-oplaty-uslug-i-sroki-zachisleniya-platezhej/)
list SBP and payment by bank receipt for individuals. Its foreign-card channel is for
nonresidents of Russia. The owner confirmed access to SBP on 2026-12-29. Check
registrant contact handling and the international registrar partner. After separate owner
authorization, register in the owner's name with an independent recovery mailbox, confirm
the verification email and test renewal reminders. Keep DNS changes separately authorized.
