const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const rp = createRestorePoint('add-title-progress-bars');
const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const startMarker = "const titlePicker = document.getElementById('profile-title-picker');";
const idx = html.indexOf(startMarker);
if (idx < 0) throw new Error('Blok profile-title-picker tidak ditemukan.');

const outerIfStart = html.indexOf('if (titlePicker)', idx);
const braceStart = html.indexOf('{', outerIfStart);
let depth = 0, braceEnd = -1;
for (let i = braceStart; i < html.length; i++) {
  if (html[i] === '{') depth++;
  else if (html[i] === '}') {
    depth--;
    if (depth === 0) { braceEnd = i + 1; break; }
  }
}

const progressPickerBlock = `if (titlePicker) {
          titlePicker.classList.toggle('hidden', !this.titlePickerOpen);
          if (this.titlePickerOpen) {
            const earned = State.gamification.earnedAchievements || {};
            const equippedIds = this.getEquippedAchievementTitles().map(item => item.id);
            const workoutCount = this.getWorkoutDayCount();
            const loginCount = Object.keys(State.gamification.dailyPresence || {}).length;
            const streakCount = Math.max(this.getCurrentStreak(), this.getBestStreak());
            const getProgress = (item) => {
              const target = Math.max(1, Number(item.threshold) || 1);
              let current = 0;
              let unit = 'hari';
              if (item.group === 'workout') { current = workoutCount; unit = 'sesi'; }
              else if (item.group === 'login') { current = loginCount; unit = 'hari hadir'; }
              else if (item.group === 'streak') { current = streakCount; unit = 'hari streak'; }
              else if (item.group === 'special') { current = earned[item.id] ? 1 : 0; unit = 'khusus'; }
              const clamped = Math.min(target, Math.max(0, current));
              const pct = earned[item.id] ? 100 : Math.min(100, Math.round((clamped / target) * 100));
              return { current: earned[item.id] ? target : clamped, target, pct, unit };
            };
            const sortByRarity = (a, b) => this.titleFrame(b).rarity - this.titleFrame(a).rarity
              || b.threshold - a.threshold
              || this.ACHIEVEMENTS.indexOf(a) - this.ACHIEVEMENTS.indexOf(b);
            const unlockedTitles = this.ACHIEVEMENTS.filter(item => {
              if (item.id === 'special-game-master' && !State.gamification?.gmCodeRedeemed) return false;
              if (item.id === 'special-beta-tester' && !State.gamification?.btCodeRedeemed) return false;
              return Boolean(earned[item.id]);
            }).sort((a, b) =>
              sortByRarity(a, b) || Date.parse(earned[b.id]) - Date.parse(earned[a.id]));
            const lockedTitles = this.ACHIEVEMENTS.filter(item => !earned[item.id] && item.group !== 'special').sort((a, b) =>
              (getProgress(b).pct - getProgress(a).pct) || sortByRarity(a, b));
            const renderChip = (item, unlocked) => {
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
            };
            titlePicker.innerHTML = \`
              <div class="profile-title-picker-head">
                <strong>Pilih Gelar Profil (\${equippedIds.length}/3)</strong>
                <button type="button" class="btn btn-secondary btn-xs" onclick="GamificationEngine.toggleTitlePicker(event)">Tutup</button>
              </div>
              <div class="profile-title-picker-list">
                \${unlockedTitles.length ? unlockedTitles.map(it => renderChip(it, true)).join('') : '<div style="font-size:11px;color:var(--text-secondary);padding:4px 0;">Belum ada gelar terbuka. Progres menuju masing-masing gelar:</div>'}
                \${lockedTitles.map(it => renderChip(it, false)).join('')}
              </div>
            \`;
          }
        }`;

html = html.slice(0, outerIfStart) + progressPickerBlock + html.slice(braceEnd);

// Validasi sintaks JS
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, i) => new vm.Script(code, { filename: 'title_progress_' + (i + 1) }));

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('SUKSES [' + rp.rpId + ']! Bar progres & capaian target gelar sudah ditambahkan.');
