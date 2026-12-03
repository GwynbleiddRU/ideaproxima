import { check, index, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, inList } from "./_columns";
import { activities } from "./ledger";
import { moderationDecisions } from "./moderation";

export const contentVisibility = pgTable(
  "content_visibility",
  {
    subjectKind: text("subject_kind").notNull(),
    subjectId: uuid("subject_id").notNull(),
    field: text("field").notNull().default(""),
    state: text("state").$type<"hidden" | "held" | "redacted">().notNull(),
    decisionId: uuid("decision_id").references(() => moderationDecisions.id),
    since: createdAt("since"),
  },
  (t) => [
    primaryKey({ columns: [t.subjectKind, t.subjectId, t.field] }),
    index("content_visibility_decision").on(t.decisionId),
    check("content_visibility_state_check", inList("state", ["hidden", "held", "redacted"])),
  ],
);

/** Standalone facts for reasons and status notes whose only home used to be a ledger payload. */
export const activityNotes = pgTable("activity_notes", {
  id: uuid("activity_id")
    .primaryKey()
    .references(() => activities.id),
  note: text("note").notNull(),
});
