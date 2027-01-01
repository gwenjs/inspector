import type { GwenKit, PluginDeclaration } from "@gwenjs/schema";
import { describe, expect, it } from "vitest";
import inspectorModule from "../src/module.js";

/** A kit that records the plugin declarations and ignores every other call. */
function recordingKit(recorded: PluginDeclaration[]): GwenKit {
  const kit = {
    addPlugin: (declaration: PluginDeclaration) => {
      recorded.push(declaration);
    },
    addAutoImports() {},
    addVitePlugin() {},
    addSourceTransform() {},
    extendViteConfig() {},
    hook() {},
    options: {},
    useFeature(): void {},
  };
  return kit;
}

async function runModule(options: Parameters<typeof inspectorModule.setup>[0]) {
  const recorded: PluginDeclaration[] = [];
  await inspectorModule.setup(options, recordingKit(recorded));
  return recorded;
}

describe("module", () => {
  it("the module default export has meta.name @gwenjs/inspector and adds a PluginDeclaration", async () => {
    const plugins = await runModule({});
    expect(inspectorModule.meta?.name).toBe("@gwenjs/inspector");
    expect(inspectorModule.meta?.configKey).toBe("inspector");
    expect(plugins).toHaveLength(1);
    expect(plugins[0]).toMatchObject({
      src: "@gwenjs/inspector",
      export: "InspectorPlugin",
      name: "@gwenjs/inspector",
      provides: [],
    });
    expect(plugins[0]).not.toHaveProperty("setup");
  });

  it("the declaration is devOnly", async () => {
    const plugins = await runModule({});
    expect(plugins[0]?.devOnly).toBe(true);
  });

  it("the declaration requires the introspection service", async () => {
    const plugins = await runModule({});
    expect(plugins[0]?.requires).toEqual({ services: ["introspection"], optional: ["screenService"] });
  });

  it("the module passes its options to the declaration as data", async () => {
    const plugins = await runModule({ open: true, pageSize: 20, pollMs: 500 });
    expect(plugins[0]?.options).toEqual({ open: true, pageSize: 20, pollMs: 500 });
  });
});
