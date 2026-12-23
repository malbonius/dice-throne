# Dice Throne offline engine — current handover

Current version is Playtest 0.53.154. Apply the patch over 0.53.153.

## Token viewer and roll priority

The token strip and Hero Details use the same token viewer. It shows the
current amount and limit in the upper left. Desktop tooltips also show the
stack alongside the effect text. Shared variants such as Time Bomb countdowns,
Ionic Energy and Regenerate use the combined stack and retain their individual
icons and amounts.

An opposing response to an offensive ability announcement uses the offensive
dice tray. If the ability survives the response and requires a Blind or
Blinding Light roll, passing opens an unrolled status die for the active
player. The saved roll request resumes at that die. Once rolled, the die
stays visible for modifications and resolution. Other completed subsidiary
token rolls show the active player's priority under the January 2027 rules.

## Lethal spell damage

The match screen gives a completed match priority over suspended effect
prompts. Lethal spell damage can finish the match while Doctor Strange still
has a spell task. When preparing Flames of Faltine from hand, that task's
queue can already be empty. Previously the spell prompt tried to read its
next choice before the win screen, autosave and result capture could run.
A save still at the damage prompt can resolve it normally after updating.

## Offline update repair

The 0.53.150 and 0.53.151 offline workers retained the 0.53.149 manifest
hashes. An existing cache could therefore supply the 0.53.149 game to a
newer worker. A fresh setup rejected the updated network files. The
0.53.152 worker uses regenerated hashes for the cumulative release. The
offline worker tests run the manifest generator in check mode so stale
runtime hashes fail the normal test suite.

## Overgrowth Spirit picker

The Overgrowth and Overgrowth II Spirit payment decision shows numbered options
for each available Spirit type. The options use the same allocation rules as
the engine, and the confirmation button previews the additional damage.
Selecting zero for every type keeps the Spirits and advances to Wellspring.

## Leaflet fit

The leaflet viewer fits each side within the available height and width on
every device. It recalculates the fit when the image loads or the viewer
resizes. The zoom buttons and pinch gestures scale from the fitted size.

## Passive and defensive ability text

The desktop Offensive Roll Phase shows text summaries for passives and defences.
Each defence uses the engine's current dice count, including upgraded abilities
and alternate forms. The Alchemist's desktop attachment picker shows the same
Passivation effect text. The narrow picker uses the Defensive ability label.

## Board panels and ability requirements

The desktop Offensive Roll Phase renders passive and defensive reference panels
in the printed board positions, including companion defences and form passives.
Attachment, binding, cover and Lightning choices show the roll requirements of
the current ability, including both straights when they share one choice.
Passivation is labelled Defensive ability. The narrow attachment layout hides
abilities with zero capacity. Existing Spellbound bindings remain visible in
the picker, with a Spellbound icon and a disabled control.

## Ability pickers and Potions

The Offensive Roll Phase and ability-target pickers share the same responsive
board layout. Spellbound uses the targeted hero's board. Alchemist attachment
choices include Passivation at the bottom right and show each ability's remaining
capacity and attached Potion icons. Where several slots are open, the picker
prefers one that was already open at the start of the Roll Phase for immediate
spend eligibility. Potion spends and removals are grouped by type and ability.
Mutation! and Potion Explosion! use one quantity per group, bounded by the
shared removal limit. The group controls resolve to the original slot and token
IDs for the engine.

## Healing and token records

Tracked games carry optional healing fields in the existing v1 results
packet. The engine adds actual positive Health changes from healing,
excluding Health transfers and resurrection. Per-turn healing adds each
committed transition's gain to the turn in which it settles, and keeps the
turn with the largest total. Saved games started before the patch keep
their existing coverage. Card and ability grant telemetry includes more
explicit source seats for opponent token records.

## Cancel pending activations

Unrolled voluntary roll requests can be discarded before the engine applies
the action. A voluntary activation which opens an unrolled choice keeps the
previous match state until the first confirmed decision. That snapshot is
saved alongside the pending choice so cancelling also works after a reload.
If the activation would immediately reveal hidden cards or randomness in a
dedicated screen, it requires confirmation before displaying the result.
Mandatory effects and committed rolls continue through their usual resolution.

## Subversion and achievement tracking

Black Widow’s live Subversion! upgrade count is displayed in her hand viewer.
New tracked games keep the best resolved attributed damage in one turn, the
largest prevention at one damage settlement and the largest attributed damage
returned in one settlement. The optional bridge peak packet retains the turn
number for each record. Old in-progress saves keep their original coverage.

## Leadership count and hand CP

Cyclops’s permanent token area displays the existing turn-scoped Leadership
count. It includes zero and updates as cards are played and turns change.
The hand dialog header displays CP for the seat whose hand is open and
stays visible while the cards scroll.

## Book of Vishanti and Nyra

The Book of Vishanti shortcut in Doctor Strange’s permanent token area
shows the live prepared Spell count and opens Hero details at the prepared
Spells section. The individual Spell cards open in the existing card viewer.
The all-damage assignment button for Nyra uses her companion icon.

## Available Effects and Blind

Available Effects uses the width of the match area to lay out the two
players’ panels. Target groups inside an effect have their own minimum
column width so stacked disclosures leave room for their labels.

The match screen renders both the prepared and rolled Blind prompt with the
same reference and die tray. Pending Blind rolls restored from autosave or
triggered by Glide Path use that prompt as well. Controls and player priority
follow the existing response transitions.

## Forgemaster armour picker

The post-roll Masterwork and ordinary armour prompts group choices by equipped
Helmet and Shield. The existing engine choices determine available modes,
their nominal effects and the single action that commits the selection. The
Double both shortcut sets the draft when that combination is legal. The UI
draft is scoped to the current match state and starts with all pieces off.

## Nyra’s Bond damage preview

The assignment screen shows both damage shares while adjusting Nyra’s
share. The range is restricted to partial allocations, with a single
possible split at two damage. The preview updates the displayed amounts
without settling the hit or spending the token. All-or-nothing assignments
and the existing defence healing and settlement rules remain available.

## Sabotage Time Bomb threshold

Both Sabotage and Sabotage II inflict one Time Bomb on two or more Widow
symbols in the final defence dice. The upgrade rolls four dice instead of
three. The fix applies at defence resolution in both rules profiles and
requires no save migration.

## Match snapshots and Time Bomb icons

The Action log downloads a local JSON snapshot. Its match field uses the same
snapshot as autosave, including the complete log in newest-first order and
pending roll data. Export metadata names the format, game version, timestamp
and heroes. The button also appears in pending roll, dice and card-choice
panels during a match. The hero display groups Time Bombs by countdown. Each
group uses the matching artwork and a quantity badge for multiple bombs.
Individual bomb IDs are used for gameplay choices and countdown resolution.

## Ability performance instrumentation

New tracked games mark direct offensive CP coverage in the existing mechanic
packet dictionary. Explicit printed CP grants use gainOffensiveCP, which
temporarily scopes the actual capped increase to the declared ability. New
primary damage and common healing sources use the exact declaration rather
than merging shared upgrade display labels. All gameplay display names and
rules are retained. Indirect/carded effects are not blanket-attributed.

The optional telemetryDefenceFrequency v1 packet references the existing exact
defence dictionary (seat, form, name index, count of settled defences with
positive marginal prevention). Its presence establishes coverage; an empty
packet means zero successes, not missing data. Frequency is incremented once
when the existing defence ledger is closed. Older saves retain their original
coverage, and test-mode results do not carry telemetry.


## Card effectiveness telemetry

Fresh tracked games initialise matchCardRolls. Each completeCardRoll records
one row [seat, card ID, rerolls, changes, counts for effective faces 1–6, other].
The optional v1 telemetryCardRolls packet is independent of the strictly validated
Phase 4 detail packet. Natural dice and actor attribution remain in the detailed
dice ledger. Card-roll contexts carry modifier counts through cloned transitions
and saves; staged Try, Try Again!/Tsunami retry actions retain their card ID.
Old saves do not acquire fake coverage; Test-mode results do not export telemetry.


## Reason-specific transfer receipt accounting

The shared Transference! path uses removalTransfer. Previously the
recipient's balance was checked before Cyclops, Jean Grey, Iceman and
Gambit's queued gain pumps had run. The lost token was therefore recorded
as an unclassified transfer with source "(not received)" even when later
received. A state-local receipt now travels with the exact queued gain;
Wolverine/Thor overflow paths are covered too. The original holder loss
is logged once as an unconfirmed receipt, then receiveDeferredTransfer
reclassifies the same row only if that grant succeeds. No unrelated
future gain can satisfy the receipt. For an immediate natural resolution
such as a Kinetic Energy burst, actual token losses during the specific
grant augment the observed balance difference. Older rows lacking the
receipt are not speculatively changed. Both apps keep the same bridge
packet and schema. Manager 1.0.29 derives unconfirmed-transfer labels
from the known actor and source of such rows.

## Scarlet Witch Jinx Crown batches

The Advanced Rules and Clarifications, Scarlet Witch interactions 1–2,
distinguish base Jinx's once-per-symbol On effects from Jinx II's
per-Crown rerolls. resolveJinx applies the current batch's effects,
identifies eligible Crown indices using effective dice (including Hex),
then rerolls the eligible dice in one rollBatch. The supplementary
telemetry source remains Jinx. The state-local scarletJinx.dice array
contains only the new live dice; slots maps those dice into display,
which retains earlier resolved results for presentation. left is the
number of live dice. Old saved queues with left greater than dice.length
still roll the outstanding queued crowns without recounting their
already-resolved damage. The final display is stored on the pending
ability to retain its visible result until the normal continuation.
Neither resolved dice nor their historic values enter rollContext,
card matching or token manipulation. The UI uses the live ability
tray for each batch, including Test mode and the permitted response
windows, and recovers pending/revealed legacy roll requests.

## Ransom roll presentation

Ransom (Cursed Pirate card 29) targets an existing roll. The app derives
its presentation context from the pending Pirate choice's resume stage;
this does not expose a new roll to the engine or alter card eligibility.
The pay-or-reroll choice shows the full original dice pool and printed
card reference. The reroll uses the current-screen reroll path with its
normal New indicator; the existing engine continues to release changed
announcements and maintain timing, resource and telemetry behaviour.
Test mode shows the full context with only the selected slot editable.
Legacy saved pre-roll requests restore the unresolved choice, while saved
reveals restore the existing result and highlight the targeted die.
Other Pirate choices and independent effect rolls retain their existing
flow.

## Defensive ability telemetry

`matchDefences` is initialised only with new tracked games. Each
`defenceBegin` records the chosen defence name/upgrade and roll-start form
on a state-local open record, identified by a pending-hit marker.
`defenceResolve` captures printed resolution and `defenceObserve` captures
recognised forced continuation controls, not the whole defensive window.
`defenceSettle` computes marginal resolved return and prevention by
holding other modifiers fixed and removing only the recorded defence
contribution. For Masterwork, ordinary armour activation is excluded.
Actual healing, CP, drawing, net status gain, changes of recorded hero
resources, health transfer and tracked status cancellation are separate.
Secondary, delayed and unclassified effects are not inferred. Close the
record on settlement, pending replacement or game end; non-settled
resolutions retain direct effects but have no settlement-rate denominator.

`telemetryDefences` is an optional bridge v1 packet with a name dictionary
and compact rows per seat, form and defence. Empty rows are valid coverage
with no defensive rolls. Old saves have no ledger and remain uncovered.
The validators, widths, and metric order are identical in both apps.
No counters are added to existing combat, ability or form aggregates.

## Board form telemetry

boardFormIndex maps the four transforming heroes to their actual
in-play board/overlay form. New tracked matches initialise matchForms
only for these heroes. setBoardForm instruments real committed
transitions without changing their effects. formVisit records each
distinct form during each game turn, including own-turn exposure;
formTurnStart increments the additive own-turn-start count at the
turn boundary. HP/CP, attributed settled damage, prevention, cards,
dice activity and shared status grants use their existing mutation
hooks to record the form at the point of the event. Ability declarations,
activations, failures and ultimates use the declaration's stored form
even if the board switches while the ability resolves. Outcomes remain
a separate view, never an addition to the base counters.
telemetryForms is an optional v1 packet with dictionary names, four-
integer form metric and transition rows, and six-integer ability rows.
Existing form-state balance observations are retained; old in-progress
saves lack complete split coverage and are not upgraded. Test-mode
results continue to omit telemetry.

## Damage reduction attribution

New tracked games initialise state.matchReductions. The existing
attackReduction function remains authoritative: at primary attack
settlement recordAttackReduction records the actual capped value, not
a nominal token value or actual HP prevented. Wither, Shame and Decrep-ify
contributions are kept separately when unambiguous. Multiple sources
exceeding the reducible attack damage go into Combined reductions.
One row per attacker and source aggregates amount/event count. The
optional telemetryReductions v1 packet uses four integers per row
(attacker seat, source index, amount, event count). Older bridge readers
can ignore the optional field without invalidating the result. New
matches with no activity carry an empty covered packet; older in-progress
saves do not. The Manager derives the two perspectives without adding
them to damage/prevention totals.

## Status-effect outcome audit

See TOKEN-OUTCOME-AUDIT.md for the reviewed paths, corrections and
limitations. mechanicStart sets matchTokenOutcomeAudit only in new tracked
matches; the existing mechanic v1 name dictionary advertises the capability
using Coverage: token outcome audit v1. tokenOutcome reports a nominal or
non-damage metric; tokenFlat/tokenHalf tag prevention sources without
changing gameplay calculations. Actual damage and prevention remain in
the settlement ledger. Skyward return contributions accumulate across
spends and separate Cloudy! card damage. Named damage alias reclassification,
known upkeep sources and explicit spend reconciliation do not alter raw
historic records. The Manager uses audited-only numerators and denominators
for changed outcome rates, retaining all historic named totals.

## Wind Shear outcome attribution

New tracked games set matchWindShearPrevention on both seats through
mechanicStart. This is necessary because Wind Shear can be transferred.
The mechanics v1 dictionary includes the unused name
Coverage: Wind Shear prevention v1 to identify complete coverage.
Existing in-progress saves do not acquire this marker. Wind Shear isolated
damage is a named Status effect. When Wind Shear is spent, the existing
pending prevention is tagged with its source and nominal amount (2 or 4
with Raging Winds); settlement attributes only actual prevention where
unambiguous and preserves mixed pools. Token grant, spend and transfer
reason telemetry is unchanged. Manager 1.0.20 recovers historic named
damage on read without reconstructing old unlabelled prevention.

## Forgemaster armour

Masterwork now commits activation and doubling together through
forgemaster.armorChoices/applyArmor. A Forge doubles one piece and optionally
activates the other normally; an Anvil supports up to two different doubled
pieces. Lesser legal combinations and skip remain available. The choice
sets armorResolved and applies return/prevention before damage settlement,
so settle cannot ask again. Ordinary armour uses the same effect calculator
and preserved damage eligibility. A pre-update save already past its
Masterwork choice can resume the old pending final activation.

New tracked Forgemaster games set matchArmourTracked at match start.
Six named material-specific armour stock rows are Status effects (zero
start/end rows are explicit coverage evidence); old saves retain numeric
tiers and no new complete armour outcome coverage. Confirmed activation
records nominal return damage/prevention. Helmet return is separated from
generic defence components; shield flat prevention is attributed by name
when it is the sole mitigation. Existing settlement accounting preserves
mixed pools without arbitrary splits or duplicate actual totals. The
mechanics v1 packet and bridge format are unchanged; see the paired
Manager 1.0.19 for material views and outcome-specific coverage.

## Krampus Reject activation

The Reject list sorts by location first (in play, draw pile, discard),
then alphabetically, without exposing or changing draw order.
Regift! must be played before finishReject; it sets the existing
krampusActivation.free flag and never resets rejectUsed. Associated playable
cards appear directly within the activation decision with a CP cost and
normal card preview. The direct controls use the activating seat and invoke
the ordinary playCard action, preserving validation, card cost, discard and
telemetry. The resolve button names the keep/discard consequence.
The January priority gate now permits Regift! for the non-active
Krampus only while their legal Reject activation is open (Squishy).
Other opponent and Ultimate restrictions remain in force. No new save
fields or packet changes. Architecture and January-rules tests cover
the actual interface, all six Rejects in both seats and rules profiles,
Regift! before/after Surprise, insufficient CP, free activation and
discard/once-per-turn behaviour.

## Offensive ability layout

The display-only offenceBoardLayouts table in app.js records each printed
offensive panel for all 45 heroes; alternate Cursed Pirate and Werewolf
boards have their own name mapping. Dark Phoenix and Druid forms retain the
same panel layout. Both sides render in top-left, bottom-left, top-right,
bottom-right order. Shared straights use the same panel, and extra abilities use
their installed upgrade's parent slot. Unknown future abilities remain
visible in a fallback section before the Ultimate. Disabled/Unearthed
buttons, spellbound indicators, potions and Lightning are unchanged.
Selectable indices are derived from the original abilitiesFor array rather
than the presentation order, including for Test mode and covered abilities.
Screens below 1280 CSS pixels use the compact two-hero row over the arena.
Since 0.53.141, the compact ability list uses the order from
offenceBoardColumns for both board sides. At 1280 CSS pixels and above,
desktop hero rails reserve at least
248px, names wrap only between words, and offenceBoardColumns groups the
four physical columns independently. Within each column, top and bottom
panels and variants stack with a uniform 6px gap; there are no shared row
heights or blank passive/defence placeholders between selectable abilities.
The Ultimate remains centred beneath both sides. A matching media-query
listener replaces only the visible ability list on a breakpoint change,
retaining focus where possible without saving or modifying state. The
single layout rendered at a time has no duplicate action buttons.
No engine, save, statistics, artwork or integration changes. Architecture
tests audit coverage, reading order, upgraded and alternate forms,
both layout modes, live list changes and declaration indices for both rules modes.

## Board viewer fit

Audited the alpha bounds of all 45 full boards and five alternative forms.
Rogue, Gunslinger and both sides of Cursed Pirate have roughly 9–10% unused
horizontal space. Alchemist has a 112px empty top margin. The viewer uses
five measured source-specific crop rectangles with a small transparent
safety margin. Width fit, zoom, pinch and resize apply to the clipped frame;
its scrollable extent excludes the discarded margins. Other board files
retain normal width-fit behaviour, and switching to another reference
clears the crop. Original artwork, ability thumbnails, portraits, game
rules, telemetry and sync data are unchanged.

## Reason-specific token removals

New tracked matches initialise matchRemovals per player. Explicit mutation
hooks use removalCapture/removalNote; the optional v1 telemetryRemovals
packet is independent of prior Phase 5 mechanics. Rows encode holder,
actor (2 unknown/natural), reason, token index, source index, positive amount
and event count. Shared card single/bulk removal, Cleanse and audited
hero-specific removals are attributed to the actual acting seat. Natural
resolution/expiry and spending use explicit hooks. A transfer is reported
only when actual stock is gained by the other seat; unmatched losses stay
unclassified. Prevented inflictions and Regenerate-side conversions are not
credited as deliberate removals. The observer captures remaining observed
net decreases without double-counting instrumented losses. Direct resource
paths without provenance remain unclassified; within-action offsetting
untracked gains/losses may be missed by net observation. Older in-progress
saves have no reason-specific coverage. Test-mode exports omit gameplay
telemetry. The existing large-result file transfer handles the new packet.
See tests/status-removals.test.cjs.


## Phase 5 — mechanic and source telemetry

New tracked games initialise per-player matchMechanics, matchMechanicInflict
and matchMechanicInitial in startMatchTelemetry. The optional independent
telemetryMechanics v1 result packet uses a name dictionary and six-column
compact rows (seat, category, name index, metric, amount, event count).
No historical reconstruction or partial coverage for pre-update saves.
The observer records committed net balance changes; shared grant/removal hooks
are independent evidence and are not additive. Confirmed spend counts are
limited to identifiable spend paths; expiry is not a spend. Source categories
use audited explicit labels and contexts; primary settlements include modifiers.
Return/upkeep pools and unknown sources retain ambiguity. Prevention is only
assigned to an individual source when the known mitigation is the sole cause,
otherwise grouped. Actual Health restored is capped; health transfer is separate
from settled damage. Nominal bonus contributions are not actual HP lost.
Scoped card/defence healing, selected status/hero-specific outcomes and
resource stock snapshots are included. Async/custom hero branches without
explicit credit stay unclassified; not every hero-specific side-effect or
token use has a dedicated outcome counter. Detailed Phase 4 data remains intact.
See tests/phase5-mechanics.test.cjs and Manager STATISTICS-OVERHAUL.md.


## Failed ability telemetry correction — Playtest 0.53.117

Manager stays at 1.0.14. The optional local openDeclaration tracker is part of
the cloned telemetry state, excluded from the exported bridge packet. Count one
logical declaration while the same selected ability remains eligible; if
eligible dice are changed, reselecting it is not a new attempt. If the declared
ability loses eligibility after an announcement is released, another ability
is chosen, the roll phase is ended, or the match terminates before activation,
close it as one failure. Subsequent restoration and declaration of a genuinely
invalidated ability starts another attempt. Existing Blind/Blinding Light
failures use the same closure; successful activation clears the tracker.
An already activated ability is not failed merely because its damage is
prevented. No declaration followed by ending the roll counts an empty roll
only. A pre-update pending named declaration is recovered without incrementing
its count again; historical cleared announcements are not inferred. All logic
is observational; no timing, legal-action or damage changes. Seven dedicated
regressions test opponent dice changes, still-eligible declarations, restored
eligibility, switching/ending, Blind/Blinding Light, old in-progress saves
and speculative replay.

## Phase 4 event telemetry — Playtest 0.53.116

Manager 1.0.14 paired release. No rules, deck contents, artwork, storage key or
bridge protocol changes. New optional serialisable telemetryDetail and
per-player movement/provenance ledgers start with newly created tracked games.
The transition-local roller records raw natural values, including unchanged
rerolls, opposed ownership and supplementary dice, and explicit deterministic
face changes. Initiative is outside the trace. Test-mode games omit telemetry.
There is no global telemetry observer or write during speculative execution;
only the returned committed state is counted. Standard and special card events
(recorded by ID/name and movement category) and actual CP changes are grouped
separately; direct dice/roll CP payments are distinguished from base card costs.

Damage ledger records resolved damage and actual HP removed; return/upkeep
combined mitigation pools retain gross component breakdowns without assigning
an imaginary split. Self, opponent, and unknown source ownership are distinct;
status provenance is recorded at known infliction paths and mixed or
unattributed grants remain unknown. Health transfers are not attack damage.
No Nyra damage is attributed to a hero's HP. Gross components are never added
to net settlements. Only explicitly audited call sites receive ownership.

Event histories use a validated URL-safe integer encoding and dictionary.
The normal <=8192-character handover is unchanged. An unusually long result
is retained in its original outbox and exported as complete JSON (not
truncated); Manager file import goes through the same fixture ticket, review,
duplicate and acknowledgement flow. Older bridge packets, 0.53.115 resumed
games and existing backups remain valid; absent event data stays unknown.

Verification: original game architecture and all existing test scripts,
four dedicated Phase 4 tests (including all 45 heroes' main roll/reroll
recording), prior telemetry tests, shared bridge equality, regenerated
offline manifest (1584 paths). Browser/device acceptance and authenticated
Drive sync require the user's installed apps. Phase 5 remains a separate
hero-specific resource/status analytics audit.

## Statistics instrumentation — Playtest 0.53.115

Paired manager 1.0.13; bridge v1 and autosave keys remain unchanged. New
trackStatistics games initialise purely serialisable counters. Engine HP/CP
mutations route through tracking-aware setters which preserve the original
assigned values. Damage categories counted at settlement, not previews.
Transition observations are attached to returned state, so failed or discarded
transitions add no persisted statistics; test-mode results omit telemetry.
Health history bounded to 64 initial/turn/final samples, compacted only if
necessary for the 8192-character bridge hash. A malformed optional payload
cannot stop transfer of the base result. Old saves and pending packets stay
valid without inferred telemetry. Named ability declaration/resolution/failure,
standard card draw/play/sell/upgrade and CP payments, and main offensive/initial
defensive dice are recorded. Detailed attribution of all damage, all card/effect
dice changes and hero-specific resource events remains a later audit. No
change to gameplay timing, artwork, cache algorithm or local storage keys.
All 1,584 offline entries verified. Original game architecture and all other
existing test scripts passed with three additional telemetry tests. Live
browser/install/Drive acceptance remains to be checked on user's devices.

## Mesmerize roll display — Playtest 0.53.114

The pending Mesmerize roll takes precedence over its interrupted token roll when selecting the displayed token reference. This prevents the same Mesmerize result from appearing as a separate recent roll while awaiting resolution. The original Bleed dice resume after Mesmerize resolves or its selected die is rerolled.

## Reject count and Spirit discard previews — Playtest 0.53.113

Krampus has a permanent Reject count, including zero, above attached tokens. The count opens the existing Reject deck viewer. Treant's optional Spirit payment screen explains the ability's benefit and updates the discard button with the selected Spirits and resulting damage or Barbed Vine.

## Alternate board previews — Playtest 0.53.112

The Board viewer shares form metadata with the active hero portraits and opens on the form in play. Named buttons select the full-board scans for Jean Grey/Dark Phoenix, Pale Lady/Werewolf, the two Cursed Pirate sides and all three Druid forms. The selected form is local to the viewer, with a separate in-play marker. The preview remains selected when browsing equipped upgrades and resets to the actual form each time the viewer opens.

## Optional Support reroll — Playtest 0.53.111

Spending Support on another player's dice creates a saved recipient decision. The recipient selects one of their own unlocked dice or keeps the current roll. The token is spent on making the offer, and the original roll and timing window are preserved until the recipient decides. Self-rerolls retain the existing dice picker. An accepted reroll uses normal announcement invalidation and dice tracking.

## Artificer upkeep reference — Playtest 0.53.110

Scrap Collector II displays the equipped upgrade card’s printed roll effect in the pending roll, result and resolution screens. The reference opens the full upgrade for inspection.

## Krampus Reject layout — Playtest 0.53.109

The Reject activation screen places **Resolve Reject effect** on its own line below the card image.

## Token overflow — Playtest 0.53.108

Rage collection uses the seat stored in the pending gain. Vengeful can therefore finish during defence even when the active player has January 2027 priority. Voluntary spends still follow the usual timing rules. Overflow buttons show how many incoming tokens fit and offer **Accept 0 · continue** when the stack is full. Ionic Energy uses its shared cap across both values.

## Token button wrapping — Playtest 0.53.107

The four-token Tactical Advantage Protect and transfer buttons place their icons above the label. Other token buttons in the match action panel move their label below the icons when the two would exceed the available width.

## Fixed-cost effect pickers — Playtest 0.53.106

Tactical Advantage, Blood Power, Acuity, Feathers, Cheer, Rage, Support, Battle Plan, Synth, Corpses, Ore and Tithe group their legal actions by cost. The shared number picker reveals all actions for a selected cost and keeps the selected number during redraws of the same decision. The action buttons retain their targets, dice selectors and previews. When every legal action has the same cost, the actions appear directly under their heading. Selecting a number changes the display only.

## Variable spends and live previews — Playtest 0.53.105

Single quantities use the shared effect picker, which wraps number buttons and updates the confirmation text. The picker maps each amount to the existing legal choice or action. Honor, Chi, Fire Mastery, Corpses, Premonition, Strength of the Ocean and Flame Blast use the same presentation. Card costs, Pickpocket, Spanner Strike, Shiver Me Timbers and Freezer transfers also preview the selected result.

Treant selects Seedlings, Saplings and Dryads separately for Harvest!, Splinter and Overgrowth, using the same allocation controls as Bone Armor!. Mutation! and Potion Explosion! select specific attached Potions before confirming the removal. The engine validates all selected Potion IDs against the pending removal before applying either card’s effect. Fixed-price action menus and individual Potion spends retain their named controls.

## Black Widow’s Sabotage reroll — Playtest 0.53.104

With four or more upgrades in play, Black Widow can reroll the selected defence dice once. In January 2027 play this happens during her defence response, after which priority returns to the active player. Both Sabotage and Sabotage II use the same reroll eligibility check.

## Paladin die face alignment — Playtest 0.53.103

The approved 1 and 2 are centred. The 1 uses the full Sword artwork from 2 to restore the clipped tip.

## Santa die face alignment — Playtest 0.53.102

The approved 2 uses a smaller axe and shifts the artwork left. The approved 3 uses a slightly smaller axe and the approved 6 uses a smaller star.

For future die face changes, show all six faces together with the original versions of the changed faces below for comparison before packaging the patch.

## Blind, Guard Break and die face alignment — Playtest 0.53.101

The Blind screen retains its title, effect and the afflicted hero’s die through the opponent’s response. The opponent can pass or modify the roll, and the same screen reflects any change before Blind resolves.

The January 2027 dice-modifier filter allows Quick Footwork! during a subsidiary roll. Its normal Roll Phase and ownership checks still apply. Duelist can use it to set their own Guard Break die to 4 or 5.

Centred Wolverine’s 2, 3, 4 and 6 faces and Santa’s 3 at their existing artwork paths.

## Psylocke’s Construct! reroll — Playtest 0.53.100

Construct! identifies the Manifest Die in the pending roll, uses the matching face artwork for the result and offers the same six faces in Test Mode.

## Black Panther die face — Playtest 0.53.99

Black Panther’s 2 face aligns with the other faces and uses the full Slash emblem at the existing artwork path.

## Duelist Footwork icons — Playtest 0.53.98

The five round icons use the position artwork and bonus symbols from Duelist’s leaflet. The hero strip and token viewer show the current position. Reposition, ability and card choices show the destination icon beside the position’s benefit. The resolution button and action log show the icons for applied Footwork bonuses.

## Footwork, Krampus dice and Alchemist displays — Playtest 0.53.97

Duelist’s Footwork stays visible on its own row with the current position. If Nevermore is on Duelist, it sits above Footwork. Other tokens sit below the permanent displays.

Coal uses a round token image. The first three Krampus die faces retain their original marks in aligned positions on square canvases.

Alchemist’s Potion summaries group identical Potions with a count. The inventory and action choices still identify individual slots. The Lab uses the printed board effects and The Lab II uses the installed upgrade card on the Upkeep, roll, attachment and reroll selection screens.

## Forgemaster armour and permanent token rows — Playtest 0.53.96

Masterwork and damage responses show the icons for the currently equipped Helmet and Shield, including both icons on combined choices. Craft buttons show the finished armour alongside the required Ore.

The hero strip puts the permanent displays on a row above the attached tokens. Nevermore uses its current holder to select the row and can share it with another permanent display.

## Ore previews and reroll label spacing — Playtest 0.53.95

Plain View buttons use their text label, including Ore card previews in the hand, deck and Available Effects. Named Ore controls and the Forge counters use the leaflet icons.

Blank and rolled dice trays share the same top spacing and row gap. The New label appears in the reserved space without changing the tray layout.

## Mobile match layout and Forgemaster’s die — Playtest 0.53.94

The mobile layout reserves the measured height of the fixed Hand and Board bar, plus its bottom inset and a small gap. A resize observer updates the spacing when the bar wraps or is redrawn. The action log and the end of the arena can scroll above the bar.

The card viewer fits the image to the measured width and height on mobile and desktop. Its image area shrinks within the dynamic viewport to allow for wrapped controls. Loading the image or resizing the viewport recalculates the fit, and Fit resets the scroll position.

Forgemaster’s enlarged anvil uses the existing 6 face artwork path.

## Forgemaster Ore icons — Playtest 0.53.93

Gold, Diamond and Ultimanium use transparent cut-outs of the Ore artwork beside the helmet blueprints on Forgemaster’s leaflet. The Forge shows each cut-out with its live count. Individual Ore controls use the same artwork in Available Effects, mining and Forge choices, the hand, and references. All three icons are included in the offline cache.

## Bone Armor! and The Forge — Playtest 0.53.92

Bone Armor! offers a quantity dropdown for each available Undead type. The current picks determine which quantities stay enabled and how much damage the card will prevent. Confirming submits the matching legal card choice. Cancelling returns to the hand before spending CP or removing Undead.

The Forge appears at the left of Forgemaster’s token strip on desktop and mobile. Gold, Diamond and Ultimanium counts include zero and reflect the Ore currently on the Forge. Selecting the display opens the Forge inventory in Hero Details with the Ore, mining and crafting references.

## Duelist and Raveness die faces — Playtest 0.53.91

Duelist’s 1 and 2 use the same rapier alignment as his 3, with the full blade visible. His 6 uses a larger symbol positioned farther left and lower. Raveness’s 6 fills more of its square. The revised 192 × 192 WebP files retain their existing artwork paths.

## Corpses, Nevermore and Shape Shift — Playtest 0.53.90

Corpses and Nevermore use the leading hero token strip on desktop and mobile. The Corpses dial displays zero, and each Nevermore marker follows its current holder with its owner’s stored Vitality. Raveness mirror matches label each marker by its owner’s seat. Both counters use the standard token reference.

Feathers use the circular token crop. Raveness’s and Druid’s 1 faces retain their artwork paths and match the other faces’ layout. Shape Shift renders one group per eligible hero, including the January announcement window when the active Druid already has priority.

## Available Effects headings — Playtest 0.53.89

Retain the heading when The Mines and The Forge, Grim Pursuit, Corpses, Feathers, Shape Shift, Potions, Rejects, Ocean or Cheer has one playable action. Shape Shift uses the same token art as Hero Details. Potion groups retain their token icons, and the Corpses heading uses the dial artwork. Krampus’s Reject previews appear alongside eligible activation actions.

The UI tests render these headings and check Forgemaster as his choices drop from two to one to zero in both rules profiles.

## Forgemaster die face and action previews — Playtest 0.53.88

Forgemaster’s 1 and Pick artwork now occupy the same vertical area as his other die faces. The corrected image retains its existing artwork path.

The Mines and The Forge pairs card previews with eligible actions. Discard allows card sales only. The hero leaflet permits Scrap at any time subject to phase restrictions. In January 2027 play, the defending Forgemaster can use eligible Scrap effects when priority passes after the Defensive Roll Attempt. Ore on the Forge can always be inspected from Hero Details.

## Phoenix Burn icon — Playtest 0.53.87

Button labels recognise Phoenix Burn as its own status. Dark Phoenix’s passive, Acuity, Upkeep and removal choices use the dedicated Phoenix Burn icon. Ordinary Burn retains its own icon when the two statuses appear together.

## Cyclops timing and Storm’s Charged Effect — Playtest 0.53.86

The January 2027 rules remove the “then” action window. Cyclops resolves ability gains and Leadership bonuses at their normal steps, including Focus Fire during targeting and damage at settlement. No Matter What! and Hold! resolve both parts of their effects as a single card play. Classic keeps its original “then” timing. A January save paused at a former “then” prompt resumes the pending effect on load.

Available Effects shows the Battle Plan header and icon even for a single option. Each spend displays its cost. Storm’s Lightning decision describes the Charged Effect of the selected ability, including its equipped upgrade and straight variant.

- [Official January 2027 rules update](https://shop.dicethrone.com/blogs/news/2026-rules-updates)

## Skyward reroll priority — Playtest 0.53.85

Skyward follows New Rule 3 from the supplied Dice Throne Inc. rules announcement of 2 October 2026. The active player can change the dice first. During the dice response, the Skyward holder can pay 1 CP to reroll only their die. Each reroll returns priority to the active player. When the holder passes or has no eligible response, the final result resolves once. The existing dice-only card and effect checks continue to apply during the roll.

## Hero form portraits and Freezer placement — Playtest 0.53.84

The match header crops the face from the active alternate board scan for Dark Phoenix, Werewolf, Cursed Pirate, Bear Form and Cat Form. Each player’s portrait follows their own form and returns to the standard image on reverting. Match setup uses the standard portraits. Iceman’s Freezer appears first in the mobile token drawer.

## Freezer and Recovery displays — Playtest 0.53.83

Iceman’s mobile token drawer shows both stored quantities, including zero, with muted icons and pale blue counters. The Freezer display opens the existing reference. Wolverine’s Rage-triggered Recovery rolls carry their card reference into the pending roll and result. The printed ability opens the complete card.

## Combat Action log — Playtest 0.53.82

The Dark Phoenix form passive can choose Phoenix Burn on activation while Paralyze blocks status gains printed in the Offensive Ability. The choice and the infliction after targeting have separate log entries. For example, a three-of-a-kind Mind Attack can inflict Phoenix Burn while its Acuity gain is blocked. The status deals damage in the holder’s Upkeep. [Dice Throne Advanced Rules and Clarifications](https://docs.google.com/document/d/1_GJz22nkGmcEjThXgEUlb8OykrNNigs33xpSywnwTRc/edit)

The log records selected token costs and outcomes alongside damage totals. Roll Phase totals use damage before mitigation, the recorded ability base where available, the applied attack reduction and effective prevention, and any damage taken by Nyra. Return, Upkeep and isolated damage also report effective prevention. The log shows the latest 50 entries initially and can display earlier entries from the same match.

## Gambit’s Aces and Iceman’s Glide — Playtest 0.53.81

Gambit lists eligible Aces in Diamond, Heart, Spade, Club order for every charge batch. The allocation counts use the same sized Molecular Acceleration icon in decisions and Hero Details. The roll tray shows the relevant Ace’s printed Explode Effect before the roll, with the result and while the result can still be altered. The reference opens the full Ace card.

January Rule 1 preserves active-player timing except during Rule 3 subsidiary rolls. Iceman’s leaflet allows converting five Ice Shards and makes conversion part of the transfer sequence. The Frostbite clarification places the transfer after damage and allows Glide to be spent at the same conclusion. The January implementation permits board conversion during the after-damage transfer, its continuation and the Glide Path choice. Stored shards can be converted during the transfer and the stored Glide can be taken from The Freezer. The original damage is already settled and Glide is still limited to one spend per turn. [Dice Throne Advanced Rules and Clarifications](https://docs.google.com/document/d/1_GJz22nkGmcEjThXgEUlb8OykrNNigs33xpSywnwTRc/edit)

## Subversion! and Mjölnir — Playtest 0.53.80

Black Widow’s player panel and hand show the current-turn upgrade count while she holds Subversion! or has played it that turn. The display and the card’s damage use the same counter. Mjölnir retains its throw or retrieve heading in Available Effects with one or more eligible discard choices. Each choice includes its discard action and card preview.

## January Roll Phase conclusion — Playtest 0.53.79

The January rules limit the conclusion of the Roll Phase after damage to effects with timing that applies there. The engine closes ordinary card and token actions during those effects, and the same checks drive the hand and Available Effects. Head Bash! remains playable on a qualifying hit. Combo and Glide still start their additional Roll Phases. Subsidiary dice and separate incoming damage keep their own response windows.

The official Advanced Rules and Clarifications section **List of Damage Dealt Successfully Effects** specifies Defensive Roll Phase Step 7, with Combo and Head Bash! as examples. The playtest already supports Elude! on an open Agility roll and removes Decrep-ify at the end of the Roll Phase. [Dice Throne Advanced Rules and Clarifications](https://docs.google.com/document/d/1_GJz22nkGmcEjThXgEUlb8OykrNNigs33xpSywnwTRc/edit)

## Time Bomb, Agility, Mjölnir and Hero details — Playtest 0.53.78

Time Bomb displays the current countdown on each mobile token badge and beside each desktop token. Undercover Mission was checked against Scarlet Witch with zero and six Ability Upgrades in play. New bombs start at 0:02 and at 0:01 respectively, following Black Widow’s leaflet. Infiltrate II can advance a bomb immediately after inflicting it.

The Agility roll uses the description next to its icon and includes the Elude! timing for Black Widow. Mjölnir discard controls show plain card names and retain the separate View button. Desktop Hero details use a fixed heading and open by default. Rendering preserves manual disclosure changes.

## Delayed Poison icon — Playtest 0.53.77

Button labels treat Delayed Poison as a single status name. The ordinary Poison icon appears when a label refers to Poison separately. The test suite checks Ninjutsu’s six, the end-of-turn choice, attached tokens and removal choices.

## Incoming damage strip placement — Playtest 0.53.76

The strip appears in the match area only. The hand and card viewer show card information and available actions.

## Live incoming damage — Playtest 0.53.75

The sticky damage strip sits below the action heading and also appears in the hand. It previews known damage before targeting under Pending attack and uses the engine’s settlement totals once the hit is ready. Defence, return damage, mitigation, simultaneous Upkeep damage and isolated damage use their existing calculation paths. The strip shows positive amounts only, keeps separate damage sources distinct and groups them in player order.

Attack and Upkeep settlement close their previews while leaving data available for follow-up effects. Earlier saves use their current phase to determine whether damage is still pending. Roll results use the state produced by the roll so any effects resolved by that roll are reflected on screen.

## Player order and Gunslinger’s Upkeep — Playtest 0.53.74

Opposed rolls, including blank trays, revealed results and die pickers, display the players in seat order. The roll engine retains the existing die indices and owners. Gunslinger’s Duel test presets use the same die ownership as the actual roll. Two-player effect choices and Rock, Paper, Scissors reveals also use fixed left and right columns.

Quick Draw treats an uninitialised Reload stack as zero. It grants one Reload per Gunslinger Upkeep up to the stack limit of two, including in matches already saved with an empty stack. In January rules, Quick Draw remains an Upkeep choice when other effects are pending.

## Status-effect choice groups — Playtest 0.53.73

What Status Effects? previews each hero’s removable effects and stack counts above that hero’s removal button, including an empty preview when the hero has no effects. Single-token removal and transfer choices use the same hero headings, with transfers grouped by the token’s current holder. Conjure groups gains by the source leaflet. Mirror matches distinguish identical heroes by player number. Groups stack on narrow screens.

## Loki display, chosen-player effects and dice sizing — Playtest 0.53.72

The Bag of Tricks token display shows one stack counter. Individual bags retain their original Loki and are still resolved separately during Upkeep. Hero Details lists the player’s active Spellbound abilities using their current upgrade names. The Offensive Roll Phase still marks each blocked ability.

Conjure can draw a Positive Status Effect from the acting player’s own leaflet or the opponent’s. The opponent can discard a card to block either gain. Reality Warp uses its separate opponent-only option. What Status Effects? offers either player as the recipient, including a player with zero removable effects.

Desktop trays use the same width cap before rolling, when revealing the result and while resolving it. The mobile tray rules retain their existing sizes.

## Krampus’s Reject deck viewer — Playtest 0.53.71

The Rejects section in Hero Details contains the dedicated draw icon and count. The button opens the deck viewer with all six Rejects, their current locations and a View button for each card. The list is alphabetical so it does not reveal the draw order. The discard line shows card names when populated and zero when empty.

## Card backs — Playtest 0.53.70

Match setup has a display preference for the 45 hero draw-pile icons beside the promo checkbox. The app defaults to the shared back and stores the preference separately from the match. The new artwork applies in the desktop hero panel and the mobile Hero details sheet.

All three face-down choices in Loki’s Illusion use the same dedicated back. Krampus’s Rejects back sits beside the standard discard link and shows the remaining cards in the separate Rejects draw pile. The catalogue and all card backs are included in the verified offline manifest.

## Match interface fixes — Playtest 0.53.69

Quantity pickers with their own disclosure use its visible heading and keep a visually hidden fieldset legend for assistive technology. This covers Honor and other uses of the same control, including Ocean, Premonition and a single Chi picker. The two Chi pickers retain their separate labels when both are available.

Premonition shows each drawn card with its View button and a row of two deck placement buttons. Spellbound uses the existing ability key to mark the matching ability and its variants in the Offensive Roll Phase list. Time Bomb shows its effect and empty die tray before rolling and keeps the panel during any dice response. Bag of Tricks and Cosmic Ray display the roll explanation beside the token icon.

Thor’s passive shares its action legality check with Available Effects. The panel retains the last acknowledged Mjölnir options across response windows and updates its badge when the pile of eligible discards or the direction of the move changes.

## January 2027 Roll Phase timing — Playtest 0.53.68

The active player can play the additional audited Attack Modifiers before applying effects to a target. Early damage goes into the pending attack. Status effects that require the target wait until effects are applied. Run Ya Through! queues its Powder Keg so a duplicate explodes at infliction and Thick Skin II can still prevent the replacement. Liar Liar! keeps the attacking Loki as the source of the recipient’s Bag of Tricks. Blood Boil! counts the target’s Bleed when played after targeting, including Bleed inflicted by that attack.

Budō and Samurai’s other offensive Honor gains are available before targeting. Existing Honor can be spent against the attack to make room when at the stack limit. Reload, the damage roll of Grim Pursuit, and Shock Bot can modify an established attack before targeting.

Sneak Attack and Gambit’s Ace rolls use the existing dice-only response window, including after a saved response is reloaded. Warrior of Wakanda! and Surprise Bite! stop converting damage once the defender rolls or declines defence.

The four remaining issues reproduced in the 0.53.67 check are covered. Review against the consolidated rulebook when it is available.

## January 2027 effect order — Playtest 0.53.67

When multiple Upkeep effects are available, the active player chooses which to resolve next. Each selected effect uses its existing roll, card or token controls. Burn, Poison, Cursed Doubloon and Cursed damage enter the Upkeep total in the chosen order. Ordinary damage and prevention still settle together before checking the winner. Isolated damage such as a Powder Keg explosion resolves during its own effect.

Once damage is applied, the active player can order both the Wound and Phoenix Burn removal rolls when they are pending together. The same choice is available for simultaneous end-of-turn effects, including Delayed Poison and Bushido. The current effect and its continuation are preserved in saves. Classic matches use their existing order.

This patch implements the turn-boundary cases of Active Player Priority in the supplied October 2026 announcement.

## Offensive timing and hero rulings — Playtest 0.53.66

The shared activation path applies self-effects such as Covered Shot’s Evasive, Combo Strike’s Chi and Holy Attack’s healing before targeting. Effects that require a specific recipient still apply to that recipient. Existing saves paused at targeting resolve any outstanding self-effects once.

Get Some!, Volley!, Red Hot!, Throwing Stars! and Stomp! are playable when the Attack is established, before applying target effects. Take That! and Huzzah! use the same eligibility check. The cards add damage to the pending Attack, while their target-dependent statuses wait for the target step. Dryad can prevent a queued negative status.

Elude! follows its printed Roll Phase timing and the clarification that its Agility die must still be open. Devise and Devise II award CP if the qualifying result can be made without the Manifest slot. This implements the board’s wording when several dice sets qualify. Sun Marked heals during a qualifying Attack under Parlay, following the general Parlay ruling that the Attack still takes place. These changes apply in both profiles.

## Walk the Plank and Grim Pursuit — Playtest 0.53.65

Walk the Plank records the selected effect in the Offensive Roll Phase. The steal or discard happens after targeting, before defence. In classic matches the defender can spend their last CP or legal card before the effect resolves even if that makes the chosen effect fail. The January profile restricts the defender to the announcement response. Abyssal Walk applies both effects in the same target step. Saved discard prompts from older builds retain their original continuation.

Transferred Grim Pursuit can be spent for the extra Roll Attempt or the five-die Attack Modifier roll. The roll uses the holder’s dice and adds zero for a holder without Horseshoe faces. Each of the two spends is still limited to once per turn.

Timing follows the supplied Dice Throne Advanced Rules and Clarifications entries on Walk the Plank and Transferring Grim Pursuit.

## Income and dice choices — Playtest 0.53.64

After Upkeep, an active player at 15 CP with a playable Instant Action that costs CP can use the hand before selecting **Collect income**. The Income window can be saved and resumed. Income still grants CP before drawing and uses the existing Premonition and Coal rules. Skipped Income and turns without the cap decision continue automatically.

So Wild! and Twice as Wild! show the current face in the existing dice picker. A same-face choice spends the card and CP normally. The announcement remains in place if all selected faces stay the same. Frozen dice remain unavailable for selection. Both changes apply to both timing profiles.

Timing follows the supplied Dice Throne Advanced Rules and Clarifications entries on Maximum CP Limit and Modifying Dice.

## Retribution, Shame and Shape Shift — Playtest 0.53.63

Full avoidance or prevention cancels Retribution damage, including when Illusion resolves after the token was spent. Half-prevention effects preserve Retribution eligibility when they reduce the final damage to zero.

Shame is committed as soon as the ability is known to be an Attack. A failed Blind check or a variable effect that produces no Attack preserves the tokens. Normal and undefendable damage use the committed reduction. A token gained after commitment carries forward to the next Attack. Retribution and Shame corrections apply to both rules profiles.

In the January 2027 profile, the defending Druid chooses a form in the response to the offensive announcement, before the ability resolves. Classic matches retain their original Shape Shift windows.

Timing follows the supplied Dice Throne Advanced Rules and Clarifications entries on Retribution and Prevent Half vs Prevent All, Shame, and Shape Shift.

## Roll Phase timing — Playtest 0.53.62

A duplicate Powder Keg opens an isolated 3-damage event before the interrupted decision resumes. Thick Skin II can prevent the incoming Keg after the old Keg explodes. Parlay blocks the affected Attack’s damage and the old Keg’s damage resolves independently. The flipped Cursed Pirate’s Cursed passive checks for an Attack when the Offensive Roll Phase concludes. It covers collateral-only abilities and failed Blind or Blinding Light, and skips roll restarts and Stun lockouts.

Stun and Ultimate lockouts apply to the defending hero’s reactions and passive abilities during resolution. Isolated damage caused during an Ultimate inherits the lockout. Blessing of Divinity can still save its holder. After a qualifying Stun hit, Barbarian can play Head Bash! before the extra Offensive Roll Phase begins.

Necromancer’s Undead removal roll opens after damage and the game-over check. Each activation that requires a check contributes one die. Deadman’s Party still waives those rolls. A save already paused in an Undead removal roll from 0.53.61 can finish that roll and resume its saved damage step.

The changes apply to both rules profiles. Timing follows the supplied Dice Throne Advanced Rules and Clarifications entries on Powder Keg and Thick Skin II, Cursed, Kinetic Energy during Stun and Ultimate, and effects that follow damage dealt successfully.

## Upkeep damage — Playtest 0.53.61

The Upkeep engine records ordinary effects such as Bleed, Wound, Phoenix Burn, Holy Presence, Nanobot and Cosmic Flare against the affected hero. It combines those amounts with Burn, Poison, Bag of Tricks, Disruption and Cursed Doubloon damage, then applies each hero’s prevention to their own total. Cursed damage bypasses prevention and still counts towards the same Health loss. Both heroes’ damage settles before the game checks for a winner. Isolated damage such as Time Bomb still resolves immediately.

Bleed determines damage and removal on its roll. Wound and Phoenix Burn roll for removal after settlement. If a new Phoenix Burn is inflicted during the same Upkeep, it gets its own check without repeating the earlier damage. The normal response panel can offer the non-active player prevention before the combined damage. Existing saves paused at one of the former per-source screens can resume with their pending damage included in the total.

- Dice Throne Advanced Rules and Clarifications, **Golden Rules**, **Upkeep Phase** and **Nanites and Nanobot activation**

## January 2027 timing — Playtest 0.53.60

New standalone and linked matches save `rules: 'jan2027'`. Saves created before this patch keep their timing and deck behaviour. The active player can act before passing. A valid opposing action returns priority to the active player. The game stores the pending step in the saved response, so a match can resume the same handoff. The match screen uses the existing controls and Available effects panels.

The playtest covers the announcement, post-defence-roll and pre-damage response points, plus dice-only responses on subsidiary rolls and prevention or avoidance of isolated hits. An exhausted standard Hero deck draws no cards. Krampus’s Reject deck still recycles, and Income still grants CP. Bad Tidings closes the intermediate CP response. Dryad retains its prevention choice, and Invisibility and Recourse II use a dedicated defence choice. Guard Break acts before Webbed converts normal damage. Flying Punch!, Sargey and the naughty branch of Extremely Naughty! close when defence starts or is declined. The patch also applies the published Monk and Paladin gain timing, requires the tokens for Never Let Go!, and resolves Donut, Strength of the Ocean and Bag of Tricks healing immediately in new matches. Ensnare’s end-of-phase Webbed timing and Infiltrate II’s bomb order continue to apply.

Review against the consolidated rulebook when it appears. Follow-up testing includes player-selectable ordering of simultaneous effects in hero-specific sequences and the remaining cross-set damage-settlement findings from the timing audits.

- [Official January 2027 rules update](https://shop.dicethrone.com/blogs/news/2026-rules-updates)

## Available effects notifications — Playtest 0.53.59

The match UI compares each hero’s current effect rows with the choices last shown in their panel. Closed panels show **new** and **changed** counts. Quantity, target and dice-option changes can change a row’s count. Consumed or expired effects fall out of the notice immediately. Opening a panel acknowledges that hero’s choices. The first display of an existing match establishes the starting set of effects. Prior notices are session-only. The phase-specific reminder, such as Guard Break, is independent of unread notices.

The README now groups older releases into a short summary table. Game rules, saved matches and the Tournament Manager bridge use the existing formats.

Verification: 30 Node test entries passed, including effect notice regressions and 30,932 baseline comparisons. The manifest verified all 1,528 offline resources. Chromium covered the badge interaction at 320, 390 and 1,280 px, then upgraded from 0.53.58 and resumed a saved defence offline.

## Available effects redesign — Playtest 0.53.58

The match UI groups legal effects by hero and sorts them into This decision, Dice, Damage and Other effects. The collapsed heading counts rows and calls out choices tied to the current decision. A quantity picker shows only the legal amounts, with the selected spend and payoff on its action button. Effects with distinct actions or targets, including Tactical Advantage, Blood Power and Cleanse, have expandable rows. Inline effects retain the original acting seat, choice indices and dice plans. The UI remembers the panel and active row when returning from the dice editor in the same turn. Single-action effects, hand cards and the existing rules engine use their usual action paths.

The release updates the game UI and verified offline manifest. Saved matches, artwork, hero and engine modules, and bridge protocol v1 retain their existing formats. The optional architecture test harness includes regression checks for the grouped Chi and Tactical Advantage controls and the Guard Break reminder.

Verification: 30 Node test entries passed, including the architecture harness. The 0.53.57 comparison covered 30,932 checks, including 3,254 game transitions, and all 1,528 offline resources passed manifest verification. Chromium checks passed at 320 px and 390 px with touch emulation and at 1,280 px with a mouse. Chromium also verified the upgrade from 0.53.57 with a saved defence, and separately verified a fresh install, offline reload and Chi spend. Physical Android acceptance is pending.

## Game storage and concurrent-window safeguards — Playtest 0.53.57

R3 and game-side R4: `docs/game-session.js` obtains an exclusive origin/profile-scoped Web Lock named `dice-throne-card-pilot-v2:exclusive-game` before loading `app.js` or reading/writing game state. Holds it throughout gameplay, including pending result and receipt operations. A second window cannot initialise gameplay; it preserves the launch/receipt fragment and offers Retry opening game. Leaving the original document retires its writer, releases the lock, and inhibits controls. A back/forward cached page cannot resume its stale writer; explicit reload is required. No forced reload, takeover, lease expiry or cross-profile synchronisation. Unsupported/failed lock reservation fails closed; modern HTTPS/localhost browsers with Web Locks are required. Older pre-lock releases do not cooperate; close all older windows before upgrade. Browser/PWA activation and lock handover need real-device testing. No new storage keys or schema.

The app checks writer activity before render/save, result capture, result discard, incoming handovers and new initiative. Ordinary autosave failures show a persistent warning and Retry saving, cleared only after a successful write. Basic unreadable/malformed autosave detection preserves the original raw slot; explicit confirmation is required to attempt replacement. This is not full deep validation or a save manager. Failed acknowledgement writes retain the fragment and pending result instead of consuming the handover. Existing outbox and game save formats remain unchanged. No rule, engine, hero, art, cache algorithm or shared bridge modifications. Result packets report 0.53.57. The hashed offline manifest includes the new bootstrap script; all existing images retain exact bytes.

Validation: 29/29 offline, artwork and session simulations (six new session tests). Recovered architecture/UI/integration suite passed with save failure, explicit replacement, failed receipt and retired-writer checks; direct comparison with 0.53.56 produced 30,932 baseline comparisons, including 3,254 transitions across all 45 heroes. All 1,528 offline manifest hashes verified. Manager 0.8.6 regression suite 204/204 passed. Chromium localhost navigation attempted and blocked by administrator; no claim of real Web Locks, PWA handover or BFCache success. User acceptance pending. Next: manager 1.0 release candidate/final readiness gates.

## Conservative legacy cleanup — Playtest 0.53.56

Verified the current runtime references before removing the unused `.card-token-choices` CSS, the two old `docs/icons/die-192.png` / `die-512.png` icons, and Psylocke's superseded `art.manifestDie` image (`docs/art/hero-37/029.webp`). The active token renderer explicitly uses `art.manifestDice[(player.manifestDie||1)-1]`; the six live die images retain paths 030–035, and the migration inventory retains its original source hashes and ordinals. The retired image is excluded from the generated cache manifest, and normal activation garbage collection may reclaim it when safe. Keep all uncertain artwork candidates, saved-state fallbacks and the cache migration code for skipped-version upgrades. All gameplay, hero code and bridge v1 remain unchanged except the app's recorded release number. No user storage deletion. The incremental patch is an overlay; delete the three retired repository files separately.

Verification: 23 offline/worker/UI/artwork tests passed; the recovered gameplay/architecture suite passed; 1,527 resources verified (176,582,296 bytes). The 1,372 retained images match their historical source hashes. Real device acceptance remains required. Next: manager 0.8.5 backup/data integrity hardening.

## Offline retry recovery — Playtest 0.53.55

Source-confirmed UI defect: Retry previously cleared `failedUpdate` before calling `registration.update()`, which may settle without a replacement worker starting. The previous active worker can then report ready and hide the failed-update message. This explains a possible no-op retry, not the underlying cause of the PC installation failures. Retain the error until an update actually starts. After an unsuccessful update request with no new active/installing/waiting worker, offer an explicit **Reload to resume update** action with instructions to finish any current game first. Never auto-reload or unregister. A delayed `updatefound` event supersedes the fallback. Failed initial registration is retried by registering again, whereas an incomplete active version is repaired directly. Failed network attempts identify the resource path; storage quota errors retain their existing handling. Previously verified resources remain reusable. No artwork, engine, hero, protocol or save-key changes; manager 0.8.4 unchanged. The update must first activate before the new interface can be used.

Validation: 22 simulated worker/UI and actual artwork/hash tests pass (four new UI tests), recovered architecture/gameplay/UI/integration suite passes, 1,528 manifest paths verified. Browser lifecycle and the cause of the PC errors are not established. User acceptance should verify normal incremental update, explicit reload fallback if preparation fails, offline restart, artwork and linked/standalone gameplay; no need to intentionally clear the cache. Manager 0.8.5 and conservative legacy cleanup remain outstanding.

## Lossless artwork externalisation — Playtest 0.53.54

All 47 original bundle scripts retain their exact execution order and artwork assignments; only the 1,373 data-URI literals are replaced with relative `./art/<group>/<slot>.webp` URLs. Every binary file is the exact Base64-decoded source WebP. No recompression, artwork omission, game-engine change, new storage key, or integration protocol change. All 45 character modules, special artwork (transformation boards, companions, manifest dice, etc.) and manager 0.8.4 remain unchanged. The source archive was directly compared to all 1,373 files and rewritten scripts. Original source and image digests are recorded in `tools/artwork-migration-source.json`. Keeping the existing filenames as small catalogues avoids a manual deletion migration.

Offline manifest: 1,528 resources, 176,629,164 bytes (168.45 MiB), 24.63% smaller than 0.53.53's 234,364,795 bytes. Total artwork catalogues: 52,550 bytes, versus 220.28 MiB of Base64 scripts. Individual images are loaded when requested by the existing UI, while all image files are prepared in the offline cache. Existing image viewers, source attributes, card/dice lookup arrays and hero indexing remain unchanged. The image file paths are relative to the application root; they work under the GitHub Pages subdirectory. `.gitattributes` now disables EOL conversion for deployed `docs/**` paths to preserve the manifest hashes; the original unchanged runtime files retain their original bytes (including existing CRLF files).

Migration: the worker records the exact 0.53.53 source bundle hashes, checks the corresponding shared verified-cache keys and holds only one old bundle in memory while extracting images. Every candidate's raw bytes must match its new manifest entry before caching as image/webp; absent or mismatching sources fall back to the original verified network download and retry path. Current release cache entries are not deleted until natural activation. Verified partial entries are reusable after interruption. Progress still counts all entries, but broadcasts first/last and every ten resources rather than every resource. With all old cache entries present, 1,373 images can be reconstructed locally, 106 unchanged entries reused directly and 49 changed paths (359,427 bytes total) downloaded. This excludes the worker script, HTTP overhead, and normal requests; fresh install downloads all resources. Nominal peak cache footprint during the one-time migration is about 389.02 MiB plus browser overhead. The old bundle contents are garbage-collected after successful natural activation, unless another update is already staging. The exact Android peak memory and storage/crash behaviour remain unmeasured.

Verification: recovered architecture/UI/integration suite passed; 15 simulated worker/status tests (four new artwork-migration cases) and three new actual-catalogue/hash tests passed. All image bytes and catalogue substitutions verified against the supplied source repository, all 1,528 offline hashes verified. The patch changes no gameplay rules, hero modules or bridge. Actual device acceptance and real-browser cache lifecycle are still required. Test fresh install, 0.53.53 upgrade, special art and offline linked/standalone game completion. Use a single repository commit (Git/GitHub Desktop) for deployment of the 1,373 images and associated code. Do not clear storage to force an update. The optional compact builder reconstructs the complete patch using a verified original 0.53.52/53 source archive or directory; it requires Python 3 and does not change the source. Keep manager 0.8.4; R1/R2 and other manager 0.8.5 hardening remain outstanding. Conservative legacy candidates are not removed in this release.

## Offline update reliability — Playtest 0.53.53

Scope: first release following the offline/legacy audit. No artwork extraction or speculative legacy deletions; manager remains 0.8.4 accepted and 0.8.5 data hardening is still pending. All 45 heroes, the gameplay engine, bridge v1 and localStorage keys remain intact. `app.js` changes only the reported game version.

`docs/service-worker.js` embeds an explicit 155-entry manifest (path, SHA-256, byte length). `tools/build-offline-manifest.cjs` regenerates it from the exact release files and checks version alignment and script coverage; run after any runtime changes, before publication. Keep deployment bytes and line endings identical to hashed bytes. The service worker itself is versioned by the browser registration, not a precache entry.

New storage cache: `dice-throne:<scope>:verified-assets-v1`. Keys combine the original path with a SHA-256 query component, used internally only. Verified responses are immutable for the worker's release. New install stages one resource at a time: reuse a verified key; otherwise try matching bytes from the old version-named cache; otherwise download the exact release bytes with up to three attempts and a two-minute per-request timeout. Quota errors fail without repeated writes. Hash mismatches are rejected, including when a GitHub Pages deployment is incomplete. Verified partial entries remain for retries, while the old complete cache is untouched. No `skipWaiting`; natural activation follows closure of all previous controlled windows. After confirming completeness, activation removes unreferenced keys (unless another update is already staging) and obsolete version caches. Failed staging cannot trigger old-cache deletion. If an active resource is evicted, the worker only repairs it with matching bytes; it does not mix in newer code. Browser storage eviction is still outside application control.

`install.js` tracks worker status, target version, resource counts and explicit failure/retry. Ready requires the controlling worker's version to match the page and the full manifest to be present. The old 0.53.52 UI cannot display the new worker's progress on the initial upgrade; the user must close all game windows and reopen after preparation, verify the new header and ready status. Later releases show the waiting update and allow deliberate closure/reopening. No forced reload. The first migration can still temporarily duplicate approximately 223.5 MiB of cache contents; the new cache format avoids full cache copies on subsequent releases. The old 47 Base64 art scripts remain eager-loaded at startup, so renderer memory pressure is not eliminated in this step. Exact crash cause remains unverified.

Verification: 155 manifest entries matched the actual files; 152 unchanged from 0.53.52 (234,051,160 bytes), 3 changed listed resources (313,635 bytes); all hero modules, art and integration.js byte-identical. Recovered game architecture/UI/integration suite passed; 11 new simulated worker/status tests passed (old-cache migration, partial retry, small subsequent update, wrong content, quota, cold status/repair, fresh installation and UI status/activation safeguards). Browser navigation attempt blocked by `ERR_BLOCKED_BY_ADMINISTRATOR`; no real-browser service worker lifecycle, CacheStorage quota or Android crash outcome verified. Device acceptance required. No optional historical baseline comparisons rerun. No manager application code changed.

## Test mode

Playtest 0.53.34 uses the shared illustrated face picker in the roll tray. Unrolled dice accept face selections before rolling, and rolls requested during a transition offer the same picker in the current match panel. The Offensive Roll Phase has a separate **Edit dice faces** switch for editing rolled dice while preserving holds. Clicking an offensive ability in Test mode finds dice that satisfy the engine’s requirement, then announces the ability through the normal action. This respects frozen dice, unusable symbols and Spellbound. On the first attempt it runs the ordinary roll before announcing the ability.

Playtest 0.53.33 adds a header checkbox. Health (1–60) and CP (0–15) can be edited for both heroes while a match is active. Applied changes appear in the action log and save with the match. Pile plays temporarily supply the actual card copy to the normal hand-play path, which checks timing, cost and targets. Opening a card from a pile leaves its position intact until playing it.

In Test mode, a transition pauses before consuming unresolved dice. The app supplies selected or random faces, then runs the existing transition and roll display. When later rolls depend on earlier results, each remaining set of dice is offered in sequence. Test mode and unconfirmed face selections are session-only.

## Card resolution

Monk’s Serenity II passed automated timing checks in both of his Main Phases with 2 CP and the user confirmed it in playtesting. Instant Actions are blocked during the Discard Phase and the fix is pending.

Playtest 0.53.4 scopes pending card numbers to their owners. Roll-related draw availability and discard reshuffling use the same ownership check. Cyclops applies the current Leadership card's exclusion to its owner's deck when spending Support. Deadpool's special permission to play …Dealt It! during a pending roll checks that the roll belongs to his own He Who Smelt It… card.

The audit reproduced Paladin's Tithe skipping Mighty! during Tactician's War Room! roll and Cyclops's Support skipping Consecration! while Need a Hand?! was pending. Regression tests cover both, the owner's own discard exclusion, and Deadpool's card pairing.

Playtest 0.53.3 fixes Wild Shadow! resolving as Concuss! through a legacy branch for card number 29. Card numbers are local to each hero deck. Barbarian's module applies Concuss!, while Wild Shadow! passes its selected faces to the shared dice modifier.

Regression checks cover Mighty Blow against Shadow Defense, a single change with and without enough Daggers for Poison, two changes while in Shadows and Barbarian's Concuss!.

## Match interface

### Playtest 0.53.50

Paired manager 0.8.1 result-transfer release. Shared v1 bridge adds validated result and acknowledgement envelopes; new game setup creates a stable result ID, original starter and persistent Test-mode-used marker. Final engine state supplies result, ordered health/CP, turn counter, completion timestamp and promo status. `dt-offline-result-outbox-v1` stores immutable pending packets and handled IDs separately from the existing match autosave. Results survive new games/reload, and only explicit receipt or discard clears them; storage errors warn. Pre-update games and mirror matches require manual recording. Normal gameplay unchanged. Tests cover linked capture, standalone draw, test-toggle persistence, reload/ack and no resurrection. Device acceptance outstanding. No full gameplay save-management or fixture sequencing in this update.

### Playtest 0.53.49 (accepted)

Integration foundation, paired with Tournament Manager 0.8.0. Shared `docs/integration.js` v1 protocol, fixed deployed app URLs, explicit ordered 45-hero mapping, validated launch/return navigation and `uiBridgeTicket` / `uiStartSeat` autosave metadata. Normal game initiative remains authoritative (including ties); record initial active seat once, never substitute final active player. Standard linked games disable promos and start with Test mode off; normal game controls and rules remain unchanged. Safe replacement confirmation, duplicate active-ticket protection and manual return to the exact fixture. No automatic results, outbox, receipt or fixture sequencing in this release. See `integration-architecture.md`. The user-provided 0.53.48 repository is the baseline. Recovered current game regression suite and added integration assertions passed, live browser handover unverified due to navigation restriction. Changed-file-only patch; no artwork or engine changes.

### Playtest 0.53.48

Backward Reposition choices show the Guard Break reward on the same row as the destination’s Footwork benefit.

### Playtest 0.53.47

Yo Ho! uses the shared printed card reference before and after the optional roll. The reference comes from the player who played the card, and Test mode uses the opponent’s die faces.

### Playtest 0.53.46

Paladin’s Holy Attack and Holy Attack II, Cursed Pirate’s Light the Fuse and Thar She Blows, Pale Lady’s Conflicted and Sunder, Duelist’s Strike and Forgemaster’s Armored Up have distinct Small Straight and Large Straight entries. Each entry resolves its own printed effects. A five-number run qualifies for both entries, and both share the same Spellbound slot. Announced abilities in existing saves retain their already calculated effects.

### Playtest 0.53.45

Cheer and Egg Nog use the same circular artwork mask as Donut in the token strip, token viewer and effect controls.

### Playtest 0.53.44

The Sun Dial is in the standard token list and uses a numeric badge even at zero. Its artwork follows Dawn or Dusk. Alchemist’s Potion icons are read from the saved attachments, including on Passivation. Hero details labels each attachment with the current ability name.

White Elephant Gift! offers a uniform random guess on the opponent’s screen. Do You Feel Lucky?! starts with a blank die and lets the opponent choose and confirm a face in the same panel. The Donut icon is clipped to the token outline. Donut roll confirmation displays the healing amount and Upkeep shows the accumulated healing until it resolves. The January 2027 timing change remains deferred.

### Playtest 0.53.43

The discard count is a text link in desktop and mobile Hero details. It opens the existing deck dialog filtered to that player’s discard pile.

Duelist’s Reposition, ability movement and movement-card choices present one row per legal move, with the destination Footwork benefit alongside each move. The rendered order is forward to backward while the original choice indices continue to identify engine actions.

Forgemaster helmets and shields use the standard token help and mobile viewer with the equipped tier’s artwork and effect.

### Playtest 0.53.42

Necromancer’s offensive ability list includes the Unearth-covered slot and any covered upgrade sub-abilities as disabled entries marked Unearthed. Action indices still address the filtered list. The Undead use the shared companion token disclosures and mobile viewer, and their summon, ability and removal buttons use the appropriate piece artwork. The Undead roll shows the printed activation rules and moves straight to the resolution choices after rolling.

Damage panels show a Resurrect warning when the displayed damage is lethal and Resurrect would apply. The damage rules record the actual return with 5 Health. The match panel displays that event until the next successful action and retains it across a reload. It remains in the action log.

Nevermore’s Upkeep roll shows its six printed outcomes and links to the Raveness’s leaflet. Crow’s Nest! also uses the shared card examination rows.

### Playtest 0.53.41

Psylocke’s Deft Maneuver!, Cyclops’s Battle Plan examination and Gambit’s Call Your Bluff! share the revealed-card rows with Black Widow’s Baton Strike II. The View buttons use the examined player’s card artwork, and the original completion actions resolve their effects.

High Stakes shows the printed board crop and dice count from the Upkeep choice through roll resolution. Card and token roll references retain priority for their own rolls.

Storm uses the Lightning token artwork for a Charged slot and the outline from her board for an Uncharged slot. The Lightning list in Hero details shows the upgraded Charged Effect where applicable, including both Gust outcomes. The offensive ability tiles read the same slots to show current charge state.

### Playtest 0.53.40

Mobile token viewer descriptions are centred below their icons. Desktop token notes follow hover and keyboard focus. Pointer clicks leave their disclosure state unchanged.

Playing Baton Strike II closes the hand viewer and focuses the reveal panel. Each revealed card has its own row and a View button using the opponent’s card artwork.

The defence and damage panels describe Indomitable Will! once its Worthy roll is resolved. After lethal damage leaves Thor at 1 Health, settlement writes an activation to the action log and shows a match notice. The notice survives reloading the match and clears on the next successful engine transition.

### Playtest 0.53.39

The token viewer constrains all artwork to the same icon row. The description has its own row. Desktop token notes are positioned independently of the token buttons so hovering a token does not rearrange the row. Nyra stays in the token list and the hero disclosure retains its usual summary.

Card choices open a match panel with the card’s printed effects and legal options. The player can cancel up to confirmation and return to the hand without paying or discarding the card. If a response changes a confirmed choice’s legality, the engine offers the available replacements through the pending card decision. Back to hand on a pending effect returns to the viewer while keeping that effect pending.

### Playtest 0.53.38

Known card choices use one row per card with a separate View button. Smoke Offering! uses the shared row for each discard option. The same layout covers card retrieval, ordering, and companion card choices. Crow’s Nest! reports the name of the randomly discarded card in the match panel and action log.

Styles clip the backgrounds of the original bot and Nyra scans to the component outlines. Artificer’s bot entries expose the activation cost and effect on hover, focus or selection. Nyra uses the token strip and detail dialog, with her current Health, Active or Downed status and the corresponding dial face.

### Playtest 0.53.37

Defence and Duel display the dice involved in that defence. Earlier offensive ability results remain in match state for rules resolution.

Token action buttons use the shared status artwork, including multi-token choices such as Ninja’s Smoke Screen. Cards that grant or inflict tokens on a chosen hero open a recipient panel after play. Divine Intervention! presents Blinding Light, 2 Flight and Cleanse as separate choices and identifies Seraph as the Holy Presence recipient. The panel confirms a legal combination through the existing card choices. A single choice, such as Bunker Up!’s Protect recipient, resolves on selection. Smoke Offering! displays its recipient and discard payment separately.

### Playtest 0.53.36

Subsidiary token rolls enter their existing resolution decision as soon as dice are rolled. This removes the intermediate Continue prompt while leaving the normal dice manipulation and resolve actions available. Blind, Blinding Light, Bleed and Powder Keg preview their dice with the action that triggers the roll. Showdown likewise previews both owners’ dice and enters its comparison decision after rolling. Saved rolls paused at an older Continue prompt resume their resolution with the dice already recorded.

### Playtest 0.53.35

Token roll prompts, results and dice selectors give the token’s icon and rules text precedence over the surrounding card or board reference. Automatic rolls such as Blind, Blinding Light, Bleed, Wound, Influence and Alpha carry their source from the engine so the correct reference is available before rolling. The token detail dialog displays the same icon as the tapped hero token at a larger size.

### Playtest 0.53.32

The current decision screen adds its token spend actions to the owning hero’s Available effects dropdown. This uses the same stage checks and action handlers as before. Each hero has at most one dropdown, combining current decision spends with their other legal effects. Evasive is shown for the applicable damage and owner, including return damage and Upkeep. Token-funded rerolls still use direct dice selection. Resolving or passing remains in the main prompt.

### Playtest 0.53.31

Heroes with multiple defences first show the choice of abilities and their printed effects. Choosing an ability reveals its printed effects and one blank tray sized for that defence. The choice is saved as interface state and can be changed before the roll. The engine receives the defence action when the Roll button is pressed.

### Playtest 0.53.30

Every available defence pairs its Roll button with a blank tray sized by that ability’s dice count. This includes the two-option defences and Gunslinger’s opposed roll. The first Offensive Roll Attempt for Psylocke previews a separate blank Manifest slot and fills it alongside her other dice.

### Playtest 0.53.29

The card dice editor uses one confirmation for the selected dice and faces. The multiple-payment interface remains available to effects such as The Lab. Dice Cube freezes a whole tied group whenever it fits in the remaining freeze slots. A pending tie in a saved match is recalculated on load.

### Playtest 0.53.28

Roll decisions use the shared dice tray for eligible selections. Dice-targeted effects open the same editor as cards, preserving the chosen effect’s cost and eligible dice. Iceman’s Glide follows the existing ability resolution path immediately after declaring its linked ability. This includes the usual Blind and Blinding Light checks.

### Playtest 0.53.27

The dice roller reports the positions used by rerolls so the match view can mark them **New**, even when the face repeats. This works across primary, defensive, effect and card rolls. Card effect trays show the printed instructions from the owning hero’s copy of the card. When the roll opens a card-resolution screen, its dice, reference and resolve action appear together.

### Playtest 0.53.26

Moon Elf’s base Longbow deals 4 / 5 / 7 damage for 3 / 4 / 5 Arrows. Both embedded board images use the approved 4 damage icon. Longbow II deals 4 / 6 / 8, and Longbow III deals 5 / 7 / 9.

### Playtest 0.53.25

Extra ability rolls and offensive roll-offs use the same printed reference component as defences. The match screen crops the effect text from the current hero board or equipped upgrade card. The reference remains above the dice on the roll result and in the card dice editor, and opens the source artwork in the viewer.

### Playtest 0.53.24

The mobile hero panel renders every attached token from the same list as hero details. Icons wrap and open a token reference dialog. The installed app uses the header logo in standard and maskable icons. Undead reference and Shoot use divider rows in hero details.

Ordinary screens show legal effects for both heroes above the match actions. The transition layer can skip the generic response prompt for effects represented on the current screen. Committed card responses and effect-specific decisions still use their existing timing.

### Playtest 0.53.23

Board shortcuts and the Board viewer count upgrades from the equipped slots. The mobile hero sheet and desktop hero details use the same rows for forms, companions and trackers, with a divider above the tokens.

### Playtest 0.53.22

At viewport widths up to 840 px, the hero status row opens a scrollable bottom sheet. The sheet shares the desktop token and component rendering. Draw and Discard open alphabetical lists filtered to the chosen pile, with a route back to the full deck list. Equipped upgrades are accessed from the Board viewer on both layouts.

### Playtest 0.53.21

The Player aid images show the Turn Phases column from printed page 4 and the Damage Type Chart from printed page 10. Portrait-format player aid images fit the available viewer height on desktop.

### Playtest 0.53.20

**Player aid** opens the existing zoomable image viewer. The offline WebP assets use the supplied v2.4.3 rulebook. Turn summary comes from printed page 4, Quick reference from page 16 and the damage cheat sheet combines the damage types and chart on page 10 with the final damage calculation on page 14.

### Playtest 0.53.19

Phoenix Burn settles incoming damage before saving the unrolled removal step. The die fills its slot after the player rolls. Lethal damage ends the match before the removal step opens.

Both hands and the relevant token controls are available on common roll and damage screens. The normal roll or resolve action advances from those screens. The engine still supports separate response windows when the current panel cannot provide the necessary response and keeps explicit decisions such as choosing a target or resolving a committed Main Phase card.

### Playtest 0.53.18

The header uses the supplied transparent logo and keeps the game name as the heading's accessible text. The logo is part of the offline cache.

### Playtest 0.53.17

The picker, match setup and in-match status boxes share the portrait files in `docs/portraits`. Portrait filenames follow the hero module names so the offline cache can derive their paths from its existing roster. The only gameplay identity used for portraits is the selected hero ID, including in restored matches.

### Playtest 0.53.16

Card previews and standalone reference scans share the card viewer's width cap and fit within the available desktop height at initial zoom. Boards and leaflets keep their own fit modes.

The match interface rolls directly into the existing tray for Time Bomb, Bag of Tricks, Prey, Nevermore, Do You Feel Lucky?!, Naughty or Nice and ability effect rolls in card-enabled matches. Their resolution controls appear as soon as the dice are visible.

### Playtest 0.53.15

The deck viewer creates each card category as a closed disclosure on open.

### Playtest 0.53.14

Deadpool's Curmudgeon toggle displays the coin cutout from his offline art bundle beside the On/Off label.

### Playtest 0.53.13

Time Bomb icons use the individual token's current countdown. The Black Widow art bundle contains the supplied 0:01 face and the existing 0:02 face.

### Playtest 0.53.12

The shared View button uses an outlined style. Card choices place the action and preview in two columns, with one card per row. Where a card offers multiple actions, they share the left column.

### Playtest 0.53.11

The deck viewer looks up the current location of each card ID and counts copies by location. Cards with every copy in discard appear in the Discard pile section. Split copies stay on one row in their card-type section. The viewer does not display the order of either pile.

### Playtest 0.53.10

The draw-deck control uses an unframed button with its original icon and count. Its count highlights on hover on devices that support hovering, and on press for touch input. The control retains the shared keyboard focus indicator.

### Playtest 0.53.9

The deck viewer combines cards that share a name, phase and CP cost into a single row. The count comes from the hero's full card pool and the preview uses the first copy.

### Playtest 0.53.8

Random hero selects from the full roster for the open picker seat. Manual and random choices both update the pending Match setup selection.

The draw-deck button opens a reference list grouped by card phase, with separate sections for upgrades, Spells, Rage and Ore when applicable. The viewer and match setup both use `deckCardIds` to determine the hero's card pool with the match's promo setting. Doctor Strange's starting Spell is labelled as prepared in the viewer and skipped when shuffling the initial draw pile. Every row opens the existing card preview.

### Playtest 0.53.7

The Offensive Roll Phase ability list sets its own pale gold requirement colour on `.abilities`. Ability names retain the shared gold.

### Playtest 0.53.6

`defenceReference` shows the printed text and symbols by framing a region of the existing board or equipped upgrade scan. `defenceBoardBounds` holds the regions in roster order. Alternate defences use their own region and alternate forms use the active board artwork. The crop links to the existing board or card viewer.

Use the printed wording for player-facing ability and card references. When the original artwork is available, display the relevant area directly to keep its text and symbols intact.

### Playtest 0.53.5

The hand buttons and hand dialog both use `handOptions`. Card counts follow the live `cardChoices` and response priority checks. A sale does not count as a playable card. The hero picker uses each module’s `complexity` value from the supplied leaflet.

`abilityName` marks ability names for the shared gold style. `defenceReference` uses the same defence choices, names and dice counts as the roll controls. Both options are shown before a choice and the selected option is kept beside the dice during responses and edits.

### Playtest 0.53.2

Match setup uses a full-width grid track at all screen sizes. On mobile, both hero buttons stretch to fill their cards and the setup panel shares the header's side margins.

### Playtest 0.53.1

The follow-up roll for Try, Try Again! and the selectable ability and defence rerolls show tappable dice and a separate reroll button. Each effect still uses its own eligibility and dice limit. The shared card supports one die followed by an optional second reroll, or two dice together.

Offensive ability effects display below a single roll requirement. The yellow line retains scaling ranges and alternate counts from the printed ability copy. Requirements for the basic ability and upgrades still draw on the engine's ability definitions.

### Playtest 0.53.0

The project owner confirmed the device checks and merged the match interface through Preview 4.6 into `main`. The game header and offline cache identify the release as Playtest 0.53.0.

The released interface keeps initiative and standalone rolls on their result screens until the player advances. Offensive and Defensive Roll Phase dice update in place, and card timing stays tied to the current decision. The preview history below records the interaction changes and the rules each control relies on.

Save format 2 and the existing browser storage key carry forward. The offline cache for 0.53.0 replaces the architecture and preview caches for the same deployment. The release passed 30,932 baseline comparisons, including 3,254 transitions across all 45 heroes, and the service-worker simulation served all 103 cached files offline. Before merging, the project owner confirmed token removal, Alchemist potion attachment and offline match resume, then approved the final leaflet and desktop setup changes.

### Preview 4.6 · Leaflet wording and desktop setup

The attachment picker uses the individual Potion descriptions from Alchemist's leaflet. On viewports wider than 800px, the hero selectors and setup controls fill the Match setup panel.

### Preview 4.5 · Token choices and Potion slots

Card targeting and removal choices pair token names with their game artwork. Deadpool's Curmudgeon control appears in his hero panel during his Main Phase, independently of Shoot.

Alchemist's attached Potion list hides zero-capacity slot rows and displays the token beside its position. To attach, choose a Potion by its icon and effect, then choose an eligible slot. Each slot shows its ability name and roll requirement, including equipped upgrades.

### Preview 4.4 · Dice choices on the roll tray

Playing a dice manipulation card closes the Hand and opens its controls on the current tray. Select a die to see the legal new faces, preview the changes, then confirm. Select dice on the tray to reroll them. Cancelling restores the selected card in the Hand and preserves the roll and resources. Sequential rerolls such as Try, Try Again! show the result before offering the next choice.

### Preview 4.3 · Ability and card references

Offensive Ability requirements are rendered from the symbol counts and straight lengths used by the engine, including upgraded abilities and Storm's six-number straight. Desktop leaflets fit the viewer height and width when first opened. The draw count displays the card-back icon.

Card selection effects now offer a separate View control for card faces already available to the chooser. This includes Black Widow's upgrades, Doctor Strange's Spells, and the deck search, ordering and discard controls. Viewing a card leaves the pending choice in place.

### Preview 4.2 · Defence rolls in place

Roll defence fills the Defensive Roll tray in one click, including Gunslinger's Duel. The defender stays on the same screen and can act on the dice once they are visible. Eligible attacker effects are available on the unrolled defence screen. An older save that was waiting for a pre-defence response resumes on that unrolled screen.

### Preview 4.1 · Cumulative update

Applying the incremental Preview 4 overlay to the 0.52.0 architecture release without the intermediate previews could leave `docs/rolls.js` out of date. The result was a missing `rollBatch` error during defence rolls and other effects. The cumulative Preview 4.1 overlay includes every changed file since the architecture release. The new cache version refreshes the app and its scripts together.

### Preview 4 · Roll flow and card timing

Offensive and Defensive Roll Phase dice, including Duel and rerolls of phase dice, update their usual tray immediately. The roll opens the existing hold, modifier or resolution controls. Initiative and standalone rolls keep their result reveal. A saved phase roll already revealed in Preview 3 resumes with its saved result.

Both Hand buttons show the hero name and card count. The current screen reminds players when eligible Instant and Roll Phase cards can be played. Card-only prompts are handled through the Hands. The engine still offers distinct status or ability responses when needed and applies card eligibility to the current state before and after each roll.

### Preview 3 · Dice results and hand access

A roll fills the dice tray and holds the result until Continue. Initiative uses Start match for a winning roll and shows tied results before preparing two fresh slots. The result and queued transition survive a reload. Offensive rerolls show held dice, and opposed rolls show both faces under their owners.

The engine can give the opponent a response before a defence or other roll. The preparation button makes that timing clear. After the response, Roll fills the blank tray and Continue opens the post-roll window. Resist Death, Duel and other defences use the same roll and reveal flow.

Both Hand buttons stay available in the match. Each shows the selected player's cards and offers play only when that player has priority to act and the card is legal. During a pending or displayed roll, players can inspect their hands while the roll is paused.

### Preview 2 · Player-initiated rolls

Fresh rolls in the match interface show blank dice before the roll. Existing Roll controls handle Offensive and Defensive Roll Phases and the explicitly prompted effect rolls. When a card, status effect or ability would roll automatically, the interface records the pending action and offers a Roll button. The user can reload with that roll pending. The engine resumes the action with the chosen batch on confirmation. Initiative also has its own Roll button, with another press for each tie.

Opposed rolls use a single press for both dice. The slots show the hero names in active-player order before and after rolling. The engine keeps each die's original owner and opens the existing response window after both results appear. The current opposed rolls include Gunslinger's Showdown and Duel, Santa's Fireside Chat, Mystic Brawler's Strong Arm, Rogue's Skyward and Wolverine's Alpha.

Automated UI tests cover initiative ties, a reload during a pending Evasive roll, Showdown and Duel. The rules suite passed all 30,932 comparisons against the original 0.51.1, and the offline cache simulation served all 103 assets. Browser and touch verification of this preview remains open.

### Preview 1 · Match layout

The `ui/match-screen` branch starts from Playtest 0.52.0. The match shows both players' Health, CP and a short status summary, then identifies who is making the current decision. The Hand button follows the player who can play cards. Hero details expand to show statuses, decks and hero-specific resources. Board and Leaflet use the existing zoomable viewer. Ability descriptions stay in the Offensive Roll Phase list. Extra effects sit in a labelled disclosure below the current action.

On narrow screens the player summaries sit side by side above the match actions, with Hand and Board both reachable from the bottom toolbar. On wide screens the player panels flank the action area. The setup controls use a disclosure in the header.

The match-interface checks cover playing and selling from Hand, opening Board and Leaflet, visible ability descriptions, a Paladin response and Alchemist Potion details. All 30,932 baseline comparisons passed, and the offline cache simulation served 103 assets including the new stylesheet. Responsive layout and touch still need a visual check on Windows and Android.

## Architecture review

The architecture refactor started from full-roster Playtest 0.51.1, tagged `playtest-0.51.1-baseline` in the development checkout. The final device checks passed and the project owner merged `architecture/refactor` into `main`. Playtest 0.52.0 identifies that milestone in the game header and service-worker cache.

### Preview 4 and merge verification

Preview 4 completes the planned architecture pass. The user confirmed that the Preview 3.1 hand controls work again. `docs/damage.js` now owns damage calculation, health changes, isolated damage records and the shared winner check used by simultaneous damage. Attacks, return damage, Upkeep and isolated damage use the same prevention arithmetic. Flat prevention sets the subtotal, then every half-damage effect uses that subtotal and rounds up independently. Retribution continues to use the flat subtotal. The existing response windows and isolated damage continuations remain in the engine. The v2.4.3 rulebook's damage order and the advanced clarifications were used to check the distinction between flat prevention, division and simultaneous settlement.

Preview 4 passed 30,932 comparisons against each of Preview 3.1 and the original 0.51.1 across all 45 heroes. The additional checks cover odd totals, stacked Protect, Retribution, Evasive, blessing, simultaneous defeat, Upkeep, and a save during nested isolated damage. The simulated service worker retired the previous cache and served all 102 cached assets offline. The project owner confirmed the Windows and Android save and offline checks passed before merging.

The device checks covered reloading during a damage response, resolving damage and restoring the new health totals and phase after an offline restart.

### Preview 3.1 hand controls fix

Preview 3 accidentally removed `isSelling` when extracting the roll selectors. The hand panel calls that function when a card is selected, so the resulting error prevented both Play and Sell from appearing. Preview 3.1 restores the original eligibility check. A new regression test runs the app's hand-panel click handler in a simulated DOM, plays an available card and sells an unavailable one. Selling eligibility and game state also match Preview 2 and the original 0.51.1 in the differential tests. The cache version is new so the installed preview can load the fix.

### Changes in preview 3

The user reported that the Preview 2 playtest passed. Preview 3 puts roll selection, die ownership and action-seat selection in `docs/rolls.js`. The player who must resolve a pending task and the player allowed to respond now share the task ordering, while keeping the existing priority differences for response windows, Krampus and Wolverine. Nested tasks use the same return-state helper when determining Roll Phase eligibility and locating the visible dice. Ownership stays with the roller of each die when a response window changes the acting player.

Gunslinger's Showdown, Wolverine's Alpha and other opposed rolls use the same format to record both die owners. Card rolls take precedence in the same cases as before. Frozen dice are excluded from writable dice in their Offensive Roll Attempt and remain separate from subsidiary rolls. Activated Ultimates retain their existing locks. The v2.4.3 rulebook's dice alteration and Ultimate timing sections and the advanced clarifications provide the timing reference. The preview preserves the implemented legacy timing and existing saves.

The preview passed 28,445 comparisons against each of Preview 2 and the original 0.51.1 across all 45 heroes. New checks cover opposed dice, the difference between a task's actor and its responding seat, frozen indices, nested card rolls, Evasive and activated Ultimates. The service-worker simulation served the shell and all 101 assets offline. Preview 4 added shared damage and prevention. See the final merge verification above.

### Changes in preview 2

The turn lifecycle now lives in `docs/turn.js`. It applies turn-end effects before changing the active player, chooses Upkeep or Income for the incoming player, and settles Upkeep before deciding whether play ends or proceeds. Main Phase 1 preparation is shared by normal Income and Doctor Strange's Premonition. Actual Offensive Roll Phase entry still applies the existing roll-entry effects after Main Phase 1.

Déjà Vu, Harvest and Profiteer use one restart path that finishes the outgoing Offensive Roll Phase first and resumes after any pending Barbed Vine damage. The existing `tacticalRestart` save value is retained.

The user reported that the Preview 1 playtests passed. Preview 2 passed 23,477 comparisons including 3,254 transitions against each of Preview 1 and the original 0.51.1 across all 45 heroes. Added cases cover save and resume during Premonition and Déjà Vu side damage, prevention of a second Income on an additional Offensive Roll Phase, skipped Income, delayed end-of-turn damage, defeat during Upkeep and version 1 turn advancement. The service-worker simulation replaced the older preview cache and served all 100 assets offline. The final device checks were run on Preview 4.

The merged release is the starting point for the planned UI work.

### Changes in preview 1

- Hero modules declare `leafletPositives` in leaflet display order. Entries use `true` for ordinary gains or a function for a hero-specific copied gain. The engine derives the shared list and dispatches copied gains. Scarlet Witch's Conjure and Crackle, Deadpool's Fourth Wall!, Psylocke's Positive-status handling and Jean Grey's removal choices all use that catalogue. As before, unlisted leaflets contribute no Positive entries.
- The first turn and later turns use one Upkeep entry check. `turnStartUpkeep` in a hero module specifies when that hero's recurring Upkeep applies. Token-driven Upkeep is also checked on later turns. Jean Grey retains the opening-turn exception and the existing Upkeep damage reset runs in both places where it is needed.
- Transference! and Tactical Advantage use the same exclusions and the same transfer handlers for Time Bombs and Bags of Tricks. The handlers keep the chosen countdown or original Bag owner. Each action retains its own targeting and capacity checks. Three unreachable branches that returned action objects from the acting-seat resolver were removed.
- Save schema 2, the existing local save key, hero and card IDs, and the supplied artwork are preserved. The service worker uses a preview cache version so that an update fetches the revised scripts. Legacy timing, Income and primary-deck reshuffling remain active.

### Architecture findings and next passes

| Area | Finding | Next extraction and verification |
| --- | --- | --- |
| Statuses | Positive leaflet data now lives with each hero. Generic caps, negative ordering and collection still sit in the engine, with separate gain paths for direct gains, inflicted/received gains and transfers. For example, Transference! runs some overflow handlers that Tactical Advantage bypasses. | Record parity for a full recipient, mirrored heroes and status-specific overflow before deciding which differences are rule exceptions. Centralise shared token definitions and retain per-instance data and the order of choices. |
| Phases | Turn boundaries and Upkeep settlement now live in one module. The reducer still dispatches individual Upkeep effects and resolves Offensive Roll Phase outcomes. | Use the established boundaries when extracting roll timing. Preserve saved response states, skips and additional rolls. |
| Timing and dice | Pending roll selection, die ownership and task and response seats now share a module. Roll Phase eligibility uses a common return-state helper when inspecting nested tasks. | Preserve action priority and frozen-die handling when changing a hero's pending task. Keep checking opposed and subsidiary rolls independently. |
| Damage | Prevention arithmetic and the simultaneous winner check are shared. Attack, Upkeep and isolated damage retain their own response sequences. | Keep regression coverage for flat and percentage prevention, evasion, simultaneous defeat and nested isolated damage. |
| Saves and presentation | The classic scripts and their order are part of the offline shell. The app renders from engine state and the hero modules contain serialisable pending tasks. | Keep the schema and storage key stable. Check a save during a response before moving code that changes task handling. Use real-device checks for service-worker updates and offline launch before release. |

Rules cross-reference. The v2.4.3 rulebook's turn breakdown and damage sections distinguish phase entry from damage settlement. The advanced clarifications separate token removal from transferring a token, which counts as gaining or inflicting it. Their January 2027 organised-play changes are recorded separately from the existing rules used in Playtest 0.52.0. The architecture changes preserve existing game behaviour, including current differences between the two transfer routes.

### Verification

Run `node tests/architecture.test.cjs` from the repository root. Pass a path to the original 0.51.1 `docs` directory as the first argument to repeat the differential check. Preview 1 passed 23,459 baseline comparisons, including 3,236 transitions across all 45 heroes, plus focused assertions for copied statuses, transfer countdowns and ownership, Upkeep, skipped phases, extra rolls and legacy reshuffling. The checks exercise selected paths through the roster. The archive supplied for this pass contains no copy of the historical suites referenced below.

A service-worker simulation installed all 99 listed files, replaced the 0.51.1 cache for this scope and served the shell and assets offline. The execution environment blocked Chromium at startup. The final Windows and Android save and offline checks were confirmed for Preview 4.

## Project structure

- `docs/index.html`: UI shell, base styles, ordered classic-script loading and version label.
- `docs/match-ui.css`: responsive match layout, hero details and the action area.
- `docs/heroes/*.js`: hero boards, upgrades, action cards, defence rules and hero-specific helpers. Black Widow is in `black-widow.js`; Captain Marvel is in `captain-marvel.js`.
- `docs/engine.js`: two-seat state machine, shared cards, hero registration, legal actions and common damage/status handling.
- `docs/turn.js`: turn advancement, Upkeep entry and settlement, Income, Main Phase 1 preparation and Offensive Roll Phase entry.
- `docs/damage.js`: damage amounts, prevention, health changes, isolated damage events and simultaneous defeat.
- `docs/rolls.js`: roll context, Roll Phase eligibility, die ownership and pending action and response seats.
- `docs/app.js`: rendering, controls, hand viewer, board/leaflet zoom, local saves and hero picker.
- `docs/art-shared.js`: standard shared cards and shared assets.
- `docs/art-shared-marvel.js`: the supplied Marvel/X-Men shared cards. `cardArtwork()` selects these for heroes in the Marvel or X-Men sets.
- `docs/art-hero-1.js` through `art-hero-45.js`: embedded per-hero artwork. Arrays must remain aligned with hero IDs. Black Widow uses art bundle 26; Captain Marvel uses bundle 27; Doctor Strange uses bundle 28; Loki uses bundle 29; Scarlet Witch uses bundle 30; Spider-Man uses bundle 31; Thor uses bundle 32; Cyclops uses bundle 33; Gambit uses bundle 34; Iceman uses bundle 35; Jean Grey uses bundle 36; Psylocke uses bundle 37; Rogue uses bundle 38; Storm uses bundle 39; Wolverine uses bundle 40; Alchemist uses bundle 41; Krampus uses bundle 42; Mystic Brawler uses bundle 43; Santa uses bundle 44; Deadpool uses bundle 45.
- `docs/service-worker.js`: complete offline cache manifest, versioned 0.53.50.
- `tests/architecture.test.cjs`: Node-based regression checks. An optional baseline path enables differential checks.

## Compatibility

The roster is append-only: the previous 25 heroes retain IDs 0–24; Black Panther is 24, Black Widow is 25, Captain Marvel is 26, Doctor Strange is 27, Loki is 28, Scarlet Witch is 29, Spider-Man is 30, Thor is 31, Cyclops is 32, Gambit is 33, Iceman is 34, Jean Grey is 35, Psylocke is 36, Rogue is 37, Storm is 38, Wolverine is 39, Alchemist is 40, Krampus is 41, Mystic Brawler is 42, Santa is 43 and Deadpool is 44 (Singles). Card IDs are hero-local. Black Widow uses shared 1–18, upgrades 19–26, standard actions 27–32, optional promo 33.

Save version remains 2, storage key remains `dice-throne-card-pilot-v2`. All new state is serialisable. No save migration or cache-clearing of localStorage is required.

Keep existing legacy timing, Income (draw one and gain one CP, except the first player's first turn), and deck reshuffling behaviour. The advanced-rules document includes future January 2027 changes: those changes are not globally enabled by this update. Follow the supplied hero scans and relevant existing-rule clarifications.

## Black Widow implementation and timing

- Begins with 3 Covert Ops. Cap 3; excluded from generic status removal/transfer lists. Once per global turn, usable in own Main Phases for a free hand upgrade or top-three inspection. If no upgrade is seen, optional revealed search adds a chosen upgrade to hand and shuffles. Otherwise order top cards explicitly from top to bottom.
- Red Room Training allows paid upgrades in Roll Phases, including an opponent's Roll Phase. A declared/activated ability keeps its original base version. Upgrade-dependent additional damage continues to reflect the upgrades in play. Count includes passive and defence upgrades. Five upgrades add 1 to attacks.
- Red Room Training II draws for later upgrade plays and free placements, excluding itself. During a two-upgrade Ultimate batch, a passive newly installed in that batch does not grant a draw for the other simultaneous upgrade. An already installed passive grants both draws. Search selections finish and the deck shuffles before any such draws.
- Covert Ops and Cunning! ordering use `widowTask`; Baton Strike II uses `widowReveal`. These mandatory choices block other card plays until finished. Recon and Ultimate continue via `widowAbility`.
- Time Bombs use `timeBombTimers` (each with stable ID and ticks 1 or 2), plus a synchronised numeric `timeBomb` count for common status logic. Cap 2. New bombs use 1 tick if their inflictor has at least 6 upgrades, otherwise 2. Transfer retains the chosen bomb's countdown. Generic removal synchronises timers; shared removal/transfer and Cleanse permit choosing a particular bomb. Defensive incoming-status prevention removes the newly inflicted bomb, preserving any old bomb.
- Upkeep requires one modifiable roll per remaining bomb. A 6 removes it; otherwise advance. Advancing 1 removes the token and queues one isolated 4-damage event. Each explosion has its own response/prevention window. Both players' bombs are advanced by Infiltrate. Base Infiltrate advances existing bombs before inflicting; Infiltrate II inflicts before advancing, including the new bomb.
- Agility cap 2. Its separate dice context can be modified before resolution, including opponent responses. Success on 1–3 adds one half-prevention counter after flat prevention. Two successes prevent all incoming damage, following leaflet rounding. Supports incoming attack, return, isolated and upkeep damage; no prevention of Ultimate damage.
- Elude! requires an unresolved Agility roll showing 5–6. The die remains alterable until it resolves; the final result determines whether full prevention applies. A resolved Agility roll cannot be reopened.
- Sabotage uses 3 dice, or 4 when upgraded. Batons return damage, Espionage prevents damage; Time Bomb requires 1 Widow normally or 2 when upgraded. Four upgrades permit one additional selected-dice Roll Attempt per defence; Better D! remains separate.
- Subversion! adds 2 plus the number of upgrades put into play by that player during the current turn. Counts reset on the next global turn. Assemble and Smoke Screen! follow the supplied scan.

## Verification and remaining manual checks

Current verification: all 1,381 rules test groups passed, including 99 Psylocke and 85 Alchemist groups; 490 simulated interface states, all 45 artwork bundles, 96 JavaScript syntax checks, saved-state JSON round-trips and offline references also pass. Six new cropped Manifest face images were visually inspected and validate as WebP. The 0.51.1 patch corrects Alchemist capacities and the four requested displays; browser/touch layout and installed-PWA lifecycle remain manual playtesting checks.

Real-browser layout and the installed-PWA lifecycle were not verified for this update. Manual checks still required on the user's Windows/Android browsers: hero selection, touch controls, card/board/Freezer zoom, reload of an existing save, online installation/update then offline launch, and gameplay against other heroes. The interface tests simulate DOM elements; they do not validate browser layout or service-worker lifecycle.

For the next hero: append its module and artwork arrays, register it in the correct set, load both scripts before the engine, and add both files to the service worker. Marvel/X-Men shared artwork selection is automatic through the set. Keep each new hero's distinctive rules in its own module, retaining common state-machine hooks in the engine.

## Artwork patch 0.32.1

Replaced only `window.diceThroneArt.vibraniumSuit` in `docs/art-hero-25.js` with the exact bytes of the newly supplied `vibraniumSuit.webp`. The standalone token replaces the previous placeholder/crop. Other Black Panther artwork and all gameplay code are unchanged. Version label and offline cache bumped to 0.32.1.

## Captain Marvel 0.33.0

Captain Marvel is appended as hero ID 26, in the Marvel set. Module: `docs/heroes/captain-marvel.js`; artwork: `docs/art-hero-27.js`. Shared card selection is automatic through set membership. Unique IDs: 19 Photon Punch II; 20 Inner Light II; 21 Supernova II; 22 Aurora Wave II; 23 Photonic II; 24 Light Torpedo II; 25 Energy Refraction II; 26 Refuel!; 27 Shine Bright!; 28 Inner Strength!; 29 Supersonic!; 30 Cosmic Shield!; 31 Scintillate!; 32 Flickering!; 33 optional Ace Pilot!. Cosmic Shield! costs 0 CP, matching its supplied card image.

- Cosmic Ray uses a numeric `cosmicRay` count plus a `cosmicRays` array recording each token's gained turn and immediate-use exception. Cap 2. The `cosmicRayUsedTurn` marker enforces a single spend across the whole turn, including extra attacks. Excluded from all generic status-removal and transfer lists.
- A Ray cannot normally be spent in the turn it was gained. Light Torpedo II flags the token it grants as immediately usable. Supersonic! spends a token gained this turn, subject to the same once-per-turn and attack/pure-damage restrictions. Gain/spend choices do not reopen attacks that have already finished.
- Cosmic Ray can be used after an offensive ability has activated, before or after the defence. It cannot modify pure damage. Its two dice have a separate `cosmicRayRoll` context and the player explicitly chooses one value. The normal response system permits dice alteration before final selection. Rolls made during an Ultimate cannot be altered.
- Gaining a Ray at the cap offers a `cosmicRayOverflow` choice only if an existing eligible Ray may actually be spent on the current attack. The player can spend first, then collect, or accept the cap and forgo the extra token. Resolving the choice does not loop. Gains in a Main Phase never reopen the previous attack.
- Radiance is a spendable positive token, cap 2: one token changes one own Defensive Roll Attempt die to 6. The supplied leaflet paragraph omits the word “spend”; the implementation explicitly consumes a token per use. It cannot alter subsidiary card/status dice. A transferred token works on the new holder's defence, including only the defending player's own die in Gunslinger's Duel.
- Cosmic Flare is a transferable positive token, cap 3. Its holder must activate it during their Upkeep: capture damage equal to the current token count and remove one token. An explicit response window allows the opponent to prevent or avoid the damage. The resulting damage is stored in `upkeepFlareDamage` and applied with the active player's normal Upkeep damage at the phase's end, allowing simultaneous defeats/draws. Upkeep flags reset each turn.
- Photon Punch's Flare trigger checks matching numerical faces, rather than the number of Photon symbols. Barrel Roll resolves each subsidiary die by symbol (Photon +2 damage, Ascend +1 Flare, any Hala Star gains one Ray). Aurora Wave uses the total numerical value of two dice; an earlier Cosmic Ray bonus is retained when that total is resolved.
- Energy Refraction rolls 4 dice, or 5 upgraded. Every Hala Star both returns 1 damage and prevents 1. Every pair of Ascend grants one Flare.
- Shine Bright! permits spending up to 3 available CP even at/near the Flare cap; the token count still caps at 3. Scintillate! discards a selected number of Radiance for 3 prevention each. Refuel!, Cosmic Shield! and Ace Pilot! resolve their own supplied symbol outcomes.

Validation added for this release: 34 Captain Marvel rules test groups, 49 UI render states, 27 artwork bundles, all cache references and save JSON round-trip. The existing 34 Black Widow groups pass. Comparison with 0.32.1 passed 4,003 checks across 26 existing heroes, including 1,881 state transitions. The three supplied token files are embedded without modification. Card crop ordering is explicit and all 15 titles/costs were inspected. A real browser/PWA lifecycle check remains a manual task.

Retains the 0.32.1 Vibranium Suit asset. No previous hero IDs, save keys or gameplay rules were renumbered. Keep the legacy rules model and deck reshuffling unless explicitly asked to enable the future rules changes.

## Doctor Strange 0.34.0

Appended as hero ID 27 in the Marvel set. Module `docs/heroes/doctor-strange.js`; artwork `docs/art-hero-28.js`. No ability upgrades. The shared cards use the existing Marvel artwork automatically.

Local card IDs 19–27 are Spells: Vapors of Valtorr, Winds of Watoomb, Images of Ikonn, Rings of Raggadorr, Chains of Krakkan, Fangs of Farallah, Bolts of Balthakk, Mists of Morpheus, Flames of Faltine. IDs 28–32: Foresight!, Cast Away!, Icy Tendrils!, Shields of Seraphim!, Time After Time!. Optional promo 33: Hosts of Hoggoth!.

Flames (27) begins in `spellBook` without its Prepare effect. A `startingSpell` hook excludes it from the shuffled initial deck before drawing the opening hand. The standard 32 physical cards therefore consist of 31 cards in the draw deck/hand plus the prepared starter. Promo adds one. Spells can be sold/discarded normally, but cannot be played through the ordinary action-card control. The Book's passive prepares one hand Spell per global turn, in either Main Phase, without CP cost. Preparing from an ability or spell does not consume that passive allowance.

`strangeTask` is a serialisable queue of preparation, casting, target, removal, ordering and final-disposition steps. Each Spell resolves completely before the next is selected. Prepared Spells leave the Book when selected to Cast; final disposal happens after nested effects. Flames returns to hand; other Spells go to discard. Spells cast from discard remain there unless their effect moves them. The queue tracks active casts and used selections, so Rings cannot cast itself, and its two targets must be different. An active casting card is not available to prepare/cast again until its current effect is complete.

Spell Prepare effects: Vapors heals a chosen Hero 1; Winds optionally removes a chosen removable status (including a particular Time Bomb); Images does nothing; Rings gains Premonition; Chains inflicts Crimson Bands; Fangs removes 1 opposing CP immediately; Bolts gains 1 CP; Mists grants Déjà Vu to a chosen player; Flames deals 1 isolated damage.

Spell Cast effects: Vapors gains 3 Premonition; Winds prepares from discard; Images adds up to 4 attack damage from hand size; Rings casts up to two different discard Spells; Chains makes an attack undefendable; Fangs adds 3 attack damage; Bolts deals 3 isolated damage; Mists heals a chosen Hero 3; Flames adds 1 attack damage and returns to hand. Isolated Spell damage uses separate prevention/avoidance windows, preserves the parent attack, and is not an Attack Modifier. During an Ultimate, opponents cannot alter/prevent these subsidiary effects. Optional targets and healing are explicit UI choices.

Mystic Bolts has separate small/large straight entries (6/9 before Spell effects). Universal Awareness draws before preparing from discard. Wand's prepare and cast effects resolve in that order before the attack's final damage calculation, following the supplied advanced clarification of its “Then”. Crimson Bands is made visible before these subsequent Spell effects; if Winds removes it, it is not reapplied later. Incoming-status prevention still distinguishes a newly applied token from a pre-existing one.

The Ultimate takes only the top five currently available cards, without reshuffling to fill the five. Up to two Spells may be prepared from those cards; the remaining cards are ordered explicitly top-to-bottom before casting up to two prepared Spells. The Book's existing Spells can also be cast. The queue remains locked against opponent actions throughout the Ultimate.

All Doctor Strange “On [symbol]” results occur once per listed outcome, even if the symbol appears twice. Astral Incursion: +3 for Mandala, Premonition for Tome, Crimson Bands for Mantle, one Cast for Amulet. Cloak rolls two dice: Mandala returns 1, Tome gains one Premonition, Mantle prevents 2, Amulet returns 3. Icy Tendrils and Shields of Seraphim likewise resolve each listed symbol once, with different symbols combining.

Premonition works for any holder. A real, unskipped Income Phase offers normal draw, spend 1 for draw 2, or spend 3 for draw 3. Spending requires returning one of those newly drawn cards (not a pre-existing hand card) to the chosen top or bottom of the deck. CP is gained once. The draw/return choice is serialised in `premonitionTask`. First-turn skipped Income, Concussion and Disarm do not offer it. Completion resumes Main Phase 1 without a second Income.

Déjà Vu works for any holder during their own Offensive Roll Phase before activation, including after an announcement or all attempts. It clears a deferred announcement response, concludes the old Roll Phase, removes appropriate expiring statuses (including Blind, Blinding Light and Crimson Bands), then begins a new Offensive Roll Phase with no Income. Barbed Vine damage, if due, resolves before the restart. The once-per-turn hand preparation allowance is retained.

Crimson Bands is a negative token, cap 1. `bandsTurn` records the affected own Roll Phase. It blocks all card play throughout that phase, including subsidiary choices and its ensuing Defensive Roll Phase. It does not restrict the holder's Main Phase or card responses during the opponent's turn. It expires when the affected Roll Phase ends. Statuses/passives and casting spells remain usable. It blocks Black Widow's non-Ultimate free upgrade placement; Ultimate effects are not reduced by it. Existing save shape is preserved when these mechanics are absent.

Validation: 34 Doctor Strange groups, 34 Black Widow groups, 35 Captain Marvel groups and 61 UI render states passed. All 28 art bundles and offline script entries validated; all 15 Strange card crops/titles/costs inspected. Token images preserve supplied bytes. 4,130 differential checks cover the previous 27 heroes and 1,944 state transitions. The comparison baseline explicitly includes the intentional Captain Marvel correction below; other compared behaviour matches 0.33.0.

Additional correction: Captain Marvel's Barrel Roll On-Photon bonus now adds 2 once, even for two Photon results. Its Ascend bonus still uses the printed multiplication. A dedicated duplicate-Photon test covers the change.

Browser layout, live service-worker update/install, offline launch and hands-on playtesting still need manual verification; automated UI checks simulate DOM elements. Keep the prior legacy rules model. Future January 2027 changes remain disabled.


## Loki 0.35.0

Loki is appended as hero ID 28 in Marvel. Module: `docs/heroes/loki.js`; artwork: `docs/art-hero-29.js`. All source artwork comes from the supplied Loki archive. Marvel shared card artwork is selected automatically. Unique card IDs: 19 Mockery II; 20 Antics II; 21 Confuddle II / Liar’s Gifts; 22 Tip the Scale II; 23 Vex II; 24 Vilify II; 25 Double Take II / Made You Look; 26 Kneel to Me II / Bewilder; 27 Loki’n to My Eyes!; 28 How Lovely!; 29 Liar Liar!; 30 Pantaloons on Fire!; 31 Outwit!; 32 Take Backsies!; 33 optional Dash of Mischief!. The three Illusion cards are separate reference assets, excluded from the draw deck. No starting status tokens are granted.

- Illusion is Unique, cap 2, removable and non-transferable. `lokiIllusion` stores arrangement, attacker choice, revealed result and resume stage. The arrangement is visible only in the setup screen; the attacker sees three face-down positions. Shuffle is available when the player does not wish to arrange them. Each spend starts with all three cards. Success means the attacker found Loki: no prevention and the attacker gains a Bag created by the defending Loki. Partial Success adds a half-prevention counter; Fail sets full prevention. Defensive abilities and attack-inflicted statuses still resolve. Flat prevention applies before half prevention; two halves prevent all incoming damage. Cannot be used on Ultimate, pure, return, isolated or upkeep damage.
- Bag of Tricks is Positive, cap 2. `trickBags` stores token ID and original Loki seat; numeric `bagOfTricks` is synchronised for common status logic. Each token is removed before its individual upkeep roll. A 1 loses 1 CP; a 6 gains 2 CP; on 2–5 the original Loki chooses heal 2, gain 1 CP or receive 2 damage. `lokiBag` stores the actual roller separately from the chooser. Transfers preserve token identity/owner. `upkeepBagDamage` and `upkeepBagHeal` accumulate until Upkeep concludes, with normal prevention and simultaneous net healing/damage at the Health cap. Pending Bags cannot be skipped by proceeding to Income.
- Outwit! removes a selected Bag and uses the caster as chooser. On 1–5, choose heal 3, gain 3 CP or receive 3 damage; on 6 gain 4 CP. Its damage is a separate preventable source preserving the parent attack. Nested Outwit rolls retain and resume a parent Bag roll, including after isolated damage. Dice use the roller's Hex and normal legal manipulation for the original phase; Ultimate subsidiary dice stay locked.
- Spellbound is Unique, cap 3, removable and non-transferable. `boundAbilities` stores individual IDs and canonical ability names; numeric `spellbound` stays synchronised. Generic declaration filters covered abilities. Small/large straight entries for one named ability share a binding; independent named upgrade abilities do not. Upgrades retain the binding, Ultimates are ineligible, an Unearth-covered name cannot be newly bound, and at least one Offensive Ability must remain uncovered.
- `spellboundExpires` snapshots tokens when an own Roll Phase begins. Only those tokens clear at that phase's conclusion. A token inflicted by Loki's defence therefore permits the current attack and survives for the attacker's following Roll Phase. Déjà Vu and extra Roll Phases respect normal expiry. Actual Cursed Pirate/Pale Lady board flips clear bindings, following the supplied advanced clarification. Shared cards, Cleanse, Blood Power and Winds can remove a specific binding; shared/Tactical transfers preserve a selected Bag's owner.
- `lokiTask` serialises Spellbound targeting and Bag distribution. Mandatory choices resolve before continuing the ability; optional distribution may finish early. Repeated recipients are legal, subject to caps. Antics II selects the three-Lies distribution option instead of its two-Lies gain. Vilify compares Health at activation, applying its upgraded Spellbound before distributing Bags. Kneel to Me and Tip the Scale trigger each “On” outcome once; explicit Scepter multiplication counts every matching die.
- Liar Liar! adds one damage per Scepter and resolves its Lies/Mischief Bag outcomes once each. Pantaloons on Fire! adds 2 alone or 4 if Liar Liar! is used on the same attack; either play order is supported. How Lovely! charges 1 CP plus the optional 2 extra. Take Backsies! selects a printed-cost-at-most-2 discard card and records its revealed name. Promo resolves Mischief or draws one on other outcomes.

Validation for this update: 42 Loki rules groups; the prior 103 Marvel rules groups; 74 interface states; all 29 art bundle lengths/cache entries; source token byte equality; and 4,017 baseline comparisons over 1,886 transitions for the previous 28 heroes. Live browser layout, service-worker lifecycle and installed-PWA playtesting remain manual checks. Continue providing update ZIPs only unless the user asks for a complete build.


## Scarlet Witch 0.36.0

Scarlet Witch is appended as hero ID 29 in Marvel. Module: `docs/heroes/scarlet-witch.js`; artwork: `docs/art-hero-30.js`. Source artwork comes from the supplied Scarlet Witch archive; Marvel shared art is automatic through set membership. Card IDs: 19 Hex Bolt II / Conjuration; 20 Jinx II; 21 Darkhold II; 22 Spellcraft II; 23 Pure Chaos II / Chaos; 24 Bewitch II / Energy Drain; 25 Mind Blast II; 26 Double Trouble II; 27 Incantation!; 28 Hex Shield!; 29 Warped!; 30 No Dice!; 31 Chaos Manipulation!; 32 Snap Crackle!; 33 optional Hexellent!.

- Reality Warp is Negative, cap 1. At actual Offensive Roll Phase entry, consume it and set serialisable `realityDie={seat,index:4}`. V2 Income prepares Main Phase 1 without consuming it, so it can still be removed before beginning the ORP. Knockdown defers actual entry until paid; skipping that ORP retains the token. `finishRoll` clears the borrowed die; extra ORPs and Déjà Vu start without it unless a new token is present.
- The borrowed die belongs to its roller for cards/statuses. Its number remains available for straights and numeric matching bonuses, but its symbol is excluded from activation and damage/reward counts for non-Scarlet heroes. Scarlet mirror matches retain symbols and may activate Ultimates. Symbol filtering applies only to the five offensive dice, not subsidiary rolls or defence. The UI uses Scarlet Witch's artwork and explicitly labels the unavailable symbol. `qualifies` accepts separate optional symbol dice; callers without a borrowed die retain prior behaviour.
- Probability Manipulation is Positive, cap 2. At instant timing after a roll, spend one to change an owned visible 2/4/6 by one; no increasing 6 or wrapping. Hex blanks are ineligible. Uses the actual current `rollContext`, including subsidiary/status rolls, foreign dice and mixed-owner contests. Announcement changes release the declaration. Ultimate subsidiary rolls remain locked. Crimson Bands blocks cards, not this status spend.
- Conjure is Positive, cap 1, once per global turn in own Main Phases. Choose Reality Warp for the opponent, or one Positive Status from either player's leaflet. A copied token need not be present on the source board and is gained rather than taken. `leafletPositives` explicitly records the supplied leaflets for all 30 heroes. Companions, resources/dials and Unique effects are excluded, including Holy Presence, Vibranium Suit, Cosmic Ray, Covert Ops and Blessing of Divinity. Kinetic Energy is Positive and eligible. Future heroes must extend this registry.
- For Conjure's gain option, an opponent with cards receives a serialisable `conjureTask`: discard any chosen hand card without CP gain to block it, or allow the gain. No cards means immediate gain. Conjure is spent and its once-per-turn marker recorded before the block choice. The Reality Warp option has no discard block. Copying Bag of Tricks records the source Loki seat. Existing helpers handle Regenerate, Kinetic Energy and resource overflow correctly.
- Crackle is Positive, cap 3. On an activated non-pure attack, spend at most twice per turn. Count every remaining Positive/Negative token instance after removing the spent Crackle; add the count up to three as attack damage. Unique effects, companions and dials do not count. Remaining Crackle counts; both Regenerate sides count as their token instances. The supplied advanced clarification overrides the old leaflet's misleading Spellbound example. Can boost own Ultimate; cannot modify pure damage. Counts are evaluated at each spend, including after defence inflicts a status.
- Base Jinx resolves each On-symbol once across its whole ability: Warp adds two once; Chaos gains one Probability once; Spell inflicts Reality Warp once; Crown adds one and rerolls one die once. Thus maximum base damage is nine. Jinx II adds two per Warp and gains one Probability per Chaos; Spell remains an On effect; every Crown adds one and creates another reroll. No artificial repeat cap is imposed.
- `scarletJinx` queues Crown rerolls one at a time. Each new die is the sole active context once earlier dice have resolved. Cards cannot affect or match resolved original dice. Probability gained by earlier results can alter a new even result. Opponent responses occur before resolving each new die. Spell inflicts Reality Warp when its roll resolves, before any Crown reroll; prior-token metadata preserves defensive status prevention, and removal during a later response is not undone when the attack continues. The task and seen outcomes survive save/reload. Completion resumes through `scarletAbility` without applying the ability's initial gains twice.
- Mind Blast gains Crackle and rolls for five pure damage plus Probability on even, or eight pure on odd (nine upgraded). Hex blanks trigger neither parity result. Darkhold draws and gains its printed CP/tokens; both Spellcraft straight activators share one upgrade/binding while retaining distinct effects. Energy Drain steals up to three actual Health through the existing health-steal helper and does not activate defence or ordinary prevention.
- Double Trouble rolls five dice. Each pair threshold triggers once: two Warp gain one Crackle; two Chaos gain Probability; two Spell gain Conjure; two Crown return four damage. The upgrade grants two Crackle for at least three Warp and permits one pre-resolution Probability discard to set any defence die to any value. This is separate from ordinary even-number Probability spends.
- Warped! sets an owned current die to 1/2/3; No Dice! discards one Probability to set an opposing current die to 1; Chaos Manipulation! discards two to set any current die. Hex Shield! prevents one per Warp and inflicts Reality Warp on a Crown pair; it remains playable for that status effect after all attack damage has been prevented. Snap Crackle! gains one on even and two on odd. Hexellent! gains Conjure, Probability and Crackle on Crown, otherwise draws one.

Validation: 51 Scarlet Witch groups, 42 Loki, 34 Doctor Strange, 34 Black Widow and 35 Captain Marvel groups; 123 interface states including every earlier leaflet's Conjure gain; all 30 art bundle lengths/cache references; exact source token bytes; and 4,085 baseline comparisons over 1,914 transitions for all previous 29 heroes. Live browser/PWA lifecycle and touch-layout checks remain manual. Keep update-only packaging unless the user requests a complete build; retain the legacy rules model and save storage key/schema.


## Spider-Man 0.37.0

Miles Morales: Spider-Man is appended as hero ID 30 in Marvel. Module: `docs/heroes/spider-man.js`; artwork: `docs/art-hero-31.js`. Uses the supplied Spider-Man archive and its V2 leaflet. Marvel shared artwork is automatic through set membership. Standard deck has four upgrades, ten unique action cards and eighteen shared cards; promo is optional.

Unique card IDs: 19 Punch II; 20 C-C-C-Combo II / Web Shot; 21 Ensnare II; 22 Venom Punch II / Combo Up; 23 Milkshake Me!; 24 Cha-Ching!; 25 Web Shooters!; 26 Radioactive Blood!; 27 Swing Escape!; 28 Ambush!; 29 Invisible Punch!; 30 Nice Try!; 31 Yikes!; 32 Booyah!; 33 optional Tingling!. No defence-upgrade cards are present. Base abilities include separate small/large Ensnare entries with a shared upgrade/binding.

- Combo is Unique, cap 1, removable and non-transferable. It is offered at `spiderCombo` only after a completed attack and survival of both players, including after any delayed Webbed damage. It can be spent once per global turn. `comboTurn` records the spend; gaining another token does not reset it. Spending starts another Offensive Roll Phase against the same opponent with no Income/Main Phase between them. Old Roll Phase statuses expire normally, and a newly inflicted Knockdown must be paid or the extra phase skipped. Declining keeps the token. Avoided attacks qualify; non-attack Web Shot does not. Opponent removal can interrupt the spend. Two-seat targeting inherently preserves the same opponent.
- Invisibility is Unique, cap 1, removable and non-transferable. Its holder may spend it after being targeted with undefendable or pure attack damage to open a defensive ability. It cannot respond to Ultimate, Stun, isolated or collateral-only damage, and Shadows still prevents defensive activation. `spiderDefenceUsed` enforces one actual defence per attack even if a second token is gained. Spending a token opens the defence choice; it does not grant two defensive activations.
- Counterpunch rolls three dice and returns one damage per Thwip. Spider-Sense rolls two dice and prevents half damage on any Spider, rounded up, once even for two Spiders. Normal flat-prevention/half-prevention ordering is retained. Spider-Sense may discard Invisibility for one additional selected-dice Roll Attempt before resolving. This is separate from Better D! and ordinary die alteration. A token spent to open the defence can be regained with Yikes! and then discarded for the extra attempt.
- Webbed is Negative, cap 1. `spiderMan.inflict()` adds a token only when below cap and queues a two-damage isolated source. `spiderWebHits` preserves source/recipient/lock metadata until the event can resolve without overwriting another side-damage event. Transfers count as a fresh infliction and deal the two damage on the new holder. Shared and Tactical transfers use this path; removing a token does not itself create damage. Ordinary generic status lists include Webbed for removal/prevention and Crackle counting.
- Existing Webbed converts the next normal attack to undefendable before defence, then is removed. It is consumed even when Shadows, Evasive or Parlay prevents the attack's damage. Pure, already-undefendable and Ultimate attacks do not consume it. An Instant removal opportunity remains before conversion in the targeting response window. Once conversion has resolved, removing another status does not undo the damage type.
- Ensnare stores `webAfter` and lists Webbed among its incoming statuses so Thick Skin II and Dryad can prevent it. The token is not inflicted during initial activation. After attack and return damage are settled, `finishRoll` inflicts the unblocked new token and its isolated two, then resumes via `spiderAfter` before normal Roll Phase cleanup/Combo choice. It does not change the already-resolved attack. If an older Webbed was consumed by this Ensnare, its replacement persists for a later attack. A prevented delayed token deals no isolated damage. Lethal attack/return damage ends the game without another opportunity.
- Venom Shockwave grants Invisibility and inflicts Webbed before its thirteen Ultimate damage. A newly gained token causes the two isolated damage, locked against opponent actions as part of the Ultimate. An existing Webbed stays at cap, causes no new isolated damage and is not consumed by the Ultimate. The two and thirteen are separate damage events. Web Shot grants Invisibility and inflicts Webbed without being an attack; the isolated damage alone does not permit Combo.
- Spider-Reflexes sums two subsidiary numerical dice and gains Combo at a total of five or less. Punch II uses four matching numbers for Combo, rather than counting four matching symbols. Reality Warp's borrowed die remains eligible for numeric matching/straights while its foreign symbol is excluded. C-C-C-Combo and Venom Punch upgrade effects retain their declared versions and printed damage.
- Swing Escape replaces Spider with Web for that Spider-Sense defence and must be played before defence resolution, including after rolling dice. It cannot alter a locked result. Invisible Punch adds three defensive return damage only if Spider-Sense successfully prevents incoming damage. `spiderMan.refresh()` tracks its contribution as attack modifiers and flat prevention change before settlement; it cannot be used as an offensive Attack Modifier. Counterpunch and defensive return damage remain simultaneous with the main attack, allowing draws.
- Ambush discards Invisibility for +3 attack damage and cannot modify pure damage. Nice Try discards it for three prevention after being attacked. Radioactive Blood costs three CP for Combo; Yikes costs one for Invisibility. Milkshake Me heals three for one CP; Cha-Ching gains two CP at zero cost. Web Shooters inflicts Webbed, including its separate damage. Booyah resolves Thwip/Invisibility, Web/Webbed and Spider/Combo. Tingling gains Combo and Invisibility on Spider, otherwise draws one. The owner's Radioactive Blood/Ambush actions are permitted during their Ultimate.
- Scarlet Witch's leaflet registry now includes Spider-Man with no Positive Status Effects. Combo and Invisibility cannot be Conjured, transferred or counted by Crackle; Webbed is counted as Negative. All new tasks/queues/once-per-turn fields are serialisable without a save migration.

Validation: 50 Spider-Man, 51 Scarlet Witch, 42 Loki, 34 Doctor Strange, 34 Black Widow and 35 Captain Marvel rules groups; 138 UI render states; all 31 art bundles/cache references; exact source token bytes; and 4,286 differential comparisons over 2,014 state transitions across all previous 30 heroes. Live browser layout, checkbox/touch controls, service-worker installation/update and offline launch remain manual checks. Continue update-only delivery unless a complete build is requested. Legacy global timing/reshuffling and save version/storage key remain unchanged.


## Thor 0.38.0

Appended as hero ID 31 in Marvel. Module: `docs/heroes/thor.js`; artwork: `docs/art-hero-32.js`. Uses the supplied Thor archive and Marvel shared artwork. There are nine upgrade cards and six standard actions: 33 cards with the eighteen shared cards, or 34 with the optional promo. Artwork comes from an explicitly mapped 4×4 card sheet, rather than the usual 3×5 layout. Guard Break uses a Thor-specific `thorGuardBreak` art key; Duelist's existing token art is retained.

Local card IDs: 19 Hammered II; 20 Hammered III; 21 Mighty Summon II / Boom Boom!; 22 Chain Lightning II; 23 Odinforce II; 24 Lightning Rod II; 25 Thunder Bolt II / Asgardian Brawn; 26 Bottled Lightning II / Ricochet!; 27 Thunder Wheel II; 28 He Is Worthy!; 29 Invulnerability!; 30 Time to Hammer!; 31 Power Trip!; 32 Indomitable Will!; 33 Stormbreak!; 34 optional Bifrost!.

- Mjölnir is a companion, excluded from all status removal/transfer/Conjure/Crackle lists. Each Thor's `mjolnirSeat` starts at that owner's seat. In mirrors the two companions remain independent. Discarding one hand card toggles the owner's hammer; there is no turn limit. Ability-directed movement is free. Throw-only and retrieve-only instructions do nothing if movement in that direction is impossible; throw-or-retrieve instructions toggle compulsorily. Optional repeated movements explicitly permit zero and stop after each separately resolved damage event.
- A throw moves the hammer to the opponent and immediately creates one isolated undefendable damage event. It is not an Attack and ignores Shadows and Parlay. Normal direct prevention/avoidance works; unrelated card actions cannot interrupt the new isolated sources. Mjölnir cannot be moved again before its damage resolves. If a hammer holder is defeated, retrieve it and gain Electrokinesis before ending the match. Lethal hammer damage ends the match before a pending main attack, including when thrown by defence.
- `thorTask` is a serialisable sequence of movements, optional repeats and rewards. It may nest when a self Instant card interrupts an optional movement choice. Subsidiary evasion/Agility/card rolls keep their own legal actions and actor until they finish; they do not expose the suspended hammer choice. Queue completion resumes `thorAbility`, `damage` or the earlier phase. `finishThorAbility` continues the already resolved offensive ability without replaying effects.
- During For Asgard!, gain Guard Break first and permit up to four movements, then fourteen Ultimate damage. All companion pings inherit the Ultimate lock. A `suppressPassives` flag prevents Black Panther gaining Kinetic Energy from these pings, in line with the supplied advanced clarification. Thor may still discard for extra movements in his own Ultimate between isolated events. Its opponent cannot act. This new suppression is applied to these Thor events without changing older hero event behaviour.
- Electrokinesis is Positive, cap four. Any holder may spend four for one draw once per global turn in their own Main Phases. Incoming tokens are gained one by one; at the cap, `thorOverflow` permits the legal draw before adding the remaining tokens, or keeping four and dropping excess. Cards resolving into overflow remain excluded from their own refill draws. Roll Phase gains simply cap. `electroDrawTurn` spans both Main Phases and any additional Roll Phases. Conjure and transfer recognise the token; Scarlet Witch's leaflet registry includes both Electrokinesis and Guard Break for Thor. Mjölnir is excluded.
- Guard Break uses the existing cap-two end-of-ORP system: gain effects finish before spending, each spend rolls separately, and a failed roll may be followed by another token. Four or five succeeds. Hammered II costs zero; III is level three, costs two, and replaces II in the same slot. Matching triggers use numerical faces, not shared Hammer symbols.
- Mighty Summon holding the hammer grants three Electrokinesis; retrieving instead grants the companion's one Electrokinesis and three/four collateral damage. This is non-Attack ability damage, with no defence or Attack Modifier; Shadows/Parlay apply. Base Lightning Rod checks the opponent's hammer possession at resolution; II always toggles, gains one Electrokinesis and deals nine. Bottled Lightning snapshots its Electro damage bonus after its selected movements and rewards.
- Odinforce rolls five subsidiary dice. Each On trigger resolves at most once: a pair of Hammers toggles Mjölnir, a pair of Worthy gains one CP, and each Thunder gains Electrokinesis. Apply the current Electrokinesis damage bonus afterwards, including any retrieval gain. Odinforce II can reroll selected dice once before resolving any of these outcomes, consistent with the general subsidiary reroll clarification in the supplied rules.
- Chain Lightning rolls three/four dice and requires an explicit selection of any pair. The selected numerical total becomes its normal attack damage. Its two/three isolated collateral damage resolves before that attack, with independent prevention. Unlike companion damage, this is printed Offensive Ability damage: Shadows/Parlay apply and their effects are refreshed before settlement. Enter the Shadows may directly avoid this source; direct prevention cards such as Scintillate!, Sun Shield! and Invulnerability! can respond. The damage itself cannot trigger a Defensive Ability.
- Thunder Wheel rolls three dice: any pair of Hammers toggles once, each Worthy prevents two, any Thunder grants one Electrokinesis. II rolls four, toggles for every pair of Hammers and grants one Electrokinesis per Thunder. These hammer events resolve before incoming attack settlement.
- He Is Worthy! alters one own die to four/five, including eligible subsidiary/card/defence/Guard Break rolls. Changing a declared offensive roll releases the old announcement. Ultimate subsidiary rolls remain locked. Invulnerability spends two Electrokinesis for a full-prevention flag rather than the current numerical amount; later attack increases remain fully prevented. Incoming attack, return, isolated and ordinary Upkeep damage have separate flags. Upkeep flags reset with the phase. Thor may prevent his own Barbed Vine return during his Ultimate without unlocking its opponent.
- Indomitable Will is available only after a lethal non-Ultimate/non-Stun attack is incoming. Its modifiable one-die roll succeeds on Worthy. A pending `thorWill` marker keeps the defender at one if that same attack is still lethal at settlement; subsequent prevention does not force a nonlethal result to one. It grants no persistent Blessing and cannot save from isolated/return/Upkeep damage.
- Time to Hammer retrieves if away, gaining one companion Electrokinesis, then its printed CP and Electrokinesis. Power Trip draws before granting two Electrokinesis. Stormbreak checks `hammerThrowTurn`/`hammerThrows` for at least two actual throws by that owner this global turn; retrieves do not count. It draws one and grants one CP, Guard Break and Electrokinesis. Bifrost always draws exactly one; Thunder additionally grants Guard Break and two Electrokinesis.

Validation: 69 Thor plus 246 previous Marvel rules groups; 155 simulated UI states; all 32 art bundles and offline references; exact source token bytes; 4,482 differential comparisons with 0.37.0 over 2,111 transitions across the previous 31 heroes. Update-only package overlay verified against the 0.37.0 file manifest. Real-browser layout/touch controls, installed-PWA update and offline launch remain manual checks. Save schema version 2, storage key, old IDs and legacy global timing/reshuffling are retained.


## Cyclops 0.39.0

Appended as hero ID 32 in a new X-Men set. Module: `docs/heroes/cyclops.js`; artwork: `docs/art-hero-33.js`. Marvel/X-Men shared artwork is selected automatically through set membership. The supplied 4×4 unique-card sheet is in ID order. The standard deck has eighteen shared cards, six upgrades and nine Leadership cards (33); optional promo adds one. No starting tokens.

Local IDs: 19 Target Acquired II / Uppercut; 20 Regroup II; 21 Assault II / In Sight; 22 Never Back Down II; 23 Strafe II / Check Your Pockets; 24 Recourse II; 25 No Matter What!; 26 Attack Now!; 27 Never Let Go!; 28 Selfless!; 29 Locked In!; 30 Need a Hand?!; 31 Never Surrender!; 32 Pouch Power!; 33 Hold!; 34 optional No Train, No Gain!.

- Battle Plan is Positive, cap four. Each of its three effects can be used once per global turn by any holder, tracked with `battlePlanTurn` and `battlePlanUsed`. Spend one to examine the opponent's hand, three to inspect the top three cards of your own deck, or three to inflict Focus Fire. Recourse II's separate removal of two Battle Plan does not consume any of those three allowances.
- Hand inspection uses a serialisable snapshot and changes no cards. Deck inspection looks only at the cards remaining; it never refills/shuffles the discard to make three. Take and reveal up to one Leadership card, or skip. Then explicitly discard cards or choose their return order, top first. Returned cards go back together after the choice finishes. Taking a card is not playing it. A non-Cyclops holder of Battle Plan cannot treat matching numeric IDs in their own hero deck as Leadership cards. Mandatory hand/scout choices block unrelated plays until finished.
- Support is Positive, cap three, with no once-per-turn limit. Spend one to give a chosen player one CP or reroll one of a chosen player's current dice; spend three to draw one for a chosen player. Rerolls respect die ownership for mixed Gunslinger rolls, scalar status/evasion rolls and card dice. They can invalidate an announced ability, including when the announcement is suspended inside a Hold task. Rerolls directly affecting prevention dice may interrupt isolated damage; unrelated Support CP/draw spending may not. Ultimate dice remain final, while the active hero can still spend Support for CP/draw between effects.
- Incoming Battle Plan and Support are whole batches. `cyclopsTask` gain steps pause before adding any of a batch if it would exceed the cap. Spend existing tokens or play eligible cards to make room, then explicitly collect once. Excess is lost. You cannot collect one incoming Support, spend three and then collect the rest. Batch pauses remain pending even after sufficient room is made, until collected. If both tokens are gained, resolve Battle Plan first, Support second, following the supplied ordering clarification. Conjure and shared transfers route these gains through the same mechanism.
- `cyclopsTask` is a serialisable nested queue of batch gains, Then barriers, choice gains, inspection, defence choices and conditional effects. A child card or Battle Plan inspection restores its parent queue when finished. Card/status rolls retain their own controls; the queue pumps only after they finish. `cyclopsAbility` resumes the already resolved offensive ability through `finishCyclopsAbility`, avoiding replayed gains or draws. Ultimate locks propagate into nested tasks.
- Cards 25–33 carry Leadership metadata. A paid committed play increments `leadershipPlayed` for that owner, tagged with `leadershipTurn`; counts span both players' actions within the global turn and reset logically at the next turn. Shared cards, upgrades, the promo, selling, drawing and taking a scouted card do not count. No-effect Never Let Go plays do count. Each card's “other” count subtracts itself, including when other Leadership cards are played later before its conditional phrase resolves. The back leaflet explicitly permits those plays before a Then statement; the UI therefore exposes those barriers rather than freezing bonuses at declaration.
- Legacy Never Let Go follows the supplied leaflet: it may be played without spending Support/Battle Plan or changing a die, and still counts as Leadership. If changing a die, remove one of each token and choose a new value for one own die. Subsidiary card dice are eligible when Roll Phase timing allows it. Own Ultimate play permits only its no-change option. The January 2027 rule prohibiting no-effect plays is not enabled; global timing/reshuffling remain legacy.
- Focus Fire is Negative, cap two, Persistent. Each token adds one incoming Attack damage as an Attack Modifier, including on Ultimates. It does not modify pure, collateral-only, companion, isolated or defensive return damage. `focusBonus` tracks its contribution while the pending attack is live; removal/transfer/status prevention updates it. `focusSettled` prevents applying it again during post-attack events. Incoming Focus from an ability is applied before damage using normal targeting/status prevention. Standard phase ordering is retained: variable gains/conditionals, target effects, then simultaneous damage settlement.
- Hand to Hand deals 4/5/7 and four matching numerical faces offer Battle Plan or Support. Teamwork gains two Support, then deals five plus two if Leadership was previously played. Never Back Down gains one of each and deals eight; II deals nine and a previous Leadership card gains one additional of each. Regroup gains two Battle Plan and deals six, with conditional Support; II gains three and conditionally adds one damage instead. Assault gains three and deals eight, or four/nine upgraded, with conditional +2. Target Acquired inflicts one Focus then deals five; II reduces the dice requirement and conditionally adds a second Focus. Strafe inflicts one/two Focus before five/six undefendable damage. Uppercut, In Sight and Check Your Pockets use their supplied bonus activators. Optic Blast gains three Battle Plan and Support, inflicts two Focus and deals eleven (normally thirteen including Focus).
- Recourse rolls three dice. Each Pouch prevents one. Any Blast offers a single choice of three return damage or two prevention; the base “may” also permits neither. II additionally returns one per Fist and makes the Blast choice required. With II, remove two Battle Plan to activate once against an undefendable Attack before settlement, tracked by `cyclopsDefenceUsed`. Pure, Ultimate, Stun and isolated damage cannot open that defence. Existing generic defence rolls/alterations remain in use.
- No Matter What adds two immediately, pauses at Then, then adds two per other Leadership card played by that resolution, maximum four extra. Attack Now rolls five, adds one per Fist, and any Blast inflicts one Focus. Printed ability damage and Leadership Attack Modifiers remain separate for `abilityDamage`. Selfless prevents three incoming damage to a chosen player using the correct attack/return/isolated/Upkeep prevention channel. The extra teammate-only sacrifice is not offered in this two-opponent engine.
- Locked In inflicts Focus and gains Support only if it is the first Leadership card played that turn. Need a Hand gains a whole batch of three Support, then draws if another Leadership card was played by the conditional phrase. Never Surrender gains one Battle Plan, or a whole batch of three if another Leadership card was already played. Pouch Power rolls one plus the number of other Leadership cards at roll time; Fists gain Support, Pouches gain Battle Plan, Blasts draw. Hold draws one, pauses at Then, then draws up to two extra based on other Leadership played by that point. No Train, No Gain gains two Support and three Battle Plan on Blast, otherwise draws one. Resolving cards are excluded from their own refill draws, matching legacy draw handling.

Validation: 70 Cyclops plus 315 previous Marvel rules groups; 175 simulated UI states; all 33 art bundles and offline references; exact source token bytes; 4,683 differential comparisons with 0.38.0 over 2,211 transitions across all previous 32 heroes. Update-only package overlay verified against the 0.38.0 file manifest. Real-browser layout/touch controls, installed-PWA update and offline launch remain manual checks. Save schema version 2, storage key, earlier IDs and legacy global timing/reshuffling are retained.


## Gambit 0.40.0

Appended as hero ID 33 in X-Men. Module: `docs/heroes/gambit.js`; artwork: `docs/art-hero-34.js`. Uses the supplied Gambit archive and Marvel/X-Men shared card artwork. Standard deck: eighteen shared cards, six upgrades, eight actions (32), plus optional promo (33). Four Ace cards are separate public reference/play components, excluded from deck, hand size, sale, discard, status-transfer and Conjure lists. The supplied sheet has three rows of five deck cards followed by four Aces; those bottom cards are extracted into `art.gambitAces` rather than appended to the draw-deck array.

Local IDs: 19 Bo Staff II / Bo Staff Mastery; 20 Sleight of Hand II / All-In; 21 Poker Face II / Mon Chère; 22 Bojutsu II / Streetwise; 23 Ragin’ Cajun II / Cajun Fury; 24 Creole Crusader II; 25 X-Treme Remy!; 26 Gumbo!; 27 3 Card Monte!; 28 Call Your Bluff!; 29 Rogue’s Kiss!; 30 Cajun Kick!; 31 Gambit’s Gambit!; 32 Card Magic!; 33 optional Charged Up!.

- Each Gambit owns `aces` keyed diamond, heart, spade, club, each with `up` and `charge`. All begin face up at zero. Charge caps are 3/4/4/2 (thirteen total). Molecular Acceleration is a Unique tracking component, excluded from generic status registries. What Status Effects, transfer, Cleanse, Conjure and Crackle cannot affect/count it. Only High Stakes bust removal and an Ace's completed explosion remove those tokens.
- When a selected Offensive Ability uses Heart/Diamond or Spade/Club, offer one optional matching Ace acceleration immediately on activation, before any other effects or Attack Modifiers. If both suit symbols are used, it is still only one charge in total. Unused extra dice do not count. Small/large Card Shark straights recognise qualifying suit symbols, including a small straight's possible 3–6 Super Charge usage. Reality Warp's borrowed number can satisfy the straight but its foreign symbol does not grant Gambit's suit acceleration or Super Charge usage.
- Acceleration batches use `gambitTask` steps with an allocation map. Allocate up to the stated number to eligible face-up slots; only commit the map once that batch is complete or declined. Multiple allocations may fill the same Ace, but cannot exceed its capacity. The forced step blocks other actions and explosions, enforcing the leaflet's rule against accelerating once, exploding Diamond to regain an Ace, then continuing the same acceleration batch. Separate effect windows allow explosions before the next batch or a later Then instruction. No-effect optional steps finish automatically if no valid choices remain.
- `gambitTask` is a serialisable nested queue for acceleration, regain, choices, effect windows, Dissolution gains, hand inspection, explosion damage/rolls and final flips. A child explosion returns to the suspended ability window; it does not replay an activation's initial matching acceleration. `finishGambitAbility` resumes `resolveAbility` with `gambitPrepared` set, so Bo Staff Mastery's subsidiary dice still occur after its acceleration, while ordinary resolved abilities continue normally. Card/status roll contexts retain their own controls and dice ownership.
- Exploding requires an unresolved modifiable attack, active owner, a fully charged face-up Ace and available turn allowance. It can modify normal, undefendable and Ultimate attacks before or after defence; it cannot modify pure, evaded, Parlay-blocked, non-Attack, isolated or already-settled damage. One explosion is shared across all Aces per global turn; `aceTurn`, `aceExploded`, `aceExtra` enforce it. Bojutsu and Gambit's Gambit grant additional allowances for that turn. Mirror owners remain independent.
- Diamond adds two and regains up to two other face-down Aces. Heart adds two and rolls one to heal half the effective numerical value, rounded up. Spade adds three plus two if the selected ability actually uses Super Charge. Club adds one and, if the ability uses Spade/Club, rolls one to add half the numerical value, rounded up. The Ace remains face up while its Explode Effect resolves, then flips down and removes all its charges. Other Aces cannot explode mid-resolution. A regained Ace flips up with zero charges. The reference images can be inspected separately from hand cards.
- All-In doubles the entire Explode Effect, not just its flat damage. That means two Heart healing rolls, two Club extra-damage rolls, doubled Spade bonuses, or two Diamond regain effects. It still consumes one explosion allowance and flips the selected Ace only once at the end. Explosion/Card Attack Modifiers use `gambitModifiers` so printed `abilityDamage` remains separate.
- Regain without “up to” is mandatory if an eligible Ace is available (base Sleight's regain choice and the Ultimate's later regain). Such prompts do not offer a skip. “Up to” regains (Diamond, Mon Chère, Sleight II, 3 Card Monte) may stop early or choose zero. Existing face-up Aces cannot be regained. Regain and acceleration cannot use unavailable components; an impossible mandatory regain simply does as much as possible.
- High Stakes is a required own-Upkeep passive, including the first turn if Gambit is the starting hero. `highStakesTurn` prevents repeat resolution within that turn. Choose two or five dice without affecting ordinary Roll Attempts. Only a five-die result containing a numerical one busts; it grants no acceleration and removes exactly one chosen existing charge, if any. A successful result assigns Super Charge to any Ace, Spade/Club to black Aces, Heart/Diamond to red Aces, in the printed order. No Ace can explode in Upkeep because there is no outgoing Attack.
- `gambitRoll` provides a separate modifiable dice context for High Stakes and Heart/Club explosions. Card Magic is legal only before the current High Stakes roll resolves; it grants up to two sequential rerolls, with the same die eligible twice. Unused rerolls may be declined. Support/instant die alterations can affect High Stakes; ordinary Roll Phase cards cannot be used in Upkeep. Opponent response windows precede roll settlement. Ultimate explosion dice resolve immediately and cannot be altered.
- Dissolution is Positive, cap two, transferable and eligible for Conjure/Crackle. In the holder's own Main Phase, spend one to heal a chosen player two or remove one chosen Negative Status token from that player. Time Bomb choices preserve their individual IDs/countdowns. It cannot remove Positive/Unique effects. A Main-phase gain beyond cap pauses before placement so existing tokens may be spent, then a whole incoming batch is collected; Roll Phase gains simply cap because Dissolution cannot be spent there. Borrowed Dissolution uses the same rules.
- Disruption is Negative, cap one, transferable/removable and counted by Crackle. In Upkeep choose to lose one CP or receive two damage, then remove the token. Payment is unavailable at zero CP, but legal Instant CP gains may precede the choice. `upkeepDisruptionDamage` joins Burn/Poison/Cursed Doubloon/Bag damage at the phase end; prevention/evasion and simultaneous outcomes use the existing common calculation. It is not isolated damage. The queued amount resets at phase/turn boundaries and is not repeated after the token is removed. High Stakes and Disruption both finish before final Upkeep settlement/Income. The starting hero still skips first-turn Income.
- Bo Staff deals 5/6/7 and uses numerical triples for Disruption; II always inflicts it. Bo Staff Mastery accelerates once, then rolls five subsidiary dice to add Staff to five damage. Poker Face accelerates three/four after its matching activation charge, gains Dissolution/one CP, draws and inflicts Disruption without an Attack. Bojutsu grants Dissolution, two/three undefendable damage and an additional explosion allowance. Base Sleight chooses acceleration or regain-plus-Disruption; II regains up to two or accelerates twice and inflicts Disruption on either branch. Ragin' Cajun accelerates three/four and deals six/seven undefendable; Cajun Fury accelerates twice and gains two Dissolution without an Attack. Mon Chère gains resources/draw, regains up to two, then accelerates four. Streetwise gains Dissolution, inflicts Disruption and deals six. The Ultimate accelerates four, gains Dissolution, inflicts Disruption, then regains an Ace and deals eleven, with opposing actions locked.
- Creole Crusader rolls three/four and returns one per Staff. Any red symbol heals two once; any Super Charge accelerates once, regardless of duplicates. X-Treme Remy charges each available face-up Ace once. Gumbo rolls five, heals per red and gains one Dissolution on any Super. Call Your Bluff shows the opponent's hand and accelerates only for a printed Roll Phase Action card. Rogue's Kiss sets one own die to four/five, including eligible subsidiary rolls and invalidating a changed announcement. Cajun Kick rolls four, adds Staff and inflicts Disruption on any Super; it does not trigger activation acceleration. Charged Up gains two Dissolution and accelerates twice on Super, otherwise draws one. Resolving cards remain excluded from their own refill draws under the legacy model.

Validation: 78 Gambit plus 385 earlier Marvel/X-Men rules groups; 198 simulated UI states; all 34 art bundles, four Ace assets and offline references; exact source token bytes; 4,908 differential comparisons with 0.39.0 over 2,311 transitions across the previous 33 heroes. Update-only overlay verified against the 0.39.0 file manifest. Real-browser layout/touch controls, installed-PWA update and offline launch remain manual checks. Save schema version 2, storage key, old IDs and legacy global timing/reshuffling remain intact.

## Iceman 0.41.0

- Append-only hero ID 34, `heroes/iceman.js`, artwork bundle 35, X-Men set, existing Marvel shared card art. Shared cards 1–18; upgrades 19–24; normal actions 25–32; optional promo 33. Standard deck 32, promo deck 33. The Freezer is the sixteenth cell of the supplied deck sheet, a separate reference card and never a shuffled card. No Freezer back scan was supplied, so only its front is viewable; rules are implemented from both supplied leaflets and the relevant existing advanced-rule clarifications.
- Dice symbols: 1/2/3 Ice, 4/5 Slide, 6 Frost. Rime rolls three dice, four when upgraded. Its printed On effects trigger once per symbol type: Ice returns 1, Slide prevents 2, Frost returns 2. Matching numeric pairs, rather than matching symbols, store 1 or 2 shards in The Freezer. Everybody Chill II costs 2 CP, as printed on its scan.
- Ice Shard is Positive, cap 5. Spend five at any time in an eligible response window to gain Glide. Ordinary incoming shard gains are atomic: old four plus incoming three cannot be collected one at a time to convert and keep the rest. Existing five may be converted before collecting the whole incoming batch. Other heroes may hold, transfer, remove, Conjure and convert Ice Shards normally.
- The Freezer starts empty with separate `{shards:0,glide:false}` storage. Its tokens are out of play and cannot be targeted, counted for damage or obtained by ordinary status transfer. Store instructions take tokens from the leaflet. Five stored shards may become stored Glide; store eight can collect five, convert and collect three without losing the excess. Overflow can also be declined. Existing stored Glide stays capped at one.
- Only printed transfer instructions allow Freezer-to-board transfer. They permit any order, partial quantities, conversion between transfers and finishing without transferring. For example board four/freezer four can take one, convert the board five to Glide and then take three. Ice Cool! may interrupt an unfinished store instruction; remaining storage resumes afterwards.
- Frostbite's numeric four-kind stores one shard, independently of its after-damage optional transfer. All three Ice-symbol tiers permit that transfer. Damage is settled first; transferred shards cannot retrospectively boost I Only Have Ice for You! Stored Glide may still be transferred and spent at that same conclusion. Hoarfrost transfers before its printed damage.
- Everybody Chill and I Only Have Ice for You! exclude Freezer shards. The modifier fixes its bonus when played. Everybody Chill records its board-shard count at declaration and after its own initial gain; converting shards after activation does not reduce its saved damage. Its alternative choice gains two shards and draws one instead of adding shard damage.
- Glide is Unique, cap one, excluded from all ordinary removal/transfer and Conjure lists. It cannot be spent mid-gain to make room for a new Glide. The five directed paths are the user's explicit corrections: Frostbite → Everybody Chill; Everybody Chill → Cold Treat; Cold Treat → Ice to Meet You; Hoarfrost → Thawsome; Hail the King → Thawsome. Thawsome and Ice to Meet You have no outgoing path. Secondary upgrade abilities have no path in either direction.
- End-of-phase Glide offer allows an eligible instant gain or Freezer transfer before spending. Use the current version of the destination primary ability, against the same opponent, with no dice objective. A new ORP/targeting/DRP is entered directly; no Income or Main intervenes. Normal status expiry, Knockdown entry, defence and response windows apply. `glideTurn` limits spending to once per global turn even if another Glide is gained. Spellbound and defeated-player checks apply. Skipping a Glide phase clears its queued activation. An abandoned announcement via Déjà Vu never resolves Frostbite's transfer.
- Dice Cube is Negative, cap two. Capture the first actual Offensive Roll Attempt in `iceFirstRoll`, with original values and selected indices. Automatically freeze a unique lowest value; tied lowest values require the roller's explicit choice (`iceFreezeChoice`). At cap two choose the next lowest remaining die. Indices remain fixed if other dice subsequently roll lower. Hex-blanked dice have no numerical value and are excluded from this selection.
- Frozen original offensive dice cannot be altered by either player: ordinary rerolls, extra attempts, shared changes/rerolls, Support, Probability Manipulation, Tithe, Seedling, Nyra, Tactical Advantage, Forgemaster Ore and other die-changing paths respect the lock. Samesies may read a frozen die as its reference. A final transition guard also rejects any unhandled change to a frozen offensive die. Removing Cube releases its corresponding frozen indices. `diceOwnedBy` preserves sparse original indices when filtering frozen dice.
- Subsidiary card, ability, defence and token rolls are separate contexts and are not frozen. These dice remain modifiable normally. Cube stays until actual Roll Phase conclusion, even if activation fails. Skipping an ORP retains Cube. Déjà Vu concludes the old phase, removing Cube before its new phase. An additional Glide phase likewise starts fresh.
- `iceTask` serialises ordered CP/gain/store/transfer/chill/Frost decisions, nesting and resume stages; `iceAbility`, `iceResolved` and `iceAfter` continue ability, subsidiary roll or end-of-phase processing. Ultimate locks survive these stages. All pending storage, transfer, tie and Glide decisions round-trip through saved JSON.
- Hail the King queues undefendable plus collateral as one incoming attack total (7 base, 9 upgraded). Not This Time!, Protect and Spider-Sense affect that total; Nyra may receive all of it. Heal Bot's six-damage threshold includes Hail's collateral as explicitly clarified in the supplied advanced rules. The threshold adjustment is scoped to Iceman; other heroes retain their existing behaviour.
- Frosting inflicts two Cube without an attack; Dryad can prevent the negative status. Ice to Meet You gains one shard and inflicts Cube before resolving its five subsidiary dice: per Ice damage, per Slide storage, and an independent Glide-or-draw choice for each Frost. Froze and Cons! spends a Freezer shard; Freeze the Day! spends a board shard and creates a preventable non-Attack three-damage event. Promo and other roll-card results remain modifiable before resolution.
- Legacy global timing, deck reshuffling, schema 2 and storage key remain unchanged. Do not enable future January 2027 global changes merely because the source advanced document contains them. Distribution is an update-only ZIP over 0.40.0; no full build was requested.

## Upkeep entry fix 0.41.1

Testing exposed an integration omission in `advanceTurn()`: its Upkeep-entry predicate included neither the incoming player's `disruption` nor Gambit's hero ID for High Stakes. The handlers and interface were correct once already in Upkeep, which is why earlier tests that directly assigned `stage='upkeep'` missed it. `createMatch()` already included Gambit in its starting-player Upkeep check, so High Stakes could work on turn one when Gambit started while failing when he went second or on later turns. Other heroes' existing Upkeep triggers (Burn, Poison, Time Bombs, passive mechanics, etc.) still worked and could incidentally expose both missing effects.

The turn-entry predicate now includes `player.disruption` and `gambit.id`. Disruption requires Upkeep on any holder, including a transferred token in a match without Gambit. Gambit must enter Upkeep on every actual turn for High Stakes. Disruption's pay-one-CP or receive-two-damage choice resolves before Income; zero CP cannot use the subsequently gained Income CP. The existing first-player Income skip, damage/prevention handling, High Stakes once-per-turn marker and other Upkeep order remain unchanged. Empty Upkeep phases for heroes with no work continue directly to Income as before.

Nine added Gambit groups exercise Main Phase 2 → Discard → next turn, zero-CP payment timing, all 35 recipients, second-seat Gambit's first turn, a complete round back to starting Gambit, both effects together, a resolved Bo Staff infliction, repeated turns without stale Disruption damage, and pending saves. Five added UI states follow actual turn transitions rather than assigning Upkeep directly. The original regression reproduced the reported failure before the fix (`main1` instead of `upkeep`). The final suite has 87 Gambit groups, 559 total rules groups and 226 UI states. The differential comparison intentionally excludes Gambit because his formerly skipped turn flow is the behaviour being corrected; 4,986 comparisons / 2,323 transitions across the other 34 heroes match 0.41.0 exactly.

Distribution: update-only patch over 0.41.0, with version/cache 0.41.1; apply Iceman 0.41.0 before this fix if starting on Gambit 0.40.0. Existing saves remain compatible. Corrections apply at the next turn entry; the engine does not replay a phase skipped before installation or alter already-granted Income. No artwork, hero IDs, save schema, storage key, global rules timing or reshuffling changes.

## Jean Grey 0.42.0

- Hero ID 35, X-Men, `heroes/jean-grey.js`, artwork bundle 36. Existing Marvel shared art. Shared cards 1–18; five upgrades 19–23; nine standard actions 24–32; optional Psionic Nexus! 33. Standard deck 32, promo deck 33. The supplied Dark Phoenix overlay is a separate component, not a deck card. Both forms use the same board abilities and upgrades; the overlay replaces the central art/passive in the active Dark Phoenix board view.
- Starting state: Jean Grey active, no Acuity, Flame Blast or Force Field. `jeanOwnTurns` increments only on the player's actual turn entry, including the initial starting player. The first own turn stays Jean Grey even when going second. Later own Upkeeps require `jeanSwitch`; `jeanFormTurn` prevents a repeated switch. Phoenix Call! can make Dark Phoenix active early; the next scheduled Upkeep still switches to the other form. Form changes preserve Positive, Negative, Unique and Spellbound statuses.
- Jean Grey draws one at the beginning of Main Phase 1, independently of Income. `jeanDrawTurn` prevents duplicate draws, including after save/reload, instant plays or phase resumes. This draw occurs for the starting player on turn one even though their first Income is skipped. A later normal Jean turn normally draws two in total: one Income plus one passive draw. Normal Jean still receives the passive draw when Concussion/Disarm skips Income.
- Dark Phoenix skips Income without gaining CP, drawing the Income card or activating Premonition for Income. Concussion is removed and a Disarm skip flag is cleared during this skipped phase; neither creates an additional future Income skip. Dark Phoenix does not receive Jean's Main Phase 1 draw. Keep the existing global Income/turn rules for all other heroes.
- Activation bonuses use numeric three-of-a-kind from the original qualifying dice, including unused dice, with Hex blanks excluded. The bonus only occurs after successful activation (after Blind/Blinding Light checks), before printed gains or subsidiary rolls. Normal Jean draws one. Dark Phoenix chooses two extra attack damage or Phoenix Burn. Pure damage cannot be modified, so only the Burn choice is offered on pure abilities. `pending.jean` captures form and dice conditions at declaration; `jeanPrepared` prevents replaying the bonus.
- Printed gains resolve in source order. Psychic Multiplier gains three Acuity before rolling one modifiable subsidiary die and gaining half its final numerical value as Flame Blast, rounded up; it deals two pure damage. Telekinetic Blast gains Flame before Acuity. Super Occlusion gains Flame, then Acuity, then Force Field. Psychic Multiplicity gains three Acuity before four Flame and deals three pure. Occlusion first gains Force Field, then its form-dependent gain (one/two Flame as Jean, two Acuity as Dark Phoenix), before damage. Essence chooses two Flame or four Acuity. Astral Combat straight damage becomes undefendable in Dark Phoenix form. The Ultimate grants Force Field and Acuity and deals twelve, with its activation bonus and allowed own modifiers.
- Acuity: Positive, cap four; spend one to reroll one own die, two to gain one CP, or four to inflict Phoenix Burn on the opponent. Usable in the turn gained and by other heroes holding the token. Own subsidiary/card/status rolls are eligible. Frozen original Dice Cube dice and Ultimate rolls are excluded. Incoming gains are atomic: old three plus incoming three cannot collect one, spend four and keep the remaining two. Existing tokens may be spent before collecting the whole batch; excess is lost.
- Flame Blast: Positive, cap five. Dark Phoenix can spend one for +1 attack damage or three for +4, repeatedly while tokens remain. Synthesis! grants Jean Grey the same permission for its global turn (`flameTurn`) and gains one Flame only if Jean is active. Other heroes may hold/transfer/remove/Conjure Flame, or sacrifice it for Force Field; they do not acquire Dark Phoenix's spending permission. Cannot modify pure, evaded, Parlay-blocked, non-Attack or settled damage. Gain batches are atomic with old-token spending before collection. `jeanModifiers` separates Attack Modifiers from printed ability damage, following the existing engine pattern.
- Force Field: Positive, cap one. Spending requires removing that Force Field and one other Positive Status token from its holder; it cannot spend without the second token. Costs come from the Positive registry, including Regenerate's flipped side, and exclude Unique/Negative effects. A Bag of Tricks cost identifies the selected bag. Choose any player currently receiving eligible damage, then prevent half rounded up through the appropriate attack/return/side/Upkeep channel. Normal Ultimate restrictions apply. It may sacrifice a Flame while a defence's incoming Flame gain is awaiting collection, making room before collecting that whole batch.
- Phoenix Burn: Negative, cap one. It is an explicit Upkeep-entry trigger for every hero. Resolve two preventable non-Attack damage, then roll one modifiable die; 5–6 removes the token. The keyword Then requires damage to finish before the removal roll; lethal damage ends the match before rolling or Income. `jeanBurnRoll` is an Upkeep dice context: Instant alterations, Support and own Acuity can affect it; ordinary Roll Phase cards cannot.
- `phoenixBurnEpoch` changes only when a previously absent Burn is gained; `jeanBurnChecked` records the instance already processed in that Upkeep. Removing and inflicting another during the same Upkeep triggers the new one again, as explicitly printed on the leaflet. A new instance received during the old damage/removal sequence cannot be removed by the old roll. Gaining at the existing cap does not create a duplicate trigger. The checked marker resets at real turn entry. Opponent response before final Upkeep settlement allows Acuity to inflict a new Burn, which must be processed before Income. Burn transfer/removal integrates with ordinary shared cards and Cleanse.
- `jeanTask` is a serialisable nested queue for gains, activation draw/choice and Essence choices. `jeanChoices`, `jeanAbility` and `jeanResolved` resume the normal ability pipeline. Nested Ultimate locks remain in force. Form counters, draw markers, pending gains, active form choices and Burn rolls survive saved JSON. Force Field, Acuity and Flame are added to Conjure and Crackle's Positive registry; Burn is Negative. The form itself is not a status token.
- Psionic Shield rolls two dice as Jean or four as Dark Phoenix; its upgrade rolls three/five. Each Astral returns one. Any Control gains one Flame once, independent of count. Normal base Jean prevents two once on any Phoenix; the upgrade prevents two per Phoenix. Dark Phoenix does not receive Phoenix prevention.
- Local action IDs: 24 Force Barrier! (Jean gains Force Field); 25 Pyrokinesis! (Dark Phoenix rolls one for half-value Flame); 26 Phoenix Call! (become Dark Phoenix); 27 Incendiary! (inflict Burn); 28 Synthesis!; 29 Psychic Attack! (roll four, add one per Astral and inflict Burn once on any Phoenix); 30 Psychic Shield! (Dark Phoenix, only after being Attacked: roll five and prevent one per Astral); 31 Mind Change! (flip one own die to 7 minus its face, respecting Cube and ownership); 32 Mind Walk! (remove two Acuity, gain three CP); optional 33 Psionic Nexus! (Phoenix gains four Flame, other outcomes draw one). Own Ultimate Psychic Attack rolls resolve finally even while Jean's gain/continuation stage is still pending.
- Validation: 83 Jean rules groups, 559 previous groups, 255 interface states, 36 art bundles, four exact token payloads and all offline/save/syntax checks. Differential 0.41.1 comparison: 4,759 checks, 2,227 transitions, all 35 previous heroes. Interface checks include real turn entry, Main Phase draws, form switching, the active board image, passive/Essence/gain controls, Burn damage/roll/response, both defences and Flame/Force Field controls. Real browser layout and PWA lifecycle remain manual checks.
- Update-only distribution over 0.41.1. Keep the Gambit Upkeep-entry fix, append-only IDs, schema 2, storage key `dice-throne-card-pilot-v2`, legacy timing and reshuffling. Do not globally enable January 2027 rules from the advanced document.


## Psylocke 0.43.0

Appended as hero ID 36 in X-Men. Module `docs/heroes/psylocke.js`; artwork `docs/art-hero-37.js`. Existing hero IDs, card IDs, save schema 2 and storage key remain unchanged. Update archive merges onto 0.42.0. Uses the existing Marvel/X-Men shared deck artwork. Unique card IDs: 19 Parry II; 20 Stealth II; 21 Devise II / Strong Shield; 22 Paralysis II / Immobile; 23 Blade Dance II / Girded; 24 Clandestine II; 25 Shattered!; 26 Deft Maneuver!; 27 Construct!; 28 Barrage!; 29 Strong Will!; 30 Mind Altering!; 31 Forced!; 32 Backflip!; 33 optional Depths of the Mind!. Manifest is a separate component, not a deck card. Normal deck 32, promo 33.

- Symbols 1–2 Blade, 3–4 Psi, 5 Mind, 6 Starlight. Lunge 5/6/7 at 3/4/5 Blade. Devise 3 undefendable, upgraded 4, plus 1 CP if Manifest was not swapped into this activation. Parry gains 1/2 Agility and deals 7. Small Stealth gains 1/2 Infiltration and deals 6; large inflicts Paralyze and deals 8/9. Paralysis inflicts Paralyze and deals 6/7. Blade Dance gains 1/2 each Agility/Infiltration and deals 6 undefendable. Ultimate gains Agility, inflicts Paralyze, deals 11. Strong Shield is status-only; Immobile deals 4 with Agility/Infiltration; Girded gains Agility and deals 2 undefendable.
- Clandestine rolls three dice. Every Blade returns 1, upgraded 2. Any Blade plus any Mind draws one once; any Blade plus any Starlight gains Agility once. Both combinations can trigger together. Agility reuses Black Widow's existing cap-2 prevention behaviour; `psylockeAgility` selects the supplied Psylocke art without replacing Widow's.
- `manifestDie` is separate from all ordinary dice contexts. Roll it with the first actual Offensive Roll Attempt, after the five ordinary dice. `manifestReady` controls availability; `manifestUsedTurn` enforces one choice per global turn, including extra Roll Phases. `manifestSwapped` resets per Roll Phase for Devise. A swap exchanges values, invalidates an announcement if needed and turns the inserted value into an ordinary die. The old value becomes the separate Manifest value; it is already used for this turn. A boost adds ceil(value/2) as an Attack Modifier and can modify the owner's Ultimate, but cannot modify pure or evaded damage.
- Dice Cube never freezes the separate Manifest. A swap may replace a frozen die. The inserted Manifest replaces that slot's first-roll provenance, and the lowest dice are selected again from those recorded values, even after a late swap. Generic cards, Support and other dice controls never list the standalone Manifest. Construct! specifically rerolls it while unused, including during its owner's Ultimate.
- Infiltration is Positive, cap 2, transferable and usable by any holder. Spend to reroll a selected real Defensive Roll Attempt die belonging to either player. Gunslinger's Duel lists only defender-owned dice. No subsidiary/card/Agility roll, Offensive Roll Attempt or Ultimate manipulation is allowed.
- Paralyze is Negative, cap 1. It blocks status gains and inflictions associated with the holder's ordinary Offensive Ability, regardless of recipient, including unique statuses and after-damage gains. Damage, healing, drawing, CP, resources, Companion growth/movement, Ultimates, passives, cards, Attack Modifiers and token actions remain valid. Treant's Spirits are Companions, not statuses; their growth remains available. Necromancer's Corpse Dial remains available. Moon Shard and Shapeshift are Unique Status Effects and their ordinary Offensive Ability gains are blocked. Cursed Doubloon gains/inflictions from ordinary Offensive Abilities are blocked despite their usual removal protection.
- Exceptions follow the supplied advanced clarifications: Gambit's Molecular Acceleration still fills Ace slots. Iceman may store, convert and transfer Freezer contents; spending five old board Ice Shards for Glide is an independent token action. Direct ordinary Offensive Ability Ice Shard gains and Dice Cube infliction are blocked. Jean's activation passive draw/Phoenix Burn works while printed gains are blocked. Mjolnir retrieval's passive Electrokinesis works. Doctor Strange's Spell cards retain their effects when cast by an Offensive Ability; its direct board status effects are blocked.
- Implementation tracks provenance in a transient try/finally runtime around `transition`, and serialises `offensiveSource` only on affected queued abilities. Core resolution and late-choice hooks set ability provenance; card/token/passive paths explicitly bypass it. Direct hero-specific status helpers check before overflow prompts or cascading effects. Nested card tasks remain exempt and returning to an original queued ability restores that source. Runtime state is never saved and cannot leak into later transitions or other matches. Do not replace this with a blanket suppression of every status gained during a Roll Phase.
- Blocked Positive gains record types in `pending.paralyzePrevented`. Forced! may claim one token of one listed type, once per ability; Bag of Tricks preserves its original Loki owner. Status-only abilities pause at `paralyzeAfter` before concluding so the opponent has a response window. Printed statuses blocked by Paralyze do not create phantom Dryad prevention prompts. Removing Paralyze later does not retroactively award blocked effects.
- Paralyze expires at the conclusion of an actual Offensive Roll Phase, including a failed attempt or Déjà Vu restart; a Knockdown skip preserves it. Expiry occurs after the last associated after-damage status effect. Freezer transfer and end-of-phase passives remain exempt.
- Shattered! deals isolated preventable 2 damage to an opponent with Paralyze. Deft Maneuver! captures the opponent's hand in `psyReveal`; all other actions are blocked until dismissal. Barrage! adds 2 per Blade from three dice. Strong Will! spends Agility for guaranteed half prevention with no roll. Mind Altering! works before or after the Manifest boost and heals its actual bonus. Backflip! gains Agility before rolling its CP/draw/additional-Agility outcome. Promo Starlight gains two each Infiltration/Agility; otherwise draw one.

Validation: 97 new rules groups, 739 total rules groups; 280 simulated interface states; 37 artwork bundles; 5,156 differential comparisons and 2,415 transitions across all 36 previous heroes. Real-browser layout, touch input and installed-PWA lifecycle remain manual checks. Legacy timing, Income and reshuffling remain enabled; January 2027 global changes remain disabled.


## Rogue 0.44.0

Appended as hero ID 37 in X-Men. Module `docs/heroes/rogue.js`; artwork `docs/art-hero-38.js`. Update merges onto 0.43.0; no old hero or card IDs are changed. Save schema 2 and `dice-throne-card-pilot-v2` remain unchanged. Uses the supplied Marvel/X-Men shared card art. Unique IDs: 19 Brawl II / Mind over Matter; 20 Sass II / Underdog; 21 Absorption II; 22 Skybound II / To the Clouds; 23 Influential II / Reciprocate; 24 Duplicate II; 25 Southern Belle!; 26 Remy’s Kiss!; 27 Back Off!; 28 Ionic Intensity!; 29 Head in the Clouds!; 30 Sweet Tea!; 31 Cloudy!; 32 Sugah!; 33 optional Wind Up!. The standard deck has 32 cards, promo 33. All upgrades cost 2 CP except Duplicate II, which costs 3. Sugah! costs 1 CP.

- Symbols: 1–3 Touch, 4–5 Soar, 6 Ion. Brawl deals 4/5/6 and gains 1 CP on three matching numerical faces. Brawl II keeps damage, always gains 1 CP and inflicts Influence on three matching numbers. Unused dice count for numerical matches. Sass gains 1 CP, inflicts Influence, deals 3/4 undefendable. Absorption small deals 7 with 1/2 Influence; large deals 9 with 2/3 Influence. Skybound gains 1/2 CP and Skyward and deals 7/8. Influential gains Skyward, inflicts 2/3 Influence and deals 6 undefendable. High Altitude! gains 1 CP and 2 Skyward, inflicts 3 Influence, deals 11 Ultimate damage.
- Secondary abilities: Mind over Matter (Touch2 Soar3) inflicts Influence and deals 7; Underdog (Touch3 Ion2) gains 2 CP, inflicts Influence, deals 5 undefendable; To the Clouds (Soar3 Ion2) gains 3 CP and Skyward, deals 9; Reciprocate (Ion3) gains Ionic Energy (2), inflicts 3 Influence and makes no Attack.
- Leach is spelled as on the scan. It gains Ionic Energy (1), then rolls one separate effect die. Touch steals 2 Health; Soar steals 3 and gains Ionic Energy (1); Ion steals 4 and gains Ionic Energy (1). Its owner may pay 1 CP repeatedly to increase the numerical result by 1, up to 6. Hex applies to the final face. Health stealing uses the existing common helper, cannot steal more than available Health and does not activate a Defensive Ability or Ionic Drive. Leach has no damage or Attack Modifier window.
- Duplicate rolls four dice, upgraded five. Each pair of Touch returns 1 damage; each pair of Soar prevents 2; each pair of Ion gains Skyward and Ionic Energy (1). These are pair counts, not individual-symbol multipliers.
- `ionicEnergy` and `ionicEnergy2` store token counts for the two values. Both share `rogue.total` and one cap (`ionicCap`, default 4). The two keys permit explicit value selection for spending, removal and transfer; both are Positive. Conjure may select either value. Generic transfers check the combined receiving stack. A new value-2 token cannot replace a value-1 token at a full cap. Ionic Intensity! permanently raises the owner's cap by 1 per play.
- `ionicTurn` / `ionicSpent` count tokens spent across the entire global turn, independent of value and extra Roll Phases. Default limit 2. Paying 1 CP sets `ionicLimitTurn` to permit 4 tokens that turn; Sweet Tea! grants that same allowance without a second CP payment. The amount added is the token's value. Ionic is an Attack Modifier, usable before or after the defence and on its owner's Ultimate, but cannot increase pure, evaded, nonattack or already-settled damage. `rogueModifiers` keeps pre-activation modifiers out of the printed base-damage snapshot.
- `rogueGain` pauses an overflowing batch when value selection matters or eligible old tokens can be spent first. It records seat and pending counts of each value. `rogueCollect` chooses exactly the values that fit; existing tokens cannot be replaced. At a full cap with no spending opportunity the incoming tokens are simply lost. Other actions are blocked while this mandatory choice is pending; eligible Ionic spending and its paid allowance remain available. Full batches from Southern Belle!/Ionic Intensity! remain atomic and survive JSON saves.
- Ionic Drive triggers after final successful incoming non-Ultimate Attack damage, once per Attack. Positive damage 1–6 grants value 1; 7 or more grants value 2. It uses damage after prevention and Iceman's combined damage as clarified in the supplied advanced document. Fully avoided damage, return damage, isolated damage and health stealing do not trigger it. The passive remains valid under Paralyze; it never replaces an old token at cap.
- Influence is Negative, cap 3. `rogueRoll.kind='influence'` stores its holder and one separate die per token. `startRoll` begins it only on an actual Roll Phase entry, not during Income/Main Phase preparation and not on a Knockdown skip. Each effective result 1–3 reduces that phase's budget by 1, with a floor of zero; all Influence is then removed. Entangle's budget reduction combines. The zero-attempt state can conclude an actual Roll Phase normally, expiring Paralyze and other relevant effects; no ordinary offensive dice exist for manipulation. One More Time! or an eligible extra-attempt effect can restore an attempt. Psylocke's Manifest rolls only when the first actual five-dice attempt eventually occurs.
- Déjà Vu can be spent during the Influence roll or afterwards. It clears unresolved Influence and starts a fresh Roll Phase with a reset budget, retaining only independent effects such as Entangle. Completed Influence penalties do not carry across. The module's independent Influence dice remain alterable by legal cards and effects and are never Dice Cube targets.
- Skyward is Positive, cap 2, usable by any holder when Attacked. `rogueRoll.kind='skyward'` stores seat, original stage and the opposed pair. `rollContext.owners` assigns the first die to the holder and the second to the attacker, so each player's Hex, own-die rerolls and general changes apply correctly. The holder may pay 1 CP repeatedly to reroll only their own die. Final comparison resolves once: greater adds 3 return damage; equal adds 4 flat prevention; lower does nothing. Multiple tokens resolve independently. It cannot trigger from Ultimate, return or isolated damage and these subsidiary dice are not Defensive Roll Attempts for Infiltration or Radiance.
- `pending.skywardResult` records the most recent resolved outcome, its owner and whether Cloudy! doubled it. Cloudy! costs 2 CP and adds the same 3 return damage or 4 prevention once more, without rerolling or applying every intermediate result. It is unavailable before resolution, after a failed outcome or after the Attack has settled. Sugah! costs 1 CP and changes any one Influence or Skyward die; it cannot change other dice.
- Southern Belle! rolls two and resolves each On-symbol once: Touch grants one value-1 token; Soar grants one value-2 token; Ion grants one of each. Mixed gains can be prioritised if they overflow. Remy’s Kiss! inflicts Influence then draws one. Back Off! inflicts Influence, then the opponent rolls one die per current Influence; each 1–4 steals 1 Health. These rolls do not consume Influence. Its `cardRoll.roller` field preserves opponent dice ownership and Hex while the Rogue owns the resolving card. Shared Instant manipulation remains available in the Main Phase; Roll Action cards remain subject to their normal phase restrictions.
- Ionic Intensity! increases cap then rolls four, gaining one value-1 per Touch, one value-2 per Soar and Skyward per Ion. Head in the Clouds! gains Skyward and one value-2 token. Sweet Tea! gains one value-2 token and permits four token spends that turn. Wind Up! on Ion gains 1 CP and two value-2 tokens; otherwise draw one.
- Paralyze blocks ordinary Rogue board status gains and Influence infliction; retains damage, CP and Leach's stealing. Ultimates, cards, Ionic spends and Ionic Drive remain valid. Psylocke's end-of-phase Forced! pause now checks already-recorded blocked gains as well as gains in the current transition, because Rogue may grant its statuses in an earlier ability step. A used Forced! does not create a redundant final pause. Tests cover claiming specifically Ionic Energy (2).

Validation: 72 Rogue rules groups and 739 existing groups (811 total); 298 simulated interface states; 38 art bundles; 82 JavaScript syntax checks; 5,338 baseline comparisons across all 37 previous heroes and 2,500 transitions. All 15 card crops, costs and dice faces were inspected; 29 WebP payloads validate and four source token assets are exact. Browser layout, touch controls and installed-PWA update/offline lifecycle remain manual checks. Legacy timing, Income and reshuffling remain in use; January 2027 global changes remain disabled.


## Storm 0.45.0

Appended as hero ID 38 in X-Men. Module `docs/heroes/storm.js`; artwork `docs/art-hero-39.js`. Update merges onto 0.44.0. No prior hero/card IDs or schema-2 save/storage key are changed. Uses the supplied Marvel/X-Men shared card art. Unique IDs: 19 Light It Up II; 20 Thunderstorm II / Static; 21 Gust II; 22 Opposites Attract II / Forceful; 23 Blizzard II / Drizzle; 24 Uncanny!; 25 Dynamic Nature!; 26 Twister!; 27 Gale Force!; 28 Lightning Strike!; 29 Super Tornado!; 30 Raging Winds!; 31 My Tip-It!; 32 Tsunami!; 33 optional Atmokinesis!. Five upgrades all cost 2 CP. Standard deck 32, promo 33. There is no Lightning Field or defensive upgrade in this supplied deck.

- Symbols: 1–3 Wind, 4–5 Rain, 6 Cyclone. Lightning Field deals 5/6/7 at 3/4/5 Wind; Charged adds 3. Light It Up rolls five separate effect dice: Lightning per Wind and Cyclone, Tornado per pair of Rain; Charged gains Wind Shear. Its upgrade gains one Lightning and Tornado before rolling. Thunderstorm gains 2/3 Lightning and deals 7; Charged gains 2/3 Tornado. Opposites Attract gains 3/4 Tornado, rolls two and deals the total; Charged allows one optional reroll of either or both effect dice simultaneously, not a chained reroll.
- Gust small gains Wind Shear and deals 6/7, Charged gains one Tornado. Large gains Wind Shear and deals 8/9; the upgrade also gains a Tornado, and Charged large gains two Tornado. Both straight entries share the Gust charge/turn-use key. Blizzard base gains three Tornado and deals 8, Charged makes it undefendable; upgraded Blizzard deals 7 undefendable and Charged adds 3 damage. Tempest! gains two Tornado and Wind Shear, deals 12 Ultimate; Charged adds two more Tornado and two damage.
- Maelstrom requires numbers 1–6, needing at least one extra die. Deals 10 and places up to four Lightning on different other outlined abilities, with an explicit finish-early control. It cannot place on itself or select a target twice in that batch. Charged gains 1 CP and draws one. Static gains Wind Shear, Tornado and three Lightning. Forceful gains Tornado and deals four undefendable. Drizzle gains three Tornado and three Lightning. These secondary abilities have no Lightning outline or Charged Effect.
- `lightningCharges` maps the eight printed outlined slots. Lightning is a Companion, excluded from status removal, transfer, Conjure and counted-status lists. `pending.storm` snapshots the canonical slot, original charged state, eligibility, printed gains and Charged Effect. Charge eligibility is established before activation effects: placing new Lightning during an ability cannot activate its Charged Effect retroactively. `stormCharge` offers removing the old Lightning or keeping it; `stormAbility` allows Lightning Strike! before printed effects. An old charge may be spent before new Lightning from that ability refills the same slot.
- `stormChargeUsed` records the global turn per ability. A particular Charged Effect cannot activate twice that turn, including across extra Roll Phases; other outlined abilities have their own allowance. Upgrading preserves charges under the original slot. Lightning Strike! may invoke the Charged Effect only if the activated ability was not already Charged, is outlined, has not used that effect this turn and has not begun its printed effects. It adds no token. It can enhance the owner's Ultimate. Charged Effects are handled as independent Companion spending, preserving their effects under Paralyze; ordinary printed status gains remain suppressed.
- `stormTask` serialises mandatory one-at-a-time Lightning placements, the owning seat, resume stage, restrictions and Ultimate lock. A second Lightning removes both and immediately opens its own 2-damage isolated undefendable event. Each event is independently preventable, preserves the parent Attack and finishes before another Lightning is placed. Three consecutive placements on one empty slot therefore cause one overload then leave the third charge. Placement tasks block unrelated actions. The post-transition pump resumes the original ability/card/defence after nested damage completes. Uncanny! places one on Maelstrom and one on Tempest through the same rules.
- Tempestuous rolls five defensive dice. Any three Wind gain one Tornado once; any two Rain prevent two damage once; any Cyclone gains one Lightning once. These are On-conditions, not per-symbol/pair multipliers. Lightning placement/overload can interrupt the defence and then resume the incoming Attack with its prevention intact.
- Tornado is Positive, cap 4, transferable and usable by any holder. Before their first ordinary Offensive Roll Attempt, each spend adds one opposing physical die. `stormDice` stores borrowed count, original hero artwork/symbol source and physical indices. All dice remain controlled by the holder for cards, rerolls and Hex. The first roll and every later attempt include the extra dice; they can be held and are included in Dice Cube's first-roll lowest-value selection. Up to five opposing dice may be borrowed; the opponent can still use their own full dice for defence and subsidiary rolls.
- `storm.symbols` masks foreign borrowed symbols while preserving numeric values for straights and matching-number bonuses. Same-hero borrowed dice retain symbols, including Ultimate activation. `scarletWitch.symbols` composes this mask with Reality Warp's separate slot. Printed activation tiers cap at five symbols so extra matching dice cannot extrapolate a 3/4/5 tier beyond its printed maximum. Effect rolls are not capped. The UI renders borrowed dice using their original hero art, labels unavailable symbols, and retains the holder as their owner.
- Psylocke's Manifest swap can replace a borrowed offensive die. Its inserted Manifest becomes a normal own die, so that index is removed from the foreign-symbol mask. Dice Cube provenance still recalculates normally. The separate Manifest is never borrowed or included in other dice controls. Borrowed dice are returned on actual Roll Phase conclusion or restart; subsequent phases begin with five ordinary dice unless new Tornado is spent. Influence may resolve before borrowing; losing every attempt leaves no ordinary roll until an extra attempt is gained.
- Wind Shear is Positive, cap 1, usable by any holder when Attacked. Spend before settlement to add two flat prevention, then open a separate two-damage isolated undefendable source against the opponent. It remains usable alongside other prevention/evasion and with Shadows. The supplied advanced Wind Shear entry contains a superseded contradictory line followed by its updated ruling: Parlay still permits the spend and isolated damage. The implementation follows that updated allowance. It cannot interrupt Ultimate damage, trigger from return or isolated damage, or recursively redirect its own isolated source.
- Raging Winds! discards one Tornado and sets `ragingWindsTurn`. The next Wind Shear spent that global turn prevents four and deals four, then consumes the allowance; later spends use the normal two. The next global turn invalidates an unused allowance. The two Wind Shear components are independent, so fully avoided incoming damage does not prevent the isolated response damage, and that response can be prevented separately.
- Dynamic Nature! removes a chosen Lightning, rolls three: gain CP per Wind, draw one on any Rain, gain Wind Shear on any Cyclone. Twister! gains three Tornado. Gale Force! rolls four, adds damage per Wind and gains one Tornado on any Cyclone; pre-resolution modifiers are retained when Opposites Attract calculates its final numerical total. Super Tornado! removes three tokens before the first Roll Attempt to gain five opposing dice; it is unavailable after an ordinary Tornado has already borrowed a die or after rolling, so it cannot exceed the opposing supply.
- My Tip-It! changes an eligible own die by one, cannot go below 1 and cannot produce 6; a current 6 may become 5. It respects Dice Cube and ordinary Ultimate locks. Tsunami! follows the supplied Try, Try Again clarification, with up to three sequential rerolls of eligible own dice, including repeats of the same die and borrowed dice. Its `retry.remaining` allows two further rerolls after the initial choice. Finishing early loses the unused allowance; no opponent interruption or card play occurs mid-retry. Frozen dice remain unavailable. Ordinary Try, Try Again states omit the new field and retain their existing two-reroll behaviour.
- Atmokinesis! on Cyclone gains Tornado and queues three Lightning placements, otherwise draws one. Cards, independent Lightning Companion effects and Ultimates remain valid under Paralyze. Ordinary board Tornado and Wind Shear gains, including Light It Up's rolled Tornado, are blocked. Lightning placement and its overload damage remain available.

Validation: 84 Storm rules groups and 811 existing groups (895 total); 316 simulated interface states; 39 art bundles; 84 JavaScript syntax checks; 5,524 baseline comparisons and 2,592 state transitions across all 38 previous heroes. All fifteen card crops/costs and dice faces inspected; 28 new WebP payloads valid; three supplied token/Companion images exact. Real-browser layout, touch controls and installed-PWA lifecycle remain manual checks. Legacy timing, Income and reshuffling remain enabled; January 2027 global rules remain disabled.


## Wolverine 0.46.0

Appended as hero ID 39 in X-Men. Module `docs/heroes/wolverine.js`; artwork `docs/art-hero-40.js`. Update merges onto 0.45.0. No previous hero/card IDs, schema-2 saves or `dice-throne-card-pilot-v2` storage key are changed. Uses supplied Marvel/X-Men shared artwork. Unique IDs: 19 Adamantium Claws II (0 CP); 20 Barrage II (3 CP); 21 Severe Threat II (2 CP); 22 Power Level Nine II / Levels Rising (2 CP); 23 Vengeful II (2 CP); 24 Intimidate! (0 CP Main); 25 Is That All You Got!? (2 CP Roll); 26 Fastball Special! (1 CP Roll Attack Modifier); 27–28 Recovery; 29 Astonishing Recovery; 30–31 Frenzy; 32 Astonishing Frenzy; 33 optional Feral! (0 CP Main). IDs 27–32 have phase `rage`: they cannot be played as normal action cards. Standard deck 32, promo 33.

- Symbols 1–3 Claw, 4–5 Adamantium, 6 Mask. Adamantium Claws deals 4/5/6 at 3/4/5 Claw and heals two on three matching numbers, including unused dice. The upgrade heals three for a numerical triple or four for a quadruple; these alternatives do not stack. Regenerate heals one, deals three undefendable and optionally removes one selected own status. Specific Time Bomb, Spellbound and Bag of Tricks identities are supported. Healing Factor is an Offensive Ability, not a passive: heal four, gain Rage, draw one, with no Attack.
- Hunter draws one and deals six, then its four subsidiary dice gain one Rage per Mask. Barrage small heals one, gains Rage, then deals 5/7. Large heals two, chooses Rage or Alpha, then deals 7/9. Power Level Nine heals 1/2, gains 1/2 Rage, inflicts Alpha, then deals six undefendable. Levels Rising gains two Rage, inflicts Alpha, then deals one undefendable. Berserker Rage! heals three, gains Rage, then deals 12 Ultimate; in this two-seat engine there is only one opposing target, so no multiplayer split control is required. Opponent actions remain locked throughout.
- Severe Threat base rolls three: each Claw adds one damage, any Adamantium inflicts Alpha once, any Mask adds three damage once. Upgraded rolls five and the Mask outcome chooses one Rage or three damage once. Its gains/Alpha are resolved before proceeding to target/defence. Vengeful rolls three, upgraded four: return one damage per Claw, and any Mask gains one Rage once.
- `pending.wolverine` records preparation flags, numerical healing, drawing, Rage, Alpha, optional removal and subsidiary choices. `wolverineAbility` provides a pre-attack action window. Healing occurs once before Rage collection and Alpha's contest, respecting printed Then boundaries. Hunter draws before its roll; Healing Factor draws after its Rage batch is collected. Barrage and upgraded Severe Threat have explicit choices. `wolverineResolved` resumes after subsidiary rolls and any Alpha contest without repeating effects. Regenerate's removal uses the existing common status-removal behaviour, including appropriate bookkeeping for special tokens.
- Rage is Positive, cap three, transferable and usable by any holder. Spending one requires discarding a selected hand card and adds three Attack damage; spending three draws one without discarding a card. There is no once-per-turn spend limit or waiting period. Boosts can increase the owner's Ultimate, but cannot increase pure, evaded, nonattack or already-settled damage. `wolverineModifiers` excludes pre-activation token/card modifiers from the printed damage snapshot. Crimson Bands restricts playing cards; it does not restrict a Rage token's discard cost or the resulting discard effects.
- `wolverineGain` records a whole incoming batch and optional resolving-card exclusion. When collection would exceed cap and old Rage can be spent, mandatory collection pauses other actions while preserving eligible Rage spending. Recovery may resolve during that pause before collection. Collecting then caps at three, discarding the excess. A forbidden Paralyze gain is rejected before creating an overflow prompt. The draw option excludes a card still resolving in Feral!/Is That All/Fastball collection, preserving existing draw/reshuffle rules.
- IDs 27–32 count towards the hand limit, may be sold normally for 1 CP, and trigger only when discarded by Rage. Ordinary discards, random discards, Intimidate and sales do not trigger them. Both Recovery copies retain their own IDs. Recovery rolls two and any Mask returns that exact discarded card to hand; otherwise it remains discarded. Astonishing Recovery uses the same return condition, healing two only when no Mask is rolled. Frenzy regains one Rage after its discard, replacing the token spent. Astonishing Frenzy changes that token's boost from three to four, then regains one Rage; it does not enhance subsequent tokens.
- `wolverineRageRoll` keeps the discarding owner, card ID, two dice and Ultimate lock. Normal legal dice manipulation and each owner's Hex apply. An own-Ultimate Recovery roll resolves immediately without opening opponent manipulation. Rage draws/boosts cannot interrupt unresolved subsidiary token rolls; dice-altering responses remain available. Returning a card does not gain CP or count as playing it.
- Alpha is Unique, cap one, removable but never transferable. It is excluded from the shared and Tactical transfer choices and from Conjure's Positive list. Ordinary Offensive Ability infliction is blocked by Paralyze even though Alpha is not Negative. Gaining Alpha while it is already present does not create a new contest. When an Attack inflicts a new Alpha, `alphaRoll` stores attacker, recipient, two owned dice, resume phase and Ultimate lock. The attacker rolls first in the pair; their result lower than the recipient removes Alpha, while ties or higher retain it. Each die uses its actual owner's Hex and manipulation. These are subsidiary dice, not a Defensive Roll Attempt, so Infiltration/Radiance do not apply.
- Alpha's contest occurs immediately when it is inflicted, before the parent Attack continues. The holder's next Income is skipped and Alpha removed, without a draw/CP or Premonition opportunity. Concussion/Disarm skip flags clear in the same phase; Dark Phoenix still consumes Alpha when Income is skipped. Jean Grey's independent Main Phase 1 passive draw remains separate from Income. Generic status removal can remove Alpha before that phase and prevent the skip.
- Intimidate! requires an opponent with Alpha. `wolverineIntimidate` gives that opponent a mandatory choice: discard a selected hand card, or receive four isolated preventable damage. A discarded Recovery/Frenzy does not trigger. Is That All You Got!? is usable after being Attacked, gains two Rage, and offers skipping an as-yet-unrolled defendable defence for two CP. It cannot retroactively skip a completed defence; the Rage gain remains available after defence or against undefendable damage. It cannot respond to an Ultimate.
- Fastball Special! gains Rage, receives two as a separate preventable self-damage event, then adds two Attack damage. `wolverineFastball` preserves this sequence across Rage overflow and nested damage/prevention, keeping the parent Attack intact. Fully preventing self-damage does not cancel the modifier. Fatal self-damage ends the match before the parent Attack deals damage. It can enhance the owner's Ultimate while retaining the parent Ultimate lock. Feral! always draws one; on any Mask it also gains two Rage.
- Paralyze suppresses printed ordinary board Rage/Alpha and the corresponding subsidiary-roll gains, but retains healing, draws, damage and optional removal. Independent Rage spending/discard effects, cards and Ultimates remain valid. Blocked Rage remains recorded for Psylocke's Forced! response window.

Validation: 71 Wolverine groups and 895 existing groups (966 total); 334 simulated interface states; 40 art bundles; 86 JavaScript syntax checks; 5,371 baseline comparisons and 2,504 state transitions across all 39 previous heroes. All fifteen card crops/costs and dice faces inspected; 27 new WebP payloads valid; two source token images exact. Browser layout, touch controls and installed-PWA update/offline lifecycle remain manual checks. Legacy timing, Income and reshuffling remain enabled; January 2027 global rules remain disabled.

## Planned architecture pass — agreed 19 November 2026

Finish the five remaining Singles characters, then undertake a dedicated incremental architecture pass before adding further features. The complete roster will provide the interaction cases needed to judge the shared abstractions. During those final character additions, make only the small structural improvements needed for clean implementation. Keep the broader refactor in a separate release so organisational changes and gameplay changes can be assessed separately. This is a planned pass, not an instruction to begin refactoring immediately. Progress at 0.51.0: all five Singles are complete: Alchemist, Krampus, Mystic Brawler, Santa and Deadpool. The replacement Deadpool deck sheet supplied on 20 November 2026 resolves the missing unique-card scans. The complete roster now has 45 heroes. The agreed incremental architecture pass is ready as the next dedicated release; no broad refactor has been combined with the Deadpool addition.

Retain the useful per-hero modules and tighten their boundaries; do not rewrite the engine wholesale. Current pressure points include roster-wide status metadata held in Scarlet Witch's module, growing hero-specific exception lists in the engine, and interactions requiring hooks across several modules.

Priorities for the pass:

1. **Hero-owned metadata:** each hero declares its own statuses, classifications and special handling. Shared interactions, including Scarlet Witch's Conjure, consume that metadata automatically rather than maintaining separate roster lists.
2. **Explicit phase lifecycle:** give phase entry, resolution and completion clear responsibilities, with reliable Upkeep triggers and consistent handling of skipped phases and extra Roll Phases. Preserve the existing Upkeep fix and cover it with regression checks.
3. **Consistent interaction handling:** establish shared conventions for token gains and overflow, damage sources, dice ownership and response windows, while retaining each hero's printed exceptions and effect order.
4. **Incremental verification:** extract one responsibility at a time, compare behaviour before and after each extraction, and combine automated regression checks with targeted playtesting of cross-hero interactions. Preserve existing saves, hero/card IDs, save schema 2 and the `dice-throne-card-pilot-v2` storage key.

This pass must preserve the current legacy timing, Income and reshuffling behaviour. It does not authorise globally activating the January 2027 rules. Record any proposed gameplay or rules change separately from the structural work.

After the architecture review and incremental refactor are complete, undertake the planned major UI work. This sequencing was agreed on 20 November 2026; do not fold the UI overhaul into the architecture pass.


## Alchemist 0.47.0

Appended as hero ID 40 in the new Singles group. Module `docs/heroes/alchemist.js`; artwork `docs/art-hero-41.js`. Update merges onto 0.46.0. Singles use the original shared card artwork, as explicitly confirmed by the user; Marvel/X-Men artwork remains specific to those two sets. The supplied Alchemist deck has 33 standard cards, or 34 with the optional promo. No existing hero/card IDs, schema-2 saves or the `dice-throne-card-pilot-v2` storage key are changed.

Local IDs: 19 Transmute II (1 CP); 20 Hermetics II / Inspired Chemist (1 CP); 21 Potion Overload II (1 CP); 22 Chain Reaction II (0 CP); 23 The Lab II (2 CP); 24 Transmogrify! (1 CP Main); 25 Potion Master! (2 CP Main); 26 Potion Explosion! (1 CP Roll); 27 Mutation! (0 CP Main); 28 Girded! (1 CP Roll); 29 Tonic! (1 CP Main); 30 Concoction! (1 CP Main); 31 Noxious! (1 CP Main); 32 Life Extraction! (2 CP Roll Attack Modifier); 33 Chemistry! (2 CP Main); 34 optional Refill! (0 CP Main). Artwork uses an explicit mapping from the supplied 4-by-4 sheet, rather than assuming sheet order matches card IDs.

- Symbols: 1–3 Solution, 4–5 Composition, 6 Crucible. Transmute gains 1/2 CP and deals 6. Hermetics attaches three, then heals 2/3 without Attacking; Inspired Chemist attaches four, then heals four. Potion Overload attaches 2/3, then deals seven. Diffusion small attaches one and deals seven; large attaches two, draws one and deals eight. Catalyst attaches one of each type and deals six undefendable. Chain Reaction deals 6/7 and permits one additional spend from another Offensive Ability. Chemical Trip! attaches four, deals ten Ultimate and permits up to three spends from Offensive Abilities.
- Potions are **Unique**, removable and non-transferable. They are excluded from Conjure, Crackle's Positive/Negative count and both shared/Tactical transfers. Attaching is not gaining: Paralyze does not prevent attachments. Independent Potion spends also remain usable under Paralyze. `potions` holds individual `{id,key,slot,index}` records; `potionNext` provides seat-local stable IDs. Numeric `punchify`, `bolsterate`, `cleansitude` and `toxification` counts are synchronised for common removal logic. Limits across the entire board are 6/2/3/1 respectively.
- Base slot capacities, corrected in 0.51.1 from the user’s clarification, are Transmute 1, Hermetics 0, Potion Overload 3, Diffusion 0, Catalyst 2, Chain Reaction 1 and Passivation 2. Transmute II and Chain Reaction II have two; Potion Overload stays at three. Hermetics II / Inspired Chemist has no new printed slot. Older saved Hermetics attachments remain attached and usable after upgrading; existing attachments are not deleted. Both Diffusion straight entries have no slots. No slots exist on The Lab, Inspired Chemist or the Ultimate.
- Punchify attaches only to Offensive Abilities and adds two Attack damage when spent. Bolsterate attaches only to the defence and prevents two. Cleansitude attaches to either and chooses healing one or removal of a selected own status. Toxification attaches to either and inflicts Poison on either selected player. Removals for The Lab, cards or opposing effects never activate a Potion's spend effect. Individual Potion removal choices retain their slot identity in shared cards, Transmogrify, Cleansitude, Doctor Strange's Winds and Blood Power.
- `alchemistTask` is a serialisable attachment/removal/target queue. All attachments in a batch finish before spending. Mandatory attachments cannot be declined while a legal placement remains; excess that cannot fit is lost. Catalyst and Potion Master! track one remaining token per type and allow the placement order to be chosen. Concoction's Composition outcome locks both attachments to the first selected type. A nested Potion Explosion! retains the existing defensive spend context after its isolated damage resolves.
- `alchemistStart` snapshots occupied Potion positions at the actual start of each Offensive Roll Phase. A newly attached Potion may be spent immediately if its slot was open then. Removing an old Potion with The Lab and refilling that same slot does not make its replacement spendable during that phase. Extra/restarted Roll Phases take a fresh snapshot. `alchemistSpend` records the activated slot, defensive/offensive mode and remaining extra-spend allowance. Spending from Chain Reaction's own slots is separate from its one other-ability allowance. The Ultimate's three-token allowance never includes defensive slots.
- Printed attachments, healing, CP and draws resolve before the offensive spend window, which occurs before targeting and defence. The active Alchemist retains priority for those spends, so Buh, Bye! cannot interrupt an individual Potion spend. `alchemistModifiers` keeps early Punchify/Life Extraction bonuses out of the printed ability damage snapshot. Once the window concludes, attached Potions cannot be spent again for that activation.
- Passivation rolls five and attaches one Potion per final Crucible, anywhere permitted on the board. Only after all those attachments may the defender spend Potions attached to Passivation, including newly attached ones. The attacker receives the priority opportunity described in the supplied advanced ruling to remove a newly attached defensive Potion before its spend. Cleansitude can remove an incoming status before damage calculation. Skipping defence does not open a defensive spend window, and Potions alone do not permit defence against undefendable, pure or Ultimate damage.
- The Lab is mandatory once per own Upkeep, including the starting player's first turn: attach one. The Lab II instead rolls one: Solution attaches one; Composition or Crucible attaches two; Hex's blank attaches none. `labTurn` prevents repeats. `alchemistRoll` supports legal Instant manipulation and opponent responses during Upkeep; Roll Action cards remain unavailable there. Imported Phoenix Burn and Disruption resolve before The Lab, then normal Upkeep and Income continue. The existing global Upkeep fixes remain intact.
- The Lab's independent removal can reroll any eligible own die whenever that die is modifiable, repeatedly while attached Potions remain. It does not use a normal Roll Attempt or activate the removed Potion. Dice ownership and Dice Cube restrictions apply. An announced ability reopens when its activating dice change. Accepted Ultimate dice remain unmodifiable.
- Transmogrify! removes a chosen attached Cleansitude, then a selected status from either player. Tonic! removes a chosen attached Punchify, then deals three isolated preventable damage to a chosen player. Mutation! removes zero to two chosen Potions, then gains two CP each. Chemistry! removes one, then attaches three whose types differ from the removed token. Noxious! attaches Toxification. Potion Master! attaches one of each type.
- Potion Explosion! requires being Attacked, removes up to two selected Potions, then deals two isolated preventable damage per token to the attacker, retaining the parent Attack. It cannot respond to an Ultimate. Girded! grants an additional Defensive Roll Attempt of up to five dice; the final defence prevents two if it has no Crucible. Its allowance combines with Better D! Life Extraction! rolls three and adds one Attack damage and heals one per Solution; it can enhance an own Ultimate, with those subsidiary dice resolving immediately and remaining locked. Refill! attaches four on Crucible or draws one otherwise. Concoction! attaches one on Solution, two of one type on Composition, or two then heals one on Crucible; Hex blanks a six.
- A small common-helper correction forwards a selected Time Bomb ID to removal, so Cleansitude removes the chosen countdown rather than an arbitrary bomb. Calls without a selected ID retain their prior behaviour.

Validation: 83 Alchemist rules groups plus all 966 existing groups (1,049 total); 357 simulated interface states; 41 art bundles; 88 JavaScript syntax checks; 5,590 baseline comparisons and 2,613 transitions across all 40 previous heroes. All sixteen card crops and six dice faces inspected; 31 new WebP payloads valid; five supplied token images exact. Checks include normal shared artwork for every Alchemist shared card, nested defensive Potion Explosion, JSON reload/resumption and inherited Upkeep effects. Browser layout, touch controls and installed-PWA update/offline lifecycle remain manual checks. Legacy timing, Income and reshuffling remain enabled; January 2027 global changes remain disabled. The dedicated architecture pass remains deferred until the other four Singles characters are complete.


## Krampus 0.48.0

Appended as hero ID 41 in Singles. Module `docs/heroes/krampus.js`; artwork `docs/art-hero-42.js`. Update merges onto 0.47.0. Uses normal shared card artwork. Deadpool remains pending the user's rescans, so this is Krampus's ID; the roster stays append-only. The standard deck has 31 cards, or 32 with the optional promo. Rejects form a separate six-card Companion deck and are not included in these counts. Existing hero/card IDs, schema-2 saves and `dice-throne-card-pilot-v2` remain compatible.

Local card IDs: 19 Swat II (1 CP); 20 Scavenge II (0 CP); 21 Misbehaving II (1 CP); 22 Spoils II / Unholy Presents (2 CP); 23 Rotter II (1 CP); 24 Rejection II / Charcoal Surprise (2 CP); 25 Deviled Eggs II (3 CP); 26 Krampus' Helper! (3 CP Main); 27 Give a Little! (0 CP Main); 28 Bitey's Bite! (2 CP Roll); 29 Sproingy's Surprise! (2 CP Roll Attack Modifier); 30 Dotty's Diversion! (0 CP Roll); 31 Regift! (1 CP Instant); 32 optional Krusty Krampus! (0 CP Main). The last four cells of the supplied primary deck sheet are play/discard area references, not draw-deck cards.

- Symbols: 1–3 Switch, 4 Jingle, 5 Present, 6 Horns. Swat deals 5/6/7 at three/four/five Switch. Swat II gains Gift for three matching numerical faces, including unused dice. Scavenge gains three Gifts, then two CP and draws one, without Attacking; its upgrade requires only two Presents and costs zero. Misbehaving gains Gift and deals 7/8. Spoils gains Gift, draws 1/2 Rejects, inflicts two Coal and deals nine. Unholy Presents gains Gift and deals four undefendable. Charcoal Surprise gains Gift, inflicts Coal and deals two undefendable.
- Bad Tidings inflicts three Coal on the sole opponent, then snapshots two damage per Coal on that opponent as **collateral**, not an Attack. It cannot activate a Defensive Ability or use Attack Modifiers, including imported Sneak, Crit, Accuracy, Flight, Chi or Ninjutsu. Ordinary applicable prevention and avoidance still work. The supplied advanced ruling is followed: no opponent action is inserted between its Coal infliction and damage calculation. Coal removed later does not reduce the saved damage. Under Paralyze the infliction is blocked, but existing Coal can still determine collateral damage.
- Rotter initially inflicts Coal and deals eight, then rolls one: Switch inflicts one further Coal, Present gains Gift, Horns draws a Reject. Rotter II has no initial Coal; it rolls two and inflicts Coal per Switch, heals per Jingle, gains Gift per Present and draws a Reject per Horns. Its numerical effects use the final altered dice and each owner's Hex normally. Queued printed Coal is integrated with incoming-status tracking, so effects such as Thick Skin II or Dryad can prevent the relevant incoming Coal without deleting old tokens.
- Rejection chooses either drawing one Reject or activating one eligible Reject without discarding it. Rejection II draws one and then offers that free activation. Discomfort and Pain! gains Gift, draws two Rejects, deals ten Ultimate damage and offers one free activation. Free activations preserve the normal once-per-global-turn restriction. Ultimates lock all opponent actions and subsidiary dice as usual.
- Gift is Unique, cap three, removable and non-transferable. Excluded from Conjure, Crackle's Positive/Negative count and shared/Tactical transfer choices. In its holder's own Main Phase it may be spent to draw one Reject directly into play. An overflowing Main Phase gain pauses so existing Gifts can be spent before collecting the whole batch. Partial incoming batches cannot be spent to make room. Ordinary board Gift gains are suppressed by Paralyze; Reject draws and independent Companion effects are not.
- Coal is Negative, cap four, transferable, removable and counted by effects that count Negative tokens. At exactly four, the next positive CP gain that can actually occur first removes all Coal and reduces that gain by one. Fewer than four do nothing. Zero gains, skipped Income and gains attempted at 15 CP do not consume Coal. A gain of two at 14 CP consumes Coal and still reaches 15. Resurrected Necromancer cannot use an unavailable CP gain to clear Coal.
- `gainCP(player, amount)` now handles positive CP gains throughout the engine and hero modules, including Income, Premonition, sales, Getting Paid!, defence outcomes, CP theft receipts, Sapling, Tactical Advantage, Support, Acuity and hero cards/abilities. These mechanical substitutions preserve the old bounded gain when Coal is absent. CP payments, losses, initial values and card-choice probes retain their existing handling. Income records `coal: true` only when Coal blocks its CP; the interface names the actual reason. Exact pre-update engine/hero comparisons verify existing behaviour without Coal.
- Setup shuffles six separate Rejects and draws one into play before the opening hand. `initialize` now receives the match's random source as an optional third argument; older heroes ignore it. Each seat owns `rejectDeck`, `rejectDiscard`, `rejects` and `rejectUsed`. IDs are 0 Dotty, 1 Squishy, 2 Sproingy, 3 Sargey, 4 Bitey, 5 Wormy. Mirror matches keep separate decks and usage markers.
- Rejects are Companions, not status tokens or hand cards. They cannot be sold, transferred or removed by ordinary status removal. Each may activate once per global turn, including across extra Roll Phases and after being discarded, reshuffled and drawn again. Newly drawn Rejects can activate immediately when their timing permits. Activating normally resolves the effect and then discards the Reject. Regift! and printed free activations keep it in play but retain its used marker.
- `krampusTask` serialises Gift gains, whole Reject draw batches, optional activations, printed Coal/CP/healing/draws and continuation. A draw that would exceed the three-Reject limit can pause before the batch so eligible existing Rejects may activate first. A two-card draw remains atomic, even if the separate deck must reshuffle between its cards. Only after both cards have been drawn does `krampusOverflow` force discarding down to three; no activation is allowed during that compulsory discard. Nested Gift spending preserves and resumes the original gain task. Main Phase tasks cannot reopen a settled Attack or inherit an old Ultimate lock.
- `krampusActivation` is the explicit window for the chosen Reject and its associated cards, retaining the original stage, free/discard flag, multipliers and saved bonuses. Unrelated cards and opponent actions cannot interrupt this Companion activation. Dotty adds three Attack damage. Squishy, only when being Attacked, prevents three. Sproingy inflicts two Coal and adds one Attack damage. Sargey makes a normal Attack undefendable, skipping only an unrolled defence; it does not cancel a defence already rolled. Bitey heals two immediately and adds two Attack damage, following the supplied healing clarification. Wormy grants an additional Offensive Roll Attempt before ability activation, reopening an announcement when necessary. Pure/collateral/settled damage and inappropriate defensive/Ultimate windows do not admit those Attack Modifiers.
- Bitey's Bite! doubles both parts of Bitey's effect. Sproingy's Surprise! adds damage per opposing Coal, capped at four, when that card is played; Sproingy's own two-Coal infliction has already occurred at this activation point. Later Coal removal does not change the bonus. Dotty's Diversion! gains two CP with at least two opposing Coal and also draws one with at least four. Regift! prevents discarding the currently activating Reject. Crimson Bands can block those card plays, but cannot block independent Companion activation. Own-Ultimate legal modifiers remain available while the opponent stays locked.
- Give a Little! discards Gift and deals three isolated preventable damage to the sole opponent, with a separate response window preserving the parent context. Krampus' Helper! draws two Rejects as a single batch. Krusty Krampus! rolls one: Horns gains three Gifts, otherwise draws one. A Hex-blanked six takes the draw outcome.
- Deviled Eggs rolls three, upgraded four. Two Switch inflict one Coal; any Present gains Gift once; any Horns returns one damage per Reject in play once. The upgrade heals one on any Jingle, once. Reject count is saved when defence resolves: spending Squishy afterwards does not lower that return damage. There is no separate upkeep passive to trigger.
- The UI shows in-play Reject references, their used state, draw-pile count and named discard pile. Rejects can be enlarged like other reference assets. Placement/overflow/free-activation choices have explicit controls. Tokens use the exact supplied Coal and Gift images; all six Reject references and their shared back are embedded for offline use.

Validation: 75 Krampus groups plus 1,049 previous groups (1,124 total); 376 simulated interface states; 42 art bundles; 90 JavaScript syntax checks; 5,812 exact baseline comparisons and 2,713 transitions across all 41 previous heroes. Checks cover Coal against every hero through Getting Paid! and sales, real Income and Premonition, CP caps, imported statuses, whole Reject draws/reshuffling, once-per-turn activations, free/Regift retention, JSON resumption and collateral restrictions. Fourteen card crops, six Reject references and six dice faces inspected; 33 new WebP payloads valid; two supplied token assets exact. Browser layout, touch controls and installed-PWA lifecycle remain manual checks. Existing Upkeep fixes, legacy timing, Income and primary-deck reshuffling remain in use; January 2027 global changes remain disabled. Three Singles characters remain before the agreed architecture pass.


## Mystic Brawler 0.49.0

Appended as hero ID 42 in Singles. Module `docs/heroes/mystic-brawler.js`; artwork `docs/art-hero-43.js`. Update merges onto 0.48.0. Uses normal shared card artwork. The standard deck has 33 cards, or 34 with the optional Elemental Calling! promo. His six upgrades use IDs 19–24, standard actions 25–33 and promo 34. Existing hero/card IDs, schema-2 saves and `dice-throne-card-pilot-v2` remain compatible. No Deadpool module or reserved ID has been added.

- Dice: 1–3 Fist, 4–5 Spirit, 6 Peak. Clobber requires four Fists for 5 damage, or five for 7. Its Concussion check uses four matching numerical values. Clobber II deals 6/7, gains Sky on three matching numbers, and also inflicts Concussion on four.
- All three Strengths are removable, non-transferable Unique statuses. Ocean cap 3, Mountain cap 2, Sky cap 2. They are excluded from Conjure's positive choices and Crackle's positive/negative status count. Their source token bytes are embedded unchanged; the supplied Concussion image has its own key and does not replace another hero's artwork.
- Generic Strength gains use `mysticTask` and `mysticChoices`: allocate the full batch within each type's capacity, then gain the batch together. Excess is lost if all caps are full. Mandatory allocation blocks further cards/actions. State, partial allocations, parent rolls and Ultimate locks survive JSON saves. Psylocke provenance suppresses ordinary offensive ability gains under Paralyze; card effects, defence gains and Ultimates retain the existing exceptions.
- Healing Wind heals 3, then gains 2 Strengths without an Attack. Spirit Strike gains 1 before 7 damage; its upgrade deals 8 and heals 1 only if the actual small straight can use the 6, rather than merely containing an unused 6. Ancestral Strength gains 2 before 7/9 undefendable damage. The upgrade's Spirit Call gains 2 and inflicts Concussion without an Attack.
- Strong Arm has an explicit targeting step followed by `mysticContest`, with one die owned by each roller. Shared dice manipulation and Hex use the actual owner. Compare only after the response window: equal or greater gains 1 Strength and deals 6; lower deals 7 without the gain. The comparison adjusts the existing damage, preserving Attack Modifiers played beforehand, and cannot resolve twice. The normal later targeting step is skipped because targeting already occurred.
- Tidal Blow gains Ocean, deals 6 and rolls one effect die, or two when upgraded. Each Fist adds 2 damage; any Spirit draws 1 once; any Peak inflicts Concussion once. Hex blanks Peaks. Paralyze suppresses Ocean and Concussion, preserving damage and card drawing.
- Base Tectonic Punch chooses to gain Mountain or remove one for +3 ability damage, then deals 10. A removed Mountain no longer adds its persistent bonus. With one Mountain, removal yields 13 damage; with two, it yields 14 including the remaining token. Tectonic Punch II instead gains Mountain then deals 12. Its added Knock Out deals 3 undefendable damage.
- Power of the Ancients! gains 2 Strengths, inflicts Concussion and deals 12 Ultimate damage. New Mountains increase it immediately. Opponent actions stay locked throughout allocation and subsequent card rolls.
- Mountain is a persistent +1 Attack damage per token, including own Ultimates, with no consumption. `mysticBrawler.refresh` adjusts its recorded contribution as tokens change before settlement; printed `abilityDamage` is kept separate. It does not increase pure or collateral damage or reopen settled damage. Wrassle rolls 2 dice, or 3 with its upgrade, plus 1 per Sky present when defence activates. Later Sky changes do not resize that captured roll. Each Fist returns 1 damage, each Spirit heals 1, and any Peak gains 1 Strength once.
- Ocean alone causes real turn entry to pause at Upkeep before Income. Once per global turn in own Upkeep, spend 1 for 1 CP, or 2 for 1 CP plus healing 2; only one option is permitted. CP uses the shared Coal-aware helper. Healing is queued with the existing legacy end-of-Upkeep healing, netted with legacy upkeep damage before the health cap is applied. No January 2027 timing changes are activated.
- Spirit Chant! rolls one: Fist inflicts Concussion, Spirit draws 2, Peak gains 2 Strengths. Explosive Flex! chooses Mountain or a separate preventable 2-damage event. Enjoy the View! chooses Sky or healing 2. Flying Punch! removes Sky to make an eligible Attack undefendable; it does not cancel a defence already rolled. Kapu! removes Mountain to prevent 4 after being Attacked, excluding Ultimates.
- Wild Strength! rolls 5 and adds 2 per pair of Fists. Its printed optional reroll uses one batch of distinct selected dice, up to the live total Strength count, capped at 5. A completed reroll cannot repeat. Haka! can increase that live budget before the reroll; mandatory Strength choices finish before returning to the saved card roll. The printed reroll works on own Ultimates, while ordinary dice-changing cards and opponent responses remain locked.
- Heavy Hand! changes one of the card player's own dice to 1/2/3, including that player's Strong Arm die or Wild Strength! dice; it respects frozen dice and accepted Ultimate restrictions. Haka! costs 1 CP to gain 1 Strength, with an optional additional 2 CP to gain 2 instead. Sea Song! independently removes Ocean for 2 CP without consuming Ocean's Upkeep allowance. Elemental Calling! rolls one: Peak gains 3 Strengths; otherwise draw 1, including a Hex-blanked 6.

Validation: 70 Mystic Brawler rules groups plus all 1,124 previous groups (1,194 total); 399 simulated interface states; 43 artwork bundles; 92 JavaScript syntax checks; 6,008 exact baseline comparisons and 2,813 transitions across all 42 previous heroes. All sixteen card crops and six dice faces were inspected; 30 new WebP payloads validate and all four supplied token images preserve their source bytes. Browser layout, touch controls and installed-PWA update/offline launch remain manual checks. Checks include Strength batches/caps, ownership, response timing, Paralyze and Hex, damage modifiers, Sky snapshots, real Ocean turn entry, Coal, legacy healing, all card effects, Ultimate restrictions and JSON resumption. Existing Upkeep fixes, legacy Income and primary-deck reshuffling remain in use. Two Singles characters remain before the agreed dedicated architecture pass; Deadpool still awaits rescans.


## Santa 0.50.0

Appended as hero ID 43 in Singles. Module `docs/heroes/santa.js`; artwork `docs/art-hero-44.js`. Update merges onto 0.49.0. Uses normal shared card artwork. Standard deck 32 cards, or 33 with the optional Rebel Without a Claus! promo. Seven upgrades use IDs 19–25; standard actions 26–32; promo 33. Source sheet cells are deliberately remapped to those IDs rather than used in scan order. All previous hero/card IDs, schema-2 saves and `dice-throne-card-pilot-v2` remain compatible.

- Dice: 1–3 Axe, 4–5 Bell, 6 Star. Cheer is a Positive status, cap 3; Egg Nog is Positive, cap 5. Both are removable and transferable. A new owner can use them regardless of hero. Scarlet Witch's leaflet metadata includes both, enabling Conjure and Crackle counting. These metadata and Paralyze provenance additions explain the small Scarlet Witch/Psylocke module changes in the update.
- Cheer spends 1 to reroll one owned die or 3 to change one owned die to 6. Does not consume a Roll Attempt; respects frozen dice, ownership, Hex and accepted Ultimate locks. Ho, Ho, Ho! leaves both its own die and eligible unresolved board dice available to existing Cheer, following the supplied advanced clarification. Accepted or resolved offensive dice cannot be reopened. The ordinary announcement control remains with the responder; own changes can be made before declaration or in an offered response.
- Egg Nog spends 3 at any time, including Discard, to roll one Santa die. Axe creates a separate preventable 2-damage event; Bell heals 2 and gains 1 CP through the Coal-aware helper; Star heals 2 and draws 1. Hex blanks 6 with no result. The die always uses Santa's symbols and artwork, even for a non-Santa owner. Shared dice cards can modify it outside the Roll Phase. Own accepted Ultimates allow the token effect but keep opponent actions and ordinary dice modification locked. Parent card rolls, token responses and phases resume afterwards.
- `santaTask` / `santaChoices` queues preserve mandatory timing and source attribution. Before an overflowing gain, existing Cheer or Egg Nog can be spent if currently usable. Then collect the whole batch and lose excess at the cap; incoming tokens cannot be partially gained, spent and followed by the rest of that same batch. Defensive gains use the same handling. JSON saves preserve queued amounts, pending rolls and locks.
- Shared instant Buh, Bye! removing an opponent's usable Cheer or Egg Nog creates `santaRemoval`. The token owner may spend first, then finishes the response; the card player resolves the committed removal. If its original status has gone, another available effect must be selected, or the card is spent with no effect if none remain. The cost is paid and the card discarded once. Normal prevention responses remain available for a nested Egg Nog damage event. Existing Main-card response handling also permits spending before Transference! or Get That Outta Here! resolves.
- Trim Your Tree deals 4/6/8 damage on 3/4/5 Axes; II deals 5/7/9 and gains Egg Nog on four matching numerical values. Festivities gains 2/3 Egg Nog, grants every player 1 CP, and deals 7/8 plus 1 per player. This two-seat engine therefore deals 9/10, counting Santa. Each recipient's Coal and CP cap are handled separately.
- Fireside Chat targets before an opposed one-die roll. Each die belongs to its actual roller for manipulation and Hex. Equal or higher deals 6 undefendable damage and gains Cheer; lower deals 8 defendable damage and gains Egg Nog. Comparison occurs after responses and preserves earlier Attack Modifiers. `santaTargeted` skips the redundant later targeting step.
- Naughty or Nice targets before rolling one die: base 1–4 gives opponent 1 CP and deals 10; 5–6 gives opponent Cheer and deals 12. II uses 1–3 / 4–6 and deals 11/13. Cheer granted to the opponent belongs to them. A Hex-blanked 6 takes neither branch and creates no Attack. Paralyze suppresses associated status gains on either player while preserving CP and damage; Ultimate gains retain the usual exception.
- Rosey Cheeks gains Cheer then deals 6 plus own Cheer; II also gains Egg Nog and deals 7 plus own Cheer. Reindeer Games gains Cheer and 2 Egg Nog then deals 4 plus actual own Egg Nog and Cheer; II counts Cheer twice. Counts are taken after the printed gains, accounting for caps and any old tokens spent beforehand. Opponent tokens are excluded. Mistletoe chooses two recipients before gaining Cheer, including the same recipient twice, then deals 2 undefendable damage.
- Holly Jolly gains 2 Cheer and 3 Egg Nog then deals 6 undefendable damage; II gains 3 Cheer and deals 7. Tannenboom gains Cheer and 5 Egg Nog without an Attack. Egg Noggin’ It rolls 4 dice, or 5 with II, gains one Egg Nog per Bell and one Cheer on any Star, once regardless of repeated Stars.
- Comfort and Joy! gains 4 Egg Nog and deals 10 Ultimate damage. If both players survive, normal end-of-Roll-Phase cleanup finishes, then `santaExtraRoll` starts another Offensive Roll Phase against the same opponent without Income or changing the turn. Expiring statuses clear before the new phase. A defeated opponent forfeits the additional phase, and lethal damage to Santa also ends the match. Barbed Vine and other existing end-of-phase handling are retained.
- Rude-olph! snapshots +1 damage per own Cheer. Gang-deer! rolls 5, adds 1 per Axe and gains Cheer on at least two Bells. Both require an eligible Attack and reject pure/collateral damage. Ho, Ho, Ho! rolls one and gains half its final value as Cheer, rounded up. Nogtastic! gains 5 Egg Nog as an Instant card, independently of Paralyze.
- Santa's Helper! discards 5 Egg Nog to heal 2, draw 1, gain Cheer and deal a separate 2 undefendable damage. Extremely Naughty! can be committed after activating Naughty or Nice: if the final result is naughty, the Attack becomes undefendable and the opponent explicitly chooses to apologise or receive a separate 2-damage event. It also works after the naughty result is known; it cannot be applied twice to the same activation.
- White Elephant Gift! uses Cheer and 3 Egg Nog from the supply. Santa privately selects a left/right hand. The opponent chooses left, right or a random hand without seeing the gift location. An empty-hand guess awards the gift to Santa through the normal batch/cap handling. A full-hand guess gains nothing. The guess stage cannot be interrupted. The local save retains the hidden hand for resumption.
- Rebel Without a Claus! rolls one: Star gains 2 Cheer and 4 Egg Nog; otherwise draw 1, including a Hex-blanked 6. The action cards and optional promo use their supplied costs and artwork.

Validation: 93 Santa rules groups and all 1,194 previous groups passed (1,287 total), together with 435 simulated interface states, 44 artwork bundles, 94 JavaScript syntax checks, offline script references and saved-state JSON round-trips. Exact comparisons against 0.49.0 passed 5,959 checks across all 43 previous heroes (2,777 transitions). All fifteen card crops and six dice faces were inspected; 27 new WebP payloads validate and both supplied token images preserve their source bytes. Browser layout, touch controls and installed-PWA update/offline launch remain manual checks. Existing Upkeep fixes, legacy timing, Income and primary-deck reshuffling remain enabled. January 2027 global rules remain disabled. Deadpool alone remains before the agreed architecture pass, pending the user's replacement scans of his unique cards; no ID is reserved or module registered for him.


## Deadpool 0.51.0 — Singles complete

Appended as hero ID 44 in Singles. Module `docs/heroes/deadpool.js`; artwork `docs/art-hero-45.js`. Update merges onto 0.50.0. Uses normal shared card artwork, following the user's explicit Singles artwork instruction. The replacement `deckDeadpool.webp` provides the unique cards, promo and Shoot front; the earlier archive supplies boards, leaflets, dice, tokens, RPS references and Shoot back. Old hero/card IDs, schema-2 saves and `dice-throne-card-pilot-v2` remain compatible.

The deck has 32 standard cards or 33 with the optional promo. Shoot and the three RPS references are separate components, never draw-deck cards. IDs 19–24: Merc With a Mouth Dos; Fiesta Dos; Besmirched Dos; Knife Fight Dos; Mutant Healing Dos; Finger Guns Dos. IDs 25–32: Whatsamata Pea Ya?!; Finger Gun Reload!; Ro-Sham-Bo!; Chimichanga!; He Who Smelt It…; …Dealt It!; Buffet!; Do You Feel Lucky?!. ID 33: optional The Sound of an Eclaire!. Source cells are remapped to these IDs, rather than used in scan order.

- Dice: 1–3 Pew, 4 Knife, 5 Joke, 6 Mask. Donut is Positive, cap 2. RPS is Positive, cap 1. Onomatopoeia is Unique, cap 2, removable but never transferable. Scarlet Witch's leaflet metadata includes Donut/RPS only, enabling Conjure and Crackle. These additions and queued Paralyze provenance explain the small Scarlet Witch/Psylocke changes. The existing Santa removal-response helper is reused for the new spendable statuses.
- Setup starts Shoot Active. The hero panel shows the actual side and a zoomable reference. Curmudgeon coin defaults Off and can be toggled during the hero's own Main Phase. When Off, Finger Guns and eligible Taco Truck abilities ask whether to claim their spoken bonus; Onomatopoeia controls explicitly instruct the player to say a sound. When On, those spoken requirements are waived. Finger Guns Dos's printed CP gain does not require speaking.
- `deadpoolTask` / `deadpoolChoices` queues preserve printed ordering, mandatory choices, gain windows, Ultimate locks and offensive source attribution. Donut gains allocate the whole batch to any players before placing tokens; each recipient has their own cap of 2 and excess is lost. Ordinary Paralyze suppresses associated gains, including Donuts offered to an opponent. Card effects, defence gains and Ultimates retain the existing exceptions.
- Donut alone forces the real next-turn path to pause in Upkeep before Income for every hero. Spend each token separately during own Upkeep, roll one modifiable owned die and heal half the final numeric value rounded up. Multiple tokens may be spent. Hex-blanked 6 heals zero. Healing is accumulated in `upkeepDonutHeal` and netted with other legacy Upkeep effects before the health cap is applied. January 2027 timing is not activated.
- Onomatopoeia changes one owned die to 4 or 5 during a Roll Phase. It does not consume an attempt, respects frozen dice and cannot alter accepted Ultimates. A Deadpool die borrowed by Storm belongs to Storm and cannot be changed using Deadpool's token. The numeric change remains subject to the existing foreign-die symbol handling.
- RPS may be spent by any holder when Attacking or being Attacked, excluding pure damage. Each holder may spend it once per global turn; gaining another token does not reset usage. A natural offensive win adds 3 while the holder's Shoot is Active, otherwise 2. A defensive win prevents 2. During the holder's own Ultimate, RPS automatically wins without a separate game or Shoot flip; opponent actions remain locked.
- Non-Ultimate RPS uses a concealed first choice, an opponent's second choice, then a reveal. The first choice is hidden in the interface until both are committed. An optional random opponent card uses a uniform choice from the three supplied references. Ties replay without another token. After a loss, an owner of an Active Shoot may flip it to win the round. That flip ends the round immediately: a second Shoot cannot reverse it, including in mirror matches. Using Shoot on offence makes the card Inactive before its damage benefit is calculated, so it adds 2. A Deadpool opponent may use their own Shoot even if the token was transferred to a different hero.
- A committed Buh, Bye! targeting usable Donut, RPS or Onomatopoeia offers the token owner a response before removal. The card is paid/discarded once. After spending, control returns to the card player; if the targeted status has gone, another available status must be selected, or the card has no further effect if none remain. Nested Donut dice retain their modification window. The shared response state remains JSON-serialisable.
- Finger Guns requires 4/5 Pew for 6/7 damage, with an optional spoken 1 CP bonus. Dos permits 3/4/5 Pew for 5/6/7 damage and gains 1 CP automatically. Its added ???? gains Donut and deals 4 undefendable damage. Donut Hole draws 1, gains Donut and deals 4 pure damage. Knife Fight gains RPS and Onomatopoeia then deals 3/4 pure damage; its Dos adds Stabby, Stabby, five Knives for 11 undefendable damage.
- Besmirched deals 6 and rolls 2, or 3 with Dos. Each named On outcome occurs once: any Pew adds 2, any Knife adds 3, any Joke gains Onomatopoeia, any Mask gains RPS. Dos's Fallback Ability gains RPS and deals 6 undefendable damage. Taco Truck deals 8 on a small straight; the optional spoken +1 requires a straight that actually uses 1 or 6. A 1–4 or 3–6 straight qualifies; 2–5 alone grants no spoken bonus. Fiesta gains RPS and Donut then deals 8, adding 1 only when its large straight uses 6; Dos deals 10 without inheriting the old +1. Baker's Dozen draws 3, gains 2 Donut and deals 4 pure damage as an ordinary ability, despite its flavour text.
- Merc With a Mouth gains Donut, RPS and Onomatopoeia before 6 undefendable damage; Dos gains 2 Donut. Oh Look, a Safety Net gains RPS and 2 Donut without an Attack. Mutant Healing rolls 4, heals 1/2 and returns 1 per Knife. Base gains one Onomatopoeia on any Joke; Dos gains one per Joke, capped normally.
- Fourth Wall! chooses a Positive effect from the other player's leaflet, or Donut, then restores an inactive Shoot and deals 14 Ultimate damage. Unique effects are excluded. Foreign gain helpers are reused; `deadpoolFourthResume` preserves the remaining sequence and Ultimate lock when another hero's gain requires choices or overflow handling. Every registered Positive from all other hero leaflets has been checked, including an overflowing Rage gain. Shoot restoration occurs after the gain has completed.
- Whatsamata Pea Ya?! gains Onomatopoeia. Ro-Sham-Bo! gains RPS. Finger Gun Reload! reactivates Shoot. Chimichanga! is available only as the player's last hand card and gains one of the three effects on Deadpool's own leaflet; Donut still permits choosing any recipient. Buffet! gains 2 Donut.
- He Who Smelt It… rolls 4 and adds 1 per Pew. …Dealt It! adds 2, or 3 with the other card during the same Attack. Pairing the cards grants 1 CP, using the Coal-aware helper, in either order. Dealt may also be played while Smelt's dice are pending without replacing that roll. Printed ability damage remains separate from these Attack Modifiers, which reject pure/collateral damage.
- Do You Feel Lucky?! lets the opponent commit a hoped-for number from 1 to 6 through their illustrated die, then roll one owned modifiable die. A final match heals that opponent 3; otherwise a separate preventable 3-damage event is created. Its die can be modified during Main Phase, with actual ownership and Hex applied. The Sound of an Eclaire! rolls one: Mask gains 2 Donut and 2 Onomatopoeia; otherwise draw 1.

Validation: 90 Deadpool rules groups and all 1,287 previous groups passed (1,377 total), together with 471 simulated interface states, 45 artwork bundles, 96 JavaScript syntax checks, offline script references and saved-state JSON round-trips. Exact comparisons against 0.50.0 passed 6,237 checks across all 44 previous heroes (2,921 transitions). All fifteen unique-card crops, six dice faces, three RPS references and the Shoot sides were inspected; 33 new WebP payloads validate and all three supplied token images preserve their source bytes. Checks cover Donut entry for every hero, legacy healing, caps and gifting, card synergy, all board abilities/upgrades/cards, Paralyze, Hex, ownership, frozen dice, RPS ties/limits/Ultimates/mirror Shoot, concealed choices, every Fourth Wall Positive choice, foreign overflow, removal responses, Shoot zoom controls and JSON resumption. Browser layout, touch controls and installed-PWA update/offline launch remain manual playtesting checks.

All five Singles are now implemented. The agreed architecture pass can be the next dedicated release. Keep gameplay and organisational changes separate, preserve existing saves and offline operation, and retain legacy timing, Income and primary-deck reshuffling unless the user explicitly authorises changing them. No broad architecture refactor or global January 2027 rule switch is included here.


## Pre-architecture fixes 0.51.1 — 20 November 2026

Update-only patch merging onto 0.51.0. All 45 heroes, card IDs, schema-2 saves and `dice-throne-card-pilot-v2` remain compatible. The user will undertake the agreed architecture pass in a new conversation. This patch addresses the four reported issues before that handover.

- Psylocke's separate Manifest icon now selects a single face from `art.manifestDice` using the current numeric value. Before the first roll it displays face 1 and retains the “not rolled” label; this is a display fallback, so Manifest's existing availability rules are preserved. Six faces are cropped from the supplied purple Manifest sheet, with faces 1 and 6 correctly oriented. The original sheet is retained as an asset but is no longer used for the icon.
- A Manifest swap records `players[seat].manifestIndex`. The offensive dice tray uses Manifest artwork at that exact position, selecting its current face after a reroll or dice change. Other dice retain their normal artwork, including the existing foreign-die handling. The index survives JSON saves and is cleared by Psylocke's next Offensive Roll Phase start. Existing saves without the optional index continue to load; an already-used pre-patch swap has no stored position to recover, while subsequent swaps record it correctly.
- Alchemist's corrected base slot capacities are Transmute 1, Hermetics 0, Potion Overload 3, Diffusion 0, Chain Reaction 1, Catalyst 2 and Passivation 2. The programmatic defence slot remains named `defence`. Transmute II and Chain Reaction II increase their capacities to 2; Hermetics remains 0 and Potion Overload remains 3 after upgrading. New attachment choices and the visible capacity list use this table. Existing attached Potions are retained in loaded saves, including placements permitted by the previous incorrect limits; no existing token is silently discarded. Legacy fixture checks retain coverage for using those older attachments.
- Deadpool's Shoot reference is now a native collapsed disclosure with its Active/Inactive state visible in the summary. It can be expanded, retains that open state through ordinary rerenders, and starts closed on initial loading or a new match. The Shoot zoom reference remains available inside it.
- Cyclops' hero panel now always displays “Leadership cards played this turn” using the existing `cyclops.count(state,seat)` function. It updates as cards are committed, works independently for mirror-match players, and shows 0 after the turn advances. No second counter or gameplay reset has been introduced.

Validation: 1,381 rules groups (including the new Manifest position/save checks and exact base/upgraded Alchemist capacity checks); 490 simulated interface states; all 45 art bundles; 96 JavaScript syntax checks; JSON save round-trips; complete offline references. Display checks cover all six Manifest values plus default 1, the inserted face changing after a card and reroll, both player seats, save reload, next-phase reset, corrected potion capacities, collapsed Shoot/open-state preservation, and real turn advancement for Cyclops' counter. Six new Manifest face payloads validate and were visually inspected. Existing legacy timing, Income and primary-deck reshuffling remain in use; January 2027 global rules remain disabled. Browser/touch layout and installed-PWA update/offline launch remain manual playtesting checks.


## Integration 0.8.2 / game 0.53.51

User accepted all 0.8.1 tests. After receipt, suggest next eligible game in series or fixture in current round; combined launch carries optional validated ackResultId, handled before new game setup. Revalidate target against latest database before launch. Other fixture selection, round generation and advancement use existing screens and remain explicit. No schema or gameplay rules changes. 176 manager tests and game architecture suite passed; browser acceptance pending.


## Integration 0.8.3 / game 0.53.52

Install with Dice Throne Offline 0.53.52. Linked matches accept known starting health of 1–60 per character (including asymmetric values). Configure standalone matches as before, or use the Custom starting health section of an unplayed, editable tournament fixture; it applies to every game of the series. Unknown or above-60 health remains manual. The existing 60-health healing ceiling and normal initiative roll are unchanged. Predetermined first-game starters still require manual recording or clearing the predetermined starter.

New games track ultimate activations once at first actual ability resolution, after Blind succeeds if applicable. Announcements and failed abilities do not count. Elapsed duration is measured from the end of initiative until completed-result capture, rounded to the nearest whole minute; includes pauses and time away. These statistics, actual initial health and existing result metadata transfer through optional v1 fields. Older results and ongoing games without tracking retain unknown values; zero is distinct from unknown. Existing records, CSV and statistics use the same fields, with no schema migration. Manager service worker refreshes HTTP-cache entries during installation.

Original release verification: 181 manager tests passed; the game architecture and UI simulation suite passed, including ultimate activation for all 45 characters and 30,932 baseline comparisons (3,254 transitions), as recorded in the supplied release documentation. The user subsequently confirmed both installed versions had been tested and accepted.

## Baseline recovery and acceptance — 30 November 2026

Accepted installed versions: Tournament Manager **0.8.3** and Dice Throne Offline **0.53.52**, as confirmed by the user. The complete repository ZIPs supplied after the conversation reverted to an earlier development point are the authoritative baseline; ignore the older 0.8.2/0.53.51 patch offered in that earlier reply. No application code, schema, cache version or assets have been changed by this recovery.

Fresh recovery verification: version declarations and cache versions agree; shared integration bridge is byte-identical; all 73 manager and 155 game cache entries exist; syntax checks passed for the manager modules/service worker and game non-art scripts. Neither supplied repository includes its test directory. An earlier local test suite was recovered, with obsolete health and sequencing assertions updated to the actual 0.8.3 source, and four new custom-health/statistic result tests. All 178 recovered manager tests passed; the recovered game architecture/UI simulation suite passed without the optional original-engine baseline comparison. The exact 181-test release suite and original 30,932-comparison run were not reproduced; these remain historical verification, not new results. Browser smoke scripts are older and have not been rerun. Actual deployment and device acceptance are based on the user's confirmation.

Current sequencing uses `nextAction`: prioritise the same unfinished series, then an eligible fixture in the originating current round; otherwise offer a group, round, stage or tournament navigation action. Choosing an alternative fixture uses the existing tournament view, not a direct fixture dropdown. Cross-group fixtures listed in the originating round are eligible; other groups are explicitly selected. This supersedes any conflicting earlier mock-ups or proposals.

Next: a focused 1.0 readiness review, not another integration milestone. Preserve existing independent offline operation, schema 8 and bridge v1; review known defects, migration/backup and browser/device behaviour before release. Stable manager 1.0 is not yet issued. Game versioning remains independent.


## Offline update reliability review (0.53.52 accepted)

User reports repeated crashes during offline preparation on updates, normal gameplay after successful completion. `offline-and-legacy-audit.md` documents the current 155-entry precache, 47 eagerly loaded Base64 art scripts, misleading readiness on upgrades, legacy candidates and proposed staged reliability work. No runtime changes. Prioritise bounded cache preparation, version-specific progress and recovery, then byte-preserving image extraction and immutable content reuse. All 45 heroes remain offline; do not clear live data or force reload in unfinished games. Device crash diagnostics and acceptance pending.
