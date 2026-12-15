const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const docs=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(docs,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(docs,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=x=>JSON.parse(JSON.stringify(x));
const fixture=(tracked=true)=>run(`(()=>{let i=0;const s=createMatch(()=>i++===0?6:1,{heroes:[0,1],trackStatistics:${tracked},random:()=>.37});s.stage='main';s.active=0;s.players[0].hand=[3,12,8];s.players[0].cp=10;s.players[1].cp=10;return s;})()`);
function step(s,action,face=6){c.s=s;c.a=action;c.face=face;return run('transition(s,a,()=>face,()=>.37,true)');}
function packet(s){c.s=s;return plain(run('DTBridge.decodeCardRolls(matchCardRollPacket(s))'));}
test('Vegas Baby records initial face, final effective face, card-roll change and actual CP, and preserves old saves',()=>{
 let s=fixture();s=step(s,{type:'playCard',seat:0,id:3,choice:0},2);
 if(s.mainAction)s=step(s,{type:'finishMainCard'},2);
 assert.ok(s.cardRoll,JSON.stringify(s.log.slice(0,4)));
 assert.deepEqual(plain(s.cardRoll.dice),[2]);
 // Use an actual roll-changing card; its selected option must be legal.
 c.s=s;const choices=plain(run('cardChoices(s,0,8)'));const index=choices.findIndex(x=>x.v===3);assert.ok(index>=0);
 s=step(s,{type:'playCard',seat:0,id:8,choice:index},6);
 assert.deepEqual(plain(s.cardRoll.dice),[3]);
 const before=plain(s);const resolved=step(s,{type:'finishCardRoll'});
 assert.deepEqual(plain(s),before);assert.deepEqual(packet(resolved),[[0,3,0,1,0,0,1,0,0,0,0]]);
 assert.deepEqual(packet(step(s,{type:'finishCardRoll'})),packet(resolved));
 c.s=resolved;const mechanics=plain(run('DTBridge.decodeMechanics(matchMechanicsPacket(s))'));const metric=run('DTBridge.mechanicMetrics.indexOf("CP gained")');assert.equal(mechanics.rows.find(([seat,category,n,k])=>seat===0&&category===2&&mechanics.names[n]==='Vegas Baby!'&&k===metric)?.[4],2);
 const old=plain(s);delete old.matchCardRolls;assert.equal(step(old,{type:'finishCardRoll'}).matchCardRolls,undefined);
});
test('Try, Try Again sequential second reroll retains its card source',()=>{
 let s=fixture();s.stage='offence';s.dice=[1,1,1,1,1];s.attempts=1;s.players[0].cp=10;
 c.s=s;const choices=plain(run('cardChoices(s,0,12)'));const index=choices.findIndex(x=>Number.isInteger(x.i)&&!Number.isInteger(x.j));assert.ok(index>=0);
 s=step(s,{type:'playCard',seat:0,id:12,choice:index},4);assert.ok(s.retry);
 s=step(s,{type:'retryDie',index:1},5);
 c.s=s;const detail=plain(run('DTBridge.decodeDetail(matchDetailPacket(s))'));
 assert.equal(detail.dice.filter(row=>row[1]===4&&detail.sources[row[7]]==='Try, Try Again!').length,2);
});
test('actual capped Vegas CP and a rerolled multi-die card use the final effective values',()=>{
 let s=fixture();s.players[0].cp=14;
 s=step(s,{type:'playCard',seat:0,id:3,choice:0},6);if(s.mainAction)s=step(s,{type:'finishMainCard'},6);
 s=step(s,{type:'finishCardRoll'});assert.equal(s.players[0].cp,15);c.s=s;
 const m=plain(run('DTBridge.decodeMechanics(matchMechanicsPacket(s))'));assert.equal(m.rows.find(([seat,cat,n,k])=>seat===0&&cat===2&&m.names[n]==='Vegas Baby!'&&k===18)?.[4],1);
 // Get Some! is a five-die attack modifier; the ordinary roll context
 // supports a genuine Try, Try Again! modification once its tray is live.
 s=fixture();s.stage='offence';s.dice=[1,1,1,1,1];s.attempts=1;s.players[0].hand.push(31);
 c.s=s;const ability=run('legal(s).declare[0]');s=step(s,{type:'declare',ability});s=step(s,{type:'accept'});
 c.s=s;assert.ok(run('cardChoices(s,0,31).length'));
 s=step(s,{type:'playCard',seat:0,id:31,choice:0},2);assert.ok(s.cardRoll);
 c.s=s;const reroll=plain(run('cardChoices(s,0,12)')).findIndex(x=>Number.isInteger(x.j));assert.ok(reroll>=0);
 s=step(s,{type:'playCard',seat:0,id:12,choice:reroll},5);assert.equal(s.cardRoll.statRerolls,2);
 s=step(s,{type:'finishCardRoll'});assert.equal(packet(s).at(-1)[2],2);
});
