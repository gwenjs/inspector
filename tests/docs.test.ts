import { describe, expect, it } from "vitest";
import { readText } from "./support/repo.js";

describe.each([
  { lang: "en", api: "docs/api/index.md" },
  { lang: "fr", api: "docs/fr/api/index.md" },
])("api page ($lang)", ({ api }) => {
  it("documents every public symbol under its own heading", () => {
    const text = readText(api);
    for (const symbol of ["InspectorPlugin", "InspectorErrorCodes", "GwenInspectorError"]) {
      expect(text, symbol).toMatch(new RegExp(`^## ${symbol}$`, "m"));
    }
  });

  it("names the options, the requirement, the absence error and the console handle", () => {
    const text = readText(api);
    for (const name of [
      "`pageSize`",
      "`pollMs`",
      "`open`",
      'requires: { services: ["introspection"] }',
      "CORE:PLUGIN_DEPENDENCY_",
      "CORE:PLUGIN_OPTIONS_INVALID",
      "__GWEN_INSPECTOR__",
    ]) {
      expect(text, name).toContain(name);
    }
  });
});
