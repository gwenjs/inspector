# API

## InspectorPlugin

`InspectorPlugin(options?)` reads the `introspection` service of a development engine. It declares `requires: { services: ["introspection"] }`. In production the service is absent: `engine.use(InspectorPlugin())` rejects with a core dependency error, which starts with `CORE:PLUGIN_DEPENDENCY_` and names `introspection`.

| Option | Default | Rule |
|---|---|---|
| `open` | `false` | A boolean. |
| `pageSize` | `50` | An integer from 1 to the engine `introspection.maxPageSize`. |
| `pollMs` | `250` | A finite number of 250 or more. |

A value outside its rule rejects with `CORE:PLUGIN_OPTIONS_INVALID`, one issue per key. A `pageSize` above the engine limit rejects with `INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER`. A contract version other than 1 rejects with `INSPECTOR:CONTRACT_VERSION_MISMATCH`.

After a good install, `globalThis.__GWEN_INSPECTOR__` is a frozen array with the `introspection` service of each engine. The plugin removes its entry on teardown. The property is deleted when the last engine goes.

## InspectorErrorCodes

The three codes of the package: `CONTRACT_VERSION_MISMATCH`, `PAGE_SIZE_EXCEEDS_PROVIDER` and `READ_FAILED`. See [Errors](/api/errors).

## GwenInspectorError

The error class of the package. `code` is one of `InspectorErrorCodes`. `docsUrl` points at the matching anchor of the [errors page](/api/errors).
