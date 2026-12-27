# Little Kingdoms

A strategy game about out-guessing rivals on a bright cartoon island. Open `index.html` in a browser. There is no build step.

## A round

1. **Plan in secret.** You get 3 orders (more as you grow) and no time limit: attack, guard, scout or raise a decoy. Recruiting only costs gold. Gold arrives by itself.
2. **Go.** Every kingdom's orders happen at the same time. Then the next round starts.

You win when every rival castle has fallen, or when you and your teammate rule two thirds of the lands for 3 rounds. If your castle falls, you lose.

## Captains

- Everyone has a knight, an archer and a rider captain. Knights beat riders, riders beat archers, archers beat knights. Beating their captain doubles your strength.
- A captain who fights rests for the next round. A guard nobody attacks needs no rest. You can see which rival captains are resting.
- Rumors say which captain a rival is getting ready and which land it is looking at. They are true about 4 times in 5. A scout shows the truth.
- Battles stop halfway for a decision: fight on, send another captain (worth less, because it is late), call for help, or fall back.

## Princess Wren

A computer teammate who rules the other half of your kingdom. She shares what she sees and shows you her plan. You can make one wish a round, she sends soldiers when you are in danger, and you can send her yours. If her castle falls, win it back and she returns.

## The longer game

- Six kingdoms, each with its own power and three upgrades. Each upgrade is a choice of two.
- A royal prize is announced 3 rounds ahead, for whoever holds that land in time.
- Battle points (10, 15 or 20) buy starting strengths. Rivals get the same number.

## Files

- `js/rules.js`: all the rules and the computer players' thinking. No page code, so it runs in Node.
- `js/art.js`: the drawings. `js/app.js`: the page. `css/styles.css`: the look.
- `tools/simulate.js`: plays whole matches to check difficulty.
  `node tools/simulate.js [games] [smart|blind|stubborn|stiff|rush] [rivals] [level] [size] [kingdom] [points]`
