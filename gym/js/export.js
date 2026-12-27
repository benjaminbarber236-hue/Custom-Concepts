// One-click export: every piece of fitness data as separate CSV files in one ZIP, plus the full
// backup (JSON) that Settings → Restore backup can read back. Planned routines and actual
// sessions go in separate files. Nothing leaves the phone: the ZIP is built here and downloaded.
window.L = window.L || {};
L.exporter = (function () {
  // ---------- CSV ----------
  // Text that starts like a formula (=, +, @, or - before a non-number) is prefixed with ' so a
  // spreadsheet shows it as text instead of running it.
  const cell = (v) => {
    if (v == null) return '';
    let s = String(v);
    if (typeof v === 'string' && /^(?:[=+@\t\r]|-(?![\d.]))/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csv = (head, rows) => '\ufeff' + [head].concat(rows).map((r) => r.map(cell).join(',')).join('\r\n') + '\r\n';
  const round = (n, d = 1) => (n === '' || n == null || !isFinite(n) ? '' : Math.round(n * 10 ** d) / 10 ** d);

  // ---------- The files ----------
  function files(S) {
    const db = S.db, num = S.num, unit = db.settings.unit, dist = unit === 'kg' ? 'km' : 'mi';
    const ex = (id) => S.exById(id);
    const exName = (id) => (ex(id) || { name: 'Deleted exercise' }).name;
    const equipOf = (e) => { const x = ex(e.ex); return x && (x.equip || []).length ? S.vOf(e) : ''; };
    const hm = (iso) => (iso ? new Date(iso).toTimeString().slice(0, 5) : '');
    const sessions = db.workouts.slice().sort((a, b) => (a.date + (a.start || '')).localeCompare(b.date + (b.start || '')));
    const routineName = (id) => (db.routines.find((r) => r.id === id) || {}).name || '';

    const sessRows = sessions.map((w) => {
      const st = S.workoutStats(w);
      return [w.id, w.date, hm(w.start), hm(w.end), st.mins || '', w.active ? 'in progress' : 'finished', w.name, routineName(w.routine), w.routine || '',
        w.entries.length, st.sets, round(st.volume, 0) || '', w.notes || ''];
    });

    const lifts = [], cardio = [], notes = [];
    for (const w of sessions) {
      if (w.notes) notes.push([w.date, 'Workout', w.id, w.name, '', w.notes]);
      w.entries.forEach((e, ei) => {
        const x = ex(e.ex) || { kind: 'weight', muscle: '' };
        if (e.note) notes.push([w.date, 'Exercise in workout', w.id, w.name, exName(e.ex), e.note]);
        let n = 0;
        e.sets.forEach((s, si) => {
          const label = s.warm ? 'W' : ++n;
          const id = `${w.id}-${ei + 1}-${si + 1}`;
          const status = w.active ? (s.done ? 'done' : 'not done yet') : 'done';
          if (x.kind === 'time') {
            const m = num(s.r), d = num(s.d);
            cardio.push([id, w.id, w.date, exName(e.ex), equipOf(e), label, m || '', d || '', d ? dist : '', m && d ? round(m / d, 2) : '', status, e.note || '']);
          } else {
            const wt = num(s.w), r = num(s.r);
            lifts.push([id, w.id, w.date, w.name, exName(e.ex), e.ex, equipOf(e), x.muscle || '', x.kind === 'body' ? 'bodyweight' : 'weight',
              label, s.warm ? 'yes' : '', wt || '', wt ? unit : '', r || '', x.kind === 'weight' && wt && r ? round(wt * r, 1) : '',
              round(S.e1rm(wt, r), 1) || '', e.target || '', status, e.note || '']);
          }
        });
      });
    }

    const planned = [];
    db.routines.forEach((r, ri) => {
      if (!r.items.length) planned.push([r.id, ri + 1, r.name, '', '', '', '', '', '', r.notes || '']);
      r.items.forEach((it, i) => {
        const x = ex(it.ex) || {};
        planned.push([r.id, ri + 1, r.name, i + 1, exName(it.ex), it.ex, (x.equip || []).length ? it.v || x.equip[0] : '', it.sets, it.reps, x.kind === 'time' ? 'minutes' : 'reps', r.notes || '']);
      });
    });

    // Splits: which routines each week plan goes through, and which split each week used.
    const splitRows = [];
    db.splits.forEach((x, si) => {
      const rs = S.splitRoutines(x);
      if (!rs.length) splitRows.push([x.id, si + 1, x.name, x.days, db.settings.split === x.id ? 'yes' : '', '', '', '']);
      rs.forEach((r, i) => splitRows.push([x.id, si + 1, x.name, x.days, db.settings.split === x.id ? 'yes' : '', i + 1, r.name, r.id]));
    });
    const weekRows = Object.entries(db.settings.weekPlan || {}).sort().map(([wkStart, id]) => { const x = db.splits.find((y) => y.id === id); return [wkStart, x ? x.name : id ? '(deleted split)' : 'none', x ? x.days : db.settings.weekGoal || 3, S.weekCount(wkStart)]; });

    const weighIns = db.body.slice().sort((a, b) => a.date.localeCompare(b.date)).map((b) => [b.id, b.date, b.weight, unit]);

    const exercises = db.exercises.map((x) => [x.id, x.name, x.muscle, { weight: 'weight × reps', body: 'bodyweight reps', time: 'time & distance' }[x.kind] || x.kind, (x.equip || []).join(' / '),
      S.exHistory(x.id).length, x.notes || '']);
    db.exercises.forEach((x) => { if (x.notes) notes.push(['', 'Exercise', '', '', x.name, x.notes]); });

    // Personal records, worked out the same way as on each exercise's page (per equipment).
    const prs = [];
    for (const x of db.exercises) {
      const vs = (x.equip || []).length > 1 ? x.equip : [undefined];
      for (const v of vs) {
        const h = S.exHistory(x.id, v);
        if (!h.length) continue;
        const eq = v || ((x.equip || [])[0] || '');
        const best = (k) => h.reduce((m, p) => (p[k] > (m ? m[k] : 0) ? p : m), null);
        const add = (label, p, val, u) => { if (p && val) prs.push([x.name, eq, label, round(val, 1), u, p.date, p.workout]); };
        if (x.kind === 'weight') {
          const b = best('best'), t = best('top'), vol = best('vol');
          add('Estimated 1-rep max', b, b && b.best, unit);
          add('Heaviest weight', t, t && t.top, unit);
          add('Most volume in one workout', vol, vol && vol.vol, unit);
        } else if (x.kind === 'body') {
          const r = best('reps');
          add(/plank|second/i.test(x.name) ? 'Longest hold' : 'Most reps in a set', r, r && r.reps, /plank|second/i.test(x.name) ? 'seconds' : 'reps');
        } else {
          const m = best('mins'), d = best('dist');
          add('Longest session', m, m && m.mins, 'minutes');
          add('Farthest', d, d && d.dist, dist);
        }
        prs.push([x.name, eq, 'Times done', h.length, 'workouts', h[h.length - 1].date, '']);
      }
    }

    const t = L.u.today(), wk = L.u.weekStart(t);
    const goals = [
      ['Split in use', (S.activeSplit() || {}).name || 'none', S.activeSplit() ? S.activeSplit().days + ' days a week' : ''],
      ['Goal this week', S.goalFor(wk), 'workouts'],
      ['Weekly workout goal (weeks with no split)', db.settings.weekGoal || 3, 'workouts a week'],
      ['Workouts this week', S.weekCount(wk), 'workouts (week starting ' + wk + ')'],
      ['Weeks in a row on goal', S.weekStreak(), 'weeks'],
      ['Rest timer', db.settings.rest || 0, 'seconds (0 = off)'],
      ['Weight unit', unit, ''],
    ];

    const readme = [
      'Gym export, ' + t,
      '',
      'Every file is plain CSV (opens in Google Sheets, Numbers or Excel). Weights are in ' + unit + '.',
      '',
      'sessions.csv           One row per workout you actually did (or have in progress).',
      'lifts.csv              One row per set of weight or bodyweight exercises. W = warm-up set.',
      'cardio.csv             One row per run, ride, row or other time-and-distance set.',
      'planned_routines.csv   Your routines: the workouts you plan to do. Kept apart from sessions.',
      'planned_splits.csv     Your splits (3-day, 6-day …): days a week and the routines each goes through, in order.',
      'split_weeks.csv        Which split you picked each week, its goal, and how many workouts you did.',
      'weigh_ins.csv          Body weight entries.',
      'personal_records.csv   Bests for each exercise (and each piece of equipment), worked out from your sets.',
      'goals.csv              Weekly goal, current week and streak, and settings.',
      'notes.csv              Every note: on workouts, on exercises in a workout, and on exercises.',
      'exercises.csv          Your exercise list with body part, equipment options and notes.',
      'measurements.csv       Body measurements. The app does not record these yet, so this file has only its headings.',
      'gym-backup.json        Everything, exactly as stored. Settings > Restore backup in the app reads this file.',
      '',
      'IDs (session_id, set_id, routine_id …) stay the same between exports, so a newer export can',
      'replace an older one row for row.',
      '',
    ].join('\r\n');

    return [
      ['README.txt', readme],
      ['sessions.csv', csv(['session_id', 'date', 'start_time', 'end_time', 'minutes', 'status', 'name', 'from_routine', 'routine_id', 'exercises', 'sets_done', 'volume_' + unit, 'notes'], sessRows)],
      ['lifts.csv', csv(['set_id', 'session_id', 'date', 'session', 'exercise', 'exercise_id', 'equipment', 'body_part', 'type', 'set', 'warm_up', 'weight', 'unit', 'reps', 'volume', 'est_1rm', 'goal_reps', 'status', 'exercise_note'], lifts)],
      ['cardio.csv', csv(['set_id', 'session_id', 'date', 'exercise', 'equipment', 'set', 'minutes', 'distance', 'distance_unit', 'minutes_per_' + dist, 'status', 'note'], cardio)],
      ['planned_routines.csv', csv(['routine_id', 'routine_order', 'routine', 'exercise_order', 'exercise', 'exercise_id', 'equipment', 'sets', 'target', 'target_unit', 'routine_notes'], planned)],
      ['planned_splits.csv', csv(['split_id', 'split_order', 'split', 'days_a_week', 'in_use', 'routine_order', 'routine', 'routine_id'], splitRows)],
      ['split_weeks.csv', csv(['week_starting', 'split', 'goal', 'workouts_done'], weekRows)],
      ['weigh_ins.csv', csv(['weigh_in_id', 'date', 'weight', 'unit'], weighIns)],
      ['personal_records.csv', csv(['exercise', 'equipment', 'record', 'value', 'unit', 'date', 'session_id'], prs)],
      ['goals.csv', csv(['item', 'value', 'note'], goals)],
      ['notes.csv', csv(['date', 'on', 'session_id', 'session', 'exercise', 'note'], notes)],
      ['exercises.csv', csv(['exercise_id', 'name', 'body_part', 'logs', 'equipment_options', 'times_done', 'notes'], exercises)],
      ['measurements.csv', csv(['date', 'measurement', 'value', 'unit', 'note'], [])],
      ['gym-backup.json', JSON.stringify(db, null, 2)],
    ];
  }

  // ---------- ZIP (stored, no compression: tiny code, opens everywhere) ----------
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = (b) => { let c = 0xffffffff; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  function zip(list, when = new Date()) {
    const enc = new TextEncoder();
    const time = (when.getHours() << 11) | (when.getMinutes() << 5) | (when.getSeconds() >> 1);
    const date = ((when.getFullYear() - 1980) << 9) | ((when.getMonth() + 1) << 5) | when.getDate();
    const parts = [], central = [];
    let offset = 0;
    for (const [name, text] of list) {
      const nb = enc.encode(name), data = enc.encode(text), crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, time, true); h.setUint16(12, date, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, nb.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), nb, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true); c.setUint16(10, 0, true);
      c.setUint16(12, time, true); c.setUint16(14, date, true); c.setUint32(16, crc, true); c.setUint32(20, data.length, true); c.setUint32(24, data.length, true);
      c.setUint16(28, nb.length, true); c.setUint32(42, offset, true);
      central.push(new Uint8Array(c.buffer), nb);
      offset += 30 + nb.length + data.length;
    }
    const cdSize = central.reduce((n, p) => n + p.length, 0);
    const end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, list.length, true); end.setUint16(10, list.length, true);
    end.setUint32(12, cdSize, true); end.setUint32(16, offset, true);
    const all = parts.concat(central, [new Uint8Array(end.buffer)]);
    const out = new Uint8Array(all.reduce((n, p) => n + p.length, 0));
    let at = 0; for (const p of all) { out.set(p, at); at += p.length; }
    return out;
  }

  return { files, zip, build: (S) => zip(files(S)) };
})();
