import { defineConfig } from "@gwenjs/app";
import inspector from "@gwenjs/inspector/module";
import { expectTypeOf, test } from "vitest";

test("the call of the imported module is an entry of modules, typed by InspectorOptions", () => {
  expectTypeOf(defineConfig).toBeCallableWith({
    modules: [inspector({ open: true, pageSize: 20 })],
  });
  expectTypeOf(defineConfig).toBeCallableWith({ modules: [inspector] });
});

test("a wrong option key or type in the call is a type error", () => {
  // @ts-expect-error `page` is not an option of the inspector
  inspector({ page: 20 });
  // @ts-expect-error `pollMs` is a number
  inspector({ pollMs: "fast" });
});

test("no package augments the config: a top-level inspector section is a type error", () => {
  defineConfig({
    modules: [inspector],
    // @ts-expect-error the options of the inspector are the argument of its call
    inspector: { open: true },
  });
});
