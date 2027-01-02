import { Hono } from "hono";
import { apiCache, pageCache } from "./http/cache";
import { clientAddress } from "./http/client-address";
import { securityMetadata } from "./modules/identity/security";
import { bodyLimit } from "hono/body-limit";
import { getCookie } from "hono/cookie";
import { cors } from "hono/cors";
import { secureHeaders } from "hono/secure-headers";
import type { Logger } from "pino";
import { uniformWeights, type WeightPolicy } from "@ideaproxima/domain";
import type { AppConfig } from "./config";
import type { Database } from "./db/client";
import { SESSION_COOKIE, type AppEnv } from "./http/env";
import { errorResponse, handleError } from "./http/errors";
import { rateLimitMiddleware } from "./http/rate-limit";
import { setRequestLocale } from "./http/locale";
import { addProbes } from "./http/probes";
import { catalogRoutes, openApiDocument } from "./http/routes/catalog";
import { deprecationHeaders } from "./http/deprecation";
import { telemetryRoutes } from "./http/routes/telemetry";
import { identityRoutes } from "./http/routes/identity";
import { federationRoutes } from "./http/routes/federation";
import { federationClients, type FederationClients } from "./modules/identity/federation";
import { ideaRoutes } from "./http/routes/ideas";
import { resourceRoutes } from "./http/routes/resources";
import { webApp } from "./http/web";
import { resolveSession } from "./modules/identity/service";
import { hashToken } from "./modules/identity/crypto";
import type { SessionCache } from "./modules/identity/session-cache";
import { proofOfWork } from "./modules/identity/challenge";
import { createLogger } from "./observability/logger";
import { identifyRequest, observeRequest } from "./observability/request";
import { METRICS_PATH } from "./observability/metrics";
import { createErrorReporter, type ErrorReporter } from "./observability/errors";

const deprecations = deprecationHeaders(openApiDocument);

export interface AppDeps {
  sessionCache?: SessionCache;
  federation?: FederationClients;
  db: Database;
  config: AppConfig;
  logger?: Logger;
  errorReporter?: ErrorReporter;
  isDraining?: () => boolean;
  /** Evaluator weighting for derived metrics. Defaults to the uniform baseline. */
  weights?: WeightPolicy;
  /** Directory of the built web app to serve at `/` (see http/web.ts). Null or absent: API only. */
  webRoot?: string | null;
}

/**
 * Builds the HTTP application. Returns a standard fetch handler (`app.fetch`), so the same API can run as a
 * standalone Node server (src/main.ts), inside a frontend framework's route handler, or in tests via
 * `app.request()` without opening a port.
 *
 * Middleware order matters: request identity → observability → security headers → probes and static files
 * → API network limit → CORS → body size limit → network-limited anonymous documents
 * → session and locale resolution → auth and write limits → API routes.
 * Versioning: only changes compatible with the frozen clients stay in v1.
 */
export function createApp(deps: AppDeps) {
  const { config } = deps;
  const { http } = config;
  const weights = deps.weights ?? uniformWeights;
  const logger = deps.logger ?? createLogger(config.log);
  const errorReporter = deps.errorReporter ?? createErrorReporter(logger);
  const app = new Hono<AppEnv>();
  const limiter = config.rateLimits.enabled
    ? rateLimitMiddleware(config.rateLimits, deps.db, logger)
    : undefined;
  const challengeProvider =
    config.registrationChallenge.mode === "pow"
      ? proofOfWork(
          deps.db,
          config.registrationChallenge.secret,
          limiter?.registrationDebt ?? (async () => 0),
        )
      : undefined;

  app.use("*", ...identifyRequest);
  app.use("*", observeRequest(logger, config.log.requests, errorReporter));
  app.use("*", secureHeaders());
  addProbes(app, deps.db, deps.isDraining ?? (() => false), config.rollbackMigration);
  // Keep the public endpoint absent even for browsers that would otherwise receive the SPA shell.
  app.use(METRICS_PATH, async (c) => c.notFound());
  const web = deps.webRoot
    ? webApp(deps.webRoot, new URL(config.mail.baseUrl).origin, {
        db: deps.db,
        actor: null,
        weights,
        moderation: config.moderation,
      })
    : undefined;
  if (web) app.use("*", web.assets);
  if (deprecations) app.use("/v1/*", deprecations);
  app.use("/v1/*", apiCache);
  const corsPolicy = http.corsOrigins.length
    ? cors({
        origin: http.corsOrigins,
        credentials: true,
        allowHeaders: ["Content-Type", "Authorization", "X-Request-Id"],
        exposeHeaders: [
          "X-Request-Id",
          "Retry-After",
          "RateLimit-Policy",
          "RateLimit",
          "Deprecation",
          "Sunset",
        ],
      })
    : undefined;

  app.use("/v1/*", async (c, next) => {
    c.set("config", config);
    c.set("challengeProvider", challengeProvider);
    if (!limiter) return next();
    try {
      await limiter.networkLimit(c, next);
    } catch (error) {
      // Apply the same origin policy to early denials. Ignore the preflight 204 so the 429 survives.
      if (corsPolicy) await corsPolicy(c, async () => {});
      throw error;
    }
  });
  if (corsPolicy) app.use("*", corsPolicy);
  app.use(
    "*",
    bodyLimit({
      maxSize: http.maxBodyBytes,
      onError: (c) =>
        errorResponse(c, 413, "payload_too_large", "request_body_too_large", { maximum: http.maxBodyBytes }),
    }),
  );

  if (web) {
    for (const layer of [pageCache, limiter?.networkLimit, web.pages]) {
      if (layer)
        app.use("*", (c, next) => {
          if (c.get("webRoute") !== "web") return next();
          c.set("config", config);
          return layer(c, next);
        });
    }
  }

  // Resolve the actor once per API request: Bearer token (API clients) or HttpOnly cookie (browsers).
  app.use("/v1/*", async (c, next) => {
    const telemetry = c.req.method === "POST" && c.req.path === "/v1/telemetry";
    const header = telemetry ? undefined : c.req.header("authorization");
    const token = telemetry
      ? undefined
      : header?.toLowerCase().startsWith("bearer ")
        ? header.slice(7).trim()
        : getCookie(c, SESSION_COOKIE);
    let session = null;
    if (token && /^[A-Za-z0-9_-]{43}$/.test(token)) {
      const load = () =>
        resolveSession(
          deps.db,
          token,
          config.rateLimits.requireVerifiedEmail,
          config.mfa.required,
          c.req.method === "POST" && c.req.path === "/v1/auth/mfa",
        );
      const ordinaryRead = c.req.method === "GET" && !/^\/v1\/(auth|me|moderation)(\/|$)/.test(c.req.path);
      session =
        ordinaryRead && deps.sessionCache
          ? await deps.sessionCache.read(hashToken(token), load)
          : await load();
    }
    c.set("ctx", {
      db: deps.db,
      actor: session?.actor ?? null,
      weights,
      metricsRefreshMode: config.jobs.metricsRefreshMode,
      moderation: config.moderation,
      requireVerifiedEmail: config.rateLimits.requireVerifiedEmail,
      passwordBreachCheck: config.passwordBreachCheck,
      securityMetadata: () =>
        securityMetadata(c.req.header("user-agent"), clientAddress(c), config.rateLimits.keySecret),
    });
    c.set("sessionId", session?.sessionId ?? null);
    c.set("sessionHash", session?.tokenHash ?? null);
    setRequestLocale(c, session?.locale);
    await next();
  });

  if (limiter) app.use("/v1/*", limiter.endpointLimits);

  app.onError(handleError);
  app.notFound((c) => errorResponse(c, 404, "not_found", "unknown_endpoint"));

  // Without a web app (API-only deployments), send people who open the server in a browser to the API index.
  // With one, the web middleware answers `/` first.
  app.get("/", (c) => c.redirect("/v1"));
  app.route("/v1", catalogRoutes);
  app.route("/v1", telemetryRoutes(logger));
  app.route("/v1", identityRoutes);
  app.route("/v1", federationRoutes(deps.federation ?? federationClients(config)));
  app.route("/v1", ideaRoutes);
  app.route("/v1", resourceRoutes);
  return Object.assign(app, { closeRateLimits: async () => limiter?.close() });
}

export type App = ReturnType<typeof createApp>;
