@echo off
title Spyro
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File agendar.ps1 -Remover
pause
