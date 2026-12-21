@echo off
title Spyro
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 goto semnode
node -e "const [a,b]=process.versions.node.split('.').map(Number);process.exit(a>22||(a===22&&b>=13)?0:1)"
if errorlevel 1 goto semnode

if exist node_modules\playwright-core goto abrir
echo Preparando o Spyro. Isso so acontece na primeira vez...
call npm ci --omit=dev --no-fund --no-audit
if errorlevel 1 goto falhou

:abrir
echo.
echo O Spyro vai abrir no navegador. Deixe esta janela aberta enquanto usar.
echo Para fechar o Spyro, feche esta janela.
echo.
start "" /b cmd /c "ping -n 3 127.0.0.1 >nul & start http://localhost:3777"
node server.js
pause
exit /b

:semnode
echo.
echo Falta instalar o Node.js, versao 22.13 ou mais nova.
echo Vou abrir a pagina: baixe a versao LTS, instale e abra este arquivo de novo.
echo.
pause
start "" https://nodejs.org/pt/download
exit /b

:falhou
echo.
echo Nao consegui preparar o Spyro. Confira a internet e abra este arquivo de novo.
pause
