const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const docs = path.join(__dirname, '../docs');
const match = vm.createContext({structuredClone});
const html = fs.readFileSync(path.join(docs, 'index.html'), 'utf8');
for (const [, file] of html.matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine)\.js)"/g)) {
  vm.runInContext(fs.readFileSync(path.join(docs, file), 'utf8'), match, {filename: file});
}
const app = fs.readFileSync(path.join(docs, 'app.js'), 'utf8');
vm.runInContext(app.slice(app.indexOf('function effectPriorityView('), app.indexOf('function transitionWithRerolls(')), match);
const {createMatch, transitionOnMatchScreen, cardChoices, cardActor, legal, startSideDamage, upkeepIncoming, grantStatus} = vm.runInContext(
  '({createMatch, transitionOnMatchScreen, cardChoices, cardActor, legal, startSideDamage, upkeepIncoming, grantStatus})', match);
const random = () => 0.37;
const plain = value => JSON.parse(JSON.stringify(value));

function begin(heroes = [0, 0], rules = 'jan2027', active = 0) {
  const initiative = active === 0 ? [6, 1] : [1, 6];
  const state = createMatch(() => initiative.shift(), {heroes, random, rules});
  for (const player of state.players) Object.assign(player, {hand: [], cp: 5});
  return state;
}

function step(state, type, params = {}, dice = [3]) {
  let index = 0;
  return transitionOnMatchScreen(state, {type, ...params}, () => dice[index++] ?? 3, random);
}

function play(state, seat, id, desired = () => true) {
  const choice = cardChoices(state, seat, id).findIndex(desired);
  assert.notEqual(choice, -1, `No choice for card ${id}, seat ${seat}, in ${state.stage}`);
  return step(state, 'playCard', {seat, id, choice});
}

function announce(state, ability, faces) {
  state = step(state, 'begin');
  state = step(state, 'roll', {}, faces);
  state = step(state, 'declare', {ability});
  assert.equal(state.stage, 'announce');
  return state;
}

test('ordinary hero draws stop at the empty deck and classic matches still recycle their discard', () => {
  for (const [rules, expected] of [['jan2027', [18]], ['classic', [18, 12, 13]]]) {
    let state = begin([0, 0], rules);
    Object.assign(state.players[0], {hand: [5], deck: [18], discard: [12, 13]});
    state = play(state, 0, 5);
    assert.deepEqual([...state.players[0].hand].sort((a,b)=>a-b), [...expected].sort((a,b)=>a-b));
    assert.deepEqual([...state.players[0].discard], rules==='jan2027'?[12,13,5]:[5]);
  }
});

test('an empty Hero deck keeps the Income CP and Krampus can still recycle the Reject deck', () => {
  let state = begin([0, 41]);
  Object.assign(state.players[1], {deck: [], discard: [12], rejectDeck: [], rejectDiscard: [3], rejects: [], gift: 1});
  state.stage = 'main';
  state = step(step(state, 'endMain'), 'next');
  assert.equal(state.active, 1);
  assert.deepEqual(plain(state.income), {cp: 1, drawn: 0});
  state = step(state, 'spendGift');
  assert.deepEqual([...state.players[1].rejects], [3]);
  assert.deepEqual([...state.players[1].discard], [12]);
});

test('offensive announcement gives priority to the turn player between every opposing action', () => {
  let state = announce(begin([0, 0], 'jan2027', 1), 'Smack', [1, 1, 1, 2, 4]);
  state.players[0].hand = [9, 8];
  state.players[1].hand = [9];
  const cp = state.players[0].cp;
  assert.equal(cardActor(state), 1);
  assert.equal(step(state, 'playCard', {seat: 0, id: 9, choice: 0}), state);
  state = step(state, 'accept');
  assert.equal(state.response.january, 'offence');
  assert.equal(state.response.seat, 0);
  state = play(plain(state), 0, 9);
  assert.equal(state.players[0].cp, cp + 2);
  assert.equal(cardActor(state), 1);
  assert.equal(step(state, 'playCard', {seat: 0, id: 8, choice: 0}), state);
  state = play(state, 1, 9);
  state = step(state, 'accept');
  assert.equal(state.response.seat, 0);
  state = step(state, 'passResponse');
  assert.equal(state.stage, 'targeting');
  assert.equal(step(state, 'playCard', {seat: 0, id: 8, choice: 0}), state);
});

test('a subsidiary roll accepts die changes and blocks other actions from both seats', () => {
  let state = announce(begin(), 'Overpower', [6, 6, 1, 2, 3]);
  state = step(state, 'accept');
  state = step(state, 'rollEffect', {}, [1, 2, 3]);
  assert.equal(state.stage, 'effectResponse');
  state.players[0].hand = [8, 9];
  state.players[1].hand = [8, 9];
  assert.equal(cardChoices(state, 0, 9).length, 0);
  state = play(state, 0, 8, choice => choice.i === 0 && choice.v === 2);
  state = step(state, 'resolveEffect');
  assert.equal(state.response.january, 'dice');
  assert.equal(cardChoices(state, 1, 9).length, 0);
  state = play(state, 1, 8, choice => choice.i === 0 && choice.v === 3);
  assert.equal(cardActor(state), 0);
  assert.equal(state.pending.effectDice[0], 3);
  state = step(state, 'resolveEffect');
  assert.equal(state.stage, 'targeting');
  assert.ok(!state.response);
});

test('defensive dice and final damage use separate response windows with active-player priority', () => {
  let state = announce(begin(), 'Smack', [1, 1, 1, 2, 4]);
  state = step(step(state, 'accept'), 'resolveTarget');
  state.players[1].hand = [8, 10];
  assert.equal(cardChoices(state, 1, 8).length, 0);
  state = step(state, 'defend', {}, [1, 2, 3]);
  assert.equal(state.stage, 'defenceResponse');
  assert.equal(cardActor(state), 0);
  state = step(state, 'resolveDefence');
  assert.equal(state.response.january, 'defence');
  assert.equal(cardChoices(state, 1, 10).length, 0);
  state = step(state, 'passResponse');
  assert.equal(state.stage, 'damage');
  state = step(state, 'settle');
  assert.equal(state.response.january, 'damage');
  state = play(state, 1, 10, choice => choice.target === 1);
  assert.equal(cardActor(state), 0);
  state = step(state, 'settle');
  assert.equal(state.stage, 'main');
  assert.equal(state.players[1].hp, 50);
});

test('isolated damage permits prevention and rejects unrelated CP or status actions', () => {
  let state = begin();
  Object.assign(state.players[1], {hand: [7, 9, 10], poison: 1});
  startSideDamage(state, 1, 3, 'Powder Keg');
  assert.equal(step(state, 'playCard', {seat: 1, id: 9, choice: 0}), state);
  state = step(state, 'resolveSideDamage');
  assert.equal(state.response.january, 'isolated');
  assert.equal(cardChoices(state, 1, 7).length, 0);
  assert.equal(cardChoices(state, 1, 9).length, 0);
  state = play(state, 1, 10, choice => choice.target === 1);
  state = step(state, 'resolveSideDamage');
  assert.equal(state.players[1].hp, 50);
});

test('Bad Tidings closes the between-effects CP window and honours pre-activation Coal removal', () => {
  for (const before of [false, true]) {
    let state = announce(begin([41, 0]), 'Bad Tidings', [1, 2, 4, 5, 6]);
    Object.assign(state.players[1], {coal: before ? 4 : 1, hand: [9]});
    state = step(state, 'accept');
    if(before){
      state = play(state, 1, 9);
      state = step(state, 'accept');
    }else state = step(state, 'passResponse');
    state = step(state, 'finishKrampusAbility');
    assert.equal(state.stage, 'krampusPrepared');
    assert.equal(cardChoices(state, 1, 9).length, 0);
    assert.equal(state.players[1].coal, before ? 3 : 4);
    assert.equal(state.pending.damage, before ? 6 : 8);
  }
});

test('standard phase and Ultimate lockouts keep the quiet flow free of response prompts', () => {
  let state = announce(begin(), 'Rage!', [6, 6, 6, 6, 6]);
  state.players[1].hand = [9];
  state = step(step(state, 'accept'), 'passResponse');
  assert.equal(state.stage, 'locked');
  assert.equal(cardChoices(state, 1, 9).length, 0);
  assert.ok(legal(state).settle);
  state = step(state, 'settle');
  assert.equal(state.stage, 'offence');
  assert.equal(cardChoices(state, 1, 9).length, 0);
});

test('Invisibility and Recourse II take effect at the defence choice and cannot reopen it', () => {
  for (const [hero, setup, spend] of [[30,{invisibility:true},'spendInvisibility'],
    [32,{battlePlan:2,upgrades:{defence:24}},'cyclopsRecourse']]) {
    let state = announce(begin([0,hero]), 'Sturdy Blow', [1,2,6,6,4]);
    Object.assign(state.players[1], setup);
    state = step(state,'accept');
    if(state.response)state=step(state,'passResponse');
    state = step(state,'resolveTarget');
    assert.equal(state.stage, 'defenceException');
    assert.equal(cardActor(state), 1);
    const skipped = step(state, 'skipDefence');
    assert.equal(skipped.stage, 'damage');
    assert.equal(step(skipped, spend), skipped);
    state = step(state, spend);
    assert.equal(state.stage, 'defence');
    state = step(state, 'defend', {}, [1,2,3,4]);
    assert.equal(state.stage, 'defenceResponse');
    assert.equal(step(state, spend), state);
  }
});

test('Guard Break resolves before Webbed checks for normal damage', () => {
  for (const face of [1,4]) {
    let state = announce(begin([0,30]), 'Smack', [1,2,3,4,5]);
    Object.assign(state.players[0], {guardBreak:1});
    Object.assign(state.players[1], {webbed:true});
    state = step(step(state,'accept'),'resolveTarget');
    assert.equal(state.stage, 'guardOffer');
    assert.equal(state.players[1].webbed, true);
    state = step(state, 'spendGuardBreak', {}, [face]);
    state = step(state, 'resolveGuardBreak');
    assert.equal(state.stage, 'damage');
    assert.equal(state.pending.undefendable, true);
    assert.equal(!!state.players[1].webbed, face === 4);
  }
});

test('Never Let Go! requires Support and Battle Plan under the January rules', () => {
  let state = begin([32,0]);
  state.players[0].hand=[27];
  state = step(step(state, 'begin'), 'roll', {}, [1,2,3,4,5]);
  assert.equal(cardChoices(state,0,27).length,0);
  Object.assign(state.players[0], {support:1,battlePlan:1});
  state = play(state, 0, 27, option=>option.i===0&&option.v===1);
  assert.equal(state.players[0].support,0);
  assert.equal(state.players[0].battlePlan,0);
  assert.equal(state.dice[0],1);
});

test('Donut and Strength of the Ocean heal during the effect, with the cap applied before Burn', () => {
  let state = begin([44,0]);
  state.stage='upkeep';
  Object.assign(state.players[0],{donut:1,hp:60,burn:true});
  state=step(state,'spendDonut',{},[4]);
  state=step(state,'resolveDonut');
  assert.equal(state.players[0].hp,60);
  assert.equal(state.upkeepDonutHeal,undefined);
  state=step(state,'resolveUpkeep');
  assert.equal(state.players[0].hp,58);

  state=begin([42,0]);
  state.stage='upkeep';
  Object.assign(state.players[0],{strengthOcean:2,hp:58,burn:true});
  state=step(state,'spendOcean',{amount:2});
  assert.equal(state.players[0].hp,60);
  assert.equal(state.upkeepOceanHeal,undefined);
  state=step(state,'resolveUpkeep');
  assert.equal(state.players[0].hp,58);
});

test('Holy Presence and Burn settle together in both rules profiles and both seat orders', () => {
  for (const [rules, active] of [['jan2027',0],['jan2027',1],['classic',0]]) {
    let state = begin(active===0?[10,0]:[0,10], rules, active);
    state.stage = 'upkeep';
    Object.assign(state.players[active], {hp:2, burn:true, holyPresence:2});
    state.players[1-active].hp = 2;
    state = step(state, 'resolveUpkeep');
    assert.deepEqual(Array.from(state.players, player=>player.hp), [2,2]);
    assert.equal(upkeepIncoming(state, 1-active), 2);
    state = step(plain(state), 'resolveUpkeep');
    assert.deepEqual(Array.from(state.players, player=>player.hp), [0,0]);
    assert.equal(state.winner, 'Draw');
  }
});

test('both Wounds use one Blessing and roll for each removal after the damage', () => {
  let state = begin([0,20]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:1, blessing:true, wound:2});
  state = step(step(state,'checkWound'),'checkWound');
  assert.equal(state.players[0].blessing, true);
  assert.equal(state.woundRoll, undefined);
  state = step(state, 'resolveUpkeep', {}, [4]);
  assert.equal(state.stage, 'woundRoll');
  assert.equal(state.players[0].hp, 1);
  assert.equal(!!state.players[0].blessing, false);
  assert.equal(state.players[0].wound, 2);
  state = step(plain(state), 'resolveWound', {}, [6]);
  assert.equal(state.players[0].wound, 1);
  assert.equal(state.stage, 'woundRoll');
  state = step(state, 'resolveWound');
  assert.equal(state.players[0].wound, 0);
  assert.equal(state.players[0].hp, 1);
  assert.equal(state.stage, 'main1');
  assert.equal(state.winner, null);
});

test('Regenerate can heal after Wound is queued and before Upkeep damage lands', () => {
  let state = begin([0,20]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:1, wound:2, regenerate:1});
  state = step(step(state, 'checkWound'), 'checkWound');
  state = step(state, 'checkRegenerate');
  assert.equal(state.players[0].hp, 3);
  state = step(state, 'resolveUpkeep');
  assert.equal(state.players[0].hp, 1);
  assert.equal(state.stage, 'woundRoll');
});

test('Bleed rolls and removals happen first and Protect sees the combined Bleed and Burn damage', () => {
  let state = begin([5,11]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:3, burn:true, bleed:2, protect:1});
  state = step(state, 'resolveUpkeep', {}, [2,5]);
  assert.deepEqual([...state.bleedRoll], [2,5]);
  state = step(state, 'resolveBleed');
  assert.equal(state.players[0].bleed, 1);
  assert.equal(state.players[0].hp, 3);
  assert.equal(upkeepIncoming(state), 3);
  state = step(state, 'protect');
  assert.equal(upkeepIncoming(state), 1);
  state = step(state, 'resolveUpkeep');
  assert.equal(state.players[0].hp, 2);
  assert.equal(state.stage, 'main1');
});

test('Phoenix Burn shares one damage application with Burn and a replacement gets its own check', () => {
  let state = begin([0,35]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:2, burn:true, blessing:true});
  grantStatus(state.players[0],'phoenixBurn');
  state = step(state, 'checkPhoenixBurn');
  assert.equal(state.players[0].hp, 2);
  assert.equal(state.jeanBurnRoll, undefined);
  state = step(state, 'resolveUpkeep');
  assert.equal(state.players[0].hp, 1);
  assert.equal(state.stage, 'jeanBurnRoll');
  state.players[0].hp = 10;
  state.players[0].phoenixBurn = false;
  grantStatus(state.players[0], 'phoenixBurn');
  state = step(step(state, 'rollPhoenixBurn', {}, [6]), 'resolvePhoenixBurn');
  assert.equal(state.stage, 'upkeep');
  assert.equal(state.players[0].phoenixBurn, true);
  state = step(step(state, 'checkPhoenixBurn'), 'resolveUpkeep');
  assert.equal(state.players[0].hp, 8);
  state = step(step(state,'rollPhoenixBurn',{},[6]),'resolvePhoenixBurn');
  assert.equal(!!state.players[0].phoenixBurn, false);
  assert.equal(state.stage, 'main1');
});

test('Nanobot spends Synth and clears Nanites before its damage settles with Burn', () => {
  let state = begin([9,0]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:2, burn:true, synth:4, bots:{nanobot:1}});
  Object.assign(state.players[1], {hp:1, nanite:1});
  state = step(state, 'artificerAction', {status:'nano'});
  assert.equal(state.players[0].synth, 2);
  assert.equal(state.players[1].nanite, 0);
  assert.equal(state.players[1].hp, 1);
  assert.equal(upkeepIncoming(state, 1), 1);
  state.artUpkeep.collected = true;
  state = step(state, 'resolveUpkeep');
  assert.equal(state.winner, 'Draw');
});

test('the non-active player can spend Evasive against queued Upkeep damage after priority passes', () => {
  let state = begin([10,1]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:2,burn:true,holyPresence:2});
  Object.assign(state.players[1], {hp:2,evasive:1});
  state = step(state, 'resolveUpkeep');
  assert.ok(!state.response);
  assert.equal(step(state, 'evadeUpkeep'), state);
  state = step(state, 'resolveUpkeep');
  assert.equal(state.response.january, 'damage');
  assert.equal(state.response.seat, 1);
  state = step(plain(state), 'evadeUpkeep', {}, [1]);
  assert.equal(state.evasionSeat, 1);
  state = step(state, 'resolveEvade');
  assert.equal(upkeepIncoming(state,0), 2);
  assert.equal(upkeepIncoming(state,1), 0);
  state = step(state, 'resolveUpkeep');
  assert.equal(state.winner, 'Moon Elf wins');
  assert.equal(state.players[1].hp, 2);
});

test('an isolated Time Bomb can end the match before ordinary Upkeep damage', () => {
  let state = begin([10,25]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:4,holyPresence:2});
  state.players[1].hp = 2;
  state = step(state, 'resolveUpkeep');
  assert.equal(upkeepIncoming(state,1), 2);
  startSideDamage(state,0,4,'Time Bomb',false,{keepPending:true});
  state = step(state, 'resolveSideDamage');
  assert.equal(state.winner, 'Black Widow wins');
  assert.equal(state.players[1].hp, 2);
});

test('Cursed damage shares a lethal hit with Burn, without becoming preventable', () => {
  let state = begin([8,0]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp:3, cursed:true, burn:true, blessing:true, evasive:1});
  const combined = step(state, 'resolveUpkeep');
  assert.equal(combined.players[0].hp, 1);
  assert.equal(!!combined.players[0].blessing, false);
  assert.equal(combined.winner, null);
  state.players[0].blessing = false;
  state = step(state, 'evadeUpkeep', {}, [1]);
  state = step(state, 'resolveEvade');
  assert.equal(upkeepIncoming(state), 0);
  state = step(state, 'resolveUpkeep');
  assert.equal(state.winner, 'Barbarian wins');
});
