const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const root=path.resolve(__dirname,'../docs'),c=vm.createContext({structuredClone});
for(const [,file] of fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine|integration)\.js)"/g))vm.runInContext(fs.readFileSync(path.join(root,file),'utf8'),c,{filename:file});
const run=code=>vm.runInContext(code,c),plain=v=>JSON.parse(JSON.stringify(v));
function fresh(dice=[1,1,1,4,4]){
 c.faces=dice;c.s=run(`(()=>{let n=0;const s=createMatch(()=>n++===0?6:1,{heroes:[0,1],trackStatistics:true,random:()=>.37,rules:'jan2027'});s.stage='offence';s.dice=faces.slice();s.held=faces.map(()=>false);s.attempts=1;s.players[1].hand=[13];s.players[1].cp=15;return s})()`);
}
function step(action,face=3){c.a=action;c.face=face;const next=run('transition(s,a,()=>face,()=>.37,true)');c.s=next;return next;}
const counts=()=>{const p=c.s.players[0].matchTelemetry;return [p.declared,p.activated,p.failed,p.emptyRolls]};
const ability=name=>plain(c.s.players[0].matchTelemetry.abilities.find(a=>a[0]===name));
function announce(name){step({type:'declare',ability:name});assert.equal(c.s.stage,'announce');}
function change(index,value,seat=1){
 if(seat===1&&c.s.stage==='announce'){step({type:'accept'});assert.equal(c.s.response?.january,'offence');}
 c.seat=seat;const choices=run('cardChoices(s,seat,13)');const choice=choices.findIndex(x=>x.i===index&&x.v===value);assert.notEqual(choice,-1,'Card option must be legal.');
 step({type:'playCard',seat,id:13,choice});
 assert.equal(c.s.stage,'offence','Modified offensive dice release the announcement');
 assert.equal(c.s.dice[index],value);
}
test('opponent invalidates Smack, then Fortitude activates: one failed and one activated',()=>{
 fresh();announce('Smack');assert.deepEqual(counts(),[1,0,0,0]);
 change(0,4);assert.deepEqual(counts(),[1,0,1,0]);assert.deepEqual(ability('Smack'),['Smack',1,0,1]);
 announce('Fortitude');step({type:'accept'});assert.deepEqual(counts(),[2,1,1,0]);assert.deepEqual(ability('Fortitude'),['Fortitude',1,1,0]);
});
test('dice change without loss of eligibility does not artificially fail or double-declare',()=>{
 fresh([1,1,1,1,4]);announce('Smack');change(0,2);assert.deepEqual(counts(),[1,0,0,0]);
 c.s=plain(c.s);announce('Smack');assert.deepEqual(counts(),[1,0,0,0]);step({type:'accept'});assert.deepEqual(counts(),[1,1,0,0]);
});
test('a genuinely invalidated ability can later be restored and announced as a new attempt',()=>{
 fresh();announce('Smack');change(0,4);assert.deepEqual(counts(),[1,0,1,0]);
 c.s=plain(c.s);c.s.players[0].hand=[13];c.s.players[0].cp=15;change(0,1,0);announce('Smack');assert.deepEqual(counts(),[2,0,1,0]);step({type:'accept'});assert.deepEqual(counts(),[2,1,1,0]);
});
test('a still-eligible announcement deliberately abandoned for a different ability or ended counts once',()=>{
 fresh([1,2,3,4,4]);announce('Smack');change(4,5);
 // Smack is still eligible (three Sword dice) alongside Mighty Blow.
 assert.deepEqual(counts(),[1,0,0,0]);
 announce('Mighty Blow');assert.deepEqual(counts(),[2,0,1,0]);step({type:'accept'});assert.deepEqual(counts(),[2,1,1,0]);
 fresh([1,1,1,1,4]);announce('Smack');change(0,2);step({type:'end'});assert.deepEqual(counts(),[1,0,1,1]);
});
test('Blind failure remains one failure; pre-update saved announcement is recovered without double count',()=>{
 fresh();c.s.players[0].blind=true;c.s.players[1].hand=[];announce('Smack');delete c.s.telemetry.openDeclaration;
 step({type:'accept'},1);assert.equal(c.s.stage,'blind');step({type:'resolveBlind'});assert.deepEqual(counts(),[1,0,1,0]);
});
test('Blinding Light failure is counted once and no declaration means no failed ability',()=>{
 fresh();c.s.players[0].blindingLight=true;c.s.players[1].hand=[];announce('Smack');step({type:'accept'},1);assert.equal(c.s.stage,'seraphRoll');step({type:'resolveSeraphRoll'});assert.deepEqual(counts(),[1,0,1,0]);
 fresh();step({type:'end'});assert.deepEqual(counts(),[0,0,0,1]);
});
test('legacy in-progress announcement invalidation then replacement, with speculative replay isolated',()=>{
 fresh();announce('Smack');delete c.s.telemetry.openDeclaration;
 step({type:'accept'});assert.equal(c.s.response?.january,'offence');
 const choice=run('cardChoices(s,1,13)').findIndex(x=>x.i===0&&x.v===4);assert.notEqual(choice,-1);
 c.a={type:'playCard',seat:1,id:13,choice};
 const previous=plain(c.s),a=run('transition(s,a,()=>3,()=>.37,true)'),b=run('transition(s,a,()=>3,()=>.37,true)');
 assert.deepEqual(plain(c.s),previous);assert.deepEqual(plain(a),plain(b));
 c.s=plain(a);assert.deepEqual(counts(),[1,0,1,0]);announce('Fortitude');assert.deepEqual(counts(),[2,0,1,0]);
 step({type:'accept'});assert.deepEqual(counts(),[2,1,1,0]);
});
