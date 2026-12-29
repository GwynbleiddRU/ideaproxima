# Step 41A · Infrastructure planning

## Initial budget analysis · 2026-12-29

[Q01](launch-owner-decisions.md) sets a hard USD 50 monthly limit. Private testing looks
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
and ongoing services in the monthly operating budget. Twelve months of operations
plus setup have a combined ceiling of USD 650. Each month's USD 50 operating limit
still applies independently.

**Q19 · Funding.** Model the first year with personal funding and zero donations.
Exclude donation collection from launch. Show the cost of growth above USD 50 as a
funding gap. For a future budget review, distinguish one-time gifts from reliable
monthly funds after fees and any applicable obligations. Estimate how long existing
reserves would sustain the higher bill if donations stopped. Recheck legal, tax,
payment provider and privacy requirements before collection. The owner may raise the
cap based on donations. No increase or automatic scaling expenditure is authorized.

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
scratch space. Retain 30 daily and 12 monthly copies. A weekly host backup alone cannot meet
the five-minute loss objective.

For comparison, [DigitalOcean PostgreSQL Standard](https://www.digitalocean.com/pricing/managed-databases)
lists 2 vCPUs, 4 GiB and 60 GiB at $60.90 monthly. Its
[seven-day restore window](https://docs.digitalocean.com/products/databases/postgresql/details/features/)
also falls short of the [14-day managed recovery requirement](../../../deploy/README.md#before-the-first-release).
This rules out that example. It does not establish a market minimum.

### What must be proved

- The [reference services](../../../deploy/compose.production.yml) have memory limits totalling
  8.75 GiB for two classifiers, API, worker and Caddy, excluding PostgreSQL, monitoring and
  the operating system. Limits are not measured demand. The [game day](game-day.md#candidate-and-isolation)
  on `d2fbc17` measured separate peaks of about 1.74 and 5 GiB including cache. The judge hit
  its limit. Test distinct texts with CPU inference and resource isolation before sizing.
- A single host running PostgreSQL as well would share its failure domain with the application.
  Self-managed recovery would need a separate owner decision about the managed requirement,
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

| Placement             | Benefit                                                                                     | Limitation and decision                                                                                                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Russian origin        | Simplifies domestic collection and administration under the current single-database design. | Foreign readers and crawlers can encounter slow or failed responses. Test this first.                                                                                                                                                  |
| Foreign origin        | Keeps many international readers off cross-border routes into Russia.                       | Risks domestic administration and user access. Foreign-only collection is unresolved for Russian citizens. Reconsider only after legal and provider review.                                                                            |
| Split public delivery | Static assets can load closer to distant readers.                                           | A foreign proxy can receive IP addresses and cookies. It cannot repair a failed live API path. Consider only after measuring the need and reviewing transfers. Keep shared HTML and API caching off pending purge and isolation proof. |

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

- [152-FZ Article 18(5)](https://www.consultant.ru/document/cons_doc_LAW_61801/cbf4e15b7c330f9372e876cdf2bc928bad7950ef/)
  restricts specified database operations abroad when collecting Russian citizens' personal
  data, subject to statutory exceptions. See also the [official explanation](https://epp.genproc.gov.ru/ru/proc_68/activity/legal-education/explain/e5648145/).
  [Registration](../../../packages/contracts/src/requests.ts) and [accounts](../../../apps/api/src/db/schema/people.ts)
  have no citizenship field. Language and IP cannot establish citizenship. Use a common
  collection location pending advice. Avoid collecting new identity data just for routing.
- Assess processing notice under [Article 22](https://www.consultant.ru/document/cons_doc_LAW_61801/d996966e22e1320c9de1ab82d9f6be12c3d9d765/)
  and separately assess prior notice and other conditions for cross-border transfers under
  [Article 12](https://www.consultant.ru/document/cons_doc_LAW_61801/e4ebbe1780de623c7cf32a59ca82a7bb523a25dd/).
  Map public attribution, mail, OAuth, support, CDN, telemetry, backups and remote access.
  Keep foreign processing of personal data out of the default design pending review.
- [149-FZ Article 8(10)](https://www.consultant.ru/document/cons_doc_LAW_61798/78b773a28f3ad19eb234697b20ab1d48c09f748a/)
  concerns certain Russian owners and users located in Russia. Review local authentication
  and each configured provider before activation. Residence alone does not establish
  citizenship. Check obligations in target markets separately. Obtain qualified advice.
- [Article 10.2-2](https://www.consultant.ru/document/cons_doc_LAW_61798/2a69c627d62738291fe0a0fd4c1253385e730784/)
  addresses recommendations based on processing user preferences. Distinguish explicit
  [language filters](../../user/user-guide.md) and archive-wide rankings from features
  that analyse personal preferences. Request a scope assessment for the actual flows.
  The [Moscow prosecutor's explanation](https://epp.genproc.gov.ru/ru/proc_77/activity/legal-education/about-law/e8698102/)
  discusses enforcement for authentication and recommendation rules. Neither applicability
  nor an exemption follows from personal funding. See [LEG-01](launch-remediation.md#leg-01).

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
classes and competing services before deciding feasibility. No waiver of managed recovery.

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

**Q24 · Emergency correspondence · 2026-12-30.** The owner will identify a trusted
backup before launch. The backup has no standing mailbox, database or server access.
Propose a separate notification containing only an opaque reference and a callback
instruction when the owner misses an acknowledgement. Exclude sender, subject, body,
attachments and access links. Route it early enough for an authorized person to act
within the reviewed deadline. Do not wait 24 hours to start escalation.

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
for everything else that month if paid in one transaction. With a hard USD 50 limit, verify
that a [registrar balance](https://timeweb.com/ru/docs/domeny/registraciya-i-prodlenie/registraciya-i-prodlenie-domena/)
can be funded in smaller amounts before relying on that option. Count each actual payment
once and check exchange rates, fees and future prices before renewal.

[Timeweb payment terms](https://timeweb.com/ru/docs/oplata-uslug/sposoby-oplaty-uslug-i-sroki-zachisleniya-platezhej/)
list SBP and payment by bank receipt for individuals. Its foreign-card channel is for
nonresidents of Russia. The owner confirmed access to SBP on 2026-12-29. Check
registrant contact handling and the international registrar partner. After separate owner
authorization, register in the owner's name with an independent recovery mailbox, confirm
the verification email and test renewal reminders. Keep DNS changes separately authorized.
