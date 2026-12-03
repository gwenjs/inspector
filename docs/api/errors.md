# Errors

Every error of `@gwenjs/inspector` is a `GwenInspectorError`. Its `code` starts with `INSPECTOR:`.

A production engine has no `introspection` service. `engine.use(InspectorPlugin())` then rejects with the core dependency error, not with an inspector code.

When `setup` throws, `engine.use` rejects with the original error and the engine also publishes `CORE:PLUGIN_SETUP_ERROR` on `engine.errors`.

## Codes

### INSPECTOR:CONTRACT_VERSION_MISMATCH {#inspector-contract-version-mismatch}

Cause: the `introspection` service reports a contract version other than 1. The message names both versions.

Fix: install the `@gwenjs/inspector` release that reads the contract version of your engine.

### INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER {#inspector-page-size-exceeds-provider}

Cause: `pageSize` is larger than `introspection.maxPageSize` of the engine. The message names both numbers. The default `pageSize` is 50, so an engine whose `introspection.maxPageSize` is below 50 refuses `InspectorPlugin()` without options.

Fix: pass a `pageSize` of at most the engine limit, or raise the engine `introspection.maxPageSize`.

### INSPECTOR:READ_FAILED {#inspector-read-failed}

Cause: the engine threw while the inspector read it. The panel raises it when `revisions()`, `snapshot()`, `entities()` or `hooks()` throws: it stops polling, shows one `Read failed` line and logs the error once through `engine.logger`.

Fix: reload the page once the cause is fixed.
