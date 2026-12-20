import { defineConfig } from "@gwenjs/app";
import inspector from "@gwenjs/inspector/module";

export default defineConfig({ mainScene: "main", modules: [inspector()] });
