const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
function make(hero,track=true){c.hero=hero;c.track=track;return run("(()=>{let i=0;const s=createMatch(()=>i++===0?6:1,{heroes:[0,hero],trackStatistics:track,random:()=>.37,rules:'jan2027'});s.players.forEach(p=>{p.hand=[];p.cp=5});return s;})()")}
const setup=(s,code)=>{c.s=s;return run('(()=>{'+code+';return s;})()')};
const step=(s,type,params={},dice=[3])=>{c.s=s;c.a={type,...params};c.faces=dice;return run('(()=>{let i=0;return transition(s,a,()=>faces[Math.min(i++,faces.length-1)],()=>.37,true)})()')};
const packet=s=>{c.s=s;return plain(run("(()=>{const p=matchDefencePacket(s);if(!p)return null;const d=DTBridge.decodeDefences(p,s.players.map(p=>DTBridge.ids[p.hero]));return d.rows.map(([seat,form,name,...vals])=>({seat,form,name:d.names[name],...Object.fromEntries(DTBridge.defenceMetrics.map((k,i)=>[k,vals[i]]))}));})()"))};
const hit=(s,extra='')=>setup(s,"s.active=0;s.stage='defence';s.response=null;s.pending={name:'Smack',attack:true,grossDamage:8,abilityDamage:8,damage:8,returnDamage:0,prevention:0};s.players.forEach(p=>p.hand=[]);"+extra);
const pass=s=>{for(let i=0;i<10&&s.response;i++)s=step(s,'passResponse');return s};
const defend=(s,faces,params={})=>{let next=pass(step(s,'defend',params,faces));if(next.stage==='defenceResponse')next=pass(step(next,'resolveDefence'));return next};
const settle=s=>{let n=step(s,'settle');for(let i=0;i<5&&n.response;i++)n=step(n,'passResponse');return n};

test('Druid defence in all forms is attributed to the form at roll start and settled without adding other effects',()=>{
 let s=make(20);
 for(const [form,faces] of [['druid',[1,4]],['bear',[1,1,4,6]],['cat',[4,6]]]){
  s=hit(s,"setBoardForm(s,1,'druidForm','"+form+"')");
  const old=plain(s);s=defend(s,faces);assert.equal(s.stage,'damage',form);
  const prior=packet(s).find(r=>r.form===['druid','bear','cat'].indexOf(form)+1);
  assert.equal(prior['Rolls started'],1);assert.equal(prior['Defences resolved'],1);assert.equal(prior['Attacks settled'],0);
  assert.equal(old.matchDefences.rows.length,form==='druid'?0:form==='bear'?1:2);
  // Other effects cannot inflate the defence's return or prevention.
  if(form==='bear')s=setup(s,"s.pending.returnDamage+=2;s.pending.prevention+=1;s.pending.returnPrevention=1;updateDamage(s.pending);gainCP(s.players[1],2)");
  s=settle(s);
 }
 const rows=packet(s);
 assert.deepEqual(rows.map(r=>[r.form,r.name,r['Rolls started'],r['Defences resolved'],r['Attacks settled'],r['Return damage generated'],r['Return damage dealt'],r['Damage prevented'],r['CP gained'],r['No recorded outcome']]),[
  [1,'Thick Hide',1,1,1,1,1,0,0,0],
  [2,'Thick Hide',1,1,1,2,2,2,0,0],
  [3,'Thick Hide',1,1,1,0,0,0,0,1]
 ]);
 assert.equal(s.players[1].matchTelemetry.defenceAttempts,3);
 assert.equal(s.players[1].matchTelemetry.prevented,3);
});

test('actual cap and other avoidance apply to the settled defence, not to generated return damage',()=>{
 let s=hit(make(20),"setBoardForm(s,1,'druidForm','bear');s.pending.grossDamage=2;updateDamage(s.pending)");
 s=defend(s,[1,4,5,6]);s=setup(s,"s.pending.returnEvaded=true");s=settle(s);
 assert.deepEqual(packet(s).map(r=>[r['Return damage generated'],r['Return damage dealt'],r['Damage prevented']]),[[1,0,2]]);
 s=hit(s,"s.players[1].druidForm='bear'");s=defend(s,[4,5,6,6]);s=setup(s,"s.pending.evaded=true;updateDamage(s.pending)");s=settle(s);
 const r=packet(s)[0];assert.equal(r['Damage prevented'],2);assert.equal(r['No recorded outcome'],1);
});

test('upgraded defence and effective healing are separate; reroll and skipping do not count twice',()=>{
 let s=hit(make(0),"s.players[1].hp=55");
 s=defend(s,[4,4,4]);s=settle(s);
 s=hit(s,"s.players[1].hp=59;s.players[1].upgrades.defence=27");
 // Use the real Thick Skin II upgrade card from the hero catalogue.
 // Card IDs are upgrade slots in the built catalogue, so select by cardInfo.
 s=setup(s,"s.players[1].upgrades.defence=Array.from({length:40},(_,i)=>i+1).find(i=>cardInfo(0,i)?.name==='Thick Skin II')");
 assert.ok(s.players[1].upgrades.defence);
 s=defend(s,[4,4,4]);s=settle(s);
 const rows=packet(s);assert.equal(rows.length,2);assert.equal(rows[0].name,'Thick Skin');assert.equal(rows[1].name,'Thick Skin II');assert.equal(rows[1]['Health restored'],1);
 s=hit(s);s=step(s,'skipDefence');assert.deepEqual(packet(s),rows);
 // Initial roll and replacement dice remain a single defence.
 s=hit(make(6));s=step(s,'defend',{},[1,1,2,2]);assert.equal(s.stage,'defenceResponse');
 if(s.pending.ninjaDefenceRerolls)s=step(s,'abilityReroll',{indices:[0]},[5]);
 s=step(s,'resolveDefence');s=settle(s);
 assert.equal(packet(s)[0]['Rolls started'],1);assert.equal(packet(s)[0]['Defences resolved'],1);
});

test('Gunslinger contest choice and defence-only CP, cards and status gains are captured',()=>{
 let s=hit(make(12));s=step(s,'defend',{},[6,1]);assert.equal(s.stage,'gunContest');
 s=step(s,'resolveGunContest');assert.equal(s.stage,'gunDuelChoice');
 s=step(s,'chooseDuel',{choice:0});s=settle(s);let r=packet(s)[0];assert.equal(r['Return damage dealt'],3);assert.equal(r['Defences resolved'],1);
 s=hit(make(5));s=defend(s,[6,6,6]);s=settle(s);r=packet(s)[0];assert.ok(r['CP gained']>0);
 s=hit(make(28));s=defend(s,[5]);r=packet(s)[0];assert.equal(r['Cards drawn'],1);assert.equal(r['Defences resolved'],1);
});

test('all 45 heroes produce valid coverage and defence starts without affecting untracked saves',()=>{
 for(let hero=0;hero<45;hero++){
  let s=make(hero);assert.deepEqual(packet(s),[]);
  s=hit(s);
  const old=plain(s),n=step(s,'defend',{},[3,4,5,6]);assert.deepEqual(plain(s),old);
  const rows=packet(n);assert.equal(rows.length,1,'hero '+hero);assert.equal(rows[0]['Rolls started'],1);
  if(n.stage==='defenceResponse'){let resolved=step(n,'resolveDefence');for(let i=0;i<10&&resolved.response;i++)resolved=step(resolved,'passResponse');assert.equal(packet(resolved)[0]['Defences resolved'],1,'hero '+hero);}
 }
 let s=hit(make(20,false));assert.equal(packet(defend(s,[1,4])),null);
 s=hit(make(20));delete s.matchDefences;assert.equal(packet(defend(s,[1,4])),null);
});

test('Masterwork credits only the doubling bonus, not independent armour activation',()=>{
 let s=hit(make(22),"s.players[1].armor={helm:2,shield:2}");
 s=defend(s,[6]);assert.equal(s.stage,'forgeMasterwork');
 c.s=s;const choice=run("forgemaster.armorChoices(s,true).findIndex(x=>x.doubled.length===2)");
 assert.ok(choice>=0);s=pass(step(s,'forgeMasterwork',{choice}));s=settle(s);
 const r=packet(s)[0];assert.equal(r['Return damage generated'],2);assert.equal(r['Return damage dealt'],2);assert.equal(r['Damage prevented'],2);
 assert.equal(s.players[1].matchTelemetry.prevented,4);
});

test('half-damage defence and status-producing defensive ability have distinct captured outcomes',()=>{
 let s=hit(make(1));s=defend(s,[4,4,4]);s=settle(s);
 assert.equal(packet(s)[0]['Damage prevented'],4);
 s=hit(make(3));s=defend(s,[6,6,6],{defence:'shadowDefence'});s=settle(s);
 assert.ok(packet(s)[0]['Own status gains']>0);
});

test('positive prevention frequency counts settlements rather than prevention amount, and older saves remain uncovered',()=>{
 let s=hit(make(20),"setBoardForm(s,1,'druidForm','bear')");
 s=settle(defend(s,[1,1,4,6])); // two damage prevented
 s=hit(s,"setBoardForm(s,1,'druidForm','bear')");
 s=defend(s,[4,5,6,6]);s=setup(s,"s.pending.evaded=true;updateDamage(s.pending)");s=settle(s);
 c.s=s;const freq=plain(run("(()=>{const d=matchDefencePacket(s),h=s.players.map(p=>DTBridge.ids[p.hero]);return DTBridge.decodeDefenceFrequency(matchDefenceFrequencyPacket(s,d),d,h)})()"));
 assert.deepEqual(freq,[[1,2,0,1]]);assert.equal(packet(s)[0]['Attacks settled'],2);assert.equal(packet(s)[0]['Damage prevented'],2);
 const legacy=plain(s);delete legacy.matchDefences.frequency;c.s=legacy;
 assert.equal(run('matchDefenceFrequencyPacket(s,matchDefencePacket(s))'),undefined);
});
