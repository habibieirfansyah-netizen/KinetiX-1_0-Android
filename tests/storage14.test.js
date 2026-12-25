const fs=require('node:fs'), vm=require('node:vm'), test=require('node:test'), assert=require('node:assert/strict');
const html=fs.readFileSync('www/index.html','utf8');
const code=html.slice(html.indexOf('const HistoryStore ='),html.indexOf('WorkoutEngine.resumeClock=function'));
function demo(n){
 const state={storageRevision:'7',user:{name:'QA'},schedule:{completedDates:{}},nutrition:{dailyHistory:[]}};
 for(let i=0;i<n;i++){
  const date=new Date(Date.UTC(2025,11,25-i)).toISOString().slice(0,10);
  state.schedule.completedDates[date]={dateStr:date,exercises:[{sets:[{w:20,r:8,done:true}]}]};
  state.nutrition.dailyHistory.push({date,kcal:i});
 }
 return state;
}
function load(driver,legacy=null){
 const ctx=vm.createContext({document:{getElementById:()=>null},window:{Capacitor:{isNativePlatform:()=>true,Plugins:{KinetixDisk:driver,KinetixTimer:driver}}},
   StorageVault:{KEY:'legacy'},localStorage:{getItem:()=>legacy,removeItem:()=>{legacy=null}},
   createDefaultState:()=>demo(0),normalizeState:v=>v,console,clearTimeout,setTimeout:()=>1,State:null});
 vm.runInContext(code+';globalThis.db=PhoneStore;globalThis.history=HistoryStore;',ctx);
 return ctx;
}
function memory(){
 return {blocks:{},read:async()=>({data:''}),readBlocks:async function(){return {blocks:{...this.blocks}}},
 async writeBlocks({put,remove,clear,expected}){
   if(this.fail || expected!==(this.blocks.rev||''))throw Error('conflict');
   if(clear)this.blocks={};
   remove.forEach(k=>delete this.blocks[k]);Object.assign(this.blocks,put);this.keys=Object.keys(put);
 }};
}
test('WO14 migrate, edit one block, remove obsolete rows and erase',async()=>{
 const d=memory(),q=load(d,JSON.stringify(demo(5000)));await q.db.load();
 assert.equal(d.blocks.rev,'8');assert.equal(q.history.unpack(d.blocks).nutrition.dailyHistory.length,5000);
 q.State.user.name='Updated';await q.db.checkpoint();assert.deepEqual(d.keys,['head','rev']);
 const date=Object.keys(q.State.schedule.completedDates)[0];
 q.State.schedule.completedDates[date]={dateStr:date,exercises:[]};
 await q.db.checkpoint();assert.equal(d.keys.length,3);
 const next=load(d);await next.db.load();assert.equal(next.State.schedule.completedDates[date].exercises.length,0);
 next.State.nutrition.dailyHistory=[];await next.db.checkpoint();
 assert.equal(d.blocks.n0,undefined);
 await next.db.eraseBlocks();assert.deepEqual(d.blocks,{});
});
test('WO14 atomic failure, retry and stale writers',async()=>{
 const d=memory(),a=load(d,JSON.stringify(demo(10)));await a.db.load();const b=load(d);await b.db.load();
 d.fail=true;a.State.user.name='new';await a.db.checkpoint();assert.equal(a.db.last,'');
 assert.equal(a.history.unpack(d.blocks).user.name,'QA');
 d.fail=false;await a.db.checkpoint();b.State.user.name='stale';await b.db.checkpoint();
 assert.equal(b.db.last,'');assert.equal(a.history.unpack(d.blocks).user.name,'new');
 delete d.blocks.w0;await assert.rejects(load(d).db.load());
});
test('WO14 queued edits capture values and recover after a failed predecessor',async()=>{
 const d=memory(),a=load(d,JSON.stringify(demo(40)));await a.db.load();
 const write=d.writeBlocks.bind(d);let failed=false;
 d.writeBlocks=async change=>{if(!failed){failed=true;throw Error('full')}return write(change)};
 a.State.nutrition.dailyHistory[0]={date:'2025-12-25',kcal:2400};a.db.checkpoint();
 a.State.user.name='latest';await a.db.checkpoint();
 const result=a.history.unpack(d.blocks);
 assert.equal(result.nutrition.dailyHistory[0].kcal,2400);assert.equal(result.user.name,'latest');
});
