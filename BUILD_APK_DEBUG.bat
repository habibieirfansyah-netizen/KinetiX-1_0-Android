@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"
set "LOG=%~dp0build-log.txt"
echo === KinetiX build %date% %time% === > "%LOG%"

echo [1/5] Cek Java ^(harus 17-21^)...
set "JH="
for %%L in (C D E F G) do (
  for %%V in (21 17) do (
    for /d %%D in ("%%L:\Program Files\Eclipse Adoptium\jdk-%%V*" "%%L:\Program Files\Java\jdk-%%V*" "%%L:\Program Files\Microsoft\jdk-%%V*" "%%L:\Program Files\Zulu\zulu-%%V*" "%%L:\Program Files\Amazon Corretto\jdk%%V*") do if not defined JH if exist "%%~D\bin\java.exe" set "JH=%%~D"
  )
)
if not defined JH for %%L in (C D E F G) do (
  if not defined JH if exist "%%L:\Program Files\Android\Android Studio\jbr\bin\java.exe" set "JH=%%L:\Program Files\Android\Android Studio\jbr"
)
if defined JH set "JAVA_HOME=%JH%"
if defined JAVA_HOME set "PATH=%JAVA_HOME%\bin;%PATH%"
echo JAVA_HOME=%JAVA_HOME% >> "%LOG%"
where java >nul 2>&1
if errorlevel 1 goto :nojava
java -version >> "%LOG%" 2>&1
java -version
set "JV="
for /f "tokens=3" %%V in ('java -version 2^>^&1 ^| findstr /i "version"') do if not defined JV set "JV=%%~V"
for /f "delims=." %%M in ("%JV%") do set "JM=%%M"
if %JM% GTR 21 goto :badjava
if %JM% LSS 17 goto :badjava
goto :javaok
:nojava
echo GAGAL: Java tidak ditemukan. Pasang Android Studio atau JDK 17/21.
echo GAGAL: Java tidak ditemukan >> "%LOG%"
goto :end
:badjava
echo GAGAL: Java versi %JM% tidak cocok. Gradle butuh JDK 17 atau 21.
echo Pasang Temurin JDK 21 ^(adoptium.net, pilih Windows x64 .msi^), lalu jalankan ulang.
echo GAGAL: Java versi %JM% tidak cocok >> "%LOG%"
goto :end
:javaok

echo [2/5] Cek Node...
node -v >> "%LOG%" 2>&1
node -v
if errorlevel 1 ( echo GAGAL: Node.js tidak ditemukan. & goto :end )

echo [3/5] Cari Android SDK...
set "SDK="
if defined ANDROID_HOME if exist "%ANDROID_HOME%\platforms" set "SDK=%ANDROID_HOME%"
if not defined SDK if defined ANDROID_SDK_ROOT if exist "%ANDROID_SDK_ROOT%\platforms" set "SDK=%ANDROID_SDK_ROOT%"
if not defined SDK if exist "%LOCALAPPDATA%\Android\Sdk\platforms" set "SDK=%LOCALAPPDATA%\Android\Sdk"
for %%L in (C D E F G) do (
  if not defined SDK if exist "%%L:\Android\Sdk\platforms" set "SDK=%%L:\Android\Sdk"
  if not defined SDK if exist "%%L:\Program Files\Android\Sdk\platforms" set "SDK=%%L:\Program Files\Android\Sdk"
  if not defined SDK if exist "%%L:\Android\sdk\platforms" set "SDK=%%L:\Android\sdk"
)
if not defined SDK (
  echo SDK tidak ditemukan otomatis. Di Android Studio: Settings ^> Android SDK ^> "Android SDK Location".
  set /p "SDK=Ketik lokasi Android SDK lalu Enter: "
)
if not exist "!SDK!\platforms" (
  echo GAGAL: folder "!SDK!\platforms" tidak ada. Pasang SDK Platform lewat Android Studio.
  echo GAGAL: SDK tidak valid: !SDK! >> "%LOG%"
  goto :end
)
set "SDKP=!SDK:\=\\!"
> android\local.properties echo sdk.dir=!SDKP!
echo SDK: !SDK!
type android\local.properties >> "%LOG%"
if not exist "!SDK!\platforms\android-36" echo PERINGATAN: SDK Platform 36 belum terpasang. Pasang lewat SDK Manager bila Gradle gagal.

echo [4/5] Siapkan web dan sinkronisasi Capacitor...
if not exist node_modules\@capacitor\cli\package.json call npm ci >> "%LOG%" 2>&1
if errorlevel 1 ( echo GAGAL di npm ci. Lihat build-log.txt & goto :end )
node siapkan-apk.js >> "%LOG%" 2>&1
if errorlevel 1 ( echo GAGAL di siapkan-apk.js. Lihat build-log.txt & goto :end )
call npx --no-install cap sync android >> "%LOG%" 2>&1
if errorlevel 1 ( echo GAGAL di cap sync. Lihat build-log.txt & goto :end )

echo [5/5] Bangun APK ^(pertama kali bisa 5-15 menit, butuh internet^)...
call android\gradlew.bat -p android assembleDebug --stacktrace >> "%LOG%" 2>&1
if errorlevel 1 ( echo GAGAL di Gradle. Lihat build-log.txt & goto :end )

echo.
echo SUKSES. APK: android\app\build\outputs\apk\debug\
:end
echo.
echo Log lengkap: %LOG%
pause
