import { eq, sql } from "drizzle-orm";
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
  type ModerationReason,
} from "@ideaproxima/domain";
import {
  activities,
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
import { inTransaction, type Ctx } from "../shared/context";
import { resolveTarget } from "../shared/targets";
import { uuidv7 } from "../../lib/ids";
import { contributionLanguage } from "../search/language";
import { caseTarget, checkAssignment, decisionDto, lockCase, openCase, type CaseRow } from "./cases";
import { setVisibility } from "./visibility";

/** Resolve timelines from the recorded facts, including revisions and stages created without a ledger subject. */
async function moderationIdeaIds(ctx: Ctx, kind: ModeratableKind, id: string): Promise<string[]> {
  switch (kind) {
    case "idea":
    case "argument":
    case "evidence":
    case "comment":
    case "initiative":
    case "claim":
    case "relation":
      return (await resolveTarget(ctx, kind, id)).ideaIds;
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
      return rating?.kind && rating.id ? (await resolveTarget(ctx, rating.kind, rating.id)).ideaIds : [];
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

type DecisionInput = Omit<DecisionRequest, "reason"> & { reason: ModerationReason | "none" | null };

async function applyDecision(tx: Ctx, row: CaseRow, input: DecisionInput) {
  await checkAssignment(tx, row, true);
  const target = caseTarget(row);
  const { kind, id, field } = target;
  const { outcome } = input;
  if (outcome !== "no_action" && !!field !== (outcome === "redact" || outcome === "unredact"))
    throw new DomainError("validation_failed", "invalid_visibility_target");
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
      basis: { policyVersion: CONTENT_POLICY_VERSION, target },
    })
    .returning();
  const decisionId = decision!.id;
  if (outcome !== "no_action")
    await setVisibility(
      tx,
      target,
      outcome === "hide" ? "hidden" : outcome === "redact" ? "redacted" : null,
      decisionId,
    );
  const ideaIds = await moderationIdeaIds(tx, kind, id);
  const actions = {
    hide: "moderation.hidden",
    restore: "moderation.restored",
    redact: "moderation.redacted",
    unredact: "moderation.unredacted",
    no_action: "moderation.no_action",
  } as const;
  // The public statement uses the existing independently redactable activity-note surface.
  await recordActivity(tx, {
    id: decisionId,
    action: actions[outcome],
    ideaIds,
    subject: { kind, id },
    note: input.statement,
    payload: { decisionId, reason: input.reason, automated: false, ...(field ? { field } : {}) },
  });
  await tx.db
    .update(moderationCases)
    .set({ state: "decided", decidedAt: sql`now()`, decisionId, assignedTo: null, assignedUntil: null })
    .where(eq(moderationCases.id, row.id));
  if (
    outcome !== "no_action" &&
    !field &&
    ["idea", "claim", "evidence", "argument", "comment", "initiative"].includes(kind)
  )
    await refreshIdeaMetrics(tx, ideaIds);
  return decisionDto(decision!);
}

export async function decideCase(ctx: Ctx, id: string, input: DecisionRequest) {
  authorize(ctx.actor, "moderation.decide");
  return inTransaction(ctx, async (tx) => applyDecision(tx, await lockCase(tx, id), input));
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
