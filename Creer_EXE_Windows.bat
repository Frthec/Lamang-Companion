@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js n'est pas installe. Telecharge Node.js LTS sur https://nodejs.org
  pause
  exit /b 1
)
if not exist "node_modules" (
  echo Installation des dependances...
  call npm install
  if not exist "node_modules\electron\dist\electron.exe" (
    call node node_modules\electron\install.js
  )
)
echo Compilation de la version Windows (.exe portable + installateur)...
call npm run dist:win
echo.
echo Termine ! Tes fichiers .exe se trouvent dans le dossier release\
explorer release
pause
