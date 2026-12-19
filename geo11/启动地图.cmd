@echo off
setlocal
cd /d "%~dp0"
if not defined GEO11_PORT set "GEO11_PORT=28111"
node verify-server.cjs
if errorlevel 1 pause
