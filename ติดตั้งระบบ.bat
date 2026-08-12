@echo off
chcp 65001 >nul
setlocal
cd /d "%~dp0"
if /I "%INSTALL_STATION_LAUNCHER_TEST%"=="1" (
  powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-station.ps1" -LauncherTest
  exit /b %ERRORLEVEL%
)
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\install-station.ps1"
set "INSTALL_EXIT=%ERRORLEVEL%"
echo.
pause
exit /b %INSTALL_EXIT%
