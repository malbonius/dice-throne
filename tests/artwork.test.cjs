const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const crypto=require('node:crypto');
const docs=path.join(__dirname,'../docs');
const read=p=>fs.readFileSync(path.join(docs,p));
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const source=JSON.parse(fs.readFileSync(path.join(__dirname,'../tools/artwork-migration-source.json'),'utf8'));
const worker=read('service-worker.js').toString();
const manifest=new Map(JSON.parse(worker.match(/\/\* manifest:start \*\/\s*(\[[\s\S]*?\])\s*\/\* manifest:end \*\//)[1]).map(([p,h,b])=>[p,{hash:h,bytes:b}]));
function catalogue(){
  const context=vm.createContext({window:{}});
  const scripts=[...read('index.html').toString().matchAll(/<script src="\.\/(art-[^"/]+\.js)"/g)].map(m=>m[1]);
  assert.equal(scripts.length,48);
  for(const name of scripts){const js=read(name).toString();assert.doesNotMatch(js,/data:image\//);vm.runInContext(js,context,{filename:name});}
  return context.window.diceThroneArt;
}
function flatten(value,out=[]){
  if(typeof value==='string') out.push(value);
  else if(value&&typeof value==='object') for(const child of Object.values(value)) flatten(child,out);
  else assert.fail('Unexpected artwork lookup value: '+value);
  return out;
}
test('all 45 hero catalogues retain board, leaflet, die and unique-card arrays',()=>{
  const art=catalogue();
  for(const key of ['boards','fullBoards','leaflets','dice','uniqueCards']) assert.equal(art[key].length,45,key);
  for(let i=0;i<45;i++) {
    assert.equal(art.dice[i].length,6,`dice ${i}`);assert.equal(art.leaflets[i].length,2,`leaflets ${i}`);
    assert.ok(art.uniqueCards[i].length>0,`unique cards ${i}`);
  }
  assert.equal(art.sharedCards.length,18);assert.equal(art.marvelSharedCards.length,18);
  for(const k of ['cursedPirateFullBoard','werewolfFullBoard','jeanDarkFullBoard','bearDruidFullBoard','catDruidFullBoard','manifestDice','gambitAces','deadpoolShoot','krampusRejects']) assert.ok(art[k],k);
});
const retiredArtwork = 'art/hero-37/029.webp'; // Superseded single Manifest die image; original source inventory remains historical.
test('every retained image slot resolves to a verified offline WebP',()=>{
  const {heroCardBacks,lokiIllusionBack,krampusRejectsBack,forgemasterOre,duelistFootwork,...original}=catalogue();
  const refs=flatten(original).map(p=>{assert.match(p,/^\.\/art\/[a-z0-9-]+\/\d{3}\.webp$/);return p.slice(2);});
  assert.equal(refs.length,1372);assert.equal(new Set(refs).size,1372);
  const expected=new Map(source.images.map(([p,h,b])=>[p,{hash:h,bytes:b}]));
  assert.equal(expected.size,1373);
  assert.ok(expected.delete(retiredArtwork));
  assert.deepEqual(new Set(refs),new Set(expected.keys()));
  const correctedFaces = new Set([
    'art/hero-6/020.webp','art/hero-6/021.webp',
    'art/hero-20/003.webp','art/hero-20/008.webp',
    'art/hero-21/003.webp',
    'art/hero-22/003.webp','art/hero-22/004.webp','art/hero-22/008.webp',
    'art/hero-23/003.webp','art/hero-23/008.webp',
    'art/hero-25/004.webp',
    'art/hero-40/004.webp','art/hero-40/005.webp','art/hero-40/006.webp','art/hero-40/008.webp',
    'art/hero-42/003.webp','art/hero-42/004.webp','art/hero-42/005.webp',
    'art/hero-44/004.webp','art/hero-44/005.webp','art/hero-44/008.webp'
  ]);
  for(const p of refs){
    const bytes=read(p), row={hash:digest(bytes),bytes:bytes.length};
    assert.equal(bytes.subarray(0,4).toString(),'RIFF',p);
    assert.equal(bytes.subarray(8,12).toString(),'WEBP',p);
    assert.deepEqual(manifest.get(p),row,p);
    if(correctedFaces.has(p))assert.notEqual(row.hash,expected.get(p).hash,p);
    else assert.deepEqual(row,expected.get(p),p);
  }
});
test('migration map pins all 47 old catalogue hashes and the release precaches every extracted image',()=>{
  const map=JSON.parse(worker.match(/\/\* legacy-art:start \*\/\s*(\{[\s\S]*?\})\s*\/\* legacy-art:end \*\//)[1]);
  assert.equal(Object.keys(map).length,47);assert.deepEqual(map,source.sources);
  assert.equal(manifest.size,1584);assert.ok(manifest.has("game-session.js"));assert.ok(manifest.has("app.js"));assert.equal([...manifest.keys()].filter(p=>p.startsWith('art/')).length,1427);
  assert.ok([...manifest].filter(([p])=>/^art-.*\.js$/.test(p)).reduce((sum,[,r])=>sum+r.bytes,0)<60000);
});

test('Forgemaster Ore icons have their own transparent WebP assets in the offline cache',()=>{
  const {forgemasterOre}=catalogue();
  assert.deepEqual(Object.keys(forgemasterOre),['goldOre','diamondOre','ultimaniumOre']);
  for(const material of ['gold','diamond','ultimanium']){
    const p=`art/hero-23/${material}-ore.webp`;
    assert.equal(forgemasterOre[`${material}Ore`],`./${p}`);
    const bytes=read(p);
    assert.equal(bytes.subarray(8,12).toString(),'WEBP',p);
    assert.equal(bytes.subarray(12,16).toString(),'VP8L',p);
    assert.ok(bytes[24]&0x10,`${p} declares an alpha channel`);
    assert.deepEqual(manifest.get(p),{hash:digest(bytes),bytes:bytes.length},p);
  }
});

test('all five Footwork positions have distinct transparent artwork in track order and in the offline cache',()=>{
  const {duelistFootwork}=catalogue();
  const steps=['prevent','draw','neutral','attack-1','attack-3'];
  assert.deepEqual(Array.from(duelistFootwork),steps.map(step=>`./art/hero-22/footwork-${step}.webp`));
  const hashes=new Set();
  for (const url of duelistFootwork) {
    const p=url.slice(2), bytes=read(p), hash=digest(bytes);
    assert.equal(bytes.subarray(8,16).toString(),'WEBPVP8L',p);
    assert.ok(bytes[24]&0x10,`${p} declares an alpha channel`);
    assert.deepEqual(manifest.get(p),{hash,bytes:bytes.length},p);
    hashes.add(hash);
  }
  assert.equal(hashes.size,steps.length);
});

test('all hero deck backs and both special decks have verified offline images',()=>{
  const {heroCardBacks,lokiIllusionBack,krampusRejectsBack}=catalogue();
  const roster=fs.readdirSync(path.join(docs,'portraits')).filter(name=>name.endsWith('.webp')).map(name=>name.slice(0,-5));
  assert.equal(roster.length,45);
  assert.deepEqual(Object.keys(heroCardBacks).sort(),roster.sort());
  for(const id of roster) assert.equal(heroCardBacks[id],`./art/card-backs/${id}.webp`);
  assert.equal(lokiIllusionBack,'./art/card-backs/loki-illusion.webp');
  assert.equal(krampusRejectsBack,'./art/card-backs/krampus-rejects.webp');
  for(const url of [...Object.values(heroCardBacks),lokiIllusionBack,krampusRejectsBack]){
    const p=url.slice(2),bytes=read(p);
    assert.equal(bytes.subarray(8,12).toString(),'WEBP',p);
    assert.deepEqual(manifest.get(p),{hash:digest(bytes),bytes:bytes.length},p);
  }
});

test('obsolete Manifest sheet retired without changing the six live face images or migration ordinals',()=>{
  const art=catalogue();
  assert.equal(art.manifestDie,undefined);
  assert.deepEqual(Array.from(art.manifestDice),Array.from({length:6},(_,i)=>`./art/hero-37/${String(i+30).padStart(3,'0')}.webp`));
  assert.ok(!manifest.has(retiredArtwork));
  for(const name of ['icons/die-192.png','icons/die-512.png']) assert.ok(!manifest.has(name));
  assert.doesNotMatch(read('match-ui.css').toString(),/\.card-token-choices\b/);
  assert.match(read('app.js').toString(),/key==='manifestDie'\?art\.manifestDice\[/);
});
