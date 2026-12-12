import { boolean, check, index, integer, jsonb, pgTable, text, uniqueIndex, uuid } from "drizzle-orm/pg-core";
import type { ModeratableKind } from "@ideaproxima/contracts";
import { moderationCases } from "./moderation";
import type { ModerationReason } from "@ideaproxima/domain";
import { createdAt, inList, pk } from "./_columns";

export const moderationAssessments = pgTable(
  "moderation_assessments",
  {
    id: pk(),
    jobId: uuid("job_id").notNull(),
    subjectKind: text("subject_kind").$type<ModeratableKind>().notNull(),
    subjectId: uuid("subject_id").notNull(),
    field: text("field").notNull(),
    surface: text("surface").notNull(),
    language: text("language").notNull(),
    classifier: text("classifier").notNull(),
    policyVersion: text("policy_version").notNull(),
    contentHash: text("content_hash").notNull(),
    inputHash: text("input_hash").notNull(),
    label: text("label").$type<"safe" | "controversial" | "unsafe">().notNull(),
    categories: text("categories").array().notNull(),
    scores: jsonb("scores").$type<Record<string, number>>().notNull(),
    chunk: integer("chunk").notNull(),
    chunks: integer("chunks").notNull(),
    truncated: boolean("truncated").notNull(),
    cached: boolean("cached").notNull(),
    latencyMs: integer("latency_ms").notNull(),
    inputTokens: integer("input_tokens"),
    mode: text("mode").$type<"shadow" | "flag" | "enforce">().notNull().default("shadow"),
    caseId: uuid("case_id").references(() => moderationCases.id),
    reason: text("reason").$type<ModerationReason>(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("assessment_replay").on(t.jobId, t.surface, t.classifier),
    index("assessment_history").on(t.subjectKind, t.subjectId, t.createdAt),
    index("assessment_inference").on(t.inputHash, t.classifier, t.policyVersion, t.surface, t.language),
    check("assessment_label", inList("label", ["safe", "controversial", "unsafe"])),
    index("assessment_case").on(t.caseId),
    check("assessment_mode", inList("mode", ["shadow", "flag", "enforce"])),
  ],
);
