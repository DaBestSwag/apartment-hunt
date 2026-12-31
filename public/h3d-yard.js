/* 14 Harrison's backyard fences, drawn from Evan's walkthrough video (0:09 to 1:15). Metres; u runs along the fence, y is up.
   right: rusty corrugated sheets behind chain-link, overgrown with dead vines. left: dented pale sheet metal with old plywood above it.
   back: weathered boards with broken tops, one missing (chain-link behind it), held up by crooked timbers.
   Only the looks: what things bump into and hang on is the plain 8 cm wall they stand in (material 'plain', never drawn). */
import * as THREE from 'three';

let seed = 41; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rnd = (a, b) => a + rand() * (b - a);

/* A picture as long as the whole fence, painted in metres with y up, so no stain or vine repeats. */
function mural(phone, a, b, y0, h, draw) {
  const L = b - a, c = document.createElement('canvas'), W = phone ? 1024 : 2048, H = W / 4, g = c.getContext('2d'); c.width = W; c.height = H;
  g.setTransform(W / L, 0, 0, -H / h, (-a * W) / L, H); g.lineCap = g.lineJoin = 'round'; draw(g, a, b, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / L, 1 / h); t.offset.set(-a / L, -y0 / h); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t;
}
const box = (g, c, x0, y0, x1, y1) => { g.fillStyle = c; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
const poly = (g, c, p) => { g.fillStyle = c; g.beginPath(); p.forEach(([x, y]) => g.lineTo(x, y)); g.fill(); };
function blot(g, rgb, k, x, y, rx, ry) { // a soft stain
  g.save(); g.translate(x, y); g.scale(rx, ry); const f = g.createRadialGradient(0, 0, 0, 0, 0, 1); f.addColorStop(0, `rgba(${rgb},${k})`); f.addColorStop(0.55, `rgba(${rgb},${k * 0.6})`); f.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = f; g.fillRect(-1, -1, 2, 2); g.restore();
}
function vine(g, x, y, len, w, c, up = 1) { // a dead stem that wanders and forks
  g.strokeStyle = c; let dir = (up * Math.PI) / 2 + rnd(-0.7, 0.7);
  for (let s = 0; s < len; s += 0.07) { dir += rnd(-0.45, 0.45) + (up * Math.PI / 2 - dir) * 0.12; const X = x + Math.cos(dir) * 0.07, Y = y + Math.sin(dir) * 0.07; g.lineWidth = w * (1 - (0.6 * s) / len); g.beginPath(); g.moveTo(x, y); g.lineTo(X, Y); g.stroke(); if (rand() < 0.13 && len > 0.35) vine(g, X, Y, len * rnd(0.2, 0.5), w * 0.6, c, up); x = X; y = Y; }
}
function links(g, a, b, h, c, w, step = 0.062) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let u = a - h; u < b + h; u += step) { g.moveTo(u, 0); g.lineTo(u + h, h); g.moveTo(u, h); g.lineTo(u + h, 0); } g.stroke(); }

function drawIron(g, a, b, h) { // the ladder side
  box(g, '#3b3835', a, 0, b, h);
  for (const [y0, y1, w0, w1] of [[0, 1.05, 0.7, 1.3], [0.9, h, 0.55, 0.85]]) for (let u = a - 0.2; u < b;) { // two rows of old sheets, none of them straight
    const w = rnd(w0, w1), t = rnd(-0.05, 0.05), rust = rand() < 0.36, l = rust ? rnd(24, 31) : rnd(43, 55); g.save(); g.transform(1, 0, t, 1, 0, 0);
    box(g, rust ? `hsl(20 24% ${l}%)` : `hsl(${rnd(208, 222)} 8% ${l}%)`, u, y0, u + w, y1);
    for (let x = u; x < u + w; x += 0.076) { box(g, 'rgba(18,16,15,.42)', x, y0, x + 0.026, y1); box(g, 'rgba(240,245,250,.2)', x + 0.036, y0, x + 0.056, y1); }
    for (let i = 0; i < 44; i++) { const x = u + rand() * w, y = rnd(y0, y1), d = rnd(0.12, 0.8), k = rnd(0.1, 0.42); g.fillStyle = `rgba(${rand() < 0.6 ? '92,54,32' : '48,38,32'},${k})`; g.fillRect(x, Math.max(y0, y - d), rnd(0.015, 0.06), Math.min(d, y - y0)); }
    box(g, 'rgba(10,8,7,.75)', u + w - 0.018, y0, u + w + 0.006, y1); g.restore(); u += w - 0.04;
  }
  for (let i = 0; i < 56; i++) blot(g, rand() < 0.55 ? '96,52,28' : '30,26,24', rnd(0.25, 0.6), rnd(a, b), rnd(0.1, h), rnd(0.12, 0.5), rnd(0.15, 0.6));
  for (let u = a; u < b; u += 0.35) blot(g, '34,30,24', 0.6, u, 0, 0.45, rnd(0.18, 0.42)); // damp along the ground
  links(g, a, b, h, 'rgba(178,180,178,.42)', 0.0055);
  for (let i = 0; i < 230; i++) vine(g, rnd(a, b), rand() < 0.55 ? rnd(0, 0.3) : rnd(0.6, 1.6), rnd(0.4, 1.7), rnd(0.006, 0.014), ['#2b2420', '#3a3029', '#1f1b19', '#544639'][i % 4]);
  for (let i = 0; i < 60; i++) vine(g, rnd(a, b), h, rnd(0.3, 1.1), rnd(0.006, 0.012), '#2b2420', -1);
  for (let i = 0; i < 420; i++) box(g, ['#6b4a2c', '#4a3626', '#8a6a3c'][i % 3], ...((x, y) => [x, y, x + rnd(0.012, 0.03), y + rnd(0.01, 0.025)])(rnd(a, b), h * (1 - rand() ** 1.8 * 0.95)));
}

const TIN = [-3.98, -6.1, -7.95, -9.4, -10.6, -11.6, -12.4, -13.05]; // where the pale sheets meet, from the house to the back
const PLY = [-3.98, -6.0, -8.0, -9.9, -11.7, -13.05];
function drawTin(g, a, b, h) { // the far side: below y = 1 the metal, above it the plywood
  PLY.slice(1).forEach((z, i) => { box(g, i ? `hsl(${rnd(8, 16)} ${rnd(7, 10)}% ${rnd(47, 52)}%)` : 'hsl(16 11% 35%)', z, 0.94, PLY[i], h); for (let k = 0; k < 40; k++) box(g, `rgba(${rand() < 0.5 ? '60,48,44' : '190,176,170'},${rnd(0.04, 0.13)})`, ...((x, y) => [x, y, x + rnd(0.02, 0.09), y + rnd(0.2, 0.9)])(rnd(z, PLY[i]), rnd(0.94, 1.8))); });
  for (let i = 0; i < 24; i++) blot(g, '52,40,36', rnd(0.15, 0.4), rnd(a, b), rand() < 0.5 ? 1.05 : rnd(1.1, h), rnd(0.2, 0.7), rnd(0.1, 0.4));
  for (let i = 0; i < 9; i++) blot(g, '40,32,29', 0.55, rnd(a, b), h, rnd(0.3, 0.8), rnd(0.06, 0.16));
  for (let i = 0; i < 55; i++) vine(g, rnd(a, b), rnd(0.95, 1.5), rnd(0.3, 1.2), rnd(0.005, 0.011), 'rgba(48,38,35,.8)', rand() < 0.8 ? 1 : -1);
  TIN.slice(1).forEach((z, i) => {
    const w = TIN[i] - z; box(g, `hsl(208 ${rnd(18, 25)}% ${rnd(77, 82) - i * 2.2}%)`, z, 0, TIN[i], 1);
    for (let k = 0; k < 3; k++) { const x = rnd(z + 0.2, TIN[i] - 0.2), y = rnd(0.35, 0.85), r = rnd(0.2, 0.45); blot(g, '96,110,126', rnd(0.2, 0.34), x, y, r, r * 0.55); blot(g, '244,249,255', rnd(0.3, 0.5), x + r * 0.2, y + r * 0.42, r, r * 0.35); } // shallow dents: a dark side and a bright one
    for (let k = 0; k < 3; k++) { const x = rnd(z, TIN[i]), y = rnd(0.2, 0.9); const t = rnd(-0.6, 0.6); for (const [c, o] of [['rgba(80,92,106,.35)', 0], ['rgba(245,250,255,.28)', 0.009]]) { g.strokeStyle = c; g.lineWidth = 0.008; g.beginPath(); g.moveTo(x, y + o); g.lineTo(x + 0.13, y + o + t * 0.13); g.lineTo(x + 0.24, y + o + t * 0.05); g.stroke(); } } // creases
    for (let k = 0; k < 60; k++) box(g, `rgba(${k % 3 ? '86,94,100' : '120,84,60'},${rnd(0.2, 0.55)})`, ...((x, y) => [x, y, x + rnd(0.006, 0.03), y + rnd(0.005, 0.02)])(rnd(z, TIN[i]), rand() ** 1.7)); // chips and spots
    for (let k = 0; k < 9; k++) blot(g, '66,64,60', rnd(0.45, 0.8), rnd(z, TIN[i]), 0, rnd(0.25, 0.7), rnd(0.12, 0.34)); // grime from the ground up
    for (let k = 0; k < 5; k++) box(g, `rgba(104,66,42,${rnd(0.12, 0.35)})`, ...((x, d) => [x, 1 - d, x + rnd(0.008, 0.025), 1])(rnd(z, TIN[i]), rnd(0.1, 0.6)));
    g.strokeStyle = 'rgba(40,46,54,.8)'; g.lineWidth = 0.02; g.beginPath(); g.moveTo(z + 0.01, 0); g.quadraticCurveTo(z + rnd(-0.02, 0.12) * Math.min(1, w), 0.5, z + 0.01, 1); g.stroke(); // the buckled edge where two sheets overlap
  });
}

const BOARDS = [[-3.92, -2.72], [-2.08, -0.95], [-0.95, 0.52], [0.52, 2.08], [2.08, 3.46]];
function drawWood(g, a, b, h) { // the back
  box(g, '#4d4138', a, 0, b, h);
  BOARDS.forEach(([u0, u1], i) => {
    box(g, `hsl(${rnd(22, 28)} ${rnd(13, 18)}% ${i > 2 ? rnd(33, 37) : rnd(43, 49)}%)`, u0, 0, u1, h);
    for (let k = 0; k < 1300; k++) { g.save(); g.translate(rnd(u0, u1), rnd(0, h)); g.rotate(rnd(-0.9, 0.9)); g.fillStyle = `rgba(${['150,128,100', '40,31,26', '112,92,72', '176,158,132'][k % 4]},${rnd(0.12, 0.4)})`; g.fillRect(-0.03, -0.006, rnd(0.03, 0.08), rnd(0.006, 0.016)); g.restore(); } // the flakes of old chipboard
    for (let k = 0; k < 12; k++) box(g, `rgba(${k % 3 ? '24,19,17' : '160,146,126'},${rnd(0.1, 0.32)})`, ...((x, y) => [x, Math.max(0, y - rnd(0.3, 1.3)), x + rnd(0.02, 0.1), y])(rnd(u0, u1), rnd(0.6, h)));
    box(g, 'rgba(15,12,11,.7)', u1 - 0.014, 0, u1, h);
  });
  for (const [x, y, rx, ry] of [[1.2, 0.8, 0.6, 0.6], [2.9, 1.3, 0.5, 0.7], [2.1, 1.9, 0.9, 0.3], [-3.4, 0.2, 0.6, 0.4], [-1.4, 1.9, 0.5, 0.3], [0, 1.4, 0.6, 0.4]]) blot(g, '16,13,12', 0.5, x, y, rx, ry); // black with rot
  for (let u = a; u < b; u += 0.3) blot(g, '26,23,19', 0.65, u, 0, 0.4, rnd(0.2, 0.55));
  g.strokeStyle = '#120f0d'; for (const [x, y] of [[3.02, 0.1], [1.75, 0.05], [-3.2, 1.5], [-1.5, 1.3]]) { let X = x, Y = y; g.lineWidth = 0.014; g.beginPath(); g.moveTo(X, Y); for (let k = 0; k < 7; k++) { X += rnd(-0.07, 0.07); Y += 0.08; g.lineTo(X, Y); } g.stroke(); } // splits
  for (let i = 0; i < 16; i++) vine(g, rnd(a, b), rnd(0, 0.8), rnd(0.4, 1.3), rnd(0.006, 0.011), '#241d19');
}

export function yardFences({ M, mats, G, phone, YARD, low, named }) {
  const Y = (y) => YARD + y, V = [-13.05, -3.98], X = [-3.94, 3.7];
  const cut = (m) => Object.assign(m, { alphaTest: 0.35, side: THREE.DoubleSide });
  const bits = (draw) => { const c = document.createElement('canvas'); c.width = c.height = phone ? 256 : 512; const g = c.getContext('2d'); g.setTransform(c.width, 0, 0, -c.width, 0, c.width); g.lineCap = 'round'; draw(g); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t; };
  Object.assign(mats, {
    plain: M({ visible: false }),
    yiron: M({ map: mural(phone, ...V, YARD, 2.35, drawIron) }), ytin: M({ map: mural(phone, ...V, YARD, 2.15, drawTin) }), ywood: M({ map: mural(phone, ...X, YARD, 2.3, drawWood) }),
    ytimber: M({ color: '#857259' }), ydark: M({ color: '#453a35' }), ydark2: M({ color: '#54483f' }), ypipe: M({ color: '#6f5a49' }), yrail: M({ color: '#8f9496' }),
    ylink: cut(M({ map: bits((g) => links(g, 0, 1, 1, '#a3a6a5', 0.012, 1 / 14)) })),
    yvine: cut(M({ map: mural(phone, ...V, YARD + 2.0, 0.62, (g, a, b) => { // dead stems over the top rail: thick clumps, thin stretches
      for (let i = 0; i < 520; i++) { const u = rnd(a, b), k = 0.45 + 0.55 * Math.sin(u * 2.3) * Math.sin(u * 0.9 + 1); if (rand() > k + 0.25) continue; const up = rand() < 0.6 ? 1 : -1; vine(g, u, up > 0 ? rnd(0.12, 0.26) : rnd(0.28, 0.36), rnd(0.12, up > 0 ? 0.3 : 0.26), rnd(0.008, 0.013), ['#2f2621', '#43362c', '#574634'][i % 3], up); }
      for (let i = 0; i < 520; i++) { const u = rnd(a, b), k = Math.sin(u * 2.3) * Math.sin(u * 0.9 + 1); if (rand() > k + 0.45) continue; box(g, ['#5d4128', '#6f5232', '#4a3524'][i % 3], ...((y) => [u, y, u + rnd(0.012, 0.03), y + rnd(0.01, 0.022)])(0.27 + rnd(-1, 1) * rand() * 0.2)); } }) })),
  });
  /* A flat piece with any outline, standing at c across the fence. In the overview everything is cut at the same height. */
  const pieces = []; // every piece, for the tarps that hang over them (h3d-walltarp.js)
  function plate(dir, m, c, t, p) {
    const id = named(dir, c); pieces.push({ dir, m, c, t, p });
    for (const g of ['low', 'full']) {
      if (g === 'low' && Math.min(...p.map((q) => q[1])) >= low) continue;
      const s = new THREE.Shape(p.map(([u, y]) => new THREE.Vector2(u, Y(g === 'low' ? Math.min(y, low) : y)))), b = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 1 }).translate(0, 0, -t / 2);
      if (dir === 'z') b.rotateY(-Math.PI / 2).translate(c, 0, 0); else b.translate(0, 0, c);
      (G[g][g === 'full' ? `${m}|${id}` : m] ||= []).push(b);
    }
  }
  const bar = (dir, m, c, u0, y0, u1, y1, w, t = 0.03) => { const l = Math.hypot(u1 - u0, y1 - y0), a = ((y0 - y1) / l) * (w / 2), b = ((u1 - u0) / l) * (w / 2); plate(dir, m, c, t, [[u0 + a, y0 + b], [u0 - a, y0 - b], [u1 - a, y1 - b], [u1 + a, y1 + b]]); }; // a plank or post from one point to another
  const pipe = (dir, m, c, u0, y0, u1, y1, r) => { const n = Math.hypot(u1 - u0, y1 - y0) / r, a = (y1 - y0) / n, b = (u1 - u0) / n; pieces.push({ dir, m, c, t: 2 * r, p: [[u0 + a, y0 - b], [u1 + a, y1 - b], [u1 - a, y1 + b], [u0 - a, y0 + b]] }); for (const g of ['low', 'full']) { let k = 1; if (g === 'low') { if (Math.min(y0, y1) >= low) continue; if (y1 > low) k = (low - y0) / (y1 - y0); } const a = new THREE.Vector3(u0, Y(y0), 0), b = new THREE.Vector3(u0 + (u1 - u0) * k, Y(y0 + (y1 - y0) * k), 0), d = b.clone().sub(a), q = new THREE.CylinderGeometry(r, r, d.length(), 9).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, 0); if (dir === 'z') q.rotateY(-Math.PI / 2).translate(c, 0, 0); else q.translate(0, 0, c); (G[g][g === 'full' ? `${m}|${named(dir, c)}` : m] ||= []).push(q); } };
  const torn = (u0, u1, y, deep, step = 0.09) => { const l = []; for (let u = u1; u > u0; u -= rnd(0.6, 1.3) * step) l.push([u, y - rand() ** 2 * deep]); l.push([u0, y - rand() * deep]); return l; }; // a broken top edge, right to left

  // right: the sheets end at slightly different heights under the top rail
  for (let u = V[0]; u < V[1];) { const w = Math.min(rnd(0.6, 0.95), V[1] - u), h = rnd(2.12, 2.26); plate('z', 'yiron', 3.682, 0.02, [[u, 0], [u + w, 0], [u + w, h + rnd(-0.03, 0.03)], [u, h]]); u += w; }
  for (const [u, t] of [[-12.95, 0.03], [-11.1, -0.05], [-9.0, 0.06], [-6.9, -0.03], [-5.0, 0.04], [-4.05, 0]]) pipe('z', 'ypipe', 3.645, u, 0, u + t, 2.26, 0.026);
  pipe('z', 'yrail', 3.645, V[0], 2.25, V[1], 2.29, 0.024); pipe('z', 'ypipe', 3.645, V[0], 0.62, -9.6, 0.5, 0.012);
  plate('z', 'yvine', 3.628, 0.004, [[V[0], 2.01], [V[1], 2.01], [V[1], 2.6], [V[0], 2.6]]);

  // left: buckled metal sheets, a rail, and plywood that doesn't reach down to them
  TIN.slice(1).forEach((z, i) => { const h = 0.96 - i * 0.018, w = TIN[i] - z, k = rnd(0.02, 0.05); plate('z', 'ytin', -3.866 - (i % 2) * 0.008, 0.008, [[z - 0.05, 0], [TIN[i], 0], [TIN[i], h - rnd(0, 0.05)], [z + w * 0.6, h - k], [z + w * 0.3, h], [z - 0.05, h - rnd(0.01, 0.07)]]); });
  pipe('z', 'yrail', -3.875, V[0], 0.95, V[1], 1.02, 0.02);
  PLY.slice(1).forEach((z, i) => { const b = [0.94, 0.97, 1.05, 1.12, 1.09][i], h = [2.1, 2.08, 2.12, 2.05, 1.98][i]; plate('z', 'ytin', -3.915, 0.014, [[z, b + rnd(-0.03, 0.03)], [PLY[i], b], [PLY[i], h], [z + 0.5, h - 0.02], [z, h - rnd(0, 0.06)]]); if (i < 4) bar('z', 'ydark', -3.896, z, 0.1, z + rnd(-0.05, 0.05), h + 0.02, 0.13, 0.022); });
  bar('z', 'ydark', -3.9, -7.9, 1.0, -4, 1.1, 0.12, 0.012); bar('z', 'ydark', -3.9, -11.2, 1.0, -9.2, 1.03, 0.05, 0.012); // rotten boards along the gap
  for (const [u, t, h] of [[-5.2, 0.02, 0.5], [-8.7, -0.04, 0.6], [-10.2, 0.05, 1.25], [-11.9, 0.16, 1.05]]) bar('z', 'ydark', -3.854, u, 0, u + t, h, 0.03, 0.01); // stakes that keep the sheets up

  // back
  plate('x', 'ywood', -13.02, 0.016, [[-3.92, 0], [-2.72, 0], ...torn(-3.92, -2.72, 2.14, 0.12)]);
  plate('x', 'ywood', -13.02, 0.016, [[-2.72, 0], [-2.08, 0], ...torn(-2.72, -2.08, 0.92, 0.2)]); // what is left of the missing board
  plate('x', 'ylink', -13.03, 0.002, [[-2.8, 0.7], [-2, 0.7], [-2, 1.9], [-2.8, 1.9]]);
  plate('x', 'ywood', -13.024, 0.016, [[-2.08, 0], [-0.95, 0], ...torn(-2.08, -0.95, 2.02, 0.13)]);
  plate('x', 'ywood', -13.016, 0.016, [[-0.95, 0], [0.52, 0], [0.52, 1.72], ...torn(-0.6, 0.4, 1.64, 0.32), [-0.95, 1.9]]);
  plate('x', 'ywood', -13.022, 0.016, [[0.52, 0], [2.08, 0], [2.08, 1.93], ...torn(0.7, 1.9, 1.88, 0.2), [0.52, 1.6]]);
  plate('x', 'ywood', -13.018, 0.016, [[2.08, 0], [3.46, 0], [3.46, 2.0], ...torn(2.08, 3.3, 2.05, 0.1)]);
  plate('x', 'ylink', -13.03, 0.002, [[3.44, 0], [3.7, 0], [3.7, 1.95], [3.44, 1.95]]);
  bar('x', 'ytimber', -12.998, -3.9, 1.8, 0.55, 1.71, 0.085); bar('x', 'ydark', -12.998, 0.45, 1.86, 3.6, 1.9, 0.1); bar('x', 'ydark', -12.998, 0.55, 0.52, 3.55, 0.57, 0.08); bar('x', 'ytimber', -12.998, -3.9, 0.55, -2.1, 0.49, 0.08);
  for (const [u0, u1, h] of [[-3.82, -3.88, 2.36], [-1.66, -1.61, 2.2], [0.5, 0.53, 2.12], [3.44, 3.56, 2.32]]) bar('x', 'ytimber', -12.972, u0, 0, u1, h, 0.09, 0.024);
  bar('x', 'ydark', -12.972, -3.58, 0, -3.76, 2.1, 0.08, 0.024); bar('x', 'ytimber', -12.975, 3.36, 0.55, 3.12, 1.4, 0.05, 0.02); // props leaning on it
  return pieces;
}
