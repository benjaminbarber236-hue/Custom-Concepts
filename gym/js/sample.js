// Sample data for the demo build and Settings → Load sample data: eight weeks of Push / Pull / Legs.
(function () {
  L.sample = function (d, uid) {
    const u = L.u, t = u.today();
    const byName = (n) => d.exercises.find((x) => x.name === n);
    const prog = L.programs.PROGRAMS.find((p) => p.id === 'ppl');
    d.routines = prog.routines.map(([name, items], n) => ({ id: uid(), n, name, notes: '', items: items.map(([ex, sets, reps]) => ({ ex: byName(ex).id, sets, reps })) }));
    // Starting weights (lb) for each exercise; they creep up over the weeks.
    const startW = { 'Bench press': 145, 'Overhead press': 85, 'Incline dumbbell press': 45, 'Lateral raise': 15, 'Triceps pushdown': 40, 'Deadlift': 225, 'Pull-up': 0, 'Seated cable row': 110, 'Face pull': 35, 'Dumbbell curl': 25, 'Squat': 185, 'Romanian deadlift': 155, 'Leg press': 270, 'Leg curl': 70, 'Calf raise': 135 };
    const step = { 'Bench press': 5, 'Overhead press': 2.5, 'Deadlift': 10, 'Squat': 10, 'Romanian deadlift': 5, 'Leg press': 10, 'Seated cable row': 5 };
    const days = [];
    for (let i = 55; i >= 1; i--) { const dd = u.addDays(t, -i); if ([1, 3, 5].includes(u.dow(dd)) || (i % 9 === 0)) days.push(dd); }
    let r = 0, seed = 7;
    const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    d.workouts = days.map((date, k) => {
      const rt = d.routines[r++ % 3];
      const week = Math.floor(k / 3);
      const start = new Date(u.parse(date).getTime() + (17.5 + rnd()) * 3600e3);
      const mins = 52 + Math.round(rnd() * 20);
      return {
        id: uid(), date, start: start.toISOString(), end: new Date(start.getTime() + mins * 60e3).toISOString(), active: false, routine: rt.id, name: rt.name, notes: '',
        entries: rt.items.map((it) => {
          const x = d.exercises.find((e) => e.id === it.ex);
          const w = (startW[x.name] || 50) + Math.floor(week / (step[x.name] ? 1 : 2)) * (step[x.name] || 2.5);
          // Some days the cables are free: lateral raises on the cable, lighter.
          const cable = x.name === 'Lateral raise' && k % 2 === 1;
          if (cable) return { ex: it.ex, v: 'Cable', note: '', target: it.reps, sets: Array.from({ length: it.sets }, () => ({ w: 10 + Math.floor(week / 3) * 2.5, r: it.reps, done: true })) };
          return { ex: it.ex, v: (x.equip || [])[0] || '', note: '', target: it.reps, sets: Array.from({ length: it.sets }, (_, si) => ({ w: x.kind === 'body' ? '' : w, r: Math.max(1, it.reps + (x.kind === 'body' ? week % 3 : 0) - (si === it.sets - 1 && rnd() < 0.35 ? 1 : 0)), done: true })) };
        }),
      };
    });
    // Splits: PPL once (3 days) or twice through (6 days), and a 4-day upper / lower.
    const ul = L.programs.PROGRAMS.find((p) => p.id === 'ul').routines.map(([name, items], n) => ({ id: uid(), n: 3 + n, name, notes: '', items: items.map(([ex, sets, reps]) => ({ ex: byName(ex).id, sets, reps })) }));
    d.routines = d.routines.concat(ul);
    const ppl = d.routines.slice(0, 3).map((r) => r.id);
    d.splits = [
      { id: uid(), n: 0, name: 'PPL (3 days)', days: 3, routines: ppl.slice() },
      { id: uid(), n: 1, name: 'Upper / Lower (4 days)', days: 4, routines: ul.map((r) => r.id) },
      { id: uid(), n: 2, name: 'PPL twice (6 days)', days: 6, routines: ppl.slice() },
    ];
    d.settings.split = d.splits[0].id;
    d.settings.weekPlan = {};
    for (let i = 1; i <= 8; i++) d.settings.weekPlan[u.addDays(u.weekStart(t), -7 * i)] = d.splits[0].id;
    d.body = [];
    for (let i = 56; i >= 0; i -= 4) d.body.push({ id: uid(), date: u.addDays(t, -i), weight: Math.round((186 - (56 - i) * 0.06 + (rnd() - 0.5) * 1.6) * 10) / 10 });
    d.settings.started = true;
    d.settings.weekGoal = 3;
    return d;
  };
})();
