@echo off
REM Start Agriloan Backend Server

REM Change to the directory where this batch file is located
cd /d %~dp0

echo ====================================
echo  Agriloan Backend Server Startup
echo ====================================
echo.

REM Check if npm is installed
where npm >nul 2>nul
if %errorlevel% neq 0 (
    echo ERROR: npm is not installed or not in PATH
    echo Please install Node.js from: https://nodejs.org/
    pause
    exit /b 1
)

echo [1/3] Checking dependencies...
if not exist "node_modules" (
    echo Installing npm packages...
    call npm install
    if %errorlevel% neq 0 (
        echo ERROR: Failed to install dependencies
        pause
        exit /b 1
    )
) else (
    echo Dependencies already installed.
)

echo.
echo [2/3] Initializing database...
call npm run init-db
if %errorlevel% neq 0 (
    echo WARNING: Database initialization had issues
    echo Make sure MySQL is running on localhost:3306
    echo.
)

echo.
echo [3/3] Starting server...
echo.
echo Server will run on: http://localhost:3000
echo Press Ctrl+C to stop the server
echo.
timeout /t 2

call npm start
pause
