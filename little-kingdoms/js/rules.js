/* Little Kingdoms: the living world. Runs in real time through step(s, dt). No DOM in here,
   so tools/simulate.js can play fast-forward matches in Node. Player 0 is the person. */
const K = (() => {
  // n: grid width. lands/r: for each number of rivals. pace stretches how late a rival may start a Wonder
  const SIZES = {
    small: { name: 'Small', n: 19, most: 3, lands: [0, 10, 13, 15], r: [0, 8.1, 8.9, 9.4], pace: 1 },
    medium: { name: 'Medium', n: 25, most: 4, lands: [0, 21, 23, 24, 24], r: [0, 11.4, 11.8, 12, 12], pace: 1.6 },
    large: { name: 'Large', n: 33, most: 5, lands: [0, 38, 40, 41, 42, 42], r: [0, 15.4, 15.8, 16, 16, 16], pace: 2.8 },
    huge: { name: 'Huge', n: 41, most: 5, lands: [0, 60, 62, 64, 65, 66], r: [0, 19.4, 19.7, 20, 20, 20], pace: 3.8 },
  };
  // What battle points buy. Every number shown to the player comes from the same table the rules read.
  const pc = (n, k) => `+${n * k}%`;
  const PERKS = {
    knight: { group: 'Soldiers', name: 'Strong knights', icon: 'u0', max: 5, cost: 1, by: 12, d: n => `${pc(n, 12)} strength` },
    archer: { group: 'Soldiers', name: 'Strong archers', icon: 'u1', max: 5, cost: 1, by: 12, d: n => `${pc(n, 12)} strength` },
    rider: { group: 'Soldiers', name: 'Strong riders', icon: 'u2', max: 5, cost: 1, by: 12, d: n => `${pc(n, 12)} strength` },
    cat: { group: 'Soldiers', name: 'Strong catapults', icon: 'u3', max: 5, cost: 1, by: 12, d: n => `${pc(n, 12)} strength and wall breaking` },
    drill: { group: 'Soldiers', name: 'Fast training', icon: 'clock', max: 5, cost: 1, by: 10, d: n => `Soldiers train ${n * 10}% faster` },
    feet: { group: 'Soldiers', name: 'Swift marching', icon: 'boot', max: 5, cost: 1, by: 12, d: n => `Armies move ${n * 12}% faster` },
    walls: { group: 'Soldiers', name: 'Thick walls', icon: 'shield', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} defense in all your lands` },
    farm: { group: 'Resources', name: 'Rich farms', icon: 'wheat', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} wheat` },
    wood: { group: 'Resources', name: 'Tall forests', icon: 'wood', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} wood` },
    mine: { group: 'Resources', name: 'Deep quarries', icon: 'stone', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} stone` },
    gold: { group: 'Resources', name: 'Wealthy towns', icon: 'gold', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} gold from cottages` },
    land: { group: 'Starting layout', name: 'Extra village', icon: 'flag', max: 2, cost: 3, d: n => `Begin with ${n} more village${n > 1 ? 's' : ''}` },
    built: { group: 'Starting layout', name: 'Ready buildings', icon: 'house', max: 4, cost: 1, d: n => 'Begin with a ' + ['lumber camp', 'cottage', 'quarry', 'barracks'].slice(0, n).join(', ') },
    guard: { group: 'Starting layout', name: 'Bigger garrison', icon: 'u0', max: 5, cost: 1, d: n => `Begin with ${n * 3} more soldiers` },
    stock: { group: 'Starting layout', name: 'Full stores', icon: 'chest', max: 5, cost: 1, d: n => `Begin with +${n * 8} wheat, +${n * 10} wood, +${n * 5} stone, +${n * 8} gold` },
    wise: { group: 'Starting layout', name: 'Wise council', icon: 'scroll', max: 3, cost: 1, d: n => `Begin with ${n} scroll${n > 1 ? 's' : ''} for laws` },
  };
  // Ready-made kingdoms: spent from left to right until the points run out. Rivals pick from these too.
  const STYLES = {
    balanced: { name: 'Balanced', plan: { knight: 1, archer: 1, rider: 1, farm: 2, wood: 2, gold: 2, drill: 2, mine: 1, guard: 1, walls: 1, stock: 1, cat: 1, feet: 1, wise: 1, built: 2 } },
    archers: { name: 'Master archers', plan: { archer: 5, drill: 3, wood: 2, farm: 2, walls: 2, guard: 1, feet: 3, gold: 2 } },
    knights: { name: 'Iron knights', plan: { knight: 5, farm: 3, drill: 3, guard: 3, walls: 1, gold: 3, mine: 2 } },
    riders: { name: 'Horse lords', plan: { rider: 5, feet: 3, farm: 3, gold: 3, drill: 3, guard: 3 } },
    siege: { name: 'Siege crafters', plan: { cat: 5, wood: 3, mine: 3, knight: 3, drill: 3, farm: 3 } },
    harvest: { name: 'Rich harvest', plan: { farm: 4, wood: 4, gold: 4, mine: 3, built: 3, drill: 2 } },
    walls: { name: 'Mountain keep', plan: { walls: 5, archer: 3, mine: 3, gold: 2, built: 2, guard: 3, wood: 2 } },
    settlers: { name: 'First settlers', plan: { land: 2, built: 4, guard: 2, farm: 2, drill: 2, wood: 2, gold: 2 } },
  };
  const spent = b => Object.entries(b || {}).reduce((a, [k, n]) => a + n * PERKS[k].cost, 0);
  function styled(key, points) { const b = {}; for (const [k, n] of Object.entries(STYLES[key].plan)) for (let i = 0; i < n; i++) if (points >= PERKS[k].cost) { b[k] = (b[k] || 0) + 1; points -= PERKS[k].cost; } return b; }
  const GOODS = ['wheat', 'wood', 'stone', 'gold'];
  const REALMS = [{ name: 'Your kingdom', color: '#2f6bff' }, { name: 'Ruby Realm', color: '#f0323c' }, { name: 'Violet Court', color: '#9a3df0' }, { name: 'Amber Crown', color: '#ff8a00' }, { name: 'Rose Garden', color: '#ff5fb0' }, { name: 'Midnight Guard', color: '#3c4358' }];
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
  const NAMES = ['Oakford', 'Honeywick', 'Pebble Bay', 'Dunmere', 'Foxhollow', 'Brightwater', 'Applecross', 'Thornbury', 'Goosefield', 'Ravenhill', 'Cloverdale', 'Milkwood', 'Stonebridge', 'Puddleton', ...['Amber', 'Bramble', 'Copper', 'Daisy', 'Elder', 'Fern', 'Hazel', 'Ivy', 'Juniper', 'Larch', 'Maple', 'Otter', 'Primrose'].flatMap(a => ['ford', 'wick', 'mere', 'dale'].map(b => a + b))];
  const GOALS = [
    { t: 'Swipe across your farms to gather 8 wheat', k: 'wheat', n: 8, gift: { wood: 8 } },
    { t: 'Tap a patch of trees and build a lumber camp', b: 'lumber', n: 2, gift: { wood: 8, gold: 6 } },
    { t: 'Drag from your castle to a village to capture it', k: 'taken', n: 1, gift: { wood: 15, gold: 10 } },
    { t: 'Build a quarry on rocks', b: 'quarry', n: 1, gift: { stone: 8 } },
    { t: 'Build a barracks on open grass', b: 'barracks', n: 1, gift: { wheat: 12 } },
    { t: 'Build a cottage so your people pay gold', b: 'cottage', n: 1, gift: { wood: 10 } },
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
  const tile = (s, x, y) => x < 0 || y < 0 || x >= s.n || y >= s.n ? null : s.tiles[y * s.n + x];
  const byLand = new WeakMap(), plotsOf = (s, i) => { let m = byLand.get(s.tiles); if (!m) { m = s.lands.map(() => []); for (const t of s.tiles) if (t.d >= 0) m[t.d].push(t); byLand.set(s.tiles, m); } return m[i]; }; // which tiles make up a land never changes
  const perk = (s, p, k) => (p < 0 ? 0 : p ? s.rivals[p - 1].perks[k] : s.perks[k]) || 0, plus = (s, p, k) => 1 + perk(s, p, k) * PERKS[k].by / 100;
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function newGame(o = {}) {
    const { level = 'normal', size = 'small', points = 15, perks = {} } = o, Z = SIZES[size], rivals = Math.min(o.rivals || 2, Z.most), N = Z.n;
    const want = Z.lands[rivals], mid = (N - 1) / 2, R = Z.r[rivals], ph = Math.random() * 9, wob = N / 19;
    const land = (x, y) => { const dx = x - mid, dy = y - mid, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < R + (Math.sin(a * 3 + ph) * .8 + Math.sin(a * 5 + ph * 2) * .5) * Math.min(1.3, wob); };
    let seats = [];
    for (let t = 0; t < 9000 && seats.length < want; t++) { const c = { x: rnd(N), y: rnd(N) }; if (land(c.x, c.y) && land(c.x + 1, c.y) && land(c.x - 1, c.y) && land(c.x, c.y + 1) && land(c.x, c.y - 1) && seats.every(o => gap(o, c) > 3.6)) seats.push(c); }
    if (seats.length < want * .92 - .5) return newGame(o);
    const s = { v: 3, n: N, size, points, perks: { ...perks }, carry: {}, laws: {}, scrolls: 0, scrollIn: 75, eatIn: 10, hungry: false, heartIn: 60, why: '', level, time: 0, over: null, tiles: [], lands: [], armies: [], id: 1, fx: [], goal: 0, stat: {}, cart: null, cartIn: 12, train: true, res: { wheat: 6, wood: 20, stone: 4, gold: 14 }, rivals: [] };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const near = seats.map((c, i) => [gap(c, { x, y }), i]).sort((a, b) => a[0] - b[0])[0];
      s.tiles.push({ x, y, d: land(x, y) && near[0] < 4 ? near[1] : -1, g: 'grass', b: null, lv: 0, p: 0, v: rnd(4) });
    }
    s.lands = seats.map((c, i) => ({ x: c.x, y: c.y, name: '', own: -1, u: [0, 0, 0, 0], trait: null, rally: -1, rallyIn: 0, wonder: 0, lv: 1, castle: false, camp: false, seen: false, links: [], sieges: [], hurt: 0, tr: 0, coin: 0 }));
    const names = mix([...NAMES]); s.lands.forEach((l, i) => { l.name = names[i]; tile(s, l.x, l.y).g = 'seat'; for (const k of [1, 2]) { const back = tile(s, l.x - k, l.y - k); if (back?.d === i) back.g = 'lawn'; } }); // plots hidden behind each hall stay empty
    for (const t of s.tiles) if (t.d >= 0) for (const [dx, dy] of [[1, 0], [0, 1]]) { const o = tile(s, t.x + dx, t.y + dy); if (o && o.d >= 0 && o.d !== t.d) { const A = s.lands[t.d], C = s.lands[o.d]; if (!A.links.includes(o.d)) A.links.push(o.d); if (!C.links.includes(t.d)) C.links.push(t.d); } }
    const seen = new Set([0]), q = [0]; while (q.length) for (const j of s.lands[q.pop()].links) if (!seen.has(j)) { seen.add(j); q.push(j); }
    const plots = i => s.tiles.filter(t => t.d === i && t.g !== 'seat' && t.g !== 'lawn');
    const homes = [], roomy = s.lands.map((_, i) => i).filter(i => plots(i).length >= 9);
    if (seen.size < s.lands.length || roomy.length < rivals + 1) return newGame(o);
    homes.push(pick(roomy)); while (homes.length <= rivals) { const f = i => Math.min(...homes.map(j => gap(s.lands[i], s.lands[j]))); homes.push(roomy.filter(i => !homes.includes(i)).reduce((a, b) => f(b) > f(a) ? b : a)); }
    if (homes.some((h, k) => homes.some((j, m) => k < m && s.lands[h].links.includes(j)))) return newGame(o);
    s.lands.forEach((l, i) => {
      const p = mix(plots(i)), home = homes.indexOf(i), kind = rnd(3), f = home >= 0 ? 3 : [2, 4, 1][kind], r = home >= 0 ? 2 : [1, 1, 3][kind];
      p.slice(0, f).forEach(t => t.g = 'forest'); p.slice(f, f + r).forEach(t => t.g = 'rock');
      if (home >= 0) Object.assign(l, { own: home, u: home ? [{ easy: 8, normal: 11, hard: 13 }[level], { easy: 6, normal: 9, hard: 11 }[level], 0, 0] : [5, 4, 0, 0], castle: true }); else { const far = Math.min(...homes.map(h => gap(l, s.lands[h]))); l.camp = far > 6 && Math.random() < .7 / wob ** 1.5; l.u = l.camp ? [3, 3 + rnd(3), 9 + rnd(4), 0] : pick([[4 + rnd(4), 0, 0, 0], [0, 4 + rnd(4), 0, 0], [3, 3, 0, 0], [0, 0, 4 + rnd(3), 0]]); l.trait = Math.random() < .8 ? [pick(['horse', 'wood', 'high']), pick(['wood', 'high']), pick(['stone', 'gold', 'high'])][kind] : null; if (kind === 0 && Math.random() < .55) l.trait = pick(['wheat', 'gold']); }
    });
    const lawn = i => plots(i).filter(t => t.g === 'grass' && !t.b);
    homes.forEach(h => lawn(h).slice(0, 2).forEach((t, k) => Object.assign(t, { b: 'farm', lv: 1, p: k ? 6 : 9 })));
    const kinds = mix(Object.keys(TEMPER)), styles = mix(Object.keys(STYLES).filter(k => k !== 'balanced')); s.rivals = homes.slice(1).map((h, k) => ({ p: k + 1, think: 3 + k, build: 8 + k * 3, out: false, temper: kinds[k % 3], style: styles[k], perks: styled(styles[k], points), truce: 0, angry: 0, focus: -1, focusFor: 0 })); s.home = homes[0];
    homes.forEach((h, p) => { // starting layout
      const l = s.lands[h], best = strongest(['knight', 'archer', 'rider', 'cat'].map((k, i) => i < 3 ? perk(s, p, k) + (i ? 0 : .5) : -1)); l.u[best] += 3 * perk(s, p, 'guard');
      ['lumber', 'cottage', 'quarry', 'barracks'].slice(0, perk(s, p, 'built')).forEach(b => { const t = plots(h).find(t => !t.b && t.g === B[b].on); if (t) Object.assign(t, { b, lv: 1, p: 0, u: b === 'barracks' ? best : 0 }); });
      l.links.filter(j => s.lands[j].own < 0).sort((a, b) => s.lands[a].camp - s.lands[b].camp).slice(0, perk(s, p, 'land')).forEach(j => { Object.assign(s.lands[j], { own: p, camp: false, u: [3, 1, 0, 0] }); });
    });
    const st = perk(s, 0, 'stock'); pay(s, { wheat: 8 * st, wood: 10 * st, stone: 5 * st, gold: 8 * st }, 1); s.scrolls = perk(s, 0, 'wise');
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
  const yieldOf = (s, t, b = t.b, lv = t.lv || 1) => { const g = B[b].make, l = s.lands[t.d]; return Math.round(10 * B[b].n * plus(s, 0, { wheat: 'farm', wood: 'wood', stone: 'mine', gold: 'gold' }[g]) * [0, 1, 1.75, 3][lv] * (1 + .2 * helpers(s, t, b)) * (l.trait === g ? 1.5 : 1) * (b === 'farm' && law(s, 'water') || b === 'cottage' && law(s, 'tax') ? 1.33 : 1) * (law(s, 'golden') ? 1.4 : 1)) / 10; };
  const trainTime = (s, t) => UNITS[t.u || 0].time / t.lv / (1 + .25 * helpers(s, t)) / (law(s, 'drill') ? 1.33 : 1) / plus(s, 0, 'drill') / (t.u === 2 && s.lands[t.d].trait === 'horse' ? 2 : 1);
  const eats = s => { const n = s.lands.reduce((a, l) => a + (l.own === 0 ? tot(l.u) : 0), 0) + s.armies.reduce((a, x) => a + (x.p ? 0 : tot(x.u)), 0) + s.lands.reduce((a, l) => a + l.sieges.reduce((b, f) => b + (f.p ? 0 : tot(f.u)), 0), 0); return { n: Math.floor(n), food: Math.floor(n / 6 / (law(s, 'stores') ? 2 : 1)) }; };
  const wall = (s, i) => { const l = s.lands[i]; return 1 + .3 * sum(plotsOf(s, i).filter(t => t.b === 'tower').map(t => t.lv)) + (l.own >= 0 ? plus(s, l.own, 'walls') - 1 : 0) + (l.castle ? (l.own ? 2 : 1) : 0) + (l.lv - 1) * .1 + (l.trait === 'high' ? .35 : 0) + (l.own === 0 && law(s, 'mason') ? .25 : 0); };
  const edge = (s, p) => p < 0 ? 1 : p ? 1 + Math.min(.4, s.time / 2600) : 1 + .15 * Math.min(6, sum(s.tiles.filter(t => t.b === 'forge' && owner(s, t) === 0).map(t => t.lv)));
  const flank = (s, p, sides) => 1 + (sides - 1) * (p === 0 && law(s, 'pincer') ? .5 : .25);

  /* ---------- battle maths, shared by real fights, the forecast and the rivals ---------- */
  const hits = (s, p) => UNITS.map((U, i) => U.hit * plus(s, p, ['knight', 'archer', 'rider', 'cat'][i]));
  const punch = (x, y, h) => { const n = tot(y) || 1; return x.reduce((a, k, i) => a + k * h[i] * (UNITS[i].beats >= 0 ? 1 + 1.5 * y[UNITS[i].beats] / n : 1), 0); };
  const lose = (u, dmg) => { const n = tot(u); if (n <= 0) return; const k = Math.max(0, 1 - dmg / n); for (let i = 0; i < 4; i++) u[i] *= k; };
  const terms = (s, p, sides, i) => { const o = s.lands[i].own; return { w: wall(s, i) - 1, cat: .45 * (p === 0 && law(s, 'siege') ? 2 : 1) * plus(s, p, 'cat'), ha: hits(s, p), hd: hits(s, o), a: .16 * edge(s, p) * flank(s, p, sides), d: .16 * edge(s, o) }; };
  function trade(c, a, d, dt) { const hit = punch(a, d, c.ha) * c.a + .25, back = punch(d, a, c.hd) * c.d * (1 + c.w / (1 + a[3] * c.cat)) + .25; lose(d, hit * dt); lose(a, back * dt); }
  function forecast(s, p, u, i, sides = 1) { const a = [...u], d = [...s.lands[i].u]; for (const f of s.lands[i].sieges) if (f.p === p) { f.u.forEach((n, k) => a[k] += n); sides = Math.max(sides, f.sides.length); } const c = terms(s, p, sides, i); for (let k = 0; k < 400 && tot(a) >= .5 && tot(d) >= .5; k++) trade(c, a, d, .25); return { win: tot(d) < .5, left: Math.round(tot(a)), foe: Math.round(tot(d)) }; }
  const stat = (s, k, n = 1) => { s.stat[k] = (s.stat[k] || 0) + n; };

  /* ---------- things the player does ---------- */
  function gather(s, t, quiet) { if (!t.b || !B[t.b].make || t.p < B[t.b].time || owner(s, t) !== 0) return 0; const k = B[t.b].make, full = yieldOf(s, t) + (s.carry[k] || 0), n = Math.floor(full + 1e-6); s.carry[k] = Math.max(0, full - n); t.p = 0; s.res[k] += n; stat(s, k, n); s.fx.push({ k: 'gain', x: t.x, y: t.y, g: k, n, quiet }); return n; }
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
    const l = s.lands[i], old = l.own, castle = l.castle, camp = l.camp; const glory = f.p === 0 && law(s, 'glory') ? (l.lost || 0) / 3 : 0; l.own = f.p; l.u = f.u.map(n => Math.round(n)); if (tot(l.u) < 1) l.u[strongest(f.u)] = 1; if (glory >= 1) l.u[0] += Math.floor(glory); l.lost = 0; l.rally = -1; l.wonder = 0; l.camp = false; l.sieges = l.sieges.filter(x => x !== f && x.p !== f.p); for (const t of plotsOf(s, i)) t.p = 0;
    s.fx.push({ k: 'taken', d: i, p: f.p, old });
    if (f.p === 0) { stat(s, 'taken'); s.scrolls++; if (camp) { s.res.gold += 25; s.res.stone += 10; s.fx.push({ k: 'chest', d: i }); } }
    if (castle && old >= 0) { l.castle = false; if (f.p === 0) stat(s, 'castles'); if (old > 0) { s.rivals[old - 1].out = true; for (const j of mine(s, old)) { s.lands[j].own = -1; s.lands[j].wonder = 0; s.lands[j].u = s.lands[j].u.map(n => Math.floor(n / 2)); if (tot(s.lands[j].u) < 2) s.lands[j].u[0] += 2; } s.armies = s.armies.filter(a => a.p !== old); s.fx.push({ k: 'fallen', p: old }); } }
    look(s);
    if (!mine(s, 0).length) s.over = 'lost'; else if (s.rivals.every(r => r.out)) s.over = 'won';
  }

  /* ---------- the clock ---------- */
  function step(s, dt) {
    if (s.over) return; s.time += dt;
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
      const A = s.lands[a.r[a.leg]], C = s.lands[a.r[a.leg + 1]]; a.t += dt * Math.min(...UNITS.map((U, k) => a.u[k] >= .5 ? U.speed : 9)) * plus(s, a.p, 'feet') / gap(A, C);
      if (a.t >= 1) { a.leg++; a.t = 0; const l = s.lands[a.r[a.leg]]; if (a.leg === a.r.length - 1 || l.own !== a.p) { a.r.length = a.leg + 1; s.armies.splice(s.armies.indexOf(a), 1); arrive(s, a); } }
    }
    // battles: bigger armies wear the other side down faster
    s.lands.forEach((l, i) => {
      for (const f of [...l.sieges]) {
        if (!l.sieges.includes(f) || f.p === l.own) { l.sieges = l.sieges.filter(x => x !== f); if (f.p === l.own) add(l.u, f.u); continue; }
        const was = tot(l.u); trade(terms(s, f.p, f.sides.length, i), f.u, l.u, dt); l.lost = (l.lost || 0) + was - tot(l.u);
        if (tot(f.u) < .5) { l.sieges = l.sieges.filter(x => x !== f); if (!l.sieges.length) l.lost = 0; l.u = l.u.map(n => Math.round(n)); if (tot(l.u) < 1) l.u[0] = 1; s.fx.push({ k: 'held', d: i, p: l.own, by: f.p }); if (f.p === 0 || l.own === 0) stat(s, 'battles'); } else if (tot(l.u) < .5) capture(s, i, f);
      }
    });
    if (s.over) return;
    for (const r of s.rivals) if (!r.out) rival(s, r, dt);
    const g = GOALS[s.goal]; if (g && progress(s, g) >= g.n) { pay(s, g.gift, 1); s.goal++; s.fx.push({ k: 'goal', gift: g.gift }); }
  }
  const progress = (s, g) => g.b ? count(s, 0, g.b) : g.k === 'lands' ? mine(s, 0).length : s.stat[g.k] || 0;

  function rival(s, r, dt) {
    const L = LEVEL[s.level], p = r.p, rich = ['farm', 'wood', 'mine', 'gold'].reduce((a, k) => a + perk(s, p, k), 0), own = mine(s, p), T = s.tiles, M = TEMPER[r.temper], foe = i => s.lands[i].links.filter(j => s.lands[j].own !== p);
    if (r.truce > 0 && (r.truce -= dt) <= 0) { r.truce = 0; s.fx.push({ k: 'ended', p }); } r.angry = Math.max(0, r.angry - dt); r.focusFor = Math.max(0, r.focusFor - dt);
    const sprawl = Math.min(1, (5 / Math.max(1, own.length)) ** .85), calm = L.calm * SIZES[s.size].pace ** .7; // big empires are slow to run
    for (const i of own) {
      const l = s.lands[i], b = plotsOf(s, i).filter(t => t.b), bar = sum(b.filter(t => t.b === 'barracks').map(t => t.lv)); if (l.sieges.length) continue;
      l.tr += dt * L.grow * (l.castle ? 1 : sprawl) * plus(s, p, 'drill') * (1 + rich * .035) * (l.castle ? 2.2 : 1) * (.045 + .075 * bar + .008 * b.length);
      if (l.tr >= 1) { l.tr = 0; if (tot(l.u) < (l.castle ? 60 : SEAT[l.lv].cap)) { let k; const near = foe(i).filter(j => s.lands[j].own >= 0); if (near.length && Math.random() < (r.temper === 'schemer' ? .65 : L.wit)) { const v = strongest(s.lands[pick(near)].u); k = UNITS.findIndex(U => U.beats === v); } if (k === undefined || k < 0) { const m = M.mix.map((w, k) => k === 3 && s.time < 200 ? 0 : w + perk(s, p, ['knight', 'archer', 'rider', 'cat'][k]) * (k === 3 ? .5 : 1.5)); let x = Math.random() * sum(m); k = 0; while ((x -= m[k]) > 0 && k < 3) k++; } l.u[k]++; } }
    }
    if ((r.build -= dt * L.grow * (1 + rich * .06) * (r.temper === 'builder' ? 1.3 : 1)) <= 0) {
      r.build = 13; const free = T.filter(t => owner(s, t) === p && !t.b && t.g !== 'seat' && t.g !== 'lawn'), raisable = own.filter(i => s.lands[i].lv < 3 && plotsOf(s, i).filter(t => t.b).length > 3 * s.lands[i].lv);
      if (raisable.length && Math.random() < .3) s.lands[pick(raisable)].lv++;
      else if (free.length) { const t = pick(free), have = count(s, p, 'barracks'); t.b = t.g === 'forest' ? 'lumber' : t.g === 'rock' ? 'quarry' : (!have || have < own.length * 1.3 && Math.random() < .55) ? 'barracks' : pick(['farm', 'farm', 'cottage', 'cottage', 'market', 'tower', ...(r.temper === 'builder' ? ['tower', 'tower'] : [])]); t.lv = 1; t.p = 0; }
      else { const t = pick(T.filter(t => owner(s, t) === p && t.b && t.lv < 3)); if (t) t.lv++; }
      if (s.time > { easy: 1500, normal: 660, hard: 540 }[s.level] * SIZES[s.size].pace && r.temper === 'builder' && !s.lands.some(l => l.wonder > 0)) { const i = own.find(i => s.lands[i].lv > 2); if (i !== undefined) { s.lands[i].wonder = WONDER.time * 1.3; s.lands[i].seen = true; s.fx.push({ k: 'wonder', d: i, p }); } }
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
        const e = s.lands[j], prize = e.wonder > 0; if (e.own === 0 && (r.truce > 0 || s.time < calm && !prize)) continue; if (s.armies.some(a => a.p === p && a.r[a.r.length - 1] === j) && !prize) continue;
        const cold = { ...forecast(s, p, u.map(k => k / (prize ? 1 : nerve)), j) }; if (!cold.win) continue;
        const v = 10 + cold.left + (e.castle ? 12 : 0) + (e.own < 0 ? 5 : 0) + (e.trait ? 2 : 0) + (prize ? 40 : 0) + (r.focusFor > 0 && e.own === r.focus ? 30 : 0) + (r.angry > 0 && e.own === 0 ? 10 : 0); if (!best || v > best.v) best = { v, i, j, u };
      }
    }
    if (best) { send(s, p, best.i, best.j, best.u); if (s.level !== 'easy') for (const i of s.lands[best.j].links) if (i !== best.i && s.lands[i].own === p && !s.lands[i].sieges.length && !s.lands[i].castle && tot(s.lands[i].u) > 6) { send(s, p, i, best.j, s.lands[i].u.map(k => Math.floor(k * .6))); break; } }
  }
  function modernise(s) { // older saves: first soldiers without types, then kingdoms without strengths or map sizes
    if (s.v === 1) {
      const kinds = mix(Object.keys(TEMPER)); Object.assign(s, { laws: {}, scrolls: 1, scrollIn: 75, eatIn: 10, hungry: false, heartIn: 60, why: '', goal: Math.min(s.goal, 6) });
      for (const l of s.lands) { Object.assign(l, { u: [Math.round(l.n || 0), 0, 0, 0], trait: null, rally: -1, rallyIn: 0, wonder: 0 }); l.sieges = l.sieges.map(f => ({ p: f.p, u: [f.n, 0, 0, 0], sides: [l.links[0]] })); }
      for (const a of s.armies) a.u = [a.n, 0, 0, 0]; s.rivals.forEach((r, k) => Object.assign(r, { temper: kinds[k], truce: 0, angry: 0, focus: -1, focusFor: 0 }));
    }
    if (s.v < 3) { Object.assign(s, { v: 3, n: 19, size: 'small', points: 0, perks: {}, carry: {} }); for (const r of s.rivals) Object.assign(r, { style: null, perks: {} }); s.lands.forEach(l => { l.name ||= 'Farhaven'; }); }
    return s;
  }
  return { SIZES, PERKS, STYLES, spent, styled, perk, GOODS, REALMS, B, SEAT, LEVEL, GOALS, UNITS, TRAITS, LAWS, TEMPER, WONDER, newGame, modernise, tile, mine, owner, count, can, tot, strongest, law, price, cost, up, seatCost, unitCost, helpers, yieldOf, trainTime, eats, wall, edge, flank, forecast, gather, build, upgrade, raze, raise, deal, drillAs, nextLaw, pass, truceCost, truce, betray, incite, wonderOf, wonder, pickOut, retreat, route, send, step, progress, gap };
})();
if (typeof module !== 'undefined') module.exports = K;
