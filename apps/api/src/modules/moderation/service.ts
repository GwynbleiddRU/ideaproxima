import { eq } from "drizzle-orm";
import type { ModerationRequest, ModeratableKind } from "@ideaproxima/contracts";
import { authorize } from "@ideaproxima/domain";
import {
  activities,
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

export async function moderate(ctx: Ctx, input: ModerationRequest): Promise<{ hidden: boolean }> {
  authorize(ctx.actor, "content.moderate");
  return inTransaction(ctx, async (tx) => {
    const { kind, id, field } = input.target;
    const hide = input.action === "hide";
    const ideaIds = await moderationIdeaIds(tx, kind, id);
    await setVisibility(tx, input.target, hide ? (field ? "redacted" : "hidden") : null, null);
    await recordActivity(tx, {
      action: field
        ? hide
          ? "moderation.redacted"
          : "moderation.unredacted"
        : hide
          ? "moderation.hidden"
          : "moderation.restored",
      ideaIds,
      subject: { kind, id },
      note: input.reason,
      payload: field ? { field } : {},
    });
    if (!field && ["idea", "claim", "evidence", "argument", "comment", "initiative"].includes(kind))
      await refreshIdeaMetrics(tx, ideaIds);
    return { hidden: hide };
  });
}
