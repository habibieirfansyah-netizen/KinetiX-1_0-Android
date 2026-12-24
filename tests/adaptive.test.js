const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const html=fs.readFileSync('www/index.html','utf8');
const data=new Function('window',fs.readFileSync('www/data/exercises.data.js','utf8')+';return window;')({});
function section(a,b){
  const i=html.indexOf(a), j=html.indexOf(b,i+1);
  assert.ok(i>=0 && j>i,a);
  return html.slice(i,j);
}
const today='2026-12-20';
const state={user:{dob:'1990-05-01',equipment:'gym',injuries:[],goal:'hypertrophy'},schedule:{completedDates:{}},
  settings:{lang:'en'},gamification:{preferences:{experience:'regular',sessionMinutes:45}}};
const {R,A,E,S,goals,slots,injuries,db}=new Function('window','State','today',[
  section('const GOAL_PROFILES =','const EXERCISE_ALIASES ='),
  section('const ScheduleEngine =','const ManualScheduleController ='),
  section('const RecoveryEngine =','})();')+'})();',
  section('const AdaptiveTraining =','})();')+'})();',
  section('const WorkoutEngine =','handleStartButton() {')+'};',
  'const TimeEngine={getTodayStr:()=>today},BiometricEngine={getGoalProfile:()=>GOAL_PROFILES[State.user.goal]};',
  'return {R:RecoveryEngine,S:ScheduleEngine,A:AdaptiveTraining,E:WorkoutEngine,goals:GOAL_PROFILES,slots:TRAINING_SLOTS,injuries:INJURY_OPTIONS,db:EXERCISE_DB};'
].join('\n'))(data,state,today);

test('WO11 migration never infers regular from legacy default, preserves logs and gates prescriptions',()=>{
  const log=state.schedule.completedDates;
  assert.equal(A.normalize(state).level,'unknown');
  assert.equal(state.schedule.completedDates,log);
  assert.deepEqual(E.resolvePlan(['db_hammer_curl'],'pull'),[]);
  const p=state.trainingProfile;
  for(const safety of ['limited','stop','unset']) {
    p.safety=safety;
    assert.equal(A.eligible(state,today),false);
  }
  p.safety='ok';
  for(const dob of ['','2008-12-21','1999-02-30','2027-01-01']){
    state.user.dob=dob;
    assert.equal(A.eligible(state,today),false);
  }
  state.user.dob='2008-12-20';
  assert.equal(A.eligible(state,today),true);
  delete state.trainingProfile;
  state.user.experience='intermediate';
  assert.equal(A.normalize(state).level,'intermediate');
  assert.equal(state.gamification.preferences.experience,'regular');
});

test('WO11 86,016 real planner combinations across 128 injury masks, 7 goals, 3 equipment profiles, 4 durations, 4 levels and return status',()=>{
  let count=0,active=0;
  for(const equipment of Object.keys(slots)) for(const goal of Object.keys(goals))
  for(let mask=0;mask<128;mask++){
    const avoid=injuries.filter((_,i)=>mask&(1<<i)).map(x=>x.id);
    Object.assign(state.user,{equipment,goal,injuries:avoid});
    for(const level of ['first','beginner','intermediate','advanced']) for(const returning of [false,true])
    for(const minutes of [30,45,60,75]){
      state.trainingProfile={level,returning,safety:'ok'};
      state.gamification.preferences.sessionMinutes=minutes;
      const part='full';
      const rows=E.resolvePlan(E.getExercisesForBodyPart(part),part);
      count++;
      if(rows.length)active++;
      assert.ok(rows.length<=minutes/15+1);
      assert.equal(new Set(rows.map(r=>r.meta.id)).size,rows.length);
      for(const {meta,adaptive:d,estimatedSeconds} of rows){
        assert.ok(meta.equipment.includes(equipment));
        assert.ok(!meta.contraindications.some(id=>avoid.includes(id)));
        assert.ok(estimatedSeconds<=minutes*60);
        assert.ok(d.sets>=1 && d.sets<=(level==='first'?1:returning?2:3));
        assert.equal(d.simple,undefined);
        assert.ok(Number.isInteger(d.target));
      }
    }
  }
  assert.equal(count,86016);assert.ok(active>10000);
});
test('WO11 load decisions need comparable, controlled evidence and never invent effort',()=>{
  const m=db.find(x=>x.id==='db_hammer_curl'),g=goals.hypertrophy;
  Object.assign(state.user,{goal:'hypertrophy',equipment:'gym',injuries:[]});
  state.trainingProfile={level:'intermediate',safety:'ok'};
  const c=()=>A.context(state,today);
  const item=()=>({exId:m.id,technique:true,adaptive:A.dose(c(),m,g),
    sets:[1,2].map(()=>({done:true,w:7.5,r:12,rir:3}))});
  const log=state.schedule.completedDates;
  const add=(dateStr)=>log[dateStr]={dateStr,exercises:[item()]};
  add('2026-12-12');
  assert.equal(A.next(c(),m,g,.5),null);
  const latest=add('2026-12-18').exercises[0];
  assert.equal(A.next(c(),m,g,.5),8);
  assert.equal(A.next(c(),m,g,1.25),null);
  for(const [obj,key,val] of [[latest,'pain',true],[latest,'technique',false],[latest.sets[1],'rir',null],
    [latest.sets[1],'r',11],[latest.sets[0],'w',0],[latest.sets[0],'done',false],[latest.sets[1],'rir',0],
    [state.trainingProfile,'returning',true],[state.trainingProfile,'recovery','low'],[latest.adaptive,'goal','general']]){
    const old=obj[key];obj[key]=val;assert.equal(A.next(c(),m,g,.5),null,key);obj[key]=old;
  }
  assert.equal(A.context(state,'2027-02-12').returning,true);
  assert.equal(A.context(state,'2027-02-12').sessions.length,0);
});

test('WO11 distinct weekly variants and core work in short Lower B plans',()=>{
  state.schedule.completedDates={};
  for(const equipment of Object.keys(slots)) for(const goal of Object.keys(goals))
  for(const level of ['first','beginner','intermediate','advanced']) for(const returning of [false,true])
  for(const minutes of [30,45,60,75]) for(let freq=1;freq<=7;freq++){
    Object.assign(state.user,{equipment,goal,injuries:[]});
    state.trainingProfile={level,returning,safety:'ok'};
    state.gamification.preferences.sessionMinutes=minutes;
    state.schedule.freqPerWeek=freq;
    const seen=new Set();
    for(let slot=0;slot<freq;slot++){
      const {bodyPart,code}=S.getSplitPlanForSlot(slot);
      const plan=E.resolvePlan(E.getExercisesForBodyPart(bodyPart,code),bodyPart);
      assert.ok(plan.length);
      if(code==='LWR-B') assert.ok(plan.some(row=>row.meta.bodyPart==='core'));
      const key=plan.map(row=>row.meta.id).sort().join();
      assert.ok(!seen.has(key),[equipment,goal,level,minutes,freq,code,key].join(' '));
      seen.add(key);
    }
  }
});

test('WO11 manual order survives editing, duration cap and tracking-only mode',()=>{
  const part=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)+a.length));
  const State={user:{injuries:[],equipment:'gym',goal:'hypertrophy',dob:'1990-05-01'},settings:{lang:'id'},schedule:{manualDates:{},completedDates:{},isManualMode:true},trainingProfile:{level:'first',safety:'ok'},gamification:{preferences:{sessionMinutes:30}}};
  const {W,M}=new Function('window','State',[
   part('const GOAL_PROFILES =','const EXERCISE_ALIASES ='),
   part('const AdaptiveTraining =','})();')+'})();',
   part('const WorkoutEngine =','handleStartButton() {')+'};',
   part('const ManualScheduleController =','openPastDateMenu(')+'};',
   'const TimeEngine={getTodayStr:()=>"2026-12-22"}, SyncEngine={markDirty(){}}, ScheduleEngine={}, TimerEngine={setIdle(){}},App={switchTab(){},_refreshScheduleFast(){}},BiometricEngine={getGoalProfile:()=>GOAL_PROFILES.hypertrophy};return {W:WorkoutEngine,M:ManualScheduleController}'
  ].join('\n'))(data,State);
  M.renderDraft=W.render=W.resetStopwatchManual=()=>{};
  M.openDayPicker('2026-12-22');
  assert.equal(M.draft.rows.length,3);
  const pull=W.getExerciseCatalogSorted().filter(ex=>ex.bodyPart==='pull').slice(0,3);
  for(const {id} of pull) M.draft.rows.push({id,checked:true});
  M.move(5,0);
  M.draft.rows[1].checked=false;
  const expected=M.draft.rows.filter(x=>x.checked).map(x=>x.id);
  M.saveSelection('2026-12-22','push');
  M.openDayPicker('2026-12-22');
  assert.deepEqual(M.draft.rows.map(r=>r.id),expected);
  M.launch('2026-12-22',M.getEntry('2026-12-22'));
  assert.deepEqual(W.activeSession.exercises.map(x=>x.exId),expected);
  assert.equal(W.activeSession.exercises.length,5);
  State.trainingProfile.safety='unset';
  W.activeSession=null;
  M.launch('2026-12-22',M.getEntry('2026-12-22'));
  assert.ok(!W.activeSession.manualSession && W.activeSession.logOnly);
  const dob=State.user.dob;
  for(const [safety,birth,expected] of [['unset','',true],['ok',null,true],['limited',null,false],['stop',dob,false],['ok','2018-02-02',false]]){
    State.trainingProfile.safety=safety;
    State.user.dob=birth;
    W.activeSession=null;
    M.launch('2026-12-22',M.getEntry('2026-12-22'));
    const active=W.activeSession;
    assert.equal(active.manualSession,!expected);
    assert.equal(W.canTimeSession(active),expected);
    assert.ok(active.exercises.every(item=>item.adaptive.logOnly));
    active.manualSession=true;
    active.exercises[0].sets[0].w=17;
    W.restoreLogRows(active);
    assert.equal(active.manualSession,!expected);
    assert.equal(active.exercises[0].sets[0].w,17);
    active.manualSession=true;
    active.dateStr='2026-12-21';
    W.restoreLogRows(active);
    assert.equal(active.manualSession,true);
  }
  State.user.dob=dob;
  State.trainingProfile.safety='unset';
  for(const [level,count] of [['beginner',1],['intermediate',2],['advanced',3]]){
    State.trainingProfile.level=level;
    W.activeSession=null;
    M.launch('2026-12-22',M.getEntry('2026-12-22'));
    assert.ok(W.activeSession.exercises.every(x=>x.sets.length===count));
  }
  const draft=W.activeSession;
  draft.manualSession=true;
  for(const x of draft.exercises)x.sets.length=1;
  W.restoreLogRows(draft);
  assert.equal(draft.manualSession,false);
  assert.ok(draft.exercises.every(x=>x.sets.length===3));
  draft.exercises[0].sets=[{w:25,r:8,done:true}];
  W.restoreLogRows(draft);
  assert.equal(draft.exercises[0].sets[0].w,25);
  for(const safety of ['limited','stop']){
    State.trainingProfile.safety=safety;
    assert.equal(W.canTimeSession(draft),false);
  }
  assert.ok(W.activeSession.exercises.every(x=>x.adaptive.logOnly));
  for(const safety of ['ok','unset','limited','stop'])for(const equipment of ['gym','home','bodyweight']){
    State.trainingProfile.safety=safety;
    State.user.equipment=equipment;
    State.user.injuries=[];
    M.openDayPicker('2026-12-23');
    for(const [i,pkg] of M.PACKAGES.entries()){
      M.switchPackage(i);
      const ids=M.draft.rows.map(r=>r.id);
      assert.ok(ids.length>0,[safety,equipment,pkg.key].join(' '));
      assert.equal(new Set(ids).size,ids.length);
      assert.ok(ids.every(id=>W.available(db.find(m=>m.id===id))));
      if(safety!=='ok') assert.deepEqual(W.resolvePlan(ids,pkg.key),[]);
    }
  }
  State.user.equipment='gym';
  State.user.dob='';
  State.trainingProfile.safety='ok';
  State.schedule.manualDates[today]={pkgKey:'upper',exerciseIds:[]};
  M.openDayPicker(today);
  assert.ok(M.draft.rows.length);
  for(let mask=1;mask<128;mask++){
    State.user.injuries=injuries.filter((_,i)=>mask&(1<<i)).map(x=>x.id);
    for(const pkg of M.PACKAGES) for(const id of M.getExercisesForPackage(pkg.key)){
      assert.ok(W.available(db.find(m=>m.id===id)));
    }
  }
});

const hour=3600000, noon=new Date(today+'T12:00:00').getTime();
function recoveryLog(exId='lat_pulldown',rir=2,at=noon){
  return {finishedAt:new Date(at).toISOString(),exercises:[{exId,sets:[{done:true,rir},{done:false,rir:0}]}]};
}
test('WO12 continuous time to hue, different muscle doses and overlap',()=>{
  const schedule={completedDates:{[today]:recoveryLog()}};
  const get=t=>R.estimate(schedule,null,noon+t);
  const rows=get(0), lat=rows.get('lats');
  assert.equal(lat.direct,1);
  assert.equal(lat.color,'hsl(0.000000, 88%, 59.00000%)');
  assert.equal(rows.get('forearms').indirect,1);
  assert.deepEqual(R.overlap(rows,['barbell_rdl']),['forearms']);
  assert.equal(get(27*hour).get('forearms').progress,1);
  assert.ok(get(27*hour).get('lats').progress<1);
  const duration=lat.until-noon;
  for(let i=0;i<=1024;i++){
    const row=get(duration*i/1024).get('lats');
    const hue=parseFloat(row.color.slice(4));
    assert.ok(Math.abs(hue-136*i/1024)<0.000001);
  }
  assert.equal(get(duration).get('lats').color,'hsl(136.000000, 88%, 47.00000%)');
  assert.deepEqual(R.overlap(get(duration),['lat_pulldown']),[]);
  assert.equal(get(8*24*hour).size,0);
  for(const ex of db)assert.ok(R.involved(ex.id).size,ex.id);
  assert.ok(R.involved('bench_press').has('frontShoulder'));
  assert.ok(R.involved('barbell_rdl').has('lowerBack'));
});
test('WO12 completed sets only, carry over, RIR, pain, live and approximate times',()=>{
  const log=recoveryLog('db_hammer_curl');
  const schedule={completedDates:{[today]:log}};
  const row=()=>R.estimate(schedule,null,noon).get('biceps');
  const base=row().remaining;
  log.exercises[0].sets[0].rir=0;
  assert.ok(row().remaining>base);
  schedule.completedDates['2026-12-19']=recoveryLog('db_hammer_curl',0,noon-24*hour);
  assert.equal(row().carry,true);
  log.exercises[0].pain=true;
  assert.equal(R.estimate(schedule,null,noon+50*hour).get('biceps').progress,0);
  delete log.finishedAt;
  assert.ok(row().approx);
  assert.equal(R.estimate({},log,noon).get('forearms').live,true);
  assert.equal(R.estimate({},{...log,readOnly:true},noon).size,0);
  assert.equal(R.estimate({completedDates:{'2026-12-21':log}},null,noon).size,0);
  assert.equal(R.estimate({},recoveryLog('missing'),noon).size,0);
});
test('WO12 revised five and seven day slots are opt in',()=>{
  const original=state.schedule;
  try{
    state.schedule={freqPerWeek:5};
    const codes=()=>Array.from({length:state.schedule.freqPerWeek},(_,i)=>S.getSplitPlanForSlot(i).code);
    assert.equal(codes()[0],'PSH-A');
    state.schedule.splitVersion=12;
    assert.deepEqual(codes(),['UPR-A','LWR-B','PSH-A','PLL-A','LEG-A']);
    state.schedule.freqPerWeek=7;
    assert.deepEqual(codes(),['REC','PSH-A','PLL-A','LEG-A','PSH-B','PLL-B','LEG-B']);
    assert.ok(S.isRecoveryDay(0));
    state.schedule.isManualMode=true;
    assert.ok(!S.isRecoveryDay(0));
  }finally{state.schedule=original;}
});

test('WO12 last session uses calendar days per muscle even without a logged time',()=>{
  const old=recoveryLog('bench_press');
  delete old.finishedAt;
  const schedule={completedDates:{'2026-12-17':old,'2026-12-19':recoveryLog('db_hammer_curl',2,noon-24*hour)}};
  const rows=R.estimate(schedule,null,noon);
  assert.match(R.sessionLabel(rows.get('chest').lastDate,today,false),/17 Des 2026 .*3 hari lalu/);
  assert.match(R.sessionLabel(rows.get('biceps').lastDate,today,true),/Dec 19, 2026 .*1 day ago/);
  assert.match(R.sessionLabel(today,today,false),/Hari ini/);
  assert.match(R.sessionLabel('2026-12-31','2027-01-02',true),/2 days ago/);
  assert.equal(R.estimate(schedule,recoveryLog('bench_press'),noon).get('chest').lastDate,'2026-12-17');
  assert.equal(R.sessionLabel(undefined,today,true),'');
});

test('WO11 all experience profiles share the movement list and numeric RIR',()=>{
  assert.doesNotMatch(html,/kx-light|WorkoutEngine[.]setEffort|value="first" data-ob-id/);
  const saved=structuredClone(state);
  try{
    state.schedule.completedDates={};
    Object.assign(state.user,{equipment:'gym',injuries:[],goal:'hypertrophy',dob:'1990-05-01'});
    for(const minutes of [30,45,60,75])for(const part of ['full','push','pull','legs','upper','lower']){
      state.gamification.preferences.sessionMinutes=minutes;
      const plans=['first','beginner','intermediate','advanced'].map(level=>{
        state.trainingProfile={level,safety:'ok'};
        A.normalize(state);
        return E.resolvePlan(E.getExercisesForBodyPart(part),part);
      });
      for(const rows of plans)assert.deepEqual(rows.map(r=>r.meta.id),plans[0].map(r=>r.meta.id));
      assert.deepEqual(plans.map(rows=>rows[0].adaptive.sets),[1,1,2,3]);
    }
  }finally{Object.assign(state,saved);}
});

test('WO11 profile updates untouched previews, preserves existing workout input',()=>{
  const saved=structuredClone(state);
  const engine={...E,isSessionStarted(){return !!this.activeSession.started;}};
  try{
    state.trainingProfile={level:'advanced',safety:'ok'};
    Object.assign(state.user,{equipment:'gym',injuries:[],goal:'hypertrophy',dob:'1990-05-01'});
    state.schedule.completedDates={};
    const item={exId:'db_hammer_curl',adaptive:{simple:true},sets:[{w:0,r:0,rir:null}]};
    engine.activeSession={exercises:[item]};
    engine.refreshExperiencePreview();
    assert.equal(item.sets.length,3);
    item.sets[0].entered.rir=true;
    item.sets[0].rir=0;
    state.trainingProfile.level='beginner';
    engine.refreshExperiencePreview();
    assert.equal(item.sets.length,3);
    assert.equal(item.sets[0].rir,0);
    item.sets[0].entered.rir=false;
    engine.activeSession.started=true;
    engine.refreshExperiencePreview();
    assert.equal(item.sets.length,3);
  }finally{Object.assign(state,saved);}
});

test('WO12 manual previews, elapsed days and active draft safeguards',()=>{
  const saved=structuredClone(state);
  try{
    state.user={...state.user,dob:'1990-01-01',injuries:[],equipment:'gym',goal:'hypertrophy'};
    state.trainingProfile={level:'advanced',safety:'unset'};
    state.schedule={isManualMode:true,manualDates:{},activeDays:[],completedDates:{}};
    const ids=E.getExercisesForBodyPart('upper');
    const moves=E.previewMovements(ids,'upper');
    assert.ok(moves.length && moves.every(r=>!r.adaptive));
    assert.equal(E.resolvePlan(ids,'upper').length,0);
    const G=new Function('State','ScheduleEngine','return {'+section('      isRestDay(dateStr) {','      _bestStreakCacheKey:')+'};')(state,S);
    state.gamification.dailyPresence={[today]:true};
    assert.equal(G.getCurrentStreak(today),1);
    state.schedule.manualDates[today]={exerciseIds:ids};
    assert.equal(G.isRestDay(today),false);
    Object.assign(state.schedule,{isManualMode:false,splitVersion:12,freqPerWeek:7,activeDays:[0,1,2,3,4,5,6]});
    assert.equal(G.isRestDay(today),true);
    assert.equal(G.isRestDay('2026-12-21'),false);
    state.trainingProfile.safety='ok';
    assert.deepEqual(E.previewMovements(ids,'upper'),E.resolvePlan(ids,'upper'));
  }finally{Object.assign(state,saved);}
});
test('WO12 record correction drops unsaved weights and ignores assisted sets',()=>{
  const saved=state.schedule;
  const make=w=>({exercises:[{exId:'db_hammer_curl',sets:[{done:true,w}]}]});
  const engine=new Function('State','EXERCISE_MAP','return {'+section('      refreshRecord(exId,','      persistEditedHistory() {')+'};')(state,new Map(db.map(m=>[m.id,m])));
  try{
    state.schedule={completedDates:{[today]:make(7)},personalRecords:{}};
    engine.activeSession=make(9);
    engine.refreshRecord('db_hammer_curl');
    assert.equal(state.schedule.personalRecords.db_hammer_curl,9);
    engine.activeSession=null;
    engine.refreshRecord('db_hammer_curl');
    assert.equal(state.schedule.personalRecords.db_hammer_curl,7);
    const assisted=db.find(m=>m.assisted);
    engine.activeSession=make(40);
    engine.activeSession.exercises[0].exId=assisted.id;
    engine.refreshRecord(assisted.id);
    assert.equal(state.schedule.personalRecords[assisted.id],undefined);
  }finally{state.schedule=saved;}
});

test('Recover missing PRs only from completed weighted sets and preserve stored records',()=>{
  const start=html.indexOf('const PRCelebration =');
  const pr=new Function('EXERCISE_MAP',html.slice(start,html.indexOf('      getEntries() {',start))+'};return PRCelebration;')(new Map([['press',{}],['pull',{assisted:true}]]));
  const schedule={personalRecords:{row:45},completedDates:{day:{exercises:[
    {exId:'press',sets:[{w:25,done:true},{w:35,done:true},{w:60,done:false},{w:Infinity,done:true}]},
    {exId:'pull',sets:[{w:40,done:true}]}
  ]}}};
  pr.recoverRecords(schedule);
  assert.deepEqual(schedule.personalRecords,{row:45,press:35});
  schedule.personalRecords.press=50;
  pr.recoverRecords(schedule);
  assert.equal(schedule.personalRecords.press,50);
});

test('WO13 all 1680 interleavings preserve set order, volume, RIR, PR and final timer',()=>{
  const state={settings:{lang:'id'},schedule:{}};
  const meta=new Map(['A','B','C'].map(id=>[id,{name:id}]));
  const timer={isRunning:false,start(seconds){this.isRunning=true;this.seconds=seconds;}};
  const methods=new Function('State','TimerEngine','EXERCISE_MAP','PRCelebration','BiometricEngine','SyncEngine',
    'return {'+section('      toggleSet(exIdx, setIdx) {','      applySuggestedLoad(')+
    section('      calculateSessionSummary(session) {','      getSessionEvaluation(')+'};')(
      state,timer,meta,{open(){}},{getGoalProfile:()=>({compoundRest:90})},{markDirty(){}});
  const W={...methods,available:()=>true,stopwatchRunning:true,render(){}};
  let total=0;
  function visit(order,counts){
    if(order.length<9){
      for(let i=0;i<3;i++)if(counts[i]<3){
        counts[i]++;visit([...order,i],counts);counts[i]--;
      }
      return;
    }
    total++;
    state.schedule={personalRecords:{},completedDates:{}};
    const exercises=['A','B','C'].map((exId,i)=>({exId,adaptive:{rest:75},sets:[0,1,2].map(j=>({
      w:10*(i+1),r:10-j,rir:i+1,entered:{w:true,r:true,rir:true},done:false
    }))}));
    W.activeSession={exercises};
    const progress=[0,0,0];
    order.forEach((i,n)=>{
      timer.isRunning=false;
      const j=progress[i]++;
      if(j<2){W.toggleSet(i,j+1);assert.equal(exercises[i].sets[j+1].done,false);}
      W.toggleSet(i,j);
      assert.equal(exercises[i].sets[j].sequence,n+1);
      assert.equal(timer.isRunning,n!==8);
      if(n!==8)assert.equal(timer.seconds,j===2?120:75);
    });
    const result=W.calculateSessionSummary(W.activeSession);
    assert.equal(result.totalSetsDone,9);
    assert.equal(result.totalVolumeKg,1620);
    assert.equal(result.avgRir,'2.0');
    assert.deepEqual(state.schedule.personalRecords,{A:10,B:20,C:30});
  }
  visit([],[0,0,0]);assert.equal(total,1680);
});
