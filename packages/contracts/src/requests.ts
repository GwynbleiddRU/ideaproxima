/**
 * Request schemas. The API validates every request body and query against these, and a frontend can reuse
 * them for form validation. Shape and length checks live here; domain rules (stage proofs, permissions,
 * dimension applicability) live in @ideaproxima/domain and are enforced by the API.
 */
import { z } from "zod";
import {
  canonicalLanguage,
  weightedLength,
  ARGUMENT_STANCES,
  CAPACITIES,
  CLAIM_ROLES,
  COMMENT_KINDS,
  CONFIDENCE_LEVELS,
  EVALUATION_TARGET_KINDS,
  EVIDENCE_STANCES,
  GRAPH_DIRECTIONS,
  IDEA_SECTIONS,
  IDEA_STAGES,
  INITIATIVE_KINDS,
  INITIATIVE_STATUSES,
  INVOLVEMENT_STATUSES,
  LENS_KEYS,
  LIMITS,
  MAX_GRAPH_DEPTH,
  MODERATION_REASONS,
  CASE_STATES,
  MODERATION_SEVERITIES,
  OUTCOME_RESULTS,
  PERSON_ROLES,
  RELATION_TYPES,
  REVISION_STATUSES,
  SEARCH_KINDS,
  SOURCE_KINDS,
} from "@ideaproxima/domain";

const id = z.uuid();
const text = (min: number, max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .superRefine((value, ctx) => {
      if (value.length <= max && weightedLength(value) < min)
        ctx.addIssue({ code: "too_small", origin: "string", minimum: min, inclusive: true });
    })
    .describe(
      `Minimum ${min} weighted characters (Han, Kana and Hangul count double). Maximum ${max} UTF-16 units.`,
    );
const optionalText = (max: number) => z.string().trim().max(max).optional();
const isoDate = z.iso.date();

export const ContentLanguage = z
  .string()
  .refine((tag) => canonicalLanguage(tag) !== null, {
    message: "Expected a BCP 47 language tag.",
  })
  .describe("BCP 47 content language, or und when undetermined.");

// The API owns the supported locale list and validates persisted preferences against it.
export const LocaleTag = z
  .string()
  .max(35)
  .regex(/^[A-Za-z]{2,8}(?:-[A-Za-z0-9]{1,8})*$/);
export const LocaleQuery = z.object({
  locale: z
    .string()
    .optional()
    .describe("Preferred language tag. Unsupported tags fall through to request negotiation."),
});

// ---------------------------------------------------------------- auth & people

const sha256Hex = z
  .string()
  .length(64)
  .regex(/^[0-9a-f]+$/);
export const RegistrationChallenge = z.object({
  algorithm: z.literal("SHA-256"),
  challenge: sha256Hex,
  salt: z
    .string()
    .length(32)
    .regex(/^[0-9a-f]+$/),
  maxNumber: z.int().positive(),
  signature: sha256Hex,
  expiresAt: z.iso.datetime(),
});
export type RegistrationChallenge = z.infer<typeof RegistrationChallenge>;

export const RegisterRequest = z.object({
  confirmAge: z.boolean().optional().describe("Required when the configured minimum age is positive."),
  minimumAge: z.int().nonnegative().optional().describe("Minimum age shown by the registration form."),
  acceptTerms: z.boolean().optional().describe("Required when the operator has published a terms version."),
  termsVersion: z.string().max(100).optional().describe("Version shown by the registration form."),
  challenge: RegistrationChallenge.extend({ number: z.int().nonnegative() }).optional(),
  handle: z
    .string()
    .trim()
    .toLowerCase()
    .min(LIMITS.handle.min)
    .max(LIMITS.handle.max)
    .regex(/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/, "Use lowercase letters, digits and single hyphens."),
  displayName: text(LIMITS.displayName.min, LIMITS.displayName.max),
  email: z.email().trim().toLowerCase(),
  password: z.string().min(LIMITS.password.min).max(LIMITS.password.max),
  locale: LocaleTag.optional().describe("A supported locale tag from GET /v1/locales."),
});
export type RegisterRequest = z.infer<typeof RegisterRequest>;
export const FederationProvider = z.enum(["orcid", "google", "github", "yandex"]);
export type FederationProvider = z.infer<typeof FederationProvider>;
export const FederationRegistration = RegisterRequest.omit({ password: true, email: true }).extend({
  email: RegisterRequest.shape.email.optional(),
});
export type FederationRegistration = z.infer<typeof FederationRegistration>;

export const AcceptTermsRequest = z.object({
  acceptTerms: z.literal(true),
  termsVersion: z.string().min(1).max(100),
});
export const AccountListQuery = z.object({
  before: z.uuid().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

export const AccountTokenRequest = z.object({ token: z.string().regex(/^[A-Za-z0-9_-]{43}$/) });
export const ResendVerificationRequest = z.object({});
export const RevokeOtherSessionsRequest = z.object({});
export const ResetRequest = RegisterRequest.pick({ email: true });
export const ResetConfirmRequest = AccountTokenRequest.extend({
  newPassword: RegisterRequest.shape.password,
});
export const EmailChangeRequest = z.object({
  newEmail: RegisterRequest.shape.email,
  currentPassword: z.string().min(1).max(LIMITS.password.max),
});

export const LoginRequest = z.object({
  email: z.email().trim().toLowerCase(),
  password: z.string().min(1).max(LIMITS.password.max),
});
export type LoginRequest = z.infer<typeof LoginRequest>;

export const UpdateProfileRequest = z.object({
  languages: z
    .array(ContentLanguage)
    .max(32)
    .transform((tags) => [...new Set(tags.map((tag) => canonicalLanguage(tag)!))])
    .optional(),
  displayName: text(LIMITS.displayName.min, LIMITS.displayName.max).optional(),
  bio: optionalText(LIMITS.bio.max),
  affiliation: optionalText(200),
  capacities: z.array(z.enum(CAPACITIES)).max(CAPACITIES.length).optional(),
  locale: LocaleTag.nullable().optional().describe("A supported locale tag, or null to resume negotiation."),
  contentLanguages: z
    .array(ContentLanguage)
    .min(1)
    .max(32)
    .refine((tags) => tags.join(",").length <= 2048)
    .transform((tags) => [...new Set(tags.map((tag) => canonicalLanguage(tag)!))])
    .nullable()
    .optional()
    .describe("Preferred content languages, or null to use the interface language and English."),
});
export type UpdateProfileRequest = z.infer<typeof UpdateProfileRequest>;

export const DeclareExpertiseRequest = z.object({
  topic: z.string().trim().min(1).max(80),
  note: optionalText(500),
});
export type DeclareExpertiseRequest = z.infer<typeof DeclareExpertiseRequest>;

export const ChangePasswordRequest = z.object({
  currentPassword: z.string().min(1).max(LIMITS.password.max),
  newPassword: z.string().min(LIMITS.password.min).max(LIMITS.password.max),
});
export type ChangePasswordRequest = z.infer<typeof ChangePasswordRequest>;
export const DeleteAccountRequest = ChangePasswordRequest.pick({ currentPassword: true });
export const FactorCode = z.object({ code: z.string().trim().min(6).max(64) });

/** Moderator action on an account (deactivate / reactivate). The reason is published in the moderation log. */
export const PersonModerationRequest = z.object({
  reason: text(3, LIMITS.rationale.max),
  reasonCode: z.enum(MODERATION_REASONS).optional(),
  keepProfile: z.boolean().optional(),
  language: ContentLanguage.optional(),
});
export type PersonModerationRequest = z.infer<typeof PersonModerationRequest>;

export const SetRoleRequest = z.object({ role: z.enum(PERSON_ROLES) });
export type SetRoleRequest = z.infer<typeof SetRoleRequest>;

// ---------------------------------------------------------------- ideas & revisions

export const IdeaContentInput = z.object({
  language: ContentLanguage.optional(),
  title: text(LIMITS.ideaTitle.min, LIMITS.ideaTitle.max),
  summary: text(LIMITS.ideaSummary.min, LIMITS.ideaSummary.max),
  sections: z.partialRecord(z.enum(IDEA_SECTIONS), z.string().max(LIMITS.section.max)).default({}),
  topics: z
    .array(z.string().trim().min(1).max(80))
    .min(LIMITS.topicsPerIdea.min)
    .max(LIMITS.topicsPerIdea.max),
  tags: z.array(z.string().trim().min(1).max(LIMITS.tag.max)).max(LIMITS.tagsPerIdea.max).default([]),
});
export type IdeaContentInput = z.infer<typeof IdeaContentInput>;

export const ProposeIdeaRequest = IdeaContentInput.extend({});
export type ProposeIdeaRequest = z.infer<typeof ProposeIdeaRequest>;

export const SubmitRevisionRequest = z.object({
  /** The revision the author edited. Publishing over a newer revision is a conflict (optimistic concurrency). */
  baseRevisionId: id,
  content: IdeaContentInput,
  changeNote: text(3, LIMITS.changeNote.max),
  /** "auto": stewards publish directly, everyone else proposes. */
  intent: z.enum(["auto", "publish", "propose"]).default("auto"),
});
export type SubmitRevisionRequest = z.infer<typeof SubmitRevisionRequest>;

export const DecideRevisionRequest = z.object({
  decision: z.enum(["accept", "reject"]),
  note: optionalText(LIMITS.rationale.max),
});
export type DecideRevisionRequest = z.infer<typeof DecideRevisionRequest>;

export const StageTransitionRequest = z.object({
  to: z.enum(IDEA_STAGES),
  rationale: text(1, LIMITS.rationale.max),
  /** Optional initiative that motivated the transition (e.g. the pilot that justifies "tested"). */
  initiativeId: id.optional(),
});
export type StageTransitionRequest = z.infer<typeof StageTransitionRequest>;

export const AppointStewardRequest = z.object({
  handle: z.string().trim().toLowerCase().min(1).max(LIMITS.handle.max),
});
export type AppointStewardRequest = z.infer<typeof AppointStewardRequest>;

// ---------------------------------------------------------------- knowledge

export const ClaimAssessmentInput = z.object({
  support: z.number().int().min(1).max(5).optional(),
  plausibility: z.number().int().min(1).max(5).optional(),
  confidence: z.enum(CONFIDENCE_LEVELS).optional(),
});

export const AddClaimRequest = z
  .object({
    language: ContentLanguage.optional(),
    /** Link an existing claim (claims are shared across ideas) … */
    claimId: id.optional(),
    /** … or state a new one. */
    statement: text(LIMITS.claimStatement.min, LIMITS.claimStatement.max).optional(),
    role: z.enum(CLAIM_ROLES),
    depth: z.number().int().min(1).max(4).optional(),
    /** The contributor's own assessment, recorded as an ordinary evaluation of the claim. */
    assessment: ClaimAssessmentInput.optional(),
  })
  .refine((v) => !!v.claimId !== !!v.statement, {
    message: "Provide exactly one of claimId or statement.",
    params: { reason: "claim_reference" },
  })
  .describe("Provide exactly one of `claimId` (link an existing claim) or `statement` (state a new one).");
export type AddClaimRequest = z.infer<typeof AddClaimRequest>;

export const SourceInput = z.object({
  kind: z.enum(SOURCE_KINDS),
  title: text(3, 500),
  authors: optionalText(1_000),
  venue: optionalText(300),
  year: z.number().int().min(1000).max(2200).optional(),
  doi: optionalText(200),
  url: z.url().max(2_000).optional(),
});
export type SourceInput = z.infer<typeof SourceInput>;

export const AttachEvidenceRequest = z
  .object({
    language: ContentLanguage.optional(),
    sourceId: id.optional(),
    source: SourceInput.optional(),
    /** Evidence produced on the platform itself: an initiative's recorded outcome. */
    outcomeId: id.optional(),
    stance: z.enum(EVIDENCE_STANCES),
    /** What this evidence shows about the claim. */
    summary: text(LIMITS.evidenceSummary.min, LIMITS.evidenceSummary.max),
    /** What it does NOT establish. Encouraged everywhere in the UI. */
    limitations: optionalText(LIMITS.evidenceSummary.max),
    /** Page, figure, table, section… */
    locator: optionalText(200),
  })
  .refine((v) => [v.sourceId, v.source, v.outcomeId].filter(Boolean).length === 1, {
    message: "Provide exactly one of sourceId, source or outcomeId.",
    params: { reason: "evidence_basis" },
  })
  .describe(
    "Provide exactly one basis: `sourceId`, `source` (registered or matched by DOI/URL) or `outcomeId`.",
  );
export type AttachEvidenceRequest = z.infer<typeof AttachEvidenceRequest>;

export const WithdrawRequest = z.object({ reason: text(3, LIMITS.rationale.max) });
export type WithdrawRequest = z.infer<typeof WithdrawRequest>;

export const ArgumentTarget = z.object({ kind: z.enum(["idea", "claim", "argument"]), id });
export const CreateArgumentRequest = z.object({
  language: ContentLanguage.optional(),
  target: ArgumentTarget,
  stance: z.enum(ARGUMENT_STANCES),
  title: text(LIMITS.argumentTitle.min, LIMITS.argumentTitle.max),
  body: text(LIMITS.argumentBody.min, LIMITS.argumentBody.max),
});
export type CreateArgumentRequest = z.infer<typeof CreateArgumentRequest>;

// ---------------------------------------------------------------- signals

export const EvaluationTarget = z.object({ kind: z.enum(EVALUATION_TARGET_KINDS), id });
export type EvaluationTarget = z.infer<typeof EvaluationTarget>;

export const SubmitEvaluationRequest = z.object({
  target: EvaluationTarget,
  ratings: z
    .array(
      z.object({
        dimension: z.string().min(1).max(40),
        value: z.number(),
        confidence: z.enum(CONFIDENCE_LEVELS).optional(),
      }),
    )
    .min(1)
    .max(20),
  rationale: optionalText(LIMITS.rationale.max),
});
export type SubmitEvaluationRequest = z.infer<typeof SubmitEvaluationRequest>;

export const WithdrawEvaluationRequest = z.object({
  target: EvaluationTarget,
  dimensions: z.array(z.string().min(1).max(40)).min(1).max(20),
});
export type WithdrawEvaluationRequest = z.infer<typeof WithdrawEvaluationRequest>;

export const DeclareInvolvementRequest = z.object({
  status: z.enum(INVOLVEMENT_STATUSES),
  note: optionalText(1_000),
});
export type DeclareInvolvementRequest = z.infer<typeof DeclareInvolvementRequest>;

// ---------------------------------------------------------------- graph

export const ProposeRelationRequest = z.object({
  fromIdeaId: id,
  toIdeaId: id,
  type: z.enum(RELATION_TYPES),
  rationale: optionalText(LIMITS.rationale.max),
});
export type ProposeRelationRequest = z.infer<typeof ProposeRelationRequest>;

export const GraphQuery = z.object({
  direction: z.enum(GRAPH_DIRECTIONS).default("both"),
  depth: z.coerce.number().int().min(1).max(MAX_GRAPH_DEPTH).default(2),
});
export type GraphQuery = z.infer<typeof GraphQuery>;

// ---------------------------------------------------------------- practice

export const CreateInitiativeRequest = z.object({
  language: ContentLanguage.optional(),
  kind: z.enum(INITIATIVE_KINDS),
  title: text(5, 200),
  description: text(20, 10_000),
  organization: optionalText(200),
  url: z.url().max(2_000).optional(),
  /** Historical initiatives can be recorded directly as completed. */
  status: z.enum(INITIATIVE_STATUSES).default("planned"),
  startedOn: isoDate.optional(),
  endedOn: isoDate.optional(),
});
export type CreateInitiativeRequest = z.infer<typeof CreateInitiativeRequest>;

export const UpdateInitiativeStatusRequest = z.object({
  status: z.enum(INITIATIVE_STATUSES),
  note: optionalText(LIMITS.rationale.max),
  on: isoDate.optional(),
});
export type UpdateInitiativeStatusRequest = z.infer<typeof UpdateInitiativeStatusRequest>;

export const RecordOutcomeRequest = z.object({
  language: ContentLanguage.optional(),
  result: z.enum(OUTCOME_RESULTS),
  summary: text(20, 10_000),
  /** What was learned. Required to move an idea to "learned from". */
  lessons: optionalText(10_000),
  sourceId: id.optional(),
});
export type RecordOutcomeRequest = z.infer<typeof RecordOutcomeRequest>;

// ---------------------------------------------------------------- discussion & moderation

export const PostCommentRequest = z.object({
  language: ContentLanguage.optional(),
  kind: z.enum(COMMENT_KINDS).default("comment"),
  body: text(LIMITS.commentBody.min, LIMITS.commentBody.max),
  parentId: id.optional(),
  anchor: z.object({ kind: z.enum(["claim", "evidence", "argument"]), id }).optional(),
});
export type PostCommentRequest = z.infer<typeof PostCommentRequest>;

export const MODERATABLE_KINDS = [
  "idea",
  "claim",
  "evidence",
  "argument",
  "comment",
  "initiative",
  "source",
  "outcome",
  "revision",
  "evaluation_submission",
  "relation",
  "involvement",
  "stage_transition",
  "person",
  "expertise",
  "activity_note",
] as const;
export type ModeratableKind = (typeof MODERATABLE_KINDS)[number];

export const ModerationTarget = z.object({
  kind: z.enum(MODERATABLE_KINDS),
  id: id.toLowerCase(),
  field: z.string().min(1).max(64).optional(),
});
export type ModerationTarget = z.infer<typeof ModerationTarget>;

export const ReportRequest = z.object({
  target: ModerationTarget,
  reason: z.enum(MODERATION_REASONS),
  note: optionalText(1000),
  language: ContentLanguage.optional(),
});
export type ReportRequest = z.infer<typeof ReportRequest>;

const decisionText = {
  statement: text(3, LIMITS.rationale.max),
  internalNote: optionalText(1000),
  language: ContentLanguage.optional(),
};
export const AccountDecisionRequest = z.object({ ...decisionText, reason: z.enum(MODERATION_REASONS) });
export const RestrictionRequest = AccountDecisionRequest.extend({ until: z.iso.datetime({ offset: true }) });
export const AppealRequest = z.object({ statement: text(3, 1000), language: ContentLanguage.optional() });
const noticeReference = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._/-]{0,99}$/);
export const ExternalNoticeRequest = z.union([
  z.strictObject({
    target: ModerationTarget,
    reason: z.enum(MODERATION_REASONS),
    reference: noticeReference,
  }),
  AppealRequest.extend({ decisionId: id, appellantId: id, reference: noticeReference })
    .strict()
    .describe("An appeal received through verified operator contact from a deactivated author."),
]);
export const StatsQuery = z
  .object({
    from: z.iso.datetime({ offset: true }).optional(),
    to: z.iso.datetime({ offset: true }).optional(),
  })
  .refine((q) => !q.from || !q.to || Date.parse(q.from) < Date.parse(q.to));
export const DecisionRequest = z.discriminatedUnion("outcome", [
  AccountDecisionRequest.extend({
    outcome: z.literal("account_action"),
    action: z.discriminatedUnion("kind", [
      z.object({ kind: z.literal("restrict"), until: RestrictionRequest.shape.until }),
      z.object({ kind: z.literal("deactivate"), keepProfile: z.boolean().optional() }),
      z.object({ kind: z.enum(["unrestrict", "reactivate"]) }),
    ]),
  }),
  AccountDecisionRequest.extend({ outcome: z.literal("restore_contributions") }),
  z.object({ outcome: z.literal("no_action"), reason: z.literal("none"), ...decisionText }),
  z.object({
    outcome: z.enum(["hide", "restore", "redact", "unredact"]),
    reason: z.enum(MODERATION_REASONS),
    ...decisionText,
  }),
]);
export type DecisionRequest = z.infer<typeof DecisionRequest>;

export const ModerationRequest = z.object({
  target: ModerationTarget,
  reasonCode: z
    .enum(MODERATION_REASONS)
    .optional()
    .describe("Policy code. Older clients supply only a public statement."),
  language: ContentLanguage.optional(),
  action: z.enum(["hide", "restore"]),
  reason: text(3, LIMITS.rationale.max),
});
export type ModerationRequest = z.infer<typeof ModerationRequest>;

// ---------------------------------------------------------------- queries

export const PageQuery = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(20),
  cursor: z.string().max(500).optional(),
});

export type PageQuery = z.infer<typeof PageQuery>;

export const CaseDetailQuery = z.object({ beforeReport: id.optional(), beforeDecision: id.optional() });
export const CaseQuery = PageQuery.extend({
  state: z.enum(CASE_STATES).optional(),
  severity: z.enum(MODERATION_SEVERITIES).optional(),
  reason: z.enum(MODERATION_REASONS).optional(),
  language: ContentLanguage.transform((tag) => canonicalLanguage(tag)!).optional(),
  assignee: z.union([id, z.literal("unassigned")]).optional(),
});
export type CaseQuery = z.infer<typeof CaseQuery>;

export const ListIdeasQuery = PageQuery.extend({
  locale: LocaleQuery.shape.locale,
  language: z
    .string()
    .max(2048)
    .transform((value) => value.split(",").map((tag) => canonicalLanguage(tag.trim())))
    .pipe(z.array(z.string()))
    .optional()
    .describe("Comma-separated BCP 47 tags. Omit to include every language."),
  lens: z.enum(LENS_KEYS).default("newest"),
  topic: z.string().max(80).optional(),
  stage: z.enum(IDEA_STAGES).optional(),
  tag: z.string().max(LIMITS.tag.max).optional(),
  q: z.string().trim().max(200).optional(),
});
export type ListIdeasQuery = z.infer<typeof ListIdeasQuery>;

export const SearchQuery = PageQuery.extend({
  locale: LocaleQuery.shape.locale,
  q: z.string().trim().min(1).max(200),
  kind: z.enum(SEARCH_KINDS).optional(),
  language: ListIdeasQuery.shape.language,
}).refine((q) => !q.cursor || q.kind, { message: "A search cursor requires a kind.", path: ["cursor"] });
export type SearchQuery = z.infer<typeof SearchQuery>;

export const ActivityQuery = PageQuery.extend({
  /** Prefix filter on the action verb, e.g. "moderation." for the public moderation log. */
  action: z.string().max(60).optional(),
});
export type ActivityQuery = z.infer<typeof ActivityQuery>;

export const IdeaClaimsQuery = PageQuery.extend({
  claim: id.optional().describe("Return the link to this claim, for a direct narrative anchor."),
});
export type IdeaClaimsQuery = z.infer<typeof IdeaClaimsQuery>;

export const RevisionsQuery = PageQuery.extend({ status: z.enum(REVISION_STATUSES).optional() });
export type RevisionsQuery = z.infer<typeof RevisionsQuery>;

// ---------------------------------------------------------------- catalog administration

export const TopicTranslationRequest = z.object({
  name: text(1, 80),
  description: text(0, 500),
});
export type TopicTranslationRequest = z.infer<typeof TopicTranslationRequest>;

export const CreateTopicRequest = z.object({
  name: text(2, 80),
  description: optionalText(1_000),
  /** Slug of an existing topic to nest under. */
  parentSlug: z.string().trim().max(80).optional(),
  /** Defaults to a slug derived from the name. */
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]{2,60}$/)
    .optional(),
});
export type CreateTopicRequest = z.infer<typeof CreateTopicRequest>;

export const EvaluationsQuery = PageQuery.extend({
  targetKind: z.enum(EVALUATION_TARGET_KINDS),
  targetId: id,
  /** "current" = latest rating per person; "all" = full history including superseded ratings. */
  history: z.enum(["current", "all"]).default("current"),
});
export type EvaluationsQuery = z.infer<typeof EvaluationsQuery>;

// ---------------------------------------------------------------- registry (OpenAPI components)

/** Named request-body components for the OpenAPI document. Query schemas become parameters instead. */
export const requestRegistry = z.registry<{ id: string }>();
for (const [id, schema] of Object.entries({
  RegisterRequest,
  FederationRegistration,
  AcceptTermsRequest,
  AccountTokenRequest,
  ResendVerificationRequest,
  RevokeOtherSessionsRequest,
  ResetRequest,
  ResetConfirmRequest,
  EmailChangeRequest,
  LoginRequest,
  UpdateProfileRequest,
  DeclareExpertiseRequest,
  ChangePasswordRequest,
  DeleteAccountRequest,
  FactorCode,
  PersonModerationRequest,
  SetRoleRequest,
  IdeaContentInput,
  ProposeIdeaRequest,
  SubmitRevisionRequest,
  DecideRevisionRequest,
  StageTransitionRequest,
  AppointStewardRequest,
  ClaimAssessmentInput,
  AddClaimRequest,
  SourceInput,
  AttachEvidenceRequest,
  WithdrawRequest,
  ArgumentTarget,
  CreateArgumentRequest,
  EvaluationTarget,
  SubmitEvaluationRequest,
  WithdrawEvaluationRequest,
  DeclareInvolvementRequest,
  ProposeRelationRequest,
  CreateInitiativeRequest,
  UpdateInitiativeStatusRequest,
  RecordOutcomeRequest,
  PostCommentRequest,
  ModerationRequest,
  CreateTopicRequest,
  TopicTranslationRequest,
})) {
  requestRegistry.add(schema, { id });
}
