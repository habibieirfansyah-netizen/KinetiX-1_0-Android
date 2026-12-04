Set-Location "D:\KinetiX-1_0-Android"
[System.IO.Directory]::SetCurrentDirectory("D:\KinetiX-1_0-Android")
$ErrorActionPreference = "Stop"

$masterFile = ".\.backups\KinetiX-MASTER.html"
$manifestFile = ".\.backups\master-manifest.json"
$targetFile = ".\KinetiX.html"

if (-not (Test-Path $masterFile)) { throw "File master tidak ditemukan: $masterFile" }

if (Test-Path $manifestFile) {
    $meta = Get-Content $manifestFile -Encoding UTF8 | ConvertFrom-Json
    $actualHash = (Get-FileHash -Path $masterFile -Algorithm SHA256).Hash
    if ($meta.sha256 -and $actualHash -ne $meta.sha256) {
        throw "Peringatan: Hash SHA-256 KinetiX-MASTER.html tidak cocok dengan manifest!"
    }
}

$ts = Get-Date -Format "yyyyMMdd-HHmmss"
Copy-Item -Path $targetFile -Destination ".\.backups\KinetiX-before-rollback-$ts.html" -Force
Copy-Item -Path $masterFile -Destination $targetFile -Force

Write-Host "[OK] KinetiX.html berhasil di-rollback ke versi Master ($($meta.versionName))." -ForegroundColor Green
node ".\siapkan-apk.js"
npx cap sync android
