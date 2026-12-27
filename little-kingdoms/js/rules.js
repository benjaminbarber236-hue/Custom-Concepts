/* Little Kingdoms: secret plans, then everything happens at once. No DOM in here, so
   tools/simulate.js can play matches in Node. King 0 is the person. A round goes:
   rivals plan in secret (think), the person adds orders (add), then resolve() plays it all out. */
const K = (() => {
  const SIZES = { // n: grid width. lands/r: for each number of rivals
    small: { name: 'Small', n: 19, most: 3, lands: [0, 10, 13, 15], r: [0, 8.1, 8.9, 9.4] },
    medium: { name: 'Medium', n: 25, most: 4, lands: [0, 21, 23, 24, 24], r: [0, 11.4, 11.8, 12, 12] },
    large: { name: 'Large', n: 33, most: 5, lands: [0, 38, 40, 41, 42, 42], r: [0, 15.4, 15.8, 16, 16, 16] },
    huge: { name: 'Huge', n: 41, most: 5, lands: [0, 60, 62, 64, 65, 66], r: [0, 19.4, 19.7, 20, 20, 20] },
  };
  const COLORS = ['#2f6bff', '#f0323c', '#9a3df0', '#ff8a00', '#ff5fb0', '#3c4358'];
  // What leads an attack or a guard. Each beats the next one's list entry: knights beat riders, archers beat knights, riders beat archers
  const CARDS = [{ name: 'Knights', beats: 2 }, { name: 'Archers', beats: 0 }, { name: 'Riders', beats: 1 }, { name: 'Trick', beats: -1 }];
  const COPIES = 2, WIN = 2, PLAN = 1.2; // copies of each card; strength when you out-guess them; strength against no plan
  const TRAITS = {
    gold: { name: 'Gold vein', d: 'Pays 7 gold each round, not 3.' }, camp: { name: 'Training ground', d: 'Recruit here, and one soldier joins free each round.' },
    high: { name: 'High ground', d: 'Defenders here are 40% stronger.' }, tower: { name: 'Lookout', d: 'See the true size of every army next door.' },
  };
  const UP_COST = [20, 40, 65];
  const KINDS = {
    foxes: { name: 'Shadow Foxes', icon: 'eye', d: 'Your first scout each round is free, and every scout steals 5 gold.', ups: [['backstab', 'Backstab', 'You fight 40% harder against lands you scouted this round.'], ['ghost', 'Masks', 'Rivals cannot see which cards you have used.'], ['sabotage', 'Sabotage', 'A scouted army loses a quarter of its soldiers.']], likes: ['army', 'rider', 'study', 'chest', 'rich'] },
    bears: { name: 'Stone Bears', icon: 'shield', d: 'Lands you do not guard still defend 40% harder.', ups: [['watch', 'Lookouts', 'See the true size of every army next to you.'], ['join', 'Open gates', 'Half of the attackers you beat join you.'], ['keep', 'Old habits', 'Guarding never uses up a card.']], likes: ['walls', 'archer', 'rich', 'army', 'study'] },
    storm: { name: 'Storm Riders', icon: 'boot', d: 'You can attack villages two steps away.', ups: [['raid', 'Plunder', 'Every capture pays 10 gold.'], ['follow', 'Momentum', 'Winning an attack gives its card back.'], ['blitz', 'Thunder', 'One more order every round.']], likes: ['rider', 'army', 'rich', 'knight', 'chest'] },
    guild: { name: 'Golden Guild', icon: 'gold', d: 'You earn 30% more gold.', ups: [['bribe', 'Bribes', 'New order: buy a free village next to you for 15 gold.'], ['turn', 'Turncoats', 'Bribes also work on rival villages, for 4 gold more per soldier.'], ['hire', 'Hired swords', 'Soldiers cost 2 gold, not 3.']], likes: ['rich', 'chest', 'study', 'land', 'army'] },
    thistle: { name: 'Thistle Folk', icon: 'flag', d: 'Each land grows a soldier every round, up to 8. Your soldiers are 10% weaker.', ups: [['roots', 'Deep roots', 'Recruit in any of your lands.'], ['spread', 'Seeds', 'Every land you capture starts with 3 extra soldiers.'], ['overrun', 'Overrun', 'With twice their soldiers, their card cannot beat yours.']], likes: ['land', 'army', 'knight', 'rich', 'walls'] },
    owls: { name: 'Moon Owls', icon: 'scroll', d: 'You hold a seventh card, Trick. It beats anything they lead with, and comes back every round.', ups: [['double', 'Checkmate', 'Out-guessing helps you even more: 2.6 times your strength, not 2.'], ['recall', 'Quick minds', 'Taking your cards back uses no order.'], ['steady', 'Cool heads', 'Being out-guessed hardly hurts you.']], likes: ['rich', 'army', 'archer', 'walls', 'chest'] },
  };
  const PERKS = { // what battle points buy
    knight: { group: 'Soldiers', name: 'Strong knights', icon: 'u0', max: 4, cost: 1, d: n => `+${n * 10}% strength when knights lead` },
    archer: { group: 'Soldiers', name: 'Strong archers', icon: 'u1', max: 4, cost: 1, d: n => `+${n * 10}% strength when archers lead` },
    rider: { group: 'Soldiers', name: 'Strong riders', icon: 'u2', max: 4, cost: 1, d: n => `+${n * 10}% strength when riders lead` },
    walls: { group: 'Soldiers', name: 'Thick walls', icon: 'shield', max: 4, cost: 1, d: n => `+${n * 8}% strength when defending` },
    rich: { group: 'Resources', name: 'Rich lands', icon: 'gold', max: 5, cost: 1, d: n => `+${n * 2} gold every round` },
    study: { group: 'Resources', name: 'Great library', icon: 'scroll', max: 4, cost: 1, d: n => `Upgrades cost ${n * 10}% less` },
    land: { group: 'Starting layout', name: 'Extra village', icon: 'house', max: 2, cost: 3, d: n => `Begin with ${n} more village${n > 1 ? 's' : ''}` },
    army: { group: 'Starting layout', name: 'Bigger army', icon: 'u0', max: 4, cost: 1, d: n => `Begin with ${n * 2} more soldiers` },
    chest: { group: 'Starting layout', name: 'Full treasury', icon: 'chest', max: 4, cost: 1, d: n => `Begin with ${n * 8} more gold` },
  };
  const LEVEL = { // earn: rival income. noise: how often they misjudge. wit: how much they learn from the cards you favor
    easy: { earn: .55, noise: 1.5, wit: 0 }, normal: { earn: .85, noise: .6, wit: .7 }, hard: { earn: 1.2, noise: .2, wit: 1.6 },
  };
  const NAMES = ['Oakford', 'Honeywick', 'Pebble Bay', 'Dunmere', 'Foxhollow', 'Brightwater', 'Applecross', 'Thornbury', 'Goosefield', 'Ravenhill', 'Cloverdale', 'Milkwood', 'Stonebridge', 'Puddleton', ...['Amber', 'Bramble', 'Copper', 'Daisy', 'Elder', 'Fern', 'Hazel', 'Ivy', 'Juniper', 'Larch', 'Maple', 'Otter', 'Primrose'].flatMap(a => ['ford', 'wick', 'mere', 'dale'].map(b => a + b))];
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tile = (s, x, y) => x < 0 || y < 0 || x >= s.n || y >= s.n ? null : s.tiles[y * s.n + x], gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const spent = b => sum(Object.entries(b || {}).map(([k, n]) => n * PERKS[k].cost));
  function styled(kind, points) { const b = {}, L = KINDS[kind].likes; for (let r = 0; r < 6; r++) for (const k of L) if ((b[k] || 0) < PERKS[k].max && points >= PERKS[k].cost) { b[k] = (b[k] || 0) + 1; points -= PERKS[k].cost; } return b; }

  /* ---------- a new island ---------- */
  function newKing(p, kind, perks, points) { return { p, kind, perks, points, gold: 12 + 8 * (perks.chest || 0), hand: fresh(kind), used: [0, 0, 0], ups: 0, out: false, loves: rnd(3) }; }
  const fresh = kind => [COPIES, COPIES, COPIES, kind === 'owls' ? 1 : 0];
  function newGame(o = {}) {
    const { level = 'normal', size = 'small', points = 15, kind = 'foxes' } = o, perks = o.perks || styled(kind, points), Z = SIZES[size], rivals = Math.min(o.rivals || 2, Z.most), N = Z.n;
    const want = Z.lands[rivals], mid = (N - 1) / 2, R = Z.r[rivals], ph = Math.random() * 9, wob = Math.min(1.3, N / 19);
    const land = (x, y) => { const dx = x - mid, dy = y - mid, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < R + (Math.sin(a * 3 + ph) * .8 + Math.sin(a * 5 + ph * 2) * .5) * wob; };
    const seats = []; for (let t = 0; t < 9000 && seats.length < want; t++) { const c = { x: rnd(N), y: rnd(N) }; if (land(c.x, c.y) && land(c.x + 1, c.y) && land(c.x - 1, c.y) && land(c.x, c.y + 1) && land(c.x, c.y - 1) && seats.every(q => gap(q, c) > 3.6)) seats.push(c); }
    if (seats.length < want * .92 - .5) return newGame(o);
    const s = { v: 5, n: N, size, points, level, round: 1, tiles: [], lands: [], kings: [], plans: [], over: null, why: '', top: null, stat: {} };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const near = seats.map((c, i) => [gap(c, { x, y }), i]).sort((a, b) => a[0] - b[0])[0]; s.tiles.push({ x, y, d: land(x, y) && near[0] < 4 ? near[1] : -1, g: 'grass', b: null, v: rnd(4) }); }
    const names = mix([...NAMES]); s.lands = seats.map((c, i) => ({ x: c.x, y: c.y, name: names[i], own: -1, n: 0, trait: null, castle: false, den: false, seen: false, links: [], decoy: false, known: 0 }));
    for (const t of s.tiles) if (t.d >= 0) for (const [dx, dy] of [[1, 0], [0, 1]]) { const q = tile(s, t.x + dx, t.y + dy); if (q && q.d >= 0 && q.d !== t.d) { const A = s.lands[t.d], C = s.lands[q.d]; if (!A.links.includes(q.d)) A.links.push(q.d); if (!C.links.includes(t.d)) C.links.push(t.d); } }
    const seen = new Set([0]), q = [0]; while (q.length) for (const j of s.lands[q.pop()].links) if (!seen.has(j)) { seen.add(j); q.push(j); } if (seen.size < s.lands.length) return newGame(o);
    const homes = [rnd(s.lands.length)]; while (homes.length <= rivals) { const f = i => Math.min(...homes.map(j => gap(s.lands[i], s.lands[j]))); homes.push(s.lands.map((_, i) => i).filter(i => !homes.includes(i)).reduce((a, b) => f(b) > f(a) ? b : a)); }
    if (homes.some((h, k) => s.lands[h].links.length < 2 || homes.some((j, m) => k < m && s.lands[h].links.includes(j)))) return newGame(o);
    mix(homes); const bag = []; s.lands.forEach((l, i) => {
      if (homes.includes(i)) return Object.assign(l, { own: homes.indexOf(i), castle: true, n: 9 }); const far = Math.min(...homes.map(h => gap(l, s.lands[h])));
      if (!bag.length) bag.push(...mix(['gold', 'camp', 'high', 'tower', null, 'gold'])); l.trait = bag.pop(); l.den = far > 6 && Math.random() < .3; l.n = l.den ? 9 + rnd(4) : far < 4.6 ? 2 + rnd(2) : 4 + rnd(4);
    });
    const kinds = [kind, ...mix(Object.keys(KINDS).filter(k => k !== kind))]; homes.forEach((h, p) => { const pk = p ? styled(kinds[p], points) : { ...perks }; s.kings.push(newKing(p, kinds[p], pk, points)); s.lands[h].n += 2 * (pk.army || 0); s.lands[h].links.filter(j => s.lands[j].own < 0).sort((a, b) => s.lands[a].den - s.lands[b].den).slice(0, pk.land || 0).forEach(j => Object.assign(s.lands[j], { own: p, den: false, n: 4 })); });
    scenery(s); begin(s); return s;
  }
  function scenery(s) { // what stands on each land follows from what it is good for
    s.lands.forEach((l, i) => {
      const T = mix(s.tiles.filter(t => t.d === i)); for (const t of T) { t.g = 'grass'; t.b = null; } tile(s, l.x, l.y).g = 'seat'; for (const k of [1, 2]) { const b = tile(s, l.x - k, l.y - k); if (b?.d === i) b.g = 'lawn'; }
      const free = T.filter(t => t.g === 'grass'), put = (n, f) => free.splice(0, n).forEach(t => Object.assign(t, f)); put(l.trait === 'high' ? 4 : 1, { g: 'rock' }); put(3, { g: 'forest' });
      if (l.castle) { put(2, { b: 'farm' }); put(1, { b: 'barracks' }); } else if (l.trait === 'gold') put(2, { b: 'quarry' }); else if (l.trait === 'camp') put(2, { b: 'barracks' }); else if (l.trait === 'tower') put(1, { b: 'tower' }); else if (!l.trait) put(1, { b: 'farm' }); if (!l.den) put(1, { b: 'farm' });
    });
  }

  /* ---------- who has what ---------- */
  const king = (s, p) => s.kings[p], perk = (s, p, k) => p < 0 ? 0 : s.kings[p].perks[k] || 0, mine = (s, p) => s.lands.map((_, i) => i).filter(i => s.lands[i].own === p), owner = (s, t) => t.d < 0 ? -1 : s.lands[t.d].own;
  const has = (s, p, k) => p >= 0 && KINDS[s.kings[p].kind].ups.slice(0, s.kings[p].ups).some(u => u[0] === k), is = (s, p, kind) => p >= 0 && s.kings[p].kind === kind;
  const pays = l => l.castle ? 8 : l.trait === 'gold' ? 7 : 3, income = (s, p) => Math.round((sum(mine(s, p).map(i => pays(s.lands[i]))) + 2 * perk(s, p, 'rich')) * (is(s, p, 'guild') ? 1.3 : 1) * (p ? LEVEL[s.level].earn * (1 - .09 * Math.max(0, s.kings.length - 3)) : 1));
  const price = (s, p) => has(s, p, 'hire') ? 2 : 3, upCost = (s, p) => { const k = s.kings[p]; return k.ups > 2 ? 0 : Math.ceil(UP_COST[k.ups] * (1 - .1 * perk(s, p, 'study'))); };
  const orders = (s, p) => { const n = mine(s, p).length; return 3 + (n > 5) + (n > 11) + (n > 19) + (n > 29) + has(s, p, 'blitz'); };
  const canRecruit = (s, p, i) => { const l = s.lands[i]; return l.own === p && (l.castle || l.trait === 'camp' || has(s, p, 'roots')); };
  const goalLands = s => Math.ceil(s.lands.length * 2 / 3);
  // rivals' armies are only known roughly: 1 few, 2 some, 3 many, 4 a horde. A decoy makes a land look two steps bigger
  const BANDS = [null, { name: 'Few', lo: 1, hi: 3, mid: 2 }, { name: 'Some', lo: 4, hi: 7, mid: 5.5 }, { name: 'Many', lo: 8, hi: 14, mid: 11 }, { name: 'A horde', lo: 15, hi: 30, mid: 20 }];
  const band = l => clamp((l.n < 4 ? 1 : l.n < 8 ? 2 : l.n < 15 ? 3 : 4) + (l.decoy ? 2 : 0), 1, 4);
  const sees = (s, p, i) => { const l = s.lands[i]; return l.own < 0 || l.own === p || l.known === s.round && !p || l.links.some(j => s.lands[j].own === p && (s.lands[j].trait === 'tower' || has(s, p, 'watch'))); };
  const guess = (s, p, i) => sees(s, p, i) ? s.lands[i].n : BANDS[band(s.lands[i])].mid;
  const publicHand = (s, p, q) => q === p || !has(s, q, 'ghost') ? s.kings[q].hand : fresh(s.kings[q].kind);
  const reach = (s, p, a) => { const L = s.lands, one = new Set(L[a].links), out = new Set(one); if (is(s, p, 'storm')) for (const j of one) for (const k of L[j].links) if (!L[k].castle) out.add(k); out.delete(a); return [...out]; };
  function linked(s, p, a) { const seen = new Set([a]), q = [a]; while (q.length) for (const j of s.lands[q.pop()].links) if (!seen.has(j) && s.lands[j].own === p) { seen.add(j); q.push(j); } seen.delete(a); return [...seen]; }
  function path(s, a, b) { const from = { [a]: -1 }, q = [a]; while (q.length) { const i = q.shift(); if (i === b) { const r = []; for (let k = b; k !== -1; k = from[k]) r.unshift(k); return r; } for (const j of s.lands[i].links) if (!(j in from)) { from[j] = i; q.push(j); } } return [a, b]; }

  /* ---------- battle ---------- */
  const beats = (a, b) => a === 3 ? b >= 0 && b < 3 : a >= 0 && b >= 0 && b < 3 && CARDS[a].beats === b;
  function lead(s, p, n, card, q, m, foe) { // how much the plan is worth to p, fighting q
    let k = 1; if (is(s, p, 'thistle')) k *= .9; if (card >= 0 && card < 3) k *= 1 + .1 * perk(s, p, ['knight', 'archer', 'rider'][card]);
    if (beats(card, foe)) k *= has(s, q, 'overrun') && m >= 2 * n ? 1 : has(s, q, 'steady') ? 1.25 : has(s, p, 'double') ? 2.6 : WIN; else if (card >= 0 && foe < 0) k *= PLAN; return k;
  }
  function fight(s, i, p, n, card, foe, sides = 1, m = s.lands[i].n) { // p attacks land i; m soldiers are at home
    const l = s.lands[i], q = l.own, A = n * (has(s, p, 'backstab') && s.plans[p].orders.some(o => o.k === 'scout' && o.at === i) ? 1.4 : 1) * lead(s, p, n, card, q, m, foe) * (1 + .2 * (sides - 1)), D = m * lead(s, q, m, foe, p, n, card) * 1.15 * (l.castle ? 1.7 : 1) * (l.trait === 'high' ? 1.4 : 1) * (1 + .08 * perk(s, q, 'walls')) * (is(s, q, 'bears') && foe < 0 ? 1.4 : 1);
    const win = A > D, keep = (x, a, b) => Math.max(1, Math.round(x * (1 - .7 * (b / a) ** 1.3))); return { win, left: win ? keep(n, A, D) : Math.floor(n / 4), foe: win ? 0 : keep(m, D, A) };
  }

  /* ---------- orders ---------- */
  const planOf = (s, p) => s.plans[p];
  const weight = (s, p, o, before) => o.k === 'scout' && is(s, p, 'foxes') && !before.some(x => x.k === 'scout') || o.k === 'rally' && has(s, p, 'recall') ? 0 : 1;
  const usedOrders = (s, p) => { const O = s.plans[p].orders; return sum(O.map((o, k) => weight(s, p, o, O.slice(0, k)))); }, left = (s, p) => orders(s, p) - usedOrders(s, p);
  const cards = (s, p) => { const h = [...s.kings[p].hand]; for (const o of s.plans[p].orders) if (o.card >= 0 && !(o.k === 'guard' && has(s, p, 'keep'))) h[o.card]--; return h; };
  const ready = (s, p, i) => s.lands[i].n - sum(s.plans[p].orders.filter(o => o.k === 'go' && o.from === i).map(o => o.n));
  const purse = (s, p) => s.kings[p].gold - sum(Object.values(s.plans[p].recruits)) * price(s, p) - sum(s.plans[p].orders.map(o => o.gold || 0));
  const bribeCost = (s, p, i) => { const l = s.lands[i]; if (l.castle || l.own === p || !l.links.some(j => s.lands[j].own === p)) return 0; return l.own < 0 ? has(s, p, 'bribe') && !l.den ? 15 : 0 : has(s, p, 'turn') ? 15 + 4 * Math.ceil(guess(s, p, i)) : 0; };
  function add(s, p, o) {
    const P = s.plans[p], L = s.lands; if (s.over || left(s, p) < weight(s, p, o, P.orders)) return false; if (o.card >= 0 && cards(s, p)[o.card] < 1 && !(o.k === 'guard' && has(s, p, 'keep') && s.kings[p].hand[o.card] > 0)) return false;
    if (o.k === 'go') { if (L[o.from].own !== p || o.n < 1 || o.n > ready(s, p, o.from) || !(L[o.to].own === p ? linked(s, p, o.from) : reach(s, p, o.from)).includes(o.to)) return false; if (L[o.to].own === p) o.card = -1; }
    if (o.k === 'guard' && (L[o.at].own !== p || P.orders.some(x => x.k === 'guard' && x.at === o.at))) return false; if (o.k === 'decoy' && (L[o.at].own !== p || P.orders.some(x => x.k === 'decoy' && x.at === o.at))) return false; if (o.k === 'rally' && P.orders.some(x => x.k === 'rally')) return false;
    if (o.k === 'bribe') { o.gold = bribeCost(s, p, o.at); if (!o.gold || purse(s, p) < o.gold || P.orders.some(x => x.k === 'bribe' && x.at === o.at)) return false; }
    if (o.k === 'scout') { const l = L[o.at]; if (l.own < 0 || l.own === p || l.known === s.round && !p) return false; if (!p) { l.known = s.round; l.decoySeen = l.decoy; } const q = l.own; if (is(s, p, 'foxes')) { const g = clamp(purse(s, q), 0, 5); s.kings[q].gold -= g; s.kings[p].gold += g; } if (has(s, p, 'sabotage')) { const cut = Math.floor(l.n / 4); l.n -= cut; let over = -ready(s, q, o.at); for (const x of s.plans[q].orders) if (over > 0 && x.k === 'go' && x.from === o.at) { const c = Math.min(over, x.n - 1); x.n -= c; over -= c; } } stat(s, p, 'scouts'); }
    P.orders.push(o); return true;
  }
  const drop = (s, p, k) => { const o = s.plans[p].orders[k]; if (!o || o.k === 'scout') return false; s.plans[p].orders.splice(k, 1); return true; };
  function recruit(s, p, i, n) { const R = s.plans[p].recruits, now = R[i] || 0; if (!canRecruit(s, p, i)) return false; n = clamp(n, -now, Math.floor(Math.max(0, purse(s, p)) / price(s, p))); if (!n) return false; R[i] = now + n; if (!R[i]) delete R[i]; return true; }
  function learn(s, p) { const c = upCost(s, p); if (!c || purse(s, p) < c) return false; s.kings[p].gold -= c; s.kings[p].ups++; return true; }
  const stat = (s, p, k, n = 1) => { if (!p) s.stat[k] = (s.stat[k] || 0) + n; };
  // everything a scout learns about a land: its real army, and what it is about to do
  const secrets = (s, i) => { const q = s.lands[i].own; return q < 0 ? null : { n: s.lands[i].n, decoy: s.lands[i].decoy, more: (s.plans[q].recruits[i] || 0) + sum(s.plans[q].orders.filter(o => o.k === 'go' && o.to === i).map(o => o.n)), guard: s.plans[q].orders.find(o => o.k === 'guard' && o.at === i), goes: s.plans[q].orders.filter(o => o.k === 'go' && o.from === i) }; };

  /* ---------- how a rival thinks: only from what it could really see ---------- */
  function odds(s, p, q, wit) { // chance of each card from q: what is left in the hand, and what q tends to use
    if (q < 0) return [0, 0, 0, 0]; const h = publicHand(s, p, q), u = s.kings[q].used, all = sum(u) || 1, w = h.map((n, k) => n * (k < 3 ? 1 + wit * 3 * (u[k] / all - 1 / 3) : .5)).map(x => Math.max(0, x)), t = sum(w); return t ? w.map(x => x / t) : [0, 0, 0, 0];
  }
  function chance(s, i, p, n, card, sides, dist, guard, m) { let win = 0, lost = 0; const go = (f, w) => { if (!w) return; const r = fight(s, i, p, n, card, f, sides, m); win += w * r.win; lost += w * (n - r.left); }; const t = sum(dist); if (!t) guard = 0; go(-1, 1 - guard); dist.forEach((w, f) => go(f, guard * w)); return { win, lost }; }
  function think(s, p, brain = LEVEL[s.level]) {
    const L = s.lands, k = s.kings[p], own = mine(s, p), P = s.plans[p] = { orders: [], recruits: {} }; if (k.out || !own.length) return;
    const foes = i => reachers(s, p, i), fear = i => Math.max(0, ...foes(i).map(j => guess(s, p, j) * .85)), worth = i => { const l = L[i]; return (l.castle ? 45 : 9) + (l.trait ? 5 : 0) + (l.den ? 6 : 0); };
    if (k.ups < 3 && k.gold >= upCost(s, p) && own.length > 1 + k.ups && Math.random() < .75) learn(s, p); const save = k.ups < 3 && own.every(i => fear(i) < L[i].n * 1.3) && Math.random() < .45 ? k.gold * .6 : 0;
    const spots = own.filter(i => canRecruit(s, p, i)); if (spots.length) { const at = spots.sort((a, b) => (fear(b) - L[b].n + (L[b].castle ? 4 : 0)) - (fear(a) - L[a].n + (L[a].castle ? 4 : 0)))[0]; recruit(s, p, at, Math.floor((k.gold - save) / price(s, p))); }
    const ahead = s.kings.find(q => q.p !== p && !q.out && mine(s, q.p).length > s.lands.length * .42)?.p;
    for (let guardrail = 0; guardrail < 12 && left(s, p) > 0; guardrail++) {
      const H = cards(s, p), picks = H.map((n, c) => n > 0 ? c : -1).filter(c => c >= 0), C = [], O = P.orders, total = sum(H); if (total < 2 && !O.some(o => o.k === 'rally')) C.push([7 - total * 3, { k: 'rally' }]);
      for (const i of own) {
        const f = fear(i), here = ready(s, p, i), spare = here - Math.ceil(L[i].castle ? Math.max(4, f * .75) : f > 0 ? Math.min(f * .4, 5) : 0);
        if (f > 0 && !O.some(o => o.k === 'guard' && o.at === i)) { const q = L[foes(i).sort((a, b) => guess(s, p, b) - guess(s, p, a))[0]].own, dist = odds(s, p, q, brain.wit), m = Math.max(1, here + (P.recruits[i] || 0)), hold = c => dist.reduce((a, w, x) => a + w * !fight(s, i, q, f, x, c, 1, m).win, 0), base = hold(-1), pa = clamp(.25 + (f / m - .8) * .35, .1, .75); for (const c of picks) C.push([(hold(c) - base) * pa * worth(i) * 1.3 + (1 - pa) * .2, { k: 'guard', at: i, card: c }]); }
        if (!f && here > 2) { const to = linked(s, p, i).filter(j => L[j].links.some(x => L[x].own !== p)).sort((a, b) => (fear(b) - L[b].n) - (fear(a) - L[a].n))[0]; if (to !== undefined && !L[i].links.some(x => L[x].own !== p)) C.push([2 + here * .45, { k: 'go', from: i, to, n: here, card: -1 }]); }
        if (spare < 1) continue; for (const j of reach(s, p, i)) {
          const e = L[j], q = e.own; if (q === p) continue; const mates = O.filter(o => o.k === 'go' && o.to === j); if (mates.some(o => o.from === i)) continue; const n = spare + sum(mates.map(o => o.n)), m = guess(s, p, j) + (q < 0 ? 0 : e.castle ? 3 : .5), dist = odds(s, p, q, brain.wit), near = q >= 0 ? clamp(guess(s, p, i) / Math.max(1, m) * .4, .15, .7) : 0, was = mates.length ? chance(s, j, p, n - spare, mates[0].card, mates.length, dist, near, m).win : 0;
          for (const c of mates.length ? [mates[0].card] : [-1, ...picks]) { const r = chance(s, j, p, n, c, mates.length + 1, dist, near, m), v = worth(j) + (q >= 0 ? 4 : 0) + (q === ahead ? 9 : 0); C.push([(r.win - was) * v - (mates.length ? 1 : r.lost * .55) - (c < 0 || mates.length ? 0 : q < 0 ? 1.6 : .5) + (c === k.loves && q >= 0 ? .8 : 0), { k: 'go', from: i, to: j, n: spare, card: c, joined: mates.length > 0 }]); }
        }
      }
      if (is(s, p, 'guild')) for (const j of new Set(own.flatMap(i => L[i].links))) { const g = bribeCost(s, p, j); if (g && purse(s, p) >= g) C.push([worth(j) * .9 - g * .2, { k: 'bribe', at: j }]); }
      if (brain.wit > 0 && s.level !== 'easy' && Math.random() < .12) { const i = own.filter(i => fear(i) > L[i].n)[0]; if (i !== undefined) C.push([3.2, { k: 'decoy', at: i }]); }
      const best = C.map(([v, o]) => [v * (1 + (Math.random() - .5) * brain.noise), o]).sort((a, b) => b[0] - a[0])[0]; if (!best || best[0] < .6) break; const o = best[1]; if (o.joined) o.card = -1; delete o.joined; if (!add(s, p, o)) break;
    }
    if (is(s, p, 'foxes') && p) { const j = pick(own.flatMap(i => L[i].links).filter(j => L[j].own >= 0 && L[j].own !== p)); if (j !== undefined) add(s, p, { k: 'scout', at: j }); }
  }
  const reachers = (s, p, i) => s.lands.map((_, j) => j).filter(j => { const q = s.lands[j].own; return q >= 0 && q !== p && (s.lands[i].links.includes(j) || is(s, q, 'storm') && reach(s, q, j).includes(i)); });

  /* ---------- everything happens at once ---------- */
  function resolve(s) { // changes s, and returns what happened in the order it should be shown
    const L = s.lands, moves = [], fights = [], news = [], K2 = s.kings; if (s.over) return { moves, fights, news };
    for (const k of K2) for (const o of k.out ? [] : s.plans[k.p].orders) { // set off, and commit the cards
      if (o.k === 'go') { o.n = Math.min(o.n, L[o.from].n); L[o.from].n -= o.n; if (o.n > 0) moves.push({ p: k.p, from: o.from, to: o.to, n: o.n, card: o.card, path: path(s, o.from, o.to) }); if (o.card >= 0) k.hand[o.card]--; }
      if (o.k === 'decoy') L[o.at].decoy = true;
    }
    for (const k of K2) if (!k.out) for (const [i, want] of Object.entries(s.plans[k.p].recruits)) { const n = Math.min(want, Math.floor(k.gold / price(s, k.p))); k.gold -= n * price(s, k.p); L[i].n += n; stat(s, k.p, 'trained', n); }
    for (const k of K2) for (const o of k.out ? [] : s.plans[k.p].orders) if (o.k === 'bribe') { const l = L[o.at]; if (k.gold < o.gold) continue; k.gold -= o.gold; const was = l.own; l.own = k.p; l.den = false; if (l.n < 1) l.n = 1; news.push({ k: 'bribe', p: k.p, d: o.at, was }); fights.push({ bribe: true, d: o.at, p: k.p, q: was, after: { own: l.own, n: l.n } }); }
    for (const m of moves) if (L[m.to].own === m.p) { L[m.to].n += m.n; m.friendly = true; }
    const groups = {}; for (const m of moves) if (!m.friendly) { const g = groups[m.to + ':' + m.p] ||= { d: m.to, p: m.p, n: 0, card: -1, from: [], parts: [] }; g.n += m.n; g.from.push(m.from); g.parts.push(m); if (m.card >= 0 && g.card < 0) g.card = m.card; }
    for (const g of mix(Object.values(groups)).sort((a, b) => b.n - a.n)) {
      const l = L[g.d], q = l.own; if (K2[g.p].out) continue; if (q === g.p) { l.n += g.n; continue; }
      const go = q >= 0 && s.plans[q].orders.find(o => o.k === 'guard' && o.at === g.d), foe = go ? go.card : -1; if (go) go.met = true;
      const r = l.n < .5 ? { win: true, left: g.n, foe: 0 } : fight(s, g.d, g.p, g.n, g.card, foe, g.from.length), F = { d: g.d, p: g.p, q, n: g.n, m: l.n, card: g.card, foe, win: r.win, left: r.left, sides: g.from.length, castle: l.castle }; fights.push(F);
      if (g.card >= 0 && g.card < 3) K2[g.p].used[g.card]++; if (foe >= 0 && foe < 3) K2[q].used[foe]++; if (beats(g.card, foe)) stat(s, g.p, 'outguessed'); if (beats(foe, g.card)) stat(s, q, 'outguessed');
      if (r.win) {
        const castle = l.castle, den = l.den; Object.assign(l, { own: g.p, n: r.left + (has(s, g.p, 'spread') ? 3 : 0), castle: false, den: false, decoy: false }); stat(s, g.p, 'taken'); if (den) { K2[g.p].gold += 25; F.chest = true; } if (has(s, g.p, 'raid')) K2[g.p].gold += 10; if (has(s, g.p, 'follow') && g.card >= 0) K2[g.p].hand[g.card]++;
        if (castle && q >= 0) { K2[q].out = true; F.fallen = q; for (const j of mine(s, q)) { L[j].own = -1; L[j].n = Math.max(2, Math.floor(L[j].n / 2)); } F.freed = true; }
      } else { l.n = r.foe + (has(s, q, 'join') ? Math.floor((g.n - r.left) / 2) : 0); let back = r.left; for (const m of g.parts) { const h = L[m.from], share = Math.min(back, Math.ceil(r.left * m.n / g.n)); back -= share; if (h.own === g.p) h.n += share; } stat(s, q, 'held'); }
      F.after = { own: l.own, n: l.n, castle: l.castle };
    }
    for (const k of K2) if (!k.out) { // the round ends
      const own = mine(s, k.p); for (const o of s.plans[k.p].orders) if (o.k === 'guard' && o.met && !has(s, k.p, 'keep') && o.card >= 0) k.hand[o.card]--; // a guard nobody tested keeps its card
      for (const i of own) { const l = L[i]; if (l.trait === 'camp') l.n++; if (k.kind === 'thistle' && l.n < 8) l.n++; if (l.n < 1) l.n = 1; } k.gold += income(s, k.p);
      if (s.plans[k.p].orders.some(o => o.k === 'rally') || !sum(k.hand.slice(0, 3))) k.hand = fresh(k.kind); if (k.kind === 'owls') k.hand[3] = 1;
    }
    for (const l of L) if (l.own < 0 && l.n < 1) l.n = 1; const alive = K2.filter(k => !k.out), big = alive.find(k => mine(s, k.p).length >= goalLands(s));
    if (K2[0].out) s.over = 'lost'; else if (alive.length === 1) s.over = 'won'; else if (big) { s.top = s.top?.p === big.p ? { p: big.p, n: s.top.n + 1 } : { p: big.p, n: 1 }; if (s.top.n > 2) { s.over = big.p ? 'lost' : 'won'; s.why = 'rule:' + big.p; } } else s.top = null;
    s.round++; if (!s.over) begin(s); return { moves, fights, news };
  }
  function begin(s) { // a new round: everyone looks around, then rivals plan in secret
    for (const l of s.lands) { l.decoySeen = false; if (l.own === 0) { l.seen = true; for (const j of l.links) s.lands[j].seen = true; } }
    s.plans = s.kings.map(() => ({ orders: [], recruits: {} })); for (const k of s.kings) if (k.p) think(s, k.p); // decoys planned now will show from the next look
    for (const l of s.lands) l.decoy = false; for (const k of s.kings) if (k.p) for (const o of s.plans[k.p].orders) if (o.k === 'decoy') s.lands[o.at].decoy = true;
  }
  function modernise(s) { // matches from before secret plans: same island, same armies, new rules
    if (s.v >= 5) return s; const o = { v: 5, n: s.n || 19, size: s.size || 'small', points: s.points || 0, level: s.level || 'normal', round: 1, tiles: s.tiles, over: null, why: '', top: null, stat: {}, plans: [], kings: [] };
    o.lands = s.lands.map(l => ({ x: l.x, y: l.y, name: l.name || 'Farhaven', own: l.own, n: Math.max(1, Math.round(l.u ? sum(l.u) : l.n || 1)), trait: ['gold', 'high'].includes(l.trait) ? l.trait : { stone: 'gold', wheat: 'camp', wood: 'tower', horse: 'camp' }[l.trait] || null, castle: !!l.castle, den: !!l.camp, seen: !!l.seen, links: l.links, decoy: false, known: 0 }));
    const kinds = mix(Object.keys(KINDS)), out = p => !o.lands.some(l => l.own === p && l.castle); if (out(0)) { const h = o.lands.find(l => l.own === 0); if (h) h.castle = true; }
    for (let p = 0; p <= s.rivals.length; p++) { const k = newKing(p, kinds[p], {}, 0); k.out = out(p); if (k.out) for (const l of o.lands) if (l.own === p) l.own = -1; o.kings.push(k); } scenery(o); begin(o); return o;
  }
  return { SIZES, COLORS, CARDS, TRAITS, KINDS, PERKS, LEVEL, BANDS, UP_COST, spent, styled, newGame, modernise, tile, king, perk, mine, owner, has, is, income, pays, price, upCost, orders, left, canRecruit, goalLands, band, sees, guess, publicHand, reach, linked, path, beats, fight, planOf, cards, ready, purse, bribeCost, add, drop, recruit, learn, secrets, odds, think, resolve, reachers };
})();
if (typeof module !== 'undefined') module.exports = K;
