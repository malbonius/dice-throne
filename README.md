# Dice Throne Offline — Playtest 0.53.122

Play both sides of a Dice Throne match with 45 heroes. The game runs offline after its first successful cache setup, autosaves the current match and can play linked fixtures from Dice Throne Tournament Manager 1.0.

## Play or update

- **Locally:** Run `python -m http.server 8000 --directory docs` from the repository root and open [http://localhost:8000/](http://localhost:8000/).
- **GitHub Pages:** Publish `main` from `/docs` and open the HTTPS game URL. In **Match setup**, choose both heroes and select **Set up initiative**.
- **Install:** Use **Install app** in a supported Android or Windows browser. Wait for **Ready for offline play** before disconnecting.
- **Update:** Extract the changed-files patch over the repository root for the specified baseline. Close existing game windows so the new offline version can activate. Reopen the same URL with the same browser profile to resume the saved match.

## Latest update — 0.53.122 (Krampus Reject activation)

Apply over 0.53.121. The Reject deck lists in-play cards first, then the
draw pile and then discarded Rejects, alphabetically within each location.
The Reject activation screen offers eligible associated cards with their
CP costs directly before resolution. Regift! may be played before or after
Sproingy’s Surprise! while Sproingy is still activating; the Resolve button
states whether the Reject will be kept or discarded. January-rules Squishy
activations now permit their owner's Regift! without reopening general
non-active-player actions. Insufficient CP is shown if Regift! is held.
Existing saves, result telemetry and sync are unchanged.

## 0.53.121 (offensive ability layout)

Apply over 0.53.120. The Offensive Roll Phase now orders abilities by their
printed board panels: left side in row order, right side in column order,
and Ultimate last. Small/large variants and upgrade extras stay together.
Wide desktops show both two-by-two sides with the Ultimate centred below;
narrower desktops use two side-by-side lists and phones use separated
single-column sections. Passive and defensive panels do not become offence
buttons. Only display order changes; ability actions retain their original
engine indices, and gameplay, saves, telemetry and integration are unchanged.

## 0.53.120 (board viewer fit)

Apply over 0.53.119. Rogue, Gunslinger and both Cursed Pirate forms now fill
the board viewer without the excess transparent margins. Alchemist's
unnecessary top margin is also removed. Fit and zoom use the visible board
bounds; original board scans, ability crops and other reference images are
unchanged. No gameplay, statistics, save format or integration changes.

## 0.53.119 (reason-specific token removals)

Apply over 0.53.118 after Tournament Manager 1.0.17. Newly started
non-Test games record a separate optional removal packet: confirmed token
spends, natural resolution, natural expiry, deliberate self/opponent
removals and their source, successful transfers, cancelled inflictions,
conversions and unclassified decreases. Phase 5 Shared removals remains
in the original data for compatibility. No gameplay or rule changes are
intended; existing saves and results retain their previous coverage.

## 0.53.118 (Phase 5)

- Apply the changed-files patch over 0.53.117 after updating Tournament Manager
  to 1.0.15. Start a fresh game for full Phase 5 coverage.
- New optional mechanic packet tracks observed token/resource balances, explicit
  shared grants/removals, confirmed spends, known inflicted tokens and audited
  outcomes. Actual Health restored and settlement damage/prevention are grouped
  by source; mixed attribution stays mixed. Nominal bonuses are separate.
- Older saves and results retain their existing data. No gameplay rule, save
  schema or link protocol change; long results still use existing result-file
  transfer. Test-mode results exclude telemetry.

## 0.53.117

- Correct failed-ability telemetry: a declared ability which loses eligibility
  before resolution, is replaced with a different declaration, or is abandoned
  now counts as failed. Reopening the announcement screen while the same
  ability remains eligible is not a second logical declaration.
- Blind and Blinding Light failures still count once; activated abilities
  whose damage is prevented count as activated, not failed.
- Apply this changed-files patch over 0.53.116. Tournament Manager 1.0.14 remains
  compatible; no result schema, rules or storage changes. Older recorded results
  cannot be reliably reconstructed, but compatible saves in progress retain
  their existing summary and recover any still-pending announcement.

## 0.53.116

- Phase 4 detailed event collection: ordered natural dice, reactive rerolls and non-random changes; source-aware damage settlement, special card movements and CP costs.
- The optional event packet extends Bridge v1 without changing the existing result, storage or backup schema. For large records, download the full result JSON and import in Tournament Manager 1.0.14 under Settings → Transfers and CSV exports → Import Offline game result.
- Apply this changed-files patch over 0.53.115. Update the Manager first. Old in-progress matches retain the summary statistics they were already collecting; newly started non-test games acquire event detail.

## 0.53.115

- Optional detailed statistics for newly started non-Test games, paired with Tournament Manager 1.0.13.
- Actual health and CP changes, resolved damage categories, health progression, ability and standard card usage, offensive and initial defensive natural dice. Legacy saves and result packets remain valid.
- Apply this changed-files patch over 0.53.114. Update Tournament Manager first; do not clear saved data.

## 0.53.114

- Mesmerize shows a single die and the correct token reference when interrupting a Bleed roll.

Apply this patch over 0.53.113.

## Previous releases

| Version | Summary |
|---|---|
| 0.53.113 | Added Krampus’s permanent Reject count and Treant’s Spirit discard previews. |
| 0.53.112 | Added previews of alternate hero boards and forms. |
| 0.53.111 | Made Support rerolls optional for the chosen opponent. |
| 0.53.110 | Added Artificer’s Scrap Collector II reference to the upkeep roll screens. |
| 0.53.109 | Placed Krampus’s Resolve Reject effect button below the card image. |
| 0.53.108 | Fixed Wolverine’s Vengeful lock and added a clear way to continue at the token stack limit. |
| 0.53.107 | Moved token icons above long button labels when space is tight. |
| 0.53.106 | Grouped effects with several legal prices in a shared number picker. |
| 0.53.105 | Added live previews to quantity pickers, including Treant’s Spirit selection and Alchemist’s Potion removal. |
| 0.53.104 | Fixed Black Widow’s Sabotage reroll with four or more upgrades in play. |
| 0.53.103 | Centred Paladin’s 1 and 2 die faces and restored the full Sword on 1. |
| 0.53.102 | Moved Santa’s 2 left and reduced the size of the axes on 2 and 3 and the star on 6. |
| 0.53.101 | Centred Wolverine’s 2, 3, 4 and 6 and Santa’s 3. Kept Blind visible during responses and enabled Quick Footwork! on Guard Break rolls. |
| 0.53.100 | Showed Manifest Die artwork during Psylocke’s Construct! reroll and in Test Mode. |
| 0.53.99 | Centred Black Panther’s 2 die face and restored the full Slash symbol. |
| 0.53.98 | Added round icons from Duelist’s leaflet for all five Footwork positions. |
| 0.53.97 | Pinned Footwork, aligned Krampus’s first three die faces, rounded Coal and updated Alchemist’s Potion and Lab displays. |
| 0.53.96 | Added equipped Armour icons to Forgemaster’s choices and moved attached tokens below permanent displays. |
| 0.53.95 | Removed Ore icons from View buttons and reserved space for the New label above dice. |
| 0.53.94 | Enlarged Forgemaster’s anvil and fixed mobile toolbar clearance and card fit. |
| 0.53.93 | Added transparent leaflet Ore icons to the Forge and Ore buttons. |
| 0.53.92 | Added compact Bone Armor! selections and pinned Forgemaster’s Ore counts. |
| 0.53.91 | Centred Duelist’s 1, 2 and 6 and enlarged Raveness’s 6. |
| 0.53.90 | Pinned Corpses and Nevermore, rounded Feather, aligned two die faces and removed the duplicate Shape Shift menu. |
| 0.53.89 | Kept single-choice Available Effects headings for the Outcasts, Vanguard and Singles. |
| 0.53.88 | Aligned Forgemaster’s 1 face and removed Ore previews without a playable action. |
| 0.53.87 | Gave Phoenix Burn its own icon on buttons and token references. |
| 0.53.86 | Added Battle Plan costs, updated Cyclops’s January timing and showed Storm’s Charged Effect on the Lightning decision. |
| 0.53.85 | Restored Skyward’s paid reroll in the January 2027 dice response window. |
| 0.53.84 | Added active form portraits for Jean Grey, Pale Lady, Cursed Pirate and Druid. Moved Iceman’s mobile Freezer to the left. |
| 0.53.83 | Added the Freezer to Iceman’s mobile token drawer and showed the printed card effects on Wolverine’s Recovery rolls. |
| 0.53.82 | Expanded Action log coverage for token spends, damage totals and Dark Phoenix. Added **Show earlier actions** to read the whole match log. |
| 0.53.81 | Matched Gambit’s charge choices to Hero Details order, showed his Ace effects on rolls and allowed Iceman to convert Frostbite’s transferred shards before spending Glide. |
| 0.53.80 | Showed Black Widow’s Subversion! upgrade count and retained Thor’s Mjölnir heading for a single discard choice. |
| 0.53.79 | Closed ordinary card and token actions during the January Roll Phase conclusion and retained specific timings such as Head Bash! and Combo. |
| 0.53.78 | Showed each Time Bomb countdown, clarified Agility roll text, simplified Mjölnir’s discard list and opened desktop Hero details by default. |
| 0.53.77 | Removed the extra Poison icon from Delayed Poison choices. |
| 0.53.76 | Confined the incoming damage strip to the match area. |
| 0.53.75 | Added a live incoming damage strip, including defence and prevention updates and player order for simultaneous damage. |
| 0.53.74 | Put both players in seat order for rolls and effect choices and restored Gunslinger’s Reload in Upkeep. |
| 0.53.73 | Grouped status-effect choices by hero and added a removal preview to What Status Effects? |
| 0.53.72 | Grouped Bag of Tricks into one stack, listed Spellbound abilities in Hero Details, standardised desktop roll sizing and clarified self-targeting. |
| 0.53.71 | Added the Rejects draw button and full Reject deck viewer to Krampus’s Hero Details. |
| 0.53.70 | Added optional hero card backs in Match setup and dedicated backs for Loki’s Illusions and Krampus’s Rejects. |
| 0.53.69 | Refined Available Effects, Premonition, Spellbound, Time Bomb and other hero roll screens. |
| 0.53.68 | Moved more Attack Modifiers before targeting, restored Sneak Attack and Heart Ace dice responses, and fixed two defence cut-offs. |
| 0.53.67 | Added ordering choices for simultaneous Upkeep and end-of-turn effects and for post-damage removal rolls. |
| 0.53.66 | Moved the audited self-effects and Attack Modifiers before targeting, and corrected Elude!, Devise and Sun Marked. |
| 0.53.65 | Moved Walk the Plank’s target effects and enabled both uses of transferred Grim Pursuit. |
| 0.53.64 | Added the Income window at 15 CP and same-face choices for So Wild! and Twice as Wild!. |
| 0.53.63 | Corrected Retribution after full avoidance, Shame at activation and Druid’s Shape Shift timing. |
| 0.53.62 | Corrected Powder Keg explosions, Stun and Ultimate lockouts, and Undead removal timing. |
| 0.53.61 | Combined ordinary Upkeep damage and moved Wound and Phoenix Burn removal rolls after damage. |
| 0.53.60 | Added January 2027 action priority, response prompts and deck exhaustion rules for new matches. |
| 0.53.59 | Added new and changed badges to each hero’s Available effects panel. |
| 0.53.58 | Grouped effects by hero and purpose, with quantity pickers and expandable target lists. |
| 0.53.57 | Protected autosaves and tournament result handovers with a single active game window. |
| 0.53.53–0.53.56 | Verified offline cache, smaller artwork downloads, retry recovery and legacy clean-up. |
| 0.53.49–0.53.52 | Linked tournament fixtures and results, with configurable starting health and match statistics. |
| 0.53.33–0.53.48 | Test mode, dice and token flows, and hero-specific interface refinements. |
| 0.53.0–0.53.32 | Match interface and timing refinements, including one effects panel for each hero. |
| Earlier builds | Core match engine, 45-hero roster and modular hero rules. |

## Test mode and development

Use **Test mode** to set Health, CP and dice, play cards from the draw or discard pile, or set up an offensive ability. The game checks legal choices and autosaves the match as usual.

Run `node --test tests/*.test.cjs` from the repository root. See [SYSTEM.md](SYSTEM.md) for detailed release notes, rules and implementation history.
