const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../KinetiX.html'),'utf8');
function fixture() {
  const start=source.indexOf('const DataPortability = {');
  const end=source.indexOf('/* =========================================================================',start);
  const WorkoutEngine={activeSession:null,stopwatchRunning:false};
  const TimerEngine={isRunning:false};
  const State={settings:{lang:'en'}};
  const dialogs=[];
  let reads=0;
  class Reader {
    readAsText(){reads++;this.onload({target:{result:'{}'}});}
  }
  const D=new Function('WorkoutEngine','TimerEngine','State','DecisionModal','FileReader','setTimeout','decodeKinetixBackup','normalizeState',source.slice(start,end)+';return DataPortability;')(WorkoutEngine,TimerEngine,State,{open(...args){dialogs.push(args);}},Reader,fn=>fn(),x=>x,x=>x);
  return {D,WorkoutEngine,TimerEngine,State,dialogs,reads:()=>reads};
}
test('active session blocks file picker and import before reading',()=>{
  const f=fixture();f.WorkoutEngine.activeSession={readOnly:false};
  let clicks=0;f.D.beginImport({click(){clicks++;}});
  f.D.importJson({target:{files:[{name:'backup.json',size:20}],value:'file'}});
  assert.equal(clicks,0);assert.equal(f.reads(),0);
  assert.equal(f.dialogs.at(-1)[0],'Workout in progress');
});
test('active timer blocks import, completed history does not',()=>{
  const f=fixture();f.WorkoutEngine.activeSession={readOnly:true};
  assert.equal(f.D.hasActiveWorkout(),false);
  f.TimerEngine.isRunning=true;assert.equal(f.D.hasActiveWorkout(),true);
  f.TimerEngine.isRunning=false;f.WorkoutEngine.stopwatchRunning=true;
  assert.equal(f.D.hasActiveWorkout(),true);
});
test('workout starting after file read blocks restore confirmation',()=>{
  const f=fixture();f.D.importJson({target:{files:[{name:'backup.json',size:20}],value:'file'}});
  const confirm=f.dialogs.at(-1)[2].find(b=>b.label==='Pulihkan');
  assert.ok(confirm);f.WorkoutEngine.activeSession={readOnly:false};confirm.onClick();
  assert.equal(f.dialogs.at(-1)[0],'Workout in progress');
});
test('no literal newline escape text after script closing tags',()=>{
  assert.doesNotMatch(source,/<\/script>\\n/);
});

test('persisted unfinished draft blocks picker when live session is missing',()=>{
  const f=fixture();
  f.State.workoutDraft={session:{dateStr:'2026-12-07',started:true,readOnly:false}};
  assert.equal(f.D.hasActiveWorkout(),true);
  f.State.schedule={completedDates:{'2026-12-07':{readOnly:true}}};
  assert.equal(f.D.hasActiveWorkout(),false);
});
test('direct file input activation is canceled during workout',()=>{
  const f=fixture();f.WorkoutEngine.activeSession={readOnly:false};
  let prevented=false;
  assert.equal(f.D.allowPicker({preventDefault(){prevented=true;}}),false);
  assert.equal(prevented,true);
});
test('file input is enabled for idle workout and disabled when active',()=>{
  const f=fixture();const input={disabled:true,click(){assert.equal(this.disabled,false);}};
  f.D.beginImport(input);assert.equal(input.disabled,false);
  f.WorkoutEngine.activeSession={readOnly:false};f.D.beginImport(input);assert.equal(input.disabled,true);
});

test('export is blocked before creating a backup during an active workout',()=>{
  const f=fixture();f.WorkoutEngine.activeSession={readOnly:false};
  f.D.exportJson();assert.equal(f.dialogs.at(-1)[0],'Workout in progress');
});
