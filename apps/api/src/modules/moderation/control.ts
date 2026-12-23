import { eq, sql } from "drizzle-orm";
import { Gauge } from "prom-client";
import { queryRows, type Database } from "../../db/client";
import { moderationControl as control } from "../../db/schema";
import { registry } from "../../observability/metrics";
import type { AppConfig } from "../../config";
import type { Ctx } from "../shared/context";
import { inTransaction } from "../shared/context";

export type Settings = AppConfig["moderation"];
export function assessmentMode(settings: Settings, language: string) {
  const cap = settings.languages[language] ?? settings.languages["*"] ?? "shadow";
  if (settings.mode === "off" || cap === "off") return "off";
  if (settings.mode === "shadow" || cap === "shadow") return "shadow";
  return settings.mode === "enforce" && cap === "enforce" && language !== "und" ? "enforce" : "flag";
}

/** A grant can act only when the routing configuration includes both independent signals. */
export function activeGrants(settings: Settings) {
  if (
    settings.cutoffs.hide === null ||
    settings.routing === "screen_only" ||
    settings.shadowClassifiers.includes("judge")
  )
    return [];
  return settings.grants.filter(
    (g) => !settings.shadowClassifiers.includes(g.reason === "spam_scam" ? "rules" : "screen"),
  );
}

const breaker = new Gauge({
  name: "moderation_breaker_tripped",
  help: "Enforcement suspended until operator reset.",
  labelNames: ["cause"],
  registers: [registry],
});
const criticalAge = new Gauge({
  name: "moderation_oldest_critical_seconds",
  help: "Age of the oldest undecided critical case.",
  registers: [registry],
});
const overturnRatio = new Gauge({
  name: "moderation_overturn_ratio",
  help: "Overturn fraction when a full window of 50 reviewed confirmations is available.",
  registers: [registry],
});

const recentReviewCounts = sql`
  with recent as (
    select (d.outcome in ('restore','unredact') or exists(
      select 1 from moderation_decisions a where a.appeal_of in (d.id,c.confirmation_of) and a.outcome in ('restore','unredact'))) as overturned
    from moderation_cases c join moderation_decisions d on d.id=c.decision_id
    where c.confirmation_of is not null and c.decided_at is not null and (d.outcome <> 'no_action' or d.appeal_of is not null)
      and c.decided_at > (select coalesce(s.reset_at,'-infinity'::timestamptz) from moderation_control s where s.name='screening')
    order by c.decided_at desc, c.id desc limit 50)
  select count(*)::int as reviewed, count(*) filter(where recent.overturned)::int as overturned from recent`;

export async function collectModerationMetrics(db: Database) {
  const [row] = await db.select().from(control).where(eq(control.name, "screening"));
  const [metrics] = await queryRows<{ reviewed: number; overturned: number; age: number }>(
    db,
    sql`select r.*, coalesce((select extract(epoch from now() - min(c.opened_at))
      from moderation_cases c where c.severity = 'critical' and c.state <> 'decided'), 0)::float8 as age
      from (${recentReviewCounts}) r`,
  );
  for (const cause of ["volume", "overturns"]) breaker.set({ cause }, Number(row?.cause === cause));
  criticalAge.set(Math.max(0, metrics!.age));
  overturnRatio.set(metrics!.reviewed === 50 ? metrics!.overturned / 50 : Number.NaN);
}

/** A fresh worker heartbeat is required to admit holds. An interrupted heartbeat starts a new epoch. */
export async function recordHealth(db: Database, healthy: boolean) {
  const until = healthy ? sql`clock_timestamp() + interval '30 seconds'` : null;
  await db
    .insert(control)
    .values({ name: "screening", healthySince: healthy ? sql`clock_timestamp()` : null, healthyUntil: until })
    .onConflictDoUpdate({
      target: control.name,
      set: {
        healthySince: healthy
          ? sql`case when moderation_control.healthy_until > clock_timestamp() then moderation_control.healthy_since else clock_timestamp() end`
          : null,
        healthyUntil: until,
      },
    });
}

export async function lockControl(tx: Ctx) {
  await tx.db.insert(control).values({ name: "screening" }).onConflictDoNothing();
  const [row] = await tx.db.select().from(control).where(eq(control.name, "screening")).for("update");
  return row!;
}

// All hide candidates serialize on the same row. The next candidate over budget stays visible.
export async function breakerAllows(tx: Ctx, maxHides: number, candidate: boolean) {
  const row = await lockControl(tx);
  if (row.trippedAt) return false;
  const [counts] = await queryRows<{ volume: number; reviewed: number; overturned: number }>(
    tx.db,
    sql`
    select (select count(*) from (select d.id from moderation_decisions d where d.automated
      and d.created_at > clock_timestamp() - interval '1 hour' limit ${maxHides}) v)::int as volume,
      r.* from (${recentReviewCounts}) r`,
  );
  const cause =
    candidate && counts!.volume >= maxHides
      ? "volume"
      : counts!.reviewed === 50 && counts!.overturned > 5
        ? "overturns"
        : null;
  if (!cause) return true;
  await tx.db
    .update(control)
    .set({ trippedAt: sql`clock_timestamp()`, cause, healthySince: null, healthyUntil: null })
    .where(eq(control.name, "screening"));
  return false;
}

export function resetBreaker(ctx: Ctx, expectedTrip: string) {
  return inTransaction(ctx, async (tx) => {
    const row = await lockControl(tx);
    if (row.trippedAt?.toISOString() !== expectedTrip) return false;
    await tx.db
      .update(control)
      .set({
        trippedAt: null,
        cause: null,
        resetAt: sql`clock_timestamp()`,
        healthySince: null,
        healthyUntil: null,
      })
      .where(eq(control.name, "screening"));
    return true;
  });
}
