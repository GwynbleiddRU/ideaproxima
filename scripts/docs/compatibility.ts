import { isDeepStrictEqual as equal } from "node:util";
import type { OpenApi, Schema } from "./api-reference";

type Direction = "request" | "response";
type Change = { path: string; detail: string; breaking: boolean };
const bounds = [
  "minimum",
  "exclusiveMinimum",
  "minLength",
  "minItems",
  "maximum",
  "exclusiveMaximum",
  "maxLength",
  "maxItems",
] as const;

// The builder emits acyclic local references, including shared HTTP responses. Resolve each
// document separately so an unchanged reference cannot conceal a changed target.
function resolve(doc: OpenApi) {
  const cache = new Map<string, unknown>();
  function visit(value: unknown): unknown {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value.map(visit);
    const ref = (value as Schema).$ref;
    if (ref) {
      if (!ref.startsWith("#/components/") || Object.keys(value).length !== 1)
        throw new Error("Unsupported reference: " + ref);
      if (!cache.has(ref)) {
        const target = ref
          .slice(2)
          .split("/")
          .reduce<unknown>((node, key) => (node as Record<string, unknown>)?.[key], doc);
        if (!target) throw new Error("Missing reference: " + ref);
        cache.set(ref, null);
        cache.set(ref, visit(target));
      }
      if (!cache.get(ref)) throw new Error("Recursive reference: " + ref);
      return cache.get(ref);
    }
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, visit(v)]));
  }
  return visit(doc.paths) as OpenApi["paths"];
}

/** Compare the JSON Schema subset emitted by buildOpenApiDocument. Fail closed on new constraints. */
export function catalogueChanges(previous: OpenApi, current: OpenApi) {
  const changes: Change[] = [];
  function record(path: string, detail: string, breaking = true) {
    changes.push({ path, detail, breaking });
  }

  function schema(path: string, old: Schema, next: Schema, direction: Direction): void {
    if (equal(old, next)) return;
    const input = direction === "request";
    // Every value sent by the producer must be accepted by the consumer.
    const [sent, accepted] = input ? [old, next] : [next, old];
    // Zod emits both type arrays and anyOf wrappers for nullable fields.
    const union = accepted.anyOf;
    if (
      !sent.anyOf &&
      union?.length === 2 &&
      union.some((branch) => branch.type === "null") &&
      Object.keys(accepted).every((key) =>
        ["anyOf", "description", "deprecated", "x-deprecation"].includes(key),
      )
    ) {
      const nonNull = union.find((branch) => branch.type !== "null");
      if (nonNull) {
        record(path, "relaxed nullability", false);
        return input ? schema(path, old, nonNull, direction) : schema(path, nonNull, next, direction);
      }
    }
    const types = (s: Schema) => [s.type].flat();
    if (!equal(old.type, next.type))
      record(
        path,
        "changed type",
        types(sent).some((t) => !types(accepted).includes(t)),
      );
    if (!equal(old.enum, next.enum)) {
      record(
        path,
        "changed enum",
        !!accepted.enum && (!sent.enum || sent.enum.some((v) => !accepted.enum!.includes(v))),
      );
    }
    for (const key of bounds) {
      if (old[key] === next[key]) continue;
      const bound = accepted[key],
        value = sent[key];
      const lower = key.toLowerCase().includes("min");
      record(
        path,
        "changed " + key,
        bound !== undefined && (value === undefined || (lower ? value < bound : value > bound)),
      );
    }
    for (const key of ["pattern", "format"] as const) {
      if (old[key] !== next[key]) record(path, "changed " + key, accepted[key] !== undefined);
    }
    for (const key of ["items", "propertyNames"] as const) {
      if (old[key] || next[key])
        schema(path + (key === "items" ? "[]" : " keys"), old[key] ?? {}, next[key] ?? {}, direction);
    }
    for (const name of old.required ?? []) {
      if (!next.required?.includes(name)) record(path + "." + name, "no longer required", !input);
    }
    for (const name of next.required ?? []) {
      if (!old.required?.includes(name)) record(path + "." + name, "now required", input);
    }
    for (const [name, prop] of Object.entries(old.properties ?? {})) {
      const field = path + "." + name;
      const replacement = next.properties?.[name];
      if (!replacement) record(field, "removed field");
      else schema(field, prop, replacement, direction);
    }
    for (const [name, prop] of Object.entries(next.properties ?? {})) {
      if (Object.hasOwn(old.properties ?? {}, name)) continue;
      record(path + "." + name, "added field", !input && old.additionalProperties === false);
      if (
        !input &&
        typeof old.additionalProperties === "object" &&
        Object.keys(old.additionalProperties).length
      )
        schema(path + "." + name, old.additionalProperties, prop, direction);
    }
    if (!equal(old.additionalProperties, next.additionalProperties)) {
      const extra = (s: Schema) => s.additionalProperties ?? true;
      if (extra(sent) === false || extra(accepted) === true)
        record(path, "changed additional properties", false);
      else if (typeof old.additionalProperties === "object" && typeof next.additionalProperties === "object")
        schema(path + ".*", old.additionalProperties, next.additionalProperties, direction);
      else record(path, "changed additional properties");
    }
    // oneOf branches are exclusive. Adding an overlapping branch can reject a formerly valid input.
    for (const key of ["anyOf", "oneOf", "allOf"] as const) {
      const before = old[key],
        after = next[key];
      if (!before && !after) continue;
      if (!before || !after || before.length !== after.length)
        record(path, "changed " + key + " alternatives");
      else before.forEach((s, i) => schema(path + " " + key + "[" + i + "]", s, after[i]!, direction));
    }
    if (!equal(old["x-deprecation"], next["x-deprecation"]))
      record(path, "changed deprecation notice", false);
    for (const key of new Set([...Object.keys(old), ...Object.keys(next)])) {
      if (handled.has(key)) continue;
      if (!equal(old[key as keyof Schema], next[key as keyof Schema])) record(path, "changed " + key);
    }
  }

  const before = resolve(previous),
    after = resolve(current);
  for (const name of Object.keys(previous.components.schemas)) {
    if (!Object.hasOwn(current.components.schemas, name)) record(name, "removed component");
  }
  if (!equal(previous.components.securitySchemes, current.components.securitySchemes))
    record("Authentication", "changed security schemes");
  for (const [path, methods] of Object.entries(before)) {
    for (const [method, old] of Object.entries(methods)) {
      const label = method.toUpperCase() + " " + path;
      const next = after[path]?.[method];
      if (!next) {
        record(label, "removed endpoint");
        continue;
      }
      if (equal(old, next)) continue;
      if (old.operationId !== next.operationId) record(label, "renamed operation");
      if (!equal(old.security, next.security)) record(label, "changed authentication");
      for (const key of ["x-deprecation", "x-rate-limits", "x-cache", "x-mutates"] as const)
        if (!equal(old[key], next[key])) record(label, "changed " + key.slice(2), key === "x-mutates");
      const paramKey = (p: (typeof old.parameters)[number]) => p.in + " " + p.name;
      const params = new Map(next.parameters.map((p) => [paramKey(p), p]));
      for (const param of old.parameters) {
        const key = paramKey(param),
          at = label + " " + key;
        const replacement = params.get(key);
        if (!replacement) record(at, "removed parameter");
        else {
          if (!!param.required !== !!replacement.required)
            record(at, "changed requirement", !!replacement.required);
          schema(at, param.schema, replacement.schema, "request");
        }
        params.delete(key);
      }
      for (const [key, param] of params) record(label + " " + key, "added parameter", !!param.required);
      const oldBody = old.requestBody,
        newBody = next.requestBody;
      if (oldBody && !newBody) record(label, "removed request body");
      if (newBody && !oldBody) record(label, "added request body", !!newBody.required);
      if (oldBody && newBody) {
        if (!!newBody.required !== !!oldBody.required)
          record(label, "changed body requirement", !!newBody.required);
        for (const [media, body] of Object.entries(oldBody.content)) {
          const replacement = newBody.content[media];
          if (!replacement) record(label, "removed request " + media);
          else schema(label + " request " + media, body.schema, replacement.schema, "request");
        }
        for (const media of Object.keys(newBody.content))
          if (!oldBody.content[media]) record(label, "added request " + media, false);
      }
      for (const [status, response] of Object.entries(old.responses)) {
        const at = label + " " + status;
        const replacement = next.responses[status];
        if (!replacement) {
          record(at, "removed status");
          continue;
        }
        for (const [name, header] of Object.entries(response.headers ?? {})) {
          const h = replacement.headers?.[name];
          if (!h || (header.required && !h.required)) record(at, "missing header " + name);
          else schema(at + " " + name, header.schema, h.schema, "response");
        }
        for (const name of Object.keys(replacement.headers ?? {}))
          if (!response.headers?.[name]) record(at, "added header " + name, false);
        for (const [media, body] of Object.entries(response.content ?? {})) {
          const result = replacement.content?.[media];
          if (!result) record(at, "removed response " + media);
          else schema(at + " " + media, body.schema, result.schema, "response");
        }
        for (const media of Object.keys(replacement.content ?? {}))
          if (!response.content?.[media]) record(at, "added response " + media);
      }
      for (const status of Object.keys(next.responses))
        if (!old.responses[status]) record(label, "added status " + status);
    }
  }
  for (const [path, methods] of Object.entries(after))
    for (const method of Object.keys(methods))
      if (!before[path]?.[method]) record(method.toUpperCase() + " " + path, "added endpoint", false);
  return changes;
}

const handled = new Set([
  "type",
  "enum",
  "description",
  ...bounds,
  "format",
  "pattern",
  "items",
  "propertyNames",
  "properties",
  "required",
  "additionalProperties",
  "anyOf",
  "oneOf",
  "allOf",
  "deprecated",
  "x-deprecation",
]);
