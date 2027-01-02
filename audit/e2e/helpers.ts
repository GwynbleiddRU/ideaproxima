import { expect, test, type Page } from "@playwright/test";

export const DEMO = {
  email: "demo-mira@demo.ideaproxima.invalid",
  password: "demo-password-123",
  handle: "demo-mira",
};
export const IDEA = { slug: "water-cleaning-nanorobots", title: "Water-cleaning nanorobots" };

export async function waitForVerifiedEmail(page: Page) {
  await expect.poll(async () => (await (await page.request.get("/v1/me")).json()).emailVerified).toBe(true);
}

/** Keep the initial Firefox origin transition separate from the page under test. */
export async function openDocument(page: Page, path: string) {
  if (page.url() === "about:blank" && page.context().browser()?.browserType().name() === "firefox") {
    // On leaving about:blank Firefox can omit navigationCommitted even after native load.
    // That strands both goto and subsequent locator actions. Establish the same origin and
    // opener policy on a script-free static document, then use normal goto for the real visit.
    const origin = new URL(path, test.info().project.use.baseURL).origin;
    const probe = origin + "/robots.txt";
    const [response] = await Promise.all([
      page.waitForResponse(probe),
      page.evaluate((url) => location.replace(url), probe),
    ]);
    expect(response.status()).toBe(200);
    expect(response.headers()["content-type"]).toContain("text/plain");
    await page.waitForFunction((url) => location.href === url && document.readyState === "complete", probe);
  }
  return page.goto(path);
}

/**
 * Collects console errors and uncaught exceptions. The one expected browser message — the 401 from `GET /v1/me`
 * that tells the app a visitor is anonymous — is ignored. A deliberate missing document can opt into
 * the browser's own resource error for that exact path.
 */
export function watchErrors(page: Page, missingDocument?: string): string[] {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (
      missingDocument &&
      /^Failed to load resource: .*status of 404/.test(text) &&
      message.location().url.endsWith(missingDocument) &&
      new URL(message.location().url).pathname === missingDocument
    )
      return;
    if (/status of 401/.test(text) && /\/v1\/me\b/.test(message.location().url ?? "")) return;
    if (/status of 401/.test(text) && !message.location().url) return;
    errors.push(text);
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

/** Signs in through the API; the session cookie lands in the page's browser context. */
export async function signIn(page: Page, credentials: { email: string; password: string } = DEMO) {
  const response = await page.request.post("/v1/auth/login", { data: credentials });
  expect(response.ok()).toBe(true);
}

/** Waits until the page has rendered its data and fonts (for stable screenshots and measurements). */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
}
