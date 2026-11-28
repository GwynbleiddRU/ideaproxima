import { sql, type SQL } from "drizzle-orm";
import { SEARCH_KINDS, type SearchKind } from "@ideaproxima/domain";
import { queryRows } from "../../db/client";
import { lockKey } from "../shared/locks";
import { inTransaction, type Ctx } from "../shared/context";
import { analyzerVersion, configuration, prepare } from "./analysis";

export type SearchSubject = { kind: SearchKind; id: string };
const tables: Record<SearchKind, string> = {
  idea: "ideas",
  claim: "claims",
  argument: "arguments",
  source: "sources",
  person: "people",
};

// All five selects use the alias f. A person's language vector retains the moderator view,
// while the folded vector contains only the public name. Deactivation excludes both views.
const fields: Record<SearchKind, SQL> = {
  idea: sql`f.title, f.summary as body, f.language, f.hidden_at is null as visible`,
  claim: sql`f.statement as title, '' as body, f.language, f.hidden_at is null as visible`,
  argument: sql`f.title, f.body, f.language, f.hidden_at is null as visible`,
  source: sql`f.title, '' as body, 'und' as language, f.hidden_at is null as visible`,
  person: sql`f.handle as title, f.display_name as body, 'und' as language, f.deactivated_at is null as visible,
    exists(select 1 from content_visibility v where v.subject_kind = 'person' and v.subject_id = f.id
      and v.field = 'displayName' and v.state = 'redacted') as redact_name`,
};

interface DocumentText {
  title: string;
  body: string;
  language: string;
  visible: boolean;
  sort_at: string;
  redact_name?: boolean;
}

function vector(config: string, title: string, body: string) {
  return sql`setweight(to_tsvector(${config}::regconfig, ${title}), 'A')
    || setweight(to_tsvector(${config}::regconfig, ${body}), 'B')`;
}

/** Re-read the facts after acquiring the lock. Rebuild, reconcile and request writers share this path. */
export async function indexSubject(tx: Ctx, { kind, id }: SearchSubject) {
  await lockKey(tx, "search", kind, id);
  const [row] = await queryRows<DocumentText>(
    tx.db,
    sql`select ${fields[kind]}, f.created_at::text as sort_at
    from ${sql.identifier(tables[kind])} f where f.id = ${id}`,
  );
  if (!row) {
    const deleted = await queryRows(
      tx.db,
      sql`delete from search_documents d
      where d.subject_kind = ${kind} and d.subject_id = ${id} returning d.subject_id`,
    );
    return deleted.length > 0;
  }
  const { title, body, language, visible } = row;
  const nativeMode = kind === "person" ? "folded" : "native";
  const native = vector(
    configuration(language),
    prepare(title, language, nativeMode),
    prepare(body, language, nativeMode),
  );
  const simple = vector(
    "simple",
    prepare(title, language, "folded"),
    row.redact_name ? "" : prepare(body, language, "folded"),
  );
  const changed = await queryRows(
    tx.db,
    sql`insert into search_documents as d
    (subject_kind, subject_id, language, tsv, tsv_simple, visible, sort_at, analyzer)
    values (${kind}, ${id}, ${language}, ${native}, ${simple}, ${visible}, ${row.sort_at}::timestamptz, ${analyzerVersion})
    on conflict (subject_kind, subject_id) do update set language = excluded.language, tsv = excluded.tsv,
      tsv_simple = excluded.tsv_simple, visible = excluded.visible, sort_at = excluded.sort_at,
      analyzer = excluded.analyzer, indexed_at = now()
    where (d.language, d.tsv, d.tsv_simple, d.visible, d.sort_at, d.analyzer) is distinct from
      (excluded.language, excluded.tsv, excluded.tsv_simple, excluded.visible, excluded.sort_at, excluded.analyzer)
    returning d.subject_id`,
  );
  return changed.length > 0;
}

/** Keyset batches also visit stale index-only IDs, so a rebuild repairs missing and extraneous rows. */
export async function rebuildSearch(ctx: Ctx, mode: "all" | "missing" = "all") {
  let visited = 0;
  for (const kind of SEARCH_KINDS) {
    let after: string | undefined;
    for (;;) {
      const factCursor = after ? sql`f.id > ${after}` : sql`true`;
      const docCursor = after ? sql`d.subject_id > ${after}` : sql`true`;
      const missing =
        mode === "missing"
          ? sql`and not exists (
        select 1 from search_documents d where d.subject_kind = ${kind} and d.subject_id = f.id)`
          : sql.empty();
      const facts = sql`select f.id from ${sql.identifier(tables[kind])} f
        where ${factCursor} ${missing} order by f.id limit 100`;
      // Bound each side before the union, even if PostgreSQL chooses a hash aggregate.
      const candidates =
        mode === "missing"
          ? facts
          : sql`(${facts}) union
        (select d.subject_id from search_documents d where d.subject_kind = ${kind} and ${docCursor}
         order by d.subject_id limit 100)`;
      const page: { id: string }[] = await queryRows(
        ctx.db,
        sql`select candidates.id from (${candidates}) candidates
        order by candidates.id limit 100`,
      );
      if (!page.length) break;
      await inTransaction(ctx, async (tx) => {
        for (const { id } of page) await indexSubject(tx, { kind, id });
      });
      visited += page.length;
      after = page.at(-1)!.id;
    }
  }
  return visited;
}

export async function reconcileSearch(ctx: Ctx) {
  let repaired = 0;
  for (const kind of SEARCH_KINDS) {
    const rows = await queryRows<{ id: string }>(
      ctx.db,
      sql`select f.id from ${sql.identifier(tables[kind])} f
      order by random() limit 5`,
    );
    for (const { id } of rows) {
      if (await inTransaction(ctx, (tx) => indexSubject(tx, { kind, id }))) repaired++;
    }
  }
  return repaired;
}
