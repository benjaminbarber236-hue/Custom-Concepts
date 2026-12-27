/* Hearthlands rules engine. No DOM in here, so tools/simulate.js can play whole games in Node. */
const G = (() => {
  const RES = ['wood', 'brick', 'wool', 'wheat', 'ore'];
  const TERRAIN = {
    forest: { name: 'Forest', res: 'wood' }, hills: { name: 'Clay hills', res: 'brick' },
    pasture: { name: 'Pasture', res: 'wool' }, field: { name: 'Wheat field', res: 'wheat' },
    mountain: { name: 'Mountain', res: 'ore' }, barren: { name: 'Barrens', res: null }, sea: { name: 'Sea', res: null },
  };
  const COST = {
    town: { wood: 2, brick: 2, wool: 1, wheat: 1 }, city: { wheat: 3, ore: 4 }, fort: { brick: 2, ore: 1 },
    recruit: { wheat: 1, ore: 1 }, plot: { wood: 1, wheat: 1 }, barn: { wood: 2, brick: 1 }, hen: { wood: 1, coin: 4 }, cow: { wood: 1, wool: 1, coin: 8 },
  };
  const CLANS = [
    { name: 'Reedfolk', color: '#d92f3a', perk: 'Every harvest gives 1 extra crop.', lead: 'Farmers' },
    { name: 'Stoneborn', color: '#2a66d9', perk: 'Start knowing Masonry, with 2 extra ore.', lead: 'Builders' },
    { name: 'Drovers', color: '#8a3fc4', perk: 'Start knowing Husbandry, with a hen.', lead: 'Traders' },
    { name: 'Longspears', color: '#e8720c', perk: '1 extra troop every turn.', lead: 'Fighters' },
  ];
  const TECH = {
    husbandry: { name: 'Husbandry', cost: 8, d: 'Keep hens. Eggs open up carrot cake orders.' },
    dairy: { name: 'Dairy', cost: 12, req: 'husbandry', d: 'Keep cows. Milk opens up pumpkin pie orders.' },
    irrigation: { name: 'Irrigation', cost: 10, d: 'Corn and pumpkins ripen one round sooner.' },
    markets: { name: 'Markets', cost: 10, d: 'Trade with the bank at 3 to 1, and orders pay a quarter more.' },
    roads: { name: 'Roads', cost: 8, d: 'Troops march two tiles when the first is your own land.' },
    levies: { name: 'Levies', cost: 14, req: 'roads', d: '2 extra troops every turn.' },
    masonry: { name: 'Masonry', cost: 8, d: 'Build forts. Defenders there add 1 to their best die.' },
    smithing: { name: 'Smithing', cost: 14, req: 'masonry', d: 'Your attackers add 1 to their best die.' },
    maps: { name: 'Mapmaking', cost: 6, d: 'See one tile further through the clouds.' },
  };
  const CROPS = {
    carrot: { name: 'Carrots', time: 1, out: 2 }, corn: { name: 'Corn', time: 2, out: 4 }, pumpkin: { name: 'Pumpkins', time: 3, out: 4 },
  };
  const RECIPES = {
    cornbread: { name: 'Cornbread', in: { corn: 2, wheat: 1 } }, scarf: { name: 'Scarf', in: { wool: 2 } },
    cake: { name: 'Carrot cake', in: { carrot: 2, egg: 1, wheat: 1 }, tech: 'husbandry' },
    pie: { name: 'Pumpkin pie', in: { pumpkin: 2, milk: 1, wheat: 1 }, tech: 'dairy' },
  };
  const VALUE = { carrot: 1, corn: 1, pumpkin: 2, cornbread: 5, scarf: 5, cake: 8, pie: 12 };
  const NAME = { wood: 'wood', brick: 'brick', wool: 'wool', wheat: 'wheat', ore: 'ore', coin: 'coins', carrot: 'carrots', corn: 'corn', pumpkin: 'pumpkins', egg: 'eggs', milk: 'milk', cornbread: 'cornbread', scarf: 'scarf', cake: 'carrot cake', pie: 'pumpkin pie' };
  const REGIONS = ['Thistledown', 'Copper Fen', 'Larkmoor', 'Old Hollow', 'Bramble Reach', 'Saltmarsh', 'Kettle Vale', 'Highmeadow', 'Foxglove', 'Wrenfold'];
  const DIR = [[1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1], [0, 1]];
  const LEVEL = { easy: { edge: 2, pool: -1, farm: .22 }, normal: { edge: 1.4, pool: 0, farm: .36 }, hard: { edge: 1.1, pool: 1, farm: .5 } };

  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0);
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
  const pips = n => n ? 6 - Math.abs(7 - n) : 0;

  let NB = [];
  function bind(s) {
    const at = new Map(s.tiles.map((t, i) => [t.q + ',' + t.r, i]));
    NB = s.tiles.map(t => DIR.map(([q, r]) => at.get((t.q + q) + ',' + (t.r + r))).filter(i => i !== undefined));
  }
  const nb = i => NB[i];
  const landNb = (s, i) => NB[i].filter(j => s.tiles[j].t !== 'sea');

  /* ---------- new game ---------- */
  function makeMap(n) {
    const R = n > 2 ? 5 : 4, tiles = [];
    for (let q = -R; q <= R; q++) for (let r = -R; r <= R; r++) if (Math.abs(q + r) <= R)
      tiles.push({ q, r, t: 'land', num: 0, reg: -1, own: -1, tr: 0, fresh: 0, b: 0, fort: 0, ruin: 0, seen: 0 });
    tiles.sort((a, b) => a.r - b.r || a.q - b.q);
    const s = { tiles }; bind(s);
    const O = { q: 0, r: 0 }, inner = tiles.map((_, i) => i).filter(i => dist(tiles[i], O) === R - 1);
    const starts = [pick(inner)];
    while (starts.length < n) {
      const score = i => Math.min(...starts.map(j => dist(tiles[i], tiles[j])));
      const best = Math.max(...inner.map(score));
      starts.push(pick(inner.filter(i => score(i) === best)));
    }
    const safe = new Set(starts.flatMap(i => [i, ...nb(i)]));
    tiles.forEach((t, i) => { const d = dist(t, O); if (!safe.has(i) && Math.random() < (d === R ? .5 : d === R - 1 ? .12 : .05)) t.t = 'sea'; });
    const seen = new Set([starts[0]]), q = [starts[0]];
    while (q.length) for (const j of landNb(s, q.pop())) if (!seen.has(j)) { seen.add(j); q.push(j); }
    if (!starts.every(i => seen.has(i))) return makeMap(n);
    tiles.forEach((t, i) => { if (!seen.has(i)) t.t = 'sea'; });
    const land = [...seen], bag = [], nums = [];
    while (bag.length < land.length) bag.push(...shuffle(['forest', 'hills', 'pasture', 'field', 'mountain', 'forest', 'pasture', 'field', 'hills', 'mountain']));
    while (nums.length < land.length) nums.push(...shuffle([2, 3, 3, 4, 4, 5, 5, 6, 6, 8, 8, 9, 9, 10, 10, 11, 11, 12]));
    land.forEach((i, k) => { tiles[i].t = bag[k]; tiles[i].num = nums[k]; });
    for (const i of starts) { // every clan opens on equally good ground
      const kinds = shuffle(['forest', 'hills', 'pasture', 'field', 'mountain', 'field']), ns = shuffle([4, 5, 6, 8, 9, 10]);
      nb(i).forEach((j, k) => { tiles[j].t = kinds[k]; tiles[j].num = ns[k]; });
      tiles[i].t = 'pasture'; tiles[i].num = 3;
    }
    const wild = shuffle(land.filter(i => !safe.has(i)));
    const far = (i, set, d) => set.every(j => dist(tiles[i], tiles[j]) >= d);
    const vill = [], ruins = [];
    for (const i of wild) if (vill.length < n + 2 && far(i, starts, 3) && far(i, vill, 3)) { vill.push(i); tiles[i].b = 1; tiles[i].tr = 2 + rnd(3); }
    for (const i of wild) if (ruins.length < n + 1 && !vill.includes(i) && far(i, ruins, 2)) { ruins.push(i); tiles[i].ruin = 1; }
    const bar = wild.find(i => !tiles[i].b && !tiles[i].ruin); tiles[bar].t = 'barren'; tiles[bar].num = 0;
    // Regions: grow evenly out of spread-out seeds
    const seeds = [pick(land)], count = Math.round(land.length / 8);
    while (seeds.length < count) { const sc = i => Math.min(...seeds.map(j => dist(tiles[i], tiles[j]))); seeds.push(land.reduce((a, b) => sc(b) > sc(a) ? b : a)); }
    seeds.forEach((i, k) => tiles[i].reg = k);
    const front = seeds.map(i => [i]); let left = land.length - count;
    while (left) front.forEach((f, k) => {
      const opts = f.flatMap(i => landNb(s, i)).filter(j => tiles[j].reg < 0);
      if (opts.length) { const j = pick(opts); tiles[j].reg = k; f.push(j); left--; }
    });
    return { tiles, starts, bar, regions: shuffle([...REGIONS]).slice(0, count) };
  }

  function newGame({ clan = 0, rivals = 2, level = 'normal', target = 20 } = {}) {
    const m = makeMap(rivals + 1), order = [clan, ...shuffle([0, 1, 2, 3].filter(c => c !== clan))].slice(0, rivals + 1);
    const s = {
      v: 1, tiles: m.tiles, regions: m.regions, raiders: m.bar, level, target, round: 1, turn: 0, rolled: false, raid: false, over: null,
      army: -1, barn: -1, last: null, log: [], farm: null,
      ps: order.map((c, i) => ({ clan: c, res: { wood: 1 + (i > 0), brick: 1 + (i > 1), wool: 1 + (i > 2), wheat: 2, ore: 0, coin: 4 + i }, goods: {}, tech: {}, orders: 0, wins: 0, pool: 0, dead: false, home: m.starts[i], safe: 10 })),
    };
    shuffle(m.starts).forEach((i, p) => { s.ps[p].home = i; for (const j of [i, ...nb(i)]) s.tiles[j].own = p; Object.assign(s.tiles[i], { b: 1, tr: 3, fresh: 3 }); });
    s.ps.forEach(p => { if (p.clan === 1) { p.tech.masonry = 1; p.res.ore += 2; } if (p.clan === 2) p.tech.husbandry = 1; });
    s.farm = { plots: [0, 0, 0].map(() => ({ crop: null, left: 0 })), hens: clan === 2 ? [0] : [], cows: [], orders: [] };
    s.ps[0].goods = { carrot: 2, corn: 2 };
    fillOrders(s); s.farm.orders[0] = { want: { carrot: 3, corn: 2 }, coin: 8, gift: 'troop' };
    beginTurn(s); look(s); return s;
  }

  /* ---------- queries ---------- */
  const me = s => s.ps[s.turn];
  const amount = (p, k) => k in p.res ? p.res[k] : p.goods[k] || 0;
  const can = (p, cost) => Object.entries(cost).every(([k, n]) => amount(p, k) >= n);
  const pay = (p, cost, sign = -1) => Object.entries(cost).forEach(([k, n]) => { if (k in p.res) p.res[k] += sign * n; else p.goods[k] = (p.goods[k] || 0) + sign * n; });
  const owned = (s, p) => s.tiles.map((_, i) => i).filter(i => s.tiles[i].own === p);
  const towns = (s, p) => owned(s, p).filter(i => s.tiles[i].b);
  const held = (s, p) => s.regions.map((_, k) => k).filter(k => s.tiles.every(t => t.reg !== k || t.own === p));
  const hand = p => sum(RES.map(k => p.res[k]));
  function score(s, p) {
    const P = s.ps[p], b = towns(s, p).map(i => s.tiles[i].b), o = {
      towns: b.filter(x => x === 1).length, cities: 2 * b.filter(x => x === 2).length, regions: 2 * held(s, p).length,
      orders: Math.floor(P.orders / 3), army: s.army === p ? 2 : 0, barn: s.barn === p ? 2 : 0,
    };
    o.total = P.dead ? 0 : sum(Object.values(o)); return o;
  }
  const levy = (s, p) => Math.max(1, 1 + Math.floor(owned(s, p).length / 8) + 2 * held(s, p).length + (s.ps[p].tech.levies ? 2 : 0) + (s.ps[p].clan === 3 ? 1 : 0) + (p ? LEVEL[s.level].pool : 0));
  const rate = p => p.tech.markets ? 3 : 4;
  const say = (s, p, txt) => { s.log.push({ r: s.round, p, txt }); if (s.log.length > 80) s.log.shift(); };
  const cname = (s, p) => p < 0 ? 'the villagers' : p === 0 ? 'you' : 'the ' + CLANS[s.ps[p].clan].name;
  const Cname = (s, p) => { const n = cname(s, p); return n[0].toUpperCase() + n.slice(1); };
  const near = (s, i) => s.regions[s.tiles[i].reg];
  const siteOk = (s, i, p) => s.tiles[i].own === p && !s.tiles[i].b && landNb(s, i).every(j => !s.tiles[j].b);

  function look(s) {
    const far = s.ps[0].tech.maps ? 3 : 2, eyes = s.tiles.filter(t => t.own === 0 && (t.tr || t.b)), ground = s.tiles.filter(t => t.own === 0);
    for (const t of s.tiles) if (!t.seen && (eyes.some(e => dist(e, t) <= far) || ground.some(e => dist(e, t) <= 1))) t.seen = 1;
  }

  /* ---------- turn flow ---------- */
  function beginTurn(s) {
    const p = s.turn, P = me(s); s.rolled = false; s.raid = false;
    for (const i of owned(s, p)) { const t = s.tiles[i]; if (t.b && !t.tr) t.tr = 1; t.fresh = t.tr; }
    P.pool += levy(s, p);
    if (p === 0 && s.farm) growFarm(s);
  }
  function endTurn(s) {
    const P = me(s);
    if (P.pool) { const t = towns(s, s.turn); if (t.length) place(s, t.includes(P.home) ? P.home : t[0], P.pool); }
    do { s.turn = (s.turn + 1) % s.ps.length; if (!s.turn) s.round++; } while (s.ps[s.turn].dead);
    beginTurn(s);
  }
  function roll(s, force) {
    const d = force || [1 + rnd(6), 1 + rnd(6)], n = d[0] + d[1], gains = {}, got = s.ps.map(() => ({}));
    s.rolled = true; s.last = { d, p: s.turn, gains, lost: 0 };
    if (n === 7) {
      s.ps.forEach((P, p) => { const h = hand(P); if (!P.dead && h > P.safe) { const k = Math.floor(h / 2); for (let j = 0; j < k; j++) { const r = pick(RES.filter(x => P.res[x])); P.res[r]--; } if (!p) s.last.lost = k; say(s, p, `${Cname(s, p)} lost ${k} goods to raiders from an overfull barn.`); } });
      s.raid = true; return s.last;
    }
    s.tiles.forEach((t, i) => {
      if (t.num !== n || t.own < 0 || i === s.raiders) return;
      const lv = Math.max(t.b, ...landNb(s, i).map(j => s.tiles[j].own === t.own ? s.tiles[j].b : 0)); if (!lv) return;
      const k = TERRAIN[t.t].res, a = lv + (t.own === s.turn && s.ps.length < 3 ? 1 : 0); // two-player games see fewer rolls, so your own pays extra
      s.ps[t.own].res[k] += a; got[t.own][k] = (got[t.own][k] || 0) + a; if (!t.own) gains[i] = a;
    });
    s.last.got = got[0]; return s.last;
  }
  function raidTile(s, i) {
    const t = s.tiles[i]; if (!t.num || i === s.raiders) return false;
    s.raiders = i; s.raid = false; let stole = null;
    if (t.own >= 0 && t.own !== s.turn) {
      const V = s.ps[t.own], have = RES.filter(k => V.res[k]);
      if (have.length) { stole = pick(have); V.res[stole]--; me(s).res[stole]++; }
      say(s, s.turn, `${Cname(s, s.turn)} sent raiders to ${cname(s, t.own)} in ${near(s, i)}${stole ? ` and took 1 ${NAME[stole]}` : ''}.`);
    } else say(s, s.turn, `${Cname(s, s.turn)} sent the raiders to ${near(s, i)}.`);
    return { stole };
  }

  /* ---------- building, tech, trade ---------- */
  function build(s, what, i) {
    const P = me(s), t = s.tiles[i], p = s.turn; if (!can(P, COST[what])) return false;
    if (what === 'town' && !siteOk(s, i, p) || what === 'city' && (t.own !== p || t.b !== 1) || what === 'fort' && (t.own !== p || t.fort || !P.tech.masonry) || what === 'recruit' && (t.own !== p || !t.b)) return false;
    pay(P, COST[what]);
    if (what === 'town') { t.b = 1; if (!t.tr) t.tr = 1; }
    if (what === 'city') t.b = 2;
    if (what === 'fort') t.fort = 1;
    if (what === 'recruit') { t.tr += 2; t.fresh += 2; }
    if (what !== 'recruit') say(s, p, `${Cname(s, p)} built a ${what} in ${near(s, i)}.`);
    if (!p) look(s); checkWin(s); return true;
  }
  function place(s, i, n) { const t = s.tiles[i], P = me(s); n = Math.min(n, P.pool); if (t.own !== s.turn || !t.b || !n) return false; t.tr += n; t.fresh += n; P.pool -= n; return true; }
  const techOpen = (p, k) => !p.tech[k] && (!TECH[k].req || p.tech[TECH[k].req]);
  function learn(s, k) { const P = me(s); if (!techOpen(P, k) || P.res.coin < TECH[k].cost) return false; P.res.coin -= TECH[k].cost; P.tech[k] = 1; say(s, s.turn, `${Cname(s, s.turn)} learned ${TECH[k].name}.`); if (!s.turn) look(s); return true; }
  function bank(s, give, get) { const P = me(s), n = give === 'coin' ? 5 : rate(P); if (give === get || P.res[give] < n) return false; P.res[give] -= n; P.res[get]++; return true; }
  function barter(s, give, get) { // one for one, with whichever rival likes the deal
    const A = s.ps[0]; if (!A.res[give] || give === get) return -1;
    if (score(s, 0).total >= s.target - 2) return -1;
    const q = s.ps.findIndex((P, p) => p && !P.dead && P.res[get] >= 2 && P.res[give] < P.res[get]);
    if (q < 0) return -1;
    const B = s.ps[q]; A.res[give]--; B.res[give]++; B.res[get]--; A.res[get]++;
    say(s, 0, `You swapped ${NAME[give]} for ${NAME[get]} with ${cname(s, q)}.`); return q;
  }

  /* ---------- marching and fighting ---------- */
  const hostile = (s, i, p) => s.tiles[i].own !== p && s.tiles[i].tr > 0;
  function targets(s, i) {
    const p = s.turn, out = new Map(); if (s.tiles[i].own !== p || !s.tiles[i].fresh) return out;
    for (const j of landNb(s, i)) out.set(j, hostile(s, j, p) ? 'fight' : 'march');
    if (s.ps[p].tech.roads) for (const j of landNb(s, i)) if (s.tiles[j].own === p) for (const k of landNb(s, j)) if (k !== i && !out.has(k) && !hostile(s, k, p)) out.set(k, 'march');
    return out;
  }
  function enter(s, from, to, n) {
    const a = s.tiles[from], t = s.tiles[to], p = s.turn, old = t.own, news = [];
    a.tr -= n; a.fresh -= n;
    if (old !== p) {
      if (t.b) {
        if (t.b === 2) t.b = 1; news.push(`${Cname(s, p)} took a ${old < 0 ? 'village' : 'town'} in ${near(s, to)}${old >= 0 ? ' from ' + cname(s, old) : ''}.`);
      }
      t.own = p; t.tr = 0; t.fresh = 0; t.fort = 0;
      if (t.ruin) {
        t.ruin = 0; const P = s.ps[p], r = rnd(3);
        if (r === 0) { P.res.coin += 8; news.push(`${Cname(s, p)} found 8 coins in the ruins of ${near(s, to)}.`); }
        else if (r === 1) { n += 3; news.push(`3 wanderers in the ruins of ${near(s, to)} joined ${cname(s, p)}.`); }
        else { for (const k of RES) P.res[k]++; news.push(`${Cname(s, p)} found a full cellar in the ruins of ${near(s, to)}: 1 of every resource.`); }
      }
    }
    t.tr += n; news.forEach(x => say(s, p, x));
    if (old >= 0 && old !== p && !towns(s, old).length) fall(s, old, p);
    if (!p) look(s); checkWin(s); return news;
  }
  function fall(s, p, by) {
    const P = s.ps[p]; P.dead = true; say(s, by, `${Cname(s, by)} took the last town of ${cname(s, p)}, and half of what was in the barn.`);
    for (const k of RES) s.ps[by].res[k] += Math.floor(P.res[k] / 2);
    for (const t of s.tiles) if (t.own === p) { t.own = -1; t.tr = t.fresh = t.fort = 0; }
    if (s.army === p) s.army = -1; if (s.barn === p) s.barn = -1;
    if (p === 0) s.over = by; else if (s.ps.filter(x => !x.dead).length === 1) s.over = by;
  }
  const march = (s, a, b, n) => { const t = s.tiles[a]; n = Math.min(n, t.fresh); if (n < 1 || targets(s, a).get(b) !== 'march') return false; return enter(s, a, b, n); };
  function clash(s, from, to, n) { // one round of dice
    const a = s.tiles[from], t = s.tiles[to], p = s.turn; n = Math.min(n, a.fresh); if (n < 1 || !hostile(s, to, p)) return null;
    const die = k => Array.from({ length: k }, () => 1 + rnd(6)).sort((x, y) => y - x), A = die(Math.min(3, n)), D = die(Math.min(2, t.tr));
    const am = s.ps[p].tech.smithing ? 1 : 0, dm = t.fort || t.b === 2 ? 1 : 0; let la = 0, ld = 0;
    for (let k = 0; k < Math.min(A.length, D.length); k++) (A[k] + (k ? 0 : am) > D[k] + (k ? 0 : dm)) ? ld++ : la++;
    a.tr -= la; a.fresh -= la; t.tr -= ld; t.fresh = Math.min(t.fresh, t.tr); const out = { A, D, am, dm, la, ld, left: n - la, won: false, foe: t.own };
    if (!t.tr) { // the field is won: survivors move in
      out.won = true; if (t.own >= 0) { s.ps[p].wins++; if (s.ps[p].wins >= 3 && (s.army < 0 || s.ps[p].wins > s.ps[s.army].wins)) s.army = p; }
      const foe = t.own; if (foe >= 0 && !t.b) say(s, p, `${Cname(s, p)} beat ${cname(s, foe)} in ${near(s, to)}.`);
      enter(s, from, to, out.left);
    } else if (out.left < 1 && t.own >= 0) say(s, p, `${Cname(s, t.own)} held off ${cname(s, p)} in ${near(s, to)}.`);
    return out;
  }
  function checkWin(s) { if (s.over === null && score(s, s.turn).total >= s.target) s.over = s.turn; return s.over; }
  function filled(s, p) { const P = s.ps[p]; P.orders++; if (P.orders >= 3 && (s.barn < 0 || P.orders > s.ps[s.barn].orders)) s.barn = p; checkWin(s); }

  /* ---------- the farm (you only; rivals farm out of sight) ---------- */
  const ripe = (s, c) => Math.max(1, CROPS[c].time - (s.ps[0].tech.irrigation && c !== 'carrot' ? 1 : 0));
  function growFarm(s) {
    for (const p of s.farm.plots) if (p.crop && p.left) p.left--;
    for (const k of ['hens', 'cows']) s.farm[k] = s.farm[k].map(x => x === 1 ? 2 : x); // 0 hungry, 1 fed, 2 ready
    fillOrders(s);
  }
  function fillOrders(s) {
    const T = s.ps[0].tech, pool = ['carrot', 'corn', 'pumpkin', 'cornbread', 'scarf']; if (T.husbandry) pool.push('cake', 'cake'); if (T.dairy) pool.push('pie', 'pie');
    while (s.farm.orders.length < 3) {
      const want = {}; for (const k of shuffle([...pool]).slice(0, 1 + rnd(2))) want[k] = VALUE[k] < 3 ? 2 + rnd(3) : 1;
      s.farm.orders.push({ want, coin: Math.round(sum(Object.entries(want).map(([k, n]) => VALUE[k] * n)) * 1.2) + 2, gift: Math.random() < .5 ? 'troop' : pick(RES) });
    }
  }
  function plant(s, i, c) { const p = s.farm.plots[i]; if (p.crop) return false; p.crop = c; p.left = ripe(s, c); return true; }
  function harvest(s, i) { const p = s.farm.plots[i]; if (!p.crop || p.left) return 0; const n = CROPS[p.crop].out + (s.ps[0].clan === 0 ? 1 : 0), c = p.crop; pay(s.ps[0], { [c]: n }, 1); p.crop = null; return { c, n }; }
  function tend(s, kind, i) {
    const a = s.farm[kind], P = s.ps[0], feed = { corn: kind === 'hens' ? 1 : 2 };
    if (a[i] === 2) { a[i] = 0; pay(P, { [kind === 'hens' ? 'egg' : 'milk']: 1 }, 1); return 'got'; }
    if (a[i] === 0 && can(P, feed)) { pay(P, feed); a[i] = 1; return 'fed'; } return false;
  }
  function farmBuy(s, what) {
    const P = s.ps[0], f = s.farm; if (!can(P, COST[what])) return false;
    if (what === 'plot' && f.plots.length >= 9 || what === 'hen' && (!P.tech.husbandry || f.hens.length >= 4) || what === 'cow' && (!P.tech.dairy || f.cows.length >= 4)) return false;
    pay(P, COST[what]);
    if (what === 'plot') f.plots.push({ crop: null, left: 0 }); if (what === 'hen') f.hens.push(0); if (what === 'cow') f.cows.push(0); if (what === 'barn') P.safe += 5; return true;
  }
  function cook(s, k) { const P = s.ps[0], r = RECIPES[k]; if (r.tech && !P.tech[r.tech] || !can(P, r.in)) return false; pay(P, r.in); pay(P, { [k]: 1 }, 1); return true; }
  const orderPay = (s, o) => Math.round(o.coin * (s.ps[0].tech.markets ? 1.25 : 1));
  function deliver(s, i) {
    const P = s.ps[0], o = s.farm.orders[i]; if (!o || !can(P, o.want)) return false;
    pay(P, o.want); const c = orderPay(s, o); P.res.coin += c; if (o.gift === 'troop') P.pool++; else P.res[o.gift]++;
    s.farm.orders.splice(i, 1); filled(s, 0); return c;
  }

  /* ---------- rivals: a generator, so the page can show each step ---------- */
  function* ai(s) {
    const p = s.turn, P = s.ps[p], L = LEVEL[s.level], T = s.tiles;
    roll(s); yield { k: 'roll' };
    if (s.raid) {
      const lead = s.ps.map((_, q) => q).filter(q => q !== p && !s.ps[q].dead).sort((a, b) => score(s, b).total - score(s, a).total)[0];
      const v = i => pips(T[i].num) * (T[i].own === lead ? 2 : 1) * (T[i].b || landNb(s, i).some(j => T[j].b && T[j].own === T[i].own) ? 2 : 1);
      const opts = T.map((_, i) => i).filter(i => T[i].num && i !== s.raiders && T[i].own >= 0 && T[i].own !== p);
      const i = opts.length ? opts.reduce((a, b) => v(b) > v(a) ? b : a) : T.findIndex((t, i) => t.num && i !== s.raiders);
      raidTile(s, i); yield { k: 'raid', i };
    }
    if (Math.random() < L.farm + (P.clan === 0 ? .08 : 0)) { P.res.coin += 7 + rnd(4); filled(s, p); }
    P.res.coin += 1; if (s.over !== null) return;
    for (const k of ['levies', 'smithing', 'roads', 'markets', 'masonry']) if (techOpen(P, k) && P.res.coin >= TECH[k].cost) { learn(s, k); yield { k: 'tech' }; break; }
    // build, swapping surplus at the bank toward whatever is closest
    for (let g = 0; g < 8 && s.over === null; g++) {
      const val = i => sum([i, ...landNb(s, i)].map(j => pips(T[j].num)));
      const sites = owned(s, p).filter(i => siteOk(s, i, p)), up = towns(s, p).filter(i => T[i].b === 1);
      const best = a => a.reduce((x, y) => val(y) > val(x) ? y : x);
      if (up.length && can(P, COST.city)) { const i = best(up); build(s, 'city', i); yield { k: 'build', i }; continue; }
      if (sites.length && can(P, COST.town)) { const i = best(sites); build(s, 'town', i); yield { k: 'build', i }; continue; }
      const goal = sites.length ? COST.town : up.length ? COST.city : COST.recruit;
      const need = Object.keys(goal).filter(k => P.res[k] < goal[k]), spare = RES.find(k => P.res[k] - (goal[k] || 0) >= rate(P));
      if (need.length && spare) { bank(s, spare, need[0]); continue; }
      if (can(P, COST.recruit) && (P.res.ore > 3 || !up.length || hand(P) > 8)) { const i = pick(towns(s, p)); build(s, 'recruit', i); continue; }
      break;
    }
    if (s.over !== null) return;
    // steps from each tile, through own land, to something worth taking
    const reach = () => {
      const d = T.map(() => 99), q = [];
      T.forEach((t, i) => { if (t.t !== 'sea' && t.own !== p) { d[i] = t.b ? 0 : t.own >= 0 ? 1 : 2; q.push(i); } });
      q.sort((a, b) => d[a] - d[b]);
      for (let h = 0; h < q.length; h++) for (const j of landNb(s, q[h])) if (d[j] > d[q[h]] + 1) { d[j] = d[q[h]] + 1; q.push(j); }
      return d;
    };
    // below Hard, nobody is knocked out in the opening rounds
    const mercy = t => s.level !== 'hard' && s.round < 8 && t.b && t.own >= 0 && towns(s, t.own).length < 2;
    const threat = i => sum(landNb(s, i).map(j => T[j].own >= 0 && T[j].own !== p ? T[j].tr : 0));
    let d = reach(); const home = towns(s, p); if (!home.length) return;
    const risk = home.filter(i => threat(i) > T[i].tr).sort((a, b) => T[b].b - T[a].b)[0];
    const lead = home.reduce((a, b) => d[b] < d[a] ? b : a);
    if (risk !== undefined && risk !== lead) place(s, risk, Math.ceil(P.pool / 2));
    place(s, lead, P.pool); yield { k: 'place', i: lead };
    const stacks = owned(s, p).filter(i => T[i].fresh).sort((a, b) => T[b].fresh - T[a].fresh);
    for (const i of stacks) for (let g = 0; g < 8 && T[i].own === p && T[i].fresh > 0 && s.over === null; g++) {
      const keep = T[i].b && threat(i) ? Math.min(2, T[i].tr - 1) : 0, n = Math.min(T[i].fresh, T[i].tr - keep); if (n < 1) break;
      let bj = -1, bv = 0;
      for (const j of landNb(s, i)) {
        const t = T[j]; if (t.own === p || mercy(t)) continue; let v = 0;
        if (!t.tr) v = 3 + pips(t.num) / 3 + (t.ruin ? 3 : 0) + (t.own >= 0 ? 1 : 0) + (t.b ? 12 : 0);
        else if (n >= t.tr * L.edge + (t.fort || t.b === 2 ? 2 : 1)) v = 5 + (t.b ? 8 : 0) - t.tr * .3;
        if (v > bv) { bv = v; bj = j; }
      }
      if (bj >= 0) {
        if (hostile(s, bj, p)) {
          const foe = T[bj].own, m = n; let left = m, r; do { r = clash(s, i, bj, left); left = r ? r.left : 0; } while (r && !r.won && left > 1 && left >= T[bj].tr * .8);
          yield { k: 'fight', i: bj, foe }; if (!r || !r.won) break;
        } else { march(s, i, bj, T[bj].b ? n : 1); yield { k: 'march', i: bj }; }
        continue;
      }
      d = reach(); const step = landNb(s, i).filter(j => T[j].own === p && d[j] < d[i]).sort((a, b) => d[a] - d[b])[0];
      if (step === undefined || threat(i) && T[i].b) break; march(s, i, step, n); yield { k: 'march', i: step };
    }
  }

  return { RES, TERRAIN, COST, CLANS, TECH, CROPS, RECIPES, NAME, LEVEL, bind, nb, landNb, dist, pips, newGame, me, amount, can, owned, towns, held, hand, score, levy, rate, cname, Cname, near, siteOk, look, endTurn, roll, raidTile, build, place, techOpen, learn, bank, barter, hostile, targets, march, clash, ripe, plant, harvest, tend, farmBuy, cook, orderPay, deliver, checkWin, ai };
})();
if (typeof module !== 'undefined') module.exports = G;
