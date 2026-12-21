import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq, sql } from "drizzle-orm";
import { createHarness, type Harness } from "./harness";
import { assessmentMode, assess, assessmentPayload } from "../src/modules/moderation/assess";
import { recordHealth, resetBreaker } from "../src/modules/moderation/control";
import { expireHold } from "../src/modules/moderation/holds";
import { fake, type ModerationClassifier } from "../src/modules/moderation/classifiers/types";
import { claimJobs, completeJob, type Claim } from "../src/modules/jobs/queue";
import {
  accounts,
  activities,
  moderationAssessments,
  moderationCases as cases,
  moderationControl as control,
  moderationHolds as holds,
} from "../src/db/schema";
import { queryRows } from "../src/db/client";
import { proxy, publicWeb } from "./public-web";
import { drainJobs } from "../src/modules/jobs/runner";

let h: Harness, author: Awaited<ReturnType<Harness["user"]>>, reviewer: typeof author, idea: string;
const models: ModerationClassifier[] = (["screen", "judge"] as const).map((role) => ({
  ...fake,
  role,
  id: "fake-private-" + role,
  classify: async (input) =>
    input.text.includes("[private]")
      ? { label: "unsafe", categories: ["PII"], scores: { unsafe: 0.99, safe: 0.01, controversial: 0 } }
      : fake.classify(input),
}));
const assessJob = (job: Claim, classifiers = models, max = 100) =>
  assess(h.ctx, assessmentPayload.parse(job.payload), job, classifiers, {
    ...h.ctx.moderation!,
    maxAutoHidesPerHour: max,
  });
async function next() {
  const [job] = await claimJobs(h.ctx, "enforcement-worker", ["moderation"], 1);
  expect(job).toBeDefined();
  return job!;
}
async function drain() {
  for (;;) {
    const [job] = await claimJobs(h.ctx, "enforcement-worker", ["moderation"], 1);
    if (!job) return;
    await assessJob(job);
    await completeJob(h.ctx, job);
  }
}
beforeAll(async () => {
  h = await createHarness(
    {
      JOBS_MODE: "worker",
      MODERATION_AI_MODE: "enforce",
      MODERATION_AI_LANGUAGES: '{"en":"enforce","und":"enforce","*":"shadow"}',
    },
    {
      cutoffs: { spamFlag: 0.5, hide: 0.98 },
      grants: [{ language: "en", reason: "privacy", tiers: ["new", "restricted"] }],
    },
  );
  author = await h.user("enforce-author");
  reviewer = await h.user("enforce-review", "moderator");
  idea = (await h.idea(reviewer.token, { language: "en" })).id;
  await drain();
});
afterAll(() => h.close());
const path = () => "/ideas/" + idea + "/comments";
async function post(body: string, language = "en") {
  const res = await h.call("POST", path(), { token: author.token, body: { body, language } });
  expect(res.status).toBe(201);
  return res.body.id as string;
}
async function comment(id: string, token?: string) {
  const res = await h.call("GET", path() + "?limit=100", { token });
  return res.body.items.find((r: { id: string }) => r.id === id);
}
const decide = (id: string, outcome: string) =>
  h.call("POST", "/moderation/cases/" + id + "/decision", {
    token: reviewer.token,
    body: { outcome, reason: "privacy", statement: "Independent human review of the synthetic text." },
  });
it("publishes without a healthy worker, holds only a permitted new author and releases on a safe route", async () => {
  const publicId = await post("Cold worker publication");
  expect((await comment(publicId)).body).toBe("Cold worker publication");
  await drain();
  await recordHealth(h.db, true);
  const id = await post("Transient review text");
  expect((await comment(id)).body).toBe("");
  for (const token of [author.token, reviewer.token])
    expect((await comment(id, token)).body).toBe("Transient review text");
  const feed = await h.call("GET", "/activity");
  expect(feed.status).toBe(200);
  expect(JSON.stringify(feed.body)).not.toContain("Transient review text");
  await drain();
  expect((await comment(id)).body).toBe("Transient review text");
  expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toHaveLength(0);
  for (const language of ["und", "de"]) {
    const capped = await post("[private] capped " + language, language);
    expect((await comment(capped)).hidden).toBe(false);
    await drain();
    expect((await comment(capped)).hidden).toBe(false);
  }
  expect(assessmentMode(h.ctx.moderation!, "und")).toBe("flag");
});
it("hides atomically, labels the ledger and author notice, and respects a human reversal on replay", async () => {
  await recordHealth(h.db, true);
  const id = await post("[private] pending human review");
  const job = await next();
  await h.db.execute(
    sql`create function reject_auto_notice() returns trigger language plpgsql as $$begin raise exception 'rollback fixture'; end$$`,
  );
  await h.db.execute(
    sql`create trigger reject_auto_notice before insert on jobs for each row when (new.payload->>'template'='moderation') execute function reject_auto_notice()`,
  );
  try {
    await expect(assessJob(job)).rejects.toThrow();
    expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toHaveLength(0);
    expect(
      await h.db.select().from(moderationAssessments).where(eq(moderationAssessments.jobId, job.id)),
    ).toHaveLength(0);
  } finally {
    await h.db.execute(sql`drop trigger reject_auto_notice on jobs`);
  }
  await assessJob(job);
  const [pending] = await h.db
    .select()
    .from(cases)
    .where(and(eq(cases.subjectId, id), eq(cases.state, "open")));
  expect(pending).toMatchObject({
    severity: "critical",
    origin: "automated",
    confirmationOf: expect.any(String),
  });
  const machine = pending!.confirmationOf!;
  const detail = await h.call("GET", "/moderation/cases/" + pending!.id, { token: reviewer.token });
  expect(detail.body.assessments.filter((a: { flagged: boolean }) => a.flagged)).toHaveLength(2);
  expect((await h.db.select().from(activities).where(eq(activities.id, machine)))[0]).toMatchObject({
    actorId: null,
    action: "moderation.hidden",
    payload: { automated: true },
  });
  expect((await h.call("GET", "/me/moderation", { token: author.token })).body.items).toContainEqual(
    expect.objectContaining({ id: machine, automated: true, appealStatus: "available", reason: "privacy" }),
  );
  expect((await comment(id, author.token)).body).toBe("");
  expect((await decide(pending!.id, "restore")).status).toBe(200);
  await assessJob(job);
  await completeJob(h.ctx, job);
  expect((await comment(id)).body).toContain("[private]");
  expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toHaveLength(2);
});
it("publishes on expiry even with the worker stopped and flags once when processing resumes", async () => {
  await recordHealth(h.db, true);
  const id = await post("[private] delayed verdict");
  const job = await next();
  const [row] = await h.db.select().from(holds).where(eq(holds.jobId, job.id));
  expect(row!.expiresAt.getTime() - row!.createdAt.getTime()).toBeCloseTo(600000, -1);
  await h.db
    .update(holds)
    .set({ expiresAt: sql`clock_timestamp() - interval '1 second'` })
    .where(eq(holds.jobId, job.id));
  expect((await comment(id)).hidden).toBe(false);
  await expireHold(h.ctx, job.id);
  await expireHold(h.ctx, job.id);
  await assessJob(job);
  await completeJob(h.ctx, job);
  expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toMatchObject([
    { state: "open", decisionId: null },
  ]);
  expect((await comment(id)).body).toContain("delayed");
});
it("fails open during inference failure and keeps the failed job eligible for retry", async () => {
  await recordHealth(h.db, true);
  const id = await post("[private] offline judge");
  const job = await next();
  const offline = {
    ...models[1]!,
    id: "unavailable",
    classify: async () => {
      throw new Error("offline");
    },
  };
  await expect(assessJob(job, [models[0]!, offline])).rejects.toThrow("offline");
  expect((await comment(id)).body).toContain("offline");
  const after = await post("Published during outage");
  expect((await comment(after)).hidden).toBe(false);
  await recordHealth(h.db, true);
  expect((await comment(id)).hidden).toBe(false);
  await assessJob(job);
  await completeJob(h.ctx, job);
  await drain();
  expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toMatchObject([{ state: "open" }]);
});
it("serializes the final hourly slot, persists the trip, and resumes only after a matching operator reset", async () => {
  const [before] = await queryRows<{ n: number }>(
    h.db,
    sql`select count(*)::int as n from moderation_decisions d where d.automated`,
  );
  const limit = before!.n + 1;
  await recordHealth(h.db, true);
  const ids = [await post("[private] race one"), await post("[private] race two")];
  const both = await claimJobs(h.ctx, "two-workers", ["moderation"], 2);
  await Promise.all(both.map((j) => assessJob(j, models, limit)));
  for (const job of both) await completeJob(h.ctx, job);
  expect((await Promise.all(ids.map((id) => comment(id)))).filter((c) => c.hidden)).toHaveLength(1);
  const [trip] = await h.db.select().from(control);
  expect(trip?.cause).toBe("volume");
  const id = await post("[private] flag only");
  await drain();
  expect((await comment(id)).hidden).toBe(false);
  expect(await resetBreaker(h.ctx, new Date(0).toISOString())).toBe(false);
  expect(await resetBreaker(h.ctx, trip!.trippedAt!.toISOString())).toBe(true);
  await recordHealth(h.db, true);
  const recovered = await post("[private] after recovery");
  await drain();
  const [pending] = await h.db
    .select()
    .from(cases)
    .where(and(eq(cases.subjectId, recovered), eq(cases.state, "open")));
  expect((await decide(pending!.id, "hide")).status).toBe(200);
  expect((await comment(recovered)).hidden).toBe(true);
});
it("evicts warmed shards and both public URLs for a held replacement and releases them", async () => {
  const user = await h.user("held-editor");
  const item = await h.idea(user.token, { language: "de", title: "Public orchard proposal" });
  const pages = ["/ideas/" + item.id, "/ideas/" + item.slug];
  const shards = ["/sitemaps/ideas-1.xml", "/sitemaps/people-1.xml"];
  const edge = proxy(h);
  const flush = () => drainJobs({ ...h.ctx, cachePurger: edge });
  await drain();
  await flush();
  for (const path of [...pages, ...shards]) {
    expect(await edge.read(path)).toContain(path === shards[1] ? user.handle : item.slug);
    expect(edge.stored.has(path)).toBe(true);
  }
  await recordHealth(h.db, true);
  const title = "New orchard manuscript";
  const revision = await h.call("POST", pages[0] + "/revisions", {
    token: user.token,
    body: {
      intent: "publish",
      baseRevisionId: item.revision.id,
      changeNote: "Revise the proposal",
      content: {
        language: "en",
        title,
        summary: item.summary,
        topics: ["technology"],
        tags: [],
        sections: {},
      },
    },
  });
  expect(revision.status, JSON.stringify(revision.body)).toBe(201);
  await flush();
  const web = publicWeb(h);
  for (const path of [...pages, ...shards]) {
    expect(edge.stored.has(path)).toBe(false);
    const body = await edge.read(path);
    expect(body).not.toContain(title);
    expect(body).not.toContain(item.slug);
    expect(body).not.toContain(user.handle);
    if (pages.includes(path)) {
      const res = await web.request(path, { headers: { authorization: "Bearer " + user.token } });
      expect(res.status).toBe(404);
      expect(await res.text()).toContain('content="noindex"');
    }
  }
  await drain();
  await flush();
  expect(await edge.read(shards[0]!)).toContain(item.slug);
  expect(await edge.read(shards[1]!)).toContain(user.handle);
  expect(await edge.read(pages[0]!)).toContain(title);
  await recordHealth(h.db, true);
  const statement = "A claim awaiting its assessment.";
  const claim = await h.call("POST", pages[0] + "/claims", {
    token: user.token,
    body: { statement, role: "premise", language: "en" },
  });
  expect(claim.status).toBe(201);
  const path = "/claims/" + claim.body.id;
  const hidden = await web.request(path, {
    headers: { accept: "*/*", authorization: "Bearer " + reviewer.token },
  });
  expect(hidden.status).toBe(404);
  expect(hidden.headers.get("cache-control")).toContain("no-store");
  expect(await hidden.text()).not.toContain(statement);
  await drain();
  expect(await edge.read(path)).toContain(statement);
});
it("keeps a held revision out of the public idea, search and ledger while its author can reread it", async () => {
  await recordHealth(h.db, true);
  const title = "Transient lunar orchard";
  const item = await h.idea(author.token, { language: "en", title });
  expect((await h.call("GET", "/ideas/" + item.id)).status).toBe(404);
  expect((await h.call("GET", "/ideas/" + item.id, { token: author.token })).body.title).toBe(title);
  for (const path of ["/ideas", "/search?q=orchard", "/activity"]) {
    const res = await h.call("GET", path);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toContain(title);
  }
  await drain();
  expect((await h.call("GET", "/ideas/" + item.id)).body.title).toBe(title);
});
it("routes an author's immediate appeal into the mandatory independent review", async () => {
  await recordHealth(h.db, true);
  const id = await post("[private] immediate appeal");
  await drain();
  const [pending] = await h.db
    .select()
    .from(cases)
    .where(and(eq(cases.subjectId, id), eq(cases.state, "open")));
  const appeal = await h.call("POST", "/moderation/decisions/" + pending!.confirmationOf + "/appeal", {
    token: author.token,
    body: { statement: "Please review this synthetic text.", language: "en" },
  });
  expect(appeal.body).toMatchObject({ id: pending!.id, origin: "appeal" });
  expect((await decide(pending!.id, "restore")).status).toBe(200);
  expect((await comment(id)).body).toContain("immediate appeal");
  expect(
    await h.db
      .select()
      .from(cases)
      .where(and(eq(cases.subjectId, id), eq(cases.state, "open"))),
  ).toHaveLength(0);
});
it("applies the publication gate to restricted authors and leaves established members visible", async () => {
  await recordHealth(h.db, true);
  await h.db
    .update(accounts)
    .set({ restrictedUntil: sql`now() + interval '1 day'` })
    .where(eq(accounts.personId, author.id));
  const restricted = await post("Restricted author fixture");
  expect((await comment(restricted)).hidden).toBe(true);
  await drain();
  expect((await comment(restricted)).hidden).toBe(false);
  await h.db
    .update(accounts)
    .set({
      restrictedUntil: null,
      establishedAt: new Date(),
      createdAt: new Date(0),
      emailVerifiedAt: new Date(),
    })
    .where(eq(accounts.personId, author.id));
  const member = await post("[private] established fixture");
  expect((await comment(member)).hidden).toBe(false);
  await drain();
  expect((await comment(member)).hidden).toBe(false);
  await h.db
    .update(accounts)
    .set({ establishedAt: null, createdAt: new Date() })
    .where(eq(accounts.personId, author.id));
});
it("trips above five overturns in fifty human confirmations and starts a fresh review window after reset", async () => {
  // Start with a fresh operator observation window and keep the hourly volume cap fixed.
  await h.db
    .update(control)
    .set({ resetAt: sql`clock_timestamp()` })
    .where(eq(control.name, "screening"));
  for (let n = 0; n < 51; n++) {
    await recordHealth(h.db, true);
    const id = await post("[private] rolling sample " + n);
    await drain();
    const [review] = await h.db
      .select()
      .from(cases)
      .where(and(eq(cases.subjectId, id), eq(cases.state, "open")));
    expect(review?.confirmationOf).toBeTruthy();
    expect((await decide(review!.id, n >= 45 ? "restore" : "hide")).status).toBe(200);
    if (n === 49) expect((await h.db.select().from(control))[0]?.cause).toBeNull();
  }
  const [trip] = await h.db.select().from(control);
  expect(trip?.cause).toBe("overturns");
  expect(await resetBreaker(h.ctx, trip!.trippedAt!.toISOString())).toBe(true);
  await recordHealth(h.db, true);
  const id = await post("[private] fresh review window");
  await drain();
  expect(
    (
      await h.db
        .select()
        .from(cases)
        .where(and(eq(cases.subjectId, id), eq(cases.state, "open")))
    )[0]?.confirmationOf,
  ).toBeTruthy();
}, 120000);
