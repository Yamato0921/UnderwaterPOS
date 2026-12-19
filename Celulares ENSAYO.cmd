@echo off
cd /d "%~dp0"
set "NODE=%LOCALAPPDATA%\Programs\node-v24.24.0-win-x64\node.exe"
if not exist "%NODE%" set "NODE=node"
echo Solo en la red privada del negocio. Acceso de meseros - ENSAYO
"%NODE%" --env-file=.env tools/mobile.mjs ensayo
if errorlevel 1 pause
