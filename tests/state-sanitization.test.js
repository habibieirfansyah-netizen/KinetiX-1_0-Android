const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../KinetiX.html'),'utf8');
const start=source.indexOf('function sanitizeStateValue(');
const end=source.indexOf('let State = createDefaultState();',start);
assert.ok(start>=0 && end>start);
const {sanitizeStateValue:sanitize,parseStorageRevision:revision,normalizeState:normalize}=new Function('isSafeImageDataUrl',source.slice(start,end)+';return {sanitizeStateValue,parseStorageRevision,normalizeState};')(()=>false);
test('legacy and valid storage revisions',()=>{
  for(const value of [undefined,null,0,'0'])assert.equal(revision(value),0);
  assert.equal(revision('123456789012345'),123456789012345);
  assert.equal(revision(42),42);
});
test('invalid storage revisions are rejected',()=>{
  for(const value of [-1,1.5,Infinity,NaN,true,{},[],'1e3',' 1','-1','1234567890123456',''])assert.throws(()=>revision(value));
});
test('malformed root records are rejected before normalization',()=>{
  for(const value of [null,[],{}, {user:[],schedule:{}},{user:{},schedule:[]},{user:{},schedule:{},nutrition:[]},{user:{},schedule:{},settings:null}])assert.throws(()=>normalize(value,{}));
});
test('sanitizer preserves readable multiline text',()=>{
  assert.equal(sanitize('a\nb\tc\u0000d'),'a\nb\tcd');
});
test('prototype pollution keys are dropped',()=>{
  const result=sanitize(JSON.parse('{"__proto__":{"polluted":true},"constructor":{},"prototype":{},"safe":1}'));
  assert.deepEqual(result,{safe:1});
  assert.equal({}.polluted,undefined);
});
test('numeric and complexity limits remain enforced',()=>{
  assert.throws(()=>sanitize(Infinity));
  assert.throws(()=>sanitize(1000001));
  assert.throws(()=>sanitize([1,2],0,{nodes:0,limit:1}));
});
