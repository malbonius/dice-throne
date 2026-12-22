const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {createHash, webcrypto} = require('node:crypto');
test('the release manifest verifies every deployed file and matches the game version',()=>{
  execFileSync(process.execPath,[path.join(__dirname,'../tools/build-offline-manifest.cjs'),'--check']);
});
const scope = 'https://example.test/dice-throne/';
const prefix = 'dice-throne:'+scope+':';
const shared = prefix+'verified-assets-v1';
const oldName = prefix+'0.53.52';
const source = fs.readFileSync(path.join(__dirname,'../docs/service-worker.js'),'utf8');
const digest = text => createHash('sha256').update(text).digest('hex');
const url = p => new URL(p,scope).href;
const key = (p,text) => url(p)+'?__dt_sha256='+digest(text);
const manifestOf = files => Object.entries(files).map(([p,t])=>[p,digest(t),Buffer.byteLength(t)]);
const manifestPattern = /(\/\* manifest:start \*\/\s*)(\[[\s\S]*?\])(\s*\/\* manifest:end \*\/)/;
const requestURL = req => typeof req==='string'?req:req.url;
function environment() {
  const stores = new Map(), downloads = [], messages = [];
  let inFlight=0, peak=0;
  const env = {stores,downloads,messages,network:new Map(),claimed:0,quota:false,get peak(){return peak;}};
  env.caches = {
    async open(name) {
      if (!stores.has(name)) stores.set(name,new Map());
      const store=stores.get(name);
      return {async match(req){const value=store.get(requestURL(req));return value?.clone();},
        async put(req,res){if(env.quota){const e=new Error('quota');e.name='QuotaExceededError';throw e;}store.set(requestURL(req),res.clone());},
        async keys(){return [...store.keys()].map(u=>new Request(u));},
        async delete(req){return store.delete(requestURL(req));}};
    },async keys(){return [...stores.keys()];},async delete(name){return stores.delete(name);}
  };
  env.fetch=async (u,opts)=>{
    downloads.push(requestURL(u)); inFlight++;peak=Math.max(peak,inFlight);
    try {
      await new Promise(resolve=>setImmediate(resolve));
      const value=env.network.get(requestURL(u));
      if (value===undefined) throw new Error('Offline');
      return new Response(value);
    } finally {inFlight--;}
  };
  env.seed=async (name,files)=>{const cache=await env.caches.open(name);for(const [p,t] of Object.entries(files)) await cache.put(url(p),new Response(t));};
  env.online=files=>{env.network=new Map(Object.entries(files).map(([p,t])=>[url(p),t]));};
  return env;
}
function worker(env, files, version='0.53.54', legacySources=null) {
  const handlers={};
  const self={registration:{scope},clients:{async matchAll(){return [{url:scope,postMessage:m=>env.messages.push(m)},{url:'https://example.test/other/',postMessage(){throw Error('wrong scope');}}];},async claim(){env.claimed++;}},addEventListener:(name,fn)=>handlers[name]=fn,skipWaiting(){throw Error('Forced activation prohibited');}};
  const ctx=vm.createContext({self,caches:env.caches,fetch:env.fetch,crypto:webcrypto,URL,Request,Response,AbortController,Uint8Array,setTimeout:(fn,ms)=>setTimeout(fn,ms>=120000?ms:0),clearTimeout,atob});
  let program=source.replace(manifestPattern,(_,a,b,c)=>a+JSON.stringify(manifestOf(files))+c).replace(/const version = '[^']+'/,`const version = '${version}'`);
  if (legacySources) program=program.replace(/(\/\* legacy-art:start \*\/\s*)\{[\s\S]*?\}(\s*\/\* legacy-art:end \*\/)/,(_,a,b)=>a+JSON.stringify(legacySources)+b);
  vm.runInContext(program,ctx);
  async function fire(name,data={}){let result;handlers[name]({...data,waitUntil:p=>result=p,respondWith:p=>result=p});return result;}
  return {install:()=>fire('install'),activate:()=>fire('activate'),query:()=>fire('message',{data:{type:'dt-offline-query'},source:{postMessage:m=>env.messages.push(m)}}),repair:()=>fire('message',{data:{type:'dt-offline-repair'}}),get:(p,mode='same-origin')=>fire('fetch',{request:{method:'GET',url:url(p),mode}})};
}
const files={'index.html':'new shell','app.js':'new code','art-hero.js':'big identical art','other.js':'other unchanged'};
test('legacy cache migration verifies identical bytes, downloads only changed paths, and retains old version until activation',async()=>{
  const e=environment();await e.seed(oldName,{'index.html':'old shell','app.js':'old code','art-hero.js':files['art-hero.js'],'other.js':files['other.js']});e.online(files);
  const w=worker(e,files);await w.install();
  assert.deepEqual(e.downloads,[url('index.html'),url('app.js')]);assert.equal(e.peak,1);
  assert.ok(e.stores.has(oldName));assert.equal(e.claimed,0);
  assert.equal(e.messages.at(-1).phase,'ready');assert.equal(e.messages.at(-1).reused,2);assert.equal(e.messages.at(-1).downloaded,2);
  assert.equal(await (await w.get('?launch=abc','navigate')).text(),files['index.html']);
  await w.activate();assert.ok(!e.stores.has(oldName));assert.equal(e.claimed,1);
  e.online({});assert.equal(await (await w.get('art-hero.js')).text(),files['art-hero.js']);
});
test('failed upgrade leaves active cache untouched and retry reuses partial verified content',async()=>{
  const e=environment();await e.seed(oldName,{'index.html':'old shell','art-hero.js':files['art-hero.js']});e.online({'index.html':files['index.html']});
  const w=worker(e,files);await assert.rejects(w.install(),/Offline/);
  assert.ok(e.stores.has(oldName));assert.equal(e.claimed,0);assert.equal(e.messages.at(-1).phase,'failed');
  assert.match(e.messages.at(-1).error,/app\.js: Offline/);assert.equal(e.downloads.filter(u=>u===url('app.js')).length,3);assert.ok(e.stores.get(shared).has(key('index.html',files['index.html'])));
  e.online(files);e.downloads.length=0;const retry=worker(e,files);await retry.install();assert.ok(!e.downloads.includes(url('index.html')));assert.ok(!e.downloads.includes(url('art-hero.js')));
});
test('future small update reuses shared immutable entries and keeps old release fetchable until activation',async()=>{
  const e=environment();e.online(files);const v1=worker(e,files);await v1.install();await v1.activate();
  const next={...files,'app.js':'next code'};e.online({'app.js':next['app.js']});e.downloads.length=0;
  const v2=worker(e,next,'0.53.55');await v2.install();assert.deepEqual(e.downloads,[url('app.js')]);
  assert.equal(await (await v1.get('app.js')).text(),files['app.js']);assert.equal(await (await v2.get('app.js')).text(),next['app.js']);
  assert.equal(e.stores.get(shared).size,5);await v2.activate();assert.equal(e.stores.get(shared).size,4);assert.ok(!e.stores.get(shared).has(key('app.js',files['app.js'])));
});
test('wrong network content is rejected; old cache remains and mismatched bytes are not stored',async()=>{
  const e=environment();await e.seed(oldName,{'index.html':'bad'});e.online({'index.html':'wrong deployment'});const w=worker(e,files);
  await assert.rejects(w.install(),/version mismatch/);assert.ok(e.stores.has(oldName));assert.ok(!e.stores.get(shared).has(key('index.html',files['index.html'])));
});
test('quota failure is reported without deleting active version or repeating failed writes',async()=>{
  const e=environment();await e.seed(oldName,{'index.html':'old shell'});e.online(files);e.quota=true;const w=worker(e,files);
  await assert.rejects(w.install(),/quota/);assert.ok(e.stores.has(oldName));assert.equal(e.downloads.length,1);assert.match(e.messages.at(-1).error,/storage/);
});
test('cold worker checks completeness, evicted resource cannot mix in newer bytes, repair recovers',async()=>{
  const e=environment();e.online(files);const w=worker(e,files);await w.install();await w.activate();
  const cold=worker(e,files);await cold.query();assert.equal(e.messages.at(-1).phase,'ready');
  e.stores.get(shared).delete(key('app.js',files['app.js']));await cold.query();assert.equal(e.messages.at(-1).phase,'failed');
  e.online({'app.js':'newer version'});assert.equal((await cold.get('app.js')).type,'error');assert.ok(!e.stores.get(shared).has(key('app.js',files['app.js'])));
  e.online(files);await cold.repair();assert.equal(e.messages.at(-1).phase,'ready');assert.equal(await (await cold.get('app.js')).text(),files['app.js']);
});
test('fresh install never reports ready until all verified files are present',async()=>{
  const e=environment();e.online(files);const w=worker(e,files);await w.install();
  assert.equal(e.downloads.length,Object.keys(files).length);assert.equal(e.peak,1);
  for(const m of e.messages.filter(m=>m.phase==='ready')) assert.equal(m.completed,m.total);
  assert.equal(e.claimed,0);await w.activate();assert.equal(e.claimed,1);
});

const artA=Buffer.from('RIFFfirstWEBP\x00\x01','latin1');
const artB=Buffer.from('RIFFsecondWEBP\x02\xff','latin1');
const oldArtCode=`window.diceThroneArt={a:"data:image/webp;base64,${artA.toString('base64')}",b:"data:image/webp;base64,${artB.toString('base64')}"};`;
const newArtCode='window.diceThroneArt={a:"./art/hero-1/001.webp",b:"./art/hero-1/002.webp"};';
const oldArtFiles={'index.html':'old shell','art-hero-1.js':oldArtCode,'app.js':'unchanged'};
const artFiles={'index.html':'new shell','art-hero-1.js':newArtCode,'app.js':'unchanged','art/hero-1/001.webp':artA,'art/hero-1/002.webp':artB};
const artSources={'hero-1':digest(oldArtCode)};
async function seedArt(env) {env.online(oldArtFiles);const old=worker(env,oldArtFiles,'0.53.53');await old.install();await old.activate();env.downloads.length=0;return old;}
test('artwork migration reconstructs exact images from a verified old catalogue with no image downloads',async()=>{
  const e=environment(),old=await seedArt(e);
  e.online({'index.html':artFiles['index.html'],'art-hero-1.js':newArtCode});
  const next=worker(e,artFiles,'0.53.54',artSources);await next.install();
  assert.deepEqual(e.downloads,[url('index.html'),url('art-hero-1.js')]);
  assert.equal(e.messages.at(-1).reused,3);
  assert.equal(await (await old.get('art-hero-1.js')).text(),oldArtCode);
  await next.activate();e.online({});
  const response=await next.get('art/hero-1/001.webp');assert.equal(response.headers.get('Content-Type'),'image/webp');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()),artA);
  assert.deepEqual(Buffer.from(await (await next.get('art/hero-1/002.webp')).arrayBuffer()),artB);
  assert.ok(!e.stores.get(shared).has(key('art-hero-1.js',oldArtCode)));
});
test('artwork migration rejects a mismatching candidate and downloads the new bytes',async()=>{
  const e=environment();await seedArt(e);
  const changed=Buffer.from('RIFFnewerWEBP\x02\xff','latin1');
  const nextFiles={...artFiles,'art/hero-1/002.webp':changed};e.online(nextFiles);
  const next=worker(e,nextFiles,'0.53.54',artSources);await next.install();
  assert.deepEqual(e.downloads,[url('index.html'),url('art-hero-1.js'),url('art/hero-1/002.webp')]);
  assert.deepEqual(Buffer.from(await (await next.get('art/hero-1/002.webp')).arrayBuffer()),changed);
});
test('fresh artwork installation fetches image files when old bundles are absent',async()=>{
  const e=environment();e.online(artFiles);const next=worker(e,artFiles,'0.53.54',artSources);await next.install();
  assert.deepEqual(e.downloads,Object.keys(artFiles).map(url));assert.equal(e.peak,1);
});
test('interrupted artwork migration preserves the live release and reuses migrated bytes on retry',async()=>{
  const e=environment(),old=await seedArt(e);
  const changed=Buffer.from('changed');const nextFiles={...artFiles,'art/hero-1/002.webp':changed};
  e.online({'index.html':nextFiles['index.html'],'art-hero-1.js':newArtCode});
  await assert.rejects(worker(e,nextFiles,'0.53.54',artSources).install(),/Offline/);
  assert.ok(e.stores.get(shared).has(key('art/hero-1/001.webp',artA)));
  assert.equal(await (await old.get('art-hero-1.js')).text(),oldArtCode);
  e.online({'art/hero-1/002.webp':changed});e.downloads.length=0;
  const retry=worker(e,nextFiles,'0.53.54',artSources);await retry.install();assert.deepEqual(e.downloads,[url('art/hero-1/002.webp')]);
  await retry.activate();assert.ok(!e.stores.get(shared).has(key('art-hero-1.js',oldArtCode)));
});
