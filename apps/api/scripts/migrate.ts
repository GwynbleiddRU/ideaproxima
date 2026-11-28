// Applies pending SQL migrations from ./drizzle to DATABASE_URL. Safe to run repeatedly.
import "../src/load-env";
import { uniformWeights } from "@ideaproxima/domain";
import { rebuildSearch } from "../src/modules/search/indexing";
import { loadConfig } from "../src/config";
import { openDatabase } from "../src/db/client";

const database = await openDatabase(loadConfig().db.url);
try {
  await database.migrate();
  await rebuildSearch({ db: database.db, actor: null, weights: uniformWeights }, "missing");
} finally {
  await database.close();
}
console.info(`Migrations applied (${database.driver}).`);
