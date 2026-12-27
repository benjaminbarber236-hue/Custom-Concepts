/* All drawings: resource icons, hex tiles, map sprites and the title scene. */
const Art = (() => {
  const I = {
    wood: '<rect x="-9" y="-2" width="17" height="9" rx="4" fill="#8a5a34"/><rect x="-6" y="-8" width="16" height="8" rx="4" fill="#a87143"/><circle cx="-5" cy="2.5" r="3.5" fill="#f0c98e"/><circle cx="-2" cy="-4" r="3.2" fill="#f0c98e"/>',
    brick: '<path d="M-9-3-3-7 9-4V4L3 8-9 5Z" fill="#a83f24"/><path d="M-9-3-3-7 9-4 3 0Z" fill="#e2704a"/><path d="M3 0V8L9 4V-4Z" fill="#8a2f18"/>',
    wool: '<g fill="#fff" stroke="#8d86a3" stroke-width="1.5"><circle cx="-4" cy="2" r="5.5"/><circle cx="4" cy="2.5" r="5.5"/><circle cx="0" cy="-3" r="5.5"/></g><path d="M-6 0H6V5H-6Z" fill="#fff"/>',
    wheat: '<path d="M0 9V-3" stroke="#b07a10" stroke-width="2"/><g fill="#f2ae1c" stroke="#a96c08" stroke-width=".8"><ellipse cy="-7" rx="2.6" ry="3.8"/><ellipse cx="-4" cy="-3" rx="2.4" ry="3.8" transform="rotate(-35 -4 -3)"/><ellipse cx="4" cy="-3" rx="2.4" ry="3.8" transform="rotate(35 4 -3)"/><ellipse cx="-4" cy="3" rx="2.4" ry="3.8" transform="rotate(-35 -4 3)"/><ellipse cx="4" cy="3" rx="2.4" ry="3.8" transform="rotate(35 4 3)"/></g>',
    ore: '<path d="M-9 6-6-4 1-8 8-2 9 6Z" fill="#6a7090"/><path d="M-6-4 1-8 2 0-3 6-9 6Z" fill="#949bbd"/><circle cx="4" cy="2" r="1.8" fill="#8ff0ff"/><circle cx="-3" cy="0" r="1.5" fill="#8ff0ff"/>',
    coin: '<circle r="9" fill="#c77f06"/><circle cy="-1" r="8.5" fill="#ffc21f"/><circle cy="-1" r="5.5" fill="none" stroke="#c77f06" stroke-width="1.6"/>',
    carrot: '<path d="M-7-3C-3-8 5-6 5-2 3 4-4 8-8 9-9 5-9 0-7-3Z" fill="#f47b20" transform="rotate(8)"/><path d="M3-4C3-9 6-10 8-10 7-7 9-7 10-6 8-3 5-3 3-4Z" fill="#3f9a3c"/>',
    corn: '<ellipse cy="-2" rx="4.5" ry="8" fill="#ffd02e"/><path d="M-3-6H3M-4-2H4M-4 2H4" stroke="#d79a08"/><path d="M-1 9C-9 6-7-1-6-3-3 0-1 4-1 9ZM1 9C9 6 7-1 6-3 3 0 1 4 1 9Z" fill="#4fa23e"/>',
    pumpkin: '<ellipse cx="-4" cy="2" rx="5" ry="6" fill="#e8720c"/><ellipse cx="4" cy="2" rx="5" ry="6" fill="#cf5f05"/><ellipse cy="2" rx="4" ry="6.5" fill="#ff9130"/><path d="M-1-4 1-9 3-8 2-4Z" fill="#3f7a2c"/>',
    egg: '<ellipse cy="1" rx="6" ry="8" fill="#fff3dd" stroke="#a88560" stroke-width="1.4"/>',
    milk: '<path d="M-5-4-3-9H3L5-4V9H-5Z" fill="#fff" stroke="#6b86a8" stroke-width="1.4"/><rect x="-5" y="-1" width="10" height="5" fill="#4a90e2"/>',
    cornbread: '<path d="M-9 0 0-5 9 0 0 5Z" fill="#ffcf4d"/><path d="M-9 0 0 5V9L-9 4Z" fill="#d18e1e"/><path d="M9 0 0 5V9L9 4Z" fill="#b87612"/>',
    scarf: '<path d="M-7-7Q0-2 7-7V-2Q3 1 1 1L3 9H-3L-3 1Q-6 0-7-2Z" fill="#8a3fc4"/><path d="M-3 4H2M-3 7H3" stroke="#fff" stroke-width="1.5"/>',
    cake: '<path d="M-9 1 5-6 9 0V7H-9Z" fill="#c9782f"/><path d="M-9 1 5-6 9 0Z" fill="#fff"/><path d="M-9 4H9" stroke="#fff" stroke-width="1.5"/><circle cx="4" cy="-4" r="2.2" fill="#f47b20"/>',
    pie: '<ellipse cy="3" rx="10" ry="5" fill="#a8622a"/><ellipse cy="0" rx="9" ry="5" fill="#e88a2e"/><path d="M-7-1 7 1M-4-4 4 4M7-1-7 1" stroke="#ffd59a" stroke-width="1.5"/>',
    troop: '<path d="M-7-7H7V1Q7 7 0 9-7 7-7 1Z" fill="#59406e"/><path d="M0-7V9M-7-1H7" stroke="#fff" stroke-width="2"/>',
    star: '<path d="M0-9 2.6-3 9-2.6 4 1.7 5.8 8 0 4.5-5.8 8-4 1.7-9-2.6-2.6-3Z" fill="#ffc21f" stroke="#a96c08"/>',
  };
  const icon = k => `<svg class="ic" viewBox="-11 -11 22 22" aria-hidden="true">${I[k]}</svg>`;
  const S = 40, W = S * Math.sqrt(3) / 2, H = S * .8, DEPTH = 11;
  const xy = t => [W * 2 * (t.q + t.r / 2), H * 1.5 * t.r];
  const corners = k => [[0, -H], [W, -H / 2], [W, H / 2], [0, H], [-W, H / 2], [-W, -H / 2]].map(([x, y]) => [x * k, y * k]);
  const poly = k => 'M' + corners(k).map(p => p.map(n => +n.toFixed(1)).join(' ')).join('L') + 'Z';
  const HEX = poly(1), IN = poly(.92);
  // edge between a tile and its neighbour in direction [dq,dr]
  const EDGE = { '1,0': [1, 2], '1,-1': [0, 1], '0,-1': [5, 0], '-1,0': [4, 5], '-1,1': [3, 4], '0,1': [2, 3] };
  const edge = (d, k = 1) => { const c = corners(k), [a, b] = EDGE[d]; return `M${c[a].map(n => n.toFixed(1))}L${c[b].map(n => n.toFixed(1))}`; };
  const COL = { forest: ['#3f9a4d', '#24683a'], hills: ['#e08a5b', '#a9512e'], pasture: ['#a5dc62', '#6da23a'], field: ['#ffd45c', '#d09a1e'], mountain: ['#b3b5d3', '#7a7ba3'], barren: ['#ead9b0', '#b39c6b'] };
  const tree = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="3" cy="1" rx="9" ry="3" fill="#24683a" opacity=".6"/><rect x="-1.5" y="-5" width="3" height="6" fill="#6b4226"/><path d="M0-25Q9-10 9-6 0-2-9-6-9-10 0-25Z" fill="#1f6b3b"/><path d="M0-25Q-9-10-9-6-5-4-2-4-3-14 0-25Z" fill="#57b364"/></g>`;
  const sheep = (x, y) => `<g transform="translate(${x} ${y})"><path d="M-4 3V7M3 3V7" stroke="#3b2c4a" stroke-width="2"/><ellipse rx="8" ry="5.5" fill="#d9d3e6"/><ellipse cy="-1.5" rx="7.5" ry="4.5" fill="#fff"/><ellipse cx="-8" cy="-1" rx="3" ry="3.5" fill="#3b2c4a"/></g>`;
  const TER = {
    forest: tree(-17, -8, .85) + tree(17, -9, .9) + tree(1, -10) + tree(25, 5, .7),
    hills: '<path d="M-30 0Q-18-26-3-1Z" fill="#c4633a"/><path d="M-30 0Q-18-26-12-11-20-8-20 0Z" fill="#f3a87b"/><path d="M-10 1Q9-32 29 1Z" fill="#b9552f"/><path d="M-10 1Q5-28 12-13 0-10 1 1Z" fill="#f0a072"/>',
    pasture: '<path d="M-24-12q2-5 3 0M18-15q2-5 3 0M22 10q2-5 3 0" stroke="#5f9430" stroke-width="2" fill="none"/>' + sheep(-7, -14) + sheep(14, -5),
    field: '<g stroke="#c98a10" stroke-width="3" stroke-linecap="round"><path d="M-27-5 0-21M-19 0 9-17M-9 3 18-12M2 5 27-7"/></g><g stroke="#fff0ae" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 5"><path d="M-27-8 0-24M-19-3 9-20M-9 0 18-15M2 2 27-10"/></g>',
    mountain: '<path d="M-31 2-14-27 3 2Z" fill="#70719a"/><path d="M-31 2-14-27-12-14-16 2Z" fill="#9c9dc4"/><path d="M-10 4 10-37 31 4Z" fill="#5f608a"/><path d="M-10 4 10-37 12-16 5 4Z" fill="#8f90ba"/><path d="M3-23 10-37 17-23 13-26 10-21 7-26Z" fill="#fff"/><path d="M-19-18-14-27-9-18-14-20Z" fill="#fff"/>',
    barren: '<path d="M-20 0-14-9-5-7-2 1Z" fill="#b39c6b"/><path d="M12 0V-18M12-7H5V-13M12-4H19V-11" stroke="#6b9a4b" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none"/>',
  };
  const house = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-9-9V3L1 7V-5Z" fill="#fff4dc"/><path d="M1-5V7L10 2V-10Z" fill="#d8c0a0"/><path d="M-11-8-4-18 6-15 1-4Z" fill="${c}"/><path d="M1-4 6-15 12-10 10-9Z" fill="#2b1838" opacity=".55"/><path d="M-6-1V4L-3 5V0Z" fill="#6b4226"/></g>`;
  const town = c => house(-10, -10, c) + house(11, -7, c, .9);
  const city = c => `<path d="M-6-30V0L4 4V-26Z" fill="#fff4dc"/><path d="M4-26V4L13-1V-31Z" fill="#cdb494"/><path d="M-8-29 3-46 15-31 4-24Z" fill="${c}"/><path d="M4-24 3-46 15-31Z" fill="#2b1838" opacity=".4"/><path d="M-2-18V-12L1-11V-17Z" fill="#6b4226"/>` + house(-18, -6, c, .85) + house(20, -3, c, .85);
  const camp = '<path d="M-22 0-11-20 0 0Z" fill="#8b8199"/><path d="M-11-20 0 0H-8Z" fill="#5f566d"/><path d="M0 2 11-22 23 2Z" fill="#a49ab3"/><path d="M11-22 23 2H14Z" fill="#6f667f"/>';
  const ruin = '<ellipse cy="1" rx="24" ry="5" fill="#000" opacity=".15"/><g stroke="#7d7391" stroke-width="1.3"><path d="M-19 0V-20H-10V0ZM10 0V-20H19V0Z" fill="#efeaf6"/><path d="M-22-20H-4L-1-27H4L6-20H22V-28H-22Z" fill="#fff"/><path d="M-22 2V-2H-7V2ZM7 2V-2H22V2Z" fill="#cfc6dc"/></g><path d="M-6 0V-6Q0-11 6-6V0Z" fill="#8a5a34"/><path d="M-6-4H6" stroke="#ffc21f" stroke-width="2.5"/>';
  const fort = '<path d="M-31-4V-13H-26V-9H-21V-13H-16V-1L-31-4Z" transform="translate(0 14)" fill="#8d8aa3" stroke="#4b4760"/><path d="M31-4V-13H26V-9H21V-13H16V-1Z" transform="translate(0 14)" fill="#6f6c86" stroke="#4b4760"/>';
  const raiders = '<path d="M-3-6V-36" stroke="#2b1838" stroke-width="3"/><path d="M-2-36 17-31-2-22Z" fill="#2b1838"/><circle cx="4" cy="-30" r="3" fill="#fff"/><path d="M-15 0Q-13-20 0-20T15 0Z" fill="#3a2a4b"/><path d="M-5 0 0-14 5 0Z" fill="#ff5a4d"/>';
  const troops = (n, c, fresh) => `<g transform="translate(16 5)"><ellipse cx="0" cy="9" rx="15" ry="4" fill="#000" opacity=".22"/><path d="M-9 9V-3Q-9-8-3-8T3-3V9Z" fill="${c}"/><circle cx="-3" cy="-11" r="5" fill="#ffd9b0"/><path d="M-9-11Q-8-18-3-18T3-11Z" fill="#59406e"/><path d="M-12 9V-20" stroke="#59406e" stroke-width="2"/><path d="M-14-19-12-25-10-19Z" fill="#fff"/><rect x="${n > 9 ? -2 : 0}" y="-7" width="${n > 9 ? 22 : 17}" height="17" rx="8" fill="${fresh ? '#fff' : '#d9cfe2'}" stroke="${c}" stroke-width="2.5"/><text x="${n > 9 ? 9 : 8.5}" y="6.5" font-size="14" fill="#2b1838">${n}</text></g>`;
  const token = (n, p) => `<g transform="translate(-18 7)"><circle r="10.5" fill="#fff" stroke="#2b1838" stroke-opacity=".25"/><text y="3" font-size="13" fill="${p === 5 ? '#d92f3a' : '#2b1838'}">${n}</text>${Array.from({ length: p }, (_, k) => `<circle cx="${(k - (p - 1) / 2) * 3}" cy="6.5" r="1.1" fill="${p === 5 ? '#d92f3a' : '#2b1838'}"/>`).join('')}</g>`;
  const die = (n, cls = '') => `<svg class="die ${cls}" viewBox="0 0 38 38" role="img" aria-label="${n}">${({ 1: [[19, 19]], 2: [[11, 11], [27, 27]], 3: [[10, 10], [19, 19], [28, 28]], 4: [[11, 11], [27, 11], [11, 27], [27, 27]], 5: [[10, 10], [28, 10], [19, 19], [10, 28], [28, 28]], 6: [[11, 9], [27, 9], [11, 19], [27, 19], [11, 29], [27, 29]] })[n].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6"/>`).join('')}</svg>`;
  const crop = (c, left, total) => {
    const row = '<path d="M0 44H100V60H0Z" fill="#8f5a38"/><path d="M0 50Q25 44 50 50T100 50" stroke="#5d3620" stroke-width="3" fill="none"/>';
    if (!c) return `<svg viewBox="0 0 100 58">${row}<path d="M50 14V34M40 24H60" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".75"/></svg>`;
    const g = [22, 50, 78].map(x => !left ? `<g transform="translate(${x} 28) scale(1.450)">${I[c]}</g>` : `<g transform="translate(${x} 46) scale(${left === total ? .8 : 1.250})"><path d="M0 0V-12M0-5Q-9-7-9-14 0-13 0-5M0-7Q9-9 9-16 0-15 0-7" stroke="#2f7a34" stroke-width="1.5" fill="#67c25a"/></g>`).join('');
    return `<svg viewBox="0 0 100 58">${row}${g}</svg>`;
  };
  const animal = (k, st) => {
    const hen = '<path d="M30 40Q26 22 40 24L56 27Q66 12 74 22L72 30Q74 46 52 46 36 47 30 40Z" fill="#fff"/><path d="M66 17Q68 9 72 15 77 11 76 20Z" fill="#d92f3a"/><path d="M75 23 83 26 75 28Z" fill="#f2ae1c"/><circle cx="71" cy="22" r="1.8" fill="#2b1838"/><path d="M48 46V54M57 46V54" stroke="#e8720c" stroke-width="2.5"/>';
    const cow = '<path d="M30 42V54M40 42V54M62 42V54M71 42V54" stroke="#3b2c4a" stroke-width="5"/><rect x="26" y="18" width="50" height="27" rx="10" fill="#fff"/><path d="M36 18H52Q50 32 40 30 33 28 36 18ZM60 45Q58 32 68 34L74 40Q72 45 66 45Z" fill="#3b2c4a"/><rect x="68" y="11" width="19" height="20" rx="7" fill="#fff"/><rect x="71" y="22" width="17" height="10" rx="5" fill="#f5a6b5"/><circle cx="75" cy="18" r="1.8" fill="#2b1838"/>';
    return `<svg viewBox="0 0 100 58"><path d="M0 48H100V58H0Z" fill="#e8b96f"/>${k === 'hens' ? hen : cow}${st === 2 ? `<g transform="translate(16 38) scale(1.3)">${I[k === 'hens' ? 'egg' : 'milk']}</g>` : ''}</svg>`;
  };
  const scene = () => {
    const at = (x, y, t, extra = '', k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M${-W} ${-H / 2}V${H / 2 + 14}L0 ${H + 14} ${W} ${H / 2 + 14}V${-H / 2}Z" fill="${COL[t][1]}"/><path d="${HEX}" fill="${COL[t][0]}"/>${extra}</g>`;
    const row = (y, x0, a) => a.map(([t, e], i) => t ? at(x0 + i * W * 2, y, t, e ?? TER[t]) : '').join('');
    return `<svg class="scene" viewBox="0 0 720 300" preserveAspectRatio="xMidYMid slice" role="img" aria-label="An island of farms, towns and mountains"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="#7fd6e6"/><stop offset="1" stop-color="#d9f4ee"/></linearGradient></defs><rect width="720" height="300" fill="url(#sky)"/><circle cx="560" cy="62" r="34" fill="#fff3b0"/><g fill="#fff"><path d="M70 74q6-24 32-20 14-22 38-6 26-4 28 26Z"/><path d="M400 52q5-16 24-14 12-14 30-2 18 0 20 16Z" opacity=".8"/></g><path d="M0 138H720V300H0Z" fill="#1b93a3"/><path d="M40 160H130M590 172H690M20 236H80M640 250H712" stroke="#7fd6e6" stroke-width="4" stroke-linecap="round"/>
<g transform="translate(66 0)">${row(122, 80, [['mountain'], ['mountain'], ['forest'], ['pasture'], ['mountain'], ['hills'], ['forest']])}${row(170, 45, [['forest'], ['field'], ['pasture', city('#d92f3a') + troops(5, '#d92f3a', 1)], ['field'], ['hills', TER.hills + troops(3, '#d92f3a', 1)], ['forest', troops(4, '#2a66d9', 1) + tree(-14, -4)], ['pasture', town('#2a66d9')], ['mountain']])}${row(218, 80, [['pasture'], ['field'], ['hills'], ['pasture'], ['field'], ['barren', raiders], ['field']])}${row(266, 115, [['hills'], ['forest'], ['field'], ['pasture', town('#e8720c')], ['forest']])}</g></svg>`;
  };
  return { I, icon, S, W, H, DEPTH, xy, HEX, IN, edge, COL, TER, town, city, camp, ruin, fort, raiders, troops, token, die, crop, animal, scene };
})();
