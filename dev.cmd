@echo off
rem ---------------------------------------------------------------------------
rem MASRI HEAT - serveur de dev avec logs en direct (http://127.0.0.1:5188)
rem
rem A lancer par double-clic depuis l'Explorateur Windows (ou via la tache
rem VS Code "dev: fenetre console visible (dev.cmd)").
rem
rem Pourquoi ce fichier : le serveur doit vivre dans SA PROPRE console, pas dans
rem un terminal integre de VS Code. Les commandes de l'agent IA passent par ces
rem terminaux integres et tuent tout ce qui y tourne.
rem Fermer cette fenetre arrete le serveur. Pour un serveur sans fenetre, voir
rem scripts\dev-background.ps1 (logs dans .dev-server.log).
rem ---------------------------------------------------------------------------
setlocal
cd /d "%~dp0"
title MASRI HEAT - dev server (127.0.0.1:5188)

echo.
echo   MASRI HEAT - serveur de developpement
echo   http://127.0.0.1:5188  ^(port strict du projet^)
echo   Fermer cette fenetre pour arreter le serveur.
echo.

call npm run dev
if errorlevel 1 (
  echo.
  echo [dev] "npm run dev" a echoue - details ci-dessus.
  echo [dev] Port 5188 deja occupe ? Un serveur tourne peut-etre deja.
  pause
)

endlocal

