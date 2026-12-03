import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import { comments, contentVisibility, jobs, moderationCases, moderationDecisions } from "../src/db/schema";
import { sqlState } from "../src/db/errors";
import { jobRegistry } from "../src/modules/jobs/registry";
import { claimJobs, completeJob } from "../src/modules/jobs/queue";
import type { OutgoingMail } from "../src/modules/mail/sender";
import { createHarness, type Harness } from "./harness";

let h: Harness;
type User = Awaited<ReturnType<Harness["user"]>>;
let author: User, reporter: User, first: User, second: User;
beforeAll(async () => {
  h = await createHarness();
  author = await h.user("notice-author");
  reporter = await h.user("notice-reporter", "moderator");
  first = await h.user("notice-reviewer", "moderator");
  second = await h.user("appeal-reviewer", "moderator");
});
afterAll(() => h.close());
const post = (path: string, user: User, body?: unknown) => h.call("POST", path, { token: user.token, body });
const inbox = (user: User) => h.call("GET", "/me/moderation", { token: user.token });
const policy = { reason: "privacy", statement: "Personal contact details removed." };
const appeal = (id: string, user: User) =>
  post("/moderation/decisions/" + id + "/appeal", user, {
    statement: "Please review the original source.",
    language: "en",
  });
const decide = (id: string, user: User, body: unknown) =>
  post("/moderation/cases/" + id + "/decision", user, body);
const mail: OutgoingMail[] = [];
async function drain(queue: string, replay = false) {
  const ctx = {
    ...h.ctx,
    mail: {
      baseUrl: "https://archive.example",
      key: "test",
      sender: {
        async send(message: OutgoingMail) {
          mail.push(message);
        },
      },
    },
  };
  for (let n = 0; n < 150; n++) {
    const batch = await claimJobs(ctx, "workflow", [queue], 8);
    if (!batch.length) return;
    for (const job of batch) {
      await jobRegistry.run(ctx, job);
      if (replay) await jobRegistry.run(ctx, job);
      await completeJob(ctx, job);
    }
  }
  throw new Error("Queue did not drain");
}

it("delivers private localized outcomes, permits one independent appeal and restores the public idea", async () => {
  await h.call("PATCH", "/me", { token: author.token, body: { locale: "ru" } });
  const idea = await h.idea(author.token);
  const target = { kind: "idea", id: idea.id };
  await post("/reports", reporter, { target, reason: "privacy", note: "private report" });
  const [row] = await h.db.select().from(moderationCases).where(eq(moderationCases.subjectId, idea.id));
  const result = await decide(row!.id, first, {
    ...policy,
    outcome: "hide",
    internalNote: "private evidence",
  });
  expect(result.status).toBe(200);
  const id = result.body.id;
  expect((await inbox(author)).body.items[0]).toMatchObject({
    id,
    recipient: "author",
    appealStatus: "available",
    ...policy,
  });
  expect((await inbox(reporter)).body.items[0]).toMatchObject({
    id,
    recipient: "reporter",
    appealStatus: null,
  });
  expect((await inbox(second)).body.items).toEqual([]);
  expect(JSON.stringify((await inbox(author)).body)).not.toMatch(
    /private report|private evidence|internalNote|reporterId/,
  );
  await drain("mail");
  const delivered = mail.find(
    (m) => m.to === "notice-author@example.test" && m.subject === "Решение модерации",
  );
  expect(delivered?.text).toContain(policy.statement);
  expect(delivered?.text).toContain("privacy");
  expect(delivered?.text).toContain(id);
  expect(delivered?.text).toContain("https://archive.example/policies/content");
  expect(delivered?.text).toContain("Решение принял модератор");
  expect(
    mail.find((m) => m.to === "notice-reporter@example.test" && m.subject === "Moderation decision")?.text,
  ).not.toContain("private evidence");
  expect((await appeal(id, reporter)).status).toBe(403);
  const filings = await Promise.all([appeal(id, author), appeal(id, author)]);
  expect(filings.map((x) => x.status).sort()).toEqual([200, 409]);
  const caseId = filings.find((x) => x.status === 200)!.body.id;
  expect((await inbox(author)).body.items[0].appealStatus).toBe("pending");
  const detail = await h.call("GET", "/moderation/cases/" + caseId, { token: second.token });
  expect(detail.body.appeal).toMatchObject({
    decisionId: id,
    statement: "Please review the original source.",
  });
  for (const statement of [
    sql`update appeals set statement='changed' where appeals.case_id=${caseId}`,
    sql`delete from appeals where appeals.case_id=${caseId}`,
  ])
    await expect(h.db.execute(statement)).rejects.toSatisfy((e) => sqlState(e) === "23001");
  const restore = { ...policy, outcome: "restore", statement: "Contact details were already public." };
  expect((await post("/moderation/cases/" + caseId + "/claim", first)).body.error.details.reason).toBe(
    "appeal_independent_reviewer",
  );
  expect((await decide(caseId, first, restore)).status).toBe(403);
  expect((await decide(caseId, reporter, restore)).body.error.details.reason).toBe("own_report");
  expect((await decide(caseId, second, restore)).body).toMatchObject({ appealOf: id, outcome: "restore" });
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(200);
  expect((await inbox(author)).body.items[1].appealStatus).toBe("overturned");
  expect((await inbox(reporter)).body.items[0].outcome).toBe("restore");
  const stats = (await h.call("GET", "/moderation/stats")).body;
  expect(stats).toMatchObject({
    total: 2,
    byReason: { privacy: 2 },
    byOutcome: { hide: 1, restore: 1 },
    byOrigin: { report: 1, appeal: 1 },
    automatedShare: 0,
    appeals: { filed: 1, upheld: 0, overturned: 1 },
  });
  expect(stats.p90DecisionSeconds).toBeGreaterThanOrEqual(stats.medianDecisionSeconds);
  expect((await h.call("GET", "/moderation/stats?to=2000-01-01T00:00:00Z")).body).toMatchObject({
    total: 0,
    automatedShare: null,
    medianDecisionSeconds: null,
    p90DecisionSeconds: null,
  });
});

it("limits case languages, keeps external references private and applies statement redaction to delayed mail", async () => {
  const idea = await h.idea(author.token, { language: "fr" });
  const notice = await post("/moderation/notices", first, {
    target: { kind: "idea", id: idea.id },
    reason: "privacy",
    reference: "RIGHTS-57",
  });
  expect(notice.body.origin).toBe("notice");
  const profile = await h.call("PATCH", "/me", { token: second.token, body: { languages: ["ru"] } });
  expect(profile.body.languages).toEqual(["ru"]);
  expect((await h.call("GET", "/moderation/cases", { token: second.token })).body.items).toHaveLength(0);
  expect(
    (await h.call("GET", "/moderation/cases?language=fr", { token: second.token })).body.items[0].id,
  ).toBe(notice.body.id);
  const d = await decide(notice.body.id, second, {
    outcome: "hide",
    ...policy,
    statement: "Sensitive notice statement",
  });
  expect(d.body.basis.reference).toBe("RIGHTS-57");
  expect(
    (
      await post("/moderation", first, {
        action: "hide",
        target: { kind: "activity_note", id: d.body.id, field: "note" },
        reason: "Remove sensitive statement",
      })
    ).status,
  ).toBe(200);
  expect((await inbox(author)).body.items[0]).toMatchObject({ id: d.body.id, statement: "", redacted: true });
  await drain("mail");
  expect(JSON.stringify(mail)).not.toMatch(/RIGHTS-57|Sensitive notice statement/);
});

it("changes the tier on an existing session and redacts deactivated profiles until explicitly restored", async () => {
  const user = await h.user("restricted-profile"),
    path = "/people/" + user.handle;
  await h.call("PATCH", "/me", {
    token: user.token,
    body: { bio: "Private bio", affiliation: "Private affiliation", displayName: "Distinct name" },
  });
  expect((await post(path + "/restrict", first, { ...policy, until: "2000-01-01T00:00:00Z" })).status).toBe(
    400,
  );
  expect(
    (
      await post(path + "/restrict", first, {
        ...policy,
        until: new Date(Date.now() + 3600000).toISOString(),
      })
    ).body.accountAction,
  ).toBe("restrict");
  expect((await h.call("GET", "/me", { token: user.token })).body.trustTier).toBe("restricted");
  expect((await post(path + "/unrestrict", first, policy)).body.accountAction).toBe("unrestrict");
  expect((await h.call("GET", "/me", { token: user.token })).body.trustTier).toBe("new");
  expect((await post(path + "/deactivate", first, { reason: policy.statement })).status).toBe(200);
  expect((await h.call("GET", path)).body.person).toMatchObject({
    active: false,
    displayName: user.handle,
    bio: "",
    affiliation: "",
    redacted: true,
  });
  expect((await h.call("GET", path, { token: first.token })).body.person.bio).toBe("Private bio");
  await drain("mail");
  expect(mail.some((m) => m.to === "restricted-profile@example.test" && m.text.includes("deactivate"))).toBe(
    true,
  );
  const [deactivated] = await h.db
    .select({ id: moderationDecisions.id })
    .from(moderationDecisions)
    .innerJoin(moderationCases, eq(moderationDecisions.caseId, moderationCases.id))
    .where(and(eq(moderationCases.authorId, user.id), eq(moderationDecisions.accountAction, "deactivate")));
  const received = await post("/moderation/notices", reporter, {
    decisionId: deactivated!.id,
    appellantId: user.id,
    reference: "CONTACT-009",
    statement: "I contest the deactivation.",
  });
  expect(received.body.origin).toBe("appeal");
  const reactivate = { ...policy, outcome: "account_action", action: { kind: "reactivate" } };
  expect((await decide(received.body.id, reporter, reactivate)).status).toBe(403);
  expect((await decide(received.body.id, first, reactivate)).status).toBe(403);
  expect((await decide(received.body.id, second, reactivate)).body.appealOf).toBe(deactivated!.id);
  expect((await h.call("GET", path)).body.person).toMatchObject({ active: true, bio: "", affiliation: "" });
  await post("/moderation", first, {
    action: "restore",
    target: { kind: "person", id: user.id, field: "bio" },
    reason: "Republish biography",
  });
  expect((await h.call("GET", path)).body.person.bio).toBe("Private bio");
  await post(path + "/deactivate", first, { reason: "Keep biography", keepProfile: true });
  expect((await h.call("GET", path)).body.person).toMatchObject({
    active: false,
    bio: "Private bio",
    affiliation: "",
  });
});

it("applies one bulk decision in retryable pages and reverses only its own visibility rows", async () => {
  const spammer = await h.user("cleanup-author");
  const original = await h.idea(spammer.token),
    prior = await h.idea(spammer.token),
    other = await h.idea(author.token);
  await post("/moderation", first, {
    action: "hide",
    target: { kind: "idea", id: prior.id },
    reason: "Earlier decision",
  });
  await h.db.insert(comments).values(
    Array.from({ length: 35 }, (_, i) => ({
      authorId: spammer.id,
      ideaId: other.id,
      kind: "comment" as const,
      body: "Campaign " + i,
    })),
  );
  const d = await post("/moderation/people/" + spammer.handle + "/hide-contributions", first, {
    reason: "spam_scam",
    statement: "Repeated advertising",
  });
  expect(d.body.outcome).toBe("hide_contributions");
  await drain("default", true);
  expect((await h.call("GET", "/ideas/" + original.id)).status).toBe(404);
  expect((await h.call("GET", "/ideas/" + other.id)).status).toBe(200);
  const items = (await h.call("GET", "/activity?action=moderation.cleanup_item&limit=100")).body.items;
  expect(items.filter((i: { subject: { kind: string } }) => i.subject.kind === "comment")).toHaveLength(35);
  expect(items.filter((i: { subject: { id: string } }) => i.subject.id === original.id)).toHaveLength(1);
  expect(items[0].payload.bulkDecisionId).toBe(d.body.id);
  const a = await appeal(d.body.id, spammer);
  expect((await decide(a.body.id, second, { ...policy, outcome: "restore_contributions" })).status).toBe(200);
  await drain("default", true);
  expect((await h.call("GET", "/ideas/" + original.id)).status).toBe(200);
  expect((await h.call("GET", "/ideas/" + prior.id)).status).toBe(404);
});

it("keeps a newer hide in force and enforces the six-month appeal window on historical decisions", async () => {
  const idea = await h.idea(author.token);
  const target = { kind: "idea" as const, id: idea.id };
  const direct = (action: string) =>
    post("/moderation", first, { target, action, reason: "Recorded policy disposition" });
  await direct("hide");
  const original = (await inbox(author)).body.items[0];
  const a = await appeal(original.id, author);
  await direct("restore");
  await direct("hide");
  expect((await decide(a.body.id, second, { ...policy, outcome: "restore" })).body.error.details.reason).toBe(
    "decision_superseded",
  );
  expect(
    (
      await decide(a.body.id, second, {
        outcome: "no_action",
        reason: "none",
        statement: "The original decision stands.",
      })
    ).status,
  ).toBe(200);
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(404);
  const stats = (await h.call("GET", "/moderation/stats")).body;
  expect(stats.appeals.upheld).toBeGreaterThan(0);
  expect(stats.byReason.unclassified).toBeGreaterThan(0);
  const [historic] = await h.db
    .insert(moderationCases)
    .values({
      subjectKind: "idea",
      subjectId: idea.id,
      authorId: author.id,
      origin: "moderator",
      state: "decided",
      severity: "standard",
      priority: 0,
      openedAt: new Date("2000-01-01"),
    })
    .returning();
  const [old] = await h.db
    .insert(moderationDecisions)
    .values({
      caseId: historic!.id,
      reason: "privacy",
      outcome: "hide",
      statement: "Historical decision",
      decidedBy: first.id,
      basis: { policyVersion: "historical", target },
      createdAt: new Date("2000-01-02"),
    })
    .returning();
  expect((await appeal(old!.id, author)).body.error.details.reason).toBe("appeal_window_closed");
});

it("rolls the decision, visibility, ledger and case back if the mail enqueue fails", async () => {
  const idea = await h.idea(author.token);
  const c = await post("/moderation/notices", first, {
    reason: "privacy",
    target: { kind: "idea", id: idea.id },
    reference: "CASE-010",
  });
  await h.db.execute(
    sql`create function reject_notice_fixture() returns trigger language plpgsql as $$begin raise exception 'notice rollback fixture'; end$$`,
  );
  await h.db.execute(
    sql`create trigger reject_notice before insert on jobs for each row when (new.payload->>'template'='moderation') execute function reject_notice_fixture()`,
  );
  try {
    expect((await decide(c.body.id, first, { ...policy, outcome: "hide" })).status).toBe(500);
  } finally {
    await h.db.execute(sql`drop trigger reject_notice on jobs`);
  }
  expect(
    await h.db.select().from(contentVisibility).where(eq(contentVisibility.subjectId, idea.id)),
  ).toHaveLength(0);
  expect(
    await h.db.select().from(moderationDecisions).where(eq(moderationDecisions.caseId, c.body.id)),
  ).toHaveLength(0);
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(200);
  expect((await decide(c.body.id, first, { ...policy, outcome: "hide" })).status).toBe(200);
  expect(
    await h.db
      .select()
      .from(jobs)
      .where(and(eq(jobs.kind, "mail.send"), sql`${jobs.payload}->>'template'='moderation'`)),
  ).not.toHaveLength(0);
});
