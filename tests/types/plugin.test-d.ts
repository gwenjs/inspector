import type { GwenPluginProvidedKeys } from "@gwenjs/kit/plugin";
import type { GwenModuleOptions } from "@gwenjs/schema";
import { expectTypeOf, test } from "vitest";
import type { InspectorOptions, InspectorPlugin } from "../../src/index.js";

test("the plugin provides no service key", () => {
  expectTypeOf<GwenPluginProvidedKeys<typeof InspectorPlugin>>().toBeNever();
});

test("gwen.config.ts reads the inspector key typed as InspectorOptions", () => {
  expectTypeOf<GwenModuleOptions["inspector"]>().toEqualTypeOf<InspectorOptions | undefined>();
});
