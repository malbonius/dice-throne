// Turn boundaries and phase entry for the classic-script engine.

function needsTurnStartUpkeep(state, opening = false) {
  const cadence = heroRoster[heroId(state, state.active)].turnStartUpkeep;
  if (cadence === 'every-turn') return true;
  if (opening) return false;
  if (cadence === 'after-opening') return true;

  const player = state.players[state.active];
  return player.donut || player.strengthOcean || player.phoenixBurn || player.disruption ||
    player.bagOfTricks || player.cosmicFlare || player.timeBomb || player.disarm ||
    player.wound || druid.regenTotal(player) || nevermoreOwner(state) !== null ||
    upkeepDamage(player, state.active) || player.fireMastery || player.cursed ||
    player.powderKeg || player.nanite || player.holyPresence || player.bleed || player.nyra?.downed;
}

function resetUpkeepDamage(state) {
  delete state.upkeepSources;
  delete state.upkeepMitigation;
  state.upkeepEvaded = false;
  state.upkeepPrevention = 0;
  delete state.upkeepInvulnerability;
  delete state.upkeepBagDamage;
  delete state.upkeepDisruptionDamage;
  delete state.upkeepFlareDamage;
  state.upkeepProtect = 0;
}

function resetOffensiveRoll(state, roll, enter) {
  const player = state.players[state.active];
  delete state.stormDice;
  iceman.onStart(state);
  psylocke.start(state);
  alchemist.start(state);
  scarletWitch.start(state, state.active, enter);
  Object.assign(state, {
    stage: player.knockdown ? 'knockdown' : 'offence',
    dice: [],
    held: [],
    defenceDice: [],
    attempts: 0,
    defenceKind: null,
    budget: player.entangle ? 2 : 3,
    wasEntangled: !!player.entangle,
    extraDefence: 0,
    pending: null,
    vineAttempts: 0
  });
  if (player.boundAbilities?.length) state.spellboundExpires = player.boundAbilities.map(binding => binding.id);
  else delete state.spellboundExpires;
  if (player.crimsonBands) state.bandsTurn = state.turn;
  else delete state.bandsTurn;
  if (player.decrepify) state.wasDecrepified = true;
  else delete state.wasDecrepified;
  if (enter) rogue.start(state, roll);
  if (player.constrict) state.wasConstricted = true;
  else delete state.wasConstricted;
}

function startOffensiveRoll(state, roll) {
  resetOffensiveRoll(state, roll, true);
}

function prepareMainPhaseOne(state) {
  resetOffensiveRoll(state, undefined, false);
  state.stage = 'main1';
}

function resolveIncome(state, roll, random) {
  const player = state.players[state.active];
  const name = heroNames(state)[state.active];
  const add = message => state.log.unshift(message);
  let skipped;
  let reason;

  if (player.alpha) {
    removeStatus(player, 'alpha');
    skipped = 'alpha';
    reason = 'due to Alpha';
  } else if (player.hero === jeanGrey.id && player.darkPhoenix) {
    skipped = 'dark-phoenix';
    reason = 'while Dark Phoenix is Active';
  } else if (player.concussion || state.disarmSkip) {
    const status = state.disarmSkip ? 'Disarm' : 'Concussion';
    skipped = status.toLowerCase();
    reason = `due to ${status}`;
  }

  if (skipped) {
    player.concussion = false;
    delete state.disarmSkip;
    state.income = {skipped};
    const phase = skipped === 'disarm' || skipped === 'concussion' ? 'income' : 'Income';
    add(`Turn ${state.turn}. ${name} skips ${phase} ${reason}.`);
    finishIncome(state, roll);
    return;
  }

  if (state.cards && player.cp === 15 && !player.resurrected) {
    const income = {...state, pending: null, stage: 'income'};
    if (handPlays(income, state.active).some(id => price(income, state.active, id) > 0)) {
      state.pending = null;
      state.stage = 'income';
      delete state.income;
      return;
    }
  }
  collectIncome(state, roll, random);
}

function collectIncome(state, roll, random) {
  const player = state.players[state.active];
  if (state.cards && player.premonition && !player.resurrected) {
    state.premonitionTask = {seat: state.active, kind: 'choose'};
    state.stage = 'incomePremonition';
    return;
  }
  const previousCP = player.cp;
  const coalBlocked = player.coal === 4 && previousCP < 15 && !player.resurrected;
  if (!player.resurrected) gainCP(player, 1);
  const previousHand = state.cards ? player.hand.length : player.hand;
  if (state.cards) drawCards(player, 1, random);
  else if (player.deck) {
    player.deck--;
    player.hand = Math.min(6, player.hand + 1);
  }
  const drawn = (state.cards ? player.hand.length : player.hand) - previousHand;
  state.income = {cp: player.cp - previousCP, drawn, ...(coalBlocked ? {coal: true} : {})};
  const name = heroNames(state)[state.active];
  state.log.unshift(`Turn ${state.turn}. ${name} gains ${state.income.cp} CP and draws ${drawn} ${drawn === 1 ? 'card' : 'cards'} in the Income Phase.`);
  finishIncome(state, roll);
}

function finishIncome(state, roll) {
  if (state.players[state.active].entangle) state.log.unshift(`${heroNames(state)[state.active]} has one fewer Roll Attempt due to Entangle.`);
  if (state.cards) prepareMainPhaseOne(state);
  else startOffensiveRoll(state, roll);
}

function finishActiveTurn(state) {
  const attacker = state.players[state.active];
  const name = heroNames(state)[state.active];
  const add = message => state.log.unshift(message);
  if(attacker.werewolf){
    if(!attacker.keepMoonShard)attacker.moonShard=Math.max(0,attacker.moonShard-1);
    if(!attacker.moonShard){attacker.werewolf=false;add('Twilight returns Werewolf to Pale Lady.');}
  }
  delete attacker.keepMoonShard;
  if(attacker.druidForm==='druid')druid.regenerate(attacker);
  delete state.regenerateChecked;
  delete state.repositioned;
  delete state.minesChecked;
  delete state.sunUpkeep;
  delete state.disarmSkip;
  delete state.woundsResolved;
  delete state.woundsRemoved;
  delete state.woundsAtStart;
  if(attacker.hex)removeStatus(attacker,'hex');
  delete state.nevermoreChecked;
  if(heroId(state,state.active)===headlessHorseman.id&&attacker.hauntedHeadSeat===1-state.active){
    grantStatus(attacker,'dreadful');
    add('The Haunted Head grants Dreadful at the end of the turn.');
  }
  if(state.horseUpkeep)delete state.horseUpkeep;
  if(state.necroUpkeep)delete state.necroUpkeep;
  if(heroId(state,state.active)===samurai.id&&state.attempts>0&&state.attempts<3){
    const before=attacker.honor??0;
    grantStatus(attacker,'honor');
    if(attacker.honor>before)add(`${name} gains Honor from Bushido.`);
  }
  if(state.bloodReward){
    delete state.bloodReward;
    grantStatus(attacker,'bloodPower');
    add(`${name} gains Blood Power for damaging an opponent with 2 Bleed.`);
  }
  if(attacker.shadowsStarted)removeStatus(attacker,'shadows');
  for(const player of state.players){player.chiFresh=0;player.spentSpirits=[];}
  state.vineAttempts=0;
  state.vinePaid=0;
  state.fertilized=false;
  if(heroId(state,state.active)===cursedPirate.id)cursedPirate.endTurn(state,state.active,add);
}

function advanceTurn(state, roll, random) {
  finishActiveTurn(state);
  state.active = 1 - state.active;
  state.turn++;
  delete state.widowBombChecked;
  delete state.cosmicFlareChecked;
  resetUpkeepDamage(state);
  delete state.upkeepSettled;
  delete state.upkeepWoundChecks;
  delete state.upkeepPhoenixCheck;
  delete state.upkeepBagHeal;
  const player=state.players[state.active];
  jeanGrey.startTurn(state, state.active);
  delete state.jeanBurnChecked;
  player.shadowsStarted=!!player.shadows;
  if(state.pirateKegChecked)delete state.pirateKegChecked;
  if(state.holyPresenceChecked)delete state.holyPresenceChecked;
  if(state.bleedChecked)delete state.bleedChecked;
  if(state.quickDrawChecked)delete state.quickDrawChecked;
  if (needsTurnStartUpkeep(state)) {
    state.pending = null;
    state.stage = 'upkeep';
  } else resolveIncome(state, roll, random);
}

function finishUpkeep(state, roll, random) {
  const player = state.players[state.active];
  const names = heroNames(state);
  const add = message => state.log.unshift(message);
  // These queued heals can still be present in saves made with the previous engine.
  for (const [field, source] of [['upkeepBagHeal', 'Bag of Tricks'], ['upkeepDonutHeal', 'Donut'], ['upkeepOceanHeal', 'Strength of the Ocean']]) {
    if (state[field]) {
      const before = player.hp;
      player.hp = bounded(player.hp + state[field], 60);
      add(`${names[state.active]} heals ${player.hp - before} from ${source}.`);
    }
    delete state[field];
  }
  if (!state.upkeepSettled) {
    const nyraUpdate = huntress.upkeep(player);
    if (nyraUpdate) add(nyraUpdate);
    if (player.fireMastery) {
      removeStatus(player, 'fireMastery');
      add(`${names[state.active]} cools off and loses 1 Fire Mastery.`);
    }
  }
  const settlements = state.players.map((_, seat) => {
    const sources = Object.keys(upkeepDamageSources(state, seat));
    const unpreventable = upkeepUnpreventable(state, seat);
    if (unpreventable) sources.push('Cursed');
    return {amount: upkeepIncoming(state, seat) + unpreventable, sources};
  });
  for (const [seat, {amount, sources}] of settlements.entries()) {
    if (!amount) continue;
    const saved = takeDamage(state.players[seat], amount);
    add(`${names[seat]} takes ${amount} Upkeep damage from ${sources.join(', ')}.`);
    if (saved) add(`${names[seat]} survives through Blessing of Divinity.`);
  }
  resetUpkeepDamage(state);
  if (finishMatchIfDefeated(state)) return;
  state.upkeepSettled = true;
  continueUpkeepAfterDamage(state, roll, random);
}

function continueUpkeepAfterDamage(state, roll, random) {
  const player = state.players[state.active];
  if (state.upkeepPhoenixCheck !== undefined) {
    const epoch = state.upkeepPhoenixCheck;
    delete state.upkeepPhoenixCheck;
    if (player.phoenixBurn && (player.phoenixBurnEpoch ?? 0) === epoch) {
      state.jeanBurnRoll = {seat: state.active, epoch};
      state.stage = 'jeanBurnRoll';
      return;
    }
  }
  if (state.upkeepWoundChecks > 0) {
    state.upkeepWoundChecks--;
    state.woundRoll = rollToken(roll, 'wound', state.active);
    state.stage = 'woundRoll';
    return;
  }
  if (jeanGrey.needsBurn(state)) {
    state.stage = 'upkeep';
    return;
  }
  delete state.upkeepSettled;
  delete state.upkeepWoundChecks;
  if(state.turn===1&&state.income?.skipped==='first-turn')state.stage='main1';
  else resolveIncome(state, roll, random);
}
