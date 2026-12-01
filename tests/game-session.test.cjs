const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const code=fs.readFileSync(path.join(__dirname,'../docs/game-session.js'),'utf8');
const tick=()=>new Promise(resolve=>setImmediate(resolve));
function sharedLocks(){
 let owner=false;
 return {get held(){return owner;},async request(name,options,callback){
  assert.equal(name,'dice-throne-card-pilot-v2:exclusive-game');assert.equal(options.mode,'exclusive');assert.equal(options.ifAvailable,true);
  if(owner)return callback(null);
  owner=true;try{return await callback({name});}finally{owner=false;}
 }};
}
function target(extra={}){const events={};return {...extra,addEventListener(name,fn){events[name]=fn;},fire(name,event={}){return events[name]?.(event);}};}
function launch(locks,{fail=false,initialise=true,delay=false}={}){
 const elements=Object.fromEntries(['game-session-status','game-session-message','game-session-retry','game-session-reload'].map(id=>[id,target({hidden:false})]));
 const controls=[target({tagName:'HEADER'}),target({tagName:'MAIN'}),target({tagName:'DIALOG',open:true,close(){this.open=false;}})];
 const window=target(),location={hash:'#dt-bridge=kept',reloads:0,reload(){this.reloads++;}};
 let scripts=0,complete;
 const context=vm.createContext({navigator:{locks},window,location,document:{getElementById:id=>elements[id],querySelectorAll:()=>controls,createElement:()=>({}),body:{append(script){scripts++;assert.equal(script.src,'./app.js');complete=()=>{if(fail)script.onerror();else {if(initialise)context.DTGameSession.ready();script.onload();}};if(!delay)complete();}}}});
 vm.runInContext(code,context);
 return {window,location,controls,elements,context,get scripts(){return scripts;},finish:()=>complete(),text:()=>elements['game-session-message'].textContent};
}
test('second window cannot initialise until original writer leaves; launch hash stays intact',async()=>{
 const locks=sharedLocks(),first=launch(locks);await tick();
 assert.ok(first.context.DTGameSession.active);assert.equal(first.scripts,1);assert.equal(first.controls[0].inert,false);
 const second=launch(locks);await tick();assert.equal(second.scripts,0);assert.equal(second.context.DTGameSession.active,false);assert.ok(second.controls.every(e=>e.inert));assert.match(second.text(),/already open/);assert.equal(second.location.hash,'#dt-bridge=kept');
 first.window.fire('pagehide');await tick();assert.equal(first.context.DTGameSession.active,false);assert.equal(locks.held,false);
 second.elements['game-session-retry'].fire('click');await tick();assert.equal(second.scripts,1);assert.ok(second.context.DTGameSession.active);assert.equal(second.location.hash,'#dt-bridge=kept');
 second.window.fire('pagehide');await tick();
});
test('back-forward restored window is retired, not a second writer, and offers explicit reload',async()=>{
 const locks=sharedLocks(),first=launch(locks);await tick();first.window.fire('pagehide');await tick();
 const second=launch(locks);await tick();first.window.fire('pageshow',{persisted:true});assert.equal(first.context.DTGameSession.active,false);assert.match(first.text(),/no longer active/);assert.ok(first.controls.every(e=>e.inert));assert.equal(first.location.reloads,0);
 first.elements['game-session-reload'].fire('click');assert.equal(first.location.reloads,1);assert.ok(second.context.DTGameSession.active);second.window.fire('pagehide');await tick();
});
test('unsupported lock API refuses to run gameplay rather than risking concurrent writes',async()=>{
 const e=launch(undefined);await tick();assert.equal(e.scripts,0);assert.match(e.text(),/cannot safely reserve/);assert.equal(e.context.DTGameSession.active,false);
});
test('script download failure releases reservation and offers reload',async()=>{
 const locks=sharedLocks(),e=launch(locks,{fail:true});await tick();assert.equal(locks.held,false);assert.match(e.text(),/could not be loaded/);assert.equal(e.context.DTGameSession.active,false);assert.ok(e.controls.every(c=>c.inert));
});
test('script evaluation without successful initialisation fails closed',async()=>{
 const locks=sharedLocks(),e=launch(locks,{initialise:false});await tick();assert.equal(locks.held,false);assert.equal(e.context.DTGameSession.active,false);assert.match(e.text(),/could not be loaded/);
});
test('navigation during script load cannot reactivate stale UI',async()=>{
 const locks=sharedLocks(),e=launch(locks,{delay:true});assert.equal(e.scripts,1);e.window.fire('pagehide');e.finish();await tick();assert.equal(locks.held,false);assert.equal(e.context.DTGameSession.active,false);assert.ok(e.controls.every(c=>c.inert));
});
