import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { and, eq, getTableName, sql } from "drizzle-orm";
import { MODERATABLE_KINDS, type ModeratableKind } from "@ideaproxima/contracts";
import { sqlState } from "../src/db/errors";
import { queryRows } from "../src/db/client";
import { activities, contentVisibility, jobs } from "../src/db/schema";
import { loadSurface, surfaces } from "../src/modules/moderation/surfaces";
import { moderate as moderateSubject } from "../src/modules/moderation/service";
import { configuredCachePurger } from "../src/modules/moderation/http-cache-purger";
import { drainJobs } from "../src/modules/jobs/runner";
import { inTransaction } from "../src/modules/shared/context";
import { createHarness, type Harness } from "./harness";
import { proxy, publicWeb } from "./public-web";

let h: Harness;
let web: ReturnType<typeof publicWeb>;
let author: Awaited<ReturnType<Harness["user"]>>;
let moderator: typeof author;
interface Example {
  id: string;
  markers: Record<string, string>;
  paths: string[];
}
let examples: Record<ModeratableKind, Example>;
let ideaPath: string;
let currentRevision: string;
const feeds = () => [
  "/activity?limit=100",
  ideaPath + "/timeline?limit=100",
  "/people/visibility-author/activity?limit=100",
];
const profile = "/people/visibility-author";
const get = async (path: string, token?: string) => {
  const r = await h.call("GET", path, { token });
  expect([200, 404]).toContain(r.status);
  return JSON.stringify(r.body);
};
const moderate = (kind: ModeratableKind, id: string, field: string, action: "hide" | "restore") =>
  h.call("POST", "/moderation", {
    token: moderator.token,
    body: { target: { kind, id, ...(field ? { field } : {}) }, action, reason: "Visibility matrix review" },
  });
const purgeCount = async () =>
  (
    await h.db
      .select({ n: sql<number>`count(*)::int` })
      .from(jobs)
      .where(eq(jobs.kind, "cache.purge"))
  )[0]!.n;
beforeAll(async () => {
  h = await createHarness({ MODERATION_AI_MODE: "shadow", JOBS_MODE: "worker" });
  web = publicWeb(h);
  author = await h.user("visibility-author");
  moderator = await h.user("visibility-mod", "moderator");
  const write = async (method: string, path: string, body: unknown) => {
    const r = await h.call(method, path, { token: author.token, body });
    expect(r.status, path + " " + JSON.stringify(r.body)).toBeLessThan(300);
    return r.body;
  };
  const person = {
    displayName: "Visiblename",
    bio: "Biographical marker",
    affiliation: "Affiliation marker",
  };
  await write("PATCH", "/me", person);
  const ideaText = {
    title: "Visibility archive",
    summary: "Distinct summary of the main archive.",
    tags: "archivetag",
  };
  const idea = await h.idea(author.token, { ...ideaText, tags: [ideaText.tags], language: "fr" });
  const other = await h.idea(author.token, { title: "Neighbouring research" });
  ideaPath = "/ideas/" + idea.id;
  currentRevision = idea.revision.id;
  const revisionText = {
    content: "Historical manuscript",
    changeNote: "Proposed editorial change",
    decisionNote: "Reviewer's editorial decision",
  };
  const proposal = await write("POST", ideaPath + "/revisions", {
    intent: "propose",
    baseRevisionId: currentRevision,
    content: {
      title: revisionText.content,
      summary: "Independent snapshot of the archive.",
      topics: ["technology"],
      sections: {},
      tags: [],
      language: "de",
    },
    changeNote: revisionText.changeNote,
  });
  await write("POST", ideaPath + "/revisions/" + proposal.id + "/decision", {
    decision: "reject",
    note: revisionText.decisionNote,
  });
  const expertise = await write("POST", "/me/expertise", { topic: "technology", note: "Expertise marker" });
  const claim = await write("POST", ideaPath + "/claims", {
    role: "premise",
    statement: "Visibilityclaim examined independently.",
  });
  const claimPath = "/claims/" + claim.id;
  const sourceText = {
    title: "Visibilitysource observations",
    authors: "Source author marker",
    venue: "Source venue marker",
    url: "https://example.org/source-marker",
    doi: "10.5555/vis-source",
  };
  const source = await write("POST", "/sources", { kind: "dataset", ...sourceText });
  const evidenceText = {
    summary: "Distinct evidence summary.",
    limitations: "Distinct limitations.",
    locator: "Distinct location.",
    withdrawnReason: "Distinct withdrawal reason.",
  };
  const evidence = await write("POST", claimPath + "/evidence", {
    sourceId: source.id,
    stance: "supports",
    summary: evidenceText.summary,
    limitations: evidenceText.limitations,
    locator: evidenceText.locator,
  });
  await write("POST", "/evidence/" + evidence.id + "/withdraw", { reason: evidenceText.withdrawnReason });
  const argument = await write("POST", "/arguments", {
    target: { kind: "idea", id: idea.id },
    title: "Argument heading",
    body: "A distinct argument body.",
    stance: "qualifies",
  });
  const comment = await write("POST", ideaPath + "/comments", { body: "A distinct comment body." });
  const initiativeText = {
    title: "Initiative heading",
    description: "A distinct initiative description.",
    organization: "Organisation marker",
    url: "https://example.org/initiative-marker",
  };
  const initiative = await write("POST", ideaPath + "/initiatives", { kind: "pilot", ...initiativeText });
  const initiativePath = "/initiatives/" + initiative.id;
  await write("POST", initiativePath + "/status", { status: "active", note: "Status annotation marker" });
  const [note] = await h.db
    .select({ id: activities.id })
    .from(activities)
    .where(eq(activities.action, "initiative.status_changed"));
  const outcomeText = { summary: "A distinct recorded outcome.", lessons: "A distinct lesson learned." };
  const recorded = await write("POST", initiativePath + "/outcomes", {
    result: "inconclusive",
    sourceId: source.id,
    ...outcomeText,
  });
  const relation = await write("POST", "/relations", {
    fromIdeaId: idea.id,
    toIdeaId: other.id,
    type: "requires",
    rationale: "Relation rationale marker",
  });
  const involvement = await write("PUT", ideaPath + "/involvements/research", {
    status: "active",
    note: "Involvement note marker",
  });
  const evaluation = await write("POST", "/evaluations", {
    target: { kind: "idea", id: idea.id },
    ratings: [
      { dimension: "impact", value: 4 },
      { dimension: "feasibility", value: 3 },
    ],
    rationale: "Evaluation rationale marker",
  });
  const stage = await write("POST", ideaPath + "/stages", {
    to: "developed",
    rationale: "Stage transition rationale marker.",
  });
  const practice = [initiativePath, ideaPath + "/initiatives"];
  const claimPaths = [claimPath, ideaPath + "/claims", "/search?q=visibilityclaim"];
  const revisionPaths = [ideaPath + "/revisions", ideaPath + "/revisions/" + proposal.id];
  const evaluationPath = "/evaluations?targetKind=idea&targetId=" + idea.id;
  examples = {
    idea: {
      id: idea.id,
      markers: ideaText,
      paths: [
        ideaPath,
        ideaPath + "/revisions/" + currentRevision,
        "/ideas",
        "/search?q=visibility",
        profile,
        ...claimPaths,
        ...practice,
        "/topics",
        "/topics/technology",
        "/ideas/" + other.id + "/relations",
        "/ideas/" + other.id + "/graph",
      ],
    },
    revision: { id: proposal.id, markers: revisionText, paths: revisionPaths },
    claim: { id: claim.id, markers: { statement: claim.statement }, paths: claimPaths },
    source: {
      id: source.id,
      markers: sourceText,
      paths: ["/sources/" + source.id, "/search?q=visibilitysource", claimPath, ...practice],
    },
    evidence: { id: evidence.id, markers: evidenceText, paths: [claimPath] },
    argument: {
      id: argument.id,
      markers: { title: argument.title, body: argument.body },
      paths: ["/arguments/" + argument.id, ideaPath + "/arguments"],
    },
    comment: { id: comment.id, markers: { body: comment.body }, paths: [ideaPath + "/comments"] },
    initiative: { id: initiative.id, markers: initiativeText, paths: practice },
    outcome: { id: recorded.outcomes[0].id, markers: outcomeText, paths: practice },
    relation: {
      id: relation.id,
      markers: { rationale: relation.rationale },
      paths: [ideaPath + "/relations", "/ideas/" + other.id + "/relations"],
    },
    evaluation_submission: {
      id: evaluation.submissionId,
      markers: { rationale: "Evaluation rationale marker" },
      paths: [evaluationPath, evaluationPath + "&history=all"],
    },
    involvement: {
      id: involvement.items[0].id,
      markers: { note: "Involvement note marker" },
      paths: [ideaPath + "/involvements"],
    },
    stage_transition: {
      id: stage.id,
      markers: { rationale: stage.rationale },
      paths: [ideaPath + "/stages"],
    },
    expertise: { id: expertise[0].id, markers: { note: "Expertise marker" }, paths: [profile] },
    activity_note: { id: note!.id, markers: { note: "Status annotation marker" }, paths: [] },
    person: {
      id: author.id,
      markers: person,
      paths: [
        profile,
        "/search?q=visiblename",
        "/search?q=visibility-author",
        ideaPath,
        "/ideas",
        ...practice,
        ...claimPaths,
        ...revisionPaths,
        evaluationPath,
        ideaPath + "/stages",
        ideaPath + "/relations",
        ideaPath + "/involvements",
        ideaPath + "/comments",
        ideaPath + "/arguments",
        "/sources/" + source.id,
      ],
    },
  };
});
afterAll(() => h.close());

it("purges a warmed idea by slug and ID while moderator reads bypass the proxy", async () => {
  const { id } = examples.idea;
  const slug = (await h.call("GET", ideaPath)).body.slug;
  const paths = [ideaPath, "/ideas/" + encodeURIComponent(slug)];
  const shared = new Map<string, Awaited<ReturnType<Harness["call"]>>>();
  let hits = 0;
  async function read(path: string, token?: string) {
    const stored = !token && shared.get(path);
    if (!token && stored) {
      hits++;
      return stored;
    }
    const result = await h.call("GET", path, { token });
    if (!token && result.headers.get("cache-control")?.startsWith("public,")) shared.set(path, result);
    return result;
  }
  for (const path of paths) {
    const anonymous = await read(path);
    expect((await read(path)).body).toEqual(anonymous.body);
    expect((await read(path, author.token)).body).toEqual(anonymous.body);
  }
  expect(hits).toBe(2);
  await drainJobs(h.ctx);
  const edge = proxy(h);
  const shard = "/sitemaps/ideas-1.xml";
  for (const path of [...paths, shard]) {
    expect(await edge.read(path)).toContain(slug);
    expect(edge.stored.has(path)).toBe(true);
  }
  expect((await moderate("idea", id, "", "hide")).status).toBe(200);
  const purged = new Set<string>();
  const endpoint = "https://edge.example.test/purge";
  const cachePurger = configuredCachePurger({
    CACHE_PURGE_URL: endpoint,
    CACHE_PURGE_TOKEN: "fixture-purge-token",
  })!;
  const transport = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
    expect(String(url)).toBe(endpoint);
    expect(init).toMatchObject({
      method: "POST",
      headers: { authorization: "Bearer fixture-purge-token", "content-type": "application/json" },
      redirect: "error",
    });
    const { paths: urls } = JSON.parse(String(init?.body)) as { paths: string[] };
    await edge.purge(urls);
    for (const url of urls) {
      purged.add(url);
      if (url.startsWith("/v1/")) shared.delete(url.slice(3));
    }
    return new Response(null, { status: 204 });
  });
  try {
    await drainJobs({ ...h.ctx, cachePurger });
  } finally {
    transport.mockRestore();
  }
  for (const path of [...paths, shard]) {
    expect(edge.stored.has(path)).toBe(false);
    expect(await edge.read(path)).not.toContain(slug);
  }
  for (const path of paths) {
    expect(purged.has("/v1" + path)).toBe(true);
    expect(purged.has(path)).toBe(true);
    expect((await read(path)).status).toBe(404);
    const review = await read(path, moderator.token);
    expect(review.status).toBe(200);
    expect(review.headers.get("cache-control")).toBe("private, no-store");
    expect((await read(path)).status).toBe(404);
  }
  expect([...purged]).toEqual(
    expect.arrayContaining(["/sitemap.xml", "/sitemaps/ideas-1.xml", "/sitemaps/people-1.xml"]),
  );
  expect((await moderate("idea", id, "", "restore")).status).toBe(200);
  await drainJobs({ ...h.ctx, cachePurger: edge });
  expect(await edge.read(shard)).toContain(slug);
});

it("removes a redacted name from warmed profile and CreativeWork previews", async () => {
  const edge = proxy(h);
  const paths = [profile, ideaPath];
  for (const path of paths) expect(await edge.read(path)).toContain("Visiblename");
  expect((await moderate("person", author.id, "displayName", "hide")).status).toBe(200);
  await drainJobs({ ...h.ctx, cachePurger: edge });
  for (const path of paths) {
    expect(edge.stored.has(path)).toBe(false);
    expect(await edge.read(path)).not.toContain("Visiblename");
  }
  expect((await moderate("person", author.id, "displayName", "restore")).status).toBe(200);
  await drainJobs({ ...h.ctx, cachePurger: edge });
  for (const path of paths) expect(await edge.read(path)).toContain("Visiblename");
});

it("enqueues exactly one text-free pending job for every registered field through its HTTP write path", async () => {
  const pending = await h.db
    .select({ payload: jobs.payload })
    .from(jobs)
    .where(eq(jobs.kind, "moderation.assess"));
  for (const kind of MODERATABLE_KINDS) {
    const { id } = examples[kind];
    const expected = Object.keys({ ...surfaces[kind].whole, ...surfaces[kind].fields })
      .sort()
      .map((field) => ({ kind, id, field }));
    const actual = pending
      .map((j) => j.payload as { kind: string; id: string; field: string })
      .filter((p) => p.kind === kind && p.id === id)
      .sort((a, b) => a.field.localeCompare(b.field, "en"));
    expect(actual, kind).toEqual(expected);
  }
});

it.each(MODERATABLE_KINDS)(
  "protects every registered %s text across its public projections",
  async (kind) => {
    const { id, markers, paths } = examples[kind];
    const { whole, fields } = surfaces[kind];
    expect(Object.keys(markers).sort()).toEqual(Object.keys({ ...whole, ...fields }).sort());
    for (const [field, marker] of Object.entries(markers)) {
      expect((await loadSurface(h.db, kind, id, field))?.text).toContain(marker);
    }
    const checkPaths = [...new Set([...paths, ...feeds()])];
    const original = await Promise.all(checkPaths.map((p) => get(p)));
    for (const field of [...(whole ? [""] : []), ...Object.keys(fields ?? {})]) {
      const count = await purgeCount();
      const before = await moderate(kind, id, field, "hide");
      expect(before.status, JSON.stringify(before.body)).toBe(200);
      const where = and(
        eq(contentVisibility.subjectKind, kind),
        eq(contentVisibility.subjectId, id),
        eq(contentVisibility.field, field),
      );
      const [visibility] = await h.db.select().from(contentVisibility).where(where);
      expect(visibility).toMatchObject({
        state: field ? "redacted" : "hidden",
        decisionId: expect.any(String),
      });
      const statementJobs = await h.db
        .select({ id: jobs.id })
        .from(jobs)
        .where(
          and(
            eq(jobs.kind, "moderation.assess"),
            eq(jobs.dedupeKey, "activity_note:" + visibility!.decisionId + ":note"),
          ),
        );
      expect(statementJobs).toHaveLength(0);
      if (!field && surfaces[kind].whole) {
        const table = surfaces[kind].table;
        const [row] = await h.db.select({ at: table.hiddenAt }).from(table).where(eq(table.id, id));
        expect(row!.at).toEqual(visibility!.since);
      }
      const expected = field ? [markers[field]!] : Object.values(markers);
      for (const path of [
        ideaPath,
        profile,
        "/claims/" + examples.claim.id,
        "/sources/" + examples.source.id,
        "/topics/technology",
        "/sitemap.xml",
        "/sitemaps/ideas-1.xml",
        "/sitemaps/people-1.xml",
        "/sitemaps/topics.xml",
      ]) {
        const result = await web.request(path, {
          headers: { accept: "*/*", authorization: "Bearer " + moderator.token },
        });
        const body = await result.text();
        const missing = !field && ["idea", "source", "claim"].includes(kind) && path.endsWith(id);
        expect(result.status, path).toBe(missing ? 404 : 200);
        if (missing) expect(body).toContain('content="noindex"');
        for (const marker of expected) expect(body, path).not.toContain(marker);
      }
      const modPages = await Promise.all(checkPaths.map((p) => get(p, moderator.token)));
      for (const marker of expected) {
        expect(modPages.join(" ")).toContain(marker);
        original.forEach((page, index) => {
          if (page.includes(marker)) expect(modPages[index], checkPaths[index]).toContain(marker);
        });
      }
      for (const token of [undefined, author.token]) {
        const pages = await Promise.all(checkPaths.map((p) => get(p, token)));
        if (kind === "person" && token) pages.push(await get("/me", token));
        for (const marker of expected)
          pages.forEach((page, i) => expect(page, checkPaths[i] ?? "/me").not.toContain(marker));
        if (field) expect(pages.join(" ")).toContain('"redacted":true');
      }
      expect((await moderate(kind, id, field, "restore")).status).toBe(200);
      expect(await purgeCount()).toBe(count + 2);
      expect(await h.db.select().from(contentVisibility).where(where)).toHaveLength(0);
      if (!field && surfaces[kind].whole) {
        const table = surfaces[kind].table;
        const [row] = await h.db.select({ at: table.hiddenAt }).from(table).where(eq(table.id, id));
        expect(row!.at).toBeNull();
      }
      const restored = await Promise.all(checkPaths.map((p) => get(p)));
      for (const marker of expected) expect(restored.join(" ")).toContain(marker);
    }
  },
  60000,
);

it("matches the deployed content columns, including structured text and arrays", async () => {
  const nonProse: Record<string, string[]> = {
    ideas: ["slug", "language", "stage"],
    idea_revisions: ["status"],
    claims: ["language"],
    evidence: ["stance", "language"],
    arguments: ["language", "stance"],
    comments: ["language", "kind"],
    sources: ["kind"],
    initiatives: ["language", "kind", "status"],
    outcomes: ["language", "result"],
    evaluations: ["target_kind", "dimension", "confidence"],
    idea_relations: ["type"],
    involvements: ["capacity", "status"],
    stage_transitions: ["from_stage", "to_stage"],
    people: ["handle", "role", "capacities", "languages"],
    person_expertise: ["basis"],
  };
  const columns = await queryRows<{ table_name: string; column_name: string }>(
    h.db,
    sql`
    select c.table_name,c.column_name from information_schema.columns c where c.table_schema='public'
      and c.udt_name in ('text','_text','jsonb')`,
  );
  for (const group of Object.values(surfaces)) {
    const table = getTableName(group.table);
    const actual = columns
      .filter((c) => c.table_name === table && !nonProse[table]?.includes(c.column_name))
      .map((c) => c.column_name);
    expect(actual.sort(), table).toEqual(
      Object.values({ ...group.whole, ...group.fields })
        .map((c) => c.name)
        .sort(),
    );
  }
});

it("protects current revisions, preserves sibling fields and rolls both projections back together", async () => {
  expect((await moderate("revision", currentRevision, "", "hide")).body.error.details.reason).toBe(
    "current_revision_visibility",
  );
  expect((await moderate("person", author.id, "constructor", "hide")).status).toBe(400);
  const { id, markers } = examples.evidence;
  expect((await moderate("evidence", id, "locator", "hide")).status).toBe(200);
  const [entry] = (await h.call("GET", examples.claim.paths[0]!)).body.evidence.items;
  expect(entry).toMatchObject({
    redacted: true,
    locator: "",
    summary: markers.summary,
    limitations: markers.limitations,
  });
  await moderate("evidence", id, "locator", "restore");
  const count = await purgeCount();
  await expect(
    inTransaction(h.ctx, async (tx) => {
      await moderateSubject(
        {
          ...tx,
          actor: { id: moderator.id, role: "moderator", active: true, emailVerified: true, trust: "staff" },
        },
        { target: { kind: "source", id: examples.source.id }, action: "hide", reason: "Rollback fixture" },
      );
      throw new Error("rollback");
    }),
  ).rejects.toThrow("rollback");
  expect(await purgeCount()).toBe(count);
  expect(await get(examples.source.paths[0]!)).toContain(examples.source.markers.title);
  expect(await h.db.select().from(contentVisibility)).toHaveLength(0);
});

it("keeps immutable text and deletes guarded on every table touched by the migration", async () => {
  const uncited = await h.call("POST", "/sources", {
    token: author.token,
    body: { kind: "dataset", title: "Unreferenced source" },
  });
  expect(uncited.status).toBe(201);
  for (const [table, column, key, id] of [
    ["sources", "title", "id", uncited.body.id],
    ["outcomes", "summary", "id", examples.outcome.id],
    ["idea_revisions", "change_note", "id", examples.revision.id],
    ["activity_notes", "note", "activity_id", examples.activity_note.id],
  ] as const) {
    const target = sql.identifier(table);
    const where = sql`${target}.${sql.identifier(key)} = ${id}`;
    for (const statement of [
      sql`update ${target} set ${sql.identifier(column)} = 'rewrite' where ${where}`,
      sql`delete from ${target} where ${where}`,
    ]) {
      await expect(h.db.execute(statement)).rejects.toSatisfy((e) => sqlState(e) === "23001");
    }
  }
});

it("serializes acceptance against hiding a proposal and returns redacted current revision notes", async () => {
  const base = (await h.call("GET", ideaPath + "/revisions/" + currentRevision)).body;
  const proposed = await h.call("POST", ideaPath + "/revisions", {
    token: author.token,
    body: {
      intent: "propose",
      baseRevisionId: currentRevision,
      content: { ...base.content, title: "Competing publication" },
      changeNote: "Proposal for concurrent review",
    },
  });
  expect(proposed.status).toBe(201);
  const id = proposed.body.id;
  const decide = () =>
    h.call("POST", ideaPath + "/revisions/" + id + "/decision", {
      token: author.token,
      body: { decision: "accept" },
    });
  const [hide, accept] = await Promise.all([moderate("revision", id, "", "hide"), decide()]);
  expect([hide.status, accept.status].sort()).toEqual([200, 409]);
  if (hide.status === 200) {
    expect(accept.body.error.details.reason).toBe("hidden_revision_accept");
    await moderate("revision", id, "", "restore");
    expect((await decide()).status).toBe(200);
  } else expect(hide.body.error.details.reason).toBe("current_revision_visibility");
  expect((await moderate("revision", id, "changeNote", "hide")).status).toBe(200);
  for (const token of [undefined, author.token]) {
    expect((await h.call("GET", ideaPath, { token })).body.revision).toMatchObject({
      redacted: true,
      changeNote: "",
    });
  }
  expect((await h.call("GET", ideaPath, { token: moderator.token })).body.revision.changeNote).toBe(
    "Proposal for concurrent review",
  );
  expect((await moderate("revision", id, "changeNote", "restore")).status).toBe(200);
});

it("omits redacted names from search matches and hidden sources from idempotent registration", async () => {
  await moderate("person", author.id, "displayName", "hide");
  expect((await h.call("GET", "/search?q=visiblename")).body.people).toEqual([]);
  expect((await h.call("GET", "/search?q=visibility-author")).body.people).toContainEqual({
    id: author.id,
    handle: author.handle,
    displayName: author.handle,
    redacted: true,
  });
  await moderate("person", author.id, "displayName", "restore");
  const source = examples.source;
  const duplicate = () =>
    h.call("POST", "/sources", {
      token: author.token,
      body: { kind: "dataset", title: "Second citation", doi: source.markers.doi },
    });
  const [first, second] = await Promise.all([
    moderate("source", source.id, "", "hide"),
    moderate("source", source.id, "", "hide"),
  ]);
  expect([first.status, second.status].sort()).toEqual([200, 409]);
  expect((await duplicate()).status).toBe(404);
  await moderate("source", source.id, "", "restore");
  expect((await duplicate()).body.id).toBe(source.id);
});

it("records metadata only and resolves language from the registered surface", async () => {
  const raw = JSON.stringify(
    (await h.db.select({ payload: activities.payload }).from(activities)).map((r) => r.payload),
  );
  for (const example of Object.values(examples))
    for (const marker of Object.values(example.markers)) expect(raw).not.toContain(marker);
  expect(raw).not.toContain("Visibility matrix review");
  expect((await loadSurface(h.db, "revision", examples.revision.id, "content"))?.language).toBe("de");
  expect((await loadSurface(h.db, "person", author.id, "bio"))?.language).toBe("und");
});

it("applies field redactions to sign-in and profile writes, and whole hides to revision withdrawal", async () => {
  await moderate("person", author.id, "bio", "hide");
  const changed = await h.call("PATCH", "/me", {
    token: author.token,
    body: { bio: "Updated private biography." },
  });
  expect(changed.body).toMatchObject({ bio: "", redacted: true });
  const login = await h.call("POST", "/auth/login", {
    body: { email: author.handle + "@example.test", password: "correct horse battery" },
  });
  expect(login.body.person).toMatchObject({ bio: "", redacted: true });
  expect((await h.call("GET", profile, { token: moderator.token })).body.person.bio).toBe(
    "Updated private biography.",
  );
  await moderate("person", author.id, "bio", "restore");
  const parent = await h.idea(author.token);
  const path = "/ideas/" + parent.id + "/revisions";
  const proposal = await h.call("POST", path, {
    token: author.token,
    body: {
      baseRevisionId: parent.revision.id,
      intent: "propose",
      content: {
        title: "Hidden draft title",
        summary: "A hidden revision under review.",
        topics: ["technology"],
      },
      changeNote: "Hidden revision note",
    },
  });
  expect(proposal.status).toBe(201);
  await moderate("revision", proposal.body.id, "", "hide");
  const withdrawn = await h.call("POST", path + "/" + proposal.body.id + "/withdraw", {
    token: author.token,
  });
  expect(withdrawn.body).toMatchObject({
    hidden: true,
    redacted: true,
    status: "withdrawn",
    changeNote: "",
    content: { title: "", summary: "" },
  });
});
