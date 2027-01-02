import { afterAll, beforeAll, expect, it } from "vitest";
import { sql } from "drizzle-orm";
import type { SearchResults } from "@ideaproxima/contracts";
import { SEARCH_KINDS } from "@ideaproxima/domain";
import { queryRows } from "../src/db/client";
import { rebuildSearch, reconcileSearch } from "../src/modules/search/indexing";
import { moderate } from "../src/modules/moderation/service";
import { setVisibility } from "../src/modules/moderation/visibility";
import { contentVisibility } from "../src/db/schema";
import { inTransaction } from "../src/modules/shared/context";
import { createHarness, type Harness } from "./harness";

let h: Harness;
let author: Awaited<ReturnType<Harness["user"]>>;
beforeAll(async () => {
  h = await createHarness();
  author = await h.user("search-author");
});

afterAll(() => h.close());

const fixture = [
  ["en", "Electric engines for long journeys", "engine"],
  ["zh-Hans", "利用纳米机器人清除血液中的污染物", "纳米机器人"],
  ["es", "Reservas de energía para los pueblos", "energia"],
  ["ar", "استخدام الطّـاقة في القرى البعيدة", "الطاقة"],
  ["pt-BR", "Precisamos de pesquisadores em campo", "pesquisador"],
  ["id", "Penelitian berjalan bersama relawan", "jalan"],
  ["fr", "Des jardins pour les bénévoles", "jardin"],
  ["ja", "海洋汚染を調べる微生物の研究", "微生物"],
  ["ru", "Водородные двигатели для дальних полётов", "двигатель"],
  ["de", "Werkzeuge für ländliche Schulen", "Werkzeug"],
  ["hi", "किताबों का साझा संग्रह", "किताब"],
  ["ko", "강물에서 오염물질을 제거하는 기술", "오염물질"],
] as const;

const search = async (q: string, params: Record<string, string> = {}) => {
  const result = await h.call<SearchResults>("GET", "/search?" + new URLSearchParams({ q, ...params }));
  expect(result.status).toBe(200);
  return result.body;
};

it("removes a deactivated profile from every reader's search and restores it on reactivation", async () => {
  const member = await h.user("account-directory");
  const mod = await h.user("directory-moderator", "moderator");
  for (const action of ["deactivate", "reactivate"]) {
    const change = await h.call("POST", "/people/" + member.handle + "/" + action, {
      token: mod.token,
      body: { reason: "Directory status test" },
    });
    expect(change.status).toBe(200);
    for (const token of [undefined, mod.token]) {
      const page = await h.call<SearchResults>("GET", "/search?kind=person&q=account-dir", { token });
      expect(page.body.people.map((p) => p.id)).toEqual(action === "deactivate" ? [] : [member.id]);
    }
  }
});

it("retrieves ideas and claims in each product language through both search entry points", async () => {
  const expected = [];
  for (const [language, title, q] of fixture) {
    const idea = await h.idea(author.token, { language, title });
    const claim = await h.call("POST", "/ideas/" + idea.id + "/claims", {
      token: author.token,
      body: { statement: title, language, role: "premise" },
    });
    expect(claim.status).toBe(201);
    expected.push({ language, q, idea: idea.id, claim: claim.body.id });
  }
  for (const { language, q, idea, claim } of expected) {
    const result = await search(q, { locale: language });
    expect(
      result.ideas.map((i) => i.id),
      language,
    ).toEqual([idea]);
    expect(
      result.claims.map((c) => c.id),
      language,
    ).toEqual([claim]);
    const list = await h.call("GET", "/ideas?" + new URLSearchParams({ q, locale: language }));
    expect(
      list.body.items.map((i: { id: string }) => i.id),
      language,
    ).toEqual([idea]);
  }
});

it("preserves websearch phrases and exclusions, weights titles and pages a filtered kind", async () => {
  const title = await h.idea(author.token, { title: "Quasar garden", language: "en" });
  const body = await h.idea(author.token, {
    title: "Other nebulae",
    language: "en",
    summary: "Plant a quasar garden in the sky.",
  });
  await h.idea(author.token, { title: "Quasar garden discarded", language: "en" });
  await h.idea(author.token, { title: "Quasar with distant garden", language: "en" });
  await h.idea(author.token, { title: "Quasar garden mural", language: "und" });
  const q = '"quasar garden" -discarded';
  const params = { language: "en", limit: "1" };
  const first = await search(q, params);
  expect(first.ideas.map((i) => i.id)).toEqual([title.id]);
  const second = await search(q, { ...params, kind: "idea", cursor: first.nextCursors.idea! });
  expect(second.ideas.map((i) => i.id)).toEqual([body.id]);
  expect(second.nextCursors.idea).toBeNull();
  expect(second.claims).toEqual([]);
});

it("rebuilds every subject after revisions, profile edits, holds, restoration and rollback", async () => {
  const idea = await h.idea(author.token, { title: "Turbines by the coast", language: "en" });
  const claim = await h.call("POST", "/ideas/" + idea.id + "/claims", {
    token: author.token,
    body: { statement: "Estuaries can support small turbines.", language: "en", role: "premise" },
  });
  const source = await h.call("POST", "/sources", {
    token: author.token,
    body: { title: "Coastal measurements", kind: "report", doi: "10.1000/coastal" },
  });
  const argument = await h.call("POST", "/arguments", {
    token: author.token,
    body: {
      title: "Tidal turbines",
      body: "Estuary turbines benefit from regular tides.",
      stance: "supports",
      target: { kind: "claim", id: claim.body.id },
    },
  });
  expect([claim.status, source.status, argument.status]).toEqual([201, 201, 201]);
  expect((await search("10.1000/COASTAL")).sources.map((s) => s.id)).toEqual([source.body.id]);
  expect((await search("turbines", { kind: "argument" })).arguments.map((a) => a.id)).toEqual([
    argument.body.id,
  ]);
  const subjects = [
    { kind: "idea", id: idea.id },
    { kind: "claim", id: claim.body.id },
    { kind: "argument", id: argument.body.id },
    { kind: "source", id: source.body.id },
    { kind: "person", id: author.id, field: "displayName" },
  ] as const;
  await h.call("PATCH", "/me", { token: author.token, body: { displayName: "Celestial Cartographer" } });
  expect((await search("cartog")).people.map((p) => p.id)).toEqual([author.id]);
  const revision = await h.call("POST", "/ideas/" + idea.id + "/revisions", {
    token: author.token,
    body: {
      baseRevisionId: idea.revision.id,
      content: { language: "ru", title: "Приливные турбины", summary: idea.summary, topics: ["technology"] },
      changeNote: "Publish the Russian version.",
    },
  });
  expect(revision.body.status).toBe("accepted");
  expect((await search("турбина", { language: "ru" })).ideas.map((i) => i.id)).toEqual([idea.id]);
  expect((await search("turbines", { language: "en" })).ideas).toEqual([]);
  const snapshot = () =>
    queryRows<{ subject_kind: string }>(
      h.db,
      sql`select d.subject_kind, d.subject_id, d.language, d.visible,
    d.tsv::text, d.tsv_simple::text, d.sort_at::text, d.analyzer from search_documents d order by d.subject_kind,d.subject_id`,
    );
  const mod = await h.user("search-reviewer", "moderator");
  const initial = await snapshot();
  const reviewer = {
    ...h.ctx,
    actor: {
      id: mod.id,
      role: "moderator" as const,
      trust: "staff" as const,
      active: true,
      emailVerified: true,
    },
  };
  const change = (ctx: typeof h.ctx, target: (typeof subjects)[number], action: "hide" | "restore") =>
    moderate(ctx, { target, action, reason: "Index visibility fixture" });
  const hold = () =>
    inTransaction(reviewer, async (tx) => {
      for (const s of subjects) {
        await change(tx, s, "hide");
        if (s.kind !== "person") {
          const [row] = await tx.db
            .select()
            .from(contentVisibility)
            .where(sql`${contentVisibility.subjectId} = ${s.id}`);
          await setVisibility(tx, s, "held", row!.decisionId!);
        }
      }
    });
  await expect(
    inTransaction(reviewer, async (tx) => {
      await change(tx, subjects[0], "hide");
      throw new Error("roll back");
    }),
  ).rejects.toThrow("roll back");
  expect(await snapshot()).toEqual(initial);
  await Promise.all([hold(), rebuildSearch(h.ctx)]);
  expect((await search("турбина")).ideas).toEqual([]);
  expect((await search("turbines")).claims).toEqual([]);
  expect((await search("turbines")).arguments).toEqual([]);
  expect((await search("10.1000/coastal")).sources).toEqual([]);
  expect((await search("cartog")).people).toEqual([]);
  expect((await search("search-auth")).people.map((p) => p.handle)).toEqual([author.handle]);
  const held = await snapshot();
  expect(new Set(held.map((row) => row.subject_kind))).toEqual(new Set(SEARCH_KINDS));
  await h.db.execute(sql`delete from search_documents`);
  expect(await rebuildSearch(h.ctx)).toBe(held.length);
  expect(await snapshot()).toEqual(held);
  await h.db.execute(
    sql`delete from search_documents where search_documents.subject_kind = 'source' and search_documents.subject_id = ${source.body.id}`,
  );
  expect(await rebuildSearch(h.ctx, "missing")).toBe(1);
  expect(await snapshot()).toEqual(held);
  expect(await rebuildSearch(h.ctx, "missing")).toBe(0);
  await inTransaction(reviewer, async (tx) => {
    for (const s of subjects) await change(tx, s, "restore");
  });
  expect(await snapshot()).toEqual(initial);
  await h.db.execute(
    sql`update search_documents set analyzer='obsolete' where search_documents.subject_kind='person' and search_documents.subject_id=${author.id}`,
  );
  expect(await reconcileSearch(h.ctx)).toBe(1);
  expect(await reconcileSearch(h.ctx)).toBe(0);
  expect(await snapshot()).toEqual(initial);
  const timestamps = () =>
    queryRows(h.db, sql`select d.indexed_at from search_documents d order by d.subject_kind,d.subject_id`);
  const times = await timestamps();
  await rebuildSearch(h.ctx);
  expect(await timestamps()).toEqual(times);
});
