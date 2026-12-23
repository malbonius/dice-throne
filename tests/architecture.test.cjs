const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const docs = path.join(__dirname, '../docs');
const baseline = process.argv[2];
const loadEngine = (directory, context = vm.createContext({structuredClone})) => {
  const html = fs.readFileSync(path.join(directory, 'index.html'), 'utf8');
  vm.runInContext('Math.random = () => 0.37', context);
  const scripts = html.matchAll(/<script src="\.\/((?:heroes\/[^"]+|damage|turn|rolls|engine)\.js)"/g);
  for (const [, file] of scripts) {
    vm.runInContext(fs.readFileSync(path.join(directory, file), 'utf8'), context, {filename: file});
  }
  return vm.runInContext(`({
    createMatch, transition, legal, actor, cardActor, cardChoices, tokenChoices, tacticalChoices,
    rollContext, rollPhase, attackLocked, dieOwner, diceOwnedBy, isSelling,
    updateDamage, returnDamageFor, upkeepIncoming, sideIncoming, startSideDamage,
    names: HEROES.map(hero => hero.name),
    leafletKeys: typeof positiveStatusKeys === 'undefined' ? scarletWitch.positives : positiveStatusKeys,
    conjure: scarletWitch.conjureChoices, fourthWall: deadpool.fourthChoices,
    supportChoices: cyclops.supportChoices
  })`, context);
};

const engine = loadEngine(docs);
const plain = value => JSON.parse(JSON.stringify(value));
const random = () => 0.37;
const rolls = first => {
  let count = 0;
  return () => count++ === 0 ? first === 0 ? 6 : 1 : first === 0 ? 1 : 6;
};
const start = (rules, heroes, first = 0, promo = false) =>
  rules.createMatch(rolls(first), {heroes, promo, random});
const step = (rules, state, type, extra = {}, roll = () => 3) =>
  rules.transition(state, {type, ...extra}, roll, random);
const stealScenario = (rules, hero, active = 0) => {
  const players = active === 0 ? [29, hero] : [hero, 29];
  const state = start(rules, players, active);
  state.stage = 'main1';
  state.players[active].conjure = true;
  return state;
};
const spendConjure = (rules, state, key) => {
  const choice = rules.conjure(state, state.active).findIndex(
    option => option.status === key && option.source === 1 - state.active
  );
  assert.ok(choice >= 0, `Conjure must offer ${key}`);
  return step(rules, state, 'spendConjure', {choice});
};
const stepPassing = (rules, state, type, extra) => {
  const next = step(rules, state, type, extra);
  return next.response ? step(rules, next, 'passResponse') : next;
};
const finishMain = (rules, state) => {
  state.stage = 'main';
  return stepPassing(rules, stepPassing(rules, state, 'endMain'), 'next');
};

{
  const match = start(engine, [14, 5]);
  match.players[0].hand = [29]; // War Room!
  Object.assign(match.players[1], {hand: [], deck: [], discard: [29], cp: 3}); // Mighty!
  const played = step(engine, match, 'playCard', {seat: 0, id: 29, choice: 0});
  const rolling = step(engine, played, 'finishMainCard');
  assert.equal(rolling.cardRoll.id, 29);
  const response = step(engine, rolling, 'finishCardRoll');
  assert.equal(response.response?.seat, 1);
  const drawn = step(engine, response, 'titheDraw');
  assert.deepEqual(plain(drawn.players[1].hand), [29]);
  assert.deepEqual(plain(drawn.players[1].discard), []);
  assert.equal(drawn.players[1].cp, 0);
  assert.equal(drawn.cardRoll.id, 29);

  const ownRoll = start(engine, [5, 0]);
  Object.assign(ownRoll.players[0], {hand: [33], deck: [], discard: [], cp: 3});
  ownRoll.players[1].hand = [];
  const divineFavor = step(engine, ownRoll, 'playCard', {seat: 0, id: 33, choice: 0});
  assert.equal(divineFavor.cardRoll.id, 33);
  assert.deepEqual(plain(divineFavor.players[0].discard), [33]);
  assert.equal(step(engine, divineFavor, 'titheDraw'), divineFavor);
}

{
  const abilities = [
    {hero: 7, status: 'sapling', count: 1, action: 'saplingDraw', cpCost: 1},
    {hero: 11, status: 'bloodPower', count: 3, action: 'bloodPower', cpCost: 0},
    {hero: 14, status: 'tactical', count: 3, action: 'spendTactical', cpCost: 0}
  ];
  for (const {hero, status, count, action, cpCost} of abilities) {
    for (const active of [0, 1]) {
      const drawingSeat = 1 - active;
      const match = start(engine, active === 0 ? [14, hero] : [hero, 14], active);
      match.players[active].hand = [29]; // War Room!
      Object.assign(match.players[drawingSeat], {
        hand: [], deck: [], discard: [29], cp: 3, [status]: count
      });
      const played = step(engine, match, 'playCard', {seat: active, id: 29, choice: 0});
      const rolling = step(engine, played, 'finishMainCard');
      const response = step(engine, rolling, 'finishCardRoll');
      const label = `${engine.names[hero]} draws while Player ${active + 1}'s War Room! is pending`;
      assert.equal(response.response?.seat, drawingSeat, label);

      const reloaded = plain(response);
      const choice = status === 'tactical'
        ? engine.tacticalChoices(reloaded, drawingSeat).findIndex(option => option.kind === 'draw')
        : 0;
      const drawn = step(engine, reloaded, action, {choice});
      assert.deepEqual(plain(drawn.players[drawingSeat].hand), [29], label);
      assert.deepEqual(plain(drawn.players[drawingSeat].discard), [], label);
      assert.equal(drawn.players[drawingSeat][status], 0, label);
      assert.equal(drawn.players[drawingSeat].cp, 3 - cpCost, label);
      assert.deepEqual(plain(drawn.cardRoll), plain(rolling.cardRoll), label);
      assert.deepEqual(plain(drawn.players[active].discard), [29], label);
    }
  }
}

{
  const match = start(engine, [32, 5]);
  Object.assign(match.players[0], {hand: [30], deck: [], discard: [], support: 3}); // Need a Hand?!
  Object.assign(match.players[1], {hand: [], deck: [], discard: [30]}); // Consecration!
  const pending = step(engine, match, 'playCard', {seat: 0, id: 30, choice: 0});
  assert.equal(pending.cyclopsTask.exclude, 30);
  for (const target of [0, 1]) {
    const choice = engine.supportChoices(pending, 0).findIndex(option => option.kind === 'draw' && option.target === target);
    assert.ok(choice >= 0);
    const spent = step(engine, pending, 'spendSupport', {choice});
    assert.equal(spent.players[0].support, 0);
    assert.deepEqual(plain(spent.players[0].hand), []);
    assert.deepEqual(plain(spent.players[0].discard), [30]);
    assert.deepEqual(plain(spent.players[1].hand), target === 1 ? [30] : []);
  }
}

{
  const match = start(engine, [44, 28]);
  match.stage = 'defenceResponse';
  match.pending = {attack: true, damage: 6, grossDamage: 6, returnDamage: 0};
  match.players[0].hand = [29, 30];
  match.players[1].hand = [];
  const smelt = step(engine, match, 'playCard', {seat: 0, id: 29, choice: 0});
  assert.equal(smelt.cardRoll.seat, 0);
  assert.ok(engine.cardChoices(smelt, 0, 30).length);
  assert.equal(engine.cardChoices({...smelt, cardRoll: {...smelt.cardRoll, seat: 1}}, 0, 30).length, 0);
}

{
  // Wild Shadow! and Concuss! share a deck number but have independent effects.
  const wildShadow = 29;
  for (const [defence, poison] of [[[4, 4, 6, 3], 0], [[3, 4, 5, 5], 0], [[2, 4, 5, 5], 1]]) {
    const match = start(engine, [0, 3]);
    match.players[0].hand = [];
    Object.assign(match.players[1], {hand: [wildShadow], cp: 4});
    const offence = [2, 4, 1, 3, 2];
    let state = step(engine, match, 'begin');
    state = step(engine, state, 'roll', {}, () => offence.shift());
    state = step(engine, state, 'declare', {ability: 'Mighty Blow'});
    state = stepPassing(engine, state, 'accept');
    state = stepPassing(engine, state, 'resolveTarget');
    const defenceRoll = defence.slice();
    state = engine.transition(state, {type: 'defend', defence: 'shadowDefence'},
      () => defenceRoll.shift(), random, true);
    assert.equal(state.stage, 'defenceResponse');

    const choice = engine.cardChoices(state, 1, wildShadow).findIndex(option => option.i === 2 && option.v === 1);
    assert.ok(choice >= 0);
    state = step(engine, state, 'playCard', {seat: 1, id: wildShadow, choice});
    assert.equal(state.players[0].concussion, false);
    assert.deepEqual(plain(state.defenceDice), [defence[0], defence[1], 1, defence[3]]);
    assert.equal(state.players[1].cp, 0);
    assert.ok(state.players[1].discard.includes(wildShadow));

    state = stepPassing(engine, state, 'resolveDefence');
    state = stepPassing(engine, state, 'settle');
    assert.equal(state.players[0].poison ?? 0, poison);
    assert.ok(!state.players[1].sneak);
    assert.equal(state.players[1].hp, 41);
  }

  const inShadows = start(engine, [3, 0]);
  Object.assign(inShadows.players[0], {hand: [wildShadow], cp: 4, shadows: true});
  inShadows.players[1].hand = [];
  const dice = [3, 4, 5, 5, 2];
  const rolled = step(engine, step(engine, inShadows, 'begin'), 'roll', {}, () => dice.shift());
  const twoChanges = engine.cardChoices(rolled, 0, wildShadow).findIndex(
    option => option.i === 0 && option.v === 1 && option.j === 2 && option.w === 6);
  assert.ok(twoChanges >= 0);
  const changed = step(engine, rolled, 'playCard', {seat: 0, id: wildShadow, choice: twoChanges});
  assert.deepEqual(plain(changed.dice), [1, 4, 6, 5, 2]);
  assert.equal(changed.players[1].concussion, false);

  const barbarian = start(engine, [0, 3]);
  barbarian.players[0].hand = [29];
  barbarian.players[1].hand = [];
  const concussed = step(engine, barbarian, 'playCard', {seat: 0, id: 29, choice: 0});
  assert.equal(concussed.players[1].concussion, true);
}

{
  assert.equal(engine.names.length, 45);
  const state = stealScenario(engine, 28, 1);
  const choice = spendConjure(engine, state, 'bagOfTricks');
  assert.equal(choice.stage, 'conjureResponse');
  const allowed = step(engine, plain(choice), 'conjureAllow');
  assert.deepEqual(plain(allowed.players[1].trickBags), [{id: 1, owner: 0}]);
  const blocked = step(engine, plain(choice), 'conjureDiscard', {index: choice.players[0].hand[0]});
  assert.equal(blocked.players[1].bagOfTricks, undefined);
  assert.equal(blocked.players[0].hand.length, choice.players[0].hand.length - 1);

  const rage = stealScenario(engine, 39);
  rage.players[0].rage = 3;
  const offered = step(engine, spendConjure(engine, rage, 'rage'), 'conjureAllow');
  assert.deepEqual(plain(offered.wolverineGain), {seat: 0, amount: 1});
  assert.equal(step(engine, plain(offered), 'collectRage').players[0].rage, 3);

  for (const active of [0,1]) {
    const ownLeaflet = stealScenario(engine, 0, active);
    const options = engine.conjure(ownLeaflet, active);
    assert.ok(options.some(option=>option.source===active&&option.status==='probabilityManipulation'));
    assert.ok(options.some(option=>option.source===active&&option.status==='conjure'));
    assert.ok(!options.some(option=>option.source===active&&option.status==='realityWarp'));
    assert.equal(options.find(option=>option.kind==='warp').target,1-active);
    const choice = options.findIndex(option=>option.source===active&&option.status==='crackle');
    const pending = step(engine, ownLeaflet, 'spendConjure', {choice});
    assert.equal(pending.stage, 'conjureResponse');
    assert.equal(pending.conjureTask.choice.source,active);
    assert.equal(step(engine, pending, 'conjureAllow').players[active].crackle, 1);
    const blocked = step(engine, pending, 'conjureDiscard', {index:pending.players[1-active].hand[0]});
    assert.equal(blocked.players[active].crackle, 0);
    ownLeaflet.players[1-active].hand = [];
    assert.equal(step(engine, ownLeaflet, 'spendConjure', {choice}).players[active].crackle, 1);
  }

  assert.deepEqual(Array.from(engine.fourthWall(start(engine, [44, 35]), 0), option => option.key),
    ['donut', 'forceField', 'acuity', 'flameBlast']);
}

{
  const state = start(engine, [0,1]);
  Object.assign(state,{stage:'main1',rules:'jan2027',wasConstricted:true});
  state.players[0].hand = [2];
  state.players[1].hand = [];
  state.players[1].evasive = 2;
  const choices = engine.cardChoices(state,0,2);
  assert.deepEqual(Array.from(choices, option=>option.target),[0,1]);
  const own = step(engine,state,'playCard',{seat:0,id:2,choice:0});
  assert.equal(own.players[0].discard.at(-1),2);
  assert.equal(own.players[1].evasive,2);
  assert.equal(own.wasConstricted,true);
  const opponent = step(engine,state,'playCard',{seat:0,id:2,choice:1});
  assert.equal(opponent.players[1].evasive,0);
}

const transferResults = rules => {
  const match = start(rules, [14, 25]);
  match.players[0].hand = [1];
  match.players[0].tactical = 4;
  match.players[1].hand = [];
  Object.assign(match.players[1], {
    trickBags: [{id: 11, owner: 1}], bagOfTricks: 1,
    timeBombTimers: [{id: 21, ticks: 2}, {id: 22, ticks: 1}], timeBomb: 2,
    spellbound: 1, boundAbilities: [{id: 33, key: 'Recon'}]
  });
  const card = rules.cardChoices(match, 0, 1);
  const tactical = rules.tacticalChoices(match, 0);
  assert.ok(!card.some(option => option.status === 'spellbound'));
  assert.ok(!tactical.some(option => option.kind === 'transfer' && option.status === 'spellbound'));
  const results = [];
  for (const key of ['bagOfTricks', 'timeBomb']) {
    const cardChoice = card.findIndex(option => option.status === key &&
      (key !== 'timeBomb' || option.bombId === 22));
    const tacticalChoice = tactical.findIndex(option => option.kind === 'transfer' &&
      option.status === key && (key !== 'timeBomb' || option.bombId === 22));
    assert.ok(cardChoice >= 0 && tacticalChoice >= 0, `Both actions must offer ${key}`);
    const movedByCard = step(rules, plain(match), 'playCard', {id: 1, choice: cardChoice});
    const movedByTactical = step(rules, plain(match), 'spendTactical', {choice: tacticalChoice});
    for (const moved of [movedByCard, movedByTactical]) {
      if (key === 'timeBomb') {
        assert.equal(moved.players[0].timeBombTimers[0].ticks, 1);
        assert.deepEqual(plain(moved.players[1].timeBombTimers), [{id: 21, ticks: 2}]);
      } else {
        assert.deepEqual(plain(moved.players[0].trickBags), [{id: 11, owner: 1}]);
        assert.deepEqual(plain(moved.players[1].trickBags), []);
      }
      results.push(moved);
    }
  }
  return results;
};
const transfers = transferResults(engine);

{
  const gambit = start(engine, [0, 33], 1);
  assert.equal(gambit.stage, 'upkeep');
  assert.equal(engine.legal(gambit).gambitHighStakes, true);
  const artificer = start(engine, [9, 0]);
  const collected = step(engine, artificer, 'collectSynth');
  const firstMain = stepPassing(engine, collected, 'resolveUpkeep');
  assert.equal(firstMain.stage, 'main1');
  assert.equal(firstMain.income.skipped, 'first-turn');
  assert.equal(firstMain.players[0].cp, 2);
  assert.equal(firstMain.players[0].hand.length, 4);

  assert.equal(start(engine, [35, 0]).stage, 'main1');
  const jeanUpkeep = finishMain(engine, start(engine, [0, 35]));
  assert.equal(jeanUpkeep.stage, 'upkeep');
  assert.equal(stepPassing(engine, jeanUpkeep, 'resolveUpkeep').income.drawn, 1);

  const poison = start(engine, [0, 1]);
  poison.players[1].poison = 2;
  const upkeep = finishMain(engine, poison);
  assert.equal(upkeep.stage, 'upkeep');
  const after = stepPassing(engine, plain(upkeep), 'resolveUpkeep');
  assert.equal(after.players[1].hp, 48);
  assert.equal(after.players[1].hand.length, 5);
  assert.equal(after.players[1].cp, 3);

  const emptyDeck = start(engine, [0, 1]);
  Object.assign(emptyDeck.players[1], {deck: [], discard: [3]});
  const replenished = finishMain(engine, emptyDeck);
  assert.equal(replenished.income.drawn, 1);
  assert.equal(replenished.players[1].hand.at(-1), 3);
  assert.equal(replenished.players[1].discard.length, 0);

  const skipped = start(engine, [0, 1]);
  skipped.players[0].knockdown = true;
  skipped.players[0].realityWarp = true;
  const knockdown = stepPassing(engine, skipped, 'begin');
  assert.equal(knockdown.stage, 'knockdown');
  const skip = stepPassing(engine, knockdown, 'skipKnockdown');
  assert.equal(skip.stage, 'main');
  assert.equal(skip.players[0].realityWarp, true);
  assert.equal(skip.realityDie, undefined);

  const extraRoll = start(engine, [30, 0]);
  extraRoll.stage = 'spiderCombo';
  extraRoll.players[0].combo = true;
  const extra = stepPassing(engine, extraRoll, 'spendCombo');
  assert.equal(extra.stage, 'offence');
  assert.equal(extra.turn, extraRoll.turn);
  assert.equal(extra.players[0].hand.length, extraRoll.players[0].hand.length);
  assert.equal(extra.players[0].cp, extraRoll.players[0].cp);
}

function turnBoundaryResults(rules) {
  const results = [];
  const record = state => {
    results.push(state);
    return plain(state);
  };
  const act = (state, type, extra) => record(stepPassing(rules, state, type, extra));

  const opening = start(rules, [0, 27]);
  Object.assign(opening.players[1], {premonition: 1, realityWarp: true});
  const incomeChoice = record(finishMain(rules, opening));
  assert.equal(incomeChoice.stage, 'incomePremonition');
  const drawn = act(incomeChoice, 'choosePremonition', {amount: 1});
  const returned = drawn.premonitionTask.drawn[0];
  const returnedState = act(drawn, 'returnPremonition', {index: returned, status: 'top'});
  const mainOne = act(returnedState, 'completePremonition');
  assert.equal(mainOne.stage, 'main1');
  assert.equal(mainOne.players[1].cp, 3);
  assert.equal(mainOne.players[1].hand.length, 5);
  assert.equal(mainOne.players[1].deck.at(-1), returned);
  assert.equal(mainOne.players[1].realityWarp, true);
  assert.equal(mainOne.realityDie, undefined);
  const offence = act(mainOne, 'begin');
  assert.equal(offence.players[1].realityWarp, false);
  assert.deepEqual(offence.realityDie, {seat: 1, index: 4});

  const dejaVu = start(rules, [27, 7]);
  dejaVu.stage = 'offence';
  dejaVu.vineAttempts = 1;
  Object.assign(dejaVu.players[0], {dejaVu: true, barbed: true});
  const sideDamage = act(dejaVu, 'spendDejaVu');
  assert.equal(sideDamage.stage, 'sideDamage');
  assert.equal(sideDamage.sideDamage.source, 'Barbed Vine');
  assert.equal(sideDamage.sideDamage.resume, 'tacticalRestart');
  const resumed = act(sideDamage, 'resolveSideDamage');
  assert.equal(resumed.stage, 'tacticalRestart');
  const restarted = act(resumed, 'restartTacticalOffence');
  assert.equal(restarted.stage, 'offence');
  assert.equal(restarted.turn, dejaVu.turn);
  assert.equal(restarted.active, dejaVu.active);
  assert.equal(restarted.players[0].hp, 49);
  assert.equal(restarted.players[0].cp, dejaVu.players[0].cp);
  assert.equal(restarted.players[0].hand.length, dejaVu.players[0].hand.length);

  for (const [status, skipped] of [['alpha', 'alpha'], ['concussion', 'concussion']]) {
    const match = start(rules, [0, 1]);
    match.players[1][status] = true;
    const after = record(finishMain(rules, match));
    assert.equal(after.stage, 'main1');
    assert.equal(after.income.skipped, skipped);
    assert.equal(after.players[1][status], false);
    assert.equal(after.players[1].cp, 2);
    assert.equal(after.players[1].hand.length, 4);
  }

  const disarmed = start(rules, [0, 1]);
  disarmed.players[1].disarm = true;
  const disarmUpkeep = record(finishMain(rules, disarmed));
  const choseSkip = act(disarmUpkeep, 'resolveDisarm', {status: 'skip'});
  const skippedIncome = act(choseSkip, 'resolveUpkeep');
  assert.equal(skippedIncome.income.skipped, 'disarm');
  assert.equal(skippedIncome.players[1].cp, 2);
  assert.equal(skippedIncome.players[1].hand.length, 4);

  const delayedPoison = start(rules, [0, 1]);
  delayedPoison.players[0].delayedPoison = 1;
  const poisonDamage = record(finishMain(rules, delayedPoison));
  assert.equal(poisonDamage.active, 0);
  assert.equal(poisonDamage.sideDamage.endTurn, true);
  const passedTurn = act(poisonDamage, 'resolveSideDamage');
  assert.equal(passedTurn.active, 1);
  assert.equal(passedTurn.players[0].hp, 47);
  assert.equal(passedTurn.players[1].cp, 3);

  const fatal = start(rules, [0, 1]);
  Object.assign(fatal.players[1], {hp: 1, poison: 2});
  const upkeep = record(finishMain(rules, fatal));
  const finished = act(upkeep, 'resolveUpkeep');
  assert.equal(finished.stage, 'finished');
  assert.equal(finished.winner, 'Barbarian wins');
  assert.equal(finished.players[1].hand.length, 4);

  const legacy = rules.createMatch(rolls(0));
  legacy.stage = 'main';
  const legacyNext = act(legacy, 'next');
  assert.equal(legacyNext.stage, 'offence');
  assert.equal(legacyNext.players[1].hand, 5);
  assert.equal(legacyNext.players[1].deck, 27);
  return results;
}

function rollTimingResults(rules) {
  const snapshots = [];
  const snapshot = state => {
    const context = rules.rollContext(state);
    const view = plain({
      context, phase: rules.rollPhase(state), locked: !!rules.attackLocked(state),
      actor: rules.actor(state), responder: rules.cardActor(state),
      owners: context?.dice.map((_, index) => rules.dieOwner(context, index)),
      writableDice: [0, 1].map(seat => rules.diceOwnedBy(context, seat, state))
    });
    snapshots.push(view);
    return view;
  };

  const show = start(rules, [12, 0]);
  show.players[0].hand = [16, 18];
  show.players[1].hand = [16, 18];
  Object.assign(show, {stage: 'gunContest', gunContest: {seat: 0, kind: 'showdown', dice: [2, 5]}});
  assert.deepEqual(snapshot(show).owners, [0, 1]);
  assert.deepEqual(Array.from(rules.cardChoices(show, 0, 16), option => option.i), [1]);
  assert.deepEqual(Array.from(rules.cardChoices(show, 0, 18), option => option.i), [0]);
  const rerolled = step(rules, plain(show), 'playCard', {id: 16, choice: 0});
  assert.deepEqual(plain(rerolled.gunContest.dice), [2, 3]);
  snapshots.push(plain(rerolled));

  const response = {...plain(show), response: {seat: 1, action: {type: 'resolveGunContest'}}};
  const during = snapshot(response);
  assert.equal(during.actor, 0);
  assert.equal(during.responder, 1);
  assert.deepEqual(during.owners, [0, 1]);

  const frozen = start(rules, [0, 34]);
  frozen.players[0].hand = [13, 18];
  frozen.players[0].diceCube = 1;
  Object.assign(frozen, {
    stage: 'offence', dice: [1, 2, 3, 4, 5], attempts: 1,
    iceFirstRoll: {seat: 0, values: [1, 2, 3, 4, 5], selected: [0]}
  });
  assert.deepEqual(snapshot(frozen).writableDice, [[null, 2, 3, 4, 5], []]);
  assert.ok(Array.from(rules.cardChoices(frozen, 0, 18)).every(option => option.i !== 0));
  const nested = {
    ...plain(frozen), stage: 'iceChoices',
    iceTask: {seat: 1, resume: 'offence', queue: [{kind: 'gain', amount: 1}]}
  };
  const throughChoice = snapshot(nested);
  assert.equal(throughChoice.phase, true);
  assert.equal(throughChoice.actor, 1);
  assert.deepEqual(throughChoice.owners, [0, 0, 0, 0, 0]);
  assert.deepEqual(throughChoice.writableDice, [[null, 2, 3, 4, 5], []]);
  const cardDice = snapshot({...nested, cardRoll: {seat: 1, roller: 0, dice: [6], id: 3}});
  assert.equal(cardDice.actor, 1);
  assert.deepEqual(cardDice.owners, [0]);
  assert.deepEqual(cardDice.writableDice, [[6], []]);

  const discardWindow = start(rules, [41, 0]);
  discardWindow.krampusOverflow = 1;
  discardWindow.krampusActivation = {seat: 0};
  const choosing = snapshot(discardWindow);
  assert.equal(choosing.actor, 1);
  assert.equal(choosing.responder, 0);
  const rage = start(rules, [0, 39]);
  rage.wolverineIntimidate = {target: 1};
  rage.wolverineRageRoll = {seat: 0, dice: [4]};
  const rageWindow = snapshot(rage);
  assert.equal(rageWindow.actor, 1);
  assert.equal(rageWindow.responder, 0);
  assert.deepEqual(rageWindow.owners, [0]);

  const ultimate = start(rules, [0, 1]);
  ultimate.players[1].hand = [8, 13];
  Object.assign(ultimate, {stage: 'locked', pending: {ultimate: true, attack: true, damage: 15}});
  assert.equal(snapshot(ultimate).locked, true);
  const forbidden = [8, 13].map(id => plain(rules.cardChoices(ultimate, 1, id)));
  assert.deepEqual(forbidden, [[], []]);
  snapshots.push(forbidden);

  const scalar = start(rules, [0, 1]);
  scalar.players[1].hand = [8];
  Object.assign(scalar, {stage: 'evasion', effectDie: 3, evasionSeat: 1, evasionReturnStage: 'damage'});
  assert.deepEqual(snapshot(scalar).context, {seat: 1, dice: [3], scalar: true});
  const tip = rules.cardChoices(scalar, 1, 8).findIndex(option => option.v === 4);
  assert.ok(tip >= 0);
  const tipped = step(rules, plain(scalar), 'playCard', {id: 8, choice: tip});
  assert.equal(tipped.effectDie, 4);
  snapshots.push(plain(tipped));
  return snapshots;
}

function damageResults(rules) {
  const results = [];
  const record = state => {
    results.push(plain(state));
    return state;
  };

  const attack = start(rules, [0, 5]);
  attack.players.forEach(player => { player.hand = []; });
  attack.stage = 'damage';
  attack.pending = {
    attack: true, grossDamage: 11, prevention: 2, protect: 1,
    returnDamage: 2, retribution: true, returnPrevention: 2, returnProtect: 1
  };
  rules.updateDamage(attack.pending);
  assert.equal(attack.pending.damage, 4);
  assert.equal(rules.returnDamageFor(attack), 2);
  record(attack);
  const settled = record(stepPassing(rules, plain(attack), 'settle'));
  assert.deepEqual(Array.from(settled.players, player => player.hp), [48, 46]);

  const doubledProtection = {...attack.pending, protect: 2};
  rules.updateDamage(doubledProtection);
  assert.equal(doubledProtection.damage, 0);
  assert.equal(rules.returnDamageFor({...attack, pending: doubledProtection}), 2);
  record(doubledProtection);

  const avoided = {...attack.pending, evaded: true};
  rules.updateDamage(avoided);
  assert.equal(avoided.damage, 0);
  assert.equal(rules.returnDamageFor({...attack, pending: avoided}), 0);
  record(avoided);

  const simultaneous = plain(attack);
  simultaneous.players[0].hp = 2;
  simultaneous.players[1].hp = 4;
  const draw = record(stepPassing(rules, simultaneous, 'settle'));
  assert.deepEqual(Array.from(draw.players, player => player.hp), [0, 0]);
  assert.equal(draw.stage, 'finished');
  assert.equal(draw.winner, 'Draw');

  const saved = plain(simultaneous);
  saved.players[1].blessing = true;
  const blessing = record(stepPassing(rules, saved, 'settle'));
  assert.equal(blessing.players[1].hp, 1);
  assert.equal(blessing.players[1].blessing, false);
  assert.equal(blessing.winner, 'Paladin wins');

  const upkeep = start(rules, [0, 5]);
  upkeep.players.forEach(player => { player.hand = []; });
  Object.assign(upkeep, {stage: 'upkeep', turn: 2, upkeepBagDamage: 4, upkeepPrevention: 2, upkeepProtect: 1});
  Object.assign(upkeep.players[0], {burn: true, poison: 3});
  assert.equal(rules.upkeepIncoming(upkeep), 3);
  assert.equal(rules.upkeepIncoming({...upkeep, upkeepInvulnerability: true}), 0);
  const upkeepSettled = record(stepPassing(rules, plain(upkeep), 'resolveUpkeep'));
  assert.equal(upkeepSettled.players[0].hp, 47);
  assert.equal(upkeepSettled.stage, 'main1');
  assert.equal(upkeepSettled.upkeepProtect, 0);

  const isolated = plain(attack);
  rules.startSideDamage(isolated, 1, 4, 'Time Bomb', false, {keepPending: true});
  rules.startSideDamage(isolated, 0, 7, 'Shattered!');
  Object.assign(isolated.sideDamage, {prevention: 2, protect: 1});
  assert.equal(rules.sideIncoming(isolated.sideDamage), 2);
  assert.equal(rules.sideIncoming({...isolated.sideDamage, evaded: true}), 0);
  const nestedSettled = record(stepPassing(rules, plain(isolated), 'resolveSideDamage'));
  assert.equal(nestedSettled.players[0].hp, 48);
  assert.equal(nestedSettled.stage, 'sideDamage');
  assert.equal(nestedSettled.sideDamage.source, 'Time Bomb');
  const parentSettled = record(stepPassing(rules, plain(nestedSettled), 'resolveSideDamage'));
  assert.equal(parentSettled.players[1].hp, 46);
  assert.equal(parentSettled.stage, 'damage');
  assert.deepEqual(plain(parentSettled.pending), plain(attack.pending));
  return results;
}

// Run the actual hand-panel click handler with only the DOM methods it needs.
function checkMatchInterface() {
  const elements = new Map();
  const focusTarget = {focus() {}};
  const observers = [];
  class ResizeObserver {
    constructor(callback) { this.callback = callback; observers.push(this); }
    observe(target) { this.target = target; }
    disconnect() { this.target = null; }
    notify() { this.callback([{target:this.target}]); }
  }
  const observerFor = target => observers.findLast(observer=>observer.target===target);
  function element(id) {
    if (!elements.has(id)) {
      const listeners = new Map();
      let markup = '';
      elements.set(id, {
        get innerHTML() { return markup; },
        set innerHTML(value) {
          markup = value;
          this.disclosures = undefined;
          this.toolbar = id==='match' && value.includes('class="match-tools"')
            ? {height:60,getBoundingClientRect(){return {height:this.height};}} : null;
        },
        open: false, style: {setProperty(name,value){this[name]=value;}}, clientWidth: 300, complete: true,
        getBoundingClientRect() { return {width:this.clientWidth,height:this.clientHeight}; },
        contains(target) { return this.toolbar===target; },
        focus() {},
        querySelector(selector) {
          if (selector==='.match-tools') return this.toolbar;
          if (selector==='input[name="card-choice"]:checked' && this.innerHTML.includes('name="card-choice"')) {
            return {value: this.cardChoice ?? '0'};
          }
          return focusTarget;
        },
        setAttribute() {},
        append(child) { this.child = child; },
        scrollTo(left,top) { this.scrollLeft=left; this.scrollTop=top; },
        querySelectorAll(selector) {
          if (selector === 'details[data-disclosure]') {
            return this.disclosures ??= Array.from(markup.matchAll(/<details[^>]*data-disclosure="([^"]+)"([^>]*)>/g),
              ([, disclosure, attrs]) => ({dataset:{disclosure},open:/\bopen\b/.test(attrs)}));
          }
          if (selector !== '[data-ability-scan]') return [];
          this.abilityScans = Array.from(this.innerHTML.matchAll(/data-ability-scan data-seat="(\d)" data-card="(\d*)"/g),
            ([, seat, card]) => ({dataset:{seat, card}}));
          return this.abilityScans;
        },
        addEventListener(type, listener) { listeners.set(type, listener); },
        showModal() { this.open = true; },
        close() { this.open = false; },
        activate(type = 'click', event) { listeners.get(type)(event); },
        click(action, index, matchAttribute = '') {
          const control = this.innerHTML.match(/<(?:button|a)\b[^>]*>/g)?.find(markup =>
            markup.includes(`data-action="${action}"`) &&
            (index === undefined || markup.includes(`data-index="${index}"`)) &&
            markup.includes(matchAttribute) && !markup.includes(' disabled'));
          assert.ok(control, `${action} for ${index} should be available`);
          const tagName = control.startsWith('<a ') ? 'A' : 'BUTTON';
          const textContent = this.innerHTML.slice(this.innerHTML.indexOf(control) + control.length).split(`</${tagName.toLowerCase()}>`)[0];
          const dataset = Object.fromEntries(Array.from(control.matchAll(/data-([a-z]+(?:-[a-z]+)*)="([^"]*)"/g),
            ([, key, value]) => [key.replace(/-([a-z])/g, (_, letter) => letter.toUpperCase()), value]));
          const target = {dataset, textContent, tagName};
          let prevented = false;
          listeners.get('click')({target: {closest: () => target}, preventDefault() { prevented = true; }});
          if (tagName==='A')assert.ok(prevented);
        }
      });
    }
    return elements.get(id);
  }

  const fixture = start(engine, [0, 1]);
  for (const player of fixture.players) {
    player.deck = [...player.deck, ...player.hand].filter(id => id !== 9 && id !== 18);
    player.hand = [9, 18];
  }
  const storage = new Map([['dice-throne-card-pilot-v2', JSON.stringify(fixture)]]);
  const liveDeckIcon = {dataset:{deckCardBack:'0'},src:'card-back.webp'};
  const desktop = {matches: false};
  let createdCount=0;
  let downloadBlob;
  const downloads = [];
  const globals = {
    structuredClone, ResizeObserver,
    Blob: class {
      constructor(parts, options) { this.text = parts.join(''); this.type = options.type; }
    },
    URL: {
      createObjectURL(blob) { downloadBlob = blob; return 'blob:match-export'; },
      revokeObjectURL(url) { assert.equal(url,'blob:match-export'); downloadBlob = undefined; }
    },
    setTimeout(callback) { callback(); },
    confirm: () => true,
    alert(message) { throw Error(message); },
    location: {hash:'',pathname:'/dice-throne/',search:'',assign(url){this.destination=url;}},
    history: {state:null,replaceState(){globals.location.hash='';}},
    document: {
      body: {append() {}},
      createElement(tag) {
        if (tag === 'a') return {
          click() {
            assert.equal(this.href,'blob:match-export');
            downloads.push({filename:this.download, type:downloadBlob.type, json:JSON.parse(downloadBlob.text)});
          },
          remove() {}
        };
        return element('created-'+tag+'-'+(++createdCount));
      },
      getElementById(id) { return id === 'card-choice' ? null : element(id); },
      querySelectorAll(selector) { return selector==='img[data-deck-card-back]'?[liveDeckIcon]:[]; }
    },
    window: {
      diceThroneArt: {
        fullBoards: ['barbarian-board.webp', 'moon-elf-board.webp',
          ...Array.from({length: 43}, (_, index) => `hero-${index + 2}-board.webp`)],
        werewolfFullBoard: 'werewolf-board.webp',
        werewolfBoard: 'werewolf-scan.webp',
        cursedPirateBoard: 'cursed-pirate-scan.webp',
        cursedPirateFullBoard: 'cursed-pirate-board.webp',
        jeanDarkBoard: 'dark-phoenix-scan.webp',
        jeanDarkFullBoard: 'dark-phoenix-board.webp',
        bearDruidBoard: 'druid-bear-scan.webp',
        bearDruidFullBoard: 'druid-bear-board.webp',
        catDruidBoard: 'druid-cat-scan.webp',
        catDruidFullBoard: 'druid-cat-board.webp',
        leaflets: [['barbarian-front.webp', 'barbarian-back.webp']],
        back: 'card-back.webp',
        heroCardBacks: {barbarian:'barbarian-deck.webp','moon-elf':'moon-elf-deck.webp'},
        lokiIllusionBack: 'illusion-back.webp',
        lokiIllusions: ['illusion-0.webp','illusion-1.webp','illusion-2.webp'],
        krampusRejectsBack: 'rejects-back.webp',
        timeBomb: 'bomb-02.webp',
        timeBomb1: 'bomb-01.webp',
        burn: 'burn.webp',
        phoenixBurn: 'phoenix-burn.webp',
        poison: 'poison.webp',
        barbed: 'barbed.webp',
        seedling: 'seedling.webp',
        sapling: 'sapling.webp',
        dryad: 'dryad.webp',
        delayedPoison: 'delayed-poison.webp',
        evasive: 'evasive.webp',
        flight: 'flight.webp',
        holyPresence: 'holy-presence.webp',
        seraphCleanse: 'seraph-cleanse.webp',
        smoke: 'smoke-bomb.webp',
        ninjutsu: 'ninjutsu.webp',
        protect: 'protect.webp',
        lightning: 'storm-lightning.webp',
        battlePlan: 'battle-plan.webp',
        gambitAces: ['diamond-ace.webp','heart-ace.webp','spade-ace.webp','club-ace.webp'],
        molecularAcceleration: 'molecular-acceleration.webp',
        skeletalWarrior: 'warrior.webp',
        skeletalMage: 'mage.webp',
        boneGolem: 'golem.webp',
        undeadLeaflet: 'undead-reference.webp',
        corpseDial: 'corpses.webp',
        resurrect: 'resurrect.webp',
        nevermore: 'nevermore.webp',
        feather: 'feather.webp',
        diamondHelm: 'diamond-helm.webp',
        ultimaniumShield: 'ultimanium-shield.webp',
        tacticianProtect: 'tactician-protect.webp',
        blindingLight: 'blinding-light.webp',
        agility: 'agility.webp',
        punchify: 'punchify.webp',
        bolsterate: 'bolsterate.webp',
        cleansitude: 'cleansitude.webp',
        toxification: 'toxification.webp',
        deadpoolShoot: ['shoot-active.webp', 'shoot-inactive.webp'],
        deadpoolRps: ['rock.webp','paper.webp','scissors.webp'],
        donut: 'donut.webp',
        guardBreak: 'guard-break.webp',
        duelistFootwork: ['step-prevent.webp','step-draw.webp','step-neutral.webp','step-attack-1.webp','step-attack-3.webp'],
        honor: 'honor.webp',
        spellbound: 'spellbound.webp',
        cosmicRay: 'cosmic-ray.webp',
        bagOfTricks: 'bag-of-tricks.webp',
        mjolnir: 'mjolnir.webp',
        cheer: 'cheer.webp',
        eggNog: 'egg-nog.webp',
        dialSun: 'dawn.webp',
        dialDusk: 'dusk.webp',
        icemanFreezer: 'iceman-freezer.webp',
        iceShard: 'ice-shard.webp',
        glide: 'glide.webp',
        curmudgeonCoin: 'curmudgeon-coin.webp',
        nyraDials: ['nyra-active.webp', 'nyra-downed.webp'],
        artificerBots: {healbot:['basic-heal.webp','advanced-heal.webp']},
        krampusRejects: Array(6).fill('reject.webp'),
        sharedCards: Array.from({length: 18}, (_, index) => `card-${index + 1}.webp`),
        marvelSharedCards: Array.from({length: 18}, (_, index) => `marvel-card-${index + 1}.webp`),
        uniqueCards: Array.from({length: 45}, (_, hero) =>
          Array.from({length: 20}, (_, index) => `hero-${hero}-card-${index + 19}.webp`)),
        manifestDice: Array.from({length: 6}, (_, index)=>`manifest-${index+1}.webp`),
        dice: Array.from({length: 45}, () => Array(6).fill('die.webp'))
      },
      addEventListener() {},
      matchMedia(query) { return query.includes('pointer: fine') ? desktop : {matches: false}; }
    },
    localStorage: {
      getItem(key) { return storage.get(key); },
      setItem(key, value) { storage.set(key, value); }
    }
  };
  const mount = () => {
    const context = vm.createContext({...globals,DTGameSession:{active:true},crypto:require('node:crypto').webcrypto});
    loadEngine(docs, context);
    vm.runInContext(fs.readFileSync(path.join(docs, 'integration.js'), 'utf8'), context, {filename: 'integration.js'});
    vm.runInContext(fs.readFileSync(path.join(docs, 'app.js'), 'utf8'), context, {filename: 'app.js'});
    return context;
  };
  let context = mount();

  const hand = element('hand-content');
  const firstToolbar = element('match').toolbar;
  assert.ok(firstToolbar);
  const toolbarSize = observerFor(firstToolbar);
  toolbarSize.notify();
  assert.equal(element('match').style['--match-tools-height'],'60px');
  firstToolbar.height = 111.5;
  toolbarSize.notify();
  assert.equal(element('match').style['--match-tools-height'],'112px');
  assert.match(element('match').innerHTML, /class="hero-portrait" src="\.\/portraits\/barbarian\.webp" alt=""/);
  assert.match(element('match').innerHTML, /class="hero-portrait" src="\.\/portraits\/moon-elf\.webp" alt=""/);
  assert.match(element('match').innerHTML, /Barbarian’s hand, 2 cards, 1 playable/);
  assert.match(element('match').innerHTML, /Moon Elf’s hand, 2 cards, 1 playable/);
  element('match').click('open-hand', 0);
  assert.ok(element('hand-dialog').open);
  assert.equal(element('hand-cp').textContent, '2 CP');
  assert.match(hand.innerHTML, /data-action="inspect-card" class="card-preview"[^>]*>View<\/button>/);
  hand.click('select-card', 9);
  hand.click('playCard', 9);
  assert.notEqual(element('match').toolbar,firstToolbar);
  assert.equal(observerFor(element('match').toolbar),toolbarSize);
  const saved = () => JSON.parse(storage.get('dice-throne-card-pilot-v2')).players[0];
  assert.equal(saved().cp, 4);
  assert.equal(element('hand-cp').textContent, '4 CP');
  assert.deepEqual(saved().discard, [9]);

  hand.click('select-card', 18);
  assert.match(hand.innerHTML, /Unavailable in this window/);
  hand.click('sell', 18);
  assert.equal(saved().cp, 5);
  assert.equal(element('hand-cp').textContent, '5 CP');
  assert.deepEqual(saved().hand, []);
  assert.deepEqual(saved().discard, [9, 18]);
  element('hand-dialog').close();
  const match = element('match');
  const arenaMarkup = () => match.innerHTML.slice(match.innerHTML.indexOf('<section class="arena"'));
  const savedMatch = () => JSON.parse(storage.get('dice-throne-card-pilot-v2'));

  const assertEffectControl = (hero, action, attribute = '') => {
    const hasControl = markup => (markup.match(/<button[^>]*>/g) ?? []).some(button =>
      button.includes(`data-action="${action}"`) && button.includes(attribute));
    const panels = [...match.innerHTML.matchAll(/<details class="match-effects"[^>]*>\s*<summary><span>([^<]+)<\/span>[\s\S]*?<\/summary>([\s\S]*?)<\/div><\/details>(?=<details class="match-effects"|<\/div>\n    |\n    )/g)];
    const containingControl = panels.filter(([, , markup]) => hasControl(markup)).map(([, heading]) => heading);
    assert.deepEqual(containingControl, [`Available effects · ${hero}`], action);
    const decisionMarkup = match.innerHTML.split('<div class="decision-actions">')[1].split('<details class="action-log"')[0];
    assert.equal(hasControl(decisionMarkup), false, action);
  };
  const effectNoticeResults = vm.runInContext(`(() => {
    const previousNotices = effectNotices.slice();
    const previousPlans = effectDicePlans.slice();
    const choice = (id, label, attrs='') => ({id,control:button(id,label,attrs)});
    effectNotices.fill(null);
    effectDicePlans.splice(0, effectDicePlans.length,
      {options:[{dice:[[0,null]]}]}, {options:[{dice:[[0,null]]}]}, {options:[{dice:[[1,null]]}]});
    const chi = choice('preventChi','Spend 1 Chi · prevent 1 damage','data-amount="1"');
    const moreChi = choice('preventChi','Spend 2 Chi · prevent 2 damage','data-amount="2"');
    const evasive = choice('evade','Spend Evasive');
    const tactical = index => choice('open-effect-dice','Spend Tactical Advantage · reroll a die','data-index="'+index+'"');
    const results = [
      effectNoticeCounts([chi],0,false),
      effectNoticeCounts([tactical(0)],1,false),
      effectNoticeCounts([evasive,moreChi],0,false),
      effectNoticeCounts([tactical(1)],1,false),
      effectNoticeCounts([tactical(2)],1,false),
      effectNoticeCounts([evasive,moreChi],0,true),
      effectNoticeCounts([moreChi,evasive],0,false),
      effectNoticeCounts([moreChi],0,false),
      effectNoticeCounts([moreChi,evasive],0,false),
      effectNoticeCounts([tactical(2)],1,false)
    ];
    effectNotices.splice(0, effectNotices.length, ...previousNotices);
    effectDicePlans.splice(0, effectDicePlans.length, ...previousPlans);
    return results.map(({added,changed})=>[added,changed]);
  })()`, context);
  assert.deepEqual(plain(effectNoticeResults), [[0,0],[0,0],[1,1],[0,0],[0,1],[0,0],[0,0],[0,0],[1,0],[0,1]]);
  const mjolnirNotices = vm.runInContext(`(() => {
    const previous = effectNotices[0];
    effectNotices[0] = null;
    const row = (direction, card, index) => ({
      id:'mjolnir', title:'Mjölnir · discard a card to '+direction,
      control:button('thorPassive',card,'data-index="'+index+'"')
    });
    const ready = row('throw','Discard Double Up!',0);
    const states = [
      effectNoticeCounts([ready],0,true),
      effectNoticeCounts([],0,false),
      effectNoticeCounts([],0,true),
      effectNoticeCounts([row('throw','Discard Double Up!',1)],0,false),
      effectNoticeCounts([row('retrieve','Discard Double Up!',1)],0,false),
      effectNoticeCounts([row('throw','Discard Tip It!',0)],0,false)
    ];
    effectNotices[0] = previous;
    return states.map(({added,changed})=>[added,changed]);
  })()`, context);
  assert.deepEqual(plain(mjolnirNotices), [[0,0],[0,0],[0,0],[0,0],[0,1],[0,1]]);
  const deck = element('deck-content');
  const beforeDeck = savedMatch();
  match.click('open-deck', 0);
  assert.ok(element('deck-dialog').open);
  assert.equal(element('deck-title').textContent, 'Barbarian’s deck list');
  assert.deepEqual(Array.from(deck.innerHTML.matchAll(/<details class="deck-group"><summary>([^<]+)<\/summary>/g), m => m[1]),
    ['Main Phase', 'Roll Phase', 'Instant', 'Upgrades', 'Discard pile']);
  assert.equal((deck.innerHTML.match(/data-action="inspect-card" class="card-preview"[^>]*>View<\/button>/g) ?? []).length, 32);
  assert.doesNotMatch(deck.innerHTML, /Adrenaline Surge!/);
  assert.match(deck.innerHTML, /Concuss![\s\S]*Get That Outta Here![\s\S]*Transference!/);
  assert.match(deck.innerHTML, /<summary>Discard pile<\/summary>[\s\S]*Getting Paid!<small>In discard<\/small>[\s\S]*Six-It!<small>In discard<\/small>/);
  assert.match(deck.innerHTML, /Smack II<small>Draw pile<\/small>/);
  deck.click('inspect-card', 19);
  assert.ok(element('viewer').open);
  assert.equal(element('viewer-image').src, 'hero-0-card-19.webp');
  const cardViewport = element('viewer-scroll');
  const cardImage = element('viewer-image');
  Object.assign(cardViewport,{clientWidth:355,clientHeight:482.25});
  Object.assign(cardImage,{naturalWidth:632,naturalHeight:1011});
  cardImage.activate('load');
  assert.equal(cardImage.style.width,'301px');
  element('zoom-in').activate();
  assert.ok(parseFloat(cardImage.style.width)>355);
  cardViewport.clientHeight=410;
  observerFor(cardViewport).notify();
  assert.equal(cardImage.style.width,`${410*632/1011*1.5}px`);
  cardViewport.scrollTop=25;
  element('zoom-fit').activate();
  assert.equal(cardImage.style.width,'256px');
  assert.equal(cardViewport.scrollTop,0);
  Object.assign(cardViewport,{clientWidth:300,clientHeight:undefined});
  Object.assign(cardImage,{naturalWidth:undefined,naturalHeight:undefined});
  element('viewer').close();
  assert.ok(element('deck-dialog').open);
  assert.deepEqual(savedMatch(), beforeDeck);
  element('deck-dialog').close();
  assert.match(match.innerHTML, /<a href="#deck-dialog" class="discard-link"[^>]*data-index="0" data-location="discard"[^>]*>Discard 2<\/a>/);
  match.click('open-deck', 0, 'data-location="discard"');
  assert.equal(element('deck-title').textContent, 'Barbarian · Discard pile (2)');
  assert.match(deck.innerHTML, /Getting Paid!.*Six-It!/s);
  assert.doesNotMatch(deck.innerHTML, /Smack II/);
  element('deck-dialog').close();
  match.click('open-deck', 1, 'data-location="discard"');
  assert.match(deck.innerHTML, /Discard pile is empty/);
  element('deck-dialog').close();
  match.click('open-deck', 1);
  assert.match(deck.innerHTML, /Six-It!<small>In hand<\/small>/);
  assert.doesNotMatch(deck.innerHTML, /<summary>Discard pile<\/summary>/);
  element('deck-dialog').close();
  match.click('open-hand', 1);
  assert.match(element('hand-title').textContent, /Moon Elf’s hand/);
  assert.equal(element('hand-cp').textContent, '2 CP');
  hand.click('select-card', 9);
  assert.doesNotMatch(hand.innerHTML, /Sell for 1 CP/);
  hand.click('playCard', 9);
  assert.equal(savedMatch().players[1].cp, 4);
  assert.equal(element('hand-cp').textContent, '4 CP');
  assert.deepEqual(savedMatch().players[1].hand, [18]);
  assert.equal(saved().cp, 5);
  element('hand-dialog').close();

  const heroSheet = element('hero-sheet');
  const heroSheetContent = element('hero-sheet-content');
  const beforeSheet = savedMatch();
  match.click('open-hero-details', 0);
  assert.ok(heroSheet.open);
  assert.equal(element('hero-sheet-title').textContent, 'Barbarian');
  assert.doesNotMatch(heroSheetContent.innerHTML, /in hand|Equipped upgrades/);
  assert.match(heroSheetContent.innerHTML, /<a href="#deck-dialog" class="discard-link"[^>]*data-location="discard"[^>]*>Discard 2<\/a>/);
  heroSheetContent.click('open-deck', 0, 'data-location="discard"');
  assert.equal(element('deck-title').textContent, 'Barbarian · Discard pile (2)');
  assert.match(deck.innerHTML, /Getting Paid!.*Six-It!/s);
  assert.doesNotMatch(deck.innerHTML, /Smack II/);
  assert.ok(!element('view-all-deck').hidden);
  element('view-all-deck').activate();
  assert.equal(element('deck-title').textContent, 'Barbarian’s deck list');
  assert.ok(element('view-all-deck').hidden);
  element('deck-dialog').close();
  heroSheetContent.click('open-deck', 0, 'data-location="draw"');
  assert.match(element('deck-title').textContent, /Barbarian · Draw pile \(\d+\)/);
  assert.match(deck.innerHTML, /Smack II/);
  assert.doesNotMatch(deck.innerHTML, /Getting Paid!|Six-It!/);
  element('deck-dialog').close();
  assert.ok(heroSheet.open);
  heroSheet.close();
  assert.deepEqual(savedMatch(), beforeSheet);

  assert.match(match.innerHTML, /Barbarian to act/);
  const beforeAid = savedMatch();
  const viewerImage = element('viewer-image');
  element('open-player-aid').activate();
  assert.ok(element('viewer').open);
  assert.equal(element('player-aid-sections').hidden, false);
  assert.equal(element('leaflet-front').hidden, true);
  assert.equal(viewerImage.src, './player-aid/turn-summary.webp');
  element('aid-quick-reference').activate();
  assert.equal(viewerImage.src, './player-aid/quick-reference.webp');
  element('zoom-in').activate();
  assert.equal(viewerImage.style.width, '450px');
  element('aid-damage-cheat-sheet').activate();
  assert.equal(viewerImage.src, './player-aid/damage-cheat-sheet.webp');
  assert.equal(viewerImage.style.width, '300px');
  element('viewer').close();
  assert.deepEqual(savedMatch(), beforeAid);
  match.click('inspect-board', 0);
  assert.equal(element('viewer').open, true);
  assert.equal(element('player-aid-sections').hidden, true);
  assert.equal(element('viewer-image').src, 'barbarian-board.webp');
  assert.equal(element('board-upgrades-tab').textContent, 'Upgrades (0)');
  assert.match(match.innerHTML, /class="board-button" data-index="0"[^>]*><span>Board<\/span><small>0 upgrades<\/small>/);
  element('board-upgrades-tab').activate();
  assert.match(element('board-upgrades-panel').innerHTML, /No equipped upgrades/);
  assert.ok(element('viewer-zoom').hidden);
  element('viewer').close();
  const leaflet = element('viewer-image');
  const scroll = element('viewer-scroll');
  Object.assign(scroll, {clientWidth: 1000, clientHeight: 400});
  match.click('inspect-leaflet', 0);
  assert.equal(leaflet.src, 'barbarian-front.webp');
  assert.equal(leaflet.style.width, '1000px');
  Object.assign(leaflet, {naturalWidth: 1000, naturalHeight: 800});
  leaflet.activate('load');
  assert.equal(leaflet.style.width, '500px');
  element('zoom-in').activate();
  assert.equal(leaflet.style.width, '750px');
  element('leaflet-back').activate();
  assert.equal(leaflet.src, 'barbarian-back.webp');
  assert.equal(leaflet.style.width, '500px');
  Object.assign(leaflet, {naturalWidth: 800, naturalHeight: 1000});
  leaflet.activate('load');
  assert.equal(leaflet.style.width, '320px');
  scroll.clientWidth=300;
  observerFor(scroll).notify();
  assert.equal(leaflet.style.width, '300px');
  scroll.clientWidth=1000;
  element('viewer').close();
  desktop.matches = true;
  element('open-player-aid').activate();
  Object.assign(viewerImage, {naturalWidth: 505, naturalHeight: 808});
  viewerImage.activate('load');
  assert.equal(viewerImage.style.width, '250px');
  element('viewer').close();
  Object.assign(viewerImage, {naturalWidth: 1000, naturalHeight: 800});
  assert.match(match.innerHTML, /data-action="open-deck" class="draw-count"[^>]*><img src="card-back\.webp" alt="" data-deck-card-back="0">Draw \d+/);
  const cardBackToggle = element('hero-card-backs');
  assert.equal(cardBackToggle.checked,false);
  const savedBeforeCardBackToggle = savedMatch();
  cardBackToggle.checked = true;
  cardBackToggle.activate('change');
  assert.equal(liveDeckIcon.src,'barbarian-deck.webp');
  assert.deepEqual(savedMatch(),savedBeforeCardBackToggle);
  context = mount();
  assert.equal(cardBackToggle.checked,true);
  assert.match(match.innerHTML,/src="barbarian-deck\.webp" alt="" data-deck-card-back="0"/);
  assert.match(match.innerHTML,/src="moon-elf-deck\.webp" alt="" data-deck-card-back="1"/);
  cardBackToggle.checked = false;
  cardBackToggle.activate('change');
  assert.equal(liveDeckIcon.src,'card-back.webp');
  assert.match(match.innerHTML, /Moon Elf’s hand, 1 card, 0 playable/);
  assert.doesNotMatch(match.innerHTML, /Open either hero’s Hand|eligible Instant cards now/);
  match.click('begin');
  assert.match(match.innerHTML, /Offensive Roll/);
  assert.match(match.innerHTML, /<strong class="ability-name">Smack<\/strong><small class="ability-requirement">3–5 Swords<\/small><small class="ability-effect">4 \/ 6 \/ 8 damage<\/small>/);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 5);
  match.click('roll');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.equal((match.innerHTML.match(/src="die.webp"/g) ?? []).length, 5);
  assert.doesNotMatch(match.innerHTML, /class="reroll-badge"/);
  assert.match(match.innerHTML, /<strong class="ability-name">Sturdy Blow<\/strong><small class="ability-requirement">2 × Sword \+ 2 × POW<\/small><small class="ability-effect">4 undefendable<\/small>/);
  assert.match(match.innerHTML, /<strong class="ability-name">Fortitude<\/strong><small class="ability-requirement">3–5 Life<\/small><small class="ability-effect">Heal 4 \/ 5 \/ 6<\/small>/);
  assert.equal(savedMatch().attempts, 1);
  assert.deepEqual(savedMatch().dice, [3,3,3,3,3]);
  assert.equal(savedMatch().uiRollRequest, undefined);
  context = mount();
  assert.deepEqual(savedMatch().dice, [3,3,3,3,3]);
  match.click('hold', 0);
  vm.runInContext('const rerollFaces = [.9,.37,.9,.9]; Math.random = () => rerollFaces.shift();', context);
  match.click('roll');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.match(match.innerHTML, /aria-pressed="true" aria-label="Die 1, [^"]+held/);
  assert.deepEqual(savedMatch().dice, [3,6,3,6,6]);
  assert.equal(savedMatch().attempts, 2);
  assert.equal((match.innerHTML.match(/class="reroll-badge"/g) ?? []).length, 4);
  assert.match(match.innerHTML, /aria-label="Die 3, 3 [^"]+, rerolled/);
  assert.doesNotMatch(match.innerHTML, /aria-label="Die 1, [^"]+, rerolled/);
  match.click('hold', 2);
  assert.equal((match.innerHTML.match(/class="reroll-badge"/g) ?? []).length, 4);

  // An upgrade from Preview 3 keeps a roll which was already saved and revealed.
  const legacyRoll = {...savedMatch(), uiRollRequest: {
    action: {type: 'roll'}, rollType: 'roll', reveal: [{primary: true, seat: 0}],
    next: {...savedMatch(), attempts: 3, dice: [3,1,1,1,1]}
  }};
  storage.set('dice-throne-card-pilot-v2', JSON.stringify(legacyRoll));
  context = mount();
  assert.equal(savedMatch().attempts, 3);
  assert.deepEqual(savedMatch().dice, [3,1,1,1,1]);
  assert.equal(savedMatch().uiRollRequest, undefined);

  const manifest = start(engine, [36, 0]);
  manifest.stage = 'offence';
  manifest.players.forEach(player => {player.hand = [];});
  context.testMatch = plain(manifest);
  vm.runInContext('state = testMatch; names = heroNames(state); let manifestRolls = 0; Math.random = () => { manifestRolls++; return .37; }; render();', context);
  assert.equal(vm.runInContext('manifestRolls', context), 0);
  assert.match(match.innerHTML, /aria-label="Unrolled Manifest die"[^>]*>[\s\S]*?class="die empty"/);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 6);
  match.click('roll');
  assert.equal(vm.runInContext('manifestRolls', context), 6);
  assert.equal(savedMatch().players[0].manifestDie, 3);
  assert.match(match.innerHTML, /alt="Manifest die rolled 3"/);
  assert.doesNotMatch(match.innerHTML, /aria-label="Unrolled Manifest die"|data-action="advance-roll"/);

  vm.runInContext('state.players[0].hand=[psylocke.constructId]; Math.random = () => .9; render();',context);
  match.click('open-hand',0);
  hand.click('select-card',27);
  hand.click('playCard',27);
  assert.match(match.innerHTML,/id="action-title">Construct!<\/h2>/);
  assert.match(match.innerHTML,/aria-label="Unrolled Manifest die"[^>]*>\s*<span class="die empty"/);
  match.click('roll-request');
  assert.match(match.innerHTML,/src="manifest-6\.webp" alt="Manifest die rerolled 6"/);
  assert.doesNotMatch(match.innerHTML.split('aria-label="Roll result"')[1],/src="die\.webp"/);
  match.click('advance-roll');
  assert.equal(savedMatch().players[0].manifestDie,6);
  assert.deepEqual(savedMatch().dice,[3,3,3,3,3]);
  assert.deepEqual(savedMatch().players[0].discard,[27]);

  const manipulation = start(engine, [0, 1]);
  manipulation.stage = 'offence';
  manipulation.attempts = 1;
  manipulation.dice = [4,2,3,2,1];
  manipulation.held = Array(5).fill(false);
  manipulation.players[0].cp = 5;
  manipulation.players[0].hand = [11,12];
  manipulation.players[1].hand = [];
  context.testMatch = plain(manipulation);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 11);
  assert.doesNotMatch(hand.innerHTML, /id="card-choice"/);
  const beforeCardPlay = savedMatch();
  hand.click('playCard', 11);
  assert.equal(element('hand-dialog').open, false);
  assert.match(match.innerHTML, /aria-label="Choose dice"/);
  match.click('pick-card-die', 3);
  assert.match(match.innerHTML, /New face for die 4/);
  assert.match(match.innerHTML, /data-action="pick-card-face"[^>]*>[^<]*<img/);
  match.click('pick-card-face', 5);
  match.click('pick-card-die', 0);
  match.click('pick-card-face', 2);
  assert.deepEqual(savedMatch(), beforeCardPlay);
  match.click('cancel-card-dice');
  assert.equal(element('hand-dialog').open, true);
  assert.deepEqual(savedMatch(), beforeCardPlay);
  hand.click('playCard', 11);
  match.click('pick-card-die', 3);
  match.click('pick-card-face', 5);
  match.click('pick-card-die', 0);
  assert.match(match.innerHTML, /data-action="pick-card-face"[^>]+data-index="4"/);
  match.click('pick-card-face', 4);
  assert.match(match.innerHTML, /2 of 2 selected/);
  assert.equal((match.innerHTML.match(/data-action="pick-card-die"/g) ?? []).length, 2);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [4,2,3,5,1]);
  assert.deepEqual(savedMatch().players[0].hand, [12]);
  assert.equal(savedMatch().players[0].cp, 2);

  vm.runInContext('let cardRollCalls=0; Math.random=()=>{ cardRollCalls++; return .9; };', context);
  match.click('open-hand', 0);
  hand.click('select-card', 12);
  hand.click('playCard', 12);
  assert.doesNotMatch(match.innerHTML, /type="checkbox"/);
  assert.match(match.innerHTML, /data-action="confirm-card-dice"[^>]+disabled/);
  match.click('pick-card-die', 1);
  assert.equal(vm.runInContext('cardRollCalls', context), 0);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [4,6,3,5,1]);
  assert.equal(savedMatch().retry.seat, 0);
  assert.equal(savedMatch().uiRollRequest, undefined);
  assert.equal(vm.runInContext('cardRollCalls', context), 1);
  assert.match(match.innerHTML, /data-action="retryDie"[^>]+disabled/);
  assert.doesNotMatch(match.innerHTML, /type="checkbox"/);
  match.click('pick-reroll-die', 1);
  assert.match(match.innerHTML, /data-action="pick-reroll-die"[^>]+data-index="1" aria-pressed="true"/);
  assert.equal(vm.runInContext('cardRollCalls', context), 1);
  vm.runInContext('Math.random=()=>{ cardRollCalls++; return .5; };', context);
  match.click('retryDie');
  assert.deepEqual(savedMatch().dice, [4,4,3,5,1]);
  assert.equal(savedMatch().retry, null);
  assert.equal(vm.runInContext('cardRollCalls', context), 2);

  context.testMatch = plain(manipulation);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 12);
  hand.click('playCard', 12);
  match.click('pick-card-die', 0);
  match.click('pick-card-die', 4);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [4,2,3,2,4]);
  assert.match(match.innerHTML, /aria-label="Die 1, 4 [^"]+, rerolled/);
  assert.match(match.innerHTML, /aria-label="Die 5, 4 [^"]+, rerolled/);
  assert.equal((match.innerHTML.match(/class="reroll-badge"/g) ?? []).length, 2);
  assert.ok(!savedMatch().retry);
  assert.equal(vm.runInContext('cardRollCalls', context), 4);

  const samesies = plain(manipulation);
  samesies.dice = [1,2,3,4,5];
  samesies.players[0].hand = [13,14];
  context.testMatch = samesies;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 13);
  hand.click('playCard', 13);
  match.click('pick-card-die', 0);
  match.click('pick-card-face', 4);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [4,2,3,4,5]);
  match.click('open-hand', 0);
  hand.click('select-card', 14);
  hand.click('playCard', 14);
  match.click('pick-card-die', 1);
  match.click('pick-card-face', 4);
  assert.equal((match.innerHTML.match(/data-action="confirm-card-dice"/g) ?? []).length, 1);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [4,4,3,4,5]);
  assert.deepEqual(savedMatch().players[0].hand, []);
  assert.equal(savedMatch().players[0].cp, 2);

  const incomeTurn = start(engine, [0, 1]);
  incomeTurn.stage = 'discard';
  incomeTurn.players[0].hand = [];
  Object.assign(incomeTurn.players[1], {cp: 15, hand: [6], deck: [11, 12, 13]});
  context.testMatch = plain(incomeTurn);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('next');
  assert.equal(savedMatch().stage, 'income');
  assert.match(match.innerHTML, /Turn 2 · Income Phase/);
  context = mount();
  match.click('open-hand', 1);
  hand.click('select-card', 6);
  hand.click('playCard', 6);
  assert.equal(savedMatch().players[1].cp, 14);
  assert.match(match.innerHTML, /data-action="collectIncome"/);
  element('hand-dialog').close();
  match.click('collectIncome');
  assert.equal(savedMatch().stage, 'main1');
  assert.equal(savedMatch().players[1].cp, 15);
  assert.deepEqual(savedMatch().players[1].hand, [13, 12, 11]);

  const ninjaDefence = start(engine, [0, 6]);
  ninjaDefence.stage = 'defenceResponse';
  ninjaDefence.defenceDice = [1,2,3,5];
  ninjaDefence.pending = {name:'Smack',attack:true,damage:4,returnDamage:0,ninjaDefenceRerolls:1};
  ninjaDefence.extraDefence = 1;
  ninjaDefence.players.forEach(player=>{ player.hand = []; });
  context.testMatch = plain(ninjaDefence);
  vm.runInContext('state = testMatch; names = heroNames(state); render(); Math.random=()=>.9;', context);
  assert.doesNotMatch(match.innerHTML, /type="checkbox"/);
  match.click('pick-reroll-die', 0);
  match.click('pick-reroll-die', 2);
  assert.match(match.innerHTML, /data-action="abilityReroll"[^>]+disabled/);
  assert.deepEqual(savedMatch().defenceDice, [1,2,3,5]);
  match.click('extraDefence');
  assert.deepEqual(savedMatch().defenceDice, [6,2,6,5]);
  assert.equal(savedMatch().extraDefence, 0);
  match.click('pick-reroll-die', 1);
  match.click('abilityReroll');
  assert.deepEqual(savedMatch().defenceDice, [6,6,6,5]);
  assert.match(match.innerHTML, /aria-label="Die 2, 6 [^"]+, rerolled/);
  assert.equal((match.innerHTML.match(/class="reroll-badge"/g) ?? []).length, 1);
  assert.equal(savedMatch().pending.ninjaDefenceRerolls, 0);
  vm.runInContext('Math.random=()=>.5;', context);

  manipulation.players[0].hand = [8];
  context.testMatch = plain(manipulation);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 8);
  hand.click('playCard', 8);
  match.click('pick-card-die', 0);
  const tipItFaces = [...match.innerHTML.matchAll(/data-action="pick-card-face"[^>]*data-index="(\d)"/g)]
    .map(([, face]) => Number(face));
  assert.deepEqual(tipItFaces, [3,5]);
  match.click('pick-card-face', 5);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [5,2,3,2,1]);

  const opponentDice = start(engine, [0, 12]);
  opponentDice.stage = 'gunContest';
  opponentDice.pending = {name: 'Smack', attack:true, grossDamage:7, damage:7, returnDamage:0};
  opponentDice.gunContest = {seat:1, kind:'duel', dice:[2,5]};
  opponentDice.players[0].hand = [16];
  opponentDice.players[1].hand = [];
  context.testMatch = plain(opponentDice);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 16);
  hand.click('playCard', 16);
  assert.match(match.innerHTML, /<strong>Barbarian<\/strong>.*<strong>Gunslinger<\/strong>/);
  assert.equal((match.innerHTML.match(/data-action="pick-card-die"/g) ?? []).length, 1);
  match.click('pick-card-die', 0);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().gunContest.dice, [4,5]);
  assert.match(match.innerHTML, /<strong>Gunslinger<\/strong>.*aria-label="Die 1, 4 [^"]+, rerolled/);
  assert.equal((match.innerHTML.match(/class="reroll-badge"/g) ?? []).length, 1);

  const mesmerized = start(engine, [0, 11]);
  mesmerized.stage = 'offence';
  mesmerized.attempts = 1;
  mesmerized.dice = [3,3,3,3,3];
  mesmerized.held = Array(5).fill(false);
  mesmerized.players[1].mesmerize = 1;
  mesmerized.players.forEach(player => { player.hand = []; });
  context.testMatch = plain(mesmerized);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /data-action="mesmerize"/);
  assert.match(match.innerHTML, /Offensive Roll/);
  match.click('roll');
  assert.equal(savedMatch().attempts, 2);
  assert.ok(!savedMatch().response);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"|data-action="roll-request"|data-action="passResponse"/);

  context.testMatch = plain(mesmerized);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('mesmerize');
  assert.match(match.innerHTML, /aria-label="Mesmerize token effect"/);
  assert.match(match.innerHTML, /class="die empty"/);
  vm.runInContext('Math.random = () => .99;',context);
  match.click('roll-request');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.ok(!savedMatch().players[1].mesmerize);
  assert.equal(savedMatch().attempts, 1);
  assert.match(match.innerHTML, /data-action="resolveMesmerize"/);
  match.click('resolveMesmerize');
  assert.match(match.innerHTML, /Choose one of the opponent’s dice to reroll/);
  match.click('pick-match-die',0);
  match.click('rerollMesmerized');
  assert.equal(savedMatch().dice[0],6);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);

  const bleeding = start(engine,[0,11]);
  bleeding.stage = 'upkeep';
  bleeding.players[0].bleed = 2;
  bleeding.players.forEach(player=>{ player.hand = []; });
  context.testMatch = bleeding;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /aria-label="Bleed token effect"/);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length,2);
  assert.match(match.innerHTML, /data-action="resolveUpkeep"[^>]*>Roll dice/);
  vm.runInContext("const bleedFaces = [.37,.99]; Math.random = () => bleedFaces.shift() ?? .37;", context);
  match.click('resolveUpkeep');
  assert.deepEqual(savedMatch().bleedRoll,[3,6]);
  assert.equal(savedMatch().players[0].bleed,2);
  assert.match(match.innerHTML, /data-action="resolveBleed"/);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"|data-action="roll-request"/);
  match.click('resolveBleed');
  assert.equal(savedMatch().players[0].bleed,1);

  for(const rules of ['classic','jan2027'])for(const face of [2,6]){
    const nestedBleed=start(engine,[0,11]);
    nestedBleed.rules=rules;
    nestedBleed.stage='upkeep';
    nestedBleed.players[0].bleed=2;
    nestedBleed.players[1].mesmerize=1;
    nestedBleed.players.forEach(player=>player.hand=[]);
    context.testMatch=nestedBleed;
    vm.runInContext('state=testMatch; names=heroNames(state); Math.random=()=>.20; render();',context);
    match.click('resolveUpkeep');
    assert.deepEqual(savedMatch().bleedRoll,[2,2]);
    if(rules==='jan2027'){
      match.click('resolveBleed');
      assert.equal(savedMatch().response?.seat,1);
    }
    match.click('mesmerize');
    const renderedDice=()=> (arenaMarkup().match(/class="die(?: |")/g)??[]).length;
    assert.equal(renderedDice(),1);
    context.mesmerizeRandomCalls=0;
    vm.runInContext(`Math.random=()=>{mesmerizeRandomCalls++;return ${(face-.5)/6};};`,context);
    match.click('roll-request');
    assert.equal(context.mesmerizeRandomCalls,1,'One random die for Mesmerize');
    assert.deepEqual(savedMatch().mesmerizeRoll.dice,[face]);
    assert.deepEqual(savedMatch().bleedRoll,[2,2]);
    assert.ok(!savedMatch().players[1].mesmerize);
    assert.equal(renderedDice(),1,'Only the current Mesmerize die is displayed');
    assert.equal((arenaMarkup().match(/aria-label="Mesmerize token effect"/g)??[]).length,1);
    assert.doesNotMatch(arenaMarkup(),/aria-label="Bleed token effect"/);
    match.click('resolveMesmerize');
    if(savedMatch().response)match.click('passResponse');
    assert.equal(renderedDice(),2);
    if(face===6){
      assert.match(arenaMarkup(),/Choose one of the opponent’s dice to reroll/);
      match.click('pick-match-die',1);
      context.mesmerizeRandomCalls=0;
      vm.runInContext('Math.random=()=>{mesmerizeRandomCalls++;return .99;};',context);
      match.click('rerollMesmerized');
      assert.equal(context.mesmerizeRandomCalls,1,'One selected Bleed die is rerolled');
    }
    assert.deepEqual(savedMatch().bleedRoll,face===6?[2,6]:[2,2]);
    assert.equal(savedMatch().mesmerizeRoll,undefined);
    assert.equal(renderedDice(),2);
    assert.match(arenaMarkup(),/aria-label="Bleed token effect"/);
    match.click('resolveBleed');
    assert.equal(savedMatch().players[0].bleed,face===6?1:2);
    assert.equal(engine.upkeepIncoming(savedMatch(),0),face===6?1:2);
    const beforeDamage=savedMatch().players[0].hp;
    match.click('resolveUpkeep');
    if(savedMatch().response)match.click('passResponse');
    assert.equal(savedMatch().players[0].hp,beforeDamage-(face===6?1:2));
  }

  const iceStorage = start(engine, [34, 0]);
  iceStorage.stage = 'main1';
  Object.assign(iceStorage.players[0], {iceShard:0, glide:false, freezer:{shards:5, glide:false}});
  context.testMatch = plain(iceStorage);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const freezerMarkup = () => match.innerHTML.match(/class="hero-permanent-tokens">([\s\S]*?)<\/div>/)[1];
  assert.match(freezerMarkup(), /aria-label="The Freezer · 5 of 5 Ice Shards · No Glide"/);
  assert.match(freezerMarkup(), /ice-shard\.webp[\s\S]*?>5<\/small>[\s\S]*?glide\.webp[\s\S]*?>0<\/small>/);
  assert.doesNotMatch(freezerMarkup(), /data-action="inspect-token"/);
  assert.doesNotMatch(match.innerHTML, /class="hero-attached-tokens"/);
  vm.runInContext('state.players[0].iceShard = 1; render();', context);
  assert.match(match.innerHTML, /class="hero-attached-tokens"><button[^>]*data-action="inspect-token"[^>]*aria-label="Ice Shards 1\/5"/);
  match.click('inspect-freezer',0,'class="freezer-summary"');
  assert.equal(element('viewer-image').src, 'iceman-freezer.webp');
  element('viewer').close();
  match.click('iceFreezerConvert',undefined);
  assert.match(freezerMarkup(), /aria-label="The Freezer · 0 of 5 Ice Shards · Glide stored"/);

  for (const [id, base, property, active, reset, label, artwork] of [
    [35, 'jean-grey', 'darkPhoenix', true, false, 'Dark Phoenix', 'dark-phoenix'],
    [18, 'pale-lady', 'werewolf', true, false, 'Werewolf', 'werewolf'],
    [8, 'cursed-pirate', 'cursed', true, false, 'Cursed form', 'cursed-pirate'],
    [20, 'druid', 'druidForm', 'bear', 'druid', 'Bear Form', 'druid-bear'],
    [20, 'druid', 'druidForm', 'cat', 'druid', 'Cat Form', 'druid-cat']
  ]) {
    const formMatch = start(engine, [id, id]);
    formMatch.players[1][property] = active;
    context.testMatch = plain(formMatch);
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    const portraits = () => [...match.innerHTML.matchAll(/class="hero-identity">\s*(?:<span[^>]*>)?<img[^>]*src="([^"]*)" alt="([^"]*)"/g)]
      .map(([, src, alt]) => [src, alt]);
    assert.deepEqual(portraits(), [[`./portraits/${base}.webp`, ''], [`${artwork}-scan.webp`, label]]);
    const forms=element('board-forms'), image=element('viewer-image'), title=element('viewer-title');
    const before=savedMatch();
    const alternateIndex=active==='cat'?2:1;
    const count=id===20?3:2;
    match.click('inspect-board',0);
    assert.equal(forms.hidden,false);
    assert.equal(image.src,`hero-${id}-board.webp`);
    assert.equal((forms.innerHTML.match(/data-action="preview-board-form"/g)??[]).length,count);
    assert.match(forms.innerHTML,/data-index="0" aria-pressed="true"[^>]*>[^<]+ · In play/);
    forms.click('preview-board-form',alternateIndex);
    assert.equal(image.src,`${artwork}-board.webp`);
    assert.match(title.textContent,/ · Preview$/);
    assert.match(forms.innerHTML,new RegExp(`data-index="${alternateIndex}" aria-pressed="true"[^>]*>${label}<`));
    assert.deepEqual(savedMatch(),before);
    element('board-upgrades-tab').activate();
    assert.equal(forms.hidden,true);
    element('board-scan').activate();
    assert.equal(image.src,`${artwork}-board.webp`);
    element('viewer').close();
    match.click('inspect-board',0);
    assert.equal(image.src,`hero-${id}-board.webp`);
    element('viewer').close();
    match.click('inspect-board',1);
    assert.equal(image.src,`${artwork}-board.webp`);
    assert.match(forms.innerHTML,new RegExp(`data-index="${alternateIndex}" aria-pressed="true"[^>]*>${label} · In play<`));
    forms.click('preview-board-form',0);
    assert.equal(image.src,`hero-${id}-board.webp`);
    assert.match(title.textContent,/ · Preview$/);
    assert.deepEqual(savedMatch(),before);
    assert.deepEqual(portraits(), [[`./portraits/${base}.webp`, ''], [`${artwork}-scan.webp`, label]]);
    element('viewer').close();
    match.click('inspect-board',1);
    assert.equal(image.src,`${artwork}-board.webp`);
    element('viewer').close();
    vm.runInContext(`state.players[1][${JSON.stringify(property)}] = ${JSON.stringify(reset)}; render();`, context);
    assert.deepEqual(portraits(), Array(2).fill([`./portraits/${base}.webp`, '']));
  }

  // The viewer fits the visible board rather than the transparent canvas, for
  // both forms and both players. Zoom and resizing must retain that same crop.
  {
    const cropFrame=element('viewer-image-frame'), image=element('viewer-image');
    const viewport=element('viewer-scroll'), originalWidth=viewport.clientWidth;
    const originalHeight=viewport.clientHeight;
    const near=(actual,expected)=>assert.ok(Math.abs(parseFloat(actual)-expected)<0.001,
      `Expected ${expected}px, got ${actual}`);
    const expectCrop=(bounds,width)=>{
      const [left,top,right,bottom]=bounds, scale=width/(right-left);
      near(cropFrame.style.width,width);
      near(cropFrame.style.height,(bottom-top)*scale);
      near(image.style.width,2936*scale);
      near(image.style.left,-left*scale);
      near(image.style.top,-top*scale);
      assert.equal(image.style.position,'absolute');
      assert.equal(cropFrame.style.overflow,'hidden');
    };
    const crops=[
      [37,'./art/hero-38/002.webp',[144,94,2792,1700]],
      [12,'./art/hero-13/002.webp',[129,108,2807,1713]],
      [8,'./art/hero-9/002.webp',[138,86,2798,1703]],
      [40,'./art/hero-41/002.webp',[0,109,2936,1789]]
    ];
    vm.runInContext('var originalBoardArt=art.fullBoards.slice(), originalCursedArt=art.cursedPirateFullBoard;',context);
    for(const [id,path,bounds] of crops){
      vm.runInContext(`art.fullBoards[${id}]=${JSON.stringify(path)}`,context);
      context.testMatch=plain(start(engine,[35,id]));
      vm.runInContext('state=testMatch; names=heroNames(state); render();',context);
      const before=savedMatch();
      Object.assign(viewport,{clientWidth:350,clientHeight:440});
      match.click('inspect-board',1);
      assert.equal(image.src,path);
      expectCrop(bounds,350);
      assert.equal(viewport.style.scrollbarGutter,'stable');
      image.activate('load');
      expectCrop(bounds,350);
      element('zoom-in').activate();
      expectCrop(bounds,525);
      viewport.clientWidth=1000;
      observerFor(viewport).notify();
      expectCrop(bounds,1500);
      element('zoom-fit').activate();
      expectCrop(bounds,1000);
      assert.equal(viewport.scrollLeft,0);
      assert.equal(viewport.scrollTop,0);
      if(id===8){
        vm.runInContext("art.cursedPirateFullBoard='./art/hero-9/028.webp';",context);
        element('board-forms').click('preview-board-form',1);
        assert.equal(image.src,'./art/hero-9/028.webp');
        expectCrop([143,88,2793,1701],1000);
        element('board-forms').click('preview-board-form',0);
        expectCrop(bounds,1000);
      }
      element('viewer').close();
      match.click('inspect-board',0); // Jean Grey already fills the canvas.
      assert.equal(image.src,'hero-35-board.webp');
      assert.equal(image.style.width,'1000px');
      assert.equal(image.style.position,'');
      assert.equal(cropFrame.style.width,'');
      assert.equal(cropFrame.style.height,'');
      assert.equal(cropFrame.style.overflow,'');
      element('viewer').close();
      assert.deepEqual(savedMatch(),before);
    }
    // Leaving a cropped board for a normal reference must remove every offset.
    match.click('inspect-board',1);
    element('viewer').close();
    element('open-player-aid').activate();
    assert.equal(image.style.left,'');
    assert.equal(image.style.top,'');
    assert.equal(image.style.margin,'');
    assert.equal(viewport.style.scrollbarGutter,'');
    assert.equal(cropFrame.style.overflow,'');
    element('viewer').close();
    vm.runInContext('art.fullBoards=originalBoardArt; art.cursedPirateFullBoard=originalCursedArt;',context);
    Object.assign(viewport,{clientWidth:originalWidth,clientHeight:originalHeight});
  }

  for (const [id,label,face] of [[27,'Recovery',6],[28,'Recovery',6],[29,'Astonishing Recovery',1]]) {
    const recovery = start(engine,[39,0]);
    recovery.stage = 'wolverineResolved';
    recovery.pending = {name:'Hunter',attack:true,damage:6,returnDamage:0,wolverine:{ready:true}};
    Object.assign(recovery.players[0],{rage:1,hand:[id],hp:40});
    recovery.players[1].hand = [];
    context.testMatch = plain(recovery);
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    match.click('spendRage',undefined);
    assert.match(arenaMarkup(),new RegExp(`id="action-title">${label}<`));
    assert.match(arenaMarkup(),/aria-label="Card roll effects"/);
    assert.ok(match.abilityScans.some(image=>image.src===`hero-39-card-${id}.webp`));
    match.click('inspect-card',id);
    assert.equal(element('viewer-image').src,`hero-39-card-${id}.webp`);
    assert.equal(element('board-forms').hidden,true);
    element('viewer').close();
    vm.runInContext(`Math.random = () => ${(face-.5)/6}`,context);
    match.click('roll-request');
    assert.match(arenaMarkup(),/aria-label="Card roll effects"/);
    assert.match(arenaMarkup(),/data-action="resolveRageRecovery"/);
    assert.ok(match.abilityScans.some(image=>image.src===`hero-39-card-${id}.webp`));
    assert.deepEqual(savedMatch().wolverineRageRoll.dice,[face,face]);
    match.click('resolveRageRecovery');
    assert.equal(savedMatch().players[0].hp,id===29?42:40);
    assert.equal(savedMatch().players[0].hand.includes(id),face===6);
  }
  vm.runInContext('Math.random = () => 0.37',context);

  for (const [holder, testMode] of [[1,false],[0,true]]) {
    const active = 1-holder;
    const skyward = start(engine, holder===1?[0,37]:[37,0], active);
    skyward.rules = 'jan2027';
    skyward.stage = 'damage';
    skyward.pending = {name:'Smack',attack:true,damage:6,grossDamage:6,returnDamage:0};
    skyward.players.forEach(player=>{player.hand=[];});
    skyward.players[holder].skyward=1;
    skyward.players[holder].cp=2;
    context.testMatch = plain(skyward);
    vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .37; render();',context);
    match.click('settle');
    match.click('spendSkyward');
    match.click('roll-request');
    assert.deepEqual(savedMatch().rogueRoll.dice,[3,3]);
    assert.match(arenaMarkup(),new RegExp(`class="decision-owner" data-player="${active}"`));
    assert.doesNotMatch(arenaMarkup(), /data-action="rerollSkyward"/);
    match.click('resolveRogueRoll');
    assert.match(arenaMarkup(),new RegExp(`class="decision-owner" data-player="${holder}"`));
    assert.match(arenaMarkup(), /data-action="passResponse"[^>]*>Pass and resolve/);

    const mode=element('test-mode');
    mode.checked=testMode;
    mode.activate('change');
    vm.runInContext('Math.random = () => .99;',context);
    match.click('rerollSkyward');
    if(testMode) {
      assert.equal(savedMatch().players[holder].cp,2);
      match.click('test-die-slot',0);
      match.click('test-die-face',6);
      match.click('test-dice-confirm');
      mode.checked=false;
      mode.activate('change');
    }
    assert.equal(savedMatch().players[holder].cp,1);
    assert.equal(savedMatch().players[active].cp,2);
    assert.deepEqual(savedMatch().rogueRoll.dice,[6,3]);
    assert.equal((arenaMarkup().match(/class="reroll-badge"/g)??[]).length,1);
    assert.match(arenaMarkup(),new RegExp(`class="decision-owner" data-player="${active}"`));
    assert.doesNotMatch(arenaMarkup(), /data-action="rerollSkyward"|data-action="advance-roll"/);
    match.click('resolveRogueRoll');
    match.click('passResponse');
    assert.equal(savedMatch().pending.returnDamage,3);
    assert.equal(savedMatch().rogueRoll,undefined);
  }
  vm.runInContext('Math.random = () => .37;',context);

  const tactics = start(engine, [0, 14]);
  tactics.stage = 'main1';
  tactics.players.forEach(player => { player.hand = []; });
  Object.assign(tactics.players[1], {tactical:2, poison:2, evasive:1, knockdown:true});
  context.testMatch = plain(tactics);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const strip = match.innerHTML.match(/aria-label="Tactician’s attached tokens">([\s\S]*?)<\/div>/)[1];
  assert.equal((strip.match(/data-action="inspect-token"/g) ?? []).length, 4);
  assert.match(strip, /aria-label="Tactical Advantage 2\/5"[^>]*>[\s\S]*?<small class="token-count"[^>]*>2<\/small>/);
  match.click('inspect-token', 1, 'aria-label="Tactical Advantage 2/5"');
  assert.equal(element('token-info-title').textContent, 'Tactical Advantage 2/5');
  assert.equal(element('token-info-stack').textContent, '2/5');
  assert.equal(element('token-info-stack').hidden, false);
  assert.match(element('token-info-note').textContent, /reroll of one of your dice/);
  assert.ok(element('token-info').open);
  element('token-info').close();
  assert.match(match.innerHTML, /id="status-hero-1-evasive" hidden>1\/3 ·/);
  assert.match(match.innerHTML, /id="status-hero-1-knockdown" hidden>1\/1 ·/);
  desktop.matches = true;
  match.click('inspect-token', undefined, 'aria-describedby="status-hero-1-evasive"');
  assert.ok(element('token-info').open);
  assert.equal(element('token-info-stack').textContent, '1/3');
  element('token-info').close();
  desktop.matches = false;
  vm.runInContext('state.players[1].tacticalCap = 6; render();',context);
  assert.match(match.innerHTML, /id="status-hero-1-tactical" hidden>2\/6 ·/);
  match.click('inspect-token', undefined, 'aria-describedby="status-hero-1-tactical"');
  assert.equal(element('token-info-stack').textContent, '2/6');
  element('token-info').close();
  assert.match(match.innerHTML, /Available effects · Tactician[\s\S]*data-action="spendTactical"[^>]*data-effect-seat="1"[\s\S]*data-action="begin"/);
  const cpBeforeTactics = savedMatch().players[1].cp;
  match.click('spendTactical', undefined, 'data-effect-seat="1"');
  assert.equal(savedMatch().players[1].cp, cpBeforeTactics+1);
  assert.equal(savedMatch().stage, 'main1');
  assert.equal(savedMatch().response, null);
  match.click('begin');
  assert.equal(savedMatch().stage, 'offence');
  assert.doesNotMatch(match.innerHTML, /data-action="passResponse"/);
  assert.match(match.innerHTML, /Available effects · Tactician/);

  const transferWindow = start(engine, [14, 0]);
  transferWindow.stage = 'main1';
  transferWindow.players.forEach(player => { player.hand = []; });
  Object.assign(transferWindow.players[0], {tactical:4, poison:1});
  transferWindow.players[1].burn = 1;
  context.testMatch = plain(transferWindow);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.equal((match.innerHTML.match(/data-effect-row="tactical"/g) ?? []).length,1);
  assert.match(match.innerHTML, /<summary>Spend 4 · transfer a status<\/summary>/);
  assert.match(match.innerHTML, /<legend>Tactician<\/legend>[^]*Transfer Poison from Tactician to Barbarian/);
  assert.match(match.innerHTML, /<legend>Barbarian<\/legend>[^]*Transfer Burn from Barbarian to Tactician/);
  const transferPoison = engine.tacticalChoices(transferWindow,0).findIndex(choice=>choice.kind==='transfer' && choice.status==='poison');
  assert.ok(transferPoison>=0);
  match.click('spendTactical',undefined,`data-choice="${transferPoison}"`);
  assert.equal(savedMatch().players[0].tactical,0);
  assert.equal(savedMatch().players[0].poison,0);
  assert.equal(savedMatch().players[1].poison,1);
  assert.doesNotMatch(match.innerHTML, /data-effect-row="tactical"/);

  function assertPhoenixBurnButton(action, attribute = '') {
    const control = [...arenaMarkup().matchAll(/(<button[^>]*>)([\s\S]*?)<\/button>/g)]
      .find(([,tag])=>tag.includes(`data-action="${action}"`) && tag.includes(attribute));
    assert.ok(control, action);
    assert.match(control[2], /src="phoenix-burn.webp"/);
    assert.doesNotMatch(control[2], /src="burn.webp"/);
  }

  const darkPhoenix = start(engine,[35,0]);
  darkPhoenix.stage='jeanChoices';
  darkPhoenix.rules='jan2027';
  darkPhoenix.pending={name:'Mind Attack',attack:true,damage:5,returnDamage:0};
  darkPhoenix.jeanTask={seat:0,queue:[{kind:'passive'}],resume:'jeanAbility'};
  Object.assign(darkPhoenix.players[0],{darkPhoenix:true,acuity:4,hand:[]});
  darkPhoenix.players[1].hand=[];
  context.testMatch=plain(darkPhoenix);
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assertPhoenixBurnButton('jeanPassive','data-status="burn"');
  assertPhoenixBurnButton('spendAcuity','data-choice="1"');

  const phoenixBurn = start(engine, [0, 35]);
  phoenixBurn.stage = 'upkeep';
  phoenixBurn.players.forEach(player => { player.hand = []; });
  Object.assign(phoenixBurn.players[0], {phoenixBurn: true, phoenixBurnEpoch: 1});
  Object.assign(phoenixBurn.players[1], {forceField: 1, flameBlast: 1});
  context.testMatch = plain(phoenixBurn);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertPhoenixBurnButton('checkPhoenixBurn');
  match.click('inspect-token',0,'aria-label="Phoenix Burn"');
  assert.match(element('token-info-icon').innerHTML,/src="phoenix-burn.webp"/);
  assert.doesNotMatch(element('token-info-icon').innerHTML,/src="burn.webp"/);
  element('token-info').close();
  match.click('checkPhoenixBurn');
  assert.equal(savedMatch().stage, 'upkeep');
  assert.match(match.innerHTML, /data-action="spendForceField"[^>]+data-effect-seat="1"/);
  match.click('spendForceField');
  assert.equal(savedMatch().upkeepMitigation[0].halves, 1);
  assert.ok(!savedMatch().players[1].forceField);
  assert.equal(savedMatch().players[0].hp, 50);
  assert.doesNotMatch(match.innerHTML, /data-action="passResponse"/);
  vm.runInContext('let phoenixRollCalls = 0; Math.random = () => { phoenixRollCalls++; return .99; };', context);
  match.click('resolveUpkeep');
  assert.equal(savedMatch().stage, 'jeanBurnRoll');
  assert.equal(savedMatch().players[0].hp, 49);
  assert.ok(!savedMatch().sideDamage);
  assert.equal(vm.runInContext('phoenixRollCalls', context), 0);
  assert.match(match.innerHTML, /aria-label="Unrolled dice"/);
  assert.match(arenaMarkup(), /aria-label="Phoenix Burn token effect"[\s\S]*?src="phoenix-burn.webp"/);
  assert.doesNotMatch(arenaMarkup(), /src="burn.webp"/);
  assertPhoenixBurnButton('rollPhoenixBurn');
  assert.equal(savedMatch().uiRollRequest, undefined);
  context = mount();
  vm.runInContext('Math.random = () => .99;', context);
  match.click('rollPhoenixBurn');
  assert.deepEqual(savedMatch().jeanBurnRoll.dice, [6]);
  assertPhoenixBurnButton('resolvePhoenixBurn');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"|data-action="passResponse"/);
  match.click('resolvePhoenixBurn');
  assert.equal(savedMatch().stage, 'main1');
  assert.ok(!savedMatch().players[0].phoenixBurn);
  assert.equal(savedMatch().players[0].hp, 49);

  const bothBurns = {...plain(phoenixBurn),rules:'jan2027'};
  bothBurns.players[0].burn=true;
  context.testMatch=bothBurns;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assertPhoenixBurnButton('chooseUpkeepEffect','data-status="checkPhoenixBurn"');
  assert.match(arenaMarkup(), /data-action="chooseUpkeepEffect"[^>]+data-status="Burn"[^>]*>[^]*?src="burn.webp"[^>]*><span>Burn · 2 damage/);
  vm.runInContext(`Object.assign(state, {stage:'upkeepAfterDamage', upkeepPhoenixCheck:1, upkeepWoundChecks:1}); render();`,context);
  assertPhoenixBurnButton('chooseUpkeepRemoval','data-status="Phoenix Burn"');

  const oldBurnPrompt = plain(phoenixBurn);
  oldBurnPrompt.jeanBurnChecked = 1;
  engine.startSideDamage(oldBurnPrompt,0,2,'Phoenix Burn',false,{keepPending:true,jeanBurnCheck:1});
  oldBurnPrompt.uiRollRequest = {
    action: {type: 'resolveSideDamage'}, count: 1, description: 'Resolve damage', randomPrefix: []
  };
  storage.set('dice-throne-card-pilot-v2', JSON.stringify(oldBurnPrompt));
  context = mount();
  assert.equal(savedMatch().players[0].hp, 50);
  assert.equal(savedMatch().stage, 'upkeep');
  assert.equal(savedMatch().uiRollRequest, undefined);
  match.click('resolveUpkeep');
  assert.equal(savedMatch().players[0].hp, 48);
  assert.equal(savedMatch().stage, 'jeanBurnRoll');
  assert.match(match.innerHTML, /data-action="rollPhoenixBurn"/);

  const lethalBurn = plain(phoenixBurn);
  lethalBurn.players[0].hp = 2;
  context.testMatch = lethalBurn;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('checkPhoenixBurn');
  match.click('resolveUpkeep');
  assert.equal(savedMatch().stage, 'finished');
  assert.equal(savedMatch().jeanBurnRoll, undefined);

  const inlineDamage = start(engine, [13, 5]);
  inlineDamage.players.forEach(player => { player.hand = []; });
  inlineDamage.players[0].honor = 1;
  inlineDamage.players[1].protect = 1;
  inlineDamage.stage = 'damage';
  inlineDamage.pending = {name: 'Katana Slice', attack: true, grossDamage: 7, damage: 7, returnDamage: 0};
  context.testMatch = plain(inlineDamage);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /Available effects · Paladin/);
  match.click('protect');
  assert.ok(!savedMatch().players[1].protect);
  match.click('settle');
  assert.equal(savedMatch().players[1].hp, 47);
  assert.ok(!savedMatch().response);

  const damage = start(engine, [0, 5]);
  damage.players[1].protect = 1;
  damage.stage = 'damage';
  damage.pending = {name: 'Smack', attack: true, grossDamage: 7, damage: 7, returnDamage: 0};
  damage.response = {seat: 1, action: {type: 'settle'}};
  context.testMatch = plain(damage);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /Paladin to act/);
  assert.match(match.innerHTML, /Barbarian’s turn/);
  assert.match(match.innerHTML, /data-action="passResponse"/);
  assert.match(match.innerHTML, /Available effects · Paladin/);
  assert.match(match.innerHTML, /data-action="protect"/);
  assert.match(match.innerHTML, /Open Paladin’s hand/);

  const damageStripMarkup = () => arenaMarkup().match(/<aside class="damage-strip"[^]*?<\/aside>/)?.[0] ?? '';
  const liveHit = start(engine, [1, 0], 1);
  liveHit.stage = 'announce';
  liveHit.pending = {name:'Smack',damage:7,damageOpen:true,returnDamage:0};
  liveHit.dice = [1,1,1,1,1];
  liveHit.players.forEach(player => { player.hand = []; });
  context.testMatch = liveHit;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(damageStripMarkup(), /data-player="0"[^]*<b>7<\/b> incoming damage[^]*Pending attack/);
  match.click('accept');
  assert.match(damageStripMarkup(), /<b>7<\/b> incoming damage[^]*Pending attack/);
  match.click('resolveTarget');
  assert.equal(savedMatch().stage, 'defence');
  match.click('open-hand', 0);
  assert.doesNotMatch(hand.innerHTML, /class="damage-strip"/);
  assert.match(damageStripMarkup(), /<b>7<\/b> incoming damage/);
  element('hand-dialog').close();
  // Two Feet prevent half and two Arrows deal one return damage.
  vm.runInContext('let defenceFacesForDamageTest = [4,4,1,1,6]; Math.random = () => (defenceFacesForDamageTest.shift() - .5) / 6;', context);
  match.click('defend');
  if (savedMatch().uiRollRequest) {
    assert.match(damageStripMarkup(), /<b>7<\/b> incoming damage/);
    match.click('roll-request');
    assert.match(damageStripMarkup(), /<b>7<\/b> incoming damage/);
    match.click('advance-roll');
  }
  match.click('resolveDefence');
  assert.match(damageStripMarkup(), /data-player="0"[^]*<b>3<\/b> incoming damage[^]*7 − 4 reduced[^]*data-player="1"[^]*<b>1<\/b> incoming damage[^]*Return damage/);
  const reducedHit = savedMatch();
  match.click('settle');
  assert.deepEqual(savedMatch().players.map(player=>player.hp), [47,49]);
  assert.equal(savedMatch().pending.damageOpen, false);
  assert.equal(damageStripMarkup(), '');
  reducedHit.players[0].hand = [10];
  context.testMatch = reducedHit;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 10);
  assert.doesNotMatch(hand.innerHTML, /class="damage-strip"/);
  hand.click('playCard', 10);
  assert.match(damageStripMarkup(), /<b>3<\/b> incoming damage/);
  match.click('confirm-card-choice',undefined,'data-choice="0"');
  assert.equal(savedMatch().pending.damage, 0);
  assert.doesNotMatch(damageStripMarkup(), /data-player="0"/);
  assert.match(damageStripMarkup(), /data-player="1"[^]*<b>1<\/b> incoming damage/);
  reducedHit.pending = {...savedMatch().pending, returnDamage:0};
  context.testMatch = reducedHit;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.equal(damageStripMarkup(), '');

  const thorDamage = start(engine, [0, 31]);
  thorDamage.stage = 'damage';
  thorDamage.pending = {name: 'Smack', attack: true, grossDamage: 7, damage: 7, returnDamage: 0};
  thorDamage.players[0].hand = [];
  Object.assign(thorDamage.players[1], {hand: [32], hp: 5, cp: 2});
  context.testMatch = thorDamage;
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .6; render();', context);
  match.click('open-hand', 1);
  hand.click('select-card', 32);
  hand.click('playCard', 32);
  match.click('roll-request');
  if (savedMatch().uiRollRequest) match.click('advance-roll');
  match.click('finishCardRoll');
  assert.equal(savedMatch().players[1].hp, 5);
  assert.equal(savedMatch().pending.thorWill, true);
  assert.match(damageStripMarkup(), /<b>7<\/b> incoming damage/);
  assert.match(match.innerHTML, /Indomitable Will! will leave Thor at 1 Health if the final damage is lethal\./);
  assert.doesNotMatch(match.innerHTML, /Indomitable Will! activates/);
  const armedWill = savedMatch();
  match.click('settle');
  const willConfirmation = 'Indomitable Will! activates. Thor survives at 1 Health.';
  assert.equal(savedMatch().players[1].hp, 1);
  assert.ok(savedMatch().log.includes(willConfirmation));
  assert.ok(match.innerHTML.includes(`<p role="status">${willConfirmation}</p>`));
  context = mount();
  assert.ok(match.innerHTML.includes(`<p role="status">${willConfirmation}</p>`));
  match.click('endMain');
  assert.ok(!match.innerHTML.includes(`<p role="status">${willConfirmation}</p>`));

  armedWill.pending = {...armedWill.pending, prevention: 5, damage: 2};
  context.testMatch = armedWill;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('settle');
  assert.equal(savedMatch().players[1].hp, 3);
  assert.doesNotMatch(match.innerHTML, /Indomitable Will! activates/);

  const resurrectWarning = 'Necromancer will return with 5 Health through Resurrect';
  const resurrectMessage = 'Necromancer returns with 5 Health through Resurrect.';
  const resurrectCases = [
    {heroes:[0,17],seat:1,resolve:'settle',prepare(view) {
      view.stage = 'damage';
      view.pending = {name:'Smack',attack:true,grossDamage:7,damage:7,returnDamage:0};
    }},
    {heroes:[0,17],seat:1,resolve:'settle',prepare(view) {
      view.stage = 'locked';
      view.pending = {name:'Rage!',attack:true,ultimate:true,grossDamage:7,damage:7,returnDamage:0};
    }},
    {heroes:[17,0],seat:0,resolve:'settle',prepare(view) {
      view.stage = 'damage';
      view.pending = {name:'Shear',attack:true,grossDamage:3,damage:3,returnDamage:3};
    }},
    {heroes:[0,17],seat:1,resolve:'resolveSideDamage',prepare(view) {
      view.stage = 'main1';
      engine.startSideDamage(view,1,3,'Time Bomb');
    }},
    {heroes:[17,0],seat:0,resolve:'resolveUpkeep',prepare(view) {
      view.stage = 'upkeep';
      view.necroUpkeep = true;
      Object.assign(view.players[0],{burn:true,poison:1});
    }}
  ];
  for (const {heroes,seat,resolve,prepare} of resurrectCases) {
    const view = start(engine,heroes);
    view.players.forEach(player=>{player.hand=[];});
    Object.assign(view.players[seat],{resurrect:true,hp:3,cp:2,hand:[9]});
    prepare(view);
    context.testMatch=view;
    vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
    assert.ok(match.innerHTML.includes(resurrectWarning));
    assert.ok(!match.innerHTML.includes(resurrectMessage));
    if (resolve === 'resolveSideDamage') assert.match(damageStripMarkup(), /<b>3<\/b> incoming damage[^]*Time Bomb/);
    match.click(resolve);
    assert.equal(savedMatch().players[seat].hp,5);
    assert.equal(savedMatch().players[seat].resurrect,false);
    assert.equal(savedMatch().players[seat].cp,0);
    assert.deepEqual(savedMatch().players[seat].discard,[9]);
    assert.ok(savedMatch().log.includes(resurrectMessage));
    assert.ok(match.innerHTML.includes(`<p role="status">${resurrectMessage}</p>`));
    assert.equal(damageStripMarkup(), '');
  }
  context = mount();
  assert.ok(match.innerHTML.includes(`<p role="status">${resurrectMessage}</p>`));
  match.click('begin');
  assert.ok(!match.innerHTML.includes(`<p role="status">${resurrectMessage}</p>`));

  const preventedResurrect = start(engine,[0,17]);
  preventedResurrect.stage = 'damage';
  preventedResurrect.pending = {name:'Smack',attack:true,grossDamage:7,prevention:5,damage:2,returnDamage:0};
  preventedResurrect.players.forEach(player=>{player.hand=[];});
  Object.assign(preventedResurrect.players[1],{resurrect:true,hp:3});
  context.testMatch = preventedResurrect;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.ok(!match.innerHTML.includes(resurrectWarning));
  match.click('settle');
  assert.equal(savedMatch().players[1].hp,1);
  assert.equal(savedMatch().players[1].resurrect,true);
  assert.ok(!match.innerHTML.includes(resurrectMessage));

  const abilityCoverage = vm.runInContext(`(() => {
    const previous = state;
    const panelOrder=['top-left','bottom-left','top-right','bottom-right'];
    let total = 0;
    let displayed = 0;
    const unmapped=[], indexMismatches=[], omissions=[], missingReferenceEffects=[];
    try {
      for (const [hero, roster] of heroRoster.entries()) {
        const upgrades = roster.upgrades.map((entry, index) => [entry, index + 19]);
        upgrades.push(...Object.entries(roster.extraUpgrades ?? {}).map(([id, entry]) => [entry, Number(id)]));
        const forms=[{}, ...(roster.cursedBoard ? [{cursed: true}] : []), ...(roster.werewolfBoard ? [{werewolf: true}] : []),
          ...(hero===jeanGrey.id?[{darkPhoenix:true}]:[]),...(hero===druid.id?[{druidForm:'bear'},{druidForm:'cat'}]:[])];
        const equippedSets=[{},...upgrades.map(([entry,id])=>({[entry[2]]:id})),
          Object.fromEntries(upgrades.map(([entry,id])=>[entry[2],id]))];
        for (const form of forms)for(const rules of [undefined,'jan2027']) {
          for (const equipped of equippedSets) {
            state = {rules,players: [{hero, ...form, upgrades: equipped}]};
            const abilities=abilitiesFor(state,0);
            const groups=offenceBoardGroups(state,0,abilities);
            const ordered=[...groups.sides.flatMap(side=>panelOrder.flatMap(position=>
              side.find(panel=>panel.position===position)?.abilities??[])),
              ...groups.other,...groups.ultimate];
            total += abilities.length;
            if(groups.other.length)unmapped.push([hero,form,equipped,groups.other.map(a=>a.name)]);
            if(ordered.length!==abilities.length||new Set(ordered).size!==abilities.length)
              omissions.push([hero,form,equipped]);
            const markup=offenceAbilities(0,abilities.map(a=>a.name));
            displayed += [...markup.matchAll(/<button[^>]*data-ability="\\d+"[^]*?<\\/button>/g)]
              .filter(([control])=>control.includes('class="ability-requirement">')).length;
            for(const reference of abilityReferencePanels(state,0)){
              if (!reference.effect || !markup.includes('<small class="ability-effect">'+reference.effect+'</small>'))
                missingReferenceEffects.push([hero,form,equipped,reference.label]);
            }
            const indices=[...markup.matchAll(/data-ability="(\\d+)"/g)].map(m=>Number(m[1]));
            if(indices.length!==ordered.length||indices.some((index,i)=>abilities[index]!==ordered[i]))
              indexMismatches.push([hero,form,equipped,indices,ordered.map(a=>a.name)]);

          }
        }
      }
    } finally {
      state = previous;
    }
    return {total,displayed,unmapped,indexMismatches,omissions,missingReferenceEffects};
  })()`, context);
  assert.ok(abilityCoverage.total > 45);
  assert.equal(abilityCoverage.displayed, abilityCoverage.total);
  assert.deepEqual(plain(abilityCoverage.unmapped),[]);
  assert.deepEqual(plain(abilityCoverage.indexMismatches),[]);
  assert.deepEqual(plain(abilityCoverage.omissions),[]);
  assert.deepEqual(plain(abilityCoverage.missingReferenceEffects),[]);

  // Specifically verify printed positions, reading order, shared straights,
  // alternate forms and upgrade extras. The engine indices must not change.
  const boardLayout=(hero,player={})=>{
    context.layoutPlayer={hero,upgrades:{},...player};
    return plain(vm.runInContext(`(()=>{
      const view={players:[layoutPlayer]};
      const groups=offenceBoardGroups(view,0,abilitiesFor(view,0,{includeCovered:true}));
      return {sides:groups.sides.map(side=>side.map(panel=>[panel.position,panel.abilities.map(a=>a.label??a.name)])),
        ultimate:groups.ultimate.map(a=>a.name)};
    })()`,context));
  };
  assert.deepEqual(boardLayout(37),{
    sides:[
      [['top-left',['Brawl']],['top-right',['Sass']],['bottom-right',['Leach']]],
      [['top-left',['Absorption','Absorption (large straight)']],['bottom-left',['Skybound']],['top-right',['Influential']]]
    ],ultimate:['High Altitude!']
  });
  assert.deepEqual(boardLayout(37,{upgrades:{Brawl:19,Sass:20,Absorption:21}}).sides,[
    [['top-left',['Brawl II','Mind over Matter']],['top-right',['Sass II','Underdog']],['bottom-right',['Leach']]],
    [['top-left',['Absorption II','Absorption II (large straight)']],['bottom-left',['Skybound']],['top-right',['Influential']]]
  ]);
  assert.deepEqual(boardLayout(1).sides,[
    [['top-left',['Longbow']],['top-right',['Demising Shot']],['bottom-left',['Covered Shot']],['bottom-right',['Exploding Arrow']]],
    [['top-left',['Entangling Shot']],['bottom-left',['Blinding Shot']],['top-right',['Eclipse']]]
  ]);
  assert.deepEqual(boardLayout(8,{cursed:true}),{
    sides:[
      [['top-left',['Soul Cutlass']],['top-right',['Dread Mark']],['bottom-right',['Abyssal Walk']]],
      [['top-left',['Thar She Blows','Thar She Blows (large straight)']],['bottom-left',['The Shivering']],['top-right',['Black Soul']]]
    ],ultimate:['Cursed Touch!']
  });
  assert.deepEqual(boardLayout(18,{werewolf:true}).sides,[
    [['top-left',['Shred']],['top-right',['Rip and Tear']],['bottom-right',['The Hunter']]],
    [['top-left',['Sunder','Sunder (large straight)']],['bottom-left',['Full Moon Blitz']],['top-right',['Jaws of the Wolf']]]
  ]);
  assert.deepEqual(boardLayout(3).sides[1],[['top-left',['Shadow Dance']],['bottom-left',['Carducopia']]]);
  assert.deepEqual(boardLayout(30).sides[1],[['top-left',['Ensnare','Ensnare (large straight)']],['top-right',['Venom Punch']]]);

  const boardReferences=(hero,player={})=>{
    context.layoutPlayer={hero,upgrades:{},...player};
    return plain(vm.runInContext(`(()=>{
      const view={players:[layoutPlayer]};
      const references=abilityReferencePanels(view,0);
      const {sides,other}=offenceBoardGroups(view,0,references);
      return {sides:sides.map(side=>side.map(({position,abilities:[a]})=>[position,a.kind,a.label])),unmapped:other.length};
    })()`,context));
  };
  for (let hero=0;hero<45;hero++) {
    const {sides,unmapped}=boardReferences(hero);
    assert.equal(unmapped,0);
    assert.equal(sides.flat().filter(([,kind])=>kind==='defence').length,[3,30].includes(hero)?2:1);
  }
  assert.deepEqual(boardReferences(3).sides[1],[
    ['top-right','defence','Shadow Defense'],['bottom-right','defence','Counter Strike']
  ]);
  assert.deepEqual(boardReferences(30).sides[1],[
    ['bottom-left','defence','Counterpunch'],['bottom-right','defence','Spider-Sense']
  ]);
  assert.deepEqual(boardReferences(22).sides[0],[
    ['bottom-left','passive','The Mines'],['bottom-right','passive','The Forge']
  ]);
  assert.deepEqual(boardReferences(40,{upgrades:{'The Lab':23}}).sides,[
    [['bottom-left','passive','The Lab II']],[['bottom-right','defence','Passivation']]
  ]);
  assert.deepEqual(boardReferences(18,{werewolf:true}).sides,[
    [['bottom-left','passive','Twilight']],[['bottom-right','defence','Backslash']]
  ]);

  // Both breakpoints must agree: tablet rails stack above the decision
  // panel, and only the wide layout creates physical board columns.
  const layoutCSS=fs.readFileSync(path.join(docs,'match-ui.css'),'utf8');
  assert.match(layoutCSS,/@media \(width < 1280px\) \{\s*main \{[^}]*grid-template-areas: "player-one player-two" "decision decision"/);
  assert.match(layoutCSS,/@media \(min-width: 1280px\) \{[^]*?grid-template-columns: clamp\(248px, 18vw, 305px\) minmax\(0, 1fr\) clamp\(248px, 18vw, 305px\)/);
  assert.match(layoutCSS,/\.ability-board-column \{[^}]*display: grid;[^}]*align-content: start;[^}]*gap: 6px;/);
  assert.match(layoutCSS,/@media \(min-width: 561px\) \{\s*\.hero h2 \{[^}]*overflow-wrap: normal;[^}]*word-break: normal;/);
  assert.doesNotMatch(layoutCSS,/grid-template-rows: subgrid/);

  // The two differently populated Rogue sides must have independent stacks,
  // with no placeholder panels or duplicated actions; Ultimate is separate.
  const rogueColumns=plain(vm.runInContext(`(()=>{
    const view={players:[{hero:37,upgrades:{}}]};
    const groups=offenceBoardGroups(view,0,abilitiesFor(view,0));
    return groups.sides.map(side=>offenceBoardColumns(side).map(column=>column.map(panel=>[panel.position,panel.abilities.map(a=>a.label??a.name)])));
  })()`,context));
  assert.deepEqual(rogueColumns,[
    [[['top-left',['Brawl']]],[['top-right',['Sass']],['bottom-right',['Leach']]]],
    [[['top-left',['Absorption','Absorption (large straight)']],['bottom-left',['Skybound']]],[['top-right',['Influential']]]]
  ]);
  // The same ordered controls remain in the DOM when the columns collapse.
  assert.match(layoutCSS,/\.ability-board-column \{ display: contents; \}/);
  assert.match(layoutCSS,/@media \(width < 1280px\) \{\s*\.abilities \[data-desktop-only\] \{ display: none; \}/);
  assert.match(layoutCSS,/\.abilities \[data-narrow-only\] \{ display: none; \}/);
  const oldLayoutState=vm.runInContext('state',context);
  context.rogueLayout=start(engine,[37,0]);
  const rogueMarkup=vm.runInContext('state=rogueLayout; offenceAbilities(0);',context);
  assert.equal((rogueMarkup.match(/class="ability-board-column"/g)??[]).length,4);
  context.oldLayoutState=oldLayoutState;
  vm.runInContext('state=oldLayoutState;',context);

  assert.equal(vm.runInContext("abilityRequirement({straight: 6})", context), "Six-number straight (1–6)");

  const sharedStraights = [
    {hero:5,name:'Holy Attack',damage:[6,8],effects:[{heal:1},{heal:2}]},
    {hero:5,name:'Holy Attack',label:'Holy Attack II',upgrade:21,damage:[7,9],effects:[{heal:1},{heal:2}]},
    {hero:8,name:'Light the Fuse',damage:[7,9],effects:[{powderKeg:true},{powderKeg:true}]},
    {hero:8,name:'Thar She Blows',form:{cursed:true},damage:[7,10],effects:[{powderKeg:true,wither:true},{powderKeg:true,wither:true}]},
    {hero:18,name:'Conflicted',damage:[6,8],effects:[{pale:{shards:1}},{pale:{shards:2}}]},
    {hero:18,name:'Sunder',form:{werewolf:true},damage:[8,8],effects:[{pale:{shardDamage:1},bleed:1},{pale:{shardDamage:2},bleed:2}]},
    {hero:21,name:'Strike',damage:[7,10],effects:[{duelist:{steps:0}},{duelist:{steps:1}}]},
    {hero:22,name:'Armored Up',damage:[7,10],effects:[{forgemaster:{armorBonus:true}},{forgemaster:{armorBonus:true}}]}
  ];
  for (const {hero,name,label=name,upgrade,form,damage,effects} of sharedStraights) {
    const view = start(engine,[hero,0]);
    Object.assign(view,{stage:'offence',attempts:1,dice:[1,2,3,4,4]});
    Object.assign(view.players[0],form);
    if (upgrade) view.players[0].upgrades[name] = upgrade;
    view.players.forEach(player=>{player.hand=[];});
    const largeName = `${name} (large straight)`;
    assert.ok(engine.legal(view).declare.includes(name));
    assert.ok(!engine.legal(view).declare.includes(largeName));
    const smallOnly = step(engine,view,'declare',{ability:name});
    assert.equal(smallOnly.pending.damage,damage[0]);
    view.dice = [2,3,4,5,6];
    const available = engine.legal(view).declare;
    assert.ok(available.includes(name) && available.includes(largeName));
    for (const [size,ability] of [name,largeName].entries()) {
      const pending = step(engine,view,'declare',{ability}).pending;
      assert.equal(pending.name,size?`${label} (large straight)`:label);
      assert.equal(pending.damage,damage[size]);
      assert.partialDeepStrictEqual(plain(pending),effects[size]);
    }
    context.testMatch = view;
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    const tiles = Array.from(match.innerHTML.matchAll(/<button[^>]*class="ability"[^>]*>([\s\S]*?)<\/button>/g), match=>({markup:match[0],content:match[1]}));
    const smallTile = tiles.findIndex(tile=>tile.content.includes(`>${label}</strong>`));
    assert.ok(smallTile>=0,name);
    assert.match(tiles[smallTile].content,/Small straight \(1–4, 2–5 or 3–6\)/);
    assert.ok(tiles[smallTile+1].content.includes(`>${label} (large straight)</strong>`),name);
    assert.match(tiles[smallTile+1].content,/Large straight \(1–5 or 2–6\)/);
    const largeIndex=tiles[smallTile+1].markup.match(/data-ability="(\d+)"/)[1];
    match.click('declare',undefined,`data-ability="${largeIndex}"`);
    assert.equal(savedMatch().pending.damage,damage[1]);
  }

  const testHolyAttack = start(engine,[5,28]);
  Object.assign(testHolyAttack,{stage:'offence',attempts:1,dice:[1,2,3,4,4]});
  testHolyAttack.players[0].upgrades.Tithe = 19;
  testHolyAttack.players[0].boundAbilities = [{id:1,key:'Holy Attack'}];
  assert.ok(!engine.legal(testHolyAttack).declare.some(name=>name.startsWith('Holy Attack')));
  delete testHolyAttack.players[0].boundAbilities;
  testHolyAttack.dice = [2,3,4,5,6];
  assert.equal(step(engine,testHolyAttack,'declare',{ability:'Holy Attack'}).pending.titheGain,true);
  assert.equal(step(engine,testHolyAttack,'declare',{ability:'Holy Attack (large straight)'}).pending.titheGain,true);
  testHolyAttack.dice = [1,2,3,4,4];
  context.testMatch = testHolyAttack;
  vm.runInContext('state = testMatch; names = heroNames(state); testToggle.checked = true; render();',context);
  match.click('test-ability',2);
  assert.equal(savedMatch().pending.name,'Holy Attack (large straight)');
  assert.equal(savedMatch().pending.damage,8);
  assert.equal(new Set(savedMatch().dice).size,5);
  vm.runInContext('testToggle.checked = false;',context);

  const krampusMatch = start(engine, [41, 0]);
  krampusMatch.stage = 'offence';
  krampusMatch.players[0].upgrades.Scavenge = 20;
  context.testMatch = plain(krampusMatch);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const krampusLeftNames=[...match.innerHTML.matchAll(/class="ability-name">([^<]+)<\/strong>/g)].slice(0,4).map(([,name])=>name);
  assert.deepEqual(krampusLeftNames,['Swat','Bad Tidings','Scavenge II','Rotter']);
  const rejectDrawMarkup = /<button[^>]*data-action="open-deck"[^>]*data-location="rejects"[^>]*><img src="rejects-back\.webp" alt="">Draw pile: 5<\/button>/;
  assert.doesNotMatch(match.innerHTML.match(/<div class="inventory">[\s\S]*?<\/div>/)[0],/rejects-back/);
  assert.match(match.innerHTML,/<details[^>]*data-disclosure="rejects-0"[\s\S]*?<div class="reject-piles">/);
  assert.match(match.innerHTML,rejectDrawMarkup);
  assert.match(match.innerHTML,/<span>Discard: 0<\/span>/);
  const rejectCount=()=>match.innerHTML.match(/class="hero-permanent-tokens">([^]*?)<\/div>/)?.[1]??'';
  assert.match(rejectCount(),/aria-label="Rejects · 1\/3 in play/);

  const beforeRejectView = savedMatch();
  match.click('open-deck',0,'class="hero-resource-summary" data-index="0" data-location="rejects"');
  assert.equal(element('deck-title').textContent,'Krampus’s Reject deck');
  assert.ok(element('view-all-deck').hidden);
  const rejectList = element('deck-content');
  const listedRejects = [...rejectList.innerHTML.matchAll(/aria-label="View (\w+)"/g)].map(([,name])=>name);
  const firstReject=vm.runInContext('krampus.names[state.players[0].rejects[0]]',context);
  assert.deepEqual(listedRejects,[firstReject,...['Bitey','Dotty','Sargey','Sproingy','Squishy','Wormy'].filter(name=>name!==firstReject)]);
  assert.equal((rejectList.innerHTML.match(/<small>Draw pile<\/small>/g) ?? []).length,5);
  assert.equal((rejectList.innerHTML.match(/<small>In play<\/small>/g) ?? []).length,1);
  rejectList.click('inspect-reject',0);
  assert.equal(element('viewer-title').textContent,'Dotty');
  assert.equal(element('viewer-image').src,'reject.webp');
  assert.deepEqual(savedMatch(),beforeRejectView);
  element('viewer').close();
  element('deck-dialog').close();

  match.click('open-hero-details',0);
  assert.match(heroSheetContent.innerHTML,rejectDrawMarkup);
  heroSheetContent.click('open-deck',0,'data-location="rejects"');
  assert.equal(element('deck-title').textContent,'Krampus’s Reject deck');
  element('deck-dialog').close();
  element('hero-sheet').close();

  vm.runInContext('state.players[0].rejects.push(state.players[0].rejectDeck.pop()); render();',context);
  assert.match(rejectCount(),/aria-label="Rejects · 2\/3 in play/);
  assert.match(match.innerHTML,/>Draw pile: 4<\/button>/);
  const discardedReject = vm.runInContext('const discarded = state.players[0].rejects.pop(); state.players[0].rejectDiscard.push(discarded); render(); krampus.names[discarded]',context);
  assert.ok(match.innerHTML.includes(`<span>Discard: ${discardedReject}</span>`));
  assert.match(rejectCount(),/aria-label="Rejects · 1\/3 in play/);
  match.click('open-deck',0,'data-location="rejects"');
  assert.ok(rejectList.innerHTML.includes(`${discardedReject}<small>In discard</small>`));
  assert.deepEqual([...rejectList.innerHTML.matchAll(/<small>(In play|Draw pile|In discard)<\/small>/g)].map(m=>m[1]),
    ['In play','Draw pile','Draw pile','Draw pile','Draw pile','In discard']);
  assert.deepEqual([...rejectList.innerHTML.matchAll(/aria-label="View (\w+)"/g)].map(m=>m[1]),
    [firstReject,...['Bitey','Dotty','Sargey','Sproingy','Squishy','Wormy'].filter(name=>name!==firstReject&&name!==discardedReject),discardedReject]);
  element('deck-dialog').close();
  const requirements = [
    ['Scavenge II', '2 × Present'], ['Bad Tidings', '1 × Switch + 1 × Jingle + 1 × Present + 1 × Horns'],
    ['Rotter', '2 × Switch + 2 × Jingle'], ['Rejection', 'Large straight (1–5 or 2–6)'],
    ['Spoils', '4 × Horns'], ['Discomfort and Pain!', '5 × Horns']
  ];
  for (const [name, requirement] of requirements) {
    assert.ok(match.innerHTML.includes(`<strong class="ability-name">${name}</strong><small class="ability-requirement">${requirement}</small>`), name);
  }

  // Make the Sproingy + Regift! timing visible and exercise the same click
  // handler as the app, including when the opponent's hand was last opened.
  const rejectWindow=start(engine,[41,0]);
  rejectWindow.rules='jan2027';
  rejectWindow.stage='damage';
  rejectWindow.pending={name:'Swat',attack:true,grossDamage:5,damage:5,prevention:0,returnDamage:0};
  Object.assign(rejectWindow.players[0],{cp:3,hand:[29,31],rejects:[2],rejectDeck:[0,1,3,4,5],rejectDiscard:[],rejectUsed:{}});
  rejectWindow.players[1].hand=[];
  context.testMatch=plain(rejectWindow);
  vm.runInContext('state=testMatch; names=heroNames(state); render();',context);
  match.click('open-hand',1);
  element('hand-dialog').close();
  match.click('activateReject',undefined,'data-choice="0"');
  assert.equal(savedMatch().stage,'krampusActivation');
  assert.match(match.innerHTML,/Play before resolving/);
  assert.match(match.innerHTML,/Play Sproingy’s Surprise! · 2 CP/);
  assert.match(match.innerHTML,/Play Regift! · 1 CP/);
  assert.match(match.innerHTML,/Resolve Reject effect · discard Reject/);
  match.click('play-reject-card',29);
  assert.equal(savedMatch().players[0].cp,1);
  assert.equal(savedMatch().krampusActivation.bonus,2);
  assert.match(match.innerHTML,/Play Regift! · 1 CP/);
  assert.doesNotMatch(match.innerHTML,/Play Sproingy’s Surprise! · 2 CP/);
  match.click('play-reject-card',31);
  assert.equal(savedMatch().players[0].cp,0);
  assert.equal(savedMatch().krampusActivation.free,true);
  assert.match(match.innerHTML,/Resolve Reject effect · keep Reject/);
  assert.doesNotMatch(match.innerHTML,/Play Regift! · 1 CP/);
  match.click('finishReject');
  assert.deepEqual(savedMatch().players[0].rejects,[2]);
  assert.deepEqual(savedMatch().players[0].rejectDiscard,[]);
  assert.equal(savedMatch().players[0].rejectUsed[2],savedMatch().turn);
  assert.equal(savedMatch().pending.damage,8);
  assert.equal(savedMatch().krampusActivation,undefined);

  // If Surprise consumes the remaining CP, explain why Regift is disabled.
  context.testMatch=plain(rejectWindow);
  context.testMatch.players[0].cp=2;
  vm.runInContext('state=testMatch; names=heroNames(state); render();',context);
  match.click('activateReject',undefined,'data-choice="0"');
  match.click('play-reject-card',29);
  assert.match(match.innerHTML,/Regift! is in hand, but requires 1 CP/);
  assert.doesNotMatch(match.innerHTML,/Play Regift! · 1 CP/);
  match.click('finishReject');
  assert.deepEqual(savedMatch().players[0].rejectDiscard,[2]);
  assert.deepEqual(savedMatch().players[0].hand,[31]);

  // January Squishy response: the defender's own Regift window is legal
  // even after the original response has been consumed by activation.
  const defenceReject=start(engine,[0,41]);
  defenceReject.rules='jan2027';
  defenceReject.stage='damage';
  defenceReject.pending={name:'Smack',attack:true,grossDamage:5,damage:5,prevention:0,returnDamage:0};
  defenceReject.players[0].hand=[];
  Object.assign(defenceReject.players[1],{hand:[31],cp:1,rejects:[1],rejectDeck:[0,2,3,4,5],rejectDiscard:[],rejectUsed:{}});
  context.testMatch=plain(defenceReject);
  vm.runInContext('state=testMatch; names=heroNames(state); render();',context);
  match.click('open-hand',0);
  element('hand-dialog').close();
  match.click('settle');
  assert.equal(savedMatch().response.seat,1);
  match.click('activateReject',undefined,'data-choice="0"');
  assert.equal(savedMatch().krampusActivation.seat,1);
  assert.match(match.innerHTML,/Play Regift! · 1 CP/);
  match.click('play-reject-card',31);
  match.click('finishReject');
  assert.equal(savedMatch().players[1].cp,0);
  assert.deepEqual(savedMatch().players[1].rejects,[1]);
  assert.equal(savedMatch().pending.damage,2);

  const illusion = start(engine, [0, 28]);
  illusion.stage = 'lokiIllusion';
  illusion.pending = {attack:true,damage:5,returnDamage:0};
  illusion.lokiIllusion = {seat:1,kind:'arrange',order:[],resume:'defence'};
  context.testMatch = plain(illusion);
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  match.click('shuffleIllusion');
  assert.equal((match.innerHTML.match(/src="illusion-back\.webp"/g)??[]).length,3);
  match.click('pickIllusion',1);
  assert.match(match.innerHTML,/src="illusion-[012]\.webp"/);

  const widow = start(engine, [25, 0]);
  widow.stage = 'main1';
  widow.players[0].hand = [19, 20];
  widow.widowTask = {seat: 0, kind: 'covert', cards: [], resume: 'main1'};
  context.testMatch = plain(widow);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const upgradeRows = Array.from(match.innerHTML.matchAll(/<div class="card-option">(<button[^>]+data-action="widowHandUpgrade"[^>]*>[\s\S]*?)<\/div>/g), row => row[1]);
  assert.equal(upgradeRows.length, 2);
  for (const [index, row] of upgradeRows.entries()) {
    assert.match(row, new RegExp(`data-index="${19 + index}"[^>]*>[^<]+<\\/button><button[^>]+data-action="inspect-card" class="card-preview" data-index="${19 + index}"[^>]*>View<\\/button>`));
  }
  const beforeWidowPreview = savedMatch();
  match.click('inspect-card', 19);
  assert.equal(element('viewer-image').src, 'hero-25-card-19.webp');
  assert.deepEqual(savedMatch(), beforeWidowPreview);
  element('viewer').close();
  match.click('widowHandUpgrade', 19);
  assert.ok(Object.values(savedMatch().players[0].upgrades).includes(19));

  const widowReveal = start(engine, [25, 31]);
  widowReveal.stage = 'main1';
  Object.assign(widowReveal.players[0], {hand: [19], cp: 1});
  widowReveal.players[1].hand = [19, 32];
  context.testMatch = widowReveal;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const beforeRevealActivation=savedMatch();
  match.click('open-hand', 0);
  hand.click('select-card', 19);
  hand.click('playCard', 19);
  assert.equal(element('hand-dialog').open, false);
  assert.match(match.innerHTML, /aria-label="Confirm activation"/);
  assert.doesNotMatch(match.innerHTML, /Thor reveals their hand/);
  assert.deepEqual(savedMatch(),beforeRevealActivation);
  match.click('cancel-activation');
  assert.equal(element('hand-dialog').open,true);
  assert.deepEqual(savedMatch(),beforeRevealActivation);
  hand.click('playCard',19);
  match.click('confirm-activation');
  assert.doesNotMatch(match.innerHTML, /data-action="cancel-activation"/);
  assert.match(match.innerHTML, /Thor reveals their hand/);
  const revealedRows = Array.from(match.innerHTML.matchAll(/<div class="card-option"><span>([^<]+)<\/span><button[^>]*data-action="inspect-card" class="card-preview" data-index="(\d+)" data-seat="1"[^>]*>View<\/button><\/div>/g));
  assert.deepEqual(revealedRows.map(([, name, id]) => [name, id]), [['Hammered II', '19'], ['Indomitable Will!', '32']]);
  const beforeRevealPreview = savedMatch();
  match.click('inspect-card', 19, 'data-seat="1"');
  assert.equal(element('viewer-image').src, 'hero-31-card-19.webp');
  assert.deepEqual(savedMatch(), beforeRevealPreview);
  element('viewer').close();
  match.click('widowRevealDone');
  assert.equal(savedMatch().widowReveal, null);

  const subversion = start(engine, [25,31]);
  Object.assign(subversion.players[0], {hand:[20,21,30], cp:10});
  context.testMatch = subversion;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.doesNotMatch(match.innerHTML, /Upgrades played this turn/);
  match.click('open-hand',0);
  assert.match(element('hand-subversion').innerHTML, /Upgrades played this turn: <strong>0<\/strong>/);
  for (const [index, card] of [20,21].entries()) {
    match.click('open-hand',0);
    hand.click('select-card',card);
    hand.click('playCard',card);
    const counter = new RegExp(`Upgrades played this turn: <strong>${index+1}</strong>`);
    assert.doesNotMatch(match.innerHTML,counter);
    assert.match(element('hand-subversion').innerHTML,counter);
  }
  vm.runInContext(`state.stage='defence'; state.pending={name:'Baton Strike',attack:true,damage:5,grossDamage:5,returnDamage:0}; render();`,context);
  match.click('open-hand',0);
  hand.click('select-card',30);
  hand.click('playCard',30);
  assert.ok(savedMatch().players[0].discard.includes(30));
  assert.equal(savedMatch().pending.grossDamage,9);
  assert.doesNotMatch(match.innerHTML, /Upgrades played this turn/);
  match.click('open-hand',0);
  assert.match(element('hand-subversion').innerHTML, /Upgrades played this turn: <strong>2<\/strong>/);
  element('hand-dialog').close();
  vm.runInContext('state.turn++; render();',context);
  match.click('open-hand',0);
  assert.equal(element('hand-subversion').hidden,true);
  vm.runInContext('state.players[0].hand=[30]; render();',context);
  assert.doesNotMatch(match.innerHTML, /Upgrades played this turn/);
  match.click('open-hand',0);
  assert.match(element('hand-subversion').innerHTML, /Upgrades played this turn: <strong>0<\/strong>/);

  element('hand-dialog').close();

  const hammer = start(engine,[25,31],1);
  hammer.rules = 'jan2027';
  hammer.players[1].hand = [19];
  context.testMatch = hammer;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML, /data-effect-row="mjolnir"[^>]*>\s*<summary>[^]*?Mjölnir · discard a card to throw[^]*?<\/summary>[^]*?data-action="thorPassive"[^]*?Discard Hammered II[^]*?data-action="inspect-card"/);
  const beforeHammerThrow=savedMatch();
  match.click('thorPassive',0);
  assert.match(match.innerHTML,/data-action="cancel-activation"/);
  match.click('cancel-activation');
  assert.deepEqual(savedMatch(),beforeHammerThrow);
  match.click('thorPassive',0);
  assert.ok(savedMatch().players[1].discard.includes(19));
  assert.doesNotMatch(match.innerHTML, /data-effect-row="mjolnir"/);
  vm.runInContext(`state.stage='main1'; state.sideDamage=null; state.response=null; state.players[1].hand=[32]; render();`,context);
  assert.match(match.innerHTML, /data-effect-row="mjolnir"[^>]*>\s*<summary>[^]*?Mjölnir · discard a card to retrieve/);

  const pirateInspection = start(engine,[8,31]);
  pirateInspection.stage = 'pirateChoice';
  pirateInspection.pirateChoice = {kind:'inspect',seat:0,resume:'main1'};
  pirateInspection.players[1].hand = [19,32];
  context.testMatch = pirateInspection;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML, /class="card-option"><span>Hammered II<\/span><button[^>]*data-index="19" data-seat="1"[^>]*>View<\/button>/);
  assert.match(match.innerHTML, /class="card-option"><span>Indomitable Will!<\/span><button[^>]*data-index="32" data-seat="1"[^>]*>View<\/button>/);
  match.click('resolvePirateChoice');
  assert.deepEqual(savedMatch().players[1].hand,[19,32]);

  const examineCases = [
    {hero: 36, card: 26, finish: 'psyRevealDone'},
    {hero: 32, finish: 'cyclopsHandDone'},
    {hero: 33, card: 28, finish: 'gambitHandDone'}
  ];
  for (const {hero,card,finish} of examineCases) {
    const examine = start(engine, [hero,31]);
    examine.stage = 'main1';
    examine.players[1].hand = [19,32];
    examine.players[0].hand = card ? [card] : [];
    examine.players[0].battlePlan = 1;
    context.testMatch = examine;
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    if (card) {
      match.click('open-hand',0);
      hand.click('select-card',card);
      hand.click('playCard',card);
    } else {
      assert.match(match.innerHTML, /data-effect-row="battle-plan"[^>]*>\s*<summary><span class="token-choice"><img[^>]+src="battle-plan.webp"[^>]*><span>Battle Plan<\/span><\/span><\/summary>[^]*?Spend 1 token · Examine Thor’s hand/);
      match.click('spendBattlePlan',undefined,'data-choice="0"');
      assert.equal(savedMatch().players[0].battlePlan,1);
    }
    match.click('confirm-activation');
    if(!card)assert.equal(savedMatch().players[0].battlePlan,0);
    assert.equal(element('hand-dialog').open,false);
    const decision = match.innerHTML.split('<div class="decision-actions">')[1].split('<details class="action-log"')[0];
    assert.match(decision, /class="card-option"><span>Hammered II<\/span><button[^>]*data-index="19" data-seat="1"[^>]*>View<\/button>/);
    assert.match(decision, /class="card-option"><span>Indomitable Will!<\/span><button[^>]*data-index="32" data-seat="1"[^>]*>View<\/button>/);
    assert.doesNotMatch(decision, /<img/);
    match.click('inspect-card',32,'data-seat="1"');
    assert.equal(element('viewer-image').src,'hero-31-card-32.webp');
    element('viewer').close();
    match.click(finish);
    assert.deepEqual(savedMatch().players[1].hand,[19,32]);
    assert.doesNotMatch(match.innerHTML,new RegExp(`data-action="${finish}"`));
  }

  const battlePlan = start(engine,[32,31]);
  battlePlan.rules='jan2027';
  battlePlan.stage='main1';
  battlePlan.players[0].battlePlan=3;
  context.testMatch = battlePlan;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML,/Spend 3 tokens · Look at your top 3 cards/);
  assert.match(match.innerHTML,/Spend 3 tokens · Inflict Focus Fire on Thor/);
  match.click('spendBattlePlan',undefined,'data-choice="2"');
  assert.equal(savedMatch().players[0].battlePlan,0);
  assert.equal(savedMatch().players[1].focusFire,1);

  const pendingHold = start(engine,[32,31]);
  pendingHold.rules='jan2027';
  pendingHold.stage='cyclopsSequence';
  pendingHold.cyclopsTask={seat:0,queue:[{kind:'then'},{kind:'holdBonus'}],resume:'main1',exclude:33};
  Object.assign(pendingHold.players[0],{leadershipPlayed:2,leadershipTurn:pendingHold.turn,hand:[5],deck:[1,2,3],discard:[33]});
  storage.set('dice-throne-card-pilot-v2',JSON.stringify(pendingHold));
  context = mount();
  assert.equal(savedMatch().stage,'main1');
  assert.deepEqual(savedMatch().players[0].hand,[5,3]);
  assert.doesNotMatch(match.innerHTML,/data-action="cyclopsContinue"/);

  const actionHistory = start(engine,[0,1]);
  actionHistory.log = Array.from({length:53},(_,index)=>`Test action ${53-index}`);
  context.testMatch = actionHistory;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML,/<li>Test action 53<\/li>/);
  assert.doesNotMatch(match.innerHTML,/<li>Test action 1<\/li>/);
  match.click('toggle-action-log');
  assert.match(match.innerHTML,/<li>Test action 1<\/li>/);
  match.click('toggle-action-log');
  assert.doesNotMatch(match.innerHTML,/<li>Test action 1<\/li>/);
  const beforeDownload = storage.get('dice-throne-card-pilot-v2');
  match.click('download-match-snapshot');
  const download = downloads.at(-1);
  assert.match(download.filename, /^dice-throne-match-.+\.json$/);
  assert.equal(download.type, 'application/json');
  assert.equal(download.json.format, 'dice-throne-offline-match-state');
  assert.equal(download.json.formatVersion, 1);
  assert.equal(download.json.gameVersion, '0.53.154');
  assert.ok(Number.isFinite(Date.parse(download.json.exportedAt)));
  assert.deepEqual(download.json.match, JSON.parse(beforeDownload));
  assert.equal(download.json.match.log.length, 53);
  assert.equal(download.json.match.log.at(-1), 'Test action 1');
  assert.equal(storage.get('dice-throne-card-pilot-v2'), beforeDownload);

  const highStakes = start(engine,[0,33],1);
  highStakes.players[0].hand = [];
  context.testMatch = highStakes;
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .4; render();',context);
  const assertHighStakes = dice => {
    assert.match(match.innerHTML,/aria-label="High Stakes ability effects"[\s\S]*data-seat="1" data-card="" alt="Printed High Stakes effects"/);
    assert.ok(match.innerHTML.includes(`<small>${dice} dice</small>`));
  };
  assertHighStakes('2 or 5');
  match.click('gambitHighStakes',undefined,'data-amount="5"');
  assertHighStakes(5);
  assert.ok(savedMatch().uiRollRequest);
  match.click('download-match-snapshot');
  assert.deepEqual(downloads.at(-1).json.match, savedMatch());
  match.click('roll-request');
  assertHighStakes(5);
  match.click('advance-roll');
  assertHighStakes(5);
  assert.deepEqual(savedMatch().gambitRoll.dice,[3,3,3,3,3]);
  match.click('gambitResolveRoll');
  assert.doesNotMatch(match.innerHTML,/aria-label="High Stakes ability effects"/);

  for (const [eligible, expected] of [
    [['club','spade','heart','diamond'], ['diamond','heart','spade','club']],
    [['heart','diamond'], ['diamond','heart']],
    [['club','spade'], ['spade','club']]
  ]) {
    const gambit = start(engine,[0,33],1);
    gambit.stage = 'gambitSequence';
    gambit.gambitTask = {seat:1,resume:'upkeep',queue:[
      {kind:'accelerate',left:2,allowed:eligible,allocation:{[expected[0]]:1}}
    ]};
    context.testMatch = gambit;
    vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
    assert.deepEqual([...match.innerHTML.matchAll(/data-action="gambitCharge"[^>]*data-status="([^"]+)"/g)]
      .map(([,suit])=>suit),expected);
    assert.match(match.innerHTML, /data-action="gambitCharge"[^>]*>[\s\S]*?1\/\d <img class="token-icon" src="molecular-acceleration\.webp" alt=""> allocated/);
    assert.match(match.innerHTML, /<figcaption>Diamond · <span class="token-choice">0\/3 <img class="token-icon" src="molecular-acceleration\.webp" alt=""> allocated/);
  }

  for (const [suit, label] of [['heart','Heart'],['club','Club']]) {
    const gambit = start(engine,[0,33],1);
    gambit.stage = 'targeting';
    gambit.pending = {name:'Bo Staff',damage:7,attack:true,gambit:{usesBlack:true}};
    gambit.players[1].aces[suit].charge = suit==='heart'?4:2;
    gambit.players.forEach(player => {player.hand = [];});
    context.testMatch = gambit;
    vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
    const assertAceEffect = () => {
      assert.match(match.innerHTML,new RegExp(`aria-label="${label} Ace effects"[\\s\\S]*?src="${suit}-ace\\.webp" alt="Printed ${label} Ace effects"`));
    };
    match.click('gambitExplode',undefined,`data-status="${suit}"`);
    assertAceEffect();
    match.click('roll-request');
    assertAceEffect();
    match.click('advance-roll');
    assertAceEffect();
    match.click('inspect-ace',suit==='heart'?1:3,'data-seat="1"');
    assert.equal(element('viewer-image').src,`${suit}-ace.webp`);
    element('viewer').close();
    match.click('gambitResolveRoll');
    assert.doesNotMatch(match.innerHTML,/aria-label="(?:Heart|Club) Ace effects"/);
  }

  const stormCharge = start(engine,[38,0]);
  stormCharge.stage = 'offence';
  Object.assign(stormCharge.players[0].upgrades,{Thunderstorm:20,Gust:21});
  Object.assign(stormCharge.players[0].lightningCharges,{Thunderstorm:true,Gust:true});
  context.testMatch = stormCharge;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML, /class="storm-charge-heading"><strong class="ability-name">Thunderstorm II<\/strong><img[^>]+src="storm-lightning.webp" alt="Charged"/);
  assert.match(match.innerHTML, /class="storm-charge-heading"><strong class="ability-name">Gust II \(large straight\)<\/strong><img[^>]+alt="Charged"/);
  assert.match(match.innerHTML, /class="storm-charge-heading"><strong class="ability-name">Lightning Field<\/strong><img[^>]+src="\.\/icons\/storm-uncharged.webp" alt="Uncharged"/);
  assert.match(match.innerHTML, /<strong class="ability-name">Static<\/strong><small class="ability-requirement"/);
  assert.match(match.innerHTML, /id="status-hero-0-lightning-2" hidden><strong>Charged Effect · 1\/1 Lightning<\/strong><span>Gain 3 Tornado\.<\/span>/);
  match.click('open-hero-details',0);
  const chargeSheet = element('hero-sheet-content');
  assert.match(chargeSheet.innerHTML, /id="status-sheet-0-lightning-4" hidden><strong>Charged Effect · 1\/1 Lightning<\/strong><span>Small straight · Gain Tornado\.<\/span><span>Large straight · Gain 2 Tornado\.<\/span>/);
  const mobileChargeNote = element('status-sheet-0-lightning-4');
  mobileChargeNote.hidden = true;
  const chargeButton = {dataset: {action: 'status'}, getAttribute: () => 'status-sheet-0-lightning-4', setAttribute() {}};
  const previousPointer = desktop.matches;
  desktop.matches = false;
  chargeSheet.activate('click',{target: {closest: () => chargeButton}});
  desktop.matches = previousPointer;
  assert.equal(mobileChargeNote.hidden,false);
  element('hero-sheet').close();

  for (const [name,key,charge,tornado] of [
    ['Thunderstorm II','Thunderstorm','thunderUp',3],
    ['Gust II','Gust','gust',1],
    ['Gust II (large straight)','Gust','gustLarge',2]
  ]) {
    context.testMatch = {...plain(stormCharge),stage:'stormCharge',
      pending:{name,damage:7,attack:true,storm:{key,charge,eligible:true}}};
    vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
    assert.ok(arenaMarkup().includes(`Remove Lightning to use this Charged Effect. <strong>Gain ${tornado===1?'':tornado+' '}Tornado.</strong>`));
    match.click('stormUseCharge');
    assert.equal(savedMatch().players[0].tornado,tornado);
    assert.equal(savedMatch().players[0].lightningCharges[key],false);
  }

  const undead = start(engine,[17,0]);
  undead.players.forEach(player=>{player.hand=[];});
  undead.players[0].upgrades['Black Shroud'] = 22;
  Object.assign(undead.players[0].undead,{warrior:1,mage:1,golem:1});
  context.testMatch = undead;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  for (const [kind,name,note] of [['warrior','Skeletal Warrior','Bone Spear'],['mage','Skeletal Mage','Withering'],['golem','Bone Golem','Bone Spur']]) {
    assert.match(match.innerHTML,new RegExp(`id="status-hero-0-${kind}" hidden>[^<]*${note}`));
    match.click('inspect-token',undefined,`aria-label="${name} ×1"`);
    assert.match(element('token-info-icon').innerHTML,new RegExp(`class="companion-art" src="${kind}\\.webp"`));
    assert.ok(element('token-info-note').textContent.includes(note));
    element('token-info').close();
  }
  assert.match(vm.runInContext('offenceAbilities(0)',context), /class="ability" disabled><span class="unearthed-heading"><strong class="ability-name">Black Shroud II<\/strong><small>Unearthed/);
  assert.match(vm.runInContext('offenceAbilities(0)',context), /class="ability" disabled><span class="unearthed-heading"><strong class="ability-name">Dark Hood<\/strong><small>Unearthed/);
  assert.match(arenaMarkup(), /data-status="Shear"[^>]*><strong class="ability-name">Shear<\/strong>[^]*?3–5 Scythes[^]*?\+2 Corpses/);
  match.click('unearth',undefined,'data-status="Shear"');
  assert.equal(savedMatch().players[0].covered,'Shear');
  const updatedAbilities = vm.runInContext('offenceAbilities(0,["Reanimate","Black Shroud"])',context);
  assert.match(updatedAbilities, /class="ability" disabled><span class="unearthed-heading"><strong class="ability-name">Shear<\/strong><small>Unearthed/);
  assert.match(updatedAbilities, /data-ability="0"\s*><strong class="ability-name">Reanimate/);
  assert.match(updatedAbilities, /data-ability="5"\s*><strong class="ability-name">Black Shroud II/);

  undead.stage = 'damage';
  undead.pending = {name:'Shear',attack:true,grossDamage:3,damage:3,returnDamage:0};
  context.testMatch = undead;
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .6; render();',context);
  for (const [action,kind,name] of [['spear','warrior','Bone Spear'],['withering','mage','Withering'],['spur','golem','Bone Spur']]) {
    assert.match(match.innerHTML,new RegExp(`data-action="necroAction"[^>]*data-status="${action}"[^>]*><span class="token-choice"><img[^>]*src="${kind}\\.webp"[^>]*>[\\s\\S]*?${name}`));
    match.click('necroAction',undefined,`data-status="${action}"`);
  }
  match.click('settle');
  assert.equal(savedMatch().stage,'undeadReady');
  assert.equal(savedMatch().players[1].hp,44);
  assert.match(match.innerHTML,/aria-label="Undead ability effects"[\s\S]*src="undead-reference.webp"[\s\S]*aria-label="Unrolled dice"/);
  match.click('rollUndead');
  assert.deepEqual(savedMatch().undeadRoll.dice,[4,4,4]);
  assert.match(match.innerHTML,/aria-label="Undead ability effects"[\s\S]*data-action="resolveUndead"/);
  assert.doesNotMatch(match.innerHTML,/data-action="advance-roll"/);
  match.click('resolveUndead');
  assert.match(match.innerHTML,/data-action="removeUndead"[^>]*data-status="mage"[^>]*><span class="token-choice"><img[^>]*mage\.webp/);
  match.click('removeUndead',undefined,'data-status="mage"');
  assert.equal(savedMatch().players[0].undead.mage,0);

  const footworkRows = () => Array.from(match.innerHTML.matchAll(
    /data-choice="(\d+)"[^>]*><span>(Take [^<]+|Stay in place)<\/span><small><span class="token-choice footwork-position"><img[^>]*src="([^"]+)"[^>]*><span>([^<]+)<\/span><\/span>(?:<br>.*?)?<\/small><\/button>/g),
    ([, id, move, icon, benefit]) => [Number(id),move,benefit,icon]);
  const reposition = start(engine,[21,0]);
  context.testMatch = reposition;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML,/class="card-choice-list footwork-choices"/);
  assert.match(match.innerHTML,/Current position · <span class="token-choice footwork-position"><img[^>]*src="step-neutral\.webp"/);
  match.click('inspect-token',undefined,'aria-label="Footwork · Neutral"');
  assert.match(element('token-info-icon').innerHTML,/src="step-neutral\.webp"/);
  element('token-info').close();
  assert.deepEqual(footworkRows(), [
    [3,'Take 2 Steps forward','+3 attack damage','step-attack-3.webp'],
    [2,'Take 1 Step forward','+1 attack damage','step-attack-1.webp'],
    [1,'Take 1 Step backward','Draw 1 card','step-draw.webp'],
    [0,'Take 2 Steps backward','Prevent 3 damage','step-prevent.webp']
  ]);
  for (const benefit of ['Draw 1 card','Prevent 3 damage']) {
    assert.ok(match.innerHTML.includes(`<span>${benefit}</span></span><br><span class="token-choice"><img class="token-icon" src="guard-break.webp" alt=""><span>Gain 1 Guard Break</span></span></small>`));
  }
  assert.equal((match.innerHTML.match(/Gain 1 Guard Break/g)??[]).length,2);
  match.click('reposition',undefined,'data-choice="1"');
  assert.equal(savedMatch().players[0].footwork,-1);
  assert.equal(savedMatch().players[0].guardBreak,1);

  const courageous = start(engine,[21,0]);
  courageous.stage = 'main1';
  Object.assign(courageous.players[0],{footwork:-1,hand:[26],cp:3});
  courageous.players[1].hand = [];
  context.testMatch = courageous;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  match.click('open-hand',0);
  hand.click('select-card',26);
  hand.click('playCard',26);
  assert.match(match.innerHTML, /Courageous Advance!/);
  assert.deepEqual(footworkRows(), [
    [2,'Take 2 Steps forward','+1 attack damage','step-attack-1.webp'],
    [1,'Take 1 Step forward','Neutral','step-neutral.webp'],
    [0,'Stay in place','Draw 1 card','step-draw.webp']
  ]);
  match.click('confirm-card-choice',undefined,'data-choice="2"');
  assert.equal(savedMatch().players[0].footwork,1);
  assert.deepEqual(savedMatch().players[0].discard,[26]);

  const abilityMovement = savedMatch();
  abilityMovement.stage = 'duelMove';
  abilityMovement.duelMovement = {seat:0,max:2,resume:'main1'};
  context.testMatch = abilityMovement;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.doesNotMatch(match.innerHTML,/Gain 1 Guard Break/);
  assert.deepEqual(footworkRows(), [
    [3,'Take 1 Step forward','+3 attack damage','step-attack-3.webp'],
    [2,'Stay in place','+1 attack damage','step-attack-1.webp'],
    [1,'Take 1 Step backward','Neutral','step-neutral.webp'],
    [0,'Take 2 Steps backward','Draw 1 card','step-draw.webp']
  ]);
  match.click('duelMove',undefined,'data-choice="0"');
  assert.equal(savedMatch().players[0].footwork,-1);

  const forg = start(engine,[0,22]);
  Object.assign(forg.players[1].armor,{helm:2,shield:3});
  context.testMatch = forg;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML, /Diamond Helmet<\/span><\/button><span class="token-note" id="status-hero-1-armour-helm" hidden>1\/1 · When defending against a normal attack, deal 2 damage back\./);
  assert.match(match.innerHTML, /Ultimanium Shield<\/span><\/button><span class="token-note" id="status-hero-1-armour-shield" hidden>1\/1 · Prevent 2 incoming damage from a normal, undefendable or pure attack\./);
  for (const [name,artwork,note] of [
    ['Diamond Helmet','diamond-helm.webp','When defending against a normal attack, deal 2 damage back.'],
    ['Ultimanium Shield','ultimanium-shield.webp','Prevent 2 incoming damage from a normal, undefendable or pure attack.']
  ]) {
    match.click('inspect-token',undefined,`aria-label="${name}"`);
    assert.equal(element('token-info-title').textContent,name);
    assert.ok(element('token-info-icon').innerHTML.includes(`src="${artwork}"`));
    assert.equal(element('token-info-note').textContent,note);
    element('token-info').close();
  }

  const sunElfMatch = start(engine,[23,0]);
  context.testMatch = sunElfMatch;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(match.innerHTML, /aria-label="Sun Dial · Dusk · 0\/5"[^>]*><img[^>]*src="dusk\.webp"[^>]*><small class="token-count"[^>]*>0<\/small>/);
  match.click('inspect-token',undefined,'aria-label="Sun Dial · Dusk · 0/5"');
  assert.match(element('token-info-icon').innerHTML,/dusk\.webp/);
  assert.match(element('token-info-note').textContent,/Dusk gains 1 in upkeep/);
  element('token-info').close();
  vm.runInContext('sunElf.setDial(state.players[0],5); render();',context);
  assert.match(match.innerHTML, /aria-label="Sun Dial · Dawn · 5\/5"[^>]*><img[^>]*src="dawn\.webp"[^>]*><small class="token-count"[^>]*>5<\/small>/);

  const potionBadges = start(engine,[40,0]);
  potionBadges.stage = 'offence';
  potionBadges.players[0].upgrades.Transmute = 19;
  context.testMatch = potionBadges;
  vm.runInContext(`state = testMatch; names = heroNames(state);
    alchemist.attach(state,0,{key:'punchify',slot:'Transmute',index:0});
    alchemist.attach(state,0,{key:'cleansitude',slot:'Transmute',index:1});
    alchemist.attach(state,0,{key:'bolsterate',slot:'defence',index:0});
    render();`,context);
  assert.match(match.innerHTML,/potion-ability-heading"><strong class="ability-name">Transmute II<\/strong><span class="ability-potions">[\s\S]*?punchify\.webp[\s\S]*?cleansitude\.webp/);
  assert.doesNotMatch(match.innerHTML,/potion-ability-heading"><strong class="ability-name">Catalyst/);
  assert.match(match.innerHTML,/Punchify ×1<\/span><\/button>/);
  match.click('open-hero-details',0);
  assert.match(element('hero-sheet-content').innerHTML,/Bolsterate ×1<\/span><\/button>/);
  element('hero-sheet').close();
  vm.runInContext(`state.active=1; state.stage='defence'; state.pending={name:'Smack',attack:true,damage:5,grossDamage:5,returnDamage:0}; render();`,context);
  assert.match(match.innerHTML,/ability-name">Passivation<\/strong><small>5 dice<\/small><span class="ability-potions">[\s\S]*?bolsterate\.webp/);

  for (const [randomChoice,empty] of [[.15,false],[.85,true]]) {
    const gift = start(engine,[43,0]);
    gift.stage = 'main1';
    gift.players[0].hand=[31];
    gift.players[1].hand=[];
    context.testMatch=gift;
    vm.runInContext(`state=testMatch; names=heroNames(state); Math.random=()=>${randomChoice}; render();`,context);
    match.click('open-hand',0);
    hand.click('select-card',31);
    hand.click('playCard',31);
    assert.doesNotMatch(match.innerHTML,/Random hand/);
    match.click('santaGiftHide',undefined,'data-status="left"');
    assert.equal(savedMatch().santaGift.hand,'left');
    assert.match(match.innerHTML,/data-action="santaGiftGuess"[^>]*data-status="random"[^>]*>Random hand/);
    assert.doesNotMatch(match.innerHTML,/held the gift/);
    match.click('santaGiftGuess',undefined,'data-status="random"');
    assert.equal(savedMatch().santaGift,undefined);
    assert.equal(savedMatch().players[0].cheer,Number(empty));
    assert.equal(savedMatch().players[0].eggNog,empty?3:0);
    assert.match(savedMatch().log.join('\n'),new RegExp(`the ${empty?'right':'left'} hand was chosen at random`));
    if(element('hand-dialog').open)element('hand-dialog').close();
    if (empty) {
      for (const [label,artwork] of [['Cheer 1/3','cheer.webp'],['Egg Nog 3/5','egg-nog.webp']]) {
        match.click('inspect-token',undefined,`aria-label="${label}"`);
        assert.ok(element('token-info-icon').innerHTML.includes(`class="token-icon circular-token-art" src="${artwork}"`));
        element('token-info').close();
      }
    }
  }

  const lucky = start(engine,[44,0]);
  lucky.stage='main1';
  Object.assign(lucky.players[0],{cp:2,hand:[32]});
  Object.assign(lucky.players[1],{hp:40,hand:[]});
  context.testMatch=lucky;
  vm.runInContext('state=testMatch; names=heroNames(state); Math.random=()=>.55; render();',context);
  match.click('open-hand',0);
  hand.click('select-card',32);
  hand.click('playCard',32);
  assert.match(match.innerHTML,/data-action="deadpool-hope-slot" class="die empty"/);
  assert.match(match.innerHTML,/data-action="deadpoolLuckyHope"[^>]*disabled/);
  match.click('deadpool-hope-slot');
  assert.match(match.innerHTML,/data-action="deadpool-hope-face"[^>]*data-index="4"[^>]*aria-label="4 Life"/);
  match.click('deadpool-hope-face',4);
  assert.match(match.innerHTML,/data-action="deadpool-hope-slot"[^>]*>\s*<img[^>]*alt="4 Life"/);
  assert.doesNotMatch(match.innerHTML,/data-action="deadpool-hope-face"/);
  match.click('deadpoolLuckyHope');
  assert.equal(savedMatch().deadpoolLucky.hope,4);
  assert.match(match.innerHTML,/data-action="deadpoolLuckyRoll"/);
  match.click('deadpoolLuckyRoll');
  match.click('deadpoolLuckyResolve');
  assert.equal(savedMatch().players[1].hp,43);

  for (const [hero,poison,face,healing,hp] of [[44,0,.55,2,42],[0,3,.55,2,39],[44,0,.95,0,40]]) {
    const donut = start(engine,[hero,1]);
    donut.stage='upkeep';
    donut.players.forEach(player=>{player.hand=[];});
    Object.assign(donut.players[0],{hp:40,donut:1,poison,hex:!healing});
    context.testMatch=donut;
    vm.runInContext(`state=testMatch; names=heroNames(state); Math.random=()=>${face}; render();`,context);
    assert.match(match.innerHTML,/class="token-icon circular-token-art" src="donut\.webp"/);
    match.click('spendDonut');
    assert.match(match.innerHTML,/aria-label="Donut token effect"/);
    match.click('roll-request');
    assert.match(match.innerHTML,new RegExp(healing?'Confirm 2 healing':'Confirm roll · no healing'));
    match.click('resolveDonut');
    assert.equal(savedMatch().players[0].hp,40);
    assert.equal(savedMatch().players[0].donut,0);
    assert.match(match.innerHTML,new RegExp(healing?'2 healing queued for the end of Upkeep':'no healing from the roll'));
    context=mount();
    match.click('resolveUpkeep');
    assert.equal(savedMatch().players[0].hp,hp);
    assert.equal(savedMatch().upkeepDonutHeal,undefined);
  }

  for (const [upgrades,ticks] of [[{},2],[{'Baton Strike':19,Infiltrate:20,'Widow’s Gauntlets':21,Hacked:22,Vengeance:23,Grapple:24},1]]) {
    const witchBomb = start(engine,[25,29]);
    witchBomb.stage = 'main1';
    Object.assign(witchBomb.players[0],{upgrades,hand:[28],cp:5});
    witchBomb.players[1].hand = [];
    context.testMatch = witchBomb;
    vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
    match.click('open-hand',0);
    hand.click('select-card',28);
    hand.click('playCard',28);
    if (savedMatch().mainAction) match.click('finishMainCard');
    assert.equal(savedMatch().players[1].timeBombTimers[0].ticks,ticks);
    assert.match(match.innerHTML,new RegExp(`aria-label="Time Bomb · 0:0${ticks}"[^>]*><img[^>]*src="bomb-0${ticks}\\.webp"[^>]*></button>`));
    element('hand-dialog').close();
  }

  const displayedBombs = () => [...match.innerHTML.matchAll(
    /class="hero-token-button"[^>]*aria-label="(Time Bomb · 0:0[12](?: ×2)?)"[^>]*>(.*?)<\/button>/g)];
  const assertBombStack = ticks => {
    const groups = displayedBombs();
    assert.equal(groups.length, 1);
    assert.equal(groups[0][1], `Time Bomb · 0:0${ticks} ×2`);
    assert.ok(groups[0][2].includes(`src="bomb-0${ticks}.webp"`));
    assert.match(groups[0][2], /<small class="token-count"[^>]*>2<\/small>/);
  };
  for (const ticks of [1,2]) {
    const stack = start(engine, [29,25]);
    stack.stage = 'upkeep';
    const timers = [{id:7,ticks}, {id:8,ticks}];
    Object.assign(stack.players[0], {timeBomb:2,timeBombTimers:timers,hand:[1],cp:5});
    context.testMatch = stack;
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    assertBombStack(ticks);
    assert.deepEqual(savedMatch().players[0].timeBombTimers, timers);
    for (const id of [7,8]) {
      assert.match(match.innerHTML, new RegExp(`data-action="widowBombRoll"[^>]*data-index="${id}"`));
    }
    const card = vm.runInContext(
      'cardChoices({...state,stage:"main1"}, 0, 1).filter(choice=>choice.status==="timeBomb").map(choice=>choice.bombId)',
      context
    );
    assert.deepEqual(Array.from(card), [7,8]);
  }

  const bombMatch = start(engine, [29, 25]);
  bombMatch.stage = 'upkeep';
  Object.assign(bombMatch.players[0], {
    timeBomb: 2,
    timeBombTimers: [{id: 7, ticks: 2}, {id: 8, ticks: 1}]
  });
  context.testMatch = bombMatch;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /src="bomb-02.webp" alt="">Time Bomb · 0:02/);
  assert.match(match.innerHTML, /src="bomb-01.webp" alt="">Time Bomb · 0:01/);
  assert.match(match.innerHTML, /aria-label="Time Bomb · 0:01"[^>]*><img[^>]*src="bomb-01\.webp"[^>]*><\/button>/);
  for (const ticks of [1,2]) {
    match.click('inspect-token',undefined,`aria-label="Time Bomb · 0:0${ticks}"`);
    assert.equal(element('token-info-stack').textContent,'2/2');
    assert.match(element('token-info-note').textContent,/Both countdowns share a stack limit of 2/);
    element('token-info').close();
  }
  const bombIcons = displayedBombs();
  assert.equal(bombIcons.length, 2);
  assert.ok(bombIcons.every(([, , contents]) => !contents.includes('token-count')));
  assert.match(match.innerHTML, /src="bomb-01.webp" alt=""><span>Roll for bomb · 0:01/);
  const removeBombChoice = vm.runInContext(`tokenChoiceLabel(state,
    {target:0, status:'timeBomb', bombId:8, label:'Remove Time Bomb 0:01'}, 1)`, context);
  assert.match(removeBombChoice, /src="bomb-01.webp"/);
  assert.match(match.innerHTML, /checks Time Bombs[\s\S]+aria-label="Unrolled dice"/);
  assert.equal((match.innerHTML.match(/aria-label="Time Bomb token effect"/g)??[]).length,1);
  assert.equal((arenaMarkup().match(/During Upkeep, roll for each/g)??[]).length,1);
  vm.runInContext('Math.random = () => .37;', context);
  match.click('widowBombRoll', 7);
  assert.match(match.innerHTML, /checks Time Bombs[\s\S]+class="die"><img[^>]+alt="3 /);
  assert.equal((match.innerHTML.match(/aria-label="Time Bomb token effect"/g)??[]).length,1);
  assert.match(match.innerHTML, /aria-label="Time Bomb token effect"[\s\S]+src="bomb-02.webp"/);
  assert.equal((arenaMarkup().match(/During Upkeep, roll for each/g)??[]).length,1);
  assert.doesNotMatch(match.innerHTML, /aria-label="Unrolled dice"|data-action="advance-roll"/);
  assert.deepEqual(savedMatch().widowBombRoll, {id: 7, dice: [3]});
  assert.equal(savedMatch().uiRollRequest, undefined);
  context = mount();
  assert.match(match.innerHTML, /checks Time Bombs[\s\S]+class="die"><img[^>]+alt="3 /);
  match.click('widowBombResolve');
  assertBombStack(1);
  assert.match(match.innerHTML, /data-action="widowBombRoll"[^>]*data-index="8"/);
  assert.doesNotMatch(match.innerHTML, /data-action="widowBombRoll"[^>]*data-index="7"/);

  const showUiScenario = (heroes,stage,extra = {}) => {
    const view = Object.assign(start(engine,heroes), {rules:'jan2027',stage},extra);
    for (const player of view.players) player.hand = [];
    context.testMatch = view;
    return view;
  };
  const redrawUiScenario = () => vm.runInContext('state = testMatch; names = heroNames(state); render();',context);

  const pendingCard=showUiScenario([0,1],'main1');
  pendingCard.players[0].hand=[3];
  redrawUiScenario();
  const beforeCardRoll=savedMatch();
  match.click('open-hand',0);
  hand.click('select-card',3);
  hand.click('playCard',3);
  assert.match(arenaMarkup(),/data-action="roll-request"/);
  assert.match(arenaMarkup(),/data-action="cancel-activation"/);
  context=mount();
  match.click('cancel-activation');
  assert.deepEqual(savedMatch(),beforeCardRoll);
  assert.equal(element('hand-dialog').open,true);
  hand.click('playCard',3);
  match.click('roll-request');
  assert.deepEqual(savedMatch().players[0].hand,[]);
  assert.deepEqual(savedMatch().players[0].discard,[3]);
  assert.doesNotMatch(arenaMarkup(),/data-action="cancel-activation"/);

  const leadershipMatch = showUiScenario([32,0],'main');
  leadershipMatch.players[0].hand = [33,31];
  redrawUiScenario();
  const shownLeadership = () => match.innerHTML.match(/<div class="hero-permanent-tokens"><span class="hero-resource-summary" role="status"><span>Leadership cards<\/span><strong>(\d+) played this turn<\/strong>/)?.[1];
  assert.equal(shownLeadership(), '0');
  match.click('open-hand',0);
  hand.click('select-card',33);
  hand.click('playCard',33);
  assert.equal(shownLeadership(), '1');
  if (!element('hand-dialog').open) match.click('open-hand',0);
  hand.click('select-card',31);
  hand.click('playCard',31);
  assert.equal(shownLeadership(), '2');
  element('hand-dialog').close();
  match.click('endMain');
  match.click('next');
  assert.equal(savedMatch().turn, leadershipMatch.turn+1);
  assert.equal(shownLeadership(), '0');

  for (const [seat,testMode] of [[0,false],[1,true]]) {
    const collector=start(engine,seat?[0,9]:[9,0],seat);
    collector.rules='jan2027';
    collector.players.forEach(player=>player.hand=[]);
    collector.players[seat].upgrades['Scrap Collector']=23;
    context.testMatch=collector;
    vm.runInContext(`Math.random=()=>.9; testToggle.checked=${testMode};`,context);
    redrawUiScenario();
    match.click('collectSynth');
    assert.doesNotMatch(arenaMarkup(),/data-action="cancel-activation"/);
    const assertScrapReference=()=>{
      assert.match(arenaMarkup(),new RegExp(`data-seat="${seat}" data-card="23" alt="Printed Scrap Collector II effects"`));
      assert.equal(match.abilityScans.find(scan=>scan.dataset.card==='23')?.src,'hero-9-card-23.webp');
      assert.equal((arenaMarkup().match(/alt="Printed Scrap Collector II effects"/g)??[]).length,1);
      assert.doesNotMatch(arenaMarkup(),/>Back to hand<\/button>/);
    };
    assertScrapReference();
    match.click('inspect-card',23,`data-seat="${seat}"`);
    assert.equal(viewerImage.src,'hero-9-card-23.webp');
    element('viewer').close();
    if(testMode){
      match.click('test-die-slot',0);
      match.click('test-die-face',4);
      match.click('test-dice-confirm');
    } else {
      assert.match(arenaMarkup(),/aria-label="Unrolled dice"/);
      match.click('roll-request');
    }
    assertScrapReference();
    context=mount();
    assertScrapReference();
    match.click('advance-roll');
    assertScrapReference();
    match.click('resolveArtRoll');
    if(savedMatch().response)match.click('passResponse');
    assert.equal(savedMatch().players[seat].synth,5);
    assert.equal(savedMatch().stage,'upkeep');
    assert.doesNotMatch(arenaMarkup(),/alt="Printed Scrap Collector II effects"/);
    vm.runInContext('testToggle.checked=false;',context);
  }

  const incomingSmack = () => ({name:'Smack',attack:true,damage:6,grossDamage:6,returnDamage:0});
  for(const [accept,testMode] of [[false,false],[true,false],[true,true]]){
    const offered=showUiScenario([32,0],'defenceResponse',{
      pending:incomingSmack(),defenceDice:[1,2,3]
    });
    offered.players[0].support=1;
    vm.runInContext('Math.random=()=>.9;',context);
    redrawUiScenario();
    const choice=engine.supportChoices(offered,0).findIndex(option=>option.kind==='reroll'&&option.target===1);
    assert.match(arenaMarkup(),/Offer Barbarian a reroll/);
    const beforeOffer=savedMatch();
    match.click('spendSupport',undefined,`data-choice="${choice}"`);
    assert.deepEqual(savedMatch().defenceDice,[1,2,3]);
    assert.equal(savedMatch().players[0].support,0);
    context=mount();
    assert.match(arenaMarkup(),/decision-owner" data-player="1"/);
    assert.match(arenaMarkup(),/Barbarian may reroll one die/);
    assert.match(arenaMarkup(),/data-action="resolveSupportReroll"[^>]*disabled/);
    assert.match(arenaMarkup(),/data-action="declineSupportReroll"/);
    assert.doesNotMatch(arenaMarkup(),/data-action="resolveDefence"|data-action="spendSupport"/);
    if(!accept){
      assert.match(arenaMarkup(),/data-action="cancel-activation"/);
      match.click('cancel-activation');
      assert.deepEqual(savedMatch(),beforeOffer);
      match.click('spendSupport',undefined,`data-choice="${choice}"`);
    }
    if(accept){
      match.click('pick-match-die',1);
      vm.runInContext(`Math.random=()=>.9; testToggle.checked=${testMode};`,context);
      match.click('resolveSupportReroll');
      if(testMode){
        match.click('test-die-slot',0);
        match.click('test-die-face',6);
        match.click('test-dice-confirm');
        vm.runInContext('testToggle.checked=false; render();',context);
      }
      assert.deepEqual(savedMatch().defenceDice,[1,6,3]);
    } else {
      match.click('declineSupportReroll');
      assert.deepEqual(savedMatch().defenceDice,[1,2,3]);
    }
    assert.equal(savedMatch().supportReroll,undefined);
    assert.doesNotMatch(arenaMarkup(),/data-action="cancel-activation"/);
    assert.equal(savedMatch().stage,'defenceResponse');
    assert.equal(savedMatch().players[0].support,0);
    assert.match(arenaMarkup(),/data-action="resolveDefence"/);
  }
  const vengeful = showUiScenario([0,39],'defenceResponse',{
    pending:incomingSmack(),
    defenceDice:[6,1,1]
  });
  Object.assign(vengeful.players[1],{rage:3,deck:[1]});
  redrawUiScenario();
  match.click('resolveDefence');
  if(savedMatch().response)match.click('passResponse');
  assert.deepEqual(savedMatch().wolverineGain,{seat:1,amount:1});
  context = mount();
  assert.match(arenaMarkup(),/Accept 0 Rage · continue/);
  assert.doesNotMatch(arenaMarkup(),/data-action="spendRage"/);
  match.click('collectRage');
  assert.equal(savedMatch().wolverineGain,undefined,'Vengeful collection clears at full Rage');
  assert.equal(savedMatch().players[1].rage,3);
  assert.equal(savedMatch().pending.returnDamage,2);
  match.click('settle');
  if(savedMatch().response)match.click('passResponse');
  assert.equal(savedMatch().players[0].hp,48);
  assert.equal(savedMatch().players[1].hp,44);

  const partialRage = showUiScenario([39,0],'damage',{
    pending:incomingSmack(),wolverineGain:{seat:0,amount:2}
  });
  partialRage.players[0].rage=2;
  redrawUiScenario();
  assert.match(arenaMarkup(),/Collect 1 Rage · discard excess/);
  match.click('collectRage');
  assert.equal(savedMatch().players[0].rage,3);

  const availableRage = showUiScenario([39,0],'damage',{
    pending:incomingSmack(),wolverineGain:{seat:0,amount:2}
  });
  Object.assign(availableRage.players[0],{rage:3,deck:[1]});
  redrawUiScenario();
  assert.match(arenaMarkup(),/Accept 0 Rage · continue/);
  match.click('spendRage');
  assert.match(arenaMarkup(),/Collect 2 Rage/);
  match.click('collectRage');
  assert.equal(savedMatch().players[0].rage,2);
  assert.deepEqual(savedMatch().players[0].hand,[1]);

  // Exercise the real controls on restored overflow screens, including defender awards.
  const standaloneOverflow = [
    {hero:20,seat:1,task:'shapeOverflow',action:'collectShapeShift',key:'shapeShift',held:2},
    {hero:19,seat:1,task:'ravenFeathers',action:'collectFeathers',key:'feather',held:6,other:{featherCap:6}},
    {hero:16,seat:0,task:'grimOverflow',action:'collectGrim',key:'grim',held:3},
    {hero:14,seat:1,task:'tacticalOverflow',action:'collectTactical',key:'tactical',held:6,other:{tacticalCap:6}},
    {hero:13,seat:0,task:'honorOverflow',action:'collectHonor',key:'honor',held:2},
    {hero:11,seat:1,task:'bloodOverflow',action:'collectBloodPower',key:'bloodPower',held:5},
    {hero:26,seat:0,task:'cosmicRayOverflow',action:'collectCosmicRay',key:'cosmicRay',held:2,
     other:{cosmicRays:[{gainedTurn:0,ready:true},{gainedTurn:0,ready:true}]}},
    {hero:31,seat:0,task:'thorOverflow',action:'thorOverflowKeep',key:'electrokinesis',held:4,stage:'thorOverflow',gain:{resume:'main1'}},
    {hero:37,seat:0,task:'rogueGain',action:'rogueCollect',key:'ionicEnergy',held:3,other:{ionicEnergy2:1},gain:{ones:1,twos:1}}
  ];
  for(const {hero,seat,task,action,key,held,other,stage='damage',gain} of standaloneOverflow){
    const view=showUiScenario(seat?[0,hero]:[hero,0],stage,{
      pending:incomingSmack(),[task]:{seat,amount:1,...gain}
    });
    Object.assign(view.players[seat],{[key]:held,...other});
    redrawUiScenario();
    assert.match(arenaMarkup(),new RegExp(`data-action="${action}"[^]*?Accept 0 [^<]+ · continue`));
    match.click(action);
    assert.ok(!savedMatch()[task],`${action} clears the overflow`);
    assert.equal(savedMatch().players[seat][key],held);
  }

  const queuedOverflow = [
    {hero:44,task:'deadpoolTask',stage:'deadpoolChoices',action:'deadpoolCollect',key:'onomatopoeia',held:2,queue:{window:true}},
    {hero:43,task:'santaTask',stage:'santaChoices',action:'collectSantaTokens',key:'cheer',held:3,queue:{window:true,target:1}},
    {hero:41,task:'krampusTask',stage:'krampusChoices',action:'collectGifts',key:'gift',held:3,queue:{kind:'gift',window:true}},
    {hero:35,task:'jeanTask',stage:'jeanChoices',action:'jeanCollect',key:'acuity',held:4},
    {hero:34,task:'iceTask',stage:'iceChoices',action:'iceCollect',key:'iceShard',held:5},
    {hero:33,task:'gambitTask',stage:'gambitSequence',action:'gambitCollect',key:'dissolution',held:2,queue:{kind:'dissolution'}},
    {hero:32,task:'cyclopsTask',stage:'cyclopsSequence',action:'cyclopsCollect',key:'support',held:3}
  ];
  for(const {hero,task,stage,action,key,held,queue} of queuedOverflow){
    const view=showUiScenario([hero,0],stage,{
      [task]:{seat:0,resume:'main1',queue:[{kind:'gain',key,amount:1,overflow:true,...queue}]}
    });
    const holder=queue?.target??0;
    view.players[holder][key]=held;
    redrawUiScenario();
    assert.match(arenaMarkup(),new RegExp(`data-action="${action}"[^]*?Accept 0 [^<]+ · continue`));
    match.click(action);
    assert.ok(!savedMatch()[task],`${action} clears the overflow`);
    assert.equal(savedMatch().stage,'main1');
    assert.equal(savedMatch().players[holder][key],held);
  }

  const freezerOverflow=showUiScenario([34,0],'iceChoices',{
    iceTask:{seat:0,queue:[{kind:'store',left:2,overflow:true}],resume:'main1'}
  });
  freezerOverflow.players[0].freezer.shards=5;
  redrawUiScenario();
  match.click('iceStoreDone');
  assert.equal(savedMatch().players[0].freezer.shards,5);
  assert.equal(savedMatch().stage,'main1');

  const fullStrengths=showUiScenario([0,42],'defenceResponse',{
    pending:incomingSmack(),defenceDice:[6,6,6,6]
  });
  Object.assign(fullStrengths.players[1],{strengthOcean:3,strengthMountain:2,strengthSky:2});
  redrawUiScenario();
  match.click('resolveDefence');
  if(savedMatch().response)match.click('passResponse');
  assert.equal(savedMatch().mysticTask,undefined);
  assert.equal(savedMatch().stage,'damage');

  const costPickerMarkup = id => arenaMarkup().split(`data-effect-cost-picker="effect-amount-0-${id}"`)[1]?.split('<output')[0];
  const legalCosts = id => [...(costPickerMarkup(id)??'').matchAll(/<input[^>]*value="(\d+)"/g)].map(([,value])=>Number(value));
  const priceOptions = (id,price) => costPickerMarkup(id)?.split(`data-amount="${price}" data-effect-commit`)[1]?.split(/<div class="effect-choices" data-amount=/)[0];
  const chooseCost = (id,value) => {
    const options=legalCosts(id).map((amount,index)=>({dataset:{amount:String(amount)},textContent:'',hidden:index!==0}));
    const picker={dataset:{effectCostPicker:`effect-amount-0-${id}`},querySelectorAll:()=>options};
    const radio={value:String(value),closest:selector=>selector==='[data-effect-quantity]'?picker:null};
    match.activate('change',{target:{closest:selector=>selector==='input[type="radio"]'?radio:null}});
    assert.deepEqual(options.filter(option=>!option.hidden).map(option=>option.dataset.amount),[String(value)]);
  };

  let costScenario=showUiScenario([14,0],'main1');
  Object.assign(costScenario.players[0],{tactical:4,cp:2});
  costScenario.players[1].burn=1;
  redrawUiScenario();
  assert.deepEqual(legalCosts('tactical'),[1,3,4]);
  assert.match(priceOptions('tactical',1),/Gain 1 CP/);
  assert.doesNotMatch(priceOptions('tactical',1),/Draw 1 card|Give Protect/);
  assert.match(priceOptions('tactical',3),/Draw 1 card[^]*Inflict Targeted/);
  assert.match(priceOptions('tactical',4),/Give Protect to Tactician[^]*Give Protect to Barbarian[^]*Transfer Burn/);
  const costFourButtons=[...priceOptions('tactical',4).matchAll(/<button[^>]*data-action="spendTactical"[^>]*>/g)];
  assert.ok(costFourButtons.length>=3);
  assert.ok(costFourButtons.every(([tag])=>tag.includes('data-stack-token-label')));
  assert.doesNotMatch(priceOptions('tactical',1)+priceOptions('tactical',3),/data-stack-token-label/);
  const beforeCost=JSON.stringify(savedMatch());
  chooseCost('tactical',3);
  assert.equal(JSON.stringify(savedMatch()),beforeCost);
  redrawUiScenario();
  assert.match(costPickerMarkup('tactical'),/value="3" checked/);
  assert.match(priceOptions('tactical',1),/^ hidden>/);
  assert.doesNotMatch(priceOptions('tactical',3),/^ hidden>/);
  match.click('spendTactical',undefined,'data-choice="2"');
  assert.equal(savedMatch().players[0].tactical,1);
  assert.equal(savedMatch().players[1].targeted,true);
  assert.deepEqual(legalCosts('tactical'),[]);
  assert.match(arenaMarkup(),/data-effect-row="tactical"/);

  costScenario=showUiScenario([14,25],'upkeep',{widowBombRoll:{id:5,dice:[4]}});
  Object.assign(costScenario.players[0],{tactical:4,cp:2,timeBomb:1,timeBombTimers:[{id:5,ticks:2}]});
  redrawUiScenario();
  assert.deepEqual(legalCosts('tactical'),[]);
  assert.match(arenaMarkup(),/Spend 1 Tactical Advantage · reroll a die/);
  assert.doesNotMatch(arenaMarkup(),/data-action="spendTactical"/);

  for (const [hero,stage,extra,player,id,costs,previews] of [
    [11,'main1',{}, {bloodPower:4},'blood-power',[2,3],['Remove Blood Power','Draw 2 cards']],
    [32,'main1',{}, {support:3},'support',[1,3],['Gain 1 CP','draws 1']],
    [32,'main1',{}, {battlePlan:3},'battle-plan',[1,3],['Examine Barbarian’s hand','Inflict Focus Fire']],
    [35,'offence',{dice:[1,2,3,4,5]}, {acuity:4},'acuity',[1,2,4],['reroll a die','gain 1 CP','inflict Phoenix Burn']],
    [43,'offence',{dice:[1,2,3,4,5]}, {cheer:3},'cheer',[1,3],['reroll a die','set a die to 6']],
    [19,'ravenNevermoreRoll',{nevermoreRoll:{owner:0,target:0,dice:[4]}}, {feather:2},'feathers-0',[1,2],['Reroll the Nevermore die','Decrease the Nevermore die']],
    [9,'main1',{}, {synth:4,bots:{healbot:1}},'synth',[2,3,4],['Build Shock Bot','Upgrade Heal Bot','Inflict Nanite']],
    [17,'main1',{}, {corpses:10},'corpses',[2,3,6,10],['Summon Skeletal Warrior','Summon Skeletal Mage','Summon Bone Golem','Gain Resurrect']],
    [22,'main1',{}, {forgeOre:[19,20]},'ore',[1,2],['Scrap Gold Ore','Craft Gold Helmet']],
    [5,'offence',{dice:[1,2,3,4,5]}, {cp:4},'tithe',[1,3],['reroll a die','draw 1 card for 3 CP']],
    [39,'damage',{pending:{name:'Smack',attack:true,damage:7,grossDamage:7,returnDamage:0}}, {rage:3,hand:[1]},'rage',[1,3],['discard','draw 1 card']]
  ]) {
    costScenario=showUiScenario([hero,0],stage,extra);
    Object.assign(costScenario.players[0],player);
    redrawUiScenario();
    assert.deepEqual(legalCosts(id),costs,id);
    for (const [i,cost] of costs.entries()) assert.ok(priceOptions(id,cost)?.includes(previews[i]),id+' '+cost);
  }
  let uiScenario;
  const assertStatusRollScreen = (label,hero,action,face) => {
    const markup=arenaMarkup();
    assert.match(markup,new RegExp(`id="action-title">${label}</h2>[^]*aria-label="${label} token effect"`));
    assert.match(markup,new RegExp(`<div class="decision-owner" data-player="[01]">\\s*<strong>${hero} to act</strong>`));
    const dice=markup.split(`aria-label="${label} roll">`)[1]?.split('data-action=')[0];
    assert.ok(dice);
    assert.match(dice,face ? new RegExp(`alt="${face} `) : /aria-label="Unrolled dice"/);
    assert.equal((dice.match(/<span class="die(?: |")/g)??[]).length,1);
    assert.match(markup,new RegExp(`data-action="${action}"`));
    assert.doesNotMatch(markup,/aria-label="Pending roll"|data-action="advance-roll"/);
  };
  for (const [label,key,opponent,stage,resolve] of [
    ['Blind','blind',1,'blind','resolveBlind'],
    ['Blinding Light','blindingLight',10,'seraphRoll','resolveSeraphRoll']
  ]) {
    uiScenario = showUiScenario([0,opponent],'offence', {dice:[1,1,1,2,4],attempts:1});
    uiScenario.players[0][key]=true;
    Object.assign(uiScenario.players[1], {hand:[13],cp:2});
    context.testMatch=step(engine,uiScenario,'declare',{ability:'Smack'});
    redrawUiScenario();
    const statusRollPattern=new RegExp(`aria-label="${label} roll"`);
    assert.doesNotMatch(arenaMarkup(),statusRollPattern);
    vm.runInContext('let statusDieCalls=0; Math.random = () => {statusDieCalls++; return .37;};',context);
    match.click('accept');
    assert.equal(savedMatch().response.january,'offence');
    assert.equal(savedMatch().players[0][key],true);
    assert.doesNotMatch(arenaMarkup(),statusRollPattern);
    assert.match(arenaMarkup(),/data-action="passResponse"/);
    assert.equal(vm.runInContext('statusDieCalls',context),0);
    match.click('passResponse');
    assert.equal(savedMatch().uiRollRequest.token.token,key);
    assert.equal(vm.runInContext('statusDieCalls',context),0);
    assertStatusRollScreen(label,'Barbarian','roll-request');
    assert.doesNotMatch(arenaMarkup(),/data-action="passResponse"/);
    context = mount();
    assertStatusRollScreen(label,'Barbarian','roll-request');
    vm.runInContext('Math.random = () => .37;',context);
    match.click('roll-request');
    assert.equal(savedMatch().stage,stage);
    assert.equal(savedMatch().response,null);
    assertStatusRollScreen(label,'Barbarian',resolve,3);
    match.click(resolve);
    assert.equal(savedMatch().response.january,'dice');
    assert.equal(savedMatch().response.seat,1);
    assertStatusRollScreen(label,engine.names[opponent],'passResponse',3);
    context = mount();
    assertStatusRollScreen(label,engine.names[opponent],'passResponse',3);
    match.click('open-hand',1);
    hand.click('select-card',13);
    hand.click('playCard',13);
    match.click('pick-card-die',0);
    match.click('pick-card-face',2);
    match.click('confirm-card-dice');
    assert.equal(savedMatch().stage,stage);
    assert.equal(key==='blind'?savedMatch().effectDie:savedMatch().seraphRoll.dice[0],2);
    assertStatusRollScreen(label,'Barbarian',resolve,2);
    match.click(resolve);
    if(key==='blind'){
      assert.equal(savedMatch().stage,'main');
      assert.match(arenaMarkup(),/Blind roll 2\. Smack fails\./);
    }else{
      assert.equal(savedMatch().seraphRoll,null);
      assert.equal(savedMatch().pending.blindingHalf,true);
    }
  }

  uiScenario = showUiScenario([0,10],'offence', {dice:[1,1,1,2,4],attempts:1});
  Object.assign(uiScenario.players[0],{blind:true,blindingLight:true});
  context.testMatch=step(engine,uiScenario,'declare',{ability:'Smack'});
  redrawUiScenario();
  assertStatusRollScreen('Blind','Barbarian','accept');
  vm.runInContext('Math.random = () => .37;',context);
  match.click('accept');
  match.click('resolveBlind');
  assertStatusRollScreen('Blinding Light','Barbarian','roll-request');
  assert.equal(savedMatch().players[0].blindingLight,true);
  match.click('roll-request');
  assertStatusRollScreen('Blinding Light','Barbarian','resolveSeraphRoll',3);
  assert.equal(savedMatch().players[0].blindingLight,false);

  for (const [label,key,rollAction,resolve,extra] of [
    ['Bleed','bleed','resolveUpkeep','resolveBleed',{}],
    ['Powder Keg','powderKeg','resolveUpkeep','resolvePirateKeg',{}],
    ['Phoenix Burn','phoenixBurn','rollPhoenixBurn','resolvePhoenixBurn',{jeanBurnRoll:{seat:0,epoch:1}}]
  ]) {
    uiScenario = showUiScenario([0,10],key==='phoenixBurn'?'jeanBurnRoll':'upkeep',extra);
    uiScenario.players[0][key]=1;
    Object.assign(uiScenario.players[1],{hand:[8],cp:2});
    redrawUiScenario();
    assert.match(arenaMarkup(),/data-player="0">\s*<strong>Barbarian to act/);
    assert.doesNotMatch(arenaMarkup(),/data-action="passResponse"/);
    vm.runInContext('Math.random = () => .37;',context);
    match.click(rollAction);
    assert.ok(!savedMatch().response,label);
    assert.match(arenaMarkup(),/data-player="0">\s*<strong>Barbarian to act/);
    match.click(resolve);
    assert.equal(savedMatch().response?.january,'dice',label);
    assert.equal(savedMatch().response.seat,1,label);
    match.click('passResponse');
  }

  for (const [token,hero,action,resolve] of [
    ['flight',10,'flight','resolveSeraphRoll'],
    ['evasive',1,'evade','resolveEvade']
  ]) {
    uiScenario = showUiScenario([0,hero],'damage',{pending:incomingSmack()});
    Object.assign(uiScenario.players[1],{[token]:1,hand:[13],cp:2});
    redrawUiScenario();
    match.click('settle');
    assert.equal(savedMatch().response?.january,'damage',token);
    match.click(action);
    assert.equal(savedMatch().uiRollRequest?.token?.token,token);
    vm.runInContext('Math.random = () => .37;',context);
    match.click('roll-request');
    assert.ok(!savedMatch().response,token);
    assert.match(arenaMarkup(),/data-player="0">\s*<strong>Barbarian to act/);
    match.click(resolve);
    assert.equal(savedMatch().response?.january,'dice',token);
    assert.equal(savedMatch().response.seat,1,token);
    match.click('passResponse');
  }

  uiScenario = showUiScenario([34,1],'iceGlideReady', {iceGlideTarget:'Frostbite'});
  uiScenario.players[0].blind=true;
  redrawUiScenario();
  match.click('activateIcemanGlide');
  assertStatusRollScreen('Blind','Iceman','roll-request');
  assert.equal(savedMatch().uiRollRequest.token.token,'blind');
  context = mount();
  assertStatusRollScreen('Blind','Iceman','roll-request');
  vm.runInContext('Math.random = () => .37;',context);
  match.click('roll-request');
  assertStatusRollScreen('Blind','Iceman','resolveBlind',3);
  assert.equal(savedMatch().uiRollRequest,undefined);

  uiScenario = showUiScenario([21,0],'main1');
  Object.assign(uiScenario.players[0],{guardBreak:1,hand:[32],cp:2});
  const guardAttackFaces=[1,2,3,3,3];
  uiScenario=step(engine,uiScenario,'begin');
  uiScenario=step(engine,uiScenario,'roll',{},()=>guardAttackFaces.shift());
  uiScenario=step(engine,uiScenario,'declare',{ability:'Blade Flurry'});
  uiScenario=step(engine,uiScenario,'accept');
  uiScenario=step(engine,uiScenario,'resolveTarget');
  context.testMatch=uiScenario;
  redrawUiScenario();
  vm.runInContext('Math.random = () => .2;',context);
  match.click('spendGuardBreak');
  match.click('roll-request');
  assert.equal(savedMatch().stage,'guardBreakRoll');
  assert.deepEqual(savedMatch().guardBreakRoll,[2]);
  assert.match(arenaMarkup(),/Duelist’s hand, 1 card, 1 playable/);
  match.click('open-hand',0);
  hand.click('select-card',32);
  hand.click('playCard',32);
  assert.match(match.innerHTML,/id="action-title">Quick Footwork!<\/h2>/);
  assert.equal((match.innerHTML.match(/data-action="pick-card-die"/g)??[]).length,1);
  match.click('pick-card-die',0);
  match.click('pick-card-face',4);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().guardBreakRoll,[4]);
  assert.deepEqual(savedMatch().dice,[1,2,3,3,3]);
  match.click('resolveGuardBreak');
  assert.equal(savedMatch().pending.undefendable,true);
  assert.equal(savedMatch().stage,'damage');

  uiScenario = showUiScenario([0,25],'upkeep', {widowBombRoll:{id:7,dice:[5]}});
  Object.assign(uiScenario.players[0],{timeBomb:1,timeBombTimers:[{id:7,ticks:2}]});
  uiScenario.players[1].hand = [8];
  redrawUiScenario();
  match.click('widowBombResolve');
  assert.equal(savedMatch().response.january,'dice');
  assert.match(arenaMarkup(),/Turn 1 · Upkeep · Time Bombs/);
  assert.match(arenaMarkup(),/Barbarian checks Time Bombs[^]*aria-label="Time Bomb token effect"[^]*alt="5 [^]*data-action="passResponse"/);
  match.click('passResponse');
  assert.equal(savedMatch().players[0].timeBombTimers[0].ticks,1);

  uiScenario = showUiScenario([0,25],'defence', {
    pending:{name:'Smack',attack:true,damage:6,grossDamage:6,returnDamage:0}
  });
  uiScenario.players[1].upgrades = {'Baton Strike':19,Infiltrate:20,'Widow’s Gauntlets':21,Hacked:22};
  redrawUiScenario();
  vm.runInContext('Math.random = () => .37;',context);
  match.click('defend');
  assert.deepEqual(savedMatch().defenceDice,[3,3,3]);
  assert.doesNotMatch(arenaMarkup(),/data-action="widowDefenceReroll"/);
  match.click('resolveDefence');
  assert.equal(savedMatch().response.january,'defence');
  assert.equal(savedMatch().response.seat,1);
  assert.match(arenaMarkup(),/data-action="widowDefenceReroll"[^>]*>Reroll with Sabotage/);
  match.click('pick-reroll-die',0);
  match.click('pick-reroll-die',2);
  vm.runInContext('Math.random = () => .9;',context);
  match.click('widowDefenceReroll');
  assert.deepEqual(savedMatch().defenceDice,[6,3,6]);
  assert.equal(savedMatch().pending.widowDefenceRerolled,true);
  assert.equal(savedMatch().response,null);
  match.click('resolveDefence');
  assert.equal(savedMatch().stage,'damage');
  assert.doesNotMatch(arenaMarkup(),/data-action="widowDefenceReroll"/);
  vm.runInContext('Math.random = () => .37;',context);

  uiScenario = showUiScenario([27,0],'premonition', {premonitionTask:{seat:0,kind:'return',drawn:[8,9]}});
  uiScenario.players[0].hand = [8,9];
  redrawUiScenario();
  const placements = [...match.innerHTML.matchAll(/class="premonition-placement">([^]*?)<\/div>/g)];
  assert.equal(placements.length,2);
  for (const [,buttons] of placements) assert.match(buttons,/data-status="top"[^>]*>Put on top<\/button><button[^>]*data-status="bottom"[^>]*>Put on bottom<\/button>/);
  match.click('returnPremonition',8,'data-status="bottom"');
  assert.equal(savedMatch().players[0].deck[0],8);

  uiScenario = showUiScenario([29,1],'main1');
  uiScenario.players[0].conjure = true;
  uiScenario.players[1].hand = [9];
  redrawUiScenario();
  assert.match(arenaMarkup(),/Gain Crackle from Scarlet Witch’s leaflet/);
  assert.match(arenaMarkup(),/Gain Evasive from Moon Elf’s leaflet/);
  const selfConjureChoice = engine.conjure(uiScenario,0).findIndex(option=>option.source===0&&option.status==='crackle');
  match.click('spendConjure',undefined,`data-choice="${selfConjureChoice}"`);
  assert.match(arenaMarkup(),/Moon Elf may block Conjure/);
  match.click('conjureAllow');
  assert.equal(savedMatch().players[0].crackle,1);

  uiScenario = showUiScenario([0,28],'offence');
  uiScenario.players[0].boundAbilities = [{id:1,key:'Smack'}];
  uiScenario.players[0].spellbound = 1;
  redrawUiScenario();
  assert.match(match.innerHTML,/<span class="spellbound-heading"><strong class="ability-name">Smack<\/strong><span class="spellbound-indicator"[^>]*aria-label="Spellbound"[^>]*><img[^>]*src="spellbound.webp"/);
  assert.equal((match.innerHTML.match(/src="spellbound.webp"/g)??[]).length,1);
  assert.doesNotMatch(match.innerHTML,/Spellbound · Smack/);
  assert.match(match.innerHTML,/<section class="spellbound-abilities"[^>]*>[^]*<ul><li>Smack<\/li><\/ul>/);
  uiScenario.players[0].upgrades.Smack = 19;
  uiScenario.players[0].boundAbilities.push({id:2,key:'Sturdy Blow'});
  redrawUiScenario();
  match.click('open-hero-details',0);
  assert.match(heroSheetContent.innerHTML,/<ul><li>Smack II<\/li><li>Sturdy Blow<\/li><\/ul>/);
  element('hero-sheet').close();
  uiScenario.players[0].boundAbilities = [];
  uiScenario.players[0].spellbound = 0;
  redrawUiScenario();
  assert.doesNotMatch(match.innerHTML,/class="spellbound-abilities"|class="spellbound-indicator"/);

  uiScenario = showUiScenario([0,28],'upkeep');
  Object.assign(uiScenario.players[0],{bagOfTricks:2,trickBags:[{id:1,owner:1},{id:2,owner:1}]});
  redrawUiScenario();
  const desktopBags = match.innerHTML.match(/aria-describedby="status-hero-0-bagOfTricks"[^>]*>[^]*?<\/button>/g);
  assert.equal(desktopBags?.length,1);
  assert.match(desktopBags[0],/Bag of Tricks 2\/2/);
  assert.equal((match.innerHTML.match(/class="hero-token-button"[^>]+aria-label="Bag of Tricks 2\/2"/g)??[]).length,1);
  match.click('open-hero-details',0);
  assert.match(heroSheetContent.innerHTML,/aria-describedby="status-sheet-0-bagOfTricks"[^>]*>[^]*?Bag of Tricks 2\/2/);
  element('hero-sheet').close();
  match.click('rollTrickBag',2);
  assert.deepEqual(savedMatch().players[0].trickBags,[{id:1,owner:1}]);
  assert.match(match.innerHTML,/aria-label="Bag of Tricks 1\/2"/);

  uiScenario = showUiScenario([26,0],'cosmicRayRoll', {
    pending:{name:'Light Torpedo',attack:true,damage:7,type:'undefendable'},
    cosmicRayRoll:{seat:0,dice:[3,4],resume:'targeting',locked:false}
  });
  redrawUiScenario();
  assert.match(match.innerHTML,/aria-label="Cosmic Ray token effect"[^]*add one chosen value/);
  assert.equal((arenaMarkup().match(/add one chosen value/g)??[]).length,1);
  assert.doesNotMatch(match.innerHTML,/Choose one of the two dice to add to your attack/);
  uiScenario.cosmicRayRoll.locked = true;
  redrawUiScenario();
  assert.match(match.innerHTML,/aria-label="Cosmic Ray token effect"[^]*These Ultimate dice cannot be altered/);

  uiScenario = showUiScenario([13,0],'targeting', {pending:{name:'Budō',damage:6,attack:true}});
  uiScenario.players[0].honor = 2;
  redrawUiScenario();
  assert.equal((match.innerHTML.match(/<summary>[^\n]*Honor · add damage/g)??[]).length,1);
  assert.match(match.innerHTML,/<legend class="effect-amount-legend-hidden">Honor · add damage<\/legend>/);
  assert.match(match.innerHTML,/data-action="spendHonor"[^>]*data-amount="2"/);

  uiScenario = showUiScenario([0,31],'defenceResponse', {
    pending:{name:'Smack',attack:true,damage:4,grossDamage:4}, defenceDice:[1,3,5]
  });
  uiScenario.players[1].hand = [5,9,26];
  redrawUiScenario();
  assert.doesNotMatch(match.innerHTML,/discard a card to throw|data-action="thorPassive"/);
  uiScenario.response = {seat:1,action:{type:'resolveDefence'},january:'defence'};
  redrawUiScenario();
  assert.equal((match.innerHTML.match(/data-action="thorPassive"/g)??[]).length,3);
  assert.match(match.innerHTML,/data-action="thorPassive"[^]*Discard Triple Up![^]*data-action="inspect-card"/);
  assert.match(match.innerHTML,/data-action="thorPassive"[^]*Discard Getting Paid![^]*data-action="inspect-card"/);
  assert.match(match.innerHTML,/data-action="thorPassive"[^>]*>Discard Bottled Lightning II<\/button><button[^>]*data-action="inspect-card"/);
  assert.doesNotMatch(match.innerHTML,/src="storm-lightning\.webp"/);
  match.click('thorPassive',1);
  assert.deepEqual(savedMatch().players[1].hand,[5,26]);
  assert.equal(savedMatch().players[1].discard.at(-1),9);
  assert.equal(savedMatch().players[1].mjolnirSeat,0);

  const inlineEffects = [
    {heroes:[0,28], stage:'upkeep', prepare(view) {
      Object.assign(view.players[0], {bagOfTricks:1, trickBags:[{id:1, owner:1}]});
    }, roll:'rollTrickBag', resolve:'resolveTrickBag', index:1},
    {heroes:[0,19], stage:'upkeep', prepare(view) {
      view.players[1].nevermoreSeat=0;
    }, roll:'rollNevermore', resolve:'resolveNevermore'},
    {heroes:[0,18], stage:'prey', prepare(view) {
      view.players[1].prey=1;
      view.pending={name:'Smack', damage:6, grossDamage:6, preyBonuses:[], preyResume:'damage'};
    }, roll:'rollPrey', resolve:'resolvePrey'},
    {heroes:[44,0], stage:'main1', prepare(view) {
      view.deadpoolLucky={seat:0,target:1,step:'ready',hope:3};
    }, roll:'deadpoolLuckyRoll', resolve:'deadpoolLuckyResolve'},
    {heroes:[43,0], stage:'santaTarget', prepare(view) {
      view.pending={name:'Naughty or Nice',santa:{contest:false}};
    }, roll:'rollSantaAbility', resolve:'resolveSantaRoll'},
    {heroes:[3,0], stage:'effect', prepare(view) {
      view.pending={name:'Shadow Dance',effect:'shadowDance'};
    }, roll:'rollEffect', resolve:'resolveEffect'}
  ];
  for(const {heroes,stage,prepare,roll,resolve,index} of inlineEffects){
    const view=start(engine,heroes);
    view.stage=stage;
    view.players.forEach(player=>{player.hand=[];});
    prepare(view);
    context.testMatch=plain(view);
    vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .37; render();',context);
    if(roll==='rollNevermore')assert.match(match.innerHTML,/aria-label="Nevermore Die Roll effects"/);
    if(roll==='rollTrickBag'){
      assert.equal((match.innerHTML.match(/aria-label="Bag of Tricks token effect"/g)??[]).length,1);
      assert.equal((arenaMarkup().match(/On 1, lose 1 CP/g)??[]).length,1);
      assert.doesNotMatch(match.innerHTML,/On 1 lose 1 CP/);
    }
    assert.match(match.innerHTML,/aria-label="Unrolled dice"/,roll);
    match.click(roll,index);
    assert.match(match.innerHTML,/class="die"><img[^>]+alt="3 /,roll);
    assert.match(match.innerHTML,new RegExp(`data-action="${resolve}"`),roll);
    assert.doesNotMatch(match.innerHTML,/data-action="advance-roll"|aria-label="Unrolled dice"/,roll);
    if(roll==='rollTrickBag')assert.equal((arenaMarkup().match(/On 1, lose 1 CP/g)??[]).length,1);
    if(roll==='rollNevermore'){
      assert.match(match.innerHTML,/class="nevermore-outcomes"><li>That opponent gains Hex\.<\/li>[\s\S]*<li>Reduce Nevermore’s dial to 0\. Then return Nevermore to the Raveness\.<\/li><\/ol>/);
      assert.equal((match.innerHTML.match(/class="nevermore-outcomes">((?:<li>[^<]+<\/li>)+)/)?.[1].match(/<li>/g)??[]).length,6);
      assert.match(match.innerHTML,/data-action="inspect-leaflet" data-index="1" aria-label="View Nevermore/);
    }
  }

  const cube = start(engine, [0, 34]);
  cube.stage = 'offence';
  cube.players[0].diceCube = 2;
  cube.players.forEach(player => {player.hand = [];});
  context.testMatch = plain(cube);
  vm.runInContext('state = testMatch; names = heroNames(state); const cubeFaces = [.1,.1,.1,.65,.9]; Math.random = () => cubeFaces.shift() ?? .9; render();', context);
  match.click('roll');
  assert.match(match.innerHTML, /chooses a tied lowest die/);
  assert.match(match.innerHTML, /data-action="iceChooseFrozen"[^>]*disabled/);
  assert.equal((match.innerHTML.match(/data-action="pick-match-die"/g) ?? []).length, 3);
  match.click('pick-match-die', 2);
  match.click('pick-match-die', 1);
  assert.deepEqual(savedMatch().iceFirstRoll.selected, []);
  assert.match(match.innerHTML, /data-action="pick-match-die"[^>]*data-index="1" aria-pressed="true"/);
  match.click('iceChooseFrozen');
  assert.deepEqual(savedMatch().iceFirstRoll.selected, [1]);
  assert.match(match.innerHTML, /class="frozen-label"[^>]*>Frozen/);
  assert.equal((match.innerHTML.match(/data-action="pick-match-die"/g) ?? []).length, 2);
  match.click('pick-match-die', 2);
  match.click('iceChooseFrozen');
  assert.deepEqual(savedMatch().iceFirstRoll.selected, [1,2]);
  assert.equal(savedMatch().iceFreezeChoice, undefined);
  match.click('roll');
  assert.deepEqual(savedMatch().dice, [6,1,1,6,6]);
  assert.equal((match.innerHTML.match(/class="frozen-label"/g) ?? []).length, 2);

  const pairedCube = start(engine, [0, 34]);
  pairedCube.stage = 'offence';
  pairedCube.players[0].diceCube = 2;
  pairedCube.players.forEach(player => {player.hand = [];});
  context.testMatch = pairedCube;
  vm.runInContext('state = testMatch; names = heroNames(state); const pairedCubeFaces = [.65,.1,.9,.1,.65]; Math.random = () => pairedCubeFaces.shift() ?? .9; render();', context);
  match.click('roll');
  assert.deepEqual(savedMatch().iceFirstRoll.selected, [1,3]);
  assert.equal(savedMatch().iceFreezeChoice, undefined);
  assert.doesNotMatch(match.innerHTML, /data-action="iceChooseFrozen"/);
  assert.equal((match.innerHTML.match(/class="frozen-label"/g) ?? []).length, 2);

  const legacyCube = savedMatch();
  legacyCube.iceFirstRoll.selected = [];
  legacyCube.iceFreezeChoice = {seat:0,candidates:[1,3]};
  storage.set('dice-throne-card-pilot-v2', JSON.stringify(legacyCube));
  context = mount();
  assert.deepEqual(savedMatch().iceFirstRoll.selected, [1,3]);
  assert.equal(savedMatch().iceFreezeChoice, undefined);

  const glide = start(engine, [34, 0]);
  glide.stage = 'iceGlideOffer';
  glide.pending = {name:'Everybody Chill',iceman:{path:'Cold Treat'}};
  glide.players[0].glide = true;
  glide.players.forEach(player => {player.hand = [];});
  const transferred = plain(glide);
  transferred.rules = 'jan2027';
  Object.assign(transferred.players[0],{glide:false,iceShard:5});
  context.testMatch = transferred;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Iceman', 'iceConvert');
  assert.doesNotMatch(match.innerHTML, /data-action="spendGlide"/);
  match.click('iceConvert');
  assertEffectControl('Iceman', 'spendGlide');
  assert.equal(savedMatch().players[0].iceShard, 0);

  context.testMatch = plain(glide);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Iceman', 'spendGlide');
  match.click('spendGlide');
  assert.match(match.innerHTML, /Activate the connected ability/);
  match.click('activateIcemanGlide');
  assert.doesNotMatch(match.innerHTML, /Accept roll/);
  assert.equal(savedMatch().pending.name, 'Cold Treat');
  assert.equal(savedMatch().attempts, 0);
  assert.deepEqual(savedMatch().dice, []);
  assert.equal(savedMatch().players[0].freezer.shards, 1);

  const blindGlide = plain(glide);
  blindGlide.stage = 'iceGlideReady';
  blindGlide.iceGlideTarget = 'Cold Treat';
  blindGlide.players[0].blind = true;
  context.testMatch = blindGlide;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('activateIcemanGlide');
  assert.match(match.innerHTML, /data-action="roll-request"/);
  assert.doesNotMatch(match.innerHTML, /Accept roll/);
  match.click('roll-request');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.equal(savedMatch().stage, 'blind');
  const savedGlide = savedMatch();
  Object.assign(savedGlide,{stage:'announce',effectDie:null});
  savedGlide.players[0].glideTurn = savedGlide.turn;
  storage.set('dice-throne-card-pilot-v2', JSON.stringify(savedGlide));
  context=mount();
  assert.equal(savedMatch().players[0].freezer.shards, 1);
  assert.doesNotMatch(match.innerHTML, /Accept roll/);

  const ray = start(engine, [26, 0]);
  ray.stage = 'cosmicRayRoll';
  ray.pending = {name:'Photon Punch',attack:true,damage:5,grossDamage:5,returnDamage:0};
  ray.cosmicRayRoll = {seat:0,dice:[2,5],resume:'damage'};
  ray.players.forEach(player => {player.hand = [];});
  context.testMatch = plain(ray);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /data-action="chooseCosmicRay"[^>]*disabled/);
  match.click('pick-match-die', 1);
  assert.match(match.innerHTML, /Add 5 damage/);
  match.click('chooseCosmicRay');
  assert.equal(savedMatch().pending.grossDamage, 10);

  const chain = start(engine, [31, 0]);
  chain.stage = 'effectResponse';
  chain.pending = {name:'Chain Lightning II', effect:'thorChain', effectDice:[2,1,6,4], thor:{chain:3}};
  chain.players.forEach(player => {player.hand = [];});
  context.testMatch = plain(chain);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('pick-match-die', 3);
  assert.match(match.innerHTML, /data-action="chooseThorChain"[^>]*disabled/);
  match.click('pick-match-die', 2);
  assert.match(match.innerHTML, /Confirm 10 damage/);
  match.click('chooseThorChain');
  assert.equal(savedMatch().pending.damage, 10);

  const tithe = start(engine, [5, 0]);
  Object.assign(tithe,{stage:'offence',attempts:1,dice:[1,2,3,5,6]});
  tithe.players[0].cp = 3;
  tithe.players.forEach(player => {player.hand = [];});
  context.testMatch = plain(tithe);
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .9; render();', context);
  assert.doesNotMatch(match.innerHTML, /data-action="titheReroll"/);
  match.click('open-effect-dice');
  match.click('pick-card-die', 1);
  assert.equal(savedMatch().players[0].cp, 3);
  match.click('cancel-card-dice');
  assert.deepEqual(savedMatch().dice, [1,2,3,5,6]);
  match.click('open-effect-dice');
  match.click('pick-card-die', 1);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [1,6,3,5,6]);
  assert.equal(savedMatch().players[0].cp, 2);

  const support = start(engine, [0, 32]);
  Object.assign(support,{stage:'offence',attempts:1,dice:[1,2,3,5,6]});
  support.players[1].support = 1;
  support.players.forEach(player => {player.hand = [];});
  context.testMatch = plain(support);
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .9; render();', context);
  const supportOffer=engine.supportChoices(support,1).findIndex(option=>option.kind==='reroll'&&option.target===0);
  match.click('spendSupport', undefined, `data-choice="${supportOffer}"`);
  assert.deepEqual(savedMatch().dice,[1,2,3,5,6]);
  match.click('pick-match-die',1);
  match.click('resolveSupportReroll');
  assert.deepEqual(savedMatch().dice, [1,6,3,5,6]);
  assert.equal(savedMatch().players[1].support, 0);

  const ownSupport=start(engine,[32,0]);
  Object.assign(ownSupport,{stage:'offence',attempts:1,dice:[1,2,3,5,6]});
  ownSupport.players[0].support=1;
  ownSupport.players.forEach(player=>player.hand=[]);
  context.testMatch=ownSupport;
  redrawUiScenario();
  match.click('open-effect-dice');
  match.click('pick-card-die',1);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice,[1,6,3,5,6]);
  assert.equal(savedMatch().players[0].support,0);

  const probability = start(engine, [29, 0]);
  Object.assign(probability,{stage:'offence',attempts:1,dice:[1,2,3,5,6]});
  probability.players[0].probabilityManipulation = 1;
  probability.players.forEach(player => {player.hand = [];});
  context.testMatch = plain(probability);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-effect-dice');
  assert.equal((match.innerHTML.match(/data-action="pick-card-die"/g) ?? []).length, 2);
  match.click('pick-card-die', 1);
  match.click('pick-card-face', 3);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().dice, [1,3,3,5,6]);
  assert.equal(savedMatch().players[0].probabilityManipulation, 0);

  for (const [upgrade, name, artwork] of [
    [undefined, 'Exploding Arrow', 'moon-elf-board.webp'],
    [24, 'Exploding Arrow III', 'hero-1-card-24.webp']
  ]) {
    const arrow = start(engine, [1, 0]);
    Object.assign(arrow, {stage:'offence', attempts:1, dice:[1, 4, 6, 6, 6]});
    arrow.players[0].hand = [8];
    arrow.players[1].hand = [];
    if (upgrade) arrow.players[0].upgrades['Exploding Arrow'] = upgrade;
    context.testMatch = plain(arrow);
    vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .65; render();', context);
    match.click('declare', undefined, 'data-ability="5"');
    match.click('accept');
    const printed = new RegExp(`alt="Printed ${name} effects"`);
    assert.match(match.innerHTML, printed);
    assert.deepEqual(match.abilityScans.map(scan => scan.src), [artwork]);
    assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 5);
    match.click('rollEffect');
    assert.match(match.innerHTML, printed);
    assert.deepEqual(match.abilityScans.map(scan => scan.src), [artwork]);
    assert.deepEqual(savedMatch().pending.effectDice, [4, 4, 4, 4, 4]);
    match.click('open-hand', 0);
    hand.click('select-card', 8);
    hand.click('playCard', 8);
    assert.match(match.innerHTML, /alt="Printed Tip It! effects"/);
    match.click('pick-card-die', 0);
    match.click('pick-card-face', 3);
    match.click('confirm-card-dice');
    assert.deepEqual(savedMatch().pending.effectDice, [3, 4, 4, 4, 4]);
    assert.match(match.innerHTML, printed);
    context = mount();
    assert.match(match.innerHTML, printed);
    assert.deepEqual(match.abilityScans.map(scan => scan.src), [artwork]);
    match.click('resolveEffect');
    assert.doesNotMatch(match.innerHTML, printed);
  }

  const volley = start(engine, [1, 0]);
  volley.stage = 'damage';
  volley.pending = {name:'Longbow', attack:true, damage:4, grossDamage:4, returnDamage:0};
  volley.players[0].hand = [31,12];
  volley.players[0].cp = 3;
  volley.players[1].hand = [];
  context.testMatch = plain(volley);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 31);
  hand.click('playCard', 31);
  const volleyPrint = /alt="Printed Volley! effects"/;
  assert.match(match.innerHTML, volleyPrint);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 5);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['hero-1-card-31.webp']);
  match.click('inspect-card', 31);
  assert.equal(element('viewer-image').src, 'hero-1-card-31.webp');
  element('viewer').close();
  context = mount();
  assert.match(match.innerHTML, volleyPrint);
  match.click('roll-request');
  assert.match(match.innerHTML, volleyPrint);
  assert.doesNotMatch(match.innerHTML, /class="die empty"|class="reroll-badge"|data-action="advance-roll"/);
  assert.deepEqual(savedMatch().cardRoll.dice, [3,3,3,3,3]);
  assert.match(match.innerHTML, /data-action="finishCardRoll"/);
  match.click('open-hand', 0);
  hand.click('select-card', 12);
  hand.click('playCard', 12);
  assert.match(match.innerHTML, /Printed Try, Try Again! effects/);
  match.click('pick-card-die', 0);
  match.click('pick-card-die', 2);
  vm.runInContext('Math.random = () => .37;', context);
  match.click('confirm-card-dice');
  assert.deepEqual(savedMatch().cardRoll.dice, [3,3,3,3,3]);
  assert.equal((match.innerHTML.match(/class="reroll-badge"/g) ?? []).length, 2);
  assert.match(match.innerHTML, volleyPrint);
  context = mount();
  assert.match(match.innerHTML, volleyPrint);
  match.click('finishCardRoll');
  assert.doesNotMatch(match.innerHTML, volleyPrint);
  assert.equal(savedMatch().pending.grossDamage, 9);

  const strange = start(engine, [27, 0]);
  strange.stage = 'main1';
  strange.players[0].hand = [19];
  context.testMatch = plain(strange);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const beforeSpellPreview = savedMatch();
  const bookButton = () => match.innerHTML.match(/<div class="hero-permanent-tokens">(<button[^>]*data-action="open-spell-book"[^>]*>[^]*?<\/button>)<\/div>/)?.[1];
  assert.match(bookButton(), /<span>Book of Vishanti<\/span><strong>1 prepared<\/strong>/);
  match.click('open-spell-book', 0);
  assert.equal(element('hero-sheet').open,true);
  assert.match(heroSheetContent.innerHTML,/data-disclosure="spell-book-0" open><summary>Book of Vishanti · 1 prepared/);
  heroSheetContent.click('inspect-card', 27);
  assert.equal(element('viewer-image').src, 'hero-27-card-27.webp');
  assert.deepEqual(savedMatch(), beforeSpellPreview);
  element('viewer').close();
  element('hero-sheet').close();

  match.click('inspect-card', 19);
  assert.equal(element('viewer-image').src, 'hero-27-card-19.webp');
  assert.deepEqual(savedMatch(), beforeSpellPreview);
  element('viewer').close();
  match.click('prepareSpell', 19);
  assert.deepEqual(savedMatch().players[0].spellBook, [...beforeSpellPreview.players[0].spellBook, 19]);
  assert.match(bookButton(), /<strong>2 prepared<\/strong>/);

  strange.stage = 'strangeSpells';
  strange.players[0].hand = [];
  strange.players[0].discard = [20];
  strange.strangeTask = {seat: 0, queue: [{kind: 'prepare', zone: 'discard', left: 1}], resume: 'main1', active: []};
  context.testMatch = plain(strange);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const beforeDiscardPreview = savedMatch();
  match.click('inspect-card', 20);
  assert.equal(element('viewer-image').src, 'hero-27-card-20.webp');
  assert.deepEqual(savedMatch(), beforeDiscardPreview);
  element('viewer').close();
  match.click('strangeChoose');
  assert.deepEqual(savedMatch().players[0].spellBook, [...beforeDiscardPreview.players[0].spellBook, 20]);

  // Flames returns to hand when cast and can be prepared again in Main Phase 2.
  for (const health of [13, 12]) {
    const ultimate = start(engine, [27, 9]);
    Object.assign(ultimate, {rules:'jan2027',stage:'offence',dice:[6,6,6,6,6],attempts:1});
    Object.assign(ultimate.players[0], {deck:[1,2,3,4,5],hand:[]});
    Object.assign(ultimate.players[1], {hp:health,hand:[]});
    context.testMatch = step(engine,ultimate,'declare',{ability:'All-Seeing Eye!'});
    vm.runInContext('state = testMatch; names = heroNames(state); resultId = crypto.randomUUID(); startSeat = 0; render();',context);
    match.click('accept');
    for (let card = 0; card < 5; card++) match.click('strangeChoose',undefined,'data-choice="0"');
    match.click('strangeChoose',undefined,'data-choice="0"');
    match.click('finishStrangeAbility');
    match.click('settle');
    assert.equal(savedMatch().stage,'main');
    assert.equal(savedMatch().players[1].hp,health-11);
    match.click('prepareSpell',27);
    assert.equal(savedMatch().sideDamage.source,'Flames of Faltine');
    context = mount();
    match.click('resolveSideDamage');
    assert.equal(savedMatch().players[1].hp,health-12);
    if (health === 13) {
      assert.equal(savedMatch().stage,'main');
      assert.match(match.innerHTML,/data-action="endMain"/);
      continue;
    }
    assert.equal(savedMatch().stage,'finished');
    assert.equal(savedMatch().uiCapturedResult.outcome,'doctor-strange');
    const result = savedMatch().uiCapturedResult;
    context = mount();
    assert.match(match.innerHTML,/id="action-title">Doctor Strange wins/);
    assert.doesNotMatch(match.innerHTML,/data-action="resolveSideDamage"/);
    assert.equal(savedMatch().log.filter(line => line === 'Artificer takes 1 damage from Flames of Faltine.').length,1);
    assert.equal(vm.runInContext('DTBridge.readOutbox(localStorage).pending',context).filter(
      entry => entry.resultId === result.resultId
    ).length,1);
  }

  const emptyBook = start(engine, [0, 27]);
  emptyBook.players[1].spellBook = [];
  context.testMatch = emptyBook;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(bookButton(), /data-index="1"[^>]*><span>Book of Vishanti<\/span><strong>0 prepared<\/strong>/);
  match.click('open-spell-book', 1);
  assert.match(heroSheetContent.innerHTML,/data-disclosure="spell-book-1" open><summary>Book of Vishanti · 0 prepared<\/summary><div class="controls">No prepared Spells<\/div>/);
  element('hero-sheet').close();

  const divine = start(engine,[10,6]);
  divine.stage = 'main1';
  Object.assign(divine.players[0],{hand:[30],cp:5});
  divine.players[1].hand = [];
  context.testMatch = divine;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  match.click('open-hand',0);
  hand.click('select-card',30);
  assert.doesNotMatch(hand.innerHTML, /Blind Seraph|id="card-choice"/);
  hand.click('playCard',30);
  assert.equal(element('hand-dialog').open,false);
  assert.equal(savedMatch().players[0].cp,5);
  assert.match(match.innerHTML, /Printed Divine Intervention! effects/);
  assert.match(match.innerHTML, /holy-presence.webp[\s\S]*Holy Presence goes to Seraph/);
  const legends = [...match.innerHTML.matchAll(/<legend>([\s\S]*?)<\/legend>/g)].map(([,label])=>label);
  assert.equal(legends.length,3);
  assert.match(legends[0],/blinding-light.webp[\s\S]*Blinding Light/);
  assert.match(legends[1],/flight.webp[\s\S]*2 Flight/);
  assert.match(legends[2],/seraph-cleanse.webp[\s\S]*Cleanse/);
  assert.match(match.innerHTML, /data-action="confirm-card-choice"[^>]*disabled/);
  match.click('pick-card-recipient',0,'data-field="light"');
  match.click('pick-card-recipient',1,'data-field="light"'); // Change recipient before confirming.
  match.click('pick-card-recipient',1,'data-field="flight"');
  match.click('pick-card-recipient',0,'data-field="cleanse"');
  assert.equal(savedMatch().players[1].blindingLight,undefined);
  match.click('confirm-card-choice');
  const given = savedMatch();
  assert.equal(given.players[0].cp,1);
  assert.equal(given.players[0].holyPresence,1);
  assert.equal(given.players[0].cleanse,1);
  assert.equal(given.players[1].blindingLight,true);
  assert.equal(given.players[1].flight,2);
  assert.ok(!given.mainChoice);

  const respondingDivine = start(engine,[10,6]);
  respondingDivine.stage = 'main1';
  Object.assign(respondingDivine.players[0],{hand:[30],cp:5});
  respondingDivine.players[1].hand = [9];
  context.testMatch = respondingDivine;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  match.click('open-hand',0);
  hand.click('select-card',30);
  hand.click('playCard',30);
  match.click('pick-card-recipient',1,'data-field="light"');
  match.click('pick-card-recipient',0,'data-field="flight"');
  match.click('pick-card-recipient',1,'data-field="cleanse"');
  match.click('confirm-card-choice');
  assert.equal(savedMatch().mainAction.id,30);
  context = mount();
  assert.equal(savedMatch().players[0].cp,1);
  match.click('finishMainCard');
  assert.ok(!savedMatch().mainChoice);
  assert.equal(savedMatch().players[0].flight,2);
  assert.equal(savedMatch().players[1].cleanse,1);

  const statusChoiceGroups = () => [...arenaMarkup().matchAll(/<fieldset class="hero-choice-group" data-player="([01])">\s*<legend>([^<]+)<\/legend>([\s\S]*?)<\/fieldset>/g)];
  uiScenario = showUiScenario([0,0],'main1');
  Object.assign(uiScenario.players[0],{hand:[2],cp:5});
  uiScenario.players[1].evasive = 2;
  redrawUiScenario();
  match.click('open-hand',0);
  hand.click('select-card',2);
  hand.click('playCard',2);
  let groups = statusChoiceGroups();
  assert.deepEqual(groups.map(([,seat,name])=>[seat,name]),[['0','Barbarian (P1)'],['1','Barbarian (P2)']]);
  assert.match(groups[0][3],/No status effects[\s\S]*Remove all status effects from Barbarian \(P1\)/);
  assert.match(groups[1][3],/evasive\.webp[\s\S]*Evasive ×2[\s\S]*Remove all status effects from Barbarian \(P2\)/);
  match.click('confirm-card-choice',undefined,'data-choice="0"');
  assert.equal(savedMatch().players[1].evasive,2);
  assert.equal(savedMatch().players[0].discard.at(-1),2);

  uiScenario = showUiScenario([0,1],'main1');
  Object.assign(uiScenario.players[0],{hand:[4],cp:5,poison:1});
  uiScenario.players[1].poison = 2;
  redrawUiScenario();
  match.click('open-hand',0);
  hand.click('select-card',4);
  hand.click('playCard',4);
  groups = statusChoiceGroups();
  assert.deepEqual(groups.map(([,seat,name])=>[seat,name]),[['0','Barbarian'],['1','Moon Elf']]);
  assert.match(groups[0][3],/aria-label="Barbarian · Poison"/);
  assert.match(groups[1][3],/aria-label="Moon Elf · Poison"/);
  match.click('confirm-card-choice',undefined,'data-choice="1"');
  assert.equal(savedMatch().players[0].poison,1);
  assert.equal(savedMatch().players[1].poison,1);

  uiScenario = showUiScenario([0,1],'main1',{mainChoice:{seat:0,id:1}});
  uiScenario.players[0].evasive = 1;
  uiScenario.players[1].poison = 1;
  redrawUiScenario();
  groups = statusChoiceGroups();
  assert.match(groups[0][3],/Evasive → Moon Elf/);
  assert.match(groups[1][3],/Poison → Barbarian/);
  match.click('resolveMainChoice',undefined,'data-choice="1"');
  assert.equal(savedMatch().players[0].poison,1);
  assert.equal(savedMatch().players[1].poison,0);

  const protectCard = start(engine,[14,0]);
  protectCard.stage = 'main1';
  Object.assign(protectCard.players[0],{hand:[28],cp:5});
  protectCard.players[1].hand = [];
  context.testMatch = protectCard;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  match.click('open-hand',0);
  hand.click('select-card',28);
  hand.click('playCard',28);
  assert.match(match.innerHTML, /<legend>[\s\S]*tactician-protect.webp/);
  match.click('confirm-card-choice',undefined,'data-choice="1"');
  assert.equal(savedMatch().players[1].protect,true);

  const smokeCard = start(engine,[6,0]);
  smokeCard.stage = 'main1';
  Object.assign(smokeCard.players[0],{hand:[30,9,3],cp:5});
  smokeCard.players[1].hand = [];
  context.testMatch = smokeCard;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  match.click('open-hand',0);
  hand.click('select-card',30);
  hand.click('playCard',30);
  assert.match(match.innerHTML, /smoke-bomb.webp[\s\S]*Card to discard/);
  const discardRows = match.innerHTML.match(/<div class="card-option"><button[^>]*data-field="discard"[^>]*>[^<]+<\/button><button[^>]*data-action="inspect-card"[^>]*>View<\/button><\/div>/g);
  assert.equal(discardRows.length,2);
  match.click('inspect-card',3,'data-seat="0"');
  assert.equal(element('viewer').open,true);
  assert.equal(element('viewer-image').src,'card-3.webp');
  element('viewer').close();
  match.click('pick-card-recipient',1,'data-field="target"');
  match.click('pick-card-recipient',9,'data-field="discard"');
  match.click('cancel-card-choice');
  assert.ok(hand.innerHTML.includes('Smoke Offering!'));
  assert.equal(element('hand-dialog').open,true);
  assert.equal(savedMatch().players[0].cp,5);
  assert.deepEqual(savedMatch().players[0].hand,[30,9,3]);
  assert.deepEqual(savedMatch().players[0].discard,[]);
  hand.click('playCard',30);
  assert.doesNotMatch(match.innerHTML, /data-action="pick-card-recipient"[^>]*aria-pressed="true"/);
  match.click('pick-card-recipient',1,'data-field="target"');
  match.click('pick-card-recipient',9,'data-field="discard"');
  match.click('confirm-card-choice');
  assert.equal(savedMatch().players[1].smoke,true);
  assert.deepEqual(savedMatch().players[0].discard,[30,9]);

  const boneArmor = (undead) => {
    const matchState = showUiScenario([0,17],'damage', {
      pending:{name:'Smack',attack:true,grossDamage:7,damage:7,returnDamage:0},
      response:{seat:1,january:'damage',action:{type:'settle'}}
    });
    Object.assign(matchState.players[1],{hand:[30],cp:3,undead});
    redrawUiScenario();
    match.click('open-hand',1);
    hand.click('select-card',30);
    hand.click('playCard',30);
  };
  const pickUndead = (kind, amount) => match.activate('change', {
    target:{closest:selector=>selector==='select[data-bone-armor]'
      ?{dataset:{boneArmor:kind},value:String(amount)}:null}
  });
  const undeadMenu = kind => arenaMarkup().match(new RegExp(`<select data-bone-armor="${kind}"[^>]*>(.*?)</select>`))?.[1];
  boneArmor({warrior:3,mage:1,golem:1});
  assert.equal((arenaMarkup().match(/<select data-bone-armor=/g)??[]).length,3);
  assert.match(arenaMarkup(),/warrior\.webp[^]*mage\.webp[^]*golem\.webp/);
  assert.equal((arenaMarkup().match(/data-action="confirm-card-choice"/g)??[]).length,1);
  pickUndead('warrior',2);
  assert.match(undeadMenu('mage'),/value="1"[^>]*disabled/);
  pickUndead('mage',1);
  assert.match(arenaMarkup(),/Prevent 4 damage/);
  assert.equal(savedMatch().players[1].cp,3);
  match.click('cancel-card-choice');
  assert.equal(element('hand-dialog').open,true);
  assert.deepEqual(savedMatch().players[1].undead,{warrior:3,mage:1,golem:1});
  assert.deepEqual(savedMatch().players[1].hand,[30]);
  hand.click('playCard',30);
  assert.match(arenaMarkup(),/Prevent 0 damage/);
  pickUndead('mage',1);
  pickUndead('golem',1);
  assert.match(undeadMenu('warrior'),/value="2"[^>]*disabled/);
  match.click('confirm-card-choice');
  assert.equal(savedMatch().pending.prevention,4);
  assert.equal(savedMatch().pending.damage,3);
  assert.deepEqual(savedMatch().players[1].undead,{warrior:3,mage:0,golem:0});
  assert.equal(savedMatch().players[1].cp,2);
  assert.deepEqual(savedMatch().players[1].discard,[30]);

  boneArmor({warrior:2});
  assert.equal(undeadMenu('mage'),undefined);
  pickUndead('warrior',2);
  match.click('confirm-card-choice');
  assert.equal(savedMatch().pending.prevention,4);
  assert.deepEqual(savedMatch().players[1].undead,{warrior:0});

  boneArmor({});
  assert.doesNotMatch(arenaMarkup(),/<select data-bone-armor=/);
  assert.match(arenaMarkup(),/Play without removing Undead/);
  match.click('confirm-card-choice');
  assert.equal(savedMatch().pending.prevention,0);
  assert.deepEqual(savedMatch().players[1].discard,[30]);

  const chooseSpirit = (kind,amount,type='select-one') => match.activate('change',{
    target:{closest:selector=>selector==='[data-spirit-amount]'
      ?{dataset:{spiritAmount:kind},value:String(amount),type}:null}
  });
  const spendCard = (heroes,id,stage='main1',seat=0,player={},extra={}) => {
    const view=showUiScenario(heroes,stage,extra);
    Object.assign(view.players[seat],{cp:10,hand:[id],...player});
    redrawUiScenario();
    match.click('open-hand',seat);
    hand.click('select-card',id);
    hand.click('playCard',id);
  };
  spendCard([7,0],27,'main1',0,{seedling:3,sapling:2,dryad:1});
  assert.equal((arenaMarkup().match(/data-spirit-amount=/g)??[]).length,3);
  chooseSpirit('seedling',2);
  chooseSpirit('dryad',1);
  assert.match(arenaMarkup(),/Gain 3 CP and choose who gains Wellspring/);
  assert.match(arenaMarkup(),/data-spirit-amount="sapling"[^>]*>[^]*?<option value="1"[^>]*disabled/);
  chooseSpirit('sapling',1);
  assert.match(arenaMarkup(),/Gain 3 CP and choose who gains Wellspring/);
  assert.equal(savedMatch().players[0].seedling,3);
  assert.deepEqual(savedMatch().players[0].hand,[27]);
  match.click('confirm-card-choice');
  assert.equal(savedMatch().players[0].seedling,1);
  assert.equal(savedMatch().players[0].dryad,0);
  assert.equal(savedMatch().players[0].sapling,2);
  assert.equal(savedMatch().players[0].cp,13);
  assert.equal(savedMatch().stage,'harvestWells');

  spendCard([2,0],29,'main1',0,{masteryCap:7,fireMastery:0});
  assert.equal((arenaMarkup().match(/name="effect-amount-0-confirm-card-choice"/g)??[]).length,7);
  assert.match(arenaMarkup(),/data-amount="6" data-choice="6"[^>]*>[^]*?Spend 6 extra CP · gain 7 Fire Mastery/);
  match.click('confirm-card-choice',undefined,'data-amount="6"');
  assert.equal(savedMatch().players[0].fireMastery,7);
  assert.equal(savedMatch().players[0].cp,4);

  for (const [hero,id,player,preview] of [
    [11,29,{bloodPower:2},'Spend 2 Blood Power · gain 4 CP'],
    [26,27,{},'Spend 3 CP · gain 3 Cosmic Flare'],
    [28,28,{},'Spend 2 additional CP · gain 2 Illusions'],
    [42,32,{},'Pay 2 additional CP · gain 2 Strengths instead'],
    [18,26,{werewolf:true},'Spend 2 extra CP to inflict 2 Prey'],
    [18,30,{},'Take 3 damage · gain 3 CP'],
    [8,33,{},'Draw 3 and take 4 damage']
  ]) {
    spendCard([hero,0],id,'main1',0,player);
    assert.match(arenaMarkup(),/data-effect-quantity/);
    assert.ok(arenaMarkup().includes(preview),preview);
    assert.deepEqual(savedMatch().players[0].hand,[id]);
    match.click('cancel-card-choice');
    element('hand-dialog').close();
  }

  const pendingSpend = {name:'Smack',attack:true,damage:7,grossDamage:7,returnDamage:0,incomingStatus:[],priorStatus:{}};
  const damageResponse = {pending:pendingSpend,response:{seat:1,january:'damage',action:{type:'settle'}}};
  for (const [heroes,id,player,preview] of [
    [[0,9],27,{synth:1},'Spend 1 Synth · prevent 3 damage'],
    [[0,26],31,{radiance:2},'Discard 2 Radiance · prevent 6 damage']
  ]) {
    spendCard(heroes,id,'damage',1,player,damageResponse);
    assert.match(arenaMarkup(),/data-effect-quantity/);
    assert.ok(arenaMarkup().includes(preview),preview);
    match.click('confirm-card-choice',undefined,'data-choice="1"');
    assert.equal(savedMatch().pending.prevention,id===27?3:6);
  }
  spendCard([16,0],30,'defenceResponse',0,{}, {pending:pendingSpend,defenceDice:[1,2,3]});
  assert.match(arenaMarkup(),/Spend 3 CP · gain 3 Grim Pursuit/);
  match.click('confirm-card-choice',undefined,'data-amount="3"');
  assert.equal(savedMatch().players[0].grim,3);

  uiScenario=showUiScenario([35,0],'damage',{pending:pendingSpend});
  Object.assign(uiScenario.players[0],{darkPhoenix:true,flameBlast:3});
  redrawUiScenario();
  assert.match(arenaMarkup(),/value="1" checked/);
  assert.match(arenaMarkup(),/data-amount="3" data-choice="1" data-effect-commit hidden/);
  match.click('spendFlameBlast',undefined,'data-amount="3"');
  assert.equal(savedMatch().players[0].flameBlast,0);
  assert.equal(savedMatch().pending.grossDamage,11);

  uiScenario=showUiScenario([8,0],'pirateChoice',{pirateChoice:{seat:0,kind:'remove',resume:'main1'}});
  uiScenario.players[0].pirateCoins=[5,0];
  redrawUiScenario();
  assert.equal((arenaMarkup().match(/name="effect-amount-0-resolvePirateChoice"/g)??[]).length,6);
  assert.match(arenaMarkup(),/Remove 4 Doubloons · 1 remaining/);
  match.click('resolvePirateChoice',undefined,'data-amount="4"');
  assert.deepEqual(savedMatch().players[0].pirateCoins,[1,0]);

  uiScenario=showUiScenario([34,0],'iceChoices',{iceTask:{seat:0,queue:[{kind:'transfer'}],resume:'main1'}});
  uiScenario.players[0].freezer={shards:5,glide:true};
  redrawUiScenario();
  assert.match(arenaMarkup(),/Transfer 4 Ice Shards to your board · board 4\/5 · Freezer 1\/5/);
  match.click('iceTransfer',undefined,'data-amount="4"');
  assert.equal(savedMatch().players[0].iceShard,4);
  assert.equal(savedMatch().players[0].freezer.shards,1);
  match.click('iceTransfer',undefined,'data-choice="1"');
  assert.equal(savedMatch().players[0].glide,true);

  uiScenario = showUiScenario([0,22],'discard');
  redrawUiScenario();
  assert.match(match.innerHTML,/data-action="open-forge" class="hero-resource-summary" data-index="1" aria-label="The Forge · Gold Ore 0 · Diamond Ore 0 · Ultimanium Ore 0"/);
  uiScenario.players[1].forgeOre = [19,22,29,34];
  redrawUiScenario();
  assert.match(match.innerHTML,/aria-label="The Forge · Gold Ore 2 · Diamond Ore 1 · Ultimanium Ore 1"/);
  assert.equal((match.innerHTML.match(/data-action="open-forge"/g)??[]).length,1);
  match.click('open-forge',1);
  assert.equal(element('hero-sheet').open,true);
  assert.match(heroSheetContent.innerHTML,/data-disclosure="forge-1" open><summary>The Forge · 4 Ore/);
  heroSheetContent.click('inspect-card',28);
  assert.equal(element('viewer-image').src,'hero-22-card-28.webp');
  element('viewer').close();
  element('hero-sheet').close();

  smokeCard.stage = 'choice';
  smokeCard.pending = {name:'Smoke Screen',ninjaTarget:true,ninjaTokens:2};
  context.testMatch = smokeCard;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.equal((match.innerHTML.match(/data-action="chooseEffect"[^>]*><span class="token-choice"><img[^>]*smoke-bomb.webp[^>]*><img[^>]*ninjutsu.webp/g) ?? []).length,2);

  const ninjaAttack = start(engine,[6,0]);
  Object.assign(ninjaAttack,{stage:'offence',dice:[1,1,1,2,4],attempts:1});
  Object.assign(ninjaAttack.players[0],{hand:[],ninjutsu:1});
  Object.assign(ninjaAttack.players[1],{hand:[],cleanse:1});
  const declaredSlash = step(engine,ninjaAttack,'declare',{ability:'Slash'});
  context.testMatch = step(engine,step(engine,declaredSlash,'accept'),'resolveTarget');
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .99; render();',context);
  match.click('ninjutsu');
  if (savedMatch().uiRollRequest) {
    match.click('roll-request');
    if (savedMatch().uiRollRequest) match.click('advance-roll');
  }
  assert.equal(savedMatch().effectDie,6);
  match.click('resolveNinjutsu');
  const icons = markup => Array.from((markup ?? '').matchAll(/<img[^>]*src="([^"]+)"/g),([,src])=>src);
  const delayedChoice = arenaMarkup().match(/<button[^>]*data-action="chooseNinjutsu"[^>]*data-status="delayedPoison"[^>]*>[^]*?<\/button>/)?.[0];
  assert.deepEqual(icons(delayedChoice),['ninjutsu.webp','delayed-poison.webp']);
  match.click('chooseNinjutsu',undefined,'data-status="delayedPoison"');
  assert.equal(savedMatch().players[1].delayedPoison,1);
  assert.match(match.innerHTML,/aria-label="Delayed Poison ×1"[^>]*><img[^>]*src="delayed-poison\.webp"/);
  match.click('inspect-token',undefined,'aria-label="Delayed Poison ×1"');
  assert.deepEqual(icons(element('token-info-icon').innerHTML),['delayed-poison.webp']);
  element('token-info').close();
  const cleansePoison = arenaMarkup().match(/<button[^>]*data-action="useCleanse"[^>]*data-status="delayedPoison"[^>]*>[^]*?<\/button>/)?.[0];
  assert.deepEqual(icons(cleansePoison),['delayed-poison.webp']);

  uiScenario = showUiScenario([0,6],'turnEnd');
  Object.assign(uiScenario.players[0],{delayedPoison:1,hex:true});
  redrawUiScenario();
  const endPoison = arenaMarkup().match(/<button[^>]*data-action="chooseTurnEndEffect"[^>]*data-status="delayedPoison"[^>]*>[^]*?<\/button>/)?.[0];
  assert.deepEqual(icons(endPoison),['delayed-poison.webp']);
  assert.deepEqual(icons(vm.runInContext(`tokenButtonLabel('example','Delayed Poison and Poison','',0)`,context)).sort(),
    ['delayed-poison.webp','poison.webp']);

  const crowsNest = start(engine,[8,0]);
  crowsNest.stage = 'main1';
  crowsNest.cardRoll = {seat:0,id:24,dice:[6]};
  crowsNest.players[1].hand = [9,3];
  context.testMatch = crowsNest;
  const discardedName = vm.runInContext('seatCard(testMatch,1,3).name',context);
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .99; render();',context);
  match.click('finishCardRoll');
  assert.deepEqual(savedMatch().players[1].hand,[9]);
  assert.deepEqual(savedMatch().players[1].discard,[3]);
  assert.equal(savedMatch().log[0],`Crow’s Nest! · Barbarian randomly discards ${discardedName}.`);
  assert.ok(match.innerHTML.includes(`<p role="status">${savedMatch().log[0]}</p>`));

  for (const [testMode,choice] of [[false,0],[false,1],[true,1]]) {
    const yoHo = start(engine,[0,8],1);
    yoHo.stage='main1';
    yoHo.players[0].hand=[];
    Object.assign(yoHo.players[1],{hand:[19],cp:2});
    context.testMatch=yoHo;
    vm.runInContext(`state=testMatch; names=heroNames(state); Math.random=()=>.55;
      testToggle.checked=${testMode}; render();`,context);
    match.click('open-hand',1);
    hand.click('select-card',19);
    hand.click('playCard',19);
    match.click('resolvePirateChoice',undefined,`data-choice="${choice}"`);
    if (choice===1) {
      const assertYoHoReference = () => {
        assert.match(match.innerHTML,/aria-label="Card roll effects"[\s\S]*data-seat="1" data-card="19" alt="Printed Yo Ho! effects"/);
        assert.equal(match.abilityScans.find(scan=>scan.dataset.card==='19')?.src,'hero-8-card-19.webp');
      };
      assertYoHoReference();
      if (testMode) {
        match.click('test-die-slot',0);
        assert.match(match.innerHTML,/data-action="test-die-face"[^>]*data-index="4"[^>]*aria-label="4 Life"/);
        match.click('test-die-face',4);
        match.click('test-dice-confirm');
      } else {
        assert.match(match.innerHTML,/aria-label="Unrolled dice"/);
        match.click('roll-request');
      }
      assertYoHoReference();
      assert.match(match.innerHTML,/alt="4 Life"/);
      context=mount();
      assertYoHoReference();
      match.click('advance-roll');
      assert.ok(savedMatch().players[0].wither);
    } else {
      assert.equal(savedMatch().uiRollRequest,undefined);
      assert.ok(!savedMatch().players[0].wither);
    }
    assert.ok(savedMatch().players[0].powderKeg);
  }

  // Ransom targets one die in an existing roll. No separate unrolled or
  // acknowledgement panel should appear; test mode also retains the whole pool.
  for(const rules of ['classic','jan2027'])for(const [cp,pay,testMode] of [[3,true,false],[3,false,false],[0,false,false],[3,false,true]]){
    const ransom=start(engine,[0,8]);
    Object.assign(ransom,{rules,stage:'offence',attempts:1,dice:[1,2,3,4,5],held:[true,false,true,false,false]});
    Object.assign(ransom.players[0],{hand:[],cp});
    Object.assign(ransom.players[1],{hand:[29],cp:4});
    // Use a declared ability so the January timing window is real.
    context.testMatch=step(engine,ransom,'declare',{ability:'Smack'});
    vm.runInContext(`state=testMatch; names=heroNames(state); testToggle.checked=${testMode}; Math.random=()=>.37; render();`,context);
    if(rules==='jan2027'){
      match.click('accept');
      assert.equal(savedMatch().response?.seat,1);
    }
    match.click('open-hand',1);
    hand.click('select-card',29);
    hand.click('playCard',29);
    match.click('pick-card-die',2);
    match.click('confirm-card-dice');
    assert.equal(savedMatch().pirateChoice?.kind,'ransom');
    assert.equal(savedMatch().pirateChoice?.index,2);
    const decisionDice=()=> (arenaMarkup().split('<div class="decision-actions">')[1].split('<details class="action-log"')[0].match(/class="die(?: |")/g)??[]).length;
    assert.equal(decisionDice(),5,'Ransom should show the existing five offensive dice');
    assert.match(arenaMarkup(),/id="action-title">Ransom!<\/h2>/);
    assert.match(arenaMarkup(),/data-action="resolvePirateChoice"[^>]*>Reroll die 3/);
    assert.equal(savedMatch().players[1].cp,3,'Ransom card cost paid once');
    assert.equal(savedMatch().uiRollRequest,undefined);
    const chosen=cp>=2&&!pay?1:0;
    context.ransomRollCalls=0;
    vm.runInContext('Math.random=()=>{ransomRollCalls++;return .99;}',context);
    match.click('resolvePirateChoice',undefined,`data-choice="${chosen}"`);
    if(testMode){
      assert.equal(decisionDice(),5,'Test-mode roll picker retains the full original pool');
      assert.equal((arenaMarkup().match(/data-action="test-die-slot"/g)??[]).length,1,'Only the target can be edited');
      match.click('test-die-slot',0);
      match.click('test-die-face',6);
      match.click('test-dice-confirm');
      assert.equal(context.ransomRollCalls,0,'No random die when test face explicitly set');
      vm.runInContext('testToggle.checked=false;',context);
    }else assert.equal(context.ransomRollCalls,pay?0:1);
    assert.deepEqual(savedMatch().dice,pay?[1,2,3,4,5]:[1,2,6,4,5]);
    assert.equal(savedMatch().players[0].cp,pay?cp-2:cp);
    assert.equal(savedMatch().players[1].cp,pay?5:3);
    assert.deepEqual(savedMatch().players[1].discard,[29]);
    assert.equal(savedMatch().attempts,1);
    assert.deepEqual(savedMatch().held,[true,false,true,false,false]);
    assert.ok(!savedMatch().pirateChoice);
    assert.equal(savedMatch().uiRollRequest,undefined);
    assert.doesNotMatch(arenaMarkup(),/data-action="roll-request"|data-action="advance-roll"/);
    assert.equal(decisionDice(),5,'Directly resume the existing offensive roll');
    if(!pay){
      assert.equal(savedMatch().stage,'offence');
      assert.match(arenaMarkup(),/aria-label="Die 3, 6 [^"]+, rerolled/);
      assert.equal((arenaMarkup().match(/class="reroll-badge"/g)??[]).length,1);
    }
  }

  // Upgrade safely from the older separate-roll screens, including a
  // completed reroll awaiting its obsolete Continue button.
  {
    const ransom=start(engine,[0,8]);
    Object.assign(ransom,{rules:'classic',stage:'offence',attempts:1,dice:[1,2,3,4,5],held:Array(5).fill(false)});
    Object.assign(ransom.players[0],{hand:[],cp:0});
    Object.assign(ransom.players[1],{hand:[29],cp:4});
    const choices=engine.cardChoices(ransom,1,29);
    const choice=choices.findIndex(c=>c.i===2);
    assert.ok(choice>=0);
    const pending=step(engine,ransom,'playCard',{seat:1,id:29,choice});
    assert.equal(pending.pirateChoice?.kind,'ransom');
    const older={action:{type:'resolvePirateChoice',choice:0},rollType:'resolvePirateChoice',description:'Reroll die 3',count:1,randomPrefix:[]};
    storage.set('dice-throne-card-pilot-v2',JSON.stringify({...pending,uiRollRequest:older}));
    context=mount();
    assert.equal(savedMatch().uiRollRequest,undefined);
    assert.equal(savedMatch().pirateChoice.kind,'ransom');
    assert.match(arenaMarkup(),/data-action="resolvePirateChoice"[^>]*>Reroll die 3/);
    assert.deepEqual(savedMatch().dice,[1,2,3,4,5]);
    const next=step(engine,pending,'resolvePirateChoice',{choice:0},()=>6);
    storage.set('dice-throne-card-pilot-v2',JSON.stringify({...pending,uiRollRequest:{...older,next,reveal:[{dice:[6],seat:0,rerolled:[0]}]}}));
    context=mount();
    assert.equal(savedMatch().uiRollRequest,undefined);
    assert.deepEqual(savedMatch().dice,[1,2,6,4,5]);
    assert.equal(savedMatch().players[1].cp,3);
    assert.equal(savedMatch().players[1].discard.filter(id=>id===29).length,1);
    assert.equal((arenaMarkup().match(/class="reroll-badge"/g)??[]).length,1);
    assert.doesNotMatch(arenaMarkup(),/data-action="advance-roll"|data-action="roll-request"/);
  }

  // Jinx/Jinx II use the same original effect tray throughout every Crown
  // batch. Both dice roll in one operation; resolved slots are display-only.
  for(const rules of ['classic','jan2027'])for(const up of [false,true])for(const testMode of [false,true]){
    let jinx=start(engine,[29,0]);
    Object.assign(jinx,{rules,stage:'offence',attempts:1,dice:[1,2,4,4,5],held:Array(5).fill(false)});
    jinx.players.forEach(player=>player.hand=[]);
    if(up)jinx.players[0].upgrades.Jinx=20;
    jinx=step(engine,jinx,'declare',{ability:'Jinx'});
    jinx=step(engine,jinx,'accept');
    assert.equal(jinx.stage,'effect');
    jinx=step(engine,jinx,'rollEffect',{},()=>6);
    assert.equal(jinx.stage,'effectResponse');
    context.testMatch=jinx;
    vm.runInContext(`state=testMatch; names=heroNames(state); testToggle.checked=${testMode}; render();`,context);
    const diceMarkup=()=>arenaMarkup().split('<div class="decision-actions">')[1].split('<details class="action-log"')[0];
    const countDice=()=> (diceMarkup().match(/class="die(?: |")/g)??[]).length;
    const countNew=()=> (diceMarkup().match(/class="reroll-badge"/g)??[]).length;
    const title=up?'Jinx II':'Jinx';
    const assertTray=()=>{assert.equal(countDice(),2);assert.match(arenaMarkup(),new RegExp('id="action-title">(?:<[^>]+>)*'+title));assert.doesNotMatch(arenaMarkup(),/data-action="advance-roll"|data-action="roll-request"/);};
    assertTray();
    context.jinxRollCalls=0;context.jinxFaces=up?[2,6]:[2];
    vm.runInContext('Math.random=()=>{jinxRollCalls++;return ((jinxFaces.shift()??1)-.5)/6;}',context);
    match.click('resolveEffect');
    if(testMode){
      assertTray();
      assert.equal((diceMarkup().match(/data-action="test-die-slot"/g)??[]).length,up?2:1);
      match.click('test-die-slot',0);match.click('test-die-face',2);
      if(up){match.click('test-die-slot',1);match.click('test-die-face',6);}
      match.click('test-dice-confirm');
      assert.equal(context.jinxRollCalls,0);
    }else assert.equal(context.jinxRollCalls,up?2:1);
    assertTray();
    assert.equal(countNew(),up?2:1);
    assert.deepEqual(savedMatch().scarletJinx.dice,up?[2,6]:[2]);
    assert.equal(savedMatch().pending.damage,up?8:7);
    assert.equal(savedMatch().uiRollRequest,undefined);
    if(!up)assert.match(diceMarkup(),/Die 2, 6 Crown, resolved/);
    if(up){
      context.jinxRollCalls=0;context.jinxFaces=[4];
      match.click('resolveScarletJinx');
      if(testMode){assertTray();assert.equal((diceMarkup().match(/data-action="test-die-slot"/g)??[]).length,1);assert.match(diceMarkup(),/Die 2, choose face/);match.click('test-die-slot',0);match.click('test-die-face',4);match.click('test-dice-confirm');}
      assert.equal(context.jinxRollCalls,testMode?0:1);
      assertTray();assert.equal(countNew(),1);
      assert.match(diceMarkup(),/Die 1, 2 Warp, resolved/);
      assert.match(diceMarkup(),/Die 2, 4 Chaos, rerolled/);
      assert.deepEqual(savedMatch().scarletJinx.dice,[4]);
    }
    match.click('resolveScarletJinx');
    assert.equal(savedMatch().stage,'scarletAbility');
    assert.equal(savedMatch().pending.damage,up?11:9);
    assert.equal(savedMatch().players[0].probabilityManipulation,up?1:0);
    assertTray();assert.equal(countNew(),0);assert.equal((diceMarkup().match(/, resolved"/g)??[]).length,2);
    match.click('finishScarletAbility');
    assert.notEqual(savedMatch().stage,'scarletAbility');
    vm.runInContext('testToggle.checked=false;',context);
  }

  {
    let jinx=start(engine,[29,0]);
    Object.assign(jinx,{rules:'jan2027',stage:'offence',attempts:1,dice:[1,2,4,4,5],held:Array(5).fill(false)});
    jinx.players.forEach(player=>player.hand=[]);
    jinx.players[0].upgrades.Jinx=20;
    jinx=step(engine,jinx,'declare',{ability:'Jinx'});
    jinx=step(engine,jinx,'accept');
    jinx=step(engine,jinx,'rollEffect',{},()=>6);
    Object.assign(jinx.players[1],{hand:[8],cp:3});
    context.testMatch=jinx;
    vm.runInContext('state=testMatch; names=heroNames(state); testToggle.checked=false; render();',context);
    match.click('resolveEffect');assert.equal(savedMatch().response?.january,'dice');
    assert.deepEqual(savedMatch().pending.effectDice,[6,6]);
    context.jinxFaces=[2,6];vm.runInContext('Math.random=()=>((jinxFaces.shift()??1)-.5)/6;',context);
    match.click('passResponse');assert.deepEqual(savedMatch().scarletJinx.dice,[2,6]);
    assert.doesNotMatch(arenaMarkup(),/data-action="advance-roll"|data-action="roll-request"/);
    match.click('resolveScarletJinx');assert.equal(savedMatch().response?.january,'dice');
    assert.match(arenaMarkup(),/id="action-title">(?:<[^>]+>)*Jinx II/);
    context.jinxFaces=[4];match.click('passResponse');assert.deepEqual(savedMatch().scarletJinx.dice,[4]);
    assert.match(arenaMarkup(),/Die 1, 2 Warp, resolved/);
    assert.match(arenaMarkup(),/Die 2, 4 Chaos, rerolled/);
    assert.doesNotMatch(arenaMarkup(),/data-action="advance-roll"|data-action="roll-request"/);
    // Recover an unresolved pre-0.53.131 prompt, then an already-rolled one.
    const before={...jinx,players:jinx.players.map(p=>({...p,hand:[]}))};
    const older={action:{type:'resolveEffect'},rollType:'resolveEffect',description:'Resolve effect roll',count:1,randomPrefix:[]};
    storage.set('dice-throne-card-pilot-v2',JSON.stringify({...before,uiRollRequest:older}));
    context=mount();
    assert.deepEqual(savedMatch().pending.effectDice,[6,6]);
    assert.equal(savedMatch().uiRollRequest,undefined);
    assert.match(arenaMarkup(),/data-action="resolveEffect"/);
    const next=step(engine,before,'resolveEffect',{},()=>2);
    next.scarletJinx={seat:0,left:2,dice:[2]};
    storage.set('dice-throne-card-pilot-v2',JSON.stringify({...before,uiRollRequest:{...older,next,reveal:[{dice:[2],seat:0}]}}));
    context=mount();
    assert.equal(savedMatch().uiRollRequest,undefined);
    assert.deepEqual(savedMatch().scarletJinx.dice,[2]);
    assert.equal(savedMatch().scarletJinx.left,2);
    assert.equal(savedMatch().pending.damage,8);
    assert.doesNotMatch(arenaMarkup(),/data-action="advance-roll"|data-action="roll-request"/);
  }

  const companions = start(engine,[15,9]);
  companions.stage = 'main1';
  companions.players[1].bots.healbot = 2;
  context.testMatch = companions;
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .37; render();',context);
  assert.match(match.innerHTML, /status-hero-0-nyra" hidden>1\/1 · Active · 5\/7 Health/);
  assert.match(match.innerHTML, /data-disclosure="hero-0" open>\s*<summary>Hero details<\/summary>/);
  const heroDisclosure = () => match.querySelectorAll('details[data-disclosure]').find(detail=>detail.dataset.disclosure==='hero-0');
  heroDisclosure().open = false;
  vm.runInContext('state.players[0].burn = true; render();',context);
  assert.match(match.innerHTML, /data-disclosure="hero-0" open>\s*<summary>Hero details<\/summary>/);
  assert.equal(heroDisclosure().open,false);
  heroDisclosure().open = true;
  vm.runInContext('render()',context);
  assert.equal(heroDisclosure().open,true);
  const tokenCss = fs.readFileSync(path.join(docs,'match-ui.css'),'utf8');
  assert.match(tokenCss, /\.large-token-icon img\s*\{[^}]*width: 100%[^}]*height: 100%/);
  assert.doesNotMatch(tokenCss, /\.large-token-icon img\.companion-art/);
  assert.match(tokenCss, /\.token-help \.token-note\s*\{[^}]*position: absolute[^}]*pointer-events: none/);
  assert.match(tokenCss, /#token-info p\s*\{[^}]*text-align: center/);
  assert.doesNotMatch(tokenCss, /\.token-help:focus-within/);
  desktop.matches = true;
  match.click('inspect-token',0,'aria-describedby="status-hero-0-nyra"');
  assert.equal(element('token-info').open,true);
  assert.equal(element('token-info-stack').textContent,'1/1');
  element('token-info').close();
  desktop.matches = false;
  assert.match(match.innerHTML, /status-hero-1-healbot" hidden>1\/1 · Costs 1 Synth to activate/);
  match.click('inspect-token',0,'aria-label="Nyra, Active');
  assert.match(element('token-info-icon').innerHTML,/nyra-art" src="nyra-active.webp"/);
  assert.equal(element('token-info-note').textContent,'Active · 5/7 Health');
  element('token-info').close();
  vm.runInContext('state.players[0].nyra = {hp:2,downed:true}; render();',context);
  match.click('inspect-token',0,'aria-label="Nyra, Downed');
  assert.match(element('token-info-icon').innerHTML,/nyra-art" src="nyra-downed.webp"/);
  assert.equal(element('token-info-note').textContent,'Downed · 2/7 Health');
  element('token-info').close();
  match.click('inspect-token',undefined,'aria-label="Advanced Heal Bot"');
  assert.match(element('token-info-icon').innerHTML,/healbot-2" src="advanced-heal.webp"/);
  assert.match(element('token-info-note').textContent,/Wrench/);
  element('token-info').close();

  const tokenMatch = start(engine, [0, 1]);
  tokenMatch.stage = 'main1';
  Object.assign(tokenMatch.players[0], {hand: [7], cp: 3});
  Object.assign(tokenMatch.players[1], {hand: [], burn: 1, phoenixBurn: true, evasive: 1, delayedPoison: 1, poison: 1});
  context.testMatch = plain(tokenMatch);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 7);
  assert.doesNotMatch(hand.innerHTML, /name="card-choice"|id="card-choice"/);
  hand.click('playCard',7);
  assert.match(match.innerHTML, /Printed Buh, Bye! effects/);
  const [moonElfChoices] = statusChoiceGroups();
  assert.equal(moonElfChoices[2],'Moon Elf');
  assert.match(moonElfChoices[3], /src="burn.webp"[^>]*><span>Burn/);
  assert.deepEqual(icons(moonElfChoices[3].match(/<button[^>]*aria-label="Moon Elf · Phoenix Burn"[^>]*>[^]*?<\/button>/)?.[0]),['phoenix-burn.webp']);
  assert.match(moonElfChoices[3], /src="evasive.webp"[^>]*><span>Evasive/);
  assert.deepEqual(icons(moonElfChoices[3].match(/<button[^>]*aria-label="Moon Elf · Delayed Poison"[^>]*>[^]*?<\/button>/)?.[0]),['delayed-poison.webp']);
  assert.deepEqual(icons(moonElfChoices[3].match(/<button[^>]*aria-label="Moon Elf · Poison"[^>]*>[^]*?<\/button>/)?.[0]),['poison.webp']);
  const burnChoice = engine.cardChoices(tokenMatch,0,7).findIndex(choice=>choice.status==='burn');
  match.click('cancel-card-choice');
  assert.equal(element('hand-dialog').open,true);
  assert.equal(savedMatch().players[0].cp,3);
  hand.click('playCard',7);
  match.click('confirm-card-choice',undefined,`data-choice="${burnChoice}"`);
  assert.equal(savedMatch().players[0].cp, 1);
  assert.equal(savedMatch().players[1].burn, false);
  assert.equal(savedMatch().players[1].evasive, 1);
  element('hand-dialog').close();

  const changedTarget = start(engine,[0,1]);
  changedTarget.stage = 'main1';
  Object.assign(changedTarget.players[0],{hand:[4],cp:3});
  Object.assign(changedTarget.players[1],{hand:[9],burn:1,evasive:1});
  context.testMatch = changedTarget;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  const firstTarget = engine.cardChoices(changedTarget,0,4).findIndex(choice=>choice.status==='burn');
  match.click('open-hand',0);
  hand.click('select-card',4);
  hand.click('playCard',4);
  match.click('confirm-card-choice',undefined,`data-choice="${firstTarget}"`);
  assert.equal(savedMatch().mainAction.id,4);
  vm.runInContext('state.players[1].burn = false; render();',context);
  match.click('finishMainCard');
  assert.equal(savedMatch().mainChoice.id,4);
  assert.equal(savedMatch().players[1].evasive,1);
  match.click('open-hand',0,'data-index="0"');
  assert.equal(element('hand-dialog').open,true);
  element('hand-dialog').close();
  match.click('resolveMainChoice');
  assert.equal(savedMatch().players[0].cp,2);
  assert.equal(savedMatch().players[1].evasive,0);

  const pyro = start(engine,[2,0]);
  pyro.stage = 'main1';
  Object.assign(pyro.players[0],{hand:[29],cp:5});
  pyro.players[1].hand = [];
  context.testMatch = pyro;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  match.click('open-hand',0);
  hand.click('select-card',29);
  assert.doesNotMatch(hand.innerHTML, /card-choice|extra CP/);
  hand.click('playCard',29);
  assert.match(match.innerHTML, /Spend 1 extra CP/);
  match.click('confirm-card-choice',undefined,'data-choice="1"');
  assert.equal(savedMatch().players[0].fireMastery,2);

  const deadpoolMatch = start(engine, [44, 34]);
  deadpoolMatch.stage = 'main1';
  context.testMatch = plain(deadpoolMatch);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const shoot = match.innerHTML.match(/<details[^>]+data-disclosure="shoot-0"[\s\S]*?<\/details>/)[0];
  assert.doesNotMatch(shoot, /toggleCurmudgeon| open/);
  assert.match(match.innerHTML, /data-action="toggleCurmudgeon"[^>]*aria-pressed="false"/);
  assert.match(match.innerHTML, /data-action="toggleCurmudgeon"[^>]*><img src="curmudgeon-coin.webp"[^>]*><span>Curmudgeon coin · Off<\/span>/);
  match.click('toggleCurmudgeon');
  assert.equal(savedMatch().players[0].curmudgeon, true);
  assert.match(match.innerHTML, /data-action="toggleCurmudgeon"[^>]*aria-pressed="true"/);
  const viewer=element('viewer');
  desktop.matches=true;
  Object.assign(scroll,{clientWidth:1000, clientHeight:400});
  Object.assign(leaflet,{complete:false, naturalWidth:0, naturalHeight:0});
  match.click('inspect-shoot',0);
  assert.equal(leaflet.src,'shoot-active.webp');
  assert.equal(leaflet.style.width,'460px');
  Object.assign(leaflet,{complete:true, naturalWidth:600, naturalHeight:900});
  leaflet.activate('load');
  assert.equal(leaflet.style.width,'266px');
  element('zoom-in').activate();
  assert.equal(leaflet.style.width,'400px');
  viewer.close();
  match.click('inspect-freezer',1);
  assert.equal(leaflet.src,'iceman-freezer.webp');
  Object.assign(leaflet,{naturalWidth:900, naturalHeight:600});
  leaflet.activate('load');
  assert.equal(leaflet.style.width,'460px');
  viewer.close();
  match.click('inspect-board',0);
  assert.equal(leaflet.style.width,'1000px');
  viewer.close();
  match.click('open-hero-details', 0);
  assert.match(heroSheetContent.innerHTML, /data-action="inspect-shoot"[^>]*>Shoot · Active/);
  heroSheetContent.click('inspect-shoot', 0);
  assert.equal(viewerImage.src, 'shoot-active.webp');
  viewer.close();
  heroSheet.close();
  match.click('open-hero-details', 1);
  assert.match(heroSheetContent.innerHTML, /The Freezer · 0\/5 Ice Shards/);
  heroSheetContent.click('inspect-freezer', 1);
  assert.equal(viewerImage.src, 'iceman-freezer.webp');
  viewer.close();
  heroSheet.close();
  desktop.matches=false;
  Object.assign(scroll,{clientWidth:350, clientHeight:220});
  Object.assign(leaflet,{naturalWidth:600, naturalHeight:900});
  match.click('inspect-shoot',0);
  assert.equal(leaflet.style.width,'146px');
  viewer.close();

  const phoenixMatch = start(engine, [35, 0]);
  Object.assign(phoenixMatch.players[0], {darkPhoenix:true, acuity:2, poison:1});
  context.testMatch = phoenixMatch;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const phoenixSections = /<div class="hero-states"><div class="hero-state-row">Dark Phoenix active<\/div><\/div>\s*<div class="tokens">[\s\S]*?Acuity 2\/4[\s\S]*?Poison ×1/;
  assert.match(match.innerHTML, phoenixSections);
  match.click('open-hero-details', 0);
  assert.match(heroSheetContent.innerHTML, phoenixSections);
  heroSheet.close();

  const alchemistMatch = start(engine, [40, 0]);
  alchemistMatch.stage = 'upkeep';
  alchemistMatch.players[0].hand = [];
  alchemistMatch.players[1].hand = [];
  alchemistMatch.players[0].upgrades.Transmute = 19;
  Object.assign(alchemistMatch.players[0], {
    potions: [{id:1, key:'cleansitude', slot:'Catalyst', index:0},
      {id:2, key:'cleansitude', slot:'defence', index:0}], potionNext:2, cleansitude:2
  });
  context.testMatch = plain(alchemistMatch);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const inventory = match.innerHTML.match(/<details[^>]+data-disclosure="potions-0"[\s\S]*?<\/details>/)[0];
  assert.match(match.innerHTML, /class="board-button" data-index="0"[^>]*><span>Board<\/span><small>1 upgrade<\/small>/);
  assert.match(match.innerHTML, /class="board-button quick-board" data-index="0"[^>]*><span>Board<\/span><small>1 upgrade<\/small>/);
  match.click('inspect-board', 0);
  assert.equal(element('board-upgrades-tab').textContent, 'Upgrades (1)');
  assert.equal(element('board-forms').hidden,true);
  element('board-upgrades-tab').activate();
  const boardUpgrades = element('board-upgrades-panel');
  assert.match(boardUpgrades.innerHTML, /Transmute II/);
  boardUpgrades.click('preview-equipped-upgrade', 19);
  assert.equal(viewerImage.src, 'hero-40-card-19.webp');
  assert.ok(!element('viewer-zoom').hidden);
  element('board-upgrades-tab').activate();
  assert.equal(boardUpgrades.hidden, false);
  element('board-scan').activate();
  assert.equal(viewerImage.src, 'hero-40-board.webp');
  viewer.close();
  assert.match(inventory, /Passivation/);
  assert.match(inventory, /Transmute II<\/strong> · 0\/2 slots/);
  assert.match(inventory, /src="cleansitude.webp"[^>]*><span>Slot 1 · Cleansitude/);
  assert.doesNotMatch(inventory, /Hermetics|Diffusion|\/0 slots/);

  assert.match(match.innerHTML,/data-card="" alt="Printed The Lab effects"/);
  match.click('alchemistUpkeep');
  assert.match(match.innerHTML, /Choose a Potion · 1 remaining/);
  assert.match(match.innerHTML, /src="bolsterate.webp"/);
  assert.match(match.innerHTML, /Limit 2 · May only be Attached to a Defensive Ability\. When spent, prevent 2 incoming dmg\./);
  assert.equal((match.innerHTML.match(/data-action="select-potion"/g) ?? []).length, 4);
  const beforeAttachment = savedMatch();
  match.click('select-potion', undefined, 'data-status="bolsterate"');
  const attachmentButtons = () => [...arenaMarkup().matchAll(/<button[^>]*data-action="alchemistChoice"[^]*?<\/button>/g)].map(([html])=>html);
  const attachmentFor = name => attachmentButtons().find(html=>html.includes(`>${name}</strong>`));
  assert.equal(attachmentButtons().length,7);
  const desktopOnlyAttachments=[...arenaMarkup().matchAll(/data-board-panel="[^"]+" data-desktop-only>([^]*?)<\/div>/g)];
  assert.deepEqual(desktopOnlyAttachments.map(([,html])=>html.match(/class="ability-name">([^<]+)/)[1]),['Hermetics','Diffusion']);
  assert.match(attachmentFor('Passivation'), /cleansitude\.webp[^]*1\/2 remaining/);
  assert.match(attachmentFor('Passivation'), /data-ability-kind="defence"[^]*data-narrow-only>Defensive ability/);
  assert.match(attachmentFor('Passivation'), /data-desktop-only>Attach 1 Potion per Crucible/);
  assert.match(attachmentFor('Transmute II'), /disabled/);
  assert.match(arenaMarkup(), /data-board-side="right"[^]*?data-board-panel="bottom-right"[^]*?Passivation/);
  match.click('back-to-potions');
  assert.deepEqual(savedMatch(), beforeAttachment);
  match.click('select-potion', undefined, 'data-status="punchify"');
  assert.match(attachmentFor('Transmute II'), /2\/2 remaining/);
  assert.match(attachmentFor('Transmute II'), /3 × Solution \+ 2 × Composition/);
  assert.match(attachmentFor('Diffusion'), /Small straight[^]*Large straight/);
  assert.match(attachmentFor('Catalyst'), /cleansitude\.webp[^]*1\/2 remaining/);
  assert.match(attachmentFor('Passivation'), /disabled/);
  assert.doesNotMatch(attachmentButtons().join(''), /slot \d/);
  const slot = Number(attachmentFor('Transmute II').match(/data-choice="(\d+)"/)[1]);
  match.click('alchemistChoice', undefined, `data-choice="${slot}"`);
  assert.equal(savedMatch().stage, 'upkeep');
  assert.deepEqual(savedMatch().players[0].potions[2], {id:3, key:'punchify', slot:'Transmute', index:0});
  assert.match(match.innerHTML, /src="punchify.webp"[^>]*><span>Slot 1 · Punchify/);

  const upgradedLab = start(engine, [40,0]);
  upgradedLab.players[0].upgrades['The Lab'] = 23;
  context.testMatch = upgradedLab;
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .9; render();',context);
  const labReference = /data-card="23" alt="Printed The Lab II effects"/;
  assert.match(match.innerHTML,labReference);
  match.click('alchemistUpkeep');
  assert.match(match.innerHTML,labReference);
  match.click('roll-request');
  assert.match(match.innerHTML,labReference);
  match.click('advance-roll');
  assert.match(match.innerHTML,labReference);
  match.click('resolveAlchemistLab');
  assert.match(match.innerHTML,/Choose a Potion · 2 remaining/);
  assert.match(match.innerHTML,labReference);

  const labReroll = start(engine, [40,0]);
  labReroll.stage = 'offence';
  labReroll.dice = [1,2,3,4,5];
  labReroll.attempts = 1;
  for (const player of labReroll.players) player.hand = [];
  context.testMatch = labReroll;
  vm.runInContext(`state = testMatch; names = heroNames(state);
    alchemist.attach(state,0,{key:'punchify',slot:'Transmute',index:0});
    render();`,context);
  match.click('open-effect-dice');
  assert.match(match.innerHTML,/data-card="" alt="Printed The Lab effects"/);
  match.click('pick-card-die',0);
  match.click('confirm-card-dice');
  assert.equal(savedMatch().players[0].potions.length,0);
  assert.deepEqual(savedMatch().dice,[6,2,3,4,5]);

  const groupedSpend=showUiScenario([40,0],'alchemistPotions',{
    pending:{...pendingSpend,name:'Chain Reaction'},
    alchemistSpend:{seat:0,defensive:false,slot:'Chain Reaction',extra:1}
  });
  groupedSpend.players[0].upgrades['Chain Reaction']=22;
  vm.runInContext(`alchemist.attach(testMatch,0,{key:'punchify',slot:'Chain Reaction',index:0});
    alchemist.attach(testMatch,0,{key:'punchify',slot:'Chain Reaction',index:1});
    alchemist.attach(testMatch,0,{key:'punchify',slot:'Potion Overload',index:0});`,context);
  redrawUiScenario();
  assert.match(arenaMarkup(),/Chain Reaction II · 2 available/);
  assert.match(arenaMarkup(),/Potion Overload · 1 available/);
  assert.equal((arenaMarkup().match(/data-action="spendPotion"/g)??[]).length,2);
  match.click('spendPotion',undefined,'data-choice="0"');
  assert.equal(savedMatch().alchemistSpend.extra,1);
  assert.equal(savedMatch().players[0].potions.length,2);
  assert.match(arenaMarkup(),/Chain Reaction II · 1 available/);

  const binding=showUiScenario([28,37],'lokiChoices',{
    lokiTask:{seat:0,resume:'main1',queue:[{kind:'bind',left:2,target:1}]}
  });
  binding.players[1].upgrades.Brawl=19;
  redrawUiScenario();
  assert.match(arenaMarkup(),/data-board-side="left"[^]*?data-board-panel="top-left"[^]*?Brawl II/);
  assert.match(arenaMarkup(),/data-board-side="right"[^]*?Absorption/);
  assert.doesNotMatch(arenaMarkup(),/data-board-side="[^"]+"[^]*?High Altitude!/);
  const bindChoice=vm.runInContext("loki.options(state).findIndex(choice=>choice.key==='Brawl')",context);
  match.click('lokiChoose',undefined,`data-choice="${bindChoice}"`);
  assert.equal(savedMatch().players[1].boundAbilities[0].key,'Brawl');
  assert.match(arenaMarkup(),/data-action="lokiChoose"[^>]*data-choice="-1" disabled>[^]*?Brawl II[^]*?aria-label="Spellbound"[^]*?ability-requirement/);
  assert.match(arenaMarkup(),/Absorption<\/strong>[^]*?Small straight[^]*?Large straight/);
  const secondBind=vm.runInContext("loki.options(state).findIndex(choice=>choice.key==='Absorption')",context);
  match.click('lokiChoose',undefined,`data-choice="${secondBind}"`);
  assert.deepEqual(savedMatch().players[1].boundAbilities.map(binding=>binding.key),['Brawl','Absorption']);

  showUiScenario([0,38],'stormChoices',{
    stormTask:{seat:1,resume:'damage',queue:[{kind:'place',left:2,used:[],exclude:'Maelstrom'}]},
    pending:pendingSpend
  });
  redrawUiScenario();
  assert.match(arenaMarkup(),/data-board-side="right"[^]*?data-board-panel="top-left"[^]*?Gust/);
  assert.match(arenaMarkup(),/Gust<\/strong>[^]*?Small straight[^]*?Large straight/);
  assert.match(arenaMarkup(),/class="ability-board-ultimate"[^]*?Tempest!/);
  assert.doesNotMatch(arenaMarkup(),/data-status="Maelstrom"/);
  match.click('stormPlace',undefined,'data-status="Gust"');
  assert.equal(savedMatch().players[1].lightningCharges.Gust,true);

  alchemistMatch.stage = 'main1';
  Object.assign(alchemistMatch.players[0], {hand:[24,25], cp:5});
  alchemistMatch.players[1].burn = 1;
  context.testMatch = plain(alchemistMatch);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-hand', 0);
  hand.click('select-card', 24);
  hand.click('playCard', 24);
  assert.equal(element('hand-dialog').open, false);
  assert.match(match.innerHTML, /data-action="alchemistChoice"[^>]*><span class="token-choice"><img[^>]*src="cleansitude.webp"/);
  match.click('alchemistChoice');
  assert.match(match.innerHTML, /data-action="alchemistChoice"[^>]*><span class="token-choice"><img[^>]*src="burn.webp"/);
  const transmogrifyBurn=vm.runInContext("alchemist.taskChoices(state).findIndex(choice=>choice.key==='burn')",context);
  match.click('alchemistChoice',undefined,`data-choice="${transmogrifyBurn}"`);
  assert.equal(savedMatch().players[1].burn, false);
  match.click('open-hand', 0);
  hand.click('select-card', 25);
  hand.click('playCard', 25);
  assert.match(match.innerHTML, /Choose a Potion · 4 remaining/);
  match.click('select-potion', undefined, 'data-status="toxification"');
  const firstAttachment = attachmentButtons().find(markup=>markup.includes('data-choice'));
  match.click('alchemistChoice', undefined, firstAttachment.match(/data-choice="\d+"/)[0]);
  assert.match(match.innerHTML, /Choose a Potion · 3 remaining/);
  assert.match(match.innerHTML, /data-action="select-potion"[^>]*data-status="toxification" disabled/);

  for (const [card,seat] of [[27,0],[26,1]]) {
    const view=showUiScenario(seat?[0,40]:[40,0],seat?'defenceResponse':'main1',seat?{
      pending:pendingSpend,defenceDice:[1,2,3],response:{seat:1,january:'defence',action:{type:'resolveDefence'}}
    }:{});
    Object.assign(view.players[seat],{cp:6,hand:[card]});
    vm.runInContext(`alchemist.attach(testMatch,${seat},{key:'punchify',slot:'Potion Overload',index:0});
      alchemist.attach(testMatch,${seat},{key:'cleansitude',slot:'Catalyst',index:0});
      alchemist.attach(testMatch,${seat},{key:'punchify',slot:'Potion Overload',index:1});`,context);
    redrawUiScenario();
    match.click('open-hand',seat);
    hand.click('select-card',card);
    hand.click('playCard',card);
    const choosePotion = (id,value) => match.activate('change',{
      target:{closest:selector=>selector==='select[data-discard-potion]'
        ?{dataset:{discardPotion:String(id)},value:String(value)}:null}
    });
    assert.equal((arenaMarkup().match(/data-discard-potion=/g)??[]).length,2);
    assert.match(arenaMarkup(),/Punchify ×2 · Potion Overload/);
    choosePotion(1,2);
    assert.match(arenaMarkup(),seat?/Deal 4 isolated damage to Barbarian/:/Gain 4 CP/);
    assert.match(arenaMarkup(),/data-discard-potion="2">[^]*?<option value="1"\s+disabled/);
    choosePotion(2,1);
    assert.match(arenaMarkup(),/data-potion-ids="1,3"/);
    assert.equal(savedMatch().players[seat].potions.length,3);
    const invalid=vm.runInContext("transitionOnMatchScreen(state,{type:'alchemistDone',potionIds:[1,1]},()=>3)===state",context);
    assert.equal(invalid,true);
    match.click('alchemistDone',undefined,'data-potion-ids="1,3"');
    assert.deepEqual(savedMatch().players[seat].potions.map(token=>token.id),[2]);
    if (seat) {
      assert.equal(savedMatch().sideDamage.source,'Potion Explosion!');
      assert.equal(savedMatch().sideDamage.amount,4);
    } else assert.equal(savedMatch().players[seat].cp,10);
  }

  for (const defending of [false,true]) {
    const flight = start(engine,defending?[1,10]:[10,1]);
    const seat = Number(defending);
    flight.players.forEach(player=>{ player.hand = []; });
    flight.players[seat].flight = 1;
    flight.stage = defending ? 'defence' : 'effectResponse';
    flight.pending = {name:'Exploding Arrow', attack:true, damage:7, grossDamage:7, returnDamage:0,
      effect:'explodingArrow', effectDice:[2,3,4,5,6]};
    context.testMatch = plain(flight);
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    assert.match(match.innerHTML, /alt="Printed .* effects"/);
    match.click('inspect-token',0,`data-seat="${seat}"`);
    assert.equal(element('token-info').open,true);
    assert.match(element('token-info-icon').innerHTML, /src="flight.webp"/);
    element('token-info').close();
    const tokenEffect = /aria-label="Flight token effect"[\s\S]*src="flight.webp"[\s\S]*Spend during a Roll Phase and roll two dice/;
    match.click('flight');
    assert.match(match.innerHTML, tokenEffect);
    assert.doesNotMatch(match.innerHTML, /alt="Printed .* effects"/);
    match.click('roll-request');
    assert.match(match.innerHTML, tokenEffect);
    assert.doesNotMatch(match.innerHTML, /alt="Printed .* effects"/);
    assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
    assert.match(match.innerHTML, /data-action="resolveSeraphRoll"/);
    context = mount();
    assert.match(match.innerHTML, tokenEffect);
    assert.doesNotMatch(match.innerHTML, /alt="Printed .* effects"/);
    match.click('resolveSeraphRoll');
    assert.match(match.innerHTML, /alt="Printed .* effects"/);
    assert.doesNotMatch(match.innerHTML, /aria-label="Flight token effect"/);

    const mode = element('test-mode');
    mode.checked = true;
    mode.activate('change');
    context.testMatch = plain(flight);
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    match.click('flight');
    assert.match(match.innerHTML, tokenEffect);
    assert.doesNotMatch(match.innerHTML, /alt="Printed .* effects"/);
    match.click('test-die-slot',0);
    match.click('test-die-face',6);
    match.click('test-dice-confirm');
    assert.match(match.innerHTML, tokenEffect);
    assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
    assert.deepEqual(savedMatch().seraphRoll.dice.slice(0,1),[6]);
    match.click('resolveSeraphRoll');
    mode.checked = false;
    mode.activate('change');
  }

  const light = start(engine,[1,10]);
  light.players.forEach(player=>{player.hand = [];});
  light.players[0].blindingLight = true;
  light.stage = 'announce';
  light.pending = {name:'Exploding Arrow',attack:true,damage:7,grossDamage:7,returnDamage:0};
  context.testMatch = light;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  const blindingLight = /aria-label="Blinding Light token effect"[\s\S]*src="blinding-light.webp"/;
  assert.match(match.innerHTML, blindingLight);
  assert.match(match.innerHTML, /class="die empty"/);
  assert.match(match.innerHTML, /data-action="accept"[^>]*>Roll die/);
  match.click('accept');
  assert.match(match.innerHTML, blindingLight);
  assert.doesNotMatch(match.innerHTML, /alt="Printed .* effects"|data-action="advance-roll"|data-action="roll-request"/);
  assert.match(match.innerHTML, /data-action="resolveSeraphRoll"/);

  const evasion = start(engine, [0, 1]);
  evasion.players.forEach(player => { player.hand = []; });
  evasion.players[1].evasive = 1;
  evasion.stage = 'damage';
  evasion.pending = {name: 'Smack', attack: true, grossDamage: 7, damage: 7, returnDamage: 0};
  context.testMatch = plain(evasion);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  vm.runInContext('let dieCalls = 0; Math.random = () => { dieCalls++; return .37; };', context);
  assertEffectControl('Moon Elf', 'evade');
  match.click('evade');
  assert.match(match.innerHTML, /aria-label="Evasive token effect"[\s\S]*src="evasive.webp"/);
  assert.equal(vm.runInContext('dieCalls', context), 0);
  assert.match(match.innerHTML, /aria-label="Unrolled dice"/);
  assert.match(match.innerHTML, /Roll die/);
  assert.equal(JSON.parse(storage.get('dice-throne-card-pilot-v2')).players[1].evasive, 1);
  context = mount();
  assert.match(match.innerHTML, /data-action="roll-request"/);
  match.click('roll-request');
  assert.match(match.innerHTML, /data-action="resolveEvade"/);
  assert.doesNotMatch(match.innerHTML, /aria-label="Unrolled dice"|data-action="advance-roll"/);
  const evaded = savedMatch();
  assert.equal(evaded.effectDie, 3);
  assert.equal(evaded.players[1].evasive, 0);
  assert.equal(evaded.uiRollRequest, undefined);

  const monkId = engine.names.indexOf('Monk');
  const tryEvasive = plain(evasion);
  tryEvasive.players[1].shadows = true;
  context.testMatch = tryEvasive;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.doesNotMatch(match.innerHTML, /data-action="evade"/);

  const monkDefence = start(engine, [0, monkId]);
  monkDefence.stage = 'defenceResponse';
  monkDefence.pending = plain(evasion.pending);
  monkDefence.defenceDice = [1,2,3,4,5];
  monkDefence.players.forEach(player => { player.hand = []; });
  Object.assign(monkDefence.players[1], {evasive:1, chi:2});
  context.testMatch = monkDefence;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Monk', 'evade');
  assertEffectControl('Monk', 'preventChi');
  assert.match(match.innerHTML, /Available effects · Monk<\/span> <small>· 2 effects/);
  assert.equal((match.innerHTML.match(/data-effect-row="chi"/g) ?? []).length,1);
  assert.match(match.innerHTML, /name="effect-amount-1-preventChi" value="1" checked/);
  assert.match(match.innerHTML, /data-action="preventChi"[^>]*data-amount="2" data-effect-commit hidden/);
  const commitButtons = [{dataset:{amount:'1'},hidden:false},{dataset:{amount:'2'},hidden:true}];
  const announcement = {textContent:''};
  commitButtons[1].textContent='Spend 2 Chi · prevent 2 damage';
  const radio = {value:'2',closest:()=>({querySelectorAll:()=>commitButtons,querySelector:()=>announcement})};
  match.activate('change',{target:{closest:selector=>selector==='input[type="radio"]'?radio:null}});
  assert.deepEqual(commitButtons.map(commit=>commit.hidden),[true,false]);
  assert.equal(announcement.textContent,'Spend 2 Chi · prevent 2 damage');
  assert.equal(savedMatch().players[1].chi,2);
  match.click('preventChi',undefined,'data-amount="2"');
  assert.equal(savedMatch().players[1].chi,0);
  assert.equal(savedMatch().pending.prevention,2);
  assert.doesNotMatch(match.innerHTML, /data-action="preventChi"/);
  assert.match(match.innerHTML, /data-action="resolveDefence"/);
  match.click('evade');
  match.click('roll-request');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.equal(savedMatch().evasionSeat, 1);
  assert.equal(savedMatch().evasionReturnStage, 'defenceResponse');
  assert.equal(savedMatch().players[1].evasive, 0);
  match.click('resolveEvade');
  assert.equal(savedMatch().stage, 'defenceResponse');
  assert.deepEqual(savedMatch().defenceDice, [1,2,3,4,5]);
  assert.doesNotMatch(match.innerHTML, /data-action="evade"/);

  const returnEvasion = plain(evasion);
  returnEvasion.players[0].evasive = 1;
  returnEvasion.pending.returnDamage = 3;
  context.testMatch = returnEvasion;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Barbarian', 'evadeReturn');
  assertEffectControl('Moon Elf', 'evade');
  assert.match(arenaMarkup(), /<div class="effect-panels"><details class="match-effects"[^>]*data-effect-owner="0"[^]*<details class="match-effects"[^>]*data-effect-owner="1"/);
  match.click('evadeReturn');
  match.click('roll-request');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.equal(savedMatch().evasionSeat, 0);
  assert.equal(savedMatch().players[0].evasive, 0);
  assert.equal(savedMatch().players[1].evasive, 1);

  const responseEvasion = plain(returnEvasion);
  responseEvasion.response = {seat:1, action:{type:'settle'}};
  context.testMatch = responseEvasion;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Moon Elf', 'evade');
  assert.match(match.innerHTML, /data-action="passResponse"/);
  assert.doesNotMatch(match.innerHTML, /data-action="evadeReturn"/);

  const upkeepEvasion = start(engine, [monkId, 0]);
  upkeepEvasion.stage = 'upkeep';
  upkeepEvasion.players[0].evasive = 1;
  upkeepEvasion.players[0].poison = 1;
  upkeepEvasion.players.forEach(player => { player.hand = []; });
  context.testMatch = upkeepEvasion;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Monk', 'evadeUpkeep');
  match.click('evadeUpkeep');
  match.click('roll-request');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.equal(savedMatch().evasionSeat, 0);
  assert.equal(savedMatch().evasionReturnStage, 'upkeep');

  const sideEvasion = plain(evasion);
  context.testMatch = sideEvasion;
  vm.runInContext("state = testMatch; names = heroNames(state); startSideDamage(state,1,4,'Time Bomb'); render();", context);
  assertEffectControl('Moon Elf', 'evadeSide');
  assert.doesNotMatch(match.innerHTML, /data-action="evade"/);

  for (const hero of [25,29]) {
    const agility = start(engine,[0,hero]);
    agility.stage = 'damage';
    agility.pending = plain(evasion.pending);
    agility.players.forEach(player=>{player.hand = [];});
    agility.players[1].agility = 1;
    context.testMatch = agility;
    vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
    match.click('spendAgility');
    match.click('roll-request');
    assert.match(arenaMarkup(), /aria-label="Agility token effect"[^]*on 1–3, prevent half incoming damage/);
    assert.equal((arenaMarkup().match(/on 1–3, prevent half incoming damage/gi)??[]).length,1);
    assert.equal(arenaMarkup().includes('you may play Elude!'),hero===25);
    assert.match(match.innerHTML, /data-action="resolveAgility"/);
    assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  }

  const tempest = start(engine, [monkId, 0]);
  tempest.stage = 'effectResponse';
  tempest.pending = {name:'Tempest Rush II', attack:true, tempestChi:true, effect:'tempest',
    effectDice:[1,2,3], damage:0, returnDamage:0};
  tempest.players[0].chi = 1;
  context.testMatch = tempest;
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .9; render();', context);
  assertEffectControl('Monk', 'effectRetry');
  match.click('pick-reroll-die', 1);
  match.click('effectRetry');
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.deepEqual(savedMatch().pending.effectDice, [1,6,3]);
  assert.equal(savedMatch().players[0].chi, 0);
  assert.match(match.innerHTML, /data-action="resolveEffect"/);

  const spiderSense = start(engine, [0, 30]);
  spiderSense.stage = 'defenceResponse';
  spiderSense.pending = plain(evasion.pending);
  spiderSense.defenceKind = 'spiderSense';
  spiderSense.defenceDice = [1,2];
  spiderSense.players[1].invisibility = true;
  context.testMatch = spiderSense;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Spider-Man', 'spiderSenseReroll');
  match.click('pick-reroll-die', 0);
  match.click('pick-reroll-die', 1);
  match.click('spiderSenseReroll');
  assert.deepEqual(savedMatch().defenceDice, [6,6]);
  assert.ok(!savedMatch().players[1].invisibility);

  const potionSpend = start(engine, [40, 0]);
  potionSpend.stage = 'alchemistPotions';
  potionSpend.alchemistSpend = {seat:0, slot:'Transmute'};
  potionSpend.pending = {...plain(evasion.pending), name:'Transmute'};
  context.testMatch = potionSpend;
  vm.runInContext("state = testMatch; names = heroNames(state); alchemist.attach(state,0,{key:'punchify',slot:'Transmute',index:0}); render();", context);
  assertEffectControl('Alchemist', 'spendPotion');
  assert.match(match.innerHTML, /data-action="finishAlchemistPotions"/);
  match.click('spendPotion');
  assert.equal(savedMatch().players[0].potions.length, 0);
  assert.equal(savedMatch().pending.damage, 9);

  const combo = start(engine, [30, 0]);
  combo.stage = 'spiderCombo';
  combo.players[0].combo = true;
  context.testMatch = combo;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assertEffectControl('Spider-Man', 'spendCombo');
  match.click('spendCombo');
  assert.equal(savedMatch().stage, 'offence');
  assert.ok(!savedMatch().players[0].combo);

  for (const [hero, stage, tokens, pending, action, attr] of [
    ['Pyromancer', 'combustion', {fireMastery:2}, {combustRate:3}, 'chooseMastery', 'data-amount="2"'],
    ['Necromancer', 'necroChoice', {corpses:2}, {explosion:3}, 'necroChoice', 'data-amount="2"'],
    ['Shadow Thief', 'sneakOffer', {sneak:1}, {}, 'spendSneak'],
    ['Duelist', 'guardOffer', {guardBreak:1}, {}, 'spendGuardBreak'],
    ['Treant', 'overgrowthWells', {wellspring:1}, {}, 'finishOvergrowth', 'data-choice="1"'],
    ['Vampire Lord', 'vampireChoice', {mesmerize:1}, {}, 'chooseVampireBenefit', 'data-choice="1"'],
    ['Storm', 'stormCharge', {}, {}, 'stormUseCharge']
  ]) {
    const matchState = start(engine, [engine.names.indexOf(hero), 0]);
    matchState.stage = stage;
    matchState.pending = {...plain(evasion.pending), ...pending};
    Object.assign(matchState.players[0], tokens);
    context.testMatch = matchState;
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    assertEffectControl(hero, action, attr);
    if (hero==='Duelist') assert.match(match.innerHTML, /class="effect-reminder">Guard Break available now<\/span>/);
  }

  const overgrowth=showUiScenario([7,0],'spiritPayment',{
    pending:{...pendingSpend,name:'Overgrowth',damage:2,abilityDamage:2,spiritCost:2,overgrowth:true}
  });
  Object.assign(overgrowth.players[0],{seedling:2,sapling:1,dryad:1});
  redrawUiScenario();
  assert.match(arenaMarkup(),/Discard up to 2 Spirits to add 4 damage per Spirit/);
  assert.doesNotMatch(arenaMarkup(),/data-effect-row="spirits"|<select data-spirit-amount/);
  assert.match(arenaMarkup(),/class="decision-actions"[^]*<fieldset class="effect-amount"><legend>[^]*?<input type="radio" name="data-spirit-amount-seedling"[^>]*value="0" checked/);
  assert.match(arenaMarkup(),/data-action="paySpirits"[^>]*data-choice="0"[^>]*>Keep Spirits/);
  const selectedSpiritButton=()=>arenaMarkup().match(/<button[^>]*data-action="paySpirits"[^>]*data-choice="[1-9]\d*"[^>]*>[^]*?<\/button>/)?.[0]??'';
  chooseSpirit('seedling',1,'radio');
  assert.match(selectedSpiritButton(),/Discard 1 Seedling · Add 4 damage/);
  chooseSpirit('sapling',1,'radio');
  assert.match(selectedSpiritButton(),/Discard 1 Seedling \+ 1 Sapling · Add 8 damage/);
  assert.match(arenaMarkup(),/data-spirit-amount="dryad" value="1" disabled/);
  chooseSpirit('dryad',1,'radio');
  assert.match(selectedSpiritButton(),/Discard 1 Seedling \+ 1 Sapling · Add 8 damage/);
  assert.equal(savedMatch().players[0].seedling,2);
  const spendSpirits=arenaMarkup().match(/data-action="paySpirits"[^>]*data-choice="([1-9]\d*)"/)[1];
  match.click('paySpirits',undefined,`data-choice="${spendSpirits}"`);
  assert.equal(savedMatch().players[0].seedling,1);
  assert.equal(savedMatch().players[0].sapling,0);
  assert.equal(savedMatch().pending.abilityDamage,10);
  assert.equal(savedMatch().stage,'overgrowthWells');

  const keepSpirits=showUiScenario([7,0],'spiritPayment',{
    pending:{...pendingSpend,name:'Overgrowth',damage:4,abilityDamage:4,spiritCost:2,overgrowth:true}
  });
  Object.assign(keepSpirits.players[0],{dryad:1,wellspring:1});
  redrawUiScenario();
  assert.doesNotMatch(arenaMarkup(),/data-spirit-amount="seedling"|data-spirit-amount="sapling"|data-spirit-amount="dryad" value="2"/);
  match.click('paySpirits',undefined,'data-choice="0"');
  assert.equal(savedMatch().players[0].dryad,1);
  assert.equal(savedMatch().pending.abilityDamage,4);
  assert.equal(savedMatch().stage,'overgrowthWells');

  const splinter=showUiScenario([7,0],'spiritPayment',{
    pending:{...pendingSpend,name:'Splinter',damage:5,abilityDamage:5,spiritCost:1}
  });
  Object.assign(splinter.players[0],{seedling:1,sapling:1});
  redrawUiScenario();
  assert.match(arenaMarkup(),/Discard one Spirit to inflict Barbed Vine/);
  chooseSpirit('sapling',1);
  assert.match(selectedSpiritButton(),/Discard 1 Sapling · Inflict Barbed Vine/);
  assert.match(selectedSpiritButton(),/src="barbed\.webp"/);
  const splinterChoice=selectedSpiritButton().match(/data-choice="(\d+)"/)[1];
  match.click('paySpirits',undefined,`data-choice="${splinterChoice}"`);
  assert.equal(savedMatch().players[0].sapling,0);
  assert.equal(savedMatch().pending.barbed,true);

  const spanner=showUiScenario([9,0],'artSpanner',{
    pending:{...pendingSpend,name:'Spanner Strike',effect:'spanner',effectCount:1}
  });
  spanner.players[0].synth=1;
  redrawUiScenario();
  assert.match(arenaMarkup(),/name="effect-amount-0-chooseSpanner" value="0" checked/);
  assert.match(arenaMarkup(),/Spend 1 Synth · roll 3 dice/);
  match.click('chooseSpanner',undefined,'data-amount="1"');
  assert.equal(savedMatch().players[0].synth,0);
  assert.equal(savedMatch().pending.effectCount,3);

  const nyra = start(engine, [0, 15]);
  nyra.stage = 'nyraDamage';
  nyra.pending = plain(evasion.pending);
  nyra.players[1].nyraBond = 1;
  context.testMatch = nyra;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /id="nyra-damage" type="range" min="1" max="6" value="1"/);
  assert.match(match.innerHTML, /id="nyra-huntress-share">6<\/strong>/);
  assert.match(match.innerHTML, /id="nyra-companion-share">1<\/strong>/);
  const assignAllToNyra = /<button[^>]*data-action="settle"[^>]*data-amount="7"><span class="token-choice"><img class="companion-art nyra-art" src="nyra-active.webp" alt=""><span>Nyra takes all 7<\/span>/;
  assert.match(match.innerHTML, assignAllToNyra);
  assert.match(match.innerHTML, /data-amount="0">Huntress takes all 7<\/button>/);
  const beforeSplit = savedMatch();
  const splitSlider = element('nyra-damage');
  splitSlider.id = 'nyra-damage';
  splitSlider.value = '3';
  match.activate('input', {target:splitSlider});
  assert.equal(element('nyra-huntress-share').textContent,'4');
  assert.equal(element('nyra-companion-share').textContent,'3');
  assert.deepEqual(savedMatch(),beforeSplit);
  match.click('settle', undefined, 'data-nyra-split="true"');
  assert.ok(!savedMatch().players[1].nyraBond);
  assert.equal(savedMatch().players[1].nyra.hp, nyra.players[1].nyra.hp - 3);
  assert.equal(savedMatch().players[1].hp, nyra.players[1].hp - 4);

  context.testMatch = {...nyra,players:plain(nyra.players)};
  context.testMatch.players[1].nyraBond = 0;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.doesNotMatch(match.innerHTML, /id="nyra-damage"/);
  assert.match(match.innerHTML, assignAllToNyra);
  match.click('settle', undefined, 'data-amount="7"');
  assert.equal(savedMatch().players[1].hp, nyra.players[1].hp);

  vm.runInContext('Math.random = () => .37;', context);
  const showdown = start(engine, [12, 0]);
  showdown.players.forEach(player => { player.hand = []; });
  showdown.stage = 'targeting';
  showdown.pending = {name: 'Showdown', showdown: [7,5], attack: true, returnDamage: 0};
  context.testMatch = plain(showdown);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /alt="Printed Showdown effects"/);
  assert.match(match.innerHTML, /<strong>Gunslinger<\/strong>.*<strong>Barbarian<\/strong>/);
  assert.match(match.innerHTML, /Roll both dice/);
  assert.doesNotMatch(match.innerHTML, /Resolve roll-off/);
  match.click('resolveTarget');
  assert.match(match.innerHTML, /aria-label="Opposed dice"/);
  assert.doesNotMatch(match.innerHTML, /data-action="roll-request"|data-action="advance-roll"/);
  const rolled = savedMatch();
  assert.deepEqual(rolled.gunContest.dice, [3,3]);
  assert.match(match.innerHTML, /alt="Printed Showdown effects"/);
  assert.match(match.innerHTML, /Resolve roll-off/);

  const oldShowdown = plain(showdown);
  oldShowdown.uiRollRequest = {action:{type:'resolveTarget'},rollType:'resolveTarget',
    description:'Showdown',reveal:[{dice:[3,3],seat:0,owners:[0,1]}],next:rolled};
  storage.set('dice-throne-card-pilot-v2', JSON.stringify(oldShowdown));
  context = mount();
  assert.deepEqual(savedMatch().gunContest.dice,[3,3]);
  assert.match(match.innerHTML, /data-action="resolveGunContest"/);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);

  const secondShowdown = start(engine, [0,12], 1);
  secondShowdown.players.forEach(player=>{player.hand=[];});
  secondShowdown.stage='targeting';
  secondShowdown.pending=plain(showdown.pending);
  context.testMatch=secondShowdown;
  vm.runInContext('state = testMatch; names = heroNames(state); testToggle.checked = true; render();',context);
  assert.match(arenaMarkup(), /<strong>Barbarian<\/strong><div class="dice"><button[^>]*data-index="1"[^]*<strong>Gunslinger<\/strong><div class="dice"><button[^>]*data-index="0"/);
  vm.runInContext('testToggle.checked = false; const secondShowdownFaces=[.8,.1]; Math.random = () => secondShowdownFaces.shift() ?? .37; render();',context);
  assert.match(arenaMarkup(), /<strong>Barbarian<\/strong>.*class="die empty".*<strong>Gunslinger<\/strong>.*class="die empty"/);
  match.click('resolveTarget');
  assert.deepEqual(savedMatch().gunContest.dice,[5,1]);
  assert.equal(savedMatch().gunContest.seat,1);
  assert.match(arenaMarkup(), /<strong>Barbarian<\/strong>.*alt="1 [^"]+".*<strong>Gunslinger<\/strong>.*alt="5 [^"]+"/);
  const editableOpposed = vm.runInContext("selectableRoll(rollContext(state),(index,seat)=>seat+':'+index)",context);
  assert.match(editableOpposed, /<strong>Barbarian<\/strong><div class="dice">0:1<\/div>.*<strong>Gunslinger<\/strong><div class="dice">1:0<\/div>/);

  const secondRps = start(engine,[0,44],1);
  secondRps.stage='deadpoolRps';
  secondRps.pending={name:'Finger Guns',attack:true,damage:5,returnDamage:0};
  secondRps.deadpoolRps={seat:1,attacking:true,resume:'damage',step:'reveal',picks:['Paper','Rock'],winner:1};
  context.testMatch=secondRps;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.match(arenaMarkup(), /<div class="player-pair"><figure class="rps-result"><figcaption>Barbarian · Rock<\/figcaption>[^]*<figcaption>Deadpool · Paper<\/figcaption>/);

  const reload = start(engine,[12,0]);
  reload.stage = 'damage';
  reload.pending = {name:'Pistol Whip',attack:true,damage:5,grossDamage:5,returnDamage:0};
  reload.players.forEach(player=>{ player.hand = []; });
  reload.players[0].reload = 1;
  const quickDraw = vm.runInContext("deckCardIds(12,false).find(id => cardInfo(12,id).name==='Quick Draw II')",context);
  reload.players[0].upgrades['Quick Draw'] = quickDraw;
  context.testMatch = reload;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assertEffectControl('Gunslinger','spendReload');
  match.click('spendReload');
  assert.match(match.innerHTML, /aria-label="Reload token effect"/);
  assert.match(match.innerHTML, /class="die empty"/);
  match.click('roll-request');
  assert.deepEqual(savedMatch().gunReload.dice,[3]);
  assert.match(match.innerHTML, /data-action="resolveReload"/);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  vm.runInContext('Math.random = () => .99;', context);
  match.click('rerollReload',undefined,'data-status="quickDraw"');
  assert.deepEqual(savedMatch().gunReload.dice,[6]);
  assert.match(match.innerHTML, /data-action="resolveReload"/);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  match.click('resolveReload');
  assert.equal(savedMatch().pending.grossDamage,8);

  const overpowerDefence = start(engine,[0,1]);
  overpowerDefence.stage = 'defence';
  overpowerDefence.pending = {name:'Overpower',attack:true,damage:8,grossDamage:8,returnDamage:0,
    effectDice:[6,6,6,6,6]};
  overpowerDefence.players.forEach(player=>{player.hand = [];});
  context.testMatch = overpowerDefence;
  vm.runInContext('state = testMatch; names = heroNames(state); render();',context);
  assert.doesNotMatch(match.innerHTML, /Barbarian dice/);
  match.click('defend');
  assert.doesNotMatch(match.innerHTML, /Barbarian dice/);
  assert.match(match.innerHTML, /Moon Elf dice/);
  assert.deepEqual(savedMatch().pending.effectDice,[6,6,6,6,6]);

  const duel = start(engine, [0, 12]);
  duel.players.forEach(player => { player.hand = []; });
  duel.stage = 'defence';
  duel.pending = {name: 'Smack', attack: true, damage: 7, returnDamage: 0};
  context.testMatch = plain(duel);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /<strong>Barbarian<\/strong>.*<strong>Gunslinger<\/strong>/);
  vm.runInContext('const duelFaces = [.8, .1]; Math.random = () => duelFaces.shift() ?? .37;', context);
  match.click('defend');
  assert.match(match.innerHTML, /<strong>Barbarian<\/strong>.*alt="1 [^"]+".*<strong>Gunslinger<\/strong>.*alt="5 [^"]+"/);
  assert.match(match.innerHTML, /aria-label="Opposed dice"/);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"/);
  assert.match(match.innerHTML, /Resolve roll-off/);
  assert.deepEqual(savedMatch().gunContest.dice, [5,1]);
  assert.equal(savedMatch().gunContest.seat, 1);

  context.testMatch=plain(duel);
  vm.runInContext('state = testMatch; names = heroNames(state); testToggle.checked = true; render();',context);
  assert.match(arenaMarkup(), /<strong>Barbarian<\/strong><div class="dice"><button[^>]*data-index="1"[^]*<strong>Gunslinger<\/strong><div class="dice"><button[^>]*data-index="0"/);
  match.click('test-die-slot',1);
  match.click('test-die-face',2);
  match.click('test-die-slot',0);
  match.click('test-die-face',6);
  match.click('defend');
  assert.deepEqual(savedMatch().gunContest.dice,[6,2]);
  assert.match(arenaMarkup(), /<strong>Barbarian<\/strong>.*alt="2 [^"]+".*<strong>Gunslinger<\/strong>.*alt="6 [^"]+"/);
  vm.runInContext('testToggle.checked = false;',context);

  const honourAttack = start(engine, [13, 0]);
  honourAttack.players.forEach(player => { player.hand = []; });
  honourAttack.players[0].honor = 2;
  honourAttack.stage = 'defence';
  honourAttack.pending = {name: 'Katana Slice', attack: true, grossDamage: 7, damage: 7, returnDamage: 0};
  context.testMatch = plain(honourAttack);
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .65; render();', context);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 3);
  match.click('defend');
  assert.equal(savedMatch().stage, 'defenceResponse');
  assert.deepEqual(savedMatch().defenceDice, [4,4,4]);
  assert.equal(savedMatch().players[0].honor, 2);
  assert.ok(!savedMatch().response);
  assert.match(match.innerHTML, /Resolve defence/);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"|data-action="passResponse"/);

  context.testMatch = plain(honourAttack);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /Samurai · effects before the defence roll/);
  match.click('spendHonor');
  assert.equal(savedMatch().players[0].honor, 1);
  assert.equal(savedMatch().pending.grossDamage, 8);
  assert.ok(!savedMatch().response);
  assert.equal(savedMatch().stage, 'defence');
  match.click('defend');
  assert.deepEqual(savedMatch().defenceDice, [4,4,4]);
  assert.ok(!savedMatch().response);

  const savedBeforeDefence = {...plain(honourAttack),
    response: {seat: 0, action: {type: 'defend', defence: 'defence'}}};
  storage.set('dice-throne-card-pilot-v2', JSON.stringify(savedBeforeDefence));
  context = mount();
  assert.equal(savedMatch().stage, 'defence');
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 3);
  assert.doesNotMatch(match.innerHTML, /data-action="passResponse"/);
  match.click('defend');
  assert.deepEqual(savedMatch().defenceDice, [3,3,3]);

  const necro = start(engine, [0, 17]);
  necro.players[0].hand = [9, 17];
  necro.players[1].hand = [9];
  necro.stage = 'defence';
  necro.pending = {name: 'Smack', attack: true, grossDamage: 7, damage: 7, returnDamage: 0};
  context.testMatch = plain(necro);
  vm.runInContext('state = testMatch; names = heroNames(state); Math.random = () => .65; render();', context);
  assert.match(match.innerHTML, /Roll <span class="ability-name">Resist Death<\/span>/);
  assert.match(match.innerHTML, /Necromancer’s hand, 1 card, 1 playable/);
  assert.match(match.innerHTML, /Barbarian’s hand, 2 cards, 1 playable/);
  assert.match(match.innerHTML, /alt="Printed Resist Death effects"/);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['hero-17-board.webp']);
  assert.match(damageStripMarkup(), /<b>7<\/b> incoming damage/);
  assert.match(match.innerHTML, /<p><span class="ability-name">Smack<\/span><\/p>/);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 4);
  match.click('open-hand', 0);
  hand.click('select-card', 17);
  assert.doesNotMatch(hand.innerHTML, /data-action="playCard"/);
  hand.click('select-card', 9);
  assert.match(hand.innerHTML, /data-action="playCard"/);
  hand.click('playCard', 9);
  assert.equal(savedMatch().players[0].cp, 4);
  element('hand-dialog').close();
  match.click('defend');
  assert.equal(savedMatch().stage, 'defenceResponse');
  assert.deepEqual(savedMatch().defenceDice, [4,4,4,4]);
  assert.ok(!savedMatch().response);
  assert.equal((match.innerHTML.match(/src="die.webp"/g) ?? []).length, 4);
  assert.doesNotMatch(match.innerHTML, /data-action="advance-roll"|data-action="passResponse"/);
  assert.match(match.innerHTML, /data-action="resolveDefence"/);
  assert.match(match.innerHTML, /Barbarian’s hand, 1 card, 1 playable/);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['hero-17-board.webp']);
  match.click('open-hand', 0);
  hand.click('select-card', 17);
  assert.match(hand.innerHTML, /data-action="playCard"/);
  element('hand-dialog').close();
  match.click('resolveDefence');
  assert.equal(savedMatch().stage, 'damage');
  assert.ok(!savedMatch().response);

  const shadowThiefDefence = start(engine, [0, 3]);
  shadowThiefDefence.stage = 'defence';
  shadowThiefDefence.pending = plain(necro.pending);
  shadowThiefDefence.players[1].upgrades = {counterStrike:26};
  context.testMatch = plain(shadowThiefDefence);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /class="ability-name">Shadow Defense<\/strong><small>4 dice/);
  assert.match(match.innerHTML, /class="ability-name">Counter Strike II<\/strong><small>5 dice/);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['hero-3-board.webp', 'hero-3-card-26.webp']);
  match.click('choose-defence', undefined, 'data-defence="counterStrike"');
  assert.doesNotMatch(match.innerHTML, /class="ability-name">Shadow Defense/);
  assert.match(match.innerHTML, /class="ability-name">Counter Strike II<\/strong><small>5 dice/);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['hero-3-card-26.webp']);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 5);
  context = mount();
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 5);
  assert.match(match.innerHTML, /Roll <span class="ability-name">Counter Strike II<\/span>/);
  match.click('change-defence');
  assert.doesNotMatch(match.innerHTML, /class="die empty"/);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['hero-3-board.webp', 'hero-3-card-26.webp']);
  match.click('choose-defence', undefined, 'data-defence="shadowDefence"');
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 4);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['hero-3-board.webp']);
  match.click('skipDefence');
  assert.equal(savedMatch().stage, 'damage');
  assert.equal(savedMatch().uiDefenceChoice, undefined);

  for (const [hero, kind, expectedCount, upgrades] of [
    [3, 'shadowDefence', 4],
    [3, 'shadowDefence', 5, {shadowDefence:25}],
    [3, 'counterStrike', 5],
    [30, 'counterpunch', 3],
    [30, 'spiderSense', 2]
  ]) {
    const defending = start(engine, [0, hero]);
    defending.stage = 'defence';
    defending.pending = plain(necro.pending);
    defending.players.forEach(player => {player.hand = [];});
    if (upgrades) defending.players[1].upgrades = upgrades;
    context.testMatch = plain(defending);
    vm.runInContext(`state = testMatch; names = heroNames(state);
      globalThis.defenceDiceCalls = 0;
      Math.random = () => { defenceDiceCalls++; return .65; };
      render();`, context);
    assert.deepEqual(savedMatch().defenceDice, []);
    assert.equal((match.innerHTML.match(/data-action="choose-defence"/g) ?? []).length, 2, kind);
    assert.doesNotMatch(match.innerHTML, /class="die empty"|data-action="defend"/, kind);
    match.click('choose-defence', undefined, `data-defence="${kind}"`);
    assert.equal(savedMatch().stage, 'defence', kind);
    assert.deepEqual(savedMatch().defenceDice, [], kind);
    assert.equal(context.defenceDiceCalls, 0, kind);
    assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, expectedCount, kind);
    assert.equal((match.innerHTML.match(/data-action="defend"/g) ?? []).length, 1, kind);
    assert.doesNotMatch(match.innerHTML, /data-action="choose-defence"/, kind);
    match.click('defend', undefined, `data-defence="${kind}"`);
    assert.equal(context.defenceDiceCalls, expectedCount, kind);
    assert.equal(savedMatch().uiDefenceChoice, undefined, kind);
    assert.deepEqual(savedMatch().defenceDice, Array(expectedCount).fill(4), kind);
    assert.equal((match.innerHTML.match(/src="die.webp"/g) ?? []).length, expectedCount, kind);
    assert.doesNotMatch(match.innerHTML, /class="die empty"|data-action="advance-roll"|data-action="passResponse"/, kind);
    assert.match(match.innerHTML, /data-action="resolveDefence"/, kind);
  }

  const werewolfDefence = start(engine, [0, 18]);
  werewolfDefence.stage = 'defence';
  werewolfDefence.pending = plain(necro.pending);
  werewolfDefence.players[1].werewolf = true;
  context.testMatch = plain(werewolfDefence);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /alt="Printed Backslash effects"/);
  assert.doesNotMatch(match.innerHTML, /aria-label="Rolled ability effects"/);
  assert.deepEqual(match.abilityScans.map(scan => scan.src), ['werewolf-board.webp']);

  const priority = {...plain(necro), response: {seat: 1}};
  context.testMatch = priority;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /Barbarian’s hand, 2 cards, 0 playable/);
  assert.match(match.innerHTML, /Necromancer’s hand, 1 card, 1 playable/);
  assert.match(match.innerHTML, /class="ability-name">Resist Death/);

  for (let hero = 0; hero < engine.names.length; hero++) {
    const defending = start(engine, [0, hero]);
    defending.stage = 'defence';
    defending.pending = plain(necro.pending);
    context.testMatch = plain(defending);
    const reference = vm.runInContext('state = testMatch; defenceReference();', context);
    assert.match(reference, /class="ability-name">[^<]+<\/strong><small>[^<]+<\/small>/, engine.names[hero]);
    assert.match(reference, /data-ability-scan data-seat="1" data-card=""/, engine.names[hero]);
    assert.doesNotMatch(reference, /NaN|Infinity/, engine.names[hero]);
  }

  context.testMatch = start(engine, [27, 39], 0, true);
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-deck', 0);
  assert.match(deck.innerHTML, /<details class="deck-group"><summary>Spells<\/summary>/);
  assert.match(deck.innerHTML, /Flames of Faltine<small>Prepared<\/small><small>Starts prepared<\/small>/);
  assert.match(deck.innerHTML, /Hosts of Hoggoth!<small>[^<]+<\/small><small>Promo<\/small>/);
  deck.click('inspect-card', 1);
  assert.equal(element('viewer-image').src, 'marvel-card-1.webp');
  element('viewer').close();
  const sorcererList = deck.innerHTML;
  element('deck-dialog').close();
  vm.runInContext('state.players[0].deck.reverse(); render();', context);
  match.click('open-deck', 0);
  assert.equal(deck.innerHTML, sorcererList);
  element('deck-dialog').close();
  match.click('open-deck', 1);
  assert.match(deck.innerHTML, /<summary>Rage<\/summary>/);
  assert.equal((deck.innerHTML.match(/<span>Recovery ×2<small>/g) ?? []).length, 1);
  assert.equal((deck.innerHTML.match(/<span>Frenzy ×2<small>/g) ?? []).length, 1);
  assert.match(deck.innerHTML, /<span>Astonishing Recovery<small>/);
  assert.match(deck.innerHTML, /Feral!<small>[^<]+<\/small><small>Promo<\/small>/);
  deck.click('inspect-card', 27);
  assert.equal(element('viewer-image').src, 'hero-39-card-27.webp');
  element('viewer').close();
  element('deck-dialog').close();

  context.testMatch = start(engine, [22, 0]);
  const miner = context.testMatch.players[0];
  miner.deck = [...miner.deck, ...miner.hand].filter(id => ![19, 20, 21, 34].includes(id));
  miner.hand = [19];
  miner.discard = [20, 34];
  miner.forgeOre = [21];
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('open-deck', 0);
  assert.match(deck.innerHTML, /<summary>Ore<\/summary>/);
  assert.equal((deck.innerHTML.match(/<span>Gold Ore ×9<small>Draw pile ×6 · In hand ×1 · In discard ×1 · In the Forge ×1<\/small>/g) ?? []).length, 1);
  assert.equal((deck.innerHTML.match(/<span>Diamond Ore ×6<small>Draw pile ×6<\/small>/g) ?? []).length, 1);
  assert.match(deck.innerHTML, /<summary>Discard pile<\/summary>[\s\S]*<span>Ultimanium Ore<small>In discard<\/small>/);
  element('deck-dialog').close();

  storage.clear();
  context = mount();
  assert.match(match.innerHTML, /Set up a match/);
  const heroGroups = element('hero-groups');
  heroGroups.parentElement = {scrollTop: 0};
  element('change-hero-0').activate();
  assert.equal((heroGroups.innerHTML.match(/Complexity [1-6]\/6/g) ?? []).length, 45);
  const portraitPaths = Array.from(heroGroups.innerHTML.matchAll(/class="hero-portrait" src="\.\/(portraits\/[^"]+)"/g),
    ([, source]) => source);
  assert.equal(portraitPaths.length, 45);
  assert.equal(new Set(portraitPaths).size, 45);
  assert.ok(portraitPaths.every(source => fs.existsSync(path.join(docs, source))));
  assert.match(heroGroups.innerHTML, /portraits\/treant\.webp"[^>]*><span>Treant<\/span>/);
  assert.match(heroGroups.innerHTML, /<span>Barbarian<\/span><small>Complexity 1\/6<\/small>/);
  assert.match(heroGroups.innerHTML, /<span>Treant<\/span><small>Complexity 6\/6<\/small>/);
  element('hero-picker').close();
  element('change-hero-1').activate();
  vm.runInContext('Math.random = () => .99;', context);
  element('random-hero').activate();
  assert.equal(element('setup-hero-0').textContent, 'Barbarian');
  assert.equal(element('setup-hero-1').textContent, 'Deadpool');
  assert.equal(element('setup-portrait-0').src, './portraits/barbarian.webp');
  assert.equal(element('setup-portrait-1').src, './portraits/deadpool.webp');
  assert.ok(!element('hero-picker').open);
  element('change-hero-1').activate();
  vm.runInContext('Math.random = () => .03;', context);
  element('random-hero').activate();
  assert.equal(element('setup-hero-1').textContent, 'Moon Elf');
  assert.equal(element('setup-portrait-1').src, './portraits/moon-elf.webp');
  vm.runInContext('Math.random = () => .37;', context);
  element('reset').activate();
  assert.match(match.innerHTML, /Roll for initiative/);
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 2);
  match.click('roll-request');
  assert.match(match.innerHTML, /Roll again to break the tie/);
  assert.match(match.innerHTML, /Barbarian rolled 3[\s\S]*Moon Elf rolled 3/);
  assert.equal(savedMatch().players, undefined);
  match.click('advance-roll');
  assert.equal((match.innerHTML.match(/class="die empty"/g) ?? []).length, 2);
  vm.runInContext('const initiative = [.9, .1]; Math.random = () => initiative.shift() ?? .37;', context);
  match.click('roll-request');
  assert.match(match.innerHTML, /Barbarian rerolled 6[\s\S]*Moon Elf rerolled 1/);
  assert.match(match.innerHTML, /data-action="advance-roll"[^>]*>Start match/);
  assert.equal((match.innerHTML.match(/class="reroll-badge"/g) ?? []).length, 2);
  assert.equal(savedMatch().players, undefined);
  context = mount();
  assert.match(match.innerHTML, /Barbarian rerolled 6[\s\S]*Moon Elf rerolled 1/);
  match.click('advance-roll');
  const begun = savedMatch();
  assert.equal(begun.active, 0);
  assert.equal(begun.uiRollRequest, undefined);
  assert.match(begun.log.at(-1), /Barbarian 6, Moon Elf 1/);

  const toggle = element('test-mode');
  const toggleTestMode = checked => {
    toggle.checked = checked;
    toggle.activate('change');
  };
  const pickFace = (slot, face) => {
    match.click('test-die-slot', slot);
    match.click('test-die-face', face);
  };
  toggleTestMode(true);
  match.click('test-vitals', 1);
  element('test-hp').valueAsNumber = 8;
  element('test-cp').valueAsNumber = 7;
  element('test-vitals-form').activate('submit', {preventDefault() {}});
  assert.equal(savedMatch().players[1].hp, 8);
  assert.equal(savedMatch().players[1].cp, 7);
  context = mount();
  assert.equal(toggle.checked, false);
  assert.doesNotMatch(match.innerHTML, /data-action="test-vitals"/);
  assert.equal(savedMatch().players[1].hp, 8);
  toggleTestMode(true);

  const serenity = vm.runInContext("deckCardIds(4,false).find(id => cardInfo(4,id).name === 'Serenity II')", context);
  for (const [stage, pile] of [['main1','deck'], ['main','discard']]) {
    const monkMatch = start(engine, [4, 0]);
    monkMatch.stage = stage;
    const player = monkMatch.players[0];
    player.deck = [...player.deck, ...player.hand].filter(id => id !== serenity);
    player.hand = [];
    player[pile].push(serenity);
    player.cp = 2;
    context.testMatch = monkMatch;
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    vm.runInContext(`openDeck(0, '${pile === 'deck' ? 'draw' : 'discard'}');`, context);
    deck.click('test-pile-card', serenity);
    const updated = savedMatch().players[0];
    assert.equal(updated.upgrades.defence, serenity);
    assert.equal(updated.cp, 0);
    assert.equal(updated[pile].includes(serenity), false);
    assert.deepEqual(updated.hand, []);
  }

  const psylockeMatch = start(engine, [36, 0]);
  psylockeMatch.stage = 'offence';
  context.testMatch = psylockeMatch;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /Offensive Roll/);
  assert.equal((match.innerHTML.match(/data-action="test-die-slot"/g) ?? []).length, 6);
  match.click('test-die-slot', 5);
  assert.match(match.innerHTML, /data-action="test-die-face"[^>]+><img src="manifest-6.webp"/);
  match.click('test-die-face', 6);
  for (let slot = 0; slot < 5; slot++) pickFace(slot, slot + 1);
  assert.equal(savedMatch().attempts, 0);
  match.click('roll');
  assert.deepEqual(savedMatch().dice, [1, 2, 3, 4, 5]);
  assert.equal(savedMatch().players[0].manifestDie, 6);
  match.click('hold', 0);
  match.click('test-edit-faces');
  pickFace(0, 2);
  assert.deepEqual(savedMatch().dice, [2, 2, 3, 4, 5]);
  assert.equal(savedMatch().held[0], true);
  assert.equal(savedMatch().attempts, 1);
  match.click('test-edit-faces');
  match.click('roll');
  assert.match(match.innerHTML, /Offensive Roll/);
  assert.equal((match.innerHTML.match(/data-action="test-die-slot"/g) ?? []).length, 4);
  pickFace(0, 6);
  match.click('test-dice-cancel');
  assert.deepEqual(savedMatch().dice, [2, 2, 3, 4, 5]);
  match.click('roll');
  for (let slot = 0; slot < 4; slot++) pickFace(slot, 6);
  match.click('test-dice-confirm');
  assert.deepEqual(savedMatch().dice, [2, 6, 6, 6, 6]);

  vm.runInContext('state.players[0].hand=[psylocke.constructId]; render();',context);
  match.click('open-hand',0);
  hand.click('select-card',27);
  hand.click('playCard',27);
  assert.equal((match.innerHTML.match(/data-action="test-die-slot"/g) ?? []).length,1);
  assert.match(match.innerHTML,/aria-label="Manifest die, choose face"/);
  match.click('test-die-slot',0);
  assert.equal((match.innerHTML.match(/data-action="test-die-face"[^>]+><img src="manifest-[1-6]\.webp"/g) ?? []).length,6);
  match.click('test-die-face',4);
  match.click('test-dice-confirm');
  assert.match(match.innerHTML,/src="manifest-4\.webp" alt="Manifest die rerolled 4"/);
  match.click('advance-roll');
  assert.equal(savedMatch().players[0].manifestDie,4);
  assert.deepEqual(savedMatch().dice,[2,6,6,6,6]);

  for (const attempt of [0,1]) {
    const abilityMatch = start(engine, [0, 1]);
    Object.assign(abilityMatch, {stage:'offence', attempts:attempt, dice:attempt ? [1,1,1,1,1] : [],
      held:attempt ? [true,false,false,false,false] : []});
    context.testMatch = abilityMatch;
    vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
    const ultimate = vm.runInContext("abilitiesFor(state,0).findIndex(ability=>ability.type==='ultimate')", context);
    match.click('test-ability', ultimate, 'data-test-ready="false"');
    assert.equal(savedMatch().stage, 'announce');
    assert.deepEqual(savedMatch().dice, [6,6,6,6,6]);
    assert.equal(savedMatch().pending.ultimate, true);
    assert.equal(savedMatch().attempts, 1);
    assert.equal(savedMatch().held[0], !!attempt);
  }

  // A prepared first roll can exercise every offensive ability on a fresh board.
  const solved = vm.runInContext(`HEROES.reduce((total, _, hero) => {
    state = createMatch((() => { const faces = [6,1]; return () => faces.shift(); })(),
      {heroes:[hero,(hero+1)%HEROES.length]});
    state.stage = 'offence';
    return total + abilitiesFor(state,0).filter(ability => {
      const dice = diceForTestAbility(ability);
      if (!dice && ability.name === 'Maelstrom') {
        state.stormDice = {count:1, hero:(hero+1)%HEROES.length, indices:[5]};
        const straight = diceForTestAbility(ability);
        if (!straight || !qualifies(ability,straight,hero)) throw new Error(ability.name);
        delete state.stormDice;
        return true;
      }
      if (!dice || !qualifies(ability,dice,hero)) throw new Error(ability.name);
      return true;
    }).length;
  },0)`, context);
  assert.ok(solved >= 350);

  const frozenMatch = start(engine, [0, 35]);
  Object.assign(frozenMatch, {stage:'offence', attempts:1, dice:[1,2,3,4,5], held:[false,false,false,false,false],
    iceFirstRoll:{seat:0,phase:0,values:[1,2,3,4,5],selected:[0]}});
  frozenMatch.players[0].diceCube = 1;
  context.testMatch = frozenMatch;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  match.click('test-edit-faces');
  assert.match(match.innerHTML, /class="die frozen" aria-label="Die 1, frozen"/);
  assert.doesNotMatch(match.innerHTML, /data-action="test-die-slot"[^>]*data-index="0"/);
  const frozenUltimate = vm.runInContext("abilitiesFor(state,0).findIndex(ability=>ability.type==='ultimate')", context);
  match.click('test-ability', frozenUltimate);
  assert.equal(savedMatch().stage, 'offence');
  assert.deepEqual(savedMatch().dice,[1,2,3,4,5]);
  assert.match(match.innerHTML,/This ability cannot be matched/);
  match.click('test-edit-faces');

  const defenceMatch = start(engine, [0, 4]);
  Object.assign(defenceMatch, {stage:'defence', pending:{name:'Bludgeon',attack:true, damage:6, grossDamage:6}, dice:[1,1,1,1,1]});
  context.testMatch = defenceMatch;
  vm.runInContext('state = testMatch; names = heroNames(state); render();', context);
  assert.match(match.innerHTML, /Defensive Roll/);
  const defenceSlots = (match.innerHTML.match(/data-action="test-die-slot"/g) ?? []).length;
  assert.ok(defenceSlots > 0);
  for (let slot = 0; slot < defenceSlots; slot++) pickFace(slot, slot + 1);
  match.click('defend');
  assert.deepEqual(savedMatch().defenceDice, Array.from({length:defenceSlots}, (_, i)=>i+1));

  const rerollMatch = start(engine, [0, 1]);
  const barbarian = rerollMatch.players[0];
  barbarian.deck = [...barbarian.deck, ...barbarian.hand].filter(id => id !== 12);
  barbarian.deck.push(12);
  barbarian.hand = [];
  barbarian.cp = 4;
  Object.assign(rerollMatch, {stage:'offence', attempts:1, dice:[1,2,3,4,5], held:[false,false,false,false,false]});
  context.testMatch = rerollMatch;
  vm.runInContext("state = testMatch; names = heroNames(state); render(); openDeck(0,'draw');", context);
  deck.click('test-pile-card', 12);
  match.click('pick-card-die', 0);
  match.click('pick-card-die', 3);
  match.click('confirm-card-dice');
  pickFace(0, 6);
  match.click('test-dice-confirm');
  assert.deepEqual(savedMatch().dice, [1, 2, 3, 4, 5]);
  assert.equal(savedMatch().players[0].deck.includes(12), true);
  pickFace(0, 6);
  match.click('test-dice-confirm');
  assert.deepEqual(savedMatch().dice, [6, 2, 3, 6, 5]);
  assert.equal(savedMatch().players[0].discard.includes(12), true);
  assert.equal(savedMatch().players[0].cp, 3);

  element('reset').activate();
  assert.match(match.innerHTML, /Match setup/);
  pickFace(0,6);
  pickFace(1,1);
  match.click('roll-request');
  assert.match(match.innerHTML, /data-action="advance-roll"[^>]*>Start match/);
  match.click('advance-roll');
  assert.equal(savedMatch().active,0);

  // Integration launch uses the existing initiative flow; linked games remain manual to record in v1 foundation.
  const bridge = context.DTBridge;
  assert.deepEqual(plain(bridge.ids), plain(engine.names).map(n=>n.toLowerCase().replaceAll(' ','-')));
  const launch = {v:1,type:'launch',ticketId:'ticket-1',matchId:'match-1',gameIndex:1,heroes:['gambit','samurai'],health:[50,50],initiative:'game-roll'};
  const launchHash = new URL(bridge.url(launch,'launch')).hash;
  globals.location.hash=launchHash;
  const before=JSON.stringify(savedMatch());
  context.confirm=()=>false;
  vm.runInContext('acceptBridgeLaunch()',context);
  assert.equal(JSON.stringify(savedMatch()),before,'Declining replacement preserves the existing game');
  assert.equal(globals.location.hash,'');
  context.confirm=()=>true;
  globals.location.hash=launchHash;
  vm.runInContext('acceptBridgeLaunch()',context);
  assert.deepEqual(savedMatch().uiRollRequest.setup.heroes,[33,13]);
  assert.equal(savedMatch().uiRollRequest.setup.promo,false);
  assert.deepEqual(savedMatch().uiBridgeTicket,launch);
  assert.equal(savedMatch().players,undefined);
  assert.equal(savedMatch().uiStartSeat,null);
  assert.equal(toggle.checked,false);
  assert.match(match.innerHTML,/Roll for initiative/);
  assert.match(element('bridge-status').textContent,/Gambit vs Samurai · Game 2/);
  vm.runInContext('Math.random=()=>.37',context);
  match.click('roll-request');
  assert.match(match.innerHTML,/Roll again to break the tie/);
  match.click('advance-roll');
  vm.runInContext('const bridgeFaces=[.1,.9];Math.random=()=>bridgeFaces.shift()??.37',context);
  match.click('roll-request');
  match.click('advance-roll');
  assert.equal(savedMatch().uiStartSeat,1);
  assert.equal(savedMatch().active,1);
  assert.match(element('bridge-status').textContent,/Samurai starts/);
  assert.deepEqual(savedMatch().players.map(p=>p.hero),[33,13]);
  assert.equal(savedMatch().players[1].honor,1,'Normal starter-specific setup still occurs');
  vm.runInContext('state.active=0;state.turn=2;render()',context);
  assert.equal(savedMatch().uiStartSeat,1,'Starter is independent of the current active player');
  const ongoing=JSON.stringify(savedMatch());
  globals.location.hash=launchHash;
  vm.runInContext('acceptBridgeLaunch()',context);
  assert.equal(JSON.stringify(savedMatch()),ongoing,'Reopening the same ticket does not restart the game');
  context=mount();
  assert.equal(savedMatch().uiStartSeat,1);
  assert.deepEqual(savedMatch().uiBridgeTicket,launch);
  vm.runInContext('openTournamentManager(true)',context);
  assert.deepEqual(plain(bridge.read(new URL(globals.location.destination).hash,'return')),plain(bridge.returnTicket(launch)));
  element('open-tournament-manager').activate();
  assert.equal(globals.location.destination,bridge.MANAGER_URL);
  globals.location.hash='#dt-bridge='+encodeURIComponent(JSON.stringify({...launch,v:99}));
  const errors=[];context.alert=message=>errors.push(message);
  vm.runInContext('acceptBridgeLaunch()',context);
  assert.equal(errors.length,1);
  assert.equal(JSON.stringify(savedMatch()),ongoing);
  element('reset').activate();
  assert.equal(savedMatch().uiBridgeTicket,null,'Ordinary new games do not inherit fixture identity');
  assert.equal(savedMatch().uiStartSeat,null);
  // Complete a newly launched fixture and persist the result independently of gameplay state.
  const linked={...launch,ticketId:'ticket-result',gameIndex:0,matchUpdatedAt:'2026-11-30T12:00:00Z',revisionCount:0};
  globals.location.hash=new URL(bridge.url(linked,'launch')).hash;
  vm.runInContext('acceptBridgeLaunch()',context);
  vm.runInContext('Math.random=(()=>{let n=0;return ()=>++n%2?.1:.9})()',context);
  match.click('roll-request');match.click('advance-roll');
  vm.runInContext("setTrackedHealth(state.players[0],0);setTrackedHealth(state.players[1],7);setTrackedCP(state.players[0],2);setTrackedCP(state.players[1],4);state.turn=17;detailDamage(state,0,'primary','Sabre',1,11,9,9);logDamageTotal(state,0,'Sabre',11,9);state.active=0;state.stage='finished';state.winner='Samurai wins';render()",context);
  const outbox=()=>JSON.parse(storage.get('dt-offline-result-outbox-v1'));
  const captured=outbox().pending.at(-1);
  assert.equal(captured.link.ticketId,'ticket-result');assert.equal(captured.outcome,'samurai');
  assert.deepEqual(captured.telemetryAchievementPeaks,{v:1,players:[
    {turnDamage:[0,0],prevention:[2,17],returned:[0,0],healing:0,turnHealing:[0,0]},
    {turnDamage:[9,17],prevention:[0,0],returned:[0,0],healing:0,turnHealing:[0,0]}
  ]});
  assert.deepEqual(plain(bridge.read(new URL(bridge.url(captured,'result')).hash,'result')).telemetryAchievementPeaks,captured.telemetryAchievementPeaks);
  assert.equal(captured.starterId,'samurai');assert.deepEqual(captured.health,[0,7]);assert.deepEqual(captured.cp,[2,4]);assert.equal(captured.turns,17);assert.equal(captured.testUsed,false);assert.equal(captured.telemetry.v,1);assert.equal(captured.telemetryDetail.v,1);assert.ok(bridge.decodeDetail(captured.telemetryDetail));assert.deepEqual(captured.telemetry.timeline.at(-1),[17,0,7]);assert.deepEqual(captured.telemetry.players.map(p=>p.hpLost),linked.health.map((hp,i)=>hp-[0,7][i]));
  const count=outbox().pending.length;
  vm.runInContext('render()',context);assert.equal(outbox().pending.length,count);
  context=mount();assert.equal(outbox().pending.length,count);
  globals.location.hash=new URL(bridge.url(bridge.receipt(captured.resultId),'ack')).hash;
  vm.runInContext('acceptBridgeLaunch()',context);assert.ok(!outbox().pending.some(r=>r.resultId===captured.resultId));
  context=mount();assert.ok(!outbox().pending.some(r=>r.resultId===captured.resultId));
  // Full result capture must carry the actual Cyclops transfer and removal
  // packet, not just a unit-test packet constructed manually.
  vm.runInContext(`state=createMatch((()=>{let n=0;return ()=>n++===0?6:1;})(),{heroes:[0,32],trackStatistics:true,random:()=>.37,rules:'jan2027'});
    names=heroNames(state);bridgeTicket=null;startSeat=0;resultId='removal-transfer-e2e';capturedResult=null;testUsed=false;testToggle.checked=false;rollRequest=null;
    state.stage='main';state.players.forEach(p=>{p.hand=[];p.cp=10;});
    grantStatus(state.players[1],'support');grantStatus(state.players[1],'battlePlan');
    grantStatus(state.players[1],'cleanse');grantStatus(state.players[1],'burn',1,0);
    state.players[0].hand=[1,7];
    for(const [id,status] of [[1,'support'],[7,'battlePlan']]){
      const choice=cardChoices(state,0,id).findIndex(c=>c.target===1&&c.status===status);
      if(choice<0)throw Error('Missing removal choice');
      state=transition(state,{type:'playCard',seat:0,id,choice},()=>3,()=>.37,true);
    }
    state.active=1;state.stage='offence';state=transition(state,{type:'useCleanse',status:'burn'},()=>3,()=>.37,true);
    setTrackedHealth(state.players[1],0);state.stage='finished';state.winner='Barbarian wins';render();`,context);
  const removalResult=outbox().pending.find(r=>r.resultId==='removal-transfer-e2e');
  assert.ok(removalResult?.telemetryRemovals,'Actual completed result retains reason telemetry');
  assert.ok(removalResult.telemetryMechanics);
  const removed=bridge.decodeRemovals(removalResult.telemetryRemovals);
  const namedRemovals=removed.rows.map(([holder,actor,reason,token,source,amount,count])=>[holder,actor,bridge.removalReasons[reason],removed.names[token],removed.names[source],amount,count]);
  assert.ok(namedRemovals.some(r=>JSON.stringify(r)===JSON.stringify([1,0,'Transferred','Support','Transference!',1,1])));
  assert.ok(namedRemovals.some(r=>JSON.stringify(r)===JSON.stringify([1,0,'Deliberate removal','Battle Plan','Buh, Bye!',1,1])));
  assert.ok(namedRemovals.some(r=>JSON.stringify(r)===JSON.stringify([1,1,'Deliberate removal','Burn','Cleanse',1,1])));
  assert.ok(!namedRemovals.some(r=>r[2]==='Unclassified decrease'&&r[3]==='Support'));
  if(process.env.DT_REMOVAL_FIXTURE_OUT)fs.writeFileSync(process.env.DT_REMOVAL_FIXTURE_OUT,JSON.stringify(removalResult,null,2)+'\n');
  // Test-mode use survives turning it off and survives a new game/reload in the outbox.
  element('reset').activate();
  vm.runInContext('Math.random=(()=>{let n=0;return ()=>++n%2?.9:.1})()',context);
  match.click('roll-request');match.click('advance-roll');
  toggle.checked=true;toggle.activate('change');toggle.checked=false;toggle.activate('change');
  vm.runInContext("state.players[0].hp=0;state.players[1].hp=0;state.stage='finished';state.winner='Draw';render()",context);
  const standalone=outbox().pending.at(-1);assert.equal(standalone.link,null);assert.equal(standalone.outcome,'draw');assert.equal(standalone.testUsed,true);assert.equal(standalone.telemetry,undefined);assert.equal(standalone.telemetryDetail,undefined);assert.equal(standalone.telemetryAchievementPeaks,undefined);
  element('reset').activate();context=mount();assert.ok(outbox().pending.some(r=>r.resultId===standalone.resultId));
  // Autosave failure on an ordinary game is visible and retryable; never overwrite unreadable data on startup.
  const realSet=globals.localStorage.setItem;
  globals.localStorage.setItem=(key,value)=>{if(key==='dice-throne-card-pilot-v2')throw Error('QuotaExceeded');realSet(key,value);};
  vm.runInContext('render()',context);
  assert.equal(element('save-status').hidden,false);assert.match(element('save-status').textContent,/could not be saved locally/);
  globals.localStorage.setItem=realSet;
  assert.equal(element('save-status').child.textContent,'Retry saving');element('save-status').child.activate();assert.equal(element('save-status').hidden,true);
  const oldGame=storage.get('dice-throne-card-pilot-v2');
  storage.set('dice-throne-card-pilot-v2','{unreadable');context=mount();
  assert.equal(storage.get('dice-throne-card-pilot-v2'),'{unreadable');assert.match(element('save-status').textContent,/could not be read/);
  context.confirm=()=>false;element('reset').activate();assert.equal(storage.get('dice-throne-card-pilot-v2'),'{unreadable');
  context.confirm=()=>true;element('reset').activate();assert.ok(savedMatch().uiRollRequest.setup);assert.equal(element('save-status').hidden,true);
  // Receipt failure must retain the handover link and leave the pending result intact.
  const ackHash=new URL(bridge.url(bridge.receipt(standalone.resultId),'ack')).hash;
  globals.location.hash=ackHash;const receiptErrors=[];context.alert=msg=>receiptErrors.push(msg);
  globals.localStorage.setItem=(key,value)=>{if(key==='dt-offline-result-outbox-v1')throw Error('QuotaExceeded');realSet(key,value);};
  vm.runInContext('acceptBridgeLaunch()',context);assert.equal(globals.location.hash,ackHash);assert.ok(outbox().pending.some(r=>r.resultId===standalone.resultId));assert.match(receiptErrors[0],/receipt could not be saved/);
  globals.localStorage.setItem=realSet;globals.location.hash='';
  const januaryMatch = start(engine, [0,1]);
  Object.assign(januaryMatch, {rules:'jan2027',stage:'offence',dice:[1,1,1,2,4],attempts:1});
  januaryMatch.players.forEach(p=>{p.noDeckReshuffle=true;p.hand=[9];});
  const announced = step(engine,januaryMatch,'declare',{ability:'Smack'});
  storage.set('dice-throne-card-pilot-v2',JSON.stringify(announced));context=mount();
  assert.match(match.innerHTML,/Moon Elf’s hand, 1 card, 0 playable/);
  match.click('accept');
  assert.match(match.innerHTML,/Moon Elf can respond/);
  assert.match(match.innerHTML,/Moon Elf’s hand, 1 card, 1 playable/);
  assert.match(match.innerHTML,/data-action="passResponse"[^>]*>Pass<\/button>/);
  context=mount();
  assert.equal(savedMatch().response.january,'offence');
  match.click('passResponse');
  assert.equal(savedMatch().stage,'targeting');
  assert.doesNotMatch(match.innerHTML,/data-action="passResponse"/);
  match.click('resolveTarget');
  assert.equal(savedMatch().stage,'defence');
  assert.doesNotMatch(match.innerHTML,/data-action="passResponse"/);

  const seraphUpkeep = start(engine, [10,1]);
  Object.assign(seraphUpkeep, {rules:'jan2027',stage:'upkeep'});
  Object.assign(seraphUpkeep.players[0], {hp:2,hand:[],burn:true,holyPresence:2});
  Object.assign(seraphUpkeep.players[1], {hp:2,hand:[],evasive:1});
  storage.set('dice-throne-card-pilot-v2',JSON.stringify(seraphUpkeep));context=mount();
  assert.match(match.innerHTML, /Choose the next Upkeep effect/);
  match.click('chooseUpkeepEffect',undefined,'data-status="holyPresence"');
  context=mount();
  assert.match(match.innerHTML, /Apply Holy Presence/);
  match.click('resolveUpkeep');
  assert.match(damageStripMarkup(),/data-player="0"[^]*<b>2<\/b> incoming damage[^]*Upkeep damage[^]*data-player="1"[^]*Moon Elf[^]*<b>2<\/b> incoming damage[^]*Upkeep damage/);
  assert.doesNotMatch(match.innerHTML,/data-action="evadeUpkeep"/);
  match.click('resolveUpkeep');
  assert.match(match.innerHTML,/Moon Elf can respond/);
  assert.match(match.innerHTML,/data-action="evadeUpkeep"/);
  context=mount();
  match.click('passResponse');
  assert.equal(savedMatch().winner,'Draw');
  // Retired game context cannot persist gameplay or consume receipt hashes.
  storage.set('dice-throne-card-pilot-v2',oldGame);context=mount();context.DTGameSession.active=false;
  const beforeRetired=storage.get('dice-throne-card-pilot-v2'),beforeQueue=storage.get('dt-offline-result-outbox-v1');
  globals.location.hash=new URL(bridge.url(bridge.receipt(standalone.resultId),'ack')).hash;
  vm.runInContext('render();acceptBridgeLaunch();beginInitiative()',context);
  assert.equal(storage.get('dice-throne-card-pilot-v2'),beforeRetired);assert.equal(storage.get('dt-offline-result-outbox-v1'),beforeQueue);assert.ok(globals.location.hash);
  console.log('Game storage: ordinary autosave warning and retry, unreadable record preservation, explicit replacement and retired-writer protection passed.');
  console.log('Result transfer: linked capture, actual starter, persistent outbox, acknowledgement, no resurrection, standalone draw and Test-mode tracking passed.');
  console.log('Integration: 45 character IDs, launch/reload, replacement refusal, tied initiative, actual starter, return and reset checks passed.');
}

checkMatchInterface();
const turnBoundaries = turnBoundaryResults(engine);
const rollTiming = rollTimingResults(engine);
const damageChecks = damageResults(engine);
console.log('Match interface, Positive statuses, transfers, turn lifecycle, roll timing and damage checks passed.');

if (baseline) {
  const old = loadEngine(path.resolve(baseline));
  let comparisons = 0;
  let transitions = 0;
  const compare = (before, after, label) => {
    assert.deepEqual(plain(after), plain(before), label);
    comparisons++;
  };
  const run = (state, type, extra, roll) => {
    const before = step(old, plain(state), type, extra, roll);
    const after = step(engine, plain(state), type, extra, roll);
    compare(before, after, `${state.stage} → ${type}`);
    transitions++;
    return after;
  };
  compare(transferResults(old), transfers, 'Resolved transfers preserve source and countdown');
  transitions += transfers.length;
  const previousBoundaries = turnBoundaryResults(old);
  for (const [index, state] of turnBoundaries.entries()) {
    compare(previousBoundaries[index], state, `Turn boundary ${index + 1}`);
  }
  transitions += turnBoundaries.length;
  const previousRollTiming = rollTimingResults(old);
  for (const [index, snapshot] of rollTiming.entries()) {
    compare(previousRollTiming[index], snapshot, `Roll timing scenario ${index + 1}`);
  }
  const previousDamage = damageResults(old);
  for (const [index, result] of damageChecks.entries()) {
    compare(previousDamage[index], result, `Damage scenario ${index + 1}`);
  }
  compare(old.names, engine.names, 'Hero identities and order');
  compare(old.leafletKeys, engine.leafletKeys, 'Positive status catalogue and order');

  const phases = ['passResponse', 'resolveUpkeep', 'collectSynth', 'resolveArtRoll', 'reposition',
    'horseUpkeep', 'gambitHighStakes', 'gambitResolveRoll', 'gambitContinue', 'alchemistUpkeep',
    'alchemistChoice', 'forgeUpkeep', 'forgeMineChoice', 'unearth', 'begin', 'accept',
    'rollEffect', 'resolveEffect', 'resolveTarget', 'defend', 'resolveDefence', 'settle',
    'continueHit', 'skipCombo', 'endMain', 'next'];
  for (const hero of engine.names.keys()) {
    for (const active of [0, 1]) {
      const heroes = active === 0 ? [hero, (hero + 1) % 45] : [(hero + 1) % 45, hero];
      const first = start(engine, heroes, active, !!active);
      compare(start(old, heroes, active, !!active), first, `Opening state for hero ${hero}`);
      compare(finishMain(old, plain(first)), finishMain(engine, plain(first)), `Later entry for opponent of hero ${hero}`);
      for (const pattern of [[1, 2, 3, 4, 5], [1, 1, 1, 1, 1], [6, 6, 6, 6, 6]]) {
        let state = plain(first);
        for (let index = 0; index < 32 && state.turn === 1; index++) {
          const legal = engine.legal(state);
          compare(old.legal(state), legal, 'Legal actions');
          compare(old.rollContext(state), engine.rollContext(state), 'Visible roll context');
          compare(old.rollPhase(state), engine.rollPhase(state), 'Roll Phase eligibility');
          compare(old.isSelling(state), engine.isSelling(state), 'Selling eligibility');
          compare(old.actor(state), engine.actor(state), 'Acting seat');
          const cardSeat = engine.cardActor(state);
          compare(old.cardActor(state), cardSeat, 'Responding seat');
          for (const id of state.players[cardSeat].hand) {
            compare(old.cardChoices(state, cardSeat, id), engine.cardChoices(state, cardSeat, id), `Card choices for ${id}`);
          }
          compare(old.tokenChoices(state, cardSeat), engine.tokenChoices(state, cardSeat), 'Token choices');
          let next;
          if (legal.declare?.length) {
            next = run(state, 'declare', {ability: legal.declare.at(-1)});
          } else if (legal.roll && state.attempts === 0) {
            let offset = 0;
            const tape = () => pattern[offset++ % pattern.length];
            const before = step(old, state, 'roll', {}, tape);
            offset = 0;
            next = step(engine, state, 'roll', {}, tape);
            compare(before, next, 'Offensive roll');
            transitions++;
          } else {
            const action = (legal.end ? 'end' : null) ?? phases.find(type => legal[type]);
            if (!action) break;
            next = run(state, action, {choice: 0, index: 0});
          }
          if (JSON.stringify(next) === JSON.stringify(state)) break;
          state = next;
        }
      }

      const state = stealScenario(engine, hero, active);
      const options = engine.conjure(state, active);
      compare(old.conjure(state, active), options, 'Conjure choice order');
      compare(old.fourthWall(state, active), engine.fourthWall(state, active), 'Fourth Wall choices');
      for (const [choice] of options.entries()) {
        const pending = run(state, 'spendConjure', {choice});
        if (pending.conjureTask) run(pending, 'conjureAllow');
      }
    }
  }
  console.log(`${comparisons} baseline comparisons, including ${transitions} transitions across all 45 heroes.`);
}
