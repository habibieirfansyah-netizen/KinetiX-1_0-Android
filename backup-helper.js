const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const vm = require('vm');

function createRestorePoint(stepLabel = 'update') {
  const root = process.cwd();
  const htmlPath = path.join(root, 'KinetiX.html');
  const bakPath = path.join(root, 'KinetiX.html.bak');
  const backupDir = path.join(root, '.backups');
  const restoreListPath = path.join(root, 'restore-points.txt');

  if (!fs.existsSync(htmlPath)) throw new Error('KinetiX.html tidak ditemukan.');
  if (!fs.existsSync(backupDir)) fs.mkdirSync(backupDir, { recursive: true });

  const content = fs.readFileSync(htmlPath, 'utf8');
  const requiredViews = ['view-home', 'view-workout', 'view-nutrition', 'view-biometric', 'view-profile'];
  const missing = requiredViews.filter(id => !content.includes(`id="${id}"`));
  if (missing.length) throw new Error('Abort backup: struktur KinetiX.html rusak (' + missing.join(', ') + ')');

  const scripts = [...content.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
  scripts.forEach((s, idx) => new vm.Script(s[1], { filename: 'pre_backup_' + (idx + 1) }));

  const safeLabel = String(stepLabel).replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'update';
  const now = new Date();
  const pad = n => String(n).padStart(2, '0');
  const ts = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
  const readableTime = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}:${pad(now.getSeconds())}`;

  const snapName = `KinetiX_${ts}_${safeLabel}.html`;
  const snapPath = path.join(backupDir, snapName);
  const hash = crypto.createHash('sha256').update(content).digest('hex').slice(0, 12);
  const linesCount = content.split(/\r?\n/).length;

  fs.writeFileSync(bakPath, content, 'utf8');
  fs.writeFileSync(snapPath, content, 'utf8');

  let prevLog = fs.existsSync(restoreListPath) ? fs.readFileSync(restoreListPath, 'utf8') : '';
  const rpCount = (prevLog.match(/^\[RP-\d+\]/gm) || []).length + 1;
  const rpId = 'RP-' + String(rpCount).padStart(3, '0');

  const entry = [
    `[${rpId}] ${readableTime} | Label: ${safeLabel}`,
    `  File Backup : .backups\\${snapName}`,
    `  Integritas  : SHA256=${hash} | Baris=${linesCount} | 5 Tab Utama=OK`,
    `  Restore Cmd : Copy-Item ".backups\\${snapName}" KinetiX.html -Force; node siapkan-apk.js; npx cap sync android`,
    '--------------------------------------------------------------------------------',
    ''
  ].join('\n');

  fs.writeFileSync(restoreListPath, prevLog + entry, 'utf8');
  console.log(`[Backup OK] [${rpId}] tersimpan di .backups\\${snapName}`);
  return { rpId, snapName, snapPath };
}

module.exports = { createRestorePoint };
