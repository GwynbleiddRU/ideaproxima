import { recordHealth } from "./modules/moderation/control";
import "./load-env";
import { uniformWeights } from "@ideaproxima/domain";
import { loadConfig } from "./config";
import { openDatabase } from "./db/client";
import { startWorker } from "./modules/jobs/runner";
import { jobRegistry } from "./modules/jobs/registry";
import { assess, assessmentPayload } from "./modules/moderation/assess";
import { Qwen3Guard } from "./modules/moderation/classifiers/qwen3guard";
import { rules } from "./modules/moderation/classifiers/rules";
import { workerMail } from "./modules/mail/sender";
import { configuredJournal } from "./modules/identity/erasure-journal";
import { configuredCachePurger } from "./modules/moderation/http-cache-purger";
import { createErrorReporter } from "./observability/errors";
import { startMetricsServer } from "./observability/internal-server";
import { createLifecycle } from "./observability/lifecycle";
import { createLogger } from "./observability/logger";

const config = loadConfig();
const logger = createLogger(config.log);
if (config.jobs.mode === "worker") {
  const transport = config.log.sentryDsn
    ? (await import("./observability/sentry")).createSentryTransport(config.log.sentryDsn)
    : undefined;
  const lifecycle = createLifecycle(
    { ...config.http, shutdownDelayMs: 0 },
    logger,
    createErrorReporter(logger, transport),
  );
  try {
    const database = await openDatabase(config.db.url, {
      ...config.db,
      statementTimeoutMs: config.jobs.statementTimeoutMs,
    });
    if (config.moderation.mode !== "off") {
      // Read posting context after remote inference, immediately before committing an active route.
      const models = [new Qwen3Guard("screen"), new Qwen3Guard("judge"), rules];
      if (config.moderation.mode === "enforce" && config.jobs.queues.some((q) => q.name === "moderation")) {
        let probing = false;
        const probe = async () => {
          if (probing) return;
          probing = true;
          try {
            const results = await Promise.all(
              models
                .filter((m) => !config.moderation.shadowClassifiers.includes(m.role ?? "screen"))
                .map((m) => m.healthy()),
            );
            await recordHealth(database.db, results.length > 0 && results.every(Boolean));
          } catch {
            logger.warn("Moderation health probe failed");
          } finally {
            probing = false;
          }
        };
        await probe();
        setInterval(() => void probe(), 10000).unref();
      }
      jobRegistry.register("moderation.assess", assessmentPayload, (ctx, payload, job) =>
        assess(ctx, payload, job, models, config.moderation),
      );
    }
    const worker = await startWorker(
      {
        db: database.db,
        actor: null,
        weights: uniformWeights,
        mail: workerMail(config),
        erasureJournal: configuredJournal(),
        cachePurger: configuredCachePurger(),
        requireVerifiedEmail: config.rateLimits.requireVerifiedEmail,
      },
      config.jobs,
      logger,
    );
    const servers = config.http.internalPort
      ? [startMetricsServer(config.http.internalPort, database.db)]
      : [];
    lifecycle.watch(servers, database, worker);
    logger.info({ jobs: config.jobs }, "job worker started");
  } catch (error) {
    lifecycle.exitFatally(error, "startup");
  }
} else {
  logger.info({ mode: config.jobs.mode }, "Dedicated worker requires JOBS_MODE=worker");
}
