# Verify and recover data expiry

**Owner** · Worker operator for database expiry, release operator for preflight copies, and recovery operator for off-site copies. The service owner confirms provider retention and appoints operators before launch.

1. Check due schedules and the most recent successful jobs. A tick records enqueue, and only a completed job confirms execution. In a restricted database session use aggregate output.

   ```sql
   select name, next_run_at
   from job_schedules
   where name in ('sessions.purge', 'account_tokens.purge', 'security_events.purge',
                  'rate_limits.purge', 'jobs.purge', 'metrics.lens_statistics');

   select kind, max(finished_at) as last_success
   from jobs where state = 'done'
   group by kind;
   ```

2. Compare the oldest eligible rows with the [data map](../operations.md#data-map-and-retention), using aggregate counts. Allow one schedule interval plus actual queue delay. For lag, check readiness, the queue and failed entries. Correct the worker or database issue, let catch-up run and verify the counts fall. Retry individual failed jobs with `node apps/api/dist/jobs.js retry <id>` when appropriate. Keep rows and job payloads out of incident logs.
3. On the release host verify the [preflight crontab](../../../deploy/preflight-retention.crontab) runs hourly against the actual existing dump volume. For non-default projects set `PREFLIGHT_DUMPS_VOLUME` explicitly. Close to the 30-day cutoff the next hourly run removes expired completed and abandoned partial dumps. Record success and check for overdue files without copying them. Verify off-site pruning and provider lifecycle expiry separately using the [backup procedure](../../../deploy/recovery/README.md#schedule-on-a-separate-recovery-host).
4. Check age-based expiry in the private log collector, local spools, error reporter and provider systems. Escalate missing limits or stale copies. Use the [legal procedure](legal-removal.md) for individual requests and the [recovery gate](database-recovery.md) for restored copies. Journal continuity and guarded history have their own rules.

**Rehearsal** · Use fixtures with expired and current rows, run the worker twice and compare counts. For preflight copies, use a disposable directory with 31-day-old and fresh dummy dumps and a foreign file. Invoke `sh deploy/preflight-retention.sh <fixture-directory>` twice. Verify that only old release files disappear.
