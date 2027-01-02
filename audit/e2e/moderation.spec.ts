import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { DEMO, IDEA, signIn, openDocument, waitForVerifiedEmail } from "./helpers";

test("account decisions restrict, lift the restriction and hide contributions", async ({
  page: staff,
  browser,
  baseURL,
}) => {
  const memberContext = await browser.newContext({ baseURL });
  try {
    const member = await memberContext.newPage();
    const handle = "cleanup-" + randomUUID().slice(0, 8);
    const signup = await member.request.post("/v1/auth/register", {
      data: {
        handle,
        displayName: "Audit Member",
        email: handle + "@example.test",
        password: DEMO.password,
        confirmAge: true,
      },
    });
    expect(signup.ok()).toBe(true);
    await waitForVerifiedEmail(member);
    const comment = await member.request.post(`/v1/ideas/${IDEA.slug}/comments`, {
      data: { kind: "comment", body: "A contribution in the account action audit." },
    });
    expect(comment.ok()).toBe(true);
    const { id } = await comment.json();
    await signIn(staff, { email: "demo-idris@demo.ideaproxima.invalid", password: DEMO.password });
    await openDocument(staff, "/people/" + handle);
    for (const action of ["restrict", "unrestrict", "hide_contributions"] as const) {
      await staff.getByRole("button", { name: `Moderate @${handle}’s account` }).click();
      const dialog = staff.getByRole("dialog");
      await dialog.getByLabel("Account action").selectOption(action);
      if (action === "restrict")
        await dialog
          .getByLabel("Restrict until")
          .fill(new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 16));
      await dialog.getByLabel("Policy reason").selectOption("spam_scam");
      await dialog.getByLabel("Public statement").fill("Decision on repeated unsolicited advertising.");
      await dialog
        .getByRole("button", {
          name: {
            restrict: "Restrict posting",
            unrestrict: "Lift posting restriction",
            hide_contributions: "Hide visible contributions",
          }[action],
          exact: true,
        })
        .click();
      await expect(dialog).toHaveCount(0);
      if (action !== "hide_contributions") {
        const session = await (await member.request.get("/v1/me")).json();
        expect(session.trustTier === "restricted").toBe(action === "restrict");
      }
    }
    await expect
      .poll(
        async () => {
          const comments = await (
            await member.request.get(`/v1/ideas/${IDEA.slug}/comments?limit=100`)
          ).json();
          return comments.items.find((c: { id: string }) => c.id === id)?.hidden;
        },
        { timeout: 30000 },
      )
      .toBe(true);
  } finally {
    await memberContext.close();
  }
});

async function auditScreen(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => a.effect?.getComputedTiming().iterations !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    );
  });
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
    .analyze();
  expect(violations.filter((v) => v.impact === "serious" || v.impact === "critical")).toEqual([]);
  const width = await page.evaluate(() => ({
    page: document.documentElement.scrollWidth,
    viewport: innerWidth,
  }));
  expect(width.page, page.url()).toBeLessThanOrEqual(width.viewport + 1);
}

test("a human restores an automated hide from its confirmation case", async ({ page }) => {
  await signIn(page, { email: "demo-idris@demo.ideaproxima.invalid", password: DEMO.password });
  await openDocument(page, "/moderation/cases");
  await page
    .getByRole("link", { name: "Automated review · comment 00000000-0000-4000-8000-000000000025" })
    .click();
  await expect(page.getByRole("heading", { name: "Review automated decision" })).toBeVisible();
  await expect(page.getByText(/Label score 1 · Enforcement mode/)).toHaveCount(2);
  await page.getByRole("button", { name: "Claim case" }).click();
  await page.getByLabel("Outcome").selectOption("restore");
  await page.getByLabel("Public statement").fill("The synthetic privacy flag was incorrect.");
  await page.getByRole("button", { name: "Record decision" }).click();
  await expect(page.getByText("Decided", { exact: true })).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`automated case evidence is readable (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme });
    await page.setViewportSize({ width: scheme === "dark" ? 390 : 1280, height: 850 });
    await signIn(page, { email: "demo-idris@demo.ideaproxima.invalid", password: DEMO.password });
    await openDocument(page, "/moderation/cases");
    await page
      .getByRole("link", { name: "Automated review · comment 00000000-0000-4000-8000-000000000024" })
      .click();
    await expect(page.getByRole("heading", { name: "Automated assessments" })).toBeVisible();
    await expect(page.getByText("Unethical Acts", { exact: true })).toBeVisible();
    await expect(page.getByText(/Label score 1 · Flag mode/)).toBeVisible();
    await expect(page.getByText(/Label score unavailable · Shadow mode/)).toBeVisible();
    await expect(page.getByText(/comment.body · Chunk 1 of 1/)).toHaveCount(2);
    await auditScreen(page);
  });

  test(`private report, notices and independent restoration (${scheme})`, async ({ browser, baseURL }) => {
    test.setTimeout(150_000);
    const contexts = await Promise.all(
      Array.from({ length: 5 }, () =>
        browser.newContext({
          baseURL,
          colorScheme: scheme,
          viewport: { width: scheme === "dark" ? 390 : 1280, height: 840 },
        }),
      ),
    );
    try {
      const [author, reporter, first, reviewer, reader] = (await Promise.all(
        contexts.map((c) => c.newPage()),
      )) as [Page, Page, Page, Page, Page];
      const pages = [author, reporter, first, reviewer, reader];
      const errors: string[] = [];
      for (const p of pages) p.on("pageerror", (error) => errors.push(error.message));
      await Promise.all(
        [author, reporter, first, reviewer].map((p, i) =>
          signIn(p, {
            email: ["demo-mira", "demo-teodor", "demo-idris", "demo-lucia"][i] + "@demo.ideaproxima.invalid",
            password: DEMO.password,
          }),
        ),
      );
      const path = `/ideas/${IDEA.slug}/discussion`;
      const scenario = scheme + " " + randomUUID();
      const body = "The field office publishes its telephone number in the directory. " + scenario;
      const note = "Private reporter observation " + scenario;
      const internal = "Private reviewer evidence " + scenario;
      const statement = "The published number appeared to be personal. " + scenario;
      const appeal = "The field office has listed this number in its public directory. " + scenario;
      const reversed = "The reviewer verified the public directory listing. " + scenario;
      const comment = await author.request.post(`/v1/ideas/${IDEA.slug}/comments`, {
        data: { kind: "comment", body },
      });
      expect(comment.ok()).toBe(true);
      const id = (await comment.json()).id as string;
      await openDocument(reporter, path);
      await reporter
        .locator("li")
        .filter({ has: reporter.getByText(body, { exact: true }) })
        .getByRole("button", { name: "Report comment", exact: true })
        .click();
      const dialog = reporter.getByRole("dialog");
      await dialog.getByLabel("Policy reason").selectOption("privacy");
      await dialog.getByLabel("Private note").fill(note);
      await auditScreen(reporter);
      await dialog.getByRole("button", { name: "Send report" }).click();
      await expect(reporter.getByText("Report received", { exact: true })).toBeVisible();
      expect((await reader.request.get("/v1/me")).status()).toBe(401);
      await openDocument(reader, path);
      await expect(reader.getByText(body, { exact: true })).toBeVisible();

      await openDocument(first, "/moderation/cases");
      await first.getByLabel("Severity").selectOption("critical");
      await first.getByRole("button", { name: "Apply filters" }).click();
      const reportLink = first.getByRole("link", { name: "Report · comment " + id });
      await expect(reportLink).toBeVisible();
      await auditScreen(first);
      await reportLink.click();
      await expect(first.getByText(note, { exact: true })).toBeVisible();
      await first.getByRole("button", { name: "Claim case" }).click();
      await first.getByLabel("Outcome").selectOption("hide");
      await first.getByLabel("Public statement").fill(statement);
      await first.locator("summary").filter({ hasText: "Private staff note" }).click();
      await first.getByLabel("Private staff note").fill(internal);
      await auditScreen(first);
      await first.getByRole("button", { name: /Moderate @demo-mira/ }).click();
      await expect(first.getByRole("dialog").getByLabel("Restrict until")).toBeVisible();
      await first.getByRole("dialog").getByLabel("Account action").selectOption("hide_contributions");
      await expect(
        first.getByRole("dialog").getByRole("button", { name: "Hide visible contributions" }),
      ).toBeVisible();
      await auditScreen(first);
      await first.keyboard.press("Escape");
      await first.getByRole("button", { name: "Record decision" }).click();
      await expect(first.getByText("Decided", { exact: true })).toBeVisible();
      await reader.reload();
      await expect(reader.getByText(/Hidden by moderation\. The reason/).first()).toBeVisible();
      await expect(reader.getByText(body, { exact: true })).toHaveCount(0);

      for (const p of [reporter, author]) {
        await openDocument(p, "/account");
        await p.getByRole("link", { name: "Moderation notices", exact: true }).click();
        await expect(p.getByText(statement, { exact: true })).toBeVisible();
        await expect(p.getByText(note, { exact: true })).toHaveCount(0);
        await expect(p.getByText(internal, { exact: true })).toHaveCount(0);
        await auditScreen(p);
      }
      await expect(reporter.getByRole("button", { name: "Submit appeal" })).toHaveCount(0);
      const notice = author.getByRole("article").filter({ hasText: statement });
      await notice.getByLabel("Your statement").fill(appeal);
      await notice.getByRole("button", { name: "Submit appeal" }).click();
      await expect(notice.getByText("Appeal awaiting review")).toBeVisible();
      for (const p of [first, reporter, reviewer]) {
        await openDocument(p, "/moderation/cases");
        await p.getByRole("link", { name: "Appeal · comment " + id }).click();
        await expect(p.getByText(appeal, { exact: true })).toBeVisible();
      }
      await expect(first.getByText("This case needs an independent moderator.")).toBeVisible();
      await expect(first.getByRole("button", { name: "Claim case" })).toHaveCount(0);
      await reporter.getByRole("button", { name: "Claim case" }).click();
      await expect(reporter.getByRole("alert")).toContainText(
        "Another moderator must review a case you reported",
      );
      await reviewer.getByRole("button", { name: "Claim case" }).click();
      await reviewer.getByLabel("Outcome").selectOption("restore");
      await reviewer.getByLabel("Public statement").fill(reversed);
      await auditScreen(reviewer);
      await reviewer.getByRole("button", { name: "Record decision" }).click();
      await expect(reviewer.getByText("Decided", { exact: true })).toBeVisible();
      await reader.reload();
      await expect(reader.getByText(body, { exact: true })).toBeVisible();
      for (const p of [reporter, author]) {
        await p.reload();
        await expect(p.getByText(reversed, { exact: true })).toBeVisible();
      }
      await expect(notice.getByText("Decision overturned")).toBeVisible();
      await openDocument(reader, "/activity?action=moderation.");
      await expect(reader.getByText(reversed, { exact: true })).toBeVisible();
      for (const privateText of [note, internal, appeal])
        await expect(reader.getByText(privateText, { exact: true })).toHaveCount(0);
      expect(errors).toEqual([]);
    } finally {
      await Promise.all(contexts.map((c) => c.close()));
    }
  });
}
