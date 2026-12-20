import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  uuid,
} from "drizzle-orm/pg-core";
import { SEARCH_KINDS, type SearchKind } from "@ideaproxima/domain";
import { createdAt, inList, tstz, tsvector } from "./_columns";
import { ideas } from "./ideas";

export const searchDocuments = pgTable(
  "search_documents",
  {
    subjectKind: text("subject_kind").$type<SearchKind>().notNull(),
    subjectId: uuid("subject_id").notNull(),
    language: text("language").notNull(),
    tsv: tsvector("tsv").notNull(),
    tsvSimple: tsvector("tsv_simple").notNull(),
    visible: boolean("visible").notNull().default(true),
    sortAt: tstz("sort_at").notNull(),
    analyzer: text("analyzer").notNull(),
    indexedAt: createdAt("indexed_at"),
  },
  (t) => [
    primaryKey({ columns: [t.subjectKind, t.subjectId] }),
    check("search_documents_kind_check", inList("subject_kind", SEARCH_KINDS)),
    index("search_documents_tsv_idx").using("gin", t.tsv),
    index("search_documents_tsv_simple_idx").using("gin", t.tsvSimple),
    index("search_documents_filter_idx")
      .on(t.subjectKind, t.language)
      .where(sql`visible`),
  ],
);

/**
 * DERIVED — IDEA METRICS (materialised, disposable).
 *
 * Everything in this table is computed from facts elsewhere and can be deleted and rebuilt at any time
 * (`npm run metrics:rebuild`). It exists only so discovery lenses can sort and paginate efficiently.
 *
 * Key/value rather than wide columns so the future scoring system can add metrics (e.g. "evidence.graph_score",
 * "rating.impact.weighted") without migrations, and can run several algorithms side by side. Every row records
 * the algorithm that produced it. Nothing outside the metrics module may treat these values as ground truth.
 */
export const ideaMetrics = pgTable(
  "idea_metrics",
  {
    ideaId: uuid("idea_id")
      .notNull()
      .references(() => ideas.id),
    metric: text("metric").notNull(),
    value: doublePrecision("value").notNull(),
    sampleSize: integer("sample_size").notNull().default(0),
    dispersion: doublePrecision("dispersion"),
    algorithm: text("algorithm").notNull(),
    computedAt: tstz("computed_at").notNull().defaultNow(),
    details: jsonb("details").$type<Record<string, unknown>>(),
  },
  (t) => [
    primaryKey({ columns: [t.ideaId, t.metric] }),
    index("idea_metrics_rank_idx").on(t.metric, t.value.desc(), t.ideaId.desc()),
  ],
);

export const lensStatistics = pgTable("lens_statistics", {
  metric: text("metric").primaryKey(),
  value: doublePrecision("value"),
  algorithm: text("algorithm").notNull(),
  computedAt: createdAt("computed_at"),
});

export const rankingGenerations = pgTable(
  "ranking_generations",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    lens: text("lens").notNull(),
    algorithm: text("algorithm").notNull(),
    publishedAt: createdAt("published_at"),
  },
  (t) => [index("ranking_latest_idx").on(t.lens, t.publishedAt.desc())],
);

export const rankingEntries = pgTable(
  "ranking_entries",
  {
    generation: uuid("generation")
      .notNull()
      .references(() => rankingGenerations.id, { onDelete: "cascade" }),
    value: doublePrecision("value").notNull(),
    ideaId: uuid("idea_id").notNull(),
  },
  (t) => [primaryKey({ columns: [t.generation, t.value, t.ideaId] })],
);
