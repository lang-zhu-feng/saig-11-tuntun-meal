@echo off
setlocal
cd /d "%~dp0"
node acceptance.cjs
if errorlevel 1 pause
