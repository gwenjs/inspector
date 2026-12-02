# API

## InspectorPlugin

`InspectorPlugin(options?)` lit le service `introspection` d'un moteur de développement. Il déclare `requires: { services: ["introspection"] }`. En production le service est absent : `engine.use(InspectorPlugin())` rejette avec une erreur de dépendance du cœur, dont le code commence par `CORE:PLUGIN_DEPENDENCY_` et qui nomme `introspection`.

| Option | Défaut | Règle |
|---|---|---|
| `open` | `false` | Un booléen. |
| `pageSize` | `50` | Un entier de 1 à `introspection.maxPageSize` du moteur. |
| `pollMs` | `250` | Un nombre fini de 250 ou plus. |

Une valeur hors règle rejette avec `CORE:PLUGIN_OPTIONS_INVALID`, une anomalie par clé. Un `pageSize` au-dessus de la limite du moteur rejette avec `INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER`. Une version de contrat autre que 1 rejette avec `INSPECTOR:CONTRACT_VERSION_MISMATCH`.

Après une installation réussie, `globalThis.__GWEN_INSPECTOR__` est un tableau gelé qui contient le service `introspection` de chaque moteur. Le plugin retire son entrée au teardown. La propriété est supprimée quand le dernier moteur s'arrête.

## InspectorErrorCodes

Les trois codes du paquet : `CONTRACT_VERSION_MISMATCH`, `PAGE_SIZE_EXCEEDS_PROVIDER` et `READ_FAILED`. Voir [Erreurs](/fr/api/errors).

## GwenInspectorError

La classe d'erreur du paquet. `code` est l'une des valeurs de `InspectorErrorCodes`. `docsUrl` pointe vers l'ancre correspondante de la [page des erreurs](/fr/api/errors).
