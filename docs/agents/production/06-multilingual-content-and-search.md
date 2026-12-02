# 06 — Multilingual content and search

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/06-multilingual-content-and-search-prompt.md`.

| Status     | Complete. Phase A done 2026-11-27 (step 15), phase B done 2026-11-29 (step 17), phase C done 2026-12-02 (step 18).                                |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | [05](05-localization.md) A–C2 (the locale list, `packages/i18n`, the web runtime); phase B also [07](07-moderation-core.md) A (`setVisibility()`) |
| Unblocks   | Language routing in [07](07-moderation-core.md) and [08](08-ai-moderation.md); [11](11-semantic-search.md)                                        |
| Size       | 3 sessions (steps 15, 17, 18) · 11–15 engineer-days                                                                                               |

## Outcome

An idea written in Russian, Chinese or Arabic gets a readable URL, is found by a search in its own language
with the inflections and word boundaries that language needs, declares what language it is in, and can be
filtered by it, with no PostgreSQL extension ([audit](api-audit.md): I18N-1, I18N-2, I18N-3, I18N-6,
PERF-4; open question 11).

## Design

### 1. Content has a language

Record canonical BCP 47 tags (`ru`, `ja`; Chinese can include its script: `zh-Hans`,
`zh-Hant`), with `und` for "not determined":

| Content                                                      | Where the language comes from                                                                                               | Stored                                                                              |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Idea narrative                                               | **Declared** by the author; the editor preselects the interface language and suggests a correction when detection disagrees | `IdeaContent.language` in the revision (a fact) and the projection `ideas.language` |
| Claims, evidence, arguments, comments, initiatives, outcomes | Sent by the client if known, otherwise **detected** at write time, otherwise inherited from the idea, otherwise `und`       | A `language` column on each table, written once at insert                           |

- The new columns are not in any guard's list of changeable columns, so the history guards make them
  immutable: "the language recorded when this was written" is itself a fact. Existing rows get `und` from the
  column default. Changing an idea's language is a revision, with history, like any other content change.
- Any well-formed tag is accepted and stored. The twelve product languages are "first-class" (dedicated search
  analysis, moderation evaluation); every other language is indexed with the generic analyser.
- **Detection** (`modules/search/language.ts`), in this order: script rules first (Hangul → `ko`; Kana → `ja`;
  Han alone can be Chinese or Japanese and does not identify Simplified Chinese; Devanagari is shared by
  multiple languages), then a statistical
  detector restricted to plausible candidates. Below 20 characters or below the confidence threshold, do not
  guess: inherit or return `und`. The detector is a pure JavaScript or WASM library with no native build
  (candidates on npm: `eld`, `tinyld`, `franc`); choose it by accuracy on a fixture of short and long texts in
  the twelve languages that is committed with the tests.
- Contract: `language` on idea DTOs and on every text contribution DTO; an optional `language` in create
  requests; `GET /v1/ideas?language=ru,en` (no default: the API returns all languages unless asked).
- The web app defaults lenses to the reader's content languages (interface language plus English; editable in
  account settings as `preferences.contentLanguages`) with a visible, one-click "all languages" control. The
  archive is one graph: relations and shared claims cross languages, so languages are a filter, never a wall.

### 2. Slugs that keep the title's script

`slugify()` in `packages/domain/src/rules/content.ts`:

1. Normalise (NFKC), lower-case.
2. For Latin letters only: strip diacritics and expand `ß → ss`, `æ → ae`, `ø → o`, `đ → d`, `ł → l`.
3. Keep letters, combining marks and digits of every script (`\p{L}\p{M}\p{N}`); marks matter, because
   Devanagari and Arabic words are unreadable without them. Collapse everything else to `-`.
4. Truncate to 80 grapheme clusters (`Intl.Segmenter`), never mid-cluster; trim hyphens; fall back to `idea`
   only when nothing is left.

Today's `idea`, `idea-2` and `stra-enbahn-fur-…` become `водородные-двигатели-для-дальних-полётов`,
`利用纳米机器人清除血液中的污染物` and `strassenbahn-fur-guterverkehr-uber-nacht`. There is no language-specific
transliteration (German `ü` becomes `u`, not `ue`): one rule for all Latin-script languages.

- Uniqueness without the O(n) scan: under the existing advisory lock, test the base and `-2` … `-5` in one
  indexed query; if all are taken, append six base-36 characters derived from the new idea's id.
- `findIdea()` normalises the incoming reference the same way (browsers send percent-encoded UTF-8, some in
  decomposed form).
- Existing slugs never change: a published URL is permanent.
- Topic slugs and handles stay ASCII: they are identifiers chosen by admins and members, and Unicode there
  invites look-alike impersonation.
- No transliteration to Latin: it is lossy, needs dictionaries for Chinese and Japanese, and readers expect
  their own script. Because percent-encoded URLs are ugly when pasted, the web app adds a "copy short link"
  that uses the idea's id, which the API already accepts in place of the slug.

### 3. A derived search index

Search needs things fact tables cannot hold: a language-specific analysis, pre-segmented text for languages
without spaces, and the freedom to re-analyse everything when the analyser improves. So search gets its own
**derived table**, written only by `modules/search` and rebuildable from facts, exactly like `idea_metrics` is
for metrics.

```sql
create table search_documents (
  subject_kind text not null,          -- idea | claim | argument | source | person
  subject_id   uuid not null,
  language     text not null,          -- language the analysis used ('und' = generic)
  tsv          tsvector not null,      -- language-specific: title weight A, body weight B
  tsv_simple   tsvector not null,      -- 'simple' configuration over folded, segmented text
  visible      boolean not null default true,
  sort_at      timestamptz not null,   -- the subject's creation time, for tie-breaking
  analyzer     text not null,          -- version label, e.g. 'fts-v1'
  indexed_at   timestamptz not null default now(),
  primary key (subject_kind, subject_id)
);
create index search_documents_tsv_idx        on search_documents using gin (tsv);
create index search_documents_tsv_simple_idx on search_documents using gin (tsv_simple);
create index search_documents_filter_idx     on search_documents (subject_kind, language) where visible;
```

The generated columns `ideas.search` and `claims.search` and their indexes are dropped once the new index
serves all queries.

**Analysis per language** (`modules/search/analysis.ts`; PostgreSQL configurations verified present on
version 17):

| Language                 | `tsv` configuration                      | Text preparation before indexing and querying                                      |
| ------------------------ | ---------------------------------------- | ---------------------------------------------------------------------------------- |
| `en`                     | `english`                                | —                                                                                  |
| `es` `pt` `fr` `de`      | `spanish` `portuguese` `french` `german` | —                                                                                  |
| `id`                     | `indonesian`                             | —                                                                                  |
| `ru`                     | `russian`                                | `ё → е`                                                                            |
| `ar`                     | `arabic`                                 | Remove tatweel and short-vowel marks; unify alef and ya variants                   |
| `hi`                     | `hindi`                                  | Normalise nukta forms                                                              |
| `zh-Hans` `zh-Hant` `ja` | `simple`                                 | Word segmentation with `Intl.Segmenter` (ICU dictionaries), plus character bigrams |
| `ko`                     | `simple`                                 | Space-delimited words, plus bigrams inside each word (particles attach to nouns)   |
| anything else, `und`     | `simple`                                 | Unicode word boundaries                                                            |

`tsv_simple` is built for every document from the same text after case folding and, for Latin script, accent
folding. It is the cross-language safety net: exact word forms, names, technical terms, prefix matching, and
queries typed without accents (`energia` finds `energía`).

`Intl.Segmenter` was checked on Node 24 with full ICU: it segments Chinese and Japanese into words. The
production image (`node:22-alpine` today) was not checked and must have the same data: add a start-up self-test that segments a known Chinese sentence and
fails readiness if the result is one token.

**Querying.** The language of a short query is unknowable, but its script is not:

1. Detect the scripts in the query.
2. Build one `tsquery` per plausible analyser: Cyrillic → `russian`; Arabic → `arabic`; Devanagari → `hindi`;
   Han or Kana → segmented `simple`; Hangul → `simple` with bigrams; Latin → the reader's interface language if
   it is a Latin-script language, plus `english`.
3. Always add the `simple` query against `tsv_simple`.
4. Match `tsv @@ (q₁ || q₂ …) or tsv_simple @@ q_simple`; rank language matches above `simple` matches
   (`ts_rank_cd` weighted 1.0 and 0.5), then by `sort_at`.

Use `websearch_to_tsquery` so quotes and `-term` keep working. People are matched by prefix
(`to_tsquery('simple', 'term:*')`) on handle and display name; sources by title, with an exact match on DOI.
That removes both `ILIKE '%…%'` scans (PERF-4) without needing `pg_trgm`.

**Maintenance.** `search.index(tx, subject)` runs inside the transaction of every write that creates or changes
searchable text or visibility (propose, publish or accept a revision; state a claim; make an argument; register
a source; register or update a profile; hide, restore, redact, hold, release — all of which go through
`setVisibility()` of [07](07-moderation-core.md), in place since step 16). It is one upsert and microseconds of
segmentation, so it stays synchronous and search reflects a write immediately. `npm run search:rebuild`
(`dist/rebuild-search.js`) reindexes everything; a nightly job reindexes a sample and reports drift, like
`metrics.reconcile`.

**Endpoints.** `GET /v1/search` gains `kind` (to page one kind), `language`, and cursor pagination per kind;
`GET /v1/ideas?q=` joins the index instead of the generated column. Both keep their response shapes apart from
the additions.

Extension-free on purpose: it works identically on PGlite, the compose PostgreSQL and any managed service.
`pg_trgm`, PGroonga or `zhparser` would search some languages better and can replace an analyser later without
changing the table or the API, because the analyser is versioned and the index is rebuildable.

### 4. Limits that are fair across scripts

Maximum lengths stay as they are (generous, measured in UTF-16 units). **Minimums** switch to a weighted
length in which Han, Kana and Hangul characters count double, so "summary ≥ 20" asks for ten characters of
Chinese rather than twenty. One function in the domain package, used by the request schemas through a shared
refinement.

### 5. Database locale

Case-insensitive behaviour must not depend on how the database was created. Document and check at readiness:
the database encoding is UTF-8 and its locale provider is ICU or the built-in `C.UTF-8` of PostgreSQL 17.
The minimum supported PostgreSQL version becomes 16 (17 is what CI tests).

### Later, not in this plan: reading across languages

Two capabilities build on this plan and on the inference service from [08](08-ai-moderation.md):

- **Cross-language retrieval** by meaning: [11 — Semantic search](11-semantic-search.md).
- **Machine translation of content** as _derived data_: a `content_translations` table keyed by content hash
  and target language, written by a job, always displayed as "machine translation by <model>", never indexed
  as original text, never evaluated or cited as the author's words. Choose the model when the feature is
  scheduled (check the licence: several strong translation models are non-commercial).

## Phases

| Phase | Scope                                                                                                                                        | Days |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------- | ---- |
| A     | Language columns and DTO fields; declared idea language; detection with its fixture; `language` filter; Unicode slugs                        | 4–5  |
| B     | `search_documents`, analysis and query modules, index maintenance on every write path, rebuild command, cut-over, drop the generated columns | 5–7  |
| C     | Weighted minimums; database locale check; web: `lang`/`dir` on content, language chips and filter, short links; docs                         | 2–3  |

## Verification

- Domain unit tests: `slugify` for each script (including combining marks, emoji, right-to-left text, very
  long titles) and idempotence; weighted length.
- A search fixture with titles and claims in all twelve languages. For each: an inflected or differently
  segmented query finds the document (the audit's failing cases become passing tests: `двигатель` finds
  "двигатели", `纳米机器人` finds the longer title), an unaccented query finds accented text, and a query in one
  language does not return unrelated documents in another.
- Index integrity: after `search:rebuild` the table equals the incrementally maintained one; hidden and held
  subjects are never returned to non-moderators; the readiness self-test fails on a fake segmenter.
- Detection: accuracy on the fixture at or above 95 % for texts over 100 characters, and no wrong answer
  (only `und` or inheritance) below 20 characters.
- `npm run check`, `npm run test:pg` (new SQL), `npm run test:e2e`.

## Documentation to update

`docs/agents/data-model.md` (the new derived table and its single writer; language columns),
`docs/agents/README.md` (non-negotiable 3 now reads "each derived table has exactly one writer module"),
`docs/agents/architecture.md` (an ADR: extension-free multilingual search), `docs/agents/open-questions.md`
(11 and 23), `docs/developer/operations.md` (rebuild command, PostgreSQL version and locale),
`docs/user/user-guide.md` (search and languages).

## Risks

- **Segmentation quality.** ICU's dictionaries are good, not perfect, and Korean without a morphological
  analyser relies on bigrams. The index is versioned and rebuildable precisely so this can improve.
- **Wrong language detection** indexes a text with the wrong stemmer. `tsv_simple` still finds exact forms, and
  declared languages (ideas) bypass detection.
- **Index growth.** Two GIN indexes per document; measure on the load-test dataset of
  [09](09-read-scalability.md) before launch.

## Decisions for the owner

1. Whether lenses default to the reader's languages (default) or to all languages.

## Implementation notes

### Step 15 · Phase A · 2026-11-27

Started on clean local `main` at `24eb589`. Rows 1–14 were done. The checkout contained step 14's session revocation and security-event services, consent and trust migration 0008, and account-security tests. The unchanged baseline passed `npm run check`. Runtime commands used the host Node toolchain because the sandbox's npm shim could not find its CLI.

- Migration `0009_blue_morlocks.sql` adds the idea projection and the six contribution columns. Contracts, idea and contribution services, reference hydration, the English demo seed, tests, API reference, ADR-25 and the data and user guides changed together. Existing fact guards cover the new columns.
- New snapshots always contain a language. For clients that omit the optional declaration, the first snapshot records `und` and subsequent snapshots keep their base revision's language. The API never infers an author's declaration from the reader's locale. The web editor's language controls belong with the phase C interface work.
- A shared claim can point to several ideas. An evidence item or argument that needs inheritance receives the common tag when those ideas agree, otherwise `und`. A linked claim keeps its own tag. The API filters idea lists by exact canonical tags and returns all languages by default.
- The domain uses `Intl.getCanonicalLocales` and `bcp-47@2.1.2` for valid forms outside Intl's grammar, including private-use tags. The parser supports Node 14.14+ and the API detector `tinyld@1.3.4` supports Node 12.10+, both within the repository floor of 22.19.
- Idea creation checks five indexed candidates under the base lock. A six-character base-36 suffix uses random bits of the new UUIDv7. A conflicting candidate retries through the unique index, including when a different title literally ends in the suffix. UUID-shaped titles receive an `idea-` prefix to reserve ID lookup. Topic generation has its own ASCII rule.

#### Detection evidence

`apps/api/test/fixtures/content-languages.json` contains one short title and one passage over 100 Unicode code points per language. The table compares raw first choices on those passages. Codes here are base languages. A detector has no basis to assign a regional Portuguese tag or a Chinese script tag from the reader's locale.

| Expected              | tinyld 1.3.4 normal | ELD 2.1.0 extra-small | franc 6.2.0 | Phase A (long / short) |
| --------------------- | ------------------- | --------------------- | ----------- | ---------------------- |
| en                    | en                  | en                    | en          | en / abstain           |
| zh                    | zh                  | zh                    | zh          | zh / abstain           |
| es                    | es                  | es                    | es          | es / abstain           |
| ar                    | ar                  | ar                    | ar          | ar / abstain           |
| pt                    | pt                  | pt                    | pt          | pt / abstain           |
| id                    | id                  | ms                    | id          | id / abstain           |
| fr                    | fr                  | fr                    | fr          | fr / abstain           |
| ja                    | ja                  | ja                    | ja          | ja / abstain           |
| ru                    | ru                  | ru                    | ru          | ru / abstain           |
| de                    | de                  | de                    | de          | de / abstain           |
| hi                    | hi                  | hi                    | mag         | hi / abstain           |
| ko                    | ko                  | ko                    | ko          | ko / abstain           |
| Correct long passages | 12/12               | 11/12                 | 11/12       | 12/12                  |

The selected detector checks at most 2,048 UTF-16 units per contribution. Short inputs below 20 code points always abstain. For statistical predictions the leading score must reach 0.5 with a margin of 0.2 over the runner-up. The script rules handle Hangul and Kana. A Marathi control exposed a false Hindi prediction in tinyld, so the Hindi path also requires grammatical evidence. All twelve short fixtures abstained. These numbers measure this fixture only.

#### Verification

| Check                  | Evidence                                                                                                                                                                                                                                                                                                        |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Compatibility          | HTTP read a legacy revision as `und` while its stored JSON still omitted the field. `/ideas/idea-2`, the ID, and percent-encoded composed and decomposed Cyrillic links resolved. A language-only proposal changed the projection on acceptance.                                                                |
| Guard and race tests   | PostgreSQL rejected language rewrites on all six contribution tables. Eight simultaneous proposals with the same 80-grapheme title received distinct, resolvable links, including the ID-derived suffixes.                                                                                                      |
| Collision lookup       | PostgreSQL 17, same temporary primary-key table of 10,000 slugs (`idea` through `idea-10000`). `EXPLAIN (ANALYZE, TIMING OFF)` returned 10,000 rows by sequential scan with the old predicate (0.518 ms) and five by index-only scan with the new predicate (0.048 ms). These are single query execution times. |
| Generation             | `npm run docs:api` regenerated the reference and OpenAPI. `npm run db:generate` produced migration 0009 and its second run reported no schema changes.                                                                                                                                                          |
| Repository             | `npm run check` passed typecheck, lint, formatting, links, both builds and 277 PGlite-suite tests. Three PostgreSQL-only tests were skipped. All 81 endpoints were exercised and contract-checked.                                                                                                              |
| PostgreSQL and browser | `npm run test:pg` passed all 280 tests and covered all 81 endpoints. `npm run test:e2e` passed all 79 browser checks, including publishing, reloading and editing an idea at its Cyrillic URL.                                                                                                                  |

**Next eligible step:** 16, plan 07 phase A, `prompts/api/07-moderation-core-prompt.md`. Step 17 waits for its visibility writer. Decision 11, the web lenses' default language filter, remains for the owner at step 18.

### Step 17 · Phase B · 2026-11-29

Started on clean local `main` at `2ea8a27`. Rows 1–16 were done. Step 15 supplied the immutable language declarations and the idea projection. Step 16 supplied migrations 0010–0011, the central `setVisibility()` writer and the visibility tests. The unchanged baseline passed `npm run check` with 301 tests, three PostgreSQL-only skips and all 81 endpoints covered. The Windows sandbox prevented tsx from reading the host user record, so the checks used the host Node toolchain.

Migration 0012 creates `search_documents` and its indexes. Migration 0013 drops the English vectors on ideas and claims. The release migration command and local PGlite startup backfill missing documents before serving the new application. The writer in `apps/api/src/modules/search/indexing.ts` uses a transaction-scoped lock shared by normal writes, rebuilds and the nightly reconciliation job. Re-running a rebuild preserves the timestamp of each unchanged document.

| Verification                  | Result                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Matching                      | HTTP fixtures for all twelve product languages retrieved the expected idea and claim, and the same idea through its lens. Cases include Russian `двигатель`, Chinese `纳米机器人`, Spanish `energia` and Korean particles. Quoted phrases, exclusions, title weighting, exact DOI lookup, person prefixes and independent group pagination passed.                                                                                                         |
| Write and visibility coverage | Traced inserts into ideas, claims, arguments, sources and people. The three idea publication paths share `applyRevision()`. Profile edits, deactivation/reactivation and `setVisibility()` update search in the same transaction. Proposed or historical revisions and outcomes have no independent search document. Step 16's guard prevents hiding the current revision separately from its idea.                                                        |
| Integrity                     | Published a language change, raced a rebuild with holds and name redaction, rolled back a hold, then rebuilt from an empty index. All five kinds reproduced the stored vectors, visibility, language, version, IDs and creation times. Restoring visibility reproduced the initial values. A missing source was backfilled once and an obsolete analyser version was reconciled once.                                                                      |
| Lookup measurement            | PostgreSQL 17, 20,000 temporary profiles named `participant-N` / `Participant N`, one match for `19876`. `EXPLAIN (ANALYZE, TIMING OFF)` measured 7.833 ms for the previous two-column substring predicate (19,999 rows discarded) and 0.084 ms for the ranked prefix predicate (GIN bitmap scan, one heap block). These are single database execution times on the same fixture. The planner chose a sequential scan in a separate unranked prefix query. |
| Runtime                       | The production image used Node 22.23.5 and ICU 78.3. The Chinese probe sentence yielded `利用 / 纳米 / 机器 / 人 / 清除 / 血液 / 中的 / 污染物`. A fake one-word segmenter returned HTTP 503 from readiness while liveness returned 200.                                                                                                                                                                                                                   |
| Generation                    | `npm run docs:api` regenerated both references. After migrations 0012 and 0013, `npm run db:generate` reported no schema changes.                                                                                                                                                                                                                                                                                                                          |
| Full suites                   | `npm run check` passed typecheck, lint, formatting, links, both builds and 306 tests on the PGlite suite, with three PostgreSQL-only skips. `npm run test:pg` passed all 309 tests. Both exercised all 81 endpoints. `npm run test:e2e` passed all 79 browser checks.                                                                                                                                                                                      |
| Operator command              | In a network-isolated local container, the bundled `migrate.js`, demo `seed.js` and `rebuild-search.js` ran in sequence against disposable PGlite storage. The rebuild processed 24 subjects.                                                                                                                                                                                                                                                              |

The public search response keeps its four existing arrays and adds arguments and per-kind cursors. The reader's locale selects candidate Latin stemmers. The independent `language` parameter filters exact stored tags. Source titles and people use `und`. A single folded word supports prefix matching, including the existing `nanorobot` lookup for an untagged `nanorobots` title. The web client includes the locale in text-query cache keys. The API exposes argument results while the existing search screen retains its four groups.

**Next eligible step** is 18, plan 06 phase C, `prompts/api/06-multilingual-content-and-search-prompt.md`. Decision 11 (the default language filter for lenses) and the interface mock-up approval belong to the owner in step 18.

### Step 18 · Phase C · 2026-12-02

The starting checkout was clean on `main` at `f035f22`. Rows 1–17 were done. Step 17's two index migrations, transactional visibility writer, rebuild command and twelve-language search tests were present. The unchanged baseline passed `npm run check`. The Windows sandbox blocked tsx from reading the host user record, so verification used the host Node toolchain.

The owner confirmed decision 11 and approved the revised local preview in `designs/content-languages.html` before implementation. The review moved the short-link action into the idea's author and revision row and gave the editor's language selector a separate, spaced field. The reader's initial selection follows the interface language plus English. Migration 0014 stores explicit choices privately on the account. The API still returns all languages when the caller omits its filter.

| Verification            | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Minimums                | Domain and request validation count each Han, Kana and Hangul code point twice. Mixed-script and supplementary-plane fixtures cover the boundary. The HTTP tests published a ten-character Chinese summary, rejected nine characters, accepted a one-syllable Korean comment and preserved the UTF-16 maximum. Handle and password rules retain their own limits.                                                          |
| Preferences and history | API tests cover canonicalisation, duplicate tags, rollback of an invalid preference, reset to the default and an unfiltered multilingual lens for the same signed-in reader. Activity labels carry the visible subject's language. Tests check that hiding a subject also withholds its language from the public feed.                                                                                                     |
| Readiness               | A freshly initialised PostgreSQL 17 built-in `C.UTF-8` database returned 200 after migration. The PostgreSQL suite ran on UTF8 ICU databases. A fully migrated libc database returned 503 with `database_locale` while liveness returned 200. Embedded PGlite uses its packaged UTF8 libc `C` collation and `C.UTF-8` character type. The probe accepts that exact combination only on the embedded driver.                |
| Shared detector         | The editor lazy-loads the same tinyld 1.3.4 detector and thresholds as the API from `packages/i18n/src/detect.ts`. It suggests a correction and preserves the author's choice. The phase A accuracy table still applies.                                                                                                                                                                                                   |
| Search fixture replay   | PostgreSQL 17, same twelve idea titles and queries as `apps/api/test/search.test.ts`. The step 16 English-vector predicate found the expected idea for en, pt-BR, fr and de. It missed zh-Hans, es, ar, id, ja, ru, hi and ko. The current HTTP search found the expected idea for all twelve. The full suite also checks the claim and idea lens for each language. The phase B write-path inventory above still applies. |
| Index footprint         | Copied the twelve indexed idea fixtures round-robin to 10,000 rows with distinct UUIDs in a temporary table matching the production schema. After rebuilding its indexes, PostgreSQL measured 5,316,608 heap bytes, 1,269,760 index bytes and 6,619,136 bytes total. The repeated short texts measure this fixture only. Plan 09 measures a representative corpus.                                                         |
| Generation              | `npm run docs:api` regenerated the reference and OpenAPI. After migration 0014, `npm run db:generate` reported no remaining schema changes.                                                                                                                                                                                                                                                                                |
| Full checks             | `npm run check` passed typecheck, lint, formatting, documentation links, both builds and 309 tests, with four PostgreSQL-only skips. `npm run test:pg` passed all 313 tests. Both exercised all 81 endpoints.                                                                                                                                                                                                              |
| Browser                 | `npm run test:e2e` passed all 80 checks, including light/dark accessibility and performance budgets. At 375 pixels, a reader accepted a Japanese suggestion, published at the weighted minimum, followed the copied ID link to the canonical URL, read an Arabic comment in its own direction, widened a lens and saved Japanese as the account's only reading language.                                                   |

The implementation spans the shared domain limits and request/response contracts, API readiness and account services, and the web editor, cards, lens controls and contribution views. The browser keeps unknown-language text in automatic direction. Reading preferences do not restrict direct links, claim reuse or the graph.

**Separate observation.** At a 375-pixel viewport, the existing signed-in shell header with Russian selected measured 418 pixels across. The overflow came from the shell's account and navigation controls on Explore, the editor and idea detail. The editor selector measured 48 pixels high with one arrow and the short-link touch target measured 44 × 44 pixels.

**Next eligible step** is 19, plan 07 phase B, `prompts/api/07-moderation-core-prompt.md`. The owner decides the content policy and reason codes (decision 4) and public moderator attribution (decision 10).
