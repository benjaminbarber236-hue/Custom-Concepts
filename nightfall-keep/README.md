# Nightfall Keep

A build-and-defend game. Open `index.html` in a browser. There is no build step.

- **By day** (no timer): place farms, mines, houses, walls and towers, and train knights, archers, riders and catapults. Signs on the beaches show who lands tonight, and red dots show the way they will walk.
- **By night** (live): tap a squad, then tap where it should go. Princess Aurelia is a hero you command the same way; if she is knocked out she returns in the morning. Fire rain and the war horn recharge.
- Walls change the monsters' way. Hills give towers more range. Dark soil doubles farms. Mines only fit on gold rocks.
- Battle points (10, 15 or 20) set each soldier type's strength, defense and shield, range or speed.
- After nights 2, 5, 8 and 11 you pick one of three bonuses. Survive every night to win, or keep going.
- If the castle falls, you can try the same night again.

`js/rules.js` holds all rules (runs in Node), `js/art.js` the drawings, `js/app.js` the page.
`node tools/simulate.js [games] [smart|idle|towers|men|greedy|nowalls|nopowers|still] [size] [level] [points]` checks difficulty.
