/* Crownfall: all the rules of a battle, no drawing. Runs in the page and in Node. */
const R = (() => {
  const L = 1500, HOME = 90, AWAY = L - 90, GATE = [430, L - 430];
  // n: how many come at once. bonus: extra damage against a kind. role: melee | shoot
  const U = {
    spear: { name: 'Spears', cost: 3, n: 3, hp: 75, dmg: 11, rate: .9, reach: 46, speed: 44, bonus: { wolf: 3.6, brute: 1.5, goblin: .7, shaman: .7 }, good: 'wolf' },
    knight: { name: 'Knights', cost: 4, n: 2, hp: 190, dmg: 17, rate: .95, reach: 34, speed: 38, armor: .4, sweep: 3, bonus: { goblin: 2, brute: .6 }, good: 'goblin' },
    archer: { name: 'Archers', cost: 4, n: 3, hp: 48, dmg: 12, rate: 1.25, reach: 290, speed: 42, shot: 'arrow', bonus: { goblin: 1.4 }, good: 'goblin' },
    rider: { name: 'Riders', cost: 5, n: 2, hp: 135, dmg: 16, rate: 1, reach: 40, speed: 98, mount: 1, bonus: { shaman: 3.5, brute: .6, wolf: .8 }, charge: 48, good: 'shaman' },
    catapult: { name: 'Catapult', cost: 6, n: 1, hp: 95, dmg: 40, rate: 3.4, reach: 430, near: 90, speed: 24, shot: 'rock', area: 58, bonus: { brute: 3, wall: 2.4, wolf: .5 }, good: 'brute' },
    goblin: { name: 'Goblins', foe: 1, cost: 3, n: 5, hp: 46, dmg: 8, rate: .75, reach: 30, speed: 56, bonus: { catapult: 1.5 } },
    brute: { name: 'Brutes', foe: 1, cost: 5, n: 2, hp: 270, dmg: 34, rate: 1.7, reach: 40, speed: 27, armor: .35, sweep: 2, bonus: { knight: 2, rider: 1.6 } },
    shaman: { name: 'Dark archers', foe: 1, cost: 4, n: 3, hp: 46, dmg: 12, rate: 1.4, reach: 300, speed: 40, shot: 'dark', bonus: { spear: 2.4 } },
    wolf: { name: 'Werewolves', foe: 1, cost: 5, n: 3, hp: 100, dmg: 15, rate: .9, reach: 38, speed: 104, mount: 1, charge: 34, bonus: { archer: 3, catapult: 3 } },
    troll: { name: 'The Troll King', foe: 1, boss: 1, n: 1, hp: 2300, dmg: 52, rate: 2, reach: 70, speed: 20, armor: .6, sweep: 5, bonus: { wall: 2 } }
  };
  const MINE = ['spear', 'knight', 'archer', 'rider', 'catapult'], WEAK = { goblin: ['knight', 'archer'], brute: ['catapult', 'spear'], shaman: ['rider'], wolf: ['spear'], troll: ['catapult', 'spear'] };
  // each one changes how that soldier fights
  const ELITE = {
    spear: { name: 'Wall of spears', d: 'On Hold, nothing can break through. Charging monsters are stunned.' },
    knight: { name: 'Giant shields', d: 'Knights stop every arrow aimed at anyone behind them.' },
    archer: { name: 'Fire arrows', d: 'Arrows set monsters and walls on fire.' },
    rider: { name: 'Endless charge', d: 'Riders gallop through, turn around and charge again.' },
    catapult: { name: 'Fire barrels', d: 'Shots leave the ground burning.' }
  };
  const HERO = { star: { name: 'Star storm', d: 'Stars crash down on the monsters you tap.' }, gold: { name: 'Golden light', d: 'Heals your whole army and shields it for 5 seconds.' }, wind: { name: 'Frozen wind', d: 'Freezes every monster in sight for 4 seconds.' } };
  // three enemy plans; a battle picks one
  const FOES = {
    pack: { name: 'The Wolf Pack', d: 'Fast werewolves that hunt your archers.', mix: { wolf: 5, goblin: 3, shaman: 1.5, brute: .7 }, face: 'wolf' },
    iron: { name: 'The Iron Horde', d: 'Slow giants in armor. Arrows bounce off.', mix: { brute: 5, goblin: 2.5, shaman: 1.5, wolf: .8 }, face: 'brute' },
    night: { name: 'The Night Archers', d: 'They shoot from far away behind a goblin crowd.', mix: { shaman: 5, goblin: 3.5, wolf: 1, brute: 1 }, face: 'shaman' }
  };
  const RATE = 1.05;
  const LEVEL = { easy: .74, normal: 1, hard: 1.22 };
  function newBattle({ foe, hero = 'star', level = 'normal', rnd = Math.random } = {}) {
    const f = foe || Object.keys(FOES)[Math.floor(rnd() * 3)];
    const s = { t: 0, foe: f, hero, level, rnd, id: 1, men: [], shots: [], fires: [], fx: [], gold: 6, magic: .35, order: 'charge', rally: 0, rallyIn: 0, elite: {}, kills: 0, next: 16, offer: null, over: null, shield: 0, freeze: 0,
      walls: [{ s: 0, k: 'keep', x: HOME, hp: 1500, max: 1500 }, { s: 0, k: 'gate', x: GATE[0], hp: 750, max: 750 }, { s: 1, k: 'gate', x: GATE[1], hp: 1050, max: 1050 }, { s: 1, k: 'keep', x: AWAY, hp: 1600, max: 1600 }], ai: { gold: 5, plan: null, at: 0 }, sent: {} };
    spawn(s, 'knight', GATE[0] + 30); spawn(s, 'archer', GATE[0] - 30); spawn(s, 'goblin', GATE[1] - 60); plan(s); return s;
  }
  function spawn(s, k, x) {
    const u = U[k], side = u.foe ? 1 : 0, hard = side ? LEVEL[s.level] : 1; x ??= side ? AWAY - 20 : HOME + 20;
    for (let i = 0; i < u.n; i++) s.men.push({ id: s.id++, k, s: side, x: x + (side ? 1 : -1) * i * (u.mount ? 36 : 25) + (s.rnd() - .5) * 10, y: ((u.n > 3 ? [2, 0, 3, 1, 4, 5, 6][i] : [1, 0, 2][i] % u.n) + .5) / u.n + (s.rnd() - .5) * .16, hp: u.hp * (side ? .82 + .18 * hard : 1), max: u.hp * (side ? .82 + .18 * hard : 1), cd: .3 + s.rnd() * .5, run: 0, stun: 0, burn: 0, hit: 0, act: 0, go: 0, seed: s.rnd() });
    s.fx.push({ k: 'join', u: k, x });
  }
  const send = (s, k) => { if (s.over || s.offer || s.gold < U[k].cost) return false; s.gold -= U[k].cost; s.sent[k] = (s.sent[k] || 0) + 1; spawn(s, k); return true; };
  const order = (s, o) => { if (o === 'charge' && s.rallyIn <= 0) { s.rally = 6; s.rallyIn = 20; s.fx.push({ k: 'rally' }); } s.order = o; if (o === 'hold') { const f = s.men.filter(m => !m.s && !U[m.k].shot && !U[m.k].mount).map(m => m.x).sort((a, b) => b - a); s.line = Math.max(GATE[0] - 60, f.length ? f[Math.floor(f.length / 4)] : GATE[0] + 60); } };
  // the enemy shows what is coming a few seconds before it arrives
  function plan(s) {
    const mix = { ...FOES[s.foe].mix }, mine = {}; for (const m of s.men) if (!m.s) mine[m.k] = (mine[m.k] || 0) + 1;
    if ((mine.archer || 0) + (mine.catapult || 0) * 2 > 6) mix.wolf += 2; if ((mine.knight || 0) > 4) mix.brute += 1.5; if ((mine.spear || 0) > 5) mix.shaman += 2.5; if ((mine.rider || 0) > 3) mix.goblin += 1.5;
    let r = s.rnd() * Object.values(mix).reduce((a, b) => a + b, 0), k; for (k in mix) if ((r -= mix[k]) <= 0) break; const big = s.t > 60 && s.rnd() < .4 ? 2 : 1; s.ai.plan = { k, n: big }; s.ai.need = U[k].cost * big;
  }
  const alive = (s, side) => s.men.filter(m => m.s === side && m.hp > 0), wall = (s, side) => s.walls.find(w => w.s === side && w.hp > 0 && (w.k === 'gate')) || s.walls.find(w => w.s === side && w.k === 'keep');
  function hurt(s, m, d, by, type) {
    if (m.hp <= 0) return; if (m.wall) { m.hp -= d * (s.t > 200 ? 1.8 : 1); m.hit = .15; if (m.hp <= 0) fall(s, m); return; }
    if (!m.s && s.shield > 0) return; const u = U[m.k]; if (type === 'arrow' && u.armor) d *= u.armor; if (!m.s && s.order === 'hold') d *= .75; m.hp -= d; m.hit = .14; if (!m.s) s.magic = Math.min(1, s.magic + d * .00012);
    if (m.hp <= 0) { s.fx.push({ k: 'die', u: m.k, x: m.x, y: m.y, s: m.s, id: m.id }); if (m.s) { s.kills++; s.magic = Math.min(1, s.magic + .012); s.gold = Math.min(10, s.gold + .12); if (u.boss) s.fx.push({ k: 'bossdown', x: m.x }); if (s.kills >= s.next && !s.over) { const l = MINE.filter(k => !s.elite[k]).sort(() => s.rnd() - .5).slice(0, 3); s.next += 22 + 10 * Object.keys(s.elite).length; if (l.length > 1 && Object.keys(s.elite).length < 3) { s.offer = l; s.fx.push({ k: 'offer' }); } } } }
  }
  function fall(s, w) { w.hp = 0; s.fx.push({ k: 'fall', w: w.k, s: w.s, x: w.x }); if (w.k === 'keep') { s.over = w.s ? 'won' : 'lost'; s.fx.push({ k: s.over }); } else if (w.s) { spawn(s, 'troll', AWAY - 60); s.fx.push({ k: 'boss' }); s.gold = 10; } }
  const choose = (s, k) => { if (!s.offer?.includes(k)) return; s.elite[k] = 1; s.offer = null; s.fx.push({ k: 'elite', u: k }); spawn(s, k, Math.max(HOME + 40, front(s, 0) - 90)); };
  const front = (s, side) => { const l = alive(s, side); if (!l.length) return side ? AWAY : HOME; return side ? Math.min(...l.map(m => m.x)) : Math.max(...l.map(m => m.x)); };
  function magic(s, x) {
    if (s.magic < 1 || s.over || s.offer) return false; s.magic = 0; s.fx.push({ k: 'magic', h: s.hero, x });
    if (s.hero === 'star') for (let i = 0; i < 9; i++) s.shots.push({ k: 'star', s: 0, x: x - 260, y: s.rnd(), x0: x - 260 + (s.rnd() - .5) * 60, x1: x + (s.rnd() - .5) * 210, t: -i * .11, T: .55, d: 95, area: 62 });
    if (s.hero === 'gold') { s.shield = 5; for (const m of alive(s, 0)) m.hp = Math.min(m.max, m.hp + m.max * .6); }
    if (s.hero === 'wind') { for (const m of alive(s, 1)) if (Math.abs(m.x - x) < 420) { m.stun = Math.max(m.stun, U[m.k].boss ? 2.4 : 4); m.ice = m.stun; hurt(s, m, 26, 0); } } return true;
  }
  function blast(s, x, r, d, side, k, burn) { for (const m of s.men) if (m.s !== side && m.hp > 0 && Math.abs(m.x - x) < r) { hurt(s, m, d * (k ? U[k].bonus?.[m.k] || 1 : 1) * (1 - .45 * Math.abs(m.x - x) / r), 0); if (burn) m.burn = 3; if (!U[m.k].boss && d > 30) { m.x += Math.sign(m.x - x || 1) * 12; } } for (const w of s.walls) if (w.s !== side && w.hp > 0 && Math.abs(w.x - x) < r + 34) hurt(s, Object.assign(w, { wall: 1 }), d * (k ? U[k].bonus?.wall || .6 : .5)); }
  function step(s, dt) {
    if (s.over || s.offer) return; s.t += dt; const heat = Math.min(1.9, 1 + s.t / 260); s.gold = Math.min(10, s.gold + dt * .62 * heat); s.magic = Math.min(1, s.magic + dt * .02); for (const k of ['rally', 'rallyIn', 'shield']) s[k] = Math.max(0, s[k] - dt);
    s.ai.gold += dt * RATE * heat * LEVEL[s.level]; if (s.ai.gold >= s.ai.need) { s.ai.gold -= s.ai.need; for (let i = 0; i < s.ai.plan.n; i++) spawn(s, s.ai.plan.k, AWAY - 20 + i * 40); plan(s); }
    const men = [alive(s, 0), alive(s, 1)], wl = [wall(s, 0), wall(s, 1)];
    const shields = s.elite.knight ? men[0].filter(m => m.k === 'knight') : [];
    for (const m of s.men) {
      if (m.hp <= 0) continue; const u = U[m.k], dir = m.s ? -1 : 1; m.hit = Math.max(0, m.hit - dt); m.act = Math.max(0, m.act - dt); m.go = 0; if (m.burn > 0) { m.burn -= dt; hurt(s, m, 11 * dt, 0); if (m.hp <= 0) continue; } if (m.stun > 0) { m.stun -= dt; m.run = 0; continue; } m.cd -= dt;
      const en = men[1 - m.s], w = wl[1 - m.s]; w.wall = 1; let t = null, bd = 1e9;
      for (const e of en) { if (e.hp <= 0) continue; const d = (e.x - m.x) * dir; if (d < -34) continue; const D = Math.abs(d); if (u.near && D < u.near) continue; let v = D; if (u.mount && !m.turn) { if (U[e.k].shot) v -= 170; else if (U[e.k].bonus?.[m.k]) v -= 40; else if (m.run > u.charge) v += 60; } if (v < bd) { bd = v; t = e; } }
      const wd = Math.max(0, (w.x - m.x) * dir - 42); if (!t || (Math.abs(t.x - m.x) > u.reach && wd < Math.abs(t.x - m.x))) { if (wd <= u.reach || !t) t = w; }
      const D = t === w ? wd : Math.abs(t.x - m.x), hold = !m.s && s.order === 'hold';
      if (m.turn) { m.x += -dir * u.speed * 1.2 * dt; m.go = -1; m.back -= dt; if (m.back <= 0) m.turn = 0; m.run = 0; continue; }
      let sp = u.speed * (!m.s && s.rally > 0 ? 1.45 : 1), stop = D <= u.reach * (u.shot ? .96 : 1);
      if (hold && !stop) { const at = s.line - (u.shot ? (m.k === 'catapult' ? 120 : 70) + m.seed * 30 : u.mount ? 130 : m.k === 'spear' ? -14 : 0) - m.y * 12, off = at - m.x; if (Math.abs(off) > 5 && !(D < 80 && !u.shot && off * dir < 0)) { m.x += Math.sign(off) * sp * dt * (u.mount ? .7 : 1); m.go = Math.sign(off); } m.run = 0; continue; }
      // archers do not run past the soldiers in front of them
      if (!stop && u.shot && !m.s) { const f = men[0].filter(q => !U[q.k].shot && q.hp > 0 && !U[q.k].mount); if (f.length && m.x > Math.max(...f.map(q => q.x)) - 50) { m.run = 0; continue; } }
      // nothing walks through a standing gate
      if (!stop) { const nx = m.x + dir * sp * dt; m.x = (w.hp > 0 && (w.x - nx) * dir < 40) ? w.x - dir * 40 : nx; m.go = dir; m.run += sp * dt; continue; }
      if (m.cd > 0) continue; m.cd = u.rate * (hold && u.shot ? .75 : 1) * (.92 + s.rnd() * .16); m.act = .45; let d = u.dmg * (!m.s && s.rally > 0 ? 1.4 : 1) * (t.wall ? u.bonus?.wall || (u.shot ? .45 : 1) : u.bonus?.[t.k] || 1);
      if (u.shot) { const far = Math.abs(t.x - m.x); s.shots.push({ k: u.shot, s: m.s, u: m.k, x0: m.x + dir * 14, y: m.y, x1: t.x + (t.wall ? 0 : (t.go || 0) * U[t.k].speed * .3), y1: t.wall ? .5 : t.y, t: 0, T: (u.shot === 'rock' ? .8 : .35) + far / (u.shot === 'rock' ? 620 : 760), d, on: t.wall ? 0 : t.id, wall: t.wall ? s.walls.indexOf(t) : -1, area: u.area, fire: !m.s && s.elite[m.k] }); s.fx.push({ k: 'loose', u: m.k, x: m.x }); continue; }
      if (u.charge && m.run > 90) { d += u.charge * (!m.s && s.rally > 0 ? 1.4 : 1); s.fx.push({ k: 'crash', x: t.x, y: m.y, s: m.s }); if (!t.wall && !U[t.k].boss) { const brace = U[t.k].bonus?.[m.k] && (t.s || s.order === 'hold'); if (brace) { hurt(s, m, 60, 0); if (s.elite.spear && !t.s) { m.stun = 2.2; } } else { t.x += dir * 24; t.stun = Math.max(t.stun, .35); } } if (!m.s && s.elite.rider && m.hp > 0) { m.turn = 1; m.back = 1.5; } }
      m.run = 0; const near = u.sweep ? en.filter(e => e.hp > 0 && Math.abs(e.x - t.x) < 34).slice(0, u.sweep) : [];
      if (t.wall || !near.length) hurt(s, t, d, m); else for (const e of near) hurt(s, e, u.dmg * (!m.s && s.rally > 0 ? 1.4 : 1) * (u.bonus?.[e.k] || 1), m);
      if (u.boss) { s.fx.push({ k: 'slam', x: t.x }); for (const e of near) { e.x -= 34; e.stun = .5; } } else s.fx.push({ k: 'hit', x: t.wall ? m.x + dir * 30 : t.x, y: m.y, u: m.k, wall: t.wall });
      if (hold && s.elite.spear && m.k === 'spear' && !t.wall && !U[t.k].boss) t.x += 5;
    }
    for (const q of s.shots) { q.t += dt; const k = Math.max(0, q.t / q.T); q.x = q.x0 + (q.x1 - q.x0) * k;
      if (q.k === 'dark' && shields.length && shields.some(m => m.hp > 0 && q.x < m.x + 18 && q.x > m.x - 14 && q.x1 < m.x)) { q.done = 1; s.fx.push({ k: 'block', x: q.x, y: q.y }); continue; }
      if (k < 1) continue; q.done = 1; if (q.area) { blast(s, q.x1, q.area, q.d / (q.k === 'rock' ? 1 : 1), q.s, q.k === 'rock' ? 'catapult' : 0, q.fire); s.fx.push({ k: q.k === 'star' ? 'star' : 'boom', x: q.x1, y: q.y }); if (q.fire) s.fires.push({ x: q.x1, r: 60, t: 5 }); continue; }
      const t = q.wall >= 0 ? s.walls[q.wall] : s.men.find(m => m.id === q.on); if (t && t.hp > 0) { hurt(s, t, q.d, 0, 'arrow'); if (q.fire) { if (t.wall) hurt(s, t, q.d * 1.6); else t.burn = 2.5; } s.fx.push({ k: 'arrowhit', x: t.x, y: q.y }); } }
    s.shots = s.shots.filter(q => !q.done); for (const f of s.fires) { f.t -= dt; for (const m of men[1]) if (m.hp > 0 && Math.abs(m.x - f.x) < f.r) hurt(s, m, 20 * dt * (U[m.k].bonus ? 1 : 1), 0); } s.fires = s.fires.filter(f => f.t > 0);
    // castles shoot back, so nobody can camp there forever
    for (const w of s.walls) { if (w.hp <= 0) continue; w.hit = Math.max(0, (w.hit || 0) - dt); w.cd = (w.cd || 1) - dt; if (w.cd > 0) continue; const e = men[1 - w.s].filter(m => m.hp > 0 && Math.abs(m.x - w.x) < 270).sort((a, b) => Math.abs(a.x - w.x) - Math.abs(b.x - w.x))[0]; if (!e) continue; w.cd = w.k === 'keep' ? .8 : 1.2; s.shots.push({ k: w.s ? 'dark' : 'arrow', s: w.s, x0: w.x, y: e.y, y1: e.y, x1: e.x, t: 0, T: .5, d: 14, on: e.id, wall: -1, high: 1 }); }
    // soldiers of one side make room for each other
    for (const l of men) { l.sort((a, b) => a.x - b.x); for (let i = 1; i < l.length; i++) for (let j = i - 1; j >= 0 && l[i].x - l[j].x < 13; j--) if (Math.abs(l[i].y - l[j].y) < .24 && l[i].stun <= 0 && l[j].stun <= 0) { const p = (13 - (l[i].x - l[j].x)) * .12; l[i].x += p; l[j].x -= p; } }
    for (const m of s.men) m.x = Math.max(HOME - 30, Math.min(AWAY + 60, m.x)); s.men = s.men.filter(m => m.hp > 0);
  }
  return { L, HOME, AWAY, GATE, U, MINE, WEAK, ELITE, HERO, FOES, LEVEL, newBattle, send, order, choose, magic, step, front, alive, wall };
})();
if (typeof module !== 'undefined') module.exports = R;
