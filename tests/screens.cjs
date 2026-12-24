const {chromium}=require('playwright');
(async()=>{
const browser=await chromium.launch();
try {
for(const device of ['android','ios']){
const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,locale:'id-ID',timezoneId:'Asia/Jakarta'});
page.on('pageerror',e=>console.log(e.message));
await page.goto('http://127.0.0.1:8765/'+(device==='ios'?'dist/ios/':'')+'www/index.html');
await page.waitForFunction(()=>typeof PhoneStore!=='undefined' && PhoneStore.ready);
await page.evaluate(()=>{
 State=createFreshUserState({completed:true,name:'Atlet',dob:'1990-01-01',goal:'hypertrophy',equipment:'gym',experience:'advanced',sex:'male',heightCm:170,weightKg:70});
 State.accountCreated=true;State.settings.lang='id';State.trainingProfile={level:'advanced',safety:'ok'};
 AdaptiveTraining.normalize(State);
 const date=TimeEngine.getTodayStr(),ids=['db_hammer_curl','lat_pulldown','barbell_rdl'];
 Object.assign(State.schedule,{isManualMode:true,activeDays:[],manualDates:{[date]:{code:'PLL',title:'Pull',exerciseIds:ids}},completedDates:{},personalRecords:{}});
 App.renderAll();
});
for(const tab of ['home','nutrition','biometric','profile','workout']){
 await page.evaluate(t=>{App.switchTab(t);if(t==='workout')ManualScheduleController.launch(TimeEngine.getTodayStr(),ManualScheduleController.getEntry(TimeEngine.getTodayStr()))},tab);
 await page.waitForTimeout(550);
 if(tab==='workout'){
 await page.evaluate(()=>{const el=document.querySelector('#exercise-list-container').children[1];if(el.tagName==='DETAILS')el.open=true;else if(el.querySelector('summary'))el.querySelector('summary').click()});
 await page.waitForTimeout(300);
 await page.evaluate(()=>document.querySelector('#exercise-list-container').children[1].scrollIntoView({block:'center',behavior:'instant'}));
 await page.waitForTimeout(300);
 }
 await page.screenshot({path:'wo13/'+device+'-'+tab+'.png',animations:'disabled'});
}
const bindings=await page.evaluate(()=>{
 const owners={AiCoach,App,AuthEngine,BiometricEngine,DataPortability,FaqEngine,GamificationEngine,GuideModal,ManualScheduleController,NutritionEngine,PRCelebration,PhonePicker,ProAnalyticsEngine,ProfileAvatarEngine,ProfileNavEngine,QuestEngine,ReceiptImport,ScheduleEngine,SettingsEngine,ShareCardModal,SocialEngine,TimerEngine,TutorialVideoEngine,VoucherEngine,WorkoutEngine};
 if(typeof ModernDaylight!=='undefined')owners.ModernDaylight=ModernDaylight;
 if(typeof ErrorTelemetryEngine!=='undefined')owners.ErrorTelemetryEngine=ErrorTelemetryEngine;
 const methods=new Set();
 for(const match of document.documentElement.innerHTML.matchAll(/on(?:click|change|input|focus|submit|keydown)="([^"]+)"/g)){
   for(const [,owner,method] of match[1].matchAll(/(\w+)\.(\w+)\(/g)){
     if(!Object.hasOwn(owners,owner))continue;
     if(typeof owners[owner][method]!=='function')throw Error('Unbound '+owner+'.'+method);
     methods.add(owner+'.'+method);
   }
 }
 return methods.size;
});
console.log('WO13 bindings',device,bindings);
await page.evaluate(()=>WorkoutEngine.openOrder());
await page.locator('.kx13-grip').first().waitFor();
await page.waitForTimeout(400);
await page.screenshot({path:'wo13/'+device+'-order.png',animations:'disabled'});
const grips=page.locator('.kx13-grip');
const first=await grips.nth(0).boundingBox(),second=await grips.nth(1).boundingBox();
await page.mouse.move(first.x+20,first.y+20);
await page.mouse.down();
await page.mouse.move(second.x+20,second.y+20,{steps:12});
await page.mouse.up();
await page.locator('#decision-actions .btn-primary').click();
if(!await page.evaluate(()=>WorkoutEngine.activeSession.exercises[0].exId==='lat_pulldown'))throw Error('drag failed');
await page.close()
}
const web=await browser.newPage({viewport:{width:1366,height:920}});
const errors=[];
web.on('pageerror',err=>errors.push(err.message));
await web.goto('http://127.0.0.1:8765/docs/WO013-web.html');
for(const [i,id] of ['public','athlete','trainer','gm'].entries()){
  await web.click('[data-tab="'+i+'"]');
  await web.screenshot({path:'wo13/web-'+id+'.png',fullPage:true});
  if(i===1){
    await web.selectOption('select','8');
    if(await web.locator('.bar').count()!==8)throw Error('period');
    await web.click('[data-action=session]');
    await web.click('[data-action=up1]');
    if(!(await web.locator('#detail .line').first().innerText()).includes('Lat Pulldown'))throw Error('sort');
    await web.keyboard.press('Escape');
    await web.click('[data-action=coach]');
    await web.click('[data-action=consult]');
    await web.keyboard.press('Escape');
  }
  if(i>=2){
    for(const button of await web.locator('main button').all()){
      await button.click();
      await web.locator('dialog form button').click();
    }
  }
}
await web.setViewportSize({width:360,height:800});
for(let i=0;i<4;i++){
  await web.click('[data-tab="'+i+'"]');
  if(await web.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1))throw Error('web overflow '+i);
}
if(errors.length)throw Error(errors.join(','));
await web.close();
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});