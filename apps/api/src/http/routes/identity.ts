import { Hono, type Context } from "hono";
import { deleteCookie, getCookie } from "hono/cookie";
import { federationCookieName, setSessionCookie } from "../auth-cookies";
import {
  ChangePasswordRequest,
  DeleteAccountRequest,
  FactorCode,
  ResendVerificationRequest,
  ResetRequest,
  ResetConfirmRequest,
  AccountTokenRequest,
  AcceptTermsRequest,
  RevokeOtherSessionsRequest,
  AccountListQuery,
  EmailChangeRequest,
  DeclareExpertiseRequest,
  LoginRequest,
  PageQuery,
  PersonModerationRequest,
  RegisterRequest,
  SetRoleRequest,
  UpdateProfileRequest,
} from "@ideaproxima/contracts";
import * as history from "../../modules/history/service";
import * as identity from "../../modules/identity/service";
import { requestErasure } from "../../modules/identity/erasure";
import { requestExport, downloadExport } from "../../modules/identity/exports";
import { setupFactor, confirmFactor, removeFactor, verifyFactor } from "../../modules/identity/factors";
import { SESSION_COOKIE, type AppEnv } from "../env";
import { jsonBody, queryOf, uuidParam } from "../input";
import { endSessions, listSessions } from "../../modules/identity/sessions";
import { listSecurityEvents } from "../../modules/identity/security";
import { acceptTerms } from "../../modules/identity/registration";
import { DomainError } from "@ideaproxima/domain";
import { clientAddress } from "../client-address";
import { requestLocale } from "../locale";
import { setTimeout as delay } from "node:timers/promises";
import {
  consumeToken,
  registerAfterVerification,
  requestReset,
  resendVerification,
  requestEmailChange,
} from "../../modules/identity/tokens";

const limitRecovery = (c: Context<AppEnv>) => async (subject: string) => {
  await c.get("recoveryBudget")?.(subject);
};

// Keep mailbox lookup and queue insertion below the same response-time floor for either result.
async function acceptPrivately(work: () => Promise<void>) {
  await Promise.all([work(), delay(120)]);
}

export const identityRoutes = new Hono<AppEnv>()
  .get("/auth/registration-policy", (c) => {
    c.header("Cache-Control", "no-store");
    return c.json(c.get("config").registrationPolicy);
  })
  .get("/auth/challenge", async (c) => {
    c.header("Cache-Control", "no-store");
    return c.json((await c.get("challengeProvider")?.issue(clientAddress(c))) ?? null);
  })
  .post("/auth/register", async (c) => {
    const input = await jsonBody(c, RegisterRequest);
    await c
      .get("challengeProvider")
      ?.verify(clientAddress(c), input.challenge, c.get("priorRegistrations") ?? 0);
    if (c.get("config").registrationMode === "verified-first") {
      await registerAfterVerification(
        c.get("ctx"),
        input,
        requestLocale(c),
        c.get("config").registrationPolicy,
      );
      return c.json({ ok: true }, 202);
    }
    const auth = await identity.register(
      c.get("ctx"),
      input,
      c.get("config").http.sessionTtlDays,
      c.get("config").registrationPolicy,
      requestLocale(c),
    );
    setSessionCookie(c, auth);
    return c.json(auth, 201);
  })
  .post("/auth/verify-email", async (c) => {
    const { token } = await jsonBody(c, AccountTokenRequest);
    await consumeToken(
      c.get("ctx"),
      token,
      "verify_email",
      requestLocale(c),
      limitRecovery(c),
      undefined,
      getCookie(c, federationCookieName(c, "mail")),
    );
    return c.json({ ok: true });
  })
  .post("/auth/verify-email/resend", async (c) => {
    await jsonBody(c, ResendVerificationRequest);
    await acceptPrivately(() => resendVerification(c.get("ctx"), requestLocale(c), limitRecovery(c)));
    return c.json({ ok: true }, 202);
  })
  .post("/auth/password-reset/request", async (c) => {
    const { email } = await jsonBody(c, ResetRequest);
    await limitRecovery(c)(email);
    await acceptPrivately(() => requestReset(c.get("ctx"), email, requestLocale(c)));
    return c.json({ ok: true }, 202);
  })
  .post("/auth/password-reset/confirm", async (c) => {
    const { token, newPassword } = await jsonBody(c, ResetConfirmRequest);
    await consumeToken(
      c.get("ctx"),
      token,
      "reset_password",
      requestLocale(c),
      limitRecovery(c),
      newPassword,
    );
    return c.json({ ok: true });
  })
  .post("/me/email", async (c) => {
    const { newEmail, currentPassword } = await jsonBody(c, EmailChangeRequest);
    await limitRecovery(c)(newEmail);
    await acceptPrivately(() =>
      requestEmailChange(c.get("ctx"), newEmail, currentPassword, requestLocale(c)),
    );
    return c.json({ ok: true }, 202);
  })
  .post("/auth/email-change/confirm", async (c) => {
    const { token } = await jsonBody(c, AccountTokenRequest);
    await consumeToken(c.get("ctx"), token, "change_email", requestLocale(c), limitRecovery(c));
    return c.json({ ok: true });
  })
  .post("/auth/login", async (c) => {
    const auth = await identity.login(
      c.get("ctx"),
      await jsonBody(c, LoginRequest),
      c.get("config").http.sessionTtlDays,
      c.get("loginFailureBudget"),
    );
    setSessionCookie(c, auth);
    return c.json(auth);
  })
  .post("/auth/logout", async (c) => {
    const sessionId = c.get("sessionId");
    if (sessionId) await endSessions(c.get("ctx"), { one: sessionId, logout: true });
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ ok: true });
  })
  .get("/me", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const config = c.get("config");
    return c.json(
      await identity.getMe(
        c.get("ctx"),
        config.registrationPolicy.termsVersion,
        config.rateLimits.requireVerifiedEmail,
      ),
    );
  })
  .post("/me/mfa/totp/setup", async (c) => {
    await jsonBody(c, RevokeOtherSessionsRequest);
    c.header("Cache-Control", "no-store");
    return c.json(await setupFactor(c.get("ctx"), c.get("sessionId"), c.get("config").mfa.key));
  })
  .post("/me/mfa/totp/confirm", async (c) => {
    const { code } = await jsonBody(c, FactorCode);
    c.header("Cache-Control", "no-store");
    return c.json(await confirmFactor(c.get("ctx"), c.get("sessionId"), code, c.get("config").mfa.key));
  })
  .delete("/me/mfa/totp", async (c) => {
    const { code } = await jsonBody(c, FactorCode);
    await removeFactor(c.get("ctx"), c.get("sessionId"), code, c.get("config").mfa.key);
    return c.json({ ok: true });
  })
  .post("/auth/mfa", async (c) => {
    const { code } = await jsonBody(c, FactorCode);
    const config = c.get("config");
    const auth = await verifyFactor(
      c.get("ctx"),
      c.get("sessionId"),
      c.get("sessionHash"),
      code,
      config.http.sessionTtlDays,
      config.mfa.key,
    );
    c.header("Cache-Control", "no-store");
    setSessionCookie(c, auth);
    return c.json(auth);
  })
  .post("/me/export", async (c) => {
    await jsonBody(c, RevokeOtherSessionsRequest);
    await requestExport(c.get("ctx"));
    return c.json({ ok: true }, 202);
  })
  .get("/me/exports/:id", async (c) => {
    const bytes = await downloadExport(
      c.get("ctx"),
      uuidParam(c, "id"),
      c.req.header("X-Export-Token") ?? "",
    );
    return c.body(new Uint8Array(bytes), 200, {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="ideaproxima-account.zip"',
      "Cache-Control": "private, no-store",
    });
  })
  .post("/me/delete", async (c) => {
    const input = await jsonBody(c, DeleteAccountRequest);
    const result = await requestErasure(c.get("ctx"), input.currentPassword, c.get("sessionId"));
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json(result, 202);
  })
  .get("/me/sessions", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const q = queryOf(c, AccountListQuery);
    return c.json(await listSessions(c.get("ctx"), c.get("sessionId"), q.limit, q.before));
  })
  .delete("/me/sessions/:session", async (c) => {
    const id = uuidParam(c, "session");
    await endSessions(c.get("ctx"), { one: id });
    if (id === c.get("sessionId")) deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.json({ ok: true });
  })
  .post("/me/sessions/revoke-others", async (c) => {
    await jsonBody(c, RevokeOtherSessionsRequest);
    const current = c.get("sessionId");
    if (!current) throw new DomainError("unauthenticated", "sign_in_required");
    await endSessions(c.get("ctx"), { except: current });
    return c.json({ ok: true });
  })
  .get("/me/security-events", async (c) => {
    c.header("Cache-Control", "private, no-store");
    const q = queryOf(c, AccountListQuery);
    return c.json(await listSecurityEvents(c.get("ctx"), q.limit, q.before));
  })
  .post("/me/terms", async (c) => {
    const input = await jsonBody(c, AcceptTermsRequest);
    await acceptTerms(c.get("ctx"), input.termsVersion, c.get("config").registrationPolicy.termsVersion);
    return c.json({ ok: true });
  })
  .patch("/me", async (c) =>
    c.json(await identity.updateProfile(c.get("ctx"), await jsonBody(c, UpdateProfileRequest))),
  )
  .post("/me/expertise", async (c) =>
    c.json(await identity.declareExpertise(c.get("ctx"), await jsonBody(c, DeclareExpertiseRequest)), 201),
  )
  .delete("/me/expertise/:topic", async (c) =>
    c.json(await identity.revokeExpertise(c.get("ctx"), c.req.param("topic"))),
  )
  .post("/me/password", async (c) => {
    await identity.changePassword(c.get("ctx"), c.get("sessionId"), await jsonBody(c, ChangePasswordRequest));
    return c.json({ ok: true });
  })
  .get("/people/:handle", async (c) => c.json(await identity.getProfile(c.get("ctx"), c.req.param("handle"))))
  .get("/people/:handle/involvements", async (c) =>
    c.json(
      await identity.listProfileInvolvements(c.get("ctx"), c.req.param("handle"), queryOf(c, PageQuery)),
    ),
  )
  .get("/people/:handle/activity", async (c) => {
    const q = queryOf(c, PageQuery);
    return c.json(await history.personActivity(c.get("ctx"), c.req.param("handle"), q.limit, q.cursor));
  })
  .post("/people/:handle/deactivate", async (c) =>
    c.json(
      await identity.setPersonActive(
        c.get("ctx"),
        c.req.param("handle"),
        false,
        await jsonBody(c, PersonModerationRequest),
      ),
    ),
  )
  .post("/people/:handle/reactivate", async (c) =>
    c.json(
      await identity.setPersonActive(
        c.get("ctx"),
        c.req.param("handle"),
        true,
        await jsonBody(c, PersonModerationRequest),
      ),
    ),
  )
  .put("/people/:handle/role", async (c) =>
    c.json(
      await identity.assignRole(
        c.get("ctx"),
        c.req.param("handle"),
        (await jsonBody(c, SetRoleRequest)).role,
      ),
    ),
  );
