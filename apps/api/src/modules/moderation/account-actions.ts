import { eq, sql } from "drizzle-orm";
import type { DecisionRequest } from "@ideaproxima/contracts";
import { authorize, DomainError, notFound } from "@ideaproxima/domain";
import { accounts, people } from "../../db/schema";
import { revokeAllSessions } from "../identity/sessions";
import { indexSubject } from "../search/indexing";
import type { Ctx } from "../shared/context";
import { setVisibility } from "./visibility";
import { enqueue } from "../jobs/queue";

export type AccountAction = Extract<DecisionRequest, { outcome: "account_action" }>["action"];
export async function accountSubject(tx: Ctx, id: string, restrict: boolean) {
  const [person] = await tx.db.select().from(people).where(eq(people.id, id)).for("update");
  if (!person) throw notFound("person_not_found");
  authorize(tx.actor, restrict ? "person.restrict" : "person.moderate", {
    isCreator: tx.actor?.id === id,
    targetRole: person.role,
  });
  return person;
}

export async function applyAccountAction(
  tx: Ctx,
  person: typeof people.$inferSelect,
  action: AccountAction,
  decisionId: string,
) {
  const id = person.id;
  if (action.kind === "restrict" || action.kind === "unrestrict") {
    const [account] = await tx.db
      .select({ until: accounts.restrictedUntil })
      .from(accounts)
      .where(eq(accounts.personId, id))
      .for("update");
    if (!account) throw notFound("person_not_found");
    const until = action.kind === "restrict" ? new Date(action.until) : null;
    if (until && until <= new Date()) throw new DomainError("validation_failed", "restriction_date");
    if (!until && (!account.until || account.until <= new Date()))
      throw new DomainError("conflict", "account_not_restricted");
    await tx.db.update(accounts).set({ restrictedUntil: until }).where(eq(accounts.personId, id));
    return;
  }
  const active = action.kind === "reactivate";
  if (!person.deactivatedAt === active)
    throw new DomainError("conflict", active ? "account_already_active" : "account_already_deactivated");
  await tx.db
    .update(people)
    .set({ deactivatedAt: active ? null : sql`now()` })
    .where(eq(people.id, id));
  if (action.kind === "deactivate") {
    await revokeAllSessions(tx.db, id);
    for (const field of action.keepProfile ? ["displayName"] : ["displayName", "affiliation", "bio"])
      await setVisibility(tx, { kind: "person", id, field }, "redacted", decisionId, { ifChanged: true });
  }
  await indexSubject(tx, { kind: "person", id });
  // Sitemap eligibility changes even if the profile fields were already redacted.
  await enqueue(tx, {
    kind: "cache.purge",
    payload: { kind: "person", id, ideaIds: [], author: id, field: "active" },
  });
}
