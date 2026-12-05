const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync('KinetiX.html', 'utf8').replace(/\r\n/g, '\n');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);

scripts.forEach((code, idx) => {
  new vm.Script(code, { filename: `KinetiX.html#script-${idx}` });
});

const mainScript = scripts.find(s => s.includes('function sanitizeStateValue(') && s.includes('const PhoneStore='));
assert.ok(mainScript, 'Main script dengan sanitizeStateValue dan PhoneStore harus ditemukan');

function extractBlock(source, signature) {
  const start = source.indexOf(signature);
  assert.notStrictEqual(start, -1, `Signature tidak ditemukan: ${signature}`);
  const braceStart = source.indexOf('{', start);
  assert.notStrictEqual(braceStart, -1, `Kurung kurawal buka tidak ditemukan: ${signature}`);
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Kurung kurawal tutup tidak seimbang: ${signature}`);
}

function extractIife(source, signature) {
  const start = source.indexOf(signature);
  assert.notStrictEqual(start, -1, `Signature IIFE tidak ditemukan: ${signature}`);
  const braceStart = source.indexOf('{', start);
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) {
        const semi = source.indexOf(';', i);
        return source.slice(start, semi + 1);
      }
    }
  }
  throw new Error(`Kurung kurawal IIFE tidak seimbang: ${signature}`);
}

const safeUrlCode = extractBlock(mainScript, 'function isSafeImageDataUrl(');
const sanitizeCode = extractBlock(mainScript, 'function sanitizeStateValue(');
const phoneStoreCode = extractBlock(mainScript, 'const PhoneStore={');
const debouncerCode = extractIife(mainScript, '(function initStorageDebouncer()');

// Uji Temuan 03 & 05: avatarDataUrl > 5000 char dipertahankan, XSS/string rusak ditolak, dan >730 log makan tidak terpotong
const ctxSan = { Error, Number, Math, Array, Object, String, Boolean };
vm.createContext(ctxSan);
vm.runInContext(safeUrlCode + '\n' + sanitizeCode, ctxSan);

const validAvatar = 'data:image/jpeg;base64,' + 'A'.repeat(27207);
const sanitizedUser = ctxSan.sanitizeStateValue({ avatarDataUrl: validAvatar, bio: 'B'.repeat(6000) });
assert.strictEqual(sanitizedUser.avatarDataUrl.length, validAvatar.length, 'Avatar 27.207 char tidak boleh terpotong menjadi 5.000');
assert.strictEqual(sanitizedUser.bio.length, 5000, 'Teks biasa tetap dibatasi 5.000 char');

const xssAvatar = ctxSan.sanitizeStateValue({ avatarDataUrl: 'data:image/jpeg;base64,AAA" onerror="alert(1)' });
assert.strictEqual(xssAvatar.avatarDataUrl, '', 'Payload berbahaya di avatarDataUrl wajib ditolak');

assert.ok(!mainScript.includes('dailyHistory || []).slice(-730)'), 'dailyHistory tidak boleh dipotong ke 730 saat normalisasi');
assert.ok(!mainScript.includes('progressHistory || []).slice(-500)'), 'progressHistory tidak boleh dipotong ke 500 saat normalisasi');
assert.ok(!mainScript.includes('avatar.innerHTML = `<img src="${State.user.avatarDataUrl}'), 'Avatar profil tidak boleh dirender via innerHTML');

// Uji Temuan 04: 5 kondisi penyimpanan (WebView & Native) + gagal kuota tertunda
let quotaExceeded = false;
let nativeShouldFail = false;
const diskMap = new Map();
function FakeStorage() {}
FakeStorage.prototype.setItem = function (k, v) {
  if (quotaExceeded) throw new Error('QuotaExceededError');
  diskMap.set(k, v);
};
FakeStorage.prototype.getItem = function (k) { return diskMap.has(k) ? diskMap.get(k) : null; };
FakeStorage.prototype.removeItem = function (k) { diskMap.delete(k); };
const ls = new FakeStorage();

const syncEl = { textContent: '' };
const ctxStore = {
  Storage: FakeStorage,
  localStorage: ls,
  Map, Array, Date, JSON, String, Number, Boolean, Promise, Error,
  setTimeout, clearTimeout,
  StorageVault: { KEY: 'kinetix_prod_state_v1' },
  WorkoutEngine: { activeSession: null, stopwatchRunning: false },
  TimerEngine: { isRunning: false },
  State: { user: { name: 'Uji' }, schedule: { completedDates: {} }, storageRevision: '0' },
  document: { hidden: false, getElementById: (id) => (id === 'sync-text' ? syncEl : null) }
};
ctxStore.window = ctxStore;
vm.createContext(ctxStore);
vm.runInContext(phoneStoreCode + ';\n' + debouncerCode, ctxStore);

(async () => {
  ctxStore.PhoneStore.ready = true;
  const bigPayload = 'X'.repeat(2000);

  // Kondisi A: WebView tertunda -> status harus 'Menyimpan…' dulu, lalu 'Tersimpan' setelah flush sukses
  quotaExceeded = false;
  ctxStore.State.user.name = bigPayload + '-A';
  ctxStore.PhoneStore.save();
  assert.strictEqual(syncEl.textContent, 'Menyimpan\u2026', 'Saat masih antre di debouncer, status tidak boleh sudah Tersimpan');
  ctxStore.window.__kxStorageHook.flushAll();
  assert.strictEqual(syncEl.textContent, 'Tersimpan');

  // Kondisi B: WebView kuota penuh saat flush (non-native) -> status harus 'Gagal menyimpan' & antrean gagal tercatat
  quotaExceeded = true;
  ctxStore.State.user.name = bigPayload + '-B';
  ctxStore.PhoneStore.save();
  assert.strictEqual(syncEl.textContent, 'Menyimpan\u2026');
  ctxStore.window.__kxStorageHook.flushAll();
  assert.strictEqual(syncEl.textContent, 'Gagal menyimpan');
  assert.strictEqual(ctxStore.window.__kxStorageHook.hasFailed('kinetix_prod_state_v1'), true);
  assert.strictEqual(ctxStore.PhoneStore.last, '', 'PhoneStore.last harus di-reset agar pengguna bisa mencoba ulang');

  // Kondisi C: Native aktif, WebView gagal tapi Native berhasil -> 'Tersimpan di perangkat'
  ctxStore.PhoneStore.native = {
    write: async () => { if (nativeShouldFail) throw new Error('NativeIOError'); }
  };
  quotaExceeded = true;
  nativeShouldFail = false;
  ctxStore.State.user.name = bigPayload + '-C';
  ctxStore.PhoneStore.save();
  ctxStore.window.__kxStorageHook.flushAll();
  await ctxStore.PhoneStore.queue;
  assert.strictEqual(syncEl.textContent, 'Tersimpan di perangkat');

  // Kondisi D: Native aktif, WebView berhasil tapi Native gagal -> 'Tersimpan di WebView'
  quotaExceeded = false;
  nativeShouldFail = true;
  ctxStore.State.user.name = bigPayload + '-D';
  ctxStore.PhoneStore.save();
  ctxStore.window.__kxStorageHook.flushAll();
  await ctxStore.PhoneStore.queue;
  assert.strictEqual(syncEl.textContent, 'Tersimpan di WebView');

  // Kondisi E: Kedua media gagal -> 'Gagal menyimpan'
  quotaExceeded = true;
  nativeShouldFail = true;
  ctxStore.State.user.name = bigPayload + '-E';
  ctxStore.PhoneStore.save();
  ctxStore.window.__kxStorageHook.flushAll();
  await ctxStore.PhoneStore.queue;
  assert.strictEqual(syncEl.textContent, 'Gagal menyimpan');

  console.log('ALL FASE 2 REGRESSION TESTS PASSED!');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
