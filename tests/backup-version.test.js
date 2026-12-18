const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../KinetiX.html'),'utf8');
const start=source.indexOf('const KX_BACKUP_VERSION =');
const end=source.indexOf('const DataPortability =',start);
assert.ok(start>=0 && end>start);
const {encode,decode}=new Function(source.slice(start,end)+';return {encode:encodeKinetixBackup,decode:decodeKinetixBackup};')();
const state={user:{name:'Test'},schedule:{completedDates:{'2026-12-07':{exercises:[]}}},settings:{lang:'en'},nutrition:{dailyHistory:[{date:'2026-12-07',meals:[]}]}};
test('versioned backup round trip preserves data',()=>{
  const raw=JSON.parse(encode(state,'2026-12-07T00:00:00Z'));
  assert.deepEqual(raw.kinetixBackup,{format:'kinetix',version:1,exportedAt:'2026-12-07T00:00:00Z'});
  assert.deepEqual(decode(raw),state);
  assert.equal(state.kinetixBackup,undefined);
});
test('legacy unversioned backup remains readable',()=>assert.deepEqual(decode(state),state));
test('future or malformed versions are rejected',()=>{
  for(const meta of [null,[],{}, {format:'kinetix',version:2,exportedAt:'2026-12-07T00:00:00Z'}, {format:'kinetix',version:1,exportedAt:'bad'}, {format:'other',version:1,exportedAt:'2026-12-07T00:00:00Z'}])assert.throws(()=>decode({...state,kinetixBackup:meta}));
});
test('invalid state structure rejected',()=>{
  for(const raw of [null,[],{}, {...state,nutrition:[]}, {...state,user:null}])assert.throws(()=>decode(raw));
});
