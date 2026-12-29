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
