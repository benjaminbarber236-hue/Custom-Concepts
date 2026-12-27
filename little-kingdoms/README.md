# Little Kingdoms

A strategy game on two bright cartoon islands. Open `index.html` in a browser. There is no build step.

## Before a match

Battle points (10, 15 or 20) design your kingdom. Each soldier type has its own strengths: strength, defense, and shields (knights), range (archers, catapults) or speed (riders). Points also buy resources and a better start. Rivals get the same number and favor one soldier type.

## A round

1. **Train.** Pick how many of each soldier you want, at your castle or at a training ground. Gold arrives by itself.
2. **Plan in secret.** You get 3 orders (more as you grow) and no time limit: attack or move, dig in, scout, or raise a decoy.
3. **Go.** Every kingdom moves at the same time.

You win when every rival castle has fallen. If your castle falls, you lose.

## Battles

- Knights beat riders, riders beat archers, archers beat knights. Catapults break castles.
- Knights and riders charge in front while archers and catapults keep shooting from behind. Before the armies meet you may choose: keep fighting, go all out, send help, or fall back.
- Shooting from afar is an order of its own: archers hit lands next door, catapults 2 lands away, and two points in Range adds one more. The shooters stay home. If your soldiers attack the same land that round, they are covered the whole time.
- You only see roughly how big rival armies are. Rumors say what they are training (true about 4 times in 5). Scouts show the real army and its plan.

## Two islands

A computer teammate, Queen Wren, lives on the other island with rivals of her own. Dotted lines are ship routes. You can send each other soldiers, and make one wish a round. If her castle falls, win it back and she returns.

## The longer game

- Six kingdoms, each with its own power and three upgrades. Each upgrade is a choice of two.
- A royal prize is announced 3 rounds ahead, for whoever holds that land in time.

## Files

- `js/rules.js`: all the rules and the computer players' thinking. No page code, so it runs in Node.
- `js/art.js`: the drawings. `js/app.js`: the page. `css/styles.css`: the look.
- `tools/simulate.js`: plays whole matches to check difficulty.
  `node tools/simulate.js [games] [smart|blind|same|stiff|rush] [rivals] [level] [size] [kingdom] [points] [favorite soldier 0-3]`
