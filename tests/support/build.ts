import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { gwen } from "@gwenjs/vite";
import { build } from "vite";
import { expect } from "vitest";
import { root } from "./repo.js";

export type BuildMode = "production" | "development";

/** What the fixture project resolves from its own `node_modules`: the framework, and this package. */
const LINKED = ["@gwenjs/app", "@gwenjs/core"];

const scratch = mkdtempSync(path.join(os.tmpdir(), "gwen-inspector-build-"));
const built = new Map<BuildMode, Promise<Record<string, string>>>();

/** Copies the fixture to the scratch directory and links the packages it imports, `dist` of this one included. */
function project(mode: BuildMode): string {
  const dir = path.join(scratch, `${mode}-app`);
  cpSync(path.join(root, "tests/fixtures/app-with-inspector"), dir, { recursive: true });
  const scope = path.join(dir, "node_modules/@gwenjs");
  mkdirSync(scope, { recursive: true });
  for (const name of LINKED)
    symlinkSync(
      path.join(root, "node_modules", name),
      path.join(scope, name.split("/")[1] ?? name),
      "dir",
    );
  symlinkSync(root, path.join(scope, "inspector"), "dir");
  return dir;
}

/** The text of every `.js` chunk of one build of the fixture, by file name. One build per mode. */
export function chunksOf(mode: BuildMode): Promise<Record<string, string>> {
  const known = built.get(mode);
  if (known) return known;
  const made = buildFixture(mode);
  built.set(mode, made);
  return made;
}

async function buildFixture(mode: BuildMode): Promise<Record<string, string>> {
  expect(
    existsSync(path.join(root, "dist/module.js")),
    "dist/module.js: run pnpm build first",
  ).toBe(true);
  const outDir = path.join(scratch, `${mode}-dist`);
  await build({
    root: project(mode),
    configFile: false,
    plugins: gwen(),
    logLevel: "silent",
    mode,
    build: { outDir, emptyOutDir: true, minify: false },
  });
  const assets = path.join(outDir, "assets");
  const files = (existsSync(assets) ? readdirSync(assets) : []).filter((file) =>
    file.endsWith(".js"),
  );
  return Object.fromEntries(
    files.map((file) => [file, readFileSync(path.join(assets, file), "utf8")]),
  );
}

/** Removes the scratch directory: the project copies, their links, the generated `.gwen` and the builds. */
export function cleanBuilds(): void {
  rmSync(scratch, { recursive: true, force: true });
}
