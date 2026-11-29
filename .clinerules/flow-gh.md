# Flow GH

Quand l’utilisateur demande « Flow GH », cette demande autorise l’exécution du workflow suivant, sans redemander quoi faire :

1. Vérifier la branche courante, les changements, l’état du dépôt distant et les éventuels conflits.
2. Créer des commits atomiques avec des messages **en français, accents compris, jamais en anglais**, au format `type(scope): résumé à l’impératif` ; le hook `.githooks/commit-msg` refuse tout message hors convention.
3. Pousser les commits sur la branche concernée.
4. Rester sur la branche de travail en cours (la branche dédiée) : aucune bascule vers `dev` ou `main` en fin de flow, sauf demande explicite.
5. Aligner `main` sur `dev` en fast-forward **uniquement sur demande explicite de l’utilisateur** ; sans demande, `main` ne bouge pas.

Respecter la branche de travail choisie par l’utilisateur. Travailler sur la branche dédiée demandée, sauf si l’utilisateur demande une autre branche ; dans ce cas, pousser les commits sur cette branche. Ne pas fusionner une branche dédiée dans `dev` ou `main` sans demande explicite. Ne pas quitter la branche dédiée en fin de flow sans demande explicite. L’alignement de `main` sur `dev` n’est effectué que sur demande explicite, et uniquement par fast-forward : sans demande, `main` reste inchangée. Ne jamais créer de merge commit, rebase ou force-push pour contourner un blocage.

Si un conflit, un échec de push, une divergence ou l’impossibilité d’effectuer le fast-forward empêche de terminer le workflow, s’arrêter, expliquer précisément le blocage et demander quoi faire. Ne pas improviser une autre opération.

Avant de créer les commits, examiner le diff et ne committer que les changements du travail validé par l’utilisateur. Ne pas inclure de fichiers sans rapport ni de secrets.
