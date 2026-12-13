const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
const make=(heroes=[0,1])=>{c.heroes=heroes;return run(`(()=>{let i=0;return createMatch(()=>i++===0?6:1,{heroes,trackStatistics:true,random:()=>.37,rules:'jan2027'})})()`)};
function rows(state){c.s=state;return plain(run('(()=>{const d=DTBridge.decodeMechanics(matchMechanicsPacket(s));return d.rows.map(([seat,category,name,metric,amount,count])=>[seat,DTBridge.mechanicCategories[category],d.names[name],DTBridge.mechanicMetrics[metric],amount,count]);})()'));}
const get=(r,seat,name,metric)=>r.find(x=>x[0]===seat&&x[2]===name&&x[3]===metric)?.[4]??0;
test('all 45 heroes initialise valid optional mechanic packets and unchanged natural-roll gameplay',()=>{
 for(let hero=0;hero<45;hero++){c.s=make([hero,(hero+1)%45]);c.s.stage='offence';c.s.dice=[];c.s.held=[];c.s.attempts=0;const prior=plain(c.s);
 const next=run("transition(s,{type:'roll'},()=>2,()=>.37,true)");assert.deepEqual(plain(next.dice),[2,2,2,2,2]);assert.deepEqual(plain(c.s),prior);rows(next);}
});
test('actual capped health, explicit grants, known infliction, status damage, pooled and single-source prevention',()=>{
 c.s=make();const next=run(`(()=>{const p=s.players[0],q=s.players[1];setTrackedHealth(p,59,'Card','Example card');setTrackedHealth(p,bounded(p.hp+5,60),'Status effect','Wellspring');
 grantStatus(q,'poison',2,0);grantStatus(q,'poison',2,0);removeStatus(q,'poison');
 startSideDamage(s,1,8,'Delayed Poison',false,{},0);
 s.sideDamage.prevention=3;s.sideDamage.mechanicFlat=[['Status effect','Chi',3]];
 return transition(s,{type:'resolveSideDamage'},()=>3,()=>.37,true);})()`);
 let r=rows(next);assert.equal(get(r,0,'Wellspring','Health restored'),1);assert.equal(get(r,1,'Poison','Shared grants'),3);assert.equal(get(r,0,'Poison','Inflicted (known grant)'),3);assert.equal(get(r,1,'Poison','Shared removals'),1);
 assert.equal(get(r,1,'Chi','Damage prevented'),3);assert.equal(get(r,0,'Delayed Poison','Damage dealt'),5);assert.equal(get(r,1,'Delayed Poison','Damage received'),5);
 c.s=next;const mixed=run(`(()=>{startSideDamage(s,1,8,'Webbed',false,{},0);s.sideDamage.prevention=3;s.sideDamage.mechanicFlat=[['Status effect','Chi',1],['Card','Not This Time!',2]];return transition(s,{type:'resolveSideDamage'},()=>3,()=>.37,true);})()`);
 r=rows(mixed);assert.equal(get(r,1,'Flat prevention','Damage prevented'),3);assert.equal(get(r,1,'Chi','Damage prevented'),3);
 const total=r.filter(x=>x[0]===1&&x[3]==='Damage prevented').reduce((n,x)=>n+x[4],0);assert.equal(total,mixed.players[1].matchTelemetry.prevented);
});
test('observe committed status changes and confirmed spends, without rewriting older saves',()=>{
 c.s=make();const next=run(`(()=>{const n=structuredClone(s);grantStatus(n.players[0],'evasive',2,0);return observeMatchTelemetry(s,n,{type:'anything'});})()`);let r=rows(next);assert.equal(get(r,0,'Evasive','Observed increase'),2);
 c.s=next;const spent=run(`(()=>{const n=structuredClone(s);n.players[0].evasive--;return observeMatchTelemetry(s,n,{type:'evade'});})()`);r=rows(spent);assert.equal(get(r,0,'Evasive','Observed decrease'),1);assert.equal(get(r,0,'Evasive','Confirmed spends'),1);assert.equal(get(r,0,'Evasive','Ending stock'),1);
 c.s=plain(spent);const old=run(`(()=>{for(const p of s.players){delete p.matchMechanics;delete p.matchMechanicInitial;delete p.matchMechanicInflict;}return s;})()`);c.s=old;assert.equal(run('matchMechanicsPacket(s)'),undefined);assert.ok(run('matchDetailPacket(s)'));
});
test('successful Evasive is recorded once; prevention is separate from roll success',()=>{
 c.s=make();const next=run(`(()=>{grantStatus(s.players[1],'evasive',1);startSideDamage(s,1,7,'Delayed Poison',false,{},0);s.evasionReturnStage='sideDamage';s.evasionSeat=1;s.evasionToken='evasive';s.players[1].evasive--;s.effectDie=1;s.stage='evasion';const n=transition(s,{type:'resolveEvade'},()=>3,()=>.37,true);return transition(n,{type:'resolveSideDamage'},()=>3,()=>.37,true);})()`);
 const r=rows(next);assert.equal(get(r,1,'Evasive','Roll attempts'),1);assert.equal(get(r,1,'Evasive','Roll successes'),1);assert.equal(get(r,1,'Evasive','Damage prevented'),7);
});

test('armour telemetry records final material effects once, distinguishes nominal/settled outcomes and preserves old saves',()=>{
 const rmake=(helm,shield,old=false)=>{
  c.s=make([0,22]);
  return run(`(()=>{const p=s.players[1];p.armor={helm:${helm},shield:${shield}};s.players.forEach(p=>{p.hand=[];p.cp=0;});
    if(${old}){delete p.matchArmourTracked;p.matchMechanicInitial=mechanicStockEntries(p);}
    s.stage='defenceResponse';s.defenceDice=[6];s.defenceKind='defence';
    s.pending={name:'Smack',attack:true,grossDamage:7,abilityDamage:7,damage:7,prevention:0,returnDamage:0,defenceStarted:true};
    return s;})()`);
 };
 const choose=(state,condition)=>{
  c.s=state;const i=run(`forgemaster.armorChoices(s,s.stage==='forgeMasterwork').findIndex(${condition})`);
  assert.ok(i>=0);return run(`transition(s,{type:s.stage,choice:${i}},()=>3,()=>.37,true)`);
 };
 const step=(state,type)=>{c.s=state;return run(`transition(s,{type:'${type}'},()=>3,()=>.37,true)`)};
 for(const [tier,shieldTier] of [[1,1],[2,2],[3,3]]){
  let s=step(rmake(tier,shieldTier),'resolveDefence');
  assert.equal(s.stage,'forgeMasterwork');
  s=choose(s,'c=>c.slots.length===2&&c.doubled.length===2');
  assert.equal(s.pending.armorResolved,true);
  assert.equal(s.pending.returnDamage,tier*2);
  assert.equal(s.pending.prevention,Math.min(2,shieldTier)*2);
  const before=s;s=step(s,'settle');if(s.response)s=step(s,'passResponse');
  assert.notEqual(s.stage,'forgeArmor');assert.notEqual(s,before);
  const r=rows(s),material=['Gold','Diamond','Ultimanium'][tier-1],helmet=material+' Helmet',shield=material+' Shield';
  assert.equal(get(r,1,helmet,'Bonus damage (nominal)'),tier*2);
  assert.equal(get(r,1,helmet,'Damage dealt'),tier*2);
  assert.equal(get(r,0,helmet,'Damage received'),tier*2);
  assert.equal(get(r,1,shield,'Prevention (nominal)'),Math.min(2,shieldTier)*2);
  assert.equal(get(r,1,shield,'Damage prevented'),Math.min(2,shieldTier)*2);
  assert.equal(r.filter(x=>x[0]===1&&x[3]==='Damage prevented').reduce((n,x)=>n+x[4],0),s.players[1].matchTelemetry.prevented);
  assert.equal(r.filter(x=>x[0]===1&&x[3]==='Starting stock'&&/^(Gold|Diamond|Ultimanium) (Helmet|Shield)$/.test(x[2])).length,6);
 }
 // A prevention pool and a mitigated mixed return pool are not falsely
 // allocated to individual pieces. Nominal activation is still recorded.
 let s=rmake(2,3);Object.assign(s.pending,{returnDamage:3,returnPrevention:2,prevention:1,damage:6,mechanicFlat:[['Card','Not This Time!',1]]});
 s=step(s,'resolveDefence');s=choose(s,'c=>c.slots.length===2&&c.doubled.length===2');s=step(s,'settle');if(s.response)s=step(s,'passResponse');
 let r=rows(s);assert.equal(get(r,1,'Diamond Helmet','Bonus damage (nominal)'),4);assert.equal(get(r,1,'Diamond Helmet','Damage dealt'),0);
 assert.equal(get(r,1,'Ultimanium Shield','Prevention (nominal)'),4);assert.equal(get(r,1,'Ultimanium Shield','Damage prevented'),0);
 assert.equal(get(r,1,'Flat prevention','Damage prevented'),5);
 // Prior saves retain numeric stock and do not claim complete new coverage.
 s=step(rmake(2,3,true),'resolveDefence');s=choose(s,'c=>c.slots.length===2&&c.doubled.length===2');s=step(s,'settle');if(s.response)s=step(s,'passResponse');
 r=rows(s);assert.ok(r.some(x=>x[2]==='Helmet tier'));assert.ok(!r.some(x=>x[2]==='Diamond Helmet'));
 // A new game with no armour activity still identifies the coverage.
 r=rows(make([0,22]));assert.equal(r.filter(x=>x[0]===1&&x[3]==='Starting stock'&&/^(Gold|Diamond|Ultimanium) (Helmet|Shield)$/.test(x[2])).length,6);
});

test('ordinary armour, Masterwork skip and Ultimanium-only attacks each resolve one legal choice',()=>{
 for(const rules of ['classic','jan2027']){
  for(const mode of ['normal','skip','pure','undefendable','ultimate','collateral']){
   c.s=make([0,22]);let s=run(`(()=>{s.rules='${rules}';s.players.forEach(p=>{p.hand=[];p.cp=0});s.players[1].armor={helm:3,shield:3};s.stage='${mode==='skip'?'defenceResponse':'damage'}';s.defenceDice=[6];
    s.pending={name:'Smack',attack:${mode!=='collateral'},pure:${mode==='pure'},undefendable:${mode==='undefendable'},ultimate:${mode==='ultimate'},grossDamage:3,abilityDamage:3,damage:3,returnDamage:0,prevention:0};return s;})()`);
   const step=(type,params={})=>{c.s=s;c.action={type,...params};s=run('transition(s,action,()=>3,()=>.37,true)');if(s.response){c.s=s;s=run("transition(s,{type:'passResponse'},()=>3,()=>.37,true)");}return s;};
   if(mode==='ultimate'||mode==='collateral'){step('settle');assert.notEqual(s.stage,'forgeArmor');continue;}
   if(mode==='skip'){
    step('resolveDefence');assert.equal(s.stage,'forgeMasterwork');
    c.s=s;const i=run('forgemaster.armorChoices(s,true).findIndex(c=>!c.slots.length)');
    step('forgeMasterwork',{choice:i});assert.equal(s.pending.armorResolved,true);step('settle');assert.notEqual(s.stage,'forgeArmor');continue;
   }
   step('settle');assert.equal(s.stage,'forgeArmor');
   c.s=s;const options=plain(run('forgemaster.armorChoices(s)'));
   if(mode!=='normal')assert.ok(options.every(c=>!c.slots.includes('helm')));
   const i=options.findIndex(c=>c.slots.length===(mode==='normal'?2:1));
   step('forgeArmor',{choice:i});assert.equal(s.pending.armorResolved,true);
   assert.equal(s.pending.returnDamage,mode==='normal'?3:0);assert.equal(s.pending.prevention,2);
   step('settle');assert.notEqual(s.stage,'forgeArmor');
  }
 }
});
