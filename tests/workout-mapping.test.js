const assert = require('node:assert/strict');
const test = require('node:test');
const fs = require('node:fs');
const html = fs.readFileSync('www/index.html', 'utf8');
function section(start, end) {
  const a = html.indexOf(start);
  const b = html.indexOf(end, a + start.length);
  assert.ok(a >= 0 && b > a, start);
  return html.slice(a,b);
}
const data = new Function('window', fs.readFileSync('www/data/exercises.data.js','utf8')+'\nreturn window;')({});
const State = {user:{injuries:[],equipment:'gym'},schedule:{completedDates:{}},settings:{lang:'en'}};
const {WorkoutEngine: engine, ScheduleEngine: schedule, ShareCardModal: share, EXERCISE_DB: db,
  MUSCLE_MAP: map, GOAL_PROFILES: goals, TRAINING_SLOTS: slots, INJURY_OPTIONS: injuries} = new Function('window','State',[
  section('const GOAL_PROFILES =', 'const EXERCISE_ALIASES ='),
  section('const ScheduleEngine =', 'const ManualScheduleController ='),
  section('const WorkoutEngine =', 'handleStartButton() {'),
  section('      toggleSet(exIdx, setIdx) {', '      applySuggestedLoad(')+'};',
  section('const ShareCardModal =', 'async shareSocial()')+'};',
  'const TimerEngine={isRunning:false,setIdle(){}}, DecisionModal={open(){}}, BiometricEngine={getGoalProfile(){return {}}}, App={switchTab(){}};',
  'return {WorkoutEngine, ScheduleEngine, ShareCardModal, EXERCISE_DB, MUSCLE_MAP, GOAL_PROFILES, TRAINING_SLOTS, INJURY_OPTIONS};'
].join('\n'))(data,State);

test('All exercise IDs have renderable primary and supporting muscles',()=>{
  assert.deepEqual(Object.keys(map).sort(),db.map(e=>e.id).sort());
  for(const e of db){
    assert.ok(map[e.id].primary.length,e.id);
    const keys=share.detectExerciseMuscles(e.id);
    assert.equal(new Set(keys).size,keys.length);
    for(const key of keys) assert.ok(share.ANATOMY_MUSCLES[key]?.length,key);
  }
  for(const id of ['db_hammer_curl','cable_hammer_rope_curl']){
    assert.deepEqual(share.detectExerciseMuscles(id),['biceps','forearms']);
  }
  const primary=new Set();
  const session={exercises:[{exId:'lat_pulldown',sets:[{done:true}]},{exId:'barbell_back_squat',sets:[{done:false}]}]};
  const active=share.getSessionMuscleGroups(session,primary);
  assert.deepEqual(primary,new Set(['back']));
  assert.ok(active.has('forearms') && !active.has('quads'));
  assert.ok(!share.detectExerciseMuscles('cable_glute_kickback').includes('triceps'));
});

test('Schedules, previews and actual sessions respect equipment, injuries and unique IDs',()=>{
  engine.render=engine.resetStopwatchManual=()=>{};
  const ids=new Map(db.map(ex=>[ex.id,ex]));
  const seen=new Set();
  let sessions=0, blocked=0, partial=0;
  for(const equipment of Object.keys(slots)){
    for(const group of Object.values(slots[equipment])) for(const slot of group) {
      for(const id of slot) assert.ok(ids.get(id)?.equipment.includes(equipment),id);
    }
    for(let mask=0;mask<2**injuries.length;mask++){
      State.user.equipment=equipment;
      State.user.injuries=injuries.filter((_,i)=>mask & (1<<i)).map(item=>item.id);
      const eligible=ex=>ex.equipment.includes(equipment)&&!ex.contraindications.some(i=>State.user.injuries.includes(i));
      assert.ok(engine.getExerciseCatalogSorted().every(eligible));
      for(const goal of Object.keys(goals)){
        State.user.goal=goal;
        for(const part of Object.keys(slots[equipment])){
          const selection=engine.resolvePlan(engine.getExercisesForBodyPart(part),part);
          assert.ok(selection.every(item=>eligible(item.meta)));
          assert.equal(selection.length,new Set(selection.map(item=>item.meta.id)).size);
        }
        for(let freq=2;freq<=7;freq++){
          State.schedule.freqPerWeek=freq;
          State.schedule.activeDays=Array.from({length:freq},(_,i)=>i);
          const variants=new Set();
          for(const day of State.schedule.activeDays){
            sessions++;
            const {code,bodyPart}=schedule.getSplitPlanForSlot(day);
            const raw=engine.getExercisesForBodyPart(bodyPart,code);
            const result=engine.resolvePlan(raw,bodyPart);
            const selected=result.map(r=>r.meta.id);
            assert.equal(selected.length,new Set(selected).size);
            assert.ok(result.every(r=>eligible(r.meta)));
            if(!mask){
              assert.ok(selected.length>0);
              const key=selected.slice().sort().join();
              assert.ok(!variants.has(key),[equipment,goal,freq,code,key].join(' '));
              variants.add(key);
              selected.forEach(id=>seen.add(id));
              if(code==='LWR-B') assert.ok(result.some(r=>r.meta.bodyPart==='core'));
            }
            if(!selected.length){
              blocked++;
              const before=engine.activeSession={exercises:[]};
              engine.openScheduledDay(day,'2026-12-18');
              assert.equal(engine.activeSession,before);
              continue;
            }
            if(selected.length<raw.length) partial++;
            engine.openScheduledDay(day,'2026-12-18');
            assert.deepEqual(engine.activeSession.exercises.map(e=>e.exId),selected);
          }
        }
      }
    }
  }
  assert.equal(sessions,72576);
  console.log({sessions,blocked,partial,uniqueBaseline:seen.size});
});

test('An injury added after starting blocks new sets without deleting completed ones',()=>{
  State.user={equipment:'gym', injuries:['shoulder'],goal:'hypertrophy'};
  const set={w:20,r:10,rir:2,entered:{w:true,r:true,rir:true},done:false};
  engine.activeSession={exercises:[{exId:'barbell_incline_bench_press',sets:[set]}]};
  engine.stopwatchRunning=true;
  assert.equal(engine.toggleSet(0,0),false);
  assert.equal(set.done,false);
  State.user={equipment:'bodyweight', injuries:[],goal:'strength'};
  assert.equal(engine.toggleSet(0,0),false);
  assert.equal(set.done,false);
});

test('Android long press shows the same lower B movements as starting the day',()=>{
  State.user={equipment:'gym',goal:'hypertrophy',injuries:[]};
  Object.assign(State.schedule,{activeDays:[1,2,4,5],freqPerWeek:4});
  let preview;
  const install=new Function('State','WorkoutEngine','DecisionModal','muscleSummary',[
    'const DAY_FULL=[],DAY_NAMES=[],escapeHTMLText=String;',
    section('this.previewDayPlan = (dayIdx) => {','if (!strip._delegated)').trim().replace(/}$/, '')
  ].join('\n'));
  install.call(schedule,State,engine,{open(title,body){preview={title,body};}},id=>map[id].primary.join(', '));
  schedule.previewDayPlan(5);
  assert.match(preview.title,/LWR-B/);
  assert.match(preview.body,/core/);
  engine.openScheduledDay(5,'2026-12-18');
  const names=engine.activeSession.exercises.map(e=>db.find(item=>item.id===e.exId).name);
  assert.deepEqual(Array.from(preview.body.matchAll(/font-weight:700; font-size:12px;">([^<]+)</g),m=>m[1]),names);
});
