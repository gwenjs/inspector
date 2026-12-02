import { definePlugin } from "@gwenjs/kit/plugin";
import type { InspectorOptions } from "./types.js";

const DEFAULTS: Required<InspectorOptions> = { open: false, pageSize: 50, pollMs: 250 };

/** Inspector plugin. Inert: it reads nothing and shows nothing. The behaviour PRs add the service read and the panel. */
export const InspectorPlugin = definePlugin(
  { provides: [], options: { defaults: DEFAULTS, validate: () => [] } },
  () => ({
    name: "@gwenjs/inspector",
    setup() {},
  }),
);
