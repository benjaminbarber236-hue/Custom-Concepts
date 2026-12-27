// Plays whole games with every clan run by the computer, to check the rules hold up and games end.
// Run: node hearthlands/tools/simulate.js [games]
const G = require('../js/rules.js'), N = +process.argv[2] || 100;
for (const rivals of [1, 2, 3]) for (const target of [15, 20, 25]) {
  const rounds = [], wins = {}, seat = {}; const mix = {}; let stuck = 0, towns = 0, dead = 0;
  for (let g = 0; g < N; g++) {
    const s = G.newGame({ clan: g % 4, rivals, target }); let n = 0;
    while (s.over === null && s.round < 150) {
      for (const _ of G.ai(s)) for (const [i, t] of s.tiles.entries()) {
        if (t.tr < 0 || t.fresh < 0 || t.fresh > t.tr || !Number.isInteger(t.tr) || (t.t === 'sea' && t.own >= 0)) throw Error('bad tile ' + i + JSON.stringify(t));
      }
      for (const p of s.ps) for (const k in p.res) if (!(p.res[k] >= 0)) throw Error('bad stock ' + k + p.res[k]);
      if (s.over === null) G.endTurn(s);
    }
    if (s.over === null) stuck++; else { rounds.push(s.round); for (const [k, v] of Object.entries(G.score(s, s.over))) mix[k] = (mix[k] || 0) + v / N; const c = G.CLANS[s.ps[s.over].clan].name; wins[c] = (wins[c] || 0) + 1; seat[s.over] = (seat[s.over] || 0) + 1; }
    dead += s.ps.filter(p => p.dead).length;
  }
  rounds.sort((a, b) => a - b);
  console.log(JSON.stringify({ rivals, target, stuck, median: rounds[rounds.length >> 1], p10: rounds[rounds.length / 10 | 0], p90: rounds[rounds.length * .9 | 0], dead: dead / N, wins, seat, mix }, (k, v) => typeof v === 'number' ? +v.toFixed(1) : v));
}
