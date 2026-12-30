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
   account deletion. The contribution licence and removal process remain open.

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

**Q55 · Options researched 2026-12-30 · Decision 8 open.** Contributors retain
their rights in each original public text. Under [Civil Code art. 1259(5)](https://www.consultant.ru/document/cons_doc_LAW_64629/be05678dc42ddc67aae5be9ba9beebd367fb9a3f/)
copyright does not cover the underlying ideas or facts. Scope the offer to
rights the contributor controls. Exclude private material, third-party excerpts
and personal data permissions. Warn before submission about public disclosure
of confidential or patent-sensitive information. No patent grant follows.

- **A · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/legalcode.en), recommended.**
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
publication. Keep the original licence version per revision. Plan a separate
platform grant covering preservation, indexing, display and moderation.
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
operator's location and planned primary infrastructure. Leave court jurisdiction
and dispute procedures for separate review. The following text is for review only.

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

## Policy languages

**Q49 · 2026-12-30.** English is authoritative for interface and system copy
and transactional mail. Q50 covers publication languages for the policies.
Confirm the legal effect of each version and the treatment of discrepancies
separately. Governing law alone does not settle that drafting choice.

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
