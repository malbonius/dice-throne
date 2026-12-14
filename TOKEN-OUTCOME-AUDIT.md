# Status-effect outcome audit — 0.53.125 / Manager 1.0.21

## Scope

Reviewed the shared damage, upkeep, return-damage, healing, spend and grant
paths, plus the hero-specific outcome handlers across the roster. This is
a telemetry audit, not a new rules or gameplay audit. The automated suite
includes the existing all-45-hero packet/roll check and focused regression
fixtures for changed paths. It does not claim a full manual match or every
possible token combination for every hero.

## Confirmed issues corrected

| Effect / path | Correction |
|---|---|
| Shadows | Credit prevented normal incoming damage to the token when attributable. |
| Chi | Add nominal prevention alongside existing settled prevention, including mixed pools. |
| Retribution, Back Strike | Record the nominal return contribution separately from settled return damage. |
| Sneak Attack, Reload, Blood Power, Grim Pursuit, Flame Blast, Crackle, Cosmic Ray, Ionic Energy (1)/(2), Rage, Punchify, RPS | Record nominal attack additions; the combined attack remains a single settled damage outcome. |
| Targeted, Bounty, Focus Fire, Kinetic Energy, Prey, Strength of the Mountain | Record the final committed dynamic contribution at settlement, rather than the earlier value or no value; Strength of the Mountain's separate spend is also recorded. |
| Skyward | Record resolved contest attempts/successes, nominal return/prevention, attributable settled damage/prevention; multiple uses accumulate. Cloudy! extra return damage is a separate card component. |
| Force Field | Attribute the half-damage effect in attack, return, isolated or upkeep contexts to the beneficiary, not Protect or an unattributed pool. |
| Vibranium Suit, Bolsterate, defensive RPS | Tag the direct prevention source, including nominal offered amount; actual prevention remains capped by incoming damage. |
| Cleansitude | Record actual hero healing from the potion. |
| Sun Marked | Correct healing previously mislabelled as Charged Gem; the benefit belongs to the hero healed by the adverse effect on their opponent. |
| Dreadful / Terrorize | Canonicalise exact named isolated damage to Dreadful. |
| Nanite / Nanobot | Canonicalise detonation damage to Nanite; retain the Artificer hero-mechanic view via the same aggregate. Correct known Nanite grant origins. |
| Bag of Tricks, Disruption | Preserve known owner through the upkeep pool, including unknown/mixed origins when genuinely ambiguous. Bag of Tricks CP gains also recorded. |
| Time Bomb, Webbed, Bag of Tricks, Alpha | Record known grant origin on direct creation paths; do not invent a grant origin for a transferred Bag of Tricks. Alpha belongs in inflicted/received effects. |
| Guard Break, Influence, Combo, Déjà Vu, Glide | Record the resolved roll outcome, actual lost roll attempts or extra roll phase as appropriate. |
| Charged Gem, Acuity, Tactical Advantage, Strength of the Ocean, Blood Power, Rage | Additional explicit CP/card-draw outcomes. |
| Invulnerability!, Astonishing Recovery | Attribute the card's actual avoidance/healing to the card; spending Electrokinesis/Rage remains a separate token activity. |
| Explicit spends | Use the reason ledger to supplement missing confirmed spends, without double counting explicit spend counters or relying solely on net balance (e.g. spend then regain in one action). |

## Other audited paths

| Set | Existing outcomes reviewed and retained / separate mechanics |
|---|---|
| Season One Rerolled: Barbarian, Moon Elf, Pyromancer, Shadow Thief, Monk, Paladin, Ninja, Treant | Evasive, Smoke Bomb, Burn, Poison, Delayed Poison, Fire Mastery, Ninjutsu, Crit, Protect, Cleanse, Wellspring, Barbed Vine. Sapling/other Spirit resources are hero mechanics. |
| Season Two: Cursed Pirate, Artificer, Seraph, Vampire Lord, Gunslinger, Samurai, Tactician, Huntress | Powder Keg, Cursed Doubloon, Parlay, Nanite, Flight, Blinding Light, Holy Presence, Bleed, Mesmerize, Honor, Back Strike, Bounty, Blood Power. Nyra damage/healing is companion health, not hero HP. |
| Marvel: Black Panther, Black Widow, Captain Marvel, Doctor Strange, Loki, Scarlet Witch, Spider-Man, Thor | Kinetic Energy, Time Bomb, Cosmic Flare, Bag of Tricks, Illusion, Webbed and shared evasion/prevention; Mjölnir, spells and upgrades have their own hero/card paths. |
| X-Men: Cyclops, Gambit, Iceman, Jean Grey, Psylocke, Rogue, Storm, Wolverine | Support, Dissolution, Disruption, Phoenix Burn, Wind Shear, shared Agility/evasion. Manifest die, Freezer, Lightning, Ace cards and related resources remain hero mechanics rather than ordinary token damage. |
| Outcasts/Vanguard: Headless Horseman, Necromancer, Pale Lady, Raveness, Druid, Duelist, Forgemaster, Sun Elf | Wound, Bleed, Regenerate, Charged Gem and named armour; Undead, Moon Shards/Quenched, Nevermore, Footwork and Sun Dial remain hero mechanics. Regenerate's healing is a combined token outcome, not duplicated across its two faces. |
| Singles: Alchemist, Krampus, Mystic Brawler, Santa, Deadpool | Egg Nog, Donut, Strength of the Ocean and potion/token paths; Rejects and card-dependent effects remain separate. |

## Attribution and historical boundaries

- Actual settled damage and prevented damage remain exclusive outcome totals.
  A +3 attack modifier is nominal, not proof of three actual damage. Actual
  mixed mitigation pools are not split arbitrarily or counted twice.
- Damage reduction (Wither, Shame, Decrep-ify) is distinct from prevention
  in the engine. A separate per-token reduction metric is not part of this
  audit, and these amounts are not mislabelled as damage prevented.
- Token effects which alter dice, impose restrictions, grant/remove other
  tokens, or affect later choices do not necessarily produce damage,
  healing or prevention. Existing movement, reason and roll data are
  retained; the audit does not create an exhaustive new timing/effectiveness
  statistic for every non-damage effect.
- Named historical Wind Shear damage (previous patch), Sun Marked healing,
  Nanite detonation and Terrorize can be recovered on read. Unlabelled
  historical mitigation or attack modifiers cannot be reconstructed.
  Older named partial totals remain visible. Changed metric rates use
  only new audited games and matching numerator, including zero-activity
  covered games. The two existing optional v1 packets and data schemas
  remain unchanged.
- The marker is initialised only in new tracked non-Test games. A resumed
  prior save retains its initial tracking capability, even if improved
  label attribution is available at settlement.

## Verification

Use `node --test tests/*.test.cjs`, offline manifest verification and the
Manager's `npm test`. The focused fixtures exercise device-independent
engine actions and settlement, repeated Skyward, Cloudy!, Force Field in
four contexts, mixed mitigation, capped prevention, status and card
attribution, dynamic modifiers, known upkeep sources, historical packet
projection, covered rates/CSV, mobile-route rendering and backup/Drive
round-trips. Live Android/Windows PWA testing is still required for the
user's exact device state.

## Follow-up — 0.53.126 / Manager 1.0.22

The separate damage reduction metric identified above is now implemented
for Wither, Shame and Decrep-ify. The dedicated optional packet records
actual capped reduction at settlement, independently of prevention;
combined capped effects remain pooled when attribution is ambiguous.
The Manager projects the same ledger from beneficiary and affected
attacker perspectives with its own coverage. Historic results remain
unchanged.
