import type { GwenPluginProvidedKeys } from "@gwenjs/kit/plugin";
import { expectTypeOf, test } from "vitest";
import type { InspectorPlugin } from "../../src/index.js";

test("the plugin provides no service key", () => {
  expectTypeOf<GwenPluginProvidedKeys<typeof InspectorPlugin>>().toBeNever();
});
