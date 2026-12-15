const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const docs=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(docs,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(docs,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=x=>JSON.parse(JSON.stringify(x));
function state(){return run("(()=>{let i=0;const s=createMatch(()=>i++===0?6:1,{heroes:[3,0],trackStatistics:true,random:()=>.37,rules:'jan2027'});s.active=0;s.stage='offence';s.players.forEach(p=>{p.hand=[];p.cp=14;});s.dice=[6,6,6,6,6];s.attempts=1;return s;})()");}
const step=(s,type,params={})=>{c.s=s;c.a={type,...params};return run("transition(s,a,()=>1,()=>.37,true)");};
test('Shadow Shank records capped direct CP for the exact declared ability; old state does not claim new coverage',()=>{
 let s=state();c.s=s;assert.ok(run("legal(s).declare.includes('Shadow Shank!')"));
 s=step(s,'declare',{ability:'Shadow Shank!'});s=step(s,'accept');c.s=s;
 const m=plain(run('DTBridge.decodeMechanics(matchMechanicsPacket(s))'));
 assert.ok(m.names.includes('Coverage: direct offensive CP v1'));
 assert.equal(s.players[0].cp,15);
 assert.equal(m.rows.find(([seat,cat,n,k])=>seat===0&&cat===3&&m.names[n]==='Shadow Shank!'&&k===18)?.[4],1);
 let legacy=plain(state());legacy.players.forEach(p=>delete p.matchDirectOffensiveCP);
 legacy=step(legacy,'declare',{ability:'Shadow Shank!'});legacy=step(legacy,'accept');c.s=legacy;
 assert.equal(legacy.players[0].cp,15);assert.equal(run("matchMechanicsPacket(s).names.includes('Coverage: direct offensive CP v1')"),false);
});
test('an upgraded large straight keeps its declared identity in new primary damage and healing sources',()=>{
 let s=run("(()=>{let i=0;const s=createMatch(()=>i++===0?6:1,{heroes:[5,0],trackStatistics:true,random:()=>.37,rules:'jan2027'});s.active=0;s.stage='offence';s.players.forEach(p=>{p.hand=[];p.cp=10;});s.players[0].hp=45;s.players[0].upgrades['Holy Attack']=Array.from({length:40},(_,i)=>i+1).find(id=>cardInfo(5,id)?.name==='Holy Attack II');s.dice=[1,2,3,4,5];s.attempts=1;return s;})()");
 assert.ok(s.players[0].upgrades['Holy Attack']);
 s=step(s,'declare',{ability:'Holy Attack (large straight)'});assert.equal(s.pending.telemetryName,'Holy Attack (large straight)');assert.equal(s.pending.name,'Holy Attack II (large straight)');
 s=step(s,'accept');assert.equal(s.stage,'targeting');s=step(s,'resolveTarget');s=step(s,'skipDefence');if(s.stage==='damage')s=step(s,'settle');
 c.s=s;const d=plain(run('DTBridge.decodeDetail(matchDetailPacket(s))'));
 assert.ok(d.damage.some(([victim,owner,kind,source,gross,resolved])=>victim===1&&owner===0&&kind===0&&d.sources[source]==='Holy Attack (large straight)'&&resolved===9));
 const m=plain(run('DTBridge.decodeMechanics(matchMechanicsPacket(s))'));assert.ok(m.rows.some(([seat,cat,n,k,amount])=>seat===0&&cat===3&&m.names[n]==='Holy Attack (large straight)'&&k===10&&amount===2));
});
