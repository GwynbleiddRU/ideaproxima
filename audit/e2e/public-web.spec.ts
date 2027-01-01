import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";
import { IDEA, signIn, openDocument } from "./helpers";

test("first document waits for load even when the page is already interactive", async ({ page }) => {
  let visits = 0;
  await page.route("**/load-check", (route) => {
    visits++;
    return route.fulfill({
      contentType: "text/html",
      headers: { "Cross-Origin-Opener-Policy": "same-origin" },
      body: '<main>Visible</main><img src="/held.svg" alt="">',
    });
  });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route("**/held.svg", async (route) => {
    await held;
    await route.fulfill({ contentType: "image/svg+xml", body: '<svg xmlns="http://www.w3.org/2000/svg"/>' });
  });

  let returned = false;
  const opening = openDocument(page, "/load-check#fragment").then((response) => {
    returned = true;
    return response;
  });
  try {
    await expect(page.getByRole("main")).toHaveText("Visible");
    await page.waitForFunction(() => document.readyState === "interactive");
    expect(returned).toBe(false);
  } finally {
    release();
  }
  expect((await opening)?.status()).toBe(200);
  expect(await page.evaluate(() => document.readyState)).toBe("complete");
  expect(await page.evaluate(() => location.hash)).toBe("#fragment");
  expect(visits).toBe(1);
});

test("the built shell preserves its placeholders and previews survive a raw wildcard fetch", async ({
  request,
  page,
}) => {
  const template = readFileSync(new URL("../../apps/web/dist/index.html", import.meta.url), "utf8");
  for (const marker of ["<!--page-head-->", "<!--/page-head-->", "<!--page-body-->"])
    expect(template).toContain(marker);
  const path = "/ideas/" + IDEA.slug;
  const { summary } = await (await request.get("/v1" + path)).json();
  const response = await request.get(path, { headers: { accept: "*/*" } });
  expect(response.status()).toBe(200);
  const raw = await response.text();
  expect(raw).toContain("<h1>" + IDEA.title + "</h1>");
  expect(raw).toContain("<p>" + summary + "</p>");
  const inline = /<script>([\s\S]*?)<\/script>/g;
  expect(raw.match(inline)).toEqual(template.match(inline));
  expect(raw.match(/<script\b(?![^>]*\bsrc=)/g)).toHaveLength(2);
  expect(raw).toContain('type="application/ld+json"');
  await signIn(page);
  const signed = await openDocument(page, path);
  expect(signed?.headers()["cache-control"]).toBe("private, no-store");
  expect(await signed?.text()).toBe(raw);
  await expect(page.getByRole("navigation", { name: "Idea sections" })).toBeVisible();
  await expect(page.locator("#root [data-preview]")).toHaveCount(0);
  await expect(page.locator("title")).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(1);
  await page
    .getByRole("navigation", { name: "Idea sections" })
    .getByRole("link", { name: /Discussion/ })
    .click();
  await expect(page.locator("head [data-preview]")).toHaveCount(0);
});

test("a reader without scripts can follow the title, summary and topic links", async ({
  browser,
  baseURL,
}) => {
  const page = await browser.newPage({ baseURL, javaScriptEnabled: false });
  try {
    await page.goto("/ideas/" + IDEA.slug);
    await expect(page.getByRole("heading", { name: IDEA.title })).toBeVisible();
    await expect(page.locator("main p").first()).toBeVisible();
    await expect(page.locator('main a[href^="/topics/"]').first()).toBeVisible();
  } finally {
    await page.close();
  }
});

test("the sitemap index and all its shards parse as XML", async ({ page, request }) => {
  const paths = ["/sitemap.xml"];
  for (const path of paths) {
    const res = await request.get(path);
    expect(res.status()).toBe(200);
    expect(res.headers()["content-type"]).toContain("application/xml");
    const result = await page.evaluate(
      (text) => {
        const doc = new DOMParser().parseFromString(text, "application/xml");
        return {
          root: doc.documentElement.localName,
          error: !!doc.querySelector("parsererror"),
          locations: Array.from(doc.querySelectorAll("loc"), (node) => new URL(node.textContent!).pathname),
        };
      },
      await res.text(),
    );
    expect(result.error).toBe(false);
    expect(result.locations.length).toBeLessThanOrEqual(50000);
    if (path === "/sitemap.xml") {
      expect(result.root).toBe("sitemapindex");
      expect(result.locations).toEqual(
        expect.arrayContaining(["/sitemaps/ideas-1.xml", "/sitemaps/people-1.xml", "/sitemaps/topics.xml"]),
      );
      paths.push(...result.locations);
    } else expect(result.root).toBe("urlset");
  }
});
