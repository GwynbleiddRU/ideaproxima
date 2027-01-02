# Respond to inference outage or misbehaviour

**Owner** · Moderation lead and worker operator. Trigger on assessment delay or missing queue telemetry, overdue critical cases, breaker or overturn alerts.

Read `ipx:assessment_queue_age_seconds` in [dashboard panel 8](../../../deploy/dashboards/operations.json).
It takes the maximum age from healthy API and worker scrapes less than 60 seconds old.
At the next evaluation, 60 seconds is clear and 61 fires `AssessmentQueueLate`.
If `AssessmentQueueTelemetryMissing` fires, check private scrapes and database access
first. A missing series can clear the delay ticket even with a backlog.
A fresh zero confirms no overdue pending work. Check failed jobs separately.

1. Check worker availability and queue membership, both private inference health endpoints, file hashes and version labels. For a false-positive wave, lower the affected scope to shadow or turn screening off on API and worker using the [screening procedure](../operations.md#private-screening-and-human-review). Confirm ordinary publication works and existing holds fail open at the documented deadline.
2. Route urgent cases to people. Review and reverse erroneous actions individually. Leave assessment and appeal history available to reviewers. Keep only case references and aggregate counts in incident records. Avoid copying text into logs or tickets.
3. Restore healthy inference and restart the worker before retrying relevant failed `moderation.assess` jobs. Verify the queue drains and observe the affected slices in shadow. Reset a tripped breaker only after review, using the exact trip timestamp. Any higher mode still requires its recorded grants.

**Rehearsal** · In the isolated stack stop one inference service and publish a synthetic idea. Verify publishing proceeds and exhausted work can be retried after recovery. Use the alert fixtures to exercise the false-positive decision path. Follow the [isolated queue rehearsal](../../../deploy/observability/README.md#rehearse-alerts) for worker loss, drain and telemetry loss. Human receipt remains under [OBS-02](../../agents/production/launch-remediation.md#obs-02).
