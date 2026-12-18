const fs=require('node:fs');
const assert=require('node:assert/strict');
const test=require('node:test');
const {createHash}=require('node:crypto');
const html=fs.readFileSync('www/index.html','utf8').replace(/\r/g,'');
function section(a,b){
  const start=html.indexOf(a), end=html.indexOf(b,start+a.length);
  assert.ok(start>=0&&end>start,a);
  return html.slice(start,end);
}
function method(name){return section('      '+name,'\n      }')+'\n      },';}
function app(){
  const state={user:{sex:'male',dob:'1996-01-01',weightKg:70,heightCm:170,goal:'hypertrophy',injuries:[],equipment:'gym',progressHistory:[]},
    schedule:{activeDays:[0,1,2,3],freqPerWeek:4,manualDates:{},completedDates:{},personalRecords:{}},
    settings:{unit:'kg',increment:2.5,lang:'en'},nutrition:{dayType:'rest'},aiHistory:[],isPro:true};
  const w={};
  new Function('window',fs.readFileSync('www/data/exercises.data.js','utf8'))(w);
  return new Function('State','window',[
    section('const GOAL_PROFILES =','const EXERCISE_ALIASES ='),
    section('function canProgressSet(', 'const UnitHelper ='),
    section('const UnitHelper =','\n    };')+'\n    };',
    'const TimeEngine={now:new Date(2026,11,18,12),getTodayStr:()=>"2026-12-18"};',
    'const LocalizationEngine={translate:x=>x},NutritionEngine={getTotals:()=>({kcal:0,protein:0})};',
    section('const ScheduleEngine =','const ManualScheduleController ='),
    'const ManualScheduleController={',...['ensureStore()', 'getWeekDateStrings(', 'getWeekScheduledCount('].map(method),'};',
    'const BiometricEngine={',...['referenceTargetKg()', 'getAgeFromDob(', 'getGoalProfile()', 'getBmiAnalysis()', 'getTargets(include'].map(method),'};',
    'const ProAnalyticsEngine={',method('computeInsights()'),'};',
    section('const LoadIntelligence =','const WorkoutEngine ='),
    section('const WorkoutEngine =','handleStartButton() {'),method('evaluateSetScience(exMeta'),'};',
    'const coach={',method('_generateContextualResponse(query)'),'};',
    'return {state:State,goals:GOAL_PROFILES,meta:EXERCISE_MAP,work:WorkoutEngine,bio:BiometricEngine,analytics:ProAnalyticsEngine,loads:LoadIntelligence,coach};'
  ].join('\n'))(state,w);
}
test('WO10 paired golden outputs, 1050 set recommendations and 98 daily targets',()=>{
  const {state,goals,meta,work,bio}=app(), cases=[];
  for(const goal of Object.keys(goals)){
    state.user.goal=goal;
    for(const freq of [0,2,3,4,5,6,7])for(const day of ['training','rest']){
      state.schedule.freqPerWeek=freq;state.nutrition.dayType=day;
      const {kcal,protein,fat,carbs}=bio.getTargets();
      assert.ok(Math.abs(kcal-protein*4-fat*9-carbs*4)<=2);
      cases.push([goal,freq,day,kcal,protein,fat,carbs]);
    }
    for(const id of ['db_hammer_curl','assisted_pull_up_machine','lat_pulldown'])for(const w of [7.5,20])for(const r of [6,8,10,12,15])for(const rir of [0,1,2,4,5]){
      const next=work.evaluateSetScience(meta.get(id),{w,r,rir,done:true}).suggestedSet;
      assert.ok(next && Number.isFinite(next.w));
      if(!meta.get(id).assisted) assert.ok(next.w<=w*1.10);
      cases.push([goal,id,w,r,rir,next]);
    }
  }
  assert.equal(cases.length,1148);
  assert.equal(createHash('sha256').update(JSON.stringify(cases)).digest('hex'),'67c58298a88d49ca5461cb11536a4fd01f7658859a3c36edd25d58456aaed768');
});
test('WO10 real manual week, no duplicate date, profile and history safeguards',()=>{
  const {state,bio,analytics,coach,work,meta}=app();
  state.schedule.isManualMode=true;
  const day='2026-12-18';
  state.schedule.manualDates[day]={title:'Pull',exerciseIds:['db_hammer_curl']};
  state.schedule.completedDates[day]={dateStr:day,exercises:[{exId:'db_hammer_curl',sets:[{done:true},{done:false}]}]};
  state.nutrition.dayType='training';
  assert.equal(bio.getTargets().kcal,2596);
  assert.match(coach._generateContextualResponse('workout today').reply,/Hammer Curl/);
  assert.match(coach._generateContextualResponse('last workout').reply,/Hammer Curl × 1 set/);
  assert.match(coach._generateContextualResponse('shoulder pain').reply,/Stop painful/);
  assert.match(coach._generateContextualResponse('PR').reply,/No matching/);
  state.schedule.personalRecords.db_hammer_curl=10;
  assert.match(coach._generateContextualResponse('PR').reply,/Hammer Curl 10 kg/);
  assert.equal(bio.referenceTargetKg(),62.7);
  state.user.dob='2010-01-01';
  assert.equal(bio.referenceTargetKg(),null);
  assert.equal(bio.getTargets().validProfile,false);
  assert.equal(bio.getTargets().kcal,0);
  state.user.dob='1996-01-01';state.user.sex='';
  assert.equal(bio.getTargets().validProfile,false);
  assert.equal(bio.getTargets().protein,0);
  assert.match(coach._generateContextualResponse('protein today').reply,/outside/);
  assert.equal(analytics.computeInsights().recommendedTdeeShift,0);
  assert.equal(work.evaluateSetScience(meta.get('bodyweight_squat'),{w:0,r:12,rir:5}).suggestedSet.w,0);
});
test('WO10 no fabricated trend, no transfer between machines, no automatic deload',()=>{
  const {analytics,loads,state}=app();
  for(const [i,id] of ['lat_pulldown','db_hammer_curl','barbell_back_squat'].entries()){
    const dateStr='2026-12-0'+(i+1);
    state.schedule.completedDates[dateStr]={dateStr,exercises:[{exId:id,sets:[{w:30,r:10,rir:2,done:true}]}]};
  }
  assert.equal(loads.getRecommendedNextLoadKg('cable_hammer_rope_curl'),null);
  assert.equal(analytics.computeInsights().trendCount,0);
  assert.equal(analytics.computeInsights().weeklyWeightDeltaKg,null);
  state.user.progressHistory=['01','01','02','03'].map(d=>({date:'2026-12-'+d,weightKg:70}));
  assert.equal(analytics.computeInsights().recommendedTdeeShift,0);
  state.user.progressHistory.push({date:'2026-12-18',weightKg:70});
  assert.equal(analytics.computeInsights().weeklyWeightDeltaKg,0);
});
test('WO10 shipped assets and demo paths',()=>{
  assert.equal(html,fs.readFileSync('KinetiX.html','utf8').replace(/\r/g,''));
  assert.doesNotMatch(html,/App\.togglePro\(\)|this\.DEMO_CODE|BiometricEngine\.simulateInBody\(\)|92% Optimal|\+2\.4%<\/div>/);
  const bundle=['strength','biometric','nutrition'].map(n=>fs.readFileSync('src/core/'+n+'-engine.js','utf8')).join('\n');
  assert.equal(fs.readFileSync('www/core/kinetix-core.js','utf8').replace(/\r/g,''),('/* Auto-generated by siapkan-apk.js */\n'+bundle+'\n').replace(/\r/g,''));
});
