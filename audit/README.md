# Browser audit

Playwright checks of the **production build** in Chromium, Firefox and WebKit, against an isolated server with a
fresh demo database. Your local data (`apps/api/.data`) is never touched.

```bash
npm run test:e2e            # build, then end-to-end flows + accessibility + performance budgets
npm run audit:screenshots   # build, then every page in desktop/mobile × light/dark
npx playwright show-report audit/artifacts/report-chromium   # the Chromium report and failure traces
```

Install the engines with `npx playwright install chromium firefox webkit`. The desktop projects run on
all three engines. The `webkit-phone` project runs accessibility, localization, policies and public-document
journeys with the iPhone 13 device settings. Screenshots and performance budgets use Chromium.
Each project gets its own demo database. Locally the runner builds once and starts the projects on
separate ports. CI runs one project per job. Both default to zero retries.

## What is checked

`e2e/public-web.spec.ts` checks the built HTML placeholders, a raw wildcard HTTP request, a signed-in
visit, replacement of the preview on mount, navigation, reading without JavaScript and XML parsing of the
sitemap index and each linked shard. The Arabic missing-page fixture expects a real document 404.

`e2e/policies.spec.ts` follows the public document links, verifies the terms and privacy links in
registration and the content-policy link in the report dialog, and checks the fallback and phone footer.
It sends error and vitals beacons to the origin and checks the fields that were sent. The performance
spec forces the vitals sample to include the collector in each first-visit transfer budget.

| Spec                        | What it proves                                                                                                                                                                                                                                                                                                                    |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `e2e/browse.spec.ts`        | Reading works without an account: home (lens tabs, domains), lenses and filters, topics with real counts, every view of an idea, claim evidence on demand, search, not-found pages, the sign-in detour for contributions, and the API still answering under `/v1`. No console errors.                                             |
| `e2e/hero.spec.ts`          | The home hero fills exactly the visible area under the header, with headline, search and both calls to action fully visible and no horizontal scroll, on seven screens from 360×740 to 1440×900; `/` focuses the search.                                                                                                          |
| `e2e/contribute.spec.ts`    | The whole contribution loop as a newcomer: join → propose an idea → take a stance → evaluate → add a claim → attach evidence (with its limitations) → argue → comment → publish a revision → sign out.                                                                                                                            |
| `e2e/accessibility.spec.ts` | axe-core WCAG 2.1 AA scans of 24 pages in the light **and** dark theme. Serious and critical violations fail; minor ones are annotated in the report.                                                                                                                                                                             |
| `e2e/localization.spec.ts`  | Language switching, failed-save retry, English fallback, RTL and LTR transitions, and Arabic mobile axe scans in both themes. The Arabic fixture covers discovery, idea tabs, the editor, topics, search, the ledger, profiles, account settings, standalone knowledge and principles pages, dialogs, toasts, and error recovery. |
| `e2e/performance.spec.ts`   | First-visit (cold cache) budgets for the entry pages: compressed JS ≤ 160 KB, CSS ≤ 25 KB, LCP ≤ 2.5 s, CLS ≤ 0.05. Measured values go to `artifacts/performance.json`.                                                                                                                                                           |
| `e2e/screenshots.spec.ts`   | Not a test: the screenshot set for visual review, `artifacts/screenshots/<viewport>-<theme>/<page>.png`.                                                                                                                                                                                                                          |

## How it runs

`playwright.config.ts` starts `server.ts`, which seeds a throwaway PGlite database with the demo data and serves
`apps/web/dist` + `apps/api/dist` on port 3100 (override with `AUDIT_PORT`). Rate limits are disabled there so the
specs can sign in repeatedly. Specs run in one worker because they share the database.

The default browser context uses English. Locale scenarios set their own page preference, including the Russian
idea-page visit in the performance audit. Everything under `artifacts/` is generated (reports, traces,
screenshots, metrics) and ignored by git.

The localization spec exercises the German, Arabic and Japanese drafts across discovery, all idea tabs,
the editor, account access, moderator routes and the English policy fallback. It also checks Arabic
accessibility in light and dark themes. The optional pseudo-locale screenshot uses an audit-only web build.

```bash
npm run build -w @ideaproxima/api
npm run build -w @ideaproxima/web -- --mode locale-audit --outDir ../../audit/artifacts/pseudo-web
AUDIT_WEB_ROOT="$PWD/audit/artifacts/pseudo-web" AUDIT_PSEUDO=1 \
  npx playwright test -c audit/playwright.config.ts --project=chromium --grep "pseudo-locale"
```

## Writing specs

- Use `openDocument(page, path)` from `e2e/helpers.ts` for scripted app visits. Firefox can lose
  the initial document commit event even when the browser finishes loading. On that first visit
  the helper establishes the origin with the server's static `/robots.txt` before using
  `page.goto` with its normal load wait for the requested page. Other engines and subsequent
  visits go straight to the requested page. Keep the script-disabled
  reading test on direct navigation. Check the actual UI after loading and retain `settle` for
  network and font readiness where needed.
- Select by role and accessible name (`getByRole("button", { name: "Evaluate" })`), as assistive technology does.
  If a selector is hard to write, the UI is probably hard to use.
- Use `watchErrors(page)` from `e2e/helpers.ts` and assert it is empty at the end: a console error is a bug.
- Specs that create data should use unique names (`Date.now().toString(36)`), so reruns against a reused server
  stay independent.
