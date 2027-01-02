# Monitor the reference deployment

The [origin overlay](../compose.observability.yml) adds private Prometheus, Alertmanager, a readiness
probe, PostgreSQL exporter and an exporter for operator inputs. Start it in the same project as the
application, using both Compose files and the deployment environment. Pull the monitoring images before
starting them if the host uses a restricted registry. Start only the observability services during a release.
No monitoring listener needs a host port. Use a private Grafana datasource pointed at Prometheus and import
the [operations dashboard](../dashboards/operations.json). Collect application JSON stdout in the platform's
private log collector with 30-day retention. Treat actor IDs and request diagnostics as restricted data.

```sh
docker compose --env-file /etc/ideaproxima/release.env -p ideaproxima \
  -f deploy/compose.production.yml -f deploy/compose.observability.yml \
  up -d prometheus alertmanager blackbox postgres-exporter operational-inputs
```

Set `METRICS_PG_URI` to the private PostgreSQL endpoint and database without credentials
(for example `db.example.invalid:5432/ideaproxima?sslmode=verify-full`). Set `METRICS_PG_USER` to a
dedicated login granted `pg_monitor`, and `METRICS_PG_PASSWORD_FILE` to its password file. Supply any
required private CA to the exporter through a read-only mount. Set `ALERT_WEBHOOK_FILE` to a file containing
the approved Alertmanager webhook URL. Its receiver accepts the Alertmanager JSON format and forwards the
notification to the owner-designated channel. Mount secret files so only the relevant service can read
them and keep the values in the secret store. The on-call assignment and production transport still need
owner approval.

## External uptime

On a different hosting provider, set `UPTIME_TARGET_DIR` to a directory with `public.json` containing
one target for each public HTTPS route. The separate probe and alert router can reach the site and receiver
when the origin hosting provider is down. Keep these listeners private too.

```json
[{ "targets": ["https://ideas.example.invalid/", "https://ideas.example.invalid/v1/health"] }]
```

```sh
docker compose --env-file /etc/ideaproxima/uptime.env -p ideaproxima-uptime \
  -f deploy/compose.uptime.yml up -d
```

Check `probe_success{job="public"}` for both targets and verify the certificate expiry gauges. Keep the
configured targets on their canonical host with direct 2xx responses. Use the certificate gauge for the
public TLS chain and the registrar's expiry for the domain itself.

## Operator inputs

The [dependency scanner](../dependencies/README.md) writes a separate
`dependencies.prom` in the same directory. Check the [origin rules](../alerts/origin.yml)
for missing scans, open cases, unavailable patches, exact deadlines and
critical priority. The emergency route skips the grouping delay. The
isolated rehearsal exercises the rules and sends a synthetic Q32 page
to the private fixture. The receiver still needs the [OBS-03](../../docs/agents/production/launch-remediation.md#obs-03)
acknowledgement and escalation drill.

Set `METRICS_INPUT_DIR` to a private directory. Have the provider adapters publish atomic `.prom` files
with the following fields. Write the new file beside the old file, then rename it into place after obtaining
fresh values. The last successful provider update is a Unix timestamp in seconds.

| Metric                                                    | Source and units                                                                                                                                    |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ipx_database_disk_used_ratio`                            | Managed volume bytes used divided by provisioned bytes                                                                                              |
| `ipx_database_replication_lag_seconds`                    | Greatest lag reported for the required database replicas. Use zero only when the provider confirms zero lag or the approved topology has no replica |
| `ipx_domain_expiry_timestamp_seconds`                     | Registrar expiration as Unix seconds                                                                                                                |
| `ipx_operational_inputs_updated_timestamp_seconds`        | Timestamp of the last successful refresh of all three provider gauges. Refresh within an hour                                                       |
| `ipx_last_verified_backup_timestamp_seconds`              | [Recovery job](../recovery/README.md) capture time in Unix seconds, published only after a successful automated restore                             |
| `ipx_browser_release{role="current",release="<commit>"}`  | Value `1` for the serving build's `APP_COMMIT`                                                                                                      |
| `ipx_browser_release{role="previous",release="<commit>"}` | Value `1` for the immediately previous serving build, omitted on first deployment                                                                   |

After a successful rollout or rollback, update both release labels in the same atomic replacement and
keep at most one label per role. The browser comparison uses accepted reports per second over one hour,
including periods of zero errors. It uses the previous release's last recorded rate within seven days.
The comparison requires a collected previous baseline. Interpret it alongside traffic because the
counter measures report volume. Reports from stale tabs can carry the bounded `unknown` label after a release.

## Rehearse alerts

Run `node deploy/observability/rehearse.mjs` to check rule syntax and exercise the uptime stack against an
isolated fixture. It expects a healthy home page, a failing health endpoint and a firing notification
acknowledged by the private test inbox. Run `node deploy/observability/verify-origin.mjs <local-image>`
to verify real application and database metrics in the production layout with inference stand-ins.

Both commands use the [origin rules](../alerts/origin.yml) and the dashboard's
`ipx:assessment_queue_age_seconds` series. In production, scrape and evaluate every
30 seconds. Match queue age to a successful scrape of the same job and instance
at the same timestamp, less than two intervals old. Take the maximum across API
and worker. The ticket fires above 60 seconds and clears at or below 60 seconds
on the next evaluation. Zero means a successful read with no overdue work.
A gap means unknown. Check the separate missing telemetry ticket before treating
a cleared delay as recovery. Neither rule has a hold or delayed clear.

[Promtool](../alerts/assessment.test.yml) checks the production cadence, including
silent and failed targets. The one-second fixture replays both sides of the
threshold, duplicate observations, worker loss, drain, complete loss and recovery.
The origin command stops the worker and simulates backlog and drain in disposable
PostgreSQL at production cadence. Both check firing and clearing in Prometheus.
[OBS-02](../../docs/agents/production/launch-remediation.md#obs-02) still requires
authorized human receipt for both tickets.

To rehearse the remaining alerts, replace the indicated inputs in a disposable Prometheus fixture and
allow each hold to elapse. For synthetic rates, expose counters that increase on each scrape. Keep normal
labels and set the prior-window samples before raising a rate that has a historical baseline.

| Rule                                                                     | Fixture to make it fire                                                                                                               |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `ReadAvailabilityBurn`                                                   | Make 2% of counted API GETs return 5xx in both the five-minute and one-hour windows (14.4× burn at 99.9%)                             |
| `RouteLatencyBudget`                                                     | Hold route histogram p95 above 150 ms for reads, 300 ms for search, or 250 ms for writes for ten minutes                              |
| `ApiServerErrors`                                                        | Hold the five-minute API 5xx ratio above 1% for five minutes                                                                          |
| `InstanceNotReady`                                                       | Fail the readiness probe or stop the worker metrics listener for two minutes                                                          |
| `JobBacklog` and `DeadLetterJob`                                         | Set worker queue age to 301 seconds or dead-letter count to 1                                                                         |
| `MailAttemptFailures`                                                    | Make at least 6% of mail attempts retry or fail for 30 minutes. Reclaimed and superseded attempts are excluded                        |
| `BrowserReleaseRegression`                                               | Record a previous release at one report per minute, switch the release pair, then emit three reports a minute for the current release |
| `CriticalCaseOverdue`                                                    | Use an undecided critical case aged 14,401 seconds                                                                                    |
| `AssessmentQueueLate`                                                    | Stop the worker. Feed API observations of 60, 61 and 0 seconds. Expect clear, firing and clear                                        |
| `AssessmentQueueTelemetryMissing`                                        | Lose all healthy queue observations. Restore one with a zero age to clear                                                             |
| `ModerationBreakerTripped` and `ModerationOverturns`                     | Set one breaker cause to 1 and record six overturned outcomes among 50 reviewed confirmations since reset                             |
| `AbuseSpike`                                                             | Raise denied `net.requests` or successful registrations above five times the prior weekly mean. The mean excludes the current hour    |
| `DatabaseConnectionsHigh`, `DatabaseReplicationLate`, `DatabaseDiskHigh` | Set connection ratio to 0.81, replica lag to 31 seconds or disk used ratio to 0.76                                                    |
| `VerifiedBackupOverdue`                                                  | Omit the verified timestamp or set the capture time 26 hours and one second in the past                                               |
| `PublicEndpointUnavailable`, `CertificateExpiry`, `DomainExpiry`         | Fail either public probe for two minutes, expose a TLS chain expiring in 13 days, or set registrar expiry 13 days ahead               |
| `MonitoringInputUnavailable`                                             | Remove a required provider metric or stop an exporter for five minutes                                                                |

The API read budget uses origin observations. The independent public probes cover failures before a request
can reach the API. See the [game-day report](../../docs/agents/production/game-day.md) for the
production-layout failure drills and operator outcomes.
