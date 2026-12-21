import { invalidateTopics } from "../catalog/service";
import { indexSubject } from "../search/indexing";
import { and, eq, inArray, sql } from "drizzle-orm";
import type { ModeratableKind } from "@ideaproxima/contracts";
import { DomainError, notFound } from "@ideaproxima/domain";
import { isModerator, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";
import { surfaces } from "./surfaces";
import {
  activities,
  contentVisibility,
  ideaRevisions,
  ideas,
  evaluations,
  initiatives,
  involvements,
  outcomes,
  stageTransitions,
} from "../../db/schema";
import { recordedTarget } from "../shared/targets";
import { enqueue } from "../jobs/queue";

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

type Subject = { kind: ModeratableKind; id: string; field?: string };
type State = typeof contentVisibility.$inferSelect.state;

/** The caller owns the transaction, including the ledger entry and any dependent projections. */
export async function setVisibility(
  tx: Ctx,
  subject: Subject,
  state: State | null,
  decisionId: string,
  options: { ifChanged?: boolean; expectedDecision?: string } = {},
) {
  const { kind, id, field = "" } = subject;
  const group = surfaces[kind];
  const supported = field
    ? group.fields && Object.hasOwn(group.fields, field) && (state === null || state === "redacted")
    : group.whole && state !== "redacted";
  if (!supported) throw new DomainError("validation_failed", "invalid_visibility_target");
  await lockKey(tx, "visibility", kind, id);
  const [exists] = await tx.db
    .select({ author: sql<string | null>`${group.author}` })
    .from(group.table)
    .where(eq(group.id, id))
    .limit(1);
  if (!exists) throw notFound("visibility_subject_not_found");
  if (kind === "revision" && !field && state) {
    // Acceptance uses this same idea row lock before reading the proposal.
    const [parent] = await tx.db
      .select({ current: ideas.currentRevisionId })
      .from(ideas)
      .innerJoin(ideaRevisions, eq(ideaRevisions.ideaId, ideas.id))
      .where(eq(ideaRevisions.id, id))
      .for("no key update", { of: ideas });
    if (parent?.current === id) {
      if (options.ifChanged) return false;
      throw new DomainError("conflict", "current_revision_visibility");
    }
  }
  const key = { subjectKind: kind, subjectId: id, field };
  const where = and(
    eq(contentVisibility.subjectKind, kind),
    eq(contentVisibility.subjectId, id),
    eq(contentVisibility.field, field),
  );
  const [prior] = await tx.db
    .select({ state: contentVisibility.state, decisionId: contentVisibility.decisionId })
    .from(contentVisibility)
    .where(where);
  if (options.expectedDecision && prior?.decisionId !== options.expectedDecision) {
    if (options.ifChanged) return false;
    throw new DomainError("conflict", "decision_superseded");
  }
  if (options.ifChanged && (prior?.state ?? null) === state) return false;
  if ((prior?.state ?? null) === state && !options.expectedDecision)
    throw new DomainError("conflict", state ? "already_hidden" : "already_visible");
  if (state) {
    await tx.db
      .insert(contentVisibility)
      .values({ ...key, state, decisionId })
      .onConflictDoUpdate({
        target: [contentVisibility.subjectKind, contentVisibility.subjectId, contentVisibility.field],
        set: { state, decisionId, since: sql`now()` },
      });
  } else await tx.db.delete(contentVisibility).where(where);
  if (!field && group.whole) {
    const table = group.table;
    await tx.db
      .update(table)
      .set({ hiddenAt: state ? sql`now()` : null })
      .where(eq(table.id, id));
  }
  if (
    kind === "idea" ||
    kind === "claim" ||
    kind === "argument" ||
    kind === "source" ||
    (kind === "person" && field === "displayName")
  ) {
    await indexSubject(tx, { kind, id });
  }
  if (kind === "idea") invalidateTopics(tx);
  const ideaIds = await moderationIdeaIds(tx, kind, id);
  await enqueue(tx, {
    kind: "cache.purge",
    priority: 10,
    payload: { kind, id, ideaIds, author: exists.author, field },
  });
  return ideaIds;
}

/** One sparse lookup for a list. Only replace fields that this particular projection exposes. */
export async function fieldRedactions(ctx: Ctx, kind: ModeratableKind, ids: string[]) {
  const byId = new Map<string, string[]>();
  if (!isModerator(ctx) && ids.length) {
    const rows = await ctx.db
      .select({ id: contentVisibility.subjectId, field: contentVisibility.field })
      .from(contentVisibility)
      .where(
        and(
          eq(contentVisibility.subjectKind, kind),
          inArray(contentVisibility.subjectId, [...new Set(ids)]),
          eq(contentVisibility.state, "redacted"),
        ),
      );
    for (const { id, field } of rows) byId.set(id, [...(byId.get(id) ?? []), field]);
  }
  return <T extends Record<string, string | null>>(id: string, fields: T): T & { redacted?: true } => {
    const result = { ...fields };
    let redacted = false;
    for (const field of byId.get(id) ?? []) {
      if (!Object.hasOwn(fields, field)) continue;
      Object.assign(result, {
        [field]: field === "displayName" ? fields.handle : field === "url" ? null : "",
      });
      redacted = true;
    }
    return redacted ? { ...result, redacted: true } : result;
  };
}
