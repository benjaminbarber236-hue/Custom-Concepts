/* Nightfall Keep: all the rules, with no page code, so whole games can be played in Node. Positions are in tiles; time is in seconds. */
const G = (() => {
  const WATER = 0, GRASS = 1, FOREST = 2, ROCK = 3, HILL = 4, GOLD = 5, SOIL = 6, BRIDGE = 7;
  const SIZES = { small: { name: 'Small', n: 19, nights: 8, beaches: 2 }, medium: { name: 'Medium', n: 23, nights: 10, beaches: 3 }, large: { name: 'Large', n: 27, nights: 12, beaches: 4 } };
  const LEVEL = { easy: { name: 'Easy', k: .78 }, normal: { name: 'Normal', k: 1 }, hard: { name: 'Hard', k: 1.5 } };
  // soldiers
  const UNITS = {
    k: { name: 'Knights', cost: 15, hp: 75, dmg: 9, cd: 1, spd: 1.5, range: .95, guard: 2.6, d: 'Tough. They hold the line.', x: 'Shield' },
    a: { name: 'Archers', cost: 15, hp: 30, dmg: 8, cd: 1.1, spd: 1.5, range: 3.6, d: 'Shoot from afar. Hit flyers.', x: 'Range' },
    r: { name: 'Riders', cost: 25, hp: 60, dmg: 15, cd: .9, spd: 3.2, range: .95, guard: 4.5, d: 'Fast. Send them anywhere.', x: 'Speed' },
    c: { name: 'Catapults', cost: 35, hp: 40, dmg: 26, cd: 3, spd: .9, range: 5.5, splash: 1.15, d: 'Smash groups from far away.', x: 'Range' },
    p: { name: 'Aurelia', cost: 0, hero: 1, hp: 130, dmg: 15, cd: .8, spd: 2.2, range: 3.8, d: 'Your hero. Her magic hits everything.' },
  };
  // battle points: every soldier has strength, defense and one thing of its own
  const PERKS = { base: { farm: 'Farms', wall: 'Walls', coin: 'Start gold' } };
  for (const u in UNITS) if (!UNITS[u].hero) PERKS[u] = { str: 'Strength', def: 'Defense', x: UNITS[u].x };
  // what each soldier carries: the first is the standard kit, the second trades something for something else
  const GEAR = {
    k: { sword: { name: 'Sword', d: 'Good shield. Steady.' }, axe: { name: 'Axe', d: 'Hits harder and two at once. No shield.', hp: .84, dmg: 1.22, sweep: 1 } },
    a: { bow: { name: 'Bow', d: 'Quick shots, long reach.' }, cross: { name: 'Crossbow', d: 'Slow, heavy bolts go through armor.', cd: 1.9, dmg: 1.95, range: .88, pierce: 1 } },
    r: { lance: { name: 'Lance', d: 'Big first hit when charging.', lance: 2.2 }, sabre: { name: 'Sword', d: 'Faster strikes in a long fight.', cd: .8 } },
    c: { stone: { name: 'Stones', d: 'Smash groups.' }, pots: { name: 'Fire pots', d: 'Weaker hit, but monsters keep burning.', dmg: .62, burn: 4 } },
    p: { star: { name: 'Stars', d: 'Strong magic.' }, frost: { name: 'Frost', d: 'Slows what she hits.', dmg: .95, chill: 2.2 }, heal: { name: 'Healing', d: 'Heals soldiers near her.', dmg: .7, heal: 3.2 } },
  };
  const FORMS = {
    bow: [{ name: 'Giant crossbow', d: 'Very far, very strong, slow.', dmg: 2.7, cd: 2.4, range: 1.5, pierce: 1 }, { name: 'Fire arrows', d: 'Its arrows burn.', dmg: .85, burn: 3 }],
    rock: [{ name: 'Huge boulders', d: 'Hits a wider area.', dmg: 1.15, splash: 1.45 }, { name: 'Quick stones', d: 'Throws twice as fast.', dmg: .58, cd: .45 }],
    ice: [{ name: 'Deep freeze', d: 'Slows even more.', slow: .72, range: .4 }, { name: 'Lightning', d: 'Slows less, but strikes monsters.', slow: 1.35, dmg: 15, cd: 1.3 }],
  };
  const BUILD = {
    farm: { name: 'Farm', cost: 30, hp: 70, d: 'Gold every morning. Double on dark soil.' },
    mine: { name: 'Mine', cost: 45, hp: 110, on: GOLD, d: 'Lots of gold. Only on gold rocks.' },
    house: { name: 'House', cost: 30, hp: 90, d: 'Room for 5 more soldiers.' },
    wall: { name: 'Wall', cost: 5, hp: 150, d: 'Drag to draw. Monsters go around.' },
    bow: { name: 'Bow tower', cost: 40, hp: 160, dmg: 8, cd: .8, range: 3.5, d: 'Quick arrows. Hits flyers.' },
    rock: { name: 'Rock tower', cost: 65, hp: 180, dmg: 20, cd: 2.5, range: 4.3, splash: 1.1, d: 'Smashes groups on the ground.' },
    ice: { name: 'Ice tower', cost: 45, hp: 150, range: 2.8, d: 'Slows all monsters nearby.' },
  };
  const FOES = {
    goblin: { name: 'Goblins', hp: 26, dmg: 5, cd: 1, spd: .95, w: 1, d: 'Weak, but many.' },
    wolf: { name: 'Wolves', hp: 24, dmg: 6, cd: .8, spd: 2, w: 1.5, aim: 'farm', d: 'Fast. They hunt farms and mines.' },
    sling: { name: 'Slingers', hp: 24, dmg: 6, cd: 1.4, spd: .85, w: 1.8, range: 3, d: 'Throw stones from afar.' },
    shell: { name: 'Shields', hp: 48, dmg: 6, cd: 1.1, spd: .8, w: 2.4, armor: .35, d: 'Arrows bounce off. Use rocks or knights.' },
    bomber: { name: 'Bombers', hp: 32, dmg: 100, cd: .4, spd: 1.1, w: 2.4, aim: 'wall', d: 'Blow up walls. Stop them early.' },
    bat: { name: 'Bats', hp: 20, dmg: 5, cd: 1, spd: 1.4, w: 1.7, fly: 1, d: 'Fly over walls. Only arrows hit them.' },
    ogre: { name: 'Ogres', hp: 170, dmg: 22, cd: 1.7, spd: .6, w: 7, aim: 'wall', d: 'Huge. They smash through walls.' },
    troll: { name: 'Troll King', hp: 900, dmg: 45, cd: 2, spd: .5, w: 0, aim: 'wall', boss: 1, d: 'Boss! He breaks everything.' },
    dragon: { name: 'Dragon', hp: 700, dmg: 26, cd: 1.5, spd: .8, w: 0, fly: 1, range: 1.8, splash: 1, boss: 1, d: 'Boss! It flies. Bring archers.' },
  };
  const BOONS = {
    flame: ['Fire arrows', 'All your arrows burn'], thorn: ['Spiked walls', 'Walls hurt monsters that hit them'], harvest: ['Rich harvest', 'Farms and mines give half more'], mason: ['Night builders', 'Broken buildings return each morning'],
    storm: ['Firestorm', 'Your fire rain is bigger and ready sooner'], brave: ['Brave hearts', 'Half of your fallen return each morning'], eagle: ['Eagle eyes', 'Archers and bow towers reach farther'], bounty: ['Treasure hunters', 'Monsters drop double gold'],
  };
  const rnd = n => Math.floor(Math.random() * n), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), hyp = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const open = t => t !== WATER && t !== FOREST && t !== ROCK, D8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

  /* ---------- the island ---------- */
  function island(n, beaches) {
    const c = n >> 1, t = Array(n * n).fill(WATER), I = (x, y) => y * n + x, far = (x, y) => Math.hypot(x - c, y - c), ph = Math.random() * 7, ph2 = Math.random() * 7, inb = (x, y) => x > 0 && y > 0 && x < n - 1 && y < n - 1;
    for (let y = 1; y < n - 1; y++) for (let x = 1; x < n - 1; x++) { const a = Math.atan2(y - c, x - c), r = c * (.88 + .07 * Math.sin(a * 3 + ph) + .05 * Math.sin(a * 5 + ph2)); if (far(x, y) < r) t[I(x, y)] = GRASS; }
    const shape = ['river', 'lakes', 'pass'][rnd(3)], blob = (x, y, r, k, keep = 3.2) => { for (let j = -3; j < 4; j++) for (let i = -3; i < 4; i++) if (inb(x + i, y + j) && t[I(x + i, y + j)] === GRASS && far(x + i, y + j) > keep && Math.hypot(i, j) < r - Math.random() * .7) t[I(x + i, y + j)] = k; };
    const a0 = Math.random() * 7;
    if (shape === 'river') { // a river across the island, with two or three bridges
      const off = 4.2 + Math.random(), cells = []; for (let q = -n; q <= n; q += .25) { const w = off + Math.sin(q * .5 + ph) * .9, x = Math.round(c + Math.cos(a0) * w - Math.sin(a0) * q), y = Math.round(c + Math.sin(a0) * w + Math.cos(a0) * q); if (inb(x, y)) for (const [i, j] of [[0, 0], [1, 0]]) if (inb(x + i, y + j) && t[I(x + i, y + j)] !== WATER) { t[I(x + i, y + j)] = WATER; cells.push([x, y, q]); } }
      for (const q0 of [-3 - rnd(3), 3 + rnd(3)]) { const b = cells.reduce((m, z) => Math.abs(z[2] - q0) < Math.abs(m[2] - q0) ? z : m, cells[0]); if (b) for (let j = -3; j < 4; j++) { const x = Math.round(b[0] + Math.cos(a0) * j), y = Math.round(b[1] + Math.sin(a0) * j); for (const [i, k] of [[0, 0], Math.abs(Math.cos(a0)) > .7 ? [0, 1] : [1, 0]]) if (cells.some(z => z[0] === x + i && z[1] === y + k)) t[I(x + i, y + k)] = BRIDGE; } }
    } else if (shape === 'lakes') for (let k = 0; k < 3; k++) { const a = a0 + k * 2.1, r = 5 + rnd(2); blob(Math.round(c + Math.cos(a) * r), Math.round(c + Math.sin(a) * r), 2.5, WATER); }
    else for (let k = 0; k < 40; k++) { const a = a0 + k / 40 * 6.28; if (k % 13 > 2) { const r = 5.6 + Math.sin(k * .7) * .4, x = Math.round(c + Math.cos(a) * r), y = Math.round(c + Math.sin(a) * r); if (t[I(x, y)] === GRASS) t[I(x, y)] = ROCK; } } // a ring of mountains with three gaps
    const any = (k, lo, hi, cnt) => { for (let q = 0, m = 0; m < cnt && q < 600; q++) { const x = 1 + rnd(n - 2), y = 1 + rnd(n - 2), d = far(x, y); if (t[I(x, y)] === GRASS && d >= lo && d <= hi) { t[I(x, y)] = k; m++; } } };
    any(SOIL, 2.4, 5.5, 5 + (n >> 3)); any(HILL, 2.6, 6, 5 + (n >> 3)); any(GOLD, 5.2, c * .8, 3 + (n > 20) + (n > 24));
    for (let k = 0; k < n / 2; k++) { const a = Math.random() * 7, r = 4.5 + Math.random() * (c - 6); blob(Math.round(c + Math.cos(a) * r), Math.round(c + Math.sin(a) * r), 1.2 + Math.random() * .8, Math.random() < .75 ? FOREST : ROCK, 3.6); }
    const B = [], b0 = Math.random() * 7; for (let k = 0; k < beaches; k++) { const a = b0 + k * 6.283 / beaches + (Math.random() - .5) * .5; let last = null; for (let r = 2; r < n; r += .25) { const x = Math.round(c + Math.cos(a) * r), y = Math.round(c + Math.sin(a) * r); if (!inb(x, y)) break; if (t[I(x, y)] === GRASS) last = [x, y]; } if (!last) return null; for (const [i, j] of [[0, 0], ...D8]) { const z = I(last[0] + i, last[1] + j); if (t[z] === FOREST || t[z] === ROCK) t[z] = GRASS; } B.push({ x: last[0], y: last[1], a }); }
    return { t, B, shape };
  }

  /* ---------- finding the way ---------- */
  const inCastle = (s, x, y) => Math.abs(x - s.c) < 2 && Math.abs(y - s.c) < 2;
  function field(s, goals, wallK, own) { // cheapest way from every tile to the goals; buildings cost what it takes to break them
    const n = s.n, D = new Float64Array(n * n).fill(1e9), H = [], push = (d, i) => { let k = H.length; H.push([d, i]); while (k) { const p = (k - 1) >> 1; if (H[p][0] <= d) break; H[k] = H[p]; k = p; } H[k] = [d, i]; }, pop = () => { const top = H[0], e = H.pop(); if (H.length) { let k = 0; for (;;) { let m = 2 * k + 1; if (m >= H.length) break; if (m + 1 < H.length && H[m + 1][0] < H[m][0]) m++; if (H[m][0] >= e[0]) break; H[k] = H[m]; k = m; } H[k] = e; } return top; };
    for (const g of goals) { D[g] = 0; push(0, g); }
    while (H.length) { const [d, i] = pop(); if (d > D[i]) continue; const x = i % n, y = (i - x) / n, b = s.b[i], step = own ? 0 : b ? b.hp / 38 * wallK : 0; // paying for this tile when leaving it towards the start
      for (const [a, c] of D8) { const X = x + a, Y = y + c, j = Y * n + X; if (X < 0 || Y < 0 || X >= n || Y >= n || !open(s.t[j])) continue; if (a && c && (!open(s.t[y * n + X]) || !open(s.t[Y * n + x]) || !own && (s.b[y * n + X] || s.b[Y * n + x]))) continue; const v = d + step + (a && c ? 1.414 : 1); if (v < D[j] - 1e-9) { D[j] = v; push(v, j); } } }
    return D;
  }
  const memo = new WeakMap(), M = s => { let m = memo.get(s); if (!m) memo.set(s, m = { F: {} }); return m; }, stale = s => { M(s).F = {}; };
  const castleTiles = s => { const o = []; for (let y = -1; y < 2; y++) for (let x = -1; x < 2; x++) o.push((s.c + y) * s.n + s.c + x); return o; };
  function toward(s, aim) { const F = M(s).F; if (F[aim]) return F[aim]; let g = castleTiles(s); if (aim === 'farm') { const f = Object.keys(s.b).filter(i => s.b[i].k === 'farm' || s.b[i].k === 'mine').map(Number); if (f.length) g = f; } return F[aim] = field(s, g, aim === 'wall' ? .2 : 1); }
  const post = (s, u) => { const F = M(s).F, p = s.sq[u], key = 'sq' + u + p.x + ',' + p.y; return F[key] ||= field(s, [Math.round(p.y) * s.n + Math.round(p.x)], 0, true); };
  function next(s, D, x, y) { // the neighbouring tile that is closest to the goal
    const n = s.n; let b = null, v = D[y * n + x]; for (const [a, c] of D8) { const X = x + a, Y = y + c; if (X < 0 || Y < 0 || X >= n || Y >= n) continue; if (a && c && (!open(s.t[y * n + X]) || !open(s.t[Y * n + x]))) continue; const d = D[Y * n + X]; if (d < v - 1e-9) { v = d; b = [X, Y]; } } return b;
  }
  function route(s, B, aim = 'castle') { const D = toward(s, aim), out = [[B.x, B.y]]; let p = [B.x, B.y]; for (let k = 0; k < 200; k++) { if (inCastle(s, ...p)) break; const q = way(s, D, ...p); if (!q) break; out.push(q); p = q; } return out; }
  // enemies weigh the price of a building when they step onto it, and do not squeeze past its corners
  function way(s, D, x, y) { const n = s.n; let b = null, v = 1e9; for (const [a, c] of D8) { const X = x + a, Y = y + c, j = Y * n + X; if (X < 0 || Y < 0 || X >= n || Y >= n || D[j] >= 1e9) continue; if (a && c && (!open(s.t[y * n + X]) || !open(s.t[Y * n + x]) || s.b[y * n + X] || s.b[Y * n + x])) continue; const B = s.b[j], d = D[j] + (a && c ? 1.414 : 1) + (B ? B.hp / 38 * (D.k || 1) : 0); if (d < v) { v = d; b = [X, Y]; } } return D[y * n + x] < 1e-9 ? null : b; }

  /* ---------- a new game ---------- */
  const LIKE = 'a.x k.def base.farm c.x a.str k.def a.x k.str c.str base.farm a.str c.x r.str base.wall base.coin r.x k.x c.str a.def base.farm'.split(' ');
  function preset(points) { const o = {}; for (const u in PERKS) o[u] = Object.fromEntries(Object.keys(PERKS[u]).map(k => [k, 0])); for (const q of LIKE.slice(0, points)) { const [u, k] = q.split('.'); o[u][k]++; } return o; }
  const spent = P => Object.values(P).reduce((a, o) => a + Object.values(o).reduce((x, y) => x + y, 0), 0);
  function newGame(o = {}) {
    const size = SIZES[o.size] ? o.size : 'small', Z = SIZES[size], n = Z.n; let m, s, tries = 0;
    do { m = island(n, Z.beaches); if (!m) continue; s = { v: 1, size, level: LEVEL[o.level] ? o.level : 'normal', n, c: n >> 1, t: m.t, shape: m.shape, beaches: m.B, nights: Z.nights, night: 1, phase: 'day', gold: 0, castle: 600, b: {}, perks: JSON.parse(JSON.stringify(o.perks || preset(o.points || 15))), points: o.points || 15, gear: { ...o.gear }, boons: [], offer: null, sq: {}, men: [], foes: [], shots: [], fx: [], id: 1, fire: 0, horn: 0, horned: 0, over: null, stat: { kills: 0, built: 0, trained: 0, lost: 0 } }; if (m.B.every(b => toward(s, 'castle')[b.y * n + b.x] < 1e9 && Math.hypot(b.x - s.c, b.y - s.c) > 5)) break; s = null; } while (++tries < 200);
    s.gold = 140 + 30 * p(s, 'base', 'coin'); for (const [u, a, b] of [['k', -2, 2], ['a', 0, 2.6], ['r', 2, 2], ['c', 2.6, 0], ['p', -.6, 2.2]]) s.sq[u] = spot(s, s.c + a, s.c + b);
    for (let i = 0; i < 3; i++) enlist(s, 'k'); for (let i = 0; i < 2; i++) enlist(s, 'a'); enlist(s, 'p'); s.wave = plan(s); return s;
  }
  const p = (s, u, k) => s.perks[u]?.[k] || 0, has = (s, b) => s.boons.includes(b);
  function spot(s, x, y) { let b = null, v = 1e9; for (let i = 0; i < s.t.length; i++) if (open(s.t[i])) { const X = i % s.n, Y = (i - X) / s.n, d = Math.hypot(X - x, Y - y); if (d < v && !inCastle(s, X, Y)) { v = d; b = { x: X, y: Y }; } } return b; }
  const gear = (s, u) => GEAR[u][s.gear?.[u]] || Object.values(GEAR[u])[0];
  function stats(s, u) { const U = UNITS[u], W = gear(s, u), x = p(s, u, 'x'), h = U.hero ? 1 + .07 * (s.night - 1) : 1; return { W, hp: U.hp * h * (W.hp || 1) * (1 + .25 * p(s, u, 'def')), dmg: U.dmg * h * (W.dmg || 1) * (1 + .22 * p(s, u, 'str')), cd: U.cd * (W.cd || 1), spd: U.spd * (u === 'r' ? 1 + .2 * x : 1), charge: u === 'r' ? 1 + .12 * x : 1, range: U.range * (W.range || 1) + (u === 'a' ? .6 * x + (has(s, 'eagle') ? .8 : 0) : u === 'c' ? .9 * x : 0), guard: U.guard, splash: U.splash, block: u === 'k' ? .25 * x * (W.sweep ? .5 : 1) : 0 }; }
  const cap = s => 10 + Object.values(s.b).reduce((a, b) => a + (b.k === 'house' ? 5 * b.lv : 0), 0);
  const crowd = s => s.men.filter(m => m.u !== 'p').length;
  function enlist(s, u) { s.men.push({ id: s.id++, u, x: s.c + (Math.random() - .5) * 1.5, y: s.c + 1.6 + Math.random() * .5, hp: stats(s, u).hp, cd: Math.random() * .5 }); }
  function train(s, u) { if (s.over || UNITS[u].hero || s.gold < UNITS[u].cost || crowd(s) >= cap(s)) return false; s.gold -= UNITS[u].cost; enlist(s, u); s.stat.trained++; return true; }
  const order = (s, u, x, y) => { s.sq[u] = spot(s, clamp(x, 0, s.n - 1), clamp(y, 0, s.n - 1)); s.men.forEach(m => { if (m.u === u) m.aim = 0; }); };

  /* ---------- building ---------- */
  const maxHp = (s, b) => BUILD[b.k].hp * (b.k === 'wall' ? [1, 2.2, 4.4][b.lv - 1] * (1 + .25 * p(s, 'base', 'wall')) : [1, 1.6, 2.4][b.lv - 1]);
  const near = (s, i) => { const x = i % s.n, y = (i - x) / s.n; return s.beaches.some(b => Math.hypot(b.x - x, b.y - y) < 2.3); };
  const fits = (s, k, i) => { const x = i % s.n, y = (i - x) / s.n, t = s.t[i]; return s.phase === 'day' && !s.b[i] && open(t) && t !== BRIDGE && !inCastle(s, x, y) && !near(s, i) && (k === 'mine' ? t === GOLD : t !== GOLD); };
  const can = (s, k, i) => fits(s, k, i) && s.gold >= BUILD[k].cost;
  function build(s, k, i) { if (!can(s, k, i)) return false; s.gold -= BUILD[k].cost; const b = s.b[i] = { k, lv: 1, cd: 0, fresh: 1 }; b.hp = maxHp(s, b); s.stat.built++; stale(s); return true; }
  const upCost = b => b.lv > 2 ? 0 : Math.round(BUILD[b.k].cost * (b.k === 'wall' ? [1.6, 3][b.lv - 1] : [1.3, 2.2][b.lv - 1]));
  function upgrade(s, i, form) { const b = s.b[i], c = b && upCost(b); if (!c || s.gold < c || s.phase !== 'day') return false; if (b.lv === 2 && FORMS[b.k] && form !== undefined) b.f = form ? 1 : 0; s.gold -= c; b.lv++; b.hp = maxHp(s, b); stale(s); return true; }
  const refund = b => { let c = BUILD[b.k].cost; for (let l = 1; l < b.lv; l++) c += upCost({ k: b.k, lv: l }); return b.fresh === undefined ? Math.floor(c * .6) : c; };
  function remove(s, i) { const b = s.b[i]; if (!b || s.phase !== 'day') return false; s.gold += refund(b); delete s.b[i]; stale(s); return true; }
  const pays = (s, i) => { const b = s.b[i], g = has(s, 'harvest') ? 1.5 : 1, l = [1, 1.8, 2.9][b.lv - 1]; return Math.round((b.k === 'farm' ? (7 + p(s, 'base', 'farm')) * (s.t[i] === SOIL ? 2 : 1) : b.k === 'mine' ? 20 : 0) * l * g); };
  const income = s => 25 + Object.keys(s.b).reduce((a, i) => a + pays(s, i), 0);
  const gun = (s, i) => { const b = s.b[i], B = BUILD[b.k], F = b.lv > 2 && FORMS[b.k]?.[b.f] || {}, hill = s.t[i] === HILL ? 1 : 0, zap = b.k === 'ice' && F.dmg; return { dmg: zap ? F.dmg * grow(s) : (B.dmg || 0) * [1, 1.8, 3][b.lv - 1] * (F.dmg || 1), cd: zap ? F.cd : B.cd * (F.cd || 1), range: B.range + hill + (F.range || 0) + (b.k === 'ice' ? .4 * (b.lv - 1) : 0) + (b.k === 'bow' && has(s, 'eagle') ? .8 : 0), splash: B.splash * (F.splash || 1), slow: [.55, .45, .35][b.lv - 1] * (F.slow || 1), pierce: F.pierce, burn: F.burn, zap }; };

  /* ---------- the monsters ---------- */
  const DEBUT = { goblin: 1, wolf: 2, sling: 3, shell: 4, bomber: 5, bat: 4, ogre: 6 };
  const sides = (s, n) => Math.min(s.beaches.length, n < 3 ? 1 : n < 6 ? 2 : n < 9 ? 3 : 4);
  function plan(s) { // who lands where tonight: known in advance, so you can get ready
    const N = s.night, k = LEVEL[s.level].k * (1 + (s.points - 15) * .012), money = (7 + 6.6 * N + 1.45 * N * N) * k, S = sides(s, N), start = N < 3 ? 0 : rnd(s.beaches.length), list = [], boss = N === s.nights || N % 5 === 0 ? (N % 10 === 0 || N === s.nights && N % 5 ? 'dragon' : 'troll') : null;
    for (let q = 0; q < S; q++) { const g = { at: (start + q) % s.beaches.length, u: {} }; let left = money / S * (boss ? .75 : 1); const all = Object.keys(DEBUT).filter(f => DEBUT[f] <= N), fresh = all.filter(f => DEBUT[f] === N && f !== 'goblin'), pick = fresh.length && q < fresh.length ? [fresh[q]] : [all[rnd(all.length)]]; if (N > 3) pick.push(all[rnd(all.length)]); pick.push('goblin');
      [...new Set(pick)].forEach((f, i, A) => { const n = Math.max(1, Math.round(left / (A.length - i) / FOES[f].w)); g.u[f] = n; left = Math.max(0, left - n * FOES[f].w); }); if (boss && q === 0) g.u[boss] = 1; list.push(g); }
    return list;
  }
  const grow = s => 1 + .055 * (s.night - 1) + (s.night > s.nights ? .1 * (s.night - s.nights) : 0);
  function begin(s) { // night falls
    s.phase = 'night'; s.clock = 0; s.queue = []; s.fire = 0; s.horn = 0; s.horned = 0; s.hurt = 0; s.fallen = {}; s.ruins = []; s.shots = []; for (const i in s.b) { delete s.b[i].fresh; s.b[i].cd = Math.random(); }
    s.wave.forEach((g, q) => { const all = Object.entries(g.u).flatMap(([f, n]) => Array(n).fill(f)); all.sort((a, b) => (FOES[a].boss || 0) - (FOES[b].boss || 0) || Math.random() - .5); const gap = Math.min(1.5, 26 / all.length); all.forEach((f, i) => s.queue.push([q * 7 + 1 + i * gap + (FOES[f].boss ? 3 : 0), f, g.at])); }); s.queue.sort((a, b) => a[0] - b[0]); s.total = s.queue.length; stale(s);
  }
  const boom = (s, k, x, y, o = {}) => { s.fx.push({ k, x, y, ...o }); if (s.fx.length > 200) s.fx.splice(0, 80); };
  function hit(s, f, d, kind, o = {}) { if (f.hp <= 0) return; if (o.burn) f.burn = Math.max(f.burn || 0, o.burn); if (o.chill) f.chill = o.chill; if (kind === 'arrow') { if (!o.pierce) d *= FOES[f.f].armor || 1; if (has(s, 'flame')) f.burn = 3; } f.hp -= d; f.flash = .12; if (f.hp <= 0) { const w = FOES[f.f].boss ? 40 : Math.max(1, Math.round(FOES[f.f].w * .8)), g = w * (has(s, 'bounty') ? 2 : 1); s.gold += g; s.stat.kills++; boom(s, 'die', f.x, f.y, { f: f.f, g }); } }
  function hurtMan(s, m, d, far) { m.hp -= d * (far ? 1 - stats(s, m.u).block : 1); m.flash = .12; if (m.hp <= 0) { if (m.u !== 'p') { s.stat.lost++; s.fallen[m.u] = (s.fallen[m.u] || 0) + 1; } boom(s, 'fall', m.x, m.y, { u: m.u }); } }
  function hurtB(s, i, d, by) { const b = s.b[i]; if (!b) return; b.hp -= d; b.flash = .12; if (by && b.k === 'wall' && has(s, 'thorn')) hit(s, by, 9 * b.lv, 'thorn'); if (b.hp <= 0) { boom(s, 'crash', i % s.n, Math.floor(i / s.n), { b: b.k }); s.ruins.push([+i, b.k, b.lv, b.f]); delete s.b[i]; stale(s); } }
  const hurtC = (s, d) => { s.castle -= d; s.hurt = 1; if (s.castle <= 0 && !s.over) { s.castle = 0; s.over = 'lost'; boom(s, 'crash', s.c, s.c, { b: 'castle' }); } };
  const area = (s, x, y, r, d, kind, o) => { for (const f of s.foes) if ((kind === 'fire' || !FOES[f.f].fly) && Math.hypot(f.x - x, f.y - y) < r) hit(s, f, d, kind, o); };
  function shoot(s, a, k, d, to, splash, kind, o) { const T = hyp(a, to) / (k === 'arrow' || k === 'magic' ? 9 : 5); s.shots.push({ k, x: a.x, y: a.y, h: a.h || 0, tx: to.x, ty: to.y, t: 0, T: Math.max(.1, T), d, to: to.id, splash, kind, o }); }
  function fire(s, x, y) { if (s.phase !== 'night' || s.fire > 0) return false; const big = has(s, 'storm'); s.fire = big ? 15 : 24; s.rain = { x, y, t: .7, r: big ? 2.3 : 1.7 }; boom(s, 'rain', x, y, { r: s.rain.r }); return true; }
  function horn(s) { if (s.phase !== 'night' || s.horn > 0) return false; s.horn = 40; s.horned = 7; boom(s, 'horn', s.c, s.c); return true; }

  /* ---------- one small step of the night ---------- */
  const okay = (s, x, y) => open(s.t[Math.round(y) * s.n + Math.round(x)] ?? WATER);
  function walk(s, m, tx, ty, d) { const a = tx - m.x, b = ty - m.y, l = Math.hypot(a, b); if (l < 1e-6) return; const k = Math.min(1, d / l), X = m.x + a * k, Y = m.y + b * k; m.dir = a - b >= 0 ? 1 : -1; if (okay(s, X, Y)) { m.x = X; m.y = Y; } else if (okay(s, X, m.y)) m.x = X; else if (okay(s, m.x, Y)) m.y = Y; m.go = .2; }
  function step(s, dt) {
    if (s.over) return;
    const night = s.phase === 'night'; for (const m of s.men) { m.go = Math.max(0, (m.go || 0) - dt); m.flash = Math.max(0, (m.flash || 0) - dt); }
    if (night) {
      s.clock += dt; s.fire = Math.max(0, s.fire - dt); s.horn = Math.max(0, s.horn - dt); s.horned = Math.max(0, s.horned - dt); s.hurt = Math.max(0, s.hurt - dt);
      while (s.queue.length && s.queue[0][0] <= s.clock) { const [, f, at] = s.queue.shift(), B = s.beaches[at], h = FOES[f].hp * grow(s) * (FOES[f].boss ? .55 + s.night * .09 : 1); s.foes.push({ id: s.id++, f, x: B.x + (Math.random() - .5), y: B.y + (Math.random() - .5), hp: h, max: h, cd: .5, at }); if (FOES[f].boss) boom(s, 'boss', B.x, B.y, { f }); }
      if (s.rain && (s.rain.t -= dt) <= 0) { area(s, s.rain.x, s.rain.y, s.rain.r, 45 + 9 * s.night, 'fire'); boom(s, 'blast', s.rain.x, s.rain.y, { r: s.rain.r }); s.rain = null; }
      // towers
      for (const i in s.b) { const b = s.b[i]; b.flash = Math.max(0, (b.flash || 0) - dt); if (!BUILD[b.k].range) continue; const g = gun(s, i), x = i % s.n, y = (i - x) / s.n; if (b.k === 'ice') { for (const f of s.foes) if (Math.hypot(f.x - x, f.y - y) < g.range) f.slow = Math.min(f.slow || 1, FOES[f.f].boss ? (1 + g.slow) / 2 : g.slow); if (g.zap && (b.cd -= dt) <= 0) { b.cd = g.cd; let left = 3; for (const f of s.foes) if (left && Math.hypot(f.x - x, f.y - y) < g.range) { left--; boom(s, 'zap', x, y, { tx: f.x, ty: f.y }); hit(s, f, g.dmg, 'zap'); } } continue; }
        if ((b.cd -= dt) > 0) continue; let T = null, v = 1e9; for (const f of s.foes) { if (b.k === 'rock' && FOES[f.f].fly) continue; const d = Math.hypot(f.x - x, f.y - y); if (d < g.range) { const w = b.k === 'bow' && FOES[f.f].armor ? d + 3 : FOES[f.f].fly ? d - 2 : d; if (w < v) { v = w; T = f; } } } if (T) { b.cd = g.cd; shoot(s, { x, y, h: 34 }, b.k === 'bow' ? 'arrow' : 'rock', g.dmg, T, g.splash, b.k === 'bow' ? 'arrow' : 'rock', { pierce: g.pierce, burn: g.burn, big: g.pierce || g.splash > 1.3 }); } else b.cd = .15; }
    }
    // soldiers
    const S = {}, count = {}; for (const u in UNITS) S[u] = stats(s, u);
    for (const m of s.men) {
      const U = S[m.u], P = s.sq[m.u], k = count[m.u] = (count[m.u] || 0) + 1, a = k * 2.4, r = .38 * Math.sqrt(k), hx = P.x + Math.cos(a) * r, hy = P.y + Math.sin(a) * r, home = Math.hypot(hx - m.x, hy - m.y), haste = s.horned > 0 ? 2 : 1, far = !U.guard; m.cd -= dt * haste; let T = null;
      if (night) { let v = 1e9; for (const f of s.foes) { const F = FOES[f.f]; if (F.fly && m.u !== 'a' && m.u !== 'p') continue; const d = hyp(m, f); if (far ? d < U.range : Math.hypot(f.x - P.x, f.y - P.y) < U.guard && home < U.guard + 2 || d < 1.1) { const w = m.u === 'a' && F.armor ? d + 3 : d; if (w < v) { v = w; T = f; } } } }
      if (T && far && home < 1.2) { if (m.cd <= 0) { m.cd = U.cd; m.dir = T.x - T.y - m.x + m.y >= 0 ? 1 : -1; m.hit = .2; { const k = { a: 'arrow', c: 'rock', p: 'magic' }[m.u]; shoot(s, m, k, U.dmg, T, U.splash, k, { pierce: U.W.pierce, burn: U.W.burn, chill: U.W.chill }); if (U.W.heal) { boom(s, 'heal', m.x, m.y); for (const q of s.men) if (q !== m && hyp(q, m) < 3) q.hp = Math.min(S[q.u].hp, q.hp + U.W.heal * (1 + .05 * s.night)); } }; } continue; }
      if (T && !far) { const d = hyp(m, T); if (d < U.range) { if (m.cd <= 0) { m.cd = U.cd; m.hit = .2; const lance = m.run && U.W.lance || 1; hit(s, T, U.dmg * U.charge * lance, 'sword'); if (U.W.sweep) { const T2 = s.foes.find(f => f !== T && f.hp > 0 && !FOES[f.f].fly && hyp(m, f) < U.range + .3); if (T2) hit(s, T2, U.dmg * .6, 'sword'); } m.run = 0; m.far = 0; } } else { m.far = (m.far || 0) + U.spd * dt; if (m.far > 1.2) m.run = 1; walk(s, m, T.x, T.y, U.spd * dt * (haste > 1 ? 1.3 : 1)); } continue; }
      if (home > .12) { if (home < 1.6) walk(s, m, hx, hy, U.spd * dt); else { const q = next(s, post(s, m.u), Math.round(m.x), Math.round(m.y)); if (q) walk(s, m, q[0] + Math.cos(a) * .2, q[1] + Math.sin(a) * .2, U.spd * dt); else walk(s, m, hx, hy, U.spd * dt); } }
    }
    if (!night) return;
    // monsters
    for (const f of s.foes) {
      const F = FOES[f.f], sp = F.spd * Math.min(f.slow || 1, f.chill > 0 ? F.boss ? .8 : .55 : 1) * dt; f.slow = 0; f.chill = Math.max(0, (f.chill || 0) - dt); f.flash = Math.max(0, (f.flash || 0) - dt); f.cd -= dt; f.go = Math.max(0, (f.go || 0) - dt); f.hit = Math.max(0, (f.hit || 0) - dt); if (f.burn > 0) { f.burn -= dt; f.hp -= 5 * dt * (1 + s.night * .06); if (f.hp <= 0) { f.hp = .01; hit(s, f, 1, 'burn'); continue; } }
      const g = grow(s) * F.dmg; let man = null, v = F.range || (F.fly ? .9 : F.aim === 'farm' ? .7 : F.f === 'bomber' ? 0 : 1.25); for (const m of s.men) { const d = hyp(f, m); if (m.hp > 0 && d < v) { v = d; man = m; } }
      const bump = (d => d < 2.05)(Math.max(Math.abs(f.x - s.c), Math.abs(f.y - s.c)));
      if (f.f === 'dragon') { let t = null, w = 1e9; for (const i in s.b) if (BUILD[s.b[i].k].range) { const q = { x: i % s.n, y: Math.floor(i / s.n), i }, d = hyp(f, q); if (d < w) { w = d; t = q; } } if (!t) t = { x: s.c, y: s.c }; const d = hyp(f, t); if (man && d > 1.8) t = man; if (hyp(f, t) < 1.8) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .3; shoot(s, { x: f.x, y: f.y, h: 40 }, 'flame', g, t, 1, 'dragon'); } } else walkFly(f, t, sp); continue; }
      if (F.fly) { if (man) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .2; hurtMan(s, man, g); } } else if (bump) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .2; hurtC(s, g); } } else walkFly(f, { x: s.c, y: s.c }, sp); continue; }
      if (f.f === 'bomber') man = null;
      if (man) { const d = hyp(f, man); if (F.range || d < .95) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .2; f.dir = man.x - man.y - f.x + f.y >= 0 ? 1 : -1; if (F.range) shoot(s, f, 'stone', g, man, 0, 'foe'); else if (F.boss) { for (const m of s.men) if (hyp(m, man) < 1) hurtMan(s, m, g); } else hurtMan(s, man, g); } } else walk(s, f, man.x, man.y, sp); continue; }
      if (F.range) { let q = null, w = F.range; for (const i in s.b) if (s.b[i].k !== 'wall') { const d = Math.hypot(i % s.n - f.x, Math.floor(i / s.n) - f.y); if (d < w) { w = d; q = +i; } } if (q !== null) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .2; shoot(s, f, 'stone', g, { x: q % s.n, y: Math.floor(q / s.n), id: 'b' + q }, 0, 'foe'); } continue; } }
      const farms = F.aim === 'farm' && Object.values(s.b).some(b => b.k === 'farm' || b.k === 'mine');
      if (bump && !farms) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .2; if (f.f === 'bomber') { burst(s, f, g); continue; } hurtC(s, g); } continue; }
      const D = toward(s, F.aim || 'castle'), x = Math.round(f.x), y = Math.round(f.y); D.k = F.aim === 'wall' ? .2 : 1; const q = way(s, D, x, y), here = y * s.n + x; if (s.b[here] && D[here] < 1e-9) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .2; hurtB(s, here, g, f); } continue; } if (!q) { walk(s, f, s.c, s.c, sp); continue; } const j = q[1] * s.n + q[0];
      if (s.b[j]) { const d = Math.hypot(q[0] - f.x, q[1] - f.y); if (d < 1.05) { if (f.cd <= 0) { f.cd = F.cd; f.hit = .2; if (f.f === 'bomber') burst(s, f, g); else hurtB(s, j, g * (f.f === 'ogre' || F.boss ? 2 : 1), f); } } else walk(s, f, q[0], q[1], sp); } else walk(s, f, q[0] + Math.sin(f.id) * .25, q[1] + Math.cos(f.id * 3) * .25, sp);
    }
    // keep monsters from standing inside each other
    const A = s.foes; for (let i = 0; i < A.length; i++) for (let j = i + 1; j < A.length; j++) { const a = A[i], b = A[j], x = a.x - b.x, y = a.y - b.y; if (x > .4 || x < -.4 || y > .4 || y < -.4) continue; const l = Math.hypot(x, y) || .01, k = (.4 - l) * .15; if (k > 0) { const X = x / l * k, Y = y / l * k; if (okay(s, a.x + X, a.y + Y) && !s.b[Math.round(a.y + Y) * s.n + Math.round(a.x + X)]) { a.x += X; a.y += Y; } if (okay(s, b.x - X, b.y - Y) && !s.b[Math.round(b.y - Y) * s.n + Math.round(b.x - X)]) { b.x -= X; b.y -= Y; } } }
    // things in the air
    for (const h of s.shots) { h.t += dt; if (h.kind !== 'dragon' && h.k !== 'rock' && h.to !== undefined) { const T = s.foes.find(f => f.id === h.to); if (T) { h.tx = T.x; h.ty = T.y; } } if (h.t < h.T) continue; h.done = 1;
      if (h.kind === 'arrow' || h.kind === 'magic') { const T = s.foes.find(f => f.id === h.to); if (T) hit(s, T, h.d, h.kind, h.o); }
      else if (h.kind === 'rock') { area(s, h.tx, h.ty, h.splash, h.d, 'rock', h.o); boom(s, 'thud', h.tx, h.ty); }
      else if (h.kind === 'dragon') { for (const m of s.men) if (Math.hypot(m.x - h.tx, m.y - h.ty) < 1) hurtMan(s, m, h.d, 1); const i = Math.round(h.ty) * s.n + Math.round(h.tx); if (s.b[i]) hurtB(s, i, h.d * 1.6); else if (inCastle(s, h.tx, h.ty)) hurtC(s, h.d); boom(s, 'burnt', h.tx, h.ty); }
      else if (typeof h.to === 'string') hurtB(s, +h.to.slice(1), h.d); else { const m = s.men.find(m => m.id === h.to); if (m) hurtMan(s, m, h.d, 1); } }
    s.shots = s.shots.filter(h => !h.done); s.men = s.men.filter(m => m.hp > 0); s.foes = s.foes.filter(f => f.hp > 0);
    if (!s.over && !s.queue.length && !s.foes.length) dawn(s);
  }
  const walkFly = (f, t, d) => { const l = hyp(f, t) || 1; f.dir = t.x - t.y - f.x + f.y >= 0 ? 1 : -1; f.x += (t.x - f.x) / l * d; f.y += (t.y - f.y) / l * d; f.go = .2; };
  function burst(s, f, d) { boom(s, 'blast', f.x, f.y, { r: 1.3 }); for (const i in s.b) if (Math.hypot(i % s.n - f.x, Math.floor(i / s.n) - f.y) < 1.5) hurtB(s, +i, d); for (const m of s.men) if (hyp(m, f) < 1.2) hurtMan(s, m, d * .25); if (Math.max(Math.abs(f.x - s.c), Math.abs(f.y - s.c)) < 2.3) hurtC(s, d * .4); f.hp = 0; }
  function dawn(s) {
    s.phase = 'day'; s.shots = []; s.rain = null; if (has(s, 'mason')) for (const [i, k, lv, f] of s.ruins) if (!s.b[i]) s.b[i] = { k, lv, f, cd: 0 }; const broke = s.ruins.length; if (has(s, 'brave')) for (const u in s.fallen) for (let q = Math.ceil(s.fallen[u] / 2); q > 0; q--) enlist(s, u);
    for (const i in s.b) { s.b[i].hp = maxHp(s, s.b[i]); s.b[i].flash = 0; } if (!s.men.some(m => m.u === 'p')) enlist(s, 'p'); for (const m of s.men) m.hp = stats(s, m.u).hp; s.castle = Math.min(600, s.castle + 120); const g = income(s); s.gold += g; s.news = { g, broke, lost: Object.values(s.fallen).reduce((a, b) => a + b, 0) }; stale(s); boom(s, 'dawn', s.c, s.c, { g });
    if (s.night === s.nights && !s.endless) { s.over = 'won'; return; } if (s.night % 3 === 2) { const a = Object.keys(BOONS).filter(b => !has(s, b)); s.offer = []; while (s.offer.length < 3 && a.length) s.offer.push(a.splice(rnd(a.length), 1)[0]); if (!s.offer.length) s.offer = null; } s.night++; s.wave = plan(s);
  }
  function choose(s, b) { if (!s.offer?.includes(b)) return false; s.boons.push(b); s.offer = null; return true; }
  const onward = s => { s.over = null; s.endless = 1; s.night++; s.wave = plan(s); };
  return { WATER, GRASS, FOREST, ROCK, HILL, GOLD, SOIL, BRIDGE, SIZES, LEVEL, UNITS, PERKS, GEAR, FORMS, gear, preset, spent, BUILD, FOES, BOONS, newGame, stats, cap, crowd, train, order, spot, fits, can, build, upCost, upgrade, refund, remove, pays, income, gun, maxHp, begin, step, fire, horn, choose, onward, route, inCastle, open, sides, has, stale };
})();
if (typeof module !== 'undefined') module.exports = G;
