@echo off
setlocal
cd /d "%~dp0"
node browser.cjs
if errorlevel 1 pause
