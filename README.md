# @gwenjs/inspector

Read-only dev-time inspector for the GWEN game framework.

`gwen add inspector` will be available once the module is listed in the GWEN module registry.

## Peers

| Package | Range |
|---|---|
| `@gwenjs/kit` | `^1.0.0-alpha.0` |
| `@gwenjs/schema` | `^0.1.1` |

The plugin reads the engine only through the `introspection` service declared in `@gwenjs/schema`.
It never imports `@gwenjs/core`.

## Surface

`InspectorPlugin`, `InspectorErrorCodes`, `GwenInspectorError`; types `InspectorOptions`, `InspectorErrorCode`. The `./module` entry exports `default`.

`InspectorPlugin` requires the dev-only `introspection` service. It lists that service on `globalThis.__GWEN_INSPECTOR__` and removes it on teardown. The panel lands in a later PR.
