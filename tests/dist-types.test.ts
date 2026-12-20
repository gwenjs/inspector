import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

const dist = path.join(root, "dist");

/** Relative module specifiers of the import, export-from and `import("...")` forms of one file. */
function relativeSpecifiers(sourceFile: ts.SourceFile): string[] {
  const found: string[] = [];
  const visit = (node: ts.Node): void => {
    if (
      (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) &&
      node.moduleSpecifier !== undefined &&
      ts.isStringLiteral(node.moduleSpecifier)
    ) {
      found.push(node.moduleSpecifier.text);
    }
    if (
      ts.isImportTypeNode(node) &&
      ts.isLiteralTypeNode(node.argument) &&
      ts.isStringLiteral(node.argument.literal)
    ) {
      found.push(node.argument.literal.text);
    }
    if (
      ts.isCallExpression(node) &&
      node.expression.kind === ts.SyntaxKind.ImportKeyword &&
      node.arguments[0] !== undefined &&
      ts.isStringLiteral(node.arguments[0])
    ) {
      found.push(node.arguments[0].text);
    }
    ts.forEachChild(node, visit);
  };
  visit(sourceFile);
  return found.filter((specifier) => specifier.startsWith("."));
}

/** Property names of `GwenModuleOptions` declared inside a `declare module "@gwenjs/schema"` block. */
function augmentedKeys(sourceFile: ts.SourceFile): string[] {
  const keys: string[] = [];
  for (const statement of sourceFile.statements) {
    if (!ts.isModuleDeclaration(statement) || statement.name.text !== "@gwenjs/schema") continue;
    const body = statement.body;
    if (body === undefined || !ts.isModuleBlock(body)) continue;
    for (const member of body.statements) {
      if (!ts.isInterfaceDeclaration(member) || member.name.text !== "GwenModuleOptions") continue;
      for (const property of member.members) {
        if (property.name !== undefined && ts.isIdentifier(property.name)) {
          keys.push(property.name.text);
        }
      }
    }
  }
  return keys;
}

/** Keys of `GwenModuleOptions` declared by every `.d.ts` reachable from `entry` through relative imports. */
function reachableKeys(entry: string): string[] {
  const visited = new Set<string>();
  const keys: string[] = [];
  const queue = [entry];
  for (let file = queue.pop(); file !== undefined; file = queue.pop()) {
    if (visited.has(file) || !existsSync(file)) continue;
    visited.add(file);
    const sourceFile = ts.createSourceFile(
      file,
      readFileSync(file, "utf8"),
      ts.ScriptTarget.ES2022,
      true,
    );
    keys.push(...augmentedKeys(sourceFile));
    for (const specifier of relativeSpecifiers(sourceFile)) {
      queue.push(path.resolve(path.dirname(file), specifier.replace(/\.js$/, ".d.ts")));
    }
  }
  return keys;
}

describe("dist declarations", () => {
  it("no file reachable from an entry of dist augments GwenModuleOptions: the options are the module call", () => {
    const entries = ["index.d.ts", "module.d.ts"].map((name) => path.join(dist, name));
    for (const entry of entries) {
      expect(existsSync(entry), `${path.relative(root, entry)} exists (run pnpm build first)`).toBe(
        true,
      );
    }
    for (const entry of entries) {
      expect(reachableKeys(entry), path.relative(root, entry)).toEqual([]);
    }
  });
});
