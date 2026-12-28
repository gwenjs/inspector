# @gwenjs/inspector

Read-only dev-time inspector for the GWEN game framework.

`gwen add inspector` will be available once the module is listed in the GWEN module registry.

## Peers

| Package | Range |
|---|---|
| `@gwenjs/kit` | `^1.0.0-alpha.0` |
| `@gwenjs/schema` | `^1.0.0-alpha.0` |

The plugin reads the engine only through the `introspection` service declared in `@gwenjs/schema`.
It never imports `@gwenjs/core`.

## Surface

`InspectorPlugin`, `InspectorErrorCodes`, `GwenInspectorError`; types `InspectorOptions`, `InspectorErrorCode`. The `./module` entry exports `default` and the type `InspectorOptions`.

`InspectorPlugin` requires the dev-only `introspection` service. It lists that service on `globalThis.__GWEN_INSPECTOR__` and removes it on teardown. In a page with a `document`, it also mounts a closed read-only panel with a toggle button; the panel is not public API.
