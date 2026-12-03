// Damage amounts, resource changes and shared settlement for the classic-script engine.

function roundedHalfDamage(amount) {
  return Math.ceil(amount / 2);
}

function damageAfterPrevention(amount, {flat = 0, halves = 0, avoided = false} = {}) {
  if (avoided) return 0;
  const subtotal = amount - flat;
  // Each half effect uses the same subtotal after flat prevention.
  return Math.max(0, subtotal - halves * roundedHalfDamage(subtotal));
}

function attackReduction(hit) {
  const reduction = (hit.witherReduction ?? 0) + (hit.shameReduction ?? 0) + (hit.decrepReduction ?? 0);
  return Math.min(reduction, Math.max(0, hit.grossDamage - (hit.collateral ?? 0)));
}

// Hail the King counts its collateral damage as part of the combined attack.
function modifiedAttackDamage(hit) {
  return Math.max(0, hit.grossDamage - (hit.iceman ? 0 : hit.collateral ?? 0) - attackReduction(hit));
}

function damageSubtotal(hit) {
  return Math.max(0, hit.grossDamage - (hit.prevention ?? 0) - attackReduction(hit));
}

function attackFullyAvoided(hit) {
  return hit.evaded || hit.parlayBlocked || hit.illusionPreventAll || hit.invulnerabilityAll;
}

function updateDamage(hit) {
  const halves = Number(!!hit.halfDefence) + Number(!!hit.blindingHalf) + (hit.protect ?? 0) + (hit.illusionHalves ?? 0);
  hit.damage = attackFullyAvoided(hit) ? 0 : damageAfterPrevention(damageSubtotal(hit), {halves});
}

function addAttackDamage(hit, amount) {
  if (hit.grossDamage === undefined) {
    hit.damage += amount;
  } else {
    hit.grossDamage += amount;
    updateDamage(hit);
  }
}

function shadowAvoids(state) {
  return !!state.players[1 - state.active].shadows && !state.pending?.ultimate;
}

function incomingDamage(state) {
  return shadowAvoids(state) ? 0 : state.pending?.damage ?? 0;
}

function retributionDamage(hit, shadowAvoided) {
  return attackFullyAvoided(hit) || shadowAvoided ? 0 : roundedHalfDamage(damageSubtotal(hit));
}

function grossReturnDamage(hit) {
  return (hit.returnDamage ?? 0) + (hit.necroReturn ?? 0) + (hit.disengageDamage ?? 0) +
    (hit.backStrikeDamage ?? 0) + (hit.artSelfDamage ?? 0) + (hit.vineDamage ?? 0) +
    (hit.absolutionReturn ?? 0) + (hit.retribution ? retributionDamage(hit, hit.shadowAvoided) : 0) +
    (hit.damage > 0 ? hit.recoil ?? 0 : 0);
}

function returnIncoming(hit) {
  return damageAfterPrevention(grossReturnDamage(hit), {
    flat: hit.returnPrevention ?? 0,
    halves: hit.returnProtect,
    avoided: hit.returnEvaded || hit.returnInvulnerable
  });
}

function vineDamage(state) {
  return state.players[state.active].barbed ? state.vineAttempts ?? 0 : 0;
}

function returnDamageFor(state, beforePrevention = false) {
  const hit = {
    ...state.pending,
    damage: incomingDamage(state),
    shadowAvoided: shadowAvoids(state),
    vineDamage: vineDamage(state)
  };
  return beforePrevention ? grossReturnDamage(hit) : returnIncoming(hit);
}

function upkeepDamage(player, seat) {
  return (player.burn ? 2 : 0) + (player.poison ?? 0) + (player.pirateCoins?.[1 - seat] ?? 0);
}

function queueUpkeepDamage(state, seat, source, amount) {
  if (!amount) return;
  const sources = (state.upkeepSources ??= [{}, {}])[seat];
  sources[source] = (sources[source] ?? 0) + amount;
}

function ongoingUpkeepDamage(state) {
  const seat = state.active, player = state.players[seat];
  return {
    Burn: player.burn ? 2 : 0,
    Poison: player.poison ?? 0,
    'Cursed Doubloon': player.pirateCoins?.[1 - seat] ?? 0,
    Cursed: player.cursed ? 4 : 0
  };
}

function upkeepDamageSources(state, seat) {
  const sources = {...state.upkeepSources?.[seat]};
  if (state.upkeepSettled) return sources;
  if (seat === state.active) {
    const ongoing = {...ongoingUpkeepDamage(state), ...state.orderedUpkeepDamage};
    for (const [source, amount] of Object.entries(ongoing)) {
      if (source !== 'Cursed' && amount) sources[source] = amount;
    }
    if (state.upkeepBagDamage) sources['Bag of Tricks'] = state.upkeepBagDamage;
    if (state.upkeepDisruptionDamage) sources.Disruption = state.upkeepDisruptionDamage;
  } else if (state.upkeepFlareDamage) {
    // Older saves can already contain the result of Cosmic Flare's own damage window.
    sources['Cosmic Flare'] = (sources['Cosmic Flare'] ?? 0) + state.upkeepFlareDamage;
  }
  return sources;
}

function preventUpkeepDamage(state, seat, kind, amount = 1) {
  const prevention = (state.upkeepMitigation ??= [{}, {}])[seat];
  if (kind === 'avoided') prevention.avoided = true;
  else prevention[kind] = (prevention[kind] ?? 0) + amount;
}

function upkeepIncoming(state, seat = state.active) {
  const amount = Object.values(upkeepDamageSources(state, seat)).reduce((total, value) => total + value, 0);
  const prevention = state.upkeepMitigation?.[seat];
  const active = seat === state.active;
  return damageAfterPrevention(amount, {
    flat: (prevention?.flat ?? 0) + (active ? state.upkeepPrevention ?? 0 : 0),
    halves: (prevention?.halves ?? 0) + (active ? state.upkeepProtect ?? 0 : 0),
    avoided: prevention?.avoided || active && (state.upkeepEvaded || state.upkeepInvulnerability)
  });
}

function upkeepUnpreventable(state, seat) {
  if (state.upkeepSettled || seat !== state.active) return 0;
  return state.orderedUpkeepDamage?.Cursed ?? (state.players[seat].cursed ? 4 : 0);
}

function canEvadeUpkeep(state, seat) {
  return state.stage === 'upkeep' && state.players[seat].evasive > 0 && upkeepIncoming(state, seat) > 0;
}

function sideIncoming(event) {
  return damageAfterPrevention(event.amount, {
    flat: event.prevention ?? 0,
    halves: event.protect,
    avoided: event.evaded || event.invulnerabilityAll || event.shadowBlocked || event.parlayBlocked
  });
}

function logDamageTotal(state, seat, source, gross, damage, {base, reduction = 0, toNyra = 0} = {}) {
  if (damage + toNyra + reduction > gross) return;
  const starting = Math.min(gross, Math.max(0, base ?? gross));
  const added = gross - starting;
  const prevented = Math.max(0, gross - reduction - damage - toNyra);
  if (!added && !reduction && !prevented && !toNyra) return;
  const parts = [
    `${starting} ${base===undefined?'incoming':'base'}`,
    added && `+ ${added} added`,
    reduction && `− ${reduction} reduced`,
    prevented && `− ${prevented} prevented`,
    toNyra && `− ${toNyra} taken by Nyra`
  ].filter(Boolean);
  state.log.unshift(`${source} → ${heroNames(state)[seat]}: ${parts.join(' ')} = ${damage} damage.`);
}

function startSideDamage(state, seat, amount, source, endTurn = false, extra = {}) {
  const parent = state.sideDamage;
  const pantherLocked = !!(extra.pantherLocked || attackLocked(state));
  if (!extra.keepPending && !parent) state.pending = null;
  state.sideDamage = {seat, amount, source, endTurn, resume: state.stage, ...extra};
  if (pantherLocked) {
    state.sideDamage.pantherLocked = true;
    if (seat !== state.active) state.sideDamage.suppressPassives = true;
  }
  if (parent) state.sideDamage.parent = parent;
  state.stage = 'sideDamage';
}

function reviveNecromancer(p) {
 if(!p.resurrect||p.hp>0)return false;
 p.hp=5;
 p.resurrect=false;
 p.resurrected=true;
 p.cp=0;
 if(Array.isArray(p.hand)){p.discard.push(...p.hand);p.hand=[];}
 return true;
}
function takeDamage(player,damage,absorb=true) {
 const saved=damage>=player.hp&&player.blessing;
 player.hp=saved?1:bounded(player.hp-damage,60);
 if(saved)removeStatus(player,'blessing');
 else reviveNecromancer(player);
 if(absorb&&damage>0&&player.hp>0&&player.hero===blackPanther.id)blackPanther.gain(player,1);
 return saved;
}
function stealNecroHealth(s,seat,amount) {
 if(!amount)return false;
 const victim=s.players[1-seat], thief=s.players[seat], names=heroNames(s);
 const stolen=Math.min(victim.hp,amount);
 takeDamage(victim,stolen,false);
 thief.hp=bounded(thief.hp+stolen,60);
 s.log.unshift(`${names[seat]} steals ${stolen} Health.`);
 if(victim.hp)return false;
 s.stage='finished';
 s.winner=`${names[seat]} wins`;
 s.log.unshift(s.winner);
 return true;
}

// Allow every damage source in a simultaneous batch to settle before checking this.
function finishMatchIfDefeated(state) {
  const [left, right] = state.players;
  if (left.hp && right.hp) return false;
  state.stage = 'finished';
  state.winner = !left.hp && !right.hp ? 'Draw' : `${heroNames(state)[left.hp ? 0 : 1]} wins`;
  state.log.unshift(state.winner);
  return true;
}
