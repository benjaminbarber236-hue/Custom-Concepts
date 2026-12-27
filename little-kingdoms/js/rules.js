/* Little Kingdoms: secret plans, then everything happens at once. No DOM in here, so
   tools/simulate.js can play matches in Node. King 0 is the person,
   king s.ally is their teammate. A round goes: rivals plan in secret (think), then the teammate, the person adds
   orders (add), then play() runs it all, stopping to ask for a decision in the middle of a battle. */
const K = (() => {
  const SIZES = { // n: grid width. lands/r: for each number of rivals
    small: { name: 'Small', n: 21, most: 3, lands: [0, 13, 16, 18], r: [0, 9.2, 10, 10.5] },
    medium: { name: 'Medium', n: 27, most: 4, lands: [0, 24, 26, 27, 28], r: [0, 12.3, 12.8, 13, 13.2] },
    large: { name: 'Large', n: 35, most: 5, lands: [0, 41, 43, 44, 45, 45], r: [0, 16.3, 16.7, 17, 17, 17] },
    huge: { name: 'Huge', n: 43, most: 5, lands: [0, 63, 65, 67, 68, 69], r: [0, 20.3, 20.6, 21, 21, 21] },
  };
  const COLORS = ['#2f6bff', '#ff5fb0', '#f0323c', '#9a3df0', '#ff8a00', '#3c4358', '#0e9c8c'];
  // The captains. One can lead an attack or a guard, then rests for a round. Each beats the next one's list entry: knights beat riders, archers beat knights, riders beat archers
  const CARDS = [{ name: 'Knights', beats: 2 }, { name: 'Archers', beats: 0 }, { name: 'Riders', beats: 1 }, { name: 'Trickster', beats: -1 }];
  const TRUE = .8, COPIES = 1, WIN = 2, PLAN = 1.2; // one captain of each kind; strength when you out-guess them; strength against no plan
  const TRAITS = {
    gold: { name: 'Gold vein', d: 'Pays 7 gold each round, not 3.' }, camp: { name: 'Training ground', d: 'Recruit here, and one soldier joins free each round.' },
    high: { name: 'High ground', d: 'Defenders here are 40% stronger.' }, tower: { name: 'Lookout', d: 'See the true size of every army next door.' },
  };
  const UP_COST = [20, 40, 65];
  const KINDS = {
    foxes: { name: 'Shadow Foxes', icon: 'eye', d: 'Your first scout each round is free, and every scout steals 8 gold.', ups: [[['backstab', 'Backstab', 'You fight 40% harder against lands you scouted this round.'], ['loot', 'Deep pockets', 'Every scout steals 16 gold, not 8.']], [['ghost', 'Masks', 'Rivals cannot see which of your captains are resting.'], ['spies', 'Spies', 'Rumors about rivals are always true.']], [['sabotage', 'Sabotage', 'A scouted army loses a quarter of its soldiers.'], ['ambush', 'Ambush', 'Lands you guard hit 40% harder.']]], likes: ['army', 'rider', 'study', 'chest', 'rich'] },
    bears: { name: 'Stone Bears', icon: 'shield', d: 'Lands you do not guard still defend 40% harder.', ups: [[['watch', 'Lookouts', 'See the true size of every army next to you.'], ['stone', 'Great walls', 'Your castle defends 40% harder.']], [['join', 'Open gates', 'Half of the attackers you beat join you.'], ['drill', 'Drill yard', 'Your castle trains 2 free soldiers each round.']], [['keep', 'Old habits', 'Captains who guard never need rest.'], ['ransom', 'Ransom', 'Holding a land against an attack pays 15 gold.']]], likes: ['walls', 'archer', 'rich', 'army', 'study'] },
    storm: { name: 'Storm Riders', icon: 'boot', d: 'You can attack villages two steps away.', ups: [[['raid', 'Plunder', 'Every capture pays 10 gold.'], ['spur', 'War horses', 'You fight 30% harder when riders lead.']], [['follow', 'Momentum', 'A captain who wins an attack needs no rest.'], ['flank', 'Pincers', 'Attacking from more sides helps twice as much.']], [['blitz', 'Thunder', 'One more order every round.'], ['swift', 'Fast hooves', 'Falling back from a battle saves every soldier.']]], likes: ['rider', 'army', 'rich', 'knight', 'chest'] },
    guild: { name: 'Golden Guild', icon: 'gold', d: 'You earn 20% more gold.', ups: [[['bribe', 'Bribes', 'New order: buy a free village next to you for 15 gold.'], ['market', 'Market', 'Earn 6 more gold every round.']], [['turn', 'Turncoats', 'New order: buy a rival village next to you, for 15 gold plus 4 for each soldier.'], ['bank', 'Bank', 'Earn 1 gold for every 5 you have saved, up to 10.']], [['hire', 'Hired swords', 'Soldiers cost 2 gold, not 3.'], ['drill', 'Royal guard', 'Your castle trains 2 free soldiers each round.']]], likes: ['rich', 'chest', 'study', 'land', 'army'] },
    thistle: { name: 'Thistle Folk', icon: 'flag', d: 'Each land grows a soldier every round, up to 8. Your soldiers are 10% weaker.', ups: [[['roots', 'Deep roots', 'Recruit in any of your lands.'], ['sprout', 'Tall crops', 'Your lands grow up to 12 soldiers, not 8.']], [['spread', 'Seeds', 'Every land you capture starts with 3 extra soldiers.'], ['harvest', 'Harvest', 'Each land earns 1 more gold.']], [['overrun', 'Overrun', 'With twice their soldiers, their captain cannot beat yours.'], ['wild', 'Wild blood', 'Your soldiers are 10% stronger, not weaker.']]], likes: ['land', 'army', 'knight', 'rich', 'walls'] },
    owls: { name: 'Moon Owls', icon: 'scroll', d: 'You have a fourth captain, the Trickster, who beats every other captain and never rests.', ups: [[['double', 'Checkmate', 'Beating their captain makes you 2.6 times as strong, not 2.'], ['spies', 'Star gazing', 'Rumors about rivals are always true.']], [['recall', 'Quick minds', 'Your knight captain never needs rest.'], ['two', 'Two tricks', 'Your Trickster can lead twice every round.']], [['steady', 'Cool heads', 'It hardly hurts when their captain beats yours.'], ['teach', 'War school', 'You fight 25% harder whenever a captain leads.']]], likes: ['rich', 'army', 'archer', 'walls', 'chest'] },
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
    easy: { earn: .9, noise: 1.5, wit: 0, second: .2 }, normal: { earn: 1.5, noise: .6, wit: .7, second: .5 }, hard: { earn: 1.95, noise: .2, wit: 1.6, second: .8 },
  };
  const NAMES = ['Oakford', 'Honeywick', 'Pebble Bay', 'Dunmere', 'Foxhollow', 'Brightwater', 'Applecross', 'Thornbury', 'Goosefield', 'Ravenhill', 'Cloverdale', 'Milkwood', 'Stonebridge', 'Puddleton', ...['Amber', 'Bramble', 'Copper', 'Daisy', 'Elder', 'Fern', 'Hazel', 'Ivy', 'Juniper', 'Larch', 'Maple', 'Otter', 'Primrose'].flatMap(a => ['ford', 'wick', 'mere', 'dale'].map(b => a + b))];
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tile = (s, x, y) => x < 0 || y < 0 || x >= s.n || y >= s.n ? null : s.tiles[y * s.n + x], gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const spent = b => sum(Object.entries(b || {}).map(([k, n]) => n * PERKS[k].cost));
  function styled(kind, points) { const b = {}, L = KINDS[kind].likes; for (let r = 0; r < 6; r++) for (const k of L) if ((b[k] || 0) < PERKS[k].max && points >= PERKS[k].cost) { b[k] = (b[k] || 0) + 1; points -= PERKS[k].cost; } return b; }

  /* ---------- a new island ---------- */
  function newKing(p, kind, perks, points) { return { p, kind, perks, points, gold: 12 + 8 * (perks.chest || 0), hand: fresh(kind), used: [0, 0, 0], ups: 0, rest: [0, 0, 0], picks: [], free: false, color: COLORS[p], out: false, loves: rnd(3) }; }
  const fresh = kind => [COPIES, COPIES, COPIES, kind === 'owls' ? 1 : 0];
  function newGame(o = {}) {
    const { level = 'normal', size = 'small', points = 15, kind = 'foxes' } = o, perks = o.perks || styled(kind, points), Z = SIZES[size], rivals = Math.min(o.rivals || 2, Z.most), N = Z.n;
    const want = Z.lands[rivals], mid = (N - 1) / 2, R = Z.r[rivals], ph = Math.random() * 9, wob = Math.min(1.3, N / 19);
    const land = (x, y) => { const dx = x - mid, dy = y - mid, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < R + (Math.sin(a * 3 + ph) * .8 + Math.sin(a * 5 + ph * 2) * .5) * wob; };
    const seats = []; for (let t = 0; t < 9000 && seats.length < want; t++) { const c = { x: rnd(N), y: rnd(N) }; if (land(c.x, c.y) && land(c.x + 1, c.y) && land(c.x - 1, c.y) && land(c.x, c.y + 1) && land(c.x, c.y - 1) && seats.every(q => gap(q, c) > 3.6)) seats.push(c); }
    if (seats.length < want * .92 - .5) return newGame(o);
    const s = { v: 6, ally: 1, ask: null, prize: null, tells: [], called: {}, news: '', n: N, size, points, level, round: 1, tiles: [], lands: [], kings: [], plans: [], over: null, why: '', top: null, stat: {} };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const near = seats.map((c, i) => [gap(c, { x, y }), i]).sort((a, b) => a[0] - b[0])[0]; s.tiles.push({ x, y, d: land(x, y) && near[0] < 4 ? near[1] : -1, g: 'grass', b: null, v: rnd(4) }); }
    const names = mix([...NAMES]); s.lands = seats.map((c, i) => ({ x: c.x, y: c.y, name: names[i], own: -1, n: 0, trait: null, castle: false, den: false, seen: false, links: [], decoy: false, known: 0 }));
    for (const t of s.tiles) if (t.d >= 0) for (const [dx, dy] of [[1, 0], [0, 1]]) { const q = tile(s, t.x + dx, t.y + dy); if (q && q.d >= 0 && q.d !== t.d) { const A = s.lands[t.d], C = s.lands[q.d]; if (!A.links.includes(q.d)) A.links.push(q.d); if (!C.links.includes(t.d)) C.links.push(t.d); } }
    const seen = new Set([0]), q = [0]; while (q.length) for (const j of s.lands[q.pop()].links) if (!seen.has(j)) { seen.add(j); q.push(j); } if (seen.size < s.lands.length) return newGame(o);
    const homes = [rnd(s.lands.length)]; while (homes.length <= rivals) { const f = i => Math.min(...homes.map(j => gap(s.lands[i], s.lands[j]))); homes.push(s.lands.map((_, i) => i).filter(i => !homes.includes(i)).reduce((a, b) => f(b) > f(a) ? b : a)); }
    if (homes.some((h, k) => s.lands[h].links.length < 2 || homes.some((j, m) => k < m && s.lands[h].links.includes(j)))) return newGame(o);
    mix(homes); const pal = mix([...s.lands[homes[0]].links]).find(j => s.lands[j].links.length > 1 && !homes.includes(j) && !homes.slice(1).some(h => s.lands[h].links.includes(j))); if (pal === undefined) return newGame(o); homes.splice(1, 0, pal); const bag = []; s.lands.forEach((l, i) => {
      if (homes.includes(i)) return Object.assign(l, { own: homes.indexOf(i), home: homes.indexOf(i), castle: true, n: 9 }); const far = Math.min(...homes.map(h => gap(l, s.lands[h])));
      if (!bag.length) bag.push(...mix(['gold', 'camp', 'high', 'tower', null, 'gold'])); l.trait = bag.pop(); l.den = far > 6 && Math.random() < .3; l.n = l.den ? 9 + rnd(4) : far < 4.6 ? 2 + rnd(2) : 4 + rnd(4);
    });
    const kinds = [kind, kind, ...mix(Object.keys(KINDS).filter(k => k !== kind))]; homes.forEach((h, p) => { const pk = p ? styled(kinds[p], points) : { ...perks }; s.kings.push(newKing(p, kinds[p], pk, points)); s.lands[h].n += 2 * (pk.army || 0); s.lands[h].links.filter(j => s.lands[j].own < 0).sort((a, b) => s.lands[a].den - s.lands[b].den).slice(0, pk.land || 0).forEach(j => Object.assign(s.lands[j], { own: p, den: false, n: 4 })); });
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
  const same = (s, a, b) => a === b || a >= 0 && b >= 0 && s.ally > 0 && a + b === s.ally && a * b === 0, friend = (s, p) => same(s, 0, p), teamLands = (s, p) => s.lands.filter(l => same(s, l.own, p)).length;
  const king = (s, p) => s.kings[p], perk = (s, p, k) => p < 0 ? 0 : s.kings[p].perks[k] || 0, mine = (s, p) => s.lands.map((_, i) => i).filter(i => s.lands[i].own === p), owner = (s, t) => t.d < 0 ? -1 : s.lands[t.d].own;
  const has = (s, p, k) => p >= 0 && s.kings[p].picks.includes(k), is = (s, p, kind) => p >= 0 && s.kings[p].kind === kind;
  const pays = l => l.castle ? 8 : l.trait === 'gold' ? 7 : 3, income = (s, p) => Math.round((sum(mine(s, p).map(i => pays(s.lands[i]))) + 2 * perk(s, p, 'rich') + (has(s, p, 'market') ? 6 : 0) + (has(s, p, 'harvest') ? mine(s, p).length : 0) + (has(s, p, 'bank') ? Math.min(10, Math.floor(s.kings[p].gold / 5)) : 0)) * (is(s, p, 'guild') ? 1.2 : 1) * (friend(s, p) ? p ? .7 : 1 : LEVEL[s.level].earn * [0, 1.6, 1, .9, .84, .8][s.kings.length - 1 - (s.ally > 0)]));
  const price = (s, p) => has(s, p, 'hire') ? 2 : 3, upCost = (s, p) => { const k = s.kings[p]; return k.ups > 2 ? null : k.free ? 0 : Math.ceil(UP_COST[k.ups] * (1 - .1 * perk(s, p, 'study'))); };
  const orders = (s, p) => { const n = mine(s, p).length; return 3 + (n > 5) + (n > 11) + (n > 19) + (n > 29) + has(s, p, 'blitz'); };
  const canRecruit = (s, p, i) => { const l = s.lands[i]; return l.own === p && (l.castle || l.trait === 'camp' || has(s, p, 'roots')); };
  const goalLands = s => Math.ceil(s.lands.length * 2 / 3);
  // rivals' armies are only known roughly: 1 few, 2 some, 3 many, 4 a horde. A decoy makes a land look two steps bigger
  const BANDS = [null, { name: 'Few', lo: 1, hi: 3, mid: 2 }, { name: 'Some', lo: 4, hi: 7, mid: 5.5 }, { name: 'Many', lo: 8, hi: 14, mid: 11 }, { name: 'A horde', lo: 15, hi: 30, mid: 20 }];
  const band = l => clamp((l.n < 4 ? 1 : l.n < 8 ? 2 : l.n < 15 ? 3 : 4) + (l.decoy ? 2 : 0), 1, 4);
  const sees = (s, p, i) => { const l = s.lands[i]; return l.own < 0 || same(s, l.own, p) || l.known === s.round && friend(s, p) || l.links.some(j => same(s, s.lands[j].own, p) && (s.lands[j].trait === 'tower' || has(s, s.lands[j].own, 'watch'))); };
  const guess = (s, p, i) => sees(s, p, i) ? s.lands[i].n : BANDS[band(s.lands[i])].mid;
  const publicHand = (s, p, q) => q === p || !has(s, q, 'ghost') ? s.kings[q].hand : fresh(s.kings[q].kind);
  const reach = (s, p, a) => { const L = s.lands, one = new Set(L[a].links), out = new Set(one); if (is(s, p, 'storm')) for (const j of one) for (const k of L[j].links) if (!L[k].castle) out.add(k); out.delete(a); return [...out]; };
  function linked(s, p, a) { const seen = new Set([a]), q = [a]; while (q.length) for (const j of s.lands[q.pop()].links) if (!seen.has(j) && same(s, s.lands[j].own, p)) { seen.add(j); q.push(j); } seen.delete(a); return [...seen]; }
  function path(s, a, b) { const from = { [a]: -1 }, q = [a]; while (q.length) { const i = q.shift(); if (i === b) { const r = []; for (let k = b; k !== -1; k = from[k]) r.unshift(k); return r; } for (const j of s.lands[i].links) if (!(j in from)) { from[j] = i; q.push(j); } } return [a, b]; }

  /* ---------- battle ---------- */
  const beats = (a, b) => a === 3 ? b >= 0 && b < 3 : a >= 0 && b >= 0 && b < 3 && CARDS[a].beats === b;
  function lead(s, p, n, card, q, m, foe, late) { // how much the plan is worth to p, fighting q
    let k = 1; const half = x => late ? 1 + (x - 1) * .4 : x; if (is(s, p, 'thistle')) k *= has(s, p, 'wild') ? 1.1 : .9; if (card >= 0 && has(s, p, 'teach')) k *= 1.25; if (card === 2 && has(s, p, 'spur')) k *= 1.3; if (card >= 0 && card < 3) k *= 1 + .1 * perk(s, p, ['knight', 'archer', 'rider'][card]);
    if (beats(card, foe)) k *= half(has(s, q, 'overrun') && m >= 2 * n ? 1 : has(s, q, 'steady') ? 1.25 : has(s, p, 'double') ? 2.6 : WIN); else if (card >= 0 && foe < 0) k *= half(PLAN); return k;
  }
  function fight(s, i, p, n, card, foe, sides = 1, m = s.lands[i].n, late = '') { // late: 'p', 'q' or both changed their card halfway
    // p attacks land i; m soldiers are at home
    const l = s.lands[i], q = l.own, A = n * (has(s, p, 'backstab') && s.plans[p].orders.some(o => o.k === 'scout' && o.at === i) ? 1.4 : 1) * lead(s, p, n, card, q, m, foe, late.includes('p')) * (1 + (has(s, p, 'flank') ? .4 : .2) * (sides - 1)), D = m * lead(s, q, m, foe, p, n, card, late.includes('q')) * 1.15 * (l.castle ? has(s, q, 'stone') ? 2.4 : 1.7 : 1) * (foe >= 0 && has(s, q, 'ambush') ? 1.4 : 1) * (l.trait === 'high' ? 1.4 : 1) * (1 + .08 * perk(s, q, 'walls')) * (is(s, q, 'bears') && foe < 0 ? 1.4 : 1);
    const win = A > D, keep = (x, a, b) => Math.max(1, Math.round(x * (1 - .7 * (b / a) ** 1.3))); return { win, left: win ? keep(n, A, D) : Math.floor(n / 4), foe: win ? 0 : keep(m, D, A) };
  }

  /* ---------- orders ---------- */
  const planOf = (s, p) => s.plans[p];
  const weight = (s, p, o, before) => o.k === 'scout' && is(s, p, 'foxes') && !before.some(x => x.k === 'scout') ? 0 : 1;
  const usedOrders = (s, p) => { const O = s.plans[p].orders; return sum(O.map((o, k) => weight(s, p, o, O.slice(0, k)))); }, left = (s, p) => orders(s, p) - usedOrders(s, p);
  const cards = (s, p) => { const h = [...s.kings[p].hand]; for (const o of s.plans[p].orders) if (o.card >= 0 && !(o.k === 'guard' && has(s, p, 'keep'))) h[o.card]--; return h; };
  const ready = (s, p, i) => s.lands[i].n - sum(s.plans[p].orders.filter(o => o.k === 'go' && o.from === i).map(o => o.n));
  const purse = (s, p) => s.kings[p].gold - sum(Object.values(s.plans[p].recruits)) * price(s, p) - sum(s.plans[p].orders.map(o => o.gold || 0));
  const bribeCost = (s, p, i) => { const l = s.lands[i]; if (l.castle || same(s, l.own, p) || !l.links.some(j => s.lands[j].own === p)) return 0; return l.own < 0 ? has(s, p, 'bribe') && !l.den ? 15 : 0 : has(s, p, 'turn') ? 15 + 4 * Math.ceil(guess(s, p, i)) : 0; };
  function add(s, p, o) {
    const P = s.plans[p], L = s.lands; if (s.over || left(s, p) < weight(s, p, o, P.orders)) return false; if (o.card >= 0 && cards(s, p)[o.card] < 1 && !(o.k === 'guard' && has(s, p, 'keep') && s.kings[p].hand[o.card] > 0)) return false;
    if (o.k === 'go') { if (L[o.from].own !== p || o.n < 1 || o.n > ready(s, p, o.from) || !(same(s, L[o.to].own, p) ? linked(s, p, o.from) : reach(s, p, o.from)).includes(o.to)) return false; if (same(s, L[o.to].own, p)) o.card = -1; }
    if (o.k === 'guard' && (L[o.at].own !== p || P.orders.some(x => x.k === 'guard' && x.at === o.at))) return false; if (o.k === 'decoy' && (L[o.at].own !== p || P.orders.some(x => x.k === 'decoy' && x.at === o.at))) return false;
    if (o.k === 'bribe') { o.gold = bribeCost(s, p, o.at); if (!o.gold || purse(s, p) < o.gold || P.orders.some(x => x.k === 'bribe' && x.at === o.at)) return false; }
    if (o.k === 'scout') { const l = L[o.at]; if (l.own < 0 || same(s, l.own, p) || l.known === s.round && !p) return false; if (!p) { l.known = s.round; l.decoySeen = l.decoy; } const q = l.own; if (is(s, p, 'foxes')) { const g = clamp(purse(s, q), 0, has(s, p, 'loot') ? 16 : 8); s.kings[q].gold -= g; s.kings[p].gold += g; } if (has(s, p, 'sabotage')) { const cut = Math.floor(l.n / 4); l.n -= cut; let over = -ready(s, q, o.at); for (const x of s.plans[q].orders) if (over > 0 && x.k === 'go' && x.from === o.at) { const c = Math.min(over, x.n - 1); x.n -= c; over -= c; } } stat(s, p, 'scouts'); }
    P.orders.push(o); return true;
  }
  const drop = (s, p, k) => { const o = s.plans[p].orders[k]; if (!o || o.k === 'scout') return false; s.plans[p].orders.splice(k, 1); return true; };
  function recruit(s, p, i, n) { const R = s.plans[p].recruits, now = R[i] || 0; if (!canRecruit(s, p, i)) return false; n = clamp(n, -now, Math.floor(Math.max(0, purse(s, p)) / price(s, p))); if (!n) return false; R[i] = now + n; if (!R[i]) delete R[i]; return true; }
  function learn(s, p, j = rnd(2)) { const c = upCost(s, p), k = s.kings[p]; if (c === null || purse(s, p) < c) return false; k.gold -= c; k.free = false; k.picks.push(KINDS[k.kind].ups[k.ups][j][0]); k.ups++; return true; }
  const stat = (s, p, k, n = 1) => { if (!p) s.stat[k] = (s.stat[k] || 0) + n; };
  // everything a scout learns about a land: its real army, and what it is about to do
  const secrets = (s, i) => { const q = s.lands[i].own; return q < 0 ? null : { n: s.lands[i].n, decoy: s.lands[i].decoy, more: (s.plans[q].recruits[i] || 0) + sum(s.plans[q].orders.filter(o => o.k === 'go' && o.to === i).map(o => o.n)), guard: s.plans[q].orders.find(o => o.k === 'guard' && o.at === i), goes: s.plans[q].orders.filter(o => o.k === 'go' && o.from === i) }; };

  function rumor(s, p) { // what people say about a rival's plan. Mostly true
    const O = s.plans[p].orders, h = s.kings[p].hand, n = [0, 1, 2, 3].map(c => sum(O.filter(o => o.card === c).map(o => o.n || 4))), top = Math.max(...n), go = O.filter(o => o.k === 'go' && !same(s, s.lands[o.to].own, p)).sort((a, b) => b.n - a.n)[0]; let card = top ? n.indexOf(top) : -1, at = go ? go.to : -1;
    if (!has(s, 0, 'spies') && Math.random() > TRUE) { const c = [0, 1, 2].filter(c => h[c] > 0 && c !== card); if (c.length) card = pick(c); const near = mine(s, p).flatMap(i => s.lands[i].links).filter(j => !same(s, s.lands[j].own, p)); if (near.length) at = pick(near); } return { card, at };
  }

  /* ---------- how a rival thinks: only from what it could really see ---------- */
  function odds(s, p, q, wit) { // chance of each card from q: what is left in the hand, what q tends to use, and the rumor about it
    if (q < 0) return [0, 0, 0, 0]; const h = publicHand(s, p, q), u = s.kings[q].used, all = sum(u) || 1, w = h.map((n, k) => n * (k < 3 ? 1 + wit * 3 * (u[k] / all - 1 / 3) : .5)).map(x => Math.max(0, x)), t = sum(w), e = t ? w.map(x => x / t) : [0, 0, 0, 0], T = s.tells[q]; if (!t || !T || T.card < 0 || !w[T.card] || w[T.card] === t) return e; const sure = p >= 0 && has(s, p, 'spies') ? 1 : TRUE; return e.map((x, c) => c === T.card ? sure : (1 - sure) * x / (1 - e[T.card]));
  }
  function chance(s, i, p, n, card, sides, dist, guard, m) { let win = 0, lost = 0; const go = (f, w) => { if (!w) return; const r = fight(s, i, p, n, card, f, sides, m); win += w * r.win; lost += w * (n - r.left); }; const t = sum(dist); if (!t) guard = 0; go(-1, 1 - guard); dist.forEach((w, f) => go(f, guard * w)); return { win, lost }; }
  function think(s, p, brain = p === s.ally ? { noise: .4, wit: .6 } : LEVEL[s.level], again = false) {
    const L = s.lands, k = s.kings[p], own = mine(s, p), P = s.plans[p] = { orders: [], recruits: {} }; if (k.out || !own.length) return;
    const foes = i => reachers(s, p, i), fear = i => Math.max(0, ...foes(i).map(j => guess(s, p, j) * .85)), worth = i => { const l = L[i]; return (l.castle ? 45 : 9) + (l.trait ? 5 : 0) + (l.den ? 6 : 0) + (s.prize?.d === i ? s.prize.at - s.round < 2 ? 18 : 8 : 0) + (l.home === s.ally && s.ally > 0 && friend(s, p) && s.kings[s.ally].out ? 20 : 0); };
    if (!again && k.ups < 3 && k.gold >= upCost(s, p) && own.length > 1 + k.ups && Math.random() < .75) learn(s, p); const save = k.ups < 3 && own.every(i => fear(i) < L[i].n * 1.3) && Math.random() < .45 ? k.gold * .6 : 0;
    const spots = own.filter(i => canRecruit(s, p, i)); if (spots.length) { const at = spots.sort((a, b) => (fear(b) - L[b].n + (L[b].castle ? 4 : 0)) - (fear(a) - L[a].n + (L[a].castle ? 4 : 0)))[0]; recruit(s, p, at, Math.floor((k.gold - save) / price(s, p))); }
    if (p === s.ally) teamwork(s, own, fear); const ahead = s.kings.find(q => !same(s, q.p, p) && !q.out && teamLands(s, q.p) > s.lands.length * (friend(s, q.p) ? .3 : .42))?.p;
    for (let guardrail = 0; guardrail < 12 && left(s, p) > 0; guardrail++) {
      const H = cards(s, p), picks = H.map((n, c) => n > 0 ? c : -1).filter(c => c >= 0), C = [], O = P.orders;
      for (const i of own) {
        const f = fear(i), here = ready(s, p, i), spare = here - Math.ceil(L[i].castle ? Math.max(4, f * .75) : f > 0 ? Math.min(f * .4, 5) : 0);
        if (f > 0 && !O.some(o => o.k === 'guard' && o.at === i)) { const q = L[foes(i).sort((a, b) => guess(s, p, b) - guess(s, p, a))[0]].own, dist = odds(s, p, q, brain.wit), m = Math.max(1, here + (P.recruits[i] || 0)), hold = c => dist.reduce((a, w, x) => a + w * !fight(s, i, q, f, x, c, 1, m).win, 0), base = hold(-1), pa = clamp(.25 + (f / m - .8) * .35, .1, .75); for (const c of picks) C.push([(hold(c) - base) * pa * worth(i) * 1.3 + (1 - pa) * .2, { k: 'guard', at: i, card: c }]); }
        if (!f && here > 2) { const to = linked(s, p, i).filter(j => L[j].own === p && L[j].links.some(x => !same(s, L[x].own, p))).sort((a, b) => (fear(b) - L[b].n) - (fear(a) - L[a].n))[0]; if (to !== undefined && !L[i].links.some(x => !same(s, L[x].own, p))) C.push([2 + here * .45, { k: 'go', from: i, to, n: here, card: -1 }]); }
        if (spare < 1) continue; for (const j of reach(s, p, i)) {
          const e = L[j], q = e.own; if (same(s, q, p)) continue; const mates = O.filter(o => o.k === 'go' && o.to === j); if (mates.some(o => o.from === i)) continue; const n = spare + sum(mates.map(o => o.n)), m = guess(s, p, j) + (q < 0 ? 0 : e.castle ? 3 : .5), dist = odds(s, p, q, brain.wit), near = q >= 0 ? clamp(guess(s, p, i) / Math.max(1, m) * .4, .15, .7) : 0, was = mates.length ? chance(s, j, p, n - spare, mates[0].card, mates.length, dist, near, m).win : 0;
          for (const c of mates.length ? [mates[0].card] : [-1, ...picks]) { const r = chance(s, j, p, n, c, mates.length + 1, dist, near, m), v = worth(j) + (q >= 0 ? 4 : 0) + (ahead !== undefined && same(s, q, ahead) ? 9 : 0); C.push([(r.win - was) * v - (mates.length ? 1 : r.lost * .55) - (c < 0 || mates.length ? 0 : q < 0 ? 1.6 : .5) + (c === k.loves && q >= 0 ? .8 : 0), { k: 'go', from: i, to: j, n: spare, card: c, joined: mates.length > 0 }]); }
        }
      }
      if (is(s, p, 'guild')) for (const j of new Set(own.flatMap(i => L[i].links))) { const g = bribeCost(s, p, j); if (g && purse(s, p) >= g) C.push([worth(j) * .9 - g * .2, { k: 'bribe', at: j }]); }
      if (brain.wit > 0 && s.level !== 'easy' && Math.random() < .12) { const i = own.filter(i => fear(i) > L[i].n)[0]; if (i !== undefined) C.push([3.2, { k: 'decoy', at: i }]); }
      const best = C.map(([v, o]) => [v * (1 + (Math.random() - .5) * brain.noise), o]).sort((a, b) => b[0] - a[0])[0]; if (!best || best[0] < .6) break; const o = best[1]; if (o.joined) o.card = -1; delete o.joined; if (!add(s, p, o)) break;
    }
    if (is(s, p, 'foxes') && !friend(s, p)) { const j = pick(own.flatMap(i => L[i].links).filter(j => L[j].own >= 0 && L[j].own !== p)); if (j !== undefined) add(s, p, { k: 'scout', at: j }); }
  }
  function teamwork(s, own, fear) { // the teammate: does what you asked, and comes when you are in trouble
    const p = s.ally, L = s.lands, spare = i => ready(s, p, i) - (L[i].castle ? 4 : 1), best = d => own.filter(i => i !== d && spare(i) > 0 && (same(s, L[d].own, p) ? linked : reach)(s, p, i).includes(d)).sort((a, b) => spare(b) - spare(a))[0]; s.news = '';
    if (s.ask !== null) { const d = s.ask, i = best(d); if (i === undefined) s.news = 'no'; else { const h = cards(s, p), dist = odds(s, p, L[d].own, 1), c = L[d].own < 0 || friend(s, L[d].own) ? -1 : [0, 1, 2, 3].filter(c => h[c] > 0).sort((a, b) => sum(dist.map((w, f) => w * (beats(b, f) - beats(f, b)))) - sum(dist.map((w, f) => w * (beats(a, f) - beats(f, a)))))[0] ?? -1; add(s, p, { k: 'go', from: i, to: d, n: spare(i), card: c }); s.news = 'ask'; } return; }
    const risk = i => Math.max(0, ...reachers(s, 0, i).map(j => guess(s, p, j))) / L[i].n, yours = mine(s, 0).filter(i => risk(i) > (L[i].castle ? 1.4 : 2.2)).sort((a, b) => L[b].castle - L[a].castle || risk(b) - risk(a))[0], hers = own.filter(i => fear(i) > L[i].n * (L[i].castle ? 1.3 : 2.2)).sort((a, b) => L[b].castle - L[a].castle)[0];
    if (hers !== undefined && L[hers].castle) { s.news = 'help:' + hers; return; } if (yours !== undefined) { const i = best(yours); if (i !== undefined) { const n = Math.ceil(spare(i) * .6); add(s, p, { k: 'go', from: i, to: yours, n, card: -1 }); s.news = `send:${yours}:${n}`; return; } } if (hers !== undefined) s.news = 'help:' + hers;
  }
  const askable = (s, d) => { const p = s.ally; return p > 0 && !s.kings[p].out && s.lands[d].own !== p && mine(s, p).some(i => s.lands[i].n > (s.lands[i].castle ? 4 : 1) && (same(s, s.lands[d].own, p) ? linked : reach)(s, p, i).includes(d)); };
  function ask(s, d) { s.ask = s.ask === d ? null : d; think(s, s.ally, undefined, true); } // she plans again with your wish in mind
  const reachers = (s, p, i) => s.lands.map((_, j) => j).filter(j => { const q = s.lands[j].own; return q >= 0 && !same(s, q, p) && (s.lands[i].links.includes(j) || is(s, q, 'storm') && reach(s, q, j).includes(i)); });

  /* ---------- everything happens at once ---------- */
  const spare = (s, p) => { const h = [...s.kings[p].hand]; for (const o of s.plans[p].orders) if (o.k === 'guard' && o.card >= 0) h[o.card]--; return h; }; // cards not promised to a guard
  function choices(s, F, r) { // what the person can do in the middle of a battle. left: soldiers their side keeps
    const att = friend(s, F.p), me = att ? F.p : F.q, foe = att ? F.q : F.p, L = s.lands, show = (id, x, o) => ({ id, win: att === x.win, left: att ? x.left : x.foe, ...o }), out = [show('on', r)], h = spare(s, 0);
    const run = (n, m, a, b, sides, late = F.late) => fight(s, F.d, F.p, n, a, b, sides, m, late), mineLate = F.late + (att ? 'p' : 'q');
    if (!me) { const c = [0, 1, 2, 3].filter(c => h[c] > 0 && c !== (att ? F.card : F.foe)).map(c => show('card', att ? run(F.n, F.m, c, F.foe, F.sides, mineLate) : run(F.n, F.m, F.card, c, F.sides, mineLate), { card: c })).filter(x => x.win > out[0].win || x.win === out[0].win && x.left > out[0].left).sort((a, b) => b.win - a.win || b.left - a.left)[0]; if (c) out.push(c); }
    const pal = me ? 0 : s.ally; if (pal >= 0 && !s.kings[pal].out && !s.called[pal]) { const from = L[F.d].links.filter(j => L[j].own === pal && L[j].n > 2).sort((a, b) => L[b].n - L[a].n)[0]; if (from !== undefined) { const n = Math.floor(L[from].n * (L[from].castle ? .35 : .5)); const x = n && show('help', att ? run(F.n + n, F.m, F.card, F.foe, F.sides + 1) : run(F.n, F.m + n, F.card, F.foe, F.sides), { from, n, p: pal }); if (x && (x.win && !out[0].win || x.win && x.left > out[0].left)) out.push(x); } }
    if (!me) { const some = x => has(s, 0, 'swift') ? x : Math.floor(x * .7); if (att) out.push({ id: 'back', win: false, left: some(F.n) }); else { const to = L[F.d].castle ? undefined : L[F.d].links.filter(j => friend(s, L[j].own)).sort((a, b) => !!L[a].own - !!L[b].own)[0]; if (to !== undefined && some(F.m) > 0) out.push({ id: 'back', win: false, left: some(F.m), to }); } }
    return out;
  }
  // Runs the round. Yields { k: 'moves' }, then for each fight an optional { k: 'ask', F, opts } (send back a choice) and { k: 'done', F }
  function* play(s) {
    const L = s.lands, moves = [], K2 = s.kings; if (s.over) return; s.called = {}; const alive = () => K2.filter(k => !k.out);
    for (const k of alive()) for (const o of s.plans[k.p].orders) { // set off, and commit the cards
      if (o.k === 'go') { o.n = Math.min(o.n, L[o.from].n); L[o.from].n -= o.n; if (o.n > 0) moves.push({ p: k.p, from: o.from, to: o.to, n: o.n, card: o.card, path: path(s, o.from, o.to), friendly: same(s, L[o.to].own, k.p) }); if (o.card >= 0) k.hand[o.card]--; }
      if (o.k === 'decoy') L[o.at].decoy = true;
    }
    for (const k of alive()) for (const [i, want] of Object.entries(s.plans[k.p].recruits)) { const n = Math.min(want, Math.floor(k.gold / price(s, k.p))); k.gold -= n * price(s, k.p); L[i].n += n; stat(s, k.p, 'trained', n); }
    yield { k: 'moves', moves };
    for (const k of alive()) for (const o of s.plans[k.p].orders) if (o.k === 'bribe') { const l = L[o.at]; if (k.gold < o.gold || same(s, l.own, k.p)) continue; k.gold -= o.gold; const q = l.own; l.own = k.p; l.den = false; if (l.n < 1) l.n = 1; yield { k: 'done', F: { bribe: true, d: o.at, p: k.p, q } }; }
    for (const m of moves) { m.friendly = same(s, L[m.to].own, m.p); if (m.friendly) L[m.to].n += m.n; }
    const groups = {}; for (const m of moves) if (!m.friendly) { const g = groups[m.to + ':' + (friend(s, m.p) ? 0 : m.p)] ||= { d: m.to, p: m.p, n: 0, card: -1, parts: [] }; if (!m.p) g.p = 0; g.n += m.n; g.parts.push(m); if (m.card >= 0 && (g.card < 0 || !m.p)) g.card = m.card; }
    const all = mix(Object.values(groups)), ours = g => all.some(x => x.d === g.d && (friend(s, x.p) || friend(s, L[x.d].own))); all.forEach(g => { g.late = ours(g); });
    for (const g of all.sort((a, b) => a.late - b.late || b.n - a.n)) {
      const l = L[g.d], q = l.own, p = g.p; if (K2[p].out) continue; if (same(s, q, p)) { l.n += g.n; continue; }
      const go = q >= 0 && s.plans[q].orders.find(o => o.k === 'guard' && o.at === g.d); if (go) go.met = true;
      const F = { d: g.d, p, q, n: g.n, m: l.n, card: g.card, foe: go ? go.card : -1, sides: g.parts.length, castle: l.castle, high: l.trait === 'high', first: null, late: '' }, run = () => F.m < .5 ? { win: true, left: F.n, foe: 0 } : fight(s, F.d, p, F.n, F.card, F.foe, F.sides, F.m, F.late); let r = run(), back = null;
      F.first = { card: F.card, foe: F.foe, n: F.n, m: F.m }; const used = (k, c) => { if (c >= 0 && c < 3) K2[k].used[c]++; }; used(p, F.card); if (q >= 0) used(q, F.foe);
      const att = friend(s, p); if (q >= 0 && F.m >= .5 && (att || friend(s, q))) {
        F.big = true; const en = att ? q : p, h = spare(s, en); if (att === r.win && Math.random() < LEVEL[s.level].second) for (const c of mix([0, 1, 2, 3])) { if (h[c] < 1 || F.swap !== undefined) continue; const was = att ? F.foe : F.card; if (att) F.foe = c; else F.card = c; F.late = att ? 'q' : 'p'; const x = run(); if (x.win !== r.win) { r = x; F.swap = c; K2[en].hand[c]--; used(en, c); } else { F.late = ''; if (att) F.foe = was; else F.card = was; } }
        const opts = choices(s, F, r), safe = opts[0].win && opts[0].left > (att ? F.n : F.m) * .7, mineF = !(att ? p : q); F.mid = { win: r.win, left: r.left, foe: r.foe };
        if (opts.length > 1 && !safe && (mineF || !opts[0].win)) {
          const say = yield { k: 'ask', F, opts }, c = opts.find(o => o.id === say) || opts[0]; F.did = c.id; if (c.id === 'card') { K2[0].hand[c.card]--; used(0, c.card); F.late += att ? 'p' : 'q'; if (att) F.card = c.card; else F.foe = c.card; r = run(); }
          if (c.id === 'help') { s.called[c.p] = 1; L[c.from].n -= c.n; F.help = { p: c.p, n: c.n, from: c.from }; if (att) { F.n += c.n; F.sides++; g.parts.push({ p: c.p, from: c.from, n: c.n }); } else F.m += c.n; r = run(); stat(s, 0, 'teamwork'); }
          if (c.id === 'back') { back = c; r = att ? { win: false, left: c.left, foe: Math.max(1, Math.round(F.m * .9)) } : { win: true, left: Math.max(1, Math.round(F.n * .95)), foe: 0 }; }
        }
      }
      Object.assign(F, { win: r.win, left: r.left, rest: r.foe }); if (beats(F.card, F.foe)) stat(s, p, 'outguessed'); if (beats(F.foe, F.card)) stat(s, q, 'outguessed');
      if (r.win) {
        const castle = l.castle; if (back && !att) L[back.to].n += back.left; if (l.den) { K2[p].gold += 25; F.chest = true; } Object.assign(l, { own: p, n: Math.max(1, r.left + (has(s, p, 'spread') ? 3 : 0)), castle: false, den: false, decoy: false }); stat(s, p, 'taken'); if (has(s, p, 'raid')) K2[p].gold += 10; if (has(s, p, 'follow') && F.card >= 0) K2[p].hand[F.card]++;
        if (castle && q >= 0) { K2[q].out = true; F.fallen = q; const hers = q === s.ally; for (const j of mine(s, q)) { L[j].own = hers ? 0 : -1; L[j].n = hers ? Math.max(1, L[j].n) : Math.max(2, Math.floor(L[j].n / 2)); } }
        if (s.ally > 0 && l.home === s.ally && K2[s.ally].out && friend(s, p)) { Object.assign(l, { own: s.ally, castle: true }); K2[s.ally].out = false; F.rescued = true; }
      } else { l.n = Math.max(1, r.foe) + (has(s, q, 'join') ? Math.floor((F.n - r.left) / 2) : 0); if (has(s, q, 'ransom')) K2[q].gold += 15; let rest = r.left; for (const m of g.parts) { const h = L[m.from], share = Math.min(rest, Math.ceil(r.left * m.n / F.n)); rest -= share; if (same(s, h.own, m.p)) h.n += share; } stat(s, q, 'held'); }
      yield { k: 'done', F }; if (K2[0].out) { s.over = 'lost'; return; }
    }
    for (const k of alive()) { // the round ends
      const own = mine(s, k.p), O = s.plans[k.p].orders; for (const o of O) if (o.k === 'guard' && o.met && !has(s, k.p, 'keep') && o.card >= 0) k.hand[o.card]--; // a guard nobody tested keeps its card
      for (const i of own) { const l = L[i]; if (l.trait === 'camp') l.n++; if (l.castle && has(s, k.p, 'drill')) l.n += 2; if (k.kind === 'thistle' && l.n < (has(s, k.p, 'sprout') ? 12 : 8)) l.n++; if (l.n < 1) l.n = 1; } k.gold += income(s, k.p);
      for (const c of [0, 1, 2]) { if (k.hand[c] < 1 && !k.rest[c]) k.rest[c] = s.round + 2; if (k.rest[c] && k.rest[c] <= s.round + 1) { k.rest[c] = 0; k.hand[c] = 1; } if (k.hand[c] > 1) k.hand[c] = 1; } if (has(s, k.p, 'recall')) { k.hand[0] = 1; k.rest[0] = 0; } if (k.kind === 'owls') k.hand[3] = has(s, k.p, 'two') ? 2 : 1;
    }
    for (const l of L) if (l.own < 0 && l.n < 1) l.n = 1;
    if (s.prize && s.round >= s.prize.at) { const z = s.prize, o = L[z.d].own; s.prize = null; if (o >= 0) { const k = K2[o]; let kind = z.kind; if (kind === 'lesson' && k.ups + k.free > 2) kind = 'gold'; if (kind === 'gold') k.gold += 30; if (kind === 'army') L[z.d].n += 8; if (kind === 'lesson') k.free = true; yield { k: 'done', F: { prize: kind, d: z.d, p: o, q: o } }; } else yield { k: 'done', F: { prize: null, d: z.d, p: -1, q: -1 } }; }
    const big = alive().find(k => teamLands(s, k.p) >= goalLands(s)); if (!alive().some(k => !friend(s, k.p))) s.over = 'won'; else if (big) { s.top = s.top?.p === big.p ? { p: big.p, n: s.top.n + 1 } : { p: big.p, n: 1 }; if (s.top.n > 2) { s.over = friend(s, big.p) ? 'won' : 'lost'; s.why = 'rule:' + big.p; } } else s.top = null;
    s.round++; if (!s.over) begin(s);
  }
  function resolve(s, decide = () => 'on') { const out = [], G = play(s); let x = G.next(); while (!x.done) { out.push(x.value); x = G.next(x.value.k === 'ask' ? decide(s, x.value.F, x.value.opts) : undefined); } return out; }
  function begin(s) { // a new round: everyone looks around, rivals plan in secret, then the teammate plans with you
    s.ask = null; s.tells = []; for (const l of s.lands) { l.decoySeen = false; if (friend(s, l.own)) { l.seen = true; for (const j of l.links) s.lands[j].seen = true; } }
    if (!s.prize && s.ally > 0) { const far = l => { const d = s.lands.filter(x => x.castle).map(x => gap(x, l)); return Math.max(...d) - Math.min(...d) - (l.own < 0 ? 2 : 0) + Math.random() * 3; }, c = s.lands.map((_, i) => i).filter(i => !s.lands[i].castle && s.last !== i).sort((a, b) => far(s.lands[a]) - far(s.lands[b]))[0]; if (c !== undefined) { s.prize = { d: c, at: s.round + 3, kind: pick(['gold', 'army', 'lesson']) }; s.last = c; s.lands[c].seen = true; } }
    s.plans = s.kings.map(() => ({ orders: [], recruits: {} })); const R = s.kings.filter(k => !friend(s, k.p) && !k.out); for (const k of R) think(s, k.p); for (const k of R) s.tells[k.p] = rumor(s, k.p);
    for (const l of s.lands) l.decoy = false; for (const k of R) for (const o of s.plans[k.p].orders) if (o.k === 'decoy') s.lands[o.at].decoy = true; // decoys planned now show from this look
    if (s.ally > 0 && !s.kings[s.ally].out) think(s, s.ally);
  }
  function modernise(s) { // matches from before secret plans: same island, same armies, new rules
    if (s.v === 5) { s.v = 6; Object.assign(s, { ally: -1, ask: null, prize: null, tells: [], called: {}, news: '' }); for (const k of s.kings) Object.assign(k, { free: false, hand: fresh(k.kind), rest: [0, 0, 0], color: COLORS[k.p ? k.p + 1 : 0], picks: KINDS[k.kind].ups.slice(0, k.ups).map(u => u[0][0]) }); begin(s); return s; }
    if (s.v >= 6) return s; const o = { v: 6, ally: -1, ask: null, prize: null, tells: [], called: {}, news: '', n: s.n || 19, size: s.size || 'small', points: s.points || 0, level: s.level || 'normal', round: 1, tiles: s.tiles, over: null, why: '', top: null, stat: {}, plans: [], kings: [] };
    o.lands = s.lands.map(l => ({ x: l.x, y: l.y, name: l.name || 'Farhaven', own: l.own, n: Math.max(1, Math.round(l.u ? sum(l.u) : l.n || 1)), trait: ['gold', 'high'].includes(l.trait) ? l.trait : { stone: 'gold', wheat: 'camp', wood: 'tower', horse: 'camp' }[l.trait] || null, castle: !!l.castle, den: !!l.camp, seen: !!l.seen, links: l.links, decoy: false, known: 0 }));
    const kinds = mix(Object.keys(KINDS)), out = p => !o.lands.some(l => l.own === p && l.castle); if (out(0)) { const h = o.lands.find(l => l.own === 0); if (h) h.castle = true; }
    for (let p = 0; p <= s.rivals.length; p++) { const k = newKing(p, kinds[p], {}, 0); k.color = COLORS[p ? p + 1 : 0]; k.out = out(p); if (k.out) for (const l of o.lands) if (l.own === p) l.own = -1; o.kings.push(k); } scenery(o); begin(o); return o;
  }
  return { SIZES, COLORS, CARDS, TRAITS, KINDS, PERKS, LEVEL, BANDS, UP_COST, spent, styled, newGame, modernise, tile, king, perk, mine, owner, is, income, pays, price, upCost, orders, left, canRecruit, goalLands, band, sees, guess, publicHand, reach, linked, path, beats, fight, planOf, cards, ready, purse, bribeCost, add, drop, recruit, learn, secrets, odds, think, resolve, reachers, play, same, friend, teamLands, ask, askable, TRUE, has };
})();
if (typeof module !== 'undefined') module.exports = K;
