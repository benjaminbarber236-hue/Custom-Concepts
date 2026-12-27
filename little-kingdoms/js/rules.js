/* Little Kingdoms: the living world. Runs in real time through step(s, dt). No DOM in here,
   so tools/simulate.js can play fast-forward matches in Node. Player 0 is the person. */
const K = (() => {
  const N = 19, GOODS = ['wheat', 'wood', 'stone', 'gold'];
  const REALMS = [{ name: 'Your kingdom', color: '#2f6bff' }, { name: 'Ruby Realm', color: '#f0323c' }, { name: 'Violet Court', color: '#9a3df0' }, { name: 'Amber Crown', color: '#ff8a00' }];
  const B = { // on: which ground it needs. make/time: what fills up, ready to be tapped
    farm: { gives: 'wheat', name: 'Farm', on: 'grass', cost: { wood: 5 }, make: 'wheat', n: 4, time: 9, d: 'Grows wheat to feed knights.' },
    lumber: { gives: 'wood', name: 'Lumber camp', on: 'forest', cost: { gold: 6 }, make: 'wood', n: 4, time: 10, d: 'Cuts wood for building.' },
    quarry: { gives: 'stone', name: 'Quarry', on: 'rock', cost: { wood: 8 }, make: 'stone', n: 3, time: 13, d: 'Digs stone for strong walls.' },
    cottage: { gives: 'gold', name: 'Cottage', on: 'grass', cost: { wood: 8 }, make: 'gold', n: 4, time: 12, d: 'Families pay gold.' },
    barracks: { gives: 'soldiers', name: 'Barracks', on: 'grass', cost: { wood: 14, stone: 3 }, d: 'Trains the soldiers you choose.' },
    market: { gives: 'trade', name: 'Market', on: 'grass', cost: { wood: 12, gold: 8 }, d: 'Brings trade carts with good deals.' },
    tower: { gives: 'defense', name: 'Watchtower', on: 'grass', cost: { wood: 8, stone: 8 }, d: 'Defenders here fight a third harder.' },
    forge: { gives: 'attack', name: 'Forge', on: 'grass', cost: { stone: 14, gold: 20 }, d: 'All your attacks hit harder.' },
  };
  const SEAT = [null, { name: 'Village', cap: 15 }, { name: 'Town', cap: 30, cost: { wood: 20, stone: 8, gold: 15 } }, { name: 'City', cap: 60, cost: { wood: 45, stone: 25, gold: 40 } }];
  // Soldiers are always lists of four numbers in this order
  const UNITS = [
    { name: 'Knight', many: 'knights', cost: { wheat: 2 }, time: 7, speed: 1.25, hit: 1, beats: 2, d: 'Beats riders' },
    { name: 'Archer', many: 'archers', cost: { wheat: 1, wood: 1 }, time: 7, speed: 1.25, hit: 1, beats: 0, d: 'Beats knights' },
    { name: 'Rider', many: 'riders', cost: { wheat: 3, gold: 1 }, time: 8, speed: 2.1, hit: 1.1, beats: 1, d: 'Beats archers, moves fast' },
    { name: 'Catapult', many: 'catapults', cost: { wood: 5, stone: 4 }, time: 11, speed: .85, hit: .7, beats: -1, d: 'Breaks walls, slow' },
  ];
  const TRAITS = {
    wheat: { name: 'Fertile fields', d: 'Farms here make half as much again.' }, wood: { name: 'Old forest', d: 'Lumber camps here make half as much again.' },
    stone: { name: 'Stone hills', d: 'Quarries here make half as much again.' }, gold: { name: 'Gold vein', d: 'Cottages here pay half as much again.' },
    high: { name: 'High ground', d: 'Defenders here fight much harder.' }, horse: { name: 'Horse country', d: 'Riders train twice as fast here.' },
  };
  const LAWS = [ // three paths; the nth law on a path costs n scrolls
    { path: 'War', laws: [['drill', 'Daily drill', 'Soldiers train a third faster.'], ['pincer', 'Pincer tactics', 'Attacking from several sides counts double.'], ['siege', 'Siege masters', 'Catapults cost half and break walls twice as well.'], ['glory', 'Glory', 'A third of the beaten soldiers join you after a capture.']] },
    { path: 'Harvest', laws: [['water', 'Irrigation', 'Farms make a third more.'], ['stores', 'Granaries', 'Your armies eat half as much.'], ['steward', 'Stewards', 'Villages gather for you too, like towns.'], ['golden', 'Golden age', 'Everything you make goes up by 40%.']] },
    { path: 'Crown', laws: [['tax', 'Fair taxes', 'Cottages pay a third more.'], ['envoy', 'Envoys', 'Truces cost half and last twice as long.'], ['mason', 'Royal masons', 'Building costs a fifth less, and walls are stronger.'], ['heart', 'Beloved ruler', 'Free villages beside you join on their own, one each minute.']] },
  ];
  const TEMPER = {
    raider: { name: 'Raiders', d: 'Attack early and love riders. Knights stop them.', mix: [2, 2, 6, 1], nerve: .88, price: 1.4 },
    builder: { name: 'Builders', d: 'Slow to fight, with strong walls. Bring catapults, and watch for a Wonder.', mix: [4, 4, 1, 1], nerve: 1.15, price: .8 },
    schemer: { name: 'Schemers', d: 'Train whatever beats their neighbours. Keep changing your army.', mix: [3, 3, 3, 1], nerve: 1, price: 1 },
  };
  const WONDER = { cost: { wood: 110, stone: 90, gold: 110 }, time: 150 };
  const LEVEL = { easy: { grow: .5, calm: 330, nerve: 1.5, guard: 20, wit: .1 }, normal: { grow: .8, calm: 240, nerve: 1.2, guard: 30, wit: .4 }, hard: { grow: 1.05, calm: 170, nerve: 1.08, guard: 38, wit: .55 } };
  const NAMES = ['Oakford', 'Honeywick', 'Pebble Bay', 'Dunmere', 'Foxhollow', 'Brightwater', 'Applecross', 'Thornbury', 'Goosefield', 'Ravenhill', 'Cloverdale', 'Milkwood', 'Stonebridge', 'Puddleton'];
  const GOALS = [
    { t: 'Swipe across your farms to gather 8 wheat', k: 'wheat', n: 8, gift: { wood: 8 } },
    { t: 'Tap a patch of trees and build a lumber camp', b: 'lumber', n: 2, gift: { wood: 8, gold: 6 } },
    { t: 'Drag from your castle to a village to capture it', k: 'taken', n: 1, gift: { wood: 15, gold: 10 } },
    { t: 'Build a barracks on open grass', b: 'barracks', n: 1, gift: { wheat: 12 } },
    { t: 'Build a cottage so your people pay gold', b: 'cottage', n: 1, gift: { wood: 10 } },
    { t: 'Build a quarry on rocks', b: 'quarry', n: 1, gift: { stone: 8 } },
    { t: 'Set a barracks to train archers, and train 3', k: 'u1', n: 3, gift: { wheat: 10, wood: 10 } },
    { t: 'Open the council and pass your first law', k: 'laws', n: 1, gift: { gold: 15 } },
    { t: 'Upgrade a village to a town, which gathers for you', k: 'seats', n: 1, gift: { gold: 25 } },
    { t: 'Attack one land from two sides at once', k: 'flanks', n: 1, gift: { wheat: 20, stone: 10 } },
    { t: 'Rule 5 lands at once', k: 'lands', n: 5, gift: { wheat: 25, stone: 10 } },
    { t: 'Build a market and trade with a cart', k: 'trades', n: 1, gift: { gold: 20, stone: 10 } },
    { t: 'Sign a truce with a rival', k: 'truces', n: 1, gift: { gold: 20 } },
    { t: 'Capture a rival castle', k: 'castles', n: 1, gift: { gold: 50 } },
  ];
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0);
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tile = (s, x, y) => x < 0 || y < 0 || x >= N || y >= N ? null : s.tiles[y * N + x];
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function newGame({ rivals = 2, level = 'normal' } = {}) {
    const want = [0, 10, 13, 15][rivals], mid = (N - 1) / 2, R = [0, 8.1, 8.9, 9.4][rivals], ph = Math.random() * 9;
    const land = (x, y) => { const dx = x - mid, dy = y - mid, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < R + Math.sin(a * 3 + ph) * .8 + Math.sin(a * 5 + ph * 2) * .5; };
    let seats = [];
    for (let t = 0; t < 4000 && seats.length < want; t++) { const c = { x: rnd(N), y: rnd(N) }; if (land(c.x, c.y) && land(c.x + 1, c.y) && land(c.x - 1, c.y) && land(c.x, c.y + 1) && land(c.x, c.y - 1) && seats.every(o => gap(o, c) > 3.6)) seats.push(c); }
    if (seats.length < want - 1) return newGame({ rivals, level });
    const s = { v: 2, laws: {}, scrolls: 0, scrollIn: 75, eatIn: 10, hungry: false, heartIn: 60, why: '', level, time: 0, over: null, tiles: [], lands: [], armies: [], id: 1, fx: [], goal: 0, stat: {}, cart: null, cartIn: 12, train: true, res: { wheat: 6, wood: 20, stone: 4, gold: 14 }, rivals: [] };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const near = seats.map((c, i) => [gap(c, { x, y }), i]).sort((a, b) => a[0] - b[0])[0];
      s.tiles.push({ x, y, d: land(x, y) && near[0] < 4 ? near[1] : -1, g: 'grass', b: null, lv: 0, p: 0, v: rnd(4) });
    }
    s.lands = seats.map((c, i) => ({ x: c.x, y: c.y, name: '', own: -1, u: [0, 0, 0, 0], trait: null, rally: -1, rallyIn: 0, wonder: 0, lv: 1, castle: false, camp: false, seen: false, links: [], sieges: [], hurt: 0, tr: 0, coin: 0 }));
    const names = mix([...NAMES]); s.lands.forEach((l, i) => { l.name = names[i]; tile(s, l.x, l.y).g = 'seat'; const back = tile(s, l.x - 1, l.y - 1); if (back?.d === i) back.g = 'lawn'; }); // the plot hidden behind each hall stays empty
    for (const t of s.tiles) if (t.d >= 0) for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = tile(s, t.x + dx, t.y + dy); if (o && o.d >= 0 && o.d !== t.d) { const A = s.lands[t.d], C = s.lands[o.d]; if (!A.links.includes(o.d)) A.links.push(o.d); if (!C.links.includes(t.d)) C.links.push(t.d); } }
    const seen = new Set([0]), q = [0]; while (q.length) for (const j of s.lands[q.pop()].links) if (!seen.has(j)) { seen.add(j); q.push(j); }
    const plots = i => s.tiles.filter(t => t.d === i && t.g !== 'seat' && t.g !== 'lawn');
    const homes = [], roomy = s.lands.map((_, i) => i).filter(i => plots(i).length >= 9);
    if (seen.size < s.lands.length || roomy.length < rivals + 1) return newGame({ rivals, level });
    homes.push(pick(roomy)); while (homes.length <= rivals) { const f = i => Math.min(...homes.map(j => gap(s.lands[i], s.lands[j]))); homes.push(roomy.filter(i => !homes.includes(i)).reduce((a, b) => f(b) > f(a) ? b : a)); }
    if (homes.some((h, k) => homes.some((j, m) => k < m && s.lands[h].links.includes(j)))) return newGame({ rivals, level });
    s.lands.forEach((l, i) => {
      const p = mix(plots(i)), home = homes.indexOf(i), kind = rnd(3), f = home >= 0 ? 3 : [2, 4, 1][kind], r = home >= 0 ? 2 : [1, 1, 3][kind];
      p.slice(0, f).forEach(t => t.g = 'forest'); p.slice(f, f + r).forEach(t => t.g = 'rock');
      if (home >= 0) Object.assign(l, { own: home, u: home ? [{ easy: 8, normal: 11, hard: 13 }[level], { easy: 6, normal: 9, hard: 11 }[level], 0, 0] : [5, 4, 0, 0], castle: true }); else { const far = Math.min(...homes.map(h => gap(l, s.lands[h]))); l.camp = far > 6 && Math.random() < .7; l.u = l.camp ? [3, 3 + rnd(3), 9 + rnd(4), 0] : pick([[4 + rnd(4), 0, 0, 0], [0, 4 + rnd(4), 0, 0], [3, 3, 0, 0], [0, 0, 4 + rnd(3), 0]]); l.trait = Math.random() < .8 ? [pick(['horse', 'wood', 'high']), pick(['wood', 'high']), pick(['stone', 'gold', 'high'])][kind] : null; if (kind === 0 && Math.random() < .55) l.trait = pick(['wheat', 'gold']); }
    });
    const lawn = i => plots(i).filter(t => t.g === 'grass' && !t.b);
    homes.forEach(h => lawn(h).slice(0, 2).forEach((t, k) => Object.assign(t, { b: 'farm', lv: 1, p: k ? 6 : 9 })));
    const kinds = mix(Object.keys(TEMPER)); s.rivals = homes.slice(1).map((h, k) => ({ p: k + 1, think: 3 + k, build: 8 + k * 3, out: false, temper: kinds[k], truce: 0, angry: 0, focus: -1, focusFor: 0 })); s.home = homes[0];
    look(s); return s;
  }

  const mine = (s, p) => s.lands.map((_, i) => i).filter(i => s.lands[i].own === p);
  const owner = (s, t) => t.d < 0 ? -1 : s.lands[t.d].own;
  const count = (s, p, b) => s.tiles.filter(t => t.b === b && owner(s, t) === p).length;
  const can = (s, c) => Object.entries(c).every(([k, n]) => s.res[k] >= n);
  const pay = (s, c, k = -1) => { for (const [g, n] of Object.entries(c)) s.res[g] += k * n; };
  const look = s => s.lands.forEach(l => { if (l.own === 0) { l.seen = true; for (const j of l.links) if (!s.lands[j].seen) { s.lands[j].seen = true; s.fx.push({ k: 'reveal', d: j }); } } });
  const tot = u => u[0] + u[1] + u[2] + u[3], strongest = u => u.indexOf(Math.max(...u));
  const law = (s, k) => !!s.laws[k];
  const price = (s, c) => law(s, 'mason') ? Object.fromEntries(Object.entries(c).map(([k, n]) => [k, Math.ceil(n * .8)])) : c;
  const cost = (s, b) => price(s, B[b].cost);
  const up = (s, b, lv) => price(s, Object.fromEntries(Object.entries(B[b].cost).map(([k, n]) => [k, Math.ceil(n * (lv === 2 ? 2 : 4.5))])));
  const seatCost = (s, lv) => price(s, SEAT[lv].cost);
  const unitCost = (s, k) => k === 3 && law(s, 'siege') ? { wood: 3, stone: 2 } : UNITS[k].cost;
  const touching = (s, t) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([x, y]) => tile(s, t.x + x, t.y + y)).filter(o => o && o.b && owner(s, o) === owner(s, t));
  // neighbours help each other: matching producers, cottages by a market, barracks by a forge
  const helpers = (s, t, b = t.b) => touching(s, { x: t.x, y: t.y, d: t.d }).filter(o => b === 'barracks' ? o.b === 'forge' : b === 'cottage' ? o.b === 'market' || o.b === 'cottage' : B[b].make && o.b === b).length;
  const yieldOf = (s, t, b = t.b, lv = t.lv || 1) => { const g = B[b].make, l = s.lands[t.d]; return Math.round(B[b].n * [0, 1, 1.75, 3][lv] * (1 + .2 * helpers(s, t, b)) * (l.trait === g ? 1.5 : 1) * (b === 'farm' && law(s, 'water') || b === 'cottage' && law(s, 'tax') ? 1.33 : 1) * (law(s, 'golden') ? 1.4 : 1)); };
  const trainTime = (s, t) => UNITS[t.u || 0].time / t.lv / (1 + .25 * helpers(s, t)) / (law(s, 'drill') ? 1.33 : 1) / (t.u === 2 && s.lands[t.d].trait === 'horse' ? 2 : 1);
  const eats = s => { const n = s.lands.reduce((a, l) => a + (l.own === 0 ? tot(l.u) : 0), 0) + s.armies.reduce((a, x) => a + (x.p ? 0 : tot(x.u)), 0) + s.lands.reduce((a, l) => a + l.sieges.reduce((b, f) => b + (f.p ? 0 : tot(f.u)), 0), 0); return { n: Math.floor(n), food: Math.floor(n / 6 / (law(s, 'stores') ? 2 : 1)) }; };
  const wall = (s, i) => { const l = s.lands[i]; return 1 + .3 * sum(s.tiles.filter(t => t.d === i && t.b === 'tower').map(t => t.lv)) + (l.castle ? (l.own ? 2 : 1) : 0) + (l.lv - 1) * .1 + (l.trait === 'high' ? .35 : 0) + (l.own === 0 && law(s, 'mason') ? .25 : 0); };
  const edge = (s, p) => p < 0 ? 1 : p ? 1 + Math.min(.4, s.time / 2600) : 1 + .15 * Math.min(6, sum(s.tiles.filter(t => t.b === 'forge' && owner(s, t) === 0).map(t => t.lv)));
  const flank = (s, p, sides) => 1 + (sides - 1) * (p === 0 && law(s, 'pincer') ? .5 : .25);

  /* ---------- battle maths, shared by real fights, the forecast and the rivals ---------- */
  const punch = (x, y) => { const n = tot(y) || 1; return x.reduce((a, k, i) => a + k * UNITS[i].hit * (UNITS[i].beats >= 0 ? 1 + 1.5 * y[UNITS[i].beats] / n : 1), 0); };
  const lose = (u, dmg) => { const n = tot(u); if (n <= 0) return; const k = Math.max(0, 1 - dmg / n); for (let i = 0; i < 4; i++) u[i] *= k; };
  function trade(s, a, p, sides, d, i, dt) {
    const w = wall(s, i), cats = a[3] * (p === 0 && law(s, 'siege') ? 2 : 1), W = 1 + (w - 1) / (1 + cats * .45), hit = punch(a, d) * .16 * edge(s, p) * flank(s, p, sides) + .25, back = punch(d, a) * .16 * W * edge(s, s.lands[i].own) + .25;
    lose(d, hit * dt); lose(a, back * dt);
  }
  function forecast(s, p, u, i, sides = 1) { const a = [...u], d = [...s.lands[i].u]; for (const f of s.lands[i].sieges) if (f.p === p) { f.u.forEach((n, k) => a[k] += n); sides = Math.max(sides, f.sides.length); } for (let k = 0; k < 400 && tot(a) >= .5 && tot(d) >= .5; k++) trade(s, a, p, sides, d, i, .25); return { win: tot(d) < .5, left: Math.round(tot(a)), foe: Math.round(tot(d)) }; }
  const stat = (s, k, n = 1) => { s.stat[k] = (s.stat[k] || 0) + n; };

  /* ---------- things the player does ---------- */
  function gather(s, t, quiet) { if (!t.b || !B[t.b].make || t.p < B[t.b].time || owner(s, t) !== 0) return 0; const n = yieldOf(s, t), k = B[t.b].make; t.p = 0; s.res[k] += n; stat(s, k, n); s.fx.push({ k: 'gain', x: t.x, y: t.y, g: k, n, quiet }); return n; }
  function build(s, t, b) { if (owner(s, t) !== 0 || t.b || t.g !== B[b].on || !can(s, cost(s, b))) return false; pay(s, cost(s, b)); Object.assign(t, { b, lv: 1, p: 0, u: 0 }); s.fx.push({ k: 'built', x: t.x, y: t.y }); return true; }
  function upgrade(s, t) { if (owner(s, t) !== 0 || !t.b || t.lv > 2 || !can(s, up(s, t.b, t.lv + 1))) return false; pay(s, up(s, t.b, t.lv + 1)); t.lv++; s.fx.push({ k: 'built', x: t.x, y: t.y }); return true; }
  function raze(s, t) { if (owner(s, t) !== 0 || !t.b) return false; t.b = null; t.lv = t.p = 0; return true; }
  function raise(s, i) { const l = s.lands[i], n = SEAT[l.lv + 1]; if (l.own !== 0 || !n || !can(s, seatCost(s, l.lv + 1))) return false; pay(s, seatCost(s, l.lv + 1)); l.lv++; s.scrolls++; stat(s, 'seats'); s.fx.push({ k: 'built', x: l.x, y: l.y }); return true; }
  function deal(s) { const c = s.cart; if (!c || !can(s, { [c.want]: c.n })) return false; s.res[c.want] -= c.n; s.res[c.give] += c.m; stat(s, 'trades'); s.fx.push({ k: 'gain', x: c.x, y: c.y, g: c.give, n: c.m }); s.cart = null; s.cartIn = 14; return true; }

  function drillAs(s, t, k) { if (owner(s, t) !== 0 || t.b !== 'barracks') return false; if (t.u !== k) { if (t.p) pay(s, unitCost(s, t.u || 0), 1); t.u = k; t.p = 0; } return true; }
  const nextLaw = (s, path) => LAWS[path].laws.findIndex(l => !s.laws[l[0]]);
  function pass(s, path) { const k = nextLaw(s, path); if (k < 0 || s.scrolls < k + 1) return false; s.scrolls -= k + 1; s.laws[LAWS[path].laws[k][0]] = 1; stat(s, 'laws'); return true; }
  const might = (s, p) => sum(mine(s, p).map(i => tot(s.lands[i].u))) + mine(s, p).length * 3;
  function truceCost(s, p) { const r = s.rivals[p - 1]; return Math.ceil(clamp(22 * might(s, p) / Math.max(8, might(s, 0)), 10, 60) * TEMPER[r.temper].price * (law(s, 'envoy') ? .5 : 1) * (r.angry > 0 ? 2 : 1)); }
  function truce(s, p) { const r = s.rivals[p - 1], c = { gold: truceCost(s, p) }; if (r.out || r.truce > 0 || wonderOf(s, 0) || !can(s, c)) return false; pay(s, c); r.truce = law(s, 'envoy') ? 200 : 100; s.armies = s.armies.filter(a => { const own = s.lands[a.r[a.r.length - 1]].own; if (a.p === p && own === 0 || a.p === 0 && own === p) { const home = mine(s, a.p)[0]; if (home !== undefined) add(s.lands[home].u, a.u); return false; } return true; }); for (const l of s.lands) for (const f of [...l.sieges]) if (l.own === 0 && f.p === p || l.own === p && f.p === 0) back(s, l, f); stat(s, 'truces'); s.fx.push({ k: 'truce', p }); return true; }
  function betray(s, p) { const r = s.rivals[p - 1]; if (!(r.truce > 0)) return false; r.truce = 0; r.angry = 150; s.fx.push({ k: 'broken', p }); return true; }
  function incite(s, p, q) { const r = s.rivals[p - 1], c = { gold: 20 }; if (!(r.truce > 0) || p === q || s.rivals[q - 1].out || !can(s, c)) return false; pay(s, c); r.focus = q; r.focusFor = 90; return true; }
  const wonderOf = (s, p) => s.lands.find(l => l.wonder > 0 && l.own === p);
  function wonder(s, i) { const l = s.lands[i], c = price(s, WONDER.cost); if (l.own !== 0 || l.lv < 3 || wonderOf(s, 0) || !can(s, c)) return false; pay(s, c); l.wonder = WONDER.time; for (const r of s.rivals) r.truce = 0; s.fx.push({ k: 'wonder', d: i, p: 0 }); return true; }

  /* ---------- armies ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), add = (u, v) => { for (let i = 0; i < 4; i++) u[i] += v[i]; };
  const pickOut = (l, share = 1, kinds = [1, 1, 1, 1]) => { const u = l.u.map((n, i) => kinds[i] ? Math.floor(Math.floor(n + .01) * share + (share < 1 ? .5 : 0)) : 0); if (tot(l.u) - tot(u) < .95) { const k = strongest(u); u[k] = Math.max(0, u[k] - 1); } return u; }; // someone always stays home
  function back(s, l, f) { const i = s.lands.indexOf(l), to = f.sides.find(j => s.lands[j].own === f.p) ?? l.links.find(j => s.lands[j].own === f.p); l.sieges = l.sieges.filter(x => x !== f); if (to === undefined) return false; s.armies.push({ id: s.id++, p: f.p, u: f.u, r: [i, to], leg: 0, t: 0, home: 1 }); return true; }
  function retreat(s, i) { const f = s.lands[i].sieges.find(f => f.p === 0); return f ? back(s, s.lands[i], f) : false; }
  function route(s, p, a, b) { // through your own lands, then one step out
    const from = { [a]: -1 }, q = [a]; while (q.length) { const i = q.shift(); if (i === b) { const r = []; for (let k = b; k !== -1; k = from[k]) r.unshift(k); return r; } if (i === a || s.lands[i].own === p) for (const j of s.lands[i].links) if (!(j in from)) { from[j] = i; q.push(j); } } return null;
  }
  function send(s, p, a, b, u) { const l = s.lands[a]; if (a === b || l.own !== p || tot(u) < 1 || u.some((n, i) => n > l.u[i] + .05)) return false; const lord = s.lands[b].own; if (p === 0 && lord > 0 && s.rivals[lord - 1].truce > 0) return false; const r = route(s, p, a, b); if (!r) return false; for (let k = 0; k < 4; k++) l.u[k] = Math.max(0, l.u[k] - u[k]); s.armies.push({ id: s.id++, p, u: [...u], r, leg: 0, t: 0 }); s.fx.push({ k: 'march', p, d: a }); return true; }
  function arrive(s, a) { const i = a.r[a.r.length - 1], l = s.lands[i]; if (l.own === a.p) { add(l.u, a.u); return; } if (l.own > 0 && a.p === 0 && s.rivals[l.own - 1].truce > 0 || l.own === 0 && a.p > 0 && s.rivals[a.p - 1].truce > 0) { back(s, l, { p: a.p, u: a.u, sides: [a.r[a.r.length - 2]] }); return; } const from = a.r[a.r.length - 2], f = l.sieges.find(f => f.p === a.p); if (f) { add(f.u, a.u); if (!f.sides.includes(from)) { f.sides.push(from); if (a.p === 0) { stat(s, 'flanks'); s.fx.push({ k: 'flank', d: i }); } } } else l.sieges.push({ p: a.p, u: a.u, sides: [from], n0: 0 }); if (l.own === 0) s.fx.push({ k: 'alarm', d: i, p: a.p }); }
  function capture(s, i, f) {
    const l = s.lands[i], old = l.own, castle = l.castle, camp = l.camp; const glory = f.p === 0 && law(s, 'glory') ? (l.lost || 0) / 3 : 0; l.own = f.p; l.u = f.u.map(n => Math.round(n)); if (tot(l.u) < 1) l.u[strongest(f.u)] = 1; if (glory >= 1) l.u[0] += Math.floor(glory); l.lost = 0; l.rally = -1; l.wonder = 0; l.camp = false; l.sieges = l.sieges.filter(x => x !== f && x.p !== f.p); for (const t of s.tiles) if (t.d === i) t.p = 0;
    s.fx.push({ k: 'taken', d: i, p: f.p, old });
    if (f.p === 0) { stat(s, 'taken'); s.scrolls++; if (camp) { s.res.gold += 25; s.res.stone += 10; s.fx.push({ k: 'chest', d: i }); } }
    if (castle && old >= 0) { l.castle = false; if (f.p === 0) stat(s, 'castles'); if (old > 0) { s.rivals[old - 1].out = true; for (const j of mine(s, old)) { s.lands[j].own = -1; s.lands[j].wonder = 0; s.lands[j].u = s.lands[j].u.map(n => Math.floor(n / 2)); if (tot(s.lands[j].u) < 2) s.lands[j].u[0] += 2; } s.armies = s.armies.filter(a => a.p !== old); s.fx.push({ k: 'fallen', p: old }); } }
    look(s);
    if (!mine(s, 0).length) s.over = 'lost'; else if (s.rivals.every(r => r.out)) s.over = 'won';
  }

  /* ---------- the clock ---------- */
  function step(s, dt) {
    if (s.over) return; s.time += dt;
    let kn = 0; const forge = edge(s, 0);
    for (const t of s.tiles) {
      const p = owner(s, t); if (!t.b || p !== 0) continue; const b = B[t.b], l = s.lands[t.d];
      if (b.make) { t.p = Math.min(b.time, t.p + dt); if ((l.lv > 1 || law(s, 'steward')) && t.p >= b.time) gather(s, t, true); }
      if (t.b === 'barracks' && s.train && tot(l.u) < SEAT[l.lv].cap && !l.sieges.length) { const k = t.u || 0; if (t.p > 0 || can(s, unitCost(s, k))) { if (!t.p) pay(s, unitCost(s, k)); t.p += dt; if (t.p >= trainTime(s, t)) { t.p = 0; l.u[k]++; stat(s, 'knights'); stat(s, 'u' + k); s.fx.push({ k: 'knight', x: t.x, y: t.y, d: t.d }); } } }
    }
    s.lands.forEach((l, i) => {
      if (l.own === 0) {
        if (l.castle && tot(l.u) < 10 && !l.sieges.length && (l.tr += dt) >= 9) { l.tr = 0; l.u[0]++; } // the castle always finds a few volunteers
        l.coin += dt * l.lv; if (l.coin >= 14) { l.coin = 0; s.res.gold += 2; }
        if (l.rally >= 0) { if (s.lands[l.rally].own !== 0) l.rally = -1; else if ((l.rallyIn -= dt) <= 0) { l.rallyIn = 9; if (tot(l.u) >= 5 && !l.sieges.length) { const u = pickOut(l), over = 2; const k = strongest(u); u[k] = Math.max(0, u[k] - over); send(s, 0, i, l.rally, u); } } }
      }
      if (l.wonder > 0 && !l.sieges.length && (l.wonder -= dt) <= 0) { l.wonder = 0; s.why = 'wonder'; s.over = l.own === 0 ? 'won' : 'lost'; s.why += l.own ? ':' + l.own : ''; s.fx.push({ k: 'over' }); }
    });
    if (s.over) return;
    if ((s.scrollIn -= dt) <= 0) { s.scrollIn = 75; s.scrolls++; s.fx.push({ k: 'scroll' }); }
    if ((s.eatIn -= dt) <= 0) { s.eatIn = 10; const f = eats(s).food; if (s.res.wheat >= f) { s.res.wheat -= f; s.hungry = false; } else { s.res.wheat = 0; const l = s.lands.filter(l => l.own === 0 && tot(l.u) > 2).sort((a, b) => tot(b.u) - tot(a.u))[0]; if (l) { l.u[strongest(l.u)]--; if (l.u[strongest(l.u)] < 0) l.u = l.u.map(n => Math.max(0, n)); } if (!s.hungry) s.fx.push({ k: 'hungry' }); s.hungry = true; } }
    if (law(s, 'heart') && (s.heartIn -= dt) <= 0) { s.heartIn = 60; const j = mine(s, 0).flatMap(i => s.lands[i].links).find(j => s.lands[j].own < 0 && !s.lands[j].camp && !s.lands[j].sieges.length); if (j !== undefined) capture(s, j, { p: 0, u: s.lands[j].u }); }
    // trade carts
    const m = s.tiles.filter(t => t.b === 'market' && owner(s, t) === 0);
    if (s.cart) { s.cart.left -= dt; if (s.cart.left <= 0 || !m.some(t => t.x === s.cart.x && t.y === s.cart.y)) { s.cart = null; s.cartIn = 10; } }
    else if (m.length && (s.cartIn -= dt * (1 + .4 * (sum(m.map(t => t.lv)) - 1))) <= 0) { const t = pick(m), rate = { wheat: 1, wood: 1.1, stone: 1.6, gold: 1.4 }, give = pick(GOODS), want = pick(GOODS.filter(g => g !== give)), n = 6 + 2 * rnd(5); s.cart = { x: t.x, y: t.y, want, n, give, m: Math.round(n * rate[want] / rate[give] * (1.35 + .15 * t.lv)), left: 40 }; s.fx.push({ k: 'cart' }); }
    // marching
    for (const a of [...s.armies]) {
      const A = s.lands[a.r[a.leg]], C = s.lands[a.r[a.leg + 1]]; a.t += dt * Math.min(...UNITS.map((U, k) => a.u[k] >= .5 ? U.speed : 9)) / gap(A, C);
      if (a.t >= 1) { a.leg++; a.t = 0; const l = s.lands[a.r[a.leg]]; if (a.leg === a.r.length - 1 || l.own !== a.p) { a.r.length = a.leg + 1; s.armies.splice(s.armies.indexOf(a), 1); arrive(s, a); } }
    }
    // battles: bigger armies wear the other side down faster
    s.lands.forEach((l, i) => {
      for (const f of [...l.sieges]) {
        if (!l.sieges.includes(f) || f.p === l.own) { l.sieges = l.sieges.filter(x => x !== f); if (f.p === l.own) add(l.u, f.u); continue; }
        const was = tot(l.u); trade(s, f.u, f.p, f.sides.length, l.u, i, dt); l.lost = (l.lost || 0) + was - tot(l.u);
        if (tot(f.u) < .5) { l.sieges = l.sieges.filter(x => x !== f); if (!l.sieges.length) l.lost = 0; l.u = l.u.map(n => Math.round(n)); if (tot(l.u) < 1) l.u[0] = 1; s.fx.push({ k: 'held', d: i, p: l.own, by: f.p }); if (f.p === 0 || l.own === 0) stat(s, 'battles'); } else if (tot(l.u) < .5) capture(s, i, f);
      }
    });
    if (s.over) return;
    for (const r of s.rivals) if (!r.out) rival(s, r, dt);
    const g = GOALS[s.goal]; if (g && progress(s, g) >= g.n) { pay(s, g.gift, 1); s.goal++; s.fx.push({ k: 'goal', gift: g.gift }); }
  }
  const progress = (s, g) => g.b ? count(s, 0, g.b) : g.k === 'lands' ? mine(s, 0).length : s.stat[g.k] || 0;

  function rival(s, r, dt) {
    const L = LEVEL[s.level], p = r.p, own = mine(s, p), T = s.tiles, M = TEMPER[r.temper], foe = i => s.lands[i].links.filter(j => s.lands[j].own !== p);
    if (r.truce > 0 && (r.truce -= dt) <= 0) { r.truce = 0; s.fx.push({ k: 'ended', p }); } r.angry = Math.max(0, r.angry - dt); r.focusFor = Math.max(0, r.focusFor - dt);
    for (const i of own) {
      const l = s.lands[i], b = T.filter(t => t.d === i && t.b), bar = sum(b.filter(t => t.b === 'barracks').map(t => t.lv)); if (l.sieges.length) continue;
      l.tr += dt * L.grow * (l.castle ? 2.2 : 1) * (.045 + .075 * bar + .008 * b.length);
      if (l.tr >= 1) { l.tr = 0; if (tot(l.u) < (l.castle ? 60 : SEAT[l.lv].cap)) { let k; const near = foe(i).filter(j => s.lands[j].own >= 0); if (near.length && Math.random() < (r.temper === 'schemer' ? .65 : L.wit)) { const v = strongest(s.lands[pick(near)].u); k = UNITS.findIndex(U => U.beats === v); } if (k === undefined || k < 0) { const m = M.mix.map((w, k) => k === 3 && s.time < 200 ? 0 : w); let x = Math.random() * sum(m); k = 0; while ((x -= m[k]) > 0 && k < 3) k++; } l.u[k]++; } }
    }
    if ((r.build -= dt * L.grow * (r.temper === 'builder' ? 1.3 : 1)) <= 0) {
      r.build = 13; const free = T.filter(t => owner(s, t) === p && !t.b && t.g !== 'seat' && t.g !== 'lawn'), raisable = own.filter(i => s.lands[i].lv < 3 && T.filter(t => t.d === i && t.b).length > 3 * s.lands[i].lv);
      if (raisable.length && Math.random() < .3) s.lands[pick(raisable)].lv++;
      else if (free.length) { const t = pick(free), have = count(s, p, 'barracks'); t.b = t.g === 'forest' ? 'lumber' : t.g === 'rock' ? 'quarry' : (!have || have < own.length * 1.3 && Math.random() < .55) ? 'barracks' : pick(['farm', 'farm', 'cottage', 'cottage', 'market', 'tower', ...(r.temper === 'builder' ? ['tower', 'tower'] : [])]); t.lv = 1; t.p = 0; }
      else { const t = pick(T.filter(t => owner(s, t) === p && t.b && t.lv < 3)); if (t) t.lv++; }
      if (s.time > { easy: 1500, normal: 660, hard: 540 }[s.level] && r.temper === 'builder' && !s.lands.some(l => l.wonder > 0)) { const i = own.find(i => s.lands[i].lv > 2); if (i !== undefined) { s.lands[i].wonder = WONDER.time * 1.3; s.lands[i].seen = true; s.fx.push({ k: 'wonder', d: i, p }); } }
    }
    if ((r.think -= dt) > 0) return; r.think = 3.5 + Math.random() * 2;
    const guard = Math.min(L.guard, 11 + s.time * L.guard / 500);
    // rush help to a land the person is attacking or marching on
    for (const i of own) { const l = s.lands[i], foes = s.armies.filter(a => a.p !== p && a.r[a.r.length - 1] === i).concat(l.sieges); if (!foes.length || s.level === 'easy' && Math.random() < .5) continue; const need = sum(foes.map(f => tot(f.u))) - tot(l.u); if (need > -3) { const j = l.links.filter(j => s.lands[j].own === p && !s.lands[j].sieges.length && tot(s.lands[j].u) > (s.lands[j].castle ? guard + 6 : 4)).sort((a, b) => tot(s.lands[b].u) - tot(s.lands[a].u))[0]; if (j !== undefined) send(s, p, j, i, s.lands[j].u.map(k => Math.floor(k * (s.lands[j].castle ? .3 : .7)))); } }
    // pull out of a fight that is going badly
    for (const l of s.lands) { const f = l.sieges.find(f => f.p === p); if (f && tot(f.u) > 4 && !forecast(s, p, [0, 0, 0, 0], s.lands.indexOf(l)).win && Math.random() < .5) back(s, l, f); }
    let best = null; const nerve = L.nerve * M.nerve * (r.angry > 0 ? .9 : 1);
    for (const i of own) {
      const l = s.lands[i], n = Math.floor(tot(l.u)); if (l.sieges.length) continue; const front = foe(i);
      const part = keep => { const share = clamp((n - keep) / Math.max(1, n), 0, 1); return l.u.map(k => Math.floor(k * share + .3)).map((k, x) => Math.min(k, Math.floor(l.u[x] + .01))); };
      if (!front.length) { if (n > 4) { const to = own.filter(j => foe(j).length).sort((a, b) => tot(s.lands[a].u) - tot(s.lands[b].u))[0]; if (to !== undefined) send(s, p, i, to, part(2)); } continue; }
      const danger = Math.max(0, ...front.map(j => s.lands[j].own >= 0 ? tot(s.lands[j].u) : 0)), u = part(Math.ceil(l.castle ? guard + danger * .3 : 1 + danger * .15)); if (tot(u) < 2) continue;
      for (const j of front) {
        const e = s.lands[j], prize = e.wonder > 0; if (e.own === 0 && (r.truce > 0 || s.time < L.calm && !prize)) continue; if (s.armies.some(a => a.p === p && a.r[a.r.length - 1] === j) && !prize) continue;
        const cold = { ...forecast(s, p, u.map(k => k / (prize ? 1 : nerve)), j) }; if (!cold.win) continue;
        const v = 10 + cold.left + (e.castle ? 12 : 0) + (e.own < 0 ? 5 : 0) + (e.trait ? 2 : 0) + (prize ? 40 : 0) + (r.focusFor > 0 && e.own === r.focus ? 30 : 0) + (r.angry > 0 && e.own === 0 ? 10 : 0); if (!best || v > best.v) best = { v, i, j, u };
      }
    }
    if (best) { send(s, p, best.i, best.j, best.u); if (s.level !== 'easy') for (const i of s.lands[best.j].links) if (i !== best.i && s.lands[i].own === p && !s.lands[i].sieges.length && !s.lands[i].castle && tot(s.lands[i].u) > 6) { send(s, p, i, best.j, s.lands[i].u.map(k => Math.floor(k * .6))); break; } }
  }
  function modernise(s) { // saves from before soldiers had types
    if (s.v === 2) return s; const kinds = mix(Object.keys(TEMPER)); Object.assign(s, { v: 2, laws: {}, scrolls: 1, scrollIn: 75, eatIn: 10, hungry: false, heartIn: 60, why: '', goal: Math.min(s.goal, 6) });
    for (const l of s.lands) { Object.assign(l, { u: [Math.round(l.n || 0), 0, 0, 0], trait: null, rally: -1, rallyIn: 0, wonder: 0 }); l.sieges = l.sieges.map(f => ({ p: f.p, u: [f.n, 0, 0, 0], sides: [l.links[0]] })); }
    for (const a of s.armies) a.u = [a.n, 0, 0, 0]; s.rivals.forEach((r, k) => Object.assign(r, { temper: kinds[k], truce: 0, angry: 0, focus: -1, focusFor: 0 })); return s;
  }
  return { N, GOODS, REALMS, B, SEAT, LEVEL, GOALS, UNITS, TRAITS, LAWS, TEMPER, WONDER, newGame, modernise, tile, mine, owner, count, can, tot, strongest, law, price, cost, up, seatCost, unitCost, helpers, yieldOf, trainTime, eats, wall, edge, flank, forecast, gather, build, upgrade, raze, raise, deal, drillAs, nextLaw, pass, truceCost, truce, betray, incite, wonderOf, wonder, pickOut, retreat, route, send, step, progress, gap };
})();
if (typeof module !== 'undefined') module.exports = K;
