/* Nightfall Keep: the pictures. Everything is rendered in 3D beforehand (see img/); this file loads it, colours it and draws it. */
const Art = (() => {
  const TW = 34, TH = 20, img = {}, wait = {}, tinted = {};
  const OWN = new Set(['knight', 'knight2', 'archer', 'archer2', 'rider', 'rider2', 'catapult', 'catapult2', 'princess0', 'princess1', 'princess2', 'world']);
  const look = { army: '#2257c9', gown: '#1f8f98', hair: '#2a1c16' }; let onload = () => { };
  const one = n => wait[n] ||= new Promise(ok => { const i = new Image(); i.onload = () => { img[n] = i; ok(1); }; i.onerror = () => { delete wait[n]; ok(0); }; i.src = `img/${n}.webp`; });
  const layers = n => n.startsWith('princess') ? [n, n + '-t', n + '-h'] : n.startsWith('face') ? [n, n + '-g', n + '-h'] : OWN.has(n) ? [n, n + '-t'] : [n];
  const load = (...l) => Promise.all(l.flatMap(layers).map(one)).then(r => { const ok = r.every(Boolean); if (ok) onload(); return ok; }), ready = n => layers(n).every(k => img[k]);
  // a grey layer, multiplied by a colour, laid over the picture
  function wash(g, layer, col, k = 1) { const c = document.createElement('canvas'); c.width = layer.width; c.height = layer.height; const q = c.getContext('2d'); q.drawImage(layer, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = col; q.fillRect(0, 0, c.width, c.height); q.globalCompositeOperation = 'destination-in'; q.drawImage(layer, 0, 0); g.globalAlpha = k; g.drawImage(c, 0, 0); g.globalAlpha = 1; c.width = 1; }
  function get(n) { // the finished picture, in the player's colours
    if (!OWN.has(n)) return img[n]; const hero = n.startsWith('princess'), key = hero ? look.gown + look.hair : look.army, t = tinted[n]; if (t && t.key === key) return t.c; if (!ready(n)) return null;
    const b = img[n], c = t?.c || document.createElement('canvas'); c.width = b.width; c.height = b.height; const q = c.getContext('2d'); q.drawImage(b, 0, 0); wash(q, img[n + '-t'], hero ? look.gown : look.army); if (hero) wash(q, img[n + '-h'], look.hair); tinted[n] = { c, key }; return c;
  }
  // buildings, trees and rocks
  function put(g, n, x, y, k = 1) { const w = get('world'), a = ATLAS.world[n]; if (w && a) g.drawImage(w, a[0], a[1], a[2], a[3], x + a[4] * k, y + a[5] * k, a[6] * k, a[7] * k); }
  // people and monsters: 8 ways to face (0 is along x, going round), 10 pictures each (standing, 6 steps, 3 of striking)
  function unit(g, n, dir, f, x, y, k = 1) { const w = get(n), a = ATLAS.units[n]; if (!w || !a) return; g.drawImage(w, f * a[4], dir * a[5], a[4], a[5], x + a[0] * k, y + a[1] * k, a[2] * k, a[3] * k); }
  // small pictures inside buttons: <canvas data-pic="name"> filled in after the page is built
  const pic = (n, cls = '') => `<canvas class="pic ${cls}" data-pic="${n}" aria-hidden="true"></canvas>`;
  function fill(root) {
    for (const c of root.querySelectorAll('canvas[data-pic]')) {
      const n = c.dataset.pic, un = ATLAS.units[n], b = un || ATLAS.world[n]; if (!b) continue; if (!ready(un ? n : 'world')) { load(un ? n : 'world'); continue; } const R = Math.min(2, devicePixelRatio || 1), W = c.clientWidth || 60, H = c.clientHeight || 44; c.width = W * R; c.height = H * R; const g = c.getContext('2d'), v = un ? FOCUS[n] || [-27, -66, 54, 74] : null; if (!un) { const q = VIEW[n.replace(/[-\d].*/, '')]; const [x, y, w, h] = q || b.slice(4), k = Math.min(W / w, H / h) * R; g.setTransform(k, 0, 0, k, W * R / 2 - (x + w / 2) * k, H * R / 2 - (y + h / 2) * k); put(g, n, 0, 0); }
      else { const [x, y, w, h] = v, k = Math.min(W / w, H / h) * R; g.setTransform(k, 0, 0, k, W * R / 2 - (x + w / 2) * k, H * R / 2 - (y + h / 2) * k); unit(g, n, n.startsWith('princess') || n === 'knight2' ? 1 : /rider|cata|wolf|dragon/.test(n) ? 0 : 1, 0, 0, 0); }
      c.dataset.done = 1;
    }
    for (const c of root.querySelectorAll('canvas[data-face]')) face(c);
  }
  const FOCUS = { rider: [-36, -84, 74, 96], rider2: [-36, -84, 74, 96], catapult: [-38, -56, 78, 78], catapult2: [-38, -56, 78, 78], wolf: [-32, -40, 66, 56], bat: [-44, -72, 88, 62], ogre: [-44, -76, 88, 92], troll: [-72, -116, 140, 134], dragon: [-96, -124, 190, 160], princess0: [-26, -62, 52, 70], princess1: [-26, -62, 52, 70], princess2: [-26, -62, 52, 70] };
  const VIEW = { castle: [-90, -112, 180, 170], bow: [-34, -76, 68, 96], rock: [-34, -76, 68, 96], ice: [-34, -78, 68, 98], house: [-32, -50, 66, 74], farm: [-38, -36, 78, 60], mine: [-38, -40, 80, 62], wall: [-30, -40, 62, 60] };
  // the portrait: who, gown colour and hair colour ('' keeps the original)
  const portrait = (who, gown = '', hair = '', cls = '') => `<canvas class="portrait ${cls}" data-face="${who}" data-gown="${gown}" data-hair="${hair}" role="img" aria-label="${['Aurelia', 'Rosalind', 'Elowen'][who]}"></canvas>`;
  function face(c) { const n = 'face' + c.dataset.face; if (!ready(n)) { load(n); return; } const b = img[n]; c.width = b.width; c.height = b.height; const q = c.getContext('2d'); q.drawImage(b, 0, 0); if (c.dataset.gown) wash(q, img[n + '-g'], c.dataset.gown); if (c.dataset.hair) wash(q, img[n + '-h'], c.dataset.hair); }
  const I = {
    moon: '<path d="M4-10A10.500 10.500 0 1 0 10 5 8.500 8.500 0 0 1 4-10Z" fill="#fff3c4" stroke="#d08d00" stroke-width="1.500"/>',
    sun: '<g stroke="#ff9d00" stroke-width="2.500" stroke-linecap="round"><path d="M0-11v2M0 9v2M-11 0h2M9 0h2M-8-8l1.500 1.500M6.500 6.500 8 8M8-8 6.500-6.500M-6.500 6.500-8 8"/></g><circle r="6.500" fill="url(#gG)"/>',
    heart: '<path d="M0 10Q-12 1-10-5-7-11 0-5 7-11 10-5 12 1 0 10Z" fill="url(#gR)"/><path d="M-6-5q2-2 4 0" stroke="#fff" stroke-width="2" fill="none"/>',
    helm: '<path d="M-9 7V-2Q-9-10 0-10T9-2V7H4V0H-4V7Z" fill="url(#gS)"/><path d="M-9-2Q-9-10 0-10V0H-4V7H-9Z" fill="url(#gS)"/><path d="M0-10Q8-14 10-7" stroke="url(#gR)" stroke-width="3" fill="none"/>',
    fire: '<path d="M0-11Q9-4 9 3 8 11 0 11T-9 3Q-9-2-4-6-4-1-1-1 2-5 0-11Z" fill="url(#gF)"/><path d="M0-1Q5 3 4 7 3 10 0 10T-4 7Q-4 4 0-1Z" fill="#ffe27a"/>',
    horn: '<path d="M-11-3Q0 0 8-9L11 6Q0 4-9 5Q-12 1-11-3Z" fill="#fff2d6" stroke="#a56a00" stroke-width="1.500"/><ellipse cx="9.500" cy="-1.500" rx="2.500" ry="7.500" fill="url(#gG)" stroke="#a56a00" stroke-width="1.500" transform="rotate(-10 9 -1)"/>',
    speed: '<path d="M-9-8 0 0-9 8ZM1-8 10 0 1 8Z" fill="#efe0b8"/>', one: '<path d="M-5-8 6 0-5 8Z" fill="#efe0b8"/>', trash: '<path d="M-7-5H7L5 10H-5Z" fill="url(#gS)"/><path d="M-9-7H9M-3-10H3" stroke="url(#gS)" stroke-width="3" stroke-linecap="round"/>', up: '<path d="M0-10 9 0H4V9H-4V0H-9Z" fill="url(#gG)"/>',
    flame: '<path d="M-9 9 4-4" stroke="#8a4a22" stroke-width="3"/><path d="M3-11Q12-6 10 1 6 6 1 3-4-2 3-11Z" fill="url(#gF)"/><path d="M5-5Q8-2 6 1 3 2 3-1Z" fill="#ffe27a"/>', thorn: '<path d="M-10 10V0H10V10Z" fill="url(#gS)"/><path d="M-10 0-7-10-4 0ZM-3 0 0-11 3 0ZM4 0 7-10 10 0Z" fill="url(#gS)"/>', harvest: '<path d="M0 11V-5" stroke="#b87400" stroke-width="2.500"/><g fill="url(#gG)" stroke="#b87400"><ellipse cy="-7" rx="3" ry="4.500"/><ellipse cx="-5" cy="-2" rx="2.800" ry="4.500" transform="rotate(-35 -5 -2)"/><ellipse cx="5" cy="-2" rx="2.800" ry="4.500" transform="rotate(35 5 -2)"/></g>', mason: '<path d="M-6 10 3-3" stroke="#8a4a22" stroke-width="4" stroke-linecap="round"/><path d="M-5-7 2-11 10-3 6 3Z" fill="url(#gS)"/>', storm: '<path d="M0-11Q9-4 9 3 8 11 0 11T-9 3Q-9-2-4-6-4-1-1-1 2-5 0-11Z" fill="url(#gF)"/><path d="M0-3Q6 2 5 6 3 10 0 10T-5 6Q-5 3 0-3Z" fill="url(#gG)"/>', brave: '<path d="M0 10Q-12 1-10-5-7-11 0-5 7-11 10-5 12 1 0 10Z" fill="url(#gR)"/><path d="M0-3V5M-4 1H4" stroke="#fff" stroke-width="2.500"/>', eagle: '<path d="M-11 0Q0-11 11 0 0 11-11 0Z" fill="#fff" stroke="#efe0b8" stroke-width="2"/><circle r="4.500" fill="#3f78c9"/><circle r="2" fill="#efe0b8"/>', bounty: '<path d="M-10 9V-1H10V9Z" fill="url(#gW)"/><path d="M-10-1Q-10-8-4-8H4Q10-8 10-1Z" fill="url(#gW)"/><rect x="-3" y="-3" width="6" height="6" rx="1.500" fill="url(#gG)"/>',
    gold: '<circle cy="1.5" r="10" fill="#d08d00"/><circle r="10" fill="url(#gG)"/><path d="M-5 3-6-4-2-1 0-6 2-1 6-4 5 3Z" fill="#d08d00"/>',
    boot: '<path d="M-6-10H2V1L10 4Q11 9 9 9H-6Z" fill="url(#gW)"/><path d="M-7 10H10" stroke="#4a2417" stroke-width="3" stroke-linecap="round"/><path d="M-6-8H2" stroke="#ffd9a0" stroke-width="3"/>',
    shield: '<path d="M0-11 9-8V0Q8 8 0 11-8 8-9 0V-8Z" fill="url(#gS)" stroke="url(#gS)" stroke-width="2"/><path d="M0-8V8M-7-2H7" stroke="#fff" stroke-width="2.5"/>',
    house: '<path d="M-7 10V-1H7V10Z" fill="#fff2d6"/><path d="M-11 0 0-10 11 0Z" fill="#3f78c9"/><path d="M-2 10V4H3V10Z" fill="#8a4a22"/>',
    u0: '<path d="M-8 9 5-5M9-9 5-5" stroke="url(#gS)" stroke-width="4" stroke-linecap="round"/><path d="M-7 2-1 8" stroke="#d08d00" stroke-width="3.5" stroke-linecap="round"/><path d="M-9 10-6 7" stroke="#8a4a22" stroke-width="4" stroke-linecap="round"/>',
    u1: '<path d="M-5-10Q9 0-5 10" stroke="#8a4a22" stroke-width="3" fill="none"/><path d="M-5-10V10" stroke="url(#gS)" stroke-width="1.5"/><path d="M-9 0H9" stroke="url(#gW)" stroke-width="2.5"/><path d="M11 0 5-4V4Z" fill="url(#gS)"/>',
    u2: '<path d="M-7 10V3Q-9-6 0-9L2-12 4-8Q9-6 10 1L6 4 2 1Q3 6 6 10Z" fill="url(#gW)"/><path d="M-7 5Q-9-6 0-9" stroke="#4a2417" stroke-width="3" fill="none"/><circle cx="4" cy="-3" r="1.4" fill="#efe0b8"/>',
    u3: '<path d="M-9 5H9" stroke="#8a4a22" stroke-width="4" stroke-linecap="round"/><path d="M7 3-6-7" stroke="url(#gW)" stroke-width="3" stroke-linecap="round"/><circle cx="-7" cy="-8" r="4" fill="url(#gS)"/><circle cx="-6" cy="8" r="3" fill="#6b3a1c"/><circle cx="6" cy="8" r="3" fill="#6b3a1c"/>',
    high: '<path d="M-11 9-3-7 2 1 5-4 11 9Z" fill="url(#gS)"/><path d="M-3-7-6-1-3 1 0-2Z" fill="#fff"/>', horse: '<path d="M-7-8V0Q-7 9 0 9T7 0V-8" stroke="url(#gS)" stroke-width="5" fill="none"/>',
    flag: '<path d="M-6 11V-10" stroke="#6b3a1c" stroke-width="2.5"/><path d="M-6-10 9-6-6 1Z" fill="url(#gR)"/>',
    pause: '<path fill="#efe0b8" d="M-7-8h5V8h-5zM2-8h5V8H2z"/>', play: '<path d="M-5-9 9 0-5 9Z"/>', sound: '<path fill="#efe0b8" d="M-10-4h5l6-6V10l-6-6h-5z"/><path d="M4-5q4 5 0 10M7-8q7 8 0 16" stroke="#efe0b8" stroke-width="2" fill="none"/>', quiet: '<path fill="#efe0b8" d="M-10-4h5l6-6V10l-6-6h-5z"/><path d="M4-4l7 8M11-4 4 4" stroke="#efe0b8" stroke-width="2.5"/>',
  };
  const icon = k => `<svg class="ic" viewBox="-12 -12 24 24" aria-hidden="true">${I[k]}</svg>`;
  return { TW, TH, load, ready, look, put, unit, pic, portrait, fill, icon, img, set onload(f) { onload = f; } };
})();
