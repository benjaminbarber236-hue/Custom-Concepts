# Hearthlands

A turn-based strategy game for one player against one to three computer clans. Plain HTML, CSS and JavaScript, no build step. Open `index.html` in a browser.

What it borrows from each game:

- **Polytopia:** a small hex island under clouds, clans with perks, villages to capture, ruins to find, a tech list.
- **Catan:** dice decide which numbered land pays out, resources build towns and cities, 7 brings raiders, trade with the bank or rivals.
- **Risk:** troops arrive each turn, battles are 3 dice against 2, holding a whole region pays extra.
- **Hay Day:** plant and harvest plots, keep hens and cows, cook, and fill orders for coins that buy tech.

First to 15, 20 or 25 points wins.

| File | What's in it |
|---|---|
| `js/rules.js` | All the rules and the computer players. Costs, tech and prices are tables at the top. |
| `js/art.js` | Every drawing, as SVG. |
| `js/app.js` | The screen, taps, saving (this browser only) and undo. |
| `tools/simulate.js` | Plays whole games computer against computer to check balance: `node tools/simulate.js 50` |
