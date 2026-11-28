# Masri Heat Solutions

Application MASRI HEAT — communauté privée et univers d'Ellene Masri : musique, art IA,
événements et Sanctuary.

## Stack

- React 19 + TanStack Start / TanStack Router (SSR)
- Vite 8 + Tailwind CSS 4
- Composants shadcn/ui (Radix)
- Tests : Vitest + Testing Library

## Développement

Node.js 22+ et npm sont requis.

```sh
npm install --legacy-peer-deps
npm run dev
```

Le serveur de développement écoute sur **http://127.0.0.1:8080**.

`8080` est le port réservé du projet : il est défini dans `vite.config.ts`
(`server.port` / `preview.port`) et dans les scripts `dev` / `preview` avec
`strictPort: true`, donc Vite échoue au démarrage plutôt que de basculer sur un
autre port.

`--legacy-peer-deps` est nécessaire avec npm 10.9 : la résolution des peer
dependencies de Vitest 4 fait échouer l'installation standard
(`Cannot read properties of null (reading 'edgesOut')`).

## Scripts

| Commande                | Rôle                                       |
| ----------------------- | ------------------------------------------ |
| `npm run dev`           | Serveur de développement sur le port 8080  |
| `npm run build`         | Build de production                        |
| `npm run preview`       | Prévisualisation du build sur le port 8080 |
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
