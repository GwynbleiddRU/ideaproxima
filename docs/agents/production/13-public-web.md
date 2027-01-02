# 13 — The public web: search engines, link previews, policies, browser telemetry

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/13-public-web-prompt.md`.

| Status     | Phase A done 2026-12-21. Phase B done 2026-12-22.                                                                                                                                                                                       |
| ---------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | Everything up to step 30: [05](05-localization.md) A–C2 (catalogues), [06](06-multilingual-content-and-search.md) (content languages), [07](07-moderation-core.md) B (the content policy), [09](09-read-scalability.md) C (cache rules) |
| Unblocks   | [10](10-deployment-and-operations.md) (it deploys and alerts on what this plan adds); the launch                                                                                                                                        |
| Size       | 2 sessions (steps 31 and 32) · 4–6 engineer-days                                                                                                                                                                                        |

## Outcome

An idea shared in a chat app shows its title and summary; search engines in every target region index ideas,
topics and profiles, and receive real 404s for anything missing or hidden; the content policy, terms, privacy
notice, help and contact details are readable inside the product; browser errors and real-user performance
reach the operators; and the interface is tested in the three browser engines people actually use
([audit](api-audit.md): WEB-1 to WEB-4).

The API audit looked at `/v1`. This plan covers what the 2026-11-18 review found in how the web app is
delivered.

## Phase A — Pages that crawlers and link previews can read (step 31)

**Before Step 31** (`apps/api/src/http/web.ts`): every client route received the same `index.html` with status 200.
Link previews never run JavaScript, so a shared idea shows only the generic page title; crawlers that render
little or no JavaScript (several of the search engines that matter in the target regions) see an empty shell;
a missing or hidden idea is a "soft 404" (status 200). Worse, the shell is only served when the request's
`Accept` header contains `text/html`, and several preview bots send `Accept: */*`, so they receive the API's
JSON 404.

### Design

- **A route table the server knows.** Export the client route patterns from one module in the web app
  (`apps/web/src/app/routes.ts`, used by the router) and give the server the same list (a shared constant in
  `packages/contracts`, or a generated JSON file). A test fails if the router and the server's list differ.
  A `GET` for a known pattern is a document whatever its `Accept` header; an unknown path is a 404 (the
  shell with status 404, so the web app's not-found page still renders).
- **Entity pages are rendered on the server, as an anonymous reader would see them.** For `/ideas/:idea`,
  `/topics/:slug`, `/people/:handle`, `/claims/:claim` and `/sources/:source`, a new middleware
  (`http/pages.ts`) loads the entity through the same service functions as the API, with an anonymous
  context, so every visibility rule applies. It is mounted **after** the network limiter (L1 of plan 03) and
  before session resolution: these responses cost a query or two, unlike static files, and must never depend
  on who is signed in. Static files and the shell for client-only routes stay in `webApp()`, with no
  database work.
- **Status codes.** A missing or hidden entity answers 404 with `<meta name="robots" content="noindex">`. An
  idea requested by id answers 200 with a canonical link to its slug URL; an old slug is not a concept here
  (slugs never change).
- **Head.** Into placeholders in `apps/web/index.html` (comments the build preserves; a test checks they are
  present in `dist/index.html`) the server writes: `<title>`; `<meta name="description">` (the summary, cut at
  a word boundary near 160 characters); `<link rel="canonical">` with an absolute URL built from
  `PUBLIC_BASE_URL` (plan 04); Open Graph (`og:type`, `og:title`, `og:description`, `og:url`,
  `og:site_name`, `og:image`, `og:locale` from the content language when known); `twitter:card` `summary`;
  and JSON-LD (`schema.org/CreativeWork` for ideas with `name`, `description`, `inLanguage`,
  `dateCreated`, `dateModified`, `about` as topic names and `author` as people; `Person` for profiles).
- **Body.** Inside `#root`, a minimal static rendition for readers without JavaScript: the title as `h1`, the
  summary, the topics as links, and a link to the full page. `createRoot()` replaces it on mount; nothing is
  hydrated.
- **This is user text going into HTML.** Every value is HTML-escaped for attributes and text; JSON-LD is
  serialised with `<`, `>`, `&`, U+2028 and U+2029 escaped (`<` …) so a title cannot close the script
  element. Tests feed hostile titles (`</script><script>alert(1)</script>`, `"><img src=x onerror=…>`,
  right-to-left overrides) through every field.
- **CSP stays valid.** The CSP hashes bare `<script>` blocks of `index.html` (the theme bootstrap). JSON-LD
  uses `<script type="application/ld+json">`, which the hash pattern does not match and browsers never
  execute; the bootstrap script must stay byte-identical. A test asserts the rendered page's inline scripts
  are exactly the allowed ones.
- **Utility routes are not indexed.** `account`, `sign-in`, `join`, `new`, `ideas/:idea/edit` and search
  result pages carry `noindex`.
- **Caching** follows plan 09's classes: entity pages use the public content class with an `ETag`, compressed
  like other dynamic responses; 404s are `no-store`. The page URLs are among those `setVisibility()` purges
  from the edge (plan 09's `cache.purge`), so a hidden idea's page leaves the CDN at once.
- **`robots.txt`**: allow the public pages; disallow `/v1/` and the utility routes; name the sitemap.
- **Sitemaps**: `/sitemap.xml` is a sitemap index; `/sitemaps/ideas-<n>.xml`, `topics.xml` and
  `people-<n>.xml` list visible entities, at most 50,000 URLs per file, with `lastmod` (an idea's newest
  accepted revision). Pages are keyset ranges. Apply the short public-content TTL and enqueue a purge for the affected shard when eligibility changes. Test against a previously warmed sitemap. Profiles are listed only once they have a
  visible contribution.
- **Languages.** URLs carry no locale (plan 05), so there is no `hreflang`. `<html lang>` stays the
  interface's; the content's language goes into `og:locale`, JSON-LD `inLanguage`, and the `lang` attribute
  of the static body block.
- **A preview image.** A static 1200 × 630 image in `apps/web/public/` with the site name, previewed in
  `designs/` and approved by the owner (decision 19 in the program).

### Verification

- Status: 200 for visible entities, 404 for missing and hidden ones (also with `Accept: */*`), 404 for an
  unknown path, 200 for every client-only route.
- Head and body content per entity kind; canonical for an id URL; escaping with hostile input in every field.
- `robots.txt` and the sitemaps: well-formed XML, limits respected, no hidden or held entity listed.
- A static file still costs no database query; an entity page costs a bounded number (assert with a counting
  wrapper); entity pages are limited by `net.requests`.
- The browser audit still passes (the static body block is replaced on mount; no layout shift budget broken).
- A plain HTTP fetch of an idea page, without JavaScript, contains its title and summary (the link-preview
  test).

## Phase B — Policies, help, contact, telemetry, browsers (step 32)

### Policy and help pages

- **Routes:** `/policies/content`, `/policies/terms`, `/policies/privacy`, `/contact`, and `/help`.
- **One source for each text**, in `docs/user/`: `content-policy.md` (written by plan 07, step 19),
  `terms.md`, `privacy.md`, `contact.md` and `user-guide.md`. The web build imports them as raw text (Vite
  `?raw`) and renders them with the existing `Markdown` component, so the repository and the product never
  disagree. Translations, when they exist, are `docs/user/<name>.<locale>.md`; without one, the English text
  is shown with a one-line note in the reader's language. Legal texts that are translated say which version
  prevails (the owner's call).
- **Skeletons.** `terms.md`, `privacy.md` and `contact.md` do not exist yet. Create them as skeletons with
  every owner-supplied part marked `TODO(owner): …` (the operator's identity, contact address for users,
  legal notices and authorities, governing law, the contribution licence). Plan 14 refuses a "ready" verdict
  while any `TODO(owner)` remains in these files.
- **Links:** the footer links to all five pages; registration links the terms and privacy notice beside the
  acceptance control of plan 04; the report dialog links the content policy; notices of plan 07 link the
  content policy by absolute URL.
- **Rendering rules:** relative links between these documents become in-app links; any other relative link
  (into the repository) is a test failure, because readers of the product cannot follow it.
- Mock-ups first: the policy page layout and the footer.

### Browser telemetry

Without it, a JavaScript error that breaks the editor in one browser, or a page that takes eight seconds on
mobile networks in one region, is invisible until someone complains.

- **`POST /v1/telemetry`**, catalogued, `mutates: false`, its own L2 policy `telemetry` (network scope,
  30 per minute), no session needed. The body is a strict schema: `{ kind: "error", message, asset, line,
column, route, release }` (message cut at 300 characters, `asset` a file name under `/assets/`, `route` the
  matched pattern, never a URL) or `{ kind: "vitals", route, lcp, inp, cls, ttfb, connection, release }`.
  Nothing else is accepted: no URLs with ids, no user text, no user agent string beyond what the request
  already carries.
- The server stores nothing in the database. It counts `web_errors_total{route, release}`, observes
  `web_vitals_seconds{metric, route}` and `web_cls{route}` histograms, and logs error reports at `warn` with
  the request id.
- The web app reports uncaught errors (`error`, `unhandledrejection`, the router's error component) and
  samples vitals at 10 % of page loads, sending with `navigator.sendBeacon` at most once per page per kind.
  Measuring INP correctly is subtle; the `web-vitals` package (small, no network access of its own) is an
  acceptable dependency under the dependency policy, or an equivalent `PerformanceObserver` implementation
  with tests.
- Plan 10 adds the alert (error rate per release) and the dashboard panels.

### Browsers

- The browser audit's end-to-end project runs on Chromium, Firefox and WebKit, plus a phone viewport on
  WebKit (`audit/playwright.config.ts`); screenshots and the performance budget stay on Chromium. CI installs
  the three engines; run them as a matrix so the pipeline does not get three times slower.
- Fix what fails. Anything that cannot be fixed is listed in the user guide's browser support note.

### Verification

- Each policy page renders in English and falls back correctly for a locale without a translation; no
  repository link survives in rendered pages; footer and registration links resolve.
- Telemetry: a valid report is counted; an invalid one is 400; the limit answers 429; a report never appears
  in the database; the web app sends one report for a thrown error (unit test) and none when the endpoint
  fails.
- `npm run test:e2e` green on all three engines.

## Documentation to update

`docs/developer/developer-guide.md` (server-rendered page metadata, the route table, the policy-page
mechanism, telemetry, browser support), `docs/developer/operations.md` (`PUBLIC_BASE_URL` for canonical
links, the new metrics, how to verify a link preview), `docs/agents/architecture.md` (amend ADR-20: the server
renders metadata for entity pages), `docs/user/user-guide.md` (browser support), `audit/README.md`
(engines), the roadmap (P1-6, the search-engine item, is done).

## Risks

- **Injection through metadata.** User text reaches HTML attributes and a script element. The escaping is
  tested with hostile input in every field, and the CSP stays strict.
- **Database work on page views.** Entity pages are cached at the edge for 30 seconds and limited by
  `net.requests`; static files remain free.
- **Drift between the router and the server's route list.** A test compares them.
- **Placeholder text shipped as policy.** Plan 14 blocks the launch while a `TODO(owner)` remains.

## Decisions for the owner

1. The owner approved the site description and preview image on 2026-12-21 (program decision 19).
2. The texts of the terms, the privacy notice and the contact page (program decisions 8 and 16).

## Implementation notes

### Step 31 · Phase A · 2026-12-21

Started on local `main` at `8f87791df75ab44543a74b6b946b188027adfe4e`. Rows 1–30 were Done and matched local history. Verified Step 30's cache catalogue, conditional response middleware, visibility jobs, purge paths, proxy regression and growth results. The baseline `npm run check` passed typechecking and lint and stopped at Prettier on the existing plan 08 spacing edit. The untracked skills and that edit stayed local.

**Decision 19.** The owner approved the description and 1200 × 630 card together after reviewing `designs/public-web-preview.png`. The description is “Explore ideas for humanity’s future, follow the evidence and discover how one idea could make others possible.” The [English catalogue](../../../packages/i18n/catalogs/en/pages.ts) supplies the document copy. The [PNG](../../../apps/web/public/preview.png) is byte-identical to `designs/public-web-card.png` and uses the existing mark and Literata wordmark.

**Delivery.** The router imports the dependency-free [shared paths](../../../packages/contracts/src/routes.ts) directly. The route test compares them with the mounted tree. The API's `app.ts`, `http/web.ts`, `http/pages.ts` and `http/cache.ts` split in-memory shells and files from reads behind `net.requests`. Entity lookups use the API's visibility and projection helpers with a null actor and the deployment's moderation settings. This avoids hydrating rating and discussion lists for a preview. The counting test measured **four SQL statements** for an idea by ID, including its author, redactions and topics. The image, account shell and robots file together used zero. A conditional hit still renders at the origin.

The web build preserves both placeholder locations. The hash-authorized bootstrap is unchanged. React replaces the short body and title on mount and drops the original head metadata on navigation. No hydration, extra runtime or third-party request was added.

**Raw HTTP.** A Node fetch with `Accept: */*` against the isolated production build on port 3100 returned the results below. The claim and source IDs came from the demo idea's evidence and change on reseed. The idea HTML contained `<h1>Water-cleaning nanorobots</h1>`, the summary “Autonomous nanoscale machines capable of detecting and removing specific contaminants from water.” and links to Environment and Technology.

| Document                           | HTTP | Preview                                                                                                             |
| ---------------------------------- | ---: | ------------------------------------------------------------------------------------------------------------------- |
| `/ideas/water-cleaning-nanorobots` |  200 | English CreativeWork, accepted revision date and author. The ID form points to the same slug.                       |
| `/topics/technology`               |  200 | Technology, with the English topic description                                                                      |
| `/people/demo-mira`                |  200 | Person, Mira Okafor (demo), with her fictional engineering bio                                                      |
| `/claims/<id>`                     |  200 | English statement about selective binding sites, used as the description                                            |
| `/sources/<id>`                    |  200 | Illustrative review of molecular recognition chemistry, falling back to the title for missing bibliographic details |
| `/ideas/not-present`               |  404 | Shell with noindex and private no-store                                                                             |

Successful anonymous HTML and XML use the content class with `max-age=0, s-maxage=30, stale-while-revalidate=30`, encoding variance and a weak validator. Gzip and plain HTML shared the ETag. Revalidation returned 304 with no body. A signed-in browser received identical HTML with private no-store. Only paths the worker can purge are shareable. The escaping regression passes closing scripts, injected attributes, quotes, ampersands, a direction override and Unicode line separators through the renderer and parses the JSON-LD back. The build audit compares the executable inline script with the template and parses all sitemap XML.

**Visibility and sitemaps.** `modules/catalog/sitemap.ts` builds `/sitemap.xml` and one-based `/sitemaps/ideas-N.xml`, `people-N.xml` and `topics.xml` (then `topics-2.xml` if needed). The query locates the start key by rank and seeks up to 50,000 recorded IDs before filtering. The 50,001-ID fixture returned 49,999 visible URLs on shard one and the final ID alone on shard two. Deep boundary lookup still reads earlier index entries. Idea lastmod uses the accepted revision projection. Topics and profiles use creation dates because their rows lack modification timestamps. Profiles require an active account and visible knowledge activity or source registration.

Publication holds follow a different path from `setVisibility`. The ledger write queues invalidation for publication, including a held replacement, and the hold release queues it again. The worker resolves revision parents and invalidates contributor shards when a parent can affect other authors. Name redactions also evict affected idea cards in batches. The visibility matrix exercises all five document types and the sitemap routes, including requests with moderator credentials. A test proxy verified eviction and restoration after warming both idea aliases and shards, hiding an idea, holding a replacement, releasing it and redacting an author's display name. A held claim returned 404 even with reviewer credentials. The external purge adapter remains Step 36.

**Checks.** `npm run docs:api` reproduced both generated files. `npm run check` passed with only plan 08 temporarily excluded from Prettier. The ignore file was restored. PGlite passed 405 tests with six PostgreSQL-only skips. `npm run test:pg -- --maxWorkers=4` passed 411 tests on PostgreSQL 17.12. Each full run exercised and contract-checked all 110 endpoints.

The initial Chromium audit reported the browser's resource error on the deliberately missing Arabic fixture. Its trace identified only `/missing-fixture`. The spec now requires HTTP 404 there and 200 on the other pages, with the console exception scoped to that path. `npm run test:e2e` passed all 96 Chromium checks. First visits to the demo idea in English and Russian each transferred 159.9 KB of compressed JavaScript against a 160 KB budget. LCP was 224 and 228 ms respectively, with CLS 0.001 for both. The policy links, Firefox and WebKit projects, telemetry and cross-engine CI belong to phase B.

**Next eligible step.** Step 32, plan 13 phase B, uses GPT-6.2 Sol at medium reasoning effort and `prompts/api/13-public-web-prompt.md`. Preview the policy layout and footer in `designs/` for owner approval before implementation. Confirm decision 16 and keep unresolved operator, legal and licence text as `TODO(owner)` under decisions 8 and 16. The owner must supply it before launch.

### Step 32 · Phase B · 2026-12-22

Started on local `main` at `6911ce2bd7e7546d95d1d98adb29c34232b8617a`. Rows 1–31 were Done and matched local history. The focused Phase A regression run passed 44 checks for public routes, rendering, visibility, invalidation and holds. The baseline `npm run check` passed typechecking and lint and stopped at Prettier on the existing plan 08 spacing edit. That edit and the untracked skills stayed local.

**Owner approval and decision 16.** The owner approved `designs/policy-pages-step-32.html` before implementation. The owner confirmed keeping placeholders for the operator identity and the contacts for users, legal notices and authorities until launch. The footer now gives the English tagline a full line on narrow screens and offers a labelled theme selector. The terms, privacy notice and contact page contain `TODO(owner)` for the operator details, governing law, contribution licence and approved legal texts. Decisions 8 and 16 still require owner-supplied text before launch.

**Pages and links.** The shared route table includes `/policies/content`, `/policies/terms`, `/policies/privacy`, `/contact` and `/help`. The app imports the existing content policy and user guide and the three new Markdown skeletons from `docs/user`. The document navigation, footer, registration terms control and report dialog use the public routes. The existing moderation workflow test verifies the absolute content policy link in delivered mail. Localized Markdown files are selected by locale. Missing translations display English with a note in the display language. Links between documents map to public routes and heading anchors.

**Telemetry privacy.** `POST /v1/telemetry` is public and nonmutating, with a 30-per-minute network budget. The strict body accepts a route pattern, a controlled error category and optional build coordinates, or sampled LCP, INP, CLS and TTFB with a coarse connection category. It excludes URLs, user input, raw exception messages, stack traces and account identifiers. The endpoint skips session resolution. The HTTP regression accepts both report kinds through a database proxy that throws on access, checks the metrics and request-ID log, rejects invalid bodies with 400, and exhausts the budget with 429. `web_errors_total`, `web_vitals_seconds` and `web_cls` feed the later observability work. The client uses one beacon attempt per kind, with no retry. The lazy `web-vitals` collector handles INP and browser lifecycle differences and samples 10% of full page loads.

**Checks.** Generated API reference and OpenAPI include telemetry. `npm run check` passed with only the pre-existing plan 08 spacing edit temporarily excluded from Prettier. The ignore file was restored. PGlite passed 408 tests with six PostgreSQL-only skips. PostgreSQL 17.12 passed all 414 tests on an isolated Compose database, which was removed after the run. Both full runs exercised and contract-checked all 111 endpoints.

**Cold Chromium budget.** The performance spec forces the 10% branch on every measured page, so the transfer includes the collector. Moving browser vitals, route-specific English strings and non-entry helpers out of the initial application chunk brought the sampled idea transfer within the existing budget at the audit's precision.

| Route         | Initial sampled JavaScript (KiB) | Final sampled JavaScript (KiB) | LCP (ms) |   CLS |
| ------------- | -------------------------------: | -----------------------------: | -------: | ----: |
| Home          |                            161.2 |                          150.8 |      300 | 0.008 |
| Explore       |                            141.3 |                          139.3 |      220 | 0.005 |
| Demo idea, en |                            161.8 |                          159.7 |      316 | 0.001 |
| Demo idea, ru |                            161.9 |                          159.8 |      336 | 0.001 |

**Browser verification.** `npm run test:e2e -- --retries=1` exited 0 with 359 checks across Chromium (101), Firefox (97), desktop WebKit (97) and WebKit phone (64). Firefox's dark search scan and home keyboard shortcut timed out on initial navigation, and its immediate account-mail fixture encountered an interrupted navigation. All three passed on retry. The audit uses a fresh database and separate ports for each project. Viewport assertions account for WebKit rounding and Windows page zoom. The compact hero keeps the first-screen controls visible, the idea dialog restores focus to its trigger, and the registration fixture leaves time for slower worker startup.

The policy tests followed each footer link and checked the registration and report-dialog destinations, the Russian fallback note and the Markdown table. The footer tagline stayed on one line at 320 and 800 px, and the theme selector changed the document theme in all projects. The real error beacon omitted the thrown message and query string. The sampled vitals beacon retained the initial route pattern through client navigation and sent once. The wildcard HTML, no-script reading and sitemap checks from Phase A passed in the same matrix.

**Next eligible step.** Step 33, plan 10 phase A, uses GPT-6.2 Astra at high reasoning effort and `prompts/api/10-deployment-and-operations-prompt.md`. Confirm decision 12 and record any owner choices before production actions.

### WEB-01

**2026-12-31 UTC · Q81.** A clean ordinary build of `f9d920f` contained
73 maps, 66 with embedded text matching 120 distinct files under
`apps/web/src`. The corrected ordinary build and both
[stamped builds](10-deployment-and-operations.md#web-01) each contain
114 scripts, 28 styles, 21 fonts and four root files. The [build check](../../../apps/web/check-dist.mjs)
found zero maps, debug references or verbatim original files. Keep this
check active in all build modes. Server-side maps stay outside the web root.

**Private debugging.** Run `npm run dev` locally. In the browser's Sources
panel open `src/pages/about/AboutPage.tsx`, break on `const t = useMessage();`
and visit `/about`. Chromium on loopback paused inside `AboutPage`.
The Vite development map resolved generated line 42 to original line 46,
verified against the checkout. No production maps or external debug service
are required. The server test places maps and original files on disk and
requires GET and HEAD 404s with no-store even with query strings.

**Verification.** In an isolated checkout with only WEB-01 applied,
`npm run check` passed (baseline 439, now 440 tests across 58 files,
six PostgreSQL-only skips). All 111 catalogued endpoints were exercised
and contract-checked. All four Node publication and frontend guard tests
passed. The existing npm high threshold passed with four affected packages
(one low, three moderate). Recheck the expanded minimatch and
`@isaacs/nonrecursive-glob-match` findings under [DEP-01](launch-remediation.md#dep-01).

`npm run test:e2e` with the existing CI settings exited 0. Chromium passed
104 in 5.3 min, WebKit phone 67 in 4.9 min, desktop WebKit 100 in 10.0 min
and Firefox 97 first try plus three on retry in 12.1 min. Each project
skipped the optional pseudo-locale test. The dark connections screen and
anonymous search timed out waiting for page load. The light independent
restoration trace still had navigation to `/moderation/cases` open at
timeout. Keep [WEB-02](launch-remediation.md#web-02) open. No browser
checks or timeouts changed.

### WEB-02

**Step 41 · Plan 13 B · 2027-01-01 UTC.** Started on local main at
`6370ca908af98b66dbc9322449a7cdc351b60df9`. Verified the preceding
[DEP-01 work](10-deployment-and-operations.md#dep-01-item-3) with all
11 policy tests and the unchanged Step 40 v1 snapshot. Used clean local
copies excluding the unrelated plan 08 edit, Node 24.16, npm 11.19,
Playwright 1.63 and Firefox 155 (1543). Each project had one worker,
fresh demo PGlite data and staff roles, separate fixture ports, the
standard unstamped production build, `CI=1` and `--retries=0`.

**Diagnosis before changes.** Ran `node audit/run-e2e.mjs --workers=1 --retries=0`
after the baseline build with `AUDIT_PORT=41500`. The four projects ran
together. Temporary Firefox listeners recorded main frame navigation,
outstanding requests, document events, navigation timing, fonts and
rendered content. Kept raw traces private. Each failure was a first
navigation from a blank tab. The trace still showed `goto` waiting for
load after the browser itself reported `load` and `pageshow`.

| Firefox trace (SHA-256 prefix)  | Test limit | Requests | Native load end | Links in main | Last sample |
| ------------------------------- | ---------: | -------: | --------------: | ------------: | ----------: |
| Dark connections `45a691380808` |       60 s |       34 |          126 ms |            22 |      46.2 s |
| Claim evidence `8274b788f57c`   |       60 s |       41 |          124 ms |            23 |      49.0 s |
| Dark reviewer `c935543c2224`    |      150 s |       25 |          104 ms |             2 |      48.1 s |

Counts are for the affected page. Documents and data returned 200,
except the expected anonymous session 401 on the first two. The dark
appeal stalled at the same reviewer visit to `/moderation/cases` as
[section 9](launch-readiness.md#9-public-web). Session and case list
both returned 200. At the first sample around one second and again at
the last, each document was complete with loaded fonts, no incomplete
images and no outstanding requests. The light reviewer completed load
at 100 ms and advanced. Confirmation, home and 360 × 740 passed here.

On port 41503 the isolated Firefox selection with `--trace on` passed
12/12 in 58.9 s. The three corresponding native loads took 110, 86
and 98 ms. Each successful visit had the initial frame navigation,
the router's same-document update and both Playwright lifecycle events.
Failing visits had only the same-document update in the page observer.

**Protocol comparison.** Cycled confirmation, home, connections and
evidence across 100 fresh tabs per project, one worker each, running
axe on alternate visits. Separate Firefox-only runs passed 100/100
with and without those scans. Under four-project load the diagnostic
3 s navigation probe stopped at Firefox sample 47 (zero-based). The
adapter reported `Page.navigationStarted` for `nav-401`, no matching
`Page.navigationCommitted`, then `Page.sameDocumentNavigation` and
`Page.eventFired` for DOMContentLoaded and load. A direct evaluation
read the correct evidence page, complete at 131 ms. The pinned
Playwright implementation waits for a new-document commit before
checking lifecycle state. Changing only `waitUntil` would still wait
on the missing event. The underlying browser race is unresolved.

**Negative control.** A first attempt waited directly for native
load timing. It passed 400 diagnostic visits and a full matrix but
failed a separate forced-loss experiment. Dropping the first HTTP
`Page.navigationCommitted` per Firefox session in a disposable test
process left subsequent locator actions waiting for the navigation.
Discarded that approach and repeated acceptance.

**Correction.** [The shared helper](../../../audit/e2e/helpers.ts)
establishes the origin and opener policy on the server's script-free
`/robots.txt` when leaving `about:blank` in scripted Firefox tests.
It requires HTTP 200, plain text, the exact probe URL and complete
document state. Every tested page still uses a single ordinary
`page.goto` with its default load wait. Other browsers, the no-script
journey and later visits require no probe. No application,
security header, engine preference, v1, timeout or axe rule changed.
The [scan](../../../audit/e2e/accessibility.spec.ts) also requires a
mounted main heading before network and font settling. The
[regression](../../../audit/e2e/public-web.spec.ts) holds an image
through the interactive state and requires one visit, load completion,
HTTP 200 and the fragment. CI now runs with zero retries too.

Repeated forced loss in six separate tabs on the isolated server.
For home, confirmation and evidence, direct `goto` hit the diagnostic
3 s limit despite a complete document and a rendered heading checked
through native evaluation. With the correction, the missing event
affected the probe and all three real visits returned 200, reached
complete state on the expected path and passed the heading locator
check (596, 446 and 530 ms per case). The temporary event filter
and diagnostic time limit are absent from acceptance runs.

**Targeted acceptance.** Ran this command three times in separate
processes on port 41503 with fresh fixtures. All 13 tests passed
each time (56.7, 56.7 and 56.6 s). No skips, failures or retries.
The isolated baseline used the same selection except the new held
image test. This covers both themes for home, connections, confirmation
and independent appeal, anonymous home and claim evidence, the small
phone and the previously affected contact footer.

```bash
CI=1 AUDIT_PORT=41503 npx playwright test -c audit/playwright.config.ts \
  --project=firefox --workers=1 --retries=0 \
  --grep 'first document waits|idea connections|claim marker|confirm email change|home presents|small phone 360|independent restoration|footer theme selector|accessibility .*home$'
```

**Four-project acceptance.** `CI=1 AUDIT_PORT=41500 npm run test:e2e -- --workers=1 --retries=0`
exited 0. Both matrices skipped only the optional pseudo-locale build
once per project. No retries. Durations include fixture startup and
overlap across projects. The baseline had diagnostic listeners, so the
times describe these audit runs only.

| Project        | Baseline passes | Failures |    Time | Final passes | Failures |    Time |
| -------------- | --------------: | -------: | ------: | -----------: | -------: | ------: |
| Chromium       |             104 |        0 | 4.0 min |          105 |        0 | 4.1 min |
| Firefox        |              97 |        3 | 9.2 min |          101 |        0 | 5.2 min |
| Desktop WebKit |             100 |        0 | 6.9 min |          101 |        0 | 7.1 min |
| Phone WebKit   |              67 |        0 | 3.4 min |           68 |        0 | 3.6 min |
| Total          |             368 |        3 |         |          375 |        0 |         |

All 192 primary accessibility scans passed (24 pages × two themes
× four projects), alongside the other axe, browser and performance
checks. Firefox light and dark appeals completed in 12.8 and 12.2 s.
The four Chromium budget samples peaked at 155.4 KiB JavaScript,
17.5 KiB CSS, 256 ms LCP and 0.008 CLS.

**Repository checks.** Clean installation with
`npm ci --prefer-offline --ignore-scripts --no-audit --no-fund`.
Baseline and final `npm run check` each passed 440 tests in 58 files
with six PostgreSQL-only skips. All 111 endpoints were exercised and
contract-checked. The final check resolved 2,001 documentation links,
passed both builds and checked 167 frontend distribution files.
No SQL, locking, schema or contract changes.

The [next local brief](launch-remediation.md#web-03) covers revision
telemetry. Hosted CI must repeat WEB-02 on the authorized candidate.
Step 41 remains open and the launch verdict stays **Not ready**.

### WEB-03

**Step 41 · Plan 13 B · 2027-01-02 UTC.** Verified WEB-02 at
`fa13ccc9297a1ffd8fcd36016d20f0fa96cfa8f2` on main. Checked the first
Firefox navigation helper, zero retries and all seven saved pass receipts
(three selections and four projects). The v1 baseline still matches
Step 40. Clean local copies kept the unrelated plan 08 edit separate.
Used Node 24.16, npm 11.19 and Playwright 1.63 with one worker per
project, fresh demo fixtures, `CI=1` and `--retries=0`.

**Reproduction.** The [reporter](../../../apps/web/src/lib/browser-telemetry.ts)
uses the Vite stamp or `unknown` when absent. After the baseline check,
saved the unstamped web distribution and rebuilt with
`VITE_APP_COMMIT="$(git rev-parse HEAD)" npm run build -w @ideaproxima/web`.
Unset the build variable and ran `node audit/run-e2e.mjs policies.spec.ts --grep 'browser beacon|sampled vitals' --retries=0`.
All eight original assertions expected `unknown` and received the full
checkout SHA. No change to production reporting was needed.

**Correction.** [CI](../../../.github/workflows/ci.yml) keeps the entire
unstamped audit and rebuilds the web workspace at the checked-out SHA.
Each matrix job checks both stamped events against the independent
workflow SHA in `AUDIT_EXPECTED_RELEASE`. The [spec](../../../audit/e2e/policies.spec.ts)
defaults to `unknown` and accepts only that literal or 40 lowercase hex
digits. Test discovery rejected `fa13ccc` and selected eight tests with
the default. No expected value comes from browser or image output.

The tests count all native beacon attempts on each page. Two throws
must produce one error and two page hides one sampled vitals report
in the separate navigation case. Both require the exact destination
`/v1/telemetry`, HTTP 200, the strict v1 schema, initial route pattern
`/ideas/$idea` and exact release. The raw body must omit the slug,
private query, thrown text, email and absolute URLs. The error keeps
only the controlled category and empty diagnostics. The vitals check
requires numeric TTFB and the entire field list.

**Evidence.** Follow the [local commands](../../../audit/README.md#telemetry-revisions).
Used `node audit/run-e2e.mjs --grep @telemetry --retries=0` for the
stamped selections. Each positive cell counts error + vitals.

| Web assets and independent expectation |   Chromium |    Firefox |     WebKit | Phone WebKit |
| -------------------------------------- | ---------: | ---------: | ---------: | -----------: |
| Unstamped, `unknown`                   |      1 + 1 |      1 + 1 |      1 + 1 |        1 + 1 |
| Full checkout SHA                      |      1 + 1 |      1 + 1 |      1 + 1 |        1 + 1 |
| Same build, wrong last digit           | 2 rejected | 2 rejected | 2 rejected |   2 rejected |
| Published run 41 web assets            |      1 + 1 |      1 + 1 |      1 + 1 |        1 + 1 |

With `AUDIT_EXPECTED_RELEASE=unknown` and `AUDIT_WEB_ROOT` pointing to
the saved unstamped build, `node audit/run-e2e.mjs --workers=1 --retries=0`
passed 375 tests. Chromium passed 105 (5.3 min), Firefox 101 (6.6 min),
desktop WebKit 101 (8.9 min) and phone WebKit 68 (4.3 min). Each skipped
only the optional pseudo-locale build. Zero failures or retries. All
192 primary accessibility scans and four performance budgets passed.
With both overrides unset, a separate focused run against the final
`npm run check` build passed 8/8.

The stamped selection passed 8/8. Without rebuilding, changed only
the expected revision from ending `a8f2` to `a8f3`. Exit 1, all eight
diffs showed that exact release mismatch. Each of the eight failure
traces recorded one telemetry POST to the exact endpoint with HTTP 200.
There were no startup errors, skips or retries. The negative control
runs separately from acceptance.

**Historical digest.** Copied the web distribution from the cached
[run 41](10-deployment-and-operations.md#web-01) digest
`sha256:f8b7082de9368bc8bee84c1132a4db6ef4c8389e0e8ba7e8159403641dcd68ef`
without starting the image. Excluded 73 maps from the fixture and
verified all 167 remaining files byte for byte. Set `AUDIT_WEB_ROOT`
to this copy and used the current isolated API. Git resolved the
recorded run revision to `f9d920f687f5c626c00344b62aa6dff9491b5100`.
All eight passed. The old image remains unsafe for rollback.

**Repository checks.** Installed with
`npm ci --prefer-offline --ignore-scripts --no-audit --no-fund`.
Baseline and final `npm run check` passed. Each ran 440 tests in 58
files with six PostgreSQL-only skips and exercised and contract-checked
all 111 endpoints. The final check resolved 2,017 links in 72 Markdown
files, built both workspaces and checked 167 frontend files. Compared
the parsed workflow to the baseline. Only the browser job changed.
No application, security gate, SQL or v1 changes.

**Outstanding.** [CI-01](launch-remediation.md#ci-01) requires separate
authorization to push and publish. Verify the hosted matrix and repeat
the telemetry checks against the exact replacement digest with its
independently recorded candidate SHA. Continue locally with
[SEC-L1](launch-remediation.md#sec-l1). Launch stays **Not ready**.

### DOC-01

**Step 41 · 13 B · 2027-01-02 UTC.** Compared the [testing guide](../../developer/developer-guide.md#testing)
with the runner, Playwright project filters and both CI telemetry passes at `cc3591e`.
Phone WebKit covers four spec files. Budgets and the separate screenshot set use
Chromium. [Plan 14](14-launch-readiness.md#doc-01) records discovery and command checks.
No browser rerun or hosted evidence. The policy import has no approval filter.
Keep translated drafts outside it until approved. [I18N-02](launch-remediation.md#i18n-02)
remains at 0/48. Continue locally with REG-01.
