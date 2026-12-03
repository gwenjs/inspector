import type { GwenEngine } from "@gwenjs/core";
import { createEngine } from "@gwenjs/core/node";
import {
  createRealEngine,
  type CreateRealEngineOptions,
  type RealEngineHandle,
} from "@gwenjs/core/testing";

const handles: RealEngineHandle[] = [];
const engines: GwenEngine[] = [];

/** A real dev engine with the default `introspection.maxPageSize` (1000). Released by {@link releaseAll}. */
export async function openRealEngine(
  options: Pick<CreateRealEngineOptions, "debug" | "logger"> = {},
): Promise<RealEngineHandle> {
  const handle = await createRealEngine({ variant: "light", maxEntities: 64, ...options });
  handles.push(handle);
  return handle;
}

/** A real dev engine whose introspection service allows pages of at most `maxPageSize`. */
export async function openEngineWithLimit(maxPageSize: number): Promise<GwenEngine> {
  const engine = await createEngine({ variant: "light", introspection: { maxPageSize } });
  engines.push(engine);
  return engine;
}

/** Stops every engine opened through this file. Call it from `afterEach`. */
export async function releaseAll(): Promise<void> {
  for (const handle of handles.splice(0)) await handle.dispose();
  for (const engine of engines.splice(0)) await engine.stop();
}

/** The `__GWEN_INSPECTOR__` console handle, or `undefined` when no inspector is installed. */
export function consoleHandle(): unknown {
  return Reflect.get(globalThis, "__GWEN_INSPECTOR__");
}
