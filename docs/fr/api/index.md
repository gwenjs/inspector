# API

## InspectorPlugin

`InspectorPlugin(options?)` lit le service `introspection` d'un moteur de développement. Il déclare `requires: { services: ["introspection"] }`. En production le service est absent : `engine.use(InspectorPlugin())` rejette avec une erreur de dépendance du cœur, dont le code commence par `CORE:PLUGIN_DEPENDENCY_` et qui nomme `introspection`.

| Option | Défaut | Règle |
|---|---|---|
| `open` | `false` | Un booléen. |
| `pageSize` | `50` | Un entier de 1 à `introspection.maxPageSize` du moteur. |
| `pollMs` | `250` | Un nombre fini de 250 ou plus. |

Une valeur hors règle rejette avec `CORE:PLUGIN_OPTIONS_INVALID`, une anomalie par clé. Un `pageSize` au-dessus de la limite du moteur rejette avec `INSPECTOR:PAGE_SIZE_EXCEEDS_PROVIDER`. Une version de contrat autre que 1 rejette avec `INSPECTOR:CONTRACT_VERSION_MISMATCH`.

### Panneau

Quand un `document` existe, `setup` monte un panneau par moteur sous `document.body`, dans un shadow root ouvert. Le panneau démarre fermé avec un bouton de bascule toujours visible ; un clic l'ouvre ou le ferme. `open: true` le démarre ouvert. Un moteur sans DOM n'a pas de panneau.

Ouvert, un minuteur de `pollMs` millisecondes lit `revisions()`, `engine.time` et le service `scenes`, et ne relit le moteur que si l'un d'eux a bougé : une suspension, un changement de `timeScale` ou une navigation s'affiche sans frame. Fermé, il ne lit rien. Le panneau est en lecture seule : il affiche du texte, aucun champ de saisie. Il liste les entités page par page (`pageSize`, précédent et suivant, `listed` sur `total`), le temps (`Simulation held:` et chaque raison de suspension, ou `Simulation running`, puis `timeScale`), la pile de scènes (l'historique, chaque scène vivante avec son état et son type d'overlay, par exemple `Pause (active, modal)`, et chaque scène `keepAlive` endormie par son nom ; la liste de l'introspection quand le service `scenes` est absent), les systèmes de chaque phase avec leur durée (ou une ligne qui dit que la durée demande `debug: true`), les plugins, les services et le nombre d'écouteurs de chaque hook. Quand le moteur est en panne, il affiche une ligne faulted.

Une lecture qui lève une erreur déclenche `INSPECTOR:READ_FAILED` : le panneau arrête le polling et montre l'échec. La structure du DOM n'est pas une API publique.

Après une installation réussie, `globalThis.__GWEN_INSPECTOR__` est un tableau gelé qui contient le service `introspection` de chaque moteur. Le plugin retire son entrée au teardown. La propriété est supprimée quand le dernier moteur s'arrête.

## Module

Importez le module et appelez-le dans `modules` de `gwen.config.ts` pour installer le plugin en développement. L'appel prend les `InspectorOptions` :

```ts
import { defineConfig } from "@gwenjs/app";
import inspector from "@gwenjs/inspector/module";

export default defineConfig({ mainScene: "main", modules: [inspector({ open: true })] });
```

L'entrée `./module` déclare le plugin `devOnly` et `requires: { services: ["introspection"] }`. L'entrée générée n'installe un plugin `devOnly` que derrière `__GWEN_DEV__`, par un import dynamique. Un build de production ne contient aucun chunk du plugin.

## InspectorErrorCodes

Les trois codes du paquet : `CONTRACT_VERSION_MISMATCH`, `PAGE_SIZE_EXCEEDS_PROVIDER` et `READ_FAILED`. Voir [Erreurs](/fr/api/errors).

## GwenInspectorError

La classe d'erreur du paquet. `code` est l'une des valeurs de `InspectorErrorCodes`. `docsUrl` pointe vers l'ancre correspondante de la [page des erreurs](/fr/api/errors).
