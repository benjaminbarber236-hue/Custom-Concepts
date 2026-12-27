// Plays whole matches with a stand-in for the person, to check difficulty and that thinking pays.
// node little-kingdoms/tools/simulate.js [games] [smart|rush|blind|stubborn|stiff] [rivals] [level] [size] [kingdom] [points]
const K = require('../js/rules.js'), E = process.env.EARN, X = process.env.SECOND, _ = (E && Object.values(K.LEVEL).forEach(l => { l.earn = +E; }), X && Object.values(K.LEVEL).forEach(l => { l.second = +X; })), A = process.argv, N = +A[2] || 20, WHO = A[3] || 'smart', POINTS = +(A[8] || 15), sum = a => a.reduce((x, y) => x + y, 0);
const BRAIN = { noise: .1, wit: 1 };
function smart(s) { // plans like a careful person: scout the main target, then plan again with what was learned
  K.think(s, 0, BRAIN); const go = s.plans[0].orders.filter(o => o.k === 'go' && s.lands[o.to].own > 0 && !K.friend(s, s.lands[o.to].own)).sort((a, b) => b.n - a.n)[0]; const threat = K.mine(s, 0).flatMap(i => K.reachers(s, 0, i)).sort((a, b) => K.guess(s, 0, b) - K.guess(s, 0, a))[0]; if (!go && threat === undefined) return; const j = go ? go.to : threat;
  s.plans[0] = { orders: [], recruits: s.plans[0].recruits }; const got = s.plans[0].recruits; K.add(s, 0, { k: 'scout', at: j }); const x = K.secrets(s, j), have = K.cards(s, 0), home = x.n - sum(x.goes.map(o => o.n)) + x.more;
  const from = K.mine(s, 0).filter(i => K.reach(s, 0, i).includes(j)).sort((a, b) => K.ready(s, 0, b) - K.ready(s, 0, a)); let done = false;
  for (const i of from.slice(0, 1)) for (const c of [-1, 0, 1, 2, 3]) { if (done || c >= 0 && have[c] < 1) continue; const n = K.ready(s, 0, i) - (s.lands[i].castle ? 5 : 1); if (n > 0 && (home < .5 || K.fight(s, j, 0, n, c, x.guard ? x.guard.card : -1, 1, home).win)) { K.add(s, 0, { k: 'go', from: i, to: j, n, card: c }); done = true; } }
  for (const o of x.goes) if (s.lands[o.to].own === 0) { const m = K.ready(s, 0, o.to) + (got[o.to] || 0), h = K.cards(s, 0), at = s.lands[j].own, c = [-1, 0, 1, 2, 3].find(c => (c < 0 || h[c] > 0) && !K.fight(s, o.to, at, o.n, o.card, c, 1, m).win); if (c >= 0) K.add(s, 0, { k: 'guard', at: o.to, card: c }); }
  const keep = s.plans[0].orders; K.think(s, 0, BRAIN); const rest = s.plans[0]; s.plans[0] = { orders: keep, recruits: got }; for (const o of rest.orders) if (!(o.k === 'go' && o.to === j)) K.add(s, 0, o);
}
function rush(s) { // never scouts, never guards, always throws the biggest army at whatever looks smaller, with any card
  const at = K.mine(s, 0).find(i => K.canRecruit(s, 0, i)); K.learn(s, 0); if (at !== undefined) K.recruit(s, 0, at, 999);
  for (let k = 0; k < 6 && K.left(s, 0) > 0; k++) { let b = null; for (const i of K.mine(s, 0)) for (const j of K.reach(s, 0, i)) { const n = K.ready(s, 0, i) - 1, e = s.lands[j]; if (K.friend(s, e.own) || n < 1 || s.plans[0].orders.some(o => o.to === j)) continue; const v = n - K.guess(s, 0, j) * 1.15; if (v > 0 && (!b || v + (e.castle ? 20 : 0) > b.v)) b = { v: v + (e.castle ? 20 : 0), i, j, n }; } const h = K.cards(s, 0), c = [0, 1, 2, 3].filter(c => h[c] > 0); if (!b) break; K.add(s, 0, { k: 'go', from: b.i, to: b.j, n: b.n, card: c.length ? c[Math.floor(Math.random() * c.length)] : -1 }); }
  for (const i of K.mine(s, 0)) if (!s.lands[i].links.some(j => !K.friend(s, s.lands[j].own)) && K.ready(s, 0, i) > 2) { const to = K.linked(s, 0, i).find(j => s.lands[j].links.some(x => !K.friend(s, s.lands[x].own))); if (to !== undefined) K.add(s, 0, { k: 'go', from: i, to, n: K.ready(s, 0, i), card: -1 }); }
}
const blind = s => K.think(s, 0, BRAIN); // the same planner, but never scouts
function stubborn(s) { K.think(s, 0, BRAIN); const O = s.plans[0].orders; s.plans[0].orders = []; for (const o of O) { if (o.card >= 0) { const h = K.cards(s, 0); o.card = [0, 1, 2, 3].find(c => h[c] > 0) ?? -1; } if (o.k !== 'guard' || o.card >= 0) K.add(s, 0, o); } } // always leads with the first card it has
const best = (s, F, O) => { const cost = o => (o.id === 'card' ? 2.5 : 0) + (o.id === 'help' ? 1 : 0), v = o => (o.win ? F.castle ? 60 : 10 : 0) + o.left - cost(o); return O.reduce((a, b) => v(b) > v(a) ? b : a).id; }; // weighs the choices in the middle of a battle
const stiff = s => smart(s); // plans well, but always just keeps fighting
const PLAY = { smart, rush, blind, stubborn, stiff };
for (const rivals of A[4] ? [+A[4]] : [1, 2, 3]) for (const level of A[5] && A[5] !== 'all' ? [A[5]] : ['easy', 'normal', 'hard']) {
  let won = 0, lost = 0; const len = []; for (let g = 0; g < N; g++) { const kind = A[7] && A[7] !== 'any' ? A[7] : Object.keys(K.KINDS)[g % 6], s = K.newGame({ rivals, level, size: A[6] || 'small', kind, points: POINTS });
    while (!s.over && s.round < 120) { PLAY[WHO](s); K.resolve(s, WHO === 'rush' || WHO === 'stiff' ? undefined : best); for (const l of s.lands) if (!s.over && !(l.n >= 1)) throw Error('bad land ' + JSON.stringify(l)); for (const k of s.kings) if (!(k.gold >= 0) || k.hand.some(n => !(n >= 0))) throw Error('bad king ' + JSON.stringify(k)); }
    if (s.over === 'won') won++; else if (s.over) lost++; len.push(s.round); }
  len.sort((a, b) => a - b); console.log(WHO, A[6] || 'small', A[7] || 'any', rivals, level.padEnd(6), `won ${won} lost ${lost} undecided ${N - won - lost}`, 'rounds', len[0], len[N >> 1], len[N - 1]);
}
