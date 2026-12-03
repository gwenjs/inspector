import type { GwenEngine } from "@gwenjs/core";
import type {
  GwenIntrospection,
  GwenIntrospectionEntityPage,
  GwenIntrospectionPageRequest,
  GwenIntrospectionSnapshot,
} from "@gwenjs/schema";
import { expect } from "vitest";

/** Every call a wrapped source received. */
export interface Calls {
  revisions: number;
  snapshot: number;
  hooks: number;
  entities: GwenIntrospectionPageRequest[];
}

/** The service of a dev engine. */
export function serviceOf(engine: GwenEngine): GwenIntrospection {
  const service = engine.tryInject("introspection");
  if (service === undefined) throw new Error("the dev engine has no introspection service");
  return service;
}

/** Replaces the engine service by a wrapper that counts calls; `override` replaces members of the real service under the wrapper. */
export function observe(
  engine: GwenEngine,
  override: Partial<GwenIntrospection> = {},
): { calls: Calls; source: GwenIntrospection } {
  const real: GwenIntrospection = { ...serviceOf(engine), ...override };
  const calls: Calls = { revisions: 0, snapshot: 0, hooks: 0, entities: [] };
  const source: GwenIntrospection = {
    ...real,
    revisions: () => {
      calls.revisions += 1;
      return real.revisions();
    },
    snapshot: () => {
      calls.snapshot += 1;
      return real.snapshot();
    },
    hooks: () => {
      calls.hooks += 1;
      return real.hooks();
    },
    entities: (page) => {
      calls.entities.push({ ...page });
      return real.entities(page);
    },
  };
  engine.provide("introspection", source);
  return { calls, source };
}

/** The real snapshot with some fields replaced. */
export function snapshotWith(
  real: GwenIntrospection,
  fields: Partial<GwenIntrospectionSnapshot>,
): GwenIntrospectionSnapshot {
  return { ...real.snapshot(), ...fields };
}

/** An entity page the engine cannot produce on demand. */
export function pageWith(
  fields: Partial<GwenIntrospectionEntityPage>,
): GwenIntrospectionEntityPage {
  return { available: true, total: 0, listed: 0, items: [], ...fields };
}

/** The panel roots in the document, oldest first. */
export function roots(): Element[] {
  return [...document.querySelectorAll("[data-gwen-inspector]")];
}

/** The shadow root of the panel `index`. An absent panel is an assertion failure. */
export function shadowOf(index = 0): ShadowRoot {
  const root = roots()[index];
  expect(root, `panel ${index} is mounted`).toBeDefined();
  const shadow = root?.shadowRoot ?? null;
  expect(shadow, `panel ${index} has an open shadow root`).not.toBeNull();
  if (shadow === null) throw new Error("no shadow root");
  return shadow;
}

/** One element of the panel by `data-part`. */
export function part(name: string, index = 0): HTMLElement | null {
  return shadowOf(index).querySelector<HTMLElement>(`[data-part="${name}"]`);
}

/** The text of one section, or `""` when the panel does not show it. */
export function sectionText(name: string, index = 0): string {
  return shadowOf(index).querySelector(`[data-section="${name}"]`)?.textContent ?? "";
}

/** Clicks one part of the panel. */
export function click(name: string, index = 0): void {
  const target = part(name, index);
  expect(target, `${name} is rendered`).not.toBeNull();
  target?.click();
}
