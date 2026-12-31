#!/usr/bin/env bash
set -euo pipefail

scanner=aquasec/trivy@sha256:bcc376de8d77cfe086a917230e818dc9f8528e3c852f7b1aff648949b6258d1c
image=$1
output=$2
mkdir -p "$output"
output=$(cd "$output" && pwd)
docker save "$image" -o "$output/candidate.tar"

scan() {
  docker run --rm -v "$output:/scan" "$scanner" image --no-progress --input /scan/candidate.tar "$@"
}

# Secret matches and image layer details stay out of build logs.
if ! scan --scanners secret --exit-code 1 --quiet >/dev/null; then
  echo "Image secret scan failed" >&2
  exit 1
fi
scan --scanners vuln --severity HIGH,CRITICAL --exit-code 1
scan --format cyclonedx --output /scan/sbom.cdx.json
# Inspect the very same archive after all scans, before CI can upload it.
node deploy/check-web-image.mjs "$output/candidate.tar"
