// Run from anywhere. Update the version and manifest paths in service-worker.js for each release.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const docs = path.resolve(__dirname,'../docs');
const worker = path.join(docs,'service-worker.js');
const source = fs.readFileSync(worker,'utf8');
const pattern = /(\/\* manifest:start \*\/\s*)(\[[\s\S]*?\])(\s*\/\* manifest:end \*\/)/;
const match = source.match(pattern);
if (!match) throw Error('Manifest block missing');
const paths = JSON.parse(match[2]).map(row=>row[0]);
if (new Set(paths).size!==paths.length || paths.some(p=>!p || p.startsWith('/') || p.split('/').includes('..'))) throw Error('Invalid manifest paths');
const version = source.match(/const version = '([^']+)'/)[1];
const html = fs.readFileSync(path.join(docs,'index.html'),'utf8');
if (!html.includes(`data-version="${version}"`) || !html.includes(`Playtest ${version}`)) throw Error('Version mismatch in index.html');
const app = fs.readFileSync(path.join(docs,'app.js'),'utf8');
if (!app.includes(`const gameVersion = '${version}';`)) throw Error('Version mismatch in app.js');
for (const [, p] of html.matchAll(/<script src="\.\/([^"?]+)"/g)) if (!paths.includes(p)) throw Error('Uncached script: '+p);
// All URL-only artwork catalogues must resolve to explicitly cached images.
const cachedPaths = new Set(paths);
for (const name of fs.readdirSync(docs).filter(p=>/^art-.*\.js$/.test(p))) {
  const catalogue = fs.readFileSync(path.join(docs,name),'utf8');
  if (/data:image\/[^;]+;base64,/.test(catalogue)) throw Error('Embedded artwork is no longer supported: '+name);
  for (const [, p] of catalogue.matchAll(/['"]\.\/(art\/[^'"\s]+\.webp)['"]/g)) {
    if (!cachedPaths.has(p)) throw Error('Uncached artwork: '+p);
  }
}
const rows = paths.map(p=>{const bytes=fs.readFileSync(path.join(docs,p));return [p,crypto.createHash('sha256').update(bytes).digest('hex'),bytes.length];});
const generated = source.replace(pattern, (_,start,old,end)=>start+'[\n'+rows.map(row=>'  '+JSON.stringify(row)).join(',\n')+'\n]'+end);
if (process.argv.includes('--check')) {
  if (source!==generated) throw Error('Offline manifest stale; regenerate before releasing');
} else fs.writeFileSync(worker,generated);
console.log(`${rows.length} verified offline paths, ${rows.reduce((n,r)=>n+r[2],0)} bytes, v${version}`);
