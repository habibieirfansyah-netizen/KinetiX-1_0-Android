@echo off
setlocal
cd /d "%~dp0"
if not exist KinetiX.html goto :failed
if not exist node_modules\@capacitor\cli\package.json (
  call npm ci
  if errorlevel 1 goto :failed
)
node siapkan-apk.js
if errorlevel 1 goto :failed
call npx --no-install cap sync android
if errorlevel 1 goto :failed
call android\gradlew.bat -p android assembleDebug
if errorlevel 1 goto :failed
echo APK siap di android\app\build\outputs\apk\debug\KinetiX.apk
exit /b 0
:failed
echo Build gagal. Periksa pesan di atas dan petunjuk di PETUNJUK-ANDROID.md.
exit /b 1
