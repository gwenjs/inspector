import { defineComponent, type GwenEngine } from "#gwen/core";
import { Types, type EntityId } from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import { InspectorPlugin } from "../../src/index.js";
import { consoleHandle, openRealEngine, releaseAll } from "../support/engines.js";

afterEach(releaseAll);

const Position = defineComponent({
  name: "InspectorPosition",
  schema: { x: Types.f32, y: Types.f32 },
});

function observe(engine: GwenEngine, ids: readonly EntityId[]) {
  return ids.map((id) => engine.getComponent(id, Position));
}

describe.runIf(!__GWEN_DEV__)("InspectorPlugin on a production engine", () => {
  it("use(InspectorPlugin()) on a prod engine rejects with GwenPluginDependencyError naming introspection", async () => {
    const { engine } = await openRealEngine();
    expect(engine.tryInject("introspection")).toBeUndefined();
    await expect(engine.use(InspectorPlugin())).rejects.toMatchObject({
      name: "GwenPluginDependencyError",
      code: expect.stringMatching(/^CORE:PLUGIN_DEPENDENCY_/),
      missing: [{ kind: "service", name: "introspection" }],
    });
    expect(consoleHandle()).toBeUndefined();
  });
});

describe.runIf(__GWEN_DEV__)("InspectorPlugin on a development engine", () => {
  it("the same game state with and without the plugin", async () => {
    const plain = await openRealEngine();
    const watched = await openRealEngine();
    await watched.engine.use(InspectorPlugin());
    const ids: EntityId[][] = [[], []];
    for (const [index, handle] of [plain, watched].entries()) {
      for (let n = 0; n < 3; n += 1) {
        const id = handle.engine.createEntity();
        handle.engine.addComponent(id, Position, { x: n, y: n * 2 });
        ids[index]?.push(id);
      }
      await handle.advance(10, 1 / 60);
    }
    expect(consoleHandle()).toEqual([watched.engine.tryInject("introspection")]);
    expect(observe(watched.engine, ids[1] ?? [])).toEqual(observe(plain.engine, ids[0] ?? []));
    expect(watched.engine.getStats().entityCount).toBe(plain.engine.getStats().entityCount);
  });
});
