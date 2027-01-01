# Release on one host

[Operations guide](../docs/developer/operations.md) · [Production Compose](compose.production.yml) ·
[Manual workflow](../.github/workflows/release.yml) · [CI](../.github/workflows/ci.yml) ·
[Monitoring and uptime](observability/README.md) · [Backups and recovery](recovery/README.md) ·
[Edge and shared cache](edge.md) · [Secret rotation](secret-rotation.md)

The reference host runs Caddy, one API, one dedicated worker and two private model servers.
The database is external. Only Caddy publishes ports (TCP 80 and 443, UDP 443). Expect a short interruption
when Compose replaces the single API. Do not scale this file in place. A larger installation needs a
load balancer that drains one instance at a time and waits for its replacement's `/readyz`.

## Before the first release

1. Obtain owner approval for the providers, publication and deployment. Verify reachability from the target
   countries. Prepare a Linux host with Docker Engine, the integrated Docker builder, Compose supporting
   `--wait` and `!override`, Node ≥ 22.19, tar with gzip support, encrypted persistent Docker storage
   and space for dumps, images and one temporary Docker save archive on private encrypted storage.
   Provision managed or self-managed PostgreSQL 17 with UTF8 and ICU or built-in `C.UTF-8`.
   Verify automated maintenance, security and at least 14 days of point-in-time recovery
   under [DB-01](../docs/agents/production/launch-remediation.md#db-01).
   Provision the [journal and backup jobs](recovery/README.md) before rollout. On first installation
   apply the release migrations and initialise the journal before starting workers.
   Verify the database role can migrate, seed, dump all tables and run the application.
2. Point the site's DNS to the host. Caddy terminates HTTPS and replaces the API's client address header
   with the socket peer. Keep the public origin reachable from the host for smoke tests. Follow the
   [edge requirements](edge.md) before enabling a CDN. Cache only versioned static assets at launch.
   Recreate Caddy after changing its mounted Caddyfile. The admin listener is disabled.
3. Put the approved models in an absolute directory on the host. Verify both files against
   [the manifest](../models/manifest.json) with `npm run models:verify` before provisioning.
   Each server also verifies its file on startup. Of the application processes, only the worker joins their network.
   Both application processes use shadow mode. No automatic hiding is enabled.
4. Materialize [the environment template](.env.example) from the secret store at
   `/etc/ideaproxima/release.env`, readable only by the release identity. Omit unused keys, quote values
   containing `#` and encode reserved characters in credentials inside URLs. Keep the encryption and
   signing keys stable. Provide a verified SMTP sender and test delivery. Keep registry read credentials
   in Docker's credential helper. Never print resolved Compose configuration or container environments.
5. Protect `main`, version tags and the `production` environment. Require owner review. Use a dedicated
   Linux runner labelled `ideaproxima-release` on the host with a persistent work directory for the Caddyfile.
   Restrict its runner group to the reviewed release workflow on protected main. Anyone with access to
   the Docker daemon controls the host. Do not register this runner where pull requests or other untrusted
   workflows could use it. If runner isolation is unavailable, run the reviewed command directly on the host.

## Publish and release

**Public build prerequisite.** [Q81 and WEB-01](../docs/agents/production/launch-remediation.md#web-01)
require original frontend source and source maps to stay private. Use
`npm run dev` on loopback for original-source breakpoints. Keep the dev
server, build stage, caches and any diagnostic builds private. Distribute
only the reviewed runtime image. The [build check](../apps/web/check-dist.mjs)
also runs for ordinary local builds. Verify the [CI archive](scan-image.sh)
with `node deploy/check-web-image.mjs /path/to/candidate.tar` from the full
checkout before upload. This reads each Docker layer, including files
hidden by later changes. It targets the frontend, excluding server-side
debug files. Unsupported archives and tar reads above 128 MiB fail closed.

**Older images.** [The two previously published builds](../docs/agents/production/10-deployment-and-operations.md#web-01)
contain source maps. Do not deploy, promote by tag or use them as fallback.
Keep the last compliant digest on failure. If none exists, keep traffic closed
and rehearse a clean baseline and successor privately. An unsafe active
base needs a separately approved replacement plan. Never bypass preflight
or try to erase a layer by deleting files in the next one.

For routine releases at launch, give advance notice and schedule the change during a
low-traffic period. [Q16](../docs/agents/production/launch-owner-decisions.md) allows up to
five minutes of actual interruption per release. Verify the [staging timing evidence](../docs/agents/production/launch-remediation.md#rel-01)
before scheduling. Monitor public access throughout the rollout and any rollback.

CI builds the candidate once with the commit in `APP_COMMIT` and browser telemetry. On a main push,
only after all checks pass, the publish job loads that tested image and pushes `ghcr.io/<owner>/<repo>:<sha>`
using the workflow token. A subsequent `v1.2.3` style tag aliases the published SHA. Keep package access
private unless publication is approved. A replacement registry must preserve the tested image by digest.
Mirror the SHA and version tags and set the environment variable `IMAGE_REPOSITORY` in GitHub Actions
to the mirror's repository path without a scheme or tag.

### Verify the published image and SBOM

The [publisher](publish.mjs) checks the Trivy image ID against the saved
configuration and checks the revision label before pushing. It attaches the
CycloneDX file to Docker's returned digest, then fetches the attachment and
its contents from GHCR. Registry command failures have four bounded retries.
An identity mismatch fails immediately. The final `Verified publication`
line records the image, attachment manifest and SBOM file digests separately.

On an independent Docker host, use the reviewed commit and the two **manifest**
digests from that receipt. For a private package set `DOCKER_CONFIG` to an
isolated Docker configuration with read access. Avoid writing credentials
to the checkout. The verifier only needs Node ≥ 22.19 and Docker.

```sh
node deploy/publish.mjs verify "$IMAGE_REPOSITORY" "$SHA" "$IMAGE_DIGEST" "$ATTACHMENT_DIGEST"
docker pull "$IMAGE_REPOSITORY@$IMAGE_DIGEST"
docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$IMAGE_REPOSITORY@$IMAGE_DIGEST"
```

Require the exact SHA, matching Linux amd64 configuration, nonempty component
list and the original SBOM file checksum. The Actions ZIP checksum is separate.
If publication alone fails, first check the job permissions, package access
and tested artifact expiry. Retry only the failed publication against the
same artifact while available. Do not deploy from a partial push.

### Roll out an approved release

Follow the [Q76 runbook](dependencies/README.md) first. Use a matching clean
checkout, scan the exact approved image locally and set `Q76_STATE_DIR`
in the release environment. The production preflight checks the private
ledger before packaging and again before backup. A missing, incomplete,
stale or mismatched receipt blocks the change. After verified rollout
record the [deployment receipt](dependencies/README.md#before-and-after-rollout).

Review the migration diff against the **currently deployed** release, especially if skipping commits.
Confirm [expand, migrate, contract](../docs/developer/developer-guide.md#change-the-database-schema)
and compatible job payloads. Keep host settings and infrastructure changes separate from application
rollouts. In Actions choose **Release**, select `main` and enter the reviewed SHA or version.
The workflow serializes runs. The equivalent host invocation from the reviewed checkout is

```sh
node --env-file=/etc/ideaproxima/release.env deploy/release.mjs "$IMAGE_REPOSITORY" "$TAG"
```

Never run two releases concurrently. [release.mjs](release.mjs) performs these steps.

1. Pull the tag and record its digest. Identify the running API's original image from its label.
   [Check both originals](check-web-image.mjs) before packaging. [Package](Dockerfile.release)
   the new build with the previous build's hashed assets and prepare the reverse pair locally.
   Inspect both results before backup, migration or rollout. Only original, digest-tagged inputs are used. A skipped CI build or older
   combined layer cannot add a third generation. Keep the active base image and its tag on the host.
2. Run `pg_dump -Fc` to the project's private `dumps` volume and check the archive listing before renaming.
   Failure stops deployment. This is a local preflight copy. Listing does **not** prove recoverability.
   Restrict access and install the [hourly preflight retention job](preflight-retention.crontab)
   on the release host once the dump volume exists. It removes release files after 30 days, including abandoned
   partial files. Use the [retention runbook](../docs/developer/runbooks/retention.md) to verify it.
   Use the [verified off-site backups](recovery/README.md)
   for recovery. Never restore a dump directly into a live service.
3. Wait for the model servers. Run `migrate.js` then `seed.js` once. Roll the worker and wait for its
   private metrics check. Replace the API and wait for `/readyz`. Start or reconcile Caddy.
4. Through the public origin check readiness, liveness, database health, API version, idea list, HTML,
   the expected JavaScript entry and a 404 for `/metrics`. Require uncached GET and HEAD 404s for the
   entry map and a previously published map at both API and edge. Inside the worker verify recent completions of
   session purge, job purge and metric reconciliation. Demo writes run only in the isolated rehearsal.
5. If migration, seed, rollout or smoke fails, restart the previous worker and API, including the candidate's
   chunks. Repeat readiness and smoke checks. The workflow stays red even when rollback succeeds.
   On first installation there is no fallback, so a failed application is stopped and removed.

## After a failure

Check for `Rollback verified` and compare the reported source digest. Leave the database in place.
The rollback API may accept exactly the candidate's newer migration timestamp and hash while still
requiring its own bundled migration. A normal release clears that exception. Ship the fix with the
already applied migrations unchanged. Never run a down migration, edit the ledger or disable a guard.
If rollback fails or execution is interrupted, keep traffic off unhealthy instances, preserve images
and volumes, inspect the last successful stage privately and reconcile the running revisions and
database journal before retrying. Automatic rollback covers application images, not host configuration,
a database outage or a killed runner.

## Rehearse locally

Use a machine with npm dependencies, Chromium for the pinned Playwright version and Docker.
Run from the root of a clean checkout in a POSIX shell. Choose an unused `APP_PORT` (default 33333).

```sh
docker build --build-arg APP_COMMIT=0000000000000000000000000000000000000000 -t ipx-smoke33:previous .
docker build --build-arg APP_COMMIT="$(git rev-parse HEAD)" -t ipx-smoke33:candidate .
node deploy/rehearse.mjs
```

The [rehearsal](rehearse.mjs) uses a unique project, random keys, a loopback Caddy listener and
[an overlay](compose.ci.yml) with temporary PostgreSQL and inference stand-ins. It calls the same
release function using local images. It verifies private ports, a seeded read, HTML caching, lazy
navigation from existing tabs and exactly one reload on repeated chunk 404s. The final image adds a
fixture-only migration and breaks the HTML root. Expect an intentional smoke failure, verified rollback
and exit zero. The test removes its own containers and volumes. No live credentials are needed.
