import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import { open, readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

// Both directories require durable create-exclusive semantics. Never replace a
// record on retry. A partial write or an unacknowledged intent blocks recovery.
async function persist(directory: string, name: string, data: Buffer) {
  const path = join(directory, name);
  try {
    const file = await open(path, "wx", 0o600);
    try {
      await file.writeFile(data);
      await file.sync();
    } finally {
      await file.close();
    }
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
  }
  const dir = await open(directory, "r");
  try {
    await dir.sync();
  } finally {
    await dir.close();
  }
  return readFile(path);
}

export class ErasureJournal {
  constructor(
    private entries: string,
    private receipts: string,
    private key: Buffer,
  ) {
    if (key.length !== 32 || !entries || !receipts || entries === receipts)
      throw new Error("Invalid erasure journal settings");
  }

  private mac(label: string, value: string | Buffer) {
    return createHmac("sha256", this.key).update(label).update(value).digest();
  }

  private name(id: string) {
    return this.mac("entry:", id).toString("hex");
  }

  private decrypt(data: Buffer) {
    const cipher = createDecipheriv("aes-256-gcm", this.mac("encryption", ""), data.subarray(0, 12));
    cipher.setAuthTag(data.subarray(12, 28));
    return z.uuid().parse(Buffer.concat([cipher.update(data.subarray(28)), cipher.final()]).toString());
  }

  // Provision explicitly, including on an empty installation. A missing mount
  // must never look like a deployment with no deletions.
  async initialize() {
    for (const dir of [this.entries, this.receipts]) {
      const expected = this.mac("journal-v1", dir === this.entries ? "entries" : "receipts");
      if (!(await persist(dir, "anchor", expected)).equals(expected)) throw new Error("Wrong journal");
    }
  }

  private async anchors() {
    for (const dir of [this.entries, this.receipts]) {
      const expected = this.mac("journal-v1", dir === this.entries ? "entries" : "receipts");
      if (!(await readFile(join(dir, "anchor"))).equals(expected)) throw new Error("Wrong journal");
    }
  }

  async prepare(id: string) {
    await this.anchors();
    const iv = randomBytes(12);
    const cipher = createCipheriv("aes-256-gcm", this.mac("encryption", ""), iv);
    const body = Buffer.concat([cipher.update(id), cipher.final()]);
    const stored = await persist(this.entries, this.name(id), Buffer.concat([iv, cipher.getAuthTag(), body]));
    if (this.decrypt(stored) !== id) throw new Error("Journal conflict");
  }

  async acknowledge(id: string) {
    const name = this.name(id);
    const record = await readFile(join(this.entries, name));
    if (this.decrypt(record) !== id) throw new Error("Journal conflict");
    const ack = this.mac("committed:", record);
    if (!(await persist(this.receipts, name, ack)).equals(ack)) throw new Error("Receipt conflict");
  }

  // Watermark the entire acknowledged set. Commit order can differ from both
  // erased_at and prepare order, so a timestamp or a maximum ID is insufficient.
  async verified() {
    await this.anchors();
    const names = async (dir: string) => (await readdir(dir)).filter((n) => n !== "anchor").sort();
    const acknowledged = await names(this.receipts);
    const entries = await names(this.entries);
    if (entries.length !== acknowledged.length) throw new Error("Incomplete erasure journal");
    const ids = new Set<string>();
    const digest = createHash("sha256");
    for (const [i, name] of entries.entries()) {
      if (name !== acknowledged[i] || !/^[a-f0-9]{64}$/.test(name)) throw new Error("Journal gap");
      const record = await readFile(join(this.entries, name));
      const id = this.decrypt(record);
      const ack = await readFile(join(this.receipts, name));
      if (this.name(id) !== name || !this.mac("committed:", record).equals(ack))
        throw new Error("Invalid erasure receipt");
      ids.add(id);
      digest.update(ack);
    }
    return { ids, watermark: digest.digest("hex") };
  }
}

export function configuredJournal() {
  const { ERASURE_JOURNAL_DIR, ERASURE_RECEIPT_DIR, ERASURE_JOURNAL_KEY } = process.env;
  if (!ERASURE_JOURNAL_DIR && !ERASURE_RECEIPT_DIR && !ERASURE_JOURNAL_KEY) {
    if (process.env.NODE_ENV === "production" && process.env.LOCAL_ERASURES_ONLY !== "true")
      throw new Error("External erasure journal required");
    return undefined;
  }
  return new ErasureJournal(
    ERASURE_JOURNAL_DIR ?? "",
    ERASURE_RECEIPT_DIR ?? "",
    Buffer.from(ERASURE_JOURNAL_KEY ?? "", "base64"),
  );
}
