// Fast-forward matches with a simple stand-in for the person, to check pace and difficulty.
// node little-kingdoms/tools/simulate.js [games] [seconds between the stand-in's actions]
const K = require('../js/rules.js'), N = +process.argv[2] || 20, PACE = +process.argv[3] || 1.2;
function person(s) {
  const T = s.tiles.filter(t => K.owner(s, t) === 0), ripe = T.filter(t => t.b && K.B[t.b].make && t.p >= K.B[t.b].time); for (const t of ripe.slice(0, 4)) K.gather(s, t); if (ripe.length) return;
  if (s.cart && K.deal(s)) return; const c = b => K.count(s, 0, b), lands = K.mine(s, 0).length, put = b => { const t = T.find(t => !t.b && t.g === K.B[b].on); return t && K.build(s, t, b); };
  const plan = [['lumber', 2], ['barracks', 1], ['farm', 3], ['cottage', 2], ['quarry', 1], ['lumber', lands + 2], ['barracks', lands], ['farm', lands * 2 + 1], ['cottage', lands + 1], ['quarry', lands], ['market', 1], ['tower', lands - 1], ['forge', 2]];
  for (const [b, n] of plan) if (c(b) < n) { if (put(b)) return; if (T.some(t => !t.b && t.g === K.B[b].on)) break; }
  for (const i of K.mine(s, 0)) if (s.lands[i].lv < 3 && K.raise(s, i)) return;
  const u = T.find(t => t.b && t.lv < 3 && K.can(s, K.up(t.b, t.lv + 1))); if (u && s.res.wood > 40) K.upgrade(s, u);
  let best = null; for (const i of K.mine(s, 0)) { const l = s.lands[i], n = Math.floor(l.n) - 2, out = l.links.filter(j => s.lands[j].own !== 0); if (!out.length && n > 3) { const to = K.mine(s, 0).find(j => s.lands[j].links.some(k => s.lands[k].own !== 0)); if (to !== undefined) return K.send(s, 0, i, to, n); }
    for (const j of out) { const need = s.lands[j].n * Math.sqrt(K.wall(s, j)) * 1.35 / Math.sqrt(K.edge(s, 0)) + 1; if (n > need && (!best || n - need > best[3])) best = [i, j, n, n - need]; } }
  if (best) K.send(s, 0, best[0], best[1], best[2]);
}
for (const rivals of [1, 2, 3]) for (const level of ['easy', 'normal', 'hard']) {
  let won = 0, lost = 0, first = 0; const mins = [];
  for (let g = 0; g < N; g++) {
    const s = K.newGame({ rivals, level }); let next = 0, f = 0;
    while (!s.over && s.time < 2400) { K.step(s, .1); s.fx.length = 0; if (s.time > next) { person(s); next += PACE; } if (!f && s.stat.taken) { f = s.time; first += f / N; }
      for (const l of s.lands) if (!(l.n >= 0)) throw Error('bad land ' + JSON.stringify(l)); for (const k in s.res) if (!(s.res[k] >= 0)) throw Error('bad ' + k); }
    if (s.over === 'won') won++; else if (s.over) lost++; mins.push(s.time / 60);
  }
  mins.sort((a, b) => a - b); console.log(rivals, level.padEnd(6), `won ${won} lost ${lost} undecided ${N - won - lost}`, 'first capture', first.toFixed(0) + 's', 'minutes', mins[0].toFixed(1), mins[N >> 1].toFixed(1), mins[N - 1].toFixed(1));
}
