import type {
  GwenIntrospectionEntityPage,
  GwenIntrospectionHookCount,
  GwenIntrospectionSnapshot,
} from "@gwenjs/schema";
import { el } from "./dom.js";
import { formatValue } from "./format.js";

/** What one poll read. */
export interface Reading {
  readonly snapshot: GwenIntrospectionSnapshot;
  readonly page: GwenIntrospectionEntityPage;
  readonly hooks: readonly GwenIntrospectionHookCount[];
  readonly offset: number;
  readonly pageSize: number;
}

function section(
  doc: Document,
  name: string,
  title: string,
  ...body: readonly Node[]
): HTMLElement {
  return el(doc, "section", { "data-section": name }, el(doc, "h2", {}, title), ...body);
}

function list(doc: Document, rows: readonly (readonly (Node | string)[])[], empty: string): Node {
  if (rows.length === 0) return el(doc, "p", {}, empty);
  return el(doc, "ul", {}, ...rows.map((row) => el(doc, "li", {}, ...row)));
}

function names(values: readonly string[]): string {
  return values.length === 0 ? "none" : values.join(", ");
}

function entities(doc: Document, reading: Reading): HTMLElement {
  const { page, offset, pageSize } = reading;
  if (!page.available) {
    return section(
      doc,
      "entities",
      "Entities",
      el(doc, "p", { "data-part": "faulted" }, "The engine is faulted: entities are unavailable."),
    );
  }
  const last = offset + page.items.length;
  const rows = page.items.map((entity) => [
    `#${String(entity.id)}`,
    entity.actor === undefined ? "" : ` ${entity.actor.name}`,
    el(
      doc,
      "ul",
      {},
      ...entity.components.map((component) =>
        el(doc, "li", {}, `${component.name} ${formatValue(component.values)}`),
      ),
    ),
  ]);
  const prev = el(doc, "button", { type: "button", "data-part": "prev" }, "Previous");
  const next = el(doc, "button", { type: "button", "data-part": "next" }, "Next");
  if (offset === 0) prev.setAttribute("disabled", "");
  if (offset + pageSize >= page.listed) next.setAttribute("disabled", "");
  return section(
    doc,
    "entities",
    "Entities",
    el(doc, "p", { "data-part": "counts" }, `${page.listed} listed of ${page.total}`),
    el(doc, "p", {}, prev, ` ${page.listed === 0 ? 0 : offset + 1}-${last} `, next),
    list(doc, rows, "No entity."),
  );
}

function scene(doc: Document, snapshot: GwenIntrospectionSnapshot): HTMLElement {
  const top = snapshot.scenes.length - 1;
  const rows = snapshot.scenes.map((name, index) => [index === top ? `${name} (active)` : name]);
  return section(doc, "scene", "Scene", list(doc, rows, "No scene."));
}

function systems(doc: Document, snapshot: GwenIntrospectionSnapshot): HTMLElement {
  const byId = new Map(snapshot.systems.map((system) => [system.id, system]));
  const phases = Object.entries(snapshot.phases).map(([phase, ids]) => {
    const rows = ids.flatMap((id) => {
      const system = byId.get(id);
      if (system === undefined) return [];
      const state = `${system.paused ? " paused" : ""}${system.isolated ? " isolated" : ""}`;
      const timing =
        system.frameMs === undefined
          ? ""
          : ` ${Object.entries(system.frameMs)
              .map(([key, ms]) => `${key} ${ms.toFixed(3)} ms`)
              .join(", ")}`;
      return [[`${system.name}${state}${timing}`]];
    });
    return el(
      doc,
      "div",
      { "data-phase": phase },
      el(doc, "h3", {}, phase),
      list(doc, rows, "No system."),
    );
  });
  const note = snapshot.timing
    ? []
    : [el(doc, "p", { "data-part": "timing-note" }, "Timing needs debug: true.")];
  return section(doc, "systems", "Systems", ...note, ...phases);
}

function plugins(doc: Document, snapshot: GwenIntrospectionSnapshot): HTMLElement {
  const rows = snapshot.plugins.map((plugin) => [
    `${plugin.name}${plugin.isolated ? " isolated" : ""} provides ${names(plugin.provides)}; requires services ${names(plugin.requires.services)}`,
  ]);
  return section(doc, "plugins", "Plugins", list(doc, rows, "No plugin."));
}

function services(doc: Document, snapshot: GwenIntrospectionSnapshot): HTMLElement {
  const rows = snapshot.services.map((service) => [
    `${service.key} (${service.owner ?? "no owner"})`,
  ]);
  return section(doc, "services", "Services", list(doc, rows, "No service."));
}

function hooks(doc: Document, reading: Reading): HTMLElement {
  const rows = reading.hooks.map((hook) => [`${hook.name} ${hook.count}`]);
  return section(doc, "hooks", "Hooks", list(doc, rows, "No listener."));
}

/** The sections of one reading, in display order. */
export function renderSections(doc: Document, reading: Reading): HTMLElement[] {
  return [
    entities(doc, reading),
    scene(doc, reading.snapshot),
    systems(doc, reading.snapshot),
    plugins(doc, reading.snapshot),
    services(doc, reading.snapshot),
    hooks(doc, reading),
  ];
}

/** The line shown after a failed read. */
export function renderFailure(doc: Document, message: string): HTMLElement {
  return el(doc, "p", { "data-part": "read-failed" }, `Read failed: ${message}`);
}
