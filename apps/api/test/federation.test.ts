import { eq } from "drizzle-orm";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FederationProvider } from "@ideaproxima/contracts";
import { accountIdentities, accounts, accountTotp, people, sessions } from "../src/db/schema";
import { hashToken } from "../src/modules/identity/crypto";
import { drainJobs } from "../src/modules/jobs/runner";
import { createHarness, type Harness } from "./harness";
import { fakeProviders } from "./federation-provider";
import { federationClients } from "../src/modules/identity/federation";
import { loadConfig } from "../src/config";

const fake = fakeProviders();
let h: Harness;
beforeAll(async () => {
  h = await createHarness({ LEGAL_TERMS_VERSION: "v1" }, undefined, fake.clients);
});
afterAll(() => h.close());
const cookie = (headers: Headers, name: string) => {
  const found = headers.getSetCookie().find((value) => value.startsWith(name + "="));
  if (!found) throw new Error("Missing " + name + " cookie");
  return found.split(";")[0]!;
};
const input = (handle: string) => ({
  handle,
  displayName: "Researcher",
  confirmAge: true,
  acceptTerms: true,
  termsVersion: "v1",
  minimumAge: 16,
});
const user = (provider: FederationProvider) => ({
  subject: provider === "orcid" ? "0000-0002-1825-0097" : "501",
  email: provider + "@example.test",
  verified: true,
});
async function begin(provider: FederationProvider, returnTo = "/", token?: string) {
  const response = token
    ? await h.call("POST", "/me/oauth/" + provider + "/link", { token, body: {} })
    : await h.call("GET", "/auth/oauth/" + provider + "/start?" + new URLSearchParams({ returnTo }));
  const url = token ? response.body.url : response.headers.get("location");
  expect(response.status).toBe(token ? 200 : 302);
  return { url, cookie: cookie(response.headers, "ip_oauth_flow") };
}
async function complete(url: URL, browserCookie: string, token?: string) {
  return h.call("GET", url.pathname.slice(3) + url.search, { headers: { cookie: browserCookie }, token });
}
describe.each(FederationProvider.options)("%s federation", (provider) => {
  it("links only from the initiating account session and signs in by stable subject", async () => {
    const handle = "link-" + provider;
    const account = await h.call("POST", "/auth/register", {
      body: { ...input(handle), email: user(provider).email, password: "example test password" },
    });
    expect(account.status).toBe(201);
    const { token, person } = account.body;
    const first = await begin(provider);
    const firstCallback = await complete(fake.authorize(first.url, user(provider)), first.cookie);
    expect(firstCallback.headers.get("location")).toBe(
      provider === "yandex" ? "/federation" : "/federation?result=existing",
    );
    const wrong = await begin(provider, "/", token);
    expect(
      (await complete(fake.authorize(wrong.url, user(provider)), wrong.cookie)).headers.get("location"),
    ).toContain("retry");
    if (provider === "orcid") {
      const denied = await begin(provider, "/", token);
      expect(
        (await complete(fake.authorize(denied.url, user(provider)), denied.cookie, token)).headers.get(
          "location",
        ),
      ).toContain("retry");
      expect((await h.call("GET", "/people/" + handle)).body.person.orcid).toBeNull();
      await h.db
        .update(accounts)
        .set({ emailVerifiedAt: new Date() })
        .where(eq(accounts.personId, person.id));
    }
    const link = await begin(provider, "/", token);
    expect(
      (await complete(fake.authorize(link.url, user(provider)), link.cookie, token)).headers.get("location"),
    ).toBe("/account");
    const options = await h.call("GET", "/auth/oauth", { token });
    expect(options.body.linked).toEqual([provider]);
    // Private linking does not verify the local mailbox, even with a matching provider claim.
    expect((await h.call("PATCH", "/me", { token, body: { bio: "Linked contributor" } })).status).toBe(
      provider === "orcid" ? 200 : 403,
    );
    const signin = await begin(provider, "/ideas?tab=mine");
    const callback = fake.authorize(signin.url, { ...user(provider), email: "changed@example.test" });
    const signed = await complete(callback, signin.cookie);
    expect(signed.headers.get("location")).toBe("/ideas?tab=mine");
    expect(
      (await h.call("GET", "/me", { headers: { cookie: cookie(signed.headers, "ip_session") } })).body.person
        .id,
    ).toBe(person.id);
    expect((await complete(callback, signin.cookie)).headers.get("location")).toContain("retry");
    const profile = await h.call("GET", "/people/" + handle);
    expect(profile.body.person.orcid).toBe(provider === "orcid" ? user(provider).subject : null);
    expect(JSON.stringify(profile.body)).not.toContain(user(provider).email);
    // A linked provider proves the first factor. Use a recovery credential to complete the second.
    const [session] = await h.db
      .select({ id: sessions.id })
      .from(sessions)
      .where(eq(sessions.tokenHash, hashToken(token)));
    await h.db.insert(accountTotp).values({
      personId: person.id,
      setupSession: session!.id,
      secretEncrypted: "unused-recovery-fixture",
      confirmedAt: new Date(),
      recoveryHashes: [hashToken("fixture-recovery-code")],
    });
    expect(
      (await h.call("POST", "/me/delete", { token, body: { currentPassword: "example test password" } }))
        .status,
    ).toBe(202);
    const waiting = await begin(provider, "/ideas?tab=mine");
    const challenged = await complete(fake.authorize(waiting.url, user(provider)), waiting.cookie);
    expect(challenged.headers.get("location")).toBe("/verify-factor?redirect=%2Fideas%3Ftab%3Dmine");
    const headers = { cookie: cookie(challenged.headers, "ip_session") };
    expect((await h.call("GET", "/me", { headers })).status).toBe(401);
    expect(
      (await h.call("POST", "/auth/mfa", { headers, body: { code: "fixture-recovery-code" } })).body
        .deletionCancelled,
    ).toBe(true);
  });
});
it("rejects state, nonce, a missing browser cookie and disallowed return targets", async () => {
  const identity = { subject: "return-path-member", email: "return-path@example.test", verified: true };
  const account = await h.call("POST", "/auth/register", {
    body: { ...input("return-path"), email: identity.email, password: "example test password" },
  });
  const link = await begin("google", "/", account.body.token);
  expect(
    (await complete(fake.authorize(link.url, identity), link.cookie, account.body.token)).headers.get(
      "location",
    ),
  ).toBe("/account");
  const flow = await begin("google");
  const callback = fake.authorize(flow.url, user("google"));
  const invalid = new URL(callback);
  invalid.searchParams.set("state", "unrelated");
  expect((await complete(invalid, flow.cookie)).headers.get("location")).toContain("retry");
  expect((await complete(callback, "")).headers.get("location")).toContain("retry");
  const wrongChallenge = new URL(flow.url);
  wrongChallenge.searchParams.set("code_challenge", "unrelated");
  expect(
    (await complete(fake.authorize(wrongChallenge.href, user("google")), flow.cookie)).headers.get(
      "location",
    ),
  ).toContain("retry");
  expect(
    (
      await complete(fake.authorize(flow.url, { ...user("google"), nonce: "other" }), flow.cookie)
    ).headers.get("location"),
  ).toContain("retry");
  for (const target of [
    "https://outside.test",
    "//outside.test",
    "/\\outside.test",
    "/%2foutside.test",
    "/%255coutside.test",
    "/..//outside.test",
  ]) {
    const rejected = await begin("google", target);
    expect(
      (await complete(fake.authorize(rejected.url, identity), rejected.cookie)).headers.get("location"),
    ).toBe("/");
  }
});
it("keeps live ORCID disabled and ignores email without an explicit verification claim", async () => {
  const live = federationClients(
    loadConfig({
      GOOGLE_CLIENT_ID: "google",
      GOOGLE_CLIENT_SECRET: "fixture",
      GITHUB_CLIENT_ID: "github",
      GITHUB_CLIENT_SECRET: "fixture",
      YANDEX_CLIENT_ID: "yandex",
      YANDEX_CLIENT_SECRET: "fixture",
      OAUTH_COOKIE_SECRET: "fixture-cookie-key-only-used-in-tests",
    }),
  );
  expect(Object.keys(live)).toEqual(["google", "github", "yandex"]);
  expect(federationClients(loadConfig({}))).toEqual({});
  for (const provider of ["github", "google"] as const) {
    const flow = await begin(provider);
    const pending = await complete(
      fake.authorize(flow.url, { subject: "980", email: user(provider).email, verified: false }),
      flow.cookie,
    );
    const options = await h.call("GET", "/auth/oauth", {
      headers: { cookie: cookie(pending.headers, "ip_oauth_registration") },
    });
    expect(options.body.pending).toEqual({ provider, needsEmail: true });
  }
});
it("allows only one of two accounts to link the same provider identity", async () => {
  const [a, b] = await Promise.all(
    ["first", "second"].map(async (suffix) => {
      const handle = "competing-" + suffix;
      return (
        await h.call("POST", "/auth/register", {
          body: { ...input(handle), email: handle + "@example.test", password: "example test password" },
        })
      ).body.token as string;
    }),
  );
  const subject = { subject: "601", email: "shared@example.test", verified: true };
  const results = await Promise.all(
    [a!, b!].map(async (token) => {
      const flow = await begin("github", "/", token);
      return (await complete(fake.authorize(flow.url, subject), flow.cookie, token)).headers.get("location");
    }),
  );
  expect(results.sort()).toEqual(["/account", "/federation?result=retry"]);
  expect(
    await h.db.select().from(accountIdentities).where(eq(accountIdentities.subject, subject.subject)),
  ).toHaveLength(1);
});
it("creates a passwordless member after consent and rejects replay and deactivated sign-in", async () => {
  const identity = { subject: "new-member", email: "new@example.test", verified: true };
  const start = await begin("google");
  const response = await complete(fake.authorize(start.url, identity), start.cookie);
  const headers = { cookie: cookie(response.headers, "ip_oauth_registration") };
  const registration = input("federated-member");
  for (const change of [{ confirmAge: false }, { termsVersion: "expired" }])
    expect(
      (await h.call("POST", "/auth/oauth/register", { headers, body: { ...registration, ...change } }))
        .status,
    ).toBe(400);
  const created = await h.call("POST", "/auth/oauth/register", { headers, body: registration });
  expect(created.status).toBe(200);
  expect(
    (
      await h.call("PATCH", "/me", {
        headers: { cookie: cookie(created.headers, "ip_session") },
        body: { bio: "Provider verified" },
      })
    ).status,
  ).toBe(200);
  const [account] = await h.db.select().from(accounts).where(eq(accounts.email, identity.email));
  expect(account).toMatchObject({
    passwordHash: null,
    confirmedMinimumAge: 16,
    termsVersion: "v1",
    emailVerifiedAt: expect.any(Date),
  });
  expect((await h.call("POST", "/auth/oauth/register", { headers, body: registration })).status).toBe(409);
  let reset = "";
  h.ctx.mail = {
    key: "fixture",
    baseUrl: "https://archive.example",
    sender: {
      async send(message) {
        if (message.to === identity.email && message.text.includes("/reset-password#"))
          reset = message.text.split("#")[1]!.trim();
      },
    },
  };
  await h.call("POST", "/auth/password-reset/request", { body: { email: identity.email } });
  await drainJobs(h.ctx, undefined, ["mail"]);
  const password = "a new recovery password";
  expect(
    (await h.call("POST", "/auth/password-reset/confirm", { body: { token: reset, newPassword: password } }))
      .status,
  ).toBe(200);
  expect((await h.call("POST", "/auth/login", { body: { email: identity.email, password } })).status).toBe(
    200,
  );
  await h.db.update(people).set({ deactivatedAt: new Date() }).where(eq(people.id, account!.personId));
  const disabled = await begin("google");
  const callback = await complete(fake.authorize(disabled.url, identity), disabled.cookie);
  expect(callback.headers.getSetCookie().some((value) => value.startsWith("ip_session="))).toBe(false);
});
it("binds a manually verified mailbox to the registration browser before creating the Yandex account", async () => {
  const start = await begin("yandex");
  const pending = await complete(
    fake.authorize(start.url, { subject: "502", email: "ignored@example.test" }),
    start.cookie,
  );
  const headers = { cookie: cookie(pending.headers, "ip_oauth_registration") };
  expect((await h.call("GET", "/auth/oauth", { headers })).body.pending.needsEmail).toBe(true);
  const reg = await h.call("POST", "/auth/oauth/register", {
    headers,
    body: { ...input("mail-member"), email: "mail-member@example.test" },
  });
  expect(reg.body.next).toContain("result=mail");
  let token = "";
  h.ctx.mail = {
    key: "fixture",
    baseUrl: "https://archive.example",
    sender: {
      async send(message) {
        if (message.to === "mail-member@example.test") token = message.text.split("#")[1]!.trim();
      },
    },
  };
  await drainJobs(h.ctx, undefined, ["mail"]);
  expect(token.length).toBe(43);
  expect((await h.call("POST", "/auth/verify-email", { body: { token } })).status).toBe(400);
  expect(
    await h.db.select().from(accounts).where(eq(accounts.email, "mail-member@example.test")),
  ).toHaveLength(0);
  expect(
    (
      await h.call("POST", "/auth/verify-email", {
        body: { token },
        headers: { cookie: cookie(reg.headers, "ip_oauth_mail") },
      })
    ).status,
  ).toBe(200);
  expect(
    await h.db.select().from(accountIdentities).where(eq(accountIdentities.subject, "502")),
  ).toHaveLength(1);
  const login = await begin("yandex");
  const signed = await complete(fake.authorize(login.url, { subject: "502" }), login.cookie);
  expect(
    (
      await h.call("PATCH", "/me", {
        headers: { cookie: cookie(signed.headers, "ip_session") },
        body: { bio: "Mailbox verified" },
      })
    ).status,
  ).toBe(200);
});
