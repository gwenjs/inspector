/** Builds one element. Text goes in through `textContent` only: nothing the engine returns is parsed as markup. */
export function el(
  doc: Document,
  tag: string,
  attributes: Readonly<Record<string, string>>,
  ...children: readonly (Node | string)[]
): HTMLElement {
  const node = doc.createElement(tag);
  for (const [name, value] of Object.entries(attributes)) node.setAttribute(name, value);
  node.append(...children);
  return node;
}
