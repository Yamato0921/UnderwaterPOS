@echo off
cd /d "%~dp0"
powershell.exe -NoProfile -Command "$ErrorActionPreference='Stop'; $cred=[pscredential]::new('rober',(Get-Content data\inicio.dpapi | ConvertTo-SecureString)); Set-Clipboard -Value $cred.GetNetworkCredential().Password; Write-Host 'Clave inicial copiada. Usuario rober. Pegala con Ctrl+V y cambiala en Usuarios.'"
pause
