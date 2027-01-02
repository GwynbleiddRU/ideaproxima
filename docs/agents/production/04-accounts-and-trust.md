# 04 — Accounts, e-mail and trust

Part of the [production-readiness program](README.md). Prompt for the implementing agent:
`prompts/api/04-accounts-and-trust-prompt.md`.

| Status     | All four phases are done. Phase A finished 2026-11-26, phase B 2026-11-27, phase C 2026-12-13 under decision 13, and phase D 2026-12-14. Step 41 [REG-01](#reg-01) backend checked locally 2027-01-02.                                                   |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Depends on | [02](02-background-jobs.md) (e-mail is sent by jobs), [03](03-rate-limiting.md) (`auth.recovery`, trust tiers), [05](05-localization.md) A (translator, error reasons); phase D also [07](07-moderation-core.md) (the actions that need a second factor) |
| Unblocks   | `TRUST_REQUIRE_VERIFIED_EMAIL`; notices in [07](07-moderation-core.md); the launch                                                                                                                                                                       |
| Size       | 4 sessions (steps 13, 14, 26, 27) · 12–16 engineer-days                                                                                                                                                                                                  |

## Outcome

An account is tied to a mailbox its owner controls; a lost password is recoverable; a person can see and end
their sessions; scientists can sign in with ORCID; moderators cannot act without a second factor; and anyone
can export or delete their account without an operator ([audit](api-audit.md): SEC-2, SEC-8, SEC-12, PRIV-1,
PRIV-2; roadmap P0-1).

## Principles

1. **Do not reveal whether an address has an account.** Verification and recovery answer the same way for known
   and unknown addresses; the truth travels by e-mail. Registration is the one documented trade-off (below).
2. **Tokens are secrets with a short life.** Stored hashed (SHA-256, like session tokens), single use, expiring.
3. **Security events stay out of the public ledger** (as password changes already do). They go to a private,
   short-lived security log.
4. **Identity survives its credentials.** `people` remains the public identity; credentials and identities
   hang off `accounts` and can change or be erased.

## Design

### E-mail delivery

- `MailSender` interface with adapters `log` (default in development and tests: prints the message and its
  links), `smtp` (`nodemailer`; works with any provider) and room for provider HTTP APIs later.
  `MAIL_TRANSPORT`, `MAIL_FROM`, `SMTP_URL`, `PUBLIC_BASE_URL` (used to build links; required in production).
- Sending is a job (`mail.send`, queue `mail`) enqueued in the transaction that created the token. Payload:
  template name, recipient account id, parameters; never the rendered body. The job id is the idempotency key.
- Templates are functions in `modules/mail/templates/` returning subject, text and minimal HTML. They take
  their strings from the translator of [05](05-localization.md) (in place since step 6), in the recipient's
  saved locale, falling back to the locale of the request that caused the message. English messages go into
  the `emails` catalogue; step 38 drafts the other languages. The HTML part carries the message's `lang` and,
  for right-to-left languages, `dir="rtl"`. Every value inserted into the HTML part is escaped (a display name
  is user text), and a test sends hostile names through each template.
- Deliverability is an operations concern (SPF, DKIM, DMARC, a provider that reaches every region): see
  [10](10-deployment-and-operations.md).

### Tokens

```sql
create table account_tokens (
  id          uuid primary key,
  person_id   uuid not null references people(id),
  purpose     text not null,          -- verify_email | reset_password | change_email
  token_hash  text not null unique,
  email       text not null,          -- the address the token was sent to
  created_at  timestamptz not null default now(),
  expires_at  timestamptz not null,
  used_at     timestamptz
);
```

Operational state (no history guard). Lifetimes: verification 48 h, reset 1 h, e-mail change 24 h. Issuing a
new token of a purpose invalidates the previous unused one. Current daily cleanup uses a 30-day
post-expiry threshold. Q63 requires deletion of abandoned registrations on the first hourly
cleanup after the 48-hour window. Q64 requires the same cadence for other links after use,
replacement, revocation or expiry. [RET-01](launch-remediation.md#ret-01) and
[RET-02](launch-remediation.md#ret-02) track cleanup, notifications and recovery messages.

### Flows and endpoints

| Endpoint                               | Behaviour                                                                                             |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `POST /v1/auth/register`               | Creates the account unverified, signs in, sends the verification message (see "Registration" below)   |
| `POST /v1/auth/verify-email`           | `{ token }` → sets `accounts.email_verified_at`                                                       |
| `POST /v1/auth/verify-email/resend`    | Signed-in; governed by `auth.recovery`                                                                |
| `POST /v1/auth/password-reset/request` | `{ email }` → always 202; sends a reset link if the account exists                                    |
| `POST /v1/auth/password-reset/confirm` | `{ token, newPassword }` → sets the password, revokes every session, sends a notice                   |
| `POST /v1/me/email`                    | `{ newEmail, currentPassword }` → sends a confirmation to the new address and a notice to the old one |
| `GET /v1/me/sessions`                  | The caller's active sessions: created, last used, user-agent family, current flag                     |
| `DELETE /v1/me/sessions/:session`      | Ends one session                                                                                      |
| `POST /v1/me/sessions/revoke-others`   | Ends all but the current one                                                                          |

**Error reasons.** This plan adds reasons such as `email_taken`, `token_expired`, `token_used` and
`mfa_required`, thrown as `DomainError(code, reason, params?)` with English messages in the domain's error
catalogue (the mechanism of [05](05-localization.md), in place since step 6).

**Registration.** Verification, reset and e-mail change are non-enumerating by construction. Registration is
the exception, and it is a real trade-off for the owner:

- **Current application default: sign in immediately, verify afterwards.** The account starts in the `new`
  tier. A duplicate e-mail receives a different response from a
  success (409, reason `email_taken`), so registration can still be used to test whether an address has an
  account. The probing rate is bounded by `auth.register` (3 per hour per network) and by the proof of work
  from plan 03.
- **Approved for launch: verify before creating an account.** Valid signup submissions for new and existing
  addresses receive the same 202 acknowledgement. Confirming a valid link creates a new account. Existing
  members receive a private notice. [REG-02](launch-remediation.md#reg-02) tracks deployment of
  `REGISTRATION_MODE=verified-first` and verification of the effective behaviour.

**Sessions.** Add `last_used_at`, `user_agent` (truncated to 200 characters) and `mfa_at` to `sessions`.
Q67 requires deletion on the first hourly cleanup after expiry or revocation.
[RET-05](launch-remediation.md#ret-05) preserves active sessions and separate legal records.
`last_used_at` is written at most once per 10 minutes per session, so a request does not become a write.

**Passwords.** Keep scrypt. Add an optional breached-password check at registration, reset and change:
`PASSWORD_BREACH_CHECK=hibp` queries the Have I Been Pwned range API with the first five hex characters of the
SHA-1 (k-anonymity: the password never leaves the server). Time out after 1.5 s and treat failure as "not
breached"; default `off` in development and tests.

**Terms and licence.** `LEGAL_TERMS_VERSION` (unset = not required). When set, `RegisterRequest` requires
`acceptTerms: true`, and the account stores `terms_version` and `terms_accepted_at`; a later version prompts
re-acceptance at next sign-in through `MeResponse.termsAcceptanceRequired`.
Q61 requires the exact approved version and language accepted on each occasion.
[TERMS-01](launch-remediation.md#terms-01) tracks the missing history and locale.
Q55 selects CC BY 4.0
for original public writing at publication. Q57 adds a limited platform grant at submission.
[LIC-01](launch-remediation.md#lic-01) requires evidence of both grants for each published
revision. Policy wording still needs owner approval. The
pages that show the texts are built in [13](13-public-web.md).

**Minimum age.** `MINIMUM_AGE` (default `16`, the highest digital-consent age under the GDPR; `0` disables):
registration requires `confirmAge: true`, a statement that the person is at least that old, stored with the
terms acceptance. No birth date is collected. The age itself is an owner decision (program decision 15).

### Trust tiers

The function specified in [03](03-rate-limiting.md) gets its real inputs here: `email_verified_at`, account
age, `restricted_until` (written by [07](07-moderation-core.md)) and `established_at`. A daily job
(`trust.recompute`) sets or clears `accounts.established_at` from the rule (30 days, 10 contributions, no
upheld decision in 90 days). `MeResponse` exposes the caller's tier and what would raise it ("Verify your
e-mail to lift the new-account limits"). After verification ships and existing accounts have been invited to
verify, set `TRUST_REQUIRE_VERIFIED_EMAIL=true`.

### Federated sign-in: ORCID, then others

```sql
create table account_identities (
  id          uuid primary key,
  person_id   uuid not null references accounts(person_id) on delete cascade,
  provider    text not null,                 -- orcid | google | github | yandex
  subject     text not null,                 -- the provider's stable user id (the ORCID iD for orcid)
  linked_at   timestamptz not null default now(),
  unique (person_id, provider),
  unique (provider, subject)
);
```

- Authorization-code flow with PKCE, `state` and (for OpenID Connect providers) `nonce`, stored in a short-lived
  signed cookie. `GET /v1/auth/oauth/:provider/start` redirects; `GET /v1/auth/oauth/:provider/callback`
  completes and redirects into the web app. Step 26 selected `openid-client` for OIDC validation and OAuth authorization-code exchange.
- Linking rules: sign in if `(provider, subject)` is known. Otherwise, if the provider asserts a **verified**
  e-mail that matches an account, ask the person to sign in to that account once and link from
  `Account settings`. For a new account, accept a verified provider claim or require a mailbox link opened in the originating browser.
- **ORCID is first** because the primary audience is scientists. A linked ORCID iD is shown on the public
  profile (`PersonDto.orcid`) and recorded as evidence for verified expertise (roadmap P2-14). The ORCID iD is
  public by design; nothing else from the provider is stored.
- Accounts created by federation have no password; "set a password" uses the reset flow.
- **No open redirect.** The page to return to after sign-in travels in the signed cookie, and only a
  same-origin path (starting with a single `/`, no scheme, no `//`, no backslash) is accepted; anything else
  returns to the home page. A test covers each rejected form.
- A federated sign-up still accepts the terms and confirms the minimum age before the account is created.

### Second factor for staff

- TOTP (RFC 6238, SHA-1, 6 digits, 30 s): `account_totp(person_id primary key, secret_encrypted, confirmed_at)`
  and ten single-use recovery codes stored hashed. Secrets are encrypted with AES-256-GCM under
  `SECRETS_KEY` (32 random bytes, base64). Implementation: `otplib`, or ~40 lines over `node:crypto`.
- Endpoints: `POST /v1/me/mfa/totp/setup`, `/confirm`, `DELETE /v1/me/mfa/totp` (needs a valid code), and
  `POST /v1/auth/mfa` to complete a sign-in.
- Enforcement: when `STAFF_MFA_REQUIRED=true` (the production default), `authorize()` callers for
  `content.moderate`, `person.moderate`, `role.assign`, `topic.manage` and the moderation actions plan 07 added
  at steps 19–20 (`moderation.review`, `moderation.decide`, `person.restrict`) additionally require
  `session.mfa_at` within the last 12 hours; otherwise 403 with reason `mfa_required`. A test walks every
  staff-only permission action and fails if one is not covered.
  The check lives next to the policy so it is reviewable in one place. Members may enable TOTP voluntarily.

### Leaving: export and deletion

- `POST /v1/me/export` enqueues a job that assembles everything the account holds or authored (profile,
  account data, contributions with ids, sessions metadata) as JSON in a zip, stored for 7 days, and e-mails a
  one-time link (`GET /v1/me/exports/:id`). At most one export per 24 hours.
- `POST /v1/me/delete` `{ currentPassword }` starts a 14-day grace period: it sets
  `accounts.deletion_requested_at`, ends every session, and hides nothing. Signing in during the grace period
  cancels the deletion. This is deliberately not the moderation deactivation (`people.deactivated_at`), which
  `login()` refuses today and must keep refusing. Then a job performs the documented erasure: delete `accounts`, `sessions`,
  tokens, identities and TOTP rows; pseudonymise the `people` row (handle `former-<short id>`, display name
  "Former contributor", empty bio and affiliation). Contributions remain linked to that record.
  Q56 retains this default and requires an optional chosen pseudonym for credit.
  [LIC-02](launch-remediation.md#lic-02) tracks implementation and withdrawal.
  Keep the byline out of the `person.deleted` ledger entry.
- Every erasure (self-service or operator) also writes a row to `erasure_log(person_id, erased_at)`:
  operational, pseudonymous and access-controlled, retained through the longest restorable backup. Plan 10 keeps a separately recoverable journal and verifies its watermark. After a backup is
  restored, plan 10's procedure re-runs the erasure for every id logged after the backup was taken, so a
  restore never brings a deleted account back.
- Court-ordered removal of specific content stays an operator procedure
  ([10](10-deployment-and-operations.md)).

### Security log

`security_events(id, person_id, kind, network_key_hash, user_agent, created_at)`: sign-ins, failures, password
and e-mail changes, MFA changes, session revocations, exports, deletions. Private (the account owner sees
their own in `Account settings`; staff need a reason), retained 90 days, purged by a schedule. It is not the
activity ledger and never contains public contributions.

Q65 requires a consistent 90-day window in settings and account exports,
automatic cleanup and earlier removal on erasure subject to legal duties.
[RET-03](launch-remediation.md#ret-03) covers the export gap and recovery.
Q66 limits the protected network field to seven days. [RET-04](launch-remediation.md#ret-04)
requires restricted, audited access and earlier clearing of that field.

## Phases

| Phase | Scope                                                                                                        | Days |
| ----- | ------------------------------------------------------------------------------------------------------------ | ---- |
| A     | Mail sender and job, tokens, verification, password reset, e-mail change, both registration modes, web pages | 4–5  |
| B     | Session list and revocation, security log, trust inputs and the daily job, terms mechanism                   | 2–3  |
| C     | Federated sign-in and linking under decision 13, with gated ORCID profile support                            | 3–4  |
| D     | TOTP and staff enforcement; export; deletion with grace period                                               | 3–4  |

Phases A and B are steps 13 and 14 of the sequence; phases C and D are steps 26 and 27, after the moderation
tools exist. New pages in phases A, C and D are previewed in `designs/` and approved before they are
implemented. Phase B adds `MINIMUM_AGE` beside the terms mechanism.

## Verification

- Integration: each flow end to end with the `log` transport (the test reads the link from the captured
  message); expired, reused and wrong-purpose tokens; identical responses and comparable timing for known and
  unknown addresses; reset revokes all sessions; `auth.recovery` limits; staff action without MFA is 403.
- Federation: a fake provider (an in-process OAuth server in the test harness) for the full flow, including
  `state` mismatch, the "verified e-mail matches an existing account" branch, and every rejected return path
  (absolute URL, `//host`, backslash, encoded forms).
- Terms and age: registration without `acceptTerms` or `confirmAge` fails when they are required; a new terms
  version sets `termsAcceptanceRequired`.
- Templates: each renders in two locales and escapes a hostile display name.
- Deletion: after the job, no row in `accounts`, `sessions`, tokens or identities references the person; their
  ideas still resolve; the history guards were not disabled.
- Every new endpoint is in the catalogue with its limits; `npm run check`, `npm run test:pg`, `npm run test:e2e`.

## Documentation to update

`docs/agents/architecture.md` (extend ADR-12; new ADR for federation and MFA), `docs/agents/data-model.md`,
`docs/agents/open-questions.md` (close 21; update 19 with the self-service path),
`docs/developer/operations.md` (mail, secrets, the erasure section), `docs/user/user-guide.md` (accounts).

## Decisions for the owner

1. The owner confirmed `REGISTRATION_MODE=immediate` on 2026-11-26, including the duplicate-address disclosure. `verified-first` is also supported.
   On 2026-12-29 the owner required [verified email before any contribution](launch-owner-decisions.md#interview-position)
   at launch. [REG-01](launch-remediation.md#reg-01) tracks the local checks and outstanding release proof.
   The owner also selected verified-first account creation for launch on that date.
   The earlier immediate sign-in choice is superseded for launch. SEC-2 awaits proof.
2. The terms, the privacy notice and the contribution licence (and with it `LEGAL_TERMS_VERSION`).
3. Decision 13, updated 2026-12-30 by Q54. Use one worldwide launch policy.
   Prefer eligible local email and password. Investigate Yandex ID. Defer Google
   and GitHub globally and retain the ORCID S256 PKCE gate. Require [AUTH-01](launch-remediation.md#auth-01)
   proof of international signup and recovery without a Russian phone number.
4. The mail provider (it must deliver to every target region).
5. The owner confirmed the minimum registration age of 16 on 2026-11-26. The age check applies independently of published terms.

## Implementation notes

### Step 13 · Phase A · 2026-11-26

Started on clean local `main` at `4d7b442`. Steps 1–12 were marked done. The checkout contained transactional enqueue, scheduled purges, the `auth.recovery` policy, registration proof of work and locale negotiation. The unchanged baseline passed `npm run check`. The owner confirmed immediate sign-in, including the 409 duplicate-address trade-off. The owner reviewed the 16-state preview at `designs/account-access.html`, requested vertically centered forms and approved the revision before the web pages were implemented. The preview was checked at 1100×800, 375×800 and 375×420 and remains local.

- The six new POST endpoints cover email verification and resend, password-reset request and confirmation, and email-change request and confirmation. Registration returns the existing 201 session in immediate mode or a uniform 202 acknowledgement in verified-first mode. Private identity responses expose verification status.
- Migration `0007_slim_red_ghost.sql` adds the operational `account_tokens` table and indexes. Pending verified-first registrations have a nullable person reference and a scrypt hash. Public identity and registration activity are created only on confirmation. The daily purge removes expired token rows after 30 days.
- The API enqueues `mail.send` in the transaction that issues the token. The worker installs the credential digest when it sends the message. Deriving the link from the token ID and a domain-separated HMAC under the private worker key keeps bearer credentials out of durable queue payloads. Mail links use fragments and an explicit confirmation so opening a message or fetching its link cannot consume it.
- The SMTP adapter uses Nodemailer 10.6.1 (Node ≥20, within the repository floor of 22.19) for MIME, TLS and SMTP. The English email catalogue feeds the recipient locale through the existing translator. Production delivery and sender-domain configuration await the owner's mail provider. The optional breached-password check defaults to off. The origin, credentials and queue requirements are in the operations guide.
- Contracts, migration, API identity/mail/worker modules, web auth and account screens, locale catalogues, the browser audit and the account/operations guides changed together. The account trigger includes its visible initials in its accessible name.

| Check      | Evidence                                                                                                                                                                                                                                                                                                            |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generation | `npm run db:generate`, `npm run i18n:compile` and `npm run docs:api` regenerated the migration, catalogues and reference.                                                                                                                                                                                           |
| PostgreSQL | `npm run test:pg` passed 251 tests and covered all 75 endpoints. Two simultaneous confirmations produced exactly one success. Recovery revoked both active sessions.                                                                                                                                                |
| Timing     | Five alternating known/unknown recovery requests per address and mode against local PostgreSQL returned identical 202 bodies. Median times in ms were 124/124 (immediate) and 124/125 (verified-first).                                                                                                             |
| Delivery   | Both modes followed links from captured mail. Tests covered replacement, expiry, wrong purpose, replay, email ownership, recovery throttling and token purge. Each template escaped hostile text in English and Arabic locale contexts. A loopback SMTP receiver verified multipart delivery and stable Message-ID. |
| Repository | `npm run check` passed typecheck, lint, formatting, link checks, the PGlite suite (248 passed, three PostgreSQL-only checks skipped), endpoint coverage and both builds.                                                                                                                                            |
| Browser    | `npm run test:e2e` passed all 75 checks. Both registration modes followed real inline-worker mail links through sign-up, confirmation, email change and recovery. All five new routes passed the accessibility audit in both themes.                                                                                |

**Next eligible row:** step 14 (plan 04 phase B), after the owner confirms decision 15 on minimum age (documented default 16). The phase-B session should carry the verification status and recovery machinery forward. Terms and privacy texts, provider selection and later federation/MFA work retain their own gates.

### Step 14 · Phase B · 2026-11-27

The session began on clean local `main` at `76bb0bb`. The sequence marked steps 1–13 done. The checkout contained step 13's account-token migration, both registration modes, mail worker and replay tests. The unchanged baseline passed `npm run check` with 248 PGlite tests passing, three PostgreSQL-only tests skipped and all 75 endpoints covered. The Windows sandbox could not resolve the user profile for tsx, so the baseline and runtime checks used the normal host runtime.

The owner confirmed a minimum registration age of **16** before implementation and approved the revised local preview in `designs/account-sessions-and-acceptance.html`. The existing registration and account pages use the site's form controls, responsive layout and both themes.

- Six endpoints now expose registration policy, list active sessions, revoke one, revoke the others, list the caller's security events, and accept a published terms version. The private account response includes the trust tier, its next step and whether the terms need review.
- Generated migration `0008_modern_cerise.sql` adds the operational `security_events` table and account/session metadata. Security history stores a keyed digest of the trusted network and a recognized client family. Failed sign-ins for unknown accounts have no person ID. Owner-only reads and a scheduled purge enforce the 90-day retention period. Session activity uses a conditional ten-minute update, including for legacy sessions that have only a creation time.
- Both registration modes record the threshold confirmed and the time. Verified-first registration carries the original evidence through email confirmation. Legacy accounts and pending requests have no invented acceptance evidence. The terms mechanism defaults to unset pending owner-supplied texts and the policy pages in step 32.
- The daily `trust.recompute` job uses the existing knowledge-action list, a 30-day account age and ten contributions. Until plan 07 provides decisions and appeals, a hide or deactivation within 90 days disqualifies its subject's account while the disposition stands. A restoration or reactivation cancels that disposition. Plan 07 must connect its decision and restriction records when they exist. `TRUST_REQUIRE_VERIFIED_EMAIL` remains false by default.
- Changes span the domain and contract packages, Drizzle schema and migration, API identity and job modules, web registration and account settings, locale messages, integration and browser tests, Compose settings and the account, architecture, data and operations guides.

| Check         | Step 14 evidence                                                                                                                                                                                                                                                                                                                                 |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Generation    | `npm run db:generate`, `npm run i18n:compile` and `npm run docs:api` regenerated the migration, catalogues and API documents.                                                                                                                                                                                                                    |
| Repository    | `npm run check` passed typecheck, lint, formatting, document links, all 252 applicable PGlite tests and both builds. Three PostgreSQL-only tests were skipped. All 81 endpoints were exercised and contract-checked.                                                                                                                             |
| PostgreSQL 17 | `npm run test:pg` passed all 255 tests. Concurrent single-session revocations returned one success. When two browsers each revoked the others, exactly one kept access. Tests verified ten-minute last-use updates, private event isolation and the 90-day cutoff and purge.                                                                     |
| Policy        | Both registration modes rejected missing confirmation and stale terms and recorded the age threshold, version and acceptance time. A changed terms version prompted review. The trust tests checked the nine-to-ten contribution boundary, account age, optional verification, an unchanged marker on retry, and a hide followed by restoration. |
| Browser       | `npm run test:e2e` passed all 79 checks. Both registration modes revoked a second browser session, verified its loss of access and continued with the first session. Registration and account settings passed the light and dark accessibility checks.                                                                                           |

**Next eligible row:** step 15, plan 06 phase A (content languages, language detection and Unicode slugs). Use `prompts/api/06-multilingual-content-and-search-prompt.md`. Plan 04 resumes at step 26. Terms, privacy text, contribution licence, mail provider and optional sign-in providers retain their later owner decisions.

### Step 26 · Phase C · 2026-12-13

Started on local `main` at `cf5cfd0c2273edadca6badb891cced4905c9557d`. Rows 1–25 were Done. Verified the Step 25 enforcement migration and rollback/race coverage, the Step 13 mail-token transaction, Step 14 consent and revocable sessions, and the catalogue-driven login limiter. The unchanged baseline passed typecheck and lint, then stopped at the owner's existing spacing hunk in plan 08. That hunk and the three local skill files remain separate.

**Decision 13 and design.** ORCID was checked first. Its discovery lists neither an S256 method nor a verified email claim. The owner requires PKCE and deferred real ORCID sign-in until S256 enforcement can be verified. The owner selected Google, then added GitHub and Yandex. All require explicit deployment credentials. The owner approved the revised local preview at `designs/federated-sign-in.html` with compact, named icon buttons and the multicolor Google G before implementation. [ORCID discovery](https://orcid.org/.well-known/openid-configuration) · [ORCID maintainer discussion](https://github.com/ORCID/ORCID-Source/issues/5977)

**Implementation.** Five endpoints cover available and linked providers, sign-in start, session-bound link start, callback and registration. Migration `0027_deep_saracen.sql` creates `account_identities` and allows passwordless accounts. A verified email match directs the person to their existing account. A missing verified email requires mailbox verification in the originating browser. An ORCID link carries a dated iD as identity evidence for future expertise work. Google, GitHub and Yandex subjects stay private. The settings and sign-in screens use the same provider list. [Federation decision](../architecture.md#adr-28-federated-sign-in-and-explicit-linking) · [Operator setup](../../developer/operations.md#federated-sign-in)

**Library and verification scope.** `openid-client` 6.9.1 provides authorization-code exchange and S256, OIDC nonce, issuer and audience checks, and ID-token signature verification against provider keys. Its documented Node 20 baseline fits the repository's 22.19 minimum. The in-process provider serves single-use codes, checks the verifier and client credentials, signs ID tokens, and serves JWKS and profile responses. Tests exercise each provider's sign-in and explicit linking, rejection of mismatched state, nonce, session and verifier, and external, backslash and encoded return targets. They also cover sign-up consent, mailbox proof, password recovery, a deactivated account and competing links. The ORCID fixture has synthetic S256 support. Live provider sign-in requires deployment credentials. [Library documentation](https://github.com/panva/openid-client)

| Phase check | Final evidence                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generation  | Regenerated API reference, OpenAPI and English messages. A second Drizzle generation reported no schema changes.                                                                                                                                                                                                                                                                                                                |
| Repository  | `npm run check` passed typecheck, lint, formatting, documentation links, tests and both builds. Only the unrelated plan 08 file was excluded from Prettier during the check. The original ignore file was restored. PGlite passed 379 tests with five PostgreSQL-only skips. All 99 endpoints were exercised and contract-checked.                                                                                              |
| PostgreSQL  | `npm run test:pg` passed all 384 tests on PostgreSQL 17.12 and contract-checked all 99 endpoints. Two accounts concurrently claimed one GitHub subject. Exactly one linked. Mailbox confirmation required the originating browser, and a passwordless member set their first password through recovery.                                                                                                                         |
| Browser     | `npm run test:e2e` passed all 87 checks. A browser registered with Google, linked GitHub, signed out and returned to the same account with GitHub. Federated registration passed the light and dark accessibility scans. The initial English and Russian idea-page transfers measured 160.1 and 160.2 KB against the 160 KB limit. Loading sign-in copy with the dedicated pages brought the same checks to 159.0 and 159.1 KB. |

**Next eligible row.** Step 27, plan 04 phase D, covers staff second factors, export and deletion with a grace period. Start from the passwordless account, linked identities and session rules above. Obtain the owner's approval of the phase D mock-ups before implementing the interface.

### Step 27 · Phase D · 2026-12-14

Started on local `main` at `840134722b7040341d194eb64ea6c5a2ff091ff3`. Rows 1–26 were Done. Verified the federation migration, explicit provider linking, passwordless recovery, session revocation and the moderation permission policy in the checkout. The owner approved `designs/account-security-and-leaving.html` in this session before the interface was implemented. The preview stays local.

**Staff verification.** Four endpoints cover setup, confirmation, removal and sign-in or step-up. A confirmed authenticator gates password and linked-provider sign-in. The five-minute challenge carries no ordinary account authority. Verification rotates its token. The policy checks any permission that requires staff authority in the current context, including `expertise.verify` and staff overrides on steward actions. A staff session needs verification within twelve hours. Members can enable an authenticator voluntarily. [Session and factor decision](../architecture.md#adr-29-second-factors-and-account-erasure)

**Export and erasure.** Three endpoints request an export, download it once and schedule deletion. Migration `0028_opposite_meteorite.sql` adds `account_totp`, `account_exports`, `erasure_log` and the session and account flags. Export mail carries the token in a fragment. Download requires both the owner’s session and that token, sent in a header. A passwordless member can set a first password through the existing mailbox recovery flow. The same account lock orders completed sign-in, expiry of the grace period and erasure. The operator command uses the worker’s erasure transaction. [Operator instructions](../../developer/operations.md#legally-required-erasure)

TOTP uses Node’s crypto library and the six-digit SHA-1 test values derived from RFC 6238. The only new dependency is `fflate` 0.8.2 for ZIP encoding in the worker. Its package declares no Node engine restriction or runtime dependencies. The integration test opens the delivered archive and checks its contents. [RFC 6238 test vectors](https://www.rfc-editor.org/rfc/rfc6238#appendix-B)

The original baseline passed typecheck and lint and stopped at Prettier on the existing plan 08 spacing edit. The three untracked skill files and that edit were excluded from the phase commit.

| Phase check         | Evidence                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Generation          | Re-running `npm run docs:api` and `npm run i18n:compile` reproduced the API reference, OpenAPI and compiled messages byte for byte. A second `npm run db:generate` found no schema changes.                                                                                                                                                                                                                                                                                                    |
| PostgreSQL 17.12    | `npm run test:pg` passed all 390 tests. All 106 endpoints were exercised and contract-checked. Concurrent recovery attempts produced one verified session. Concurrent export requests produced one accepted request, and competing downloads delivered one ZIP.                                                                                                                                                                                                                                |
| Erasure and restore | A failure injected into the final ledger write rolled back the account, factor, public identity and journal changes. Two due jobs then completed, followed by an operator replay. Exactly one journal row and one deletion activity existed. The original revision matched before and after, its idea returned 200, and its content guard rejected an update with SQLSTATE `23001`. A separate restore fixture preserved an imported journal timestamp while erasing the restored credentials. |
| Repository          | `npm run check` passed typecheck, lint, formatting, documentation links, tests and build. PGlite passed 385 tests with five PostgreSQL-only skips and contract-checked all 106 endpoints. Prettier temporarily excluded only the owner's plan 08 spacing edit. The original ignore file was restored.                                                                                                                                                                                          |
| Browser             | `npm run test:e2e` passed all 93 checks, including second-factor sign-in, a federated moderator's twelve-hour re-verification, a one-time archive download, deletion cancellation and accessibility in both colour schemes.                                                                                                                                                                                                                                                                    |

Step 28 (plan 09, phase A) is the next eligible step. It has no owner gate. Its reference dataset, k6 scenarios and baseline measurements belong to the next session.

### REG-01

**Step 41 · 2027-01-02 UTC · Backend only.** Verified DOC-01 at
`b120940dff3e13dec1955e6b26450452e7396e16` on local main against
the worker configuration and guide. The clean baseline passed
`npm run check` with 445 tests, six PostgreSQL-only skips and 111
endpoints. Adding the mailbox regression alone reproduced an unverified
`PATCH /v1/me` bio change with HTTP 200 instead of 403.

**Rule.** The [session resolver](../../../apps/api/src/modules/identity/service.ts)
uses the existing account join to populate `Actor.emailVerified`.
The [shared policy](../../../packages/domain/src/rules/permissions.ts)
requires it for every action except private account management, reports,
appeals and staff review. Staff decisions, role changes and topic edits
publish to the archive or ledger. Claiming a case already requires
eligibility to decide it. Role, ownership, independence, active status,
MFA and rate checks still apply. The trust switch affects tiers only.
Denials use the existing v1 `forbidden` envelope and `action_forbidden`
for otherwise eligible writers. No migration, backfill, new switch or
change to registration mode.

**Coverage.** Traced ideas, resources, identity, federation and catalogue
routes to their services. Profile publication covers name, bio, affiliation,
capacities, public languages and new ORCID links. Private locale and reading
languages can be saved alone. A denied mixed edit saves neither part.
[Private linking](../../../apps/api/test/federation.test.ts) cannot
verify a local mailbox. Simulated verified Google signup and browser-bound
Yandex mailbox confirmation both enabled edits. ORCID stays disabled live.

- The [domain matrix](../../../packages/domain/test/rules.test.ts) checks all 23 actions.
  The [HTTP matrix](../../../apps/api/test/verified-contributions.test.ts)
  replays 34 writes for each role, four staff writes for each privileged role
  and three admin writes. The same historical accounts, role, age and session
  gave 113 denials and 113 successes per driver. With the trust switch off,
  worker processing stopped and shadow enqueue enabled, denied batches changed
  no public-schema row versions, including facts, preferences, activity, jobs,
  search and metrics. Separate checks cover anonymous reads, private reports,
  appeals, security history, recovery, export and deletion.
- [Two APIs](../../../apps/api/test/session-cache.test.ts) warmed both cookie
  and bearer sessions on each PostgreSQL listener. Mail confirmation evicted
  all four entries through migration 0030. Concurrent edits returned 403/403,
  then 200/200 without sign-in, then 403/403 after a synthetic verification
  removal on the second connection. Writes continue to bypass the read cache.
- New demo accounts and harness contributors use verified fixtures. Existing
  accounts are untouched. The shared audit server confirms test mail in memory
  on loopback. Account mail journeys retain separate servers and manual confirmation.

**Corrections during verification.** The initial success replay reused a source
already attached to the claim (409). It now submits a distinct inline source.
Type checking caught a synchronous response possibility in the two-API test.
A fixture verification notification could interrupt the original revocation
test's cache fill. Kept its read-only users unverified and preserved its time
limits and disconnect checks. Three consecutive PostgreSQL runs of
`apps/api/test/session-cache.test.ts` passed all four cases each.

**Verification environment.** Clean local clone plus only this change, Node 24.16,
npm 11.19, PostgreSQL 17.12 in a disposable loopback container. The unrelated
plan 08 spacing edit still fails formatting in the original working tree.
The frozen v1 snapshot, generated files and security and browser gates remain unchanged.

| Local run                           | Result                                                                                                                                                                                          |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`                     | 454 passed in 59 files, seven PostgreSQL-only skips. All 111 endpoints checked, 2,125 links resolved. Types, lint, formatting, locales, both builds and 167 frontend distribution files passed. |
| `npm run test:pg -- --maxWorkers=4` | 461 passed in 59 files, no skips. All 111 endpoints exercised and contract-checked.                                                                                                             |
| `npm run test:e2e`                  | 375 passed, zero retries. Chromium 105, Firefox 101, WebKit 101, phone WebKit 68. Four optional pseudo-locale skips. All 192 primary accessibility scans and four performance budgets passed.   |

**Remaining gates.** Review browser feedback after owner preview. Prove effective
launch settings and rejected and successful writes with redacted evidence on the
authorized isolated candidate. Keep public writes closed on rollback to an older
build. Preserve all verification records and history. Continue locally with
[REG-02](launch-remediation.md#reg-02). Step 41 remains **Not ready**.
