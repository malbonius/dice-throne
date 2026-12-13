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

function queueUpkeepDamage(state, seat, source, amount, owner) {
  if (!amount) return;
  const sources = (state.upkeepSources ??= [{}, {}])[seat];
  sources[source] = (sources[source] ?? 0) + amount;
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
  telemetryAdd(state.players[seat],'prevented',prevented);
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
 setTrackedHealth(p, 5);
 p.resurrect=false;
 p.resurrected=true;
 setTrackedCP(p, 0);
 if(Array.isArray(p.hand)){detailCard(p,'discard',p.hand);p.discard.push(...p.hand);p.hand=[];}
 return true;
}
function takeDamage(player,damage,absorb=true) {
 const saved=damage>=player.hp&&player.blessing;
 setTrackedHealth(player, saved?1:bounded(player.hp-damage,60));
 if(saved)removeStatus(player,'blessing');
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
 setTrackedHealth(thief, bounded(thief.hp+stolen,60));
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

// Statistics are optional and travel with the cloned engine state. No observer,
// logging side effect or global counter: discarded preview transitions cannot count.
function setTrackedHealth(player,value){
 const stats=player.matchTelemetry;
 if(stats){const change=value-player.hp;if(change>0)stats.hpGained+=change;else stats.hpLost-=change;stats.lowestHp=Math.min(stats.lowestHp,value);}
 player.hp=value;
}
function setTrackedCP(player,value,kind,source){const stats=player.matchTelemetry;if(stats){const change=value-player.cp;if(change>0)stats.cpGained+=change;else {stats.cpLost-=change;if(['card','effect','dice'].includes(kind)){stats.cpSpent-=change;if(kind!=='card')stats.effectCP-=change;}}if(change)detailCP(player,change,kind,source);}player.cp=value;}
function startMatchTelemetry(state){
 state.telemetryDetail={sources:[],dice:[],damage:[],components:[]};
 state.telemetry={v:1,timeline:[[0,...state.players.map(p=>p.hp)]],truncated:false,maxDeficit:[0,0]};
 for(const [i,p] of state.players.entries()){
  p.matchCardDetail=[];p.matchCPDetail=[];p.matchDamageOrigins={};
  p.matchTelemetry={hpLost:0,hpGained:0,lowestHp:p.hp,prevented:0,primaryDealt:0,primaryReceived:0,returnReceived:0,sideReceived:0,upkeepReceived:0,drawn:0,played:0,sold:0,cardCP:0,cpGained:0,cpLost:0,cpSpent:0,effectCP:0,upgrades:0,activationAttempts:[0,0,0,0],defensiveFaces:[0,0,0,0,0,0],turnsTaken:Number(state.active===i),defenceAttempts:0,activated:0,failed:0,abilities:[],offensiveAttempts:0,offensiveRerolls:0,offensiveFaces:[0,0,0,0,0,0],declared:0,emptyRolls:0};
  state.telemetry.maxDeficit[i]=Math.max(0,state.players[1-i].hp-p.hp);
 }
}
function telemetryAdd(player,key,amount=1){if(player.matchTelemetry&&Number.isSafeInteger(amount)&&amount>=0)player.matchTelemetry[key]+=amount;}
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
 return p?.telemetryName&&!p.telemetryActivated&&!p.telemetryFailed?{seat:s.active,name:p.telemetryName,turn:s.turn}:null;
}
function telemetryFailDeclaration(s){
 const t=s.telemetry;if(!t)return false;
 const declaration=t.openDeclaration??telemetryPendingDeclaration(s);
 if(!declaration)return false;
 const player=s.players[declaration.seat];
 telemetryAdd(player,'failed');telemetryAbility(player,declaration.name,3);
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
 t.openDeclaration={seat:s.active,name,turn:s.turn};
 telemetryAdd(player,'declared');telemetryAbility(player,name,1);
}
function telemetryAbilityActivated(s){
 if(s.telemetry)delete s.telemetry.openDeclaration;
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
function observeMatchTelemetry(previous,next){
 if(next===previous||!next.telemetry)return next;
 const t=next.telemetry;
 // A response handoff may shallow-copy the state; do not mutate the earlier save.
 if(t===previous.telemetry)next.telemetry=structuredClone(t);
 const current=next.telemetry;
 telemetryCheckDeclaration(previous,next);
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
 if(gross||resolved||actual)detailGroup(d.damage,[seat,from,k,source],[gross,resolved,actual,1]);
 for(const [label,origin,amount] of components){
  if(Number.isSafeInteger(amount)&&amount>0)detailGroup(d.components,[seat,detailSeat(origin),k,detailSource(d,label)],[amount]);
 }
}
function detailLost(p,before){return Math.max(0,(p.matchTelemetry?.hpLost??0)-before);}
function detailReturnComponents(s){
 const h=s.pending,def=1-s.active;
 return [['Defence / return effects',def,h.returnDamage??0],['Undead return',def,h.necroReturn??0],
  ['Disengage',def,h.disengageDamage??0],['Back Strike',def,h.backStrikeDamage??0],
  ['Artificer self damage',s.active,h.artSelfDamage??0],['Barbed Vine',detailStatusOwner(s.players[s.active],'barbed'),vineDamage(s)],
  ['Absolution',def,h.absolutionReturn??0],['Retribution',def,h.retribution?retributionDamage({...h,damage:incomingDamage(s)},shadowAvoids(s)):0],
  ['Recoil',s.active,incomingDamage(s)>0?h.recoil??0:0]].filter(r=>r[2]>0);
}
function detailCombinedDamage(s,receiver,kind,label,gross,resolved,actual,components){
 const owners=[...new Set(components.map(r=>detailSeat(r[1])))];
 if(components.length===1){const [name,owner]=components[0];detailDamage(s,receiver,kind,name,owner,gross,resolved,actual,components);return;}
 // With no mitigation, resolved amounts are attributable. HP loss after
 // overkill remains pooled unless there was only one source owner.
 if(components.length&&components.reduce((n,r)=>n+r[2],0)===gross&&gross===resolved){
  for(const [name,owner,amount] of components)detailDamage(s,receiver,kind,name,owner,amount,amount,actual===resolved?amount:0,[[name,owner,amount]]);
  if(actual!==resolved&&actual>0)detailDamage(s,receiver,kind,'HP loss across mixed sources',owners.length===1?owners[0]:2,0,0,actual);
 }else detailDamage(s,receiver,kind,label,owners.length===1?owners[0]:2,gross,resolved,actual,components);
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
