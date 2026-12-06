@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 20.19 or newer from https://nodejs.org/ and run this file again.
  pause
  exit /b 1
)
if not exist node_modules\next\package.json (
  echo Installing Life Zoom dependencies. Internet is needed for this first run.
  call npm ci --no-audit --no-fund
  if errorlevel 1 (
    echo Installation did not complete. Check the connection and run this file again.
    pause
    exit /b 1
  )
)
echo.
echo Starting Life Zoom. The local address will appear below.
echo Keep this window open while exploring. Press Ctrl+C to stop.
call npm run explore
pause
