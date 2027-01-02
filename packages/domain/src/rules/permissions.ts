import { DomainError } from "../errors";
import type { PersonRole } from "../vocabulary/people";
import type { TrustTier } from "./rate-limits";

/**
 * Authorization policy. One table, one function — every permission decision in the system goes through here
 * so the rules are reviewable in one place and covered by one test matrix.
 *
 * Principles:
 *  - Reading is public (the archive is a public good). Hidden content is visible to moderators only.
 *  - Public writes require verified email, independently of role, account age and trust tier.
 *  - Any verified member may propose a revision. Publishing it requires stewardship or staff authority.
 *  - Nobody can edit or delete recorded facts (evaluations, evidence, transitions); they can only be
 *    superseded, withdrawn, or hidden by moderation — and all of that is itself recorded.
 */
export const ACTIONS = [
  "account.manage", // private settings and security history of the actor's own account
  "profile.publish", // public fields and identifiers, including ORCID
  "idea.propose",
  "idea.revise", // publish a revision directly
  "idea.revision.propose", // propose a revision for stewards to decide
  "idea.revision.decide", // accept / reject a proposed revision
  "idea.stage.transition",
  "idea.steward.appoint",
  "knowledge.contribute", // claims, evidence, arguments, relations, initiatives, outcomes, comments, sources
  "signal.express", // evaluations, stances, involvement
  "initiative.manage", // update status / record outcomes of an initiative
  "contribution.withdraw", // withdraw one's own evidence, argument or revision proposal
  "structure.curate", // unlink a claim from an idea, retract a relation
  "content.report",
  "moderation.review",
  "moderation.decide",
  "moderation.appeal",
  "person.restrict",
  "content.moderate", // direct hide / restore
  "expertise.verify",
  "topic.manage",
  "person.moderate", // deactivate / reactivate an account
  "role.assign", // change a person's platform role
] as const;
export type Action = (typeof ACTIONS)[number];

export interface Actor {
  id: string;
  role: PersonRole;
  trust: TrustTier;
  emailVerified: boolean;
  /** Deactivated accounts keep their history but cannot act. */
  active: boolean;
  /** Set by the session resolver when a privileged action needs a fresh second factor. */
  staffFactorMissing?: boolean;
}

export interface PermissionContext {
  /** Actor is a current steward/originator of the idea in question. */
  isSteward?: boolean;
  /** Actor created the resource in question (e.g. the initiative). */
  isCreator?: boolean;
  /** Role of the person being acted upon (account moderation). */
  targetRole?: PersonRole;
  reportedCase?: boolean;
  originalReviewer?: boolean;
  receivedFromDeactivatedAuthor?: boolean;
}

const isModerator = (a: Actor) => a.role === "moderator" || a.role === "admin";

const POLICY: Record<Action, (a: Actor, ctx: PermissionContext) => boolean> = {
  "account.manage": () => true,
  "profile.publish": () => true,
  "idea.propose": () => true,
  "idea.revise": (a, c) => !!c.isSteward || isModerator(a),
  "idea.revision.propose": () => true,
  "idea.revision.decide": (a, c) => !!c.isSteward || isModerator(a),
  "idea.stage.transition": (a, c) => !!c.isSteward || isModerator(a),
  "idea.steward.appoint": (a, c) => !!c.isSteward || isModerator(a),
  "knowledge.contribute": () => true,
  "signal.express": () => true,
  "initiative.manage": (a, c) => !!c.isCreator || !!c.isSteward || isModerator(a),
  "contribution.withdraw": (a, c) => !!c.isCreator || isModerator(a),
  "structure.curate": (a, c) => !!c.isCreator || !!c.isSteward || isModerator(a),
  "content.report": () => true,
  "moderation.review": (a) => isModerator(a),
  "moderation.decide": (a, c) => isModerator(a) && !c.isCreator && !c.reportedCase && !c.originalReviewer,
  "moderation.appeal": (a, c) => !!c.isCreator || (isModerator(a) && !!c.receivedFromDeactivatedAuthor),
  "person.restrict": (a, c) =>
    !c.isCreator && (a.role === "admin" || (a.role === "moderator" && c.targetRole === "member")),
  "content.moderate": (a) => isModerator(a),
  "expertise.verify": (a) => isModerator(a),
  "topic.manage": (a) => a.role === "admin",
  // Moderators may act on members; only admins may act on moderators and admins.
  "person.moderate": (a, c) =>
    !c.isCreator && (a.role === "admin" || (a.role === "moderator" && c.targetRole === "member")),
  "role.assign": (a) => a.role === "admin",
};

function needsStaffFactor(actor: Actor, action: Action, ctx: PermissionContext) {
  return actor.staffFactorMissing && isModerator(actor) && !POLICY[action]({ ...actor, role: "member" }, ctx);
}

// New actions require verification by default. Keep private account and case access
// subject to the same role, ownership, independence and second-factor checks as before.
const privateActions = new Set<Action>([
  "account.manage",
  "content.report",
  "moderation.review",
  "moderation.appeal",
]);

export function can(actor: Actor | null, action: Action, ctx: PermissionContext = {}): boolean {
  if (!actor || !actor.active) return false;
  if (!actor.emailVerified && !privateActions.has(action)) return false;
  return POLICY[action](actor, ctx) && !needsStaffFactor(actor, action, ctx);
}

/** Throws `unauthenticated` for anonymous actors and `forbidden` when the policy denies. */
export function authorize(
  actor: Actor | null,
  action: Action,
  ctx: PermissionContext = {},
): asserts actor is Actor {
  if (!actor) throw new DomainError("unauthenticated", "sign_in_required");
  if (can(actor, action, ctx)) return;
  if (actor.active && POLICY[action](actor, ctx) && needsStaffFactor(actor, action, ctx))
    throw new DomainError("forbidden", "mfa_required");
  if ((action === "person.restrict" || action === "person.moderate") && ctx.isCreator && isModerator(actor))
    throw new DomainError("invariant_violated", "self_account_moderation");
  if (action === "moderation.decide" && actor.active && isModerator(actor)) {
    if (ctx.isCreator) throw new DomainError("forbidden", "own_content");
    if (ctx.reportedCase) throw new DomainError("forbidden", "own_report");
    if (ctx.originalReviewer) throw new DomainError("forbidden", "appeal_independent_reviewer");
  }
  throw new DomainError("forbidden", "action_forbidden", { action });
}
