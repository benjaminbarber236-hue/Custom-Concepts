# Crownfall

A painted, side-view castle battle. Open `index.html` through any web server; there is nothing to build.

- Send soldiers with gold, Hold or Charge, cast your princess's magic, and pick elite upgrades as monsters fall.
- The "Coming" sign shows the next enemy group and which soldier beats it.
- Break the gate, beat the Troll King, break the castle.

`js/rules.js` has all the rules and numbers, `js/app.js` draws and plays them, `js/atlas.js` holds picture sizes.
`node tools/simulate.js 16 normal` plays battles without the page to check balance.

The pictures were made with an AI image model (DreamShaper XL Lightning, OpenRAIL++ license), cut out with BiRefNet (MIT) and bent into movement frames. The sounds are made in the browser. Fonts: Cinzel and Alegreya Sans (SIL Open Font License).
