# Nightfall Keep

A build-and-defend game. Open `index.html` in a browser. There is no build step.

- **By day** (no timer): place farms, mines, houses, walls and towers, and train knights, archers, riders and catapults. Signs on the beaches show who lands tonight, and red dots show the way they will walk.
- **By night** (live): tap a squad, then tap where it should go. Your princess is a hero you command the same way; if she is knocked out she returns in the morning. Fire rain and the war horn recharge.
- Walls change the monsters' way. Hills give towers more range. Dark soil doubles farms. Mines only fit on gold rocks.
- Battle points (10, 15 or 20) set each soldier type's strength, defense and shield, range or speed.
- **Customize**: pick one of three princesses, her gown and hair colors and her magic (stars, frost, healing); the army color; a weapon for each soldier type (sword or axe, bow or crossbow, lance or sword, stones or fire pots); and the castle.
- Towers have two different final upgrades: giant crossbow or fire arrows, huge boulders or quick stones, deep freeze or lightning.
- After nights 2, 5, 8 and 11 you pick one of three bonuses. Survive every night to win, or keep going.
- If the castle falls, you can try the same night again.

`js/rules.js` holds all rules (runs in Node), `js/art.js` loads, colors and draws the pictures in `img/`, `js/atlas.js` says where each one sits, `js/app.js` is the page.
The princess portraits (`img/face*`) were painted with an AI image model (DreamShaper XL Lightning, OpenRAIL++ license). The other pictures were rendered in 3D. People are built from the MakeHuman base mesh, clothes and hair (CC0).
`node tools/simulate.js [games] [smart|idle|towers|men|greedy|nowalls|nopowers|still] [size] [level] [points] [weapons] [tower form]` checks difficulty.
