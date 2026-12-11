const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const rp = createRestorePoint('hide-progress-bar-special-titles');
const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const oldRenderChip = `const renderChip = (item, unlocked) => {
              const frame = this.titleFrame(item);
              const prog = getProgress(item);
              const active = unlocked && equippedIds.includes(item.id);
              const label = escapeHTMLText(State.settings.lang === 'en' ? item.enTitle : item.idTitle);
              const tierLabel = escapeHTMLText(frame.label || '');
              const req = escapeHTMLText(this.titleRequirement(item));
              return \`<button type="button" class="profile-title-option profile-title-frame--\${frame.className}\${active ? ' is-equipped' : ''}\${unlocked ? '' : ' is-locked'}" \${unlocked ? \`onclick="GamificationEngine.toggleAchievementTitle('\${item.id}')"\` : 'disabled'} title="\${tierLabel} • \${req}" style="display:flex;flex-direction:column;align-items:stretch;gap:5px;width:100%;text-align:left;">
                <span style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                  <span>\${unlocked ? (active ? '✓ ' : '') : '🔒 '}\${label}</span>
                  <span class="profile-title-tier" style="font-size:10px;font-weight:700;opacity:.9;">\${tierLabel}</span>
                </span>
                <small style="opacity:.82;">\${req}</small>
                <span style="display:flex;align-items:center;gap:8px;width:100%;margin-top:1px;">
                  <span style="flex:1;height:5px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;">
                    <span style="display:block;height:100%;width:\${prog.pct}%;border-radius:999px;background:var(--title-frame-color, var(--accent));transition:width .25s ease;"></span>
                  </span>
                  <span style="font-size:10px;font-weight:700;white-space:nowrap;opacity:.9;">\${prog.current}/\${prog.target} \${prog.unit} (\${prog.pct}%)</span>
                </span>
              </button>\`;
            };`;

const newRenderChip = `const renderChip = (item, unlocked) => {
              const frame = this.titleFrame(item);
              const isSpecial = item.group === 'special' || item.id === 'special-game-master' || item.id === 'special-beta-tester';
              const prog = isSpecial ? null : getProgress(item);
              const active = unlocked && equippedIds.includes(item.id);
              const label = escapeHTMLText(State.settings.lang === 'en' ? item.enTitle : item.idTitle);
              const tierLabel = escapeHTMLText(frame.label || '');
              const req = escapeHTMLText(this.titleRequirement(item));
              const progressHtml = prog ? \`<span style="display:flex;align-items:center;gap:8px;width:100%;margin-top:1px;">
                  <span style="flex:1;height:5px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden;">
                    <span style="display:block;height:100%;width:\${prog.pct}%;border-radius:999px;background:var(--title-frame-color, var(--accent));transition:width .25s ease;"></span>
                  </span>
                  <span style="font-size:10px;font-weight:700;white-space:nowrap;opacity:.9;">\${prog.current}/\${prog.target} \${prog.unit} (\${prog.pct}%)</span>
                </span>\` : '';
              return \`<button type="button" class="profile-title-option profile-title-frame--\${frame.className}\${active ? ' is-equipped' : ''}\${unlocked ? '' : ' is-locked'}" \${unlocked ? \`onclick="GamificationEngine.toggleAchievementTitle('\${item.id}')"\` : 'disabled'} title="\${tierLabel} • \${req}" style="display:flex;flex-direction:column;align-items:stretch;gap:5px;width:100%;text-align:left;">
                <span style="display:flex;align-items:center;justify-content:space-between;gap:6px;width:100%;">
                  <span>\${unlocked ? (active ? '✓ ' : '') : '🔒 '}\${label}</span>
                  <span class="profile-title-tier" style="font-size:10px;font-weight:700;opacity:.9;">\${tierLabel}</span>
                </span>
                <small style="opacity:.82;">\${req}</small>
                \${progressHtml}
              </button>\`;
            };`;

if (!html.includes(oldRenderChip)) {
  throw new Error('Blok renderChip tidak ditemukan persis. Pastikan add-title-progress.js sudah dijalankan sebelumnya.');
}

html = html.replace(oldRenderChip, newRenderChip);

// Validasi sintaks JS sebelum menyimpan
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, i) => new vm.Script(code, { filename: 'special_title_no_bar_' + (i + 1) }));

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('SUKSES [' + rp.rpId + ']! Bar progres untuk GAME MASTER dan BETA TESTER sudah dihilangkan.');
