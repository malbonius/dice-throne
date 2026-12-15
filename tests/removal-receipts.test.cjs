const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
function fixture(heroes=[0,32],active=0,rules='jan2027'){
 c.heroes=heroes;c.active=active;c.rules=rules;
 return run(`(()=>{let i=0;const n=createMatch(()=>i++===0?6:1,{heroes,trackStatistics:true,random:()=>.37,rules});n.active=active;n.stage='main';n.players.forEach(p=>{p.hand=[];p.cp=10;});return n;})()`);
}
function records(s){c.s=s;return plain(run(`(()=>{const d=DTBridge.decodeRemovals(matchRemovalPacket(s));return d.rows.map(([holder,actor,reason,token,source,amount,count])=>[holder,actor,DTBridge.removalReasons[reason],d.names[token],d.names[source],amount,count]);})()`));}
function play(s,id,actor,holder,key){c.s=s;c.id=id;c.cardSeat=actor;c.holder=holder;c.key=key;
 return run(`(()=>{let n=structuredClone(s);n.players[cardSeat].hand.push(id);
  const choices=cardChoices(n,cardSeat,id),choice=choices.findIndex(x=>x.target===holder&&(id===2||x.status===key));
  if(choice<0)return null;
  n=transition(n,{type:'playCard',seat:cardSeat,id,choice},()=>3,()=>.37,true);
  if(n.mainAction)n=transition(n,{type:'finishMainCard'},()=>3,()=>.37,true);
  if(n.mainChoice){const c=mainTargets(n,cardSeat,id,n.mainChoice.paid).findIndex(x=>x.target===holder&&(id===2||x.status===key));if(c<0)throw Error('Missing committed card choice');n=transition(n,{type:'resolveMainChoice',choice:c},()=>3,()=>.37,true);}
  return n;
 })()`);
}
const tokens=[['support',32],['battlePlan',32],['acuity',35],['flameBlast',35],['iceShard',34],['dissolution',33],['rage',39],['electrokinesis',31]];
for(const rules of ['classic','jan2027'])test(rules+': transferred hero-specific tokens have confirmed holder/actor/cause after their receive queues',()=>{
 for(const [key,hero] of tokens)for(const actor of [0,1]){
  const from=1-actor,s=fixture(actor===0?[0,hero]:[hero,0],actor,rules);c.s=s;c.key=key;c.from=from;
  run('grantStatus(s.players[from],key)');
  const n=play(s,1,actor,from,key);assert.ok(n,key);
  assert.equal(Number(n.players[from][key]),0,key+' actor '+actor+' stage '+n.stage+' '+JSON.stringify({mainAction:n.mainAction,mainChoice:n.mainChoice,response:n.response,log:n.log.slice(0,3)}));
  assert.equal(Number(n.players[actor][key]),1,key);
  const r=records(n);c.key=key;const label=run('statusLabel(key)');
  assert.deepEqual(r.filter(row=>row[3]===label),[[from,actor,'Transferred',label,'Transference!',1,1]],key);
 }
});
test('queued gain at cap remains provisional, reload and spend before collection correctly credit actual receipt once',()=>{
 // A committed transfer whose destination becomes full before the queued
 // receive. Exercise the exact queued gain and an intervening spend.
 let s=fixture([32,0]);c.s=s;
 s=run(`(()=>{const n=structuredClone(s);grantStatus(n.players[1],'support');
 grantStatus(n.players[0],'support',3);removalTransfer(n,1,'support',0,'Transference!',receipt=>{
 removeStatus(n.players[1],'support',undefined,'skip');grantPirateStatus(n,0,'support',false,0,receipt);
 });cyclops.pump(n,()=>.37);return observeMatchTelemetry(s,n,{type:'playCard'});})()`);
 assert.equal(s.cyclopsTask.queue[0].overflow,true);
 assert.deepEqual(records(s).filter(x=>x[0]===1),[[1,0,'Unclassified decrease','Support','Transference! (not received)',1,1]]);
 c.s=plain(s);s=run(`(()=>{const n=structuredClone(s);removeStatus(n.players[0],'support',undefined,'Spent');n.cyclopsTask.queue[0].collect=true;cyclops.pump(n,()=>.37);return observeMatchTelemetry(s,n,{type:'cyclopsCollect'});})()`);
 assert.equal(s.players[0].support,3);
 assert.deepEqual(records(s).filter(x=>x[0]===1),[[1,0,'Transferred','Support','Transference!',1,1]]);
 assert.equal(records(s).filter(x=>x[0]===0&&x[2]==='Spent').length,1);
});
test('declining a queued capped gain does not invent receipt or credit a later unrelated grant',()=>{
 let s=fixture([32,0]);c.s=s;
 s=run(`(()=>{const n=structuredClone(s);grantStatus(n.players[1],'support');grantStatus(n.players[0],'support',3);
 removalTransfer(n,1,'support',0,'Transference!',receipt=>{removeStatus(n.players[1],'support',undefined,'skip');grantPirateStatus(n,0,'support',false,0,receipt);});cyclops.pump(n,()=>.37);return n;})()`);
 c.s=plain(s);s=run(`(()=>{const n=structuredClone(s);n.cyclopsTask.queue[0].collect=true;cyclops.pump(n,()=>.37);removeStatus(n.players[0],'support',undefined,'Spent');grantStatus(n.players[0],'support');return n;})()`);
 assert.equal(s.players[0].support,3);assert.deepEqual(records(s).filter(x=>x[0]===1),[[1,0,'Unclassified decrease','Support','Transference! (not received)',1,1]]);
});
test('shared removal and transfer cards and Cleanse retain exact cause on every selectable status',()=>{
 const keys=plain(run('[...new Set(statusKeys)]'));const covered={1:0,4:0,7:0,2:0,cleanse:0};
 function seeded(key,holder){
  const s=fixture();c.s=s;c.key=key;c.holder=holder;
  // Real tracked tokens where ordinary grantStatus does not construct an instance.
  run(`(()=>{const p=s.players[holder];if(key==='bagOfTricks')loki.give(s,holder,1-holder,1);
    else if(key==='spellbound'){p.boundAbilities=[{id:1,key:'Smack',owner:1-holder}];loki.sync(p);}
    else grantStatus(p,key,1);})()`);
  return s;
 }
 for(const key of keys){
  for(const id of [1,4,7,2]){
   const s=seeded(key,1),n=play(s,id,0,1,key);if(!n)continue;
   if(!s.players[1][key]||n.players[1][key]===s.players[1][key])continue;
   c.key=key;const label=run('statusLabel(key)'),source=run('cardInfo(0,'+id+').name');const r=records(n);
   if(id===1)assert.ok(r.some(x=>x[0]===1&&x[1]===0&&x[3]===label&&(['Transferred','Unclassified decrease'].includes(x[2]))&&x[4].startsWith(source)),key+' '+JSON.stringify(r));
   else assert.ok(r.some(x=>x[0]===1&&x[1]===0&&x[2]==='Deliberate removal'&&x[3]===label&&x[4]===source),key+' '+JSON.stringify(r));
   covered[id]++;
  }
  if(key==='cleanse')continue;
  const s=seeded(key,0);c.s=s;c.key=key;
  const n=run(`(()=>{const n=structuredClone(s);n.stage='offence';grantStatus(n.players[0],'cleanse');if(!tokenChoices(n,0).cleanse.includes(key))return null;return transition(n,{type:'useCleanse',status:key},()=>3,()=>.37,true);})()`);
  if(!n||!s.players[0][key]||Number(n.players[0][key])===Number(s.players[0][key]))continue;
  c.key=key;const label=run('statusLabel(key)');assert.ok(records(n).some(x=>x[0]===0&&x[1]===0&&x[2]==='Deliberate removal'&&x[3]===label&&x[4]==='Cleanse'),key);covered.cleanse++;
 }
 // Guard against silently skipping most legal choices.
 assert.ok(Object.values(covered).every(n=>n>=45),JSON.stringify(covered));
 console.log('Shared-card and Cleanse removal paths checked:',covered);
});
test('named token actions distinguish the resource spent from the status deliberately targeted',()=>{
 const cases=[
  {hero:11,token:'bloodPower',quantity:2,key:'support',holder:1,action:'bloodPower',source:'Blood Power',choice:"bloodPowerChoices(n,0).findIndex(x=>x.cost===2&&x.target===1&&x.status==='support')"},
  {hero:33,token:'dissolution',quantity:1,key:'focusFire',holder:1,action:'spendDissolution',source:'Dissolution',choice:"gambit.dissolveChoices(n,0).findIndex(x=>x.kind==='remove'&&x.target===1&&x.key==='focusFire')"},
  {hero:35,token:'forceField',quantity:1,key:'acuity',holder:0,action:'spendForceField',source:'Force Field',choice:"jeanGrey.fieldChoices(n,0).findIndex(x=>x.key==='acuity'&&x.target===0)"},
  {hero:14,token:'tactical',quantity:4,key:'support',holder:1,action:'spendTactical',source:'Tactical Advantage',choice:"tacticalChoices(n,0).findIndex(x=>x.kind==='transfer'&&x.from===1&&x.status==='support')",transfer:true}
 ];
 for(const spec of cases){
  const s=fixture([spec.hero,32]);c.s=s;c.spec=spec;
  const n=run(`(()=>{const n=structuredClone(s);grantStatus(n.players[0],spec.token,spec.quantity);grantStatus(n.players[spec.holder],spec.key);
  if(spec.hero===35){n.stage='damage';n.active=1;n.pending={name:'Smack',attack:true,grossDamage:6,damage:6,prevention:0,returnDamage:0};n.response={seat:0,action:{type:'settle'},january:'damage'};}
  const choice=${spec.choice};if(choice<0)throw Error('No valid '+spec.source+' choice');return transition(n,{type:spec.action,choice},()=>3,()=>.37,true);})()`);
  const r=records(n);c.key=spec.key;c.token=spec.token;const label=run('statusLabel(key)'),cost=run('statusLabel(token)');
  assert.ok(r.some(x=>x[0]===0&&x[2]==='Spent'&&x[3]===cost&&x[5]===spec.quantity),spec.source+' resource: '+JSON.stringify(r));
  assert.ok(r.some(x=>x[0]===spec.holder&&x[1]===0&&x[2]===(spec.transfer?'Transferred':'Deliberate removal')&&x[3]===label&&x[4]===spec.source),spec.source+' target: '+JSON.stringify(r));
 }
});
test('Kinetic Energy transferred into a burst is received even though the destination balance immediately resets',()=>{
 for(const rules of ['classic','jan2027']){
  const s=fixture([24,0],0,rules);c.s=s;run("grantStatus(s.players[0],'kineticEnergy',7);grantStatus(s.players[1],'kineticEnergy');");
  const n=play(s,1,0,1,'kineticEnergy');assert.equal(n.players[0].kineticEnergy,0);assert.equal(n.players[1].kineticEnergy,0);
  const r=records(n);assert.ok(r.some(x=>x[0]===1&&x[1]===0&&x[2]==='Transferred'&&x[3]==='Kinetic Energy'&&x[4]==='Transference!'&&x[5]===1));
  assert.ok(r.some(x=>x[0]===0&&x[2]==='Natural resolution'&&x[3]==='Kinetic Energy'&&x[5]===8));
  assert.ok(!r.some(x=>x[0]===1&&x[2]==='Unclassified decrease'&&x[3]==='Kinetic Energy'));
 }
});
