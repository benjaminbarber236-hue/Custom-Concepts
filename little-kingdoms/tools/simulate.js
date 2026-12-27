// Plays whole matches with a stand-in for the person, to check difficulty and that thinking pays.
// node little-kingdoms/tools/simulate.js [games] [smart|blind|same|stiff|rush] [rivals] [level] [size] [kingdom] [points] [favorite soldier 0-3]
const K = require('../js/rules.js'), E = process.env.EARN; if (E) Object.values(K.LEVEL).forEach(l => { l.earn = +E; });
const A = process.argv, N = +A[2] || 20, WHO = A[3] || 'smart', POINTS = +(A[8] || 15), BRAIN = { noise: .1, wit: 1 }, size = K.size, FAV = A[9] === undefined ? null : +A[9];
const blind = s => K.think(s, 0, BRAIN); // plans well, but never scouts
function smart(s) { // like a careful person: scouts the main target, then plans again with what was learned
  K.think(s, 0, BRAIN); const L = s.lands, go = s.plans[0].orders.filter(o => o.k === 'go' && L[o.to].own > 0 && !K.friend(s, L[o.to].own)).sort((a, b) => size(b.u) - size(a.u))[0], threat = K.mine(s, 0).flatMap(i => K.reachers(s, 0, i)).sort((a, b) => K.guess(s, 0, b) - K.guess(s, 0, a))[0]; if (!go && threat === undefined) return; const j = go ? go.to : threat;
  const got = s.plans[0].recruits; s.plans[0] = { orders: [], recruits: got }; K.add(s, 0, { k: 'scout', at: j }); const x = K.secrets(s, j), from = K.mine(s, 0).filter(i => K.reach(s, 0, i).includes(j)).sort((a, b) => size(K.ready(s, 0, b)) - size(K.ready(s, 0, a)))[0];
  if (from !== undefined) { const u = K.spareFor(s, 0, from); if (size(u) && (!size(x.home) || K.fight(s, j, 0, u, { m: x.home, dig: x.guard }).win)) K.add(s, 0, { k: 'go', from, to: j, u }); }
  for (const o of x.goes) if (L[o.to].own === 0) { const m = K.plus(K.ready(s, 0, o.to), got[o.to] || K.none()); if (size(m) && K.fight(s, o.to, L[j].own, o.u, { m }).win) K.add(s, 0, { k: 'guard', at: o.to }); }
  const keep = s.plans[0].orders; K.think(s, 0, BRAIN); const rest = s.plans[0]; s.plans[0] = { orders: keep, recruits: got }; for (const o of rest.orders) if (!(o.k === 'go' && o.to === j)) K.add(s, 0, o);
}
const same = s => K.think(s, 0, { noise: .1, wit: 0 }); // plans well, but always trains the favorite soldier
function rush(s) { // trains one kind, never scouts or digs in, always throws the biggest army at whatever looks smaller
  const at = K.mine(s, 0).find(i => K.canRecruit(s, 0, i)); K.learn(s, 0); if (at !== undefined) K.recruit(s, 0, at, 0, 999);
  for (let k = 0; k < 6 && K.left(s, 0) > 0; k++) { let b = null; for (const i of K.mine(s, 0)) { const u = K.ready(s, 0, i); for (const j of K.reach(s, 0, i)) { const e = s.lands[j]; if (K.friend(s, e.own) || size(u) < 2 || s.plans[0].orders.some(o => o.to === j)) continue; const v = size(u) - K.guess(s, 0, j) * 1.15; if (v > 0 && (!b || v + (e.castle ? 20 : 0) > b.v)) b = { v: v + (e.castle ? 20 : 0), i, j, u }; } } if (!b) break; K.add(s, 0, { k: 'go', from: b.i, to: b.j, u: b.u }); }
}
const best = (s, F, O) => { const v = o => (o.win ? F.castle ? 60 : 10 : 0) + size(o.left) - (o.id === 'help' ? 1 : 0); return O.reduce((a, b) => v(b) > v(a) ? b : a).id; }; // weighs the choices in the middle of a battle
const PLAY = { smart, blind, same, rush, stiff: smart };
for (const rivals of A[4] ? [+A[4]] : [2, 3]) for (const level of A[5] && A[5] !== 'all' ? [A[5]] : ['easy', 'normal', 'hard']) {
  let won = 0, lost = 0, ally = 0; const len = [];
  for (let g = 0; g < N; g++) {
    const kind = A[7] && A[7] !== 'any' ? A[7] : Object.keys(K.KINDS)[g % 6], s = K.newGame({ rivals, level, size: A[6] || 'small', kind, points: POINTS, perks: FAV === null ? undefined : K.styled(kind, POINTS, FAV) }); if (FAV !== null) s.kings[0].unit = FAV;
    while (!s.over && s.round < 100) {
      PLAY[WHO](s); K.resolve(s, WHO === 'rush' || WHO === 'stiff' ? undefined : best);
      if (!s.over) for (const l of s.lands) if (!(size(l.u) >= 1) || l.u.some(x => x < 0 || x % 1)) throw Error('bad land ' + JSON.stringify(l)); for (const k of s.kings) if (!(k.gold >= 0)) throw Error('bad king ' + JSON.stringify(k));
    }
    if (s.over === 'won') won++; else if (s.over) lost++; ally += !s.kings[1].out; len.push(s.round);
  }
  len.sort((a, b) => a - b); console.log(WHO, A[6] || 'small', A[7] || 'any', FAV ?? '', rivals, level.padEnd(6), `won ${won} lost ${lost} undecided ${N - won - lost}, teammate alive ${ally}`, 'rounds', len[0], len[N >> 1], len[N - 1]);
}
