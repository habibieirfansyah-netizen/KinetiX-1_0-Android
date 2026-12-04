const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { createRestorePoint } = require('./backup-helper');

const rp = createRestorePoint('lock-rest-timer-until-workout-starts');
const htmlPath = path.join(process.cwd(), 'KinetiX.html');
let html = fs.readFileSync(htmlPath, 'utf8');

const bridgeRe = /<script>\s*\/\* #MODULE: NATIVE_CLOCK_BRIDGE \*\/[\s\S]*?<\/script>\s*/;
const match = html.match(bridgeRe);
if (!match) throw new Error('Blok NATIVE_CLOCK_BRIDGE tidak ditemukan.');

let bridgeBlock = match[0];

const lockHelperCode = String.raw`      function enforceRestTimerLockState() {
        var boxEl = document.getElementById('rest-timer-box');
        if (!boxEl) return;
        var sw = detectStopwatchState();
        var isWorkoutActive = (sw.state === 'running' || sw.state === 'paused');

        boxEl.style.opacity = isWorkoutActive ? '1' : '0.45';
        boxEl.style.pointerEvents = isWorkoutActive ? '' : 'none';
        boxEl.dataset.kxLocked = isWorkoutActive ? '0' : '1';

        boxEl.querySelectorAll('button').forEach(function (btn) {
          btn.disabled = !isWorkoutActive;
          btn.setAttribute('aria-disabled', String(!isWorkoutActive));
        });
      }

      function syncToNative(force) {`;

if (!bridgeBlock.includes('enforceRestTimerLockState')) {
  const anchor = '      function syncToNative(force) {';
  if (!bridgeBlock.includes(anchor)) {
    throw new Error('Anchor syncToNative tidak ditemukan.');
  }
  bridgeBlock = bridgeBlock.replace(anchor, lockHelperCode + '\n        enforceRestTimerLockState();');

  // Cegah klik pada #rest-timer-box di fase capture bila latihan belum dimulai
  const clickAnchor = '      document.addEventListener(\'click\', function (ev) {';
  const clickGuard = String.raw`      document.addEventListener('click', function (ev) {
        var restBox = ev.target && ev.target.closest ? ev.target.closest('#rest-timer-box') : null;
        if (restBox) {
          var swNow = detectStopwatchState();
          if (swNow.state === 'stopped') {
            ev.stopImmediatePropagation();
            ev.preventDefault();
            enforceRestTimerLockState();
            return;
          }
        }`;
  bridgeBlock = bridgeBlock.replace(clickAnchor, clickGuard);
}

html = html.replace(bridgeRe, bridgeBlock);

// Validasi sintaks JS sebelum menyimpan
const inlineScripts = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);
inlineScripts.forEach((code, idx) => new vm.Script(code, { filename: 'lock_rest_' + (idx + 1) }));

fs.writeFileSync(htmlPath, html, 'utf8');
console.log('SUKSES [' + rp.rpId + ']! Tombol Istirahat Set otomatis terkunci sebelum latihan dimulai.');
