/* The page: draws the state, takes taps, runs rival turns one step at a time, saves in this browser. */
{
  const $ = id => document.getElementById(id), KEY = 'hearthlands.game', ic = Art.icon;
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let s = null, tab = 'land', sel = -1, amt = 1, foe = -1, last = null, want = 'wood', give = 'wheat', busy = false, seed = 'carrot', mark = 0, setup = { clan: 0, rivals: 2, level: 'normal', target: 20 }, floats = [], fresh = false, run = 0;
  let view = { x: 0, y: 0, w: 620 }, saved = null, undo = [];
  const colour = p => p < 0 ? '#6f667f' : G.CLANS[s.ps[p].clan].color;
  const me = () => s.ps[0], mine = () => s.turn === 0 && s.over === null && !busy;
  const save = () => { saved = JSON.stringify({ s, view, mark }); try { localStorage.setItem(KEY, saved); } catch { } };
  let tt; const toast = m => { const e = $('toast'); e.textContent = m; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 2600); };
  const costs = c => Object.entries(c).map(([k, n]) => `<span class="cost${G.amount(me(), k) < n ? ' no' : ''}">${ic(k)}${n}</span>`).join('');
  const missing = c => Object.entries(c).filter(([k, n]) => G.amount(me(), k) < n).map(([k, n]) => `${n - G.amount(me(), k)} ${G.NAME[k]}`).join(' and ');

  /* ---------- map ---------- */
  function drawMap() {
    const T = s.tiles, go = sel >= 0 && mine() && s.rolled && !s.raid ? G.targets(s, sel) : new Map(), at = new Map(T.map((t, i) => [t.q + ',' + t.r, i]));
    let shore = '', land = '', lines = '', top = '', names = '';
    T.forEach((t, i) => {
      const [x, y] = Art.xy(t), g = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})"`;
      if (!t.seen) { land += `${g} class="hit" data-t="${i}"><path d="${Art.HEX}" fill="#e6f3f5" stroke="#cfe5ea"/><path d="M-20 5q2-12 13-9 7-11 17-2 12-1 11 11Z" fill="#fff"/></g>`; return; }
      if (t.t === 'sea') { land += `${g} class="hit" data-t="${i}"><path d="${Art.HEX}" fill="#39b3bf" opacity=".55"/>${(t.q * 7 + t.r * 3) % 3 ? '' : '<path d="M-12 0q6-5 12 0t12 0" stroke="#bff0ef" stroke-width="2.5" fill="none" stroke-linecap="round"/>'}</g>`; return; }
      const [c, d] = Art.COL[t.t], W = Art.W, H = Art.H, D = Art.DEPTH;
      const what = t.b === 2 ? Art.city(colour(t.own)) : t.b ? (t.own < 0 ? Art.camp : Art.town(colour(t.own))) : i === s.raiders ? '' : t.ruin ? Art.ruin : Art.TER[t.t];
      land += `${g} class="hit" data-t="${i}"><path d="M${-W} ${-H / 2}V${H / 2 + D}L0 ${H + D} ${W} ${H / 2 + D}V${-H / 2}Z" fill="${d}"/><path d="${Art.HEX}" fill="${c}"/>${t.own >= 0 ? `<path d="${Art.IN}" fill="${colour(t.own)}" fill-opacity=".14"/>` : ''}<g transform="translate(0 2)">${what}${i === s.raiders ? Art.raiders : ''}</g>${t.fort ? Art.fort : ''}${t.num ? Art.token(t.num, G.pips(t.num)) : ''}${t.tr ? Art.troops(t.tr, colour(t.own), t.fresh && t.own === s.turn) : ''}</g>`;
      for (const k of ['1,0', '1,-1', '0,-1', '-1,0', '-1,1', '0,1']) {
        const [dq, dr] = k.split(',').map(Number), j = at.get((t.q + dq) + ',' + (t.r + dr)), n = j === undefined ? null : T[j];
        if (t.own >= 0 && (!n || n.own !== t.own)) lines += `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="${Art.edge(k, .93)}" stroke="${colour(t.own)}" stroke-width="4.5"/>`;
        if (n && n.t !== 'sea' && n.reg !== t.reg && i < j) lines += `<path transform="translate(${x.toFixed(1)} ${y.toFixed(1)})" d="${Art.edge(k)}" stroke="#fff" stroke-width="3" stroke-dasharray="1 6"/>`;
      }
      if (go.has(i)) top += `<path transform="translate(${x} ${y})" d="${Art.IN}" class="want" stroke="${go.get(i) === 'fight' ? '#ff2d2d' : '#fff'}" stroke-width="5"/>`;
      if (s.raid && mine() && t.num && i !== s.raiders) top += `<path transform="translate(${x} ${y})" d="${Art.IN}" class="want" stroke="#2b1838" stroke-width="3"/>`;
      if (i === sel) top += `<path transform="translate(${x} ${y})" d="${Art.HEX}" stroke="#ffd23f" stroke-width="6"/>`;
    });
    const gains = floats.map(([i, k, n]) => { const [x, y] = Art.xy(T[i]); return `<g transform="translate(${x} ${y - 26})"><g class="gain"><rect x="-23" y="-14" width="46" height="26" rx="13" fill="#2b1838"/><g transform="translate(9 -1) scale(.95)">${Art.I[k]}</g><text x="-9" y="5" font-size="16" fill="#fff">+${n}</text></g></g>`; }).join('');
    $('map').innerHTML = `${shore}${land}<g fill="none" stroke-linecap="round" stroke-linejoin="round" pointer-events="none">${lines}${top}</g><g pointer-events="none">${gains}</g>`;
    frame();
  }
  function frame() { const m = $('map'), a = m.clientHeight / (m.clientWidth || 1); m.setAttribute('viewBox', `${view.x - view.w / 2} ${view.y - view.w * a / 2} ${view.w} ${view.w * a}`); }
  function goto(i) { [view.x, view.y] = Art.xy(s.tiles[i]); }
  function fit() { goto(s.ps[0].home); view.x *= .7; view.y *= .7; view.w = Math.max(400, Math.min(640, $('map').clientWidth * 1.05)); }

  /* ---------- top bars ---------- */
  function drawTop() {
    $('scores').innerHTML = s.ps.map((p, i) => `<div style="background:${colour(i)}" class="${i === s.turn ? 'on' : ''} ${p.dead ? 'out' : ''}"><span>${i ? G.CLANS[p.clan].name : 'You'}</span><b>${G.score(s, i).total}</b></div>`).join('');
    $('stock').innerHTML = [...G.RES, 'coin'].map(k => `<span title="${G.NAME[k]}" aria-label="${me().res[k]} ${G.NAME[k]}">${ic(k)} ${me().res[k]}</span>`).join('');
    const L = s.last; let h = '';
    if (L && (s.rolled || s.turn)) {
      h = L.d.map(n => Art.die(n, fresh ? 'new' : '')).join('');
      if (L.d[0] + L.d[1] === 7) h += `<p>Raiders ride!${L.lost ? ` You lost ${L.lost} goods.` : ''}</p>`;
      else { const g = Object.entries(L.got || {}); h += `<p>${g.length ? g.map(([k, n]) => `+${n} ${ic(k)}`).join(' ') : 'Nothing for you'}</p>`; }
    }
    $('dice').innerHTML = h; fresh = false;
    const ready = s.farm.plots.some(p => !p.crop || !p.left) || [...s.farm.hens, ...s.farm.cows].includes(2) || s.farm.orders.some(o => G.can(me(), o.want));
    const learnable = Object.keys(G.TECH).some(k => G.techOpen(me(), k) && me().res.coin >= G.TECH[k].cost);
    $('tabs').innerHTML = [['land', 'Land'], ['farm', 'Farm', ready], ['tech', 'Tech', learnable], ['trade', 'Trade'], ['realm', 'Realm']].map(([k, n, d]) => `<button data-a="tab:${k}" aria-selected="${tab === k}">${n}${d && tab !== k && mine() ? '<i></i>' : ''}</button>`).join('');
  }

  /* ---------- panels ---------- */
  function tip() {
    const P = me(), f = s.farm;
    if (!s.rolled) return 'Roll the dice. Land with the number you roll pays out if it is in or next to a town.';
    if (s.raid) return 'You rolled 7. Tap any numbered tile: raiders block it, and steal 1 resource from its owner.';
    if (P.pool) return `You have ${P.pool} new troop${P.pool > 1 ? 's' : ''}. Tap one of your towns to place ${P.pool > 1 ? 'them' : 'it'}.`;
    if (G.can(P, G.COST.city) && G.towns(s, 0).some(i => s.tiles[i].b === 1)) return 'You can afford a city. Tap a town to upgrade it: cities pay double and defend better.';
    if (G.can(P, G.COST.town) && G.owned(s, 0).some(i => G.siteOk(s, i, 0))) return 'You can afford a town. Tap a tile you own that is not beside another town.';
    if (f.orders.some(o => G.can(P, o.want))) return 'An order on your farm is ready to deliver.';
    if (f.plots.some(p => p.crop && !p.left)) return 'Crops are ripe on your farm.';
    if (f.plots.some(p => !p.crop)) return 'You have empty farm plots. Planting is free.';
    if (G.owned(s, 0).some(i => s.tiles[i].fresh)) return 'Tap your troops, then a glowing tile to march or attack.';
    return 'Nothing pressing left. End your turn when you are ready.';
  }
  function recent() { const a = s.log.slice(mark).filter(l => l.p); return a.length && !s.rolled ? `<div class="log"><h3>Since your last turn</h3>${a.slice(-7).map(line).join('')}</div>` : ''; }
  const line = l => `<p><i class="dot" style="background:${colour(l.p)}"></i>${l.txt}</p>`;
  const buildRow = (k, name, d, i, ok = true) => `<div class="item"><h3>${name}</h3><p class="dim">${costs(G.COST[k])}<br>${d}</p><button data-a="build:${k}:${i}" ${ok && mine() && s.rolled && !s.raid && G.can(me(), G.COST[k]) ? '' : 'disabled'}>${k === 'recruit' ? 'Recruit' : 'Build'}</button></div>`;
  function landPanel() {
    if (s.turn && s.over === null) return `<h2>${G.Cname(s, s.turn)} are moving</h2><div class="log">${s.log.slice(mark).slice(-7).reverse().map(line).join('')}</div>`;
    if (foe >= 0) return fightPanel();
    let h = `<p class="tip">${tip()}</p>`;
    if (sel < 0) return h + recent() + `<h2>Round ${s.round}</h2><p class="dim">First to ${s.target} points wins. Tap any tile to see what it holds and what you can do there.</p>`;
    const t = s.tiles[sel], P = me(); if (!t.seen) return h + '<h2>Under the clouds</h2><p class="dim">March troops closer to see what is here.</p>';
    if (t.t === 'sea') return h + '<h2>Sea</h2><p class="dim">Troops can’t cross water.</p>';
    const R = s.tiles.filter(x => x.reg === t.reg), ours = R.filter(x => x.own === 0).length, res = G.TERRAIN[t.t].res;
    const title = t.b === 2 ? 'City' : t.b ? (t.own < 0 ? 'Village' : 'Town') : t.ruin ? 'Ruins' : G.TERRAIN[t.t].name;
    h += `<div><h2>${title}</h2><p class="dim">${t.own < 0 ? 'Unclaimed' : t.own ? `Held by ${G.cname(s, t.own)}` : 'Yours'}${t.tr ? `, ${t.tr} troop${t.tr > 1 ? 's' : ''}` : ''}. ${res ? `Gives ${G.NAME[res]} on ${/^(8|11)$/.test(t.num) ? 'an' : 'a'} ${t.num}.` : 'Gives nothing.'} ${sel === s.raiders ? 'Raiders are blocking it. ' : ''}${G.near(s, sel)}: you hold ${ours} of ${R.length} tiles.</p></div>`;
    if (t.own !== 0) return h + (t.ruin ? '<p>March in to find coins, supplies or new troops.</p>' : t.b && t.own < 0 ? '<p>Beat the villagers and you get a town for free.</p>' : '');
    if (t.b && P.pool && mine()) h += `<div class="row"><button data-a="place:1">Place 1 troop</button><button class="go" data-a="place:99">Place all ${P.pool}</button></div>`;
    if (t.fresh && mine() && s.rolled && !s.raid) h += `<div class="step"><button data-a="amt:-1" aria-label="Send fewer" ${amt < 2 ? 'disabled' : ''}>−</button><span>Send ${amt} of ${t.tr}. Tap a glowing tile.</span><button data-a="amt:1" aria-label="Send more" ${amt >= t.fresh ? 'disabled' : ''}>+</button></div>`;
    else if (t.tr && !t.fresh) h += '<p class="dim">These troops have already moved this turn.</p>';
    h += '<div class="list">';
    if (!t.b) h += buildRow('town', 'Town', G.siteOk(s, sel, 0) ? 'Collects from this tile and every tile around it. 1 point.' : 'Too close to another town. Leave at least one tile between them.', sel, G.siteOk(s, sel, 0));
    if (t.b === 1) h += buildRow('city', 'City', 'Pays double. Defenders add 1 to their best die. 2 points.', sel);
    if (t.b) h += buildRow('recruit', 'Recruit 2 troops', 'Ready to march right away.', sel);
    if (!t.fort) h += buildRow('fort', 'Fort', P.tech.masonry ? 'Defenders add 1 to their best die.' : 'Learn Masonry first.', sel, P.tech.masonry);
    return h + '</div>';
  }
  function fightPanel() {
    const a = s.tiles[sel], t = s.tiles[foe], n = Math.min(amt, a.fresh), L = last;
    return `<h2>Battle for ${G.near(s, foe)}</h2><div class="fight"><div style="background:${colour(0)}">You<b>${n}</b></div>against<div style="background:${colour(t.own)}">${t.own < 0 ? 'Villagers' : G.CLANS[s.ps[t.own].clan].name}<b>${t.tr}</b></div></div>
    ${L ? `<div class="dicerow">${L.A.map(x => Art.die(x, 'red new')).join('')}<span style="width:14px"></span>${L.D.map(x => Art.die(x, 'new')).join('')}</div><p style="text-align:center"><b>You lost ${L.la}, they lost ${L.ld}.</b></p>` : ''}
    <div class="row"><button class="go" data-a="clash:1">Roll</button><button data-a="clash:99">Fight to the end</button><button data-a="retreat">${L ? 'Fall back' : 'Not yet'}</button></div>
    <p class="dim">You roll up to 3 dice, they roll up to 2. Highest dice are compared and ties go to the defender.${s.ps[0].tech.smithing ? ' Your Smithing adds 1 to your best die.' : ''}${t.fort || t.b === 2 ? ` The ${t.b === 2 ? 'city' : 'fort'} adds 1 to theirs.` : ''}</p>`;
  }
  function farmPanel() {
    const f = s.farm, P = me(), on = mine() ? '' : 'disabled', goods = Object.entries(P.goods).filter(([, n]) => n);
    const pen = (k, name, feed) => f[k].map((x, i) => `<button class="pen ${x === 2 ? 'ready' : ''}" data-a="tend:${k}:${i}" ${on}>${Art.animal(k, x)}${x === 2 ? 'Collect' : x ? 'Ready next round' : `Feed ${feed} corn`}</button>`).join('');
    return `<div class="field"><div class="pickr" style="grid-template-columns:repeat(3,minmax(0,1fr))">${Object.entries(G.CROPS).map(([k, c]) => `<button style="background:${seed === k ? '#ffd23f' : '#fff'};color:#2b1838" data-a="seed:${k}" aria-pressed="${seed === k}">${ic(k)}${c.name}<br>${G.ripe(s, k)} round${G.ripe(s, k) > 1 ? 's' : ''}</button>`).join('')}</div>
    <div class="plots">${f.plots.map((p, i) => `<button class="${p.crop && !p.left ? 'ready' : ''}" data-a="plot:${i}" ${on}>${Art.crop(p.crop, p.left, p.crop ? G.ripe(s, p.crop) : 0)}${!p.crop ? 'Plant' : p.left ? `${p.left} round${p.left > 1 ? 's' : ''}` : 'Harvest'}</button>`).join('')}${pen('hens', 'Hen', 1)}${pen('cows', 'Cow', 2)}</div>
    <div class="row"><button data-a="allharvest" ${on}>Harvest and replant</button></div></div>
    <p>${goods.length ? '<b>In the pantry:</b> ' + goods.map(([k, n]) => `<span class="cost">${ic(k)}${n}</span>`).join('') : 'Your pantry is empty. Tap a plot to plant.'}</p>
    <div class="list"><h2>Orders</h2><div class="orders">${f.orders.map((o, i) => `<div class="order"><div>${Object.entries(o.want).map(([k, n]) => `<div>${ic(k)} ${Math.min(n, G.amount(P, k))}/${n} ${G.NAME[k]}</div>`).join('')}</div><small>Pays ${G.orderPay(s, o)} coins and 1 ${G.NAME[o.gift] || 'troop'}</small><button class="${G.can(P, o.want) ? 'go' : ''}" data-a="deliver:${i}" ${on || (G.can(P, o.want) ? '' : 'disabled')}>Deliver</button><button data-a="skip:${i}" ${on}>Skip</button></div>`).join('')}</div>
    <p class="dim">You have filled ${P.orders}. Every 3 orders is worth 1 point. New orders come each round.</p></div>
    <div class="list"><h2>Kitchen</h2>${Object.entries(G.RECIPES).map(([k, r]) => { const known = !r.tech || P.tech[r.tech]; return `<div class="item"><h3>${ic(k)} ${r.name}</h3><p>${costs(r.in)}${known ? '' : `<br><span class="dim">Needs ${G.TECH[r.tech].name}</span>`}</p><button data-a="cook:${k}" ${on || (known && G.can(P, r.in) ? '' : 'disabled')}>Make 1</button></div>`; }).join('')}</div>
    <div class="list"><h2>Grow the farm</h2>${[['plot', 'Another plot', f.plots.length >= 9 ? 'All 9 plots built.' : 'Room for one more crop.', f.plots.length < 9], ['barn', 'Bigger barn', `A 7 halves your resources if you hold more than ${P.safe}. This raises it by 5.`, 1], ['hen', 'Hen', P.tech.husbandry ? '1 corn in, 1 egg out the next round.' : 'Needs Husbandry.', P.tech.husbandry && f.hens.length < 4], ['cow', 'Cow', P.tech.dairy ? '2 corn in, 1 milk out the next round.' : 'Needs Dairy.', P.tech.dairy && f.cows.length < 4]].map(([k, n, d, ok]) => `<div class="item"><h3>${n}</h3><p class="dim">${costs(G.COST[k])}<br>${d}</p><button data-a="buy:${k}" ${on || (ok && G.can(P, G.COST[k]) ? '' : 'disabled')}>Buy</button></div>`).join('')}</div>`;
  }
  const techPanel = () => `<h2>Learn with coins</h2><p class="dim">Farm orders are the best way to earn coins.</p><div class="list">${Object.entries(G.TECH).map(([k, t]) => { const P = me(), got = P.tech[k], open = G.techOpen(P, k); return `<div class="item"><h3>${t.name}</h3><p class="dim">${t.d}${!got && !open ? ` Needs ${G.TECH[t.req].name}.` : ''}</p><button class="${!got && open && P.res.coin >= t.cost ? 'go' : ''}" data-a="learn:${k}" ${!got && open && P.res.coin >= t.cost && mine() ? '' : 'disabled'}>${got ? 'Known' : `${ic('coin')} ${t.cost}`}</button></div>`; }).join('')}</div>`;
  function tradePanel() {
    const P = me(), row = (k, cur, list) => `<div class="pickr" style="grid-template-columns:repeat(${list.length},minmax(0,1fr))">${list.map(r => `<button data-a="${k}:${r}" aria-pressed="${cur === r}" aria-label="${G.NAME[r]}">${ic(r)}${P.res[r]}</button>`).join('')}</div>`, n = give === 'coin' ? 5 : G.rate(P), on = mine() && s.rolled && !s.raid;
    return `<h2>Trade</h2><h3>You give</h3>${row('give', give, [...G.RES, 'coin'])}<h3>You get</h3>${row('want', want, G.RES)}
    <div class="list"><div class="item"><h3>Bank</h3><p class="dim">${n} ${G.NAME[give]} for 1 ${G.NAME[want]}. Always open.</p><button data-a="bank" ${on && give !== want && P.res[give] >= n ? '' : 'disabled'}>Swap</button></div>
    <div class="item"><h3>Rival clans</h3><p class="dim">${give === 'coin' ? 'They only swap resources.' : `1 ${G.NAME[give]} for 1 ${G.NAME[want]}, if someone has some to spare.`} Nobody trades once you are 2 points from winning.</p><button data-a="barter" ${on && give !== 'coin' && give !== want && P.res[give] ? '' : 'disabled'}>Ask</button></div></div>${s.rolled || !mine() ? '' : '<p class="dim">Roll first, then trade.</p>'}`;
  }
  function realmPanel() {
    const rows = [['towns', 'Towns, 1 each'], ['cities', 'Cities, 2 each'], ['regions', 'Whole regions, 2 each'], ['orders', 'Every 3 orders, 1'], ['army', 'Grand army, 2'], ['barn', 'Golden barn, 2'], ['total', 'Total']], sc = s.ps.map((_, i) => G.score(s, i));
    return `<h2>First to ${s.target} points</h2><table><tr><th>Points for</th>${s.ps.map((p, i) => `<th><i class="dot" style="background:${colour(i)};margin:0" title="${i ? G.CLANS[p.clan].name : 'You'}"></i></th>`).join('')}</tr>${rows.map(([k, n]) => `<tr><td>${k === 'total' ? `<b>${n}</b>` : n}</td>${sc.map(x => `<td>${k === 'total' ? `<b>${x[k]}</b>` : x[k]}</td>`).join('')}</tr>`).join('')}</table>
    <p class="dim">Grand army goes to whoever has won the most battles against other clans (you have ${me().wins}), and golden barn to the most orders filled (you have ${me().orders}). Both need at least 3.</p>
    <h2>Regions</h2><table>${s.regions.map((n, k) => { const R = s.tiles.filter(t => t.reg === k), seen = R.some(t => t.seen); return seen ? `<tr><td>${n}</td><td>you hold ${R.filter(t => t.own === 0).length} of ${R.length}</td></tr>` : ''; }).join('')}</table>
    <details><summary>How to play</summary><p><b>Each turn</b> you roll, collect, build, trade, march and farm in any order, then end your turn. Everyone collects on every roll.</p><p><b>Troops</b> arrive every turn: 1, plus 1 for every 8 tiles you own and 2 for every whole region. Each troop can move or fight once a turn. Land stays yours after your troops leave, but anyone can walk into an empty tile.</p><p><b>Captured cities</b> drop to towns. A clan that loses its last town is out.</p><p>Unless you play on Hard, rivals leave a clan’s last town alone until round 8.</p><p><b>Rolling 7</b> brings raiders. Anyone holding more resources than their barn protects loses half.</p><p><b>The farm</b> turns crops and spare resources into coins, and coins into tech. Rivals farm out of sight.</p></details>
    <div class="log"><h2>What happened</h2>${s.log.slice(-25).reverse().map(line).join('')}</div><button data-a="new">Start a new game</button>`;
  }
  function draw(keep) {
    const top = $('panel').scrollTop; drawMap(); drawTop();
    $('panel').innerHTML = { land: landPanel, farm: farmPanel, tech: techPanel, trade: tradePanel, realm: realmPanel }[tab]();
    $('panel').scrollTop = keep ? top : 0;
    $('act').innerHTML = s.over !== null ? '<button class="go" data-a="result">See the result</button>' : !mine() ? '<button disabled class="go">Rivals are moving</button>' : !s.rolled ? '<button class="go" data-a="roll">Roll the dice</button>' : s.raid ? '<button class="go" disabled>Send the raiders first</button>' : `${undo.length ? '<button data-a="undo">Undo</button>' : ''}<button class="${tip().startsWith('Nothing') ? 'go' : ''}" data-a="end">End turn</button>`;
  }

  /* ---------- turns ---------- */
  function showGains(L) { floats = Object.entries(L.gains).map(([i, n]) => [i, G.TERRAIN[s.tiles[i].t].res, n]); fresh = true; }
  const wait = ms => new Promise(r => setTimeout(r, ms));
  async function rivals() {
    const id = ++run; busy = true; sel = foe = -1;
    while (s.turn && s.over === null) {
      save(); draw();
      for (const e of G.ai(s)) {
        if (id !== run) return;
        if (e.k === 'roll') { showGains(s.last); draw(); await wait(calm ? 500 : 900); floats = []; }
        else if ((e.i !== undefined && s.tiles[e.i].seen) || e.foe === 0) { draw(true); if (e.k === 'fight' && e.foe === 0) toast(s.log[s.log.length - 1].txt); await wait(e.foe === 0 ? 900 : 130); }
        if (id !== run) return;
        if (s.over !== null) break;
      }
      if (s.over === null) G.endTurn(s);
    }
    busy = false; save(); draw(); if (s.over !== null) result();
  }
  function select(i) {
    const t = s.tiles[i];
    if (mine() && s.raid) { const r = G.raidTile(s, i); if (!r) return toast('Pick a different tile with a number.'); toast(r.stole ? `You took 1 ${G.NAME[r.stole]}.` : 'Raiders sent.'); tab = 'land'; sel = -1; undo = []; save(); return draw(); }
    if (mine() && s.rolled && sel >= 0 && sel !== i) {
      const how = G.targets(s, sel).get(i);
      if (how === 'march') { const news = G.march(s, sel, i, amt); sel = s.tiles[sel].fresh ? sel : i; foe = -1; amt = Math.max(1, s.tiles[sel].fresh); if (news.length) toast(news.join(' ')); return after(false, !news.length); }
      if (how === 'fight') { foe = i; last = null; tab = 'land'; return draw(); }
    }
    sel = sel === i ? -1 : i; foe = -1; last = null; tab = 'land'; amt = Math.max(1, t.fresh - (t.b && t.fresh === t.tr ? 1 : 0)); draw();
  }
  const sight = t => t.reduce((n, x) => n + x.seen, 0);
  // Undo covers anything with no luck and no new land in it, back to the last roll, fight or discovery
  function after(keep, sure = true) {
    if (sure && s.over === null && sight(JSON.parse(saved).s.tiles) === sight(s.tiles)) undo.push(saved); else undo = [];
    save(); draw(keep); if (s.over !== null) result(); }

  const DO = {
    tab(k) { tab = k; draw(); }, zoom(k) { view.w = Math.max(240, Math.min(1100, view.w * k)); frame(); },
    home() { goto(G.towns(s, 0)[0] ?? s.ps[0].home); frame(); },
    roll() { if (!mine() || s.rolled) return; undo = []; const L = G.roll(s); showGains(L); tab = 'land'; if (L.d[0] + L.d[1] === 7) { sel = -1; if (L.lost) toast(`Raiders took ${L.lost} goods from your overfull barn.`); } save(); draw(); floats = []; },
    end() { if (!mine() || !s.rolled || s.raid) return; undo = []; mark = s.log.length; G.endTurn(s); mark = Math.min(mark, s.log.length); tab = 'land'; rivals(); },
    place(n) { G.place(s, sel, +n); amt = Math.max(1, s.tiles[sel].fresh - 1); after(true); },
    amt(d) { amt = Math.max(1, Math.min(s.tiles[sel].fresh, amt + +d)); draw(true); },
    build(k, i) { if (G.build(s, k, +i)) { toast(k === 'recruit' ? '2 troops joined.' : `Your new ${k} is ready.`); amt = Math.max(1, s.tiles[i].fresh - 1); after(true); } },
    clash(n) {
      let r, k = +n; do { r = G.clash(s, sel, foe, amt); if (!r) break; amt = Math.max(1, r.left); last = r; } while (--k && !r.won && r.left > 0);
      if (!r) return; if (r.won) { toast('Victory! The land is yours.'); sel = foe; foe = -1; last = null; } else if (!r.left) { toast('Your attack was beaten back.'); foe = -1; last = null; } after(true, false);
    },
    undo() { if (!undo.length || !mine()) return; const v = view; load(undo.pop()); view = v; foe = -1; last = null; if (sel >= 0) amt = Math.max(1, s.tiles[sel].fresh); save(); draw(true); toast('Undone.'); },
    retreat() { foe = -1; last = null; draw(); },
    seed(k) { seed = k; draw(true); },
    plot(i) { const p = s.farm.plots[i]; if (!p.crop) G.plant(s, +i, seed); else if (!p.left) { const h = G.harvest(s, +i); toast(`Harvested ${h.n} ${G.NAME[h.c]}.`); } else return toast('Still growing.'); after(true); },
    allharvest() { let n = 0; s.farm.plots.forEach((p, i) => { if (p.crop && !p.left) { n += G.harvest(s, i).n; } if (!p.crop) G.plant(s, i, seed); }); for (const k of ['hens', 'cows']) s.farm[k].forEach((x, i) => { if (x === 2) G.tend(s, k, i); }); toast(n ? `Harvested ${n} crops and replanted.` : 'Empty plots planted.'); after(true); },
    tend(k, i) { const r = G.tend(s, k, +i); toast(r === 'got' ? (k === 'hens' ? '1 egg collected.' : '1 milk collected.') : r ? 'Fed. Check back next round.' : s.farm[k][i] === 1 ? 'Ready next round.' : 'Not enough corn.'); after(true); },
    cook(k) { if (G.cook(s, k)) { toast(`Made 1 ${G.NAME[k]}.`); after(true); } },
    buy(k) { if (G.farmBuy(s, k)) after(true); },
    deliver(i) { const c = G.deliver(s, +i); if (c) { toast(`Delivered for ${c} coins.`); after(true); } },
    skip(i) { s.farm.orders.splice(+i, 1); toast('Skipped. A new order comes next round.'); after(true); },
    learn(k) { if (G.learn(s, k)) { toast(`You learned ${G.TECH[k].name}.`); after(true); } },
    give(k) { give = k; draw(true); }, want(k) { want = k; draw(true); },
    bank() { if (G.bank(s, give, want)) { toast(`You got 1 ${G.NAME[want]}.`); after(true); } },
    barter() { const q = G.barter(s, give, want); toast(q < 0 ? `Nobody will swap ${G.NAME[want]} for ${G.NAME[give]} right now.` : `${G.Cname(s, q)} agreed.`); after(true, false); },
    new() { title(); }, resume() { $('cover').hidden = true; }, result() { result(); },
    set(k, v) { setup[k] = k === 'level' ? v : +v; title(); },
    start() { run++; undo = []; busy = false; s = G.newGame(setup); G.bind(s); tab = 'land'; sel = foe = -1; last = null; floats = []; mark = 0; $('cover').hidden = true; fit(); save(); draw(); },
  };
  document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; const [f, ...a] = b.dataset.a.split(':'); DO[f](...a); });

  /* ---------- title and result ---------- */
  function title() {
    const c = $('cover'), top = c.scrollTop, seg = (k, name, o) => `<div><b>${name}</b><div class="seg">${o.map(([v, n]) => `<button data-a="set:${k}:${v}" aria-pressed="${setup[k] === v}">${n}</button>`).join('')}</div></div>`;
    c.innerHTML = `${Art.scene()}<div class="box"><div><h1>Hearthlands</h1><p>Roll for resources, raise towns, march through the clouds, and keep the farm running while you conquer the island.</p></div>
    ${s && s.over === null ? '<button class="go" data-a="resume">Continue your game</button>' : ''}<div><b>Choose your clan</b><div class="clans" style="margin-top:6px">${G.CLANS.map((k, i) => `<button style="background:${k.color}" data-a="set:clan:${i}" aria-pressed="${setup.clan === i}"><b>${k.name}</b><span>${k.perk}</span></button>`).join('')}</div></div>
    <div class="opts">${seg('rivals', 'Rivals', [[1, '1'], [2, '2'], [3, '3']])}${seg('level', 'Difficulty', [['easy', 'Easy'], ['normal', 'Normal'], ['hard', 'Hard']])}${seg('target', 'Points to win', [[15, '15'], [20, '20'], [25, '25']])}</div>
    <button class="go" data-a="start">${s && s.over === null ? 'Start over with a new island' : 'Start the game'}</button><p class="dim">Your game saves in this browser after every move.</p></div>`;
    c.hidden = false; c.scrollTop = top;
  }
  function result() {
    const won = s.over === 0, c = $('cover');
    c.innerHTML = `${Art.scene()}<div class="box"><h1>${won ? 'You rule the Hearthlands' : `${G.Cname(s, s.over)} win`}</h1><p>${won ? `Won in round ${s.round} with ${G.score(s, 0).total} points.` : s.ps[0].dead ? `Your last town fell in round ${s.round}.` : `They finished on ${G.score(s, s.over).total} points in round ${s.round}. You had ${G.score(s, 0).total}.`}</p><button class="go" data-a="new">Play again</button><button data-a="resume">Look at the map</button></div>`; c.hidden = false;
  }

  /* ---------- pan, pinch and tap ---------- */
  const map = $('map'), pts = new Map(); let moved = 0, span = 0;
  map.addEventListener('pointerdown', e => { if (!pts.size) moved = 0; pts.set(e.pointerId, [e.clientX, e.clientY]); span = 0; });
  addEventListener('pointermove', e => {
    const o = pts.get(e.pointerId); if (!o) return; const k = view.w / map.clientWidth, dx = e.clientX - o[0], dy = e.clientY - o[1]; pts.set(e.pointerId, [e.clientX, e.clientY]);
    moved += Math.hypot(dx, dy); if (moved < 8) return; view.x -= dx * k / pts.size; view.y -= dy * k / pts.size;
    if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (span) view.w = Math.max(240, Math.min(1100, view.w * span / d)); span = d; }
    view.x = Math.max(-420, Math.min(420, view.x)); view.y = Math.max(-300, Math.min(300, view.y)); frame();
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => {
    if (!pts.delete(e.pointerId) || n !== 'pointerup' || moved >= 8 || pts.size) return;
    const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-t]'); if (t && s) select(+t.dataset.t); else if (s) { sel = foe = -1; draw(); }
  });
  map.addEventListener('wheel', e => { e.preventDefault(); DO.zoom(e.deltaY > 0 ? 1.1 : .9); }, { passive: false });
  const ro = new ResizeObserver(() => s && frame()); ro.observe(map);

  /* ---------- start, or pick up a saved game ---------- */
  function load(txt) { try { const d = JSON.parse(txt); if (d.s.v !== 1) return false; s = d.s; view = d.view; mark = d.mark; G.bind(s); saved = txt; return true; } catch { return false; } }
  function boot(d) {
    let txt = d?.saved; try { txt ||= localStorage.getItem(KEY); } catch { }
    if (txt && load(txt)) { draw(); if (s.over !== null) result(); else if (d?.saved) { if (s.turn) rivals(); } else { title(); if (s.turn) rivals(); } } else title();
  }
  const hot = window.claude?.hot; hot?.snapshot(() => ({ saved })); hot?.ready ? hot.ready(boot) : boot(hot?.data);
}
