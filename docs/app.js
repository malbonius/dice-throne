const art = window.diceThroneArt;
const heroSlug = id => HEROES[id].name.toLowerCase().replaceAll(' ', '-');
const portraitSource = id => `./portraits/${heroSlug(id)}.webp`;
function heroPortrait(id, form) {
  const source = form && art[`${form.artKey}Board`];
  if (!source) return `<img class="hero-portrait" src="${portraitSource(id)}" alt="" width="179" height="323" loading="lazy">`;

  // The alternate board scans are 1100 pixels wide. Clip them to the normal portrait ratio.
  const [left, top, width] = form.crop;
  const height = width * 323 / 179;
  return `<span class="hero-portrait hero-form-portrait"><img src="${source}" alt="${form.name}"
    style="width:${100 * 1100 / width}%;left:${-100 * left / width}%;top:${-100 * top / height}%"></span>`;
}
const heroCardBackToggle = document.getElementById('hero-card-backs');
const cardBackPreferenceKey = 'dice-throne-hero-card-backs';
try {
  heroCardBackToggle.checked = localStorage.getItem(cardBackPreferenceKey) === 'true';
} catch {
  heroCardBackToggle.checked = false;
}
const deckCardBack = id => (heroCardBackToggle.checked && art.heroCardBacks[heroSlug(id)]) || art.back;

heroCardBackToggle.addEventListener('change', () => {
  try {
    localStorage.setItem(cardBackPreferenceKey, String(heroCardBackToggle.checked));
  } catch {
    // The preference still works for the current page if storage is unavailable.
  }
  for (const image of document.querySelectorAll('img[data-deck-card-back]')) {
    image.src = deckCardBack(Number(image.dataset.deckCardBack));
  }
});

function cardArtwork(match,seat,cardId) {
  const hero=heroId(match,seat);
  if(cardId>18)return art.uniqueCards[hero][cardId-19];
  const marvel=sets.some(set=>['Marvel','X-Men'].includes(set.name)&&set.heroes.includes(hero));
  return (marvel&&art.marvelSharedCards?art.marvelSharedCards:art.sharedCards)[cardId-1];
}

const match = document.getElementById('match');
const storageKey = 'dice-throne-card-pilot-v2';
const gameVersion = '0.53.154';
const roll = () => 1 + Math.floor(Math.random()*6);
const testToggle = document.getElementById('test-mode');
testToggle.checked = false;
const testVitals = document.getElementById('test-vitals');
const testVitalsForm = document.getElementById('test-vitals-form');
let testRoll;
let testDraft;
let editTestFaces = false;
let testAbilityMessage;
const dieFaces = [1, 2, 3, 4, 5, 6];
let testCard;
let testVitalsSeat;
let state;
let bridgeTicket=null;
let bridgePersistFailed=false;
let saveReadError=false, saveWriteError=false;
const canWriteGame = () => globalThis.DTGameSession?.active === true;
let startSeat=null;
let resultId=null, testUsed=false, capturedResult=null, outboxError=false;
let rollRequest;
let activationUndo;
let activationConfirmation;
let lastTokenResult;
let selectedDefence;
let showEarlierActions = false;
const recentActionCount = 50;
let luckyHopeDraft;
try {
  const raw = localStorage.getItem(storageKey);
  const saved = JSON.parse(raw);
  if (saved?.version === 2 && saved.cards && Array.isArray(saved.players) && saved.players.length === 2 && saved.players.every((player,seat)=>player && Number.isInteger(player.hero??seat) && HEROES[player.hero??seat]) && Array.isArray(saved.log)) {
    const {uiRollRequest, uiActivationUndo, uiDefenceChoice, uiBridgeTicket, uiStartSeat, uiResultId, uiTestUsed, uiCapturedResult, ...matchState} = saved;
    bridgeTicket=uiBridgeTicket??null; startSeat=uiStartSeat??null;resultId=uiResultId??null;testUsed=uiTestUsed??false;capturedResult=uiCapturedResult??null;
    state = matchState;
    if(state.stage==='targeting'&&state.pending?.grossDamage===undefined)commitAttackShame(state);
    selectedDefence = uiDefenceChoice;
    if (uiRollRequest?.action || uiRollRequest?.setup) rollRequest = uiRollRequest;
    if (uiActivationUndo?.previous?.version===2 && uiActivationUndo.previous.turn===state.turn &&
        Array.isArray(uiActivationUndo.previous.players) && !rollRequest?.reveal) {
      activationUndo={...uiActivationUndo,current:state};
    }
  } else if (Array.isArray(saved?.uiRollRequest?.setup?.heroes) && saved.uiRollRequest.setup.heroes.length===2 && saved.uiRollRequest.setup.heroes.every(id=>Number.isInteger(id)&&HEROES[id])) {rollRequest = saved.uiRollRequest;bridgeTicket=saved.uiBridgeTicket??null;startSeat=saved.uiStartSeat??null;resultId=saved.uiResultId??null;testUsed=saved.uiTestUsed??false;capturedResult=saved.uiCapturedResult??null;}
  else if (raw !== null && raw !== undefined) saveReadError=true;
} catch {saveReadError=true;}
let names = state ? heroNames(state) : [];
let selectedCard=null;
let cardRecipientPicks;
let cardChoiceDraft;
let handSeat;
let diceEdit;
const dicePicks = new Map();
const effectDicePlans = [];
const openEffectPanels = new Map();
const effectNotices = [null,null];
let effectPanelTurn;
let selectedPotion;
let stageQuantityDraft;
const handDialog=document.getElementById('hand-dialog');
const handTitle=document.getElementById('hand-title');
const handCP=document.getElementById('hand-cp');
const handSubversion=document.getElementById('hand-subversion');
const handContent=document.getElementById('hand-content');
const deckDialog = document.getElementById('deck-dialog');
const deckTitle = document.getElementById('deck-title');
const deckContent = document.getElementById('deck-content');
const fullDeckButton = document.getElementById('view-all-deck');
const heroSheet = document.getElementById('hero-sheet');
const heroSheetContent = document.getElementById('hero-sheet-content');
let deckSeat;
const button = (action,label,attrs='',seat) =>
  `<button type="button" data-action="${action}" ${attrs}>${tokenButtonLabel(action,label,attrs,seat)}</button>`;
function cappedGainButton(action,seat,key,amount,cap=statusCap(state.players[seat],key)) {
  const accepted=Math.min(amount,Math.max(0,cap-(state.players[seat][key]??0)));
  const name=key==='shapeShift'?'Shape Shift':statusLabel(key);
  const label=name+(['iceShard','feather','gift','cosmicRay'].includes(key)&&accepted!==1?'s':'');
  const text=accepted===0?`Accept 0 ${label} · continue`:
    `Collect ${accepted} ${label}${accepted<amount?' · discard excess':''}`;
  return button(action,text,'class="primary"',seat);
}
const equippedUpgrades = seat => Object.values(state.players[seat].upgrades ?? {});
function boardButton(seat, quick = false) {
  const count = equippedUpgrades(seat).length;
  const label = `${count} ${count === 1 ? 'upgrade' : 'upgrades'}`;
  return button('inspect-board',`<span>Board</span><small>${label}</small>`,
    `class="board-button${quick?' quick-board':''}" data-index="${seat}" aria-label="Open ${names[seat]}’s board · ${label} equipped" aria-haspopup="dialog"`);
}
const abilityName = (name, tag = 'span') => `<${tag} class="ability-name">${name}</${tag}>`;
function previewCard(state, seat, id, label = 'View') {
  const viewButton = label === 'View';
  const style = viewButton ? 'class="card-preview" ' : '';
  return button('inspect-card', viewButton ? label : oreCardLabel(state,seat,id,label),
    `${style}data-index="${id}" data-seat="${seat}" aria-label="View ${seatCard(state,seat,id).name}" aria-haspopup="dialog"`);
}
function cardOptionRow(controls, preview) {
  return `<div class="card-option">${controls}${preview}</div>`;
}
function previewableOption(state, seat, id, controls) {
  return cardOptionRow(controls,previewCard(state,seat,id));
}
function revealedCardRows(seat, cards) {
  return cards.map(id=>previewableOption(state,seat,id,`<span>${seatCard(state,seat,id).name}</span>`)).join('')
    || '<p>The opponent’s hand is empty.</p>';
}
function previewReject(id) {
  return button('inspect-reject','View',
    `class="card-preview" data-index="${id}" aria-label="View ${krampus.names[id]}" aria-haspopup="dialog"`);
}
function rejectOption(id, controls) {
  return controls && cardOptionRow(controls,previewReject(id));
}
function aceOption(seat, suit, controls) {
  return cardOptionRow(controls,button('inspect-ace','View',
    `class="card-preview" data-index="${gambit.suits.indexOf(suit)}" data-seat="${seat}"
    aria-label="View ${statusLabel(suit)} Ace" aria-haspopup="dialog"`));
}
function aceAllocation(view, seat, suit, allocated = 0) {
  const count = view.players[seat].aces[suit].charge + allocated;
  return `<span class="token-choice">${count}/${gambit.caps[suit]} ${tokenImage(view,seat,'molecularAcceleration')} allocated</span>`;
}
const heroBoardForms = {
  [jeanGrey.id]: [
    {name:'Jean Grey'},
    {name:'Dark Phoenix',artKey:'jeanDark',active:p=>p.darkPhoenix,crop:[456,23,148]}
  ],
  [paleLady.id]: [
    {name:'Pale Lady'},
    {name:'Werewolf',artKey:'werewolf',active:p=>p.werewolf,crop:[424,95,215]}
  ],
  [cursedPirate.id]: [
    {name:'Uncursed form'},
    {name:'Cursed form',artKey:'cursedPirate',active:p=>p.cursed,crop:[461,98,154]}
  ],
  [druid.id]: [
    {name:'Druid Form'},
    {name:'Bear Form',artKey:'bearDruid',active:p=>p.druidForm==='bear',crop:[518,48,162]},
    {name:'Cat Form',artKey:'catDruid',active:p=>p.druidForm==='cat',crop:[473,65,161]}
  ]
};
function alternateHeroForm(view, seat) {
  return heroBoardForms[heroId(view,seat)]?.find(form=>form.active?.(view.players[seat])) ?? null;
}

function boardImage(view, seat, full = false, form = alternateHeroForm(view,seat)) {
  return form?.artKey ? art[form.artKey+(full?'FullBoard':'Board')] : (full?art.fullBoards:art.boards)[heroId(view,seat)];
}
function heroComponents(seat) {
  return `${heroId(state,seat)===alchemist.id?attachedPotions(seat):''}
    ${heroId(state,seat)===krampus.id?rejectDetails(seat):''}`;
}
function rejectDetails(seat) {
  const {rejects, rejectDeck, rejectDiscard, rejectUsed} = state.players[seat];
  const drawCount = rejectDeck.length;
  return `<details class="board-upgrades" data-disclosure="rejects-${seat}">
    <summary>Rejects (${rejects.length}/3)</summary>
    <div class="controls">${rejects.map(id=>button('inspect-reject',`<img src="${art.krampusRejects[id]}" alt="${krampus.names[id]}" style="width:100px;max-width:100%"><br>${krampus.names[id]}${rejectUsed[id]===state.turn?' · used this turn':''}`,`data-index="${id}" data-seat="${seat}"`)).join('')||'No Rejects in play'}</div>
    <div class="reject-piles">
      ${button('open-deck',`<img src="${art.krampusRejectsBack}" alt="">Draw pile: ${drawCount}`,
        `class="draw-count" data-index="${seat}" data-location="rejects" aria-label="Draw pile: ${drawCount}. View the Reject deck" aria-haspopup="dialog"`)}
      <span>Discard: ${rejectDiscard.map(id=>krampus.names[id]).join(', ')||'0'}</span>
    </div>
  </details>`;
}
const statusNotes = {
  donut:'Positive, stack limit 2. When gaining Donut, choose any player to receive it. During your own Upkeep, spend one and roll: heal half the final value, rounded up. Healing uses the existing end-of-Upkeep timing.',
  onomatopoeia:'Unique, stack limit 2; removable, never transferable. During any Roll Phase, say an onomatopoeia and spend one to change an owned die to Knife (4) or Joke (5). Frozen dice and accepted Ultimates cannot be changed. Curmudgeon coin waives the spoken requirement.',
  rps:'Positive, stack limit 1. Once per global turn, spend while Attacking or being Attacked, excluding pure damage. Win RPS to add 2 Attack damage (3 with active Shoot) or prevent 2. Ties replay. Own Ultimates automatically win; opponents cannot act during an accepted Ultimate.',
  cheer:'Positive, stack limit 3. Spend 1 to reroll one of your own dice, or 3 to change one of your own dice to 6. Transferred Cheer belongs to its new owner. Cannot alter accepted Ultimate dice.',
  eggNog:'Positive, stack limit 5. Spend 3 at any time to roll a Santa die: Axe deals 2 separate undefendable damage; Bell heals 2 and gains 1 CP; Star heals 2 and draws 1. Spend existing tokens before collecting a new batch; the batch is gained together.',
  strengthOcean:'Unique, stack limit 3; removable, never transferable. Once per turn during your Upkeep, spend 1 for 1 CP, or 2 for 1 CP and healing 2. You may choose only one option. Sea Song! is a separate card effect.',
  strengthMountain:'Unique, stack limit 2; removable, never transferable. Persistent Attack Modifier: each token adds 1 Attack damage while present. Removing one before damage calculation removes its bonus. Does not increase pure or collateral damage.',
  strengthSky:'Unique, stack limit 2; removable, never transferable. Each token adds one die when activating your Defensive Ability. Gaining or removing one after the defence has rolled does not resize that roll.',
  coal:'Negative, stack limit 4. With four Coal, the next CP gain first removes all Coal and reduces that gain by 1 CP. At 15 CP, an attempted gain cannot clear Coal. Amounts below four have no CP penalty.',
  gift:'Unique, stack limit 3. During your own Main Phase, spend one to draw a Reject into play. Removable, never transferable. Rejects are Companions with a separate draw/discard pile, not hand cards.',
  punchify:'Unique Potion, limit 6 across the whole board. Offensive slots only. Spend at the end of its ability’s Offensive Roll Phase for +2 Attack damage. Cannot be transferred.',
  bolsterate:'Unique Potion, limit 2 across the whole board. Defensive slots only. After resolving Passivation’s attachments, spend to prevent 2 damage. You must have activated the defence. Cannot be transferred.',
  cleansitude:'Unique Potion, limit 3 across the whole board. Attach to any printed Potion slot. Spend with the activated ability to heal 1 or remove one status from yourself, including an incoming status during defence. Cannot be transferred.',
  toxification:'Unique Potion, limit 1 across the whole board. Attach to any printed Potion slot. Spend with the activated ability to inflict Poison on a chosen player. Cannot be transferred.',
  rage:'Positive, stack limit 3. Spend one and discard a card to add 3 Attack damage, or spend three to draw one. Wolverine’s Recovery/Frenzy cards trigger only when discarded by Rage, without being played or gaining CP. Existing Rage can be spent before collecting an overflowing gain.',
  alpha:'Unique, stack limit 1; removable but never transferable. When inflicted by an Attack, attacker and receiver immediately roll one die each. Remove Alpha if the attacker’s result is lower; ties retain it. At the holder’s next Income, skip that phase and remove Alpha.',
  tornado:'Positive, stack limit 4. Spend before the first Offensive Roll Attempt to borrow one opposing die per token, up to five. The holder controls these dice; foreign symbols cannot activate abilities, but numbers can form straights and matching-number bonuses. Same-hero dice retain usable symbols.',
  windShear:'Positive, stack limit 1. When Attacked, spend to prevent 2 damage, then deal 2 isolated undefendable damage to the opponent. Works even if the incoming damage is avoided or blocked by Parlay. Raging Winds! doubles the next spend this turn.',
  lightning:'Companion. Place on a chargeable ability. On activating a previously Charged ability, optionally remove it for that ability’s Charged Effect, once per ability per turn. Placing a second Lightning immediately removes both and deals 2 isolated undefendable damage.',
  influence:'Negative, stack limit 3. At the start of the holder’s actual Offensive Roll Phase, roll one die per token. Each 1–3 removes one Roll Attempt. Then remove all Influence. Dice Cube and Manifest do not affect these separate dice.',
  ionicEnergy:'Positive. Ionic (1) and Ionic (2) share a stack limit of 4 unless increased by Ionic Intensity! Spend to add the indicated damage to an Attack; two tokens per global turn, or pay 1 CP to permit four. A full stack cannot replace an old token with a stronger new one.',
  ionicEnergy2:'Positive, Ionic Energy (2). Shares a stack limit with Ionic Energy (1). Spend to add 2 Attack damage. The same two-token/four-token allowance applies to both values together.',
  skyward:'Positive, stack limit 2. When Attacked, spend and both players roll one die. Pay 1 CP per reroll of your own die. Greater returns 3 damage; equal prevents 4; lower has no effect. Resolve only once after the final roll.',
  paralyze:'Negative, stack limit 1. Blocks status effects gained or inflicted by normal Offensive Abilities. Ultimates, passives, cards and token actions are unaffected. Remove at the end of the holder’s actual Offensive Roll Phase.',
  infiltration:'Positive, stack limit 2. Spend one to force a reroll of any player’s Defensive Roll Attempt die. Cannot affect subsidiary defence rolls such as Agility.',
  manifestDie:'A separate Psylocke die rolled with her first Offensive Roll Attempt. Once per turn, use it to replace one offensive die or add half its value rounded up to an attack. Only effects naming Manifest can alter it while separate; once inserted it is a normal die.',
  acuity:'Positive, stack limit 4. Spend 1 to reroll one own die, 2 to gain 1 CP, or 4 to inflict Phoenix Burn on an opponent. Whole incoming batches cannot be split to make room.',
  flameBlast:'Positive, stack limit 5. Dark Phoenix may spend 1 for +1 attack damage or 3 for +4. Synthesis permits Jean Grey to spend them for the current turn. Pure damage cannot be modified.',
  forceField:'Positive, stack limit 1. Remove this token and one other Positive Status token from your board to prevent half a chosen player’s incoming damage, rounded up.',
  phoenixBurn:'Negative, stack limit 1. In Upkeep receive 2 damage, then roll 1 die; a 5 or 6 removes it. If removed and inflicted again during the same Upkeep, the new token triggers again.',
  diceCube:'Negative, stack limit 2. Freeze the lowest die (two lowest at cap) from the first Offensive Roll Attempt. Ties let the roller choose. Those original dice cannot be changed by either player; separate subsidiary rolls are unaffected. Remove at the end of that Roll Phase.',
  iceShard:'Positive, stack limit 5. Spend 5 at any time to gain Glide. Incoming gains arrive as one batch: spend existing shards before collecting, without using a partial incoming batch to make room.',
  glide:'Unique, stack limit 1. Cannot be removed or transferred. At the end of a qualifying Roll Phase, spend once per turn to activate the ability at the end of the printed Glide Path, against the same opponent. No dice objective, Income or Main Phase between the abilities.', 
  dissolution:'Positive, stack limit 2. In your own Main Phase spend one to heal a chosen player 2, or remove one Negative Status Effect from that player.',
  disruption:'Negative, stack limit 1. During Upkeep choose to lose 1 CP or receive 2 damage. If you cannot pay CP, take the damage. Then remove the token. Damage joins the other Upkeep damage.', 
  battlePlan:'Positive, stack limit 4. Each option once per turn: spend 1 to examine an opponent’s hand; spend 3 to inspect your top 3, take up to 1 Leadership card and discard/order the rest; spend 3 to inflict Focus Fire. Incoming gains arrive as one batch; spend existing tokens before collecting excess.',
  support:'Positive, stack limit 3. Spend 1 to give any player 1 CP or let them choose whether to reroll one of their dice; spend 3 to let any player draw 1. No turn limit. Incoming gains arrive as one batch; existing tokens may be spent before collecting excess. Ultimate dice cannot be altered.',
  focusFire:'Negative, persistent, stack limit 2. Each token adds +1 incoming Attack damage as an Attack Modifier. Cannot increase pure damage or non-Attack damage.', 
  electrokinesis:'Stack limit 4. Once per turn in your own Main Phase, spend 4 to draw a card. If gaining beyond the limit in that window, you may draw before adding the excess tokens.',
  mjolnir:'Companion. Discard one card when allowed to act to throw or retrieve your own Mjölnir. Throw: move to an opponent and deal 1 isolated undefendable damage. Retrieve: move back to Thor and gain Electrokinesis. Ability movements do not require a discard.',
  combo:'Unique, stack limit 1. After your attack and its Defensive Roll Phase conclude, spend once per turn to start another Offensive Roll Phase against the same opponent. No Income or Main Phase between them. Cannot be transferred; can be removed.',
  invisibility:'Unique, stack limit 1. Spend when attacked with undefendable or pure damage to activate a Defensive Ability. Cannot defend twice against one attack, or against Ultimate or isolated damage. Spider-Sense may instead discard this token for an additional Roll Attempt. Cannot be transferred; can be removed.',
  webbed:'Negative, stack limit 1. A newly inflicted token deals 2 isolated undefendable damage. The next normal attack becomes undefendable and consumes it. Ensnare inflicts its new token after damage, so it affects a later attack. Existing Webbed is not consumed by pure, undefendable or Ultimate attacks.',
  probabilityManipulation:'Stack limit 2. Spend as an instant action to change one of your dice showing 2, 4 or 6 by one. Cannot increase a 6 or wrap it to 1. A borrowed Reality Warp die belongs to its current roller.',
  realityWarp:'At the beginning of your next Offensive Roll Phase, remove this token and replace die 5 with a Scarlet Witch die. Its number still counts; its symbol does not count for another hero. Scarlet Witch mirror matches keep its symbols. Lasts for that Offensive Roll Phase.',
  conjure:'Once per turn in your own Main Phase, spend to inflict Reality Warp on an opponent or gain one Positive Status Effect from either player’s leaflet, including your own. The opponent may block the gain by discarding a card.',
  crackle:'Stack limit 3. After activating an attack, spend for +1 damage per remaining Positive or Negative Status token on your board, maximum +3. Unique effects do not count. At most two Crackle per turn. Cannot modify pure damage.',
  illusion:'Stack limit 2. Spend when attacked to arrange three hidden Illusion cards for the attacker to choose. Success gives the attacker Bag of Tricks; Partial Success prevents half damage; Fail prevents all damage. Cannot be transferred. Defence still resolves.',
  bagOfTricks:'Stack limit 2. Roll each token separately in Upkeep. On 1, lose 1 CP. On 2–5, the Loki who gave you the token chooses whether you heal 2, gain 1 CP or take 2 damage. On 6, gain 2 CP.',
  spellbound:'Stack limit 3. Blocks a named non-Ultimate Offensive Ability through upgrades. Existing tokens expire after your next Offensive Roll Phase; tokens inflicted by defence wait for your following Roll Phase. Cannot be transferred. Removed when the board flips.',
  premonition:'Stack limit 3. Once in your Income Phase, spend 1 to draw 2 cards or 3 to draw 3, instead of the usual 1. Return one of those drawn cards to the top or bottom of your deck. Cannot be used when Income is skipped.',
  dejaVu:'Spend before activating an ability to conclude your Offensive Roll Phase and start a new one. No new Income Phase. Statuses that expire at the end of the old Roll Phase are removed.',
  crimsonBands:'Cannot play cards during your next own Roll Phase, until its Defensive Roll Phase concludes. Passives, statuses and casting spells still work. Removed when that Roll Phase ends.',
  cosmicRay:'Stack limit 2. After choosing an attack, spend once per turn to roll 2 dice and add one chosen value. Cannot boost pure damage. Newly gained tokens normally cannot be spent until a later turn. Cosmic Ray cannot be removed or transferred.',
  cosmicFlare:'Stack limit 3. During your Upkeep, deal 1 damage per token to the opponent, then remove 1 token. Compulsory. Damage applies with the other Upkeep damage.',
  radiance:'Stack limit 2. Spend one token to change one of your Defensive Roll Attempt dice to 6. You can spend more than one token on different dice. Cannot change subsidiary card or status rolls.',
  covertOps:'Stack limit 3. Once per turn in your Main Phase, spend to put an upgrade from hand into play for free, or inspect the top 3 cards. If none are upgrades, you may reveal them and search for an upgrade; otherwise reorder them. Cannot be removed or transferred.',
  agility:'Stack limit 2. Spend when receiving damage and roll: on 1–3, prevent half incoming damage, rounded up. Two successful uses prevent all damage. Cannot prevent Ultimate damage.',
  timeBomb:'Both countdowns share a stack limit of 2. A new bomb starts at 0:02, or 0:01 if the player inflicting it has at least 6 Ability Upgrades in play. During Upkeep, roll for each bomb: a 6 removes it; otherwise advance it. Advancing 0:01 explodes for 4 isolated undefendable damage. Transfers preserve the countdown.',
  kineticEnergy: 'Every 2 tokens add 1 attack damage. At the stack limit, remove all, gain 2 CP, draw 2 and deal 5 isolated undefendable damage.',
  vibraniumSuit: 'Spend to prevent 3 incoming damage. Can be removed and cannot be transferred.',
  sunDial: 'Dusk gains 1 in upkeep and flips to Dawn at 5. Dawn can add the dial value to an attack, then loses 4 after damage. At 0, flip to Dusk.',
  chargedGem: 'Spend in your Main Phase and roll. On 1–2, gain 1 CP. On 3–4, deal 2 isolated undefendable damage. On 5–6, do both.',
  sunMarked: 'When attacked, the attacker heals 2. Persistent. Pure and collateral damage do not trigger this effect.',
  footwork: 'Move on the Footwork Track with Reposition, abilities and cards. Your final position can give one bonus per turn.',
  guardBreak: 'Spend after activating a defendable attack and roll one die. A 4 or 5 makes it undefendable.',
  disarm: 'During upkeep, discard a card or skip your Income Phase. Then remove Disarm.',
  shapeshift: 'Spend to change between Druid, Bear and Cat forms. Stack limit 2.',
  regenerate: 'Heal 2 during upkeep, then flip to the 1-point side. Both sides share a stack limit of 2.',
  regenerate1: 'Heal 1 during upkeep, then remove this token. Both sides share a stack limit of 2.',
  wound: 'Take 1 damage per token during upkeep, then roll for each token. A 4–6 removes it. Stack limit 2.',
  feather: 'Spend 1 to reroll the Nevermore die, 2 to change it by 1, or 3 to activate Nevermore.',
  hex: 'Your sixes have no number or symbol. Remove Hex at the end of your turn.',
  nevermore: 'On an opponent, Nevermore can absorb vitality and triggers an upkeep roll. Returning him normally heals the Raveness for the dial value.',
  prey: 'When attacked, the attacker may roll for each Prey. On 1, remove that token. On 2–5, add 1 damage. On 6, add 2 damage.',
  moonShard: 'Twilight flips Pale Lady at three Moon Shards in upkeep. Werewolf normally loses one at turn end and flips back at zero. Stack limit 3.',
  decrepify: 'After the first Roll Attempt, reroll at most two dice per attempt. Reduces modifiable attack damage by 1 and clears when the Roll Phase ends.',
  resurrect: 'On lethal damage, return with 5 Health. Discard your hand and lose access to cards and CP for the rest of the match.',
  dreadful: 'Adds dice to Hallowed Reckoning and Spectral Assault. Spend 4 during upkeep to Terrorize. Stack limit 5.',
  grim: 'Spend for an extra Roll Attempt or to roll for bonus attack damage. Each option can be used once per turn. Stack limit 3.',
  hauntedHead: 'Each Headless Horseman has a separate Haunted Head. It grants its owner Dreadful at the end of their turn while the opponent holds it.',
  nyraBond: 'Spend to heal Nyra by 2 immediately, or spend when assigning attack damage to split it between Huntress and Nyra.',
  tactical: 'Spend for CP, a reroll of one of your dice, a card, Targeted, Protect or a status transfer. Transfers are only available in your Main Phase.',
  constrict: 'Pay 1 CP for each Roll Attempt after your first. Remove Constrict at the end of that Roll Phase.',
  honor: 'Spend 1 Honor for +1 attack damage or 2 Honor together for +3. Stack limit 2.',
  shame: 'Each Shame reduces your next normal or undefendable attack by 1. A damaging offensive ability consumes Shame even if its damage type is unaffected. Stack limit 2.',
  backStrike: 'When damage is incoming from an opposing offensive ability, spend to roll a die and deal half its value back, rounded up. Ultimates prevent responding with Back Strike.',
  bounty: 'When attacked, take 1 additional damage and give the attacker 1 CP. Persistent. Stack limit 1.',
  reload: 'Spend after activating an attack and roll one die. Add half its value, rounded up, as damage. Stack limit 2.',
  bloodPower: 'Stack limit 5. Once per turn per effect, spend 1 to add 3 attack damage, 2 to remove a status in your Main Phase, 3 to draw 2 cards, or 4 to heal the attack damage you successfully deal.',
  bleed: 'Stack limit 2. In upkeep roll one die per token. A 1–4 deals 1 damage and a 5–6 removes the token.',
  mesmerize: 'Roll one die. On a 5 or 6, force the opponent to reroll one die.',
  flight: 'Spend during a Roll Phase and roll two dice. On any 6, make your attack undefendable or avoid the incoming damage as defender. Stack limit 3.',
  blindingLight: 'After locking in an offensive ability, roll one die. A 1 cancels all effects. A 2 or 3 reduces your final damage by half, rounding the reduction up. An Ultimate uses up the token and resolves normally.',
  holyPresence: 'Deal 1 undefendable damage to the opponent per token during your upkeep. Can be removed. Stack limit 2.',
  synth: 'Stack limit 7. Build a Basic Bot for 2 Synth, upgrade one for 3, or spend 4 to inflict a Nanite.',
  nanite: 'Roll one die per Nanite during upkeep and remove one for each 6. A detonation deals 1, 3 or 5 damage for 1, 2 or 3 Nanites.',

  doubloon: 'Your own Doubloons delay the board flip. Each Doubloon inflicted by an opponent deals 1 upkeep damage. Unique.',
  powderKeg: 'Roll during upkeep. A 1–2 explodes for 3 undefendable damage. On a 6 you may pass the token. A second Keg detonates the first.',
  wither: 'Each token reduces normal or undefendable attack damage by 1. Persistent. Stack limit 2.',
  parlay: 'Your Offensive Roll Phase deals no damage. Other ability effects still resolve. Remove Parlay when the phase ends.',
  delayedPoison: 'At the end of your turn, remove all Delayed Poison and take 3 damage per token. Stack limit 2.',
  smoke: 'Spend while avoidable damage is pending. Roll a die. A 1–3 avoids the damage.',
  ninjutsu: 'Spend to modify your attack. Roll 1–3 for +1 damage, 4–5 for +2, or 6 for a choice. Stack limit 3.',
  crit: 'Spend to add 4 damage to your attack if the offensive ability deals at least 5 damage before modifiers.',
  accuracy: 'Spend at the end of your Offensive Roll Phase to make your attack undefendable.',
  protect: 'Spend to prevent half your incoming damage, rounded up.',
  retribution: 'After being attacked, spend to deal half the incoming damage, rounded up, back to the attacker.',
  blessing: 'If damage would reduce your health to zero, consume this token and set health to 1.',
  chi: 'Spend to prevent incoming damage or boost an eligible attack by 1 per Chi. Chi gained this turn can prevent damage immediately and can boost an attack on a later turn.',
  barbed: 'Take 1 damage per offensive Roll Attempt after the first, up to 2 per turn. The token clears when the Roll Phase ends.',
  wellspring: 'Spend in your Main Phase and roll one die. Heal half the result, rounded up.',
  seedling: 'A companion. Spend once per turn to reroll one of your dice. Stack limit 3.',
  sapling: 'A companion. Spend once per turn to heal 1 and gain 1 CP, or pay 1 CP to draw a card. Stack limit 2.',
  dryad: 'A companion. Spend once per turn to add 3 attack damage or prevent a negative status from an incoming attack.',
  cleanse: 'Spend one Cleanse to remove one other status token from yourself. Stack limit 3.',
  poison: 'Take 1 damage per Poison token during upkeep. Persistent. Stack limit 3.',
  shadows: 'Avoid damage from opposing offensive abilities, except Ultimates. No defence roll against an attack avoided this way. Expires after holding the same token for a complete turn.',
  sneak: 'Spend at the end of your Offensive Roll Phase to roll one die and add that value to a modifiable attack.',
  burn: 'Take 2 damage in your Upkeep Phase. Persistent.',
  knockdown: 'Pay 2 CP before your Offensive Roll Phase or skip it. Then remove Knockdown.',
  fireMastery: 'Used by Pyromancer abilities. Lose 1 Fire Mastery during your Upkeep Phase.',
  targeted: 'Incoming Attacks deal 2 extra damage. Persistent. Stack limit 1.',
  concussion: 'Skip your next Income Phase, then remove Concussion. Stack limit 1.',
  stun: 'You cannot act during this attack. Stun clears when it concludes. If you survive, the attacker starts another Offensive Roll Phase. Stack limit 1.',
  evasive: 'Spend while avoidable damage is pending. Roll a die. A 1 or 2 avoids the damage. Stack limit 3.',
  entangle: 'One fewer attempt in your next Offensive Roll Phase. Remove at the end of that Roll Phase. Stack limit 1.',
  blind: 'Check before resolving your next offensive ability. A 1 or 2 cancels it. Remove Blind if you end the phase without an ability. Stack limit 1.'
};
function tokenImage(view,seat,key,bombId) {
  if (!key) return '';
  const hero=heroId(view,seat), player=view.players[seat];
  if (key==='footwork') return footworkPositionIcon(player.footwork);
  const tokenArt=hero===mysticBrawler.id&&key==='concussion'?'mysticConcussion':hero===alchemist.id&&key==='poison'?'alchemistPoison':hero===psylocke.id&&key==='agility'?'psylockeAgility':hero===thor.id&&key==='guardBreak'?'thorGuardBreak':hero===gunslinger.id&&key==='evasive'?'gunslingerEvasive':
    hero===gunslinger.id&&key==='knockdown'?'gunslingerKnockdown':
    hero===tactician.id&&key==='targeted'?'tacticianTargeted':
    hero===tactician.id&&key==='protect'?'tacticianProtect':
    hero===seraph.id&&key==='cleanse'?'seraphCleanse':
    hero===seraph.id&&key==='blessing'?'seraphBlessing':key;
  let image=key==='manifestDie'?art.manifestDice[(player.manifestDie||1)-1]:key==='sunDial'?(player.sunDawn?art.dialSun:art.dialDusk):key==='regenerate1'?art.regenerate:key==='regenerate'?art.regenerate2:key==='moonShard'?art.moonShards[(player.moonShard||1)-1]:art[tokenArt]??art.forgemasterOre?.[key];
  if (key==='timeBomb') {
    const timers = player.timeBombTimers ?? [];
    const timer = bombId===undefined ? timers[0] : timers.find(bomb=>bomb.id===bombId);
    if (bombId===undefined && timers.some(bomb=>bomb.ticks!==timer?.ticks)) return '';
    if (timer?.ticks===1) image=art.timeBomb1;
  }
  const circular = ['donut','cheer','eggNog','feather','coal'].includes(key);
  return image?`<img class="token-icon${circular?' circular-token-art':''}" src="${image}" alt="">`:'';
}

const tokenButtonNames = Object.entries({
  ...Object.fromEntries(Object.keys(statusNotes).map(key=>[key,statusLabel(key)])),
  burn:String.raw`(?<!\bPhoenix )Burn`,
  poison:String.raw`(?<!\bDelayed )Poison`,
  crit:'Crit', shapeShift:'Shape Shift', shapeshift:'Shape Shift', strengthOcean:'Strength of the Ocean|Ocean',
  strengthMountain:'Strength of the Mountain|Mountain', strengthSky:'Strength of the Sky|Sky',
  manifestDie:'Manifest', iceShard:'Ice Shards?', moonShard:'Moon Shards?', feather:'Feathers?',
  gift:'Gifts?', tactical:'Tactical Advantage', sunDial:'Sun Dial|Dawn', ionicEnergy:'Ionic(?: Energy)?',
  ionicEnergy2:String.raw`Ionic(?: Energy)? \(2\)`, nyraBond:'Nyra’s Bond', regenerate1:String.raw`Regenerate \(1\)`,
  regenerate:String.raw`Regenerate(?: \(2\))?`, hauntedHead:'Haunted Head',
  goldOre:'Gold Ore', diamondOre:'Diamond Ore', ultimaniumOre:'Ultimanium Ore',
}).map(([key,name])=>[key,new RegExp(`(?:^|[^a-zA-Z])(?:${name})(?=$|[^a-zA-Z])`)]);

const tokenButtonStatus = new Set([
  'choosePaladinReward','chooseMonkReward','chooseHorrify','jeanEssence','iceFrost','sunBurstChoice',
  'preventStatus','dryadPrevent','useCleanse','spendIonic','cursedStatus','chooseNinjutsu'
]);

const tokenButtonActions = {
  chooseWells:['wellspring'], harvestWells:['wellspring'], druidRainfall:['regenerate'],
  evade:['evasive'], evadeReturn:['evasive'], evadeSide:['evasive'], evadeUpkeep:['evasive'],
  chooseNinjutsu:['ninjutsu'], chooseTrickBag:['bagOfTricks'], resolveTrickBag:['bagOfTricks'],
  gambitPayDisruption:['disruption'], gambitTakeDisruption:['disruption'],
  payKnockdown:['knockdown'], skipKnockdown:['knockdown'],
  rollPhoenixBurn:['phoenixBurn'], resolvePhoenixBurn:['phoenixBurn'],
  santaMistletoe:['cheer'], reopenPrey:['prey'],
};

const undeadArt = {warrior:'skeletalWarrior',mage:'skeletalMage',golem:'boneGolem'};
const undeadAbilityOwners = {spear:'warrior',withering:'mage',scything:'mage',spur:'golem',spikes:'golem'};

function tokenButtonLabel(action,label,attrs,seat) {
  const reference = action==='thorPassive' || /^(inspect-|select-|open-|test-)/.test(action) && action!=='open-effect-dice';
  if (!state || reference || label.includes('<') || action==='pick-card-recipient' || action==='resolveMainChoice') return label;
  const status = tokenButtonStatus.has(action) ? attrs.match(/data-status="([^"]+)"/)?.[1] : undefined;
  const keys = new Set(tokenButtonActions[action]);
  if (['necroAction','necroChoice','removeUndead'].includes(action)) {
    const kind = attrs.match(/data-status="([^"]+)"/)?.[1];
    const undead = undeadArt[undeadAbilityOwners[kind]??kind];
    if (undead) keys.add(undead);
  }
  if (action==='resolveEvade') keys.add(state.evasionToken??'evasive');
  if (action==='resolveSeraphRoll') keys.add(state.seraphRoll?.kind==='blinding'?'blindingLight':'flight');
  if (status && Object.hasOwn(statusNotes,status)) keys.add(status);
  for (const [key, pattern] of tokenButtonNames) {
    if (pattern.test(label)) keys.add(key);
  }
  if (keys.has('ionicEnergy2')) keys.delete('ionicEnergy');
  if (keys.has('regenerate1')) keys.delete('regenerate');
  if (keys.has('shapeShift')) keys.delete('shapeshift');
  if (!keys.size) return label;
  const target = Number(attrs.match(/data-target="([01])"/)?.[1] ??
    attrs.match(/data-effect-seat="([01])"/)?.[1] ?? seat ?? cardActor(state));
  return tokenChoiceLabel(state,{tokens:[...keys],label},target);
}

function tokenChoiceLabel(view, choice, seat) {
  const keys = choice.tokens ?? [choice.status??choice.key];
  const image = keys.map(key=>tokenImage(view,choice.target??seat,key,choice.bombId??choice.tokenId)).join('');
  return image?`<span class="token-choice">${image}<span>${choice.label}</span></span>`:choice.label;
}

function oreCardKey(view,seat,id) {
  const ore = heroId(view,seat)===forgemaster.id && forgemaster.oreType(id);
  return ore ? `${ore}Ore` : undefined;
}

function oreCardLabel(view,seat,id,label) {
  const key = oreCardKey(view,seat,id);
  return key ? tokenChoiceLabel(view,{key,label},seat) : label;
}

function forgeArmorKey(slot,tier) {
  const material = forgemaster.armorName(slot,tier).split(' ')[0].toLowerCase();
  return material+(slot==='helm'?'Helm':'Shield');
}

function playerPair(controls) {
  const visible = controls.filter(Boolean);
  return visible.length===2 ? `<div class="player-pair">${visible.join('')}</div>` : visible.join('');
}

function playerTargets(action, label = name=>name) {
  return playerPair(names.map((name,target)=>button(action,label(name,target),`data-target="${target}"`)));
}

function heroChoiceGroups(choices, renderChoice, ownerOf = choice=>choice.target) {
  const groups = names.map(()=>[]);
  choices.forEach((choice,index)=>{
    const control = renderChoice(choice,index);
    if (control) groups[ownerOf(choice)].push(control);
  });
  const panels = groups.map((controls,seat)=>controls.length ? `<fieldset class="hero-choice-group" data-player="${seat}">
    <legend>${names[seat]}</legend><div class="card-choice-list">${controls.join('')}</div></fieldset>` : '').join('');
  return panels ? `<div class="hero-choice-groups">${panels}</div>` : '';
}

function potionStatusChoices(choices) {
  if (!choices.some(choice=>alchemist.types.includes(choice.status??choice.key))) return choices;
  const grouped=[...choices];
  for (const seat of state.players.keys()) {
    const own=choices.map(choice=>choice.target===seat && alchemist.types.includes(choice.status??choice.key) ? choice : null);
    for (const {potion,ids,options} of potionChoiceGroups(seat,own)) {
      const [{choice,index},...duplicates]=options;
      grouped[index]={...choice,label:choice.label.replace(alchemist.tokenLabel(potion),potionLocationLabel(seat,potion,ids.length))};
      for (const duplicate of duplicates) grouped[duplicate.index]=null;
    }
  }
  return grouped;
}

function statusChoicesByHero(action, choices) {
  return heroChoiceGroups(potionStatusChoices(choices),(choice,index)=>{
    if (!choice) return '';
    const owner = names[choice.target];
    const prefix = `${owner} · `;
    const label = choice.label.startsWith(prefix) ? choice.label.slice(prefix.length) : choice.label;
    return button(action,tokenChoiceLabel(state,{...choice,label},choice.target),
      `data-choice="${index}" aria-label="${owner} · ${label}"`);
  });
}

function removeAllStatusChoices(choices, action) {
  return heroChoiceGroups(choices,({target},index)=>{
    const player = state.players[target];
    const statuses = statusKeys.filter(key=>player[key]).map(key=>{
      const count = player[key]>1 ? ` ×${player[key]}` : '';
      return `<li>${tokenChoiceLabel(state,{key,label:statusLabel(key)+count},target)}</li>`;
    });
    const summary = statuses.length
      ? `<ul class="status-removal-preview" role="list">${statuses.join('')}</ul>`
      : '<p class="status-removal-preview">No status effects</p>';
    return summary+button(action,'Remove all status effects',
      `data-choice="${index}" aria-label="Remove all status effects from ${names[target]}"`);
  });
}

function tokenViewerAttrs(seat,index,label) {
  return `data-seat="${seat}" data-index="${index}" aria-label="${label}" aria-haspopup="dialog" aria-controls="token-info"`;
}

function tokenTooltip(note, stack) {
  return [stack, note || 'See the hero leaflet for this token’s ability.'].filter(Boolean).join(' · ');
}

function tokenHelp(id,label,icon,note,viewer) {
  const attrs = viewer ? tokenViewerAttrs(viewer.seat,viewer.index,label)
    : `aria-expanded="false" aria-controls="${id}"`;
  return `<span class="token-help">${button(viewer?'inspect-token':'status',`<span class="token">${icon}${label}</span>`,
    `${attrs} aria-describedby="${id}"`)}<span class="token-note" id="${id}" hidden>${note}</span></span>`;
}

const token = (seat,key,label,suffix=key,bombId,scope='hero') =>
  tokenHelp(`status-${scope}-${seat}-${suffix}`,label,tokenImage(state,seat,key,bombId),statusNotes[key]);

function botIcon(bot,level) {
  return `<img class="companion-art ${bot}-${level}" src="${art.artificerBots[bot][level-1]}" alt="">`;
}

function nyraIcon(downed) {
  return `<img class="companion-art nyra-art" src="${art.nyraDials[Number(downed)]}" alt="">`;
}
const undeadNotes = {
  warrior: 'Bone Spear adds 1 damage to your attack.',
  mage: 'Use one ability per turn. Withering inflicts Decrep-ify. Scything Touch steals 1 Health after you have activated three Skeletal Warriors this turn.',
  golem: 'Bone Spur adds 2 damage to your attack. Bone Spikes removes the Bone Golem when attacked to deal 2 damage and prevent 2 damage, without rolling for its activation.'
};
const botNotes = {
  nanobot: 'Detonate Nanites during your Upkeep. Deal 1, 3 or 5 damage for 1, 2 or 3 Nanites on each affected hero.',
  shockbot: 'Add 3 damage to your attack once per turn.',
  healbot: 'When attacked for at least 6 damage, roll to heal 1 on a Wrench or 2 on another symbol. Up to twice per attack.'
};

function heroStatuses(seat) {
  const p = state.players[seat];
  const bombGroups = new Map();
  for (const {id, ticks} of p.timeBombTimers ?? []) {
    const group = bombGroups.get(ticks);
    if (group) group.quantity++;
    else bombGroups.set(ticks, {id, ticks, quantity: 1});
  }
  const specialLimits = {...spiritCaps, shapeshift:2, moonShard:3, sunDial:5};
  const sharedAmounts = {
    ionicEnergy: rogue.total(p), ionicEnergy2: rogue.total(p),
    regenerate: druid.regenTotal(p), regenerate1: druid.regenTotal(p)
  };
  const status = (key, label, suffix=key, bombId, count=Number.isInteger(p[key]) ? p[key] : undefined,
    stack=`${sharedAmounts[key] ?? count ?? 1}/${specialLimits[key] ?? statusCap(p,key)}`) =>
    ({key, label, suffix, count, stack, note:statusNotes[key], icon:tokenImage(state,seat,key,bombId)});
  const resource = (key, resourceTitle, count, note = statusNotes[key]) =>
    ({key, resourceTitle, count, stack:key==='footwork'?undefined:count, label:`${resourceTitle} · ${count}`, icon:tokenImage(state,seat,key), note});
  return [
    p.corpses!==undefined && resource('corpseDial','Corpses',`${p.corpses}/10`,'Corpses fuel Undead summons and abilities such as Corpse Explosion.'),
    ...state.players.map((owner,i)=>owner.nevermoreSeat===seat &&
      resource('nevermore',`Nevermore${heroId(state,1-i)===raveness.id?` (P${i+1})`:''}`,`${owner.nevermoreVitality}/3`)),
    p.footwork!==undefined && resource('footwork','Footwork',duelist.positions[p.footwork+2]),
    p.nyra && {label:'Nyra',suffix:'nyra',stack:'1/1',icon:nyraIcon(p.nyra.downed),
    note:`${p.nyra.downed?'Downed':'Active'} · ${p.nyra.hp}/7 Health`},
    p.sunDial!==undefined&&status('sunDial',`Sun Dial · ${p.sunDawn?'Dawn':'Dusk'} · ${p.sunDial}/5`),
    state.stage==='locked' && state.pending.stun && seat!==state.active && status('stun','Stun'),
    p.evasive && status('evasive',`Evasive ×${p.evasive}`),p.entangle && status('entangle','Entangle'),p.blind && status('blind','Blind'),p.targeted && status('targeted','Targeted'),
    p.pirateCoins?.[seat]&&status('doubloon',`Own Doubloons ×${p.pirateCoins[seat]}`,undefined,undefined,p.pirateCoins[seat],`${p.pirateCoins[seat]}/5`),
    p.pirateCoins?.[1-seat]&&status('doubloon',`Opponent’s Doubloons ×${p.pirateCoins[1-seat]}`,'opponent',undefined,p.pirateCoins[1-seat],`${p.pirateCoins[1-seat]}/3`),
    ...['powderKeg','wither','parlay'].map(key=>p[key]&&status(key,statusLabel(key)+(key==='wither'?` ×${p[key]}`:''))),
    ...['flight','blindingLight','holyPresence'].map(key=>p[key]&&status(key,statusLabel(key)+(key==='blindingLight'?'':` ×${p[key]}`))),
    ...['bloodPower','bleed','mesmerize'].map(key=>p[key]&&status(key,statusLabel(key)+(key==='mesmerize'?'':` ×${p[key]}`))),
    ...Object.entries(p.armor??{}).filter(([,tier])=>tier).map(([slot,tier])=>{
      const name=forgemaster.armorName(slot,tier);
      const note = slot==='helm' ? `When defending against a normal attack, deal ${tier} damage back.`
        : `Prevent ${Math.min(2,tier)} incoming damage from ${tier===3?'a normal, undefendable or pure attack':'a normal attack'}.`;
      return {label:name, suffix:`armour-${slot}`, stack:'1/1', note, icon:tokenImage(state,seat,forgeArmorKey(slot,tier))};
    }),
    p.combo&&status('combo','Combo'),
    p.invisibility&&status('invisibility','Invisibility'),
    p.webbed&&status('webbed','Webbed'),
    p.probabilityManipulation>0&&status('probabilityManipulation',`Probability Manipulation ×${p.probabilityManipulation}`),
    p.realityWarp&&status('realityWarp','Reality Warp'),
    p.conjure&&status('conjure','Conjure'),
    p.crackle>0&&status('crackle',`Crackle ×${p.crackle}`),
    p.illusion>0&&status('illusion',`Illusion ×${p.illusion}`),
    p.bagOfTricks>0&&status('bagOfTricks',`Bag of Tricks ${p.bagOfTricks}/${statusCap(p,'bagOfTricks')}`),
    p.premonition>0&&status('premonition',`Premonition ×${p.premonition}`),
    p.dejaVu&&status('dejaVu','Déjà Vu'),
    p.crimsonBands&&status('crimsonBands','Crimson Bands'),
    p.cosmicRay>0&&status('cosmicRay',`Cosmic Ray ×${p.cosmicRay} · ${(p.cosmicRays??[]).filter(ray=>captainMarvel.readyRay(ray,state.turn)).length} ready`),
    p.cosmicFlare>0&&status('cosmicFlare',`Cosmic Flare ×${p.cosmicFlare}`),
    p.radiance>0&&status('radiance',`Radiance ×${p.radiance}`),
    p.covertOps>0&&status('covertOps',`Covert Ops ×${p.covertOps}`),
    p.agility>0&&status('agility',`Agility ×${p.agility}`),
    ...Array.from(bombGroups.values(), ({id, ticks, quantity}) => {
      const label = `Time Bomb · 0:0${ticks}${quantity > 1 ? ` ×${quantity}` : ''}`;
      return status('timeBomb', label, `timeBomb-${ticks}`, id, quantity>1?quantity:0,
        `${p.timeBombTimers.length}/${statusCap(p,'timeBomb')}`);
    }),
    p.kineticEnergy>0&&status('kineticEnergy',`Kinetic Energy ${p.kineticEnergy}/${statusCap(p,'kineticEnergy')}`),
    p.vibraniumSuit&&status('vibraniumSuit','Vibranium Suit'),
    p.sunMarked&&status('sunMarked','Sun Marked'),
    p.chargedGem&&status('chargedGem','Charged Gem'),
    p.guardBreak>0&&status('guardBreak',`Guard Break ×${p.guardBreak}`),
    p.disarm&&status('disarm','Disarm'),
    p.shapeShift>0&&status('shapeshift',`Shape Shift ×${p.shapeShift}`,undefined,undefined,p.shapeShift),
    p.regenerate>0&&status('regenerate',`Regenerate (2) ×${p.regenerate}`),
    p.regenerate1>0&&status('regenerate1',`Regenerate (1) ×${p.regenerate1}`),
    p.wound>0&&status('wound',`Wound ×${p.wound}`),
    p.hex&&status('hex','Hex'),
    p.feather>0&&status('feather',`Feathers ${p.feather}/${p.featherCap??5}`),
    p.moonShard>0&&status('moonShard',`Moon Shards ×${p.moonShard}`),
    p.prey>0&&status('prey',`Prey ×${p.prey}`),
    ...Object.entries(p.undead??{}).filter(([,count])=>count).map(([kind,count])=>{
      const {name,cap}=necromancer.undead[kind];
      return {label:`${name} ×${count}`, suffix:kind, count, stack:`${count}/${cap}`,
        icon:`<img class="companion-art" src="${art[undeadArt[kind]]}" alt="">`, note:undeadNotes[kind]};
    }),
    p.resurrect&&status('resurrect','Resurrect'),
    p.decrepify&&status('decrepify','Decrep-ify'),
    p.dreadful&&status('dreadful',`Dreadful ×${p.dreadful}`),
    p.grim&&status('grim',`Grim Pursuit ×${p.grim}`),
    ...state.players.map((owner,i)=>owner.hauntedHeadSeat===seat&&status('hauntedHead',i===seat?'Own Haunted Head':'Opponent’s Haunted Head',`hauntedHead-${i}`)),
    p.nyraBond&&status('nyraBond','Nyra’s Bond'),
    ...potionGroups(alchemist.tokens(state,seat)).map(({key,potions})=>{
      const slots = potions.map(({slot,index})=>`${potionSlotName(seat,slot)} slot ${index+1}`);
      return {suffix:key,label:`${statusLabel(key)} ×${potions.length}`,count:potions.length,stack:`${potions.length}/${alchemist.limits[key]}`,icon:tokenImage(state,seat,key),
        note:`${statusNotes[key]} Attached to ${slots.join(', ')}.`};
    }),
    p.coal&&status('coal',`Coal ${p.coal}/4`),
    p.gift&&status('gift',`Gift ${p.gift}/3`),
    ...['donut','onomatopoeia','rps'].map(key=>p[key]&&status(key,`${statusLabel(key)} ${p[key]}/${statusCap(p,key)}`)),
    ...['cheer','eggNog'].map(key=>p[key]&&status(key,`${statusLabel(key)} ${p[key]}/${statusCap(p,key)}`)),
    ...mysticBrawler.keys.map(key=>p[key]&&status(key,`${statusLabel(key)} ${p[key]}/${mysticBrawler.caps[key]}`)),
    p.rage&&status('rage',`Rage ${p.rage}/3`),
    p.alpha&&status('alpha','Alpha'),
    p.tornado&&status('tornado',`Tornado ${p.tornado}/4`),
    p.windShear&&status('windShear','Wind Shear'),
    p.influence&&status('influence',`Influence ${p.influence}/3`),
    p.ionicEnergy&&status('ionicEnergy',`Ionic (1) ×${p.ionicEnergy} · ${rogue.total(p)}/${rogue.cap(p)}`),
    p.ionicEnergy2&&status('ionicEnergy2',`Ionic (2) ×${p.ionicEnergy2} · ${rogue.total(p)}/${rogue.cap(p)}`),
    p.skyward&&status('skyward',`Skyward ${p.skyward}/2`),
    p.paralyze&&status('paralyze','Paralyze'),
    p.infiltration&&status('infiltration',`Infiltration ${p.infiltration}/2`),
    p.acuity&&status('acuity',`Acuity ${p.acuity}/4`),
    p.flameBlast&&status('flameBlast',`Flame Blast ${p.flameBlast}/5`),
    p.forceField&&status('forceField','Force Field'),
    p.phoenixBurn&&status('phoenixBurn','Phoenix Burn'),
    p.iceShard&&status('iceShard',`Ice Shards ${p.iceShard}/5`),
    p.diceCube&&status('diceCube',`Dice Cube ×${p.diceCube}`),
    p.glide&&status('glide','Glide'),
    p.dissolution&&status('dissolution',`Dissolution ×${p.dissolution}`),
    p.disruption&&status('disruption','Disruption'),
    p.battlePlan&&status('battlePlan',`Battle Plan ${p.battlePlan}/4`),
    p.support&&status('support',`Support ${p.support}/3`),
    p.focusFire&&status('focusFire',`Focus Fire ×${p.focusFire}`),
    p.electrokinesis&&status('electrokinesis',`Electrokinesis ${p.electrokinesis}/4`),
    ...state.players.map((owner,i)=>owner.mjolnirSeat===seat&&status('mjolnir',i===seat?'Own Mjölnir':`${names[i]}’s Mjölnir`,`mjolnir-${i}`)),
    p.tactical&&status('tactical',`Tactical Advantage ${p.tactical}/${statusCap(p,'tactical')}`),
    p.constrict&&status('constrict','Constrict'),
    p.honor&&status('honor',`Honor ×${p.honor}`),p.shame&&status('shame',`Shame ×${p.shame}`),
    p.backStrike&&status('backStrike','Back Strike'),
    p.reload&&status('reload',`Reload ×${p.reload}`),p.bounty&&status('bounty','Bounty'),
    p.synth&&status('synth',`Synth ×${p.synth}`),p.nanite&&status('nanite',`Nanite ×${p.nanite}`),
    ...Object.entries(p.bots??{}).map(([bot,level])=>({
      label:`${level===2?'Advanced':'Basic'} ${artificer.bots[bot]}`,
      suffix:bot, stack:'1/1',
      icon:botIcon(bot,level),
      note:`Costs ${artificer.cost(p,bot)} Synth to activate. ${botNotes[bot]}`
    })),
    p.barbed&&status('barbed','Barbed Vine'),p.wellspring&&status('wellspring','Wellspring'),
    ...spiritTypes.map(key=>p[key]&&status(key,`${statusLabel(key)} ×${p[key]}`)),
    p.delayedPoison&&status('delayedPoison',`Delayed Poison ×${p.delayedPoison}`),
    p.smoke&&status('smoke','Smoke Bomb'),p.ninjutsu&&status('ninjutsu',`Ninjutsu ×${p.ninjutsu}`),
    ...[...paladinBuffs,'blessing'].map(key=>p[key]&&status(key,statusLabel(key))),
    p.chi&&status('chi',`Chi ${p.chi}/${statusCap(p,'chi')}`),p.cleanse&&status('cleanse',`Cleanse ×${p.cleanse}`),
    p.poison&&status('poison',`Poison ×${p.poison}`),p.shadows&&status('shadows','Shadows'),p.sneak&&status('sneak','Sneak Attack'),
    p.burn&&status('burn','Burn'),p.knockdown&&status('knockdown','Knockdown'),
    p.fireMastery&&status('fireMastery',`Fire Mastery ${p.fireMastery}/${statusCap(p,'fireMastery')}`),
    p.concussion && status('concussion','Concussion')].filter(Boolean);
}

function tokenSymbol(label, icon) {
  return icon || `<span class="token-initial" aria-hidden="true">${label.slice(0,2)}</span>`;
}

function heroTokenStrip(seat, statuses) {
  const {freezer,forgeOre} = state.players[seat];
  const hero = heroId(state,seat);
  const permanent = [
    freezer ? mobileFreezer(seat,freezer) : '',
    forgeOre ? forgeSummary(seat) : '',
    hero===krampus.id ? rejectSummary(seat) : '',
    hero===doctorStrange.id ? spellBookSummary(seat) : '',
    hero===cyclops.id ? `<span class="hero-resource-summary" role="status"><span>Leadership cards</span><strong>${cyclops.count(state,seat)} played this turn</strong></span>` : ''
  ];
  if (!statuses.length && !permanent.some(Boolean)) return '';
  const attached = [];
  statuses.forEach(({key,icon,label,count,note,resourceTitle,stack},index)=>{
    const symbol = tokenSymbol(label,icon);
    const badge = count>0 || key==='sunDial' ? `<small class="token-count" aria-hidden="true">${count}</small>` : '';
    const title = tokenTooltip(note,stack).replaceAll('&','&amp;').replaceAll('"','&quot;');
    const content = resourceTitle
      ? `<span>${resourceTitle}</span><span class="hero-resource-count">${symbol}<strong>${count}</strong></span>`
      : symbol+badge;
    const control = button('inspect-token',content,
      `class="${resourceTitle?'hero-resource-summary':'hero-token-button'}" ${tokenViewerAttrs(seat,index,label==='Nyra'?`${label}, ${note}`:label)} title="${title}"`);
    if (resourceTitle) permanent.push(key==='footwork' ? `<span class="hero-footwork-row">${control}</span>` : control);
    else attached.push(control);
  });
  const summaries = permanent.join('');
  return `<div class="hero-token-strip" aria-label="${names[seat]}’s ${summaries?'token drawer':'attached tokens'}">
    ${summaries ? `<div class="hero-permanent-tokens">${summaries}</div>` : ''}
    ${attached.length ? `<div class="hero-attached-tokens">${attached.join('')}</div>` : ''}
  </div>`;
}

function mobileFreezer(seat, {shards, glide}) {
  const stored = (key,count) => `<span class="freezer-token" data-empty="${!count}">
    ${tokenImage(state,seat,key)}<small class="token-count">${count}</small>
  </span>`;
  return button('inspect-freezer',`<span aria-hidden="true">Freezer</span>
    <span class="freezer-tokens" aria-hidden="true">${stored('iceShard',shards)}${stored('glide',Number(glide))}</span>`,
    `class="freezer-summary" data-index="${seat}" aria-label="The Freezer · ${shards} of 5 Ice Shards · ${glide?'Glide stored':'No Glide'}" aria-haspopup="dialog"`);
}

function rejectSummary(seat) {
  const count = state.players[seat].rejects?.length??0;
  return button('open-deck',`<span>Rejects</span><span class="hero-resource-count" aria-hidden="true"><img src="${art.krampusRejectsBack}" alt=""><strong>${count}/3</strong></span>`,
    `class="hero-resource-summary" data-index="${seat}" data-location="rejects" aria-label="Rejects · ${count}/3 in play. View the Reject deck" aria-haspopup="dialog"`);
}

function spellBookSummary(seat) {
  const count = state.players[seat].spellBook?.length ?? 0;
  return button('open-spell-book',`<span>Book of Vishanti</span><strong>${count} prepared</strong>`,
    `class="hero-resource-summary" data-index="${seat}" aria-haspopup="dialog" aria-controls="hero-sheet"`);
}

function oreInventory(seat) {
  const stock = state.players[seat].forgeOre;
  return [19,28,34].map(id=>{
    const material = forgemaster.oreType(id);
    const count = stock.filter(card=>forgemaster.oreType(card)===material).length;
    return {id,count,name:seatCard(state,seat,id).name};
  });
}

function forgeSummary(seat) {
  const ores = oreInventory(seat);
  const counts = ores.map(({name,count})=>`${name} ${count}`).join(' · ');
  const icons = ores.map(({id,name,count})=>`<span class="forge-ore" data-empty="${!count}" title="${name}">
    ${tokenImage(state,seat,oreCardKey(state,seat,id))}<strong>${count}</strong>
  </span>`).join('');
  return button('open-forge',`<span>The Forge</span><span class="hero-resource-count" aria-hidden="true">${icons}</span>`,
    `class="hero-resource-summary" data-index="${seat}" aria-label="The Forge · ${counts}" aria-haspopup="dialog" aria-controls="hero-sheet"`);
}

function lightningIndicator(charged) {
  const source = charged ? art.lightning : './icons/storm-uncharged.webp';
  return `<img class="storm-charge-icon" src="${source}" alt="${charged?'Charged':'Uncharged'}" title="${Number(!!charged)}/1 Lightning" width="24" height="18">`;
}

function stormChargedEffect(ability) {
  const effect = ability?.text.split(' Charged: ')[1];
  return effect ? effect.charAt(0).toUpperCase()+effect.slice(1) : '';
}

function stormChargeSlots(seat, scope) {
  const charges = state.players[seat].lightningCharges;
  const abilities = abilitiesFor(state,seat);
  const count = storm.slots.filter(slot=>charges[slot]).length;
  return `<details data-disclosure="lightning-${seat}"><summary>Lightning · ${count} charged abilities</summary>
    <div class="storm-charge-slots">${storm.slots.map((slot,index)=>{
      const variants = abilities.filter(ability=>(ability.upgradeSlot??ability.name)===slot);
      const ability = variants[0];
      const note = variants.map(variantAbility=>{
        const straight = variants.length>1 ? `${variantAbility.variant==='large'?'Large':'Small'} straight · ` : '';
        return `<span>${straight}${stormChargedEffect(variantAbility)}</span>`;
      }).join('');
      return tokenHelp(`status-${scope}-${seat}-lightning-${index}`,ability.label??ability.name,
        lightningIndicator(charges[slot]),`<strong>Charged Effect · ${Number(!!charges[slot])}/1 Lightning</strong>${note}`);
    }).join('')}</div></details>`;
}

function spellboundAbilities(seat) {
  const bindings = state.players[seat].boundAbilities;
  if (!bindings?.length) return '';
  const abilities = abilitiesFor(state,seat,{includeCovered:true});
  return `<section class="spellbound-abilities" aria-label="Spellbound abilities">
    <strong>Spellbound abilities · ${bindings.length}/${statusCap(state.players[seat],'spellbound')}</strong>
    <ul>${bindings.map(({key})=>{
      const ability = abilities.find(ability=>loki.key(ability)===key);
      return `<li>${ability?.label ?? key}</li>`;
    }).join('')}</ul>
  </section>`;
}

function heroStateRows(seat, scope) {
  const player = state.players[seat];
  const hero = heroId(state,seat);
  const note = (key, label, suffix) => token(seat,key,label,suffix,undefined,scope);
  const rows = [
    hero===jeanGrey.id && `${player.darkPhoenix?'Dark Phoenix':'Jean Grey'} active`,
    player.werewolf && 'Werewolf form',
    player.druidForm && `${druid.formName(player.druidForm)} Form`,
    player.resurrected && 'Resurrected · CP and cards locked',
    player.covered && `Unearth covers ${player.covered}`,
    spellboundAbilities(seat),
    state.realityDie?.seat===seat && note('realityWarp','Reality Warp · Scarlet Witch die 5','active'),
    hero===psylocke.id && note('manifestDie',`Manifest die · ${player.manifestDie||1}${!player.manifestDie?' · not rolled':''}${player.manifestUsedTurn===state.turn?' · used this turn':''}`),
    player.lightningCharges && stormChargeSlots(seat,scope??'hero')
  ].filter(Boolean);
  return rows.length ? `<div class="hero-states">${rows.map(row=>`<div class="hero-state-row">${row}</div>`).join('')}</div>` : '';
}

function subversionCounter(seat) {
  const player = state.players[seat];
  if (!state.cards || heroId(state,seat)!==blackWidow.id ||
      (!player.hand.includes(blackWidow.subversionId) && player.widowSubversionTurn!==state.turn)) return '';
  return `<span role="status">Subversion! · Upgrades played this turn: <strong>${blackWidow.upgradesPlayedThisTurn(state,seat)}</strong></span>`;
}

function hero(seat, decisionSeat, responding) {
  const p = state.players[seat];
  const statuses = heroStatuses(seat);
  const ready = seat === decisionSeat && state.stage !== 'finished';
  return `<section class="hero seat-${seat}" aria-label="${names[seat]}" data-deciding="${ready}" style="--hero:${seat ? '#89cbc5' : '#e9a987'}">
    <div class="hero-head">
      <div class="hero-identity">
        ${heroPortrait(heroId(state,seat),alternateHeroForm(state,seat))}
        <div>
          <span class="seat-label">Player ${seat + 1}</span>
          <h2>${names[seat]}</h2>
          <div class="vitals"><span><strong>${p.hp}</strong> Health</span><span><strong>${p.cp}</strong> CP</span></div>
          ${canEditTestVitals() ? button('test-vitals', 'Edit Health / CP',
            `class="test-vitals-button" data-index="${seat}" aria-label="Edit ${names[seat]}’s Health and CP" aria-haspopup="dialog"`) : ''}
        </div>
      </div>
      <div class="hero-links">
        ${boardButton(seat)}
        ${button('inspect-leaflet','Leaflet',`data-index="${seat}" aria-label="Open ${names[seat]}’s leaflet" aria-haspopup="dialog"`)}
      </div>
      ${heroId(state,seat)===deadpool.id&&seat===responding&&seat===state.active&&isMain(state)&&!state.cardRoll&&!state.mainAction&&!rollRequest?
        button('toggleCurmudgeon',`<img src="${art.curmudgeonCoin}" alt="" width="24" height="24"><span>Curmudgeon coin · ${p.curmudgeon?'On':'Off'}</span>`,`class="curmudgeon-toggle" aria-pressed="${!!p.curmudgeon}" title="Waive Deadpool’s spoken bonus requirements"`):''}
    </div>
    ${heroTokenStrip(seat,statuses)}
    ${button('open-hero-details','Hero details',
      `class="hero-sheet-trigger" data-index="${seat}" aria-label="${names[seat]}’s hero details" aria-haspopup="dialog" aria-controls="hero-sheet"`)}
    <details class="hero-information" data-disclosure="hero-${seat}" open>
      <summary>Hero details</summary>
      ${heroInformation(seat,statuses)}
    </details>
  </section>`;
}

function heroInformation(seat, statuses, {compact = false, openSection} = {}) {
  const p = state.players[seat];
  const hero = heroId(state,seat);
  const drawCount = p.deck.length ?? p.deck;
  const discardCount = p.discard?.length ?? 0;
  const shootLabel = `Shoot · ${p.shootActive?'Active':'Inactive'}`;
  const prepared = p.spellBook ?? [];
  const spellBook = hero===doctorStrange.id && `<div class="controls">${prepared.map(id =>
    button('inspect-card',doctorStrange.spells[id],`data-index="${id}" data-seat="${seat}"`)).join('')||'No prepared Spells'}</div>`;
  const spellBookLabel = `Book of Vishanti · ${prepared.length} prepared`;
  return `<div class="hero-information-body">
        ${heroStateRows(seat,compact?'sheet':undefined)}
        <div class="tokens">${statuses.map(({label,suffix,icon,note,stack,resourceTitle},index)=>resourceTitle ? '' :
          tokenHelp(`status-${compact?'sheet':'hero'}-${seat}-${suffix}`,label,icon,
            tokenTooltip(note,stack),{seat,index})).join('') || 'No tokens'}</div>
        <div class="inventory">
          ${button('open-deck',`<img src="${deckCardBack(hero)}" alt="" data-deck-card-back="${hero}">Draw ${drawCount}`,`class="draw-count" data-index="${seat}" aria-label="Draw ${drawCount}. View ${names[seat]}’s ${compact?'draw pile':'deck list'}" aria-haspopup="dialog"${compact?' data-location="draw"':''}`)}
          <a href="#deck-dialog" class="discard-link" data-action="open-deck" data-index="${seat}" data-location="discard"
            aria-label="Discard ${discardCount}. View ${names[seat]}’s discard pile" aria-haspopup="dialog">Discard ${discardCount}</a>
          ${compact?'':`<span>${p.hand.length ?? p.hand} in hand</span>`}
        </div>
        ${p.undead?`<div class="hero-reference-row">${button('inspect-undead','Undead reference',`class="hero-component-link" data-index="${seat}" aria-haspopup="dialog"`)}</div>`:''}
        ${heroComponents(seat)}
    ${heroId(state,seat)===deadpool.id?(compact
      ? `<div class="hero-reference-row">${button('inspect-shoot',shootLabel,`class="hero-component-link" data-index="${seat}" aria-haspopup="dialog"`)}</div>`
      : `<details class="token-actions deadpool-shoot" data-disclosure="shoot-${seat}"><summary>${shootLabel}</summary><div class="controls">${button('inspect-shoot',`<img src="${art.deadpoolShoot[p.shootActive?0:1]}" alt="${shootLabel}" style="max-width:120px;width:100%">`,`data-index="${seat}"`)}</div><p>The Shoot card is separate from the draw deck.</p></details>`):''}
    ${spellBook?(compact
      ? `<details class="forge-inventory" data-disclosure="spell-book-${seat}"${openSection==='spell-book'?' open':''}><summary>${spellBookLabel}</summary>${spellBook}</details>`
      : `<div class="forge-inventory"><strong>${spellBookLabel}</strong>${spellBook}</div>`):''}
    ${p.forgeOre?`<details class="forge-inventory" data-disclosure="forge-${seat}"${openSection==='forge'?' open':''}><summary>The Forge · ${p.forgeOre.length} Ore</summary>
      <div class="controls">${oreInventory(seat).map(({id,name,count})=>count
        ?button('inspect-card',oreCardLabel(state,seat,id,`${name} ×${count}`),`data-index="${id}" data-seat="${seat}"`):'').join('')}
        ${['mining','crafting'].map(key=>button('inspect-forging',key==='mining'?'Mining rules':'Crafting rules',`data-status="${key}"`)).join('')}</div>
    </details>`:''}
    ${p.freezer?`<details class="token-actions" data-disclosure="freezer-${seat}"><summary>The Freezer · ${p.freezer.shards}/5 Ice Shards · ${p.freezer.glide?'Glide stored':'No Glide'}</summary><div class="controls">${button('inspect-freezer','View The Freezer',`data-index="${seat}"`)}</div><p>Stored tokens are out of play. They cannot be removed, transferred by ordinary status cards or counted for damage. Only an authorised ability or card can transfer them to your board. Five stored shards can be converted into stored Glide.</p></details>`:''}
    ${p.aces?`<details class="token-actions" data-disclosure="aces-${seat}"><summary>Ace cards · ${p.aceTurn===state.turn?p.aceExploded??0:0}/${1+(p.aceTurn===state.turn?p.aceExtra??0:0)} exploded this turn</summary><div class="controls">${gambit.suits.map((suit,i)=>`<figure style="max-width:150px;margin:6px">${button('inspect-ace',`<img src="${p.aces[suit].up?art.gambitAces[i]:art.back}" alt="${suit} Ace" style="width:100%">`,`data-index="${i}" data-seat="${seat}"`)}<figcaption>${statusLabel(suit)} · ${p.aces[suit].up?aceAllocation(state,seat,suit):'Face down'}</figcaption></figure>`).join('')}</div><p>One Ace explosion per turn in total, plus any additional allowance. Acceleration tokens remain on their own Aces and cannot be transferred or removed.</p></details>`:''}
  </div>`;
}
function dieFace(values, seat, index, view, value = values[index], showFace = false) {
  const primary = values === view.dice;
  const blank = !dieValue(value,view.players[seat]);
  const foreign = primary && view.realityDie?.seat===seat && view.realityDie.index===index;
  const borrowed = primary && storm.borrowed(view,seat,index);
  const ownerHero = heroId(view,seat);
  const dieHero = values===view.santaNogRoll?.dice ? santa.id : foreign ? scarletWitch.id
    : primary ? storm.dieHero(view,seat,index) : ownerHero;
  const manifest = primary && ownerHero===psylocke.id && view.players[seat].manifestIndex===index;
  const symbols = HEROES[dieHero].symbols[value-1];
  const label = blank ? showFace ? `${value}, blank due to Hex` : 'Blank · Hex'
    : borrowed ? `${value} ${symbols} · borrowed ${HEROES[dieHero].name} die${dieHero!==ownerHero?', symbol unavailable':''}`
    : foreign && ownerHero!==scarletWitch.id ? `${value} · Scarlet Witch die, symbol unavailable`
    : `${value} ${symbols}${manifest?' · Manifest die':''}`;
  const image = manifest ? art.manifestDice[value-1] : art.dice[dieHero][value-1];
  const picture = blank&&!showFace ? '<span aria-label="Blank due to Hex">—</span>' : `<img src="${image}" alt="${label}">`;
  return {label,picture};
}

const rerollBadge = '<small class="reroll-badge" aria-hidden="true">New</small>';

function tray(values,seat,editable,held=[],view=state,rerolled=values.rerolled) {
  return `<div class="dice" role="group" aria-label="${names[seat]} dice">${values.map((value,i) => {
    if (!value) return blankDie;
    const {label,picture} = dieFace(values,seat,i,view);
    if(values===view.dice&&iceman.locked(view,seat,i))return `<span class="die frozen" aria-label="Die ${i+1}, ${label}, frozen by Dice Cube">${picture}<small class="frozen-label" aria-hidden="true">Frozen</small></span>`;
    const fresh = rerolled?.includes(i);
    const face = picture + (fresh ? rerollBadge : '');
    const classes = `class="die${fresh?' rerolled':''}"`;
    const description = `Die ${i+1}, ${label}${fresh?', rerolled':''}`;
    return editable ? button('hold',face,`${classes} data-index="${i}" aria-pressed="${!!held[i]}" aria-label="${description}, ${held[i]?'held':'available to reroll'}"`)
      : `<span class="die${held[i]?' kept':''}${fresh?' rerolled':''}"${held[i]||fresh?` aria-label="${description}${held[i]?', held':''}"`:''}>${face}</span>`;
  }).join('')}</div>`;
}
function recipientPanel(seat,id,choices,fields,task) {
  const action = task === cardChoiceDraft ? 'confirm-card-choice' : 'resolveMainChoice';
  if (id===2) return removeAllStatusChoices(choices,action);
  if (cardRecipientPicks?.task !== task) cardRecipientPicks = {task,values:{}};
  const picks = cardRecipientPicks.values;
  const simple = fields.length===1;
  const fixed = heroId(state,seat)===seraph.id && id===30
    ? `<p>${tokenChoiceLabel(state,{key:'holyPresence',label:`Holy Presence goes to ${names[seat]}.`},seat)}</p>` : '';
  const rows = fields.map(({key,tokens,amount}) => {
    const caption = tokens
      ? tokenChoiceLabel(state,{tokens,label:`${amount ? amount+' ' : ''}${tokens.map(statusLabel).join(' and ')}`},seat)
      : key==='discard'?'Card to discard':'Recipient';
    const compatible = choices.filter(choice => fields.every(field=>field.key===key ||
      picks[field.key]===undefined || picks[field.key]===choice[field.key]));
    const values = [...new Set(compatible.map(choice=>choice[key]))];
    if (key!=='discard') values.sort((a,b)=>a-b);
    const buttons = values.map(value => {
      const label = key==='discard' ? seatCard(state,seat,value).name : names[value];
      if (simple) return button(action,label,`data-choice="${choices.findIndex(choice=>choice[key]===value)}"`);
      const pick = button('pick-card-recipient',label,
        `data-field="${key}" data-index="${value}" aria-pressed="${picks[key]===value}"`);
      return key==='discard' ? previewableOption(state,seat,value,pick) : pick;
    });
    return `<fieldset class="card-recipient-row"><legend>${caption}</legend>
      ${key==='discard'?`<div class="card-choice-list">${buttons.join('')}</div>`:playerPair(buttons)}</fieldset>`;
  }).join('');
  const choice = choices.findIndex(choice=>fields.every(({key})=>picks[key]===choice[key]));
  return `<div class="card-recipient-list">${fixed}${rows}${simple?'':button(action,'Confirm choices',
    `class="primary" data-choice="${choice}" ${choice<0?'disabled':''}`)}</div>`;
}

function footworkPositionIcon(position, alt = '') {
  const image = art.duelistFootwork?.[position+2] ?? art.footwork;
  return image ? `<img class="token-icon footwork-position-icon" src="${image}" alt="${alt}">` : '';
}

function footworkPositionLabel(position, label = duelist.positions[position+2]) {
  return `<span class="token-choice footwork-position">${footworkPositionIcon(position)}<span>${label}</span></span>`;
}

const footworkLogPositions = new Map([
  ['Footwork prevents up to 3 damage.',-2],
  ['Footwork draws 1 card.',-1],
  ['Footwork adds 1 attack damage.',1],
  ['Footwork adds 3 attack damage.',2]
]);

function actionLogEntry(event) {
  const position = footworkLogPositions.get(event);
  return position===undefined ? event : footworkPositionLabel(position,event);
}

function actionLog() {
  const events = showEarlierActions ? state.log : state.log.slice(0, recentActionCount);
  return `<details class="action-log" data-disclosure="action-log"><summary>Action log</summary>
    <ol reversed start="${state.log.length}">${events.map(event=>`<li>${actionLogEntry(event)}</li>`).join('')}</ol>
    <div class="controls">
      ${state.log.length>recentActionCount ? button('toggle-action-log', showEarlierActions ? 'Show recent actions' : 'Show earlier actions') : ''}
      ${button('download-match-snapshot','Download match state and log')}
    </div>
    <p id="match-export-error" role="status" hidden></p>
  </details>`;
}

function footworkChoices(seat,choices,action) {
  const position = state.players[seat].footwork;
  const ordered = choices.map((choice,index)=>({...choice,index})).sort((a,b)=>b.steps-a.steps);
  return `<div class="card-choice-list footwork-choices">${ordered.map(({steps,label,index})=>{
    const benefit = footworkPositionLabel(position+steps);
    const guardBreak = action==='reposition' && steps<0
      ? `<br>${tokenChoiceLabel(state,{key:'guardBreak',label:'Gain 1 Guard Break'},seat)}` : '';
    return button(action,`<span>${label}</span><small>${benefit}${guardBreak}</small>`,`data-choice="${index}"`);
  }).join('')}</div>`;
}

function cardChoiceButtons(seat,choices,action) {
  if (heroId(state,seat)===duelist.id && choices.length && choices.every(({steps})=>Number.isInteger(steps))) {
    return footworkChoices(seat,choices,action);
  }
  if (choices.length && choices.every(choice=>Number.isInteger(choice.target)&&choice.status)) {
    return statusChoicesByHero(action,choices);
  }
  const renderChoice = (choice,index)=>{
    const select = button(action,tokenChoiceLabel(state,choice,seat),`data-choice="${index}"`);
    return Number.isInteger(choice.card) ? previewableOption(state,seat,choice.card,select) : select;
  };
  if (new Set(choices.map(choice=>choice.target)).size===2 && choices.every(choice=>[0,1].includes(choice.target))) {
    return heroChoiceGroups(choices,renderChoice);
  }
  return `<div class="card-choice-list">${choices.map(renderChoice).join('')}</div>`;
}

const sacrificeCount = (choice,kind) => choice.types.filter(type=>type===kind).length;

function boneArmorOptions(draft, changingKind) {
  return allocationOptions(draft.choices,Object.keys(necromancer.undead),sacrificeCount,draft.sacrifices,changingKind);
}

function allocationOptions(choices,kinds,count,picks={},changingKind) {
  return choices.filter(choice=>kinds.every(kind=>kind===changingKind || count(choice,kind)===(picks[kind]??0)));
}

function allocationRows({choices,kinds,count,picks={},seat,name,token,field,limitId,radios=false}) {
  return kinds.map(kind=>{
    const max = Math.max(...choices.map(option=>count(option,kind)));
    if (!max) return '';
    const allowed = allocationOptions(choices,kinds,count,picks,kind).map(option=>count(option,kind));
    const current = picks[kind]??0;
    const amounts = Array.from({length:max+1},(_,amount)=>amount);
    const label = tokenChoiceLabel(state,{key:token(kind),label:name(kind)},seat);
    if (radios) {
      const options = amounts.map(amount=>`<label><input type="radio" name="${field}-${kind}" ${field}="${kind}" value="${amount}"${amount===current?' checked':''}${allowed.includes(amount)?'':' disabled'}>
        <span>${amount}</span></label>`).join('');
      return `<fieldset class="effect-amount"><legend>${label}</legend><div class="effect-amount-picks">${options}</div></fieldset>`;
    }
    const options = amounts.map(amount=>
      `<option value="${amount}" ${amount===current?'selected':''} ${allowed.includes(amount)?'':'disabled'}>${amount}</option>`).join('');
    return `<label class="bone-armor-choice">${label}
      <select ${field}="${kind}" aria-describedby="${limitId}">${options}</select></label>`;
  }).join('');
}

function stageQuantities() {
  if (stageQuantityDraft?.view!==state) stageQuantityDraft={view:state};
  return stageQuantityDraft;
}

const forgeArmourSlots = ['helm','shield'];
const forgeArmourMode = (choice,slot) => !choice.slots.includes(slot) ? 0
  : state.stage==='forgeMasterwork' && choice.doubled.includes(slot) ? 2 : 1;

function forgeArmourPicker(seat) {
  const action = state.stage;
  const choices = forgemaster.armorChoices(state,action==='forgeMasterwork');
  const picks = stageQuantities().armour ?? {};
  const selected = allocationOptions(choices,forgeArmourSlots,forgeArmourMode,picks)[0];
  const doubleBoth = choices.find(choice=>forgeArmourSlots.every(slot=>forgeArmourMode(choice,slot)===2));
  const {armor} = state.players[seat];
  const rows = forgeArmourSlots.map(slot=>{
    if (!choices.some(choice=>choice.slots.includes(slot))) return '';
    const allowed = allocationOptions(choices,forgeArmourSlots,forgeArmourMode,picks,slot);
    const modes = ['Off','Activate','Double'].map((label,mode)=>{
      const option = choices.find(choice=>forgeArmourMode(choice,slot)===mode);
      if (!option) return '';
      const effect = !mode ? '' : slot==='helm' ? `${option.damage} return damage` : `Prevent up to ${option.prevention}`;
      const enabled = allowed.some(choice=>forgeArmourMode(choice,slot)===mode);
      return `<label><input type="radio" name="forge-armour-${slot}" data-forge-armour="${slot}" value="${mode}"${(picks[slot]??0)===mode?' checked':''}${enabled?'':' disabled'}>
        <span>${label}${effect?`<small>${effect}</small>`:''}</span></label>`;
    }).join('');
    const legend = tokenChoiceLabel(state,{key:forgeArmorKey(slot,armor[slot]),label:forgemaster.armorName(slot,armor[slot])},seat);
    return `<fieldset class="effect-amount"><legend>${legend}</legend><div class="effect-amount-picks forge-armour-modes">${modes}</div></fieldset>`;
  }).join('');
  const effects = [selected.damage&&`${selected.damage} return damage`,selected.prevention&&`prevent up to ${selected.prevention} damage`].filter(Boolean);
  const label = effects.length ? `Apply · ${effects.join(' · ')}` : 'Skip armour';
  return `<div class="forge-armour-picker">${rows}
    ${doubleBoth?button('forge-armour-double-both','Double both',`aria-pressed="${selected===doubleBoth}"`):''}
    ${button(action,label,`class="primary" data-choice="${choices.indexOf(selected)}"`)}</div>`;
}

function potionRemovalPicker(task,choices,reward) {
  const picked = stageQuantities().potions??[];
  const limit = task.queue[0].left;
  const amount = 2*(task.removed.length+picked.length);
  const preview = reward==='mutation'
    ? `Gain ${gainCP({...state.players[task.seat]},amount)} CP`
    : `Deal ${amount} isolated damage to ${names[1-task.seat]}`;
  const rows = potionChoiceGroups(task.seat,choices).map(({potion,ids})=>{
    const current=ids.filter(id=>picked.includes(id)).length;
    const max=Math.min(ids.length,limit-picked.length+current);
    const amounts=Array.from({length:ids.length+1},(_,n)=>
      `<option value="${n}" ${n===current?'selected':''} ${n>max?'disabled':''}>${n}</option>`).join('');
    return `<label class="potion-removal-choice">
      ${tokenChoiceLabel(state,{key:potion.key,label:potionLocationLabel(task.seat,potion,ids.length)},task.seat)}
      <select data-discard-potion="${ids[0]}">${amounts}</select>
    </label>`;
  }).join('');
  const tokens=[...new Set(choices.filter(c=>picked.includes(c.tokenId)).map(c=>c.key))];
  return `<fieldset class="effect-amount"><legend>Potions to remove (up to ${limit})</legend>
    <div class="card-recipient-list">${rows}<p role="status">${preview}</p>
    ${button('alchemistDone',tokenChoiceLabel(state,{tokens,label:picked.length?`Remove ${picked.length} ${picked.length===1?'Potion':'Potions'}`:'Finish removing Potions'},task.seat),
      `class="primary" data-potion-ids="${picked.join(',')}"`)}
    </div></fieldset>`;
}

function boneArmorPicker(draft) {
  const choice = boneArmorOptions(draft)[0];
  const removed = choice.types.length;
  const rows = allocationRows({choices:draft.choices,kinds:Object.keys(necromancer.undead),count:sacrificeCount,
    picks:draft.sacrifices,seat:draft.seat,name:kind=>necromancer.undead[kind].name,token:kind=>undeadArt[kind],
    field:'data-bone-armor',limitId:'bone-armor-limit'});
  return `<div class="card-recipient-list">
    <p id="bone-armor-limit">${rows?'Remove up to 2 Undead.':'You have no Undead to remove.'}</p>
    ${rows}
    <p role="status">Prevent ${2*removed} damage</p>
    ${button('confirm-card-choice',removed?'Play Bone Armor!':'Play without removing Undead',
      `class="primary" data-choice="${draft.choices.indexOf(choice)}"`)}
  </div>`;
}

const spiritCount = (choice,kind) => choice[kind];

function spiritSpendPicker(seat,choices,draft,action,outcome,outcomeToken) {
  const choice = allocationOptions(choices,spiritTypes,spiritCount,draft.spirits)[0];
  const total = spiritTotal(choice);
  const attackPayment = action==='paySpirits';
  const overgrowth = attackPayment && state.pending.overgrowth;
  const rows = allocationRows({choices,kinds:spiritTypes,count:spiritCount,picks:draft.spirits,seat,
    name:statusLabel,token:kind=>kind,field:'data-spirit-amount',limitId:'spirit-spend-limit',radios:overgrowth});
  const tokens = spiritTypes.filter(kind=>choice[kind]);
  if (total && outcomeToken) tokens.push(outcomeToken);
  const actionLabel = attackPayment
    ? total ? `Discard ${discardLabel(choice)} · ${outcome(total)}` : overgrowth ? 'Keep Spirits' : 'Select Spirits to discard'
    : total ? `Remove ${discardLabel(choice)}` : 'Keep Spirits and play Harvest!';
  const confirm = button(action,tokenChoiceLabel(state,{tokens,label:actionLabel},seat),
    `class="primary" data-choice="${choices.indexOf(choice)}" ${attackPayment&&!overgrowth&&!total?'disabled':''}`);
  return `<div class="card-recipient-list">
    ${overgrowth?'':`<p id="spirit-spend-limit">${rows?`Choose up to ${Math.max(...choices.map(spiritTotal))} Spirits.`:'You have no Spirits to remove.'}</p>`}
    ${rows}${attackPayment?'':`<p role="status">${outcome(total)}</p>`}
    ${confirm}
  </div>`;
}

function cardChoicePanel(draft) {
  const {seat,id,choices} = draft;
  const title = seatCard(state,seat,id).name;
  const fields = cardRecipientFields(state,seat,id,choices);
  return `<section class="arena" aria-label="Card choices">
    <div class="phase"><span>${names[seat]}’s card</span></div>
    <h2 tabindex="-1" id="action-title">${title}</h2>
    ${damageStrip()}
    ${cardRollReference({seat,id},title)}
    ${heroId(state,seat)===necromancer.id && id===necromancer.boneArmorId ? boneArmorPicker(draft)
      : fields.length ? recipientPanel(seat,id,choices,fields,draft)
      : cardSpendPicker(seat,id,choices,'confirm-card-choice',draft) || cardChoiceButtons(seat,choices,'confirm-card-choice')}
    <div class="controls">${button('cancel-card-choice','Cancel')}</div>
    ${actionLog()}
  </section>`;
}

function cardSpendPicker(seat,id,choices,action,draft) {
  if (!choices.length) return '';
  const player=state.players[seat];
  switch (seatCard(state,seat,id).name) {
    case 'Dynamic Nature!':
      return abilityTargetPicker(seat,choices.map(choice=>choice.key),(ability,index)=>
        abilityTargetButton(action,ability,`data-choice="${index}"`,'Remove Lightning',lightningIndicator(true)));
    case 'Harvest!':
      return spiritSpendPicker(seat,choices.map(choice=>choice.spirits),draft??stageQuantities(),action,
        n=>`Gain ${gainCP({...player},n)} CP${n>=2?' and choose who gains Wellspring':''}`);
    case 'Warm Up!':
      return indexedAmountEffect({action,seat,choices,title:'Extra CP for Fire Mastery',token:'fireMastery',value:c=>c.spend,
        label:c=>`Spend ${c.spend} extra CP · gain ${1+c.spend} Fire Mastery`});
    case 'Consume Blood!':
      return indexedAmountEffect({action,seat,choices,title:'Blood Power',token:'bloodPower',value:c=>c.amount,
        label:c=>`Spend ${c.amount} Blood Power · gain ${gainCP({...player},2*c.amount)} CP`});
    case 'Thundering Hooves!':
      return indexedAmountEffect({action,seat,choices,title:'CP for Grim Pursuit',token:'grim',value:c=>c.amount,
        label:c=>`Spend ${c.amount} CP · gain ${c.amount} Grim Pursuit`});
    case 'Shine Bright!':
      return indexedAmountEffect({action,seat,choices,title:'CP for Cosmic Flare',token:'cosmicFlare',value:c=>c.spend});
    case 'Scintillate!':
      return indexedAmountEffect({action,seat,choices,title:'Radiance',token:'radiance',value:c=>c.amount});
    case 'Arcing Shield':
      return indexedAmountEffect({action,seat,choices,title:'Synth',token:'synth',value:c=>c.amount===3?1:0,
        label:c=>`Spend ${c.amount===3?1:0} Synth · prevent ${c.amount??2} damage`});
    case 'How Lovely!':
      return indexedAmountEffect({action,seat,choices,title:'Extra CP for Illusion',token:'illusion',value:c=>c.extra});
    case 'Haka!':
      return indexedAmountEffect({action,seat,choices,title:'Extra CP',value:c=>c.extra});
    case 'Scent of Blood!':
      return indexedAmountEffect({action,seat,choices,title:'Extra CP for Prey',token:'prey',value:c=>2*(c.amount-1)});
    case 'Life Trade!':
      return indexedAmountEffect({action,seat,choices,title:'Health',value:c=>c.amount,
        label:c=>`Take ${c.amount} damage · gain ${gainCP({...player},c.amount)} CP`});
    case 'Cursed Cards!':
      return indexedAmountEffect({action,seat,choices,title:'Health',value:c=>c.amount});
    default:
      return '';
  }
}

function returnToCardHand({seat,id,source}) {
  handSeat = seat;
  selectedCard = id;
  testCard = source;
  render();
  renderHand();
  if (!handDialog.open) handDialog.showModal();
  handContent.querySelector(`button[data-action="select-card"][data-index="${id}"]`)?.focus();
}

function backToCardHand(seat) {
  return `<div class="controls">${button('open-hand','Back to hand',`data-index="${seat}"`)}</div>`;
}

function handOptions(seat) {
  const canPlay = !rollRequest && canPlayFromHand(state, seat);
  return state.players[seat].hand.map(id => ({id, choices: canPlay ? cardChoices(state,seat,id) : []}));
}

function handPanel() {
  if(!state.cards || state.stage==='finished')return '';
  const seat=handSeat, options=handOptions(seat);
  const canSell = !rollRequest && canPlayFromHand(state, seat) && isSelling(state) && seat===state.active;
  if(!options.length)return '<p>No cards in hand.</p>';
  const groups={playable:[],unavailable:[]};
  for(const {id,choices} of options){
    const c=seatCard(state,seat,id);
    const chosen=selectedCard===id;
    const entry=`<div class="hand-card">
      ${button('select-card',oreCardLabel(state,seat,id,`<strong>${c.name}</strong><small>${price(state,seat,id)} CP · ${c.phase}</small>`),
        `data-index="${id}" aria-expanded="${chosen}"`)}
      ${previewCard(state,seat,id)}
    </div>${chosen?`<div class="card-command">
      ${choices.length?button('playCard','Play card',`class="primary" data-index="${id}"`):'<small>Unavailable in this window.</small>'}
      ${canSell?button('sell',oreCardLabel(state,seat,id,'Sell for 1 CP'),`data-index="${id}"`):''}</div>`:''}`;
    groups[choices.length?'playable':'unavailable'].push(entry);
  }
  return [['Playable now',groups.playable],['Unavailable now',groups.unavailable]]
    .filter(([,cards])=>cards.length)
    .map(([heading,cards])=>`<section class="hand-group"><h3>${heading}</h3><div class="hand-grid">${cards.join('')}</div></section>`).join('');
}
function incomeSummary(income) {
  if(!income)return '';
  let message;
  if(income.skipped==='first-turn')message='Skipped on the starting hero’s first turn.';
  else if(income.skipped==='dark-phoenix')message='Skipped while Dark Phoenix is Active.';
  else if(income.skipped==='disarm')message='Skipped due to Disarm.';
  else if(income.skipped==='alpha')message='Skipped due to Alpha.';
  else if(income.skipped==='concussion')message='Skipped due to Concussion.';
  else {
    const cp=income.coal?'Coal prevented the 1 CP gain':income.cp ? '+1 CP' : 'CP already at the cap';
    const card=income.drawn ? 'drew 1 card' : 'no cards available to draw';
    message=`${cp} · ${card}`;
  }
  return `<div class="income-note" role="status"><strong>Income Phase</strong> · ${message}</div>`;
}
function opposedTray(dice, owners, playerNames, renderDie) {
  return `<div class="opposed-dice" role="group" aria-label="${dice.some(Boolean) ? 'Opposed dice' : 'Unrolled dice'}">${playerNames.map((name,seat)=>
    `<div data-player="${seat}"><strong>${name}</strong>${dice.map((value,index)=>
      owners[index]===seat ? renderDie(value,seat,index) : '').join('')}</div>`).join('')}</div>`;
}

function rerolledIndices(context, view) {
  return context.rerolled ?? context.dice.rerolled ??
    (context.scalar && view.uiScalarReroll === view.stage ? [0] : []);
}

function rollDisplay(context, view = state) {
  const rerolled = rerolledIndices(context,view);
  if (!context.owners) return tray(context.dice, context.seat, false, context.held, view, rerolled);
  return opposedTray(context.dice, context.owners, names, (value, owner, index) =>
    tray([value], owner, false, [], view, rerolled.includes(index) ? [0] : []));
}

// Jinx's live roll is a compact batch. Reconstruct the visible original
// slots without making resolved faces available to any dice-modifying action.
function jinxTray(task, renderActive, view=state) {
  const {seat,dice}=task, display=task.display??dice, slots=task.slots??dice.map((_,i)=>i);
  const fresh=dice.rerolled??slots.map((_,i)=>i);
  return `<div class="dice" role="group" aria-label="${names[seat]} dice">${display.map((value,slot)=>{
    const index=slots.indexOf(slot);
    if(index>=0 && renderActive)return renderActive(index);
    const active=index>=0;
    const {label,picture}=dieFace(active?dice:display,seat,active?index:slot,view);
    const marker=active&&fresh.includes(index)?rerollBadge:!active?'<small class="frozen-label" aria-hidden="true">Resolved</small>':'';
    return `<span class="die${active?fresh.includes(index)?' rerolled':'':' unavailable-die'}" aria-label="Die ${slot+1}, ${label}${active?fresh.includes(index)?', rerolled':'':', resolved'}">${picture}${marker}</span>`;
  }).join('')}</div>`;
}

function scalarTray(seat) {
  return rollDisplay({dice:[state.effectDie],seat,scalar:true});
}

function cardDicePlan(seat, id, choices) {
  const context = rollContext(state);
  if (!context) return null;
  const options = choices.map((choice, choiceIndex) => {
    const index = choice.i ?? (Number.isInteger(choice.to) ? choice.index : undefined);
    const dice = Number.isInteger(index) ? [[index, choice.v ?? choice.to ?? null]] : [];
    if (Number.isInteger(choice.j)) dice.push([choice.j, choice.w ?? null]);
    return {choiceIndex, label: choice.label, dice};
  });
  const diceOptions = options.filter(option => option.dice.length);
  if (!diceOptions.length) return null;
  const hero = heroId(state,seat);
  const mode = diceOptions[0].dice[0][1] !== null ? 'change'
    : hero===cursedPirate.id && id===29 ? 'target' : 'reroll';
  const cost = hero===cyclops.id && id===27 ? 'Changing a die spends 1 Support and 1 Battle Plan.' : '';
  return {seat,id,context,options,mode,cost,limit:Math.max(...diceOptions.map(option=>option.dice.length))};
}

function activeDiceOptions(editor, except) {
  return editor.options.filter(option => option.dice.length && [...editor.picks].every(([index, face]) =>
    index === except || option.dice.some(([candidate, value]) => candidate === index && value === face)));
}

function selectableRoll(context, renderDie) {
  if (!context.owners) {
    return `<div class="dice" role="group" aria-label="${names[context.seat]} dice">${context.dice.map((_,i)=>renderDie(i,context.seat)).join('')}</div>`;
  }
  return opposedTray(context.dice,context.owners,names,(_,owner,index)=>
    `<div class="dice">${renderDie(index,owner)}</div>`);
}

function selectableDie(context, index, seat, action, enabled, selected, face, open = false, attrs = '') {
  const {label,picture} = dieFace(context.dice,seat,index,state,face);
  const frozen = iceman.contextLocked(state,context,index);
  const fresh = face===undefined && rerolledIndices(context,state).includes(index);
  const content = picture + (fresh ? rerollBadge : '') +
    (frozen ? '<small class="frozen-label" aria-hidden="true">Frozen</small>' : '');
  const classes = `class="die${selected?' kept':''}${open?' face-picker-open':''}${enabled?'':' unavailable-die'}${frozen?' frozen':''}${fresh?' rerolled':''}"`;
  const description = `aria-label="Die ${index+1}, ${label}${frozen?', frozen':''}${fresh?', rerolled':''}"`;
  if (!enabled) return `<span ${classes} ${description}>${content}</span>`;
  const expanded = action==='pick-card-die' && diceEdit?.mode==='change' ? ` aria-expanded="${open}"` : '';
  return button(action,content,`${classes} ${description} data-index="${index}" aria-pressed="${selected}"${expanded} ${attrs}`);
}

function diceSelectionTray(context, options, instruction, pickAction, renderButton) {
  const group = options[0].type;
  const picks = dicePicks.get(group) ?? new Set();
  const max = Math.max(...options.map(option=>option.limit));
  const permits = (option,index) => option.canPick?.(context.dice[index],index) ?? true;
  const dice = selectableRoll(context,(index,owner)=>{
    const selected = picks.has(index);
    const enabled = selected || options.some(option=>permits(option,index) &&
      (max===1 || picks.size<option.limit && [...picks].every(pick=>permits(option,pick))));
    return selectableDie(context,index,owner,pickAction,enabled,selected,undefined,false,
      `data-dice-group="${group}" data-limit="${max}"`);
  });
  const actions = options.map(option=>{
    const ready = picks.size >= (option.minimum ?? 1) && picks.size<=option.limit &&
      [...picks].every(index=>permits(option,index));
    const label = typeof option.label==='function' ? option.label(picks) : option.label;
    const choice = ready && option.choice ? `data-choice="${option.choice(picks)}"` : '';
    return renderButton(option.type,label,`data-dice-group="${group}" ${choice} ${option.primary?'class="primary"':''} ${ready?'':'disabled'}`);
  }).join('');
  return `${instruction?`<p>${instruction}</p>`:''}${dice}<div class="controls">${actions}</div>`;
}

function rerollTray(context, options, renderButton = button) {
  if (!options.length) return rollDisplay(context);
  const max = Math.max(...options.map(option=>option.limit));
  const instruction = max===1 ? 'Select a die to reroll.' : `Select up to ${max} dice to reroll.`;
  return diceSelectionTray(context,options.map(option=>({
    ...option, primary:option.type==='retryDie',
    label:option.label ?? (options.length>1 ? `Ability reroll · up to ${option.limit}`
      : option.limit===1 ? 'Reroll selected die' : 'Reroll selected dice')
  })),instruction,'pick-reroll-die',renderButton);
}

function chooseDiceTray(context, type, label, {count = 1, canPick, choice} = {}) {
  return diceSelectionTray(context,[{type,label,minimum:count,limit:count,canPick,choice,primary:true}],
    '', 'pick-match-die', button);
}

function faceChoices(editor, index) {
  return [...new Set(activeDiceOptions(editor,index).flatMap(option=>
    option.dice.filter(([candidate])=>candidate===index).map(([,face])=>face)))].sort((a,b)=>a-b);
}

function facePicker(index, faces, renderFace, action, selected, extra = '') {
  if (index === undefined) return '';
  return `<div class="face-picker" role="group" aria-label="New face for die ${index+1}">
    <strong>New face for die ${index+1}</strong>
    <div class="face-picker-options">${faces.map(value => {
      const {label, picture} = renderFace(value);
      return button(action, picture, `class="die" data-index="${value}" aria-label="${label}" aria-pressed="${selected===value}"`);
    }).join('')}${extra}</div></div>`;
}

function luckyHopePicker(roll) {
  const {face,open} = luckyHopeDraft ?? {};
  const dice = [face];
  const artFace = value=>dieFace(dice,roll.target,0,state,value,true);
  const slot = button('deadpool-hope-slot',face ? artFace(face).picture : '—',
    `class="die${face?'':' empty'}" aria-label="${face?`Hoped-for number ${face}`:'Choose the hoped-for number'}" aria-expanded="${!!open}"`);
  return `<div class="dice">${slot}</div>`+
    facePicker(open ? 0 : undefined,dieFaces,artFace,'deadpool-hope-face',face)+
    button('deadpoolLuckyHope','Confirm number',`class="primary" data-amount="${face??''}" ${face?'':'disabled'}`);
}

function diceEditorPanel(editor) {
  const {context,mode,picks,open,seat,id,limit,cost,effect} = editor;
  const title = editor.title ?? seatCard(state,seat,id).name;
  const changing = mode==='change';
  const dice = selectableRoll(context, (index,owner)=>{
    const selected=picks.has(index);
    const enabled=selected||activeDiceOptions(editor,index).some(option=>option.dice.some(([candidate])=>candidate===index));
    return selectableDie(context,index,owner,'pick-card-die',enabled,selected,picks.get(index) ?? undefined,open===index);
  });
  const faces = open===undefined ? '' : facePicker(open, faceChoices(editor,open),
    value => dieFace(context.dice,dieOwner(context,open),open,state,value,true), 'pick-card-face',
    picks.get(open), picks.has(open) ? button('undo-card-face','Undo change') : '');
  const ready=confirmedDiceOptions(editor);
  const confirm=changing?'Confirm changes':mode==='reroll'?'Reroll selected dice':'Confirm target';
  const instruction=changing?'Select a die, then choose its new face.':mode==='reroll'
    ? id===12 ? 'Select dice to reroll. If you roll one die, you can choose to reroll again after seeing the result.'
      : 'Tap the dice you want to reroll.'
    : 'Choose a die to target.';
  return `<section class="arena dice-editor" aria-label="Choose dice">
    <div class="phase"><span>${names[seat]} · ${picks.size} of ${limit} selected</span></div>
    <h2 tabindex="-1" id="action-title">${title}</h2>
    ${damageStrip()}
    <p>${instruction}${cost?` ${cost}`:''}</p>
    ${(effect && (editor.options[0]?.action?.type==='alchemistLab'
      ? alchemistLabReference(seat,title) : tokenRollReference(tokenRollForAction(state,editor.options[0]?.action,seat),title))) ||
      cardRollReference(effect ? state.cardRoll : {seat,id},title) || defenceReference()+effectAbilityReference()}
    ${!context.owners&&context.seat!==seat?`<strong>${names[context.seat]}’s dice</strong>`:''}
    ${dice}${faces}
    <div class="controls">${ready.length>1
      ? ready.map(option=>button('confirm-card-dice',option.confirm ?? confirm,`data-choice="${option.choiceIndex}"`)).join('')
      : button('confirm-card-dice',ready[0]?.confirm ?? confirm,`class="primary" ${ready.length?'':'disabled'}`)}
    ${editor.options.filter(option=>!option.dice.length).map(option=>button('confirm-card-dice',option.label,`data-choice="${option.choiceIndex}"`)).join('')}
    ${button('cancel-card-dice','Cancel')}</div>
    ${actionLog()}
  </section>`;
}

function confirmedDiceOptions(editor) {
  const ready = activeDiceOptions(editor).filter(option=>option.dice.length===editor.picks.size);
  // A card confirms the selected faces. Token effects can offer distinct payment choices.
  return editor.effect ? ready : ready.slice(0,1);
}

function handleDiceEditor(type, index, alternate) {
  const editor = diceEdit;
  const {picks,open,mode} = editor;
  if (type==='cancel-card-dice') {
    diceEdit = null;
    render();
    if (editor.effect) {
      const source = match.querySelector(`button[data-action="open-effect-dice"][data-index="${editor.effect.index}"]`);
      const section = source?.closest?.('details.match-effects');
      if (section) section.open = true;
      source?.focus();
    } else {
      returnToCardHand({seat:editor.seat,id:editor.id,source:editor.testCard});
    }
    return;
  }
  if (type==='confirm-card-dice') {
    const ready = confirmedDiceOptions(editor);
    const option = alternate===undefined ? ready[0]
      : [...ready,...editor.options.filter(option=>!option.dice.length)].find(option=>option.choiceIndex===Number(alternate));
    if (!option) return;
    activationUndo=undefined;
    const action = editor.effect
      ? {...option.action,effectSeat:editor.effect.seat}
      : {type:'playCard',id:editor.id,seat:editor.seat,choice:option.choiceIndex,testPile:editor.testCard?.pile};
    diceEdit=null;
    dicePicks.clear();
    selectedCard=null;
    testCard=null;
    state=mode==='reroll' && !testToggle.checked ? transitionWithRerolls(action,roll,Math.random).next
      : applyMatchAction(action,editor.title ?? seatCard(state,editor.seat,editor.id).name,mode==='reroll');
    render();
    focusRollAction();
    return;
  }
  if (type==='pick-card-die') {
    const selected=picks.has(index);
    if (!selected && !activeDiceOptions(editor).some(option=>option.dice.some(([candidate])=>candidate===index))) return;
    if (mode==='change') editor.open=open===index?undefined:index;
    else if (selected) picks.delete(index);
    else picks.set(index,null);
  } else if (type==='pick-card-face' && open!==undefined && faceChoices(editor,open).includes(index)) {
    picks.set(open,index);
    editor.open=undefined;
  } else if (type==='undo-card-face' && open!==undefined) {
    picks.delete(open);
    editor.open=undefined;
  } else return;
  render();
  const die = type==='pick-card-die'?index:open;
  const selector = editor.open===undefined
    ? `button[data-action="pick-card-die"][data-index="${die}"]` : 'button[data-action="pick-card-face"]';
  match.querySelector(selector)?.focus({preventScroll:true});
}

const blankDie = '<span class="die empty" aria-hidden="true">·</span>';

function blankRoll(count, owners, playerNames = names) {
  if (owners) return opposedTray(Array(count).fill(null), owners, playerNames,
    () => `<div class="dice">${blankDie}</div>`);
  return `<div class="dice" role="group" aria-label="Unrolled dice">${blankDie.repeat(count)}</div>`;
}

function initiativeTray(request, playerNames) {
  if (!request.initiative) {
    return testToggle.checked ? testDraftTray('initiative', {count: 2, owners: request.owners, setup: request.setup})
      : blankRoll(2, request.owners, playerNames);
  }
  return opposedTray(request.initiative, request.owners, playerNames, (value, seat) =>
    `<div class="dice"><span class="die${request.tieBreak?' rerolled':''}"><img src="${art.dice[request.setup.heroes[seat]][value - 1]}"
      alt="${playerNames[seat]} ${request.tieBreak?'rerolled':'rolled'} ${value}">${request.tieBreak?rerollBadge:''}</span></div>`);
}

function testBlankRoll(key, count, seat, owners) {
  return testToggle.checked && !testRoll ? testDraftTray(key, {count, seat, owners})
    : blankRoll(count, owners);
}

function offenceTray(seat, allowed) {
  const dice = offenceDice();
  if (!testToggle.checked || testRoll) return tray(dice,seat,!!allowed.hold,state.held) + manifestRoll(seat,allowed.roll);
  if (!state.dice.length && allowed.roll) {
    const manifest = heroId(state,seat) === psylocke.id;
    return testDraftTray('roll', {count: dice.length + Number(manifest), dice, seat,
      manifestIndex: manifest ? dice.length : undefined}) + '<p>Tap a slot to set its face. Empty slots roll randomly.</p>';
  }
  if (!state.dice.length) return tray(dice,seat,false);
  return (editTestFaces ? testDraftTray('edit', {count: dice.length, dice, seat, live: true})
    : tray(dice,seat,!!allowed.hold,state.held)) + manifestRoll(seat,allowed.roll) +
    button('test-edit-faces',editTestFaces ? 'Done editing dice' : 'Edit dice faces',
      `aria-pressed="${editTestFaces}"`);
}

function offenceDice() {
  return state.dice.length ? state.dice : Array(5+(state.stormDice?.count??0)).fill(null);
}

function manifestRoll(seat, canRoll) {
  const player = state.players[seat];
  if (heroId(state,seat)!==psylocke.id) return '';
  const unrolled = state.attempts===0 && canRoll;
  if (!unrolled && !player.manifestReady) return '';
  return manifestRollTray(unrolled ? undefined : player.manifestDie);
}

function manifestDieFace(value, label = `Manifest die · ${value}`) {
  return {label,picture:`<img src="${art.manifestDice[value-1]}" alt="${label}">`};
}

function manifestRollTray(value, rerolled = false) {
  const die = value ? `<span class="die${rerolled?' rerolled':''}">${manifestDieFace(value,
    `Manifest die ${rerolled?'rerolled':'rolled'} ${value}`).picture}${rerolled?rerollBadge:''}</span>` : blankDie;
  return `<div class="manifest-roll" role="group" aria-label="${value?'Manifest die':'Unrolled Manifest die'}">
    ${die}<span>Manifest die</span>
  </div>`;
}

function abilityRequirement(ability) {
  if (ability.straight) {
    const length = ability.straight;
    const label = {4:'Small straight', 5:'Large straight', 6:'Six-number straight'}[length] ?? `${length}-number straight`;
    const ranges = Array.from({length: 7 - length}, (_, index) => `${index + 1}–${index + length}`);
    return `${label} (${ranges.length > 1 ? ranges.slice(0, -1).join(', ') + ' or ' + ranges.at(-1) : ranges[0]})`;
  }
  return Object.entries(ability.symbols??{}).map(([symbol, count]) => `${count} × ${symbol}`).join(' + ');
}

function abilityRollRequirement(ability) {
  // Some abilities have several qualifying symbol counts printed above the effect.
  const separator=ability.text?.indexOf(' · ') ?? -1;
  const prefix=separator<0?'':ability.text.slice(0,separator);
  return /^\d+(?:\+|\s*(?:[–/]\s*|or\s+)\d)/.test(prefix)?prefix:abilityRequirement(ability);
}

function defenceKinds(seat,view=state) {
  return heroRoster[heroId(view,seat)].defenceKinds ?? ['defence'];
}

// Bounds as percentages of each full board scan, in roster order.
const defenceBoardBounds = [
  [84, 71, 98, 75],
  [84, 73, 99, 85],
  [84, 73, 99, 81],
  [84, 73, 99, 81],
  [84, 73, 99, 80], // 5
  [84, 72, 99, 83],
  [84, 73, 99, 87],
  [84, 72, 99, 80],
  [81, 69, 94, 84],
  [84, 70, 99, 77], // 10
  [84, 70, 99, 81],
  [84, 71, 99, 80],
  [81, 69, 94, 84],
  [84, 70, 98, 88],
  [84, 71, 98, 83], // 15
  [84, 71, 99, 83],
  [84, 71, 99, 87],
  [85, 72, 99, 80],
  [84, 72, 99, 80],
  [84, 72, 99, 82], // 20
  [84, 72, 99, 85],
  [84, 72, 99, 81],
  [84, 70, 99, 85],
  [84, 72, 99, 82],
  [84, 73, 98, 76], // 25
  [84, 71, 99, 85],
  [84, 72, 99, 82],
  [84, 72, 99, 82],
  [84, 71, 99, 81],
  [84, 71, 99, 84], // 30
  [84, 72, 99, 83],
  [84, 71, 99, 84],
  [84, 72, 98, 81],
  [84, 72, 99, 81],
  [84, 72, 99, 88], // 35
  [84, 70, 98, 85],
  [84, 73, 99, 82],
  [81, 70, 94, 82],
  [84, 71, 98, 82],
  [84, 71, 99, 79], // 40
  [85, 73, 98, 77],
  [84, 71, 99, 82],
  [84, 72, 99, 82],
  [84, 71, 98, 80],
  [83, 72, 99, 83], // 45
];
const alternateDefenceBounds = {
  shadowDefence:[85,33,99,48],
  counterpunch:[68,73,82,77],
  werewolf:[84,71,99,83]
};
// A few upgrades have printed effects further down the card.
const defenceUpgradeBottom = {
  5:{28:70}, 6:{26:68}, 7:{26:68}, 10:{28:73}, 12:{19:71},
  15:{27:69}, 16:{25:74}, 25:{25:69}, 29:{26:87}, 32:{24:75}, 34:{24:72}
};

function abilityScan(name,bounds,scale,source) {
  const [left, top, right, bottom] = bounds;
  const width = right - left, height = bottom - top;
  return `<span class="ability-scan" style="aspect-ratio:${width * scale}/${height}">
    <img ${source} alt="Printed ${name} effects"
      style="width:${10000 / width}%;height:${10000 / height}%;left:${-100 * left / width}%;top:${-100 * top / height}%">
    </span>`;
}

function printedAbility(seat, name, bounds, card) {
  const fromCard = Number.isInteger(card);
  const source = `data-ability-scan data-seat="${seat}" data-card="${card ?? ''}"`;
  const scan = abilityScan(name,bounds,fromCard ? .635 : 1.64,source);
  return fromCard
    ? previewCard(state,seat,card,scan)
    : button('inspect-board',scan,`data-index="${seat}" aria-label="View ${name} on ${names[seat]}’s board" aria-haspopup="dialog"`);
}

function printedDefence(seat, kind, name) {
  const hero = heroId(state,seat), player = state.players[seat], upgrade = player.upgrades?.[kind];
  const bounds = Number.isInteger(upgrade) ? [9, 26, 93, defenceUpgradeBottom[hero]?.[upgrade] ?? 65]
    : alternateDefenceBounds[player.werewolf ? 'werewolf' : kind] ?? defenceBoardBounds[hero];
  return printedAbility(seat,name,bounds,upgrade);
}

const cardEffectBounds = [6, 52, 96, 98];

const tokenRollActions = {
  flight:'flight', spendAgility:'agility', spendSkyward:'skyward', rerollSkyward:'skyward',
  spendDonut:'donut', spendEggNog:'eggNog', spendCosmicRay:'cosmicRay',
  spendChargedGem:'chargedGem', evade:'evasive', evadeReturn:'evasive', evadeUpkeep:'evasive', evadeSide:'evasive',
  smoke:'smoke', ninjutsu:'ninjutsu', spendSneak:'sneak', mesmerize:'mesmerize', rerollMesmerized:'mesmerize',
  backStrike:'backStrike', spendReload:'reload', rerollReload:'reload', spendGuardBreak:'guardBreak',
  rollUndead:'undead', rerollUndead:'undead',
  spendGrim:'grim', wellspring:'wellspring', widowBombRoll:'timeBomb', rollPhoenixBurn:'phoenixBurn',
  clearNanites:'nanite', rollTrickBag:'bagOfTricks', rollNevermore:'nevermore', rollPrey:'prey',
  seedling:'seedling', spendCheer:'cheer', spendSupport:'support', spendInfiltration:'infiltration',
  spendAcuity:'acuity', spendTactical:'tactical', spiderSenseReroll:'invisibility', nyraReroll:'nyra',
};

function tokenRollForAction(view, action, seat) {
  if (action?.type === 'passResponse') action = view.response?.action;
  const type = action?.type;
  if (!type) return null;
  const token = type === 'artificerAction' && action.status === 'heal' ||
    type === 'chooseFreeBot' && action.status === 'healbot' ? 'healbot'
    : type === 'effectRetry' && view.pending?.tempestChi ? 'chi'
    : type === 'spendFeather' && action.status==='reroll' ? 'nevermore' : tokenRollActions[type];
  if (!token) return null;
  const roller = seat ?? action.effectSeat ?? cardActor(view);
  const holder = {evade:1-view.active, evadeReturn:view.active,
    rollPrey:1-view.active, rollNevermore:view.active, rollPhoenixBurn:view.jeanBurnRoll?.seat,
    rerollSkyward:view.rogueRoll?.seat, rerollReload:view.gunReload?.seat,
    rerollMesmerized:view.mesmerizeRoll?.seat, spendFeather:action.target}[type] ?? roller;
  return {token, seat:holder, bombId:token==='timeBomb'?action.index:undefined};
}

function currentTokenRoll(view, allowed = {}) {
  const {active, stage} = view;
  if (view.retry || view.cardRoll?.id != null) return null;
  if (view.cardRoll) return {token:'wellspring', seat:view.cardRoll.seat};
  // Mesmerize interrupts another player's roll, which remains pending underneath it.
  if (view.mesmerizeRoll) return {token:'mesmerize',seat:view.mesmerizeRoll.seat};
  if (view.seraphRoll) {
    const {kind, seat} = view.seraphRoll;
    return {token:kind==='blinding'?'blindingLight':'flight', seat};
  }
  if (view.artRoll && view.artRoll.kind !== 'scrap') {
    return {token:view.artRoll.kind==='nanites'?'nanite':'healbot', seat:view.artRoll.seat};
  }
  if (view.rogueRoll) return {token:view.rogueRoll.kind, seat:view.rogueRoll.seat};
  if (view.lokiBag?.kind === 'roll' && !view.lokiBag.outwit || allowed.rollTrickBag) {
    return {token:'bagOfTricks', seat:view.lokiBag?.seat ?? active};
  }
  if (view.widowBombRoll || allowed.widowBombRoll) {
    const remaining = pendingTimeBombs(view);
    return {token:'timeBomb', seat:active, bombId:view.widowBombRoll?.id ??
      (remaining.length===1 ? remaining[0].id : undefined)};
  }
  if (view.preyRoll || stage==='prey' && allowed.rollPrey) return {token:'prey', seat:1-active};
  if (view.bleedRoll) return {token:'bleed', seat:active};
  if (view.nevermoreRoll || allowed.rollNevermore) return {token:'nevermore', seat:active};
  if (stage==='evasion') return {token:view.evasionToken??'evasive', seat:view.evasionSeat??1-active};

  const roll = [
    ['deadpoolDonutRoll','donut'], ['santaNogRoll','eggNog'], ['alphaRoll','alpha'],
    ['jeanBurnRoll','phoenixBurn'], ['cosmicRayRoll','cosmicRay'], ['widowAgility','agility'],
    ['sunGemRoll','chargedGem'], ['guardBreakRoll','guardBreak'],
    ['woundRoll','wound'], ['gunReload','reload'], ['samuraiRoll','backStrike'], ['horseRoll','grim'],
    ['undeadRoll','undead']
  ].find(([key]) => view[key]);
  if (roll) {
    const [key,token] = roll;
    const result = view[key];
    return {token, seat:result.target ?? result.seat ?? active, locked:result.locked};
  }
  const token = {blind:'blind', pirateKegRoll:'powderKeg', sneakRoll:'sneak',
    ninjutsuRoll:'ninjutsu', ninjutsuChoice:'ninjutsu'}[stage];
  return token ? {token, seat:active} : null;
}

const tokenRollLabel = token => ({healbot:'Heal Bot',undead:'Undead'}[token] ?? statusLabel(token));

function pendingTimeBombs(view) {
  return (view.players[view.active].timeBombTimers??[]).filter(bomb=>!(view.widowBombChecked??[]).includes(bomb.id));
}

function undeadRollReference() {
  const scan = abilityScan('Undead',[2.1,18.5,47.7,31.7],1361/1247,`src="${art.undeadLeaflet}"`);
  return `<div class="ability-reference" role="group" aria-label="Undead ability effects"><div>
    <div>${abilityName('Activating Undead','strong')}</div>
    <p>Roll one die for each Undead activated. For every Bones rolled, remove one Undead of your choice.</p>
    ${button('inspect-undead',scan,`aria-label="View the Undead reference" aria-haspopup="dialog"`)}
  </div></div>`;
}

const nevermoreOutcomes = [
  'That opponent gains Hex.',
  'The Raveness may activate Nevermore two times.',
  'The Raveness may activate Nevermore.',
  'That opponent discards 1 card of their choice.',
  'That opponent loses 1 CP. The Raveness gains 1 CP.',
  'Reduce Nevermore’s dial to 0. Then return Nevermore to the Raveness.'
];

function nevermoreRollReference() {
  const owner = state.nevermoreRoll?.owner ?? nevermoreOwner(state);
  return `<div class="ability-reference" role="group" aria-label="Nevermore Die Roll effects"><div>
    <div>${tokenChoiceLabel(state,{key:'nevermore',label:abilityName('Nevermore Die Roll','strong')},owner)}<small>1 die</small></div>
    <ol class="nevermore-outcomes">${nevermoreOutcomes.map(text=>`<li>${text}</li>`).join('')}</ol>
    ${button('inspect-leaflet','View leaflet',`data-index="${owner}" aria-label="View Nevermore on ${names[owner]}’s leaflet" aria-haspopup="dialog"`)}
  </div></div>`;
}

function tokenRollReference(source, heading) {
  if (!source) return '';
  const {token, seat, bombId, locked} = source;
  if (token==='undead') return undeadRollReference();
  if (token==='nevermore') return nevermoreRollReference();
  const label = tokenRollLabel(token);
  const note = token==='healbot'?botNotes.healbot:token==='nyra'?'Nyra takes 1 damage to reroll a die.':statusNotes[token];
  const restriction = token==='cosmicRay' && locked ? ' These Ultimate dice cannot be altered.' : '';
  const elude = token==='agility' && heroId(state,seat)===blackWidow.id
    ? ' During the Roll Phase, you may play Elude! on a 5 or 6 before resolving the roll.' : '';
  const icon = token==='healbot'?botIcon('healbot',state.players[seat].bots?.healbot??1)
    : token==='nyra'?nyraIcon(state.players[seat].nyra?.downed??false):tokenImage(state,seat,token,bombId) ||
      (token==='timeBomb' && art.timeBomb ? `<img src="${art.timeBomb}" alt="">` : '');
  return `<div class="token-roll-reference" role="group" aria-label="${label} token effect">
    <span class="large-token-icon">${tokenSymbol(label,icon)}</span>
    <div>${heading===label?'':`<strong>${label}</strong>`}${note?`<p>${note}${restriction}${elude}</p>`:''}</div>
  </div>`;
}

function cardRollReference(source, heading, crop) {
  if (!Number.isInteger(source?.id)) return '';
  const {seat,id} = source;
  const {name} = seatCard(state,seat,id);
  const bounds = crop ?? (heroId(state,seat)===wolverine.id && [27,28,29].includes(id)
    ? [6,74,96,98] : cardEffectBounds);
  return `<div class="ability-reference" role="group" aria-label="Card roll effects"><div>
    ${heading===name?'':`<div><strong>${name}</strong></div>`}
    ${printedAbility(seat,name,bounds,id)}
  </div></div>`;
}

function scrapCollectorRollReference(heading, action) {
  const scrap = state.artRoll?.kind==='scrap' ? state.artRoll : null;
  if (!scrap && action?.type!=='collectSynth') return '';
  const seat = scrap?.seat ?? state.active;
  const id = state.players[seat].upgrades?.['Scrap Collector'];
  return cardRollReference({seat,id},heading,[10,17,94,43]);
}

function alchemistLabReference(seat, heading) {
  const upgrade = state.players[seat].upgrades?.['The Lab'];
  const name = upgrade ? seatCard(state,seat,upgrade).name : 'The Lab';
  const bounds = upgrade ? [11,18,95,59] : [1.7,70,14.2,80.3];
  return `<div class="ability-reference" role="group" aria-label="${name} effects"><div>
    ${heading===name?'':`<div>${abilityName(name,'strong')}</div>`}
    ${printedAbility(seat,name,bounds,upgrade)}
  </div></div>`;
}

function gambitAceForRoll(view) {
  const roll = view?.gambitRoll;
  const ace = {heartRoll:'heart',clubRoll:'club'}[roll?.kind];
  return ace ? {ace, seat:roll.seat} : null;
}

function aceRollReference(source, heading) {
  if (!source) return '';
  const {ace, seat} = source;
  const index = gambit.suits.indexOf(ace);
  const name = `${statusLabel(ace)} Ace`;
  const bounds = ace==='heart' ? [14,71,86,96] : [8,69,92,99];
  const scan = abilityScan(name,bounds,508/796,`src="${art.gambitAces[index]}"`);
  return `<div class="ability-reference" role="group" aria-label="${name} effects"><div>
    <div>${heading?.startsWith(name)?'':abilityName(name,'strong')}<small>1 die</small></div>
    ${button('inspect-ace',scan,`data-index="${index}" data-seat="${seat}" aria-label="View ${name}" aria-haspopup="dialog"`)}
  </div></div>`;
}

function defenceReference() {
  const {stage, gunContest, pending} = state;
  const choosing = stage === 'defence';
  const opposed = gunContest?.kind === 'duel' && stage === 'gunContest';
  if (choosing ? pending?.parlayBlocked || shadowAvoids(state) : stage !== 'defenceResponse' && !opposed) return '';
  const seat = 1 - state.active;
  const player = state.players[seat];
  const hero = heroRoster[heroId(state,seat)];
  const options = defenceKinds(seat);
  const kinds = choosing && !selectedDefence ? options
    : [choosing ? selectedDefence : state.defenceKind ?? options[0]];
  return `<div class="ability-reference" role="group" aria-label="Defensive ability effects">${kinds.map(kind=>{
    const count = hero.defenceDiceCount(player,kind);
    const dice = hero.id===gunslinger.id ? '1 die each' : count===1 ? '1 die' : `${count} dice`;
    const name = defenceName(state,seat,kind);
    const potions = hero.id===alchemist.id ? potionAbilityIcons(seat,'defence') : '';
    return `<div><div>${abilityName(name,'strong')}<small>${dice}</small>${potions}</div>
      ${printedDefence(seat,kind,name)}</div>`;
  }).join('')}</div>`;
}

function highStakesReference(seat, count) {
  return `<div class="ability-reference" role="group" aria-label="High Stakes ability effects"><div>
    <div>${abilityName('High Stakes','strong')}<small>${count ? `${count} dice` : '2 or 5 dice'}</small></div>
    ${printedAbility(seat,'High Stakes',[2.6,68,15.8,87.5])}
  </div></div>`;
}

// Crop the printed effects from the same board images used by the board viewer.
const effectBoardBounds = {
  Overpower:[18,70,34,81],
  'Exploding Arrow':[18,71,32,86],
  Pyroblast:[2,71,16,86],
  'Shadow Dance':[68,32,82,45],
  'Combo Strike':[2,71,16,90],
  'Tempest Rush':[18,71,33,84],
  'Righteous Combat':[2,70,16,82],
  'Holy Light':[68,70,82,85],
  'Walk the Line':[18,30,32,40],
  'Death Blossom':[2,70,16,82],
  'Call of the Wild':[68,72,82,84],
  'X Marks the Spot':[20,32,34,43],
  'Dread Mark':[20,32,34,44],
  'Spanner Strike':[2,24,16,48],
  'Holy Smite':[18,68,33,84],
  Triumphant:[68,29,82,44],
  Rend:[18,69,33,83],
  Possess:[68,30,82,39],
  Showdown:[66,32,79,44],
  Masamune:[68,70,82,85],
  Profiteer:[2,69,16,87],
  Savage:[18,30,33,43],
  'Spectral Assault':[68,69,83,89],
  Harvest:[2,70,16,89],
  'Corpse Explosion':[18,70,33,89],
  'Full Moon':[68,71,82,83],
  'Jaws of the Wolf':[85,28,98,40],
  'Murder of Crows':[2,71,17,83],
  Maul:[18,69,33,80],
  'Forest’s Answer':[68,72,83,86],
  'En Garde':[68,70,83,78],
  Furnace:[18,29,33,37],
  'Scorching Staff':[2,69,16,84],
  'Triple Threat':[68,70,82,83],
  Vengeance:[68,70,82,85],
  'Barrel Roll':[2,70,16,82],
  'Aurora Wave':[18,69,33,80],
  'Astral Incursion':[18,71,33,84],
  'Kneel to Me':[68,71,82,85],
  Jinx:[2,69,16,86],
  'Mind Blast':[18,69,33,84],
  'Spider-Reflexes':[18,70,33,81],
  Odinforce:[1,69,17,85],
  'Chain Lightning':[18,69,33,87],
  'Ice to Meet You':[18,29,33,48],
  'Psychic Multiplier':[18,29,33,41],
  Leach:[21,69,34,89],
  'Light It Up':[18,30,33,45],
  'Opposites Attract':[18,69,33,85],
  Hunter:[18,70,33,80],
  'Severe Threat':[68,70,82,83],
  Rotter:[18,69,33,85],
  'Strong Arm':[18,29,33,45],
  'Tidal Blow':[18,70,33,85],
  'Fireside Chat':[2,69,16,85],
  'Naughty or Nice':[18,69,33,88],
  Besmirched:[18,71,33,85],
};

// Percentages of the card's height. For Savage Maul and Disentomb, show the effects they activate.
const effectUpgradeRows = {
  'Overpower II':[24,54],
  'Exploding Arrow II':[24,64], 'Exploding Arrow III':[24,64],
  'Pyroblast II':[26,63], 'Pyroblast III':[26,69],
  'Shadow Dance II':[24,59],
  'Combo Strike II':[26,72], 'Tempest Rush II':[25,71],
  'Righteous Combat II':[25,57], 'Righteous Combat III':[25,56], 'Holy Light II':[24,63],
  'Death Blossom II':[25,74], 'Walk the Line II':[25,52], 'Tip of the Blade':[85,100], 'Poison Blade II':[27,63],
  'Call of the Wild II':[27,56],
  'Spanner Strike II':[11,73],
  'Triumphant II':[28,65], 'Holy Smite II':[23,54],
  'Rend II':[23,58],
  'Showdown II':[26,58], 'Showdown III':[26,58],
  'Masamune II':[27,58],
  'Profiteer II':[24,70],
  'Savage II':[25,60],
  'Spectral Assault II':[23,66],
  'Harvest II':[20,68], 'Corpse Explosion II':[21,64], Disentomb:[21,64],
  'Murder of Crows II':[24,61],
  'Maul II':[24,53], 'Savage Maul':[24,53],
  'Scorching Staff II':[21,61],
  'Triple Threat II':[24,58],
  'Vengeance II':[27,62],
  'Aurora Wave II':[23,57],
  'Kneel to Me II':[28,64],
  'Jinx II':[24,66], 'Mind Blast II':[24,61],
  'Chain Lightning II':[25,68], 'Odinforce II':[23,76],
  'Bo Staff Mastery':[79,99],
  'Light It Up II':[24,71], 'Opposites Attract II':[24,65],
  'Severe Threat II':[24,65],
  'Rotter II':[24,67],
  'Tidal Blow II':[23,62],
  'Naughty or Nice II':[24,76],
  'Besmirched Dos':[28,66],
};

const abilityEffectStages = new Set([
  'effect', 'effectResponse', 'artSpanner', 'santaTarget', 'santaRoll',
  'mysticStrongTarget', 'mysticContest', 'scarletJinx'
]);

function effectAbilityReference(heading) {
  const {active:seat, stage, pending, gunContest, cardRoll} = state;
  if (!pending?.name || cardRoll) return '';
  const rolling = abilityEffectStages.has(stage) ||
    stage==='scarletAbility' && pending.effect==='scarletJinx' && !!pending.scarletJinxDisplay ||
    stage==='targeting' && (pending.showdown || pending.effect==='paleJaws') ||
    stage==='gunContest' && gunContest?.kind==='showdown' ||
    stage==='necroChoice' && pending.explosion;
  if (!rolling) return '';

  const name = pending.name;
  const upgrades = Object.values(state.players[seat].upgrades ?? {});
  const upgrade = upgrades.find(id => {
    const card = seatCard(state,seat,id);
    return card.name === name || card.extra?.name === name;
  });
  const bounds = upgrade ? [8, effectUpgradeRows[name]?.[0] ?? 8, 95, effectUpgradeRows[name]?.[1] ?? 98]
    : effectBoardBounds[name];
  if (!bounds) return '';
  const showTitle = heading !== name && heading !== abilityName(name);
  return `<div class="ability-reference" role="group" aria-label="Rolled ability effects"><div>
    ${showTitle ? `<div>${abilityName(name,'strong')}</div>` : ''}
    ${printedAbility(seat,name,bounds,upgrade)}</div></div>`;
}

function potionSlotName(seat, slot, abilities=abilitiesFor(state,seat)) {
  if (slot==='defence') return defenceName(state,seat);
  const ability=abilities.find(ability=>(ability.upgradeSlot??ability.name)===slot);
  return ability?.label??ability?.name??slot;
}

function potionGroups(attached) {
  if (!attached.length) return [];
  return alchemist.types.map(key=>({key,potions:attached.filter(potion=>potion.key===key)}))
    .filter(({potions})=>potions.length);
}

function potionLocationLabel(seat,{key,slot},count=1) {
  return `${statusLabel(key)}${count>1?` ×${count}`:''} · ${potionSlotName(seat,slot)}`;
}

// Keep the original legal choice indices while grouping interchangeable tokens.
function potionChoiceGroups(seat,choices) {
  const tokens=new Map(alchemist.tokens(state,seat).map(token=>[token.id,token]));
  const groups=new Map();
  for (const [index,choice] of choices.entries()) {
    const potion=tokens.get(choice?.tokenId);
    if (!potion) continue;
    const key=`${potion.slot}:${potion.key}`;
    if (!groups.has(key)) groups.set(key,{potion,ids:new Set(),options:[]});
    const group=groups.get(key);
    group.ids.add(potion.id);
    group.options.push({choice,index,potion});
  }
  return Array.from(groups.values(),group=>({...group,ids:[...group.ids]}));
}

function potionSpendRows(seat) {
  const groups=potionChoiceGroups(seat,alchemist.spendChoices(state,seat));
  const tokens=alchemist.tokens(state,seat);
  return alchemist.types.flatMap(key=>{
    const controls=groups.filter(({potion})=>potion.key===key).map(({potion,ids,options})=>{
      const effects=new Map();
      for (const {choice,index,potion:source} of options) {
        const removal=choice.status && tokens.find(token=>token.id===choice.removeId && token.key===choice.status);
        const effect=JSON.stringify([choice.effect,choice.target,choice.status,removal?.slot??choice.removeId]);
        if (effects.has(effect)) continue;
        const prefix=`Spend ${alchemist.tokenLabel(source)} · `;
        let label=choice.label.slice(prefix.length);
        if (removal) label=label.replace(alchemist.tokenLabel(removal),potionLocationLabel(seat,removal));
        effects.set(effect,button('spendPotion',`Spend 1 · ${label}`,`data-choice="${index}"`,seat));
      }
      const buttons=[...effects.values()];
      return `<fieldset class="effect-amount"><legend>${potionSlotName(seat,potion.slot)} · ${ids.length} available</legend>
        <div class="effect-choices">${key==='toxification'?playerPair(buttons):buttons.join('')}</div></fieldset>`;
    });
    return controls.length?[effectChoiceRow(key,statusLabel(key),controls,'decision',key,true)]:[];
  });
}

function potionAbilityIcons(seat,slot) {
  const groups = potionGroups(alchemist.tokens(state,seat).filter(potion=>potion.slot===slot));
  return groups.length ? `<span class="ability-potions">${groups.map(({key,potions})=>{
    const count = potions.length>1 ? `<small aria-hidden="true">${potions.length}</small>` : '';
    const label = statusLabel(key)+(count?` ×${potions.length}`:'');
    return `<span role="img" aria-label="${label}" title="${label}">${tokenImage(state,seat,key)}${count}</span>`;
  }).join('')}</span>` : '';
}

function attachedPotions(seat) {
  const potions=alchemist.tokens(state,seat);
  const abilities=abilitiesFor(state,seat);
  const capacities=alchemist.slots(state.players[seat]);
  const slots=Object.entries(capacities).filter(([,capacity])=>capacity>0);
  const legacy=potions.filter(potion=>!capacities[potion.slot]);
  return `<details class="board-upgrades" data-disclosure="potions-${seat}">
    <summary>Attached Potions (${potions.length})</summary>
    <div class="potion-inventory">${slots.map(([slot,capacity])=>{
      const attached=potions.filter(potion=>potion.slot===slot);
      return `<div>${abilityName(potionSlotName(seat,slot,abilities),'strong')} · ${attached.length}/${capacity} slots
        ${attached.length?`<ul>${attached.map(potion=>`<li>${tokenChoiceLabel(state,{
          key:potion.key,label:`Slot ${potion.index+1} · ${statusLabel(potion.key)}`
        },seat)}</li>`).join('')}</ul>`:'<small>Empty</small>'}</div>`;
    }).join('')}${legacy.map(potion=>tokenChoiceLabel(state,{key:potion.key,label:alchemist.tokenLabel(potion)},seat)).join('')}</div></details>`;
}

const potionLeafletText = {
  punchify: 'May only be Attached to an Offensive Ability. When spent, add 2 dmg to your Attack. Attack Modifier.',
  bolsterate: 'May only be Attached to a Defensive Ability. When spent, prevent 2 incoming dmg.',
  cleansitude: 'May be Attached to any Ability. When spent, the Alchemist chooses one: Remove 1 status effect from yourself or Heal 1.',
  toxification: 'May be Attached to any Ability. When spent, inflict Poison on a chosen player.'
};

function potionAttachmentChoices(seat, choices) {
  const eligible=choices.map((choice,index)=>({...choice,choiceIndex:index})).filter(choice=>choice.key===selectedPotion);
  if (!eligible.length) {
    return `<div class="potion-picker" role="group" aria-label="Potion types">${alchemist.types.map(key=>{
      const available=choices.some(choice=>choice.key===key);
      return button('select-potion',`${tokenChoiceLabel(state,{key,label:`<strong>${statusLabel(key)}</strong>`},seat)}
        <small>Limit ${alchemist.limits[key]} · ${potionLeafletText[key]}</small>
        ${available?'':'<small>Unavailable for this attachment</small>'}`,
        `class="potion-type" data-status="${key}" ${available?'':'disabled'}`);
    }).join('')}</div>`;
  }
  const capacities=alchemist.slots(state.players[seat]);
  const occupiedAtStart=state.alchemistStart?.seat===seat ? state.alchemistStart.occupied : [];
  const previouslyOccupied=({slot,index})=>occupiedAtStart.some(old=>old.slot===slot&&old.index===index);
  return `<div class="potion-picker" role="group" aria-label="Potion attachment">
    <strong>${tokenChoiceLabel(state,{key:selectedPotion,label:statusLabel(selectedPotion)},seat)}</strong>
    ${abilityTargetPicker(seat,Object.keys(capacities),(ability,_,slot)=>{
      const positions=eligible.filter(choice=>choice.slot===slot);
      // Filling a slot that was open at the start of the Roll Phase preserves immediate spend eligibility.
      const choice=positions.find(position=>!previouslyOccupied(position))??positions[0];
      const attached=alchemist.tokens(state,seat).filter(potion=>potion.slot===slot);
      const occupied=new Set(attached.filter(potion=>potion.index>=0&&potion.index<capacities[slot]).map(potion=>potion.index));
      const remaining=capacities[slot]-occupied.size;
      return abilityTargetButton('alchemistChoice',ability,choice?`data-choice="${choice.choiceIndex}"`:'disabled',
        `${remaining}/${capacities[slot]} remaining`,potionAbilityIcons(seat,slot));
    },Object.keys(capacities).filter(slot=>capacities[slot]===0))}
    ${button('back-to-potions','Choose a different Potion','class="potion-back"')}
  </div>`;
}

// The slots follow offencePanelPositions for each board side. The renderer
// reads down each column while preserving abilitiesFor and saved indices.
const passivePanel = name=>({name,kind:'passive'});
const offenceBoardLayouts = [
  [['Smack','Sturdy Blow','Fortitude','Overpower'],['Mighty Blow','Reckless','Crit Bash']], // Barbarian
  [['Longbow','Demising Shot','Covered Shot','Exploding Arrow'],['Entangling Shot','Blinding Shot','Eclipse']], // Moon Elf
  [['Fireball','Burning Soul','Pyroblast','Combustion'],['Hot Streak','Ignite','Meteorite']], // Pyromancer
  [['Dagger Strike','Shifty Strike','Pickpocket','Insidious Strike'],['Shadow Dance','Carducopia','shadowDefence']], // Shadow Thief
  [['Fist Strike','Meditate','Combo Strike','Tempest Rush'],['Fist of Harmony','Fist of Tranquility','Lotus Strike']], // Monk
  [[passivePanel('Tithe'),'Retaliate','Righteous Combat','Mighty Prayer'],['Holy Attack','Holy Light','Righteous Prayer']], // Paladin
  [['Slash','Walk the Line','Death Blossom','Smoke Screen'],['Poison Blade','Shadow Fang','Shadewalk']], // Ninja
  [['Splinter','Tend',passivePanel('Fertilize'),'Overgrowth'],['Vengeful Vines','Call of the Wild','Nature’s Grasp']], // Treant
  [['Cutlass Strike','X Marks the Spot',passivePanel('Cursed'),'Walk the Plank'],['Light the Fuse','Shiver Me Timbers','Black Spot']], // Cursed Pirate
  [['Spanner Strike','Schematics',passivePanel('Scrap Collector'),'Eureka'],['Jolt','Zapppp!','Overclock']], // Artificer
  [['Holy Blade','Glorious','Purify','Holy Smite'],['Triumphant','Archangel’s Will','Highest Power']], // Seraph
  [['Gouge','Glamour','Sanguimancy','Rend'],['Possess','Blood Magic','Blood Thirst']], // Vampire Lord
  [['Revolver','Bounty Hunter',passivePanel('Quick Draw'),'Take Cover'],['Showdown','Fan the Hammer','Deadeye']], // Gunslinger
  [['Katana Slice','Wakizashi',passivePanel('Bushido'),'Solemnity'],['Budō','Masamune','Hagakure']], // Samurai
  [['Saber Strike','Carpet Bomb','Profiteer','Strategic Approach'],['Flank','Exploit','Maneuver']], // Tactician
  [['Animalistic','Savage','Resuscitate','Feral Instincts'],['Onslaught','Predatory Advance','Feral']], // Huntress
  [['Cleave','Reap',passivePanel('Headless Mayhem'),'Ride Down'],['Sow Despair','Spectral Assault','Horrify']], // Headless Horseman
  [['Shear','Reanimate','Harvest','Corpse Explosion'],['Blight','Deadman’s Party','Black Shroud']], // Necromancer
  [['Scratch','The Cure',passivePanel('Twilight'),'The Hunt'],['Conflicted','Full Moon','Ensnare']], // Pale Lady
  [['Peck','Fowl Friend','Murder of Crows','Raven Sight'],['Craven','Beguile','Chamber']], // Raveness
  [['Ferocity','Wild Realignment','Nature’s Cure','Maul'],['Forest’s Call','Forest’s Answer','Protect the Forest']], // Druid
  [['Blade Flurry','Feint Attack',passivePanel('Reposition'),'Balestra'],['Strike','En Garde','Bladestorm']], // Duelist
  [['Pick Axe','Furnace',passivePanel('The Mines'),passivePanel('The Forge')],['Armored Up','A Good Haul','Smelting Time']], // Forgemaster
  [['Light Staff','Ray Absorption','Scorching Staff','Radiant Energy'],['Ray of Light','Sunbeam','Solar Burst']], // Sun Elf
  [['Vibranium Claws','Stealth Strike',passivePanel('Energy Absorption'),'Heart-Shaped Herb'],['Meteoric Punch','Triple Threat','Ancestral Power']], // Black Panther
  [['Baton Strike','Infiltrate',passivePanel('Red Room Training'),'Widow’s Gauntlets'],['Hacked','Vengeance','Grapple']], // Black Widow
  [['Photon Punch','Inner Light','Barrel Roll','Aurora Wave'],['Photonic','Light Torpedo','Supernova']], // Captain Marvel
  [['Augury','Universal Awareness',passivePanel('Book of Vishanti'),'Astral Incursion'],['Mystic Bolts','Binding','Wand of Watoomb']], // Doctor Strange
  [['Mockery','Antics','Confuddle','Vilify'],['Vex','Kneel to Me','Double Take']], // Loki
  [['Hex Bolt','Darkhold','Jinx','Mind Blast'],['Spellcraft','Bewitch','Pure Chaos']], // Scarlet Witch
  [['Punch','C-C-C-Combo','Wall Crawler','Spider-Reflexes'],['Ensnare','counterpunch','Venom Punch']], // Spider-Man
  [['Hammered','Mighty Summon','Odinforce','Chain Lightning'],['Lightning Rod','Thunder Bolt','Bottled Lightning']], // Thor
  [['Hand to Hand','Target Acquired','Teamwork','Never Back Down'],['Regroup','Assault','Strafe']], // Cyclops
  [['Bo Staff','Poker Face',passivePanel('High Stakes'),'Bojutsu'],['Card Shark','Sleight of Hand','Ragin’ Cajun']], // Gambit
  [['Frostbite','Ice to Meet You','Everybody Chill','Cold Treat'],['Thawsome','Hoarfrost','Hail the King']], // Iceman
  [['Mind Attack','Psychic Multiplier',passivePanel('Call of the Phoenix'),'Occlusion'],['Astral Combat','Telekinetic Blast','Firebird']], // Jean Grey
  [['Lunge','Devise',passivePanel('Manifest'),'Parry'],['Stealth','Paralysis','Blade Dance']], // Psylocke
  [['Brawl','Sass',passivePanel('Ionic Drive'),'Leach'],['Absorption','Skybound','Influential']], // Rogue
  [['Lightning Field','Light It Up','Thunderstorm','Opposites Attract'],['Gust','Maelstrom','Blizzard']], // Storm
  [['Adamantium Claws','Regenerate','Healing Factor','Hunter'],['Barrage','Severe Threat','Power Level Nine']], // Wolverine
  [['Transmute','Hermetics',passivePanel('The Lab'),'Potion Overload'],['Diffusion','Chain Reaction','Catalyst']], // Alchemist
  [['Swat','Scavenge','Bad Tidings','Rotter'],['Misbehaving','Rejection','Spoils']], // Krampus
  [['Clobber','Strong Arm','Healing Wind','Tidal Blow'],['Spirit Strike','Tectonic Punch','Ancestral Strength']], // Mystic Brawler
  [['Trim Your Tree','Festivities','Fireside Chat','Naughty or Nice'],['Rosey Cheeks','Reindeer Games','Holly Jolly']], // Santa
  [['Finger Guns','Donut Hole','Knife Fight','Besmirched'],['Taco Truck','Fiesta','Merc With a Mouth']] // Deadpool
];
const cursedOffenceLayout=[['Soul Cutlass','Dread Mark',passivePanel('Cursed'),'Abyssal Walk'],['Thar She Blows','The Shivering','Black Soul']];
const werewolfOffenceLayout=[['Shred','Rip and Tear',passivePanel('Twilight'),'The Hunter'],['Sunder','Full Moon Blitz','Jaws of the Wolf']];
const offencePanelPositions=[
  ['top-left','top-right','bottom-left','bottom-right'],
  ['top-left','bottom-left','top-right','bottom-right']
];

function offenceBoardLayout(view,seat) {
  const player=view.players[seat], hero=heroId(view,seat);
  const layout=hero===cursedPirate.id&&player.cursed?cursedOffenceLayout
    :hero===paleLady.id&&player.werewolf?werewolfOffenceLayout:offenceBoardLayouts[hero];
  const [left,right]=layout??[[],[]];
  const lowerRight=defenceKinds(seat,view).at(-1);
  return [left,[right[0],right[1],right[2],lowerRight]];
}

function offenceBoardGroups(view,seat,abilities) {
  const player=view.players[seat];
  const locations=new Map();
  const sides=offenceBoardLayout(view,seat).map((slots,side)=>slots.map((entry,index)=>{
    const slot=typeof entry==='string'?entry:entry?.name;
    if(!slot)return null;
    const panel={slot,position:offencePanelPositions[side][index],abilities:[]};
    locations.set(slot,panel);
    return panel;
  }));
  // An upgrade can add another selectable ability to the same printed panel.
  const extraSlots=new Map();
  for(const [slot,id] of Object.entries(player.upgrades??{})){
    if(!id||!locations.has(slot))continue;
    const extra=seatCard(view,seat,id).extra;
    if(extra)extraSlots.set(extra.name,slot);
  }
  const ultimate=[],other=[];
  for(const ability of abilities){
    if(ability.type==='ultimate'){ultimate.push(ability);continue;}
    const slot=extraSlots.get(ability.name)??ability.upgradeSlot??ability.name;
    const panel=locations.get(slot);
    if(panel)panel.abilities.push(ability);
    else other.push(ability); // Defensive fallback for future unmapped abilities.
  }
  return {sides:sides.map(side=>side.filter(panel=>panel?.abilities.length)),ultimate,other};
}

function offenceBoardColumns(panels) {
  return ['left','right'].map(column=>panels.filter(panel=>panel.position.endsWith('-'+column))
    .sort((a,b)=>Number(a.position.startsWith('bottom'))-Number(b.position.startsWith('bottom'))));
}

function abilityBoard(seat,abilities,renderAbility,centre='') {
  const {sides,ultimate,other}=offenceBoardGroups(state,seat,abilities);
  const renderPanel=panel=>`<div class="ability-board-panel" data-board-panel="${panel.position}"${panel.abilities.every(a=>a.desktopOnly)?' data-desktop-only':''}>${panel.abilities.map(renderAbility).join('')}</div>`;
  const sideMarkup=sides.map((panels,side)=>panels.length ? `<div class="ability-board-side" data-board-side="${side?'right':'left'}" role="group" aria-label="${side?'Right':'Left'} side of the hero board">
    ${offenceBoardColumns(panels).map(column=>`<div class="ability-board-column">${column.map(renderPanel).join('')}</div>`).join('')}
  </div>` : '').join('');
  return `<div class="abilities">${sideMarkup}
    ${other.length?`<div class="ability-board-other" role="group" aria-label="Additional abilities">${other.map(renderAbility).join('')}</div>`:''}
    ${centre?`<div class="ability-board-centre" data-desktop-only>${centre}</div>`:''}
    ${ultimate.length?`<div class="ability-board-ultimate" role="group" aria-label="Ultimate">${ultimate.map(renderAbility).join('')}</div>`:''}
  </div>`;
}

function abilityTargetPicker(seat,slots,renderTarget,desktopOnly=[]) {
  const abilities=abilitiesFor(state,seat,{includeCovered:true});
  const targets=slots.map((slot,index)=>{
    const matches=abilities.filter(ability=>ability.name===slot || ability.variant && ability.upgradeSlot===slot);
    const defence=slot==='defence';
    const base=matches[0]??{name:slot,label:defence?defenceName(state,seat):slot};
    return {...base,slot,index,desktopOnly:desktopOnly.includes(slot),defence,requirements:matches.map(abilityRollRequirement)};
  });
  return abilityBoard(seat,targets,ability=>renderTarget(ability,ability.index,ability.slot));
}

function abilityTargetButton(action,ability,attrs,detail='',icons='') {
  const name=abilityName(ability.label??ability.name,'strong');
  const requirements=ability.defence
    ? `<small class="ability-requirement" data-narrow-only>Defensive ability</small>
       <small class="ability-effect" data-desktop-only>${passivationEffect}</small>`
    : ability.requirements.map(requirement=>requirement?`<small class="ability-requirement">${requirement}</small>`:'').join('');
  return button(action,`${icons?`<span class="ability-target-heading">${name}${icons}</span>`:name}
    ${requirements}
    ${detail?`<small class="ability-effect">${detail}</small>`:''}`,`class="ability"${ability.defence?' data-ability-kind="defence"':''} ${attrs}`);
}

function spellboundIndicator(seat) {
  return `<span class="spellbound-indicator" role="img" aria-label="Spellbound" title="Spellbound · ${state.players[seat].boundAbilities.length}/${statusCap(state.players[seat],'spellbound')} · this ability cannot be activated">${tokenSymbol('Spellbound',tokenImage(state,seat,'spellbound'))}</span>`;
}

function spellboundPicker(seat,choices) {
  const bound=abilitiesFor(state,seat,{includeCovered:true}).filter(ability=>
    ability.type!=='ultimate'&&loki.blocked(state,seat,ability)).map(loki.key);
  const slots=[...new Set([...choices.map(choice=>choice.key),...bound])];
  return abilityTargetPicker(seat,slots,(ability,_,slot)=>{
    const index=choices.findIndex(choice=>choice.key===slot);
    return index<0?abilityTargetButton('lokiChoose',ability,'data-choice="-1" disabled','',spellboundIndicator(seat))
      :abilityTargetButton('lokiChoose',ability,`data-choice="${index}"`);
  });
}

// Display summaries follow the effects implemented by the match engine. A
// defence upgrade that changes only the dice count shares the base summary.
const passivationEffect='Attach 1 Potion per Crucible, then you may spend Potions attached to Passivation.';
const defenceEffects = {
  'Thick Skin':'Heal 2 per Life.',
  'Thick Skin II':'Heal 2 per Life. On 2 Life, you may prevent one incoming status effect.',
  'Missed Me':'On 2 Foot, halve incoming damage. Deal 1 return damage per pair of Arrows.',
  'Missed Me II':'On 2 Foot, halve incoming damage. Deal 1 return damage per Arrow.',
  'Molten Armor':'Deal 1 return damage per Flame. Gain 1 Fire Mastery per Soul.',
  'Molten Armor II':'Deal 1 return damage per Flame. Gain 1 Fire Mastery per Soul. On Flame + Blaze, inflict Burn.',
  'Molten Armor III':'Deal 1 return damage per Flame or Meteor. Gain 1 Fire Mastery per Soul or Meteor. On Flame + Blaze, inflict Burn.',
  'Shadow Defense':'On 2 Daggers, inflict Poison. On a Shadow, gain Sneak Attack. On 2 Shadows, also gain Shadows.',
  'Counter Strike':'Deal 1 return damage per Dagger. On Dagger + Shadow, inflict Poison.',
  'Counter Strike II':'Deal 2 return damage per Dagger. On Dagger + Shadow, inflict Poison.',
  'Serenity':'Gain 1 Chi per Zen. Deal 1 return damage per Fist.',
  'Serenity III':'Gain 1 Chi per Zen. Deal 1 return damage per Fist. On Zen + Lotus, choose Evasive or Cleanse.',
  'Divine Defense':'On a Sword, deal 1 return damage. Prevent 1 per Helmet and 2 per Heart. Gain 1 CP per Prayer.',
  'Divine Defense II':'Deal 1 return damage per Sword. Prevent 1 per Helmet and 2 per Heart. Gain 1 CP per Prayer.',
  'Divine Defense III':'Deal 1 return damage per Sword. Prevent 1 per Helmet and 2 per Heart. Gain 1 CP per Prayer. On 2 Helmets + Prayer, gain Protect.',
  'Shade Shift':'You may reroll 1 die. On a Ninjato, deal 1 return damage. On a Shuriken, deal 2 return damage. On 2 Masks, gain Smoke.',
  'Shade Shift II':'You may reroll up to 2 dice. Deal 1 return damage per Ninjato. On a Shuriken, deal 2 return damage. On 2 Masks, gain Smoke.',
  'Rooted':'Prevent 1 damage per Branch or Spirit. On 2 Leaves, grow 1 Spirit.',
  'Rooted II':'Prevent 1 damage per Branch or Spirit. On 2 Leaves, grow 1 Spirit. On 2 Spirits, give Wellspring to a chosen player.',
  'Ahoy Matey':'Deal 1 return damage per Cutlass, gain 1 CP per Booty and prevent 2 per Skull. On 2 Cutlasses + Skull, you may gain a Doubloon.',
  'Avast Ye':'Deal 1 return damage per Cutlass, gain 1 CP per Booty and prevent 2 per Skull. On 2 Cutlasses + Skull, inflict a Doubloon.',
  'Ratchet Up':'Gain 1 Synth per Gear. On a Bolt, inflict Nanite.',
  'Ratchet Up II':'Gain 1 Synth per Gear and inflict 1 Nanite per Bolt. On 2 Wrenches, deal 1 return damage.',
  'Angelic Mantle':'Blade deals 2 return damage. Wings prevent 1 damage, Cross prevents 2 and Pendant prevents 3.',
  'Angelic Mantle II':'Blade deals 3 return damage. Wings grant Flight, Cross prevents 2 damage and Pendant prevents 3.',
  'Angelic Mantle III':'You may reroll the die once. Blade deals 3 return damage. Wings grant Flight, Cross prevents 2 damage and Pendant prevents 4.',
  'Immortal Flesh':'On 2 Claws, inflict Bleed. On 2 Gazes, gain Blood Power. Steal 1 Health per Droplet.',
  'Duel':'If you roll higher, choose 3 return damage or halve incoming damage. Otherwise, deal 1 return damage.',
  'Duel II':'If you roll at least as high as the attacker, choose 3 return damage or halve incoming damage. Otherwise, deal 1 return damage.',
  'Stand Tall':'Deal 1 return damage per Katana. Prevent 1 per Kabuto and 2 on a Rising Sun. Gain Shame if neither Kabuto nor Rising Sun appears.',
  'Stand Tall II':'Deal 1 return damage per Katana. Prevent 1 per Kabuto and 2 on a Rising Sun.',
  'Countermeasures':'Deal 1 return damage per pair of Sabers. Prevent 1 per Flag and gain 1 Tactical Advantage per Medal.',
  'Countermeasures III':'Deal 2 return damage per pair of Sabers. Prevent 1 per Flag and gain 1 Tactical Advantage per Medal.',
  'Maternal Bond':'On a Spear, deal 1 return damage. If Nyra is Active, a Claw deals 2 more. Heal Nyra by 1 per Bonded Soul.',
  'Maternal Bond III':'Deal 1 return damage per Spear or Saber Tooth. If Nyra is Active, a Claw deals 2 more. Heal Nyra by 1 per Bonded Soul.',
  'Hallowed Reckoning':'Deal 1 return damage per Axe. Prevent 1 per pair of Horseshoes and gain 1 Dreadful per Scare.',
  'Hallowed Reckoning II':'Deal 1 return damage per Axe. Prevent 1 per pair of Horseshoes and gain 1 Dreadful per Scare. On 2 Scare, gain Grim Pursuit.',
  'Resist Death':'Gain 1 Corpse per Bones. On a Soul, steal 1 Health.',
  'Resist Death II':'Gain 1 Corpse per Bones. Steal 1 Health per Soul.',
  'Refresh':'Heal 1 per Crescent. On a Full Moon, gain a Moon Shard.',
  'Backslash':'Deal 1 return damage per Slash and 2 more on a Full Moon. On a Crescent, inflict Bleed.',
  'Nothing More':'On 2 Talons, deal 2 return damage. On 2 Wings, prevent 2 damage. On 2 Raven Eyes, activate Nevermore.',
  'Nothing More II':'Deal 1 return damage per Talon. On 2 Wings, prevent 2 damage. On 2 Raven Eyes, activate Nevermore.',
  'Thick Hide':player=>player.druidForm==='bear'
    ? 'Deal 1 return damage per Claw. Prevent 1 damage per Paw or Nature.' : 'Deal 1 return damage per Claw.',
  'Retreat':'Deal 1 return damage per pair of Blades. Move back 1 Footwork space per Boot or Pierce.',
  'Retreat II':'Deal 1 return damage per Blade. Move back 1 Footwork space per Boot or Pierce.',
  'Masterwork':'Pick lets you Mine. Forge can double one equipped armour effect. Anvil can double both.',
  'Harness the Light':'Heal 1 per Stave. Increase the Sun Dial by 1 on 2 Charge and by 1 on a Sun Power.',
  'Harness the Light II':'Heal 1 per Stave. Increase the Sun Dial by 1 on a Charge and by 1 per Sun Power. Stave + Charge + Sun Power grants Charged Gem.',
  'Bashenga’s Honor':'Deal 1 return damage per Slash.',
  'Sabotage':'Deal 1 return damage per Batons and prevent 1 per Espionage. On 2 Widows, inflict a Time Bomb.',
  'Energy Refraction':'Deal 1 return damage and prevent 1 per Hala Star. Gain 1 Cosmic Flare per pair of Ascend.',
  'Cloak of Levitation':'Mandala deals 1 return damage, Amulet deals 3, Mantle prevents 2 and Tome grants Premonition.',
  'Tip the Scale':'Scepter inflicts Spellbound. Illusion grants a Bag of Tricks, Lies draws 1 card and Mischief grants Illusion.',
  'Double Trouble':'On 2 of the same symbol: Warp grants Crackle, Chaos grants Probability Manipulation, Spell grants Conjure and Crown deals 4 return damage.',
  'Double Trouble II':'2 Warp grant 1 Crackle and 3 Warp grant 2. On pairs, Chaos grants Probability Manipulation, Spell grants Conjure and Crown deals 4 return damage.',
  'Counterpunch':'Deal 1 return damage per Thwip.',
  'Spider-Sense':'On a Spider, halve incoming damage. If you have Invisibility, you may reroll any number of the dice once.',
  'Thunder Wheel':'Prevent 2 per Worthy. On 2 Hammers, move Mjölnir. On a Thunder, gain Electrokinesis.',
  'Thunder Wheel II':'Prevent 2 per Worthy. Move Mjölnir per pair of Hammers and gain 1 Electrokinesis per Thunder.',
  'Recourse':'Prevent 1 per Pouch. On a Blast, you may choose 3 return damage or prevent 2 more damage.',
  'Recourse II':'Prevent 1 per Pouch and deal 1 return damage per Fist. On a Blast, choose 3 return damage or prevent 2 more. Spend 2 Battle Plan to roll against an undefendable attack.',
  'Creole Crusader':'Deal 1 return damage per Staff. Heart/Diamond heals 2. Super Charge lets you charge any Ace.',
  'Rime':'Ice deals 1 return damage, Frost deals 2 and Slide prevents 2. On 2 matching numbers, store 1 Ice Shard in the Freezer.',
  'Rime II':'Ice deals 1 return damage, Frost deals 2 and Slide prevents 2. On 2 matching numbers, store 2 Ice Shards in the Freezer.',
  'Psionic Shield':player=>'Deal 1 return damage per Astral. Control grants Flame Blast.'+
    (player.darkPhoenix?'':player.upgrades?.defence?' Prevent 2 per Phoenix.':' On a Phoenix, prevent 2 damage.'),
  'Clandestine':'Deal 1 return damage per Blade. Blade + Mind draws 1 card. Blade + Starlight grants Agility.',
  'Clandestine II':'Deal 2 return damage per Blade. Blade + Mind draws 1 card. Blade + Starlight grants Agility.',
  'Duplicate':'Each pair of Touch deals 1 return damage, each pair of Soar prevents 2 and each pair of Ion grants Skyward and Ionic Energy (1).',
  'Tempestuous':'On 3 Wind, gain Tornado. On 2 Rain, prevent 2 damage. On a Cyclone, place Lightning.',
  'Vengeful':'Deal 1 return damage per Claw. On a Mask, gain 1 Rage.',
  'Passivation':passivationEffect,
  'Deviled Eggs':'On 2 Switch, inflict Coal. Horns deal return damage equal to your Rejects in play. Present grants Gift.',
  'Deviled Eggs II':'On 2 Switch, inflict Coal. Horns deal return damage equal to your Rejects in play. Present grants Gift and Jingle heals 1.',
  'Wrassle':'Roll one extra die per Strength of the Sky. Deal 1 return damage per Fist and heal 1 per Spirit. On a Peak, gain a Strength token of your choice.',
  'Egg Noggin’ It':'Gain 1 Egg Nog per Bell. On a Star, gain Cheer.',
  'Mutant Healing':'Heal 1. Deal 1 return damage per Knife. On a Joke, gain Onomatopoeia.',
  'Mutant Healing Dos':'Heal 2. Deal 1 return damage per Knife and gain 1 Onomatopoeia per Joke.'
};

const passiveEffects = {
  'Tithe':'Pay 1 CP to reroll one of your dice or 3 CP to draw 1 card.',
  'Tithe II':'Pay 1 CP to reroll one of your dice or 2 CP to draw 1 card.',
  'Fertilize':'Grow 1 Spirit during your Upkeep.',
  'Cursed':player=>player.cursed
    ? 'Take 4 unpreventable damage during your Upkeep. If an opponent ends their Offensive Roll Phase without attacking, inflict Powder Keg on them.'
    : 'At the end of your turn, remove one of your Doubloons. If you have none to remove, flip to the cursed side.',
  'Scrap Collector':'In Upkeep, gain 1 Synth. Spend 4 Synth to inflict Nanite.',
  'Scrap Collector II':'In Upkeep, roll 1 die. Wrench grants 1 Synth, Gear or Bolt grants 2. Spend 4 Synth to inflict Nanite.',
  'Quick Draw':'Gain Reload during your Upkeep.',
  'Quick Draw II':'Gain Reload during your Upkeep. Each time you spend Reload, you may reroll its die once.',
  'Bushido':'Gain Honor if you start the match. Gain Honor at the end of a turn in which you took one or two Roll Attempts.',
  'Headless Mayhem':'In Upkeep, you may send or retrieve the Haunted Head, or spend 4 Dreadful to retrieve it and deal 3 isolated damage. Sending it gains Dreadful. Gain Grim Pursuit after an Offensive Roll Phase where you dealt no damage.',
  'Twilight':player=>player.werewolf
    ? 'At the end of your turn, remove 1 Moon Shard. Flip back to Pale Lady if you have none left.'
    : 'During your Upkeep, flip to Werewolf if you have 3 Moon Shards.',
  'Reposition':'In Upkeep, move 1 or 2 Footwork spaces forward or back. Moving back grants Guard Break.',
  'The Mines':'In Upkeep, you may Mine the top 3 cards. Reveal 1 Ore to put it on the Forge, or reveal none and gain 1 CP. Once per turn, you may spend 3 CP to draw 1 card.',
  'The Forge':'In your Main Phase, put Ore from your hand on the Forge and use it to craft or upgrade armour. You can also scrap Ore for its effect.',
  'Energy Absorption':'Gain 1 Kinetic Energy after taking damage.',
  'Energy Absorption II':'Gain 1 Kinetic Energy after taking damage. Your Kinetic Energy stack limit is 7.',
  'Red Room Training':'Start with 3 Covert Ops. You may play upgrades during any Roll Phase. With at least 5 upgrades in play, your attacks deal 1 extra damage.',
  'Red Room Training II':'Start with 3 Covert Ops. You may play upgrades during any Roll Phase. With at least 5 upgrades in play, your attacks deal 1 extra damage. Draw 1 card for each later upgrade you play.',
  'Book of Vishanti':'Start with Flames of Faltine prepared. Once per turn in your Main Phase, you may prepare a Spell from your hand.',
  'High Stakes':'In Upkeep, roll 2 or 5 dice. Charge an Ace for each matching suit result or Super Charge. If you roll a 1 with 5 dice, gain no charges and remove 1 existing charge.',
  'Call of the Phoenix':'Begin the match as Jean Grey. Switch between Jean Grey and Dark Phoenix during each later Upkeep.',
  'Manifest':'Roll the Manifest die with your first Offensive Roll Attempt. Once per turn, use it to replace a die or add half its value, rounded up, to attack damage.',
  'Ionic Drive':'When you take 1–6 damage from a non-Ultimate Attack, gain Ionic Energy (1). If you take 7 or more, gain Ionic Energy (2).',
  'The Lab':'In Upkeep, attach 1 Potion. You may remove an attached Potion to reroll one of your dice.',
  'The Lab II':'In Upkeep, roll 1 die. Solution attaches 1 Potion, Composition or Crucible attaches 2. You may remove an attached Potion to reroll one of your dice.',
  'When Druid Form is active':'Gain Regenerate at the end of your turn.',
  'When Bear Form is active':'Thick Hide rolls 4 dice and prevents 1 damage per Paw or Nature.',
  'When Cat Form is active':'Add 2 Attack damage and inflict Wound when you conclude your Offensive Roll Phase with an Attack.',
  'When Jean Grey is active':'Draw 1 card at the start of Main Phase 1. Draw 1 card when you activate an Offensive Ability with three matching numbers.',
  'When Dark Phoenix is active':'Skip your Income Phase. When you activate an Offensive Ability with three matching numbers, add 2 Attack damage or inflict Phoenix Burn.'
};

function abilityReferenceEffect(effects,label,player) {
  const effect=effects[label]??effects[label.replace(/ (?:II|III)$/,'')];
  return typeof effect==='function'?effect(player):effect;
}

function abilityReferencePanels(view,seat) {
  const player=view.players[seat];
  const {upgrades={}}=player;
  const hero=heroRoster[heroId(view,seat)];
  const defences=defenceKinds(seat,view);
  return offenceBoardLayout(view,seat).flat().flatMap(panel=>{
    if (panel?.kind==='passive') {
      const upgrade=upgrades?.[panel.name];
      const label=upgrade?seatCard(view,seat,upgrade).name:panel.name;
      return [{...panel,label,effect:abilityReferenceEffect(passiveEffects,label,player),desktopOnly:true}];
    }
    if (!defences.includes(panel)) return [];
    const label=defenceName(view,seat,panel);
    const dice=hero.defenceDiceCount({...player,upgrades},panel);
    const requirement=hero===gunslinger?'Roll 1 die each':`Roll ${dice} ${dice===1?'die':'dice'}`;
    return [{name:panel,label,kind:'defence',effect:abilityReferenceEffect(defenceEffects,label,player),requirement,desktopOnly:true}];
  });
}

function boardReferencePanel({label,kind,effect,requirement}) {
  return `<div class="ability ability-board-reference" data-ability-kind="${kind}">
    ${abilityName(label,'strong')}${requirement?`<small class="ability-requirement">${requirement}</small>`:''}
    ${effect?`<small class="ability-effect">${effect}</small>`:''}
  </div>`;
}

function offenceAbilities(seat, available = []) {
  const {covered,lightningCharges:charges} = state.players[seat];
  const showPotions = heroId(state,seat)===alchemist.id;
  const selectable = abilitiesFor(state,seat);
  const abilities = covered ? abilitiesFor(state,seat,{includeCovered:true}) : selectable;
  const indices = new Map(selectable.map((ability,i)=>[ability.name,i]));
  const renderAbility = a=>{
    const separator=a.text.indexOf(' · ');
    const requirement=abilityRollRequirement(a);
    const text=separator<0?a.text:a.text.slice(separator+3);
    const effect=text.charAt(0).toUpperCase()+text.slice(1);
    const i = indices.get(a.name);
    const unearthed = i===undefined;
    const spellbound = loki.blocked(state,seat,a);
    const ready = !unearthed && !spellbound && available.includes(a.name);
    const name = abilityName(a.label??a.name,'strong');
    const binding = spellbound ? spellboundIndicator(seat) : '';
    const chargeSlot = a.upgradeSlot??a.name;
    const potions = showPotions ? potionAbilityIcons(seat,chargeSlot) : '';
    const title = unearthed ? `<span class="unearthed-heading">${name}<small>Unearthed</small></span>`
      : charges && storm.slots.includes(chargeSlot)
      ? `<span class="storm-charge-heading">${name}${lightningIndicator(charges[chargeSlot])}</span>`
      : potions ? `<span class="potion-ability-heading">${name}${potions}</span>` : name;
    const action = testToggle.checked ? 'test-ability' : 'declare';
    const attrs = unearthed ? 'disabled' : `data-ability="${i}" ${testToggle.checked
      ? `data-index="${i}" data-test-ready="${ready}"` : ready ? '' : 'disabled'}`;
    return button(action,`${binding?`<span class="spellbound-heading">${title}${binding}</span>`:title}<small class="ability-requirement">${requirement}</small><small class="ability-effect">${effect}</small>`,
      `class="ability" ${attrs}`);
  };
  const hero=heroId(state,seat);
  const form=alternateHeroForm(state,seat)?.name;
  const formPassive=hero===druid.id?`When ${form??'Druid Form'} is active`
    :hero===jeanGrey.id?`When ${form??'Jean Grey'} is active`:'';
  const centre=formPassive?boardReferencePanel({label:formPassive,kind:'passive',effect:passiveEffects[formPassive]}):'';
  return abilityBoard(seat,[...abilities,...abilityReferencePanels(state,seat)],ability=>ability.desktopOnly
    ?boardReferencePanel(ability):renderAbility(ability),centre);
}

function rollResultTray(request) {
  return request.reveal.map(batch => {
    const view = request.next;
    const context = batch.primary ? {...batch, dice: view.dice, held: view.held} : batch;
    return rollDisplay(context, view);
  }).join('');
}

function rollRequestPanel(request) {
  const {setup, owners, initiative, reveal} = request;
  const token = setup ? null : testRoll?.token ?? request.token ?? tokenRollForAction(state,request.action);
  const heading = token ? tokenRollLabel(token.token) : request.description;
  const card = setup ? null : request.card ?? rollCardSource(request.action);
  const construct = isConstructRoll(card);
  const ace = setup ? null : request.ace ?? gambitAceForRoll(request.next);
  const playerNames = setup ? setup.heroes.map((id, seat) =>
    setup.heroes[0] === setup.heroes[1] ? `${HEROES[id].name} (P${seat + 1})` : HEROES[id].name) : names;
  const tied = initiative && initiative[0] === initiative[1];
  const readyToAdvance = initiative || reveal;
  const phase = setup ? 'Match setup' : `Turn ${state.turn} · Roll`;
  const label = readyToAdvance
    ? setup ? tied ? 'Prepare tie-break roll' : 'Start match' : 'Continue'
    : setup ? 'Roll for initiative' : construct ? '<span>Reroll Manifest die</span>' : owners ? 'Roll both dice' : request.count === 1 ? 'Roll die' : 'Roll dice';
  let dice;
  if (setup) dice = initiativeTray(request, playerNames);
  else if (reveal) dice = construct ? manifestRollTray(request.next.players[card.seat].manifestDie,true) : rollResultTray(request);
  else dice = testToggle.checked && !testRoll
    ? testDraftTray(request, {count:request.count, seat:rollTestSeat(request), owners, token, manifestIndex:construct?0:undefined})
    : construct ? manifestRollTray() : blankRoll(request.count, owners);
  return `<section class="arena" aria-label="${readyToAdvance?'Roll result':'Pending roll'}">
    <div class="phase"><span>${phase}</span></div>
    <h2 tabindex="-1" id="action-title">${heading}</h2>
    ${setup ? '' : damageStrip(request.next ?? state)}
    ${tied ? '<p>Tied initiative. Roll again to break the tie.</p>' : ''}
    ${setup ? '' : tokenRollReference(token,heading) || cardRollReference(card,heading) ||
      scrapCollectorRollReference(heading,request.action) || aceRollReference(ace,heading) ||
      (request.rollType==='alchemistUpkeep' ? alchemistLabReference(state.active,heading) : '') ||
      (request.rollType==='gambitHighStakes' ? highStakesReference(state.active,request.count) : '') ||
      defenceReference() + (abilityRollActions.has(request.rollType) || rerollActions.has(request.rollType)
        ? effectAbilityReference(heading) : '')}
    ${testRoll ? testRollControls(testRoll) : dice + button(readyToAdvance ? 'advance-roll' : 'roll-request',label,'class="primary"')}
    ${!testRoll && (canCancelActivation() ? activationCancelButton() :
      request.rollType!=='spendRage' && Number.isInteger(card?.id) ? backToCardHand(card.seat) : '')}
    ${setup ? '' : actionLog() + matchTools(cardActor(state))}
  </section>`;
}

const rerollActions = new Set([
  'rerollDuel', 'rerollSkyward', 'gambitMagicReroll', 'mysticWildReroll','resolveSupportReroll',
  'spiderSenseReroll', 'widowDefenceReroll', 'abilityReroll', 'effectRetry',
  'retryDie', 'extraDefence', 'stormOppReroll', 'rerollUndead', 'rerollReload',
  'rerollMesmerized', 'nyraReroll', 'titheReroll'
]);

// These effects already show both the empty tray and their own resolution controls.
const inlineEffectRolls = new Set([
  'deadpoolLuckyRoll', 'rollTrickBag', 'widowBombRoll', 'rollPrey', 'rollNevermore',
  'rollPhoenixBurn', 'rollUndead'
]);

const abilityRollActions = new Set([
  'rollEffect', 'resolveEffect', 'resolveScarletJinx', 'resolveTarget', 'rollSantaAbility', 'rollMysticContest'
]);

const manualRollActions = new Set([
  'roll', 'defend', 'rollEffect', 'rollMysticContest', 'rollSantaAbility',
  ...inlineEffectRolls,
  ...rerollActions
]);

function offensiveStatusRoll(view) {
  if(view.stage==='blind'||view.seraphRoll?.kind==='blinding')return currentTokenRoll(view);
  if(view.response)return null;
  const token=upcomingTokenRoll(view,'accept');
  // Give an ability-announcement response its own screen and its own dice pool.
  if(!token)return null;
  if(january2027(view))return januaryResponseForAction(view,{type:'accept'}) ? null : token;
  const opponent=1-view.active;
  return view.cards&&!attackLocked(view)&&opponent!==cardActor(view)&&opponent!==inlineEffectSeat(view)&&
    hasEffectResponse(view,opponent) ? null : token;
}

function upcomingTokenRoll(view, type) {
  const seat = view.active;
  const player = view.players[seat];
  if (type==='accept' && view.stage==='announce') {
    const token = player.blind ? 'blind' : player.blindingLight && !view.pending?.ultimate ? 'blindingLight' : null;
    return token ? {token,seat,count:1} : null;
  }
  if (type==='resolveUpkeep' && view.stage==='upkeep') {
    if(january2027(view)){
      const effect=selectedJanuaryUpkeepEffect(view);
      if(effect?.key==='bleed')return {token:'bleed',seat,count:player.bleed};
      if(effect?.key==='powderKeg')return {token:'powderKeg',seat,count:1};
      return null;
    }
    if (player.bleed && !view.bleedChecked) return {token:'bleed',seat,count:player.bleed};
    if (player.holyPresence && !view.holyPresenceChecked) return null;
    if (player.powderKeg && !view.pirateKegChecked) return {token:'powderKeg',seat,count:1};
  }
  return null;
}

function showdownPending(view) {
  return view.stage==='targeting' && !!view.pending?.showdown;
}

// Ransom is a choice about a die in an existing roll, never a new roll pool.
function ransomRollContext(view) {
  const choice = view?.pirateChoice;
  if (choice?.kind!=='ransom') return null;
  const context = rollContext({...view, stage:choice.resume, pirateChoice:null});
  return context?.dice[choice.index] ? context : null;
}

function isJinxResolution(view,type) {
  return type==='resolveEffect' && view?.pending?.effect==='scarletJinx' ||
    type==='resolveScarletJinx' && !!view?.scarletJinx;
}

function effectRollOnCurrentScreen(view, type) {
  return isJinxResolution(view,type) || type==='rollEffect' && view.pending?.effect==='scarletJinx' ||
    type==='resolvePirateChoice' && !!ransomRollContext(view) ||
    inlineEffectRolls.has(type) || type === 'rollEffect' && view.cards ||
    type === 'rollSantaAbility' && !view.pending?.santa?.contest ||
    type === 'resolveTarget' && showdownPending(view) || !!upcomingTokenRoll(view,type);
}

function rollsOnCurrentScreen(view, type) {
  if (['roll','defend','retryDie','gambitMagicReroll','rerollUndead','rerollMesmerized','stormOppReroll','resolveSupportReroll'].includes(type) ||
      effectRollOnCurrentScreen(view,type)) return true;
  if (type==='effectRetry' && view.pending?.tempestChi) return true;
  if (!rerollActions.has(type)) return false;
  const context = rollContext(view);
  return !!context && (context.dice === view.dice || context.dice === view.defenceDice ||
    view.gunContest?.kind === 'duel' && context.dice === view.gunContest.dice);
}

function hasRollOnResolutionScreen(view, request, next, token) {
  if (!next || !rollContext(next)?.dice.length) return false;
  if (next.gunContest?.kind==='showdown' && request.rollType==='resolveTarget' ||
      next.nevermoreRoll && request.rollType==='spendFeather') return true;
  const activeToken = currentTokenRoll(next);
  return !!activeToken &&
    (token ? activeToken.token===token.token : currentTokenRoll(view)?.token!==activeToken.token);
}

function effectPriorityView(view, seat) {
  return {...view, response: {seat}};
}

function transitionOnMatchScreen(view, action, roller, random) {
  if (action.testPile) {
    const {testPile, ...play} = action;
    const withCard = viewWithPileCard(view, play.seat, testPile, play.id);
    if (!withCard) return view;
    const next = transitionOnMatchScreen(withCard, play, roller, random);
    return next === withCard ? view : next;
  }
  if (action.type === 'defend') return transition(view, action, roller, random, true);
  const effectSeat = action.attackerEffect ? view.active : action.effectSeat;
  if (effectSeat === undefined) return transition(view, action, roller, random, 'inlineCards');
  if (effectSeat !== inlineEffectSeat(view)) return view;
  const priority = effectPriorityView(view, effectSeat);
  const next = transition(priority, action, roller, random, 'inlineCards');
  if (next === priority) return view;
  // The temporary priority has no deferred action and must never enter the save.
  if (next.response && !next.response.action) next.response = null;
  return next;
}

function transitionWithRerolls(action, roller, random) {
  const updates = new Map();
  let scalarRerolled = false;
  const observed = () => roller();
  observed.requestBatch = roller.requestBatch;
  observed.onReroll = (dice, index, scalar) => {
    roller.onReroll?.();
    if (scalar) scalarRerolled = true;
    if (!updates.has(dice)) updates.set(dice,new Set());
    updates.get(dice).add(index);
  };
  const next = transitionOnMatchScreen(state,action,observed,random);
  if (next === state) return {next};

  // Array properties follow the dice through structuredClone and stay out of the save.
  for (const [dice,indices] of updates) dice.rerolled = [...indices];
  if (scalarRerolled) next.uiScalarReroll = next.stage;
  else if (state.effectDie!==next.effectDie || state.stage!==next.stage) delete next.uiScalarReroll;
  const context = rollContext(next);
  const rerolled = context?.scalar && scalarRerolled ? [0] : [...(updates.get(context?.dice) ?? [])];
  return {next, context, rerolled};
}

function rollCardSource(action) {
  if (action?.type==='passResponse') action=state.response?.action;
  switch(action?.type) {
    case 'playCard': return {seat:action.seat ?? cardActor(state), id:action.id};
    case 'finishMainCard': return state.mainAction;
    case 'resolveMainChoice': return state.mainChoice;
    case 'resolvePirateChoice': {
      const choice = state.pirateChoice;
      if (choice?.kind==='yoHo' && action.choice===1) return {seat:1-choice.seat,id:19,roller:choice.seat};
      if (choice?.kind==='ransom') return {seat:1-choice.seat,id:29,roller:choice.seat};
      return state.cardRoll;
    }
    default: return state.cardRoll ?? state.wolverineRageRoll;
  }
}

function isConstructRoll(card) {
  return card?.id===psylocke.constructId && heroId(state,card.seat)===psylocke.id;
}

// Stop just before an incidental roll so the player can roll explicitly.
function beforeDice(action, onRoll, random) {
  const stop = Symbol('pause before dice');
  const before = structuredClone(state);
  const wait = () => wait.requestBatch(1);
  wait.requestBatch = (count, owners, card) => {
    onRoll?.(count, owners, card);
    throw stop;
  };
  try {
    const next = transitionOnMatchScreen(before, action, wait, random);
    return next === before ? state : next;
  } catch (error) {
    if (error !== stop) throw error;
    return state;
  }
}

function revealRoll(request, random = Math.random, roller = roll) {
  const {action, rollType} = request;
  if (rollsOnCurrentScreen(state, rollType)) {
    rollRequest = null;
    return transitionWithRerolls(action,roller,random).next;
  }
  const batches = [];
  let singles;
  const record = () => {
    if (!singles) {
      singles = {dice: []};
      batches.push(singles);
    }
    const face = roller();
    singles.dice.push(face);
    return face;
  };
  record.onReroll = () => {
    (singles.rerolled ??= []).push(singles.dice.length-1);
  };
  record.requestBatch = (count, owners, source) => {
    singles = undefined;
    const dice = Array.from({length: count}, roller);
    batches.push({dice, owners, token:source?.token ? source : undefined});
    return dice;
  };
  const {next, context, rerolled} = transitionWithRerolls(action,record,random);
  const token = batches.find(batch=>batch.token)?.token ?? request.token ?? tokenRollForAction(state,action);
  if (!batches.length || next === state ||
      batches.length===1 && (next.cardRoll ?? next.wolverineRageRoll)?.dice===batches[0].dice ||
      hasRollOnResolutionScreen(state,request,next,token)) {
    rollRequest = null;
    return next;
  }
  const seat = context?.seat ?? action.seat ?? cardActor(state);
  const reveal = context?.dice.length && (rerolled.length || rerollActions.has(rollType))
    ? [{...context, rerolled, current: true, primary: context.dice === next.dice}]
    : batches.map(batch => ({...batch, seat}));
  // A token can also apply its result immediately, such as Heal Bot during an Ultimate.
  // Keep the result beside the following match action without another acknowledgement.
  if (token) {
    lastTokenResult = {token, reveal, next};
    rollRequest = null;
    return next;
  }
  rollRequest = {...request, reveal, next};
  return state;
}

function applyMatchAction(action, description, inline = false, progress = {}) {
  const rollAction = action.type === 'passResponse' ? state.response?.action : action;
  const rollType = rollAction?.type;
  const pauseForTokenRoll = action.type==='passResponse' && rollType==='accept' && !!upcomingTokenRoll(state,rollType);
  if (testToggle.checked && !pauseForTokenRoll) {
    const preset = testDraft?.key === rollType ? testDraft : undefined;
    testDraft = undefined;
    const request={action, description, rollType, inline, preset, faces: [], randomPrefix: []};
    const next=planTestRoll(request);
    progress.rolled=request.faces.length>0;
    progress.random=request.randomPrefix.length>0;
    return next;
  }
  if (!pauseForTokenRoll && (manualRollActions.has(rollType) || effectRollOnCurrentScreen(state,rollType))) {
    progress.rolled=true;
    if (action.type === 'passResponse') description = state.pending?.name ?? 'Roll dice';
    return revealRoll({action, description, rollType});
  }
  const randomPrefix = [];
  const next=beforeDice(action, (count, owners, source) => {
    const token = source?.token ? source : tokenRollForAction(state,action);
    const ace = source?.ace ? source : undefined;
    const card = source?.token || ace ? undefined : source;
    const reference = card ?? rollCardSource(action);
    const title = token ? tokenRollLabel(token.token) : Number.isInteger(reference?.id)
      ? seatCard(state,reference.seat,reference.id).name : owners ? state.pending?.name ?? description : description;
    rollRequest = {action, rollType, description:title, count, owners, randomPrefix, card, token, ace};
  }, () => {
    const value = Math.random();
    randomPrefix.push(value);
    return value;
  });
  progress.random=randomPrefix.length>0;
  return next;
}

// Voluntary actions can open a dedicated decision without changing the engine
// stage. These are the match-screen prompts layered over a stage.
const activationOverlays=[
  'response','supportReroll','mainAction','mainChoice','pirateChoice','retry',
  'deadpoolRps','deadpoolLucky','santaRemoval','santaGift','krampusActivation','krampusOverflow',
  'wolverineIntimidate','wolverineGain','rogueGain','psyReveal','thorOverflow','conjureTask',
  'premonitionTask','widowReveal','widowTask','cosmicRayOverflow','grimOverflow','tacticalOverflow',
  'tacticalRemoval','honorOverflow','bloodOverflow','growth','forgeTask','alchemistSpend'
];
const optionalStageActivations=new Set([
  'spendGuardBreak','spendSneak','spendGlide','spendCombo','activateNevermore','krampusFree',
  'evade','evadeReturn','evadeSide','evadeUpkeep'
]);

function optionalActivation(action) {
  return action?.optionalActivation || action?.type==='playCard' || voluntaryEffects.has(action?.type) ||
    (optionalStageActivations.has(action?.type)&&action.status!=='skip');
}

function activationCardSource(action) {
  if(action?.type!=='playCard')return undefined;
  const {seat,id,testPile}=action;
  return {seat,id,source:testPile?{id,pile:testPile}:undefined};
}

function newActivationScreen(previous,next) {
  if(next.turn!==previous.turn||next.stage==='finished')return false;
  return next.stage!==previous.stage || activationOverlays.some(key=>next[key]!=null && next[key]!==false &&
    (previous[key]==null || previous[key]===false ||
     next[key].kind!==previous[key].kind || next[key].queue?.[0]?.kind!==previous[key].queue?.[0]?.kind));
}

function activationRevealsInformation(previous,next) {
  return ['psyReveal','widowReveal','premonitionTask'].some(key=>next[key]&&!previous[key]) ||
    (next.widowTask?.kind!==previous.widowTask?.kind && ['order','search','covertSearch'].includes(next.widowTask?.kind)) ||
    (next.pirateChoice?.kind==='inspect'&&previous.pirateChoice?.kind!=='inspect') ||
    (next.forgeTask&&!previous.forgeTask) ||
    (next.cyclopsTask?.queue[0]?.kind!==previous.cyclopsTask?.queue[0]?.kind&&['hand','scout'].includes(next.cyclopsTask?.queue[0]?.kind)) ||
    (next.gambitTask?.queue[0]?.kind==='hand'&&previous.gambitTask?.queue[0]?.kind!=='hand') ||
    (next.strangeTask?.peek?.length&&!previous.strangeTask?.peek?.length) ||
    next.players.some((player,seat)=>{
      const before=previous.players[seat];
      return (Array.isArray(player.hand)&&player.hand.some(card=>!before.hand.includes(card))) ||
        player.rejects?.some(id=>!before.rejects?.includes(id));
    });
}

const currentActivationUndo=()=>activationUndo?.current===state?activationUndo:null;
const currentActivationConfirmation=()=>activationConfirmation?.previous===state?activationConfirmation:null;
function canCancelActivation() {
  if(rollRequest?.setup||rollRequest?.reveal||testRoll?.faces.length)return false;
  return !!(currentActivationConfirmation() || currentActivationUndo() ||
    rollRequest && (rollRequest.activationSource||optionalActivation(rollRequest.action)));
}

function activationCancelButton() {
  return `<div class="controls activation-cancel">${button('cancel-activation','Cancel')}</div>`;
}

function activationConfirmationPanel(confirmation) {
  const card=rollCardSource(confirmation.action);
  return `<section class="arena" aria-label="Confirm activation">
    <h2 tabindex="-1" id="action-title">${confirmation.title}</h2>
    ${cardRollReference(card,confirmation.title)}
    <div class="controls">${button('confirm-activation','Reveal and continue','class="primary"')}${button('cancel-activation','Cancel')}</div>
  </section>`;
}

function applyActivationAction(action,title,source) {
  const previous=state, previousUndo=currentActivationUndo(), progress={};
  const continuing=previousUndo&&action.type==='finishMainCard';
  const next=applyMatchAction(action,title,false,progress);
  if(next===previous&&!rollRequest&&!testRoll)return next;
  activationUndo=undefined;
  if(rollRequest&&!rollRequest.reveal){
    if(optionalActivation(action))rollRequest.activationSource=source;
    else if(continuing)activationUndo=previousUndo;
  } else if(!testRoll&&next!==previous&&(optionalActivation(action)||continuing)&&!progress.rolled&&newActivationScreen(previous,next)){
    if(progress.random||activationRevealsInformation(previous,next)){
      if(continuing)activationUndo=previousUndo;
      activationConfirmation={previous,next,source,title,action};
      return previous;
    }
    activationUndo={...(continuing?previousUndo:{previous,source,defenceChoice:selectedDefence}),current:next};
  }
  return next;
}

function cancelActivation(source) {
  const undo=currentActivationUndo();
  source=undo?.source??currentActivationConfirmation()?.source??rollRequest?.activationSource??source;
  if(undo){
    state=undo.previous;
    selectedDefence=undo.defenceChoice;
  }
  activationUndo=activationConfirmation=undefined;
  rollRequest=testRoll=null;
  testDraft=undefined;
  lastTokenResult=undefined;
  selectedPotion=undefined;
  dicePicks.clear();
  if(source?.card){returnToCardHand(source.card);return;}
  selectedCard=null;
  render();
  const panel=source?.panel && match.querySelector(`[data-effect-panel="${source.panel}"]`);
  const focus=panel?.querySelector('[data-effect-row][open] > summary')??panel?.querySelector('summary');
  if(focus)focus.focus({preventScroll:true});
  else focusRollAction();
}

function resolveRollRequest() {
  const request = rollRequest;
  if (testToggle.checked) {
    if (request.setup) {
      const picks = testDraft?.key === 'initiative' ? testDraft.picks : [];
      rollRequest = {...request, initiative: [picks[0] ?? roll(), picks[1] ?? roll()]};
      testDraft = undefined;
    } else {
      const preset = testDraft?.key === request ? testDraft : undefined;
      testDraft = undefined;
      state = planTestRoll({...request, preset, faces: [], randomPrefix: request.randomPrefix?.slice() ?? []});
    }
  } else if (request.setup) {
    rollRequest = {...request, initiative: [roll(), roll()]};
  } else {
    activationUndo=undefined;
    let index = 0;
    const random = () => request.randomPrefix[index++] ?? Math.random();
    state = revealRoll(request, random);
  }
  render();
  focusRollAction();
}

// Replay from the same state when an action needs another choice of dice.
// Keep shuffles and other random decisions stable across those replays.
function planTestRoll(request) {
  let faceIndex = 0;
  let randomIndex = 0;
  const random = () => {
    if (randomIndex === request.randomPrefix.length) request.randomPrefix.push(Math.random());
    return request.randomPrefix[randomIndex++];
  };
  const waiting = Symbol('select test dice');
  const offenceSlots = request.rollType === 'roll'
    ? offenceDice().map((_, index) => index).filter(index => !state.held[index] && !iceman.locked(state, state.active, index))
    : [];
  const readFaces = (count, owners, source, context) => {
    if (faceIndex + count > request.faces.length && faceIndex + count <= (request.preset?.count ?? 0)) {
      for (let i = faceIndex; i < faceIndex + count; i++) request.faces[i] = request.preset.picks[i] ?? roll();
    }
    if (faceIndex + count > request.faces.length) {
      const token = source?.token ? source : tokenRollForAction(state,request.action);
      const ace = source?.ace ? source : undefined;
      const jinx = source?.jinx;
      const card = source?.token || ace || jinx ? undefined : source ?? request.card;
      testRoll = {...request, count, owners, card, token, ace, jinx, picks: [], open: undefined, slots: undefined,
        manifestIndex: isConstructRoll(card ?? rollCardSource(request.action)) ? 0 : undefined, context};
      throw waiting;
    }
    const dice = request.faces.slice(faceIndex, faceIndex + count);
    faceIndex += count;
    return dice;
  };
  let offenceFaces;
  const probe = () => {
    if (offenceSlots.length && !offenceFaces) {
      offenceFaces = readFaces(offenceSlots.length);
    }
    if (offenceFaces?.length) return offenceFaces.shift();
    return readFaces(1)[0];
  };
  probe.requestBatch = readFaces;
  probe.forDie = (_, index) => offenceSlots.length ? probe() : readFaces(1, undefined, undefined, {index})[0];
  const before = structuredClone(state);
  try {
    const next = transitionOnMatchScreen(before, request.action, probe, random);
    testRoll = null;
    if (!request.faces.length) {
      rollRequest = null;
      return next === before ? state : next;
    }
    faceIndex = 0;
    randomIndex = 0;
    const roller = () => request.faces[faceIndex++];
    if (request.inline) return transitionWithRerolls(request.action, roller, random).next;
    const {action, rollType, description, card, token, ace, randomPrefix} = request;
    return revealRoll({action, rollType, description, card, token, ace, randomPrefix}, random, roller);
  } catch (error) {
    if (error !== waiting) throw error;
    if (offenceSlots.length && !request.faces.length && !offenceFaces) testRoll.slots = offenceSlots;
    else if (offenceSlots.length && request.faces.length === offenceSlots.length &&
      request.rollType === 'roll' && heroId(state, state.active) === psylocke.id && !state.attempts) {
      testRoll.manifestIndex = 0;
    }
    return state;
  }
}

function rollTestSeat(request) {
  const action = request.action?.type === 'passResponse' ? state.response?.action : request.action;
  const source = rollCardSource(action);
  return request.card?.roller ?? request.card?.seat ?? request.ace?.seat ?? action?.effectSeat ?? (request.token && !['prey','nevermore'].includes(request.token.token)
    ? request.token.seat : undefined) ?? source?.roller ?? source?.seat ??
    (request.rollType === 'defend' ? 1-state.active : rollContext(state)?.seat ?? actor(state));
}

function testDieFace(selection, index, face) {
  if ((selection.token ?? tokenRollForAction(state,selection.action))?.token === 'eggNog') {
    const label = `${face} ${HEROES[santa.id].symbols[face-1]}`;
    return {label, picture:`<img src="${art.dice[santa.id][face-1]}" alt="${label}">`};
  }
  if (selection.manifestIndex === index) {
    return manifestDieFace(face);
  }
  if (selection.setup) {
    const hero = selection.setup.heroes[selection.owners[index]];
    const label = `${face} ${HEROES[hero].symbols[face-1]}`;
    return {label, picture:`<img src="${art.dice[hero][face-1]}" alt="${label}">`};
  }
  if(selection.jinx)return dieFace([],state.active,index,state,face,true);
  const slot = selection.slots?.[index] ?? selection.context?.index ?? index;
  const context = selection.context ? (selection.rollType==='resolvePirateChoice' ? ransomRollContext(state) : null) ?? rollContext(state) : null;
  const dice = selection.dice ?? context?.dice ?? [];
  const seat = selection.owners?.[index] ?? selection.seat ??
    (context ? dieOwner(context,slot) : rollTestSeat(selection));
  const primary = selection.slots || selection.key === 'roll' || selection.live || dice === state.dice;
  return dieFace(primary ? state.dice : dice, seat, slot, state, face, true);
}

function testDiceTray(selection) {
  const renderSlot = i => {
    const slot = selection.jinx?.slots?.[i] ?? selection.slots?.[i] ?? selection.context?.index ?? i;
    const face = selection.picks[i] ?? (selection.live ? state.dice[i] : undefined);
    const label = selection.manifestIndex === i ? 'Manifest die' : `Die ${slot+1}`;
    const faceArt = face ? testDieFace(selection,i,face) : null;
    if (selection.live && iceman.locked(state,state.active,i)) {
      return `<span class="die frozen" aria-label="${label}, frozen">${faceArt?.picture ?? ''}<small class="frozen-label">Frozen</small></span>`;
    }
    const held = selection.live && state.held[i];
    return button('test-die-slot', faceArt?.picture ?? '·',
      `class="die${held?' kept':''}${selection.open===i?' face-picker-open':''}${faceArt?'':' empty'}"
      data-index="${i}" aria-expanded="${selection.open===i}" aria-label="${label}, ${faceArt?.label ?? 'choose face'}${held?', held':''}"`);
  };
  const slots = Array.from({length: selection.count}, (_, i) => i);
  const ordinary = slots.filter(i => i !== selection.manifestIndex);
  const playerNames = selection.setup ? selection.setup.heroes.map((id,seat) =>
    selection.setup.heroes[0] === selection.setup.heroes[1] ? `${HEROES[id].name} (P${seat+1})` : HEROES[id].name) : names;
  const ransom = selection.rollType==='resolvePirateChoice' && selection.count===1 && selection.context
    ? ransomRollContext(state) : null;
  const dice = selection.jinx
    ? jinxTray({seat:state.active,dice:selection.picks,...selection.jinx},renderSlot)
    : ransom
    ? selectableRoll(ransom,(index,owner)=>index===state.pirateChoice.index ? renderSlot(0)
      : selectableDie(ransom,index,owner,'',false,false))
    : selection.owners
    ? opposedTray(slots.map(i => selection.picks[i]), selection.owners, playerNames,
      (_,owner,i) => `<div class="dice">${renderSlot(i)}</div>`)
    : ordinary.length ? `<div class="dice" role="group" aria-label="Test dice">${ordinary.map(renderSlot).join('')}</div>` : '';
  const manifest = selection.manifestIndex === undefined ? '' : `<div class="manifest-roll">
    ${renderSlot(selection.manifestIndex)}<span>Manifest die</span></div>`;
  const open = selection.open;
  return dice + manifest + facePicker(open, dieFaces, value => testDieFace(selection,open,value), 'test-die-face',
    selection.picks[open] ?? (selection.live ? state.dice[open] : undefined),
    selection.picks[open] && !selection.live ? button('test-die-clear','Roll randomly') : '');
}

function testDraftTray(key, context) {
  if (testDraft?.key !== key) testDraft = {key, picks: []};
  Object.assign(testDraft, context);
  return testDiceTray(testDraft);
}

function testRollControls(request) {
  const label = isConstructRoll(request.card ?? rollCardSource(request.action)) ? 'Reroll Manifest die'
    : request.owners ? 'Roll both dice' : request.count===1 ? 'Roll die' : 'Roll dice';
  return `<div class="test-roll-controls">
    <p>Tap a die to set its face. Empty slots roll randomly.</p>
    ${testDiceTray(request)}
    <div class="controls">${button('test-dice-confirm',label,'class="primary"')}
    ${request.faces.length?'':button('test-dice-cancel','Cancel')}</div></div>`;
}

function handleTestRoll(type, index) {
  const selection = testRoll ?? testDraft;
  if (!selection) return;
  if (type === 'test-die-slot' && index >= 0 && index < selection.count) {
    if (selection.live && iceman.locked(state,state.active,index)) return;
    selection.open = selection.open === index ? undefined : index;
    render();
    match.querySelector(selection.open === undefined
      ? `button[data-action="test-die-slot"][data-index="${index}"]`
      : 'button[data-action="test-die-face"]')?.focus();
    return;
  }
  if ((type === 'test-die-face' && dieFaces.includes(index) || type === 'test-die-clear') &&
      selection.open !== undefined) {
    const slot = selection.open;
    if (selection.live) {
      if (!dieFaces.includes(index) || iceman.locked(state,state.active,slot)) return;
      activationUndo=undefined;
      state.dice[slot] = index;
      testAbilityMessage = undefined;
    } else selection.picks[slot] = type === 'test-die-clear' ? undefined : index;
    selection.open = undefined;
    render();
    match.querySelector(`button[data-action="test-die-slot"][data-index="${slot}"]`)?.focus();
    return;
  }
  if (type === 'test-dice-confirm' && testRoll) {
    const request = testRoll;
    const selected = Array.from({length: request.count}, (_, i) => request.picks[i] ?? roll());
    testRoll = null;
    activationUndo=undefined;
    state = planTestRoll({...request, faces: [...request.faces, ...selected]});
  } else if (type === 'test-dice-cancel') {
    if(testRoll?.faces.length)return;
    cancelActivation({card:activationCardSource(testRoll?.action)});
    return;
  } else return;
  render();
  focusRollAction();
}

function diceForTestAbility(ability) {
  const seat = state.active;
  const player = state.players[seat];
  const hero = heroId(state,seat);
  const current = offenceDice();
  const qualifiesWith = faces => {
    const dice = effectiveDice(faces,player);
    return qualifies(ability,dice,hero,scarletWitch.symbols(state,seat,dice));
  };
  if (current.every(Boolean) && qualifiesWith(current)) return current;
  const locked = current.map((_,index) => iceman.locked(state,seat,index));
  const rows = dieFaces.map(face => {
    const dice = effectiveDice(Array(current.length).fill(face),player);
    return ability.straight ? dice : scarletWitch.symbols(state,seat,dice)
      .map(value => HEROES[hero].symbols[value-1]);
  });
  const needed = ability.straight
    ? dieFaces.slice(0,3).filter(start => start+ability.straight<=7)
      .map(start => dieFaces.slice(start-1,start-1+ability.straight))
    : [Object.entries(ability.symbols).flatMap(([symbol,count]) => Array(count).fill(symbol))];
  for (const requirements of needed) {
    if (requirements.length > current.length) continue;
    const candidate = current.map(value => value || 1);
    const used = new Set();
    function fit(index) {
      if (index === requirements.length) return true;
      const requirement = requirements[index];
      // Try faces already on the table before changing any other die.
      for (const existing of [true,false]) {
        for (let slot = 0; slot < candidate.length; slot++) {
          if (used.has(slot)) continue;
          const previous = candidate[slot];
          const face = existing ? previous : !locked[slot] &&
            dieFaces.find(value => rows[value-1][slot] === requirement);
          if (!face || rows[face-1][slot] !== requirement) continue;
          candidate[slot] = face;
          used.add(slot);
          if (fit(index+1)) return true;
          used.delete(slot);
          candidate[slot] = previous;
        }
      }
      return false;
    }
    if (fit(0) && qualifiesWith(candidate)) return candidate;
  }
  return null;
}

function selectTestAbility(index) {
  const ability = abilitiesFor(state,state.active)[index];
  const allowed = legal(state);
  if (!ability || !allowed.declare) return;
  if (loki.blocked(state,state.active,ability)) testAbilityMessage = 'Spellbound prevents this ability.';
  else if (!state.dice.length && !allowed.roll) testAbilityMessage = 'A Roll Attempt is needed to set up this ability.';
  else {
    const dice = diceForTestAbility(ability);
    if (!dice) testAbilityMessage = 'This ability cannot be matched with the current dice and effects.';
    else {
      testAbilityMessage = undefined;
      const preparedManifest = testDraft?.key === 'roll' ? testDraft.picks[testDraft.manifestIndex] : undefined;
      testDraft = undefined;
      editTestFaces = false;
      if (!state.dice.length) {
        const manifest = heroId(state,state.active) === psylocke.id;
        const firstRoll = [...dice];
        if (manifest) firstRoll.push(preparedManifest ?? roll());
        state = planTestRoll({action:{type:'roll'}, description:'Roll dice', rollType:'roll',
          faces:firstRoll, randomPrefix:[]});
      } else if (dice !== state.dice) {
        state.dice = dice;
      }
      if (legal(state).declare?.includes(ability.name)) {
        state = applyMatchAction({type:'declare', ability:ability.name},ability.label ?? ability.name);
      }
    }
  }
  render();
  focusRollAction();
}

function advanceRollRequest() {
  const request = rollRequest;
  if (request.setup && request.initiative[0] === request.initiative[1]) {
    rollRequest = {...request, initiative: undefined, tieBreak:true};
  } else {
    let index = 0;
    state = request.setup ? createMatch(() => request.initiative[index++], request.setup) : request.next;
    if(request.setup){
      effectNotices.fill(null);
      startSeat=state.active;
      testUsed=testUsed||testToggle.checked;
      if(request.setup.trackStatistics)state.startedAt=Date.now();
    }
    const revealed = request.reveal?.[0];
    if (revealed?.current && revealed.rerolled?.length && !revealed.scalar) {
      const context = rollContext(state);
      if (context) context.dice.rerolled = revealed.rerolled;
    }
    names = heroNames(state);
    rollRequest = null;
    if (handDialog.open) handDialog.close();
    selectedCard = null;
  }
  render();
  focusRollAction();
}

function focusRollAction() {
  (match.querySelector('button[data-action="test-die-slot"], button[data-action="advance-roll"], button[data-action="roll-request"]')
    ?? document.getElementById('action-title'))?.focus();
}

function resurrectWarning(seat,damage,health=state.players[seat].hp) {
  const {resurrect,blessing} = state.players[seat];
  return resurrect && !blessing && health>0 && damage>=health
    ? `<p role="status">If the incoming damage is still lethal at resolution, ${names[seat]} will return with 5 Health through Resurrect.</p>` : '';
}

function attackResurrectWarnings() {
  return resurrectWarning(1-state.active,incomingDamage(state)) + resurrectWarning(state.active,returnDamageFor(state));
}

// Older saves may retain the resolved hit for post-attack choices, without a damageOpen flag.
const outsideAttack = new Set([
  'main', 'main1', 'income', 'incomePremonition', 'upkeep', 'upkeepAfterDamage', 'turnEnd', 'discard',
  'offence', 'knockdown', 'postHit', 'paladinReward', 'undeadReady', 'spiderAfter', 'spiderCombo',
  'santaExtraRoll', 'iceGlideOffer', 'iceGlideReady', 'finishRollAfterKeg'
]);

function damageStrip(view = state) {
  if (!view || view.stage === 'finished') return '';
  const rows = [[], []];
  const add = (seat, amount, source, gross = amount, unpreventable = 0) => {
    if (amount > 0) rows[seat].push({amount, source, gross, unpreventable});
  };

  let phase = view.evasionReturnStage ?? view.stage;
  for (let event = view.sideDamage; event; event = event.parent) {
    phase = event.resume ?? phase;
    add(event.seat, sideIncoming(event), event.source, event.amount);
  }
  const hit = view.pending;
  const legacyAttackOpen = !outsideAttack.has(phase) && view.pirateChoice?.after !== 'finishRoll' &&
    view.iceTask?.resume !== 'iceAfter' && view.undeadResume !== 'rollEnd';
  if (hit && (hit.damageOpen ?? legacyAttackOpen)) {
    const committed = hit.grossDamage !== undefined || !view.cards &&
      ['defence', 'defenceResponse', 'damage', 'locked'].includes(phase);
    const gross = hit.grossDamage ?? (hit.damage + (committed ? 0 : (hit.chiBoost ?? 0) + (hit.collateral ?? 0)));
    if (committed) {
      const source = hit.ultimate ? 'Ultimate damage' : hit.pure ? 'Pure damage' : hit.undefendable ? 'Undefendable damage' :
        hit.attack === false ? 'Ability damage' : 'Attack damage';
      add(1 - view.active, incomingDamage(view), source, gross);
      add(view.active, returnDamageFor(view), 'Return damage', returnDamageFor(view, true));
    } else {
      const preview = {...hit, grossDamage:gross};
      updateDamage(preview);
      add(1 - view.active, preview.damage, hit.nonAttack ? 'Pending ability damage' : 'Pending attack', gross);
    }
  }

  const legacyUpkeep = ['upkeep','ravenNevermoreRoll','ravenDiscard','pirateKegRoll'].includes(phase) ||
    [view.lokiBag?.resume, view.artRoll?.resume, view.growth?.resume, view.ravenActivation?.resume].includes('upkeep');
  if (!view.upkeepSettled && (view.upkeepDamageOpen ?? legacyUpkeep)) {
    for (const seat of [0, 1]) {
      const unpreventable = upkeepUnpreventable(view, seat);
      const gross = Object.values(upkeepDamageSources(view, seat)).reduce((sum, amount) => sum + amount, unpreventable);
      add(seat, upkeepIncoming(view, seat) + unpreventable, 'Upkeep damage', gross, unpreventable);
    }
  }

  if (!rows.some(entries => entries.length)) return '';
  const receivers = rows.map((entries, seat) => entries.length ? `<div class="damage-receiver" data-player="${seat}">
    <strong>${names[seat]}</strong>
    ${entries.map(({amount, source, gross, unpreventable}) => `<div class="damage-amount">
      <span><b>${amount}</b> incoming damage</span>
      <small>${source}${gross > amount ? ` · ${gross} − ${gross - amount} reduced` : ''}${unpreventable ? ` · ${unpreventable} unpreventable` : ''}</small>
    </div>`).join('')}
  </div>` : '').join('');
  return `<aside class="damage-strip" role="status" aria-label="Incoming damage">${receivers}</aside>`;
}

function arena(seat, responding, decisionSeat, statusRequest, offenceToken) {
  const allowed=legal(state), p=state.pending;
  const pendingAbility=p?.name ? abilityName(p.name) : '';
  const activeName=names[state.active], actingName=names[seat];
  const indomitableWill = p?.thorWill
    ? ` Indomitable Will! will leave ${names[1-state.active]} at 1 Health if the final damage is lethal.` : '';
  let heading, phase, detail='', content='', highStakes='', resurrectPending='', preparedToken, labSeat;
  const stageEffects = [[],[]];
  const addStageEffect = (owner, id, title, control, category = 'decision') => {
    if (control) stageEffects[owner].push({id, title, control, category});
  };
  const addEffect = (action, label, attrs = '', owner = seat) => {
    const title = phaseEffectTitles[action];
    addStageEffect(owner, action, title, button(action,label,`${attrs} data-optional-activation="true"`,owner));
  };
  const addAmounts = (owner, action, title, token, amounts, label, outcome, keepHeading) => {
    if (amounts.length) stageEffects[owner].push(quantityEffectRow({id:action,action,title,token,amounts,label,outcome,keepHeading,
      seat:owner,category:'decision'}));
  };
  const naughtyOrNiceDetail='The final die determines whether the opponent is naughty or nice. Dice can be altered before resolution.';
  const footworkBonuses = [0,1].filter(owner=>duelist.bonus(state,owner))
    .map(owner=>state.players[owner].footwork);
  const footworkBonusLabel = footworkBonuses.length
    ? `<span class="token-choice footwork-position">${footworkBonuses.map(position=>
      footworkPositionIcon(position,duelist.positions[position+2])).join('')}<span>Apply Footwork bonus</span></span>` : '';
  const defenceRerolls = () => {
    const defender=1-state.active;
    const canReroll=type=>januaryEffectAllowed(state,defender,{type});
    const rerolls=[];
    if(allowed.abilityReroll&&canReroll('abilityReroll'))rerolls.push({type:'abilityReroll',limit:p.seraphDefenceReroll||p.ninjaDefenceRerolls});
    if(allowed.extraDefence&&canReroll('extraDefence'))rerolls.push({type:'extraDefence',limit:state.defenceDice.length,label:'Reroll · additional Roll Attempt'});
    if(blackWidow.canRerollSabotage(state,defender)&&canReroll('widowDefenceReroll'))
      rerolls.push({type:'widowDefenceReroll',limit:state.defenceDice.length,label:'Reroll with Sabotage'});
    return rerolls;
  };
  if(state.stage==='finished'){
    phase='Match complete'; heading=state.winner; detail=state.log[1] ?? '';
  } else if(allowed.resolvePirateChoice && state.pirateChoice?.kind==='ransom'){
    const choice=state.pirateChoice, context=ransomRollContext(state);
    phase=choice.resume==='offence'||choice.resume==='announce'?'Offensive Roll':'Roll response';
    heading='Ransom!';
    detail=`${names[choice.seat]} chooses whether to pay 2 CP or reroll die ${choice.index+1}.`;
    if(state.players[choice.seat].cp<2)detail=`${names[choice.seat]} cannot pay 2 CP and must reroll die ${choice.index+1}.`;
    content=(context ? rollDisplay({...context,held:context.dice===state.dice?state.held:undefined}) : '')+
      cursedPirate.choices(state).map((label,i)=>button('resolvePirateChoice',label,
        `data-choice="${i}"${label.startsWith('Reroll')?' class="primary"':''}`)).join('');
  } else if(state.supportReroll){
    const offer=state.supportReroll;
    phase='Support';heading=`${names[offer.seat]} may reroll one die`;
    detail='Choose one of your dice, or keep the current roll. The Support token has already been spent.';
    const indices=cyclops.supportRerollIndices(state,offer.seat);
    content=(indices.length?chooseDiceTray(rollContext(state),'resolveSupportReroll','Reroll selected die',{
      canPick:(_,index)=>indices.includes(index)
    }):'')+button('declineSupportReroll','Keep current roll');
  } else if(state.deadpoolRps){
    const r=state.deadpoolRps;phase='Rock, Paper, Scissors';
    if(['first','second'].includes(r.step)){
      heading=`${names[responding]} · choose privately`;
      detail='The first choice stays hidden until both choices are committed. A tied round is replayed.';
      content=deadpool.hands.map((hand,i)=>cardOptionRow(
        button('deadpoolRpsPick',hand,`data-status="${hand}"`),button('inspect-rps','View',
          `class="card-preview" data-index="${i}" aria-label="View ${hand}" aria-haspopup="dialog"`)
      )).join('')+(r.step==='second'?button('deadpoolRpsRandom','Draw a random opponent RPS card'):'');
    }
    if(r.step==='reveal'){
      heading=r.winner===null?'Tie · play again':`${names[r.winner]} wins the round`;
      content=playerPair(names.map((name,seat)=>{
        const hand=r.picks[Number(seat!==r.seat)];
        return `<figure class="rps-result"><figcaption>${name} · ${hand}</figcaption><img src="${art.deadpoolRps[deadpool.hands.indexOf(hand)]}" alt="${hand}"></figure>`;
      }))+button('deadpoolRpsReveal',r.winner===null?'Play the tied round again':'Continue RPS result','class="primary"');
    }
    if(r.step==='shoot'){heading=`${names[responding]} may use Shoot`;detail='Flip the active Shoot card to win this round, or accept the result. Once Shoot is used, the other player cannot use a second Shoot.';content=button('deadpoolShoot','Use Shoot · flip to Inactive','data-status="yes"')+button('deadpoolShoot','Keep Shoot Active · accept the result','data-status="no"');}
  } else if(state.deadpoolTask&&state.stage==='deadpoolChoices'){
    const t=state.deadpoolTask,h=t.queue[0];phase='Deadpool';heading=names[t.seat];
    if(h.kind==='donuts'){heading=`Give Donut · ${h.left} remaining`;detail='Choose any player for each token. The whole batch is allocated before tokens are gained; excess is lost at each player’s limit of 2.';content=playerTargets('deadpoolDonutTarget',(name,target)=>`${name} · ${(state.players[target].donut??0)+h.allocation[target]}/2`);}
    if(h.kind==='gain'){heading=`Gain ${h.amount} ${statusLabel(h.key)}`;detail='You may spend an eligible token first. Excess is lost.';content=cappedGainButton('deadpoolCollect',t.seat,h.key,h.amount);}
    if(h.kind==='speechCP'||h.kind==='speechTaco'){heading=h.kind==='speechCP'?'Finger Guns · spoken bonus':'Taco Truck · spoken bonus';detail=h.kind==='speechCP'?'Say “Pew, Pew” while pointing finger guns to gain 1 CP, or skip the bonus.':'The straight can use a 1 or 6. Shout “Taco Tuesday!” to add 1 damage, or skip the bonus.';content=button('deadpoolSpeech','Claim the spoken bonus','data-status="yes"')+button('deadpoolSpeech','Skip the spoken bonus','data-status="no"');}
    if(h.kind==='fourth'){
      heading='Fourth Wall! · choose a Positive status';
      const ownerOf=choice=>choice.key==='donut'?t.seat:1-t.seat;
      content=heroChoiceGroups(deadpool.fourthChoices(state,t.seat),(choice,i)=>
        button('deadpoolFourth',tokenChoiceLabel(state,choice,ownerOf(choice)),`data-choice="${i}"`),ownerOf);
    }
  } else if(state.deadpoolDonutRoll&&!state.response&&!state.retry){
    const {dice,seat:owner} = state.deadpoolDonutRoll;
    const healing = Math.ceil(dieValue(dice[0],state.players[owner])/2);
    phase='Donut';heading='Roll for Donut healing';detail='Heal half the final die value, rounded up, at the end of Upkeep.';
    content=rollDisplay(rollContext(state))+button('resolveDonut',healing?`Confirm ${healing} healing`:'Confirm roll · no healing','class="primary"');
  } else if(state.deadpoolLucky&&!state.response&&!state.retry){
    const r=state.deadpoolLucky;phase='Do You Feel Lucky?!';heading=`${names[r.target]} · hope for a number`;
    if(r.step==='hope'){detail='Select the die to choose a number, then confirm.';content=luckyHopePicker(r);}
    else {
      detail=`Hope: ${r.hope}. Match it to heal 3; otherwise receive 3 isolated damage. The die belongs to ${names[r.target]} and can be altered before resolution.`;
      content=r.step==='ready'?testBlankRoll('deadpoolLuckyRoll',1,r.target)+button('deadpoolLuckyRoll','Roll the opponent’s die','class="primary"'):
        rollDisplay(rollContext(state))+button('deadpoolLuckyResolve','Resolve the hoped-for roll','class="primary"');
    }
  } else if(state.santaRemoval&&!state.santaNogRoll&&!state.sideDamage&&!state.retry){
    const removal=state.santaRemoval;
    phase='Status effect response';heading=removal.choosing?`${names[removal.source]} resolves the removal`:`${names[removal.seat]} may spend tokens first`;
    detail='If the chosen token has gone, select another available token.';
    content=removal.choosing?statusChoicesByHero('resolveSantaRemoval',santa.removalChoices(state))
      :button('santaRemovalReady','Finish token response','class="primary"');
  } else if(state.santaGift){
    const hiding = state.santaGift.stage==='hide';
    phase='White Elephant Gift';heading=hiding?'Santa · conceal the gift':'Opponent · choose a hand';
    detail=hiding?'Privately choose which hand holds Cheer and 3 Egg Nog from the supply, then let the opponent guess.':'Choose a hand. If it is empty, Santa gains the gift; otherwise no tokens are gained.';
    content=['left','right'].map(hand=>button(hiding?'santaGiftHide':'santaGiftGuess',`${hand==='left'?'Left':'Right'} hand`,`data-status="${hand}"`)).join('')+
      (hiding?'':button('santaGiftGuess','Random hand','data-status="random"'));
  } else if(state.santaTask&&state.stage==='santaChoices'){
    const t=state.santaTask,h=t.queue[0];phase='Santa';heading=names[responding];
    if(h.kind==='gain'){heading=`Gain ${h.amount} ${statusLabel(h.key)}`;detail='You may spend an eligible token first. Excess is lost.';content=cappedGainButton('collectSantaTokens',h.target??t.seat,h.key,h.amount);}
    if(h.kind==='mistletoe'){heading=`Mistletoe · choose ${h.left} recipient${h.left===1?'':'s'}`;detail='The same player may be chosen twice. Both choices finish before gaining Cheer.';content=playerTargets('santaMistletoe');}
    if(h.kind==='apology'){heading='Extremely Naughty!';detail='The opponent must choose whether to apologise for being naughty. Declining causes 2 separate undefendable damage.';content=button('santaApology','Apologise','data-status="yes"')+button('santaApology','Decline · receive 2 damage','data-status="no"');}
  } else if(state.santaNogRoll&&!state.response&&!state.retry){
    phase='Egg Nog';heading='Resolve the Egg Nog die';detail='Axe: 2 isolated undefendable damage. Bell: heal 2 and gain 1 CP. Star: heal 2 and draw 1. This die uses Santa’s symbols regardless of its owner’s hero.';content=rollDisplay(rollContext(state))+button('resolveEggNog','Resolve Egg Nog','class="primary"');
  } else if(state.santaRoll&&!state.cardRoll&&!state.response&&!state.retry){
    const contest=state.pending.santa.contest;
    phase=contest?'Fireside Chat':'Naughty or Nice';heading=contest?'Resolve the ability roll':`Target ${names[1-state.active]}`;
    detail=contest?'Each die belongs to its actual roller. Equal or greater wins, including ties. Dice can be altered before comparison.':naughtyOrNiceDetail;
    content=rollDisplay(rollContext(state))+button('resolveSantaRoll','Resolve the roll','class="primary"');
  } else if(state.mysticTask&&state.stage==='mysticChoices'){
    const t=state.mysticTask,h=t.queue[0];phase='Mystic Brawler';heading=names[t.seat];
    if(h.kind==='strengths'){heading=`Choose Strengths · ${h.left} remaining`;detail='Allocate the whole batch before the tokens are gained. Each type has its own stack limit.';content=mysticBrawler.gainOptions(state).map(key=>button('mysticStrength',`${statusLabel(key)} · ${(state.players[t.seat][key]??0)+(h.allocation[key]??0)}/${mysticBrawler.caps[key]}`,`data-status="${key}"`)).join('');}
    if(h.kind==='tectonic'){
      heading='Tectonic Punch';
      detail='Removing a Mountain adds 3 ability damage, but that removed token no longer contributes its persistent +1.';
      content=button('mysticTectonic','Gain Strength of the Mountain','data-status="gain"');
      if(state.players[t.seat].strengthMountain)addEffect('mysticTectonic','Remove a Mountain · add 3 damage','data-status="remove"');
    }
  } else if(!state.response&&state.mysticContest&&!state.cardRoll&&!state.retry){
    phase='Strong Arm';heading='Compare the opposed roll';detail='Equal or greater: gain 1 Strength and deal 6 damage. Lower: deal 7. Each die belongs to its own roller and can be altered before resolution.';content=rollDisplay(rollContext(state))+button('resolveMysticContest','Resolve Strong Arm','class="primary"');
  } else if(state.krampusOverflow!==undefined){
    const seat=state.krampusOverflow,player=state.players[seat];phase='Reject limit';heading=`${names[seat]} must discard down to 3 Rejects`;detail='The whole draw batch has finished. Excess Rejects must be discarded without activation.';content=player.rejects.map(id=>rejectOption(id,button('discardReject',`Discard ${krampus.names[id]}`,`data-index="${id}"`))).join('');
  } else if(state.krampusActivation){
    const a=state.krampusActivation;
    phase='Activate Reject';heading=krampus.names[a.reject];
    const playable=state.players[a.seat].hand.filter(id=>[28,29,30,31].includes(id)&&cardChoices(state,a.seat,id).length);
    detail=`${a.free?'This activation keeps the Reject in play.':'The Reject will be discarded when you resolve its effect.'} Each Reject can activate only once per global turn. Play any eligible cards before resolving.`;
    const cards=playable.length?`<div class="reject-activation-options" role="group" aria-label="Cards playable during Reject activation">
      <h3>Play before resolving</h3>${playable.map(id=>previewableOption(state,a.seat,id,
        button('play-reject-card',`Play ${seatCard(state,a.seat,id).name} · ${price(state,a.seat,id)} CP`,`data-index="${id}"`))).join('')}</div>`:'';
    const holder=state.players[a.seat];
    const regiftNote=!a.free&&holder.hand.includes(31)&&!playable.includes(31)
      ? holder.cp<price(state,a.seat,31)?'<p>Regift! is in hand, but requires 1 CP.</p>':'<p>Regift! is unavailable in this window.</p>' : '';
    content=`<img class="reject-activation-card" src="${art.krampusRejects[a.reject]}" alt="${krampus.names[a.reject]}">`+cards+regiftNote+
      button('finishReject',`Resolve Reject effect · ${a.free?'keep Reject':'discard Reject'}`,'class="primary"');
  } else if(state.krampusTask&&state.stage==='krampusChoices'){
    const t=state.krampusTask,h=t.queue[0];phase='Krampus';heading=names[t.seat];
    if(h.kind==='draw'){heading=`Draw ${h.amount} Reject${h.amount===1?'':'s'}`;detail='Activate eligible existing Rejects first if desired, then draw the whole batch. If over the limit, discard down to three without activating the excess.';content=button('collectRejects','Draw the whole batch','class="primary"');}
    if(h.kind==='gift'){heading=`Gain ${h.amount} Gifts`;detail='You may spend an eligible Gift first. Excess is lost.';content=cappedGainButton('collectGifts',t.seat,'gift',h.amount);}
    if(h.kind==='free'){heading='Optional free Reject activation';detail='Activate one eligible Reject without discarding it. The once-per-turn limit still applies.';content=krampus.options(state,responding,true).map((c,i)=>
      rejectOption(c.reject,button('krampusFree',c.label,`data-choice="${i}"`))).join('')+button('krampusFreeSkip','Keep the Rejects without activating','class="primary"');}
    if(h.kind==='rejection'){heading='Rejection · choose the benefit';content=button('krampusRejection','Draw 1 Reject','data-status="draw"')+button('krampusRejection','Activate a Reject without discarding','data-status="free"');}
  } else if(!state.response&&state.alchemistTask&&state.stage==='alchemistChoices'){
    const task=state.alchemistTask, h=task.queue[0], choices=alchemist.taskChoices(state);
    const reward=alchemist.removalReward(state);
    if(task.resume==='upkeep') labSeat=task.seat;
    phase='Alchemist';
    if (h.kind==='attach') {
      const choosingSlot=choices.some(choice=>choice.key===selectedPotion);
      heading=choosingSlot?`Choose an ability · ${h.left} remaining`:`Choose a Potion · ${h.left} remaining`;
      content=potionAttachmentChoices(task.seat,choices);
    } else {
      heading=h.kind==='remove'?`Remove Potions · up to ${h.left}`:h.kind==='target'?'Tonic! · choose a player':'Transmogrify! · choose a status';
      if(h.kind==='remove')detail='Removing a Potion leaves its effect unused.';
      if(h.kind==='status')content=statusChoicesByHero('alchemistChoice',choices);
      else if(h.kind==='target')content=playerPair(choices.map((choice,i)=>button('alchemistChoice',choice.label,`data-choice="${i}"`)));
      else if(reward){
        heading=reward==='mutation'?'Mutation!':'Potion Explosion!';
        content=potionRemovalPicker(task,choices,reward);
      }
      else content=`<div class="controls">${potionChoiceGroups(task.seat,choices).map(({potion,ids,options})=>
        button('alchemistChoice',tokenChoiceLabel(state,{key:potion.key,label:`Remove 1 · ${potionLocationLabel(task.seat,potion,ids.length)}`},task.seat),
          `data-choice="${options[0].index}"`)).join('')}
        ${allowed.alchemistDone?button('alchemistDone','Finish removing Potions'):''}</div>`;
    }
  } else if(!state.response&&state.alchemistRoll&&!state.cardRoll&&!state.retry){
    labSeat=state.alchemistRoll.seat;
    phase='Upkeep';heading='The Lab II';
    detail='Solution attaches 1 Potion. Composition or Crucible attaches 2. A blank attaches none.';
    content=tray(state.alchemistRoll.dice,labSeat,false)+button('resolveAlchemistLab','Resolve The Lab roll','class="primary"');
  } else if(state.iceFreezeChoice){
    const f=state.iceFreezeChoice;phase='Dice Cube';heading=`${names[f.seat]} chooses a tied lowest die`;detail='The chosen original die will remain frozen for this Roll Phase, unless its Dice Cube is removed.';
    content=chooseDiceTray({dice:state.dice,seat:f.seat},'iceChooseFrozen','Confirm freeze',
      {canPick:(_,i)=>f.candidates.includes(i)});
  } else if(!state.response&&state.wolverineRageRoll&&!state.cardRoll&&!state.retry){
    const t=state.wolverineRageRoll;
    phase='Rage discard · Recovery';
    heading=seatCard(state,t.seat,t.id).name;
    content=tray(t.dice,t.seat,false)+button('resolveRageRecovery','Resolve Recovery roll','class="primary"');
  } else if(!state.response&&state.alphaRoll&&!state.cardRoll&&!state.retry){
    const t=state.alphaRoll;phase='Alpha';heading=`${names[t.seat]} challenges ${names[t.target]}`;detail='If the attacker’s result is lower, remove Alpha. A tie retains it. Each die uses its owner’s Hex and manipulation rules.';content=rollDisplay(rollContext(state))+button('resolveAlpha','Resolve Alpha','class="primary"');
  } else if(state.wolverineIntimidate){
    const t=state.wolverineIntimidate;phase='Intimidate!';heading=`${names[t.target]} chooses`;detail='Discard one card, or receive 4 isolated damage. This discard does not trigger Recovery or Frenzy.';content=state.players[t.target].hand.map(id=>previewableOption(state,t.target,id,button('wolverineIntimidate',`Discard ${seatCard(state,t.target,id).name}`,`data-status="discard" data-index="${id}"`))).join('')+button('wolverineIntimidate','Receive 4 isolated damage','data-status="damage"');
  } else if(!state.response&&state.wolverineGain){
    const t=state.wolverineGain;phase='Gain Rage';heading=`${names[t.seat]} · ${t.amount} incoming Rage`;detail='You may spend Rage first if an effect is available. Excess is lost.';content=cappedGainButton('collectRage',t.seat,'rage',t.amount);
  } else if(!state.response&&state.stormTask&&state.stage==='stormChoices'){
    const t=state.stormTask,h=t.queue[0];phase='Lightning';heading=`${names[t.seat]} places Lightning`;detail=`${h.left} remaining. A second Lightning on an ability removes both and immediately deals 2 isolated damage.`;
    content=abilityTargetPicker(t.seat,storm.places(state),(ability,_,slot)=>{
      const charged=state.players[t.seat].lightningCharges?.[slot];
      return abilityTargetButton('stormPlace',ability,`data-status="${slot}"`,charged?'Overload for 2 damage':'Charge',lightningIndicator(charged));
    })+(allowed.stormPlaceDone?button('stormPlaceDone','Finish placing Lightning','class="primary"'):'');
  } else if(!state.response&&state.rogueGain){
    const t=state.rogueGain;phase='Ionic Energy';heading=`${names[t.seat]} collects Ionic Energy`;detail=`${t.ones} Ionic (1) and ${t.twos} Ionic (2) are waiting. The two values share one stack limit. Spend existing tokens first if eligible, then choose what fits; excess is lost.`;content=rogue.collectChoices(state).map((c,i)=>button('rogueCollect',c.label,`data-choice="${i}"`)).join('');
  } else if(state.rogueRoll&&!state.cardRoll&&!state.retry&&
      (!state.response||state.rogueRoll.kind==='skyward'&&state.response.january==='dice'&&state.response.action?.type==='resolveRogueRoll')){
    const t=state.rogueRoll;
    phase=t.kind==='influence'?'Influence · start of Roll Phase':'Skyward';
    heading=names[t.seat];
    if(t.kind==='influence')detail='Each 1–3 removes one Roll Attempt, then all Influence is removed. These dice may be modified before resolution.';
    content=rollDisplay(rollContext(state))+
      (allowed.rerollSkyward?button('rerollSkyward','Pay 1 CP · reroll own Skyward die'):'')+
      (state.response ? button('passResponse','Pass and resolve','class="primary"') :
        button('resolveRogueRoll','Resolve the roll','class="primary"'));
  } else if(state.psyReveal){
    const t=state.psyReveal;phase='Deft Maneuver';heading=`${names[t.seat]} examines ${names[1-t.seat]}’s hand`;
    content=revealedCardRows(1-t.seat,t.cards)+button('psyRevealDone','Finish examining','class="primary"');
  } else if(!state.response&&state.jeanTask&&state.stage==='jeanChoices'&&!state.cardRoll&&!state.retry){
    const t=state.jeanTask,h=t.queue[0],player=state.players[t.seat];phase='Jean Grey';heading=names[t.seat];
    if(h.kind==='gain'){heading=`Gain ${h.amount} ${statusLabel(h.key)}`;detail=`You hold ${player[h.key]??0}/${statusCap(player,h.key)}. You may spend an eligible token first. Excess is lost.`;content=cappedGainButton('jeanCollect',t.seat,h.key,h.amount);}
    if(h.kind==='passive'){
      heading='Dark Phoenix · matching numbers';
      detail=player.paralyze&&!p.ultimate?'The form passive still applies while Paralyze blocks status effects from the Offensive Ability.':
        'Three matching numbers activate the form passive. Choose the bonus before resolving the Offensive Ability.';
      content=(!p.pure?button('jeanPassive','Add 2 attack damage','data-status="damage"'):'')+button('jeanPassive','Inflict Phoenix Burn','data-status="burn"');
    }
    if(h.kind==='essence'){heading='Essence';content=button('jeanEssence','Gain 2 Flame Blast','data-status="flameBlast"')+button('jeanEssence','Gain 4 Acuity','data-status="acuity"');}
  } else if(!state.response&&state.iceTask&&state.stage==='iceChoices'&&!state.cardRoll&&!state.retry){
    const t=state.iceTask,h=t.queue[0],player=state.players[t.seat];phase='Iceman';heading=names[t.seat];
    if(h.kind==='gain'){
      heading=`Gain ${h.amount} Ice Shard${h.amount===1?'':'s'}`;detail=`You hold ${player.iceShard??0}/5 on your board. You may spend eligible shards first. Excess is lost.`;
      content=cappedGainButton('iceCollect',t.seat,'iceShard',h.amount);
    } else if(h.kind==='store'){
      heading='Store Ice Shards in The Freezer';detail=`The Freezer holds 5 shards; ${h.left} more waiting. You may convert five stored shards into stored Glide, then continue storing the remaining shards.`;
      content=button('iceStoreDone','Keep the stored five · discard the excess','class="primary"');
    } else if(h.kind==='transfer'){
      heading='Transfer tokens from The Freezer';detail='Take any permitted amount, in any order. You may convert five board shards into Glide between transfers. You may also leave tokens stored.';
      const options=iceman.transferOptions(state);
      const shards=options.filter(choice=>choice.key==='shards');
      const glide=options.findIndex(choice=>choice.key==='glide');
      content=indexedAmountEffect({action:'iceTransfer',title:'Ice Shards',token:'iceShard',seat:t.seat,choices:shards,value:c=>c.amount,
        label:c=>`${c.label} · board ${(player.iceShard??0)+c.amount}/5 · Freezer ${player.freezer.shards-c.amount}/5`})+
        (glide<0?'':button('iceTransfer',options[glide].label,`data-choice="${glide}"`))+
        button('iceTransferDone','Finish transferring','class="primary"');
    } else if(h.kind==='chill'){
      heading='Everybody Chill · choose the bonus';detail=`Damage counts board shards, including this ability’s gain. Converting shards after activation does not reduce the saved damage bonus; stored Freezer shards do not count.`;
      content=button('iceChill',`Add ${Math.max(p.iceman.shardSnapshot??0,player.iceShard??0)} damage`,'data-status="damage"')+button('iceChill','Gain 2 Ice Shards and draw 1','data-status="draw"');
    } else if(h.kind==='frost'){
      heading=`Ice to Meet You · ${h.left} Frost outcome(s)`;detail='Choose for each Frost. Glide cannot be spent to make room for another Glide during this ability.';
      content=button('iceFrost','Gain Glide','data-status="glide"')+button('iceFrost','Draw 1','data-status="draw"');
    }
  } else if(!state.response&&state.gambitRoll&&!state.cardRoll&&!state.retry){
    const r=state.gambitRoll;phase=r.kind==='high'?'Upkeep · High Stakes':'Ace explosion';heading=r.kind==='high'?`${names[r.seat]} resolves High Stakes`:r.kind==='heartRoll'?'Heart Ace · healing roll':'Club Ace · damage roll';
    detail=r.kind==='high'?`${r.dice.length} dice. With five dice, any 1 busts the whole ability. Super Charge accelerates any Ace; Spade/Club charges a black Ace; Heart/Diamond charges a red Ace.`:'';
    if(r.kind==='high')highStakes=highStakesReference(r.seat,r.dice.length);
    const rerolls = r.kind==='high' && r.magicLeft
      ? [{type:'gambitMagicReroll',limit:1,label:`Card Magic · reroll selected die · ${r.magicLeft} left`}] : [];
    content=rerollTray({dice:r.dice,seat:r.seat},rerolls)+button('gambitResolveRoll','Resolve roll','class="primary"');
  } else if(!state.response&&state.gambitTask&&state.stage==='gambitSequence'&&!state.cardRoll&&!state.retry){
    const t=state.gambitTask,h=t.queue[0];phase='Gambit';heading=names[t.seat];
    if(h.kind==='accelerate'){
      heading=`Accelerate · ${h.left} remaining`;detail='Allocate this batch before any tokens are placed. Aces cannot be exploded part-way through the batch. You may stop without using the remaining acceleration.';
      content=gambit.available(state,t.seat,h).map(suit=>button('gambitCharge',`${statusLabel(suit)} · ${aceAllocation(state,t.seat,suit,h.allocation[suit]??0)}`,`data-status="${suit}"`)).join('')+button('gambitChargeSkip','Finish this acceleration batch','class="primary"');
    } else if(h.kind==='regain'){
      heading=h.optional===false?`Regain ${h.left} Ace card(s)`:`Regain up to ${h.left} Ace card(s)`;detail='Regained Aces return face up with no charge tokens.';
      content=gambit.regainChoices(state,t.seat,h).map(suit=>aceOption(t.seat,suit,
        button('gambitRegain',`Regain ${statusLabel(suit)}`,`data-status="${suit}"`))).join('')+(h.optional===false?'':button('gambitRegainSkip','Finish regaining','class="primary"'));
    } else if(h.kind==='window'){
      heading='Continue ability effects';detail=h.label;content=button('gambitContinue','Continue','class="primary"');
    } else if(h.kind==='sleight'){
      heading='Sleight of Hand';detail=h.upgraded?'Both choices inflict Disruption.':'The regain choice also inflicts Disruption.';
      content=button('gambitSleight','Accelerate twice','data-status="accelerate"')+button('gambitSleight',h.upgraded?'Regain up to two Aces':'Regain an Ace','data-status="regain"');
    } else if(h.kind==='hand'){
      heading=`Examine ${names[h.target]}’s hand`;detail='Call Your Bluff! accelerates once if the hand contains a Roll Phase Action card.';
      content=revealedCardRows(h.target,h.cards)+button('gambitHandDone','Finish examining','class="primary"');
    } else if(h.kind==='dissolution'){
      heading=`Gain ${h.amount} Dissolution`;detail='You may spend existing Dissolution in your Main Phase before collecting the incoming tokens. Excess above two is lost.';content=cappedGainButton('gambitCollect',t.seat,'dissolution',h.amount);
    } else if(h.kind==='loseCharge'){
      heading='High Stakes bust · remove one charge';detail='Choose an Ace from which to remove one Molecular Acceleration token.';
      content=gambit.suits.filter(k=>state.players[t.seat].aces[k].charge).map(suit=>button('gambitLoseCharge',`Remove one from ${statusLabel(suit)}`,`data-status="${suit}"`)).join('');
    }
  } else if(!state.response&&state.cyclopsTask&&state.stage==='cyclopsSequence'&&!state.cardRoll&&!state.retry){
    const t=state.cyclopsTask,h=t.queue[0];phase='Cyclops';heading=names[t.seat];
    if(h.kind==='then'){
      heading='Before “then”';detail=`${h.label}. You may play eligible Leadership cards first; later bonuses use the cards played by the time they resolve.`;
      content=button('cyclopsContinue','Continue after “then”','class="primary"');
    } else if(h.kind==='gain'){
      heading=`Gain ${h.amount} ${statusLabel(h.key)}`;detail=`You hold ${state.players[t.seat][h.key]??0}/${statusCap(state.players[t.seat],h.key)}. You may spend an eligible token first. Excess is lost.`;
      content=cappedGainButton('cyclopsCollect',t.seat,h.key,h.amount);
    } else if(h.kind==='choice'){
      heading='Hand to Hand · matching numbers';content=button('cyclopsTokenChoice','Gain Battle Plan','data-status="battlePlan"')+button('cyclopsTokenChoice','Gain Support','data-status="support"');
    } else if(h.kind==='hand'){
      heading=`${names[t.seat]} examines ${names[h.target]}’s hand`;
      content=revealedCardRows(h.target,h.cards)+button('cyclopsHandDone','Finish examining','class="primary"');
    } else if(h.kind==='scout'){
      heading='Battle Plan · top three cards';detail=h.picking?'Reveal and add up to one Leadership card to your hand, or skip.':'For each remaining card, discard it or choose it as the next card returned. The first returned card will be on top.';
      content=h.cards.map((card,i)=>previewableOption(state,t.seat,card,`<div class="card-option-body">
        <strong>${seatCard(state,t.seat,card).name}</strong><div class="controls">${h.picking
          ? (cyclops.isLeadership(state,t.seat,card)?button('cyclopsScoutTake','Reveal and take',`data-index="${i}"`):'')
          : button('cyclopsScoutTop','Return next to deck',`data-index="${i}"`)+button('cyclopsScoutDiscard','Discard',`data-index="${i}"`)}</div></div>`)).join('')+(h.picking?button('cyclopsScoutSkip','Take no Leadership card','class="primary"'):'');
      if(h.order.length)detail+=` ${h.order.length} card(s) already ordered.`;
    } else if(h.kind==='defence'){
      heading='Recourse · Blast result';detail='This choice applies once, regardless of the number of Blast symbols.';
      content=button('cyclopsDefenceChoice','Deal 3 return damage','data-status="damage"')+button('cyclopsDefenceChoice','Prevent 2 damage','data-status="prevent"')+(h.optional?button('cyclopsDefenceChoice','No additional effect','data-status="skip"'):'');
    }
  } else if(state.thorOverflow){
    const t=state.thorOverflow;phase='Electrokinesis';heading=`${names[t.seat]} is at the stack limit`;
    detail=`${t.amount} more Electrokinesis waiting. Spend 4 to draw once this turn, then receive the pending tokens, or keep the current 4 and discard the excess.`;
    addEffect('thorOverflowDraw','Spend 4 Electrokinesis · draw a card, then gain the pending tokens');
    content=button('thorOverflowKeep','Accept 0 Electrokinesis · continue','class="primary"',t.seat);
  } else if(!state.response&&state.thorTask&&state.stage==='thorSequence'&&!state.cardRoll){
    const t=state.thorTask,step=t.queue[0];phase='Mjölnir';heading=`${names[t.seat]} chooses the next movement`;
    detail=`Up to ${step.left} further throw/retrieve movements. Each throw deals its own isolated damage before the next choice.`;
    content=button('thorHammerChoice',thor.holder(state,t.seat)===t.seat?'Throw Mjölnir · 1 isolated damage':'Retrieve Mjölnir · gain Electrokinesis','class="primary"')+button('thorHammerStop','Finish moving Mjölnir');
  } else if(state.conjureTask){
    const t=state.conjureTask,opponent=1-t.seat;phase='Conjure';heading=`${names[opponent]} may block Conjure`;
    detail=`${names[t.seat]} wants to gain ${statusLabel(t.choice.status)} from ${names[t.choice.source]}’s leaflet. Discard one card to prevent the gain, or allow it.`;
    content=state.players[opponent].hand.map(id=>previewableOption(state,opponent,id,button('conjureDiscard',`Discard ${seatCard(state,opponent,id).name}`,`data-index="${id}"`))).join('')+button('conjureAllow','Allow the status gain','class="primary"');
  } else if(state.scarletJinx&&!state.cardRoll&&!state.retry&&(!state.response||state.response.action?.type==='resolveScarletJinx')){
    const t=state.scarletJinx;phase='Ability roll';heading=pendingAbility;
    const rule=p.scarlet.jinxUpgrade?'Each Crown adds 1 damage and rerolls that die.':'Base Jinx resolves each symbol effect once; only one Crown rerolls.';
    detail=`${rule} ${t.dice.length} new ${t.dice.length===1?'die':'dice'} to resolve. Resolved dice cannot be changed or matched.${t.left>t.dice.length?' '+(t.left-t.dice.length)+' earlier reroll(s) waiting.':''}${state.response?' '+names[responding]+' may respond or pass.':''}`;
    content=jinxTray(t)+button(state.response?'passResponse':'resolveScarletJinx',state.response?'Pass':'Resolve effect roll','class="primary"');
  } else if(state.lokiTask){
    const t=state.lokiTask.queue[0];phase='Loki';heading=t.kind==='bind'?`Choose an ability to make Spellbound`:'Distribute Bags of Tricks';
    detail=`${names[state.lokiTask.seat]} chooses · ${t.left} remaining.${t.kind==='bind'?' An Ultimate cannot be covered.':' You may choose the same player more than once; stack limit 2.'}`;
    const choices=loki.options(state);
    content=t.kind==='bind'
      ? spellboundPicker(t.target,choices)
      : playerPair(choices.map((choice,i)=>button('lokiChoose',choice.label,`data-choice="${i}"`)));
    if(t.optional)content+=button('lokiSkip','Finish distributing','class="primary"');
  } else if(state.lokiIllusion){
    const t=state.lokiIllusion;phase='Illusion';
    if(t.kind==='arrange'){
      heading=`${names[t.seat]} arranges the hidden cards`;detail='Attacker, look away. Choose the card for the next position, or shuffle all three.';
      if(t.order.length)detail+=' Position 1: '+loki.illusionNames[t.order[0]]+'.';
      content=[0,1,2].filter(i=>!t.order.includes(i)).map(i=>cardOptionRow(
        button('arrangeIllusion',loki.illusionNames[i],`data-index="${i}"`),button('inspect-illusion','View',
          `class="card-preview" data-index="${i}" aria-label="View ${loki.illusionNames[i]}" aria-haspopup="dialog"`)
      )).join('')+button('shuffleIllusion','Shuffle the three cards');
    } else if(t.kind==='pick'){
      heading=`${activeName} chooses a hidden card`;detail='Choose one card to reveal. Loki may suggest a position.';
      content=[0,1,2].map(i=>button('pickIllusion',`<img src="${art.lokiIllusionBack}" alt="" class="illusion-card-back">Card ${i+1}`,`data-index="${i}"`)).join('');
    } else {
      heading=loki.illusionNames[t.result];detail=`${incomingDamage(state)} attack damage remains. Your Defensive Ability can still resolve.`;
      content=`<img src="${art.lokiIllusions[t.result]}" alt="${loki.illusionNames[t.result]}" style="max-width:230px;width:100%;display:block">`+button('finishIllusion','Continue attack','class="primary"');
    }
  } else if(!state.response&&(allowed.rollTrickBag||state.lokiBag&&!state.cardRoll&&!state.retry)){
    const t=state.lokiBag;phase=t?.outwit?'Outwit!':'Upkeep · Bag of Tricks';
    if(t?.kind==='choose'){
      heading=`${names[t.owner]} chooses the result`;detail=`Choose for ${names[t.seat]}.`;
      content=button('chooseTrickBag',`Heal ${t.amount}`, 'data-status="heal"')+button('chooseTrickBag',`Gain ${t.outwit?3:1} CP`,'data-status="cp"')+button('chooseTrickBag',`Receive ${t.amount} damage`,'data-status="damage"');
    } else {
      heading=`${names[t?.seat??state.active]} rolls for ${t?.outwit?'Outwit!':'Bag of Tricks'}`;
      if(t?.outwit)detail='On 1–5, Loki chooses heal 3, gain 3 CP or receive 3 damage. On 6, gain 4 CP.';
      content=t?tray(t.dice,t.seat,false)+button('resolveTrickBag','Resolve roll','class="primary"'):
        testBlankRoll('rollTrickBag',1,state.active)+(state.players[state.active].trickBags??[]).map(b=>button('rollTrickBag',`Roll Bag of Tricks from ${names[b.owner]}`,`data-index="${b.id}"`)).join('');
    }
  } else if(state.premonitionTask){
    const t=state.premonitionTask,player=state.players[t.seat];phase='Income Phase';heading=`${actingName} uses Premonition`;
    if(t.kind==='choose'){
      detail='Choose the normal draw or spend Premonition. After spending tokens, return one of the drawn cards to your deck.';
      addAmounts(t.seat,'choosePremonition','Premonition','premonition',[1,3].filter(amount=>player.premonition>=amount),
        amount=>`Spend ${amount} Premonition · draw ${amount===1?2:3} and return 1`, undefined,true);
      content=button('choosePremonition','Normal Income · draw 1','class="primary" data-amount="0"');
    } else if(t.kind==='return'){
      detail='Return one of these newly drawn cards. Other cards in your hand cannot be returned.';
      content=`<div class="premonition-cards">${t.drawn.map(id=>{
        const name = seatCard(state,t.seat,id).name;
        const placement = (position,label)=>button('returnPremonition',label,
          `data-index="${id}" data-status="${position}" aria-label="Put ${name} on ${position}"`);
        return `<div class="premonition-card">
          ${previewableOption(state,t.seat,id,`<strong>${name}</strong>`)}
          <div class="premonition-placement">${placement('top','Put on top')}${placement('bottom','Put on bottom')}</div>
        </div>`;
      }).join('')}</div>`;
    } else {detail='Income complete.';content=button('completePremonition','Continue to Main Phase','class="primary"');}
  } else if(state.strangeTask&&state.stage!=='sideDamage'){
    const task=state.strangeTask,t=task.queue[0];phase='Spells';heading=t.kind==='prepare'?'Prepare a Spell':t.kind==='cast'?'Cast a Spell':t.kind==='order'?'Order the remaining cards':t.kind==='heal'?'Choose a Hero to heal':t.kind==='dejaTarget'?'Give Déjà Vu to a player':'Remove a status effect';
    if(t.kind==='prepare'||t.kind==='cast')detail=`${t.left} remaining · ${t.zone==='peek'?'among the top five cards':t.zone==='book'?'from the Book of Vishanti':'from your discard pile'}. Resolve this effect completely before choosing another Spell.`;
    if(t.kind==='order')detail='Choose from top to bottom. The remaining cards stay in the order you choose.';
    const choices=doctorStrange.options(state);
    const renderChoice=(choice,i)=>{
      const select=button('strangeChoose',tokenChoiceLabel(state,choice,task.seat),`data-choice="${i}"`);
      return choice.card===undefined?select:previewableOption(state,task.seat,choice.card,select);
    };
    content=t.kind==='remove' ? statusChoicesByHero('strangeChoose',choices)
      : ['heal','dejaTarget'].includes(t.kind) ? playerPair(choices.map(renderChoice)) : choices.map(renderChoice).join('');
    if(t.optional)content+=button('strangeSkip','Continue without this effect','class="primary"');
  } else if(!state.response&&state.cosmicRayRoll&&!state.cardRoll&&!state.retry){
    phase='Cosmic Ray';heading=`${actingName} chooses the damage bonus`;
    const dice = state.cosmicRayRoll.dice;
    content=chooseDiceTray({dice,seat},'chooseCosmicRay',picks=>{
      const [index] = picks;
      return index===undefined ? 'Confirm damage bonus' : `Add ${dieValue(dice[index],state.players[seat])} damage`;
    });
  } else if(!state.response&&state.cosmicRayOverflow&&!state.cosmicRayRoll){
    const t=state.cosmicRayOverflow;
    phase='Cosmic Ray';heading='Make room for Cosmic Ray';
    detail='You are about to gain Cosmic Ray at the stack limit. You may spend an eligible existing token first. Only one Cosmic Ray may be spent per turn.';
    content=cappedGainButton('collectCosmicRay',t.seat,'cosmicRay',t.amount);
  } else if(allowed.resolveCosmicFlare){
    phase='Upkeep · Cosmic Flare';heading=`${actingName} activates Cosmic Flare`;
    detail=`Deal ${state.players[state.active].cosmicFlare} damage to ${names[1-state.active]}, then remove one Cosmic Flare. Damage applies at the end of Upkeep.`;
    content=button('resolveCosmicFlare','Resolve Cosmic Flare','class="primary"');
  } else if(state.widowReveal){
    const r=state.widowReveal;
    phase='Baton Strike II';heading=`${names[r.target]} reveals their hand`;
    content=revealedCardRows(r.target,r.cards)+button('widowRevealDone','Continue','class="primary"');
  } else if(state.widowTask){
    const t=state.widowTask,player=state.players[t.seat];
    phase='Black Widow';heading=t.kind==='covert'?'Spend Covert Ops':t.kind==='order'?'Choose the order of your deck':t.kind==='search'?'Put upgrades into play':'Covert Ops · search your deck';
    if(t.revealed?.length)detail='Revealed upgrades/cards: '+t.revealed.map(id=>seatCard(state,t.seat,id).name).join(', ')+'.';
    if(t.kind==='covert'){
      detail='Put an upgrade from your hand into play for free, or look at the top 3 cards of your deck.';
      content=blackWidow.upgradeChoices(state,t.seat,'hand').map(id=>previewableOption(state,t.seat,id,button('widowHandUpgrade',`Play ${seatCard(state,t.seat,id).name}`,`data-index="${id}"`))).join('')+button('widowPeek','Look at top 3 cards');
    } else if(t.kind==='order'){
      detail+=' Choose the next card from top to bottom.';
      if(t.ordered?.length)detail+=' Chosen: '+t.ordered.map(id=>seatCard(state,t.seat,id).name).join(' → ')+'.';
      content=t.cards.map(id=>previewableOption(state,t.seat,id,button('widowOrder',seatCard(state,t.seat,id).name,`data-index="${id}"`))).join('')+button('widowKeep','Keep remaining order','class="primary"');
    } else {
      if(t.kind==='covertSearch'){
        detail='No upgrades in the top 3. You may reveal these cards and search for an upgrade.';
        content=(t.revealed??[]).map(id=>previewCard(state,t.seat,id,seatCard(state,t.seat,id).name)).join('');
      } else detail=`Choose up to ${t.left} more upgrades. Your deck is shuffled before any passive card draws.`;
      content+=(t.kind==='search'&&!t.left?[]:blackWidow.upgradeChoices(state,t.seat)).map(id=>previewableOption(state,t.seat,id,button('widowSearch',seatCard(state,t.seat,id).name,`data-index="${id}"`))).join('')+button(t.kind==='search'?'widowSearchDone':'widowKeep',t.kind==='search'?'Finish selection and shuffle':'Do not search','class="primary"');
    }
  } else if(!state.response&&state.widowAgility&&!state.cardRoll&&!state.retry){
    phase='Agility';heading=`${actingName} rolls for Agility`;
    content=tray(state.widowAgility.dice,seat,false)+button('resolveAgility','Resolve Agility','class="primary"');
  } else if(allowed.widowBombRoll||state.widowBombRoll&&!state.cardRoll&&!state.retry&&
      (!state.response||state.response.action?.type==='widowBombResolve')){
    phase='Upkeep · Time Bombs';heading=`${activeName} checks Time Bombs`;
    if(state.response?.january==='dice')detail='Change the die or pass.';
    content=state.widowBombRoll
      ?tray(state.widowBombRoll.dice,state.active,false)+(state.response
        ?button('passResponse','Pass','class="primary"'):button('widowBombResolve','Resolve bomb roll','class="primary"'))
      :testBlankRoll('widowBombRoll',1,state.active)+pendingTimeBombs(state).map(b=>button('widowBombRoll',
        tokenChoiceLabel(state,{key:'timeBomb',bombId:b.id,label:`Roll for bomb · 0:0${b.ticks}`},state.active),`data-index="${b.id}"`)).join('');
  } else if(allowed.collectShapeShift){
    const t=state.shapeOverflow;
    phase='Status effect';heading='Collect Shape Shift';
    detail=`${t.amount} incoming. You may spend an eligible Shape Shift first. Excess is lost.`;
    content=cappedGainButton('collectShapeShift',t.seat,'shapeShift',t.amount,2);
  } else if(allowed.collectFeathers){
    const t=state.ravenFeathers;
    phase='Status effect';heading='Collect Feathers';
    detail=`${t.amount} incoming. You may spend eligible Feathers first. Excess is lost.`;
    content=cappedGainButton('collectFeathers',t.seat,'feather',t.amount);
  } else if(state.grimOverflow){
    const t=state.grimOverflow;
    phase='Grim Pursuit';heading='Make room for Grim Pursuit';
    detail=`${t.amount} incoming. You may spend an eligible token first. Excess is lost.`;
    content=cappedGainButton('collectGrim',t.seat,'grim',t.amount);
  } else if(state.tacticalOverflow){
    const t=state.tacticalOverflow;
    phase='Tactical Advantage'; heading=`${actingName} is about to gain Tactical Advantage`;
    detail=`${t.amount} incoming. You may spend eligible tokens first. Excess is lost.`;
    content=cappedGainButton('collectTactical',t.seat,'tactical',t.amount);
  } else if(state.tacticalRemoval){
    phase='Status effect response'; heading=`${actingName} may spend Tactical Advantage`;
    detail='Buh, Bye! removes one token if you have any left.';
    content=button('resolveTacticalRemoval','Resolve Buh, Bye!','class="primary"');
  } else if(state.honorOverflow){
    const t=state.honorOverflow;
    phase='Honor'; heading=`${actingName} is about to gain Honor`;
    detail=`${t.amount} incoming. You may spend eligible Honor first. Excess is lost.`;
    content=cappedGainButton('collectHonor',t.seat,'honor',t.amount);
  } else if(state.bloodOverflow){
    const t=state.bloodOverflow;
    phase='Blood Power'; heading=`${actingName} is about to gain Blood Power`;
    detail=`${t.amount} incoming. You may spend eligible Blood Power first. Excess is lost.`;
    content=cappedGainButton('collectBloodPower',t.seat,'bloodPower',t.amount);
  } else if(state.growth) {
    const g=state.growth;
    phase='Grow Spirits'; heading=g.source;
    detail=g.original?'Grow each original Spirit at most once.':`${g.left} growth ${g.left===1?'step':'steps'} left.`;
    content=growthChoices(state).map(status=>button('growSpirit',status==='seedling'?'Gain Seedling':`Grow ${statusLabel(spiritTypes[spiritTypes.indexOf(status)-1])} into ${statusLabel(status)}`,`data-status="${status}"`)).join('');
    if(allowed.finishGrowth)content+=button('finishGrowth','Finish growing','class="primary"');
  } else if(allowed.jeanSwitch){
    phase='Upkeep · Call of the Phoenix';heading=`${activeName} changes form`;detail='Switching form preserves all status effects. Jean Grey draws at the start of Main Phase 1; Dark Phoenix skips Income.';content=button('jeanSwitch',`Become ${state.players[state.active].darkPhoenix?'Jean Grey':'Dark Phoenix'}`,'class="primary"');
  } else if(allowed.checkPhoenixBurn){
    phase='Upkeep · Phoenix Burn';heading=`${activeName} resolves Phoenix Burn`;detail='Receive 2 damage first, then roll to remove the token. Damage can be prevented normally.';content=button('checkPhoenixBurn','Check Phoenix Burn damage','class="primary"');
  } else if(!state.response&&state.jeanBurnRoll&&!state.cardRoll&&!state.retry){
    phase='Upkeep · Phoenix Burn';heading='Roll to remove Phoenix Burn';detail='A 5 or 6 removes the token. This roll may be modified before it resolves.';
    content=state.jeanBurnRoll.dice
      ?tray(state.jeanBurnRoll.dice,state.jeanBurnRoll.seat,false)+button('resolvePhoenixBurn','Resolve removal roll','class="primary"')
      :testBlankRoll('rollPhoenixBurn',1,seat)+button('rollPhoenixBurn','Roll die','class="primary"');
  } else if(allowed.gambitHighStakes){
    phase='Upkeep · High Stakes';heading='Choose two or five dice';detail='With five dice, any 1 loses every reward and removes one charge token. With two dice, a 1 does not cause a bust.';
    highStakes=highStakesReference(state.active,testRoll?.count);
    content=button('gambitHighStakes','Choose 2 dice','data-amount="2"')+button('gambitHighStakes','Choose 5 dice','data-amount="5"');
  } else if(allowed.gambitTakeDisruption){
    phase='Upkeep · Disruption';heading=`${activeName} resolves Disruption`;detail='Remove the token after choosing. Its two damage joins the other Upkeep damage and can be prevented normally.';
    content=(allowed.gambitPayDisruption?button('gambitPayDisruption','Lose 1 CP'):'')+button('gambitTakeDisruption','Receive 2 Upkeep damage','class="primary"');
  } else if(state.retry) {
    const context=rollContext(state);
    phase=state.retry.remaining?'Tsunami!':'Try, Try Again!'; heading=state.retry.remaining?`${actingName} may reroll up to ${state.retry.remaining} more ${state.retry.remaining===1?"time":"times"}`:`${actingName} can reroll once more`;
    const eligible=diceOwnedBy(context,state.retry.seat,state);
    content=rerollTray(context,[{type:'retryDie',limit:1,canPick:(_,index)=>Boolean(eligible[index])}])+
      button('finishRetry','Keep this roll')+backToCardHand(state.retry.seat);
  } else if(state.mainChoice) {
    const {seat,id,paid}=state.mainChoice;
    phase='Main Phase action'; heading=seatCard(state,seat,id).name;
    const choices = mainTargets(state,seat,id,paid);
    const fields = cardRecipientFields(state,seat,id,choices);
    detail=fields.length>1 ? 'Complete each choice, then confirm.' : 'Choose a target.';
    content=cardRollReference({seat,id},heading) +
      (fields.length ? recipientPanel(seat,id,choices,fields,state.mainChoice)
        : cardSpendPicker(seat,id,choices,'resolveMainChoice') || cardChoiceButtons(seat,choices,'resolveMainChoice')) +
      backToCardHand(seat);
  } else if((statusRequest||offenceToken)&&!state.cardRoll) {
    const source = statusRequest?.token ?? offenceToken;
    const blind = source.token==='blind';
    const rolled = !statusRequest && (state.stage==='blind'||state.seraphRoll?.kind==='blinding');
    const response = rolled && state.response;
    const label = tokenRollLabel(source.token);
    phase='Status effect roll'; heading=label;
    preparedToken = source;
    const declared = statusRequest?.rollType==='activateIcemanGlide' ? abilityName(state.iceGlideTarget) : pendingAbility;
    detail=response ? `Change the ${label} die or pass.` : declared ? `${activeName} announces ${declared}.` : '';
    const dice = rolled ? rollDisplay(rollContext(state)) : testBlankRoll(statusRequest??'accept',1,source.seat);
    const control = statusRequest ? button('roll-request','Roll die','class="primary"')
      : response ? button('passResponse','Pass','class="primary"')
      : rolled ? button(blind?'resolveBlind':'resolveSeraphRoll',`Resolve ${label}`,'class="primary"')
      : button('accept','Roll die','class="primary"');
    content=`<div role="group" aria-label="${label} roll">${dice}</div>${control}`;
  } else if(state.response) {
    phase=['offence','announce'].includes(state.stage)?'Offensive Roll':
      ['defence','defenceResponse'].includes(state.stage)||state.gunContest?.kind==='duel'&&state.stage==='gunContest'?'Defensive Roll':'Response';
    heading=`${names[responding]} can respond`;
    const context=rollContext(state);
    detail=state.response.january==='dice'?'You can change this roll or pass.':
      pendingAbility||'Use a playable card or effect, or pass.';
    content=(state.response.january==='defence'&&state.stage==='defenceResponse'
      ?rerollTray({dice:state.defenceDice,seat:1-state.active},defenceRerolls())
      :context?rollDisplay(context):'')+
      (state.response.january==='defence'&&allowed.rerollDuel?button('rerollDuel','Reroll the defence die'):'')+
      button('passResponse','Pass','class="primary"');
  } else if(state.mesmerizeRoll){
    const effect=state.mesmerizeRoll;
    phase='Status effect roll'; heading='Mesmerize';
    if(effect.choosing){
      const context=rollContext({...state,stage:effect.resume,mesmerizeRoll:null});
      detail='Choose one of the opponent’s dice to reroll.';
      const eligible = diceOwnedBy(context,1-effect.seat,state);
      content=chooseDiceTray(context,'rerollMesmerized','Reroll selected die',{canPick:(_,i)=>Boolean(eligible[i])})+
        button('rerollMesmerized','Keep the current roll','data-index="-1"');
    } else {
      detail='A 5 or 6 lets you reroll one of the opponent’s dice.';
      content=tray(effect.dice,effect.seat,false)+button('resolveMesmerize','Resolve Mesmerize','class="primary"');
    }
  } else if(state.bleedRoll&&!state.cardRoll){
    phase='Upkeep'; heading='Bleed';
    detail='On 1–4, take 1 damage. On 5–6, remove one Bleed.';
    content=tray(state.bleedRoll,state.active,false)+button('resolveBleed','Resolve Bleed','class="primary"');
  } else if(allowed.rollNevermore||state.stage==='ravenNevermoreRoll'&&!state.cardRoll){
    phase='Upkeep';heading='Nevermore';detail=`${activeName} starts their upkeep with Nevermore.`;
    content=state.nevermoreRoll
      ?tray(state.nevermoreRoll.dice,seat,false)+button('resolveNevermore','Resolve Nevermore die','class="primary"')
      :testBlankRoll('rollNevermore',1,state.active)+button('rollNevermore','Roll the Nevermore die','class="primary"');
  } else if(state.cardRoll) {
    phase='Effect roll'; heading=state.cardRoll.id===null?'Wellspring':seatCard(state,state.cardRoll.seat,state.cardRoll.id).name;
    detail=`${names[seat]} can modify the roll before it resolves.`;
    const rerolls=[];
    if (allowed.mysticWildReroll) rerolls.push({type:'mysticWildReroll',limit:mysticBrawler.wildLimit(state)});
    if (allowed.abilityReroll) rerolls.push({type:'abilityReroll',limit:state.cardRoll.ninjaRerolls,
      canPick:value=>heroId(state,seat)===paleLady.id||value!==4&&value!==5});
    content=rerollTray({dice:state.cardRoll.dice,seat:state.cardRoll.roller??seat},rerolls)+
      button('finishCardRoll','Resolve card roll','class="primary"') +
      (Number.isInteger(state.cardRoll.id) ? backToCardHand(state.cardRoll.seat) : '');
  } else if(state.stage==='gunContest') {
    const contest=state.gunContest;
    const duel=contest.kind==='duel';
    phase=duel?'Defensive Roll':'Ability roll';
    heading=duel?`${names[contest.seat]} defends`:pendingAbility;
    if(duel)detail=pendingAbility;
    content=rollDisplay(rollContext(state))+
      `<div class="controls">${allowed.rerollDuel&&januaryEffectAllowed(state,1-state.active,{type:'rerollDuel'})?button('rerollDuel','Reroll the defence die'):''}
      ${button('resolveGunContest','Resolve roll-off','class="primary"')}</div>`;
  } else if(state.stage==='gunReload') {
    phase='Attack Modifier'; heading='Reload';
    detail='Add half the die value, rounded up.';
    content=rollDisplay(rollContext(state))+reloadRerolls(state).map(([key,label])=>
      button('rerollReload',`${label} · reroll`,`data-status="${key}"`)).join('')+
      button('resolveReload','Apply Reload damage','class="primary"');
  } else if(state.stage==='samuraiRoll') {
    phase='Status effect roll'; heading='Back Strike';
    detail='Deal half the die value back to the attacker, rounding up.';
    content=rollDisplay(rollContext(state))+button('resolveBackStrike','Apply Back Strike','class="primary"');
  } else if(state.seraphRoll) {
    const {kind,dice,seat:roller}=state.seraphRoll;
    phase='Status effect roll'; heading=kind==='blinding'?'Blinding Light':'Flight';
    detail=kind==='blinding'?'A 1 cancels the ability. On 2 or 3, halve final damage.':'Roll at least one 6.';
    content=tray(dice,roller,false)+button('resolveSeraphRoll','Resolve roll','class="primary"');
  } else if(state.artRoll) {
    const {kind,dice,seat:roller}=state.artRoll;
    phase=state.artRoll.resume==='upkeep'?'Upkeep':'Bot activation';
    heading={scrap:'Scrap Collector II',nanites:'Clear Nanites',heal:'Heal Bot',freeHeal:'Heal Bot'}[kind];
    content=tray(dice,roller,false)+button('resolveArtRoll','Resolve roll','class="primary"');
  } else if(state.mainAction) {
    phase='Main Phase'; heading=seatCard(state,state.mainAction.seat,state.mainAction.id).name;
    detail=`${actingName} can use an eligible card or effect before this card resolves.`;
    content=button('finishMainCard','Resolve card','class="primary"')+backToCardHand(state.mainAction.seat);
  } else switch (state.stage) {
    case 'tacticalRestart':
      phase='Offensive Roll'; heading='Profiteer';
      content=button('restartTacticalOffence','Begin additional Offensive Roll Phase','class="primary"');
      break;
    case 'offence':
      phase='Offensive Roll';
      heading=`${actingName} rolls`;
      detail=state.budget===0?'Influence removed all Roll Attempts. End this phase, spend Déjà Vu, or play One More Time! to gain a Roll Attempt.':state.players[state.active].decrepify&&state.attempts?'Decrep-ify · hold at least three dice to reroll.':state.attempts ? 'Tap dice to keep them, reroll the rest, or announce an available ability.' : 'Roll all five dice to begin.';
      if(testToggle.checked && editTestFaces && !testRoll) detail='Tap a die to change its face.';
      if(state.stormDice)detail+=` ${state.stormDice.count} borrowed ${HEROES[state.stormDice.hero].name} ${state.stormDice.count===1?"die":"dice"} join the five ordinary dice.`;
      content=offenceTray(seat,allowed)
        + `<div class="controls">${button('roll',state.attempts?(constrictCost(state)?'Reroll · 1 CP':'Reroll'):'Roll dice',`class="primary" ${allowed.roll?'':'disabled'}`)}
        ${button('end','End without an ability',allowed.end?'':'disabled')}</div>`
        + (testAbilityMessage ? `<p role="status">${testAbilityMessage}</p>` : '')
        + offenceAbilities(seat, allowed.declare);
      break;
    case 'announce':
      phase='Ability response'; heading=pendingAbility;
      detail=`${activeName} announces ${pendingAbility}.`;
      content=tray(state.dice,state.active,false)+button('accept','Accept roll','class="primary"');
      break;
    case 'gunDuelChoice':
      phase='Defensive Roll'; heading=abilityName(defenceName(state,seat));
      content=button('chooseDuel','Deal 3 damage','data-choice="0"')+
        button('chooseDuel','Prevent half the incoming damage','data-choice="1"');
      break;
    case 'vampireSearch': {
      phase='Ability choice'; heading=pendingAbility;
      detail='Choose one card to put into your hand. The rest of the deck will be shuffled.';
      const deck=state.players[state.active].deck.slice().sort((a,b)=>seatCard(state,seat,a).name.localeCompare(seatCard(state,seat,b).name));
      content=deck.map(id=>previewableOption(state,seat,id,button('searchVampireDeck',seatCard(state,seat,id).name,`data-index="${id}"`))).join('');
      break;
    }
    case 'vampireChoice':
      phase='Ability choice'; heading=pendingAbility;
      if(p.possessChoice){
        content=button('chooseVampireBenefit','Inflict Bleed','data-choice="0"')+
          button('chooseVampireBenefit','Gain Mesmerize','data-choice="1"');
      }else{
        if(state.players[seat].mesmerize)addEffect('chooseVampireBenefit','Spend Mesmerize · make undefendable','data-choice="1"');
        content=button('chooseVampireBenefit','Keep Mesmerize','class="primary" data-choice="0"');
      }
      break;
    case 'seraphTarget':
      phase='Ability choice'; heading=pendingAbility;
      content=playerTargets('chooseSeraphTarget');
      break;
    case 'purify':
      phase='Ability choice'; heading=pendingAbility;
      detail=`Choose a status to remove from ${names[p.seraphTarget]}.`;
      content=statusKeys.filter(key=>state.players[p.seraphTarget][key]).map(status=>button('resolvePurify',
        tokenChoiceLabel(state,{status,label:`Remove ${statusLabel(status)}`},p.seraphTarget),`data-status="${status}"`)).join('')+
        button('resolvePurify','Continue without removing a status','class="primary"');
      break;
    case 'undeadReady':
      phase='Undead';heading='Roll for activated Undead';
      content=testBlankRoll('rollUndead',state.undeadReady,seat)+button('rollUndead','Roll for Undead','class="primary"');
      break;
    case 'undeadRoll': {
      const pending=state.undeadRoll;
      phase='Undead';heading='Roll for activated Undead';
      const rerolls = pending.rerolls
        ? [{type:'rerollUndead',limit:1,label:`Reroll selected die · ${pending.rerolls} left`}] : [];
      content=rerollTray({dice:pending.dice,seat},rerolls)+button('resolveUndead','Resolve Undead roll','class="primary"');
      break;
    }
    case 'undeadRemove':
      phase='Undead';heading='Choose an Undead to remove';
      content=Object.keys(necromancer.undead).filter(kind=>state.players[seat].undead[kind]).map(kind=>
        button('removeUndead',necromancer.undead[kind].name,`data-status="${kind}"`)).join('');
      break;
    case 'necroChoice': {
      phase='Ability choice';heading=pendingAbility;
      const player=state.players[state.active];
      if(p.explosion){
        addAmounts(seat,'necroChoice','Corpses','corpseDial',effectAmounts(Math.min(p.explosion,player.corpses)),
          amount=>`Spend ${amount} ${amount===1?'Corpse':'Corpses'} · roll ${amount} ${amount===1?'die':'dice'}`,undefined,true);
        content=button('necroChoice','Continue without spending Corpses','class="primary" data-amount="0"');
      }else if(p.shroud){
        const kinds=necromancer.types(player);
        content=kinds.map(kind=>button('necroChoice',`Summon ${necromancer.undead[kind].name}`,`data-status="${kind}"`)).join('');
        if(!kinds.length||p.shroud!=='both')content+=button('necroChoice','Gain 3 Corpses','data-status="corpses"');
      } else content=button('necroChoice','Finish Reanimate','class="primary"');
      break;
    }
    case 'horseRoll':
      phase='Attack Modifier';heading='Grim Pursuit';
      detail=heroId(state,state.horseRoll.seat)===headlessHorseman.id?'Add 1 damage per Horseshoe rolled.':'Add 0 damage. Your dice have no Horseshoes.';
      content=tray(state.horseRoll.dice,seat,false)+button('resolveGrimRoll','Apply Grim Pursuit','class="primary"');
      break;
    case 'horrifyChoice':
      phase='Ability choice';heading=pendingAbility;
      content=button('chooseHorrify','Gain 3 Dreadful','data-status="dreadful"')+
        button('chooseHorrify','Gain Grim Pursuit','data-status="grim"');
      break;
    case 'pantherAbility':
      phase='Ability';heading=pendingAbility;
      content=button('finishPantherAbility','Continue ability','class="primary"');
      break;
    case 'sunGemRoll':
      phase='Main Phase action';heading='Charged Gem';
      content=tray(state.sunGemRoll.dice,state.active,false)+button('resolveChargedGem','Resolve Charged Gem','class="primary"');
      break;
    case 'sunBurstChoice':
      phase='Ability choice';heading=pendingAbility;
      content=button('sunBurstChoice','Gain Charged Gem','data-status="gem"')+
        button('sunBurstChoice','Inflict Sun Marked','data-status="mark"');
      break;
    case 'sunMarked':
      phase='Start of defence';heading='Sun Marked';
      detail=`${activeName} heals 2 if Sun Marked is still on ${names[1-state.active]}.`;
      content=button('resolveSunMarked',state.players[1-state.active].sunMarked?'Resolve Sun Marked':'Continue attack','class="primary"');
      break;
    case 'forgeMine': {
      const task=state.forgeTask, ores=task.cards.filter(forgemaster.oreType);
      phase='The Mines';heading=`${actingName} looks at the top ${task.cards.length} cards`;
      content=task.cards.map(id=>forgemaster.oreType(id)
        ? previewableOption(state,task.seat,id,button('forgeMineChoice',`Reveal ${seatCard(state,task.seat,id).name}`,`data-index="${id}" data-status="one"`))
        : previewCard(state,task.seat,id,seatCard(state,task.seat,id).name)).join('')+
        (task.all&&ores.length>1?button('forgeMineChoice',tokenChoiceLabel(state,{
          tokens:[...new Set(ores.map(id=>oreCardKey(state,task.seat,id)))],label:'Reveal all Ore'
        },task.seat),'data-status="all"'):'')+
        button('forgeMineChoice','Reveal none · gain 1 CP','data-status="none"');
      break;
    }
    case 'forgeOrder':
      phase='The Mines';heading='Return the remaining cards';
      detail='Choose which card goes on the bottom next.';
      content=state.forgeTask.cards.map(id=>previewableOption(state,seat,id,button('forgeOrder',seatCard(state,seat,id).name,`data-index="${id}"`))).join('');
      break;
    case 'forgeSearch':
      phase='Ultimate';heading='Final Touches!';
      content=[...new Map(state.players[state.active].deck.filter(forgemaster.oreType).map(id=>[forgemaster.oreType(id),id])).values()]
        .map(id=>previewableOption(state,state.active,id,button('forgeSearch',`Forge ${seatCard(state,state.active,id).name}`,`data-index="${id}"`))).join('');
      break;
    case 'forgeAbility':
      phase='Ability';heading=pendingAbility;
      content=button('finishForgeAbility','Continue ability','class="primary"');
      break;
    case 'forgeMasterwork': {
      phase='Defensive Roll';heading=abilityName(defenceName(state,seat));
      if (p.armorDoubleLimit===1) detail='You can double one piece.';
      content=forgeArmourPicker(seat);
      break;
    }
    case 'forgeArmor':
      phase='Damage response';heading='Armour';
      content=forgeArmourPicker(seat);
      break;
    case 'duelMove': {
      const {max}=state.duelMovement;
      phase='Footwork';heading=`${actingName} can take up to ${max} ${max===1?'Step':'Steps'}`;
      const player=state.players[seat];
      detail=`Current position · ${footworkPositionLabel(player.footwork)}`;
      content=footworkChoices(seat,duelist.steps(player,max),'duelMove');
      break;
    }
    case 'duelAbility':
      phase='Ability';heading=pendingAbility;
      content=button('finishDuelAbility','Continue ability','class="primary"');
      break;
    case 'guardOffer':
      phase='Attack modifier';heading='Guard Break';
      if(allowed.spendGuardBreak)addEffect('spendGuardBreak','Spend Guard Break and roll');
      content=button('skipGuardBreak','Continue attack','class="primary"');
      break;
    case 'guardBreakRoll':
      phase='Attack modifier';heading='Guard Break';
      content=tray(state.guardBreakRoll,state.active,false)+button('resolveGuardBreak','Resolve Guard Break','class="primary"');
      break;
    case 'druidReady':
      phase='Offensive Roll';heading=pendingAbility;
      detail=p.druid.wildDraw?'Draw a card if you finish this ability in Druid Form.':p.damage?'Cat Form adds 2 damage and inflicts Wound.':'';
      content=button('finishDruidAbility','Continue ability','class="primary"');
      break;
    case 'druidRainfall':
      phase='Ability choice';heading='Rainfall';
      detail='Choose a hero to gain 1 CP and 2 Regenerate.';
      content=playerTargets('druidRainfall');
      break;
    case 'woundRoll':
      phase='Upkeep';heading='Wound';
      content=tray(state.woundRoll,seat,false)+button('resolveWound','Resolve Wound roll','class="primary"');
      break;
    case 'ravenActivate': {
      const task=state.ravenActivation, holder=state.players[task.owner].nevermoreSeat;
      phase='Companion';heading=`${names[task.owner]} activates Nevermore`;
      detail=`${task.left} ${task.left===1?'activation':'activations'} remaining. Nevermore is with ${names[holder]}.`;
      content=button('activateNevermore',`Move Nevermore to ${names[1-holder]}`,`data-status="move" data-target="${1-holder}"`)+
        (holder!==task.owner?button('activateNevermore','Absorb Vitality','data-status="absorb"'):'')+
        button('activateNevermore','Skip this activation','data-status="skip"');
      break;
    }
    case 'ravenDiscard':
      phase='Upkeep';heading='Nevermore forces a discard';
      content=state.players[seat].hand.map(id=>previewableOption(state,seat,id,button('ravenDiscard',seatCard(state,seat,id).name,`data-index="${id}"`))).join('');
      break;
    case 'ravenAttackChoice': {
      const holder=state.players[seat].nevermoreSeat;
      phase='Main Phase action';heading='Nevermore Attack!';
      content=button('ravenAttackChoice',`Heal ${names[holder]} by 2`,'data-status="heal"')+
        button('ravenAttackChoice',`Deal 2 damage to ${names[holder]}`,'data-status="damage"');
      break;
    }
    case 'ravenAbility':
      phase='Ability';heading=pendingAbility;
      content=button('finishRavenAbility','Continue ability','class="primary"');
      break;
    case 'prey':
      phase='Attack modifier';heading='Prey';
      content=state.preyRoll?tray(state.preyRoll,state.active,false)+button('resolvePrey','Resolve Prey roll','class="primary"'):
        (allowed.rollPrey?testBlankRoll('rollPrey',1,state.active)+button('rollPrey','Roll for Prey','class="primary"'):'')+button('skipPrey','Continue attack');
      break;
    case 'petulant':
      phase='Main Phase action';heading='Petulant!';
      content=(state.players[seat].cp?button('resolvePetulant','Pay 1 CP','data-choice="1"'):'')+
        button('resolvePetulant','Let Pale Lady transform','data-choice="0"');
      break;
    case 'paleMoonChoice':
      phase='Ability choice';heading='Full Moon';
      content=button('paleMoonChoice','Gain 1 CP','data-choice="0"')+button('paleMoonChoice','Gain a Moon Shard','data-choice="1"');
      break;
    case 'upkeepAfterDamage':
      phase='Upkeep'; heading='Choose the next removal roll';
      content=upkeepRemovalChoices(state).map(status=>
        button('chooseUpkeepRemoval',status,`data-status="${status}"`)).join('')||
        button('finishUpkeepRemoval','Finish Upkeep','class="primary"');
      break;
    case 'upkeep': {
      phase='Upkeep'; heading=`${activeName} resolves upkeep`;
      const hero=state.players[state.active];
      if(allowed.chooseUpkeepEffect){
        heading='Choose the next Upkeep effect';
        detail='Ordinary damage is applied together at the end of Upkeep.';
        content=januaryUpkeepEffects(state).map(({key,label,amount})=>
          button('chooseUpkeepEffect',amount?`${label} · ${amount} ${key==='Cursed'?'unpreventable ':''}damage`:label,`data-status="${key}"`)).join('');
        break;
      }
      if(allowed.forgeUpkeep){
        heading='The Mines';detail='You may Mine your deck during upkeep.';
        content=button('forgeUpkeep','Mine your deck','data-status="mine"')+button('forgeUpkeep','Skip mining','data-status="skip"');
        break;
      }
      if(allowed.resolveDisarm){
        heading='Disarm';detail='Discard one card or skip your Income Phase.';
        content=hero.hand.map(id=>previewableOption(state,state.active,id,button('resolveDisarm',`Discard ${seatCard(state,state.active,id).name}`,`data-index="${id}" data-status="discard"`))).join('')+
          button('resolveDisarm','Skip Income Phase','data-status="skip"');
        break;
      }
      if(allowed.reposition){
        heading='Reposition';detail=`Current position · ${footworkPositionLabel(hero.footwork)}`;
        content=footworkChoices(state.active,duelist.steps(hero,2,1),'reposition');
        break;
      }
      if(allowed.alchemistUpkeep){
        labSeat=state.active;
        const upgraded=!!hero.upgrades['The Lab'];
        heading=upgraded?'The Lab II':'The Lab';
        content=button('alchemistUpkeep',upgraded?'Roll for The Lab II':'Attach 1 Potion','class="primary"');
        break;
      }
      if(allowed.unearth){
        heading='Unearth';detail='Choose a different ability to cover and gain its Corpses.';
        content=abilityTargetPicker(seat,unearthChoices(hero),(ability,_,slot)=>abilityTargetButton('unearth',ability,
          `data-status="${slot}"`,`+${necromancer.unearth[slot]+Number(!!hero.upgrades[slot])} Corpses`));
        break;
      }
      if(allowed.horseUpkeep){
        heading='Headless Mayhem';
        const move=hero.hauntedHeadSeat===seat
          ?button('horseUpkeep',`Send Haunted Head to ${names[1-seat]} · gain Dreadful`,'data-status="send"')
          :button('horseUpkeep','Bring Haunted Head back','data-status="return"');
        if(hero.dreadful>=4)addEffect('horseUpkeep','Terrorize · spend 4 Dreadful','data-status="terrorize"');
        content=move+button('horseUpkeep','Skip Headless Mayhem','data-status="skip"');
        break;
      }
      detail=[hero.sunDial!==undefined&&!hero.sunDawn&&!state.sunUpkeep?'Dusk increases the Sun Dial by 1.':'',hero.moonShard===3&&!hero.werewolf?'Twilight flips Pale Lady to Werewolf.':'',quickDrawPending(state)?'Quick Draw grants Reload.':'',hero.nyra?.downed?(hero.nyra.hp>=5?'Nyra becomes Active.':'Nyra heals 1 and remains Downed.'):'',hero.bleed&&!state.bleedChecked?`Roll for ${hero.bleed} Bleed.`:'',hero.holyPresence&&!state.holyPresenceChecked?`Holy Presence deals ${hero.holyPresence} damage to ${names[1-state.active]}.`:'',heroId(state,state.active)===7&&!state.fertilized?'Fertilize grows one Spirit.':'',hero.fireMastery?'Lose 1 Fire Mastery.':'',hero.cursed?'Cursed deals 4 unpreventable damage.':'',hero.powderKeg&&!state.pirateKegChecked?'Roll for Powder Keg.':'',cursedPirate.foreignCoins(state,state.active)?'Opponent’s Doubloons deal upkeep damage.':'',hero.burn&&!state.upkeepEvaded?'Burn deals 2 damage.':'',hero.poison&&!state.upkeepEvaded?`Poison deals ${hero.poison} damage.`:'',state.upkeepPrevention?`Chi prevents ${state.upkeepPrevention} damage.`:''].filter(Boolean).join(' ');
      preparedToken = allowed.resolveUpkeep ? upcomingTokenRoll(state,'resolveUpkeep') : null;
      if (preparedToken) {
        heading = tokenRollLabel(preparedToken.token);
        detail = '';
        content = testBlankRoll('resolveUpkeep',preparedToken.count,state.active) +
          button('resolveUpkeep',preparedToken.count===1?'Roll die':'Roll dice','class="primary"');
        break;
      }
      const holyPresence=january2027(state)?selectedJanuaryUpkeepEffect(state)?.key==='holyPresence':
        hero.holyPresence&&!state.holyPresenceChecked;
      if (allowed.resolveUpkeep && !holyPresence) {
        resurrectPending=names.map((_,owner)=>{
          const damage=upkeepIncoming(state,owner)+upkeepUnpreventable(state,owner);
          const heal=owner===state.active?(state.upkeepBagHeal??0)+(state.upkeepDonutHeal??0)+(state.upkeepOceanHeal??0):0;
          return resurrectWarning(owner,damage,bounded(state.players[owner].hp+heal,60));
        }).join('');
      }
      content=(allowed.checkWound?button('checkWound','Resolve a Wound token'):'')+
        (allowed.checkRegenerate?button('checkRegenerate','Resolve Regenerate'):'')+(allowed.collectSynth?button('collectSynth','Use Scrap Collector'):'')+(allowed.clearNanites?button('clearNanites','Check Nanites'):'')+
        (allowed.resolveUpkeep?button('resolveUpkeep',holyPresence?'Apply Holy Presence':'Resolve upkeep','class="primary"'):'');
      break;
    }
    case 'artSpanner':
      phase='Ability roll'; heading=pendingAbility;
      content=amountEffect({action:'chooseSpanner',title:'Synth',token:'synth',seat,
        amounts:state.players[seat].synth?[0,1]:[0],choice:amount=>amount,
        label:amount=>amount?'Spend 1 Synth · roll 3 dice':'Roll one die'});
      break;
    case 'artBuild':
      phase='Ability choice'; heading=pendingAbility;
      content=artificer.buildChoices(state.players[state.active]).map(bot=>button('scratchBuild',`Make Advanced ${artificer.bots[bot]}`,`data-status="${bot}"`)).join('');
      break;
    case 'artFreeBots':
      phase='Ability choice'; heading=pendingAbility;
      content=artificer.freeChoices(state).map(bot=>button('chooseFreeBot',`Activate ${artificer.bots[bot]}`,`data-status="${bot}"`)).join('')+
        (p.freeRequired?'':button('chooseFreeBot','Finish bot activation','data-status="done"'));
      break;
    case 'pirateKegRoll':
      phase='Upkeep'; heading='Powder Keg';
      detail='A 1–2 detonates the keg. A 6 lets you pass it.';
      content=scalarTray(seat)+button('resolvePirateKeg','Resolve Powder Keg','class="primary"'); break;
    case 'pirateChoice': {
      const {kind,seat: chooser}=state.pirateChoice;
      const titles={coins:'Gain Cursed Doubloons',remove:'Shiver Me Timbers',plank:'Walk the Plank',discard:'Choose a card to discard',inspect:'Crow’s Nest!',yoHo:'Yo Ho!',ransom:'Ransom!',passKeg:'Powder Keg'};
      phase='Choice'; heading=titles[kind]; detail=`${actingName} chooses.`;
      if(kind==='inspect'){
        detail='';
        content=revealedCardRows(1-chooser,state.players[1-chooser].hand);
      }
      if(kind==='remove'){
        const choices=cursedPirate.choices(state),total=choices.length-1;
        content=amountEffect({action:'resolvePirateChoice',title:'Cursed Doubloons',token:'doubloon',seat:chooser,
          amounts:choices.map((_,amount)=>amount),choice:amount=>amount,
          label:amount=>`${choices[amount]} · ${total-amount} remaining`});
        break;
      }
      content+=cursedPirate.choices(state).map((label,i)=>{
        const select=button('resolvePirateChoice',label,`data-choice="${i}"`);
        const card=state.players[chooser].hand[i];
        return kind==='discard'&&card!==undefined?previewableOption(state,chooser,card,select):select;
      }).join('');
      break;
    }
    case 'knockdown':
      phase='Knockdown';heading=allowed.begin?`${activeName} can roll`:`${activeName} has Knockdown`;
      content=allowed.begin?button('begin','Start Offensive Roll','class="primary"'):`${button('payKnockdown','Pay 2 CP and roll',allowed.payKnockdown?'class="primary"':'disabled')}${button('skipKnockdown','Skip Offensive Roll')}`;
      break;
    case 'combustion': {
      phase='Combustion';heading='Spend Fire Mastery';
      const max=Math.min(4,state.players[state.active].fireMastery??0);
      addAmounts(seat,'chooseMastery','Fire Mastery','fireMastery',effectAmounts(max),
        amount=>`Spend ${amount} Fire Mastery · deal ${amount*p.combustRate} undefendable damage`,undefined,true);
      content=button('chooseMastery','Continue without spending Fire Mastery','class="primary" data-amount="0"');
      break;
    }
    case 'pickpocket': {
      phase='Pickpocket';heading='Choose opponent CP loss';
      const opponent=1-seat, cp=state.players[opponent].cp, max=Math.min(p.pickLimit,cp);
      content=amountEffect({action:'chooseStolenCP',title:'CP to remove',seat,amounts:[0,...effectAmounts(max)],
        label:amount=>`${names[opponent]} loses ${amount} CP · ${cp-amount} remaining`});
      break;
    }
    case 'sneakOffer':
      phase='Attack modifier';heading='Sneak Attack';
      if(allowed.spendSneak)addEffect('spendSneak','Spend Sneak Attack');
      content=button('skipSneak','Continue without Sneak Attack','class="primary"');
      break;
    case 'sneakRoll':
      phase='Attack modifier';heading='Sneak Attack roll';
      content=scalarTray(seat)+button('resolveSneak','Add die value to damage','class="primary"');
      break;
    case 'dryadResponse':
      phase='Status response'; heading=`${actingName} can prevent an incoming status`;
      content=button('acceptStatuses','Apply ability effects','class="primary"');
      break;
    case 'spiritPayment':
      phase='Ability choice'; heading=pendingAbility;
      detail=p.overgrowth?`Discard up to ${p.spiritCost} Spirits to add 4 damage per Spirit.`:'Discard one Spirit to inflict Barbed Vine.';
      {
        const choices=spiritDiscards(state.players[seat],p.spiritCost);
        content=button('paySpirits','Keep Spirits','class="primary" data-choice="0"');
        if (choices.length>1) {
          const outcome=n=>p.overgrowth?`Add ${n*4} damage`:n?'Inflict Barbed Vine':'Keep Spirits';
          const picker=spiritSpendPicker(seat,choices,stageQuantities(),'paySpirits',outcome,p.overgrowth?undefined:'barbed');
          if (p.overgrowth) content=picker;
          else stageEffects[seat].push(effectChoiceRow('spirits','Spirits',[picker],'decision',undefined,true));
        }
      }
      break;
    case 'overgrowthWells':
      phase='Ability choice'; heading=pendingAbility;
      if(state.players[seat].wellspring)addEffect('finishOvergrowth','Spend Wellspring for undefendable damage','data-choice="1"');
      content=button('finishOvergrowth','Continue with defendable damage','class="primary" data-choice="0"');
      break;
    case 'attackWells':
    case 'defenceWells':
      phase='Status choice'; heading='Give Wellspring';
      content=playerTargets('chooseWells');
      break;
    case 'harvestWells':
      phase='Main Phase'; heading='Give Wellspring';
      content=playerPair(names.map((name,seat)=>button('harvestWells',name,`data-choice="${seat+1}"`)))+
        `<div class="controls">${button('harvestWells','Neither player','data-choice="0"')}${button('harvestWells','Both players','data-choice="3"')}</div>`;
      break;
    case 'ninjaGain':
      phase='Attack modifier'; heading=pendingAbility;
      detail=`Gain ${p.ninjaTokens} Ninjutsu. You may spend existing Ninjutsu first.`;
      content=button('finishNinjaGain','Gain Ninjutsu','class="primary"'); break;
    case 'ninjutsuRoll':
      phase='Attack modifier'; heading='Ninjutsu';
      content=scalarTray(seat)+button('resolveNinjutsu','Resolve Ninjutsu','class="primary"'); break;
    case 'ninjutsuChoice':
      phase='Attack modifier'; heading='Choose a Ninjutsu effect';
      content=scalarTray(seat)+ninjutsuOutcomes(state).map(status=>button('chooseNinjutsu',ninjutsuLabel(status),`data-status="${status}"`)).join(''); break;
    case 'sideDamage':
      phase=state.sideDamage.strangeSpell?'Spell damage':state.sideDamage.cosmicFlare?'Upkeep damage':state.sideDamage.endTurn?'End of turn':state.sideDamage.source==='Barbed Vine'?'End of Roll Phase':state.sideDamage.source==='Powder Keg'?'Powder Keg damage':'Main Phase damage';
      heading=state.sideDamage.source;
      if(state.sideDamage.cosmicFlare)detail='This applies with the other damage at the end of Upkeep.';
      resurrectPending=resurrectWarning(state.sideDamage.seat,sideIncoming(state.sideDamage));
      content=button('resolveSideDamage',state.sideDamage.cosmicFlare?'Confirm Cosmic Flare damage':'Resolve damage','class="primary"'); break;
    case 'paladinReward':
      phase='After damage'; heading='Offensive Stance';
      content=['crit','accuracy'].map(status=>button('choosePaladinReward',`Gain ${statusLabel(status)}`,`data-status="${status}"`)).join('');
      break;
    case 'monkChoice':
      phase='Status choice';heading=`${actingName} chooses a token`;
      detail=state.monkChoice.left>1?`Choose ${state.monkChoice.left} tokens, one at a time.`:'';
      content=`<div class="controls">${button('chooseMonkReward','Gain Evasive','data-status="evasive"')}${button('chooseMonkReward','Gain Cleanse','data-status="cleanse"')}</div>`;
      break;
    case 'effect': {
      phase='Ability roll'; heading=pendingAbility;
      const count=effectDiceCount(p,state.players[state.active]);
      detail=`${actingName} rolls ${count} separate effect ${count===1?'die':'dice'} to determine the ability’s effects.`;
      content=testBlankRoll('rollEffect',count,state.active)+button('rollEffect','Roll for effect','class="primary"'); break;
    }
    case 'effectResponse':
      if(p.effect==='thorChain'){
        phase='Chain Lightning';heading='Choose any two dice';detail=`Their total becomes the attack damage. The separate ${p.thor.chain} collateral damage resolves first.`;
        const dice=effectiveDice(p.effectDice,state.players[state.active]);
        content=chooseDiceTray({dice:p.effectDice,seat:state.active},'chooseThorChain',picks=>
          picks.size===2 ? `Confirm ${[...picks].reduce((total,i)=>total+dice[i],0)} damage` : 'Confirm selected dice', {
            count:2, choice:picks=>thor.chainPairs(dice.length).findIndex(pair=>pair.every(i=>picks.has(i)))
          });
        break;
      }
      phase='Ability roll'; heading=pendingAbility;
      detail=p.effect==='scarletJinx'?
        (p.scarlet.jinxUpgrade?'Every Crown rerolls that die.':'Base Jinx rerolls only one Crown, once per activation.')+' Modify the ability roll or resolve it.':
        'Modify the ability roll or resolve it.';
      const rerolls=[];
      if (allowed.abilityReroll) rerolls.push({type:'abilityReroll',limit:p.ninjaRerolls});
      if (storm.oppReroll(state,state.active)) rerolls.push({type:'stormOppReroll',limit:2,label:'Reroll with Charged Effect'});
      const roll = {dice:p.effectDice,seat:state.active};
      if(allowed.effectRetry){
        const retry = {type:'effectRetry',limit:1};
        if(p.tempestChi)addStageEffect(seat,'tempest-chi','Chi',rerollTray(roll,[{...retry,label:'Spend 1 Chi to reroll selected die'}]));
        else rerolls.push(retry);
      }
      content=rerollTray(roll,rerolls)+button('resolveEffect','Resolve effect roll','class="primary"');
      break;
    case 'targeting':
      if (showdownPending(state)) {
        phase='Ability roll'; heading=pendingAbility;
        content=testBlankRoll('resolveTarget',2,state.active,[state.active,1-state.active])+
          button('resolveTarget','Roll both dice','class="primary"');
      } else if (canPlayEarlyAttackModifier(state,state.active)) {
        phase='Offensive Roll Phase'; heading=pendingAbility;
        content=button('resolveTarget',`Apply effects to ${names[1-state.active]}`,'class="primary"');
      } else {
        phase='Targeting'; heading=`${pendingAbility} targets ${names[1-seat]}`;
        content=button('resolveTarget','Apply ability effects','class="primary"');
      }
      break;
    case 'choice':
      phase='Ability choice'; heading=pendingAbility;
      content=p.ninjaTarget?playerTargets('chooseEffect',(name,target)=>tokenChoiceLabel(state,{target,tokens:['smoke','ninjutsu'],
          label:`Give Smoke Bomb and Ninjutsu to ${name}`},seat))
        :p.retributionTarget?playerTargets('chooseEffect',(name,target)=>tokenChoiceLabel(state,{target,key:'retribution',label:`Give Retribution to ${name}`},seat))
        :p.grantEvasive?playerTargets('chooseEffect',(name,target)=>tokenChoiceLabel(state,{target,key:'evasive',label:`Give Evasive to ${name}`},seat))
        :statusKeys.filter(k=>state.players[state.active][k]).map(k=>button('chooseEffect',
          tokenChoiceLabel(state,{key:k,label:`Remove ${statusLabel(k)}`},state.active),`data-status="${k}"`)).join('')+button('chooseEffect','Keep status effects');
      break;
    case 'preventStatus':
      phase='Defensive Roll'; heading=abilityName(defenceName(state,seat));
      detail='You may prevent one incoming status effect.';
      content=p.incomingStatus.map(k=>button('preventStatus',`Prevent ${statusLabel(k)}`,`data-status="${k}"`)).join('')+button('preventStatus','Continue without prevention');
      break;
    case 'postHit':
      phase='After damage'; heading=`${actingName} can play Head Bash!`;
      content=button('continueHit','Continue to Main Phase 2','class="primary"');break;
    case 'locked':
      phase=p.ultimate ? 'Ultimate damage' : 'Stunned defender';
      heading=`${activeName} resolves ${pendingAbility}`;
      detail=`${names[1-state.active]} cannot respond.`;
      resurrectPending=attackResurrectWarnings();
      content=(allowed.reopenPrey?button('reopenPrey','Use Prey'):'')+button('settle',footworkBonusLabel||(p.damage?'Resolve damage':'Resolve ability'),'class="primary"'); break;
    case 'defenceResponse':
    case 'defence':
      phase='Defensive Roll'; heading=`${actingName} defends`;
      detail=indomitableWill ? `${pendingAbility}.${indomitableWill}` : pendingAbility;
      resurrectPending=attackResurrectWarnings();
      if(state.stage==='defenceResponse'){
        content=rerollTray({dice:state.defenceDice,seat},defenceRerolls());
        content+=button('resolveDefence','Resolve defence','class="primary"');
      } else {
        const kinds=defenceKinds(seat);
        const kind=selectedDefence ?? (kinds.length===1 ? kinds[0] : null);
        let dice='', options='';
        if(allowed.defend && kind){
          const defender=heroRoster[heroId(state,seat)];
          dice=defender.id===gunslinger.id ? testBlankRoll('defend',2,seat,[seat,state.active])
            : testBlankRoll('defend',defender.defenceDiceCount(state.players[seat],kind),seat);
          options=button('defend',`Roll ${abilityName(defenceName(state,seat,kind))}`,`class="primary" data-defence="${kind}"`);
          if(kinds.length>1)options+=button('change-defence','Change defence');
        }else if(allowed.defend){
          heading=`${actingName} chooses a defence`;
          options=kinds.map(option=>button('choose-defence',`Choose ${abilityName(defenceName(state,seat,option))}`,
            `data-defence="${option}"`)).join('');
        }
        content=dice+`<div class="controls">${options}
          ${button('skipDefence',allowed.defend?'Decline defence':'Continue with Shadows')}</div>`;
      } break;
    case 'defenceException':
      phase='Defensive Roll'; heading=`${actingName} may activate a defence`;
      detail=pendingAbility;
      content=button('skipDefence','Skip defence','class="primary"');
      break;
    case 'nyraDamage': {
      phase='Damage assignment'; heading='Huntress and Nyra';
      const total=nyraIncoming(state), companion=state.players[seat];
      detail=`Assign ${total} incoming damage. Nyra has ${companion.nyra.hp} Health${p.nyraDefenceHeal?` and ${p.nyraDefenceHeal} defence healing pending`:''}.`;
      const split=companion.nyraBond&&total>1;
      content=(split?`<div class="nyra-allocation">
        <label for="nyra-damage">Damage assigned to Nyra</label>
        <input id="nyra-damage" type="range" min="1" max="${total-1}" value="1" ${total===2?'disabled':''}>
        <output for="nyra-damage" class="nyra-allocation-preview">
          <span>Huntress <strong id="nyra-huntress-share">${total-1}</strong></span>
          <span>Nyra <strong id="nyra-companion-share">1</strong></span>
        </output>
        ${button('settle','Spend Nyra’s Bond and split damage','class="primary" data-nyra-split="true"')}
      </div>`:'')+`<div class="controls nyra-assign-all">${button('settle',`Huntress takes all ${total}`,'data-amount="0"')}
        ${button('settle',`<span class="token-choice">${nyraIcon(companion.nyra.downed)}<span>Nyra takes all ${total}</span></span>`,
          `data-amount="${total}"`)}</div>`;
      break;
    }
    case 'damage':
      phase='Damage response'; heading=`${actingName} responds`;
      detail=[pendingAbility ? `${pendingAbility}.` : '', shadowAvoids(state)&&p.damage ? `${names[1-state.active]} avoids the attack with Shadows.` : ''].filter(Boolean).join(' ')+indomitableWill;
      resurrectPending=attackResurrectWarnings();
      content=(state.defenceDice.length ? tray(state.defenceDice,seat,false):'')
        +`<div class="controls">${allowed.reopenPrey?button('reopenPrey','Use Prey'):''}${button('settle',footworkBonusLabel||(nyraIncoming(state)?'Assign damage':'Resolve damage'),'class="primary"')}</div>`; break;
    case 'evasion':
      phase='Avoid damage'; heading=tokenRollLabel(state.evasionToken??'evasive');
      detail=state.evasionToken==='smoke'?'A 1–3 avoids the incoming damage.':'A 1 or 2 avoids the incoming damage.';
      content=scalarTray(seat)+button('resolveEvade','Resolve roll','class="primary"'); break;
    case 'spiderAfter':
      phase='After damage';heading='Finish Ensnare';detail='The new Webbed token and its isolated damage have resolved.';content=button('finishSpiderAfter','Conclude the Roll Phase','class="primary"');break;
    case 'deadpoolAbility':
      phase='Deadpool';heading=pendingAbility;content=button('finishDeadpoolAbility','Resolve Deadpool’s printed effects','class="primary"');break;
    case 'deadpoolPrepared':
      phase='Deadpool';heading='Continue the activated ability';content=button('finishDeadpoolPrepared','Continue ability','class="primary"');break;
    case 'deadpoolResolved':
      phase='Deadpool';heading='Finish the ability’s effect roll';content=button('finishDeadpoolResolved','Continue ability','class="primary"');break;
    case 'santaAbility':
      phase='Santa';heading='Resolve Santa’s printed effects';content=button('finishSantaAbility','Continue Santa’s ability','class="primary"');break;
    case 'santaTarget':
      phase=p.santa.contest?'Fireside Chat':'Naughty or Nice';heading=`Target ${names[1-state.active]}`;
      detail=p.santa.contest?'The opponent is targeted before the subsidiary dice are rolled.':naughtyOrNiceDetail;
      content=testBlankRoll('rollSantaAbility',p.santa.contest?2:1,state.active,p.santa.contest?[state.active,1-state.active]:undefined)+button('rollSantaAbility',p.santa.contest?'Roll both dice':'Roll die','class="primary"');break;
    case 'santaPrepared':
      phase='Santa';heading='Continue the activated ability';content=button('finishSantaPrepared','Continue ability','class="primary"');break;
    case 'santaExtraRoll':
      phase='Comfort and Joy!';heading='Additional Offensive Roll Phase';detail='Target the same opponent again. Income is not repeated; effects that expire at the end of the previous Roll Phase have cleared.';content=button('startSantaRoll','Start the additional Roll Phase','class="primary"');break;
    case 'mysticAbility':
      phase='Mystic Brawler';heading=pendingAbility;content=button('finishMysticAbility','Resolve ability effects','class="primary"');break;
    case 'mysticStrongTarget':
      phase='Targeting · Strong Arm';heading=`Strong Arm targets ${names[1-state.active]}`;detail='Both players roll one die after targeting.';content=testBlankRoll('rollMysticContest',2,state.active,[state.active,1-state.active])+button('rollMysticContest','Roll both dice','class="primary"');break;
    case 'mysticPrepared':
      phase='Mystic Brawler';heading=pendingAbility;content=button('finishMysticPrepared','Continue ability','class="primary"');break;
    case 'mysticResolved':
      phase='Mystic Brawler';heading=pendingAbility;content=button('finishMysticResolved','Continue after the effect roll','class="primary"');break;
    case 'krampusAbility':
      phase='Krampus';heading=pendingAbility;content=button('finishKrampusAbility','Resolve ability effects','class="primary"');break;
    case 'krampusPrepared':
      phase='Krampus';heading=pendingAbility;content=button('finishKrampusPrepared','Continue ability','class="primary"');break;
    case 'krampusResolved':
      phase='Krampus';heading=pendingAbility;content=button('finishKrampusResolved','Continue after the effect roll','class="primary"');break;
    case 'alchemistDefence':
      phase='Defensive Potions · attacker priority';heading=`${activeName} may respond`;detail='The defence attachments have resolved. The attacker may use legal effects before Alchemist spends these Potions.';content=button('alchemistDefenceReady','Continue to defensive Potions','class="primary"');break;
    case 'alchemistAbility':
      phase='Alchemist';heading=pendingAbility;detail='Resolve the printed attachments and other effects before spending Potions.';content=button('finishAlchemistAbility','Resolve ability effects','class="primary"');break;
    case 'alchemistPotions':
      phase=state.alchemistSpend.defensive?'Defensive Potions':'End of Offensive Roll Phase';heading='Spend attached Potions';detail='Spend eligible Potions, or keep them for later. Potions removed for The Lab or a card do not activate their effects.';
      stageEffects[responding].push(...potionSpendRows(responding));
      content=button('finishAlchemistPotions','Finish spending Potions','class="primary"');break;
    case 'wolverineAbility':
      phase='Wolverine';heading=pendingAbility;detail='Resolve healing, card draws and Rage before the Attack continues.';content=button('finishWolverineAbility','Continue ability','class="primary"');break;
    case 'wolverineResolved':
      phase='Wolverine';heading=pendingAbility;content=button('finishWolverineResolved','Continue after the effect roll','class="primary"');break;
    case 'wolverineBarrage':
      phase='Barrage';heading='Choose the benefit';content=button('wolverineBarrage','Gain Rage','data-status="rage"')+button('wolverineBarrage','Inflict Alpha','data-status="alpha"');break;
    case 'wolverineSevere':
      phase='Severe Threat II';heading='Mask result';content=button('wolverineSevere','Gain Rage','data-status="rage"')+button('wolverineSevere','Add 3 damage','data-status="damage"');break;
    case 'wolverineRemove':
      phase='Regenerate';heading='Optional status removal';content=wolverine.removalChoices(state).map((choice,i)=>
        button('wolverineRemove',tokenChoiceLabel(state,{...choice,label:`Remove ${choice.label}`},state.active),`data-choice="${i}"`)).join('')+
        button('wolverineRemove','Keep current status effects','data-choice="-1"');break;
    case 'stormCharge': {
      phase='Charged Effect';heading=pendingAbility;
      const charge=p?.storm?.charge;
      const ability=charge&&abilitiesFor(state,state.active,{includeCovered:true}).find(a=>a.charge===charge);
      const effect=stormChargedEffect(ability);
      detail=effect ? `Remove Lightning to use this Charged Effect. <strong>${effect}</strong>`
        : 'Remove Lightning to use the Charged Effect.';
      addEffect('stormUseCharge','Remove Lightning · use Charged Effect');
      content=button('stormKeepCharge','Keep the Lightning','class="primary"');break;
    }
    case 'stormAbility':
      phase='Storm';heading=pendingAbility;detail='Resolve the ability’s printed effects. Lightning Strike! can activate an eligible uncharged ability’s Charged Effect now.';content=button('finishStormAbility','Continue ability','class="primary"');break;
    case 'stormResolved':
      phase='Storm';heading=pendingAbility;content=button('finishStormResolved','Continue after Lightning placements','class="primary"');break;
    case 'rogueAbility':
      phase='Rogue';heading=pendingAbility;content=button('finishRogueAbility','Continue ability','class="primary"');break;
    case 'psyAbility':
      phase='Psylocke';heading=pendingAbility;content=button('finishPsyAbility','Continue ability','class="primary"');break;
    case 'paralyzeAfter':
      phase='Paralyze · ability effects';heading=pendingAbility;detail='Paralyze prevented the status gains. Eligible responses such as Forced! may be played before concluding the Roll Phase.';content=button('finishParalyze','Conclude the Roll Phase','class="primary"');break;
    case 'jeanAbility':
      phase='Jean Grey';heading=pendingAbility;detail='The activation bonus and initial gains have resolved.';content=button('finishJeanAbility','Continue ability','class="primary"');break;
    case 'jeanResolved':
      phase='Jean Grey';heading=pendingAbility;content=button('finishJeanResolved','Continue after the effect roll','class="primary"');break;
    case 'iceAbility':
      phase='Iceman';heading=pendingAbility;content=button('finishIcemanAbility','Continue ability','class="primary"');break;
    case 'iceResolved':
      phase='Iceman';heading=pendingAbility;content=button('finishIcemanResolved','Continue after the effect roll','class="primary"');break;
    case 'iceAfter':
      phase='After damage';heading='Frostbite · conclude the Roll Phase';content=button('finishIcemanAfter','Continue to the end of the Roll Phase','class="primary"');break;
    case 'iceGlideOffer':
      phase='End of Roll Phase';heading=`Glide Path · ${pendingAbility} → ${abilityName(p.iceman.path)}`;
      detail='Spend Glide to activate the connected primary ability against the same opponent. You can convert five board Ice Shards into Glide before making this choice. Glide can only be spent once per turn.';
      if(allowed.spendGlide)addEffect('spendGlide','Spend Glide · activate the connected ability');
      content=button('skipGlide','Continue to Main Phase 2','class="primary"');break;
    case 'iceGlideReady':
      phase='Glide · new Roll Phase';heading=abilityName(state.iceGlideTarget);detail='No dice objective is required. Normal activation, targeting and defence rules still apply.';
      content=button('activateIcemanGlide','Activate the connected ability','class="primary"');break;
    case 'gambitAbility':
      phase='Gambit';heading=pendingAbility;detail='Acceleration and other selected effects have resolved. You may explode a fully charged Ace before continuing, if this ability is an attack.';
      content=button('finishGambitAbility','Continue ability','class="primary"');break;
    case 'cyclopsAbility':
      phase='Cyclops';heading=pendingAbility;detail=`${cyclops.count(state,state.active)} Leadership card(s) played this turn.`;
      content=button('finishCyclopsAbility','Continue ability','class="primary"');break;
    case 'thorAbility':
      phase='Thor';heading=pendingAbility;detail='The hammer movements and status gains have resolved.';
      content=button('finishThorAbility','Continue ability','class="primary"');break;
    case 'spiderCombo':
      phase='Combo';heading=`${activeName} may attack again`;detail='Spend Combo for another Offensive Roll Phase against the same opponent. No Income or Main Phase occurs between these rolls. Combo can only be spent once per turn.';
      if(allowed.spendCombo)addEffect('spendCombo','Spend Combo · start another Offensive Roll Phase');
      content=button('skipCombo','Continue to Main Phase 2','class="primary"');break;
    case 'scarletAbility':
      phase=p.scarletJinxDisplay?'Ability roll':'Scarlet Witch';heading=pendingAbility;
      if(p.scarletJinxDisplay){detail='All Jinx dice have resolved.';content=jinxTray({seat:state.active,dice:[],slots:[],display:p.scarletJinxDisplay});}
      content+=button('finishScarletAbility','Continue ability','class="primary"');break;
    case 'lokiAbility':
      phase='Loki';heading=pendingAbility;content=button('finishLokiAbility','Continue ability','class="primary"');break;
    case 'strangeAbility':
      phase='Ability';heading=pendingAbility;content=button('finishStrangeAbility','Continue ability','class="primary"');break;
    case 'widowAbility':
      phase='Black Widow';heading='Finish resolving the ability';
      content=button('finishWidowAbility','Continue ability','class="primary"');break;
    case 'income':
      phase='Income Phase'; heading=`${activeName} can play Instant Action cards before gaining CP`;
      content=button('collectIncome','Collect income','class="primary"');break;
    case 'main1':
      phase='Main Phase 1'; heading=`${actingName} can play or sell cards`;
      content=incomeSummary(state.income)+button('begin','Start Offensive Roll','class="primary"');break;
    case 'discard':
      phase='Discard Phase'; heading=`${actingName} finishes the turn`;
      detail=allowed.next?'You have six or fewer cards.':'Sell cards until you have six or fewer.';
      content=button('next',`Start ${names[1-seat]}’s turn`,`class="primary" ${allowed.next?'':'disabled'}`);break;
    case 'turnEnd':
      phase='End of turn'; heading='Choose the next end-of-turn effect';
      content=turnEndEffects(state).map(([key,label])=>
        button('chooseTurnEndEffect',label,`data-status="${key}"`)).join('')||
        button('finishTurnEnd',`Start ${names[1-seat]}’s turn`,'class="primary"');
      break;
    case 'main':
      if(state.cards){
        phase='Main Phase 2'; heading=`${actingName} can play or sell cards`;
        content=button('endMain','Go to Discard Phase','class="primary"');break;
      }
      phase='End of Roll Phase'; heading=`${activeName} finishes the turn`;
      detail=state.log[0];
      content=button('next',`Start ${names[1-seat]}’s turn`,'class="primary"'); break;
  }
  if(allowed.evade&&januaryEffectAllowed(state,1-state.active,{type:'evade'})&&incomingDamage(state)>0)addStageEffect(1-state.active,'evasive','Evasive',
    button('evade','Spend Evasive · roll to avoid damage','',1-state.active),'damage');
  if(allowed.evadeReturn)addStageEffect(state.active,'evasive-return','Evasive',
    button('evadeReturn','Spend Evasive · roll to avoid return damage','',state.active),'damage');
  if(spiderMan.canSenseReroll(state,responding)&&januaryEffectAllowed(state,responding,{type:'spiderSenseReroll'})){
    addStageEffect(responding,'spider-sense','Spider-Sense',rerollTray({dice:state.defenceDice,seat:responding},
      [{type:'spiderSenseReroll',limit:state.defenceDice.length,label:'Reroll with Spider-Sense · discard Invisibility'}]),'dice');
  }

  const effects = stageEffects[responding].concat(matchEffects(state, responding,
    (action,label,attrs='')=>button(action,label,attrs,responding)));
  const otherSeat = 1-responding;
  const inlineEffects = inlineEffectSeat(state)===otherSeat ? matchEffects(effectPriorityView(state,otherSeat),otherSeat,
    (action, label, attrs = '') => button(action,label,`data-effect-seat="${otherSeat}" ${attrs}`)) : [];
  const otherEffects = stageEffects[otherSeat].concat(inlineEffects);
  const otherEffectsTitle = allowed.defend && otherSeat === state.active
    ? `${activeName} · effects before the defence roll` : `Available effects · ${names[otherSeat]}`;
  const effectPanels = [];
  effectPanels[responding] = effectPanel(effects, responding, `Available effects · ${names[responding]}`, !content);
  effectPanels[otherSeat] = effectPanel(otherEffects, otherSeat, otherEffectsTitle);
  const playing = state.stage !== 'finished';
  const decisionName = names[decisionSeat];
  const tokenRoll = state.supportReroll ? {token:'support',seat:state.supportReroll.source} :
    testRoll ? testRoll.token : state.stage==='undeadReady'?{token:'undead',seat:state.active}:preparedToken ?? currentTokenRoll(state,allowed);
  const recentTokenResult = !testRoll && !['defence','defenceResponse'].includes(state.stage) &&
    state.gunContest?.kind!=='duel' && lastTokenResult?.next === state
    ? tokenRollReference(lastTokenResult.token) + rollResultTray(lastTokenResult) : '';
  if (testRoll?.token && testRoll.token.token!=='timeBomb') heading = tokenRollLabel(testRoll.token.token);
  if(testRoll?.action?.type==='alchemistLab') labSeat=testRoll.action.effectSeat??responding;
  return `<section class="arena" aria-label="Match actions">
    <div class="phase"><span>Turn ${state.turn} · ${phase}</span><span>${state.stage==='offence' ? `Roll ${state.attempts}/${state.budget}` : ''}</span></div>
    ${playing?`<div class="decision-owner" data-player="${decisionSeat}">
      <strong>${decisionName} to act</strong>
      ${decisionSeat!==state.active?`<span>${activeName}’s turn</span>`:''}
    </div>`:''}
    <h2 tabindex="-1" id="action-title">${heading}</h2>
    ${damageStrip()}
    ${detail&&!testRoll?.token?`<p>${detail}</p>`:''}
    ${state.stage==='upkeep'&&state.upkeepDonutHeal!==undefined ? `<p role="status">${state.upkeepDonutHeal
      ? `Donut · ${state.upkeepDonutHeal} healing queued for the end of Upkeep.` : 'Donut · no healing from the roll.'}</p>` : ''}
    ${testRoll?.token?'':resurrectPending}
    ${state.resurrectNotices?.map(message=>`<p role="status">${message}</p>`).join('')??''}
    ${state.log[0]?.startsWith('Crow’s Nest! · ') ? `<p role="status">${state.log[0]}</p>` : ''}
    ${state.thorWillNotice ? `<p role="status">${state.thorWillNotice.message}</p>` : ''}
    ${preparedToken&&(state.stage==='announce'||state.stage==='blind')&&state.dice.length ? tray(state.dice,state.active,false) : ''}
    ${!statusRequest&&effectPanels.some(Boolean)?`<div class="effect-panels">${effectPanels.join('')}</div>`:''}
    ${tokenRollReference(tokenRoll,heading) ||
      (labSeat!==undefined ? alchemistLabReference(labSeat,heading) : '') ||
      cardRollReference(testRoll?.card ?? rollCardSource(testRoll?.action) ??
        (state.pirateChoice?.kind==='ransom' ? {seat:1-state.pirateChoice.seat,id:29} : null),heading) ||
      scrapCollectorRollReference(heading,testRoll?.action) ||
      aceRollReference(testRoll?.ace ?? gambitAceForRoll(state),heading) ||
      highStakes || defenceReference()+effectAbilityReference(heading)}
    ${p?.paralyzePrevented?.length?`<p>Paralyze prevented: ${p.paralyzePrevented.map(statusLabel).join(', ')}.</p>`:''}
    <div class="decision-actions">${recentTokenResult}${testRoll ? testRollControls(testRoll) :
      content+(canCancelActivation()?activationCancelButton():'')}</div>
    ${actionLog()}
    ${matchTools(statusRequest?.token.seat ?? responding)}
    </section>`;
}

const phaseEffectTitles = {
  mysticTectonic:'Mountain', thorOverflowDraw:'Electrokinesis', chooseVampireBenefit:'Mesmerize',
  spendGuardBreak:'Guard Break', horseUpkeep:'Terrorize', chooseSpanner:'Synth', spendSneak:'Sneak Attack',
  finishOvergrowth:'Wellspring', stormUseCharge:'Charged Effect', spendGlide:'Glide', spendCombo:'Combo'
};
const effectCategories = [
  ['decision','This decision'], ['dice','Dice'], ['damage','Damage'], ['other','Other effects']
];
const effectAmounts = max => Array.from({length:max},(_,i)=>i+1);

function effectChoiceRow(id, title, choices, category = 'other', token, keepHeading = false) {
  return choices.length===1 && !keepHeading ? {id,title,category,control:choices[0]} : {id,title,category,token,choices};
}

function quantityEffectRow(options) {
  const {id,title,category,token,amounts,keepHeading} = options;
  const showHeading = keepHeading || amounts.length>1;
  return effectChoiceRow(id,title,[amountEffect({...options,hideLegend:showHeading})],category,token,showHeading);
}

function amountEffect({action,title,token,amounts,label,seat,outcome,choice,hideLegend=false,renderButton = (type,text,attrs)=>button(type,text,attrs,seat)}) {
  if (!amounts.length) return '';
  const commit=(amount,attrs='')=>renderButton(action,tokenChoiceLabel(state,{key:token,label:label(amount)},seat),
    `data-amount="${amount}"${choice?` data-choice="${choice(amount)}"`:''}${attrs}`);
  if (amounts.length===1) return commit(amounts[0]);
  const name = `effect-amount-${seat}-${action}`;
  const legend = hideLegend?`<legend class="effect-amount-legend-hidden">${title}</legend>`:
    `<legend>${tokenChoiceLabel(state,{key:token,label:title},seat)}</legend>`;
  return effectAmountPicker({name,amounts,legend,outcome},
    (amount,selected)=>commit(amount,` data-effect-commit ${selected?'':'hidden'}`));
}

function effectAmountPicker({name,amounts,legend,outcome,selected=amounts[0],costPicker=false},renderAmount) {
  return `<fieldset class="effect-amount" data-effect-quantity${costPicker?` data-effect-cost-picker="${name}"`:''}>
    ${legend}
    <div class="effect-amount-picks">${amounts.map(amount=>`<label>
      <input type="radio" name="${name}" value="${amount}" ${selected===amount?'checked':''}><span>${amount}${outcome&&amounts.length<=5?` <small>${outcome(amount)}</small>`:''}</span>
      </label>`).join('')}</div>
    ${amounts.map(amount=>renderAmount(amount,selected===amount)).join('')}
    <output class="effect-amount-legend-hidden" data-quantity-announcement aria-live="polite"></output>
  </fieldset>`;
}

function fixedCostControls(name,title,entries,hideLegend=true) {
  const controls = new Map();
  for (const [amount,control] of entries) {
    if (!control) continue;
    if (!controls.has(amount)) controls.set(amount,[]);
    controls.get(amount).push(control);
  }
  const amounts = [...controls.keys()].sort((a,b)=>a-b);
  if (amounts.length<2) return amounts.length ? controls.get(amounts[0]).join('') : '';
  const prior = stageQuantities().costs?.[name];
  const selected = amounts.includes(prior) ? prior : amounts[0];
  const legend = `<legend${hideLegend?' class="effect-amount-legend-hidden"':''}>${title}</legend>`;
  return effectAmountPicker({name,amounts,legend,selected,costPicker:true},(amount,visible)=>
    `<div class="effect-choices" data-amount="${amount}" data-effect-commit ${visible?'':'hidden'}>${controls.get(amount).join('')}</div>`);
}

function indexedAmountEffect({choices,value,label=c=>c.label,...options}) {
  const indexByAmount=new Map(choices.map((choice,index)=>[value(choice),index]));
  return amountEffect({...options,amounts:[...indexByAmount.keys()],choice:amount=>indexByAmount.get(amount),
    label:amount=>label(choices[indexByAmount.get(amount)])});
}

function effectTargets(title, choices, controls, ownerOf) {
  const groups = heroChoiceGroups(choices,(_,index)=>controls[index],ownerOf);
  if (controls.filter(Boolean).length<2) return groups;
  return `<details class="effect-targets"><summary>${title}</summary><div class="effect-choices">${groups}</div></details>`;
}

function effectRowSignature(row) {
  const markup = row.control ?? row.choices.join('');
  // Compare the offered choices. Render-time indices and the faces on display can change without altering them.
  const choices = Array.from(markup.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g), ([,attrs,body])=>{
    const action = attrs.match(/data-action="([^"]+)"/)?.[1];
    if (!action || action.startsWith('inspect-') || action==='pick-reroll-die' || action==='pick-match-die') return '';
    const label = body.replace(/<[^>]*>/g,'').trim().replace(/\s+/g,' ');
    const params = attrs.match(/data-(?:amount|target|status)="[^"]*"/g) ?? [];
    const diceIndex = action==='open-effect-dice' ? Number(attrs.match(/data-index="(\d+)"/)?.[1]) : -1;
    const plan = effectDicePlans[diceIndex];
    const dice = plan?.options.map(({dice,confirm})=>JSON.stringify([dice,confirm])).sort();
    return JSON.stringify([action,label,params,dice]);
  }).filter(Boolean).sort();
  const quantities = Array.from(markup.matchAll(/<option\s+value="([^"]+)"/g), ([,value])=>value);
  return JSON.stringify([choices,quantities,row.id==='mjolnir' ? row.title : undefined]);
}

function effectNoticeCounts(rows, seat, visible) {
  const available = new Map(rows.map(row=>[row.id,effectRowSignature(row)]));
  const seen = effectNotices[seat]?.seen ?? new Map(available);
  if (visible) for (const [id,signature] of available) seen.set(id,signature);
  for (const id of seen.keys()) {
    // Keep the last acknowledged Mjölnir options across temporary priority changes.
    if (id!=='mjolnir' && !available.has(id)) seen.delete(id);
  }
  effectNotices[seat] = {available,seen};
  let added = 0, changed = 0;
  for (const [id,signature] of available) {
    if (!seen.has(id)) added++;
    else if (seen.get(id)!==signature) changed++;
  }
  return {added,changed};
}

function effectPanel(rows, seat, title, initiallyOpen = false) {
  const key = `effects-${state.stage}-${seat}`;
  const open = openEffectPanels.get(key)?.open ?? initiallyOpen;
  const {added,changed} = effectNoticeCounts(rows,seat,open);
  if (!rows.length) return '';
  const saved = openEffectPanels.get(key);
  const notice = added || changed
    ? `<span class="effect-notices">${added?`<span class="effect-notice new">${added} new</span>`:''}${changed?`<span class="effect-notice changed">${changed} changed</span>`:''}</span>`
    : '';
  const expiring = [...new Set(rows.filter(row=>row.category==='decision').map(row=>row.title))];
  const reminder = expiring.length===1 ? `${expiring[0]} available now` : expiring.length ? `${expiring.length} choices for this decision` : '';
  const sections = effectCategories.map(([category,heading])=>{
    const entries = rows.filter(row=>row.category===category);
    if (!entries.length) return '';
    if (category!=='decision') entries.sort((a,b)=>a.title.localeCompare(b.title,'en'));
    const markup = entries.map(({id,title,token,control,choices})=>{
      if (!choices) return `<div class="effect-row">${control}</div>`;
      return `<details class="effect-row" name="${key}" data-effect-row="${id}" ${saved?.row===id?'open':''}>
        <summary>${tokenChoiceLabel(state,{key:token,label:title},seat)}</summary>
        <div class="effect-choices">${choices.join('')}</div></details>`;
    }).join('');
    return `<section class="effect-section"><h3>${heading}</h3>${markup}</section>`;
  }).join('');
  return `<details class="match-effects" data-effect-panel="${key}" data-effect-owner="${seat}" ${open?'open':''}>
    <summary><span>${title}</span> <small>· ${rows.length} ${rows.length===1?'effect':'effects'}</small>${notice}${reminder?`<span class="effect-reminder">${reminder}</span>`:''}</summary>
    <div class="effect-options">${sections}</div></details>`;
}

function matchEffects(state, responding, renderButton) {
  if(state.supportReroll)return [];
  const rows = [];
  const allowed = action => januaryEffectAllowed(state,responding,action);
  if(january2027(state)){
    const render=renderButton;
    renderButton=(type,label,attrs='')=>{
      const action={type,choice:Number(attrs.match(/data-choice="(\d+)"/)?.[1]),status:attrs.match(/data-status="([^"]+)"/)?.[1]};
      return type==='open-effect-dice'||allowed(action)?render(type,label,attrs):'';
    };
  }
  const row = (id, title, control, category = 'other') => {
    if (control) rows.push({id,title,control,category});
  };
  const direct = (action, label, attrs = '', category, id = action) =>
    row(id,label,renderButton(action,label,attrs),category);
  const group = (id, title, controls, category, token, keepHeading) => {
    const choices = controls.filter(Boolean);
    if (choices.length) rows.push(effectChoiceRow(id,title,choices,category,token,keepHeading));
  };
  const fixedCosts = (id,title,token,entries,category='other') => group(id,title,
    [fixedCostControls(`effect-amount-${responding}-${id}`,title,entries)],category,token,true);
  function pickDice(type, title, choices, {mode = 'reroll', context = rollContext(state), byIndex = false} = {}) {
    if (!context) return '';
    const options = choices.flatMap((choice, choiceIndex) => Number.isInteger(choice.index) ? [{
      choiceIndex, confirm:choice.confirm,
      dice:[[choice.index, mode==='change' ? choice.to : null]],
      action:byIndex ? {type,index:choice.index} : {type,choice:choice.choice ?? choiceIndex}
    }] : []).filter(option=>allowed(option.action));
    if (!options.length) return '';
    const index = effectDicePlans.push({context,mode,seat:responding,limit:1,options,title})-1;
    return renderButton('open-effect-dice',title,`data-index="${index}"`);
  }
  const diceAction = (type, title, choices, settings) => row(type,title,pickDice(type,title,choices,settings),'dice');
  const dieChoices = dice => dice?.map((_,index)=>({index})) ?? [];
  const indexed = (action, choices) => choices.map((choice,index)=>renderButton(action,choice.label,`data-choice="${index}"`));
  const amountOptions = (id, action, title, token, values, label, category, outcome) => ({id,action,title,token,
    amounts:allowed({type:action})?values:[],label,category,outcome,seat:responding,renderButton});
  const quantity = (options, keepHeading) => {
    if (options.amounts.length) rows.push(quantityEffectRow({...options,keepHeading}));
  };
  const player = state.players[responding];

  if(!state.psyReveal){
    const onomatopoeia = deadpool.onomChoices(state,responding);
    if(onomatopoeia.length){
      const title = player.curmudgeon ? 'Spend Onomatopoeia' : 'Say a sound · spend Onomatopoeia';
      diceAction('spendOnomatopoeia',title,onomatopoeia,{mode:'change',context:rollContext(deadpool.view(state))});
    }
    if(deadpool.canRps(state,responding))direct('spendRps','Spend RPS · play Rock, Paper, Scissors');
    if(deadpool.canDonut(state,responding))direct('spendDonut','Spend Donut · roll for healing');
    const cheer = santa.cheerChoices(state,responding).map((choice,index)=>({...choice,choice:index}));
    const cheerActions = [];
    for(const {kind,ctx:context} of cheer.length ? santa.contexts(state) : []){
      const available = cheer.filter(choice=>choice.kind===kind);
      const target = kind==='board'?'a board die':'a die';
      cheerActions.push([1,pickDice('spendCheer',`Spend Cheer · reroll ${target}`,available.filter(choice=>choice.cost===1),{context})]);
      cheerActions.push([3,pickDice('spendCheer',`Spend 3 Cheer · set ${target} to 6`,available.filter(choice=>choice.cost===3),{context,mode:'target'})]);
    }
    fixedCosts('cheer','Cheer · change or reroll dice','cheer',cheerActions,'dice');
    if(santa.canNog(state,responding))direct('spendEggNog','Spend 3 Egg Nog · roll for a benefit');
    quantity(amountOptions('ocean','spendOcean','Ocean · gain CP or heal','strengthOcean',mysticBrawler.oceanChoices(state,responding),
      n=>n===1?'Spend 1 Ocean · gain 1 CP':'Spend 2 Ocean · gain 1 CP and heal 2','other',n=>n===1?'+1 CP':'+1 CP · heal 2'),true);
    if(krampus.canGift(state,responding))direct('spendGift','Spend Gift · draw 1 Reject');
    if(!(state.krampusTask&&state.stage==='krampusChoices'&&state.krampusTask.queue[0]?.kind==='free')){
      group('rejects','Activate a Reject',krampus.options(state,responding).map((choice,i)=>
        rejectOption(choice.reject,renderButton('activateReject',choice.label,`data-choice="${i}"`))),'other',undefined,true);
    }
    const lab=potionChoiceGroups(responding,alchemist.labChoices(state,responding)).flatMap(({potion,ids,options})=>{
      const confirm=`Remove 1 · ${potionLocationLabel(responding,potion,ids.length)} and reroll`;
      const seen=new Set();
      return options.flatMap(({choice,index})=>{
        if(seen.has(choice.index)||!allowed({type:'alchemistLab',choice:index}))return [];
        seen.add(choice.index);
        return [{...choice,choice:index,confirm}];
      });
    });
    diceAction('alchemistLab','The Lab · remove a Potion and reroll',lab);
    fixedCosts('rage','Rage · draw or add damage','rage',wolverine.rageChoices(state,responding).map((choice,i)=>{
      const control=renderButton('spendRage',choice.label,`data-choice="${i}"`);
      return [choice.cost,control && (Number.isInteger(choice.card)?previewableOption(state,responding,choice.card,control):control)];
    }));
  }
  const busy = state.deadpoolRps || state.deadpoolTask&&state.stage==='deadpoolChoices' || state.santaGift ||
    state.santaTask&&state.stage==='santaChoices' || state.mysticTask&&state.stage==='mysticChoices' || state.krampusActivation ||
    state.krampusOverflow!==undefined || state.krampusTask&&state.stage==='krampusChoices' ||
    state.alchemistTask&&state.stage==='alchemistChoices' || state.psyReveal || state.wolverineGain || state.wolverineIntimidate ||
    state.stormTask&&state.stage==='stormChoices';
  if(busy) return rows;

  if(storm.canTornado(state,responding))direct('spendTornado',`Spend Tornado · borrow one opposing die (${state.stormDice?.count??0}/5 borrowed)`,'','dice');
  if(storm.canWind(state,responding))direct('spendWindShear',player.ragingWindsTurn===state.turn
    ?'Spend Wind Shear · prevent 4 and deal 4 isolated damage':'Spend Wind Shear · prevent 2 and deal 2 isolated damage','','damage');
  group('ionic','Ionic Energy · add damage',rogue.ionicChoices(state,responding).map(choice=>
    renderButton('spendIonic',choice.label,`data-status="${choice.key}"`)),'damage','ionicEnergy');
  if(rogue.canExpand(state,responding))direct('expandIonic','Pay 1 CP · allow four Ionic tokens this turn','','damage');
  if(rogue.canSkyward(state,responding))direct('spendSkyward','Spend Skyward · both players roll');
  if(rogue.boostLeach(state,responding))direct('rogueLeachBoost','Pay 1 CP · add 1 to Leach die','','dice');
  if(state.rogueGain) return rows;

  const manifest = psylocke.swaps(state,responding);
  group('manifest',`Manifest ${player.manifestDie}`, [
    manifest.length && pickDice('manifestSwap',`Use Manifest ${player.manifestDie} · replace a die`,manifest,
      {mode:'target',byIndex:true,context:{dice:state.dice,seat:responding}}),
    psylocke.canBoost(state,responding) && renderButton('manifestBoost',
      `Use Manifest ${player.manifestDie} · add ${Math.ceil(dieValue(player.manifestDie,player)/2)} attack damage`)
  ], manifest.length?'dice':'damage','manifestDie');
  diceAction('spendInfiltration','Spend Infiltration · reroll a defence die',psylocke.infiltrationChoices(state,responding));
  const acuity = jeanGrey.acuityChoices(state,responding);
  fixedCosts('acuity','Acuity','acuity', [[1,pickDice('spendAcuity','Spend 1 Acuity · reroll a die',acuity)],
    ...indexed('spendAcuity',acuity).flatMap((control,i)=>acuity[i].kind==='reroll'?[]:[[acuity[i].cost,control]])]);
  const flame=jeanGrey.flameChoices(state,responding);
  if(flame.length&&allowed({type:'spendFlameBlast'}))group('flame-blast','Flame Blast · add attack damage',[
    indexedAmountEffect({action:'spendFlameBlast',title:'Flame Blast',token:'flameBlast',seat:responding,
      choices:flame,value:c=>c.cost,hideLegend:true,renderButton})
  ],'damage','flameBlast',true);
  const forceField = jeanGrey.fieldChoices(state,responding);
  const fieldButtons = indexed('spendForceField',forceField);
  const fieldTargets = new Set(forceField.map(choice=>choice.target)).size>1;
  group('force-field','Force Field · prevent damage',
    fieldTargets?[heroChoiceGroups(forceField,(_,i)=>fieldButtons[i])]:fieldButtons,'damage','forceField',fieldTargets);
  if(!state.iceFreezeChoice&&iceman.canConvert(state,responding))direct('iceConvert','Spend 5 board Ice Shards · gain Glide');
  if(!state.iceFreezeChoice&&iceman.canFreezerConvert(state,responding))direct('iceFreezerConvert','Convert 5 stored Ice Shards into stored Glide');
  group('explode-ace','Explode one Ace · Attack Modifier',gambit.canExplode(state,responding).map(suit=>
    renderButton('gambitExplode',`Explode ${statusLabel(suit)}`,`data-status="${suit}"`)),'damage');
  const dissolution = gambit.dissolveChoices(state,responding);
  const dissolutionButtons = indexed('spendDissolution',dissolution);
  group('dissolution','Dissolution · spend tokens',[heroChoiceGroups(dissolution,(_,i)=>dissolutionButtons[i])],
    'other','dissolution',true);
  const support=state.iceFreezeChoice||gambit.forced(state)?[]:cyclops.supportChoices(state,responding);
  const battlePlan=state.iceFreezeChoice||gambit.forced(state)?[]:cyclops.battleChoices(state,responding);
  const supportButtons = indexed('spendSupport',support);
  const supportCost = kind=>support.find(choice=>choice.kind===kind)?.cost;
  fixedCosts('support','Support','support', [
    [supportCost('reroll'),pickDice('spendSupport','Spend Support · reroll one of your dice',support)],
    ...support.flatMap(({kind,cost,index},i)=>kind==='reroll'&&!Number.isInteger(index)?[[cost,supportButtons[i]]]:[]),
    ...['cp','draw'].map(kind=>[supportCost(kind),heroChoiceGroups(support,(choice,i)=>choice.kind===kind?supportButtons[i]:'')])
  ]);
  const recourse=cyclops.canRecourse(state,responding);
  fixedCosts('battle-plan','Battle Plan','battlePlan',[
    ...battlePlan.map(({cost,label},i)=>[cost,
      renderButton('spendBattlePlan',`Spend ${cost} ${cost===1?'token':'tokens'} · ${label}`,`data-choice="${i}"`)]),
    [2,recourse&&renderButton('cyclopsRecourse','Remove 2 Battle Plan · activate Recourse II against this undefendable attack')]
  ],recourse?'damage':'other');
  if(thor.canDraw(state,responding)&&!state.thorOverflow)direct('thorDraw','Spend 4 Electrokinesis · draw a card');
  if(thor.canMove(state,responding))group('mjolnir',`Mjölnir · discard a card to ${thor.holder(state,responding)===responding?'throw':'retrieve'}`,
    player.hand.map((id,i)=>{
      const discard = renderButton('thorPassive',`Discard ${seatCard(state,responding,id).name}`,`data-index="${i}"`);
      return discard && previewableOption(state,responding,id,discard);
    }),'other','mjolnir',true);

  if(state.iceFreezeChoice||gambit.forced(state)||cyclops.choosing(state)||state.thorOverflow||
    state.thorTask&&state.stage==='thorSequence'||state.conjureTask||state.lokiTask||state.lokiIllusion||state.lokiBag?.kind==='choose') return rows;
  diceAction('spendProbability','Spend Probability Manipulation · change a die',scarletWitch.probabilityChoices(state,responding),{mode:'change'});
  diceAction('scarletDefenceChange','Double Trouble II · change a die',scarletWitch.defenceChanges(state,responding),
    {mode:'change',context:{dice:state.defenceDice,seat:responding}});
  if(scarletWitch.canCrackle(state,responding))direct('spendCrackle',
    `Spend Crackle · +${Math.min(3,Math.max(0,scarletWitch.countedStatuses(player)-1))} damage`,'','damage');
  const conjure = scarletWitch.conjureChoices(state,responding);
  const conjureButtons = indexed('spendConjure',conjure);
  group('conjure','Conjure · choose an effect',[
    heroChoiceGroups(conjure,(choice,i)=>choice.kind==='copy'?conjureButtons[i]:'',choice=>choice.source),
    ...conjureButtons.filter((_,i)=>conjure[i].kind==='warp')
  ],'other','conjure',true);
  if(!state.response||state.response.seat===state.active){
    if(sunElf.canGem(state,state.active))direct('spendChargedGem','Spend Charged Gem');
    if(sunElf.canDawn(state,state.active))direct('spendSunDawn',`Use Dawn · +${state.players[state.active].sunDial} damage`,'','damage');
  }
  if(spiderMan.canInvisibility(state,responding))direct('spendInvisibility','Spend Invisibility · activate a Defensive Ability','','damage');
  if(loki.canIllusion(state,responding))direct('spendIllusion',`${names[responding]} · spend Illusion`,'','damage');
  if(doctorStrange.canPrepare(state,state.active))group('vishanti','Book of Vishanti · prepare once per turn',
    state.players[state.active].hand.filter(doctorStrange.isSpell).map(id=>previewableOption(state,state.active,id,
      renderButton('prepareSpell',`Prepare ${doctorStrange.spells[id]}`,`data-index="${id}"`))));
  if((responding===state.active||!state.response||state.response.action)&&doctorStrange.canDeja(state,state.active))
    direct('spendDejaVu',`${names[state.active]} · spend Déjà Vu and restart the roll`,'','dice');
  if(captainMarvel.canRay(state,responding))direct('spendCosmicRay','Spend Cosmic Ray · roll 2 dice');
  diceAction('spendRadiance','Spend Radiance · set a defence die to 6',captainMarvel.radianceDice(state,responding),{mode:'target',byIndex:true});
  if(blackWidow.canCovert(state,responding))direct('spendCovertOps','Spend Covert Ops');
  if(player.agility&&blackWidow.incoming(state,responding))direct('spendAgility','Spend Agility · roll to prevent half damage','','damage');
  if(player.vibraniumSuit&&blackPanther.incoming(state,responding))direct('spendVibraniumSuit','Spend Vibranium Suit · prevent 3 damage','','damage');
  const forge = forgemaster.choices(state,responding).map((choice,i)=>({...choice,choice:i}));
  const forgeActions=[], oreActions=[];
  for(const {label,card,choice,kind,ids,slot,tier} of forge.filter(choice=>choice.index===undefined)){
    const craftLabel = kind==='craft' ? tokenChoiceLabel(state,{
      label:`${label} · spend ${ids.length} Ore`,tokens:[oreCardKey(state,responding,ids[0]),forgeArmorKey(slot,tier)]
    },responding) : label;
    const select=renderButton('forgemasterAction',craftLabel,`data-choice="${choice}"`);
    const control=select && (card===undefined?select:previewableOption(state,responding,card,select));
    if(['draw','deposit'].includes(kind))forgeActions.push(control);
    else oreActions.push([ids?.length??1,control]);
  }
  for(const kind of ['reroll','six']){
    const choices = forge.filter(choice=>choice.kind===kind);
    for(const card of new Set(choices.map(choice=>choice.card))){
      const ore = seatCard(state,responding,card).name;
      const title = `Scrap ${ore} · ${kind==='reroll'?'reroll a die':'set a die to 6'}`;
      const confirm = `Scrap ${ore} and ${kind==='reroll'?'reroll':'set the die to 6'}`;
      const select = pickDice('forgemasterAction',title,choices.filter(choice=>choice.card===card).map(choice=>({...choice,confirm})),
        {mode:kind==='reroll'?'reroll':'target'});
      if(select)oreActions.push([1,previewableOption(state,responding,card,select)]);
    }
  }
  forgeActions.push(fixedCostControls(`effect-amount-${responding}-ore`,'Ore to spend',oreActions,false));
  group('forge','The Mines and The Forge',forgeActions,'other',undefined,true);
  const shapeSeats=responding!==state.active&&state.stage==='announce'&&!state.response&&inlineEffectSeat(state)===null
    ?[responding,state.active]:[responding];
  for(const owner of shapeSeats){
    group(`shape-shift-${owner}`,`${names[owner]} · Shape Shift`,druid.shiftChoices(state,owner).map(form=>
      renderButton('spendShapeShift',`Shift to ${druid.formName(form)} Form`,`data-target="${owner}" data-status="${form}"`)), 'other','shapeshift',true);
  }
  const featherSeats=state.nevermoreRoll&&!state.response&&inlineEffectSeat(state)===null?[state.nevermoreRoll.owner,state.nevermoreRoll.target]:[responding];
  for(const owner of featherSeats){
    fixedCosts(`feathers-${owner}`,`${names[owner]} · Feathers`,'feather',raveness.featherChoices(state,owner).map(option=>[
      option.cost,renderButton('spendFeather',`${option.cost} Feather · ${option.label}`,`data-target="${owner}" data-status="${option.kind}"`)
    ]),'dice');
  }

  const tactical = tacticalChoices(state,responding);
  const tacticalButtons = tactical.map((choice,index)=>{
    const label = `${choice.cost} Tactical Advantage · ${choice.label}`;
    const layout = choice.cost===4?' data-stack-token-label':'';
    return renderButton('spendTactical',choice.kind==='transfer'
      ? tokenChoiceLabel(state,{...choice,label},choice.from) : label,`data-choice="${index}"${layout}`);
  });
  const tacticalActions = tactical.flatMap(({cost,kind},i)=>['transfer','reroll','protect'].includes(kind)?[]:[[cost,tacticalButtons[i]]]);
  const transfers = tacticalButtons.map((control,index)=>tactical[index].kind==='transfer'?control:'');
  tacticalActions.push([1,pickDice('spendTactical','Spend 1 Tactical Advantage · reroll a die',tactical)],
    [4,playerPair(tacticalButtons.filter((_,i)=>tactical[i].kind==='protect'))],
    [4,effectTargets('Spend 4 · transfer a status',tactical,transfers,choice=>choice.from)]);
  if(!state.grimOverflow&&state.stage!=='nyraDamage')fixedCosts('tactical','Tactical Advantage','tactical',tacticalActions,
    state.tacticalOverflow||state.tacticalRemoval?'decision':'other');
  if(state.grimOverflow||state.stage!=='nyraDamage'&&!state.tacticalOverflow&&!state.tacticalRemoval)group('grim','Grim Pursuit',grimChoices(state,responding).map(kind=>
    renderButton('spendGrim',kind==='attempt'?'Grim Pursuit · extra Roll Attempt':'Grim Pursuit · roll for attack damage',`data-status="${kind}"`)),
    state.grimOverflow?'decision':'other','grim',true);
  if(state.grimOverflow||state.stage==='nyraDamage'||state.tacticalOverflow||state.tacticalRemoval) return rows;

  const tokens=tokenChoices(state,responding);
  const corpseActions=[];
  for(const {kind,label,cost} of necroActions(state,responding)){
    if(cost!==undefined)corpseActions.push([cost,renderButton('necroAction',label,`data-status="${kind}"`)]);
    else direct('necroAction',label,`data-status="${kind}"`,
      ['spear','spur','spikes'].includes(kind)?'damage':'other',`undead-${kind}`);
  }
  fixedCosts('corpses','Corpses','corpseDial',corpseActions,state.stage==='necroChoice'?'decision':'other');
  if(canHealNyra(state,responding))direct('healNyra','Nyra’s Bond · heal Nyra by 2');
  diceAction('nyraReroll','Nyra takes 1 damage · reroll a die',dieChoices(nyraRerolls(state,responding)),{byIndex:true});
  fixedCosts('synth','Synth','synth',artificerActions(state,responding).map(({key,label,cost})=>
    [cost,renderButton('artificerAction',label,`data-status="${key}"`)]));
  if(canBackStrike(state,responding))direct('backStrike','Spend Back Strike','','damage');
  quantity(amountOptions('honor','spendHonor','Honor · add damage','honor',effectAmounts(honorChoices(state,responding)),
    n=>`Spend ${n} Honor · +${n===1?1:3} damage`,'damage',n=>`+${n===1?1:3} damage`),true);
  if(canReload(state,responding))direct('spendReload','Spend Reload','','damage');
  if(canMesmerize(state,responding))direct('mesmerize','Spend Mesmerize','','dice');
  const bloodPower = bloodPowerChoices(state,responding);
  const bloodActions = potionStatusChoices(bloodPower).map((choice,index)=>choice?
    renderButton('bloodPower',`${choice.cost} Blood Power · ${choice.label}`,`data-choice="${index}"`):'');
  const removal = bloodActions.map((control,i)=>bloodPower[i].cost===2?control:'');
  const bloodChoices = bloodPower.flatMap(({cost},i)=>cost===2?[]:[[cost,bloodActions[i]]]);
  bloodChoices.push([2,effectTargets('Spend 2 · remove a status',bloodPower,removal)]);
  fixedCosts('blood-power','Blood Power','bloodPower',bloodChoices);
  if(tokens.flight)direct('flight',tokens.flight==='attack'?'Flight · make the attack undefendable':'Flight · avoid incoming damage','','damage');
  diceAction('seedling','Spend Seedling · reroll a die',dieChoices(tokens.seedling),{byIndex:true});
  group('sapling','Sapling',[
    tokens.sapling&&renderButton('sapling','Sapling · heal 1 and gain 1 CP'),
    tokens.saplingDraw&&renderButton('saplingDraw','Sapling · draw for 1 CP')
  ],'other','sapling');
  group('dryad','Dryad',[
    tokens.dryad&&renderButton('dryad','Dryad · add 3 damage'),
    ...tokens.dryadPrevent.map(status=>renderButton('dryadPrevent',`Dryad · prevent ${statusLabel(status)}`,`data-status="${status}"`))
  ], tokens.dryad?'damage':'other','dryad');
  if(tokens.wellspring)direct('wellspring','Spend Wellspring');
  if(tokens.smoke)direct('smoke','Spend Smoke Bomb · roll to avoid damage','','damage');
  if(legal(state).evadeUpkeep)direct('evadeUpkeep','Spend Evasive · roll to avoid Upkeep damage','','damage');
  if(tokens.ninjutsu)direct('ninjutsu','Spend Ninjutsu','','damage');
  if(tokens.evadeSide)direct('evadeSide','Spend Evasive · roll to avoid damage','','damage');
  for(const key of paladinBuffs.filter(key=>tokens[key]))direct(key,`Spend ${statusLabel(key)}`,'','damage');
  const cleanse = tokens.cleanse.flatMap(status=>{
    const choose = (label,index) => renderButton('useCleanse',label,`data-status="${status}"${index===undefined?'':` data-index="${index}"`}`);
    if(status==='spellbound')return (player.boundAbilities??[]).map(b=>choose(`Cleanse Spellbound · ${b.key}`,b.id));
    if(status==='bagOfTricks')return (player.trickBags??[]).map(b=>choose(`Cleanse Bag of Tricks from ${names[b.owner]}`,b.id));
    if(status==='timeBomb')return (player.timeBombTimers??[]).map(b=>choose(tokenChoiceLabel(state,
      {key:status,bombId:b.id,label:`Cleanse Time Bomb 0:0${b.ticks}`},responding),b.id));
    return [choose(tokenChoiceLabel(state,{key:status,label:`Cleanse ${statusLabel(status)}`},responding))];
  });
  group('cleanse','Cleanse · choose a status',cleanse,'other','cleanse');
  const chi = [
    amountOptions('chi','boostChi','Chi · add damage','chi',effectAmounts(tokens.boost),n=>`Spend ${n} Chi · +${n} damage`,'damage'),
    amountOptions('chi','preventChi','Chi · prevent damage','chi',effectAmounts(tokens.prevent),n=>`Spend ${n} Chi · prevent ${n} damage`,'damage')
  ].filter(options=>options.amounts.length);
  if (chi.length===1) quantity(chi[0],true);
  if (chi.length===2) group('chi','Chi · add or prevent damage',chi.map(amountEffect),'damage','chi',true);
  const tithe = titheChoices(state,responding);
  fixedCosts('tithe',abilityName(player.upgrades?.Tithe?'Tithe II':'Tithe'),undefined,[
    [titheDrawCost(player),tithe.draw&&renderButton('titheDraw',`Tithe · draw 1 card for ${titheDrawCost(player)} CP`)],
    [1,pickDice('titheReroll','Tithe · pay 1 CP to reroll a die',dieChoices(tithe.dice),{byIndex:true})]
  ]);
  return rows;
}

function matchTools(responding) {
  if (!state.cards || state.stage === 'finished') return '';
  return `<nav class="match-tools" aria-label="Match references">
    ${boardButton(responding,true)}
    <div class="match-tool-buttons">${state.players.map((_, seat) => {
      const options = handOptions(seat);
      const playable = options.filter(({choices}) => choices.length).length;
      return button('open-hand',`<span>${names[seat]}</span><small>Hand (${options.length}) · <span class="playable-count" data-available="${playable>0}">${playable} playable</span></small>`,
        `data-index="${seat}" data-responding="${seat === responding}" aria-label="Open ${names[seat]}’s hand, ${options.length} ${options.length===1?'card':'cards'}, ${playable} playable" aria-haspopup="dialog"`);
    }).join('')}</div>
  </nav>`;
}

const matchToolsObserver = typeof ResizeObserver==='function' ? new ResizeObserver(([{target}])=>{
  if (match.contains(target)) {
    const height = Math.ceil(target.getBoundingClientRect().height);
    match.style.setProperty('--match-tools-height',`${height}px`);
  }
}) : null;

function matchSnapshot() {
  const undo=currentActivationUndo();
  return {
    ...state,
    uiRollRequest: rollRequest ?? undefined,
    uiActivationUndo: undo && {previous:undo.previous,source:undo.source,defenceChoice:undo.defenceChoice} || undefined,
    uiDefenceChoice: selectedDefence,
    uiBridgeTicket: bridgeTicket,
    uiStartSeat: startSeat,
    uiResultId: resultId,
    uiTestUsed: testUsed,
    uiCapturedResult: capturedResult
  };
}

function downloadJson(value, filename) {
  const blob = new Blob([JSON.stringify(value, null, 2)], {type:'application/json'});
  const link = document.createElement('a');
  const url = URL.createObjectURL(blob);
  try {
    link.href = url;
    link.download = filename;
    document.body.append(link);
    link.click();
  } finally {
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

function downloadMatchSnapshot() {
  if (!state) return;
  const error = document.getElementById('match-export-error');
  error.hidden = true;
  try {
    const exportedAt = new Date().toISOString();
    downloadJson({
      format: 'dice-throne-offline-match-state',
      formatVersion: 1,
      gameVersion,
      exportedAt,
      heroes: heroNames(state),
      match: matchSnapshot()
    }, `dice-throne-match-${exportedAt.replace(/[:.]/g,'-')}.json`);
  } catch {
    error.textContent = 'Could not download the match snapshot. Try again.';
    error.hidden = false;
  }
}

function render() {
  if (!canWriteGame()) return;
  if (state?.deadpoolLucky?.step!=='hope') luckyHopeDraft = undefined;
  if (lastTokenResult?.next !== state) lastTokenResult = undefined;
  if (cardRecipientPicks?.task !== (cardChoiceDraft ?? state?.mainChoice)) cardRecipientPicks = undefined;
  if (state?.stage !== 'offence' || rollRequest?.setup) {
    editTestFaces = false;
    testAbilityMessage = undefined;
  }
  if (state?.stage!=='defence' || rollRequest?.setup || !defenceKinds(1-state.active).includes(selectedDefence)) {
    selectedDefence = undefined;
  }
  effectDicePlans.length = 0;
  // Remember disclosures across match renders and temporary dice screens within the turn.
  if (effectPanelTurn===state?.turn && !rollRequest?.setup) {
    for (const panel of match.querySelectorAll('details[data-effect-panel]')) {
      openEffectPanels.set(panel.dataset.effectPanel,{
        open:panel.open, row:panel.querySelector('[data-effect-row][open]')?.dataset.effectRow,
        scroll:panel.querySelector('.effect-options').scrollTop
      });
    }
  } else {
    openEffectPanels.clear();
    effectPanelTurn = state?.turn;
  }
  const disclosures = new Map(Array.from(match.querySelectorAll('details[data-disclosure]'), detail => [detail.dataset.disclosure,detail.open]));
  if (!state || rollRequest?.setup) {
    match.innerHTML = rollRequest ? rollRequestPanel(rollRequest) :
      '<section class="arena"><h2 id="action-title">Set up a match</h2><p>Choose both heroes in Match setup.</p></section>';
  } else {
    const seat = actor(state);
    const responding = cardActor(state);
    const rolledTokenPriority = january2027(state) && currentTokenRoll(state) && januarySubsidiaryRoll(state);
    const statusRequest = rollRequest && !rollRequest.reveal &&
      ['blind','blindingLight'].includes(rollRequest.token?.token) ? rollRequest : null;
    const offenceToken = !state.cardRoll && !state.retry ? offensiveStatusRoll(state) : null;
    const decisionSeat = cardChoiceDraft?.seat ?? diceEdit?.seat ?? (rollRequest?.token?.seat ??
      (state.response || rolledTokenPriority ? responding
        : state.stage==='announce' && (january2027(state)||offenceToken) ? state.active : seat));
    match.innerHTML = hero(0, decisionSeat, responding) + hero(1, decisionSeat, responding) +
      (rollRequest && !statusRequest ? rollRequestPanel(rollRequest) :
        currentActivationConfirmation() ? activationConfirmationPanel(activationConfirmation) :
          diceEdit ? diceEditorPanel(diceEdit) : cardChoiceDraft ? cardChoicePanel(cardChoiceDraft)
            : arena(seat, responding, decisionSeat, statusRequest, offenceToken));
  }
  if (matchToolsObserver) {
    matchToolsObserver.disconnect();
    const toolbar = match.querySelector('.match-tools');
    if (toolbar) matchToolsObserver.observe(toolbar,{box:'border-box'});
  }
  for (const image of match.querySelectorAll('[data-ability-scan]')) {
    const seat = Number(image.dataset.seat), card = image.dataset.card;
    image.src = card ? cardArtwork(state,seat,Number(card)) : boardImage(state,seat,true);
  }
  for (const detail of match.querySelectorAll('details[data-disclosure]')) {
    detail.open = disclosures.get(detail.dataset.disclosure) ?? detail.open;
  }
  for (const panel of match.querySelectorAll('details[data-effect-panel][open]')) {
    const saved = openEffectPanels.get(panel.dataset.effectPanel);
    if (saved?.scroll) panel.querySelector('.effect-options').scrollTop = saved.scroll;
  }
  if(handDialog.open)renderHand();
  bridgePersistFailed=false;
  captureCompletedResult();
  try {
    if (!saveReadError && (state || rollRequest)) {
      localStorage.setItem(storageKey, JSON.stringify(matchSnapshot()));
      saveWriteError=false;
    }
  } catch {saveWriteError=true;}
  bridgePersistFailed=!!bridgeTicket&&(saveReadError||saveWriteError);
  renderSaveStatus();
  renderBridgeStatus();
}
function viewWithPileCard(view, seat, pile, id) {
  if (pile !== 'deck' && pile !== 'discard') return null;
  const original = view.players[seat];
  const index = original[pile].indexOf(id);
  if (index < 0 || original.hand.includes(id)) return null;
  const player = {...original, [pile]: original[pile].slice(), hand: [...original.hand, id]};
  player[pile].splice(index, 1);
  const players = view.players.slice();
  players[seat] = player;
  return {...view, players};
}

function pileCardChoices(seat, pile, id) {
  const view = viewWithPileCard(state, seat, pile, id);
  return view && canPlayFromHand(view, seat) ? cardChoices(view, seat, id) : [];
}

function canPlayTestCard() {
  return testToggle.checked && state?.cards && state.stage !== 'finished' &&
    !testRoll && !rollRequest && !diceEdit && !currentActivationConfirmation();
}

function canEditTestVitals() {
  return testToggle.checked && state && state.stage !== 'finished' && !testRoll && !rollRequest && !diceEdit && !currentActivationConfirmation();
}

function openTestVitals(seat) {
  testVitalsSeat = seat;
  const player = state.players[seat];
  document.getElementById('test-vitals-title').textContent = `Edit ${names[seat]}’s Health and CP`;
  document.getElementById('test-hp').value = player.hp;
  document.getElementById('test-cp').value = player.cp;
  testVitals.showModal();
}

testVitalsForm.addEventListener('click', event => {
  const step = event.target.closest('button[data-step]');
  if (!step) return;
  const input = document.getElementById(step.dataset.field);
  if (step.dataset.step === 'up') input.stepUp();
  else input.stepDown();
});

testVitalsForm.addEventListener('submit', event => {
  event.preventDefault();
  if (!canEditTestVitals()) return;
  const hp = document.getElementById('test-hp').valueAsNumber;
  const cp = document.getElementById('test-cp').valueAsNumber;
  if (!Number.isInteger(hp) || hp < 1 || hp > 60 || !Number.isInteger(cp) || cp < 0 || cp > 15) return;
  const player = state.players[testVitalsSeat];
  if (player.hp !== hp || player.cp !== cp) {
    activationUndo=activationConfirmation=undefined;
    player.hp = hp;
    player.cp = cp;
    state.log.unshift(`Test mode sets ${names[testVitalsSeat]} to ${hp} Health and ${cp} CP.`);
  }
  testVitals.close();
  render();
  match.querySelector(`button[data-action="test-vitals"][data-index="${testVitalsSeat}"]`)?.focus();
});

testToggle.addEventListener('change', () => {
  if(testToggle.checked && (unfinishedGame()))testUsed=true;
  if (!testToggle.checked) {
    testRoll = null;
    testDraft = undefined;
    editTestFaces = false;
    testAbilityMessage = undefined;
    if (diceEdit?.testCard) diceEdit = null;
    if (cardChoiceDraft?.source) cardChoiceDraft = undefined;
    testCard = null;
  }
  render();
});

function renderHand() {
  const seat=handSeat;
  const player=state.players[seat];
  const cp=`${player.cp} CP`;
  if(handCP.textContent!==cp)handCP.textContent=cp;
  const subversion=testCard?'':subversionCounter(seat);
  if(handSubversion.innerHTML!==subversion)handSubversion.innerHTML=subversion;
  handSubversion.hidden=!subversion;
  if (testCard) {
    const {id, pile} = testCard;
    const choices = pileCardChoices(seat, pile, id);
    handTitle.textContent = seatCard(state, seat, id).name;
    handContent.innerHTML = `<p>${names[seat]} · ${pile === 'deck' ? 'Draw pile' : 'Discard pile'}</p>
      ${choices.length ? button('playCard','Play card',`class="primary" data-index="${id}"`) : '<p>Unavailable in this window.</p>'}`;
    return;
  }
  handTitle.textContent=`${names[seat]}’s hand · ${player.hand.length}`;
  handContent.innerHTML=handPanel();
}

const deckSections = {
  main:'Main Phase', roll:'Roll Phase', instant:'Instant', upgrade:'Upgrades',
  spell:'Spells', rage:'Rage', ore:'Ore', discard:'Discard pile'
};

function renderDeck(seat, location) {
  const hero = heroId(state,seat);
  const player = state.players[seat];
  if (location === 'rejects') {
    const locations = [
      ['In play', player.rejects],
      ['Draw pile', player.rejectDeck],
      ['In discard', player.rejectDiscard]
    ];
    const locationRank=id=>{
      const index=locations.findIndex(([,cards])=>cards.includes(id));
      return index<0?locations.length:index;
    };
    const rejects = krampus.names.map((name,id)=>({name,id})).sort((a,b)=>
      locationRank(a.id)-locationRank(b.id)||a.name.localeCompare(b.name));
    deckTitle.textContent = `${names[seat]}’s Reject deck`;
    fullDeckButton.hidden = true;
    deckContent.innerHTML = `<ul class="deck-card-list" role="list">
      ${rejects.map(({name,id})=>{
        const [label] = locations.find(([,cards])=>cards.includes(id)) ?? [];
        return `<li class="deck-entry"><span>${name}${label ? `<small>${label}</small>` : ''}</span>${previewReject(id)}</li>`;
      }).join('')}
    </ul>`;
    return;
  }
  const {startingSpell, promoId = 33} = heroRoster[hero];
  const pile = location === 'draw' ? player.deck : location === 'discard' ? player.discard : null;
  const pileLabel = location === 'draw' ? 'Draw pile' : 'Discard pile';
  const locations = [
    ['Draw pile', player.deck],
    ['In hand', player.hand],
    ['In discard', player.discard],
    ['Equipped', Object.values(player.upgrades ?? {})],
    ['Covered upgrade', player.coveredUpgrades ?? []],
    ['Prepared', player.spellBook ?? []],
    ['In the Forge', player.forgeOre ?? []]
  ];
  const copies = new Map();
  for (const id of deckCardIds(hero,state.promo)) {
    const card = cardInfo(hero,id);
    const key = JSON.stringify([card.phase, card.name, card.cost]);
    const entry = copies.get(key);
    if (entry) entry.ids.push(id);
    else copies.set(key, {...card, ids:[id]});
  }
  const cards = [...copies.values()].flatMap(({ids, name, phase}) => {
    if (pile) {
      const entries = ids.filter(id => pile.includes(id));
      return entries.length ? [{id:entries[0], ids:entries, name, count:entries.length, section:phase}] : [];
    }
    const count = ids.length;
    const current = locations
      .map(([label, pile]) => [label, ids.filter(id => pile.includes(id)).length])
      .filter(([, quantity]) => quantity > 0);
    const outside = count - current.reduce((total, [, quantity]) => total + quantity, 0);
    if (outside > 0) current.push(['Outside draw pile', outside]);
    const status = current.map(([label, quantity]) => count > 1 ? `${label} ×${quantity}` : label).join(' · ');
    const section = ids.every(id => player.discard.includes(id)) ? 'discard' : phase;
    return [{id: ids[0], ids, name, count, status, section}];
  }).sort((a,b) => a.name.localeCompare(b.name));
  const testButtons = ids => {
    if (!canPlayTestCard()) return '';
    const sources = [['deck', 'Draw pile'], ['discard', 'Discard pile']];
    return sources.filter(([key]) => !pile || player[key] === pile).map(([key, label]) => {
      const id = ids.find(cardId => player[key].includes(cardId));
      if (id === undefined) return '';
      const enabled = pileCardChoices(seat, key, id).length > 0;
      return button('test-pile-card', oreCardLabel(state,seat,id,pile ? 'Play' : `Play from ${label.toLowerCase()}`),
        `data-index="${id}" data-pile="${key}" ${enabled ? '' : 'disabled title="Unavailable in this window"'}`);
    }).join('');
  };
  const cardList = entries => `<ul class="deck-card-list" role="list">
      ${entries.map(({id, ids, name, count, status}) => {
        const controls = testButtons(ids);
        return `<li class="deck-entry">
        <span>${name}${count>1 ? ` ×${count}` : ''}${status ? `<small>${status}</small>` : ''}${id===startingSpell ? '<small>Starts prepared</small>' : id===promoId ? '<small>Promo</small>' : ''}</span>
        ${previewCard(state,seat,id)}
        ${controls ? `<div class="controls test-deck-actions">${controls}</div>` : ''}
      </li>`;
      }).join('')}
    </ul>`;
  deckTitle.textContent = pile ? `${names[seat]} · ${pileLabel} (${pile.length})` : `${names[seat]}’s deck list`;
  fullDeckButton.hidden = !pile;
  deckContent.innerHTML = pile ? cards.length ? cardList(cards) : `<p>${pileLabel} is empty.</p>` :
    Object.entries(deckSections).map(([section, label]) => {
      const entries = cards.filter(card => card.section === section);
      return entries.length ? `<details class="deck-group"><summary>${label}</summary>${cardList(entries)}</details>` : '';
    }).join('');
  deckContent.scrollTop = 0;
}

function openDeck(seat, location) {
  deckSeat = seat;
  renderDeck(seat, location);
  deckDialog.showModal();
  deckContent.scrollTop = 0;
}

function openHeroSheet(seat, openSection) {
  document.getElementById('hero-sheet-title').textContent = names[seat];
  heroSheetContent.innerHTML = heroInformation(seat,heroStatuses(seat),{compact:true,openSection});
  heroSheetContent.scrollTop = 0;
  heroSheet.showModal();
  if (openSection) heroSheetContent.querySelector(`[data-disclosure="${openSection}-${seat}"] > summary`)?.focus();
}

function handleAction(event) {
  if (!canWriteGame()) return;
  const target=event.target.closest('button[data-action], a.discard-link');
  if (!target) return;
  if (target.tagName==='A') event.preventDefault();
  let type=target.dataset.action;
  const index=Number(target.dataset.index);
  if (testToggle.checked && (type.startsWith('test-die-') || type.startsWith('test-dice-'))) {
    handleTestRoll(type, index);
    return;
  }
  if (testRoll) return;
  if (type==='cancel-activation' && canCancelActivation()) {
    cancelActivation({card:activationCardSource(rollRequest?.action)});
    return;
  }
  if (type==='confirm-activation' && currentActivationConfirmation()) {
    state=activationConfirmation.next;
    activationUndo=activationConfirmation=undefined;
    render();
    focusRollAction();
    return;
  }
  if (type==='deadpool-hope-slot'||type==='deadpool-hope-face') {
    if (state?.deadpoolLucky?.step!=='hope') return;
    const draft = luckyHopeDraft ??= {};
    if (type==='deadpool-hope-slot') draft.open = !draft.open;
    else if (draft.open && dieFaces.includes(index)) Object.assign(draft,{face:index,open:false});
    render();
    match.querySelector(`button[data-action="${draft.open?'deadpool-hope-face':'deadpool-hope-slot'}"]`)?.focus();
    return;
  }
  if (type === 'pick-card-recipient' && cardRecipientPicks?.task === (cardChoiceDraft ?? state?.mainChoice)) {
    const task = cardChoiceDraft ?? state.mainChoice;
    if (!task) return;
    const field = target.dataset.field;
    const {seat,id,paid} = task;
    const choices = task.choices ?? mainTargets(state,seat,id,paid);
    if (!cardRecipientFields(state,seat,id,choices).some(({key})=>key===field)) return;
    if (!choices.some(choice=>choice[field]===index)) return;
    cardRecipientPicks.values[field] = index;
    render();
    match.querySelector(`button[data-action="pick-card-recipient"][data-field="${field}"][data-index="${index}"]`)?.focus();
    return;
  }
  if (type==='cancel-card-choice' && cardChoiceDraft) {
    const draft = cardChoiceDraft;
    cardChoiceDraft = undefined;
    returnToCardHand(draft);
    return;
  }
  if (cardChoiceDraft && !['confirm-card-choice','inspect-card','open-forge','inspect-forging','open-spell-book'].includes(type)) return;
  if (type === 'test-edit-faces') {
    if (!testToggle.checked || state.stage !== 'offence' || !state.dice.length || currentActivationConfirmation()) return;
    editTestFaces = !editTestFaces;
    testDraft = undefined;
    render();
    match.querySelector('button[data-action="test-edit-faces"]')?.focus();
    return;
  }
  if (type === 'test-ability') {
    if (testToggle.checked && !rollRequest && !diceEdit && !currentActivationConfirmation()) {
      activationUndo=undefined;
      selectTestAbility(index);
    }
    return;
  }
  if (type === 'test-vitals') {
    if (canEditTestVitals() && [0,1].includes(index)) openTestVitals(index);
    return;
  }
  if (type === 'test-pile-card') {
    const {pile} = target.dataset;
    if (!canPlayTestCard()) return;
    const choices = pileCardChoices(deckSeat, pile, index);
    if (!choices.length) return;
    handSeat = deckSeat;
    testCard = {id: index, pile};
    selectedCard = null;
    deckDialog.close();
    type = 'playCard';
  }
  if (type==='roll-request' && rollRequest && !rollRequest.initiative && !rollRequest.reveal) {
    resolveRollRequest();
    return;
  }
  if (type==='advance-roll' && (rollRequest?.initiative || rollRequest?.reveal)) {
    advanceRollRequest();
    return;
  }
  if (!state || rollRequest?.setup) return;
  if(type==='inspect-token') {
    const entry = heroStatuses(Number(target.dataset.seat))[index];
    if(!entry)return;
    document.getElementById('token-info-title').textContent = entry.label;
    const stack = document.getElementById('token-info-stack');
    stack.textContent = entry.stack ?? '';
    stack.hidden = !entry.stack;
    document.getElementById('token-info-icon').innerHTML = tokenSymbol(entry.label,entry.icon);
    document.getElementById('token-info-note').textContent = entry.note || 'See the hero leaflet for this token’s ability.';
    document.getElementById('token-info').showModal();
    return;
  }
  if(type==='open-hero-details') {
    openHeroSheet(index);
    return;
  }
  if(type==='open-forge') {
    if (state.players[index]?.forgeOre) openHeroSheet(index,'forge');
    return;
  }
  if(type==='open-spell-book') {
    if ([0,1].includes(index) && heroId(state,index)===doctorStrange.id) openHeroSheet(index,'spell-book');
    return;
  }
  if(type==='open-deck') {
    openDeck(index,target.dataset.location);
    return;
  }
  if(type==='open-hand') {
    if(!state.cards||![0,1].includes(index)||state.stage==='finished')return;
    handSeat=index;
    testCard=null;
    selectedCard=null;
    renderHand();
    handDialog.showModal();
    return;
  }
  if(type==='inspect-card') {
    openViewer(Number(target.dataset.seat),false,index);
    return;
  }
  if(type==='select-card') {
    selectedCard=selectedCard===index?null:index;
    renderHand();
    handContent.querySelector(`button[data-action="select-card"][data-index="${index}"]`)?.focus();
    return;
  }
  if(type==='inspect-shoot'){
    const active=state.players[index].shootActive;
    openReference(art.deadpoolShoot[active?0:1],`${names[index]} · Shoot ${active?'Active':'Inactive'}`);
    return;
  }
  if(type==='inspect-rps'){
    if (['first','second'].includes(state.deadpoolRps?.step) && deadpool.hands[index]) {
      openReference(art.deadpoolRps[index],deadpool.hands[index]);
    }
    return;
  }
  if(type==='inspect-illusion'){
    if(state.lokiIllusion?.kind==='arrange' && [0,1,2].includes(index)) {
      openReference(art.lokiIllusions[index],loki.illusionNames[index]);
    }
    return;
  }
  if(type==='inspect-reject'){
    openReference(art.krampusRejects[index],krampus.names[index]);
    return;
  }
  if(type==='inspect-forging'){
    const key=target.dataset.status;
    openReference(art[key],key==='mining'?'Mining rules':'Crafting rules');
    return;
  }
  if(type==='inspect-freezer'){
    openReference(art.icemanFreezer,'The Freezer');
    return;
  }
  if(type==='inspect-ace'){
    const seat=Number(target.dataset.seat);
    openReference(art.gambitAces[index],`${names[seat]} · ${statusLabel(gambit.suits[index])} Ace`);
    return;
  }
  if(type==='inspect-undead'){
    openReference(art.undeadLeaflet,'Undead reference');
    return;
  }
  if (type==='inspect-board' || type==='inspect-leaflet') {
    openViewer(index,type==='inspect-leaflet');
    return;
  }
  if (type==='status') {
    if (desktopViewer.matches) return;
    const note=document.getElementById(target.getAttribute('aria-controls'));
    note.hidden=!note.hidden;
    target.setAttribute('aria-expanded',String(!note.hidden));
    return;
  }
  if (diceEdit) {
    handleDiceEditor(type,index,target.dataset.choice);
    return;
  }
  if (rollRequest||currentActivationConfirmation()) return;
  if (type==='forge-armour-double-both') {
    if (state.stage!=='forgeMasterwork') return;
    const picks = {helm:2,shield:2};
    const choices = forgemaster.armorChoices(state,true);
    if (!allocationOptions(choices,forgeArmourSlots,forgeArmourMode,picks).length) return;
    stageQuantities().armour = picks;
    render();
    match.querySelector('button[data-action="forge-armour-double-both"]')?.focus({preventScroll:true});
    return;
  }
  if (type==='choose-defence'||type==='change-defence') {
    if (state.stage!=='defence'||!legal(state).defend) return;
    const kinds=defenceKinds(1-state.active);
    const choosing=type==='choose-defence';
    if (kinds.length<2 || choosing&&!kinds.includes(target.dataset.defence)) return;
    selectedDefence=choosing ? target.dataset.defence : undefined;
    testDraft = undefined;
    render();
    match.querySelector(`button[data-action="${choosing?'defend':'choose-defence'}"]`)?.focus();
    return;
  }
  if (type==='open-effect-dice') {
    const plan = effectDicePlans[index];
    if (!plan) return;
    const seat = target.dataset.effectSeat===undefined ? undefined : Number(target.dataset.effectSeat);
    diceEdit={...plan,picks:new Map(),effect:{index,seat}};
    render();
    focusRollAction();
    return;
  }
  if (type==='select-potion'||type==='back-to-potions') {
    const potion=target.dataset.status, task=state.alchemistTask;
    if (state.stage!=='alchemistChoices'||task?.queue[0]?.kind!=='attach'||
        type==='select-potion'&&!alchemist.taskChoices(state).some(choice=>choice.key===potion)) return;
    selectedPotion=type==='select-potion'?potion:undefined;
    render();
    focusRollAction();
    return;
  }
  const diceGroup = target.dataset.diceGroup;
  if (type==='pick-reroll-die'||type==='pick-match-die') {
    const picks = dicePicks.get(diceGroup) ?? new Set();
    if (picks.has(index)) picks.delete(index);
    else {
      if (Number(target.dataset.limit)===1) picks.clear();
      picks.add(index);
    }
    dicePicks.set(diceGroup,picks);
    render();
    match.querySelector(`button[data-action="${type}"][data-index="${index}"][data-dice-group="${diceGroup}"]`)?.focus({preventScroll:true});
    return;
  }
  if (type==='sell' && (handSeat!==state.active || !canPlayFromHand(state, handSeat))) return;
  // Direct Reject activation controls use the activating owner, not the last
  // opened hand. Route the play through the same standard card action.
  const directRejectCard=type==='play-reject-card';
  const rejectCardSeat=directRejectCard?state.krampusActivation?.seat:undefined;
  if(directRejectCard){
    if(rejectCardSeat===undefined||state.stage!=='krampusActivation'||![28,29,30,31].includes(index)||
       !cardChoices(state,rejectCardSeat,index).length)return;
    type='playCard';
  }
  const oldState=state, oldStage=state.stage, oldSeat=cardActor(state);
  const effectPanelKey = target.closest?.('[data-effect-panel]')?.dataset.effectPanel;
  const action={type,index,id:index,ability:abilitiesFor(state,state.active)[Number(target.dataset.ability)]?.name,
    choice:Number(target.dataset.choice??0), target:Number(target.dataset.target),status:target.dataset.status, amount:Number(target.dataset.nyraSplit?document.getElementById('nyra-damage').value:target.dataset.amount), defence:target.dataset.defence};
  if (diceGroup) {
    action.indices = [...(dicePicks.get(diceGroup) ?? [])].sort((a,b)=>a-b);
    if (!action.indices.length) return;
    action.index = action.indices[0];
  }
  dicePicks.clear();
  if(target.dataset.effectSeat!==undefined)action.effectSeat=Number(target.dataset.effectSeat);
  if(target.dataset.optionalActivation==='true')action.optionalActivation=true;
  if(type==='alchemistDone'&&target.dataset.potionIds!==undefined)
    action.potionIds=target.dataset.potionIds?target.dataset.potionIds.split(',').map(Number):[];
  if(type==='playCard') {
    const playSeat=directRejectCard?rejectCardSeat:handSeat;
    if(!canPlayFromHand(state, playSeat))return;
    action.seat=playSeat;
    action.choice = 0;
    const source = directRejectCard?null:testCard;
    const choices = source ? pileCardChoices(playSeat, source.pile, index) : cardChoices(state,playSeat,index);
    if (source && (!canPlayTestCard() || source.id !== index || !choices[action.choice])) return;
    if (source) action.testPile = source.pile;
    testCard = null;
    const plan=cardDicePlan(playSeat,index,choices);
    if(plan){
      diceEdit={...plan,picks:new Map(),testCard:source};
      handDialog.close();
      render();
      document.getElementById('action-title')?.focus();
      return;
    }
    if (choices.length>1 || cardRecipientFields(state,playSeat,index,choices).length ||
        choices.some(choice=>choice.label!=='Play')) {
      cardChoiceDraft = {seat:playSeat,id:index,choices,source};
      if (handDialog.open) handDialog.close();
      render();
      focusRollAction();
      return;
    }
    if (source && handDialog.open) handDialog.close();
  }
  if (type==='confirm-card-choice') {
    const draft = cardChoiceDraft;
    if (!draft || !draft.choices[action.choice] || draft.source && !testToggle.checked) return;
    const options = draft.source ? pileCardChoices(draft.seat,draft.source.pile,draft.id)
      : cardChoices(state,draft.seat,draft.id);
    if (!canPlayFromHand(state,draft.seat)) return;
    const choice = options.findIndex(option=>sameCardChoice(option,draft.choices[action.choice]));
    if (choice<0) return;
    Object.assign(action,{type:'playCard',seat:draft.seat,id:draft.id,choice,confirmedChoice:true,testPile:draft.source?.pile});
    cardChoiceDraft = undefined;
  }
  const rollTitle = action.type === 'playCard' ? seatCard(state, action.seat, action.id).name : target.textContent?.trim();
  const safeTitle = rollTitle?.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const source={card:directRejectCard?undefined:activationCardSource(action),panel:effectPanelKey};
  state = applyActivationAction(action, safeTitle || 'Roll dice',source);
  if(state!==oldState)selectedPotion=undefined;
  if (rollRequest || testRoll || currentActivationConfirmation()) {
    if (handDialog.open) handDialog.close();
    selectedCard = null;
    render();
    focusRollAction();
    return;
  }
  if(oldStage!==state.stage || oldSeat!==cardActor(state) || action.type==='playCard' || type==='sell')selectedCard=null;
  const revealOpened = !oldState.widowReveal && !!state.widowReveal || !oldState.psyReveal && !!state.psyReveal;
  const activationOpened=state!==oldState&&currentActivationUndo();
  if(handDialog.open && (oldStage!==state.stage || oldSeat!==cardActor(state) || (!oldState.retry&&state.retry) || (!oldState.cardRoll&&state.cardRoll) || (!oldState.mainAction&&state.mainAction) || revealOpened || activationOpened))handDialog.close();
  render();
  const decisionChanged = oldStage!==state.stage || oldState.response?.seat!==state.response?.seat || revealOpened || activationOpened ||
    oldState.mainChoice!==state.mainChoice || type==='alchemistChoice'&&state!==oldState;
  const effectRoll=state!==oldState&&effectRollOnCurrentScreen(oldState,type);
  const statusRoll=!state.cardRoll&&!state.retry&&offensiveStatusRoll(state);
  const sameStatusRoll=statusRoll&&offensiveStatusRoll(oldState)?.token===statusRoll.token;
  const effects = effectPanelKey && match.querySelector(`[data-effect-panel="${effectPanelKey}"]`);
  const effectFocus = effects?.querySelector('[data-effect-row][open] > summary') ?? effects?.querySelector('summary');
  const focus=decisionChanged||effectRoll ? document.getElementById('action-title')
    : effectFocus ?? (type==='hold' ? match.querySelector(`button[data-index="${index}"][data-action="hold"]`) : match.querySelector('button[data-action="roll"]:enabled'));
  if (focus && !handDialog.open) focus.focus({preventScroll:!decisionChanged||type==='defend'||effectRoll||sameStatusRoll});
  else if(handDialog.open) {
    const nextCard=handContent.querySelector('button[data-action="select-card"]');
    (nextCard??handDialog.querySelector('button')).focus({preventScroll:true});
  }
}
match.addEventListener('input', event => {
  if(event.target.id!=='nyra-damage'||state.stage!=='nyraDamage')return;
  const toNyra=Number(event.target.value);
  document.getElementById('nyra-huntress-share').textContent=String(nyraIncoming(state)-toNyra);
  document.getElementById('nyra-companion-share').textContent=String(toNyra);
});

match.addEventListener('change', event => {
  const armour = event.target.closest('input[data-forge-armour]');
  if (armour) {
    const slot = armour.dataset.forgeArmour, mode = Number(armour.value);
    if (!armour.checked || !forgeArmourSlots.includes(slot) || !['forgeMasterwork','forgeArmor'].includes(state.stage)) return;
    const draft = stageQuantities();
    const picks = {...draft.armour,[slot]:mode};
    const choices = forgemaster.armorChoices(state,state.stage==='forgeMasterwork');
    if (!allocationOptions(choices,forgeArmourSlots,forgeArmourMode,picks).length) return;
    draft.armour = picks;
    render();
    match.querySelector(`input[data-forge-armour="${slot}"]:checked`)?.focus({preventScroll:true});
    return;
  }
  const selector = event.target.closest('select[data-bone-armor]');
  if (selector) {
    const draft = cardChoiceDraft;
    const kind = selector.dataset.boneArmor;
    const amount = Number(selector.value);
    if (!draft || heroId(state,draft.seat)!==necromancer.id || draft.id!==necromancer.boneArmorId ||
        !Object.hasOwn(necromancer.undead,kind) ||
        !boneArmorOptions(draft,kind).some(choice=>sacrificeCount(choice,kind)===amount)) return;
    (draft.sacrifices??={})[kind] = amount;
    render();
    match.querySelector(`select[data-bone-armor="${kind}"]`)?.focus();
    return;
  }
  const spirit = event.target.closest('[data-spirit-amount]');
  if (spirit) {
    const kind=spirit.dataset.spiritAmount, amount=Number(spirit.value);
    if (!spiritTypes.includes(kind)) return;
    const draft=cardChoiceDraft??stageQuantities();
    let choices;
    if (cardChoiceDraft && seatCard(state,draft.seat,draft.id).name==='Harvest!') {
      choices=draft.choices.map(choice=>choice.spirits);
    } else if (state.mainChoice && seatCard(state,state.mainChoice.seat,state.mainChoice.id).name==='Harvest!') {
      const {seat,id,paid}=state.mainChoice;
      choices=mainTargets(state,seat,id,paid).map(choice=>choice.spirits);
    } else if (state.stage==='spiritPayment') {
      choices=spiritDiscards(state.players[state.active],state.pending.spiritCost);
    }
    if (!choices || !allocationOptions(choices,spiritTypes,spiritCount,draft.spirits,kind).some(choice=>choice[kind]===amount)) return;
    (draft.spirits??={})[kind]=amount;
    render();
    const control = spirit.type==='radio' ? `input[data-spirit-amount="${kind}"]:checked` : `select[data-spirit-amount="${kind}"]`;
    match.querySelector(control)?.focus({preventScroll:true});
    return;
  }
  const potion = event.target.closest('select[data-discard-potion]');
  if (potion) {
    const id=Number(potion.dataset.discardPotion);
    if (state.stage!=='alchemistChoices'||!alchemist.removalReward(state)) return;
    const task=state.alchemistTask;
    const group=potionChoiceGroups(task.seat,alchemist.taskChoices(state)).find(({ids})=>ids[0]===id);
    const amount=Number(potion.value);
    if (!group || !Number.isInteger(amount) || amount<0 || amount>group.ids.length) return;
    const draft=stageQuantities(), picked=draft.potions??[];
    const next=[...picked.filter(id=>!group.ids.includes(id)),...group.ids.slice(0,amount)];
    if (next.length>task.queue[0].left) return;
    draft.potions=next;
    render();
    match.querySelector(`select[data-discard-potion="${id}"]`)?.focus({preventScroll:true});
    return;
  }
  const quantity = event.target.closest('input[type="radio"]');
  const picker = quantity?.closest('[data-effect-quantity]');
  if (!picker) return;
  const announcement = picker.querySelector?.('[data-quantity-announcement]');
  const costPicker = picker.dataset?.effectCostPicker;
  if (costPicker) (stageQuantities().costs??={})[costPicker]=Number(quantity.value);
  for (const commit of picker.querySelectorAll('[data-effect-commit]')) {
    commit.hidden = commit.dataset.amount!==quantity.value;
    if (!commit.hidden && announcement)
      announcement.textContent=costPicker?`${quantity.value} selected. Options updated.`:commit.textContent.trim();
  }
});
match.addEventListener('click', event => {
  const action = event.target.closest('button[data-action]')?.dataset.action;
  if (action === 'download-match-snapshot') {
    downloadMatchSnapshot();
    return;
  }
  if(action==='toggle-action-log'){
    showEarlierActions=!showEarlierActions;
    render();
    match.querySelector('button[data-action="toggle-action-log"]')?.focus();
    return;
  }
  const summary = event.target.closest('summary');
  const panel = summary?.parentElement;
  if (panel?.matches('details[data-effect-owner]') && !panel.open) {
    const notice = effectNotices[Number(panel.dataset.effectOwner)];
    for (const [id,signature] of notice.available) notice.seen.set(id,signature);
    summary.querySelector('.effect-notices')?.remove();
  }
  handleAction(event);
});
handContent.addEventListener('click',handleAction);
deckContent.addEventListener('click',handleAction);
heroSheetContent.addEventListener('click',handleAction);
fullDeckButton.addEventListener('click',()=>{
  renderDeck(deckSeat);
  deckDialog.querySelector('form button').focus();
});
const viewer = document.getElementById('viewer');
const viewerImage = document.getElementById('viewer-image');
const viewerImageFrame = document.getElementById('viewer-image-frame');
const viewerScroll = document.getElementById('viewer-scroll');
const viewerZoom = document.getElementById('viewer-zoom');
const boardSections = document.getElementById('board-sections');
const boardForms = document.getElementById('board-forms');
const boardScanButton = document.getElementById('board-scan');
const boardUpgradesButton = document.getElementById('board-upgrades-tab');
const boardUpgradesPanel = document.getElementById('board-upgrades-panel');
const front = document.getElementById('leaflet-front');
const back = document.getElementById('leaflet-back');
const aidSections = document.getElementById('player-aid-sections');
const aidPages = [
  ['turn-summary','Turn summary'],
  ['quick-reference','Quick reference'],
  ['damage-cheat-sheet','Damage cheat sheet']
].map(([key, title]) => ({key, title, button: document.getElementById(`aid-${key}`)}));
// Full-board artwork has a common 2936px-wide canvas. These five scans have
// substantial empty alpha margins; use measured visible bounds with a small
// safety margin (left, top, right, bottom). Only the viewer uses these bounds:
// ability scans, portraits and the original artwork retain their coordinates.
const boardViewerBounds = {
  './art/hero-9/002.webp': [138,86,2798,1703], // Cursed Pirate
  './art/hero-9/028.webp': [143,88,2793,1701], // Cursed form
  './art/hero-13/002.webp': [129,108,2807,1713], // Gunslinger
  './art/hero-38/002.webp': [144,94,2792,1700], // Rogue
  './art/hero-41/002.webp': [0,109,2936,1789] // Alchemist (top margin only)
};
let viewerSeat, viewerMode, viewerBoardForm, viewerBounds, zoom=1, pinch=null;
const desktopViewer = window.matchMedia('(hover: hover) and (pointer: fine)');
function setZoom(value) {
  zoom=bounded(value-1,3)+1;
  const {width,height}=viewerScroll.getBoundingClientRect();
  let fit=viewerMode==='card'?Math.min(460,width):viewerMode==='board'?viewerScroll.clientWidth:width;
  const fitHeight=viewerMode==='card'||viewerMode==='leaflet'||
    viewerMode==='aid'&&desktopViewer.matches&&viewerImage.naturalWidth<viewerImage.naturalHeight;
  if(fitHeight&&viewerImage.complete&&viewerImage.naturalHeight){
    fit=Math.min(fit,height*viewerImage.naturalWidth/viewerImage.naturalHeight);
  }
  const displayWidth=zoom===1?Math.floor(fit):fit*zoom;
  if(viewerMode==='board'&&viewerBounds){
    const [left,top,right,bottom]=viewerBounds;
    const scale=displayWidth/(right-left);
    // The clipped frame, not the padded source image, defines zoom/scroll size.
    Object.assign(viewerImageFrame.style,{
      width:`${displayWidth}px`,height:`${(bottom-top)*scale}px`,overflow:'hidden'
    });
    Object.assign(viewerImage.style,{
      position:'absolute',margin:'0',width:`${2936*scale}px`,left:`${-left*scale}px`,top:`${-top*scale}px`
    });
  }else{
    Object.assign(viewerImageFrame.style,{width:'',height:'',overflow:''});
    Object.assign(viewerImage.style,{position:'',margin:'',left:'',top:'',width:`${displayWidth}px`});
  }
}
function fitOpenViewer() {
  if (viewer.open && !viewerScroll.hidden) setZoom(zoom);
}
viewerImage.addEventListener('load',fitOpenViewer);
if (typeof ResizeObserver==='function') {
  new ResizeObserver(fitOpenViewer).observe(viewerScroll);
}
function showViewerImage(source, title) {
  viewerBounds=viewerMode==='board'?boardViewerBounds[source]:undefined;
  // Keep width-fit stable even if a tall board toggles the vertical scrollbar.
  viewerScroll.style.scrollbarGutter=viewerMode==='board'?'stable':'';
  viewerImage.alt=title;
  viewerImage.src=source;
  document.getElementById('viewer-title').textContent=title;
  setZoom(1);
  viewerScroll.scrollTo(0,0);
}
function showScan(side) {
  front.setAttribute('aria-pressed',String(side===0));
  back.setAttribute('aria-pressed',String(side===1));
  showViewerImage(art.leaflets[heroId(state,viewerSeat)][side],`${names[viewerSeat]} leaflet, ${side?'back':'front'}`);
}
function showBoardForm(form) {
  const id=heroId(state,viewerSeat), forms=heroBoardForms[id]??[];
  const active=alternateHeroForm(state,viewerSeat)??forms[0];
  viewerBoardForm=form??active;
  boardForms.hidden=!forms.length;
  boardForms.innerHTML=forms.map((option,index)=>button('preview-board-form',
    option.name+(option===active?' · In play':''),`data-index="${index}" aria-pressed="${option===viewerBoardForm}"`)).join('');
  const label=viewerBoardForm?.name;
  const title=label && label!==HEROES[id].name ? `${names[viewerSeat]} · ${label}` : `${names[viewerSeat]} board`;
  const suffix=label ? (viewerBoardForm===active?' · In play':' · Preview') : '';
  showViewerImage(boardImage(state,viewerSeat,true,viewerBoardForm),title+suffix);
}
function openImageViewer(mode) {
  viewerMode=mode;
  front.hidden=back.hidden=mode!=='leaflet';
  aidSections.hidden=mode!=='aid';
  boardSections.hidden=mode!=='board';
  boardForms.hidden=true;
  boardUpgradesPanel.hidden=true;
  viewerScroll.hidden=viewerZoom.hidden=false;
  viewer.showModal();
}
function openReference(source, title) {
  openImageViewer('card');
  showViewerImage(source,title);
}
function openViewer(seat,leaflet,card=null) {
  if(card!==null){
    openReference(cardArtwork(state,seat,card),seatCard(state,seat,card).name);
    return;
  }
  viewerSeat=seat;
  openImageViewer(leaflet?'leaflet':'board');
  if(leaflet)showScan(0);
  else openBoardScan(seat);
}
function openBoardScan(seat) {
  viewerBoardForm=null;
  const upgrades = equippedUpgrades(seat);
  boardUpgradesButton.textContent = `Upgrades (${upgrades.length})`;
  boardUpgradesPanel.innerHTML = upgrades.length
    ? `<ul role="list">${upgrades.map(id => {
        const name = seatCard(state,seat,id).name;
        return `<li class="deck-entry"><span>${name}</span>
        ${button('preview-equipped-upgrade','View',`class="card-preview" data-index="${id}" aria-label="View ${name}"`)}</li>`;
      }).join('')}</ul>`
    : '<p>No equipped upgrades.</p>';
  showBoardPage('board');
}
function showBoardPage(page, cardId) {
  boardScanButton.setAttribute('aria-pressed',String(page==='board'));
  boardUpgradesButton.setAttribute('aria-pressed',String(page!=='board'));
  const showList = page==='upgrades';
  viewerScroll.hidden=viewerZoom.hidden=showList;
  boardUpgradesPanel.hidden=!showList;
  boardForms.hidden=true;
  if(showList) {
    document.getElementById('viewer-title').textContent=`${names[viewerSeat]} · Equipped upgrades`;
    return;
  }
  viewerMode = page==='board' ? 'board' : 'card';
  if(page==='board')showBoardForm(viewerBoardForm);
  else showViewerImage(cardArtwork(state,viewerSeat,cardId),seatCard(state,viewerSeat,cardId).name);
}
boardScanButton.addEventListener('click',()=>showBoardPage('board'));
boardUpgradesButton.addEventListener('click',()=>showBoardPage('upgrades'));
boardForms.addEventListener('click',event=>{
  const target=event.target.closest('button[data-action="preview-board-form"]');
  if(!target||viewerMode!=='board')return;
  const form=heroBoardForms[heroId(state,viewerSeat)]?.[Number(target.dataset.index)];
  if(!form)return;
  showBoardForm(form);
  boardForms.querySelector('button[aria-pressed="true"]')?.focus();
});
boardUpgradesPanel.addEventListener('click',event=>{
  const target=event.target.closest('button[data-action="preview-equipped-upgrade"]');
  if(!target)return;
  showBoardPage('card', Number(target.dataset.index));
  boardUpgradesButton.focus();
});
function showAidPage(page) {
  for(const section of aidPages)section.button.setAttribute('aria-pressed', String(section===page));
  showViewerImage(`./player-aid/${page.key}.webp`,page.title);
}
for(const page of aidPages)page.button.addEventListener('click',()=>showAidPage(page));
document.getElementById('open-player-aid').addEventListener('click',()=>{
  openImageViewer('aid');
  showAidPage(aidPages[0]);
});
front.addEventListener('click',()=>showScan(0));
back.addEventListener('click',()=>showScan(1));
document.getElementById('zoom-in').addEventListener('click',()=>setZoom(zoom*1.5));
document.getElementById('zoom-out').addEventListener('click',()=>setZoom(zoom/1.5));
document.getElementById('zoom-fit').addEventListener('click',()=>{
  setZoom(1);
  viewerScroll.scrollTo(0,0);
});
function spacing(touches) {
  return Math.hypot(touches[0].clientX-touches[1].clientX,touches[0].clientY-touches[1].clientY);
}
viewerScroll.addEventListener('touchstart',event=>{
  if(event.touches.length===2) {
    pinch={distance:spacing(event.touches),zoom};
    event.preventDefault();
  }
},{passive:false});
viewerScroll.addEventListener('touchmove',event=>{
  if(pinch?.distance && event.touches.length===2) {
    event.preventDefault();
    setZoom(pinch.zoom*spacing(event.touches)/pinch.distance);
  }
},{passive:false});
for(const type of ['touchend','touchcancel']) viewerScroll.addEventListener(type,()=>{pinch=null;});
window.addEventListener('resize',fitOpenViewer);
// Older in-progress rolls that now use the match screen already have their final dice saved.
if (rollRequest?.reveal && (rollsOnCurrentScreen(state,rollRequest.rollType) ||
    hasRollOnResolutionScreen(state,rollRequest,rollRequest.next,rollRequest.token ?? tokenRollForAction(state,rollRequest.action)))) {
  const ransomIndex=rollRequest.rollType==='resolvePirateChoice' && ransomRollContext(state)
    ? state.pirateChoice.index : undefined;
  state = rollRequest.next;
  if(Number.isInteger(ransomIndex)){
    const context=rollContext(state);
    if(context?.scalar)state.uiScalarReroll=state.stage;
    else if(context?.dice[ransomIndex])context.dice.rerolled=[ransomIndex];
  }
  names = heroNames(state);
  rollRequest = null;
}
// Older Ransom prompts paused before the die was rolled. Restore the full
// pay-or-reroll choice rather than resuming a redundant single-die screen.
if (rollRequest?.rollType==='resolvePirateChoice' && !rollRequest.reveal && ransomRollContext(state)) {
  rollRequest = null;
}

// An older Jinx pre-roll prompt has not consumed its dice. Reopen the
// interrupted ability tray; the next resolution rolls the entire batch.
if (rollRequest && !rollRequest.reveal && isJinxResolution(state,rollRequest.rollType)) {
  rollRequest = null;
}

// Older Phoenix Burn prompts paused the damage itself at the removal roll.
if (state?.sideDamage?.jeanBurnCheck !== undefined &&
    (rollRequest?.action?.type === 'resolveSideDamage' ||
      rollRequest?.action?.type === 'passResponse' && state.response?.action?.type === 'resolveSideDamage')) {
  state = rollRequest.next ?? transition({...state,response:null},{type:'resolveSideDamage'},roll,Math.random,true);
  rollRequest = null;
}

// Clear any Dice Cube prompt from a save where every candidate now freezes automatically.
if (state?.iceFreezeChoice) iceman.freeze(state);
if (rollRequest?.next?.iceFreezeChoice) iceman.freeze(rollRequest.next);

// Resume January saves that were paused at Cyclops's former “then” break.
function resumeCyclopsThen(view) {
  if (view?.stage==='cyclopsSequence' && january2027(view) && view.cyclopsTask?.queue[0]?.kind==='then')
    return transition(view,{type:'cyclopsContinue'},roll,Math.random,true);
  return view;
}
if (rollRequest?.next) rollRequest.next = resumeCyclopsThen(rollRequest.next);
else if (!rollRequest) state = resumeCyclopsThen(state);

// A saved Glide announcement has no offensive roll to accept.
if (!rollRequest && state?.stage==='announce' && state.pending?.iceman &&
    !state.attempts && !state.dice.length && state.players[state.active].glideTurn===state.turn && !state.response) {
  state=applyMatchAction({type:'accept'},'Resolve Glide ability');
}

// Resume an old pre-defence response on the unrolled tray.
if (!rollRequest && state?.stage === 'defence' && state.response?.action?.type === 'defend') {
  state.response = null;
}

const setupHeroes = rollRequest?.setup?.heroes.slice() ?? (state ? state.players.map((_,seat)=>heroId(state,seat)) : [0,1]);
const setupHeroNames=setupHeroes.map((_,seat)=>document.getElementById(`setup-hero-${seat}`));
const setupPortraits=setupHeroes.map((_,seat)=>document.getElementById(`setup-portrait-${seat}`));
const heroPicker=document.getElementById('hero-picker');
const heroPickerTitle=document.getElementById('hero-picker-title');
const heroSearch=document.getElementById('hero-search');
const heroGroups=document.getElementById('hero-groups');
const heroNoResults=document.getElementById('hero-no-results');
const touchPicker=window.matchMedia('(hover: none) and (pointer: coarse)');
let pickerSeat;
let groupsBeforeSearch=null;

function openHeroPicker(seat) {
  pickerSeat=seat;
  const currentHero=setupHeroes[seat];
  heroPickerTitle.textContent=`Choose a hero for Player ${seat+1}`;
  heroSearch.value='';
  heroNoResults.textContent='';
  groupsBeforeSearch=null;
  heroGroups.innerHTML=sets.filter(set=>set.heroes.length).map(set=>`
    <details ${set.heroes.includes(currentHero)?'open':''}>
      <summary>${set.name}</summary>
      <div class="picker-heroes">
        ${set.heroes.map(id=>`
          <button type="button" class="picker-hero" data-hero="${id}" ${id===currentHero?'aria-current="true"':''}>
            ${heroPortrait(id)}<span>${HEROES[id].name}</span><small>Complexity ${heroRoster[id].complexity}/6</small>
          </button>`).join('')}
      </div>
    </details>`).join('');
  heroPicker.showModal();
  heroGroups.parentElement.scrollTop=0;
  if(!touchPicker.matches)heroSearch.focus();
}

function renderSetupHero(seat) {
  const id=setupHeroes[seat];
  setupHeroNames[seat].textContent=HEROES[id].name;
  setupPortraits[seat].src=portraitSource(id);
}

for(const seat of setupHeroes.keys()){
  renderSetupHero(seat);
  document.getElementById(`change-hero-${seat}`).addEventListener('click',()=>openHeroPicker(seat));
}

heroSearch.addEventListener('input',()=>{
  const query=heroSearch.value.trim().toLowerCase();
  const groups=Array.from(heroGroups.children);
  if(query && !groupsBeforeSearch)groupsBeforeSearch=groups.map(group=>group.open);
  let found=false;
  for(const [index,group] of groups.entries()){
    let hasMatch=false;
    for(const option of group.querySelectorAll('[data-hero]')){
      const matches=HEROES[option.dataset.hero].name.toLowerCase().includes(query);
      option.hidden=!matches;
      hasMatch ||= matches;
    }
    group.hidden=!hasMatch;
    if(query)group.open=hasMatch;
    else if(groupsBeforeSearch)group.open=groupsBeforeSearch[index];
    found ||= hasMatch;
  }
  if(!query)groupsBeforeSearch=null;
  heroNoResults.textContent=found?'':'No heroes match your search.';
  heroGroups.parentElement.scrollTop=0;
});

function chooseSetupHero(id) {
  setupHeroes[pickerSeat]=id;
  renderSetupHero(pickerSeat);
  heroPicker.close();
}

heroGroups.addEventListener('click',event=>{
  const option=event.target.closest('button[data-hero]');
  if(option)chooseSetupHero(Number(option.dataset.hero));
});
document.getElementById('random-hero').addEventListener('click',()=>{
  chooseSetupHero(Math.floor(Math.random() * HEROES.length));
});

function beginInitiative(ticket=null) {
  if (!canWriteGame()) return false;
  if (saveReadError && !confirm('The previous saved game could not be read. Starting a new game will attempt to replace that record. Continue?')) return false;
  saveReadError=false;
  if (handDialog.open) handDialog.close();
  diceEdit=undefined;
  activationUndo=activationConfirmation=undefined;
  testRoll=null;
  testDraft=undefined;
  editTestFaces=false;
  testAbilityMessage=undefined;
  testCard=null;
  cardChoiceDraft=undefined;
  cardRecipientPicks=undefined;
  dicePicks.clear();
  selectedPotion=undefined;
  lastTokenResult=undefined;
  selectedDefence=undefined;
  luckyHopeDraft=undefined;
  state=undefined;
  names=[];
  startSeat=null;
  resultId=crypto.randomUUID();testUsed=!!testToggle.checked;capturedResult=null;outboxError=false;
  bridgeTicket=ticket;
  rollRequest = {
    setup: {promo: document.getElementById('promos').checked, heroes: setupHeroes.slice(),health:ticket?[...ticket.health]:[50,50],trackStatistics:true,rules:'jan2027'},
    description: 'Decide who starts', count: 2, owners: [0,1]
  };
  selectedCard = null;
  document.getElementById('match-setup').open = false;
  render();
  match.querySelector('button[data-action="roll-request"]')?.focus();
  return true;
}
function unfinishedGame(){return !!(rollRequest?.setup||(state&&state.stage!=='finished'));}
function clearBridgeHash(){history.replaceState(history.state,'',location.pathname+location.search);}
function captureCompletedResult(){
 if(!canWriteGame()||!resultId||!state||state.stage!=='finished'||rollRequest)return;
 try{
  if(!capturedResult){
   const heroes=state.players.map((_,seat)=>DTBridge.ids[heroId(state,seat)]);
   if(heroes[0]===heroes[1])return;
   const winner=heroNames(state).findIndex(n=>state.winner===`${n} wins`);
   if(winner<0&&state.winner!=='Draw')throw Error('Unknown outcome');
   const completedAt=Date.now();
   const minutes=Number.isSafeInteger(state.startedAt)&&completedAt>=state.startedAt?Math.round((completedAt-state.startedAt)/60000):null;
   capturedResult=DTBridge.validate({v:1,type:'result',resultId,link:bridgeTicket,heroes,outcome:winner<0?'draw':heroes[winner],starterId:heroes[startSeat]??null,playedAt:new Date(completedAt).toISOString(),startingHealth:state.startingHealth,minutes,ultimates:state.ultimateCounts??[null,null],health:state.players.map(p=>p.hp),cp:state.players.map(p=>p.cp),turns:state.turn??null,testUsed,promo:!!state.promo,gameVersion},'result');
   // Optional data must never prevent transferring the authoritative result.
   if(!testUsed&&state.telemetry){try{
    const telemetry=DTBridge.validateTelemetry(matchTelemetryPacket(state));const candidate={...capturedResult,telemetry};
    if(state.matchAchievementPeaks){
     try{candidate.telemetryAchievementPeaks=DTBridge.validateAchievementPeaks(matchAchievementPacket(state));}
     catch{/* retain base telemetry */}
    }
    // For Phase 4, preserve the entire payload. File transfer is used only
    // when an encoded result cannot fit in the safe bridge fragment.
    if(state.telemetryDetail){
     capturedResult=DTBridge.validate(candidate,'result');
     try{const telemetryDetail=DTBridge.validateDetail(matchDetailPacket(state));capturedResult=DTBridge.validate({...candidate,telemetryDetail},'result');}catch{/* summary-only fallback */}
     if(capturedResult.telemetryDetail&&state.players.every(p=>p.matchMechanics)){try{const telemetryMechanics=DTBridge.validateMechanics(matchMechanicsPacket(state));capturedResult=DTBridge.validate({...capturedResult,telemetryMechanics},'result');}catch{/* retain Phase 4 detail */}}
     if(capturedResult.telemetryDetail&&Array.isArray(state.matchCardRolls)){try{const telemetryCardRolls=DTBridge.validateCardRolls(matchCardRollPacket(state));capturedResult=DTBridge.validate({...capturedResult,telemetryCardRolls},'result');}catch{/* retain existing telemetry */}}
     if(capturedResult.telemetryMechanics&&state.players.every(p=>p.matchRemovals)){try{const telemetryRemovals=DTBridge.validateRemovals(matchRemovalPacket(state));capturedResult=DTBridge.validate({...capturedResult,telemetryRemovals},'result');}catch{/* retain Phase 5 detail */}}
     if(capturedResult.telemetryMechanics&&state.matchDefences){try{const telemetryDefences=DTBridge.validateDefences(matchDefencePacket(state),heroes);capturedResult=DTBridge.validate({...capturedResult,telemetryDefences},'result');}catch{/* retain other telemetry */}}
     if(capturedResult.telemetryDefences&&Array.isArray(state.matchDefences?.frequency)){try{const telemetryDefenceFrequency=DTBridge.validateDefenceFrequency(matchDefenceFrequencyPacket(state,capturedResult.telemetryDefences),capturedResult.telemetryDefences,heroes);capturedResult=DTBridge.validate({...capturedResult,telemetryDefenceFrequency},'result');}catch{/* retain defence totals */}}
     if(capturedResult.telemetryMechanics&&state.players.some(p=>p.matchForms)){try{const telemetryForms=DTBridge.validateForms(matchFormPacket(state),heroes);capturedResult=DTBridge.validate({...capturedResult,telemetryForms},'result');}catch{/* retain existing telemetry */}}
     if(capturedResult.telemetryMechanics&&Array.isArray(state.matchReductions)){try{const telemetryReductions=DTBridge.validateReductions(matchReductionPacket(state));capturedResult=DTBridge.validate({...capturedResult,telemetryReductions},'result');}catch{/* retain existing telemetry */}}
    }else{
     const size=()=>DTBridge.url(candidate,'result').split('#')[1].length+1;
     while(telemetry.timeline.length>2&&size()>8192){telemetry.timeline=telemetry.timeline.filter((_,i,a)=>i===0||i===a.length-1||i%2===0);if(telemetry.timeline.length===3)telemetry.timeline.splice(1,1);telemetry.truncated=true;}
     if(size()>8192)for(const player of telemetry.players)player.abilities=[['Other abilities',...player.abilities.reduce((total,row)=>total.map((v,i)=>v+row[i+1]),[0,0,0])]];
     if(size()<=8192)capturedResult=DTBridge.validate(candidate,'result');
    }
   }catch{/* retain valid base result; the outbox labels missing detailed data */}}

  }
  DTBridge.queueResult(localStorage,capturedResult);outboxError=false;
 }catch{outboxError=true;}
}
function renderSaveStatus(){
 const el=document.getElementById('save-status');
 el.hidden=!saveReadError&&!saveWriteError;el.textContent='';
 if(saveReadError){el.textContent='The previous saved game could not be read. Its stored record has not been replaced. Reload to try again, or explicitly start a new game if you accept losing the old saved game.';}
 else if(saveWriteError){
  el.textContent='Warning: this game could not be saved locally. Keep this window open; reloading or closing it may lose progress. ';
  const retry=document.createElement('button');retry.type='button';retry.textContent='Retry saving';retry.addEventListener('click',()=>{if(canWriteGame())render();});el.append(retry);
 }
}
function renderBridgeStatus(){
 const el=document.getElementById('bridge-status');
 let items=[];try{items=DTBridge.readOutbox(localStorage).pending;}catch{outboxError=true;}
 if(outboxError&&capturedResult&&!items.some(r=>r.resultId===capturedResult.resultId))items.push(capturedResult);
 const legacyFinished=state?.stage==='finished'&&!resultId;
 const mirrorFinished=state?.stage==='finished'&&state.players[0].hero===state.players[1].hero;
 el.hidden=!bridgeTicket&&!items.length&&!outboxError&&!legacyFinished&&!mirrorFinished;el.textContent='';
 const addButton=(label,action)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.addEventListener('click',action);el.append(b);};
 if(bridgeTicket){
  const labels=bridgeTicket.heroes.map(id=>HEROES[DTBridge.ids.indexOf(id)]?.name??id);
  el.textContent=`Linked fixture · ${labels.join(' vs ')} · Game ${bridgeTicket.gameIndex+1}${startSeat===0||startSeat===1?' · '+labels[startSeat]+' starts':''}. ${bridgePersistFailed?'Warning: fixture link could not be saved locally. ':''}`;
  addButton('Return to fixture',()=>openTournamentManager(true));
 }
 if(legacyFinished||mirrorFinished){const p=document.createElement('p');p.textContent=mirrorFinished?'Mirror matches are not supported by Tournament Manager.':'This game began before result tracking was introduced. Record its result manually.';el.append(p);}
 if(outboxError){const warning=document.createElement('p');warning.textContent='Result storage unavailable. Keep this window open and transfer or record the result manually before starting another game.';el.append(warning);}
 for(const r of items){
  const p=document.createElement('p');p.textContent=`Pending result · ${r.heroes.map(id=>HEROES[DTBridge.ids.indexOf(id)].name).join(' vs ')} · ${r.outcome==='draw'?'Draw':HEROES[DTBridge.ids.indexOf(r.outcome)].name+' wins'}${r.testUsed?' · Test mode used':!r.telemetry?' · No detailed telemetry':r.telemetryRemovals?' · Full mechanic and removal statistics':r.telemetryMechanics?' · Full mechanic statistics':r.telemetryDetail?' · Full event statistics':' · Summary statistics only'}`;el.append(p);
  const resultUrl=DTBridge.url(r,'result'),large=resultUrl.split('#')[1].length+1>8192;
  if(!large)addButton(r.link?'Record result in Tournament Manager':'Record as standalone match',()=>{if(unfinishedGame()&&!confirm('Leave the unfinished game to transfer this earlier result?'))return;location.assign(resultUrl);});
  if(large){const warning=document.createElement('p');warning.textContent='Full statistics exceed the safe link size. Download the result file, then import it from Tournament Manager → Settings → Transfers and CSV exports → Import Offline game result. The result remains pending until acknowledged.';el.append(warning);
   addButton('Download full game result',()=>downloadJson(r,`dice-throne-result-${r.resultId}.json`));
   addButton('Open Tournament Manager',()=>location.assign(DTBridge.MANAGER_URL));
  }
  addButton('Discard pending result',()=>{if(!canWriteGame())return;if(confirm('Discard this pending result? No match will be recorded automatically.')){try{DTBridge.handleResult(localStorage,r.resultId);render();}catch(e){alert(e.message);}}});
 }
}
function openTournamentManager(linked=false){
 if(unfinishedGame()&&!confirm('Leave the current game? Unfinished gameplay may not be recoverable.'))return;
 location.assign(linked&&bridgeTicket?DTBridge.url(DTBridge.returnTicket(bridgeTicket),'return'):DTBridge.MANAGER_URL);
}
function applyBridgeReceipt(id){
 try{DTBridge.handleResult(localStorage,id);outboxError=false;return true;}
 catch{
  outboxError=true;renderBridgeStatus();
  alert('The result receipt could not be saved. The handover link has been retained. Reload after resolving the storage problem, or retry transferring the pending result; Tournament Manager will recognise an already recorded result.');
  return false;
 }
}
function acceptBridgeLaunch(){
 if(!canWriteGame()||!location.hash.startsWith('#dt-bridge='))return;
 try{
  if(location.hash.length>8192)throw Error('Integration message is too large.');
  const packet=JSON.parse(decodeURIComponent(location.hash.slice('#dt-bridge='.length)));
  if(packet.type==='ack'){const ack=DTBridge.read(location.hash,'ack');if(!applyBridgeReceipt(ack.resultId))return;clearBridgeHash();render();return;}
  const ticket=DTBridge.read(location.hash,'launch');
  if(ticket.ackResultId&&!applyBridgeReceipt(ticket.ackResultId))return;
  if(outboxError&&!confirm('Result storage is unavailable. Only continue if you have manually recorded the current result or accept losing it. Start the new fixture?')){clearBridgeHash();return;}
  if(HEROES.length!==DTBridge.ids.length||!HEROES.every((h,i)=>h.name.toLowerCase().replaceAll(' ','-')===DTBridge.ids[i]))throw Error('The game character catalogue does not match the integration mapping.');
  if(bridgeTicket?.ticketId===ticket.ticketId){render();if(!bridgePersistFailed)clearBridgeHash();return;}
  if(unfinishedGame()&&!confirm('Start this linked fixture and replace the unfinished game?')){clearBridgeHash();return;}
  for(const [seat,id] of ticket.heroes.entries()){setupHeroes[seat]=DTBridge.ids.indexOf(id);renderSetupHero(seat);}
  testToggle.checked=false;
  document.getElementById('promos').checked=false;
  if(beginInitiative(ticket)&&!bridgePersistFailed)clearBridgeHash();
 }catch(e){clearBridgeHash();alert(e.message);}
}
document.getElementById('open-tournament-manager').addEventListener('click',()=>openTournamentManager());
document.getElementById('reset').addEventListener('click',()=>{
  if(outboxError&&!confirm('Result storage is unavailable. Only continue if you have manually recorded the current result or accept losing it. Start a new game?'))return;
  if ((unfinishedGame()||bridgeTicket) && !confirm('Start a new standalone match and replace the current game or linked fixture?')) return;
  beginInitiative();
});
document.getElementById('promos').checked = rollRequest?.setup?.promo ?? state?.promo ?? false;
if (!state && !rollRequest) document.getElementById('match-setup').open = true;
// Do not accept malformed persisted bridge metadata.
if(bridgeTicket){try{DTBridge.validate(bridgeTicket,'launch');const seats=rollRequest?.setup?.heroes??state?.players.map((_,seat)=>heroId(state,seat));if(!seats||!bridgeTicket.heroes.every((id,i)=>DTBridge.ids[seats[i]]===id))throw Error('Saved fixture mismatch');}catch{bridgeTicket=null;}}
render();acceptBridgeLaunch();window.addEventListener('hashchange',acceptBridgeLaunch);
globalThis.DTGameSession?.ready?.();
