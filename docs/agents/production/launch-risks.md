# Step 41 · Launch risks

Working register opened 2026-12-29. The [candidate report](launch-readiness.md) remains
the inventory during the interview. No dated risk acceptance has been recorded.

## SEC-2

**Fix before launch · open.** On 2026-12-29 the owner chose email confirmation before
account creation and anonymous public reading ([Q13](launch-owner-decisions.md#interview-position)).
This supersedes the earlier immediate sign-in preference. No temporary acceptance.

At `d35a742` the duplicate-address response disclosed membership. Anyone who knows a
member's email could learn they use the service. Exposure is reproducible under the
current default. Frequency of abuse is unknown. Impact depends on the sensitivity of
membership. Registration quotas and proof of work limit attempts but leave the distinction.
Read-only access alone cannot prevent disclosure.

Plan 04 and release engineering own [REG-02](launch-remediation.md#reg-02).
Verify uniform responses and real delivery before rollout. Track unverified contribution
permissions separately under [REG-01](launch-remediation.md#reg-01). The owner retains
the launch decision.

## LEG-R1

**Mandatory blocker · open 2026-12-29 · owner decisions 8 and 16.** Terms acceptance
alone does not establish a basis for every use or publication of personal data.
Release without review could expose users' identities or leave the operator unable to
honour a request to restrict further dissemination. Scope remains uncertain, particularly
for attribution after deletion, exports and caches. Visibility controls and profile
erasure do not remove identifying text from every historical record.

Under Q20 the owner requires professional review before launch. Codex prepares
[LEG-01](launch-remediation.md#leg-01). The owner obtains a scope determination
and approves the final policies. Verify each required control, including any withdrawal
path, before enabling the affected flow. No risk accepted.

## MAIL-R1

**Open · 2026-12-30 · decision 16.** A time-sensitive notice may go unanswered
while the sole mailbox operator is unavailable. The owner will choose an emergency
correspondence backup before launch under Q24. No person, alert route or authority
to act has been verified. A backup who can only contact the absent owner may be
unable to resolve a notice. No access to private records is implied.

The owner must confirm responsibilities, escalation and the authorized responder
for each urgent category. Check deadlines in [professional review](launch-legal-review.md#public-operator-information)
and complete the [absence drill](launch-remediation.md#mail-01). Keep coverage open
until proved. This role does not fill technical on-call or independent appeal duties.
No risk accepted.

## OPS-R1

**Open · 2026-12-30 · decision 12.** The owner is primary administrator and sole
production recovery cutover authority. An outage during an absence may exceed four
hours even if the data is restored sooner. The Q24 emergency contact has no authority
to restore service. Codex cannot provide unattended human coverage.

Q26 confirms a planned technical backup with temporary, restricted, audited access.
Q32 places the owner first on critical alerts 24/7. The backup is contacted only
after 30 minutes without owner acknowledgement. Measure the remaining recovery
time after detection and escalation. Neither automated recovery nor acknowledgement
authorizes production database cutover. Q28 permits an
exceptional overnight call only when owner approval is necessary to meet the
four-hour objective. Owner reachability and response time remain unproved.
Verify the [overnight escalation path](launch-remediation.md#obs-02) with both a
timely response and a missed contact.
The owner must name the person and approve a defined scope. Verify access expiry,
audit integrity and the independent alert route in [OPS-01](launch-remediation.md#ops-01).
Test an owner absence in [REC-01](launch-remediation.md#rec-01), including time to
obtain authorization. If the owner remains unreachable, keep recovery isolated
and record any missed objective. An alert acknowledgement cannot authorize cutover.
If the deadline cannot be met, report the gap for a separate owner decision. Preserve
the [recovery gate](../../../deploy/recovery/README.md#recovery-gate). No risk accepted.

## OPS-R2

**Open · 2026-12-30 · decision 12.** Urgent push and email may both miss a responder
when the phone loses data access. Both candidate VPSs also share Beget. A provider
outage could obscure the original incident. Q29 selects the channels. No delivery
rate, VPS capacity or provider independence has been verified.

The [Q30 comparison](launch-infrastructure.md#iphone-alert-channel) identifies shared
Apple push and device dependencies. Telegram on the same iPhone cannot cover every
ntfy failure. Verify independent email access from a second device and real delivery
on the administrator's networks before counting either channel as reliable.

The primary and backup administrators must prove [OBS-02](launch-remediation.md#obs-02)
on their actual networks, including loss of ntfy and loss of mobile data. Keep
independent probes, route email outside the push host and test escalation when
the owner does not acknowledge. Under Q32 even a failed delivery cannot page the
backup before 30 minutes. A missing alternate could leave the alert unattended
even when the timer works.
Verify the [deadline and alternate](launch-remediation.md#obs-03) before closing
this risk. Preserve the Q28 overnight call limit.
No risk accepted.
