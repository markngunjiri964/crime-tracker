@echo off
REM Crime Tracker — Windows Setup Script
setlocal enabledelayedexpansion

echo ============================================
echo   Crime Tracker — Windows Setup
echo ============================================
echo.

REM ── Check PHP ───────────────────────────────────────────────
where php >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] PHP not found. Install PHP 8.1+ with PDO MySQL extension.
    exit /b 1
)
echo   [ok] PHP found

REM ── Check MySQL ─────────────────────────────────────────────
where mysql >nul 2>&1
if %ERRORLEVEL% neq 0 (
    echo [ERROR] MySQL client not found. Install MySQL 8.0+.
    exit /b 1
)
echo   [ok] MySQL found

REM ── Configuration ───────────────────────────────────────────
if "%DB_HOST%"=="" set "DB_HOST=127.0.0.1"
if "%DB_PORT%"=="" set "DB_PORT=3306"
if "%DB_NAME%"=="" set "DB_NAME=crime_tracker"
if "%DB_USER%"=="" set "DB_USER=root"
if "%DB_PASS%"=="" set "DB_PASS="

set SCRIPT_DIR=%~dp0

REM Remove trailing backslash
if "%SCRIPT_DIR:~-1%"=="\" set "SCRIPT_DIR=%SCRIPT_DIR:~0,-1%"

REM ── Create database ─────────────────────────────────────────
echo.
echo Creating database '%DB_NAME%'...

if not "%DB_PASS%"=="" (
    mysql -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -p%DB_PASS% < "%SCRIPT_DIR%\database\schema.sql"
) else (
    mysql -h %DB_HOST% -P %DB_PORT% -u %DB_USER% < "%SCRIPT_DIR%\database\schema.sql"
)
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to import schema. Check your MySQL credentials.
    exit /b 1
)
echo   [ok] Schema imported

REM ── Import seed data ────────────────────────────────────────
echo Importing seed data...

if not "%DB_PASS%"=="" (
    mysql -h %DB_HOST% -P %DB_PORT% -u %DB_USER% -p%DB_PASS% %DB_NAME% < "%SCRIPT_DIR%\database\seed_data.sql"
) else (
    mysql -h %DB_HOST% -P %DB_PORT% -u %DB_USER% %DB_NAME% < "%SCRIPT_DIR%\database\seed_data.sql"
)
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Failed to import seed data.
    exit /b 1
)
echo   [ok] Seed data imported

echo.
echo ============================================
echo   Setup Complete
echo.
echo   Backend : http://localhost:8000
echo   Frontend: http://localhost:8080
echo.
echo   Start server:
echo     php -S localhost:8000 -t backend/public
echo ============================================

endlocal
