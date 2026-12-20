import { and, eq, isNull, sql } from "drizzle-orm";
import { notFound } from "@ideaproxima/domain";
import { queryRows, type Database } from "../../db/client";
import {
  argumentsTable,
  claims,
  comments,
  evidence,
  ideaClaims,
  ideaRelations,
  ideas,
  initiatives,
} from "../../db/schema";
import { isModerator, type Ctx } from "./context";

/**
 * Resolution of polymorphic targets (things that can be evaluated or moderated): does it exist, who created it,
 * and which ideas' timelines and metrics does an action on it touch.
 */
export type TargetKind = "idea" | "claim" | "evidence" | "argument" | "relation" | "comment" | "initiative";

export interface ResolvedTarget {
  kind: TargetKind;
  id: string;
  creatorId: string;
  hidden: boolean;
  ideaIds: string[];
}

/** Ideas that currently rely on a claim. */
export async function ideasUsingClaim(db: Database, claimId: string): Promise<string[]> {
  const rows = await db
    .selectDistinct({ ideaId: ideaClaims.ideaId })
    .from(ideaClaims)
    .where(and(eq(ideaClaims.claimId, claimId), isNull(ideaClaims.removedAt)));
  return rows.map((r) => r.ideaId);
}

/** Ideas an argument ultimately concerns, walking up rebuttal chains. */
export async function ideasForArgument(db: Database, argumentId: string): Promise<string[]> {
  const rows = await queryRows<{ id: string }>(
    db,
    sql`with recursive chain as (
    select a.idea_id,a.claim_id,a.parent_argument_id,0 as depth from arguments a where a.id=${argumentId}
    union all select a.idea_id,a.claim_id,a.parent_argument_id,c.depth+1 from chain c
    join arguments a on a.id=c.parent_argument_id where c.depth<50)
    select c.idea_id as id from chain c where c.idea_id is not null
    union select ic.idea_id from chain c join idea_claims ic on ic.claim_id=c.claim_id where ic.removed_at is null`,
  );
  return rows.map((r) => r.id);
}

/** Loads a target; hidden targets are not found for non-moderators. */
export async function resolveTarget(ctx: Ctx, kind: TargetKind, id: string): Promise<ResolvedTarget> {
  const target = await recordedTarget(ctx.db, kind, id);
  if (target.hidden && !isModerator(ctx)) throw notFound(`${kind}_not_found`);
  return target;
}

/** Internal fact lookup for moderation jobs that already have a recorded decision. */
export async function recordedTarget(db: Database, kind: TargetKind, id: string): Promise<ResolvedTarget> {
  let found: Omit<ResolvedTarget, "kind" | "id"> | null = null;
  switch (kind) {
    case "idea": {
      const [r] = await db.select().from(ideas).where(eq(ideas.id, id));
      if (r) found = { creatorId: r.proposedBy, hidden: !!r.hiddenAt, ideaIds: [r.id] };
      break;
    }
    case "claim": {
      const [r] = await db.select().from(claims).where(eq(claims.id, id));
      if (r)
        found = { creatorId: r.createdBy, hidden: !!r.hiddenAt, ideaIds: await ideasUsingClaim(db, r.id) };
      break;
    }
    case "evidence": {
      const [r] = await db.select().from(evidence).where(eq(evidence.id, id));
      if (r)
        found = {
          creatorId: r.contributedBy,
          hidden: !!r.hiddenAt,
          ideaIds: await ideasUsingClaim(db, r.claimId),
        };
      break;
    }
    case "argument": {
      const [r] = await db.select().from(argumentsTable).where(eq(argumentsTable.id, id));
      if (r)
        found = { creatorId: r.authorId, hidden: !!r.hiddenAt, ideaIds: await ideasForArgument(db, r.id) };
      break;
    }
    case "relation": {
      const [r] = await db.select().from(ideaRelations).where(eq(ideaRelations.id, id));
      if (r)
        found = { creatorId: r.proposedBy, hidden: !!r.retractedAt, ideaIds: [r.fromIdeaId, r.toIdeaId] };
      break;
    }
    case "comment": {
      const [r] = await db.select().from(comments).where(eq(comments.id, id));
      if (r) found = { creatorId: r.authorId, hidden: !!r.hiddenAt, ideaIds: [r.ideaId] };
      break;
    }
    case "initiative": {
      const [r] = await db.select().from(initiatives).where(eq(initiatives.id, id));
      if (r) found = { creatorId: r.createdBy, hidden: !!r.hiddenAt, ideaIds: [r.ideaId] };
      break;
    }
  }
  if (!found) throw notFound(`${kind}_not_found`);
  return { kind, id, ...found };
}
