import { describe, expect, it } from "vitest";
import * as inspector from "../src/index.js";
import { isRecord, readText } from "./support/repo.js";

const CODES = [
  "INSPECTOR:CONTRACT_VERSION_MISMATCH",
  "INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER",
  "INSPECTOR:READ_FAILED",
];

/** `InspectorErrorCodes` as a list of values. An absent export is an assertion failure, not a TypeError. */
function codes(): string[] {
  const table: unknown = Reflect.get(inspector, "InspectorErrorCodes");
  expect(isRecord(table), "InspectorErrorCodes is exported").toBe(true);
  return isRecord(table) ? Object.values(table).map(String) : [];
}

/** The error class, or `undefined` when it is not exported. */
function errorClass(): unknown {
  return Reflect.get(inspector, "GwenInspectorError");
}

describe("InspectorErrorCodes", () => {
  it("lists exactly the three INSPECTOR: codes", () => {
    expect(codes().sort()).toEqual(CODES);
  });

  it("every code matches ^INSPECTOR:[A-Z][A-Z0-9_]*$", () => {
    const found = codes();
    expect(found.length).toBeGreaterThan(0);
    for (const code of found) expect(code).toMatch(/^INSPECTOR:[A-Z][A-Z0-9_]*$/);
  });
});

describe.each([
  { lang: "en", page: "docs/api/errors.md" },
  { lang: "fr", page: "docs/fr/api/errors.md" },
])("errors page ($lang)", ({ page }) => {
  it("has one anchor per INSPECTOR: code, on the fragment GwenInspectorError links to", () => {
    const text = readText(page);
    for (const code of CODES) {
      const fragment = code.toLowerCase().replace(/[:_]/g, "-");
      expect(text, code).toContain(`### ${code} {#${fragment}}`);
    }
  });
});

describe("GwenInspectorError", () => {
  it("carries the code, links to the Pages docs and keeps the hint for dev only", () => {
    const Ctor = errorClass();
    expect(typeof Ctor, "GwenInspectorError is exported").toBe("function");
    if (typeof Ctor !== "function") return;
    const cause = new TypeError("boom");
    const error: unknown = Reflect.construct(Ctor, [
      "INSPECTOR:READ_FAILED",
      "The read failed.",
      { composable: "InspectorPlugin", cause },
    ]);
    expect(error).toMatchObject({
      name: "GwenInspectorError",
      code: "INSPECTOR:READ_FAILED",
      composable: "InspectorPlugin",
      cause,
      docsUrl: "https://gwenjs.github.io/inspector/api/errors#inspector-read-failed",
    });
    expect(isRecord(error) && error.hint === undefined).toBe(!__GWEN_DEV__);
  });
});
