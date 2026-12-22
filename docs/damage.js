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

// Record the engine's settled attack reduction exactly once, not prevention or HP loss.
// When the cap binds on several effects there is no defined allocation by token.
function recordAttackReduction(state,hit,reduction){
 if(!Array.isArray(state.matchReductions)||!Number.isSafeInteger(reduction)||reduction<=0)return;
 formMeasure(state.players[state.active],'Own attack damage reduced',reduction);formMeasure(state.players[1-state.active],'Damage reduced',reduction);
 const parts=[['Wither',hit.witherReduction??0],['Shame',hit.shameReduction??0],['Decrep-ify',hit.decrepReduction??0]].filter(([,n])=>n>0);
 const add=(name,amount)=>{
  const kind=DTBridge.reductionKinds.indexOf(name);
  detailGroup(state.matchReductions,[state.active,kind],[amount,1]);
 };
 if(parts.length===1)add(parts[0][0],reduction);
 else if(parts.reduce((total,[,n])=>total+n,0)===reduction)for(const [name,n] of parts)add(name,n);
 else add('Combined reductions',reduction);
}
function matchReductionPacket(state){
 if(!Array.isArray(state.matchReductions))return undefined;
 return {v:1,rows:DTBridge.packDetailRows(state.matchReductions,4)};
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

function queueUpkeepDamage(state, seat, source, amount, owner) {
  if (!amount) return;
  const sources = (state.upkeepSources ??= [{}, {}])[seat];
  sources[source] = (sources[source] ?? 0) + amount;
  detailUpkeepOwner(state,seat,source,owner);
}

function detailUpkeepOwner(state,seat,source,owner){
 if(state.telemetryDetail){const owners=(state.detailUpkeepOwners??=[{},{}])[seat],origin=detailSeat(owner);owners[source]=Object.hasOwn(owners,source)&&owners[source]!==origin?2:origin;}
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

function preventUpkeepDamage(state, seat, kind, amount = 1, source) {
  const prevention = (state.upkeepMitigation ??= [{}, {}])[seat];
  if (kind === 'avoided') prevention.avoided = true;
  else prevention[kind] = (prevention[kind] ?? 0) + amount;
  if(state.players[seat].matchMechanics){const context=source?['Status effect',source]:state.players[seat].matchMechanicContext;if(context&&kind==='flat')(prevention.mechanicFlat??=[]).push([...context,amount]);if(source==='Protect'&&kind==='halves')prevention.mechanicProtect=(prevention.mechanicProtect??0)+amount;else if(source&&kind==='halves')(prevention.mechanicHalf??=[]).push(['Status effect',source,amount]);if(source&&kind==='avoided')prevention.mechanicAvoid=source;else if(kind==='avoided'&&context&&state.players[seat].matchTokenOutcomeAudit)prevention.mechanicAvoidSource=context;}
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
  telemetryAdd(state.players[seat],'prevented',prevented);
  recordAchievementPeak(state,seat,'prevention',prevented);
  if(prevented){const [category,label]=mechanicPreventionSource(state,seat,source);mechanicMeasure(state.players[seat],category,label,'Damage prevented',prevented);}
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

function startSideDamage(state, seat, amount, source, endTurn = false, extra = {}, sourceSeat = null) {
  const parent = state.sideDamage;
  const pantherLocked = !!(extra.pantherLocked || attackLocked(state));
  if (!extra.keepPending && !parent) state.pending = null;
  state.sideDamage = {seat, amount, source, endTurn, resume: state.stage, ...extra};
  if(state.telemetryDetail)state.sideDamage.detailOwner=detailSeat(sourceSeat);
  if (pantherLocked) {
    state.sideDamage.pantherLocked = true;
    if (seat !== state.active) state.sideDamage.suppressPassives = true;
  }
  if (parent) state.sideDamage.parent = parent;
  state.stage = 'sideDamage';
}

function reviveNecromancer(p) {
 if(!p.resurrect||p.hp>0)return false;
 setTrackedHealth(p, 5,"Hero mechanic","Resurrect");
 p.resurrect=false;
 p.resurrected=true;
 setTrackedCP(p, 0);
 if(Array.isArray(p.hand)){detailCard(p,'discard',p.hand);p.discard.push(...p.hand);p.hand=[];}
 return true;
}
function takeDamage(player,damage,absorb=true) {
 const saved=damage>=player.hp&&player.blessing;
 setTrackedHealth(player, saved?1:bounded(player.hp-damage,60));
 if(saved)removeStatus(player,'blessing',undefined,'Natural resolution');
 else reviveNecromancer(player);
 if(absorb&&damage>0&&player.hp>0&&player.hero===blackPanther.id)blackPanther.gain(player,1);
 return saved;
}
function stealNecroHealth(s,seat,amount) {
 if(!amount)return false;
 const victim=s.players[1-seat], thief=s.players[seat], names=heroNames(s);
 const stolen=Math.min(victim.hp,amount);
 const loss=victim.matchTelemetry?.hpLost??0;takeDamage(victim,stolen,false);
 detailDamage(s,1-seat,'healthTransfer','Health steal',seat,stolen,stolen,detailLost(victim,loss));
 setTrackedHealth(thief, bounded(thief.hp+stolen,60),"Health transfer","Health steal");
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

// Board-form accounting lives on the cloned player state, separate from the
// existing total ledgers. Outcomes follow the form when they occur; ability
// use follows the form of the logical declaration.
function boardFormIndex(p){
 if(p.hero===cursedPirate.id)return Number(!!p.cursed);
 if(p.hero===paleLady.id)return Number(!!p.werewolf);
 if(p.hero===jeanGrey.id)return Number(!!p.darkPhoenix);
 if(p.hero===druid.id)return p.druidForm==='bear'?1:p.druidForm==='cat'?2:0;
 return null;
}
function formMeasure(p,metric,amount=1,form=boardFormIndex(p)){
 if(!p.matchForms||form===null||!Number.isSafeInteger(amount)||amount<=0)return;
 const k=DTBridge.formMetrics.indexOf(metric);if(k>=0)detailGroup(p.matchForms.rows,[form,k],[amount]);
}
function formVisit(s,seat){
 const p=s.players[seat],f=p.matchForms,form=boardFormIndex(p);if(!f||form===null)return;
 if(f.turn!==s.turn){f.turn=s.turn;f.visited=[];}
 if(f.visited.includes(form))return;
 f.visited.push(form);formMeasure(p,'Game turns in form');if(s.active===seat)formMeasure(p,'Own turns in form');
}
function formTurnStart(s){
 for(const [seat,p] of s.players.entries()){formVisit(s,seat);if(seat===s.active)formMeasure(p,'Own turns started in form');}
}
function setBoardForm(s,seat,key,value){
 const p=s.players[seat],prior=boardFormIndex(p);p[key]=value;
 const next=boardFormIndex(p);
 if(!p.matchForms||prior===next||prior===null||next===null)return;
 detailGroup(p.matchForms.changes,[prior,next],[1]);formVisit(s,seat);
}
function formAbility(p,name,kind,form){
 if(!p.matchForms||!Number.isInteger(form))return;
 const row=[0,0,0];row[kind-1]=1;
 detailGroup(p.matchForms.abilities,[form,String(name??'Unknown').slice(0,40)],row);
}
const formTelemetryKeys={prevented:'Damage prevented',drawn:'Cards drawn',played:'Cards played',sold:'Cards sold',defenceAttempts:'Defence rolls',offensiveAttempts:'Offensive roll attempts',offensiveRerolls:'Offensive rerolled dice',emptyRolls:'Empty offensive rolls'};
function matchFormPacket(s){
 if(!s.players.some(p=>p.matchForms))return undefined;
 const names=[],rows=[],abilities=[],changes=[];
 for(const [seat,p] of s.players.entries()){
  const f=p.matchForms;if(!f)continue;
  rows.push(...f.rows.map(row=>[seat,...row]),[seat,boardFormIndex(p),DTBridge.formMetrics.indexOf('Games ended in form'),1]);
  for(const [form,name,...counts] of f.abilities){let i=names.indexOf(name);if(i<0){i=names.length;names.push(name);}abilities.push([seat,form,i,...counts]);}
  changes.push(...f.changes.map(row=>[seat,...row]));
 }
 return {v:1,names,rows:DTBridge.packDetailRows(rows,4),abilities:DTBridge.packDetailRows(abilities,6),changes:DTBridge.packDetailRows(changes,4)};
}

// Optional per-defence ledger: one row per ability/version and form at roll start.
// Contributions are captured only at printed defence resolution and its forced
// choices, never over the whole response/damage window.
const defenceValueKeys=['started','resolved','settled','returnGenerated','returnDealt','prevented','healed','cp','drawn','ownStatuses','opponentStatuses','mechanicChanges','healthStolen','blockedStatuses','noOutcome'];
function defenceBegin(s,seat,name){
 const ledger=s.matchDefences;if(!ledger||!s.pending)return;
 defenceClose(s);
 const d={id:++ledger.serial,seat,form:(boardFormIndex(s.players[seat])??-1)+1,name:String(name||'Unknown defence').slice(0,80),flat:0,half:false,directPrevention:0,follow:false};
 for(const k of defenceValueKeys)d[k]=0;
 d.started=1;ledger.open=d;s.pending.defenceStatId=d.id;
}
function defenceCurrent(s){const d=s.matchDefences?.open;return d&&s.pending?.defenceStatId===d.id?d:null;}
function defenceSnapshot(s,seat){
 const p=s.players[seat],q=s.players[1-seat],hit=s.pending??{};
 const sumSteal=(s.telemetryDetail?.damage??[]).filter(r=>r[0]===1-seat&&r[1]===seat&&r[2]===4).reduce((n,r)=>n+r[5],0);
 return {returned:hit.returnDamage??0,flat:hit.prevention??0,half:!!hit.halfDefence,damage:hit.damage??0,gross:hit.grossDamage,
  healed:p.matchTelemetry?.hpGained??0,cp:p.matchTelemetry?.cpGained??0,drawn:p.matchTelemetry?.drawn??0,
  own:mechanicStockEntries(p),opponent:mechanicStockEntries(q),steal:sumSteal};
}
function defenceCapture(s,before,d){
 if(!d||!before)return;
 const after=defenceSnapshot(s,d.seat),delta=k=>Math.max(0,after[k]-before[k]);
 d.returnGenerated+=delta('returned');d.flat+=delta('flat');
 if(after.half&&!before.half)d.half=true;
 if(!delta('flat')&&!(after.half&&!before.half)&&before.gross===after.gross)d.directPrevention+=Math.max(0,before.damage-after.damage);
 for(const k of ['healed','cp','drawn'])d[k]+=delta(k);
 d.healthStolen+=delta('steal');
 for(const [side,metric] of [['own','ownStatuses'],['opponent','opponentStatuses']]){
  for(const k of new Set([...Object.keys(before[side]),...Object.keys(after[side])])){
   const n=(after[side][k]??0)-(before[side][k]??0),category=JSON.parse(k)[0];
   if(category==='Status effect'&&n>0)d[metric]+=n;
   if(category==='Hero mechanic'&&n!==0&&side==='own')d.mechanicChanges++;
  }
 }
}
function defenceResolve(s,fn){
 const d=defenceCurrent(s);if(!d||d.resolved)return fn();
 const before=defenceSnapshot(s,d.seat),result=fn();
 defenceCapture(s,before,d);d.resolved=1;d.follow=true;return result;
}
// Dedicated automatic continuation controls (not optional token/card plays).
// Only attribute a continuation while the original roll's forced chain remains open.
const defenceChoiceActions=new Set(('chooseDuel preventStatus chooseWells chooseMonkReward resolvePirateChoice growSpirit finishGrowth collectGrim collectTactical collectBloodPower collectHonor collectFeathers collectShapeShift forgeMineChoice forgeMasterwork forgeOrder forgeSearch activateNevermore resolveNevermore ravenDiscard ravenAttackChoice deadpoolCollect collectSantaTokens mysticStrength alchemistChoice alchemistDone alchemistDefenceReady jeanCollect iceCollect iceStoreDone iceTransfer iceTransferDone iceChill iceFrost gambitCharge gambitChargeSkip gambitContinue gambitCollect cyclopsContinue cyclopsCollect cyclopsTokenChoice cyclopsHandDone cyclopsScoutTake cyclopsScoutSkip cyclopsScoutDiscard cyclopsScoutTop cyclopsDefenceChoice thorHammerChoice thorHammerStop thorOverflowDraw thorOverflowKeep stormPlace stormPlaceDone lokiTask lokiIllusion widowTask widowRevealDone rogueCollect collectRage').split(' '));
const defenceChoiceStages=new Set(('gunDuelChoice preventStatus defenceWells monkChoice pirateChoice forgeMine forgeMasterwork forgeArmor forgeOrder forgeSearch ravenActivate ravenNevermoreRoll ravenDiscard ravenAttackChoice deadpoolChoices santaChoices mysticChoices alchemistChoices alchemistDefence jeanChoices iceChoices gambitSequence cyclopsSequence thorSequence stormChoices').split(' '));
const defenceForced=s=>defenceChoiceStages.has(s.stage)||!!(s.growth||s.pirateChoice||s.ravenActivation||s.lokiTask||s.lokiIllusion||s.widowTask||s.widowReveal||s.rogueGain||s.wolverineGain||s.grimOverflow||s.tacticalOverflow||s.bloodOverflow||s.honorOverflow||s.ravenFeathers&&!s.ravenFeathers.spending||s.thorOverflow);
function defenceObserve(previous,next,action){
 const before=defenceCurrent(previous),d=defenceCurrent(next);
 if(!next.matchDefences||next.matchDefences===previous.matchDefences)return;
 if(before?.resolved&&before.follow&&d?.id===before.id&&next.players!==previous.players&&d!==before){
  const type=action.type==='passResponse'?previous.response?.action?.type:action.type;
  if(defenceForced(previous)&&defenceChoiceActions.has(type)){
   const snap=defenceSnapshot(previous,d.seat);defenceCapture(next,snap,d);
   // Masterwork doubles armour; ordinary activation is a token outcome.
   if(type==='forgeMasterwork'){
    const chosen=next.pending?.doubledArmor??[];
    const damage=Math.max(0,(next.pending?.returnDamage??0)-snap.returned),flat=Math.max(0,(next.pending?.prevention??0)-snap.flat);
    // The activated item's material may be consumed; halve its doubled contribution.
    d.returnGenerated-=damage-(chosen.includes('helm')?damage/2:0);
    d.flat-=flat-(chosen.includes('shield')?flat/2:0);
   }
   if(type==='preventStatus'&&(action.status||previous.response?.action?.status)){const after=defenceSnapshot(next,d.seat);if(Object.keys(snap.own).some(k=>JSON.parse(k)[0]==='Status effect'&&(snap.own[k]??0)>(after.own[k]??0)))d.blockedStatuses++;}
  }
 }
 if(d?.resolved&&!defenceForced(next)&&!next.response&&!next.sideDamage)d.follow=false;
 if(!d||next.stage==='finished'||next.turn!==previous.turn)defenceClose(next);
}
function defenceSettle(s){
 const d=defenceCurrent(s);if(!d?.resolved||d.settled)return;
 const h=s.pending;d.settled=1;
 // Hold every other mitigation and modifier fixed. The marginal difference is
 // the resolved contribution of this defence, not a pro-rata split of a pool.
 if(h.grossDamage!==undefined&&(d.flat||d.half)){
  const without={...h,prevention:Math.max(0,(h.prevention??0)-d.flat),halfDefence:d.half?false:h.halfDefence};
  updateDamage(without);
  d.prevented=Math.max(0,incomingDamage({...s,pending:without})-incomingDamage(s));
 }else d.prevented=d.directPrevention;
 if(d.returnGenerated){
  const without={...h,returnDamage:Math.max(0,(h.returnDamage??0)-d.returnGenerated)};
  d.returnDealt=Math.max(0,returnDamageFor(s)-returnDamageFor({...s,pending:without}));
 }
 defenceClose(s);
}
function defenceRow(d){
 const values=defenceValueKeys.map(k=>d[k]);
 // Only assess no recorded outcome for attacks that actually settled.
 if(d.settled&&['returnDealt','prevented','healed','cp','drawn','ownStatuses','opponentStatuses','mechanicChanges','healthStolen','blockedStatuses'].every(k=>!d[k]))values[defenceValueKeys.indexOf('noOutcome')]=1;
 return values;
}
function defenceClose(s){
 const ledger=s.matchDefences,d=ledger?.open;if(!d)return;
 detailGroup(ledger.rows,[d.seat,d.form,d.name],defenceRow(d));if(Array.isArray(ledger.frequency)&&d.settled&&d.prevented>0)detailGroup(ledger.frequency,[d.seat,d.form,d.name],[1]);delete ledger.open;
}
function matchDefenceFrequencyPacket(s,defences){
 const rows=s.matchDefences?.frequency;if(!Array.isArray(rows))return undefined;
 return {v:1,rows:DTBridge.packDetailRows(rows.map(([seat,form,name,n])=>[seat,form,defences.names.indexOf(name),n]),4)};
}
function matchDefencePacket(s){
 const ledger=s.matchDefences;if(!ledger)return undefined;
 const rows=structuredClone(ledger.rows),names=[];
 if(ledger.open){const d=ledger.open;detailGroup(rows,[d.seat,d.form,d.name],defenceRow(d));}
 return {v:1,names,rows:DTBridge.packDetailRows(rows.map(([seat,form,name,...v])=>{let i=names.indexOf(name);if(i<0){i=names.length;names.push(name);}return [seat,form,i,...v];}),3+defenceValueKeys.length)};
}

// Statistics are optional and travel with the cloned engine state. No observer,
// logging side effect or global counter: discarded preview transitions cannot count.
function setTrackedHealth(player,value,category,source){
 if(value>player.hp){
  const healing=value-player.hp;
  const kind=category??player.matchMechanicContext?.[0]??"Unclassified";
  const name=source??player.matchMechanicContext?.[1]??"Unattributed healing";
  mechanicMeasure(player,kind,name,"Health restored",healing);
  if(player.matchHealing&&kind!=='Health transfer'&&name!=='Resurrect')player.matchHealing.total+=healing;
 }
 const stats=player.matchTelemetry;
 if(stats){const change=value-player.hp;if(change>0){stats.hpGained+=change;formMeasure(player,'Health gained',change);}else{stats.hpLost-=change;formMeasure(player,'Health lost',-change);}stats.lowestHp=Math.min(stats.lowestHp,value);}
 player.hp=value;
}
function setTrackedCP(player,value,kind,source){const stats=player.matchTelemetry;if(stats){const change=value-player.cp;if(change>0){stats.cpGained+=change;formMeasure(player,'CP gained',change);if(player.matchMechanicContext)mechanicMeasure(player,...player.matchMechanicContext,'CP gained',change);}else {stats.cpLost-=change;formMeasure(player,'CP lost (includes spent)',-change);if(['card','effect','dice'].includes(kind)){stats.cpSpent-=change;formMeasure(player,'CP spent',-change);if(kind!=='card')stats.effectCP-=change;}}if(change)detailCP(player,change,kind,source);}player.cp=value;}
function startMatchTelemetry(state){
 state.telemetryDetail={sources:[],dice:[],damage:[],components:[]};
 state.matchReductions=[];
 state.matchAchievementPeaks={turn:0,turnTotals:[0,0],players:state.players.map(()=>({
  turnDamage:[0,0],prevention:[0,0],returned:[0,0]
 }))};
 state.matchCardRolls=[];
 state.matchDefences={serial:0,rows:[],frequency:[]};
 state.telemetry={v:1,timeline:[[0,...state.players.map(p=>p.hp)]],truncated:false,maxDeficit:[0,0]};
 for(const [i,p] of state.players.entries()){
  p.matchCardDetail=[];p.matchCPDetail=[];p.matchDamageOrigins={};
  p.matchHealing={total:0,turn:0,turnTotal:0,peak:[0,0]};
  mechanicStart(p,i);p.matchRemovals=[];
  if(boardFormIndex(p)!==null){p.matchForms={rows:[],abilities:[],changes:[],turn:null,visited:[]};formMeasure(p,'Games started in form');}
  p.matchTelemetry={hpLost:0,hpGained:0,lowestHp:p.hp,prevented:0,primaryDealt:0,primaryReceived:0,returnReceived:0,sideReceived:0,upkeepReceived:0,drawn:0,played:0,sold:0,cardCP:0,cpGained:0,cpLost:0,cpSpent:0,effectCP:0,upgrades:0,activationAttempts:[0,0,0,0],defensiveFaces:[0,0,0,0,0,0],turnsTaken:Number(state.active===i),defenceAttempts:0,activated:0,failed:0,abilities:[],offensiveAttempts:0,offensiveRerolls:0,offensiveFaces:[0,0,0,0,0,0],declared:0,emptyRolls:0};
  state.telemetry.maxDeficit[i]=Math.max(0,state.players[1-i].hp-p.hp);
 }
 formTurnStart(state);
}
function telemetryAdd(player,key,amount=1){if(player.matchTelemetry&&Number.isSafeInteger(amount)&&amount>=0){player.matchTelemetry[key]+=amount;const formMetric=formTelemetryKeys[key];if(formMetric)formMeasure(player,formMetric,amount);}}
function telemetryAbility(player,name,kind){
 const rows=player.matchTelemetry?.abilities;if(!rows)return;
 const key=String(name??'Unknown').slice(0,40);
 let row=rows.find(r=>r[0]===key);
 if(!row){if(rows.length>=15){row=rows.find(r=>r[0]==='Other abilities');if(!row){row=['Other abilities',0,0,0];rows.push(row);}}else{row=[key,0,0,0];rows.push(row);}}
 row[kind]++;
}
// An announcement is a logical attempt, not merely a pass through the
// announcement screen. Track it outside the wire-format player counters.
function telemetryPendingDeclaration(s){
 const p=s.pending;
 return p?.telemetryName&&!p.telemetryActivated&&!p.telemetryFailed?{seat:s.active,name:p.telemetryName,turn:s.turn,form:p.telemetryForm}:null;
}
function telemetryFailDeclaration(s){
 const t=s.telemetry;if(!t)return false;
 const declaration=t.openDeclaration??telemetryPendingDeclaration(s);
 if(!declaration)return false;
 const player=s.players[declaration.seat];
 telemetryAdd(player,'failed');telemetryAbility(player,declaration.name,3);formAbility(player,declaration.name,3,declaration.form);
 delete t.openDeclaration;
 if(s.pending?.telemetryName===declaration.name&&!s.pending.telemetryActivated)s.pending.telemetryFailed=true;
 return true;
}
function telemetryDeclareAbility(s,name){
 const t=s.telemetry,player=s.players[s.active];if(!t||!player.matchTelemetry)return;
 const existing=t.openDeclaration??telemetryPendingDeclaration(s);
 if(existing&&existing.seat===s.active&&existing.turn===s.turn&&existing.name===name){
  // Changing dice can reopen the screen while the same ability still qualifies.
  // Reannouncing that same legal ability is not a second logical attempt.
  t.openDeclaration=existing;return;
 }
 if(existing){t.openDeclaration=existing;telemetryFailDeclaration(s);}
 const form=player.matchForms?boardFormIndex(player):undefined;
 t.openDeclaration={seat:s.active,name,turn:s.turn,form};
 telemetryAdd(player,'declared');telemetryAbility(player,name,1);formAbility(player,name,1,form);
}
function telemetryAbilityActivated(s){
 if(s.telemetry){const p=s.players[s.active],d=s.telemetry.openDeclaration,form=d?.form??s.pending?.telemetryForm;formAbility(p,d?.name??s.pending?.telemetryName??s.pending?.name,2,form);if(s.pending?.ultimate&&Number.isInteger(form))formMeasure(p,'Ultimates activated',1,form);delete s.telemetry.openDeclaration;}
}
function telemetryCheckDeclaration(previous,next){
 const t=next.telemetry,old=previous.players[previous.active]?.matchTelemetry,newStats=next.players[previous.active]?.matchTelemetry;
 // A saved announcement from 0.53.115/116 already had its declaration
 // counted. Recover its identity without adding another declaration.
 if(!t.openDeclaration&&old&&newStats&&old.failed===newStats.failed&&old.activated===newStats.activated){
  const pending=telemetryPendingDeclaration(next)??telemetryPendingDeclaration(previous);
  if(pending)t.openDeclaration=pending;
 }
 const open=t.openDeclaration;if(!open)return;
 let failed=next.stage==='finished'||next.turn!==open.turn||next.active!==open.seat;
 if(!failed&&!next.pending?.telemetryName&&!next.retry){
  const dice=effectiveDice(next.dice??[],next.players[open.seat]);
  const ability=abilitiesFor(next,open.seat).find(a=>a.name===open.name);
  failed=!dice.length||!ability||loki.blocked(next,open.seat,ability)||!qualifies(ability,dice,heroId(next,open.seat),scarletWitch.symbols(next,open.seat,dice));
 }
 if(failed){
  // Response handoffs may shallow-copy a state. Keep speculative and
  // previous state counters immutable when recording a committed failure.
  if(next.players===previous.players)next.players=[...next.players];
  if(next.players[open.seat]===previous.players[open.seat])next.players[open.seat]=structuredClone(next.players[open.seat]);
  telemetryFailDeclaration(next);
 }
}
function observeMatchTelemetry(previous,next,action){
 if(next===previous||!next.telemetry)return next;
 const t=next.telemetry;
 // A response handoff may shallow-copy the state; do not mutate the earlier save.
 if(t===previous.telemetry)next.telemetry=structuredClone(t);
 const current=next.telemetry;
 telemetryCheckDeclaration(previous,next);
 mechanicObserve(previous,next,action);
 defenceObserve(previous,next,action);
 removalObserve(previous,next,action);
 for(const [seat,player] of next.players.entries()){
  const healing=player.matchHealing;
  const gained=healing&&healing.total-previous.players[seat].matchHealing?.total;
  if(!(gained>0))continue;
  // End-of-turn effects settle before the active seat and turn advance.
  if(healing.turn!==previous.turn){healing.turn=previous.turn;healing.turnTotal=0;}
  healing.turnTotal+=gained;
  if(healing.turnTotal>healing.peak[0])healing.peak=[healing.turnTotal,healing.turn];
 }
 for(let i=0;i<2;i++)current.maxDeficit[i]=Math.max(current.maxDeficit[i],next.players[1-i].hp-next.players[i].hp);
 if(next.turn!==previous.turn)telemetryAdd(next.players[next.active],'turnsTaken');
 if(next.turn!==previous.turn||next.stage==='finished'&&previous.stage!=='finished'){
  const point=[next.stage==='finished'?next.turn:previous.turn,...next.players.map(p=>p.hp)];
  const last=current.timeline.at(-1);
  if(last[0]===point[0])current.timeline[current.timeline.length-1]=point;
  else if(current.timeline.length<64)current.timeline.push(point);
  else {current.timeline[current.timeline.length-1]=point;current.truncated=true;}
 }
 return next;
}
function matchAchievementPacket(state){
 if(!state.matchAchievementPeaks)return undefined;
 const hasHealing=state.players.every(p=>p.matchHealing);
 const players=state.matchAchievementPeaks.players.map((peaks,seat)=>{
  if(!hasHealing)return peaks;
  const {total,peak}=state.players[seat].matchHealing;
  return {...peaks,healing:total,turnHealing:peak};
 });
 return {v:1,players};
}
function matchTelemetryPacket(state){
 if(!state.telemetry||state.players.some(p=>!p.matchTelemetry))return undefined;
 const t={v:1,players:state.players.map(p=>structuredClone(p.matchTelemetry)),maxDeficit:[...state.telemetry.maxDeficit],timeline:structuredClone(state.telemetry.timeline),truncated:state.telemetry.truncated};
 if(state.stage==='finished'){const point=[state.turn,...state.players.map(p=>p.hp)];if(t.timeline.at(-1)[0]===point[0])t.timeline[t.timeline.length-1]=point;else if(t.timeline.length<64)t.timeline.push(point);else{t.timeline[t.timeline.length-1]=point;t.truncated=true;}}
 return t;
}

// Phase 4: detailed, optional event data. State-local and serialisable; nothing
// is written to storage or a shared counter during a speculative transition.
const detailCPKinds=['gain','card','dice','effect','forced'];
const detailCardKinds=['draw','play','sell','discard','retrieve','search','install','returnDeck','store','release','deckDiscard','recycle','reveal','spellCast','rejectDraw','rejectUse','rejectDiscard','rejectRecycle'];
const detailDamageKinds=['primary','return','side','upkeep','healthTransfer'];
const detailDiceKinds=['offensive','offensiveReroll','defence','supplementary','reactiveReroll','change'];
function detailSeat(seat){return seat===0||seat===1?seat:2;}
function detailSource(d,name){
 const label=String(name??'Unknown').slice(0,80)||'Unknown';
 let index=d.sources.indexOf(label);if(index<0){index=d.sources.length;d.sources.push(label);}return index;
}
function detailCP(p,delta,kind,source){if(!p.matchCPDetail)return;const k=delta>0?0:(['card','dice','effect'].includes(kind)?detailCPKinds.indexOf(kind):4);const label=String(source??(delta>0?'CP gained':kind==='card'?'Card payment':kind==='dice'?'Dice payment':kind==='effect'?'Other voluntary payment':'Forced loss')).slice(0,80);detailGroup(p.matchCPDetail,[k,label],[Math.abs(delta),1]);}
function detailCard(p,kind,ids){
 const rows=p?.matchCardDetail;if(!rows)return;const k=detailCardKinds.indexOf(kind);
 if(k<0)return;for(const id of Array.isArray(ids)?ids:[ids]){
  if(!Number.isInteger(id)||id<1||id>100)continue;
  const row=rows.find(r=>r[0]===k&&r[1]===id);
  if(row)row[2]++;else rows.push([k,id,1]);
 }
}
function detailGroup(rows,key,values){
 const row=rows.find(r=>key.every((v,i)=>r[i]===v));
 if(row){values.forEach((v,i)=>row[key.length+i]+=v);}else rows.push([...key,...values]);
}
// Actual HP lost is sampled at settlement, before later healing; overkill and
// revival are separate from post-mitigation damage. Gross components are a
// separate ledger, so a combined mitigation pool cannot double count damage.
function detailDamage(s,receiver,kind,name,owner,gross,resolved,actual,components=[]){
 const d=s.telemetryDetail;if(!d)return;
 const k=detailDamageKinds.indexOf(kind);if(k<0)return;
 if(![gross,resolved,actual].every(n=>Number.isSafeInteger(n)&&n>=0))return;
 const seat=detailSeat(receiver),from=detailSeat(owner),source=detailSource(d,name);
 if(from!==2&&from!==receiver&&kind!=='healthTransfer')recordAchievementTurnDamage(s,from,resolved);
 if(gross||resolved||actual)detailGroup(d.damage,[seat,from,k,source],[gross,resolved,actual,1]);
 if(resolved||actual){
   if(resolved&&kind==='healthTransfer'){
    formMeasure(s.players[receiver],'Health transferred out',resolved);
    if(from!==2&&from!==receiver)formMeasure(s.players[from],'Health transferred in',resolved);
   }else if(resolved){
    formMeasure(s.players[receiver],'Damage received',resolved);
    if(from===receiver)formMeasure(s.players[receiver],'Self damage',resolved);
    else if(from!==2)formMeasure(s.players[from],'Damage dealt',resolved);
   }
   const [category,label]=mechanicDamageSource(s,kind,name,owner);
   if(resolved&&kind==='healthTransfer'){mechanicMeasure(s.players[receiver],category,label,'Health transferred out',resolved);if(from!==2&&from!==receiver)mechanicMeasure(s.players[from],category,label,'Health transferred in',resolved);}
   else if(resolved){
    mechanicMeasure(s.players[receiver],category,label,from===receiver?'Self damage':from===2?'Damage received (owner unknown)':'Damage received',resolved);
    if(from!==2&&from!==receiver)mechanicMeasure(s.players[from],category,label,'Damage dealt',resolved);
   }
 }
 for(const [label,origin,amount] of components){
  if(Number.isSafeInteger(amount)&&amount>0)detailGroup(d.components,[seat,detailSeat(origin),k,detailSource(d,label)],[amount]);
 }
}
function recordAchievementPeak(state,seat,key,amount){
 const peaks=state.matchAchievementPeaks?.players[seat];
 if(peaks&&amount>peaks[key][0])peaks[key]=[amount,state.turn];
}
function recordAchievementTurnDamage(state,seat,amount){
 const peaks=state.matchAchievementPeaks;
 if(!peaks||!amount)return;
 if(peaks.turn!==state.turn){
  peaks.turn=state.turn;
  peaks.turnTotals=[0,0];
 }
 peaks.turnTotals[seat]+=amount;
 recordAchievementPeak(state,seat,'turnDamage',peaks.turnTotals[seat]);
}
function detailLost(p,before){return Math.max(0,(p.matchTelemetry?.hpLost??0)-before);}
function detailReturnComponents(s){
 const h=s.pending,def=1-s.active;
 const sky=h.skywardReturnTracked??0,cloudy=h.skywardCardReturn??0;
 return [['Defence / return effects',def,(h.returnDamage??0)-(h.armorReturn?.amount??0)-sky-cloudy],
  ['Skyward',def,sky],['Cloudy!',def,cloudy],
  [h.armorReturn?.name,def,h.armorReturn?.amount??0],['Undead return',def,h.necroReturn??0],
  ['Disengage',def,h.disengageDamage??0],['Back Strike',def,h.backStrikeDamage??0],
  ['Artificer self damage',s.active,h.artSelfDamage??0],['Barbed Vine',detailStatusOwner(s.players[s.active],'barbed'),vineDamage(s)],
  ['Absolution',def,h.absolutionReturn??0],['Retribution',def,h.retribution?retributionDamage({...h,damage:incomingDamage(s)},shadowAvoids(s)):0],
  ['Recoil',s.active,incomingDamage(s)>0?h.recoil??0:0]].filter(r=>r[2]>0);
}
function detailCombinedDamage(s,receiver,kind,label,gross,resolved,actual,components){
 const owners=[...new Set(components.map(r=>detailSeat(r[1])))];
 if(kind==='return'&&s.matchAchievementPeaks){
  const opponent=1-receiver;
  const fromOpponent=owners.length===1&&owners[0]===opponent?resolved:
   gross===resolved&&components.reduce((n,r)=>n+r[2],0)===gross
   ?components.reduce((n,[,owner,amount])=>n+(owner===opponent?amount:0),0):0;
  recordAchievementPeak(s,opponent,'returned',fromOpponent);
 }
 if(components.length===1){const [name,owner]=components[0];detailDamage(s,receiver,kind,name,owner,gross,resolved,actual,components);return;}
 // With no mitigation, resolved amounts are attributable. HP loss after
 // overkill remains pooled unless there was only one source owner.
 if(components.length&&components.reduce((n,r)=>n+r[2],0)===gross&&gross===resolved){
  for(const [name,owner,amount] of components)detailDamage(s,receiver,kind,name,owner,amount,amount,actual===resolved?amount:0,[[name,owner,amount]]);
  if(actual!==resolved&&actual>0)detailDamage(s,receiver,kind,'HP loss across mixed sources',owners.length===1?owners[0]:2,0,0,actual);
 }else detailDamage(s,receiver,kind,label,owners.length===1?owners[0]:2,gross,resolved,actual,components);
}
function matchCardRollPacket(s){return {v:1,rows:DTBridge.packDetailRows(s.matchCardRolls,11)};}
function recordCardRoll(s,card,dice){
 if(!Array.isArray(s.matchCardRolls)||!Number.isInteger(card.id)||!dice.length)return;
 const faces=[0,0,0,0,0,0,0];
 for(const f of dice)faces[Number.isInteger(f)&&f>=1&&f<=6?f-1:6]++;
 s.matchCardRolls.push([card.seat,card.id,card.statRerolls??0,card.statChanges??0,...faces]);
}
function matchDetailPacket(s){
 if(!s.telemetryDetail||s.players.some(p=>!p.matchCardDetail))return undefined;
 const d=s.telemetryDetail, dictionary={sources:[...d.sources]};
 const cards=s.players.flatMap((p,seat)=>p.matchCardDetail.map(([kind,id,count])=>{
  let name;try{name=kind>=14?krampus.names[id-1]:seatCard(s,seat,id).name;}catch{}
  return [seat,kind,id,count,detailSource(dictionary,name??'Card '+id)];
 }));
 const cp=s.players.flatMap((p,seat)=>(p.matchCPDetail??[]).map(([kind,label,amount,count])=>[seat,kind,detailSource(dictionary,label),amount,count]));
 return {v:1,sources:dictionary.sources,cp:DTBridge.packDetailRows(cp,5),dice:DTBridge.packDetailRows(d.dice,8),damage:DTBridge.packDetailRows(d.damage,8),components:DTBridge.packDetailRows(d.components,5),cards:DTBridge.packDetailRows(cards,5)};
}

function detailUpkeepComponents(s,seat,damageSources,unpreventable){
 const c=Object.entries(damageSources).map(([source,amount])=>[source,s.detailUpkeepOwners?.[seat]?.[source]??(source==='Cursed Doubloon'?1-seat:source==='Burn'?detailStatusOwner(s.players[seat],'burn'):source==='Poison'?detailStatusOwner(s.players[seat],'poison'):2),amount]);
 if(unpreventable)c.push(['Cursed',seat,unpreventable]);return c;
}

// Provenance is limited to damage-producing statuses whose grant path supplies
// a seat. Multiple origins or unspecified grants remain deliberately ambiguous.
const detailedDamageStatuses=new Set(['burn','poison','delayedPoison','bleed','wound','phoenixBurn','barbed','powderKeg','nanite','disruption']);
function detailStatusGrant(p,key,prior,source){
 if(!p.matchDamageOrigins||!detailedDamageStatuses.has(key)||Number(p[key])<=Number(prior))return;
 const owner=detailSeat(source);p.matchDamageOrigins[key]=prior&&p.matchDamageOrigins[key]!==owner?2:owner;
}
function detailStatusOwner(p,key){return detailSeat(p?.matchDamageOrigins?.[key]);}

// Phase 5. Outcome categories are exclusive for a settlement; a combined
// attack/mitigation pool is not split by arbitrary proportions. Stock changes
// are transition observations, NOT interchangeable with confirmed grants/spends.
const mechanicMetrics=['Starting stock','Ending stock','Observed increase','Observed decrease','Shared grants','Shared removals','Confirmed spends','Roll attempts','Roll successes','Abilities blocked','Health restored','Damage prevented','Damage dealt','Damage received','Self damage','Damage received (owner unknown)','Inflicted (known grant)','Cards drawn','CP gained','Dice rerolled','Statuses removed','Bonus damage (nominal)','Prevention (nominal)','Extra roll phases','Roll attempts lost','Health transferred out','Health transferred in'];
const mechanicCategories=['Status effect','Hero mechanic','Card','Offensive ability (combined)','Defensive ability / mixed return','Mixed / unclassified','Health transfer','Unclassified'];
function mechanicMeasure(p,category,name,metric,amount=1){
 const rows=p?.matchMechanics;if(!rows||!Number.isSafeInteger(amount)||amount<0||!mechanicMetrics.includes(metric)||!mechanicCategories.includes(category))return;
 if(!amount&&!['Starting stock','Ending stock'].includes(metric))return;
 detailGroup(rows,[category,String(name||'Unknown').slice(0,80),metric],[amount,1]);
}
function mechanicStockEntries(p){
 const out={};
 const put=(category,label,n)=>{n=Number(n);if(Number.isSafeInteger(n)&&n>=0)out[JSON.stringify([category,label])]=n;};
 for(const key of new Set([...statusKeys,'blessing','doubloon','covertOps','cosmicRay','glide',...alchemist.types])){
  const n=p[key];if(typeof n==='number'||typeof n==='boolean')put('Status effect',statusLabel(key),n);
 }
 for(const [key,label] of [['seedling','Seedling'],['sapling','Sapling'],['dryad','Dryad'],['corpses','Corpses'],['moonShard','Moon Shards'],['footwork','Footwork position'],['sunDial','Sun Dial'],['shapeShift','Shapeshift'],['nevermoreVitality','Nevermore vitality'],['manifestDie','Manifest die value'],['werewolf','Werewolf form'],['cursed','Cursed form'],['darkPhoenix','Dark Phoenix form']])if(typeof p[key]==='number'||typeof p[key]==='boolean')put('Hero mechanic',label,p[key]);
 for(const [key,label] of [['forgeOre','Stored ore'],['rejects','Rejects'],['spellBook','Spell Book']])if(Array.isArray(p[key]))put('Hero mechanic',label,p[key].length);
 if(p.nyra){put('Hero mechanic','Nyra Health',p.nyra.hp);put('Hero mechanic','Nyra downed',p.nyra.downed);}
 if(p.pirateCoins&&[0,1].includes(p.matchMechanicsSeat)){put('Hero mechanic','Own Doubloons',p.pirateCoins[p.matchMechanicsSeat]??0);put('Status effect','Cursed Doubloon',p.pirateCoins[1-p.matchMechanicsSeat]??0);}
 if(typeof p.druidForm==='string')for(const form of ['druid','bear','cat'])put('Hero mechanic','Druid form: '+form,Number(p.druidForm===form));
 if(p.freezer){put('Hero mechanic','Freezer Ice Shards',p.freezer.shards);put('Hero mechanic','Freezer Glide',p.freezer.glide);}
 if(p.armor){
  if(p.matchArmourTracked)for(const slot of ['helm','shield'])for(let tier=1;tier<=3;tier++)
    put('Status effect',forgemaster.armorName(slot,tier),Number(p.armor[slot]===tier));
  else for(const [k,v] of Object.entries(p.armor))put('Hero mechanic',k==='helm'?'Helmet tier':'Shield tier',v);
 }
 if(p.bots)for(const [k,v] of Object.entries(p.bots))put('Hero mechanic','Bot: '+k,v);
 if(p.undead)for(const [k,v] of Object.entries(p.undead))put('Hero mechanic','Undead: '+k,v);
 if(p.lightningCharges)for(const [k,v] of Object.entries(p.lightningCharges))put('Hero mechanic','Lightning: '+k,v);
 if(p.aces)for(const [k,v] of Object.entries(p.aces)){put('Hero mechanic','Ace '+k+' face up',v.up);put('Hero mechanic','Ace '+k+' charge',v.charge);}
 return out;
}
function mechanicStart(p,seat){p.matchMechanics=[];p.matchMechanicsSeat=seat;p.matchMechanicInflict=[];p.matchWindShearPrevention=true;p.matchTokenOutcomeAudit=true;p.matchDirectOffensiveCP=true;if(p.armor)p.matchArmourTracked=true;p.matchMechanicInitial=mechanicStockEntries(p);}
function mechanicBalance(p,key){const v=p[key];return typeof v==='number'||typeof v==='boolean'?Number(v):0;}
function mechanicGrant(p,key,prior,sourceSeat){
 const amount=mechanicBalance(p,key)-prior;if(!p.matchMechanics||amount<=0)return;
 mechanicMeasure(p,'Status effect',statusLabel(key),'Shared grants',amount);formMeasure(p,'Recorded status-effect gains',amount);
 if((sourceSeat===0||sourceSeat===1)&&sourceSeat!==p.matchMechanicsSeat)detailGroup(p.matchMechanicInflict,[sourceSeat,statusLabel(key)],[amount,1]);
}
function mechanicRemoval(p,key,prior){const amount=prior-mechanicBalance(p,key);if(amount>0)mechanicMeasure(p,'Status effect',statusLabel(key),'Shared removals',amount);}
const mechanicSpendActions={useCleanse:'cleanse',boostChi:'chi',preventChi:'chi',evade:'evasive',evadeReturn:'evasive',evadeSide:'evasive',evadeUpkeep:'evasive',saplingDraw:'sapling',dryadPrevent:'dryad',spendOcean:'strengthOcean',flight:'flight',spendWindShear:'windShear',spendDissolution:'dissolution',spendSupport:'support',spendBattlePlan:'battlePlan',spendGlide:'glide',spendSneak:'sneak',spendGuardBreak:'guardBreak',spendDejaVu:'dejaVu',spendCombo:'combo'};
function mechanicObserve(previous,next,action){
 if(!action||!previous.players.every(p=>p.matchMechanics)||!next.players.every(p=>p.matchMechanics))return;
 const type=action.type??'';
 const keys=new Set([...statusKeys,'blessing','glide','cosmicRay','covertOps',...alchemist.types]);
 const spend=mechanicSpendActions[type]??(type.startsWith('spend')?type.slice(5,6).toLowerCase()+type.slice(6):['crit','accuracy','protect','retribution','wellspring','ninjutsu','smoke','seedling','sapling','dryad'].includes(type)?type:null);
 for(let seat=0;seat<2;seat++){
  const before=previous.players[seat],p=next.players[seat];
  if(p===before)continue;
  const a=mechanicStockEntries(before),b=mechanicStockEntries(p);
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
   const delta=(b[k]??0)-(a[k]??0);if(!delta)continue;
   const [category,name]=JSON.parse(k);
   mechanicMeasure(p,category,name,delta>0?'Observed increase':'Observed decrease',Math.abs(delta));
   if(delta<0&&spend&&(keys.has(spend)||['seedling','sapling','dryad'].includes(spend))&&name===statusLabel(spend)){
    const old=before.matchMechanics.find(r=>r[0]===category&&r[1]===name&&r[2]==='Confirmed spends')?.[3]??0;
    const now=p.matchMechanics.find(r=>r[0]===category&&r[1]===name&&r[2]==='Confirmed spends')?.[3]??0;
    if(now===old)mechanicMeasure(p,category,name,'Confirmed spends',-delta);
   }
  }
  // Explicit reason-level spends cover nonstandard actions and spends followed
  // by a same-action gain. Never add them again when a path already logged it.
  if(p.matchTokenOutcomeAudit&&before.matchRemovals&&p.matchRemovals){
   const old=removalTotals(before),now=removalTotals(p),a=removalConfirmedSpends(before),b=removalConfirmedSpends(p);
   for(const [name,r] of now){
    const missing=r.spent-(old.get(name)?.spent??0)-((b.get(name)??0)-(a.get(name)??0));
    if(missing>0)mechanicMeasure(p,'Status effect',name,'Confirmed spends',missing);
   }
  }
  if(type==='useCleanse'&&before.cleanse>p.cleanse)mechanicMeasure(p,'Status effect','Cleanse','Statuses removed',Math.max(0,mechanicBalance(before,action.status)-mechanicBalance(p,action.status)));
 }
}
// New audited paths are only complete in games started on this release.
function tokenOutcome(p,name,metric,amount=1){
 if(p.matchTokenOutcomeAudit)mechanicMeasure(p,'Status effect',name,metric,amount);
}
function tokenFlat(s,seat,name,amount,kind){
 if(!s.players[seat].matchTokenOutcomeAudit||!amount)return;
 const hit=kind==='side'?s.sideDamage:s.pending;
 if(!hit)return;
 const key=kind==='return'?'mechanicReturnFlat':'mechanicFlat';
 (hit[key]??=[]).push(['Status effect',name,amount]);
 tokenOutcome(s.players[seat],name,'Prevention (nominal)',amount);
}
function tokenHalf(s,seat,name,kind){
 if(!s.players[seat].matchTokenOutcomeAudit)return;
 const hit=kind==='side'?s.sideDamage:s.pending;
 if(!hit)return;
 const key=kind==='return'?'mechanicReturnHalf':'mechanicHalf';
 (hit[key]??=[]).push(['Status effect',name,1]);
}
function mechanicHalfSource(total,protect,rows=[]){
 const sources=[...rows];
 if(protect)sources.push(['Status effect','Protect',protect]);
 return sources.reduce((n,r)=>n+r[2],0)===total&&new Set(sources.map(r=>JSON.stringify(r.slice(0,2)))).size===1?sources[0].slice(0,2):['Mixed / unclassified','Half-damage effects'];
}
function mechanicScope(s,category,name,fn){
 if(!s.players.some(p=>p.matchMechanics))return fn();
 const old=s.players.map(p=>p.matchMechanicContext);
 const target=s.stage==='sideDamage'?s.sideDamage:s.pending;
 const field='prevention',before=target?.[field]??0,beforeReturn=target?.returnPrevention??0;
 s.players.forEach(p=>{p.matchMechanicContext=[category,name];});
 try{return fn();}finally{
  s.players.forEach((p,i)=>{if(old[i])p.matchMechanicContext=old[i];else delete p.matchMechanicContext;});
  const amount=(target?.[field]??0)-before;
  if(target&&amount>0){(target.mechanicFlat??=[]).push([category,name,amount]);}
  const ret=(target?.returnPrevention??0)-beforeReturn;if(target&&ret>0)(target.mechanicReturnFlat??=[]).push([category,name,ret]);
 }
}
const mechanicDamageTokenNames=new Set(['Bag of Tricks','Burn','Poison','Delayed Poison','Bleed','Wound','Phoenix Burn','Barbed Vine','Powder Keg','Nanite','Nanites','Disruption','Time Bomb','Webbed','Kinetic Energy','Charged Gem','Cursed Doubloon','Retribution','Back Strike','Cosmic Flare','Egg Nog','Holy Presence','Wind Shear','Skyward']);
const mechanicDamageResources=new Set(['Cursed','Lightning','Mjölnir','Nanobot','Undead return','Disengage','Absolution','Artificer self damage','Recoil','Absorb Vitality','Nevermore Attack!']);
function mechanicDamageSource(s,kind,name,owner){
 if(kind==='healthTransfer')return ['Health transfer',name];
 if(kind==='primary')return ['Offensive ability (combined)',name];
 if(name==='Terrorize')return ['Status effect','Dreadful'];
 if(name==='Nanobot'||name==='Nanites')return ['Status effect','Nanite'];
 if(mechanicDamageTokenNames.has(name)||forgemaster.armorNames.includes(name))return ['Status effect',name];
 if(mechanicDamageResources.has(name))return ['Hero mechanic',name];
 if(typeof name==='string'&&name.startsWith('Combined'))return ['Mixed / unclassified',name];
 if(kind==='return'&&name==='Cloudy!')return ['Card',name];
 if(kind==='return')return ['Defensive ability / mixed return',name];
 const seats=owner===0||owner===1?[owner]:[0,1];if(seats.some(seat=>[...sharedCards,...heroRoster[heroId(s,seat)].cards].some(row=>row[0]===name)))return ['Card',name];
 return ['Mixed / unclassified',name];
}
function mechanicPreventionSource(s,seat,source){
 if(source.endsWith('(Parlay)'))return ['Status effect','Parlay'];
 const side=s.stage==='sideDamage'&&s.sideDamage?.seat===seat?s.sideDamage:null;
 const p=side??s.pending;
 if(source.startsWith('Upkeep')){
  const u=s.upkeepMitigation?.[seat]??{},active=seat===s.active;
  const candidates=[];
  if(u.flat||(active&&s.upkeepPrevention)){const rows=u.mechanicFlat??[];candidates.push(rows.reduce((n,r)=>n+r[2],0)===(u.flat??0)&&!(active&&s.upkeepPrevention)&&new Set(rows.map(r=>JSON.stringify(r.slice(0,2)))).size===1?rows[0].slice(0,2):['Mixed / unclassified','Upkeep flat prevention']);}
  if(u.halves||(active&&s.upkeepProtect))candidates.push(!(active&&s.upkeepProtect)?mechanicHalfSource(u.halves??0,u.mechanicProtect,u.mechanicHalf):['Mixed / unclassified','Upkeep half-damage effects']);
  if(u.avoided||(active&&(s.upkeepEvaded||s.upkeepInvulnerability)))candidates.push(u.mechanicAvoidSource??(u.mechanicAvoid?['Status effect',u.mechanicAvoid]:['Mixed / unclassified','Upkeep avoidance']));
  return candidates.length===1?candidates[0]:['Mixed / unclassified','Upkeep prevention'];
 }
 if(!p)return ['Mixed / unclassified','Unattributed prevention'];
 const isReturn=!side&&source==='Return damage';
 const flat=isReturn?p.returnPrevention??0:p.prevention??0;
 const halves=isReturn?p.returnProtect??0:p.protect??0;
 const candidates=[];
 if(flat){
  const rows=isReturn?p.mechanicReturnFlat??[]:p.mechanicFlat??[];
  const sum=rows.reduce((n,r)=>n+r[2],0),names=new Set(rows.map(r=>JSON.stringify(r.slice(0,2))));
  candidates.push(sum===flat&&names.size===1?rows[0].slice(0,2):['Mixed / unclassified','Flat prevention']);
 }
 if(halves)candidates.push(mechanicHalfSource(halves,isReturn?p.mechanicReturnProtect:p.mechanicProtect,isReturn?p.mechanicReturnHalf:p.mechanicHalf));
 if(isReturn){
  if(p.returnEvaded)candidates.push(['Status effect',p.mechanicReturnEvade??'Evasive / avoidance']);
  if(p.returnInvulnerable)candidates.push(p.mechanicReturnInvulnerability??['Mixed / unclassified','Invulnerability']);
 }else{
  if(p.evaded)candidates.push(['Status effect',p.mechanicEvade??'Evasive / avoidance']);
  if(p.parlayBlocked)candidates.push(['Status effect','Parlay']);
  if(!side&&p.blindingHalf)candidates.push(['Status effect','Blinding Light']);
  if(!side&&p.halfDefence)candidates.push(['Defensive ability / mixed return','Half-damage defence']);
  if(p.illusionPreventAll||p.illusionHalves)candidates.push(['Status effect','Illusion']);
  if(p.shadowBlocked||!side&&(p.shadowAvoided||s.players[seat].matchTokenOutcomeAudit&&seat===1-s.active&&shadowAvoids(s)))candidates.push(['Status effect','Shadows']);
  if(p.invulnerabilityAll)candidates.push(p.mechanicInvulnerability??['Mixed / unclassified','Invulnerability']);
 }
 return candidates.length===1?candidates[0]:['Mixed / unclassified','Combined or unattributed prevention'];
}
function matchMechanicsPacket(s){
 if(!s.players.every(p=>p.matchMechanics&&p.matchMechanicInitial))return undefined;
 const names=[],rows=[],index=name=>{let i=names.indexOf(name);if(i<0){i=names.length;names.push(name);}return i;};
 // An unused dictionary entry is an explicit backwards-compatible capability
 // marker, not a fabricated token or zero outcome. No old save is upgraded.
 if(s.players.every(p=>p.matchWindShearPrevention))index('Coverage: Wind Shear prevention v1');
 if(s.players.every(p=>p.matchTokenOutcomeAudit))index('Coverage: token outcome audit v1');
 if(s.players.every(p=>p.matchDirectOffensiveCP))index('Coverage: direct offensive CP v1');
 const put=(seat,cat,name,metric,amount,count)=>{detailGroup(rows,[seat,mechanicCategories.indexOf(cat),index(name),mechanicMetrics.indexOf(metric)],[amount,count]);};
 for(const [seat,p] of s.players.entries()){
  for(const [cat,name,metric,n,count] of p.matchMechanics)put(seat,cat,name,metric,n,count);
  const a=p.matchMechanicInitial,b=mechanicStockEntries(p),keys=new Set([...Object.keys(a),...Object.keys(b)]);
  for(const r of p.matchMechanics)if(['Observed increase','Observed decrease'].includes(r[2]))keys.add(JSON.stringify(r.slice(0,2)));
  for(const k of keys){const [cat,name]=JSON.parse(k);if(!(p.matchArmourTracked&&cat==='Status effect'&&forgemaster.armorNames.includes(name)||a[k]||b[k]||p.matchMechanics.some(r=>r[0]===cat&&r[1]===name&&['Observed increase','Observed decrease'].includes(r[2]))))continue;put(seat,cat,name,'Starting stock',a[k]??0,1);put(seat,cat,name,'Ending stock',b[k]??0,1);}
  for(const [actor,name,amount,count] of p.matchMechanicInflict)put(actor,'Status effect',name,'Inflicted (known grant)',amount,count);
 }
 return {v:1,names,rows:DTBridge.packDetailRows(rows,6)};
}

// Reason-specific token accounting is independent of the Phase 5 packet.
// The mutation hooks are authoritative; a residual observed net decrease is
// explicitly unclassified unless an audited spend path identifies it.
const removalReasons=['Spent','Natural resolution','Natural expiry','Deliberate removal','Transferred','Unclassified decrease','Infliction cancelled','Converted'];
function removalNote(p,key,amount,reason='Unclassified decrease',actor,source){
 if(!p?.matchRemovals||!Number.isSafeInteger(amount)||amount<=0||!removalReasons.includes(reason))return;
 const name=statusLabel(key),who=reason==='Spent'?(p.matchMechanicsSeat??2):detailSeat(actor);
 detailGroup(p.matchRemovals,[name,reason,who,String(source??(reason==='Unclassified decrease'?'Unclassified':name)).slice(0,80)],[amount,1]);
}
function removalCapture(p,key,fn,reason,actor,source){
 if(!p?.matchRemovals||reason==='skip')return fn();
 const before=mechanicBalance(p,key),result=fn();
 removalNote(p,key,before-mechanicBalance(p,key),reason,actor,source);
 return result;
}
function removalClear(p,key,reason,actor,source){
 return removalCapture(p,key,()=>{p[key]=typeof p[key]==='boolean'?false:0;},reason,actor,source);
}
// Track a successful actual transfer, not just choosing a transfer option.
// If a gain is blocked or capped, record the lost token separately.
function removalTransfer(state,from,key,actor,source,fn){
 const p=state.players[from],q=state.players[1-from],before=mechanicBalance(p,key),other=mechanicBalance(q,key),receivedLosses=removalTotals(q).get(statusLabel(key))?.all??0;
 // A hero-specific gain can be queued until after the current card's mutation.
 // Attach a state-local receipt to that exact gain, not to an arbitrary later
 // increase of the same token. A provisional known-source loss covers saves
 // paused at an overflow decision; it is reclassified only on actual receipt.
 const receipt=p.matchRemovals?{from,key,actor,source,amount:0}:null;
 const result=fn(receipt);
 if(receipt){
  const lost=Math.max(0,before-mechanicBalance(p,key));
  // A received token can immediately resolve (e.g. the final Kinetic Energy
  // triggers a burst). Include that actual loss when calculating the grant.
  const received=mechanicBalance(q,key)-other+(removalTotals(q).get(statusLabel(key))?.all??0)-receivedLosses;
  const moved=Math.min(lost,Math.max(0,received));
  receipt.amount=lost-moved;
  removalNote(p,key,moved,'Transferred',actor,source);
  removalNote(p,key,lost-moved,'Unclassified decrease',actor,source+' (not received)');
 }
 return result;
}
function deferRemovalTransfer(receipt,task){
 if(receipt&&task)task.removalTransfer=receipt;
}
// Resolve a single queued transfer against its own actual grant. The pending
// loss was already recorded in the original card action, so never add it twice.
function receiveDeferredTransfer(state,receipt,fn){
 if(!receipt||!receipt.amount)return fn();
 const p=state.players[receipt.from],q=state.players[1-receipt.from],key=receipt.key;
 const before=mechanicBalance(q,key),losses=removalTotals(q).get(statusLabel(key))?.all??0,result=fn();
 const received=mechanicBalance(q,key)-before+(removalTotals(q).get(statusLabel(key))?.all??0)-losses;
 const moved=Math.min(receipt.amount,Math.max(0,received));
 if(moved>0&&p.matchRemovals){
  const name=statusLabel(key),who=detailSeat(receipt.actor),label=String(receipt.source+' (not received)').slice(0,80);
  const index=p.matchRemovals.findIndex(row=>row[0]===name&&row[1]==='Unclassified decrease'&&row[2]===who&&row[3]===label);
  if(index>=0&&p.matchRemovals[index][4]>=moved){
   const row=p.matchRemovals[index];row[4]-=moved;
   if(moved===receipt.amount)row[5]--;
   if(!row[4])p.matchRemovals.splice(index,1);
   removalNote(p,key,moved,'Transferred',receipt.actor,receipt.source);
  }
 }
 receipt.amount=0;
 return result;
}

function removalTotals(p){
 const out=new Map();
 for(const [name,reason,actor,source,amount] of p.matchRemovals??[]){
  const row=out.get(name)??{all:0,spent:0};row.all+=amount;if(reason==='Spent')row.spent+=amount;out.set(name,row);
 }
 return out;
}
function removalConfirmedSpends(p){
 const totals=new Map();
 for(const [category,name,metric,amount] of p.matchMechanics??[])if(category==='Status effect'&&metric==='Confirmed spends')totals.set(name,amount);
 return totals;
}
function removalObserve(previous,next,action){
 if(!action||!previous.players.every(p=>p.matchRemovals)||!next.players.every(p=>p.matchRemovals))return;
 for(let seat=0;seat<2;seat++){
  const before=previous.players[seat],p=next.players[seat];if(p===before)continue;
  const a=mechanicStockEntries(before),b=mechanicStockEntries(p),old=removalTotals(before),now=removalTotals(p),spentBefore=removalConfirmedSpends(before),spentAfter=removalConfirmedSpends(p);
  for(const k of new Set([...Object.keys(a),...Object.keys(b)])){
   const [category,name]=JSON.parse(k);if(category!=='Status effect')continue;
   const lost=Math.max(0,(a[k]??0)-(b[k]??0)),tracked=(now.get(name)?.all??0)-(old.get(name)?.all??0),residual=Math.max(0,lost-tracked);
   if(!residual)continue;
   const key=[...new Set([...statusKeys,'blessing','doubloon','covertOps','cosmicRay','glide',...alchemist.types])].find(k=>statusLabel(k)===name);if(!key)continue;
   // Confirmed spend totals are exact only for instrumented paths. Subtract
   // mutation-level spends already recorded in this same committed action.
   const extraSpend=Math.min(residual,Math.max(0,(spentAfter.get(name)??0)-(spentBefore.get(name)??0)-((now.get(name)?.spent??0)-(old.get(name)?.spent??0))));
   removalNote(p,key,extraSpend,'Spent',seat,name);
   removalNote(p,key,residual-extraSpend,'Unclassified decrease',2,'Observed net decrease');
  }
 }
}
function matchRemovalPacket(s){
 if(!s.players.every(p=>p.matchRemovals&&p.matchMechanics))return undefined;
 const names=[],rows=[],index=name=>{let i=names.indexOf(name);if(i<0){i=names.length;names.push(name);}return i;};
 for(const [holder,p] of s.players.entries())for(const [name,reason,actor,source,amount,count] of p.matchRemovals)
  rows.push([holder,actor,removalReasons.indexOf(reason),index(name),index(source),amount,count]);
 return {v:1,names,rows:DTBridge.packDetailRows(rows,7)};
}
