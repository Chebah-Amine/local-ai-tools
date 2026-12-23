@echo off
rem Opens Revisio: builds the interface, starts the local server and the browser
cd /d "%~dp0"
call npm run build || goto :failed
call npm start -- --open || goto :failed
exit /b 0

:failed
pause
exit /b 1
