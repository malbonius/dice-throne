# Dice Throne Offline — Playtest 0.53.154

Play both sides of a Dice Throne match with 45 heroes. The game runs offline after its first successful cache setup, autosaves the current match and can play linked fixtures from Dice Throne Tournament Manager 1.0.

## Play or update

- **Locally:** Run `python -m http.server 8000 --directory docs` from the repository root and open [http://localhost:8000/](http://localhost:8000/).
- **GitHub Pages:** Publish `main` from `/docs` and open the HTTPS game URL. In **Match setup**, choose both heroes and select **Set up initiative**.
- **Install:** Use **Install app** in a supported Android or Windows browser. Wait for **Ready for offline play** before disconnecting.
- **Update:** Extract the changed-files patch over the repository root for the specified baseline. Close existing game windows so the new offline version can activate. Reopen the same URL with the same browser profile to resume the saved match.

## Latest update — 0.53.154 (Token viewer and roll priority)

Apply over 0.53.153.

- Open token details on mobile or desktop to see the current amount and
  stack limit. Desktop hover shows those values with the effect text.
  Shared stacks and upgraded limits use the current match state.
- Give Blind and Blinding Light their own die-roll prompt after any
  response to the offensive ability announcement. Once the token die is
  rolled, the active player can modify it first.
- Show the active player's dice-modification priority after other token
  rolls, including defensive Flight and Evasive.

## Previous releases

<!-- Release-note maintenance: keep only the current release in full above; move previous release notes into this table as concise summaries. -->

| Version | Summary |
|---|---|
| 0.53.153 | Fixed a freeze after lethal spell damage and restored result capture for those matches. |
| 0.53.152 | Repaired stale offline manifest hashes and added checks for each published patch. |
| 0.53.151 | Added a numbered Spirit picker with a damage preview for Treant’s Overgrowth. |
| 0.53.150 | Fitted both sides of every hero leaflet within the viewer height and width, including on touchscreens. |
| 0.53.149 | Added passive and defensive effect text to desktop board panels and showed Passivation’s effect in the desktop Lab. |
| 0.53.148 | Added desktop passive and defensive panels, dice requirements for ability pickers, and disabled Spellbound targets. |
| 0.53.147 | Used the board layout for desktop ability pickers and grouped potion choices by ability. |
| 0.53.146 | Recorded actual healing, best healing in one turn and more opponent token grants for Tournament Manager achievements. |
| 0.53.145 | Made dedicated activation screens cancellable until the first confirmed choice or roll. |
| 0.53.144 | Moved Subversion! to the hand viewer and added peak damage tracking. |
| 0.53.143 | Moved Cyclops’s Leadership count to the permanent token area and added current CP to the hand header. |
| 0.53.142 | Added a Book of Vishanti shortcut with its prepared Spell count and put Nyra’s icon on her all-damage button. |
| 0.53.141 | Read both sides of the mobile and tablet ability list down each column, keeping Shadow Thief’s straights together. |
| 0.53.140 | Stacked Available Effects in narrow layouts and kept the Blind die tray visible through the roll and responses. |
| 0.53.139 | Grouped Forgemaster’s armour choices by piece, with live totals and a Double both shortcut. |
| 0.53.138 | Added a live preview of Huntress and Nyra’s damage shares before spending Nyra’s Bond. |
| 0.53.137 | Corrected the Time Bomb threshold to two Widow symbols for both versions of Sabotage. |
| 0.53.136 | Grouped Time Bomb icons by countdown and used the yellow badge for quantity. |
| 0.53.135 | Added full match-and-log downloads and removed countdown values from Time Bomb badges. |
| 0.53.134 | Added named offensive CP and exact offensive source attribution, plus optional defence prevention frequency. |
| 0.53.133 | Added optional final effective card-roll faces and modifier counts; fixed staged card-reroll attribution. |
| 0.53.132 | Fixed deferred and immediately resolved transfer receipt attribution; audited shared removal/transfer cards and Cleanse across statuses. |
| 0.53.131 | Batched Scarlet Witch Jinx II Crown rerolls in the original tray; base Jinx limit, response windows and legacy queue recovery preserved. |
| 0.53.130 | Kept the full dice pool visible for Cursed Pirate Ransom; rerolled the selected die directly with legacy save recovery. |
| 0.53.129 | Responsive hero names and independent desktop ability columns with compact tablet/mobile layout. |
| 0.53.128 | Added defence-specific outcome telemetry by ability, upgrade and board form, including settled return damage and prevention, with Manager 1.0.25. |
| 0.53.127 | Added separate board-form activity, transformations, exposure, ability usage and outcome telemetry for Cursed Pirate, Pale Lady, Jean Grey and Druid. |
| 0.53.126 | Added separately covered Wither, Shame and Decrep-ify actual damage reduction with capped mixed pools and optional v1 telemetry. |
| 0.53.125 | Audited token damage, healing, prevention, nominal modifiers, spending and secondary outcomes; corrected Sun Marked, Nanite and Terrorize labels, added coverage and regression tests. |
| 0.53.124 | Corrected Wind Shear isolated damage and named nominal/actual prevention, with explicit coverage for new tracked matches. |
| 0.53.123 | Combined Forgemaster armour activation and Masterwork doubling into one choice; named material-specific nominal and settled outcomes and preserved old coverage. |
| 0.53.122 | Sorted Rejects by location, offered eligible cards and CP costs before resolution, and fixed January defensive Squishy/Regift! timing. |
| 0.53.121 | Ordered offensive abilities by physical board panel, kept variants and upgrade extras together, and added responsive desktop left/right layouts with the Ultimate below. |
| 0.53.120 | Improved board fit and zoom for Rogue, Gunslinger, both Cursed Pirate forms and Alchemist without changing artwork or ability crops. |
| 0.53.119 | Added optional reason-specific token-removal telemetry (spends, resolution/expiry, self/opponent removals, transfers, cancellations, conversions and unclassified decreases); paired with Manager 1.0.17. |
| 0.53.118 | Phase 5 source and mechanic telemetry for new non-Test games: status/resource activity, confirmed spends and source-aware damage, healing and prevention; paired with Manager 1.0.15. |
| 0.53.117 | Counted failed declarations that lose eligibility, are replaced or abandoned; avoided duplicate announcements and retained Blind/Blinding Light failure handling. |
| 0.53.116 | Phase 4 detailed dice, damage, card and CP events, with optional Bridge v1 event packets and full result-file export; paired with Manager 1.0.14. |
| 0.53.115 | Added optional match telemetry for health/CP changes, damage, health history, abilities, cards and natural dice in new non-Test games; paired with Manager 1.0.13. |
| 0.53.114 | Corrected Mesmerize’s single-die display and token reference when interrupting a Bleed roll. |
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

## Release checklist

1. Update the version in `docs/app.js`, `docs/index.html` and
   `docs/service-worker.js`. After the final runtime edit, run
   `node tools/build-offline-manifest.cjs` to regenerate the manifest.
2. Build the patch from the repository root with the command below. Supply a
   separate, complete copy of the release the patch will be applied to, and
   list the files to include. Add any other changed files to the example
   file list. For a cumulative patch, run the check against every supported
   baseline, using a distinct output path for each verification run.

   ```sh
   python tools/build-release-patch.py ../previous-release ../release-patch.zip README.md SYSTEM.md docs/app.js docs/index.html docs/service-worker.js tests/architecture.test.cjs
   ```

   The builder checks the manifest, applies the ZIP to a temporary copy of
   the baseline, compares its published files with the release checkout and
   runs the assembled release's tests. It writes the output ZIP after all
   checks pass.
3. Before publishing, verify a fresh browser install and an update from the
   previous release on a local server. On the upgrade path, reopen after the
   update is prepared. In both paths, confirm that the page and **Ready for
   offline play** show the new version, then reload offline.
