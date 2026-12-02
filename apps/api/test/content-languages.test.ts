import { afterAll, beforeAll, expect, it } from "vitest";
import { eq, sql } from "drizzle-orm";
import type { IdeaListItem, Page } from "@ideaproxima/contracts";
import { ideaRevisions, ideas } from "../src/db/schema";
import { detectLanguage } from "@ideaproxima/i18n/detect";
import { createHarness, type Harness } from "./harness";
import fixture from "./fixtures/content-languages.json";

let h: Harness;
let author: Awaited<ReturnType<Harness["user"]>>;
beforeAll(async () => {
  h = await createHarness();
  author = await h.user("writer");
});
afterAll(() => h.close());

it("applies weighted minimums to a multilingual publication and preserves UTF-16 maximums", async () => {
  const content = { title: "雨水池", summary: "雨水".repeat(5), language: "zh", topics: ["technology"] };
  const publish = (summary: string) =>
    h.call("POST", "/ideas", {
      token: author.token,
      body: { ...content, summary },
    });
  expect((await publish(content.summary.slice(1))).status).toBe(400);
  expect((await publish("😀".repeat(301))).status).toBe(400);
  const idea = await publish(content.summary);
  expect(idea.status).toBe(201);
  const comment = (body: string) =>
    h.call("POST", `/ideas/${idea.body.id}/comments`, { token: author.token, body: { body } });
  expect((await comment("한")).status).toBe(201);
  expect((await comment("😀")).status).toBe(400);
});

it("saves canonical reading preferences privately and keeps unfiltered API lenses multilingual", async () => {
  const reader = await h.user("language-reader");
  const token = reader.token;
  const preferences = async () => (await h.call("GET", "/me", { token })).body.preferences;
  const save = (contentLanguages: unknown) => h.call("PATCH", "/me", { token, body: { contentLanguages } });
  expect((await preferences()).contentLanguages).toBeNull();
  expect((await save(["JA", "en", "ja"])).status).toBe(200);
  expect((await preferences()).contentLanguages).toEqual(["ja", "en"]);
  expect((await save(["bad_tag"])).status).toBe(400);
  expect((await preferences()).contentLanguages).toEqual(["ja", "en"]);
  const idea = await h.idea(author.token, { language: "ar" });
  const list = async (query: string) =>
    (await h.call<Page<IdeaListItem>>("GET", "/ideas" + query, { token })).body.items.map((item) => item.id);
  expect(await list("")).toContain(idea.id);
  expect(await list("?language=ja,en")).not.toContain(idea.id);
  expect((await save(null)).status).toBe(200);
  expect((await preferences()).contentLanguages).toBeNull();
});

it.each(fixture)("detects long $language prose and abstains on short titles", ({ language, short, long }) => {
  expect([...long].length).toBeGreaterThan(100);
  expect(detectLanguage(long)).toBe(language);
  expect([...short].length).toBeLessThan(20);
  expect(detectLanguage(short)).toBeUndefined();
});

it("abstains on ambiguous scripts and low-information or mixed text", () => {
  for (const text of [
    "駅前の花",
    "1234567890".repeat(5),
    "a".repeat(35),
    "महाराष्ट्रातील लोक अनेक भाषांमध्ये संवाद साधतात आणि आपले अनुभव एकमेकांना सांगतात.",
  ]) {
    expect(detectLanguage(text)).toBeUndefined();
  }
  expect(detectLanguage("Open " + fixture.find((row) => row.language === "ja")!.long)).toBe("ja");
});

it("reads a pre-language revision and its permanent URL without rewriting the fact", async () => {
  const content = {
    title: "Новый городской сад",
    summary: "Место для совместной работы жителей района.",
    topics: ["technology"],
    sections: {},
    tags: [],
  };
  const [idea] = await h.db
    .insert(ideas)
    .values({ slug: "idea-2", proposedBy: author.id, title: content.title, summary: content.summary })
    .returning();
  const [revision] = await h.db
    .insert(ideaRevisions)
    .values({
      ideaId: idea!.id,
      number: 1,
      authorId: author.id,
      content,
      status: "accepted",
    })
    .returning();
  await h.db.update(ideas).set({ currentRevisionId: revision!.id }).where(eq(ideas.id, idea!.id));
  expect((await h.call("GET", "/ideas/idea-2")).body).toMatchObject({ id: idea!.id, language: "und" });
  expect((await h.call("GET", `/ideas/idea-2/revisions/${revision!.id}`)).body.content).toEqual({
    ...content,
    language: "und",
  });
  const [stored] = await h.db.select().from(ideaRevisions).where(eq(ideaRevisions.id, revision!.id));
  expect(stored!.content).toEqual(content);
});

it("resolves encoded and decomposed links and projects language only on acceptance", async () => {
  const idea = await h.idea(author.token, { title: "Дальние полёты", language: "RU" });
  const path = `/ideas/${idea.id}`;
  expect(idea).toMatchObject({ language: "ru", slug: "дальние-полёты" });
  for (const ref of [idea.id, idea.slug, idea.slug.normalize("NFD")]) {
    expect((await h.call("GET", "/ideas/" + encodeURIComponent(ref))).body.id).toBe(idea.id);
  }
  const content = (await h.call("GET", path + "/revisions/" + idea.revision.id)).body.content;
  const propose = (language: string) =>
    h.call("POST", path + "/revisions", {
      token: author.token,
      body: {
        intent: "propose",
        baseRevisionId: idea.revision.id,
        content: { ...content, language },
        changeNote: "Correct the recorded language.",
      },
    });
  expect((await propose("ru")).status).toBe(400);
  const proposal = await propose("zh-hANT");
  expect(proposal.body.content.language).toBe("zh-Hant");
  expect((await h.call("GET", path)).body.language).toBe("ru");
  const accepted = await h.call("POST", path + "/revisions/" + proposal.body.id + "/decision", {
    token: author.token,
    body: { decision: "accept" },
  });
  expect(accepted.body.status).toBe("accepted");
  expect((await h.call("GET", path)).body).toMatchObject({ slug: idea.slug, language: "zh-Hant" });
  expect((await h.call("GET", path + "/revisions/" + idea.revision.id)).body.content.language).toBe("ru");

  const edit = await h.call("POST", path + "/revisions", {
    token: author.token,
    body: {
      baseRevisionId: proposal.body.id,
      changeNote: "Revise the title with an older client.",
      content: { title: "Перелёты будущего", summary: idea.summary, topics: ["technology"] },
    },
  });
  expect(edit.body.content.language).toBe("zh-Hant");
  expect((await h.call("GET", "/ideas/" + encodeURIComponent(idea.slug))).body.title).toBe(
    "Перелёты будущего",
  );

  const ids = async (query: string) =>
    (await h.call<Page<IdeaListItem>>("GET", "/ideas" + query)).body.items.map((i) => i.id);
  expect(await ids("")).toContain(idea.id);
  expect(await ids("?language=en,ZH-hant")).toContain(idea.id);
  expect(await ids("?language=ru")).not.toContain(idea.id);
  expect((await h.call("GET", "/ideas?language=en,ru_XX")).status).toBe(400);
});

it("records each contribution language once, with declaration, detection and inheritance in order", async () => {
  const idea = await h.idea(author.token, { language: "x-garden" });
  const path = `/ideas/${idea.id}`;
  const post = async (url: string, body: unknown) => {
    const result = await h.call("POST", url, { token: author.token, body });
    expect(result.status).toBe(201);
    return result.body;
  };
  const claim = await post(path + "/claims", { statement: "Short claim", role: "premise" });
  expect(claim.language).toBe("x-garden");
  const timeline = await h.call("GET", path + "/timeline");
  expect(timeline.body.items).toContainEqual(
    expect.objectContaining({
      action: "claim.stated",
      subject: expect.objectContaining({ label: "Short claim", language: "x-garden" }),
    }),
  );
  const french = fixture.find((row) => row.language === "fr")!.long;
  const comment = await post(path + "/comments", { body: french });
  expect(comment.language).toBe("fr");
  const evidence = await post(`/claims/${claim.id}/evidence`, {
    summary: "Short evidence",
    stance: "mixed",
    source: { kind: "report", title: "Record" },
  });
  expect(evidence.language).toBe("x-garden");
  const argument = await post("/arguments", {
    target: { kind: "claim", id: claim.id },
    title: "Notes",
    body: french,
    language: "PT-br",
    stance: "qualifies",
  });
  expect(argument.language).toBe("pt-BR");
  const initiative = await post(path + "/initiatives", {
    title: "Pilot project",
    description: french,
    kind: "pilot",
    status: "active",
    language: "und",
  });
  expect(initiative.language).toBe("und");
  const recorded = await post(`/initiatives/${initiative.id}/outcomes`, {
    summary: "1234567890".repeat(3),
    result: "inconclusive",
  });
  const outcome = recorded.outcomes[0];
  expect(outcome.language).toBe("x-garden");

  const other = await h.idea(author.token, { language: "ja" });
  expect(
    (await post(`/ideas/${other.id}/claims`, { claimId: claim.id, role: "premise", language: "ja" }))
      .language,
  ).toBe(claim.language);
  const ambiguous = await post(`/claims/${claim.id}/evidence`, {
    summary: "Another note",
    stance: "mixed",
    source: { kind: "report", title: "Other record" },
  });
  expect(ambiguous.language).toBe("und");
  expect(
    (
      await h.call("POST", path + "/comments", {
        token: author.token,
        body: { body: "hello", language: "not_a_tag" },
      })
    ).status,
  ).toBe(400);
  for (const [table, row] of [
    ["claims", claim],
    ["evidence", evidence],
    ["arguments", argument],
    ["comments", comment],
    ["initiatives", initiative],
    ["outcomes", outcome],
  ] as const) {
    await expect(
      h.db.execute(
        sql`update ${sql.identifier(table)} set language = 'de' where ${sql.identifier(table)}.id = ${row.id}`,
      ),
    ).rejects.toThrow();
  }
});
