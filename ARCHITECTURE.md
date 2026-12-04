# KinetiX — Panduan Arsitektur & Maintenance (Milestone v1.0)

Dokumen ini menjadi acuan teknis bagi programmer yang memelihara `KinetiX.html` (single-file web app) dan sinkronisasi build Android Capacitor di `D:\KinetiX-1_0-Android`.

## 1. Struktur Proyek & Build Pipeline
- **`KinetiX.html`**: Sumber kebenaran utama (HTML, CSS Design Tokens, dan seluruh modul JS dengan penanda `#MODULE:`).
- **`siapkan-apk.js`**: Menyalin dan menyiapkan aset web dari `KinetiX.html` ke folder `www/`.
- **`npx cap sync android`**: Menyinkronkan hasil `www/` ke proyek native `android/`.
- **`.backups/KinetiX-MASTER.html` & `rollback-to-master.ps1`**: Titik pemulihan terverifikasi SHA-256.

> **Aturan Wajib:** Jangan mengedit file di dalam `www/` atau `android/app/src/main/assets/public/` secara manual karena akan tertimpa setiap kali `node .\siapkan-apk.js` dijalankan.

## 2. Peta Modul Utama (`#MODULE:` di `KinetiX.html`)
| Modul | Tanggung Jawab | Catatan Maintenance |
| :--- | :--- | :--- |
| `DESIGN_TOKENS` | Variabel warna tema (`dark`, `light`, `amoled`, `crimson`, `nord`) | Gunakan `var(--bg-surface)` / `var(--bg-canvas)` agar elemen sticky otomatis adaptif terhadap mode *Daylight · Terang*. |
| `STORAGE_AND_SYNC` | `StorageVault` & `SyncEngine` (`localStorage` + *debounced save*) | Jangan panggil `PhoneStore.save()` secara sinkron di dalam loop UI. Gunakan `SyncEngine.markDirty()` (debounce 320ms + flush otomatis saat `pagehide`/`visibilitychange`). |
| `PRO_ANALYTICS_ENGINE` | Kalkulasi tren berat badan, True TDEE, dan deteksi *deload* | Menggunakan memoization `_insightCacheKey` agar tetap `O(1)` pada dataset > 4.000 hari. |
| `SCHEDULE_ENGINE` | Jadwal mingguan (`Min`–`Sab`), kalender bulanan, & *Month/Year Picker* | Kalender memakai *event delegation* (`grid.onclick`) dan *innerHTML* batching agar `MutationObserver` tidak memindai 42 sel satu per satu. |
| `WORKOUT_ENGINE` | Sesi latihan aktif, *stopwatch*, input set, & evaluasi progres | Input set kosong memakai `placeholder="-"` dengan flag `set.entered.{w,r,rir}` sehingga `0` hanya dianggap valid bila diketik eksplisit. |
| `TIMER_ENGINE` | Timer istirahat antar-set & sinkronisasi tinggi `.topbar` | Menggunakan `ResizeObserver` idempoten (`tb._roAttached`) untuk memperbarui CSS variable `--topbar-height`. |
| `GAMIFICATION_ENGINE` | XP, level, *achievement*, & perhitungan *streak* | `getBestStreak()` memakai *cache* berbasis jumlah entri dan iterasi `Date.UTC` tanpa alokasi objek `Date` berulang. |
| `PROFILE_AVATAR_ENGINE` | Unggah, pratinjau layar penuh, ganti, dan hapus foto profil | Selalu validasi prefix `data:image/` dan pasang fallback `onerror` ke inisial nama pengguna. |
| `APP_CONTROLLER` | Routing tab (`switchTab`), dirty-flag per tab, & paginasi riwayat | Gunakan `App._refreshScheduleFast()` untuk pembaruan jadwal ringan tanpa mengurutkan ulang ribuan riwayat sesi. |

## 3. Konvensi & Guardrail untuk Kontributor
1. **Encoding UTF-8 Wajib:** Saat memodifikasi `KinetiX.html` lewat PowerShell atau script lain, selalu baca dan tulis menggunakan `[System.Text.UTF8Encoding]::new($false)` (UTF-8 tanpa BOM) agar simbol `×`, `→`, `–`, `•`, dan `✓` tidak rusak menjadi `?`.
2. **Skala Data Besar (4.000+ Hari):** Hindari `Object.values(State.schedule.completedDates).sort()` di jalur interaksi cepat (klik jadwal, ganti bulan, pindah tab). Gunakan paginasi (`historyPageSize = 50`) dan *cache key* deterministik.
3. **Wadah Kosong pada Mode Manual:** Elemen `#wo-sticky-timers` otomatis diberi kelas `hidden` saat `s.manualSession && !s.readOnly` agar tidak menyisakan bingkai kosong di layar.

## 4. Prosedur Rollback Cepat
Jika perubahan baru menimbulkan regresi, jalankan di PowerShell:

    Set-Location "D:\KinetiX-1_0-Android"
    .\rollback-to-master.ps1

Skrip akan mencadangkan kondisi terakhir, memulihkan `KinetiX-MASTER.html` setelah memverifikasi hash SHA-256, lalu menjalankan `siapkan-apk.js` dan `npx cap sync android`.