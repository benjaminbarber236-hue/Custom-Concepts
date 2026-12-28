/* Seven Towns: every rule and the computer players. No page code, so it also runs in Node.
   Nothing here is random once the map is laid out. */
const R = (() => {
  // hp, attack, defense, steps, reach, price
  const U = {
    foot: { name: 'Footman', hp: 14, a: 3, d: 3, mv: 1, r: 1, cost: 3 },
    archer: { name: 'Archer', hp: 10, a: 3, d: 1, mv: 1, r: 2, cost: 4 },
    rider: { name: 'Rider', hp: 11, a: 4, d: 1.5, mv: 3, r: 1, cost: 6 },
    catapult: { name: 'Catapult', hp: 9, a: 5.5, d: .5, mv: 1, r: 3, cost: 8 }
  }, KINDS = Object.keys(U);
  // each soldier type can learn ONE of two things
  const SKILL = {
    foot: [{ name: 'Shields', d: 'Much harder to kill' }, { name: 'Long blades', d: 'Hit harder' }],
    archer: [{ name: 'Longbows', d: 'Shoot 3 tiles away' }, { name: 'Heavy arrows', d: 'Hit harder' }],
    rider: [{ name: 'Lances', d: 'Hit much harder' }, { name: 'Fast horses', d: 'Ride 4 tiles' }],
    catapult: [{ name: 'Good wheels', d: 'Move and shoot in one turn' }, { name: 'Big stones', d: 'Also hurt enemies beside the target' }]
  };
  const PEOPLE = [{ name: 'Aurelia', d: 'Starts with an archer, a footman and Longbows', k: 'archer', plus: 'foot', sk: ['archer', 0] }, { name: 'Rosalind', d: 'Two footmen, and every town pays 1 more coin', k: 'foot', plus: 'foot', rich: 1 }, { name: 'Elowen', d: 'Starts with a fast rider', k: 'rider' }];
  const WORK = { wheat: { to: 'farm', cost: 4, pay: 1, name: 'Farm' }, forest: { to: 'lumber', cost: 4, pay: 1, name: 'Lumber camp' }, ore: { to: 'mine', cost: 7, pay: 2, name: 'Mine' } }, PAY = { farm: 1, lumber: 1, mine: 2 };
  const GROW = { 2: [{ id: 'wall', name: 'Walls', d: 'Soldiers inside are very hard to beat' }, { id: 'market', name: 'Market', d: '3 more coins every turn' }], 3: [{ id: 'guard', name: 'Barracks', d: 'Room for 3 more soldiers' }, { id: 'land', name: 'More land', d: 'The town reaches one tile further' }] };
  const NEED = 7, LAST = 30, SIZE = 5, DIR = [[1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1]];
  const key = (q, r) => q + ',' + r, dist = (a, b) => (Math.abs(a.q - b.q) + Math.abs(a.r - b.r) + Math.abs(a.q + a.r - b.q - b.r)) / 2;
  const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const at = (s, q, r) => s.map[key(q, r)], near = (s, t) => DIR.map(([a, b]) => at(s, t.q + a, t.r + b)).filter(Boolean), within = (s, t, n) => { const o = []; for (let a = -n; a <= n; a++) for (let b = Math.max(-n, -a - n); b <= Math.min(n, -a + n); b++) { const x = at(s, t.q + a, t.r + b); if (x) o.push(x); } return o; };
  const unitAt = (s, t) => s.men.find(m => m.q === t.q && m.r === t.r), towns = (s, p) => Object.values(s.towns).filter(t => t.own === p), dry = t => t && t.k !== 'water', townOf = (s, t) => s.towns[key(t.q, t.r)];

  function newGame({ who = 0, level = 'normal', seed = Date.now() % 1e9 } = {}) {
    for (let tryN = 0; ; tryN++) {
      const rnd = rng(seed + tryN * 977), s = { seed, level, turn: 0, round: 1, map: {}, towns: {}, men: [], id: 1, over: null, P: [] }, all = [];
      for (let q = -SIZE; q <= SIZE; q++) for (let r = Math.max(-SIZE, -q - SIZE); r <= Math.min(SIZE, -q + SIZE); r++) { const z = rnd(), t = { q, r, k: z < .37 ? 'plain' : z < .50 ? 'wheat' : z < .72 ? 'forest' : z < .80 ? 'mount' : z < .87 ? 'ore' : 'water', v: Math.floor(rnd() * 3), own: null }; s.map[key(q, r)] = t; all.push(t); }
      const order = [who, ...[0, 1, 2].filter(i => i !== who)], spin = Math.floor(rnd() * 6), homes = [0, 2, 4].map(i => { const [a, b] = DIR[(i + spin) % 6]; return at(s, a * 4, b * 4); }), sites = [...homes], pool = all.filter(t => dist(t, { q: 0, r: 0 }) < SIZE || rnd() < .3).sort(() => rnd() - .5);
      for (const gap of [3, 2]) for (const t of pool) { if (sites.length >= 10) break; if (sites.every(x => dist(x, t) >= gap) && (gap === 3 || homes.every(x => dist(x, t) >= 3))) sites.push(t); }
      if (sites.length < 10) continue;
      for (const [i, t] of sites.entries()) { t.k = 'town'; s.towns[key(t.q, t.r)] = { q: t.q, r: t.r, own: null, lv: 1, works: 0, wall: 0, market: 0, guard: 0, land: 0, home: i < 3 ? i : null, trained: 0, grow: 0 }; }
      for (const h of homes) { const n = near(s, h); n.forEach((t, i) => { if (t.k === 'town') return; t.k = ['wheat', 'plain', 'forest', 'wheat', 'plain', 'ore'][(i + spin) % 6]; }); }
      // two old chests lie between the kingdoms
      pool.filter(t => t.k === 'plain' && homes.every(h => dist(h, t) >= 3)).slice(0, 3).forEach(t => t.k = 'ruin');
      const seen = new Set([key(homes[0].q, homes[0].r)]), st = [homes[0]]; while (st.length) for (const n of near(s, st.pop())) { const k = key(n.q, n.r); if (dry(n) && !seen.has(k)) { seen.add(k); st.push(n); } }
      if (!sites.every(t => seen.has(key(t.q, t.r)))) continue;
      const w = d => { const D = homes.map(h => sites.slice(3).map(t => dist(h, t)).sort((a, b) => a - b).slice(0, 3).reduce((a, b) => a + b)); return Math.max(...D) - Math.min(...D) <= d; }; if (!w(tryN < 60 ? 1 : 3)) continue;
      s.P = order.map((x, i) => ({ who: x, coins: 6, skill: {}, seen: {}, ai: i > 0, out: 0 }));
      homes.forEach((h, i) => { const p = PEOPLE[order[i]]; if (p.sk) s.P[i].skill[p.sk[0]] = p.sk[1]; take(s, townOf(s, h), i); add(s, p.k, i, h); if (p.plus) add(s, p.plus, i, near(s, h).find(t => t.k === 'plain' || t.k === 'wheat')); });
      s.P.forEach((_, i) => look(s, i)); begin(s); return s;
    }
  }
  const stat = (s, m) => { const u = U[m.k], k = s.P[m.p].skill[m.k], o = { ...u, hp: m.max }; if (m.k === 'foot') k === 0 ? o.d += 1.5 : k === 1 && (o.a += 1.2); if (m.k === 'archer') k === 0 ? o.r = 3 : k === 1 && (o.a += 1.3); if (m.k === 'rider') k === 0 ? o.a += 1.5 : k === 1 && (o.mv = 4); if (m.k === 'catapult') o.wheels = k === 0, o.big = k === 1; return o; };
  function add(s, k, p, t) { const m = { id: s.id++, k, p, q: t.q, r: t.r, hp: U[k].hp, max: U[k].hp, moved: 1, hit: 1, kills: 0, face: 1 }; s.men.push(m); return m; }
  const paint = s => { for (const t of Object.values(s.map)) t.own = null; for (const c of Object.values(s.towns).sort((a, b) => (a.since || 0) - (b.since || 0))) if (c.own !== null) for (const t of within(s, c, c.land ? 2 : 1)) if (t.own === null && (t.k !== 'town' || t.q === c.q && t.r === c.r)) { t.own = c.own; t.of = key(c.q, c.r); } for (const c of Object.values(s.towns)) if (c.own !== null) { const t = s.map[key(c.q, c.r)]; t.own = c.own; t.of = key(c.q, c.r); } };
  function take(s, c, p) { const was = c.own; c.own = p; c.since = s.round * 4 + s.turn; c.trained = 1; paint(s); if (was !== null && !towns(s, was).length) { s.P[was].out = 1; s.men = s.men.filter(m => m.p !== was); } }
  const look = (s, p) => { let n = 0; const see = (t, d) => { for (const x of within(s, t, d)) { const k = key(x.q, x.r); if (!s.P[p].seen[k]) { s.P[p].seen[k] = 1; n++; } } }; for (const m of s.men) if (m.p === p) see(m, at(s, m.q, m.r).k === 'mount' ? 3 : 2); for (const c of towns(s, p)) see(c, 2); return n; };
  const pay = (s, c) => { let n = 2 + (c.home !== null ? 1 : 0) + (c.market ? 3 : 0) + (PEOPLE[s.P[c.own].who].rich || 0); const k = key(c.q, c.r); for (const t of within(s, c, 2)) if (t.of === k && t.own === c.own) n += PAY[t.k] || 0; return n; }, income = (s, p) => towns(s, p).reduce((n, c) => n + pay(s, c), 0);
  const room = (s, p) => towns(s, p).reduce((n, c) => n + (c.home !== null ? 2 : 1) + c.lv + (c.guard ? 3 : 0), 0), army = (s, p) => s.men.filter(m => m.p === p).length;
  const price = (s, p, k) => U[k].cost , learnCost = (s, p) => 6 + 4 * (Object.keys(s.P[p].skill).length - (PEOPLE[s.P[p].who].sk ? 1 : 0));
  function begin(s) { const p = s.turn, me = s.P[p]; if (s.round > 1) { let n = income(s, p); if (me.ai) n = Math.round(n * { easy: .6, normal: .9, hard: 1.3 }[s.level]); me.coins += n; } for (const m of s.men) if (m.p === p) { if (!m.moved && !m.hit && s.round > 1 && m.hp < m.max) m.hp = Math.min(m.max, m.hp + (at(s, m.q, m.r).own === p ? 4 : 2)); m.moved = m.hit = 0; } for (const c of towns(s, p)) c.trained = 0; if (towns(s, p).length >= NEED) s.over = { p, why: 'towns' }; look(s, p); }
  function end(s) { if (s.over) return; const alive = s.P.map((x, i) => i).filter(i => !s.P[i].out); if (alive.length === 1) { s.over = { p: alive[0], why: 'last' }; return; } do { s.turn = (s.turn + 1) % 3; if (!s.turn) s.round++; } while (s.P[s.turn].out); if (s.round > LAST) { const best = alive.sort((a, b) => towns(s, b).length - towns(s, a).length || income(s, b) - income(s, a))[0]; s.over = { p: best, why: 'time' }; return; } begin(s); }

  /* ---------- moving ---------- */
  // woods and mountains take a whole move; stepping next to an enemy stops you
  function moves(s, m) {
    if (m.moved || m.p !== s.turn) return []; const mv = stat(s, m).mv, best = { [key(m.q, m.r)]: mv }, from = {}, q = [m], foe = s.men.filter(x => x.p !== m.p && (m.ghost || s.P[m.p].seen[key(x.q, x.r)]));
    while (q.length) { const c = q.shift(), left = best[key(c.q, c.r)]; if (left <= 0) continue; for (const t of near(s, c)) { const k = key(t.q, t.r); if (!dry(t) || t.k === 'mount' && m.k === 'catapult' || t.k === 'ore' && m.k === 'catapult' || foe.some(x => x.q === t.q && x.r === t.r)) continue; let l = left - 1; if (['forest', 'mount', 'ore', 'mine'].includes(t.k) || foe.some(x => dist(x, t) === 1) || townOf(s, t) && townOf(s, t).own !== m.p) l = 0; if ((best[k] ?? -1) < l) { best[k] = l; from[k] = key(c.q, c.r); q.push(t); } } }
    return Object.keys(best).filter(k => k !== key(m.q, m.r) && !unitAt(s, s.map[k])).map(k => { const path = [k]; while (from[path[0]] && path[0] !== key(m.q, m.r)) path.unshift(from[path[0]]); return { ...s.map[k], path }; });
  }
  function move(s, m, t) { const g = moves(s, m).find(x => x.q === t.q && x.r === t.r); if (!g) return null; const o = { path: g.path, saw: 0 }; if (t.q !== m.q || t.r !== m.r) { const dx = (t.q + t.r / 2) - (m.q + m.r / 2); if (dx) m.face = dx > 0 ? 1 : -1; } m.q = t.q; m.r = t.r; m.moved = 1; if (m.k === 'catapult' && !stat(s, m).wheels) m.hit = 1; const c = townOf(s, t); if (c && c.own !== m.p) { o.took = c.own === null ? 'free' : 'foe'; take(s, c, m.p); } const x = at(s, t.q, t.r); if (x.k === 'ruin') { x.k = 'plain'; s.P[m.p].coins += 8; o.chest = 8; } o.saw = look(s, m.p); return o; }

  /* ---------- fighting: what you see is what you get ---------- */
  const cover = (s, m, by) => { const t = at(s, m.q, m.r), c = townOf(s, m); if (c && c.own === m.p) return by === 'catapult' ? 1.2 : c.wall ? 3 : 1.6; return ['forest', 'mount', 'ore', 'mine'].includes(t.k) && by !== 'catapult' ? 1.6 : 1; };
  const friends = (s, m, e) => s.men.filter(x => x.p === m.p && x.id !== m.id && dist(x, e) === 1).length;
  function odds(s, m, e, pos = m) {
    const A = stat(s, m), D = stat(s, e), f = Math.min(3, s.men.filter(x => x.p === m.p && x.id !== m.id && dist(x, e) === 1).length), a = A.a * (.5 + .5 * m.hp / m.max) * (1 + .25 * f), cv = cover(s, e, m.k), d = D.d * (.5 + .5 * e.hp / e.max) * cv, hit = Math.max(1, Math.round(a / (a + d) * A.a * 2.9 * (1 + .25 * f))), kill = hit >= e.hp, back = !kill && dist(pos, e) <= D.r && !(e.k === 'catapult' && dist(pos, e) === 1) ? Math.max(1, Math.round(d / (a + d) * D.d * 2.6)) : 0;
    return { hit: Math.min(hit, e.hp), back: Math.min(back, m.hp), kill, dies: back >= m.hp, friends: f, cover: cv > 1 };
  }
  const targets = (s, m) => m.hit || m.p !== s.turn ? [] : s.men.filter(e => e.p !== m.p && dist(m, e) <= stat(s, m).r && s.P[m.p].seen[key(e.q, e.r)]);
  function fight(s, m, e) {
    if (!targets(s, m).includes(e)) return null; const o = odds(s, m, e), A = stat(s, m), out = { ...o, splash: [], from: { q: m.q, r: m.r }, to: { q: e.q, r: e.r }, dead: [] }, dx = (e.q + e.r / 2) - (m.q + m.r / 2); if (dx) { m.face = dx > 0 ? 1 : -1; e.face = -m.face; } e.hp -= o.hit; m.hp -= o.back; m.hit = 1; if (!(m.k === 'rider')) m.moved = 1;
    if (A.big) for (const x of s.men) if (x.p !== m.p && x.id !== e.id && dist(x, e) === 1) { const h = Math.min(x.hp, 3); x.hp -= h; out.splash.push({ id: x.id, hit: h, q: x.q, r: x.r }); }
    for (const x of s.men) if (x.hp <= 0) { out.dead.push(x); if (x.p !== m.p) m.kills++; } s.men = s.men.filter(x => x.hp > 0); if (m.hp > 0 && m.kills >= 2 && !m.vet) { m.vet = 1; m.max += 5; m.hp = m.max; out.vet = 1; }
    // a fighter who clears a tile next door steps into it
    if (o.kill && m.hp > 0 && A.r === 1 && dist(m, out.to) === 1) { const t = at(s, e.q, e.r); m.q = e.q; m.r = e.r; out.step = 1; const c = townOf(s, t); if (c && c.own !== m.p) { out.took = c.own === null ? 'free' : 'foe'; take(s, c, m.p); } if (t.k === 'ruin') { t.k = 'plain'; s.P[m.p].coins += 8; out.chest = 8; } out.saw = look(s, m.p); } return out;
  }

  /* ---------- towns ---------- */
  const canTrain = (s, c, k) => c.own === s.turn && !c.trained && !unitAt(s, c) && army(s, c.own) < room(s, c.own) && s.P[c.own].coins >= price(s, c.own, k);
  function train(s, c, k) { if (!canTrain(s, c, k)) return null; s.P[c.own].coins -= price(s, c.own, k); c.trained = 1; return add(s, k, c.own, c); }
  const canWork = (s, t) => { const w = WORK[t.k]; return !!w && t.own === s.turn && s.P[s.turn].coins >= w.cost; };
  function work(s, t) { if (!canWork(s, t)) return null; const w = WORK[t.k], c = s.towns[t.of]; s.P[s.turn].coins -= w.cost; at(s, t.q, t.r).k = w.to; c.works++; if (c.lv < 3 && c.works >= [0, 2, 4][c.lv]) { c.lv++; c.grow = c.lv; return { grow: c }; } return {}; }
  function grow(s, c, id) { const l = GROW[c.grow]; if (!l || !l.some(x => x.id === id)) return; c[id] = 1; c.grow = 0; if (id === 'land') { paint(s); look(s, c.own); } }
  function learn(s, k, i) { const p = s.P[s.turn], n = learnCost(s, s.turn); if (p.skill[k] !== undefined || p.coins < n) return 0; p.coins -= n; p.skill[k] = i; return 1; }

  /* ---------- computer players: do one thing, return what happened, null when finished ---------- */
  function think(s) {
    const p = s.turn, me = s.P[p], hard = { easy: 0, normal: 1, hard: 2 }[s.level], mine = s.men.filter(m => m.p === p), foes = s.men.filter(m => m.p !== p && me.seen[key(m.q, m.r)]), my = towns(s, p), all = Object.values(s.towns), lead = [0, 1, 2].map(i => towns(s, i).length), top = lead.findIndex((n, i) => i !== p && n >= NEED - 1);
    for (const c of my) if (c.grow) { const hot = foes.some(f => dist(f, c) <= 3), id = c.grow === 2 ? (hot || (s.seed + c.q) % 3 === 0 ? 'wall' : 'market') : army(s, p) >= room(s, p) - 1 ? 'guard' : 'land'; grow(s, c, id); return { k: 'grow', c, id }; }
    const risk = (m, t, gone) => foes.reduce((n, f) => { if (f.id === gone) return n; const A = stat(s, f), d = dist(f, t); return n + (d <= A.r + (f.k === 'catapult' ? 0 : A.mv) ? A.a * 1.1 : 0); }, 0) / (stat(s, m).d * .5 + 1) / (['forest', 'mount', 'ore'].includes(t.k) ? 1.5 : townOf(s, t) ? 1.6 : 1);
    let best = null; const goal = m => { let g = null, v = 1e9; for (const c of all) { if (c.own === p) { const thr = foes.filter(f => dist(f, c) <= 3).length; if (!thr || unitAt(s, c) && unitAt(s, c).id !== m.id) continue; const d = dist(m, c) * 1.1 - 1.5; if (d < v) { v = d; g = c; } continue; } const known = me.seen[key(c.q, c.r)]; const taken = mine.filter(x => x.id !== m.id && x.goal === key(c.q, c.r)).length; let d = dist(m, c) + (known ? 0 : 1.5) + (c.own === null ? taken * 5 : Math.max(0, taken - 3) * 2) - (c.own === top ? 5 : 0) - (c.own !== null && !unitAt(s, c) ? 1.5 : 0); if (d < v) { v = d; g = c; } } return g; };
    for (const m of mine) {
      if (m.hit && m.moved) continue; const spots = m.moved ? [at(s, m.q, m.r)] : [at(s, m.q, m.r), ...moves(s, m)], g = goal(m); m.goal = g ? key(g.q, g.r) : null; const A = stat(s, m), home = townOf(s, m), guard = home && home.own === p && foes.some(f => dist(f, m) <= 3);
      for (const t of spots) {
        const stay = t.q === m.q && t.r === m.r, c = townOf(s, t); let v = 0; if (g) v += (dist(m, g) - dist(t, g)) * 1.6; if (c && c.own !== p) v += c.own === null ? 14 : 20 + (c.own === top ? 14 : 0); if (t.k === 'ruin') v += 7; if (guard && !stay) v -= 7; if (!me.ai) v += 0; v -= Math.min(6, risk(m, t) * (hard ? .55 : .25)) * (m.hp < m.max * .5 ? 1.6 : 1); if (m.hp < m.max * .45 && stay && t.own === p) v += 3;
        if (!stay && !m.hit && ['forest', 'mount', 'ore'].includes(t.k)) v += .4;
        if (!stay && v > .3 && (!best || v > best.v)) best = { v, m, t };
        if (!m.hit && (stay || A.wheels || m.k !== 'catapult')) for (const e of foes) if (dist(t, e) <= A.r) { const o = odds(s, m, e, t), ec = townOf(s, e); let w = o.hit * 1.1 + (o.kill ? 7 + U[e.k].cost + (ec && A.r === 1 ? 14 + (ec.own === top ? 14 : 0) : 0) : 0) - o.back * (hard ? 1.0 : .7) - (o.dies ? 9 : 0) + (e.p === top ? 3 : 0) + (all.some(q => q.own === p && dist(q, e) <= 2) ? 2.5 : 0); w += v * .5; if (w > .8 && (!best || w > best.v)) best = { v: w, m, t: stay ? null : t, e }; }
      }
    }
    if (best && (best.v > 2.2 || best.e)) { if (best.t) { const from = { q: best.m.q, r: best.m.r }, o = move(s, best.m, best.t); if (o) return { k: 'move', m: best.m, from, ...o }; } else { const o = fight(s, best.m, best.e); if (o) return { k: 'fight', m: best.m, e: best.e, ...o }; } }
    const left = room(s, p) - army(s, p), hot = my.filter(c => !unitAt(s, c) && !c.trained && foes.some(f => dist(f, c) <= 4)), n = k => mine.filter(m => m.k === k).length, want = () => { const rf = foes.filter(f => f.k === 'rider').length, w = { foot: 2.4 + rf * .6 - n('foot') * .75, archer: 2.1 - n('archer') * .7, rider: 1.9 - n('rider') * .8 + (s.round < 6 ? .4 : 0), catapult: (s.round > 7 ? 1.9 : 0) - n('catapult') * 1.2 }; return KINDS.slice().sort((a, b) => w[b] - w[a]); };
    if (left > 0) for (const c of [...hot, ...my.filter(c => !hot.includes(c)).sort((a, b) => Math.min(...foes.map(f => dist(f, a)), 9) - Math.min(...foes.map(f => dist(f, b)), 9))]) if (!c.trained && !unitAt(s, c)) { const l = want(), k = hot.includes(c) ? l.find(k => canTrain(s, c, k)) : canTrain(s, c, l[0]) ? l[0] : null; if (k) { const m = train(s, c, k); if (m) return { k: 'train', m, c }; } }
    const jobs = Object.values(s.map).filter(t => canWork(s, t) && !(t.k === 'forest' && hard && foes.some(f => dist(f, t) < 3))).sort((a, b) => (s.towns[b.of].works % 2) - (s.towns[a.of].works % 2) || WORK[a.k].cost / WORK[a.k].pay - WORK[b.k].cost / WORK[b.k].pay); if (jobs.length && s.round < LAST - 5 && (left <= 0 || me.coins >= WORK[jobs[0].k].cost + (hot.length ? 4 : 0))) { const t = jobs[0]; work(s, t); return { k: 'work', t }; }
    if (hard && me.coins >= learnCost(s, p) + 3) { const k = KINDS.filter(k => me.skill[k] === undefined).sort((a, b) => n(b) - n(a))[0]; if (k && n(k)) { learn(s, k, (s.seed + p) % 2); return { k: 'learn', u: k }; } }
    if (best && best.v > .3 && best.t) { const from = { q: best.m.q, r: best.m.r }, o = move(s, best.m, best.t); if (o) return { k: 'move', m: best.m, from, ...o }; }
    return null;
  }
  return { U, KINDS, SKILL, PEOPLE, WORK, PAY, GROW, NEED, LAST, SIZE, key, dist, at, near, within, unitAt, towns, townOf, stat, newGame, moves, move, odds, targets, fight, canTrain, train, canWork, work, grow, learn, learnCost, price, income, pay, room, army, end, think };
})();
if (typeof module !== 'undefined') module.exports = R;
