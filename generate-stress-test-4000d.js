const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = process.cwd();
const html = fs.readFileSync(path.join(root, 'KinetiX.html'), 'utf8');

function extractConstOrFn(src, marker) {
  const idx = src.indexOf(marker);
  if (idx < 0) return '';
  const openChar = src.slice(idx).match(/[\{\[]/)?.[0];
  if (!openChar) return '';
  const closeChar = openChar === '{' ? '}' : ']';
  const start = src.indexOf(openChar, idx);
  let depth = 0;
  let inStr = null;
  for (let i = start; i < src.length; i++) {
    const ch = src[i];
    if (inStr) {
      if (ch === '\\') { i++; continue; }
      if (ch === inStr) inStr = null;
      continue;
    }
    if (ch === '"' || ch === "'" || ch === '`') { inStr = ch; continue; }
    if (ch === openChar) depth++;
    else if (ch === closeChar) {
      depth--;
      if (depth === 0) {
        const end = src[i + 1] === ';' ? i + 2 : i + 1;
        return src.slice(idx, end);
      }
    }
  }
  return '';
}

// Ambil konstanta dan fungsi inti dari KinetiX.html untuk sandbox & verifikasi
const exDbSrc = extractConstOrFn(html, 'const EXERCISE_DB =') || extractConstOrFn(html, 'let EXERCISE_DB =');
const goalSrc = extractConstOrFn(html, 'const GOAL_PROFILES =');
const injurySrc = extractConstOrFn(html, 'const INJURY_OPTIONS =');
const sanitizeSrc = extractConstOrFn(html, 'function sanitizeStateValue(');
const mergeSrc = extractConstOrFn(html, 'function mergeSafeState(');
const freshSrc = extractConstOrFn(html, 'function createFreshUserState(');
const defaultSrc = extractConstOrFn(html, 'function createDefaultState(');
const normSrc = extractConstOrFn(html, 'function normalizeState(');

const sandbox = {
  Date, Math, Array, Object, String, Number, Boolean, JSON, Map, Set, RegExp, Error, TypeError,
  console,
  window: {},
  self: {},
  TimeEngine: {
    getTodayStr: () => '2026-12-02',
    getLocalDayStr: () => '2026-12-02',
    formatDisplayDate: () => '02 Des 2026'
  }
};
vm.createContext(sandbox);

// Muat data latihan eksternal jika EXERCISE_DB dimuat dari data/exercises.data.js
const dataExPath = path.join(root, 'data', 'exercises.data.js');
const srcExPath = path.join(root, 'src', 'data', 'exercises.json');
if (fs.existsSync(dataExPath)) {
  vm.runInContext(fs.readFileSync(dataExPath, 'utf8'), sandbox);
  sandbox.EXERCISE_DB = sandbox.window.EXERCISE_DB || (sandbox.window.__KINETIX_DATA__ && sandbox.window.__KINETIX_DATA__.EXERCISE_DB) || sandbox.EXERCISE_DB || [];
} else if (fs.existsSync(srcExPath)) {
  sandbox.EXERCISE_DB = JSON.parse(fs.readFileSync(srcExPath, 'utf8'));
} else if (exDbSrc) {
  vm.runInContext(exDbSrc, sandbox);
}

if (goalSrc) vm.runInContext(goalSrc, sandbox);
else sandbox.GOAL_PROFILES = { hypertrophy: {}, fat_loss: {}, strength: {}, recomp: {} };
if (injurySrc) vm.runInContext(injurySrc, sandbox);
else sandbox.INJURY_OPTIONS = [];

// Buat kerangka state kompatibel dari createDefaultState jika berhasil, atau dari struktur valid
let state;
try {
  if (sanitizeSrc) vm.runInContext(sanitizeSrc, sandbox);
  if (mergeSrc) vm.runInContext(mergeSrc, sandbox);
  if (freshSrc) vm.runInContext(freshSrc, sandbox);
  if (defaultSrc) vm.runInContext(defaultSrc, sandbox);
  if (normSrc) vm.runInContext(normSrc, sandbox);
  state = sandbox.createDefaultState();
} catch (e) {
  console.log('Info sandbox default:', e.message);
  state = {
    user: {},
    schedule: { activeDays: [1, 2, 4, 5], completedDates: {}, personalRecords: {}, prescriptions: {} },
    nutrition: { dayType: 'training', dailyHistory: [], consumedMeals: {}, customFoods: [], customIngredients: {} },
    settings: { lang: 'id', theme: 'dark', unit: 'kg', increment: 2.5 },
    gamification: { xp: 0, xpLedger: [], workoutAwards: [], dailyCheckins: {}, dailyPresence: {}, earnedAchievements: {} },
    social: { friends: [], chats: [], partyQuests: [], calendarEvents: [] },
    vouchers: [],
    aiHistory: [],
    activeTab: 'profile',
    isLoggedIn: true
  };
}

const validExercises = Array.isArray(sandbox.EXERCISE_DB) && sandbox.EXERCISE_DB.length
  ? sandbox.EXERCISE_DB
  : [
      { id: 'barbell_flat_bench_press', name: 'Barbell Flat Bench Press', muscle: 'Chest' },
      { id: 'barbell_back_squat', name: 'Barbell Back Squat', muscle: 'Quads' },
      { id: 'lat_pulldown', name: 'Lat Pulldown', muscle: 'Back' },
      { id: 'barbell_rdl', name: 'Barbell Romanian Deadlift', muscle: 'Hamstrings' },
      { id: 'overhead_db_press', name: 'Overhead Dumbbell Press', muscle: 'Shoulders' },
      { id: 'lateral_raise_db', name: 'Dumbbell Lateral Raise', muscle: 'Shoulders' },
      { id: 'bent_over_barbell_row', name: 'Bent-Over Barbell Row', muscle: 'Back' },
      { id: 'leg_extension_machine', name: 'Leg Extension Machine', muscle: 'Quads' }
    ];

const validGoalKey = Object.keys(sandbox.GOAL_PROFILES || {})[0] || 'hypertrophy';

const pickValidEx = (kw, fallbackIdx) => {
  const hits = validExercises.filter(e =>
    kw.some(k => ((e.id || '') + ' ' + (e.name || '') + ' ' + (e.muscle || '')).toLowerCase().includes(k))
  );
  return (hits.length >= 4 ? hits : validExercises.slice(fallbackIdx, fallbackIdx + 4)).slice(0, 4);
};

const splits = [
  { key: 'UPPER-A', title: 'Upper Body A (Dada & Punggung)', items: pickValidEx(['bench', 'row', 'pulldown', 'press'], 0) },
  { key: 'LOWER-A', title: 'Lower Body A (Quad & Hamstring)', items: pickValidEx(['squat', 'leg_press', 'rdl', 'calf'], 4) },
  { key: 'UPPER-B', title: 'Upper Body B (Bahu & Lengan)', items: pickValidEx(['shoulder', 'lateral', 'curl', 'tricep'], 8) },
  { key: 'LOWER-B', title: 'Lower Body B (Posterior & Core)', items: pickValidEx(['deadlift', 'extension', 'leg_curl', 'plank'], 12) }
];

// Generator deterministik
let seed = 20261202;
const rand = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const randInt = (min, max) => Math.floor(rand() * (max - min + 1)) + min;
const r1 = (n) => Math.round(n * 10) / 10;
const r2 = (n) => Math.round(n * 100) / 100;

const TOTAL_DAYS = 4000;
const endDate = new Date('2026-12-02T12:00:00Z');
const startDate = new Date(endDate.getTime() - (TOTAL_DAYS - 1) * 86400000);
const dob = '1989-12-15'; // Usia 26 tahun saat hari ke-1 (2015-12-20)

const completedDates = {};
const personalRecords = {};
const workoutAwards = [];
const dailyCheckins = {};
const dailyHistory = [];
const progressHistory = [];

const scheduledDow = new Set([1, 2, 4, 5]); // Sen, Sel, Kam, Jum
let splitCursor = 0;
let totalWorkouts = 0;
let totalNutritionDays = 0;

for (let d = 0; d < TOTAL_DAYS; d++) {
  const cur = new Date(startDate.getTime() + d * 86400000);
  const dateStr = cur.toISOString().slice(0, 10);
  const dow = cur.getUTCDay();
  const p = d / (TOTAL_DAYS - 1);

  // Tren komposisi tubuh makin ideal dari 113.0 kg (usia 26, TB 175) -> ~76.2 kg (BF 13.6%, SMM 42.1 kg)
  const curve = 1 - Math.pow(1 - p, 2.35);
  const wave = Math.sin(d / 45) * 0.55;

  const weightKg = r1(113.0 - (36.8 * curve) + wave);
  const bodyFatPct = r1(34.8 - (21.2 * curve) + (wave * 0.22));
  const skeletalMuscleKg = r1(36.1 + (6.0 * curve) + (wave * 0.1));
  const fatMassKg = r1(weightKg * (bodyFatPct / 100));
  const leanBodyMassKg = r1(weightKg - fatMassKg);
  const muscleMassKg = r1(leanBodyMassKg * 0.94);
  const boneMassKg = r1(3.1 + (0.3 * curve));
  const bodyWaterPct = r1(47.8 + (15.0 * curve));
  const bodyWaterKg = r1(weightKg * (bodyWaterPct / 100));
  const skeletalMusclePct = r1((skeletalMuscleKg / weightKg) * 100);
  const proteinPct = r1(14.5 + (4.2 * curve));
  const subFatPct = r1(bodyFatPct * 0.86);
  const visceralFat = Math.max(4, Math.round(16 - (10 * curve)));
  const bmiReported = r1(weightKg / (1.75 * 1.75));
  const waist = r1(114.5 - (35.0 * curve));
  const hip = r1(116.5 - (21.5 * curve));
  const whrReported = r2(waist / hip);
  const bmrKcal = Math.round(1975 - (135 * curve) + (skeletalMuscleKg - 36.1) * 18);
  const ageNow = Math.floor(26 + (d / 365.25));
  const physicalAge = Math.max(22, Math.round((ageNow + 7) - (13 * curve)));

  const biaSnap = {
    weightKg, bodyFatPct, skeletalMuscleKg, muscleMassKg, fatMassKg, boneMassKg,
    leanBodyMassKg, bodyWaterPct, bodyWaterKg, skeletalMusclePct, proteinPct,
    subFatPct, visceralFat, bmrKcal, bmiReported, whrReported, physicalAge
  };
  const measSnap = {
    neck: r1(43.5 - 5.5 * curve),
    shoulder: r1(118.0 + 4.5 * curve),
    chest: r1(114.0 - 9.0 * curve + 3.0 * Math.sin(p * Math.PI)),
    waist,
    hip,
    bicep: r1(36.5 + 3.2 * curve),
    thigh: r1(66.0 - 7.5 * curve),
    calf: r1(41.5 - 2.0 * curve)
  };

  // A. Cek BIA rutin setiap 30 hari (~134 titik)
  if (d === 0 || d % 30 === 0 || d === TOTAL_DAYS - 1) {
    progressHistory.push({
      id: 'bia_' + dateStr,
      date: dateStr,
      weightKg,
      heightCm: 175,
      bia: biaSnap,
      measurements: measSnap,
      scaleReport: {
        source: d < 2000 ? 'Smart Scale BIA' : 'InBody H20N',
        time: '07:15',
        units: {
          weightKg: 'kg',
          bodyFatPct: '%',
          skeletalMuscleKg: 'kg',
          visceralFat: 'level',
          bmrKcal: 'kkal',
          bmiReported: 'kg/m²',
          whrReported: 'rasio',
          physicalAge: 'th'
        }
      },
      notes: d === 0 ? 'Baseline awal 113 kg (usia 26)' : (d === TOTAL_DAYS - 1 ? 'Kondisi puncak hari ke-4000' : 'Evaluasi BIA bulanan')
    });
  }

  // B. Latihan mengikuti jadwal, tapi ~14% lupa/skip + sesekali ganti hari (human-like)
  const isSched = scheduledDow.has(dow);
  const forgot = isSched && rand() < 0.14;
  const makeup = !isSched && dow === 6 && rand() < 0.12;
  const trainedToday = (isSched && !forgot) || makeup;

  if (trainedToday) {
    const sp = splits[splitCursor % splits.length];
    splitCursor++;
    totalWorkouts++;
    const isDeload = (Math.floor(d / 7) % 8 === 7);
    const mult = (0.55 + 0.78 * Math.pow(p, 0.72)) * (isDeload ? 0.85 : 1.0);
    const durationSec = randInt(2700, 4800);

    const exEntries = sp.items.map((ex, i) => {
      const load = Math.max(5, Math.round(((20 + i * 12.5) * mult) / 2.5) * 2.5);
      const numSets = isDeload ? 2 : 3;
      const sets = [];
      for (let s = 1; s <= numSets; s++) {
        const reps = Math.max(6, randInt(9, 12) - (s === 3 ? randInt(0, 2) : 0));
        const rir = isDeload ? 3 : (s === numSets ? randInt(1, 2) : 2);
        sets.push({
          w: load,
          r: reps,
          rir: rir,
          completed: true,
          entered: { w: true, r: true, rir: true }
        });

        const e1rm = r1(load * (1 + (reps + rir) / 30));
        if (!personalRecords[ex.id] || e1rm > (personalRecords[ex.id].e1rm || 0)) {
          personalRecords[ex.id] = {
            exId: ex.id,
            w: load,
            r: reps,
            rir: rir,
            e1rm: e1rm,
            date: dateStr
          };
        }
      }
      return {
        exId: ex.id,
        name: ex.name,
        muscle: ex.muscle || 'Full Body',
        sets: sets
      };
    });

    completedDates[dateStr] = {
      splitKey: sp.key,
      title: sp.title,
      durationSec: durationSec,
      exercises: exEntries
    };
    workoutAwards.push({ date: dateStr, xp: 25 });
  }

  // C. Log nutrisi: kadang sehat (78%), kadang tidak sehat/cheat (22%), kadang lupa isi (9%)
  if (rand() > 0.09) {
    totalNutritionDays++;
    const unhealthy = rand() < 0.22;
    const targetKcal = Math.round((bmrKcal * 1.45 + (curve < 0.65 ? -350 : 120)) * (trainedToday ? 1.06 : 0.94));
    const targetProtein = Math.round(weightKg * 1.95);
    const kcal = unhealthy ? Math.round(targetKcal * (1.22 + rand() * 0.26)) : Math.round(targetKcal * (0.94 + rand() * 0.1));
    const pVal = unhealthy ? randInt(80, 120) : targetProtein;
    const fVal = unhealthy ? randInt(85, 130) : Math.round((kcal * 0.26) / 9);
    const cVal = Math.max(70, Math.round((kcal - pVal * 4 - fVal * 9) / 4));

    dailyCheckins[dateStr] = 'nutrition';

    // Simpan 730 hari terakhir ke dailyHistory (sesuai batas slice(-730) di normalizeState)
    if (d >= TOTAL_DAYS - 730) {
      dailyHistory.push({
        date: dateStr,
        dayType: trainedToday ? 'training' : 'rest',
        p: pVal,
        c: cVal,
        f: fVal,
        protein: pVal,
        carbs: cVal,
        fat: fVal,
        kcal: kcal,
        targetKcal: targetKcal,
        targetProtein: targetProtein,
        meals: unhealthy
          ? [
              { name: 'Nasi Uduk & Gorengan', p: 22, c: 78, f: 32, kcal: 688 },
              { name: 'Ayam Geprek Crispy & Boba', p: 42, c: 96, f: 40, kcal: 912 },
              { name: 'Martabak Manis Cokelat Keju', p: 24, c: 110, f: 44, kcal: 932 }
            ]
          : [
              { name: 'Telur Rebus, Roti Gandum & Pisang', p: Math.round(pVal * 0.25), c: Math.round(cVal * 0.28), f: Math.round(fVal * 0.26), kcal: Math.round(kcal * 0.26) },
              { name: 'Dada Ayam Bakar, Nasi & Tumis Brokoli', p: Math.round(pVal * 0.42), c: Math.round(cVal * 0.40), f: Math.round(fVal * 0.34), kcal: Math.round(kcal * 0.40) },
              { name: 'Ikan Salmon / Daging Sapi & Kentang', p: Math.round(pVal * 0.33), c: Math.round(cVal * 0.32), f: Math.round(fVal * 0.40), kcal: Math.round(kcal * 0.34) }
            ]
      });
    }
  }
}

const latestProg = progressHistory[progressHistory.length - 1];
state.user = Object.assign({}, state.user, {
  name: 'Athlete 4000D',
  sex: 'male',
  dob: dob,
  heightCm: 175,
  weightKg: latestProg.weightKg,
  targetWeightKg: 75.0,
  personalTargetKg: 75.0,
  goal: validGoalKey,
  equipment: 'gym',
  injuries: [],
  bia: latestProg.bia,
  measurements: latestProg.measurements,
  progressHistory: progressHistory
});

state.schedule = Object.assign({}, state.schedule, {
  activeDays: [1, 2, 4, 5],
  freqPerWeek: 4,
  completedDates: completedDates,
  personalRecords: personalRecords
});

const latestNut = dailyHistory[dailyHistory.length - 1];
state.nutrition = Object.assign({}, state.nutrition, {
  dayType: 'training',
  p: latestNut.p,
  c: latestNut.c,
  f: latestNut.f,
  kcal: latestNut.kcal,
  targetKcal: latestNut.targetKcal,
  targetProtein: latestNut.targetProtein,
  dailyHistory: dailyHistory
});

state.settings = Object.assign({}, state.settings, {
  lang: 'id',
  theme: 'dark',
  unit: 'kg',
  increment: 2.5
});

state.gamification = Object.assign({}, state.gamification, {
  xp: 98500,
  workoutAwards: workoutAwards.slice(-1000),
  dailyCheckins: dailyCheckins,
  streakRepairItems: 12
});

state.activeTab = 'profile';
state.isLoggedIn = true;

// Hitung total node JSON untuk memastikan di bawah limit 250.000 node normalizeState
function countNodes(v) {
  if (!v || typeof v !== 'object') return 1;
  let total = 1;
  const vals = Array.isArray(v) ? v : Object.values(v);
  for (const item of vals) total += countNodes(item);
  return total;
}

const nodeCount = countNodes(state);
if (typeof sandbox.normalizeState === 'function') {
  const verified = sandbox.normalizeState(JSON.parse(JSON.stringify(state)), sandbox.createDefaultState(), false);
  console.log('Verifikasi normalizeState: LOLOS! Sesi tersimpan:', Object.keys(verified.schedule.completedDates).length);
}

const outPath = path.join(root, 'kinetix-stress-test-4000d.json');
fs.writeFileSync(outPath, JSON.stringify(state), 'utf8');
const sizeMB = (fs.statSync(outPath).size / (1024 * 1024)).toFixed(2);

console.log('\n=== SUKSES GENERATE FILE IMPOR KINETIX 4000 HARI ===');
console.log('File output   :', outPath, `(${sizeMB} MB — maks 15 MB)`);
console.log('Total Node    :', nodeCount, '(batas maks normalizeState: 250.000)');
console.log('Total Sesi    :', totalWorkouts, 'sesi latihan (dengan jadwal & skip realistis)');
console.log('Log Nutrisi   :', totalNutritionDays, 'hari (730 hari terakhir di dailyHistory)');
console.log('Evaluasi BIA  :', progressHistory.length, 'titik bulanan (113.0 kg -> ' + latestProg.weightKg + ' kg, BF ' + latestProg.bia.bodyFatPct + '%)');

