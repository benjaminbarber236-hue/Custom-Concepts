// Fast-forward matches with a stand-in for the person, to check pace, difficulty, and that thinking pays.
// node little-kingdoms/tools/simulate.js [games] [smart|brute] [rivals] [level] [size] [style] [points]
const K = require('../js/rules.js'), N = +process.argv[2] || 20, SMART = process.argv[3] !== 'brute', PACE = 1.2, SIZE = process.argv[6] || 'small', STYLE = process.argv[7] || 'balanced', POINTS = +(process.argv[8] || 15);
function person(s) {
  const T = s.tiles.filter(t => K.owner(s, t) === 0), ripe = T.filter(t => t.b && K.B[t.b].make && t.p >= K.B[t.b].time), own = K.mine(s, 0), L = s.lands; for (const t of ripe.slice(0, 4)) K.gather(s, t); if (ripe.length > 3) return;
  if (s.cart && K.deal(s)) return; const c = b => K.count(s, 0, b), lands = own.length;
  const worth = (u, j) => (1 + .12 * K.perk(s, 0, ['knight', 'archer', 'rider'][u])) * (K.UNITS[u].beats === K.strongest(L[j].u.slice(0, 3)) ? 2 : 1);
  const put = b => { const l = T.filter(t => !t.b && t.g === K.B[b].on); if (!l.length) return false; const v = t => SMART ? K.helpers(s, t, b) + (L[t.d].trait === K.B[b].make ? 2 : 0) : 0; return K.build(s, l.reduce((a, t) => v(t) > v(a) ? t : a), b); };
  if (SMART) {
    if (s.laws.drill ? !(K.pass(s, 0) || K.nextLaw(s, 0) < 0 && K.pass(s, 1)) : !K.pass(s, 0)) { /* saving scrolls */ }
    // train what beats the nearest enemy
    const near = [...new Set(own.flatMap(i => L[i].links))].filter(j => L[j].own > 0).sort((a, b) => K.tot(L[b].u) - K.tot(L[a].u))[0];
    T.filter(t => t.b === 'barracks').forEach((t, k) => K.drillAs(s, t, near === undefined ? [0, 1, 2].reduce((a, u) => K.perk(s, 0, ['knight', 'archer', 'rider'][u]) > K.perk(s, 0, ['knight', 'archer', 'rider'][a]) ? u : a, k % 2) : s.time > 150 && k % 3 === 1 ? 3 : [0, 1, 2].reduce((a, u) => worth(u, near) > worth(a, near) ? u : a, 0)));
    for (const r of s.rivals) if (!r.out && !r.truce && s.time > 100 && s.rivals.filter(x => !x.out).length > 1 && r === s.rivals.filter(x => !x.out)[1]) K.truce(s, r.p);
  }
  const plan = [['lumber', 2], ['barracks', 1], ['farm', 3], ['cottage', 2], ['quarry', 1], ['lumber', lands + 2], ['barracks', lands], ['farm', lands * 2 + 1], ['cottage', lands + 1], ['quarry', lands], ['market', 1], ['tower', lands - 1], ['forge', 2]];
  for (const [b, n] of plan) if (c(b) < n) { if (put(b)) return; if (T.some(t => !t.b && t.g === K.B[b].on)) break; }
  for (const i of own) if (L[i].lv < 3 && K.raise(s, i)) return;
  const u = T.find(t => t.b && t.lv < 3 && K.can(s, K.up(s, t.b, t.lv + 1))); if (u && s.res.wood > 40) K.upgrade(s, u);
  let best = null; for (const i of own) {
    const l = L[i], u = K.pickOut(l), out = l.links.filter(j => L[j].own !== 0); if (K.tot(u) < 2) continue;
    if (!out.length) { const to = own.find(j => L[j].links.some(k => L[k].own !== 0)); if (to !== undefined && K.tot(u) > 3) return K.send(s, 0, i, to, u); continue; }
    for (const j of out) { if (L[j].own > 0 && s.rivals[L[j].own - 1].truce > 0) continue; const f = K.forecast(s, 0, SMART ? u : u, j), n = K.tot(u), ok = SMART ? f.win && f.left > n * .35 : n > K.tot(L[j].u) * 1.6 + 1, v = SMART ? f.left + (L[j].castle ? 15 : 0) + (L[j].trait ? 2 : 0) : n - K.tot(L[j].u); if (ok && (!best || v > best[3])) best = [i, j, u, v]; }
  }
  if (best) { K.send(s, 0, best[0], best[1], best[2]); if (SMART) for (const i of L[best[1]].links) if (i !== best[0] && L[i].own === 0 && K.tot(L[i].u) > 5) K.send(s, 0, i, best[1], K.pickOut(L[i], .5)); }
}
for (const rivals of process.argv[4] ? [+process.argv[4]] : [1, 2, 3]) for (const level of process.argv[5] ? [process.argv[5]] : ['easy', 'normal', 'hard']) {
  let won = 0, lost = 0, wonder = 0; const mins = [];
  for (let g = 0; g < N; g++) {
    const s = K.newGame({ rivals, level, size: SIZE, points: POINTS, perks: K.styled(STYLE, POINTS) }); let next = 0;
    while (!s.over && s.time < 2400) { K.step(s, .1); s.fx.length = 0; if (s.time > next) { person(s); next += PACE; }
      for (const l of s.lands) if (l.u.some(n => !(n >= 0))) throw Error('bad land ' + JSON.stringify(l)); for (const k in s.res) if (!(s.res[k] >= 0)) throw Error('bad ' + k + s.res[k]); }
    if (s.over === 'won') won++; else if (s.over) lost++; if (s.why) wonder++; mins.push(s.time / 60);
  }
  mins.sort((a, b) => a - b); console.log(SMART ? 'smart' : 'brute', SIZE, STYLE, rivals, level.padEnd(6), `won ${won} lost ${lost} undecided ${N - won - lost} wonders ${wonder}`, 'minutes', mins[0].toFixed(1), mins[N >> 1].toFixed(1), mins[N - 1].toFixed(1));
}
