import { decayAttention } from "../metrics/service";
import { purgePayload, purgeVisibility } from "../moderation/cache-purge";
import { refreshLensStatistics } from "../metrics/rankings";
import { reconcileSearch } from "../search/indexing";
import { cleanupPage, cleanupPayload } from "../moderation/cleanup";
import { expireHold } from "../moderation/holds";
import { Counter } from "prom-client";
import { registry } from "../../observability/metrics";
import { z } from "zod";
import { mailPayload, deliverMail } from "../mail/jobs";
import { purgeAccountTokens } from "../identity/tokens";
import { purgeSessions } from "../identity/purge";
import { eraseAccount } from "../identity/erasure";
import { buildExport } from "../identity/exports";
import { purgeSecurityEvents } from "../identity/security";
import { recomputeTrust } from "../identity/trust";
import { purgeUsedChallenges } from "../identity/challenge";
import { purgeRateLimits } from "../rate-limits/postgres";
import { reconcileMetrics, refreshMetricsJob } from "../metrics/jobs";
import { purgeJobs } from "./operator";
import type { Ctx } from "../shared/context";
import type { Claim } from "./queue";

type Handler = (ctx: Ctx, job: Claim) => Promise<void>;

export class JobRegistry {
  private readonly handlers = new Map<string, Handler>();

  register<T>(
    kind: string,
    schema: z.ZodType<T>,
    handler: (ctx: Ctx, payload: T, job: Claim) => Promise<void>,
  ) {
    if (this.handlers.has(kind)) throw new Error(`Duplicate job kind: ${kind}`);
    this.handlers.set(kind, (ctx, job) => handler(ctx, schema.parse(job.payload), job));
  }

  run(ctx: Ctx, job: Claim) {
    const handler = this.handlers.get(job.kind);
    if (!handler) throw new Error(`Unknown job kind: ${job.kind}`);
    return handler(ctx, job);
  }
}

export const jobRegistry = new JobRegistry();
const emptyPayload = z.strictObject({});
jobRegistry.register("cache.purge", purgePayload, purgeVisibility);
jobRegistry.register("mail.send", mailPayload, deliverMail);
jobRegistry.register("account.export", z.strictObject({ id: z.uuid() }), (ctx, { id }) =>
  buildExport(ctx, id),
);
jobRegistry.register("account.erase", z.strictObject({ personId: z.uuid() }), (ctx, { personId }) =>
  eraseAccount(ctx, personId, "scheduled"),
);
jobRegistry.register("moderation.cleanup", cleanupPayload, cleanupPage);
jobRegistry.register("moderation.release", z.strictObject({ jobId: z.uuid() }), (ctx, { jobId }) =>
  expireHold(ctx, jobId),
);
jobRegistry.register("account_tokens.purge", emptyPayload, purgeAccountTokens);
jobRegistry.register("sessions.purge", emptyPayload, purgeSessions);
jobRegistry.register("security_events.purge", emptyPayload, purgeSecurityEvents);
jobRegistry.register("trust.recompute", emptyPayload, recomputeTrust);
jobRegistry.register("rate_limits.purge", emptyPayload, async (ctx) => {
  await purgeRateLimits(ctx.db);
  await purgeUsedChallenges(ctx.db);
});
jobRegistry.register("jobs.purge", emptyPayload, async (ctx) => {
  await purgeJobs(ctx);
});
const searchDrift = new Counter({
  name: "search_reconcile_drift_total",
  help: "Sampled search documents repaired by reconciliation.",
  registers: [registry],
});
jobRegistry.register("search.reconcile", emptyPayload, async (ctx) => {
  searchDrift.inc(await reconcileSearch(ctx));
});
jobRegistry.register("metrics.reconcile", emptyPayload, reconcileMetrics);
jobRegistry.register("metrics.refresh", z.strictObject({ ideaId: z.uuid() }), refreshMetricsJob);

jobRegistry.register("metrics.lens_statistics", emptyPayload, refreshLensStatistics);
jobRegistry.register("metrics.decay_attention", emptyPayload, decayAttention);
