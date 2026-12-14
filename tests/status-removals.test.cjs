const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
const make=(heroes=[6,2])=>{c.heroes=heroes;return run(`(()=>{let i=0;return createMatch(()=>i++===0?6:1,{heroes,trackStatistics:true,random:()=>.37,rules:'jan2027'})})()`)};
function records(s){c.s=s;return plain(run('(()=>{const d=DTBridge.decodeRemovals(matchRemovalPacket(s));return d.rows.map(([holder,actor,reason,token,source,amount,count])=>[holder,actor,DTBridge.removalReasons[reason],d.names[token],d.names[source],amount,count]);})()'));}
const get=(rows,holder,why,token)=>rows.filter(r=>r[0]===holder&&r[2]===why&&r[3]===token).reduce((n,r)=>n+r[5],0);
test('every hero initialises an optional reason packet and uninstrumented old saves stay without coverage',()=>{
 for(let i=0;i<45;i++){c.s=make([i,(i+1)%45]);const r=records(c.s);assert.deepEqual(r,[]);}
 c.s=make();run("s.players.forEach(p=>delete p.matchRemovals)");assert.equal(run("matchRemovalPacket(s)"),undefined);
});
test('actual shared card paths record self/other removal, exact multi-token amounts, named causes and successful transfers',()=>{
 c.s=make();const next=run(`(()=>{const n=structuredClone(s),p=n.players[0],q=n.players[1];
 grantStatus(p,'smoke',1,0);grantStatus(p,'poison',2,1);grantStatus(p,'ninjutsu',2,0);grantStatus(q,'burn',1,1);
 applyCard(n,1,7,{target:0,status:'smoke'},()=>3,()=>.37,()=>{});
 applyCard(n,0,4,{target:0,status:'poison'},()=>3,()=>.37,()=>{});
 applyCard(n,0,1,{target:1,status:'burn'},()=>3,()=>.37,()=>{});
 applyCard(n,1,2,{target:0},()=>3,()=>.37,()=>{});
 return observeMatchTelemetry(s,n,{type:'playCard'});})()`);
 const r=records(next);
 assert.ok(r.some(x=>x[0]===0&&x[1]===1&&x[2]==='Deliberate removal'&&x[3]==='Smoke Bomb'&&x[4]==='Buh, Bye!'&&x[5]===1));
 assert.ok(r.some(x=>x[0]===0&&x[1]===0&&x[3]==='Poison'&&x[4]==='Get That Outta Here!'&&x[5]===1));
 assert.ok(r.some(x=>x[0]===1&&x[1]===0&&x[2]==='Transferred'&&x[3]==='Burn'&&x[5]===1));
 assert.equal(get(r,0,'Deliberate removal','Poison'),2);
 assert.equal(get(r,0,'Deliberate removal','Ninjutsu'),2);
 assert.equal(get(r,0,'Deliberate removal','Burn'),1);
 assert.equal(get(r,0,'Unclassified decrease','Smoke Bomb'),0);
});
test('natural resolution, natural expiry, distinct spend and explicit removal are not double-counted; no-op removal has no record',()=>{
 c.s=make();run("grantStatus(s.players[0],'delayedPoison',2);grantStatus(s.players[0],'hex');grantStatus(s.players[0],'evasive',2);grantStatus(s.players[0],'burn');");
 const prior=plain(c.s),next=run(`(()=>{const n=structuredClone(s),p=n.players[0];resolveTurnEndEffect(n,'hex');resolveTurnEndEffect(n,'delayedPoison');removeStatus(p,'evasive',undefined,'Spent');removeStatus(p,'burn',undefined,'Deliberate removal',0,'Cleanse');removeStatus(p,'burn',undefined,'Deliberate removal',0,'Cleanse');return observeMatchTelemetry(s,n,{type:'anything'});})()`);
 assert.deepEqual(plain(c.s),prior);
 const r=records(next);assert.equal(get(r,0,'Natural resolution','Delayed Poison'),2);assert.equal(get(r,0,'Natural expiry','Hex'),1);assert.equal(get(r,0,'Spent','Evasive'),1);assert.equal(get(r,0,'Deliberate removal','Burn'),1);assert.equal(r.filter(x=>x[2]==='Unclassified decrease').length,0);
});
test('unclassified observed decrease and unsuccessful transfer are not labelled deliberate or successful',()=>{
 c.s=make();run("grantStatus(s.players[0],'poison',2);grantStatus(s.players[1],'burn');grantStatus(s.players[0],'burn');");
 const n=run(`(()=>{const n=structuredClone(s);n.players[0].poison--;removalTransfer(n,1,'burn',0,'Transference!',()=>{removeStatus(n.players[1],'burn',undefined,'skip');grantStatus(n.players[0],'burn');});return observeMatchTelemetry(s,n,{type:'anything'});})()`);
 const r=records(n);assert.equal(get(r,0,'Unclassified decrease','Poison'),1);assert.equal(get(r,1,'Unclassified decrease','Burn'),1);assert.equal(get(r,1,'Transferred','Burn'),0);
});
test('special time bomb removal goes through actual card branch, and invalid tokens do not produce phantom counts',()=>{
 c.s=make();const n=run(`(()=>{const n=structuredClone(s);blackWidow.inflict(n,0,1);const id=n.players[0].timeBombTimers[0].id;applyCard(n,1,7,{target:0,status:'timeBomb',bombId:id},()=>3,()=>.37,()=>{});applyCard(n,1,7,{target:0,status:'timeBomb',bombId:id},()=>3,()=>.37,()=>{});return observeMatchTelemetry(s,n,{type:'playCard'});})()`);
 const r=records(n);assert.equal(get(r,0,'Deliberate removal','Time Bomb'),1);assert.equal(r[0][4],'Buh, Bye!');
});
test('Cleanse spends one Cleanse and deliberately removes the selected own token through a committed action',()=>{
 c.s=make([4,2]);run("s.stage='offence';grantStatus(s.players[0],'cleanse');grantStatus(s.players[0],'burn',1,1);");
 const before=plain(c.s),n=run("transition(s,{type:'useCleanse',status:'burn'},()=>3,()=>.37,true)");
 assert.equal(n.players[0].burn,false);assert.equal(n.players[0].cleanse,0);assert.deepEqual(plain(c.s),before);
 const r=records(n);assert.equal(get(r,0,'Spent','Cleanse'),1);assert.ok(r.some(x=>x[0]===0&&x[1]===0&&x[2]==='Deliberate removal'&&x[3]==='Burn'&&x[4]==='Cleanse'&&x[5]===1));
});
test('Regenerate flip does not count the converted side as a disappeared token, and an expiring one-side is recorded',()=>{
 c.s=make([20,0]);run("s.stage='upkeep';s.upkeepDamageOpen=true;s.players[0].regenerate=1;s.players[0].regenerate1=1;");
 const n=run("transition(s,{type:'checkRegenerate'},()=>3,()=>.37,true)");
 assert.equal(n.players[0].regenerate,0);assert.equal(n.players[0].regenerate1,1);
 const r=records(n);assert.equal(get(r,0,'Converted','Regenerate (2)'),1);assert.equal(get(r,0,'Natural resolution','Regenerate (1)'),1);assert.equal(get(r,0,'Natural resolution','Regenerate (2)'),0);
});

test('Storm gains twice, spends once and loses one to Transference; named outcomes and coverage are accurate',()=>{
 const makeWind=(old=false,gross=6,raging=false,foreign=false,mixed=false)=>{
  c.s=make([29,38]);
  return run(`(()=>{let n=structuredClone(s),seat=${foreign?0:1};n.players.forEach(p=>{p.hand=[];p.cp=5;if(${old})delete p.matchWindShearPrevention;});
   grantStatus(n.players[seat],'windShear');n=observeMatchTelemetry(s,n,{type:'anything'});
   n.active=1-seat;n.stage='damage';n.pending={name:'Hex Bolt',attack:true,grossDamage:${gross},abilityDamage:${gross},damage:${gross},prevention:0,returnDamage:0};
   if(${raging})n.players[seat].ragingWindsTurn=n.turn;
   if(${mixed}){n.pending.prevention=1;n.pending.mechanicFlat=[['Card','Not This Time!',1]];updateDamage(n.pending);}
   const step=(type,params={})=>{n=transition(n,{type,...params},()=>3,()=>.37,true)};
   step('settle');step('spendWindShear');if(!n.sideDamage)throw Error('Wind Shear not spent');
   step('resolveSideDamage');step('settle');if(n.response)step('passResponse');
   if(!${foreign}){const before=n;n=structuredClone(n);grantStatus(n.players[1],'windShear');n=observeMatchTelemetry(before,n,{type:'anything'});
   n.active=0;n.stage='main';n.response=null;n.pending=null;n.players[0].hand=[1];n.players[0].cp=5;
   const choice=cardChoices(n,0,1).findIndex(x=>x.target===1&&x.status==='windShear');
   if(choice<0)throw Error('No transfer choice');step('playCard',{id:1,choice});}
   return n;
  })()`);
 };
 const read=s=>{c.s=s;return plain(run(`(()=>{const d=DTBridge.decodeMechanics(matchMechanicsPacket(s));return {names:d.names,rows:d.rows.map(([seat,category,name,metric,amount])=>[seat,DTBridge.mechanicCategories[category],d.names[name],DTBridge.mechanicMetrics[metric],amount])};})()`));};
 const metric=(x,seat,name,k,category='Status effect')=>x.rows.find(r=>r[0]===seat&&r[1]===category&&r[2]===name&&r[3]===k)?.[4]??0;
 const s=makeWind(),r=records(s),m=read(s);
 assert.equal(metric(m,1,'Wind Shear','Observed increase'),2);
 assert.equal(metric(m,1,'Wind Shear','Shared grants'),2);
 assert.equal(metric(m,1,'Wind Shear','Confirmed spends'),1);
 assert.equal(metric(m,1,'Wind Shear','Observed decrease'),2);
 assert.equal(metric(m,0,'Wind Shear','Observed increase'),1);
 assert.equal(get(r,1,'Spent','Wind Shear'),1);
 assert.ok(r.some(x=>x[0]===1&&x[1]===0&&x[2]==='Transferred'&&x[3]==='Wind Shear'&&x[4]==='Transference!'&&x[5]===1));
 assert.equal(get(r,1,'Unclassified decrease','Wind Shear'),0);
 assert.equal(metric(m,1,'Wind Shear','Damage dealt'),2);
 assert.equal(metric(m,0,'Wind Shear','Damage received'),2);
 assert.equal(metric(m,1,'Wind Shear','Damage prevented'),2);
 assert.equal(metric(m,1,'Wind Shear','Prevention (nominal)'),2);
 assert.ok(m.names.includes('Coverage: Wind Shear prevention v1'));
 const legacy=read(makeWind(true));
 assert.ok(!legacy.names.includes('Coverage: Wind Shear prevention v1'));
 assert.equal(metric(legacy,1,'Wind Shear','Damage dealt'),2);
 assert.equal(metric(legacy,1,'Wind Shear','Damage prevented'),0);
 const strong=read(makeWind(false,1,true));
 assert.equal(metric(strong,1,'Wind Shear','Prevention (nominal)'),4);
 assert.equal(metric(strong,1,'Wind Shear','Damage prevented'),1);
 assert.equal(metric(strong,1,'Wind Shear','Damage dealt'),4);
 const foreign=read(makeWind(false,6,false,true));
 assert.equal(metric(foreign,0,'Wind Shear','Damage dealt'),2);
 assert.equal(metric(foreign,0,'Wind Shear','Damage prevented'),2);
 const mixed=read(makeWind(false,6,false,false,true));
 assert.equal(metric(mixed,1,'Wind Shear','Prevention (nominal)'),2);
 assert.equal(metric(mixed,1,'Wind Shear','Damage prevented'),0);
 assert.equal(metric(mixed,1,'Flat prevention','Damage prevented','Mixed / unclassified'),3);
});
