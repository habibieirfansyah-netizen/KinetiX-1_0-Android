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
await page.close()
}
}finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});