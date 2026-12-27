# Little Kingdoms

A strategy game about out-guessing rivals on a bright cartoon island. Open `index.html` in a browser. There is no build step.

## A round

1. **Plan in secret.** You get 3 orders (more as you grow) and no time limit: attack, guard, scout, raise a decoy, or take your cards back. Recruiting only costs gold. Gold arrives by itself.
2. **Go.** Every kingdom's orders happen at the same time. Then the next round starts.

You win by taking every rival castle, or by ruling two thirds of the lands for 3 rounds. If your castle falls, you lose.

## Out-guessing

- An attack or a guard can be led by a card. Knights beat riders, riders beat archers, archers beat knights. Beating their card doubles your strength.
- Everyone has two of each card. Used cards are public, and come back when all are gone or when you spend an order. A guard nobody attacks keeps its card.
- You only see roughly how big a rival army looks. A scout shows the real army and its secret orders. A decoy makes a land look stronger.
- Rivals plan before you do, using only what they could see. They remember which cards you favor.

## Kingdoms

Six kingdoms, each with its own power and three upgrades: Shadow Foxes, Stone Bears, Storm Riders, Golden Guild, Thistle Folk and Moon Owls. Battle points (10, 15 or 20) buy starting strengths. Rivals get the same number.

## Files

- `js/rules.js`: all the rules and the rivals' thinking. No page code, so it runs in Node.
- `js/art.js`: the drawings. `js/app.js`: the page. `css/styles.css`: the look.
- `tools/simulate.js`: plays whole matches to check difficulty.
  `node tools/simulate.js [games] [smart|blind|stubborn|rush] [rivals] [level] [size] [kingdom] [points]`
