import type { GwenIntrospectionEntityPage } from "@gwenjs/schema";
import { el } from "./dom.js";
import { formatValue } from "./format.js";

/** What one poll read. */
export interface Reading {
  readonly page: GwenIntrospectionEntityPage;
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

/** The sections of one reading, in display order. */
export function renderSections(doc: Document, reading: Reading): HTMLElement[] {
  return [entities(doc, reading)];
}

/** The line shown after a failed read. */
export function renderFailure(doc: Document, message: string): HTMLElement {
  return el(doc, "p", { "data-part": "read-failed" }, `Read failed: ${message}`);
}
