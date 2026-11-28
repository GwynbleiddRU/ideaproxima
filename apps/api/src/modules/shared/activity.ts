import { activities, activityNotes } from "../../db/schema";
import type { Ctx } from "./context";

/**
 * The catalogue of domain actions written to the activity ledger. Adding an action is cheap; renaming one is
 * not (it is history) — treat these strings as a public, append-only vocabulary.
 */
export const ACTIVITY_ACTIONS = [
  "person.registered",
  "person.profile_updated",
  "expertise.declared",
  "expertise.revoked",
  "topic.created",
  "topic.translation_updated",
  "idea.proposed",
  "revision.published",
  "revision.proposed",
  "revision.accepted",
  "revision.rejected",
  "revision.withdrawn",
  "steward.appointed",
  "stage.changed",
  "claim.stated",
  "claim.linked",
  "claim.unlinked",
  "source.registered",
  "evidence.attached",
  "evidence.withdrawn",
  "argument.made",
  "argument.withdrawn",
  "evaluation.submitted",
  "evaluation.withdrawn",
  "stance.taken",
  "stance.retracted",
  "involvement.declared",
  "involvement.withdrawn",
  "relation.proposed",
  "relation.retracted",
  "initiative.created",
  "initiative.status_changed",
  "outcome.recorded",
  "comment.posted",
  "moderation.hidden",
  "moderation.restored",
  "moderation.redacted",
  "moderation.unredacted",
  "moderation.person_deactivated",
  "moderation.person_reactivated",
  /** Written only by the operator erasure procedure (docs/developer/operations.md), never by the API. */
  "moderation.erased",
  "person.role_changed",
] as const;
export type ActivityAction = (typeof ACTIVITY_ACTIONS)[number];

/** Actions that count as contributing knowledge to an idea (as opposed to signalling about it). */
export const KNOWLEDGE_ACTIONS: readonly ActivityAction[] = [
  "idea.proposed",
  "revision.published",
  "revision.proposed",
  "claim.stated",
  "claim.linked",
  "evidence.attached",
  "argument.made",
  "comment.posted",
  "relation.proposed",
  "initiative.created",
  "outcome.recorded",
];

export type SubjectKind =
  | "person"
  | "topic"
  | "expertise"
  | "idea"
  | "revision"
  | "steward"
  | "stage_transition"
  | "claim"
  | "idea_claim"
  | "source"
  | "evidence"
  | "argument"
  | "evaluation_submission"
  | "stance"
  | "involvement"
  | "relation"
  | "initiative"
  | "outcome"
  | "comment"
  | "activity_note";

export interface ActivityEntry {
  action: ActivityAction;
  subject: { kind: SubjectKind; id: string };
  ideaIds?: readonly string[];
  payload?: Record<string, unknown>;
  note?: string;
}

/** Only metadata owned by each verb crosses the ledger boundary, including for pre-migration rows. */
const payloadKeys: Partial<Record<ActivityAction, readonly string[]>> = {
  "person.profile_updated": ["fields"],
  "person.role_changed": ["from", "to"],
  "topic.translation_updated": ["locale"],
  "expertise.declared": ["topicId", "basis"],
  "expertise.revoked": ["topicId"],
  "idea.proposed": ["revisionId"],
  "revision.published": ["number"],
  "revision.proposed": ["number"],
  "revision.accepted": ["number", "authorId"],
  "revision.rejected": ["number", "authorId"],
  "revision.withdrawn": ["number"],
  "steward.appointed": ["personId"],
  "stage.changed": ["from", "to"],
  "claim.linked": ["claimId", "role"],
  "claim.unlinked": ["claimId", "role"],
  "evidence.attached": ["claimId", "stance", "sourceId", "outcomeId"],
  "evidence.withdrawn": ["claimId"],
  "argument.made": ["target", "stance"],
  "evaluation.submitted": ["target", "dimensions"],
  "evaluation.withdrawn": ["dimensions"],
  "stance.taken": ["kind"],
  "stance.retracted": ["kind", "displacedBy"],
  "involvement.declared": ["capacity", "status", "previous"],
  "involvement.withdrawn": ["capacity"],
  "relation.proposed": ["type", "fromIdeaId", "toIdeaId"],
  "relation.retracted": ["type"],
  "initiative.created": ["kind", "status"],
  "initiative.status_changed": ["from", "to", "on"],
  "outcome.recorded": ["initiativeId", "result", "hasLessons"],
  "comment.posted": ["kind", "parentId"],
  "moderation.redacted": ["field"],
  "moderation.unredacted": ["field"],
};

export function activityPayload(action: string, stored: Record<string, unknown>) {
  const result: Record<string, unknown> = {};
  for (const key of Object.hasOwn(payloadKeys, action) ? (payloadKeys[action as ActivityAction] ?? []) : []) {
    if (!Object.hasOwn(stored, key)) continue;
    if (key === "target") {
      const target = stored.target as { kind?: unknown; id?: unknown } | null;
      if (target?.id && target.kind) result.target = { id: target.id, kind: target.kind };
    } else result[key] = stored[key];
  }
  return result;
}

/** Appends to the ledger. Must be called inside the same transaction as the fact it records. */
export async function recordActivity(ctx: Ctx, entry: ActivityEntry): Promise<void> {
  const insert = ctx.db.insert(activities).values({
    actorId: ctx.actor?.id ?? null,
    action: entry.action,
    ideaIds: [...new Set(entry.ideaIds ?? [])],
    subjectKind: entry.subject.kind,
    subjectId: entry.subject.id,
    payload: activityPayload(entry.action, entry.payload ?? {}),
  });
  if (entry.note) {
    const [row] = await insert.returning({ id: activities.id });
    await ctx.db.insert(activityNotes).values({ id: row!.id, note: entry.note });
  } else await insert;
}
