<#
  MASRI HEAT - demarre le serveur de dev (http://127.0.0.1:5188) en arriere-plan.

  Pourquoi ce script : les commandes de l'agent IA (Cline) sont executees dans un
  terminal integre de VS Code et tuent ce qui y tourne - donc un `npm run dev`
  lance a la main meurt a la commande suivante. WScript.Shell.Run execute npm
  hors de l'arbre de processus du terminal : le serveur survit a la fermeture du
  terminal comme aux commandes de l'agent.

  Usage  : powershell -NoProfile -ExecutionPolicy Bypass -File scripts/dev-background.ps1
  Logs   : .dev-server.log (tronque a chaque demarrage, ignore par git)
  Arret  : arreter le processus node qui ecoute sur 5188 (voir README).

  Le script est idempotent : si le port ecoute deja, il ne relance rien.
#>
[CmdletBinding()]
param(
  # Temps max d'attente du port avant de considerer le demarrage en echec.
  [int]$ReadyTimeoutSec = 40
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$log = Join-Path $root '.dev-server.log'
$port = 5188

function Get-Listener {
  Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -First 1
}

function Wait-ProjectReady {
  $deadline = (Get-Date).AddSeconds($ReadyTimeoutSec)
  do {
    try {
      $reply = Invoke-RestMethod -Uri "http://127.0.0.1:$port/api/v1/health" -TimeoutSec 3
      if ($reply.data.status -eq 'ok' -and $reply.data.version -eq 'v1') { return }
    } catch { }
    Start-Sleep -Milliseconds 500
  } while ((Get-Date) -lt $deadline)
  throw "Le port $port ecoute, mais la route /api/v1/health du projet ne repond pas. Consulter $log."
}

& (Join-Path $PSScriptRoot 'api-background.ps1')
if ($LASTEXITCODE -ne 0) { throw "Echec du demarrage de l'API." }

$listener = Get-Listener
if ($listener) {
  Wait-ProjectReady
  Write-Host "Deja en ecoute sur http://127.0.0.1:$port (pid $($listener.OwningProcess)) - rien a faire."
  exit 0
}

if (-not (Test-Path (Join-Path $root 'node_modules'))) {
  throw "node_modules absent : lancer d'abord 'npm install --legacy-peer-deps'."
}

# Log tronque a chaque demarrage pour ne pas melanger les sessions.
Set-Content -LiteralPath $log -Value "=== MASRI HEAT dev server - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="

$shell = New-Object -ComObject WScript.Shell
$shell.CurrentDirectory = $root
# Style 0 = fenetre cachee, bWaitOnReturn = false -> cmd rend la main tout de suite.
[void]$shell.Run("cmd /c node_modules\.bin\vite.cmd dev >> `"$log`" 2>&1", 0, $false)

$deadline = (Get-Date).AddSeconds($ReadyTimeoutSec)
do {
  Start-Sleep -Milliseconds 700
  $listener = Get-Listener
} while (-not $listener -and (Get-Date) -lt $deadline)

if ($listener) {
  Wait-ProjectReady
  Write-Host "Serveur de dev demarre : http://127.0.0.1:$port (pid $($listener.OwningProcess))"
  Write-Host "Logs : $log"
  exit 0
}

Write-Host "Echec du demarrage sur le port $port. Dernieres lignes du log :"
if (Test-Path $log) { Get-Content -LiteralPath $log -Tail 20 }
exit 1
