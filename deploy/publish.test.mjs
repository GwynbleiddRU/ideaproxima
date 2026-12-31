import assert from "node:assert/strict";
import { Buffer } from "node:buffer";
import { createHash } from "node:crypto";
import { test } from "node:test";
import { checkBom, registry, verify } from "./publish.mjs";

const hash = (bytes) => "sha256:" + createHash("sha256").update(bytes).digest("hex");
const image = "ghcr.io/example/project";
const revision = "a".repeat(40);
const subject = hash("image index");
const config = hash("config");
const media = "application/vnd.cyclonedx+json";
const document = {
  bomFormat: "CycloneDX",
  components: [{ name: "test" }],
  metadata: {
    component: {
      properties: [
        { name: "aquasecurity:trivy:Labels:org.opencontainers.image.revision", value: revision },
        { name: "aquasecurity:trivy:ImageID", value: config },
      ],
    },
  },
};
const bytes = Buffer.from(JSON.stringify(document));
const expected = hash(bytes);

function read({ target = subject, tag = subject, body = bytes, platform = config, layer = expected } = {}) {
  const manifest = JSON.stringify({
    artifactType: media,
    subject: { digest: target },
    layers: [{ mediaType: media, digest: layer, size: bytes.length }],
  });
  const attachment = hash(manifest);
  return verify({ image, revision, subject, attachment, expected }, (...args) => {
    if (args[0] === "resolve") {
      assert.equal(args[1], image + ":" + revision);
      return tag;
    }
    if (args[0] === "blob") {
      assert.equal(args.at(-1), image + "@" + expected);
      return body;
    }
    if (args.includes("--platform")) {
      assert.equal(args.at(-1), image + "@" + subject);
      return JSON.stringify({ config: { digest: platform } });
    }
    assert.equal(args.at(-1), image + "@" + attachment);
    return manifest;
  });
}

test("the commit tag, subject, Linux configuration and CycloneDX bytes agree", async () => {
  assert.equal((await read()).checksum, expected);
  const other = hash("substitution");
  for (const change of [
    { target: other },
    { tag: other },
    { platform: other },
    { layer: other },
    { body: Buffer.from(bytes.toString().replace("test", "fake")) },
  ])
    await assert.rejects(read(change), assert.AssertionError);
  assert.throws(() => checkBom(bytes, "b".repeat(40)));
  assert.throws(() => checkBom(JSON.stringify({ ...document, components: [] }), revision));
});

test("registry errors can recover, persistent failures stop publication", async () => {
  let attempts = 0;
  const waits = [];
  const wait = (ms) => waits.push(ms);
  const result = await registry(() => {
    if (++attempts < 3) throw new Error("not found");
    return subject;
  }, wait);
  assert.equal(result, subject);
  assert.deepEqual(waits, [5000, 15000]);
  attempts = 0;
  await assert.rejects(
    registry(() => {
      attempts++;
      throw new Error("denied");
    }, wait),
    /denied/,
  );
  assert.equal(attempts, 5);
});
