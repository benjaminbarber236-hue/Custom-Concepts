# River Caravans

An original turn-based strategy game: exploring, farming, trading and fighting for land, all driven by one idea. The river moves every year, floods leave rich silt, and harvests use it up, so good land never stays put. One player against one to three computer clans.

- A year is four seasons: Flood, Sowing, Harvest, Dry. Each band travels up to 2 plots, then does one thing.
- People are your farmhands, your strength and your score. Mounds score 5.
- There is no luck in a clash, and the next flood is always shown on the map.

Plain HTML, CSS and JavaScript, no build step. Open `index.html`. Games save in the browser.

| File | What's in it |
|---|---|
| `js/rules.js` | All the rules and the computer clans. |
| `js/art.js` | Every drawing, as SVG. |
| `js/app.js` | The map, the card, saving and undo. |
| `tools/simulate.js` | Computer against computer, to check balance: `node tools/simulate.js 60` |
