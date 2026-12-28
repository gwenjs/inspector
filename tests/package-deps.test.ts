import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { readJson, root, section, sources } from "./support/repo.js";

const CORE_RANGE = "^1.0.0-alpha.0";
const SCHEMA_RANGE = "^1.0.0-alpha.0";
const ALLOWED = ["@gwenjs/kit", "@gwenjs/schema"];
/** The two test-only entries of the core. Every other core import goes through `#gwen/<x>` or the schema. */
const CORE_TEST_ONLY = ["@gwenjs/core/testing", "@gwenjs/core/node"];

/** Module specifiers of the import, export-from and dynamic import forms of one file. */
function specifiers(file: string): string[] {
  const sourceFile = ts.createSourceFile(
    file,
    readFileSync(file, "utf8"),
    ts.ScriptTarget.ES2022,
    true,
  );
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
  return found;
}

/** `@gwenjs/kit/plugin` -> `@gwenjs/kit`; a relative path stays as it is. */
function packageOf(specifier: string): string {
  if (specifier.startsWith(".")) return specifier;
  const parts = specifier.split("/");
  return specifier.startsWith("@") ? parts.slice(0, 2).join("/") : (parts[0] ?? specifier);
}

describe("package dependencies", () => {
  it("depends only on @gwenjs/schema and @gwenjs/kit", () => {
    const manifest = readJson("package.json");
    expect(section(manifest, "peerDependencies")).toEqual({
      "@gwenjs/kit": CORE_RANGE,
      "@gwenjs/schema": SCHEMA_RANGE,
    });
    expect(section(manifest, "dependencies")).toEqual({});
    expect(section(manifest, "optionalDependencies")).toEqual({});
  });

  it("src imports only @gwenjs/schema, @gwenjs/kit and its own files", () => {
    const srcDir = path.join(root, "src");
    expect(existsSync(srcDir), "src exists").toBe(true);
    const packages = new Set(sources(srcDir).flatMap(specifiers).map(packageOf));
    const external = [...packages].filter((name) => !name.startsWith(".")).sort();
    expect(external).toContain("@gwenjs/kit");
    expect(external.filter((name) => !ALLOWED.includes(name))).toEqual([]);
  });

  it("src and tests import the core only through #gwen entries, the schema, core/testing and core/node", () => {
    const offenders = ["src", "tests"].flatMap((dir) =>
      sources(path.join(root, dir)).flatMap((file) =>
        specifiers(file)
          .filter((specifier) => packageOf(specifier) === "@gwenjs/core")
          .filter((specifier) => !(dir === "tests" && CORE_TEST_ONLY.includes(specifier)))
          .map((specifier) => `${path.relative(root, file)}: ${specifier}`),
      ),
    );
    expect(offenders).toEqual([]);
  });
});
