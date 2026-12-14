const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
function make(heroes,rules='jan2027',track=true){c.heroes=heroes;c.rules=rules;c.track=track;return run("(()=>{let i=0;const s=createMatch(()=>i++===0?6:1,{heroes,trackStatistics:track,random:()=>.37,rules});s.players.forEach(p=>{p.hand=[];p.cp=5});return s;})()")}
const step=(s,type,params={},dice=[3])=>{c.s=s;c.a={type,...params};c.faces=dice;return run('(()=>{let i=0;return transition(s,a,()=>faces[Math.min(i++,faces.length-1)],()=>.37,true)})()')};
const setup=(s,code)=>{c.s=s;return run(`(()=>{${code};return s;})()`)};
const packet=s=>{c.s=s;return plain(run("(()=>{const f=matchFormPacket(s);if(!f)return null;const d=DTBridge.decodeForms(f,s.players.map(p=>DTBridge.ids[p.hero]));return {...d,rows:d.rows.map(([seat,form,k,n])=>[seat,form,DTBridge.formMetrics[k],n]),abilities:d.abilities.map(([seat,form,n,...counts])=>[seat,form,d.names[n],...counts])};})()"))};
const amount=(s,seat,form,metric)=>packet(s).rows.find(r=>r[0]===seat&&r[1]===form&&r[2]===metric)?.[3]??0;
const sum=(s,seat,metric)=>packet(s).rows.filter(r=>r[0]===seat&&r[2]===metric).reduce((n,r)=>n+r[3],0);
const verify=(s,seat)=>{const p=s.players[seat],t=p.matchTelemetry;for(const [metric,key] of [['Own turns started in form','turnsTaken'],['Health gained','hpGained'],['Health lost','hpLost'],['CP gained','cpGained'],['CP spent','cpSpent'],['CP lost (includes spent)','cpLost'],['Damage prevented','prevented'],['Cards drawn','drawn'],['Cards played','played'],['Cards sold','sold'],['Offensive roll attempts','offensiveAttempts'],['Defence rolls','defenceAttempts']])assert.equal(sum(s,seat,metric),t[key],metric);let a=packet(s).abilities.filter(r=>r[0]===seat);for(const [column,key] of [[3,'declared'],[4,'activated'],[5,'failed']])assert.equal(a.reduce((n,r)=>n+r[column],0),t[key],key);};
const advance=s=>{c.s=s;return run("(()=>{const n=structuredClone(s);advanceTurn(n,()=>3,()=>.37);return observeMatchTelemetry(s,n,{type:'next'})})()")};
function attack(s,name,faces){
 s=setup(s,"s.stage='main1';s.pending=null;s.response=null;s.players.forEach(p=>{p.hand=[]})");
 s=step(s,'begin');s=step(s,'roll',{},faces);s=step(s,'declare',{ability:name});assert.equal(s.stage,'announce',name);
 s=step(s,'accept');for(let i=0;i<20&&!['main','postHit','finished'].includes(s.stage);i++){
  if(s.response){s=step(s,'passResponse');continue;}
  if(s.stage==='targeting'){s=step(s,'resolveTarget');continue;}
  if(s.stage==='defence'){s=step(s,'skipDefence');continue;}
  if(s.stage==='prey'){s=step(s,'skipPrey');continue;}
  if(s.stage==='damage'||s.stage==='locked'){s=step(s,'settle');continue;}
  throw Error('Unexpected attack stage '+s.stage);
 }
 return s;
}
test('Cursed Pirate records normal and cursed abilities separately, exact end-turn flip and damage outcomes',()=>{
 let s=make([8,0]);s=attack(s,'Cutlass Strike',[1,2,3,4,5]);assert.equal(amount(s,0,0,'Damage dealt'),5);
 s=setup(s,"s.players[0].pirateCoins[0]=0");s=advance(s);assert.equal(s.players[0].cursed,true);assert.deepEqual(packet(s).changes,[[0,0,1,1]]);
 s=advance(s);s=attack(s,'Soul Cutlass',[1,2,3,2,4]);
 assert.equal(amount(s,0,1,'Damage dealt'),7);assert.equal(amount(s,0,0,'Own turns started in form'),1);assert.equal(amount(s,0,1,'Own turns started in form'),1);
 assert.deepEqual(packet(s).abilities,[[0,0,'Cutlass Strike',1,1,0],[0,1,'Soul Cutlass',1,1,0]]);verify(s,0);
});
test('Pale Lady transforming ultimate belongs to original declaration, damage to form active at settlement',()=>{
 let s=make([18,0]);s=attack(s,'Unleash the Beast!',[6,6,6,6,6]);assert.equal(s.players[0].werewolf,true);
 assert.deepEqual(packet(s).changes,[[0,0,1,1]]);assert.deepEqual(packet(s).abilities,[[0,0,'Unleash the Beast!',1,1,0]]);
 assert.equal(amount(s,0,0,'Ultimates activated'),1);assert.equal(amount(s,0,1,'Damage dealt'),13);assert.equal(amount(s,0,0,'Damage dealt'),0);
 assert.equal(amount(s,0,0,'Own turns in form'),1);assert.equal(amount(s,0,1,'Own turns in form'),1);verify(s,0);
});
test('Jean Grey card transformation separates payment, later CP and defence outcomes; turn counters overlap only deliberately',()=>{
 let s=make([35,0]);s=setup(s,"s.stage='main1';s.players[0].hand=[26]");
 s=step(s,'playCard',{seat:0,id:26,choice:0});assert.equal(s.players[0].darkPhoenix,true);
 assert.equal(amount(s,0,0,'CP spent'),1);assert.equal(amount(s,0,0,'Cards played'),1);assert.equal(amount(s,0,1,'CP spent'),0);
 s=setup(s,"gainCP(s.players[0],2);setTrackedHealth(s.players[0],43);setTrackedHealth(s.players[0],45);s.active=1;s.stage='damage';s.pending={name:'Attack',attack:true,grossDamage:5,abilityDamage:5,damage:3,prevention:2,returnDamage:0,defenceStarted:true}");
 s=step(s,'settle');if(s.response)s=step(s,'passResponse');
 assert.equal(amount(s,0,1,'Damage received'),3);assert.equal(amount(s,0,1,'Damage prevented'),2);assert.equal(amount(s,0,1,'Health gained'),2);assert.equal(amount(s,0,1,'CP gained'),2);
 assert.equal(amount(s,0,0,'Own turns in form'),1);assert.equal(amount(s,0,1,'Own turns in form'),1);verify(s,0);
});
test('Druid three forms and repeated same-turn visits, old saves and non-transforming matches',()=>{
 let s=make([20,0]);s=setup(s,"s.stage='main1';s.players[0].hand=[22,23,24];s.players[0].cp=12");
 for(const [id,form] of [[22,'bear'],[23,'cat'],[24,'druid']]){
  s=step(s,'playCard',{seat:0,id,choice:0});assert.equal(s.players[0].druidForm,form);if(s.stage==='mainAction')s=step(s,'resolveMainAction');
 }
 assert.deepEqual(packet(s).changes,[[0,0,1,1],[0,1,2,1],[0,2,0,1]]);
 for(let i=0;i<3;i++)assert.equal(amount(s,0,i,'Own turns in form'),1);
 assert.equal(sum(s,0,'Own turns started in form'),1);assert.equal(sum(s,0,'Own turns in form'),3);verify(s,0);
 s=advance(s);assert.equal(amount(s,0,0,'Game turns in form'),2);assert.equal(amount(s,0,0,'Own turns in form'),1);verify(s,0);
 s=setup(s,"delete s.players[0].matchForms");assert.equal(packet(s),null);
 assert.equal(packet(make([0,1])),null);assert.equal(packet(make([35,0],'jan2027',false)),null);
});

test('actual upkeep flip, reversion, failed announcements and shared grants retain the right form',()=>{
 let s=make([35,0]);s=setup(s,"grantStatus(s.players[0],'acuity',2)");assert.equal(amount(s,0,0,'Recorded status-effect gains'),2);
 s=advance(s);s=advance(s);assert.equal(s.stage,'upkeep');s=step(s,'jeanSwitch');assert.equal(s.players[0].darkPhoenix,true);
 assert.deepEqual(packet(s).changes,[[0,0,1,1]]);assert.equal(amount(s,0,1,'Own turns in form'),1);
 s=setup(s,"s.stage='main1';s.pending=null;s.response=null;grantStatus(s.players[0],'blind')");
 s=step(s,'begin');s=step(s,'roll',{},[1,2,3,4,5]);s=step(s,'declare',{ability:'Mind Attack'});s=step(s,'accept',{},[1]);
 if(s.stage==='blind')s=step(s,'resolveBlind');if(s.response)s=step(s,'passResponse');
 assert.deepEqual(packet(s).abilities,[[0,1,'Mind Attack',1,0,1]]);verify(s,0);
 s=make([18,0]);s=setup(s,"s.players[0].moonShard=3");s=step(s,'twilight');if(!s.players[0].werewolf)s=setup(s,"applyUpkeepMaintenance(s,'twilight')");
 s=setup(s,"s.players[0].moonShard=1;resolveTurnEndEffect(s,'twilight')");assert.deepEqual(packet(s).changes,[[0,0,1,1],[0,1,0,1]]);assert.equal(amount(s,0,0,'Own turns in form'),1);assert.equal(amount(s,0,1,'Own turns in form'),1);
});
test('all 45 heroes produce form packets only where supported and no speculative form changes leak',()=>{
 for(let i=0;i<45;i++){
  let s=make([i,(i+1)%45]),d=packet(s),tracked=[i,(i+1)%45].filter(n=>[8,18,20,35].includes(n)).length;
  assert.equal(d!==null,tracked>0);
  if(d)assert.equal(d.rows.filter(r=>r[2]==='Games started in form').length,tracked);
 }
 let s=make([20,0]);s=setup(s,"s.stage='main1';s.players[0].shapeShift=2");
 const before=plain(s),next=step(s,'spendShapeShift',{target:0,status:'bear'});assert.equal(next.players[0].druidForm,'bear');assert.deepEqual(plain(s),before);
 assert.deepEqual(packet(next).changes,[[0,0,1,1]]);
});
