# Verified backups and recovery

The owner approved a maximum five-minute loss window and four hours through erasure replay, both rebuilds
and API verification. The nightly dump is a second recovery path. Only continuous WAL recovery can meet the
short loss window. Local timings in [plan 10](../../docs/agents/production/10-deployment-and-operations.md)
apply to the synthetic rehearsal.

## Provision before enabling erasure

1. Require automated maintenance and at least 14 days of tested PITR on managed or self-managed PostgreSQL 17.
   Verify independent alerts and safe write suspension on archive failure. Confirm archived WAL freshness, retention,
   restore permissions and recovery into a private, disconnected destination. Test the actual provider,
   workload size and network before launch. Keep the primary and recovery secret stores independent.
2. Provision **two independent durable remote directories** outside the primary failure domain. The worker
   and authorised erasure operator need create, list, read and sync as UID 1000. Require exclusive create,
   durable file and directory fsync, consistent listings and storage-enforced prevention of overwrite,
   deletion and rollback. Use encrypted transport. Give the recovery identity read-only mounts. Keep
   acknowledgements on a separately protected store with an authoritative current listing. Never use a
   receipt directory recovered alongside an older copy of the entries. A matching pair of stale snapshots
   cannot prove continuity. If the receipt store's currency is uncertain, keep traffic closed.
3. Set `ERASURE_JOURNAL_DIR` and `ERASURE_RECEIPT_DIR` to those host paths. Generate a separate random
   32-byte base64 `ERASURE_JOURNAL_KEY` per installation. Escrow it independently of PostgreSQL.
   The production Compose worker mounts these directories at `/journal` and `/receipts`. The API has
   no access. For inline workers supply the settings directly. Keep `LOCAL_ERASURES_ONLY` unset.
4. After migration, before any worker starts, fence writers and bootstrap once on the authoritative
   database. Use the reviewed image with the worker environment and mounts, including for manual
   `erase-account.js` calls. Pause erasure during any rollback to a binary without journal support.

```sh
docker compose --env-file /etc/ideaproxima/release.env -p ideaproxima -f deploy/compose.production.yml \
  run --rm --no-deps -T worker node apps/api/dist/erasure-journal.js init
```

Set `RELEASE_IMAGE` to the reviewed local image for this command. Initialization anchors both directories
and imports existing `erasure_log` rows. Never initialize on a restored database. Retain the protected
journal through every restorable copy. Do not remove individual entries or rotate its key in place.

Each scheduled or operator deletion writes an AES-256-GCM encrypted person UUID under an opaque keyed
filename while the account lock is held. A failed reservation rolls back the transaction. Only after commit
does the worker persist an authenticated receipt. Retry the same job or operator command on the authoritative
primary after an interrupted acknowledgement. An outstanding reservation blocks recovery until its outcome
is established. Investigate partial writes or ambiguous commits using independent evidence. Never fabricate
a receipt or skip an entry. The watermark covers the complete sorted receipt set, including concurrent
commits. A database timestamp alone cannot establish that set.

## Schedule on a separate recovery host

Use a private Docker host with encrypted disposable storage, Node ≥ 22.19, enough space for the encrypted
object, decrypted dump and restored cluster, and a private path to the metrics input directory. Build
[the tools](Dockerfile) from the reviewed image matching the source migrations. Keep the matching tool
image and keys available for each retained generation. Pin the deployed tools by digest. No public ports,
mail credentials or real worker are needed for verification.

The tools copy the static [rclone 1.76.1](https://github.com/rclone/rclone/releases/tag/v1.76.1)
binary from the upstream multi-platform image pinned in the Dockerfile and include its
[MIT notice](rclone.LICENSE). The rehearsal uses this same binary for the private
[S3 fixture](https://rclone.org/commands/rclone_serve_s3/). No separate storage image is required.
Before updating the pin, check the versioned manifest, source revision, licence and supported platforms.
Repeat the tests below on a fresh runner. Do not rely on a previously cached image.

```sh
docker build --build-arg CANDIDATE="$RELEASE_IMAGE" -t ipx-recovery:reviewed deploy/recovery
node deploy/recovery/retention.test.mjs
```

Install the [user crontab](crontab) after adapting the checkout and lock paths. Route failures and
missed jobs to the operator. Run in UTC. Keep both environment files outside the checkout with mode 0600.
Use secret-store injection for the following values.

| Setting                                                             | Source                                                                                                                                                  |
| ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `RECOVERY_IMAGE`                                                    | Locally available tools image                                                                                                                           |
| `BACKUP_BUCKET`                                                     | Dedicated private S3-compatible bucket at a different provider or region, with consistent listings                                                      |
| `MC_HOST_vault`                                                     | HTTPS endpoint URL containing encoded access credentials for the object client. Nightly needs list, get, put and expiry. Weekly needs only list and get |
| `BACKUP_REGION`                                                     | Optional S3 signing region. Defaults to `us-east-1`. Set it to the provider's required region                                                           |
| `BACKUP_KEY`                                                        | Independent random 32-byte base64 encryption key, escrowed off-site                                                                                     |
| `ERASURE_JOURNAL_KEY`, `ERASURE_JOURNAL_DIR`, `ERASURE_RECEIPT_DIR` | Same journal key and current read-only remote mounts                                                                                                    |
| `METRICS_INPUT_DIR`                                                 | Private directory shared with the [textfile exporter](../observability/README.md)                                                                       |
| `DATABASE_URL`                                                      | Nightly only. Direct PostgreSQL URL with a read-only dump login, verified TLS and access to all tables. No pooler or password query parameter           |

Keep the existing `MC_HOST_vault` name. Use an HTTPS origin with percent-encoded access ID and
secret in the user information, without a path, query or fragment. Pre-create the private bucket.
The [client](archive.mjs) passes credentials only through a restricted child environment.
Test authenticated listing, upload, download, single-object deletion and read-only recovery
on a disposable bucket with the intended provider before scheduling. Do not point the rehearsal
at a production bucket. The archive format and encryption keys are unchanged.

Nightly at 01:15 UTC the [archive command](archive.mjs) exports a repeatable-read snapshot and runs
[`pg_dump --format=custom` with that snapshot](https://www.postgresql.org/docs/17/app-pgdump.html).
The authenticated header includes the capture time, object name and
seven aggregate counts. Only encrypted dump data leaves the job. Keep a single custom archive below
the AES-GCM per-message limit (use 60 GiB as an operational ceiling). Revisit the format before reaching it.
**Launch requirement · Q74.** Keep one encrypted full backup per day for the current
and previous 29 UTC dates. Discontinue monthly full backups. The current successful
nightly restore still triggers retention of an additional monthly selection covering
the current and previous 11 UTC months. Overlap uses one object. Complete
[RET-12](../../docs/agents/production/launch-remediation.md#ret-12) before launch.
Verify lifecycle expiry within 30 days for stale dumps, versions and failed uploads
even if jobs stop. Check preflight and provider copies separately. Monitor missing
daily captures and failed pruning independently of the verification timestamp.

Both jobs download the newest object. The [verifier](verify.mjs) authenticates it before invoking
`pg_restore` on a fresh PostgreSQL instance on a new internal network. It compares exact snapshot counts,
all migration hashes and timestamps, and enabled row triggers. It verifies and replays the journal, runs
both bundled rebuilds, checks readiness and up to three idea details, and rechecks the watermark. Seed
at least one public idea for the smoke test. The scratch database and transfer volume are discarded.
The [host job](job.mjs) atomically publishes the **capture** timestamp only after success. Nightly verification
keeps the 26-hour alert useful. Sunday's 07:15 independent drill also runs the synthetic outage test first
so there is always a known post-backup erasure. Record three consecutive successful weekly runs before launch.

## Recovery gate

Fence the old primary, all writers and worker processes. Keep the recovery network closed to traffic
and outbound delivery. Restore into a new isolated target using PITR and a verified transaction
boundary. For the logical fallback use the matching tools and authenticated object, never a partial file.
The automated drill always destroys its scratch database. For actual recovery, retain a separate private
destination, validate counts and guards against the recovery point, then run in the matching image with
`DATABASE_URL` set **only** to the isolated destination and both journal mounts read-only.

```sh
node apps/api/dist/erasure-journal.js replay
node apps/api/dist/rebuild-metrics.js
node apps/api/dist/rebuild-search.js
node apps/api/dist/erasure-journal.js verify
```

**Additional launch gate.** The commands above do not check every private deadline.
After replay and before rebuilding, require the [expiry and invalidation checks](../../docs/agents/production/launch-remediation.md#ret-12)
using current time and independent evidence. Repeat the checks immediately before
reopening. Keep workers, mail and traffic fenced if expired private records, stale
credentials or invalidated links could return. This gate still requires implementation.

Require the same verified watermark, no restored deleted credentials and no gaps. Smoke-test privately with
`JOBS_MODE=off`, `/readyz`, `/v1/ideas?limit=3` and each sampled detail. Repeat verification before
admission. Any uncertainty, a changed watermark or a failed check keeps the service isolated. Record the
last recovered commit, loss window and elapsed time. Only the owner can authorise a production cutover.

## Rehearse locally or in CI

`node deploy/recovery/rehearse.mjs ipx-recovery:reviewed` creates disposable volumes and private Docker
networks. It uses generated credentials, fictional accounts and a private authenticated S3 server.
It checks that invalid credentials and unavailable tools leave objects intact. It takes a physical base
backup and an encrypted custom dump, records a committed marker, erases a contributor, commits another
marker and waits for archival. The original database and data volume are removed before replay.
The [inclusive transaction target](https://www.postgresql.org/docs/17/runtime-config-wal.html)
includes only the first marker. Both restores require the original watermark, one deletion
activity, an anonymised contributor, absent credentials and zero additional erasures on retry.
Retention must delete the seeded expired object and preserve the verified capture. A corrupted
download, missing receipt and missing journal entry must each fail without publishing a metric. The temporary metric
directory has no connection to real monitoring.
