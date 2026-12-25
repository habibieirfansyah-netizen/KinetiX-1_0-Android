// Isolated Chromium synthetic stress test. No user profile or native device storage.
module.exports=async function benchmark(browser){
 for(const count of [0,100,500,1000,2000,5000]){
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,timezoneId:'Asia/Jakarta'});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  try{
   const cdp=await page.context().newCDPSession(page);
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
   await page.goto('http://127.0.0.1:8765/www/index.html');
   await page.waitForFunction(()=>typeof PhoneStore!=='undefined' && PhoneStore.ready);
   const result=await page.evaluate(async count=>{
    const frame=()=>new Promise(r=>requestAnimationFrame(r)),now=()=>performance.now();
    State=createFreshUserState({completed:true,name:'Load QA',dob:'1990-01-01',goal:'hypertrophy',equipment:'gym',experience:'advanced',sex:'male',heightCm:170,weightKg:70});
    State.accountCreated=true;State.settings.lang='id';State.trainingProfile={level:'advanced',safety:'ok'};AdaptiveTraining.normalize(State);
    const date=TimeEngine.getTodayStr(),ids=['db_hammer_curl','lat_pulldown','barbell_rdl','barbell_back_squat'];
    Object.assign(State.schedule,{isManualMode:true,activeDays:[],manualDates:{[date]:{code:'FB',title:'Full Body',exerciseIds:ids}},completedDates:{},personalRecords:{}});
    App.renderAll();
    ManualScheduleController.launch(date,ManualScheduleController.getEntry(date));
    const W=WorkoutEngine;
    if(W.activeSession.exercises.length!==4)throw Error('expected four exercises');
    const template=JSON.parse(JSON.stringify(W.activeSession));
    template.durationSec=3600;template.started=true;template.summary={totalSetsDone:12,totalVolumeKg:3600,avgRir:2};
    for(const item of template.exercises)item.sets=Array.from({length:3},()=>({w:30,r:10,rir:2,done:true,entered:{w:true,r:true,rir:true},advice:null}));
    for(let i=1;i<=count;i++){
      const d=new Date(Date.parse(date+'T00:00:00Z')-i*86400000).toISOString().slice(0,10);
      State.schedule.completedDates[d]={...structuredClone(template),dateStr:d,startedAt:d+'T08:00:00Z',finishedAt:d+'T09:00:00Z'};
      State.nutrition.dailyHistory.push({date:d,dayType:'training',kcal:2200,protein:125,carbs:290,fat:60,targetKcal:2300,targetProtein:130,meals:[]});
    }
    const stats={},time=(k,f)=>{let start=now();f();(stats[k]??=[]).push(now()-start)};
    const boot=now();
    PhoneStore.flush();await PhoneStore.queue;
    const seed=now()-boot;
    const bytes=new Blob([JSON.stringify(State)]).size;
    const stored=()=>JSON.parse(localStorage.getItem(StorageVault.KEY)||'{}').schedule?.completedDates;
    if(count===5000){
      const backup=encodeKinetixBackup(State);
      if(new Blob([backup]).size>15*1024*1024)throw Error('Backup too large');
      const restored=normalizeState(decodeKinetixBackup(JSON.parse(backup)));
      if(Object.keys(restored.schedule.completedDates).length!==count || restored.nutrition.dailyHistory.length!==count)throw Error('Incomplete backup');
    }
    const persisted=Object.keys(PhoneStore.partitioned?HistoryStore.unpack((await PhoneStore.driver.readBlocks()).blocks).schedule.completedDates:stored()||{}).length;
    if(persisted!==count)throw Error('Missing records '+count);
    const writes=[];
    if(PhoneStore.partitioned){
      const save=PhoneStore.driver.writeBlocks.bind(PhoneStore.driver);
      PhoneStore.driver.writeBlocks=async changes=>{writes.push(Object.keys(changes.put));return save(changes)};
    }
    for(let n=0;n<12;n++){
      for(const tab of ['nutrition','biometric','profile','home','workout']){
        await frame();App._tabDirty[tab]=true;
        const t=now();App.switchTab(tab);await frame();void document.body.offsetHeight;
        (stats[tab]??=[]).push(now()-t);
      }
    }
    for(const id of ids)State.schedule.personalRecords[id]=30;
    document.querySelector('#btn-stopwatch-toggle').click();
    if(!W.stopwatchRunning)throw Error('stopwatch not running');
    for(let n=0;n<12;n++){
      await frame();
      const row=document.querySelectorAll('.set-row')[n];
      const fields=row.querySelectorAll('input');
      [21,8,2].forEach((v,i)=>{fields[i].value=String(v);fields[i].dispatchEvent(new Event('input',{bubbles:true}));});
      const t=now();row.querySelector('.check-btn').click();void document.body.offsetHeight;
      (stats.completeSet??=[]).push(now()-t);
      if(!W.activeSession.exercises[Math.floor(n/3)].sets[n%3].done)throw Error('set '+n);
      if(n<11&&!TimerEngine.isRunning)throw Error('rest '+n);

      if(n===0 && !document.querySelectorAll('.set-row')[3].querySelector('.check-btn').disabled)throw Error('rest lock');
      TimerEngine.skip();const ts=now();time('setFlush',()=>PhoneStore.flush());await PhoneStore.queue;
      (stats.commit??=[]).push(now()-ts);
    }
    if(writes.some(keys=>keys.some(k=>/^[wn]/.test(k))))throw Error('history rewrite');
    PhoneStore.flush();await PhoneStore.queue;
    const ms={};for(const [k,v] of Object.entries(stats)){v.sort((a,b)=>a-b);ms[k]=[v[5],v[11]].map(n=>+n.toFixed(1))}
    return {count,bytes,persisted,seed,writes:writes.length,status:PhoneStore.persistedStatus,ms};
   },count);
   if(result.persisted===count){
     const start=Date.now();await page.reload();await page.waitForFunction(()=>typeof PhoneStore!=='undefined' && PhoneStore.ready);
     result.reload=Date.now()-start;
     result.restored=await page.evaluate(()=>[Object.keys(State.schedule.completedDates).length,State.nutrition.dailyHistory.length,WorkoutEngine.activeSession?.exercises[0]?.sets[0]?.w,WorkoutEngine.activeSession?.exercises.flatMap(i=>i.sets).filter(s=>s.done).length,WorkoutEngine.stopwatchRunning]);
   }
   if(errors.length || JSON.stringify(result.restored)!==JSON.stringify([count,count,21,12,true]))throw Error(JSON.stringify({result,errors}));
   console.log('KXBENCH '+JSON.stringify({...result,errors:errors.slice(0,2)}));
  }finally{await page.close()}
 }
};