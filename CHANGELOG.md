# Changelog KinetiX

## [Milestone v1.0] - 2026-12-03 20:41 (milestone-v1.0-20261203-204134)
### Perbaikan & Optimasi
- **Performa 4.000+ Hari:** Debounce penyimpanan `SyncEngine.markDirty()` (320ms + flush `pagehide`), memoization `getBestStreak()` & `computeInsights()`, serta jalur cepat `App._refreshScheduleFast()` untuk perubahan jadwal.
- **Kalender & Navigasi:** *Event delegation* pada kalender & strip hari, penyaringan `MutationObserver`, serta *Month/Year Picker* interaktif pada header kalender dengan rentang tahun dinamis.
- **Sesi Latihan & Timer:** Sticky timer dikunci presisi di bawah `.topbar` via `ResizeObserver`, warna adaptif `var(--bg-surface)` untuk mode *Daylight · Terang*, penyembunyian otomatis wadah timer kosong pada *Latihan Manual*, dan input set kosong bertanda `-`.
- **Profil & Evaluasi:** Fallback foto avatar rusak + tombol Ganti/Hapus foto, serta pembersihan seluruh karakter simbol (`×`, `→`, `–`, `•`) pada evaluasi sesi.