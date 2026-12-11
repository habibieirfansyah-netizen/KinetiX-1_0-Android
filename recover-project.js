const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = process.cwd();
console.log('=== MEMULAI PEMULIHAN PROYEK KINETIX ===');

// 1. Cari & pulihkan KinetiX.html dari snapshot terbaru di .backups
const backupDir = path.join(root, '.backups');
if (fs.existsSync(backupDir)) {
  const backups = fs.readdirSync(backupDir)
    .filter(f => /^KinetiX_.*\.html$/i.test(f))
    .map(f => ({ name: f, full: path.join(backupDir, f), mtime: fs.statSync(path.join(backupDir, f)).mtimeMs }))
    .sort((a, b) => b.mtime - a.mtime);

  if (backups.length > 0) {
    // Pilih backup valid terbaru yang tidak korup
    let restored = false;
    for (const bak of backups) {
      const content = fs.readFileSync(bak.full, 'utf8');
      if (content.includes('</html>') && content.includes('view-workout')) {
        fs.writeFileSync(path.join(root, 'KinetiX.html'), content, 'utf8');
        console.log('[1/5] KinetiX.html dipulihkan dari:', bak.name);
        restored = true;
        break;
      }
    }
    if (!restored) console.log('[1/5] Peringatan: Tidak ada backup valid di .backups, memakai KinetiX.html yang ada.');
  }
}

// 2. Pulihkan AndroidManifest.xml & MainActivity jika ada cadangan .bak
const manifestPath = path.join(root, 'android', 'app', 'src', 'main', 'AndroidManifest.xml');
if (fs.existsSync(manifestPath + '.bak')) {
  fs.copyFileSync(manifestPath + '.bak', manifestPath);
  console.log('[2/5] AndroidManifest.xml dipulihkan dari .bak');
}

function walkDir(dir, cb) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walkDir(full, cb);
    else cb(full, entry.name);
  }
}

const javaDir = path.join(root, 'android', 'app', 'src', 'main', 'java');
walkDir(javaDir, (full, name) => {
  if (/^MainActivity\.(java|kt)\.bak$/i.test(name)) {
    fs.copyFileSync(full, full.replace(/\.bak$/i, ''));
    console.log('[2/5] Dipulihkan:', name.replace(/\.bak$/i, ''));
  }
  if (/^KinetixTimer.*\.java$/i.test(name)) {
    fs.unlinkSync(full);
    console.log('[2/5] Membersihkan sisa file native:', name);
  }
});

// 3. Pastikan semua file modular eksternal (data, core, ui) tersedia jika direferensikan HTML
let html = fs.readFileSync(path.join(root, 'KinetiX.html'), 'utf8');
const scriptSrcs = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(m => m[1]);

for (const src of scriptSrcs) {
  if (/^https?:\/\//i.test(src)) continue;
  const rel = src.replace(/^\.?\//, '').split('?')[0];
  const localFile = path.join(root, rel);
  const wwwFile = path.join(root, 'www', rel);

  if (!fs.existsSync(localFile)) {
    // Coba salin dari src/<rel> atau www/<rel> jika ada, jika tidak buat stub aman agar tidak 404
    const srcCandidate = path.join(root, 'src', rel.replace(/\.data\.js$|\.js$/, '.js'));
    fs.mkdirSync(path.dirname(localFile), { recursive: true });
    if (fs.existsSync(wwwFile)) {
      fs.copyFileSync(wwwFile, localFile);
      console.log('[3/5] File hilang dipulihkan dari www/:', rel);
    } else if (fs.existsSync(srcCandidate)) {
      fs.copyFileSync(srcCandidate, localFile);
      console.log('[3/5] File hilang dipulihkan dari src/:', rel);
    } else {
      fs.writeFileSync(localFile, '/* Auto-recovered stub for ' + rel + ' */\n', 'utf8');
      console.log('[3/5] Stub dibuat untuk referensi hilang:', rel);
    }
  }
}

// 4. Pastikan folder www & index.html sinkron
fs.mkdirSync(path.join(root, 'www'), { recursive: true });
fs.writeFileSync(path.join(root, 'www', 'index.html'), html, 'utf8');
console.log('[4/5] www/index.html diperbarui.');

// 5. Validasi sintaks seluruh <script> inline di KinetiX.html
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, idx) => new vm.Script(code, { filename: 'recovered_script_' + (idx + 1) }));
console.log('[5/5] Validasi sintaks JS sukses (' + inlineScripts.length + ' blok skrip).');
