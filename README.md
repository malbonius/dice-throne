# Dice Throne Offline — Playtest 0.53.59

Play both sides of a Dice Throne match with 45 heroes. The game runs offline after its first successful cache setup, autosaves the current match and can play linked fixtures from Dice Throne Tournament Manager 1.0.

## Play or update

- **Locally:** Run `python -m http.server 8000 --directory docs` from the repository root and open [http://localhost:8000/](http://localhost:8000/).
- **GitHub Pages:** Publish `main` from `/docs` and open the HTTPS game URL. In **Match setup**, choose both heroes and select **Set up initiative**.
- **Install:** Use **Install app** in a supported Android or Windows browser. Wait for **Ready for offline play** before disconnecting.
- **Update:** Extract the changed-files patch over the repository root for the specified baseline. Close existing game windows so the new offline version can activate. Reopen the same URL with the same browser profile to resume the saved match.

## Latest update — 0.53.59

Each hero’s **Available effects** heading flags new effects and changes to existing choices. Open that hero’s panel to clear their badges. Choices tied to the current decision still have their own reminders. This patch applies over 0.53.58.

## Previous releases

| Version | Summary |
|---|---|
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
