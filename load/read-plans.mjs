// Run with node --import tsx against either revision, after its k6 run.
// A rollback-only fixture adds a short rebuttal chain where the growth seed has none.
import { Buffer } from "node:buffer";
import { URL } from "node:url";
import process from "node:process";
import { performance } from "node:perf_hooks";
import console from "node:console";
import postgres from "postgres";
import { drizzle } from "drizzle-orm/postgres-js";
import { sql } from "drizzle-orm";
import { uniformWeights, LENS_KEYS } from "@ideaproxima/domain";
import * as ideas from "../apps/api/src/modules/ideas/queries.ts";
import * as knowledge from "../apps/api/src/modules/knowledge/service.ts";
import * as graph from "../apps/api/src/modules/graph/service.ts";
import * as practice from "../apps/api/src/modules/practice/service.ts";
import * as signals from "../apps/api/src/modules/signals/service.ts";
import * as identity from "../apps/api/src/modules/identity/service.ts";
import * as catalog from "../apps/api/src/modules/catalog/service.ts";
import { ideasForArgument } from "../apps/api/src/modules/shared/targets.ts";
import { queryRows } from "../apps/api/src/db/client.ts";

const url = new URL(process.env.DATABASE_URL);
if (
  !["localhost", "127.0.0.1", "postgres"].includes(url.hostname) ||
  !/^\/ipx_load_step29(?:_after|_final)?$/.test(url.pathname)
)
  throw new Error("Use a Step 29 comparison copy.");
const after = typeof ideas.getIdeaViewer === "function";
const client = postgres(url.href, { max: 1, onnotice: () => {} });
let captured = [];
const db = drizzle(client, {
  logger: {
    logQuery(query, params) {
      captured.push({ query, params });
    },
  },
});
const rollback = new Error("Rollback measurement fixture");
try {
  await db.transaction(async (tx) => {
    const ctx = { db: tx, actor: null, weights: uniformWeights };
    const [idea] = await queryRows(tx, sql`select i.id,i.proposed_by from ideas i where i.slug='load-7920'`);
    const [claim] = await queryRows(
      tx,
      sql`select ic.claim_id as id from idea_claims ic where ic.idea_id=${idea.id} order by ic.position limit 1`,
    );
    const actor = { ...ctx, actor: { id: idea.proposed_by, role: "member", active: true } };
    const [person] = await queryRows(tx, sql`select p.handle from people p where p.id=${idea.proposed_by}`);
    let parent = null;
    for (let depth = 0; depth < 6; depth++) {
      const [row] = await queryRows(
        tx,
        sql`insert into arguments(idea_id,parent_argument_id,stance,title,body,author_id)
        values(${parent ? null : idea.id},${parent},'opposes','Comparison argument','Comparison reasoning',${idea.proposed_by})
        returning arguments.id`,
      );
      parent = row.id;
    }
    await tx.execute(sql`insert into arguments(parent_argument_id,stance,title,body,author_id)
      select ${parent},\'opposes\',\'Comparison reply\',\'Comparison reasoning\',${idea.proposed_by} from generate_series(1,125)`);
    await tx.execute(sql`insert into idea_relations(from_idea_id,to_idea_id,type,proposed_by)
      select i.id,${idea.id},'requires',${idea.proposed_by} from ideas i where i.id<>${idea.id} order by i.id limit 6`);
    if (after) await tx.execute(sql`delete from ranking_generations`);
    const explained = new Set();
    async function measure(label, run) {
      captured = [];
      const start = performance.now();
      const result = await run();
      const elapsed = performance.now() - start;
      const statements = captured;
      console.info(
        "\n## " +
          label +
          " | " +
          elapsed.toFixed(2) +
          " ms | " +
          statements.length +
          " statements | " +
          Buffer.byteLength(JSON.stringify(result) ?? "") +
          " response bytes",
      );
      for (const { query, params } of statements) {
        if (!/^\s*(select|with|insert into ranking_entries)/i.test(query) || explained.has(query)) continue;
        explained.add(query);
        // Explain the publication SELECT separately; its complete write is timed above.
        const insert = query.match(/^insert into ranking_entries [^)]+\)\s*/i);
        const planQuery = insert
          ? query.slice(insert[0].length).replace(/^select \$1,/i, "select $1::uuid,")
          : query;
        const tokens = planQuery
          .split(/(\$\d+)/g)
          .map((part) => (/^\$\d+$/.test(part) ? sql`${params[Number(part.slice(1)) - 1]}` : sql.raw(part)));
        const rows = await queryRows(tx, sql`explain (analyze,buffers) ${sql.join(tokens, sql``)}`);
        console.info(planQuery.replace(/\s+/g, " ").trim());
        console.info(rows.map((r) => r["QUERY PLAN"]).join("\n"));
      }
      return result;
    }
    const page = { limit: 20 };
    for (const lens of LENS_KEYS) {
      const params = { lens, ...page };
      const first = await measure(lens + " first", () => ideas.listIdeas(ctx, params));
      await measure(lens + " warm", () => ideas.listIdeas(ctx, params));
      if (first.nextCursor)
        await measure(lens + " continuation", () =>
          ideas.listIdeas(ctx, { ...params, cursor: first.nextCursor }),
        );
    }
    if (after) {
      const size = await queryRows(
        tx,
        sql`select g.lens,count(r.idea_id)::int as entries from ranking_generations g
        left join ranking_entries r on r.generation=g.id group by g.lens order by g.lens`,
      );
      console.info("\nGeneration inventory", JSON.stringify(size));
      await tx.execute(
        sql`create temporary table measured_entries (like ranking_entries including indexes) on commit drop`,
      );
      await tx.execute(sql`insert into measured_entries select r.* from ranking_entries r`);
      console.info(
        "Compact entry table and index bytes",
        await queryRows(tx, sql`select pg_total_relation_size('measured_entries') as bytes`),
      );
    }
    await measure("topics cold", () => catalog.listTopics(ctx, "en"));
    await measure("topics warm", () => catalog.listTopics(ctx, "en"));
    await measure("profile cold", () => identity.getProfile(ctx, person.handle));
    await measure("profile warm", () => identity.getProfile(ctx, person.handle));
    await measure("idea detail", () => ideas.getIdeaDetail(actor, idea.id));
    if (after) await measure("private viewer", () => ideas.getIdeaViewer(actor, idea.id));
    await measure("claims", () => knowledge.listIdeaClaims(ctx, idea.id, page));
    if (after)
      await measure("direct claim anchor", () =>
        knowledge.listIdeaClaims(ctx, idea.id, { ...page, claim: claim.id }),
      );
    await measure("claim detail", () => knowledge.getClaim(ctx, claim.id));
    await measure("argument list", () => knowledge.listIdeaArguments(ctx, idea.id, page));
    const argument = await measure("argument replies", () => knowledge.getArgument(ctx, parent, page));
    if (after) {
      await measure("reply continuation", () =>
        knowledge.getArgument(ctx, parent, { ...page, cursor: argument.replies.nextCursor }),
      );
      await measure("claim evidence subresource", () => knowledge.listClaimEvidence(ctx, claim.id, page));
      await measure("claim arguments subresource", () => knowledge.listClaimArguments(ctx, claim.id, page));
      await measure("profile involvements subresource", () =>
        identity.listProfileInvolvements(ctx, person.handle, page),
      );
    }
    await measure("argument ancestry", () => ideasForArgument(tx, parent));
    await measure("idea involvements", () => signals.listInvolvements(ctx, idea.id, page));
    await measure("initiatives", () => practice.listIdeaInitiatives(ctx, idea.id, page));
    await measure("revisions", () => ideas.listRevisions(ctx, idea.id, after ? page : undefined));
    await measure("stages", () => ideas.listStageHistory(ctx, idea.id, page));
    await measure("relations", () => graph.listIdeaRelations(ctx, idea.id, page));
    await measure("graph", () => graph.traverseGraph(ctx, idea.id, { direction: "both", depth: 4 }));
    throw rollback;
  });
} catch (error) {
  if (error !== rollback) throw error;
} finally {
  await client.end();
}
