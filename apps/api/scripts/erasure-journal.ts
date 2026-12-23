import "../src/load-env";
import { uniformWeights } from "@ideaproxima/domain";
import { inArray, sql } from "drizzle-orm";
import { accounts } from "../src/db/schema";
import { openDatabase, queryRows } from "../src/db/client";
import { configuredJournal } from "../src/modules/identity/erasure-journal";
import { eraseAccount } from "../src/modules/identity/erasure";

const journal = configuredJournal();
if (!journal || !process.env.DATABASE_URL) throw new Error("Missing journal or database");
const command = process.argv[2];
const database = await openDatabase(process.env.DATABASE_URL);
const ctx = { db: database.db, actor: null, weights: uniformWeights };
try {
  // Bootstrap once on a quiescent, authoritative primary. Never initialise from a restore.
  const logged = await queryRows<{ id: string }>(ctx.db, sql`select e.person_id as id from erasure_log e`);
  if (command === "init") {
    await journal.initialize();
    for (const { id } of logged) {
      await journal.prepare(id);
      await journal.acknowledge(id);
    }
  } else if (command !== "replay" && command !== "verify") throw new Error("Unknown journal command");

  const { ids, watermark } = await journal.verified();
  if (logged.some(({ id }) => !ids.has(id))) throw new Error("Missing external erasure");
  let replayed = 0;
  // A journal entry can predate the backup, or belong to an account created
  // after it. Only restored credentials require the domain transaction.
  const people = [...ids];
  for (let offset = 0; offset < people.length; offset += 500) {
    const batch = people.slice(offset, offset + 500);
    const active = () =>
      ctx.db.select({ id: accounts.personId }).from(accounts).where(inArray(accounts.personId, batch));
    const restored = await active();
    if (restored.length && command !== "replay") throw new Error("Restored credentials still active");
    for (const { id } of restored) {
      await eraseAccount(ctx, id, "operator");
      replayed++;
    }
    if (restored.length && (await active()).length) throw new Error("Erasure replay failed");
  }
  if ((await journal.verified()).watermark !== watermark) throw new Error("Journal advanced during recovery");
  console.info(JSON.stringify({ acknowledged: ids.size, watermark, replayed }));
} finally {
  await database.close();
}
