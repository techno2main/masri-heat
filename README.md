# Masri Heat Solutions

Application MASRI HEAT — communauté privée et univers d'Ellene Masri : musique, art IA,
événements et Sanctuary.

## Stack

- React 19 + TanStack Start / TanStack Router (SSR)
- Vite 8 + Tailwind CSS 4
- Composants shadcn/ui (Radix)
- Tests : Vitest + Testing Library

## Développement

Sur Windows, démarrer MySQL dans XAMPP, puis lancer le projet depuis sa racine. Node.js 22+ et npm sont requis.

```sh
npm install --legacy-peer-deps  # première installation
npm run dev:bg
```

Le serveur de développement écoute sur **http://127.0.0.1:5188**.

`5188` est le port réservé du projet : il est défini uniquement dans
`vite.config.ts` (`server.port` / `preview.port`) avec `strictPort: true`, donc
Vite échoue au démarrage plutôt que de basculer sur un autre port. Il a été
choisi parce que le port 8080 appartient à XAMPP/Apache (et figure même dans les
plages d'exclusion de ports de Windows sur cette machine) : ne le réutilise pas
pour un autre projet.

`--legacy-peer-deps` est nécessaire avec npm 10.9 : la résolution des peer
dependencies de Vitest 4 fait échouer l'installation standard
(`Cannot read properties of null (reading 'edgesOut')`).

### Serveur de dev hors du terminal intégré (obligatoire en session IA)

Les commandes exécutées par l'agent IA (Cline) passent par un terminal intégré de
VS Code : un `npm run dev` lancé dans un de ces terminaux est tué à la commande
suivante. Le serveur doit donc tourner **hors** de ce pool de terminaux, de deux
façons possibles :

| Mode         | Commande                                                     | Logs              |
| ------------ | ------------------------------------------------------------ | ----------------- |
| Arrière-plan | `npm run dev:bg`                                             | `.dev-server.log` |
| Fenêtre      | double-clic sur `dev.cmd` (ou tâche VS Code _dev: fenêtre…_) | console en direct |

`npm run dev:bg` = `scripts/dev-background.ps1` : démarre Vite via COM
`WScript.Shell`, donc **détaché** du terminal appelant (il survit à sa fermeture
et aux commandes de l'agent), en écrivant la sortie dans `.dev-server.log`
(ignoré par git). Le lanceur vérifie MariaDB, démarre ou réutilise l’API PHP sur 8189, puis vérifie la réponse de l’API à travers Vite sur 5188. Relancer la même commande rétablit une API arrêtée même si Vite tourne déjà. Le démarrage par `dev.cmd` ou `npm run dev` vérifie également l’API.

Depuis VS Code : `Ctrl+Shift+P` → _Tasks: Run Task_ → **dev: serveur en
arrière-plan (logs)**. Les deux tâches vivent dans `.vscode/tasks.json`, non
versionné puisque `.vscode/` est ignoré ; sur une autre machine, `npm run dev:bg`
suffit.

Pour arrêter le serveur d'arrière-plan :

```powershell
Stop-Process -Id (Get-NetTCPConnection -LocalPort 5188 -State Listen).OwningProcess
```

Ne lance pas un second `npm run dev` : `strictPort: true` le fait échouer tant que
5188 est occupé.

## Scripts

| Commande                | Rôle                                       |
| ----------------------- | ------------------------------------------ |
| `npm run dev`           | Serveur de développement sur le port 5188  |
| `npm run build`         | Build de production                        |
| `npm run preview`       | Prévisualisation du build sur le port 5188 |
| `npm run lint`          | ESLint + classes Tailwind canoniques       |
| `npm run lint:tailwind` | Contrôle des classes Tailwind canoniques   |
| `npm run format`        | Prettier                                   |
| `npm run test`          | Tests Vitest                               |

## Structure

- `src/routes/` — routes TanStack Start (file-based routing)
- `src/components/mh/` — composants partagés MASRI
- `src/lib/store.tsx` — état de démo persisté en localStorage
- `src/i18n/` — traductions EN/FR
- `src/data/` — données de démonstration et types
