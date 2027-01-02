import { eq, sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it } from "vitest";
import { PERSON_ROLES } from "@ideaproxima/domain";
import { queryRows } from "../src/db/client";
import { accounts } from "../src/db/schema";
import { createHarness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => {
  h = await createHarness({
    MODERATION_AI_MODE: "shadow",
    JOBS_MODE: "worker",
    TRUST_REQUIRE_VERIFIED_EMAIL: "false",
  });
});
afterAll(() => h.close());

// Compare row versions in this tiny, idle database. This detects inserts, deletes and
// updates even when counts stay constant, without printing private values on failure.
async function snapshot() {
  const tables = await queryRows<{ name: string }>(
    h.db,
    sql`select t.tablename as name from pg_tables t where t.schemaname = 'public' order by t.tablename`,
  );
  expect(tables.map((t) => t.name)).toEqual(
    expect.arrayContaining(["activities", "jobs", "idea_metrics", "search_documents"]),
  );
  const rows = sql.join(
    tables.map(
      ({ name }) =>
        sql`select ${name}::text as name, string_agg(t.xmin::text, ',' order by t.ctid) as versions from ${sql.identifier(name)} t`,
    ),
    sql` union all `,
  );
  return queryRows(h.db, sql`select r.name, r.versions from (${rows}) r order by r.name`);
}

type Write = [method: string, path: string, body?: unknown];

async function checkWrites(user: Awaited<ReturnType<Harness["user"]>>, writes: Write[]) {
  // Model an existing contributor with historical facts, keeping role, age and session fixed.
  const owner = eq(accounts.personId, user.id);
  await h.db
    .update(accounts)
    .set({ createdAt: new Date(0), emailVerifiedAt: null })
    .where(owner);
  const before = await snapshot();
  for (const [method, path, body] of writes) {
    const result = await h.call(method, path, { token: user.token, body });
    expect(result, method + " " + path).toMatchObject({
      status: 403,
      body: { error: { code: "forbidden", details: { reason: "action_forbidden" } } },
    });
  }
  expect(await snapshot()).toEqual(before);
  await h.db.update(accounts).set({ emailVerifiedAt: new Date() }).where(owner);
  const verified = await snapshot();
  for (const [method, path, body] of writes) {
    const result = await h.call(method, path, { token: user.token, body });
    expect(result.status, method + " " + path + " " + result.body.error?.details?.reason).toBeLessThan(300);
  }
  expect(await snapshot()).not.toEqual(verified);
}

it.each(PERSON_ROLES)(
  "protects archive writes by an existing %s, including owned facts and mixed preferences",
  async (role) => {
    const user = await h.user("archive-" + role, role);
    const other = await h.user("archive-peer-" + role);
    const idea = await h.idea(user.token);
    const peer = await h.idea(other.token);
    const path = "/ideas/" + idea.id;
    const target = { kind: "idea", id: idea.id };
    const content = {
      title: "Future test archive",
      summary: "A long enough description of a new possibility.",
      topics: ["technology"],
    };
    const revision = {
      intent: "propose",
      baseRevisionId: idea.revision.id,
      content,
      changeNote: "Update narrative",
    };
    const claim = { role: "premise", statement: "Earlier experiments support this premise." };
    const argument = {
      target,
      stance: "qualifies",
      title: "Some limitations",
      body: "The effect varies by season.",
    };
    const initiative = { kind: "pilot", title: "Pilot project", description: "A public trial of this idea." };
    const existing = async (url: string, body: unknown) => {
      const r = await h.call("POST", url, { token: user.token, body });
      expect(r.status, url).toBe(201);
      return r.body;
    };
    const proposal = await existing(path + "/revisions", revision);
    const pending = await existing(path + "/revisions", {
      ...revision,
      content: { ...content, title: "Second proposal" },
    });
    const linked = await existing(path + "/claims", claim);
    const evidencePath = "/claims/" + linked.id + "/evidence";
    const source = await existing("/sources", { kind: "dataset", title: "Experimental observations" });
    const evidence = {
      sourceId: source.id,
      stance: "supports",
      summary: "An independent replication of these observations.",
    };
    const item = await existing(evidencePath, evidence);
    const arg = await existing("/arguments", argument);
    const project = await existing(path + "/initiatives", initiative);
    const relation = { fromIdeaId: idea.id, toIdeaId: peer.id, type: "requires" };
    const edge = await existing("/relations", relation);
    expect((await h.call("GET", path)).status).toBe(200);
    expect((await h.call("GET", "/search?q=archive")).status).toBe(200);
    await checkWrites(user, [
      ["PATCH", "/me", { displayName: "Changed name" }],
      [
        "PATCH",
        "/me",
        { displayName: "Another name", locale: "ru", contentLanguages: ["ja"], emailVerified: true },
      ],
      ["PATCH", "/me", { bio: "Edited biography" }],
      ["PATCH", "/me", { affiliation: "Independent" }],
      ["PATCH", "/me", { capacities: ["research"] }],
      ["PATCH", "/me", { languages: ["en"] }],
      ["POST", "/me/expertise", { topic: "technology" }],
      ["DELETE", "/me/expertise/technology"],
      ["POST", "/ideas", content],
      ["POST", path + "/revisions/" + proposal.id + "/decision", { decision: "reject" }],
      ["POST", path + "/revisions/" + pending.id + "/withdraw"],
      ["POST", path + "/revisions", revision],
      ["POST", path + "/revisions", { ...revision, intent: "publish" }],
      ["POST", path + "/stewards", { handle: other.handle }],
      ["POST", path + "/stages", { to: "developed", rationale: "The trial is fully documented." }],
      ["POST", path + "/claims", { ...claim, statement: "A different claim for review." }],
      ["POST", "/sources", { kind: "dataset", title: "Follow-up study" }],
      [
        "POST",
        evidencePath,
        {
          stance: evidence.stance,
          summary: evidence.summary,
          source: { kind: "dataset", title: "Independent replication" },
        },
      ],
      ["POST", "/evidence/" + item.id + "/withdraw", { reason: "Review needed" }],
      ["POST", path + "/claims/" + linked.linkId + "/unlink"],
      ["POST", "/arguments", argument],
      ["POST", "/arguments/" + arg.id + "/withdraw"],
      ["POST", path + "/comments", { body: "Test contribution" }],
      ["POST", path + "/initiatives", initiative],
      ["POST", "/initiatives/" + project.id + "/status", { status: "active" }],
      [
        "POST",
        "/initiatives/" + project.id + "/outcomes",
        { result: "inconclusive", summary: "More observations are needed." },
      ],
      ["POST", "/relations/" + edge.id + "/retract"],
      ["POST", "/relations", { ...relation, type: "conflicts_with" }],
      ["PUT", path + "/involvements/research", { status: "active" }],
      ["DELETE", path + "/involvements/research"],
      ["PUT", path + "/stances/important"],
      ["DELETE", path + "/stances/important"],
      ["POST", "/evaluations", { target, ratings: [{ dimension: "impact", value: 4 }] }],
      ["POST", "/evaluations/withdraw", { target, dimensions: ["impact"] }],
    ]);
  },
);

it.each(["moderator", "admin"] as const)(
  "requires verification even for %s overrides and public decisions",
  async (role) => {
    const staff = await h.user("review-" + role, role);
    const author = await h.user("peer-" + role);
    const idea = await h.idea(author.token);
    const writes: Write[] = [
      [
        "POST",
        "/ideas/" + idea.id + "/stages",
        { to: "developed", rationale: "Reviewers have checked this change." },
      ],
      [
        "POST",
        "/moderation",
        { target: { kind: "idea", id: idea.id }, action: "hide", reason: "Public reason for review" },
      ],
      ["POST", "/people/" + author.handle + "/deactivate", { reason: "Account moderation review" }],
      ["POST", "/people/" + author.handle + "/reactivate", { reason: "Account review completed" }],
    ];
    if (role === "admin")
      writes.push(
        ["POST", "/topics", { name: "New research" }],
        ["PUT", "/topics/technology/translations/ru", { name: "Технологии", description: "Описание" }],
        ["PUT", "/people/" + author.handle + "/role", { role: "moderator" }],
      );
    await checkWrites(staff, writes);
  },
);

it("retains private preferences, reports, appeals, recovery, security, export and deletion", async () => {
  const owner = await h.user("previous-author");
  const mod = await h.user("independent-review", "moderator");
  const idea = await h.idea(owner.token);
  const other = await h.idea(mod.token);
  const token = owner.token;
  await h.db.update(accounts).set({ emailVerifiedAt: null }).where(eq(accounts.personId, owner.id));
  const privateWrite = (path: string, body: unknown) => h.call("POST", path, { token, body });
  const preferences = { locale: "ru", contentLanguages: ["ja"] };
  expect((await h.call("PATCH", "/me", { token, body: preferences })).status).toBe(200);
  expect((await h.call("GET", "/me", { token })).body).toMatchObject({ emailVerified: false, preferences });
  expect(
    (await privateWrite("/reports", { target: { kind: "idea", id: other.id }, reason: "privacy" })).status,
  ).toBe(200);
  expect(
    (
      await h.call("POST", "/moderation", {
        token: mod.token,
        body: { target: { kind: "idea", id: idea.id }, action: "hide", reason: "Review required" },
      })
    ).status,
  ).toBe(200);
  const inbox = await h.call("GET", "/me/moderation", { token });
  expect(
    (
      await privateWrite("/moderation/decisions/" + inbox.body.items[0].id + "/appeal", {
        statement: "Please reconsider.",
      })
    ).status,
  ).toBe(200);
  expect((await h.call("GET", "/me/security-events", { token })).status).toBe(200);
  expect((await privateWrite("/auth/verify-email/resend", {})).status).toBe(202);
  expect(
    (await privateWrite("/auth/password-reset/request", { email: owner.handle + "@example.test" })).status,
  ).toBe(202);
  expect((await privateWrite("/me/export", {})).status).toBe(202);
  expect((await privateWrite("/me/delete", { currentPassword: "correct horse battery" })).status).toBe(202);
  expect((await h.call("GET", "/me", { token })).status).toBe(401);
});
