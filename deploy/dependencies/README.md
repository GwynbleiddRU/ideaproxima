# Dependency checks on the private release host

[Q76 deadlines](../../docs/agents/production/launch-risks.md#dependency-deadlines) ·
[Release runbook](../README.md#roll-out-an-approved-release) ·
[Monitoring](../observability/README.md#operator-inputs)

## Setup after authorization

Use a dedicated clean checkout at the scanned revision, Node ≥ 22.19, npm,
Git, tar and the release Docker daemon. Keep the approved image locally by
registry digest. Use the same host clock in UTC for scans and release.
The scanner never runs the target image. Keep scans, reviews and releases
serialized and back up the ledger with the other private operator records.

Create a mode 0700 directory for `Q76_STATE_DIR` outside the repository.
Only the owner and approved release identity may write here. Provide the
same path in the release environment. Keep the separate monitoring textfile
directory readable by the operator-inputs exporter. In the scanner-only
mode 0600 file `/etc/ideaproxima/dependencies.env` set these variables.

- `Q76_STATE_DIR` points to the durable private ledger directory.
- `METRICS_INPUT_DIR` points to the existing textfile directory.
- `DEPENDENCY_IMAGE` names the monitored image by digest.
- Optional `Q76_GITHUB_TOKEN` authenticates public advisory reads to
  avoid shared anonymous quotas. Give it no write permissions. Never pass
  production application credentials into the scan.

Run from the root of the matching checkout. Initialize **once**. On a
missing ledger restore its protected copy. Never reinitialize to get past
a failed check. The exclusive lock also blocks release after an interrupted
write. Confirm the writer stopped, preserve the files, inspect the last
receipt and clear a stale lock only under authorized recovery procedures.

```sh
node --env-file=/etc/ideaproxima/dependencies.env deploy/dependencies/run.mjs init
node --env-file=/etc/ideaproxima/dependencies.env deploy/dependencies/run.mjs scan
node --env-file=/etc/ideaproxima/dependencies.env deploy/dependencies/run.mjs gate
```

Install the [twice-daily schedule](crontab) on the private host after
approval. Monitor nonzero exits independently. The [origin rules](../alerts/origin.yml)
detect missing, failed, future and 24-hour-old receipts even when cron
stops. The private ledger uses Unix milliseconds. The exporter sees only
counts, status and timestamps in seconds. A failed source blocks release.
Investigate the failed source names in `ledger.json`, including API rate
limits, connectivity, time skew, Trivy database access and missing images.

## What to review

The [scanner](scan.mjs) checks the full npm lock including dev tooling,
the annotated versions of pinned Actions against the [GitHub advisory API](https://docs.github.com/en/rest/security-advisories/global-advisories),
and OS and Node packages in the exact Docker archive with the CI Trivy pin.
Confirm each workflow version comment matches the reviewed action SHA.
CVE matches in the [CISA catalog](https://www.cisa.gov/sites/default/files/feeds/known_exploited_vulnerabilities.json)
trigger critical priority. Missing IDs and unpublished exploitation still
require operator intelligence. Report incidents immediately between scans.

Review `cases` by advisory ID and package. Repeated sightings retain the
earliest notice and strongest priority. The scanner records first detection
and computes a provisional date from notice. Verify first affected use
against lock, workflow or image history. Check upstream disclosure in case
it predates database publication. A new case blocks release until triaged.
Earlier evidence can shorten the established deadline. Review open cases
weekly, routine patches monthly and supported versions and pins quarterly.

Use a private JSON file per review. Identify the case by its exact
`id` and `component`. Enter dates as UTC timestamps ending in `Z`.
The example below is synthetic. Omit optional fields that do not apply.

```json
{
  "id": "GHSA-test-case-0001",
  "component": "fixture",
  "firstUse": "2027-01-01T10:00:00Z",
  "notice": "2027-01-02T09:00:00Z",
  "exposure": "build",
  "mitigation": "Private incident record 123"
}
```

```sh
node --env-file=/etc/ideaproxima/dependencies.env deploy/dependencies/run.mjs review /private/review.json
```

**Active exploitation.** Immediately isolate the affected path under the
approved incident procedure and page the owner 24/7. Submit the same
review with `"exploited": true` even for a low severity case. The command
also accepts a newly reported incident with exposure. Never wait for the
next scan, the exporter or a busy lock to contain or contact the owner.
Keep repair work running. The Q32 receiver owns authenticated acknowledgement
and backup contact at 30 minutes from first dispatch without acknowledgement.
Webhook delivery alone proves neither. No automated cutover or destructive
action is authorized. If a fix is unavailable, isolate, escalate and keep
the case open. A review can persist successfully and still return nonzero
because release is blocked.

**Repair.** Rescan the repaired candidate separately. Submit the same
identifiers and a `repair` object containing `revision` (the full candidate
commit) and `tests` (a private regression evidence reference). A missing
finding alone never closes a case. Validate the reference during review.
Missing patches, high or critical priority, known regressions, missing
proof and deadlines reached block release. Earlier deadlines survive
downgrades and reappearance. No exceptions or clock resets.

## Before and after rollout

Before release use a clean checkout and local image matching the approved
revision, then rerun `scan` and `gate` with that digest as the last argument.
The production script checks the dated backlog, scan age, commit, image ID
and digest before packaging and again before backup. The release checkout
must match the candidate. Keep the prior compliant deployment on refusal.
Coordinate the scheduled scanner with this window so it cannot replace
the candidate receipt. Rollback during a failed rollout remains available.

Only after successful smoke checks and owner verification, record the
rollout using `rollout /private/rollout.json` in place of `review /private/review.json`.
Supply the deployed `image` by digest and a `receipt` reference to the
verified deployment record. This is a separate operator attestation. Update
the scheduled checkout and image together to monitor the serving version.
Record failures privately. Never send advisory details or secrets to public logs.
