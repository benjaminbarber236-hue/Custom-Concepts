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
    walls: { group: 'Soldiers', name: 'Thick walls', icon: 'shield', max: 5, cost: 1, by: 20, d: n => `${pc(n, 20)} defense in all your lands` },
    farm: { group: 'Resources', name: 'Rich farms', icon: 'wheat', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} wheat` },
    wood: { group: 'Resources', name: 'Tall forests', icon: 'wood', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} wood` },
    gold: { group: 'Resources', name: 'Deep mines', icon: 'gold', max: 5, cost: 1, by: 15, d: n => `${pc(n, 15)} gold from mines` },
    land: { group: 'Starting layout', name: 'Extra village', icon: 'flag', max: 2, cost: 3, d: n => `Begin with ${n} more village${n > 1 ? 's' : ''}` },
    built: { group: 'Starting layout', name: 'Ready buildings', icon: 'house', max: 3, cost: 1, d: n => 'Begin with a ' + ['gold mine', 'barracks', 'second farm'].slice(0, n).join(', ') },
    guard: { group: 'Starting layout', name: 'Bigger garrison', icon: 'u0', max: 5, cost: 1, d: n => `Begin with ${n * 3} more soldiers` },
    stock: { group: 'Starting layout', name: 'Full stores', icon: 'chest', max: 5, cost: 1, d: n => `Begin with +${n * 12} wheat, +${n * 12} wood, +${n * 8} gold` },
  };
  // Ready-made kingdoms: spent from left to right until the points run out. Rivals pick from these too.
  const STYLES = {
    balanced: { name: 'Balanced', plan: { knight: 3, farm: 2, wood: 2, gold: 2, drill: 3, guard: 2, walls: 1, archer: 2, built: 3 } },
    archers: { name: 'Master archers', plan: { archer: 5, drill: 3, wood: 2, farm: 2, walls: 2, guard: 1, feet: 3, gold: 2 } },
    knights: { name: 'Iron knights', plan: { knight: 5, farm: 3, drill: 3, guard: 3, walls: 1, gold: 5 } },
    riders: { name: 'Horse lords', plan: { rider: 5, feet: 3, farm: 3, gold: 3, drill: 3, guard: 3 } },
    siege: { name: 'Siege crafters', plan: { cat: 4, knight: 4, wood: 3, drill: 2, farm: 2, gold: 3, guard: 2 } },
    harvest: { name: 'Rich harvest', plan: { farm: 4, wood: 4, gold: 5, built: 2, drill: 5 } },
    walls: { name: 'Mountain keep', plan: { walls: 5, knight: 3, gold: 3, farm: 2, drill: 2, guard: 3, wood: 2 } },
    settlers: { name: 'First settlers', plan: { land: 2, built: 3, guard: 2, farm: 2, drill: 2, wood: 2, gold: 3 } },
  };
  const spent = b => Object.entries(b || {}).reduce((a, [k, n]) => a + n * PERKS[k].cost, 0);
  function styled(key, points) { const b = {}; for (const [k, n] of Object.entries(STYLES[key].plan)) for (let i = 0; i < n; i++) if (points >= PERKS[k].cost) { b[k] = (b[k] || 0) + 1; points -= PERKS[k].cost; } return b; }
  const GOODS = ['wheat', 'wood', 'gold'];
  const REALMS = [{ name: 'Your kingdom', color: '#2f6bff' }, { name: 'Ruby Realm', color: '#f0323c' }, { name: 'Violet Court', color: '#9a3df0' }, { name: 'Amber Crown', color: '#ff8a00' }, { name: 'Rose Garden', color: '#ff5fb0' }, { name: 'Midnight Guard', color: '#3c4358' }];
  const B = { // on: which ground it needs. n: how much it makes each minute, without anyone tapping
    farm: { gives: 'wheat', name: 'Farm', on: 'grass', cost: { wood: 12 }, make: 'wheat', n: 20, d: 'Wheat trains soldiers.' },
    barracks: { gives: 'soldiers', name: 'Barracks', on: 'grass', cost: { wood: 25 }, d: 'Trains the soldiers you choose.' },
    tower: { gives: 'defense', name: 'Watchtower', on: 'grass', cost: { wood: 20, gold: 8 }, d: 'Defenders here fight 40% harder.' },
    lumber: { gives: 'wood', name: 'Lumber camp', on: 'forest', cost: { wood: 10 }, make: 'wood', n: 18, d: 'Wood pays for buildings and towns.' },
    quarry: { gives: 'gold', name: 'Gold mine', on: 'rock', cost: { wood: 15 }, make: 'gold', n: 14, d: 'Gold pays for towns, laws and truces.' },
  };
  // room: how many buildings fit. A castle has two more spots
  const SEAT = [null, { name: 'Village', cap: 15, room: 3 }, { name: 'Town', cap: 30, room: 5, cost: { wood: 50, gold: 30 } }, { name: 'City', cap: 60, room: 7, cost: { wood: 110, gold: 75 } }];
  // Soldiers are always lists of four numbers in this order
  const UNITS = [
    { name: 'Knight', many: 'knights', cost: { wheat: 3 }, time: 9, speed: .85, hit: 1, beats: 2, d: 'Beats riders' },
    { name: 'Archer', many: 'archers', cost: { wheat: 2, wood: 1 }, time: 9, speed: .85, hit: 1, beats: 0, d: 'Beats knights' },
    { name: 'Rider', many: 'riders', cost: { wheat: 3, gold: 1 }, time: 10, speed: 1.4, hit: 1.1, beats: 1, d: 'Beats archers, moves fast' },
    { name: 'Catapult', many: 'catapults', cost: { wood: 5, gold: 2 }, time: 12, speed: .7, hit: .85, beats: -1, d: 'Breaks walls, slow' },
  ];
  const TRAITS = {
    wheat: { name: 'Fertile fields', d: 'Farms here make half as much again.' }, wood: { name: 'Old forest', d: 'Lumber camps here make half as much again.' },
    gold: { name: 'Gold vein', d: 'Mines here make half as much again.' }, high: { name: 'High ground', d: 'Defenders here fight much harder.' },
  };
  // You may only ever pass three of these, so the choice is the strategy
  const LAWS = {
    drill: { name: 'Daily drill', d: 'Soldiers train a third faster.' }, golden: { name: 'Golden age', d: 'Everything you make goes up by 30%.' },
    mason: { name: 'Royal masons', d: 'Room for one more building in every land.' }, pincer: { name: 'Pincer tactics', d: 'Each extra side adds 70% to an attack, not 40%.' },
    siege: { name: 'Siege masters', d: 'Catapults break walls twice as well.' }, envoy: { name: 'Envoys', d: 'Truces cost half and last twice as long.' },
  }, LAW_COST = [20, 45, 80];
  const TEMPER = {
    raider: { name: 'Raiders', d: 'Attack early and love riders. Knights stop them.', mix: [2, 2, 6, 1], nerve: .88, price: 1.4 },
    builder: { name: 'Builders', d: 'Slow to fight, with strong walls. Bring catapults.', mix: [4, 4, 1, 1], nerve: 1.15, price: .8 },
    schemer: { name: 'Schemers', d: 'Train whatever beats their neighbours. Keep changing your army.', mix: [3, 3, 3, 1], nerve: 1, price: 1 },
  };
  // grow: how fast rivals recruit. calm: seconds before they come for you. warn: seconds you see an attack coming. wit: how often they train what beats you
  const LEVEL = { easy: { grow: .5, calm: 280, nerve: 1.4, guard: 20, wit: .15, warn: 18, sides: 1 }, normal: { grow: .7, calm: 190, nerve: 1.15, guard: 30, wit: .5, warn: 13, sides: 2 }, hard: { grow: .75, calm: 125, nerve: 1.04, guard: 38, wit: .75, warn: 9, sides: 3 } };
  const NAMES = ['Oakford', 'Honeywick', 'Pebble Bay', 'Dunmere', 'Foxhollow', 'Brightwater', 'Applecross', 'Thornbury', 'Goosefield', 'Ravenhill', 'Cloverdale', 'Milkwood', 'Stonebridge', 'Puddleton', ...['Amber', 'Bramble', 'Copper', 'Daisy', 'Elder', 'Fern', 'Hazel', 'Ivy', 'Juniper', 'Larch', 'Maple', 'Otter', 'Primrose'].flatMap(a => ['ford', 'wick', 'mere', 'dale'].map(b => a + b))];
  const GOALS = [
    { t: 'Tap open grass and build a barracks', b: 'barracks', n: 1, gift: { wheat: 15 } },
    { t: 'Drag from your castle to a village to capture it', k: 'taken', n: 1, gift: { wood: 20 } },
    { t: 'Tap some rocks and build a gold mine', b: 'quarry', n: 1, gift: { gold: 15 } },
    { t: 'Open the council and pass your first law', k: 'laws', n: 1, gift: { wood: 20 } },
    { t: 'Grow a village into a town, for more building room', k: 'seats', n: 1, gift: { wheat: 25 } },
    { t: 'Attack one land from two sides at once', k: 'flanks', n: 1, gift: { wheat: 30 } },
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
    const s = { v: 4, n: N, size, points, perks: { ...perks }, laws: {}, level, time: 0, over: null, tiles: [], lands: [], armies: [], id: 1, fx: [], goal: 0, stat: {}, res: { wheat: 15, wood: 45, gold: 12 }, rivals: [] };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const near = seats.map((c, i) => [gap(c, { x, y }), i]).sort((a, b) => a[0] - b[0])[0];
      s.tiles.push({ x, y, d: land(x, y) && near[0] < 4 ? near[1] : -1, g: 'grass', b: null, lv: 0, p: 0, v: rnd(4) });
    }
    s.lands = seats.map((c, i) => ({ x: c.x, y: c.y, name: '', own: -1, u: [0, 0, 0, 0], trait: null, rally: -1, rallyIn: 0, lv: 1, castle: false, camp: false, seen: false, links: [], sieges: [], tr: 0 }));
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
      if (home >= 0) Object.assign(l, { own: home, u: home ? [{ easy: 8, normal: 11, hard: 13 }[level], { easy: 6, normal: 9, hard: 11 }[level], 0, 0] : [5, 4, 0, 0], castle: true }); else { const near1 = homes.some(h => s.lands[h].links.includes(i) && s.lands[h].links.filter(j => !homes.includes(j)).sort((a, b) => gap(s.lands[a], s.lands[h]) - gap(s.lands[b], s.lands[h])).indexOf(i) < 2), far = Math.min(...homes.map(h => gap(l, s.lands[h]))); l.camp = far > 6 && Math.random() < .7 / wob ** 1.5; l.u = l.camp ? [5, 5 + rnd(3), 12 + rnd(5), 0] : near1 ? pick([[5, 0, 0, 0], [0, 5, 0, 0], [0, 0, 5, 0]]) : pick([[9 + rnd(5), 0, 0, 0], [0, 9 + rnd(5), 0, 0], [0, 0, 8 + rnd(5), 0]]); l.trait = Math.random() < .8 ? [pick(['wheat', 'wheat', 'high']), pick(['wood', 'high']), pick(['gold', 'high'])][kind] : null; }
    });
    const lawn = i => plots(i).filter(t => t.g === 'grass' && !t.b);
    homes.forEach(h => { Object.assign(lawn(h)[0], { b: 'farm', lv: 1, p: 0 }); Object.assign(plots(h).find(t => t.g === 'forest'), { b: 'lumber', lv: 1, p: 0 }); });
    const kinds = mix(Object.keys(TEMPER)), styles = mix(Object.keys(STYLES).filter(k => k !== 'balanced')); s.rivals = homes.slice(1).map((h, k) => ({ p: k + 1, think: 3 + k, build: 8 + k * 3, out: false, temper: kinds[k % 3], style: styles[k], perks: styled(styles[k], points), truce: 0, plan: null })); s.home = homes[0];
    homes.forEach((h, p) => { // starting layout
      const l = s.lands[h], best = strongest(['knight', 'archer', 'rider', 'cat'].map((k, i) => i < 3 ? perk(s, p, k) + (i ? 0 : .5) : -1)); l.u[best] += 3 * perk(s, p, 'guard');
      ['quarry', 'barracks', 'farm'].slice(0, perk(s, p, 'built')).forEach(b => { const t = plots(h).find(t => !t.b && t.g === B[b].on); if (t) Object.assign(t, { b, lv: 1, p: 0, u: b === 'barracks' ? best : 0 }); });
      l.links.filter(j => s.lands[j].own < 0).sort((a, b) => s.lands[a].camp - s.lands[b].camp).slice(0, perk(s, p, 'land')).forEach(j => { Object.assign(s.lands[j], { own: p, camp: false, u: [3, 1, 0, 0] }); });
    });
    const st = perk(s, 0, 'stock'); pay(s, { wheat: 12 * st, wood: 12 * st, gold: 8 * st }, 1);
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
  const lawCost = s => LAW_COST[Object.keys(s.laws).length];
  const used = (s, i) => plotsOf(s, i).filter(t => t.b).length, room = (s, i) => { const l = s.lands[i]; return SEAT[l.lv].room + (l.castle ? 2 : 0) + (l.own === 0 && law(s, 'mason') ? 1 : 0); };
  const yieldOf = (s, t) => { const g = B[t.b].make; return Math.round(10 * B[t.b].n * plus(s, 0, { wheat: 'farm', wood: 'wood', gold: 'gold' }[g]) * (s.lands[t.d].trait === g ? 1.5 : 1) * (law(s, 'golden') ? 1.3 : 1)) / 10; };
  const income = s => { const r = { wheat: 0, wood: 0, gold: 0 }; s.lands.forEach((l, i) => { if (l.own !== 0 || l.sieges.length) return; r.gold += 3 * l.lv + (l.castle ? 4 : 0); for (const t of plotsOf(s, i)) if (t.b && B[t.b].make) r[B[t.b].make] += yieldOf(s, t); }); return r; }; // each minute; a land under attack makes nothing
  const trainTime = (s, t) => UNITS[t.u || 0].time / (law(s, 'drill') ? 1.33 : 1) / plus(s, 0, 'drill');
  const wall = (s, i) => { const l = s.lands[i]; return 1.15 + .4 * plotsOf(s, i).filter(t => t.b === 'tower').length + (l.own >= 0 ? plus(s, l.own, 'walls') - 1 : 0) + (l.castle ? (l.own ? 2 : 1) : 0) + (l.lv - 1) * .1 + (l.trait === 'high' ? .35 : 0); };
  const edge = (s, p) => p > 0 ? 1 + Math.min(.3, s.time / 4000) : 1; // rivals learn with time, as you do through laws
  const flank = (s, p, sides) => 1 + (sides - 1) * (p === 0 && law(s, 'pincer') ? .7 : .4);

  /* ---------- battle maths, shared by real fights, the forecast and the rivals ---------- */
  const hits = (s, p) => UNITS.map((U, i) => U.hit * plus(s, p, ['knight', 'archer', 'rider', 'cat'][i]));
  const punch = (x, y, h) => { const n = tot(y) || 1; return x.reduce((a, k, i) => a + k * h[i] * (UNITS[i].beats >= 0 ? 1 + 2 * y[UNITS[i].beats] / n : 1), 0); };
  const lose = (u, dmg) => { const n = tot(u); if (n <= 0) return; const k = Math.max(0, 1 - dmg / n); for (let i = 0; i < 4; i++) u[i] *= k; };
  const terms = (s, p, sides, i) => { const o = s.lands[i].own; return { w: wall(s, i) - 1, cat: 1.1 * (p === 0 && law(s, 'siege') ? 2 : 1) * plus(s, p, 'cat'), ha: hits(s, p), hd: hits(s, o), a: .11 * edge(s, p) * flank(s, p, sides), d: .11 * edge(s, o) }; };
  function trade(c, a, d, dt) { const hit = punch(a, d, c.ha) * c.a + .17, back = punch(d, a, c.hd) * c.d * (1 + c.w / (1 + a[3] * c.cat)) + .17; lose(d, hit * dt); lose(a, back * dt); }
  function forecast(s, p, u, i, sides = 1) { const a = [...u], d = [...s.lands[i].u]; for (const f of s.lands[i].sieges) if (f.p === p) { f.u.forEach((n, k) => a[k] += n); sides = Math.max(sides, f.sides.length); } const c = terms(s, p, sides, i); for (let k = 0; k < 400 && tot(a) >= .5 && tot(d) >= .5; k++) trade(c, a, d, .35); return { win: tot(d) < .5, left: Math.round(tot(a)), foe: Math.round(tot(d)) }; }
  const stat = (s, k, n = 1) => { s.stat[k] = (s.stat[k] || 0) + n; };

  /* ---------- things the player does ---------- */
  function build(s, t, b) { if (owner(s, t) !== 0 || t.b || t.g !== B[b].on || used(s, t.d) >= room(s, t.d) || !can(s, B[b].cost)) return false; pay(s, B[b].cost); Object.assign(t, { b, lv: 1, p: 0, u: 0 }); s.fx.push({ k: 'built', x: t.x, y: t.y }); return true; }
  function raze(s, t) { if (owner(s, t) !== 0 || !t.b) return false; t.b = null; t.lv = t.p = 0; return true; }
  function raise(s, i) { const l = s.lands[i], n = SEAT[l.lv + 1]; if (l.own !== 0 || !n || !can(s, n.cost)) return false; pay(s, n.cost); l.lv++; stat(s, 'seats'); s.fx.push({ k: 'built', x: l.x, y: l.y }); return true; }
  function drillAs(s, t, k) { if (owner(s, t) !== 0 || t.b !== 'barracks') return false; if (t.u !== k) { if (t.p) { pay(s, UNITS[t.u || 0].cost, 1); if (can(s, UNITS[k].cost)) pay(s, UNITS[k].cost); else t.p = 0; } t.u = k; } return true; }
  function pass(s, k) { const c = { gold: lawCost(s) }; if (law(s, k) || !c.gold || !can(s, c)) return false; pay(s, c); s.laws[k] = 1; stat(s, 'laws'); return true; }
  const might = (s, p) => sum(mine(s, p).map(i => tot(s.lands[i].u))) + mine(s, p).length * 3;
  function truceCost(s, p) { const r = s.rivals[p - 1]; return Math.ceil(clamp(22 * might(s, p) / Math.max(8, might(s, 0)), 10, 60) * TEMPER[r.temper].price * (law(s, 'envoy') ? .5 : 1)); }
  function truce(s, p) { const r = s.rivals[p - 1], c = { gold: truceCost(s, p) }; if (r.out || r.truce > 0 || !can(s, c)) return false; pay(s, c); r.truce = law(s, 'envoy') ? 240 : 120; r.plan = null; s.armies = s.armies.filter(a => { const own = s.lands[a.r[a.r.length - 1]].own; if (a.p === p && own === 0 || a.p === 0 && own === p) { const home = mine(s, a.p)[0]; if (home !== undefined) add(s.lands[home].u, a.u); return false; } return true; }); for (const l of s.lands) for (const f of [...l.sieges]) if (l.own === 0 && f.p === p || l.own === p && f.p === 0) back(s, l, f); stat(s, 'truces'); s.fx.push({ k: 'truce', p }); return true; }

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
  const HOLD = 60, goalLands = s => Math.ceil(s.lands.length * 2 / 3); // rule this many for HOLD seconds to win too
  function capture(s, i, f) {
    const l = s.lands[i], old = l.own, castle = l.castle, camp = l.camp; l.own = f.p; l.u = f.u.map(n => Math.round(n)); if (tot(l.u) < 1) l.u[strongest(f.u)] = 1; l.rally = -1; l.camp = false; l.sieges = l.sieges.filter(x => x !== f && x.p !== f.p); for (const t of plotsOf(s, i)) t.p = 0;
    s.fx.push({ k: 'taken', d: i, p: f.p, old });
    if (f.p === 0) { stat(s, 'taken'); if (camp) { s.res.gold += 25; s.fx.push({ k: 'chest', d: i }); } }
    if (castle && old >= 0) { l.castle = false; if (f.p === 0) stat(s, 'castles'); if (old > 0) { s.rivals[old - 1].out = true; for (const j of mine(s, old)) { s.lands[j].own = -1; s.lands[j].u = s.lands[j].u.map(n => Math.floor(n / 2)); if (tot(s.lands[j].u) < 2) s.lands[j].u[0] += 2; } s.armies = s.armies.filter(a => a.p !== old); s.fx.push({ k: 'fallen', p: old }); } }
    look(s);
    if (!mine(s, 0).length) s.over = 'lost'; else if (s.rivals.every(r => r.out)) s.over = 'won';
  }

  /* ---------- the clock ---------- */
  function step(s, dt) {
    if (s.over) return; s.time += dt;
    const inc = income(s); for (const g of GOODS) s.res[g] += inc[g] * dt / 60;
    s.lands.forEach((l, i) => {
      if (l.own !== 0) return;
      if (!l.sieges.length && tot(l.u) < SEAT[l.lv].cap) for (const t of plotsOf(s, i)) if (t.b === 'barracks') { const k = t.u || 0; if (!t.p) { if (!can(s, UNITS[k].cost)) continue; pay(s, UNITS[k].cost); } t.p += dt; if (t.p >= trainTime(s, t)) { t.p = 0; l.u[k]++; stat(s, 'knights'); s.fx.push({ k: 'knight', x: t.x, y: t.y, d: t.d }); } }
      if (l.castle && tot(l.u) < 10 && !l.sieges.length && (l.tr += dt) >= 12) { l.tr = 0; l.u[0]++; } // the castle always finds a few volunteers
      if (l.rally >= 0) { if (s.lands[l.rally].own !== 0) l.rally = -1; else if ((l.rallyIn -= dt) <= 0) { l.rallyIn = 9; if (tot(l.u) >= 5 && !l.sieges.length) { const u = pickOut(l), k = strongest(u); u[k] = Math.max(0, u[k] - 2); send(s, 0, i, l.rally, u); } } }
    });
    // ruling most of the island, for long enough
    const big = [0, ...s.rivals.map(r => r.p)].find(p => mine(s, p).length >= goalLands(s)); if (big !== s.top?.p) { s.top = big === undefined ? null : { p: big, t: HOLD }; if (s.top) s.fx.push({ k: 'top', p: big }); }
    if (s.top && (s.top.t -= dt) <= 0) { s.over = big ? 'lost' : 'won'; s.why = 'rule:' + big; s.fx.push({ k: 'over' }); return; }
    // marching
    for (const a of [...s.armies]) {
      const A = s.lands[a.r[a.leg]], C = s.lands[a.r[a.leg + 1]]; a.t += dt * Math.min(...UNITS.map((U, k) => a.u[k] >= .5 ? U.speed : 9)) * plus(s, a.p, 'feet') / gap(A, C);
      if (a.t >= 1) { a.leg++; a.t = 0; const l = s.lands[a.r[a.leg]]; if (a.leg === a.r.length - 1 || l.own !== a.p) { a.r.length = a.leg + 1; s.armies.splice(s.armies.indexOf(a), 1); arrive(s, a); } }
    }
    // battles: bigger armies wear the other side down faster
    s.lands.forEach((l, i) => {
      for (const f of [...l.sieges]) {
        if (!l.sieges.includes(f) || f.p === l.own) { l.sieges = l.sieges.filter(x => x !== f); if (f.p === l.own) add(l.u, f.u); continue; }
        trade(terms(s, f.p, f.sides.length, i), f.u, l.u, dt);
        if (tot(f.u) < .5) { l.sieges = l.sieges.filter(x => x !== f); l.u = l.u.map(n => Math.round(n)); if (tot(l.u) < 1) l.u[0] = 1; s.fx.push({ k: 'held', d: i, p: l.own, by: f.p }); if (f.p === 0 || l.own === 0) stat(s, 'battles'); } else if (tot(l.u) < .5) capture(s, i, f);
      }
    });
    if (s.over) return;
    for (const r of s.rivals) if (!r.out) rival(s, r, dt);
    const g = GOALS[s.goal]; if (g && progress(s, g) >= g.n) { pay(s, g.gift, 1); s.goal++; s.fx.push({ k: 'goal', gift: g.gift }); }
  }
  const progress = (s, g) => g.b ? count(s, 0, g.b) : g.k === 'lands' ? mine(s, 0).length : s.stat[g.k] || 0;

  const B2 = { grass: 'farm', forest: 'lumber', rock: 'quarry' };
  function rival(s, r, dt) {
    const L = LEVEL[s.level], p = r.p, rich = ['farm', 'wood', 'gold'].reduce((a, k) => a + perk(s, p, k), 0), own = mine(s, p), T = s.tiles, M = TEMPER[r.temper], foe = i => s.lands[i].links.filter(j => s.lands[j].own !== p);
    if (r.truce > 0 && (r.truce -= dt) <= 0) { r.truce = 0; s.fx.push({ k: 'ended', p }); }
    const sprawl = Math.min(1, (5 / Math.max(1, own.length)) ** .85), calm = L.calm * SIZES[s.size].pace ** .7; // big empires are slow to run
    for (const i of own) {
      const l = s.lands[i], b = plotsOf(s, i).filter(t => t.b), bar = b.filter(t => t.b === 'barracks').length; if (l.sieges.length) continue;
      l.tr += dt * L.grow * (l.castle ? 1 : sprawl) * plus(s, p, 'drill') * (1 + rich * .035) * (l.castle ? 2.2 : 1) * (.03 + .06 * bar + .01 * b.length);
      if (l.tr >= 1) { l.tr = 0; if (tot(l.u) < (l.castle ? 60 : SEAT[l.lv].cap)) { let k; const near = foe(i).filter(j => s.lands[j].own >= 0); if (near.length && Math.random() < (r.temper === 'schemer' ? .65 : L.wit)) { const v = strongest(s.lands[pick(near)].u); k = UNITS.findIndex(U => U.beats === v); } if (k === undefined || k < 0) { const m = M.mix.map((w, k) => k === 3 && s.time < 200 ? 0 : w + perk(s, p, ['knight', 'archer', 'rider', 'cat'][k]) * (k === 3 ? .5 : 1.5)); let x = Math.random() * sum(m); k = 0; while ((x -= m[k]) > 0 && k < 3) k++; } l.u[k]++; } }
    }
    if ((r.build -= dt * L.grow * (1 + rich * .06) * (r.temper === 'builder' ? 1.3 : 1)) <= 0) {
      r.build = 16; const i = pick(own.filter(i => used(s, i) < room(s, i) && plotsOf(s, i).some(t => !t.b && B2[t.g]))) ?? -1, l = s.lands[i];
      if (l) { const free = plotsOf(s, i).filter(t => !t.b && B2[t.g]), has = b => plotsOf(s, i).some(t => t.b === b), front = foe(i).length, want = !has('barracks') ? 'grass' : null, t = pick(free.filter(t => t.g === want).length ? free.filter(t => t.g === want) : free); t.b = t.g !== 'grass' ? B2[t.g] : !has('barracks') ? 'barracks' : front && Math.random() < (r.temper === 'builder' ? .7 : .35) ? 'tower' : Math.random() < .5 ? 'barracks' : 'farm'; t.lv = 1; t.p = 0; }
      else { const up = own.filter(i => s.lands[i].lv < 3); if (up.length && Math.random() < .6) s.lands[pick(up)].lv++; }
    }
    const guard = Math.min(L.guard, 11 + s.time * L.guard / 500), nerve = L.nerve * M.nerve;
    const spare = i => { const l = s.lands[i], n = tot(l.u), danger = Math.max(0, ...foe(i).map(j => s.lands[j].own >= 0 ? tot(s.lands[j].u) : 0)), keep = Math.ceil(l.castle ? guard + danger * .3 : 1 + danger * .12), share = clamp((n - keep) / Math.max(1, n), 0, 1); return l.u.map(k => Math.min(Math.floor(k * share + .3), Math.floor(k + .01))); };
    const together = from => from.reduce((a, i) => a.map((n, k) => n + spare(i)[k]), [0, 0, 0, 0]), sure = (from, j) => forecast(s, p, together(from).map(n => n / nerve), j, from.length);
    if (r.plan && (r.plan.t -= dt) <= 0) { // the moment it warned you about: go only if it still looks good
      const { j } = r.plan, from = r.plan.from.filter(i => s.lands[i].own === p && !s.lands[i].sieges.length && tot(spare(i)) >= 1); r.plan = null;
      if (s.lands[j].own !== p && !(s.lands[j].own === 0 && r.truce > 0)) { if (from.length && sure(from, j).win) for (const i of from) send(s, p, i, j, spare(i)); else if (s.lands[j].own === 0) s.fx.push({ k: 'off', d: j, p }); }
    }
    if ((r.think -= dt) > 0) return; r.think = 4 + Math.random() * 2.5;
    // rush help to a land the person is attacking or marching on
    for (const i of own) { const l = s.lands[i], foes = s.armies.filter(a => a.p !== p && a.r[a.r.length - 1] === i).concat(l.sieges); if (!foes.length || s.level === 'easy' && Math.random() < .5) continue; const need = sum(foes.map(f => tot(f.u))) - tot(l.u); if (need > -3) { const j = l.links.filter(j => s.lands[j].own === p && !s.lands[j].sieges.length && tot(s.lands[j].u) > (s.lands[j].castle ? guard + 6 : 4)).sort((a, b) => tot(s.lands[b].u) - tot(s.lands[a].u))[0]; if (j !== undefined) send(s, p, j, i, s.lands[j].u.map(k => Math.floor(k * (s.lands[j].castle ? .3 : .7)))); } }
    // pull out of a fight that is going badly
    for (const l of s.lands) { const f = l.sieges.find(f => f.p === p); if (f && tot(f.u) > 4 && !forecast(s, p, [0, 0, 0, 0], s.lands.indexOf(l)).win && Math.random() < .5) back(s, l, f); }
    for (const i of own) if (!foe(i).length && tot(s.lands[i].u) > 4 && !s.lands[i].sieges.length) { const to = own.filter(j => foe(j).length).sort((a, b) => tot(s.lands[a].u) - tot(s.lands[b].u))[0]; if (to !== undefined) { const u = s.lands[i].u.map(k => Math.floor(k * (s.lands[i].castle ? .5 : .8))); if (!s.lands[i].castle || tot(s.lands[i].u) > guard) send(s, p, i, to, u); } }
    if (r.plan) return; let best = null; const ahead = [0, ...s.rivals.map(q => q.p)].find(q => q !== p && mine(s, q).length > s.lands.length * .42); // everyone turns on whoever is pulling ahead
    for (const j of new Set(own.flatMap(foe))) {
      const e = s.lands[j]; if (e.own === 0 && (r.truce > 0 || s.time < calm) || s.armies.some(a => a.p === p && a.r[a.r.length - 1] === j)) continue;
      const near = e.links.filter(i => s.lands[i].own === p && !s.lands[i].sieges.length && tot(spare(i)) >= 2).sort((a, b) => tot(spare(b)) - tot(spare(a))).slice(0, L.sides);
      for (let k = 1; k <= near.length; k++) { const from = near.slice(0, k), c = sure(from, j); if (!c.win) continue; const v = 10 + c.left * .5 - k * 2 + (e.castle ? 14 : 0) + (e.own < 0 ? 4 : 0) + (e.own === 0 ? 3 : 0) + (e.own === ahead ? 12 : 0) + (e.trait ? 2 : 0); if (!best || v > best.v) best = { v, j, from }; break; }
    }
    if (best) { const you = s.lands[best.j].own === 0; r.plan = { j: best.j, from: best.from, t: you ? L.warn : .5 }; if (you) s.fx.push({ k: 'warn', d: best.j, p }); }
  }
  function modernise(s) { // older saves: first soldiers without types, then kingdoms without strengths or map sizes
    if (s.v === 1) {
      const kinds = mix(Object.keys(TEMPER)); Object.assign(s, { laws: {} });
      for (const l of s.lands) { Object.assign(l, { u: [Math.round(l.n || 0), 0, 0, 0], trait: null, rally: -1, rallyIn: 0 }); l.sieges = l.sieges.map(f => ({ p: f.p, u: [f.n, 0, 0, 0], sides: [l.links[0]] })); }
      for (const a of s.armies) a.u = [a.n, 0, 0, 0]; s.rivals.forEach((r, k) => Object.assign(r, { temper: kinds[k], truce: 0 }));
    }
    if (s.v < 3) { Object.assign(s, { n: 19, size: 'small', points: 0, perks: {} }); for (const r of s.rivals) Object.assign(r, { style: null, perks: {} }); s.lands.forEach(l => { l.name ||= 'Farhaven'; }); }
    if (s.v < 4) { // fewer goods and buildings: stone becomes gold, and buildings that are gone are paid back
      s.res = { wheat: s.res.wheat, wood: s.res.wood, gold: s.res.gold + (s.res.stone || 0) + 12 * Object.keys(s.laws).length }; s.laws = {}; s.goal = 6; s.v = 4; if (s.perks.mine) s.perks.gold = Math.min(5, (s.perks.gold || 0) + s.perks.mine);
      for (const o of [s, ...s.rivals]) for (const k in o.perks) if (!PERKS[k]) delete o.perks[k]; for (const r of s.rivals) r.plan = null; for (const l of s.lands) l.trait = { stone: 'gold', horse: 'high' }[l.trait] || l.trait;
      for (const t of s.tiles) if (t.b && !B[t.b]) { if (owner(s, t) === 0) s.res.wood += 12; t.b = null; t.lv = t.p = 0; } else if (t.b) t.lv = 1;
    }
    return s;
  }
  return { goalLands, HOLD, SIZES, PERKS, STYLES, spent, styled, perk, GOODS, REALMS, B, SEAT, LEVEL, GOALS, UNITS, TRAITS, LAWS, TEMPER, newGame, modernise, tile, mine, owner, count, can, tot, strongest, law, lawCost, used, room, yieldOf, income, trainTime, wall, flank, forecast, build, raze, raise, drillAs, pass, truceCost, truce, pickOut, retreat, route, send, step, progress, gap };
})();
if (typeof module !== 'undefined') module.exports = K;
