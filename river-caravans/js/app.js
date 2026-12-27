/* The page: one map, one card. Tap a wagon, see what it can do with its season. */
{
  const $ = id => document.getElementById(id), KEY = 'river-caravans.game', ic = Art.icon, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s = null, sel = null, foe = null, plot = -1, part = 0, busy = false, undo = [], saved = null, report = null, run = 0, mark = 0, cam = { x: V.W / 2, y: V.H / 2, w: 0 };
  const setup = { clan: 0, rivals: 2, level: 'fair', years: 6 };
  const col = c => V.CLANS[s.clans[c].k].color, me = () => s.clans[0], band = () => s.bands.find(b => b.id === sel), can = () => !busy && s.over === null;
  const HINT = ['The river is over its banks. Get into place beside dark, silt-rich soil before sowing.', 'Sow now. Each plot gives grain for its silt: the darker the soil, the more you reap.', 'Reap before winter. Keep a band beside your fields, or a rival can take the crop.', 'Fords are open. Gather reeds and salt, trade, and be off the rippled plots before the year ends.'];
  const pl = (n, a, b) => `${n} ${n === 1 ? a : b}`;
  const save = () => { saved = JSON.stringify({ s, mark, report }); try { localStorage.setItem(KEY, saved); } catch { } };
  let tt; const toast = m => { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 3000); };
  const path = i => 'M' + V.poly(i).map(p => p.map(n => n.toFixed(1)).join(' ')).join('L') + 'Z';

  /* ---------- map ---------- */
  function drawMap() {
    const C = s.cells, b = can() && !foe ? band() : null, go = b ? V.reach(s, b) : new Map(), next = new Set([...s.next.path, ...s.next.flood]);
    let base = '', water = '', over = '', things = '', marks = '';
    C.forEach((c, i) => {
      const d = path(i), at = `transform="translate(${c.x} ${c.y})"`;
      if (!c.seen) { base += `<path data-i="${i}" d="${d}" fill="#343a8c" stroke="#23286b" stroke-width="3"/><circle cx="${c.x}" cy="${c.y}" r="2.5" fill="#6d74cc"/>`; return; }
      if (c.water) { water += `<path data-i="${i}" d="${d}" fill="${c.water === 2 ? '#2f6bea' : '#62a6f7'}" stroke="${c.water === 2 ? '#2f6bea' : '#62a6f7'}" stroke-width="9" stroke-linejoin="round"/>`; things += `<path ${at} d="M-20-5q7-6 14 0t14 0M-8 9q7-6 14 0t14 0" stroke="#fff" stroke-opacity=".6" stroke-width="2.5" fill="none" stroke-linecap="round"/>`; return; }
      base += `<path data-i="${i}" d="${d}" fill="${c.hill ? '#e58f8a' : c.pan ? '#c8cbf0' : Art.SILT[c.silt]}" stroke="#fff3dc" stroke-opacity=".5" stroke-width="2"/>`;
      if (next.has(i) && c.mound < 0) over += `<path d="${d}" fill="url(#rip)" opacity="${s.season === 3 ? .95 : .38}" pointer-events="none"/>`;
      let t = ''; if (c.hill) t += Art.hill; if (c.pan) t += Art.pan; if (c.field >= 0) t += Art.field(col(c.field), s.season === 2); if (V.nb(i).some(j => C[j].water) && !c.pan && !c.hill) t += Art.reeds; if (c.mound >= 0) t += Art.mound(col(c.mound)); if (c.find) t += Art.find;
      if (t) things += `<g ${at}>${t}</g>`;
      const r = go.get(i); if (r) marks += `<g class="go-here"><path d="${d}" fill="#fff" fill-opacity=".2" stroke="${r.foe ? '#ff2f62' : '#fff'}" stroke-width="5" stroke-linejoin="round"/></g>${r.boat && !r.foe ? `<g transform="translate(${c.x + 20} ${c.y - 18}) scale(.8)"><circle r="13" fill="#fff"/>${Art.G.reeds}</g>` : ''}`;
      if (i === plot && !b) marks += `<path d="${d}" fill="none" stroke="#fff" stroke-width="5"/>`;
    });
    const wag = s.bands.filter(o => !o.c || V.inSight(s, o.at)).sort((a, b) => C[a.at].y - C[b.at].y).map(o => `<g transform="translate(${C[o.at].x} ${C[o.at].y - (C[o.at].mound >= 0 ? 2 : 0)})">${o.id === sel || o.id === foe ? '<ellipse cy="6" rx="36" ry="27" fill="none" stroke="#fff" stroke-width="5"/>' : ''}${Art.wagon(o.n, col(o.c), !o.c && o.done && can())}</g>`).join('');
    $('map').innerHTML = `<defs><pattern id="rip" width="22" height="14" patternUnits="userSpaceOnUse"><path d="M0 7q5.5-6 11 0t11 0" stroke="#1f5fe0" stroke-width="3" fill="none"/></pattern></defs>${base}<g>${water}</g>${over}<g pointer-events="none">${marks}${things}${wag}</g>`; frame();
  }
  function frame() {
    const m = $('map'), a = m.clientHeight / (m.clientWidth || 1), full = Math.max(V.W, V.H / a); if (!cam.w) { cam.w = Math.min(full, m.clientWidth < 500 ? 560 : full); }
    cam.w = Math.max(260, Math.min(full * 1.05, cam.w)); const w = cam.w, h = w * a, lim = (v, size, all) => size >= all - 2 ? all / 2 : Math.max(size / 2 - 30, Math.min(all - size / 2 + 30, v));
    cam.x = lim(cam.x, w, V.W); cam.y = lim(cam.y, h, V.H); m.setAttribute('viewBox', `${cam.x - w / 2} ${cam.y - h / 2} ${w} ${h}`);
  }
  const centre = b => { if (b) { const m = $('map'), h = cam.w * m.clientHeight / (m.clientWidth || 1), c = s.cells[b.at]; if (Math.abs(c.x - cam.x) > cam.w * .36 || Math.abs(c.y - cam.y) > h * .34) { cam.x = c.x; cam.y = c.y; } } };

  /* ---------- the card ---------- */
  const mood = t => t >= 3 ? 'They count you as a friend' : t > 0 ? 'They like you' : t === 0 ? 'They are wary of you' : t > -3 ? 'They are angry with you' : 'They see you as an enemy';
  const LABEL = { sow: a => [`Sow ${pl(a.l.length, 'plot', 'plots')}`, `${a.n} grain at harvest`], reap: a => [a.theft ? `Reap, taking ${pl(a.theft, 'rival plot', 'rival plots')}` : `Reap ${pl(a.l.length, 'plot', 'plots')}`, `+${a.n} grain`], reeds: a => ['Cut reeds', `+${a.n} reeds`], salt: a => ['Dig salt', `+${a.n} salt`], mound: a => ['Raise a mound', a.no || `uses ${V.MOUND} reeds, +5 points`], claim: a => ['Claim this mound', `angers ${V.name(s, a.from)}`] };
  const footer = main => `<div class="end">${undo.length ? '<button data-a="undo">Undo</button>' : ''}<button class="${main ? 'go' : ''}" data-a="end">${s.season === 3 ? 'End the year' : `End ${V.SEASONS[s.season].toLowerCase()} season`}</button></div>`;
  const ground = i => { const c = s.cells[i]; return !c.seen ? 'Nobody has walked here yet.' : c.water ? 'Water. Cross with 1 reed, or walk over free in the dry season.' : c.pan ? 'Salt pan. Bands on or beside it can dig salt.' : `${c.hill ? 'Hill, safe from most floods. ' : ''}${['Worn-out', 'Thin', 'Fair', 'Rich', 'Deep silt'][c.silt]} soil, ${c.silt ? `${c.silt * 2} grain a harvest.` : 'nothing grows until a flood.'}${s.next.flood.includes(i) || s.next.path.includes(i) ? (s.next.path.includes(i) ? ' The river will run here next year.' : ' The next flood will cover it and leave fresh silt.') : ''}`; };
  function drawCard() {
    let h = ''; const b = band(), f = s.bands.find(o => o.id === foe);
    if (s.over !== null) h = `<h2>${s.over ? `${V.Name(s, s.over)} won` : 'The valley is yours'}</h2><div class="acts"><button class="go" data-a="result">See the result</button></div>`;
    else if (busy) h = `<h2>${V.SEASONS[s.season]} season</h2><p class="dim">The other clans are on the move.</p>${news()}`;
    else if (f) h = rival(b, f);
    else if (b) {
      const C = s.cells[b.at], half = Math.floor(b.n / 2), acts = V.acts(s, b), main = ['sow', 'reap', 'claim'].find(k => acts.some(a => a.k === k)), wet = s.season === 3 && C.mound < 0 && (s.next.path.includes(b.at) || s.next.flood.includes(b.at));
      h = `<h2>Band of ${b.n}</h2><p class="dim">${wet ? '<b>This plot floods next. Move, or lose a third of the band.</b>' : b.done ? 'Finished for this season.' : ground(b.at)}</p>`;
      if (!b.done) h += `<div class="acts">${acts.map(a => { const [t, d] = LABEL[a.k](a); return `<button class="${a.k === main && !wet ? 'go' : ''}" data-a="act:${a.k}" ${a.no ? 'disabled' : ''}>${t}<br><small>${d}</small></button>`; }).join('')}</div>${b.mv ? `<p class="dim">Tap a white plot to travel first (${pl(b.mv, 'step', 'steps')} left).</p>${b.n >= 4 ? `<div class="acts"><button data-a="part" aria-pressed="${!!part}">${part ? `Sending ${half}, leaving ${b.n - half}. Tap to send all` : `Send all ${b.n}. Tap to split`}</button></div>` : ''}` : ''}`;
      h += footer(!V.mine(s, 0).some(o => !o.done));
    } else {
      if (plot >= 0) h = `<h2>${s.cells[plot].mound >= 0 ? (s.cells[plot].mound ? 'A rival mound' : 'Your mound') : 'This plot'}</h2><p class="dim">${ground(plot)}</p>`;
      else { if (report) h += `<p>${report}</p>`; h += `<h2>${V.SEASONS[s.season]} season</h2><p>${HINT[s.season]}</p>${news()}`; }
      const left = V.mine(s, 0).filter(o => !o.done).length; if (left) h += `<div class="acts"><button class="go" data-a="next">Next band (${left} waiting)</button></div>`; h += footer(!left);
    }
    $('card').innerHTML = h; $('card').scrollTop = 0;
  }
  function rival(b, f) {
    const c = f.c, r = b && V.reach(s, b).get(f.at), o = b && V.odds(s, b, f), list = V.offers(s, c), meet = V.meets(s, 0, c), done = me().traded.includes(c), g = k => `${ic(k)}`;
    return `<h2>${V.Name(s, c)}</h2><p class="dim">A band of ${f.n}. ${mood(s.tr[0][c])}.</p>
    ${r && r.foe ? `<div class="vs"><div style="flex:${o.A};background:${col(0)}">You ${o.A}</div><div style="flex:${o.D};background:${col(c)}">${o.D}</div></div><p class="dim">${o.win ? `You are stronger, so they will flee. It costs you ${pl(o.cost, 'person', 'people')}, ${pl(f.n < 4 ? f.n : Math.floor(f.n / 4), 'joins', 'join')} you, and you take up to 4 grain.` : 'You need to be stronger to drive them off. Half of each band beside them counts too.'}${o.helpA ? ` ${o.helpA} of yours is help from nearby.` : ''}${o.hill ? ' Their mound adds 3.' : ''}</p><div class="acts"><button class="bad" data-a="drive" ${o.win ? '' : 'disabled'}>Drive them off</button></div>` : ''}
    ${done ? '<p class="dim">You have already dealt with them this season.</p>' : !meet ? '<p class="dim">Bring a band within two plots to trade.</p>' : s.tr[0][c] <= -3 ? '<p class="dim">They refuse to trade with you.</p>' : ''}
    ${!done && meet ? `<div class="acts">${list.map((x, i) => `<button data-a="swap:${c}:${i}"><span>Give ${x.x} ${g(x.give)}</span> <span>get ${x.n} ${g(x.get)}</span></button>`).join('')}<button data-a="gift:${c}" ${me().grain < 3 ? 'disabled' : ''}><span>Share 3 ${g('grain')}</span> as a gift</button></div>` : ''}
    <div class="end"><button data-a="back">Back</button></div>`;
  }
  const news = () => { const l = s.log.slice(mark).filter(x => x.c || /flood/.test(x.txt)).slice(-5); return l.length ? `<div class="news">${l.map(x => `<div><i class="dot" style="background:${col(x.c)}"></i>${x.txt}</div>`).join('')}</div>` : ''; };
  function draw() {
    document.body.dataset.s = s.season; drawMap(); drawCard();
    $('wheel').innerHTML = `${Art.wheel(s.season)}<div><b>${V.SEASONS[s.season]}</b><span>Year ${s.year} of ${s.years}</span></div>`;
    $('goods').innerHTML = [['people', V.people(s, 0)], ...V.GOODS.map(k => [k, me()[k]])].map(([k, n]) => `<span title="${k}" aria-label="${n} ${k}">${ic(k)}${n}</span>`).join('');
  }

  /* ---------- playing ---------- */
  const wait = ms => new Promise(r => setTimeout(r, ms)), seen = t => t.cells.reduce((n, c) => n + c.seen, 0);
  function did(before, sure = true) { if (sure && seen(JSON.parse(before).s) === seen(s)) undo.push(before); else undo = []; save(); if (s.over !== null) { sel = null; draw(); return result(); } draw(); }
  const next = () => { const l = V.mine(s, 0).filter(b => !b.done), b = l.find(x => x.id > (sel ?? 0) && x.id !== sel) || l[0]; sel = b ? b.id : null; foe = null; plot = -1; part = 0; centre(b); };
  async function flow() { // play rivals until it is your go, turning the season when everyone has moved
    const id = ++run; busy = true; sel = foe = null; plot = -1; undo = []; draw();
    while (s.over === null) {
      if (s.turn >= s.order.length) {
        const r = V.advance(s), w = r.winter?.[0];
        if (w) report = `<b>Winter:</b> your people ate ${w.ate} grain. ${w.lost ? `There was too little, and ${w.lost} left.` : w.born ? `${pl(w.born, 'child was', 'children were')} born.` : 'No children were born.'} ${w.rot ? `${w.rot} spare grain rotted for lack of salt.` : ''}`; else report = null;
        if (r.swept?.some(x => !x.c)) toast('The flood caught one of your bands.'); save(); draw(); await wait(calm ? 200 : 650); if (id !== run) return; continue;
      }
      const c = s.order[s.turn]; if (c === 0) break;
      for (const e of V.ai(s, c)) if (e.hit || V.inSight(s, e.i)) { drawMap(); if (e.hit) toast(s.log[s.log.length - 1].txt); await wait(e.hit ? 1000 : 110); if (id !== run) return; }
      s.turn++;
    }
    busy = false; save(); draw(); if (s.over !== null) result();
  }
  function tap(i) {
    if (!can()) return; const b = band(), o = V.at(s, i), vis = o && (!o.c || V.inSight(s, i)), r = b && V.reach(s, b).get(i);
    if (vis && o.c) { foe = o.id; return draw(); } foe = null;
    if (o && !o.c && o.id !== sel && !(part && r)) { sel = o.id; part = 0; plot = -1; return draw(); } // tapping another of your wagons always selects it
    if (r && !r.foe) { const was = saved, m = V.move(s, b, i, part ? Math.floor(b.n / 2) : b.n); if (m) { sel = m.band.id; part = 0; if (!s.bands.includes(m.band)) sel = V.at(s, i).id; if (m.news) toast(m.news); return did(was, !m.news); } }
    if (o && !o.c) { sel = null; plot = -1; return draw(); } sel = null; plot = plot === i ? -1 : i; draw();
  }
  function risk() { // things you would regret a moment later
    const l = V.mine(s, 0);
    if (s.season === 3) { const n = l.filter(b => s.cells[b.at].mound < 0 && (s.next.path.includes(b.at) || s.next.flood.includes(b.at))).length; return n ? `${pl(n, 'band is', 'bands are')} on ground that floods next. Each would lose a third of its people.` : ''; }
    const crops = s.cells.filter(c => c.field === 0).length; if (s.season === 2 && crops && l.some(b => !b.done)) return `You still have ${pl(crops, 'unreaped plot', 'unreaped plots')} and bands free to work. Whatever is left in the ground is lost.`;
    if (s.season === 1 && l.some(b => !b.done && V.acts(s, b).some(a => a.k === 'sow'))) return 'A band can still sow here. This is the only season for it.'; return '';
  }
  const DO = {
    next() { next(); draw(); }, part() { part = part ? 0 : 1; draw(); }, back() { foe = null; draw(); },
    act(k) { const was = saved, a = V.act(s, band(), k); if (!a) return; toast({ sow: `Sown. Worth ${a.n} grain at harvest.`, reap: `Reaped ${a.n} grain.`, reeds: `Cut ${a.n} reeds.`, salt: `Dug ${a.n} salt.`, mound: 'Mound raised. It will never flood.', claim: 'The mound is yours.' }[k]); next(); did(was); },
    drive() { const was = saved, f = s.bands.find(o => o.id === foe), r = V.drive(s, band(), f); if (r) { toast(`They fled. ${pl(r.join, 'person', 'people')} joined you.`); foe = null; next(); did(was, false); } },
    swap(c, i) { const was = saved; V.swap(s, +c, V.offers(s, +c)[i]); toast('A fair trade.'); foe = null; did(was); },
    gift(c) { const was = saved; if (V.gift(s, +c)) { toast('They will remember that.'); foe = null; did(was); } },
    undo() { if (!undo.length) return; load(undo.pop()); foe = null; part = 0; if (!band()) sel = null; save(); draw(); },
    end(sure) {
      if (!can()) return; const w = sure ? '' : risk(); if (w) { $('card').innerHTML = `<h2>Before you go</h2><p>${w}</p><div class="acts"><button class="go" data-a="back">Keep playing</button><button data-a="end:1">End it anyway</button></div>`; return; }
      mark = s.log.length; s.turn++; report = null; flow();
    },
    zoom(k) { cam.w *= +k; frame(); }, menu() { menu(); }, title() { title(); }, resume() { $('cover').hidden = true; }, result() { result(); },
    set(k, v) { setup[k] = k === 'level' ? v : +v; title(); },
    start() { s = V.newGame(setup); V.bind(s); mark = 0; report = null; cam.w = 0; $('cover').hidden = true; const h = V.mine(s, 0)[0]; cam.x = s.cells[h.at].x; cam.y = s.cells[h.at].y; frame(); $('cover').hidden = true; save(); flow().then(() => { if (can()) { sel = h.id; draw(); } }); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [f, ...a] = b.dataset.a.split(':'); DO[f](...a); });

  /* ---------- title, menu, result ---------- */
  function show(html, full) { const c = $('cover'), top = c.hidden ? 0 : c.scrollTop; c.className = full ? 'full' : ''; c.innerHTML = html; c.hidden = false; c.scrollTop = top; }
  const standings = () => { const l = s.clans.map((_, c) => ({ c, n: V.score(s, c) })).sort((a, b) => b.n - a.n), top = Math.max(1, l[0].n); return `<div class="clans">${l.map(({ c, n }) => `<div class="clan"><span>${V.Name(s, c)}</span><span>${n}</span><i style="width:${n / top * 100}%;background:${col(c)}"></i><small>${s.clans[c].out ? 'Left the valley' : `${V.people(s, c)} people, ${pl(V.mounds(s, c), 'mound', 'mounds')}${c ? `. ${mood(s.tr[0][c])}` : ''}`}</small></div>`).join('')}</div>`; };
  const HOW = [['#9fd8ff', 'Flood', 'The river finds a new course and covers low ground. Bands caught in it lose a third of their people. Every flooded plot gets fresh silt, and the old riverbed becomes the best soil of all.'], ['#c5ec8a', 'Sowing', 'A band sows its own plot and those touching it, one for every 2 people. Several small bands farm more land than one big one.'], ['#ffc93d', 'Harvest', 'Anyone can reap a field that nobody is guarding. Each harvest wears the soil down one step.'], ['#f5b9cf', 'Dry', 'Fords open. When the year ends everyone eats 1 grain. Spare grain raises children, 2 each. The rest rots unless salted: 1 salt keeps 4.']];
  function menu() {
    show(`<div class="box plain"><h1>${s.over === null ? `Year ${s.year} of ${s.years}` : 'Final standings'}</h1>${standings()}<p class="dim">Most points when the last year ends wins: 1 for each person and 5 for each mound.</p><button class="go" data-a="resume">Back to the valley</button><h2>How the year turns</h2><div class="how">${HOW.map(([c, t, d]) => `<p style="background:${c}"><b>${t}</b>${d}</p>`).join('')}</div>
    <h2>Your bands</h2><p>Each season a band can travel up to 2 plots, then do one thing: sow, reap, cut reeds, dig salt, raise a mound or drive off a rival. Blue ripples on the map show exactly where the next flood will reach.</p><p>There is no luck in a clash. The stronger side wins, and you see both strengths first. Bands standing beside the fight lend half their number.</p><p><b>Reeds</b> carry a band over water (1 each) and build mounds (${V.MOUND}). <b>Mounds</b> never flood, add 3 to your strength there, and bring 1 more child each winter.</p><p>Trading and sharing make friends, and friends leave you alone. Stealing crops and driving bands off makes enemies, though grudges fade by a step each year.</p><button data-a="title">New game</button></div>`, true); $('cover').scrollTop = 0;
  }
  function title() {
    const seg = (k, name, o) => `<div><b>${name}</b><div class="seg ${k}">${o.map(([v, n]) => `<button data-a="set:${k}:${v}" aria-pressed="${setup[k] === v}">${n}</button>`).join('')}</div></div>`;
    show(`${Art.scene()}<div class="box"><div><h1>River Caravans</h1><p>The river moves every year, and so must you. Follow the flood, farm the silt it leaves, and lead the largest clan in the valley.</p></div>${s && s.over === null ? '<button class="go" data-a="resume">Continue your journey</button>' : ''}${seg('clan', 'Your clan', V.CLANS.map((c, i) => [i, `<i class="dot" style="background:${c.color};width:16px;height:16px;vertical-align:-3px"></i>${c.name}`]))}<div class="opts">${seg('rivals', 'Rival clans', [[1, 1], [2, 2], [3, 3]])}${seg('level', 'Rivals are', [['gentle', 'Gentle'], ['fair', 'Fair'], ['fierce', 'Fierce']])}${seg('years', 'Years', [[4, 4], [6, 6], [9, 9]])}</div><button class="go" data-a="start">${s && s.over === null ? 'Start a new journey' : 'Set out'}</button><p class="dim">Your game saves in this browser.</p></div>`);
  }
  function result() { show(`${Art.scene()}<div class="box plain"><h1>${s.over === 0 ? 'The valley is yours' : s.clans[0].out ? 'Your clan has scattered' : `${V.Name(s, s.over)} won`}</h1>${standings()}<button class="go" data-a="title">Play again</button><button data-a="resume">Look at the valley</button></div>`); }

  /* ---------- pan, pinch, tap ---------- */
  const map = $('map'), pts = new Map(); let moved = 0, span = 0;
  map.addEventListener('pointerdown', e => { if (!pts.size) moved = 0; pts.set(e.pointerId, [e.clientX, e.clientY]); span = 0; });
  addEventListener('pointermove', e => { const o = pts.get(e.pointerId); if (!o) return; const k = cam.w / map.clientWidth, dx = e.clientX - o[0], dy = e.clientY - o[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.hypot(dx, dy); if (moved < 8) return; cam.x -= dx * k / pts.size; cam.y -= dy * k / pts.size; if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (span) cam.w *= span / d; span = d; } frame(); });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (!pts.delete(e.pointerId) || n !== 'pointerup' || moved >= 8 || pts.size || !s) return; const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-i]'); if (t) tap(+t.dataset.i); });
  map.addEventListener('wheel', e => { e.preventDefault(); DO.zoom(e.deltaY > 0 ? 1.1 : .9); }, { passive: false });
  const ro = new ResizeObserver(() => s && frame()); ro.observe(map);

  function load(txt) { try { const d = JSON.parse(txt); if (d.s.v !== 1) return false; s = d.s; mark = d.mark; report = d.report; V.bind(s); saved = txt; return true; } catch { return false; } }
  function boot(d) {
    let txt = d?.saved; try { txt ||= localStorage.getItem(KEY); } catch { }
    if (!txt || !load(txt)) return title(); const h = V.mine(s, 0)[0]; if (h) { cam.x = s.cells[h.at].x; cam.y = s.cells[h.at].y; }
    draw(); if (s.over !== null) return result(); if (!d?.saved) title(); if (s.order[s.turn] !== 0) flow();
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ saved })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
