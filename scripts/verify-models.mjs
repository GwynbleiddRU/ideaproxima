/* global URL, Buffer, process, fetch, AbortSignal, console */
import { createHash } from "node:crypto";
import { open, readFile } from "node:fs/promises";

const directory = new URL("../models/", import.meta.url);
const { models } = JSON.parse(await readFile(new URL("manifest.json", directory), "utf8"));
for (const model of models) {
  const file = await open(new URL(model.file, directory));
  try {
    const hash = createHash("sha256");
    for await (const part of file.createReadStream({ autoClose: false })) hash.update(part);
    if ((await file.stat()).size !== model.bytes || hash.digest("hex") !== model.sha256)
      throw new Error(model.file + " differs from the verified conversion");

    // The full-file hash pins this metadata offset. Check the GGUF key, type and length too.
    const key = Buffer.from("tokenizer.chat_template");
    const record = Buffer.alloc(key.length + 12 + model.templateBytes);
    await file.read(record, 0, record.length, model.templateKeyOffset);
    const template = record.subarray(key.length + 12);
    if (
      !record.subarray(0, key.length).equals(key) ||
      record.readUInt32LE(key.length) !== 8 ||
      record.readBigUInt64LE(key.length + 4) !== BigInt(template.length) ||
      createHash("sha256").update(template).digest("hex") !== model.templateSha256
    )
      throw new Error(model.file + " has an unexpected GGUF template");
    if (process.argv.includes("--upstream")) {
      const response = await fetch(model.tokenizerConfig, { signal: AbortSignal.timeout(30000) });
      if (!response.ok || !template.equals(Buffer.from((await response.json()).chat_template)))
        throw new Error(model.file + " differs from the official chat template");
    }
    console.info(model.file, model.sha256, "template", model.templateSha256);
  } finally {
    await file.close();
  }
}
