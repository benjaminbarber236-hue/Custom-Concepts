# Little Kingdoms

A real-time strategy game on a bright cartoon island. Swipe to gather, tap to build, drag to conquer. One player against one to five computer kingdoms, on four map sizes; capture every rival castle, or raise a Wonder and hold it, to win.

The strategy: knights beat riders, riders beat archers, archers beat knights, and catapults break walls. Attacking from several sides hits harder. Armies eat wheat. Matching buildings side by side help each other, and some lands have a special trait. Scrolls buy laws on three paths, and each rival has a temper, a price for a truce, and a habit of training against what you mass.

Plain HTML, CSS and JavaScript, no build step. Open `index.html`. The game saves in the browser every few seconds.

Before a match everyone gets 10, 15 or 20 battle points to spend on stronger soldiers, richer resources or a better starting layout. `PERKS` lists what points buy and `STYLES` the ready-made kingdoms, which rivals also choose from. `SIZES` holds the maps.

| File | What's in it |
|---|---|
| `js/rules.js` | The living world and the rival kingdoms. Costs, timers, goals and difficulty are tables at the top. |
| `js/art.js` | Every sprite, drawn as SVG and rasterised once. |
| `js/app.js` | The canvas, touch controls, panels, sound and saving. |
| `tools/simulate.js` | Plays fast-forward matches to check pace and difficulty: `node tools/simulate.js 20 smart 2 hard` (or `brute`, a player who only sends the bigger army). Add a map size, a style and points to compare kingdoms: `20 smart 2 normal small archers 15`. |
