/* River Caravans rules. No DOM in here, so tools/simulate.js can play whole games in Node.
   One idea drives everything: the river moves each year, floods leave rich silt, harvests use it up,
   and people are at once your farmhands, your strength and your score. */
const V = (() => {
  const W = 760, H = 860, NX = 9, NY = 10;
  const SEASONS = ['Flood', 'Sowing', 'Harvest', 'Dry'];
  const CLANS = [{ name: 'Heron', color: '#e0335c' }, { name: 'Otter', color: '#0f8f7e' }, { name: 'Magpie', color: '#7a3fd0' }, { name: 'Fox', color: '#e87400' }];
  const GOODS = ['grain', 'reeds', 'salt'];
  const LEVEL = { gentle: { fight: 5, bonus: 0 }, fair: { fight: 3, bonus: 0 }, fierce: { fight: 1, bonus: 1 } };
  const MOUND = 6;
  const rnd = n => Math.floor(Math.random() * n), pick = a => a[rnd(a.length)], sum = a => a.reduce((x, y) => x + y, 0);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  /* ---------- the land: irregular plots, each the area nearest its centre ---------- */
  let NB = [], POLY = [];
  function bind(s) {
    const P = s.cells; NB = P.map(() => []); POLY = P.map((p, i) => {
      let poly = [[0, 0, -1], [W, 0, -1], [W, H, -1], [0, H, -1]]; // third value: which neighbour lies across the edge that starts here
      P.forEach((o, j) => {
        if (i === j || Math.hypot(o.x - p.x, o.y - p.y) > 330) return;
        const mx = (p.x + o.x) / 2, my = (p.y + o.y) / 2, nx = o.x - p.x, ny = o.y - p.y, side = q => (q[0] - mx) * nx + (q[1] - my) * ny, out = [];
        poly.forEach((a, k) => {
          const b = poly[(k + 1) % poly.length], da = side(a), db = side(b), t = da / (da - db), m = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
          if (da <= 0) { out.push(a); if (db > 0) out.push([...m, j]); } else if (db <= 0) out.push([...m, a[2]]);
        });
        poly = out;
      });
      poly.forEach((a, k) => { const b = poly[(k + 1) % poly.length]; if (a[2] >= 0 && Math.hypot(a[0] - b[0], a[1] - b[1]) > 14) NB[i].push(a[2]); });
      return poly.map(a => [a[0], a[1]]);
    });
    NB.forEach((l, i) => l.forEach(j => { if (!NB[j].includes(i)) NB[j].push(i); }));
  }
  const nb = i => NB[i], poly = i => POLY[i];

  function course(s) { // the river takes the lowest way from the north edge to the south edge
    const C = s.cells, cost = i => C[i].mound >= 0 ? 999 : Math.max(.3, C[i].h) + Math.random() * 1.6 + .8, d = C.map(() => 1e9), from = C.map(() => -1), open = new Set(), w = C.map((_, i) => cost(i));
    for (let i = 0; i < NX; i++) { d[i] = w[i]; open.add(i); }
    while (open.size) {
      const i = [...open].reduce((a, b) => d[b] < d[a] ? b : a); open.delete(i);
      if (i >= NX * (NY - 1)) { const path = []; for (let k = i; k >= 0; k = from[k]) path.push(k); return path; }
      for (const j of NB[i]) if (d[i] + w[j] < d[j]) { d[j] = d[i] + w[j]; from[j] = i; open.add(j); }
    }
  }
  function forecast(s) {
    const path = course(s), size = pick([0, 1, 1, 2]), level = [3.2, 4.6, 6.2][size], on = new Set(path);
    s.next = { path, size, flood: [...new Set(path.flatMap(nb))].filter(i => !on.has(i) && s.cells[i].h < level && s.cells[i].mound < 0) };
  }

  function newGame({ clan = 0, rivals = 2, level = 'fair', years = 6 } = {}) {
    const cells = [];
    for (let r = 0; r < NY; r++) for (let q = 0; q < NX; q++) {
      const x = (q + .5 + (Math.random() - .5) * .62) * W / NX, y = (r + .5 + (Math.random() - .5) * .62) * H / NY, off = Math.abs(x - W / 2) / (W / 2);
      cells.push({ x: Math.round(x), y: Math.round(y), h: +(1 + off * off * 6.5 + Math.random() * 2.2).toFixed(2), silt: 0, water: 0, pan: 0, find: null, mound: -1, field: -1, seen: 0 });
    }
    const s = { v: 1, cells, level, years, year: 1, season: 1, turn: 0, bands: [], id: 1, river: [], next: null, log: [], over: null, clans: [], tr: [] };
    bind(s);
    cells.forEach(c => { if (c.h >= 6.6) c.hill = 1; });
    s.river = course(s); const wet = new Set(s.river);
    for (const i of s.river) { cells[i].water = 2; cells[i].hill = 0; cells[i].h = Math.min(cells[i].h, 2); }
    cells.forEach((c, i) => { c.silt = c.water || c.hill ? 0 : NB[i].some(j => wet.has(j)) ? 2 + rnd(2) : rnd(2); });
    const dry = cells.map((_, i) => i).filter(i => !cells[i].water), far = (i, l, d) => l.every(j => Math.hypot(cells[i].x - cells[j].x, cells[i].y - cells[j].y) > d);
    const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1);[a[i], a[j]] = [a[j], a[i]]; } return a; };
    const n = rivals + 1, bank = mix(dry.filter(i => cells[i].silt >= 2 && NB[i].filter(j => !cells[j].water && !cells[j].hill).length >= 3)), start = [];
    for (let d = 420; start.length < n && d > 60; d -= 20) for (const i of bank) if (start.length < n && far(i, start, d)) start.push(i);
    if (start.length < n) return newGame(...arguments);
    const pans = []; for (const i of mix(dry.filter(i => !start.includes(i) && cells[i].h > 4))) if (pans.length < 7 && far(i, pans, 150)) { pans.push(i); Object.assign(cells[i], { pan: 1, silt: 0, hill: 0 }); }
    const finds = []; for (const i of mix([...dry])) if (finds.length < 9 && !cells[i].pan && far(i, start, 130) && far(i, finds, 110)) { cells[i].find = ['kin', 'goats', 'kin', 'cache'][finds.length % 4]; finds.push(i); }
    const who = [clan, ...mix([0, 1, 2, 3].filter(c => c !== clan))].slice(0, n); mix(start);
    s.clans = who.map(k => ({ k, grain: 6, reeds: 2, salt: 1, out: false, traded: [] })); s.tr = who.map(() => who.map(() => 0));
    s.order = who.map((_, c) => c);
    start.forEach((i, c) => { // two bands side by side on equally good soil
      const l = NB[i].filter(j => !cells[j].water && !cells[j].pan), j = l.find(j => !cells[j].hill && !start.includes(j)) ?? l[0];
      [i, ...l].forEach((x, k) => { cells[x].hill = 0; cells[x].silt = k < 4 ? 3 - (k % 2) : 1; });
      s.bands.push({ id: s.id++, c, n: 6, at: i, mv: 2, done: false }, { id: s.id++, c, n: 6, at: j, mv: 2, done: false });
    });
    forecast(s); look(s); return s;
  }

  /* ---------- questions about the state ---------- */
  const at = (s, i) => s.bands.find(b => b.at === i), mine = (s, c) => s.bands.filter(b => b.c === c), people = (s, c) => sum(mine(s, c).map(b => b.n));
  const mounds = (s, c) => s.cells.filter(x => x.mound === c).length, score = (s, c) => people(s, c) + 5 * mounds(s, c);
  const land = i => [i, ...NB[i]], wetEdge = (s, i) => NB[i].some(j => s.cells[j].water);
  const name = (s, c) => c ? 'the ' + CLANS[s.clans[c].k].name + ' clan' : 'you', Name = (s, c) => c ? 'The ' + CLANS[s.clans[c].k].name + ' clan' : 'You';
  const say = (s, c, txt) => { s.log.push({ c, txt, y: s.year, s: s.season }); if (s.log.length > 60) s.log.shift(); };
  function look(s) { for (const b of mine(s, 0)) for (const i of land(b.at)) for (const j of land(i)) s.cells[j].seen = 1; }
  const inSight = (s, i) => mine(s, 0).some(b => land(b.at).some(j => land(j).includes(i)));
  const trust = (s, a, b, d) => { if (a !== b) s.tr[a][b] = s.tr[b][a] = clamp(s.tr[a][b] + d, -5, 5); };

  function reach(s, b) { // plot -> { steps, boat, foe }
    const out = new Map(); if (b.done || !b.mv) return out; const reeds = s.clans[b.c].reeds; let q = [[b.at, 0, 0]]; const seen = new Map([[b.at, 0]]);
    while (q.length) {
      const [i, d, boat] = q.shift(); if (d === b.mv) continue;
      for (const j of NB[i]) {
        const w = s.cells[j].water, need = boat || (w && s.season !== 3 ? 1 : 0), o = at(s, j); if (need && !reeds || w === 1) continue; const old = seen.get(j); if (old !== undefined && old <= need) continue; seen.set(j, need);
        if (!w && !(out.has(j) && !out.get(j).boat)) out.set(j, { steps: d + 1, boat: need, foe: o && o.c !== b.c ? o : null });
        if (!(o && o.c !== b.c)) q.push([j, d + 1, need]);
      }
    } return out;
  }
  const hands = b => Math.max(1, Math.floor(b.n / 2)); // plots a band can work in a season
  const sowable = (s, b, i = b.at) => land(i).filter(j => { const c = s.cells[j], o = at(s, j); return !c.water && c.silt > 0 && c.field < 0 && !(o && o.c !== b.c); }).sort((x, y) => s.cells[y].silt - s.cells[x].silt).slice(0, hands(b));
  const guarded = (s, b, j) => { const f = s.cells[j].field; return f !== b.c && s.bands.some(o => o.c === f && land(o.at).includes(j) && (o.at === j || o.n >= b.n)); };
  const reapable = (s, b, i = b.at) => land(i).filter(j => s.cells[j].field >= 0 && !guarded(s, b, j)).sort((x, y) => (s.cells[y].field === b.c) - (s.cells[x].field === b.c) || s.cells[y].silt - s.cells[x].silt).slice(0, hands(b));
  const crop = (s, l) => sum(l.map(j => s.cells[j].silt * 2));
  function acts(s, b, i = b.at) { // everything this band could do with its season here
    if (b.done) return []; const c = s.cells[i], C = s.clans[b.c], out = [], load = Math.max(1, Math.floor(b.n / 3));
    if (s.season === 1) { const l = sowable(s, b, i); if (l.length) out.push({ k: 'sow', l, n: crop(s, l) }); }
    if (s.season === 2) { const l = reapable(s, b, i); if (l.length) out.push({ k: 'reap', l, n: crop(s, l), theft: l.filter(j => s.cells[j].field !== b.c).length }); }
    if (wetEdge(s, i)) out.push({ k: 'reeds', n: load + 1 });
    if (land(i).some(j => s.cells[j].pan)) out.push({ k: 'salt', n: load });
    if (c.mound < 0) out.push({ k: 'mound', no: NB[i].some(j => s.cells[j].mound >= 0) ? 'too close to another mound' : C.reeds < MOUND ? `needs ${MOUND} reeds` : b.n < 4 ? 'needs 4 people' : '' });
    else if (c.mound !== b.c) out.push({ k: 'claim', from: c.mound });
    return out;
  }
  function odds(s, b, d) {
    const back = (c, skip) => sum(s.bands.filter(o => o.c === c && o !== skip && NB[d.at].includes(o.at)).map(o => Math.floor(o.n / 2)));
    const A = b.n + back(b.c, b), hill = s.cells[d.at].mound === d.c ? 3 : 0, D = d.n + back(d.c, d) + hill; return { A, D, helpA: A - b.n, helpD: D - d.n - hill, hill, win: A > D, cost: Math.min(b.n - 1, Math.ceil(D / 5)) };
  }

  /* ---------- doing things ---------- */
  function arrive(s, b, i) {
    b.at = i; const c = s.cells[i], C = s.clans[b.c]; let news = null;
    if (c.find) {
      if (c.find === 'kin') { b.n += 3; news = `${Name(s, b.c)} met a lost family. 3 people joined.`; }
      if (c.find === 'goats') { C.grain += 6; news = `${Name(s, b.c)} found wild goats, worth 6 grain.`; }
      if (c.find === 'cache') { C.salt += 2; C.reeds += 2; news = `${Name(s, b.c)} found an old cache: 2 salt and 2 reeds.`; }
      c.find = null; say(s, b.c, news);
    }
    const o = s.bands.find(o => o !== b && o.at === i && o.c === b.c); if (o) { b.n += o.n; b.mv = Math.min(b.mv, o.mv); b.done = b.done || o.done; s.bands.splice(s.bands.indexOf(o), 1); }
    if (!b.c) look(s); return news;
  }
  function move(s, b, i, n = b.n) {
    const r = reach(s, b).get(i); if (!r || r.foe) return false; let m = b;
    if (n < b.n) { if (n < 2 || b.n - n < 2) return false; b.n -= n; m = { ...b, id: s.id++, n }; s.bands.push(m); }
    m.mv -= r.steps; if (r.boat) s.clans[b.c].reeds--; return { band: m, news: arrive(s, m, i) };
  }
  function drive(s, b, d) {
    const cost = odds(s, b, d).cost; // no luck: the larger side wins, and some of the losers change sides
    const r = reach(s, b).get(d.at); if (!r || r.foe !== d || !odds(s, b, d).win) return false; if (r.boat) s.clans[b.c].reeds--;
    const i = d.at, join = d.n < 4 ? d.n : Math.floor(d.n / 4), take = Math.min(4, s.clans[d.c].grain); d.n -= join; b.n += join - cost; s.clans[d.c].grain -= take; s.clans[b.c].grain += take;
    trust(s, b.c, d.c, -3); let flee = NB[i].find(j => !s.cells[j].water && j !== b.at && !at(s, j)) ?? NB[i].find(j => at(s, j)?.c === d.c);
    if (d.n && flee === undefined) { b.n += d.n; d.n = 0; }
    if (!d.n) s.bands.splice(s.bands.indexOf(d), 1); else { d.mv = 0; arrive(s, d, flee); }
    if (s.cells[i].mound === d.c) s.cells[i].mound = b.c;
    b.mv = 0; b.done = true; arrive(s, b, i); b.done = true;
    say(s, b.c, `${Name(s, b.c)} drove off ${name(s, d.c)}${take ? `, taking ${take} grain` : ''}. ${join} ${join === 1 ? 'person' : 'people'} changed sides.`); gone(s); return { join, take, cost };
  }
  function gone(s) { s.clans.forEach((C, c) => { if (!C.out && !mine(s, c).length) { C.out = true; for (const x of s.cells) { if (x.mound === c) x.mound = -1; if (x.field === c) x.field = -1; } say(s, c, `${Name(s, c)} ${c ? 'has' : 'have'} left the valley.`); } }); if (s.clans[0].out || s.clans.every((C, c) => !c || C.out)) s.over = best(s); }
  const best = s => s.clans.map((_, c) => c).filter(c => !s.clans[c].out).sort((a, b) => score(s, b) - score(s, a) || a - b)[0];
  function act(s, b, k) {
    const a = acts(s, b).find(a => a.k === k); if (!a || a.no) return false; const C = s.clans[b.c], c = s.cells[b.at];
    if (k === 'sow') for (const j of a.l) s.cells[j].field = b.c;
    if (k === 'reap') { C.grain += a.n; for (const j of a.l) { const f = s.cells[j].field; if (f !== b.c) { trust(s, b.c, f, -1); if (!f) say(s, b.c, `${Name(s, b.c)} took grain from your unguarded field.`); } s.cells[j].field = -1; s.cells[j].silt--; } }
    if (k === 'reeds') C.reeds += a.n; if (k === 'salt') C.salt += a.n;
    if (k === 'mound') { C.reeds -= MOUND; c.mound = b.c; c.hill = 0; say(s, b.c, `${Name(s, b.c)} raised a mound.`); }
    if (k === 'claim') { trust(s, b.c, a.from, -3); say(s, b.c, `${Name(s, b.c)} claimed an empty mound from ${name(s, a.from)}.`); c.mound = b.c; }
    b.done = true; b.mv = 0; return a;
  }

  /* ---------- barter ---------- */
  const worth = (s, c, g) => { const C = s.clans[c], p = people(s, c); return g === 'grain' ? (C.grain < p ? 2.2 : C.grain < p * 1.6 ? 1.3 : .8) : g === 'reeds' ? (C.reeds < 4 ? 1.9 : 1) : C.salt < 3 ? 2 : 1; };
  const meets = (s, a, b) => mine(s, a).some(x => mine(s, b).some(y => land(x.at).some(i => land(i).includes(y.at))));
  function offers(s, c) {
    if (s.tr[0][c] <= -3 || s.clans[0].traded.includes(c) || !meets(s, 0, c)) return []; const out = [];
    for (const get of GOODS) for (const give of GOODS) if (get !== give) {
      const n = 3, x = Math.max(1, Math.ceil(n * worth(s, c, get) / worth(s, c, give) * (1.1 - s.tr[0][c] * .07)));
      if (s.clans[c][get] >= n + (get === 'grain' ? people(s, c) * .8 : 1) && x <= 8 && s.clans[0][give] >= x) out.push({ give, x, get, n });
    } return out.sort((a, b) => a.x - b.x).slice(0, 3);
  }
  function swap(s, c, o) { const A = s.clans[0], B = s.clans[c]; A[o.give] -= o.x; B[o.give] += o.x; B[o.get] -= o.n; A[o.get] += o.n; A.traded.push(c); trust(s, 0, c, 1); say(s, 0, `You traded with ${name(s, c)}.`); }
  function gift(s, c) { const A = s.clans[0]; if (A.grain < 3 || A.traded.includes(c) || !meets(s, 0, c)) return false; A.grain -= 3; s.clans[c].grain += 3; A.traded.push(c); trust(s, 0, c, 2); say(s, 0, `You shared grain with ${name(s, c)}.`); return true; }

  /* ---------- the turning year ---------- */
  function rest(s) { for (const b of s.bands) { b.mv = 2; b.done = false; } for (const C of s.clans) C.traded = []; }
  function winter(s) {
    return s.clans.map((C, c) => {
      if (C.out) return null; const l = mine(s, c), p = people(s, c), r = { ate: Math.min(p, C.grain), lost: 0, born: 0, rot: 0, kept: 0 }; C.grain -= r.ate;
      for (let need = Math.ceil((p - r.ate) / 2); need > 0 && l.some(b => b.n > 1); need--) { l.reduce((a, b) => b.n > a.n ? b : a).n--; r.lost++; }
      if (!r.lost) { r.born = Math.min(Math.floor(p / 3) + mounds(s, c), Math.floor(C.grain / 2)); C.grain -= r.born * 2; for (let k = 0; k < r.born; k++) l[k % l.length].n++; }
      const use = Math.min(C.salt, Math.ceil(C.grain / 4)); r.kept = Math.min(C.grain, use * 4); r.rot = C.grain - r.kept; C.salt -= use; C.grain = r.kept; return r;
    });
  }
  function flood(s) {
    const C = s.cells, { path, flood: f } = s.next, on = new Set(path), old = s.river, swept = [];
    for (const i of old) { C[i].water = 0; C[i].silt = 4; C[i].h += 1.7; } // an abandoned bed is the best soil there is
    for (const i of path) Object.assign(C[i], { water: 2, silt: 0, field: -1, pan: 0, find: null, hill: 0 }), C[i].h += old.includes(i) ? 0 : -.5;
    for (const i of f) { if (!C[i].pan) C[i].silt = Math.min(4, C[i].silt + 3); C[i].hill = 0; C[i].h += .15; C[i].water = 1; }
    s.river = path;
    for (const b of [...s.bands]) if (C[b.at].water) {
      const lost = Math.min(b.n - 1, Math.ceil(b.n / 3)); let to = -1; const seen = new Set([b.at]), q = [b.at];
      while (q.length && to < 0) for (const j of NB[q.shift()]) if (!seen.has(j)) { seen.add(j); q.push(j); const o = at(s, j); if (!C[j].water && (!o || o.c === b.c)) { to = j; break; } }
      b.n -= lost; swept.push({ c: b.c, lost }); say(s, b.c, `The flood caught ${name(s, b.c)}. ${lost} ${lost === 1 ? 'person was' : 'people were'} lost.`); if (to >= 0) arrive(s, b, to);
    }
    forecast(s); return swept;
  }
  function advance(s) { // every clan has moved: the season turns
    const out = { season: 0 }; rest(s); s.order.push(s.order.shift()); s.turn = 0;
    if (s.season === 3) s.tr = s.tr.map(l => l.map(t => t < 0 ? t + 1 : t)); // grudges fade
    if (s.season === 0) { s.season = 1; for (const c of s.cells) if (c.water === 1) c.water = 0; }
    else if (s.season === 1) s.season = 2;
    else if (s.season === 2) { s.season = 3; for (const c of s.cells) c.field = -1; }
    else { out.winter = winter(s); if (s.year >= s.years) { s.over = best(s); return out; } s.year++; s.season = 0; out.swept = flood(s); }
    look(s); out.season = s.season; return out;
  }

  /* ---------- rivals ---------- */
  function* ai(s, c) {
    const L = LEVEL[s.level], C = s.clans[c]; if (C.out) return; if (L.bonus && s.season === 3) C.grain += Math.floor(people(s, c) / 6);
    const danger = new Set([...s.next.path, ...s.next.flood]);
    for (const id of mine(s, c).map(b => b.id)) {
      const b = s.bands.find(b => b.id === id); if (!b || b.done) continue; if (s.over !== null) return;
      const near = [[b.at, { steps: 0, boat: 0 }], ...reach(s, b)], n = mine(s, c).length, half = b.n >= 8 && n < 7 && s.season !== 2 ? Math.floor(b.n / 2) : 0; let top = null;
      const soil = i => { const l = land(i).filter(j => !s.cells[j].water).map(j => s.season === 3 && s.next.flood.includes(j) ? Math.min(4, s.cells[j].silt + 3) : s.cells[j].silt).sort((x, y) => y - x); return sum(l.slice(0, hands(b))); };
      for (const [i, r] of near) {
        let v = -r.boat * 1.5 - r.steps * .1, k = null;
        if (r.foe) { const o = odds(s, b, r.foe), t = s.tr[c][r.foe.c]; if (!o.win || t >= 3 || o.A < o.D + L.fight || s.year < 2 || (t >= 0 && Math.random() < .85)) continue; v += 5 + r.foe.n / 3 + o.hill * 2; k = 'drive'; }
        else {
          const own = at(s, i); if (own && own !== b) v -= 6 + own.n; if (s.cells[i].find) v += 5;
          for (const a of acts(s, b, i)) {
            if (a.no) continue; let u = 0; if (a.k === 'sow') u = a.n; if (a.k === 'reap') u = a.n * 1.3 - a.theft * (s.tr[c][s.cells[a.l[a.l.length - 1]].field] > 0 ? 9 : 2);
            if (a.k === 'reeds') u = C.reeds < 7 ? 3 + a.n * .5 : .5; if (a.k === 'salt') u = C.salt < 4 ? 2.5 + a.n * .5 : .5;
            if (a.k === 'mound') u = mounds(s, c) < 5 ? 7 + soil(i) * .2 : 3; if (a.k === 'claim') u = s.tr[c][a.from] >= 3 ? -5 : 8;
            if (!k || u > k.u) k = { k: a.k, u };
          } v += k ? k.u : 0;
          if (s.season === 0 || s.season === 3) v += soil(i) * .8; if (s.season === 3 && danger.has(i) && s.cells[i].mound < 0) v -= 30; if (s.season === 2) v += soil(i) * .1;
          k = k?.k;
        }
        if (!top || v > top.v) top = { v, i, k, foe: r.foe };
      }
      if (!top) continue; let m = b; const was = b.at;
      if (top.foe) { drive(s, b, top.foe); yield { i: top.i, hit: top.foe.c === 0 }; continue; }
      if (top.i !== b.at) { const r = move(s, b, top.i, half && !at(s, top.i) ? half : b.n); if (r) m = r.band; yield { i: top.i }; }
      if (top.k) act(s, m, top.k);
      if (m !== b && b.at === was && !b.done) { const a = acts(s, b).filter(a => !a.no && a.k !== 'claim').sort((x, y) => (y.n || 1) - (x.n || 1))[0]; if (s.season === 3 && danger.has(b.at)) { const to = [...reach(s, b)].find(([i, r]) => !r.foe && !danger.has(i)); if (to) move(s, b, to[0]); } else if (a) act(s, b, a.k); }
      yield { i: m.at };
    }
  }
  return { W, H, SEASONS, CLANS, GOODS, LEVEL, MOUND, bind, nb, poly, land, newGame, at, mine, people, mounds, score, name, Name, inSight, reach, acts, odds, move, drive, act, offers, swap, gift, meets, advance, ai, best };
})();
if (typeof module !== 'undefined') module.exports = V;
