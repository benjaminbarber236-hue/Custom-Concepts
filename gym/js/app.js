// Screens and actions. Tabs: Train, Routines, History, Progress (+ Settings from the gear,
// the live workout at #/workout and each exercise at #/exercise/<id>).
(function () {
  const u = L.u, S = L.store, P = L.programs, esc = u.esc, icon = u.icon;
  const main = document.getElementById('main');
  let installEvent = null;
  let histMonth = u.today().slice(0, 7), histDay = '';
  let exQuery = '';

  const num = S.num;
  const unit = () => S.db.settings.unit;
  const dist = () => (unit() === 'kg' ? 'km' : 'mi');
  const n1 = (x) => (Math.round(num(x) * 10) / 10).toLocaleString();
  const big = (x) => Math.round(num(x)).toLocaleString();
  const head = (title, sub, right = '') => `<header class="page-head"><div><h1>${esc(title)}</h1>${sub ? `<p class="muted">${sub}</p>` : ''}</div>${right}</header>`;
  const exName = (id) => (S.exById(id) || { name: 'Deleted exercise' }).name;
  // "Lateral raise (Cable)" when the exercise has more than one way to do it.
  const exLabel = (e) => { const x = S.exById(e.ex); return exName(e.ex) + (x && x.equip && x.equip.length > 1 && S.vOf(e) ? ` (${S.vOf(e)})` : ''); };
  const exVar = {}; // exercise id -> equipment shown on its page
  // Switches always show equipment in one fixed order (Barbell, Dumbbell, Cable, Machine…), so
  // Dumbbell and Cable sit on the same side on every exercise. The usual one is still the first saved.
  const eqOrder = (list) => list.slice().sort((a, b) => { const i = (q) => { const n = P.EQUIP.indexOf(q); return n < 0 ? 99 : n; }; return i(a) - i(b); });
  const mins = (m) => u.hrs(m);
  const clock = (sec) => { sec = Math.max(0, Math.round(sec)); const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s).padStart(2, '0'); };
  const timeOf = (iso) => (iso ? new Date(iso).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }) : '');

  // One line per exercise, e.g. "Bench press  4 × 6 @ 165 lb".
  function setSummary(e) {
    const x = S.exById(e.ex), sets = S.doneSets(e);
    if (!sets.length) return '';
    if (x && x.kind === 'time') { const m = sets.reduce((a, s) => a + num(s.r), 0), d = sets.reduce((a, s) => a + num(s.d), 0); return `${mins(m)}${d ? ` · ${n1(d)} ${dist()}` : ''}`; }
    const top = Math.max(...sets.map((s) => num(s.w)));
    const reps = sets.map((s) => num(s.r));
    const same = reps.every((r) => r === reps[0]);
    const r = same ? `${sets.length} × ${reps[0]}` : reps.join(', ');
    return top ? `${r} @ ${n1(top)} ${unit()}` : `${r} reps`;
  }

  // ================= Train (home) =================
  function viewTrain() {
    const db = S.db, t = u.today();
    const cur = S.active();
    const next = S.nextRoutine();
    const wk = u.weekStart(t);
    const goal = S.goalFor(wk);
    const sp = S.activeSplit();
    const fin = S.finished();
    const thisWeek = fin.filter((w) => w.date >= wk);
    const streak = S.weekStreak();
    const last = fin[0];
    const bw = db.body.slice().sort((a, b) => b.date.localeCompare(a.date))[0];
    const lb = db.settings.lastBackup;
    const needBackup = !L.DEMO && S.mode === 'local' && fin.length > 5 && (!lb || u.daysBetween(lb.slice(0, 10), t) > 30);
    // Other routines to start instead: this split's first, then the rest.
    const inSplit = S.splitRoutines(sp);
    const others = inSplit.filter((r) => r !== next).concat(db.routines.filter((r) => r !== next && !inSplit.includes(r)));

    return `
      <header class="page-head today-head">
        <div><p class="eyebrow">${esc(u.fmt(t, { weekday: 'long', month: 'long', day: 'numeric' }))}</p><h1 class="display">${cur ? 'Keep going' : thisWeek.length >= goal ? 'Goal met this week' : 'Time to train'}</h1></div>
        <a href="#/settings" class="icon-btn" aria-label="Settings">${icon('gear')}</a>
      </header>

      ${L.DEMO ? `<p class="card notice small">Demo with 8 weeks of sample workouts. Try anything; nothing is saved.</p>` : ''}
      ${needBackup ? `<section class="card notice"><p><b>Save a backup.</b> Your log lives only on this phone. Keep a copy somewhere safe.</p><div class="row"><button class="btn primary sm" data-act="backup">Save backup</button></div></section>` : ''}

      ${!cur && db.splits.length ? `<section class="card split-pick">
          <div class="row"><h2>${S.pickedThisWeek() ? 'Split this week' : 'New week: which split?'}</h2><a href="#/routines" class="count">Splits</a></div>
          <div class="equip split-seg" role="group" aria-label="Split this week">${db.splits.map((x) => `<button class="${sp && sp.id === x.id ? 'on' : ''}" data-act="split-use" data-id="${x.id}" aria-pressed="${!!(sp && sp.id === x.id)}">${esc(x.name)}</button>`).join('')}</div>
          ${sp ? `<p class="muted small">${u.plural(sp.days, 'day')} a week: ${esc(S.splitRoutines(sp).map((r) => r.name).join(' → ') || 'no routines in it yet')}</p>` : ''}
        </section>` : !cur && db.routines.length >= 2 ? `<section class="card split-pick"><p class="small">Going 3 days one week and 6 the next? Save a <b>split</b> for each and pick one every week.</p><div class="row"><a href="#/routines" class="btn sm">Make splits</a></div></section>` : ''}

      ${cur ? `<a href="#/workout" class="card live-card">
          <span class="live-dot" aria-hidden="true"></span>
          <span class="grow"><b class="block">${esc(cur.name)}</b><small class="muted">Started ${esc(timeOf(cur.start))} · <span data-elapsed="${esc(cur.start)}">${clock((Date.now() - new Date(cur.start)) / 1000)}</span> · ${u.plural(cur.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0), 'set')} done</small></span>
          <span class="btn primary sm">Resume</span>
        </a>` : next ? `<section class="card up-next">
          <p class="eyebrow">Up next${sp && inSplit.includes(next) ? ` · ${esc(sp.name)}` : ''}</p>
          <h2 class="mid">${esc(next.name)}</h2>
          <ul class="ex-mini">${next.items.map((it) => `<li><span>${esc(exLabel({ ex: it.ex, v: it.v }))}</span><small class="muted">${it.sets} × ${it.reps}</small></li>`).join('')}</ul>
          <button class="btn primary big" data-act="start" data-id="${next.id}">${icon('play')} Start ${esc(next.name)}</button>
          ${others.length ? `<div class="chips start-chips">${others.map((r) => `<button data-act="start" data-id="${r.id}">${esc(r.name)}</button>`).join('')}<button data-act="start-empty">Empty workout</button></div>` : `<button class="link small center" data-act="start-empty">Or start an empty workout</button>`}
        </section>` : `<section class="empty big">
          <p>Make a routine for the workouts you do, or just start one and add exercises as you go.</p>
          <div class="actions"><button class="btn primary" data-act="start-empty">${icon('play')} Start a workout</button><a href="#/routines" class="btn">Make a routine</a></div>
        </section>`}

      <section class="card week-card">
        <div class="row"><div><p class="muted small">This week</p><b class="mid">${thisWeek.length} of ${goal} workouts</b></div>
          <div class="streak ${streak >= 2 ? 'hot' : ''}"><b>${streak}</b><small>${streak === 1 ? 'week' : 'weeks'} on goal</small></div></div>
        <div class="week">${[0, 1, 2, 3, 4, 5, 6].map((i) => {
          const d = u.addDays(wk, i), did = fin.some((w) => w.date === d) || (cur && cur.date === d);
          return `<div class="day ${did ? 'on' : ''} ${d === t ? 'is-today' : ''} ${d > t ? 'future' : ''}"><span class="dl">${'MTWTFSS'[i]}</span><span class="dc">${did ? icon('check') : ''}</span></div>`;
        }).join('')}</div>
      </section>

      ${last ? `<section class="sec">
        <div class="sec-head"><h2>Last workout</h2><a href="#/history" class="count">History</a></div>
        ${workoutCard(last)}
      </section>` : ''}

      <section class="sec">
        <div class="sec-head"><h2>Body weight</h2><a href="#/progress" class="count">Progress</a></div>
        <div class="card row bw-row">
          <span>${bw ? `<b class="mid">${n1(bw.weight)} ${unit()}</b><small class="muted block">${esc(u.relDay(bw.date))}</small>` : '<span class="muted">Not logged yet</span>'}</span>
          <button class="btn sm" data-act="bw-new">${icon('scale')} Log weight</button>
        </div>
      </section>`;
  }

  function workoutCard(w) {
    const st = S.workoutStats(w);
    const prs = S.prsIn(w);
    return `<a href="#/workout/${w.id}" class="card wcard">
      <div class="row"><span><b class="block">${esc(w.name)}</b><small class="muted">${esc(u.relDay(w.date))}${w.start ? ' · ' + esc(timeOf(w.start)) : ''}</small></span>
        ${prs.length ? `<span class="pr-tag">${icon('trophy', 'sm')} ${prs.length} PR${prs.length > 1 ? 's' : ''}</span>` : ''}</div>
      <div class="wstats"><span><b>${st.mins ? mins(st.mins) : '–'}</b> time</span><span><b>${st.sets}</b> sets</span>${st.volume ? `<span><b>${big(st.volume)}</b> ${unit()} lifted</span>` : ''}</div>
      <ul class="ex-mini">${w.entries.map((e) => `<li><span>${esc(exLabel(e))}</span><small class="muted">${esc(setSummary(e))}</small></li>`).join('')}</ul>
    </a>`;
  }

  // ================= Workout (live or past) =================
  function viewWorkout(id) {
    const w = id ? S.find('workouts', id) : S.active();
    if (!w) return `<a href="#/train" class="back">${icon('left')} Train</a><div class="empty big"><p>${id ? 'That workout was deleted.' : 'No workout in progress.'}</p><button class="btn primary" data-act="start-empty">${icon('play')} Start a workout</button></div>`;
    const live = w.active;
    const doneN = w.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
    const allN = w.entries.reduce((n, e) => n + e.sets.length, 0);
    return `
      <div class="row"><a href="#/${live ? 'train' : 'history'}" class="back">${icon('left')} ${live ? 'Train' : 'History'}</a>
        ${live ? `<span class="elapsed">${icon('timer', 'sm')} <span data-elapsed="${esc(w.start)}">${clock((Date.now() - new Date(w.start)) / 1000)}</span></span>` : ''}</div>
      <header class="page-head"><div>
        <button class="title-btn" data-act="w-rename" data-id="${w.id}"><h1>${esc(w.name)}</h1></button>
        <p class="muted">${live ? `${doneN} of ${u.plural(allN, 'set')} done` : `${esc(u.fmt(w.date, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }))}${w.start ? ' · ' + esc(timeOf(w.start)) : ''}`}</p>
      </div></header>
      ${!live ? (() => { const st = S.workoutStats(w), prs = S.prsIn(w); return `<section class="card wsum">
          <div class="wstats"><span><b>${st.mins ? mins(st.mins) : '–'}</b> time</span><span><b>${st.sets}</b> sets</span><span><b>${big(st.reps)}</b> reps</span>${st.volume ? `<span><b>${big(st.volume)}</b> ${unit()}</span>` : ''}</div>
          ${prs.length ? `<ul class="pr-list">${prs.map((p) => `<li>${icon('trophy', 'sm')} <b>${esc(p.ex.name)}${p.v && p.ex.equip && p.ex.equip.length > 1 ? ' (' + esc(p.v) + ')' : ''}</b> <span class="muted">${esc(p.text)}</span></li>`).join('')}</ul>` : ''}
        </section>`; })() : ''}
      ${w.entries.map((e, ei) => entryCard(w, e, ei)).join('')}
      <button class="btn add-ex" data-act="w-add-ex" data-id="${w.id}">${icon('plus')} Add exercise</button>
      <label class="field"><span>Notes</span><textarea rows="2" data-wnote="${w.id}" placeholder="How it felt, the gym, anything to remember">${esc(w.notes)}</textarea></label>
      <div class="actions w-actions">
        ${live ? `<button class="btn primary big" data-act="w-finish" data-id="${w.id}">${icon('check')} Finish workout</button>
          <button class="btn ghost danger" data-act="w-discard" data-id="${w.id}">Cancel workout</button>`
        : `<button class="btn sm" data-act="w-date" data-id="${w.id}">Change date</button>${w.routine && S.find('routines', w.routine) ? '' : `<button class="btn sm" data-act="w-to-routine" data-id="${w.id}">Save as routine</button>`}<button class="btn sm ghost danger" data-act="w-delete" data-id="${w.id}">Delete workout</button>`}
      </div>`;
  }

  function entryCard(w, e, ei) {
    const x = S.exById(e.ex) || { name: 'Deleted exercise', kind: 'weight', muscle: '' };
    const eq = (x.equip || []).length > 1 ? x.equip : null;
    const v = eq ? S.vOf(e) : undefined;
    const lt = S.lastTime(e.ex, w.active ? null : w, v);
    const prev = lt ? lt.entry.sets.filter((s) => !s.warm) : [];
    const sug = w.active ? S.suggestion(e.ex, e.target, null, v) : null;
    const time = x.kind === 'time';
    const cols = time ? ['Min', dist()] : x.kind === 'body' ? ['+' + unit(), /plank|second/i.test(x.name) ? 'Sec' : 'Reps'] : [unit(), 'Reps'];
    let work = 0;
    const rows = e.sets.map((s, si) => {
      const p = s.warm ? null : prev[work] || prev[prev.length - 1];
      const label = s.warm ? 'W' : ++work;
      const prevTxt = p ? (time ? `${n1(p.r)}m${p.d ? ' ' + n1(p.d) : ''}` : p.w ? `${n1(p.w)} × ${p.r}` : `${p.r}`) : '–';
      const fA = time ? 'r' : 'w', fB = time ? 'd' : 'r';
      const vA = time ? s.r : s.w, vB = time ? s.d : s.r;
      // Greyed-in suggestions: this time's goal, else last time's numbers.
      // Later sets take the weight already used on this exercise today.
      const above = e.sets.slice(0, si).reverse().find((o) => !o.warm && num(o.w));
      const phA = s.warm ? '' : time ? (p ? n1(p.r) : e.target || '') : above ? n1(above.w) : sug && x.kind === 'weight' ? n1(sug.weight) : p && p.w ? n1(p.w) : '';
      const phB = s.warm ? '' : time ? (p && p.d ? n1(p.d) : '') : e.target || (p ? p.r : '');
      return `<div class="set ${s.done ? 'done' : ''} ${s.warm ? 'warm' : ''}">
        <button class="set-n" data-act="set-warm" data-w="${w.id}" data-e="${ei}" data-s="${si}" aria-label="Set ${label}: tap to mark as warm-up">${label}</button>
        <span class="prev">${esc(prevTxt)}</span>
        <input inputmode="decimal" enterkeyhint="next" aria-label="${esc(time ? 'Minutes' : cols[0])}" data-w="${w.id}" data-e="${ei}" data-s="${si}" data-f="${fA}" value="${esc(vA == null ? '' : vA)}" placeholder="${esc(phA)}">
        <input inputmode="${time ? 'decimal' : 'numeric'}" enterkeyhint="done" aria-label="${esc(cols[1])}" data-w="${w.id}" data-e="${ei}" data-s="${si}" data-f="${fB}" value="${esc(vB == null ? '' : vB)}" placeholder="${esc(phB)}">
        <button class="tick-sm big-tick" data-act="set-done" data-w="${w.id}" data-e="${ei}" data-s="${si}" aria-label="${s.done ? 'Mark not done' : 'Mark done'}">${icon('check')}</button>
      </div>`;
    }).join('');
    return `<section class="card entry-card" id="e${ei}">
      <div class="row entry-head">
        <a href="#/exercise/${esc(e.ex)}" class="ename"><b>${esc(x.name)}</b>${e.target ? `<small class="muted"> · goal ${e.target}${time ? '' : ' reps'}</small>` : ''}</a>
        <button class="icon-btn sm" data-act="entry-menu" data-w="${w.id}" data-e="${ei}" aria-label="Exercise options">${icon('dots')}</button>
      </div>
      ${eq ? `<div class="equip" role="group" aria-label="Equipment">${eqOrder(eq).map((q) => `<button class="${q === v ? 'on' : ''}" data-act="set-v" data-w="${w.id}" data-e="${ei}" data-v="${esc(q)}" aria-pressed="${q === v}">${esc(q)}</button>`).join('')}</div>` : ''}
      ${eq && !lt && w.active ? `<p class="hint">First time with ${esc(v.toLowerCase())}${v === 'Dumbbell' ? '. Log the weight of one dumbbell' : ''}.</p>` : ''}
      ${sug && sug.weight !== sug.from ? `<p class="hint up">${icon('up', 'sm')} Try <b>${esc(S.fmtW(sug.weight))}</b>. ${esc(sug.reason)}.</p>` : sug ? `<p class="hint">${esc(sug.reason)}.</p>` : ''}
      ${e.note ? `<p class="small muted pre">${esc(e.note)}</p>` : ''}
      <div class="sets">
        <div class="set set-head"><span>Set</span><span>Last time</span><span>${esc(cols[0])}</span><span>${esc(cols[1])}</span><span></span></div>
        ${rows}
      </div>
      <div class="row entry-foot">
        <button class="btn sm ghost" data-act="set-add" data-w="${w.id}" data-e="${ei}">${icon('plus')} Add set</button>
        ${e.sets.length > 1 ? `<button class="btn sm ghost muted-btn" data-act="set-remove" data-w="${w.id}" data-e="${ei}">Remove last</button>` : ''}
      </div>
    </section>`;
  }

  // ---------- Rest timer ----------
  const REST_KEY = 'gym-rest';
  let rest = null; // { end, total }
  try { rest = JSON.parse(sessionStorage.getItem(REST_KEY) || 'null'); } catch (e) { rest = null; }
  if (rest && rest.end < Date.now()) rest = null;
  function startRest(sec) {
    rest = { end: Date.now() + sec * 1000, total: sec };
    try { sessionStorage.setItem(REST_KEY, JSON.stringify(rest)); } catch (e) { /* fine */ }
    drawRest();
  }
  function stopRest() { rest = null; try { sessionStorage.removeItem(REST_KEY); } catch (e) { /* fine */ } drawRest(); }
  function drawRest() {
    const el = document.getElementById('restbar');
    if (!rest) { el.hidden = true; return; }
    const left = (rest.end - Date.now()) / 1000;
    el.hidden = false;
    el.innerHTML = `<div class="rest-in">
      <span class="rest-ring" style="--p:${Math.max(0, Math.min(1, left / rest.total))}">${icon('timer')}</span>
      <span class="grow"><small class="muted">Rest</small><b data-rest>${clock(Math.ceil(left))}</b></span>
      <button class="btn sm" data-ract="minus">−15</button><button class="btn sm" data-ract="plus">+15</button><button class="btn sm primary" data-ract="skip">Skip</button></div>`;
  }
  let audio = null;
  function beep() {
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      [0, 0.25, 0.5].forEach((t) => { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, audio.currentTime + t); g.gain.exponentialRampToValueAtTime(0.3, audio.currentTime + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + t + 0.18); o.connect(g).connect(audio.destination); o.start(audio.currentTime + t); o.stop(audio.currentTime + t + 0.2); });
    } catch (e) { /* no sound here */ }
  }
  document.getElementById('restbar').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ract]'); if (!b || !rest) return;
    if (b.dataset.ract === 'skip') return stopRest();
    rest.end += (b.dataset.ract === 'plus' ? 15 : -15) * 1000;
    if (b.dataset.ract === 'plus') rest.total += 15;
    try { sessionStorage.setItem(REST_KEY, JSON.stringify(rest)); } catch (err) { /* fine */ }
    if (rest.end <= Date.now()) stopRest(); else drawRest();
  });
  setInterval(() => {
    document.querySelectorAll('[data-elapsed]').forEach((el) => { el.textContent = clock((Date.now() - new Date(el.dataset.elapsed)) / 1000); });
    if (!rest) return;
    const left = (rest.end - Date.now()) / 1000;
    if (left <= 0) { stopRest(); beep(); try { navigator.vibrate && navigator.vibrate([200, 100, 200]); } catch (e) { /* none */ } u.toast('Rest is over. Next set!'); return; }
    const b = document.querySelector('[data-rest]'); if (b) b.textContent = clock(Math.ceil(left));
    const ring = document.querySelector('.rest-ring'); if (ring) ring.style.setProperty('--p', Math.max(0, left / rest.total));
  }, 1000);

  // Typing into a set saves as you go, without redrawing the page.
  main.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.wnote) { const w = S.find('workouts', el.dataset.wnote); if (w) { w.notes = el.value; S.save(); } return; }
    if (!el.dataset.f) return;
    const w = S.find('workouts', el.dataset.w); if (!w) return;
    const s = w.entries[+el.dataset.e].sets[+el.dataset.s];
    s[el.dataset.f] = el.value.trim() === '' ? '' : el.value.replace(',', '.');
    S.save();
  });

  // ================= Routines =================
  function viewRoutines() {
    const db = S.db, sp = S.activeSplit();
    return `${head('Routines', db.routines.length ? `${u.plural(db.routines.length, 'routine')}, done in turn` : 'Your workouts, ready to start', `<button class="btn sm primary" data-act="routine-new">${icon('plus')} New</button>`)}
      <section class="sec">
        <div class="sec-head"><h2>Splits</h2><button class="count link" data-act="split-new">${icon('plus', 'sm')} New split</button></div>
        ${db.splits.length ? db.splits.map((x) => { const rs = S.splitRoutines(x), on = sp && sp.id === x.id; return `<section class="card rcard split-card ${on ? 'on' : ''}">
            <div class="row"><a href="#/split/${x.id}" class="grow"><b class="block">${esc(x.name)}</b><small class="muted">${u.plural(x.days, 'day')} a week · ${u.plural(rs.length, 'routine')}</small></a>${on ? `<span class="pill on-pill">${icon('check', 'sm')} This week</span>` : ''}</div>
            ${rs.length ? `<p class="small split-order">${rs.map((r) => esc(r.name)).join(' <span class="muted">→</span> ')}</p>` : ''}
            <div class="actions">${on ? '' : `<button class="btn primary sm" data-act="split-use" data-id="${x.id}">Use this week</button>`}<a href="#/split/${x.id}" class="btn sm">Edit</a></div>
          </section>`; }).join('') : `<div class="empty slim">A split is a week's plan: how many days, and which routines in what order. Make one for 3 days, one for 4, one for 6, then pick the one that fits each week.</div>`}
      </section>
      <div class="sec-head"><h2>All routines</h2></div>
      ${db.routines.length ? db.routines.map((r, i) => `<section class="card rcard">
          <div class="row"><a href="#/routine/${r.id}" class="grow"><b class="block">${esc(r.name)}</b><small class="muted">${u.plural(r.items.length, 'exercise')} · ${u.plural(r.items.reduce((n, it) => n + (+it.sets || 0), 0), 'set')}${lastDone(r)}</small></a>
            <span class="row move"><button class="icon-btn sm" data-act="routine-move" data-id="${r.id}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${icon('up')}</button><button class="icon-btn sm" data-act="routine-move" data-id="${r.id}" data-d="1" ${i === db.routines.length - 1 ? 'disabled' : ''} aria-label="Move down">${icon('down')}</button></span></div>
          <ul class="ex-mini">${r.items.map((it) => `<li><span>${esc(exLabel({ ex: it.ex, v: it.v }))}</span><small class="muted">${it.sets} × ${it.reps}</small></li>`).join('')}</ul>
          <div class="actions"><button class="btn primary sm" data-act="start" data-id="${r.id}">${icon('play')} Start</button><a href="#/routine/${r.id}" class="btn sm">Edit</a></div>
        </section>`).join('') : `<div class="empty big"><p>A routine is a workout you repeat: its exercises, sets and reps. Start from a proven program or build your own.</p></div>`}
      <section class="sec">
        <div class="sec-head"><h2>Starter programs</h2></div>
        ${P.PROGRAMS.map((p) => `<button class="card prog" data-act="program" data-id="${p.id}"><span class="grow"><b class="block">${esc(p.name)}</b><small class="muted">${esc(p.days)} · ${u.plural(p.routines.length, 'workout')}</small></span>${icon('plus')}</button>`).join('')}
      </section>`;
  }
  function lastDone(r) { const w = S.finished().find((x) => x.routine === r.id); return w ? ' · last ' + u.relDay(w.date).toLowerCase() : ''; }

  const backLink = (from) => (from === 'lib' ? `<a href="#/library/${libTab}" class="back">${icon('left')} Workouts & exercises</a>` : `<a href="#/routines" class="back">${icon('left')} Routines</a>`);
  function viewRoutine(id, from) {
    const r = S.find('routines', id);
    if (!r) return `${backLink(from)}<div class="empty">That routine was deleted.</div>`;
    return `${backLink(from)}
      <header class="page-head"><div><button class="title-btn" data-act="routine-rename" data-id="${r.id}"><h1>${esc(r.name)}</h1></button><p class="muted">Tap the name to rename. Sets and reps are your goal for each exercise.</p></div></header>
      ${r.items.length ? `<div class="card list">${r.items.map((it, i) => `<div class="ritem">
          <div class="row"><a href="#/exercise/${esc(it.ex)}" class="grow"><b>${esc(exName(it.ex))}</b></a>
            <span class="row move"><button class="icon-btn sm" data-act="ritem-move" data-id="${r.id}" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${icon('up')}</button><button class="icon-btn sm" data-act="ritem-move" data-id="${r.id}" data-i="${i}" data-d="1" ${i === r.items.length - 1 ? 'disabled' : ''} aria-label="Move down">${icon('down')}</button><button class="icon-btn sm" data-act="ritem-del" data-id="${r.id}" data-i="${i}" aria-label="Remove">${icon('x')}</button></span></div>
          ${((S.exById(it.ex) || {}).equip || []).length > 1 ? `<div class="equip">${eqOrder(S.exById(it.ex).equip).map((q) => `<button class="${(it.v || S.exById(it.ex).equip[0]) === q ? 'on' : ''}" data-act="ritem-v" data-id="${r.id}" data-i="${i}" data-v="${esc(q)}">${esc(q)}</button>`).join('')}</div>` : ''}
          <div class="row sr">
            <span class="stepper-sm"><button data-act="ritem-sets" data-id="${r.id}" data-i="${i}" data-d="-1" aria-label="Fewer sets">−</button><b>${it.sets}</b><button data-act="ritem-sets" data-id="${r.id}" data-i="${i}" data-d="1" aria-label="More sets">+</button><small>sets</small></span>
            <span class="times">×</span>
            <span class="stepper-sm"><button data-act="ritem-reps" data-id="${r.id}" data-i="${i}" data-d="-1" aria-label="Fewer reps">−</button><b>${it.reps}</b><button data-act="ritem-reps" data-id="${r.id}" data-i="${i}" data-d="1" aria-label="More reps">+</button><small>${(S.exById(it.ex) || {}).kind === 'time' ? 'min' : 'reps'}</small></span>
          </div>
        </div>`).join('')}</div>` : `<div class="empty slim">No exercises yet.</div>`}
      <button class="btn add-ex" data-act="ritem-add" data-id="${r.id}">${icon('plus')} Add exercise</button>
      <div class="actions w-actions">
        <button class="btn primary big" data-act="start" data-id="${r.id}">${icon('play')} Start this workout</button>
        <button class="btn ghost danger" data-act="routine-del" data-id="${r.id}">Delete routine</button>
      </div>`;
  }

  function viewSplit(id, from) {
    const x = S.find('splits', id);
    if (!x) return `${backLink(from)}<div class="empty">That split was deleted.</div>`;
    const rs = S.splitRoutines(x), on = S.db.settings.split === x.id;
    const rest = S.db.routines.filter((r) => !x.routines.includes(r.id));
    return `${backLink(from)}
      <header class="page-head"><div><button class="title-btn" data-act="split-rename" data-id="${x.id}"><h1>${esc(x.name)}</h1></button><p class="muted">Tap the name to rename. Up next goes through these routines in order, then starts over.</p></div></header>
      <section class="card sec"><h2>Days a week</h2>
        <div class="seg">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<label><input type="radio" name="days" value="${n}" ${x.days === n ? 'checked' : ''} data-act="split-days" data-id="${x.id}"><span>${n}</span></label>`).join('')}</div>
        <p class="muted small">Your weekly goal in the weeks you pick this split.</p></section>
      <section class="sec">
        <div class="sec-head"><h2>Routines, in order</h2><span class="count">${rs.length}</span></div>
        ${rs.length ? `<div class="card list">${rs.map((r, i) => `<div class="list-row">
            <a href="#/routine/${r.id}" class="grow"><span class="block"><b>${i + 1}.</b> ${esc(r.name)}</span><small class="muted">${u.plural(r.items.length, 'exercise')}</small></a>
            <span class="row move"><button class="icon-btn sm" data-act="split-move" data-id="${x.id}" data-i="${i}" data-d="-1" ${i === 0 ? 'disabled' : ''} aria-label="Move up">${icon('up')}</button><button class="icon-btn sm" data-act="split-move" data-id="${x.id}" data-i="${i}" data-d="1" ${i === rs.length - 1 ? 'disabled' : ''} aria-label="Move down">${icon('down')}</button><button class="icon-btn sm" data-act="split-drop" data-id="${x.id}" data-r="${r.id}" aria-label="Take out of this split">${icon('x')}</button></span>
          </div>`).join('')}</div>` : `<div class="empty slim">Add the routines this split goes through.</div>`}
        ${rest.length ? `<p class="muted small">Tap to add:</p><div class="chips add-chips">${rest.map((r) => `<button data-act="split-add" data-id="${x.id}" data-r="${r.id}">${icon('plus', 'sm')} ${esc(r.name)}</button>`).join('')}</div>` : ''}
        <button class="link small" data-act="split-routine-new" data-id="${x.id}">Make a new routine for this split</button>
      </section>
      <div class="actions w-actions">
        ${on ? `<p class="center small muted">${icon('check', 'sm')} This is your split this week.</p>` : `<button class="btn primary big" data-act="split-use" data-id="${x.id}">Use this week</button>`}
        <button class="btn ghost danger" data-act="split-del" data-id="${x.id}">Delete split</button>
      </div>`;
  }

  // ================= History =================
  function viewHistory() {
    const fin = S.finished();
    const days = new Map();
    fin.forEach((w) => days.set(w.date, (days.get(w.date) || 0) + 1));
    const inMonth = fin.filter((w) => w.date.startsWith(histMonth));
    const shown = histDay ? fin.filter((w) => w.date === histDay) : inMonth;
    const st = inMonth.reduce((a, w) => { const s = S.workoutStats(w); a.mins += s.mins; a.vol += s.volume; a.sets += s.sets; return a; }, { mins: 0, vol: 0, sets: 0 });
    return `${head('History', `${u.plural(fin.length, 'workout')} logged`)}
      <section class="card">
        <div class="month-nav"><button class="icon-btn" data-act="month" data-d="-1" aria-label="Previous month">${icon('left')}</button><h2>${esc(u.monthName(histMonth))}</h2><button class="icon-btn" data-act="month" data-d="1" aria-label="Next month">${icon('right')}</button></div>
        ${u.monthGrid(histMonth, (d, i) => `<button class="cal-day ${d === u.today() ? 'is-today' : ''} ${d === histDay ? 'sel' : ''} ${days.has(d) ? 'has' : ''}" data-act="day" data-d="${d}" ${d > u.today() ? 'disabled' : ''} aria-label="${esc(u.fmt(d, { month: 'long', day: 'numeric' }))}${days.has(d) ? ', workout' : ''}">${i}<span class="marks">${days.has(d) ? '<i></i>' : ''}</span></button>`)}
        <div class="wstats month-stats"><span><b>${inMonth.length}</b> workouts</span><span><b>${st.mins ? mins(st.mins) : '–'}</b> time</span><span><b>${st.vol ? big(st.vol) : '–'}</b> ${unit()} lifted</span></div>
      </section>
      <section class="sec">
        <div class="sec-head"><h2>${histDay ? esc(u.fmt(histDay, { weekday: 'long', month: 'long', day: 'numeric' })) : esc(u.monthName(histMonth, false))}</h2>${histDay ? `<button class="count link" data-act="day" data-d="">Whole month</button>` : ''}</div>
        ${shown.length ? shown.map(workoutCard).join('') : `<div class="empty slim">${histDay ? 'No workout that day.' : 'No workouts this month.'} <button class="link" data-act="log-past">Log a past workout</button></div>`}
      </section>
      ${shown.length ? `<button class="link small center" data-act="log-past">Log a past workout</button>` : ''}`;
  }

  // ================= Progress =================
  function viewProgress() {
    const db = S.db, t = u.today(), goal = S.goalFor(u.weekStart(t));
    const wk0 = u.weekStart(t);
    const weeks = Array.from({ length: 12 }, (_, i) => u.addDays(wk0, -7 * (11 - i))).map((d) => ({ d, n: S.weekCount(d), g: S.goalFor(d) }));
    const body = db.body.slice().sort((a, b) => a.date.localeCompare(b.date));
    const used = new Map();
    S.finished().forEach((w) => w.entries.forEach((e) => { if (!used.has(e.ex)) used.set(e.ex, w.date); }));
    const q = exQuery.trim().toLowerCase();
    const list = db.exercises.filter((x) => !x.hidden || used.has(x.id)).filter((x) => !q || x.name.toLowerCase().includes(q) || x.muscle.toLowerCase().includes(q))
      .sort((a, b) => (used.has(b.id) - used.has(a.id)) || (used.get(b.id) || '').localeCompare(used.get(a.id) || '') || a.name.localeCompare(b.name));
    const bwFirst = body[0], bwLast = body[body.length - 1];
    return `${head('Progress')}
      <section class="card sec">
        <div class="row"><h2>Workouts per week</h2><span class="count">goal ${goal}</span></div>
        ${barChart(weeks.map((w) => ({ x: w.d, y: w.n, goal: w.g, tip: `Week of ${u.fmt(w.d, { month: 'short', day: 'numeric' })}: ${w.n} of ${w.g} workouts` })), goal)}
        <p class="muted small">Last 12 weeks. ${weeks.filter((w) => w.n >= w.g).length} of 12 met that week's goal${weeks.some((w) => w.g !== goal) ? ' (each week counts against the split picked for it)' : ` of ${goal}`}.</p>
      </section>

      <section class="card sec">
        <div class="row"><h2>Body weight</h2><button class="btn sm" data-act="bw-new">${icon('plus')} Log</button></div>
        ${body.length >= 2 ? lineChart(body.map((b) => ({ x: b.date, y: num(b.weight), tip: `${u.fmt(b.date, { month: 'short', day: 'numeric' })}: ${n1(b.weight)} ${unit()}` })), (v) => n1(v)) : ''}
        ${body.length ? `<p class="small"><b>${n1(bwLast.weight)} ${unit()}</b> <span class="muted">${esc(u.relDay(bwLast.date).toLowerCase())}${body.length > 1 ? ` · ${num(bwLast.weight) - num(bwFirst.weight) >= 0 ? '+' : '−'}${n1(Math.abs(num(bwLast.weight) - num(bwFirst.weight)))} ${unit()} since ${esc(u.fmt(bwFirst.date, { month: 'short', day: 'numeric' }))}` : ''}</span></p>
          <details class="later"><summary>All entries</summary><div class="card list">${body.slice().reverse().map((b) => `<button class="list-row" data-act="bw-edit" data-id="${b.id}"><span>${esc(u.fmt(b.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }))}</span><b>${n1(b.weight)} ${unit()}</b></button>`).join('')}</div></details>`
          : `<p class="muted small">Weigh in now and then (same time of day is best) to see the trend.</p>`}
      </section>

      <section class="sec">
        <div class="sec-head"><h2>Exercises</h2><button class="count link" data-act="ex-new">${icon('plus', 'sm')} New</button></div>
        <label class="quick search">${icon('search')}<input type="search" placeholder="Search exercises" value="${esc(exQuery)}" data-exsearch aria-label="Search exercises"></label>
        <div id="ex-list">${(() => { const row = (x) => {
          const rec = used.has(x.id) ? S.records(x.id) : null;
          const val = !rec ? '' : x.kind === 'weight' && rec.best ? `${n1(rec.best.best)} ${unit()}` : x.kind === 'weight' && rec.top ? `${n1(rec.top.top)} ${unit()}` : x.kind === 'body' && rec.reps ? `${rec.reps.reps} reps` : x.kind === 'time' && rec.count ? u.plural(rec.count, 'time') : '';
          return `<a href="#/exercise/${x.id}" class="list-row ex-row"><span><span class="block">${esc(x.name)}</span><small class="muted">${esc(x.muscle)}${used.has(x.id) ? ' · ' + esc(u.relDay(used.get(x.id))) : ''}</small></span>${val ? `<span class="amt"><b>${esc(val)}</b><small class="muted">${x.kind === 'weight' && rec.best ? 'est. 1-rep max' : x.kind === 'weight' ? 'heaviest' : 'best'}</small></span>` : ''}</a>`;
        }; const on = list.filter((x) => used.has(x.id)), off = list.filter((x) => !used.has(x.id));
          return (on.length ? `<div class="card list">${on.map(row).join('')}</div>` : '') + (off.length ? (on.length && !q ? `<details class="later"><summary>More exercises (${off.length})</summary><div class="card list">${off.map(row).join('')}</div></details>` : `<div class="card list">${off.map(row).join('')}</div>`) : ''); })()}</div>
      </section>`;
  }

  function viewExercise(id) {
    const x = S.exById(id);
    if (!x) return `<a href="#/progress" class="back">${icon('left')} Progress</a><div class="empty">That exercise was deleted.</div>`;
    const eq = (x.equip || []).length > 1 ? x.equip : null;
    if (eq && !eq.includes(exVar[id])) exVar[id] = eq.includes(S.lastUsedV(id)) ? S.lastUsedV(id) : eq[0];
    const v = eq ? exVar[id] : undefined;
    const h = S.exHistory(id, v), rec = S.records(id, v);
    const kind = x.kind;
    const useTop = kind === 'weight' && !h.some((p) => p.best);
    const chart = useTop ? h.map((p) => ({ x: p.date, y: p.top, tip: `${u.fmt(p.date, { month: 'short', day: 'numeric' })}: heaviest ${n1(p.top)} ${unit()}` }))
      : kind === 'weight' ? h.filter((p) => p.best).map((p) => ({ x: p.date, y: p.best, tip: `${u.fmt(p.date, { month: 'short', day: 'numeric' })}: est. ${n1(p.best)} ${unit()} (top set ${n1(p.top)} ${unit()})` }))
      : kind === 'body' ? h.map((p) => ({ x: p.date, y: p.reps, tip: `${u.fmt(p.date, { month: 'short', day: 'numeric' })}: best set ${p.reps}` }))
      : h.map((p) => ({ x: p.date, y: p.mins, tip: `${u.fmt(p.date, { month: 'short', day: 'numeric' })}: ${mins(p.mins)}${p.dist ? ', ' + n1(p.dist) + ' ' + dist() : ''}` }));
    const stats = kind === 'weight' ? [
      ...(rec.best ? [[n1(rec.best.best), `est. 1-rep max (${unit()})`]] : []), [rec.top ? n1(rec.top.top) : '–', `heaviest (${unit()})`],
      [rec.vol ? big(rec.vol.vol) : '–', `most volume in a workout`], [rec.count, rec.count === 1 ? 'workout' : 'workouts'],
    ] : kind === 'body' ? [[rec.reps ? rec.reps.reps : '–', /plank|second/i.test(x.name) ? 'longest (seconds)' : 'most reps in a set'], [rec.count, rec.count === 1 ? 'workout' : 'workouts']]
      : [[h.length ? mins(Math.max(...h.map((p) => p.mins))) : '–', 'longest'], [h.length ? n1(Math.max(...h.map((p) => p.dist))) : '–', `farthest (${dist()})`], [rec.count, rec.count === 1 ? 'workout' : 'workouts']];
    return `<a href="#/progress" class="back">${icon('left')} Progress</a>
      ${head(x.name, `${esc(x.muscle)} · ${esc((P.KINDS.find(([k]) => k === kind) || [, ''])[1])}`, `<button class="btn sm" data-act="ex-edit" data-id="${x.id}">Edit</button>`)}
      ${x.notes ? `<p class="card small pre">${esc(x.notes)}</p>` : ''}
      ${eq ? `<div class="seg">${eqOrder(eq).map((q) => `<label><input type="radio" name="exv" value="${esc(q)}" ${q === v ? 'checked' : ''} data-act="ex-v" data-id="${x.id}"><span>${esc(q)}</span></label>`).join('')}</div>` : ''}
      <section class="stats">${stats.map(([b, s]) => `<div class="card stat"><b>${esc(b)}</b><span>${esc(s)}</span></div>`).join('')}</section>
      ${chart.length >= 2 ? `<section class="card sec"><h2>${useTop ? 'Heaviest weight' : kind === 'weight' ? 'Estimated 1-rep max' : kind === 'body' ? 'Best set' : 'Time'}</h2>${lineChart(chart, (v) => (kind === 'time' ? Math.round(v) + 'm' : n1(v)))}
        ${kind === 'weight' && !useTop ? `<p class="muted small">The weight you could likely lift once, worked out from your best set each workout. It rises as you get stronger, even when you change reps.</p>` : ''}</section>` : ''}
      <section class="sec">
        <div class="sec-head"><h2>Every time</h2><span class="count">${h.length}</span></div>
        ${h.length ? `<div class="card list">${h.slice().reverse().map((p) => `<a href="#/workout/${p.workout}" class="list-row hist-row"><span><span class="block">${esc(u.fmt(p.date, { weekday: 'short', month: 'short', day: 'numeric' }))}</span><small class="muted">${esc(p.sets.map((s) => kind === 'time' ? `${n1(s.r)}m${s.d ? ' ' + n1(s.d) + ' ' + dist() : ''}` : s.w ? `${n1(s.w)}×${s.r}` : `${s.r}`).join(', '))}</small></span>${kind === 'weight' && p.best ? `<span class="amt"><b>${n1(p.best)}</b><small class="muted">est. max</small></span>` : ''}</a>`).join('')}</div>`
          : `<div class="empty slim">Not done yet. It'll show here after a workout.</div>`}
      </section>`;
  }

  // ---------- Charts (single series: one accent color, no legend, a tip on each point) ----------
  const W = 340, H = 170, PAD = { l: 36, r: 12, t: 14, b: 24 };
  function niceTicks(lo, hi, n = 4) {
    if (lo === hi) { lo -= 1; hi += 1; }
    const raw = (hi - lo) / n, mag = Math.pow(10, Math.floor(Math.log10(raw)));
    const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
    const out = [];
    for (let v = Math.floor(lo / step) * step; v <= hi + step * 0.001; v += step) out.push(Math.round(v * 1000) / 1000);
    if (out[out.length - 1] < hi) out.push(out[out.length - 1] + step);
    return out;
  }
  function lineChart(pts, fmt) {
    const xs = pts.map((p) => u.parse(p.x).getTime());
    const x0 = Math.min(...xs), x1 = Math.max(...xs) || x0 + 1;
    const ys = pts.map((p) => p.y);
    const pad = (Math.max(...ys) - Math.min(...ys)) * 0.1 || 1;
    const ticks = niceTicks(Math.min(...ys) - pad, Math.max(...ys) + pad);
    const y0 = ticks[0], y1 = ticks[ticks.length - 1];
    const X = (t) => PAD.l + (x1 === x0 ? 0.5 : (t - x0) / (x1 - x0)) * (W - PAD.l - PAD.r);
    const Y = (v) => H - PAD.b - ((v - y0) / (y1 - y0)) * (H - PAD.t - PAD.b);
    const xy = pts.map((p, i) => [X(xs[i]), Y(p.y)]);
    const path = xy.map(([a, b], i) => (i ? 'L' : 'M') + a.toFixed(1) + ' ' + b.toFixed(1)).join('');
    const last = xy[xy.length - 1];
    const months = [];
    for (let d = new Date(x0); d.getTime() <= x1; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) { const f = new Date(d.getFullYear(), d.getMonth(), 1).getTime(); if (f >= x0) months.push(f); }
    const xl = months.length >= 2 && months.length <= 8 ? months : [x0, x1];
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart">
      ${ticks.map((v) => `<line class="grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${PAD.l - 6}" y="${Y(v) + 3.5}" text-anchor="end">${esc(fmt(v))}</text>`).join('')}
      ${xl.map((t) => `<text class="axis" x="${X(t)}" y="${H - 6}" text-anchor="${t === x0 ? 'start' : t === x1 ? 'end' : 'middle'}">${esc(new Date(t).toLocaleDateString(undefined, xl === months ? { month: 'short' } : { month: 'short', day: 'numeric' }))}</text>`).join('')}
      <path class="line" d="${path}"/>
      ${pts.length <= 24 ? xy.map(([a, b]) => `<circle class="dot" cx="${a}" cy="${b}" r="3.5"/>`).join('') : ''}
      <circle class="dot end" cx="${last[0]}" cy="${last[1]}" r="4.5"/>
      <text class="end-label" x="${Math.min(last[0], W - PAD.r)}" y="${last[1] - 10}" text-anchor="end">${esc(fmt(pts[pts.length - 1].y))}</text>
      ${xy.map(([a, b], i) => `<circle class="hit" cx="${a}" cy="${b}" r="13" data-tip="${esc(pts[i].tip)}"/>`).join('')}
    </svg><div class="tip" hidden></div></div>`;
  }
  function barChart(pts, goal) {
    const max = Math.max(goal + 1, ...pts.map((p) => p.y));
    const ticks = niceTicks(0, max, 3).filter((v) => Number.isInteger(v));
    const y1 = ticks[ticks.length - 1];
    const bw = (W - PAD.l - PAD.r) / pts.length;
    const Y = (v) => H - PAD.b - (v / y1) * (H - PAD.t - PAD.b);
    return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Bar chart of workouts per week">
      ${ticks.map((v) => `<line class="grid" x1="${PAD.l}" x2="${W - PAD.r}" y1="${Y(v)}" y2="${Y(v)}"/><text class="axis" x="${PAD.l - 6}" y="${Y(v) + 3.5}" text-anchor="end">${v}</text>`).join('')}
      ${pts.map((p, i) => {
        const x = PAD.l + i * bw + 1, w = bw - 2, top = Y(p.y), base = Y(0), r = Math.min(4, w / 2, base - top);
        const shape = p.y ? `<path class="bar-mark ${p.y >= (p.goal || goal) ? 'met' : ''}" d="M${x} ${base}V${top + r}Q${x} ${top} ${x + r} ${top}H${x + w - r}Q${x + w} ${top} ${x + w} ${top + r}V${base}Z"/>` : '';
        return `${shape}<rect class="hit" x="${x}" y="${PAD.t}" width="${w}" height="${base - PAD.t}" data-tip="${esc(p.tip)}"/>${i % 3 === 0 || i === pts.length - 1 ? `<text class="axis" x="${x + w / 2}" y="${H - 6}" text-anchor="middle">${esc(i === pts.length - 1 ? 'This wk' : u.fmt(p.x, { month: 'short', day: 'numeric' }))}</text>` : ''}`;
      }).join('')}
      <line class="goal-line" x1="${PAD.l}" x2="${W - PAD.r}" y1="${Y(goal)}" y2="${Y(goal)}"/><text class="goal-label" x="${W - PAD.r}" y="${Y(goal) - 5}" text-anchor="end">goal</text>
    </svg><div class="tip" hidden></div></div>`;
  }
  function showTip(el) {
    const chart = el.closest('.chart'), tip = chart.querySelector('.tip');
    chart.querySelectorAll('.hit.on').forEach((h) => h.classList.remove('on'));
    el.classList.add('on');
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const cb = chart.getBoundingClientRect(), eb = el.getBoundingClientRect();
    const x = eb.left + eb.width / 2 - cb.left;
    tip.style.left = Math.max(4, Math.min(cb.width - tip.offsetWidth - 4, x - tip.offsetWidth / 2)) + 'px';
    tip.style.top = Math.max(0, (el.tagName === 'rect' ? eb.top + eb.height - 40 : eb.top) - cb.top - tip.offsetHeight - 4) + 'px';
  }
  main.addEventListener('pointerover', (e) => { const h = e.target.closest && e.target.closest('.chart [data-tip]'); if (h) showTip(h); });
  main.addEventListener('pointerdown', (e) => { const h = e.target.closest && e.target.closest('.chart [data-tip]'); if (h) showTip(h); });
  main.addEventListener('pointerleave', (e) => { if (e.target.classList && e.target.classList.contains('chart')) e.target.querySelector('.tip').hidden = true; }, true);

  // ================= Sheets =================
  function pickExercise(title, onPick) {
    const list = () => S.db.exercises.filter((x) => !x.hidden).sort((a, b) => P.MUSCLES.indexOf(a.muscle) - P.MUSCLES.indexOf(b.muscle) || a.name.localeCompare(b.name));
    const s = u.sheet({
      title,
      body: `<label class="quick search">${icon('search')}<input type="search" name="q" placeholder="Search or type a new name" autocomplete="off" aria-label="Search exercises"></label>
        <div class="pick-list">${list().map((x) => `<button type="button" class="pick" data-id="${x.id}" data-name="${esc(x.name.toLowerCase())} ${esc(x.muscle.toLowerCase())}"><span>${esc(x.name)}</span><small class="muted">${esc(x.muscle)}</small></button>`).join('')}</div>
        <button type="button" class="btn new-ex">${icon('plus')} New exercise</button>`,
      onMount(form) {
        const q = form.querySelector('[name=q]'), nb = form.querySelector('.new-ex');
        q.oninput = () => {
          const v = q.value.trim().toLowerCase();
          form.querySelectorAll('.pick').forEach((b) => { b.hidden = !!v && !b.dataset.name.includes(v); });
          nb.innerHTML = icon('plus') + ' ' + (v ? `New exercise: “${esc(q.value.trim())}”` : 'New exercise');
        };
        form.querySelectorAll('.pick').forEach((b) => (b.onclick = () => { s.close(); onPick(S.exById(b.dataset.id)); }));
        nb.onclick = () => { const name = q.value.trim(); s.close(); setTimeout(() => exerciseSheet(null, name, onPick), 30); };
        setTimeout(() => { if (matchMedia('(pointer: fine)').matches) q.focus(); }, 60);
      },
    });
  }

  // Exercises that are usually done with either dumbbells or a cable start with that toggle on.
  function guessEquip(name) {
    const n = name.toLowerCase();
    if (/\b(raise|fly|flye|curl|extension|kickback|pushdown|row|pullover|cross)/.test(n)) return /cable/.test(n) ? ['Cable', 'Dumbbell'] : ['Dumbbell', 'Cable'];
    return [];
  }
  // Deleting an exercise you've logged keeps its name and sets in History (it's only hidden from
  // your lists and routines, and can be brought back). One never logged is removed completely.
  async function deleteExercise(x) {
    const n = S.db.workouts.filter((w) => w.entries.some((e) => e.ex === x.id)).length;
    const inR = S.db.routines.filter((r) => r.items.some((it) => it.ex === x.id)).length;
    const msg = `Delete ${x.name}?` + (inR ? ` It comes out of ${u.plural(inR, 'workout plan')}.` : '') + (n ? ` Your ${u.plural(n, 'logged workout')} with it stay in History.` : '');
    if (!(await u.confirm(msg))) return false;
    S.db.routines.forEach((r) => { r.items = r.items.filter((it) => it.ex !== x.id); });
    if (n) { x.hidden = true; S.save(); } else S.remove('exercises', x.id);
    u.toast(`Deleted ${x.name}`, n ? { label: 'Undo', run: () => { x.hidden = false; S.save(); render(); } } : undefined);
    return true;
  }

  // What an exercise is done with when no options were set, read from its name.
  function baseEquip(name) {
    const n = name.toLowerCase();
    return /dumbbell/.test(n) ? 'Dumbbell' : /cable|pulldown|pushdown|face pull/.test(n) ? 'Cable' : /machine|leg press|leg curl|leg extension/.test(n) ? 'Machine' : /kettlebell/.test(n) ? 'Kettlebell' : /band/.test(n) ? 'Band' : 'Barbell';
  }
  function exerciseSheet(x, presetName, onCreate) {
    const isNew = !x;
    x = x || { name: presetName || '', muscle: 'Other', kind: 'weight', equip: guessEquip(presetName || ''), notes: '' };
    const eqNow = x.equip || [];
    const eqAll = P.EQUIP.concat(eqNow.filter((q) => !P.EQUIP.includes(q)));
    u.sheet({
      title: isNew ? 'New exercise' : 'Edit exercise',
      submit: isNew ? 'Add exercise' : 'Save',
      body: `<label class="field"><span>Name</span><input name="name" value="${esc(x.name)}" ${isNew && !x.name ? 'autofocus' : ''} placeholder="e.g. Cable lateral raise"></label>
        <label class="field"><span>Body part</span><select name="muscle">${P.MUSCLES.map((m) => `<option ${m === x.muscle ? 'selected' : ''}>${m}</option>`).join('')}</select></label>
        <fieldset class="field"><legend>What you log</legend><div class="seg three-seg">${P.KINDS.map(([k, l]) => `<label><input type="radio" name="kind" value="${k}" ${x.kind === k ? 'checked' : ''}><span>${esc(l)}</span></label>`).join('')}</div></fieldset>
        <fieldset class="field"><legend>Ways you do it <em>(pick 2 or more to switch during a workout; the first ticked is the usual one)</em></legend>
          <div class="eq-pick">${eqAll.map((q) => `<label><input type="checkbox" name="equip" value="${esc(q)}" ${eqNow.includes(q) ? 'checked' : ''}><span>${esc(q)}</span></label>`).join('')}</div></fieldset>
        <label class="field"><span>Notes <em>(seat height, grip, form cues)</em></span><textarea name="notes" rows="3">${esc(x.notes)}</textarea></label>`,
      danger: isNew ? null : { label: 'Delete', run: async () => { if (!(await deleteExercise(x))) return false; if (/^#\/exercise\//.test(route)) go('#/progress'); else render(); return true; } },
      onMount(form) {
        if (!isNew) return;
        const nm = form.querySelector('[name=name]');
        let touched = false;
        form.querySelectorAll('[name=equip]').forEach((c) => c.addEventListener('change', () => { touched = true; }));
        nm.addEventListener('input', () => { if (touched) return; const g = guessEquip(nm.value); form.querySelectorAll('[name=equip]').forEach((c) => { c.checked = g.includes(c.value); }); });
      },
      onSubmit(fd) {
        const name = (fd.get('name') || '').trim();
        if (!name) { u.toast('Give it a name.'); return false; }
        const picked = fd.getAll('equip');
        // Keep the order they were in, with newly ticked ones after.
        const equip = eqNow.filter((q) => picked.includes(q)).concat(picked.filter((q) => !eqNow.includes(q)));
        const v = { name, muscle: fd.get('muscle') || 'Other', kind: fd.get('kind') || 'weight', equip, notes: (fd.get('notes') || '').trim() };
        if (isNew) { const nx = S.add('exercises', v); if (onCreate) onCreate(nx); else render(); } else { Object.assign(x, v); S.save(); render(); }
      },
    });
  }

  function bodySheet(b) {
    const isNew = !b;
    const last = S.db.body.slice().sort((a, c) => c.date.localeCompare(a.date))[0];
    b = b || { date: u.today(), weight: '' };
    u.sheet({
      title: isNew ? 'Log body weight' : 'Edit weigh-in',
      body: `<div class="two"><label class="field"><span>Weight (${unit()})</span><input name="weight" inputmode="decimal" value="${esc(b.weight)}" placeholder="${last ? esc(n1(last.weight)) : ''}" autofocus></label>
        <label class="field"><span>Date</span><input name="date" type="date" value="${esc(b.date)}" max="${u.today()}"></label></div>`,
      danger: isNew ? null : { label: 'Delete', run: () => { S.remove('body', b.id); render(); } },
      onSubmit(fd) {
        const w = num(fd.get('weight'));
        if (!w) { u.toast('Enter your weight.'); return false; }
        const v = { date: fd.get('date') || u.today(), weight: w };
        if (isNew) { const same = S.db.body.find((x) => x.date === v.date); if (same) same.weight = w, S.save(); else S.add('body', v); } else { Object.assign(b, v); S.save(); }
        render(); u.toast('Weight saved');
      },
    });
  }

  function textSheet(title, label, value, onSave) {
    u.sheet({ title, body: `<label class="field"><span>${esc(label)}</span><input name="v" value="${esc(value)}" autofocus></label>`, onSubmit(fd) { const v = (fd.get('v') || '').trim(); if (!v) return false; onSave(v); render(); } });
  }

  function finishSheet(w) {
    const undone = w.entries.reduce((n, e) => n + e.sets.filter((s) => !s.done).length, 0);
    const doneN = w.entries.reduce((n, e) => n + e.sets.filter((s) => s.done).length, 0);
    if (!doneN) { u.toast('Tick off at least one set first, or cancel the workout.'); return; }
    u.sheet({
      title: 'Finish workout?',
      submit: 'Finish',
      body: `<p>${u.plural(doneN, 'set')} done${undone ? `. <b>${u.plural(undone, 'set')} not ticked</b> will be left out.` : '. Nice work.'}</p>`,
      onSubmit() {
        S.finishWorkout(w); stopRest();
        const prs = S.prsIn(w);
        go('#/workout/' + w.id);
        u.toast(prs.length ? `Saved. ${u.plural(prs.length, 'new record')}!` : 'Workout saved');
      },
    });
  }

  function entryMenu(w, ei) {
    const e = w.entries[ei], x = S.exById(e.ex) || { name: 'Exercise' };
    const s = u.sheet({
      title: x.name,
      submit: 'Save note',
      body: `<label class="field"><span>Note for this workout</span><textarea name="note" rows="2" placeholder="e.g. used the blue band, felt easy">${esc(e.note)}</textarea></label>
        ${S.exById(e.ex) ? `<fieldset class="field"><legend>Equipment <em>(tick another to get a switch, e.g. dumbbells when the bar is taken)</em></legend>
          <div class="eq-pick">${P.EQUIP.concat((S.exById(e.ex).equip || []).filter((q) => !P.EQUIP.includes(q))).map((q) => `<label><input type="checkbox" data-eq="${esc(q)}" ${(S.exById(e.ex).equip || []).includes(q) ? 'checked' : ''}><span>${esc(q)}</span></label>`).join('')}</div></fieldset>` : ''}
        <div class="actions">
          <button type="button" class="btn sm" data-m="up" ${ei === 0 ? 'disabled' : ''}>${icon('up')} Move up</button>
          <button type="button" class="btn sm" data-m="down" ${ei === w.entries.length - 1 ? 'disabled' : ''}>${icon('down')} Move down</button>
          <button type="button" class="btn sm" data-m="swap">Swap exercise</button>
          <a class="btn sm" href="#/exercise/${esc(e.ex)}" data-m="open">History</a>
        </div>`,
      danger: { label: 'Remove exercise', run: () => { const [rm] = w.entries.splice(ei, 1); S.save(); render(); u.toast(`Removed ${x.name}`, { label: 'Undo', run: () => { w.entries.splice(ei, 0, rm); S.save(); render(); } }); } },
      onMount(form) {
        // Ticking equipment applies at once: the switch appears on the card behind this sheet.
        form.querySelectorAll('[data-eq]').forEach((c) => (c.onchange = () => {
          const xx = S.exById(e.ex), q = c.dataset.eq;
          let list = (xx.equip || []).slice();
          if (c.checked) {
            if (!list.length) { const base = baseEquip(xx.name); if (base !== q) { list.push(base); const bc = form.querySelector(`[data-eq="${base}"]`); if (bc) bc.checked = true; } }
            if (!list.includes(q)) list.push(q);
            e.v = q; // switch to what was just ticked
          } else {
            list = list.filter((y) => y !== q);
            if (e.v === q) e.v = list[0] || '';
          }
          xx.equip = list; S.save(); render();
        }));
        form.querySelectorAll('[data-m]').forEach((b) => (b.onclick = (ev) => {
          const m = b.dataset.m;
          if (m === 'open') { s.close(); return; }
          ev.preventDefault();
          if (m === 'up' || m === 'down') { const j = ei + (m === 'up' ? -1 : 1); [w.entries[ei], w.entries[j]] = [w.entries[j], w.entries[ei]]; S.save(); s.close(); render(); }
          if (m === 'swap') { s.close(); setTimeout(() => pickExercise('Swap for', (nx) => { const fresh = S.entryFor(nx.id, e.sets.length); fresh.target = e.target; w.entries[ei] = fresh; S.save(); render(); }), 30); }
        }));
      },
      onSubmit(fd) { e.note = (fd.get('note') || '').trim(); S.save(); render(); },
    });
  }

  function programSheet(pid) {
    const p = P.PROGRAMS.find((x) => x.id === pid);
    u.sheet({
      title: p.name,
      submit: `Add ${u.plural(p.routines.length, 'routine')}`,
      body: `<p class="muted">${esc(p.days)}. ${esc(p.blurb)}</p>
        ${p.routines.map(([n, items]) => `<div class="card list"><p class="ink" style="padding-top:10px">${esc(n)}</p><ul class="ex-mini">${items.map(([e, s, r]) => `<li><span>${esc(e)}</span><small class="muted">${s} × ${r}</small></li>`).join('')}</ul></div>`).join('')}
        <p class="muted small">You can change any exercise, set or rep afterwards. Start light: pick weights you could lift a couple more times than the goal.</p>`,
      onSubmit() { S.addProgram(pid); render(); u.toast(`Added ${p.name}`); },
    });
  }

  // ================= Workouts & exercises (from Settings) =================
  let libTab = 'workouts', libQuery = '';
  function viewLibrary(tab) {
    if (/^(workouts|exercises|splits)$/.test(tab || '')) libTab = tab;
    const db = S.db;
    const live = db.exercises.filter((x) => !x.hidden), gone = db.exercises.filter((x) => x.hidden);
    const tabs = [['workouts', `Workouts (${db.routines.length})`], ['exercises', `Exercises (${live.length})`], ['splits', `Splits (${db.splits.length})`]];
    const rowBtns = (edit, del, id) => `<span class="row move"><button class="icon-btn sm" data-act="${edit}" data-id="${id}" aria-label="Edit">${icon('pen')}</button><button class="icon-btn sm del" data-act="${del}" data-id="${id}" aria-label="Delete">${icon('x')}</button></span>`;
    let body = '';
    if (libTab === 'workouts') {
      body = `<div class="row"><p class="muted small">Your workout plans (routines). Tap one to change its exercises, sets, reps and equipment.</p><button class="btn sm primary" data-act="lib-routine-new">${icon('plus')} Add</button></div>
        ${db.routines.length ? `<div class="card list">${db.routines.map((r) => `<div class="list-row lib-row">
            <a href="#/routine/${r.id}/lib" class="grow"><span class="block">${esc(r.name)}</span><small class="muted">${u.plural(r.items.length, 'exercise')}${r.items.length ? ': ' + esc(r.items.slice(0, 3).map((it) => (S.exById(it.ex) || { name: '?' }).name).join(', ')) + (r.items.length > 3 ? '…' : '') : ''}</small></a>
            ${rowBtns('lib-routine-edit', 'lib-routine-del', r.id)}</div>`).join('')}</div>` : `<div class="empty slim">No workouts yet. Add one, or add a starter program on the Routines tab.</div>`}`;
    } else if (libTab === 'exercises') {
      const q = libQuery.trim().toLowerCase();
      const groups = P.MUSCLES.concat(live.map((x) => x.muscle).filter((m) => !P.MUSCLES.includes(m)));
      body = `<div class="row"><label class="quick search grow">${icon('search')}<input type="search" placeholder="Search exercises" value="${esc(libQuery)}" data-libsearch aria-label="Search exercises"></label><button class="btn sm primary" data-act="ex-new">${icon('plus')} Add</button></div>
        <div id="lib-ex">${groups.map((m) => { const xs = live.filter((x) => x.muscle === m).sort((a, b) => a.name.localeCompare(b.name)); return xs.length ? `<section class="sec lib-group" data-group>
            <div class="sec-head"><h2>${esc(m)}</h2><span class="count">${xs.length}</span></div>
            <div class="card list">${xs.map((x) => `<div class="list-row lib-row" data-name="${esc((x.name + ' ' + x.muscle + ' ' + (x.equip || []).join(' ')).toLowerCase())}" ${q && !(x.name + ' ' + x.muscle + ' ' + (x.equip || []).join(' ')).toLowerCase().includes(q) ? 'hidden' : ''}>
                <button class="grow member" data-act="ex-edit" data-id="${x.id}"><span class="block">${esc(x.name)}</span><small class="muted">${esc([{ weight: 'Weight × reps', body: 'Bodyweight', time: 'Time & distance' }[x.kind], eqOrder(x.equip || []).join(' / ')].filter(Boolean).join(' · '))}</small></button>
                ${rowBtns('ex-edit', 'lib-ex-del', x.id)}</div>`).join('')}</div></section>` : ''; }).join('')}</div>
        ${gone.length ? `<details class="later"><summary>Deleted exercises (${gone.length})</summary><div class="card list">${gone.map((x) => `<div class="list-row lib-row"><span class="grow"><span class="block">${esc(x.name)}</span><small class="muted">Kept in your History</small></span><button class="btn sm" data-act="lib-ex-restore" data-id="${x.id}">Bring back</button></div>`).join('')}</div></details>` : ''}`;
    } else {
      body = `<div class="row"><p class="muted small">Week plans: how many days, and which workouts in what order. Pick one each week on Train.</p><button class="btn sm primary" data-act="split-new">${icon('plus')} Add</button></div>
        ${db.splits.length ? `<div class="card list">${db.splits.map((x) => `<div class="list-row lib-row">
            <a href="#/split/${x.id}/lib" class="grow"><span class="block">${esc(x.name)}${db.settings.split === x.id ? ' <small class="pill on-pill">This week</small>' : ''}</span><small class="muted">${u.plural(x.days, 'day')} a week · ${esc(S.splitRoutines(x).map((r) => r.name).join(' → ') || 'no workouts yet')}</small></a>
            ${rowBtns('lib-split-edit', 'split-del', x.id)}</div>`).join('')}</div>` : `<div class="empty slim">No splits yet. Make one for each kind of week: 3 days, 4 days, 6 days.</div>`}`;
    }
    return `<a href="#/settings" class="back">${icon('left')} Settings</a>
      ${head('Workouts & exercises', 'Add, change or delete anything.')}
      <div class="seg lib-tabs">${tabs.map(([k, l]) => `<label><input type="radio" name="libtab" value="${k}" ${libTab === k ? 'checked' : ''} data-act="lib-tab"><span>${esc(l)}</span></label>`).join('')}</div>
      ${body}`;
  }

  // ================= Settings =================
  function viewSettings() {
    const s = S.db.settings, th = s.theme;
    const seg = (name, opts, cur) => `<div class="seg">${opts.map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${String(cur) === String(v) ? 'checked' : ''} data-act="setting" data-k="${name}"><span>${l}</span></label>`).join('')}</div>`;
    return `<a href="#/train" class="back">${icon('left')} Train</a>
      ${head('Settings')}
      <a href="#/library" class="card lib-link"><span class="grow"><b class="block">Workouts & exercises</b><small class="muted">${u.plural(S.db.routines.length, 'workout')} · ${u.plural(S.db.exercises.filter((x) => !x.hidden).length, 'exercise')} · ${u.plural(S.db.splits.length, 'split')}. Add, change or delete.</small></span>${icon('right')}</a>
      <section class="card sec"><h2>Weights in</h2>${seg('unit', [['lb', 'Pounds (lb)'], ['kg', 'Kilograms (kg)']], s.unit)}</section>
      <section class="card sec"><h2>Workouts a week (goal)</h2>${seg('weekGoal', [[2, '2'], [3, '3'], [4, '4'], [5, '5'], [6, '6']], s.weekGoal)}
        ${S.activeSplit() ? `<p class="muted small">This week your split <b class="ink">${esc(S.activeSplit().name)}</b> sets the goal: ${S.activeSplit().days} a week. This number is used in weeks with no split.</p>` : ''}</section>
      <section class="card sec"><h2>Rest timer after each set</h2>${seg('rest', [[0, 'Off'], [60, '1:00'], [90, '1:30'], [120, '2:00'], [180, '3:00']], s.rest)}
        <p class="muted small">Starts when you tick a set, with a beep and buzz when it's time to go again. Keep the screen on for the sound.</p></section>
      <section class="card sec"><h2>Look</h2>${seg('theme', [['', 'Auto'], ['light', 'Light'], ['dark', 'Dark']], th)}</section>
      ${S.mode === 'cloud' ? `<section class="card sec">
        <h2>Account</h2>
        <p class="muted small">Signed in as <b class="ink">${esc(S.user.email)}</b>, the same account as Job Tracker and Cabins. Your log syncs between your phone and computer.</p>
        <div class="actions"><button class="btn sm" data-act="signout">Sign out</button></div>
      </section>` : S.mode === 'local' && S.canCloud() ? `<section class="card sec">
        <h2>Sync</h2>
        <p class="muted small">Your log is only on this phone. Sign in with your Job Tracker account to keep it on your phone and computer.</p>
        <div class="actions"><button class="btn primary sm" data-act="use-cloud">Sign in to sync</button></div>
      </section>` : ''}
      <section class="card sec">
        <h2>Your data</h2>
        <p class="muted small">${S.mode === 'cloud' ? 'Saved to your account and kept on this phone too, so it works at a gym with no signal.' : 'Everything is saved on this phone, in this browser only. Save a backup now and then.'}${s.lastBackup ? ` Last backup: ${u.relDay(s.lastBackup.slice(0, 10))}.` : ''}</p>
        <p class="muted small">Download all: every workout, set, run, weigh-in, routine, note, goal and record as separate spreadsheet files (CSV) in one ZIP, plus the backup.</p>
        <div class="actions"><button class="btn primary sm" data-act="backup">Save backup</button><button class="btn sm" data-act="restore">Restore backup</button><button class="btn sm" data-act="zip">Download all (ZIP)</button></div>
      </section>
      ${installEvent ? `<section class="card sec"><h2>Home screen</h2><button class="btn sm" data-act="install">Add to home screen</button></section>` : ''}
      <section class="card sec">
        <h2>Start over</h2>
        <div class="actions"><button class="btn sm" data-act="sample">Load sample data</button><button class="btn sm danger" data-act="erase">Erase everything</button></div>
      </section>`;
  }

  // ================= Actions =================
  const wOf = (el) => S.find('workouts', el.dataset.w);
  function startRoutine(r) {
    const cur = S.active();
    if (cur) { u.toast('Finish or cancel the workout in progress first.'); go('#/workout'); return; }
    S.startWorkout(r); go('#/workout');
  }
  const act = {
    start(el) { startRoutine(S.find('routines', el.dataset.id)); },
    'start-empty'() { startRoutine(null); if (S.active() && !S.active().entries.length) setTimeout(() => act['w-add-ex']({ dataset: { id: S.active().id } }), 80); },
    'set-done'(el) {
      const w = wOf(el), s = w.entries[+el.dataset.e].sets[+el.dataset.s];
      if (!s.done) {
        // Empty boxes take the greyed-in suggestion.
        el.closest('.set').querySelectorAll('input').forEach((inp) => { if (inp.value.trim() === '' && inp.placeholder) s[inp.dataset.f] = inp.placeholder.replace(/,/g, ''); });
        const x = S.exById(w.entries[+el.dataset.e].ex);
        if (x && x.kind !== 'time' && !num(s.r)) { u.toast('Enter the reps first.'); return; }
        if (x && x.kind === 'time' && !num(s.r)) { u.toast('Enter the minutes first.'); return; }
      }
      s.done = !s.done; S.save();
      if (s.done && w.active && S.db.settings.rest) startRest(S.db.settings.rest);
      render();
    },
    'set-v'(el) { const w = wOf(el), e = w.entries[+el.dataset.e]; if (e.v === el.dataset.v) return; e.v = el.dataset.v; S.save(); render(); },
    'set-warm'(el) { const w = wOf(el), s = w.entries[+el.dataset.e].sets[+el.dataset.s]; s.warm = !s.warm; S.save(); render(); if (s.warm) u.toast('Marked as a warm-up set (not counted in records)'); },
    'set-add'(el) {
      const w = wOf(el), e = w.entries[+el.dataset.e], last = e.sets[e.sets.length - 1];
      const x = S.exById(e.ex);
      e.sets.push(Object.assign(S.blankSet(x ? x.kind : 'weight'), last && last.done && !last.warm ? (x && x.kind === 'time' ? {} : { w: last.w }) : {}));
      S.save(); render();
    },
    'set-remove'(el) { const w = wOf(el), e = w.entries[+el.dataset.e]; if (e.sets.length > 1) e.sets.pop(); S.save(); render(); },
    'entry-menu'(el) { entryMenu(wOf(el), +el.dataset.e); },
    'w-add-ex'(el) {
      const w = S.find('workouts', el.dataset.id);
      pickExercise('Add exercise', (x) => {
        const lt = S.lastTime(x.id, w.active ? null : w);
        w.entries.push(S.entryFor(x.id, lt ? S.doneSets(lt.entry).length : 3)); S.save(); render();
        setTimeout(() => { const c = document.getElementById('e' + (w.entries.length - 1)); if (c) c.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, 50);
      });
    },
    'w-rename'(el) { const w = S.find('workouts', el.dataset.id); textSheet('Rename workout', 'Name', w.name, (v) => { w.name = v; S.save(); }); },
    'w-finish'(el) { finishSheet(S.find('workouts', el.dataset.id)); },
    async 'w-discard'(el) { if (!(await u.confirm('Cancel this workout? Nothing from it will be saved.', 'Cancel workout'))) return; S.remove('workouts', el.dataset.id); stopRest(); go('#/train'); },
    async 'w-delete'(el) { const w = S.find('workouts', el.dataset.id); if (!(await u.confirm(`Delete ${w.name} on ${u.fmt(w.date, { month: 'short', day: 'numeric' })}?`))) return; const r = S.remove('workouts', w.id); go('#/history'); u.toast('Workout deleted', { label: 'Undo', run: () => { S.restore('workouts', r); render(); } }); },
    'w-date'(el) {
      const w = S.find('workouts', el.dataset.id);
      u.sheet({ title: 'Workout date', body: `<label class="field"><span>Date</span><input type="date" name="d" value="${esc(w.date)}" max="${u.today()}"></label>`, onSubmit(fd) { const d = fd.get('d'); if (!d) return false; w.date = d; S.save(); render(); } });
    },
    'w-to-routine'(el) {
      const w = S.find('workouts', el.dataset.id);
      textSheet('Save as routine', 'Routine name', w.name === 'Workout' ? '' : w.name, (v) => {
        const r = S.add('routines', { name: v, notes: '', items: w.entries.map((e) => { const ds = S.doneSets(e); return { ex: e.ex, v: e.v || '', sets: ds.length || 3, reps: Math.round(ds.reduce((m, s) => Math.max(m, num(s.r)), 0)) || 10 }; }) });
        w.routine = r.id; S.save(); u.toast('Routine saved');
      });
    },
    'log-past'() {
      u.sheet({ title: 'Log a past workout', submit: 'Next', body: `<label class="field"><span>Date</span><input type="date" name="d" value="${esc(histDay || u.today())}" max="${u.today()}"></label>
        <label class="field"><span>Routine</span><select name="r"><option value="">None (add exercises yourself)</option>${S.db.routines.map((r) => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label>`,
        onSubmit(fd) {
          const r = S.find('routines', fd.get('r')), d = fd.get('d') || u.today();
          const w = { id: '', date: d, start: '', end: '', active: false, routine: r ? r.id : '', name: r ? r.name : 'Workout', notes: '', entries: r ? r.items.map((it) => Object.assign(S.entryFor(it.ex, it.sets), { target: it.reps })) : [] };
          const nw = S.add('workouts', w); go('#/workout/' + nw.id); u.toast('Fill in the sets and tick each one');
        } });
    },
    'routine-new'() {
      textSheet('New routine', 'Name', '', (v) => { const r = S.add('routines', { name: v, notes: '', items: [] }); go('#/routine/' + r.id); setTimeout(() => act['ritem-add']({ dataset: { id: r.id } }), 80); });
    },
    'routine-rename'(el) { const r = S.find('routines', el.dataset.id); textSheet('Rename routine', 'Name', r.name, (v) => { r.name = v; S.save(); }); },
    'routine-move'(el) { const list = S.db.routines, i = list.findIndex((r) => r.id === el.dataset.id), j = i + +el.dataset.d; if (j < 0 || j >= list.length) return; [list[i].n, list[j].n] = [list[j].n, list[i].n]; list.sort((a, b) => a.n - b.n); S.save(); render(); },
    async 'routine-del'(el) { const r = S.find('routines', el.dataset.id); if (!(await u.confirm(`Delete the routine “${r.name}”? Past workouts stay in History.`))) return; S.db.splits.forEach((x) => { x.routines = x.routines.filter((id) => id !== r.id); }); S.remove('routines', r.id); go('#/routines'); },
    'ritem-add'(el) { const r = S.find('routines', el.dataset.id); pickExercise('Add to ' + r.name, (x) => { r.items.push({ ex: x.id, sets: 3, reps: x.kind === 'time' ? 20 : 10 }); S.save(); render(); }); },
    'ritem-v'(el) { const it = S.find('routines', el.dataset.id).items[+el.dataset.i]; it.v = el.dataset.v; S.save(); render(); },
    'ritem-del'(el) { const r = S.find('routines', el.dataset.id); r.items.splice(+el.dataset.i, 1); S.save(); render(); },
    'ritem-move'(el) { const r = S.find('routines', el.dataset.id), i = +el.dataset.i, j = i + +el.dataset.d; [r.items[i], r.items[j]] = [r.items[j], r.items[i]]; S.save(); render(); },
    'ritem-sets'(el) { const it = S.find('routines', el.dataset.id).items[+el.dataset.i]; it.sets = Math.max(1, Math.min(10, it.sets + +el.dataset.d)); S.save(); render(); },
    'ritem-reps'(el) { const it = S.find('routines', el.dataset.id).items[+el.dataset.i]; it.reps = Math.max(1, Math.min(300, it.reps + +el.dataset.d)); S.save(); render(); },
    program(el) { programSheet(el.dataset.id); },
    'lib-tab'(el) { libTab = el.value; go('#/library/' + libTab); },
    'lib-routine-new'() { textSheet('New workout', 'Name', '', (v) => { const r = S.add('routines', { name: v, notes: '', items: [] }); go('#/routine/' + r.id + '/lib'); setTimeout(() => act['ritem-add']({ dataset: { id: r.id } }), 80); }); },
    'lib-routine-edit'(el) { go('#/routine/' + el.dataset.id + '/lib'); },
    async 'lib-routine-del'(el) {
      const r = S.find('routines', el.dataset.id);
      if (!(await u.confirm(`Delete the workout “${r.name}”? Times you did it stay in History.`))) return;
      const inSplits = S.db.splits.map((x) => [x, x.routines.indexOf(r.id)]).filter(([, i]) => i >= 0);
      inSplits.forEach(([x]) => { x.routines = x.routines.filter((id) => id !== r.id); });
      const rm = S.remove('routines', r.id); render();
      u.toast(`Deleted ${r.name}`, { label: 'Undo', run: () => { S.restore('routines', rm); inSplits.forEach(([x, i]) => x.routines.splice(i, 0, r.id)); S.save(); render(); } });
    },
    async 'lib-ex-del'(el) { if (await deleteExercise(S.exById(el.dataset.id))) render(); },
    'lib-ex-restore'(el) { const x = S.exById(el.dataset.id); x.hidden = false; S.save(); render(); u.toast(`${x.name} is back`); },
    'lib-split-edit'(el) { go('#/split/' + el.dataset.id + '/lib'); },
    'split-use'(el) { const x = S.find('splits', el.dataset.id); if (!x) return; S.useSplit(x.id); render(); u.toast(`This week: ${x.name}, ${u.plural(x.days, 'day')}`); },
    'split-new'() {
      u.sheet({ title: 'New split', submit: 'Make split', body: `<label class="field"><span>Name</span><input name="name" autofocus placeholder="e.g. 4-day upper / lower"></label>
        <fieldset class="field"><legend>Days a week</legend><div class="seg">${[1, 2, 3, 4, 5, 6, 7].map((n) => `<label><input type="radio" name="days" value="${n}" ${n === 3 ? 'checked' : ''}><span>${n}</span></label>`).join('')}</div></fieldset>
        ${S.db.routines.length ? `<fieldset class="field"><legend>Routines in it <em>(in the order you tick them; change it later)</em></legend><div class="eq-pick">${S.db.routines.map((r) => `<label><input type="checkbox" name="r" value="${r.id}"><span>${esc(r.name)}</span></label>`).join('')}</div></fieldset>` : ''}`,
        onMount(form) { const order = []; form.querySelectorAll('[name=r]').forEach((c) => c.addEventListener('change', () => { const i = order.indexOf(c.value); if (c.checked && i < 0) order.push(c.value); if (!c.checked && i >= 0) order.splice(i, 1); })); form._order = order; },
        onSubmit(fd, form) {
          const days = Number(fd.get('days')) || 3;
          const name = (fd.get('name') || '').trim() || `${days}-day split`;
          const x = S.add('splits', { name, days, routines: (form._order || []).slice() });
          if (!S.activeSplit()) S.useSplit(x.id);
          go('#/split/' + x.id);
        } });
    },
    'split-rename'(el) { const x = S.find('splits', el.dataset.id); textSheet('Rename split', 'Name', x.name, (v) => { x.name = v; S.save(); }); },
    'split-days'(el) { const x = S.find('splits', el.dataset.id); x.days = Number(el.value); S.save(); render(); },
    'split-add'(el) { const x = S.find('splits', el.dataset.id); if (!x.routines.includes(el.dataset.r)) x.routines.push(el.dataset.r); S.save(); render(); },
    'split-drop'(el) { const x = S.find('splits', el.dataset.id); x.routines = x.routines.filter((id) => id !== el.dataset.r); S.save(); render(); },
    'split-move'(el) {
      const x = S.find('splits', el.dataset.id), live = S.splitRoutines(x).map((r) => r.id), i = +el.dataset.i, j = i + +el.dataset.d;
      if (j < 0 || j >= live.length) return; [live[i], live[j]] = [live[j], live[i]]; x.routines = live; S.save(); render();
    },
    'split-routine-new'(el) {
      const x = S.find('splits', el.dataset.id);
      textSheet('New routine', 'Name', '', (v) => { const r = S.add('routines', { name: v, notes: '', items: [] }); x.routines.push(r.id); S.save(); go('#/routine/' + r.id); setTimeout(() => act['ritem-add']({ dataset: { id: r.id } }), 80); });
    },
    async 'split-del'(el) {
      const x = S.find('splits', el.dataset.id);
      if (!(await u.confirm(`Delete the split “${x.name}”? Its routines stay.`))) return;
      if (S.db.settings.split === x.id) S.db.settings.split = '';
      S.remove('splits', x.id); go(/^#\/library/.test(route) ? route : '#/routines');
    },
    month(el) { histMonth = u.shiftMonth(histMonth, +el.dataset.d); histDay = ''; render(); },
    day(el) { histDay = el.dataset.d === histDay ? '' : el.dataset.d; render(); },
    'bw-new'() { bodySheet(); },
    'bw-edit'(el) { bodySheet(S.find('body', el.dataset.id)); },
    'ex-new'() { exerciseSheet(null, exQuery.trim()); },
    'ex-v'(el) { exVar[el.dataset.id] = el.value; render(); },
    'ex-edit'(el) { exerciseSheet(S.exById(el.dataset.id)); },
    setting(el) { const k = el.dataset.k; S.db.settings[k] = /^(rest|weekGoal)$/.test(k) ? Number(el.value) : el.value; S.save(); if (k === 'theme') applyTheme(); },
    begin(el) { S.begin(el.dataset.id || ''); go(el.dataset.id ? '#/train' : '#/routines'); if (el.dataset.id) u.toast('Your routines are ready'); },
    async zip() {
      S.db.settings.lastBackup = new Date().toISOString(); // the ZIP holds the full backup too
      const bytes = L.exporter.build(S);
      if (await u.download(`gym-export-${u.today()}.zip`, bytes, 'application/zip')) { S.save(); render(); u.toast('Downloaded: everything in one ZIP'); }
    },
    async backup() { if (await u.download(`gym-backup-${u.today()}.json`, S.exportJSON(), 'application/json')) { render(); u.toast('Backup saved'); } },
    async signup() { await doSignin(true); },
    'use-local'() { S.useLocal(); render(); },
    async 'use-cloud'() { await S.useCloud(); go('#/train'); },
    async signout() { if (!(await u.confirm('Sign out of Gym on this phone? Your log stays in your account.', 'Sign out'))) return; await S.signOut(); signinMsg = ''; render(); },
    restore() {
      const inp = document.createElement('input');
      inp.type = 'file'; inp.accept = 'application/json,.json';
      inp.onchange = async () => {
        const f = inp.files[0]; if (!f) return;
        if (!(await u.confirm('Replace everything with the backup?', 'Restore'))) return;
        try { S.importJSON(await f.text()); applyTheme(); go('#/train'); u.toast('Backup restored'); } catch (e) { u.toast(e.message || 'Could not read that file.'); }
      };
      inp.click();
    },
    async install() { if (!installEvent) return; installEvent.prompt(); await installEvent.userChoice; installEvent = null; render(); },
    async sample() { if (!(await u.confirm('Replace everything with sample data?', 'Load sample'))) return; S.loadSample(); stopRest(); go('#/train'); },
    async erase() { if (!(await u.confirm('Erase everything: workouts, routines, exercises and weigh-ins? This can’t be undone.', 'Erase'))) return; S.reset(); stopRest(); applyTheme(); go('#/train'); },
  };

  let signinMsg = '', signinEmail = '';
  async function doSignin(create) {
    const email = (document.getElementById('si-email') || {}).value || '', password = (document.getElementById('si-pass') || {}).value || '';
    if (!email.trim() || password.length < 6) { u.toast(create ? 'Enter your email and a password of at least 6 characters.' : 'Enter your email and password.'); return; }
    signinEmail = email.trim();
    signinMsg = await S.signIn(email.trim(), password, create); render();
  }
  main.addEventListener('submit', (e) => { if (e.target.dataset.form === 'signin') { e.preventDefault(); doSignin(false); } });
  main.addEventListener('click', (e) => {
    const el = e.target.closest('[data-act]');
    if (!el || !main.contains(el) || !act[el.dataset.act] || el.disabled) return;
    if (el.tagName !== 'INPUT') e.preventDefault();
    act[el.dataset.act](el);
  });
  main.addEventListener('input', (e) => {
    if (!e.target.hasAttribute('data-libsearch')) return;
    libQuery = e.target.value;
    const v = libQuery.trim().toLowerCase();
    document.querySelectorAll('#lib-ex [data-group]').forEach((g) => {
      let any = false;
      g.querySelectorAll('.lib-row').forEach((r) => { const hit = !v || r.dataset.name.includes(v); r.hidden = !hit; any = any || hit; });
      g.hidden = !any;
    });
  });
  // Exercise search on Progress filters in place.
  main.addEventListener('input', (e) => {
    if (!e.target.hasAttribute('data-exsearch')) return;
    exQuery = e.target.value;
    const v = exQuery.trim().toLowerCase();
    document.querySelectorAll('#ex-list .ex-row').forEach((r) => { r.hidden = !!v && !r.textContent.toLowerCase().includes(v); });
    const d = document.querySelector('#ex-list details'); if (d && v) d.open = true;
  });

  // ================= Shell =================
  const HOME = '#/train';
  let route = /^#\//.test(location.hash) ? location.hash : HOME;
  function go(path) {
    route = path;
    try { if (!L.DEMO) history.pushState(null, '', path); } catch (e) { /* address can't change here; fine */ }
    render();
  }
  window.addEventListener('popstate', () => { route = /^#\//.test(location.hash) ? location.hash : HOME; render(); });

  L.app = { render: () => render(), go: (p) => go(p) };
  const TABS = [['train', 'Train'], ['routines', 'Routines'], ['history', 'History'], ['progress', 'Progress']];

  function render() {
    const [, view = 'train', id, from] = route.split('/');
    const views = {
      train: viewTrain, routines: viewRoutines, history: viewHistory, progress: viewProgress, settings: viewSettings,
      workout: () => viewWorkout(id), routine: () => viewRoutine(id, from), split: () => viewSplit(id, from), library: () => viewLibrary(id), exercise: () => viewExercise(id),
    };
    const y = window.scrollY;
    const starting = S.loaded && S.mode !== 'signin' && !S.db.settings.started && !S.db.workouts.length && !S.db.routines.length;
    main.innerHTML = S.mode === 'signin' ? viewSignin() : !S.loaded ? viewLoading() : starting ? viewStart() : (S.stale ? staleNote() : S.offline ? offlineNote() : '') + (views[view] || viewTrain)();
    if (render.last === route) window.scrollTo(0, y); else window.scrollTo(0, 0);
    render.last = route;
    const fromW = id && view === 'workout' && S.find('workouts', id) && !S.find('workouts', id).active;
    const tab = { settings: 'train', workout: fromW ? 'history' : 'train', routine: from === 'lib' ? 'train' : 'routines', split: from === 'lib' ? 'train' : 'routines', library: 'train', exercise: 'progress' }[view] || view;
    const bar = document.getElementById('tabbar');
    bar.hidden = S.mode === 'signin' || !S.loaded || starting;
    const live = S.loaded && S.mode !== 'signin' && S.active();
    bar.innerHTML = TABS.map(([k, l]) => `<a href="#/${k === 'train' && live ? 'workout' : k}" class="${tab === k ? 'on' : ''}" ${tab === k ? 'aria-current="page"' : ''}>${icon(k)}<span>${k === 'train' && live ? 'Workout' : l}</span>${k === 'train' && live ? '<i class="live-pip"></i>' : ''}</a>`).join('');
    drawRest();
  }

  function viewLoading() {
    return `<div class="loading" role="status"><span class="welcome-art">${icon('train')}</span><p class="muted">Opening your log…</p></div>`;
  }
  function staleNote() { return `<p class="card notice small">Can't reach your saved log right now, so this may be out of date. Changes you make will save when the connection comes back.</p>`; }
  function offlineNote() { return `<p class="card notice small">No connection right now. Your changes are saved on this phone and will sync when you're back online.</p>`; }
  function viewSignin() {
    return `<section class="welcome">
        <div class="welcome-art" aria-hidden="true">${icon('train')}</div>
        <p class="eyebrow">Gym</p>
        <h1 class="display">Sign in to Gym</h1>
        <p class="muted">Use the same email and password as your Job Tracker. Your workouts then sync between your phone and computer.</p>
      </section>
      <form class="card signin" data-form="signin" novalidate>
        <label class="field"><span>Email</span><input id="si-email" name="email" type="email" value="${esc(signinEmail)}" autocomplete="username" autocapitalize="off" spellcheck="false" inputmode="email"></label>
        <label class="field"><span>Password</span><input id="si-pass" name="password" type="password" autocomplete="current-password"></label>
        ${signinMsg ? `<p class="small signin-msg">${esc(signinMsg)}</p>` : ''}
        <button class="btn primary big" type="submit">Sign in</button>
      </form>
      <div class="welcome-actions">
        <button class="link small" data-act="signup">New here? Create an account with this email and password</button>
        <button class="link small muted" data-act="use-local">Skip: keep my log on this phone only</button>
      </div>`;
  }
  function viewStart() {
    return `<section class="welcome">
        <div class="welcome-art" aria-hidden="true">${icon('train')}</div>
        <p class="eyebrow">Gym</p>
        <h1 class="display">Log every set. Watch yourself get stronger.</h1>
        <p class="muted">Pick a program to start with. You get its routines with sets and reps, a rest timer, last time's numbers beside every set, and a nudge when it's time to add weight.</p>
      </section>
      ${P.PROGRAMS.map((p) => `<button class="card prog start-prog" data-act="begin" data-id="${p.id}">
          <span class="grow"><b class="block">${esc(p.name)}</b><small class="muted">${esc(p.days)}</small><span class="small block muted blurb2">${esc(p.blurb)}</span></span>${icon('right')}
        </button>`).join('')}
      <div class="welcome-actions">
        <button class="link small" data-act="begin" data-id="">I'll build my own routines</button>
        <button class="link small muted" data-act="restore">Or restore a backup</button>
      </div>`;
  }

  function applyTheme() {
    const th = S.db.settings.theme;
    if (th) document.documentElement.dataset.theme = th; else delete document.documentElement.dataset.theme;
  }

  window.addEventListener('hashchange', () => { if (location.hash && location.hash !== route) { route = location.hash; render(); } });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#/"]');
    if (!a || e.defaultPrevented) return;
    e.preventDefault();
    if (document.getElementById('sheet').open) document.getElementById('sheet').close();
    go(a.getAttribute('href'));
  });
  let day = u.today();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && u.today() !== day) { day = u.today(); render(); } });
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installEvent = e; if (route === '#/settings') render(); });

  L.app.applyTheme = applyTheme;
  if (L.DEMO) S.loadSample();
  applyTheme();
  if (S.canCloud()) S.mode = 'loading', S.loaded = false;
  render();
  S.connect().then(() => { applyTheme(); render(); });
  if ('serviceWorker' in navigator && !L.DEMO && location.protocol !== 'file:') {
    // When a newer version takes over, reload once so it's in use right away (sets save as you type).
    const hadController = !!navigator.serviceWorker.controller;
    let reloading = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadController && !reloading) { reloading = true; location.reload(); } });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then((reg) => {
      document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
    }).catch(() => {});
  }
})();
