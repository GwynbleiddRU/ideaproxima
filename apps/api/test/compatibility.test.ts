import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { z } from "zod";
import { baseline, releases, renderChangelog } from "../../../scripts/docs/api-changelog";
import { buildOpenApiDocument } from "@ideaproxima/contracts";
import { catalogueChanges } from "../../../scripts/docs/compatibility";
import type { OpenApi, Schema } from "../../../scripts/docs/api-reference";

function fixture() {
  const ref = (name: string) => ({ $ref: "#/components/schemas/" + name });
  const json = (schema: Schema) => ({ content: { "application/json": { schema } } });
  const input = {
    type: "object",
    properties: { kind: { type: "string", enum: ["a", "b"] } },
    required: ["kind"],
  };
  const output = {
    type: "object",
    additionalProperties: false,
    required: ["state"],
    properties: { state: { type: "string", enum: ["ready", "done"] }, note: { type: "string" } },
  };
  const op = {
    operationId: "create",
    parameters: [] as { name: string; in: string; required: boolean; schema: Schema }[],
    requestBody: { required: true, ...json(ref("Input")) },
    responses: { "201": json({ type: "array", items: ref("Result") }) },
  };
  const doc: OpenApi = {
    paths: { "/v1/items": { post: op } },
    components: { schemas: { Input: input, Result: output } },
  };
  return { doc, op, input, output };
}

describe("directional /v1 compatibility", () => {
  it("preserves Decision 14 and all subsequent releases", () => {
    expect(createHash("sha256").update(baseline).digest("hex")).toBe(
      "e2c0a19dd5afb3b5f67dc04c440560745c1d03bd234c8cee69f04aa53cea8974",
    );
    const current = buildOpenApiDocument() as unknown as OpenApi;
    for (const { label, doc } of releases())
      expect(
        catalogueChanges(doc, current).filter((change) => change.breaking),
        label,
      ).toEqual([]);
  });

  it("keeps historical changes in their release when generating the next delta", () => {
    const first = fixture(),
      second = fixture();
    second.doc.paths["/v1/new"] = { post: { ...structuredClone(second.op), operationId: "other" } };
    const current = structuredClone(second.doc);
    current.paths["/v1/items"]!.post!.parameters.push({
      name: "sort",
      in: "query",
      required: false,
      schema: { type: "string" },
    });
    const log = renderChangelog(current, [
      { label: "first", doc: first.doc },
      { label: "second", doc: second.doc },
    ]);
    expect(log).toContain(
      "## Unreleased\n\n- `POST /v1/items query sort` — added parameter\n\n## second\n\n- `POST /v1/new` — added endpoint",
    );
  });
  const breaking = (change: (f: ReturnType<typeof fixture>) => void) => {
    const next = fixture();
    change(next);
    return catalogueChanges(fixture().doc, next.doc).filter((c) => c.breaking);
  };

  it.each<[string, (f: ReturnType<typeof fixture>) => void]>([
    [
      "removed endpoint",
      ({ doc }) => {
        doc.paths = {};
      },
    ],
    [
      "renamed operation",
      ({ op }) => {
        op.operationId = "replace";
      },
    ],
    [
      "narrower request enum",
      ({ input }) => {
        input.properties.kind.enum.pop();
      },
    ],
    [
      "required request field",
      ({ input }) => {
        input.required.push("extra");
        Object.assign(input.properties, { extra: { type: "string" } });
      },
    ],
    [
      "required query parameter",
      ({ op }) => {
        op.parameters.push({ name: "x", in: "query", required: true, schema: { type: "string" } });
      },
    ],
    [
      "removed success status",
      ({ op }) => {
        Reflect.deleteProperty(op.responses, "201");
      },
    ],
    [
      "removed optional response field",
      ({ output }) => {
        Reflect.deleteProperty(output.properties, "note");
      },
    ],
    [
      "optional formerly guaranteed field",
      ({ output }) => {
        output.required = [];
      },
    ],
    [
      "changed nested type",
      ({ output }) => {
        output.properties.note.type = "integer";
      },
    ],
    [
      "nullable response",
      ({ output }) => {
        Object.assign(output.properties.note, { type: ["string", "null"] });
      },
    ],
    [
      "new null union branch",
      ({ output }) => {
        Object.assign(output.properties, { note: { anyOf: [{ type: "string" }, { type: "null" }] } });
      },
    ],
    [
      "wider response enum",
      ({ output }) => {
        output.properties.state.enum.push("new");
      },
    ],
    [
      "closed response extension",
      ({ output }) => {
        Object.assign(output.properties, { extra: { type: "integer" } });
      },
    ],
    [
      "tighter request limit",
      ({ input }) => {
        Object.assign(input.properties.kind, { maxLength: 1 });
      },
    ],
  ])("rejects %s", (_label, change) => expect(breaking(change)).not.toHaveLength(0));

  it("allows additional operations, optional inputs, wider inputs and narrower outputs", () => {
    expect(
      breaking(({ doc, op, input, output }) => {
        doc.paths["/v1/other"] = { post: { ...op, operationId: "other" } };
        op.parameters.push({ name: "filter", in: "query", required: false, schema: { type: "string" } });
        Object.assign(input.properties, { extra: { type: "string" } });
        input.properties.kind.enum.push("c");
        output.properties.state.enum.pop();
      }),
    ).toEqual([]);
  });

  it("allows a new response field in an open object and relaxes nullability only in the safe direction", () => {
    const old = fixture();
    old.output.additionalProperties = true;
    Object.assign(old.output.properties, { note: { anyOf: [{ type: "string" }, { type: "null" }] } });
    const next = fixture();
    next.output.additionalProperties = true;
    Object.assign(next.output.properties, { extra: { type: "integer" } });
    Object.assign(next.input.properties, { kind: { anyOf: [old.input.properties.kind, { type: "null" }] } });
    expect(catalogueChanges(old.doc, next.doc).filter((change) => change.breaking)).toEqual([]);
    expect(
      catalogueChanges(next.doc, old.doc)
        .filter((change) => change.breaking)
        .map((c) => c.path),
    ).toEqual(expect.arrayContaining([expect.stringContaining(".kind"), expect.stringContaining(".note")]));
  });

  it("checks referenced 429 headers, even when the operation itself did not change", () => {
    const old = buildOpenApiDocument() as unknown as OpenApi;
    const next = structuredClone(old);
    const components = next.components as unknown as {
      responses: { RateLimited: { headers: Record<string, unknown> } };
    };
    delete components.responses.RateLimited.headers["Retry-After"];
    expect(catalogueChanges(old, next)).toContainEqual({
      path: "GET /v1 429",
      detail: "missing header Retry-After",
      breaking: true,
    });
  });

  it("rejects an extension that the original strict telemetry decoder cannot read", () => {
    const body = { ok: true, extra: 1 };
    // Keep the 128ba86 telemetry reader independent of future server-side schema edits.
    const decoder = z.strictObject({ ok: z.literal(true) });
    expect(decoder.safeParse({ ok: true }).success).toBe(true);
    expect(decoder.safeParse(body).success).toBe(false);
    const old = JSON.parse(baseline) as OpenApi;
    const next = structuredClone(old);
    const schema = next.paths["/v1/telemetry"]!.post!.responses["200"]!.content!["application/json"]!.schema;
    schema.properties!.extra = { type: "integer" };
    expect(catalogueChanges(old, next)).toContainEqual({
      path: "POST /v1/telemetry 200 application/json.extra",
      detail: "added field",
      breaking: true,
    });
  });
});
