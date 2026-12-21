@echo off
title Spyro
cd /d "%~dp0"
set HORA=07:00
set /p HORA=Horario da mineracao diaria (Enter para 07:00): 
powershell -NoProfile -ExecutionPolicy Bypass -File agendar.ps1 -Hora %HORA%
pause
