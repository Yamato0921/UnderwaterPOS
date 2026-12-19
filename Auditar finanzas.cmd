@echo off
cd /d "%~dp0"
set "NODE=%LOCALAPPDATA%\Programs\node-v24.24.0-win-x64\node.exe"
if not exist "%NODE%" set "NODE=node"
"%NODE%" --env-file-if-exists=.env tools/audit.mjs
pause
