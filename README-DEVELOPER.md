# KinetiX - Developer Handover & Architecture Guide

## 1. Gambaran Arsitektur
Aplikasi ini adalah Hybrid Mobile App berbasis HTML5, CSS3, dan Vanilla JavaScript yang dibungkus menggunakan Capacitor untuk Android.
Seluruh antarmuka dan business logic dikonsolidasikan di dalam `KinetiX.html` agar portabel dan bebas ketergantungan bundler eksternal saat runtime.

## 2. Struktur File Proyek
- `KinetiX.html` : Sumber utama aplikasi (CSS variables & themes, DOM views, dan seluruh JS Engines).
- `KinetiX.master.html` : Referensi master stabil awal (jangan diubah/dihapus).
- `siapkan-apk.js` : Skrip build yang menyalin dan menyiapkan aset web ke direktori `www/` sebelum sinkronisasi Capacitor.
- `android/app/src/main/java/com/kinetix/fitness/KinetixDisk.java` : Plugin Native Android untuk persistensi JSON (`kinetix-state.json`) dan alarm Rest Timer dengan Android AudioFocus.
- `backup-helper.js` & `restore-points.txt` : Sistem versioning & snapshot otomatis sebelum modifikasi kode.
- `SOP-IMPLEMENTASI-DAN-ROLLBACK.txt` : Panduan operasional standar implementasi & pemulihan darurat.

## 3. Daftar Modul di Dalam `KinetiX.html`
Gunakan pencarian `#MODULE:` di editor untuk melompat cepat antar bagian:
1. Design Tokens & Themes : Tema standar, `data-skin="winamp"`, dan tema cyberpunk.
2. `EXERCISE_DB` : Database gerakan lengkap (`bodyPart`, `muscle`, `equipment`, `isCompound`, `assisted`, `contraindications`).
3. `BiometricEngine` : Perhitungan BMR, TDEE, makronutrien, serta target rep/RIR sesuai tujuan latihan.
4. `ScheduleEngine` : Jadwal latihan mingguan, deteksi kelelahan CNS, dan kalender riwayat.
5. `LoadIntelligence` : Pencarian performa terakhir (gerakan sama/mirip) dan rekomendasi beban sesi berikutnya.
6. `WorkoutEngine` : Manajemen sesi aktif, filter keamanan cedera, saran RIR pasca-set, dan evaluasi Personal Trainer.
7. `TimerEngine` : Stopwatch sesi & Rest Timer antar-set yang terhubung ke `KinetixDisk.playRestAlarm()`.

## 4. Alur Build & Deploy ke Android
Setiap selesai mengubah `KinetiX.html`, jalankan:
```bash
node siapkan-apk.js
npx cap sync android
```
Lalu buka folder `android/` di Android Studio dan tekan Run atau Build Bundle(s) / APK(s).
