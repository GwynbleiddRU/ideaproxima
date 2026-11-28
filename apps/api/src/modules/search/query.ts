import { sql, type SQL } from "drizzle-orm";
import { normalizeDoi, type SearchKind } from "@ideaproxima/domain";
import { configuration, prepare, queryLanguages } from "./analysis";

export function searchExpressions(q: string, locale: string, kind: SearchKind, moderator: boolean) {
  const folded = prepare(q, locale, "folded", "query");
  const simple = /^[\p{L}\p{M}\p{N}]+$/u.test(folded)
    ? sql`to_tsquery('simple', ${folded + ":*"})`
    : sql`websearch_to_tsquery('simple', ${folded})`;
  if (kind === "person") {
    const terms = folded.match(/[\p{L}\p{M}\p{N}]+/gu) ?? [];
    // Only word characters enter the prefix grammar. Keep quotes and negative terms as websearch.
    const query =
      terms.length && !/(?:^|\s)-|"|\bor\b/iu.test(q)
        ? sql`to_tsquery('simple', ${terms.map((t) => t + ":*").join(" & ")})`
        : simple;
    const vector = moderator ? sql`d.tsv` : sql`d.tsv_simple`;
    return { match: sql`${vector} @@ ${query}`, rank: sql`ts_rank_cd(${vector}, ${query})` };
  }
  const languageQueries: SQL[] = [];
  const seen = new Set<string>();
  for (const language of queryLanguages(q, locale)) {
    const config = configuration(language);
    const words = prepare(q, language, "native", "query");
    const key = config + ":" + words;
    if (!seen.has(key)) languageQueries.push(sql`websearch_to_tsquery(${config}::regconfig, ${words})`);
    seen.add(key);
  }
  const native = languageQueries.length ? sql`(${sql.join(languageQueries, sql` || `)})` : simple;
  const doi = kind === "source" ? normalizeDoi(q) : null;
  const exact = doi ? sql`d.subject_id in (select s.id from sources s where s.doi = ${doi})` : sql`false`;
  return {
    match: sql`(d.tsv @@ ${native} or d.tsv_simple @@ ${simple} or ${exact})`,
    rank: sql`greatest(ts_rank_cd(d.tsv, ${native}), 0.5 * ts_rank_cd(d.tsv_simple, ${simple}), case when ${exact} then 1 else 0 end)`,
  };
}
