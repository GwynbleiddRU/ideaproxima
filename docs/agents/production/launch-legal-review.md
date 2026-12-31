# Ideaproxima · Legal and website review

**Q52 · 2026-12-30.** Codex conducts [LEG-01](launch-remediation.md#leg-01)
before launch. This is AI-assisted analysis of sources and implementation.
It confers no professional certification. The owner approves the final text
and decides whether to launch. Independent human legal and translation review
is optional after launch. Keep private facts, documents and credentials out of git.

## Proposed service

An individual operating from Russia plans a personally funded worldwide public archive
at `ideaproxima.org`. No payments at launch. Readers need no account. Contributors
must meet the age requirement of 16 and verify email before account creation. The
primary server and database are planned for Russia. Providers remain undecided.
The archive preserves contributions and revision history. Private models assess
content in shadow mode. People make moderation decisions.

## Initial website review

**Scope and verdict · 2026-12-30 · `9fb24ae`.** Static inspection of the
repository and statutory sources below. All four English launch documents
need changes. The other 44 files are absent. No deployed site, formal filing
or final translation was verified. The findings below are launch blockers
until corrected or resolved with evidence. Check the law in force again
when finalizing each version. The review does not grant risk acceptance.

1. **Operator and notices.** The [contact page](../../user/contact.md)
   has four placeholders. The [terms](../../user/terms.md) have two and the
   [privacy notice](../../user/privacy.md) has one. Apply the
   [owner disclosure analysis](#public-operator-information). Establish a
   qualifying address and tested rights-holder channel. Use the actual legal
   identity only in approved publication copies. Verify all collection pages
   against [152-FZ Article 18.1(2)](https://www.consultant.ru/document/cons_doc_LAW_61801/eeeebe22bf738fd65bb66b95cc278911ae2525ee/).
   The existing privacy placeholder cannot evidence disclosure of the actual
   processing and protection practices.
2. **Access from Russia.** [149-FZ Article 8(10)](https://www.consultant.ru/document/cons_doc_LAW_61798/78b773a28f3ad19eb234697b20ab1d48c09f748a/)
   distinguishes website ownership and operation, user location and who
   controls the authorization system. The alternative in item 4 includes
   ownership and information protection conditions. Residence and an Armenian
   payment method settle neither citizenship nor control. With open reading,
   separately examine authenticated account pages, private reports and write
   access. Verify local and [federated sign-in](../../../apps/api/src/modules/identity/federation.ts)
   separately. Do not rely on email verification, a Russian server or a
   provider brand as proof. Apply [Q53](#sign-in-scenarios) without collecting citizenship.
3. **Terms and privacy.** The [registration UI](../../../apps/web/src/components/TermsConfirmation.tsx)
   combines acceptance of terms with acknowledgement of reading the notice.
   The [client](../../../apps/web/src/pages/auth/AuthPage.tsx) submits the
   configured terms version. The [service](../../../apps/api/src/modules/identity/registration.ts)
   can accept an omitted version and stores the current version and time.
   Neither proves separate consent for optional processing or publication.
   See [registration and public records](#registration-and-public-records).
   Map each purpose to its basis. Where consent is used, capture it separately
   and prove withdrawal. Keep versioned copies of terms and evidence of the
   language displayed without breaking the frozen registration contract.
4. **Hosting and data flows.** Verify the general processing notice or a
   specific exception before processing under [152-FZ Article 22](https://www.consultant.ru/document/cons_doc_LAW_61801/d996966e22e1320c9de1ab82d9f6be12c3d9d765/).
   Check collection against [Article 18(5)](https://www.consultant.ru/document/cons_doc_LAW_61801/cbf4e15b7c330f9372e876cdf2bc928bad7950ef/).
   For each foreign recipient, including remote evidence reviewers, determine
   whether a cross-border transfer occurs. If so assess separate prior notice,
   recipient checks and applicable waiting rules under [Article 12](https://www.consultant.ru/document/cons_doc_LAW_61801/e4ebbe1780de623c7cf32a59ca82a7bb523a25dd/).
   Document destinations before using OAuth, SMTP, push or monitoring.
   Keep public probes synthetic and alerts free of report details.
5. **Service classification and cost.** The [endpoint catalogue](../../../packages/contracts/src/endpoints.ts)
   includes public comments and private user reports. The definition of
   electronic message in [149-FZ Article 2(10)](https://www.consultant.ru/document/cons_doc_LAW_61798/c5051782233acca771e9adb35b47d3fb82c9ff1c/)
   is broad. Treat coverage under [Article 10.1](https://www.consultant.ru/document/cons_doc_LAW_61798/9ab7abe2b9fe407f507610f7e6e14a951d575585/)
   as a material possibility. Under [Decree 747](https://rulaws.ru/goverment/Postanovlenie-Pravitelstva-RF-ot-31.07.2014-N-747/)
   access by an indefinite group undermines reliance on the personal-use
   exception even below 10,000 users. If covered, assess notification and
   technical duties, three years of specified event and user data in Russia
   and up to six months of message content subject to implementing rules.
   Determine the covered fields and periods before changing retention or
   pricing storage. The existing operational log schedule proves neither
   compliance nor exemption. Do not collect extra data on a provisional reading.
6. **Incident response.** Add a separate privacy incident clock. For events
   meeting [152-FZ Article 21(3.1)](https://www.consultant.ru/document/Cons_doc_LAW_61801/d3fe43a7c415353b17faab255bc0de92bea127da/),
   track the 24-hour initial notice and 72-hour internal investigation results
   from detection. Log trigger assessment, detection time, accountable sender,
   submission evidence and follow-up. Neither a technical page nor a recovery
   drill proves this route. Q43 gives no independent disclosure authority.
7. **Moderation and history.** The [public policy](../../user/content-policy.md)
   keeps doubtful content visible and describes reporter visibility broadly.
   Reconcile the approved human referral, 48-hour expiry and restricted role
   matrix with [MOD-04](launch-remediation.md#mod-04) and
   [MOD-06](launch-remediation.md#mod-06) before translating. The
   [erasure transaction](../../../apps/api/src/modules/identity/erasure.ts)
   leaves contribution text intact. Test identifying content in a historic
   revision, derived indexes, exports and recovery copies separately from
   account deletion. Q55 selects CC BY 4.0 for original public writing.
   Q56 sets the credit policy. Implementation and removal evidence remain open.

## Sign-in scenarios

**Q53 · 2026-12-30 · Static inspection at `5503fe1`.** No citizenship fact
was collected or inferred. The analysis assumes a personal operator running
the site from Russia. Decisions depend on who owns the site, who owns the
authorization system and where the user is located when gaining access.
Use the strictest shared planning case until a route is substantiated.
Record only route eligibility, conditions, source dates and verification
status. Do not retain a personal scenario, passport or attestation of nationality.

**Statutory test.** [149-FZ Article 8(10)](https://www.consultant.ru/document/cons_doc_LAW_61798/78b773a28f3ad19eb234697b20ab1d48c09f748a/)
addresses Russian citizens and Russian entities operating online in Russia
when access to information is provided to authorized users located in Russia.
Treat private account pages and moderation evidence as potentially covered
even with anonymous public reading. The options include a mobile operator
subscriber number, ESIA, the state biometric system or another qualifying
authorization system. For the last route verify [Article 16](https://www.consultant.ru/document/cons_doc_LAW_61798/0e9ec16b786dcbdaaa7f44abfc4a15e601d5be22/)
safeguards and system ownership. For an entity, check the statutory control
test, including indirect voting control and any applicable treaty exception.
A hosting contract alone does not establish ownership of the sign-in system.

| Hypothetical personal operator     | Effect on users located in Russia                                                                                                               | Planning consequence                                                                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Russian citizenship only           | Article 8(10) can apply. The individual ownership limb of item 4 may be met if the person owns the authorization system.                        | Local credentials are a candidate subject to system, protection and email-flow checks.                                                 |
| Russian and additional citizenship | Apply the Russian-owner rule as a precaution. Item 4 expressly limits the individual system-owner route to someone without another citizenship. | Do not rely solely on a personally owned password system. Establish another qualifying route and cover recovery.                       |
| No Russian citizenship             | On its face the personal owner condition in Article 8(10) is absent.                                                                            | Do not assume blanket clearance. Check actual ownership, territorial operation, other duties and the enforcement provision separately. |

[138-FZ Article 10](https://www.consultant.ru/document/cons_doc_LAW_445998/24bd20b0b822225fb05bd773252b0be84e536583/)
supports the general treatment of multiple citizenship subject to exceptions.
[Administrative Code Article 13.55](https://www.consultant.ru/document/cons_doc_LAW_34661/eecaf3bcdcd8f21011f025127298179a3bfd8877/)
penalizes breach of the underlying duty and phrases its owner scope more
broadly. Its text alone does not resolve application to a foreign individual.
For users outside Russia, Article 8(10)'s user-location condition is absent.
The [separate collection, transfer and targeting checks](#initial-website-review)
remain relevant. Language, email suffix and citizenship do not establish location.

**Email and access.** The [local login](../../../apps/api/src/modules/identity/service.ts)
checks the submitted password locally. In the [verified-first flow](../../../apps/api/src/modules/identity/tokens.ts)
a link confirms the mailbox and creates the pending account without issuing
a sign-in session. A reset link can set a password, including on an originally
passwordless federated account. The [existing test](../../../apps/api/test/federation.test.ts)
explicitly signs in locally after that reset. Review recovery and credential
addition as access paths. A [2023 prosecutor explanation](https://epp.genproc.gov.ru/ru/proc_dvfo/activity/legal-education/explain/e2097087/)
warns against foreign-mail identification. Article 8(10) lists authorization
methods without a domain allowlist. Neither establishes blanket approval of
these verification and recovery flows, or a need to reject every foreign
contact address. Preserve worldwide eligibility and test the actual mechanism.

**Provider assessment.** [Current adapters](../../../apps/api/src/modules/identity/federation.ts)
use Google OIDC and GitHub OAuth for identity, with verified email claims
where available. Neither has evidence of eligibility under item 4 for covered
users. Defer both worldwide for launch under Q54. Keep ORCID off under decision 13. Yandex ID
is a candidate for qualification. Its adapter takes an ID and returns no verified
email, so Ideaproxima requires a separate browser-bound mailbox confirmation
for signup. [Yandex API conditions](https://yandex.ru/legal/authid_api/ru/)
require attention to disclosure and minimal scopes. [Account terms §1.1](https://www.yandex.ru/legal/id_termsofuse/ru/)
identify different service entities depending on account circumstances. This
does not identify the owner of the actual authorization system definitively.
Verify that system, provider control, safeguards, transfers and availability
for the complete user population before activation. Do not assume the provider
alone cures unrestricted local access or that a Russian brand qualifies.

**Disposition · Q54.** No universally qualified sign-in path is proved. Use one
worldwide policy. Prefer local email and password if independently eligible under
[AUTH-01](launch-remediation.md#auth-01). International users must be able to
register and recover access without a Russian phone number.
An unresolved method stays out of launch configuration. If no method supports
open registration, keep the launch blocked and evaluate another route. Do
not convert the launch to read-only service. These are planning conclusions
from sources checked 2026-12-30. No provider or authority was contacted.

### Yandex ID

**Q54 · 2026-12-30.** Local [account requests](../../../packages/contracts/src/requests.ts)
have no phone requirement for registration or password reset. Verify mailbox
delivery abroad separately. [Yandex simplified signup](https://yandex.com/support/id/en/authorization/lite)
uses an existing email address, names and a password. The same mailbox can
restore access. Full registration requires phone confirmation. That page
does not specify a Russian number or guarantee that simplified accounts
can authorize third-party apps or complete every recovery challenge abroad.
The [current scope](../../../apps/api/src/http/routes/federation.ts) is
`login:info`. Use the [provider ID](https://www.yandex.ru/dev/id/doc/ru/user-information)
without requesting phone access. Check [service verification](https://yandex.ru/dev/id/doc/ru/confirm-account)
privately as a separate operator requirement. Keep Yandex optional and off
pending proof. No foreign delivery, challenge or OAuth round trip tested.

## Public reuse

**Q55 · A selected 2026-12-30 · Decision 8 partially resolved.** Contributors retain
their rights in each original public text. Under [Civil Code art. 1259(5)](https://www.consultant.ru/document/cons_doc_LAW_64629/be05678dc42ddc67aae5be9ba9beebd367fb9a3f/)
copyright does not cover the underlying ideas or facts. Scope the offer to
rights the contributor controls. Exclude private material, third-party excerpts
and personal data permissions. Warn before submission about public disclosure
of confidential or patent-sensitive information. No patent grant follows.

- **A · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en), selected.**
  Allow sharing, translation and adaptation including paid publications. Require
  appropriate credit, licence information, source where supplied and change
  notices. An adapter may reserve rights in their own additions. This eases
  reuse across projects and languages.
- **B · [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).** Allow
  commercial use. Require the same or a compatible licence for contributions
  to shared adaptations. Keeps derivatives open but limits combinations.
- **C · [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/).**
  Reserve commercial reuse. Borderline uses need clarification and the
  restriction limits unrestricted open-data redistribution.
- **D · Platform permission only.** Negotiate a non-exclusive grant to run
  and preserve the site. Outside copyright exceptions, others need separate
  permission to republish. An open full-text export would need more rights.

The CC options add no licence fee. Existing compliant recipients can generally
keep using copies after withdrawal or account deletion. Explain this before
publication. Keep the original licence version per revision. Q57 adds a separate
[platform grant](#archive-permissions) for preservation, indexing, display and moderation.
Preserve history through separate revisions and visibility controls, subject
to lawful removal. Test deleted-account attribution and requests to remove
credit where reasonably practicable under CC §3(a)(3). Prevent hidden content
from returning in search, restores and exports. Decide the database and
[Step 44 export](12-public-api.md) terms separately. Decision 9 covers code.

For Russian-law review, show all terms before reuse, identify acceptance acts
and specify worldwide scope and the full rights term. [Article 1286.1](https://www.consultant.ru/document/cons_doc_LAW_64629/e0c0d28fc67b7998751c3a7f98f6be9dfb789911/)
defaults to five years for writing if duration is omitted. Review statutory
termination grounds. Respect [authorship and pseudonyms](https://www.consultant.ru/document/cons_doc_LAW_64629/01cf40c9e42efacdb8dff7cdd410e2542bbbfdf4/),
[integrity and limits on advance consent](https://www.consultant.ru/document/cons_doc_LAW_64629/2e5f7a6ad08a484234d2fb2e82558971e37eac2e/)
and [translation rights](https://www.consultant.ru/document/cons_doc_LAW_64629/dffcf0b87b80ff38f430dc822a0074e76ccd41a0/).
Keep translations labelled and distinguishable from the author's text. Check
capacity for contributors aged 16–17. No licence applied or legal approval given.

### Attribution after deletion

**Q56 · B selected 2026-12-30.** At `6a345a1` the
[erasure service](../../../apps/api/src/modules/identity/erasure.ts) replaces
the public name with “Former contributor” and normally builds the new handle
from the first eight characters of the retained person ID. The
[existing test](../../../apps/api/test/account-leaving.test.ts) checks that
the facts survive deletion. A stable ID can link posts to earlier records.
Describe this as pseudonymisation. Review identifying content separately.

[CC BY §3(a)](https://creativecommons.org/licenses/by/4.0/legalcode.en#s3)
allows designated pseudonyms. Upon the licensor's request, remove the
specified attribution information to the extent reasonably practicable.
[Article 1265](https://www.consultant.ru/document/cons_doc_LAW_64629/01cf40c9e42efacdb8dff7cdd410e2542bbbfdf4/)
protects the author's choice of name, pseudonym or anonymity. Respect separate
[personal data restrictions](#registration-and-public-records). Account
deletion alone does not establish a request to change attribution.

- **A · Default within B.** Explain before publication and at deletion that the
  contributor directs the site to replace their name and handle with “Former
  contributor” when erasure completes. Record the instruction without retaining
  the old name in immutable credit text. Closest to current behaviour.
- **B · Optional continuing credit, selected.** Default to A but allow a separately
  chosen pen name to survive. Requires a basis for publication, a way to
  authenticate later removal requests without an account and extra testing.
- **C · Remove author labels.** Publish affected revisions without a byline
  at the author's direction. Check public links and metadata throughout the
  API and website. Readers may find it harder to distinguish authors.

In every case retain licence and modification notices, credit other authors
and preserve lawful revision history. Handle credit removal independently of
account closure. Disclose the limits on changing earlier third-party copies.
No option adds a provider fee.

**Policy drafting requirement.** Update the [privacy notice](../../user/privacy.md)
and deletion confirmation together. Preview the exact public credit. Warn that
even a pen name may identify the author or link past posts. Explain how to
withdraw it without signing in. Check the separate publication basis, duration
and approved fields in each locale. [LIC-02](launch-remediation.md#lic-02)
tracks the unimplemented choice and recovery safeguards.

## Archive permissions

**Q57 · A selected 2026-12-30.** The [product concept](../../../concept.txt)
calls for a persistent, open archive. Imagine an author deleting their account
after others have translated or challenged a revision. The history should
remain intelligible while the author’s public credit follows Q56.

- **A · Selected.** Obtain a non-exclusive, royalty-free, worldwide grant
  limited to operating and preserving Ideaproxima. For original writing
  submitted for publication, cover intake, necessary copies, private moderation
  and labelled review translations before release. For published revisions
  cover hosting, indexing, display, labelled translations, backups, restoration
  and historical access for the duration of applicable rights, including after
  account closure. Preserve attribution and original wording. Use separate
  visibility controls for moderation. No independent resale or unrestricted
  sublicensing under this grant. Extra drafting and acceptance evidence.
- **B · Narrower grant.** Cover intake and moderation until publication.
  Then rely on CC BY alone for copyright permissions to operate the public
  archive. Less overlap but the operator depends on continuing licence
  compliance for each revision. Both options permit preservation after closure.

The platform grant starts at submission for publication. Contributors retain
ownership. CC BY starts at first authorized publication. Keep private
reports, drafts and rejected material outside the public licence. Limit
retention of unpublished material to justified purposes and deadlines.
Respect lawful removals, third-party rights, privacy and Q56 withdrawal.
Document any processor permissions separately. Neither route adds royalties
or changes Q55 public rights. [CC BY §§2, 6 and 7](https://creativecommons.org/licenses/by/4.0/legalcode.en)
cover copying, adaptations, termination for breach and separate arrangements.

For the separate grant, identify the covered work, permitted uses, territory,
duration and absence of payment. Preserve evidence of written acceptance and
verify electronic form. An omitted territory can default to Russia and an
omitted term to five years under [Civil Code art. 1235](https://www.consultant.ru/document/cons_doc_LAW_64629/640cbca01ece35bc535ffe5e6d96b7988d2daf6b/).
Check [art. 1286](https://www.consultant.ru/document/cons_doc_LAW_64629/5023e7ec1885fe99c14e29a9e328c664a001f599/),
the [translation and integrity limits](#public-reuse) and separate processing
grounds before approval. A rights term sets no personal data retention schedule.

## Third-party material

**Q58 · A selected 2026-12-31 · Research 2026-12-30.** At `252ec01`,
[evidence requests](../../../packages/contracts/src/requests.ts) accept a
source, reference or initiative outcome, an original summary and optional
limitations and locator. Author metadata is optional. No field distinguishes
quoted passages from original prose. The [content policy](../../user/content-policy.md)
lists quotation and citation as counterexamples to infringement. Qualify
that example in the reviewed draft. Citing a work alone cannot authorize copying.

[Russian Civil Code art. 1274(1)(1)](https://www.consultant.ru/document/cons_doc_LAW_64629/84bbd636598a59112a4fe972432343dd4f51da1d/)
allows quotation, including in translation, from lawfully disclosed works
for specified purposes such as criticism, information or research. Identify
author and source and limit the amount to what the purpose justifies.
[Berne Convention art. 10](https://www.wipo.int/edocs/pubdocs/en/wipo_pub_287-accessible1.pdf#page=17)
also addresses fair practice, proportionate extent and attribution. Check
applicable local rules. Neither source supplies a universal word limit.

- **A · Selected.** Encourage original summaries and references. Also
  permit clearly delimited, necessary, lawful quotations with author, source
  and context. For example, cite one passage to challenge a paper's conclusion
  and explain the objection in original prose. Exclude bulk copying at launch.
- **B · References and original summaries only.** Simplest moderation and
  export handling. Limits close analysis of contested wording.
- **C · A plus longer reproductions with verified rights.** Check public
  domain status, licences or explicit permission for each intended use,
  including translation, archiving and redistribution. More evidence handling
  and review work for a small moderation team.

No purchase is required. Follow [Creative Commons marking guidance](https://wiki.creativecommons.org/Marking/Creators/Marking_third_party_content).
Exclude borrowed text from the contributor's grants. Preserve its own terms
and attribution separately, including after Q56 deletion. Test clear boundaries
in text, translations and API views. Reassess rights
before Step 44 because extracting a quotation can lose its original context.
Omit uncleared passages or withhold the mixed record if it cannot be separated
safely. Address disputes through the rights complaint procedure.

## Confidentiality and patent risks

**Q59 · A selected 2026-12-31.** A detailed public
description can count against patent novelty. [WIPO on disclosure](https://www.wipo.int/en/web/patents/faq_patents/)
explains why inventors should consider filing before disclosure. In Russia
[Civil Code art. 1350(3)](https://www.consultant.ru/document/cons_doc_LAW_64629/4b30fa7ca4e5733597a1bc9b2b12351cc5c430e6/)
allows twelve months for specified invention disclosures, with proof on the
applicant. Under [EPC art. 54](https://www.epo.org/en/legal/epc/2020/a54.html)
public disclosures can form prior art. [Article 55](https://www.epo.org/en/legal/epc/2020/a55.html)
has narrow exceptions for abuse and qualifying exhibitions. Do not promise
a worldwide grace period or that deletion reverses disclosure. Loss of
confidentiality can end Russian [know-how protection](https://www.consultant.ru/document/cons_doc_LAW_64629/d38291d12acca233c5000a3ae563f82c1e0cac14/).
[CC BY §2(b)](https://creativecommons.org/licenses/by/4.0/legalcode.en)
does not grant patent rights. Archive timestamps do not establish patent priority.

**Proposed wording and placement for review.** Warn before typing and before submission.
Explain that material intended for publication may be copied, translated and
preserved. Exclude confidential information, employer or partner secrets
and material subject to non-disclosure duties. Suggest withholding sensitive
details and seeking patent advice before disclosure. A temporary moderation
hold offers no confidentiality guarantee. Provide a prompt private reporting
route for accidental disclosure. Avoid repeating sensitive text in alerts.

- **A · Selected.** Require explicit confirmation on each new idea,
  revision or proposed revision. Show a short warning on other public writing.
  Focus the extra step on detailed descriptions while keeping discussion easy.
- **B · Every public written contribution.** Also covers evidence, comments
  and similar entries. More interruptions may encourage routine dismissal.
- **C · Warnings only.** Least friction and no explicit confirmation at
  submission. A contributor may overlook the risk.

No separate provider fee. This choice concerns disclosure warnings only.
Keep evidence of applicable terms and publication rights under Q55–58.
Check all twelve languages, API paths and [local drafts](launch-remediation.md#draft-01).

**Draft confirmation for preview.** “I’m authorized to share this text
publicly. It contains no confidential information. I understand that
publication may affect patent rights and that others may keep copies.”

**Short reminder.** “Keep confidential details out of public posts. Sharing
an invention may affect patent rights.”

At `672085a` the [revision reader](../../../apps/api/src/modules/ideas/queries.ts)
can show proposed revisions to visitors when visible. A [steward decision](../../../apps/api/src/modules/ideas/service.ts)
uses the recorded content. Warn at proposal submission. For LIC-01, record
first public visibility even if the proposal is subsequently rejected.
Steward acceptance and first disclosure can happen at different times.
See [LIC-03](launch-remediation.md#lic-03).

## Database rights

**Q60 · A selected 2026-12-31 · Step 44.** Distinguish the
compilation from individual works. [Civil Code art. 1260](https://www.consultant.ru/document/cons_doc_LAW_64629/26eaf5de7ca59025f4388fe2980d3dd03dd5e775/)
addresses selection and arrangement. [Article 1334](https://www.consultant.ru/document/cons_doc_LAW_64629/c8b26358cbae2a98f328bd8cb495a08f7e11caff/)
addresses substantial investment in a database. At 10,000 independent
information elements a rebuttable presumption of substantial investment
applies. User counts and raw table rows do not establish this test.
Document the maker, rights holder, selection, investment and applicable
scope before offering rights. Claim no exclusive rights in bare facts.

- **A · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en#s4),
  selected.** Permit commercial reuse and adaptation. Credit the archive
  when sharing substantial extracts under covered database rights. Section 4
  covers applicable EU and essentially equivalent database rights. Check local
  coverage before release. This uses the same licence family as the writing.
- **B · [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/legalcode.en).**
  Waive the operator's database rights where possible, with a fallback licence.
  Easier integration but no database credit condition under CC0.
- **C · [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/).** Require
  attribution and share-alike for publicly used derivative databases, with
  access obligations. Adds work for projects combining multiple datasets.

No licence fee. Preserve Q55 author credit, Q56 changes,
Q58 exclusions and separate privacy checks. [Step 44](12-public-api.md)
must distinguish the database licence, item terms, credit, changes and
exclusions in the manifest. [EXP-01](launch-remediation.md#exp-01) checks
mixed-rights samples and export filtering.
This choice neither publishes data nor licenses the software.

## Review method

Use the requested GPT-6.3 Astra at max reasoning effort for the planned
version reviews. Record the actual model and effort when verifiable. For
each document compare the final text to the source law, approved decisions
and synthetic website journeys. Check translation clause by clause for
omissions, reversed meanings, actor, deadlines, exceptions, rights and
contact channels. Compare independently against the source after drafting.
Resolve discrepancies and record evidence before requesting owner approval.

## Open review questions

1. **Operator and terms.** Identify required public disclosures for an individual,
   including service addresses and channels for requests. Confirm the operator's
   status privately. Review the proposed governing law, dispute forum and overriding
   rights separately. Assess the status of contributors aged 16–17 and their ability
   to grant publication and reuse rights.
2. **Access and processing.** Review [authentication, localisation, notices, transfers
   and preference processing](launch-infrastructure.md#legal-review-before-collecting-real-data)
   for each proposed flow. Identify grounds for each processing purpose, required
   notices before collection and any restricted providers or territories.
3. **Publication.** Specify the authority to display names, profiles and activity,
   preserve revisions, translate submissions and redistribute them in future exports.
   Identify which data users can withhold or withdraw, how to handle third-party
   material and when access must cease despite the historical record.
4. **Retention and escalation.** Review the [retention inventory](../../developer/operations.md#data-map-and-retention)
   and [legal removal procedure](../../developer/runbooks/legal-removal.md). Specify
   deadlines, preservation exceptions, responsible roles and handling of child-safety
   reports, authority requests, private evidence and restored data.

## Governing law research

**Q21 · Owner's drafting instruction · 2026-12-29.** Propose Russian law given the
operator's location and planned primary infrastructure. Q62 sets the
[dispute procedure](#dispute-forum). The following text is for review only.

> The laws of the Russian Federation govern these terms. You retain any protections
> that applicable law gives you and that an agreement cannot take away.

[Russian Civil Code Article 1210](https://www.consultant.ru/document/cons_doc_LAW_34154/54393703d61227014112ff2e7d40389d404ac3cf/)
allows contractual choice of law. [Article 1212](https://www.consultant.ru/document/cons_doc_LAW_34154/8b277bec1196471c8fd02da726b36d2116a708f4/)
and [Supreme Court guidance](https://www.vsrf.ru/files/28073/) address protections that
may survive that choice. For an international example, [Rome I Article 6](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=CELEX%3A32008R0593)
protects certain consumers when a professional operates in or directs activities to
their country. Determine whether these rules apply to this free, individually operated
service and its outreach. Assess statutory privacy and content duties independently.
Sources checked 2026-12-29.

### Dispute forum

**Q62 · A selected 2026-12-31.** Q21 addresses the
law governing the terms. A separate question is which court can hear a claim.

- **A · Selected.** Let applicable jurisdiction rules determine the court.
  Invite voluntary contact through the project legal address without creating
  an additional prerequisite. This keeps access simple across markets. A
  foreign claim may still require translation, advice or representation.
- **B · Designate Russian courts for eligible disputes.** More predictable
  locally if enforceable. Requires a precise, valid clause and exceptions by
  claim and territory. A foreign court may still hear the matter.

Neither option adds a subscription. Litigation costs are uncertain and
outside the infrastructure estimate. Preserve access to urgent relief,
regulators and any procedures required by law. Internal moderation appeals
and voluntary correspondence must not delay statutory remedies. No arbitration
service, mediation contract or external communication authorized.

**Draft for review alongside Q21**

> You may contact us directly to try to resolve a dispute. This is voluntary.
> Applicable law determines which courts can hear your claim. We do not
> require arbitration or an internal appeal before you seek a legal remedy.
> You retain all mandatory protections, including those that apply in your
> country. Contacting us does not by itself extend any legal deadline.

Russian Civil Procedure Code [art. 402](https://www.consultant.ru/document/cons_doc_LAW_39570/b34668a4a62510400df7742ff3e5c69fea8adf6e/)
includes the defendant's Russian residence as a jurisdictional basis in
cross-border cases. [Articles 32](https://www.consultant.ru/document/cons_doc_LAW_39570/3ade91a0ab93c9dfd1c970acd099f665ef138af0/)
and [404](https://www.consultant.ru/document/cons_doc_LAW_39570/200a990739c00ebd7dd484f0597604724ac01d55/)
allow certain forum agreements with exceptions. Where Russian consumer
law applies, [art. 17](https://www.consultant.ru/document/cons_doc_LAW_305/e38dd0dc96d081c4325d34a3d2a1cd3d037e7fec/)
offers venue choices and [art. 16](https://www.consultant.ru/document/cons_doc_LAW_305/9eb0f127ead4dc57e7d0a9d4954cf264c4b3cea8/)
restricts clauses limiting those choices or adding mandatory pretrial steps.
For qualifying EU consumer contracts, [Brussels I bis arts. 17–19](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=celex%3A32012R1215)
can preserve access to a consumer's home courts even for a defendant outside
the EU. Check actual professional activity, targeting and claim type before
applying these examples to a free, personally operated platform.

## Policy languages

**Q49 · 2026-12-30.** English is authoritative for interface and system copy
and transactional mail. Q50 covers publication languages for the policies.
Q61 sets the [terms discrepancy rule](#language-discrepancies).

At `1430901` the [policy page](../../../apps/web/src/pages/PolicyPage.tsx)
selects a matching locale file or labels an English fallback. Only English
bodies exist. Rough planning counts from the current Markdown are 36 words
for terms, 371 for privacy, 642 for content policy and 43 for contact. The
1,092-word total includes placeholders. Recount after drafting. The help
guide adds 6,113 words and can be planned separately.

**Q50–51 · 2026-12-30.** Prepare all four documents in all twelve languages.
Complete Codex review and owner approval of every current version
before public launch. Review may proceed progressively in private. Clearly
indicate necessary English fallback in the reader's language only where
legally permissible. Fallback never satisfies the launch requirement.
This scope excludes the help guide. The English documents need reconciliation
with the approved launch behaviour, including registration and moderation.

### Language discrepancies

**Q61 · A selected 2026-12-31.** Q49 governs interface
and message text. Q51 requires all 48 policy approvals regardless of how
contract discrepancies are resolved. For example, an approved translation
could give an author a longer appeal window than the English terms.

- **A · Selected.** Use English as the drafting reference. Honour the
  approved terms shown and accepted by the user, subject to mandatory law.
  Preserve the longer window in the example if that was the accepted text.
  This supports informed reliance but requires evidence of the text displayed.
- **B · Russian prevails where permitted.** One reference aligned with Q21.
  Users who relied on another version may need to contest an unexpected term.
- **C · English prevails where permitted.** One reference aligned with Q49.
  The same reliance risk remains for other languages, including Russian.

Preserve the displayed locale, exact approved document and acceptance event.
At `94d2225` the [account schema](../../../apps/api/src/db/schema/people.ts)
has terms version and time without a dedicated accepted-language field.
[TERMS-01](launch-remediation.md#terms-01) covers sign-up and later acceptance.
A current preference
cannot establish the language previously shown. Correct discrepancies,
reopen affected approvals and assess notification or renewed acceptance.
Do not silently rewrite past terms or rely on a precedence clause to cure
an inaccurate privacy notice. No additional provider fee.

[Russian Civil Code art. 431](https://www.consultant.ru/document/cons_doc_LAW_5142/44e7bdf9e5f734faf41d0ac516872d11b0b52366/)
directs courts to consider wording, context and, where needed, common intent.
[State language law art. 3](https://www.consultant.ru/document/cons_doc_LAW_53749/4f8f696dc43e2fb3765d8c428d6a13139b5e2d62/)
requires equivalent content and presentation in covered multilingual uses.
Check scope for this free service. Where applicable, [EU unfair terms
directive art. 5](https://eur-lex.europa.eu/legal-content/EN/TXT/?uri=celex%3A31993L0013)
protects consumers in interpreting ambiguous terms in individual disputes.
[GDPR art. 12](https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng) separately
requires intelligible privacy information where it applies. No option
predetermines a court's interpretation or overrides mandatory protections.

### Policy approval tracker

**0/48 approved for launch · 2026-12-30.** Each cell is a required
[I18N-02 task](launch-remediation.md#i18n-02). The existing English content
policy remains in effect pending revision. A prior policy decision alone
cannot count as review of the final launch version.

| Language                       | Terms | Privacy | Content policy | Contact |
| ------------------------------ | ----- | ------- | -------------- | ------- |
| English (`en`)                 | Draft | Draft   | Update due     | Draft   |
| Russian (`ru`)                 | Due   | Due     | Due            | Due     |
| Simplified Chinese (`zh-Hans`) | Due   | Due     | Due            | Due     |
| Spanish (`es`)                 | Due   | Due     | Due            | Due     |
| Arabic (`ar`)                  | Due   | Due     | Due            | Due     |
| Brazilian Portuguese (`pt-BR`) | Due   | Due     | Due            | Due     |
| Indonesian (`id`)              | Due   | Due     | Due            | Due     |
| French (`fr`)                  | Due   | Due     | Due            | Due     |
| Japanese (`ja`)                | Due   | Due     | Due            | Due     |
| German (`de`)                  | Due   | Due     | Due            | Due     |
| Hindi (`hi`)                   | Due   | Due     | Due            | Due     |
| Korean (`ko`)                  | Due   | Due     | Due            | Due     |

Replace a cell with an approval reference only after documenting the exact
revision, effective date, Codex review scope and outcome, resolved
findings, owner sign-off and dates. One batch record may cover multiple
explicitly identified versions. Keep private advice and reviewer details out
of git. Reopen changed entries and affected translations. Update the count
and [launch report](launch-readiness.md) together. Verify delivery separately
against the candidate before marking the [launch task](14-launch-readiness.md#7-languages)
complete. No publication has been authorized by this tracker.

### Review planning

At current lengths the eleven translations cover about 12,012 source words
in aggregate. Recalculate after revising the English texts. Reuse shared
clauses and a glossary to reduce repeated review.

**Optional after launch · prices checked 2026-12-30.** [V. V. Vladimirov](https://www.vladimirov-advokat.ru/legal-online-business/)
lists an initial site audit from RUB 30,000. [SayUp](https://www.sayup.ru/price/)
lists full proofreading from RUB 400 per page. These are different services.
Neither establishes a price or approval for this project. Verify qualifications,
language coverage, review of prepared drafts, minimum charges and revisions.
Q08 tracks these fees separately from infrastructure. No spending is approved.

For each document, audience and flow, confirm whether the full translation
is mandatory before collecting data or offering the flow. Where fallback
is permissible record its scope, approved English version, displayed notice,
expiry or review date and replacement plan. Verify discoverability
at collection, version parity, consent wording and links on each affected page.
Record required corrections by jurisdiction before enabling affected flows.
No independent review fee is included in launch costs.

- Check [152-FZ Article 18.1(2)](https://www.consultant.ru/document/cons_doc_LAW_61801/eeeebe22bf738fd65bb66b95cc278911ae2525ee/)
  on publishing processing policy and protection information on data-collection
  pages. Check whether [consumer law Article 10.1](https://www.consultant.ru/document/cons_doc_LAW_305/484f0c7a6ab5d52f83b2d9f852ff8378932d96e2/)
  applies to this free, individually operated service and specific public text.
- For EU users, assess targeting and monitoring under the
  [EDPB territorial scope guidance](https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_3_2018_territorial_scope_after_public_consultation_en_1.pdf).
  Global accessibility alone does not establish targeting. Where applicable,
  [transparency guidance, paragraph 13](https://www.edpb.europa.eu/system/files/2023-09/wp260rev01_en.pdf#page=10)
  recommends accurate translations for the languages of targeted users.
  Review actual outreach and enabled language journeys. Sources checked 2026-12-30.

## Public operator information

**Q22 · Owner instruction · 2026-12-29.** Minimise personal disclosures. Prepare
dedicated project contacts and use a separate correspondence address wherever lawful.
For each proposed field, document the legal basis, required precision, audience and
whether it must appear publicly or only in a private filing. Assess
the specific address arrangement before paying for it. If no suitable alternative is
available, return the options to the owner before publication. No residential address
has been authorized for release.

[149-FZ Article 10(2)](https://www.consultant.ru/document/cons_doc_LAW_61798/546dcc703c0a1e08647b40a2eeaf9461168c7cb1/)
requires website owner identification, location, address and an email address for
rights-holder notices. Confirm the exact form for an individual and whether a separate
address for correspondence would satisfy the rule. Do not assume a brand, city or
mailbox alone is sufficient. Keep any residence details private during preparation.
The [web app](../../../apps/web/src/pages/PolicyPage.tsx) loads the user-facing
Markdown files. Keep those placeholders until wording and publication are explicitly
approved. Review the implications of retaining disclosed details in repository history.

[Article 15.7(4–7)](https://www.consultant.ru/document/cons_doc_LAW_61798/3a1f272a88198c58960a6172ce9169491ac6c54b/)
provides a process for copyright and related-rights notices, including a 24-hour
removal period from receipt of a qualifying notice or requested clarification and
an alternative where the operator can substantiate lawful publication and sends
the evidence to the claimant. Confirm the triggers, handling of incomplete notices
and whether restricting visibility satisfies the required action for each surface.
Check revisions, search, cached pages, exports and recovery copies. Do not assume
every report calls for deletion or that hiding always suffices. Sources checked
2026-12-29.

Before approving the channel, rehearse a synthetic notice during an absence. Record
receipt, acknowledgement by a responsible person, escalation, decision, action and
reply times. Compare them with the reviewed deadlines. Preserve a restricted case
record under the [legal removal procedure](../../developer/runbooks/legal-removal.md).

## Emergency correspondence

**Q43 · 2026-12-30 · Scope for Codex review.** When the owner is
unreachable, permit the appointed backup to acknowledge receipt, request
temporary protective action from an authorized moderator and escalate to a
designated legal professional. Each recipient acts under their own authority.
The backup cannot independently disclose personal data, authorize permanent
deletion, admit liability or bind the operator. Log every action privately.

Review the activation and handback conditions, acknowledgement wording, allowed
channels, minimum case access, audit retention and contact arrangements. Check
whether any formal delegation is needed. Identify a lawful response path for
requests beyond the backup's authority if the owner remains unreachable. Confirm
how to meet urgent deadlines without forwarding personal data or granting broad
access. Test [MAIL-01](launch-remediation.md#mail-01) with synthetic notices only.

**Draft acknowledgement for review**

> We have received your notice and referred it for review. Please use the
> assigned reference when contacting us about this matter.

Use only after referral. Obtain approval of templates and the exact procedure
before activation. No professional has been engaged by this decision.

## Reviewer access and child safety

**Q45 · 2026-12-30.** Review the [access matrix](launch-owner-decisions.md#interview-position)
and [MOD-06](launch-remediation.md#mod-06). Confirm reviewer confidentiality
terms, locations, any cross-border access, permitted evidence fields, identity
reveal conditions, audit retention and revocation. Include a synthetic report
that names its sender in free text. Confirm which cases require specially
authorized handlers and which may be safely excerpted for language review.

**Urgent routing · Q46 · 2026-12-30.** The owner coordinates urgent reporting.
When unreachable, the specially trained independent moderator takes over under
reviewed, owner-approved procedures. Confirm training, authority for each external
action, coverage if both are ineligible, restricted access, audit retention and
the handback process. Verify the [absence drill](launch-remediation.md#mod-07).
Distinguish authority to coordinate from permission to disclose specific data.

The [existing procedure](../../developer/runbooks/legal-removal.md)
requires immediate restricted handling and escalation. Keep suspected material
out of general volunteer review, alerts, copies and translations. Use only
synthetic placeholders in drills. [INHOPE reporting guidance](https://inhope.org/what-we-do/how-to-report)
advises reporting suspected imagery through the proper channel without sharing
files. Confirm the applicable Russian reporting route separately for text, links,
suspected imagery and immediate danger. Verify external authority, deadlines,
minimum necessary disclosure, preservation, absence and conflict procedures.

Check [149-FZ Article 15.1](https://www.consultant.ru/document/cons_doc_LAW_61798/38c8ea666d27d9dc12b078c556e316e90248f551/)
parts 5 and 8. Distinguish an ordinary user report from a hosting
provider's registry notice requiring immediate page removal. Verify the response
across origin, caches and discovery. Do not rely on the internal four-hour
target or automatic expiry to satisfy an independent safety restriction.
Sources checked 2026-12-30. Appointment and procedure approval remain open.

## Manual account erasure

**Q44 · 2026-12-30.** The project owner alone approves each manual account
erasure after identity verification and explicit confirmation. Review the
minimum evidence for an account holder, representative or official request,
the required authority, preservation exceptions, deadlines during owner absence
and retention of the restricted audit trail. Distinguish account erasure from
removal of contributed text. Review the [runbook](../../developer/runbooks/legal-removal.md)
and [ERASE-01](launch-remediation.md#erase-01). Normal self-service deletion
and recovery of previously acknowledged erasures remain separate.

## Registration and public records

Static inspection at `46db166`, 2026-12-29. The [configuration](../../../apps/api/src/config.ts)
defaults to immediate creation. [REG-02](launch-remediation.md#reg-02) must establish
verified-first launch behaviour. The [registration check](../../../apps/api/src/modules/identity/registration.ts)
requires age confirmation at the default age of 16 and terms acceptance when a version
is configured. A supplied stale version fails. The [contract](../../../packages/contracts/src/requests.ts)
permits omission of the version on initial registration. Verify what evidence ties
each displayed text and locale to the acceptance and how earlier versions are evidenced.

Where consent is the basis, review the separate documentation requirement in
[152-FZ Article 9](https://www.consultant.ru/document/cons_doc_LAW_61801/6c94959bc017ac80140621762d2ac59f6006b08c/).
For personal data authorised for dissemination, [Article 10.1](https://www.consultant.ru/document/cons_doc_LAW_61801/591acc70f577873c1ee54765eda110b7a0271eaf/)
addresses separate consent and field selection. Both checked 2026-12-29. Determine the
applicable basis per field before designing new controls. A contribution licence alone
cannot establish consent for every use of personal data. Track [LEG-R1](launch-risks.md#leg-r1).

## Abandoned registrations

**Q63 · A selected 2026-12-31.** Static review at
`d317919` of the verified-first route selected for launch. An email link
expires after 48 hours. Until successful verification there is no account.
The [pending row](../../../apps/api/src/db/schema/people.ts) already holds
the mailbox, handle, display name, preference and acceptance details.
[Local signup](../../../apps/api/src/modules/identity/tokens.ts) includes
a password hash. [Federated signup without a verified claim](../../../apps/api/src/modules/identity/federation.ts)
instead carries a provider identifier and browser binding.

Verification or replacement clears the pending payload, leaving the token
row and email until cleanup unless erased earlier. An abandoned link stops
working at expiry but its full row can remain. The [daily schedule](../../../apps/api/src/modules/jobs/schedules.ts)
deletes rows older than 30 days **past expiry**. That is roughly 32–33
days from issue at normal cadence, longer during worker outages. A later
retry cannot reactivate it. The [privacy draft](../../user/privacy.md)
mentions link cleanup but omits the pending profile and credential details.

- **A · Selected.** Remove the entire abandoned signup row on the next
  hourly cleanup after expiry. Retain only anonymous aggregate statistics
  and records required by law. A missing link may yield a generic error.
- **B · Minimal diagnostic receipt for seven days.** Use the same prompt
  removal of signup details. Keep only a restricted link reference, expiry
  and status to distinguish expired links for support, then purge. Justify
  the purpose and account for continued linkability.
- **C · Daily cleanup after expiry.** Remove the entire row on the next
  daily pass. Reuse the current schedule at the cost of a longer exposure
  window. No option extends link validity or requires a new provider.

Apply the choice to abandoned signup data in the live database. Separate
provider logs, successful registrations, abuse controls, backups and any
legally required records. [152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
requires purpose-limited storage. [Article 21(4)](https://www.consultant.ru/document/Cons_doc_LAW_61801/d3fe43a7c415353b17faab255bc0de92bea127da/)
generally sets a 30-day outer limit for destruction once the purpose is
achieved, subject to exceptions. Establish the applicable trigger and any
independent obligation first. A 30-day threshold plus queue delay cannot
guarantee that deadline. Verify [service classification](#initial-website-review)
before enforcement. See [RET-01](launch-remediation.md#ret-01).

## Account link diagnostics

**Q64 · A selected 2026-12-31.** Q63 stands for
abandoned signups. This question concerns used or replaced signup links
and inactive verification, password reset and email change links for
existing accounts. It leaves account data, required acceptance records,
security history and active link lifetimes unchanged.

At `b69ffed`, [token handling](../../../apps/api/src/modules/identity/tokens.ts)
clears pending details after successful signup or replacement but retains
the address and row. It distinguishes used and expired links while their
digests exist. A purged link is unknown. A [queued mail job](../../../apps/api/src/modules/mail/jobs.ts)
can still require a row for a password change warning or a notice to the
previous mailbox. Removing the row prematurely can silently suppress a
security notification. Isolate the minimum delivery data until sent or
the bounded retry policy ends. Check failure escalation, stale retries
and erasure before shortening retention. Do not retain the credential for
mail delivery. [OWASP recovery guidance](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
supports single-use, time-limited links and notifying users after reset.

- **A · Selected.** At the next hourly cleanup after use, replacement,
  revocation or expiry, remove the link record with no individual diagnostic history.
  Give a clear generic retry message once the row is gone. Keep anonymous
  counts and independently required records.
- **B · 24 hours.** Keep a restricted reference and outcome for one day
  after invalidation to explain recent failures. No mailbox, profile or
  usable link in the diagnostic record.
- **C · Seven days.** Same minimal fields, longer support window and
  greater exposure. Document the purpose and justify the extra time.

A retained reference can still be linkable. Apply the same purpose and
statutory checks as [Q63](#abandoned-registrations). No new provider fee.
Do not log link secrets. Check [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).
Before changing cleanup, [RET-02](launch-remediation.md#ret-02) must test
the [existing used and expired responses](../../../apps/api/test/account-mail.test.ts),
mail delivery and [localized errors](launch-remediation.md#i18n-01).

## Account security history

**Q65 · A selected 2026-12-31.** At `5bb0dbc`,
the [private activity list](../../../apps/api/src/modules/identity/security.ts)
shows event type, time and recognized client family for the member's
last 90 days. Examples include successful and failed logins, credential
changes, factor changes, session revocations and deletion requests.
The [daily cleanup](../../../apps/api/src/modules/jobs/schedules.ts) removes
older rows, with possible queue delay. [Account erasure](../../../apps/api/src/modules/identity/erasure.ts)
removes linked rows earlier. [Account ZIP generation](../../../apps/api/src/modules/identity/exports.ts)
currently filters by account without the list's time cutoff. A delayed
purge can therefore include older events in a new ZIP.

- **A · 90 days, selected.** Preserve the current [member guide](../../user/user-guide.md)
  window. Infrequent visitors have more time to recognize suspicious changes.
- **B · 30 days.** Fewer records of activity, less context for someone
  returning after a month.
- **C · 60 days.** A shorter history than today with more time to review
  than the 30-day choice.

**Implementation interpretation at `4355399`.** The single-use ZIP can
remain available for seven days after generation. Apply the rolling window
at delivery as well as generation so delayed downloads cannot expose events
already outside the window. Erasure deletes linked history and cascades to
[server-held exports](../../../apps/api/src/db/schema/people.ts). Explain
that a member's previously downloaded copies remain under their control.
Keep any mandatory preservation separate with documented access and expiry.

The database also holds a keyed network identifier, omitted from the list
and ZIP. Failed attempts for unknown addresses can have no account ID.
These are separate from the member-facing decision. Determine their
necessity, linkability and expiry independently. Preserve abuse controls
and separately required records. No option extends sessions or link life.
Storage varies with event count, including failures. No new service required.

[NIST SP 800-63B](https://pages.nist.gov/800-63-4/sp800-63b.html)
recommends risk-based retention and transparency where no mandatory period
applies. These windows are product options. Review necessity under
[152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
and any distinct [service classification duties](#initial-website-review).
Check visible history and export boundaries under [RET-03](launch-remediation.md#ret-03).

### Network identifiers

**Q66 · B selected 2026-12-31.** Static review at
`4355399`. The [request layer](../../../apps/api/src/app.ts) derives a
[network value](../../../apps/api/src/http/client-address.ts) from an IPv4
address or configured IPv6 prefix. [Security events](../../../apps/api/src/modules/identity/security.ts)
store a keyed digest when available. Matches can link activity across
accounts while the key and network value remain stable. People can share
a network or change networks. A match cannot establish who acted.
Treat this as pseudonymous. The member sees the client family, time and
event type. No application reader using the digest for an investigation
was found. The [rate limiter](../../../apps/api/src/http/rate-limit.ts)
and registration checks process network data independently.

- **A · No discretionary retention.** Stop storing this optional identifier in security
  history. Preserve Q65 and live abuse controls. No retrospective network
  matching from these events. No new access workflow or provider required.
- **B · Seven days, selected.** Permit restricted, audited comparisons during a recent
  incident. Clear only the identifier after seven days. The rest of the
  event remains available to the member for 90 days.
- **C · Up to 90 days.** Preserve the existing storage window for delayed
  investigations. This makes the most activity linkable. Require a specific
  documented need, restricted access, access logging and earlier erasure.

Each option covers discretionary storage only. Review unlinked sign-in
failures, legacy rows, restored data and provider logs separately. Check
[152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
and any applicable [149-FZ art. 10.1](https://www.consultant.ru/document/cons_doc_LAW_61798/9ab7abe2b9fe407f507610f7e6e14a951d575585/)
obligations. Do not assume a digest satisfies a specific statutory record
requirement. [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html)
supports minimizing identifiers and enforcing disposal periods.

**Q66 evidence gap.** At `60a935f` the [schema](../../../apps/api/src/db/schema/people.ts)
allows clearing the network field independently. Daily event deletion at
90 days is the only age-based cleanup found for that field. The account
API omits it. No dedicated investigation access audit was found. Require
[RET-04](launch-remediation.md#ret-04) before launch. Disclose the seven-day
limit separately from member-visible history and any provider retention.

### Ended sessions

**Q67 · A selected 2026-12-31.** Static review at
`60a935f`. [Session creation](../../../apps/api/src/modules/identity/service.ts)
uses a configured lifetime (default 30 days, five minutes while awaiting
a second factor). The [member list](../../../apps/api/src/modules/identity/sessions.ts)
shows active sessions. [Hourly maintenance](../../../apps/api/src/modules/identity/purge.ts)
retains a row for 30 more days after the earlier of expiry and revocation.
It contains a token digest, account reference, browser and timing metadata.
The [account export](../../../apps/api/src/modules/identity/exports.ts)
includes retained session metadata, excluding the token digest. Erasure
removes the linked rows earlier.

- **A · Selected.** Delete ended session rows on the next hourly pass.
  Keep the separate Q65 security events. Minimize device history at the
  cost of less detail about an ended session's last use.
- **B · Seven days.** Keep a week of session detail for recent support
  cases. This adds a short period of linkability.
- **C · Current 30 days.** Keep the most history for delayed investigation.
  Document why the additional metadata is needed alongside Q65.

All options preserve active login lifetimes, logout and revocation checks,
earlier account erasure and any separately required legal records. No extra
provider fee. [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
calls for server-side invalidation. Retention of ended records is a separate
purpose decision under [152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/).
[RET-05](launch-remediation.md#ret-05) covers cached and exported copies.
Hold independently required records separately with a basis, scope and
expiry. Never keep a session usable for preservation purposes.

## Private moderation evidence

**Q68 · B selected 2026-12-31.** At `b792350`,
[reports, decisions and appeals](../../../apps/api/src/db/schema/moderation.ts)
include private free text such as reporter notes, internal notes and appeal
statements. No scheduled expiry. The [report and decision guards](../../../apps/api/drizzle/0016_moderation_fact_guards.sql)
and [appeal guard](../../../apps/api/drizzle/0019_appeal_fact_guard.sql)
reject updates and deletes. Merely hiding a note leaves its contents stored.
Separate expirable private material from permanent facts before collecting
real evidence. Scope this choice to ordinary private evidence. Public decision
history, model assessments, required audit records, formal preservation and
special child-safety handling have separate rules.

Keep only necessary evidence during review and the applicable appeal window.
The [content policy](../../user/content-policy.md) allows one appeal within
six calendar months. [Appeal filing](../../../apps/api/src/modules/moderation/appeals.ts)
and [notices](../../../apps/api/src/modules/moderation/notices.ts) measure from
decision creation. Where applicable, [EU Digital Services Act arts. 19–20](https://eur-lex.europa.eu/eli/reg/2022/2065/oj/eng/pdf#page=53)
measure the minimum complaint period from notice and cover additional
complainants. Assess scope and the micro or small enterprise exemption
under art. 19. This provision does not prescribe a blanket evidence lifetime.
Check late notification before scheduling expiry.

Start cleanup eligibility only after the last applicable appeal deadline and
all linked reviews, appeals and confirmations are closed. Honour earlier
mandatory removals. Document independent legal holds, review them and
recalculate eligibility on release.

- **A · Daily cleanup.** Remove ordinary private evidence on the next daily
  cleanup once eligible. Minimize exposure of authors and reporters.
- **B · Selected. Up to seven more days for a defined closure check.** Allow time to
  reconcile late or misrouted appeals and notices. This requires a justified
  continuing purpose and access controls. Delete earlier when the check ends.

Under [152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
and [art. 21](https://www.consultant.ru/document/Cons_doc_LAW_61801/d3fe43a7c415353b17faab255bc0de92bea127da/),
review purpose, minimization, shorter deadlines and exceptions for each field.
When no final check is necessary, remove the evidence at eligibility.
The seven days are a ceiling. A processing backlog, repeat job or hold
release cannot automatically restart the clock. [RET-06](launch-remediation.md#ret-06)
must cover removal and recovery. No separate subscription is assumed.

## Routine AI assessments

**Q69 · A selected 2026-12-31.** At `af66398`,
the [assessment schema](../../../apps/api/src/db/schema/assessments.ts)
stores the subject and field, input and content hashes, model and policy,
language, scores, categories, label, timing and optional case reference.
It omits raw submission text but can still link a judgement to a person's
contribution. The [append-only guard](../../../apps/api/drizzle/0022_assessment_triggers.sql)
prevents ordinary deletion. No scheduled expiry was found. The
[classifier cache](../../../apps/api/src/modules/moderation/assess.ts)
can reuse matching results without an age limit for some classifiers.

[Case detail](../../../apps/api/src/modules/moderation/cases.ts) can include
assessments with a null case ID. Check actual relevance and preserve the
minimum evidence needed to explain a decision or appeal under Q68. A missing
case ID cannot establish that a result is disposable. This choice concerns
remaining individual assessments from creation. Keep genuinely anonymous
quality statistics separately, suppressing identifying small groups.

- **A · 30 days, selected.** Allow a month to compare predictions
  with independent reviews and investigate errors while limiting how long
  sensitive labels remain linked to contributions.
- **B · 14 days.** Shorter exposure. Requires frequent review and aggregation
  so early examples remain usable for the post-launch comparison.
- **C · 90 days.** More time for less frequent languages and reviewers.
  More linkable history and a longer period to justify and protect.

[Plan 08](08-ai-moderation.md) schedules Step 47 at least 14 days after
launch. Capture independent samples and accumulate de-identified counts
within the chosen period. Do not retain examples indefinitely for sparse
groups. Insufficient evidence leaves shadow mode in place. No enforcement,
model training or third-party sharing is authorized. Shorter caching may
increase inference work. No new subscription is assumed.

Check purpose and any independent duties under [152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
and [service classification](#initial-website-review) before relying on a
period. These are operating choices, subject to earlier mandatory removal.
[RET-07](launch-remediation.md#ret-07) covers the design and proof required.

**Scope of exceptions.** At 30 days stop ordinary access and cache reuse.
Remove individual details, including linkable hashes and subject references.
Keep anonymous quality counts. Where an assessment is necessary evidence,
isolate the minimum required portion, its reason and release condition.
Case access follows Q45, ordinary closure follows Q68 and legal holds follow
their documented scope. An exception cannot extend general cache use.

## Background job records

**Q70 · A selected 2026-12-31.** At `6b37642` the
[hourly schedule](../../../apps/api/src/modules/jobs/schedules.ts) runs
[cleanup](../../../apps/api/src/modules/jobs/operator.ts) in batches of 500.
It removes completed jobs after seven days and failed jobs after 30 days
from completion, plus scheduling and queue delay. Pending and running work
is excluded. A failed job can be retried while available if the underlying
action is still appropriate. Job deletion also removes the associated
[temporary moderation hold](../../../apps/api/src/db/schema/screening.ts).
Case records and assessment facts have independent lifetimes.

The [runner](../../../apps/api/src/modules/jobs/runner.ts) reduces recognized
database errors to codes but can pass other exception messages to the
[queue](../../../apps/api/src/modules/jobs/queue.ts), which stores up to
2,000 characters. Successful retries can leave an earlier error in the row.
The operator listing includes this field. A length limit cannot ensure
redaction. This is a potential disclosure path found by inspection. No
production messages were accessed.

- **A · Seven days completed, 30 days failed, selected.** Preserve the
  current troubleshooting window for a small team. Keep sanitized outcomes
  and only the references needed for safe recovery. Require a documented
  purpose for any continuing personal data.
- **B · One day completed, seven days failed.** Less operational history.
  Investigate failures promptly or lose the queue record and manual retry.
- **C · Seven days for both.** One weekly window. Retain a week for
  comparison while shortening the exposure of failed jobs.

No separate provider fee. None of these windows permits retaining expired
verification data, private evidence or message content inside a job. Apply
the shortest relevant field limit. Separate obligations and active incident
records require a specific basis. See [152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
and [OWASP logging guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).
The owner requires sanitization before storage, removal of unnecessary
personal information and administrator alerts for unresolved failures.
[RET-08](launch-remediation.md#ret-08) covers all three and expiry.

## Private operational logs

**Q71 · A selected 2026-12-31.** Replace the 30 days in the
[privacy draft](../../user/privacy.md) during policy preparation.
The [operations guide](../../developer/operations.md#data-map-and-retention)
records the new target. Expiry across all production copies remains unverified.
At `893733b` the [request logger](../../../apps/api/src/observability/request.ts)
can associate a signed-in actor with a route pattern, time, status, response
size, duration and request ID. The [error reporter](../../../apps/api/src/observability/errors.ts)
omits raw messages and stacks but can include the same request ID. Together
these records can reveal patterns of use. Minimize identifying fields first.

- **A · 14 days, selected.** Two weekly cycles to investigate intermittent
  problems and compare releases. About 53% less steady-state log volume than
  30 days at a constant daily rate, before compression and rotation overhead.
- **B · Seven days.** Smallest exposure and storage. Problems reported a
  week late may already lack individual request traces.
- **C · 30 days.** Preserve the draft window for late reports and monthly
  comparisons. Document why the longer identifiable history is needed.

Delete automatically by event age across routine copies. Restrict access,
sanitize errors and remove unnecessary user identifiers. Preserve anonymous
aggregate statistics and legally required records. Q65 security events, Q66 protected
identifiers, Q70 job records and independently required evidence retain
their own rules. Isolate legally required evidence with a documented basis,
scope, review and deletion date. Incident tickets cannot extend routine log life.
Resolve operator classification separately before relying on any window.
See [152-FZ art. 5](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
and [OWASP disposal guidance](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html#disposal-of-logs).
No fixed savings assumed. Measure disk use and provider limits under
[RET-09](launch-remediation.md#ret-09) before pricing extra capacity.

## Transactional email records

**Q72 · A selected 2026-12-31.** At `e236aa7` the
[production SMTP sender](../../../apps/api/src/modules/mail/sender.ts)
passes the address, message ID, subject and body to the relay. It reports
a generic failure and creates no local sent folder. The development log
transport prints message content. Keep it away from real email and links.
Application cleanup cannot erase provider copies or the recipient's inbox.

Apply a 14-day maximum from first submission for routine identifiable delivery records
such as recipient, timestamp, message ID and delivery result. Prefer shorter
retention when available. Exclude message bodies and tokens from diagnostics,
disable open and click tracking and avoid optional sent archives. Limit
queued content to necessary delivery attempts. Check returned mail for
quoted links. Apply stricter Q63 and Q64 deadlines to abandoned registration
data and link records. No option extends those deadlines.

- **A · Up to 14 days, selected.** Match Q71 for investigations of missing
  mail. Require evidence before choosing a relay. Some services may be excluded.
- **B · Up to seven days.** Less exposure, shorter investigation window
  and potentially fewer eligible providers.
- **C · Up to 30 days.** More time for late delivery complaints and a wider
  choice of providers, with greater exposure of recipient addresses.

Handle necessary suppression for invalid addresses or complaints separately.
Require a specific purpose, access limits and deletion rules for such records
and mandatory legal copies. Separate the project correspondence mailbox.
The [provider comparison](launch-infrastructure.md#transactional-mail) has
yet to prove compliance. Check [RET-10](launch-remediation.md#ret-10)
before selection. Refer any exception to the owner.

## Ordinary correspondence

**Q73 · A selected 2026-12-31.** The
[six contact aliases](launch-infrastructure.md#project-contacts) share a
private mailbox. Q72 covers the automated sender. A conversation with
support can include addresses, personal descriptions, screenshots and
quoted replies outside the application. Neither account deletion nor job
cleanup clears this mailbox. No production mailbox has been provisioned.

Apply the 14-day maximum to routine help requests once the question is
answered and all promised follow-up is complete. Record the date the
purpose ended. Delaying a closure label cannot reset the clock. Stop
ordinary use at that point and remove unnecessary copies sooner. Automate
cleanup wherever possible, including sent mail, attachments and trash.
Preserve active enquiries, necessary case evidence and legally required records.

- **A · Within 14 days, selected.** Allows two weekly cleanup checks by
  the owner. Limits the time resolved threads remain in a shared inbox.
- **B · At resolution.** Least exposure. Requires accurate immediate
  sorting of replies, attachments and any separately required evidence.
- **C · Within 30 days.** More time for manual cleanup, more exposure
  and less margin for missed deletions where the statutory limit applies.

Classify by substance, even if sent to the wrong alias. Separate formal
privacy requests, official and legal notices, security incidents, safety
reports, moderation cases and appeals. Preserve only necessary evidence
under its own basis, access controls and review deadline. Follow Q68 for
ordinary private moderation evidence. Keep active correspondence under
review and follow any shorter deadlines. No blanket retention for disputes.

[152-FZ art. 5(7)](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
ties identifiable storage to purpose. Under [art. 21(4)](https://www.consultant.ru/document/Cons_doc_LAW_61801/d3fe43a7c415353b17faab255bc0de92bea127da/),
when the purpose is met, stop processing and generally ensure destruction
within 30 days, subject to statutory exceptions. This also covers a processor
acting on the operator's instructions. Confirm applicability by record class.

[Timeweb Mail](https://timeweb.com/ru/docs/pochta/web-interface-timeweb-mail/rabota-s-pismami/)
moves deleted messages to Trash. Its guide does not establish final purge
or backup expiry. [RET-11](launch-remediation.md#ret-11) must verify both.
No separate paid ticket system assumed at launch.

## Database backup retention

**Q74 · A selected 2026-12-31.** At `c4542ef` the
[nightly job](../../../deploy/recovery/job.mjs) verifies a restore before
[pruning](../../../deploy/recovery/archive.mjs) encrypted full dumps to the
latest per UTC date over 30 dates and latest per month over 12 calendar
months, including the current periods. The [privacy draft](../../user/privacy.md)
allows up to 12 months. Local preflight dumps have a separate 30-day rule.
Older snapshots may include credentials, private evidence and records since
deleted. A [recovery rehearsal](game-day.md) exercised account erasure replay.
It did not demonstrate every newly selected expiry rule on recovered data.

- **A · Up to 30 days, selected.** Keep daily full copies, end monthly
  full retention. Allows a month to discover corruption. A problem found
  later could lack a clean snapshot. Keep the live contribution history.
- **B · Up to 14 days.** Shortest exposure and lowest storage of these
  options. Less time to identify and repair a slow data integrity problem.
  Shorten preflight retention too and verify physical recovery dependencies.
- **C · Current 30 daily and 12 monthly.** Maximum historical recovery
  coverage. Requires a defensible basis and a verified way to remove
  expired personal data from older generations before launch.

Neither a retention preference nor encryption resolves erasure deadlines.
Under [152-FZ art. 5(7)](https://www.consultant.ru/document/Cons_doc_LAW_61801/96fbc469f91f57235cc842a85e0516a99f23dc85/)
assess continuing need. [Art. 21(4) and (6)](https://www.consultant.ru/document/Cons_doc_LAW_61801/d3fe43a7c415353b17faab255bc0de92bea127da/)
generally requires destruction within 30 days of achieving the purpose,
subject to exceptions. Where timely destruction is impossible, part 6
requires blocking and destruction within six months unless federal law
provides otherwise. This is conditional. No automatic backup exception
has been established. Map shorter deadlines, deletion triggers, technical
feasibility and legal obligations for each class before approving storage.

Preserve point-in-time recovery for at least 14 days under Q78, independent
encrypted storage, five-minute loss and four-hour recovery targets, erasure
replay, weekly drills and owner-only cutover under every option.
[PostgreSQL 17](https://www.postgresql.org/docs/17/continuous-archiving.html)
requires physical backups and continuous transaction logs for point-in-time
recovery. Verify the actual age of the oldest required base backup and logs.
See [cost assumptions](launch-infrastructure.md#backup-retention-comparison)
and [RET-12](launch-remediation.md#ret-12). Replace the 12-month privacy
draft and remove monthly full copies from the launch configuration.
The [verifier](../../../deploy/recovery/verify.mjs) currently replays account
erasures and rebuilds projections. The [journal command](../../../apps/api/scripts/erasure-journal.ts)
checks restored account IDs against current receipts. Neither proves
that other expired data or previously invalidated links are absent.
Require a separate check before reopening, including recovery from a
snapshot taken before a later deleted account finished registration.

## Proof of destruction

**Review 2026-12-31.** [Roskomnadzor Order 179, paragraphs 1–8](https://www.consultant.ru/document/cons_doc_LAW_432556/3657b3fd3f89dca114998f234f7386732da06548/)
requires a destruction act and an event log extract for covered automated
or mixed processing. A manual-only process uses an act. Retain the required
proof for three years from destruction. Recheck the [order's term](https://www.consultant.ru/document/cons_doc_LAW_432556/)
before 1 March 2029. Separate this statutory evidence from recovery markers,
routine logs and the original deleted records. It gives no general reason
to extend full backups or preserve deleted content.

Verify scope per workflow, including scheduled cleanup and processors.
Document required subject reference, operator and processor details, staff,
systems, categories, method, reason, date and signatures. Confirm a valid
signing method and whether batched acts and minimal references suffice.
Reconcile backup expiry before attesting destruction. Keep identifying
details private. Current erasure receipts alone do not prove compliance.
See [RET-13](launch-remediation.md#ret-13).

## Dispute evidence

**Q75 · A selected 2026-12-31.** A specific written
claim may arrive just before routine deletion, before any binding order.
Separate compulsory preservation, destruction proof, active case handling
and ordinary appeal periods from this decision. An allegation alone
cannot establish authority to retain data. Check [152-FZ art. 6(1)](https://www.consultant.ru/document/Cons_doc_LAW_61801/315f051396c88f1e4f827ba3f2ae313d999a1873/)
for a specific basis, including necessity and respect for individual rights
under point 7 where relevant. Check category restrictions, other applicable
law and [art. 21](https://www.consultant.ru/document/Cons_doc_LAW_61801/d3fe43a7c415353b17faab255bc0de92bea127da/)
deadlines independently. Internal approval alone cannot extend a legal limit.

- **A · Owner-only exception, selected.** For a concrete dispute, require
  documented lawful grounds, necessity and a minimal list of records. Restrict
  access, log every action, set an end date and review at least every 30 days.
  Release sooner when the need ends. No automatic renewal. Adds review work
  but can preserve evidence needed to establish or defend a claim.
- **B · Mandatory exceptions only.** Stay with routine deletion once ordinary
  handling ends unless retention is required. Less discretion and exposure.
  Relevant evidence may be unavailable if a later dispute escalates.

Only the owner can approve a fresh term after reviewing the continued
need, narrowed scope and legal basis. End the exception by day 30 without
that decision, including during owner absence. Reapply the original
deadline and any independent requirements. Audit every request, read,
denial, approval, review, expiry and disposal with restricted references.

Neither option grants disclosure authority, preserves working credentials,
extends entire backups, delays ordinary self-service erasure or changes
Q43 emergency authority. No exceptions for hypothetical future claims.
Use existing restricted case handling where sufficient. No new paid service
assumed. Test the decision under [RET-13](launch-remediation.md#ret-13).

## Materials and outcome

The [terms](../../user/terms.md), [privacy notice](../../user/privacy.md) and
[contact page](../../user/contact.md) contain placeholders. Before review, attach
proposed replacements, the contribution licence, provider and transfer map, synthetic
screens and a list of unresolved questions with one proposed answer each. Flag
differences between the drafts and tested behaviour. Include provider retention
and the deletion path through search, caches, exports and backup restoration.

Maintain a prioritised list of required changes, acceptable alternatives, open
jurisdictions and any specialist referrals. For each item record the reviewed revision,
date, owner, required correction, test and disposition. Obtain the owner's approval
of versioned final texts after addressing the findings. Revisit donations separately
before introducing them.
