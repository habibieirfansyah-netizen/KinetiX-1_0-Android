const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const rp = createRestorePoint('polish-title-close-btn-and-empty-hint');
const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

// 1. Ubah teks "Belum memakai gelar" menjadi "Belum memakai gelar (Tekan untuk lihat gelar)"
html = html.replace(
  />Belum memakai gelar<\/span>/g,
  '>Belum memakai gelar (Tekan untuk lihat gelar)</span>'
);

// 2. Pindahkan tombol "Tutup" di header .profile-title-picker-head ke paling kanan & rapikan tampilannya
const oldHead = `<div class="profile-title-picker-head">
                <strong>Pilih Gelar Profil (\${equippedIds.length}/3)</strong>
                <button type="button" class="btn btn-secondary btn-xs" onclick="GamificationEngine.toggleTitlePicker(event)">Tutup</button>
              </div>`;

const newHead = `<div class="profile-title-picker-head" style="display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;margin-bottom:8px;">
                <strong style="margin:0;flex:1;min-width:0;">Pilih Gelar Profil (\${equippedIds.length}/3)</strong>
                <button type="button" class="btn btn-secondary btn-xs" style="margin-left:auto;flex-shrink:0;padding:5px 12px;font-size:11px;line-height:1.2;border-radius:6px;" onclick="GamificationEngine.toggleTitlePicker(event)">Tutup</button>
              </div>`;

if (!html.includes(oldHead)) {
  throw new Error('Header .profile-title-picker-head tidak ditemukan persis.');
}

html = html.replace(oldHead, newHead);

// Validasi sintaks JS sebelum menyimpan
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, i) => new vm.Script(code, { filename: 'title_ui_polish_' + (i + 1) }));

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('SUKSES [' + rp.rpId + ']! Tombol Tutup pindah ke kanan & teks petunjuk gelar diperbarui.');
