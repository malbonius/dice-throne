const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
function make(heroes,setup='',old=false,rules='jan2027'){
 c.heroes=heroes;c.rules=rules;c.old=old;
 return run(`(()=>{let i=0;const s=createMatch(()=>i++===0?6:1,{heroes,trackStatistics:true,random:()=>.37,rules});s.active=0;s.stage='damage';s.players.forEach(p=>{p.hand=[];p.cp=5;if(old)delete p.matchTokenOutcomeAudit;});s.pending={name:'Smack',attack:true,grossDamage:6,abilityDamage:6,damage:6,prevention:0,returnDamage:0,defenceStarted:true};${setup};return s;})()`);
}
const step=(s,type,params={},dice=[3])=>{c.s=s;c.a={type,...params};c.faces=dice;return run('(()=>{let i=0;return transition(s,a,()=>faces[Math.min(i++,faces.length-1)],()=>.37,true)})()')};
const setup=(s,code)=>{c.s=s;return run(`(()=>{${code};return s;})()`)};
const settle=s=>{for(let i=0;i<8;i++){if(s.stage!=='damage'&&!s.response)return s;s=step(s,s.response?'passResponse':'settle');}throw Error('Damage did not settle: '+s.stage)};
function packet(s){c.s=s;return plain(run('(()=>{const d=DTBridge.decodeMechanics(matchMechanicsPacket(s));return {names:d.names,rows:d.rows.map(([seat,category,name,metric,amount,count])=>[seat,DTBridge.mechanicCategories[category],d.names[name],DTBridge.mechanicMetrics[metric],amount,count])};})()'))}
const metric=(s,seat,name,k,category='Status effect')=>packet(s).rows.find(r=>r[0]===seat&&r[1]===category&&r[2]===name&&r[3]===k)?.[4]??0;
function check(s,seat,name,k,amount,category){assert.equal(metric(s,seat,name,k,category),amount,`${name}: ${k}, ${s.stage}`)}
function defensive(s,type,params={},dice=[3]){
 s=step(s,'settle');assert.ok(s.response&&s.response.seat===1,'defensive response '+type);return step(s,type,params,dice);
}
test('direct Vibranium Suit and Shadows prevention is named and capped; old games keep old coverage',()=>{
 let s=make([0,24],"s.pending.grossDamage=2;s.pending.damage=2;grantStatus(s.players[1],'vibraniumSuit')");
 s=defensive(s,'spendVibraniumSuit');s=settle(s);check(s,1,'Vibranium Suit','Prevention (nominal)',3);check(s,1,'Vibranium Suit','Damage prevented',2);
 assert.ok(packet(s).names.includes('Coverage: token outcome audit v1'));
 s=make([0,3],"grantStatus(s.players[1],'shadows')");s=settle(s);check(s,1,'Shadows','Damage prevented',6);
 s=make([0,24],"grantStatus(s.players[1],'vibraniumSuit')",true);s=defensive(s,'spendVibraniumSuit');s=settle(s);check(s,1,'Vibranium Suit','Damage prevented',0);assert.ok(!packet(s).names.includes('Coverage: token outcome audit v1'));
});
test('Force Field prevents half of an attack, return, isolated and upkeep damage; Protect plus Force Field stays pooled',()=>{
 for(const kind of ['attack','return','side','upkeep']){
  let s=make([35,0],`grantStatus(s.players[0],'forceField');grantStatus(s.players[0],'acuity');${kind==='return'?"s.pending.returnDamage=5":kind==='side'?"startSideDamage(s,0,5,'Wind Shear',false,{keepPending:true},1)":kind==='upkeep'?"s.stage='upkeep';s.pending=null;s.upkeepDamageOpen=true;queueUpkeepDamage(s,0,'Poison',5,1)":""}`);
  c.s=s;const i=run(`jeanGrey.fieldChoices(s,0).findIndex(x=>x.kind==='${kind}'&&x.key==='acuity')`);assert.ok(i>=0,kind);
  s=step(s,'spendForceField',{choice:i});
  if(kind==='side')s=step(s,'resolveSideDamage');else if(kind==='upkeep')s=setup(s,'finishUpkeep(s,()=>3,()=>.37)');else s=settle(s);
  check(s,kind==='attack'?1:0,'Force Field','Damage prevented',3);
 }
 let s=make([35,0],"grantStatus(s.players[0],'forceField');grantStatus(s.players[0],'acuity');s.pending.protect=1;s.pending.mechanicProtect=1;updateDamage(s.pending)");
 c.s=s;const i=run("jeanGrey.fieldChoices(s,0).findIndex(x=>x.kind==='attack')");s=step(s,'spendForceField',{choice:i});s=settle(s);check(s,1,'Force Field','Damage prevented',0);check(s,1,'Protect','Damage prevented',0);
});
test('Skyward return tokens accumulate, doubled card contribution is separate, and mixed prevention remains pooled',()=>{
 let s=make([0,37],"grantStatus(s.players[1],'skyward',2)");
 s=defensive(s,'spendSkyward',{},[6,1]);s=step(s,'resolveRogueRoll');if(s.response)s=step(s,'passResponse');assert.equal(s.pending.returnDamage,3);
 s=defensive(s,'spendSkyward',{},[6,1]);s=step(s,'resolveRogueRoll');if(s.response)s=step(s,'passResponse');assert.equal(s.pending.returnDamage,6);
 s=settle(s);check(s,1,'Skyward','Damage dealt',6);check(s,0,'Skyward','Damage received',6);check(s,1,'Skyward','Confirmed spends',2);
 s=make([0,37],"grantStatus(s.players[1],'skyward')");s=defensive(s,'spendSkyward',{},[3,3]);s=step(s,'resolveRogueRoll');if(s.response)s=step(s,'passResponse');s=settle(s);check(s,1,'Skyward','Damage prevented',4);
 s=make([0,37],"grantStatus(s.players[1],'skyward')");s=defensive(s,'spendSkyward',{},[6,1]);s=step(s,'resolveRogueRoll');if(s.response)s=step(s,'passResponse');s=setup(s,"s.players[1].hand=[31]");s=step(s,'settle');s=step(s,'playCard',{seat:1,id:31,choice:0});s=settle(s);check(s,1,'Skyward','Damage dealt',3);check(s,1,'Cloudy!','Damage dealt',3,'Card');
});
test('direct potion spends, Flame Blast, Crackle, Ionic Energy, Blood Power, Reload and Cosmic Ray record nominal outcomes',()=>{
 for(const [id,code,type,params,name,amount] of [
  [35,"s.players[0].darkPhoenix=true;grantStatus(s.players[0],'flameBlast',3)",'spendFlameBlast',{choice:1},'Flame Blast',4],
  [29,"grantStatus(s.players[0],'crackle',2);grantStatus(s.players[0],'conjure')",'spendCrackle',{},'Crackle',2],
  [37,"grantStatus(s.players[0],'ionicEnergy2')",'spendIonic',{status:'ionicEnergy2'},'Ionic Energy (2)',2],
  [11,"grantStatus(s.players[0],'bloodPower')",'bloodPower',{choice:0},'Blood Power',3],
  [40,"s.stage='alchemistPotions';s.pending.alchemist={slot:'Transmute'};s.alchemistSpend={seat:0,defensive:false,slot:'Transmute',extra:0};alchemist.attach(s,0,{key:'punchify',slot:'Transmute',index:0})",'spendPotion',{choice:0},'Punchify',2]
 ]){
  let s=make([id,0],code);s=step(s,type,params);check(s,0,name,'Bonus damage (nominal)',amount);
 }
 let s=make([12,0],"grantStatus(s.players[0],'reload')");s=step(s,'spendReload',{},[6]);s=step(s,'resolveReload');check(s,0,'Reload','Bonus damage (nominal)',3);
 s=make([26,0],"s.cosmicRayRoll={seat:0,dice:[2,5],resume:'damage'};s.stage='cosmicRayRoll'");s=step(s,'chooseCosmicRay',{index:1});check(s,0,'Cosmic Ray','Bonus damage (nominal)',5);
 s=make([40,0],"s.players[0].hp=40;s.stage='alchemistPotions';s.pending.alchemist={slot:'Transmute'};s.alchemistSpend={seat:0,defensive:false,slot:'Transmute',extra:0};alchemist.attach(s,0,{key:'cleansitude',slot:'Transmute',index:0})");s=step(s,'spendPotion',{choice:0});check(s,0,'Cleansitude','Health restored',1);check(s,0,'Cleansitude','Confirmed spends',1);
 s=make([0,40],"s.stage='alchemistPotions';s.pending.alchemist={slot:'defence'};s.alchemistSpend={seat:1,defensive:true,slot:'defence',extra:0};alchemist.attach(s,1,{key:'bolsterate',slot:'defence',index:0})");s=step(s,'spendPotion',{choice:0});s=step(s,'finishAlchemistPotions');s=settle(s);check(s,1,'Bolsterate','Damage prevented',2);
});
test('Sun Marked healing, Nanite detonation and Dreadful damage have canonical status names',()=>{
 let s=make([23,0],"s.players[0].hp=40;grantStatus(s.players[1],'sunMarked');s.stage='sunMarked';s.pending.sunMarkedResume='damage'");s=step(s,'resolveSunMarked');check(s,0,'Sun Marked','Health restored',2);check(s,0,'Charged Gem','Health restored',0);
 s=make([9,0],"s.stage='upkeep';s.pending=null;s.upkeepDamageOpen=true;grantStatus(s.players[1],'nanite',2,0);artificer.detonate(s).forEach((n,t)=>queueUpkeepDamage(s,t,'Nanobot',n,0));finishUpkeep(s,()=>3,()=>.37)");assert.ok(metric(s,0,'Nanite','Damage dealt')>0);check(s,0,'Nanobot','Damage dealt',0,'Hero mechanic');
 s=make([16,0],"startSideDamage(s,1,3,'Terrorize',false,{},0)");s=step(s,'resolveSideDamage');check(s,0,'Dreadful','Damage dealt',3);
});

test('RPS on attack and defence records the actual chosen outcome only once',()=>{
 const win=s=>{s=step(s,'deadpoolRpsPick',{status:'rock'});s=step(s,'deadpoolRpsPick',{status:'scissors'});return step(s,'deadpoolRpsReveal');};
 let s=make([44,0],"grantStatus(s.players[0],'rps')");s=step(s,'spendRps');s=win(s);check(s,0,'RPS','Bonus damage (nominal)',3);check(s,0,'RPS','Confirmed spends',1);s=settle(s);check(s,0,'RPS','Damage dealt',0);
 s=make([0,44],"grantStatus(s.players[1],'rps')");s=defensive(s,'spendRps');s=win(s);s=settle(s);check(s,1,'RPS','Damage prevented',2);check(s,1,'RPS','Prevention (nominal)',2);
});
test('dynamic bonus records follow final committed modifiers rather than a removed token',()=>{
 let s=make([0,0],"s.pending.targetBonus=true;s.pending.grossDamage=8;s.pending.damage=8;grantStatus(s.players[1],'targeted')");
 s=setup(s,"removeMatchStatus(s,1,'targeted',undefined,0,'Buh, Bye!')");s=settle(s);check(s,0,'Targeted','Bonus damage (nominal)',0);
 s=make([0,0],"s.pending.targetBonus=true;s.pending.grossDamage=8;s.pending.damage=8;grantStatus(s.players[1],'targeted')");s=settle(s);check(s,0,'Targeted','Bonus damage (nominal)',2);check(s,0,'Targeted','Damage dealt',0);
 s=make([42,0],"grantStatus(s.players[0],'strengthMountain',2);mysticBrawler.refresh(s)");s=settle(s);check(s,0,'Strength of the Mountain','Bonus damage (nominal)',2);
});
test('Bag of Tricks and Disruption preserve the known damage owner through upkeep',()=>{
 let s=make([0,28],"s.stage='upkeep';s.pending=null;s.upkeepDamageOpen=true;loki.give(s,0,1);");s=step(s,'rollTrickBag',{index:1},[3]);s=step(s,'resolveTrickBag');if(s.response)s=step(s,'passResponse');
 s=step(s,'chooseTrickBag',{status:'damage'});s=setup(s,'finishUpkeep(s,()=>3,()=>.37)');check(s,1,'Bag of Tricks','Damage dealt',2);check(s,0,'Bag of Tricks','Damage received',2);
 s=make([0,33],"s.stage='upkeep';s.pending=null;s.upkeepDamageOpen=true;grantStatus(s.players[0],'disruption',1,1)");
 s=step(s,'gambitTakeDisruption');s=setup(s,'finishUpkeep(s,()=>3,()=>.37)');check(s,1,'Disruption','Damage dealt',2);check(s,0,'Disruption','Damage received',2);
});
test('a same-action token replacement still records the explicit spend without duplicating an existing spend count',()=>{
 let s=make([37,0],"grantStatus(s.players[0],'ionicEnergy2')");s=step(s,'spendIonic',{status:'ionicEnergy2'});check(s,0,'Ionic Energy (2)','Confirmed spends',1);
 s=make([39,0],"grantStatus(s.players[0],'rage',3)");c.s=s;s=run("(()=>{const n=structuredClone(s),p=n.players[0];removalCapture(p,'rage',()=>{p.rage--;},'Spent');grantStatus(p,'rage');return observeMatchTelemetry(s,n,{type:'spendRage'});})()");check(s,0,'Rage','Confirmed spends',1);
});

test('a card requiring a token remains a card outcome, not a duplicated token outcome',()=>{
 let s=make([0,31],"grantStatus(s.players[1],'electrokinesis',2);s.players[1].hand=[29]");
 s=step(s,'settle');s=step(s,'playCard',{id:29,seat:1,choice:0});s=settle(s);
 check(s,1,'Invulnerability!','Damage prevented',6,'Card');check(s,1,'Electrokinesis','Damage prevented',0);check(s,1,'Electrokinesis','Confirmed spends',2);
});

test('Chi and Retribution record nominal contributions without double-counting settled damage',()=>{
 let s=make([0,4],"grantStatus(s.players[1],'chi',3)");s=defensive(s,'preventChi',{amount:3});s=settle(s);check(s,1,'Chi','Prevention (nominal)',3);check(s,1,'Chi','Damage prevented',3);
 s=make([0,5],"grantStatus(s.players[1],'retribution')");s=defensive(s,'retribution');s=settle(s);check(s,1,'Retribution','Bonus damage (nominal)',3);check(s,1,'Retribution','Damage dealt',3);
});

function reductions(s){c.s=s;return plain(run("(()=>{const p=matchReductionPacket(s);return p&&DTBridge.decodeReductions(p).map(([seat,k,n,count])=>[seat,DTBridge.reductionKinds[k],n,count])})()")??null)}
test('Wither, spent Shame and Decrep-ify are recorded once at real attack settlement, not prevention',()=>{
 for(const rules of ['classic','jan2027']){
  c.rules=rules;
  let s=run("(()=>{let i=0;const s=createMatch(()=>i++===0?6:1,{heroes:[0,13],trackStatistics:true,random:()=>.37,rules});s.players.forEach(p=>{p.hand=[];p.cp=0});grantStatus(s.players[0],'wither',2,1);grantStatus(s.players[0],'shame',2,1);grantStatus(s.players[0],'decrepify',1,1);return s;})()");
  s=step(s,'begin');s=step(s,'roll',{},[1,1,1,1,1]);s=step(s,'declare',{ability:'Smack'});s=step(s,'accept');
  assert.equal(s.pending.shameReduction,2);assert.equal(s.players[0].shame,0);assert.deepEqual(reductions(s),[]);
  s=step(s,'resolveTarget');assert.equal(s.pending.damage,3);assert.deepEqual(reductions(s),[]);
  if(s.stage==='defence')s=step(s,'skipDefence');
  const before=plain(s);let next=settle(s);assert.deepEqual(plain(s),before,'preview leaves original state unchanged');
  assert.deepEqual(reductions(next),[[0,'Wither',2,1],[0,'Shame',2,1],[0,'Decrep-ify',1,1]]);
  assert.equal(next.players[1].hp,47);assert.equal(next.players[1].matchTelemetry.prevented,0);
  next=step(next,'settle');assert.deepEqual(reductions(next),[[0,'Wither',2,1],[0,'Shame',2,1],[0,'Decrep-ify',1,1]]);
 }
});
test('reduction cap, simultaneous effects, collateral and prevention remain mathematically separate',()=>{
 const cases=[
  ["s.pending.grossDamage=1;s.pending.witherReduction=2",[[0,'Wither',1,1]],0,0],
  ["s.pending.grossDamage=3;s.pending.witherReduction=2;s.pending.shameReduction=2;s.pending.decrepReduction=1",[[0,'Combined reductions',3,1]],0,0],
  ["s.pending.grossDamage=6;s.pending.witherReduction=2;s.pending.shameReduction=1;s.pending.decrepReduction=1;s.pending.prevention=1",[[0,'Wither',2,1],[0,'Shame',1,1],[0,'Decrep-ify',1,1]],1,1],
  ["s.pending.grossDamage=4;s.pending.collateral=2;s.pending.witherReduction=2;s.pending.shameReduction=2",[[0,'Combined reductions',2,1]],2,0]
 ];
 for(const [code,expected,damage,prevented] of cases){
  let s=make([0,13],code+';updateDamage(s.pending)');s=settle(s);assert.deepEqual(reductions(s),expected);
  assert.equal(s.players[1].hp,50-damage);assert.equal(s.players[1].matchTelemetry.prevented,prevented);
 }
 let s=make([0,13],"s.pending.witherReduction=2;updateDamage(s.pending);delete s.matchReductions");s=settle(s);assert.equal(reductions(s),null);
 s=make([0,13]);s=settle(s);assert.deepEqual(reductions(s),[]);
});
