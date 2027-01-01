import { defineGwenModule } from "@gwenjs/kit/module";
import type { InspectorOptions } from "./types.js";

export type { InspectorOptions } from "./types.js";

export default defineGwenModule<InspectorOptions>({
  meta: { name: "@gwenjs/inspector", configKey: "inspector" },
  setup(options, kit) {
    kit.addPlugin({
      src: "@gwenjs/inspector",
      export: "InspectorPlugin",
      name: "@gwenjs/inspector",
      provides: [],
      requires: { services: ["introspection"], optional: ["screenService"] },
      devOnly: true,
      options,
    });
  },
});
