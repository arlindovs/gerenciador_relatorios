@echo off
:: ============================================
:: Start Backend and Frontend Servers
:: ============================================

:: Get the directory where this script is located
set "ROOT_DIR=%~dp0"
set "ROOT_DIR=%ROOT_DIR:~0,-1%"

echo ============================================
echo  Gerenciador de Relatorios - Starting Servers
echo ============================================
echo.
echo Root: %ROOT_DIR%
echo.

:: Check if Windows Terminal is available
where wt >nul 2>nul
if %ERRORLEVEL% neq 0 (
    echo [INFO] Windows Terminal not found, using separate CMD windows...
    echo.
    start "Backend - Gerenciador" cmd /k "cd /d "%ROOT_DIR%\backend" && npm run dev"
    timeout /t 2 >nul
    start "Frontend - Gerenciador" cmd /k "cd /d "%ROOT_DIR%\frontend" && npm run dev"
    echo Servers started in separate windows!
    timeout /t 3 >nul
    exit /b 0
)

echo [INFO] Windows Terminal found, opening tabs...
echo.

:: Start Windows Terminal with two tabs
wt -w 0 nt -d "%ROOT_DIR%\backend" --title "Backend" cmd /k "npm run dev" ; nt -d "%ROOT_DIR%\frontend" --title "Frontend" cmd /k "npm run dev"

if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to open Windows Terminal. Using fallback...
    start "Backend - Gerenciador" cmd /k "cd /d "%ROOT_DIR%\backend" && npm run dev"
    timeout /t 2 >nul
    start "Frontend - Gerenciador" cmd /k "cd /d "%ROOT_DIR%\frontend" && npm run dev"
)

echo.
echo Done!
timeout /t 3 >nul
