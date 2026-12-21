'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('one progression edit reaches both apps and sync preserves local edits',t=>{
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'kinetix-sync-'));
  t.after(()=>fs.rmSync(temp,{recursive:true,force:true}));
  const android=path.join(temp,'Android'), ios=path.join(temp,'iOS');
  fs.mkdirSync(ios);
  for (const dir of ['shared','src','scripts','tests'])
    fs.cpSync(path.join(__dirname,'..',dir),path.join(android,dir),{recursive:true});
  fs.writeFileSync(path.join(ios,'package.json'),JSON.stringify({name:'kinetix-fitness-ios'}));
  fs.copyFileSync(path.join(android,'shared/ios.snapshot.json'),path.join(ios,'shared.snapshot.json'));
  const {main}=require(path.join(android,'scripts/shared-build.cjs'));
  const sync=()=>main(['--ios-dir',ios]);
  sync();
  const file=path.join(android,'shared/training/progression.js');
  const old=fs.readFileSync(file,'utf8');
  assert.match(old,/score \+= 35;/);
  fs.writeFileSync(file,old.replace('score += 35;','score += 35.125;'));
  assert.throws(()=>main(['--check']),/Stale output/);
  sync();
  for (const target of [android,ios]) {
    const html=fs.readFileSync(path.join(target,'www/index.html'),'utf8');
    assert.match(html,/score \+= 35\.125;/);
  }
  const edited=path.join(ios,'www/index.html');
  fs.appendFileSync(edited,'local change');
  fs.writeFileSync(file,old);
  assert.throws(sync,/Preserve local changes/);
  assert.ok(fs.readFileSync(edited,'utf8').endsWith('local change'));
});
