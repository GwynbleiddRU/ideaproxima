# Respond to inference outage or misbehaviour

**Owner** · Moderation lead and worker operator. Trigger on age of the moderation queue, overdue critical cases, breaker or overturn alerts.

1. Check both private inference health endpoints, worker queue age, file hashes and version labels. For a false-positive wave, lower the affected scope to shadow or turn screening off on API and worker using the [screening procedure](../operations.md#private-screening-and-human-review). Confirm ordinary publication works and existing holds fail open at the documented deadline.
2. Route urgent cases to people. Review and reverse erroneous actions individually. Leave assessment and appeal history available to reviewers. Keep only case references and aggregate counts in incident records. Avoid copying text into logs or tickets.
3. Restore healthy inference and restart the worker before retrying relevant failed `moderation.assess` jobs. Verify the queue drains and observe the affected slices in shadow. Reset a tripped breaker only after review, using the exact trip timestamp. Any higher mode still requires its recorded grants.

**Rehearsal** · In the isolated stack stop one inference service and publish a synthetic idea. Verify publishing proceeds and exhausted work can be retried after recovery. Use the alert fixtures to exercise the false-positive decision path.
