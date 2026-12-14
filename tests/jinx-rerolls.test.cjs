const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
function effect(upgrade,rules,initial=[6,6]){
 c.upgrade=upgrade;c.rules=rules;c.initial=initial;
 return run(`(()=>{let i=0,s=createMatch(()=>i++===0?6:1,{heroes:[29,0],trackStatistics:true,random:()=>.37});
  Object.assign(s,{rules,stage:'offence',attempts:1,dice:[1,2,4,4,5],held:Array(5).fill(false)});
  for(const p of s.players)p.hand=[];
  if(upgrade)s.players[0].upgrades.Jinx=20;
  s=transition(s,{type:'declare',ability:'Jinx'},()=>1,()=>.37,true);
  s=transition(s,{type:'accept'},()=>1,()=>.37,true);
  if(s.stage!=='effect')throw Error('Expected effect; got '+s.stage);
  let j=0;s=transition(s,{type:'rollEffect'},()=>initial[j++],()=>.37,true);
  return s;
 })()`);
}
function resolve(s,type,faces){
 c.s=s;c.faces=faces;c.action={type};
 const r=run(`(()=>{let i=0;const next=transition(s,action,()=>{if(i>=faces.length)throw Error('Unexpected extra die');return faces[i++];},()=>.37,true);return {next,used:i};})()`);
 assert.equal(r.used,faces.length,'Each supplied reroll consumed exactly once');
 return r.next;
}
function context(s){c.s=s;return plain(run('rollContext(s)?.dice??[]'));}
for(const rules of ['classic','jan2027']){
 test(rules+': base Jinx resolves Crown only once, including double six and repeat six',()=>{
  let s=effect(false,rules);
  s=resolve(s,'resolveEffect',[6]);
  assert.equal(s.pending.damage,7);assert.deepEqual(plain(s.scarletJinx.dice),[6]);assert.deepEqual(plain(s.scarletJinx.slots),[0]);
  assert.deepEqual(context(s),[6]);
  s=resolve(s,'resolveScarletJinx',[]);
  assert.equal(s.pending.damage,7);assert.equal(s.stage,'scarletAbility');assert.equal(s.scarletJinx,null);
  s=effect(false,rules,[1,6]);s=resolve(s,'resolveEffect',[1]);assert.deepEqual(plain(s.scarletJinx.slots),[1]);
  s=resolve(s,'resolveScarletJinx',[]);assert.equal(s.pending.damage,9);
 });
 test(rules+': Jinx II rerolls double Crowns together and repeats both when necessary',()=>{
  let s=effect(true,rules);
  assert.equal(s.stage,'effectResponse');assert.equal(s.pending.scarlet.jinxUpgrade,true);
  s=resolve(s,'resolveEffect',[6,6]);
  assert.equal(s.pending.damage,8);assert.deepEqual(plain(s.scarletJinx.dice),[6,6]);assert.deepEqual(plain(s.scarletJinx.slots),[0,1]);
  s=resolve(s,'resolveScarletJinx',[1,3]);
  assert.equal(s.pending.damage,10);assert.deepEqual(plain(s.scarletJinx.dice),[1,3]);
  s=resolve(s,'resolveScarletJinx',[]);
  assert.equal(s.pending.damage,14);assert.equal(s.stage,'scarletAbility');assert.deepEqual(plain(s.pending.scarletJinxDisplay),[1,3]);
  assert.equal(s.scarletJinx,null);
  c.s=s;const detail=plain(run('DTBridge.decodeDetail(matchDetailPacket(s))'));
  const events=detail.dice.filter(row=>detail.sources[row[7]]==='Jinx');
  assert.deepEqual(events.map(row=>row[5]),[6,6,1,3]);assert.ok(events.every(row=>row[1]===3&&row[2]===0&&row[3]===0));
 });
 test(rules+': mixed rerolls retain resolved slots without permitting matching or modification',()=>{
  let s=effect(true,rules);
  s=resolve(s,'resolveEffect',[2,6]);
  assert.equal(s.pending.damage,8);
  s=resolve(s,'resolveScarletJinx',[4]);
  assert.equal(s.pending.damage,11);assert.deepEqual(plain(s.scarletJinx.display),[2,4]);assert.deepEqual(plain(s.scarletJinx.slots),[1]);assert.deepEqual(context(s),[4]);
  c.s=s; c.s.players[0].hand=[11,14];c.s.players[0].cp=5;
  assert.equal(run('cardChoices(s,0,14).length'),0,'Cannot match a previously resolved die');
  assert.ok(run('cardChoices(s,0,11).every(choice=>choice.i===0&&choice.j===undefined)'));
  s.players[0].hand=[];
  s=resolve(s,'resolveScarletJinx',[]);assert.equal(s.players[0].probabilityManipulation,1);assert.equal(s.pending.damage,11);
 });
}
test('old queued Jinx II save finishes outstanding die without repeating resolved Crown damage',()=>{
 let s=effect(true,'classic');s=resolve(s,'resolveEffect',[2,6]);
 s.scarletJinx={seat:0,left:2,dice:[2]}; // legacy had only rolled the first Crown
 s=resolve(s,'resolveScarletJinx',[4]);assert.equal(s.pending.damage,10);
 assert.deepEqual(plain(s.scarletJinx.dice),[4]);assert.deepEqual(plain(s.scarletJinx.display),[2,4]);assert.deepEqual(context(s),[4]);
 s=resolve(s,'resolveScarletJinx',[]);assert.equal(s.pending.damage,10);assert.equal(s.players[0].probabilityManipulation,1);
});
