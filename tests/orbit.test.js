'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const html=fs.readFileSync('www/index.html','utf8');
const script=html.match(/<script>\s*\/\/ Orbit is a presentation adapter[\s\S]*?<\/script>/)[0].slice(8,-9);
class Element {
  constructor(tag){
    this.tagName=tag.toUpperCase();
    this.children=[];this.dataset={};this.style={setProperty:(k,v)=>this.style[k]=v};
    this.classList={toggle:(k,v)=>this[k]=v,remove:k=>delete this[k]};
  }
  append(...els){this.children.push(...els)}
  prepend(el){this.children.unshift(el)}
  setAttribute(k,v){this[k]=v}
  replaceChildren(){this.children=[]}
  before(){}
  querySelector(){return null}
}
function fixture(lang='id'){
  const elements={};
  const document={getElementById:id=>elements[id],createElement:tag=>new Element(tag),addEventListener(){}};
  const WorkoutEngine={};
  const orbit=vm.runInNewContext(script+'; Orbit',{document,WorkoutEngine,EXERCISE_MAP:new Map(),State:{settings:{lang}}});
  return {elements,WorkoutEngine,orbit};
}
test('Orbit is opt-in and included in settings and state normalization',()=>{
  assert.equal(html.split('<option value="default-orbit">Orbit</option>').length,2);
  assert.match(html,/default-orbit[^\n]+includes\(state.settings.theme\)/);
  assert.match(html,/choice === 'default-orbit'\) mode = 'light'/);
  assert.doesNotMatch(script,/State\.\w+\s*=[^=]|localStorage|setInterval/);
});
test('Orbit selects a later movement without mutating sets and can show all movements',()=>{
  const {elements,WorkoutEngine,orbit}=fixture();
  const list=elements['exercise-list-container']=new Element('div');
  list.parentElement=new Element('section');
  const session={exercises:Array.from({length:8},(_,i)=>({exId:'ex'+i,sets:[{done:false}]}))};
  const before=JSON.stringify(session);
  for(const ex of session.exercises){
    const el=new Element('details');el.dataset.movement=ex.exId;list.append(el);
  }
  orbit.workout(session,0);
  const [strip,all]=list.parentElement.children[0].children;
  strip.children[7].onclick();
  assert.equal(WorkoutEngine.focusedExercise,session.exercises[7]);
  assert.equal(list.children[0]['orbit-off'],true);
  assert.equal(list.children[7]['orbit-off'],false);
  all.onclick();
  assert.ok(list.children.every(c=>!c['orbit-off']&&c.open));
  assert.equal(JSON.stringify(session),before);
});
test('Orbit distinguishes remaining calories, surplus and missing targets',()=>{
  const {elements,orbit}=fixture('en');
  const page=elements['view-nutrition']=new Element('section');
  for(const [kcal,validProfile,label] of [[1200,true,'kcal left'],[2500,true,'kcal over target'],[500,false,'kcal logged']]){
    orbit.nutrition({kcal,protein:10,fat:8,carbs:20},{kcal:2000,validProfile,protein:120,fat:50,carbs:200});
    const box=page.children[0];elements['orbit-food']=box;
    assert.equal(box.children[2].textContent,label);
    assert.equal(box.children[1].textContent,String(validProfile?Math.abs(2000-kcal):kcal));
    assert.equal(page.children.length,1);
  }
});
