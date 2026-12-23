@echo off
REM MySQL Setup and Database Initialization Script
REM This script helps set up MySQL for the AgriLoan project

echo ====================================
echo  AgriLoan MySQL Setup
echo ====================================
echo.

echo This script will help you set up MySQL for the AgriLoan project.
echo.
echo Requirements:
echo - MySQL Server installed and running
echo - Root user with no password (default)
echo.
echo If MySQL is not installed, please install it first:
echo 1. Download from: https://dev.mysql.com/downloads/installer/
echo 2. Or use XAMPP: https://www.apachefriends.org/
echo.
echo Press any key to test MySQL connection...
pause >nul

echo.
echo 🔄 Testing MySQL connection...
node test-mysql.js

if %errorlevel% neq 0 (
    echo.
    echo ❌ MySQL connection failed!
    echo Please ensure MySQL is installed and running.
    echo.
    echo For XAMPP users:
    echo 1. Open XAMPP Control Panel
    echo 2. Start MySQL service
    echo 3. Try again
    echo.
    pause
    exit /b 1
)

echo.
echo ✅ MySQL connection successful!
echo.
echo 📋 Initializing database schema...
node init-db.js

if %errorlevel% neq 0 (
    echo.
    echo ❌ Database initialization failed!
    echo Please check MySQL service and try again.
    echo.
    pause
    exit /b 1
)

echo.
echo ✅ Database initialized successfully!
echo.
echo 🚀 Starting backend server...
echo.
echo Server will run on: http://localhost:3000
echo Press Ctrl+C to stop the server
echo.
timeout /t 2 >nul

node server.js