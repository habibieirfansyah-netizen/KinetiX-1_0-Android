Set-Location "D:\KinetiX-1_0-Android"
Copy-Item -Force ".\.backups\KinetiX-before-fase3-20261203-142017.html" ".\KinetiX.html"
node ".\siapkan-apk.js"
Write-Host "Rollback Fase 3 berhasil dipulihkan dari .\.backups\KinetiX-before-fase3-20261203-142017.html" -ForegroundColor Green