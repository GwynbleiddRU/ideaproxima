import { afterAll, beforeAll, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { loadConfig } from "../src/config";
import {
  moderationAssessments as facts,
  moderationCases as cases,
  moderationDecisions,
} from "../src/db/schema";
import { claimJobs, completeJob } from "../src/modules/jobs/queue";
import { JobRegistry } from "../src/modules/jobs/registry";
import { drainJobs } from "../src/modules/jobs/runner";
import { assess, assessmentPayload, assessmentMode } from "../src/modules/moderation/assess";
import { fake, type ModerationClassifier } from "../src/modules/moderation/classifiers/types";
import { createHarness, type Harness } from "./harness";

const env = {
  JOBS_MODE: "worker",
  MODERATION_AI_MODE: "flag",
  MODERATION_ROUTING: "screen_only",
  MODERATION_SHADOW_CLASSIFIERS: "judge",
  MODERATION_AI_LANGUAGES: '{"en":"flag","de":"off","*":"shadow"}',
};
const settings = loadConfig(env).moderation;
const observer: ModerationClassifier = {
  ...fake,
  id: "shadow-judge",
  role: "judge",
  classify: async () => ({ label: "unsafe", categories: ["Violent"], scores: {} }),
};
let h: Harness,
  author: Awaited<ReturnType<Harness["user"]>>,
  reviewer: typeof author,
  reporter: typeof author;
let ideaId: string;
const handlers = new JobRegistry();
handlers.register("moderation.assess", assessmentPayload, (ctx, payload, job) =>
  assess(ctx, payload, job, [fake, observer], settings),
);
const drain = () => drainJobs(h.ctx, handlers, ["moderation"]);
beforeAll(async () => {
  h = await createHarness(env);
  author = await h.user("flag-author");
  reviewer = await h.user("flag-reviewer", "moderator");
  reporter = await h.user("flag-reporter");
  ideaId = (await h.idea(author.token)).id;
  await drain();
});
afterAll(() => h.close());
async function post(body: string, language: string) {
  const res = await h.call("POST", `/ideas/${ideaId}/comments`, {
    token: author.token,
    body: { body, language },
  });
  expect(res.status).toBe(201);
  return res.body.id as string;
}
const report = (id: string) =>
  h.call("POST", "/reports", {
    token: reporter.token,
    body: { target: { kind: "comment", id }, reason: "manipulation" },
  });

it("coalesces a worker flag with a racing report, keeps evidence private and respects human closure on replay", async () => {
  const id = await post("[unsafe] synthetic flagged comment", "en");
  const [job] = await claimJobs(h.ctx, "flag-test", ["moderation"], 1);
  await Promise.all([report(id), handlers.run(h.ctx, job!)]);
  const rows = await h.db.select().from(cases).where(eq(cases.subjectId, id));
  expect(rows).toHaveLength(1);
  const path = "/moderation/cases/" + rows[0]!.id;
  const detail = await h.call("GET", path, { token: reviewer.token });
  expect(detail.body).toMatchObject({
    severity: "standard",
    state: "open",
    reportCount: 1,
    decisionCount: 0,
  });
  expect(detail.body.assessments).toHaveLength(2);
  expect(detail.body.assessments).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        classifier: fake.id,
        label: "unsafe",
        mode: "flag",
        flagged: true,
        reason: "harassment_hate",
        chunk: 0,
        chunks: 1,
      }),
      expect.objectContaining({ classifier: observer.id, mode: "shadow", flagged: false, scores: {} }),
    ]),
  );
  const filtered = await h.call("GET", "/moderation/cases?reason=harassment_hate&language=en", {
    token: reviewer.token,
  });
  expect(filtered.body.items.map((c: { id: string }) => c.id)).toContain(rows[0]!.id);
  expect((await h.call("GET", path, { token: author.token })).status).toBe(403);
  expect((await h.call("GET", "/me/moderation", { token: author.token })).body.items).toHaveLength(0);
  const publicView = await h.call("GET", `/ideas/${ideaId}/comments`);
  expect(publicView.body.items).toContainEqual(
    expect.objectContaining({ id, body: "[unsafe] synthetic flagged comment", hidden: false }),
  );
  expect(JSON.stringify(publicView.body)).not.toContain(observer.id);
  expect(await h.db.select().from(moderationDecisions)).toHaveLength(0);
  expect(
    (
      await h.call("POST", path + "/decision", {
        token: reviewer.token,
        body: { outcome: "no_action", reason: "none", statement: "The text is within policy." },
      })
    ).status,
  ).toBe(200);
  // A new classifier result arrives after the human decision, then the original attempt replays.
  await assess(
    h.ctx,
    assessmentPayload.parse(job!.payload),
    job!,
    [{ ...fake, id: "late-screen" }],
    settings,
  );
  await handlers.run(h.ctx, job!);
  await completeJob(h.ctx, job!);
  expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toHaveLength(1);
  const [late] = await h.db
    .select()
    .from(facts)
    .where(and(eq(facts.subjectId, id), eq(facts.classifier, "late-screen")));
  expect(late?.caseId).toBeNull();
});

it("uses the field language and keeps comparison-only positives out of the queue", async () => {
  for (const [language, body, count] of [
    ["en", "A safe comment", 2],
    ["fr", "[unsafe] en français", 2],
    ["de", "[unsafe] Deutsch", 0],
  ] as const) {
    const id = await post(body, language);
    await drain();
    const rows = await h.db.select().from(facts).where(eq(facts.subjectId, id));
    expect(rows).toHaveLength(count);
    expect(rows.every((r) => r.caseId === null && (language === "en" || r.mode === "shadow"))).toBe(true);
    expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toHaveLength(0);
  }
  expect(assessmentMode({ ...settings, mode: "shadow" }, "en")).toBe("shadow");
  expect(assessmentMode(settings, "und")).toBe("shadow");
  expect(assessmentMode({ ...settings, languages: { und: "flag" } }, "und")).toBe("flag");
});

it("commits a complete active route and its case together after a judge outage", async () => {
  const id = await post("[unsafe] combined route", "en");
  const [job] = await claimJobs(h.ctx, "retry-worker", ["moderation"], 1);
  const payload = assessmentPayload.parse(job!.payload);
  const config = { ...settings, routing: "judge_all" as const, shadowClassifiers: [] };
  const offline = {
    ...observer,
    classify: async () => {
      throw new Error("judge offline");
    },
  };
  await expect(assess(h.ctx, payload, job!, [fake, offline], config)).rejects.toThrow("judge offline");
  expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toHaveLength(0);
  expect(await h.db.select().from(facts).where(eq(facts.jobId, job!.id))).toHaveLength(0);
  await assess(h.ctx, payload, job!, [fake, observer], config);
  await assess(h.ctx, payload, job!, [fake, observer], config);
  await completeJob(h.ctx, job!);
  const rows = await h.db.select().from(cases).where(eq(cases.subjectId, id));
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({ severity: "critical", origin: "automated", state: "open" });
  const evidence = await h.db.select().from(facts).where(eq(facts.caseId, rows[0]!.id));
  expect(evidence).toHaveLength(2);
  expect(evidence.map((r) => r.reason).sort()).toEqual(["dangerous_instructions", "harassment_hate"]);
});

it("discards a replaced field before it can create a case", async () => {
  const id = author.id;
  const edit = (bio: string) => h.call("PATCH", "/me", { token: author.token, body: { bio } });
  expect((await edit("[unsafe] obsolete verdict")).status).toBe(200);
  const [job] = await claimJobs(h.ctx, "stale-worker", ["moderation"], 1);
  await assess(
    h.ctx,
    assessmentPayload.parse(job!.payload),
    job!,
    [
      {
        ...fake,
        id: "delayed-screen",
        classify: async (input) => {
          expect((await edit("Replacement text")).status).toBe(200);
          return fake.classify(input);
        },
      },
    ],
    { ...settings, languages: { und: "flag" } },
  );
  await completeJob(h.ctx, job!);
  await drain();
  expect(await h.db.select().from(cases).where(eq(cases.subjectId, id))).toHaveLength(0);
  expect(await h.db.select().from(facts).where(eq(facts.jobId, job!.id))).toHaveLength(0);
});
