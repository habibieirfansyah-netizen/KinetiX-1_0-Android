# SOP Rollback KinetiX Android (`D:\KinetiX-1_0-Android`)

Dokumen ini mengatur prosedur standar pengembalian kode proyek **KinetiX** ke kondisi stabil awal (**Milestone v1.0.0-stable**) atau ke *restore point* parsial.

---

## 1. Lokasi Arsip & Titik Pemulihan

| Jenis Cadangan | Lokasi Direktori / File | Cakupan |
| :--- | :--- | :--- |
| **Snapshot Milestone v1.0.0** | `D:\KinetiX-1_0-Android\milestones\v1.0.0-stable\files\` | Seluruh file sumber (`KinetiX.html`, `core/`, `data/`, `assets/`, `android/app/src/`, konfigurasi & skrip build) |
| **Golden Master Eksternal (Read-Only)** | `D:\KinetiX-MASTER-BACKUPS\KinetiX-v1.0.0-STABLE-GOLDEN.zip` | Arsip penuh terkompresi di luar folder proyek utama |
| **Restore Point Harian/Fitur** | `D:\KinetiX-1_0-Android\restore-points\` | Cadangan otomatis sebelum tiap modifikasi skrip |

---

## 2. Prosedur Rollback Penuh ke v1.0.0-stable (Direkomendasikan)

1. **Tutup Android Studio** agar tidak ada file `.java`, `.xml`, atau `.gradle` yang terkunci.
2. Buka **PowerShell** dan jalankan perintah eksekusi satu-klik berikut:
   `powershell -ExecutionPolicy Bypass -File "D:\KinetiX-MASTER-BACKUPS\rollback-to-v1.0.0.ps1"`
3. Buka kembali Android Studio pada folder **`D:\KinetiX-1_0-Android\android`**.
4. Jalankan **Build -> Clean Project**, lalu tekan **Run** untuk memasang ulang APK v1.0.0 ke perangkat Android.

---

## 3. Prosedur Rollback Darurat (Jika Folder `milestones` Terhapus)

Selama file `D:\KinetiX-MASTER-BACKUPS\KinetiX-v1.0.0-STABLE-GOLDEN.zip` ada, menjalankan perintah pada Bagian 2 akan otomatis mengekstrak arsip eksternal tersebut ke `D:\KinetiX-1_0-Android` dan menyinkronkannya kembali.

---

## 4. Prosedur Rollback Parsial (Hanya `KinetiX.html` via Restore Point)

1. Cek daftar ID *restore point* di folder `D:\KinetiX-1_0-Android\restore-points\`.
2. Salin `KinetiX.html` dari folder `restore-points\<ID-pilihan>\` ke `D:\KinetiX-1_0-Android\KinetiX.html`.
3. Jalankan `node siapkan-apk.js` lalu `npx cap sync android`.
