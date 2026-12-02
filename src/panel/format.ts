const MAX_DEPTH = 3;

/** A component value as text. A `bigint` is `String(v)`; nothing here throws on a `bigint` or a cycle. */
export function formatValue(value: unknown, depth = 0): string {
  if (typeof value === "string") return depth === 0 ? value : JSON.stringify(value);
  if (typeof value !== "object" || value === null) return String(value);
  if (depth >= MAX_DEPTH) return "…";
  if (Array.isArray(value)) {
    return `[${value.map((item: unknown) => formatValue(item, depth + 1)).join(", ")}]`;
  }
  const fields = Object.entries(value).map(
    ([key, item]) => `${key}: ${formatValue(item, depth + 1)}`,
  );
  return `{ ${fields.join(", ")} }`;
}
