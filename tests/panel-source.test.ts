import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { root, sources } from "./support/repo.js";

const SINKS = new Set(["innerHTML", "outerHTML", "insertAdjacentHTML", "write", "writeln"]);

function parse(file: string): ts.SourceFile {
  return ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.ES2022, true);
}

function walk(
  node: ts.Node,
  visit: (node: ts.Node, insideFunction: boolean) => void,
  inside = false,
): void {
  visit(node, inside);
  const next = inside || ts.isFunctionLike(node);
  ts.forEachChild(node, (child) => walk(child, visit, next));
}

/** The files of `src/panel`. An absent folder is an assertion failure, not an ENOENT. */
function panelFiles(): string[] {
  const dir = path.join(root, "src", "panel");
  expect(existsSync(dir), "src/panel exists").toBe(true);
  return existsSync(dir) ? sources(dir) : [];
}

describe("src panel", () => {
  it("src/panel exists and never parses engine text as markup", () => {
    const files = panelFiles();
    expect(files.length).toBeGreaterThan(0);
    const found: string[] = [];
    for (const file of files) {
      walk(parse(file), (node) => {
        if (ts.isPropertyAccessExpression(node) && SINKS.has(node.name.text)) {
          found.push(`${path.basename(file)}: ${node.name.text}`);
        }
      });
    }
    expect(found).toEqual([]);
  });

  it("src never reads document at module top level", () => {
    const found: string[] = [];
    for (const file of sources(path.join(root, "src"))) {
      walk(parse(file), (node, insideFunction) => {
        if (ts.isIdentifier(node) && node.text === "document" && !insideFunction) {
          found.push(path.basename(file));
        }
      });
    }
    expect(found).toEqual([]);
    expect(panelFiles().length).toBeGreaterThan(0);
  });
});
