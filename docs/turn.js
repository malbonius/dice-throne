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
  delete state.detailUpkeepOwners;
  delete state.upkeepSources;
  delete state.orderedUpkeepDamage;
  delete state.upkeepMitigation;
  state.upkeepEvaded = false;
  state.upkeepPrevention = 0;
  delete state.upkeepInvulnerability;
  delete state.upkeepBagDamage;
  delete state.upkeepDisruptionDamage;
  delete state.upkeepFlareDamage;
  state.upkeepProtect = 0;
}

// Each entry starts one Upkeep effect. Its existing screen handles any required
// choices and rolls before control returns to Upkeep.
const januaryUpkeepStarts=new Set([
  'resolveUpkeep','jeanSwitch','checkPhoenixBurn','rollTrickBag','resolveCosmicFlare',
  'widowBombRoll','gambitHighStakes','gambitPayDisruption','gambitTakeDisruption','alchemistUpkeep',
  'forgeUpkeep','resolveDisarm','reposition','rollNevermore','unearth','horseUpkeep',
  'collectSynth','clearNanites','checkWound','checkRegenerate'
]);

function quickDrawPending(state) {
  const player=state.players[state.active];
  return heroId(state,state.active)===gunslinger.id && !state.quickDrawChecked &&
    (player.reload??0)<statusCap(player,'reload');
}

function januaryUpkeepEffects(state) {
  const seat=state.active, player=state.players[seat], hero=heroId(state,seat);
  const artificerUpkeep=state.artUpkeep?.turn===state.turn?state.artUpkeep:{};
  const effects=[];
  const offer=(ready,key,label,actions)=>{if(ready)effects.push({key,label,actions});};
  offer(jeanGrey.needsSwitch(state),'jeanSwitch','Dark Phoenix',{jeanSwitch:true});
  offer(jeanGrey.needsBurn(state),'checkPhoenixBurn','Phoenix Burn',{checkPhoenixBurn:true});
  if(state.upkeepSettled)return effects;
  offer(player.bagOfTricks,'rollTrickBag','Bag of Tricks',{rollTrickBag:true});
  offer(player.cosmicFlare&&!state.cosmicFlareChecked,'resolveCosmicFlare','Cosmic Flare',{resolveCosmicFlare:true});
  offer(player.timeBombTimers?.some(b=>!(state.widowBombChecked??[]).includes(b.id)),'widowBombRoll','Time Bomb',{widowBombRoll:true});
  offer(hero===gambit.id&&player.highStakesTurn!==state.turn,'gambitHighStakes','High Stakes',{gambitHighStakes:true});
  offer(player.disruption,'disruption','Disruption',{gambitPayDisruption:player.cp>0,gambitTakeDisruption:true});
  offer(hero===alchemist.id&&player.labTurn!==state.turn,'alchemistUpkeep','The Lab',{alchemistUpkeep:true});
  offer(player.forgeOre&&!state.minesChecked,'forgeUpkeep','The Mines',{forgeUpkeep:true});
  offer(player.disarm,'resolveDisarm','Disarm',{resolveDisarm:true});
  offer(player.footwork!==undefined&&!state.repositioned,'reposition','Reposition',{reposition:true});
  offer(nevermoreOwner(state)!==null&&!state.nevermoreChecked,'rollNevermore','Nevermore',{rollNevermore:true});
  offer(hero===necromancer.id&&!state.necroUpkeep,'unearth','Unearth',{unearth:true});
  offer(hero===headlessHorseman.id&&!state.horseUpkeep,'horseUpkeep','Headless Mayhem',{horseUpkeep:true});
  offer(hero===artificer.id&&!artificerUpkeep.collected,'collectSynth','Scrap Collector',{collectSynth:true});
  offer(player.nanite&&!artificerUpkeep.cleared,'clearNanites','Nanites',{clearNanites:true});
  offer(player.wound&&(state.woundsResolved??0)<Math.min(state.woundsAtStart??player.wound,player.wound+(state.woundsRemoved??0)),
    'checkWound','Wound',{checkWound:true});
  offer(druid.regenTotal(player)&&!state.regenerateChecked,'checkRegenerate','Regenerate',{checkRegenerate:true});
  offer(player.bleed&&!state.bleedChecked,'bleed','Bleed',{resolveUpkeep:true});
  offer(player.holyPresence&&!state.holyPresenceChecked,'holyPresence','Holy Presence',{resolveUpkeep:true});
  offer(player.powderKeg&&!state.pirateKegChecked,'powderKeg','Powder Keg',{resolveUpkeep:true});
  offer(heroRoster[hero]===treant&&!state.fertilized&&growthChoices({...state,growth:{seat}}).length,
    'fertilize','Fertilize',{resolveUpkeep:true});
  offer(player.sunDial!==undefined&&!player.sunDawn&&!state.sunUpkeep,'sunDial','Sun Dial');
  offer(player.moonShard===3&&!player.werewolf,'twilight','Twilight');
  offer(quickDrawPending(state),'quickDraw','Quick Draw');
  offer(player.nyra?.downed&&!state.upkeepNyraChecked,'nyra','Nyra');
  offer(player.fireMastery&&!state.upkeepMasteryChecked,'fireMastery','Fire Mastery');
  for (const [source, amount] of Object.entries(ongoingUpkeepDamage(state))) {
    if(amount&&!Object.hasOwn(state.orderedUpkeepDamage??{},source))effects.push({key:source,label:source,amount});
  }
  return effects;
}

function selectedJanuaryUpkeepEffect(state, effects=januaryUpkeepEffects(state)) {
  return effects.find(effect=>effect.key===state.upkeepEffect)??(effects.length===1?effects[0]:undefined);
}

function applyUpkeepMaintenance(state, key) {
  const player=state.players[state.active], name=heroNames(state)[state.active];
  if(key==='sunDial'){
    state.sunUpkeep=true;
    if(!player.sunDawn)sunElf.increase(player,1);
  } else if(key==='twilight'){
    setBoardForm(state,state.active,'werewolf',true);
    state.log.unshift('Twilight transforms Pale Lady into Werewolf.');
  } else if(key==='quickDraw'){
    state.quickDrawChecked=true;
    const before=player.reload??0;
    grantStatus(player,'reload');
    if(player.reload>before)state.log.unshift(`${name} gains Reload from Quick Draw.`);
  } else if(key==='nyra'){
    const update=huntress.upkeep(player);
    if(january2027(state))state.upkeepNyraChecked=true;
    if(update)state.log.unshift(update);
  } else if(key==='fireMastery'){
    if(january2027(state))state.upkeepMasteryChecked=true;
    removeStatus(player,'fireMastery',undefined,'Natural expiry');
    state.log.unshift(`${name} cools off and loses 1 Fire Mastery.`);
  }
}

function chooseJanuaryUpkeepEffect(state, effect) {
  if(effect.actions){
    state.upkeepEffect=effect.key;
  } else if(effect.amount){
    (state.orderedUpkeepDamage??={})[effect.key]=effect.amount;
    state.log.unshift(`${effect.label} adds ${effect.amount} to pending Upkeep damage.`);
  } else {
    applyUpkeepMaintenance(state,effect.key);
  }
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
  if(state.players[state.active].entangle&&!state.players[state.active].knockdown)mechanicMeasure(state.players[state.active],'Status effect','Entangle','Roll attempts lost');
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
    removeStatus(player, 'alpha',undefined,'Natural resolution');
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
    removalCapture(player,'concussion',()=>{player.concussion=false;},skipped==='concussion'?'Natural resolution':'Natural expiry');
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

function turnEndEffects(state) {
  const seat=state.active, player=state.players[seat], hero=heroId(state,seat);
  return [
    ['delayedPoison','Delayed Poison',player.delayedPoison],
    ['twilight','Twilight',player.werewolf],
    ['regenerate','Druid Form',player.druidForm==='druid'],
    ['hex','Hex',player.hex],
    ['hauntedHead','Haunted Head',hero===headlessHorseman.id&&player.hauntedHeadSeat===1-seat],
    ['bushido','Bushido',hero===samurai.id&&state.attempts>0&&state.attempts<3],
    ['bloodPower','Blood Power',state.bloodReward],
    ['shadows','Shadows',player.shadowsStarted],
    ['cursed','Cursed',hero===cursedPirate.id&&!player.cursed]
  ].filter(([key,,ready])=>ready&&!state.turnEndResolved?.includes(key));
}

function resolveTurnEndEffect(state, key) {
  const attacker = state.players[state.active];
  const name = heroNames(state)[state.active];
  const add = message => state.log.unshift(message);
  if(key==='delayedPoison'){
    const amount=3*attacker.delayedPoison;
    removalCapture(attacker,'delayedPoison',()=>{attacker.delayedPoison=0;},'Natural resolution');
    startSideDamage(state,state.active,amount,'Delayed Poison',false,{},detailStatusOwner(attacker,'delayedPoison'));
  } else if(key==='twilight'){
    if(!attacker.keepMoonShard)attacker.moonShard=Math.max(0,attacker.moonShard-1);
    if(!attacker.moonShard){setBoardForm(state,state.active,'werewolf',false);add('Twilight returns Werewolf to Pale Lady.');}
  } else if(key==='regenerate'){
    druid.regenerate(attacker);
  } else if(key==='hex'){
    removeStatus(attacker,'hex',undefined,'Natural expiry');
  } else if(key==='hauntedHead'){
    grantStatus(attacker,'dreadful');
    add('The Haunted Head grants Dreadful at the end of the turn.');
  } else if(key==='bushido'){
    const before=attacker.honor??0;
    grantStatus(attacker,'honor');
    if(attacker.honor>before)add(`${name} gains Honor from Bushido.`);
  } else if(key==='bloodPower'){
    delete state.bloodReward;
    grantStatus(attacker,'bloodPower');
    add(`${name} gains Blood Power for damaging an opponent with 2 Bleed.`);
  } else if(key==='shadows'){
    removeStatus(attacker,'shadows',undefined,'Natural expiry');
  } else if(key==='cursed'){
    cursedPirate.endTurn(state,state.active,add);
  }
}

function finishActiveTurn(state) {
  for(const [key] of turnEndEffects(state)){
    if(key!=='delayedPoison')resolveTurnEndEffect(state,key);
  }
  delete state.turnEndResolved;
  delete state.players[state.active].keepMoonShard;
  delete state.regenerateChecked;
  delete state.repositioned;
  delete state.minesChecked;
  delete state.sunUpkeep;
  delete state.disarmSkip;
  delete state.woundsResolved;
  delete state.woundsRemoved;
  delete state.woundsAtStart;
  delete state.nevermoreChecked;
  if(state.horseUpkeep)delete state.horseUpkeep;
  if(state.necroUpkeep)delete state.necroUpkeep;
  for(const player of state.players){player.chiFresh=0;player.spentSpirits=[];}
  state.vineAttempts=0;
  state.vinePaid=0;
  state.fertilized=false;
}

function advanceTurn(state, roll, random) {
  finishActiveTurn(state);
  state.active = 1 - state.active;
  state.turn++;
  formTurnStart(state);
  delete state.widowBombChecked;
  delete state.cosmicFlareChecked;
  delete state.upkeepEffect;
  delete state.upkeepNyraChecked;
  delete state.upkeepMasteryChecked;
  resetUpkeepDamage(state);
  delete state.upkeepSettled;
  delete state.upkeepDamageOpen;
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
    state.upkeepDamageOpen = true;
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
      setTrackedHealth(player, bounded(player.hp + state[field], 60),"Status effect",source);
      add(`${names[state.active]} heals ${player.hp - before} from ${source}.`);
    }
    delete state[field];
  }
  if (!state.upkeepSettled) {
    if (!state.upkeepNyraChecked) applyUpkeepMaintenance(state,'nyra');
    if (player.fireMastery&&!state.upkeepMasteryChecked) applyUpkeepMaintenance(state,'fireMastery');
  }
  const settlements = state.players.map((_, seat) => {
    const damageSources = upkeepDamageSources(state, seat);
    const sources = Object.keys(damageSources);
    const unpreventable = upkeepUnpreventable(state, seat);
    if (unpreventable) sources.push('Cursed');
    const gross = Object.values(damageSources).reduce((total, amount) => total + amount, unpreventable);
    return {amount: upkeepIncoming(state, seat) + unpreventable, gross, sources,components:state.telemetryDetail?detailUpkeepComponents(state,seat,damageSources,unpreventable):[]};
  });
  for (const [seat, {amount, gross, sources,components}] of settlements.entries()) {
    logDamageTotal(state, seat, `Upkeep (${sources.join(', ')})`, gross, amount);
    if (!amount){detailCombinedDamage(state,seat,'upkeep','Combined upkeep',gross,0,0,components);continue;}
    telemetryAdd(state.players[seat],'upkeepReceived',amount);
    const before=state.players[seat].matchTelemetry?.hpLost??0;const saved = takeDamage(state.players[seat], amount);
    detailCombinedDamage(state,seat,'upkeep','Combined upkeep',gross,amount,detailLost(state.players[seat],before),components);
    add(`${names[seat]} takes ${amount} Upkeep damage from ${sources.join(', ')}.`);
    if (saved) add(`${names[seat]} survives through Blessing of Divinity.`);
  }
  resetUpkeepDamage(state);
  delete state.upkeepDamageOpen;
  if (finishMatchIfDefeated(state)) return;
  state.upkeepSettled = true;
  continueUpkeepAfterDamage(state, roll, random);
}

function upkeepRemovalChoices(state) {
  const player = state.players[state.active];
  const choices = [];
  if (state.upkeepPhoenixCheck !== undefined && player.phoenixBurn &&
      (player.phoenixBurnEpoch ?? 0) === state.upkeepPhoenixCheck) choices.push('Phoenix Burn');
  if (state.upkeepWoundChecks > 0) choices.push('Wound');
  return choices;
}

function startUpkeepRemoval(state, key, roll) {
  if (key === 'Phoenix Burn') {
    state.jeanBurnRoll = {seat: state.active, epoch: state.upkeepPhoenixCheck};
    delete state.upkeepPhoenixCheck;
    state.stage = 'jeanBurnRoll';
  } else {
    state.upkeepWoundChecks--;
    state.woundRoll = rollToken(roll, 'wound', state.active);
    state.stage = 'woundRoll';
  }
}

function continueUpkeepAfterDamage(state, roll, random) {
  const choices = upkeepRemovalChoices(state);
  if (january2027(state) && choices.length > 1) {
    state.stage = 'upkeepAfterDamage';
    return;
  }
  if (choices.length) {
    startUpkeepRemoval(state, choices[0], roll);
    return;
  }
  delete state.upkeepPhoenixCheck;
  if (jeanGrey.needsBurn(state)) {
    state.stage = 'upkeep';
    return;
  }
  delete state.upkeepSettled;
  delete state.upkeepWoundChecks;
  if(state.turn===1&&state.income?.skipped==='first-turn')state.stage='main1';
  else resolveIncome(state, roll, random);
}
