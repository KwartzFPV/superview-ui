@echo off
setlocal enabledelayedexpansion
title SuperView RS

echo.
echo  ==========================================
echo    SuperView RS
echo  ==========================================
echo.

set "SCRIPT_DIR=%~dp0"
set "NODE_EXE="
set "NPM_CMD="

:: ── 1. Portable Node bundled with the app (priority) ────────────────────────
for /d %%D in ("%SCRIPT_DIR%node-portable\node-*") do (
    if exist "%%D\node.exe" (
        set "NODE_EXE=%%D\node.exe"
        set "NPM_CMD=%%D\npm.cmd"
        set "PATH=%%D;!PATH!"
        echo  [OK] Node.js portable detecte : %%D
        goto :node_found
    )
)

:: ── 2. System Node ───────────────────────────────────────────────────────────
where node >nul 2>&1
if !errorlevel! equ 0 (
    set "NODE_EXE=node"
    set "NPM_CMD=npm"
    echo  [OK] Node.js systeme detecte.
    goto :node_found
)

:: ── 3. Download portable Node automatically (no admin needed) ────────────────
echo  [!] Node.js introuvable. Telechargement automatique...
set "DL_DIR=%SCRIPT_DIR%node-portable"
mkdir "%DL_DIR%" 2>nul

powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$d='%DL_DIR%';" ^
  "$url='https://nodejs.org/dist/v20.18.1/node-v20.18.1-win-x64.zip';" ^
  "$zip=[System.IO.Path]::Combine($d,'node.zip');" ^
  "Write-Host ' Telechargement Node.js...';" ^
  "(New-Object Net.WebClient).DownloadFile($url,$zip);" ^
  "Write-Host ' Extraction...';" ^
  "Add-Type -Assembly System.IO.Compression.FileSystem;" ^
  "[IO.Compression.ZipFile]::ExtractToDirectory($zip,$d);" ^
  "Write-Host ' [OK] Node.js pret.'"

for /d %%D in ("%DL_DIR%\node-*") do (
    if exist "%%D\node.exe" (
        set "NODE_EXE=%%D\node.exe"
        set "NPM_CMD=%%D\npm.cmd"
        set "PATH=%%D;!PATH!"
        goto :node_found
    )
)

echo  [ERREUR] Impossible d'obtenir Node.js.
echo  Installez-le manuellement : https://nodejs.org/
pause & exit /b 1

:node_found
cd /d "%SCRIPT_DIR%"

:: ── Install npm dependencies (first run only) ────────────────────────────────
if not exist "node_modules\electron" (
    echo.
    echo  [*] Installation des dependances (premiere fois ~2-3 min)...
    echo.
    call "!NPM_CMD!" install --prefer-offline 2>nul || call "!NPM_CMD!" install
    if !errorlevel! gtr 1 (
        echo  [ERREUR] npm install a echoue.
        pause & exit /b 1
    )
    echo  [OK] Dependances installees.
)

:: ── Launch ───────────────────────────────────────────────────────────────────
echo.
echo  [*] Lancement de SuperView RS...
echo.
call "!NPM_CMD!" start
