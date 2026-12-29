# Ideaproxima · Brief for professional review

Working draft · 2026-12-29 · [Q20](launch-owner-decisions.md). Internal preparation
for [LEG-01](launch-remediation.md#leg-01). No review has taken place. The owner
will provide private facts directly to the reviewer. Keep personal documents,
credentials and privileged correspondence outside the repository.

## Proposed service

An individual operating from Russia plans a personally funded worldwide public archive
at `ideaproxima.org`. No payments at launch. Readers need no account. Contributors
must meet the age requirement of 16 and verify email before account creation. The
primary server and database are planned for Russia. Providers remain undecided.
The archive preserves contributions and revision history. Private models assess
content in shadow mode. People make moderation decisions.

## Issues for the first consultation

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

## Public operator information

**Q22 · Owner instruction · 2026-12-29.** Minimise personal disclosures. Prepare
dedicated project contacts and use a separate correspondence address wherever lawful.
For each proposed field, document the legal basis, required precision, audience and
whether it must appear publicly or only in a private filing. Ask the reviewer to assess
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

Request a prioritised list of required changes, acceptable alternatives, open
jurisdictions and any specialist referrals. For each item record the reviewed revision,
date, owner, required correction, test and disposition. Obtain the owner's approval
of versioned final texts after addressing the findings. Revisit donations separately
before introducing them.
