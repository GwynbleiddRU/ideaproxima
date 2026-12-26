import { compileMessageOrThrow, type CompiledMessage } from "@lingui/message-utils/compileMessage";

export type Catalogue = Readonly<Record<string, string>>;
type Issue = { id: string; detail: string };

export function checkCatalogue(source: Catalogue, draft: Catalogue, intl: string, syntax: "icu" | "text") {
  const issues: Issue[] = [];
  let valid = 0;
  for (const [id, english] of Object.entries(source)) {
    const translated = draft[id];
    if (!translated?.trim()) {
      issues.push({ id, detail: "missing message" });
      continue;
    }
    const result = syntax === "icu" ? checkMessage(english, translated, intl) : { issues: [] };
    if (result.issues.length) issues.push(...result.issues.map((detail) => ({ id, detail })));
    else valid++;
  }
  for (const id of Object.keys(draft)) {
    if (!Object.hasOwn(source, id)) issues.push({ id, detail: "unknown message" });
  }
  return { issues, valid };
}

export function checkMessage(source: string, draft: string, intl: string) {
  const english = compileMessageOrThrow(source);
  let compiled: CompiledMessage;
  try {
    compiled = compileMessageOrThrow(draft);
  } catch (error) {
    return { issues: ["invalid ICU: " + (error instanceof Error ? error.message : String(error))] };
  }
  const issues: string[] = [];
  const expected = describe(english);
  const actual = describe(compiled, intl, issues);
  if (actual.join("\n") !== expected.join("\n")) issues.push("placeholders differ from the English source");
  return { compiled, issues };
}

function describe(message: CompiledMessage, intl?: string, issues?: string[]) {
  const placeholders = new Set<string>();
  function visit(tokens: CompiledMessage) {
    for (const token of tokens) {
      if (typeof token === "string") {
        for (const tag of token.matchAll(/<\/?\d+\s*\/?>/g)) placeholders.add(tag[0].replace(/\s/g, ""));
        continue;
      }
      const [name, type, format] = token;
      if (type !== "plural" && type !== "selectordinal" && type !== "select") {
        placeholders.add(JSON.stringify([name, type, format]));
        continue;
      }
      // Lingui compiles exact numeric selectors to keys without the leading "=".
      const { offset, ...choices } = format as { offset?: number } & Record<string, CompiledMessage>;
      const keys = Object.keys(choices);
      const selectors = type === "select" ? keys : keys.filter((key) => /^-?\d/.test(key));
      placeholders.add(JSON.stringify([name, type, offset ?? 0, selectors.sort()]));
      if (intl && issues && type !== "select") {
        const rule = type === "plural" ? "cardinal" : "ordinal";
        const required = new Intl.PluralRules(intl, { type: rule }).resolvedOptions().pluralCategories;
        const missing = required.filter((category) => !Object.hasOwn(choices, category)).sort();
        if (missing.length) issues.push(name + " is missing " + rule + " categories " + missing.join(", "));
      }
      for (const branch of Object.values(choices)) visit(branch);
    }
  }
  visit(message);
  return [...placeholders].sort();
}

/** Compile valid overrides only. Missing messages use the English formatter. */
export function compileOverrides(source: Catalogue, draft: Catalogue, intl: string) {
  const messages: Record<string, CompiledMessage> = {};
  for (const [id, text] of Object.entries(draft)) {
    if (!Object.hasOwn(source, id) || !text.trim()) continue;
    const result = checkMessage(source[id]!, text, intl);
    if (!result.issues.length && result.compiled) messages[id] = result.compiled;
  }
  return messages;
}
