import type { GwenEngine } from "#gwen/core";
import {
  GWEN_INTROSPECTION_VERSION,
  type GwenErrorPayload,
  type GwenIntrospection,
} from "@gwenjs/schema";
import { afterEach, describe, expect, it } from "vitest";
import { InspectorPlugin } from "../src/index.js";
import {
  consoleHandle,
  openEngineWithLimit,
  openRealEngine,
  releaseAll,
} from "./support/engines.js";

afterEach(releaseAll);

/** The introspection service of a dev engine. */
function serviceOf(engine: GwenEngine): GwenIntrospection {
  const service = engine.tryInject("introspection");
  expect(service, "the dev engine provides introspection").toBeDefined();
  if (service === undefined) throw new Error("the dev engine has no introspection service");
  return service;
}

/** Options as a caller outside the type system builds them: from JSON text. */
function fromJson(text: string): Parameters<typeof InspectorPlugin>[0] {
  return JSON.parse(text);
}

describe.runIf(__GWEN_DEV__)("InspectorPlugin", () => {
  it("a source of another contract version rejects with INSPECTOR:CONTRACT_VERSION_MISMATCH naming both versions", async () => {
    // The inspector reads GWEN_INTROSPECTION_VERSION of the schema it is built with (2 since gwenjs/gwen#289);
    // a source one version ahead stands for an engine this build does not read.
    const foreign = GWEN_INTROSPECTION_VERSION + 1;
    const { engine } = await openRealEngine();
    const real = serviceOf(engine);
    engine.provide("introspection", { ...real, version: foreign });
    const events: GwenErrorPayload[] = [];
    engine.errors.on((event) => events.push(event));
    await expect(engine.use(InspectorPlugin())).rejects.toMatchObject({
      code: "INSPECTOR:CONTRACT_VERSION_MISMATCH",
      message: expect.stringContaining(`version ${String(foreign)}`),
    });
    await expect(engine.use(InspectorPlugin())).rejects.toThrow(
      `version ${String(GWEN_INTROSPECTION_VERSION)}`,
    );
    expect(events.map((event) => event.code)).toContain("CORE:PLUGIN_SETUP_ERROR");
    expect(consoleHandle()).toBeUndefined();
  });

  it("pageSize above the provider limit rejects with INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER naming both numbers", async () => {
    const engine = await openEngineWithLimit(64);
    await expect(engine.use(InspectorPlugin({ pageSize: 65 }))).rejects.toMatchObject({
      code: "INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER",
      message: expect.stringMatching(/pageSize 65.*maxPageSize 64/s),
    });
    expect(consoleHandle()).toBeUndefined();
  });

  it("pageSize equal to the limit installs and the console handle lists the source", async () => {
    const engine = await openEngineWithLimit(64);
    await engine.use(InspectorPlugin({ pageSize: 64 }));
    expect(consoleHandle()).toEqual([serviceOf(engine)]);
  });

  it("the default pageSize of 50 is rejected by an engine whose maxPageSize is 49", async () => {
    const engine = await openEngineWithLimit(49);
    await expect(engine.use(InspectorPlugin())).rejects.toMatchObject({
      code: "INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER",
      message: expect.stringMatching(/pageSize 50.*maxPageSize 49/s),
    });
  });

  it("pageSize 0 and 0.5 reject CORE:PLUGIN_OPTIONS_INVALID before setup", async () => {
    const { engine } = await openRealEngine();
    for (const pageSize of [0, 0.5, -1, Number.NaN]) {
      await expect(engine.use(InspectorPlugin({ pageSize }))).rejects.toMatchObject({
        code: "CORE:PLUGIN_OPTIONS_INVALID",
        issues: [{ path: "pageSize", owner: "@gwenjs/inspector" }],
      });
    }
    expect(consoleHandle()).toBeUndefined();
  });

  it("pageSize 1 installs", async () => {
    const { engine } = await openRealEngine();
    await engine.use(InspectorPlugin({ pageSize: 1 }));
    expect(consoleHandle()).toEqual([serviceOf(engine)]);
  });

  it("pollMs 249 rejects CORE:PLUGIN_OPTIONS_INVALID and 250 installs", async () => {
    const { engine } = await openRealEngine();
    await expect(engine.use(InspectorPlugin({ pollMs: 249 }))).rejects.toMatchObject({
      code: "CORE:PLUGIN_OPTIONS_INVALID",
      issues: [{ path: "pollMs", owner: "@gwenjs/inspector" }],
    });
    await engine.use(InspectorPlugin({ pollMs: 250 }));
    expect(consoleHandle()).toEqual([serviceOf(engine)]);
  });

  it("an open value that is not a boolean rejects CORE:PLUGIN_OPTIONS_INVALID", async () => {
    const { engine } = await openRealEngine();
    await expect(engine.use(InspectorPlugin(fromJson('{"open":"yes"}')))).rejects.toMatchObject({
      code: "CORE:PLUGIN_OPTIONS_INVALID",
      issues: [{ path: "open", owner: "@gwenjs/inspector" }],
    });
  });

  it("every bad option is listed, one issue per key, in open, pageSize, pollMs order", () => {
    const plugin = InspectorPlugin(fromJson('{"pollMs":1,"open":1,"pageSize":0}'));
    expect(plugin.validateOptions().map((issue) => issue.path)).toEqual([
      "open",
      "pageSize",
      "pollMs",
    ]);
  });

  it("engine.stop() removes the console handle", async () => {
    const { engine } = await openRealEngine();
    await engine.use(InspectorPlugin());
    expect(consoleHandle()).toEqual([serviceOf(engine)]);
    await engine.stop();
    expect(consoleHandle()).toBeUndefined();
  });

  it("unuse removes the console handle and a second use installs it again", async () => {
    const { engine } = await openRealEngine();
    await engine.use(InspectorPlugin());
    await engine.unuse("@gwenjs/inspector");
    expect(consoleHandle()).toBeUndefined();
    await engine.use(InspectorPlugin());
    expect(consoleHandle()).toEqual([serviceOf(engine)]);
  });

  it("two engines keep one source each and stopping one keeps the other", async () => {
    const first = await openRealEngine();
    const second = await openRealEngine();
    await first.engine.use(InspectorPlugin());
    await second.engine.use(InspectorPlugin());
    expect(consoleHandle()).toEqual([serviceOf(first.engine), serviceOf(second.engine)]);
    await first.engine.stop();
    expect(consoleHandle()).toEqual([serviceOf(second.engine)]);
    await second.engine.stop();
    expect(consoleHandle()).toBeUndefined();
  });

  it("the console handle is frozen and a snapshot of it never changes", async () => {
    const first = await openRealEngine();
    await first.engine.use(InspectorPlugin());
    const before = consoleHandle();
    expect(before).toEqual([serviceOf(first.engine)]);
    expect(Object.isFrozen(before)).toBe(true);
    const second = await openRealEngine();
    await second.engine.use(InspectorPlugin());
    expect(before).toEqual([serviceOf(first.engine)]);
    expect(consoleHandle()).toHaveLength(2);
  });
});
