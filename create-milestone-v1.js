const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { execSync } = require('child_process');
const { createRestorePoint } = require('./backup-helper');

const rootDir = process.cwd();
const milestoneDir = path.join(rootDir, 'milestones', 'v1.0.0-stable');
fs.mkdirSync(milestoneDir, { recursive: true });

// 1. Update versi di package.json (jika ada) & android/app/build.gradle menjadi 1.0.0
const pkgPath = path.join(rootDir, 'package.json');
if (fs.existsSync(pkgPath)) {
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  pkg.version = '1.0.0';
  fs.writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf8');
}

const gradlePath = path.join(rootDir, 'android', 'app', 'build.gradle');
if (fs.existsSync(gradlePath)) {
  let gradle = fs.readFileSync(gradlePath, 'utf8');
  gradle = gradle.replace(/versionName\s+"[^"]+"/, 'versionName "1.0.0"');
  gradle = gradle.replace(/versionCode\s+\d+/, 'versionCode 1');
  fs.writeFileSync(gradlePath, gradle, 'utf8');
}

// 2. Buat restore point internal via backup-helper.js
let rpInfo = null;
try {
  rpInfo = createRestorePoint('MILESTONE-v1.0.0-STABLE');
} catch (e) {
  console.warn('Info backup-helper:', e.message);
}

// 3. Kumpulkan seluruh file sumber kritis (HTML, core, data, assets, skrip build, config, dan native Android src)
const targetRoots = [
  'KinetiX.html',
  'core',
  'data',
  'assets',
  'siapkan-apk.js',
  'backup-helper.js',
  'capacitor.config.json',
  'package.json',
  path.join('android', 'app', 'src'),
  path.join('android', 'app', 'build.gradle'),
  path.join('android', 'build.gradle')
];

function collectFiles(relPath) {
  const absPath = path.join(rootDir, relPath);
  if (!fs.existsSync(absPath)) return [];
  const stat = fs.statSync(absPath);
  if (stat.isFile()) return [relPath];
  let results = [];
  for (const entry of fs.readdirSync(absPath, { withFileTypes: true })) {
    results = results.concat(collectFiles(path.join(relPath, entry.name)));
  }
  return results;
}

const allRelFiles = targetRoots.flatMap(collectFiles);
const filesSnapshotDir = path.join(milestoneDir, 'files');
const manifestEntries = [];

for (const rel of allRelFiles) {
  const src = path.join(rootDir, rel);
  const dst = path.join(filesSnapshotDir, rel);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  const buf = fs.readFileSync(src);
  const sha256 = crypto.createHash('sha256').update(buf).digest('hex');
  manifestEntries.push({
    file: rel.replace(/\\/g, '/'),
    bytes: buf.length,
    sha256
  });
}

// 4. Simpan manifest & catatan rilis Milestone v1.0.0
const manifest = {
  milestone: 'v1.0.0-stable',
  status: 'STABLE_BASELINE',
  createdAt: new Date().toISOString(),
  restorePointId: rpInfo?.rpId || null,
  totalFiles: manifestEntries.length,
  highlights: [
    'GamificationEngine: bar progres per gelar, pengecualian bar pada gelar khusus (Game Master & Beta Tester), urutan kelangkaan Mythic ke Besi, serta tata letak tombol Tutup & petunjuk gelar kosong.',
    'WorkoutEngine: penghentian notifikasi stopwatch & timer native seketika saat sesi latihan selesai.',
    'ExerciseEditor: penguncian set belum selesai & dukungan penyimpanan nilai 0 pada beban/repetisi/RIR.',
    'Onboarding: navigasi otomatis ke tab Beranda setelah pengisian profil pertama kali.',
    'Performance: penghapusan offscreen blur pass & pemisahan frame paint perpindahan tab di WebView Android.'
  ],
  files: manifestEntries
};

fs.writeFileSync(
  path.join(milestoneDir, 'MILESTONE-v1.0.0.json'),
  JSON.stringify(manifest, null, 2) + '\n',
  'utf8'
);

// 5. Buat skrip rollback satu-klik khusus Milestone v1.0.0
const rollbackPs1 = `Set-Location "D:\\KinetiX-1_0-Android"
$srcFiles = "D:\\KinetiX-1_0-Android\\milestones\\v1.0.0-stable\\files"
if (-not (Test-Path $srcFiles)) {
  Write-Error "Folder milestone v1.0.0 tidak ditemukan!"
  exit 1
}
Copy-Item -Path "$srcFiles\\*" -Destination "D:\\KinetiX-1_0-Android" -Recurse -Force
node siapkan-apk.js
npx cap sync android
Write-Host "ROLLBACK KE MILESTONE v1.0.0 STABLE SELESAI!" -ForegroundColor Green
`;
fs.writeFileSync(path.join(milestoneDir, 'rollback-to-v1.0.0.ps1'), rollbackPs1, 'utf8');

console.log('=== MILESTONE v1.0.0 STABLE BERHASIL DIKUNCI ===');
console.log('Lokasi      :', milestoneDir);
console.log('Total File  :', manifestEntries.length);
console.log('Restore Pt  :', rpInfo?.rpId || 'Tersimpan');
console.log('Rollback    : powershell -ExecutionPolicy Bypass -File .\\milestones\\v1.0.0-stable\\rollback-to-v1.0.0.ps1');

