import { describePluginConformance } from "@gwenjs/plugin-conformance/vitest";
import { describe } from "vitest";

// The plugin requires the dev-only `introspection` service: the rows that boot an engine run in the dev project.
// The prod rejection is `tests/integration/stack.test.ts`.
describe.runIf(__GWEN_DEV__)("dev engine", () => {
  describePluginConformance({
    packageName: "@gwenjs/inspector",
    factories: [{ export: "InspectorPlugin" }],
  });
});
