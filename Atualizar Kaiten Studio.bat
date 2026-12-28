@echo off
title Atualizar Kaiten Studio
cd /d "%~dp0"
(
  node -v >nul 2>nul || if exist "%ProgramFiles%\nodejs\node.exe" set "PATH=%ProgramFiles%\nodejs;%PATH%"
  node -v >nul 2>nul || if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "PATH=%LOCALAPPDATA%\Programs\nodejs;%PATH%"
  node -v >nul 2>nul || (
    echo.
    echo  O Node.js nao esta instalado. Rode primeiro o "Instalar Kaiten Studio.bat".
    pause
    exit /b 1
  )
  node motor\atualizar.mjs --assistente
  echo.
  pause
  exit /b 0
)
