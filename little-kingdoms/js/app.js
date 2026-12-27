/* The page: a live canvas world, swipe and drag controls, and a small build sheet. */
{
  const $ = id => document.getElementById(id), KEY = 'little-kingdoms.game', { TW, TH } = Art, cv = $('world'), g = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s = null, demo = true, paused = false, speed = 1, mute = false, sheet = null, share = 1, kinds = [1, 1, 1, 1], picking = -1, hold = null, cam = { x: 0, y: 0, z: 1 }, W = 0, H = 0, clock = 0, pops = [], bits = [], hush = 0, saved = null, setup = { rivals: 2, level: 'normal', size: 'small', points: 15, perks: K.styled('balanced', 15) }, shaping = false, ground = null, dirty = true, tick = 0, sheetKey = '';
  const col = p => p < 0 ? '#a08a74' : K.REALMS[p].color, iso = (x, y) => [(x - y) * TW, (x + y) * TH], seat = l => iso(l.x, l.y);
  const toScreen = ([x, y]) => [(x - cam.x) * cam.z + W / 2, (y - cam.y) * cam.z + H / 2], toWorld = (x, y) => [(x - W / 2) / cam.z + cam.x, (y - H / 2) / cam.z + cam.y];
  const save = () => { if (demo || !s) return; const { fx, ...r } = s; saved = JSON.stringify({ s: { ...r, fx: [] } }); try { localStorage.setItem(KEY, saved); } catch { } };
  let tt; const toast = m => { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1900); };

  /* ---------- small sounds, made on the spot ---------- */
  let ac = null; const beep = (f, d = .09, type = 'triangle', v = .12, to = f) => { if (mute || !ac || demo) return; const o = ac.createOscillator(), a = ac.createGain(), t = ac.currentTime; o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + d); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a).connect(ac.destination); o.start(t); o.stop(t + d); };
  const tune = l => l.forEach((f, i) => setTimeout(() => beep(f, .18), i * 90));

  /* ---------- ground: painted once, repainted when land changes hands ---------- */
  const PAD = 120; let GW = 0, GH = 0, GQ = 1, GN = 0; // the painted ground grows with the map, within what phones allow
  const dia = (c, x, y, k = 1) => { c.beginPath(); c.moveTo(x, y - TH * k); c.lineTo(x + TW * k, y); c.lineTo(x, y + TH * k); c.lineTo(x - TW * k, y); c.closePath(); };
  function paintGround() {
    if (GN !== s.n) { GN = s.n; GW = s.n * TW * 2 + PAD * 2; GH = s.n * TH * 2 + PAD * 2; GQ = Math.min(1.6, Math.sqrt(9e6 / (GW * GH))); ground ||= document.createElement('canvas'); ground.width = GW * GQ; ground.height = GH * GQ; } const c = ground.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, ground.width, ground.height); c.setTransform(GQ, 0, 0, GQ, GQ * GW / 2, GQ * PAD);
    const land = s.tiles.filter(t => t.d >= 0), T = (x, y) => { const t = K.tile(s, x, y); return t && t.d >= 0 ? t : null; };
    for (const [k, f] of [[1.75, '#4fd4f2'], [1.4, '#8ce8f7']]) { c.fillStyle = f; for (const t of land) { const [x, y] = iso(t.x, t.y); c.beginPath(); c.ellipse(x, y + 14, TW * k, TH * k, 0, 0, 7); c.fill(); } }
    for (const t of land) { const [x, y] = iso(t.x, t.y); if (!T(t.x, t.y + 1)) { c.fillStyle = '#e8c27a'; c.beginPath(); c.moveTo(x - TW, y); c.lineTo(x, y + TH); c.lineTo(x, y + TH + 15); c.lineTo(x - TW, y + 15); c.fill(); c.fillStyle = '#6cc24a'; c.fillRect(x - TW, y, 0, 0); } if (!T(t.x + 1, t.y)) { c.fillStyle = '#bd8f4d'; c.beginPath(); c.moveTo(x + TW, y); c.lineTo(x, y + TH); c.lineTo(x, y + TH + 15); c.lineTo(x + TW, y + 15); c.fill(); } }
    for (const t of land) { const [x, y] = iso(t.x, t.y), p = K.owner(s, t); dia(c, x, y, 1.02); c.fillStyle = (t.x + t.y) % 2 ? '#7fd34e' : '#8bdc58'; c.fill(); if (p >= 0) { c.globalAlpha = .2; c.fillStyle = col(p); c.fill(); c.globalAlpha = 1; } if (t.g === 'seat') { dia(c, x, y, .98); c.fillStyle = '#f0d79a'; c.fill(); } }
    c.lineCap = 'round'; c.lineJoin = 'round';
    for (const t of land) { const [x, y] = iso(t.x, t.y), p = K.owner(s, t); for (const [dx, dy, a, b] of [[1, 0, [TW, 0], [0, TH]], [0, 1, [0, TH], [-TW, 0]], [-1, 0, [-TW, 0], [0, -TH]], [0, -1, [0, -TH], [TW, 0]]]) { const o = T(t.x + dx, t.y + dy); if (o && o.d === t.d) continue; const same = o && K.owner(s, o) === p, k = .93; c.beginPath(); c.moveTo(x + a[0] * k, y + a[1] * k); c.lineTo(x + b[0] * k, y + b[1] * k); if (p >= 0 && !same) { c.strokeStyle = '#fff'; c.lineWidth = 6; c.stroke(); c.strokeStyle = col(p); c.lineWidth = 3.5; c.setLineDash([]); c.stroke(); } else { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.setLineDash([3, 6]); c.stroke(); c.setLineDash([]); } } }
  }

  /* ---------- every frame ---------- */
  const armyAt = a => { const A = s.lands[a.r[a.leg]], C = s.lands[a.r[a.leg + 1]] || A; return [A.x + (C.x - A.x) * a.t, A.y + (C.y - A.y) * a.t]; };
  function badge(x, y, n, p, hot, u) { const t = String(Math.max(0, Math.round(n))), ic = u && n >= 1, w = 24 + t.length * 11 + (ic ? 15 : 0); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - w / 2 - 2, y - 13, w + 4, 26, 13); g.fill(); g.fillStyle = hot ? '#f0323c' : col(p); g.beginPath(); g.roundRect(x - w / 2, y - 11, w, 22, 11); g.fill(); g.fillStyle = '#fff'; g.font = '19px "Titan One","Baloo 2",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x + (ic ? 8 : 0), y + 1); if (ic) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x - w / 2 + 11, y, 10, 0, 7); g.fill(); Art.draw(g, 'i:u' + K.strongest(u), x - w / 2 + 11, y, .72); } }
  const UN = ['knight', 'archer', 'rider', 'catapult'];
  function squad(x, y, u, p, dx, fight) { const n = K.tot(u), k = Math.min(9, Math.ceil(n / 2)), who = []; u.forEach((m, i) => { for (let j = Math.round(m / n * k) || (m >= .5 ? 1 : 0); j > 0; j--) who.push(i); }); who.length = Math.min(9, who.length); for (let i = 0; i < who.length; i++) { const r = Math.floor(i / 3), c = i % 3, hop = calm ? 0 : Math.abs(Math.sin(clock * (fight ? 11 : 8) + i * 1.7)) * (fight ? 5 : 3); Art.draw(g, UN[who[i]], x + (c - 1) * 13 + (r % 2) * 5, y + r * 9 - 8 - hop, .72, col(p)); } }
  function label(x, y, t, c) { g.font = '17px "Titan One","Baloo 2",sans-serif'; const w = g.measureText(t).width + 20; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x - w / 2 - 2, y - 14, w + 4, 28, 9); g.fill(); g.fillStyle = c; g.beginPath(); g.roundRect(x - w / 2, y - 12, w, 24, 8); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y + 1); }
  function odds(a, b, u = K.pickOut(s.lands[a], share, kinds)) { // what would happen if you marched right now
    const e = s.lands[b]; if (e.own === 0) return null; if (e.own > 0 && s.rivals[e.own - 1].truce > 0) return { t: 'Truce', c: '#8a6a00', no: 1 }; if (K.tot(u) < 1) return { t: 'Nobody to send', c: '#59698f', no: 1 };
    const r = K.route(s, 0, a, b); if (!r) return null; const f = e.sieges.find(f => f.p === 0), sides = new Set([...(f ? f.sides : []), ...s.armies.filter(x => !x.p && x.r[x.r.length - 1] === b).map(x => x.r[x.r.length - 2]), r[r.length - 2]]).size, all = [...u]; for (const x of s.armies) if (!x.p && x.r[x.r.length - 1] === b) x.u.forEach((n, k) => { all[k] += n; });
    const w = K.forecast(s, 0, all, b, sides); return { ...w, sides, t: w.win ? `Win, ${w.left} left` : `Lose, ${w.foe} hold`, c: w.win ? (w.left < K.tot(all) * .3 ? '#c77b00' : '#1b8a42') : '#c5141f' };
  }
  const vis = l => demo || l.seen;
  function frame() {
    if (dirty) { paintGround(); dirty = false; } const d = devicePixelRatio > 1.5 ? 2 : 1; if (cv.width !== W * d || cv.height !== H * d) { cv.width = W * d; cv.height = H * d; }
    g.setTransform(d, 0, 0, d, 0, 0); g.fillStyle = '#27c3ea'; g.fillRect(0, 0, W, H); g.translate(W / 2, H / 2); g.scale(cam.z, cam.z); g.translate(-cam.x, -cam.y);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.lineCap = 'round'; const far = s.n / 19; for (let i = 0; i < 46 * far; i++) { const x = (i * 397 % (1900 * far)) - 950 * far + (calm ? 0 : Math.sin(clock * .5 + i) * 10), y = (i * 233 % (1100 * far)) - 160; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 9, y - 6, x + 18, y); g.quadraticCurveTo(x + 27, y - 6, x + 36, y); g.stroke(); }
    g.drawImage(ground, -GW / 2, -PAD, GW, GH);
    const pick = sheet?.t && !sheet.t.b && sheet.t.g !== 'seat' || sheet?.t ? sheet.t : null; if (pick) { const [x, y] = iso(pick.x, pick.y); dia(g, x, y, .95); g.fillStyle = 'rgba(255,255,255,.45)'; g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); }
    if (sheet?.d !== undefined) { const [x, y] = seat(s.lands[sheet.d]); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.ellipse(x, y + 2, 46 + (calm ? 0 : Math.sin(clock * 5) * 3), 27, 0, 0, 7); g.stroke(); }
    const list = [], late = [], hx = W / 2 / cam.z + 90, hy = H / 2 / cam.z + 130, inView = (x, y) => Math.abs((x - y) * TW - cam.x) < hx && Math.abs((x + y) * TH - cam.y) < hy;
    for (const t of s.tiles) if (t.d >= 0 && inView(t.x, t.y)) list.push([t.x + t.y, t]); for (const a of s.armies) { const [x, y] = armyAt(a); list.push([x + y + .4, null, a, x, y]); } list.sort((a, b) => a[0] - b[0]);
    for (const [, t, a, ax, ay] of list) {
      if (a) { const [x, y] = iso(ax, ay), near = s.lands[a.r[a.leg]], to = s.lands[a.r[a.leg + 1]]; if (vis(near) && (!to || vis(to)) || a.p === 0) squad(x, y, a.u, a.p); continue; }
      const l = s.lands[t.d], [x, y] = iso(t.x, t.y); if (!vis(l)) continue; const c = col(l.own);
      if (t.g === 'seat') { Art.draw(g, l.wonder > 0 ? 'wonder' : l.castle ? 'castle' : l.camp ? 'camp' : 'seat' + l.lv, x, y, 1, l.camp ? undefined : c); continue; }
      if (t.g === 'lawn') continue; if (!t.b) { Art.draw(g, t.g === 'grass' ? 'grass' + t.v : t.g, x, y); continue; }
      Art.draw(g, t.b, x, y, 1, c);
      if (t.b === 'farm') { const f = l.own ? .8 : t.p / K.B.farm.time, ripe = f >= 1; g.lineCap = 'round'; for (let r = -1; r < 2; r++) for (let q = 0; q < 4; q++) { const X = x - 17 + r * 8 + q * 7.3, Y = y + 1 + r * 4.7 - q * 4.3, h = 3 + f * 13, sw = calm ? 0 : Math.sin(clock * 2 + X * .1) * f * 1.5; g.strokeStyle = ripe ? '#ffb81f' : f > .6 ? '#c5d13c' : '#2fa34a'; g.lineWidth = ripe ? 4.5 : 3; g.beginPath(); g.moveTo(X, Y); g.lineTo(X + sw, Y - h); g.stroke(); } }
      if (t.lv > 1) for (let i = 0; i < t.lv; i++) { g.fillStyle = '#ffc928'; g.strokeStyle = '#a56a00'; g.lineWidth = 1.5; g.beginPath(); g.arc(x - (t.lv - 1) * 5 + i * 10, y + 14, 4, 0, 7); g.fill(); g.stroke(); }
      if (l.own === 0 && t.b === 'barracks' && t.p) { g.fillStyle = '#22305c'; g.beginPath(); g.roundRect(x - 17, y - 48, 34, 7, 3); g.fill(); g.fillStyle = '#5ce07a'; g.beginPath(); g.roundRect(x - 16, y - 47, 32 * Math.min(1, t.p / K.trainTime(s, t)), 5, 2); g.fill(); }
      if (l.own && t.b === 'cottage' && !calm) { g.fillStyle = 'rgba(255,255,255,.6)'; for (let i = 0; i < 2; i++) { const q = (clock * .4 + i * .5 + t.v * .2) % 1; g.beginPath(); g.arc(x + 10 + q * 6, y - 34 - q * 18, 3 + q * 3, 0, 7); g.globalAlpha = 1 - q; g.fill(); } g.globalAlpha = 1; }
    }
    if (!demo) for (const t of s.tiles) if (t.d >= 0 && !s.lands[t.d].seen && inView(t.x, t.y)) { const [x, y] = iso(t.x, t.y); if ((t.x + t.y) % 2 === 0) Art.draw(g, 'cloud', x + (calm ? 0 : Math.sin(clock * .5 + t.x * 2 + t.y) * 4), y - 4, 1.35); }
    // things that float above the world
    if (!demo) for (const t of s.tiles) if (t.b && K.B[t.b].make && t.p >= K.B[t.b].time && K.owner(s, t) === 0) { const [x, y] = iso(t.x, t.y), up = calm ? 0 : Math.sin(clock * 4 + t.x) * 2.5; bubble(x, y - 40 + up, 'i:' + K.B[t.b].make); }
    if (s.cart && !demo) { const [x, y] = iso(s.cart.x, s.cart.y); Art.draw(g, 'cart', x + 24, y + 10); bubble(x + 24, y - 34, 'i:' + s.cart.give, '#ffc928'); }
    s.lands.forEach((l, i) => {
      if (!vis(l)) return; const [x, y] = seat(l), hot = l.sieges.length; l.sieges.forEach((f, k) => { squad(x - 34 + k * 68, y + 16, f.u, f.p, 0, 1); badge(x - 34 + k * 68, y + 46, K.tot(f.u), f.p, 0, f.u); if (f.sides.length > 1) label(x - 34 + k * 68, y + 66, `${f.sides.length} sides`, '#22305c'); });
      if (l.trait) { g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 33, y + 8, 11, 0, 7); g.fill(); Art.draw(g, 'i:' + l.trait, x + 33, y + 8, .72); }
      if (l.wonder > 0) label(x, y - 112, `Wonder: ${Math.ceil(l.wonder)}s`, col(l.own));
      if (l.own === 0 && l.rally >= 0 && sheet?.d === i) { const [rx, ry] = seat(s.lands[l.rally]); g.strokeStyle = '#2f6bff'; g.lineWidth = 5; g.setLineDash([4, 11]); g.beginPath(); g.moveTo(x, y); g.lineTo(rx, ry); g.stroke(); g.setLineDash([]); }
      if (hot && !calm) for (let k = 0; k < 3; k++) { const q = (clock * 2.3 + k / 3) % 1; g.fillStyle = `rgba(255,255,255,${1 - q})`; g.beginPath(); g.arc(x + Math.sin(k * 9 + Math.floor(clock * 2.3 + k / 3) * 5) * 26, y - 6, 5 + q * 12, 0, 7); g.fill(); }
      badge(x, y - (l.wonder > 0 ? 86 : l.castle ? 82 : l.lv > 2 ? 78 : l.lv > 1 ? 62 : 46), K.tot(l.u), l.own, 0, l.u); if (l.own > 0 && s.rivals[l.own - 1].truce > 0) Art.draw(g, 'i:scroll', x - 34, y + 6, .9);
      if (hold?.k === 'send' && hold.from === i && hold.at) { const [mx, my] = hold.to !== undefined ? seat(s.lands[hold.to]) : hold.at; g.strokeStyle = '#fff'; g.lineWidth = 11; g.lineCap = 'round'; g.setLineDash([]); g.beginPath(); g.moveTo(x, y); g.lineTo(mx, my); g.stroke(); g.strokeStyle = hold.to !== undefined ? (s.lands[hold.to].own === 0 ? '#2f6bff' : '#f0323c') : '#9fb0d8'; g.lineWidth = 6; g.setLineDash([12, 10]); g.lineDashOffset = -clock * 40; g.stroke(); g.setLineDash([]); if (hold.to !== undefined) { g.lineWidth = 5; g.beginPath(); g.ellipse(mx, my, 48, 28, 0, 0, 7); g.stroke(); const o = odds(i, hold.to); if (o) late.push(() => label(mx, my - 118, o.t, o.c)); } }
    });
    for (const f of late) f(); for (const p of pops) { const q = p.t / 1.1; g.globalAlpha = Math.min(1, 2 - q * 2); Art.draw(g, 'i:' + p.g, p.x + 13, p.y - 44 - q * 34, .95); g.font = '20px "Titan One","Baloo 2",sans-serif'; g.textAlign = 'right'; g.lineWidth = 5; g.strokeStyle = '#22305c'; g.strokeText('+' + p.n, p.x, p.y - 43 - q * 34); g.fillStyle = '#fff'; g.fillText('+' + p.n, p.x, p.y - 43 - q * 34); g.globalAlpha = 1; }
    for (const b of bits) { g.globalAlpha = Math.max(0, 1 - b.t / b.life); g.fillStyle = b.c; g.beginPath(); g.arc(b.x, b.y, b.r, 0, 7); g.fill(); } g.globalAlpha = 1;
  }
  function bubble(x, y, ic, ring = '#fff') { g.fillStyle = 'rgba(34,48,92,.25)'; g.beginPath(); g.arc(x, y + 3, 17, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 7, y + 12); g.lineTo(x, y + 24); g.lineTo(x + 7, y + 12); g.fill(); g.beginPath(); g.arc(x, y, 17, 0, 7); g.fill(); if (ring !== '#fff') { g.strokeStyle = ring; g.lineWidth = 4; g.stroke(); } Art.draw(g, ic, x, y, 1); }
  const puff = (x, y, c, n = 12) => { if (!calm) for (let i = 0; i < n; i++) { const a = Math.random() * 7, v = 30 + Math.random() * 70; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v * .6 - 40, r: 2 + Math.random() * 4, c, t: 0, life: .5 + Math.random() * .5 }); } };

  let prev = 0; const auto = new Map();
  function loop(now) {
    requestAnimationFrame(loop); const dt = Math.min(.1, (now - prev) / 1000 || 0); prev = now; if (!s || !W) return; clock += dt; if (!demo && (mt -= dt) <= 0) { mt = .2; drawMini(); }
    if (!paused && !s.over) { for (let left = dt * (demo ? 2 : speed); left > 0; left -= .05) K.step(s, Math.min(.05, left)); }
    for (const p of pops) p.t += dt; pops = pops.filter(p => p.t < 1.1); for (const b of bits) { b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 160 * dt; } bits = bits.filter(b => b.t < b.life);
    for (const e of s.fx.splice(0)) event(e); frame(); if ((tick += dt) > .2) { tick = 0; hud(); } if ((hush += dt) > 4) { hush = 0; save(); }
  }
  function event(e) {
    const at = e.d !== undefined ? seat(s.lands[e.d]) : e.x !== undefined ? iso(e.x, e.y) : [0, 0];
    if (e.k === 'taken') { dirty = true; if (vis(s.lands[e.d])) puff(at[0], at[1] - 20, col(e.p), 26); } if (demo) { if (s.over || s.time > 400) attract(); return; }
    if (e.k === 'gain') { pops.push({ x: at[0], y: at[1], g: e.g, n: e.n, t: 0 }); if (!e.quiet) { beep(520 + Math.random() * 160, .08, 'triangle', .1, 900); const r = $('res').querySelector('.' + e.g); if (r) { r.classList.remove('pop'); void r.offsetWidth; r.classList.add('pop'); } } }
    if (e.k === 'built') { puff(at[0], at[1], '#fff2d6', 16); beep(180, .12, 'square', .06, 90); }
    if (e.k === 'march' && e.p === 0) tune([330, 440]);
    if (e.k === 'alarm') { toast(`${s.lands[e.d].name} is under attack!`); tune([440, 330, 440, 330]); }
    if (e.k === 'taken') { const n = s.lands[e.d].name; if (e.p === 0) { toast(`${n} is yours!`); tune([392, 523, 659, 784]); } else if (e.old === 0) { toast(`${n} was lost!`); tune([392, 330, 262]); } if (sheet) refresh(); }
    if (e.k === 'chest') pops.push({ x: at[0], y: at[1], g: 'gold', n: 25, t: -.4 });
    if (e.k === 'held' && (e.p === 0 || e.by === 0)) toast(e.p === 0 ? `${s.lands[e.d].name} held firm!` : 'Your attack was beaten back');
    if (e.k === 'flank') { toast('Flanking attack!'); tune([523, 659]); } if (e.k === 'scroll') toast('A new scroll for your council'); if (e.k === 'hungry') toast('Your army is hungry! Grow more wheat');
    if (e.k === 'truce') { toast(`Truce with the ${K.REALMS[e.p].name}`); tune([392, 494, 587]); } if (e.k === 'broken') toast(`The ${K.REALMS[e.p].name} will remember this`); if (e.k === 'ended') toast(`Your truce with the ${K.REALMS[e.p].name} is over`);
    if (e.k === 'wonder') { toast(e.p ? `The ${K.REALMS[e.p].name} is raising a Wonder! Capture ${s.lands[e.d].name}` : 'Your Wonder begins. Every rival is coming!'); tune([262, 330, 392, 523]); puff(at[0], at[1], '#ffc928', 30); }
    if (e.k === 'fallen') { dirty = true; toast(`The ${K.REALMS[e.p].name} has fallen!`); } if (e.k === 'goal') { toast('Goal complete!'); tune([523, 659, 784, 1046]); }
    if (e.k === 'reveal') puff(at[0], at[1], '#fff', 24); if (e.k === 'cart') toast('A trade cart has arrived');
    if (s.over) { save(); setTimeout(result, 1200); }
  }

  /* ---------- panels ---------- */
  const costs = c => Object.entries(c).map(([k, n]) => `<span class="cost ${s.res[k] < n ? 'no' : ''}">${Art.icon(k)}${n}</span>`).join(' ');
  function hud() {
    $('hud').hidden = demo; if (demo) return;
    if (!$('res').children.length) $('res').innerHTML = [...K.GOODS, 'army'].map(k => `<div class="${k}">${Art.icon(k === 'army' ? 'u0' : k)}<span></span></div>`).join(''); K.GOODS.forEach(k => { const e = $('res').querySelector(`.${k} span`), v = Math.floor(s.res[k]); if (e.textContent !== '' + v) e.textContent = v; });
    const ea = K.eats(s), ae = $('res').querySelector('.army'); ae.firstElementChild.nextElementSibling.innerHTML = `${ea.n}<small>${ea.food ? `eats ${ea.food}` : ''}</small>`; ae.classList.toggle('bad', s.hungry); ae.title = `${ea.n} soldiers eat ${ea.food} wheat every 10 seconds`;
    const lawful = K.LAWS.some((_, i) => { const k = K.nextLaw(s, i); return k >= 0 && s.scrolls > k; }), ct = `<button data-a="council" class="${lawful ? 'go' : ''}">${Art.icon('scroll')} Council ${s.scrolls}</button><button data-a="rivals">${Art.icon('flag')} Rivals</button>`; if ($('court').dataset.h !== ct) { $('court').innerHTML = ct; $('court').dataset.h = ct; }
    const n = [-1, 0, ...s.rivals.map(r => r.p)].map(p => [p, K.mine(s, p).length]).filter(x => x[1]); $('lands').innerHTML = n.sort((a, b) => (a[0] < 0 ? 9 : a[0]) - (b[0] < 0 ? 9 : b[0])).map(([p, k]) => `<i style="flex:${k};background:${p < 0 ? '#d9d2c4' : col(p)}" title="${p < 0 ? 'Free lands' : K.REALMS[p].name}: ${k}"></i>`).join('');
    const q = K.GOALS[s.goal], gh = q ? `${q.t} <b>${Object.entries(q.gift).map(([k, v]) => `${Art.icon(k)}+${v}`).join(' ')}</b><u><i style="width:${Math.min(100, K.progress(s, q) / q.n * 100)}%"></i></u>` : `Capture every rival castle, or raise a Wonder: <b>${s.rivals.filter(r => !r.out).length} left</b>`; if ($('goal').dataset.h !== gh) { $('goal').innerHTML = gh; $('goal').dataset.h = gh; }
    $('bp').innerHTML = `<svg viewBox="-12 -12 24 24">${Art.icon(paused ? 'play' : 'pause').replace(/<\/?svg[^>]*>/g, '')}</svg>`; $('bs').textContent = speed + '×'; $('bm').innerHTML = `<svg viewBox="-12 -12 24 24">${Art.icon(mute ? 'quiet' : 'sound').replace(/<\/?svg[^>]*>/g, '')}</svg>`;
    if (sheet) refresh();
  }
  const head = (t, d) => `<header><div><h2>${t}</h2><p>${d}</p></div><button data-a="close" aria-label="Close">✕</button></header>`;
  function refresh() {
    let h = ''; const { t, d } = sheet;
    if (sheet.council) h = head('Your council', `You have ${s.scrolls} scroll${s.scrolls === 1 ? '' : 's'}. Earn them by capturing lands, growing towns, and one every 75 seconds.`) + `<div class="paths">${K.LAWS.map((L, i) => { const n = K.nextLaw(s, i); return `<section><h3>${L.path}</h3>${L.laws.map(([k, name, d], j) => j === n ? `<button class="${s.scrolls > j ? 'go' : ''}" data-a="law:${i}" ${s.scrolls > j ? '' : 'disabled'}><b>${name}</b><small>${d}</small><span>${Art.icon('scroll')}${j + 1}</span></button>` : `<div class="${s.laws[k] ? 'done' : ''}"><b>${name}</b><small>${d}</small></div>`).join('')}</section>`; }).join('')}</div>`;
    else if (sheet.rivals) h = head('Rivals', 'Each one fights in its own way. A truce keeps you both from attacking.') + (K.spent(s.perks) ? `<section class="foe" style="--c:${col(0)}"><h3>Your kingdom</h3><div class="traits">${strengths(s.perks)}</div></section>` : '') + s.rivals.map(r => { const c = { gold: K.truceCost(s, r.p) }, M = K.TEMPER[r.temper], others = s.rivals.filter(q => q !== r && !q.out); return `<section class="foe" style="--c:${col(r.p)}"><h3>${K.REALMS[r.p].name}</h3><p>${r.out ? 'Defeated.' : `<b>${r.style ? K.STYLES[r.style].name + ', ' + M.name.toLowerCase() : M.name}.</b> ${M.d}`}</p>${r.out ? '' : `<div class="traits">${strengths(r.perks)}</div>`}${r.out ? '' : r.truce > 0 ? `<p><b>Truce for ${Math.ceil(r.truce)} seconds.</b></p><div class="row">${others.map(q => `<button data-a="incite:${r.p}:${q.p}" ${s.res.gold >= 20 && r.focusFor <= 0 ? '' : 'disabled'}>Ask them to attack ${K.REALMS[q.p].name} <span class="cost">${Art.icon('gold')}20</span></button>`).join('')}<button data-a="betray:${r.p}">Break the truce</button></div>` : `<button data-a="truce:${r.p}" ${K.can(s, c) && !K.wonderOf(s, 0) ? '' : 'disabled'}>Buy a truce ${costs(c)}</button>`}</section>`; }).join('');
    else if (sheet.cart) { const c = s.cart; if (!c) return close(); h = head('Trade cart', `The trader leaves in ${Math.ceil(c.left)} seconds.`) + `<button class="go" data-a="deal" ${K.can(s, { [c.want]: c.n }) ? '' : 'disabled'}>Give ${c.n} ${Art.icon(c.want)} and get ${c.m} ${Art.icon(c.give)}</button>`; }
    else if (d !== undefined) {
      const l = s.lands[d], up = K.SEAT[l.lv + 1], kind = l.castle ? 'Castle' : l.camp ? 'Goblin camp' : K.SEAT[l.lv].name;
      const trait = l.trait ? `<p>${Art.icon(l.trait)} <b>${K.TRAITS[l.trait].name}.</b> ${K.TRAITS[l.trait].d}</p>` : '', whole = l.u.map(n => Math.floor(n + .01));
      const who = u => `<div class="row kinds">${K.UNITS.map((U, k) => `<button data-a="kind:${k}" aria-pressed="${!!kinds[k]}" aria-label="${U.many}">${Art.icon('u' + k)}${u[k]}</button>`).join('')}<button data-a="share">${share === 1 ? 'All' : 'Half'}</button></div>`;
      if (l.own === 0) {
        const c = up && K.seatCost(s, l.lv + 1), f = l.sieges[0], wc = K.price(s, K.WONDER.cost);
        h = head(l.name, `${kind}, ${Math.round(K.tot(l.u))} of ${K.SEAT[l.lv].cap} soldiers. Walls ${K.wall(s, d).toFixed(1)}×. Choose who marches, then drag.`) + (f ? `<p><b>Under attack</b> by ${Math.round(K.tot(f.u))} of the ${K.REALMS[f.p]?.name}.</p>` : '') + who(whole) + trait + `<div class="row"><button data-a="rally">${l.rally >= 0 ? `Stop sending to ${s.lands[l.rally].name}` : 'Send new soldiers to…'}</button><button data-a="train">Training: ${s.train ? 'on' : 'off'}</button></div>` + (up ? `<button class="${K.can(s, c) ? 'go' : ''}" data-a="raise" ${K.can(s, c) ? '' : 'disabled'}>Grow into a ${up.name.toLowerCase()} ${costs(c)}</button><p>${l.lv === 1 ? 'Towns gather for you, hold 30 soldiers and earn a scroll.' : 'Cities hold 60 soldiers, earn a scroll and can raise a Wonder.'}</p>` : l.wonder > 0 ? `<p><b>The Wonder needs ${Math.ceil(l.wonder)} more seconds.</b> Hold this city.</p>` : `<button class="${K.can(s, wc) ? 'go' : ''}" data-a="wonder" ${K.can(s, wc) && !K.wonderOf(s, 0) ? '' : 'disabled'}>Raise a Wonder ${costs(wc)}</button><p>Hold this city for ${K.WONDER.time} seconds and you win. All truces end, and every rival will come for it.</p>`);
      } else {
        const best = K.mine(s, 0).filter(i => K.route(s, 0, i, d)).sort((a, b) => K.tot(s.lands[b].u) - K.tot(s.lands[a].u))[0], o = best === undefined ? null : odds(best, d), n = best === undefined ? 0 : K.tot(K.pickOut(s.lands[best], share, kinds)), f = l.sieges.find(f => f.p === 0);
        h = head(l.name, `${kind} ${l.own < 0 ? (l.camp ? 'guarding a treasure' : 'with no ruler') : `of the ${K.REALMS[l.own].name}`}. Walls ${K.wall(s, d).toFixed(1)}×.`) + `<div class="row foes">${K.UNITS.map((U, k) => whole[k] ? `<span>${Art.icon('u' + k)}${whole[k]} ${whole[k] === 1 ? U.name.toLowerCase() : U.many}</span>` : '').join('')}</div>` + trait + (f ? '<button data-a="retreat">Pull your army back</button>' : '') + (best === undefined ? '<p>Take a land next to it first.</p>' : who(s.lands[best].u.map(n => Math.floor(n + .01))) + `<button class="red" data-a="attack:${best}" ${o?.no || !n ? 'disabled' : ''}>Send ${n} from ${s.lands[best].name}</button>${o ? `<p><b style="color:${o.c}">${o.t}.</b> ${o.no ? '' : o.sides > 1 ? `Attacking from ${o.sides} sides.` : 'Attack from a second side to hit harder.'}${!o.no && K.wall(s, d) > 1.8 ? ' Catapults would help against these walls.' : ''}</p>` : ''}`);
      }
    } else if (t.b) {
      const b = K.B[t.b], c = t.lv < 3 ? K.up(s, t.b, t.lv + 1) : null, nh = K.helpers(s, t), l = s.lands[t.d];
      h = head(`${b.name}, level ${t.lv}`, b.make ? `Makes ${K.yieldOf(s, t)} ${b.make} every ${b.time} seconds.` : t.b === 'barracks' ? `One soldier every ${K.trainTime(s, t).toFixed(1)} seconds.` : b.d);
      if (t.b === 'barracks') h += `<div class="shop duo">${K.UNITS.map((U, k) => `<button data-a="drill:${k}" aria-pressed="${(t.u || 0) === k}">${Art.icon('u' + k)}${U.name}<small>${U.d}</small>${K.perk(s, 0, ['knight', 'archer', 'rider', 'cat'][k]) ? `<small class="up">+${K.perk(s, 0, ['knight', 'archer', 'rider', 'cat'][k]) * 12}% strength</small>` : ''}<span>${costs(K.unitCost(s, k))}</span></button>`).join('')}</div>`;
      if (b.make || t.b === 'barracks') h += `<p>${nh ? `<b>${nh} helpful neighbour${nh > 1 ? 's' : ''}: +${nh * (t.b === 'barracks' ? 25 : 20)}%.</b> ` : ''}${t.b === 'barracks' ? 'A forge on a touching plot speeds up training.' : t.b === 'cottage' ? 'Each touching cottage or market adds 20%.' : `Each touching ${b.name.toLowerCase()} adds 20%.`}${l.trait === b.make && b.make ? ` ${K.TRAITS[l.trait].name} add half again.` : ''}</p>`;
      h += (c ? `<button class="${K.can(s, c) ? 'go' : ''}" data-a="up" ${K.can(s, c) ? '' : 'disabled'}>Upgrade ${costs(c)}</button>` : '<p>Fully upgraded.</p>') + `<button data-a="raze">Clear this plot</button>`;
    }
    else { const on = Object.entries(K.B).filter(([, b]) => b.on === t.g); h = head({ grass: 'Build on this plot', forest: 'Woodland', rock: 'Rocky ground' }[t.g], on.length > 1 ? 'Pick something to build.' : on[0][1].d) + `<div class="shop">${on.map(([k, b]) => `<button data-a="build:${k}" ${K.can(s, K.cost(s, k)) ? '' : 'disabled'} title="${b.d}"><canvas width="192" height="168" data-s="${k}"></canvas>${b.name}<small>${b.gives}</small><span>${costs(K.cost(s, k))}</span></button>`).join('')}</div>`; }
    if (h === sheetKey || press && sheetKey) return; const top = $('sheet').scrollTop; sheetKey = h; $('sheet').innerHTML = h; $('sheet').hidden = false; $('sheet').scrollTop = top;
    for (const c of $('sheet').querySelectorAll('canvas')) { const x = c.getContext('2d'); x.scale(2.6, 2.6); Art.draw(x, c.dataset.s, 37, 46, .95, col(0)); }
  }
  const redraw = () => { press = false; refresh(); };
  const open = o => { sheet = o; sheetKey = ''; refresh(); const at = o.t || (o.d !== undefined ? s.lands[o.d] : s.cart); if (sheet && at) { const y = toScreen(iso(at.x, at.y))[1], max = $('sheet').offsetTop - 40; if (y > max) cam.y += (y - max) / cam.z; } }, close = () => { sheet = null; $('sheet').hidden = true; };

  /* ---------- touch: swipe to gather, drag to march, otherwise look around ---------- */
  function hit(px, py) {
    const [x, y] = toWorld(px, py); let best = null;
    if (s.cart) { const [cx, cy] = iso(s.cart.x, s.cart.y); if (Math.abs(x - cx - 24) < 24 && y > cy - 54 && y < cy + 18) return { cart: true }; }
    s.lands.forEach((l, i) => { if (!l.seen) return; const [cx, cy] = seat(l); if ((Math.abs(x - cx) / TW + Math.abs(y - cy) / TH < 1 || Math.abs(x - cx) < 23 && y < cy && y > cy - (l.castle ? 97 : l.lv > 2 ? 92 : l.lv > 1 ? 76 : 60))) { const v = Math.hypot(x - cx, y - cy + 15); if (!best || v < best.v) best = { d: i, v }; } });
    const ready = s.tiles.find(t => { if (!t.b || !K.B[t.b].make || K.owner(s, t) !== 0 || t.p < K.B[t.b].time) return false; const [cx, cy] = iso(t.x, t.y); return Math.hypot(x - cx, y - cy + 40) < 21 || Math.abs(x - cx) / TW + Math.abs(y - cy) / TH < 1; }); if (ready && !(best && best.v < 22)) return { t: ready, ready: true }; if (best) return { d: best.d };
    const tx = Math.round((x / TW + y / TH) / 2), ty = Math.round((y / TH - x / TW) / 2), t = K.tile(s, tx, ty); return t && t.d >= 0 ? { t } : {};
  }
  let press = false; $('sheet').addEventListener('pointerdown', () => { press = true; }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { press = false; }, 60)); // never redraw a panel under a finger
  const pts = new Map(); let span = 0, moved = 0;
  cv.addEventListener('pointerdown', e => {
    if (demo || !s || s.over) return; ac ||= new (window.AudioContext || window.webkitAudioContext)(); pts.set(e.pointerId, [e.clientX, e.clientY]); span = 0; if (pts.size > 1) { hold = { k: 'pan' }; moved = 99; return; } moved = 0; const h = hit(e.clientX, e.clientY);
    hold = h.ready ? { k: 'swipe' } : h.d !== undefined && s.lands[h.d].own === 0 ? { k: 'send', from: h.d } : { k: 'pan' }; hold.h = h; if (h.ready) K.gather(s, h.t);
  });
  addEventListener('pointermove', e => {
    const o = pts.get(e.pointerId); if (!o || !hold) return; const dx = e.clientX - o[0], dy = e.clientY - o[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.hypot(dx, dy);
    if (hold.k === 'swipe') { const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 12)); for (let i = 1; i <= n; i++) { const h = hit(o[0] + dx * i / n, o[1] + dy * i / n); if (h.ready) K.gather(s, h.t); } return; }
    if (moved < 8) return; if (hold.k === 'send') { hold.at = toWorld(e.clientX, e.clientY); $('toast').classList.remove('on'); const h = hit(e.clientX, e.clientY), d = h.d ?? (h.t && s.lands[h.t.d].seen ? h.t.d : undefined); hold.to = d !== undefined && d !== hold.from && K.route(s, 0, hold.from, d) ? d : undefined; return; }
    cam.x -= dx / cam.z / pts.size; cam.y -= dy / cam.z / pts.size; if (pts.size === 2) { const [a, b] = [...pts.values()], q = Math.hypot(a[0] - b[0], a[1] - b[1]); if (span) zoom(q / span); span = q; } limit();
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => {
    if (!pts.delete(e.pointerId) || !hold || pts.size) return; const h = hold; hold = null; if (n !== 'pointerup' || !s) return;
    if (h.k === 'send' && moved >= 8) { if (h.to !== undefined) { if (!K.send(s, 0, h.from, h.to, K.pickOut(s.lands[h.from], share, kinds))) toast(s.lands[h.to].own > 0 && s.rivals[s.lands[h.to].own - 1].truce > 0 ? 'You have a truce with them' : 'Someone must stay home'); } return; }
    if (h.k === 'swipe' || moved >= 8) return; const q = h.h;
    if (q.cart) return open({ cart: 1 }); if (q.d !== undefined && picking < 0) return open({ d: q.d }); if (picking >= 0) { const to = q.d ?? q.t?.d, from = picking; picking = -1; if (to !== undefined && to !== from && s.lands[to].own === 0) { s.lands[from].rally = to; s.lands[from].rallyIn = 0; toast(`New soldiers will march to ${s.lands[to].name}`); } else toast('Rally cancelled'); return close(); } if (q.t && q.t.g !== 'lawn' && K.owner(s, q.t) === 0) return open({ t: q.t }); if (q.t && s.lands[q.t.d].seen) return open({ d: q.t.d }); close();
  });
  const zoom = k => { cam.z = Math.max(Math.max(.2, .42 * 19 / s.n), Math.min(2, cam.z * k)); }, limit = () => { const q = s.n / 19; cam.x = Math.max(-560 * q, Math.min(560 * q, cam.x)); cam.y = Math.max(20, Math.min(740 * q, cam.y)); };
  cv.addEventListener('wheel', e => { e.preventDefault(); if (!demo) zoom(e.deltaY > 0 ? .9 : 1.1); }, { passive: false });
  const DO = {
    close, zoom: k => zoom(+k), pause() { paused = !paused; hud(); }, speed() { speed = speed % 3 + 1; hud(); }, mute() { mute = !mute; hud(); }, share() { share = share === 1 ? .5 : 1; redraw(); }, train() { s.train = !s.train; redraw(); },
    build(b) { if (K.build(s, sheet.t, b)) close(); hud(); }, up() { K.upgrade(s, sheet.t); hud(); }, raze() { K.raze(s, sheet.t); close(); }, raise() { K.raise(s, sheet.d); hud(); }, deal() { if (K.deal(s)) { tune([523, 784]); close(); } }, attack(i) { if (K.send(s, 0, +i, sheet.d, K.pickOut(s.lands[i], share, kinds))) close(); },
    kind(k) { kinds[k] = kinds[k] ? 0 : 1; if (!kinds.some(x => x)) kinds = [1, 1, 1, 1]; redraw(); }, drill(k) { K.drillAs(s, sheet.t, +k); redraw(); }, council() { open({ council: 1 }); }, rivals() { open({ rivals: 1 }); }, law(p) { if (K.pass(s, +p)) { tune([523, 659, 784]); toast('The law is passed'); hud(); } }, truce(p) { K.truce(s, +p); hud(); }, betray(p) { K.betray(s, +p); hud(); }, incite(p, q) { if (K.incite(s, +p, +q)) toast(`The ${K.REALMS[p].name} will march on the ${K.REALMS[q].name}`); hud(); },
    rally() { const l = s.lands[sheet.d]; if (l.rally >= 0) { l.rally = -1; refresh(); } else { picking = sheet.d; close(); toast('Now tap the land they should march to'); } }, wonder() { K.wonder(s, sheet.d); hud(); }, retreat() { K.retreat(s, sheet.d); close(); },
    set(k, v) {
      const was = setup.points; setup[k] = isNaN(v) ? v : +v; setup.rivals = Math.min(setup.rivals, K.SIZES[setup.size].most);
      if (k === 'points') { const st = Object.keys(K.STYLES).find(q => same(setup.perks, K.styled(q, was))); if (st) setup.perks = K.styled(st, setup.points); else trim(); }
      keep(); title();
    }, shape() { shaping = true; kingdom(); $('cover').scrollTop = 0; }, unshape() { shaping = false; title(); $('cover').scrollTop = 0; }, style(k) { setup.perks = K.styled(k, setup.points); keep(); kingdom(); }, blank() { setup.perks = {}; keep(); kingdom(); },
    perk(k, n) { const P = K.PERKS[k], v = (setup.perks[k] || 0) + +n; if (v < 0 || v > P.max || +n > 0 && K.spent(setup.perks) + P.cost > setup.points) return; if (v) setup.perks[k] = v; else delete setup.perks[k]; keep(); kingdom(); }, resume() { if (saved && load(saved)) play(); }, title() { shaping = false; attract(); title(); $('cover').scrollTop = 0; },
    start() { shaping = false; speed = 1; s = K.newGame(setup); play(); save(); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { } const [f, ...a] = b.dataset.a.split(':'); press = false; const at = b.dataset.a, focused = document.activeElement === b; DO[f](...a); if (focused && !b.isConnected) document.querySelector(`#cover [data-a="${at}"]:not([disabled])`)?.focus({ preventScroll: true }); });
  addEventListener('keydown', e => { if (e.key === ' ' && !demo && e.target === document.body) { e.preventDefault(); DO.pause(); } if (e.key === 'Escape') close(); });

  /* ---------- title, result, saving ---------- */
  function play() { demo = false; paused = false; picking = -1; dirty = true; pops = []; bits = []; close(); $('cover').hidden = true; const h = s.lands[K.mine(s, 0).includes(s.home) ? s.home : K.mine(s, 0)[0] ?? s.home];[cam.x, cam.y] = seat(h); cam.y -= 10; cam.z = W < 600 ? .95 : 1.2; hud(); if (s.over) result(); }
  function attract() { demo = true; s = K.newGame({ rivals: 3, level: 'hard' }); s.lands[s.home].own = -1; s.lands[s.home].castle = false; dirty = true; cam.x = 0; cam.y = W < 600 ? 470 : 420; cam.z = Math.max(W / 1250, H / 1000, .45); $('hud').hidden = true; }
  function title() { const seg = (k, n, o) => `<div>${n}<div class="seg">${o.map(([v, t]) => `<button data-a="set:${k}:${v}" aria-pressed="${setup[k] === v}">${t}</button>`).join('')}</div></div>`, c = $('cover'); let old = null; try { old = saved && !JSON.parse(saved).s.over; } catch { }
    c.innerHTML = `<div class="box"><h1>Little Kingdoms</h1><p>Grow your farms, build your towns, and outsmart your rivals to rule the island.</p>${old ? '<button class="go big" data-a="resume">Continue</button>' : ''}<button class="${old ? '' : 'go'} big" data-a="shape">${old ? 'New game' : 'Play'}</button><div class="opts">${seg('size', 'Map size', Object.entries(K.SIZES).map(([k, z]) => [k, z.name]))}${seg('rivals', 'Rival kingdoms', Array.from({ length: K.SIZES[setup.size].most }, (_, i) => [i + 1, i + 1]))}${seg('points', 'Battle points for everyone', [[10, 10], [15, 15], [20, 20]])}${seg('level', 'Difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']])}</div><p>${{ small: 'Small: a quick match.', medium: 'Medium: room for a longer plan.', large: 'Large: a long war. Your game saves as you go.', huge: 'Huge: an epic to play over several sittings.' }[setup.size]}</p><div class="how"><div><b>Swipe to gather</b>Run a finger over anything with a bubble.</div><div><b>Tap to build</b>Every empty plot you own can hold something.</div><div><b>Drag to conquer</b>Pull from your castle to a village. You see who would win before you let go.</div><div><b>Pause to plan</b>You can build and give orders while the game is paused.</div></div></div>`; c.hidden = false; }
  const same = (a, b) => Object.keys(K.PERKS).every(k => (a[k] || 0) === (b[k] || 0)), keep = () => { try { localStorage.setItem(KEY + '.setup', JSON.stringify(setup)); } catch { } };
  const trim = () => { for (const k of Object.keys(setup.perks).reverse()) while (setup.perks[k] && K.spent(setup.perks) > setup.points) if (!--setup.perks[k]) delete setup.perks[k]; };
  function recall() { // the last kingdom you shaped, checked against what the game knows today
    try { const o = JSON.parse(localStorage.getItem(KEY + '.setup')); if (!o) return; if (K.SIZES[o.size]) setup.size = o.size; if (K.LEVEL[o.level]) setup.level = o.level; if ([10, 15, 20].includes(o.points)) setup.points = o.points; setup.rivals = Math.max(1, Math.min(K.SIZES[setup.size].most, o.rivals | 0)); setup.perks = {}; for (const k in o.perks) if (K.PERKS[k] && o.perks[k] > 0) setup.perks[k] = Math.min(K.PERKS[k].max, o.perks[k] | 0); trim(); } catch { }
  }
  const strengths = b => Object.entries(b).filter(([, n]) => n).sort((x, y) => y[1] - x[1]).map(([k, n]) => `<span>${Art.icon(K.PERKS[k].icon)}<b>${K.PERKS[k].name}</b> ${K.PERKS[k].by ? `+${n * K.PERKS[k].by}%` : n}</span>`).join('');
  function kingdom() { // spend battle points before the match
    const left = setup.points - K.spent(setup.perks), groups = [...new Set(Object.values(K.PERKS).map(P => P.group))], c = $('cover');
    c.innerHTML = `<div class="box shape"><header><button data-a="unshape" aria-label="Back">←</button><h2>Shape your kingdom</h2><div class="left" role="status"><b>${left}</b> point${left === 1 ? '' : 's'} left</div></header>
      <p>Your rivals get ${setup.points} points too, and each spends them in a different way.</p>
      <div class="styles">${Object.entries(K.STYLES).map(([k, q]) => `<button data-a="style:${k}" aria-pressed="${same(setup.perks, K.styled(k, setup.points))}">${q.name}</button>`).join('')}<button data-a="blank">Start from zero</button></div>
      ${groups.map(G => `<h3>${G}</h3><div class="perks">${Object.entries(K.PERKS).filter(([, P]) => P.group === G).map(([k, P]) => { const n = setup.perks[k] || 0; return `<div class="${n ? 'on' : ''}">${Art.icon(P.icon)}<div><b>${P.name}</b><small>${n ? P.d(n) : `${P.d(1)}${P.cost > 1 ? ` (${P.cost} points)` : ''}`}</small><i>${Array.from({ length: P.max }, (_, i) => `<u class="${i < n ? 'on' : ''}"></u>`).join('')}</i></div><button data-a="perk:${k}:-1" aria-label="Less: ${P.name}" ${n ? '' : 'disabled'}>−</button><button data-a="perk:${k}:1" aria-label="More: ${P.name}" ${n < P.max && left >= P.cost ? '' : 'disabled'}>+</button></div>`; }).join('')}</div>`).join('')}
      <footer><button class="go big" data-a="start">${left ? `Play with ${left} unspent` : 'Play'}</button></footer></div>`; c.hidden = false;
  }
  /* ---------- the small map ---------- */
  const mini = $('mini'), mg = mini.getContext('2d'); let mt = 0;
  function drawMini() {
    mini.hidden = s.size === 'small' || !$('sheet').hidden; if (mini.hidden) return; const w = 132, h = 84, k = 2; if (mini.width !== w * k) { mini.width = w * k; mini.height = h * k; }
    const u = w / (s.n * 2), v = h / (s.n * 2); mg.setTransform(k, 0, 0, k, 0, 0); mg.clearRect(0, 0, w, h);
    for (const t of s.tiles) if (t.d >= 0) { const l = s.lands[t.d]; mg.fillStyle = !l.seen ? '#fff' : l.own < 0 ? '#8bdc58' : col(l.own); mg.fillRect(w / 2 + (t.x - t.y - 1) * u, (t.x + t.y) * v, u * 2.1, v * 2.1); }
    for (const l of s.lands) if (l.seen && (l.castle || l.wonder > 0 || l.sieges.length)) { mg.fillStyle = l.sieges.length ? '#f0323c' : '#fff'; mg.strokeStyle = '#22305c'; mg.lineWidth = 1.5; mg.beginPath(); mg.arc(w / 2 + (l.x - l.y) * u, (l.x + l.y + 1) * v, 3, 0, 7); mg.fill(); mg.stroke(); }
    mg.strokeStyle = '#22305c'; mg.lineWidth = 2; const X = w / 2 + cam.x / TW * u, Y = cam.y / TH * v, a = W / cam.z / TW * u, b = H / cam.z / TH * v; mg.strokeRect(X - a / 2, Y - b / 2, a, b);
  }
  const jump = e => { const r = mini.getBoundingClientRect(); cam.x = ((e.clientX - r.left) / r.width - .5) * s.n * 2 * TW; cam.y = (e.clientY - r.top) / r.height * s.n * 2 * TH; limit(); drawMini(); };
  mini.addEventListener('pointerdown', e => { mini.setPointerCapture(e.pointerId); jump(e); }); mini.addEventListener('pointermove', e => { if (e.buttons) jump(e); });
  function result() { if (demo) return; close(); const c = $('cover'), m = Math.floor(s.time / 60), won = s.over === 'won'; c.innerHTML = `<div class="box"><h1>${won ? 'The island is yours!' : 'Your kingdom fell'}</h1><p>${s.why ? (won ? 'Your Wonder stands above the clouds. ' : 'A rival finished their Wonder. ') : ''}${m} min ${Math.floor(s.time % 60)} sec. You captured ${s.stat.taken || 0} lands and trained ${s.stat.knights || 0} soldiers.</p><button class="go big" data-a="title">Play again</button></div>`; c.hidden = false; }
  function load(t) { try { const d = JSON.parse(t); if (d.s.v > 3) return false; s = K.modernise(d.s); saved = t; return true; } catch { return false; } }
  const size = () => { W = cv.clientWidth; H = cv.clientHeight; if (demo && s) cam.z = Math.max(W / 1250, H / 1000, .45); }, ro = new ResizeObserver(size); ro.observe(cv);
  document.addEventListener('visibilitychange', () => { if (document.hidden) { save(); if (!demo && s && !s.over) { paused = true; hud(); } } });
  function boot(d) { recall(); size(); let t = d?.saved; try { t ||= localStorage.getItem(KEY); } catch { } if (t && d?.saved && load(t)) { play(); paused = true; } else { saved = t; attract(); title(); } for (const c of [0, 1, 2, 3, 4, 5]) for (const n of ['farm', 'lumber', 'quarry', 'cottage', 'barracks', 'market', 'tower', 'forge', 'seat1', 'seat2', 'seat3', 'castle', 'wonder', ...UN]) Art.sprite(n, col(c)); requestAnimationFrame(loop); }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ saved: demo ? null : saved })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
