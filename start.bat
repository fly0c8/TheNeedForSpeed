@echo off
title The Need for Speed
cd /d "%~dp0"
where node >nul 2>nul
if %errorlevel%==0 (
  node server.mjs --open
) else (
  powershell -NoProfile -ExecutionPolicy Bypass -File "tools\serve.ps1"
)
if errorlevel 1 pause
