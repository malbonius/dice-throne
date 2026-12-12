const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const docs=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(docs,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(docs,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c);
const plain=v=>JSON.parse(JSON.stringify(v));
test('new tracked games record exact health and CP mutations without changing older games',()=>{
 const s=run(`(()=>{let n=0;return createMatch(()=>n++===0?6:1,{heroes:[0,1],health:[40,50],trackStatistics:true,random:()=>.37});})()`);
 c.s=s;assert.deepEqual(plain(s.telemetry.timeline),[[0,40,50]]);
 run(`takeDamage(s.players[0],10);setTrackedHealth(s.players[0],35);gainCP(s.players[0],3);setTrackedCP(s.players[0],2);drawCards(s.players[0],2,()=>.37)`);
 const p=s.players[0].matchTelemetry;
 assert.deepEqual([p.hpLost,p.hpGained,p.lowestHp,p.cpGained,p.cpLost,p.drawn],[10,5,30,3,3,2]);
 assert.equal(s.players[0].hp,35);
 // Old saves and untracked simulations do not acquire fake telemetry.
 const legacy=run(`(()=>{let n=0;return createMatch(()=>n++===0?6:1,{heroes:[0,1],random:()=>.37});})()`);
 c.legacy=legacy;run('takeDamage(legacy.players[0],7);gainCP(legacy.players[0],2)');
 assert.equal(legacy.players[0].hp,43);assert.equal(legacy.players[0].matchTelemetry,undefined);
 assert.equal(run('matchTelemetryPacket(legacy)'),undefined);
});
test('speculative transitions never count twice; an accepted offensive roll records natural dice and rerolls',()=>{
 c.s=run(`(()=>{let n=0;const s=createMatch(()=>n++===0?6:1,{heroes:[0,1],trackStatistics:true,random:()=>.37});s.stage='offence';return s})()`);
 const before=plain(c.s),expected=run(`transition(s,{type:'roll'},()=>1,()=>.37,true)`),repeat=run(`transition(s,{type:'roll'},()=>1,()=>.37,true)`);
 assert.deepEqual(plain(c.s),before);assert.deepEqual(plain(expected),plain(repeat));
 assert.equal(expected.players[0].matchTelemetry.offensiveAttempts,1);
 assert.deepEqual(plain(expected.players[0].matchTelemetry.offensiveFaces),[5,0,0,0,0,0]);
 c.s=expected;const held=run(`transition(s,{type:'hold',index:0},()=>2,()=>.37,true)`);c.s=held;
 const rerolled=run(`transition(s,{type:'roll'},()=>2,()=>.37,true)`);
 assert.equal(rerolled.players[0].matchTelemetry.offensiveAttempts,2);
 assert.equal(rerolled.players[0].matchTelemetry.offensiveRerolls,4);
 assert.deepEqual(plain(rerolled.players[0].matchTelemetry.offensiveFaces),[5,4,0,0,0,0]);
 // Save/reload is just a JSON round trip of the current engine state.
 c.s=plain(rerolled);const legal=run('legal(s)');
 if(legal.declare?.length){c.name=legal.declare[0];const next=run(`transition(s,{type:'declare',ability:name},()=>3,()=>.37,true)`);assert.equal(next.players[0].matchTelemetry.declared,1);assert.equal(next.players[0].matchTelemetry.abilities[0][0],c.name);}
});
test('settled health timeline and prevention persist, bridge validates and long history is bounded',()=>{
 c.s=run(`(()=>{let n=0;return createMatch(()=>n++===0?6:1,{heroes:[0,1],trackStatistics:true,random:()=>.37});})()`);
 const telemetry=run(`(()=>{let next=structuredClone(s);for(let turn=2;turn<=80;turn++){let old=next;next=structuredClone(old);next.turn=turn;next.active=1-old.active;if(turn===2){setTrackedHealth(next.players[0],31);logDamageTotal(next,0,'test',8,3);}next=observeMatchTelemetry(old,next);}const old=next;next=structuredClone(old);next.stage='finished';setTrackedHealth(next.players[1],0);observeMatchTelemetry(old,next);return matchTelemetryPacket(next);})()`);
 assert.equal(telemetry.players[0].prevented,5);assert.equal(telemetry.maxDeficit[0],19);assert.equal(telemetry.timeline.length,64);assert.equal(telemetry.truncated,true);assert.deepEqual(plain(telemetry.timeline.at(-1)),[80,31,0]);
 c.t=telemetry;assert.equal(run('DTBridge.validateTelemetry(t)'),telemetry);
 assert.deepEqual(plain(c.s.telemetry.timeline),[[0,50,50]]);
});
