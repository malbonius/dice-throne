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
const {createMatch, transitionOnMatchScreen, cardChoices, cardActor, actor, legal, startSideDamage, upkeepIncoming, grantStatus, forgemaster, cyclops} = vm.runInContext(
  '({createMatch, transitionOnMatchScreen, cardChoices, cardActor, actor, legal, startSideDamage, upkeepIncoming, grantStatus, forgemaster, cyclops})', match);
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
  assert.equal(state.stage, 'announce', ability);
  return state;
}

test('Support gives the chosen opponent control of their optional reroll', () => {
  for (const rules of ['jan2027','classic']) for (const owner of [0,1]) {
    const heroes=owner?[0,32]:[32,0];
    let state=begin(heroes,rules,1-owner);
    state.players[owner].support=1;
    state=announce(state,'Smack',[1,1,1,2,4]);
    if(rules==='jan2027'){
      state=step(state,'accept');
      assert.equal(state.response.seat,owner);
    }
    const choice=cyclops.supportChoices(state,owner).findIndex(c=>c.kind==='reroll'&&c.target===1-owner);
    assert.ok(choice>=0);
    const original=plain(state.dice);
    const offer=step(state,'spendSupport',{choice,effectSeat:state.response?undefined:cardActor(state)===owner?undefined:owner},[6]);
    assert.deepEqual(plain(offer.dice),original,'Making an offer cannot change the roll');
    assert.equal(offer.players[owner].support,0);
    assert.equal(actor(offer),1-owner);
    assert.equal(cardActor(offer),1-owner);
    assert.equal(legal(offer).declineSupportReroll,true);
    assert.equal(step(offer,'accept'),offer);
    assert.equal(step(offer,'resolveSupportReroll',{index:5}),offer);
    const declined=step(plain(offer),'declineSupportReroll');
    assert.deepEqual(plain(declined.dice),original);
    assert.equal(declined.players[owner].support,0);
    assert.equal(declined.stage,'announce');
    assert.equal(declined.supportReroll,undefined);
    const rerolled=step(plain(offer),'resolveSupportReroll',{index:2},[6]);
    assert.deepEqual(plain(rerolled.dice),[1,1,6,2,4]);
    assert.equal(rerolled.players[owner].support,0);
    assert.equal(rerolled.stage,'offence');
    assert.equal(rerolled.pending,null);
    assert.equal(rerolled.supportReroll,undefined);
  }
});

test('Support may reroll the spender’s own die, and an opposed-roll recipient can select only their die', () => {
  for (const rules of ['jan2027','classic']) {
    let state=begin([32,37],rules);
    state.players[0].support=2;
    state=step(state,'begin');
    state=step(state,'roll',{},[1,2,3,4,5]);
    const own=cyclops.supportChoices(state,0).findIndex(c=>c.kind==='reroll'&&c.index===3);
    state=step(state,'spendSupport',{choice:own},[6]);
    assert.deepEqual(plain(state.dice),[1,2,3,6,5]);
    assert.equal(state.players[0].support,1);
    assert.equal(state.supportReroll,undefined);

    state.pending={attack:true,name:'Hand to Hand',damage:5,grossDamage:5,returnDamage:0};
    state.stage='rogueSkyward';
    state.rogueRoll={kind:'skyward',seat:1,dice:[4,2],resume:'defence'};
    const choice=cyclops.supportChoices(state,0).findIndex(c=>c.kind==='reroll'&&c.target===1);
    const offer=step(state,'spendSupport',{choice,effectSeat:cardActor(state)===0?undefined:0},[5]);
    assert.ok(offer.supportReroll);
    assert.deepEqual(plain(offer.rogueRoll.dice),[4,2]);
    assert.equal(step(offer,'resolveSupportReroll',{index:1}),offer);
    const result=step(offer,'resolveSupportReroll',{index:0},[5]);
    assert.deepEqual(plain(result.rogueRoll.dice),[5,2]);
    assert.equal(result.stage,'rogueSkyward');
    assert.equal(result.players[0].support,0);
  }
});

test('Quick Footwork can change Duelist’s Guard Break roll before it resolves', () => {
  for (const rules of ['jan2027','classic']) {
    let state=begin([21,0],rules);
    state=step(state,'reposition',{choice:3});
    state=step(state,'resolveUpkeep');
    state.players[0].guardBreak=1;
    state.players[0].hand=[32];
    state=announce(state,'Blade Flurry',[1,2,3,3,3]);
    state=step(state,'accept');
    state=step(state,'resolveTarget');
    assert.equal(state.stage,'guardOffer');
    state=step(state,'spendGuardBreak',{},[2]);
    assert.equal(state.stage,'guardBreakRoll');
    assert.deepEqual(plain(state.guardBreakRoll),[2]);
    assert.deepEqual(plain(cardChoices(state,0,32).map(choice=>[choice.i,choice.v])),[[0,4],[0,5]]);
    state=play(state,0,32,choice=>choice.v===5);
    assert.deepEqual(plain(state.guardBreakRoll),[5]);
    assert.deepEqual(plain(state.dice),[1,2,3,3,3]);
    assert.equal(state.players[0].cp,4);
    state=step(state,'resolveGuardBreak');
    assert.equal(state.stage,'damage');
    assert.equal(state.pending.undefendable,true);
  }
});

test('Quick Draw grants Reload from an empty stack in both rules profiles and seats', () => {
  for (const rules of ['jan2027','classic']) for (const seat of [0,1]) {
    const heroes=seat===0?[12,0]:[0,12];
    let state=begin(heroes,rules,seat);
    assert.equal(state.stage,'upkeep');
    assert.equal(state.players[seat].reload??0,0);
    state=step(plain(state),'resolveUpkeep');
    assert.equal(state.players[seat].reload,1);
    assert.equal(state.players[1-seat].reload??0,0);

    state.stage='discard';
    state=step(state,'next');
    if(state.stage==='upkeep')state=step(state,'resolveUpkeep');
    state.stage='discard';
    state=step(state,'next');
    assert.equal(state.active,seat);
    assert.equal(state.stage,'upkeep');
    state=step(state,'resolveUpkeep');
    assert.equal(state.players[seat].reload,2);
    const capped=begin(heroes,rules,seat);
    capped.players[seat].reload=2;
    assert.equal(step(capped,'resolveUpkeep').players[seat].reload,2);
  }
});

test('January Quick Draw can resolve alongside another Upkeep effect without granting Reload twice', () => {
  let state=begin([0,12],'jan2027',1);
  state.players[1].burn=true;
  assert.equal(legal(state).chooseUpkeepEffect,true);
  state=step(state,'chooseUpkeepEffect',{status:'quickDraw'});
  assert.equal(state.players[1].reload,1);
  assert.equal(state.players[1].hp,50);
  state=step(plain(state),'resolveUpkeep');
  assert.equal(state.players[1].reload,1);
  assert.equal(state.players[1].hp,48);
  assert.equal(state.stage,'main1');
});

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

test('Skyward grants one paid reroll per January dice response and returns priority to the attacker', () => {
  for (const active of [0,1]) {
    const defender = 1-active;
    const heroes = active===0?[0,37]:[37,0];
    let state = announce(begin(heroes,'jan2027',active), 'Smack', [1,1,1,2,4]);
    state = step(step(step(state,'accept'),'resolveTarget'),'skipDefence');
    assert.equal(state.stage,'damage');
    state.players[defender].skyward=1;
    state.players[defender].cp=2;
    state = step(state,'settle');
    assert.equal(state.response.january,'damage');
    state = step(state,'spendSkyward',{},[1,4]);
    assert.equal(state.rogueRoll.seat,defender);
    assert.equal(state.players[defender].skyward,0);
    assert.equal(cardActor(state),active);
    assert.equal(step(state,'rerollSkyward',{},[6]),state);
    assert.ok(!legal(state).rerollSkyward);

    state = step(state,'resolveRogueRoll');
    assert.equal(state.response.january,'dice');
    assert.equal(state.response.seat,defender);
    assert.equal(legal(state).rerollSkyward,true);
    state = step(plain(state),'rerollSkyward',{},[5]);
    assert.deepEqual(plain(state.rogueRoll.dice),[5,4]);
    assert.equal(state.players[defender].cp,1);
    assert.equal(state.players[active].cp,5);
    assert.equal(cardActor(state),active);
    assert.equal(step(state,'rerollSkyward',{},[6]),state);
    assert.equal(state.pending.returnDamage,0);

    state.players[active].hand=[8,9];
    assert.equal(cardChoices(state,active,9).length,0);
    state = play(state,active,8,c=>c.i===1&&c.v===5);
    assert.deepEqual(plain(state.rogueRoll.dice),[5,5]);
    state = step(state,'resolveRogueRoll');
    assert.equal(state.response.seat,defender);
    const passed = step(state,'passResponse');
    assert.equal(passed.players[defender].cp,1);
    assert.equal(passed.pending.prevention,4);
    assert.equal(passed.rogueRoll,undefined);

    state = step(state,'rerollSkyward',{},[6]);
    assert.deepEqual(plain(state.rogueRoll.dice),[6,5]);
    assert.equal(state.players[defender].cp,0);
    state = step(state,'resolveRogueRoll');
    assert.equal(state.stage,'damage');
    assert.ok(!state.response);
    assert.equal(state.rogueRoll,undefined);
    assert.equal(state.pending.returnDamage,3);
    assert.equal(step(state,'rerollSkyward'),state);
  }
});

test('a transferred Skyward uses the holder’s CP in Classic', () => {
  let state = announce(begin([0,1],'classic'), 'Smack', [1,1,1,2,4]);
  state = step(step(step(state,'accept'),'resolveTarget'),'skipDefence');
  state.players[1].skyward=1;
  state = step(state,'spendSkyward',{},[1,4]);
  assert.equal(legal(state).rerollSkyward,true);
  state = step(state,'rerollSkyward',{},[6]);
  assert.deepEqual(plain(state.rogueRoll.dice),[6,4]);
  assert.equal(state.players[1].cp,4);
  assert.equal(state.players[0].cp,5);
  state = step(state,'resolveRogueRoll');
  assert.equal(state.pending.returnDamage,3);
});

test('Cyclops resolves printed gains and Leadership bonuses without a January “then” window', () => {
  for (const {ability,faces,upgrade,damage,battle,support,focus} of [
    {ability:'Teamwork',faces:[1,4,4,5,6],damage:7,support:2},
    {ability:'Regroup',faces:[1,2,3,4,6],damage:6,battle:2,support:1},
    {ability:'Target Acquired',faces:[1,1,1,2,6],upgrade:19,damage:5,focus:2},
    {ability:'Strafe',faces:[6,6,6,6,1],damage:5,battle:3,focus:1},
    {ability:'Optic Blast!',faces:[6,6,6,6,6],damage:11,battle:3,support:1,focus:2}
  ]) {
    let state=begin([32,0]);
    Object.assign(state.players[0],{leadershipPlayed:1,leadershipTurn:state.turn});
    if(upgrade)state.players[0].upgrades[ability]=upgrade;
    state=announce(state,ability,faces);
    state=step(state,'accept');
    assert.equal(state.stage,'cyclopsAbility',ability);
    assert.equal(state.cyclopsTask,null,ability);
    assert.equal(state.players[0].battlePlan,battle??0,ability);
    assert.equal(state.players[0].support,support??0,ability);
    assert.equal(state.pending.damage,damage,ability);
    assert.equal(state.pending.focusFire,focus,ability);
    assert.ok(!state.players[1].focusFire,ability);
    assert.equal(step(state,'cyclopsContinue'),state,ability);
    state=step(state,'finishCyclopsAbility');
    if(state.stage==='targeting')state=step(state,'resolveTarget');
    assert.equal(state.players[1].focusFire??0,focus??0,ability);
    assert.equal(state.pending.damage,damage+(focus??0),ability);
  }
});

test('No Matter What! and Hold! finish within a January card play and retain the Classic break', () => {
  for (const rules of ['jan2027','classic']) {
    let state=begin([32,0],rules);
    Object.assign(state.players[0],{hand:[25,33],deck:[1,2,3,4,5],leadershipPlayed:1,leadershipTurn:state.turn});
    state=announce(state,'Hand to Hand',[1,2,3,4,6]);
    state=step(state,'accept');
    state=play(state,0,25);
    if(rules==='classic') {
      assert.equal(state.pending.damage,6);
      assert.equal(state.cyclopsTask.queue[0].kind,'then');
      state=step(state,'cyclopsContinue');
    }
    assert.equal(state.pending.damage,8);
    assert.equal(state.stage,'targeting');
    state=play(state,0,33);
    if(rules==='classic') {
      assert.equal(state.players[0].deck.length,4);
      assert.equal(state.cyclopsTask.queue[0].kind,'then');
      state=step(state,'cyclopsContinue');
    }
    assert.equal(state.players[0].deck.length,2);
    assert.deepEqual(plain(state.players[0].hand),[5,4,3]);
    assert.equal(state.stage,'targeting');
    assert.equal(state.players[0].leadershipPlayed,3);
    assert.ok(!state.response);
  }

  let state=begin([0,32]);
  Object.assign(state.players[1],{hand:[33],deck:[1,2],leadershipPlayed:1,leadershipTurn:state.turn});
  state=announce(state,'Smack',[1,1,1,2,4]);
  state=step(state,'accept');
  assert.equal(state.response.january,'offence');
  state=play(state,1,33);
  assert.deepEqual(plain(state.players[1].hand),[2,1]);
  assert.equal(state.stage,'announce');
  assert.equal(cardActor(state),0);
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

test('Sabotage and Sabotage II inflict one Time Bomb on two or more Widows', () => {
  const cases = [
    {faces:[1, 2, 3], bombs:0, prevention:2, retaliation:1},
    {faces:[1, 6, 1], bombs:0, prevention:2, retaliation:0},
    {faces:[1, 6, 2], bombs:0, prevention:2, retaliation:0},
    {faces:[6, 6, 3], bombs:1, prevention:0, retaliation:1},
    {faces:[6, 6, 6], bombs:1, prevention:0, retaliation:0},
    {faces:[1, 6, 2, 3], upgraded:true, bombs:0, prevention:2, retaliation:1},
    {faces:[1, 6, 6, 3], upgraded:true, bombs:1, prevention:1, retaliation:1},
    {faces:[6, 6, 6, 6], upgraded:true, bombs:1, prevention:0, retaliation:0},
  ];
  for (const rules of ['jan2027', 'classic']) {
    for (const {faces, upgraded, bombs, prevention, retaliation} of cases) {
      let state = begin([0, 25], rules);
      state.players[1].upgrades = upgraded ? {Infiltrate:20, defence:25} : {Infiltrate:20};
      state = announce(state, 'Smack', [2, 1, 3, 2, 6]);
      state = step(step(state, 'accept'), 'resolveTarget');
      state = step(state, 'defend', {}, faces);
      assert.deepEqual(plain(state.defenceDice), faces);
      state = step(state, 'resolveDefence');
      assert.equal(state.stage, 'damage');
      const timers = state.players[0].timeBombTimers ?? [];
      assert.deepEqual(Array.from(timers, bomb => bomb.ticks), bombs ? [2] : [], `${rules} · ${faces}`);
      assert.equal(state.pending.prevention, prevention);
      assert.equal(state.pending.returnDamage, retaliation);
    }
  }
});

test('four upgrades grant one Sabotage II reroll for the defender’s selected dice', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = announce(begin([25, 0], rules, 1), 'Smack', [1, 1, 1, 2, 4]);
    const defender = state.players[0];
    defender.upgrades = {'Baton Strike':19, Infiltrate:20, defence:25};
    state = step(step(state, 'accept'), 'resolveTarget');
    state = step(state, 'defend', {}, [1, 4, 5, 6]);
    const reroll = options => step(state, 'widowDefenceReroll', options, [6, 2]);
    assert.deepEqual(plain(state.defenceDice), [1, 4, 5, 6]);
    assert.equal(reroll({indices:[0, 3]}), state);
    assert.equal(step(state, 'resolveDefence').stage, 'damage');

    state.players[0].upgrades.Hacked = 22;
    if (rules === 'jan2027') {
      assert.equal(reroll({indices:[0, 3]}), state);
      state = step(state, 'resolveDefence');
      assert.equal(state.response.january, 'defence');
      assert.equal(state.response.seat, 0);
    }
    assert.equal(reroll({indices:[0, 0]}), state);
    state = reroll({indices:[0, 3]});
    assert.deepEqual(plain(state.defenceDice), [6, 4, 5, 2]);
    assert.equal(state.pending.widowDefenceRerolled, true);
    assert.equal(reroll({indices:[1]}), state);
    state = step(state, 'resolveDefence');
    assert.equal(state.stage, 'damage');
    assert.equal(state.pending.returnDamage, 2);
    assert.equal(state.pending.prevention, 1);
  }
});

test('The Mines and The Forge offer no actions during Discard in either rules profile', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = begin([forgemaster.id, 0], rules);
    Object.assign(state.players[0], {forgeOre:[19, 28, 34], hand:[1], deck:[2, 3]});
    state.stage = 'main';
    const draw = forgemaster.choices(state, 0).findIndex(({kind}) => kind === 'draw');
    assert.notEqual(draw, -1);
    state = step(state, 'endMain');
    assert.equal(state.stage, 'discard');
    assert.equal(forgemaster.choices(state, 0).length, 0);
    assert.equal(step(state, 'forgemasterAction', {choice:draw}), state);
    state = step(state, 'sell', {id:1});
    assert.deepEqual(plain(state.players[0].discard), [1]);
  }
});

test('January Forgemaster can scrap Ore to reroll after receiving defence priority', () => {
  let state = announce(begin([0, forgemaster.id]), 'Smack', [1, 1, 1, 2, 4]);
  state = step(state, 'accept');
  if (state.response) state = step(state, 'passResponse');
  state = step(state, 'resolveTarget');
  state.players[1].forgeOre = [28];
  assert.equal(state.stage, 'defence');
  assert.equal(step(state, 'forgemasterAction', {choice:0}), state);
  state = step(state, 'defend', {}, [1]);
  assert.equal(cardActor(state), 0);
  assert.equal(step(state, 'forgemasterAction', {choice:1}), state);
  state = step(state, 'resolveDefence');
  assert.equal(state.response.january, 'defence');
  const choice = forgemaster.choices(state, 1).findIndex(({kind}) => kind === 'reroll');
  assert.notEqual(choice, -1);
  state = step(state, 'forgemasterAction', {choice}, [4]);
  assert.deepEqual(plain(state.defenceDice), [4]);
  assert.deepEqual(plain(state.players[1].forgeOre), []);
  assert.deepEqual(plain(state.players[1].discard), [28]);
  assert.equal(cardActor(state), 0);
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
  assert.ok(state.log.some(line=>line.startsWith('Powder Keg → ')&&line.endsWith('3 incoming − 3 prevented = 0 damage.')));
});

test('Dark Phoenix can inflict Phoenix Burn through Paralyze while Mind Attack loses its Acuity gain', () => {
  for (const rules of ['jan2027','classic']) {
    let state = begin([35,36],rules);
    Object.assign(state.players[0],{darkPhoenix:true,paralyze:true});
    state = step(announce(state,'Mind Attack',[1,1,1,4,5]),'accept');
    assert.equal(state.stage,'jeanChoices');
    assert.equal(legal(state).jeanPassive,true);
    state = step(state,'jeanPassive',{status:'burn'});
    assert.equal(state.players[0].acuity,0);
    assert.equal(state.players[1].phoenixBurn??false,false);
    assert.ok(state.log.includes('Dark Phoenix chooses Phoenix Burn from her form passive.'));
    assert.ok(state.log.includes('Paralyze blocks the gain of Acuity from Mind Attack.'));
    state = step(state,'finishJeanAbility');
    assert.equal(state.stage,'targeting');
    state = step(plain(state),'resolveTarget');
    assert.equal(state.stage,'defence');
    assert.equal(state.players[1].phoenixBurn,true);
    assert.equal(state.players[1].hp,50);
    assert.ok(state.log.includes('Dark Phoenix inflicts Phoenix Burn on Psylocke after targeting.'));
  }
});

test('the combat log records a token cost, attack additions, reductions and actual prevention', () => {
  let state = begin([0,5]);
  Object.assign(state.players[0],{crit:true,wither:1});
  state.players[1].protect = true;
  state = step(announce(state,'Smack',[1,1,2,2,5]),'accept');
  if(state.response)state=step(state,'passResponse');
  state = step(state,'crit');
  assert.equal(state.players[0].crit,false);
  assert.ok(state.log.includes('Barbarian spends 1 Crit to add 4 attack damage.'));
  state = step(step(state,'resolveTarget'),'skipDefence');
  state = step(state,'settle');
  assert.equal(state.response.january,'damage');
  state = step(state,'protect');
  state = step(state,'settle');
  if(state.response)state=step(state,'passResponse');
  assert.equal(state.players[1].hp,46);
  assert.ok(state.log.includes('Paladin spends 1 Protect to prevent half the incoming damage.'));
  assert.ok(state.log.includes('Smack → Paladin: 6 base + 4 added − 1 reduced − 5 prevented = 4 damage.'));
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
    if (rules==='jan2027') state = step(state, 'chooseUpkeepEffect', {status:'holyPresence'});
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
  for (let index=0; index<2; index++) {
    state = step(state, 'chooseUpkeepEffect', {status:'checkWound'});
    state = step(state, 'checkWound');
  }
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
  state = step(state, 'chooseUpkeepEffect', {status:'bleed'});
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
  state = step(state, 'chooseUpkeepEffect', {status:'checkPhoenixBurn'});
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
  state = step(state, 'chooseUpkeepEffect', {status:'holyPresence'});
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
  assert.ok(state.log.includes('Moon Elf spends 1 Evasive against Upkeep damage.'));
  assert.ok(state.log.includes('Upkeep (Holy Presence) → Moon Elf: 2 incoming − 2 prevented = 0 damage.'));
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
  state = step(state, 'chooseUpkeepEffect', {status:'Cursed'});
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

test('an existing Powder Keg explodes before defence, while Thick Skin II can prevent its replacement', () => {
  for (const rules of ['jan2027','classic']) {
    let state = announce(begin([8,0],rules), 'Light the Fuse', [1,2,3,4,4]);
    Object.assign(state.players[1], {powderKeg:true,upgrades:{defence:28}});
    state = step(step(state,'accept'),'resolveTarget');
    assert.equal(state.stage, 'sideDamage');
    assert.equal(state.sideDamage.source, 'Powder Keg');
    assert.equal(state.sideDamage.resume, 'defence');
    assert.equal(step(state,'defend'), state);
    state = step(plain(state),'resolveSideDamage');
    assert.equal(state.players[1].hp, 47);
    assert.equal(state.players[1].powderKeg, true);
    state = step(step(state,'defend',{},[4,4,1]),'resolveDefence');
    assert.equal(state.stage, 'preventStatus');
    state = step(state,'preventStatus',{status:'powderKeg'});
    assert.equal(!!state.players[1].powderKeg, false);
    assert.equal(state.players[1].hp, 51);
    state = step(state,'settle');
    assert.equal(state.stage, 'main');
    assert.equal(state.players[1].hp, 44);
  }
});

test('Parlay blocks Light the Fuse damage while its duplicate Keg still goes off', () => {
  let state = announce(begin([8,0]), 'Light the Fuse', [1,2,3,4,4]);
  state.players[0].parlay = true;
  state.players[1].powderKeg = true;
  state = step(step(state,'accept'),'resolveTarget');
  assert.equal(state.sideDamage.source, 'Powder Keg');
  state = step(state,'resolveSideDamage');
  assert.equal(state.players[1].hp,47);
  assert.equal(state.pending.damage,0);
  state = step(state,'settle');
  assert.equal(state.players[1].hp,47);
  assert.equal(state.players[1].powderKeg,true);
});

test('Cursed triggers before collateral settles and before the end-of-roll Vine hit', () => {
  let state = begin([14,8]);
  state.players[1].cursed = true;
  state.players[0].powderKeg = true;
  state = announce(state,'Carpet Bomb',[1,1,2,6,6]);
  state = step(step(state,'accept'),'resolveTarget');
  assert.equal(state.sideDamage.source, 'Powder Keg');
  assert.equal(state.sideDamage.seat,0);
  state = step(state,'resolveSideDamage');
  assert.equal(state.players[0].hp,47);
  assert.equal(state.players[1].hp,50);
  state = step(state,'settle');
  assert.equal(state.players[1].hp,48);
  assert.equal(state.players[0].powderKeg,true);

  state = begin([14,8]);
  state.players[1].cursed = true;
  Object.assign(state.players[0],{powderKeg:true,barbed:true});
  Object.assign(state,{stage:'offence',dice:[1,2,3,4,5],attempts:1,vineAttempts:1});
  state = step(state,'end');
  assert.equal(state.sideDamage.source,'Powder Keg');
  state = step(state,'resolveSideDamage');
  assert.equal(state.sideDamage.source,'Barbed Vine');
  assert.equal(state.players[0].hp,47);
});

test('a failed Blind triggers Cursed, whereas Déjà Vu and the Profiteer restart skip it', () => {
  let state = begin([1,8]);
  state.players[1].cursed = true;
  state.players[0].blind = true;
  state = announce(state,'Longbow',[1,1,1,2,4]);
  state = step(step(state,'accept',{},[1]),'resolveBlind');
  assert.equal(state.stage,'main');
  assert.equal(state.players[0].powderKeg,true);

  state = begin([27,8]);
  state.players[1].cursed = true;
  state.players[0].dejaVu = true;
  state = step(step(state,'begin'),'spendDejaVu');
  assert.equal(state.stage,'offence');
  assert.equal(!!state.players[0].powderKeg,false);

  state = begin([14,8]);
  state.players[1].cursed = true;
  state = announce(state,'Profiteer',[4,4,5,1,2]);
  state = step(step(step(state,'accept'),'rollEffect',{},[6]),'resolveEffect');
  assert.equal(state.stage,'offence');
  assert.equal(!!state.players[0].powderKeg,false);
});

test('Crit Bash locks out Panther, Rogue and Forgemaster defensive passives', () => {
  for (const [hero, setup, field, expected] of [
    [24,{kineticEnergy:7},'kineticEnergy',7],
    [37,{ionicEnergy:0},'ionicEnergy',0],
    [22,{armor:{helm:0,shield:3}},'armor',{helm:0,shield:3}]
  ]) {
    let state = announce(begin([0,hero]), 'Crit Bash', [6,6,6,6,2]);
    Object.assign(state.players[1],setup);
    state = step(state,'accept');
    if(state.response)state=step(state,'passResponse');
    assert.equal(state.stage,'locked');
    state = step(state,'settle');
    assert.equal(state.stage,'offence');
    assert.equal(state.players[1].hp,45);
    assert.deepEqual(plain(state.players[1][field]),expected);
    assert.equal(state.players[1].kineticBursts,undefined);
  }
});

test('Sun Marked heals the attacker during Stun with no defender card response', () => {
  let state = announce(begin([0,23],'classic'), 'Crit Bash', [6,6,6,6,2]);
  state.players[1].sunMarked=true;
  state.players[0].hp=40;
  state=step(state,'accept');
  assert.equal(state.stage,'sunMarked');
  state.players[1].hand=[7];
  assert.equal(cardChoices(state,1,7).length,0);
  assert.equal(cardActor(state),0);
  state=step(state,'resolveSunMarked');
  assert.equal(state.players[0].hp,42);
  assert.equal(state.stage,'locked');
  assert.ok(!state.response);
});

test('Ultimate Webbed damage stays isolated and grants Panther no Kinetic Energy', () => {
  let state=announce(begin([30,24]),'Venom Shockwave!',[6,6,6,6,6]);
  Object.assign(state.players[1],{hp:50,kineticEnergy:7});
  state=step(state,'accept');
  assert.equal(state.sideDamage.source,'Webbed');
  assert.equal(state.sideDamage.pantherLocked,true);
  state.players[1].hand=[10];
  assert.equal(cardChoices(state,1,10).length,0);
  state=step(state,'resolveSideDamage');
  assert.equal(state.players[1].hp,48);
  assert.equal(state.players[1].kineticEnergy,7);
  state=step(state,'settle');
  assert.equal(state.players[1].hp,35);
  assert.equal(state.players[1].kineticEnergy,7);
});

test('Pirate’s Touch explodes the old Keg before the Ultimate hit and Blessing still applies', () => {
  let state=announce(begin([8,10]),'Pirate’s Touch!',[6,6,6,6,6]);
  Object.assign(state.players[1],{hp:3,powderKeg:true,blessing:true,protect:1});
  state=step(state,'accept');
  if(state.response)state=step(state,'passResponse');
  state=step(state,'resolvePirateChoice',{choice:2});
  assert.equal(state.sideDamage.source,'Powder Keg');
  assert.equal(state.sideDamage.pantherLocked,true);
  state=step(state,'resolveSideDamage');
  assert.equal(state.players[1].hp,1);
  assert.equal(!!state.players[1].blessing,false);
  assert.equal(state.players[1].powderKeg,true);
  state=step(state,'settle');
  assert.equal(state.winner,'Cursed Pirate wins');
});

test('Undead removal rolls happen once after damage, and a lethal hit closes the game first', () => {
  const attack=begin([17,0]);
  Object.assign(attack,{stage:'damage',pending:{name:'Shear',attack:true,grossDamage:3,damage:3,returnDamage:0}});
  attack.players[0].undead.warrior=1;
  const boosted=step(attack,'necroAction',{status:'spear'});
  for (const [hp, exempt] of [[50,false],[50,true],[4,false]]) {
    let state=plain(boosted);
    state.players[1].hp=hp;
    if(exempt)state.players[0].undeadFreeTurn=state.turn;
    state=step(state,'settle');
    assert.equal(state.players[1].hp,hp-4);
    if(hp===4||exempt){
      assert.equal(state.stage,hp===4?'finished':'main');
      assert.equal(state.undeadReady,undefined);
      continue;
    }
    assert.equal(state.stage,'undeadReady');
    assert.equal(state.undeadReady,1);
    assert.equal(step(state,'settle'),state);
    state.players[0].hand=[8,9];
    assert.equal(cardChoices(state,0,9).length,0);
    state=step(plain(state),'rollUndead',{},[4]);
    assert.deepEqual([...state.undeadRoll.dice],[4]);
    assert.ok(cardChoices(state,0,8).length>0);
    assert.equal(cardChoices(state,0,9).length,0);
    state=step(step(state,'resolveUndead'),'removeUndead',{status:'warrior'});
    assert.equal(state.players[0].undead.warrior,0);
    assert.equal(state.players[1].hp,hp-4);
    assert.equal(state.stage,'main');
  }
});

test('a saved pre-damage Undead roll resumes its pending hit without rolling twice', () => {
  let state=begin([17,0]);
  Object.assign(state,{
    stage:'undeadRoll',
    pending:{name:'Shear',attack:true,grossDamage:4,damage:4,returnDamage:0,undeadSettled:true},
    undeadRoll:{seat:0,dice:[4],resume:'damage'}
  });
  Object.assign(state.players[0],{undead:{warrior:1},undeadUsed:{turn:state.turn,rolled:1,resolved:1}});
  state=step(plain(state),'resolveUndead');
  state=step(state,'removeUndead',{status:'warrior'});
  assert.equal(state.stage,'damage');
  assert.equal(state.players[1].hp,50);
  state=step(state,'settle');
  assert.equal(state.stage,'main');
  assert.equal(state.players[1].hp,46);
});

test('Meteoroid prevents the Cursed passive even though it deals no attack damage', () => {
  let state=begin([2,8]);
  state.players[0].upgrades.Meteorite=26;
  state.players[1].cursed=true;
  state=announce(state,'Meteoroid',[6,6,6,1,2]);
  state=step(state,'accept');
  assert.equal(state.stage,'locked');
  assert.equal(state.players[1].burn,true);
  assert.equal(!!state.players[0].powderKeg,false);
  state=step(state,'settle');
  assert.equal(state.stage,'offence');
  assert.equal(!!state.players[0].powderKeg,false);
});

test('the attacker can play Head Bash after a qualifying Stun hit before the extra roll phase starts', () => {
  let state=begin([0,5]);
  Object.assign(state.players[0],{crit:true,upgrades:{'Crit Bash':24},hand:[9,30],cleanse:true,burn:true});
  state=announce(state,'Crit Bash',[6,6,6,6,2]);
  state=step(state,'accept');
  if(state.response)state=step(state,'passResponse');
  state=step(state,'crit');
  state=step(state,'settle');
  assert.equal(state.stage,'postHit');
  assert.equal(state.players[1].hp,39);
  assert.equal(cardChoices(state,0,9).length,0);
  assert.equal(step(state,'playCard',{seat:0,id:9,choice:0}),state);
  assert.equal(step(state,'useCleanse',{status:'burn'}),state);
  state=play(state,0,30);
  assert.equal(state.players[1].concussion,true);
  state=step(state,'continueHit');
  assert.equal(state.stage,'offence');
  assert.equal(state.turn,1);
  assert.equal(cardChoices(state,0,9).length,1);
  assert.equal(step(state,'useCleanse',{status:'burn'}).players[0].burn,false);
});

test('Combo can still start a new Offensive Roll Phase after damage', () => {
  let state=begin([30,0]);
  Object.assign(state,{stage:'damage',pending:{name:'Attack',attack:true,grossDamage:4,damage:4,returnDamage:0}});
  Object.assign(state.players[0],{combo:true,hand:[9]});
  state=step(state,'settle');
  assert.equal(state.stage,'spiderCombo');
  assert.equal(state.players[1].hp,46);
  assert.equal(cardChoices(state,0,9).length,0);
  state=step(state,'spendCombo');
  assert.equal(state.stage,'offence');
  assert.equal(Boolean(state.players[0].combo),false);
  assert.equal(cardChoices(state,0,9).length,1);
});

test('Frostbite can turn five transferred shards into a Glide for the same turn', () => {
  for (const convertAt of ['iceChoices', 'iceAfter', 'iceGlideOffer']) {
    let state = begin([0,34], 'jan2027', 1);
    state.players[1].freezer.shards = 5;
    state.players[1].hand = [9];
    state = step(announce(state, 'Frostbite', [1,2,3,4,5]), 'accept');
    state = step(state, 'resolveTarget');
    state = step(state, 'skipDefence');
    state = step(state, 'settle');
    assert.equal(state.stage, 'iceChoices');
    assert.equal(state.players[0].hp, 45);
    assert.equal(cardChoices(state, 1, 9).length, 0);
    state = step(state, 'iceTransfer', {choice:4});
    assert.equal(state.players[1].iceShard, 5);
    if (convertAt==='iceChoices') state = step(state, 'iceConvert');
    state = step(state, 'iceTransferDone');
    assert.equal(state.stage, 'iceAfter');
    if (convertAt==='iceAfter') state = step(state, 'iceConvert');
    state = step(state, 'finishIcemanAfter');
    assert.equal(state.stage, 'iceGlideOffer');
    if (convertAt==='iceGlideOffer') state = step(state, 'iceConvert');
    assert.equal(state.players[1].iceShard, 0);
    assert.equal(state.players[1].glide, true);
    assert.equal(legal(state).spendGlide, true);
    state = step(step(state, 'spendGlide'), 'activateIcemanGlide');
    assert.equal(state.pending.name, 'Everybody Chill');
    assert.equal(state.turn, 1);
    assert.equal(state.players[1].glide, false);
    assert.equal(state.players[1].glideTurn, state.turn);
    assert.equal(state.players[0].hp, 45);
  }
});

test('Iceman can convert stored shards during Frostbite but cannot convert outside January response windows', () => {
  let state = begin([34,34]);
  state.players[0].freezer.shards = 5;
  state = step(announce(state, 'Frostbite', [1,2,3,4,5]), 'accept');
  state = step(step(step(state, 'resolveTarget'), 'skipDefence'), 'settle');
  assert.equal(state.stage, 'iceChoices');
  state.players[1].iceShard = 5;
  assert.equal(step(state, 'iceConvert', {effectSeat:1}), state);
  state = step(state, 'iceFreezerConvert');
  assert.equal(state.players[0].freezer.glide, true);
  state = step(state, 'iceTransfer', {choice:0});
  assert.equal(state.players[0].glide, true);
  const die = plain(state);
  die.iceTask = null;
  die.stage = 'cardRoll';
  die.players[0].iceShard = 5;
  die.cardRoll = {seat:0, id:25, dice:[4], resume:'main'};
  assert.equal(step(die, 'iceConvert'), die);
});

test('Retribution respects full Illusion prevention before or after the token is spent', () => {
  for (const rules of ['jan2027', 'classic']) {
    for (const spendFirst of [true, false]) {
      let state = announce(begin([5, 28], rules), 'Holy Attack', [1, 2, 3, 4, 6]);
      state.players[0].hp = 45;
      state = step(step(step(state, 'accept'), 'resolveTarget'), 'skipDefence');
      state.pending.returnDamage = 1;
      Object.assign(state.players[1], {illusion: 1, retribution: true});
      const defenderEffect = rules === 'classic' ? {effectSeat: 1} : {};
      const response = current => rules === 'jan2027' ? step(current, 'settle') : current;
      if (spendFirst) {
        state = step(response(state), 'retribution', defenderEffect);
        assert.equal(state.pending.retribution, true);
      }
      state = step(response(state), 'spendIllusion', defenderEffect);
      state = step(step(state, 'arrangeIllusion', {index: 0}), 'arrangeIllusion', {index: 1});
      state = step(step(state, 'pickIllusion', {index: 2}), 'finishIllusion');
      assert.equal(state.pending.illusionPreventAll, true);
      state.players[1].hand = [9];
      state = response(plain(state));
      if (rules === 'jan2027') assert.equal(state.response?.january, 'damage');
      assert.equal(step(state, 'retribution', defenderEffect), state);
      state = state.response ? step(state, 'passResponse') : step(state, 'settle');
      assert.deepEqual(Array.from(state.players, player => player.hp), [45, 50]);
    }
  }
});

test('two Protect spends can reduce damage to zero and still allow Retribution', () => {
  let state = announce(begin([5, 0], 'classic'), 'Holy Attack', [1, 2, 3, 4, 6]);
  state.players[0].hp = 45;
  state = step(step(step(state, 'accept'), 'resolveTarget'), 'skipDefence');
  Object.assign(state.players[1], {protect: true, retribution: true});
  state = step(state, 'protect', {effectSeat: 1});
  grantStatus(state.players[1], 'protect');
  state = step(state, 'protect', {effectSeat: 1});
  assert.equal(state.pending.damage, 0);
  state = step(state, 'retribution', {effectSeat: 1});
  assert.equal(state.pending.retribution, true);
  state = step(state, 'settle');
  assert.deepEqual(Array.from(state.players, player => player.hp), [43, 50]);
});

test('Shame is committed at activation and Shame gained later stays for the next attack', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = announce(begin([13, 0], rules), 'Katana Slice', [1, 2, 3, 4, 5]);
    Object.assign(state.players[0], {shame: 2, hand: [7]});
    assert.ok(cardChoices(state, 0, 7).some(choice => choice.status === 'shame'));
    state = step(state, 'accept');
    assert.equal(state.stage, 'targeting');
    assert.equal(state.players[0].shame, 0);
    assert.equal(state.pending.shameReduction, 2);
    assert.ok(!cardChoices(state, 0, 7).some(choice => choice.status === 'shame'));
    grantStatus(state.players[0], 'shame');
    state = step(plain(state), 'resolveTarget');
    assert.equal(state.pending.damage, 3);
    assert.equal(state.players[0].shame, 1);
  }
});

test('Shame survives Blind failure and variable effects that produce no attack', () => {
  let state = announce(begin([13, 0]), 'Katana Slice', [1, 2, 3, 4, 5]);
  Object.assign(state.players[0], {shame: 2, blind: true});
  state = step(step(state, 'accept', {}, [1]), 'resolveBlind');
  assert.equal(state.players[0].shame, 2);
  assert.equal(state.stage, 'main');

  for (const [effectDice, damage] of [[[4, 4, 4], 0], [[1, 1, 4], 4]]) {
    state = announce(begin([8, 0]), 'X Marks the Spot', [1, 2, 4, 4, 5]);
    state.players[0].shame = 2;
    state = step(state, 'accept');
    assert.equal(state.players[0].shame, 2);
    state = step(step(state, 'rollEffect', {}, effectDice), 'resolveEffect');
    assert.equal(state.players[0].shame, damage ? 0 : 2);
    if (damage) {
      assert.equal(state.stage, 'targeting');
      state = step(state, 'resolveTarget');
      assert.equal(state.pending.damage, 2);
    }
  }
});

test('January Druid can choose Bear at announcement but cannot shift after rolling defence', () => {
  let state = announce(begin([0, 20]), 'Smack', [1, 1, 1, 2, 4]);
  state.players[1].shapeShift = 1;
  const bear = {target: 1, status: 'bear'};
  const announcement = step(state, 'accept');
  assert.equal(announcement.response?.january, 'offence');
  let shifted = step(plain(announcement), 'spendShapeShift', bear);
  assert.equal(shifted.players[1].druidForm, 'bear');
  shifted = step(step(shifted, 'accept'), 'resolveTarget');
  shifted = step(shifted, 'defend', {}, [1, 4, 5, 6]);
  assert.equal(shifted.defenceDice.length, 4);

  state = step(step(announcement, 'passResponse'), 'resolveTarget');
  assert.equal(step(state, 'spendShapeShift', bear), state);
  state = step(state, 'defend', {}, [4, 5]);
  assert.equal(state.defenceDice.length, 2);
  state.players[1].hand = [8];
  state = step(state, 'resolveDefence');
  assert.equal(state.response?.january, 'defence');
  assert.equal(step(state, 'spendShapeShift', bear), state);
  state = step(state, 'passResponse');
  assert.equal(state.players[1].druidForm, 'druid');
  assert.equal(state.pending.damage, 6);
});

function startSecondTurn(state) {
  state.stage = 'main';
  state = step(state, 'endMain');
  if (state.response) state = step(state, 'passResponse');
  state = step(state, 'next');
  return state.response ? step(state, 'passResponse') : state;
}

test('the active player at the CP cap can play Double Up before collecting Income once', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = begin([0, 0], rules);
    Object.assign(state.players[1], {cp: 15, hand: [6], deck: [11, 12, 13]});
    state = startSecondTurn(state);
    assert.equal(state.stage, 'income');
    assert.equal(state.income, undefined);
    assert.equal(cardActor(state), 1);
    state.players[0].hand = [6];
    assert.equal(cardChoices(state, 0, 6).length, 0);
    assert.equal(step(state, 'playCard', {seat: 0, id: 6, choice: 0}), state);
    assert.equal(step(state, 'sell', {id: 6}), state);
    state = play(plain(state), 1, 6);
    assert.equal(state.players[1].cp, 14);
    assert.deepEqual([...state.players[1].hand], [13, 12]);
    assert.deepEqual([...state.players[1].deck], [11]);
    state = step(plain(state), 'collectIncome');
    assert.equal(state.stage, 'main1');
    assert.equal(state.players[1].cp, 15);
    assert.deepEqual([...state.players[1].hand], [13, 12, 11]);
    assert.deepEqual(plain(state.income), {cp: 1, drawn: 1});
    assert.equal(step(state, 'collectIncome'), state);
  }
});

test('the Income prompt can be passed and is skipped for automatic or skipped Income', () => {
  for (const [cp, hand, concussion, stage, expectedIncome] of [
    [15, [6], false, 'income', {cp: 0, drawn: 1}],
    [14, [6], false, 'main1', {cp: 1, drawn: 1}],
    [15, [9], false, 'main1', {cp: 0, drawn: 1}],
    [15, [7], false, 'main1', {cp: 0, drawn: 1}], // No status to remove with Buh, Bye!
    [15, [6], true, 'main1', {skipped: 'concussion'}]
  ]) {
    let state = begin();
    Object.assign(state.players[1], {cp, hand, concussion, deck: [12]});
    state = startSecondTurn(state);
    assert.equal(state.stage, stage);
    if (stage === 'income') state = step(state, 'collectIncome');
    assert.deepEqual(plain(state.income), expectedIncome);
  }

  let state = begin([0, 0]);
  state.stage = 'upkeep';
  Object.assign(state.players[0], {cp: 15, hand: [6]});
  state = step(state, 'resolveUpkeep');
  assert.equal(state.stage, 'main1');
  assert.deepEqual(plain(state.income), {skipped: 'first-turn'});
});

test('Income starts after Upkeep and preserves Coal and Premonition after an Instant Action', () => {
  let state = begin([0, 27]);
  Object.assign(state.players[1], {cp: 15, coal: 4, burn: true, premonition: 1, hand: [6], deck: [8, 11, 12, 13]});
  state = startSecondTurn(state);
  assert.equal(state.stage, 'upkeep');
  state = step(state, 'resolveUpkeep');
  assert.equal(state.stage, 'income');
  assert.equal(state.players[1].hp, 48);
  state = play(state, 1, 6);
  state = step(state, 'collectIncome');
  assert.equal(state.stage, 'incomePremonition');
  assert.equal(state.players[1].cp, 14);
  state = step(state, 'choosePremonition', {amount: 1});
  assert.equal(state.players[1].coal, 0);
  assert.equal(state.players[1].hp, 48);
  state = step(state, 'returnPremonition', {index: 8, status: 'top'});
  state = step(state, 'completePremonition');
  assert.equal(state.stage, 'main1');
  assert.deepEqual([...state.players[1].hand], [13, 12, 11]);
  assert.deepEqual(plain(state.income), {cp: 0, drawn: 1, premonition: 1, coal: true});
});

test('So Wild and Twice as Wild can select current faces and preserve other cards’ limits', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = announce(begin([0, 1], rules), 'Smack', [1, 1, 1, 2, 4]);
    Object.assign(state.players[0], {cp: 6, hand: [11, 13, 8, 18]});
    assert.ok(!cardChoices(state, 0, 8).some(({i, v}) => i === 0 && v === 1));
    assert.ok(!cardChoices({...state, dice: [1, 1, 1, 2, 6]}, 0, 18).some(({i}) => i === 4));
    state = play(state, 0, 13, ({i, v}) => i === 0 && v === 1);
    assert.equal(state.stage, 'announce');
    assert.equal(state.players[0].cp, 4);
    assert.deepEqual([...state.dice], [1, 1, 1, 2, 4]);
    state = play(state, 0, 11, ({i, j, v, w}) => i === 3 && v === 2 && j === 4 && w === 5);
    assert.equal(state.stage, 'offence');
    assert.equal(state.players[0].cp, 1);
    assert.deepEqual([...state.dice], [1, 1, 1, 2, 5]);
    assert.deepEqual([...state.players[0].discard], [13, 11]);
  }
});

test('Walk the Plank commits the choice before targeting and steals CP afterwards', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = announce(begin([8, 0], rules), 'Walk the Plank', [1, 2, 4, 5, 6]);
    Object.assign(state.players[1], {cp: 1, deck: [11, 12], hand: [6]});
    state = step(state, 'accept');
    if (state.response) state = step(state, 'passResponse');
    assert.equal(state.pirateChoice.kind, 'plank');
    state = step(state, 'resolvePirateChoice', {choice: 0});
    assert.equal(state.stage, 'targeting');
    assert.deepEqual(Array.from(state.players, player => player.cp), [5, 1]);
    if (rules === 'jan2027') {
      assert.equal(step(state, 'playCard', {seat: 1, id: 6, choice: 0}), state);
    } else {
      state = play(state, 1, 6);
      assert.deepEqual([...state.players[1].hand], [12, 11]);
    }
    state = step(plain(state), 'resolveTarget');
    if (state.response) state = step(state, 'passResponse');
    assert.equal(state.stage, 'defence');
    assert.deepEqual(Array.from(state.players, player => player.cp), rules === 'jan2027' ? [6, 0] : [5, 0]);
    assert.equal(state.pirateChoice, null);
    assert.equal(step(state, 'resolveTarget'), state);
  }
});

test('Walk the Plank asks the target to discard after targeting and honours classic prevention', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = announce(begin([8, 0], rules), 'Walk the Plank', [1, 2, 4, 5, 6]);
    Object.assign(state.players[1], {cp: 1, hand: [10]});
    state = step(state, 'accept');
    if (state.response) state = step(state, 'passResponse');
    state = step(state, 'resolvePirateChoice', {choice: 1});
    assert.equal(state.stage, 'targeting');
    assert.deepEqual([...state.players[1].hand], [10]);
    if (rules === 'jan2027') {
      assert.equal(step(state, 'playCard', {seat: 1, id: 10, choice: 0}), state);
    } else {
      state = play(state, 1, 10, choice => choice.target === 1);
    }
    state = step(state, 'resolveTarget');
    if (rules === 'jan2027') {
      assert.equal(state.pirateChoice.seat, 1);
      assert.equal(state.pirateChoice.kind, 'discard');
      state = step(plain(state), 'resolvePirateChoice', {choice: 0});
    }
    assert.equal(state.stage, 'defence');
    assert.equal(state.pending.damage, rules === 'jan2027' ? 7 : 1);
    assert.deepEqual([...state.players[1].discard], [10]);
    assert.equal(state.players[0].cp, 5);
  }
});

test('Abyssal Walk applies both target effects once before Wither and defence', () => {
  let state = begin([8, 0]);
  state.players[0].cursed = true;
  Object.assign(state.players[1], {cp: 3, hand: [12, 13]});
  state = step(announce(state, 'Abyssal Walk', [1, 2, 4, 5, 6]), 'accept');
  if (state.response) state = step(state, 'passResponse');
  assert.equal(state.stage, 'targeting');
  assert.deepEqual(Array.from(state.players, player => player.cp), [5, 3]);
  state = step(state, 'resolveTarget');
  assert.equal(state.pirateChoice.seat, 1);
  assert.equal(state.pirateChoice.kind, 'discard');
  assert.deepEqual(Array.from(state.players, player => player.cp), [6, 2]);
  state = step(plain(state), 'resolvePirateChoice', {choice: 1});
  assert.equal(state.stage, 'defence');
  assert.deepEqual(Array.from(state.players, player => player.cp), [6, 2]);
  assert.deepEqual([...state.players[1].hand], [12]);
  assert.equal(state.players[1].wither, 1);
  assert.equal(state.pending.damage, 8);
});

test('a saved Walk the Plank discard from an earlier build still resumes the attack', () => {
  let state = step(announce(begin([8, 0], 'classic'), 'Walk the Plank', [1, 2, 4, 5, 6]), 'accept');
  const former = {seat: 1, kind: 'discard', resume: state.pirateChoice.resume, after: 'offence'};
  state.pirateChoice = former;
  state.players[1].hand = [14, 17];
  state = step(plain(state), 'resolvePirateChoice', {choice: 1});
  assert.equal(state.stage, 'targeting');
  assert.deepEqual([...state.players[1].hand], [14]);
  state = step(state, 'resolveTarget');
  assert.equal(state.stage, 'defence');
  assert.deepEqual([...state.players[1].discard], [17]);
  assert.deepEqual(Array.from(state.players, player => player.cp), [5, 5]);
});

test('transferred Grim Pursuit offers a five-die roll for zero damage as well as an extra attempt', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = begin([0, 16], rules);
    state.players[0].hand = [1, 1];
    state.players[1].grim = 2;
    const takeGrim = choice => choice.status === 'grim' && choice.target === 1;
    state = play(play(state, 0, 1, takeGrim), 0, 1, takeGrim);
    assert.equal(state.players[0].grim, 2);
    assert.equal(state.players[1].grim, 0);
    state = step(state, 'begin');
    state = step(state, 'spendGrim', {status: 'attempt'});
    assert.equal(state.budget, 4);
    assert.equal(step(state, 'spendGrim', {status: 'attempt'}), state);
    state = step(state, 'roll', {}, [1, 1, 1, 2, 4]);
    state = step(step(state, 'declare', {ability: 'Smack'}), 'accept');
    state = step(state, 'resolveTarget');
    const before = state.pending.damage;
    state = step(state, 'spendGrim', {status: 'damage', effectSeat: 0}, [4, 4, 4, 5, 5]);
    assert.equal(state.stage, 'horseRoll');
    assert.equal(state.horseRoll.dice.length, 5);
    assert.equal(state.players[0].grim, 0);
    state = step(plain(state), 'resolveGrimRoll');
    assert.equal(state.pending.damage, before);
    assert.equal(state.stage, 'defence');
    state.players[0].grim = 1;
    assert.equal(step(state, 'spendGrim', {status: 'damage', effectSeat: 0}), state);
  }
});

test('Headless Horseman still adds damage for each Horseshoe rolled by Grim Pursuit', () => {
  let state = step(begin([16, 0]), 'horseUpkeep', {status: 'skip'});
  state = step(state, 'resolveUpkeep');
  state = announce(state, 'Ride Down', [1, 2, 3, 4, 5]);
  state = step(step(state, 'accept'), 'resolveTarget');
  state = step(state, 'spendGrim', {status: 'damage', effectSeat: 0}, [1, 2, 3, 4, 5]);
  assert.equal(state.stage, 'horseRoll');
  state = step(state, 'resolveGrimRoll');
  assert.equal(state.pending.damage, 8);
});

test('Covered Shot, Holy Attack and Combo Strike apply their self-effects before targeting', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = announce(begin([1, 0], rules), 'Covered Shot', [1, 2, 4, 4, 5]);
    state = step(state, 'accept');
    assert.equal(state.stage, 'targeting');
    assert.equal(state.players[0].evasive, 1);
    state = step(plain(state), 'resolveTarget');
    assert.equal(state.players[0].evasive, 1);

    state = announce(begin([5, 0], rules), 'Holy Attack', [1, 2, 3, 4, 6]);
    state.players[0].hp = 45;
    state = step(state, 'accept');
    assert.equal(state.stage, 'targeting');
    assert.equal(state.players[0].hp, 46);
    state = step(plain(state), 'resolveTarget');
    assert.equal(state.players[0].hp, 46);
    assert.equal(state.pending.damage, 6);

    state = announce(begin([4, 0], rules), 'Combo Strike', [1, 1, 2, 3, 6]);
    state = step(state, 'accept');
    assert.equal(state.players[0].chi??0, 0);
    state = step(step(state, 'rollEffect', {}, [4]), 'resolveEffect');
    assert.equal(state.stage, 'targeting');
    assert.equal(state.players[0].chi, 2);
    state = step(plain(state), 'resolveTarget');
    assert.equal(state.players[0].chi, 2);
  }
});

test('a failed ability awards no early self-effects and a chosen recipient still gets Evasive', () => {
  let state = announce(begin([1, 0]), 'Covered Shot', [1, 2, 4, 4, 5]);
  state.players[0].blind = true;
  state = step(step(state, 'accept', {}, [1]), 'resolveBlind');
  assert.equal(state.players[0].evasive, 0);

  state = begin([1, 0]);
  state.players[0].upgrades['Covered Shot'] = 22;
  state = step(announce(state, 'Evasive Action', [1, 2, 4, 4, 5]), 'accept');
  assert.equal(state.stage, 'choice');
  state = step(state, 'chooseEffect', {target: 1});
  assert.equal(state.players[0].evasive, 0);
  assert.equal(state.players[1].evasive, 1);
});

test('the audited Attack Modifiers can be played before targeting in either rules profile', () => {
  const cases = [
    {hero: 0, name: 'Smack', faces: [1, 1, 2, 4, 5], card: 31, cardDice: [1, 4, 4, 5, 6], damage: 5, status: 'concussion'},
    {hero: 1, name: 'Covered Shot', faces: [1, 2, 4, 4, 5], card: 30, cardDice: [4], damage: 7, status: 'entangle'},
    {hero: 2, name: 'Fireball', faces: [1, 2, 3, 4, 6], card: 31, damage: 5},
    {hero: 6, name: 'Slash', faces: [1, 1, 2, 3, 5], card: 28, cardDice: [4, 5, 6], damage: 8},
    {hero: 7, name: 'Vengeful Vines', faces: [1, 2, 3, 4, 6], card: 31, cardDice: [1, 2, 3, 4, 5], damage: 10, status: 'barbed'}
  ];
  for (const rules of ['jan2027', 'classic']) {
    for (const {hero, name, faces, card, cardDice, damage, status} of cases) {
      let state = begin([hero, 0], rules);
      if (state.stage==='upkeep') {
        state = step(state, 'resolveUpkeep');
        if (state.growth) state = step(state, 'growSpirit', {status: 'seedling'});
      }
      state = announce(state, name, faces);
      state.players[0].hand = [card];
      assert.equal(cardChoices(state, 0, card).length, 0);
      state = step(state, 'accept');
      assert.equal(state.stage, 'targeting');
      assert.equal(cardChoices(state, 0, card).length, 1, name);
      state = step(state, 'playCard', {seat: 0, id: card, choice: 0}, cardDice);
      if (cardDice) {
        assert.ok(state.cardRoll);
        state = step(state, 'finishCardRoll');
      }
      if (status&&name!=='Vengeful Vines') assert.ok(!state.players[1][status]);
      state = step(plain(state), 'resolveTarget');
      assert.equal(state.pending.damage, damage, name);
      if (status) assert.ok(state.players[1][status], name);
      assert.deepEqual([...state.players[0].discard], [card]);
    }
  }
});

test('Dryad can prevent a queued Attack Modifier status through Paralyze', () => {
  let state = announce(begin([0, 7]), 'Smack', [1, 1, 2, 4, 5]);
  Object.assign(state.players[0], {paralyze: true, hand: [31]});
  state.players[1].dryad = 1;
  state = step(state, 'accept');
  state = step(state, 'playCard', {seat: 0, id: 31, choice: 0}, [1, 4, 4, 5, 6]);
  state = step(state, 'finishCardRoll');
  assert.equal(state.players[1].concussion, false);
  state = step(state, 'resolveTarget');
  assert.equal(state.stage, 'dryadResponse');
  state = step(state, 'dryadPrevent', {status: 'concussion'});
  state = step(state, 'acceptStatuses');
  assert.equal(state.players[1].concussion, false);
  assert.equal(state.pending.damage, 5);
});

test('Sun Marked heals under Parlay without restoring blocked attack damage', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = step(begin([23, 0], rules), 'resolveUpkeep');
    Object.assign(state.players[0], {hp: 40, parlay: true});
    state = step(announce(state, 'Radiant Energy', [1, 2, 3, 6, 6]), 'accept');
    state = step(state, 'resolveTarget');
    assert.equal(state.stage, 'sunMarked');
    assert.equal(state.pending.attack, true);
    assert.equal(state.pending.damage, 0);
    state = step(state, 'resolveSunMarked');
    assert.equal(state.players[0].hp, 42);
    assert.equal(state.players[1].hp, 50);
    assert.ok(state.players[1].sunMarked);
  }
});

test('Elude is playable on an open Agility roll during the Roll Phase but not during Upkeep', () => {
  for (const rules of ['jan2027', 'classic']) {
    let state = begin([25, 0], rules);
    state.stage = 'upkeep';
    Object.assign(state.players[0], {agility: 1, burn: true, hand: [29]});
    state = step(state, 'spendAgility', {}, [5]);
    assert.ok(state.widowAgility);
    assert.equal(cardChoices(state, 0, 29).length, 0);
    assert.equal(step(state, 'playCard', {seat: 0, id: 29, choice: 0}), state);

    state = announce(begin([0, 25], rules), 'Smack', [1, 1, 2, 4, 5]);
    state = step(step(step(state, 'accept'), 'resolveTarget'), 'skipDefence');
    Object.assign(state.players[1], {agility: 1, hand: [29]});
    if (rules==='jan2027') state = step(state, 'settle');
    state = step(state, 'spendAgility', {}, [5]);
    if (rules==='jan2027') state = step(state, 'resolveAgility');
    assert.equal(cardChoices(state, 1, 29).length, 1);
    state = play(state, 1, 29);
    state = step(state, 'resolveAgility');
    assert.equal(state.pending.damage, 0);
    assert.equal(cardChoices(state, 1, 29).length, 0);
  }
});

test('Devise checks whether its qualifying dice need the Manifest slot', () => {
  for (const rules of ['jan2027', 'classic']) {
    for (const [faces, slot, beforeAnnouncing, cp] of [
      [[1, 3, 5, 6, 2, 1], 4, true, 6],
      [[1, 3, 5, 2, 2, 6], 4, true, 5],
      [[1, 3, 5, 6, 2, 6], 3, false, 5],
      [[1, 3, 5, 6, 2, 6], null, true, 6]
    ]) {
      let state = step(step(begin([36, 0], rules), 'begin'), 'roll', {}, faces);
      if (beforeAnnouncing&&slot!==null) state = step(state, 'manifestSwap', {index: slot});
      state = step(state, 'declare', {ability: 'Devise'});
      assert.equal(state.stage, 'announce');
      if (!beforeAnnouncing) state = step(state, 'manifestSwap', {index: slot, ...(rules==='classic'?{effectSeat:0}:{})});
      state = step(plain(state), 'accept');
      assert.equal(state.stage, 'psyAbility');
      assert.equal(state.players[0].cp, cp);
    }
  }
});

test('January Upkeep lets the active player order Burn and Poison and combine their damage', () => {
  for (const [first, second] of [['Poison', 'Burn'], ['Burn', 'Poison']]) {
    let state = begin([0, 0]);
    state.stage = 'upkeep';
    Object.assign(state.players[0], {hp: 2, burn: true, poison: 2, blessing: true});
    assert.equal(legal(state).chooseUpkeepEffect, true);
    assert.equal(step(state, 'resolveUpkeep'), state);
    assert.equal(step(state, 'chooseUpkeepEffect', {status: 'Bleed'}), state);
    state = step(state, 'chooseUpkeepEffect', {status: first});
    assert.equal(state.players[0].hp, 2);
    assert.equal(state.players[0].blessing, true);
    assert.equal(upkeepIncoming(state), 4);
    assert.equal(state.orderedUpkeepDamage[first], 2);
    assert.equal(legal(state).chooseUpkeepEffect, undefined);
    state = step(plain(state), 'resolveUpkeep');
    assert.equal(state.players[0].hp, 1);
    assert.ok(!state.players[0].blessing);
    assert.equal(state.winner, null);
    assert.match(state.log[1], new RegExp(`Upkeep damage from .*\\b${second}\\b`));
  }
});

test('January Upkeep keeps Regenerate and Powder Keg in the chosen order across a reload', () => {
  for (const healFirst of [true, false]) {
    let state = begin([20, 0]);
    state.stage = 'upkeep';
    Object.assign(state.players[0], {hp: 2, powderKeg: true, regenerate: 1});
    if (healFirst) {
      state = step(state, 'chooseUpkeepEffect', {status:'checkRegenerate'});
      assert.equal(legal(state).checkRegenerate, true);
      assert.equal(step(state, 'resolveUpkeep'), state);
      state = step(plain(state), 'checkRegenerate');
      assert.equal(state.players[0].hp, 4);
    } else {
      state = step(state, 'chooseUpkeepEffect', {status:'powderKeg'});
    }
    state = step(plain(state), 'resolveUpkeep', {}, [1]);
    assert.equal(state.stage, 'pirateKegRoll');
    assert.equal(step(state, 'checkRegenerate'), state);
    state = step(state, 'resolvePirateKeg');
    assert.equal(state.sideDamage.source, 'Powder Keg');
    state = step(state, 'resolveSideDamage');
    assert.equal(state.players[0].hp, healFirst ? 1 : 0);
    assert.equal(state.stage, healFirst ? 'upkeep' : 'finished');
    if (healFirst) {
      state = step(state, 'resolveUpkeep');
      assert.equal(state.players[0].hp, 1);
      assert.equal(state.stage, 'main1');
    }
  }
});

test('January Upkeep lets both post-damage removal rolls resolve in the chosen order', () => {
  for (const first of ['Phoenix Burn','Wound']) {
    let state = begin([0, 35]);
    state.stage = 'upkeep';
    state.players[0].wound = 1;
    grantStatus(state.players[0], 'phoenixBurn');
    state = step(state, 'chooseUpkeepEffect', {status:'checkWound'});
    state = step(state, 'checkWound');
    state = step(state, 'checkPhoenixBurn');
    state = step(state, 'resolveUpkeep', {}, [6]);
    assert.equal(state.stage, 'upkeepAfterDamage');
    assert.equal(state.players[0].hp, 47);
    assert.equal(step(state, 'chooseUpkeepRemoval', {status:'Burn'}), state);
    state = step(plain(state), 'chooseUpkeepRemoval', {status:first}, [6]);
    assert.equal(state.stage, first==='Wound'?'woundRoll':'jeanBurnRoll');
    if (first==='Wound') state = step(state, 'resolveWound');
    state = step(step(state, 'rollPhoenixBurn', {}, [6]), 'resolvePhoenixBurn', {}, [6]);
    if (first==='Phoenix Burn') state = step(state, 'resolveWound');
    assert.equal(state.players[0].hp, 47);
    assert.ok(!state.players[0].phoenixBurn);
    assert.equal(state.players[0].wound, 0);
    assert.equal(state.stage, 'main1');
  }
});

test('classic Upkeep keeps its fixed order and automatic Burn and Poison settlement', () => {
  let state = begin([20, 0], 'classic');
  state.stage = 'upkeep';
  Object.assign(state.players[0], {hp: 5, burn: true, poison: 2, regenerate: 1});
  assert.equal(legal(state).chooseUpkeepEffect, undefined);
  assert.equal(step(state, 'chooseUpkeepEffect', {status:'Poison'}), state);
  state = step(state, 'checkRegenerate');
  state = step(state, 'resolveUpkeep');
  assert.equal(state.players[0].hp, 3);
  assert.equal(state.stage, 'main1');
});

test('January end-of-turn ordering survives reload and finishes each effect once', () => {
  for (const poisonFirst of [true, false]) {
    let state = begin([13, 0]);
    state.stage = 'discard';
    state.attempts = 2;
    Object.assign(state.players[0], {hp: 6, delayedPoison: 1, hex: true, honor: 0, hand: [9]});
    state = step(state, 'next');
    assert.equal(state.stage, 'turnEnd');
    assert.equal(legal(state).chooseTurnEndEffect, true);
    assert.equal(cardChoices(state, 0, 9).length, 0);
    if (!poisonFirst) {
      state = step(state, 'chooseTurnEndEffect', {status:'bushido'});
      assert.equal(state.players[0].honor, 1);
      assert.equal(step(state, 'chooseTurnEndEffect', {status:'bushido'}), state);
    }
    state = step(plain(state), 'chooseTurnEndEffect', {status:'delayedPoison'});
    assert.equal(state.sideDamage.source, 'Delayed Poison');
    assert.equal(state.active, 0);
    state = step(plain(state), 'resolveSideDamage');
    assert.equal(state.stage, 'turnEnd');
    assert.equal(state.players[0].hp, 3);
    assert.equal(state.players[0].honor??0, poisonFirst ? 0 : 1);
    state = step(state, 'chooseTurnEndEffect', {status:'hex'});
    if (poisonFirst) state = step(state, 'chooseTurnEndEffect', {status:'bushido'});
    assert.equal(state.stage, 'main1');
    assert.equal(state.active, 1);
    assert.equal(state.turn, 2);
    assert.ok(!state.players[0].hex);
    assert.equal(state.players[0].honor, 1);
    assert.equal(state.turnEndResolved, undefined);
  }
});

test('classic Delayed Poison still resolves before other end-of-turn effects', () => {
  let state = begin([13, 0], 'classic');
  state.stage = 'discard';
  state.attempts = 2;
  Object.assign(state.players[0], {delayedPoison: 1, honor: 0});
  state = step(state, 'next');
  assert.equal(state.stage, 'sideDamage');
  assert.equal(state.players[0].honor??0, 0);
  assert.equal(state.sideDamage.endTurn, true);
  state = step(state, 'resolveSideDamage');
  assert.equal(state.players[0].honor, 1);
  assert.equal(state.active, 1);
  assert.equal(state.stage, 'main1');
});

test('Treant can finish Fertilize before resolving another Upkeep effect', () => {
  let state = begin([7, 0]);
  Object.assign(state.players[0], {hp: 45, regenerate: 1});
  assert.equal(legal(state).chooseUpkeepEffect, true);
  state = step(state, 'chooseUpkeepEffect', {status:'fertilize'});
  state = step(state, 'resolveUpkeep');
  assert.equal(state.stage, 'growSpirits');
  state = step(plain(state), 'growSpirit', {status:'seedling'});
  assert.equal(state.stage, 'upkeep');
  assert.equal(state.players[0].seedling, 1);
  assert.equal(state.players[0].hp, 45);
  state = step(state, 'checkRegenerate');
  state = step(state, 'resolveUpkeep');
  assert.equal(state.stage, 'main1');
  assert.equal(state.players[0].hp, 47);
});

test('additional Attack Modifier cards add damage before targeting and queue their negative statuses', () => {
  const cases = [
    {hero: 8, name: 'Cutlass Strike', faces: [1, 2, 1, 3, 5], card: 31, bonus: 2},
    {hero: 10, name: 'Holy Blade', faces: [1, 2, 1, 3, 5], card: 31, roll: [1], bonus: 3},
    {hero: 10, name: 'Holy Blade', faces: [1, 2, 1, 3, 5], card: 32, roll: [1, 2, 3, 4, 6], bonus: 3, status: 'blindingLight'},
    {hero: 11, name: 'Gouge', faces: [1, 2, 3, 4, 5], card: 33, roll: [1, 2, 3, 4, 5], bonus: 3, status: 'bleed'},
    {hero: 12, name: 'Revolver', faces: [1, 2, 3, 4, 5], card: 31, roll: [1, 2, 3, 1, 5], bonus: 4, status: 'knockdown'},
    {hero: 13, name: 'Katana Slice', faces: [1, 2, 1, 4, 5], card: 28, roll: [1], bonus: 2},
    {hero: 13, name: 'Katana Slice', faces: [1, 2, 1, 4, 5], card: 30, roll: [1, 2, 3, 4, 5], bonus: 3, status: 'shame'},
    {hero: 15, name: 'Animalistic', faces: [1, 2, 1, 3, 4], card: 29, roll: [1, 2, 3, 4, 5], bonus: 2, status: 'bleed'},
    {hero: 15, name: 'Animalistic', faces: [1, 2, 1, 3, 4], card: 30, roll: [6], bonus: 3},
    {hero: 19, name: 'Craven', faces: [1, 2, 3, 4, 6], card: 29, roll: [1, 2, 3, 4, 5], bonus: 3},
    {hero: 24, name: 'Vibranium Claws', faces: [1, 2, 1, 4, 5], card: 30, roll: [1, 2, 3, 4, 5], bonus: 3},
    {hero: 25, name: 'Baton Strike', faces: [1, 2, 3, 4, 5], card: 30, bonus: 2},
    {hero: 27, name: 'Augury', faces: [3, 4, 6, 6, 1], card: 30, roll: [5, 6], bonus: 2, status: 'crimsonBands'},
  ];
  for (const {hero, name, faces, card, roll, bonus, status} of cases) {
    let state = begin([hero, 0]);
    if (state.stage==='upkeep') state = step(state, 'resolveUpkeep');
    state = announce(state, name, faces);
    state.players[0].hand = [card];
    assert.equal(cardChoices(state, 0, card).length, 0, name);
    state = step(state, 'accept');
    assert.equal(state.stage, 'targeting', name);
    const original = state.pending.damage;
    const unmodified = step(plain(state), 'resolveTarget');
    assert.equal(cardChoices(state, 0, card).length, 1, name);
    state = step(state, 'playCard', {seat: 0, id: card, choice: 0}, roll);
    if (roll) {
      assert.ok(state.cardRoll, name);
      state = step(state, 'finishCardRoll');
    }
    assert.equal(state.pending.damage, original + bonus, name);
    if (status) assert.ok(!state.players[1][status], name);
    state = step(plain(state), 'resolveTarget');
    assert.equal(state.pending.damage, unmodified.pending.damage + bonus, name);
    if (status) assert.ok(state.players[1][status], name);
  }
});

test('Run Ya Through! queues a Powder Keg and resolves its duplicate hit once before defence', () => {
  let state = step(announce(begin([8, 0]), 'Cutlass Strike', [1, 2, 1, 3, 5]), 'accept');
  Object.assign(state.players[1], {powderKeg: true, upgrades: {defence: 28}});
  state.players[0].hand = [30];
  state = step(state, 'playCard', {seat: 0, id: 30, choice: 0}, [1, 2, 1, 4, 5]);
  state = step(state, 'finishCardRoll');
  assert.equal(state.stage, 'targeting');
  assert.equal(state.sideDamage, undefined);
  assert.equal(state.players[1].hp, 50);
  state = step(plain(state), 'resolveTarget');
  assert.equal(state.sideDamage.source, 'Powder Keg');
  state = step(state, 'resolveSideDamage');
  assert.equal(state.players[1].hp, 47);
  state = step(step(state, 'defend', {}, [4, 4, 1]), 'resolveDefence');
  state = step(state, 'preventStatus', {status: 'powderKeg'});
  assert.equal(state.stage, 'damage');
  assert.ok(!state.players[1].powderKeg);
});

test('Liar Liar! and Pantaloons on Fire! work in either order before the recipient gets Bag of Tricks', () => {
  for (const order of [[29, 30], [30, 29]]) {
    let state = step(announce(begin([28, 0]), 'Mockery', [1, 2, 1, 4, 5]), 'accept');
    state.players[0].hand = [...order];
    for (const card of order) {
      state = step(state, 'playCard', {seat: 0, id: card, choice: 0}, [1, 2, 5, 6]);
      if (card === 29) state = step(state, 'finishCardRoll');
    }
    assert.equal(state.pending.damage, 12);
    assert.equal(state.players[0].bagOfTricks, 1);
    assert.ok(!state.players[1].bagOfTricks);
    state = step(plain(state), 'resolveTarget');
    assert.equal(state.pending.damage, 12);
    assert.equal(state.players[1].bagOfTricks, 1);
    assert.equal(state.players[1].trickBags[0].owner, 0);
  }
});

test('Budō makes Honor available before targeting and handles a full stack before collecting it', () => {
  for (const full of [false, true]) {
    let state = announce(begin([13, 0]), 'Budō', [1, 2, 3, 4, 6]);
    state.players[0].honor = full ? 2 : 0;
    state = step(state, 'accept');
    assert.equal(state.stage, 'targeting');
    if (full) assert.ok(state.honorOverflow);
    else assert.equal(state.players[0].honor, 1);
    state = step(state, 'spendHonor', {amount: full ? 2 : 1});
    if (full) state = step(plain(state), 'collectHonor');
    assert.equal(state.players[0].honor, full ? 1 : 0);
    state = step(state, 'resolveTarget');
    assert.equal(state.players[0].honor, full ? 1 : 0);
    assert.equal(state.pending.damage, full ? 9 : 7);
  }
});

test('Reload, Grim Pursuit and Shock Bot can modify an established Attack before targeting', () => {
  let state = begin([12, 0]);
  state = step(state, 'resolveUpkeep');
  state = step(announce(state, 'Revolver', [1, 2, 3, 4, 6]), 'accept');
  state.players[0].reload = 1;
  state.players[0].hand = [27];
  const revolverDamage = state.pending.damage;
  state = step(state, 'spendReload', {}, [1]);
  assert.equal(state.stage, 'gunReload');
  state = play(state, 0, 27);
  state = step(state, 'rerollReload', {status: 'wildWest'}, [6]);
  state = step(state, 'resolveReload');
  assert.equal(state.stage, 'targeting');
  assert.equal(state.pending.damage, revolverDamage + 4);

  state = begin([16, 0]);
  state = step(state, 'horseUpkeep', {status: 'skip'});
  state = step(state, 'resolveUpkeep');
  state = step(announce(state, 'Cleave', [1, 2, 3, 4, 6]), 'accept');
  state.players[0].grim = 1;
  const cleaveDamage = state.pending.damage;
  state = step(state, 'spendGrim', {status: 'damage'}, [1, 2, 4, 5, 6]);
  state = step(state, 'resolveGrimRoll');
  assert.equal(state.stage, 'targeting');
  assert.equal(state.pending.damage, cleaveDamage + 2);

  state = begin([9, 0]);
  state = step(state, 'collectSynth');
  state = step(state, 'resolveUpkeep');
  state = step(announce(state, 'Eureka', [1, 2, 4, 4, 5]), 'accept');
  Object.assign(state.players[0], {bots: {shockbot: 1}, synth: 5});
  state = step(state, 'artificerAction', {status: 'shock'});
  assert.equal(state.stage, 'targeting');
  assert.equal(state.players[0].synth, 3);
  assert.equal(state.pending.damage, 10);
  state = step(state, 'resolveTarget');
  assert.equal(state.pending.damage, 10);
});

test('Sneak Attack gives the defender a dice-only response and uses the changed die', () => {
  let state = begin([3, 0]);
  state.players[0].sneak = 1;
  state = step(announce(state, 'Dagger Strike', [1, 1, 1, 3, 4]), 'accept');
  const base = state.pending.damage;
  state = step(state, 'spendSneak', {}, [6]);
  state.players[1].hand = [8, 9];
  state = step(state, 'resolveSneak');
  assert.equal(state.response.january, 'dice');
  assert.equal(state.response.seat, 1);
  assert.equal(cardChoices(state, 1, 9).length, 0);
  state = play(plain(state), 1, 8, choice => choice.v === 5);
  state = step(state, 'resolveSneak');
  assert.equal(state.stage, 'targeting');
  assert.equal(state.pending.damage, base + 5);
});

test('the defender can change the die from Gambit’s Heart Ace before Gambit heals', () => {
  let state = begin([33, 0]);
  Object.assign(state.players[0], {hp: 40, highStakesTurn: state.turn});
  state.players[0].aces.heart.charge = 4;
  state = step(state, 'resolveUpkeep');
  state = step(announce(state, 'Bo Staff', [1, 2, 3, 4, 5]), 'accept');
  state = step(state, 'gambitExplode', {status: 'heart'}, [4]);
  state.players[1].hand = [8, 9];
  state = step(state, 'gambitResolveRoll');
  assert.equal(state.response.january, 'dice');
  assert.equal(state.response.seat, 1);
  assert.equal(cardChoices(state, 1, 9).length, 0);
  state = play(plain(state), 1, 8, choice => choice.v === 5);
  state = step(state, 'gambitResolveRoll');
  assert.equal(state.players[0].hp, 43);
  assert.equal(state.players[0].aces.heart.up, false);
  assert.equal(state.stage, 'targeting');
});

test('Warrior of Wakanda! and Surprise Bite! close after the defender rolls or declines', () => {
  for (const scenario of [
    {hero: 24, name: 'Vibranium Claws', card: 29},
    {hero: 20, name: 'Ferocity', card: 26, form: 'cat'}
  ]) {
    let state = begin([scenario.hero, 0]);
    if (scenario.form) state.players[0].druidForm = scenario.form;
    state = step(announce(state, scenario.name, [1, 2, 3, 4, 5]), 'accept');
    if (scenario.form) state = step(state, 'finishDruidAbility');
    assert.equal(state.stage, 'targeting');
    state.players[0].hand = [scenario.card];
    const early = step(play(plain(state), 0, scenario.card), 'resolveTarget');
    assert.equal(early.stage, 'damage');
    assert.equal(early.pending.undefendable, true);

    state = step(state, 'resolveTarget');
    assert.equal(state.stage, 'defence');
    assert.equal(cardChoices(state, 0, scenario.card).length, 1);
    for (const action of ['defend', 'skipDefence']) {
      const after = step(plain(state), action);
      assert.equal(cardChoices(after, 0, scenario.card).length, 0);
      assert.equal(step(after, 'playCard', {seat: 0, id: scenario.card, choice: 0}), after);
    }
  }
});

test('Blood Boil! counts Bleed inflicted by the same attack after the target is known', () => {
  let state = step(announce(begin([11, 0]), 'Blood Magic', [1, 2, 3, 4, 5]), 'accept');
  state.players[0].hand = [32];
  assert.equal(cardChoices(state, 0, 32).length, 0);
  state = step(state, 'resolveTarget');
  assert.equal(state.players[1].bleed, 1);
  state = play(state, 0, 32);
  assert.equal(state.pending.damage, 10);
});

test('Storm can roll Gale Force! before targeting with a fixed-damage ability', () => {
  let state = step(announce(begin([38, 0]), 'Lightning Field', [1, 2, 3, 4, 5]), 'accept');
  state = step(state, 'finishStormAbility');
  assert.equal(state.stage, 'targeting');
  state.players[0].hand = [27];
  state = step(state, 'playCard', {seat: 0, id: 27, choice: 0}, [1, 2, 4, 6]);
  state = step(state, 'finishCardRoll');
  assert.equal(state.pending.damage, 7);
  assert.equal(state.players[0].tornado, 1);
  state = step(state, 'resolveTarget');
  assert.equal(state.pending.damage, 7);
});

test('Regift is legal for each activating Reject owner only, before resolution', () => {
  for (const rules of ['classic','jan2027']) for (const owner of [0,1]) {
    for (let reject=0;reject<6;reject++) {
      const defending=reject===1;
      const active=defending?1-owner:owner;
      const heroes=owner?[0,41]:[41,0];
      let state=begin(heroes,rules,active);
      const player=state.players[owner];
      Object.assign(player,{cp:5,hand:[31,29,6],rejects:[reject],rejectDeck:[0,1,2,3,4,5].filter(id=>id!==reject),rejectDiscard:[],rejectUsed:{}});
      state.stage=reject===5?'offence':'damage';
      if(reject!==5)state.pending={name:'Test attack',attack:true,grossDamage:5,damage:5,prevention:0,returnDamage:0};
      assert.equal(cardChoices(state,owner,31).length,0);
      if(defending&&rules==='jan2027') {
        state=step(state,'settle');
        assert.equal(state.response?.seat,owner);
      }
      const effectSeat=cardActor(state)===owner?undefined:owner;
      state=step(state,'activateReject',{choice:0,...(effectSeat===undefined?{}:{effectSeat})});
      assert.equal(state.krampusActivation?.seat,owner, `${rules} owner ${owner}, reject ${reject}`);
      assert.equal(state.krampusActivation?.reject,reject);
      assert.equal(cardChoices(state,owner,31).length,1);
      assert.equal(cardChoices(state,owner,6).length,0,'unrelated card');
      assert.equal(cardChoices(state,1-owner,31).length,0);
      if(reject===2){
        const reverse=play(plain(state),owner,31);
        assert.equal(cardChoices(reverse,owner,29).length,1,'can play Surprise after Regift');
        state=play(state,owner,29);
        assert.equal(state.krampusActivation.bonus,2);
        assert.equal(cardChoices(state,owner,31).length,1,'can play Regift after Surprise');
      }
      // Inadequate CP, a free activation, and a finished activation do not
      // offer Regift; keeping a Reject never resets its once-per-turn marker.
      const poor=plain(state);poor.players[owner].cp=0;
      assert.equal(cardChoices(poor,owner,31).length,0);
      const free=plain(state);free.krampusActivation.free=true;
      assert.equal(cardChoices(free,owner,31).length,0);
      const discarded=step(plain(state),'finishReject');
      assert.deepEqual(plain(discarded.players[owner].rejectDiscard),[reject]);
      assert.equal(cardChoices(discarded,owner,31).length,0);
      const priorCP=state.players[owner].cp;
      state=play(state,owner,31);
      assert.equal(state.players[owner].cp,priorCP-1);
      assert.equal(state.krampusActivation.free,true);
      state=step(state,'finishReject');
      assert.deepEqual(plain(state.players[owner].rejects),[reject]);
      assert.deepEqual(plain(state.players[owner].rejectDiscard),[]);
      assert.equal(state.players[owner].rejectUsed[reject],state.turn);
      assert.equal(state.krampusActivation,undefined);
      assert.equal(cardChoices(state,owner,31).length,0);
    }
  }
});
