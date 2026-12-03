import { defineConfig } from "vitepress";

export default defineConfig({
  title: "@gwenjs/inspector",
  description: "Read-only dev-time inspector for the GWEN game framework",
  base: "/inspector/",
  locales: {
    root: { label: "English", lang: "en" },
    fr: { label: "Francais", lang: "fr", link: "/fr/" },
  },
});
