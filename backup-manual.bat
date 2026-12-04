@echo off
cd /d "%~dp0"
echo ====================================================================
echo   KINETIX OFFLINE MANUAL BACKUP
echo ====================================================================
set /p label="Masukkan nama catatan backup (contoh: sebelum-ubah-warna): "
if "%label%"=="" set label=manual-offline
node -e "require('./backup-helper').createRestorePoint(process.argv[1])" "%label%"
echo.
pause