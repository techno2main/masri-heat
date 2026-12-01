<#
  MASRI HEAT - verifie MariaDB puis lance l'API PHP en arriere-plan.

  Usage : powershell -NoProfile -ExecutionPolicy Bypass -File scripts/api-background.ps1
  Logs  : .api-server.out.log et .api-server.err.log (ignores par Git via *.log)

  Le script est idempotent : il reutilise une API PHP deja en ecoute sur 8189
  apres verification de son processus, de /health et de la connexion PDO.
  Il ne demarre ni MySQL ni Vite et ne termine aucun processus.
#>
[CmdletBinding()]
param(
  [int]$ReadyTimeoutSec = 30
)

$ErrorActionPreference = 'Stop'

$root = Split-Path -Parent $PSScriptRoot
$apiPort = 8189
$phpExe = 'C:\xampp\php\php.exe'
$stdoutLog = Join-Path $root '.api-server.out.log'
$stderrLog = Join-Path $root '.api-server.err.log'

if (-not (Test-Path -LiteralPath $phpExe -PathType Leaf)) {
  $phpCommand = Get-Command php.exe -ErrorAction SilentlyContinue | Select-Object -First 1
  if ($phpCommand) {
    $phpExe = $phpCommand.Source
  } else {
    throw 'php.exe introuvable. Installer XAMPP ou ajouter PHP au PATH.'
  }
}

if (-not (Test-Path -LiteralPath (Join-Path $root 'backend/bootstrap.php') -PathType Leaf)) {
  throw "Backend introuvable dans le dossier du projet : $root"
}

function Get-PortListener([int]$Port) {
  Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue |
    Select-Object -First 1
}

function Test-DatabaseConnection {
  $phpCheck = @'
<?php
require 'backend/bootstrap.php';
$pdo = \App\Db\Connection::pdo();
$value = $pdo->query('SELECT 1')->fetchColumn();
if ((int) $value !== 1) {
    fwrite(STDERR, "SELECT 1 failed\n");
    exit(2);
}
printf("PDO_OK DB=%s\n", $pdo->query('SELECT DATABASE()')->fetchColumn());
'@

  Push-Location $root
  try {
    $output = $phpCheck | & $phpExe 2>&1
    $exitCode = $LASTEXITCODE
  } finally {
    Pop-Location
  }

  if ($exitCode -ne 0) {
    throw "Connexion PDO indisponible ou base invalide. MySQL doit etre demarre dans XAMPP. Details : $($output -join ' ')"
  }

  $databaseLine = $output | Where-Object { $_ -match '^PDO_OK DB=' } | Select-Object -First 1
  if (-not $databaseLine -or $databaseLine -notmatch '^PDO_OK DB=ellene_masri_heat$') {
    throw "PDO a repondu, mais pas sur la base attendue ellene_masri_heat. Details : $($output -join ' ')"
  }

  Write-Host $databaseLine
}

function Test-ApiHealth {
  try {
    $response = Invoke-RestMethod -Uri "http://127.0.0.1:$apiPort/api/v1/health" -TimeoutSec 3
    return $response.data.status -eq 'ok' -and $response.data.version -eq 'v1'
  } catch {
    return $false
  }
}

$listener = Get-PortListener -Port $apiPort
if ($listener) {
  $process = Get-CimInstance Win32_Process -Filter "ProcessId = $($listener.OwningProcess)" -ErrorAction Stop
  if ($process.Name -ne 'php.exe' -or $process.CommandLine -notmatch "-S\s+127\.0\.0\.1:$apiPort\b" -or $process.CommandLine -notmatch 'backend/public') {
    throw "Le port $apiPort est occupe par un processus qui n'est pas l'API attendue (PID $($listener.OwningProcess)). Aucun processus n'a ete touche."
  }

  Test-DatabaseConnection
  if (-not (Test-ApiHealth)) {
    throw "Le processus API PHP (PID $($listener.OwningProcess)) ecoute mais /api/v1/health ne confirme pas l'API. Consultez $stderrLog."
  }

  Write-Host "API deja prete : http://127.0.0.1:$apiPort (PID $($listener.OwningProcess)). Aucun doublon lance."
  exit 0
}

Test-DatabaseConnection

if (-not (Test-Path -LiteralPath (Join-Path $root 'backend/public/router.php') -PathType Leaf)) {
  throw 'Routeur PHP introuvable : backend/public/router.php'
}

Set-Content -LiteralPath $stdoutLog -Value "=== MASRI HEAT API - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="
Set-Content -LiteralPath $stderrLog -Value "=== MASRI HEAT API errors - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss') ==="

$apiProcess = Start-Process -FilePath $phpExe `
  -ArgumentList @('-S', "127.0.0.1:$apiPort", '-t', 'backend/public', 'backend/public/router.php') `
  -WorkingDirectory $root `
  -WindowStyle Hidden `
  -RedirectStandardOutput $stdoutLog `
  -RedirectStandardError $stderrLog `
  -PassThru

$deadline = (Get-Date).AddSeconds($ReadyTimeoutSec)
do {
  Start-Sleep -Milliseconds 500
  $listener = Get-PortListener -Port $apiPort
} while (-not $listener -and (Get-Date) -lt $deadline)

if (-not $listener) {
  $errors = if (Test-Path -LiteralPath $stderrLog) { Get-Content -LiteralPath $stderrLog -Tail 20 } else { @() }
  throw "L'API n'a pas ouvert le port $apiPort. PID lance : $($apiProcess.Id). $($errors -join ' ')"
}

if ($listener.OwningProcess -ne $apiProcess.Id) {
  throw "Le port $apiPort a ete ouvert par un autre processus (PID $($listener.OwningProcess)), pas par le PID lance $($apiProcess.Id). Aucun processus n'a ete termine."
}

$deadline = (Get-Date).AddSeconds($ReadyTimeoutSec)
do {
  if (Test-ApiHealth) { break }
  Start-Sleep -Milliseconds 500
} while ((Get-Date) -lt $deadline)

if (-not (Test-ApiHealth)) {
  $errors = if (Test-Path -LiteralPath $stderrLog) { Get-Content -LiteralPath $stderrLog -Tail 20 } else { @() }
  throw "L'API ecoute (PID $($apiProcess.Id)) mais ne repond pas correctement sur /api/v1/health. $($errors -join ' ')"
}

Test-DatabaseConnection
Write-Host "API prete : http://127.0.0.1:$apiPort (PID $($apiProcess.Id)). Vite 5188 n'a pas ete touche."
