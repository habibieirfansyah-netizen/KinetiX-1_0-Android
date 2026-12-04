const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const rp = createRestorePoint('bio-pagination-10-and-remove-profile-dots');
const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

// 1. Batasi BiometricEngine._historyLimit awal & reset menjadi 10 (kelipatan 10 seperti Beranda & Nutrisi)
const bioLimitCount = (html.match(/_historyLimit\s*[:=]\s*15/g) || []).length;
html = html.replace(/(_historyLimit\s*[:=]\s*)15\b/g, '$110');

// Pastikan tombol muat lebih banyak di BiometricEngine menambah 10 item (bukan 15 atau 20)
const bioEngineIdx = html.indexOf('const BiometricEngine');
if (bioEngineIdx >= 0) {
  const bioEndIdx = html.indexOf('/* ===', bioEngineIdx + 50);
  let bioSection = bioEndIdx > bioEngineIdx ? html.slice(bioEngineIdx, bioEndIdx) : html.slice(bioEngineIdx, bioEngineIdx + 12000);
  const updatedBioSection = bioSection.replace(/(_historyLimit\s*\+=\s*)(?:15|20)\b/g, '$110');
  html = html.replace(bioSection, updatedBioSection);
}

// 2. Hapus tombol titik tiga (#profile-more-wrap) di header Profil
const moreWrapIdx = html.indexOf('id="profile-more-wrap"');
if (moreWrapIdx >= 0) {
  const divStart = html.lastIndexOf('<div', moreWrapIdx);
  let depth = 0;
  let divEnd = -1;
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = divStart;
  let m;
  while ((m = tagRe.exec(html)) !== null) {
    if (m[0].startsWith('</')) depth--;
    else if (!m[0].endsWith('/>')) depth++;
    if (depth === 0) {
      divEnd = m.index + m[0].length;
      break;
    }
  }
  if (divStart >= 0 && divEnd > divStart) {
    html = html.slice(0, divStart) + html.slice(divEnd);
    console.log('Elemen #profile-more-wrap (titik 3) berhasil dihapus.');
  }
} else {
  console.log('Info: #profile-more-wrap tidak ditemukan atau sudah dihapus.');
}

// Validasi sintaks seluruh <script> inline sebelum menulis ke disk
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, idx) => new vm.Script(code, { filename: 'ui_polish_' + (idx + 1) }));

fs.writeFileSync(htmlPath, html, 'utf8');
console.log(`SUKSES [${rp.rpId}]! Biometric _historyLimit diubah (${bioLimitCount} referensi -> 10) & titik 3 profil dihapus.`);
