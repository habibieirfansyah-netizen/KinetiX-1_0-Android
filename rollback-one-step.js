const fs = require('fs');
const path = require('path');
const vm = require('vm');

const backupDir = path.join(process.cwd(), '.backups');
if (!fs.existsSync(backupDir)) {
  throw new Error('Folder .backups tidak ditemukan.');
}

const files = fs.readdirSync(backupDir)
  .filter(f => f.startsWith('KinetiX_') && f.endsWith('.html'))
  .map(f => {
    const full = path.join(backupDir, f);
    return { name: f, full, mtime: fs.statSync(full).mtimeMs };
  })
  .sort((a, b) => b.mtime - a.mtime);

if (files.length < 2) {
  throw new Error('Tidak cukup restore point di .backups untuk mundur 1 langkah.');
}

// files[0] = backup tepat sebelum patch terakhir; files[1] = 1 patch sebelumnya lagi
const target = files[1];
const html = fs.readFileSync(target.full, 'utf8');

// Validasi sintaks & struktur section utama sebelum menimpa KinetiX.html
['view-home', 'view-workout', 'view-nutrition', 'view-biometric', 'view-profile'].forEach(id => {
  if (!html.includes(`id="${id}"`)) {
    throw new Error(`Struktur ${id} tidak ditemukan pada backup ${target.name}`);
  }
});
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, i) => new vm.Script(code, { filename: 'rollback_1step_' + (i + 1) }));

fs.writeFileSync(path.join(process.cwd(), 'KinetiX.html'), html, 'utf8');
console.log('ROLLBACK 1 LANGKAH SUKSES!');
console.log('Dipulihkan dari :', target.name);
console.log('Melewati patch :', files[0].name);
