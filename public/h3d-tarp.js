// Tarps over the backyard: a clear sheet that hangs over whatever stands under it, and a first guess at which ones you need.
import * as THREE from 'three';
import { INCH, footprint } from './h3d-furniture.js';

const words = (s) => new Set(s.split(' '));
const NEVER = words('tarp person freddy shed lights'), // never holds a tarp up
  BARE = words('hoop screen umbrella hammock plant tree planterbox bin wheelie hottub kiddiepool torch rug roundrug curtains blinds sconce globe ceillight pendant watertube sportsball hosereel windowac'); // fine in the rain, or not something you throw a tarp over
export const TARP = { n: 'Clear tarp', s: 'tarp', c: '#dcecf5', t: 70 };
const turn = (o, u, v) => { const a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [o.x + u * c + v * s, o.z - u * s + v * c]; };
const local = (o, x, z) => { const a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), u = x - o.x, v = z - o.z; return [u * c - v * s, u * s + v * c]; };
const around = (o) => { const P = footprint(o).flatMap(([a, b, c, d]) => [turn(o, a, b), turn(o, c, b), turn(o, c, d), turn(o, a, d)]), X = P.map((p) => p[0]), Z = P.map((p) => p[1]); return [Math.min(...X), Math.min(...Z), Math.max(...X), Math.max(...Z)]; };
const area = (r) => (r[2] - r[0]) * (r[3] - r[1]), join = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])], shared = (a, b) => Math.max(0, Math.min(a[2], b[2]) - Math.max(a[0], b[0])) * Math.max(0, Math.min(a[3], b[3]) - Math.max(a[1], b[1])), apartBy = (a, b) => Math.max(a[0] - b[2], b[0] - a[2], a[1] - b[3], b[1] - a[3]);

/* Which tarps? One for each cluster of things that stand close together, up to the biggest size that is easy to handle (about 16 x 20 ft). yard: [x0, z0, x1, z1]; list: what stands there */
export function guessTarps(list, yard) {
  const BIG = [4.9, 6.1], GAP = 0.55, hoops = list.filter((o) => o.s === 'hoop').map(around), top = (o) => (o.y + o.h) * INCH;
  let sets = list.filter((o) => !NEVER.has(o.s) && !BARE.has(o.s) && !o.dr && !o.di).map((o) => ({ r: around(o), h: top(o), own: area(around(o)) }));
  const fits = (r) => { const a = r[2] - r[0], b = r[3] - r[1]; return Math.min(a, b) <= BIG[0] && Math.max(a, b) <= BIG[1]; };
  for (;;) { // join the pair that wastes the least cloth, until nothing close by is left to join
    let best = null;
    for (let i = 0; i < sets.length; i++) for (let j = i + 1; j < sets.length; j++) {
      const a = sets[i], b = sets[j], gap = apartBy(a.r, b.r); if (gap > GAP) continue; const r = join(a.r, b.r), over = shared(a.r, b.r) / Math.min(area(a.r), area(b.r));
      if (!fits(r) || (over < 0.5 && hoops.some((q) => shared(q, r) > shared(q, a.r) + shared(q, b.r) + 0.05))) continue;
      const waste = area(r) - area(a.r) - area(b.r) + shared(a.r, b.r); if (over < 0.35 && waste > 0.4 * area(r)) continue; const cost = waste - over * 4; if (!best || cost < best.cost) best = { i, j, r, cost };
    }
    if (!best) break; const { i, j, r } = best, a = sets[i], b = sets[j]; sets = sets.filter((q) => q !== a && q !== b); sets.push({ r, h: Math.max(a.h, b.h), own: a.own + b.own });
  }
  const out = (n) => Math.ceil((n / INCH) / 6) * 6; // whole half feet
  return sets.filter((q) => q.own > 0.12).map(({ r, h }) => {
    const [x0, z0, x1, z1] = [r[0] - 0.28, r[1] - 0.28, r[2] + 0.28, r[3] + 0.28].map((v, i) => (i < 2 ? Math.max(v, yard[i] + 0.02) : Math.min(v, yard[i] - 0.02))), w = Math.min(out(x1 - x0), Math.floor((yard[2] - yard[0] - 0.04) / INCH)), d = Math.min(out(z1 - z0), Math.floor((yard[3] - yard[1] - 0.04) / INCH)), hold = (v, half, a, b) => Math.min(Math.max(v, a + half), b - half);
    return { ...TARP, w, d, h: Math.min(120, Math.round(h / INCH + 1)), x: hold((x0 + x1) / 2, (w * INCH) / 2, yard[0] + 0.01, yard[2] - 0.01), z: hold((z0 + z1) / 2, (d * INCH) / 2, yard[1] + 0.01, yard[3] - 0.01), y: 0, r: 0 };
  }).sort((a, b) => b.w * b.d - a.w * a.d);
}

export function makeTarps({ items, things, seen, base, phone }) {
  const sheet = (o) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshPhongMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, specular: '#ffffff', shininess: 70 })); m.renderOrder = 4; m.castShadow = m.receiveShadow = false; m.sig = ''; m.free = () => { m.geometry.dispose(); m.material.dispose(); }; tone(m, o); return m; };
  const tone = (m, o) => { m.material.color.set(o.c); m.material.opacity = 1 - o.t / 100; };
  function under(id, o) { const R = Math.hypot(o.w, o.d) * INCH * 0.5, l = []; for (const [k, p] of Object.entries(items())) if (k !== id && !NEVER.has(p.s) && p.s !== 'hoop' && p.s !== 'screen' && p.s !== 'umbrella' && !p.dr && !p.di && seen(k) && base(p) === base(o) && Math.hypot(p.x - o.x, p.z - o.z) < R + Math.hypot(p.w, p.d) * INCH * 0.5) l.push(p); return l; }
  function drape(m, o, l) {
    const W = o.w * INCH, D = o.d * INCH, step = Math.max(Math.max(W, D) / (phone ? 40 : 64), 0.04), nx = Math.max(6, Math.round(W / step)), nz = Math.max(6, Math.round(D / step)), dx = W / nx, dz = D / nz, N = (nx + 1) * (nz + 1), top = new Float32Array(N), y = new Float32Array(N), at = (i, j) => j * (nx + 1) + i, edge = (i, j) => !i || !j || i === nx || j === nz;
    const solid = l.map((p) => ({ p, F: footprint(p), h: (p.y + p.h * (p.s === 'cooler' && p.f ? 1.8 : 1)) * INCH + 0.02 })) /* an open lid stands up */; let tall = 0; const g = Math.max(dx, dz) * 0.75;
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const [x, z] = turn(o, i * dx - W / 2, j * dz - D / 2); let h = 0.012; for (const q of solid) if (q.h > h) { const [u, v] = local(q.p, x, z); if (q.F.some(([a, b, c, d]) => u > a - g && u < c + g && v > b - g && v < d + g)) h = q.h; } top[at(i, j)] = h; tall = Math.max(tall, h); }
    if (o.h * INCH > tall + 0.09) for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) if (Math.hypot((i - nx / 2) * dx, (j - nz / 2) * dz) < Math.min(0.2, W / 6, D / 6)) top[at(i, j)] = o.h * INCH; // taller than what is under it: held up in the middle, like a tent
    y.set(top); const S = 2.6, sx = S * dx, sz = S * dz, sd = S * Math.hypot(dx, dz); // it falls steeply off the sides...
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const k = at(i, j); let h = y[k]; if (i) h = Math.max(h, y[k - 1] - sx); if (j) { h = Math.max(h, y[k - nx - 1] - sz); if (i) h = Math.max(h, y[k - nx - 2] - sd); if (i < nx) h = Math.max(h, y[k - nx] - sd); } y[k] = h; }
    for (let j = nz; j >= 0; j--) for (let i = nx; i >= 0; i--) { const k = at(i, j); let h = y[k]; if (i < nx) h = Math.max(h, y[k + 1] - sx); if (j < nz) { h = Math.max(h, y[k + nx + 1] - sz); if (i < nx) h = Math.max(h, y[k + nx + 2] - sd); if (i) h = Math.max(h, y[k + nx] - sd); } y[k] = h; }
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) if (edge(i, j)) y[at(i, j)] = top[at(i, j)]; // ...is tied down along its edge...
    for (let n = 0; n < 46; n++) for (let j = 1; j < nz; j++) for (let i = 1; i < nx; i++) { const k = at(i, j); y[k] = Math.max(top[k], (y[k - 1] + y[k + 1] + y[k - nx - 1] + y[k + nx + 1]) / 4 - 0.0008); } // ...and pulls almost flat between the high points
    m.goal = y; m.grid = { W, D, nx, nz, dx, dz }; if (m.now?.length !== N || !m.shown) { m.now = y.slice(); lay(m); } // a new sheet, or a new size: there at once
  }
  function lay(m) { // the cloth as it hangs right now
    const y = m.now, { W, D, nx, nz, dx, dz } = m.grid, N = y.length, at = (i, j) => j * (nx + 1) + i, edge = (i, j) => !i || !j || i === nx || j === nz, pos = new Float32Array(N * 3), col = new Float32Array(N * 4), idx = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const k = at(i, j), x = i * dx - W / 2, z = j * dz - D / 2, e = edge(i, j), hem = Math.min(i, j, nx - i, nz - j) < 1, wave = e ? 0 : 0.007 * (1 + Math.sin(x * 9 + Math.sin(z * 5) * 2)) * (1 + Math.sin(z * 8 + Math.sin(x * 6) * 2)) * 0.5;
      const slope = e ? 1 : Math.min(1, Math.hypot((y[k + 1] - y[k - 1]) / (2 * dx), (y[k + nx + 1] - y[k - nx - 1]) / (2 * dz)) / 1.6); pos.set([x, y[k] + wave, z], k * 3); const a = hem ? 2.2 : 0.62 + slope * 0.75; col.set([1, 1, 1, a], k * 4); // folds and the hem are thicker, so they show more
      if (i < nx && j < nz) idx.push(k, k + nx + 1, k + 1, k + 1, k + nx + 1, k + nx + 2);
    }
    m.geometry.dispose(); const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(pos, 3)); G.setAttribute('color', new THREE.BufferAttribute(col, 4)); G.setIndex(idx); G.computeVertexNormals(); m.geometry = G; m.shown = true;
  }
  let was = 0;
  function step(now) { // true while some cloth is still settling. Moved or resized, it is worked out again a few times a second and eases into its new folds in between
    let busy = false; const dt = Math.min(60, now - was); was = now;
    for (const [id, o] of Object.entries(items())) {
      const m = o.s === 'tarp' && !o.m && things.get(id)?.cloth; if (!m || !seen(id)) continue; const l = under(id, o), sig = [o.x, o.z, o.r, o.w, o.d, o.h, ...l.flatMap((p) => [p.s, p.x, p.z, p.r, p.w, p.d, p.h, p.y, p.f])].join();
      if (sig !== m.sig) { if (m.shown && now - m.at < 70) busy = true; else { m.sig = sig; m.at = now; drape(m, o, l); } }
      if (m.goal) { const k = 1 - Math.exp(-dt / 75); let far = 0; for (let i = 0; i < m.goal.length; i++) { const d = m.goal[i] - m.now[i]; if (Math.abs(d) > far) far = Math.abs(d); m.now[i] += d * k; } if (far > 0.002) busy = true; else { m.now.set(m.goal); m.goal = null; } if (far > 0) lay(m); }
    } return busy;
  }
  return { sheet, tone, step, under };
}
