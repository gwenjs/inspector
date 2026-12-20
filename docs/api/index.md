# API

## InspectorPlugin

`InspectorPlugin(options?)` reads the `introspection` service of a development engine. It declares `requires: { services: ["introspection"] }`. In production the service is absent: `engine.use(InspectorPlugin())` rejects with a core dependency error, which starts with `CORE:PLUGIN_DEPENDENCY_` and names `introspection`.

| Option | Default | Rule |
|---|---|---|
| `open` | `false` | A boolean. |
| `pageSize` | `50` | An integer from 1 to the engine `introspection.maxPageSize`. |
| `pollMs` | `250` | A finite number of 250 or more. |

A value outside its rule rejects with `CORE:PLUGIN_OPTIONS_INVALID`, one issue per key. A `pageSize` above the engine limit rejects with `INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER`. A contract version other than 1 rejects with `INSPECTOR:CONTRACT_VERSION_MISMATCH`.

### Panel

When a `document` exists, `setup` mounts one panel per engine under `document.body`, in an open shadow root. The panel starts closed with one always-visible toggle button; a click opens or closes it. `open: true` starts it open. A headless engine gets no panel.

While open, a timer of `pollMs` milliseconds reads `revisions()`, `engine.time` and the `scenes` service, and re-reads the engine only when one of them moved: a hold, a `timeScale` change or a navigation shows with no frame. Closed, it reads nothing. The panel is read-only: it renders text, no input. It lists the entities page by page (`pageSize`, previous and next, `listed` of `total`), the time (`Simulation held:` and every hold reason, or `Simulation running`, then `timeScale`), the scene stack (history, each live scene with its state and overlay kind, such as `Pause (active, modal)`, and each sleeping `keepAlive` scene by name; the introspection list when there is no `scenes` service), the systems of each phase with their timing (or a line that says timing needs `debug: true`), the plugins, the services and the hook listener counts. When the engine is faulted it shows a faulted line.

A read that throws raises `INSPECTOR:READ_FAILED`: the panel stops polling and shows the failure. The DOM structure is not public API.

After a good install, `globalThis.__GWEN_INSPECTOR__` is a frozen array with the `introspection` service of each engine. The plugin removes its entry on teardown. The property is deleted when the last engine goes.

## Module

Import the module and call it in `modules` of `gwen.config.ts` to install the plugin in development. The call takes the `InspectorOptions`:

```ts
import { defineConfig } from "@gwenjs/app";
import inspector from "@gwenjs/inspector/module";

export default defineConfig({ mainScene: "main", modules: [inspector({ open: true })] });
```

The `./module` entry declares the plugin `devOnly` and `requires: { services: ["introspection"] }`. The generated entry installs a `devOnly` plugin only behind `__GWEN_DEV__`, through a dynamic import. A production build holds no chunk of the plugin.

## InspectorErrorCodes

The three codes of the package: `CONTRACT_VERSION_MISMATCH`, `PAGE_SIZE_EXCEEDS_PROVIDER` and `READ_FAILED`. See [Errors](/api/errors).

## GwenInspectorError

The error class of the package. `code` is one of `InspectorErrorCodes`. `docsUrl` points at the matching anchor of the [errors page](/api/errors).
