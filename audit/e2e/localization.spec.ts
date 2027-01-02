import { AxeBuilder } from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import type { ClaimDetailDto, IdeaClaimDto, IdeaDetail } from "@ideaproxima/contracts";
import { DEMO, IDEA, settle, signIn, watchErrors, openDocument, waitForVerifiedEmail } from "./helpers";
import { UI_DRAFTS } from "../../apps/web/src/locales/drafts";
import { englishMessages, type MessageId } from "../../apps/web/src/locales/messages";

const ideaPath = `/ideas/${IDEA.slug}`;

for (const locale of ["de", "ar", "ja"] as const) {
  test(`the ${locale} draft renders reading, account, moderation and policy screens`, async ({
    page,
  }, info) => {
    test.setTimeout(150_000);
    const errors = watchErrors(page);
    const width = locale === "de" ? 1280 : 390;
    await page.setViewportSize({ width, height: 844 });
    await page.addInitScript((tag) => localStorage.setItem("ip-locale", tag), locale);
    const copy = (id: MessageId) => {
      const line = UI_DRAFTS[locale]?.[id];
      expect(line, id).toBeTruthy();
      expect(line, id).not.toBe(englishMessages[id]);
      return line!;
    };
    async function visit(path: string, id: MessageId) {
      expect((await openDocument(page, path))?.ok()).toBe(true);
      await expect(page.locator("html")).toHaveAttribute("lang", locale);
      await expect(page.locator("html")).toHaveAttribute("dir", locale === "ar" ? "rtl" : "ltr");
      await expect(page.getByRole("main").getByText(copy(id), { exact: true }).first()).toBeVisible();
      await settle(page);
      expect(await page.evaluate(() => document.documentElement.scrollWidth), path).toBeLessThanOrEqual(
        width + 1,
      );
    }

    await visit("/forgot-password", "auth.forgot");
    await page.screenshot({ path: info.outputPath("account-recovery.png"), fullPage: true });
    await visit("/join", "auth.join");
    await visit("/", "home.domains.title");
    await visit("/explore", "explore.title");
    await page.screenshot({ path: info.outputPath("explore.png"), fullPage: true });
    await visit(ideaPath, "idea.overview.lifecycle");
    await expect(page.getByRole("heading", { name: IDEA.title, exact: true })).toHaveAttribute("lang", "en");
    await page.screenshot({ path: info.outputPath("idea.png"), fullPage: true });
    for (const [tab, id] of [
      ["evidence", "idea.evidence.eyebrow"],
      ["discussion", "idea.discussion.arguments"],
      ["connections", "idea.connections.directionsHelp"],
      ["practice", "idea.practice.initiatives"],
      ["history", "idea.history.stages"],
    ] as const) {
      await visit(ideaPath + "/" + tab, id);
    }
    await visit("/topics", "nav.topics");
    await visit("/about", "about.title");
    await visit("/policies/content", "policy.fallback");
    await expect(
      page.locator("article[lang=en]").getByRole("heading", { name: "Content policy" }),
    ).toBeVisible();
    await page.screenshot({ path: info.outputPath("content-policy.png"), fullPage: true });

    await signIn(page, { email: "demo-idris@demo.ideaproxima.invalid", password: DEMO.password });
    await visit("/new", "editor.new.title");
    await visit("/account", "nav.account");
    await page.screenshot({ path: info.outputPath("account.png"), fullPage: true });
    await visit("/account/moderation", "nav.moderationNotices");
    await visit("/moderation/cases", "nav.moderatorQueue");
    await page.screenshot({ path: info.outputPath("moderation-queue.png"), fullPage: true });
    if (locale === "ar") {
      for (const colorScheme of ["light", "dark"] as const) {
        await page.emulateMedia({ colorScheme });
        const { violations } = await new AxeBuilder({ page })
          .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
          .analyze();
        expect(violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual([]);
      }
    }
    expect(errors).toEqual([]);
  });
}

test("the pseudo-locale expands interface text and preserves contributed text", async ({ page }, info) => {
  test.skip(process.env.AUDIT_PSEUDO !== "1", "Requires the locale-audit web build");
  await openDocument(page, ideaPath + "?hl=en-XA");
  await expect(page.locator("html")).toHaveAttribute("lang", "en-XA");
  const heading = page.getByRole("heading", { name: IDEA.title, exact: true });
  await expect(heading).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: /^［.+~.+］$/ }).first()).toBeVisible();
  await settle(page);
  await page.screenshot({ path: info.outputPath("en-XA-idea.png"), fullPage: true });
});

test("an anonymous reader can switch language on a canonical idea URL", async ({ page }) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openDocument(page, ideaPath);
  await page.getByRole("button", { name: "Display language" }).click();
  const picker = page.getByRole("dialog");
  await expect(picker.getByRole("radio")).toHaveCount(12);
  await picker.getByRole("radio", { name: /العربية/ }).check();
  await picker.getByRole("button", { name: "Apply language" }).click();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(
    page
      .getByText(/\d+ ادعاءات/)
      .filter({ visible: true })
      .first(),
  ).toBeVisible();
  await expect(picker).toHaveCount(0, { timeout: 5000 });
  await expect(page).toHaveURL(new RegExp(`${ideaPath}$`));
  const heading = page.getByRole("heading", { name: IDEA.title, exact: true });
  await expect(heading).toHaveAttribute("lang", "en");
  await expect(heading).toHaveAttribute("dir", "ltr");
  expect(await heading.evaluate((el) => getComputedStyle(el).direction)).toBe("ltr");
  await settle(page);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await settle(page);
  await openDocument(page, `${ideaPath}?hl=ru`);
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByText("Замысел", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Язык интерфейса" }).click();
  await picker.getByRole("radio", { name: /日本語/ }).check();
  await picker.getByRole("button", { name: "Применить язык" }).click();
  await expect(page).toHaveURL(/\?hl=ja$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  expect(errors).toEqual([]);
});

test("publishes at the weighted minimum, filters by saved languages and copies a stable idea link", async ({
  page,
  context,
  browserName,
}) => {
  const handle = "reader-" + Date.now().toString(36);
  const registered = await page.request.post("/v1/auth/register", {
    data: {
      displayName: "Language Reader",
      handle,
      email: handle + "@example.test",
      password: "reading-languages",
      confirmAge: true,
    },
  });
  expect(registered.ok()).toBe(true);
  await waitForVerifiedEmail(page);
  await page.setViewportSize({ width: 375, height: 850 });
  await openDocument(page, "/new");
  await page.getByLabel("What possibility do you want humanity to remember?").fill("雨水池");
  const summary = page.getByLabel("In two or three sentences");
  await summary.fill("地域の工場から出る余熱を利用して、冬の温室を暖めます。");
  await page.getByRole("button", { name: "Use Japanese", exact: true }).click();
  await expect(page.getByLabel("Language of this idea")).toHaveValue("ja");
  await page.getByRole("group", { name: "Topics" }).getByRole("button", { name: "Energy" }).click();
  const publish = page.getByRole("button", { name: "Add to the archive" });
  await summary.fill("雨水".repeat(4) + "池");
  await expect(publish).toBeDisabled();
  await summary.fill("雨水".repeat(5));
  await publish.click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveAttribute("lang", "ja");
  const canonical = page.url();
  if (browserName === "chromium") {
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: new URL(canonical).origin,
    });
  } else {
    // Playwright cannot grant clipboard reads on these engines. Observe the real write at the UI boundary.
    await page.evaluate(() => {
      const clipboard = navigator.clipboard;
      const write = clipboard.writeText.bind(clipboard);
      clipboard.writeText = async (value) => {
        await write(value);
        document.documentElement.dataset.auditClipboard = value;
      };
    });
  }
  await page.getByRole("button", { name: "Copy short link" }).click();
  await expect(page.getByText("Link copied", { exact: true })).toBeAttached();
  const shortLink =
    browserName === "chromium"
      ? await page.evaluate(() => navigator.clipboard.readText())
      : (await page.locator("html").getAttribute("data-audit-clipboard"))!;
  expect(new URL(shortLink).pathname).toMatch(/^\/ideas\/[a-f0-9-]{36}$/);
  await openDocument(page, shortLink);
  await expect(page).toHaveURL(canonical);
  const body = "GPS يساعد في تحديد مواقع تجميع المياه";
  const comment = await page.request.post("/v1" + new URL(shortLink).pathname + "/comments", {
    data: { body, language: "ar" },
  });
  expect(comment.ok()).toBe(true);
  await openDocument(page, canonical + "/discussion");
  await expect(page.getByText(body, { exact: true })).toHaveAttribute("lang", "ar");
  await expect(page.getByText(body, { exact: true })).toHaveCSS("direction", "rtl");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await openDocument(page, "/explore");
  const idea = page.getByRole("heading", { name: "雨水池", exact: true });
  await expect(page.getByRole("heading", { name: IDEA.title, exact: true })).toBeVisible();
  await expect(idea).toHaveCount(0);
  await page.getByText("All languages", { exact: true }).click();
  await expect(idea).toBeVisible();
  await expect(idea.locator("..").getByText("Japanese", { exact: true })).toBeVisible();
  await openDocument(page, "/account");
  await page.getByRole("checkbox", { name: "日本語" }).check();
  await page.getByRole("checkbox", { name: "English" }).uncheck();
  await page.getByRole("button", { name: "Save languages" }).click();
  await expect
    .poll(async () => (await (await page.request.get("/v1/me")).json()).preferences.contentLanguages)
    .toEqual(["ja"]);
  await openDocument(page, "/explore");
  await expect(idea).toBeVisible();
  await expect(page.getByRole("heading", { name: IDEA.title, exact: true })).toHaveCount(0);
});

test("the account picker saves its preference and an explicit URL overrides it", async ({ page }) => {
  const handle = `locale-${Date.now().toString(36)}`;
  const response = await page.request.post("/v1/auth/register", {
    data: {
      displayName: "Locale Reader",
      handle,
      email: `${handle}@example.test`,
      password: "strong-demo-password",
      confirmAge: true,
      locale: "ru",
    },
  });
  expect(response.ok()).toBeTruthy();
  await openDocument(page, "/account");
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page
    .getByRole("main")
    .getByRole("button", { name: /^Язык интерфейса / })
    .click();
  const picker = page.getByRole("dialog");
  await picker.getByRole("radio", { name: /हिन्दी/ }).check();
  await page.route("**/v1/me", (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 503, json: { error: { code: "unavailable", message: "Try again." } } })
      : route.continue(),
  );
  await picker.getByRole("button", { name: "Применить язык" }).click();
  await expect(picker.getByRole("alert")).toHaveText(
    "Не удалось изменить язык интерфейса. Попробуйте ещё раз.",
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "ru");
  await page.unroute("**/v1/me");
  await picker.getByRole("button", { name: "Применить язык" }).click();
  await expect(picker).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("lang", "hi");
  await expect(page.getByRole("heading", { name: "प्रोफ़ाइल", exact: true })).toBeVisible();
  const me = await (await page.request.get("/v1/me")).json();
  expect(me.preferences.locale).toBe("hi");
  await openDocument(page, "/account?hl=ja");
  await expect(page.locator("html")).toHaveAttribute("lang", "ja");
  await page
    .getByRole("main")
    .getByRole("button", { name: /^表示言語 / })
    .click();
  await picker.getByRole("radio", { name: /العربية/ }).check();
  await picker.getByRole("button", { name: "言語を適用" }).click();
  await expect(picker).toHaveCount(0);
  await expect(page).toHaveURL(/\/account\?hl=ar$/);
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  expect(await page.evaluate(() => localStorage.getItem("ip-locale"))).toBe("ar");
  await page.evaluate(() => localStorage.removeItem("ip-locale"));
  await openDocument(page, "/account");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
});

test("the Arabic fixture reaches discovery, the idea layout and each idea tab", async ({ page }, info) => {
  const errors = watchErrors(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("ip-locale", "ar"));

  await openDocument(page, "/");
  await expect(page.getByRole("heading", { level: 1 }).locator("em")).toHaveText("البشرية؟");
  await expect(page.getByPlaceholder("ابحث في الأفكار والادعاءات")).toBeVisible();
  await settle(page);
  await page.screenshot({ path: info.outputPath("home.png"), fullPage: true });

  await page.getByRole("link", { name: "استكشف الأفكار", exact: true }).click();
  await expect(page.getByRole("heading", { name: "استكشف الأفكار" })).toBeVisible();
  await page.getByRole("button", { name: "عوامل التصفية" }).click();
  const filters = page.getByRole("dialog", { name: "عوامل التصفية" });
  await expect(filters.getByPlaceholder("صفِّ حسب الكلمات في العنوان أو النص")).toBeVisible();
  await page.keyboard.press("Escape");
  await settle(page);
  await page.screenshot({ path: info.outputPath("explore.png"), fullPage: true });

  await openDocument(page, ideaPath);
  await expect(page.getByRole("heading", { name: IDEA.title, exact: true })).toBeVisible();
  const sections = page.getByRole("navigation", { name: "أقسام الفكرة" });
  for (const [path, tab, heading] of [
    ["overview", "نظرة عامة", "الجودة المقدّرة"],
    ["evidence", "الادعاءات والأدلة", "الادعاءات والأدلة"],
    ["discussion", "النقاش", "الحجج"],
    ["connections", "الروابط", "الروابط"],
    ["practice", "في الواقع", "المبادرات والنتائج"],
    ["history", "السجل", "سجل المراحل"],
  ] as const) {
    await sections.getByRole("link", { name: new RegExp(tab) }).click();
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible();
    if (path === "connections") {
      await expect(page.getByRole("radio", { name: "خطوتان" })).toBeChecked();
    }
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    // On Windows, mobile WebKit can apply page zoom to its viewport getters.
    // Compare the document extent with the fixture width, allowing one pixel of rounding.
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(391);
    await settle(page);
    await page.screenshot({ path: info.outputPath(`${path}.png`), fullPage: true });
  }
  expect(errors).toEqual([]);
});

test("the Arabic fixture reaches the remaining reading and editor screens", async ({ page }, info) => {
  const errors = watchErrors(page, "/missing-fixture");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() => localStorage.setItem("ip-locale", "ar"));
  await signIn(page);

  const idea: IdeaDetail = await (await page.request.get("/v1" + ideaPath)).json();
  const claims: { items: IdeaClaimDto[] } = await (
    await page.request.get("/v1" + ideaPath + "/claims")
  ).json();
  const claimId = claims.items[0]!.id;
  const claim: ClaimDetailDto = await (await page.request.get("/v1/claims/" + claimId)).json();
  const sourceId = claim.evidence.items.find((item) => item.source)?.source?.id;
  expect(sourceId).toBeTruthy();

  for (const [path, name, copy] of [
    ["/new", "editor", "دوّنها قبل أن تضيع"],
    [ideaPath + "/edit", "edit", IDEA.title],
    ["/topics", "topics", "الموضوعات"],
    ["/topics/" + idea.topics[0]!.slug, "topic", "اقترح فكرة هنا"],
    ["/search?q=unmatchedfixture", "search", "لا نتائج عن «unmatchedfixture»"],
    ["/activity?action=idea.", "activity", IDEA.title],
    ["/people/" + DEMO.handle, "person", "المساهمات المسجلة"],
    ["/claims/" + claimId, "claim", "ادعاء"],
    ["/sources/" + sourceId, "source", "مصدر"],
    ["/about", "about", "ذاكرة جماعية لمحاولات البشرية تخيل مستقبلها"],
    ["/missing-fixture", "not-found", "لا يوجد شيء في الأرشيف هنا."],
  ] as const) {
    const response = await openDocument(page, path);
    expect(response?.status()).toBe(name === "not-found" ? 404 : 200);
    const main = page.getByRole("main");
    const localized =
      name === "person"
        ? main.getByRole("region", { name: copy })
        : main.getByText(copy, { exact: true }).first();
    await expect(localized).toBeVisible();
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    if (name === "editor") {
      await expect(page.getByPlaceholder("سم الفكرة")).toBeVisible();
      await expect(page.getByLabel("في جملتين أو ثلاث")).toBeVisible();
    }
    if (name === "activity") {
      const row = page.getByRole("listitem").filter({ hasText: IDEA.title });
      await expect(row.first()).toContainText("اقترح");
      await expect(row.first().getByRole("link", { name: IDEA.title })).toBeVisible();
    }
    await settle(page);
    await page.screenshot({ path: info.outputPath(name + ".png"), fullPage: true });
  }
  expect(errors).toEqual([]);
});

test("the Arabic fixture renders dialogs, mutation toasts and error feedback", async ({ page }, info) => {
  const handle = "fixture-" + Date.now().toString(36);
  const user = await page.request.post("/v1/auth/register", {
    data: {
      displayName: "Fixture Reader",
      handle,
      email: handle + "@example.test",
      password: "strong-demo-password",
      confirmAge: true,
      locale: "ar",
    },
  });
  expect(user.ok()).toBeTruthy();
  await waitForVerifiedEmail(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await openDocument(page, "/account");
  await expect(page.getByRole("heading", { name: "حسابك", exact: true })).toBeVisible();
  await settle(page);
  await page.screenshot({ path: info.outputPath("account.png"), fullPage: true });

  const save = page.getByRole("button", { name: "احفظ الملف الشخصي" });
  await save.click();
  const notice = page.getByRole("status").filter({ hasText: "حُفظ الملف الشخصي." });
  await expect(notice).toBeVisible();
  await page.screenshot({ path: info.outputPath("toast.png") });
  await notice.getByRole("button", { name: "إخفاء الإشعار" }).click();
  await expect(notice).toHaveCount(0);

  const profileUrl = "**/v1/me";
  await page.route(profileUrl, (route) =>
    route.request().method() === "PATCH"
      ? route.fulfill({ status: 401, json: { error: { code: "unauthenticated", message: "Sign in." } } })
      : route.continue(),
  );
  await save.click();
  await expect(page.getByRole("alert")).toHaveText("سجّل الدخول للقيام بذلك.");
  await page.screenshot({ path: info.outputPath("error.png") });
  await page.unroute(profileUrl);

  await openDocument(page, ideaPath);
  await page.getByRole("button", { name: "قيّم", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "قيّم «" + IDEA.title + "»" });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole("button", { name: "إغلاق" })).toBeVisible();
  await settle(page);
  await page.screenshot({ path: info.outputPath("evaluate.png") });

  const ideaUrl = "**/v1" + ideaPath;
  await page.route(ideaUrl, (route) =>
    route.fulfill({ status: 429, json: { error: { code: "rate_limited", message: "Try again." } } }),
  );
  await page.reload();
  await expect(page.getByText("طلبات كثيرة جدًا. انتظر قليلًا وحاول مرة أخرى.")).toBeVisible();
  await page.screenshot({ path: info.outputPath("route-error.png") });
  await page.unroute(ideaUrl);
  await page.getByRole("button", { name: "حاول مجددًا" }).click();
  await expect(page.getByRole("heading", { name: IDEA.title, exact: true })).toBeVisible();
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`Arabic idea page stays readable and accessible in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 375, height: 812 });
    await openDocument(page, `${ideaPath}?hl=ar`);
    await settle(page);
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(376);
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations.filter(({ impact }) => impact === "serious" || impact === "critical")).toEqual(
      [],
    );
    await page.screenshot({ path: test.info().outputPath(`idea-ar-${colorScheme}.png`), fullPage: true });
  });
}
