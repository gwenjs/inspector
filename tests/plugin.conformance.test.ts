import { describePluginConformance } from "@gwenjs/plugin-conformance/vitest";

describePluginConformance({
  packageName: "@gwenjs/inspector",
  factories: [{ export: "InspectorPlugin" }],
});
