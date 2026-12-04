const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

// 1. Buat Restore Point otomatis sebelum memodifikasi KinetiX.html
const rp = createRestorePoint('unified-ascii-safe-i18n-verified');

const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const startMarker = '/* =========================================================================\n       #MODULE: I18N_TRANSLATOR';
const endMarker = '/* #END_MODULE: I18N_TRANSLATOR */';
const sIdx = html.indexOf(startMarker);
const eIdx = html.indexOf(endMarker);
if (sIdx < 0 || eIdx < 0) throw new Error('Blok #MODULE: I18N_TRANSLATOR tidak ditemukan.');

const oldBlock = html.slice(sIdx, eIdx + endMarker.length);

// Normalisasi murni ASCII untuk pencocokan kamus (kebal dash, derajat, plus-minus, kali, titik tengah)
const normKey = (s) => String(s || '')
  .replace(/[\u2013\u2014]/g, '-')
  .replace(/\u00b0/g, 'deg')
  .replace(/\u00b1/g, '+-')
  .replace(/\u00d7/g, 'x')
  .replace(/\u00b7/g, '.')
  .replace(/\s+/g, ' ')
  .trim()
  .toLowerCase();

// 2. Ambil 308 terjemahan tutorial gerakan & pasangkan ulang langsung ke EXERCISE_DB
const cuesMapMatch = oldBlock.match(/const CUES_EN_MAP = (\{[\s\S]*?\n\s*\});/);
if (!cuesMapMatch) throw new Error('CUES_EN_MAP tidak ditemukan.');
const rawCuesMap = JSON.parse(cuesMapMatch[1]);

const normCuesMap = {};
for (const [k, v] of Object.entries(rawCuesMap)) {
  normCuesMap[normKey(k)] = v;
}

// Ambil juga EXACT_MAP lama bila ada, lalu normalisasi key-nya
const oldExactMatch = oldBlock.match(/const EXACT_MAP = (\{[\s\S]*?\n\s*\});/);
const mergedDict = {};
if (oldExactMatch) {
  const parsedOld = JSON.parse(oldExactMatch[1]);
  for (const [k, v] of Object.entries(parsedOld)) {
    const nk = normKey(k);
    if (nk && !nk.includes('?')) mergedDict[nk] = v;
  }
}

// 3. Kamus lengkap pure-ASCII mencakup semua 7 screenshot & seluruh skenario menu
const RAW_DICT_PAIRS = [
  // Navigasi & Umum
  ["Beranda", "Home"],
  ["Latihan", "Workout"],
  ["Nutrisi", "Nutrition"],
  ["Biometrik", "Biometrics"],
  ["Profil", "Profile"],
  ["Kembali", "Back"],
  ["Tutup", "Close"],
  ["Simpan", "Save"],
  ["Batal", "Cancel"],
  ["Batal Edit", "Cancel Edit"],
  ["Hapus", "Delete"],
  ["Hapus Foto", "Delete Photo"],
  ["Hapus Evaluasi", "Delete Evaluation"],
  ["Hapus data lokal", "Delete local data"],
  ["Hapus data lokal?", "Delete local data?"],
  ["Edit", "Edit"],
  ["Edit Hasil", "Edit Results"],
  ["Edit Evaluasi", "Edit Evaluation"],
  ["Selesai", "Done"],
  ["Lanjut", "Continue"],
  ["Mulai", "Start"],
  ["Lewati", "Skip"],
  ["Reset", "Reset"],
  ["Semua", "All"],
  ["Tambah", "Add"],
  ["Konfirmasi Perubahan", "Confirm Changes"],
  ["Konfirmasi Perubahan Profil:", "Confirm Profile Changes:"],
  ["Simpan Perubahan", "Save Changes"],
  ["Simpan Link", "Save Link"],
  ["Salin Semua Config", "Copy All Config"],
  ["Buka pengaturan", "Open settings"],
  ["Kembali ke FREE", "Switch back to FREE"],

  // Beranda & Jadwal
  ["Atur profil latihan pribadimu", "Set up your personal training profile"],
  ["Belum dipilih", "Not selected"],
  ["Tujuan Utama", "Primary Goal"],
  ["Alat Latihan", "Training Equipment"],
  ["Mulai Latihan Sekarang", "Start Workout Now"],
  ["Peringatan pemulihan:", "Recovery warning:"],
  ["Turunkan intensitas 10% (RIR 3) atau batalkan sesi jika lelah.", "Lower intensity by 10% (RIR 3) or cancel the session if fatigued."],
  ["Kalori", "Calories"],
  ["Hari Latihan", "Training Days"],
  ["Jadwal Latihan", "Training Schedule"],
  ["Ketuk hari untuk ganti aktif/istirahat. 6-7 hari memicu peringatan CNS.", "Tap a day to toggle active/rest. 6\u20137 days triggers a CNS warning."],
  ["Kalender Latihan & Riwayat", "Workout Calendar & History"],
  ["Kalender Latihan", "Workout Calendar"],
  ["Jadwal", "Scheduled"],
  ["Belum terjadi", "Not yet occurred"],
  ["Ketuk tanggal yang sudah lewat untuk membuka log latihan.", "Tap past dates to open the workout log."],
  ["Ketuk tanggal yang sudah lewat untuk membuka log atau menambahkan catatan latihan manual.", "Tap past dates to open the log or add a manual workout entry."],
  ["Ketuk tanggal lampau untuk membuka log. Catatan manual tersedia di Kinetix Pro.", "Tap a past date to open the log. Manual logging is available in Kinetix Pro."],
  ["Catatan manual tersedia di Kinetix Pro", "Manual logging is available in Kinetix Pro"],
  ["ketuk untuk mencatat latihan manual", "tap to log a manual workout"],
  ["Ketuk untuk Opsi", "Tap for Options"],
  ["Riwayat Latihan & PR", "Workout History & PRs"],
  ["Sesi yang selesai dan rekor beban terbaik Anda.", "Completed sessions and your personal weight records."],
  ["Pilih sesi untuk membuka log latihan.", "Select a session to view workout log."],
  ["Belum ada sesi. Selesaikan sesi di tab Latihan untuk mencatat riwayat.", "No sessions yet. Complete a session in the Workout tab to log history."],
  ["Belum ada sesi", "No sessions yet"],
  ["Lihat atau edit", "View or edit"],
  ["Durasi tidak dicatat", "Duration not recorded"],
  ["durasi belum dicatat", "duration not recorded"],
  ["Sesi tersimpan", "Session saved"],
  ["Latihan aktif", "Active workout"],
  ["Latihan (sesi aktif, ketuk untuk kembali)", "Workout (active session, tap to return)"],
  ["sesi aktif, ketuk untuk kembali", "active session, tap to return"],
  ["Lihat daftar semua PR", "View all PRs"],
  ["Belum ada PR. Rekor akan muncul di sini.", "No PRs yet. Records will appear here."],
  ["Tidak ada PR", "No PRs"],
  ["Semua Personal Record", "All Personal Records"],
  ["REKOR BEBAN PR", "PR WEIGHT RECORD"],
  ["Pilih satu rekor untuk melihat sertifikat pencapaiannya.", "Select a record to view its achievement certificate."],
  ["Belum ada Personal Record. Selesaikan set dengan beban terbaik untuk mulai mengumpulkan rekor.", "No Personal Records yet. Complete sets with your best lifts to start collecting records."],
  ["Kesiapan Sistem Saraf & Deteksi Deload", "Nervous System Readiness & Deload Detection"],
  ["READINESS SISTEM SARAF", "NERVOUS SYSTEM READINESS"],
  ["TREN E1RM BLOK INI", "BLOCK E1RM TREND"],
  ["Deteksi Plateau & Deload Otomatis Lintas Sesi", "Automatic Cross-Session Plateau & Deload Detection"],
  ["Progres e1RM stabil (+2.4% / siklus) - belum diperlukan deload.", "e1RM progress is steady (+2.4% / cycle) \u2014 no deload needed yet."],
  ["Evaluasi Progres", "Progress Evaluation"],
  ["Sisa Kalori & Protein", "Remaining Calories & Protein"],
  ["Jadwal 3x/Minggu", "3x/Week Schedule"],
  ["Kembali ke target dasar", "Reset to base target"],
  ["Koreksi yang disarankan sudah aktif", "Suggested adjustment is already active"],
  ["Tidak ada koreksi baru yang disarankan", "No new adjustments suggested"],
  ["Saat ini tidak ada koreksi baru yang disarankan.", "No new adjustments are currently suggested."],
  ["Tren saat ini belum menyarankan koreksi baru. Target dasar tetap dipakai kecuali koreksi lama masih aktif.", "Current trends do not suggest a new adjustment. The base target remains in effect unless an earlier adjustment is active."],

  // Latihan, Timer, Evaluasi Sesi & Panduan Gerakan
  ["HARI ISTIRAHAT (REST DAY)", "REST DAY"],
  ["Hari Ini Bukan Jadwal Latihan Terprogram", "Today Is Not a Scheduled Training Day"],
  ["Tidak Jadi Latihan", "Cancel Workout"],
  ["Tidak Jadi Latihan (Kembali ke Rest Day)", "Cancel Workout (Return to Rest Day)"],
  ["Tetap Latihan: Sesi Push (Dada, Bahu & Tricep)", "Train Anyway: Push Session (Chest, Shoulders & Triceps)"],
  ["Tetap Latihan: Sesi Pull (Punggung & Bicep)", "Train Anyway: Pull Session (Back & Biceps)"],
  ["Tetap Latihan: Sesi Legs (Quad, Hamstring & Calf)", "Train Anyway: Legs Session (Quads, Hamstrings & Calves)"],
  ["Tetap Latihan: Push (Dada, Bahu & Tricep)", "Train Anyway: Push (Chest, Shoulders & Triceps)"],
  ["Tetap Latihan: Pull (Punggung & Bicep)", "Train Anyway: Pull (Back & Biceps)"],
  ["Tetap Latihan: Legs (Quad, Hamstring & Calf)", "Train Anyway: Legs (Quads, Hamstrings & Calves)"],
  ["Tetap Istirahat (Optimal Recovery)", "Keep Rest Day (Optimal Recovery)"],
  ["Upper Body A (Dada & Punggung)", "Upper Body A (Chest & Back)"],
  ["Lower Body A (Kaki & Posterior)", "Lower Body A (Legs & Posterior)"],
  ["Upper Body B (Bahu & Lengan)", "Upper Body B (Shoulders & Arms)"],
  ["Lower Body B (Kaki & Core)", "Lower Body B (Legs & Core)"],
  ["Push A (Dada, Bahu & Tricep)", "Push A (Chest, Shoulders & Triceps)"],
  ["Pull A (Punggung & Bicep)", "Pull A (Back & Biceps)"],
  ["Push B (Dada, Bahu & Tricep)", "Push B (Chest, Shoulders & Triceps)"],
  ["Pull B (Punggung & Bicep)", "Pull B (Back & Biceps)"],
  ["Extra Push Session (Dada, Bahu & Tricep)", "Extra Push Session (Chest, Shoulders & Triceps)"],
  ["Extra Pull Session (Punggung & Bicep)", "Extra Pull Session (Back & Biceps)"],
  ["Sesi Latihan Aktif", "Active Workout Session"],
  ["MULAI TIMER SAAT KAMU SIAP", "START TIMER WHEN READY"],
  ["MULAI TIMER SAAT ANDA SIAP", "START TIMER WHEN READY"],
  ["TIMER LATIHAN BERJALAN", "WORKOUT TIMER RUNNING"],
  ["TIMER LATIHAN DIJEDA", "WORKOUT TIMER PAUSED"],
  ["TIMER LATIHAN DIJEDA (PAUSE)", "WORKOUT TIMER PAUSED"],
  ["TIMER LATIHAN BELUM DIMULAI", "WORKOUT TIMER NOT STARTED"],
  ["ISTIRAHAT SET (SIAP)", "SET REST (READY)"],
  ["ISTIRAHAT SET", "SET REST"],
  ["ISTIRAHAT SET (SET BERIKUTNYA TERKUNCI)", "SET REST (NEXT SET LOCKED)"],
  ["WAKTU ISTIRAHAT SELESAI - SILAKAN LANJUT", "REST COMPLETE \u2014 READY TO CONTINUE"],
  ["ISTIRAHAT DILEWATI - SET TERBUKA", "REST SKIPPED \u2014 SET UNLOCKED"],
  ["TRANSISI ANTAR-GERAKAN (GERAKAN BERIKUTNYA TERKUNCI)", "EXERCISE TRANSITION (NEXT EXERCISE LOCKED)"],
  ["ISTIRAHAT BERJALAN", "REST TIMER RUNNING"],
  ["ISTIRAHAT SELESAI!", "REST COMPLETE!"],
  ["Mulai Latihan", "Start Workout"],
  ["Pause Latihan", "Pause Workout"],
  ["Lanjutkan Latihan", "Resume Workout"],
  ["Panduan", "Guide"],
  ["Cari pengganti gerakan", "Find exercise alternative"],
  ["Isi beban, rep, dan RIR sebelum menandai set selesai. Saran set berikutnya muncul setelah set dicatat.", "Fill in weight, reps, and RIR before marking a set complete. Next-set advice appears after logging a set."],
  ["Isi beban, repetisi, dan RIR sebelum menandai set selesai. Beban 0 boleh dipakai untuk gerakan tanpa beban luar; RIR 0 juga merupakan nilai yang valid.", "Fill in weight, reps, and RIR before marking a set complete. Weight 0 is valid for bodyweight exercises; RIR 0 is also valid."],
  ["Isi kolom beban dengan angka bantuan mesin.", "Fill the weight column with the machine counterweight setting."],
  ["Hasil set belum lengkap; isi repetisi dan RIR aktual sebelum meminta saran.", "Set result is incomplete; enter actual reps and RIR before requesting advice."],
  ["BEBAN (kg)", "WEIGHT (kg)"],
  ["BEBAN (lbs)", "WEIGHT (lbs)"],
  ["BEBAN", "WEIGHT"],
  ["AKSI", "ACTION"],
  ["Tambah Set Ekstra", "Add Extra Set"],
  ["Tambah gerakan manual", "Add manual exercise"],
  ["Tambahkan gerakan", "Add exercise"],
  ["Belum ada gerakan. Tambahkan gerakan lalu catat set yang dilakukan.", "No exercises yet. Add an exercise and log your completed sets."],
  ["Tambah Set", "Add Set"],
  ["Selesaikan Sesi & Simpan ke Riwayat", "Finish Session & Save to History"],
  ["Selesaikan Sesi & Kunci Log Tanggal Ini", "Finish Session & Lock Today's Log"],
  ["Selesaikan Sesi Latihan", "Finish Workout Session"],
  ["Evaluasi Sesi & Saran Progres", "Session Evaluation & Progress Advice"],
  ["VOLUME BEBAN", "LOAD VOLUME"],
  ["SET SELESAI", "SETS COMPLETED"],
  ["RERATA RIR", "AVERAGE RIR"],
  ["Beban x repetisi", "Weight \u00d7 reps"],
  ["Perbandingan progres:", "Progress comparison:"],
  ["Saran berikutnya:", "Next session advice:"],
  ["Belum ada set selesai untuk dibandingkan.", "No completed sets yet to compare."],
  ["Belum ada set selesai. Catat hasil tiap set agar evaluasi Personal Trainer dapat dihitung.", "No completed sets yet. Log each set's results so Personal Trainer evaluation can be calculated."],
  ["Mulai latihan?", "Start workout?"],
  ["Belum, nanti saja", "Not yet, maybe later"],
  ["Latihan Manual", "Manual Workout"],
  ["Catatan manual tanpa timer", "Manual log without timer"],
  ["Sesi yang belum diselesaikan ini akan ditutup dan tidak disimpan ke riwayat latihan.", "This unfinished session will be closed and will not be saved to workout history."],
  ["Yakin ingin menghentikan latihan?", "Are you sure you want to stop this workout?"],
  ["Ya, hentikan latihan", "Yes, stop workout"],
  ["Lanjut latihan", "Resume workout"],
  ["Kembali ke latihan", "Back to workout"],
  ["Kembali latihan", "Resume workout"],
  ["Kembali mengisi", "Back to editing"],
  ["Selesaikan latihan?", "Finish workout?"],
  ["Ya, simpan latihan", "Yes, save workout"],
  ["Belum ada set yang dicatat", "No sets logged yet"],
  ["belum dicatat", "not logged yet"],
  ["Tandai set yang benar-benar dilakukan sebelum menyimpan sesi ke kalender.", "Check off the sets actually completed before saving the session to the calendar."],
  ["Ganti gerakan di log?", "Replace exercise in log?"],
  ["Ganti gerakan yang sedang dicatat?", "Replace currently logged exercise?"],
  ["Ganti Gerakan", "Replace Exercise"],
  ["Gerakan pada log tersimpan akan diganti. Rep dan RIR dipertahankan; beban diatur ke nilai awal gerakan baru agar bisa diperiksa kembali.", "The exercise in the saved log will be replaced. Reps and RIR are kept; load is reset to the new exercise's starting weight for review."],
  ["Gerakan ini sudah memiliki set selesai. Beban akan diatur ke nilai awal gerakan baru dan tanda selesai dihapus; rep dan RIR tetap dipertahankan.", "This exercise already has completed sets. Load will be reset to the new exercise's starting weight and completion checkmarks cleared; reps and RIR are kept."],
  ["Simpan Perubahan Log", "Save Log Changes"],
  ["Simpan Hasil Set", "Save Set Results"],
  ["Peringatan Sains: Penambahan Set Ekstra", "Science Warning: Adding Extra Set"],
  ["Kurangi target repetisi atau pilih variasi tanpa beban yang lebih mudah.", "Reduce target reps or pick an easier bodyweight variation."],
  ["Bandingkan repetisi dan RIR pada tingkat bantuan yang sama. Jika set terlalu berat, gunakan bantuan lebih besar.", "Compare reps and RIR at the same assistance level. If the set feels too heavy, use more counterweight assistance."],
  ["Beban tidak boleh negatif, repetisi harus 1-100, dan RIR harus 0-10.", "Weight cannot be negative, reps must be 1\u2013100, and RIR must be 0\u201310."],
  ["Menu Gerakan", "Exercise Menu"],
  ["Nama Gerakan", "Exercise Name"],
  ["OTOT TARGET", "TARGET MUSCLES"],
  ["Tidak ditemukan", "Not found"],
  ["Gerakan tidak ditemukan.", "Exercise not found."],
  ["GYM LENGKAP", "FULL GYM"],
  ["GYM / RUMAH", "GYM / HOME"],
  ["BERAT BADAN", "BODYWEIGHT"],
  ["Tutorial Gerakan (langkah demi langkah):", "Exercise Tutorial (step by step):"],
  ["Bernapas teratur: hembuskan napas saat mengangkat, menarik, atau mendorong; tarik napas saat kembali.", "Breathe steadily: exhale while lifting, pulling, or pushing; inhale on the return phase."],
  ["Jaga gerakan tetap halus dan terkendali; hindari ayunan, pantulan, dan memaksakan rentang gerak.", "Keep movements smooth and controlled; avoid swinging, bouncing, or forcing range of motion."],
  ["Ketuk ikon putar untuk memutar video di aplikasi.", "Tap the play icon to watch the video in-app."],
  ["Pratinjau berupa gambar. Ketuk ikon putar untuk membuka video di YouTube.", "Preview shown as thumbnail. Tap the play icon to open the video on YouTube."],
  ["Perangkat sedang offline. Sambungkan internet untuk streaming YouTube.", "Device is offline. Connect to the internet to stream YouTube."],
  ["Streaming YouTube. Jika video tidak muncul di sini, ketuk", "YouTube streaming. If the video does not load here, tap"],
  ["Video gagal diputar. Coba sudut lain atau ikuti langkah tertulis di bawah.", "Video failed to play. Try another camera angle or follow the written steps below."],
  ["Model 3D . 1 repetisi . 5 detik", "3D Model \u00b7 1 rep \u00b7 5 seconds"],
  ["Tutorial video tidak tersedia.", "Video tutorial unavailable."],
  ["Respons video tidak valid.", "Invalid video response."],
  ["Video belum tersedia. Pilih salah satu sudut kamera untuk memutar panduan bawaan.", "Video unavailable. Choose a camera angle to play the built-in guide."],
  ["Link YouTube tidak dikenali. Pastikan formatnya youtube.com/watch?v=... atau youtu.be/...", "Unrecognized YouTube link. Make sure the format is youtube.com/watch?v=... or youtu.be/..."],
  ["Video gagal dibuka dalam aplikasi:", "Failed to open video in-app:"],
  ["kesalahan tidak diketahui.", "unknown error."],
  ["Konfigurasi seluruh link YouTube berhasil disalin ke clipboard.", "All YouTube link configurations copied to clipboard."],
  ["Gagal menyalin otomatis. Cek izin clipboard browser.", "Auto-copy failed. Check browser clipboard permissions."],
  ["Keamanan:", "Safety:"],
  ["Pilih beban dan rentang gerak yang terkendali. Hentikan latihan jika muncul nyeri tajam, kebas, pusing, atau gangguan keseimbangan.", "Choose a load and controlled range of motion. Stop exercising if you experience sharp pain, numbness, dizziness, or loss of balance."],

  // Nutrisi (Waktu Makan, Bahan & Semua 19 Resep)
  ["Informasi nutrisi untuk kebugaran umum, bukan diagnosis atau perawatan medis. Konsultasikan perubahan pola makan ke tenaga kesehatan bila punya kondisi khusus.", "Nutrition info is for general fitness, not medical diagnosis or treatment. Consult a healthcare professional before changing your diet if you have specific medical conditions."],
  ["Kalori & Makro Adaptif Harian", "Daily Adaptive Calories & Macros"],
  ["Dipersonalisasi untuk tujuan Hypertrophy", "Personalized for Hypertrophy goal"],
  ["Sinkron otomatis dengan jadwal latihan hari ini", "Automatically synced with today's workout schedule"],
  ["Ikuti Jadwal", "Follow Schedule"],
  ["Hari Latihan (+8%)", "Training Day (+8%)"],
  ["Hari Istirahat (-8%)", "Rest Day (-8%)"],
  ["Kalori (kkal)", "Calories (kcal)"],
  ["TARGET KALORI", "CALORIE TARGET"],
  ["Sarapan (Breakfast)", "Breakfast"],
  ["Makan Siang (Lunch)", "Lunch"],
  ["Makan Malam (Dinner)", "Dinner"],
  ["Camilan (Snack)", "Snack"],
  ["Camilan Sore (Snack)", "Afternoon Snack"],
  ["Ketuk log untuk melihat makanan dan makro.", "Tap a log entry to view meals and macros."],
  ["Ketuk untuk melihat rincian makanan.", "Tap to view meal details."],
  ["PILIH VARIASI MENU (3 PILIHAN)", "CHOOSE A MEAL OPTION (3 OPTIONS)"],
  ["Sudah Dimakan", "Eaten"],
  ["Simpan Perubahan Makanan", "Save Meal Changes"],
  ["Hapus makanan dari log?", "Remove meal from log?"],
  ["Hapus Makanan", "Delete Meal"],
  ["Edit / Tambah Makanan", "Edit / Add Meal"],
  ["Hapus Log", "Delete Log"],
  ["Tambah log makan tanggal lain", "Add meal log for another date"],
  ["Simpan Log Manual", "Save Manual Log"],
  ["Tanggal perlu diperiksa", "Please check the date"],
  ["Log makanan diperbarui dari rincian item.", "Meal log updated from item details."],
  ["Hapus rekap makan?", "Delete daily meal summary?"],
  ["Hapus Rekap", "Delete Summary"],
  ["Belum ada rekap harian tersimpan.", "No daily summaries saved yet."],
  ["Data simulasi untuk pengujian log nutrisi.", "Simulated data for nutrition log testing."],
  ["sisa asupan", "remaining intake"],
  ["target dasar", "base target"],
  ["target protein sudah terpenuhi", "protein target already met"],
  ["keseimbangan kalori", "calorie balance"],
  ["Telur Ayam Rebus (per 1 butir +-55g):", "Boiled Chicken Egg (per 1 egg \u00b155g):"],
  ["Roti Gandum Utuh (per 1 lembar +-32g):", "Whole Wheat Bread (per 1 slice \u00b132g):"],
  ["Pisang Cavendish (per 1 buah +-118g):", "Cavendish Banana (per 1 piece \u00b1118g):"],
  ["Nasi Putih Kukus (per 100g):", "Steamed White Rice (per 100g):"],
  ["Dada Ayam Tanpa Kulit (per 100g):", "Skinless Chicken Breast (per 100g):"],
  ["Tempe Kedelai (per 1 potong +-35g)", "Soybean Tempe (per 1 slice \u00b135g)"],
  ["Tempe Kedelai (per 1 potong +-35g):", "Soybean Tempe (per 1 slice \u00b135g):"],
  ["Tahu Putih (per 1 potong +-60g)", "White Tofu (per 1 piece \u00b160g)"],
  ["Tahu Putih (per 1 potong +-60g):", "White Tofu (per 1 piece \u00b160g):"],
  ["Quinoa / Beras Campur Matang (per 100g)", "Cooked Quinoa / Mixed Grain Rice (per 100g)"],
  ["Quinoa / Beras Campur Matang (per 100g):", "Cooked Quinoa / Mixed Grain Rice (per 100g):"],
  ["Rebus telur selama 9 menit dalam air mendidih, panggang roti gandum sebentar, dan sajikan bersama pisang.", "Boil eggs for 9 minutes in boiling water, lightly toast the whole wheat bread, and serve alongside the banana."],
  ["Hancurkan tahu kasar, tumis singkat dengan irisan wortel dan daun bawang, lalu sajikan bersama ubi kukus.", "Coarsely mash the tofu, briefly saut\u00e9 with sliced carrots and scallions, then serve alongside steamed sweet potato."],
  ["Marinasi dada ayam dengan bawang putih dan ketumbar; panggang di teflon anti lengket hingga matang merata.", "Marinate chicken breast with garlic and coriander; pan-grill on a non-stick skillet until evenly cooked through."],
  ["Lumuri ikan kembung dengan jeruk nipis dan kunyit lalu panggang; rebus bayam dan jagung dengan temu kunci.", "Coat mackerel with lime juice and turmeric, then grill; boil spinach and sweet corn with fingerroot."],
  ["Bungkus fillet ikan nila dengan bumbu kunyit dan kemangi lalu kukus 20 menit; tumis kangkung cepat dengan 1 sdt minyak zaitun.", "Wrap tilapia fillet with turmeric paste and Thai basil, then steam for 20 minutes; flash-saut\u00e9 water spinach with 1 tsp olive oil."],
  ["Sajikan Greek yogurt dingin dengan taburan kacang almond panggang cincang tanpa tambahan gula.", "Serve chilled Greek yogurt topped with chopped roasted almonds and no added sugar."],

  // Biometrik & Tujuan Latihan
  ["Profil Fisiologis & Tujuan", "Physiological Profile & Goal"],
  ["Usia dihitung dari tanggal lahir (dikunci di Biometrik)", "Age is calculated from birth date (locked in Biometrics)"],
  ["Tujuan Utama Latihan", "Primary Training Goal"],
  ["Hypertrophy (Massa Otot)", "Hypertrophy (Muscle Gain)"],
  ["Kenaikan massa otot tanpa lemak berlebih (target kenaikan 0,25-0,4 kg/week dengan RIR 1-3).", "Lean muscle gain while limiting excess fat (target gain: 0.25\u20130.4 kg/week at RIR 1\u20133)."],
  ["Penurunan lemak tubuh bertahap sambil mempertahankan massa otot dan kekuatan.", "Gradual body fat loss while preserving muscle mass and strength."],
  ["Peningkatan kekuatan maksimal angkatan inti dengan beban tinggi dan pemulihan penuh.", "Maximum strength gain on core lifts with heavy loads and full recovery."],
  ["Peningkatan daya tahan otot dan kapasitas kerja aerobik dengan istirahat singkat.", "Muscular endurance and aerobic work capacity with short rest intervals."],
  ["Peningkatan tenaga eksplosif, kecepatan gerak, dan kelincahan atletik.", "Explosive power, movement speed, and athletic agility."],
  ["Pemeliharaan kesehatan metabolik, kebugaran umum, dan komposisi tubuh seimbang.", "Metabolic health, general fitness, and balanced body composition maintenance."],
  ["Satuan Berat & Beban", "Weight & Load Unit"],
  ["Kelipatan Beban Alat", "Equipment Load Increment"],
  ["Evaluasi dasar komposisi tubuh dari tinggi dan berat badan.", "Basic body composition evaluation from height and weight."],
  ["Filter Keamanan Cedera", "Injury Safety Filter"],
  ["Simpan & Evaluasi Parameter Dasar", "Save & Evaluate Base Parameters"],
  ["Simpan & Evaluasi BIA + Lingkar", "Save & Evaluate BIA + Circumferences"],
  ["Parameter Dasar & Target Goal Tersimpan", "Base Parameters & Goal Targets Saved"],
  ["Target & Evaluasi Dasar", "Targets & Basic Evaluation"],
  ["Riwayat Evaluasi Biometrik", "Biometric Evaluation History"],
  ["Ketuk evaluasi untuk melihat detail, edit, atau hapus.", "Tap an evaluation to view details, edit, or delete."],
  ["Evaluasi referensi komposisi tubuh, rasio pinggang-pinggul, saran sesuai tujuan", "Body composition reference evaluation, waist-to-hip ratio, and goal-aligned advice"],
  ["Impor dari foto atau PDF", "Import from photo or PDF"],
  ["Bandingkan dengan evaluasi sebelumnya. Foto diproses sementara di perangkat lalu dilepas sebelum hasil tampil.", "Compare with previous evaluations. Photos are processed temporarily on-device and released before results appear."],
  ["Pilih foto / PDF", "Choose photo / PDF"],
  ["Pilih halaman PDF", "Choose PDF page"],
  ["Halaman yang dibaca", "Page read"],
  ["Pilih foto JPG, PNG, WebP, atau PDF hingga 24 MB.", "Choose a JPG, PNG, WebP photo or PDF up to 24 MB."],
  ["Pembacaan melebihi batas waktu. Coba foto yang lebih dekat.", "Reading timed out. Try a closer, clearer photo."],
  ["Belum ada angka yang terbaca dengan pasti. Isi manual atau pilih foto yang lebih jelas.", "No numbers could be read reliably. Enter manually or select a clearer photo."],
  ["Laporan belum bisa dibaca.", "Report could not be read."],
  ["Coba foto lebih dekat, pilih halaman PDF yang tepat, atau isi angka di bawah.", "Try a closer photo, select the right PDF page, or enter the numbers below."],
  ["Edit hasil pengukuran lalu simpan perubahan.", "Edit measurement results and save changes."],
  ["Otot rangka", "Skeletal muscle"],
  ["Massa otot", "Muscle mass"],
  ["BMI pada laporan", "BMI on report"],
  ["Rasio pinggang-pinggul", "Waist-to-hip ratio"],
  ["Lingkar pinggul", "Hip circumference"],
  ["Target berat dari laporan", "Target weight from report"],
  ["Massa lemak dan massa bebas lemak jika dijumlahkan berbeda dari berat badan. Periksa ketiga angka.", "Fat mass and fat-free mass do not sum up to body weight. Please check all three numbers."],
  ["Jadikan target berat dari laporan sebagai target pribadi", "Set report target weight as personal target"],
  ["Penanda timbangan (opsional)", "Scale marker (optional)"],
  ["Simpan hasil pengukuran", "Save measurement results"],
  ["Pengukuran timbangan", "Scale measurements"],
  ["Data timbangan BIA", "BIA scale data"],
  ["Komposisi tubuh (BIA)", "Body composition (BIA)"],
  ["12 Parameter Timbangan Pintar (Smart Scale BIA)", "12 Smart Scale Parameters (Smart Scale BIA)"],
  ["BMR ALAT (KCAL)", "DEVICE BMR (KCAL)"],
  ["Bahu (cm)", "Shoulders (cm)"],
  ["Dada (cm)", "Chest (cm)"],
  ["Pinggul (cm)", "Hips (cm)"],
  ["Belum ada pengukuran sebelum tanggal ini.", "No measurements recorded before this date."],
  ["Pengukuran memakai timbangan berbeda. Pertimbangkan ini saat membaca selisih.", "Measurement used a different scale. Keep this in mind when reading differences."],
  ["Pilih tanggal pengukuran yang sudah berlangsung.", "Select a measurement date that has already occurred."],
  ["Tanggal ini sudah memiliki evaluasi lain. Pilih tanggal lain atau edit evaluasi tersebut.", "This date already has another evaluation. Pick another date or edit that evaluation."],
  ["Tanggal wajib unik dan berat harus lebih besar dari nol.", "Date must be unique and weight must be greater than zero."],
  ["Gabungkan dengan evaluasi", "Merge with evaluation"],
  ["Evaluasi telah berubah. Buka ulang hasilnya.", "Evaluation has changed. Reopen the results."],
  ["tersimpan di riwayat evaluasi.", "saved in evaluation history."],
  ["Dibandingkan dengan", "Compared with"],
  ["Target pribadi", "Personal target"],
  ["Lepaskan target", "Remove target"],
  ["Garis putus-putus menandai pergantian timbangan.", "Dashed line marks a scale change."],
  ["Proyeksi Target & Estimasi Waktu", "Target Projection & Time Estimate"],
  ["Proyeksi Komposisi Tubuh & Waktu Target", "Body Composition Projection & Target Timeline"],
  ["Estimasi Target Tercapai", "Estimated Target Completion"],
  ["ESTIMASI TARGET", "TARGET ESTIMATE"],
  ["Perkiraan laju perubahan berat dari riwayat evaluasi:", "Estimated rate of weight change from evaluation history:"],
  ["Grafik Tren & Riwayat Evaluasi", "Trend Charts & Evaluation History"],
  ["Semua Tren Utama", "All Main Trends"],
  ["Buka evaluasi untuk melihat semua variabel dan mengelola log.", "Open an evaluation to view all variables and manage logs."],
  ["Belum ada evaluasi tersimpan.", "No saved evaluations yet."],
  ["Edit evaluasi biometrik", "Edit biometric evaluation"],
  ["Hapus evaluasi biometrik?", "Delete biometric evaluation?"],
  ["Kosongkan metrik BIA yang tidak tersedia.", "Leave unavailable BIA metrics blank."],
  ["Pada mode Free, tanggal dan berat evaluasi dapat diedit.", "In Free mode, evaluation date and weight can be edited."],
  ["Referensi & evaluasi metrik", "Metric references & assessment"],
  ["Saran Progres untuk Mencapai Goal", "Progress Advice to Reach Goal"],
  ["Ketuk untuk melihat data evaluasi", "Tap to view evaluation data"],

  // Profil, Voucher, Friends, XP, Quest, Agenda & Pengaturan
  ["Reward, catatan XP, dan check-in", "Rewards, XP log, and check-ins"],
  ["Preferensi latihan", "Workout preferences"],
  ["Rencana latihan dan pengingat lokal", "Workout plans and local reminders"],
  ["Ekspor, pemulihan, dan hapus data", "Export, backup/restore, and delete data"],
  ["Pengaturan", "Settings"],
  ["Tema, bahasa, satuan, dan paket", "Theme, language, units, and plan"],
  ["Ketuk tombol di bawah untuk mencoba simulasi Pro", "Tap the button below to try Pro simulation"],
  ["Mode Pro simulasi aktif. Voucher bisa disimpan dan digunakan setelah kembali ke Free.", "Pro simulation mode is active. Vouchers can be saved and used after switching back to Free."],
  ["Contoh demo: KINETIX-PRO-1D", "Demo example: KINETIX-PRO-1D"],
  ["Belum ada voucher. Hadiah otomatis didapat setiap 5 level.", "No vouchers yet. Automatic rewards are earned every 5 levels."],
  ["Kode demo dapat ditukar satu kali di perangkat ini.", "Demo code can be redeemed once on this device."],
  ["Sudah digunakan", "Already redeemed"],
  ["Latihan & Keselamatan", "Workout & Safety"],
  ["Jadwal split, log set/RIR, filter cedera, timer manual.", "Split schedule, set/RIR logging, injury filter, manual timers."],
  ["lintas sesi + analisis e1RM.", "across sessions + e1RM analysis."],
  ["Melihat riwayat sesi yang sudah tersimpan.", "View saved workout session history."],
  ["Catat latihan lampau manual", "Log past workouts manually"],
  ["(gerakan, set, rep, beban, RIR).", "(exercise, sets, reps, weight, RIR)."],
  ["Target kalori & makro dasar, menu dropdown, rekap harian.", "Base calorie & macro targets, dropdown menus, daily summary."],
  ["BMI otomatis dari tanggal lahir, tinggi & berat + evaluasi dasar.", "Automatic BMI from birth date, height & weight + basic evaluation."],
  ["Impor timbangan dari foto/PDF", "Import scale results from photo/PDF"],
  ["Terlatih pada profil, jadwal & nutrisi kamu (tanpa API pribadi).", "Trained on your profile, schedule & nutrition (no personal API key required)."],
  ["(True TDEE, proyeksi & aksi jadwal otomatis).", "(True TDEE, projections & automatic schedule actions)."],
  ["True TDEE, proyeksi & aksi jadwal otomatis", "True TDEE, projections & automatic schedule actions"],
  ["Laporan Evaluasi Bulanan", "Monthly Evaluation Report"],
  ["Laporan Evaluasi & Ekspor Data", "Evaluation Reports & Data Export"],
  ["Unduh Laporan Evaluasi Bulanan (.txt)", "Download Monthly Evaluation Report (.txt)"],
  ["Pengaturan Tampilan & Satuan", "Display & Unit Settings"],
  ["Tema dan bahasa. Satuan beban diatur di Biometrik.", "Theme and language. Load unit is configured in Biometrics."],
  ["Bahasa / Language", "App Language / Bahasa"],
  ["Bahasa Indonesia", "Indonesian (Bahasa Indonesia)"],
  ["Identitas & Preferensi Latihan", "Training Identity & Preferences"],
  ["Pengalaman latihan", "Training experience"],
  ["Rutin latihan", "Training routine"],
  ["Durasi sesi favorit", "Preferred session duration"],
  ["Waktu latihan favorit", "Favorite workout time"],
  ["Cedera dan ukuran tubuh tetap privat di Biometrik, tidak tampil ke teman.", "Injuries and body measurements stay private in Biometrics and are not shown to friends."],
  ["XP latihan dibatasi sesuai jadwalmu", "Workout XP is capped according to your schedule"],
  [", maksimal 1 sesi per hari dan sebanyak hari latihan terjadwal per minggu.", ", up to 1 session per day and up to your scheduled training days per week."],
  ["Sudah catat makan", "Meal logged"],
  ["Sudah tinjau rencana", "Plan reviewed"],
  ["Pengingat streak Android pukul 21.00 (perlu izin notifikasi)", "Android streak reminder at 9:00 PM (notification permission required)"],
  ["XP didapat dari kegiatan ini", "XP earned from this activity"],
  ["Check-in harian otomatis atau manual:", "Automatic or manual daily check-in:"],
  ["Tidak ada XP dari tambah set, target kalori, atau timbang badan.", "No XP is awarded for adding sets, calorie targets, or weighing in."],
  ["Setiap gelar memberi XP satu kali; nilainya meningkat dari 25 hingga 200 XP sesuai tingkat pencapaian.", "Each title awards XP once; values scale from 25 to 200 XP based on achievement tier."],
  ["Riwayat perolehan XP", "XP earning history"],
  ["Maksimal 3 gelar dapat dipilih.", "Maximum of 3 titles can be selected."],
  ["Pilih maksimal 3 gelar untuk ditampilkan di profil.", "Select up to 3 titles to display on your profile."],
  ["Belum tercapai", "Not yet unlocked"],
  ["Belum memakai gelar", "No title equipped"],
  ["Nama teman", "Friend's name"],
  ["Belum ada teman. Tambahkan nama di atas.", "No friends yet. Add a name above."],
  ["Privasi & Nearby", "Privacy & Nearby"],
  ["Teman bersifat simulasi lokal. Tidak ada undangan atau pencarian akun nyata.", "Friends are locally simulated. No real invites or account searches."],
  ["Nearby demo (lokasi tidak dibaca)", "Nearby demo (location is not accessed)"],
  ["Nearby demo aktif. Tidak memakai GPS atau pencarian akun.", "Nearby demo active. Does not use GPS or account search."],
  ["Tambah atlet contoh", "Add sample athlete"],
  ["Tambah teman demo dahulu", "Add a demo friend first"],
  ["Belum ada teman demo", "No demo friends yet"],
  ["Teman tidak ditemukan.", "Friend not found."],
  ["Ketuk untuk melihat profil", "Tap to view profile"],
  ["Kamu (Demo)", "You (Demo)"],
  ["Bagikan status latihan ke teman (simulasi)", "Share workout status with friends (simulation)"],
  ["Pesan hanya tersimpan di perangkat ini.", "Messages are stored only on this device."],
  ["Latihan bareng", "Train together"],
  ["Satu minggu, jadwal masing-masing", "One week, individual schedules"],
  ["Quest selesai saat setiap anggota mencatat satu sesi dalam rentang waktu, tidak harus bersamaan.", "Quest completes when each member logs one session within the timeframe, not necessarily together."],
  ["Belum ada quest event aktif.", "No active quest events yet."],
  ["Menunggu semua anggota", "Waiting for all members"],
  ["Demo: sesi tercatat", "Demo: session logged"],
  ["Pilih teman simulasi untuk party (pilih satu atau lebih)", "Select simulated friends for the party (choose one or more)"],
  ["Buat quest latihan mingguan", "Create weekly workout quest"],
  ["Rencana latihan bersama", "Shared workout plan"],
  ["Agenda dan reminder lokal. Belum sinkron ke kalender Android atau teman.", "Local schedule and reminders. Not synced to Android calendar or friends."],
  ["Tandai perlu pengingat (simulasi lokal)", "Mark reminder needed (local simulation)"],
  ["Simpan ke agenda demo", "Save to demo schedule"],
  ["Data demo disimpan tanpa enkripsi di perangkat ini, tanpa akun atau sinkronisasi server.", "Demo data is stored unencrypted on this device, with no account or server sync."],
  ["Hapus & Mulai Ulang", "Delete & Restart"],
  ["Aktifkan atau matikan spektrum visual", "Toggle visual spectrum analyzer on or off"],
  ["Ganti tampilan spektrum mono atau stereo", "Switch mono or stereo spectrum display"],
  ["ketuk untuk mengganti", "tap to switch"],
    ["Tahu Orak-Arik Sayur & Ubi Kukus", "Veggie Scrambled Tofu & Steamed Sweet Potato"],
  ["Rebus kentang utuh hingga empuk, panggang irisan daging sapi tanpa minyak berlebih, dan kukus buncis.", "Boil whole potatoes until tender, grill sliced beef without excess oil, and steam green beans."],
  ["Dada Ayam Suwir, Brokoli & Tahu Kukus", "Shredded Chicken Breast, Broccoli & Steamed Tofu"],
  ["Rebus dada ayam dengan daun salam lalu suwir; kukus brokoli dan tahu selama 6 menit agar nutrisi terjaga.", "Boil chicken breast with bay leaves then shred; steam broccoli and tofu for 6 minutes to preserve nutrients."],
  ["Tongkol / Salmon Panggang & Sayur Hijau", "Grilled Mackerel Tuna / Salmon & Mixed Greens"],
  ["Panggang ikan dengan perasan lemon dan lada hitam, sajikan bersama biji-bijian matang dan sayuran hijau.", "Grill fish with lemon juice and black pepper, serve alongside cooked whole grains and mixed greens."],
  ["Rebus edamame dalam air sedikit garam selama 5 menit, tiriskan, dan sajikan bersama susu kedelai dingin.", "Boil edamame in lightly salted water for 5 minutes, drain, and serve alongside chilled soy milk."],
  ["Telur Rebus, Roti Gandum & Pisang", "Boiled Eggs, Whole Wheat Bread & Banana"],
  ["Oatmeal Protein, Susu & Pisang", "Protein Oatmeal, Milk & Banana"],
  ["Oatmeal, Susu Low Fat & Pisang", "Oatmeal, Low-Fat Milk & Banana"],
  ["Nasi Putih, Dada Ayam Bakar & Tempe", "White Rice, Grilled Chicken Breast & Tempe"],
  ["Kentang Panggang, Daging Sapi & Buncis", "Baked Potato, Beef & Green Beans"],
  ["Kentang Rebus, Daging Sapi & Buncis", "Boiled Potato, Beef & Green Beans"],
  ["Nasi Merah, Salmon Panggang & Sayur", "Brown Rice, Grilled Salmon & Vegetables"],
  ["Nasi Putih, Ikan Dori Kukus & Brokoli", "White Rice, Steamed Dory Fillet & Broccoli"],
  ["Ubi Jalar, Dada Ayam & Alpukat", "Sweet Potato, Chicken Breast & Avocado"],
  ["Greek Yogurt & Kacang Almond", "Greek Yogurt & Roasted Almonds"],
  ["Edamame Rebus & Susu Kedelai", "Boiled Edamame & Soy Milk"],
  ["Whey Protein Shake & Pisang", "Whey Protein Shake & Banana"],
  ["Roti Gandum & Selai Kacang", "Whole Wheat Bread & Peanut Butter"],
  ["Oatmeal Rolled Oats (per 100g kering):", "Rolled Oats (per 100g dry):"],
  ["Susu UHT Low Fat (per 250ml):", "Low-Fat UHT Milk (per 250ml):"],
  ["Whey Protein Isolate (per 1 scoop +-30g):", "Whey Protein Isolate (per 1 scoop \\u00b130g):"],
  ["Kentang Rebus / Panggang (per 100g):", "Boiled / Baked Potato (per 100g):"],
  ["Ikan Salmon Panggang (per 100g):", "Grilled Salmon Fillet (per 100g):"],
  ["Ikan Dori / Tilapia Kukus (per 100g):", "Steamed Dory / Tilapia Fillet (per 100g):"],
  ["Daging Sapi Has Dalam (per 100g):", "Beef Tenderloin (per 100g):"],
  ["Brokoli & Sayur Hijau (per 100g):", "Broccoli & Mixed Greens (per 100g):"],
  ["Alpukat Segar (per 100g):", "Fresh Avocado (per 100g):"],
  ["Kacang Almond Panggang (per 30g):", "Roasted Almonds (per 30g):"],
  ["Greek Yogurt Plain (per 150g):", "Plain Greek Yogurt (per 150g):"],
  ["Ubi Jalar Kukus (per 100g):", "Steamed Sweet Potato (per 100g):"],
  ["Edamame Rebus (per 100g):", "Boiled Edamame (per 100g):"],
  ["Susu Kedelai Tanpa Gula (per 250ml):", "Unsweetened Soy Milk (per 250ml):"],
  ["Buncis Kukus (per 100g):", "Steamed Green Beans (per 100g):"],
  ["Bayam & Jagung Rebus (per 100g):", "Boiled Spinach & Sweet Corn (per 100g):"],
  ["Tumis Kangkung (per 100g):", "Saut\\u00e9ed Water Spinach (per 100g):"],
  ["Ikan Kembung Panggang (per 100g):", "Grilled Mackerel (per 100g):"],
  ["Ikan Nila Kukus (per 100g):", "Steamed Tilapia Fillet (per 100g):"],
  ["menit dan detik", "minutes and seconds"]
];

for (const [k, v] of RAW_DICT_PAIRS) {
  mergedDict[normKey(k)] = v;
}

const newModule = `/* =========================================================================
       #MODULE: I18N_TRANSLATOR (Penerjemah Otomatis Menyeluruh ID <-> EN)
       ========================================================================= */
    (function initKinetixI18N() {
      const normKey = (s) => String(s || '')
        .replace(/[\\u2013\\u2014]/g, '-')
        .replace(/\\u00b0/g, 'deg')
        .replace(/\\u00b1/g, '+-')
        .replace(/\\u00d7/g, 'x')
        .replace(/\\u00b7/g, '.')
        .replace(/\\s+/g, ' ')
        .trim()
        .toLowerCase();

      const stripPrefix = (s) => {
        const m = String(s || '').match(/^([^\\w\\s()[\\]]+\\s*)+/);
        return m ? [m[0], s.slice(m[0].length)] : ['', s];
      };

      const CUES_EN_MAP = ${JSON.stringify(normCuesMap, null, 8)};
      const EXACT_MAP = ${JSON.stringify(mergedDict, null, 8)};

      const PHRASE_RULES = [
        [/^(\\d+)\\s*Tahun\\s*\\(Otomatis\\)$/i, "$1 Years (Automatic)"],
        [/\\b(\\d+)\\s*dtk\\b/gi, "$1s"],
        [/\\b(\\d+)\\s*mnt\\b/gi, "$1m"],
        [/\\b(\\d+)\\s*jam\\b/gi, "$1h"],
        [/^([\\d.,]+)\\s*BUTIR$/i, "$1 EGGS"],
        [/^([\\d.,]+)\\s*LEMBAR$/i, "$1 SLICES"],
        [/^([\\d.,]+)\\s*(?:BUAH|POTONG)$/i, "$1 PIECES"],
        [/^([\\d.,]+)\\s*PORSI$/i, "$1 SERVINGS"],
        [/^Acuan\\s*\\(([^)]+)\\)$/i, "Ref ($1)"],
        [/\\bbutir\\b/gi, "egg"],
        [/\\blembar\\b/gi, "slice"],
        [/\\bbuah\\b/gi, "piece"],
        [/^Target:\\s*(\\d+)\\s*Set\\s*[\\u00d7x]\\s*(.+)$/i, "Target: $1 Sets \\u00d7 $2"],
        [/^Kembali ke Rekomendasi \\((.+)\\)$/i, "Back to Recommended ($1)"],
        [/^Target Sains:\\s*(.+)$/i, "Science Target: $1"],
        [/^Terakhir \\((\\d{4}-\\d{2}-\\d{2})\\):\\s*(.+)$/i, "Last ($1): $2"],
        [/^Gerakan mirip [\\u2014-] (.+?) \\((\\d{4}-\\d{2}-\\d{2})\\):\\s*(.+)$/i, "Similar exercise \\u2014 $1 ($2): $3"],
        [/Dipersonalisasi untuk tujuan ([^\\s(<)]+)/gi, "Personalized for $1 goal"],
        [/Dipersonalisasi untuk ([^(]+)\\(([^)]+)\\)/gi, "Personalized for $1 ($2)"],
        [/Voucher yang tersedia: (\\d+) voucher akses Kinetix Pro\\./gi, "Available vouchers: $1 Kinetix Pro access voucher(s)."],
        [/(\\d+) Personal Record tersimpan\\. Pilih rekor untuk membuka sertifikat\\./gi, "$1 Personal Records saved. Select a record to view its certificate."],
        [/Personal Record tersimpan\\. Pilih rekor untuk membuka sertifikat\\./gi, "Personal Records saved. Select a record to view its certificate."],
        [/Muat (\\d+) sesi lainnya/gi, "Load $1 more sessions"],
        [/(\\d+) gerakan/gi, "$1 exercises"],
        [/\\bSenin\\b/g, "Monday"], [/\\bSelasa\\b/g, "Tuesday"], [/\\bRabu\\b/g, "Wednesday"],
        [/\\bKamis\\b/g, "Thursday"], [/\\bJumat\\b/g, "Friday"], [/\\bSabtu\\b/g, "Saturday"], [/\\bMinggu\\b/g, "Sunday"],
        [/\\bHari ini\\b/gi, "Today"], [/\\bBesok\\b/gi, "Tomorrow"], [/\\bKemarin\\b/gi, "Yesterday"]
      ];

      function lookupNorm(text) {
        const nk = normKey(text);
        if (CUES_EN_MAP[nk]) return CUES_EN_MAP[nk];
        if (EXACT_MAP[nk]) return EXACT_MAP[nk];
        return null;
      }

      function translateText(str) {
        if (!str || typeof str !== 'string') return str;
        const m = str.match(/^(\\s*)([\\s\\S]*?)(\\s*)$/);
        if (!m || !m[2]) return str;
        const lead = m[1], core = m[2], tail = m[3];

        const direct = lookupNorm(core);
        if (direct) return lead + direct + tail;

        const mealOpt = core.match(/^(.+?)\s*([\u2014-]\s*\d+\s*kcal\b[\s\S]*)$/i);
        if (mealOpt) {
          return lead + translateText(mealOpt[1]) + ' ' + mealOpt[2] + tail;
        }

        const [prefix, rest] = stripPrefix(core);
        if (prefix && rest) {
          const hit = lookupNorm(rest);
          if (hit) return lead + prefix + hit + tail;
        }

        let out = core.replace(/\\s+/g, ' ').trim();
        for (const [re, rep] of PHRASE_RULES) {
          if (re.test(out)) out = out.replace(re, rep);
        }
        return lead + out + tail;
      }

      function applyEnglishDOM(rootNode = document.body) {
        if (!rootNode || typeof State === 'undefined') return;
        const isEn = State.settings?.lang === 'en';

        const walker = document.createTreeWalker(rootNode, NodeFilter.SHOW_TEXT, {
          acceptNode(node) {
            const p = node.parentElement;
            if (!p) return NodeFilter.FILTER_REJECT;
            const tag = p.tagName;
            if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'TEXTAREA' || p.isContentEditable) {
              return NodeFilter.FILTER_REJECT;
            }
            return node.nodeValue && node.nodeValue.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
          }
        });
        const nodes = [];
        let cur;
        while ((cur = walker.nextNode())) nodes.push(cur);
        nodes.forEach(n => {
          if (n._kxOrig === undefined || (n.nodeValue !== n._kxLastEn && n.nodeValue !== n._kxOrig)) {
            n._kxOrig = n.nodeValue;
          }
          if (isEn) {
            const tr = translateText(n._kxOrig);
            n._kxLastEn = tr;
            if (tr !== n.nodeValue) n.nodeValue = tr;
          } else if (n.nodeValue !== n._kxOrig) {
            n.nodeValue = n._kxOrig;
          }
        });

        rootNode.querySelectorAll?.('option').forEach(opt => {
          if (opt._kxOrig === undefined || (opt.textContent !== opt._kxLastEn && opt.textContent !== opt._kxOrig)) {
            opt._kxOrig = opt.textContent;
          }
          if (isEn) {
            const tr = translateText(opt._kxOrig);
            opt._kxLastEn = tr;
            if (tr !== opt.textContent) opt.textContent = tr;
          } else if (opt.textContent !== opt._kxOrig) {
            opt.textContent = opt._kxOrig;
          }
        });

        rootNode.querySelectorAll?.('[placeholder],[title],[aria-label]').forEach(el => {
          if (!el._kxOrigAttrs) el._kxOrigAttrs = {};
          if (!el._kxLastEnAttrs) el._kxLastEnAttrs = {};
          ['placeholder', 'title', 'aria-label'].forEach(attr => {
            const val = el.getAttribute(attr);
            if (!val) return;
            if (el._kxOrigAttrs[attr] === undefined || (val !== el._kxLastEnAttrs[attr] && val !== el._kxOrigAttrs[attr])) {
              el._kxOrigAttrs[attr] = val;
            }
            if (isEn) {
              const tr = translateText(el._kxOrigAttrs[attr]);
              el._kxLastEnAttrs[attr] = tr;
              if (tr !== val) el.setAttribute(attr, tr);
            } else if (val !== el._kxOrigAttrs[attr]) {
              el.setAttribute(attr, el._kxOrigAttrs[attr]);
            }
          });
        });
      }

      let rafPending = false;
      const observer = new MutationObserver(() => {
        if (typeof State === 'undefined') return;
        if (rafPending) return;
        rafPending = true;
        requestAnimationFrame(() => {
          rafPending = false;
          observer.disconnect();
          try { applyEnglishDOM(document.body); } finally { startObserving(); }
        });
      });

      function startObserving() {
        if (document.body) {
          observer.observe(document.body, { childList: true, subtree: true, characterData: true });
        }
      }

      window.KinetixI18N = { translateText, applyEnglishDOM };
      if (typeof window !== 'undefined') {
        const bindDirectTriggers = () => {
          document.querySelectorAll('select, button, summary, details, input').forEach(el => {
            if (!el.dataset.kxI18nBound) {
              el.dataset.kxI18nBound = '1';
              el.addEventListener('change', () => setTimeout(() => applyEnglishDOM(document.body), 20));
              el.addEventListener('click', () => setTimeout(() => applyEnglishDOM(document.body), 40));
            }
          });
        };
        setInterval(() => {
          if (typeof State !== 'undefined') {
            bindDirectTriggers();
            applyEnglishDOM(document.body);
          }
        }, 450);
      }

      document.addEventListener('DOMContentLoaded', () => {
        applyEnglishDOM(document.body);
        startObserving();
      });
      setTimeout(() => { applyEnglishDOM(document.body); startObserving(); }, 200);
    })();
    /* #END_MODULE: I18N_TRANSLATOR */`;

html = html.slice(0, sIdx) + newModule + html.slice(eIdx + endMarker.length);

// 4. VERIFIKASI NYATA SEBELUM MENYIMPAN:
// A. Cek struktur HTML & sintaks seluruh <script>
const requiredViews = ['view-home', 'view-workout', 'view-nutrition', 'view-biometric', 'view-profile'];
const missingViews = requiredViews.filter(id => !html.includes(`id="${id}"`));
if (missingViews.length) throw new Error('View hilang: ' + missingViews.join(', '));

const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
scripts.forEach((s, idx) => new vm.Script(s[1], { filename: 'verified_script_' + (idx + 1) }));

// B. Jalankan fungsi translateText asli di sandbox VM
const sb = {
  window: {},
  document: { body: null, addEventListener: () => {}, querySelectorAll: () => [] },
  MutationObserver: class { observe() {} disconnect() {} },
  setTimeout: () => {},
  setInterval: () => {}
};
vm.createContext(sb);
vm.runInContext(newModule, sb);
const tr = sb.window.KinetixI18N.translateText;

// C. Uji seluruh 347 cues dari EXERCISE_DB
const dbMatch = html.match(/const EXERCISE_DB\s*=\s*(\[[\s\S]*?\n\s*\]);/);
const db = new Function('return ' + dbMatch[1])();
let totalCues = 0, failedCues = 0;
db.forEach(ex => (ex.cues || []).forEach(c => {
  totalCues++;
  if (tr(c) === c) failedCues++;
}));
if (failedCues > 0) throw new Error(`Gagal: ${failedCues}/${totalCues} cues belum terjemah.`);

// D. Uji seluruh 19 instruksi masak dari database Nutrisi (di luar blok I18N)
const htmlNoI18n = html.slice(0, sIdx) + html.slice(eIdx + endMarker.length);
const cookLines = [...new Set([...htmlNoI18n.matchAll(/['"`]([^'"`\n\r]{15,250}\b(?:rebus|kukus|panggang|tumis|sajikan|aduk|potong|goreng|seduh|campur)\b[^'"`\n\r]*)['"`]/gi)].map(m => m[1]))];
const failedCook = cookLines.filter(s => tr(s) === s);
if (failedCook.length > 0) throw new Error('Resep belum terjemah: ' + failedCook.join(' | '));

// E. Uji seluruh sampel dari 7 screenshot yang dilaporkan
const screenshotCases = [
  "Kenaikan massa otot tanpa lemak berlebih (target kenaikan 0,25\u20130,4 kg/week dengan RIR 1\u20133).",
  "Mode Pro simulasi aktif. Voucher bisa disimpan dan digunakan setelah kembali ke Free.",
  "Contoh demo: KINETIX-PRO-1D",
  "Belum ada voucher. Hadiah otomatis didapat setiap 5 level.",
  "Nama teman",
  "Belum ada teman. Tambahkan nama di atas.",
  "\u25b6 Privasi & Nearby",
  "29 Tahun (Otomatis)",
  "Sarapan (Breakfast)",
  "Telur Ayam Rebus (per 1 butir \u00b155g):",
  "3.2 BUTIR",
  "Acuan (1 butir: 72 kcal | P 6.3g, K 0.6g, L 5.0g)",
  "Rebus telur selama 9 menit dalam air mendidih, panggang roti gandum sebentar, dan sajikan bersama pisang.",
  "0 dtk",
  "VOLUME BEBAN",
  "Beban \u00d7 repetisi",
  "Belum ada set selesai untuk dibandingkan.",
  "GYM LENGKAP",
  "Bernapas teratur: hembuskan napas saat mengangkat, menarik, atau mendorong; tarik napas saat kembali.",
  "Jaga gerakan tetap halus dan terkendali; hindari ayunan, pantulan, dan memaksakan rentang gerak."
];
const failedShots = screenshotCases.filter(s => tr(s) === s);
if (failedShots.length > 0) throw new Error('Kasus screenshot gagal: ' + failedShots.join(' | '));

fs.writeFileSync(htmlPath, html, 'utf8');
console.log(`TERVERIFIKASI & TERSIMPAN [${rp.rpId}]:`);
console.log(`- Exercise cues: ${totalCues}/${totalCues} terjemah`);
console.log(`- Resep nutrisi: ${cookLines.length}/${cookLines.length} terjemah`);
console.log(`- Sampel 7 screenshot: ${screenshotCases.length}/${screenshotCases.length} terjemah`);
