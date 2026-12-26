import { expect, it } from "vitest";
import { checkCatalogue, checkMessage, compileOverrides } from "../build/catalogue-quality";

it("reports missing, extra, malformed and incompatible ICU messages", () => {
  const source = { missing: "Hello", syntax: "Hello {name}", args: "Hello {name}", rich: "See <0/>" };
  const draft = {
    syntax: "Hola {name, plural, other {Incomplete}",
    args: "Hola {other}",
    rich: "Ver",
    extra: "Extra",
  };
  const report = checkCatalogue(source, draft, "es", "icu");
  expect(report.valid).toBe(0);
  expect(report.issues).toEqual([
    { id: "missing", detail: "missing message" },
    { id: "syntax", detail: expect.stringMatching(/^invalid ICU/) },
    { id: "args", detail: "placeholders differ from the English source" },
    { id: "rich", detail: "placeholders differ from the English source" },
    { id: "extra", detail: "unknown message" },
  ]);
  expect(compileOverrides(source, draft, "es")).toEqual({});
});

it("checks target plural forms inside selects and preserves exact selectors", () => {
  const source =
    "{mode, select, show {{count, plural, =0 {None} one {One} other {# entries}}} other {Hidden}}";
  const draft = "{mode, select, show {{count, plural, =0 {なし} other {# 件}}} other {非表示}}";
  expect(checkMessage(source, draft, "ja").issues).toEqual([]);
  expect(checkMessage(source, draft, "ar").issues).toEqual([
    "count is missing cardinal categories few, many, one, two, zero",
  ]);
  expect(checkMessage(source, draft.replace("=0 {なし} ", ""), "ja").issues).toEqual([
    "placeholders differ from the English source",
  ]);
});
