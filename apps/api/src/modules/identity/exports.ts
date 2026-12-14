import { createHmac } from "node:crypto";
import { zip, strToU8 } from "fflate";
import { and, eq, gt, isNotNull, sql } from "drizzle-orm";
import { authorize, DomainError, notFound } from "@ideaproxima/domain";
import {
  accountExports,
  accountIdentities,
  accounts,
  activities,
  activityNotes,
  appeals,
  moderationDecisions,
  people,
  reports,
  securityEvents,
  sessions,
} from "../../db/schema";
import { queryRows } from "../../db/client";
import { inTransaction, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";
import { enqueue } from "../jobs/queue";
import { recordSecurityEvent } from "./security";
import { hashToken } from "./crypto";

export async function requestExport(ctx: Ctx) {
  authorize(ctx.actor, "account.manage");
  const personId = ctx.actor.id;
  await inTransaction(ctx, async (tx) => {
    await lockKey(tx, "account", personId);
    const [recent] = await tx.db
      .select({ id: accountExports.id })
      .from(accountExports)
      .where(
        and(
          eq(accountExports.personId, personId),
          gt(accountExports.requestedAt, sql`now() - interval '24 hours'`),
        ),
      )
      .limit(1);
    if (recent) throw new DomainError("conflict", "export_recent");
    const [row] = await tx.db
      .insert(accountExports)
      .values({ personId, expiresAt: sql`now() + interval '7 days'` })
      .returning({ id: accountExports.id });
    await enqueue(tx, { kind: "account.export", payload: { id: row!.id } });
    await recordSecurityEvent(tx, personId, "export_requested");
  });
}

// Only authored rows enter the archive. Keep operational credentials and other people's private case records out.
const authorship = {
  idea_revisions: "author_id",
  person_expertise: "person_id",
  idea_claims: "added_by",
  idea_stewards: "granted_by",
  stage_transitions: "decided_by",
  claims: "created_by",
  sources: "registered_by",
  evidence: "contributed_by",
  arguments: "author_id",
  idea_relations: "proposed_by",
  initiatives: "created_by",
  outcomes: "recorded_by",
  comments: "author_id",
  evaluations: "evaluator_id",
  stances: "person_id",
  involvements: "person_id",
} as const;

async function archiveData(tx: Ctx, id: string) {
  const [profile] = await tx.db.select().from(people).where(eq(people.id, id));
  const [account] = await tx.db
    .select({
      email: accounts.email,
      verifiedAt: accounts.emailVerifiedAt,
      createdAt: accounts.createdAt,
      locale: accounts.locale,
      contentLanguages: accounts.contentLanguages,
      establishedAt: accounts.establishedAt,
      termsVersion: accounts.termsVersion,
      termsAcceptedAt: accounts.termsAcceptedAt,
      confirmedMinimumAge: accounts.confirmedMinimumAge,
      ageConfirmedAt: accounts.ageConfirmedAt,
      restrictedUntil: accounts.restrictedUntil,
    })
    .from(accounts)
    .where(eq(accounts.personId, id));
  const contributions: Record<string, unknown> = {
    ideas: await queryRows(
      tx.db,
      sql`select ideas.id, ideas.created_at from ideas where ideas.proposed_by = ${id}`,
    ),
  };
  for (const [name, author] of Object.entries(authorship)) {
    const table = sql.identifier(name);
    contributions[name] = await queryRows(
      tx.db,
      sql`select ${table}.* from ${table} where ${table}.${sql.identifier(author)} = ${id}`,
    );
  }
  return {
    profile,
    account,
    contributions,
    identities: await tx.db.select().from(accountIdentities).where(eq(accountIdentities.personId, id)),
    sessions: await tx.db
      .select({
        id: sessions.id,
        createdAt: sessions.createdAt,
        expiresAt: sessions.expiresAt,
        revokedAt: sessions.revokedAt,
        lastUsedAt: sessions.lastUsedAt,
        userAgent: sessions.userAgent,
        mfaAt: sessions.mfaAt,
      })
      .from(sessions)
      .where(eq(sessions.personId, id)),
    securityEvents: await tx.db
      .select({
        kind: securityEvents.kind,
        createdAt: securityEvents.createdAt,
        userAgent: securityEvents.userAgent,
      })
      .from(securityEvents)
      .where(eq(securityEvents.personId, id)),
    activities: await tx.db
      .select({
        id: activities.id,
        action: activities.action,
        subject: activities.subjectId,
        kind: activities.subjectKind,
        at: activities.occurredAt,
        note: activityNotes.note,
      })
      .from(activities)
      .leftJoin(activityNotes, eq(activityNotes.id, activities.id))
      .where(eq(activities.actorId, id)),
    reports: await tx.db.select().from(reports).where(eq(reports.reporterId, id)),
    appeals: await tx.db.select().from(appeals).where(eq(appeals.appellantId, id)),
    decisions: await tx.db
      .select({
        id: moderationDecisions.id,
        statement: moderationDecisions.statement,
        internalNote: moderationDecisions.internalNote,
        createdAt: moderationDecisions.createdAt,
      })
      .from(moderationDecisions)
      .where(eq(moderationDecisions.decidedBy, id)),
  };
}

export function exportToken(key: string, id: string) {
  return createHmac("sha256", key)
    .update("account-export/v1/" + id)
    .digest("base64url");
}

export async function buildExport(ctx: Ctx, id: string) {
  if (!ctx.mail) throw new Error("Export worker requires mail configuration");
  const tokenHash = hashToken(exportToken(ctx.mail.key, id));
  await inTransaction(ctx, async (tx) => {
    const [row] = await tx.db
      .select({ personId: accountExports.personId, ready: accountExports.tokenHash })
      .from(accountExports)
      .where(and(eq(accountExports.id, id), gt(accountExports.expiresAt, sql`now()`)))
      .for("update");
    if (!row || row.ready) return;
    const json = strToU8(JSON.stringify(await archiveData(tx, row.personId)));
    const bytes = await new Promise<Uint8Array>((resolve, reject) =>
      zip({ "account.json": json }, { level: 1 }, (error, result) =>
        error ? reject(error) : resolve(result),
      ),
    );
    await tx.db
      .update(accountExports)
      .set({
        archive: Buffer.from(bytes).toString("base64"),
        tokenHash,
        expiresAt: sql`now() + interval '7 days'`,
      })
      .where(eq(accountExports.id, id));
    await enqueue(tx, {
      queue: "mail",
      kind: "mail.send",
      payload: { template: "export_ready", exportId: id },
    });
  });
}

export async function downloadExport(ctx: Ctx, id: string, token: string) {
  authorize(ctx.actor, "account.manage");
  const personId = ctx.actor.id;
  return inTransaction(ctx, async (tx) => {
    const [row] = await tx.db
      .select({ archive: accountExports.archive })
      .from(accountExports)
      .where(
        and(
          eq(accountExports.id, id),
          eq(accountExports.personId, personId),
          eq(accountExports.tokenHash, hashToken(token)),
          gt(accountExports.expiresAt, sql`now()`),
          isNotNull(accountExports.archive),
        ),
      )
      .for("update");
    if (!row?.archive) throw notFound("resource_not_found");
    // Keep the digest as a completion marker so replaying the build job cannot reissue a consumed export.
    await tx.db.update(accountExports).set({ archive: null }).where(eq(accountExports.id, id));
    return Buffer.from(row.archive, "base64");
  });
}
