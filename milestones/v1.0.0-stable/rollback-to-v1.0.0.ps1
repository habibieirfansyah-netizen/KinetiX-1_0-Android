<#
.SYNOPSIS
  SOP Rollback Otomatis ke KinetiX Milestone v1.0.0-stable
.DESCRIPTION
  Mengembalikan seluruh file sumber proyek ke kondisi stabil awal v1.0.0,
  membuat cadangan darurat kondisi sebelum rollback, lalu menyinkronkan Capacitor.
#>

param(
  [switch]$SkipEmergencyBackup
)

$ErrorActionPreference = "Stop"
$ProjectRoot = "D:\KinetiX-1_0-Android"
$MilestoneDir = "$ProjectRoot\milestones\v1.0.0-stable"
$SnapshotFiles = "$MilestoneDir\files"
$ExternalMasterDir = "D:\KinetiX-MASTER-BACKUPS"
$ExternalGoldenZip = "$ExternalMasterDir\KinetiX-v1.0.0-STABLE-GOLDEN.zip"
$InternalGoldenZip = "$MilestoneDir\KinetiX-v1.0.0-STABLE-GOLDEN.zip"

Write-Host "=== MEMULAI SOP ROLLBACK KE KINETIX v1.0.0-STABLE ===" -ForegroundColor Cyan

if (-not (Test-Path $ProjectRoot)) {
  Write-Error "Direktori proyek utama tidak ditemukan di $ProjectRoot"
  exit 1
}

Set-Location $ProjectRoot

if (Test-Path "$ProjectRoot\android\gradlew.bat") {
  Write-Host "[1/5] Menghentikan Gradle daemon..." -ForegroundColor Yellow
  & "$ProjectRoot\android\gradlew.bat" --stop | Out-Null
}

if (-not $SkipEmergencyBackup) {
  $ts = Get-Date -Format "yyyyMMdd-HHmmss"
  $preRollbackDir = "$ProjectRoot\restore-points\pre-rollback-$ts"
  New-Item -ItemType Directory -Force -Path $preRollbackDir | Out-Null
  Write-Host "[2/5] Menyimpan cadangan kondisi sebelum rollback ke: $preRollbackDir" -ForegroundColor Yellow

  $itemsToSave = @("KinetiX.html", "core", "data", "assets", "siapkan-apk.js", "capacitor.config.json", "package.json", "android\app\src")
  foreach ($item in $itemsToSave) {
    if (Test-Path "$ProjectRoot\$item") {
      $dest = Join-Path $preRollbackDir $item
      New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
      Copy-Item -Path "$ProjectRoot\$item" -Destination $dest -Recurse -Force
    }
  }
} else {
  Write-Host "[2/5] Cadangan darurat dilewati (-SkipEmergencyBackup)." -ForegroundColor DarkGray
}

Write-Host "[3/5] Memulihkan file sumber Milestone v1.0.0-stable..." -ForegroundColor Yellow

if (Test-Path $SnapshotFiles) {
  Copy-Item -Path "$SnapshotFiles\*" -Destination $ProjectRoot -Recurse -Force
  Write-Host "      Sumber pemulihan: Snapshot lokal ($SnapshotFiles)" -ForegroundColor Green
} elseif (Test-Path $ExternalGoldenZip) {
  Expand-Archive -Path $ExternalGoldenZip -DestinationPath $ProjectRoot -Force
  Write-Host "      Sumber pemulihan: Golden Master Eksternal ($ExternalGoldenZip)" -ForegroundColor Green
} elseif (Test-Path $InternalGoldenZip) {
  Expand-Archive -Path $InternalGoldenZip -DestinationPath $ProjectRoot -Force
  Write-Host "      Sumber pemulihan: Golden Master Lokal ($InternalGoldenZip)" -ForegroundColor Green
} else {
  Write-Error "GAGAL: Tidak ada sumber snapshot maupun arsip Golden Master v1.0.0 yang ditemukan!"
  exit 1
}

if (Test-Path "$ProjectRoot\verify-master-v1.js") {
  Write-Host "[4/5] Memverifikasi checksum SHA-256 master..." -ForegroundColor Yellow
  node "$ProjectRoot\verify-master-v1.js"
} else {
  Write-Host "[4/5] Melewati verifikasi SHA-256 (verify-master-v1.js tidak ditemukan)." -ForegroundColor DarkGray
}

Write-Host "[5/5] Menjalankan siapkan-apk.js dan npx cap sync android..." -ForegroundColor Yellow
node "$ProjectRoot\siapkan-apk.js"
npx cap sync android

Write-Host ""
Write-Host "=== ROLLBACK KE MILESTONE v1.0.0-STABLE SELESAI ===" -ForegroundColor Green
Write-Host "Langkah selanjutnya di Android Studio:"
Write-Host "  1. Buka D:\KinetiX-1_0-Android\android"
Write-Host "  2. Klik File -> Sync Project with Gradle Files"
Write-Host "  3. Klik Build -> Clean Project, lalu Run ke perangkat Android."
