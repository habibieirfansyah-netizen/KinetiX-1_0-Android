const fs = require('fs');
const vm = require('vm');
const assert = require('assert');

const html = fs.readFileSync('KinetiX.html', 'utf8').replace(/\r\n/g, '\n');
const scripts = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]);

// 1. Verifikasi sintaks seluruh blok <script> di KinetiX.html
scripts.forEach((code, idx) => {
  new vm.Script(code, { filename: `KinetiX.html#script-${idx}` });
});

const mainScript = scripts.find(s => s.includes('function kxClone(') && s.includes('_resolveExercise('));
assert.ok(mainScript, 'Main script dengan kxClone dan _resolveExercise harus ditemukan');
assert.ok(!mainScript.includes('const kxClone ='), 'Deklarasi kxClone lokal di DOMContentLoaded harus sudah dihapus');

function extractBlock(source, signature) {
  const start = source.indexOf(signature);
  assert.notStrictEqual(start, -1, `Signature tidak ditemukan: ${signature}`);
  const braceStart = source.indexOf('{', start);
  assert.notStrictEqual(braceStart, -1, `Kurung kurawal buka tidak ditemukan untuk: ${signature}`);
  let depth = 0;
  for (let i = braceStart; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}') {
      depth--;
      if (depth === 0) return source.slice(start, i + 1);
    }
  }
  throw new Error(`Kurung kurawal tutup tidak seimbang untuk: ${signature}`);
}

const kxCloneCode = extractBlock(mainScript, 'function kxClone(');
const confirmFinishCode = extractBlock(mainScript, 'confirmFinishSession() {');
const normEquipCode = extractBlock(mainScript, '_normalizeEquipment(');
const equipScoreCode = extractBlock(mainScript, '_equipmentPriorityScore(');
const resolveExerciseCode = extractBlock(mainScript, '_resolveExercise(exId,');

// 2. Uji kxClone (objek bersarang, Date, & referensi sirkular)
const ctxClone = { WeakMap, Date, Array, Object };
vm.createContext(ctxClone);
vm.runInContext(kxCloneCode, ctxClone);

const sample = { a: 1, nested: { b: [2, 3] }, d: new Date('2026-12-03T00:00:00Z') };
sample.self = sample;
const cloned = ctxClone.kxClone(sample);
assert.notStrictEqual(cloned, sample);
assert.strictEqual(cloned.nested.b[1], 3);
assert.strictEqual(cloned.self, cloned);

// 3. Uji Temuan 01: confirmFinishSession (sukses, anti-klik ganda, & rollback saat storage gagal)
let xpCalls = 0;
let storageShouldFail = false;
const ctxSession = {
  WeakMap, Date, Array, Object,
  EXERCISE_MAP: new Map(),
  EXERCISE_DB: [{ id: 'bench_press', name: 'Bench Press', assisted: false }],
  TimeEngine: { getTodayStr: () => '2026-12-03' },
  BiometricEngine: { getGoalProfile: () => ({ repRange: [8, 12], targetRir: 2 }) },
  UnitHelper: { toDisplay: v => v, roundToIncrement: v => v, toKg: v => v },
  GamificationEngine: {
    WORKOUT_XP: 25,
    lastAward: null,
    awardWorkout: () => { xpCalls++; ctxSession.State.gamification.xp += 25; return true; },
    getWorkoutNoRewardReason: () => 'Durasi < 20 menit'
  },
  SocialEngine: { recordWorkout: () => {} },
  PhoneStore: { ready: true, last: 'init', native: null, save() { this.last = storageShouldFail ? '' : 'saved'; } },
  SyncEngine: {
    markDirty: () => {
      ctxSession.PhoneStore.last = storageShouldFail ? '' : '{"ok":true}';
    }
  },
  TimerEngine: { stopSilent: () => {} },
  ScheduleEngine: { renderCalendar: () => {} },
  App: { renderAll: () => {} },
  DecisionModal: { open: () => {} },
  escapeHTMLText: s => String(s),
  window: {},
  State: {
    settings: { unit: 'kg', increment: 2.5, lang: 'id' },
    schedule: { completedDates: {}, prescriptions: {}, exerciseHistory: {}, restDayPenaltyFlag: false },
    gamification: { xp: 0 },
    vouchers: []
  }
};
vm.createContext(ctxSession);
vm.runInContext(kxCloneCode, ctxSession);
for (const fn of ['canProgressSet', 'setScore', 'nextLoad']) {
  vm.runInContext(extractBlock(mainScript, 'function ' + fn + '('), ctxSession);
}
vm.runInContext(`
  globalThis.workoutStub = {
    activeSession: {
      dateStr: '2026-12-03',
      durationSec: 1205,
      readOnly: false,
      exercises: [{ exId: 'bench_press', sets: [{ w: 60, r: 10, rir: 2, done: true }] }]
    },
    calculateSessionSummary: () => ({ totalVolumeKg: 600, totalSetsDone: 1 }),
    formatDuration: () => '20 mnt 5 dtk',
    resetStopwatchManual: () => {},
    render: () => {},
    ${confirmFinishCode}
  };
`, ctxSession);

// 3a. Simulasi storage gagal -> sesi TIDAK terkunci dan XP di-rollback
storageShouldFail = true;
const failedResult = ctxSession.workoutStub.confirmFinishSession();
assert.strictEqual(failedResult, false);
assert.strictEqual(ctxSession.workoutStub.activeSession.readOnly, false);
assert.strictEqual(ctxSession.State.gamification.xp, 0);
assert.strictEqual(ctxSession.State.schedule.completedDates['2026-12-03'], undefined);

// 3b. Simulasi storage sukses + klik konfirmasi 2x -> tersimpan 1x dan XP hanya 25
storageShouldFail = false;
xpCalls = 0;
const okFirst = ctxSession.workoutStub.confirmFinishSession();
const okSecond = ctxSession.workoutStub.confirmFinishSession();
assert.strictEqual(okFirst, true);
assert.strictEqual(okSecond, false);
assert.strictEqual(xpCalls, 1);
assert.strictEqual(ctxSession.State.gamification.xp, 25);
assert.strictEqual(ctxSession.State.schedule.completedDates['2026-12-03'].readOnly, true);

// 4. Uji Temuan 02: _resolveExercise pada kasus audit (Bodyweight + Nyeri Bahu pada Push)
const exercisesJs = fs.readFileSync('src/data/exercises.data.js', 'utf8');
const ctxResolve = {
  State: { user: { equipment: 'bodyweight', injuries: ['shoulder'] } },
  window: {}
};
vm.createContext(ctxResolve);
vm.runInContext(exercisesJs, ctxResolve);
if (!ctxResolve.EXERCISE_DB && ctxResolve.window.EXERCISE_DB) ctxResolve.EXERCISE_DB = ctxResolve.window.EXERCISE_DB;
vm.runInContext(`
  const EXERCISE_DB = window.__KX_EXERCISE_DB__;
  const EXERCISE_MAP = new Map(EXERCISE_DB.map(ex => [ex.id, ex]));
  const resolverObj = { ${normEquipCode}, ${equipScoreCode}, ${resolveExerciseCode} };
  function runResolve(id, part) { return resolverObj._resolveExercise(id, part); }
`, ctxResolve);

const resUnresolved = ctxResolve.runResolve('incline_db_press', 'push');
const hasShoulderConflict = (resUnresolved.meta.contraindications || []).includes('shoulder');
const supportsBw = (resUnresolved.meta.equipment || ['gym']).includes('bodyweight');
assert.ok(hasShoulderConflict || !supportsBw, 'Tidak ada gerakan Push bodyweight yang bebas konflik bahu');
assert.strictEqual(resUnresolved.unresolved, true);
assert.strictEqual(resUnresolved.substitutionReason, 'unresolved');
assert.ok(resUnresolved.matchedInjuries.includes('shoulder'));

ctxResolve.State.user.equipment = 'gym';
ctxResolve.State.user.injuries = [];
const resValid = ctxResolve.runResolve('incline_db_press', 'push');
assert.strictEqual(resValid.unresolved, false);
assert.strictEqual(resValid.meta.id, 'incline_db_press');


// 5. Uji evaluateSetScience langsung dari KinetiX.html (surplus RIR di tujuan Hypertrophy)
const evalSetCode = extractBlock(mainScript, 'evaluateSetScience(exMeta,');
const ctxEval = {
  State: { user: { goal: 'hypertrophy' }, settings: { lang: 'id', unit: 'kg', increment: 2.5 } },
  BiometricEngine: { getGoalProfile: () => ({ label: 'Hypertrophy', repRange: [8, 12], targetRir: 2 }) },
  UnitHelper: {
    toDisplay: v => Math.round(v * 10) / 10,
    toKg: v => v,
    roundToIncrement: v => Math.round(v / 2.5) * 2.5
  },
  Number, Math, Object, String, Boolean
};
vm.createContext(ctxEval);
for (const key of ['canProgressSet','nextLoad']) vm.runInContext(extractBlock(mainScript, 'function ' + key + '('), ctxEval);
vm.runInContext(`globalThis.evalRunner = { ${evalSetCode} };`, ctxEval);

const hypertrophySurplus = ctxEval.evalRunner.evaluateSetScience(
  { id: 'bench_press', assisted: false },
  { w: 60, r: 8, rir: 5 }
);
assert.strictEqual(hypertrophySurplus.type, 'increase-load', 'Hypertrophy dengan surplus +3 RIR wajib menyarankan naik beban');
assert.strictEqual(hypertrophySurplus.suggestedSet.w, 62.5, 'Kenaikan dibatasi satu langkah alat');
assert.strictEqual(hypertrophySurplus.suggestedSet.r, 8, 'Target repetisi di-reset ke batas bawah zona (8 rep)');

console.log('ALL FASE 1 REGRESSION TESTS PASSED!');



