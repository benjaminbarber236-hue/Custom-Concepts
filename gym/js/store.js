// Data layer. Two ways to keep the data:
// - "cloud": signed in with the Job Tracker account; rows in the same Supabase "docs" table, named
//   "gym-…" so the apps never mix. A copy stays on the phone so it opens without signal.
// - "local": this browser's localStorage only.
(function () {
  const KEY = 'gym-v1';
  const u = L.u, P = L.programs;
  const COLLS = ['exercises', 'routines', 'workouts', 'body', 'splits'];
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  function fresh() {
    return {
      version: 1,
      exercises: P.EXERCISES.map(([name, muscle, kind], n) => ({ id: uid(), n, name, muscle, kind, equip: (P.EQUIP_BY_NAME[name] || []).slice(), notes: '' })),
      routines: [],  // { id, n, name, notes, items: [{ ex, sets, reps, v }] }  v: preferred equipment
      workouts: [],  // { id, date, start, end, active, routine, name, notes, entries: [{ ex, v, note, sets: [{ w, r, d, done, warm }] }] }
      body: [],      // { id, date, weight }
      splits: [],    // { id, n, name, days, routines: [routine ids, in order] }  a week's plan, e.g. 3-day or 6-day
      settings: { unit: 'lb', theme: '', rest: 90, weekGoal: 3, started: false, lastBackup: null, split: '', weekPlan: {} },
      // split: the split in use now. weekPlan: week start (Monday) -> split id picked for that week.
    };
  }
  const blank = () => Object.assign(fresh(), { exercises: [] });

  function normalize(d) {
    const base = fresh();
    for (const k of Object.keys(base)) if (!(k in d)) d[k] = base[k];
    d.settings = Object.assign(base.settings, d.settings);
    d.exercises.forEach((x, i) => { if (x.n == null) x.n = i; if (!Array.isArray(x.equip)) x.equip = (P.EQUIP_BY_NAME[x.name] || []).slice(); });
    d.routines.forEach((x, i) => { if (x.n == null) x.n = i; if (!Array.isArray(x.items)) x.items = []; });
    d.workouts.forEach((w) => { if (!Array.isArray(w.entries)) w.entries = []; });
    d.splits.forEach((x, i) => { if (x.n == null) x.n = i; if (!Array.isArray(x.routines)) x.routines = []; });
    if (!d.settings.weekPlan || typeof d.settings.weekPlan !== 'object') d.settings.weekPlan = {};
    return d;
  }

  const S = { mode: 'local', loaded: true, stale: false };
  let db;

  function loadLocal() {
    if (L.DEMO) return null;
    try { const raw = localStorage.getItem(KEY); if (raw) return normalize(JSON.parse(raw)); } catch (e) { console.error(e); }
    return null;
  }

  let renderQueued = false;
  function rerender() {
    if (renderQueued) return;
    renderQueued = true;
    requestAnimationFrame(() => {
      renderQueued = false;
      // Don't redraw under someone typing; catch up when they leave the field.
      const a = document.activeElement;
      if (a && a.closest && a.closest('#main') && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { a.addEventListener('blur', rerender, { once: true }); return; }
      if (L.app) L.app.render();
    });
  }

  const meta = () => ({ version: db.version, settings: db.settings });
  function desired() {
    const out = { 'meta/main': JSON.stringify(meta()) };
    for (const c of COLLS) for (const x of db[c]) out[c + '/' + x.id] = JSON.stringify(x);
    return out;
  }
  const sortColl = (c) => { if (c === 'exercises' || c === 'routines' || c === 'splits') db[c].sort((a, b) => (a.n || 0) - (b.n || 0)); };

  // ---------- Cloud mode (Supabase, shared with Job Tracker and Cabins) ----------
  const SB = { url: 'https://zfdtnprrjhewdvepbovo.supabase.co', key: 'sb_publishable_gRPjEWbBBObRIwLcyvhvrw_Jo41UBPC' };
  const PFX = 'gym-';
  const MODE_KEY = 'gym-mode';
  let sb = null, user = null, cSynced = {}, lastPull = '', pushTimer = null, pushing = null, pulling = false;
  const cacheKey = () => 'gym-cloud-' + user.id;
  const wantsLocal = () => { try { return localStorage.getItem(MODE_KEY) === 'local'; } catch (e) { return false; } };
  const canCloud = () => !L.DEMO && !!window.supabase;
  function cache() { try { localStorage.setItem(cacheKey(), JSON.stringify({ db, synced: cSynced, lastPull })); } catch (e) { /* full: the cloud copy is still there */ } }

  async function connect() {
    if (!canCloud() || wantsLocal()) { S.mode = 'local'; S.loaded = true; return false; }
    try { sb = sb || window.supabase.createClient(SB.url, SB.key, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false } }); } catch (e) { S.mode = 'local'; S.loaded = true; return false; }
    let session = null;
    try { const { data } = await sb.auth.getSession(); session = data && data.session; } catch (e) { console.error(e); }
    if (session) { openUser(session.user); return true; }
    S.mode = 'signin'; S.loaded = true;
    return true;
  }

  function openUser(u2) {
    user = u2; S.user = { email: u2.email || '' }; S.mode = 'cloud';
    let c = null;
    try { c = JSON.parse(localStorage.getItem(cacheKey()) || 'null'); } catch (e) { c = null; }
    db = c && c.db ? normalize(c.db) : blank(); S.db = db;
    cSynced = (c && c.synced) || {}; lastPull = (c && c.lastPull) || '';
    S.loaded = !!lastPull;
    if (L.app && L.app.applyTheme) L.app.applyTheme();
    rerender();
    try {
      sb.channel('gym-' + user.id)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + user.id }, (p) => { if (p.new && p.new.coll && p.new.coll.startsWith(PFX)) { applyRow(p.new); cache(); rerender(); } })
        .subscribe();
    } catch (e) { console.error(e); }
    pull();
  }

  const cDirty = (path, j) => (pushing && pushing.has(path)) || (pushTimer && cSynced[path] !== j);
  function applyRow(r) {
    const c = r.coll.slice(PFX.length), path = c + '/' + r.id;
    if (c === 'meta') {
      if (r.id !== 'main' || cDirty(path, JSON.stringify(meta()))) return;
      const m = r.body || {};
      cSynced[path] = JSON.stringify(m);
      db.version = m.version || 1;
      db.settings = Object.assign(fresh().settings, m.settings);
      if (!db.settings.weekPlan || typeof db.settings.weekPlan !== 'object') db.settings.weekPlan = {};
      if (L.app && L.app.applyTheme) L.app.applyTheme();
      return;
    }
    if (!COLLS.includes(c)) return;
    const list = db[c], i = list.findIndex((x) => x.id === r.id), cur = list[i];
    if (cur && cDirty(path, JSON.stringify(cur))) return;
    if (r.deleted) { if (i >= 0) list.splice(i, 1); delete cSynced[path]; return; }
    const body = Object.assign({}, r.body, { id: r.id }), j = JSON.stringify(body);
    cSynced[path] = j;
    if (cur) { for (const k of Object.keys(cur)) if (!(k in body)) delete cur[k]; Object.assign(cur, JSON.parse(j)); } else list.push(JSON.parse(j));
    if (c === 'exercises') { const x = list.find((y) => y.id === r.id); if (x && !Array.isArray(x.equip)) x.equip = (P.EQUIP_BY_NAME[x.name] || []).slice(); }
    sortColl(c);
  }

  async function pull() {
    if (!user || pulling) return;
    pulling = true;
    const first = !lastPull;
    let got = 0, failed = false;
    try {
      for (;;) {
        let q = sb.from('docs').select('coll,id,body,deleted,updated_at').like('coll', PFX + '%').order('updated_at', { ascending: true }).limit(1000);
        if (lastPull) q = q.gt('updated_at', lastPull);
        const { data, error } = await q;
        if (error) throw error;
        (data || []).forEach(applyRow);
        got += (data || []).length;
        if (data && data.length) lastPull = data[data.length - 1].updated_at;
        if (!data || data.length < 1000) break;
      }
    } catch (e) { console.error(e); failed = true; S.stale = !S.loaded; }
    pulling = false;
    if (!failed) {
      S.stale = false;
      if (first && !got) {
        // New to Gym on this account: bring over this phone's log if there is one, else a fresh start.
        replaceAll(loadLocal() || fresh());
        lastPull = lastPull || new Date(0).toISOString();
      }
      S.loaded = true;
    } else if (!S.loaded) { S.loaded = true; }
    cache(); rerender();
  }

  async function push() {
    pushTimer = null;
    if (!user || pushing) { if (user) pushTimer = setTimeout(push, 800); return; }
    const want = desired(), rows = [], paths = new Map();
    for (const [p, j] of Object.entries(want)) if (cSynced[p] !== j) paths.set(p, j);
    for (const p of Object.keys(cSynced)) if (!(p in want)) paths.set(p, null);
    if (!paths.size) return;
    for (const [p, j] of paths) { const [c, id] = p.split('/'); rows.push({ user_id: user.id, coll: PFX + c, id, body: j === null ? {} : JSON.parse(j), deleted: j === null }); }
    pushing = paths;
    try {
      for (let i = 0; i < rows.length; i += 200) {
        const { error } = await sb.from('docs').upsert(rows.slice(i, i + 200), { onConflict: 'user_id,coll,id' });
        if (error) throw error;
      }
      for (const [p, j] of paths) { if (j === null) delete cSynced[p]; else cSynced[p] = j; }
      S.offline = false;
    } catch (e) {
      console.error(e);
      if (!S.offline) { S.offline = true; rerender(); }
      pushing = null; cache();
      pushTimer = setTimeout(push, 15000);
      return;
    }
    pushing = null; cache(); rerender();
  }

  async function signIn(email, password, create) {
    const r = create ? await sb.auth.signUp({ email, password }) : await sb.auth.signInWithPassword({ email, password });
    if (r.error) return /confirm/i.test(r.error.message) ? 'Tap the link in the email from Supabase first, then sign in.' : create ? r.error.message : 'That email and password didn’t work.';
    if (!r.data.session) return 'Account created. Check your email, tap the confirm link, then sign in here.';
    openUser(r.data.user);
    return '';
  }
  async function signOut() {
    if (pushTimer) { clearTimeout(pushTimer); await push(); }
    try { await sb.auth.signOut(); } catch (e) { /* signed out locally anyway */ }
    try { sb.removeAllChannels(); } catch (e) { /* none */ }
    user = null; S.user = null; S.mode = 'signin'; S.loaded = true; db = blank(); S.db = db; rerender();
  }
  function useLocal() { try { localStorage.setItem(MODE_KEY, 'local'); } catch (e) { /* per visit then */ } S.mode = 'local'; db = loadLocal() || fresh(); S.db = db; S.loaded = true; rerender(); }
  async function useCloud() { try { localStorage.removeItem(MODE_KEY); } catch (e) { /* fine */ } S.mode = 'loading'; S.loaded = false; rerender(); await connect(); rerender(); }
  if (typeof window !== 'undefined') {
    setInterval(() => { if (S.mode === 'cloud' && !document.hidden) pull(); }, 30000);
    document.addEventListener('visibilitychange', () => { if (S.mode === 'cloud' && !document.hidden) pull(); });
    window.addEventListener('online', () => { if (S.mode === 'cloud') { push(); pull(); } });
  }

  function save() {
    if (L.DEMO) return;
    if (S.mode === 'cloud') { cache(); clearTimeout(pushTimer); pushTimer = setTimeout(push, 400); return; }
    if (S.mode !== 'local') return;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { u.toast('Could not save. Save a backup now.'); }
  }

  // ---------- Numbers ----------
  const num = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/[,\s]/g, '')); return isFinite(n) ? n : 0; };
  // Estimated one-rep max (Epley). Only meaningful up to about 12 reps.
  const e1rm = (w, r) => (!w || !r ? 0 : r === 1 ? w : r > 12 ? 0 : w * (1 + r / 30));
  const exById = (id) => db.exercises.find((x) => x.id === id);
  const finished = () => db.workouts.filter((w) => !w.active).sort((a, b) => (b.date + (b.start || '')).localeCompare(a.date + (a.start || '')));
  const active = () => db.workouts.find((w) => w.active) || null;
  const doneSets = (e) => e.sets.filter((s) => s.done && !s.warm);

  function workoutStats(w) {
    let sets = 0, volume = 0, reps = 0;
    for (const e of w.entries) {
      const x = exById(e.ex);
      for (const s of doneSets(e)) { sets++; reps += num(s.r); if (x && x.kind === 'weight') volume += num(s.w) * num(s.r); }
    }
    const mins = w.start && w.end ? Math.max(0, Math.round((new Date(w.end) - new Date(w.start)) / 60000)) : 0;
    return { sets, volume, reps, mins };
  }

  // Which equipment an entry used. Older entries without one count as the exercise's first option.
  const vOf = (e) => { const x = exById(e.ex); return e.v || (x && x.equip && x.equip[0]) || ''; };
  const sameV = (e, v) => v == null || vOf(e) === v;
  function lastUsedV(exId) {
    for (const w of finished()) { const e = w.entries.find((x) => x.ex === exId && doneSets(x).length); if (e) return vOf(e); }
    return '';
  }

  // The most recent finished time this exercise was done (with this equipment), before a given workout.
  function lastTime(exId, beforeWorkout, v) {
    const stamp = beforeWorkout ? beforeWorkout.date + (beforeWorkout.start || '') : '9999';
    for (const w of finished()) {
      if (w === beforeWorkout || (w.date + (w.start || '')) >= stamp) continue;
      const e = w.entries.find((x) => x.ex === exId && sameV(x, v) && doneSets(x).length);
      if (e) return { workout: w, entry: e };
    }
    return null;
  }

  // If every working set last time reached the target reps, suggest a little more weight.
  function suggestion(exId, targetReps, beforeWorkout, v) {
    const x = exById(exId), lt = lastTime(exId, beforeWorkout, v);
    if (!x || x.kind !== 'weight' || !lt) return null;
    const sets = doneSets(lt.entry);
    const top = Math.max(...sets.map((s) => num(s.w)));
    if (!top) return null;
    const want = targetReps || Math.max(...sets.map((s) => num(s.r)));
    const atTop = sets.filter((s) => num(s.w) === top);
    if (atTop.every((s) => num(s.r) >= want)) {
      const step = db.settings.unit === 'kg' ? 2.5 : (x.muscle === 'Legs' || /deadlift/i.test(x.name)) ? 10 : 5;
      return { weight: top + step, from: top, reason: `You hit ${want} reps on every set at ${fmtW(top)}` };
    }
    return { weight: top, from: top, reason: `Stay at ${fmtW(top)} until you get ${want} reps on every set` };
  }

  const fmtW = (w) => (Math.round(num(w) * 10) / 10).toLocaleString() + ' ' + db.settings.unit;

  // Per-exercise history: one point per workout.
  function exHistory(exId, v) {
    const out = [];
    for (const w of finished().slice().reverse()) {
      for (const e of w.entries) {
        if (e.ex !== exId || !sameV(e, v)) continue;
        const sets = doneSets(e);
        if (!sets.length) continue;
        let best = 0, top = 0, vol = 0, reps = 0, mins = 0, dist = 0;
        for (const s of sets) { best = Math.max(best, e1rm(num(s.w), num(s.r))); top = Math.max(top, num(s.w)); vol += num(s.w) * num(s.r); reps = Math.max(reps, num(s.r)); mins += num(s.r); dist += num(s.d); }
        out.push({ date: w.date, workout: w.id, v: vOf(e), best, top, vol, reps, mins, dist, sets });
      }
    }
    return out;
  }

  function records(exId, v) {
    const h = exHistory(exId, v);
    const pick = (k) => h.reduce((m, p) => (p[k] > (m ? m[k] : 0) ? p : m), null);
    return { best: pick('best'), top: pick('top'), vol: pick('vol'), reps: pick('reps'), count: h.length };
  }

  // New records set in a workout compared with everything before it.
  function prsIn(w) {
    const out = [];
    for (const e of w.entries) {
      const x = exById(e.ex);
      if (!x || x.kind === 'time') continue;
      const sets = doneSets(e);
      if (!sets.length) continue;
      const before = exHistory(e.ex, vOf(e)).filter((p) => p.workout !== w.id && p.date <= w.date);
      if (!before.length) continue;
      const top = Math.max(...sets.map((s) => num(s.w)));
      const best = Math.max(...sets.map((s) => e1rm(num(s.w), num(s.r))));
      const reps = Math.max(...sets.map((s) => num(s.r)));
      if (x.kind === 'weight' && top > Math.max(...before.map((p) => p.top))) out.push({ ex: x, v: vOf(e), text: `Heaviest: ${fmtW(top)}` });
      else if (x.kind === 'weight' && best > Math.max(...before.map((p) => p.best)) + 0.01) out.push({ ex: x, v: vOf(e), text: `Best est. 1-rep max: ${fmtW(best)}` });
      else if (x.kind === 'body' && reps > Math.max(...before.map((p) => p.reps))) out.push({ ex: x, v: vOf(e), text: `Most reps: ${reps}` });
    }
    return out;
  }

  // ---------- Weeks ----------
  const weekCount = (start) => { const end = u.addDays(start, 7); return finished().filter((w) => w.date >= start && w.date < end).length; };
  function weekStreak() {
    // Weeks in a row (before this one) that met the goal, plus this week if already met.
    let wk = u.weekStart(u.today()), n = 0;
    if (weekCount(wk) >= goalFor(wk)) n++;
    for (;;) { wk = u.addDays(wk, -7); if (weekCount(wk) >= goalFor(wk)) n++; else break; }
    return n;
  }

  // ---------- Splits ----------
  const activeSplit = () => db.splits.find((x) => x.id === db.settings.split) || null;
  const splitRoutines = (sp) => (sp ? sp.routines.map((id) => db.routines.find((r) => r.id === id)).filter(Boolean) : []);
  // Workouts wanted in a week: the split picked that week, else the split in use (this week on),
  // else the goal in Settings.
  function goalFor(wk) {
    const plan = db.settings.weekPlan || {};
    const id = wk in plan ? plan[wk] : wk >= u.weekStart(u.today()) ? db.settings.split : '';
    const sp = id && db.splits.find((x) => x.id === id);
    return sp ? sp.days : db.settings.weekGoal || 3;
  }
  function useSplit(id) {
    db.settings.split = id || '';
    const plan = Object.assign({}, db.settings.weekPlan);
    plan[u.weekStart(u.today())] = id || '';
    // Keep about a year of weeks.
    db.settings.weekPlan = Object.fromEntries(Object.entries(plan).sort().slice(-60));
    save();
  }
  const pickedThisWeek = () => u.weekStart(u.today()) in (db.settings.weekPlan || {});

  // The routine after the one done last, so routines rotate: within this week's split if there is one.
  function nextRoutine() {
    const own = splitRoutines(activeSplit());
    const list = own.length ? own : db.routines;
    if (!list.length) return null;
    const last = finished().find((w) => w.routine && list.some((r) => r.id === w.routine));
    if (!last) return list[0];
    const i = list.findIndex((r) => r.id === last.routine);
    return list[(i + 1) % list.length];
  }

  // ---------- Workouts ----------
  function blankSet(kind) { return kind === 'time' ? { r: '', d: '', done: false } : { w: '', r: '', done: false }; }
  function entryFor(exId, sets, v) {
    const x = exById(exId), eq = (x && x.equip) || [];
    const pick = eq.length ? (eq.includes(v) ? v : eq.includes(lastUsedV(exId)) ? lastUsedV(exId) : eq[0]) : '';
    return { ex: exId, v: pick, note: '', target: 0, sets: Array.from({ length: Math.max(1, sets || 1) }, () => blankSet(x ? x.kind : 'weight')) };
  }
  function startWorkout(routine) {
    const cur = active();
    if (cur) return cur;
    const now = new Date();
    const w = {
      id: uid(), date: u.today(), start: now.toISOString(), end: '', active: true,
      routine: routine ? routine.id : '', name: routine ? routine.name : 'Workout', notes: '',
      entries: routine ? routine.items.filter((it) => exById(it.ex)).map((it) => Object.assign(entryFor(it.ex, it.sets, it.v), { target: it.reps || 0 })) : [],
    };
    db.workouts.push(w); save();
    return w;
  }
  function finishWorkout(w) {
    // Sets that were never ticked are dropped; empty exercises too.
    for (const e of w.entries) e.sets = e.sets.filter((s) => s.done);
    w.entries = w.entries.filter((e) => e.sets.length);
    w.active = false; w.end = new Date().toISOString();
    save();
  }

  // ---------- Generic ----------
  function add(list, item) {
    item.id = uid();
    if (list === 'exercises' || list === 'routines' || list === 'splits') item.n = db[list].reduce((m, x) => Math.max(m, x.n || 0), -1) + 1;
    db[list].push(item); save(); return item;
  }
  function remove(list, id) { const i = db[list].findIndex((x) => x.id === id); if (i < 0) return null; const [x] = db[list].splice(i, 1); save(); return { item: x, index: i }; }
  function restore(list, r) { if (!r) return; db[list].splice(r.index, 0, r.item); save(); }
  const find = (list, id) => db[list].find((x) => x.id === id);
  function addProgram(pid) {
    const prog = P.PROGRAMS.find((p) => p.id === pid);
    if (!prog) return;
    const byName = (name) => db.exercises.find((x) => x.name.toLowerCase() === name.toLowerCase()) || add('exercises', { name, muscle: 'Other', kind: 'weight', notes: '' });
    const ids = prog.routines.map(([name, items]) => add('routines', { name, notes: '', items: items.map(([ex, sets, reps]) => ({ ex: byName(ex).id, sets, reps })) }).id);
    // Each program also becomes one or more splits (PPL: 3 days, or twice through in 6).
    const made = (prog.splits || []).map(([name, days]) => add('splits', { name, days, routines: ids.slice() }));
    if (made.length && !activeSplit()) useSplit(made[0].id);
    return made;
  }
  function begin(pid) { db.settings.started = true; if (pid) addProgram(pid); save(); }

  // ---------- Backup ----------
  function exportJSON() { db.settings.lastBackup = new Date().toISOString(); save(); return JSON.stringify(db, null, 2); }
  function replaceAll(d) { for (const k of Object.keys(d)) db[k] = d[k]; save(); }
  function importJSON(text) {
    const d = JSON.parse(text);
    if (!d || !Array.isArray(d.exercises) || !Array.isArray(d.workouts)) throw new Error('That file is not a Gym backup.');
    replaceAll(normalize(d));
  }
  function reset() { replaceAll(fresh()); }
  function loadSample() { replaceAll(normalize(L.sample(fresh(), uid))); }

  db = loadLocal() || fresh();
  Object.assign(S, {
    db, uid, save, connect, signIn, signOut, useLocal, useCloud, canCloud,
    num, e1rm, exById, vOf, lastUsedV, finished, active, doneSets, workoutStats, lastTime, suggestion, fmtW, exHistory, records, prsIn,
    weekCount, weekStreak, nextRoutine, activeSplit, splitRoutines, goalFor, useSplit, pickedThisWeek, blankSet, entryFor, startWorkout, finishWorkout, addProgram, begin,
    add, remove, restore, find, exportJSON, importJSON, reset, loadSample,
  });
  Object.defineProperty(S, 'db', { get: () => db, set: (v) => { db = v; }, configurable: true });
  L.store = S;
})();
