import { afterAll, describe, expect, it } from "vitest";
import { chunksOf, cleanBuilds } from "../support/build.js";

/**
 * Strings that only the inspector code can put in a chunk. `@gwenjs/inspector` is not one of them:
 * the build bundles `gwen.config.ts`, and its `modules` list names the package.
 */
const INSPECTOR_STRINGS = [
  "InspectorPlugin",
  "GwenInspectorError",
  "INSPECTOR:",
  "data-gwen-inspector",
  "Timing needs debug: true.",
  "__GWEN_INSPECTOR__",
  "Simulation held: ",
  "Simulation running",
];

afterAll(cleanBuilds);

describe("build of an app that lists @gwenjs/inspector", () => {
  it("prod build of a fixture app with the module contains no inspector code", async () => {
    const chunks = await chunksOf("production");
    const found = Object.entries(chunks).flatMap(([name, text]) =>
      INSPECTOR_STRINGS.filter((marker) => text.includes(marker)).map(
        (marker) => `${name}: ${marker}`,
      ),
    );
    expect(found).toEqual([]);
    expect(Object.keys(chunks)).toHaveLength(1);
  });

  it("a development build of the same app holds the inspector in a chunk of its own", async () => {
    const chunks = await chunksOf("development");
    expect(Object.keys(chunks)).toHaveLength(2);
    const text = Object.values(chunks).join("\n");
    expect(INSPECTOR_STRINGS.filter((marker) => !text.includes(marker))).toEqual([]);
  });
});
