const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const docs = path.join(__dirname, '../docs');
const read = file => fs.readFileSync(path.join(docs, file), 'utf8');
const elements = new Map();
function makeElement() {
  return {
    dataset: {}, addEventListener() {}, querySelectorAll: () => [], querySelector: () => null,
    append() {}, replaceChildren() {}, classList: {toggle() {}, add() {}, remove() {}},
    style: {setProperty() {}}
  };
}
function getElement(id) {
  if (!elements.has(id)) elements.set(id, makeElement());
  return elements.get(id);
}

const vmContext = vm.createContext({
  structuredClone, URL, DTGameSession: {active: true}, location: {hash: ''}, navigator: {},
  window: {addEventListener() {}, matchMedia: () => ({matches: false, addEventListener() {}})},
  document: {
    getElementById: getElement, querySelector: getElement, querySelectorAll: () => [],
    addEventListener() {}, createElement: makeElement
  },
  localStorage: {getItem: () => null, setItem() {}}
});
for (const [, file] of read('index.html').matchAll(/<script[^>]+src="\.\/([^"]+)"/g)) {
  if (!['game-session.js', 'install.js'].includes(file)) {
    vm.runInContext(read(file), vmContext, {filename: file});
  }
}
vm.runInContext(read('app.js'), vmContext, {filename: 'app.js'});
const {start, step, render} = vm.runInContext(`({
  start(heroes, rules = 'jan2027') {
    const initiative = [6, 1];
    state = createMatch(() => initiative.shift(), {heroes, rules, random: () => 0.37});
    for (const player of state.players) player.hand = [];
    names = heroNames(state);
    return state;
  },
  step(type, params = {}, dice = []) {
    let index = 0;
    state = transitionOnMatchScreen(state, {type, ...params}, () => dice[index++] ?? 3, () => 0.37);
    return state;
  },
  render
})`, vmContext);

function effect(id, {title, icon, action, count = 1, preview}) {
  render();
  const html = getElement('match').innerHTML;
  const row = html.split(`data-effect-row="${id}"`)[1]?.split('</details>')[0];
  assert.ok(row, `Missing ${id} effect group`);
  const heading = row.match(/<summary>(.*?)<\/summary>/)?.[1];
  assert.ok(heading?.includes(title), `Missing ${title} heading`);
  if (icon) assert.ok(heading.includes(`src="${icon}"`), `Missing token icon in ${title} heading`);
  assert.equal(row.split(`data-action="${action}"`).length - 1, count);
  if (preview) assert.ok(row.includes(`aria-label="View ${preview}"`));
  return row;
}

test('Forge keeps its heading when the actions shrink to one and disappears at zero', () => {
  for (const rules of ['jan2027', 'classic']) {
    const match = start([22, 0], rules);
    const player = match.players[0];
    match.stage = 'main1';
    Object.assign(player, {cp: 3, hand: [19], deck: [1]});
    const options = {title: 'The Mines and The Forge', action: 'forgemasterAction'};
    const row = effect('forge', {...options, count: 2, preview: 'Gold Ore'});
    assert.match(row,/data-action="forgemasterAction"[^>]*>[^]*?gold-ore\.webp[^]*?Put Gold Ore on the Forge/);
    assert.match(row,/aria-label="View Gold Ore"[^>]*>[^]*?gold-ore\.webp[^]*?<span>View<\/span>/);
    player.cp = 2;
    effect('forge', {...options, preview: 'Gold Ore'});
    player.hand = [];
    render();
    assert.doesNotMatch(getElement('match').innerHTML, /data-effect-row="forge"/);
    player.cp = 3;
    assert.match(effect('forge', options), /Spend 3 CP · draw 1 card/);
    step('forgemasterAction', {choice: 0});
    render();
    assert.doesNotMatch(getElement('match').innerHTML, /data-effect-row="forge"/);
  }
});

test('Forge counts, Ore actions and mining choices use the matching leaflet icons', () => {
  const match = start([22,0]);
  match.stage = 'main1';
  Object.assign(match.players[0],{cp:0,forgeOre:[19,20,28,34]});
  const row = effect('forge',{title:'The Mines and The Forge',action:'forgemasterAction',count:6});
  for (const [material,name,count] of [['gold','Gold',2],['diamond','Diamond',1],['ultimanium','Ultimanium',1]]) {
    assert.match(row,new RegExp(`src="[^"]+/${material}-ore.webp"[^>]*><span>Scrap ${name} Ore`));
    assert.match(heroTokenStrip(0),new RegExp(`title="${name} Ore">\\s*<img[^>]*${material}-ore.webp[^>]*><strong>${count}</strong>`));
  }
  assert.match(row,/gold-ore\.webp[^>]*><span>Craft Gold Helmet/);

  match.stage = 'forgeMine';
  match.forgeTask = {seat:0,all:true,kind:'mine',resume:'upkeep',cards:[19,28,34]};
  render();
  const html = getElement('match').innerHTML;
  for (const [id,material,name] of [[19,'gold','Gold'],[28,'diamond','Diamond'],[34,'ultimanium','Ultimanium']]) {
    assert.match(html,new RegExp(`data-action="forgeMineChoice" data-index="${id}"[^>]*>[^]*?${material}-ore.webp[^>]*><span>Reveal ${name} Ore`));
  }
  assert.match(html,/data-status="all"[^>]*>[^]*?gold-ore\.webp[^]*?diamond-ore\.webp[^]*?ultimanium-ore\.webp[^]*?<span>Reveal all Ore/);
});

test('Outcasts retain single-option Grim Pursuit, Corpses and Feathers headings', () => {
  let match = start([16, 0]);
  match.stage = 'offence';
  match.players[0].grim = 1;
  effect('grim', {title: 'Grim Pursuit', icon: './art/hero-17/027.webp', action: 'spendGrim'});

  match = start([17, 0]);
  match.stage = 'main1';
  match.players[0].corpses = 1;
  step('begin');
  step('roll', {}, [1, 4, 6, 6, 2]);
  step('declare', {ability: 'Corpse Explosion'});
  assert.equal(step('accept').stage, 'necroChoice');
  effect('necroChoice', {title: 'Corpses', icon: './art/hero-18/029.webp', action: 'necroChoice'});

  match = start([19, 0]);
  match.stage = 'main1';
  match.players[0].feather = 3;
  effect('feathers-0', {title: 'Feathers', icon: './art/hero-20/027.webp', action: 'spendFeather'});
});

test('Shape Shift displays one heading with its token icon before and during announcement', () => {
  const match = start([20, 0]);
  match.stage = 'main1';
  match.players[0].shapeShift = 1;
  const options = {title: 'Shape Shift', icon: './art/hero-21/029.webp', action: 'spendShapeShift', count: 2};
  effect('shape-shift-0', options);
  step('begin');
  step('roll', {}, [1, 2, 3, 5, 6]);
  assert.equal(step('declare', {ability: 'Ferocity'}).stage, 'announce');
  effect('shape-shift-0', options);
  const html = getElement('match').innerHTML;
  assert.equal(html.match(/data-effect-row="shape-shift-0"/g)?.length, 1);
  assert.equal(html.match(/data-action="spendShapeShift"/g)?.length, 2);
  assert.equal(step('spendShapeShift', {target: 0, status: 'bear'}).players[0].druidForm, 'bear');
});

function heroTokenStrip(seat) {
  const panel = getElement('match').innerHTML.split(`class="hero seat-${seat}"`)[1].split('</section>')[0];
  return panel.split('class="hero-token-strip"')[1]?.split('</div>')[0] ?? '';
}

test('Corpses remain visible at zero and Nevermore follows its holder with live Vitality', () => {
  const match = start([19, 17]);
  match.stage = 'main1';
  match.players[0].feather = 3;
  effect('feathers-0', {title: 'Feathers', icon: './art/hero-20/027.webp', action: 'spendFeather'});
  assert.match(heroTokenStrip(0), /class="hero-resource-summary"[^>]+aria-label="Nevermore · 0\/3"/);
  assert.match(heroTokenStrip(0), /class="token-icon circular-token-art" src="\.\/art\/hero-20\/027.webp"/);
  assert.match(heroTokenStrip(1), /class="hero-resource-summary"[^>]+aria-label="Corpses · 0\/10"/);
  assert.doesNotMatch(heroTokenStrip(1), /Nevermore/);

  step('spendFeather', {target: 0, status: 'activate'});
  const moved = step('activateNevermore', {target: 1, status: 'move'});
  moved.players[0].nevermoreVitality = 2;
  moved.players[1].corpses = 4;
  render();
  assert.doesNotMatch(heroTokenStrip(0), /Nevermore/);
  assert.match(heroTokenStrip(1), /aria-label="Corpses · 4\/10"/);
  assert.match(heroTokenStrip(1), /class="hero-resource-summary"[^>]+aria-label="Nevermore · 2\/3"/);

  moved.players[0].feather = 3;
  step('spendFeather', {target: 0, status: 'activate'});
  step('activateNevermore', {target: 0, status: 'move'});
  render();
  assert.match(heroTokenStrip(0), /aria-label="Nevermore · 0\/3"/);
  assert.doesNotMatch(heroTokenStrip(1), /Nevermore/);
});

test('Nevermore markers distinguish both Raveness owners when they share a hero panel', () => {
  const match = start([19, 19]);
  match.players[0].nevermoreSeat = 1;
  render();
  assert.doesNotMatch(heroTokenStrip(0), /Nevermore/);
  assert.match(heroTokenStrip(1), /aria-label="Nevermore \(P1\) · 0\/3"/);
  assert.match(heroTokenStrip(1), /aria-label="Nevermore \(P2\) · 0\/3"/);
});

test('Singles retain single-option Potion, Reject, Ocean and Cheer headings', () => {
  let match = start([40, 0]);
  match.stage = 'alchemistPotions';
  match.pending = {name: 'Transmute', damage: 4};
  match.alchemistSpend = {seat: 0, defensive: false, slot: 'Transmute', extra: 0};
  match.players[0].potions = [{id: 1, key: 'punchify', slot: 'Transmute', index: 0}];
  effect('punchify', {title: 'Punchify', icon: './art/hero-41/027.webp', action: 'spendPotion'});

  match = start([41, 0]);
  match.players[0].rejects = [5];
  match.stage = 'offence';
  effect('rejects', {title: 'Activate a Reject', action: 'activateReject', preview: 'Wormy'});

  match = start([42, 0]);
  match.stage = 'upkeep';
  match.players[0].strengthOcean = 1;
  effect('ocean', {title: 'Ocean', icon: './art/hero-43/027.webp', action: 'spendOcean'});

  match = start([43, 0]);
  match.stage = 'offence';
  match.dice = [1, 2, 3, 4, 5];
  match.players[0].cheer = 1;
  effect('cheer', {title: 'Cheer', icon: './art/hero-44/026.webp', action: 'open-effect-dice'});
});

test('a Reject preview does not leave an empty group when January priority blocks activation', () => {
  const match = start([0, 41]);
  match.players[1].rejects = [1];
  step('begin');
  step('roll', {}, [1, 1, 1, 2, 4]);
  step('declare', {ability: 'Smack'});
  step('accept');
  assert.equal(step('resolveTarget').stage, 'defence');
  render();
  assert.doesNotMatch(getElement('match').innerHTML, /data-effect-row="rejects"/);
});
