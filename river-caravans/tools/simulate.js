// Computer against computer, to check the rules hold and games stay close. node river-caravans/tools/simulate.js [games]
const V = require('../js/rules.js'), N = +process.argv[2] || 60;
for (const rivals of [1, 2, 3]) for (const years of [4, 6, 9]) {
  const m = { people: 0, mounds: 0, second: 0, out: 0, swept: 0, starved: 0, drives: 0, shift: 0 }, seat = {};
  for (let g = 0; g < N; g++) {
    const s = V.newGame({ rivals, years, clan: g % 4 }); let n = 0;
    while (s.over === null) {
      if (n++ > 99) throw Error('never ends');
      for (const c of [...s.order]) if (s.over === null) for (const e of V.ai(s, c)) if (e.hit !== undefined) m.drives += 1 / N;
      const used = new Set(); for (const b of s.bands) { if (!(b.n > 0) || s.cells[b.at].water || used.has(b.at)) throw Error('bad band ' + JSON.stringify(b)); used.add(b.at); }
      for (const C of s.clans) for (const k of V.GOODS) if (!(C[k] >= 0)) throw Error('bad stock');
      if (s.over !== null) break; const old = s.river, r = V.advance(s);
      if (r.swept) { m.swept += r.swept.length / N; m.shift += s.river.filter(i => !old.includes(i)).length / s.river.length / N / (years - 1); }
      if (r.winter) m.starved += r.winter.filter(x => x?.lost).length / N;
    }
    const sc = s.clans.map((_, c) => V.score(s, c)).sort((a, b) => b - a); m.people += V.people(s, s.over) / N; m.mounds += V.mounds(s, s.over) / N; m.second += sc[1] / sc[0] / N; m.out += s.clans.filter(c => c.out).length / N; seat[s.over] = (seat[s.over] || 0) + 1;
  }
  console.log(rivals, years, JSON.stringify(m, (k, v) => typeof v === 'number' ? +v.toFixed(2) : v), JSON.stringify(seat));
}
