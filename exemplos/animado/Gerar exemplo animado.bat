@echo off
cd /d "%~dp0..\.."
echo Gerando o video de exemplo "animado" (alguns minutos)...
node motor\animado.mjs --pasta exemplos\animado
if errorlevel 1 (pause & exit /b 1)
start "" "exemplos\animado\video_editado.mp4"
