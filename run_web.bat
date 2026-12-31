@echo off
rem Builds the web app and serves it on http://localhost:5173. Close this window to stop it.
cd /d "%~dp0web"
if not exist node_modules call npm ci || goto :failed
call npm run build || goto :failed
call npm run preview -- --open || goto :failed
exit /b 0

:failed
echo.
echo The web app could not start. See the messages above.
pause
exit /b 1
