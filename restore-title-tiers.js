const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

// 1. Tampilkan definisi asli titleFrame(item) di KinetiX.html
const tfIdx = html.indexOf('titleFrame(');
console.log('=== DEFINISI titleFrame(item) ASLI ===');
console.log(html.slice(Math.max(0, tfIdx - 40), Math.min(html.length, tfIdx + 1200)));

// 2. Cek juga template asli picker dari backup terbaru di folder restore-points (jika ada)
const rpDir = path.join(process.cwd(), 'restore-points');
if (fs.existsSync(rpDir)) {
  const dirs = fs.readdirSync(rpDir).sort();
  for (let i = dirs.length - 1; i >= 0; i--) {
    const oldHtmlPath = path.join(rpDir, dirs[i], 'KinetiX.html');
    if (fs.existsSync(oldHtmlPath)) {
      const oldHtml = fs.readFileSync(oldHtmlPath, 'utf8');
      const oldPickerIdx = oldHtml.indexOf("const titlePicker = document.getElementById('profile-title-picker');");
      if (oldPickerIdx >= 0 && oldHtml.includes('lockedTitles')) {
        console.log('\n=== TEMPLATE PICKER ASLI DARI RESTORE POINT (' + dirs[i] + ') ===');
        console.log(oldHtml.slice(oldPickerIdx, oldPickerIdx + 2400));
        break;
      }
    }
  }
}

// 3. Perbarui renderChip pada #profile-title-picker agar menampilkan badge tier (Mythic / Emas / Silver / Perunggu) dari titleFrame(item)
const rp = createRestorePoint('restore-title-tier-labels');
const oldRenderChip = `const renderChip = (item, unlocked) => {
              const frame = this.titleFrame(item);
              const active = unlocked && equippedIds.includes(item.id);
              const label = escapeHTMLText(State.settings.lang === 'en' ? item.enTitle : item.idTitle);
              const req = escapeHTMLText(this.titleRequirement(item));
              return \`<button type="button" class="profile-title-option profile-title-frame--\${frame.className}\${active ? ' is-equipped' : ''}\${unlocked ? '' : ' is-locked'}" \${unlocked ? \`onclick="GamificationEngine.toggleAchievementTitle('\${item.id}')"\` : 'disabled'} title="\${req}"><span>\${unlocked ? (active ? '✓ ' : '') : '🔒 '}\${label}</span><small>\${req}</small></button>\`;
            };`;

const newRenderChip = `const renderChip = (item, unlocked) => {
              const frame = this.titleFrame(item);
              const active = unlocked && equippedIds.includes(item.id);
              const label = escapeHTMLText(State.settings.lang === 'en' ? item.enTitle : item.idTitle);
              const tierLabel = escapeHTMLText(frame.label || '');
              const req = escapeHTMLText(this.titleRequirement(item));
              return \`<button type="button" class="profile-title-option profile-title-frame--\${frame.className}\${active ? ' is-equipped' : ''}\${unlocked ? '' : ' is-locked'}" \${unlocked ? \`onclick="GamificationEngine.toggleAchievementTitle('\${item.id}')"\` : 'disabled'} title="\${tierLabel} • \${req}"><span style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;"><span>\${unlocked ? (active ? '✓ ' : '') : '🔒 '}\${label}</span><span class="profile-title-tier" style="font-size:10px;font-weight:700;opacity:.9;">\${tierLabel}</span></span><small>\${req}</small></button>\`;
            };`;

if (html.includes(oldRenderChip)) {
  html = html.replace(oldRenderChip, newRenderChip);
  const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
  inlineScripts.forEach((code, i) => new vm.Script(code, { filename: 'tier_label_' + (i + 1) }));
  fs.writeFileSync(htmlPath, html, 'utf8');
  console.log('\nSUKSES [' + rp.rpId + ']! Lencana tingkatan gelar (Mythic / Emas / Silver / Perunggu) sudah ditampilkan kembali.');
}
