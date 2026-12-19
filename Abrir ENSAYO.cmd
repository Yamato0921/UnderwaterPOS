@echo off
cd /d "%~dp0"
set "NODE=%LOCALAPPDATA%\Programs\node-v24.24.0-win-x64\node.exe"
if not exist "%NODE%" set "NODE=node"
"%NODE%" --env-file=.env tools/launch.mjs ensayo
if errorlevel 1 (
  echo No se completo la operacion. Revisa el mensaje anterior.
  pause
  exit /b 1
)
start "" http://127.0.0.1:3010/
