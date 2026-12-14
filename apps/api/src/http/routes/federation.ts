import { Hono, type Context } from "hono";
import { deleteCookie, getSignedCookie, setCookie, setSignedCookie } from "hono/cookie";
import * as oidc from "openid-client";
import { z } from "zod";
import { eq } from "drizzle-orm";
import { DomainError, localReturnPath } from "@ideaproxima/domain";
import { FederationProvider, FederationRegistration } from "@ideaproxima/contracts";
import { accountIdentities } from "../../db/schema";
import { hashToken } from "../../modules/identity/crypto";
import {
  exchangeIdentity,
  registerFederated,
  resolveIdentity,
  type FederationClients,
} from "../../modules/identity/federation";
import { clientAddress } from "../client-address";
import type { AppEnv } from "../env";
import { enumParam, jsonBody } from "../input";
import { requestLocale } from "../locale";
import { authCookieOptions as cookieOptions, federationCookieName, setSessionCookie } from "../auth-cookies";

type Http = Context<AppEnv>;
const lifetime = 600;
const flowCookie = z.object({
  provider: FederationProvider,
  state: z.string(),
  nonce: z.string(),
  verifier: z.string(),
  returnTo: z.string(),
  sessionId: z.string().nullable(),
  expires: z.number(),
});
const registrationCookie = z.object({
  provider: FederationProvider,
  subject: z.string(),
  email: z.string().nullable(),
  returnTo: z.string(),
  expires: z.number(),
});
const scopes = { orcid: "openid", google: "openid email", github: "user:email", yandex: "login:info" };
const cookieKey = (c: Http) => c.get("config").federation.cookieSecret;
async function writeCookie(c: Http, name: string, value: object) {
  const data = Buffer.from(JSON.stringify({ ...value, expires: Date.now() + lifetime * 1000 })).toString(
    "base64url",
  );
  await setSignedCookie(c, federationCookieName(c, name), data, cookieKey(c), {
    ...cookieOptions(c),
    maxAge: lifetime,
  });
}
async function readCookie<T extends { expires: number }>(c: Http, name: string, schema: z.ZodType<T>) {
  const raw = await getSignedCookie(c, cookieKey(c), federationCookieName(c, name));
  if (!raw) return null;
  try {
    const data = schema.parse(JSON.parse(Buffer.from(raw, "base64url").toString("utf8")));
    return data.expires > Date.now() ? data : null;
  } catch {
    return null;
  }
}
const callbackUrl = (c: Http, provider: FederationProvider) =>
  new URL("/v1/auth/oauth/" + provider + "/callback", c.get("config").mail.baseUrl);
export function federationRoutes(clients: FederationClients) {
  function providerClient(c: Http) {
    const provider = enumParam(c, "provider", FederationProvider.options);
    const client = clients[provider];
    if (!client?.serverMetadata().supportsPKCE()) throw new DomainError("not_found", "resource_not_found");
    return { client, provider };
  }
  async function start(c: Http, link: boolean) {
    const { client, provider } = providerClient(c);
    const sessionId = c.get("sessionId");
    if (link && !sessionId) throw new DomainError("unauthenticated", "sign_in_required");
    if (!link && sessionId) throw new DomainError("conflict", "identity_in_use");
    const state = oidc.randomState(),
      nonce = oidc.randomNonce(),
      verifier = oidc.randomPKCECodeVerifier();
    const path = link ? "/account" : (localReturnPath(c.req.query("returnTo")) ?? "/");
    const destination = new URL(path, c.get("config").mail.baseUrl);
    const returnTo = localReturnPath(destination.pathname + destination.search + destination.hash) ?? "/";
    await writeCookie(c, "flow", { provider, state, nonce, verifier, returnTo, sessionId });
    deleteCookie(c, federationCookieName(c, "registration"), cookieOptions(c));
    return oidc.buildAuthorizationUrl(client, {
      redirect_uri: callbackUrl(c, provider).href,
      response_type: "code",
      scope: scopes[provider],
      state,
      ...(provider === "orcid" || provider === "google" ? { nonce } : {}),
      code_challenge_method: "S256",
      code_challenge: await oidc.calculatePKCECodeChallenge(verifier),
    }).href;
  }
  return new Hono<AppEnv>()
    .use("/auth/oauth/*", async (c, next) => {
      c.header("Cache-Control", "no-store");
      c.header("Referrer-Policy", "no-referrer");
      await next();
    })
    .get("/auth/oauth", async (c) => {
      c.header("Cache-Control", "private, no-store");
      const actor = c.get("ctx").actor;
      const pending = !actor && (await readCookie(c, "registration", registrationCookie));
      const rows = actor
        ? await c
            .get("ctx")
            .db.select({ provider: accountIdentities.provider })
            .from(accountIdentities)
            .where(eq(accountIdentities.personId, actor.id))
        : [];
      return c.json({
        providers: FederationProvider.options.filter((p) => clients[p]?.serverMetadata().supportsPKCE()),
        linked: rows.map((row) => row.provider),
        pending:
          pending && clients[pending.provider]
            ? { provider: pending.provider, needsEmail: !pending.email }
            : null,
      });
    })
    .get("/auth/oauth/:provider/start", async (c) => c.redirect(await start(c, false)))
    .post("/me/oauth/:provider/link", async (c) => {
      c.header("Cache-Control", "no-store");
      await jsonBody(c, z.object({}));
      return c.json({ url: await start(c, true) });
    })
    .get("/auth/oauth/:provider/callback", async (c) => {
      const { provider, client } = providerClient(c);
      const flow = await readCookie(c, "flow", flowCookie);
      deleteCookie(c, federationCookieName(c, "flow"), cookieOptions(c));
      const retry = "/federation?result=retry";
      if (
        !flow ||
        flow.provider !== provider ||
        flow.sessionId !== c.get("sessionId") ||
        flow.state !== c.req.query("state")
      )
        return c.redirect(retry);
      const callback = callbackUrl(c, provider);
      callback.search = new URL(c.req.url).search;
      let identity;
      try {
        identity = await exchangeIdentity(client, provider, callback, {
          expectedState: flow.state,
          expectedNonce: flow.nonce,
          pkceCodeVerifier: flow.verifier,
        });
      } catch {
        return c.redirect(retry);
      }
      const config = c.get("config");
      let result;
      try {
        result = await resolveIdentity(
          c.get("ctx"),
          identity,
          flow.sessionId,
          config.http.sessionTtlDays,
          config.registrationPolicy.termsVersion,
        );
      } catch (error) {
        if (error instanceof DomainError) return c.redirect(retry);
        throw error;
      }
      if (result.kind === "linked") return c.redirect("/account");
      if (result.kind === "existing") return c.redirect("/federation?result=existing");
      if (result.kind === "session") {
        setSessionCookie(c, result.session);
        if (result.session.factorPending)
          return c.redirect(
            "/verify-factor?redirect=" +
              encodeURIComponent(result.reviewTerms ? "/account" : (localReturnPath(flow.returnTo) ?? "/")),
          );
        if (result.session.deletionCancelled) return c.redirect("/account?deletion=cancelled");
        return c.redirect(result.reviewTerms ? "/account" : (localReturnPath(flow.returnTo) ?? "/"));
      }
      await writeCookie(c, "registration", { ...identity, returnTo: flow.returnTo });
      return c.redirect("/federation");
    })
    .post("/auth/oauth/register", async (c) => {
      const pending = await readCookie(c, "registration", registrationCookie);
      if (!pending || !clients[pending.provider] || c.get("sessionId"))
        throw new DomainError("validation_failed", "token_invalid");
      const input = await jsonBody(c, FederationRegistration);
      await c
        .get("challengeProvider")
        ?.verify(clientAddress(c), input.challenge, c.get("priorRegistrations") ?? 0);
      const proof = oidc.randomState();
      const config = c.get("config");
      const session = await registerFederated(
        c.get("ctx"),
        pending,
        input,
        config.registrationPolicy,
        requestLocale(c),
        config.http.sessionTtlDays,
        hashToken(proof),
      );
      deleteCookie(c, federationCookieName(c, "registration"), cookieOptions(c));
      if (session) setSessionCookie(c, session);
      else setCookie(c, federationCookieName(c, "mail"), proof, { ...cookieOptions(c), maxAge: 48 * 3600 });
      return c.json({
        next: session ? (localReturnPath(pending.returnTo) ?? "/") : "/federation?result=mail",
      });
    });
}
