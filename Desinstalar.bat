@echo off
setlocal
cd /d "%~dp0"
where pi >nul 2>nul
if errorlevel 1 (
  echo Pi no se encontro en PATH.
  pause
  exit /b 1
)
echo Quitando PiMordial de Pi. No se borraran tus proyectos ni esta carpeta.
call pi remove "%CD%"
if errorlevel 1 (
  echo No se pudo quitar. Consulta el mensaje anterior y ejecuta pi list.
  pause
  exit /b 1
)
echo Listo. Reinicia Pi o ejecuta /reload.
pause
