# Seven Towns

A turn-based strategy board game on a small hex map, one player against two computer rivals. Open `index.html` through any web server; there is nothing to build.

- Explore the face-down tiles, claim towns, build farms, lumber camps and mines, and train footmen, archers, riders and catapults.
- Hold 7 of the 10 towns until your next turn to win. After round 30, most towns wins.
- No luck in fights: the panel shows the exact result before you attack. Each friend beside the enemy makes you hit harder; woods, mountains and towns protect.
- Each soldier type can learn one of two skills. Each town that grows picks one of two improvements.
- The game is kept in this browser only.

`js/rules.js` has all rules and the computer players, `js/app.js` is the page, `js/atlas.js` says where each piece sits in `img/board.webp`.
`node tools/simulate.js 60 normal` plays whole games to check balance.

The board and pieces are 3D renders made for this game; people are built from the MakeHuman base mesh (CC0). The three portraits were painted with an AI image model (DreamShaper XL Lightning, OpenRAIL++ license). Font: Figtree (SIL Open Font License).
