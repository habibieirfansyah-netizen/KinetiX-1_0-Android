const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const rootDir = process.cwd();
const milestoneDir = path.join(rootDir, 'milestones', 'v1.0.0-stable');
const manifestPath = path.join(milestoneDir, 'MILESTONE-v1.0.0.json');
const filesDir = path.join(milestoneDir, 'files');

if (!fs.existsSync(manifestPath)) {
  throw new Error('Manifest MILESTONE-v1.0.0.json tidak ditemukan di ' + milestoneDir);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
let verifiedCount = 0;

for (const entry of manifest.files) {
  const snapFile = path.join(filesDir, entry.file);
  if (!fs.existsSync(snapFile)) {
    throw new Error('File master hilang di snapshot: ' + entry.file);
  }
  const actualHash = crypto.createHash('sha256').update(fs.readFileSync(snapFile)).digest('hex');
  if (actualHash !== entry.sha256) {
    throw new Error('Checksum tidak cocok pada: ' + entry.file);
  }
  verifiedCount++;
}

console.log('=== VERIFIKASI MASTER v1.0.0-STABLE ===');
console.log('Status Integritas : VALID (100% SHA-256 cocok)');
console.log('Jumlah File Master: ' + verifiedCount + ' / ' + manifest.totalFiles + ' file');
