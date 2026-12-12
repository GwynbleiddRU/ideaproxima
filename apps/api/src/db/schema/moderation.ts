import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  doublePrecision,
  index,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import {
  ACCOUNT_ACTIONS,
  CASE_STATES,
  MODERATION_OUTCOMES,
  MODERATION_REASONS,
  MODERATION_SEVERITIES,
  type ModerationReason,
  type ModerationSeverity,
} from "@ideaproxima/domain";
import { MODERATABLE_KINDS, type ModeratableKind, type ModerationTarget } from "@ideaproxima/contracts";
import { createdAt, inList, pk, tstz } from "./_columns";
import { people } from "./people";

export const moderationCases = pgTable(
  "moderation_cases",
  {
    id: pk(),
    subjectKind: text("subject_kind").$type<ModeratableKind>().notNull(),
    subjectId: uuid("subject_id").notNull(),
    field: text("field").notNull().default(""),
    state: text("state").$type<(typeof CASE_STATES)[number]>().notNull().default("open"),
    origin: text("origin").$type<"report" | "moderator" | "notice" | "appeal" | "automated">().notNull(),
    reference: text("reference"),
    noticeReason: text("notice_reason").$type<ModerationReason>(),
    severity: text("severity").$type<ModerationSeverity>().notNull(),
    priority: doublePrecision("priority").notNull(),
    reportWeight: doublePrecision("report_weight").notNull().default(0),
    language: text("language").notNull().default("und"),
    authorId: uuid("author_id").references(() => people.id),
    assignedTo: uuid("assigned_to").references(() => people.id),
    assignedUntil: tstz("assigned_until"),
    openedAt: createdAt("opened_at"),
    decidedAt: tstz("decided_at"),
    confirmationOf: uuid("confirmation_of")
      .unique()
      .references((): AnyPgColumn => moderationDecisions.id),
    decisionId: uuid("decision_id").references((): AnyPgColumn => moderationDecisions.id),
  },
  (t) => [
    uniqueIndex("moderation_cases_open_key")
      .on(t.subjectKind, t.subjectId, t.field)
      .where(sql`state <> 'decided' and origin in ('report', 'moderator', 'automated')`),
    index("moderation_confirmed_recent")
      .on(t.decidedAt.desc(), t.id.desc())
      .where(sql`confirmation_of is not null and decided_at is not null`),
    index("moderation_cases_subject_history").on(t.subjectKind, t.subjectId, t.field, t.openedAt),
    index("moderation_cases_author_history").on(t.authorId, t.state),
    check("moderation_cases_kind", inList("subject_kind", MODERATABLE_KINDS)),
    check("moderation_cases_state", inList("state", CASE_STATES)),
    check("moderation_cases_severity", inList("severity", MODERATION_SEVERITIES)),
    check(
      "moderation_cases_origin",
      inList("origin", ["report", "moderator", "appeal", "notice", "automated"]),
    ),
  ],
);

export const reports = pgTable(
  "reports",
  {
    id: pk(),
    caseId: uuid("case_id")
      .notNull()
      .references(() => moderationCases.id),
    reporterId: uuid("reporter_id")
      .notNull()
      .references(() => people.id),
    subjectKind: text("subject_kind").$type<ModeratableKind>().notNull(),
    subjectId: uuid("subject_id").notNull(),
    field: text("field").notNull().default(""),
    reason: text("reason").$type<ModerationReason>().notNull(),
    note: text("note").notNull().default(""),
    language: text("language").notNull().default("und"),
    weight: doublePrecision("weight").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    uniqueIndex("reports_reporter_subject").on(t.reporterId, t.subjectKind, t.subjectId, t.field),
    index("reports_case").on(t.caseId, t.createdAt),
    index("reports_reporter_recent").on(t.reporterId, t.createdAt),
    check("reports_reason", inList("reason", MODERATION_REASONS)),
  ],
);

export const moderationDecisions = pgTable(
  "moderation_decisions",
  {
    id: pk(),
    caseId: uuid("case_id")
      .notNull()
      .references((): AnyPgColumn => moderationCases.id),
    outcome: text("outcome").$type<(typeof MODERATION_OUTCOMES)[number]>().notNull(),
    reason: text("reason").$type<ModerationReason | "none">(),
    statement: text("statement").notNull(),
    internalNote: text("internal_note").notNull().default(""),
    language: text("language").notNull().default("und"),
    decidedBy: uuid("decided_by").references(() => people.id),
    automated: boolean("automated").notNull().default(false),
    accountAction: text("account_action").$type<(typeof ACCOUNT_ACTIONS)[number]>(),
    appealOf: uuid("appeal_of").references((): AnyPgColumn => moderationDecisions.id),
    basis: jsonb("basis")
      .$type<{
        policyVersion: string;
        target: ModerationTarget;
        reference?: string;
        until?: string;
        keepProfile?: boolean;
      }>()
      .notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("moderation_automated_recent")
      .on(t.createdAt)
      .where(sql`automated`),
    uniqueIndex("moderation_decisions_case").on(t.caseId),
    uniqueIndex("moderation_decisions_appeal").on(t.appealOf),
    check("moderation_account_action", inList("account_action", ACCOUNT_ACTIONS)),
    check("moderation_decisions_outcome", inList("outcome", MODERATION_OUTCOMES)),
    check("moderation_decisions_reason", inList("reason", [...MODERATION_REASONS, "none"])),
    check(
      "moderation_decisions_no_action_reason",
      sql`(outcome = 'no_action') = (reason is not distinct from 'none')`,
    ),
  ],
);

export const appeals = pgTable("appeals", {
  id: pk(),
  caseId: uuid("case_id")
    .notNull()
    .unique()
    .references(() => moderationCases.id),
  decisionId: uuid("decision_id")
    .notNull()
    .unique()
    .references(() => moderationDecisions.id),
  appellantId: uuid("appellant_id")
    .notNull()
    .references(() => people.id),
  receivedBy: uuid("received_by").references(() => people.id),
  statement: text("statement").notNull(),
  language: text("language").notNull(),
  createdAt: createdAt(),
});
