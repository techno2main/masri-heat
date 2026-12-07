$ErrorActionPreference = 'Stop'

$projectRoot = (Resolve-Path (Join-Path $PSScriptRoot '..')).Path
# Sortie Vite/TanStack Start sans Nitro : le client (SPA + coquille prerendue)
# est écrit dans dist/client, le bundle SSR dans dist/server (pré-rendu uniquement).
$buildOutput = Join-Path $projectRoot 'dist/client'
$packageRoot = Join-Path $projectRoot '_build/ovh-package'

if (Test-Path -LiteralPath $packageRoot) {
    throw "Package output already exists: $packageRoot. Move or remove it before building another package."
}
if (Test-Path -LiteralPath (Join-Path $projectRoot 'backend/.env')) {
    throw 'Refusing to package while backend/.env exists. No environment file may be included in a release artifact.'
}

Push-Location $projectRoot
try {
    & npm run build
    if ($LASTEXITCODE -ne 0) {
        throw "Frontend build failed with exit code $LASTEXITCODE."
    }
} finally {
    Pop-Location
}

if (-not (Test-Path -LiteralPath (Join-Path $buildOutput '_shell.html'))) {
    throw 'The build did not generate dist/client/_shell.html. Do not package; inspect the TanStack SPA prerender result first.'
}

$www = Join-Path $packageRoot 'www'
$api = Join-Path $www 'api'
$backend = Join-Path $packageRoot 'backend'
$sql = Join-Path $packageRoot 'sql'
New-Item -ItemType Directory -Path $www, $api, $backend, $sql -Force | Out-Null
Copy-Item -Path (Join-Path $buildOutput '*') -Destination $www -Recurse -Force
$backendSource = Join-Path $projectRoot 'backend/src'
$backendSrc = Join-Path $backend 'src'
New-Item -ItemType Directory -Path $backendSrc -Force | Out-Null
Get-ChildItem -LiteralPath $backendSource -Directory |
    Where-Object { $_.Name -ne 'Seed' } |
    ForEach-Object { Copy-Item -LiteralPath $_.FullName -Destination $backendSrc -Recurse }
Copy-Item -Path (Join-Path $projectRoot 'backend/routes') -Destination $backend -Recurse
Copy-Item -LiteralPath (Join-Path $projectRoot 'backend/bootstrap.php') -Destination $backend
Copy-Item -Path (Join-Path $projectRoot 'backend/resources') -Destination $backend -Recurse
Copy-Item -LiteralPath (Join-Path $projectRoot 'backend/public/.htaccess') -Destination (Join-Path $www 'api/.htaccess')
Copy-Item -LiteralPath (Join-Path $projectRoot 'backend/public/.user.ini') -Destination (Join-Path $www 'api/.user.ini')
Copy-Item -LiteralPath (Join-Path $projectRoot '.htaccess') -Destination (Join-Path $www '.htaccess')

$backendBin = Join-Path $backend 'bin'
New-Item -ItemType Directory -Path $backendBin, (Join-Path $backend 'storage/media'), (Join-Path $backend 'storage/logs') -Force | Out-Null
Copy-Item -LiteralPath (Join-Path $projectRoot 'backend/bin/cron-maintenance.php') -Destination $backendBin
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/001-schema.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/002-seed-core.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/003-moderation-states.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/004-order-fulfillment.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/005-subscription-price-snapshot.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/006-member-favorites.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/007-member-premium-overrides.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/008-profile-avatar.sql') -Destination $sql
Copy-Item -LiteralPath (Join-Path $projectRoot '_docs/sql/009-invitation-tracking.sql') -Destination $sql

$apiIndex = @'
<?php

declare(strict_types=1);

$backendRoot = require __DIR__ . '/../../../masri-heat/backend/bootstrap.php';
$routes = require $backendRoot . '/routes/api.php';

(new App\Http\Router($routes))->dispatch(App\Http\Request::fromGlobals());
'@
[System.IO.File]::WriteAllText((Join-Path $api 'index.php'), $apiIndex, [System.Text.UTF8Encoding]::new($false))

$readme = @'
# MASRI HEAT — paquet de recette OVH

- `www/` se déploie dans `/home/<compte>/www/`.
- `backend/` se déploie dans `/home/<compte>/masri-heat/backend/`, hors du répertoire public.
- `sql/001-schema.sql` puis `sql/002-seed-core.sql` créent la base ; `sql/003-moderation-states.sql` met à niveau une base existante pour la modération réversible.
- Pour les mises à niveau, appliquer les migrations additives `003` à `009` dans l'ordre ; `009` ajoute le suivi des invitations ciblées.
- `www/api/index.php` utilise le chemin prévu par le PA : `../../../masri-heat/backend/bootstrap.php`.
- Aucun fichier `.env`, log, média privé ou identifiant de base n'est inclus.

Créer `backend/.env` sur le serveur depuis un modèle local sécurisé et remplacer chaque valeur locale :
`APP_ENV=production`, `APP_URL=https://<domaine>`, hôte/base/utilisateur/mot de passe MySQL dédiés, `SESSION_COOKIE=mh_session` et `MEDIA_PATH=backend/storage/media`.

Créer la base dédiée avant l'import SQL. Les outils de chargement des contenus de démonstration restent hors de ce paquet.
Les étapes de mise en production et la recette hébergée restent à exécuter après fourniture des paramètres d'hébergement et d'un go dédié.
'@
Set-Content -LiteralPath (Join-Path $packageRoot 'README.txt') -Value $readme -Encoding utf8

Write-Output "Production package prepared at $packageRoot"
