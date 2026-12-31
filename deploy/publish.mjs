// Publish only the candidate exported by the stack job. The read-only mode
// also works from an independent Docker host with no candidate files.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import console from "node:console";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import process from "node:process";
import { setTimeout as delay } from "node:timers/promises";

const orasImage =
  "ghcr.io/oras-project/oras@sha256:46c55ba0eac848ade573594ef23fa5b1784227f151dab6eac38de2afd0b9c382";
const media = "application/vnd.cyclonedx+json";
const digest = /^sha256:[a-f0-9]{64}$/;
const hash = (bytes) => "sha256:" + createHash("sha256").update(bytes).digest("hex");
const docker = (...args) => execFileSync("docker", args, { timeout: 300_000, maxBuffer: 32 * 1024 * 1024 });

// GHCR can accept layers before the manifest, tag or referrers become readable.
// Only retry registry operations. Never retry an identity or content mismatch.
export async function registry(operation, wait = delay) {
  for (const seconds of [5, 15, 30, 60, 0]) {
    try {
      return await operation();
    } catch (error) {
      if (!seconds) throw error;
      console.warn("Registry operation failed, retrying in", seconds, "seconds");
      await wait(seconds * 1000);
    }
  }
}

export function checkBom(bytes, revision) {
  const bom = JSON.parse(bytes);
  assert.equal(bom.bomFormat, "CycloneDX");
  assert.ok(Array.isArray(bom.components) && bom.components.length > 0, "Empty SBOM");
  const property = (key) =>
    bom.metadata.component.properties.find((p) => p.name === "aquasecurity:trivy:" + key)?.value;
  assert.equal(property("Labels:org.opencontainers.image.revision"), revision);
  const config = property("ImageID");
  assert.match(config, digest);
  return { config, components: bom.components.length, checksum: hash(bytes) };
}

export async function verify({ image, revision, subject, attachment, expected }, oras) {
  assert.match(subject, digest);
  assert.match(attachment, digest);
  const ref = image + "@" + subject;
  const raw = await oras("manifest", "fetch", image + "@" + attachment);
  assert.equal(hash(raw), attachment, "Attachment digest mismatch");
  const manifest = JSON.parse(raw);
  assert.equal(manifest.subject.digest, subject);
  assert.equal(manifest.artifactType, media);
  assert.equal(manifest.layers.length, 1);
  const [layer] = manifest.layers;
  assert.equal(layer.mediaType, media);
  assert.match(layer.digest, digest);
  if (expected) assert.equal(layer.digest, expected);
  const bytes = await oras("blob", "fetch", "--output", "-", image + "@" + layer.digest);
  assert.equal(bytes.length, layer.size);
  const bom = checkBom(bytes, revision);
  assert.equal(bom.checksum, layer.digest);
  const platform = JSON.parse(await oras("manifest", "fetch", "--platform", "linux/amd64", ref));
  assert.equal(platform.config.digest, bom.config);
  assert.equal((await oras("resolve", image + ":" + revision)).toString().trim(), subject);
  return { image: ref, revision, attachment, ...bom };
}

async function main() {
  const [mode, image, revision, subject, attachment] = process.argv.slice(2);
  assert.match(image, /^ghcr\.io\/[a-z0-9_.-]+\/[a-z0-9_.-]+$/);
  assert.match(revision, /^[0-9a-f]{40}$/);
  const auth = process.env.DOCKER_CONFIG;
  const oras = (...args) =>
    registry(() =>
      docker(
        "run",
        "--rm",
        ...(auth ? ["-v", auth + ":/auth:ro"] : []),
        ...(args[0] === "attach" ? ["-v", process.cwd() + ":/work:ro", "-w", "/work"] : []),
        orasImage,
        ...args,
        ...(auth ? ["--registry-config", "/auth/config.json"] : []),
      ),
    );
  if (mode === "verify") return verify({ image, revision, subject, attachment }, oras);
  assert.equal(mode, "publish");
  assert.equal(process.env.GITHUB_REF, "refs/heads/main");
  assert.equal(revision, process.env.GITHUB_SHA);
  assert.ok(auth);
  const { checksum, config } = checkBom(readFileSync("sbom.cdx.json"), revision);
  const candidate = "ipx-smoke33:candidate";
  const entries = JSON.parse(execFileSync("tar", ["-xOf", "candidate.tar", "manifest.json"]));
  const entry = entries.find((item) => item.RepoTags?.includes(candidate));
  assert.ok(entry, "Candidate missing from tested archive");
  assert.match(entry.Config, /^(blobs\/sha256\/[a-f0-9]{64}|[a-f0-9]{64}\.json)$/);
  assert.equal(hash(execFileSync("tar", ["-xOf", "candidate.tar", entry.Config])), config);
  const tag = image + ":" + revision;
  docker("load", "-i", "candidate.tar");
  const label = docker(
    "image",
    "inspect",
    "--format",
    '{{index .Config.Labels "org.opencontainers.image.revision"}}',
    candidate,
  );
  assert.equal(label.toString().trim(), revision);
  docker("tag", candidate, tag);
  const pushed = await registry(() => docker("push", tag));
  const target = pushed.toString().match(/\bdigest: (sha256:[a-f0-9]{64})\b/)?.[1];
  assert.match(target, digest, "Missing Docker push digest");
  console.info("Pushed", image + "@" + target);
  const receipt = await oras(
    "attach",
    "--artifact-type",
    media,
    image + "@" + target,
    "sbom.cdx.json:" + media,
  );
  const sbom = receipt.toString().match(/^Digest:\s+(sha256:[a-f0-9]{64})\s*$/m)?.[1];
  assert.match(sbom, digest, "Missing ORAS attachment digest");
  console.info("Attached", sbom);
  return verify({ image, revision, subject: target, attachment: sbom, expected: checksum }, oras);
}

if (import.meta.main) console.info("Verified publication", JSON.stringify(await main()));
