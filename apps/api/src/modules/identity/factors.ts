import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { authorize, DomainError } from "@ideaproxima/domain";
import { accountTotp, people, sessions } from "../../db/schema";
import { inTransaction, type Ctx } from "../shared/context";
import { lockKey } from "../shared/locks";
import { cancelDeletionOnSignIn } from "./erasure";
import { hashToken, newSessionToken } from "./crypto";
import { revokeAllSessions } from "./sessions";
import { recordSecurityEvent } from "./security";

const invalid = () => new DomainError("forbidden", "factor_invalid");
const unauthenticated = () => new DomainError("unauthenticated", "sign_in_required");
function encryptionKey(key?: string) {
  if (!key) throw new DomainError("unavailable", "factor_unavailable");
  return Buffer.from(key, "base64");
}

function seal(secret: Buffer, key: Buffer, personId: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  cipher.setAAD(Buffer.from(personId));
  const ciphertext = Buffer.concat([cipher.update(secret), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString("base64");
}

function openSecret(encrypted: string, key: Buffer, personId: string) {
  const bytes = Buffer.from(encrypted, "base64");
  const cipher = createDecipheriv("aes-256-gcm", key, bytes.subarray(0, 12));
  cipher.setAAD(Buffer.from(personId));
  cipher.setAuthTag(bytes.subarray(12, 28));
  return Buffer.concat([cipher.update(bytes.subarray(28)), cipher.final()]);
}

/** Provision 160 bits in unpadded RFC 4648 base32 for manual entry. */
function setupKey(secret: Buffer) {
  const bits = Array.from(secret, (byte) => byte.toString(2).padStart(8, "0")).join("");
  return bits
    .match(/.{5}/g)!
    .map((group) => "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"[parseInt(group, 2)])
    .join("");
}

export function totp(secret: Buffer, step: number) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const digest = createHmac("sha1", secret).update(counter).digest();
  const offset = digest[digest.length - 1]! & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

async function consumeCode(tx: Ctx, factor: typeof accountTotp.$inferSelect, code: string, key?: string) {
  const owner = eq(accountTotp.personId, factor.personId);
  if (/^\d{6}$/.test(code)) {
    const secret = openSecret(factor.secretEncrypted, encryptionKey(key), factor.personId);
    const now = Math.floor(Date.now() / 30_000);
    for (const step of [now, now - 1, now + 1]) {
      if (
        step > (factor.lastStep ?? -1) &&
        timingSafeEqual(Buffer.from(totp(secret, step)), Buffer.from(code))
      ) {
        await tx.db.update(accountTotp).set({ lastStep: step }).where(owner);
        return;
      }
    }
  } else {
    const digest = hashToken(code);
    if (factor.recoveryHashes.includes(digest)) {
      await tx.db
        .update(accountTotp)
        .set({ recoveryHashes: factor.recoveryHashes.filter((hash) => hash !== digest) })
        .where(owner);
      return;
    }
  }
  throw invalid();
}

function withSession<T>(
  ctx: Ctx,
  id: string | null,
  work: (tx: Ctx, session: typeof sessions.$inferSelect) => Promise<T>,
) {
  authorize(ctx.actor, "account.manage");
  const personId = ctx.actor.id;
  if (!id) throw unauthenticated();
  return inTransaction(ctx, async (tx) => {
    await lockKey(tx, "account", personId);
    const [row] = await tx.db
      .select({ session: sessions })
      .from(sessions)
      .innerJoin(people, eq(people.id, sessions.personId))
      .where(
        and(
          eq(sessions.id, id),
          eq(sessions.personId, personId),
          isNull(sessions.revokedAt),
          isNull(people.deactivatedAt),
          gt(sessions.expiresAt, sql`clock_timestamp()`),
        ),
      )
      .for("update");
    if (!row) throw unauthenticated();
    return work(tx, row.session);
  });
}

export function setupFactor(ctx: Ctx, id: string | null, key?: string) {
  return withSession(ctx, id, async (tx, session) => {
    const personId = session.personId;
    const [existing] = await tx.db.select().from(accountTotp).where(eq(accountTotp.personId, personId));
    if (existing?.confirmedAt) throw new DomainError("conflict", "factor_enabled");
    const secret = randomBytes(20);
    const setup = { secretEncrypted: seal(secret, encryptionKey(key), personId), setupSession: session.id };
    await tx.db
      .insert(accountTotp)
      .values({ personId, ...setup })
      .onConflictDoUpdate({ target: accountTotp.personId, set: setup });
    return { secret: setupKey(secret) };
  });
}

export function confirmFactor(ctx: Ctx, id: string | null, code: string, key?: string) {
  return withSession(ctx, id, async (tx, session) => {
    const personId = session.personId;
    const owner = eq(accountTotp.personId, personId);
    const [factor] = await tx.db.select().from(accountTotp).where(owner);
    if (!factor || factor.confirmedAt || factor.setupSession !== id) throw invalid();
    await consumeCode(tx, factor, code, key);
    const codes = Array.from({ length: 10 }, () => randomBytes(12).toString("hex"));
    const now = new Date();
    await tx.db
      .update(accountTotp)
      .set({ confirmedAt: now, recoveryHashes: codes.map(hashToken) })
      .where(owner);
    await revokeAllSessions(tx.db, personId, session.id);
    await tx.db.update(sessions).set({ mfaAt: now }).where(eq(sessions.id, session.id));
    await recordSecurityEvent(tx, personId, "factor_enabled");
    return { codes };
  });
}

export function removeFactor(ctx: Ctx, id: string | null, code: string, key?: string) {
  return withSession(ctx, id, async (tx, session) => {
    const personId = session.personId;
    const owner = eq(accountTotp.personId, personId);
    const [factor] = await tx.db.select().from(accountTotp).where(owner);
    if (!factor?.confirmedAt) throw invalid();
    await consumeCode(tx, factor, code, key);
    await tx.db.delete(accountTotp).where(owner);
    await revokeAllSessions(tx.db, personId, session.id);
    await tx.db.update(sessions).set({ mfaAt: null }).where(eq(sessions.id, session.id));
    await recordSecurityEvent(tx, personId, "factor_removed");
  });
}

export function verifyFactor(
  ctx: Ctx,
  id: string | null,
  sessionHash: string | null,
  code: string,
  ttlDays: number,
  key?: string,
) {
  return withSession(ctx, id, async (tx, session) => {
    if (session.tokenHash !== sessionHash) throw unauthenticated();
    const [factor] = await tx.db.select().from(accountTotp).where(eq(accountTotp.personId, session.personId));
    if (!factor?.confirmedAt) throw invalid();
    await consumeCode(tx, factor, code, key);
    const token = newSessionToken();
    const expiresAt = session.factorPending ? new Date(Date.now() + ttlDays * 86_400_000) : session.expiresAt;
    const deletionCancelled = session.factorPending && (await cancelDeletionOnSignIn(tx, session.personId));
    await tx.db
      .update(sessions)
      .set({ tokenHash: hashToken(token), expiresAt, factorPending: false, mfaAt: new Date() })
      .where(eq(sessions.id, session.id));
    if (session.factorPending) await recordSecurityEvent(tx, session.personId, "signed_in");
    await recordSecurityEvent(tx, session.personId, "factor_verified");
    return { token, expiresAt: expiresAt.toISOString(), deletionCancelled };
  });
}
