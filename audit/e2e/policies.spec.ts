import { expect, test } from "@playwright/test";
import { IDEA, signIn, openDocument } from "./helpers";

type BeaconWindow = Window & { auditBeacons?: Blob[] };

function trackBeacons(random: number) {
  Math.random = () => random;
  const beacons: Blob[] = [];
  (window as BeaconWindow).auditBeacons = beacons;
  const nativeBeacon = navigator.sendBeacon.bind(navigator);
  navigator.sendBeacon = (url, body) => {
    if (url === "/v1/telemetry" && body instanceof Blob) beacons.push(body);
    return nativeBeacon(url, body);
  };
}

async function beaconBodies() {
  const { auditBeacons = [] } = window as BeaconWindow;
  return Promise.all(auditBeacons.map(async (body) => JSON.parse(await body.text())));
}

test("the public footer links to all policy and help documents", async ({ page }) => {
  await openDocument(page, "/");
  const footer = page.locator("footer");
  for (const [label, heading, path] of [
    ["Content policy", "Content policy", "/policies/content"],
    ["Terms", "Terms", "/policies/terms"],
    ["Privacy notice", "Privacy notice", "/policies/privacy"],
    ["Contact", "Contact", "/contact"],
    ["Help", "User guide", "/help"],
  ]) {
    await footer.getByRole("link", { name: label!, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole("heading", { name: heading, level: 1 })).toBeVisible();
    expect(await page.locator("article a[href*='.md']").count()).toBe(0);
  }
  await openDocument(page, "/policies/content?hl=ru");
  await expect(page.getByText("Этот документ пока доступен только на английском языке.")).toBeVisible();
  await expect(page.locator("article")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("table").first()).toBeVisible();
  await page.getByRole("link", { name: "How to receive a notice and appeal" }).click();
  await expect(page.locator("#roles-moderation-and-transparency")).toBeVisible();
});

test("the footer theme selector works and the English tagline fits narrow screens", async ({ page }) => {
  await openDocument(page, "/contact");
  const footer = page.locator("footer");
  const tagline = footer.getByText("An open repository of humanity’s possible futures.", { exact: true });
  await expect(tagline).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const width of [800, 320]) {
    await page.setViewportSize({ width, height: 740 });
    const lines = await tagline.evaluate((element) =>
      Math.round(element.getBoundingClientRect().height / parseFloat(getComputedStyle(element).lineHeight)),
    );
    expect(lines, `tagline at ${width}px`).toBe(1);
  }
  const theme = footer.getByRole("combobox", { name: "Theme" });
  await theme.selectOption("dark");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await theme.selectOption("light");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("terms, privacy and the report dialog point to the public documents", async ({ page }) => {
  await page.route("**/v1/auth/registration-policy", async (route) => {
    const response = await route.fetch();
    await route.fulfill({ response, json: { ...(await response.json()), termsVersion: "audit-terms" } });
  });
  await openDocument(page, "/join");
  const main = page.getByRole("main");
  await expect(main.getByRole("link", { name: "terms", exact: true })).toHaveAttribute(
    "href",
    "/policies/terms",
  );
  await expect(main.getByRole("link", { name: "privacy notice" })).toHaveAttribute(
    "href",
    "/policies/privacy",
  );

  await signIn(page);
  await openDocument(page, `/ideas/${IDEA.slug}`);
  await page.getByRole("button", { name: "Report idea", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("link", { name: "Content policy" })).toHaveAttribute(
    "href",
    "/policies/content",
  );
});

test("a real browser beacon omits the thrown message and URL and sends only once", async ({ page }) => {
  await page.addInitScript(trackBeacons, 0.9);
  await openDocument(page, `/ideas/${IDEA.slug}?private=private-query`);
  await expect(page.getByRole("heading", { name: IDEA.title, level: 1 })).toBeVisible();
  const received = page.waitForResponse((response) => new URL(response.url()).pathname === "/v1/telemetry");
  const secondError = page.waitForEvent("pageerror", {
    predicate: (error) => error.message.includes("also-private"),
  });
  await page.evaluate(() => {
    setTimeout(() => {
      throw new Error("private@example.test");
    }, 0);
    setTimeout(() => {
      throw new Error("also-private");
    }, 30);
  });
  expect((await received).status()).toBe(200);
  await secondError;
  const reports = await page.evaluate(beaconBodies);
  expect(reports).toEqual([
    {
      kind: "error",
      route: "/ideas/$idea",
      release: "unknown",
      message: "Uncaught error",
      asset: null,
      column: 0,
      line: 0,
    },
  ]);
});

test("sampled vitals keep the initial route pattern through client navigation", async ({ page }) => {
  await page.addInitScript(trackBeacons, 0.01);
  await openDocument(page, `/ideas/${IDEA.slug}?private=private-query`);
  await page.waitForLoadState("networkidle");
  await page.locator("footer").getByRole("link", { name: "Contact", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Contact", level: 1 })).toBeVisible();
  const received = page.waitForResponse((response) => new URL(response.url()).pathname === "/v1/telemetry");
  await page.evaluate(() => {
    dispatchEvent(new Event("pagehide"));
    dispatchEvent(new Event("pagehide"));
  });
  expect((await received).status()).toBe(200);
  const body = await page.evaluate(beaconBodies);
  expect(body).toHaveLength(1);
  expect(body[0]).toMatchObject({
    kind: "vitals",
    route: "/ideas/$idea",
    release: "unknown",
    ttfb: expect.any(Number),
  });
  expect(Object.keys(body[0]).sort()).toEqual([
    "cls",
    "connection",
    "inp",
    "kind",
    "lcp",
    "release",
    "route",
    "ttfb",
  ]);
});
