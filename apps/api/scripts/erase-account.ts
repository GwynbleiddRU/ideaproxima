import "../src/load-env";
import { z } from "zod";
import { uniformWeights } from "@ideaproxima/domain";
import { loadConfig } from "../src/config";
import { openDatabase } from "../src/db/client";
import { eraseAccount } from "../src/modules/identity/erasure";
import { configuredJournal } from "../src/modules/identity/erasure-journal";

const personId = z.uuid().parse(process.argv[2]).toLowerCase();
const database = await openDatabase(loadConfig().db.url);
try {
  await eraseAccount(
    { db: database.db, actor: null, weights: uniformWeights, erasureJournal: configuredJournal() },
    personId,
    "operator",
  );
} finally {
  await database.close();
}
