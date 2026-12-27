/* Sprites: written as SVG on an isometric grid, then rasterised once per colour. Light comes from the left. */
const Art = (() => {
  const TW = 34, TH = 20; // half a tile
  const P = (x, y) => `${x.toFixed(1)} ${y.toFixed(1)}`;
  const poly = (f, ...p) => `<path d="M${p.map(q => P(...q)).join('L')}Z" fill="${f}"/>`;
  const at = (c, a, b, h = 0) => [c[0] + a - b, c[1] + (a + b) * TH / TW - h];
  // a block standing on the ground: a and b are half sizes along the two tile axes
  const block = (c, a, b, h, L, R, T, z = 0) => { const F = [a, b], E = [a, -b], W = [-a, b], K = [-a, -b], g = (p, u) => at(c, ...p, z + u); return poly(L, g(W, 0), g(F, 0), g(F, h), g(W, h)) + poly(R, g(F, 0), g(E, 0), g(E, h), g(F, h)) + poly(T, g(W, h), g(F, h), g(E, h), g(K, h)); };
  const roof = (c, a, b, z, h, L, R) => { const g = (x, y, u) => at(c, x, y, z + u), top = g(0, 0, h); return poly(R, g(a, -b, 0), g(-a, -b, 0), top) + poly(L, g(-a, b, 0), g(-a, -b, 0), top) + poly(L, g(-a, b, 0), g(a, b, 0), top) + poly(R, g(a, b, 0), g(a, -b, 0), top); };
  const shade = (hex, k) => '#' + [1, 3, 5].map(i => { const v = parseInt(hex.slice(i, i + 2), 16); return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0'); }).join('');
  const shadow = (r = 24) => `<ellipse cx="4" cy="3" rx="${r}" ry="${r * .5}" fill="#1c5a2a" opacity=".28"/>`;
  const WALL = ['#fff2d6', '#dcbf95', '#fff2d6'], STONE = ['#e3e8f4', '#a9b3cf', '#f6f8fd'];
  const door = (x, y, k = 1) => `<path d="M${P(x, y)}v${-9 * k}q${2.5 * k} ${-3 * k} ${5 * k} ${1 * k}v${9 * k}z" fill="#8a4a22"/>`;
  const flag = (x, y, c, h = 16) => `<path d="M${P(x, y)}v${-h}" stroke="#6b3a1c" stroke-width="2"/><path d="M${P(x, y - h)}l13 4-13 5z" fill="${c}"/>`;
  const house = (c, col, k = 1) => block(c, 9 * k, 8 * k, 11 * k, ...WALL) + roof(c, 11.5 * k, 10.5 * k, 11 * k, 13 * k, shade(col, .12), shade(col, -.25)) + door(c[0] - 6 * k, c[1] + 7.5 * k, k);
  const tur = (c, h, col, w = 6) => block(c, w, w, h, ...STONE) + roof(c, w + 2.5, w + 2.5, h, 14, shade(col, .12), shade(col, -.25));
  const tree = (x, y, k, a = '#2fae4e', b = '#1b8240') => `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cx="3" cy="1" rx="11" ry="5" fill="#1c5a2a" opacity=".3"/><path d="M-2.5 1V-9H2.5V1Z" fill="#8a4a22"/><path d="M0-38Q13-20 12-12 7-6 0-6-7-6-12-12-13-20 0-38Z" fill="${b}"/><path d="M0-38Q-13-20-12-12-9-7-4-7 2-16 0-38Z" fill="${a}"/></g>`;
  const rock = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})"><path d="M-17 2-13-14-3-22 8-17 16 0 4 7Z" fill="#8c97b5"/><path d="M-17 2-13-14-3-22-1-6 4 7Z" fill="#c9d1e6"/><path d="M-13-14-3-22 8-17-1-12Z" fill="#eef2fb"/></g>`;
  const S = {
    grass0: () => '', grass1: () => '<g fill="#fff"><circle cx="-8" cy="1" r="2.4"/><circle cx="9" cy="-4" r="2.4"/></g><g fill="#ffc928"><circle cx="-8" cy="1" r="1"/><circle cx="9" cy="-4" r="1"/></g>', grass2: () => '<path d="M-10 3q-1-6-4-7M-10 3q0-7 1-9M-10 3q2-5 5-6M10-3q-1-5-3-6M10-3q1-5 3-6" stroke="#3a9a3c" stroke-width="2" fill="none" stroke-linecap="round"/>', grass3: () => '<ellipse cx="6" cy="3" rx="8" ry="5" fill="#2c8f46"/><ellipse cx="4" cy="0" rx="8" ry="6" fill="#4cc05a"/><g fill="#ff5c8a"><circle cx="1" cy="0" r="1.6"/><circle cx="7" cy="-2" r="1.6"/><circle cx="5" cy="3" r="1.6"/></g>',
    forest: () => tree(2, -8, .8) + tree(-13, 1, .85, '#43c25c', '#229148') + tree(14, 1, .8) + tree(0, 10, .9, '#43c25c', '#229148'),
    rock: () => shadow(20) + rock(-6, 1, 1) + rock(12, 6, .6),
    farm: () => { let o = poly('#a5642f', [0, -16], [28, 0], [0, 16], [-28, 0]) + poly('#8b4f22', [-28, 0], [0, 16], [0, 19], [-28, 3]) + poly('#74401a', [28, 0], [0, 16], [0, 19], [28, 3]); for (let k = -1; k < 2; k++) o += `<path d="M${P(-17 + k * 8, 1 + k * 4.7)}L${P(5 + k * 8, -12 + k * 4.7)}" stroke="#7d4419" stroke-width="3" stroke-linecap="round"/>`; return o; },
    lumber: c => shadow() + tree(-15, -5, .7) + house([4, -2], c, .85) + '<g><rect x="-19" y="4" width="19" height="7" rx="3.5" fill="#a5642f"/><rect x="-15" y="-1" width="17" height="7" rx="3.5" fill="#c27c3e"/><circle cx="-3" cy="7.5" r="3.2" fill="#ffd9a0"/><circle cx="-1" cy="2.5" r="3.2" fill="#ffd9a0"/></g>',
    quarry: c => shadow() + rock(8, -3, 1.05) + rock(-13, 2, .6) + `<path d="M-13 9 4-14" stroke="#8a4a22" stroke-width="3"/><path d="M-8-15Q4-20 14-8 3-13-6-11Z" fill="#59698f"/>` + flag(20, 2, c, 20),
    cottage: c => shadow() + house([0, 0], c, 1.15) + block([9, -9], 2, 2, 8, '#e3e8f4', '#a9b3cf', '#59698f', 12),
    barracks: c => shadow(28) + block([0, 0], 15, 10, 12, ...STONE) + roof([0, 0], 17, 12, 12, 9, shade(c, .12), shade(c, -.25)) + door(-8, 8, 1.1) + flag(0, -20, c, 14) + '<path d="M11 13 19-1M19 13 11-1" stroke="#59698f" stroke-width="2.5" stroke-linecap="round"/>',
    market: c => shadow(26) + block([0, 2], 13, 9, 7, '#c27c3e', '#8a4a22', '#e8b06a') + '<g><circle cx="-7" cy="-4" r="3" fill="#f0323c"/><circle cx="0" cy="-1" r="3" fill="#ff8a00"/><circle cx="6" cy="-4" r="3" fill="#43c25c"/></g><path d="M-22 2V-22M2 15V-11M22 1V-23" stroke="#8a4a22" stroke-width="2.5"/>' + [0, 1, 2, 3].map(k => poly(k % 2 ? '#fff' : c, [-25 + k * 7, -20 + k * 4], [-18 + k * 7, -16 + k * 4], [-10 + k * 6, -30 + k * 4], [-16 + k * 6, -34 + k * 4])).join('') + poly(shade(c, -.25), [3, -4], [25, -19], [14, -28], [8, -18]),
    tower: c => shadow(18) + block([0, 0], 8, 8, 30, ...STONE) + block([0, 0], 10.5, 10.5, 6, '#f6f8fd', '#bcc5dd', '#8c97b5', 30) + roof([0, 0], 9, 9, 37, 15, shade(c, .12), shade(c, -.25)) + '<path d="M-6-8v-7M-6-20v-5" stroke="#59698f" stroke-width="3"/>',
    forge: c => shadow() + block([0, 0], 13, 10, 12, '#9aa5c4', '#69759a', '#59698f') + roof([0, 0], 15, 12, 12, 9, shade(c, .12), shade(c, -.25)) + block([11, -9], 3.5, 3.5, 26, '#c9d1e6', '#8c97b5', '#ff8a00') + '<path d="M-12 7v-7q4-5 7 2v8z" fill="#ff8a00"/><path d="M-10 7.500v-4q2-3 4 1v4z" fill="#ffe27a"/>',
    seat1: c => shadow(26) + house([-10, -6], c, .85) + house([12, -4], c, .8) + house([0, 6], c, .95),
    seat2: c => shadow(30) + tur([0, -10], 26, c, 7) + house([-15, -1], c, .95) + house([15, -1], c, .95) + house([0, 9], c, 1.05),
    seat3: c => shadow(32) + tur([0, -12], 38, c, 8) + tur([-20, -2], 20, c, 5) + tur([20, -2], 20, c, 5) + house([-9, 5], c, .9) + house([10, 6], c, .95) + flag(0, -72, c, 12),
    castle: c => shadow(34) + tur([0, -17], 32, c, 6) + block([0, 0], 17, 17, 18, ...STONE) + [-12, -4, 4, 12].map(k => block([k - 17 + 0, (k + 17) * TH / TW], 2.5, 2, 5, ...STONE, 17)).join('') + [-12, -4, 4, 12].map(k => block([17 + k, (17 - k) * TH / TW], 2, 2.5, 5, ...STONE, 17)).join('') + tur([-29, 0], 27, c, 5.5) + tur([29, 0], 27, c, 5.5) + tur([0, 17], 25, c, 5.5) + `<path d="M-21 11v-10q4-6 9 2v13z" fill="#8a4a22"/>` + flag(0, -58, c, 16),
    camp: () => shadow(28) + [[-13, -3], [13, -4], [0, 8]].map(([x, y]) => `<g transform="translate(${x} ${y})"><path d="M-15 3 0-23 5 8Z" fill="#8a6b4a"/><path d="M5 8 0-23 16 2Z" fill="#5d4530"/><path d="M-7 5.5-1-8 1 7Z" fill="#2e2118"/><path d="M-3-26 3-17M3-26-3-17" stroke="#fff2d6" stroke-width="2"/></g>`).join('') + '<path d="M22 12v-26" stroke="#6b3a1c" stroke-width="2"/><circle cx="22" cy="-17" r="6" fill="#fff"/><circle cx="20" cy="-18" r="1.5" fill="#22305c"/><circle cx="24" cy="-18" r="1.5" fill="#22305c"/>',
    knight: c => `<ellipse cx="1" cy="1" rx="8" ry="3.5" fill="#1c5a2a" opacity=".35"/><path d="M-4-1v-4M3-1v-4" stroke="#59698f" stroke-width="3.5" stroke-linecap="round"/><path d="M-7-4Q-7-14 0-14T7-4Z" fill="${c}"/><circle cy="-17" r="5.5" fill="#c9d1e6"/><path d="M-5-17H2" stroke="#22305c" stroke-width="2"/><path d="M0-22q5-6 7 1" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M9-3 12-19" stroke="#eef2fb" stroke-width="2.5" stroke-linecap="round"/><circle cx="-6" cy="-7" r="4.5" fill="#fff" stroke="${shade(c, -.3)}" stroke-width="1.5"/>`,
    cart: () => '<ellipse cy="4" rx="22" ry="7" fill="#1c5a2a" opacity=".3"/><path d="M-17-3H13L10 3H-14Z" fill="#8a4a22"/><path d="M-17-4Q-15-22-2-22T13-4Z" fill="#fff"/><path d="M-9-4Q-9-21-2-22 5-21 5-4Z" fill="#ffc928"/><g fill="#ffe2b0" stroke="#6b3a1c" stroke-width="2.2"><circle cx="-10" cy="4" r="5"/><circle cx="7" cy="4" r="5"/></g><path d="M13-1 22 1" stroke="#6b3a1c" stroke-width="2.5"/>',
    cloud: () => '<ellipse cy="5" rx="33" ry="15" fill="#d3eefc"/><g fill="#fff"><ellipse cy="-1" rx="34" ry="16"/><circle cx="-16" cy="-8" r="14"/><circle cx="4" cy="-14" r="18"/><circle cx="21" cy="-5" r="12"/></g>',
  };
  const I = {
    wheat: '<path d="M0 11V-3" stroke="#b87400" stroke-width="2.5"/><g fill="#ffb81f" stroke="#b87400" stroke-width="1"><ellipse cy="-7" rx="3" ry="4.5"/><ellipse cx="-5" cy="-2" rx="2.8" ry="4.5" transform="rotate(-35 -5 -2)"/><ellipse cx="5" cy="-2" rx="2.8" ry="4.5" transform="rotate(35 5 -2)"/><ellipse cx="-4.5" cy="5" rx="2.6" ry="4" transform="rotate(-35 -4 5)"/><ellipse cx="4.5" cy="5" rx="2.6" ry="4" transform="rotate(35 4 5)"/></g>',
    wood: '<rect x="-11" y="0" width="20" height="9" rx="4.5" fill="#a5642f"/><rect x="-8" y="-8" width="19" height="9" rx="4.5" fill="#c27c3e"/><circle cx="-6.5" cy="4.5" r="4.2" fill="#ffd9a0"/><circle cx="-3.5" cy="-3.5" r="4.2" fill="#ffd9a0"/><circle cx="-6.5" cy="4.5" r="1.6" fill="#c27c3e"/><circle cx="-3.5" cy="-3.5" r="1.6" fill="#c27c3e"/>',
    stone: '<path d="M-11 6-8-5 0-10 8-6 11 6 2 10Z" fill="#8c97b5"/><path d="M-11 6-8-5 0-10 1-1 2 10Z" fill="#c9d1e6"/><path d="M-8-5 0-10 8-6 1-1Z" fill="#eef2fb"/>',
    gold: '<circle cy="1.5" r="10" fill="#d08d00"/><circle r="10" fill="#ffc928"/><path d="M-5 3-6-4-2-1 0-6 2-1 6-4 5 3Z" fill="#d08d00"/>',
    knight: '<path d="M-8-8Q0-13 8-8V2Q7 8 0 11-7 8-8 2Z" fill="#2f6bff"/><path d="M0-10.500V11Q7 8 8 2V-8Q4-10.5 0-10.500Z" fill="#1d49bd"/><path d="M0-7V7M-5-1H5" stroke="#fff" stroke-width="2.5"/>',
    pause: '<path d="M-7-8h5V8h-5zM2-8h5V8H2z"/>', play: '<path d="M-5-9 9 0-5 9Z"/>', sound: '<path d="M-10-4h5l6-6V10l-6-6h-5z"/><path d="M4-5q4 5 0 10M7-8q7 8 0 16" stroke="#22305c" stroke-width="2" fill="none"/>', quiet: '<path d="M-10-4h5l6-6V10l-6-6h-5z"/><path d="M4-4l7 8M11-4 4 4" stroke="#22305c" stroke-width="2.5"/>',
  };
  const icon = k => `<svg class="ic" viewBox="-12 -12 24 24" aria-hidden="true">${I[k]}</svg>`;
  const cache = {}, Q = 3; // sprites are drawn at three times size so they stay crisp
  function sprite(name, col = '#000000') {
    const key = name + col; if (cache[key]) return cache[key];
    const ico = name.startsWith('i:'), box = ico ? [-12, -12, 24, 24] : [-50, -92, 100, 124], c = document.createElement('canvas'), o = cache[key] = { c, box, ok: false }, im = new Image(); c.width = box[2] * Q; c.height = box[3] * Q;
    im.onload = () => { c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); o.ok = true; Art.changed = true; };
    im.src = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.width}" height="${c.height}" viewBox="${box.join(' ')}">${ico ? I[name.slice(2)] : S[name](col)}</svg>`); return o;
  }
  const draw = (g, name, x, y, k = 1, col) => { const s = sprite(name, col); if (s.ok) g.drawImage(s.c, x + s.box[0] * k, y + s.box[1] * k, s.box[2] * k, s.box[3] * k); };
  return { TW, TH, sprite, draw, icon, shade, changed: false };
})();
