'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {compile, render, main} = require('../scripts/shared-build.cjs');
const android = compile('android');
const ios = compile('ios');

test('both app builds come from a single source with checked snapshots', () => {
  main(['--check']);
  for (const key of Object.keys(android)) {
    if (!key.endsWith('.html') && !key.endsWith('i18n.data.js')) assert.equal(android[key]===ios[key],true,key);
  }
  assert.match(android['www/index.html'],/KinetixNativeClockBridge/);
  assert.match(ios['www/index.html'],/live-activity-note/);
  assert.doesNotMatch(android['www/index.html'],/live-activity-note/);
  assert.throws(()=>render('@@kx ios\nmissing end','ios','test'));
  assert.throws(()=>render('@@kx unknown','ios','test'));
});

function domain(files) {
  const html = files['www/index.html'];
  const cut = (start,end) => {
    const a=html.indexOf(start), b=html.indexOf(end,a+start.length);
    assert.ok(a>=0 && b>a,start);
    return html.slice(a,b);
  };
  const data = new Function('window',files['www/data/exercises.data.js']+';return window;')({});
  return new Function('window',[
    "const TimeEngine={getTodayStr:()=> '2026-12-21'};",
    cut('const GOAL_PROFILES =','const MEAL_CATALOG ='),
    cut('const MEAL_CATALOG =','const DAY_NAMES ='),
    cut('function createFreshUserState','let State = createDefaultState();'),
    cut('const KX_BACKUP_VERSION =','const DataPortability ='),
    'return {createFreshUserState,normalizeState,encodeKinetixBackup,decodeKinetixBackup,MEAL_CATALOG};'
  ].join('\n'))(data);
}
const a=domain(android), b=domain(ios);
test('identical meal IDs, including both snacks formerly assigned s3',()=>{
  assert.deepEqual(a.MEAL_CATALOG,b.MEAL_CATALOG);
  const meals=Object.values(a.MEAL_CATALOG).flat();
  assert.equal(new Set(meals.map(m=>m.id)).size,meals.length);
  assert.match(meals.find(m=>m.id==='s3').name,/Roti/);
  assert.match(meals.find(m=>m.id==='s4').name,/Apel/);
});

test('same initial experience and preference schema on both targets',()=>{
  for (const experience of ['beginner','intermediate','advanced','',undefined]) {
    const x=a.createFreshUserState({experience}), y=b.createFreshUserState({experience});
    assert.deepEqual(x.user,y.user);
    assert.deepEqual(x.gamification.preferences,y.gamification.preferences);
    assert.deepEqual(x.schedule,y.schedule);
    assert.deepEqual(x.nutrition,y.nutrition);
  }
});

test('cross-platform backups preserve historical values in both directions',()=>{
  for(const [from,to] of [[a,b],[b,a]]) {
    const state=from.createFreshUserState({name:'QA',weightKg:73,experience:'advanced',completed:true});
    state.nutrition.dailyHistory=[{date:'2026-12-18',meals:[{mealId:'s3',kcal:333,name:'Legacy'}]}];
    state.schedule.personalRecords={db_hammer_curl:7.5};
    state.schedule.completedDates={'2026-12-17':{exercises:[]}};
    const original=JSON.stringify(state);
    const raw=from.encodeKinetixBackup(state,'2026-12-21T00:00:00Z');
    for(const input of [to.decodeKinetixBackup(JSON.parse(raw)),JSON.parse(original)]) {
      const restored=to.normalizeState(input);
      assert.deepEqual(restored.nutrition.dailyHistory,state.nutrition.dailyHistory);
      assert.deepEqual(restored.schedule.personalRecords,state.schedule.personalRecords);
      assert.deepEqual(restored.schedule.completedDates,state.schedule.completedDates);
      assert.equal(restored.user.weightKg,73);
      assert.equal(restored.gamification.preferences.experience,'experienced');
    }
    assert.equal(JSON.stringify(state),original);
  }
});
