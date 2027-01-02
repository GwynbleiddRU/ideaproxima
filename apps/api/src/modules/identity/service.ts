import type { PageQuery } from "@ideaproxima/contracts";
import { factPage } from "../shared/pagination";
import { visibleSubject } from "../moderation/holds";
import { readCache } from "../shared/read-cache";
import { indexSubject } from "../search/indexing";
import { decideAccount } from "../moderation/service";
import { fieldRedactions } from "../moderation/visibility";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import type {
  AuthResponse,
  LoginResponse,
  ChangePasswordRequest,
  DeclareExpertiseRequest,
  ExpertiseDto,
  LoginRequest,
  MeResponse,
  PersonDto,
  PersonModerationRequest,
  ProfileDto,
  RegisterRequest,
  RegistrationPolicy,
  UpdateProfileRequest,
} from "@ideaproxima/contracts";
import type { PersonRole } from "@ideaproxima/domain";
import { isLocale, type Locale } from "@ideaproxima/i18n";
import { DomainError, authorize, isValidHandle, notFound, trustTier, type Actor } from "@ideaproxima/domain";
import { queryRows, type Database } from "../../db/client";
import {
  accountIdentities,
  accountTotp,
  accounts,
  ideas,
  involvements,
  people,
  personExpertise,
  sessions,
  topics,
} from "../../db/schema";
import { createAccount, registrationAcceptance } from "./registration";
import { cancelDeletionOnSignIn } from "./erasure";
import { recordSecurityEvent } from "./security";
import { revokeAllSessions } from "./sessions";
import { issueToken, invalidateAccountTokens } from "./tokens";
import { lockKeys, lockKey } from "../shared/locks";
import { recordActivity } from "../shared/activity";
import { inTransaction, isModerator, type Ctx } from "../shared/context";
import { requireLocale } from "../shared/locales";
import { ideaRefs, iso } from "../shared/refs";
import { listIdeaItems } from "../ideas/queries";
import { hashPassword, hashToken, newSessionToken, verifyPassword } from "./crypto";

type PersonRow = typeof people.$inferSelect;

async function personDto(ctx: Ctx, p: PersonRow): Promise<PersonDto> {
  const project = await fieldRedactions(ctx, "person", [p.id]);
  const [identity] = !p.deactivatedAt
    ? await ctx.db
        .select({ subject: accountIdentities.subject })
        .from(accountIdentities)
        .where(and(eq(accountIdentities.personId, p.id), eq(accountIdentities.provider, "orcid")))
    : [];
  return {
    id: p.id,
    orcid: identity?.subject ?? null,
    ...project(p.id, {
      handle: p.handle,
      displayName: p.displayName,
      bio: p.bio,
      affiliation: p.affiliation,
    }),
    capacities: p.capacities,
    languages: p.languages,
    role: p.role,
    active: !p.deactivatedAt,
    createdAt: iso(p.createdAt),
  };
}

// ---------------------------------------------------------------- sessions

export async function createSession(tx: Ctx, personId: string, ttlDays: number) {
  await lockKey(tx, "account", personId);
  const [factor] = await tx.db
    .select({ confirmed: accountTotp.confirmedAt })
    .from(accountTotp)
    .where(eq(accountTotp.personId, personId));
  const factorPending = !!factor?.confirmed;
  const deletionCancelled = !factorPending && (await cancelDeletionOnSignIn(tx, personId));
  const token = newSessionToken();
  const expiresAt = new Date(Date.now() + (factorPending ? 300_000 : ttlDays * 86_400_000));
  await tx.db.insert(sessions).values({
    personId,
    tokenHash: hashToken(token),
    factorPending,
    expiresAt,
    lastUsedAt: sql`now()`,
    userAgent: tx.securityMetadata?.().userAgent,
  });
  if (!factorPending) await recordSecurityEvent(tx, personId, "signed_in");
  return { token, expiresAt, factorPending, deletionCancelled };
}

/** Resolves a session token to an Actor. Expired, revoked and deactivated sessions resolve to null. */
export async function resolveSession(
  db: Database,
  token: string,
  requireVerifiedEmail = false,
  requireStaffFactor = false,
  allowPending = false,
): Promise<{
  actor: Actor;
  sessionId: string;
  tokenHash: string;
  expiresAt: Date;
  locale: Locale | null;
} | null> {
  const touchDue = sql<boolean>`coalesce(${sessions.lastUsedAt}, ${sessions.createdAt}) <= now() - interval '10 minutes'`;
  const [row] = await db
    .select({
      sessionId: sessions.id,
      tokenHash: sessions.tokenHash,
      expiresAt: sessions.expiresAt,
      mfaAt: sessions.mfaAt,
      touchDue,
      establishedAt: accounts.establishedAt,
      restrictedUntil: accounts.restrictedUntil,
      id: people.id,
      role: people.role,
      deactivatedAt: people.deactivatedAt,
      createdAt: sql<Date>`coalesce(${accounts.createdAt}, ${people.createdAt})`.mapWith(accounts.createdAt),
      emailVerifiedAt: accounts.emailVerifiedAt,
      locale: accounts.locale,
    })
    .from(sessions)
    .innerJoin(people, eq(people.id, sessions.personId))
    .leftJoin(accounts, eq(accounts.personId, sessions.personId))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        isNull(sessions.revokedAt),
        allowPending ? undefined : eq(sessions.factorPending, false),
        gt(sessions.expiresAt, sql`now()`),
      ),
    )
    .limit(1);
  if (!row || row.deactivatedAt) return null;
  if (row.touchDue)
    await db
      .update(sessions)
      .set({ lastUsedAt: sql`now()` })
      .where(and(eq(sessions.id, row.sessionId), isNull(sessions.revokedAt), touchDue));
  return {
    sessionId: row.sessionId,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    actor: {
      id: row.id,
      role: row.role,
      active: true,
      emailVerified: !!row.emailVerifiedAt,
      staffFactorMissing:
        requireStaffFactor && (!row.mfaAt || row.mfaAt.getTime() <= Date.now() - 12 * 3600_000),
      trust: trustTier(row, new Date(), requireVerifiedEmail),
    },
    locale: savedLocale(row.locale),
  };
}

/**
 * Changes the caller's password after verifying the current one, and signs out every other session (a password
 * change is usually a response to suspected compromise). Not written to the public ledger: it is a security
 * event, not a contribution.
 */
export async function changePassword(
  ctx: Ctx,
  currentSessionId: string | null,
  input: ChangePasswordRequest,
): Promise<void> {
  if (!ctx.actor) throw new DomainError("unauthenticated", "sign_in_required");
  const actorId = ctx.actor.id;
  const [account] = await ctx.db.select().from(accounts).where(eq(accounts.personId, actorId));
  if (!account?.passwordHash || !(await verifyPassword(input.currentPassword, account.passwordHash))) {
    throw new DomainError("forbidden", "incorrect_current_password");
  }
  const passwordHash = await hashPassword(input.newPassword, ctx.passwordBreachCheck);
  const previousHash = account.passwordHash;
  await inTransaction(ctx, async (tx) => {
    await lockKey(tx, "account", actorId);
    const changed = await tx.db
      .update(accounts)
      .set({ passwordHash })
      .where(and(eq(accounts.personId, actorId), eq(accounts.passwordHash, previousHash)))
      .returning({ id: accounts.personId });
    if (!changed.length) throw new DomainError("forbidden", "incorrect_current_password");
    await invalidateAccountTokens(tx, actorId, ["reset_password", "change_email"]);
    await revokeAllSessions(tx.db, actorId, currentSessionId);
    await recordSecurityEvent(tx, actorId, "password_changed");
  });
}

/**
 * Deactivates or reactivates an account (moderation). Deactivated people cannot sign in or act, and all their
 * sessions end; everything they contributed stays in the archive, attributed to them. The reason is published
 * in the moderation log (`GET /v1/activity?action=moderation.`).
 */
export async function setPersonActive(
  ctx: Ctx,
  handle: string,
  active: boolean,
  input: PersonModerationRequest,
): Promise<PersonDto> {
  return inTransaction(ctx, async (tx) => {
    await decideAccount(tx, handle, {
      outcome: "account_action",
      action: active ? { kind: "reactivate" } : { kind: "deactivate", keepProfile: input.keepProfile },
      statement: input.reason,
      reason: input.reasonCode ?? null,
      language: input.language,
    });
    return personDto(tx, await findPersonByHandle(tx.db, handle));
  });
}

/**
 * Changes a person's platform role (admins only). Public in the ledger: who holds moderation power is part of
 * the platform's transparency.
 */
export async function assignRole(ctx: Ctx, handle: string, role: PersonRole): Promise<PersonDto> {
  authorize(ctx.actor, "role.assign");
  const actorId = ctx.actor.id;
  const target = await findPersonByHandle(ctx.db, handle);
  if (target.id === actorId) {
    throw new DomainError("invariant_violated", "self_role_change");
  }
  return applyRole(ctx, handle, role);
}

/**
 * Operator-only role change with no acting person — for appointing the first admin of a fresh deployment via
 * `scripts/set-role.ts`. NEVER expose this over HTTP.
 */
export async function assignRoleAsOperator(
  db: Database,
  handle: string,
  role: PersonRole,
): Promise<PersonDto> {
  return applyRole({ db, actor: null, weights: () => 1 }, handle, role);
}

async function applyRole(ctx: Ctx, handle: string, role: PersonRole): Promise<PersonDto> {
  return inTransaction(ctx, async (tx) => {
    const target = await findPersonByHandle(tx.db, handle);
    if (target.role === role) return personDto(tx, target);
    const [updated] = await tx.db.update(people).set({ role }).where(eq(people.id, target.id)).returning();
    await recordActivity(tx, {
      action: "person.role_changed",
      subject: { kind: "person", id: target.id },
      payload: { from: target.role, to: role },
    });
    return personDto(tx, updated!);
  });
}

const savedLocale = (tag: string | null): Locale | null => (tag && isLocale(tag) ? tag : null);

// ---------------------------------------------------------------- registration & login

export async function register(
  ctx: Ctx,
  input: RegisterRequest,
  ttlDays: number,
  policy: RegistrationPolicy,
  requestLocale?: Locale,
): Promise<AuthResponse> {
  const acceptance = registrationAcceptance(input, policy);
  if (!isValidHandle(input.handle)) throw new DomainError("validation_failed", "invalid_handle");
  const locale = input.locale === undefined ? null : requireLocale(input.locale);
  const passwordHash = await hashPassword(input.password, ctx.passwordBreachCheck);
  return inTransaction(ctx, async (tx) => {
    await lockKeys(tx, ["email:" + input.email, "handle:" + input.handle]);
    const person = await createAccount(tx, input, passwordHash, locale, false, acceptance);
    if (requestLocale)
      await issueToken(
        tx,
        { personId: person.id, email: input.email, purpose: "verify_email" },
        requestLocale,
      );
    const session = await createSession(tx, person.id, ttlDays);
    return {
      person: await personDto(tx, person),
      emailVerified: false,
      token: session.token,
      expiresAt: iso(session.expiresAt),
      preferences: { locale, contentLanguages: null },
    };
  });
}

export type LoginFailureBudget = (email: string, operation: "peek" | "consume" | "reset") => Promise<void>;

export async function login(
  ctx: Ctx,
  input: LoginRequest,
  ttlDays: number,
  failureBudget?: LoginFailureBudget,
): Promise<LoginResponse> {
  await failureBudget?.(input.email, "peek");
  const [row] = await ctx.db
    .select({
      person: people,
      passwordHash: accounts.passwordHash,
      locale: accounts.locale,
      contentLanguages: accounts.contentLanguages,
      verified: accounts.emailVerifiedAt,
    })
    .from(accounts)
    .innerJoin(people, eq(people.id, accounts.personId))
    .where(eq(accounts.email, input.email))
    .limit(1);
  const active = row && !row.person.deactivatedAt;
  const matches = await verifyPassword(input.password, active ? row.passwordHash : undefined);
  if (!active || !matches) {
    await recordSecurityEvent(ctx, row?.person.id ?? null, "sign_in_failed");
    await failureBudget?.(input.email, "consume");
    throw new DomainError("unauthenticated", "wrong_credentials");
  }
  await failureBudget?.(input.email, "reset");
  const session = await inTransaction(ctx, async (tx) => {
    await lockKey(tx, "account", row.person.id);
    const [current] = await tx.db
      .select({ hash: accounts.passwordHash })
      .from(accounts)
      .innerJoin(people, eq(people.id, accounts.personId))
      .where(
        and(
          eq(accounts.personId, row.person.id),
          eq(accounts.email, input.email),
          isNull(people.deactivatedAt),
        ),
      )
      .for("share");
    if (!current || current.hash !== row.passwordHash)
      throw new DomainError("unauthenticated", "wrong_credentials");
    return createSession(tx, row.person.id, ttlDays);
  });
  if (session.factorPending)
    return { mfaRequired: true, token: session.token, expiresAt: iso(session.expiresAt) };
  return {
    ...(session.deletionCancelled ? { deletionCancelled: true } : {}),
    person: await personDto(ctx, row.person),
    emailVerified: !!row.verified,
    token: session.token,
    expiresAt: iso(session.expiresAt),
    preferences: { locale: savedLocale(row.locale), contentLanguages: row.contentLanguages },
  };
}

// ---------------------------------------------------------------- me & profiles

export async function getMe(
  ctx: Ctx,
  termsVersion: string | null,
  requireVerifiedEmail: boolean,
): Promise<MeResponse> {
  if (!ctx.actor) throw new DomainError("unauthenticated", "sign_in_required");
  const [row] = await ctx.db
    .select({
      person: people,
      email: accounts.email,
      hasPassword: sql<boolean>`accounts.password_hash is not null`,
      authenticatorEnabled: sql<boolean>`exists (select 1 from account_totp where account_totp.person_id = accounts.person_id and account_totp.confirmed_at is not null)`,
      termsVersion: accounts.termsVersion,
      locale: accounts.locale,
      contentLanguages: accounts.contentLanguages,
      verified: accounts.emailVerifiedAt,
    })
    .from(people)
    .innerJoin(accounts, eq(accounts.personId, people.id))
    .where(eq(people.id, ctx.actor.id));
  if (!row) throw notFound("person_not_found");
  return {
    person: await personDto(ctx, row.person),
    email: row.email,
    hasPassword: row.hasPassword,
    authenticatorEnabled: row.authenticatorEnabled,
    trustTier: ctx.actor.trust,
    trustNextStep:
      ctx.actor.trust === "new"
        ? requireVerifiedEmail && !row.verified
          ? "verify_email"
          : "wait_72_hours"
        : ctx.actor.trust === "member"
          ? "establish_history"
          : null,
    termsVersion,
    termsAcceptanceRequired: termsVersion !== null && termsVersion !== row.termsVersion,
    emailVerified: !!row.verified,
    preferences: { locale: savedLocale(row.locale), contentLanguages: row.contentLanguages },
  };
}

export async function updateProfile(ctx: Ctx, input: UpdateProfileRequest): Promise<PersonDto> {
  authorize(ctx.actor, "account.manage");
  const actorId = ctx.actor.id;
  const locale = typeof input.locale === "string" ? requireLocale(input.locale) : input.locale;
  const changes: Partial<typeof people.$inferInsert> = {};
  if (input.displayName !== undefined) changes.displayName = input.displayName;
  if (input.languages !== undefined) changes.languages = input.languages;
  if (input.bio !== undefined) changes.bio = input.bio;
  if (input.affiliation !== undefined) changes.affiliation = input.affiliation;
  if (input.capacities !== undefined) changes.capacities = [...new Set(input.capacities)];
  const fields = Object.keys(changes);
  if (fields.length) authorize(ctx.actor, "profile.publish");
  return inTransaction(ctx, async (tx) => {
    const [person] = fields.length
      ? await tx.db.update(people).set(changes).where(eq(people.id, actorId)).returning()
      : await tx.db.select().from(people).where(eq(people.id, actorId));
    if (changes.displayName !== undefined) await indexSubject(tx, { kind: "person", id: actorId });
    if (fields.length) {
      await recordActivity(tx, {
        action: "person.profile_updated",
        subject: { kind: "person", id: actorId },
        payload: { fields },
      });
    }
    if (locale !== undefined || input.contentLanguages !== undefined) {
      await tx.db
        .update(accounts)
        .set({ locale, contentLanguages: input.contentLanguages })
        .where(eq(accounts.personId, actorId));
    }
    return personDto(tx, person!);
  });
}

async function findPersonByHandle(db: Database, handle: string): Promise<PersonRow> {
  const [person] = await db.select().from(people).where(eq(people.handle, handle.toLowerCase()));
  if (!person) throw notFound("person_not_found");
  return person;
}

const profileCounts = readCache<ProfileDto["contributions"]>(1024);

async function profileInvolvements(ctx: Ctx, id: string, query: PageQuery) {
  const page = factPage(query, "profile-involvements:" + id, [involvements.createdAt, involvements.id], true);
  const rows = await ctx.db
    .select({ involvement: involvements })
    .from(involvements)
    .innerJoin(ideas, eq(ideas.id, involvements.ideaId))
    .where(
      and(
        eq(involvements.personId, id),
        isNull(involvements.supersededAt),
        page.after,
        isModerator(ctx) ? undefined : and(isNull(ideas.hiddenAt), visibleSubject(ctx, "idea")),
      ),
    )
    .orderBy(...page.order)
    .limit(page.take);
  const { items, nextCursor } = page.slice(
    rows.map((r) => r.involvement),
    (r) => r.id,
  );
  const refs = await ideaRefs(
    ctx,
    items.map((r) => r.ideaId),
  );
  return {
    nextCursor,
    items: items
      .filter((r) => refs.has(r.ideaId))
      .map((r) => ({
        idea: refs.get(r.ideaId)!,
        capacity: r.capacity,
        status: r.status,
        since: iso(r.createdAt),
      })),
  };
}
export async function listProfileInvolvements(ctx: Ctx, handle: string, query: PageQuery) {
  return profileInvolvements(ctx, (await findPersonByHandle(ctx.db, handle)).id, query);
}

export async function getPublicPerson(ctx: Ctx, handle: string) {
  return personDto(ctx, await findPersonByHandle(ctx.db, handle));
}

export async function getProfile(ctx: Ctx, handle: string): Promise<ProfileDto> {
  const person = await findPersonByHandle(ctx.db, handle);
  const counts = await profileCounts.get(
    ctx.db,
    person.id,
    async () =>
      (
        await queryRows<ProfileDto["contributions"]>(
          ctx.db,
          sql`select
      (select count(*) from ideas where ideas.proposed_by = ${person.id} and ideas.hidden_at is null)::int as "ideasProposed",
      (select count(*) from idea_revisions where idea_revisions.author_id = ${person.id} and idea_revisions.status = 'accepted' and idea_revisions.number > 1)::int as "revisionsAccepted",
      (select count(*) from claims where claims.created_by = ${person.id} and claims.hidden_at is null)::int as "claims",
      (select count(*) from evidence where evidence.contributed_by = ${person.id} and evidence.withdrawn_at is null and evidence.hidden_at is null)::int as "evidence",
      (select count(*) from arguments where arguments.author_id = ${person.id} and arguments.withdrawn_at is null and arguments.hidden_at is null)::int as "arguments",
      (select count(distinct evaluations.submission_id) from evaluations where evaluations.evaluator_id = ${person.id})::int as "evaluations",
      (select count(*) from comments where comments.author_id = ${person.id} and comments.hidden_at is null)::int as "comments",
      (select count(*) from initiatives where initiatives.created_by = ${person.id} and initiatives.hidden_at is null)::int as "initiatives",
      (select count(*) from evaluations ev
         where ev.dimension = 'useful' and ev.superseded_at is null and ev.evaluator_id <> ${person.id}
           and ev.target_id in (select c.id from comments c where c.author_id=${person.id}
             union all select a.id from arguments a where a.author_id=${person.id}))::int as "usefulReceived"`,
        )
      )[0]!,
  );

  const [expertise, ideaRows, involvementPage] = await Promise.all([
    listExpertise(ctx, person.id),
    ctx.db
      .select({ id: ideas.id })
      .from(ideas)
      .where(and(eq(ideas.proposedBy, person.id), isModerator(ctx) ? undefined : isNull(ideas.hiddenAt)))
      .orderBy(desc(ideas.createdAt))
      .limit(50),
    profileInvolvements(ctx, person.id, { limit: 20 }),
  ]);
  return {
    person: await personDto(ctx, person),
    expertise,
    contributions: counts!,
    ideas: await listIdeaItems(
      ctx,
      ideaRows.map((r) => r.id),
    ),
    involvements: involvementPage,
  };
}

export async function personIdByHandle(db: Database, handle: string): Promise<string> {
  return (await findPersonByHandle(db, handle)).id;
}

// ---------------------------------------------------------------- expertise

async function listExpertise(ctx: Ctx, personId: string): Promise<ExpertiseDto[]> {
  const rows = await ctx.db
    .select({ e: personExpertise, topic: { id: topics.id, slug: topics.slug, name: topics.name } })
    .from(personExpertise)
    .innerJoin(topics, eq(topics.id, personExpertise.topicId))
    .where(and(eq(personExpertise.personId, personId), isNull(personExpertise.revokedAt)));
  const project = await fieldRedactions(
    ctx,
    "expertise",
    rows.map((r) => r.e.id),
  );
  return rows.map((r) => ({
    id: r.e.id,
    topic: r.topic,
    basis: r.e.basis,
    ...project(r.e.id, { note: r.e.note }),
    since: iso(r.e.createdAt),
  }));
}

export async function declareExpertise(ctx: Ctx, input: DeclareExpertiseRequest): Promise<ExpertiseDto[]> {
  authorize(ctx.actor, "signal.express");
  const actorId = ctx.actor.id;
  return inTransaction(ctx, async (tx) => {
    const [topic] = await tx.db.select().from(topics).where(eq(topics.slug, input.topic));
    if (!topic) throw new DomainError("validation_failed", "unknown_expertise_topic", { topic: input.topic });
    const [existing] = await tx.db
      .select({ id: personExpertise.id })
      .from(personExpertise)
      .where(
        and(
          eq(personExpertise.personId, actorId),
          eq(personExpertise.topicId, topic.id),
          eq(personExpertise.basis, "self_declared"),
          isNull(personExpertise.revokedAt),
        ),
      );
    if (!existing) {
      const [row] = await tx.db
        .insert(personExpertise)
        .values({ personId: actorId, topicId: topic.id, basis: "self_declared", note: input.note ?? "" })
        .returning();
      await recordActivity(tx, {
        action: "expertise.declared",
        subject: { kind: "expertise", id: row!.id },
        payload: { topicId: topic.id, basis: "self_declared" },
      });
    }
    return listExpertise(tx, actorId);
  });
}

export async function revokeExpertise(ctx: Ctx, topicSlug: string): Promise<ExpertiseDto[]> {
  authorize(ctx.actor, "signal.express");
  const actorId = ctx.actor.id;
  return inTransaction(ctx, async (tx) => {
    const [topic] = await tx.db.select().from(topics).where(eq(topics.slug, topicSlug));
    if (!topic) throw notFound("topic_not_found");
    const revoked = await tx.db
      .update(personExpertise)
      .set({ revokedAt: sql`now()` })
      .where(
        and(
          eq(personExpertise.personId, actorId),
          eq(personExpertise.topicId, topic.id),
          eq(personExpertise.basis, "self_declared"),
          isNull(personExpertise.revokedAt),
        ),
      )
      .returning({ id: personExpertise.id });
    for (const r of revoked) {
      await recordActivity(tx, {
        action: "expertise.revoked",
        subject: { kind: "expertise", id: r.id },
        payload: { topicId: topic.id },
      });
    }
    return listExpertise(tx, actorId);
  });
}
