import { describe, expect, it } from "vitest";
import { readText } from "./support/repo.js";

describe.each([
  {
    lang: "en",
    api: "docs/api/index.md",
    sections: ["scene stack", "systems", "plugins", "services", "hook listener", "debug: true"],
  },
  {
    lang: "fr",
    api: "docs/fr/api/index.md",
    sections: ["pile de scènes", "systèmes", "plugins", "services", "écouteurs", "debug: true"],
  },
])("api page ($lang)", ({ api, sections }) => {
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

  it("describes the panel: toggle, paging, polling and READ_FAILED", () => {
    const text = readText(api);
    expect(text).toMatch(/^### (Panel|Panneau)$/m);
    for (const name of ["shadow", "pollMs", "`revisions()`", "INSPECTOR:READ_FAILED"]) {
      expect(text, name).toContain(name);
    }
  });

  it("names the sections the panel lists", () => {
    const text = readText(api);
    for (const name of sections) expect(text, name).toContain(name);
  });
});

describe.each([
  { lang: "en", api: "docs/api/index.md" },
  { lang: "fr", api: "docs/fr/api/index.md" },
])("module section ($lang)", ({ api }) => {
  it("shows how to import and call the module and says it is dev only", () => {
    const text = readText(api);
    expect(text).toMatch(/^## Module$/m);
    for (const name of [
      'import inspector from "@gwenjs/inspector/module"',
      "modules: [inspector(",
      "devOnly",
      "__GWEN_DEV__",
    ]) {
      expect(text, name).toContain(name);
    }
  });
});

describe.each([
  { lang: "en", page: "docs/api/errors.md" },
  { lang: "fr", page: "docs/fr/api/errors.md" },
])("errors page READ_FAILED ($lang)", ({ page }) => {
  it("says the panel raises it, not that it is reserved", () => {
    const text = readText(page);
    expect(text).not.toMatch(/reserved|réservé/);
    expect(text).toContain("engine.logger");
  });
});
