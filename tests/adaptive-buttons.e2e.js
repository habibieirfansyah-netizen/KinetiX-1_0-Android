const assert=require('node:assert/strict');

async function audit(browser) {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  try {
    await page.goto('http://127.0.0.1:8765/www/index.html');
    await page.waitForFunction(()=>typeof PhoneStore!=='undefined' && PhoneStore.ready);
    const results=await page.evaluate(async()=>{
      const results=[];
      const check=(condition,message)=>{if(!condition)throw Error(message);results.push(message);};
      const click=selector=>{
        const el=document.querySelector(selector);
        if(!el || el.disabled)throw Error('Missing or disabled '+selector);
        el.click();
      };
      State=createFreshUserState({completed:true,name:'QA',dob:'1990-01-01',goal:'hypertrophy',equipment:'gym',experience:'advanced',sex:'male',heightCm:170,weightKg:70});
      State.accountCreated=true;
      State.settings.lang='id';
      State.trainingProfile={level:'advanced',safety:'ok'};
      AdaptiveTraining.normalize(State);
      Object.assign(State.schedule,{isManualMode:true,activeDays:[],manualDates:{},completedDates:{},personalRecords:{}});
      State.gamification.preferences.sessionMinutes=30;
      App.renderAll();
      const date=TimeEngine.getTodayStr(),W=WorkoutEngine,M=ManualScheduleController,T=TimerEngine;
      const controls={WorkoutEngine,ManualScheduleController,ScheduleEngine,GuideModal,TimerEngine,AuthEngine,App,ShareCardModal,AiCoach,GamificationEngine,BiometricEngine,NutritionEngine};
      const seen=new Set();
      const source=document.documentElement.innerHTML;
      for(const match of source.matchAll(/on(?:click|change|input|focus|submit|keydown)="([^"]+)"/g)){
        for(const [,owner,method] of match[1].matchAll(/(\w+)\.(\w+)\(/g)){
          if(!Object.hasOwn(controls,owner))continue;
          if(typeof controls[owner][method]!=='function')throw Error('Unbound '+owner+'.'+method);
          seen.add(owner+'.'+method);
        }
      }
      check(seen.size>24,'inline action bindings '+seen.size);
      State.trainingProfile.safety='unset';
      M.openDayPicker(date);
      for(const i of [3,1,2,4,5,0]){
        click('.kx-packs button:nth-child('+(i+1)+')');
        check(document.querySelectorAll('.manual-ex-check:checked').length>0,'catalog '+i);
      }
      click('#decision-actions .btn-primary');
      const entry=M.getEntry(date);
      check(entry.exerciseIds.length>0,'manual schedule saved');
      check(State.nutrition.dayType==='training','manual schedule updates nutrition');
      M.launch(date,entry);
      check(!W.activeSession.manualSession && W.activeSession.logOnly && W.activeSession.exercises.every(i=>i.adaptive.logOnly && i.sets.length===3),'timed log with three rows');
      check(document.querySelector('#btn-stopwatch-toggle').getClientRects().length>0,'timer visible');
      M.removeEntry(date);
      check(!M.getEntry(date) && !W.activeSession,'removed empty preview');
      check(State.nutrition.dayType==='rest','removed schedule updates nutrition');
      State.trainingProfile.safety='ok';
      const ids=['db_hammer_curl','lat_pulldown','barbell_rdl','barbell_back_squat'];
      State.schedule.manualDates[date]={code:'FB',title:'Custom',exerciseIds:ids};
      const reply=AiCoach._generateContextualResponse('latihan apa hari ini').reply;
      check(ids.every(id=>reply.includes(EXERCISE_MAP.get(id).name)),'coach preserves full custom list '+reply.slice(0,80));
      delete State.schedule.manualDates[date];
      W.openCustomSplit('PLL','Pull',['db_hammer_curl'],date,false,'pull',false,true);
      const session=W.activeSession, item=session.exercises[0];
      check(item.sets.length===3,'advanced sets');
      click('#btn-stopwatch-toggle');
      const at=session.startedAt;
      check(W.stopwatchRunning && session.started && Number.isFinite(Date.parse(at)),'direct start');
      click('#btn-stopwatch-toggle');
      check(!W.stopwatchRunning,'pause');
      click('#btn-stopwatch-toggle');
      check(W.stopwatchRunning && session.startedAt===at,'resume preserves timestamp');
      const edit=(index,w,r,rir)=>{
        const fields=document.querySelectorAll('.set-row')[index].querySelectorAll('input');
        [w,r,rir].forEach((v,i)=>{fields[i].value=String(v);fields[i].dispatchEvent(new Event('input',{bubbles:true}));});
      };
      const toggle=()=>click('.set-row .check-btn');
      edit(0,0,8,1.5);toggle();
      check(!item.sets[0].done,'fractional RIR rejected');
      DecisionModal.close();
      edit(0,0,8,0);toggle();
      check(item.sets[0].done && T.isRunning && T.remaining===item.adaptive.rest+30,'RIR zero and rest');
      // WebView locks the rest buttons until the stopwatch DOM observer runs.
      await new Promise(resolve=>setTimeout(resolve,40));
      const before=T.remaining;
      click('[onclick*="TimerEngine.adjust"]');
      check(Math.abs(T.remaining-before-15)<=1,'rest extension');
      click('#timer-pause-btn');
      check(!T.isRunning,'rest pause');
      click('#timer-pause-btn');
      check(T.isRunning,'rest resume');
      click('[onclick*="TimerEngine.skip"]');
      check(!T.isRunning && T.remaining===0,'skip rest');
      click('[onclick*="WorkoutEngine.copyPreviousSet"]');
      check(item.sets[1].r===8 && item.sets[1].rir===null,'copy excludes RIR');
      toggle();
      check(!item.sets[0].done,'undo set');
      edit(0,0,10,2);toggle();
      W.stopForPain(0);
      check(!W.stopwatchRunning && !T.isRunning && State.trainingProfile.safety==='stop','pain stops both clocks');
      DecisionModal.close();
      check(W.handleStartButton()===false && !W.stopwatchRunning,'pain blocks restart');
      click('#btn-finish-workout');
      click('#decision-actions .btn-primary');
      const history=State.schedule.completedDates[date];
      check(history?.summary.totalSetsDone===1 && Number(history.summary.avgRir)===2 && history.summary.totalVolumeKg===0,'saved summary '+JSON.stringify(history?.summary)+' '+document.getElementById('decision-modal')?.textContent.slice(0,200));
      check(history.startedAt===at && Number.isFinite(Date.parse(history.finishedAt)),'saved clocks');
      check(RecoveryEngine.estimate(State.schedule,null).get('forearms')?.pain,'recovery follows completed sets');
      App.switchTab('home');
      await new Promise(resolve=>requestAnimationFrame(resolve));
      check(document.querySelector('#pr-count-badge').textContent==='0 PR' && document.querySelector('.pr-list-launch'),'empty PR list remains accessible');
      W.openCompletedHistory(date);
      check(W.displayedSession.readOnly && W.displayedSession.exercises[0].sets[0].r===10,'history reopened');
      W.openExerciseEditor(0);
      document.getElementById('exercise-edit-0-0-w').value='5';
      click('#decision-actions .btn-primary');
      const edited=State.schedule.completedDates[date];
      check(edited.summary.totalVolumeKg===50 && State.schedule.personalRecords.db_hammer_curl===5,'edit updates volume and PR');
      App.switchTab('home');
      await new Promise(resolve=>requestAnimationFrame(resolve));
      click('.pr-list-launch');
      check(document.querySelector('.pr-list-row') && document.querySelector('#pr-count-badge').textContent==='1 PR','home PR list');
      return results;
    });
    console.log('Adaptive UI audit',results);
    assert.deepEqual(errors,[]);
  } finally {await page.close();}
}
module.exports=audit;
if(require.main===module)(async()=>{
  const browser=await require('playwright').chromium.launch();
  try{await audit(browser);}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
