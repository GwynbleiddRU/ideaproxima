import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { eq, sql } from "drizzle-orm";
import { sessions } from "../../apps/api/src/db/schema";
import { assignRoleAsOperator } from "../../apps/api/src/modules/identity/service";
import { enrolAuthenticator } from "./authenticator";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { test, expect } from "@playwright/test";
import { openDocument } from "./helpers";
import AxeBuilder from "@axe-core/playwright";
import { createApp } from "../../apps/api/src/app";
import { loadConfig } from "../../apps/api/src/config";
import { openDatabase } from "../../apps/api/src/db/client";
import { fakeProviders } from "../../apps/api/test/federation-provider";

test("register with Google, link GitHub, then return to the same account with GitHub", async ({ page }) => {
  const database = await openDatabase("pglite:memory");
  await database.migrate();
  let dispatch: (request: Request) => Response | Promise<Response> = () =>
    new Response(null, { status: 503 });
  const server = serve({ hostname: "127.0.0.1", port: 0, fetch: (req) => dispatch(req) });
  try {
    if (!server.listening) await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("Missing browser fixture port");
    const origin = "http://127.0.0.1:" + address.port;
    const provider = fakeProviders(origin);
    delete provider.clients.orcid;
    const app = createApp({
      db: database.db,
      config: loadConfig({
        NODE_ENV: "test",
        PUBLIC_BASE_URL: origin,
        RATE_LIMITS: "off",
        STAFF_MFA_REQUIRED: "true",
        SECRETS_KEY: randomBytes(32).toString("base64"),
      }),
      federation: provider.clients,
      webRoot: fileURLToPath(new URL("../../apps/web/dist/", import.meta.url)),
    });
    dispatch = (req) => {
      const path = new URL(req.url).pathname;
      if (path.startsWith("/authorize/"))
        return Response.redirect(
          provider.authorize(req.url, {
            subject: path.endsWith("github") ? "894" : "google-browser-member",
            email: "browser@example.test",
            verified: true,
          }),
        );
      return app.fetch(req);
    };
    await openDocument(page, origin + "/sign-in");
    await expect(page.getByRole("link", { name: "Sign in with ORCID" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Sign in with Yandex" })).toBeVisible();
    await page.getByRole("link", { name: "Sign in with Google" }).click();
    await expect(page.getByRole("heading", { name: "Join with Google" })).toBeVisible();
    for (const colorScheme of ["light", "dark"] as const) {
      await page.emulateMedia({ colorScheme });
      await page.reload();
      await expect(page.getByRole("heading", { name: "Join with Google" })).toBeVisible();
      const scan = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        scan.violations.filter((issue) => issue.impact === "serious" || issue.impact === "critical"),
      ).toEqual([]);
    }
    await page.getByRole("textbox", { name: "Name", exact: true }).fill("Robin");
    await page.getByRole("textbox", { name: /Handle/ }).fill("browser-member");
    await page.getByRole("checkbox").check();
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(origin + "/");
    await expect(
      page.getByRole("heading", { name: "What could humanity become?", exact: true }),
    ).toBeVisible();
    await openDocument(page, origin + "/account");
    await page.getByRole("button", { name: "Link GitHub" }).click();
    await expect(page.getByRole("button", { name: "GitHub linked" })).toBeDisabled();
    await expect(page.getByRole("link", { name: "Set a password by email" })).toBeVisible();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(page).toHaveURL(origin + "/");
    await openDocument(page, origin + "/sign-in?redirect=%2Faccount");
    await page.getByRole("link", { name: "Sign in with GitHub" }).click();
    await expect(page).toHaveURL(origin + "/account");
    await expect(page.getByRole("button", { name: "Google linked" })).toBeDisabled();
    const moderator = await assignRoleAsOperator(database.db, "browser-member", "moderator");
    await openDocument(page, origin + "/moderation/cases");
    await page.getByRole("link", { name: "Verify your session" }).click();
    await page.getByRole("link", { name: "Set up authenticator" }).click();
    const recovery = await enrolAuthenticator(page);
    await database.db
      .update(sessions)
      .set({ mfaAt: sql`now() - interval '13 hours'` })
      .where(eq(sessions.personId, moderator.id));
    await openDocument(page, origin + "/moderation/cases");
    await page.getByRole("link", { name: "Verify your session" }).click();
    await page.getByRole("button", { name: "Use a recovery code" }).click();
    await page.getByLabel("Recovery code", { exact: true }).fill(recovery);
    await page.getByRole("button", { name: "Verify code" }).click();
    await expect(page).toHaveURL(origin + "/moderation/cases");
    expect((await page.request.get(origin + "/v1/moderation/cases")).status()).toBe(200);
  } finally {
    await new Promise<void>((resolve, reject) => server.close((err) => (err ? reject(err) : resolve())));
    await database.close();
  }
});
