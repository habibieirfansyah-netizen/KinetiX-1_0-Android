const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const rp = createRestorePoint('sort-titles-rarest-to-common');
const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const oldSortBlock = `const lockedTitles = this.ACHIEVEMENTS.filter(item => !earned[item.id] && item.group !== 'special').sort((a, b) =>
              (getProgress(b).pct - getProgress(a).pct) || sortByRarity(a, b));`;

const newSortBlock = `const lockedTitles = this.ACHIEVEMENTS.filter(item => !earned[item.id] && item.group !== 'special').sort((a, b) =>
              sortByRarity(a, b) || (getProgress(b).pct - getProgress(a).pct));`;

if (!html.includes(oldSortBlock)) {
  throw new Error('Blok sorting lockedTitles tidak ditemukan persis.');
}

html = html.replace(oldSortBlock, newSortBlock);

// Validasi sintaks JS sebelum menyimpan
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, i) => new vm.Script(code, { filename: 'title_rarity_sort_' + (i + 1) }));

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('SUKSES [' + rp.rpId + ']! Daftar gelar kini disortir dari yang paling langka ke biasa.');
