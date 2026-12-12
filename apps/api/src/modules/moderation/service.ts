import { breakerAllows } from "./control";
import { contentVisibility, moderationHolds } from "../../db/schema";
import { and, eq, gt, inArray, sql } from "drizzle-orm";
import { enqueue } from "../jobs/queue";
import { lockKey } from "../shared/locks";
import { queueDecisionMail } from "./notices";
import { accountSubject, applyAccountAction, type AccountAction } from "./account-actions";
import type {
  ModerationRequest,
  ModeratableKind,
  DecisionRequest,
  ModerationTarget,
} from "@ideaproxima/contracts";
import {
  authorize,
  CONTENT_POLICY_VERSION,
  DomainError,
  REASON_SEVERITY,
  type MODERATION_OUTCOMES,
  notFound,
  type ModerationReason,
} from "@ideaproxima/domain";
import {
  activities,
  people,
  moderationCases,
  moderationDecisions,
  evaluations,
  ideaRevisions,
  initiatives,
  involvements,
  outcomes,
  stageTransitions,
} from "../../db/schema";
import { refreshIdeaMetrics } from "../metrics/service";
import { recordActivity } from "../shared/activity";
import { afterCommit, inTransaction, type Ctx } from "../shared/context";
import { moderationDecisionSeconds } from "../../observability/metrics";
import { recordedTarget } from "../shared/targets";
import { uuidv7 } from "../../lib/ids";
import { contributionLanguage } from "../search/language";
import {
  caseTarget,
  checkAssignment,
  decisionDto,
  lockCase,
  openCase,
  reportCaseFor,
  type CaseRow,
} from "./cases";
import { setVisibility } from "./visibility";

/** Resolve timelines from the recorded facts, including revisions and stages created without a ledger subject. */
export async function moderationIdeaIds(ctx: Ctx, kind: ModeratableKind, id: string): Promise<string[]> {
  switch (kind) {
    case "idea":
    case "argument":
    case "evidence":
    case "comment":
    case "initiative":
    case "claim":
    case "relation":
      return (await recordedTarget(ctx.db, kind, id)).ideaIds;
    case "revision":
    case "stage_transition":
    case "involvement": {
      const table = {
        revision: ideaRevisions,
        stage_transition: stageTransitions,
        involvement: involvements,
      }[kind];
      return (await ctx.db.select({ id: table.ideaId }).from(table).where(eq(table.id, id))).map((r) => r.id);
    }
    case "outcome":
      return (
        await ctx.db
          .select({ id: initiatives.ideaId })
          .from(outcomes)
          .innerJoin(initiatives, eq(initiatives.id, outcomes.initiativeId))
          .where(eq(outcomes.id, id))
      ).map((r) => r.id);
    case "evaluation_submission": {
      const [rating] = await ctx.db
        .select({ kind: evaluations.targetKind, id: evaluations.targetId })
        .from(evaluations)
        .where(eq(evaluations.submissionId, id))
        .limit(1);
      return rating?.kind && rating.id ? (await recordedTarget(ctx.db, rating.kind, rating.id)).ideaIds : [];
    }
    case "activity_note": {
      const [entry] = await ctx.db
        .select({ ideaIds: activities.ideaIds })
        .from(activities)
        .where(eq(activities.id, id));
      return entry?.ideaIds ?? [];
    }
    case "source":
    case "expertise":
    case "person":
      return [];
  }
}

type DecisionInput = {
  outcome: (typeof MODERATION_OUTCOMES)[number];
  reason: ModerationReason | "none" | null;
  statement: string;
  internalNote?: string;
  language?: string;
  action?: AccountAction;
};

const visibilityStates = { hide: "hidden", redact: "redacted", restore: null, unredact: null } as const;
const actions = {
  hide: "moderation.hidden",
  redact: "moderation.redacted",
  restore: "moderation.restored",
  unredact: "moderation.unredacted",
  no_action: "moderation.no_action",
  hide_contributions: "moderation.contributions_hidden",
  restore_contributions: "moderation.contributions_restored",
} as const;
const accountVerbs = {
  deactivate: "moderation.person_deactivated",
  reactivate: "moderation.person_reactivated",
  restrict: "moderation.person_restricted",
  unrestrict: "moderation.person_unrestricted",
} as const;

async function applyDecision(tx: Ctx, row: CaseRow, input: DecisionInput) {
  const original = await checkAssignment(tx, row, true);
  const target = caseTarget(row);
  const { kind, id, field } = target;
  const { outcome, action } = input;
  const changingVisibility =
    outcome === "hide" || outcome === "restore" || outcome === "redact" || outcome === "unredact";
  if (changingVisibility && !!field !== (outcome === "redact" || outcome === "unredact"))
    throw new DomainError("validation_failed", "invalid_visibility_target");
  if (outcome === "restore_contributions" && original?.outcome !== "hide_contributions")
    throw new DomainError("validation_failed", "invalid_appeal_resolution");
  if (original && outcome === "restore_contributions") await lockKey(tx, "cleanup", original.id);
  if (original && outcome !== "no_action") {
    const reverse = {
      hide: "restore",
      restore: "hide",
      redact: "unredact",
      unredact: "redact",
      account_action: "account_action",
      hide_contributions: "restore_contributions",
      restore_contributions: "hide_contributions",
      no_action: null,
    } as const;
    const reverseAction = {
      restrict: "unrestrict",
      unrestrict: "restrict",
      deactivate: "reactivate",
      reactivate: "deactivate",
    } as const;
    if (
      outcome !== reverse[original.outcome] ||
      (original.accountAction && action?.kind !== reverseAction[original.accountAction])
    )
      throw new DomainError("validation_failed", "invalid_appeal_resolution");
  }
  let expectedDecision =
    original && (outcome === "restore" || outcome === "unredact") ? original.id : undefined;
  if (row.confirmationOf && !original) {
    if (outcome === "no_action") {
      const [active] = await tx.db
        .select({ id: contentVisibility.decisionId })
        .from(contentVisibility)
        .where(eq(contentVisibility.decisionId, row.confirmationOf))
        .limit(1);
      if (active) throw new DomainError("validation_failed", "invalid_visibility_target");
    } else {
      if (!changingVisibility) throw new DomainError("validation_failed", "invalid_visibility_target");
      expectedDecision = row.confirmationOf;
    }
  }
  if (original?.automated && expectedDecision) {
    const [confirmed] = await tx.db
      .select({ id: moderationDecisions.id, outcome: moderationDecisions.outcome })
      .from(moderationCases)
      .innerJoin(moderationDecisions, eq(moderationDecisions.id, moderationCases.decisionId))
      .where(eq(moderationCases.confirmationOf, original.id));
    if (confirmed?.outcome === original.outcome) expectedDecision = confirmed.id;
  }
  let account;
  if (action || outcome === "hide_contributions" || outcome === "restore_contributions") {
    if (!row.authorId) throw notFound("person_not_found");
    account = await accountSubject(
      tx,
      row.authorId,
      action?.kind === "restrict" || action?.kind === "unrestrict",
    );
    if (original && action) {
      const family =
        action.kind === "restrict" || action.kind === "unrestrict"
          ? (["restrict", "unrestrict"] as const)
          : (["deactivate", "reactivate"] as const);
      const [later] = await tx.db
        .select({ id: moderationDecisions.id })
        .from(moderationDecisions)
        .innerJoin(moderationCases, eq(moderationCases.id, moderationDecisions.caseId))
        .where(
          and(
            eq(moderationCases.authorId, row.authorId),
            gt(moderationDecisions.id, original.id),
            inArray(moderationDecisions.accountAction, [...family]),
          ),
        )
        .limit(1);
      if (later) throw new DomainError("conflict", "decision_superseded");
    }
  }
  const [decision] = await tx.db
    .insert(moderationDecisions)
    .values({
      id: uuidv7(),
      caseId: row.id,
      outcome,
      reason: input.reason,
      statement: input.statement,
      internalNote: input.internalNote,
      language: contributionLanguage(input.language, input.statement) ?? "und",
      decidedBy: tx.actor!.id,
      accountAction: action?.kind,
      appealOf: original?.id,
      basis: {
        policyVersion: CONTENT_POLICY_VERSION,
        target,
        ...(row.reference ? { reference: row.reference } : {}),
        ...(action?.kind === "restrict" ? { until: new Date(action.until).toISOString() } : {}),
        ...(action?.kind === "deactivate" ? { keepProfile: !!action.keepProfile } : {}),
      },
    })
    .returning();
  const decisionId = decision!.id;
  if (action && account) await applyAccountAction(tx, account, action, decisionId);
  if (changingVisibility) {
    await setVisibility(tx, target, visibilityStates[outcome], decisionId, {
      expectedDecision,
    });
  }
  // A human decision ends outstanding publication holds on the reviewed target.
  await tx.db
    .update(moderationHolds)
    .set({ releasedAt: sql`clock_timestamp()` })
    .where(
      and(
        eq(moderationHolds.subjectKind, kind),
        eq(moderationHolds.subjectId, id),
        field ? eq(moderationHolds.field, field) : undefined,
        sql`${moderationHolds.releasedAt} is null`,
      ),
    );
  if (outcome === "hide_contributions" || outcome === "restore_contributions")
    await enqueue(tx, { kind: "moderation.cleanup", payload: { decisionId } });
  const ideaIds = await moderationIdeaIds(tx, kind, id);
  const verb = outcome === "account_action" ? accountVerbs[action!.kind] : actions[outcome];
  const payload = {
    decisionId,
    reason: input.reason,
    automated: false,
    ...(field ? { field } : {}),
    ...(original ? { appealOf: original.id, outcome, accountAction: action?.kind } : {}),
  };
  await recordActivity(tx, {
    id: decisionId,
    action: original ? "moderation.appeal_decided" : verb,
    subject: action ? { kind: "person", id: row.authorId! } : { kind, id },
    ideaIds,
    note: input.statement,
    payload,
  });
  await tx.db
    .update(moderationCases)
    .set({ state: "decided", decidedAt: sql`now()`, decisionId, assignedTo: null, assignedUntil: null })
    .where(eq(moderationCases.id, row.id));
  if (
    changingVisibility &&
    !field &&
    ["idea", "claim", "evidence", "argument", "comment", "initiative"].includes(kind)
  )
    await refreshIdeaMetrics(tx, ideaIds);
  const sourceCase =
    original || row.confirmationOf ? await reportCaseFor(tx, original?.caseId ?? row.id) : row.id;
  if (row.confirmationOf || original?.automated || (original && sourceCase !== original.caseId))
    await breakerAllows(tx, tx.moderation?.maxAutoHidesPerHour ?? 20, false);
  await queueDecisionMail(tx, row.id, decisionId, row.authorId, sourceCase);
  afterCommit(tx, () =>
    moderationDecisionSeconds.observe(
      { severity: row.severity },
      Math.max(0, (decision!.createdAt.getTime() - row.openedAt.getTime()) / 1000),
    ),
  );
  return decisionDto(decision!);
}

export async function decideCase(ctx: Ctx, id: string, input: DecisionRequest) {
  authorize(ctx.actor, "moderation.decide");
  return inTransaction(ctx, async (tx) => applyDecision(tx, await lockCase(tx, id), input));
}

export async function decideAccount(ctx: Ctx, handle: string, input: DecisionInput) {
  authorize(ctx.actor, "moderation.review");
  return inTransaction(ctx, async (tx) => {
    const [person] = await tx.db
      .select({ id: people.id, role: people.role })
      .from(people)
      .where(eq(people.handle, handle.toLowerCase()));
    if (!person) throw notFound("person_not_found");
    authorize(
      tx.actor,
      input.action?.kind === "restrict" || input.action?.kind === "unrestrict"
        ? "person.restrict"
        : "person.moderate",
      { isCreator: tx.actor?.id === person.id, targetRole: person.role },
    );
    const { row } = await openCase(
      tx,
      { kind: "person", id: person.id },
      "moderator",
      input.reason && input.reason !== "none" ? REASON_SEVERITY[input.reason] : "standard",
    );
    return applyDecision(tx, row, input);
  });
}

function directOutcome(target: ModerationTarget, hide: boolean) {
  if (target.field) return hide ? "redact" : "unredact";
  return hide ? "hide" : "restore";
}

export async function moderate(ctx: Ctx, input: ModerationRequest): Promise<{ hidden: boolean }> {
  authorize(ctx.actor, "content.moderate");
  return inTransaction(ctx, async (tx) => {
    const { row } = await openCase(
      tx,
      input.target,
      "moderator",
      input.reasonCode ? REASON_SEVERITY[input.reasonCode] : "standard",
    );
    const hidden = input.action === "hide";
    await applyDecision(tx, row, {
      outcome: directOutcome(input.target, hidden),
      reason: input.reasonCode ?? null,
      statement: input.reason,
      language: input.language,
    });
    return { hidden };
  });
}
