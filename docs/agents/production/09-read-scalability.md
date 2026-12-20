# 09 — Read scalability and performance

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/09-read-scalability-prompt.md`.

| Status     | Phases A and B complete. Step 30 (phase C) is next.                                                                                                                                                                                   |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | [01](01-operational-foundations.md) (metrics), [02](02-background-jobs.md) (jobs for materialised values), and the shapes of plans 04–08 (it paginates their lists); search queries are [06](06-multilingual-content-and-search.md)'s |
| Unblocks   | [13](13-public-web.md) (cache classes for pages); the contract freeze in [12](12-public-api.md) (this plan changes response shapes); the launch                                                                                       |
| Size       | 3 sessions (steps 28–30) · 11–15 engineer-days, plus 3–5 for phase D (step T2) when it is triggered                                                                                                                                   |

## Outcome

Read latency is measured against a realistic dataset and stays flat as the archive grows; anonymous traffic is
served by a cache; no endpoint returns an unbounded list; and the origin's capacity is a known number rather
than a hope ([audit](api-audit.md): PERF-2, PERF-3, PERF-5 to PERF-8, PERF-10, PERF-11, SEC-10).

## Rule: measure first

No optimisation in this plan is applied on belief. Phase A builds the dataset and the load test; every later
change is justified by a before-and-after number recorded in this document.

## Work

### A. A load-test harness

- `apps/api/scripts/seed-load.ts`: a generator for a realistic archive, sized by flags. Reference size
  "growth": 100,000 ideas across the twelve languages, 400,000 claims with shared claims, 3 million
  evaluations, 8 million stances with a long-tailed distribution (a few viral ideas), 1 million comments,
  20 million activities, 200,000 accounts. It writes with bulk `COPY`-style inserts, bypassing services, then
  runs the rebuild commands.
- `load/` at the repository root: [k6](https://k6.io) scenarios. `browse` (anonymous: lenses, idea pages with
  the six to eight calls a page makes, topics), `search`, `signed-in` (reads with a session, votes,
  evaluations, comments), `viral` (hundreds of concurrent voters on one idea).
- Budgets at the origin, at the reference size, on the reference hardware (2 vCPU API instance, 4 vCPU
  database): p95 ≤ 150 ms for reads, ≤ 300 ms for search, ≤ 250 ms for writes; error rate below 0.1 %.
- Enable `pg_stat_statements` in the compose PostgreSQL and review the top statements after each run.
- Record the baseline here before changing anything.

### B. Queries and response shapes

| Problem (audit)                                           | Change                                                                                                                                                                                                               |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Offset pagination on lenses (PERF-2, SEC-10)              | Keyset cursors `{ v: metric value, id }`. Drive metric lenses from `idea_metrics` through a new index `(metric, value desc, idea_id desc)`, joining `ideas` for filters, so a page is an index range scan            |
| `neglected` computes a median per request                 | The metrics module materialises the global median attention (a singleton row in a small derived table), refreshed by a job every minute                                                                              |
| `emerging` counts 30 days of stances per idea per request | A per-idea metric `attention.30d`, refreshed with the other metrics and decayed by a daily job                                                                                                                       |
| Eleven unbounded lists (PERF-3)                           | Convert to pages `{ items, nextCursor }` with `limit` ≤ 100: an idea's claims, arguments, relations, involvements, initiatives, revisions, stage history; an argument's replies; topics stay a plain list but cached |
| `GET /claims/:claim` embeds all evidence and arguments    | Return the first page of each plus cursors; add `GET /claims/:claim/evidence` and `…/arguments`                                                                                                                      |
| `GET /people/:handle` embeds all involvements             | First page plus `GET /people/:handle/involvements`                                                                                                                                                                   |
| Graph traversal bounds depth, not size                    | Cap nodes at 500, nearest first, and return `truncated: true`                                                                                                                                                        |
| Topics aggregated per call (PERF-5)                       | Cache the topic list in process for 60 s (invalidate on topic or idea-topic change in the same process)                                                                                                              |
| Profile runs nine counts (PERF-6)                         | Rewrite `usefulReceived` on `target_id`; cache profile counts for 60 s; revisit as `person_metrics` in the scoring work                                                                                              |
| `ideasForArgument` walks one level per query (PERF-11)    | One recursive CTE                                                                                                                                                                                                    |

**Mutable rankings.** For metric lenses, publish immutable, bounded-lifetime ranking generations. Put the generation, lens/filter fingerprint, sort value and tie-breaking ID in the opaque cursor. Read subsequent pages from that generation and recheck current visibility before returning each item. Reject an expired or mismatched cursor with a documented restart response. Measure storage and rebuild cost at the reference size. Stable chronological lists can use their immutable ordering key directly.

**Viewer state leaves public resources.** `IdeaDetail.viewer` (the caller's stances, ratings, involvements,
stewardship) is what makes the same URL return different bodies. Move it to `GET /v1/ideas/:idea/viewer`
(signed-in only, never cached). At the edge, bypass shared-cache lookup and storage for cookies or authorization before serving a hit. Share only expressly public anonymous successes whose locale and representation are part of the cache key. Send private no-store on authenticated requests, errors and any response setting a cookie. The web app fetches both in
parallel. This and the pagination changes are breaking: they land before the freeze.

### C. Caching, compression, sessions

- **Cache rules are declared in the contract.** `EndpointSpec` gains `cache`:
  `{ scope: "public" | "private" | "none", maxAge, sMaxAge, staleWhileRevalidate }`. A middleware sets the
  headers; the generated reference documents them; a test requires every `GET` endpoint to declare one.

  | Class                                             | `Cache-Control`                                                    |
  | ------------------------------------------------- | ------------------------------------------------------------------ |
  | Vocabulary, locales, OpenAPI                      | `public, max-age=300, s-maxage=3600, stale-while-revalidate=86400` |
  | Topics, lenses, idea pages, lists, search         | `public, max-age=0, s-maxage=30, stale-while-revalidate=30`        |
  | Anything under `/v1/me`, viewer state, moderation | `private, no-store`                                                |
  | Responses to moderators                           | `private, no-store` (they may contain hidden content)              |

  Thirty seconds of staleness is acceptable for an archive and removes most origin load during a spike. The
  content class is kept short (at most a minute with revalidation) because a shared cache can also keep
  serving something a moderator has just hidden.

- **Hidden means gone from the edge too.** A `CachePurger` interface (`purge(urls)`) with a no-op default:
  `setVisibility()` enqueues a `cache.purge` job, in the same transaction, for the subject's own URLs (its API
  detail URL and web page, affected sitemap shards and the parent idea when applicable). Lists and search results are
  not purged; they age out within the content class's minute. Plan 10 phase D supplies the adapter for the
  chosen CDN's purge API. A test asserts the job is enqueued for every visibility change.

- `ETag` on `GET` responses (`hono/etag`) so revalidation costs no bandwidth; `Vary: Accept-Language` only on
  the localised endpoints; no `Vary: Cookie` on public resources once viewer state has moved out.
- **Compression** for JSON above 1 KB (`hono/compress`), unless the deployment's edge compresses; today API
  responses are sent uncompressed.
- **Session cache:** a per-process LRU from token hash to actor, 30 s lifetime, 10,000 entries. Revocation,
  deactivation and restriction publish the session ids on a PostgreSQL `NOTIFY` channel that every instance
  listens to on a dedicated connection, so they take effect immediately; the 30 s lifetime is only the
  fallback for memory reclamation. Flush and bypass the LRU on listener loss, reconnect or uncertain health, and revalidate privileged actions against current database state. Guard against a stale in-flight lookup repopulating an invalidated entry. Test missed notifications on two instances. PGlite runs in one process, so there the cache is invalidated in process; the cross-instance path
  is proven under `npm run test:pg`.

### D. When the numbers ask for it

Each item has a trigger; none is done in advance.

| Step                                 | Trigger                                                     | Notes                                                                                                                      |
| ------------------------------------ | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| Connection pooler (transaction mode) | More than ~8 API and worker processes, or connection limits | `prepare: false` in postgres.js; `LISTEN` connections bypass the pooler; advisory transaction locks are compatible         |
| Read replica for anonymous reads     | Primary CPU above 60 % at peak after caching                | `Ctx.dbRead`: anonymous requests read the replica, signed-in requests the primary, which avoids read-your-writes surprises |
| Partition `activities` by month      | Beyond ~50 million rows or when its indexes outgrow memory  | Declarative partitioning in a custom migration; the history guards are per partition                                       |
| Autovacuum tuning for hot tables     | Bloat visible on `idea_metrics`, `jobs`, `rate_limits`      | Per-table scale factors                                                                                                    |

## Capacity model

The table below projects traffic demand and infrastructure. Phase A found no whole workload that satisfied
both its latency and error budgets on one 2-vCPU origin at growth size. The earlier estimate of 150 dynamic
requests/s is unsupported. CDN absorption of 50–70 % of anonymous reads remains a planning assumption.

| Stage  | Monthly users | Daily users | Peak requests/s at the edge | Peak at origin | API instances          | Database                  |
| ------ | ------------- | ----------- | --------------------------- | -------------- | ---------------------- | ------------------------- |
| Launch | 10,000        | 1,500       | ≈ 5                         | ≈ 4            | 1 (2 for availability) | 2 vCPU, 4 GB              |
| Growth | 100,000       | 15,000      | ≈ 45                        | ≈ 30           | 2–3                    | 4–8 vCPU, 16–32 GB        |
| Large  | 1,000,000     | 150,000     | ≈ 450                       | ≈ 300          | 4–6                    | 16+ vCPU, 64 GB, replicas |

Assumptions: daily users are 15 % of monthly users; 25 API calls per daily user per day, and as much again from
crawlers and anonymous visitors (the half a cache can absorb); a peak five times the daily average; 0.65
writes per daily user per day. Instance counts include about 50 % headroom. Storage grows by roughly 1 GB,
10 GB and 100 GB a year at the three stages (text, ledger and indexes), which PostgreSQL carries comfortably.

At growth size the phase B origin sustained 5.23 browse attempts/s at three concurrent clients. Its p95 was 5,007.5 ms and 34 of 324 requests failed. The measured capacity satisfying both budgets is still undetermined. See the [phase B comparison](#phase-b-growth-comparison).

### Measured growth baseline

The source occupied 10,817,640,115 bytes. It contained 200,000 accounts, 100,000 ideas, 400,000 claims
(100,000 shared), 3 million evaluations, 8 million stances, 1 million comments and 20 million activities.
Each of the twelve languages had 8,333 or 8,334 ideas. The rebuild produced 2 million metric rows and
700,000 search documents. Active `important` votes per idea had a median of 9, p99 of 160 and maximum of 4,000.

The measured API was the production build of `dc23290` on Node 22.24.0, with a 2-vCPU quota and a pool of
10 connections. PostgreSQL 17.12 had a 4-vCPU quota, 128 MiB of shared buffers and 4 MiB of work memory.
Both ran on a Ryzen 7 7700 Docker Desktop host with 16 logical CPUs and 15.15 GiB available to the VM.
k6 1.6.1 ran on the same Docker network. The origin used synchronous refresh and normal 5 s statement and
3 s lock deadlines. Jobs were off and the rate-limit scale was 1,000 to admit the single load client.

Each row reports one fixed-concurrency run against the same fresh database copy, in the order shown.
Durations cover all client requests, including failures. Requests/s includes failed attempts. The
signed-in iteration reads one idea and writes a stance, an evaluation and a comment. [Raw k6 summaries](../../../load/results/step-28-k6.json)

| Workload            | VUs | Requests | Requests/s |   p50 ms |   p95 ms |   p99 ms | Client failures |
| ------------------- | --: | -------: | ---------: | -------: | -------: | -------: | --------------: |
| Browse              |   3 |      324 |       4.32 |     16.8 |  5,004.8 |  5,007.7 |      31 (9.57%) |
| Search              |   4 |       60 |       1.64 |  2,501.0 |  4,703.6 |  5,284.7 |               0 |
| Signed-in, combined |   2 |       80 |       1.22 |  2,033.6 |  2,130.3 |  5,029.3 |       2 (2.50%) |
| Viral vote burst    | 200 |      200 |       3.33 | 37,157.9 | 59,998.0 | 59,998.3 |    191 (95.50%) |

- **Browse.** Thirty of 36 timeline requests and one lens request returned 503. Successful browse requests alone had a 513.1 ms p95 against the 150 ms read budget. For the first sampled timeline, PostgreSQL scanned the time index backwards and discarded 662,715 rows to find 26. The emerging lens counted recent votes separately for all 100,000 ideas.
- **Search.** All requests succeeded. Ranking matching documents across subject kinds dominated database time and missed the 300 ms search budget. After measurement the four broad queries each returned 20 ideas and 20 claims. Both numbered queries returned nine ideas and one claim.
- **Signed-in.** The 20 reads measured 80.4/87.6/89.0 ms at p50/p95/p99 and met the 150 ms p95 budget. The 60 writes measured 2,069.0/2,439.5/5,029.3 ms and missed the 250 ms budget. Both failures were stance requests. The synchronous metric refresh reads the ledger and evaluations inside the write transaction.
- **Viral.** Two hundred distinct sessions voted on one idea. Advisory locks serialized refresh work. k6 observed nine successful responses and logged 43 request timeouts at its 60 s deadline. The origin ultimately logged 40 HTTP 200s and 160 HTTP 503s. Client-observed success measures what voters received within their deadline. Search alone met the error budget of less than 0.1%.

**Database costs.** The ten highest cumulative statement execution times below cover all four runs,
after a statistics reset and before diagnostic plans. Calls count completed statements. Timed-out
requests can spend time in statements that never complete. [Normalized SQL, query IDs and block counts](../../../load/results/step-28-statements.csv)

| Statement                                                                        | Calls | Total s |  Mean ms |
| -------------------------------------------------------------------------------- | ----: | ------: | -------: |
| Metric refresh, correlated knowledge counts and distinct contributors/evaluators |    98 | 173.518 | 1,770.59 |
| Acquire transaction advisory lock                                                |   340 |  88.165 |   259.31 |
| Rank non-idea search documents, one native query                                 |    90 |  73.222 |   813.58 |
| Rank non-idea search documents, two native queries                               |    30 |  28.246 |   941.52 |
| Read a visible idea timeline in descending time order                            |     6 |  22.433 | 3,738.86 |
| Rank idea search documents, one native query                                     |    30 |  20.503 |   683.44 |
| Emerging lens with per-idea recent stance count                                  |     8 |  17.715 | 2,214.34 |
| Rank idea search documents, two native queries                                   |    10 |   8.226 |   822.64 |
| Load current idea ratings for refresh                                            |    98 |   7.913 |    80.75 |
| Count distinct visible ideas per topic and its children                          |    36 |   3.834 |   106.50 |

With the load clients finished, `EXPLAIN (ANALYZE, BUFFERS)` took 287.6 ms for neglected, 1,388.3 ms
for emerging, 91.2 ms for attention at offset 10,000, 107.4 ms for topic counts and 1,209.4 ms for the
sample timeline. These are isolated SQL executions. Browse and search figures above include HTTP handling,
concurrency and response hydration. [Full plans in execution order](../../../load/results/step-28-plans.txt) · [Reproduction queries](../../../load/plans.sql)

## Phases

| Phase | Scope                                                             | Days |
| ----- | ----------------------------------------------------------------- | ---- |
| A     | Load dataset, k6 scenarios, baseline report                       | 3–4  |
| B     | Keyset lenses, materialised values, pagination, viewer split, web | 5–7  |
| C     | Cache declarations and headers, ETag, compression, session cache  | 3–4  |
| D     | Pooler, replica, partitioning, as triggered                       | 3–5  |

## Verification

- Every changed query: `EXPLAIN (ANALYZE, BUFFERS)` at the reference size, before and after, pasted into the
  phase report.
- Keyset pagination: no row skipped or repeated while values change between pages (a test that mutates metrics
  mid-listing).
- Cache rules: a test asserts each `GET` endpoint's declared headers; a signed-in and an anonymous request to
  the same public resource return identical bodies; moderators never receive a cacheable response.
- Session cache: a revoked session is rejected on another instance within a second (`npm run test:pg`, two
  app instances on one database).
- The load test meets the budgets; the capacity table is updated with measured numbers.
- `npm run check`, `npm run test:pg`, `npm run test:e2e`.

## Documentation to update

`docs/agents/architecture.md` (scaling notes become decisions; ADR-11 amended for keysets),
`docs/agents/api-architecture.md` (a rule: public resources carry no viewer state),
`docs/developer/developer-guide.md` (pagination, caching, "declare cache rules for a new endpoint"),
`docs/developer/operations.md` (load testing, capacity, the scaling ladder).

## Risks

- **Caching something private.** The default for an undeclared endpoint is `no-store`, and the moderator rule
  is enforced centrally, not per route.
- **Stale reads after a write.** The web app already updates its own cache after mutations; with a 30 s shared
  cache, the acting user's view comes from the uncached viewer endpoint and from optimistic updates.
- **Breaking the bundled client.** Every shape change is made together with the web app in the same change.

## Implementation notes

### Step 28 · Phase A · 2026-12-15

Local `main` started at `dc23290fbddf7d81e2ca6d02e2f7120cf02782c2`. Sequence rows 1–27 were Done and matched the plans and commit history. Step 27's migration and account-security and account-leaving tests were present. The baseline repository check reached Prettier and reported the owner's existing spacing change in plan 08.

The [operator procedure](../../developer/operations.md#measuring-the-origin) builds the fixture with server-side set inserts. Each idea has an accepted revision, originator, initial stage, topic, four claims of its own and one shared claim. The facts retain retracted votes and their ledger entries. Sample text uses twelve product languages and a small vocabulary. This exercises common and selective lookups. Search relevance and the distribution of production prose require other data.

Fixture preparation runs the search module's full rebuild. For metrics it passes batches of 200 ideas to the operator's writer. Two transaction-local tables supply the batch's knowledge activities and idea evaluations for its correlated counts. They disappear at commit. A 201-idea fixture covered both a full batch and a one-idea remainder. The regular operator rebuild reproduced all 4,020 metric rows, including their timestamps, with the same whole-table digest. A second seed against an occupied fixture stopped before any fact insert.

On the growth fixture the ordinary counts query averaged 282.6 seconds over 34 completed 200-idea batches. After cancelling the next batch, the fixture builder replayed all 500 batches. The same counts query averaged 51.0 ms with the transaction-local inputs. These are PostgreSQL execution times for the counts query alone. The HTTP workloads use the normal public tables.

The audit predates localized responses and session cleanup. Localized routes already vary on language and credentials and set private cache control for a resolved session. The measured origin still uses offset lens queries, a per-request median for `neglected`, a per-idea stance count for `emerging`, and synchronous refresh on signal writes.

The load scripts, Compose statistics setup, operator procedure and capacity table are the phase A changes.
The synthetic page includes populated claims, comments, revisions and timeline entries. It has no argument
or involvement history. These fixed-concurrency samples establish comparison points for this fixture.
The source database `ipx_load_growth` and measured copy `ipx_load_run1` are in the isolated local
`ipx-step28-postgres-data` volume. The benchmark containers are stopped. Use a fresh copy for the next measurement.

`npm run docs:api` reproduced the tracked API files. `npm run check` passed with only the existing
plan 08 spacing edit temporarily excluded from Prettier. PGlite passed 385 tests with five PostgreSQL-only
skips. PostgreSQL passed all 390 tests. Both suites exercised and contract-checked all 106 endpoints.
The browser suite passed all 93 checks.

**Next eligible step.** Step 29, plan 09 phase B, has no recorded owner gate. Compare query and shape
changes against this baseline and verify current visibility while traversing a fixed ranking generation.

### Step 29 · Phase B · 2026-12-20

Local `main` began at `01a40488ec361825e2f2fdcdb456d154e813c406`. Sequence rows 1–28 were Done and matched the plan notes and local history. Step 28's growth archive, workload scripts, raw k6 results and SQL plans were present. The baseline repository check reached the owner's existing spacing edit in plan 08 at Prettier.

A ranked page now seeks within an immutable generation. The cursor binds the lens, filters, locale, actor, sort key and last ID. Composite lenses keep their secondary sort criteria through a stored rank, with descending idea ID as the final tie-break. First pages share a generation for one minute. Continuations have ten minutes from publication. Expired and mismatched cursors return HTTP 400 with `validation_failed` and the client can restart from page one. The origin evaluates visibility and filters before applying the limit and checks idea visibility again during hydration. Chronological pages use immutable fact keys.

The API regression test records six ideas in order, reads the first, then votes the last idea across the cursor boundary. It hides one unread idea before page two and a second before page three. The traversal returns every remaining visible ID exactly once in its original position. A fresh generation puts the newly popular idea first. Both database drivers exercised this case, rejection of expired and mismatched cursors, and the 500-node nearest-first graph limit.

Idea pages fetch signed-in viewer state separately with `private, no-store`. The same public detail is returned for the tested anonymous and signed-in member. The web client follows bounded pages for the changed lists, including embedded claim and profile pages and replies. A claim deep link outside the loaded page resolves by its idea–claim link. Topic reads cache aggregates by locale and moderation tier for 60 seconds, invalidate after related local commits, and recheck the returned idea references. Enforced moderation bypasses that cache. Profile reads cache contribution counts for 60 seconds.

#### Phase B growth comparison

The Step 28 fixture source was kept intact. The baseline replay and final build used separate fresh copies (`ipx_load_step29` and `ipx_load_step29_final`), the same four k6 workloads, in the same order, with the phase A quotas, pool and deadlines. The final copy was migrated, its rolling attention values filled from the existing votes, and the median computed before traffic. Jobs remained off during both runs. The signed-in workload retained the original one public read plus three writes per iteration. The separate viewer request is timed in the service trace.

| Workload  | Build           | Requests | Attempts/s |  p50 ms |  p95 ms |  p99 ms | Client failures |
| --------- | --------------- | -------: | ---------: | ------: | ------: | ------: | --------------: |
| browse    | Baseline replay |      324 |       4.48 |    20.7 |  5006.9 |  5009.5 |              35 |
| browse    | Phase B         |      324 |       5.23 |    15.5 |  5007.5 |  5013.3 |              34 |
| search    | Baseline replay |       60 |       1.38 |  2929.5 |  5589.9 |  6208.5 |               0 |
| search    | Phase B         |       60 |       1.50 |  2460.0 |  5173.7 |  5767.6 |               0 |
| signed-in | Baseline replay |       80 |       1.31 |  1894.9 |  2224.2 |  3039.1 |               0 |
| signed-in | Phase B         |       80 |       1.47 |  1688.3 |  2017.9 |  2955.6 |               0 |
| viral     | Baseline replay |      200 |       3.33 | 40164.6 | 59990.0 | 59991.5 |             197 |
| viral     | Phase B         |      200 |       3.33 | 40226.9 | 59997.1 | 59997.5 |             198 |

The first final signed-in run recorded a 27,935-second client request. Its elapsed time and tails are unusable. The signed-in comparison row uses a separate fresh migrated copy and the same two clients and 80 requests. Public signed-in reads had p95 254.9 ms and writes 2091.0 ms in the repeat. The final statement statistics retain the original four-run sequence. [Step 28 reference](../../../load/results/step-28-k6.json) · [Baseline replay](../../../load/results/step-29-before-k6.json) · [Final four-run results](../../../load/results/step-29-after-k6.json) · [Signed-in repeat](../../../load/results/step-29-signed-repeat.json)

The 34 final browse failures were all timeline HTTP 503s. Successful browse p95 fell from 513.1 ms in Step 28 and 357.2 ms in the replay to 141.1 ms. The full browse workload still missed the 150 ms read and 0.1% error budgets. Search had zero failures but exceeded its 300 ms target. Synchronous metric refresh and lock contention continued to dominate writes, which missed 250 ms, and the viral burst again reached the 60 s client deadline. No whole workload established a budget-compliant origin capacity.

The Step 28 top ten included the per-request emerging query and topic aggregation. Both were absent from the final top ten. The final four-run sample still spent 172.4 s in the synchronous knowledge-count refresh. One attention-generation publication entered the top ten at 2.59 s. Search ranking, timeline selection and the write path remain separate bottlenecks. [Baseline replay SQL](../../../load/results/step-29-before-statements.csv) · [Final SQL and block counts](../../../load/results/step-29-after-statements.csv)

| Isolated operation at growth size           |         Baseline replay |                       Phase B |
| ------------------------------------------- | ----------------------: | ----------------------------: |
| Warm attention page, including hydration    |                85.00 ms |                       9.01 ms |
| Warm emerging page, including hydration     |             1,048.75 ms |                       8.58 ms |
| Warm neglected page, including hydration    |               255.75 ms |                       6.94 ms |
| Attention at position 10,000, SQL execution |               144.06 ms |                       7.19 ms |
| Warm topics                                 | 146.97 ms, 3 statements |          1.27 ms, 1 statement |
| Warm profile                                | 19.32 ms, 12 statements |        6.93 ms, 11 statements |
| Resolve six levels of argument ancestry     |   4.72 ms, 6 statements |          1.11 ms, 1 statement |
| Argument detail with 125 direct replies     |            60,370 bytes | 10,244 bytes for the first 20 |
| Graph with six neighbours                   |   7.52 ms, 5 statements |         5.02 ms, 6 statements |

The Step 28 position-10,000 query took 91.2 ms. The phase B plan read 21 entries from the generation index and checked 21 current idea rows. On a cold generation the first attention, emerging and neglected requests took 1.75 s, 2.23 s and 0.74 s respectively. The ten cold first-page timings, including publication and hydration, totalled 13.87 s. One generation for each of the ten ranked lenses occupied 738,760 entries, or 121,503,744 bytes in a fresh copy of the entries table including its index. Overlapping generations, dead tuples and WAL require additional storage. Rolling attention backfill across 100,000 ideas took 50.47 s and the initial median took 179 ms. A daily job repairs the rolling window in locked batches of 200. Its isolated first batch, which included the most heavily voted ideas, took 6.92 s, within the 60 s worker statement deadline. A minute job refreshes the median and retires expired generations. The operator rebuild also republishes all ranked lenses.

The benchmark PostgreSQL container was returned to its original stopped state. The local volume retains the comparison copies.

The service measurements use the actual query parameters and include response hydration. Diagnostic replies and graph edges were added in rollback-only transactions on both copies. Sparse collections in the growth seed chiefly exercise the new response shape. A separate dense graph regression verifies truncation. [Baseline service timings and SQL plans](../../../load/results/step-29-before-reads.txt) · [Phase B service timings and SQL plans](../../../load/results/step-29-after-reads.txt) · [Baseline isolated plans](../../../load/results/step-29-before-plans.txt) · [Phase B deep-page and maintenance plans](../../../load/results/step-29-after-plans.txt)

`npm run docs:api` regenerated both API references. A second `npm run db:generate` found no schema changes. `npm run check` passed with only the existing plan 08 spacing edit temporarily excluded from Prettier. PGlite passed 390 tests with five PostgreSQL-only skips. `npm run test:pg -- --maxWorkers=4` passed all 395 tests on PostgreSQL 17. Both suites exercised and contract-checked all 110 endpoints. `npm run test:e2e` passed all 93 browser checks.

**Next eligible step.** Step 30, plan 09 phase C, has no recorded owner gate. Use GPT-6.2 Astra at high reasoning effort. Exercise shared-cache hits across identities and locales and verify that revocation takes effect when the session listener loses its connection.
