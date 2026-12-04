# KinetiX 1.1 untuk Android

Aplikasi ini memakai profil pribadi dan waktu perangkat. Untuk pembaruan di HP, buka APK baru saat aplikasi lama masih terpasang dan pilih **Update**. Android memeriksa ID paket dan tanda tangan. Jika tanda tangan berbeda, ekspor data di aplikasi lama sebelum mempertimbangkan pemasangan terpisah.

## Mengedit dan membangun

`KinetiX.html` adalah sumber tampilan, logika, katalog dan media tutorial. File itu juga bisa dibuka sendiri di browser untuk mencoba tampilan. Halaman di browser dan aplikasi di HP memiliki ruang penyimpanan masing-masing.

Proyek memakai Capacitor 6, Gradle 8.14.8, Android SDK Platform 36 dan JDK 17 atau 21. Dari folder ini di Windows, jalankan `BUILD_APK_WINDOWS.bat`. Untuk membuka di Android Studio, jalankan perintah berikut setelah mengekstrak ZIP:

```powershell
npm ci
node siapkan-apk.js
npx --no-install cap sync android
npx --no-install cap open android
```

Setiap kali HTML berubah, jalankan lagi `node siapkan-apk.js` dan `npx --no-install cap sync android` sebelum membangun. `www/index.html` dan `android/app/src/main/assets/public/index.html` dihasilkan dari sumber yang sama.

## Data dan pemulihan

ID paket adalah `com.kinetix.fitness`, kode versi `2`. Penyimpanan WebView tetap memakai kunci `kinetix_prod_state_v1`. Aplikasi menyalin perubahan ke file privat android `no_backup/kinetix-state.json` menggunakan `AtomicFile`. Saat dibuka, aplikasi memeriksa kedua salinan dan memilih revisi valid yang paling baru. Jika keduanya gagal dibaca, penulisan dihentikan untuk menjaga data lama.

Setelah pengguna mengonfirmasi **Hapus data lokal**, file privat hanya berisi penanda penghapusan dan nomor revisi. Penanda itu mencegah WebView mengembalikan profil lama jika proses berhenti sebelum perubahan WebView sempat ditulis ke disk.

Sesi yang belum diselesaikan menyimpan gerakan, set, status timer, serta waktu acuan. Force stop menutup proses. Saat kembali, aplikasi menghitung durasi dari waktu acuan. Menghapus data aplikasi atau mencopot aplikasi menghapus penyimpanan privat. Gunakan **Profil → Data & privasi → Backup JSON** untuk membuat cadangan di lokasi yang dipilih pengguna.

## Bundle rilis

`android\gradlew.bat -p android bundleRelease` membuat `android/app/build/outputs/bundle/release/app-release.aab`. Untuk distribusi Google Play, tanda tangani AAB dengan **upload key** pemilik aplikasi melalui **Build → Generate Signed App Bundle / APK**, lalu unggah ke jalur pengujian. APK yang dibagikan untuk HP pribadi memakai kunci debug. Kunci privat tidak disertakan dalam ZIP.
