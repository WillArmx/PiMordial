@echo off
setlocal
cd /d "%~dp0"
where pi >nul 2>nul
if errorlevel 1 (
  echo Pi no se encontro en PATH. Instala Pi y vuelve a abrir esta ventana.
  pause
  exit /b 1
)
echo Instalando PiMordial desde "%CD%" ...
call pi install "%CD%"
if errorlevel 1 (
  echo La instalacion fallo. Consulta el mensaje anterior.
  pause
  exit /b 1
)
echo Listo. Reinicia Pi o ejecuta /reload. Conserva esta carpeta en su ubicacion.
pause
