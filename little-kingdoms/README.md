# Little Kingdoms

A real-time strategy game on a bright cartoon island, made of a few choices that matter. One player against one to five computer kingdoms, on four map sizes. Win by capturing every rival castle, or by ruling two thirds of the lands for a minute.

- Wheat, wood and gold gather themselves. A land under attack makes nothing.
- A village has room for 3 buildings, a town 5, a city 7, so each land needs a purpose.
- Knights beat riders, riders beat archers, archers beat knights, and catapults break walls. Extra sides make an attack stronger.
- Three laws at most in a match, out of six.
- Rivals show an arrow before they strike. If you reinforce in time they back down.

Before a match everyone gets 10, 15 or 20 battle points to spend on stronger soldiers, richer resources or a better starting layout. `PERKS` lists what points buy and `STYLES` the ready-made kingdoms, which rivals also choose from. `SIZES` holds the maps.

| File | What's in it |
|---|---|
| `js/rules.js` | The living world and the rival kingdoms. Costs, timers, goals and difficulty are tables at the top. |
| `js/art.js` | Every sprite, drawn as SVG and rasterised once. |
| `js/app.js` | The canvas, touch controls, panels, sound and saving. |
| `tools/simulate.js` | Plays fast-forward matches to check pace and difficulty: `node tools/simulate.js 20 smart 2 hard` (or `brute`, a player who only sends the bigger army). Add a map size, a style and points to compare kingdoms: `20 smart 2 normal small archers 15`. |
