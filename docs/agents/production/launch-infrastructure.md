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
