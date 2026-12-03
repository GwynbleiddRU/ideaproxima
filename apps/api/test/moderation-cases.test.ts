import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import {
  activities,
  contentVisibility,
  moderationCases,
  moderationDecisions,
  reports,
} from "../src/db/schema";
import { sqlState } from "../src/db/errors";
import { createApp } from "../src/app";
import { loadConfig } from "../src/config";
import { createHarness, type Harness } from "./harness";

let h: Harness;
type User = Awaited<ReturnType<Harness["user"]>>;
let author: User, reporter: User, reviewer: User, other: User;
beforeAll(async () => {
  h = await createHarness();
  author = await h.user("case-author", "moderator");
  reporter = await h.user("private-reporter");
  reviewer = await h.user("first-reviewer", "moderator");
  other = await h.user("other-reviewer", "moderator");
});
afterAll(() => h.close());
const queue = (token = reviewer.token, query = "") => h.call("GET", "/moderation/cases" + query, { token });
const act = (id: string, action: string, user: User, body?: unknown) =>
  h.call("POST", "/moderation/cases/" + id + "/" + action, { token: user.token, body });
const detail = (id: string, token = reviewer.token) => h.call("GET", "/moderation/cases/" + id, { token });
const hide = {
  outcome: "hide",
  reason: "privacy",
  statement: "Personal contact details were removed.",
  internalNote: "Private verification details",
  language: "en",
};
const dismiss = { outcome: "no_action", reason: "none", statement: "The proposal is within policy." };
const submit = (target: { kind: string; id: string; field?: string }, user: User, reason: string) =>
  h.call("POST", "/reports", {
    token: user.token,
    body: { target, reason, note: "Confidential report note", language: "en" },
  });
it("coalesces reports, keeps them private, enforces independence and publishes a named decision", async () => {
  const idea = await h.idea(author.token, { language: "fr" });
  const target = { kind: "idea", id: idea.id };
  expect((await h.call("POST", "/reports", { body: { target, reason: "privacy" } })).status).toBe(401);
  expect(
    (await h.call("POST", "/reports", { token: reporter.token, body: { target, reason: "unproven" } }))
      .status,
  ).toBe(400);
  const [a, b, c] = await Promise.all([
    submit(target, reporter, "not_a_contribution"),
    submit(target, reporter, "not_a_contribution"),
    submit(target, other, "privacy"),
  ]);
  expect([a.status, b.status, c.status]).toEqual([200, 200, 200]);
  expect(a.body).toEqual(b.body);
  expect(c.body.id).not.toBe(a.body.id);
  const { items } = (
    await queue(
      reviewer.token,
      "?reason=privacy&severity=critical&language=fr&state=open&assignee=unassigned",
    )
  ).body;
  expect(items).toHaveLength(1);
  const id = items[0].id;
  expect((await queue(reporter.token)).status).toBe(403);
  expect((await detail(id, reporter.token)).status).toBe(403);
  expect((await detail(id)).body).toMatchObject({
    target,
    state: "open",
    author: { person: { id: author.id }, tier: "staff" },
    snapshot: { title: idea.title },
    reportCount: 2,
    decisionCount: 0,
    assessments: [],
  });
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(200);
  expect((await h.call("GET", "/activity?action=moderation.")).body.items).toHaveLength(0);
  expect((await act(id, "decision", reporter, hide)).status).toBe(403);
  expect((await act(id, "decision", author, hide)).body.error.details.reason).toBe("own_content");
  expect((await act(id, "claim", other)).body.error.details.reason).toBe("own_report");
  expect(
    (
      await h.call("POST", "/moderation", {
        token: other.token,
        body: { target, action: "hide", reason: "Direct review attempt" },
      })
    ).body.error.details.reason,
  ).toBe("own_report");
  expect((await act(id, "claim", reviewer)).body).toMatchObject({
    assignedTo: reviewer.id,
    state: "in_review",
  });
  expect((await act(id, "release", reviewer)).body.state).toBe("open");
  const decision = await act(id, "decision", reviewer, hide);
  expect(decision.status).toBe(200);
  expect((await detail(id)).body).toMatchObject({
    state: "decided",
    decisionId: decision.body.id,
    decisions: [{ reason: "privacy", internalNote: hide.internalNote }],
  });
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(404);
  expect(
    (await h.db.select().from(contentVisibility).where(eq(contentVisibility.subjectId, idea.id)))[0]
      ?.decisionId,
  ).toBe(decision.body.id);
  const log = (await h.call("GET", "/activity?action=moderation.")).body;
  expect(log.items[0]).toMatchObject({
    actor: { id: reviewer.id },
    note: hide.statement,
    payload: { decisionId: decision.body.id, reason: "privacy", automated: false },
  });
  expect(JSON.stringify(log)).not.toMatch(
    /Confidential report note|Private verification details|private-reporter/,
  );
  expect((await submit(target, reporter, "privacy")).body).toEqual(a.body);
  for (const [table, idToChange] of [
    [reports, a.body.id],
    [moderationDecisions, decision.body.id],
  ] as const) {
    for (const stmt of [
      sql`update ${table} set id=id where ${table.id}=${idToChange}`,
      sql`delete from ${table} where ${table.id}=${idToChange}`,
    ])
      await expect(
        h.db.transaction(async (tx) => {
          // Detach referencing projections inside the doomed transaction so the fact guard itself must fire.
          if (table === moderationDecisions) {
            await tx.delete(contentVisibility).where(eq(contentVisibility.decisionId, idToChange));
            await tx
              .update(moderationCases)
              .set({ decisionId: null })
              .where(eq(moderationCases.decisionId, idToChange));
          }
          await tx.execute(stmt);
        }),
      ).rejects.toSatisfy((e) => sqlState(e) === "23001");
  }
  expect(
    (
      await h.call("POST", "/moderation", {
        token: reviewer.token,
        body: {
          target,
          action: "restore",
          reason: "Contact details removed from current revision",
          reasonCode: "privacy",
        },
      })
    ).body,
  ).toEqual({ hidden: false });
});

it("redacts a named public decision statement through its own moderation surface", async () => {
  const idea = await h.idea(author.token);
  const target = { kind: "idea", id: idea.id };
  await submit(target, reporter, "privacy");
  const [row] = await h.db.select().from(moderationCases).where(eq(moderationCases.subjectId, idea.id));
  const result = await act(row!.id, "decision", reviewer, hide);
  expect(result.status).toBe(200);
  const note = { kind: "activity_note", id: result.body.id, field: "note" };
  const request = {
    target: note,
    action: "hide",
    reason: "The statement disclosed private details.",
    reasonCode: "privacy",
  };
  const own = await h.call("POST", "/moderation", { token: reviewer.token, body: request });
  expect(own.body.error.details.reason).toBe("own_content");
  const redact = await h.call("POST", "/moderation", { token: other.token, body: request });
  expect(redact.status).toBe(200);
  const [noteCase] = await h.db.select().from(moderationCases).where(eq(moderationCases.subjectId, note.id));
  expect(noteCase).toMatchObject({ language: "en", authorId: reviewer.id });
  for (const path of ["/activity?action=moderation.", "/people/" + reviewer.handle + "/activity"]) {
    const entry = (await h.call("GET", path)).body.items.find((r: { id: string }) => r.id === note.id);
    expect(entry).toMatchObject({
      note: "",
      redacted: true,
      actor: { id: reviewer.id },
      payload: { reason: "privacy", decisionId: note.id },
    });
  }
});

it("charges a smaller report budget after repeated dismissed reports and preserves report weights", async () => {
  const member = await h.user("report-budget");
  for (let i = 0; i < 4; i++) {
    const idea = await h.idea(author.token);
    await submit({ kind: "idea", id: idea.id }, member, "spam_scam");
    const [row] = await h.db.select().from(moderationCases).where(eq(moderationCases.subjectId, idea.id));
    expect((await act(row!.id, "decision", reviewer, dismiss)).status).toBe(200);
  }
  const app = createApp({ db: h.db, config: loadConfig({ NODE_ENV: "test", RATE_LIMITS: "on" }) });
  try {
    const responses = [];
    for (let i = 0; i < 3; i++) {
      const idea = await h.idea(author.token);
      const response = await app.request("/v1/reports", {
        method: "POST",
        headers: { "content-type": "application/json", authorization: "Bearer " + member.token },
        body: JSON.stringify({ target: { kind: "idea", id: idea.id }, reason: "spam_scam" }),
      });
      responses.push(response.status);
      if (i === 0) {
        expect(response.headers.get("RateLimit-Policy")).toContain('"moderation.report.1";q=2;');
        const [signal] = await h.db.select().from(reports).where(eq(reports.subjectId, idea.id));
        expect(signal?.weight).toBeCloseTo(1 / 3);
      }
    }
    expect(responses).toEqual([200, 200, 429]);
  } finally {
    await app.closeRateLimits();
  }
});

it("expires assignment leases and serializes independent decisions", async () => {
  const idea = await h.idea(author.token);
  const target = { kind: "idea", id: idea.id };
  await submit(target, reporter, "spam_scam");
  const [item] = await h.db.select().from(moderationCases).where(eq(moderationCases.subjectId, idea.id));
  const id = item!.id;
  const claim = await act(id, "claim", reviewer);
  expect(new Date(claim.body.assignedUntil).getTime() - Date.now()).toBeGreaterThan(29 * 60_000);
  for (const [action, body] of [
    ["claim", undefined],
    ["release", undefined],
    ["decision", dismiss],
  ] as const)
    expect((await act(id, action, other, body)).body.error.details.reason).toBe("case_taken");
  await h.db
    .update(moderationCases)
    .set({ assignedUntil: new Date(0) })
    .where(eq(moderationCases.id, id));
  expect((await queue(other.token, "?state=open&assignee=unassigned")).body.items).toContainEqual(
    expect.objectContaining({ id, state: "open", assignedTo: null }),
  );
  expect((await act(id, "claim", other)).body.assignedTo).toBe(other.id);
  await act(id, "release", other);
  const decisions = await Promise.all([
    act(id, "decision", reviewer, dismiss),
    act(id, "decision", other, dismiss),
  ]);
  expect(decisions.map((r) => r.status).sort()).toEqual([200, 409]);
  expect(decisions.find((r) => r.status === 409)?.body.error.details.reason).toBe("case_decided");
  expect(
    await h.db.select().from(moderationDecisions).where(eq(moderationDecisions.caseId, id)),
  ).toHaveLength(1);
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(200);
});

it("rolls a report back after opening the case, and a decision back after changing visibility", async () => {
  const idea = await h.idea(author.token);
  const target = { kind: "idea", id: idea.id };
  // Transaction-local test failures occur after the preceding writes have reached the database.
  await h.db.execute(
    sql`create function fail_case_fixture() returns trigger language plpgsql as $$begin raise exception 'rollback fixture'; end$$`,
  );
  await h.db.execute(
    sql`create trigger reject_case_report before insert on reports for each row execute function fail_case_fixture()`,
  );
  try {
    expect((await submit(target, reporter, "privacy")).status).toBe(500);
    expect(
      await h.db.select().from(moderationCases).where(eq(moderationCases.subjectId, idea.id)),
    ).toHaveLength(0);
  } finally {
    await h.db.execute(sql`drop trigger reject_case_report on reports`);
  }
  await submit(target, reporter, "privacy");
  const [row] = await h.db.select().from(moderationCases).where(eq(moderationCases.subjectId, idea.id));
  await h.db.execute(
    sql`create trigger reject_case_close before update on moderation_cases for each row execute function fail_case_fixture()`,
  );
  try {
    expect((await act(row!.id, "decision", reviewer, hide)).status).toBe(500);
  } finally {
    await h.db.execute(sql`drop trigger reject_case_close on moderation_cases`);
  }
  expect((await detail(row!.id)).body).toMatchObject({
    state: "open",
    reports: [{ reason: "privacy" }],
    decisions: [],
  });
  expect(
    await h.db.select().from(contentVisibility).where(eq(contentVisibility.subjectId, idea.id)),
  ).toHaveLength(0);
  expect(
    await h.db
      .select()
      .from(activities)
      .where(and(eq(activities.action, "moderation.hidden"), eq(activities.subjectId, idea.id))),
  ).toHaveLength(0);
  expect((await h.call("GET", "/ideas/" + idea.id)).status).toBe(200);
  expect((await act(row!.id, "decision", reviewer, hide)).status).toBe(200);
});
