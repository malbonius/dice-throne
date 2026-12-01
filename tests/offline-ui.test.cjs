const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname,'../docs/install.js'),'utf8');
function target(props={}) {
  const listeners={};
  return {...props,addEventListener(name,fn){(listeners[name]??=[]).push(fn);},async fire(name,props={}){for(const fn of listeners[name]||[]) await fn(props);}};
}
function worker(state) {return target({state,queries:[],postMessage(m){this.queries.push(m);}});}
async function setup({controller=null,active=controller,installing=null,waiting=null}={}) {
  const elements=Object.fromEntries(['offline-status','offline-progress','offline-retry','install-app'].map(id=>[id,target({dataset:{version:'0.53.53'},hidden:true,textContent:''})]));
  const reg=target({active,installing,waiting,updates:0,async update(){this.updates++;}});
  const sw=target({controller,async register(url,options){assert.equal(options.updateViaCache,'none');return reg;}});
  const window=target({location:{reloads:0,reload(){this.reloads++;}}});
  const ctx=vm.createContext({window,document:{getElementById:id=>elements[id]},navigator:{serviceWorker:sw}});
  await vm.runInContext(source,ctx);await new Promise(r=>setImmediate(r));
  const status=(source,phase,version='0.53.53',extra={})=>sw.fire('message',{source,data:{type:'dt-offline-status',phase,version,completed:phase==='ready'?155:0,total:155,reused:0,downloaded:0,...extra}});
  return {elements,reg,sw,status,window,text:()=>elements['offline-status'].textContent};
}
test('previous controller is not enough to claim current version ready',async()=>{
  const old=worker('activated');const e=await setup({controller:old});
  assert.doesNotMatch(e.text(),/^Ready for offline play/);
  await e.status(old,'ready','0.53.52');assert.match(e.text(),/differs/);
  await e.status(old,'ready');assert.match(e.text(),/Ready for offline play \(v0.53.53\)/);
});
test('installing update reports progress alongside current version readiness, then waits for deliberate close',async()=>{
  const old=worker('activated'), next=worker('installing');const e=await setup({controller:old});
  await e.status(old,'ready');e.reg.installing=next;await e.reg.fire('updatefound');
  assert.doesNotMatch(e.text(),/Preparing v0\.53\.53/);
  await e.status(next,'preparing','0.53.54',{completed:100,reused:99,downloaded:1});
  assert.match(e.text(),/100\/155 resources \(99 reused, 1 downloaded\)/);assert.equal(e.elements['offline-progress'].value,100);
  next.state='installed';e.reg.installing=null;e.reg.waiting=next;await next.fire('statechange');
  await e.status(next,'ready','0.53.54',{completed:155,reused:152,downloaded:3});
  assert.match(e.text(),/Update v0.53.54 prepared \(152 reused, 3 downloaded\)/);assert.match(e.text(),/close all Dice Throne windows/);assert.equal(e.elements['offline-progress'].hidden,true);
});
test('failed install remains visible even if current active version replies ready',async()=>{
  const old=worker('activated'), next=worker('installing');const e=await setup({controller:old});await e.status(old,'ready');
  e.reg.installing=next;await e.reg.fire('updatefound');await e.status(next,'failed','0.53.54',{error:'Storage failure'});
  next.state='redundant';e.reg.installing=null;await next.fire('statechange');await e.status(old,'ready');
  assert.match(e.text(),/Ready for offline play.*Offline update failed.*Storage failure/);assert.equal(e.elements['offline-retry'].hidden,false);
  await e.elements['offline-retry'].fire('click');assert.equal(e.reg.updates,1);
});
test('incomplete active cache exposes repair; first install only ready after controller change',async()=>{
  const next=worker('installing');const e=await setup({installing:next});
  await e.status(next,'preparing','0.53.53',{completed:10,reused:0,downloaded:10});assert.doesNotMatch(e.text(),/^Ready for offline play/);
  next.state='activated';e.reg.installing=null;e.reg.active=next;e.sw.controller=next;await next.fire('statechange');await e.sw.fire('controllerchange');
  await e.status(next,'failed','0.53.53',{error:'Incomplete'});assert.match(e.text(),/incomplete/i);await e.elements['offline-retry'].fire('click');
  assert.ok(next.queries.some(q=>q.type==='dt-offline-repair'));await e.status(next,'ready');assert.match(e.text(),/^Ready for offline play/);
});

async function failedUpgrade() {
  const old=worker('activated'), next=worker('installing');const e=await setup({controller:old});
  await e.status(old,'ready');e.reg.installing=next;await e.reg.fire('updatefound');
  await e.status(next,'failed','0.53.54',{error:'Network failed'});
  next.state='redundant';e.reg.installing=null;await next.fire('statechange');
  return {e,old};
}
test('no-op update keeps the error visible and offers explicit reload without clearing data',async()=>{
  const {e,old}=await failedUpgrade();const retry=e.elements['offline-retry'];
  await retry.fire('click');await e.status(old,'ready');
  assert.match(e.text(),/Network failed.*reload to resume/);assert.equal(retry.hidden,false);
  assert.equal(retry.textContent,'Reload to resume update');assert.equal(e.window.location.reloads,0);
  await retry.fire('click');assert.equal(e.window.location.reloads,1);assert.equal(e.reg.updates,1);
});
test('rejected update exposes the reason and a deliberate reload option',async()=>{
  const {e}=await failedUpgrade();e.reg.update=async()=>{throw Error('Network unavailable');};
  await e.elements['offline-retry'].fire('click');assert.match(e.text(),/Network unavailable.*reload to resume/);
  assert.equal(e.elements['offline-retry'].disabled,false);assert.equal(e.window.location.reloads,0);
});
test('late updatefound replaces the reload fallback with normal progress',async()=>{
  const {e}=await failedUpgrade();await e.elements['offline-retry'].fire('click');
  const replacement=worker('installing');e.reg.installing=replacement;await e.reg.fire('updatefound');
  await e.status(replacement,'preparing','0.53.54',{completed:80,reused:79,downloaded:1});
  assert.match(e.text(),/80\/155 resources/);assert.equal(e.elements['offline-retry'].hidden,true);
  assert.equal(e.window.location.reloads,0);
});
test('failed first install retries registration rather than updating a redundant registration',async()=>{
  const next=worker('installing');const e=await setup({installing:next});
  await e.status(next,'failed','0.53.53',{error:'Offline'});next.state='redundant';e.reg.installing=null;await next.fire('statechange');
  let calls=0;const register=e.sw.register;e.sw.register=async(...args)=>{calls++;return register(...args);};
  await e.elements['offline-retry'].fire('click');assert.equal(calls,1);assert.equal(e.reg.updates,0);
  assert.equal(e.elements['offline-retry'].textContent,'Reload to resume update');assert.equal(e.window.location.reloads,0);
});
