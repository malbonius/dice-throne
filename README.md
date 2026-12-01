# Dice Throne Offline Engine

**Playtest 0.53.54 — lossless artwork externalisation (awaiting device acceptance)**

Predecessor 0.53.53 installed successfully on the user’s device; wider acceptance checks not explicitly reported. Recovered architecture/UI suite, 15 offline worker/status tests and three artwork tests passed. See SYSTEM.md for scope and limitations.

An offline Dice Throne engine for playing and testing two-hero matches. Play both sides in a browser or install the game as a web app on supported Windows and Android browsers. The roster includes 45 heroes from Season One Rerolled, Season Two, Outcasts, Vanguard, Marvel, X-Men and Singles.

## Play locally

From the repository root, start a local server for the `docs` folder.

```sh
python -m http.server 8000 --directory docs
```

Open [http://localhost:8000/](http://localhost:8000/), choose both heroes in **Match setup** and select **Set up initiative**. Wait for **Ready for offline play** before disconnecting. If your browser offers **Install app**, you can install from an HTTPS deployment or localhost. The game saves your current match automatically. Open the same address with the same browser profile to resume it after an update.

## What changed in 0.53.54

- Externalised all 1,373 original WebP images into `docs/art/<group>/<slot>.webp`. The 47 existing `art-*.js` scripts now contain only relative image URLs (52,550 bytes combined), preserving every artwork lookup, including alternate boards, dice, cards, tokens and special references. No recompression, resizing, hero module or gameplay changes. The original bundle filenames remain as lightweight catalogues, so no manual file deletion is necessary.
- The complete 1,528-resource verified cache is 176,629,164 bytes (168.45 MiB), down from 234,364,795 bytes (223.50 MiB). Browsers load/decode individual images when requested, not all Base64 strings at startup. All images are still cached for offline use.
- The service worker can migrate original artwork directly from the exact 0.53.53 verified cache: hold one old bundle at a time, decode each image and check its byte length and SHA-256 before storing it. Missing or changed images fall back to verified sequential network fetches. Old assets remain available until natural activation. Progress broadcasts every ten resources (plus first/last) to reduce overhead. For a complete matching old cache, the 1,373 images can be reused locally and only 49 changed listed resources (359,427 bytes), plus the worker itself and ordinary browser requests, need downloading. A fresh install still downloads all 1,528 resources; the one-time conversion can temporarily require about 389 MiB of cached contents before overhead. Browser eviction and installation time are not controlled by the app.
- **Deploy:** overlay the complete incremental ZIP onto the 0.53.53 repository root (or generate the identical ZIP with the optional local builder). Publish all files together using Git/GitHub Desktop; there are more than 1,400 changed/new files, which is not suitable for a single browser upload. Keep the existing `docs` folder and never overwrite an old bundle with a small catalogue without also publishing its matching images. The updated `.gitattributes` preserves exact deployed bytes; do not normalise or resave unchanged runtime files.
- **Upgrade:** finish active gameplay, open the deployed application online, allow the new update to finish preparing, then close all game windows/tabs and reopen. Check both the header and offline-ready indicator say 0.53.54. Test all image categories, offline gameplay and manager integration. Do not clear storage to force activation. 0.53.53 remains available while the new cache stages, subject to browser eviction.
- Development: retain existing artwork URL paths, update the explicit manifest path list for new images, and run `node tools/build-offline-manifest.cjs` followed by `node tools/build-offline-manifest.cjs --check`. Run `node --test tests/offline-worker.test.cjs tests/offline-ui.test.cjs tests/artwork.test.cjs` and the recovered architecture test. The original hashes in `tools/artwork-migration-source.json` are frozen migration evidence; update relevant tests when intentionally changing artwork. These are source-level and simulated-worker checks, not real-device measurements.

## What changed in 0.53.53

- Content-hashed shared cache, sequential preparation, retry/status and version-aware offline readiness; staged activation preserves the working release. User confirmed successful installation.

## What changed in 0.53.50

- Paired with Tournament Manager 0.8.1. Newly started games capture the actual outcome, initiative winner, both health/CP values, turn counter, completion time, promos and persistent Test-mode usage after the engine finishes. The separate local outbox survives reloads and new games. Send a linked or standalone result for review; a receipt clears it only after successful manager recording. Pending results can also be explicitly discarded. No gameplay-rule change.
- Standalone imports default to casual; rated imports require explicit selection and no Test-mode use. Mirror games and games started before tracking was introduced need manual handling. Duration and ultimate counts remain unrecorded. Both apps must be cached for offline transfer; device acceptance is required.

## What changed in 0.53.49

- Integration foundation: linked fixture launch, normal initiative, actual starter capture and return navigation (accepted).

## What changed in 0.53.48

- Duelist’s backward Reposition options show the Guard Break icon and **Gain 1 Guard Break** alongside their Footwork benefit.

## What changed in 0.53.47

- Yo Ho! shows its printed card effect before and after the optional roll.

## What changed in 0.53.46

- Holy Attack and Holy Attack II, Light the Fuse, Thar She Blows, Conflicted, Sunder, Strike and Armored Up show separate Small Straight and Large Straight ability tiles with their own requirements and effects.

## What changed in 0.53.45

- Santa’s Cheer and Egg Nog artwork is displayed as circular tokens with transparent surrounds.

## What changed in 0.53.44

- Sun Elf’s Sun Dial opens in the token viewer. The mobile token strip shows its value, including zero.
- Alchemist’s ability panels show the attached Potion icons. Hero details names the ability each Potion is attached to.
- White Elephant Gift! can randomly pick the opponent’s hand guess.
- Deadpool’s Donut icon has a transparent surround. The roll shows how much healing will apply at the end of Upkeep. Do You Feel Lucky?! uses an illustrated die to choose and confirm the hoped-for number.

## What changed in 0.53.43

- Select the discard count in Hero details to open that player’s discard pile directly.
- Duelist’s movement choices show the destination’s Footwork benefit on each row, ordered from furthest forward to furthest back.
- Forgemaster’s equipped helmets and shields show their tier-specific effects on rollover and in the mobile token viewer.

## What changed in 0.53.42

- Necromancer’s covered abilities show **Unearthed**. The Undead have standard token previews, matching icons on their action buttons and a printed reference on their roll screen.
- Resurrect shows a warning when incoming damage is lethal and confirms when Necromancer returns with 5 Health.
- Raveness’s Nevermore roll lists all six results. Cursed Pirate’s Crow’s Nest! hand examination uses a **View** button for each card.

## What changed in 0.53.41

- Opponent-hand examinations list each card with a **View** button. Psylocke’s Deft Maneuver! opens the examination directly.
- Gambit’s High Stakes shows its printed board effects while choosing, rolling and resolving dice.
- Storm’s Lightning slots and offensive abilities distinguish Charged from Uncharged with filled and outlined icons. The slots in Hero details show each ability’s current Charged Effect.

## What changed in 0.53.40

- Mobile token descriptions are centred. Desktop mouse clicks leave token notes controlled by hover, and keyboard focus can still reveal them.
- Baton Strike II opens the opponent’s revealed hand with one card and a **View** button per row.
- The incoming damage notice shows when Indomitable Will! is ready to prevent a defeat. Once it actually leaves Thor at 1 Health, the match panel and action log confirm that it activated.

## What changed in 0.53.39

- Token details use a fixed icon row above the text. Desktop hover notes keep the token row in place, and Nyra appears inside Huntress’s hero details.
- Cards with choices show their printed effects and options in a separate panel. **Cancel** returns to the hand before the play is committed.

## What changed in 0.53.38

- Card choices use one row per card with a **View** button.
- Crow’s Nest! names the card discarded on a 6.
- Artificer’s bots and Huntress’s Nyra use transparent backgrounds. Bot details show the activation cost and effect. Nyra appears in the token strip with her Health and status in the detail view.

## What changed in 0.53.37

- Defence displays the defender’s dice, or the two dice involved in a Duel.
- Token action buttons show the associated icons. Cards with token recipients use a dedicated chooser, including separate rows for Divine Intervention!’s three choices.

## What changed in 0.53.36

- Token rolls and Showdown go straight from blank dice to the rolled faces and the effect’s Resolve button. This includes Flight, Blinding Light, Bleed, Mesmerize, Reload and Evasive.

## What changed in 0.53.35

- Token rolls show the token’s icon and rules text. The original card or ability reference returns when its roll resumes.
- Tap a token on mobile to see its enlarged icon and rules text.

## Test mode

Tick **Test mode** in the header during a match. Use **Edit Health / CP** beneath either hero’s totals to type a value or step it up and down. Changes apply to the current match and are autosaved.

Use **Play** in the draw or discard pile, or choose the source in the full deck list. The card still needs enough CP, legal timing and valid targets.

Tap a blank dice slot to choose its face before rolling. Use the illustrated picker that also appears when playing **So Wild!**. Empty slots roll randomly. If a card, ability or reroll needs another choice of dice, the picker appears in the current match panel.

After an Offensive Roll Attempt, tap dice to hold or release them. Choose **Edit dice faces** to change rolled values directly, then **Done editing dice** to return to holding. Select any offensive ability in the list to set the dice to a matching roll and announce it. Abilities still need the right dice and any applicable rules conditions, such as a sixth die for Maelstrom. Reloading the app starts with Test mode off.

## What changed in 0.53.32

- Spend Evasive and other eligible tokens from the owning hero’s **Available effects** dropdown. This includes Glide, Combo, attached Potions, and token spends tied to individual abilities. The main prompt still provides the action to resolve or continue.

## What changed in 0.53.31

- When a hero has a choice of defences, choose an ability to see its blank dice and Roll button. You can change your choice before rolling.

## What changed in 0.53.30

- Each defence option shows its own blank dice before you roll, including both of Shadow Thief’s and Spider-Man’s defences.
- Psylocke’s Manifest die has a blank slot beside her first Offensive Roll Attempt and appears there when you roll.

## What changed in 0.53.29

- Samesies! shows one confirmation when several dice have the face being copied.
- Two Dice Cubes automatically freeze both dice when exactly two share the lowest value.

## What changed in 0.53.28

- Select dice directly for Dice Cube ties, Cosmic Ray, Chain Lightning and other roll effects. The Frozen label sits below the highlighted die.
- Iceman’s Glide activates its linked ability without an Accept Roll screen. Required status checks still resolve.

## What changed in 0.53.27

- The most recently rerolled dice display a **New** label, including when they land on the same face.
- Card effect rolls display their printed instructions before the roll and alongside the result. Tap the instructions to open the full card.

## What changed in 0.53.26

- Moon Elf’s base Longbow deals 4, 5 or 7 damage for three, four or five Arrows. The board artwork and in-game ability text show the updated values.

## What changed in 0.53.25

- Extra ability rolls show the printed effects from the hero board or equipped upgrade before rolling, alongside the result, and while choosing dice to change with a card. Select the printed effects to open the board or card viewer.

## What changed in 0.53.24

- Mobile hero panels show all attached token icons and counts. Tap an icon for its ability.
- The installed app uses the Dice Throne logo, with padding for launchers that mask icons.
- Hero drawer reference buttons have dividers. Available effects sit above the match actions and can be used without a separate pass prompt in ordinary play.

## What changed in 0.53.23

- Board buttons show the number of equipped upgrades.
- Hero forms and trackers have their own rows above the tokens in hero details.

## What changed in 0.53.22

- On mobile, tap a hero's status row to see tokens, draw and discard piles, and hero-specific components in a scrollable sheet.
- Open **Board → Upgrades** on mobile or desktop to see equipped cards.

## What changed in 0.53.21

- **Turn summary** shows the phase list. **Damage cheat sheet** shows the damage type chart.

## What changed in 0.53.20

- Open **Player aid** beside **Match setup** for the rulebook's turn summary, quick reference and damage cheat sheet. All three work offline and use the existing zoom controls.

## What changed in 0.53.19

- Phoenix Burn applies damage and prevention before asking for the removal roll.
- Common roll and damage responses use the current screen's hands and effect controls, so the normal resolve button can advance play directly.

## What changed in 0.53.18

- The header displays the transparent Dice Throne logo above the playtest version.

## What changed in 0.53.17

- All 45 hero portraits appear in the character picker, match setup and in-match status boxes, including when playing offline.

## What changed in 0.53.16

- Standalone cards such as Deadpool's Shoot and Iceman's Freezer fit the desktop viewer when opened.
- Time Bomb, Bag of Tricks, Prey, Nevermore, Do You Feel Lucky?!, Naughty or Nice and ability effect rolls show the result in the same tray.

## What changed in 0.53.15

- Card categories start collapsed each time the deck viewer opens.

## What changed in 0.53.14

- Deadpool's Curmudgeon coin control shows the coin artwork on a transparent background.

## What changed in 0.53.13

- Black Widow's Time Bomb artwork matches each token's current countdown.

## What changed in 0.53.12

- Card choices each have a row with the action on the left and an outlined **View** button on the right. The hand and deck viewers use the same preview style.

## What changed in 0.53.11

- The deck viewer labels cards in the draw pile, hand, discard and other tracked locations. Cards with all copies discarded appear together at the end of the list.

## What changed in 0.53.10

- The draw-deck control looks like a plain deck icon and draw count. Hovering or pressing highlights the count.

## What changed in 0.53.9

- Identical cards share a row in the deck viewer, with the number of copies listed beside the card name.

## What changed in 0.53.8

- The hero picker can choose a random hero from the whole roster for either player.
- Select the draw deck in Hero details to browse the hero's card list. Cards are grouped by play timing and type, with a preview for each card.

## What changed in 0.53.7

- Offensive Roll Phase ability requirements use a paler gold to distinguish them from ability names.

## What changed in 0.53.6

- The defence panel shows the printed text and symbols from the relevant board or equipped upgrade scan.
- The defence Roll button uses the original yellow fill and dark text.

## What changed in 0.53.5

- Each hand button shows the total cards and how many are playable at the current timing window. Both hands can still be opened to inspect cards.
- The hero picker shows the complexity rating from each hero’s leaflet on a scale of 1 to 6.
- Ability names use the same gold in roll and choice screens. The defence reference lists the current effects and dice count before rolling and while editing or responding to the result.

## What changed in 0.53.4

- Pending cards are excluded from reshuffles only in their owner's deck. This fixes draws during another hero's card roll and draws granted by Cyclops's Support.
- Deadpool's **…Dealt It!** checks the owner of the pending **He Who Smelt It…** roll.

## What changed in 0.53.3

- Shadow Thief’s **Wild Shadow!** now changes the selected dice correctly. Barbarian’s **Concuss!** is resolved by his own card rules.

## What changed in 0.53.2

- The mobile Match setup selector now fills the panel, with equal space for both hero controls.

## What changed in 0.53.1

- Tap the dice on the tray and confirm to reroll them. This also covers the second reroll for **Try, Try Again!** and the ability and defence rerolls that previously used tick boxes.
- Offensive ability cards show the roll requirement once in yellow, followed by the effect in white.

## What changed in 0.53.0

- **Match view** shows both heroes’ Health, CP and status summaries alongside the current decision. Both hands are within reach, and the interface indicates who can act.
- **Dice** appear in the tray as soon as you roll for offence or defence. When a card lets you change a die, you can preview eligible faces directly on the tray and confirm your choice.
- **Rules and artwork** are easier to consult during play. Offensive abilities list their roll requirements, card selections can preview the artwork, and token choices show their icons.
- **Hero controls** include a two-step Alchemist potion picker with leaflet descriptions and eligible slots. Deadpool’s Curmudgeon toggle is available with Shoot closed.

The 0.52.0 architecture release introduced shared modules for turn flow, dice ownership and damage. [SYSTEM.md](SYSTEM.md) records the architecture and match interface changes in detail.

## Development

Run the regression suite from the repository root.

```sh
node tests/architecture.test.cjs
```

Pass the path to an original 0.51.1 `docs` folder as the first argument to repeat the baseline comparisons across all 45 heroes.


## Integration 0.8.2 / game 0.53.51

User accepted all 0.8.1 tests. After receipt, suggest next eligible game in series or fixture in current round; combined launch carries optional validated ackResultId, handled before new game setup. Revalidate target against latest database before launch. Other fixture selection, round generation and advancement use existing screens and remain explicit. No schema or gameplay rules changes. 176 manager tests and game architecture suite passed; browser acceptance pending.


## Integration 0.8.3 / game 0.53.52

Install with Dice Throne Offline 0.53.52. Linked matches accept known starting health of 1–60 per character (including asymmetric values). Configure standalone matches as before, or use the Custom starting health section of an unplayed, editable tournament fixture; it applies to every game of the series. Unknown or above-60 health remains manual. The existing 60-health healing ceiling and normal initiative roll are unchanged. Predetermined first-game starters still require manual recording or clearing the predetermined starter.

New games track ultimate activations once at first actual ability resolution, after Blind succeeds if applicable. Announcements and failed abilities do not count. Elapsed duration is measured from the end of initiative until completed-result capture, rounded to the nearest whole minute; includes pauses and time away. These statistics, actual initial health and existing result metadata transfer through optional v1 fields. Older results and ongoing games without tracking retain unknown values; zero is distinct from unknown. Existing records, CSV and statistics use the same fields, with no schema migration. Manager service worker refreshes HTTP-cache entries during installation.

Original release verification: 181 manager tests passed; the game architecture and UI simulation suite passed, including ultimate activation for all 45 characters and 30,932 baseline comparisons (3,254 transitions), as recorded in the supplied release documentation. The user subsequently confirmed both installed versions had been tested and accepted.
