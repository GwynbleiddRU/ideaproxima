# Respond to a spam or abuse wave

**Owner** · On-call operator and moderation lead. Trigger on `AbuseSpike`, a surge in reports or repeated abusive posting.

1. Compare denied `net.requests`, registrations, queue age and recent cases. Check trusted proxy configuration before interpreting the network buckets. Record aggregate rates, affected routes and case identifiers in the restricted incident record.
2. Apply the narrowest temporary [rate-limit override](../operations.md#tuning-rate-limits) or posting restriction justified by the traffic. Keep registration proof and account verification available. Use the [moderation workflow](../operations.md#moderator-handbook) to review reports and hide confirmed spam. Follow the [edge requirements](../../../deploy/edge.md) for any selected edge controls.
3. Verify that synthetic abusive traffic gets 429 or the intended posting restriction and that an ordinary reader and member can still read and contribute. Check expired rate-limit rows using the [retention procedure](retention.md). Restore normal limits after the spike, then measure denials and recoveries again.

**Rehearsal** · Use the isolated abuse alert fixture from the [monitoring guide](../../../deploy/observability/README.md#rehearse-alerts) and exercise registration limits with synthetic accounts.
