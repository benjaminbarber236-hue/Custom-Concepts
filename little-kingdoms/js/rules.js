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
    barracks: { gives: 'knights', name: 'Barracks', on: 'grass', cost: { wood: 14, stone: 3 }, d: 'Trains knights, 2 wheat each.' },
    market: { gives: 'trade', name: 'Market', on: 'grass', cost: { wood: 12, gold: 8 }, d: 'Brings trade carts with good deals.' },
    tower: { gives: 'defense', name: 'Watchtower', on: 'grass', cost: { wood: 8, stone: 8 }, d: 'Defenders here fight a third harder.' },
    forge: { gives: 'attack', name: 'Forge', on: 'grass', cost: { stone: 14, gold: 20 }, d: 'All your attacks hit harder.' },
  };
  const SEAT = [null, { name: 'Village', cap: 15 }, { name: 'Town', cap: 30, cost: { wood: 20, stone: 8, gold: 15 } }, { name: 'City', cap: 60, cost: { wood: 45, stone: 25, gold: 40 } }];
  const LEVEL = { easy: { grow: .42, calm: 240, nerve: 2 }, normal: { grow: .74, calm: 140, nerve: 1.5 }, hard: { grow: 1.25, calm: 60, nerve: 1.2 } };
  const NAMES = ['Oakford', 'Honeywick', 'Pebble Bay', 'Dunmere', 'Foxhollow', 'Brightwater', 'Applecross', 'Thornbury', 'Goosefield', 'Ravenhill', 'Cloverdale', 'Milkwood', 'Stonebridge', 'Puddleton'];
  const GOALS = [
    { t: 'Swipe across your farms to gather 8 wheat', k: 'wheat', n: 8, gift: { wood: 8 } },
    { t: 'Tap a patch of trees and build a lumber camp', b: 'lumber', n: 2, gift: { wood: 8, gold: 6 } },
    { t: 'Drag from your castle to a village to capture it', k: 'taken', n: 1, gift: { wood: 15, gold: 10 } },
    { t: 'Build a barracks on open grass', b: 'barracks', n: 1, gift: { wheat: 12 } },
    { t: 'Build a cottage so your people pay gold', b: 'cottage', n: 1, gift: { wood: 10 } },
    { t: 'Build a quarry on rocks', b: 'quarry', n: 1, gift: { stone: 8 } },
    { t: 'Upgrade a village to a town, which gathers for you', k: 'seats', n: 1, gift: { gold: 25 } },
    { t: 'Rule 4 lands at once', k: 'lands', n: 4, gift: { wheat: 25, stone: 10 } },
    { t: 'Build a market and trade with a cart', k: 'trades', n: 1, gift: { gold: 20, stone: 10 } },
    { t: 'Capture a rival castle', k: 'castles', n: 1, gift: { gold: 50 } },
  ];
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0);
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
  const tile = (s, x, y) => x < 0 || y < 0 || x >= N || y >= N ? null : s.tiles[y * N + x];
  const gap = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

  function newGame({ rivals = 2, level = 'normal' } = {}) {
    const want = [0, 8, 11, 13][rivals], mid = (N - 1) / 2, R = [0, 7.2, 8.3, 9][rivals], ph = Math.random() * 9;
    const land = (x, y) => { const dx = x - mid, dy = y - mid, a = Math.atan2(dy, dx); return Math.hypot(dx, dy) < R + Math.sin(a * 3 + ph) * .8 + Math.sin(a * 5 + ph * 2) * .5; };
    let seats = [];
    for (let t = 0; t < 4000 && seats.length < want; t++) { const c = { x: rnd(N), y: rnd(N) }; if (land(c.x, c.y) && land(c.x + 1, c.y) && land(c.x - 1, c.y) && land(c.x, c.y + 1) && land(c.x, c.y - 1) && seats.every(o => gap(o, c) > 3.6)) seats.push(c); }
    if (seats.length < want - 1) return newGame({ rivals, level });
    const s = { v: 1, level, time: 0, over: null, tiles: [], lands: [], armies: [], id: 1, fx: [], goal: 0, stat: {}, cart: null, cartIn: 12, train: true, res: { wheat: 6, wood: 20, stone: 4, gold: 14 }, rivals: [] };
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const near = seats.map((c, i) => [gap(c, { x, y }), i]).sort((a, b) => a[0] - b[0])[0];
      s.tiles.push({ x, y, d: land(x, y) && near[0] < 4 ? near[1] : -1, g: 'grass', b: null, lv: 0, p: 0, v: rnd(4) });
    }
    s.lands = seats.map((c, i) => ({ x: c.x, y: c.y, name: '', own: -1, n: 0, lv: 1, castle: false, camp: false, seen: false, links: [], sieges: [], hurt: 0, tr: 0, coin: 0 }));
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
      if (home >= 0) Object.assign(l, { own: home, n: home ? { easy: 11, normal: 14, hard: 16 }[level] : 6, castle: true }); else { const far = Math.min(...homes.map(h => gap(l, s.lands[h]))); l.camp = far > 6 && Math.random() < .7; l.n = l.camp ? 12 + rnd(5) : 3 + rnd(3); }
    });
    const lawn = i => plots(i).filter(t => t.g === 'grass' && !t.b);
    homes.forEach(h => lawn(h).slice(0, 2).forEach((t, k) => Object.assign(t, { b: 'farm', lv: 1, p: k ? 6 : 9 })));
    s.rivals = homes.slice(1).map((h, k) => ({ p: k + 1, think: 3 + k, build: 8 + k * 3, out: false })); s.home = homes[0];
    look(s); return s;
  }

  const mine = (s, p) => s.lands.map((_, i) => i).filter(i => s.lands[i].own === p);
  const owner = (s, t) => t.d < 0 ? -1 : s.lands[t.d].own;
  const count = (s, p, b) => s.tiles.filter(t => t.b === b && owner(s, t) === p).length;
  const can = (s, c) => Object.entries(c).every(([k, n]) => s.res[k] >= n);
  const pay = (s, c, k = -1) => { for (const [g, n] of Object.entries(c)) s.res[g] += k * n; };
  const look = s => s.lands.forEach(l => { if (l.own === 0) { l.seen = true; for (const j of l.links) if (!s.lands[j].seen) { s.lands[j].seen = true; s.fx.push({ k: 'reveal', d: j }); } } });
  const up = (b, lv) => Object.fromEntries(Object.entries(B[b].cost).map(([k, n]) => [k, Math.ceil(n * (lv === 2 ? 2 : 4.5))]));
  const yieldOf = t => Math.round(B[t.b].n * [0, 1, 1.75, 3][t.lv]);
  const wall = (s, i) => 1 + .33 * sum(s.tiles.filter(t => t.d === i && t.b === 'tower').map(t => t.lv)) + (s.lands[i].castle ? .4 : 0) + (s.lands[i].lv - 1) * .1;
  const edge = (s, p) => p ? 1 + Math.min(.45, s.time / 2400) : 1 + .15 * Math.min(6, sum(s.tiles.filter(t => t.b === 'forge' && owner(s, t) === 0).map(t => t.lv)));
  const stat = (s, k, n = 1) => { s.stat[k] = (s.stat[k] || 0) + n; };

  /* ---------- things the player does ---------- */
  function gather(s, t, quiet) { if (!t.b || !B[t.b].make || t.p < B[t.b].time || owner(s, t) !== 0) return 0; const n = yieldOf(t), k = B[t.b].make; t.p = 0; s.res[k] += n; stat(s, k, n); s.fx.push({ k: 'gain', x: t.x, y: t.y, g: k, n, quiet }); return n; }
  function build(s, t, b) { if (owner(s, t) !== 0 || t.b || t.g !== B[b].on || !can(s, B[b].cost)) return false; pay(s, B[b].cost); Object.assign(t, { b, lv: 1, p: 0 }); s.fx.push({ k: 'built', x: t.x, y: t.y }); return true; }
  function upgrade(s, t) { if (owner(s, t) !== 0 || !t.b || t.lv > 2 || !can(s, up(t.b, t.lv + 1))) return false; pay(s, up(t.b, t.lv + 1)); t.lv++; s.fx.push({ k: 'built', x: t.x, y: t.y }); return true; }
  function raze(s, t) { if (owner(s, t) !== 0 || !t.b) return false; t.b = null; t.lv = t.p = 0; return true; }
  function raise(s, i) { const l = s.lands[i], n = SEAT[l.lv + 1]; if (l.own !== 0 || !n || !can(s, n.cost)) return false; pay(s, n.cost); l.lv++; stat(s, 'seats'); s.fx.push({ k: 'built', x: l.x, y: l.y }); return true; }
  function deal(s) { const c = s.cart; if (!c || !can(s, { [c.want]: c.n })) return false; s.res[c.want] -= c.n; s.res[c.give] += c.m; stat(s, 'trades'); s.fx.push({ k: 'gain', x: c.x, y: c.y, g: c.give, n: c.m }); s.cart = null; s.cartIn = 14; return true; }

  /* ---------- armies ---------- */
  function route(s, p, a, b) { // through your own lands, then one step out
    const from = { [a]: -1 }, q = [a]; while (q.length) { const i = q.shift(); if (i === b) { const r = []; for (let k = b; k !== -1; k = from[k]) r.unshift(k); return r; } if (i === a || s.lands[i].own === p) for (const j of s.lands[i].links) if (!(j in from)) { from[j] = i; q.push(j); } } return null;
  }
  function send(s, p, a, b, n) { const l = s.lands[a]; n = Math.min(Math.floor(n), Math.floor(l.n) - 1); if (a === b || l.own !== p || n < 1) return false; const r = route(s, p, a, b); if (!r) return false; l.n -= n; s.armies.push({ id: s.id++, p, n, r, leg: 0, t: 0 }); s.fx.push({ k: 'march', p, d: a }); return true; }
  function arrive(s, a) { const i = a.r[a.r.length - 1], l = s.lands[i]; if (l.own === a.p) { l.n += a.n; return; } const f = l.sieges.find(f => f.p === a.p); if (f) f.n += a.n; else l.sieges.push({ p: a.p, n: a.n }); if (l.own === 0) s.fx.push({ k: 'alarm', d: i, p: a.p }); }
  function capture(s, i, f) {
    const l = s.lands[i], old = l.own, castle = l.castle, camp = l.camp; l.own = f.p; l.n = Math.max(1, f.n); l.camp = false; l.sieges = l.sieges.filter(x => x !== f && x.p !== f.p); for (const t of s.tiles) if (t.d === i) t.p = 0;
    s.fx.push({ k: 'taken', d: i, p: f.p, old });
    if (f.p === 0) { stat(s, 'taken'); if (camp) { s.res.gold += 25; s.res.stone += 10; s.fx.push({ k: 'chest', d: i }); } }
    if (castle && old >= 0) { l.castle = false; if (f.p === 0) stat(s, 'castles'); if (old > 0) { s.rivals[old - 1].out = true; for (const j of mine(s, old)) { s.lands[j].own = -1; s.lands[j].n = Math.max(2, s.lands[j].n * .5); } s.armies = s.armies.filter(a => a.p !== old); s.fx.push({ k: 'fallen', p: old }); } }
    look(s);
    if (!mine(s, 0).length) s.over = 'lost'; else if (s.rivals.every(r => r.out)) s.over = 'won';
  }

  /* ---------- the clock ---------- */
  function step(s, dt) {
    if (s.over) return; s.time += dt;
    let kn = 0; const forge = edge(s, 0);
    for (const t of s.tiles) {
      const p = owner(s, t); if (!t.b || p !== 0) continue; const b = B[t.b], l = s.lands[t.d];
      if (b.make) { t.p = Math.min(b.time, t.p + dt); if (l.lv > 1 && t.p >= b.time) { gather(s, t, true); } }
      if (t.b === 'barracks' && s.train && l.n < SEAT[l.lv].cap && !l.sieges.length) { if (t.p > 0 || s.res.wheat >= 2) { if (!t.p) s.res.wheat -= 2; t.p += dt; if (t.p >= 5 / t.lv) { t.p = 0; l.n++; stat(s, 'knights'); s.fx.push({ k: 'knight', x: t.x, y: t.y, d: t.d }); } } }
    }
    for (const l of s.lands) if (l.own === 0 && l.castle && l.n < 10 && !l.sieges.length && (l.tr += dt) >= 9) { l.tr = 0; l.n++; } // the castle always finds a few volunteers
    for (const l of s.lands) if (l.own === 0) { l.coin += dt * l.lv; if (l.coin >= 14) { l.coin = 0; s.res.gold += 2; } }
    // trade carts
    const m = s.tiles.filter(t => t.b === 'market' && owner(s, t) === 0);
    if (s.cart) { s.cart.left -= dt; if (s.cart.left <= 0 || !m.some(t => t.x === s.cart.x && t.y === s.cart.y)) { s.cart = null; s.cartIn = 10; } }
    else if (m.length && (s.cartIn -= dt * (1 + .4 * (sum(m.map(t => t.lv)) - 1))) <= 0) { const t = pick(m), rate = { wheat: 1, wood: 1.1, stone: 1.6, gold: 1.4 }, give = pick(GOODS), want = pick(GOODS.filter(g => g !== give)), n = 6 + 2 * rnd(5); s.cart = { x: t.x, y: t.y, want, n, give, m: Math.round(n * rate[want] / rate[give] * (1.35 + .15 * t.lv)), left: 40 }; s.fx.push({ k: 'cart' }); }
    // marching
    for (const a of [...s.armies]) {
      const A = s.lands[a.r[a.leg]], C = s.lands[a.r[a.leg + 1]]; a.t += dt * 1.25 / gap(A, C);
      if (a.t >= 1) { a.leg++; a.t = 0; const l = s.lands[a.r[a.leg]]; if (a.leg === a.r.length - 1 || l.own !== a.p) { a.r.length = a.leg + 1; s.armies.splice(s.armies.indexOf(a), 1); arrive(s, a); } }
    }
    // battles: bigger armies wear the other side down faster
    s.lands.forEach((l, i) => {
      for (const f of [...l.sieges]) {
        if (!l.sieges.includes(f) || f.p === l.own) { l.sieges = l.sieges.filter(x => x !== f); if (f.p === l.own) l.n += f.n; continue; }
        const hit = f.n * .16 * edge(s, f.p) * dt + .25 * dt, back = l.n * .16 * wall(s, i) * (l.own > 0 ? edge(s, l.own) : 1) * dt + .25 * dt; l.n -= hit; f.n -= back;
        if (f.n < .5) { l.sieges = l.sieges.filter(x => x !== f); l.n = Math.max(1, l.n); s.fx.push({ k: 'held', d: i, p: l.own, by: f.p }); if (f.p === 0 || l.own === 0) stat(s, 'battles'); } else if (l.n < .5) capture(s, i, f);
      }
    });
    if (s.over) return;
    for (const r of s.rivals) if (!r.out) rival(s, r, dt);
    const g = GOALS[s.goal]; if (g && progress(s, g) >= g.n) { pay(s, g.gift, 1); s.goal++; s.fx.push({ k: 'goal', gift: g.gift }); }
  }
  const progress = (s, g) => g.b ? count(s, 0, g.b) : g.k === 'lands' ? mine(s, 0).length : s.stat[g.k] || 0;

  function rival(s, r, dt) {
    const L = LEVEL[s.level], p = r.p, own = mine(s, p), T = s.tiles, foe = i => s.lands[i].links.filter(j => s.lands[j].own !== p);
    for (const i of own) {
      const l = s.lands[i], b = T.filter(t => t.d === i && t.b), bar = sum(b.filter(t => t.b === 'barracks').map(t => t.lv)); if (l.sieges.length) continue;
      l.tr += dt * L.grow * (.045 + .075 * bar + .008 * b.length); if (l.tr >= 1) { l.tr = 0; if (l.n < SEAT[l.lv].cap) l.n++; }
    }
    if ((r.build -= dt * L.grow) <= 0) {
      r.build = 13; const free = T.filter(t => owner(s, t) === p && !t.b && t.g !== 'seat' && t.g !== 'lawn'), raisable = own.filter(i => s.lands[i].lv < 3 && T.filter(t => t.d === i && t.b).length > 3 * s.lands[i].lv);
      if (raisable.length && Math.random() < .3) s.lands[pick(raisable)].lv++;
      else if (free.length) { const t = pick(free), have = count(s, p, 'barracks'); t.b = t.g === 'forest' ? 'lumber' : t.g === 'rock' ? 'quarry' : (!have || have < own.length * 1.3 && Math.random() < .55) ? 'barracks' : pick(['farm', 'farm', 'cottage', 'cottage', 'tower', 'market']); t.lv = 1; t.p = 0; }
      else { const t = pick(T.filter(t => owner(s, t) === p && t.b && t.lv < 3)); if (t) t.lv++; }
    }
    if ((r.think -= dt) > 0) return; r.think = 3.5 + Math.random() * 2;
    let best = null;
    for (const i of own) {
      const l = s.lands[i], n = Math.floor(l.n); if (l.sieges.length) continue; const front = foe(i);
      if (!front.length) { if (n > 4) { const to = own.filter(j => foe(j).length).sort((a, b) => s.lands[a].n - s.lands[b].n)[0]; if (to !== undefined) send(s, p, i, to, n - 2); } continue; }
      const danger = Math.max(0, ...front.map(j => s.lands[j].own >= 0 ? s.lands[j].n : 0)), spare = n - Math.ceil(l.castle ? 9 + danger * .35 : 1 + danger * .15);
      for (const j of front) { const e = s.lands[j]; if (e.own === 0 && s.time < L.calm) continue; const need = (e.n + (e.own >= 0 ? 2 : 0)) * Math.sqrt(wall(s, j)) * L.nerve + 1; if (spare < need) continue; const v = 10 + spare - need + (e.castle ? 12 : 0) + (e.own < 0 ? 5 : 0) - s.armies.filter(a => a.p === p && a.r[a.r.length - 1] === j).length * 20 - e.sieges.filter(f => f.p === p).length * 20; if (v > 0 && (!best || v > best.v)) best = { v, i, j, n: spare }; }
    }
    if (best) send(s, p, best.i, best.j, best.n);
  }
  return { N, GOODS, REALMS, B, SEAT, LEVEL, GOALS, newGame, tile, mine, owner, count, can, up, yieldOf, wall, edge, gather, build, upgrade, raze, raise, deal, route, send, step, progress, gap };
})();
if (typeof module !== 'undefined') module.exports = K;
