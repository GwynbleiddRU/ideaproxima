# Step 41A · Owner decision register

Opened 2026-12-29 on local `main` at `5a236d1dd0db71e05479f5d77c76420e69b0497c`.
Step 41 is **In progress**. The [launch report](launch-readiness.md) remains **Not ready**.
Its evidence is for `d35a742` on 2026-12-27. The [game day](game-day.md) measured
`d2fbc17` on 2026-12-26. Only review documents changed between the report candidate and
the interview's starting revision. No fresh launch review or risk acceptance is implied.

## Interview position

Last answered · Q18. No purchase, publication, DNS change or deployment has been approved.
Ask one question at a time. Record each response with its date, rationale, dependencies and
required proof. Skip matters already answered voluntarily. A request for clarification leaves
the decision open.

**Q01 · Confirmed 2026-12-29 · Decision 12**

The owner chose G, the lowest realistically sustainable configuration, with a hard ceiling
of **USD 50 per month** for all initial production infrastructure. USD 600 is the maximum
over twelve months. Check individual bills including tax, usage, renewal months and payment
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

**Next question · Q19**

What funding model should we plan for during Ideaproxima's first year?

## Inherited decisions

Numbers follow the [program table](README.md#decisions-for-the-owner).
Dates indicate the recorded action or confirmation. See the [candidate dispositions](launch-readiness.md#11-owner-decisions).
An implementation choice does not dispose of a launch risk.

| ID  | Recorded position                                                        | Outstanding work or evidence                                                                                                                     |
| --- | ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Models obtained 2026-11-17                                               | Verify pinned files on the chosen host.                                                                                                          |
| 2   | Open. Twelve beta locales, English source and fallback                   | Confirm launch list, required releases and acceptable policy fallback.                                                                           |
| 3   | Beta until native approval, confirmed 2026-12-26                         | Record reviewer and sign-off per promotion.                                                                                                      |
| 4   | Content policy, 12 reasons and severities approved 2026-12-03            | Retain policy and verify coverage and escalation.                                                                                                |
| 5   | After launch, Step 47                                                    | Require independent review and language-specific evidence before choosing any automatic hiding reasons.                                          |
| 6   | After launch, Step 47                                                    | No publication holds in shadow mode.                                                                                                             |
| 7   | Verified-first for launch, confirmed 2026-12-29                          | Prove REG-01 and REG-02, including anonymous access and no duplicate-address disclosure.                                                         |
| 8   | Open. Terms, privacy and contribution rights                             | Establish operator and applicable law, licence, retention, approved texts and consent version. Check export rights before Step 44.               |
| 9   | Open for repository publication only                                     | Select software licence separately from contributions. No application launch dependency.                                                         |
| 10  | Named deciding moderators approved 2026-12-03                            | Confirm staffing and independent appeals.                                                                                                        |
| 11  | Reader languages by default with access to all, confirmed 2026-11-29     | Preserve discovery across languages.                                                                                                             |
| 12  | Five minutes maximum loss and four hours to recover confirmed 2026-12-23 | Q15 sets 99.5% initially and 99.9% later. Select providers, topology and on-call arrangements. Prove provider recovery and human alert delivery. |
| 13  | Google, GitHub and Yandex selected in Step 26                            | Verify each enabled flow. Keep ORCID disabled pending S256 evidence.                                                                             |
| 14  | v1 freeze approved 2026-12-27                                            | Preserve the baseline and existing clients in every correction.                                                                                  |
| 15  | Minimum age 16 confirmed 2026-11-26                                      | Reflect the rule in approved terms and review market requirements.                                                                               |
| 16  | Placeholders only approved 2026-12-22                                    | Supply public identity, domain, monitored contacts and verified sender.                                                                          |
| 17  | Shadow in every language confirmed 2026-12-06                            | Preserve observation only. Step 47 requires at least 14 days of real traffic and independent review.                                             |
| 18  | Both manifest files approved 2026-12-06                                  | Measure distinct-text capacity and memory headroom with both models and `judge_all`.                                                             |
| 19  | Description and preview card approved 2026-12-21                         | Verify preview at the public edge.                                                                                                               |
| 20  | After launch, Step 43                                                    | Verified self-service remains a proposal.                                                                                                        |

## Dependencies for the interview

- Check the existing providers, host locations, project isolation, peak headroom and
  ongoing cost before relying on spare capacity. Clarify long-term operating expectations.
- Use jurisdiction and operator status to research rights, privacy, evidence retention,
  erasure, legal preservation, child safety, correspondence and processor obligations.
  Final legal approval belongs to the owner.
- Match language coverage and public contacts to actual people, including absences,
  independent appeals, emergency response and authority to handle private records.
- Review registration disclosure, dependency deadlines, translation risk and permitted
  delay in derived metrics. Preserve immediate durable facts. Record specific risk decisions
  separately from product preferences.
- Compare private testing, minimum public service, recommended production and growth.
  Keep the [recovery and monitoring conditions](launch-readiness.md#5-operations) visible
  in each comparison. Require measured corrections before crediting capacity.

Step 41A covers decisions and planning only. Use focused corrections under the original
plans before another final review. The owner retains the launch decision. Step 42 requires
a recorded launch date.
