# PA — Backend PHP + base SQL « MASRI HEAT »

**PA = Plan d'Architecture** : document de conception et de mise en œuvre qui fige les choix
techniques, le modèle de données, le contrat d'API et l'ordre d'exécution. Il sert de référence
unique jusqu'à la bascule du front sur l'API réelle.

| Élément             | Valeur                                                                                                                                                                                                                                                                                                                                                    |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Projet              | MASRI HEAT (`masri-heat`), communauté privée d'Ellene Masri                                                                                                                                                                                                                                                                                               |
| Version du PA       | 5.5                                                                                                                                                                                                                                                                                                                                                       |
| Date                | 01/12/2026                                                                                                                                                                                                                                                                                                                                                |
| Branche de travail  | `codex/bo-gestion` (branche dédiée à la gestion BO)                                                                                                                                                                                                                                                                                                       |
| Périmètre de ce lot | Backend API v1, raccordement du front, BO de gestion et préparation de déploiement                                                                                                                                                                                                                                                                        |
| Documents liés      | `_docs/sql/001-schema.sql`, `_docs/sql/002-seed-core.sql`, `_docs/sql/003-moderation-states.sql`, `_docs/sql/004-order-fulfillment.sql`, `_docs/sql/005-subscription-price-snapshot.sql`, `_docs/sql/006-member-favorites.sql`, `_docs/sql/007-member-premium-overrides.sql`, `_docs/sql/008-profile-avatar.sql`, `_docs/sql/009-invitation-tracking.sql` |
| Règle de travail    | Aucun serveur de dev lancé depuis un terminal d'agent (cf. `AGENTS.md`)                                                                                                                                                                                                                                                                                   |

---

## Suivi du PA et reprise de session

**État au 01/12/2026 :** après une corruption de la table système Aria `mysql.db`, celle-ci a été réparée à froid avec une sauvegarde intégrale préalable (`D:\bak-mysql-data-20261130-1644`) ; MariaDB a ensuite confirmé `ready for connections` et PDO a confirmé l'accès à `ellene_masri_heat`. Deux lignes illisibles sur cinq ont été perdues dans cette table système ; les privilèges globaux de `root` restent présents. La cause initiale de la corruption récurrente n'est pas établie. L'API a également été trouvée arrêtée sur `8189`, puis relancée. Une étape locale de stabilisation, ajoutée après le plan initial, fournit un lanceur API idempotent qui vérifie PDO et `/health` sans démarrer MySQL ni toucher à Vite ; sa recette sur le poste a réussi. Les étapes BO 14 à 20, ajoutées à la demande de l'utilisateur avant production, sont terminées. L'étape 22 (annuaire Members) est terminée : filtres immédiats, tri, ordre des comptes clés, favoris persistés en base et confirmation partagée ; le doublon Admin/favori signalé ensuite est corrigé et vérifié dans la preview. L'étape 23 est terminée : édition membre commune à la fiche et à Admin/Members, édition des badges par Admin/Artiste (bio personnelle depuis l’étape 24), rôles/statuts selon droits, et surclassement Premium manuel sans échéance réservé à Ellene. La migration 007 a été appliquée après sauvegarde locale. La recette API grant/revoke du compte QA confirme la restauration du rôle `member` et le refus Admin (403) ; toutefois, six autres changements de rôle Premium→Member apparaissent dans l'audit sous l'acteur Admin pendant la recette, sans correspondre aux requêtes de ce scénario. L'utilisateur confirme avoir effectué ces six changements pendant la recette. Les rôles choisis sont à conserver. La sauvegarde `.step23-db-before-007.sql` est conservée. Les actions locales 1 à 5 de l'étape 13 sont terminées ; ses actions OVH 6 à 10 restent en attente d'un GO distinct. Aucune mise en production n'est autorisée sans cet accord. L'étape locale 21 est terminée. Le front ne lit pas `src/data/mock.ts` à l'exécution.
La base `ellene_masri_heat` est
créée avec `utf8mb4_unicode_ci` et apparaît dans le groupe Ellene de phpMyAdmin ; le schéma est
importé (37 tables initiales + les tables `member_favorites` et `member_premium_overrides`, 1 vue, 20 contraintes `CHECK`) ; les seeds sont importés (20 membres, 18 badges,
10 inscriptions Papyrus, migrations `001`–`007`). Les migrations 004 (état logistique séparé du paiement), 005 (snapshot de prix/devise d'abonnement), 006 (favoris de l'annuaire) et 007 (surclassement Premium d'Ellene) sont appliquées après sauvegarde locale. Étape 19 terminée : API et BO de gestion catalogue/commandes avec fixture QA. Étape 20 terminée : tarification Premium BO, effet limité aux nouvelles souscriptions, snapshots des abonnements actifs et recette conforme. L'étape 22 est également terminée ; quatre favoris préexistants sont en base. Les neuf visuels requis sont copiés dans
`public/demo/`. Le squelette du backend est en place et sa recette HTTP locale est validée sur le
port libre `8189` ; le port `8099` appartient à une plage réservée par Windows.

| Étape                                                                                    | État                            | Sortie attendue                                                                                                                                                                                                                        |
| ---------------------------------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 — Cadrage et PA                                                                        | **FAIT**                        | Décisions et plan documentés ; critères §9.2 remplis.                                                                                                                                                                                  |
| 1 — Base locale                                                                          | **FAIT**                        | Base, schéma, seeds et neuf visuels prêts ; contrôles §9.3 validés.                                                                                                                                                                    |
| 2 — Squelette API                                                                        | **FAIT**                        | Bootstrap, PDO, HTTP, routeur, points d'entrée et `/health` ; recette HTTP validée sur `8189`.                                                                                                                                         |
| 3 — Authentification                                                                     | **FAIT**                        | Routes, sessions, invitations, inscriptions, limitation de débit, CSRF et politique des 1 000 mots de passe courants implémentés.                                                                                                      |
| 4 — Médias privés                                                                        | **FAIT**                        | Upload/ré-encodage d'images, lecture authentifiée avec ETag, neuf visuels privés et contenus de démonstration persistés ; recette validée.                                                                                             |
| 5 — Annuaire et profils                                                                  | **FAIT**                        | Recherche, pagination, profils, modification de son profil et DTO membre ; recette §9.7 validée.                                                                                                                                       |
| 6 — Mur                                                                                  | **FAIT**                        | Lecture et écriture des posts, réactions/commentaires, suppressions logiques et limites de débit ; recette §9.8 validée.                                                                                                               |
| 7 — Notifications                                                                        | **FAIT**                        | Fan-out, déclencheurs, boîte de réception, lecture et purge à 12 mois ; recette §9.9 validée.                                                                                                                                          |
| 8 — Événements, Oracle, annonces                                                         | **FAIT**                        | Catalogue/RSVP, événements admin audités, sondages/votes, annonces Ellene et notifications de publication ; recette HTTP validée.                                                                                                      |
| 9 — Papyrus, galerie, sanctuaire                                                         | **FAIT**                        | Éditions/blocs et inscriptions Papyrus, galerie avec suppression logique, contenus Premium et protection des assets ; recette HTTP validée.                                                                                            |
| 10 — Boutique et abonnements                                                             | **FAIT**                        | Catalogue, panier, checkout idempotent, commandes, abonnements, rôle Premium et historique ; recette §9.12 validée.                                                                                                                    |
| 11 — Administration                                                                      | **FAIT**                        | Membres protégés, modération, invitations, statistiques, agrégat `/home` et audit ; recette §9.13 validée.                                                                                                                             |
| 12 — Bascule du front                                                                    | **FAIT**                        | Écrans raccordés à l'API ; recette navigateur locale et persistance multi-session validées. Fixtures de recette conservées pour le BO.                                                                                                 |
| 13 — Durcissement et production                                                          | **EN ATTENTE**                  | Actions locales 1 à 5 terminées. Actions OVH 6 à 10 reportées jusqu'à la fin des étapes 18 à 20 et à un go dédié.                                                                                                                      |
| 14 — Membres, rôles et badges                                                            | **FAIT (4/4)**                  | Droits serveur et contrôles BO par niveau validés ; 29 contrôles API, UI et statiques conformes, données métier inchangées.                                                                                                            |
| 15 — Invitations                                                                         | **FAIT (1/1)**                  | Création par formulaire réel, code et expiration testés, révocation, pagination et permissions validés ; deux invitations QA révoquées et auditées, seeds préservés.                                                                   |
| 16 — Audit et statistiques BO                                                            | **FAIT (2/2)**                  | Audit filtrable/paginé sans payload ni IP ; statistiques et reprise après erreur réseau/changement de langue validées, contrôles statiques réussis.                                                                                    |
| 17 — Modération des posts et commentaires                                                | **FAIT (4/4)**                  | Migration 003 appliquée sans perte ; droits Admin/Artiste, promotion Artiste→Admin, CSRF, filtres, pagination, masquage/restauration, motifs, audit et refus Premium/membre recettés ; contenus et rôles QA restaurés, audit conservé. |
| 18 — Gestion des événements et sondages                                                  | **FAIT (3/3)**                  | Édition/annulation des événements ; édition/fermeture/retrait des sondages ; permissions, CSRF, RSVP, votes, persistance, affichage BO et audit recettés.                                                                              |
| 19 — Boutique : catalogue et commandes                                                   | **FAIT (4/4)**                  | API et BO de gestion produits/commandes ; suivi logistique séparé du paiement ; recette des permissions, stock, archivage et checkout simulé conforme.                                                                                 |
| 20 — Tarifs Premium BO                                                                   | **FAIT (4/4)**                  | Tarifs Premium administrables au BO ; nouvelles souscriptions seulement ; abonnements actifs et historiques conservent leur prix snapshoté ; API, UI, rôles et absence d'effet rétroactif recettés.                                    |
| 21 — Stabilisation du démarrage local (ajout après le plan initial)                      | **FAIT (1/1)**                  | PDO validé, API démarrée puis réutilisée au second lancement. Santé HTTP 200 sur 8189 et via Vite 5188.                                                                                                                                |
| 22 — Annuaire Members : filtres, tri et favoris (ajout à la demande)                     | **FAIT (4/4)**                  | Filtres live et combinables, tri, cartes mises en avant, favoris persistés ; migration 006 et recette navigateur/API terminées sans altérer les données QA.                                                                            |
| 23 — Édition mutualisée des membres et surclassement Premium Ellene (ajout à la demande) | **FAIT (5/5)**                  | Migration 007 appliquée. Édition mutualisée et surclassement Premium clôturés sur retour utilisateur.                                                                                                                                  |
| 24 — Profil personnel                                                                    | **FAIT (4/4)**                  | Bio réservée à son auteur (remplace la décision de l’étape 23), pays, photo et bannière avec cadrage. Vérification mobile différée et non bloquante.                                                                                   |
| 25 — Pastilles de navigation                                                             | **FAIT (3/3)**                  | Compteurs par rubrique et par rôle. Contrôle fonctionnel SQL réalisé sur les quatre rôles. Clôture confirmée par l’utilisateur.                                                                                                        |
| 26 — Pages d’erreur mutualisées                                                          | **Implémenté localement (3/3)** | Modèle égyptien FR/EN pour le routeur, les pannes de chargement des données et la connexion. Pages HTML autonomes préparées pour Apache. Recette HTTP hébergée à l’étape 13.                                                           |

### Prochaine action

**Prochaine action PA :** attendre le GO pour la demande de changement d’adresse e-mail de connexion. Les étapes 23, 24 et 25 sont terminées. Le contrôle mobile du profil pourra être repris au besoin. Étape 21 terminée. Les actions OVH 6 à 10 de l’étape 13 attendent un GO distinct.

### Découpage de l'étape 2 (6 actions)

| Action | État     | Livrable                                                                                                                                                                               |
| ------ | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1/6    | **FAIT** | `bootstrap.php`, parseur `.env`, autoloader, UTC, gestionnaire d'erreurs.                                                                                                              |
| 2/6    | **FAIT** | `Connection::pdo()` avec PDO et session UTC.                                                                                                                                           |
| 3/6    | **FAIT** | `Request` et `Response` avec JSON et traçabilité.                                                                                                                                      |
| 4/6    | **FAIT** | `Router` : routes, paramètres et réponses 404/405 ; syntaxe PHP vérifiée.                                                                                                              |
| 5/6    | **FAIT** | `.env.example`, table de routes et points d'entrée PHP ; syntaxe PHP vérifiée.                                                                                                         |
| 6/6    | **FAIT** | `/health` sans session ; recette sur `8189` : santé 200, racine 404, route inconnue 404, méthode POST 405. Port `8099` réservé par Windows (`8089–8188`) ; aucun serveur laissé actif. |

### Découpage de l'étape 3 (10 actions)

| Action | État     | Livrable                                                                                                                                                                                                                                                                             |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1/10   | **FAIT** | `Auth/Passwords.php` : `hash()`, `verify()`, `needsRehash()` ; Argon2id si disponible, sinon bcrypt cost 12 ; syntaxe PHP vérifiée.                                                                                                                                                  |
| 2/10   | **FAIT** | `Auth/Sessions.php::create()` : token aléatoire de 32 octets, hash SHA-256, CSRF, expiration configurable (30 jours par défaut), cookie HttpOnly/SameSite=Lax/Secure sur HTTPS ; syntaxe PHP vérifiée.                                                                               |
| 3/10   | **FAIT** | `Sessions::current()` : lecture du cookie, recherche par hash, refus si expiré/révoqué, renouvellement glissant jusqu'à 90 jours, mise à jour de `last_seen_at` ; syntaxe PHP vérifiée.                                                                                              |
| 4/10   | **FAIT** | `RateLimiter::login()` : cinq échecs sur 15 minutes par e-mail ou IP, stockage et remise à zéro après connexion valide.                                                                                                                                                              |
| 5/10   | **FAIT** | Routes login/logout/me, cookie de session, DTO membre, compteur de notifications non lues et réponses 401/403.                                                                                                                                                                       |
| 6/10   | **FAIT** | Vérification d'invitation insensible à la casse, expiration, révocation et usages restants.                                                                                                                                                                                          |
| 7/10   | **FAIT** | Inscription transactionnelle, consommation d'invitation, username unique et session immédiate.                                                                                                                                                                                       |
| 8/10   | **FAIT** | Changement/réinitialisation du mot de passe, jeton à usage unique haché en base, demande anti-énumération et jeton journalisé en v1.                                                                                                                                                 |
| 9/10   | **FAIT** | `Csrf`, `Guard` et protections logout/changement de mot de passe ; recette HTTP validée.                                                                                                                                                                                             |
| 10/10  | **FAIT** | Liste statique SecLists des 1 000 mots de passe courants intégrée ; comparaison insensible à la casse appliquée à l'inscription, au changement et à la réinitialisation. Attribution et licence conservées dans `backend/resources/`. Syntaxe PHP et intégrité du fichier vérifiées. |

**Conformité §7.1** : longueurs 10–128 caractères et refus des mots de passe figurant dans la liste statique, lors de l'inscription, du changement et de la réinitialisation.

### Découpage de l'étape 4 (6 actions)

| Action | État     | Livrable                                                                                                                              |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1/6    | **FAIT** | `Storage::store()` : contrôle d'upload, MIME, taille, nom SHA-256, rangement daté et insertion `media_assets`.                        |
| 2/6    | **FAIT** | `ImageProcessor` : ré-encodage GD sans métadonnées, limite 2 560 px ; traitement JPEG vérifié en CLI.                                 |
| 3/6    | **FAIT** | Routes média avec session/CSRF, réponse 201, lecture privée, MIME exact, ETag et streaming par blocs de 64 Ko ; recette HTTP validée. |
| 4/6    | **FAIT** | `bin/import-mock.php` et helper TypeScript : génération de `backend/storage/seed/mock.json`, comptages et chemins d'images vérifiés.  |
| 5/6    | **FAIT** | Neuf fichiers importés en privé, `owner_id` Ellene ; couvertures des membres et images de contenu liées par `media_id`.               |
| 6/6    | **FAIT** | `bin/seed-demo.php` idempotent ; contenus insérés et vérifiés en base, puis seconde exécution sans doublons.                          |

### Découpage de l'étape 5 (4 actions)

| Action | État     | Livrable                                                                                     |
| ------ | -------- | -------------------------------------------------------------------------------------------- |
| 1/4    | **FAIT** | `GET /members` : recherche, filtres, pagination, badges et compteur de posts.                |
| 2/4    | **FAIT** | `GET /members/{id}` par `public_id` ou `username`, 404 si absent.                            |
| 3/4    | **FAIT** | `PATCH /members/me` : champs autorisés, username unique, bio et média de couverture validés. |
| 4/4    | **FAIT** | Mapper les membres vers le contrat front ; compatibilité de l'URL de couverture.             |

### Découpage de l'étape 6 (6 actions)

| Action | État     | Livrable                                                                                                               |
| ------ | -------- | ---------------------------------------------------------------------------------------------------------------------- |
| 1/6    | **FAIT** | `GET /posts`, `GET /posts/{id}` et `GET /posts/{id}/comments` : filtres, pagination, DTO et commentaires plafonnés.    |
| 2/6    | **FAIT** | `POST /posts` : validation, média appartenant à l'auteur, ULID et insertion publiée.                                   |
| 3/6    | **FAIT** | Réactions `POST                                                                                                        | DELETE /posts/{id}/reactions` idempotentes avec compteurs transactionnels. |
| 4/6    | **FAIT** | `POST /posts/{id}/comments` : validation, insertion et compteur transactionnels.                                       |
| 5/6    | **FAIT** | Suppression logique des posts/commentaires par auteur ou rôle de modération, droits contrôlés et compteurs recalculés. |
| 6/6    | **FAIT** | Limites atomiques de 20 posts/h et 60 commentaires/h, avec réponse `429` et `Retry-After`.                             |

### Découpage de l'étape 7 (4 actions)

| Action | État     | Livrable                                                                                                                     |
| ------ | -------- | ---------------------------------------------------------------------------------------------------------------------------- |
| 1/4    | **FAIT** | `Notifications::pushMany()` : insertion en lot, exclusion de l'auteur de l'action et texte formaté côté serveur.             |
| 2/4    | **FAIT** | Déclencheurs commentaire/réaction branchés ; méthodes annonce, contenu Premium et événement prêtes pour leurs endpoints.     |
| 3/4    | **FAIT** | Liste/filtre/pagination, marquage individuel et global, compteur `/auth/me`.                                                 |
| 4/4    | **FAIT** | Purge des notifications lues après 12 mois validée en recette ; commande de production `bin/cron.php` à livrer à l'étape 13. |

### Découpage de l'étape 8 (6 actions)

| Action | État     | Livrable                                                                                                                                                           |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1/6    | **FAIT** | `GET /events` : filtres `from`/`to`/`kind`, tri chronologique, pagination, RSVP du membre et compteur.                                                             |
| 2/6    | **FAIT** | `PUT /events/{id}/rsvp` : RSVP idempotent, garde Premium, compteur `going` transactionnel.                                                                         |
| 3/6    | **FAIT** | Création/modification/annulation d'événements pour admin/Ellene, journal `audit_log` et notification à la création.                                                |
| 4/6    | **FAIT** | `GET /polls` et vote transactionnel ; option étrangère refusée, vote unique, clôture temporelle/manuelle.                                                          |
| 5/6    | **FAIT** | CRUD sondages pour admin/Ellene, 2–8 options, clôture manuelle, audit ; options immuables après le premier vote. La suppression auditée cascade sur options/votes. |
| 6/6    | **FAIT** | Lecture publiée et CRUD Ellene des annonces ; publication notifiée une seule fois, archivage logique et audit.                                                     |

### Découpage de l'étape 9 (5 actions)

| Action | État     | Livrable                                                                                                                          |
| ------ | -------- | --------------------------------------------------------------------------------------------------------------------------------- |
| 1/5    | **FAIT** | `GET /newsletters` : éditions publiées et nombre d'inscriptions actives.                                                          |
| 2/5    | **FAIT** | `GET /newsletters/{id}` et `POST                                                                                                  | PATCH /newsletters` par Ellene : DTO à blocs typés/ordonnés, validation et remplacement transactionnel. |
| 3/5    | **FAIT** | `PUT                                                                                                                              | DELETE /newsletters/subscription` : inscription/désinscription persistante, sans suppression de ligne.  |
| 4/5    | **FAIT** | Galerie : collections, lecture filtrée/paginée, dépôt membre avec média lui appartenant et suppression logique auteur/admin.      |
| 5/5    | **FAIT** | `GET /premium-items` réservé aux rôles Premium ; URLs d'asset émises uniquement aux ayants droit et route média directe protégée. |

### Découpage de l'étape 10 (7 actions)

| Action | État     | Livrable                                                                                                                                                         |
| ------ | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1/7    | **FAIT** | Catalogue actif `GET /products` et `GET /products/{id}`, filtres catégorie/featured et DTO produit.                                                              |
| 2/7    | **FAIT** | Panier membre : lecture, upsert, mise à jour, suppression d'une ligne et vidage ; prix/total relus côté serveur.                                                 |
| 3/7    | **FAIT** | Checkout transactionnel, stock, instantanés de commande, paiement manuel réussi, achats, vidage et rejouabilité `Idempotency-Key`.                               |
| 4/7    | **FAIT** | Liste paginée des commandes et détail limité au propriétaire ou à l'admin.                                                                                       |
| 5/7    | **FAIT** | Liste des plans, création d'abonnement unique, annulation en fin de période et lecture de l'abonnement courant.                                                  |
| 6/7    | **FAIT** | `Billing::syncRole()` conserve l'accès jusqu'à l'échéance, applique le rôle Premium, puis le recalcule à l'expiration ; achat créé à chaque facturation simulée. |
| 7/7    | **FAIT** | Historique paginé des achats, du plus récent au plus ancien.                                                                                                     |

### Prompt de reprise (copier dans une nouvelle session)

```text
Reprends le projet MASRI HEAT uniquement dans le dossier du projet. Lis AGENTS.md et le bloc
« Suivi du PA et reprise de session » au début de _docs/PA-backend.md ; ce bloc et le PA sont la
source de vérité pour l'avancement. Nous décidons ensemble dans le chat : une seule action à la
fois. Avant chaque action, indique « Étape n, action n sur le total », l'action précise et son
effet ; le total doit correspondre au découpage de l'étape dans le PA. Attends mon go explicite. Un
go ne vaut que pour l'action annoncée. Avant chaque nouvelle étape, consigne son total d'actions.
Après chaque action terminée, vérifie
son résultat et mets à jour le statut et le journal du PA avant de proposer la suivante. Ne lance
pas l'étape suivante et ne touche pas à la production sans mon go. Travaille uniquement dans le
dossier du projet ; ne touche jamais aux bases existantes. Ne tue ni ne relance le serveur Vite
5188 : respecte la procédure d'AGENTS.md. La preview locale est consultable en lecture seule.
Le site entier doit être fonctionnel et la recette terminée avant toute mise en production.
Reprends à la « Prochaine action » indiquée dans le PA et vérifie d'abord si l'état réel a changé.
À la demande de l'utilisateur, les étapes BO 14 à 20 (22 actions) ont été ajoutées après le plan
initial : membres et matrice des droits, invitations, audit/statistiques, modération globale des
posts/commentaires, événements/sondages, catalogue/commandes boutique et tarifs Premium. L'étape 22,
annuaire Members (onglets filtres live, tri, ordre des comptes clés, filtres rôle/pays/badge et favoris
en base), a ensuite été ajoutée à la demande de l'utilisateur et est terminée (4/4). Filtres/tri,
modales, persistance après rechargement et retrait du favori de recette ont été vérifiés. L'utilisateur
teste maintenant le site local et transmettra les prochains défauts/améliorations ; traiter ces retours
avant toute production. Les actions OVH 6 à 10 de l'étape 13 restent en attente d'un GO distinct.
L'étape locale 21, action 1/1, a été ajoutée après
l'incident MySQL/API du 30/11/2026 : démarrer MySQL dans XAMPP, puis `npm run api:dev:bg` vérifie PDO
et l'API et ne démarre celle-ci que si elle manque. Recette terminée sur le poste le 01/12/2026. Elle ne prévient pas
une nouvelle corruption MariaDB ; effectuer un arrêt propre de MySQL et conserver des sauvegardes.
Ne pas reprendre l'étape 13 / OVH sans un GO distinct de l'utilisateur. L'étape locale 21 est terminée.
commencer une autre étape et ne pas reprendre OVH sans le go explicite de l'utilisateur.
```

### Journal de progression

| Date       | Étape | Action / résultat                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | État après l'action                                                                  |
| ---------- | ----- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 29/11/2026 | 0     | PA relu ; nom de base `ellene_masri_heat` et comptes de démonstration alignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | Étape 0 **FAIT** ; étape 1 **À FAIRE**.                                              |
| 29/11/2026 | 1     | Action 1/4 : base `ellene_masri_heat` créée avec `utf8mb4_unicode_ci` ; confirmée dans le groupe Ellene de phpMyAdmin.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Étape 1 **EN COURS** ; import du schéma attendu.                                     |
| 29/11/2026 | 1     | Action 2/4 : `001-schema.sql` importé ; vérifiés : 37 tables, 1 vue, 20 contraintes `CHECK`, migration `001`, 0 membre.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Étape 1 **EN COURS** ; import des seeds attendu.                                     |
| 29/11/2026 | 1     | Action 3/4 : `002-seed-core.sql` importé ; vérifiés : migrations `001`/`002`, 20 membres, 18 badges, 10 inscriptions Papyrus et les quatre e-mails/rôles de référence.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Étape 1 **EN COURS** ; copie des neuf visuels attendue.                              |
| 29/11/2026 | 1     | Action 4/4 : neuf JPG copiés de `src/assets/` vers `public/demo/` ; les critères §9.3 sont remplis.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Étape 1 **FAIT** ; étape 2 **À FAIRE**.                                              |
| 29/11/2026 | 2     | Action 1/6 : `bootstrap.php`, `Support/Env.php` et `Http/ErrorHandler.php` créés ; `.env` ignoré par Git ; syntaxe PHP vérifiée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Étape 2 **EN COURS** ; connexion PDO attendue.                                       |
| 29/11/2026 | 2     | Action 2/6 : `Db/Connection.php` ajouté ; DSN validé, PDO en exceptions/préparations natives, fuseau UTC ; syntaxe PHP vérifiée sans ouvrir de connexion.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Étape 2 **EN COURS** ; primitives Request/Response attendues.                        |
| 29/11/2026 | 2     | Action 3/6 : `Http/Request.php` et `Http/Response.php` créés ; normalisation requête, JSON, identifiant de suivi et en-têtes de sécurité ; syntaxe PHP vérifiée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Étape 2 **EN COURS** ; routeur attendu.                                              |
| 29/11/2026 | 2     | Action 4/6 : `Http/Router.php` ajouté ; correspondance de routes et paramètres, gardes/handlers, erreurs JSON 404/405 ; syntaxe PHP vérifiée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Étape 2 **EN COURS** ; `.env.example`, table des routes et points d'entrée attendus. |
| 29/11/2026 | 2     | Action 5/6 : `.env.example`, `routes/api.php`, `public/index.php` et `public/router.php` créés ; syntaxe PHP vérifiée sur les trois fichiers exécutables.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | Étape 2 **EN COURS** ; endpoint `/health` et recette locale attendus.                |
| 29/11/2026 | 2     | Action 6/6 : `GET /health` ajouté sans session ; recette Cline validée sur `8189` : health 200, `/` 404, route inconnue 404, POST health 405. Le port `8099` est réservé par Windows (`8089–8188`) ; le processus de recette a été arrêté.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Étape 2 **FAIT** ; étape 3 **À FAIRE** (10 actions planifiées).                      |
| 29/11/2026 | 3     | Action 1/10 : `Auth/Passwords.php` créé avec `hash()`, `verify()` et `needsRehash()` ; Argon2id si disponible, sinon bcrypt cost 12 ; syntaxe PHP vérifiée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Étape 3 **EN COURS** ; création de session attendue.                                 |
| 29/11/2026 | 3     | Action 2/10 : `Auth/Sessions.php::create()` ajouté ; jetons de session/CSRF, hash SHA-256 stocké dans `member_sessions`, IP et user-agent, expiration UTC et cookie sécurisé selon `APP_URL` ; syntaxe PHP vérifiée, aucune connexion à la base ouverte.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Étape 3 **EN COURS** ; lecture de session attendue.                                  |
| 29/11/2026 | 3     | Action 3/10 : `Sessions::current()` ajouté ; cookie validé, recherche par hash, sessions expirées/révoquées ignorées, `last_seen_at` actualisé et expiration/cookie renouvelés jusqu'à 90 jours ; syntaxe PHP vérifiée, aucune connexion à la base ouverte.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Étape 3 **EN COURS** ; limitation de débit login attendue.                           |
| 29/11/2026 | 3     | Actions 4–5/10 : rate limit par e-mail/IP, endpoints login/logout/me, cookies et DTO membre implémentés ; syntaxe PHP vérifiée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Invitations et inscription implémentées ; recette globale attendue.                  |
| 29/11/2026 | 3     | Actions 6–7/10 : invitation contrôlée et inscription transactionnelle avec unicité du username, consommation du code et session ; syntaxe PHP vérifiée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Gestion du mot de passe et CSRF implémentés ; recette HTTP attendue.                 |
| 29/11/2026 | 3     | Action 8/10 : changement, demande et réinitialisation du mot de passe implémentés ; jeton de réinitialisation haché en base et journalisé en v1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Action 9/10 : CSRF et recette auth à valider.                                        |
| 29/11/2026 | 3     | Action 9/10 : classe `Csrf`, guards et contrôle CSRF sur logout/changement de mot de passe ; syntaxe PHP de tous les fichiers vérifiée. Recette Cline : `/auth/me` sans cookie 401 ; login admin 200 avec CSRF 64 ; `/auth/me` 200 ; invitation valide 200 ; logout sans CSRF 403 puis avec CSRF 204 ; cinq échecs 401 puis sixième 429. Les cinq lignes d'essai ont été supprimées ; la ligne de connexion réussie Tyson a été conservée et la session de recette révoquée. Le processus API a été arrêté, `8189` est fermé, Vite `5188` est intact.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Action 10/10 : liste de mots de passe à intégrer.                                    |
| 29/11/2026 | 3     | Action 10/10 : liste SecLists de 1 000 mots de passe intégrée avec attribution/licence ; inscription, changement et réinitialisation la refusent sans tenir compte de la casse ; syntaxe PHP et intégrité du fichier vérifiées.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Étape 3 **FAIT** ; étape 4 prévue en 6 actions.                                      |
| 29/11/2026 | 4     | Action 1/6 : `Media/Storage.php::store()` valide l'upload, contrôle le MIME et la taille, traite le fichier, nomme par SHA-256, range sous `storage/media/YYYY/MM/` et insère `media_assets`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Étape 4 **EN COURS** ; traitement d'image attendu.                                   |
| 29/11/2026 | 4     | Action 2/6 : `Media/ImageProcessor.php` ré-encode via GD, retire les métadonnées et limite le côté maximal à 2 560 px ; traitement d'une image JPEG vérifié en CLI.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Étape 4 **EN COURS** ; endpoint média attendu.                                       |
| 29/11/2026 | 4     | Action 3/6 : routes upload/lecture ajoutées ; upload protégé CSRF, média privé protégé par session, MIME exact, ETag et lecture par blocs de 64 Ko. Recette HTTP : upload 201, GET anonyme 401, GET authentifié 200, revalidation ETag 304, logout 204. Upload, sessions et tentative de login temporaires nettoyés ; API arrêtée et port 8189 fermé.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | Étape 4 **EN COURS** ; export des mocks attendu.                                     |
| 29/11/2026 | 4     | Action 4/6 : `bin/import-mock.php` utilise le helper TypeScript `bin/export-mock.mjs` pour produire `storage/seed/mock.json` ; vérifiés : 20 membres, 6 posts, 5 événements, 4 sondages, 8 œuvres, 6 Premium, 8 produits, 4 Papyrus, 9 notifications et 40 blocs. Aucun chemin d'image manquant.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Étape 4 **EN COURS** ; import privé des médias attendu.                              |
| 29/11/2026 | 4     | Action 5/6 : neuf médias copiés dans `backend/storage/media/demo/`, insérés dans `media_assets` avec Ellene comme propriétaire ; références ajoutées aux contenus et couvertures des membres. Vérification DB : 9 médias, toutes les images référencées et aucun bloc Papyrus image sans média.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | Étape 4 **EN COURS** ; seeder idempotent attendu.                                    |
| 29/11/2026 | 4     | Action 6/6 : `bin/seed-demo.php --fresh` a inséré les données ; seconde exécution sans `--fresh` validée sans doublons : 6 posts, 6 commentaires, 4 annonces, 5 événements, 4 sondages, 12 options, 8 œuvres, 6 contenus Premium, 8 produits, 4 newsletters, 40 blocs et 9 notifications. Syntaxe PHP et intégrité Git vérifiées ; serveur Vite 5188 non touché.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Étape 4 **FAIT** ; étape 5 **À FAIRE** (4 actions planifiées).                       |
| 29/11/2026 | 5     | Actions 1–4/4 : annuaire authentifié avec recherche `q`, pagination, badges triés et compteurs ; détail par `public_id`/username ; mise à jour de profil avec champs allowlistés, validation, unicité et CSRF ; DTO conforme sans champs privés et URL de couverture média/démo. Recette HTTP : anonyme 401, login 200, recherche Pamela 1 résultat (`early`, `live_regular`), détails par les deux identifiants 200, pagination (5/5 et cas `per_page=1`), absent 404, page invalide 422, bio persistée puis restaurée, username existant 409, champ inconnu 422, absence CSRF 403 sans changement, logout 204. Lecture DB et syntaxe PHP validées ; bio Tyson restaurée, sessions de test révoquées et lignes de login de recette nettoyées. Serveur API temporaire arrêté ; Vite 5188 non relancé ni arrêté.                                                                                                                                                                                                                                                                                                                                                                                                                               | Étape 5 **FAIT** ; étape 6 **À FAIRE** (6 actions planifiées).                       |
| 29/11/2026 | 6     | Actions 1–6/6 : endpoints de flux/détail/commentaires, création de posts/commentaires, réactions idempotentes, suppressions logiques et limites transactionnelles livrés. Recette HTTP : anonyme 401 ; filtres/pagination et commentaires seedés conformes ; création 201 avec ULID ; média d'un autre propriétaire et catégorie invalide 422 ; absence CSRF 403 ; réactions `1,1,0,0` après répétitions POST/DELETE ; non-auteur 403, auteur/admin 204, post supprimé 404 ; commentaires paginés et compteur vérifiés ; 20e post accepté puis 21e 429, 60e commentaire compté puis tentative suivante 429, avec `Retry-After`. 20 posts temporaires supprimés (commentaires/réactions en cascade), deux tentatives de connexion de recette supprimées, sessions révoquées. Requêtes SQL de lecture, lint PHP et intégrité Git vérifiés ; serveur API arrêté, ports de recette fermés, Vite 5188 PID 24500 répond 200 et reste intact.                                                                                                                                                                                                                                                                                                        | Étape 6 **FAIT** ; étape 7 **À FAIRE** (4 actions planifiées).                       |
| 29/11/2026 | 7     | Actions 1–4/4 : fan-out en lot avec destinataire actif et exclusion de l'acteur ; notifications de commentaire/réaction intégrées aux transactions, méthodes d'annonce/Premium/événement prêtes ; liste filtrable, lecture individuelle/globale et compteur `/auth/me` ; purge des notifications lues de plus de 12 mois validée en recette. Recette HTTP : anonyme 401 ; commentaire et réaction génèrent chacun une notification à Debbie, répétition de réaction sans doublon, aucun envoi à Tyson ; lecture par un autre membre 404 ; CSRF absent 403 ; lecture idempotente et `read-all`/`/auth/me` à 0 ; filtre invalide 422. Fan-out contrôlé : annonces 19, événements 19 membres actifs, Premium 14 membres Premium, aucun envoi à l'acteur ou à un autre rôle. Purge : notification lue de test de plus de 12 mois supprimée (1) par la requête de recette, la commande de production `bin/cron.php` restant à livrer à l'étape 13. Données de recette supprimées ; base revenue à 9 notifications seedées, 0 notification lue périmée, 0 post temporaire et 0 tentative login récente de test. PHP lint et `git diff --check` valides ; serveur temporaire arrêté, `8189` fermé, Vite `5188` PID 24500 répond 200 et reste intact. | Étape 7 **FAIT** ; étape 8 **À FAIRE** (6 actions planifiées).                       |
| 29/11/2026 | 8     | Actions 1–6/6 : catalogue/RSVP événements, CRUD événements audité, sondages/votes uniques et clôturables, annonces Ellene avec fan-out unique. Recette HTTP vérifiée (403/409/410, RSVP stable, options `a/b`, PATCH partiels) ; données, notifications, audits, sessions et tentatives temporaires nettoyés ; compteur seedé `demo-e3` restauré.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Étape 8 **FAIT** ; étape 9 **À FAIRE** (5 actions planifiées).                       |
| 29/11/2026 | 9     | Actions 1–5/5 : Papyrus (liste/détail/blocs/édition), abonnement durable, galerie/collections et soft delete, catalogue Premium avec contrôle de l'accès direct aux assets. Recette HTTP validée : 4 newsletters, 10 abonnés, 8 œuvres, 3 collections, bloc image invalide 422, non-auteur 403, membre sur média Premium 403 et ayante droit 200. Toutes données et traces temporaires nettoyées ; `asset_id` seedé restauré à NULL ; API temporaire arrêtée, Vite intact.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Étape 9 **FAIT** ; étape 10 **À FAIRE** (7 actions planifiées).                      |
| 29/11/2026 | 10    | Actions 1–7/7 : catalogue, panier, checkout idempotent, commandes, abonnements, recalcul du rôle Premium et historique ; recette §9.12 validée (commande payée rejouable, rôle premium, annulation programmée), paramètres PDO répétés corrigés, données de test nettoyées.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | Étape 10 **FAIT** ; étape 11 **À FAIRE** (5 actions planifiées).                     |
| 29/11/2026 | 11    | Actions 1–5/5 : `Admin`, `Stats`, `AdminController` et `StatsController` livrés avec cache privé de 30 s et en-têtes maîtrisés ; lint PHP validé.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Étape 11 **EN COURS** ; recette HTTP à faire.                                        |
| 30/11/2026 | 11    | Recette HTTP §9.13 terminée : membres, rôles/badges, modération, invitations, statistiques, `/home`, permissions et audit validés ; données de recette restaurées/nettoyées.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Étape 11 **FAIT** ; étape 12 en cours.                                               |
| 30/11/2026 | 12    | Actions 1–7/7 livrées ; lint, build, tests, TypeScript, PHP lint et `git diff --check` validés. Recette navigateur locale terminée : login, murs/interactions, profil, RSVP, vote, Papyrus et ses blocs, galerie, Sanctuary, boutique/checkout simulé/historique, annuaire, espace Ellene, notifications, administration et inscription vérifiés. La persistance du post/commentaires/réaction, du vote, de l'achat, de Papyrus et du RSVP a été relue depuis une seconde session. Invitation invalide refusée ; invitation valide acceptée ; nouveau compte membre QA créé, refusé sur `/admin`, contenu Premium verrouillé. Correction Papyrus livrée. Toutes les fixtures demandées sont conservées dans la base pour la recette du BO.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Étape 12 **FAIT** ; étape 13 **EN COURS** (8 actions).                               |

---

## 1. Objet, périmètre, définitions

### 1.1 Objet

Remplacer l'état de démonstration persisté en `localStorage` par un backend persistant :

- une **base MySQL/MariaDB** qui porte l'intégralité du domaine (membres, mur, événements,
  sondages, annonces, Papyrus, galerie, sanctuaire, boutique, abonnements, notifications) ;
- une **API REST PHP 8.2+** sans framework, en PDO, déployable telle quelle sur l'hébergement
  mutualisé OVH (PHP + MySQL), sans Node ni Composer côté serveur ;
- un **chemin de bascule progressive** du front TanStack Start, module par module, sans big bang.

### 1.2 Ce que ce lot livre

1. `_docs/sql/001-schema.sql` — schéma complet, contraintes, index, vue publique.
2. `_docs/sql/002-seed-core.sql` — référentiels + 20 comptes de démonstration + badges +
   invitations + formules + inscriptions Papyrus + un abonnement et deux achats témoins.
3. Ce PA : décisions, dictionnaire de données, contrat d'API, sécurité, étapes 0 → 13,
   procédures XAMPP/OVH, recette et risques.

### 1.3 Hors périmètre v1 (assumé et planifié ailleurs)

- Paiement réel (Stripe/PayPal) : le schéma (`orders`, `payments`, `subscriptions`) est prêt,
  mais v1 encaisse de façon simulée, comme aujourd'hui.
- Envoi d'e-mails transactionnels (bienvenue, réinitialisation, Papyrus) : interfaces prévues,
  transport à brancher (SMTP OVH ou API tierce).
- Temps réel (WebSocket/SSE) : notifications calculées à l'écriture, pas de push live.
- Applications mobiles, recherche full-text avancée, CDN vidéo, transcodage.
- Traduction du contenu éditorial : une seule langue par contenu en v1 (voir ADR-06).

### 1.4 Définitions

| Terme             | Sens retenu                                                                                  |
| ----------------- | -------------------------------------------------------------------------------------------- |
| **PA**            | Plan d'Architecture : ce document.                                                           |
| **MVP / v1**      | Périmètre ci-dessus, suffisant pour remplacer la démo.                                       |
| **public_id**     | Identifiant opaque exposé par l'API (`"p1"`, `"papyrus-14"`, ULID pour les nouveaux objets). |
| **Rôle effectif** | `member`, `premium`, `admin` ou `ellene`, tel que lu par `AppShell` et les gardes d'écran.   |
| **Média privé**   | Fichier stocké hors racine web, servi uniquement par l'API à un membre authentifié.          |
| **DTO**           | Objet JSON rendu par l'API, aligné sur les types TypeScript de `src/data/types.ts`.          |
| **UTC**           | Toutes les dates sont stockées et échangées en UTC (ISO 8601, suffixe `Z`).                  |

---

## 2. Audit de l'existant

### 2.1 Constats sur le front (état au commit `ddb4d7b`)

| Sujet         | Constat                                                                                                                                                       | Conséquence pour le backend                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------ |
| Stack         | React 19, TanStack Start/Router (SSR), Vite 8, Tailwind 4, shadcn/ui, Vitest                                                                                  | Le front peut appeler `/api/v1` en same-origin, sans dépendance lourde supplémentaire.           |
| État          | `src/lib/store.tsx` : contexte React + `localStorage` (`masri-heat-demo-v2`)                                                                                  | Devient un contexte **de session** (utilisateur, CSRF, langue) ; les données passent par l'API.  |
| Données       | `src/data/mock.ts` : 20 membres, 6 posts, 4 annonces, 5 événements, 4 sondages, 9 notifications, 8 œuvres, 6 contenus Premium, 8 produits, 4 éditions Papyrus | Sert de jeu de recette ; import progressif en base (étapes 4 puis 9).                            |
| Types         | `src/data/types.ts` définit le contrat implicite du front                                                                                                     | Les DTO JSON reprennent **exactement** ces noms de champs (camelCase).                           |
| Auth          | `accountId` en localStorage, boutons « comptes de démo », gating par `AppShell`                                                                               | Remplacé par `POST /auth/login`, cookie de session, `GET /auth/me`, `role` calculé côté serveur. |
| Configuration | `APP_CONFIG.dataSource = "mock"`, `apiBaseUrl = "/api/v1"`, prix Premium en dur                                                                               | `dataSource` devient un commutateur d'environnement ; les prix viennent de `subscription_plans`. |
| i18n          | `t()` + `src/i18n/en.ts` / `fr.ts` (clés miroir)                                                                                                              | Les erreurs API sont des **codes** traduits côté front ; aucune traduction stockée en base.      |
| Inscription   | `/join` vérifie un code puis crée un membre **sans mot de passe**                                                                                             | Le formulaire devra ajouter `password` + confirmation (étape 12).                                |
| Achats        | Panier et historique en local, `toast` « simulé »                                                                                                             | Panier et historique deviennent serveur (`carts`, `orders`, `purchases`).                        |
| Tests         | `src/test/app-routing.test.tsx` (routing uniquement)                                                                                                          | Ajouter des tests de contrat API et une recette d'écran (section 11).                            |

### 2.2 Écrans et données échangées

| Écran / route                      | Lit                                                                      | Écrit                                                               | Ressources cibles                                                 |
| ---------------------------------- | ------------------------------------------------------------------------ | ------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `/login`, `/join`                  | —                                                                        | session, membre                                                     | `auth`, `invitations`, `members`                                  |
| `/` (Temple)                       | posts (3), annonces (2), événements (3), galerie (4), Premium (3), stats | —                                                                   | `posts`, `announcements`, `events`, `gallery`, `premium`, `stats` |
| `/wall`                            | posts filtrés par catégorie                                              | post, réaction, commentaire                                         | `posts`, `post_reactions`, `comments`, `media`                    |
| `/members`, `/members/$id`         | annuaire, profil, posts de l'auteur                                      | profil (soi)                                                        | `members`, `posts`                                                |
| `/events`                          | liste + calendrier                                                       | RSVP                                                                | `events`, `event_rsvps`                                           |
| `/oracle`                          | sondages actifs/clos                                                     | vote                                                                | `polls`, `poll_options`, `poll_votes`                             |
| `/notifications`                   | liste, non-lus                                                           | lecture (un / tout)                                                 | `notifications`                                                   |
| `/ellene`                          | annonces, photos/vidéos                                                  | —                                                                   | `announcements`, `media`                                          |
| `/newsletters`, `/newsletters/$id` | éditions + blocs, statut d'inscription, nb d'inscrits                    | abonnement / désabonnement                                          | `newsletters`, `newsletter_blocks`, `newsletter_subscriptions`    |
| `/gallery`                         | œuvres, collections                                                      | —                                                                   | `gallery_items`, `collections`, `media`                           |
| `/sanctuary`                       | contenus Premium (garde `isPremium`)                                     | —                                                                   | `premium_items`                                                   |
| `/shop`                            | produits, panier                                                         | panier, commande                                                    | `products`, `carts`, `orders`                                     |
| `/membership`                      | formule, rôle courant, historique                                        | abonnement                                                          | `subscription_plans`, `subscriptions`, `purchases`                |
| `/admin`                           | membres, file de modération, événements, sondages, annonces              | statut membre, suppression post, création événement/sondage/annonce | `admin`, `audit_log`                                              |

### 2.3 Environnement constaté sur le poste

| Élément          | Constat                                                                                                                                          | Usage prévu                                                                             |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------- |
| PHP              | `C:\xampp\php\php.exe` — **8.2.12** CLI ; `pdo_mysql`, `mysqli`, `gd`, `fileinfo`, `intl`, `sodium`, `openssl`, `mbstring` ; argon2id disponible | Cible locale et plancher de compatibilité (prod OVH ≥ 8.2).                             |
| MySQL            | MariaDB **10.4.32** (`C:\xampp\mysql\bin\mysql.exe`), écoute sur `3306`                                                                          | Local ; prod MySQL 8 OVH. D'où `utf8mb4_unicode_ci` et aucune fonction 8.0-only.        |
| Apache           | XAMPP écoute sur le port `80`                                                                                                                    | Non utilisé par l'API en dev (serveur PHP dédié, port 8189).                            |
| Composer         | **absent** du poste                                                                                                                              | Backend sans dépendance Composer, autoloader interne.                                   |
| Vite             | Port réservé `5188`, `strictPort`, déjà occupé par le serveur de l'utilisateur                                                                   | Interdiction de le tuer ou d'en lancer un second.                                       |
| Bases existantes | `ellene_store` (PrestaShop), `ellene_wp`, `wp_ellene_local`, `chennebrun_db`, `shawenda_wp`                                                      | Aucun rapport avec ce projet : **ne pas y toucher**. Base dédiée : `ellene_masri_heat`. |

---

## 3. Décisions d'architecture (ADR)

Chaque décision est datée, justifiée et opposable : on ne la remet en cause qu'en ajoutant un
nouvel ADR dans ce document (annexe C).

### ADR-01 — API REST PHP 8.2 sans framework, sans Composer

- **Décision** : `backend/` en PHP 8.2+, `declare(strict_types=1)`, PDO, routeur maison, autoloader
  `spl_autoload_register` mappant `App\` → `backend/src/`.
- **Pourquoi** : Composer n'est pas installé ; OVH mutualisé n'autorise ni Node ni démons ;
  l'empreinte d'un framework (Symfony/Laravel) est disproportionnée pour la cinquantaine d'endpoints
  et rend le déploiement FTP plus lourd. Zéro dépendance = surface d'attaque et maintenance minimales.
- **Conséquences** : conventions strictes (PSR-12, `php -l`, tests maison), pas d'ORM (SQL écrit à
  la main dans des repositories), pas de migrations automatiques (scripts SQL numérotés).

### ADR-02 — MySQL 8 / MariaDB 10.4, InnoDB, `utf8mb4_unicode_ci`, UTC

- **Décision** : base `ellene_masri_heat`, toutes les tables InnoDB, collation `utf8mb4_unicode_ci`,
  `SET time_zone = '+00:00'` dans le schéma **et** à chaque connexion PDO.
- **Pourquoi** : `utf8mb4_0900_ai_ci` (MySQL 8) n'existe pas sur MariaDB 10.4 (poste local) ;
  `utf8mb4_unicode_ci` est commun aux deux et couvre emojis, arabe, accents. L'UTC évite les
  décalages entre `fmtDate` (front, `timeZone: "UTC"`) et MySQL.
- **Conséquences** : pas de `JSON_TABLE` ni de CTE récursive requis ; index `VARCHAR(190)` max
  pour les colonnes uniques (limite 3072 octets InnoDB DYNAMIC).

### ADR-03 — Clé interne `BIGINT` + identifiant public stable

- **Décision** : chaque table métier a `id BIGINT UNSIGNED AUTO_INCREMENT` (interne, jamais
  exposé) et `public_id VARCHAR(32) UNIQUE` (exposé en JSON sous le nom `id`). Les seeds
  conservent les identifiants de démo (`p1`, `c1`, `papyrus-14`, `ellene`…). Les nouveaux objets
  reçoivent un **ULID** (Crockford base32, 26 caractères) généré par `App\Support\Ulid`.
- **Pourquoi** : préserve les URLs et les données déjà présentes dans les navigateurs, permet des
  jointures performantes, évite d'exposer l'auto-increment (énumération) et rend les imports de
  démo idempotents.
- **Conséquences** : `newsletters.slug` et `public_id` partagent la valeur (`papyrus-14`) ;
  `members.username` reste l'identifiant lisible pour l'URL `/members/$id`.

### ADR-04 — Authentification par cookie de session serveur + CSRF (pas de JWT)

- **Décision** : `POST /auth/login` crée un jeton aléatoire de 256 bits, stocke son SHA-256 dans
  `member_sessions`, pose un cookie `mh_session` (`HttpOnly`, `SameSite=Lax`, `Secure` en prod,
  `Path=/`). Chaque session porte un `csrf_token` exigé dans `X-CSRF-Token` sur toute mutation.
- **Pourquoi** : le front et l'API sont servis sur la même origine (ADR-11) ; le cookie HttpOnly
  évite de stocker un jeton en JavaScript, la révocation est immédiate (`revoked_at`), et le CSRF
  reste simple (double vérification jeton en base + en-tête). Pas de JWT = pas de révocation
  impossible ni de sur-ingénierie.
- **Conséquences** : les appels front doivent inclure `credentials: "same-origin"` ; un token CSRF
  est renvoyé par `/auth/me` ; le logout révoque la ligne de session.

### ADR-05 — Premium : `members.role` est un cache, `subscriptions` est la vérité

- **Décision** : `members.role` (`member|premium|admin|ellene`) est la valeur lue par le front.
  Elle est recalculée à chaque paiement/annulation/expiration par `Billing::syncRole()` :
  `admin`/`ellene` priment, sinon un abonnement `active` non expiré ⇒ `premium`, sinon `member`.
- **Pourquoi** : `AppShell`, `/sanctuary`, `/events` et `/membership` lisent un rôle unique
  (`isPremium = role ∈ {premium, admin, ellene}`) ; la table `subscriptions` reste la source
  auditable (période, fournisseur, annulation) et supporte un futur vrai paiement.
- **Conséquences** : ne jamais écrire `role='premium'` à la main hors outil d'administration ;
  une tâche planifiée quotidienne (`bin/cron.php expire-subscriptions`) fait expirer les accès.

### ADR-06 — Contenu éditorial monolingue en v1, interface bilingue

- **Décision** : chaque contenu éditorial porte une colonne `locale` (`members.locale`) ou hérite
  de la locale de l'auteur ; il n'existe **pas** de tables de traduction en v1. L'interface
  (EN/FR) reste entièrement dans `src/i18n/`.
- **Pourquoi** : tous les contenus de démonstration sont en anglais ; la complexité d'un modèle
  EAV/traductions doublerait le nombre de tables sans besoin exprimé. Le besoin réel (UI bilingue)
  est déjà couvert.
- **Conséquences** : si un contenu doit être publié en deux langues, ajouter
  `content_translations (subject_type, subject_id, locale, field, value)` en migration `00X` et
  exposer un paramètre `?locale=` ; aucune rupture de contrat côté front.

### ADR-07 — Médias privés servis par l'API

- **Décision** : les fichiers vivent dans `backend/storage/media/{YYYY}/{MM}/<hash>.<ext>`, hors
  racine web ; l'API les sert via `GET /api/v1/media/{public_id}` après contrôle de session.
  Les visuels de démonstration restent des assets front (`public/demo/*.jpg`).
- **Pourquoi** : la communauté est privée (cf. `AGENTS.md` et `common.demo`) ; une URL publique
  devinable exposerait photos de membres et vidéos Premium. Le contrôle d'accès doit être côté
  serveur, pas dans l'interface.
- **Conséquences** : `Cache-Control: private, max-age=86400` + `ETag` ; streaming PHP (lecture
  par blocs) en v1 ; si la charge augmente, basculer vers `X-Sendfile` (Apache) sans changer
  l'URL publique.

### ADR-08 — Notifications en fan-out à l'écriture (pas de moteur temps réel)

- **Décision** : lors d'un commentaire, d'une réaction, d'une annonce, d'un événement ou d'une
  publication Premium, un service insère une ligne `notifications` par destinataire concerné
  (auteur du post, abonnés à l'événement, tous les membres actifs pour une annonce officielle).
- **Pourquoi** : l'écran `/notifications` affiche un texte figé, un lien et un état lu/non-lu ;
  le fan-out à l'écriture rend la lecture triviale (`WHERE member_id = ?`) et évite toute
  jointure d'inférence côté requête. Volume attendu : dizaines de lignes par action.
- **Conséquences** : ne jamais notifier le membre à l'origine de l'action ; purge des
  notifications lues de plus de 12 mois (`bin/cron.php prune-notifications`) ; pas de badge live.

### ADR-09 — Bascule progressive du front via `dataSource` + TanStack Query

- **Décision** : `APP_CONFIG.dataSource` devient `"mock" | "api"` piloté par
  `VITE_DATA_SOURCE`. Nouveau module `src/lib/api/` (client, erreurs typées, DTO). Les écrans
  migrent un par un vers `useQuery`/`useMutation` (`@tanstack/react-query` déjà installé).
  `store.tsx` ne conserve que la session, la langue et les données de démo encore non migrées.
- **Pourquoi** : 15 écrans dépendent aujourd'hui du même contexte ; tout réécrire d'un coup
  rendrait la recette impossible. Le mode `mock` reste le filet de sécurité pendant la bascule.
- **Conséquences** : chaque écran migré est listé (section 8.3) ; `src/data/mock.ts` ne disparaît
  qu'après le dernier écran basculé ; aucun test ne doit dépendre du réseau.

### ADR-10 — Développement : proxy Vite `/api` → serveur PHP dédié (port 8189)

- **Décision** : l'API tourne via le serveur intégré PHP sur `127.0.0.1:8189`
  (`php -S … -t backend/public backend/public/router.php`). Vite proxifie `/api` vers cette
  adresse en développement ; le navigateur ne voit qu'un seul origin (`http://127.0.0.1:5188`).
- **Pourquoi** : pas de CORS, cookies `SameSite` fonctionnels, pas de configuration Apache
  supplémentaire, et surtout **aucune interaction avec le port 5188 ni avec Apache (80)**, ce qui
  respecte `AGENTS.md` (serveur de dev de l'utilisateur intouchable). Le port 8189 est hors des
  plages XAMPP et ne doit pas être réutilisé par un autre projet.
- **Conséquences** : ajouter `server.proxy` dans `vite.config.ts` (étape 12) ; `php -S` est
  mono-processus : suffisant pour la recette, jamais pour la production.

### ADR-11 — Hébergement : front statique + API same-origin sur OVH (scénario A)

- **Décision** : cible de production = build **statique** du front servi par Apache/OVH, avec
  l'API dans `www/api/` (`https://domaine.tld/api/v1/...`). Le scénario B (SSR TanStack sur un
  hôte Node + API OVH cross-origin) est documenté mais n'est pas la cible v1.
- **Pourquoi** : l'application est entièrement privée (aucun besoin SEO, `noindex` déjà posé sur
  les profils) ; OVH mutualisé n'exécute pas Node ; l'API same-origin simplifie cookies, CSRF et
  CSP, et supprime toute gestion CORS. Le build TanStack Start peut être prérendu/statique.
- **Conséquences** : le SSR dynamique n'est pas disponible sur OVH ; si un jour il faut du SSR,
  passer au scénario B (CORS allowlist, `SameSite=None; Secure`, ou Bearer) et réévaluer l'ADR.

### ADR-12 — Paiement simulé en v1, schéma prêt pour un prestataire

- **Décision** : `POST /checkout` et `POST /subscriptions` créent commande/abonnement et lignes
  `payments` avec `provider='manual'`, `status='succeeded'`. Aucune carte n'est demandée.
- **Pourquoi** : les écrans affichent déjà « simulated » ; l'objectif du lot est la persistance,
  pas l'encaissement. Le modèle (`orders`, `order_items`, `payments`, `subscriptions`,
  `provider_ref`) accueillera Stripe/PayPal sans migration destructive.
- **Conséquences** : l'interface de paiement est isolée dans `App\Domain\Billing` ; brancher un
  prestataire = nouvelle classe + webhook signé, pas de changement de contrat front.

### ADR-13 — Journal `purchases` dénormalisé pour l'historique Membership

- **Décision** : chaque commande payée ou échéance d'abonnement écrit une ligne `purchases`
  (`label`, `amount`, `occurred_on`) liée éventuellement à `order_id`/`subscription_id`.
- **Pourquoi** : `GET /purchases` doit rendre exactement le type `Purchase` du front
  (`{id,label,amount,date}`) sans UNION dynamique entre commandes, abonnements et gestes
  commerciaux ; le journal reste lisible même si un produit change de nom.
- **Conséquences** : écriture dans la même transaction que la commande ; en cas de remboursement,
  insérer une ligne négative (`kind='manual'`) plutôt que modifier l'historique.

### ADR-14 — Autorisations côté serveur, jamais uniquement dans l'interface

- **Décision** : chaque endpoint vérifie rôle et statut (`active`) ; `AppShell` et les écrans ne
  sont qu'un confort. Les gardes sont centralisées dans `App\Http\Guard`
  (`requireMember()`, `requirePremium()`, `requireAdmin()`, `requireArtist()`).
- **Pourquoi** : le store localStorage peut être édité à la main ; un membre `premium` ne doit
  pas pouvoir lire `/premium-items` par simple requête HTTP, et un membre `suspended` perd
  immédiatement l'accès (401/403).
- **Conséquences** : tests systématiques « mauvais rôle ⇒ 403 » ; les erreurs sont des codes
  (`forbidden`, `premium_required`, `account_suspended`) traduits par le front.

### ADR-15 — Nom de la base dédié au groupe Ellene

- **Décision** : nommer la base locale et de production `ellene_masri_heat` afin qu'elle soit
  regroupée avec les autres bases Ellene dans phpMyAdmin. Les bases temporaires de test et de
  restauration utilisent le même préfixe.
- **Pourquoi** : garder la base du projet dans le groupe de bases Ellene facilite son repérage et
  reste cohérent avec l'organisation existante du poste.
- **Conséquences** : `DB_NAME`, les commandes d'import, sauvegarde, restauration et test utilisent
  `ellene_masri_heat` ou un suffixe temporaire explicite. Les bases existantes restent intactes.

---

## 4. Architecture cible

### 4.1 Vue d'ensemble

```text
┌──────────────────────────────────────────────────────────────────────────┐
│ Navigateur (membre authentifié)                                          │
│  cookie mh_session (HttpOnly, SameSite=Lax) + en-tête X-CSRF-Token       │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ HTTPS (same-origin en prod)
┌───────────────────────────────▼──────────────────────────────────────────┐
│ Front TanStack Start / React (build servi par Apache ou par Vite en dev) │
│  src/lib/api/*  +  TanStack Query                                        │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ fetch /api/v1/...
┌───────────────────────────────▼──────────────────────────────────────────┐
│ Dev : proxy Vite → http://127.0.0.1:8189   |   Prod : www/api/index.php  │
├──────────────────────────────────────────────────────────────────────────┤
│ Router → Guard (rôle/statut) → Controller → Domain → PDO (prepared)      │
│  ├─ Media : backend/storage/media (hors webroot, streamé après contrôle) │
│  ├─ Logs  : backend/storage/logs (rotation, jamais exposés)              │
│  └─ Cron  : bin/cron.php (expiration abonnements, purge notifications)   │
└───────────────────────────────┬──────────────────────────────────────────┘
                                │ 127.0.0.1:3306 / localhost OVH
┌───────────────────────────────▼──────────────────────────────────────────┐
│ Base `ellene_masri_heat` (InnoDB, utf8mb4_unicode_ci, UTC)                      │
│  37 tables + vue v_public_members (cf. §5 et 001-schema.sql)             │
└──────────────────────────────────────────────────────────────────────────┘
```

### 4.2 Arborescence du backend

```text
backend/
├─ bootstrap.php              # .env, autoloader, timezone UTC, gestion d'erreurs
├─ .env.example               # variables documentées (jamais de secret versionné)
├─ public/
│  ├─ index.php               # front controller (toutes les requêtes /api/v1/*)
│  ├─ router.php              # routeur du serveur intégré PHP (dev uniquement)
│  └─ .htaccess               # rewrite prod + en-têtes + blocage des fichiers sensibles
├─ routes/
│  └─ api.php                 # table des routes (méthode, chemin, contrôleur, garde)
├─ src/
│  ├─ Support/                # Env, Json, Ulid, Clock, Validator, Str
│  ├─ Http/                   # Request, Response, Router, ErrorHandler, Guard
│  │  └─ Controllers/         # AuthController, PostController, EventController…
│  ├─ Db/                     # Connection (PDO), Transaction
│  ├─ Auth/                   # Sessions, Csrf, Passwords, RateLimiter
│  ├─ Media/                  # Storage, ImageProcessor (GD : orientation, EXIF, resize)
│  └─ Domain/                 # Members, Posts, Comments, Reactions, Notifications,
│                             # Events, Polls, Announcements, Newsletters, Gallery,
│                             # Premium, Shop, Billing, Stats, Admin
├─ bin/
│  ├─ seed-demo.php           # import du contenu de src/data/mock.ts via JSON exporté
│  ├─ import-mock.php         # génère storage/seed/mock.json depuis le front (one-shot)
│  └─ cron.php                # tâches planifiées (OVH : cron toutes les heures)
├─ storage/
│  ├─ media/2026/11/…         # fichiers uploadés (privés)
│  ├─ seed/mock.json          # export de démonstration (non servi)
│  └─ logs/app-YYYY-MM-DD.log
└─ tests/
   ├─ run.php                 # lanceur de tests (aucune dépendance)
   └─ cases/                  # AuthTest.php, PostsTest.php, PollsTest.php…
```

### 4.3 Cycle d'une requête

1. `public/index.php` charge `bootstrap.php` (env, autoload, `date_default_timezone_set('UTC')`).
2. `Request` normalise méthode, chemin (préfixe `/api/v1` retiré), `query`, `json`, `files`, IP.
3. `Router` résout la route ; 404 JSON si aucune correspondance, 405 si méthode non permise.
4. `Sessions` lit le cookie, vérifie `token_hash`, l'expiration et `revoked_at`, puis charge le
   membre (`status='active'` obligatoire hors `/auth/*` et `/health`).
5. `Guard` applique la politique de la route (`public`, `member`, `premium`, `admin`, `artist`).
6. Sur mutation : `Csrf` compare `X-CSRF-Token` et `csrf_token` via `hash_equals`.
7. `Controller` valide l'entrée (`Validator`), appelle un service `Domain`, sérialise un DTO.
8. `Response` écrit du JSON (`application/json; charset=utf-8`), code HTTP explicite, en-têtes de
   sécurité ; tout est journalisé avec un `request_id` (jamais de mot de passe ni de cookie).
9. Les erreurs non gérées passent par `ErrorHandler` : message générique + code `server_error`,
   détail en log uniquement (aucune stack exposée en production).

### 4.4 Conventions JSON

| Sujet        | Convention                                                                               | Exemple                         |
| ------------ | ---------------------------------------------------------------------------------------- | ------------------------------- |
| Succès       | `{ "data": … }` (+ `meta` si pagination)                                                 | `{ "data": { "id": "p1", … } }` |
| Liste        | `{ "data": [ … ], "meta": { "page": 1, "per_page": 20, "total": 6, "total_pages": 1 } }` | —                               |
| Erreur       | `{ "error": { "code": "…", "message": "…", "fields": {…} }, "request_id": "…" }`         | `validation_failed`             |
| Identifiants | `public_id` exposé sous le nom `id` (chaîne)                                             | `"p1"`, `"01J8…"`               |
| Dates        | ISO 8601 UTC avec suffixe `Z`                                                            | `"2026-11-28T20:00:00Z"`        |
| Dates seules | `YYYY-MM-DD`                                                                             | `"2026-11-27"`                  |
| Montants     | Nombre JSON (issu de `DECIMAL`, 2 décimales), devise séparée                             | `9.99`, `"USD"`                 |
| Booléens     | `true` / `false` (jamais `0`/`1`)                                                        | `"official": true`              |
| Absence      | Champ présent : `null` pour un objet, `[]` pour une liste                                | `"image": null`                 |
| Nommage      | camelCase (miroir exact de `src/data/types.ts`)                                          | `readingMinutes`, `premiumOnly` |
| Langue       | `Accept-Language: en\|fr` (informatif)                                                   | —                               |
| Pagination   | `?page=1&per_page=20` (`per_page` max 50)                                                | —                               |
| Tri          | `?sort=-createdAt` (préfixe `-` = descendant)                                            | —                               |

### 4.5 Variables d'environnement (`backend/.env`)

| Variable              | Exemple local           | Rôle                                                            |
| --------------------- | ----------------------- | --------------------------------------------------------------- |
| `APP_ENV`             | `local`                 | `local` affiche les détails d'erreur ; `production` les masque. |
| `APP_URL`             | `http://127.0.0.1:5188` | Origine de confiance (cookies, liens).                          |
| `DB_HOST` / `DB_PORT` | `127.0.0.1` / `3306`    | Connexion MySQL.                                                |
| `DB_NAME`             | `ellene_masri_heat`     | Base dédiée au projet.                                          |
| `DB_USER` / `DB_PASS` | `root` / _(vide)_       | OVH : utilisateur dédié, mot de passe fort.                     |
| `SESSION_COOKIE`      | `mh_session`            | Nom du cookie de session.                                       |
| `SESSION_TTL_DAYS`    | `30`                    | Durée glissante ; durée absolue : 90 jours.                     |
| `MEDIA_PATH`          | `backend/storage/media` | Racine de stockage des fichiers.                                |
| `MAX_UPLOAD_BYTES`    | `1572864`               | 1,5 Mo, aligné sur la limite du Wall.                           |
| `LOG_PATH`            | `backend/storage/logs`  | Journaux applicatifs.                                           |
| `CORS_ALLOWED_ORIGIN` | _(vide)_                | Vide en same-origin ; utile seulement au scénario B (ADR-11).   |
| `MAIL_TRANSPORT`      | `null`                  | `null` en v1 (aucun e-mail envoyé).                             |

---

## 5. Modèle de données

### 5.1 Principes et conventions

| Principe      | Règle appliquée                                                                                                                                                       |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Normalisation | 3NF ; seules exceptions documentées : compteurs (`reactions_count`, `comments_count`, `votes_count`, `attendees_count`), journal `purchases`, textes de notification. |
| Clés          | `id BIGINT UNSIGNED` interne + `public_id` unique exposé ; jamais d'auto-increment dans une URL.                                                                      |
| Suppression   | Logique : `members.status`, `posts.status`, `comments.status`, `removed_at`. Les médias orphelins sont purgés par cron.                                               |
| Horodatage    | `created_at` / `updated_at` en UTC ; colonnes `DATETIME` pour les dates métier (pas de conversion implicite de fuseau).                                               |
| Contraintes   | Les énumérations fermées sont des `ENUM` ; les règles métier simples sont des `CHECK` (20 au total) ; l'intégrité référentielle est portée par des `FOREIGN KEY`.     |
| Compteurs     | Mis à jour dans la **même transaction** que l'action (réaction, commentaire, vote, RSVP) ; recalculables par script.                                                  |
| Index         | Un index par requête de lecture réelle (fil, profil, boîte de notifications, catalogue, calendrier) ; pas d'index « au cas où ».                                      |
| Texte         | `TEXT` pour les contenus longs, `VARCHAR` borné pour les champs affichés ; aucune colonne n'accepte de HTML.                                                          |

### 5.2 Modèle conceptuel

```text
                         ┌──────────────┐
        ┌────────────────┤   MEMBERS    ├─────────────────┐
        │                └──────┬───────┘                 │
        │ 1                    1│                         │1
        │ n                     │ n                       │ n
 ┌──────▼──────┐        ┌───────▼────────┐        ┌───────▼──────────┐
 │ POSTS       │        │ MEMBER_BADGES  │        │ MEMBER_SESSIONS  │
 └──┬───┬───┬──┘        └───────┬────────┘        └──────────────────┘
    │   │   │                   │ n
    │   │   │ n            ┌────▼─────┐
    │   │   └──────◄───────┤  BADGES  │
    │   │ n                └──────────┘
    │   ▼
    │ ┌─────────────┐        ┌──────────────┐
    │ │ COMMENTS    │        │ NOTIFICATIONS│◄── MEMBERS (destinataire)
    │ └─────────────┘        └──────────────┘
    │ n
    ▼
 ┌────────────────┐   n   ┌───────────────┐
 │ POST_REACTIONS ├──────►│   MEMBERS     │
 └────────────────┘       └───────────────┘

 EVENTS 1─n EVENT_RSVPS n─1 MEMBERS
 POLLS 1─n POLL_OPTIONS 1─n POLL_VOTES n─1 MEMBERS
 MEMBERS 1─n NEWSLETTER_SUBSCRIPTIONS
 NEWSLETTERS 1─n NEWSLETTER_BLOCKS n─1 MEDIA_ASSETS
 GALLERY_ITEMS n─1 COLLECTIONS ; GALLERY_ITEMS n─1 MEDIA_ASSETS
 PREMIUM_ITEMS n─1 MEDIA_ASSETS (couverture + asset)
 PRODUCTS n─1 MEDIA_ASSETS ; MEMBERS 1─n CARTS 1─n CART_ITEMS n─1 PRODUCTS
 MEMBERS 1─n ORDERS 1─n ORDER_ITEMS n─0..1 PRODUCTS
 MEMBERS 1─n SUBSCRIPTIONS n─1 SUBSCRIPTION_PLANS
 ORDERS / SUBSCRIPTIONS 1─n PAYMENTS ; MEMBERS 1─n PURCHASES (journal)
 INVITATIONS 1─n INVITATION_USES n─1 MEMBERS
```

### 5.3 Dictionnaire des tables

#### A. Identité et accès

| Table             | Rôle                                                                         | Colonnes / contraintes clés                                                                                                                                                                                                                                                                                                        |
| ----------------- | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `members`         | Compte + profil public (une seule table : le profil est 1‑1 avec le compte). | `public_id`/`email`/`username` uniques ; `password_hash` (argon2id/bcrypt) ; `role` (`member\|premium\|admin\|ellene`) ; `status` (`active\|suspended\|removed`) ; `gender`, `bio` ≤ 280, `country`, `locale`, `is_official`, `hue` 0‑359 (CHECK), `cover_url`, `joined_at`.                                                       |
| `badges`          | Référentiel des badges.                                                      | `code` unique, aligné sur les clés i18n `badge.<code>` (`official`, `founder`, `moderator`, `early`, `live_regular`, `artist`, `creator`, `scholar`, `translator`).                                                                                                                                                                |
| `member_badges`   | Attribution N‑N.                                                             | PK `(member_id, badge_id)` ; `granted_at`, `granted_by` (SET NULL).                                                                                                                                                                                                                                                                |
| `member_sessions` | Sessions serveur (une par appareil).                                         | `token_hash` SHA‑256 unique ; `csrf_token` ; `ip_address` `VARBINARY(16)` ; `expires_at`, `revoked_at`, `last_seen_at`.                                                                                                                                                                                                            |
| `login_attempts`  | Journal des tentatives (rate limiting).                                      | `email` + `ip_address` + `succeeded` + `attempted_at` ; index `(email, attempted_at)` et `(ip, attempted_at)` ; purge > 30 jours.                                                                                                                                                                                                  |
| `password_resets` | Jetons de réinitialisation.                                                  | `token_hash` unique, `expires_at`, `used_at` (usage unique).                                                                                                                                                                                                                                                                       |
| `invitations`     | Codes d'invitation (le Temple est privé).                                    | `code` unique (`HEAT-2026`…), `recipient_email` facultatif (si renseigné : code à usage unique et adresse imposée), `max_uses` NULL = illimité, `uses_count`, `expires_at`, `sent_at`/`sent_by`, `last_reminded_at`/`last_reminded_by`, `reminder_count`, `revoked_at`, `created_by`. Activation déterminée par `invitation_uses`. |
| `invitation_uses` | Trace d'utilisation.                                                         | PK `(invitation_id, member_id)` ; `used_at`.                                                                                                                                                                                                                                                                                       |

#### B. Contenu social

| Table            | Rôle                                                                      | Colonnes / contraintes clés                                                                                                                                                                                                                                                                                                           |
| ---------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `media_assets`   | Fichiers uploadés (images, vidéos).                                       | `public_id`, `owner_id`, `storage_path` (relatif, hors webroot), `mime_type`, `byte_size`, `width`, `height`, `checksum` SHA‑256.                                                                                                                                                                                                     |
| `posts`          | Posts du Wall.                                                            | `category` (`discussion\|fanart\|live\|ai`) ; `body` NOT NULL ; `media_id` optionnel ; après migration 003, `status` (`pending\|published\|hidden\|removed`) ; compteurs `reactions_count`, `comments_count` ; `removed_at`, `removed_by`. Index `(status, created_at)`, `(author_id, created_at)`, `(category, status, created_at)`. |
| `post_reactions` | Une réaction par membre et post.                                          | PK `(post_id, member_id)` ; source du compteur `posts.reactions_count`.                                                                                                                                                                                                                                                               |
| `comments`       | Commentaires du Wall (seule famille de commentaires du schéma actuel).    | `post_id`, `author_id`, `body` ≤ 1000, après migration 003 `status` (`pending\|published\|hidden\|removed`), `removed_at` ; index `(post_id, created_at)`. Papyrus ne possède pas de commentaires.                                                                                                                                    |
| `announcements`  | Annonces officielles d'Ellene (`news`, `announcement`, `photo`, `video`). | `title`, `body`, `media_id`, `published_on` (DATE), `status` (`draft\|published\|archived`) ; index `(status, published_on)`.                                                                                                                                                                                                         |
| `events`         | LIVEs et événements.                                                      | `starts_at` UTC, `duration_min`, `kind` (`tiktok_live\|community\|premiere`), `premium_only`, `attendees_count`, `status` (`scheduled\|live\|completed\|cancelled`), `created_by` ; index `(status, starts_at)`.                                                                                                                      |
| `event_rsvps`    | Réponses `going` / `interested`.                                          | PK `(event_id, member_id)` ; `attendees_count` = nombre de `going`.                                                                                                                                                                                                                                                                   |
| `polls`          | Sondages de l'Oracle.                                                     | `question`, `closes_at`, `status` (`open\|closed`), `created_by` ; un sondage est clos si `status='closed'` **ou** `closes_at < UTC_TIMESTAMP()`.                                                                                                                                                                                     |
| `poll_options`   | Options ordonnées.                                                        | `poll_id`, `label`, `position` (unique par sondage), `votes_count`.                                                                                                                                                                                                                                                                   |
| `poll_votes`     | Un vote par membre et sondage.                                            | PK `(poll_id, member_id)` ; FK composite `(poll_id, option_id) → poll_options (poll_id, id)` garantissant que l'option appartient au sondage.                                                                                                                                                                                         |

#### C. Univers artistique

| Table           | Rôle                        | Colonnes / contraintes clés                                                                                                                                                                                                                                    |
| --------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `collections`   | Collections de la galerie.  | `slug` unique, `title`, `description`, `sort_order` (3 collections seedées).                                                                                                                                                                                   |
| `gallery_items` | Œuvres IA (image ou vidéo). | `media_type`, `category` (`deities\|architecture\|artifacts\|portraits`), `collection_id`, `media_id`, `thumbnail_media_id`, `creator_id`, `tool`, `description`, `status`, `published_at` ; index `(status, published_at)`, `(category, media_type, status)`. |
| `premium_items` | Contenus du Sanctuaire.     | `kind` (`video\|bts\|creation\|announcement\|collection`), `media_id` (couverture), `asset_id` (fichier réel), `duration_seconds`, `status`, `published_at`. Lecture réservée premium/admin/ellene.                                                            |

#### D. Commerce et abonnements

| Table                | Rôle                                         | Colonnes / contraintes clés                                                                                                                                                                                                                                                                                                                          |
| -------------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `subscription_plans` | Formules Premium.                            | `code` unique (`monthly`, `annual`), `amount` DECIMAL, `currency`, `billing_interval` (`month\|year`), `is_active`. Remplace les prix codés dans `APP_CONFIG`.                                                                                                                                                                                       |
| `subscriptions`      | Abonnements par membre.                      | `member_id`, `plan_id`, `amount_at_start`, `currency_at_start`, `status` (`active\|past_due\|cancelled\|expired`), `started_at`, `current_period_end`, `cancel_at_period_end`, `provider`, `provider_ref` ; les snapshots préservent le tarif conclu si le plan change ; index `(member_id, status)` et `(status, current_period_end)` pour le cron. |
| `products`           | Catalogue (physique et digital).             | `slug` unique, `category` (`apparel\|jewelry\|music\|digital`), `is_digital`, `price` ≥ 0, `currency`, `media_id`, `is_featured`, `stock_quantity` NULL = illimité, `status` (`draft\|active\|archived`).                                                                                                                                            |
| `carts`              | Panier persistant.                           | `member_id` unique (un panier par membre), `updated_at`.                                                                                                                                                                                                                                                                                             |
| `cart_items`         | Lignes de panier.                            | `(cart_id, product_id)` unique ; `quantity` > 0 (CHECK).                                                                                                                                                                                                                                                                                             |
| `orders`             | Commandes.                                   | `status` (`pending\|paid\|refunded\|cancelled`), `subtotal`, `total`, `currency`, `placed_at`, `paid_at`, `provider`, `provider_ref`.                                                                                                                                                                                                                |
| `order_items`        | Lignes figées.                               | `product_id` nullable (SET NULL), `product_name` et `unit_price` **recopiés** pour l'historique, `quantity` > 0, `is_digital`.                                                                                                                                                                                                                       |
| `payments`           | Traces de paiement.                          | `order_id` ou `subscription_id` (CHECK : au moins l'un), `provider`, `provider_ref`, `amount`, `status` (`pending\|succeeded\|failed\|refunded`), `paid_at`.                                                                                                                                                                                         |
| `purchases`          | Journal d'achats affiché dans `/membership`. | `kind` (`order\|subscription\|manual`), `label`, `amount`, `occurred_on` (DATE), liens optionnels vers `orders`/`subscriptions` ; index `(member_id, occurred_on)`.                                                                                                                                                                                  |

#### E. Papyrus (newsletter)

| Table                      | Rôle                                   | Colonnes / contraintes clés                                                                                                                                                                                                                                                                                                                               |
| -------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `newsletters`              | Éditions.                              | `public_id` = `slug` = `papyrus-14` (route front), `issue` unique, `title`, `subtitle`, `cover_media_id`, `reading_minutes`, `author_id`, `published_on`, `status`.                                                                                                                                                                                       |
| `newsletter_blocks`        | Blocs typés ordonnés (jamais de HTML). | `position` unique par édition ; `kind` (`intro\|heading\|paragraph\|quote\|image\|list\|link`) ; champs conditionnels : `body` (texte), `author` (citation), `media_id` + `caption` (image), `list_title` + `items` JSON (liste), `link_label` + `link_path` (lien interne). 5 CHECK garantissent la cohérence kind/champs et la validité de `link_path`. |
| `newsletter_subscriptions` | Statut d'inscription.                  | `member_id` **ou** `email` (CHECK), chacun unique ; `source`, `subscribed_at`, `unsubscribed_at` (NULL = actif).                                                                                                                                                                                                                                          |

#### F. Système

| Table               | Rôle                                     | Colonnes / contraintes clés                                                                                                                                                                                                           |
| ------------------- | ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `notifications`     | Boîte de réception par membre (fan-out). | `member_id` (destinataire), `kind` (`post\|comment\|reaction\|event\|announcement\|premium`), `message`, `link`, `actor_id`, `subject_type`/`subject_id` (polymorphe, sans FK), `read_at` ; index `(member_id, read_at, created_at)`. |
| `audit_log`         | Journal des actions d'administration.    | `actor_id`, `action`, `target_type`, `target_id`, `payload` JSON, `ip_address`, `created_at` ; index `(created_at)`, `(actor_id, created_at)`, `(target_type, target_id)`.                                                            |
| `settings`          | Réglages applicatifs clé/valeur.         | `setting_key` PK, `value` JSON (`app.default_locale`, `app.currency`, `media.max_upload_bytes`).                                                                                                                                      |
| `schema_migrations` | Versions appliquées.                     | `version` PK (`001`, `002`…), `description`, `applied_at`. Base de la stratégie de migration (§5.8).                                                                                                                                  |
| `v_public_members`  | Vue de projection publique.              | `public_id`, `display_name`, `username`, `gender`, `bio`, `country`, `role`, `status`, `is_official`, `hue`, `cover_url`, `joined_at` — **jamais** `email` ni `password_hash`.                                                        |

### 5.4 Ordre d'import (dépendances de clés étrangères)

```text
schema_migrations → members → badges → member_badges → member_sessions
→ login_attempts → password_resets → invitations → invitation_uses
→ media_assets → posts → post_reactions → comments → announcements
→ events → event_rsvps → polls → poll_options → poll_votes
→ collections → gallery_items → premium_items
→ subscription_plans → subscriptions → products → carts → cart_items
→ orders → order_items → payments → purchases
→ newsletters → newsletter_blocks → newsletter_subscriptions
→ notifications → audit_log → settings → vue v_public_members
```

`001-schema.sql` respecte exactement cet ordre ; `002-seed-core.sql` ne dépend que des tables
`members`, `badges`, `subscription_plans`, `invitations`, `collections`, `settings`,
`subscriptions`, `purchases`, `newsletter_subscriptions`.

### 5.5 Volumétrie attendue et index critiques

| Table                  | Volume à 12 mois (ordre de grandeur) | Index justifié par                                                                     |
| ---------------------- | ------------------------------------ | -------------------------------------------------------------------------------------- |
| `members`              | 200 – 2 000                          | Annuaire trié/filtré (`status, role`), recherche par pays.                             |
| `posts`                | 5 000 – 50 000                       | Fil paginé (`status, created_at`), profil (`author_id, created_at`), filtre catégorie. |
| `post_reactions`       | 50 000 – 500 000                     | PK `(post_id, member_id)` : comptage et test « déjà réagi ».                           |
| `comments`             | 20 000 – 200 000                     | Liste par post (`post_id, created_at`).                                                |
| `media_assets`         | 10 000 – 100 000                     | Déduplication par `checksum`, fichiers de l'utilisateur.                               |
| `notifications`        | 100 000+                             | Boîte de réception (`member_id, read_at, created_at`).                                 |
| `poll_votes`           | 10 000 – 100 000                     | PK `(poll_id, member_id)` + comptage par option.                                       |
| `purchases` / `orders` | 1 000 – 10 000                       | Historique `(member_id, occurred_on)`.                                                 |

Toutes les colonnes `DATETIME`/`TIMESTAMP` sont indexées uniquement via des index composites
`(statut, date)` : un index simple sur une date très sélective ne sert à rien sur ce volume.

### 5.6 Requêtes de référence

Ces requêtes sont la base des repositories ; elles sont toutes en **requête préparée**.

**Fil du Wall (page courante, avec état de réaction du membre) :**

```sql
SELECT p.public_id, p.category, p.body, p.created_at, p.reactions_count, p.comments_count,
       a.public_id AS author_id, a.display_name, a.username, a.gender, a.role,
       a.hue, a.is_official, md.public_id AS media_id,
       EXISTS (SELECT 1 FROM post_reactions r
                WHERE r.post_id = p.id AND r.member_id = :me) AS reacted
FROM posts p
JOIN members a ON a.id = p.author_id
LEFT JOIN media_assets md ON md.id = p.media_id
WHERE p.status = 'published'
ORDER BY p.created_at DESC, p.id DESC
LIMIT :limit OFFSET :offset;
```

**Commentaires de la page (une seule requête, pas de N+1) :**

```sql
SELECT c.public_id, c.post_id, c.body, c.created_at, a.public_id AS author_id
FROM comments c
JOIN members a ON a.id = c.author_id
WHERE c.post_id IN (:ids) AND c.status = 'published'
ORDER BY c.created_at ASC;
```

**Sondages : résultats + vote du membre :**

```sql
SELECT p.public_id, p.question, p.closes_at,
       (p.status = 'closed' OR p.closes_at <= UTC_TIMESTAMP()) AS closed,
       o.public_id AS option_id, o.label, o.position, o.votes_count,
       (v.member_id IS NOT NULL) AS my_vote
FROM polls p
JOIN poll_options o ON o.poll_id = p.id
LEFT JOIN poll_votes v
       ON v.poll_id = p.id AND v.option_id = o.id AND v.member_id = :me
ORDER BY p.created_at DESC, o.position ASC;
```

**Panier et total :**

```sql
SELECT pr.public_id, pr.name, pr.price, pr.is_digital, ci.quantity,
       md.public_id AS media_id
FROM carts c
JOIN cart_items ci ON ci.cart_id = c.id
JOIN products pr ON pr.id = ci.product_id
LEFT JOIN media_assets md ON md.id = pr.media_id
WHERE c.member_id = :me AND pr.status = 'active';
```

**Statistiques de la page d'accueil (`GET /stats`) :**

```sql
SELECT
  (SELECT COUNT(*) FROM members WHERE status = 'active') AS members,
  (SELECT COUNT(*) FROM posts
     WHERE status = 'published'
       AND created_at >= UTC_TIMESTAMP() - INTERVAL 7 DAY) AS posts_this_week,
  (SELECT COUNT(DISTINCT country) FROM members WHERE status = 'active') AS countries,
  (SELECT MIN(starts_at) FROM events
     WHERE status = 'scheduled' AND starts_at >= UTC_TIMESTAMP()) AS next_live_at;
```

### 5.7 Scripts livrés et procédures d'import

| Fichier                                                                                      | Contenu                                                                                                                                                                             | Exécution                                                            |
| -------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| `_docs/sql/001-schema.sql`                                                                   | 37 tables, 20 CHECK, clés étrangères, index, vue `v_public_members`, ligne `schema_migrations('001')`.                                                                              | `mysql -u root ellene_masri_heat -e "source C:/…/001-schema.sql"`    |
| `_docs/sql/002-seed-core.sql`                                                                | 9 badges, 2 formules, 3 invitations, 3 collections, 3 réglages, 20 membres (mot de passe `Masri2026!`), 18 attributions de badges, 1 abonnement, 2 achats, 10 inscriptions Papyrus. | `mysql -u root ellene_masri_heat -e "source C:/…/002-seed-core.sql"` |
| `backend/bin/seed-demo.php` (étape 4)                                                        | Contenu de démonstration restant : posts, commentaires, annonces, événements, sondages, œuvres, contenus Premium, produits, 4 éditions Papyrus + blocs, notifications.              | `php backend/bin/seed-demo.php --from=src/data/mock.ts`              |
| `backend/bin/cron-maintenance.php` (étape 13 ; nom de repli de `cron.php`, bloqué par Avast) | Expiration des abonnements, purge notifications > 12 mois, purge tentatives > 30 jours, médias orphelins.                                                                           | Cron OVH horaire : `php backend/bin/cron-maintenance.php`.           |

**Vérification après import :**

```sql
SHOW TABLES;                                  -- 37 tables
SELECT COUNT(*) FROM members;                 -- 20
SELECT COUNT(*) FROM member_badges;           -- 18
SELECT COUNT(*) FROM newsletter_subscriptions;-- 10
SELECT COUNT(*) FROM schema_migrations;       -- 2
SELECT public_id, role FROM v_public_members LIMIT 3;
```

**Réinitialisation locale (destructive, base de dev uniquement) :**

```powershell
& 'C:\xampp\mysql\bin\mysql.exe' -u root -e "DROP DATABASE ellene_masri_heat;"
```

puis rejouer l'import. Aucune commande destructive ne doit être exécutée sur la base de production.

### 5.8 Stratégie de migration

- Chaque évolution = un fichier `_docs/sql/00X-description.sql` **idempotent autant que possible**
  et une ligne dans `schema_migrations` (`version`, `description`).
- Ordre d'application : `001` → `00N`, jamais de retour arrière en production ; un correctif se
  fait par une nouvelle migration (`006-fix-…sql`), pas en éditant une migration déjà appliquée.
- Un script de sauvegarde précède chaque migration en production :
  `mysqldump --single-transaction --routines ellene_masri_heat > backup-AAAAMMJJ-HHMM.sql`.
- Les changements de structure sont testés localement sur une base jetable (`ellene_masri_heat_check`,
  créée puis supprimée) avant d'être appliqués à `ellene_masri_heat`.

---

## 6. Contrat d'API v1

### 6.1 Règles d'appel

| Sujet            | Règle                                                                                                                                                                               |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Base URL         | `/api/v1` (same-origin ; `APP_CONFIG.apiBaseUrl` est déjà positionné ainsi).                                                                                                        |
| Transport        | HTTPS obligatoire en production ; HTTP toléré uniquement en local.                                                                                                                  |
| Corps            | `application/json; charset=utf-8` sauf `POST /media` (`multipart/form-data`).                                                                                                       |
| Authentification | Cookie `mh_session` ; `401 {"error":{"code":"unauthenticated"}}` si absent/expiré.                                                                                                  |
| CSRF             | `X-CSRF-Token` obligatoire sur les mutations authentifiées ; exceptions publiques : `/auth/login`, `/auth/invitation/verify` (lecture seule), `/auth/register`, `/auth/password/*`. |
| Idempotence      | `POST /posts/{id}/reactions` et `PUT /events/{id}/rsvp` sont idempotents ; `POST /checkout` accepte `Idempotency-Key`.                                                              |
| Cache            | `GET` publics/stats : `Cache-Control: private, max-age=30` ; médias : `private, max-age=86400` + `ETag`.                                                                            |
| Traçabilité      | Chaque réponse porte `X-Request-Id` ; le même identifiant apparaît dans les logs.                                                                                                   |
| Versionnage      | Préfixe `/v1` ; toute rupture ⇒ `/v2` (les anciens chemins restent 6 mois).                                                                                                         |
| Limite de débit  | `429` + `Retry-After` (login 5/15 min, posts 20/h, commentaires 60/h, uploads 20/h).                                                                                                |

### 6.2 Matrice des permissions

Légende : ✅ autorisé · ⛔ `403` · 🔒 `403 premium_required` · — non applicable.

| Domaine / endpoints                                                                                | Visiteur | Member      | Premium     | Admin     | Ellene    |
| -------------------------------------------------------------------------------------------------- | -------- | ----------- | ----------- | --------- | --------- |
| `GET /health`                                                                                      | ✅       | ✅          | ✅          | ✅        | ✅        |
| `POST /auth/login`, `POST /auth/invitation/verify`, `POST /auth/register`, `POST /auth/password/*` | ✅       | ✅          | ✅          | ✅        | ✅        |
| `GET /auth/me`, `POST /auth/logout`, `PATCH /auth/password`                                        | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `GET /members`, `GET /members/{id}`                                                                | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `PATCH /members/me`                                                                                | ⛔       | ✅ (soi)    | ✅          | ✅        | ✅        |
| `GET /posts`, `GET /posts/{id}`, `GET /posts/{id}/comments`                                        | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST /posts`, `POST /posts/{id}/reactions`, `POST /posts/{id}/comments`                           | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `DELETE /posts/{id}`, `DELETE /comments/{id}`                                                      | ⛔       | ✅ (auteur) | ✅ (auteur) | ✅ (tout) | ✅ (tout) |
| `POST /media`, `GET /media/{id}`                                                                   | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `GET /announcements`                                                                               | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST\|PATCH\|DELETE /announcements…`                                                              | ⛔       | ⛔          | ⛔          | ⛔        | ✅        |
| `GET /events`, `GET /events/{id}`                                                                  | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `PUT\|DELETE /events/{id}/rsvp`                                                                    | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST\|PATCH\|DELETE /events…`                                                                     | ⛔       | ⛔          | ⛔          | ✅        | ✅        |
| `GET /polls`, `POST /polls/{id}/votes`                                                             | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST\|PATCH\|DELETE /polls…`                                                                      | ⛔       | ⛔          | ⛔          | ✅        | ✅        |
| `GET /gallery`, `GET /gallery/collections`                                                         | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST /gallery`                                                                                    | ⛔       | ✅ (publié) | ✅          | ✅        | ✅        |
| `DELETE /gallery/{id}`                                                                             | ⛔       | ✅ (auteur) | ✅ (auteur) | ✅ (tout) | ✅ (tout) |
| `GET /premium-items`, `GET /premium-items/{id}`                                                    | ⛔       | 🔒          | ✅          | ✅        | ✅        |
| `POST\|PATCH\|DELETE /premium-items…`                                                              | ⛔       | ⛔          | ⛔          | ✅        | ✅        |
| `GET /newsletters`, `GET /newsletters/{id}`                                                        | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `GET\|PUT\|DELETE /newsletters/subscription`                                                       | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST\|PATCH\|DELETE /newsletters…`                                                                | ⛔       | ⛔          | ⛔          | ⛔        | ✅        |
| `GET /products`, `GET /products/{id}`                                                              | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `GET /cart`, `POST\|PATCH\|DELETE /cart…`                                                          | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST /checkout`, `GET /orders`, `GET /purchases`                                                  | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `GET /plans`, `GET /subscriptions/me`                                                              | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `POST /subscriptions`, `DELETE /subscriptions/me`                                                  | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `GET /notifications`, `POST /notifications…`                                                       | ⛔       | ✅ (soi)    | ✅          | ✅        | ✅        |
| `GET /stats`, `GET /home`                                                                          | ⛔       | ✅          | ✅          | ✅        | ✅        |
| `GET /admin/**`                                                                                    | ⛔       | ⛔          | ⛔          | ✅        | ✅        |

### 6.3 Endpoints détaillés

#### 6.3.1 Authentification

| Méthode | Chemin                    | Corps / query                            | Réponse                                                                                                                                       |
| ------- | ------------------------- | ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `POST`  | `/auth/login`             | `{email, password}`                      | `200 {data:{member, csrfToken, unreadNotifications}}` + cookie ; `401 invalid_credentials`, `403 account_suspended`, `429 too_many_attempts`. |
| `POST`  | `/auth/logout`            | —                                        | `204` (session révoquée, cookie effacé).                                                                                                      |
| `GET`   | `/auth/me`                | —                                        | `200 {data:{member, csrfToken, unreadNotifications}}`.                                                                                        |
| `POST`  | `/auth/invitation/verify` | `{code}`                                 | `200 {data:{valid:true, remainingUses}}` ; `422 invitation_invalid` / `invitation_expired`.                                                   |
| `POST`  | `/auth/register`          | `{code, name, email, country, password}` | `201 {data:{member, csrfToken}}` ; `422 invitation_invalid`, `409 email_taken` / `username_taken`, `422 weak_password`.                       |
| `POST`  | `/auth/password/forgot`   | `{email}`                                | `202` **toujours** (anti-énumération) ; envoi d'e-mail désactivé en v1 (jeton journalisé).                                                    |
| `POST`  | `/auth/password/reset`    | `{token, password}`                      | `204` ; `422 reset_token_invalid`.                                                                                                            |
| `PATCH` | `/auth/password`          | `{currentPassword, newPassword}`         | `204` ; `422 invalid_password`.                                                                                                               |

#### 6.3.2 Membres

| Méthode  | Chemin                   | Corps / query                                             | Réponse                                                                                                                 |
| -------- | ------------------------ | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/members`               | `?q=&page=&per_page=`                                     | `200` liste paginée de membres actifs (hors suspendus/retirés) + `meta`, incluant `isFavorite` pour le membre connecté. |
| `GET`    | `/members/{id}`          | —                                                         | `200 Member` ; `404 member_not_found`.                                                                                  |
| `PUT`    | `/members/{id}/favorite` | —                                                         | `200 {data:{id,isFavorite:true}}` ; authentification active + CSRF ; impossible de se favoriser soi-même.               |
| `DELETE` | `/members/{id}/favorite` | —                                                         | `204` ; authentification active + CSRF.                                                                                 |
| `PATCH`  | `/members/me`            | `{displayName?, username?, bio?, coverMediaId?, locale?}` | `200 Member` ; `409 username_taken`.                                                                                    |

`coverMediaId` remplace `cover_url` par un média privé ; le DTO renvoie alors
`cover: "/api/v1/media/<id>"`.

#### 6.3.3 Médias

| Méthode  | Chemin        | Corps / query                      | Réponse                                                                                                   |
| -------- | ------------- | ---------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `POST`   | `/media`      | `multipart/form-data` champ `file` | `201 {data:{id, url, mime, width, height, size}}` ; `413 upload_too_large`, `415 unsupported_media_type`. |
| `GET`    | `/media/{id}` | —                                  | Flux binaire + `ETag` ; `401` si non connecté, `404` si inconnu.                                          |
| `DELETE` | `/media/{id}` | —                                  | `204` (propriétaire ou admin, uniquement si non référencé).                                               |

#### 6.3.4 Mur (posts, réactions, commentaires)

| Méthode  | Chemin                  | Corps / query                        | Réponse                                                                |
| -------- | ----------------------- | ------------------------------------ | ---------------------------------------------------------------------- |
| `GET`    | `/posts`                | `?category=&author=&page=&per_page=` | `200` liste de `Post` (commentaires inclus, plafonnés à 20) + `meta`.  |
| `POST`   | `/posts`                | `{text, category, mediaId?}`         | `201 Post` ; `422 validation_failed` (texte 1–2000, catégorie valide). |
| `GET`    | `/posts/{id}`           | —                                    | `200 Post` + `comments` (max 50).                                      |
| `DELETE` | `/posts/{id}`           | —                                    | `204` (soft delete) ; `403 forbidden` si non auteur/ni admin.          |
| `POST`   | `/posts/{id}/reactions` | —                                    | `200 {data:{reactions, reacted:true}}` (idempotent).                   |
| `DELETE` | `/posts/{id}/reactions` | —                                    | `200 {data:{reactions, reacted:false}}` (idempotent).                  |
| `GET`    | `/posts/{id}/comments`  | `?page=`                             | `200` liste de `Comment` + `meta`.                                     |
| `POST`   | `/posts/{id}/comments`  | `{text}`                             | `201 Comment` (1–1000 caractères) ; notifie l'auteur du post.          |
| `DELETE` | `/comments/{id}`        | —                                    | `204` ; `403` si non auteur/ni admin.                                  |

#### 6.3.5 Annonces (espace Ellene)

| Méthode  | Chemin                | Corps / query                                 | Réponse                                             |
| -------- | --------------------- | --------------------------------------------- | --------------------------------------------------- |
| `GET`    | `/announcements`      | `?kind=&page=`                                | `200` liste de `Announcement` (statut `published`). |
| `POST`   | `/announcements`      | `{kind, title, body, mediaId?, publishedOn?}` | `201 Announcement` (garde `artist`).                |
| `PATCH`  | `/announcements/{id}` | champs partiels                               | `200 Announcement` (garde `artist`).                |
| `DELETE` | `/announcements/{id}` | —                                             | `204` (passage en `archived`).                      |

#### 6.3.6 Événements

| Méthode  | Chemin              | Corps / query                                                                        | Réponse                                                                       |
| -------- | ------------------- | ------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| `GET`    | `/events`           | `?from=&to=&kind=&page=`                                                             | `200` liste de `Event` triée par `startsAt`, avec `rsvp` du membre.           |
| `POST`   | `/events`           | `{title, description, startsAt, durationMin, kind, mediaId?, premiumOnly?, status?}` | `201 Event` (garde `admin`/`ellene`, CSRF).                                   |
| `PATCH`  | `/events/{id}`      | champs partiels                                                                      | `200 Event` (garde `admin`/`ellene`, CSRF).                                   |
| `DELETE` | `/events/{id}`      | —                                                                                    | `204`, annulation auditée avec RSVP préservés (garde `admin`/`ellene`, CSRF). |
| `PUT`    | `/events/{id}/rsvp` | `{status: "going"\|"interested"}`                                                    | `200 {data:{rsvp, attendees}}` ; `403 premium_required` si `premiumOnly`.     |
| `DELETE` | `/events/{id}/rsvp` | —                                                                                    | `200 {data:{rsvp:null, attendees}}`.                                          |

#### 6.3.7 Oracle (sondages)

| Méthode  | Chemin              | Corps / query                                        | Réponse                                                                                                                  |
| -------- | ------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| `GET`    | `/polls`            | —                                                    | `200` liste de `Poll` (options, `votes`, `myVote`, `closed`).                                                            |
| `POST`   | `/polls`            | `{question, options:[{label},…], closesAt, closed?}` | `201 Poll` (garde `admin`/`ellene`, CSRF, 2 à 8 options).                                                                |
| `PATCH`  | `/polls/{id}`       | `{question?, closesAt?, options?, closed?}`          | `200 Poll` (garde `admin`/`ellene`, CSRF) ; options inchangées si le sondage a déjà reçu un vote (`409 poll_has_votes`). |
| `DELETE` | `/polls/{id}`       | —                                                    | `204`, suppression auditée et votes/options en cascade (garde `admin`/`ellene`, CSRF).                                   |
| `POST`   | `/polls/{id}/votes` | `{optionId}`                                         | `200 Poll` avec résultats ; `409 already_voted`, `410 poll_closed`.                                                      |

#### 6.3.8 Galerie

| Méthode  | Chemin                 | Corps / query                                                             | Réponse                                                       |
| -------- | ---------------------- | ------------------------------------------------------------------------- | ------------------------------------------------------------- |
| `GET`    | `/gallery`             | `?type=image\|video&category=&collection=&page=`                          | `200` liste de `GalleryItem` + `meta`.                        |
| `GET`    | `/gallery/collections` | —                                                                         | `200` liste `{id, slug, title, description, pieces}`.         |
| `POST`   | `/gallery`             | `{title, mediaId, mediaType, category, collectionId?, tool, description}` | `201 GalleryItem` (publication immédiate, communauté privée). |
| `DELETE` | `/gallery/{id}`        | —                                                                         | `204` (auteur ou admin).                                      |

#### 6.3.9 Sanctuaire (Premium)

| Méthode  | Chemin                | Corps / query                                                     | Réponse                                                                 |
| -------- | --------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------- |
| `GET`    | `/premium-items`      | `?kind=&page=`                                                    | `200` liste de `PremiumItem` ; `403 premium_required` pour un `member`. |
| `GET`    | `/premium-items/{id}` | —                                                                 | `200 PremiumItem` avec `assetUrl` (`/api/v1/media/…`).                  |
| `POST`   | `/premium-items`      | `{kind, title, description, mediaId, assetId?, durationSeconds?}` | `201` (admin/ellene).                                                   |
| `PATCH`  | `/premium-items/{id}` | champs partiels                                                   | `200` (admin/ellene).                                                   |
| `DELETE` | `/premium-items/{id}` | —                                                                 | `204` (archivage).                                                      |

#### 6.3.10 Papyrus

| Méthode  | Chemin                      | Corps / query                                                                                 | Réponse                                                        |
| -------- | --------------------------- | --------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `GET`    | `/newsletters`              | `?page=`                                                                                      | `200` liste de `Newsletter` (sans blocs) + `meta.subscribers`. |
| `GET`    | `/newsletters/{id}`         | —                                                                                             | `200 Newsletter` avec `blocks` ordonnés.                       |
| `POST`   | `/newsletters`              | `{issue, title, subtitle, coverMediaId?, readingMinutes, publishedOn, authorId?, blocks:[…]}` | `201` (garde `artist`).                                        |
| `PATCH`  | `/newsletters/{id}`         | `{…, blocks?}`                                                                                | `200` (remplacement transactionnel des blocs si fourni).       |
| `DELETE` | `/newsletters/{id}`         | —                                                                                             | `204` (archivage).                                             |
| `GET`    | `/newsletters/subscription` | —                                                                                             | `200 {data:{subscribed, subscribedAt}}`.                       |
| `PUT`    | `/newsletters/subscription` | —                                                                                             | `200 {subscribed:true}` (upsert idempotent).                   |
| `DELETE` | `/newsletters/subscription` | —                                                                                             | `200 {subscribed:false}` (`unsubscribed_at` renseigné).        |

Format d'un bloc dans le payload :

```json
{ "kind": "list", "title": "On the calendar", "items": ["28 Nov — LIVE", "3 Dec — Exhibition"] }
{ "kind": "link", "label": "Open the events calendar", "to": "/events" }
{ "kind": "image", "mediaId": "01J8…", "caption": "Studio session" }
```

#### 6.3.11 Boutique et commandes

| Méthode  | Chemin             | Corps / query                         | Réponse                                                                 |
| -------- | ------------------ | ------------------------------------- | ----------------------------------------------------------------------- |
| `GET`    | `/products`        | `?category=&featured=&page=`          | `200` liste de `Product` + `meta`.                                      |
| `GET`    | `/products/{id}`   | —                                     | `200 Product`.                                                          |
| `GET`    | `/cart`            | —                                     | `200 {items:[{id, quantity, product}], total, currency}`.               |
| `POST`   | `/cart/items`      | `{productId, quantity?}`              | `200 Cart` (cumul si la ligne existe).                                  |
| `PATCH`  | `/cart/items/{id}` | `{quantity}`                          | `200 Cart` ; `404 cart_item_not_found`.                                 |
| `DELETE` | `/cart/items/{id}` | —                                     | `200 Cart`.                                                             |
| `DELETE` | `/cart`            | —                                     | `204` (vidage).                                                         |
| `POST`   | `/checkout`        | en-tête `Idempotency-Key`, corps `{}` | `201 {data:{order, purchases}}` ; `409 cart_empty`, `409 out_of_stock`. |
| `GET`    | `/orders`          | `?page=`                              | `200` liste de commandes (statuts, totaux, lignes).                     |
| `GET`    | `/orders/{id}`     | —                                     | `200 Order` complet.                                                    |

#### 6.3.12 Abonnements Premium et historique

| Méthode  | Chemin                | Corps / query                                               | Réponse                                                                                         |
| -------- | --------------------- | ----------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| `GET`    | `/plans`              | —                                                           | `200 {data:[{code, name, amount, currency, interval}]}`.                                        |
| `GET`    | `/admin/plans`        | Admin/Ellene                                                | `200` tous les plans, y compris inactifs.                                                       |
| `PATCH`  | `/admin/plans/{code}` | `{amount,currency,interval,isActive}` ; Admin/Ellene + CSRF | `200` plan mis à jour ; changements limités aux nouvelles souscriptions ; entrée d'audit créée. |
| `GET`    | `/subscriptions/me`   | —                                                           | `200 {data: Subscription\|null}`.                                                               |
| `POST`   | `/subscriptions`      | `{planCode}`                                                | `201 {data:{subscription, member}}` ; `409 already_subscribed`.                                 |
| `DELETE` | `/subscriptions/me`   | —                                                           | `200 {data:{cancelAtPeriodEnd:true}}` (accès conservé jusqu'à `current_period_end`).            |
| `GET`    | `/purchases`          | `?page=`                                                    | `200` liste de `Purchase` + `meta`.                                                             |

#### 6.3.13 Notifications

| Méthode | Chemin                     | Corps / query     | Réponse                                        |
| ------- | -------------------------- | ----------------- | ---------------------------------------------- |
| `GET`   | `/notifications`           | `?unread=1&page=` | `200` liste de `Notification` + `meta.unread`. |
| `POST`  | `/notifications/{id}/read` | —                 | `200 {data:{unread}}` (idempotent).            |
| `POST`  | `/notifications/read-all`  | —                 | `200 {data:{unread:0}}`.                       |

#### 6.3.14 Administration, statistiques et agrégats

| Méthode  | Chemin                           | Corps / query                                                                     | Réponse                                                                                                                                                                                                                                                          |
| -------- | -------------------------------- | --------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`    | `/admin/members`                 | `?status=&q=&page=`                                                               | `200` liste de `Member` (tous statuts).                                                                                                                                                                                                                          |
| `PATCH`  | `/admin/members/{id}`            | `{status?, role?, badges?:[code]}`                                                | `200 Member` ; `409 cannot_modify_self`, `409 cannot_modify_ellene`.                                                                                                                                                                                             |
| `GET`    | `/admin/moderation/posts`        | `?status=&category=&q=&from=&to=&page=&per_page=`                                 | `200` liste paginée filtrable de posts, avec aperçu de l'auteur. États `pending`, `published`, `hidden`, `removed` (migration 003).                                                                                                                              |
| `POST`   | `/admin/posts/{id}/moderate`     | `{action:"hide"\|"restore"\|"remove", reason}`                                    | `200 Post` ; motif obligatoire, décision journalisée dans `audit_log`.                                                                                                                                                                                           |
| `GET`    | `/admin/moderation/comments`     | `?status=&module=wall&author=&post=&q=&from=&to=&page=&per_page=`                 | `200` liste paginée des commentaires Wall avec auteur et post parent.                                                                                                                                                                                            |
| `POST`   | `/admin/comments/{id}/moderate`  | `{action:"hide"\|"restore"\|"remove", reason}`                                    | `200` statut du commentaire ; motif obligatoire, compteur du post recalculé et audit écrit dans la même transaction.                                                                                                                                             |
| `GET`    | `/admin/moderation/history`      | `?type=post\|comment&id=&page=&per_page=`                                         | `200` historique ciblé : décision, acteur, motif, états et date ; le payload d'audit brut et l'adresse IP ne sont jamais exposés.                                                                                                                                |
| `GET`    | `/admin/stats`                   | —                                                                                 | `200` compteurs (membres par rôle, posts 7 j, inscriptions Papyrus, revenus simulés).                                                                                                                                                                            |
| `POST`   | `/admin/invitations`             | `{code?, maxUses?, expiresAt?, recipientEmail?}`                                  | `201` invitation (code généré si absent ; code ciblé à usage unique et adresse imposée si destinataire fourni).                                                                                                                                                  |
| `GET`    | `/admin/invitations`             | `?page=&per_page=`                                                                | `200` invitations avec `meta.page`, `perPage`, `total` et `totalPages`.                                                                                                                                                                                          |
| `POST`   | `/admin/invitations/{id}/sent`   | —                                                                                 | `200` enregistre l'envoi externe ; `409 invitation_not_actionable` si déjà envoyé, expiré, épuisé ou révoqué.                                                                                                                                                    |
| `POST`   | `/admin/invitations/{id}/remind` | —                                                                                 | `200` incrémente et horodate la relance ; réservé aux invitations ciblées envoyées et toujours utilisables.                                                                                                                                                      |
| `DELETE` | `/admin/invitations/{id}`        | —                                                                                 | `204` révocation auditée ; `404 invitation_not_found`.                                                                                                                                                                                                           |
| `GET`    | `/admin/audit`                   | `?page=&per_page=&actor=&action=&target_type=&from=&to=` (dates UTC `YYYY-MM-DD`) | `200` entrées `{actorId, action, targetType, targetId, createdAt}` filtrées, avec pagination/compte total. Le payload brut et l'adresse IP ne sont pas exposés dans ce DTO BO.                                                                                   |
| `GET`    | `/stats`                         | —                                                                                 | `200 {members, postsThisWeek, countries, nextLiveAt}`.                                                                                                                                                                                                           |
| `GET`    | `/home`                          | —                                                                                 | `200 {stats, posts[3], announcements[2], events[3], gallery[4], premium[3]}` (agrégat d'accueil, `Cache-Control: private, max-age=30`). Les entrées `premium` ne contiennent que `id`, `title` et `cover` pour un compte non Premium (aperçu flouté côté front). |
| `GET`    | `/health`                        | —                                                                                 | `200 {status:"ok", version:"v1", time}` (aucune donnée sensible).                                                                                                                                                                                                |

### 6.4 DTO et correspondance avec `src/data/types.ts`

**Member** (`Member`) :

```json
{
  "id": "pamela",
  "displayName": "Pamela",
  "username": "pamelaloveandpeace",
  "gender": "female",
  "bio": "Night-shift nurse, day-shift Masri listener. Never misses a LIVE.",
  "country": "United States",
  "joinedAt": "2025-03-01",
  "role": "premium",
  "badges": ["early", "live_regular"],
  "cover": "/demo/event-live.jpg",
  "hue": 10,
  "postsCount": 87,
  "official": false
}
```

**Post / Comment** (`Post`, `Comment`) :

```json
{
  "id": "p1",
  "authorId": "debbie",
  "text": "Last night's live gave me chills…",
  "image": null,
  "category": "live",
  "createdAt": "2026-11-28T09:12:00Z",
  "reactions": 128,
  "reacted": true,
  "comments": [
    { "id": "c1", "authorId": "sweetystar29", "text": "Me!!", "createdAt": "2026-11-28T09:40:00Z" }
  ],
  "commentsCount": 2
}
```

> Le front doit accepter le champ additionnel `commentsCount` (la longueur de `comments` reste
> valable pour l'affichage, mais `commentsCount` couvre les commentaires non inclus dans la page).

**Event** (`EventItem`) : `attendees` ← `attendees_count`, `premiumOnly` ← `premium_only`,
`date` ← `starts_at` (ISO 8601 Z), `rsvp` (`"going"|"interested"|null`) ajouté.

**Poll** (`Poll`) :

```json
{
  "id": "o1",
  "question": "Which cover should be next on the Friday LIVE?",
  "closesAt": "2026-12-04T20:00:00Z",
  "closed": false,
  "myVote": "b",
  "options": [
    { "id": "a", "label": "A slow piano ballad", "votes": 412 },
    { "id": "b", "label": "An Arabic pop classic", "votes": 539 }
  ]
}
```

**Newsletter** (`Newsletter`) : `date` ← `published_on`, `readingMinutes`, `cover`, `authorId`,
`blocks` avec `kind`/`body` → `text`, `media_id` → `src`, `link_path` → `to` :

```json
{
  "id": "papyrus-14",
  "issue": 14,
  "title": "The Gold Standard",
  "subtitle": "A rebuilt Sanctuary…",
  "date": "2026-11-27",
  "cover": "/api/v1/media/01J8…",
  "readingMinutes": 4,
  "authorId": "ellene",
  "blocks": [
    { "kind": "intro", "text": "Welcome back to the Temple…" },
    { "kind": "list", "title": "On the calendar", "items": ["28 Nov — LIVE"] },
    { "kind": "link", "label": "Open the events calendar", "to": "/events" }
  ]
}
```

**Product** (`Product`) : `digital` ← `is_digital`, `featured` ← `is_featured`,
`image` ← URL du média.

**Purchase** (`Purchase`) : `{ "id": "h1", "label": "Premium — monthly", "amount": 9.99, "date": "2026-11-01" }`.

**Notification** (`NotificationItem`) : `text` ← `message`, `link`, `createdAt`, `read` (bool).

**Stats** : `{ "members": 20, "postsThisWeek": 888, "countries": 4, "nextLiveAt": "2026-11-28T20:00:00Z" }`.

Règles de transformation (à appliquer dans `src/lib/api/mappers.ts`, étape 12) :

| Source SQL                     | Champ JSON                                         | Remarque                                            |
| ------------------------------ | -------------------------------------------------- | --------------------------------------------------- |
| `*_count` (`reactions_count`…) | `reactions`, `commentsCount`, `attendees`, `votes` | Entiers.                                            |
| `is_*` / `*_only`              | `official`, `digital`, `featured`, `premiumOnly`   | Booléens.                                           |
| `DECIMAL`                      | `9.99`                                             | `Number(row.amount)` dans le mapper.                |
| `DATETIME`                     | `"2026-11-28T20:00:00Z"`                           | Rendu tel quel par MySQL en UTC (`Y-m-d\TH:i:s\Z`). |
| `DATE`                         | `"2026-11-27"`                                     | Inchangé.                                           |
| `media.public_id`              | `image`, `cover`, `src`                            | URL `/api/v1/media/<id>`.                           |

### 6.5 Codes d'erreur et clés i18n

| HTTP | `error.code`                                                                                         | Clé i18n à ajouter (EN/FR)               |
| ---- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| 400  | `bad_request`                                                                                        | `error.badRequest`                       |
| 401  | `unauthenticated`                                                                                    | `error.unauthenticated`                  |
| 401  | `invalid_credentials`                                                                                | `error.invalidCredentials`               |
| 403  | `forbidden`                                                                                          | `error.forbidden`                        |
| 403  | `account_suspended`                                                                                  | `error.accountSuspended`                 |
| 403  | `premium_required`                                                                                   | `error.premiumRequired`                  |
| 403  | `csrf_invalid`                                                                                       | `error.csrf`                             |
| 404  | `not_found` / `member_not_found` / `post_not_found`                                                  | `error.notFound`                         |
| 405  | `method_not_allowed`                                                                                 | `error.methodNotAllowed`                 |
| 409  | `email_taken`, `username_taken`, `already_voted`, `already_subscribed`, `cart_empty`, `out_of_stock` | `error.conflict.*`                       |
| 410  | `poll_closed`                                                                                        | `error.pollClosed`                       |
| 413  | `upload_too_large`                                                                                   | `error.uploadTooLarge`                   |
| 415  | `unsupported_media_type`                                                                             | `error.unsupportedMediaType`             |
| 422  | `validation_failed` (+ `fields`)                                                                     | `error.validation`                       |
| 422  | `invitation_invalid`, `invitation_expired`, `weak_password`, `reset_token_invalid`                   | `error.invitation.*`, `error.password.*` |
| 429  | `too_many_attempts`                                                                                  | `error.tooManyAttempts`                  |
| 500  | `server_error`                                                                                       | `error.server`                           |
| 503  | `maintenance`                                                                                        | `error.maintenance`                      |

Le front ne doit **jamais** afficher `error.message` tel quel : il traduit `error.code` via `t()`.
`error.message` reste un texte anglais de secours pour les logs et les outils.

---

## 7. Sécurité et conformité

### 7.1 Mots de passe et sessions

- **Hachage** : `PASSWORD_ARGON2ID` (disponible sur le poste : `memory_cost=65536`, `time_cost=4`,
  `threads=2`), repli `PASSWORD_BCRYPT` (`cost=12`) si argon2 manque en production.
  `password_verify()` puis `password_needs_rehash()` à chaque connexion réussie.
- **Politique** : 10 caractères minimum, 128 maximum ; refus des 1 000 mots de passe les plus
  courants (fichier statique) ; pas d'autre complexité imposée en v1.
- **Session** : 32 octets aléatoires (`random_bytes(32)`), cookie `mh_session` `HttpOnly`,
  `SameSite=Lax`, `Secure` si HTTPS ; `token_hash` SHA‑256 en base ; expiration glissante 30 jours,
  absolue 90 jours ; révocation à la déconnexion et au changement de mot de passe.
- **Réinitialisation** : jeton 32 octets, SHA‑256 en base, expiration 60 minutes, usage unique ;
  réponse toujours `202` (pas d'énumération d'e-mails).
- **Verrouillage** : 5 échecs sur 15 minutes pour un couple e-mail/IP ⇒ `429` pendant 15 minutes
  (`login_attempts`). L'IP est stockée en `VARBINARY(16)` (`inet_pton`).

### 7.2 CSRF et cookies

- Jeton CSRF de 32 octets par session, renvoyé par `/auth/me` et `/auth/login`.
- Exigé dans `X-CSRF-Token` pour toute mutation authentifiée ; comparaison `hash_equals`.
- Aucun cookie non-HttpOnly contenant un secret ; la langue vit dans `localStorage`, pas le rôle.
- `SameSite=Lax` suffit en same-origin ; en scénario B (cross-origin), basculer en
  `SameSite=None; Secure` **et** restreindre `CORS_ALLOWED_ORIGIN` à l'origine exacte du front.

### 7.3 Validation et injections

- **SQL** : uniquement des requêtes préparées PDO (`ATTR_EMULATE_PREPARES=false`), jamais de
  concaténation de valeurs ; les colonnes de tri et de filtre sont choisies dans des listes
  blanches (`['createdAt' => 'p.created_at', …]`).
- **Entrées** : `Validator` typé (string, int, bool, enum, date ISO, public_id) avec bornes
  explicites : post 1–2 000, commentaire 1–1 000, bio ≤ 280, titre ≤ 160, question ≤ 200,
  options 2–8, `per_page` 1–50, `page` ≥ 1.
- **Sorties** : JSON uniquement (`JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR`) ; aucune colonne
  HTML ; les blocs Papyrus sont rendus comme du texte par le front (déjà le cas).
- **IDOR** : toute ressource est résolue par `public_id` **et** contrôlée (auteur, destinataire,
  propriétaire) avant lecture/écriture ; jamais de confiance au `memberId` du corps de requête.

### 7.4 Uploads de fichiers

| Contrôle    | Règle                                                                                                                               |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Taille      | ≤ 1 572 864 octets (1,5 Mo), aligné sur le front ; `upload_max_filesize`/`post_max_size` ≥ 2 Mo côté PHP.                           |
| Types       | `image/jpeg`, `image/png`, `image/webp` vérifiés par `finfo` **et** ré-encodés par GD ; vidéos Premium importées par l'admin en v1. |
| Nom         | Jamais le nom d'origine : `<sha256>.<ext>` sous `storage/media/YYYY/MM/`, `storage_path` en base, `public_id` ULID pour l'URL.      |
| Métadonnées | Ré-encodage GD (supprime EXIF/GPS, corrige l'orientation), dimension max 2 560 px, qualité 82.                                      |
| Accès       | `GET /media/{id}` après session ; `Content-Disposition: inline`, `X-Content-Type-Options: nosniff`.                                 |
| Exécution   | Dossier hors webroot ; `.htaccess` de défense en profondeur (`php_flag engine off`) si un jour servi par Apache.                    |
| Quota       | 20 uploads/heure/membre ; suppression des médias non référencés > 24 h par cron.                                                    |

### 7.5 Limitation de débit

| Action                      | Limite                          | Stockage                                                           |
| --------------------------- | ------------------------------- | ------------------------------------------------------------------ |
| `POST /auth/login`          | 5 échecs / 15 min (e-mail + IP) | `login_attempts`                                                   |
| `POST /auth/register`       | 3 / heure / IP                  | `login_attempts` (type dédié) ou table `throttle` en migration 003 |
| `POST /posts`               | 20 / heure / membre             | comptage `posts` sur 1 h                                           |
| `POST /posts/{id}/comments` | 60 / heure / membre             | comptage `comments` sur 1 h                                        |
| `POST /media`               | 20 / heure / membre             | comptage `media_assets` sur 1 h                                    |
| `POST /polls/{id}/votes`    | 1 / sondage / membre            | PK `poll_votes`                                                    |
| `POST /checkout`            | 10 / heure / membre             | comptage `orders` sur 1 h                                          |

Réponse : `429` + `Retry-After` en secondes, code `too_many_attempts`.

### 7.6 En-têtes HTTP et configuration Apache

```apache
# backend/public/.htaccess (production)
Options -Indexes
RewriteEngine On
RewriteCond %{REQUEST_FILENAME} !-f
RewriteCond %{REQUEST_FILENAME} !-d
RewriteRule ^ index.php [QSA,L]

<IfModule mod_headers.c>
  Header always set X-Content-Type-Options "nosniff"
  Header always set Referrer-Policy "strict-origin-when-cross-origin"
  Header always set X-Frame-Options "DENY"
  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"
</IfModule>
```

- `display_errors=Off`, `log_errors=On`, `expose_php=Off` en production.
- `session.cookie_httponly=1`, `session.use_strict_mode=1`, `session.cookie_secure=1` (HTTPS).
- Aucun accès direct à `backend/storage`, `backend/.env`, `backend/src` (hors webroot de toute façon).
- Front : `public/robots.txt` interdit tout le site (`Disallow: /`) ; les métadonnées `noindex`
  des profils restent en place.

### 7.7 RGPD et vie privée

| Sujet                       | Mesure v1                                                                                                                                                                                                                                      |
| --------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Minimisation                | Seuls e-mail, nom affiché, pays, bio et genre (facultatif) sont collectés. Pas de téléphone, pas d'adresse.                                                                                                                                    |
| Droit d'accès / portabilité | `GET /me/export` (étape 13) : JSON des données du membre (profil, posts, commentaires, achats).                                                                                                                                                |
| Droit à l'effacement        | `DELETE /me` (étape 13) : anonymisation (`display_name='Compte supprimé'`, e-mail remplacé par un identifiant aléatoire non réversible, `status='removed'`), conservation des contenus pour l'intégrité des fils, purge des médias personnels. |
| Consentement                | Inscription Papyrus explicite (`newsletter_subscriptions`), désinscription en un clic.                                                                                                                                                         |
| Journalisation              | Aucun contenu privé dans les logs (pas de texte de post, pas d'e-mail en clair dans les erreurs).                                                                                                                                              |
| Sous-traitants              | OVH (hébergement/BDD) à mentionner dans la politique de confidentialité du site.                                                                                                                                                               |

### 7.8 Secrets, journaux et sauvegardes

- `.env` hors dépôt Git, permissions 600 en production, jamais copié dans `_docs`.
- Sauvegarde OVH : dump quotidien `mysqldump --single-transaction` + copie de `storage/media`
  (rétention 14 jours, stockage séparé), restauration testée une fois par trimestre.
- Logs applicatifs : rotation quotidienne, 30 jours de rétention, `request_id` pour corréler.
- Aucun secret dans le front : `VITE_*` ne contient que des valeurs publiques.

### 7.9 Checklist OWASP (extrait applicable)

- [x] Contrôle d'accès serveur sur chaque endpoint (ADR‑14), testé par rôle.
- [x] Requêtes préparées, listes blanches de tri/filtre.
- [x] Hachage de mot de passe fort, sessions révocables, CSRF.
- [x] Validation stricte des entrées et des uploads, ré-encodage des images.
- [x] En-têtes de sécurité, cookies durcis, erreurs sans détail en production.
- [x] Rate limiting sur connexion, contenus et uploads.
- [x] Journal d'audit pour la modération et les changements de rôle.
- [ ] Test d'intrusion externe avant ouverture publique (post‑v1).

---

## 8. Intégration front

### 8.1 Nouveau module `src/lib/api/`

```text
src/lib/api/
├─ client.ts      # fetch typé, cookies, CSRF, ApiError
├─ types.ts       # DTO de l'API (identiques à src/data/types.ts + champs additionnels)
├─ queries.ts     # clés de cache TanStack Query
├─ mappers.ts     # row/DTO → types d'affichage si nécessaire
└─ endpoints/     # auth.ts, members.ts, posts.ts, events.ts, … (fine couche par domaine)
```

Client proposé (à implémenter à l'étape 12) :

```ts
// src/lib/api/client.ts
import { APP_CONFIG } from "@/config/app";

let csrfToken = "";

export class ApiError extends Error {
  constructor(
    readonly code: string,
    readonly status: number,
    readonly fields?: Record<string, string>,
  ) {
    super(code);
  }
}

export function setCsrfToken(token: string) {
  csrfToken = token;
}

type ApiInit = Omit<RequestInit, "body"> & { json?: unknown };

export async function api<T>(path: string, { json, headers, ...rest }: ApiInit = {}): Promise<T> {
  const response = await fetch(`${APP_CONFIG.apiBaseUrl}${path}`, {
    ...rest,
    credentials: "same-origin",
    headers: {
      Accept: "application/json",
      ...(json !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}),
      ...headers,
    },
    ...(json !== undefined ? { body: JSON.stringify(json) } : {}),
  });

  const payload = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) {
    const error = payload?.error;
    throw new ApiError(error?.code ?? "server_error", response.status, error?.fields);
  }
  return (payload?.data ?? payload) as T;
}
```

- Les listes paginées utilisent `apiPage<T>(path)` qui renvoie `{ data, meta }`.
- `ApiError.code` est traduit par `t(`error.${code}`)` (repli `error.server`).
- Aucun token dans `localStorage` : le cookie est géré par le navigateur.

### 8.2 Refonte de `store.tsx` / `store-context.ts`

| Avant                                                                       | Après                                                                                                       |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `State` = posts, events, polls, cart, purchases, profils, rôles surchargés… | `SessionState` = `{ lang, member, csrfToken, unread }` uniquement.                                          |
| `update(fn)` modifie tout l'état métier                                     | `update` ne sert plus qu'à la langue et à la session (`setLang`, `setSession`, `clearSession`).             |
| `accountId` + `DEMO_ACCOUNTS` en localStorage                               | `member` chargé via `GET /auth/me` au montage ; `login()`, `logout()`, `refresh()`.                         |
| `isPremium` dérivé de `me.role` (déjà le cas)                               | Inchangé, mais `role` vient **du serveur**.                                                                 |
| `hydrated` local                                                            | `ready` = session restaurée (ou 401) : `AppShell` affiche le spinner puis redirige.                         |
| `APP_CONFIG.storageKey`                                                     | Conservé uniquement pour la langue (`mh.lang`) ; un nettoyage supprime l'ancienne clé `masri-heat-demo-v2`. |

`AppShell` :

```tsx
const { ready, me } = useStore();
const isPublic = PUBLIC.includes(pathname);
useEffect(() => {
  if (ready && !me && !isPublic) navigate({ to: "/login", replace: true });
}, [ready, me, isPublic, navigate]);
```

Les gardes d'écran (`/admin`, `/sanctuary`) restent en confort côté client **et** sont doublées par
les gardes serveur (ADR‑14).

### 8.3 Ordre de migration des écrans

| #   | Module         | Fichiers touchés                                                                                                       | Requêtes utilisées                                               | Critère de sortie                                                                    |
| --- | -------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | Session        | `src/lib/store.tsx`, `store-context.ts`, `config/app.ts`, `lib/api/client.ts`, `AppShell.tsx`, `login.tsx`, `join.tsx` | `auth/*`                                                         | Connexion/déconnexion réelles, gating par `me`, plus aucun compte de démo cliquable. |
| 2   | Annuaire       | `members.index.tsx`, `members.$id.tsx`                                                                                 | `GET /members`, `GET /members/{id}`, `PATCH /members/me`         | Recherche serveur, profil éditable persisté.                                         |
| 3   | Mur            | `wall.tsx`, `components/mh/ui.tsx` (`PostCard`)                                                                        | `GET/POST /posts`, réactions, commentaires                       | Publication + réaction + commentaire persistés ; image uploadée via `/media`.        |
| 4   | Notifications  | `notifications.tsx`, `AppShell.tsx`                                                                                    | `GET /notifications`, `POST …/read`, `read-all`                  | Badge non-lu piloté par `meta.unread`.                                               |
| 5   | Accueil        | `index.tsx`                                                                                                            | `GET /home`                                                      | Stats et blocs d'accueil servis par l'agrégat.                                       |
| 6   | Événements     | `events.tsx`                                                                                                           | `GET /events`, `PUT/DELETE …/rsvp`                               | RSVP persisté, compteur `attendees` exact.                                           |
| 7   | Oracle         | `oracle.tsx`                                                                                                           | `GET /polls`, `POST …/votes`                                     | Vote unique, résultats et `myVote` serveur.                                          |
| 8   | Espace Ellene  | `ellene.tsx`                                                                                                           | `GET /announcements`                                             | Annonces et médias servis par l'API.                                                 |
| 9   | Papyrus        | `newsletters.index.tsx`, `newsletters.$id.tsx`, `components/mh/newsletter.tsx`                                         | `GET /newsletters`, `GET …/{id}`, `PUT/DELETE …/subscription`    | Blocs rendus depuis la base, abonnement persistant.                                  |
| 10  | Galerie        | `gallery.tsx`                                                                                                          | `GET /gallery`, `GET /gallery/collections`                       | Collections et filtres serveur.                                                      |
| 11  | Sanctuaire     | `sanctuary.tsx`                                                                                                        | `GET /premium-items`                                             | 403 `premium_required` géré proprement (écran de verrouillage).                      |
| 12  | Boutique       | `shop.tsx`                                                                                                             | `GET /products`, `cart/*`, `POST /checkout`                      | Panier persistant, commande créée, historique mis à jour.                            |
| 13  | Membership     | `membership.tsx`                                                                                                       | `GET /plans`, `GET/POST/DELETE /subscriptions`, `GET /purchases` | Abonnement réel (simulé) + rôle `premium` recalculé.                                 |
| 14  | Administration | `admin.tsx`                                                                                                            | `admin/*`                                                        | Modération, statuts et création d'événements/sondages persistés.                     |
| 15  | Nettoyage      | `src/data/mock.ts`, `src/lib/store.tsx`                                                                                | —                                                                | Aucun import de `mock.ts` hors tests ; `mock.ts` supprimé ou réduit aux visuels.     |

Chaque étape se termine par `npm run lint`, `npm run test` et une recette manuelle de l'écran
concerné (section 11). Tant que `dataSource = "mock"`, les écrans non migrés continuent de
fonctionner sur les données locales.

### 8.4 i18n : clés à ajouter (EN et FR, miroir obligatoire)

| Clé                        | EN                                   | FR                                       |
| -------------------------- | ------------------------------------ | ---------------------------------------- |
| `common.loading`           | Loading…                             | Chargement…                              |
| `common.retry`             | Try again                            | Réessayer                                |
| `error.unauthenticated`    | Please sign in again.                | Veuillez vous reconnecter.               |
| `error.invalidCredentials` | Wrong email or password.             | E-mail ou mot de passe incorrect.        |
| `error.accountSuspended`   | This account is suspended.           | Ce compte est suspendu.                  |
| `error.premiumRequired`    | Premium members only.                | Réservé aux membres Premium.             |
| `error.csrf`               | Your session expired, please retry.  | Session expirée, veuillez réessayer.     |
| `error.notFound`           | This content no longer exists.       | Ce contenu n'existe plus.                |
| `error.validation`         | Please check the highlighted fields. | Vérifiez les champs signalés.            |
| `error.tooManyAttempts`    | Too many attempts, try later.        | Trop de tentatives, réessayez plus tard. |
| `error.uploadTooLarge`     | Image too large (1.5 MB max).        | Image trop lourde (1,5 Mo max).          |
| `error.server`             | Something went wrong on our side.    | Une erreur est survenue de notre côté.   |
| `join.password`            | Password                             | Mot de passe                             |
| `join.passwordConfirm`     | Confirm password                     | Confirmer le mot de passe                |
| `join.passwordMismatch`    | Passwords do not match.              | Les mots de passe ne correspondent pas.  |

`fr.ts` doit refléter chaque clé (règle du projet). Les messages restent volontairement courts.

### 8.5 Retrait de la démo

La suppression de `src/data/mock.ts` n'est autorisée que lorsque **toutes** les conditions suivantes
sont vraies :

1. `APP_CONFIG.dataSource` vaut `"api"` par défaut et plus aucun écran n'importe `mock.ts`.
2. `grep -r "from \"@/data/mock\"" src` ne renvoie plus rien (hors tests éventuels).
3. Les seeds contiennent tout le contenu nécessaire (`backend/bin/seed-demo.php` exécuté).
4. Les tests Vitest passent sans données locales (`npm run test`).
5. La recette complète (section 11.2) est verte sur la base de dev.

`src/data/images.ts` (imports d'assets front) peut rester pour les pages statiques hors API.

---

## 9. Plan d'exécution, étape par étape

Règle de progression : **une étape = un commit**, critères d'acceptation vérifiés avant de passer à
la suivante. Aucune étape ne démarre un serveur de dev dans un terminal d'agent ; l'API de dev est
lancée avec le serveur PHP dédié (port 8189) et le serveur Vite de l'utilisateur reste sur 5188.

### 9.1 Vue d'ensemble

| Étape | Objectif                                                     | Dépend de | Estimation |
| ----- | ------------------------------------------------------------ | --------- | ---------- |
| 0     | Cadrer et valider ce PA                                      | —         | 0,5 j      |
| 1     | Créer la base `ellene_masri_heat` et importer schéma + seeds | 0         | 0,5 j      |
| 2     | Squelette API PHP (routeur, PDO, erreurs, `/health`)         | 1         | 1 j        |
| 3     | Authentification : invitations, sessions, CSRF, rate limit   | 2         | 1,5 j      |
| 4     | Médias privés + seeder de démonstration                      | 3         | 1 j        |
| 5     | Annuaire et profils                                          | 3         | 0,5 j      |
| 6     | Mur : posts, réactions, commentaires                         | 4, 5      | 1,5 j      |
| 7     | Notifications                                                | 6         | 0,5 j      |
| 8     | Événements, Oracle, annonces                                 | 5         | 1,5 j      |
| 9     | Papyrus, galerie, sanctuaire                                 | 4, 6      | 1,5 j      |
| 10    | Boutique, abonnements, historique                            | 5, 9      | 2 j        |
| 11    | Administration, statistiques, audit                          | 6, 8      | 1 j        |
| 12    | Bascule du front (session puis modules)                      | 3 → 11    | 5 j        |
| 13    | Durcissement, déploiement OVH, sauvegardes                   | toutes    | 1,5 j      |
| —     | **Total**                                                    | —         | **≈ 20 j** |

### 9.2 Étape 0 — Cadrage (terminée avec ce document)

- **Livrables** : ce PA, `001-schema.sql`, `002-seed-core.sql`.
- **Critères** : décisions relues et acceptées ; environnement constaté et documenté.
- **Point de sortie** : accord explicite pour appliquer l'étape 1 (création de la base).

### 9.3 Étape 1 — Base de données locale

**Livrables** : base `ellene_masri_heat` créée, `schema_migrations` = 2 lignes, 20 comptes de démo.

```powershell
# 1. Créer la base (une seule fois)
& 'C:\xampp\mysql\bin\mysql.exe' -u root -e "CREATE DATABASE ellene_masri_heat CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"

# 2. Importer le schéma puis les seeds (noter les slashs avant dans 'source')
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat -e "source C:/xampp/htdocs/web-am/dev.tad/Other Sites/Artistes/Ellene/masri-heat/_docs/sql/001-schema.sql"
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat -e "source C:/xampp/htdocs/web-am/dev.tad/Other Sites/Artistes/Ellene/masri-heat/_docs/sql/002-seed-core.sql"

# 3. Vérifier
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat -e "SELECT COUNT(*) AS tables FROM information_schema.tables WHERE table_schema='ellene_masri_heat' AND table_type='BASE TABLE'; SELECT COUNT(*) AS members FROM members; SELECT COUNT(*) AS migrations FROM schema_migrations;"
```

**Attendu** : `tables = 37`, `members = 20`, `migrations = 2`, aucune erreur SQL.

**Détails d'exécution** :

1. Copier les 9 visuels de `src/assets/*.jpg` vers `public/demo/` avec les noms utilisés par les
   seeds (`ellene-stage.jpg`, `event-live.jpg`, `sanctuary.jpg`, `temple-hero.jpg`,
   `art-anubis.jpg`, `art-pyramid-city.jpg`, `art-queen.jpg`, `art-scarab.jpg`, `shop-merch.jpg`).
   Cette copie sert aux couvertures de membres (`members.cover_url`) et de secours ; le seeder les
   importera également dans `media_assets` pour les contenus éditoriaux (voir §9.6).
2. Contrôler les contraintes : `SELECT COUNT(*) FROM information_schema.table_constraints WHERE
table_schema='ellene_masri_heat' AND constraint_type='CHECK';` → **20**.
3. Vérifier un compte : `SELECT public_id, role, is_official FROM members WHERE public_id IN
('ellene','tyson');`.
4. Ne rien lancer d'autre : pas de serveur (ni Vite, ni Apache, ni PHP).

**Risques** : mot de passe root MySQL non vide sur une autre machine → adapter `-p` ; jeu de
caractères du client (`--default-character-set=utf8mb4`) si des accents s'affichent mal.

### 9.4 Étape 2 — Squelette de l'API

**Livrables** : `backend/` (bootstrap, autoloader, `Connection`, `Router`, `Request`, `Response`,
`ErrorHandler`, `routes/api.php`, `public/index.php`, `public/router.php`, `.env.example`),
endpoint `GET /api/v1/health`.

**Actions** :

1. `bootstrap.php` : chargement de `.env` (parseur maison), `spl_autoload_register`, timezone UTC,
   `set_error_handler`/`set_exception_handler` vers `ErrorHandler`.
2. `Connection::pdo()` : DSN `mysql:host=…;port=…;dbname=…;charset=utf8mb4`,
   `ERRMODE_EXCEPTION`, `ATTR_EMULATE_PREPARES=false`, `SET time_zone='+00:00'`.
3. `Router` : table `[méthode, motif, handler, garde]`, paramètres `{id}`, 404/405 JSON.
4. `Response::json()` + `Response::error()` avec en-têtes `X-Request-Id`,
   `X-Content-Type-Options`, `Referrer-Policy`.
5. `ErrorHandler` : en `local`, message et trace ; en `production`, `server_error` + log.
6. Route `/health` (sans session) et `/` → 404 documenté.

**Critères d'acceptation** :

```powershell
& 'C:\xampp\php\php.exe' -l backend\public\index.php
& 'C:\xampp\php\php.exe' -l backend\src\Http\Router.php
# Démarrage manuel du serveur d'API (jamais 5188, jamais 80)
Start-Process -FilePath 'C:\xampp\php\php.exe' -ArgumentList '-S','127.0.0.1:8189','-t','backend/public','backend/public/router.php' -WindowStyle Hidden
Invoke-RestMethod http://127.0.0.1:8189/api/v1/health
```

Sur cette machine, `8099` est dans la plage Windows réservée `8089–8188` ; la recette a été
validée sur le port libre `8189`. Sur une autre machine, choisir un port libre hors des plages
exclues par Windows.

Réponse attendue : `{"data":{"status":"ok","version":"v1","time":"…Z"}}`, code 200 ; une route
inconnue renvoie `404` avec `error.code = not_found`.

### 9.5 Étape 3 — Authentification et sessions

**Livrables** : `src/Auth/{Passwords,Sessions,Csrf,RateLimiter}.php`,
`src/Http/Controllers/AuthController.php`, routes `auth/*`, `src/Http/Guard.php`.

**Actions** :

1. `Passwords` : `hash()` (argon2id si disponible, sinon bcrypt cost 12), `verify()`,
   `needsRehash()`.
2. `Sessions::create()` : token 32 octets, `token_hash`, `csrf_token`, `expires_at` (+30 j),
   cookie `mh_session` (`HttpOnly`, `SameSite=Lax`, `Secure` selon `APP_URL`).
3. `Sessions::current()` : lookup par hash, refus si expiré/révoqué, mise à jour `last_seen_at`.
4. `RateLimiter::login()` : 5 échecs/15 min par e-mail **et** par IP → `429`.
5. `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`.
6. `POST /auth/invitation/verify` : code insensible à la casse, `revoked_at`/`expires_at`/`max_uses`
   vérifiés ; une invitation ciblée révèle au détenteur du code l’adresse e-mail qu’elle impose.
7. `POST /auth/register` : transaction (création membre + `invitation_uses` + incrément
   `uses_count`), génération du `username` (slug du nom, suffixe numérique si collision), session
   immédiate. Une invitation liée à une adresse n'accepte que cette adresse. Après inscription,
   seuls les comptes actifs Admin/Artiste reçoivent la notification `member_joined`.
8. `PATCH /auth/password` (session courante) et `POST /auth/password/forgot|reset` (jeton en base ;
   en v1 le jeton est journalisé faute de transport e-mail).
9. `Csrf` : en-tête obligatoire sur mutation, `403 csrf_invalid` sinon.
10. Politique des mots de passe : fichier statique avec les 1 000 mots de passe les plus courants ;
    refus à l'inscription, au changement et à la réinitialisation (§7.1).
11. Gestion Admin/Artiste des invitations : assignation à une adresse e-mail, usage unique,
    expiration, révocation, activation et comptes activés visibles, horodatage d'envoi et relances
    suivies avec audit. En l'absence de transport SMTP (MAIL_TRANSPORT=null), le BO copie le lien ou
    le texte de relance et l'opérateur confirme l'envoi externe ; aucun e-mail n'est prétendu envoyé.

**Critères d'acceptation** :

```powershell
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$login = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8189/api/v1/auth/login' `
  -WebSession $session -ContentType 'application/json' `
  -Body '{"email":"tyson@masri-heat.test","password":"Masri2026!"}'
$login.data.member.role            # attendu : admin
$login.data.csrfToken.Length       # attendu : 64
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/auth/me' -WebSession $session
```

Vérifier aussi : `401 unauthenticated` sans cookie ; `401 invalid_credentials` avec un mauvais mot
de passe ; `429 too_many_attempts` après 5 échecs ; `403 csrf_invalid` sur un `POST /posts` sans
`X-CSRF-Token` (une fois l'étape 6 faite).

### 9.6 Étape 4 — Médias privés et contenu de démonstration

**Livrables** : `src/Media/{Storage,ImageProcessor}.php`,
`src/Http/Controllers/MediaController.php`, `bin/import-mock.php`, `bin/seed-demo.php`.

**Actions** :

1. `Storage::store()` : validation `finfo`, limite `MAX_UPLOAD_BYTES`, nom = `sha256`, écriture
   sous `storage/media/YYYY/MM/`, insertion `media_assets`, retour `public_id`.
2. `ImageProcessor` : `imagecreatefromstring` + `imagejpeg/webp` (ré-encodage, EXIF supprimé),
   dimensions max 2 560 px.
3. `GET /media/{id}` : contrôle de session, `ETag` (`checksum`), `Content-Type` exact, streaming
   par blocs de 64 Ko.
4. `bin/import-mock.php` : lit `src/data/mock.ts` (exécuté une fois via `vite-node`/`tsx` ou copie
   JSON manuelle) et écrit `backend/storage/seed/mock.json`.
5. Importer les 9 visuels de `public/demo/` dans `media_assets` (`owner_id` = `ellene`,
   `storage_path = demo/<fichier>`) et les référencer dans les contenus de démo : posts avec image,
   annonces, événements, œuvres, contenus Premium, produits, couvertures et blocs `image` de
   Papyrus. Sans cela, le CHECK `ck_nl_blocks_image` refuse les blocs image.
6. `bin/seed-demo.php` : insère posts, commentaires, annonces, événements, sondages/options,
   œuvres, contenus Premium, produits, 4 éditions Papyrus + blocs, notifications. Script
   idempotent (`--fresh` supprime d'abord le contenu de démo, jamais les membres).

**Critères d'acceptation** :

```powershell
# curl.exe est présent sur Windows 10/11 ; réutiliser le cookie jar issu de l'étape 3
curl.exe -s -c cookies.txt -b cookies.txt -H "X-CSRF-Token: $($login.data.csrfToken)" `
  -F "file=@src/assets/art-anubis.jpg" http://127.0.0.1:8189/api/v1/media
# attendu : 201 + {id, url, mime:"image/jpeg", width, height, size}

& 'C:\xampp\php\php.exe' backend\bin\import-mock.php
& 'C:\xampp\php\php.exe' backend\bin\seed-demo.php --fresh
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat -e "SELECT (SELECT COUNT(*) FROM posts) posts, (SELECT COUNT(*) FROM events) events, (SELECT COUNT(*) FROM polls) polls, (SELECT COUNT(*) FROM newsletters) nl, (SELECT COUNT(*) FROM newsletter_blocks) nl_blocks, (SELECT COUNT(*) FROM products) products, (SELECT COUNT(*) FROM notifications) notifs;"
```

Attendu : 6 posts, 6 commentaires, 4 annonces, 5 événements, 4 sondages, 12 options, 8 œuvres,
6 contenus Premium, 8 produits, 4 newsletters, 40 blocs, 9 notifications et 9 médias de démo.
`GET /media/<id>` sans cookie → `401` ; avec cookie → image et ETag ; même `If-None-Match` → `304`.

### 9.7 Étape 5 — Annuaire et profils

**Livrables** : `src/Domain/Members.php`, `src/Http/Controllers/MemberController.php`.

**Actions** :

1. `GET /members` : filtres `q` (display_name/username/country), page/per_page, exclusion
   `status <> 'active'`, agrégation des badges (`GROUP_CONCAT` trié) et `postsCount`
   (`COUNT(posts)` publiés).
2. `GET /members/{id}` : par `public_id` ou `username`, 404 sinon.
3. `PATCH /members/me` : champs autorisés uniquement, normalisation `username` (regex
   `^[a-z0-9._-]{3,30}$`), unicité, `bio` ≤ 280, `coverMediaId` vérifié comme média existant.
4. Mapper `Member` (section 6.4) avec `cover` → URL média ou `/demo/…`.

**Critères d'acceptation** :

```powershell
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/members?q=pamela' -WebSession $session
Invoke-RestMethod -Method Patch -Uri 'http://127.0.0.1:8189/api/v1/members/me' -WebSession $session `
  -Headers @{ 'X-CSRF-Token' = $login.data.csrfToken } -ContentType 'application/json' `
  -Body '{"bio":"Night-shift nurse, day-shift Masri listener."}'
```

Attendu : un seul membre retourné pour `pamela`, `badges = ["early","live_regular"]`,
`postsCount` cohérent ; la bio est persistée (relire `GET /members/pamela`) ; `409 username_taken`
si l'on tente le `username` d'un autre membre.

### 9.8 Étape 6 — Mur : posts, réactions, commentaires

**Livrables** : `Domain/{Posts,Reactions,Comments}.php`, `PostController`, `CommentController`.

**Actions** :

1. `GET /posts` : requête de la section 5.6 + commentaires en une seconde requête (plafond 20 par
   post), tri `created_at DESC`, filtre catégorie, auteur, pagination.
2. `POST /posts` : validation (`text` 1–2 000, catégorie), `mediaId` optionnel appartenant au
   membre, insertion avec `status='published'`, compteurs à 0.
3. `POST|DELETE /posts/{id}/reactions` : `INSERT IGNORE` / `DELETE`, puis
   `UPDATE posts SET reactions_count = (SELECT COUNT(*) …)` dans la même transaction ; réponse
   `{reactions, reacted}`.
4. `POST /posts/{id}/comments` : insertion + `comments_count` incrémenté dans la transaction ;
   refus si post supprimé.
5. `DELETE /posts/{id}` et `/comments/{id}` : auteur ou admin ; `status='removed'`, `removed_at`,
   `removed_by` ; les compteurs sont recalculés.
6. Limites de débit (20 posts/h, 60 commentaires/h).

**Critères d'acceptation** :

```powershell
$headers = @{ 'X-CSRF-Token' = $login.data.csrfToken }
$post = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8189/api/v1/posts' -WebSession $session `
  -Headers $headers -ContentType 'application/json' `
  -Body '{"text":"Premier post persistant","category":"discussion"}'
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8189/api/v1/posts/$($post.data.id)/reactions" -WebSession $session -Headers $headers
Invoke-RestMethod -Method Post -Uri "http://127.0.0.1:8189/api/v1/posts/$($post.data.id)/comments" -WebSession $session `
  -Headers $headers -ContentType 'application/json' -Body '{"text":"Bienvenue !"}'
```

Attendu : `reactions = 1` après la réaction (et non 2 si on rejoue), commentaire visible dans
`GET /posts?category=discussion`, `commentsCount = 1`, suppression réservée à l'auteur/admin (`403`
avec un autre compte).

### 9.9 Étape 7 — Notifications

**Livrables** : `Domain/Notifications.php`, `NotificationController`, branchements dans les
services de l'étape 6.

**Actions** :

1. `Notifications::pushMany()` : insertion en lot, jamais vers l'auteur de l'action, message formaté
   côté serveur (ex. « Ronald commented on Debbie's post »).
2. Déclencheurs : commentaire → auteur du post ; réaction → auteur du post ; annonce publiée → tous
   les membres actifs ; contenu Premium publié → membres `premium` ; événement créé → tous.
3. `GET /notifications` (filtre `unread=1`, pagination), `POST /{id}/read`,
   `POST /read-all` ; `meta.unread` et `unreadNotifications` dans `/auth/me`.
4. Purge des notifications lues > 12 mois : validée en recette ; commande de production
   `bin/cron.php` à livrer à l'étape 13.

**Critères d'acceptation** :

```powershell
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/notifications' -WebSession $session
# Se connecter avec le compte auteur du post commenté et vérifier :
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/notifications?unread=1' -WebSession $authorSession
```

Attendu : une notification de type `comment` avec `link = "/wall"` pour l'auteur, aucune pour
l'auteur du commentaire ; `read-all` remet `meta.unread` à 0.

### 9.10 Étape 8 — Événements, Oracle, annonces

**Livrables** : `Domain/{Events,Polls,Announcements}.php` et leurs contrôleurs.

**Actions** :

1. `GET /events` : tri `starts_at`, filtres `from`/`to`/`kind`, `rsvp` du membre (jointure
   `event_rsvps`), `attendees` = `attendees_count`.
2. `PUT /events/{id}/rsvp` : upsert ; `premiumOnly` ⇒ `403 premium_required` pour un `member` ;
   recalcul de `attendees_count` (seuls les `going`).
3. CRUD admin `events` (création, modification, annulation) avec entrée `audit_log`.
4. `GET /polls` : requête 5.6 ; `closed` calculé (`status` **ou** `closes_at`) ;
   `POST /{id}/votes` : insertion `poll_votes` + incrément `votes_count` en transaction ;
   `409 already_voted`, `410 poll_closed`.
5. CRUD admin `polls` (2 à 8 options, clôture manuelle).
6. `GET /announcements` + CRUD réservé au rôle `ellene` ; publication ⇒ notification globale.

**Critères d'acceptation** :

```powershell
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/events' -WebSession $session
Invoke-RestMethod -Method Put -Uri 'http://127.0.0.1:8189/api/v1/events/demo-e1/rsvp' -WebSession $session `
  -Headers $headers -ContentType 'application/json' -Body '{"status":"going"}'
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8189/api/v1/polls/demo-o1/votes' -WebSession $session `
  -Headers $headers -ContentType 'application/json' -Body '{"optionId":"b"}'
```

Attendu : `attendees` +1 au premier RSVP, stable au second ; `myVote = "b"` ; second vote →
`409 already_voted` ; sondage clos → `410 poll_closed` ; un `member` sur un événement
`premiumOnly` → `403 premium_required` ; un `member` qui appelle `POST /events` → `403 forbidden`.

**Recette du 29/11/2026** : syntaxe PHP de tous les fichiers backend et `git diff --check` valides.
Sur le serveur temporaire `8189` : lectures événements/sondages/annonces conformes aux seeds ;
création et annulation d'événement avec audit ; RSVP d'un membre simple stable à `attendees = 1`
au second appel ; membre refusé pour la création (`403`) et le RSVP Premium (`403`) ; vote `b`
persisté, second vote `409`, sondage clos manuellement ou par date `410` ; création/mise à jour/
archivage d'annonce Ellene, notification globale unique même après mise à jour. Les enregistrements
temporaires, leurs notifications/audits, les sessions de recette et leurs tentatives de connexion
ont été nettoyés ; le RSVP accidentel de recette sur `demo-e3` a été supprimé et son compteur
restauré à `286`. Le serveur API de recette a été arrêté ; Vite `5188` est resté intact.

### 9.11 Étape 9 — Papyrus, galerie, sanctuaire

**Livrables** : `Domain/{Newsletters,Gallery,Premium}.php` et leurs contrôleurs.

**Actions** :

1. `GET /newsletters` : éditions publiées, `meta.subscribers` (inscriptions actives) ;
   `GET /newsletters/{id}` : blocs triés par `position`, mappés vers l'union discriminée du front.
2. `POST|PATCH /newsletters` (rôle `ellene`) : validation par type de bloc (`body` requis,
   `mediaId` requis pour `image`, `items` non vide pour `list`, `to` dans la liste blanche) ;
   remplacement des blocs dans une transaction (`DELETE` puis `INSERT` ordonné).
3. `PUT|DELETE /newsletters/subscription` : upsert par `member_id`, `unsubscribed_at` pour le
   désabonnement (jamais de suppression de ligne).
4. `GET /gallery` + `GET /gallery/collections` ; `POST /gallery` (membre) ; suppression
   auteur/admin (soft delete).
5. `GET /premium-items` derrière `requirePremium()` ; `assetUrl` fourni uniquement aux ayants droit.

**Critères d'acceptation** :

```powershell
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/newsletters' -WebSession $session
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/newsletters/demo-papyrus-14' -WebSession $session
Invoke-RestMethod -Method Put -Uri 'http://127.0.0.1:8189/api/v1/newsletters/subscription' -WebSession $session -Headers $headers
```

Attendu : 4 éditions, blocs dans l'ordre (`intro` en premier), `blocks[].kind` conformes,
`subscribed = true` puis `false` après `DELETE` ; un membre simple sur `/premium-items` reçoit
`403 premium_required` ; un bloc `image` sans `mediaId` est refusé (`422 validation_failed`).

**Recette du 29/11/2026** : lectures HTTP : 4 éditions, 10 abonnés actifs, édition `demo-papyrus-14`
avec 13 blocs (`intro` en tête), 8 œuvres galerie et 3 collections. Édition temporaire créée,
consultée, passée en brouillon puis republiée ; bloc image sans `mediaId` refusé en 422. Inscription
Swatta répétée sans doublon, désinscription idempotente ; compteur restauré à 10. Œuvre temporaire
créée ; suppression par non-auteur refusée 403, par Ellene réussie 204. Compte `member` refusé sur
`/premium-items` et sur l'URL directe d'un asset Premium (403) ; compte `premium` reçoit les six
contenus et ouvre l'asset (200). L'asset seedé a été restauré à `NULL`. Éditions, œuvre, audit,
abonnement temporaire, sessions et tentatives de recette nettoyés. Lint PHP et `git diff --check`
valides ; API temporaire arrêtée, Vite `5188` laissé intact.

### 9.12 Étape 10 — Boutique, abonnements, historique

**Livrables** : `Domain/{Shop,Billing}.php`, `ShopController`, `BillingController`.

**Actions** :

1. `GET /products` (filtres catégorie/featured, seuls les `active`), `GET /products/{id}`.
2. Panier : `GET /cart`, `POST /cart/items` (upsert quantité), `PATCH`, `DELETE`, `DELETE /cart`.
3. `POST /checkout` : transaction avec `SELECT … FOR UPDATE` sur les lignes du panier ;
   vérification stock (produits physiques), calcul des totaux côté serveur (jamais depuis le client),
   création `orders` + `order_items` (instantanés), `payments` (`provider='manual'`,
   `succeeded`), lignes `purchases`, vidage du panier ; réponse `{order, purchases}`.
   `Idempotency-Key` : si la clé a déjà produit une commande, renvoyer la même réponse (table
   `orders.provider_ref` = clé).
4. `GET /orders`, `GET /orders/{id}` (propriétaire ou admin).
5. `GET /plans`, `POST /subscriptions` (une seule active par membre, `409 already_subscribed`),
   `DELETE /subscriptions/me` (`cancel_at_period_end=1`), `GET /subscriptions/me`.
6. `Billing::syncRole()` après chaque création/annulation/expiration : `role` recalculé, ligne
   `purchases` d'abonnement ajoutée à chaque période facturée.
7. `GET /purchases` trié par `occurred_on DESC`.

**Critères d'acceptation** :

```powershell
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8189/api/v1/cart/items' -WebSession $session `
  -Headers $headers -ContentType 'application/json' -Body '{"productId":"demo-pr1","quantity":1}'
$order = Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8189/api/v1/checkout' -WebSession $session `
  -Headers ($headers + @{ 'Idempotency-Key' = 'test-checkout-1' }) -ContentType 'application/json' -Body '{}'
Invoke-RestMethod -Method Post -Uri 'http://127.0.0.1:8189/api/v1/subscriptions' -WebSession $session `
  -Headers $headers -ContentType 'application/json' -Body '{"planCode":"monthly"}'
```

Attendu : commande `paid` avec `total = 79.00`, 1 ligne `order_items` et 1 ligne `purchases` ;
panier vide après checkout ; rejouer la même `Idempotency-Key` ne crée pas de doublon ; après
souscription, `GET /auth/me` renvoie `role = "premium"` et `GET /purchases` contient la ligne
d'abonnement ; `DELETE /subscriptions/me` renvoie `cancelAtPeriodEnd = true` et conserve l'accès
jusqu'à `currentPeriodEnd`.

**Recette HTTP du 29/11/2026** : catalogue `demo-pr1` (79,00 USD) et plans lus ; Swatta a ajouté le
produit, payé une commande (`paid`, total 79,00, un instantané et un achat), puis rejoué la clé
`qa-step10-20261129-checkout` sans doublon ; panier vide. Souscription mensuelle créée, rôle lu en
`premium`, achat d'abonnement visible, seconde souscription refusée en 409 ; annulation programmée
et accès courant conservé jusqu'au 29/12/2026. La recette a révélé puis corrigé les paramètres PDO
nommés répétés dans l'INSERT de commande. Commande, abonnement, paiements, achats, panier de test,
sessions et tentatives de connexion créés pour la recette ont été supprimés ; rôle de Swatta restauré
à `member`. Le code de démonstration préfixe les identifiants backend par `demo-`, d'où `demo-pr1`.
Lint PHP et `git diff --check` validés ; le serveur temporaire sur `8189` a été arrêté ; Vite n'a pas
été redémarré.

### 9.13 Étape 11 — Administration, statistiques, audit

**Livrables** : `Domain/{Admin,Stats}.php`, `AdminController`, `StatsController`.

**Actions** :

1. `GET /admin/members` (tous statuts) ; `PATCH /admin/members/{id}` : `status`, `role`, `badges`
   (remplacement complet de `member_badges`), refus de modifier soi-même et le compte `ellene`.
2. `GET /admin/moderation/posts` + `POST /admin/posts/{id}/moderate` (`approve`/`remove`),
   journalisation systématique dans `audit_log` (acteur, cible, payload, IP).
3. `POST /admin/invitations` (code généré `XXXX-XXXX` si absent), liste et révocation.
4. `GET /admin/stats` : membres par rôle/statut, posts 7 jours, inscriptions Papyrus, commandes et
   revenus simulés du mois.
5. `GET /stats` et `GET /home` (agrégat décrit en 6.3.14), avec cache privé 30 s.

**Critères d'acceptation** :

```powershell
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/admin/members?status=active' -WebSession $session
Invoke-RestMethod -Method Patch -Uri 'http://127.0.0.1:8189/api/v1/admin/members/moha' -WebSession $session `
  -Headers $headers -ContentType 'application/json' -Body '{"status":"suspended"}'
Invoke-RestMethod 'http://127.0.0.1:8189/api/v1/stats' -WebSession $session
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat -e "SELECT action, target_type, target_id FROM audit_log ORDER BY id DESC LIMIT 3;"
```

Attendu : `moha` passe `suspended` (et disparaît de l'annuaire, ne peut plus se connecter) ;
`audit_log` contient `member.suspend` ; `/stats` renvoie les 4 champs attendus ; un `member` sur
`/admin/members` reçoit `403 forbidden`.

| Action | État     | Livrable                                                                                                                                   |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| 1/5    | **FAIT** | Liste admin de tous statuts, mise à jour status/rôle/badges, refus auto-édition et protection Ellene ; révocation des sessions suspendues. |
| 2/5    | **FAIT** | File de modération, décisions approve/remove et journal avec acteur, cible, motif et IP.                                                   |
| 3/5    | **FAIT** | Création d'invitations avec code fourni ou généré, liste et révocation auditées.                                                           |
| 4/5    | **FAIT** | Statistiques d'administration : rôles/statuts, activité, abonnés Papyrus et revenus simulés.                                               |
| 5/5    | **FAIT** | `/stats`, agrégat `/home`, aperçu Premium filtré par rôle et cache privé de 30 s.                                                          |

**Recette HTTP du 29/11/2026** : `/admin/members`, `/admin/stats`, `/admin/moderation/posts`,
`/admin/invitations`, `/admin/audit`, `/stats` et `/home` répondent comme attendu ; cache privé
30 secondes et agrégat de 3 posts / 2 annonces / 3 événements / 4 œuvres / 3 contenus Premium.
Un rôle `member` reçoit 403 ; auto-modification et modification d'Ellene refusées en 409 ; Moha
suspendu disparaît de l'annuaire et la connexion échoue en 403, puis son état initial est restauré.
L'affectation puis le remplacement des badges, les deux actions de modération, la génération et la
révocation d'une invitation sont validés. Posts, invitation, journaux, sessions et tentatives de QA
ont été nettoyés. Lint PHP et `git diff --check` validés ; l'API temporaire arrêtée, Vite intact.

### 9.14 Étape 12 — Bascule du front

**Livrables** : `src/lib/api/*`, `store.tsx` réduit à la session, `vite.config.ts` (proxy), écrans
migrés, clés i18n ajoutées.

**Sous-étapes** :

1. **Proxy de dev** — ajouter dans `vite.config.ts`, sans toucher au reste :

   ```ts
   server: {
     host: "127.0.0.1",
     port: DEV_PORT,
     strictPort: true,
     allowedHosts: [".ngrok-free.dev", ".ngrok-free.app"],
     proxy: {
       // L'API PHP tourne sur le serveur intégré, jamais sur 5188.
       "/api": { target: "http://127.0.0.1:8189", changeOrigin: false },
     },
   },
   ```

2. **Commutateur** — `APP_CONFIG.dataSource = import.meta.env.VITE_DATA_SOURCE ?? "api"`.
   `.env.local` fixe `VITE_DATA_SOURCE=api` pour le développement local ; le mode API est désormais
   le défaut après la bascule du front. Les fixtures de `mock.ts` ne sont plus consommées par les écrans.
3. **Session** — `store.tsx` : `GET /auth/me` au montage, `login/logout`, `setCsrfToken`,
   suppression de `DEMO_ACCOUNTS` de `login.tsx` (les boutons de démo disparaissent).
4. **Formulaires** — `/login` appelle `POST /auth/login` ; `/join` ajoute mot de passe + confirmation,
   appelle `POST /auth/invitation/verify` puis `POST /auth/register`.
5. **Modules** — appliquer l'ordre du tableau 8.3 (annuaire → mur → notifications → accueil →
   événements → oracle → Ellene → Papyrus → galerie → sanctuaire → boutique → membership → admin).
6. **Nettoyage** — retirer les imports de `mock.ts`, les types devenus inutiles dans
   `store-context.ts`, et l'ancienne clé localStorage (`masri-heat-demo-v2`).
7. **i18n** — ajouter les clés de la section 8.4 dans `en.ts` **et** `fr.ts`.

**Critères d'acceptation** :

```powershell
npm run lint
npm run test
# vérifier qu'aucun écran ne dépend encore de mock.ts
Select-String -Path 'src\**\*.tsx','src\**\*.ts' -Pattern '@/data/mock'
Get-NetTCPConnection -LocalPort 5188 -State Listen   # le serveur de l'utilisateur reste seul
```

Recette manuelle (navigateur, serveur Vite de l'utilisateur) : connexion, publication sur le mur,
réaction, commentaire, RSVP, vote, abonnement Papyrus, ajout au panier + checkout, changement de
profil, modération admin. Chaque action doit survivre à un rechargement et à un second navigateur.

| Action | État     | Livrable                                                                                                                                                                                               |
| ------ | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1/8    | **FAIT** | Proxy Vite `/api` vers `127.0.0.1:8189`, sans modifier le port 5188 ni `strictPort`.                                                                                                                   |
| 2/8    | **FAIT** | Commutateur de source API et configuration locale `.env.local` ; front configuré en mode API.                                                                                                          |
| 3/8    | **FAIT** | Session API au montage, login/logout, cookies et jeton CSRF.                                                                                                                                           |
| 4/8    | **FAIT** | Formulaires login/join raccordés à l'API, avec mot de passe et confirmation d'inscription.                                                                                                             |
| 5/8    | **FAIT** | Modules front raccordés aux endpoints API, de l'annuaire et du mur à l'administration.                                                                                                                 |
| 6/8    | **FAIT** | Imports mock et persistance de démonstration retirés ; données en mémoire, langue conservée.                                                                                                           |
| 7/8    | **FAIT** | Clés i18n ajoutées dans `en.ts` et `fr.ts` ; le type `TranslationKey` garantit leur miroir.                                                                                                            |
| 8/8    | **FAIT** | Recette HTTP et navigateur terminée : scénarios principaux, erreurs invitation, session membre, accès Premium/admin et persistance multi-session vérifiés ; fixtures de recette conservées pour le BO. |

**Contrôles du 30/11/2026** : `npm run lint`, `npm run build`, `npm run test` (2 tests),
`npx tsc --noEmit`, `git diff --check` et syntaxe PHP des fichiers modifiés réussis. Aucune
référence/import vers `src/data/mock.ts` dans les écrans. Après démarrage de l'API depuis
l'environnement Windows local par Cline, la preview Vite `5188` et l'API `8189` répondent dans
Chrome. Parcours déjà observés : connexion admin, accueil, annuaire (20 membres), espace Ellene,
événements, Papyrus (lecture, abonnement/désabonnement et blocs), galerie, Sanctuaire, Oracle
(vote), boutique (panier et checkout simulé), historique d'achat, profil (modification puis
restauration), administration (liste et modération), notifications. L'invitation invalide est
refusée, l'invitation valide est acceptée et crée un compte membre connecté ; ce compte est refusé
sur `/admin` et voit le contenu Premium verrouillé. Une anomalie Papyrus où les blocs n'étaient pas
chargés a été corrigée dans `store.tsx`. Le post/commentaires/réaction, le vote, le RSVP, l'achat,
Papyrus et les données de la page d'accueil ont été confirmés depuis une seconde session/recharge.
Les données de recette sont conservées à la demande de l'utilisateur pour la recette du back-office.

**Fixtures QA conservées dans `ellene_masri_heat` (créées le 30/11/2026) :** membre Tyson `id=2` ;
post `id=42` (`01M8MZ5MGZDFS1GY5SF1VNWHM2`) avec commentaires `id=81,82` et réaction `(post_id=42,
member_id=2)` ; vote `(poll_id=2, member_id=2, option_id=5)` ; commande `id=2` avec `order_items.id=2`,
`payments.id=3`, `purchases.id=5` ; panier vide `carts.id=2`. Le RSVP Tyson initial `(event_id=2,
member_id=2)` a été retiré et le compteur seedé restauré. Le compte QA
recette supplémentaire créé par le formulaire d'inscription avec l'invitation `HEAT-2026` :
`qa-bo-20261130@masri-heat.test` (mot de passe de recette communiqué dans le chat, à conserver
uniquement jusqu'à la fin des essais BO), avec RSVP `going` sur `demo-e2` (compteur affiché 413).
L'inspection Cline était en lecture seule ; aucune
suppression SQL n'a été effectuée.

### 9.15 Étape 13 — Durcissement, déploiement OVH, exploitation

**Livrables** : `backend/public/.htaccess`, `.htaccess` front, `bin/cron-maintenance.php` (nom de repli de `cron.php`, bloqué par Avast), procédure de
sauvegarde/restauration, endpoints `GET /me/export` et `DELETE /me`.

**Actions (5/10 terminées ; actions 6 à 10 reportées après le BO)** :

1. **FAIT — action 1/10.** Ajout de `backend/public/.htaccess` (désactivation de l'indexation,
   routage vers `index.php`, en-têtes de sécurité) et `.user.ini` (erreurs non affichées, logs,
   signature PHP désactivée, cookies HttpOnly/strict/Secure). Vérification via PHP CLI avec ce
   fichier de configuration : `display_errors` Off, `log_errors` On, `expose_php` Off et trois
   paramètres de session conformes. Le serveur intégré PHP n'applique pas `.htaccess`/`.user.ini` ;
   la vérification HTTP Apache reste à faire sur l'hébergement de recette.
2. **FAIT — action 2/10.** Ajout de `.htaccess` à la racine du front : le fallback SPA exclut `/api/` et sert `/_shell.html`, l'indexation des répertoires est désactivée, et CSS/JavaScript/WOFF2 ont une expiration d'un an. Les en-têtes `nosniff`, `Referrer-Policy` et `X-Frame-Options` sont définis. Le routage Apache devra être vérifié sur l'hébergement de recette.
3. **FAIT — action 3/10.** La logique de maintenance est dans `src/Domain/Maintenance.php` et `php -l` passe : expiration des abonnements avec recalcul de rôle, notifications lues de plus de 12 mois, tentatives de login de plus de 30 jours, médias orphelins référencés nulle part avec une grâce de 30 jours. Le lanceur CLI est livré sous `backend/bin/cron-maintenance.php` (garde `PHP_SAPI === 'cli'`, chargement de `bootstrap.php`, `Maintenance::run()`, résultat JSON sur `STDOUT`, code de sortie 1 sur erreur) et `php -l` passe. Le chemin `backend/bin/cron.php` reste refusé par Avast (`IDP.Generic` en quarantaine depuis le 29/11/2026 22:02) : renommer dès qu'une exception Avast est ajoutée. Aucune exécution sur la base pendant cette étape.
4. **FAIT — action 4/10.** Routes `GET /api/v1/me/export` (export JSON du profil, contenus, interactions, médias et historique de facturation sans secrets) et `DELETE /api/v1/me` (session active, CSRF et confirmation du mot de passe). La suppression anonymise le compte, révoque les sessions, annule les abonnements actifs, retire les interactions personnelles, corrige les compteurs RSVP/votes et purge les médias personnels ; commandes, achats et contenus restent rattachés au compte anonymisé. Les médias utilisés par Papyrus sont conservés et détachés de leur propriétaire afin de préserver les éditions. Syntaxe PHP vérifiée ; la recette HTTP de suppression doit employer un compte jetable et ne doit pas supprimer les fixtures QA.
5. **FAIT — action 5/10.** Le builder `scripts/build-production-package.ps1` prépare `www/`, `backend/` privé et `sql/`, génère le point d'entrée PHP sous `www/api/`, et refuse d'embarquer `backend/.env`. Le build TanStack SPA produit la coquille statique `dist/client/_shell.html`, servie par le fallback Apache. **Cause racine du pré-rendu** : `spa.enabled` force `prerender.enabled` et ajoute la page `/` avec `outputPath: /_shell.html` ; le pré-rendu démarre un `vite preview` éphémère dont le middleware importe le bundle serveur en reconstruisant son nom (`getServerOutputDirectory(config) + basename(input) + '.js'`, extension `.js` codée en dur dans `@tanstack/start-plugin-core`). Avec le plugin `nitro()` (monté seulement pour `command === 'build'`), le bundle SSR est émis dans `.output/server` (`index.mjs`, `_ssr/*.mjs`) et `dist/server/server.js` n'existe pas : l'import lève `ERR_MODULE_NOT_FOUND`, la requête `/` répond 500 et le pré-rendu abandonne (0 page). L'`EACCES`/HTTP 500 noté le 30/11/2026 était donc le symptôme aval de ce module manquant, pas un blocage du bac à sable ; le bug est upstream (TanStack/router#8118, nitrojs/nitro#3741). Correctif retenu : `nitro()` retiré de `vite.config.ts` (aucun serveur Node en production sur OVH), sorties Vite par défaut `dist/client` + `dist/server`, et `$buildOutput` du builder pointé sur `dist/client`. Vérifications du 30/11/2026 : `npm run build` réussit, écrit `dist/client/_shell.html` (4 086 octets, référence `/assets/styles-zhnMjWxD.css`) et le paquet `_build/ovh-package/` contient `www/_shell.html`, `www/assets/…`, `www/api/index.php`, `www/api/.htaccess`, `www/api/.user.ini`, `www/.htaccess`, `backend/{src,routes,resources,bootstrap.php,bin,storage/seed/mock.json}`, `sql/001-schema.sql`, `sql/002-seed-core.sql` et `README.txt`, sans aucun fichier `.env` ; `_build/` est ajouté aux ignores ESLint/Prettier pour que `npm run lint` n'analyse pas les bundles du paquet (`npm run lint` : exit 0, 3 309 classes Tailwind vérifiées, `npx tsc --noEmit` et `npm run test` : 2 tests réussis). Aucun déploiement n'a été tenté ; les fichiers produits ne sont pas commités.

   Cible de déploiement (contenu du paquet `_build/ovh-package/`) :

   ```text
   /home/<compte>/masri-heat/backend/     # src, storage, .env, bin (hors www)
   /home/<compte>/www/
   ├─ _shell.html, assets/…               # build front (dist/client)
   ├─ demo/…                              # visuels de démonstration
   ├─ api/index.php + .htaccess           # backend/public
   └─ .htaccess                           # fallback SPA + cache des assets
   ```

   `www/api/index.php` fait `require __DIR__ . '/../../../masri-heat/backend/bootstrap.php';`
   (chemin à ajuster selon le compte OVH) puis délègue au front controller.

6. **REPORTÉE — action 6/10.** Après les étapes BO 14 à 20 et sur go dédié : créer la base et l'utilisateur MySQL dédié sur OVH, importer `001` puis `002`, puis exécuter
   `seed-demo.php` **uniquement sur l'environnement de recette**.
7. **REPORTÉE — action 7/10.** Programmer `php backend/bin/cron-maintenance.php` toutes les heures (cron OVH) — chemin de repli
   tant que `cron.php` est bloqué par Avast : expiration des abonnements, purge notifications/tentatives/médias orphelins.
8. **REPORTÉE — action 8/10.** Mettre en place la sauvegarde quotidienne (`mysqldump` + `storage/media`) et tester une
   restauration.
9. **REPORTÉE — action 9/10.** Activer HTTPS, vérifier les cookies `Secure`, désactiver l'accès direct à `backend`.
10. **REPORTÉE — action 10/10.** Après la recette complète du BO et sur go dédié : recette finale sur l'environnement OVH (section 11.2), puis retrait des comptes de démo non
    nécessaires et changement de leurs mots de passe.

**Critères de sortie (go/no-go)** :

- `GET https://<domaine>/api/v1/health` → `200`.
- Connexion, publication, réaction, vote, abonnement et achat fonctionnent sur OVH.
- Aucune erreur `500` dans les logs sur 24 h de recette.
- Sauvegarde restaurée avec succès sur une base jetable.
- `404`/`401`/`403` conformes ; aucun endpoint de démo accessible sans session.

## 9.16 Étapes 14 à 20 — compléter le BO avant OVH

**Ajout à la demande de l'utilisateur après le plan initial :** ces sept étapes contiennent maintenant 22 actions.
Elles couvrent l'accès selon le rang, la modération de l'ensemble du contenu, la boutique et les fonctions
déjà planifiées. Les actions OVH 6 à 10 de l'étape 13 restent reportées jusqu'à leur achèvement et un go dédié.
Conserver les fixtures QA locales pendant leur recette.

### Étape 14 — Membres, rôles, badges et droits (4 actions)

1. **FAIT — action 1/4.** Matrice des droits actualisée à la demande de l'utilisateur :
   `admin` (Tys8n) a l'administration complète ; `ellene` (Ellene) gère le contenu éditorial et la modération des
   posts/commentaires, les invitations, événements/sondages, la boutique, la consultation des statistiques/audits métier et les accès de base
   (statut/badges des membres non-staff). Admin peut attribuer/révoquer le rôle `admin` d'un autre compte ; Ellene peut promouvoir un compte non-staff en `admin`, sans modifier ni rétrograder un compte staff. Aucun ne peut modifier son propre rôle/statut ;
   le compte Ellene est protégé. `premium` et `member` n'ont aucun accès BO. Le rôle `premium` découle d'un
   abonnement actif, sans attribution manuelle dans l'écran des membres ; Premium n'accorde aucun pouvoir de gestion.
2. **FAIT — action 2/4.** Matrice appliquée côté API : seuls les admins modifient/démote les rôles staff ; l'Artiste peut uniquement promouvoir un compte non-staff en Admin ;
   les comptes Ellene et le compte de l'acteur sont protégés ; le rôle Premium est refusé en attribution manuelle
   et une souscription active bloque sa rétrogradation. Les changements de rôle/statut/badges restent audités.
   La route `GET /admin/badges` fournit le catalogue issu de la base.
3. **FAIT — action 3/4.** Le BO propose l'édition du rôle (Admin ; promotion vers Admin par Ellene), des badges et du statut ; Ellene
   ne voit que ses pouvoirs autorisés, les comptes staff et le compte courant n'ont pas de contrôles éditables.
   Les statuts suspendu/retiré sont distingués et réactivables ; erreurs traduites EN/FR.
4. **FAIT — action 4/4.** Recette complète API/UI : 29 contrôles API réussis pour anonyme, `admin`, `ellene`,
   `premium` et `member` ; écran vérifié par navigateur pour les quatre rôles authentifiés. Auto-modification,
   protection Ellene, refus de gestion staff par l'Artiste, refus d'attribution manuelle Premium, blocage de
   rétrogradation d'une abonnée et CSRF vérifiés. Build, lint, TypeScript, 2 tests, PHP lint et `git diff --check`
   réussis. Onze sessions de recette ont été déconnectées ; les données membres/rôles/badges/abonnements/contenus
   et l'audit sont restés inchangés. API `8189` PID 29844 et Vite `5188` PID 16808 sont restés actifs et intacts.

### Étape 15 — Invitations (1 action)

1. **FAIT — action 1/1.** BO de consultation/création/révocation et route API paginée livrés. Recette finale via
   formulaire réel : code personnalisé `QA15-FNL2`, 2 usages, date envoyée avec millisecondes acceptée, affichage
   actif puis révocation confirmée. Permissions Admin/Artiste, refus Premium/membre, CSRF, pagination API et
   affichage UI vérifiés ; seeds inchangés. Les fixtures QA `QA15-XXXX` (id 5) et `QA15-FNL2` (id 6) sont
   révoquées et conservées avec leurs deux entrées d'audit chacune.

### Étape 16 — Audit et statistiques (2 actions)

1. **FAIT — action 1/2.** Onglet Audit, filtres acteur/action/type de cible/plage UTC, pagination, états vide/erreur
   et permissions validés en UI/API (30 contrôles de l'étape). Réponse sans payload brut ni adresse IP.
2. **FAIT — action 2/2.** Statistiques lues sur `/admin/stats`, chargement/erreur/vide validés. Défaut de reprise
   après panne réseau corrigé : bouton « Réessayer », remise à zéro de l'erreur au chargement et nouvel appel au
   changement de langue. Re-recette réussie sans rechargement de `/admin` : après clic sur Réessayer et après
   changement de langue, les cartes `7`, `10`, `1`, `12,00 $US` réapparaissent. Build, lint (3 514 classes),
   TypeScript, 2 tests et `git diff --check` réussis ; données métier inchangées.

### Étape 17 — Modération des posts et commentaires (4 actions)

1. **FAIT — action 1/4.** Politique : statuts `pending`, `published` (visible/restauré), `hidden` (masqué) et
   `removed` (retiré logiquement) ; chaque décision BO exige un motif et crée une entrée d'audit avec acteur,
   état précédent, nouvel état et motif. Masquage/restauration sont réversibles ; aucune suppression physique
   n'est exposée dans le BO. Les données actuelles n'ont qu'une famille de commentaires : `comments` du Wall ;
   Papyrus ne contient pas de commentaires. La migration additive `_docs/sql/003-moderation-states.sql` élargit
   les ENUM de posts/commentaires sans modifier les lignes existantes. La règle d'accès aux rôles est celle
   précisée à l'étape 14 : Admin gère les rôles staff ; Ellene peut promouvoir les comptes non-staff en Admin.
2. **FAIT — action 2/4.** API/BO des posts : liste paginée filtrable par état/catégorie/texte-auteur/période,
   aperçu du post/auteur, actions masquer/restaurer/retirer avec motif obligatoire et historique consultable ;
   builder de paquet aligné pour inclure la migration 003.
3. **FAIT — action 3/4.** Vue globale paginée des commentaires Wall, filtrable par auteur, post ou
   catégorie, période et état ; montrer le post parent, fournir son lien de contexte et permettre de consulter
   l'historique des décisions. Les commentaires d'autres modules n'existent pas dans le schéma actuel ; toute
   nouvelle famille devra être ajoutée à ce registre global.
4. **FAIT — action 4/4.** Migration `003` appliquée sur `ellene_masri_heat` le 30/11/2026 : `schema_migrations`
   passe à 3 lignes, les ENUM `posts.status` et `comments.status` acceptent `hidden`, et les 7 posts / 8 commentaires
   existants restent inchangés. Recette via l'origine Vite (proxy API) : droits Admin et Artiste (lecture des files,
   modération), promotion d'un compte QA `member` vers `admin` par Ellene puis protection du compte staff, rétablissement
   par Admin ; refus `403` des appels directs pour `premium`/`member` ; CSRF absent/invalide, motif absent/vide/trop long
   et action inconnue rejetés (`403`/`422`) ; filtres état/catégorie/auteur/post/période, pagination et plages invalides
   vérifiés ; masquage/retrait/restauration d'un post et de deux commentaires, compteurs et affichage front recalculés,
   historique et audit filtrable sans payload/IP ; aucune route de suppression définitive. Rôles, statuts et contenus QA
   restaurés à l'identique, entrées d'audit conservées (24 lignes, dont 14 créées par la recette). Écart : la tentative de
   rétrogradation du compte promu par Ellene répond `staff_member_protected` (et non `role_change_forbidden`), comportement
   attendu puisque le compte est devenu staff. Le mot de passe du compte QA n'étant pas connu, l'accès effectif du compte
   promu a été vérifié via une session de recette dédiée, révoquée ensuite, sans modification du mot de passe. Les textes
   des fixtures QA créées à l'étape 12 contiennent un mojibake UTF-8 préexistant, laissé inchangé. Contrôle visuel complémentaire dans la preview locale authentifiée : matrice des droits/statuts dans Membres et panneau Modération > Commentaires avec les 8 lignes chargées, motifs, historiques, contexte et liens ; aucune action n'a été exécutée durant ce contrôle.

### Étape 18 — Gestion des événements et sondages (3 actions)

1. **FAIT — action 1/3.** BO événements : édition partielle via `PATCH`, annulation via `DELETE` et confirmation
   utilisateur. La route exige `admin`/`ellene` et CSRF ; l'annulation met `status=cancelled`, masque l'événement du
   flux public, préserve les RSVP et écrit `event.cancel` dans l'audit. Le parseur de date accepte la précision ISO
   milliseconde émise par `Date.toISOString()` et normalise au format seconde de la base.
2. **FAIT — action 2/3.** BO sondages : édition question/date/options, fermeture, retrait confirmé et affichage des
   totaux de votes. Les options sont verrouillées dans le formulaire après le premier vote ; le serveur conserve son
   refus `409 poll_has_votes`. Le retrait `DELETE` est protégé par rôle/CSRF, audité et supprime le sondage avec ses
   votes/options en cascade.
3. **FAIT — action 3/3.** Recette API et preview : admin autorisé ; membre refusé (`403`) ; mutations sans CSRF
   refusées (`403`). Événement QA créé, modifié et annulé (`201/200/204`), RSVP going et compteur `1` confirmés avant
   et après modification ; événement absent du flux public après annulation. Contrôle SQL : statut `cancelled`,
   `attendees_count=1`, une ligne RSVP `going` préservée ; audits `event.create`, `event.update`, `event.cancel`
   présents. Sondage QA créé, options modifiées avant vote, vote compté (`1`), remplacement des options après vote
   rejeté (`409 poll_has_votes`), fermeture visible au GET puis retrait `204` ; audit `poll.create/update/close/delete`
   présent et sondage QA absent après retrait. Session recette admin et membre déconnectées ; les deux sessions de la
   tentative de recette précédente (rejetée avant insertion à cause des millisecondes) révoquées précisément. La preview
   authentifiée confirme les contrôles d'édition/annulation, compteurs et options verrouillées ; aucune mutation par
   navigateur. Les contenus seedés n'ont pas changé. Vite `5188` PID `16808`, API `8189` PID `29844`, MariaDB `3306`
   PID `10344` inchangés. `npm run lint`, `npx tsc --noEmit`, `npm run test` (2 tests), PHP lint ciblé,
   `git diff --check` et `npm run build` avec pré-rendu `/` réussis ; le build a requis l'accès loopback pour son port
   temporaire après un refus `EACCES` du bac à sable.

### Étape 19 — Boutique : catalogue et commandes (4 actions)

1. **FAIT — action 1/4.** Matrice de gestion définie : `admin` et `ellene` peuvent consulter tous les produits et commandes,
   créer/modifier/activer/archiver des produits, gérer leurs prix/stock et faire progresser la préparation ; les autres rôles
   ne voient que leur propre historique de commandes. Aucun rôle BO ne modifie les articles/prix d'une commande existante,
   son statut de paiement, ni n'effectue paiement/remboursement. Les catégories restent `apparel`, `jewelry`, `music`,
   `digital`; devise v1 `USD` seulement. Une fiche `digital` exige `digital=true` et stock nul ; une fiche physique exige
   `digital=false`, stock entier non négatif ou nul (illimité). Les états produit sont `draft`, `active`, `archived` ;
   l'archivage est réversible et conserve les snapshots de commande. Le statut de paiement `orders.status` reste intact ;
   une migration additive séparera la logistique : `unfulfilled → processing → shipped → completed`, avec passage direct
   `unfulfilled → completed` possible, `shipped` réservé à une commande contenant un article physique, aucun retour arrière.
   Seules les commandes payées (`paid`, simulation locale existante) peuvent être préparées ; les états `pending`, `refunded`
   et `cancelled` restent non modifiables depuis ce BO.
2. **FAIT — action 2/4.** API d'administration pour lister, créer, modifier et changer l'état des produits, lister
   les commandes et avancer leur préparation ; droits serveur Admin/Ellene, validation, CSRF et audit. Migration
   additive `004-order-fulfillment.sql` appliquée à la base locale après sauvegarde, sans toucher à `orders.status`.
3. **FAIT — action 3/4.** Onglet Boutique au BO, bilingue FR/EN : formulaire produit, image, catégorie, prix USD,
   stock, mise en avant, état, filtres catalogue et états de commande ; détail des articles, statut de paiement
   distinct de la préparation et commandes filtrables.
4. **FAIT — action 4/4.** Recette locale : anonyme 401, membre 403, Admin et Ellene 200 ; mutation sans CSRF 403,
   données physiques/numériques incohérentes 422, transitions invalides et stock nul contrôlés ; création/édition,
   visibilité publique, archivage/restauration, panier, checkout simulé et transitions
   `unfulfilled → processing → shipped → completed` conformes. La commande seedée et les autres produits
   préexistants sont inchangés. Le produit QA est archivé et la commande QA conservée pour les prochains essais BO.
   Lint, TypeScript, 2 tests, PHP lint, `git diff --check` et build/pré-rendu réussis.

### Étape 20 — Tarifs Premium (4 actions)

1. **FAIT — action 1/4.** Un changement de tarif vaut pour les nouvelles souscriptions uniquement. Une souscription
   active conserve le montant/devise de son démarrage, son échéance et les instantanés paiement/achat ; aucune
   réécriture rétroactive. Il n'y a pas de renouvellement automatique en v1 ; tout futur renouvellement nécessitera
   une décision séparée. Le champ courant `subscription_plans.amount` ne suffit pas pour garantir cet effet : le prix
   et la devise initiaux devront être figés sur la souscription et utilisés pour son affichage.
2. **FAIT — action 2/4.** API Admin/Ellene `GET /admin/plans` et `PATCH /admin/plans/{code}` avec CSRF,
   montant strictement positif, USD, intervalle `month|year`, état actif et audit avant/après. Migration additive
   `005-subscription-price-snapshot.sql` appliquée après sauvegarde ; montant/devise ajoutés à `subscriptions`,
   existants backfillés par paiements/achats lorsque disponibles, sinon par leur plan actuel. Les nouvelles
   souscriptions snapshotent la valeur du plan ; `/subscriptions/me` et l'export de compte utilisent ce snapshot.
3. **FAIT — action 3/4.** Onglet Tarifs Premium au BO avec consultation/édition, état actif, devise et périodicité ;
   page Membership affiche les tarifs actifs depuis `/plans`, masque les formules inactives et explique que le prix
   affiché est celui des nouvelles souscriptions. Textes FR/EN alignés ; renouvellement automatique explicitement
   absent en v1.
4. **FAIT — action 4/4.** Recette complète : anonyme 401, membre 403, Admin et Ellene autorisés ; mutation sans CSRF
   403, données invalides 422 ; plan inactif caché dans `/plans` et souscription refusée 404. Tarif annuel
   temporairement porté à 89.01 USD : Tyson est resté à 89.00 ; la nouvelle souscription simulée Swatta a fixé
   89.01 et a gardé son snapshot après retour du plan à 89.00. Le test QA a été expiré, achat/paiement QA conservés
   et rôle membre restauré. Tarif mensuel revenu à 9.99 USD ; paiements/achats et abonnements actifs préexistants
   inchangés. Lint, TypeScript, 2 tests, PHP lint, `git diff --check` et build/pré-rendu réussis.

**Sortie des étapes 14–20 :** interfaces BO présentes, routes autorisées côté serveur, recettes des rôles et des
parcours persistants passées ; fixtures QA conservées. À cette condition seulement, reprendre l'étape 13 action 6/10.

### Étape 21 — Stabilisation du démarrage local (ajout après le plan initial, 1 action)

1. **FAIT — action 1/1.** Le 01/12/2026, le lanceur a démarré PHP après vérification PDO. La santé répond 200 en direct et via Vite. Une seconde exécution a réutilisé le PID 1488. Le lanceur exige
   une connexion PDO fonctionnelle
   à `ellene_masri_heat`, refuse un port `8189` occupé par un processus
   inattendu, réutilise l'API PHP attendue si elle est déjà saine, sinon lance une unique instance détachée,
   attend `/api/v1/health` et revérifie PDO. Il ne démarre ni n'arrête MySQL, ne touche pas à Vite `5188`
   et ne termine aucun processus. Journaux locaux ignorés par Git : `.api-server.out.log` et
   `.api-server.err.log`. Démarrage quotidien : démarrer MySQL dans XAMPP puis lancer `npm run dev:bg`. Cette commande prépare aussi l’API lorsque Vite tourne déjà et valide la réponse HTTP via 5188. Le double-clic sur `dev.cmd` passe par le prérequis API de `npm run dev`.

**Limite :** cette étape évite le refus de connexion causé par une API PHP oubliée après le démarrage de MySQL.
Elle ne prévient pas une corruption des fichiers MariaDB. La corruption de `mysql.db` constatée le
30/11/2026 a été réparée après sauvegarde froide dans `D:\bak-mysql-data-20261130-1644` ; sa cause
récurrente reste à établir. Arrêter MySQL proprement depuis XAMPP avant d'éteindre Windows.

---

### Étape 22 — Annuaire Members : filtres, tri et favoris (ajout à la demande, 4 actions)

1. **FAIT — action 1/4.** Ordre par défaut : membre connecté toujours en première carte et mis en évidence ; puis Artiste ; puis comptes Admin ; puis favoris ; enfin les autres membres. Les filtres s'appliquent immédiatement côté page. Le membre connecté reste épinglé ; Artiste/Admin apparaissent dans le résultat s'ils correspondent aux critères.
2. **FAIT — action 2/4.** API de favoris `PUT|DELETE /members/{id}/favorite`, session active et CSRF obligatoires, refus de l'auto-favori, DTO `isFavorite` propre au membre connecté. Migration additive `006-member-favorites.sql` avec clés étrangères en cascade et unicité par couple de membres, incluse dans le paquet et appliquée à `ellene_masri_heat` après sauvegarde temporaire.
3. **FAIT — action 3/4.** Page bilingue : onglets Tout le monde/Favoris/Femmes/Hommes/Non renseigné, filtres combinables rôle/pays/badge, tri nom A–Z/plus anciens/plus récents/plus actifs, chargement de toutes les pages API et compteurs mis à jour en temps réel. Repères visuels distincts pour soi, Ellene et les Admins. L'étoile favorite demande confirmation via la modale partagée avant chaque ajout/retrait. Les filtres de statut suspendu/retiré ne sont pas exposés dans cet annuaire : `GET /members` ne renvoie que les comptes actifs ; ces statuts sont réservés au BO.
4. **FAIT — action 4/4.** Recette sur la preview : 19 membres actifs listés ; Women 12, Men 7, Non renseigné 2, France 3, badge Moderator 2, tri ancienneté/nouveauté/activité observé. L'ordre connecté → artiste/admin → favoris → autres est confirmé ; l'utilisateur connecté reste épinglé sous les filtres. Ajout du favori QA avec la modale, remontée après l'Admin et persistance après rechargement ; retrait avec confirmation. Table `member_favorites` revenue à 0 ligne ; comptes 21, posts 7, commentaires 8 et audit 46 identiques avant/après ; migrations `001`–`006`. Après recette, une capture a révélé qu'un Admin favori apparaissait deux fois ; correction du classement en groupes mutuellement exclusifs et dédoublonnage des données par ID. Vérification navigateur : Tyson apparaît une seule fois après Artiste, en tête du groupe Admin. `npm run lint`, `npx tsc --noEmit`, PHP lint des deux fichiers concernés et `git diff --check` réussis pour la recette initiale ; nouvelle validation statique effectuée après le correctif (détaillée dans l'historique 4.7). Aucune suite automatisée n'a été exécutée. Vite/API/MariaDB laissés actifs.

### Étape 23 — Édition mutualisée des membres et surclassement Premium Ellene (ajout à la demande, 5 actions)

1. **FAIT — action 1/5.** PA mis à jour sur GO du 01/12/2026. Décisions : le compte officiel Ellene reste protégé et son rôle n'est jamais attribuable ; Visitor reste le visiteur anonyme ; Member est sélectionnable selon les droits actuels ; Premium reste contrôlé par abonnement, avec un surclassement manuel distinct sans expiration, que seule Ellene peut accorder ou révoquer. Le surclassement ne change aucune facture/souscription, est visible comme origine séparée dans le BO, et chaque attribution/retrait est audité.
2. **FAIT — action 2/5.** Migration additive `007-member-premium-overrides.sql` incluse au paquet et appliquée localement après sauvegarde ; API `GET /admin/members/{id}` et `PATCH /admin/members/{id}` avec bio et surclassement ; contrôle serveur Admin/Artiste, CSRF, journal d'audit, et intégration de l'override à la synchronisation du rôle par abonnement.
3. **FAIT — action 3/5.** Modale commune `MemberEditDialog`, identifiant nom/pseudo/ID ; bio et badges accessibles depuis les fiches de membres par Admin/Artiste ; mêmes champs disponibles dans Admin/Members ; édition du profil personnel conservée séparément. Chaque enregistrement passe par confirmation partagée.
4. **FAIT — action 4/5.** « Access » devient « Edit » dans Admin/Members. Modale avec rôle Member/Admin lorsque permis, statut, bio, badges, origine de Premium et commande de surclassement réservée à Ellene ; Ellene est verrouillé et non attribuable. Textes EN/FR et matrice des droits alignés ; modales avec croix/Echap et clic extérieur bloqué.
5. **FAIT — action 5/5.** Clôture confirmée par l’utilisateur. Migration 007 appliquée. Ellene peut accorder et retirer le cadeau Premium, Admin reçoit un refus 403. La recette QA en transaction annulée a confirmé le cumul avec un abonnement et le maintien de la couverture restante au retrait du cadeau ou à l’expiration de la période payée. Les six modifications de rôle effectuées par l’utilisateur sont intentionnelles.

### Étape 24 — Profil personnel

1. Droits : seul le propriétaire modifie sa bio via son profil.
2. API et migration locale 008 : avatar, bannière et pays enregistrés sur le membre connecté.
3. Éditeur FR/EN : aperçu du cadrage et zoom, avatar 512 × 512, bannière 1 500 × 450.
4. **FAIT — action 4/4.** Profil accepté par l’utilisateur. Il reporte à plus tard la vérification mobile du cadrage, de l’annulation et de la persistance après reconnexion.

### Étape 25 — Pastilles par rubrique (3 actions)

1. Identifier les notifications personnelles par destination, les événements futurs sans réponse, les votes ouverts, le panier, les abonnements en retard et les files du BO.
2. Afficher les compteurs positifs dans les menus et dans les onglets Modération et Boutique du BO. Les tâches staff sont calculées uniquement pour Admin et Ellene. Les compteurs suivent les rechargements de données après action.
3. Contrôles effectués : TypeScript, lint, syntaxe PHP et calcul en lecture seule pour les quatre rôles. Action 3/3 clôturée sur retour utilisateur.

**Reprise hors production.** Étapes 23, 24 et 25 terminées sur décision de l’utilisateur. Étape 21 terminée. Demande à reprendre : procédure de changement d’adresse e-mail de connexion (transport e-mail désactivé en v1). Les actions OVH de l’étape 13 attendent un accord distinct.

### Étape 26 — Pages de secours

1. Un modèle FR/EN avec motif de temple, code et action de récupération selon la situation.
2. Raccordement du routeur, du rendu serveur, de l’initialisation des données, de la connexion et de l’inscription. Les refus normaux du formulaire conservent leurs messages contextuels.
3. Le postbuild écrit les pages autonomes dans dist/client/errors et insère le repli pour un module client indisponible. Le paquet doit être régénéré avant OVH. Lors de la recette hébergée, contrôler les statuts Apache, le rendu sur téléphone et les erreurs éventuellement produites en amont par l’hébergeur.

## 10. Environnement : XAMPP local et production OVH

### 10.1 Pré-requis constatés et commandes

| Élément      | Chemin / valeur                                        | Remarque                                                              |
| ------------ | ------------------------------------------------------ | --------------------------------------------------------------------- |
| PHP CLI      | `C:\xampp\php\php.exe` (8.2.12)                        | `php` n'est pas dans le `PATH` du poste : utiliser le chemin complet. |
| MySQL CLI    | `C:\xampp\mysql\bin\mysql.exe` (MariaDB 10.4.32)       | Idem, chemin complet.                                                 |
| MySQL server | `127.0.0.1:3306`, utilisateur `root` sans mot de passe | Ne pas toucher aux bases existantes.                                  |
| API de dev   | `http://127.0.0.1:8189`                                | Serveur intégré PHP, hors du pool de terminaux Vite.                  |
| Front de dev | `http://127.0.0.1:5188`                                | Serveur de l'utilisateur : **ne jamais le tuer ni le relancer**.      |
| Apache XAMPP | port `80`                                              | Non utilisé par l'API en dev.                                         |

**Démarrer ou vérifier l'API (après le démarrage de MySQL dans XAMPP) :**

```powershell
npm run api:dev:bg
```

Le lanceur refuse de démarrer si la base `ellene_masri_heat` n'est pas joignable ; il contrôle aussi le
processus déjà présent sur `8189` pour éviter un doublon. Il ne démarre pas MySQL : lancer celui-ci dans
XAMPP d'abord. Pour Vite, conserver `npm run dev:bg` conformément à `AGENTS.md`.

**Arrêter l'API :**

```powershell
Stop-Process -Id (Get-NetTCPConnection -LocalPort 8189 -State Listen).OwningProcess
```

**Vérifier les ports :**

```powershell
Get-NetTCPConnection -LocalPort 5188,8189,3306 -State Listen |
  Select-Object LocalPort, OwningProcess
```

Seuls `5188` (Vite), `3306` (MySQL) et `8189` (API) doivent apparaître. `8080`/`80` appartiennent à
XAMPP : ne pas les réutiliser.

### 10.2 Création de la base et import

```powershell
& 'C:\xampp\mysql\bin\mysql.exe' -u root -e "CREATE DATABASE ellene_masri_heat CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat -e "source C:/…/masri-heat/_docs/sql/001-schema.sql"
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat -e "source C:/…/masri-heat/_docs/sql/002-seed-core.sql"
```

- `source` exige des **slashes** (`/`) et un chemin sans guillemets internes.
- Le nom de la base n'est pas codé dans les scripts : on peut importer dans `ellene_masri_heat_check` pour
  tester, puis supprimer cette base.
- Vérification : 37 tables, 20 membres, 2 migrations (section 5.7).

### 10.3 Sauvegarde et restauration locales

```powershell
# Sauvegarde
& 'C:\xampp\mysql\bin\mysqldump.exe' -u root --single-transaction --routines ellene_masri_heat > backup-masri-heat.sql

# Restauration dans une base jetable
& 'C:\xampp\mysql\bin\mysql.exe' -u root -e "CREATE DATABASE ellene_masri_heat_restore CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;"
& 'C:\xampp\mysql\bin\mysql.exe' -u root ellene_masri_heat_restore -e "source C:/…/backup-masri-heat.sql"
& 'C:\xampp\mysql\bin\mysql.exe' -u root -e "DROP DATABASE ellene_masri_heat_restore;"
```

### 10.4 Dépannage local

| Symptôme                         | Cause probable                     | Correction                                                     |
| -------------------------------- | ---------------------------------- | -------------------------------------------------------------- |
| `mysql` n'est pas reconnu        | Binaire hors `PATH`                | Utiliser `C:\xampp\mysql\bin\mysql.exe`.                       |
| `source` échoue                  | Antislashs ou guillemets           | Passer le chemin en `/` et sans guillemets.                    |
| `SQLSTATE[HY000] [1049]`         | Base absente                       | Rejouer l'étape 1.                                             |
| `401` partout dans le navigateur | Cookie absent (origine différente) | Vérifier le proxy Vite `/api` et `credentials: "same-origin"`. |
| `403 csrf_invalid`               | En-tête manquant                   | Récupérer `csrfToken` via `/auth/me` et l'envoyer.             |
| Accents/emojis cassés            | Client MySQL en latin1             | `--default-character-set=utf8mb4` et DSN `charset=utf8mb4`.    |
| Port 8189 occupé                 | Ancienne instance                  | Arrêter le processus propriétaire (jamais ceux de Vite/MySQL). |
| Port 5188 occupé                 | Serveur de l'utilisateur           | Le laisser tourner ; ne pas démarrer un second serveur.        |

---

## 11. Tests et recette

### 11.1 Tests backend sans PHPUnit (pas de Composer)

`backend/tests/run.php` : mini-lanceur (`assertSame`, `assertTrue`, `expectException`), exécuté par
`php backend/tests/run.php`. Les tests s'exécutent sur une base `ellene_masri_heat_test` créée depuis
`001` + `002`, jamais sur la base de dev.

| Fichier               | Couverture                                                                            |
| --------------------- | ------------------------------------------------------------------------------------- |
| `AuthTest.php`        | Hachage/vérification, login OK/KO, verrouillage après 5 échecs, cookie, logout, CSRF. |
| `InvitationsTest.php` | Code valide/invalide/expiré, `max_uses`, inscription et `invitation_uses`.            |
| `GuardTest.php`       | 401/403 par rôle sur `/admin/*`, `/premium-items`, `/posts` (matrice 6.2).            |
| `PostsTest.php`       | Création, réaction idempotente, compteurs, commentaires, suppression auteur vs autre. |
| `PollsTest.php`       | Vote unique, option d'un autre sondage refusée, sondage clos, compteurs.              |
| `EventsTest.php`      | RSVP `going`/`interested`, `premiumOnly`, `attendees_count`.                          |
| `NewslettersTest.php` | Blocs valides/invalides (CHECK + validation), ordre, abonnement/désabonnement.        |
| `ShopTest.php`        | Panier, checkout, totaux serveur, idempotence, stock, journal `purchases`.            |
| `BillingTest.php`     | Souscription, `syncRole`, annulation, expiration (cron), `purchases`.                 |
| `MediaTest.php`       | Type refusé, taille refusée, ré-encodage, accès non authentifié.                      |

**Smoke test HTTP** (PowerShell, après démarrage de l'API) :

```powershell
$checks = @(
  @{ Uri = 'http://127.0.0.1:8189/api/v1/health'; Code = 200 },
  @{ Uri = 'http://127.0.0.1:8189/api/v1/members'; Code = 401 },
  @{ Uri = 'http://127.0.0.1:8189/api/v1/does-not-exist'; Code = 404 }
)
foreach ($c in $checks) {
  $code = (Invoke-WebRequest $c.Uri -SkipHttpErrorCheck).StatusCode
  if ($code -ne $c.Code) { throw "Attendu $($c.Code), obtenu $code pour $($c.Uri)" }
}
```

### 11.2 Matrice de recette par écran

| Écran            | Scénario                                                           | Résultat attendu                                                             |
| ---------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `/login`         | Identifiants valides / invalides                                   | Redirection `/`, cookie posé / message traduit.                              |
| `/join`          | Code invalide puis valide, mot de passe trop court                 | Erreurs ciblées, compte créé, session ouverte.                               |
| `/`              | Chargement                                                         | Stats, 3 posts, 2 annonces, 3 événements, 4 œuvres, 3 contenus Premium.      |
| `/wall`          | Publier avec image, réagir, commenter                              | Persistance après rechargement, compteurs exacts, image servie par `/media`. |
| `/members`       | Recherche « pamela », ouvrir le profil                             | Un résultat, badges et posts affichés.                                       |
| `/members/$id`   | Modifier son profil                                                | Sauvegarde persistée, `username` unique.                                     |
| `/events`        | RSVP + filtre calendrier                                           | Compteur `attendees` exact, RSVP conservé.                                   |
| `/oracle`        | Voter, revoter                                                     | Résultats affichés, second vote refusé.                                      |
| `/notifications` | Lire une notification, tout lire                                   | Badge décrémenté, état persistant.                                           |
| `/ellene`        | Annonces et médias                                                 | Contenus servis par l'API.                                                   |
| `/newsletters`   | S'abonner, se désabonner, lire une édition                         | Statut persistant, blocs ordonnés, compteur d'inscrits.                      |
| `/gallery`       | Filtrer type/catégorie, ouvrir une œuvre                           | Filtres serveur, crédits corrects.                                           |
| `/sanctuary`     | Compte `member` puis `premium`                                     | Verrouillage / lecture autorisée (`assetUrl`).                               |
| `/shop`          | Ajouter, modifier quantité, checkout                               | Panier persistant, commande créée, historique mis à jour.                    |
| `/membership`    | Souscrire, annuler                                                 | Rôle `premium` recalculé, historique, annulation en fin de période.          |
| `/admin`         | Suspendre un membre, supprimer un post, créer un événement/sondage | Effets persistés, `audit_log` alimenté, accès refusé aux non-admins.         |

### 11.3 Tests front existants

- `npm run test` (Vitest + Testing Library) doit rester vert à chaque étape.
- `src/test/app-routing.test.tsx` continue de couvrir le routing ; ajouter un test de
  `ApiError → t()` et un test de mapper (`Member`, `Post`) sans réseau.
- `npm run lint` (ESLint + classes Tailwind canoniques) obligatoire avant chaque commit.

### 11.4 Definition of Done (par étape)

1. Endpoints de l'étape couverts par un test ou une commande d'acceptation.
2. Aucune régression : `npm run lint` et `npm run test` verts.
3. Erreurs renvoyées sous forme de code, jamais de stack en production.
4. Journalisation sans donnée personnelle sensible.
5. Documentation mise à jour (ce PA + `schema_migrations`).

---

## 12. Risques, points ouverts et budget

### 12.1 Registre des risques

| #   | Risque                                                             | Impact | Probabilité | Mitigation                                                                                           |
| --- | ------------------------------------------------------------------ | ------ | ----------- | ---------------------------------------------------------------------------------------------------- |
| R1  | OVH mutualisé ne permet pas le SSR TanStack                        | Élevé  | Moyenne     | ADR‑11 : front statique + API same-origin ; bascule vers VPS/Node uniquement si besoin SEO démontré. |
| R2  | `php -S` mono-processus utilisé par erreur en production           | Élevé  | Faible      | Procédure de déploiement Apache/PHP-FPM ; interdiction documentée.                                   |
| R3  | Quota disque mutualisé saturé par les médias                       | Moyen  | Moyenne     | Limite 1,5 Mo, quota/heure, purge des orphelins, surveillance du volume `storage/media`.             |
| R4  | Aucun e-mail transactionnel en v1 ⇒ pas de réinitialisation réelle | Moyen  | Certaine    | Transport à brancher avant ouverture publique ; jeton journalisé en attendant.                       |
| R5  | Paiement simulé pris pour un paiement réel                         | Moyen  | Faible      | Libellés « simulated » conservés, ADR‑12, aucune donnée bancaire collectée.                          |
| R6  | Perte de données lors des migrations                               | Élevé  | Faible      | Sauvegarde avant migration, tests sur base jetable, `schema_migrations`.                             |
| R7  | Sessions de démo localStorage invalidées                           | Faible | Certaine    | Nouvelle clé `mh.lang` + purge de `masri-heat-demo-v2` au premier chargement.                        |
| R8  | Proxy Vite mal configuré ⇒ 401 en boucle                           | Moyen  | Moyenne     | Test de `/health` via `http://127.0.0.1:5188/api/v1/health` avant recette.                           |
| R9  | Écart MySQL 8 / MariaDB 10.4                                       | Moyen  | Faible      | Collation `utf8mb4_unicode_ci`, SQL minimal, tests locaux avant OVH.                                 |
| R10 | Contenus Premium/vidéos lourds                                     | Moyen  | Moyenne     | Vidéos importées (pas d'upload public), lecture via média protégé ; option CDN/Vimeo privé en v2.    |
| R11 | Effacement RGPD vs intégrité des fils                              | Moyen  | Faible      | Anonymisation plutôt que suppression physique (section 7.7).                                         |
| R12 | Dérive de périmètre                                                | Moyen  | Moyenne     | Étapes verrouillées par critères d'acceptation ; hors périmètre listé en 1.3.                        |

### 12.2 Points à trancher avant les étapes concernées

| #   | Question                                                                | Étape   | Décision par défaut si silence                      |
| --- | ----------------------------------------------------------------------- | ------- | --------------------------------------------------- |
| Q1  | Hébergement exact (mutualisé OVH vs VPS) et nom de domaine              | 13      | Mutualisé, front statique.                          |
| Q2  | Adresses e-mail et rôles réels des comptes (Ellene, admin, modérateurs) | 13      | Reprendre `ellene@…` et `tyson@…` en les changeant. |
| Q3  | Prestataire de paiement et fiscalité                                    | post‑v1 | Simulation `provider='manual'`.                     |
| Q4  | Transport e-mail (SMTP OVH, Brevo, autre)                               | post‑v1 | `MAIL_TRANSPORT=null`.                              |
| Q5  | Politique de suppression de compte (anonymisation vs purge)             | 13      | Anonymisation.                                      |
| Q6  | Vidéos Premium : fichier hébergé ou plateforme privée                   | 9       | Média protégé + import admin.                       |
| Q7  | Analytics / mesure d'audience (cookies)                                 | post‑v1 | Aucun traceur.                                      |
| Q8  | Langue des contenus éditoriaux (EN seul en v1 ?)                        | 9       | EN, ADR‑06.                                         |

### 12.3 Budget et découpage

| Lot                    | Étapes               | Charge                              |
| ---------------------- | -------------------- | ----------------------------------- |
| Lot A — Socle          | 0 → 3                | 3,5 j                               |
| Lot B — Contenus       | 4 → 9                | 6,5 j                               |
| Lot C — Commerce       | 10 → 11              | 3 j                                 |
| Lot D — Bascule front  | 12                   | 5 j                                 |
| Lot E — Mise en ligne  | 13                   | 1,5 j                               |
| Lot F — Compléments BO | 14 → 20 (22 actions) | À estimer                           |
| **Total**              |                      | **≈ 19,5 – 20 j + Lot F à estimer** |

Charge estimée pour un développeur à temps plein, hors allers-retours de validation éditoriale
(textes, visuels, contenus réels d'Ellene).

---

## Annexe A — Correspondance `src/data/mock.ts` → tables

| Export de `mock.ts`                   | Table(s) cible(s)                   | Remarque                                                                         |
| ------------------------------------- | ----------------------------------- | -------------------------------------------------------------------------------- |
| `MEMBERS` (20)                        | `members` + `member_badges`         | Seeds `002` ; `postsCount` recalculé.                                            |
| `POSTS` (6) + `comments`              | `posts` + `comments`                | `reactions` de démo → `post_reactions` générées ou compteur forcé par le seeder. |
| `ANNOUNCEMENTS` (4)                   | `announcements`                     | `date` → `published_on`.                                                         |
| `EVENTS` (5)                          | `events`                            | `attendees` → `attendees_count` ; `premiumOnly` → `premium_only`.                |
| `POLLS` (4)                           | `polls` + `poll_options`            | `votes` → `votes_count` ; `closed` → `status`.                                   |
| `NOTIFICATIONS` (9)                   | `notifications`                     | Destinataire de démo : compte `pamela` (ou membre courant du seeder).            |
| `GALLERY` (8)                         | `gallery_items` + `collections`     | `image` → `media_id` (ou `/demo/…`).                                             |
| `PREMIUM` (6)                         | `premium_items`                     | `duration` « 18:42 » → `duration_seconds = 1122`.                                |
| `PRODUCTS` (8)                        | `products`                          | `digital` → `is_digital` ; `featured` → `is_featured`.                           |
| `NEWSLETTERS` (4)                     | `newsletters` + `newsletter_blocks` | `blocks` → lignes ordonnées ; `link.to` → `link_path`.                           |
| `INITIAL_NEWSLETTER_SUBSCRIBERS` (10) | `newsletter_subscriptions`          | Seeds `002`.                                                                     |
| `INVITATION_CODES` (3)                | `invitations`                       | Seeds `002`.                                                                     |
| `COMMUNITY_STATS`                     | calculé (`GET /stats`)              | Plus de constantes en dur.                                                       |
| `DEMO_ACCOUNTS`                       | supprimé                            | Remplacé par l'authentification réelle.                                          |
| `INITIAL_PURCHASES` (2)               | `purchases`                         | Seeds `002` (compte `pamela`).                                                   |

## Annexe B — Checklist d'import et de première connexion

- [ ] Base `ellene_masri_heat` créée en `utf8mb4_unicode_ci`.
- [ ] `001-schema.sql` importé sans erreur.
- [ ] `002-seed-core.sql` importé sans erreur.
- [ ] `37` tables, `1` vue, `20` CHECK, `20` membres, `18` badges attribués, `10` inscriptions.
- [ ] Visuels copiés dans `public/demo/` (9 fichiers).
- [ ] `backend/.env` créé depuis `.env.example`.
- [ ] `php backend/tests/run.php` vert.
- [ ] `GET /api/v1/health` → 200.
- [ ] `POST /api/v1/auth/login` avec `tyson@masri-heat.test` / `Masri2026!` → `role = admin`.
- [ ] `GET /api/v1/members` → 20 membres (ou 19 si un compte a été suspendu en recette).
- [ ] Aucun serveur Vite relancé, port 5188 toujours détenu par le serveur de l'utilisateur.

## Annexe C — Journal du PA

| Version | Date       | Changement                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1.0     | 29/11/2026 | Création : audit, 14 ADR, schéma 37 tables, seeds, contrat d'API v1, sécurité, plan en 14 étapes (0 → 13), recette.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1.1     | 29/11/2026 | ADR-15 : base renommée `ellene_masri_heat` ; scripts, procédures et e-mails/rôle des comptes de démonstration alignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 1.2     | 29/11/2026 | Ajout du suivi FAIT/À FAIRE, de la prochaine action et du prompt de reprise de session.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 1.3     | 29/11/2026 | Recette d'authentification consignée ; port API de dev aligné sur `8189` ; action 10 ajoutée pour la liste statique des mots de passe courants exigée par §7.1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 1.4     | 29/11/2026 | Étape 3 terminée : liste SecLists de 1 000 mots de passe intégrée, appliquée aux trois opérations et documentée ; découpage de l'étape 4 ajouté.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 1.5     | 29/11/2026 | Étape 4 terminée : upload et lecture des médias privés, import des mocks et seeder vérifiés en base ; recette HTTP et découpage de l'étape 5 consignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 1.6     | 29/11/2026 | Étape 5 terminée : annuaire, profils, validation et DTO alignés ; recette HTTP et découpage de l'étape 6 consignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 1.7     | 29/11/2026 | Étape 6 terminée : mur complet, interactions, suppression logique et limites de débit validés ; recette HTTP et découpage de l'étape 7 consignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 1.8     | 29/11/2026 | Étape 7 terminée : fan-out, déclencheurs, API de notifications et purge CLI validés ; recette et découpage de l'étape 8 consignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 1.9     | 29/11/2026 | Action 4/4 de l'étape 7 reformulée : purge validée en recette, commande de production `bin/cron.php` planifiée à l'étape 13, conformément au périmètre initial.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 2.0     | 29/11/2026 | Étape 8 terminée : événements/RSVP, sondages/votes et annonces livrés et testés ; résultat de recette et découpage de l'étape 9 consignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 2.1     | 29/11/2026 | Étape 9 terminée : Papyrus, galerie et Sanctuaire Premium livrés et testés ; résultat de recette et découpage de l'étape 10 consignés.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2.2     | 29/11/2026 | Étape 10 terminée : boutique, abonnements et historique validés ; découpage de l'étape 11 consigné et code de l'administration livré en attente de recette.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 2.3     | 30/11/2026 | Étape 12 terminée après recette navigateur multi-session ; fixtures QA conservées pour les essais du BO. Étape 13 commencée : protections Apache/PHP ajoutées et réglages vérifiés ; préparation OVH reste en attente des paramètres d'hébergement.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2.4     | 30/11/2026 | `.htaccess` front ajouté ; logique de maintenance cron implémentée et syntaxiquement validée. Création du lanceur `cron.php` transférée à Cline après refus d'accès Windows.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.5     | 30/11/2026 | Lanceur CLI de maintenance livré sous `backend/bin/cron-maintenance.php` et syntaxe PHP validée ; `backend/bin/cron.php` reste bloqué par une quarantaine Avast (`IDP.Generic`) sur le chemin exact, écart documenté pour l'action 7/10. Aucune exécution sur la base.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 2.6     | 30/11/2026 | Étape 13, action 4/10 : export JSON du compte et suppression/anonymisation avec vérification CSRF et mot de passe, révocation de session, conservation de l'historique commercial, compteurs cohérents et purge des médias personnels. Syntaxe PHP validée ; recette HTTP destructive réservée à un compte jetable.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 2.7     | 30/11/2026 | Étape 13, action 5 préparée : builder du paquet privé/public ajouté, build SPA nécessaire au front statique configuré. Le build client compile, mais le pré-rendu local échoue (`EACCES`/HTTP 500) et aucun paquet n'est généré ; reprise par Cline requise. Actions 6–10 en attente de l'accès et des paramètres OVH ainsi que d'une base jetable pour le test de restauration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2.8     | 30/11/2026 | Branche dédiée renommée `codex/bo-gestion`, créée depuis `codex/bo` pour conserver les commits de travail BO ; `main` alignée sur `dev` en fast-forward. Ajout des étapes 14–19 (16 actions) pour compléter le BO avant reprise des actions OVH 6–10 de l'étape 13. Prochaine action : étape 14, action 1/3.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 2.9     | 30/11/2026 | Suivi et prompt de reprise précisent que les étapes 14–19 (16 actions) ont été ajoutées à la demande de l'utilisateur après le plan initial, afin de compléter le BO avant la reprise des actions OVH de l'étape 13.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 3.0     | 30/11/2026 | Après la corruption Aria de `mysql.db` et l'API arrêtée sur `8189`, ajout d'une étape locale à la demande de l'utilisateur : lanceur API idempotent, contrôle PDO réel, détection d'un port occupé et vérification de `/health`. Rappel du démarrage XAMPP préalable et de la limite : la cause racine de la corruption MariaDB reste inconnue.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 3.1     | 30/11/2026 | À la demande de l'utilisateur, extension du plan BO : 22 actions sur les étapes 14–20, avec matrice Admin/Artiste par rang, modération globale des posts/commentaires et gestion des commandes boutique. L'étape de stabilisation locale est renumérotée 21 ; le nouveau périmètre doit être validé avant tout code.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 3.2     | 30/11/2026 | Reprise priorisée à l'étape 14, action 1/4. L'étape 21 de stabilisation locale est reportée : MySQL et l'API fonctionnent et cette vérification ne bloque pas le BO.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 3.3     | 30/11/2026 | Étape 14 : matrice appliquée à l'API et à l'interface ; recette finale laissée en attente d'exécution locale par Cline.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 3.4     | 30/11/2026 | Étape 14 terminée : matrice des rôles, contrôles API/BO et recette des quatre rôles validés ; prochaine action étape 15, action 1/1.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 3.5     | 30/11/2026 | Étape 15 implémentée : liste paginée, création et révocation des invitations au BO ; recette HTTP/UI locale à effectuer avant de marquer l'action 1/1 terminée.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 3.6     | 30/11/2026 | Correctifs après recette étape 15 : ajout d'un champ de code facultatif et acceptation des fractions de seconde ISO ; re-recette UI/API requise avant clôture.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3.7     | 30/11/2026 | Étape 15 terminée après recette UI/API ; étape 16 implémentée : audit filtrable/paginé sans exposition du payload/IP et tableau de statistiques, recette des rôles encore à faire.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 3.8     | 30/11/2026 | Après recette étape 16, correction de la reprise du panneau Statistiques après erreur réseau ; bouton Réessayer ajouté, re-recette ciblée et build attendus.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 3.9     | 30/11/2026 | Étape 16 terminée : re-recette Statistiques confirme la reprise après clic sur Réessayer et changement de langue sans rechargement ; API, droits, filtres et contrôles statiques validés. Prochaine action : étape 17, action 1/4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 4.0     | 30/11/2026 | Étape 17 : politique fixée ; API/BO globales des posts et commentaires Wall livrées, migration additive 003 créée et ajoutée au paquet ; matrice des statuts et actions par rôle intégrée au BO. À la demande de l'utilisateur, Ellene peut promouvoir un compte non-staff en Admin ; la recette de base et BO reste à faire. Prochaine action : étape 17, action 4/4.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 4.1     | 30/11/2026 | Étape 17 terminée : migration 003 appliquée à `ellene_masri_heat` (3 versions, ENUM élargis, 7 posts / 8 commentaires préservés) ; recette API/BO des droits Admin/Artiste, promotion QA→Admin, CSRF, filtres/pagination, masquage/restauration, motifs, audit et refus Premium/membre réussie. Rôles, statuts et contenus QA restaurés, 14 entrées d'audit conservées, sessions de recette révoquées. Build (pré-rendu `/` compris), lint (3 630 classes), TypeScript, 2 tests et PHP lint (53 fichiers) réussis ; Vite 5188 et API 8189 laissés intacts. Prochaine action : étape 18, action 1/3.                                                                                                                                                                                                                                                    |
| 4.2     | 30/11/2026 | Étape 18 terminée : BO et API événements/sondages livrés ; dates ISO à millisecondes acceptées ; permissions/CSRF, RSVP, votes, fermeture, retrait, affichage et audits recettés. Événement QA annulé avec RSVP conservé ; sondage QA supprimé ; sessions de recette révoquées. Lint, TypeScript, 2 tests, PHP lint, `git diff --check` et build/pré-rendu réussis ; services locaux inchangés. Prochaine action : étape 19, action 1/4.                                                                                                                                                                                                                                                                                                                                                                                                               |
| 4.3     | 30/11/2026 | Étape 19 terminée : API et BO de gestion catalogue/commandes, filtres et archivage réversible ; migration additive 004 sépare le paiement de la préparation et est appliquée après sauvegarde. Recette des rôles Admin/Ellene, CSRF, validation, stock, catalogue public, checkout simulé et transitions logistiques conforme ; données préexistantes conservées, produit QA archivé et commande QA terminée gardée comme fixture, panier/sessions QA nettoyés. Lint, TypeScript, 2 tests, PHP lint, `git diff --check` et build/pré-rendu réussis ; services locaux inchangés. Prochaine action : étape 20, action 1/4.                                                                                                                                                                                                                               |
| 4.4     | 30/11/2026 | Étape 20 terminée : API/BO des tarifs Premium, nouvelle migration additive 005 appliquée après sauvegarde locale, prix/devise figés à la souscription et affichés depuis les snapshots ; changement de plan réservé aux nouvelles souscriptions, sans renouvellement automatique en v1. Recette complète conforme : autorisations Admin/Ellene, CSRF, validations, masquage et refus des plans inactifs, prix actif préservé et nouveau prix snapshoté. Tarifs de plans restaurés ; souscription/achat/paiement QA conservés comme fixtures, rôle QA remis à member. Lint, TypeScript, 2 tests, PHP lint, `git diff --check` et build/pré-rendu réussis. API, Vite et MariaDB laissés actifs. Prochaine action PA : étape 13, action 6/10, uniquement après GO explicite ; arrêt demandé avant toute mise en production OVH. Étape locale 21 reportée. |
| 4.5     | 01/12/2026 | À la demande de l'utilisateur, ajout de l'étape 22 (4 actions) : annuaire Members avec filtres interactifs immédiats, tri, ordre des comptes clés et favoris persistés en base. API, migration 006, interface FR/EN et modale partagée implémentées ; migration locale et recette restent à faire. Prochaine action : étape 22, action 4/4. Les étapes OVH restent en attente d'un GO distinct.                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 4.6     | 01/12/2026 | Étape 22 terminée (4/4) : filtres genre, rôle, pays, badge et favoris, tris alphabétique/ancienneté/nouveauté/activité, ordre des cartes et confirmations des favoris recettés sur la preview. Migration 006 appliquée après sauvegarde temporaire puis favori QA retiré ; aucun compte/contenu/audit modifié. Lint, TypeScript, PHP lint et `git diff --check` verts ; aucune suite automatisée lancée. Prochaine activité : recette utilisateur locale ; production OVH toujours en attente d'un GO distinct.                                                                                                                                                                                                                                                                                                                                        |
| 4.7     | 01/12/2026 | Correctif après retour utilisateur : le groupe des favoris reprenait les Admins déjà affichés, créant des cartes en double. Les groupes d'ordre sont maintenant mutuellement exclusifs et l'annuaire dédoublonne les données initiales et API par ID. Preview vérifiée : Tyson favori/Admin n'apparaît qu'une fois, après Ellene. Lint, TypeScript et `git diff --check` revérifiés ; aucun changement en base ni action Git. Production OVH toujours en attente d'un GO distinct.                                                                                                                                                                                                                                                                                                                                                                     |
| 4.8     | 01/12/2026 | Sur GO utilisateur, définition de l'étape 23 : modale de membre mutualisée entre la fiche et Admin/Members ; édition de bio/badges ; rôle Member disponible selon les droits et rôle Ellene protégé ; surclassement Premium manuel sans échéance réservé à Ellene, distinct des souscriptions, audité et révocable. Visitor reste un visiteur anonyme.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 4.9     | 01/12/2026 | Étape 23, actions 2 à 4/5 implémentées : migration additive 007 et paquet, API staff de détail/édition bio, gestion de l'override Premium avec autorisation et audit serveur, synchronisation abonnements, modale commune Profile/Admin-Members, champs rôle/statut/bio/badges et textes FR/EN. Lint, TypeScript, PHP lint et `git diff --check` réussis. Prochaine action : migration locale et recette intégrée (action 5/5).                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 5.0     | 01/12/2026 | Étape 23, action 5/5 en cours : migration 007 appliquée après sauvegarde ; recette HTTP Ellene grant/revoke sur QA conforme, Admin refusé (403), rôle QA restauré à Member. Apparition simultanée de six audits de changement Premium→Member par un acteur Admin sur d'autres comptes ; origine confirmée par l’utilisateur, qui éditait les membres en parallèle. Sauvegarde locale conservée, étape non close.                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 5.2     | 01/12/2026 | Clôture des étapes 23, 24 et 25 sur retour utilisateur. Le contrôle mobile de la 24 est différé et non bloquant.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 5.5     | 01/12/2026 | Centre de notifications par catégories, ordre décroissant par date, une seule section ouverte et état « LU ». Liens vers les événements, posts/commentaires, annonces, contenus Premium, modération, commandes et nouveaux membres ; les éléments disponibles sont surlignés à l'arrivée, les items supprimés affichent une explication localisée. Invitations complètes Admin/Artiste : destinataire, expiration, code à usage limité, activation visible, suivi d'envoi/relances audité et notification des nouveaux inscrits réservée au staff. Migration 009 appliquée en local et ajoutée au paquet ; SMTP reste absent (`MAIL_TRANSPORT=null`), l'envoi demeure manuel. Aucun déploiement OVH. |

Toute modification de décision (ADR) ou du schéma doit être reportée ici et, pour le schéma, dans un
nouveau fichier `_docs/sql/00X-…sql` + une ligne `schema_migrations`.
