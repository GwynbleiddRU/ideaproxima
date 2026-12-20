import { rebuildRankings } from "../src/modules/metrics/rankings";
// Recomputes every derived metric from raw facts. Run after changing the metrics algorithm, or any time to prove
// that derived data is disposable. Uses the baseline (uniform) weight policy.
import "../src/load-env";
import { uniformWeights } from "@ideaproxima/domain";
import { loadConfig } from "../src/config";
import { openDatabase } from "../src/db/client";
import { rebuildAllIdeaMetrics } from "../src/modules/metrics/service";

const config = loadConfig();
const database = await openDatabase(config.db.url);
await database.migrate();
const ctx = { db: database.db, actor: null, weights: uniformWeights, moderation: config.moderation };
const n = await rebuildAllIdeaMetrics(ctx);
await rebuildRankings(ctx);
await database.close();
console.info(`Rebuilt metrics for ${n} ideas.`);
