const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = process.cwd();
const milestoneFile = path.join(root, '.backups', 'KinetiX_20261203-001532_MILESTONE-v1-0-0-STABLE.html');
const targetFile = path.join(root, 'KinetiX.html');

if (!fs.existsSync(milestoneFile)) {
  throw new Error('File milestone tidak ditemukan: ' + milestoneFile);
}

const html = fs.readFileSync(milestoneFile, 'utf8');

// Validasi 5 tab utama & sintaks inline script sebelum menimpa
['view-home', 'view-workout', 'view-nutrition', 'view-biometric', 'view-profile'].forEach(id => {
  if (!html.includes(`id="${id}"`)) {
    throw new Error(`Struktur ${id} tidak ditemukan pada milestone.`);
  }
});
const scripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
scripts.forEach((code, i) => new vm.Script(code, { filename: `milestone_v1_0_0_${i + 1}` }));

fs.writeFileSync(targetFile, html, 'utf8');
console.log('BERHASIL ROLLBACK ke KinetiX_20261203-001532_MILESTONE-v1-0-0-STABLE.html');
