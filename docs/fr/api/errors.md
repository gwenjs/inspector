# Erreurs

Toute erreur de `@gwenjs/inspector` est une `GwenInspectorError`. Son `code` commence par `INSPECTOR:`.

Un moteur de production n'a pas de service `introspection`. `engine.use(InspectorPlugin())` rejette alors avec l'erreur de dépendance du cœur, pas avec un code inspector.

Quand `setup` lève une erreur, `engine.use` rejette avec l'erreur d'origine et le moteur publie aussi `CORE:PLUGIN_SETUP_ERROR` sur `engine.errors`.

## Codes

### INSPECTOR:CONTRACT_VERSION_MISMATCH {#inspector-contract-version-mismatch}

Cause : le service `introspection` annonce une version de contrat autre que 1. Le message nomme les deux versions.

Correction : installez la version de `@gwenjs/inspector` qui lit la version de contrat de votre moteur.

### INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER {#inspector-page-size-exceeds-provider}

Cause : `pageSize` dépasse `introspection.maxPageSize` du moteur. Le message nomme les deux nombres. Le `pageSize` par défaut est 50 : un moteur dont `introspection.maxPageSize` est inférieur à 50 refuse `InspectorPlugin()` sans options.

Correction : passez un `pageSize` au plus égal à la limite du moteur, ou augmentez `introspection.maxPageSize` du moteur.

### INSPECTOR:READ_FAILED {#inspector-read-failed}

Cause : le moteur a levé une erreur pendant la lecture de l'inspector. Le panneau le lève quand `revisions()`, `snapshot()`, `entities()` ou `hooks()` lève une erreur : il arrête le polling, affiche une ligne `Read failed` et journalise l'erreur une fois par `engine.logger`.

Correction : rechargez la page une fois la cause corrigée.
