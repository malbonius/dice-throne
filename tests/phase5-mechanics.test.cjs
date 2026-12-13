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
