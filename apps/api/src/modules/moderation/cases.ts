import { and, count, desc, eq, exists, inArray, isNull, lt, ne, or, sql } from "drizzle-orm";
import type { CaseDto, CaseQuery, ModerationTarget, ReportRequest } from "@ideaproxima/contracts";
import {
  authorize,
  DomainError,
  moderationPriority,
  MODERATION_SEVERITIES,
  notFound,
  REASON_SEVERITY,
  reporterWeight,
  trustTier,
  type ModerationSeverity,
} from "@ideaproxima/domain";
import type { Database } from "../../db/client";
import {
  accounts,
  appeals,
  jobs,
  moderationAssessments as facts,
  moderationCases as cases,
  moderationDecisions as decisions,
  people,
  reports,
} from "../../db/schema";
import { contributionLanguage } from "../search/language";
import { inTransaction, isModerator, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";
import { encodeCursor, offsetFrom, splitPage } from "../shared/pagination";
import { iso, isoOrNull } from "../shared/refs";
import { caseSubject, surfaces } from "./surfaces";

/** Reports remain on the initial case when its automated decision opens a confirmation. */
export async function reportCaseFor(tx: Ctx, caseId: string) {
  const [source] = await tx.db
    .select({ id: decisions.caseId })
    .from(cases)
    .innerJoin(decisions, eq(decisions.id, cases.confirmationOf))
    .where(eq(cases.id, caseId));
  return source?.id ?? caseId;
}

export type CaseRow = typeof cases.$inferSelect;
type DecisionRow = typeof decisions.$inferSelect;
export function caseTarget(row: CaseRow): ModerationTarget {
  return { kind: row.subjectKind, id: row.subjectId, ...(row.field ? { field: row.field } : {}) };
}

export function caseDto(row: CaseRow): CaseDto {
  const ageHours = Math.max(
    0,
    ((row.decidedAt ?? new Date()).getTime() - row.openedAt.getTime()) / 3_600_000,
  );
  const leased = row.assignedUntil && row.assignedUntil > new Date();
  return {
    id: row.id,
    target: caseTarget(row),
    origin: row.origin,
    state: row.state === "in_review" && !leased ? "open" : row.state,
    severity: row.severity,
    priority: row.priority + ageHours,
    language: row.language,
    authorId: row.authorId,
    assignedTo: leased ? row.assignedTo : null,
    assignedUntil: leased ? isoOrNull(row.assignedUntil) : null,
    openedAt: iso(row.openedAt),
    ...(row.confirmationOf && { confirmationOf: row.confirmationOf }),
    decidedAt: isoOrNull(row.decidedAt),
    decisionId: row.decisionId,
  };
}

export const decisionDto = (row: DecisionRow) => ({ ...row, createdAt: iso(row.createdAt) });

export async function subjectAuthor(ctx: Ctx, id: string | null) {
  if (!id) return null;
  const [row] = await ctx.db
    .select({
      id: people.id,
      handle: people.handle,
      displayName: people.displayName,
      role: people.role,
      createdAt: sql<Date>`coalesce(${accounts.createdAt}, ${people.createdAt})`.mapWith(accounts.createdAt),
      emailVerifiedAt: accounts.emailVerifiedAt,
      establishedAt: accounts.establishedAt,
      restrictedUntil: accounts.restrictedUntil,
    })
    .from(people)
    .leftJoin(accounts, eq(accounts.personId, people.id))
    .where(eq(people.id, id));
  if (!row) return null;
  return {
    person: { id: row.id, handle: row.handle, displayName: row.displayName },
    tier: trustTier(row, new Date(), ctx.requireVerifiedEmail ?? false),
  };
}

/** Bound history before joining decisions. Unresolved reports carry no judgment about a reporter. */
export async function reporterHistory(db: Database, reporterId: string) {
  const recent = db
    .select({ caseId: reports.caseId })
    .from(reports)
    .where(eq(reports.reporterId, reporterId))
    .orderBy(desc(reports.createdAt), desc(reports.id))
    .limit(32)
    .as("recent");
  const [row] = await db
    .select({
      reviewed: count(),
      upheld:
        sql<number>`count(*) filter (where (${decisions.outcome} in ('hide','redact','hide_contributions') or ${decisions.accountAction} in ('deactivate','restrict')) and not exists
        (select 1 from moderation_decisions review where review.appeal_of=${decisions.id} and review.outcome<>'no_action'))`.mapWith(
          Number,
        ),
    })
    .from(recent)
    .innerJoin(decisions, eq(decisions.caseId, recent.caseId));
  return row!;
}

/** All target-based entry points take this lock before finding the live case. ID-based mutations lock the same case row. */
export async function openCase(
  tx: Ctx,
  target: ModerationTarget,
  origin: CaseRow["origin"],
  severity: ModerationSeverity,
  notice?: { reference: string; reason: ReportRequest["reason"] },
) {
  const field = target.field ?? "";
  await lockKey(tx, "moderation-case", target.kind, target.id, field);
  const subject = await caseSubject(tx.db, target);
  if (subject.hidden && !isModerator(tx)) throw notFound("visibility_subject_not_found");
  const [existing] =
    origin === "notice"
      ? []
      : await tx.db
          .select()
          .from(cases)
          .where(
            and(
              eq(cases.subjectKind, target.kind),
              eq(cases.subjectId, target.id),
              eq(cases.field, field),
              ne(cases.state, "decided"),
              inArray(cases.origin, ["moderator", "report", "automated"]),
            ),
          )
          .for("update");
  const author = await subjectAuthor(tx, subject.authorId);
  if (existing) return { row: existing, tier: author?.tier ?? null };
  const [row] = await tx.db
    .insert(cases)
    .values({
      subjectKind: target.kind,
      subjectId: target.id,
      field,
      origin,
      reference: notice?.reference,
      noticeReason: notice?.reason,
      severity,
      authorId: subject.authorId,
      language: subject.language,
      priority: moderationPriority(severity, 0, author?.tier ?? null, 0),
    })
    .returning();
  return { row: row!, tier: author?.tier ?? null };
}

function affectedCases(target: ModerationTarget) {
  return and(
    eq(cases.subjectKind, target.kind),
    eq(cases.subjectId, target.id),
    inArray(cases.field, target.field ? ["", target.field] : [""]),
  );
}

/** Take target and case locks before the surface row, in the same order as human moderation. */
export async function lockFlagTarget(tx: Ctx, target: ModerationTarget) {
  await lockKey(tx, "moderation-case", target.kind, target.id, "");
  if (target.field) await lockKey(tx, "moderation-case", target.kind, target.id, target.field);
  await tx.db
    .select({ id: cases.id })
    .from(cases)
    .where(and(affectedCases(target), ne(cases.state, "decided")))
    .orderBy(cases.id)
    .for("update");
}

/** Called with lockFlagTarget held. A human decision after the write wins. */
export async function flagCase(
  tx: Ctx,
  target: ModerationTarget,
  severity: ModerationSeverity,
  jobId: string,
) {
  const [later] = await tx.db
    .select({ id: cases.id })
    .from(cases)
    .innerJoin(jobs, eq(jobs.id, jobId))
    .where(and(affectedCases(target), sql`${cases.decidedAt} >= ${jobs.createdAt}`))
    .limit(1);
  if (later || (await caseSubject(tx.db, target)).hidden) return null;
  const { row, tier } = await openCase(tx, target, "automated", severity);
  if (MODERATION_SEVERITIES.indexOf(severity) > MODERATION_SEVERITIES.indexOf(row.severity))
    await tx.db
      .update(cases)
      .set({ severity, priority: moderationPriority(severity, row.reportWeight, tier, 0) })
      .where(eq(cases.id, row.id));
  return row.id;
}

export async function fileReport(ctx: Ctx, input: ReportRequest) {
  authorize(ctx.actor, "content.report");
  const reporterId = ctx.actor.id;
  const { kind, id, field = "" } = input.target;
  return inTransaction(ctx, async (tx) => {
    await lockKey(tx, "report", reporterId, kind, id, field);
    const [existing] = await tx.db
      .select({ id: reports.id })
      .from(reports)
      .where(
        and(
          eq(reports.reporterId, reporterId),
          eq(reports.subjectKind, kind),
          eq(reports.subjectId, id),
          eq(reports.field, field),
        ),
      );
    if (existing) return existing;
    const severity = REASON_SEVERITY[input.reason];
    const { row, tier } = await openCase(tx, input.target, "report", severity);
    const history = await reporterHistory(tx.db, reporterId);
    const weight = reporterWeight(history.upheld, history.reviewed);
    const [receipt] = await tx.db
      .insert(reports)
      .values({
        caseId: row.id,
        reporterId,
        subjectKind: kind,
        subjectId: id,
        field,
        reason: input.reason,
        note: input.note,
        language: contributionLanguage(input.language, input.note ?? "") ?? "und",
        weight,
      })
      .returning({ id: reports.id });
    const reportWeight = row.reportWeight + weight;
    const highest =
      MODERATION_SEVERITIES.indexOf(severity) > MODERATION_SEVERITIES.indexOf(row.severity)
        ? severity
        : row.severity;
    await tx.db
      .update(cases)
      .set({
        severity: highest,
        reportWeight,
        priority: moderationPriority(highest, reportWeight, tier, 0),
        ...(row.assignedTo === reporterId
          ? { state: "open" as const, assignedTo: null, assignedUntil: null }
          : {}),
      })
      .where(eq(cases.id, row.id));
    return receipt!;
  });
}

export async function listCases(ctx: Ctx, query: CaseQuery) {
  authorize(ctx.actor, "moderation.review");
  const languages = query.language
    ? [query.language]
    : (await ctx.db.select({ value: people.languages }).from(people).where(eq(people.id, ctx.actor.id)))[0]!
        .value;
  const live = sql`${cases.assignedUntil} > now()`;
  const expired = sql`${cases.assignedUntil} <= now()`;
  const state =
    query.state === "open"
      ? or(eq(cases.state, "open"), and(eq(cases.state, "in_review"), expired))
      : query.state === "in_review"
        ? and(eq(cases.state, "in_review"), live)
        : query.state
          ? eq(cases.state, query.state)
          : ne(cases.state, "decided");
  const assignee =
    query.assignee === "unassigned"
      ? or(isNull(cases.assignedTo), expired)
      : query.assignee
        ? and(eq(cases.assignedTo, query.assignee), live)
        : undefined;
  const reason = query.reason
    ? or(
        eq(cases.noticeReason, query.reason),
        exists(
          ctx.db
            .select({ id: facts.id })
            .from(facts)
            .where(and(eq(facts.caseId, cases.id), eq(facts.reason, query.reason))),
        ),
        exists(
          ctx.db
            .select({ id: reports.id })
            .from(reports)
            .where(and(eq(reports.caseId, cases.id), eq(reports.reason, query.reason))),
        ),
        exists(
          ctx.db
            .select({ id: decisions.id })
            .from(decisions)
            .where(and(eq(decisions.caseId, cases.id), eq(decisions.reason, query.reason))),
        ),
      )
    : undefined;
  const offset = offsetFrom(query.cursor);
  const rows = await ctx.db
    .select()
    .from(cases)
    .where(
      and(
        state,
        assignee,
        reason,
        languages.length ? inArray(cases.language, languages) : undefined,
        query.severity ? eq(cases.severity, query.severity) : undefined,
      ),
    )
    .orderBy(
      desc(
        sql`${cases.priority} + extract(epoch from (coalesce(${cases.decidedAt},now()) - ${cases.openedAt}))/3600`,
      ),
      cases.id,
    )
    .offset(offset)
    .limit(query.limit + 1);
  const { items, hasMore } = splitPage(rows, query.limit);
  return {
    items: items.map(caseDto),
    nextCursor: hasMore ? encodeCursor({ o: offset + query.limit }) : null,
  };
}

export async function getCase(
  ctx: Ctx,
  id: string,
  before: { beforeReport?: string; beforeDecision?: string },
) {
  authorize(ctx.actor, "moderation.review");
  const [row] = await ctx.db.select().from(cases).where(eq(cases.id, id));
  if (!row) throw notFound("moderation_case_not_found");
  const subjectCases = ctx.db
    .select({ id: cases.id })
    .from(cases)
    .where(
      and(
        eq(cases.subjectKind, row.subjectKind),
        eq(cases.subjectId, row.subjectId),
        eq(cases.field, row.field),
      ),
    );
  const evidenceCaseId = row.confirmationOf ? await reportCaseFor(ctx, id) : id;
  const assessmentFields = row.field
    ? [row.field]
    : Object.keys(surfaces[row.subjectKind].whole ?? surfaces[row.subjectKind].fields ?? {});
  const [assessed, subject, author, authorHistory, signals, totalReports, prior, totalDecisions] =
    await Promise.all([
      ctx.db
        .select({
          id: facts.id,
          classifier: facts.classifier,
          label: facts.label,
          categories: facts.categories,
          scores: facts.scores,
          language: facts.language,
          surface: facts.surface,
          chunk: facts.chunk,
          chunks: facts.chunks,
          truncated: facts.truncated,
          mode: facts.mode,
          policyVersion: facts.policyVersion,
          createdAt: facts.createdAt,
          caseId: facts.caseId,
          reason: facts.reason,
        })
        .from(facts)
        .where(
          and(
            eq(facts.subjectKind, row.subjectKind),
            eq(facts.subjectId, row.subjectId),
            inArray(facts.field, assessmentFields),
            or(isNull(facts.caseId), eq(facts.caseId, evidenceCaseId)),
            row.decidedAt
              ? sql`${facts.createdAt} <= (select c.decided_at from moderation_cases c where c.id=${id})`
              : undefined,
          ),
        )
        .orderBy(desc(facts.createdAt), desc(facts.id))
        .limit(60),
      caseSubject(ctx.db, caseTarget(row), true),
      subjectAuthor(ctx, row.authorId),
      row.authorId
        ? ctx.db
            .select({
              total: sql<number>`count(*) over ()`.mapWith(Number),
              id: decisions.id,
              caseId: decisions.caseId,
              outcome: decisions.outcome,
              reason: decisions.reason,
              createdAt: decisions.createdAt,
            })
            .from(cases)
            .innerJoin(decisions, eq(decisions.caseId, cases.id))
            .where(and(eq(cases.authorId, row.authorId), eq(cases.state, "decided"), ne(cases.id, id)))
            .orderBy(desc(decisions.id))
            .limit(10)
        : [],
      ctx.db
        .select({
          id: reports.id,
          reporterId: reports.reporterId,
          reason: reports.reason,
          note: reports.note,
          language: reports.language,
          createdAt: reports.createdAt,
        })
        .from(reports)
        .where(
          and(
            eq(reports.caseId, evidenceCaseId),
            before.beforeReport ? lt(reports.id, before.beforeReport) : undefined,
          ),
        )
        .orderBy(desc(reports.id))
        .limit(100),
      ctx.db.select({ total: count() }).from(reports).where(eq(reports.caseId, evidenceCaseId)),
      ctx.db
        .select()
        .from(decisions)
        .where(
          and(
            inArray(decisions.caseId, subjectCases),
            before.beforeDecision ? lt(decisions.id, before.beforeDecision) : undefined,
          ),
        )
        .orderBy(desc(decisions.id))
        .limit(100),
      ctx.db.select({ total: count() }).from(decisions).where(inArray(decisions.caseId, subjectCases)),
    ]);
  return {
    ...caseDto(row),
    reference: row.reference,
    noticeReason: row.noticeReason,
    appeal: (await appealContext(ctx, row))?.appeal ?? null,
    snapshot: subject.snapshot,
    author: author && {
      ...author,
      priorDecisions: authorHistory[0]?.total ?? 0,
      recentDecisions: authorHistory.map((d) => ({
        id: d.id,
        caseId: d.caseId,
        outcome: d.outcome,
        reason: d.reason,
        createdAt: iso(d.createdAt),
      })),
    },
    reports: signals.map((r) => ({ ...r, createdAt: iso(r.createdAt) })),
    reportCount: totalReports[0]!.total,
    assessments: assessed.map(({ caseId, createdAt, ...fact }) => ({
      ...fact,
      createdAt: iso(createdAt),
      flagged: caseId === evidenceCaseId,
    })),
    decisions: prior.map(decisionDto),
    decisionCount: totalDecisions[0]!.total,
  };
}

export async function lockCase(tx: Ctx, id: string) {
  const [row] = await tx.db.select().from(cases).where(eq(cases.id, id)).for("update");
  if (!row) throw notFound("moderation_case_not_found");
  return row;
}

export async function appealContext(tx: Ctx, row: CaseRow) {
  if (row.origin !== "appeal") return null;
  const [context] = await tx.db
    .select({
      original: decisions,
      receivedBy: appeals.receivedBy,
      appeal: { decisionId: appeals.decisionId, statement: appeals.statement, language: appeals.language },
    })
    .from(appeals)
    .innerJoin(decisions, eq(decisions.id, appeals.decisionId))
    .where(eq(appeals.caseId, row.id));
  if (!context) throw notFound("moderation_decision_not_found");
  return context;
}

export async function checkAssignment(tx: Ctx, row: CaseRow, independent: boolean) {
  if (row.state === "decided") throw new DomainError("conflict", "case_decided");
  const context = independent ? await appealContext(tx, row) : null;
  if (independent) {
    const sourceCase =
      context || row.confirmationOf ? await reportCaseFor(tx, context?.original.caseId ?? row.id) : row.id;
    const [confirmed] = context?.original.automated
      ? await tx.db
          .select({ reviewer: decisions.decidedBy })
          .from(cases)
          .innerJoin(decisions, eq(decisions.id, cases.decisionId))
          .where(eq(cases.confirmationOf, context.original.id))
      : [];
    const [report] = await tx.db
      .select({ id: reports.id })
      .from(reports)
      .where(and(inArray(reports.caseId, [row.id, sourceCase]), eq(reports.reporterId, tx.actor!.id)))
      .limit(1);
    const subject = await caseSubject(tx.db, caseTarget(row));
    const isCreator = [row.authorId, subject.authorId, subject.otherAuthorId].includes(tx.actor!.id);
    authorize(tx.actor, "moderation.decide", {
      isCreator,
      reportedCase: !!report || context?.receivedBy === tx.actor!.id,
      originalReviewer: context?.original.decidedBy === tx.actor!.id || confirmed?.reviewer === tx.actor!.id,
    });
  }
  if (
    row.assignedTo &&
    row.assignedTo !== tx.actor!.id &&
    row.assignedUntil &&
    row.assignedUntil > new Date()
  )
    throw new DomainError("conflict", "case_taken");
  return context?.original;
}

export async function assignCase(ctx: Ctx, id: string, claim: boolean) {
  authorize(ctx.actor, "moderation.review");
  return inTransaction(ctx, async (tx) => {
    const row = await lockCase(tx, id);
    await checkAssignment(tx, row, claim);
    const [updated] = await tx.db
      .update(cases)
      .set(
        claim
          ? {
              state: "in_review",
              assignedTo: ctx.actor!.id,
              assignedUntil: sql`clock_timestamp() + interval '30 minutes'`,
            }
          : { state: "open", assignedTo: null, assignedUntil: null },
      )
      .where(eq(cases.id, id))
      .returning();
    return caseDto(updated!);
  });
}
