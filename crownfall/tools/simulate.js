// Plays battles with different styles: node tools/simulate.js [games] [level]
const R = require('../js/rules.js'), [, , N = 60, level = 'normal'] = process.argv;
const C = { goblin: ['knight', 'archer'], brute: ['catapult', 'spear', 'rider'], shaman: ['rider'], wolf: ['spear'], troll: ['catapult', 'spear'] };
const styles = {
  smart(s) { const tot = {}; for (const m of s.men) if (m.s) tot[m.k] = (tot[m.k] || 0) + R.U[m.k].hp; tot[s.ai.plan.k] = (tot[s.ai.plan.k] || 0) + 260; const k = Object.keys(tot).sort((a, b) => tot[b] - tot[a])[0], have = q => s.men.filter(m => m.k === q).length / R.U[q].n, want = C[k].concat(['knight']).sort((a, b) => have(a) - have(b))[0]; R.send(s, want);
    const f = R.front(s, 1), me = R.front(s, 0), heavy = s.men.some(m => m.s && (m.k === 'wolf') && m.x - me < 330); R.order(s, heavy ? 'hold' : 'charge'); if (s.magic >= 1 && R.alive(s, 1).length > 5) R.magic(s, f + 40); if (s.offer) R.choose(s, s.offer[0]); },
  tapper(s) { const k = R.MINE[Math.floor(s.rnd() * 5)]; R.send(s, k); if (s.magic >= 1) R.magic(s, R.front(s, 1) + 30); if (s.offer) R.choose(s, s.offer[0]); },
  idle(s) { if (s.offer) R.choose(s, s.offer[0]); }
};
for (const k of R.MINE) styles['only ' + k] = s => { R.send(s, k); if (s.magic >= 1) R.magic(s, R.front(s, 1) + 30); if (s.offer) R.choose(s, s.offer[0]); };
for (const [name, f] of Object.entries(styles)) { const by = {}, T = []; let won = 0; for (let i = 0; i < +N; i++) { const foe = Object.keys(R.FOES)[i % 3], s = R.newBattle({ level, foe, hero: Object.keys(R.HERO)[Math.floor(i / 3) % 3] }); let n = 0; while (!s.over && s.t < 600) { R.step(s, .05); if (s.offer || n++ % 14 === 0) f(s); s.fx.length = 0; } T.push(s.t); if (s.over === 'won') { won++; by[foe] = (by[foe] || 0) + 1; } } T.sort((a, b) => a - b); console.log(name.padEnd(14), `won ${won}/${N}`, JSON.stringify(by), 'seconds', Math.round(T[0]), Math.round(T[T.length >> 1]), Math.round(T[T.length - 1])); }
