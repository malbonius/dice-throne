const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
const make=(heroes=[0,1])=>{c.heroes=heroes;return run(`(()=>{let i=0;return createMatch(()=>i++===0?6:1,{heroes,trackStatistics:true,random:()=>.37})})()`)};
const decode=s=>{c.s=s;return plain(run('DTBridge.decodeDetail(matchDetailPacket(s))'))};
test('every hero records main natural rolls and same-face rerolls without affecting die values',()=>{
 for(let hero=0;hero<45;hero++){
  c.s=make([hero,(hero+1)%45]);c.s.stage='offence';c.s.dice=[];c.s.held=[];c.s.attempts=0;
  const first=run(`transition(s,{type:'roll'},()=>2,()=>.37,true)`);
  assert.equal(first.dice.length,5,hero);const a=decode(first);
  assert.equal(a.dice.filter(x=>x[1]===0).length,5,hero);
  c.s=first;const second=run(`transition(s,{type:'roll'},()=>2,()=>.37,true)`);
  const b=decode(second);assert.equal(b.dice.filter(x=>x[1]===1).length,5,hero);
  assert.ok(b.dice.filter(x=>x[1]===1).every(x=>x[4]===2&&x[5]===2),hero);
 }
});
test('supplementary batch owners, reactive rerolls, deterministic modifications, abandoned transitions and replay',()=>{
 c.s=make();const original=plain(c.s);
 const next=run(`(()=>{const s2=structuredClone(s),r=detailRoller(s,{type:'playCard',id:11},()=>5),dice=rollBatch(r.roll,2,[0,1],{token:'alpha',seat:0});const ctx={dice,owners:[0,1]};dice[1]=rerollDie(r.roll,dice,1,false,detailDieMeta(ctx,1,0,'Reactive'));dice[0]=detailChange(r.roll,ctx,0,2,1,'Change');r.commit(s2);return s2;})()`);
 const d=decode(next);assert.deepEqual(d.dice.map(x=>x.slice(1,7)),[[3,0,0,0,5,1],[3,1,0,0,5,2],[4,1,0,5,5,2],[5,0,1,5,2,1]]);
 assert.equal(d.sources[d.dice[3][7]],'Change'); // exact old and new faces
 // A discarded preview does not append to the earlier save.
 c.s=original;assert.equal(run('s.telemetryDetail.dice.length'),0);
 c.s=plain(next);const before=plain(c.s);run(`(()=>{const r=detailRoller(s,{type:'roll'},()=>6);detailSingle(r.roll,0,'Abandoned');r.commit(s)})()`);assert.deepEqual(plain(c.s),before);
});
test('actual card movement, known side damage, mitigated mixed return, status source uncertainty',()=>{
 c.s=make();const a=run(`(()=>{const p=s.players[0];gainCP(p,2);setTrackedCP(p,p.cp-1,'dice','Tithe');setTrackedCP(p,p.cp-1,undefined,'Forced effect');drawCards(p,2,()=>.37);const id=p.hand[0];discardRandom(p,()=>0);
  grantStatus(s.players[1],'poison',1,0);grantStatus(s.players[1],'poison',1,1);
  detailCombinedDamage(s,0,'return','Combined return damage',8,4,4,[['Defence',1,5],['Recoil',0,3]]);
  startSideDamage(s,1,8,'Known source',false,{},0);s.sideDamage.prevention=3;
  return transition(s,{type:'resolveSideDamage'},()=>3,()=>.37,true);})()`);
 const d=decode(a);assert.equal(a.players[1].hp,45);assert.equal(d.cards.filter(x=>x[1]===0).reduce((n,x)=>n+x[3],0),2);
 assert.equal(d.cards.filter(x=>x[1]===3).reduce((n,x)=>n+x[3],0),1);
 assert.ok(d.cards.every(x=>typeof d.sources[x[4]]==='string'));
 const mixed=d.damage.find(x=>d.sources[x[3]]==='Combined return damage');assert.deepEqual(mixed.slice(0,3),[0,2,1]);assert.deepEqual(mixed.slice(4),[8,4,4,1]);
 const side=d.damage.find(x=>d.sources[x[3]]==='Known source');assert.deepEqual(side.slice(0,3),[1,0,2]);assert.deepEqual(side.slice(4),[8,5,5,1]);
 assert.equal(d.components.length,2);assert.ok(d.cp.some(([seat,kind,source,amount])=>seat===0&&kind===2&&amount===1&&d.sources[source]==='Tithe'));assert.ok(d.cp.some(([seat,kind,source,amount])=>seat===0&&kind===4&&amount===1));assert.equal(a.players[1].matchDamageOrigins.poison,2);
});
test('a new detailed match round-trips, a pre-update match stays summary-only, and long traces are never truncated',()=>{
 c.s=make();
 const d=run(`(()=>{for(let i=0;i<2200;i++)s.telemetryDetail.dice.push([Math.floor(i/30)+1,3,0,0,0,i%6+1,1,detailSource(s.telemetryDetail,'Long effect')]);return matchDetailPacket(s)})()`);
 c.d=d;assert.equal(run('DTBridge.decodeDetail(d).dice.length'),2200);assert.ok(d.dice.length>8192);
 const old=plain(c.s);delete old.telemetryDetail;for(const p of old.players){delete p.matchCardDetail;delete p.matchDamageOrigins;}
 c.s=old;assert.equal(run('matchDetailPacket(s)'),undefined);
});
test('achievement peaks record settled pools and attributed damage once across turns and save reloads',()=>{
 c.s=make();
 const first=run(`(()=>{
  const next=structuredClone(s);
  detailDamage(next,1,'primary','Attack',0,12,8,8);
  logDamageTotal(next,1,'Attack',12,8);
  startSideDamage(next,1,7,'Known side damage',false,{},0);
  next.sideDamage.prevention=2;
  return transition(next,{type:'resolveSideDamage'},()=>3,()=>.37,true);
 })()`);
 assert.deepEqual(plain(c.s.matchAchievementPeaks.players[0].turnDamage),[0,0]);
 c.s=plain(first);
 const result=run(`(()=>{
  s.turn++;
  detailCombinedDamage(s,0,'return','Mixed return and recoil',9,9,9,[['Defence',1,5],['Recoil',0,4]]);
  detailCombinedDamage(s,0,'return','Mitigated mixed return',13,8,8,[['Defence',1,10],['Recoil',0,3]]);
  detailDamage(s,1,'healthTransfer','Health steal',0,17,17,17);
  detailDamage(s,1,'primary','Another attack',0,10,10,10);
  return DTBridge.validateAchievementPeaks({v:1,players:s.matchAchievementPeaks.players});
 })()`);
 assert.deepEqual(plain(result.players),[
  {turnDamage:[13,1],prevention:[0,0],returned:[0,0]},
  {turnDamage:[5,2],prevention:[4,1],returned:[5,2]}
 ]);
 delete c.s.matchAchievementPeaks;
 run("detailDamage(s,1,'side','Legacy damage',0,3,3,3)");
 assert.equal(c.s.matchAchievementPeaks,undefined);
});

test('healing records add actual restored Health within a turn and survive reload',()=>{
 c.s=make([7,0]);
 c.s.stage='main1';
 c.s.players[0].hp=55;
 const heal=()=>run(`(()=>{
  const cast=transition(s,{type:'wellspring',seat:0},()=>6,()=>.37,true);
  return transition(cast,{type:'finishCardRoll'},()=>6,()=>.37,true);
 })()`);
 c.s.players[0].wellspring=true;
 const first=heal();
 assert.equal(first.players[0].hp,58);
 assert.equal(c.s.players[0].matchHealing.total,0);
 c.s=plain(first);
 c.s.players[0].wellspring=true;
 const second=heal();
 assert.equal(second.players[0].hp,60);
 assert.deepEqual(plain(second.players[0].matchHealing.peak),[5,1]);
 c.s=plain(second);
 const later=run(`(()=>{
  s.turn=3;
  s.players[0].hp=50;
  s.players[0].wellspring=true;
  return transition(transition(s,{type:'wellspring',seat:0},()=>6,()=>.37,true),
   {type:'finishCardRoll'},()=>6,()=>.37,true);
 })()`);
 c.s=plain(later);
 c.s.players[1].hp=0;
 const packet=run(`(()=>{
  const next=structuredClone(s);
  setTrackedHealth(next.players[0],55,'Health transfer','Health steal');
  setTrackedHealth(next.players[1],5,'Hero mechanic','Resurrect');
  return DTBridge.validateAchievementPeaks(matchAchievementPacket(observeMatchTelemetry(s,next,{type:'settle'})));
 })()`);
 assert.deepEqual(plain(packet.players.map(p=>[p.healing,p.turnHealing])),[[8,[5,1]],[0,[0,0]]]);

 for(const p of c.s.players)delete p.matchHealing;
 assert.ok(run('matchAchievementPacket(s).players.every(p=>p.turnHealing===undefined&&p.healing===undefined)'));
});

test('card effects credit the card owner for an actual opponent grant at the stack limit',()=>{
 c.s=make();
 const grants=run(`(()=>{
  s.stage='main1';
  const add=()=>{};
  applyCardRaw(s,0,29,{},()=>6,()=>.37,add);
  applyCardRaw(s,0,29,{},()=>6,()=>.37,add);
  return s.players[1].matchMechanicInflict;
 })()`);
 assert.deepEqual(plain(grants),[[0,'Concussion',1,1]]);
});
