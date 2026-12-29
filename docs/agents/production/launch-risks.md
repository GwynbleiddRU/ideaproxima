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
