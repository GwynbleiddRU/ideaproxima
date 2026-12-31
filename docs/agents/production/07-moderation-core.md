# 07 — Moderation core: policy, reports, decisions, appeals

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/07-moderation-core-prompt.md`.

| Status     | Complete 2026-12-04. All four phases are verified, including the owner-approved browser workflows in step 21.                                                                                                                                                                              |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Depends on | [00](00-immediate-hardening.md), [02](02-background-jobs.md), [03](03-rate-limiting.md) (`moderation.report`, trust tiers), [04](04-accounts-and-trust.md) A–B (mail for notices), [05](05-localization.md) A (reasons), [06](06-multilingual-content-and-search.md) A (content languages) |
| Unblocks   | [06](06-multilingual-content-and-search.md) B (indexes visibility through `setVisibility()`); [08](08-ai-moderation.md), which writes into the queue and uses the decision records built here                                                                                              |
| Size       | 4 sessions (steps 16, 19, 20, 21) · 18–24 engineer-days                                                                                                                                                                                                                                    |

## Outcome

**Step 41A · 2026-12-30.** [Q39–41](launch-owner-decisions.md#interview-position)
require a temporary restriction whenever a human moderator refers a contribution
for additional proficient review. At 48 hours automatically lift that restriction,
preserve independent hides and redactions, notify the author and escalate the
still-open review. The four-hour critical response target remains unchanged.
[MOD-04](launch-remediation.md#mod-04) tracks the pending exception to the
visibility rule below. Policy wording and implementation are outstanding.
The existing policy remains in effect.

**Q45 · 2026-12-30.** [Case-specific access](launch-remediation.md#mod-06)
is required before launch. The current general moderator role exceeds the
independent and volunteer scopes. Enforce access on the server, protect
reporter identities from volunteers and log all access. Existing broad case
views below describe the implementation before this change.

Anyone can report content; moderators work a prioritised queue instead of browsing; every decision is a
structured, public record with a reason; the person affected is told and can appeal to a different moderator;
every piece of user text in the system can be hidden; and nothing hidden leaks
([audit](api-audit.md): MOD-1, MOD-2, MOD-4, MOD-5, MOD-7, MOD-8; roadmap P0-2).

This plan is the human process. [08 — AI moderation](08-ai-moderation.md) adds an automated signal to the same
queue and the same records; it must not exist without this one.

## What the concept requires of moderation

`concept.txt` is specific enough to decide the hard questions in advance:

| The concept says                                                                                   | Therefore                                                                                             |
| -------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| "An idea does not need to be immediately feasible, scientifically proven, or universally accepted" | Being wrong, unproven, unpopular or controversial is **never** a moderation reason                    |
| Anyone may propose "a social structure, political principle … biological capability"               | Political and biological ideas are in scope. Policy targets conduct and concrete harm, not topics     |
| "Community voting provides one signal … It does not determine what is true"                        | Reports are a signal for review. No number of reports hides anything by itself                        |
| "The platform should preserve uncertainty rather than hide it"                                     | Moderation hides, never erases; decisions and their reasons are public; a doubtful case stays visible |
| "A collective memory"                                                                              | Hidden content stays in the archive, restorable; only the law can force erasure (operator procedure)  |
| Reputation reflects "demonstrated intellectual contribution"                                       | Moderation history may restrict an account; it never feeds evaluation weights or quality metrics      |
| The audience includes funders looking for "investment ideas"                                       | Solicitation and investment scams are a first-class reason: this audience is what scammers come for   |

## Design

### The content policy

A user-facing document, `docs/user/content-policy.md`, drafted in this plan and **approved by the owner**
before launch. It defines stable reason codes that reports, decisions, statistics and the AI mapping all share
(`MODERATION_REASONS` in `packages/domain`):

| Code                     | Not preserved                                                                             | Explicitly allowed                                                              |
| ------------------------ | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| `child_safety`           | Any sexualisation of minors. Zero tolerance; immediate hide; legal reporting duties apply | —                                                                               |
| `violence_threats`       | Threats, incitement, glorification of violence against people                             | Analysing violence, war, history, risk                                          |
| `dangerous_instructions` | Operational instructions that give real uplift for serious physical harm                  | Ideas, policy and risk discussion about any technology, including dual-use ones |
| `harassment_hate`        | Attacks on a person, or on people for who they are; slurs; dehumanisation                 | Attacking an argument, an institution or an ideology, however sharply           |
| `privacy`                | Personal data of private individuals, credentials, doxxing                                | Public roles and published work of public figures                               |
| `sexual_content`         | Explicit sexual material                                                                  | Medical and scientific discussion                                               |
| `self_harm`              | Encouraging or instructing self-harm                                                      | Research and prevention                                                         |
| `spam_scam`              | Advertising, link farms, repetition, solicitation of money, investment schemes, phishing  | Declaring an involvement ("I can fund this") through the involvement feature    |
| `manipulation`           | Sock puppets, coordinated voting or evaluating, impersonation                             | Disclosed collaboration                                                         |
| `intellectual_property`  | Content removed after a valid rights-holder notice                                        | Quotation and citation                                                          |
| `illegal_other`          | Content unlawful to host that fits no code above                                          | —                                                                               |
| `not_a_contribution`     | Gibberish, tests, content unrelated to ideas (lowest severity; prefer a nudge)            | A rough, half-formed idea                                                       |

Severity (drives priority and time targets): `child_safety`, `violence_threats`, `privacy` are **critical**;
`dangerous_instructions`, `harassment_hate`, `self_harm`, `sexual_content`, `spam_scam`, `illegal_other` are
**standard**; the rest are **low**.

### Records

```sql
-- FACT (append-only): one person's report of one subject.
create table reports (
  id           uuid primary key,
  reporter_id  uuid not null references people(id),
  subject_kind text not null,  subject_id uuid not null,
  field        text not null default '',        -- '' = the whole subject
  reason       text not null,                   -- a MODERATION_REASONS code
  note         text not null default '',        -- ≤ 1,000 characters, visible to moderators only
  created_at   timestamptz not null default now(),
  unique (reporter_id, subject_kind, subject_id, field)
);

-- OPERATIONAL (mutable): the work item that gathers every signal about one subject.
create table moderation_cases (
  id           uuid primary key,
  subject_kind text not null,  subject_id uuid not null,  field text not null default '',
  state        text not null default 'open',    -- open | in_review | decided
  origin       text not null,                   -- report | automated | moderator | appeal | notice
  severity     text not null,                   -- critical | standard | low (highest among its signals)
  priority     double precision not null,       -- computed; the queue sorts on it
  language     text not null default 'und',
  author_id    uuid references people(id),
  assigned_to  uuid references people(id),  assigned_until timestamptz,
  opened_at    timestamptz not null default now(),
  decided_at   timestamptz,  decision_id uuid
);
create unique index moderation_cases_open_key
  on moderation_cases (subject_kind, subject_id, field) where state <> 'decided';

-- FACT (append-only): what was decided, by whom, why. Public except internal_note.
create table moderation_decisions (
  id            uuid primary key,
  case_id       uuid not null references moderation_cases(id),
  subject_kind  text not null,  subject_id uuid not null,  field text not null default '',
  outcome       text not null,   -- no_action | hide | restore | redact | unredact | hold | release
  account_action text,           -- null | restrict | unrestrict | deactivate | reactivate
  reason        text not null,   -- a MODERATION_REASONS code ('none' for no_action)
  statement     text not null,   -- the public statement of reasons
  internal_note text not null default '',
  decided_by    uuid references people(id),   -- null = automated or operator
  automated     boolean not null default false,
  basis         jsonb not null default '{}',  -- report ids, assessment ids (plan 08), policy version
  appeal_of     uuid references moderation_decisions(id),
  created_at    timestamptz not null default now()
);

-- FACT (append-only): the affected person contests a decision. One per decision.
create table appeals (
  id uuid primary key, decision_id uuid not null unique references moderation_decisions(id),
  appellant_id uuid not null references people(id), statement text not null,
  created_at timestamptz not null default now()
);

-- PROJECTION (sparse): what is currently not visible, and why. Rows exist only for non-visible things.
create table content_visibility (
  subject_kind text not null,  subject_id uuid not null,  field text not null default '',
  state        text not null,   -- hidden | held | redacted
  decision_id  uuid references moderation_decisions(id),  -- FK added in B; null for legacy provenance
  since        timestamptz not null default now(),
  primary key (subject_kind, subject_id, field)
);
```

Phase A creates the visibility projection and backfills every existing hidden row from its existing
`hidden_at`. Exercise an upgrade from a populated database and preserve the original ledger evidence.
Use a nullable decision ID without a foreign key in A. Phase B adds the foreign key after creating
decisions, and the writer requires an actual decision for every new hide or redaction. Phase C adds the
notice and account-action side effects to that same transaction. The DDL above shows the eventual schema.

`reports`, `moderation_decisions` and `appeals` get history guards in a new custom migration. `internal_note`
and `reports.note` are never returned to non-moderators.

**Q68 launch requirement.** Preserve the guards. Separate ordinary private
evidence from permanent facts under [RET-06](launch-remediation.md#ret-06).
After the applicable appeal window and all related reviews close, allow up
to seven days for necessary final checks. Remove earlier on completion.

**One writer for visibility.** `modules/moderation` is the only code that changes visibility, through one
function, `setVisibility(tx, subject, state, decision)`. It writes the `content_visibility` row **and** the
existing `hidden_at` column in the same transaction. `hidden_at` stays because every list query already
filters on it; `content_visibility` adds what a timestamp cannot say: why, by which decision, and field-level
redaction. A test asserts the two never disagree.

### Every text can be hidden (MOD-2)

| Text                                                                                                                                                                                             | Mechanism                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------- |
| Ideas, claims, evidence, arguments, comments, initiatives                                                                                                                                        | Existing `hidden_at` (now set through `setVisibility`)                                                                  |
| Revisions (proposed, rejected, withdrawn, or accepted but no longer current)                                                                                                                     | New `idea_revisions.hidden_at`; content is blanked in DTOs, the row keeps its place                                     |
| Sources, outcomes                                                                                                                                                                                | New `hidden_at`; their guards change from "no change at all" to "`hidden_at` may change"                                |
| Evaluation rationale; relation rationale; involvement note; stage-transition rationale; change, decision and withdrawal notes; evidence limitations and locator; initiative organisation and URL | **Field redaction**: a `content_visibility` row with `field` set; DTO builders blank the field and set `redacted: true` |
| Profile display name, bio, affiliation                                                                                                                                                           | Field redaction; a redacted display name shows the handle                                                               |

Rules: the current revision of an idea cannot be hidden (hide the idea, or publish a clean revision first; a
moderator may do either). Redacting an evaluation's rationale does not touch its value: the rating is the
fact, the sentence is the conduct. DTO builders load redactions with one batched lookup per list, like
`usefulCounts()`.

**One registry of text surfaces.** `modules/moderation/surfaces.ts` lists every hideable text: subject kind,
field, how to load the text and its language, and whether it is field-redactable. The table-driven visibility
test iterates it; [08](08-ai-moderation.md) screens exactly these surfaces; every text field added later
registers here (program rule 3). A test compares the registry with the text columns of the content tables, so
a new column cannot be forgotten.

### The ledger stops carrying text (completes MOD-1)

- New activity payloads contain ids and enumerations only. No `statement`, `title`, `changeNote`, `note`.
- `ActivityDto.subject` gains `label`: the subject's current display text (a claim's statement, an argument's
  title, "revision 3"), resolved at read time with visibility applied, by one batched loader per kind.
- For rows written before this change, a per-action allow-list projects the payload: only known non-text keys
  are returned.
- Activities whose subject is hidden, held or redacted are returned without a label and with
  `subject.hidden: true`, as plan 00 introduced.
- Ledger verbs: `moderation.hidden` and `moderation.restored` gain `decisionId`, `reason` and `automated` in
  their payload; `moderation.redacted`, `moderation.unredacted`, `moderation.person_restricted` and
  `moderation.appeal_decided` are added. `review.held` and `review.released` (used by plan 08) deliberately sit
  outside the `moderation.` prefix, so the public moderation log stays a list of decisions rather than of
  routine checks.
- **Filing a report is private by exception**, like a password change: who reported what must not be public,
  or reporting invites retaliation. It is not written to the public ledger; the `reports` table is its record.
  Add this exception to non-negotiable 7 and to API design rule 7.

### Workflow and endpoints

| Endpoint                                                | Who                 | Does                                                                                           |
| ------------------------------------------------------- | ------------------- | ---------------------------------------------------------------------------------------------- |
| `POST /v1/reports`                                      | Members             | Files a report; idempotent per reporter and subject; opens or updates the case                 |
| `GET /v1/moderation/cases`                              | Moderators          | The queue: filters `state`, `severity`, `reason`, `language`, `assignee`; sorted by priority   |
| `GET /v1/moderation/cases/:case`                        | Moderators          | Subject snapshot, author with tier and history, reports, automated assessments, past decisions |
| `POST /v1/moderation/cases/:case/claim`, `…/release`    | Moderators          | A 30-minute assignment lease                                                                   |
| `POST /v1/moderation/cases/:case/decision`              | Moderators          | Records the decision and applies it atomically; closes the case; enqueues notices              |
| `POST /v1/moderation`                                   | Moderators          | Kept: a direct hide or restore. Now creates a case and a decision behind the scenes            |
| `GET /v1/me/moderation`                                 | Members             | Decisions that affected the caller's content or account, with statements and appeal status     |
| `POST /v1/moderation/decisions/:decision/appeal`        | The affected author | One appeal per decision, within 6 months                                                       |
| `POST /v1/people/:handle/restrict`, `…/unrestrict`      | Moderators          | Posting restriction until a date (the `restricted` tier of plan 03)                            |
| `POST /v1/moderation/people/:handle/hide-contributions` | Moderators          | A job hides everything visible by one account (spam clean-up); one decision, itemised ledger   |
| `GET /v1/moderation/stats?from=&to=`                    | Public              | Transparency figures (below)                                                                   |

Rules encoded in the domain policy (`packages/domain/src/rules/permissions.ts` and a new
`rules/moderation.ts`):

- New actions: `content.report`, `moderation.review`, `moderation.decide`, `moderation.appeal`,
  `person.restrict`.
- **Four eyes on appeals:** an appeal is decided by a moderator other than the one who made the appealed
  decision. If the original was automated, any moderator may decide.
- Nobody moderates their own content or account, or a case they reported.
- **Priority** is a pure function: severity weight × (1 + log₂ of distinct reporters, weighted by each
  reporter's upheld-report rate) + automated score (plan 08) + a boost for `new` and `restricted` authors + age.
  Report count alone never changes visibility.
- Reporters whose reports are mostly dismissed lose weight and then report budget; reporting is not a weapon.
- Moderators declare the languages they read (`people.languages`, a public profile field that also helps
  collaborators find each other); the queue defaults to those. Resolve case language through the surface
  registry, using the field's own language where recorded in [06](06-multilingual-content-and-search.md).
  For a profile or note without reliable field language use `und`. An interface preference is insufficient.
- Errors carry stable reasons (`DomainError(code, reason, params?)` from [05](05-localization.md)), for
  example `already_reported`, `appeal_window_closed`, `own_content`, `case_taken`.

**Deactivated accounts (MOD-8).** A decision with `account_action = deactivate` also redacts the profile's
bio and affiliation in the same transaction (the display name falls back to the handle), unless the moderator
explicitly keeps them; the profile shows that the account is deactivated. Reactivation does not restore
redactions by itself; an `unredact` decision does.

**Notices from outside.** People without an account, rights holders and authorities send notices to the
contact address published on the contact page ([13](13-public-web.md)). A moderator records such a notice as
a case with origin `notice`; `basis` holds the sender's reference, never their personal data beyond what the
law requires, and the decision follows the same path as any other.

**Notices to people.** A decision that affects someone enqueues a notice: an entry in `GET /v1/me/moderation`
immediately, and an e-mail through the `mail.send` job of [04](04-accounts-and-trust.md), in the recipient's
language. It contains the statement of reasons, the reason code, whether the decision was automated, and how
to appeal, and links the content policy by absolute URL. Reporters receive the outcome without the internal
note. This is also what the EU Digital Services Act expects of a hosting service (notice and action,
statement of reasons, internal complaint handling). The design supports it; legal review is the owner's.

**Time targets** (measured from case opening to decision; exported as metrics, alerting in
[10](10-deployment-and-operations.md)): critical 4 hours, standard 48 hours, low 7 days.

**Transparency.** `GET /v1/moderation/stats` is computed from decisions: counts by reason, outcome and origin;
share automated; median and 90th-percentile time to decision; appeals filed, upheld and overturned. It is
public for the same reason the moderation log is.

### Web

A report dialog on every piece of content; "Moderation" in the account area (notices and appeals); the
moderator queue and case view; the restriction and clean-up actions. All previewed in `designs/` and approved
before implementation.

## Phases

| Phase | Scope                                                                                                                                                                                      | Days |
| ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---- |
| A     | `content_visibility` and `setVisibility`; `hidden_at` for revisions, sources, outcomes; field redaction in every DTO builder; text-free payloads and `subject.label`; the surface registry | 5–6  |
| B     | Policy draft and reason codes; reports; cases and priority; queue endpoints; decisions; permissions; the kept `POST /v1/moderation`                                                        | 5–7  |
| C     | Notices; appeals with four-eyes; restrictions; deactivation redacts the profile (MOD-8); notices from outside; bulk clean-up job; public statistics                                        | 4–5  |
| D     | Web: report dialog, notices and appeals, moderator queue (previews first)                                                                                                                  | 4–6  |

Phase A is step 16 of the sequence, before the search index (step 17), so the index follows `setVisibility()`
from the start. Phases B to D are steps 19 to 21.

## Verification

- For every text field in the "can be hidden" table: after hiding or redacting, the text is absent from every
  endpoint that could return it (detail, lists, search, feeds, profile) for anonymous and member callers and
  present for moderators. This is one table-driven test, and it is the most important test in the plan.
- History guards reject updates and deletes on the three new fact tables.
- Workflow: duplicate reports coalesce into one case; a decision applies visibility, ledger and notice in one
  transaction; the appealed decision's author cannot decide the appeal; restricting changes the caller's tier.
- `content_visibility` and `hidden_at` agree after every operation (asserted in a test helper).
- `npm run check`, `npm run test:pg` (concurrency: two moderators deciding the same case, one wins with 409),
  `npm run test:e2e`.

## Documentation to update

`docs/user/content-policy.md` (new), `docs/user/user-guide.md` (reporting, notices, appeals),
`docs/agents/domain-model.md` and `data-model.md` (new facts, the projection, guard table),
`docs/agents/api-architecture.md` (rule 8, "hidden ≠ deleted", gains field redaction and the label rule),
`docs/agents/open-questions.md` (7 and 19), `docs/developer/operations.md` (moderator handbook: queue, time
targets, the child-safety and legal-notice runbooks), `docs/agents/roadmap.md` (P0-2).

## Decisions for the owner

1. The content policy text and the reason codes.
2. Whether moderators' names stay public in the moderation log (today's behaviour) or are shown by role.
3. Who may authorise legally required erasure (open question 19).
4. The legal reporting procedure for child-safety material in the operating jurisdiction.

## Implementation notes

### Step 16 · Phase A · 2026-11-28

Step 15 was marked Done and present on `main` at `71e1e66`, including migration 0009, the language fixtures and Unicode permalink tests. The clean baseline passed 277 tests, skipped three PostgreSQL-only tests and exercised all 81 endpoints.

| Check                    | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Registry and projections | `visibility.test.ts` walks 34 registered text surfaces across 16 subject kinds. Anonymous readers and authors lose the selected text. Moderators can read it. Restoration returns the original text. The matrix exercises detail, lists, nested citations and outcomes, profile references, search, graph, topic cards, revision history and all three feeds. A live database column inventory covers text, text arrays and revision JSON. |
| Upgrade and provenance   | `visibility-upgrade.test.ts` populates a step-15 database with all six original hideable kinds, upgrades it, and compares timestamps and original ledger rows. Legacy payload prose stays in the immutable row. The API projects allowed metadata and loads current labels.                                                                                                                                                                |
| Consistency              | Duplicate hides serialize. Acceptance and hiding contend for the same idea lock. A current revision cannot be hidden independently, even under concurrent requests. A forced rollback leaves the subject timestamp and sparse projection unchanged. Guard tests attempt updates and deletes on revisions, sources, outcomes and standalone notes.                                                                                          |
| Contract                 | The existing moderation endpoint accepts a subject ID and optional field. No endpoint or permission action was added. The action remains `content.moderate`. Phase B owns decisions and their foreign key.                                                                                                                                                                                                                                 |

Verification on the phase A checkout:

- `npm run docs:api` regenerated the API reference and OpenAPI. A second `npm run db:generate` found no schema drift after migrations 0010 and 0011.
- `npm run check` passed type checking, lint, formatting, documentation links, both builds and 301 tests on the default suite. Three PostgreSQL-only tests skipped. All 81 endpoints were exercised and contract-checked.
- `npm run test:pg` passed all 304 tests on PostgreSQL 17. `npm run test:e2e` passed all 79 Chromium checks.

The visibility writer and registry are in `apps/api/src/modules/moderation/`. The append-only note and visibility schemas are in `apps/api/src/db/schema/visibility.ts`. Read projections span the API modules and the web activity feed. The public payload allow-list is shared by the ledger writer and reader.

The checkout also had public expertise notes and standalone initiative status notes. The registry includes both. New moderation reasons and status notes live in guarded `activity_notes` so the text survives outside the metadata payload and can be redacted independently. Evaluation rationales use the submission ID because each dimension in a submission repeats the same sentence. Unlabelled notes and profile fields resolve to `und`.

The content policy and reason codes, public moderator attribution, legal erasure authority and child-safety reporting procedure remain owner decisions for later phases.

**Next eligible step** is 17, plan 06 phase B, `prompts/api/06-multilingual-content-and-search-prompt.md`. The index can now follow the transaction in `setVisibility()`. Plan 07 resumes at step 19 after steps 17 and 18.

### Step 19 · Phase B · 2026-12-03

Rows 1–18 were done. The clean starting checkout on `main` was `e985976`, containing step 18's migration 0014, weighted text limits, locale probe, reading preferences and browser coverage. The unchanged `npm run check` passed using the host Node runtime after the Windows sandbox denied tsx access to the user record.

The owner approved the [content policy](../../user/content-policy.md), its twelve stable reason codes and severities (decision 4), and named moderators in the public log (decision 10). Legal erasure authority and the jurisdiction-specific child-safety reporting procedure remain with the owner.

| Area                | Evidence                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Reports and review  | Six new contract routes cover filing, queue and case detail, a renewable 30-minute claim, release and a decision. Permission actions are `content.report`, `moderation.review` and `moderation.decide`. Private report retries return the original receipt, including after closure. Distinct reporters coalesce into one live case per subject and field. Neither the author nor a reporter can claim or decide it. |
| Transactions        | `moderation-cases.test.ts` injects database failures after opening a case and after writing a decision, visibility and ledger entry. Both HTTP requests roll back and a retry succeeds. Competing PostgreSQL decisions return one 200 and one 409. Expired claims reappear in the unassigned queue.                                                                                                                  |
| Storage and privacy | Migrations 0015–0017 create two guarded fact tables and an operational case table, link visibility to decisions and retain accumulated report weight under the case lock. The upgrade fixture preserves six pre-existing null-provenance hides. The database rejects new null or unknown decision IDs. No public ledger entry identifies who reported a subject.                                                     |
| Public decision     | The privacy fixture publishes `moderation.hidden`, its decision UUID, reason `privacy`, `automated: false`, the named reviewer and “Personal contact details were removed.” Internal verification and reporter notes appear only in staff case detail. A subsequent moderator can redact the public statement through the existing activity-note surface.                                                            |
| Visibility          | The table-driven test continues to exercise all 34 public text surfaces across 16 subject kinds for anonymous readers, authors and moderators, checking search, nested DTOs and feeds. Each new non-visible projection references a decision. Notices, appeals, account restrictions and statistics belong to step 20.                                                                                               |

**Implementation details for the next phase**

- The contract starts in `packages/contracts`. `modules/moderation/cases.ts` handles report and case records, and `modules/moderation/service.ts` applies decisions in the same transaction as the visibility, search, ledger and case changes. Read the actual case and decision schemas before extending them in phase C.
- Report facts reference their case directly. Staff can page through the exact reports behind a decision using that immutable association. The decision basis stores the policy version and original target. The public statement uses the decision UUID as its independently redactable activity-note ID. Any future public or author-facing read must apply that redaction. Moderator-only notes stay private case evidence.
- The direct `POST /v1/moderation` accepts an optional `reasonCode`. When an old client supplies only prose, the decision retains its statement and a null classification. The structured case endpoint requires an approved code for a visibility action and `none` for `no_action`. Statistics should display unclassified direct decisions separately.
- Priority uses severity weights 5, 25 and 100, a logarithmic increase with accumulated reporter weight, five points for new or restricted authors, and one point per waiting hour. Each reporter’s weight is fixed at filing using the outcomes of their latest 32 reports. At least four reviewed reports with a majority dismissed halve that reporter's budget. No count or weight changes visibility. The queue accepts an explicit language filter. Phase C adds moderator language preferences.

**Verification.** `npm run docs:api` and `npm run i18n:compile` regenerated the published contracts and messages. A repeat `npm run db:generate` found no schema changes. The full repository check passed 315 tests on PGlite and shared packages with four PostgreSQL-only skips. PostgreSQL 17.12 passed all 319 tests. Both suites exercised all 87 endpoints. The Chromium audit passed all 80 checks.

**Next eligible step** is 20, plan 07 phase C, `prompts/api/07-moderation-core-prompt.md`. Extend the decision transaction with notices and account actions, then verify independent appeal, restored visibility and deactivated-profile redaction.

### Step 20 · Phase C · 2026-12-03

Rows 1–19 were Done on the clean starting `main` at `d9db853`. The step 19 commit contains migrations 0015–0017, the decision and case services, guarded facts, and the HTTP privacy and concurrency fixtures described above. The unchanged baseline passed. On this Windows host, the sandbox prevented `tsx` from reading the user record. The same check passed through the approved host runtime.

| Area                 | Evidence on this checkout                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Contract and storage | Seven new endpoints cover the moderation inbox, appeals, external intake, restrict, unrestrict, bulk clean-up and public stats. The existing decision endpoint handles account actions. Migrations 0018–0020 add guarded `appeals`, decision provenance, public reviewer languages, the restriction expiry and a visibility index. New domain actions are `moderation.appeal` and `person.restrict`.                                                                                                                    |
| Private delivery     | In `moderation-workflow.test.ts` a privacy hide with statement “Personal contact details removed.” generates immediate author and reporter inbox entries and two ID-only mail jobs. The author receives “Решение модерации”, the policy code, human-review attribution, appeal instructions and an absolute policy URL. Delayed delivery respects later statement redaction. The private report, internal evidence and contact reference stay out of the notice. A rejected mail insert rolls the entire decision back. |
| Independent appeal   | Concurrent filings produce one 200 and one 409. The original reviewer and reporter are denied. A second moderator reverses the hide and the anonymous idea route returns 200. Tests also cover expiration after six calendar months, the appeal fact guard, upholding a decision and preserving a superseding hide.                                                                                                                                                                                                     |
| Account decisions    | An existing session switches to the restricted tier and back. Deactivation revokes sessions, redacts the display name to the handle and blanks bio and affiliation by default. A verified contact appeal works while the account is deactivated. The intake moderator and original reviewer are excluded. Reactivation preserves prior redactions, and an explicit keep-profile decision preserves existing field visibility for bio and affiliation.                                                                   |
| Bulk actions         | The default queue works through the surface registry in pages of 32. The fixture drains each claimed job twice, including a 35-comment batch. Each changed item has one ledger entry under the authorising decision. Reversal restores only rows still carrying its decision ID. An earlier independent hide and another contributor’s idea retain their visibility.                                                                                                                                                    |
| Transparency         | The two-decision fixture yields `total=2`, `byReason={privacy:2}`, `byOutcome={hide:1,restore:1}`, `byOrigin={report:1,appeal:1}`, `automatedShare=0` and `appeals={filed:1,upheld:0,overturned:1}`. Empty time windows return null timing percentiles and automated share. Legacy unclassified decisions have their own bucket. The private histogram `moderation_decision_seconds` uses severity and includes all three time targets.                                                                                 |

**Implementation details for phase D.** Read the live contracts and `apps/api/test/moderation-workflow.test.ts` for the request shapes and actor journeys. The inbox projects decisions, cases and report membership at read time. A staff case includes private evidence. An appeal has a separate case so it can coexist with a new report about the same target. In its resolution, `no_action` upholds the original decision and the inverse action overturns it. A member can declare public review languages independently of private reading preferences. The content policy URL is reserved for step 32. Moderation email templates cover all twelve beta locales; native review is scheduled for step 38.

**Checks.** `npm run docs:api` and `npm run i18n:compile` regenerated the published contracts and catalogues. A repeat `npm run db:generate` found no drift. `npm run check` passed 321 tests with four PostgreSQL-only skips. `npm run test:pg` passed all 325. Both exercised all 94 endpoints, including the 34-surface visibility matrix across 16 subject kinds. `npm run test:e2e` passed all 80 Chromium checks.

**Next eligible step** is 21, plan 07 phase D, `prompts/api/07-moderation-core-prompt.md`. Start with local mock-ups of the report, account and moderator journeys and obtain owner approval before implementing the web changes. The owner still holds the legal erasure authority and child-safety reporting procedure decisions.

### Step 21 · Phase D · Owner preview · 2026-12-04

Steps 1–20 are marked Done. Step 20 is present on `main` at `5332101`. Its appeal fact guard and HTTP workflow test cover immutable appeals, private notices, reviewer independence and anonymous access after restoration. The step 21 baseline passed `npm run check` with 321 tests passed, four PostgreSQL-only skips and all 94 endpoints exercised.

The local preview is `designs/moderation-review.html`. Close the initial report dialog and use the Preview selector to inspect the author’s notice and appeal form, reporter’s outcome, moderator queue, report case, independent appeal review, and account restriction and bulk clean-up controls. Chromium rendered all seven scenes in light and dark themes at 375 and 1280 pixels without horizontal overflow or page errors. Four local screenshots accompany the HTML. The mock-ups use fixture data and the established preview stylesheet.

**At checkpoint `20bcc87`, the next eligible step remained 21.** Owner approval of these mock-ups was pending. After approval, implement the web changes and verify the journeys with separate browser sessions for the reporter, author, first moderator and appeal reviewer. Check the target anonymously after restoration. Record the application browser audit, accessibility results in both themes and required phase checks before marking this row Done. Step 22 depends on this work.

### Step 21 · Phase D · Browser implementation · 2026-12-04

The owner approved the seven scenes in `designs/moderation-review.html`. Work resumed on local `main` at `20bcc87`, following the step 20 implementation at `5332101`. Baseline `npm run check` passed 321 tests with four PostgreSQL-only skips and all 94 endpoints exercised.

`apps/web/src/components/ReportButton.tsx` opens a private report for the contribution or selected field. `apps/web/src/pages/moderation/` contains the account inbox, queue, case detail and account controls. Each private query includes the signed-in viewer’s ID in its cache key. The server owns review eligibility, redaction and appeal status. Phase D uses the existing tables, endpoints and permission actions.

| Browser evidence | Observed result                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Report           | In `audit/e2e/moderation.spec.ts`, the reporter submitted a privacy report about a comment. A fifth, unsigned browser context could still read it. The first moderator found it through the critical-severity queue, read the private report, claimed it and recorded a hide with a public explanation and a separate staff note.                                                                                                                                                       |
| Notices          | The same anonymous reader saw the placeholder after the hide. Both recipients saw the public explanation in **Moderation notices**. Neither inbox displayed the report or staff note. Only the affected author had the appeal form.                                                                                                                                                                                                                                                     |
| Appeal           | The original moderator saw the independence message. The reporter also held a moderator role and was denied a claim on the appeal. A fourth person claimed the appeal, read the original decision and restored the comment. The author saw **Decision overturned**, both inboxes showed the restoration, and the anonymous reader saw the original text again. The public log contained the restoration statement and excluded the private report, staff evidence and appeal statement. |
| Account actions  | A separate fixture restricted a new member, verified the restricted tier in the existing session, lifted the restriction and verified the tier changed back. A bulk decision then queued clean-up and the member’s comment became hidden.                                                                                                                                                                                                                                               |
| Accessibility    | Chromium and axe tested the report dialog, queue, report case, account actions, both inbox views and appeal case at 1280 px in light mode and 390 px in dark mode. All 14 scans passed the WCAG 2.1 AA serious/critical check and the viewport-width assertion. The two journeys raised no page errors.                                                                                                                                                                                 |

The browser audit provisions reviewer roles only in its throwaway database. The narrow header uses the brand mark to leave room for account controls. The review forms load their English catalogue on demand so the idea page stays within its existing cold-load budget. The phase C table above records the API decision, mail and transparency fixtures. The visibility suite continues to exercise 34 surfaces across 16 subject kinds.

**Checks.** `npm run docs:api` reproduced the tracked reference and OpenAPI. `npm run check` passed 321 tests on PGlite with four PostgreSQL-only skips. `npm run test:pg` passed all 325 on PostgreSQL 17. Both exercised and contract-checked all 94 endpoints. `npm run test:e2e` passed all 83 Chromium tests, including the three moderation journeys and the existing cold-load budgets.

**Next eligible step** is 22, plan 08 phase A, `prompts/api/08-ai-moderation-prompt.md`. Steps 1–21 are Done. Both expected GGUF files are present locally. Step 22 verifies their hashes and chat templates. Production model provenance remains owner decision 18. Legal erasure authority and the child-safety reporting procedure also remain with the owner.
