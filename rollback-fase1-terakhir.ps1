$ErrorActionPreference = 'Stop'
$root = 'D:\KinetiX-1_0-Android'
$snap = 'D:\KinetiX-1_0-Android\.backups\fase1-20261203-135109\files'
$manifest = Get-Content -Path 'D:\KinetiX-1_0-Android\.backups\fase1-20261203-135109\manifest.json' -Raw | ConvertFrom-Json

Write-Host '=== ROLLBACK FASE 1 (TEMUAN 01 & 02) ===' -ForegroundColor Yellow
foreach ($item in $manifest) {
    $src = Join-Path $snap $item.file
    $dst = Join-Path $root $item.file
    if (Test-Path $src) {
        Copy-Item -Path $src -Destination $dst -Force
        $nowHash = (Get-FileHash -Path $dst -Algorithm SHA256).Hash
        if ($nowHash -ne $item.sha256) {
            throw "Checksum gagal pada $($item.file)"
        }
        Write-Host "[OK] Dipulihkan & terverifikasi: $($item.file)" -ForegroundColor Green
    }
}
$regTest = Join-Path $root 'tests\fase1-regression.test.js'
if (Test-Path $regTest) {
    Remove-Item $regTest -Force
    Write-Host '[OK] Menghapus tests\fase1-regression.test.js' -ForegroundColor Green
}
Write-Host 'Rollback Fase 1 selesai.' -ForegroundColor Cyan
