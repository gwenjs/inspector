import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import vitestConfig from "../vitest.config.js";
import { isRecord, readJson, readText, root, section } from "./support/repo.js";

const STACK_PIN = /^1\.0\.0-integration\.\d{14}\.g[0-9a-f]{7}$/;

describe("repository shape", () => {
  it("package.json exists and names @gwenjs/inspector under MPL-2.0 with LICENSE in files", () => {
    const manifest = readJson("package.json");
    expect(manifest.name).toBe("@gwenjs/inspector");
    expect(manifest.license).toBe("MPL-2.0");
    expect(manifest.files).toContain("LICENSE");
  });

  it("exports the root and ./module entries", () => {
    const exportsField = readJson("package.json").exports;
    expect(isRecord(exportsField) ? Object.keys(exportsField) : []).toEqual(
      expect.arrayContaining([".", "./module"]),
    );
  });

  it("devDependencies pin the stack packages to one exact version", () => {
    const dev = section(readJson("package.json"), "devDependencies");
    const stack = [
      "@gwenjs/app",
      "@gwenjs/core",
      "@gwenjs/kit",
      "@gwenjs/plugin-conformance",
      "@gwenjs/schema",
      "@gwenjs/vite",
    ];
    // Vitest 4 throws TypeError if toMatch receives undefined. A missing pin becomes the word, which fails the match.
    for (const name of stack) {
      const spec = dev[name] === undefined ? "undefined" : dev[name];
      expect(spec, name).toMatch(STACK_PIN);
    }
    expect(new Set(stack.map((name) => dev[name])).size).toBe(1);
  });

  it("gwen manifest declares a plugin that provides nothing", () => {
    const gwen = readJson("package.json").gwen;
    expect(isRecord(gwen) ? gwen.type : undefined).toBe("plugin");
    expect(isRecord(gwen) ? gwen.provides : undefined).toEqual([]);
  });

  it("LICENSE, README.md and oxlint.json exist", () => {
    for (const file of ["LICENSE", "README.md", "oxlint.json"]) {
      expect(existsSync(path.join(root, file)), file).toBe(true);
    }
  });

  it("oxlint refuses @gwenjs/core, renderer-core and camera-core imports in src", () => {
    const config = JSON.stringify(readJson("oxlint.json"));
    expect(config).toContain("no-restricted-imports");
    for (const name of ["@gwenjs/core", "@gwenjs/renderer-core", "@gwenjs/camera-core"]) {
      expect(config, name).toContain(name);
    }
  });

  it("CI runs on every pull request, and the conformance workflow is called", () => {
    const ci = readText(".github/workflows/ci.yml");
    expect(ci).toMatch(/^\s*pull_request:\s*$/m);
    expect(ci).not.toMatch(/pull_request:\s*\n\s*branches:/);
    expect(ci).toContain("gwenjs/gwen/.github/workflows/plugin-conformance.yml@");
  });

  it("vitest.config.ts defines __GWEN_DEV__", () => {
    expect(readText("vitest.config.ts")).toContain("__GWEN_DEV__");
  });

  it("each vitest project resolves the #gwen entries to the core modules", () => {
    const projects = vitestConfig.test?.projects ?? [];
    expect(projects).toHaveLength(2);
    for (const project of projects) {
      const resolve = isRecord(project) && isRecord(project.resolve) ? project.resolve : {};
      const rows = Array.isArray(resolve.alias) ? resolve.alias.filter(isRecord) : [];
      const target = (id: string): unknown =>
        rows.find((row) => row.find instanceof RegExp && row.find.test(id))?.replacement;
      expect(target("#gwen/core")).toBe("@gwenjs/core");
      expect(target("#gwen/scene")).toBe("@gwenjs/core/scene");
    }
  });

  it("the editor types of the #gwen entries come from @gwenjs/vite/virtual", () => {
    for (const file of ["tsconfig.json", "tsconfig.test.json"]) {
      const options = readJson(file).compilerOptions;
      const types = isRecord(options) && Array.isArray(options.types) ? options.types : [];
      expect(types, file).toContain("@gwenjs/vite/virtual");
    }
  });

  it("the first release is 0.1.0, and release-please then follows the version of package.json", () => {
    const config = readJson("release-please-config.json");
    // Without it, release-please makes the first release 1.0.0.
    expect(config).toHaveProperty("initial-version", "0.1.0");
    expect(config).toHaveProperty(["packages", ".", "package-name"], "@gwenjs/inspector");
    const { version } = readJson("package.json");
    expect(readJson(".release-please-manifest.json")).toEqual({ ".": version });
  });

  it("the VitePress base is /inspector/", () => {
    expect(readText("docs/.vitepress/config.ts")).toContain('base: "/inspector/"');
  });

  // These three tests read the workflow text. They do not prove the GitHub run.
  it("the docs workflow installs without the @gwenjs stack pins", () => {
    const docs = readText(".github/workflows/deploy-docs.yml");
    const install = "pnpm install --no-frozen-lockfile --ignore-scripts";
    expect(docs).not.toContain("setup-node-pnpm");
    expect(docs).toContain('startswith("@gwenjs/")');
    expect(docs).toContain(install);
    expect(docs.indexOf('startswith("@gwenjs/")')).toBeLessThan(docs.indexOf(install));
    expect(docs.indexOf(install)).toBeLessThan(docs.indexOf("pnpm docs:build"));
  });

  it("the docs workflow builds on pull requests to main and deploys from main only", () => {
    const docs = readText(".github/workflows/deploy-docs.yml");
    expect(docs).toMatch(/pull_request:\s*\n\s*branches:\s*\[main\]/);
    expect(docs).toMatch(/^ {2}deploy:\n {4}if: github\.ref == 'refs\/heads\/main'$/m);
    const build = docs.slice(docs.indexOf("  build:\n"), docs.indexOf("  deploy:\n"));
    expect(build).toContain("run: pnpm docs:build");
    expect(build).not.toMatch(/^ {4}if:/m);
  });

  it("the docs workflow keeps pull request runs out of the pages concurrency group", () => {
    const docs = readText(".github/workflows/deploy-docs.yml");
    expect(docs).toContain(
      "group: ${{ github.event_name == 'pull_request' && format('pages-pr-{0}', github.event.number) || 'pages' }}",
    );
  });

  it("only a push on main of this repository starts a release", () => {
    const release = readText(".github/workflows/release.yml").replace(/\s+/g, " ");
    expect(release).toContain("on: workflow_run:");
    expect(release).toContain("branches: [main]");
    // `branches` reads the name of the head: a branch of a fork can be named main too.
    expect(release).toContain(
      "release-please: name: Release Please runs-on: ubuntu-latest if: >- " +
        "github.event.workflow_run.conclusion == 'success' && " +
        "github.event.workflow_run.event == 'push' && " +
        "github.event.workflow_run.head_repository.full_name == github.repository permissions:",
    );
  });
});
