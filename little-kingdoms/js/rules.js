/* Little Kingdoms: secret plans, then everything happens at once. No DOM in here, so
   tools/simulate.js can play matches in Node. King 0 is the person, king s.ally their teammate, who lives on
   the other island. An army is [knights, archers, riders, catapults]. A round goes: rivals plan in secret (think),
   then the teammate, the person adds orders (add), then play() runs it all, stopping for decisions in battles. */
const K = (() => {
  const SIZES = { // n: grid width. lands/r: lands on each island and its radius, by kingdoms living there
    small: { name: 'Small', n: 31, most: 3, lands: [0, 5, 8, 9], r: [0, 6, 7.2, 7.7] },
    medium: { name: 'Medium', n: 37, most: 4, lands: [0, 8, 12, 14], r: [0, 7.5, 8.9, 9.5] },
    large: { name: 'Large', n: 45, most: 5, lands: [0, 14, 20, 22, 23], r: [0, 9.5, 11.4, 11.9, 12] },
    huge: { name: 'Huge', n: 53, most: 5, lands: [0, 20, 29, 32, 33], r: [0, 11.6, 13.9, 14.4, 14.6] },
  };
  const COLORS = ['#2f6bff', '#ff5fb0', '#f0323c', '#9a3df0', '#ff8a00', '#3c4358', '#0e9c8c'];
  // reach: how many steps before the armies meet a soldier can already hit. up: what battle points can improve
  const UNITS = [
    { id: 'k', name: 'Knights', one: 'knight', pow: 1, hp: 1.3, reach: 0, cost: 3, good: [2], d: 'Tough. They stop riders.', up: ['Shields', n => `Arrows and rocks hurt them ${n * 25}% less`] },
    { id: 'a', name: 'Archers', one: 'archer', pow: .85, hp: .8, reach: 2, cost: 3, good: [0], d: 'They shoot over the front line. Good against knights.', up: ['Range', n => `They start shooting ${n} step${n > 1 ? 's' : ''} sooner${n > 1 ? ', and hit lands 2 away' : ''}`] },
    { id: 'r', name: 'Riders', one: 'rider', pow: 1.25, hp: 1.1, reach: 1, cost: 4, good: [1, 3], d: 'They charge archers and catapults.', up: ['Speed', n => `They strike ${n} step${n > 1 ? 's' : ''} sooner`] },
    { id: 'c', name: 'Catapults', one: 'catapult', pow: 1.7, hp: .8, reach: 3, cost: 5, good: [], d: 'They smash castles from far away.', up: ['Range', n => `They start firing ${n} step${n > 1 ? 's' : ''} sooner${n > 1 ? ', and hit lands 3 away' : ''}`] },
  ];
  const GOOD = 1.6, STEP = .16;
  const TRAITS = {
    gold: { name: 'Gold vein', d: 'Pays 7 gold each round, not 3.' }, camp: { name: 'Training ground', d: 'Train here, and one knight joins free each round.' },
    high: { name: 'High ground', d: 'Defenders here are 30% tougher.' }, tower: { name: 'Lookout', d: 'See the true army of every land next door.' },
  };
  const UP_COST = [20, 40, 65];
  const KINDS = {
    foxes: { name: 'Shadow Foxes', icon: 'eye', unit: 1, d: 'Your first scout each round is free, and every scout steals 8 gold.', ups: [[['backstab', 'Backstab', 'You fight 30% harder against lands you scouted this round.'], ['loot', 'Deep pockets', 'Every scout steals 16 gold, not 8.']], [['ghost', 'Smoke', 'Rivals think your armies are much bigger than they are.'], ['spies', 'Spies', 'Rumors about rivals are always true.']], [['sabotage', 'Sabotage', 'A scouted army loses a quarter of its soldiers.'], ['ambush', 'Ambush', 'Lands that dig in hit 40% harder.']]] },
    bears: { name: 'Stone Bears', icon: 'shield', unit: 0, d: 'Your lands are 25% tougher to take.', ups: [[['watch', 'Lookouts', 'See the true army of every land next to you.'], ['stone', 'Great walls', 'Your castle is 40% tougher.']], [['join', 'Open gates', 'A third of the attackers you beat join you.'], ['drill', 'Drill yard', 'Your castle trains 2 free knights each round.']], [['keep', 'Old habits', 'Digging in uses no order.'], ['ransom', 'Ransom', 'Holding a land against an attack pays 15 gold.']]] },
    storm: { name: 'Storm Riders', icon: 'boot', unit: 2, d: 'You can attack villages two steps away.', ups: [[['raid', 'Plunder', 'Every capture pays 10 gold.'], ['spur', 'War horses', 'Your riders hit 25% harder.']], [['follow', 'Momentum', 'Two riders join every land you capture.'], ['flank', 'Pincers', 'Attacking from more sides helps twice as much.']], [['blitz', 'Thunder', 'One more order every round.'], ['swift', 'Fast hooves', 'Falling back from a battle saves every soldier.']]] },
    guild: { name: 'Golden Guild', icon: 'gold', unit: 0, d: 'You earn 20% more gold.', ups: [[['bribe', 'Bribes', 'New order: buy a free village next to you for 15 gold.'], ['market', 'Market', 'Earn 6 more gold every round.']], [['turn', 'Turncoats', 'New order: buy a rival village next to you, for 15 gold plus 4 for each soldier.'], ['bank', 'Bank', 'Earn 1 gold for every 5 you have saved, up to 10.']], [['hire', 'Hired swords', 'Every soldier costs 1 gold less.'], ['drill', 'Royal guard', 'Your castle trains 2 free knights each round.']]] },
    thistle: { name: 'Thistle Folk', icon: 'flag', unit: 0, d: 'Each land grows a knight every round, up to 8 soldiers. All your soldiers are 10% weaker.', ups: [[['roots', 'Deep roots', 'Train soldiers in any of your lands.'], ['sprout', 'Tall crops', 'Your lands grow up to 12 soldiers, not 8.']], [['spread', 'Seeds', 'Every land you capture starts with 3 extra knights.'], ['harvest', 'Harvest', 'Each land earns 1 more gold.']], [['overrun', 'Overrun', 'You hit 25% harder when you outnumber them two to one.'], ['wild', 'Wild blood', 'Your soldiers are 10% stronger, not weaker.']]] },
    owls: { name: 'Moon Owls', icon: 'scroll', unit: 1, d: 'You always see which soldiers a rival army has, but not how many.', ups: [[['double', 'Sharp minds', 'Your soldiers hit even harder when they beat the enemy type.'], ['spies', 'Star gazing', 'Rumors about rivals are always true.']], [['far', 'Star charts', 'Archers and catapults shoot 1 step farther.'], ['cheap', 'Study hall', 'Catapults cost 2 gold less.']], [['steady', 'Cool heads', 'Enemy types that beat yours hurt you less.'], ['teach', 'War school', 'All your soldiers hit 15% harder.']]] },
  };
  const PERKS = { rich: { group: 'Resources', name: 'Rich lands', icon: 'gold', max: 5, cost: 1, d: n => `+${n * 2} gold every round` },
    study: { group: 'Resources', name: 'Great library', icon: 'scroll', max: 3, cost: 1, d: n => `Upgrades cost ${n * 10}% less` },
    land: { group: 'Starting layout', name: 'Extra village', icon: 'house', max: 2, cost: 3, d: n => `Begin with ${n} more village${n > 1 ? 's' : ''}` },
    army: { group: 'Starting layout', name: 'Bigger army', icon: 'u0', max: 4, cost: 1, d: n => `Begin with ${n * 2} more soldiers` },
    chest: { group: 'Starting layout', name: 'Full treasury', icon: 'chest', max: 4, cost: 1, d: n => `Begin with ${n * 8} more gold` } }; // what battle points buy, next to the soldiers' own strengths
  UNITS.forEach((U, i) => [['str', 'Strength', n => `They hit ${n * 20}% harder`], ['def', 'Defense', n => `They are ${n * 20}% tougher`], ['x', ...U.up]].forEach(([k, name, d]) => { PERKS[U.id + k] = { group: U.name, unit: i, name, icon: 'u' + i, max: 3, cost: 1, d }; }));
  const LEVEL = { // earn: rival income. noise: how often they misjudge. wit: how well they pick soldiers against yours. second: how often they go all out
    easy: { earn: .8, noise: 1.5, wit: 0, second: .2 }, normal: { earn: 1.15, noise: .6, wit: .5, second: .5 }, hard: { earn: 1.6, noise: .2, wit: .9, second: .8 },
  };
  const TRUE = .8;
  const NAMES = ['Oakford', 'Honeywick', 'Pebble Bay', 'Dunmere', 'Foxhollow', 'Brightwater', 'Applecross', 'Thornbury', 'Goosefield', 'Ravenhill', 'Cloverdale', 'Milkwood', 'Stonebridge', 'Puddleton', ...['Amber', 'Bramble', 'Copper', 'Daisy', 'Elder', 'Fern', 'Hazel', 'Ivy', 'Juniper', 'Larch', 'Maple', 'Otter', 'Primrose'].flatMap(a => ['ford', 'wick', 'mere', 'dale'].map(b => a + b))];
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0), clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tile = (s, x, y) => x < 0 || y < 0 || x >= s.n || y >= s.n ? null : s.tiles[y * s.n + x], gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const size = u => u[0] + u[1] + u[2] + u[3], plus = (a, b) => a.map((x, i) => x + b[i]), minus = (a, b) => a.map((x, i) => x - b[i]), top = u => u.indexOf(Math.max(...u)), none = () => [0, 0, 0, 0];
  const part = (u, f) => { const want = Math.round(size(u) * f), r = u.map(x => Math.floor(x * f)); for (let i = 0; size(r) < want && i < 8; i++) if (r[i % 4] < u[i % 4]) r[i % 4]++; return r; }; // a fair share of an army
  const spread = (n, m) => { const t = size(m) || 1, r = m.map(x => Math.floor(n * x / t)); r[top(m)] += n - size(r); return r; }; // n soldiers in the proportions of m
  const spent = b => sum(Object.entries(b || {}).map(([k, n]) => n * PERKS[k].cost));
  function styled(kind, points, unit = KINDS[kind].unit) { const b = {}, id = UNITS[unit].id, L = [id + 'str', id + 'x', id + 'def', 'army', 'rich', id === 'a' ? 'kdef' : 'astr', 'chest', 'study', 'rich']; for (let r = 0; r < 9; r++) for (const k of L) if ((b[k] || 0) < PERKS[k].max && points >= PERKS[k].cost) { b[k] = (b[k] || 0) + 1; points -= PERKS[k].cost; } return b; }

  /* ---------- two new islands ---------- */
  function newKing(p, kind, perks, points, unit = KINDS[kind].unit) { return { p, kind, perks, points, unit, gold: 12 + 8 * (perks.chest || 0), ups: 0, picks: [], free: false, color: COLORS[p], out: false }; }
  function newGame(o = {}) {
    const { level = 'normal', size: sz = 'small', points = 15, kind = 'foxes' } = o, perks = o.perks || styled(kind, points), Z = SIZES[sz], rivals = clamp(o.rivals || 2, 2, Z.most), N = Z.n, mid = (N - 1) / 2;
    const live = [1 + Math.ceil(rivals / 2), 1 + Math.floor(rivals / 2)], R = live.map(k => Z.r[k]), off = (R[0] + R[1] + 3.6) / 2 / Math.SQRT2, C = [{ x: mid - off, y: mid + off }, { x: mid + off, y: mid - off }], ph = [Math.random() * 9, Math.random() * 9];
    const isle = (x, y) => C.findIndex((c, i) => { const dx = x - c.x, dy = y - c.y, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < R[i] + Math.sin(a * 3 + ph[i]) * .6 + Math.sin(a * 5 + ph[i] * 2) * .4; }), again = () => newGame(o);
    const seats = []; for (const i of [0, 1]) { const from = seats.length, want = Z.lands[live[i]]; for (let t = 0; t < 6000 && seats.length - from < want; t++) { const c = { x: rnd(N), y: rnd(N), isle: i }; if ([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => isle(c.x + a, c.y + b) === i) && seats.every(q => gap(q, c) > 3.5)) seats.push(c); } if (seats.length - from < want * .88 - .5) return again(); }
    const s = { v: 7, ally: 1, ask: null, prize: null, tells: [], called: false, news: '', n: N, size: sz, points, level, round: 1, tiles: [], lands: [], kings: [], plans: [], over: null, why: '', top: null, stat: {} };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const k = isle(x, y), near = seats.map((c, i) => [gap(c, { x, y }), i, c.isle]).filter(q => q[2] === k).sort((a, b) => a[0] - b[0])[0]; s.tiles.push({ x, y, d: k >= 0 && near && near[0] < 4 ? near[1] : -1, g: 'grass', b: null, v: rnd(4) }); }
    const names = mix([...NAMES]); s.lands = seats.map((c, i) => ({ x: c.x, y: c.y, isle: c.isle, name: names[i], own: -1, u: none(), trait: null, castle: false, den: false, seen: false, links: [], sea: [], decoy: false, known: 0 }));
    for (const t of s.tiles) if (t.d >= 0) for (const [dx, dy] of [[1, 0], [0, 1]]) { const q = tile(s, t.x + dx, t.y + dy); if (q && q.d >= 0 && q.d !== t.d) { const a = s.lands[t.d], c = s.lands[q.d]; if (a.isle !== c.isle) return again(); if (!a.links.includes(q.d)) a.links.push(q.d); if (!c.links.includes(t.d)) c.links.push(t.d); } }
    const L = s.lands, ids = i => L.map((_, k) => k).filter(k => L[k].isle === i); for (const i of [0, 1]) { const all = ids(i), seen = new Set([all[0]]), q = [all[0]]; while (q.length) for (const j of L[q.pop()].links) if (!seen.has(j)) { seen.add(j); q.push(j); } if (seen.size < all.length) return again(); }
    // ships: your castle and your teammate's face each other, and other shores are joined too
    const pairs = ids(0).flatMap(a => ids(1).map(b => [a, b, gap(L[a], L[b])])).sort((a, b) => a[2] - b[2]), sea = []; for (const [a, b] of pairs) if (sea.length < (sz === 'small' ? 2 : 3) && sea.every(q => q[0] !== a && q[1] !== b && !L[q[0]].links.includes(a))) sea.push([a, b]); if (sea.length < 2) return again();
    const homes = [sea[0][0], sea[0][1]]; if (homes.some(h => L[h].links.length < 2)) return again(); for (const [a, b] of sea) { L[a].links.push(b); L[b].links.push(a); L[a].sea.push(b); L[b].sea.push(a); }
    for (let r = 0; r < rivals; r++) { const i = r % 2, taken = homes.filter(h => L[h].isle === i), f = k => Math.min(...taken.map(h => gap(L[k], L[h]))), h = ids(i).filter(k => !taken.includes(k) && !taken.some(t => L[t].links.includes(k)) && L[k].links.length > 1).sort((a, b) => f(b) - f(a))[0]; if (h === undefined) return again(); homes.push(h); }
    const bag = []; L.forEach((l, i) => {
      if (homes.includes(i)) return Object.assign(l, { own: homes.indexOf(i), home: homes.indexOf(i), castle: true, u: [4, 3, 2, 0] }); const far = Math.min(...homes.filter(h => L[h].isle === l.isle).map(h => gap(l, L[h])));
      if (!bag.length) bag.push(...mix(['gold', 'camp', 'high', 'tower', null, 'gold'])); l.trait = bag.pop(); l.den = far > 6 && Math.random() < .3; l.u = spread(l.den ? 9 + rnd(4) : far < 4.6 ? 2 + rnd(2) : 4 + rnd(4), pick([[2, 1, 0, 0], [1, 2, 0, 0], [1, 1, 1, 0]]));
    });
    const kinds = [kind, ...mix(Object.keys(KINDS).filter(k => k !== kind)), pick(Object.keys(KINDS))]; homes.forEach((h, p) => { const unit = p ? pick([0, 1, 2, 0, 1, 2, 3]) : KINDS[kind].unit, pk = p ? styled(kinds[p], points, unit) : { ...perks }; s.kings.push(newKing(p, kinds[p], pk, points, unit)); L[h].u = plus(L[h].u, spread(2 * (pk.army || 0), [2, 1, 1, 0])); if (p) L[h].u[unit] += 2; else L[h].u[strongest(pk)] += 2; L[h].links.filter(j => L[j].own < 0 && L[j].isle === L[h].isle).sort((a, b) => L[a].den - L[b].den).slice(0, pk.land || 0).forEach(j => Object.assign(L[j], { own: p, den: false, u: [2, 1, 1, 0] })); });
    scenery(s); begin(s); return s;
  }
  const strongest = pk => top(UNITS.map(U => (pk[U.id + 'str'] || 0) + (pk[U.id + 'def'] || 0) + (pk[U.id + 'x'] || 0)));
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
  const pays = l => l.castle ? 8 : l.trait === 'gold' ? 7 : 3, income = (s, p) => Math.round((sum(mine(s, p).map(i => pays(s.lands[i]))) + 2 * perk(s, p, 'rich') + (has(s, p, 'market') ? 6 : 0) + (has(s, p, 'harvest') ? mine(s, p).length : 0) + (has(s, p, 'bank') ? Math.min(10, Math.floor(s.kings[p].gold / 5)) : 0)) * (is(s, p, 'guild') ? 1.2 : 1) * (friend(s, p) ? 1 : LEVEL[s.level].earn * [1.3, 1.3, 1, .78, .72, .62][s.kings.length - 1 - (s.ally > 0)]));
  const price = (s, p, t) => UNITS[t].cost - (has(s, p, 'hire') ? 1 : 0) - (t === 3 && has(s, p, 'cheap') ? 2 : 0), upCost = (s, p) => { const k = s.kings[p]; return k.ups > 2 ? null : k.free ? 0 : Math.ceil(UP_COST[k.ups] * (1 - .1 * perk(s, p, 'study'))); };
  const orders = (s, p) => { const n = mine(s, p).length; return 3 + (n > 5) + (n > 11) + (n > 19) + (n > 29) + has(s, p, 'blitz'); };
  const canRecruit = (s, p, i) => { const l = s.lands[i]; return l.own === p && (l.castle || l.trait === 'camp' || has(s, p, 'roots')); };
  const goalLands = s => Math.ceil(s.lands.length * 2 / 3), whole = (s, p) => mine(s, p).reduce((a, i) => plus(a, s.lands[i].u), none());
  // rivals' armies are only known roughly: 1 few, 2 some, 3 many, 4 a horde. A decoy makes a land look two steps bigger
  const BANDS = [null, { name: 'Few', lo: 1, hi: 3, mid: 2 }, { name: 'Some', lo: 4, hi: 7, mid: 5.5 }, { name: 'Many', lo: 8, hi: 14, mid: 11 }, { name: 'A horde', lo: 15, hi: 30, mid: 20 }];
  const band = l => { const n = size(l.u); return clamp((n < 4 ? 1 : n < 8 ? 2 : n < 15 ? 3 : 4) + (l.decoy ? 2 : 0), 1, 4); };
  const sees = (s, p, i) => { const l = s.lands[i]; return l.own < 0 || same(s, l.own, p) || l.known === s.round && friend(s, p) || l.links.some(j => same(s, s.lands[j].own, p) && (s.lands[j].trait === 'tower' || has(s, s.lands[j].own, 'watch'))); };
  const guess = (s, p, i) => { const l = s.lands[i]; return sees(s, p, i) ? size(l.u) : BANDS[band(l)].mid * (has(s, l.own, 'ghost') ? 1.5 : 1); };
  const usual = (s, p) => { const w = whole(s, p), t = size(w) || 1; return w.map(x => x / t); }; // what a kingdom's armies are usually made of
  const est = (s, p, i, f = 1) => { const l = s.lands[i], n = guess(s, p, i) * f; return sees(s, p, i) && f === 1 ? [...l.u] : (is(s, p, 'owls') || sees(s, p, i) ? l.u.map(x => x / (size(l.u) || 1)) : usual(s, l.own)).map(x => x * n); };
  const reach = (s, p, a) => { const L = s.lands, one = new Set(L[a].links), out = new Set(one); if (is(s, p, 'storm')) for (const j of one) if (L[j].isle === L[a].isle) for (const k of L[j].links) if (!L[k].castle && L[k].isle === L[a].isle) out.add(k); out.delete(a); return [...out]; };
  function linked(s, p, a) { const seen = new Set([a]), q = [a]; while (q.length) for (const j of s.lands[q.pop()].links) if (!seen.has(j) && same(s, s.lands[j].own, p)) { seen.add(j); q.push(j); } seen.delete(a); return [...seen]; }
  function path(s, a, b) { const from = { [a]: -1 }, q = [a]; while (q.length) { const i = q.shift(); if (i === b) { const r = []; for (let k = b; k !== -1; k = from[k]) r.unshift(k); return r; } for (const j of s.lands[i].links) if (!(j in from)) { from[j] = i; q.push(j); } } return [a, b]; }

  /* ---------- battle: whoever can reach shoots, then knights and riders charge while the shooters fire from behind ---------- */
  const front = u => u[0] + u[2], back = u => u[1] + u[3];
  function side(s, p, u, o) { // o: { hit, tough, lead }
    const b = k => perk(s, p, k), wild = is(s, p, 'thistle') ? has(s, p, 'wild') ? 1.1 : .9 : 1;
    return { u: [...u], pow: UNITS.map((U, t) => U.pow * (1 + .2 * b(U.id + 'str')) * wild * (has(s, p, 'teach') ? 1.15 : 1) * (t === 2 && has(s, p, 'spur') ? 1.25 : 1) * o.hit), hp: UNITS.map(U => U.hp * (1 + .2 * b(U.id + 'def')) * o.tough), reach: UNITS.map((U, t) => U.reach + (t ? b(U.id + 'x') : 0) + (has(s, p, 'far') && (t === 1 || t === 3) ? 1 : 0)), shield: 1 - .25 * b('kx'), good: has(s, p, 'double') ? 2.1 : GOOD, calm: has(s, p, 'steady') };
  }
  function blows(A, B, far, walls) { // what A does to B in one step
    const n = size(B.u), lost = none(); if (n <= 0) return lost;
    const safe = back(A.u) > 0 ? .65 + .35 * Math.min(1, front(A.u) / back(A.u)) : 1; // shooters need somebody in front of them
    for (let x = 0; x < 4; x++) { if (A.u[x] <= 0 || A.reach[x] < far) continue; const shot = x === 1 || x === 3, d = A.u[x] * A.pow[x] * STEP * (far ? far > UNITS[x].reach ? .65 : 1 : shot ? A.away ? 1 : safe : 1) * (x === 3 && walls ? 2.2 : 1); const w = B.u.map((v, y) => v * (x === 0 && (y === 1 || y === 3) && front(B.u) > .5 ? .25 : 1)), all = sum(w) || 1; for (let y = 0; y < 4; y++) if (B.u[y] > 0) lost[y] += d * w[y] / all * (UNITS[x].good.includes(y) ? B.calm ? 1 + (A.good - 1) * .4 : A.good : 1) * (shot && y === 0 ? B.shield : 1) / B.hp[y]; }
    return lost;
  }
  const clash = (A, B, far, walls, C) => { const a = blows(B, A, far, false), b = blows(A, B, far, walls); if (C) { const c = blows(C, B, far, walls); for (let i = 0; i < 4; i++) b[i] += c[i]; } A.u = A.u.map((x, i) => Math.max(0, x - a[i])); B.u = B.u.map((x, i) => Math.max(0, x - b[i])); };
  const tidy = u => { const r = u.map(Math.round); if (!size(r)) r[top(u)] = 1; return r; };
  // p attacks land i with army u. o: sides, dig (they dug in), m (the defenders), pa/qa (that side goes all out), half (stop when the armies meet), from (go on from there), cover (soldiers shooting from another land, who cannot be hurt)
  function fight(s, i, p, u, o = {}) {
    const l = s.lands[i], q = l.own, m = o.m || l.u, nA = size(u), nB = size(m), over = (x, a, b) => has(s, x, 'overrun') && a >= 2 * b ? 1.25 : 1;
    const A = side(s, p, u, { hit: (1 + (has(s, p, 'flank') ? .3 : .15) * ((o.sides || 1) - 1)) * over(p, nA, nB) * (has(s, p, 'backstab') && s.plans[p]?.orders.some(x => x.k === 'scout' && x.at === i) ? 1.3 : 1), tough: 1 });
    const D = side(s, q, m, { hit: over(q, nB, nA) * (o.dig && has(s, q, 'ambush') ? 1.4 : 1) * (q < 0 ? .85 : 1), tough: (l.castle ? has(s, q, 'stone') ? 2.1 : 1.5 : 1.1) * (l.trait === 'high' ? 1.3 : 1) * (is(s, q, 'bears') ? 1.25 : 1) * (o.dig ? 1.35 : 1) });
    const C = o.cover && size(o.cover.u) ? side(s, o.cover.p, o.cover.u, { hit: 1, tough: 1 }) : null; if (C) C.away = true;
    if (!o.from) for (let far = Math.max(...A.reach, ...D.reach, ...(C ? C.reach : [])); far > 0 && size(A.u) > .3 && size(D.u) > .3; far--) clash(A, D, far, l.castle, C); if (o.half) return { a: A.u, b: D.u };
    if (o.pa) A.pow = A.pow.map(x => x * 1.35); if (o.qa) D.pow = D.pow.map(x => x * 1.35);
    for (let t = 0; t < 60 && size(A.u) > .4 && size(D.u) > .4; t++) clash(A, D, 0, l.castle, C); const win = size(D.u) <= .4 && size(A.u) > size(D.u), tired = (x, all) => all ? x.map(v => v * .7) : x;
    return { win, left: win ? tidy(tired(A.u, o.pa)) : part(u, .2), foe: win ? none() : tidy(tired(D.u, o.qa)) };
  }

  // shooting from another land: how many lands away each kind reaches
  const range = (s, p, t) => t === 1 || t === 3 ? (t === 3 ? 2 : 1) + (perk(s, p, UNITS[t].id + 'x') > 1 ? 1 : 0) : 0;
  function steps(s, a) { const d = { [a]: 0 }, q = [a]; while (q.length) { const i = q.shift(); if (d[i] < 3) for (const j of s.lands[i].links) if (!(j in d)) { d[j] = d[i] + 1; q.push(j); } } return d; }
  const shooters = (s, p, a, b, u = ready(s, p, a), d = steps(s, a)[b]) => u.map((x, t) => d && d <= range(s, p, t) ? x : 0); // who in land a can hit land b
  function bombard(s, i, p, u) { const l = s.lands[i], q = l.own, C = side(s, p, u, { hit: .55, tough: 1 }), D = side(s, q, l.u, { hit: 1, tough: (l.castle ? has(s, q, 'stone') ? 2.1 : 1.5 : 1.1) * (l.trait === 'high' ? 1.3 : 1) * (is(s, q, 'bears') ? 1.25 : 1) }); C.away = true; for (let far = Math.max(...C.reach); far > 0; far--) { const b = blows(C, D, far, l.castle); D.u = D.u.map((x, t) => Math.max(0, x - b[t])); } return tidy(D.u); }
  const cover = (s, p, i) => { const O = s.kings.filter(k => !k.out && same(s, k.p, p)).flatMap(k => (s.plans[k.p]?.orders || []).filter(o => o.k === 'fire' && o.to === i).map(o => ({ ...o, p: k.p }))); return O.length ? { p: O[0].p, from: O[0].from, u: O.reduce((a, o) => plus(a, o.u), none()) } : undefined; };

  /* ---------- orders ---------- */
  const planOf = (s, p) => s.plans[p];
  const weight = (s, p, o, before) => o.k === 'scout' && is(s, p, 'foxes') && !before.some(x => x.k === 'scout') || o.k === 'guard' && has(s, p, 'keep') ? 0 : 1;
  const usedOrders = (s, p) => { const O = s.plans[p].orders; return sum(O.map((o, k) => weight(s, p, o, O.slice(0, k)))); }, left = (s, p) => orders(s, p) - usedOrders(s, p);
  const ready = (s, p, i) => s.plans[p].orders.filter(o => (o.k === 'go' || o.k === 'fire') && o.from === i).reduce((u, o) => minus(u, o.u), s.lands[i].u);
  const bill = (s, p, r) => sum(r.map((n, t) => n * price(s, p, t))), purse = (s, p) => s.kings[p].gold - sum(Object.values(s.plans[p].recruits).map(r => bill(s, p, r))) - sum(s.plans[p].orders.map(o => o.gold || 0));
  const bribeCost = (s, p, i) => { const l = s.lands[i]; if (l.castle || same(s, l.own, p) || !l.links.some(j => s.lands[j].own === p)) return 0; return l.own < 0 ? has(s, p, 'bribe') && !l.den ? 15 : 0 : has(s, p, 'turn') ? 15 + 4 * Math.ceil(guess(s, p, i)) : 0; };
  function add(s, p, o) {
    const P = s.plans[p], L = s.lands, dup = k => P.orders.some(x => x.k === k && x.at === o.at); if (s.over || left(s, p) < weight(s, p, o, P.orders)) return false;
    if (o.k === 'go') { if (L[o.from].own !== p || size(o.u) < 1 || minus(ready(s, p, o.from), o.u).some(x => x < 0) || !(same(s, L[o.to].own, p) ? linked(s, p, o.from) : reach(s, p, o.from)).includes(o.to)) return false; }
    if (o.k === 'fire') { const can = L[o.from].own === p && !same(s, L[o.to].own, p) && shooters(s, p, o.from, o.to); if (!can || size(o.u) < 1 || minus(can, o.u).some(x => x < 0)) return false; }
    if ((o.k === 'guard' || o.k === 'decoy') && (L[o.at].own !== p || dup(o.k))) return false;
    if (o.k === 'bribe') { o.gold = bribeCost(s, p, o.at); if (!o.gold || purse(s, p) < o.gold || dup('bribe')) return false; }
    if (o.k === 'scout') { const l = L[o.at], q = l.own; if (q < 0 || same(s, q, p) || l.known === s.round && !p) return false; if (!p) l.known = s.round; if (is(s, p, 'foxes')) { const g = clamp(purse(s, q), 0, has(s, p, 'loot') ? 16 : 8); s.kings[q].gold -= g; s.kings[p].gold += g; } if (has(s, p, 'sabotage')) { l.u = minus(l.u, part(l.u, .25)); for (const x of s.plans[q].orders) if ((x.k === 'go' || x.k === 'fire') && x.from === o.at) { const r = plus(ready(s, q, o.at), x.u); x.u = x.u.map((v, t) => clamp(v, 0, Math.max(0, r[t]))); } } stat(s, p, 'scouts'); }
    P.orders.push(o); return true;
  }
  const drop = (s, p, k) => { const o = s.plans[p].orders[k]; if (!o || o.k === 'scout') return false; s.plans[p].orders.splice(k, 1); return true; };
  function recruit(s, p, i, t, n) { const R = s.plans[p].recruits; if (!canRecruit(s, p, i)) return false; const r = R[i] || none(); n = clamp(n, -r[t], Math.floor(Math.max(0, purse(s, p)) / price(s, p, t))); if (!n) return false; r[t] += n; R[i] = r; if (!size(r)) delete R[i]; return true; }
  function learn(s, p, j = rnd(2)) { const c = upCost(s, p), k = s.kings[p]; if (c === null || purse(s, p) < c) return false; k.gold -= c; k.free = false; k.picks.push(KINDS[k.kind].ups[k.ups][j][0]); k.ups++; return true; }
  const stat = (s, p, k, n = 1) => { if (!p) s.stat[k] = (s.stat[k] || 0) + n; };
  // everything a scout learns about a land: its real army, and what it is about to do. home: who will be there when you arrive
  const secrets = (s, i) => { const l = s.lands[i], q = l.own; if (q < 0) return null; const O = s.plans[q].orders, goes = O.filter(o => o.k === 'go' && o.from === i), more = O.filter(o => o.k === 'go' && o.to === i).reduce((a, o) => plus(a, o.u), s.plans[q].recruits[i] || none()); return { u: l.u, decoy: l.decoy, more, fires: O.filter(o => o.k === 'fire' && o.from === i), guard: O.some(o => o.k === 'guard' && o.at === i), goes, home: plus(goes.reduce((a, o) => minus(a, o.u), l.u), more) }; };
  function rumor(s, p) { // what people say about a rival's plan. Mostly true
    const P = s.plans[p], n = Object.values(P.recruits).reduce(plus, none()), go = P.orders.filter(o => o.k === 'go' && !same(s, s.lands[o.to].own, p)).sort((a, b) => size(b.u) - size(a.u))[0]; let unit = size(n) ? top(n) : -1, at = go ? go.to : -1;
    if (!has(s, 0, 'spies') && Math.random() > TRUE) { unit = pick([0, 1, 2, 3].filter(c => c !== unit)); const near = mine(s, p).flatMap(i => s.lands[i].links).filter(j => !same(s, s.lands[j].own, p)); if (near.length) at = pick(near); } return { unit, at };
  }

  /* ---------- how a computer king thinks: only from what it could really see ---------- */
  const answer = u => { const v = [u[2] * 1.2 + .1, u[0] + .1, u[1] + u[3] + .1, .05]; return top(v); }; // which soldiers do well against an army
  function think(s, p, brain = p === s.ally ? { noise: .4, wit: .6 } : LEVEL[s.level], again = false) {
    const L = s.lands, k = s.kings[p], own = mine(s, p), P = s.plans[p] = { orders: [], recruits: {} }; if (k.out || !own.length) return; const n = i => size(L[i].u);
    const foes = i => reachers(s, p, i), fear = i => Math.max(0, ...foes(i).map(j => guess(s, p, j) * .85)), worth = i => { const l = L[i]; return (l.castle ? 45 : 9) + (l.trait ? 5 : 0) + (l.den ? 6 : 0) + (s.prize?.d === i ? s.prize.at - s.round < 2 ? 18 : 8 : 0) + (l.home === s.ally && s.ally > 0 && friend(s, p) && s.kings[s.ally].out ? 20 : 0); };
    if (!again && k.ups < 3 && k.gold >= upCost(s, p) && own.length > 1 + k.ups && Math.random() < .75) learn(s, p); const save = k.ups < 3 && own.every(i => fear(i) < n(i) * 1.3) && Math.random() < .45 ? k.gold * .6 : 0;
    const spots = own.filter(i => canRecruit(s, p, i)); if (spots.length) { const at = spots.sort((a, b) => (fear(b) - n(b) + (L[b].castle ? 4 : 0)) - (fear(a) - n(a) + (L[a].castle ? 4 : 0)))[0], near = foes(at).sort((a, b) => guess(s, p, b) - guess(s, p, a))[0] ?? own.flatMap(foes)[0], smart = near !== undefined && Math.random() < brain.wit ? answer(est(s, p, near)) : k.unit; const W = whole(s, p), line = t => (t === 1 || t === 3) && back(W) > front(W) ? k.unit === 2 ? 2 : 0 : t; for (const [t, f] of [[line(smart), .6], [line(Math.random() < .6 ? k.unit : rnd(3)), 1]]) recruit(s, p, at, t, Math.floor((purse(s, p) - save) * f / price(s, p, t))); }
    if (p === s.ally) teamwork(s, own, fear); const ahead = s.kings.find(q => !same(s, q.p, p) && !q.out && teamLands(s, q.p) > s.lands.length * (friend(s, q.p) ? .4 : .42))?.p;
    const odds = (j, u, sides, q, extra) => { const c = extra || cover(s, p, j); let win = 0, lost = 0; for (const f of [.75, 1, 1.3]) { const e = q < 0 ? [...L[j].u] : est(s, p, j, f).map(x => x * (L[j].castle ? 1.2 : 1.05)), dig = q >= 0 && f > 1, r = fight(s, j, p, u, { sides, dig, m: e, cover: c }); win += r.win / 3; lost += (size(u) - size(r.left)) / 3; if (q < 0) return { win: +r.win, lost: size(u) - size(r.left) }; } return { win, lost }; };
    for (let turn = 0; turn < 10 && left(s, p) > 0; turn++) {
      const C = [], O = P.orders;
      for (const i of own) {
        const f = fear(i), have = ready(s, p, i), here = size(have), keep = Math.ceil(L[i].castle ? Math.max(4, f * .75) : f > 0 ? Math.min(f * .4, 5) : 0), spare = here - keep;
        if (f > 0 && !O.some(o => o.k === 'guard' && o.at === i)) { const j = foes(i).sort((a, b) => guess(s, p, b) - guess(s, p, a))[0], m = plus(have, P.recruits[i] || none()), e = est(s, p, j, .85); if (size(m)) { const a = fight(s, i, L[j].own, e, { m }), b = fight(s, i, L[j].own, e, { m, dig: true }), pa = clamp(.25 + (f / size(m) - .8) * .35, .1, .75); C.push([(a.win && !b.win ? worth(i) * 1.3 * pa : L[i].castle && !b.win ? 1.2 * pa : .2), { k: 'guard', at: i }]); } }
        if (!f && here > 2 && !L[i].links.some(x => !same(s, L[x].own, p))) { const to = linked(s, p, i).filter(j => L[j].own === p && L[j].links.some(x => !same(s, L[x].own, p))).sort((a, b) => (fear(b) - n(b)) - (fear(a) - n(a)))[0]; if (to !== undefined) C.push([2 + here * .45, { k: 'go', from: i, to, u: have }]); }
        if (spare < 1) continue; const go = part(have, spare / here); for (const j of reach(s, p, i)) {
          const e = L[j], q = e.own; if (same(s, q, p)) continue; const mates = O.filter(o => o.k === 'go' && o.to === j); if (mates.some(o => o.from === i)) continue; const before = mates.reduce((a, o) => plus(a, o.u), none()), was = mates.length ? odds(j, before, mates.length, q).win : 0, r = odds(j, plus(before, go), mates.length + 1, q);
          C.push([(r.win - was) * (worth(j) + (q >= 0 ? 4 : 0) + (ahead !== undefined && same(s, q, ahead) ? 9 : 0)) - (mates.length ? 1 : r.lost * .5), { k: 'go', from: i, to: j, u: go }]);
        }
      }
      for (const i of own) { const have = ready(s, p, i); if (back(have) < 3) continue; const near = steps(s, i); for (const j in near) { const e = L[j], q = e.own; if (same(s, q, p) || !near[j] || O.some(o => o.k === 'fire' && o.to === +j)) continue; const u = shooters(s, p, i, j, have, near[j]); if (size(u) < 3) continue;
        const mates = O.filter(o => o.k === 'go' && o.to === +j), a = mates.reduce((x, o) => plus(x, o.u), none()), gain = mates.length ? odds(j, a, mates.length, q, { p, u }).win - odds(j, a, mates.length, q).win : 0; C.push([gain * worth(j) + (q >= 0 ? .09 : .04) * (size(u) + (e.castle ? 2 * u[3] : 0)) * (mates.length ? 1.5 : 1), { k: 'fire', from: i, to: +j, u }]); } }
      if (is(s, p, 'guild')) for (const j of new Set(own.flatMap(i => L[i].links))) { const g = bribeCost(s, p, j); if (g && purse(s, p) >= g) C.push([worth(j) * .9 - g * .2, { k: 'bribe', at: j }]); }
      if (brain.wit > 0 && s.level !== 'easy' && Math.random() < .12) { const i = own.filter(i => fear(i) > n(i))[0]; if (i !== undefined) C.push([3.2, { k: 'decoy', at: i }]); }
      const best = C.map(([v, o]) => [v * (1 + (Math.random() - .5) * brain.noise), o]).sort((a, b) => b[0] - a[0])[0]; if (!best || best[0] < .6 || !add(s, p, best[1])) break;
    }
    if (is(s, p, 'foxes') && !friend(s, p)) { const j = pick(own.flatMap(i => L[i].links).filter(j => L[j].own >= 0 && L[j].own !== p)); if (j !== undefined) add(s, p, { k: 'scout', at: j }); }
  }
  const spareFor = (s, p, i) => { const r = ready(s, p, i), n = size(r), keep = s.lands[i].castle ? 4 : 1; return n > keep ? part(r, (n - keep) / n) : none(); };
  function teamwork(s, own, fear) { // the teammate: does what you asked, and sends ships when you are in trouble
    const p = s.ally, L = s.lands, n = i => size(L[i].u), can = i => size(spareFor(s, p, i)), best = d => own.filter(i => i !== d && can(i) > 0 && (same(s, L[d].own, p) ? linked : reach)(s, p, i).includes(d)).sort((a, b) => can(b) - can(a))[0]; s.news = '';
    if (s.ask !== null) { const i = best(s.ask); if (i === undefined) s.news = 'no'; else { add(s, p, { k: 'go', from: i, to: s.ask, u: spareFor(s, p, i) }); s.news = 'ask'; } return; }
    const risk = i => Math.max(0, ...reachers(s, 0, i).map(j => guess(s, p, j))) / n(i), yours = mine(s, 0).filter(i => risk(i) > (L[i].castle ? 1.4 : 2.4)).sort((a, b) => L[b].castle - L[a].castle || risk(b) - risk(a))[0], hers = own.filter(i => fear(i) > n(i) * (L[i].castle ? 1.3 : 2.4)).sort((a, b) => L[b].castle - L[a].castle)[0];
    if (hers !== undefined && L[hers].castle) { s.news = 'help:' + hers; return; } if (yours !== undefined) { const i = best(yours); if (i !== undefined) { const u = part(spareFor(s, p, i), .6); if (size(u) && add(s, p, { k: 'go', from: i, to: yours, u })) { s.news = `send:${yours}:${size(u)}`; return; } } } if (hers !== undefined) s.news = 'help:' + hers;
  }
  const askable = (s, d) => { const p = s.ally; return p > 0 && !s.kings[p].out && s.lands[d].own !== p && mine(s, p).some(i => size(s.lands[i].u) > (s.lands[i].castle ? 4 : 1) && (same(s, s.lands[d].own, p) ? linked : reach)(s, p, i).includes(d)); };
  function ask(s, d) { s.ask = s.ask === d ? null : d; think(s, s.ally, undefined, true); } // she plans again with your wish in mind
  const reachers = (s, p, i) => s.lands.map((_, j) => j).filter(j => { const q = s.lands[j].own; return q >= 0 && !same(s, q, p) && (s.lands[i].links.includes(j) || is(s, q, 'storm') && reach(s, q, j).includes(i)); });

  /* ---------- everything happens at once ---------- */
  function choices(s, F, r, go) { // what the person can do when the armies are about to meet. left: soldiers their side keeps
    const att = friend(s, F.p), me = att ? F.p : F.q, L = s.lands, show = (id, x, o) => ({ id, win: att === x.win, left: att ? x.left : x.foe, ...o }), out = [show('on', r)], better = x => x.win && (!out[0].win || size(x.left) > size(out[0].left));
    const all = show('all', go(att ? { pa: 1 } : { qa: 1 })); if (!me && better(all)) out.push(all);
    if (!s.called) { const c = L[F.d].links.filter(j => friend(s, L[j].own) && size(L[j].u) > 2 && (me ? L[j].own === 0 : true)).map(j => { const u = part(L[j].u, L[j].castle ? .4 : .6); return size(u) ? show('help', go({ more: u }), { from: j, u, p: L[j].own, ship: L[F.d].sea.includes(j) }) : null; }).filter(x => x && better(x)).sort((a, b) => size(b.left) - size(a.left))[0]; if (c) out.push(c); }
    if (!me) { const some = u => has(s, 0, 'swift') ? u : part(u, .8), now = (att ? F.mid.a : F.mid.b).map(Math.floor); if (att) out.push({ id: 'back', win: false, left: some(now) }); else { const to = L[F.d].castle ? undefined : L[F.d].links.filter(j => friend(s, L[j].own)).sort((a, b) => !!L[a].own - !!L[b].own)[0]; if (to !== undefined && size(some(now)) > 0) out.push({ id: 'back', win: false, left: some(now), to }); } }
    return out;
  }
  // Runs the round. Yields { k: 'moves' }, then for each fight an optional { k: 'ask', F, opts } (send back a choice) and { k: 'done', F }
  function* play(s) {
    const L = s.lands, moves = [], K2 = s.kings; if (s.over) return; s.called = false; const alive = () => K2.filter(k => !k.out);
    for (const k of alive()) for (const o of s.plans[k.p].orders) { // set off
      if (o.k === 'go') { o.u = o.u.map((x, t) => clamp(x, 0, L[o.from].u[t])); L[o.from].u = minus(L[o.from].u, o.u); if (size(o.u)) moves.push({ p: k.p, from: o.from, to: o.to, u: o.u, path: path(s, o.from, o.to), friendly: same(s, L[o.to].own, k.p) }); }
      if (o.k === 'decoy') L[o.at].decoy = true;
    }
    for (const k of alive()) for (const [i, r] of Object.entries(s.plans[k.p].recruits)) r.forEach((want, t) => { const n = Math.min(want, Math.floor(k.gold / price(s, k.p, t))); k.gold -= n * price(s, k.p, t); L[i].u[t] += n; stat(s, k.p, 'trained', n); });
    yield { k: 'moves', moves };
    for (const k of alive()) for (const o of s.plans[k.p].orders) if (o.k === 'bribe') { const l = L[o.at]; if (k.gold < o.gold || same(s, l.own, k.p)) continue; k.gold -= o.gold; const q = l.own; l.own = k.p; l.den = false; if (!size(l.u)) l.u = [1, 0, 0, 0]; yield { k: 'done', F: { bribe: true, d: o.at, p: k.p, q } }; }
    for (const m of moves) { m.friendly = same(s, L[m.to].own, m.p); if (m.friendly) L[m.to].u = plus(L[m.to].u, m.u); }
    const shot = (g, p) => { const c = cover(s, p, g); if (!c) return undefined; c.u = none(); for (const k of alive()) if (same(s, k.p, p)) for (const o of s.plans[k.p].orders) if (o.k === 'fire' && o.to === g && same(s, L[o.from].own, p)) c.u = plus(c.u, o.u.map((x, t) => Math.min(x, L[o.from].u[t]))); return size(c.u) ? c : undefined; };
    const groups = {}; for (const m of moves) if (!m.friendly) { const g = groups[m.to + ':' + (friend(s, m.p) ? 0 : m.p)] ||= { d: m.to, p: m.p, u: none(), parts: [] }; if (!m.p) g.p = 0; g.u = plus(g.u, m.u); g.parts.push(m); }
    const all = mix(Object.values(groups)); all.forEach(g => { g.late = all.some(x => x.d === g.d && (friend(s, x.p) || friend(s, L[x.d].own))); });
    for (const k of alive()) for (const d of new Set(s.plans[k.p].orders.filter(o => o.k === 'fire').map(o => o.to))) { const l = L[d], q = l.own; if (same(s, q, k.p) || all.some(g => g.d === d && same(s, g.p, k.p)) || friend(s, k.p) && k.p && s.plans[0].orders.some(o => o.k === 'fire' && o.to === d)) continue; const c = shot(d, k.p); if (!c) continue; const was = [...l.u]; l.u = bombard(s, d, c.p, c.u); if (size(was) > size(l.u)) yield { k: 'done', F: { shot: true, d, p: k.p, q, cover: c, lost: minus(was, l.u).map(x => Math.max(0, x)) } }; }
    for (const g of all.sort((a, b) => a.late - b.late || size(b.u) - size(a.u))) {
      const l = L[g.d], q = l.own, p = g.p; if (K2[p].out) continue; if (same(s, q, p)) { l.u = plus(l.u, g.u); continue; }
      const F = { d: g.d, p, q, u: g.u, m: [...l.u], dig: q >= 0 && s.plans[q].orders.some(o => o.k === 'guard' && o.at === g.d), sides: g.parts.length, castle: l.castle, high: l.trait === 'high' }, empty = !size(l.u), base = { sides: F.sides, dig: F.dig, cover: F.cover = shot(g.d, p) }; let r = empty ? { win: true, left: F.u, foe: none() } : fight(s, g.d, p, F.u, base), back = null;
      const att = friend(s, p); if (q >= 0 && !empty && (att || friend(s, q))) {
        F.big = true; F.mid = fight(s, g.d, p, F.u, { ...base, half: true }); const en = att ? 'qa' : 'pa'; if (att === r.win && Math.random() < LEVEL[s.level].second) { const x = fight(s, g.d, p, F.u, { ...base, [en]: 1 }); if (x.win !== r.win) { r = x; base[en] = 1; F.rage = true; } }
        const run = o => { const x = o.more, a = att && x ? plus(F.mid.a, x) : F.mid.a, b = !att && x ? plus(F.mid.b, x) : F.mid.b; return fight(s, g.d, p, a, { ...base, ...o, m: b, from: true, sides: base.sides + (att && x ? 1 : 0) }); };
        F.plain = { win: r.win, left: r.left, foe: r.foe }; const opts = choices(s, F, r, run), safe = opts[0].win && size(opts[0].left) > size(att ? F.u : F.m) * .7;
        if (opts.length > 1 && !safe && (!(att ? p : q) || !opts[0].win)) {
          const say = yield { k: 'ask', F, opts }, c = opts.find(o => o.id === say) || opts[0]; F.did = c.id; if (c.id === 'all') r = run(att ? { pa: 1 } : { qa: 1 });
          if (c.id === 'help') { s.called = true; L[c.from].u = minus(L[c.from].u, c.u); F.help = { p: c.p, u: c.u, from: c.from, ship: c.ship }; r = run({ more: c.u }); if (att) g.parts.push({ p: c.p, from: c.from, u: c.u }); stat(s, 0, 'teamwork'); }
          if (c.id === 'back') { back = c; r = att ? { win: false, left: c.left, foe: tidy(F.mid.b) } : { win: true, left: tidy(F.mid.a), foe: none() }; }
        }
      }
      Object.assign(F, { win: r.win, left: r.left, rest: r.foe });
      if (r.win) {
        const castle = l.castle; if (back && !att) L[back.to].u = plus(L[back.to].u, back.left); if (l.den) { K2[p].gold += 25; F.chest = true; } Object.assign(l, { own: p, u: plus(r.left, [has(s, p, 'spread') ? 3 : 0, 0, has(s, p, 'follow') ? 2 : 0, 0]), castle: false, den: false, decoy: false }); stat(s, p, 'taken'); if (has(s, p, 'raid')) K2[p].gold += 10;
        if (castle && q >= 0) { K2[q].out = true; F.fallen = q; const hers = q === s.ally; for (const j of mine(s, q)) { L[j].own = hers ? 0 : -1; if (!hers) L[j].u = part(L[j].u, .5); } }
        if (s.ally > 0 && l.home === s.ally && K2[s.ally].out && friend(s, p)) { Object.assign(l, { own: s.ally, castle: true }); K2[s.ally].out = false; F.rescued = true; }
      } else { l.u = plus(r.foe, has(s, q, 'join') ? part(F.u, .3) : none()); if (has(s, q, 'ransom')) K2[q].gold += 15; const n = sum(g.parts.map(m => size(m.u))); let rest = r.left; g.parts.forEach((m, i) => { const h = L[m.from], share = i === g.parts.length - 1 ? rest : part(r.left, size(m.u) / n).map((x, t) => Math.min(x, rest[t])); rest = minus(rest, share); if (same(s, h.own, m.p)) h.u = plus(h.u, share); }); stat(s, q, 'held'); }
      yield { k: 'done', F }; if (K2[0].out) { s.over = 'lost'; return; }
    }
    for (const k of alive()) { for (const i of mine(s, k.p)) { const l = L[i]; if (l.trait === 'camp') l.u[0]++; if (l.castle && has(s, k.p, 'drill')) l.u[0] += 2; if (k.kind === 'thistle' && size(l.u) < (has(s, k.p, 'sprout') ? 12 : 8)) l.u[0]++; } k.gold += income(s, k.p); } // the round ends
    for (const l of L) if (!size(l.u)) l.u = [1, 0, 0, 0];
    if (s.prize && s.round >= s.prize.at) { const z = s.prize, o = L[z.d].own; s.prize = null; if (o >= 0) { const k = K2[o]; let kind = z.kind; if (kind === 'lesson' && k.ups + k.free > 2) kind = 'gold'; if (kind === 'gold') k.gold += 30; if (kind === 'army') L[z.d].u = plus(L[z.d].u, [3, 3, 2, 0]); if (kind === 'lesson') k.free = true; yield { k: 'done', F: { prize: kind, d: z.d, p: o, q: o } }; } else yield { k: 'done', F: { prize: null, d: z.d, p: -1, q: -1 } }; }
    const big = alive().find(k => teamLands(s, k.p) >= goalLands(s)); if (!alive().some(k => !friend(s, k.p))) s.over = 'won'; else if (big && !friend(s, big.p)) { s.top = s.top?.p === big.p ? { p: big.p, n: s.top.n + 1 } : { p: big.p, n: 1 }; if (s.top.n > 2) { s.over = 'lost'; s.why = 'rule:' + big.p; } } else s.top = null;
    s.round++; if (!s.over) begin(s);
  }
  function resolve(s, decide = () => 'on') { const out = [], G = play(s); let x = G.next(); while (!x.done) { out.push(x.value); x = G.next(x.value.k === 'ask' ? decide(s, x.value.F, x.value.opts) : undefined); } return out; }
  function begin(s) { // a new round: everyone looks around, rivals plan in secret, then the teammate plans with you
    s.ask = null; s.tells = []; for (const l of s.lands) if (friend(s, l.own)) { l.seen = true; for (const j of l.links) s.lands[j].seen = true; }
    if (!s.prize) { const far = l => { const d = s.lands.filter(x => x.castle && x.isle === l.isle).map(x => gap(x, l)); return Math.max(...d) - Math.min(...d) - (l.own < 0 ? 2 : 0) + (l.isle ? 2 : 0) + Math.random() * 3; }, c = s.lands.map((_, i) => i).filter(i => !s.lands[i].castle && s.last !== i).sort((a, b) => far(s.lands[a]) - far(s.lands[b]))[0]; if (c !== undefined) { s.prize = { d: c, at: s.round + 3, kind: pick(['gold', 'army', 'lesson']) }; s.last = c; s.lands[c].seen = true; } }
    s.plans = s.kings.map(() => ({ orders: [], recruits: {} })); const R = s.kings.filter(k => !friend(s, k.p) && !k.out); for (const k of R) think(s, k.p); for (const k of R) s.tells[k.p] = rumor(s, k.p);
    for (const l of s.lands) l.decoy = false; for (const k of R) for (const o of s.plans[k.p].orders) if (o.k === 'decoy') s.lands[o.at].decoy = true; // decoys planned now show from this look
    if (s.ally > 0 && !s.kings[s.ally].out) think(s, s.ally);
  }
  function modernise(s) { // older matches: same island, same armies, new rules
    if (s.v >= 7) return s; const o = { v: 7, ally: s.v === 6 ? s.ally : -1, ask: null, prize: null, tells: [], called: false, news: '', n: s.n || 19, size: s.size || 'small', points: s.points || 0, level: s.level || 'normal', round: 1, tiles: s.tiles, over: null, why: '', top: null, stat: {}, plans: [], kings: [] };
    o.lands = s.lands.map(l => ({ x: l.x, y: l.y, isle: 0, sea: [], name: l.name || 'Farhaven', own: l.own, home: l.home, u: l.u ? l.u.map(x => Math.max(0, Math.round(x))) : spread(Math.max(1, Math.round(l.n || 1)), [4, 3, 2, 0]), trait: TRAITS[l.trait] ? l.trait : { stone: 'gold', wheat: 'camp', wood: 'tower', horse: 'camp' }[l.trait] || null, castle: !!l.castle, den: !!(l.den || l.camp), seen: !!l.seen, links: l.links, decoy: false, known: 0 })); for (const l of o.lands) if (!size(l.u)) l.u[0] = 1;
    const kinds = mix(Object.keys(KINDS)), out = p => !o.lands.some(l => l.own === p && l.castle), count = s.kings ? s.kings.length : s.rivals.length + 1; if (out(0)) { const h = o.lands.find(l => l.own === 0); if (h) h.castle = true; }
    for (let p = 0; p < count; p++) { const was = s.kings?.[p], kind = was?.kind || kinds[p % 6], k = newKing(p, kind, styled(kind, o.points), o.points); k.color = COLORS[o.ally > 0 || !p ? p : p + 1]; if (was) k.gold = Math.max(0, was.gold); k.out = out(p); if (k.out) for (const l of o.lands) if (l.own === p) l.own = -1; o.kings.push(k); } if (!s.kings) scenery(o); begin(o); return o;
  }
  return { SIZES, COLORS, UNITS, TRAITS, KINDS, PERKS, LEVEL, BANDS, TRUE, size, plus, minus, part, topOf: top, none, spent, styled, newGame, modernise, tile, king, perk, mine, owner, has, is, income, pays, price, bill, upCost, orders, left, canRecruit, goalLands, whole, usual, band, sees, guess, est, reach, linked, path, fight, side, planOf, ready, shooters, range, cover, bombard, purse, bribeCost, add, drop, recruit, learn, secrets, think, answer, spareFor, resolve, play, reachers, same, friend, teamLands, ask, askable };
})();
if (typeof module !== 'undefined') module.exports = K;
