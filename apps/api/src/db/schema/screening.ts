import { index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import type { ModeratableKind } from "@ideaproxima/contracts";
import { createdAt, tstz } from "./_columns";
import { jobs } from "./jobs";

/** Operational state. Deadlines are checked by readers even if every worker has stopped. */
export const moderationHolds = pgTable(
  "moderation_holds",
  {
    jobId: uuid("job_id")
      .primaryKey()
      .references(() => jobs.id, { onDelete: "cascade" }),
    subjectKind: text("subject_kind").$type<ModeratableKind>().notNull(),
    subjectId: uuid("subject_id").notNull(),
    field: text("field").notNull(),
    language: text("language").notNull().default("und"),
    authorId: uuid("author_id").notNull(),
    createdAt: createdAt(),
    expiresAt: tstz("expires_at").notNull(),
    releasedAt: tstz("released_at"),
  },
  (t) => [index("moderation_hold_subject").on(t.subjectKind, t.subjectId)],
);

export const moderationControl = pgTable("moderation_control", {
  name: text("name").primaryKey(),
  healthySince: tstz("healthy_since"),
  healthyUntil: tstz("healthy_until"),
  trippedAt: tstz("tripped_at"),
  cause: text("cause").$type<"volume" | "overturns">(),
  resetAt: tstz("reset_at"),
});
