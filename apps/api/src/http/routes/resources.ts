import { Hono } from "hono";
import {
  AttachEvidenceRequest,
  CreateArgumentRequest,
  EvaluationsQuery,
  ModerationRequest,
  ReportRequest,
  CaseQuery,
  CaseDetailQuery,
  DecisionRequest,
  AccountDecisionRequest,
  RestrictionRequest,
  ExternalNoticeRequest,
  AppealRequest,
  StatsQuery,
  PageQuery,
  ProposeRelationRequest,
  RecordOutcomeRequest,
  SourceInput,
  SubmitEvaluationRequest,
  UpdateInitiativeStatusRequest,
  WithdrawEvaluationRequest,
  WithdrawRequest,
} from "@ideaproxima/contracts";
import * as graph from "../../modules/graph/service";
import * as knowledge from "../../modules/knowledge/service";
import { moderate, decideCase, decideAccount } from "../../modules/moderation/service";
import { fileAppeal, recordExternalNotice } from "../../modules/moderation/appeals";
import { moderationStats } from "../../modules/moderation/stats";
import { moderationInbox } from "../../modules/moderation/notices";
import { fileReport, getCase, listCases, assignCase } from "../../modules/moderation/cases";
import * as practice from "../../modules/practice/service";
import * as signals from "../../modules/signals/service";
import type { AppEnv } from "../env";
import { jsonBody, queryOf, uuidParam } from "../input";

/** Resources with their own identity, addressed directly by id (claims are shared across ideas, etc.). */
export const resourceRoutes = new Hono<AppEnv>()
  // ---- claims, evidence, sources
  .get("/claims/:claim", async (c) => c.json(await knowledge.getClaim(c.get("ctx"), uuidParam(c, "claim"))))
  .get("/claims/:claim/evidence", async (c) =>
    c.json(await knowledge.listClaimEvidence(c.get("ctx"), uuidParam(c, "claim"), queryOf(c, PageQuery))),
  )
  .get("/claims/:claim/arguments", async (c) =>
    c.json(await knowledge.listClaimArguments(c.get("ctx"), uuidParam(c, "claim"), queryOf(c, PageQuery))),
  )
  .post("/claims/:claim/evidence", async (c) =>
    c.json(
      await knowledge.attachEvidence(
        c.get("ctx"),
        uuidParam(c, "claim"),
        await jsonBody(c, AttachEvidenceRequest),
      ),
      201,
    ),
  )
  .post("/evidence/:evidence/withdraw", async (c) =>
    c.json(
      await knowledge.withdrawEvidence(
        c.get("ctx"),
        uuidParam(c, "evidence"),
        (await jsonBody(c, WithdrawRequest)).reason,
      ),
    ),
  )
  .post("/sources", async (c) => {
    const { source, created } = await knowledge.registerSource(c.get("ctx"), await jsonBody(c, SourceInput));
    return c.json(source, created ? 201 : 200);
  })
  .get("/sources/:source", async (c) =>
    c.json(await knowledge.getSource(c.get("ctx"), uuidParam(c, "source"))),
  )

  // ---- arguments
  .post("/arguments", async (c) =>
    c.json(await knowledge.createArgument(c.get("ctx"), await jsonBody(c, CreateArgumentRequest)), 201),
  )
  .get("/arguments/:argument", async (c) =>
    c.json(await knowledge.getArgument(c.get("ctx"), uuidParam(c, "argument"), queryOf(c, PageQuery))),
  )
  .post("/arguments/:argument/withdraw", async (c) =>
    c.json(await knowledge.withdrawArgument(c.get("ctx"), uuidParam(c, "argument"))),
  )

  // ---- evaluations (raw observations are public)
  .get("/evaluations", async (c) =>
    c.json(await signals.listEvaluations(c.get("ctx"), queryOf(c, EvaluationsQuery))),
  )
  .post("/evaluations", async (c) =>
    c.json(await signals.submitEvaluation(c.get("ctx"), await jsonBody(c, SubmitEvaluationRequest))),
  )
  .post("/evaluations/withdraw", async (c) =>
    c.json(await signals.withdrawEvaluation(c.get("ctx"), await jsonBody(c, WithdrawEvaluationRequest))),
  )

  // ---- graph
  .post("/relations", async (c) =>
    c.json(await graph.proposeRelation(c.get("ctx"), await jsonBody(c, ProposeRelationRequest)), 201),
  )
  .post("/relations/:relation/retract", async (c) => {
    await graph.retractRelation(c.get("ctx"), uuidParam(c, "relation"));
    return c.json({ ok: true });
  })

  // ---- initiatives & outcomes
  .get("/initiatives/:initiative", async (c) =>
    c.json(await practice.getInitiative(c.get("ctx"), uuidParam(c, "initiative"))),
  )
  .post("/initiatives/:initiative/status", async (c) =>
    c.json(
      await practice.updateInitiativeStatus(
        c.get("ctx"),
        uuidParam(c, "initiative"),
        await jsonBody(c, UpdateInitiativeStatusRequest),
      ),
    ),
  )
  .post("/initiatives/:initiative/outcomes", async (c) =>
    c.json(
      await practice.recordOutcome(
        c.get("ctx"),
        uuidParam(c, "initiative"),
        await jsonBody(c, RecordOutcomeRequest),
      ),
      201,
    ),
  )

  // ---- moderation (the log is public: GET /v1/activity?action=moderation.)
  .post("/reports", async (c) => c.json(await fileReport(c.get("ctx"), await jsonBody(c, ReportRequest))))
  .get("/me/moderation", async (c) => c.json(await moderationInbox(c.get("ctx"), queryOf(c, PageQuery))))
  .get("/moderation/stats", async (c) => c.json(await moderationStats(c.get("ctx"), queryOf(c, StatsQuery))))
  .post("/moderation/notices", async (c) =>
    c.json(await recordExternalNotice(c.get("ctx"), await jsonBody(c, ExternalNoticeRequest))),
  )
  .post("/moderation/decisions/:decision/appeal", async (c) =>
    c.json(await fileAppeal(c.get("ctx"), uuidParam(c, "decision"), await jsonBody(c, AppealRequest))),
  )
  .post("/people/:handle/restrict", async (c) => {
    const input = await jsonBody(c, RestrictionRequest);
    return c.json(
      await decideAccount(c.get("ctx"), c.req.param("handle"), {
        ...input,
        outcome: "account_action",
        action: { kind: "restrict", until: input.until },
      }),
    );
  })
  .post("/people/:handle/unrestrict", async (c) =>
    c.json(
      await decideAccount(c.get("ctx"), c.req.param("handle"), {
        ...(await jsonBody(c, AccountDecisionRequest)),
        outcome: "account_action",
        action: { kind: "unrestrict" },
      }),
    ),
  )
  .post("/moderation/people/:handle/hide-contributions", async (c) =>
    c.json(
      await decideAccount(c.get("ctx"), c.req.param("handle"), {
        ...(await jsonBody(c, AccountDecisionRequest)),
        outcome: "hide_contributions",
      }),
    ),
  )
  .get("/moderation/cases", async (c) => c.json(await listCases(c.get("ctx"), queryOf(c, CaseQuery))))
  .get("/moderation/cases/:case", async (c) =>
    c.json(await getCase(c.get("ctx"), uuidParam(c, "case"), queryOf(c, CaseDetailQuery))),
  )
  .post("/moderation/cases/:case/claim", async (c) =>
    c.json(await assignCase(c.get("ctx"), uuidParam(c, "case"), true)),
  )
  .post("/moderation/cases/:case/release", async (c) =>
    c.json(await assignCase(c.get("ctx"), uuidParam(c, "case"), false)),
  )
  .post("/moderation/cases/:case/decision", async (c) =>
    c.json(await decideCase(c.get("ctx"), uuidParam(c, "case"), await jsonBody(c, DecisionRequest))),
  )
  .post("/moderation", async (c) =>
    c.json(await moderate(c.get("ctx"), await jsonBody(c, ModerationRequest))),
  );
