# Database failover and restore

**Owner** · Database and recovery operators. Trigger on unavailable primary or lost data. Record the first failure time and latest confirmed transaction.

1. Fence the old primary, API writers and workers. Keep SMTP, edge and public traffic disconnected. For failover, verify the replica and replication boundary. Require explicit owner approval before production promotion and confirm the resulting endpoint before any writer connects. For restore, recover into a new private destination.
2. Follow the [recovery gate](../../../deploy/recovery/README.md#recovery-gate). Check counts, migration hashes and enabled guards. Use the current independent receipt listing, replay account erasures and verify the watermark. Keep traffic fenced if any check fails or the replay journal is incomplete.
3. Before rebuilding metrics and search, remove expired private data using current time and reconcile later invalidations under [RET-12](../../agents/production/launch-remediation.md#ret-12). Review queued notifications and [all expiry rules](retention.md). Keep the destination isolated until verified. Rebuild, smoke-test readiness and public reads, then repeat the privacy checks immediately before admission. Confirm the old primary is fenced and obtain explicit owner approval before switching or resuming workers.
4. Record the recovered transaction and its timestamp, loss window, recovery duration, migration and guard checks, and replay counts. Escalate a missed five-minute loss window or four-hour recovery objective.

**Rehearsal** · Run the [isolated outage drill](../../../deploy/recovery/README.md) with synthetic data. Compare a marker before the chosen boundary, a marker after it, and an erasure made between capture and outage. A corrupt dump or missing journal entry must block reopening.
