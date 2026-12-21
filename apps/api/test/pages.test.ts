import { gunzipSync } from "node:zlib";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import { cacheControl, content } from "@ideaproxima/contracts";
import { documentPaths, entities, utilities } from "@ideaproxima/contracts/routes";
import { pageMessages } from "@ideaproxima/i18n";
import { renderPage } from "../src/http/pages";
import { createHarness, type Harness } from "./harness";
import { origin, publicWeb } from "./public-web";

let h: Harness,
  web: ReturnType<typeof publicWeb>,
  user: Awaited<ReturnType<Harness["user"]>>,
  idea: Awaited<ReturnType<Harness["idea"]>>;
const headers = { accept: "*/*" };
const structured = (html: string) =>
  JSON.parse(html.match(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/s)![1]!);
beforeAll(async () => {
  h = await createHarness();
  web = publicWeb(h);
  user = await h.user("page-reader");
  await h.call("PATCH", "/me", {
    token: user.token,
    body: { displayName: "Ada & Bea", bio: "Following the evidence." },
  });
  idea = await h.idea(user.token, {
    title: "Лунные сады",
    language: "ru",
    summary: "A clear summary of the research. ".repeat(9).trim(),
  });
});
afterAll(() => h.close());

it("serves every client route regardless of Accept and keeps utility and unknown paths out of the index", async () => {
  for (const pattern of documentPaths()) {
    if (Object.values(entities).some((path) => pattern === "/" + path)) continue;
    const res = await web.request(pattern.replace(/\$\w+/, "example"), {
      headers: { accept: "application/json" },
    });
    expect(res.status, pattern).toBe(200);
    const html = await res.text();
    const utility = Object.values(utilities).some((path) => pattern === "/" + path);
    expect(html.includes('content="noindex"'), pattern).toBe(utility);
    if (!utility) expect(html).toContain(pageMessages.description);
  }
  for (const path of [
    "/unknown",
    "/ideas/bad%00slug",
    "/ideas/not-present",
    "/topics/missing",
    "/people/missing",
    "/claims/not-an-id",
    "/sources/" + idea.id,
    "/claims/" + idea.id,
    "/sitemaps/ideas-2.xml",
  ]) {
    const res = await web.request(path, { headers });
    expect(res.status, path).toBe(404);
    expect(res.headers.get("cache-control")).toContain("no-store");
    expect(await res.text()).toContain('content="noindex"');
  }
  const robots = await (await web.request("/robots.txt")).text();
  for (const part of [
    "Allow: /",
    "Disallow: /v1/",
    "Disallow: /ideas/*/edit",
    "Disallow: /search",
    "Disallow: /account",
    "Sitemap: " + origin + "/sitemap.xml",
  ])
    expect(robots).toContain(part);
});

it("renders each anonymous projection with its own canonical, social metadata and body", async () => {
  const { token } = user;
  const claim = await h.call("POST", "/ideas/" + idea.id + "/claims", {
    token,
    body: { statement: "Water stays liquid under pressure.", role: "premise", language: "en" },
  });
  const source = await h.call("POST", "/sources", {
    token,
    body: {
      title: "Water data",
      authors: "A. Researcher",
      venue: "Laboratory",
      kind: "dataset",
      url: "https://example.test/data",
    },
  });
  const topic = await h.call("GET", "/topics/technology");
  for (const [path, title, summary] of [
    ["/ideas/" + idea.id, idea.title, idea.summary],
    ["/topics/technology", topic.body.name, topic.body.description],
    ["/people/page-reader", "Ada &amp; Bea", "Following the evidence."],
    ["/claims/" + claim.body.id, claim.body.statement, claim.body.statement],
    ["/sources/" + source.body.id, "Water data", "A. Researcher · Laboratory"],
  ] as const) {
    const res = await web.request(path, { headers });
    const html = await res.text();
    expect(res.status, path).toBe(200);
    const url = origin + (path.startsWith("/ideas/") ? "/ideas/" + encodeURIComponent(idea.slug) : path);
    expect(html).toContain(`<link rel="canonical" href="${url}"`);
    expect(html).toContain(`<h1>${title}</h1>`);
    expect(html).toContain(summary);
    expect(html).toContain(`<title data-preview>${title} · ideaproxima</title>`);
    expect(html).toContain(`<meta property="og:url" content="${url}"`);
    expect(html).toContain(`<meta property="og:image" content="${origin}/preview.png"`);
    expect(html).toContain('name="twitter:card" content="summary"');
    for (const key of ["type", "title", "site_name", "description"])
      expect(html).toContain('property="og:' + key + '"');
    const data = structured(html);
    expect(data.url).toBe(url);
    if (path.startsWith("/people/")) expect(data).toMatchObject({ "@type": "Person", name: "Ada & Bea" });
    if (path.startsWith("/ideas/")) {
      expect(data).toMatchObject({
        "@type": "CreativeWork",
        name: idea.title,
        inLanguage: "ru",
        about: [topic.body.name],
        author: [{ "@type": "Person", name: "Ada & Bea" }],
        dateCreated: idea.createdAt,
        dateModified: idea.revision.createdAt,
      });
      expect(data.description.length).toBeLessThanOrEqual(160);
      expect(data.description).toMatch(/…$/);
      expect(idea.summary.startsWith(data.description.slice(0, -1) + " ")).toBe(true);
      expect(html).toContain('lang="ru"');
      expect(html).toContain('property="og:locale" content="ru"');
      expect(html).toContain('href="/topics/technology"');
      expect(html).not.toContain("hreflang");
    }
  }
});

it("escapes all substitutions, keeps the approved script and round-trips hostile JSON", () => {
  const attack = "</script><script>alert(1)</script>\"><img src=x onerror=alert(1)>&'\u202e\u2028\u2029$&";
  const template =
    "<head><!--page-head--><!--/page-head--><script>bootstrap()</script></head><body><!--page-body--></body>";
  const html = renderPage(template, origin, {
    title: attack,
    summary: attack + " text",
    path: "/" + attack,
    language: attack,
    topics: [{ name: attack, slug: attack }],
    schema: { author: [{ name: attack }] },
  });
  expect(html).not.toContain("<img");
  expect(html.match(/<script>.*?<\/script>/gs)).toEqual(["<script>bootstrap()</script>"]);
  expect(html.match(/<script\b/g)).toHaveLength(2);
  expect(html).toContain("&lt;/script&gt;");
  expect(html).toContain("&amp;&#39;");
  expect(html.match(/ld\+json"[^>]*>(.*?)<\/script>/s)![1]).not.toMatch(/[<>&\u2028\u2029]/);
  expect(structured(html)).toMatchObject({
    name: attack,
    author: [{ name: attack }],
    about: [attack],
    inLanguage: attack,
  });
});

it("keeps static requests free and bounds anonymous loads even for valid credentials", async () => {
  const select = vi.spyOn(h.db, "select");
  const execute = vi.spyOn(h.db, "execute");
  try {
    const image = await web.request("/preview.png");
    expect(image.headers.get("content-type")).toBe("image/png");
    const bytes = Buffer.from(await image.arrayBuffer());
    expect([bytes.readUInt32BE(16), bytes.readUInt32BE(20)]).toEqual([1200, 630]);
    await web.request("/account");
    await web.request("/robots.txt");
    expect(select).not.toHaveBeenCalled();
    expect(execute).not.toHaveBeenCalled();
    const path = "/ideas/" + idea.id;
    const plain = await web.request(path, { headers });
    expect(select.mock.calls.length + execute.mock.calls.length).toBe(4);
    expect(plain.headers.get("cache-control")).toBe(cacheControl(content));
    expect(plain.headers.get("vary")).toContain("Accept-Encoding");
    const etag = plain.headers.get("etag")!;
    expect(etag).toMatch(/^W\//);
    const html = await plain.text();
    const conditional = await web.request(path, { headers: { "if-none-match": etag } });
    expect(conditional.status).toBe(304);
    expect(await conditional.text()).toBe("");
    const compressed = await web.request(path, { headers: { "accept-encoding": "gzip" } });
    expect(compressed.headers.get("etag")).toBe(etag);
    expect(gunzipSync(Buffer.from(await compressed.arrayBuffer())).toString()).toBe(html);
    for (const key of ["cookie", "authorization"]) {
      const privatePage = await web.request(path, {
        headers: { [key]: (key === "cookie" ? "ip_session=" : "Bearer ") + user.token },
      });
      expect(privatePage.headers.get("cache-control")).toBe("private, no-store");
      expect(await privatePage.text()).toBe(html);
    }
    expect(select.mock.calls.length + execute.mock.calls.length).toBe(20);
  } finally {
    select.mockRestore();
    execute.mockRestore();
  }
});

it("charges net.requests for documents and sitemaps only when they need the database", async () => {
  const limited = publicWeb(h, {
    RATE_LIMITS: "on",
    RATE_LIMIT_OVERRIDES: JSON.stringify({
      "net.requests": { anonymous: [{ limit: 1, periodSeconds: 60 }] },
    }),
  });
  try {
    expect((await limited.request("/preview.png")).status).toBe(200);
    expect((await limited.request("/ideas/" + idea.id)).status).toBe(200);
    for (const path of ["/people/page-reader", "/sitemap.xml"]) {
      const res = await limited.request(path);
      expect(res.status).toBe(429);
      expect(res.headers.get("cache-control")).toContain("no-store");
    }
  } finally {
    await limited.closeRateLimits();
  }
});

it("lists only contributors and uses the current accepted revision for lastmod", async () => {
  const idle = await h.user("idle-account");
  const people = await (await web.request("/sitemaps/people-1.xml")).text();
  expect(people).toContain("/people/page-reader");
  expect(people).not.toContain(idle.handle);
  const shard = await web.request("/sitemaps/ideas-1.xml");
  expect(shard.headers.get("cache-control")).toBe(cacheControl(content));
  expect(await shard.text()).toContain(
    `<loc>${origin}/ideas/${encodeURIComponent(idea.slug)}</loc><lastmod>${idea.revision.createdAt}</lastmod>`,
  );
});

it("splits 50,001 recorded IDs before filtering and keeps the second range stable", async () => {
  await h.db.execute(sql`insert into ideas(id,slug,title,summary,proposed_by,hidden_at)
    select ('ffffffff-ffff-7fff-bfff-'||lpad(g.n::text,12,'0'))::uuid,'range-'||g.n,'Range','Range',${user.id},case when g.n=1 then now() end
    from generate_series(1,50000) g(n)`);
  const index = await (await web.request("/sitemap.xml")).text();
  expect(index).toContain("/sitemaps/ideas-2.xml");
  const first = await (await web.request("/sitemaps/ideas-1.xml")).text();
  expect(first.match(/<url>/g)).toHaveLength(49999);
  expect(first).not.toContain("/range-50000<");
  const next = await (await web.request("/sitemaps/ideas-2.xml")).text();
  expect(next.match(/<url>/g)).toHaveLength(1);
  expect(next).toContain("/range-50000<");
}, 60000);
