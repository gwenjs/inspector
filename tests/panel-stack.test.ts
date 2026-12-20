// @vitest-environment happy-dom
/**
 * The Time section and the scene stack of the panel (#10). Real engine (real WASM), the real scene
 * runtime through `startScenes`, the real plugin and its panel DOM. The panel reads `engine.time`
 * and the `scenes` service at each poll: no frame is advanced between a change and the read.
 */
import { createRealEngine, startScenes, type RealEngineHandle } from "@gwenjs/core/testing";
import { defineScene, useScenes, type SceneFactory } from "#gwen/scene";
import type { GwenSceneNavigator } from "@gwenjs/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InspectorPlugin } from "../src/index.js";
import { renderSections } from "../src/panel/view.js";
import { openRealEngine, releaseAll } from "./support/engines.js";
import { observe, part, roots, serviceOf, shadowOf, snapshotWith } from "./support/panel.js";

const POLL = 250;

const opened: RealEngineHandle[] = [];

beforeEach(() => vi.useFakeTimers());
afterEach(async () => {
  let first: unknown;
  for (const handle of opened.splice(0).reverse()) {
    try {
      await handle.dispose();
    } catch (error) {
      first ??= error;
    }
  }
  await releaseAll();
  vi.useRealTimers();
  if (first !== undefined) throw first;
});

type Engine = RealEngineHandle["engine"];

interface Game {
  readonly engine: Engine;
  readonly scenes: GwenSceneNavigator;
}

/** A real engine with the scene runtime and the inspector; `scenes[0]` is entered. */
async function game(scenes: readonly SceneFactory[], open = true): Promise<Game> {
  const handle = await createRealEngine({ variant: "light", maxEntities: 64, scenes: true });
  opened.push(handle);
  const { engine } = handle;
  // Before the scene runtime: the panel must find the `scenes` service at read time.
  await engine.use(InspectorPlugin({ open, pollMs: POLL }));
  await engine.startExternal();
  await startScenes(engine, (r) => scenes.forEach((s) => r.register(s)), scenes[0]?.sceneName);
  return { engine, scenes: engine.run(() => useScenes()) };
}

const scene = (name: string, options?: Parameters<typeof defineScene>[2]): SceneFactory =>
  defineScene(name, () => {}, options);

/** The rows of one section after one poll, with no frame run. */
function rows(name: string): string[] {
  vi.advanceTimersByTime(POLL);
  const section = shadowOf().querySelector(`[data-section="${name}"]`);
  return [...(section?.querySelectorAll("li, p") ?? [])].map((node) => node.textContent ?? "");
}

describe.runIf(__GWEN_DEV__)("panel: time and scene stack", () => {
  it("under a modal overlay: Simulation held: overlay, Game (covered), Pause (active, modal)", async () => {
    const { scenes } = await game([scene("Game"), scene("Pause", { overlay: "modal" })]);
    expect(rows("time")).toEqual(["Simulation running", "timeScale 1"]);
    expect(rows("scene")).toEqual(["Game (active)"]);
    expect(await scenes.push("Pause")).toMatchObject({ ok: true });
    expect(rows("time")).toEqual(["Simulation held: overlay", "timeScale 1"]);
    expect(rows("scene")).toEqual(["Game (covered)", "Pause (active, modal)"]);
    expect(await scenes.back()).toMatchObject({ ok: true });
    expect(rows("time")).toEqual(["Simulation running", "timeScale 1"]);
    expect(rows("scene")).toEqual(["Game (active)"]);
  });

  it("two modal overlays: one overlay hold, the lower modal covered", async () => {
    const { scenes } = await game([
      scene("Game"),
      scene("Pause", { overlay: "modal" }),
      scene("Confirm", { overlay: "modal" }),
    ]);
    await scenes.push("Pause");
    await scenes.push("Confirm");
    // The engine holds the simulation once for every open modal.
    expect(rows("time")).toEqual(["Simulation held: overlay", "timeScale 1"]);
    expect(rows("scene")).toEqual([
      "Game (covered)",
      "Pause (covered, modal)",
      "Confirm (active, modal)",
    ]);
  });

  it("timeScale 0 and a user hold are shown with no frame; two reasons; release shows running", async () => {
    const { engine } = await game([scene("Game")]);
    expect(rows("time")).toEqual(["Simulation running", "timeScale 1"]);
    engine.time.timeScale = 0;
    const cutscene = engine.time.holdSimulation("cutscene");
    expect(rows("time")).toEqual(["Simulation held: cutscene", "timeScale 0"]);
    const dialog = engine.time.holdSimulation("dialog");
    expect(rows("time")).toEqual(["Simulation held: cutscene, dialog", "timeScale 0"]);
    cutscene();
    dialog();
    engine.time.timeScale = 0.5;
    expect(rows("time")).toEqual(["Simulation running", "timeScale 0.5"]);
  });

  it("a passthrough overlay over a modal: each entry shows its own state and kind", async () => {
    const { scenes } = await game([
      scene("Game"),
      scene("Pause", { overlay: "modal" }),
      scene("Hud", { overlay: "passthrough" }),
    ]);
    await scenes.push("Pause");
    await scenes.push("Hud");
    expect(rows("scene")).toEqual([
      "Game (covered)",
      "Pause (active, modal)",
      "Hud (active, passthrough)",
    ]);
    await scenes.back();
    await scenes.back();
    await scenes.push("Hud");
    expect(rows("scene")).toEqual(["Game (active)", "Hud (active, passthrough)"]);
    expect(rows("time")).toEqual(["Simulation running", "timeScale 1"]);
  });

  it("eight overlays (the most the stack holds) are all listed; a ninth is refused", async () => {
    const names = ["O1", "O2", "O3", "O4", "O5", "O6", "O7", "O8", "O9"];
    const { scenes } = await game([
      scene("Game"),
      scene("O1", { overlay: "modal" }),
      ...names.slice(1).map((name) => scene(name, { overlay: "passthrough" })),
    ]);
    for (const name of names.slice(0, 8)) await scenes.push(name);
    expect(await scenes.push("O9")).toEqual({ ok: false, reason: "too-deep" });
    expect(rows("scene")).toEqual([
      "Game (covered)",
      "O1 (active, modal)",
      ...names.slice(1, 8).map((name) => `${name} (active, passthrough)`),
    ]);
  });

  it("a sleeping keepAlive scene is shown by its name", async () => {
    const { scenes } = await game([scene("Game", { keepAlive: true }), scene("Shop")]);
    await scenes.push("Shop");
    expect(scenes.sleeping).toEqual(["Game"]);
    expect(rows("scene")).toEqual(["Game (history)", "Shop (active)", "Game (asleep)"]);
    await scenes.back();
    expect(rows("scene")).toEqual(["Game (active)"]);
  });

  it("two sleeping scenes are shown by name, oldest first", async () => {
    const { scenes } = await game([
      scene("Town", { keepAlive: true }),
      scene("Inn", { keepAlive: true }),
      scene("Cellar"),
    ]);
    await scenes.push("Inn");
    await scenes.push("Cellar");
    expect(rows("scene")).toEqual([
      "Town (history)",
      "Inn (history)",
      "Cellar (active)",
      "Town (asleep)",
      "Inn (asleep)",
    ]);
  });

  it("closed panel: no timer, no engine hook, no DOM write across frames, holds and navigation", async () => {
    const base = vi.getTimerCount();
    const handle = await createRealEngine({ variant: "light", maxEntities: 64, scenes: true });
    opened.push(handle);
    const { engine } = handle;
    const listeners = (): number =>
      (engine.tryInject("introspection")?.hooks() ?? []).reduce((n, h) => n + h.count, 0);
    const before = listeners();
    await engine.use(InspectorPlugin({ pollMs: POLL }));
    expect(listeners()).toBe(before);
    await engine.startExternal();
    await startScenes(
      engine,
      (r) => [scene("Game"), scene("Pause", { overlay: "modal" })].forEach((s) => r.register(s)),
      "Game",
    );
    const scenes = engine.run(() => useScenes());
    const settled = listeners();
    const panel = part("panel");
    expect(panel?.childNodes.length).toBe(0);
    const release = engine.time.holdSimulation("cutscene");
    engine.time.timeScale = 0;
    await scenes.push("Pause");
    for (let n = 0; n < 30; n += 1) await engine.advance(1 / 60);
    vi.advanceTimersByTime(POLL * 4);
    expect(vi.getTimerCount()).toBe(base);
    expect(panel?.childNodes.length).toBe(0);

    part("toggle")?.click();
    expect(vi.getTimerCount()).toBe(base + 1);
    expect(rows("time")).toEqual(["Simulation held: cutscene, overlay", "timeScale 0"]);
    part("toggle")?.click();
    expect(vi.getTimerCount()).toBe(base);
    const shown = [...(panel?.childNodes ?? [])];
    release();
    engine.time.timeScale = 1;
    await scenes.back();
    for (let n = 0; n < 30; n += 1) await engine.advance(1 / 60);
    vi.advanceTimersByTime(POLL * 4);
    expect([...(panel?.childNodes ?? [])]).toEqual(shown);
    expect(listeners()).toBe(settled);
  });

  it("no scenes service: the snapshot list and the Time section, no read failure", async () => {
    const { engine } = await openRealEngine();
    const real = serviceOf(engine);
    observe(engine, { snapshot: () => snapshotWith(real, { scenes: ["menu", "pause"] }) });
    await engine.use(InspectorPlugin({ open: true, pollMs: POLL }));
    expect(engine.tryInject("scenes")).toBeUndefined();
    expect(roots()).toHaveLength(1);
    expect(part("read-failed")).toBeNull();
    expect(rows("time")).toEqual(["Simulation running", "timeScale 1"]);
    expect(rows("scene")).toEqual(["menu", "pause (active)"]);
  });
});

describe.runIf(__GWEN_DEV__)("renderSections: the Time rows", () => {
  /** The Time rows `renderSections` draws for one time reading, on a real snapshot. */
  async function timeRows(held: boolean, reasons: readonly string[]): Promise<string[]> {
    const { engine } = await openRealEngine();
    const source = serviceOf(engine);
    const reading = {
      snapshot: source.snapshot(),
      page: source.entities({ offset: 0, limit: 10 }),
      hooks: source.hooks(),
      offset: 0,
      pageSize: 10,
      time: { held, reasons, timeScale: 2 },
    };
    const time = renderSections(document, reading).find(
      (section) => section.getAttribute("data-section") === "time",
    );
    return [...(time?.querySelectorAll("li") ?? [])].map((node) => node.textContent ?? "");
  }

  it("not held: Simulation running", async () => {
    expect(await timeRows(false, [])).toEqual(["Simulation running", "timeScale 2"]);
  });

  it("held with an empty reasons array: Simulation held: no reason given", async () => {
    expect(await timeRows(true, [])).toEqual(["Simulation held: no reason given", "timeScale 2"]);
  });
});
