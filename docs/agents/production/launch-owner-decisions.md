# Step 41A · Owner decision register

Opened 2026-12-29 on local `main` at `5a236d1dd0db71e05479f5d77c76420e69b0497c`.
Step 41 is **In progress**. The [launch report](launch-readiness.md) remains **Not ready**.
Its evidence is for `d35a742` on 2026-12-27. The [game day](game-day.md) measured
`d2fbc17` on 2026-12-26. Only review documents changed between the report candidate and
the interview's starting revision. No fresh launch review or risk acceptance is implied.

## Interview position

Last answered · Q82. No purchase, publication, DNS change or deployment has been approved.
Ask one question at a time. Record each response with its date, rationale, dependencies and
required proof. Skip matters already answered voluntarily. A request for clarification leaves
the decision open.

**Q01 · Confirmed 2026-12-29 · Decision 12**

The owner chose G, the lowest realistically sustainable configuration, with a hard ceiling
of **USD 50 per month** for all initial production infrastructure. Q79 adds a conditional
USD 60 exception. Check individual bills including tax, usage, renewal months and payment
fees. Keep setup costs separate. Identify any shortfall against mandatory gates.
See the [initial budget analysis](launch-infrastructure.md). Cost minimisation is delegated.

**Q02 · Confirmed 2026-12-29 · Decisions 8, 12 and 16**

Worldwide audience from launch, no preferred country. Plan for administration from Russia.
An Armenian-issued payment method is available. Verify actual customer eligibility and
recurring payment support separately. No citizenship, foreign establishment or governing
law inferred. The owner delegated the hosting geography comparison because of potential
international access failures. See Q03 for the owner's choice.

**Q03 · Confirmed 2026-12-29 · Decisions 8, 12 and 16**

The owner plans to operate personally as an individual. Check individual eligibility and
pricing for every supplier. Commercial intent, the public identity wording, contacts,
applicable law and legal review remain open. No personal details are needed in this register.

The owner also endorsed a [Russian primary server and database](launch-infrastructure.md#hosting-geography),
worldwide public access and independent international monitoring. This gives a common
collection location while requiring evidence of access from abroad. Verify costs, recovery,
regional access and delivery of alerts to people. The number of hosts remains open.

**Q04 · Confirmed 2026-12-29 · Decision 12**

The development PC is available occasionally. The owner does not want continuous operation.
Use it for [private testing and synthetic rehearsals](launch-infrastructure.md#development-pc).
Every production service must continue when the PC is off. Assume no recurring production
savings from local inference. No permission to copy production data to the PC is implied.

**Q05 · Confirmed 2026-12-29 · Decisions 12 and 16**

The owner has no domain and requested a comparison of `ideaproxima.org` and
`ideaproxima.com`. [Domain research](launch-infrastructure.md#domain-choice) favours
`ideaproxima.org` alone for the public archive. Both names appeared unregistered at
the lookup. See Q06 for the selection.

**Q06 · Confirmed 2026-12-29 · Decisions 12 and 16**

Plan for `ideaproxima.org` only, through Timeweb. The name fits the archive and avoids
a second annual renewal. Check eligibility, availability, price and payment before a
separately authorized purchase. Verify control before using this address for production
links or public mail. DNS, hosting, email and monitoring suppliers remain undecided.

**Q07 · Confirmed 2026-12-29 · Decision 12**

Russian bank cards and SBP are available for domestic payments including Timeweb.
An Armenian card is available for eligible international services. Verify supplier
eligibility, actual charges, currency conversion and renewal support before relying
on a payment route. No payment has been attempted.

**Q08 · Confirmed 2026-12-29 · Decision 12**

The owner set a separate **USD 50 total ceiling for one-time infrastructure setup**.
Minimize actual expenditure. Use the development PC for suitable synthetic work and
price temporary external resources only where needed. Keep recurring charges under Q01.
Track legal advice and professional translations separately. Neither has a budget approval.

**Q09 · Confirmed 2026-12-29 · Decision 12**

Actual demand is unknown. Plan for 500–1,000 distinct monthly users in the first three
months, including anonymous readers and contributors. Support growth to 10,000 monthly
users without architectural redesign. [Demand estimates](launch-infrastructure.md#audience-and-demand)
guide cost comparisons. Keep the existing growth fixture and performance gates.

**Q10 · Confirmed 2026-12-29 · Decision 12**

Publicity is unpredictable. Plan for 100 simultaneous readers at launch within the
USD 50 monthly limit. Stress test above 100 to identify overload and recovery behaviour.
The [proposed reader test](launch-infrastructure.md#publicity-spikes) supplements the
existing growth and concurrent voting tests. Capacity remains unproven.

**Q11 · Confirmed 2026-12-29 · Decisions 7 and 15**

Open registration from launch. Anyone meeting the published requirements may create an
account and contribute without an invitation or manual approval. Preserve age 16, terms
acceptance, abuse controls and moderation. Q12 and Q13 specify the verification rules.

**Q12 · Confirmed 2026-12-29 · Decision 7**

The owner requires verified email before any contribution. Unverified users are read-only
in the archive, including votes, ratings and discussions. Apply to new and existing accounts.
[REG-01](launch-remediation.md#reg-01) tracks enforcement. Preserve verification, recovery and
account rights.

**Q13 · Confirmed 2026-12-29 · Decision 7**

Create the account only after email verification. Anyone can browse and read public
content without an account. For launch this supersedes the immediate sign-in choice
of 2026-11-26. Resolve SEC-2 by fixing the disclosure before launch. No risk accepted.
See [REG-02](launch-remediation.md#reg-02) for production configuration and evidence.
Keep existing verified provider claims and the mailbox fallback subject to provider checks.

**Q14 · Confirmed 2026-12-29 · Decisions 12 and 17**

Plan for up to 50 written contributions per day for the first three months. Stress test at
250 per day. Adjust estimates after launch using observed activity. These are sizing targets,
not posting quotas. Count votes separately. See the [workload definition](launch-infrastructure.md#written-contributions)
and [GD-06 verification task](launch-remediation.md#cap-01).

**Q15 · Confirmed 2026-12-29 · Decision 12**

Use **99.5% monthly availability for public reads** at launch and **99.9%** longer term.
This sets an internal service objective for the initial budget. Keep the existing maximum
five minutes of data loss and four hours to recover. Verify [monitoring](launch-remediation.md#obs-01),
automatic recovery and failover. GD-05 stays open. No outage or risk has been accepted.

**Q16 · Confirmed 2026-12-29 · Decision 12**

Allow up to **five minutes of planned downtime per routine release** initially. Give
advance notice and deploy during low-traffic periods. This allows a simple initial
rollout if [release and rollback tests](launch-remediation.md#rel-01) meet the limit.
Aim for zero-downtime deployments as usage grows. Keep the monthly objective in Q15.

**Q17 · Confirmed 2026-12-29 · Decisions 12 and 16**

The owner has two VPSs, each with two CPU cores, 4 GB RAM and 40 GB NVMe, running
other early-stage projects. Some capacity is usually idle. The owner also uses several
Gmail and Mail.ru accounts for SMTP. [Reuse assessment](launch-infrastructure.md#existing-services)
is provisional. No host access, workload relocation, mail use or cost saving assumed.

**Q18 · Confirmed 2026-12-29 · Decision 12**

Both VPSs are with Beget in Russia, one in Saint Petersburg and one in Moscow. They can
provide [domestic comparisons](launch-infrastructure.md#monitoring-locations) if capacity
permits. They share a provider and cannot establish international reachability. Retain
independent foreign monitoring under Q03. The production host remains open.

**Q19 · Confirmed 2026-12-29 · Decisions 8 and 12**

The owner will fund launch personally. Voluntary donations may support a higher
monthly budget later. Plan without revenue or payment processing at launch. Keep
the [current ceilings](launch-infrastructure.md#initial-budget-analysis--2026-12-29)
until the owner approves a revised amount. Review the proposed donation arrangement
before enabling it. This funding choice settles neither legal status nor reuse rights
for contributions.

**Q20 · Confirmed 2026-12-29 · Decisions 8 and 16 · Review method superseded by Q52**

Codex will research and prepare drafts, map the actual service, document remaining
risks and assemble a [focused review](launch-legal-review.md). Q20 initially
required pre-launch professional review. Q52 makes independent human review
optional after launch. Final approval remains with the owner.

**Q21 · Confirmed 2026-12-29 · Decision 8**

Propose Russian law for the terms, preserving applicable mandatory protections in
other countries. This reflects the location of the individual operator and planned
primary infrastructure. [Draft wording](launch-legal-review.md#governing-law-research)
requires Codex review and final owner approval before launch. Q62 settles the
dispute procedure without an exclusive venue or waiver of rights.

**Q22 · Confirmed 2026-12-29 · Decisions 8 and 16**

Publish only the legally required minimum about the individual operator. Use dedicated
project contacts and a separate correspondence address wherever permitted to protect
residential privacy. The [disclosure review](launch-legal-review.md#public-operator-information)
must confirm the exact disclosures and acceptable address. Retain placeholders until
the owner approves the public wording. No personal details were requested or supplied.

**Q23 · Confirmed 2026-12-29 · Decisions 12 and 16**

Use one private project mailbox with [six aliases](launch-infrastructure.md#project-contacts)
at `ideaproxima.org`. The owner monitors all six initially. Require multifactor authentication
and separate credentials for automated messages. One inbox simplifies daily checks
and limits fees. Provider, absence cover, sender and [delivery evidence](launch-remediation.md#mail-01)
remain open. No account has been provisioned and no second person has access.

**Q24 · Confirmed 2026-12-30 · Decision 16**

Before launch the owner will identify a trusted backup for urgent correspondence during
absences. Limit the role to emergency responsibilities with no permanent access to the
mailbox, database or server administration credentials. Q43 defines the scope.
The person remains unconfirmed. No temporary access has been granted. This appointment would cover
correspondence only. Verify [absence handling](launch-remediation.md#mail-01) and
close [MAIL-R1](launch-risks.md#mail-r1) before relying on it.

**Q25 · Confirmed 2026-12-30 · Decision 12**

The owner is the primary technical administrator. Codex will help prepare and test
[routine maintenance and recovery automation](launch-infrastructure.md#technical-administration)
to reduce manual work. The owner retains production authority, including recovery
cutover. No live changes authorized. Technical backup, on-call hours, alert channels
and escalation remain open. The Q24 correspondence role has no technical authority.

**Q26 · Confirmed 2026-12-30 · Decision 12**

The owner will identify a technically capable backup administrator before launch.
Require restricted, temporary emergency access and comprehensive audit logging.
This allows incident response during an absence while preserving **owner-only approval
of production database cutover**. The person, permitted actions and access mechanism
still need confirmation and [a rehearsal](launch-remediation.md#ops-01). No access
granted. Keep [OPS-R1](launch-risks.md#ops-r1) open.

**Q27 · Confirmed 2026-12-30 · Decision 12 · Overnight rotation superseded by Q32**

The owner responds during waking hours. Plan for automated recovery and technical
backup coverage overnight. The backup has yet to be appointed. No fixed shifts or
response times have been promised. Keep Q26 owner-only database cutover approval and
the four-hour recovery objective. [Overnight escalation](launch-infrastructure.md#overnight-coverage)
and [human receipt](launch-remediation.md#obs-02) need proof. [OPS-R1](launch-risks.md#ops-r1)
remains open.

**Q28 · Confirmed 2026-12-30 · Decision 12 · Q32 retains the call limit and changes routing**

Automate recovery where safe and keep routine overnight incidents with the technical
backup. The backup may wake the owner by phone only when explicit owner approval is
necessary to meet the four-hour recovery target. Production database cutover still
requires that approval. Test both outcomes in [OBS-02](launch-remediation.md#obs-02).
The call policy leaves [OPS-R1](launch-risks.md#ops-r1) open pending evidence.

**Q29 · Confirmed 2026-12-30 · Decision 12**

Use dedicated mobile push for urgent alerts to the person on duty, with email as
backup. Investigate [self-hosted ntfy](launch-infrastructure.md#alert-delivery-options)
on one existing Beget VPS to limit costs. Require measured delivery on Russian
networks before relying on it. The software, host and fallback implementation remain
provisional. Q28 still governs overnight calls. No VPS access or test messages authorized.

**Q30 · Confirmed 2026-12-30 · Decision 12**

The owner uses an iPhone 13 Pro Max and permits Telegram as an alternative. The owner
delegated the comparison and choice. [Prefer self-hosted ntfy](launch-infrastructure.md#iphone-alert-channel)
for the first trial with independent email backup. Telegram remains a candidate if
measured delivery favours it. Neither route is verified. No bot, message or deployment
authorized. The future backup administrator's device remains unknown.

**Q31 · Confirmed 2026-12-30 · Decision 12 · Timing superseded by Q32**

Start safe automated recovery immediately and notify the administrator on duty in
parallel. Require human acknowledgement of critical technical alerts within **15
minutes of first dispatch**. Escalate at 15 minutes without acknowledgement. This
preserves time for investigation within the four-hour recovery objective. Keep the
[Q28 overnight exception](launch-infrastructure.md#overnight-coverage) unchanged.
Test the [acknowledgement deadline](launch-remediation.md#obs-03) before launch.

**Q32 · Confirmed 2026-12-30 · Decision 12**

The owner receives critical technical alerts first **24/7**. Contact the technical
backup only after **30 minutes from first dispatch without owner acknowledgement**.
This replaces the Q27 night rotation and Q31's 15-minute deadline. Use immediate
[tested automation](launch-infrastructure.md#automation-and-human-response) to reduce
manual work. Database cutover always requires explicit owner approval. Retain the
Q28 limit on overnight phone calls. AI remains advisory if introduced. The backup
appointment, [escalation drill](launch-remediation.md#obs-03) and recovery proof remain open.

**Q33 · Confirmed 2026-12-30 · Decisions 10 and 17**

The owner will personally review incoming user reports at launch, using automatic
queue ordering and available AI assessments as supporting evidence. This keeps
initial staffing small. Preserve named human decisions and shadow mode in every
language. The owner must recuse from cases involving their own content or reports.
[MOD-01](launch-remediation.md#mod-01) covers staffing and verification. Independent
appeal review and absence coverage remain separate decisions. No role granted.

**Q34 · Confirmed 2026-12-30 · Decision 10**

The owner will identify one trusted independent moderator before launch to review
appeals against the owner's decisions and cases involving the owner's own content.
Plan additional coverage when both are ineligible. [MOD-01](launch-remediation.md#mod-01)
proposes an independent reserve for these cases. No appointment, access grant,
availability commitment or compensation is assumed. The owner must confirm the
people and their authority. [MOD-R1](launch-risks.md#mod-r1) remains open.

**Q35 · Confirmed 2026-12-30 · Decision 10**

During an owner absence, the independent moderator temporarily handles initial
review wherever eligible. This keeps the queue moving without a permanent second
shift. Appeals against that moderator's decisions go to a different eligible
reviewer. Arrange reserve coverage if the owner is still absent, conflicted or
cannot review in time. [MOD-01](launch-remediation.md#mod-01) requires a handover
drill before relying on this arrangement. Appointments remain open.

**Q36 · Confirmed 2026-12-30 · Decisions 10 and 17**

Notify the owner immediately, 24/7, for critical moderation cases. Escalate to
the independent moderator after **30 minutes from dispatch without acknowledgement**.
During owner absence notify the independent moderator first. Exclude conflicted
moderators at every stage. This leaves time to act before the four-hour decision
target. [MOD-02](launch-remediation.md#mod-02) proposes an eligible reserve when
the normal route is unavailable. Actual coverage and delivery remain unverified.

**Q37 · Confirmed 2026-12-30 · Decisions 2, 10 and 17**

The owner can review originals directly in **Russian and English**. Investigate
[private translation](launch-infrastructure.md#private-moderation-translation)
for the other ten interface languages within the existing budget. Reviewer
coverage for other languages and during absences remains unknown. This does
not approve a tool, processing private records on the development PC, releasing
a locale or changing shadow mode. See the [pilot brief](launch-remediation.md#mod-03).

**Q38 · Confirmed 2026-12-30 · Decisions 4, 10 and 17**

Allow on-device translation for triage and straightforward low-risk cases.
For ambiguous or high-impact decisions and every appeal, a proficient human
must read the original. Preserve independent appeal review, immediate protection
where required and shadow mode. Verify [MOD-03](launch-remediation.md#mod-03).

The owner also requests that contributions awaiting such review be hidden from
other readers. Show the author **On moderation** with a link explaining why the
item was referred and inviting volunteers to help shorten review queues. No one
may review their own contribution. This would change the [approved policy](../../user/content-policy.md)
that doubtful cases remain visible. Q39 resolves the trigger.
[MOD-04](launch-remediation.md#mod-04)
records the proposed change. No automatic hiding or policy amendment is in effect.

**Q39 · Confirmed 2026-12-30 · Decisions 4, 5, 6, 10 and 17**

Whenever an eligible human moderator determines that additional proficient
review is necessary, temporarily remove the contribution from public view.
Keep the author informed under Q38. This applies even without a separate
finding of serious risk. Record who referred it and why. A language tag, report,
appeal filing or model score alone cannot trigger this restriction. This is a
new requirement for [MOD-04](launch-remediation.md#mod-04). The current public
policy and implementation still require reconciliation before launch.

The owner also requested evaluation of AI or keyword screening before publication
with a human making the decision. [MOD-05](launch-remediation.md#mod-05) records
the evidence and limitations. No approval to activate automated actions or
change the Step 47 gate. There can be public exposure before a human intervenes.

**Q40 · Confirmed 2026-12-30 · Decisions 4 and 10**

Limit the Q39 restriction to **48 elapsed hours** from first restriction for
that review. Keep the **four-hour critical response target** on its original
clock. This caps the wait for scarce language coverage even for low-priority
cases. Handover and duplicate reports must not restart either clock.
[MOD-04](launch-remediation.md#mod-04) covers deadline tests. Q41 sets expiry.

**Q41 · Confirmed 2026-12-30 · Decisions 4 and 10**

At 48 hours automatically end the temporary restriction and restore visibility
to the extent permitted by independent policy and safety restrictions. Keep
the case open, notify the author of the actual outcome and escalate the overdue
review. This prevents indefinite suppression due to a language coverage gap.
Expiry leaves any appeal unresolved and the requirement for proficient review
intact. Verify retries, overlapping restrictions and worker outages in
[MOD-04](launch-remediation.md#mod-04). The implementation remains outstanding.

**Q42 · Confirmed 2026-12-30 · Decision 10**

Keep the [moderator handbook](../../developer/operations.md#moderator-handbook)
targets of **48 hours for standard cases** and **seven days for low-priority
cases**, alongside the four-hour critical target confirmed in Q40. This keeps
the initial workload manageable for an owner-led team. Measure from opening
to decision and track open cases separately in [MOD-01](launch-remediation.md#mod-01).
Earlier safety actions and applicable legal deadlines take precedence. The
48-hour limit on temporary restrictions runs from referral under Q40–41.

**Q43 · Confirmed 2026-12-30 · Decisions 8 and 16**

When the owner is unreachable, the Q24 backup may acknowledge urgent notices,
request temporary protection from an authorized moderator and escalate to a
designated legal professional under reviewed, owner-approved procedures. Log
every action. The backup has no independent authority to disclose personal
data, authorize permanent deletion, admit liability or make binding commitments.
This permits urgent routing while retaining owner control over consequential
decisions. Verify the [scope and templates](launch-legal-review.md#emergency-correspondence)
and complete [MAIL-01](launch-remediation.md#mail-01) before relying on this role.
Appointment, access and procedure verification remain outstanding.

**Q44 · Confirmed 2026-12-30 · Decisions 8 and 16**

Only the project owner may approve a manual account erasure. Verify identity,
confirm the exact account and scope explicitly and log all actions. The
correspondence backup, technical administrator and moderators cannot substitute
for the owner. This limits irreversible errors. Keep the 14-day self-service
process unchanged. A verified replay during recovery reapplies an existing
erasure. [ERASE-01](launch-remediation.md#erase-01) must prove separation
of these paths. Approval of this policy grants no right to erase any account.

**Q45 · Confirmed 2026-12-30 · Decisions 8 and 10**

Use role-based, case-specific access and log every access. Protect reporter
identities and limit volunteer exposure to evidence necessary for the assignment.
Keep decision conflicts and appeal independence in force for every role.

| Reviewer    | Case scope                                              | Evidence and identity limits                                                                           |
| ----------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| Owner       | Assigned and unassigned cases                           | Reports and reporter identities. Appeal evidence only when eligible.                                   |
| Independent | Assigned cases and unassigned queue during active cover | Relevant reports, reporter identity only when necessary and appeal evidence only for assigned appeals. |
| Volunteer   | Assigned cases only                                     | Minimum redacted evidence, never reporter identities. Appeal evidence requires specific authorization. |

The current moderator role is broader. Require [MOD-06](launch-remediation.md#mod-06)
before granting access. No appointment, access grant or implementation is implied.

**Q46 · Confirmed 2026-12-30 · Decisions 8, 10 and 16**

The owner is primary. When unreachable, the specially trained independent
moderator coordinates urgent child-safety reporting under reviewed,
owner-approved procedures. Restrict access to authorized handlers and log all access
and actions. This provides continuity during an absence without exposing
sensitive evidence to general volunteers. Preserve Q36 conflict exclusions,
Q43 correspondence limits and Q44 owner-only manual erasure approval.
Appointment, training, reporting channels, procedure approval and a successful
[synthetic drill](launch-remediation.md#mod-07) remain outstanding.

**Q47 · Confirmed 2026-12-30 · Decisions 2 and 3**

Offer all twelve [interface languages](../../../packages/i18n/src/locales.ts)
at launch for worldwide access. Keep each unreviewed locale in beta until a
native reviewer approves its catalogue. This includes the English source.
No locale was promoted. [I18N-01](launch-remediation.md#i18n-01) records
the current catalogue check and sign-off requirements. Q48 resolves which
catalogues need approval before launch.

**Q48 · Confirmed 2026-12-30 · Decisions 2 and 3**

No full catalogue requires native approval before public launch. Prioritize
English and Russian, recruit native reviewers progressively and verify critical
workflows independently before launch across all twelve languages. This avoids
making launch depend on recruiting twelve reviewers. Keep unapproved catalogues
in beta. [I18N-01](launch-remediation.md#i18n-01) separates workflow evidence
from native sign-off. Policy approval, fallback and translation risk remain open.

**Q49 · Confirmed 2026-12-30 · Decision 2**

Keep English as the authoritative source and fallback for interface text,
system messages and transactional emails. This preserves the existing shared
catalogue and a consistent reference for reviewers. Use available translations
in the selected language. Verify [fallback behaviour](launch-remediation.md#i18n-01)
on missing messages. This decision does not select a controlling legal language,
approve English-only policies or change the language of contributions.

**Q50 · Confirmed 2026-12-30 · Decisions 2 and 8**

Prepare full terms, privacy notice, content policy and contact page in all
twelve launch languages. Apply Q51 and Q52 to review and release timing.
Prepare reviewed translations progressively. Where necessary use clearly
labelled English fallback only where legally permissible. Track the
[48 document versions](launch-legal-review.md#policy-languages) separately
from interface beta status. Q51 requires completion before public launch.
No fallback has yet been cleared for a particular audience,
and no professional fees or controlling legal language have been approved.

**Q51 · Confirmed 2026-12-30 · Decisions 2 and 8**

Require complete approval of **all 48 current policy versions before public
launch**. Review may proceed in batches. The [Step 41 checklist](14-launch-readiness.md#7-languages)
requires [I18N-02](launch-remediation.md#i18n-02) and evidence for each version
in the [approval tracker](launch-legal-review.md#policy-approval-tracker).
Even a permitted English fallback cannot replace a missing approval. This
ensures the public opening covers every launch language. The separate Q48
decision still permits beta interface catalogues. No fees or launch approved.

**Q52 · Confirmed 2026-12-30 · Decisions 2, 8 and 16**

Codex will perform pre-launch legal research, document review, translation
checks and website analysis. The owner requests GPT-6.3 Astra at max reasoning
effort for this work. Independent human legal and translation review is optional
after launch. This supersedes Q20's external review requirement, including
references in Q21, Q43, Q46 and Q50. No external fee is committed. Record
Codex findings as AI analysis, never as a licensed opinion.

Keep Q51's **48/48** gate. Require a dated Codex assessment and owner approval
of each exact version, plus candidate delivery evidence. Preserve the separate
native sign-off rule for promoting interface catalogues, human moderation and
all applicable legal obligations. The [initial assessment](launch-legal-review.md#initial-website-review)
records open blockers. No risk accepted or launch authorized.

**Q53 · Confirmed 2026-12-30 · Decisions 8 and 13**

Keep operator citizenship private. Assess [all ownership scenarios](launch-legal-review.md#sign-in-scenarios)
without inferring or requesting the owner's category. No identity documents,
citizenship field or personal classification in project records. Use the
common constraints for planning and record only the disposition of each
sign-in method and the evidence still needed. Anonymous public reading and
verified-first open registration remain requirements. [AUTH-01](launch-remediation.md#auth-01) covers
eligibility, recovery and availability. No provider has been activated.

**Q54 · Confirmed 2026-12-30 · Decisions 8 and 13**

Use one worldwide policy. Prefer local email and password where legally permissible.
International participants must be able to register and recover access without a
Russian phone number. This avoids collecting citizenship or depending on location
to decide which methods to show. Investigate [Yandex ID](launch-legal-review.md#yandex-id)
without requiring it. For launch, defer Google and GitHub worldwide under this
policy and retain the ORCID gate. Preserve Step 26 adapters. Require AUTH-01
evidence before enabling a route. No external test or activation authorized.

**Q55 · Confirmed 2026-12-30 · Decision 8**

Choose [CC BY 4.0 International](launch-legal-review.md#public-reuse) for
contributors’ original public writing to maximize reuse and adoption. Contributors
retain ownership. Require attribution under the licence and permit commercial
reuse and adaptations. No additional licence fee. [LIC-01](launch-remediation.md#lic-01)
must prove the grant, notices and revision history before launch. The decision
does not license existing material retroactively, approve policy wording or
settle database, export or software rights.

**Q56 · Confirmed 2026-12-30 · Decisions 8 and 16**

Default to “Former contributor” after deletion. Let authors explicitly choose
a continuing pseudonym for their contributions. Preserve optional credit
without retaining a live profile or credentials. The current service only
supports the default. [LIC-02](launch-remediation.md#lic-02) must demonstrate
informed choice, a lawful publication basis, later withdrawal and safe restore.
Keep the 14-day self-service grace period and Q44 manual safeguards unchanged.

**Q57 · Confirmed 2026-12-30 · Decision 8**

Obtain a [limited platform licence](launch-legal-review.md#archive-permissions)
alongside CC BY 4.0 so later contributions can still refer to published history
after an account closes. The grant is worldwide, non-exclusive, royalty-free
and limited to operating and preserving Ideaproxima. Contributors retain
ownership. Preserve Q56 credit choices, mandatory legal protections and lawful
removal. [LIC-01](launch-remediation.md#lic-01) must evidence both grants
and their different start points. Final terms still require owner approval.

**Q58 · Confirmed 2026-12-31 · Decision 8**

Allow original summaries, references and [limited lawful quotations](launch-legal-review.md#third-party-material)
with proper attribution. This permits close analysis without a general republication
service. Clearly distinguish borrowed material and exclude it from the contributor’s
CC BY grant. Preserve source credit independently of Q56. [LIC-01](launch-remediation.md#lic-01)
must cover mixed passages, translations and source attribution. Reassess
redistribution before Step 44.

**Q59 · Confirmed 2026-12-31 · Decisions 8 and 14**

Require explicit author confirmation for every new idea, direct revision and
proposed revision. Give short [confidentiality and patent warnings](launch-legal-review.md#confidentiality-and-patent-risks)
on other public writing. This focuses the extra step on detailed disclosures.
Proposals may be public before a steward acts. [LIC-03](launch-remediation.md#lic-03)
must cover submission, all twelve locales and direct API use while preserving
the v1 freeze. No permission to break existing clients or change the interface.

**Q60 · Confirmed 2026-12-31 · Decision 8, Step 44**

Use [CC BY 4.0 International](launch-legal-review.md#database-rights) for
Ideaproxima’s own applicable rights in public export compilations. Maximize
reuse while requiring attribution where the licence applies. Preserve each
contributor’s rights and credit, including Q56 changes and Q58 exclusions.
No licence fee. [EXP-01](launch-remediation.md#exp-01) requires rights and
privacy checks before any release. This decision authorizes no export and
leaves the software licence separate.

**Q61 · Confirmed 2026-12-31 · Decisions 2 and 8**

Use English as the drafting reference. Honour the [approved terms each user
accepted](launch-legal-review.md#language-discrepancies), subject to mandatory
law. Users must be able to rely on the language shown to them. Record the
exact document version and language for every acceptance, including later
updates. [TERMS-01](launch-remediation.md#terms-01) must prove that earlier
acceptances survive changes of language or terms. Q51 still requires 48/48.

**Q62 · Confirmed 2026-12-31 · Decision 8**

Invite voluntary direct resolution through the project legal contact. Let
[applicable law determine court jurisdiction](launch-legal-review.md#dispute-forum).
Preserve mandatory international protections. No exclusive Russian venue,
compulsory arbitration or additional mandatory internal process. This keeps
remedies accessible worldwide. Q21 governing law remains unchanged.
[LEG-01](launch-remediation.md#leg-01) must check every language and actual
contact path before owner approval.

**Q63 · Confirmed 2026-12-31 · Decisions 7 and 8**

Keep the 48-hour verification window. Remove [abandoned signup data](launch-legal-review.md#abandoned-registrations)
on the next hourly cleanup after expiry. Retain only anonymous aggregate
statistics and legally required records. Minimize exposure for people who
never create an account. [RET-01](launch-remediation.md#ret-01) must prove
deletion, overdue cleanup and recovery. No per-link diagnostic exception.
The current daily purge still uses a 30-day threshold.

**Q64 · Confirmed 2026-12-31 · Decisions 7 and 8**

Remove [individual account link records](launch-legal-review.md#account-link-diagnostics)
on the first hourly cleanup after use, replacement, revocation or expiry.
Keep active lifetimes unchanged. No individual diagnostic history. Provide
clear recovery instructions and preserve reliable security notifications.
[RET-02](launch-remediation.md#ret-02) must prove queued notices survive
link removal. Q63 still covers abandoned signups. This decision minimizes
retention without losing safety notices.

**Q65 · Confirmed 2026-12-31 · Decision 8**

Keep [90 days of private security history](launch-legal-review.md#account-security-history)
so occasional visitors can investigate suspicious activity. Apply the same
window in settings and account exports. Clean up automatically and remove
linked history earlier on account erasure, subject to mandatory legal duties.
[RET-03](launch-remediation.md#ret-03) must verify the cutoff, delayed
downloads, earlier erasure and recovery. No change to session lifetimes.

**Q66 · Confirmed 2026-12-31 · Decision 8**

Retain [protected network identifiers](launch-legal-review.md#network-identifiers)
on private security events for seven days with restricted, audited access.
Support recent investigations while limiting cross-account correlation.
Remove the identifier earlier on linked account erasure. Preserve Q65's
90-day member history and separate abuse controls. [RET-04](launch-remediation.md#ret-04)
must prove the cutoff and access audit. No investigator access granted.

**Q67 · Confirmed 2026-12-31 · Decision 8**

Remove [ended sessions](launch-legal-review.md#ended-sessions) on the first
hourly cleanup after expiry or revocation, whichever happens first. Preserve
active sessions and independently required legal records. Reduce retained
device metadata while keeping Q65 event history and Q66 limits unchanged.
[RET-05](launch-remediation.md#ret-05) must verify expiry, revocation,
cache invalidation, export handling and recovery. No change to login lifetimes.

**Q68 · Confirmed 2026-12-31 · Decisions 8 and 10**

Allow up to seven additional days for final checks of [ordinary private
moderation evidence](launch-legal-review.md#private-moderation-evidence).
Start after the last applicable appeal window and all related reviews have
ended. Reconcile late appeals and notices. Remove evidence sooner when
checks finish. Preserve mandatory exceptions and public decision history.
[RET-06](launch-remediation.md#ret-06) must prove deadlines, confidentiality
and recovery without weakening the history guards.

**Q69 · Confirmed 2026-12-31 · Decisions 8 and 17**

Retain [individual AI moderation assessments](launch-legal-review.md#routine-ai-assessments)
for 30 days from creation to support quality review. Preserve anonymous
aggregate statistics and only the evidence needed for cases, appeals or
legal obligations. Apply Q68 to ordinary case evidence. [RET-07](launch-remediation.md#ret-07)
must cover cached results, review samples and recovery. No change to
shadow mode or Step 47 approval requirements.

**Q70 · Confirmed 2026-12-31 · Decision 8**

Keep [completed jobs for seven days and failed jobs for 30 days](launch-legal-review.md#background-job-records)
from their finish time. Allow time to investigate and safely retry failures.
Sanitize errors before storage, remove unnecessary personal data and alert
administrators about unresolved failures. [RET-08](launch-remediation.md#ret-08)
must prove safe handling on every attempt, cleanup and alert delivery.

**Q71 · Confirmed 2026-12-31 · Decision 8**

Automatically delete [routine private request and error logs](launch-legal-review.md#private-operational-logs)
14 days after each event. Restrict access, sanitize errors and remove
unnecessary user identifiers. Retain anonymous aggregate statistics and
legally required records. Two weeks allow investigation of intermittent
failures while limiting exposure. [RET-09](launch-remediation.md#ret-09)
must prove enforcement across all copies and reconcile the privacy draft.

**Q72 · Confirmed 2026-12-31 · Decisions 8 and 12**

Limit routine [transactional email delivery metadata](launch-legal-review.md#transactional-email-records)
to 14 days from submission for troubleshooting. Disable tracking, avoid
unnecessary archives and exclude bodies and security tokens from diagnostics.
Preserve earlier deletion deadlines and mandatory legal obligations.
[RET-10](launch-remediation.md#ret-10) requires evidence across relay copies,
retries and bounces. No provider selected or approved.

**Q73 · Confirmed 2026-12-31 · Decisions 8 and 16**

Delete [ordinary project correspondence](launch-legal-review.md#ordinary-correspondence)
within 14 days after resolution. Automate wherever possible, including
sent messages, attachments and trash. Limit exposure while allowing time
for cleanup checks. Protect active enquiries, necessary case evidence and
legally required records. [RET-11](launch-remediation.md#ret-11) must
verify final removal and exception handling across the six aliases.

**Q74 · Confirmed 2026-12-31 · Decisions 8 and 12**

Keep [30 daily encrypted full backups](launch-legal-review.md#database-backup-retention)
and discontinue monthly full backups. Allow a month to discover corruption
while reducing private data exposure. Preserve the five-minute loss limit,
four-hour recovery, at least 14 days of point-in-time recovery (see Q78),
independent storage, weekly drills and owner-only cutover. Reapply erasures
and remove expired private data before reopening. [RET-12](launch-remediation.md#ret-12)
and [REC-01](launch-remediation.md#rec-01) must prove both. The existing
pruning code still keeps monthly copies. No backup deletion authorized.

**Q75 · Confirmed 2026-12-31 · Decision 8**

Only the owner may approve or extend [discretionary preservation](launch-legal-review.md#dispute-evidence)
of the minimum evidence needed for a concrete dispute. Document lawful
grounds, restrict access and audit all actions. Review every 30 days.
Without fresh approval the exception ends. Release sooner when grounds
lapse. Preserve required records separately. This protects specific claims
without extending routine storage. [RET-13](launch-remediation.md#ret-13)
must prove expiry, access controls and recovery. No case approved here.

**Q76 · Confirmed 2026-12-31 · Plan 10 D**

Apply [dependency remediation deadlines](launch-risks.md#dependency-deadlines)
of 72 hours for critical, seven days for high, 30 days for moderate and
90 days for low severity. Contain active exploitation immediately regardless
of rating. This leaves time to test routine patches while prioritizing urgent
threats. Fix Hono, minimatch and fflate before launch even if the severity
deadline is later. [DEP-01](launch-remediation.md#dep-01) requires a clean
rescan for each ID and regression evidence. No risk accepted.

**Q77 · Confirmed 2026-12-31 · Plans 02 B and 09 B/C**

Allow [background refresh of aggregate idea metrics](launch-infrastructure.md#metric-freshness-and-write-latency)
only after successful testing. Target visibility within two seconds of
commit for at least 95% of affected writes. Keep contributions, personal
choices, moderation and visibility changes immediate and durable. This
allows multiple writes to share a calculation without weakening the
transaction. [PERF-W1](launch-remediation.md#perf-w1) must prove timing,
correctness and recovery. No mode change or GD-03/04 acceptance.

**Q78 · Confirmed 2026-12-31 · Decision 12**

Allow [self-managed PostgreSQL 17](launch-infrastructure.md#database-management-options)
with automated maintenance and verified recovery. This broadens the search
within USD 50 per month. Managed offers remain eligible. The owner and
restricted backup administrator would take on maintenance and incident
response. Keep all security and recovery requirements including Q74,
three consecutive weekly passes and explicit owner-only production cutover.
[DB-01](launch-remediation.md#db-01) must prove the selected configuration.
No hosting choice, cost saving or risk acceptance implied.

**Q79 · A confirmed 2026-12-31 · Decision 12**

Keep both other projects running. Use spare capacity only for isolated
monitoring and notifications. The owner delegated [placement](launch-infrastructure.md#notification-placement).
Pilot ntfy away from the origin on one Beget VPS, keep the PC optional
and preserve independent email, monitoring and escalation. Verify
[OBS-02](launch-remediation.md#obs-02) and [OBS-03](launch-remediation.md#obs-03)
before relying on this arrangement. No access or relocation authorized.

Q79 amends Q01 and Q78. Keep the lowest sustainable cost within USD 50
per month by default. Allow up to **USD 60 in a month** when it makes
a [material infrastructure difference](launch-infrastructure.md#conditional-budget).
Document the benefit and full peak bill. Keep Q08 setup capped at USD 50
total and obtain separate purchase authorization.

**Q80 · A confirmed 2026-12-31 · Decision 12**

Limit the [launch CDN](launch-infrastructure.md#public-delivery-options)
to versioned static assets. Keep HTML, previews, sitemaps and all API
responses out of shared caches even after staging passes. Measure actual
international performance. Reconsider selected anonymous reads later only
if needed, preserving privacy, moderation, immediate visibility changes
and Q77 freshness. This reduces exposure to stale or personalized copies.
[EDGE-01](launch-remediation.md#edge-01) remains mandatory. No provider
selection or waiver of the real purge drill.

**Q81 · A confirmed 2026-12-31 · Plans 10 A/D and 13 B**

Keep original frontend source private. Exclude source maps from public
builds, including rollback assets, and retain local debugging. The
[build comparison](launch-infrastructure.md#frontend-source-distribution)
found 120 exact source files even with hidden maps. Require [WEB-01](launch-remediation.md#web-01)
before public packaging. Compiled browser code remains accessible.
Repository publication and the software licence remain separate decisions.

**Q82 · A confirmed 2026-12-31 · Decision 16**

Send automated emails from `no-reply@ideaproxima.org` using separate
credentials. Include a prominent localized [new message link](launch-infrastructure.md#automated-sender-and-replies)
to `support@ideaproxima.org` so clients need not quote a security link.
Keep the six inbound aliases, one private mailbox and human coverage.
[MAIL-01](launch-remediation.md#mail-01) must prove separation, delivery,
reply handling and safe templates. No address has been provisioned.

## Inherited decisions

Numbers follow the [program table](README.md#decisions-for-the-owner).
Dates indicate the recorded action or confirmation. See the [candidate dispositions](launch-readiness.md#11-owner-decisions).
An implementation choice does not dispose of a launch risk.

| ID  | Recorded position                                                        | Outstanding work or evidence                                                                                                                     |
| --- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Models obtained 2026-11-17                                               | Verify pinned files on the chosen host.                                                                                                          |
| 2   | Q47–51 all twelve at launch, English interface source and fallback       | Independently verify critical workflows. Interface catalogues may stay beta. All 48 policy versions need approval before launch.                 |
| 3   | Beta until native approval, reaffirmed 2026-12-30                        | Recruit progressively, starting with English and Russian. Record reviewer and sign-off per promotion.                                            |
| 4   | Content policy, 12 reasons and severities approved 2026-12-03            | Q39–41 require temporary hiding on human referral, automatic expiry at 48 hours and escalation. Update policy and prove MOD-04.                  |
| 5   | After launch, Step 47                                                    | Require independent review and language-specific evidence before choosing any automatic hiding reasons.                                          |
| 6   | After launch, Step 47                                                    | No publication holds in shadow mode.                                                                                                             |
| 7   | Verified-first for launch, confirmed 2026-12-29                          | Prove REG-01 and REG-02, including anonymous access and no duplicate-address disclosure.                                                         |
| 8   | Q21 Russian law. Q55–60 contribution and database rights                 | Confirm disclosures, retention, final texts and acceptance evidence. Check export scope and rights at Step 44.                                   |
| 9   | Open for repository publication only                                     | Select software licence separately from contributions. No application launch dependency.                                                         |
| 10  | Named deciding moderators approved 2026-12-03                            | Q33–46 define review, timing, access and child-safety cover. Verify appointments, training, language coverage and absence drills.                |
| 11  | Reader languages by default with access to all, confirmed 2026-11-29     | Preserve discovery across languages.                                                                                                             |
| 12  | Five minutes maximum loss and four hours to recover confirmed 2026-12-23 | Q15 sets 99.5% then 99.9%. Owner administers with restricted backup (Q25–26). Name backup and providers. Test recovery, access and human paging. |
| 13  | Step 26 adapters retained. Q54 sets worldwide launch policy              | Prefer eligible local access. Investigate Yandex ID. Require AUTH-01 with no Russian phone dependency. ORCID still awaits verified S256.         |
| 14  | v1 freeze approved 2026-12-27                                            | Preserve the baseline and existing clients in every correction.                                                                                  |
| 15  | Minimum age 16 confirmed 2026-11-26                                      | Reflect the rule in approved terms and review market requirements.                                                                               |
| 16  | Q22 minimum disclosure. Q23 owner monitors six aliases with MFA.         | Approve identity and address, verify domain and sender, prove delivery and rehearse Q24/Q43 coverage before replacing placeholders.              |
| 17  | Shadow in every language confirmed 2026-12-06                            | Preserve observation only. Step 47 requires at least 14 days of real traffic and independent review.                                             |
| 18  | Both manifest files approved 2026-12-06                                  | Measure distinct-text capacity and memory headroom with both models and `judge_all`.                                                             |
| 19  | Description and preview card approved 2026-12-21                         | Verify preview at the public edge.                                                                                                               |
| 20  | After launch, Step 43                                                    | Verified self-service remains a proposal.                                                                                                        |

## Evidence needed for the remaining owner decisions

The next provider decision depends on a complete quote and comparable
capacity and recovery evidence. Keep private testing until the owner
chooses a qualifying package. Do not repeat Q01–82. Ask one question
when evidence is ready, starting with “Do you approve the proposed
provider combination for a separately budgeted isolated staging trial?”
Approval of a design alone grants no permission to spend or deploy.

- Check the existing providers, host locations, project isolation, peak headroom and
  ongoing cost before relying on spare capacity. Clarify long-term operating expectations.
- Prepare the Q20 review materials as jurisdiction, rights, privacy, evidence retention,
  erasure, legal preservation, child safety, correspondence and processor decisions mature.
  Final project approval belongs to the owner after Codex review under Q52.
- Match language coverage and public contacts to actual people, including absences,
  independent appeals, emergency response and authority to handle private records.
- Verify registration disclosure fixes, dependency deadlines and Q77 freshness.
  Review translation risk. Preserve immediate durable facts. Record specific risk decisions
  separately from product preferences.
- Compare private testing, minimum public service, recommended production and growth.
  Keep the [recovery and monitoring conditions](launch-readiness.md#5-operations) visible
  in each comparison. Require measured corrections before crediting capacity.

Step 41A covers decisions and planning only. Use focused corrections under the original
plans before another final review. The owner retains the launch decision. Step 42 requires
a recorded launch date.
