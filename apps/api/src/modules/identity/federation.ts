import { and, eq, isNull, gt, sql } from "drizzle-orm";
import * as oidc from "openid-client";
import { z } from "zod";
import {
  RegisterRequest,
  type FederationProvider,
  type FederationRegistration,
  type RegistrationPolicy,
} from "@ideaproxima/contracts";
import { authorize, DomainError, isValidHandle } from "@ideaproxima/domain";
import type { Locale } from "@ideaproxima/i18n";
import type { AppConfig } from "../../config";
import { accountIdentities, accounts, people, sessions } from "../../db/schema";
import { inTransaction, type Ctx } from "../shared/context";
import { lockKeys } from "../shared/locks";
import { requireLocale } from "../shared/locales";
import { createAccount, registrationAcceptance } from "./registration";
import { createSession } from "./service";
import { issueToken } from "./tokens";
import { queueMail } from "../mail/jobs";

export type FederationClients = Partial<Record<FederationProvider, oidc.Configuration>>;

export function federationClients(config: AppConfig): FederationClients {
  // ORCID stays disabled until its authorization server verifies S256 at the token endpoint.
  const credentials = config.federation;
  const clients: FederationClients = {};
  if (credentials.google.id && credentials.google.secret) {
    clients.google = new oidc.Configuration(
      {
        issuer: "https://accounts.google.com",
        authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
        token_endpoint: "https://oauth2.googleapis.com/token",
        jwks_uri: "https://www.googleapis.com/oauth2/v3/certs",
        code_challenge_methods_supported: ["S256"],
      },
      credentials.google.id,
      credentials.google.secret,
    );
    oidc.enableNonRepudiationChecks(clients.google);
  }
  if (credentials.github.id && credentials.github.secret)
    clients.github = new oidc.Configuration(
      {
        issuer: "https://github.com",
        authorization_endpoint: "https://github.com/login/oauth/authorize",
        token_endpoint: "https://github.com/login/oauth/access_token",
        code_challenge_methods_supported: ["S256"],
      },
      credentials.github.id,
      credentials.github.secret,
    );
  if (credentials.yandex.id && credentials.yandex.secret)
    clients.yandex = new oidc.Configuration(
      {
        issuer: "https://oauth.yandex.com",
        authorization_endpoint: "https://oauth.yandex.com/authorize",
        token_endpoint: "https://oauth.yandex.com/token",
        code_challenge_methods_supported: ["S256"],
      },
      credentials.yandex.id,
      credentials.yandex.secret,
    );
  for (const client of Object.values(clients)) client.timeout = 5;
  return clients;
}

export type ProviderIdentity = { provider: FederationProvider; subject: string; email: string | null };
export async function exchangeIdentity(
  client: oidc.Configuration,
  provider: FederationProvider,
  callback: URL,
  checks: { expectedState: string; expectedNonce: string; pkceCodeVerifier: string },
): Promise<ProviderIdentity> {
  const openid = provider === "google" || provider === "orcid";
  const result = await oidc.authorizationCodeGrant(client, callback, {
    expectedState: checks.expectedState,
    pkceCodeVerifier: checks.pkceCodeVerifier,
    ...(openid ? { expectedNonce: checks.expectedNonce, idTokenExpected: true } : {}),
  });
  async function profile(url: string) {
    const response = await (client[oidc.customFetch] ?? fetch)(url, {
      method: "GET",
      body: undefined,
      headers: {
        authorization: (provider === "yandex" ? "OAuth " : "Bearer ") + result.access_token,
        accept: "application/json",
        "user-agent": "Ideaproxima",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new DomainError("validation_failed", "token_invalid");
    return response.json();
  }
  if (provider === "yandex") {
    const user = z
      .object({ id: z.string().min(1).max(255), client_id: z.literal(client.clientMetadata().client_id) })
      .parse(await profile("https://login.yandex.ru/info?format=json"));
    return { provider, subject: user.id, email: null };
  }
  if (provider === "github") {
    const user = z.object({ id: z.int().positive() }).parse(await profile("https://api.github.com/user"));
    const addresses = z
      .array(z.object({ email: z.string(), verified: z.boolean(), primary: z.boolean() }))
      .parse(await profile("https://api.github.com/user/emails"));
    const email = RegisterRequest.shape.email.safeParse(
      addresses.find((row) => row.verified && row.primary)?.email,
    );
    return { provider, subject: String(user.id), email: email.success ? email.data : null };
  }
  const claims = result.claims();
  if (
    !claims ||
    !claims.sub ||
    claims.sub.length > 255 ||
    (provider === "orcid" && !/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(claims.sub))
  )
    throw new DomainError("validation_failed", "token_invalid");
  const email = claims.email_verified === true ? RegisterRequest.shape.email.safeParse(claims.email) : null;
  return { provider, subject: claims.sub, email: email?.success ? email.data : null };
}

const subjectKey = (identity: Pick<ProviderIdentity, "provider" | "subject">) =>
  "identity:" + identity.provider + ":" + identity.subject;
function findIdentity(ctx: Ctx, identity: ProviderIdentity) {
  return ctx.db
    .select({ id: accountIdentities.personId })
    .from(accountIdentities)
    .where(
      and(eq(accountIdentities.provider, identity.provider), eq(accountIdentities.subject, identity.subject)),
    );
}

export async function resolveIdentity(
  ctx: Ctx,
  identity: ProviderIdentity,
  sessionId: string | null,
  ttl: number,
  termsVersion: string | null,
) {
  return inTransaction(ctx, async (tx) => {
    const keys = [subjectKey(identity)];
    if (ctx.actor) keys.push("account:" + ctx.actor.id);
    await lockKeys(tx, keys);
    const [linked] = await findIdentity(tx, identity);
    if (sessionId) {
      authorize(ctx.actor, "account.manage");
      const [active] = await tx.db
        .select({ id: people.id })
        .from(people)
        .innerJoin(sessions, eq(sessions.personId, people.id))
        .where(
          and(
            eq(people.id, ctx.actor.id),
            isNull(people.deactivatedAt),
            eq(sessions.id, sessionId),
            isNull(sessions.revokedAt),
            gt(sessions.expiresAt, sql`clock_timestamp()`),
          ),
        )
        .for("share");
      if (!active) throw new DomainError("unauthenticated", "sign_in_required");
      if (linked?.id !== active.id) {
        if (identity.provider === "orcid") authorize(ctx.actor, "profile.publish");
        const [added] = await tx.db
          .insert(accountIdentities)
          .values({ personId: active.id, provider: identity.provider, subject: identity.subject })
          .onConflictDoNothing()
          .returning({ id: accountIdentities.id });
        if (!added) throw new DomainError("conflict", "identity_in_use");
      }
      return { kind: "linked" } as const;
    }
    if (linked) {
      await lockKeys(tx, ["account:" + linked.id]);
      const [active] = await tx.db
        .select({ id: people.id, terms: accounts.termsVersion })
        .from(people)
        .innerJoin(accounts, eq(accounts.personId, people.id))
        .where(and(eq(people.id, linked.id), isNull(people.deactivatedAt)))
        .for("share");
      if (!active) throw new DomainError("unauthenticated", "wrong_credentials");
      return {
        kind: "session",
        reviewTerms: !!termsVersion && active.terms !== termsVersion,
        session: await createSession(tx, active.id, ttl),
      } as const;
    }
    if (identity.email) {
      const [existing] = await tx.db
        .select({ id: accounts.personId })
        .from(accounts)
        .where(eq(accounts.email, identity.email));
      if (existing) return { kind: "existing" } as const;
    }
    return { kind: "register" } as const;
  });
}

export async function registerFederated(
  ctx: Ctx,
  identity: ProviderIdentity,
  input: FederationRegistration,
  policy: RegistrationPolicy,
  locale: Locale,
  ttl: number,
  browserHash: string,
) {
  const acceptance = registrationAcceptance(input, policy);
  if (!isValidHandle(input.handle)) throw new DomainError("validation_failed", "invalid_handle");
  const email = identity.email ?? input.email;
  if (!email || (identity.email && input.email && identity.email !== input.email))
    throw new DomainError("validation_failed", "invalid_request");
  const preference = input.locale ? requireLocale(input.locale) : null;
  return inTransaction(ctx, async (tx) => {
    await lockKeys(tx, [subjectKey(identity), "email:" + email, "handle:" + input.handle]);
    if ((await findIdentity(tx, identity)).length) throw new DomainError("conflict", "identity_in_use");
    if (!identity.email) {
      const [existing] = await tx.db
        .select({ id: accounts.personId })
        .from(accounts)
        .where(eq(accounts.email, email));
      if (existing) await queueMail(tx, { template: "existing_account", personId: existing.id, locale });
      else
        await issueToken(
          tx,
          {
            email,
            personId: null,
            purpose: "verify_email",
            pendingRegistration: {
              displayName: input.displayName,
              handle: input.handle,
              passwordHash: null,
              locale: preference,
              acceptance,
              identity: { provider: identity.provider, subject: identity.subject, browserHash },
            },
          },
          locale,
        );
      return null;
    }
    const person = await createAccount(tx, { ...input, email }, null, preference, true, acceptance);
    await tx.db
      .insert(accountIdentities)
      .values({ personId: person.id, provider: identity.provider, subject: identity.subject });
    return createSession(tx, person.id, ttl);
  });
}
