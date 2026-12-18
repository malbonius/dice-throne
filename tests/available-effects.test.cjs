const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const docs = path.join(__dirname, '../docs');
const read = file => fs.readFileSync(path.join(docs, file), 'utf8');
const elements = new Map();
function makeElement() {
  const handlers = new Map();
  return {
    dataset: {}, addEventListener(type, handler) { handlers.set(type, handler); },
    dispatch(type, target) { handlers.get(type)({target}); },
    querySelectorAll: () => [], querySelector: () => null, focus() {},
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
    assert.match(row,/aria-label="View Gold Ore"[^>]*>View<\/button>/);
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
  assert.match(row,/gold-ore\.webp[^>]*><img[^>]*hero-23\/028\.webp[^>]*><span>Craft Gold Helmet/);
  assert.match(row,/gold-ore\.webp[^>]*><img[^>]*hero-23\/029\.webp[^>]*><span>Craft Gold Shield/);

  match.stage = 'forgeMine';
  match.forgeTask = {seat:0,all:true,kind:'mine',resume:'upkeep',cards:[19,28,34]};
  render();
  const html = getElement('match').innerHTML;
  for (const [id,material,name] of [[19,'gold','Gold'],[28,'diamond','Diamond'],[34,'ultimanium','Ultimanium']]) {
    assert.match(html,new RegExp(`data-action="forgeMineChoice" data-index="${id}"[^>]*>[^]*?${material}-ore.webp[^>]*><span>Reveal ${name} Ore`));
  }
  assert.match(html,/data-status="all"[^>]*>[^]*?gold-ore\.webp[^]*?diamond-ore\.webp[^]*?ultimanium-ore\.webp[^]*?<span>Reveal all Ore/);
});

function armourMode(slot, value) {
  const ui=getElement('match');
  const control=ui.innerHTML.match(new RegExp(`<input[^>]*data-forge-armour="${slot}" value="${value}"[^>]*>`))?.[0];
  assert.ok(control);
  return control;
}

function chooseArmour(slot, value) {
  assert.doesNotMatch(armourMode(slot,value), / disabled/);
  const input={dataset:{forgeArmour:slot},value:String(value),checked:true};
  input.closest=selector=>selector==='input[data-forge-armour]'?input:null;
  getElement('match').dispatch('change',input);
}

function clickArmourButton(action) {
  const ui=getElement('match');
  const control=ui.innerHTML.match(new RegExp(`<button[^>]*data-action="${action}"([^>]*)>(.*?)</button>`));
  assert.ok(control);
  const target={dataset:{action,choice:control[1].match(/data-choice="(\d+)"/)?.[1]},textContent:control[2]};
  target.closest=selector=>selector.startsWith('button[')?target:null;
  ui.dispatch('click',target);
  return control[2];
}

test('Masterwork previews each piece and commits the selection only once', () => {
  for (const [die,helmet,shield] of [[4,1,2],[6,2,3],[6,3,1]]) {
    const match = start([0,22]);
    Object.assign(match.players[1],{cp:0,armor:{helm:helmet,shield}});
    step('begin');
    step('roll', {}, [1,1,1,2,4]);
    step('declare', {ability:'Smack'});
    step('accept');
    step('resolveTarget');
    assert.equal(step('defend', {}, [die]).stage,'defenceResponse');
    let result = step('resolveDefence');
    if (result.response) result=step('passResponse');
    assert.equal(result.stage,'forgeMasterwork');
    const helmetPath = `./art/hero-23/0${26 + helmet * 2}.webp`;
    const shieldPath = `./art/hero-23/0${27 + shield * 2}.webp`;
    const choices=vm.runInContext('forgemaster.armorChoices(state,true)',vmContext);
    const chosen=choices.findIndex(c=>c.slots.length===2&&c.doubled.includes('helm')&&c.doubled.length===(die===6?2:1));
    const expected=choices[chosen];
    render();
    const ui=getElement('match');
    assert.ok(ui.innerHTML.includes(helmetPath)&&ui.innerHTML.includes(shieldPath));
    assert.match(ui.innerHTML,/data-action="forgeMasterwork"[^>]*>Skip armour<\/button>/);
    assert.match(armourMode('helm',0),/ checked/);
    assert.match(armourMode('shield',0),/ checked/);
    assert.ok(ui.innerHTML.includes(`Double<small>${expected.damage} return damage</small>`));
    assert.ok(ui.innerHTML.includes(`Prevent up to ${expected.prevention}</small>`));
    assert.equal((ui.innerHTML.match(/data-action="forgeMasterwork"/g)??[]).length,1);
    const pendingBefore=structuredClone(result.pending);
    if (die===6) {
      assert.equal(clickArmourButton('forge-armour-double-both'),'Double both');
      assert.match(armourMode('helm',2),/ checked/);
      assert.match(armourMode('shield',2),/ checked/);
      assert.match(ui.innerHTML,/data-action="forge-armour-double-both" aria-pressed="true"/);
    } else {
      assert.doesNotMatch(ui.innerHTML,/data-action="forge-armour-double-both"/);
      chooseArmour('shield',1);
      assert.match(armourMode('helm',1),/ disabled/);
      chooseArmour('helm',2);
      assert.match(armourMode('shield',2),/ disabled/);
    }
    assert.deepEqual(structuredClone(result.pending),pendingBefore);
    const gross=result.pending.grossDamage;
    assert.equal(clickArmourButton('forgeMasterwork'),`Apply · ${expected.damage} return damage · prevent up to ${expected.prevention} damage`);
    result=vm.runInContext('state',vmContext);
    assert.equal(result.stage,'damage');
    assert.equal(result.pending.armorResolved,true);
    assert.equal(result.pending.returnDamage,expected.damage);
    assert.equal(result.pending.damage,gross-expected.prevention);
    assert.equal(step('forgeMasterwork',{choice:chosen}),result);
    result=step('settle');
    if(result.response)result=step('passResponse');
    assert.notEqual(result.stage,'forgeArmor');
    assert.equal(result.players[0].hp,50-expected.damage);
    assert.equal(result.players[1].hp,50-gross+expected.prevention);
  }
});

test('ordinary armour shows only the piece that can activate against undefendable damage', () => {
  const match=start([0,22]);
  match.stage='damage';
  match.pending={name:'Test attack',attack:true,undefendable:true,grossDamage:5,damage:5,returnDamage:0};
  match.players[1].armor={helm:3,shield:3};
  assert.equal(step('settle').stage,'forgeArmor');
  render();
  const ui=getElement('match');
  assert.doesNotMatch(ui.innerHTML,/data-forge-armour="helm"|value="2"[^>]*>\s*<span>Double/);
  chooseArmour('shield',1);
  assert.equal(clickArmourButton('forgeArmor'),'Apply · prevent up to 2 damage');
  const result=vm.runInContext('state',vmContext);
  assert.equal(result.pending.damage,3);
  assert.equal(result.pending.returnDamage,0);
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
  return panel.split('class="hero-token-strip"')[1]?.split('data-action="open-hero-details"')[0] ?? '';
}

function heroTokenRows(seat) {
  return Object.fromEntries([...heroTokenStrip(seat).matchAll(/<div class="hero-(permanent|attached)-tokens">(.*?)<\/div>/gs)]
    .map(([,row,contents])=>[row,contents]));
}

test('Freezer and Forge each sit in a dedicated row above attached tokens', () => {
  const match = start([34,22]);
  match.players[0].iceShard = 2;
  Object.assign(match.players[1],{burn:1,armor:{helm:2,shield:0}});
  render();
  const ice = heroTokenRows(0);
  const forge = heroTokenRows(1);
  for (const rows of [ice,forge]) assert.deepEqual(Object.keys(rows),['permanent','attached']);
  assert.match(ice.permanent,/data-action="inspect-freezer"/);
  assert.match(ice.attached,/aria-label="Ice Shards 2\/5"/);
  assert.match(forge.permanent,/data-action="open-forge"/);
  assert.match(forge.attached,/aria-label="Diamond Helmet"/);
  assert.match(forge.attached,/aria-label="Burn"/);
  assert.doesNotMatch(ice.permanent + forge.permanent,/class="hero-token-button"/);
  assert.doesNotMatch(ice.attached + forge.attached,/class="(freezer-summary|hero-resource-summary)"/);
  match.players[0].iceShard = 0;
  render();
  assert.deepEqual(Object.keys(heroTokenRows(0)),['permanent']);
});

test('Krampus has a permanent Reject count even with no Rejects or attached tokens', () => {
  for (const seat of [0,1]) {
    const match=start(seat?[0,41]:[41,0]);
    const player=match.players[seat];
    player.rejects=[];
    render();
    assert.deepEqual(Object.keys(heroTokenRows(seat)),['permanent']);
    const permanent=()=>heroTokenRows(seat).permanent;
    assert.match(permanent(),/data-action="open-deck"[^>]+data-location="rejects"[^>]+aria-label="Rejects · 0\/3 in play/);
    assert.match(permanent(),/krampus-rejects\.webp[^>]*><strong>0\/3<\/strong>/);
    player.gift=1;
    player.rejects=[0,1,2];
    render();
    assert.deepEqual(Object.keys(heroTokenRows(seat)),['permanent','attached']);
    assert.match(permanent(),/<strong>3\/3<\/strong>/);
    assert.match(heroTokenRows(seat).attached,/aria-label="Gift 1\/3"/);
    assert.doesNotMatch(heroTokenStrip(1-seat),/data-location="rejects"/);
  }
});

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
  assert.match(heroTokenRows(1).permanent, /Corpses · 4\/10.*Nevermore · 2\/3/);

  moved.players[0].feather = 3;
  step('spendFeather', {target: 0, status: 'activate'});
  step('activateNevermore', {target: 0, status: 'move'});
  render();
  assert.match(heroTokenStrip(0), /aria-label="Nevermore · 0\/3"/);
  assert.doesNotMatch(heroTokenStrip(1), /Nevermore/);
});

test('Nevermore creates a permanent row above existing tokens on its current holder only', () => {
  const match = start([19,0]);
  match.stage = 'main1';
  Object.assign(match.players[0],{feather:3,poison:1});
  match.players[1].burn = 1;
  render();
  assert.deepEqual(Object.keys(heroTokenRows(0)),['permanent','attached']);
  assert.match(heroTokenRows(0).permanent,/Nevermore/);
  assert.deepEqual(Object.keys(heroTokenRows(1)),['attached']);

  step('spendFeather',{target:0,status:'activate'});
  step('activateNevermore',{target:1,status:'move'});
  render();
  assert.deepEqual(Object.keys(heroTokenRows(0)),['attached']);
  assert.match(heroTokenRows(0).attached,/aria-label="Poison ×1"/);
  assert.deepEqual(Object.keys(heroTokenRows(1)),['permanent','attached']);
  assert.match(heroTokenRows(1).permanent,/Nevermore/);
  assert.match(heroTokenRows(1).attached,/data-seat="1" data-index="1" aria-label="Burn"/);
});

test('Nevermore markers distinguish both Raveness owners when they share a hero panel', () => {
  const match = start([19, 19]);
  match.players[0].nevermoreSeat = 1;
  render();
  assert.doesNotMatch(heroTokenStrip(0), /Nevermore/);
  assert.match(heroTokenStrip(1), /aria-label="Nevermore \(P1\) · 0\/3"/);
  assert.match(heroTokenStrip(1), /aria-label="Nevermore \(P2\) · 0\/3"/);
});

test('Footwork has its own row and follows Reposition while Coal uses round artwork', () => {
  const match = start([21,19]);
  match.players[1].nevermoreSeat=0;
  match.players[0].coal=2;
  render();
  const check = (position,icon) => {
    const {permanent,attached} = heroTokenRows(0);
    assert.match(permanent,/Nevermore · 0\/3.*<span class="hero-footwork-row">/);
    assert.ok(permanent.includes(`aria-label="Footwork · ${position}"`));
    assert.ok(permanent.includes(`src="./art/hero-22/footwork-${icon}.webp"`));
    assert.match(attached,/aria-label="Coal 2\/4"[^>]*><img class="token-icon circular-token-art" src="\.\/art\/hero-42\/025.webp"/);
  };
  check('Neutral','neutral');
  step('chooseUpkeepEffect',{status:'reposition'});
  step('reposition',{choice:3});
  render();
  check('+3 attack damage','attack-3');
});

test('Footwork bonuses show the applicable positions on the resolution button and in the log', () => {
  for (const [attackStep,defenceStep,attackArt,defenceArt] of [[1,-1,'attack-1','draw'],[2,-2,'attack-3','prevent']]) {
    const match=start([21,21]);
    match.stage='main1';
    match.players[0].footwork=attackStep;
    match.players[1].footwork=defenceStep;
    step('begin');
    step('roll',{},[1,2,3,3,3]);
    step('declare',{ability:'Blade Flurry'});
    step('accept');
    step('resolveTarget');
    step('defend',{},[1,2,3,1]);
    assert.equal(step('resolveDefence').stage,'damage');
    render();
    const button=getElement('match').innerHTML.match(/data-action="settle"[^>]*>.*?Apply Footwork bonus.*?<\/button>/)?.[0];
    assert.ok(button?.includes(`footwork-${attackArt}.webp`));
    assert.ok(button?.includes(`footwork-${defenceArt}.webp`));
    step('settle');
    render();
    const log=getElement('match').innerHTML.split('class="action-log"')[1];
    assert.ok(log.includes(`footwork-${attackArt}.webp`));
    assert.ok(log.includes(`footwork-${defenceArt}.webp`));
  }
});

test('Potion summaries stack by type while the inventory preserves attachment slots', () => {
  const match = start([40,0]);
  match.stage='offence';
  match.players[0].upgrades.Transmute=19;
  match.players[0].potions=[
    {id:1,key:'punchify',slot:'Transmute',index:0},
    {id:2,key:'punchify',slot:'Transmute',index:1},
    {id:3,key:'punchify',slot:'Chain Reaction',index:0},
    {id:4,key:'bolsterate',slot:'defence',index:0}
  ];
  render();
  const {attached} = heroTokenRows(0);
  assert.equal(attached.match(/hero-41\/027\.webp/g)?.length,1);
  assert.match(attached,/aria-label="Punchify ×3"[^>]*Transmute II slot 1, Transmute II slot 2, Chain Reaction slot 1[^>]*><img[^>]*><small class="token-count" aria-hidden="true">3<\/small>/);
  assert.match(attached,/aria-label="Bolsterate ×1"/);
  const html = getElement('match').innerHTML;
  assert.match(html,/Slot 1 · Punchify/);
  assert.match(html,/Slot 2 · Punchify/);
  assert.match(html,/aria-label="Punchify ×2"[^>]*><img[^>]*><small aria-hidden="true">2<\/small>/);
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
