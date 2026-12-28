@echo off
title Kaiten Studio
cd /d "%~dp0"
node -v >nul 2>nul || if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
node -v >nul 2>nul || if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
(
  node -v >nul 2>nul || goto instalar
  node motor\oficina.mjs --se-precisar --janela
  if errorlevel 10 exit /b 0
  node interface\servidor.mjs --janela
  if not errorlevel 1 exit /b 0
  node motor\atualizar.mjs --voltar --perguntar
  if errorlevel 1 (
    pause
    exit /b 1
  )
  node interface\servidor.mjs --janela
  if errorlevel 1 pause
  exit /b 0
)

:instalar
echo.
echo  Falta o Node.js, o programa que roda o Kaiten Studio.
echo.
choice /c SN /m " Instalar agora"
if errorlevel 2 exit /b 1
call "%~dp0Instalar Kaiten Studio.bat"
exit /b 0
