const fs = require('fs');
const path = require('path');

const projectRoot = 'D:\\KinetiX-1_0-Android';
const milestoneDir = path.join(projectRoot, 'milestones', 'v1.0.0-stable');
const extMasterDir = 'D:\\KinetiX-MASTER-BACKUPS';

fs.mkdirSync(milestoneDir, { recursive: true });
fs.mkdirSync(extMasterDir, { recursive: true });

const rollbackScript = `<#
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
$ProjectRoot = "D:\\KinetiX-1_0-Android"
$MilestoneDir = "$ProjectRoot\\milestones\\v1.0.0-stable"
$SnapshotFiles = "$MilestoneDir\\files"
$ExternalMasterDir = "D:\\KinetiX-MASTER-BACKUPS"
$ExternalGoldenZip = "$ExternalMasterDir\\KinetiX-v1.0.0-STABLE-GOLDEN.zip"
$InternalGoldenZip = "$MilestoneDir\\KinetiX-v1.0.0-STABLE-GOLDEN.zip"

Write-Host "=== MEMULAI SOP ROLLBACK KE KINETIX v1.0.0-STABLE ===" -ForegroundColor Cyan

if (-not (Test-Path $ProjectRoot)) {
  Write-Error "Direktori proyek utama tidak ditemukan di $ProjectRoot"
  exit 1
}

Set-Location $ProjectRoot

if (Test-Path "$ProjectRoot\\android\\gradlew.bat") {
  Write-Host "[1/5] Menghentikan Gradle daemon..." -ForegroundColor Yellow
  & "$ProjectRoot\\android\\gradlew.bat" --stop | Out-Null
}

if (-not $SkipEmergencyBackup) {
  $ts = Get-Date -Format "yyyyMMdd-HHmmss"
  $preRollbackDir = "$ProjectRoot\\restore-points\\pre-rollback-$ts"
  New-Item -ItemType Directory -Force -Path $preRollbackDir | Out-Null
  Write-Host "[2/5] Menyimpan cadangan kondisi sebelum rollback ke: $preRollbackDir" -ForegroundColor Yellow

  $itemsToSave = @("KinetiX.html", "core", "data", "assets", "siapkan-apk.js", "capacitor.config.json", "package.json", "android\\app\\src")
  foreach ($item in $itemsToSave) {
    if (Test-Path "$ProjectRoot\\$item") {
      $dest = Join-Path $preRollbackDir $item
      New-Item -ItemType Directory -Force -Path (Split-Path $dest) | Out-Null
      Copy-Item -Path "$ProjectRoot\\$item" -Destination $dest -Recurse -Force
    }
  }
} else {
  Write-Host "[2/5] Cadangan darurat dilewati (-SkipEmergencyBackup)." -ForegroundColor DarkGray
}

Write-Host "[3/5] Memulihkan file sumber Milestone v1.0.0-stable..." -ForegroundColor Yellow

if (Test-Path $SnapshotFiles) {
  Copy-Item -Path "$SnapshotFiles\\*" -Destination $ProjectRoot -Recurse -Force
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

if (Test-Path "$ProjectRoot\\verify-master-v1.js") {
  Write-Host "[4/5] Memverifikasi checksum SHA-256 master..." -ForegroundColor Yellow
  node "$ProjectRoot\\verify-master-v1.js"
} else {
  Write-Host "[4/5] Melewati verifikasi SHA-256 (verify-master-v1.js tidak ditemukan)." -ForegroundColor DarkGray
}

Write-Host "[5/5] Menjalankan siapkan-apk.js dan npx cap sync android..." -ForegroundColor Yellow
node "$ProjectRoot\\siapkan-apk.js"
npx cap sync android

Write-Host ""
Write-Host "=== ROLLBACK KE MILESTONE v1.0.0-STABLE SELESAI ===" -ForegroundColor Green
Write-Host "Langkah selanjutnya di Android Studio:"
Write-Host "  1. Buka D:\\KinetiX-1_0-Android\\android"
Write-Host "  2. Klik File -> Sync Project with Gradle Files"
Write-Host "  3. Klik Build -> Clean Project, lalu Run ke perangkat Android."
`;

const sopLines = [
  '# SOP Rollback KinetiX Android (`D:\\KinetiX-1_0-Android`)',
  '',
  'Dokumen ini mengatur prosedur standar pengembalian kode proyek **KinetiX** ke kondisi stabil awal (**Milestone v1.0.0-stable**) atau ke *restore point* parsial.',
  '',
  '---',
  '',
  '## 1. Lokasi Arsip & Titik Pemulihan',
  '',
  '| Jenis Cadangan | Lokasi Direktori / File | Cakupan |',
  '| :--- | :--- | :--- |',
  '| **Snapshot Milestone v1.0.0** | `D:\\KinetiX-1_0-Android\\milestones\\v1.0.0-stable\\files\\` | Seluruh file sumber (`KinetiX.html`, `core/`, `data/`, `assets/`, `android/app/src/`, konfigurasi & skrip build) |',
  '| **Golden Master Eksternal (Read-Only)** | `D:\\KinetiX-MASTER-BACKUPS\\KinetiX-v1.0.0-STABLE-GOLDEN.zip` | Arsip penuh terkompresi di luar folder proyek utama |',
  '| **Restore Point Harian/Fitur** | `D:\\KinetiX-1_0-Android\\restore-points\\` | Cadangan otomatis sebelum tiap modifikasi skrip |',
  '',
  '---',
  '',
  '## 2. Prosedur Rollback Penuh ke v1.0.0-stable (Direkomendasikan)',
  '',
  '1. **Tutup Android Studio** agar tidak ada file `.java`, `.xml`, atau `.gradle` yang terkunci.',
  '2. Buka **PowerShell** dan jalankan perintah eksekusi satu-klik berikut:',
  '   `powershell -ExecutionPolicy Bypass -File "D:\\KinetiX-MASTER-BACKUPS\\rollback-to-v1.0.0.ps1"`',
  '3. Buka kembali Android Studio pada folder **`D:\\KinetiX-1_0-Android\\android`**.',
  '4. Jalankan **Build -> Clean Project**, lalu tekan **Run** untuk memasang ulang APK v1.0.0 ke perangkat Android.',
  '',
  '---',
  '',
  '## 3. Prosedur Rollback Darurat (Jika Folder `milestones` Terhapus)',
  '',
  'Selama file `D:\\KinetiX-MASTER-BACKUPS\\KinetiX-v1.0.0-STABLE-GOLDEN.zip` ada, menjalankan perintah pada Bagian 2 akan otomatis mengekstrak arsip eksternal tersebut ke `D:\\KinetiX-1_0-Android` dan menyinkronkannya kembali.',
  '',
  '---',
  '',
  '## 4. Prosedur Rollback Parsial (Hanya `KinetiX.html` via Restore Point)',
  '',
  '1. Cek daftar ID *restore point* di folder `D:\\KinetiX-1_0-Android\\restore-points\\`.',
  '2. Salin `KinetiX.html` dari folder `restore-points\\<ID-pilihan>\\` ke `D:\\KinetiX-1_0-Android\\KinetiX.html`.',
  '3. Jalankan `node siapkan-apk.js` lalu `npx cap sync android`.'
];

const sopContent = sopLines.join('\r\n') + '\r\n';
const rbNormalized = rollbackScript.replace(/\r?\n/g, '\r\n');

fs.writeFileSync(path.join(milestoneDir, 'rollback-to-v1.0.0.ps1'), rbNormalized, 'utf8');
fs.writeFileSync(path.join(extMasterDir, 'rollback-to-v1.0.0.ps1'), rbNormalized, 'utf8');
fs.writeFileSync(path.join(projectRoot, 'SOP-ROLLBACK.md'), sopContent, 'utf8');
fs.writeFileSync(path.join(extMasterDir, 'SOP-ROLLBACK.md'), sopContent, 'utf8');

console.log('SUKSES! rollback-to-v1.0.0.ps1 dan SOP-ROLLBACK.md berhasil diperbarui di proyek & D:\\KinetiX-MASTER-BACKUPS.');
