import type { GwenIntrospection } from "@gwenjs/schema";

const KEY = "__GWEN_INSPECTOR__";

/** The sources listed on the console handle, one per installed engine. Empty when the handle is absent. */
function current(): readonly GwenIntrospection[] {
  const value: unknown = Reflect.get(globalThis, KEY);
  return Array.isArray(value) ? value : [];
}

function write(sources: readonly GwenIntrospection[]): void {
  if (sources.length === 0) Reflect.deleteProperty(globalThis, KEY);
  else Reflect.set(globalThis, KEY, Object.freeze(sources.slice()));
}

/** Adds `source` to `globalThis.__GWEN_INSPECTOR__` and returns the function that removes it. */
export function listSource(source: GwenIntrospection): () => void {
  write([...current(), source]);
  return () => write(current().filter((entry) => entry !== source));
}
