import "../src/load-env";
import { uniformWeights } from "@ideaproxima/domain";
import { loadConfig } from "../src/config";
import { openDatabase } from "../src/db/client";
import { rebuildSearch } from "../src/modules/search/indexing";

const database = await openDatabase(loadConfig().db.url);
try {
  await database.migrate();
  const n = await rebuildSearch({ db: database.db, actor: null, weights: uniformWeights });
  console.info(`Rebuilt search for ${n} subjects.`);
} finally {
  await database.close();
}
