// A game that imports this package and uses nothing of it holds none of its code (gwenjs/gwen#2050).
// Real `vite build` of a game, on the built package (`pnpm build` first).
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { engineEntryAliases } from "@gwenjs/vite";
import { build } from "vite";
import { afterEach, describe, expect, it } from "vitest";
import { root } from "./support/repo.js";

const games: string[] = [];
afterEach(() => {
  for (const game of games.splice(0)) rmSync(game, { recursive: true, force: true });
});

/** The code of the game whose only file is `source`, with this package in its `node_modules`. */
async function gameCode(source: string): Promise<string> {
  const game = mkdtempSync(path.join(tmpdir(), "inspector-bundle-"));
  games.push(game);
  mkdirSync(path.join(game, "node_modules/@gwenjs"), { recursive: true });
  symlinkSync(root, path.join(game, "node_modules/@gwenjs/inspector"), "dir");
  const input = path.join(game, "game.js");
  writeFileSync(input, source);
  const result = await build({
    root: game,
    configFile: false,
    logLevel: "silent",
    resolve: { alias: engineEntryAliases() },
    build: { write: false, rollupOptions: { input } },
  });
  if (!("output" in result)) throw new Error("one build, one output");
  return result.output
    .map((file) => (file.type === "chunk" ? file.code : file.fileName))
    .join("\n");
}

const EMPTY_GAME = 'console.log("empty game");\n';

describe("a game that imports the package and lists no module", () => {
  it.each([
    ["@gwenjs/inspector", "{ InspectorPlugin }"],
    ["@gwenjs/inspector/module", "inspector"],
  ])(
    "an empty game that imports %s and does not use it is the empty game",
    async (entry, name) => {
      const empty = await gameCode(EMPTY_GAME);
      expect(empty).toContain("empty game");
      expect(await gameCode(`import ${name} from "${entry}";\n${EMPTY_GAME}`)).toBe(empty);
      expect(await gameCode(`import "${entry}";\n${EMPTY_GAME}`)).toBe(empty);
    },
    60_000,
  );

  it("a game that uses InspectorPlugin holds its code", async () => {
    const used = `import { InspectorPlugin } from "@gwenjs/inspector";\nconsole.log(InspectorPlugin);\n`;
    expect(await gameCode(used)).toContain("data-gwen-inspector");
  }, 60_000);
});
