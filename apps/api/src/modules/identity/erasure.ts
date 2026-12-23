import { randomBytes } from "node:crypto";
import { and, eq, gt, isNull, or, sql } from "drizzle-orm";
import { authorize, DomainError } from "@ideaproxima/domain";
import { accounts, accountTokens, erasureLog, people, securityEvents, sessions } from "../../db/schema";
import { recordActivity } from "../shared/activity";
import { insideTransaction, inTransaction, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";
import { indexSubject } from "../search/indexing";
import { enqueue } from "../jobs/queue";
import { verifyPassword } from "./crypto";
import { recordSecurityEvent } from "./security";
import { revokeAllSessions } from "./sessions";

const deadline = sql<Date>`${accounts.deletionRequestedAt} + interval '14 days'`.mapWith(accounts.createdAt);

export async function requestErasure(ctx: Ctx, password: string, sessionId: string | null) {
  authorize(ctx.actor, "account.manage");
  const personId = ctx.actor.id;
  const [account] = await ctx.db
    .select({ hash: accounts.passwordHash })
    .from(accounts)
    .where(eq(accounts.personId, personId));
  if (!account?.hash || !(await verifyPassword(password, account.hash)))
    throw new DomainError("forbidden", "incorrect_current_password");
  const hash = account.hash;
  return inTransaction(ctx, async (tx) => {
    await lockKey(tx, "account", personId);
    const [active] = sessionId
      ? await tx.db
          .select({ id: sessions.id })
          .from(sessions)
          .where(
            and(
              eq(sessions.id, sessionId),
              eq(sessions.personId, personId),
              isNull(sessions.revokedAt),
              gt(sessions.expiresAt, sql`now()`),
            ),
          )
      : [];
    if (!active) throw new DomainError("unauthenticated", "sign_in_required");
    const [changed] = await tx.db
      .update(accounts)
      .set({ deletionRequestedAt: sql`date_trunc('milliseconds', clock_timestamp())` })
      .where(and(eq(accounts.personId, personId), eq(accounts.passwordHash, hash)))
      .returning({ due: deadline });
    if (!changed) throw new DomainError("forbidden", "incorrect_current_password");
    await revokeAllSessions(tx.db, personId);
    await recordSecurityEvent(tx, personId, "deletion_requested");
    await enqueue(tx, { kind: "account.erase", payload: { personId }, runAt: changed.due });
    return { scheduledFor: changed.due.toISOString() };
  });
}

/** Call under the account lock after validating the last required sign-in credential. */
export async function cancelDeletionOnSignIn(tx: Ctx, personId: string) {
  const [account] = await tx.db
    .select({
      requested: accounts.deletionRequestedAt,
      expired: sql<boolean>`${deadline} <= clock_timestamp()`,
    })
    .from(accounts)
    .where(eq(accounts.personId, personId));
  if (!account) throw new DomainError("unauthenticated", "wrong_credentials");
  if (!account.requested) return false;
  if (account.expired) throw new DomainError("unauthenticated", "wrong_credentials");
  await tx.db.update(accounts).set({ deletionRequestedAt: null }).where(eq(accounts.personId, personId));
  await recordSecurityEvent(tx, personId, "deletion_cancelled");
  return true;
}

/** The operator restore path uses the same transaction, with a separately verified journal entry. */
export async function eraseAccount(ctx: Ctx, personId: string, mode: "scheduled" | "operator") {
  const journal = ctx.erasureJournal;
  if (journal && insideTransaction(ctx)) throw new Error("Cannot acknowledge a savepoint");
  const committed = await inTransaction(ctx, async (tx) => {
    await lockKey(tx, "account", personId);
    const [account] = await tx.db
      .select({ due: sql<boolean>`${deadline} <= clock_timestamp()`, email: accounts.email })
      .from(accounts)
      .where(eq(accounts.personId, personId));
    if (!account) {
      // Retry after a crash between database commit and remote acknowledgement.
      if (!journal) return false;
      const [logged] = await tx.db.select().from(erasureLog).where(eq(erasureLog.personId, personId));
      return !!logged;
    }
    if (mode === "scheduled" && !account.due) return false;
    await tx.db
      .delete(accountTokens)
      .where(
        or(
          eq(accountTokens.personId, personId),
          and(isNull(accountTokens.personId), eq(accountTokens.email, account.email)),
        ),
      );
    await tx.db.delete(sessions).where(eq(sessions.personId, personId));
    await tx.db.delete(securityEvents).where(eq(securityEvents.personId, personId));
    await tx.db.delete(accounts).where(eq(accounts.personId, personId));
    let handle = "former-" + personId.slice(0, 8);
    for (;;) {
      await lockKey(tx, "handle", handle);
      if (!(await tx.db.select({ id: people.id }).from(people).where(eq(people.handle, handle))).length)
        break;
      handle = "former-" + randomBytes(8).toString("hex");
    }
    await tx.db
      .update(people)
      .set({
        handle,
        displayName: "Former contributor",
        languages: [],
        capacities: [],
        affiliation: "",
        bio: "",
        role: "member",
        deactivatedAt: new Date(),
      })
      .where(eq(people.id, personId));
    await indexSubject(tx, { kind: "person", id: personId });
    // A restore may already have imported the original journal entry alongside older account data.
    await tx.db.insert(erasureLog).values({ personId }).onConflictDoNothing();
    await recordActivity(tx, {
      actorId: personId,
      action: "person.deleted",
      subject: { kind: "person", id: personId },
    });
    // Retry-safe reservation only. Its existence alone never authorises replay.
    await journal?.prepare(personId);
    return true;
  });
  if (committed) await journal?.acknowledge(personId);
}
