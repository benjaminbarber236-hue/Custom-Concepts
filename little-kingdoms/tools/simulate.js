// Fast-forward matches with a stand-in for the person, to check pace, difficulty, and that thinking pays.
// node little-kingdoms/tools/simulate.js [games] [smart|brute] [rivals] [level] [size] [style] [points]
const K = require('../js/rules.js'), N = +process.argv[2] || 20, SMART = process.argv[3] !== 'brute', PACE = 3, SIZE = process.argv[6] || 'small', STYLE = process.argv[7] || 'balanced', POINTS = +(process.argv[8] || 15);
const names = ['knight', 'archer', 'rider'];
function person(s) {
  const T = s.tiles.filter(t => K.owner(s, t) === 0), own = K.mine(s, 0), L = s.lands, c = b => K.count(s, 0, b), inc = K.income(s), power = u => 1 + .12 * K.perk(s, 0, names[u]);
  const foes = [...new Set(own.flatMap(i => L[i].links))].filter(j => L[j].own > 0).sort((a, b) => K.tot(L[b].u) - K.tot(L[a].u)), best3 = f => [0, 1, 2].reduce((a, u) => f(u) > f(a) ? u : a, 0), open = i => L[i].links.some(j => L[j].own !== 0);
  if (SMART) {
    for (const k of ['golden', 'mason', 'drill']) if (!s.laws[k]) { K.pass(s, k); break; }
    T.filter(t => t.b === 'barracks').forEach((t, k) => K.drillAs(s, t, k === 1 && foes.some(j => K.wall(s, j) > 2) && own.reduce((n, i) => n + L[i].u[3], 0) < own.reduce((n, i) => n + K.tot(L[i].u), 0) * .12 ? 3 : foes.length ? best3(u => power(u) * (1 + 2 * foes.slice(0, 3).reduce((n, j) => n + L[j].u[K.UNITS[u].beats], 0) / Math.max(1, foes.slice(0, 3).reduce((n, j) => n + K.tot(L[j].u), 0)))) : best3(u => power(u) + (u === k % 2 ? .1 : 0))));
    const alive = s.rivals.filter(r => !r.out); if (alive.length > 1 && s.time > 150 && !alive.some(r => r.truce > 0)) K.truce(s, alive.reduce((a, r) => K.mine(s, r.p).length > K.mine(s, a.p).length ? r : a).p);
    // answer a warned attack: bring help from next door
    for (const r of s.rivals) if (r.plan && L[r.plan.j].own === 0) { const j = r.plan.j, h = L[j].links.filter(i => L[i].own === 0 && K.tot(L[i].u) > 4).sort((a, b) => K.tot(L[b].u) - K.tot(L[a].u))[0]; if (h !== undefined && !s.armies.some(a => !a.p && a.r[a.r.length - 1] === j)) return K.send(s, 0, h, j, K.pickOut(L[h], .6)); }
  }
  // fill the few spots each land has
  const spots = T.filter(t => !t.b && t.g !== 'seat' && t.g !== 'lawn' && K.used(s, t.d) < K.room(s, t.d)), need = inc.wood < 18 + own.length * 7 ? 'lumber' : c('barracks') < 1 ? 'barracks' : inc.gold < 10 + own.length * 4 ? 'quarry' : inc.wheat < c('barracks') * 20 ? 'farm' : 'barracks';
  for (const b of [need, 'barracks', 'farm', 'lumber', 'quarry']) { const at = spots.filter(t => t.g === K.B[b].on).sort((a, z) => SMART ? (L[z.d].trait === K.B[b].make) - (L[a.d].trait === K.B[b].make) : 0)[0]; if (at) { if (K.build(s, at, b)) return; break; } }
  if (!spots.length || s.res.wood > 90) for (const i of own) if (L[i].lv < 3 && K.raise(s, i)) return;
  const out = i => K.pickOut(L[i], SMART && L[i].links.some(j => L[j].own > 0 && !(s.rivals[L[j].own - 1].truce > 0) && K.tot(L[j].u) > K.tot(L[i].u) * .4) ? .65 : 1);
  let best = null; for (const j of new Set(own.flatMap(i => L[i].links))) {
    const e = L[j]; if (e.own === 0 || e.own > 0 && s.rivals[e.own - 1].truce > 0 || s.armies.some(a => !a.p && a.r[a.r.length - 1] === j)) continue;
    const near = e.links.filter(i => L[i].own === 0 && !L[i].sieges.length && K.tot(L[i].u) > 2).sort((a, b) => K.tot(L[b].u) - K.tot(L[a].u));
    for (let k = 1; k <= (SMART ? Math.min(3, near.length) : Math.min(1, near.length)); k++) { const from = near.slice(0, k), u = from.reduce((a, i) => a.map((n, q) => n + out(i)[q]), [0, 0, 0, 0]), n = K.tot(u), f = K.forecast(s, 0, u, j, k), ok = SMART ? f.win && f.left > n * .4 : n > K.tot(e.u) * 1.6 + 1, v = (SMART ? f.left + (e.castle ? 20 : 0) + (e.trait ? 2 : 0) : n - K.tot(e.u)) - k * 2; if (ok && (!best || v > best.v)) best = { v, j, from }; if (ok) break; }
  }
  if (best) { for (const i of best.from) K.send(s, 0, i, best.j, out(i)); return; }
  for (const i of own) if (!open(i) && K.tot(L[i].u) > 3) { const to = own.find(open); if (to !== undefined) return K.send(s, 0, i, to, K.pickOut(L[i])); }
}
for (const rivals of process.argv[4] ? [+process.argv[4]] : [1, 2, 3]) for (const level of process.argv[5] ? [process.argv[5]] : ['easy', 'normal', 'hard']) {
  let won = 0, lost = 0; const mins = [];
  for (let g = 0; g < N; g++) {
    const s = K.newGame({ rivals, level, size: SIZE, points: POINTS, perks: K.styled(STYLE, POINTS) }); let next = 0;
    while (!s.over && s.time < 3000) { K.step(s, .1); s.fx.length = 0; if (s.time > next) { person(s); next += PACE; }
      for (const l of s.lands) if (l.u.some(n => !(n >= 0))) throw Error('bad land ' + JSON.stringify(l)); for (const k in s.res) if (!(s.res[k] >= 0)) throw Error('bad ' + k + s.res[k]); }
    if (s.over === 'won') won++; else if (s.over) lost++; mins.push(s.time / 60);
  }
  mins.sort((a, b) => a - b); console.log(SMART ? 'smart' : 'brute', SIZE, STYLE, rivals, level.padEnd(6), `won ${won} lost ${lost} undecided ${N - won - lost}`, 'minutes', mins[0].toFixed(1), mins[N >> 1].toFixed(1), mins[N - 1].toFixed(1));
}
