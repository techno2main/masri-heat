# `_docs` — documentation du backend MASRI HEAT

Ce dossier contient la conception du backend PHP + base SQL, **avant** toute implémentation.

| Fichier | Rôle |
| --- | --- |
| `PA-backend.md` | **PA (Plan d'Architecture)** : audit de l'existant, 14 décisions, modèle de données, contrat d'API v1, sécurité, intégration front, plan d'exécution en 14 étapes (0 → 13), recette, risques. |
| `sql/001-schema.sql` | Schéma complet : 37 tables InnoDB, 20 contraintes `CHECK`, clés étrangères, index, vue `v_public_members`. |
| `sql/002-seed-core.sql` | Référentiels + 20 comptes de démonstration + badges + invitations + formules + inscriptions Papyrus + achats témoins. |

## Ordre de lecture recommandé

1. `PA-backend.md` §1 → §3 (objet, audit, décisions).
2. `PA-backend.md` §5 (modèle de données) avec `sql/001-schema.sql` ouvert à côté.
3. `PA-backend.md` §6 (contrat d'API).
4. `PA-backend.md` §9 (étapes) pour l'exécution.

## État d'avancement

| Étape | Statut |
| --- | --- |
| 0 — Cadrage et PA | ✅ terminé (ce dossier) |
| 1 — Base locale `ellene_masri_heat` + import | ✅ terminée — base, schéma, seeds et neuf visuels en place (§9.3 du PA) |
| 2 — Squelette API | 🟡 en cours (§9.4 du PA) |
| 3 → 13 | ⏳ à faire |

Le schéma et les seeds ont été validés sur une base jetable `masri_heat_check` (37 tables, 1 vue,
20 CHECK, 20 membres, 18 badges, 10 inscriptions Papyrus), puis cette base a été supprimée.

## Règles à respecter

- Ne pas lancer de serveur de dev depuis un terminal d'agent ; le serveur Vite de l'utilisateur
  reste sur `5188` (`AGENTS.md`).
- L'API de développement utilisera le serveur PHP dédié sur `127.0.0.1:8099` (proxy Vite `/api`).
- La base dédiée est `ellene_masri_heat` ; ne jamais modifier `ellene_store`, `ellene_wp`, `chennebrun_db`
  ou `shawenda_wp`.
- Toute évolution du schéma passe par un nouveau fichier `sql/00X-….sql` et une ligne dans
  `schema_migrations`.

## Comptes de démonstration (seeds)

Mot de passe commun : `Masri2026!` (à changer avant toute mise en ligne).

| Compte | E-mail | Rôle |
| --- | --- | --- |
| Ellene | `ellene@masri-heat.test` | `ellene` |
| Tys8n | `tyson@masri-heat.test` | `admin` |
| Teresa | `teresa@masri-heat.test` | `premium` |
| Swatta | `swatta@masri-heat.test` | `member` |
