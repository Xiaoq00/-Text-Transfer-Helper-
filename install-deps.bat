@echo off
chcp 65001 >nul
title Install Dependencies
echo.
echo ========================================
echo  Installing Missing Dependencies
echo ========================================
echo.

echo [1] Checking Node.js...
set "NODE_EXE=D:\Program Files\nodejs\node.exe"
if exist "%NODE_EXE%" (
    echo [OK] Node.js found
) else (
    echo [ERROR] Node.js not found
    echo Please install Node.js from https://nodejs.org/
    pause
    exit /b 1
)
echo.

echo [2] Installing electron...
echo Using: %NODE_EXE%
echo.
"%NODE_EXE%" "D:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" install electron@^41.2.0 --save-dev
if errorlevel 1 (
    echo [ERROR] Failed to install electron
    pause
    exit /b 1
)
echo [OK] electron installed
echo.

echo [3] Installing electron-builder...
"%NODE_EXE%" "D:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" install electron-builder@^25.1.8 --save-dev
if errorlevel 1 (
    echo [ERROR] Failed to install electron-builder
    pause
    exit /b 1
)
echo [OK] electron-builder installed
echo.
echo [4] Installing all dependencies...
"%NODE_EXE%" "D:\Program Files\nodejs\node_modules\npm\bin\npm-cli.js" install
if errorlevel 1 (
    echo [ERROR] Failed to install all dependencies
    pause
    exit /b 1
)
echo [OK] All dependencies installed
echo.
echo ========================================
echo  Dependencies Installed!
echo ========================================
echo.
echo Now you can run the application:
echo - Double click run-app.bat
echo - Or build exe with build-exe.bat
echo.
pause
