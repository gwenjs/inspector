import { engineEntryAliases } from "@gwenjs/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  define: { __GWEN_DEV__: "true" },
  resolve: { alias: engineEntryAliases() },
  test: { environment: "node", globals: false, include: ["tests/**/*.wasm.test.ts"] },
});
