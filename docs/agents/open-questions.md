# Open questions

Each entry has the question, why it matters, and the **current default** (what the code does today). Changing a
default is fine; record the decision here and in the relevant document.

## Domain

1. **Untyped "related to" edges.** Users will sometimes know two ideas are related without knowing how.
   _Default:_ not allowed. Every edge must say how ideas connect (requires, applies, extends, …). Similarity is meant
   to come from search/embeddings. Revisit if contributors routinely mis-type relations.
2. **Correcting claims.** Claims are immutable (evidence was attached to the exact wording). Typos are annoying.
   _Default:_ no edit. Options: a short edit window for the author while no evidence or evaluations exist; or a
   `supersedes_claim_id` with evidence migration by consent.
3. **Duplicate claims and ideas.** _Default:_ nothing prevents near-duplicates. Options: semantic suggestions at
   creation time (pgvector); a moderator-driven merge that records `merged_into` and re-points links (ideas are
   never deleted).
4. **Epistemic maturity track.** _Default:_ not derived yet. The UI shows the lifecycle stage and claim statuses.
   Belongs to the scoring work.
5. **Is `learned_from` a stage or a flag?** It is reachable after `tested` or `implemented`, and a failed test is
   also "learned from". _Default:_ a stage that requires an outcome with lessons; transitions may go backwards.
6. **Community-driven stage transitions.** _Default:_ stewards and moderators only, with proof rules. Option:
   "transition proposals" endorsed by N independent reviewers.
7. **Moderators publishing revisions.** The policy lets moderators publish narrative revisions on any idea (to
   rescue abandoned or vandalised ideas). Is that overreach? _Default:_ allowed, and logged. To hide the current snapshot, first publish a clean revision or hide the whole idea. An independent moderator decides content cases. Authors and reporters cannot decide their own case. Appeal decisions require a different moderator from the original reviewer.
8. **Initiatives spanning several ideas** (a lab programme testing three ideas). _Default:_ one idea per
   initiative.
9. **Relations as claims with evidence.** "A requires B" can be evaluated for validity but cannot carry evidence.
   _Default:_ if evidence matters, state it as a claim on the idea.
10. **Topic limits and hierarchy depth.** _Default:_ 1–4 topics per idea; hierarchy of any depth, but filters include
    only direct children.
11. **Idea language and translation.** [Plan 05](production/05-localization.md) supplies eleven draft product
    translations. The owner confirmed beta status until native sign-off. Ideas and contributions record
    their language, and search can filter on it. The owner confirmed that lenses should open in the reader's
    content languages, initially the interface language plus English, with one click to show all.
    Machine translation of contributions remains open.
    [Content and search plan](production/06-multilingual-content-and-search.md)
12. **Licensing of contributions.** Data dumps for researchers (a public good) need an explicit licence (e.g.
    CC BY-SA). _Default:_ unspecified. Decide before public launch, and record acceptance per account.
13. **AI-assisted contributions.** The concept implies AI help must be labelled and never counted as human
    judgement. Automated moderation records private classifier provenance. Step 24 links the triggering facts
    to a staff review case. Step 25 labels automated decisions in the ledger and author notice and requires independent human confirmation. Human contribution
    provenance remains open for any feature that creates or assists revisions, claims, evidence or arguments.
14. **Organisation accounts** (labs, NGOs, companies, foundations). _Default:_ free-text `initiatives.organization`.

## Signals and scoring

15. **Public or private evaluations.** _Default:_ public and attributable (`GET /evaluations`), for accountability
    and research. Social pressure may bias ratings. Alternatives: pseudonymous display with public aggregates.
16. **Provisional thresholds:** `MIN_RATINGS_FOR_CONFIDENCE = 3`, neglected impact ≥ 0.6 with at-or-below-median
    attention, contested SD ≥ 0.3. These are placeholders for the scoring work.
17. **Perceived vs structured evidence.** The `evidence` dimension (human perception) coexists with structured
    evidence. _Default:_ both kept. The scoring agent decides how lenses combine them.
18. **Self-assessment.** Stewards may rate their own ideas, and authors assess their own claims. _Default:_
    allowed (it is data). Detectable via time-ranged stewardship; down-weighting is a scoring decision.

## Platform

19. **Legal erasure vs append-only history.** The approved content policy authorises reversible visibility decisions. Triggers forbid deletes. A court-ordered erasure or GDPR request needs
    an operator procedure: in one transaction, `ALTER TABLE … DISABLE TRIGGER`, redact or delete, re-enable, and
    record a ledger entry. Self-service account erasure anonymises `people` after fourteen days, records `person.deleted` and preserves contributions attributed to “Former contributor”. For court-ordered removal of specific content, the procedure is documented in
    `docs/developer/operations.md` ("Legally required erasure"), recorded as `moderation.erased`. Still open: who may
    authorise it, and whether to publish a redacted notice. Routine hides and field redactions are reversible through the visibility projection. A bulk clean-up records an item per change and can restore the affected visibility rows.
20. **Rate limiting across instances.** _Resolved 2026-11-26:_ named GCRA policies use a shared PostgreSQL
    store for multi-instance deployments and tighter budgets for new accounts (ADR-17). Registration proof
    of work adjusts to the network's registration budget and enforces single use in the shared database.
21. **Authentication breadth.** Resolved 2026-12-14. The owner chose immediate sign-in with later email verification and a minimum registration age of 16. Recovery, confirmed email changes, revocable sessions, trust inputs, staff second factors and single-use recovery codes are implemented. Decision 13 selects Google, GitHub and Yandex as configurable providers. ORCID remains deferred pending verification of S256 enforcement.
22. **Concurrency on real Postgres.** _Resolved 2026-11-15:_ the suite runs on PostgreSQL 17 (`npm run test:pg`, CI
    job), which exposed real races, now fixed with advisory locks (ADR-16) and covered by
    `apps/api/test/concurrency.test.ts`. Keep running it when touching transactions.
23. **Semantic search and graph analytics.** _Default:_ Postgres FTS and recursive CTEs. pgvector fits the same
    database. The extension-free multilingual FTS index uses the recorded languages (ADR-26). Plan 11 owns semantic retrieval. A graph sidecar only if deep or global analytics are needed.
24. **Synchronous metric refresh.** Fine now; move to a queue when write volume per idea grows (architecture
    scaling notes).
25. **Code licence.** The repository has no LICENSE file yet. Choosing one (and the separate licence for
    _contributions_, question 12) is the owner's decision before publishing.
26. **Decisions the production-readiness program is waiting for.** The program proposes a default for each and
    keeps the list in one place: [`production/README.md`](production/README.md#decisions-for-the-owner). They
    include the twelve languages, the content policy and its reason codes, what automated moderation may hide,
    the registration mode, and the providers. Its plans also say which of the questions above they settle
    (11, 13, 19, 20, 21, 23, 24).
