// @vitest-environment happy-dom
import { defineComponent, type GwenEngine } from "#gwen/core";
import { Types, type GwenLogEntry } from "@gwenjs/schema";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { InspectorPlugin } from "../src/index.js";
import { consoleHandle, openRealEngine, releaseAll } from "./support/engines.js";
import {
  click,
  observe,
  pageWith,
  part,
  roots,
  sectionText,
  serviceOf,
  shadowOf,
  snapshotWith,
} from "./support/panel.js";

const POLL = 250;
const Tag = defineComponent({ name: "PanelTag", schema: { id: Types.u64, label: Types.f32 } });

beforeEach(() => vi.useFakeTimers());
afterEach(async () => {
  await releaseAll();
  vi.useRealTimers();
});

async function opened(options: Parameters<typeof InspectorPlugin>[0] = {}) {
  const handle = await openRealEngine();
  await handle.engine.use(InspectorPlugin(options));
  return handle;
}

function spawn(engine: GwenEngine, count: number): void {
  for (let n = 0; n < count; n += 1) {
    const id = engine.createEntity();
    engine.addComponent(id, Tag, { id: BigInt(n) + 18_446_744_073_709_551_000n, label: n });
  }
}

describe.runIf(__GWEN_DEV__)("panel", () => {
  it("closed by default with a visible toggle; a click opens it", async () => {
    await opened();
    expect(roots()).toHaveLength(1);
    expect(part("toggle")?.getAttribute("aria-expanded")).toBe("false");
    expect(part("panel")?.hasAttribute("hidden")).toBe(true);
    click("toggle");
    expect(part("toggle")?.getAttribute("aria-expanded")).toBe("true");
    expect(part("panel")?.hasAttribute("hidden")).toBe(false);
    click("toggle");
    expect(part("panel")?.hasAttribute("hidden")).toBe(true);
  });

  it("open: true shows the panel at once", async () => {
    await opened({ open: true });
    expect(part("panel")?.hasAttribute("hidden")).toBe(false);
    expect(sectionText("entities")).toContain("listed of");
  });

  it("reads nothing while closed", async () => {
    const { engine } = await openRealEngine();
    const { calls } = observe(engine);
    const base = vi.getTimerCount();
    await engine.use(InspectorPlugin());
    expect(vi.getTimerCount()).toBe(base);
    vi.advanceTimersByTime(POLL * 4);
    expect(calls).toEqual({ revisions: 0, snapshot: 0, hooks: 0, entities: [] });
    click("toggle");
    expect(calls.entities).toEqual([{ offset: 0, limit: 50 }]);
    click("toggle");
    const after = { ...calls, entities: [...calls.entities] };
    vi.advanceTimersByTime(POLL * 4);
    expect(calls).toEqual(after);
  });

  it("re-reads the engine only when a revision changes", async () => {
    const handle = await openRealEngine();
    const { calls } = observe(handle.engine);
    await handle.engine.use(InspectorPlugin({ open: true }));
    expect(calls.entities.length).toBe(1);
    vi.advanceTimersByTime(POLL);
    const first = calls.entities.length;
    vi.advanceTimersByTime(POLL * 3);
    expect(calls.entities.length).toBe(first);
    expect(calls.revisions).toBeGreaterThan(1);
    await handle.advance(1, 1 / 60);
    vi.advanceTimersByTime(POLL);
    expect(calls.entities.length).toBe(first + 1);
  });

  it("entity ids, component names and a bigint value as text; next asks offset pageSize", async () => {
    const { engine } = await openRealEngine();
    spawn(engine, 5);
    const { calls } = observe(engine);
    await engine.use(InspectorPlugin({ open: true, pageSize: 2 }));
    expect(sectionText("entities")).toContain("5 listed of 5");
    expect(sectionText("entities")).toContain("PanelTag");
    expect(sectionText("entities")).toContain("18446744073709551000");
    click("next");
    expect(calls.entities.at(-1)).toEqual({ offset: 2, limit: 2 });
    click("next");
    expect(calls.entities.at(-1)).toEqual({ offset: 4, limit: 2 });
    expect(part("next")?.hasAttribute("disabled")).toBe(true);
    click("prev");
    expect(calls.entities.at(-1)).toEqual({ offset: 2, limit: 2 });
  });

  it("previous is disabled on the first page", async () => {
    const { engine } = await openRealEngine();
    spawn(engine, 3);
    await engine.use(InspectorPlugin({ open: true, pageSize: 2 }));
    expect(part("prev")?.hasAttribute("disabled")).toBe(true);
    expect(part("next")?.hasAttribute("disabled")).toBe(false);
  });

  it("a shrinking list moves back to the last page", async () => {
    const { engine } = await openRealEngine();
    spawn(engine, 5);
    const real = serviceOf(engine);
    const all = real.entities({ offset: 0, limit: 50 }).items;
    let size = 5;
    let frame = 0;
    const { calls } = observe(engine, {
      revisions: () => ({ ...real.revisions(), frame: (frame += 1) }),
      entities: ({ offset, limit }) => {
        const rows = all.slice(0, size);
        return pageWith({
          total: rows.length,
          listed: rows.length,
          items: rows.slice(offset, offset + limit),
        });
      },
    });
    await engine.use(InspectorPlugin({ open: true, pageSize: 2 }));
    click("next");
    click("next");
    expect(calls.entities.at(-1)).toEqual({ offset: 4, limit: 2 });
    size = 3;
    vi.advanceTimersByTime(POLL);
    expect(calls.entities.slice(-2)).toEqual([
      { offset: 4, limit: 2 },
      { offset: 2, limit: 2 },
    ]);
    expect(sectionText("entities")).toContain("3-3");
  });

  it("re-reads the snapshot and the hooks only when a revision changes", async () => {
    const handle = await openRealEngine();
    const { calls } = observe(handle.engine);
    await handle.engine.use(InspectorPlugin({ open: true }));
    expect(calls.snapshot).toBe(1);
    vi.advanceTimersByTime(POLL);
    const first = calls.snapshot;
    vi.advanceTimersByTime(POLL * 3);
    expect(calls.snapshot).toBe(first);
    expect(calls.revisions).toBeGreaterThan(1);
    await handle.advance(1, 1 / 60);
    vi.advanceTimersByTime(POLL);
    expect(calls.snapshot).toBe(first + 1);
    expect(calls.hooks).toBe(first + 1);
  });

  it("polls at pollMs, not faster", async () => {
    const { engine } = await openRealEngine();
    const { calls } = observe(engine);
    await engine.use(InspectorPlugin({ open: true, pollMs: 1000 }));
    const first = calls.revisions;
    vi.advanceTimersByTime(999);
    expect(calls.revisions).toBe(first);
    vi.advanceTimersByTime(1);
    expect(calls.revisions).toBe(first + 1);
  });

  it("scene stack with the active scene marked", async () => {
    const { engine } = await openRealEngine();
    const real = serviceOf(engine);
    observe(engine, { snapshot: () => snapshotWith(real, { scenes: ["menu", "pause"] }) });
    await engine.use(InspectorPlugin({ open: true }));
    expect(sectionText("scene")).toContain("pause (active)");
    expect(sectionText("scene")).not.toContain("menu (active)");
  });

  it("systems per phase with frameMs, or the debug line when timing is false", async () => {
    const { engine } = await openRealEngine();
    const real = serviceOf(engine);
    const frameMs = { beforeUpdate: 0, update: 0.25, afterUpdate: 0, render: 0, total: 0.25 };
    let timed = false;
    observe(engine, {
      snapshot: () =>
        timed
          ? snapshotWith(real, {
              timing: true,
              systems: [
                {
                  id: "system#1",
                  name: "MoveSystem",
                  paused: false,
                  isolated: false,
                  frameMs,
                  lastRunFrame: 3,
                },
                { id: "system#2", name: "AiSystem", paused: true, isolated: true },
              ],
              phases: {
                beforeUpdate: [],
                update: ["system#1", "system#2"],
                afterUpdate: [],
                render: [],
              },
            })
          : real.snapshot(),
    });
    await engine.use(InspectorPlugin({ open: true, pageSize: 2 }));
    expect(part("timing-note"), "timing note").not.toBeNull();
    expect(part("timing-note")?.textContent).toContain("debug: true");
    timed = true;
    click("toggle");
    click("toggle");
    expect(part("timing-note")).toBeNull();
    const text = sectionText("systems");
    expect(text).toContain("MoveSystem");
    expect(text).toContain("update 0.250 ms");
    expect(text).toContain("AiSystem paused isolated");
    expect(text.indexOf("MoveSystem")).toBeLessThan(text.indexOf("AiSystem"));
  });

  it("plugins with provides and requires and services with owners; no service value", async () => {
    await opened({ open: true });
    click("toggle");
    click("toggle");
    expect(sectionText("plugins")).toContain(
      "@gwenjs/inspector provides none; requires services introspection",
    );
    expect(sectionText("services")).toContain("introspection (<engine>)");
    expect(sectionText("services")).not.toContain("object");
  });

  it("hooks with listener counts", async () => {
    const { engine } = await openRealEngine();
    observe(engine, { hooks: () => [{ name: "scene:enter", count: 2 }] });
    await engine.use(InspectorPlugin({ open: true }));
    expect(sectionText("hooks")).toContain("scene:enter 2");
  });

  it("faulted line when available is false", async () => {
    const { engine } = await openRealEngine();
    observe(engine, { entities: () => pageWith({ available: false }) });
    await engine.use(InspectorPlugin({ open: true }));
    expect(part("faulted"), "faulted line").not.toBeNull();
    expect(part("faulted")?.textContent).toContain("faulted");
    expect(part("next")).toBeNull();
  });

  it("no input, textarea or contenteditable is rendered and markup in a value stays text", async () => {
    const { engine } = await openRealEngine();
    // No annotation: the literal also type-checks against the version 1 schema, which has no `dormant`.
    const entity = {
      id: engine.createEntity(),
      dormant: false,
      components: [{ name: "Note", typeId: 1, values: { text: "<img src=x onerror=alert(1)>" } }],
    };
    observe(engine, { entities: () => pageWith({ total: 1, listed: 1, items: [entity] }) });
    await engine.use(InspectorPlugin({ open: true }));
    const shadow = shadowOf();
    expect(shadow.querySelector("input, textarea, select, img, [contenteditable]")).toBeNull();
    expect(sectionText("entities")).toContain(`#${String(entity.id)}`);
    expect(sectionText("entities")).toContain("<img src=x onerror=alert(1)>");
  });

  it("arrays and objects as text, a bigint inside, cut at three levels", async () => {
    const { engine } = await openRealEngine();
    // No annotation: the literal also type-checks against the version 1 schema, which has no `dormant`.
    const entity = {
      id: engine.createEntity(),
      dormant: false,
      components: [
        {
          name: "Deep",
          typeId: 1,
          values: { list: [1n, "x"], deep: { a: { b: { c: 1 } } } },
        },
      ],
    };
    observe(engine, { entities: () => pageWith({ total: 1, listed: 1, items: [entity] }) });
    await engine.use(InspectorPlugin({ open: true }));
    expect(sectionText("entities")).toContain('Deep { list: [1, "x"], deep: { a: { b: … } } }');
  });

  it("a throwing entities() stops polling, shows the read-failed line and logs INSPECTOR:READ_FAILED once", async () => {
    const entries: GwenLogEntry[] = [];
    const { engine } = await openRealEngine({
      logger: { providers: [{ handle: (entry) => entries.push(entry) }] },
    });
    const { calls } = observe(engine, {
      entities: () => {
        throw new Error("boom");
      },
    });
    const base = vi.getTimerCount();
    await engine.use(InspectorPlugin());
    click("toggle");
    expect(part("read-failed"), "read-failed line").not.toBeNull();
    expect(part("read-failed")?.textContent).toContain("boom");
    expect(vi.getTimerCount()).toBe(base);
    vi.advanceTimersByTime(POLL * 4);
    click("toggle");
    click("toggle");
    expect(calls.entities).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(base);
    const logged = entries.filter((entry) => entry.payload?.code === "INSPECTOR:READ_FAILED");
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ level: "error", message: expect.stringContaining("boom") });
  });

  it("a throwing snapshot() stops polling, shows the read-failed line and logs INSPECTOR:READ_FAILED once", async () => {
    const entries: GwenLogEntry[] = [];
    const { engine } = await openRealEngine({
      logger: { providers: [{ handle: (entry) => entries.push(entry) }] },
    });
    const { calls } = observe(engine, {
      snapshot: () => {
        throw new Error("boom");
      },
    });
    const base = vi.getTimerCount();
    await engine.use(InspectorPlugin());
    click("toggle");
    expect(part("read-failed"), "read-failed line").not.toBeNull();
    expect(part("read-failed")?.textContent).toContain("boom");
    expect(vi.getTimerCount()).toBe(base);
    vi.advanceTimersByTime(POLL * 4);
    click("toggle");
    click("toggle");
    expect(calls.snapshot).toBe(1);
    expect(vi.getTimerCount()).toBe(base);
    const logged = entries.filter((entry) => entry.payload?.code === "INSPECTOR:READ_FAILED");
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({ level: "error", message: expect.stringContaining("boom") });
  });

  it("a read that throws on a later poll stops the timer and logs once", async () => {
    const entries: GwenLogEntry[] = [];
    const handle = await openRealEngine({
      logger: { providers: [{ handle: (entry) => entries.push(entry) }] },
    });
    const real = serviceOf(handle.engine);
    let broken = false;
    const { calls } = observe(handle.engine, {
      entities: (page) => {
        if (broken) throw new Error("late");
        return real.entities(page);
      },
    });
    const base = vi.getTimerCount();
    await handle.engine.use(InspectorPlugin({ open: true }));
    expect(vi.getTimerCount()).toBe(base + 1);
    broken = true;
    await handle.advance(1, 1 / 60);
    vi.advanceTimersByTime(POLL);
    expect(part("read-failed"), "read-failed line").not.toBeNull();
    expect(part("read-failed")?.textContent).toContain("late");
    expect(vi.getTimerCount()).toBe(base);
    const reads = calls.entities.length;
    await handle.advance(1, 1 / 60);
    vi.advanceTimersByTime(POLL * 4);
    expect(calls.entities.length).toBe(reads);
    expect(entries.filter((entry) => entry.payload?.code === "INSPECTOR:READ_FAILED")).toHaveLength(
      1,
    );
  });

  it("stop() removes the root, clears the timer and the global entry", async () => {
    const { engine } = await openRealEngine();
    const base = vi.getTimerCount();
    await engine.use(InspectorPlugin({ open: true }));
    expect(roots()).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(base + 1);
    await engine.stop();
    expect(roots()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(base);
    expect(consoleHandle()).toBeUndefined();
  });

  it("unuse removes the root and a second use mounts a fresh one", async () => {
    const { engine } = await openRealEngine();
    await engine.use(InspectorPlugin({ open: true }));
    await engine.unuse("@gwenjs/inspector");
    expect(roots()).toHaveLength(0);
    await engine.use(InspectorPlugin());
    expect(roots()).toHaveLength(1);
    expect(part("panel")?.hasAttribute("hidden")).toBe(true);
  });

  it("two engines get two roots and stopping one keeps the other polling", async () => {
    const first = await openRealEngine();
    const second = await openRealEngine();
    const { calls } = observe(second.engine);
    await first.engine.use(InspectorPlugin({ open: true }));
    await second.engine.use(InspectorPlugin({ open: true }));
    expect(roots()).toHaveLength(2);
    await first.engine.stop();
    expect(roots()).toHaveLength(1);
    const before = calls.revisions;
    vi.advanceTimersByTime(POLL);
    expect(calls.revisions).toBe(before + 1);
    expect(consoleHandle()).toEqual([second.engine.tryInject("introspection")]);
  });
});
