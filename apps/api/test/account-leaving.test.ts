import { randomBytes } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { ACTIONS, authorize, can, type Actor } from "@ideaproxima/domain";
import {
  accounts,
  accountIdentities,
  accountTokens,
  accountTotp,
  accountExports,
  activities,
  erasureLog,
  ideaRevisions,
  jobs,
  people,
  securityEvents,
  sessions,
} from "../src/db/schema";
import { eraseAccount } from "../src/modules/identity/erasure";
import { ErasureJournal } from "../src/modules/identity/erasure-journal";
import { inTransaction } from "../src/modules/shared/context";
import { totp } from "../src/modules/identity/factors";
import { sqlState } from "../src/db/errors";
import { buildExport } from "../src/modules/identity/exports";
import { drainJobs } from "../src/modules/jobs/runner";
import { createHarness, type Harness } from "./harness";

let h: Harness;
const messages: string[] = [];
const password = "correct horse battery";
beforeAll(async () => {
  h = await createHarness({ STAFF_MFA_REQUIRED: "true", SECRETS_KEY: randomBytes(32).toString("base64") });
  h.ctx.mail = {
    key: "test-mail-key",
    baseUrl: "https://example.test",
    sender: {
      async send(mail) {
        messages.push(mail.text);
      },
    },
  };
});
afterAll(() => h.close());
function decodeKey(key: string) {
  const bits = Array.from(key, (ch) =>
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567".indexOf(ch).toString(2).padStart(5, "0"),
  ).join("");
  return Buffer.from(bits.match(/.{8}/g)!.map((byte) => parseInt(byte, 2)));
}
async function enroll(token: string) {
  const setup = await h.call("POST", "/me/mfa/totp/setup", { token, body: {} });
  expect(setup.status).toBe(200);
  const code = totp(decodeKey(setup.body.secret), Math.floor(Date.now() / 30000));
  const confirm = await h.call("POST", "/me/mfa/totp/confirm", { token, body: { code } });
  expect(confirm.status).toBe(200);
  return { secret: setup.body.secret as string, codes: confirm.body.codes as string[], code };
}

it("matches the RFC 6238 SHA-1 vectors truncated to six digits", () => {
  const seed = Buffer.from("12345678901234567890");
  expect(totp(seed, 1)).toBe("287082");
  expect(totp(seed, Math.floor(1111111109 / 30))).toBe("081804");
});
it("requires a fresh factor for every action granted only by staff authority", () => {
  const staff: Actor = { id: "staff", role: "admin", active: true, emailVerified: true, trust: "staff" };
  const member: Actor = { ...staff, role: "member" };
  const context = { targetRole: "member" as const };
  const staffOnly = ACTIONS.filter((action) => can(staff, action, context) && !can(member, action, context));
  expect(staffOnly).toEqual(
    expect.arrayContaining([
      "content.moderate",
      "person.moderate",
      "role.assign",
      "topic.manage",
      "moderation.review",
      "moderation.decide",
      "person.restrict",
      "expertise.verify",
    ]),
  );
  for (const action of staffOnly) {
    expect(() => authorize({ ...staff, staffFactorMissing: true }, action, context)).toThrow(
      expect.objectContaining({ reason: "mfa_required" }),
    );
    expect(() => authorize(staff, action, context)).not.toThrow();
  }
  expect(can({ ...staff, staffFactorMissing: true }, "idea.revise", { isSteward: true })).toBe(true);
});
it("locks staff review after twelve hours, rotates the challenge and consumes a recovery code once", async () => {
  const staff = await h.user("factor-reviewer", "moderator");
  const login = () =>
    h.call("POST", "/auth/login", { body: { email: "factor-reviewer@example.test", password } });
  const review = (token: string) => h.call("GET", "/moderation/cases", { token });
  expect((await review(staff.token)).body.error.details.reason).toBe("mfa_required");
  const other = await login();
  const factor = await enroll(staff.token);
  expect((await review(staff.token)).status).toBe(200);
  expect((await h.call("GET", "/me", { token: other.body.token })).status).toBe(401);
  const [stored] = await h.db.select().from(accountTotp).where(eq(accountTotp.personId, staff.id));
  expect(stored!.recoveryHashes).toHaveLength(10);
  expect(JSON.stringify(stored)).not.toContain(factor.secret);
  expect(stored!.recoveryHashes).not.toContain(factor.codes[0]);
  await h.db
    .update(sessions)
    .set({ mfaAt: sql`now() - interval '12 hours'` })
    .where(eq(sessions.personId, staff.id));
  expect((await review(staff.token)).body.error.details.reason).toBe("mfa_required");
  const pending = await login();
  expect(pending.body.mfaRequired).toBe(true);
  expect((await h.call("GET", "/me", { token: pending.body.token })).status).toBe(401);
  const verify = (token: string, code: string) => h.call("POST", "/auth/mfa", { token, body: { code } });
  expect((await verify(pending.body.token, factor.code)).status).toBe(403);
  const second = await login();
  const attempts = await Promise.all(
    [pending, second].map((challenge) => verify(challenge.body.token, factor.codes[0]!)),
  );
  expect(attempts.map((r) => r.status).sort()).toEqual([200, 403]);
  const verified = attempts.find((r) => r.status === 200)!.body.token;
  expect((await review(verified)).status).toBe(200);
  expect((await verify(verified, factor.codes[0]!)).status).toBe(403);
  expect(
    (await h.call("DELETE", "/me/mfa/totp", { token: verified, body: { code: factor.codes[1] } })).status,
  ).toBe(200);
  expect((await review(verified)).status).toBe(403);
  expect((await login()).body.mfaRequired).toBeUndefined();
});
it("mails a private owner-bound ZIP once and retains the daily request limit after download", async () => {
  const owner = await h.user("zip-owner"),
    other = await h.user("zip-other");
  const idea = await h.idea(owner.token);
  const request = () => h.call("POST", "/me/export", { token: owner.token, body: {} });
  expect((await Promise.all([request(), request()])).map((r) => r.status).sort()).toEqual([202, 409]);
  await drainJobs(h.ctx, undefined, ["default", "mail"]);
  const url = messages
    .findLast((line) => line.includes("/account-export#"))
    ?.split("\n")
    .at(-1);
  expect(url).toBeTruthy();
  const [id, secret] = new URL(url!).hash.slice(1).split(".");
  const get = (token: string, proof = secret!) =>
    h.call("GET", "/me/exports/" + id, { token, headers: { "X-Export-Token": proof } });
  expect((await get(other.token)).status).toBe(404);
  expect((await get(owner.token, "invalid")).status).toBe(404);
  const downloads = await Promise.all([get(owner.token), get(owner.token)]);
  expect(downloads.map((r) => r.status).sort()).toEqual([200, 404]);
  const archive = strFromU8(unzipSync(downloads.find((r) => r.status === 200)!.body)["account.json"]!);
  expect(archive).toContain(idea.id);
  expect(archive).toContain("zip-owner@example.test");
  expect(archive).not.toMatch(/zip-other|passwordHash|tokenHash|secretEncrypted|recoveryHashes/);
  await buildExport(h.ctx, id!);
  expect((await get(owner.token)).status).toBe(404);
  expect((await request()).status).toBe(409);
});
it("cancels only after a complete sign-in, then erases credentials once while facts and their guard survive", async () => {
  const owner = await h.user("erasure-owner");
  const idea = await h.idea(owner.token);
  const facts = () => h.db.select().from(ideaRevisions).where(eq(ideaRevisions.ideaId, idea.id));
  const original = await facts();
  await h.db
    .insert(accountIdentities)
    .values({ personId: owner.id, provider: "github", subject: "erase-test" });
  const factor = await enroll(owner.token);
  const schedule = (token: string, currentPassword = password) =>
    h.call("POST", "/me/delete", { token, body: { currentPassword } });
  expect((await schedule(owner.token, "wrong")).status).toBe(403);
  expect((await schedule(owner.token)).status).toBe(202);
  expect((await h.call("GET", "/me", { token: owner.token })).status).toBe(401);
  const login = () =>
    h.call("POST", "/auth/login", { body: { email: "erasure-owner@example.test", password } });
  const pending = await login();
  const condition = eq(accounts.personId, owner.id);
  const requested = async () => (await h.db.select().from(accounts).where(condition))[0]?.deletionRequestedAt;
  expect(await requested()).toBeInstanceOf(Date);
  const verified = await h.call("POST", "/auth/mfa", {
    token: pending.body.token,
    body: { code: factor.codes[0] },
  });
  expect(verified.body.deletionCancelled).toBe(true);
  expect(await requested()).toBeNull();
  await eraseAccount(h.ctx, owner.id, "scheduled");
  expect((await h.call("GET", "/me", { token: verified.body.token })).status).toBe(200);
  expect((await schedule(verified.body.token)).status).toBe(202);
  await h.db
    .update(accounts)
    .set({ deletionRequestedAt: sql`now() - interval '15 days'` })
    .where(condition);
  const late = await login();
  expect(
    (await h.call("POST", "/auth/mfa", { token: late.body.token, body: { code: factor.codes[1] } })).status,
  ).toBe(401);
  const eraseJobs = and(eq(jobs.kind, "account.erase"), sql`jobs.payload->>'personId' = ${owner.id}`);
  // Fail the last write in the erasure transaction. The original, append-only guards stay installed.
  await h.db.execute(sql`create function test_erasure_failure() returns trigger language plpgsql as $$
    begin raise exception 'test journal failure'; end $$`);
  await h.db.execute(sql`create trigger test_erasure_failure before insert on activities
    for each row when (new.action = 'person.deleted') execute function test_erasure_failure()`);
  try {
    await expect(eraseAccount(h.ctx, owner.id, "scheduled")).rejects.toThrow();
    expect(await requested()).toBeInstanceOf(Date);
    expect(await h.db.select().from(accountTotp).where(eq(accountTotp.personId, owner.id))).toHaveLength(1);
    expect(await h.db.select().from(erasureLog).where(eq(erasureLog.personId, owner.id))).toHaveLength(0);
    expect((await h.db.select().from(people).where(eq(people.id, owner.id)))[0]!.handle).toBe(owner.handle);
  } finally {
    await h.db.execute(sql`drop trigger test_erasure_failure on activities`);
    await h.db.execute(sql`drop function test_erasure_failure()`);
  }
  await h.db
    .update(jobs)
    .set({ runAt: new Date(0) })
    .where(eraseJobs);
  await drainJobs(h.ctx, undefined, ["default"]);
  expect((await h.db.select().from(jobs).where(eraseJobs)).map((job) => job.state)).toEqual(["done", "done"]);
  await eraseAccount(h.ctx, owner.id, "operator");
  for (const table of [
    accounts,
    sessions,
    accountTokens,
    accountIdentities,
    accountTotp,
    securityEvents,
    accountExports,
  ]) {
    expect(
      await h.db.select({ id: table.personId }).from(table).where(eq(table.personId, owner.id)),
    ).toHaveLength(0);
  }
  expect(await h.db.select().from(erasureLog).where(eq(erasureLog.personId, owner.id))).toHaveLength(1);
  expect(
    await h.db
      .select()
      .from(activities)
      .where(and(eq(activities.action, "person.deleted"), eq(activities.subjectId, owner.id))),
  ).toHaveLength(1);
  expect(await facts()).toEqual(original);
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(200);
  expect((await h.db.select().from(people).where(eq(people.id, owner.id)))[0]).toMatchObject({
    displayName: "Former contributor",
    bio: "",
    affiliation: "",
  });
  const guard = await h.db
    .update(ideaRevisions)
    .set({ changeNote: "guard probe" })
    .where(eq(ideaRevisions.id, original[0]!.id))
    .then(() => null, sqlState);
  expect(guard).toBe("23001");
  expect((await login()).status).toBe(401);
});

it("rolls back on journal failure and retries a missed acknowledgement after commit", async () => {
  const owner = await h.user("journal-retry");
  const journal = new ErasureJournal("entries", "receipts", randomBytes(32));
  const prepare = vi
    .spyOn(journal, "prepare")
    .mockRejectedValueOnce(new Error("offline"))
    .mockResolvedValue(undefined);
  const ack = vi
    .spyOn(journal, "acknowledge")
    .mockRejectedValueOnce(new Error("interrupted"))
    .mockResolvedValue(undefined);
  const erase = () => eraseAccount({ ...h.ctx, erasureJournal: journal }, owner.id, "operator");
  await expect(
    inTransaction({ ...h.ctx, erasureJournal: journal }, (tx) => eraseAccount(tx, owner.id, "operator")),
  ).rejects.toThrow("savepoint");
  await expect(erase()).rejects.toThrow("offline");
  expect(ack).not.toHaveBeenCalled();
  expect((await h.call("GET", "/me", { token: owner.token })).status).toBe(200);
  await expect(erase()).rejects.toThrow("interrupted");
  expect((await h.call("GET", "/me", { token: owner.token })).status).toBe(401);
  await erase();
  expect(prepare).toHaveBeenCalledTimes(2);
  expect(ack).toHaveBeenCalledTimes(2);
  expect(ack).toHaveBeenLastCalledWith(owner.id);
});

it("replays an independently restored erasure journal without replacing its original timestamp", async () => {
  const owner = await h.user("restored-account");
  const erasedAt = new Date("2026-01-01T00:00:00.000Z");
  await h.db.insert(erasureLog).values({ personId: owner.id, erasedAt });
  await eraseAccount(h.ctx, owner.id, "operator");
  await eraseAccount(h.ctx, owner.id, "operator");
  expect((await h.call("GET", "/me", { token: owner.token })).status).toBe(401);
  expect(await h.db.select().from(erasureLog).where(eq(erasureLog.personId, owner.id))).toEqual([
    { personId: owner.id, erasedAt },
  ]);
  expect(
    await h.db
      .select({ id: activities.id })
      .from(activities)
      .where(and(eq(activities.action, "person.deleted"), eq(activities.subjectId, owner.id))),
  ).toHaveLength(1);
});
