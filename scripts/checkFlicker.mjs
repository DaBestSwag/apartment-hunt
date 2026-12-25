// Looks for flickering surfaces in every 3D object, open and closed: two faces of different colors lying in exactly the same place fight for the same pixels.
// Runs by itself before every deploy (wrangler.jsonc, "build"). By hand: node scripts/checkFlicker.mjs [shape] ; it stops the deploy and names the object, the place and the two colors.
import * as mod from 'node:module';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), only = process.argv[2] || '';
// the same three.js the site loads (the address is read from index.html), kept in node_modules/.three
const lib = /https:\/\/cdn\.jsdelivr\.net\/npm\/three@([\d.]+)\//.exec(readFileSync(join(ROOT, 'public/index.html'), 'utf8')), KEEP = join(ROOT, 'node_modules/.three', lib[1]);
const FILES = ['build/three.module.js', 'build/three.core.js', 'examples/jsm/utils/BufferGeometryUtils.js', 'examples/jsm/geometries/RoundedBoxGeometry.js'];
try {
  for (const f of FILES) { const to = join(KEEP, f); if (existsSync(to)) continue; const r = await fetch(lib[0] + f, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${f}: ${r.status}`); const text = await r.text(); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text); }
  writeFileSync(join(KEEP, 'package.json'), '{"type":"module"}');
} catch (e) { console.warn(`Flicker check SKIPPED: could not get three.js (${e.message}). Run "node scripts/checkFlicker.mjs" when online.`); process.exit(0); }
if (!mod.registerHooks) { console.warn('Flicker check SKIPPED: it needs Node 22.15 or newer.'); process.exit(0); }
mod.registerHooks({ resolve: (s, c, next) => (s === 'three' ? { url: pathToFileURL(join(KEEP, FILES[0])).href, shortCircuit: true } : s.startsWith('three/addons/') ? { url: pathToFileURL(join(KEEP, 'examples/jsm', s.slice(13))).href, shortCircuit: true } : next(s, c)),
  load: (u, c, next) => (/\/public\/[^/]+\.js$/.test(u) ? { format: 'module', source: readFileSync(fileURLToPath(u), 'utf8'), shortCircuit: true } : next(u, c)) });
const F = await import(pathToFileURL(join(ROOT, 'public/h3d-furniture.js')).href);

const NEAR = 0.0004, TINY = 1e-4; // closer than 0.4 mm; more than a square centimetre that can be seen
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function clip(P, Q) { // the part two flat triangles share
  let out = P; const turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]), s = Math.sign(turn(Q[0], Q[1], Q[2]));
  for (let i = 0; i < 3 && out.length; i++) { const a = Q[i], b = Q[(i + 1) % 3], from = out; out = []; for (let k = 0; k < from.length; k++) { const p = from[k], q = from[(k + 1) % from.length], u = s * turn(a, b, p), v = s * turn(a, b, q); if (u >= 0) out.push(p); if (u > 0 !== v > 0 && u !== v) { const t = u / (u - v); out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]); } } }
  return out;
}
const size = (P) => { let a = 0; for (let i = 0; i < P.length; i++) { const p = P[i], q = P[(i + 1) % P.length]; a += p[0] * q[1] - q[0] * p[1]; } return Math.abs(a) / 2; };
export function flicker(geometry) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry, p = g.attributes.position, c = g.attributes.color, T = [], by = new Map();
  for (let i = 0; i < p.count; i += 3) {
    const v = [0, 1, 2].map((k) => [p.getX(i + k), p.getY(i + k), p.getZ(i + k)]), e1 = sub(v[1], v[0]), e2 = sub(v[2], v[0]), n = cross(e1, e2), l = Math.hypot(...n); if (l < 1e-8) continue; const t = { v, e1, e2, n: n.map((q) => q / l), a: l / 2, c: [c.getX(i), c.getY(i), c.getZ(i)] }; t.d = dot(t.n, v[0]); T.push(t);
    const key = t.n.map((q) => Math.round(q * 50) + 0).join(); if (!by.has(key)) by.set(key, []); by.get(key).push(t);
  }
  const hidden = (at, n) => { // buried inside the object: nothing gets out to where you look from
    const s = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = cross(n, s), w = cross(n, u), from = at.map((q, i) => q + n[i] * 0.0008); const rays = [[1, 0, 0], [1, 0.7, 0], [1, -0.7, 0], [1, 0, 0.7], [1, 0, -0.7], [1, 1.4, 1], [1, -1.4, 1], [1, 1.4, -1], [1, -1.4, -1]];
    return rays.every(([a, b, k]) => { const D = n.map((q, i) => q * a + u[i] * b + w[i] * k); return T.some((t) => { const h = cross(D, t.e2), det = dot(t.e1, h); if (Math.abs(det) < 1e-14) return false; const f = 1 / det, q = sub(from, t.v[0]), x = f * dot(q, h); if (x < 0 || x > 1) return false; const r = cross(q, t.e1), y = f * dot(D, r); return y >= 0 && x + y <= 1 && f * dot(t.e2, r) > 1e-6; }); });
  };
  const found = new Map();
  for (const L of by.values()) { L.sort((a, b) => a.d - b.d); for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length && L[j].d - L[i].d < 0.004; j++) {
    const a = L[i], b = L[j]; if (Math.abs(a.c[0] - b.c[0]) + Math.abs(a.c[1] - b.c[1]) + Math.abs(a.c[2] - b.c[2]) < 0.05 || b.v.some((q) => Math.abs(dot(a.n, q) - a.d) > NEAR)) continue;
    const m = [0, 1, 2].reduce((x, k) => (Math.abs(a.n[k]) > Math.abs(a.n[x]) ? k : x), 0), ax = [0, 1, 2].filter((k) => k !== m), flat = (t) => t.v.map((q) => [q[ax[0]], q[ax[1]]]), P = clip(flat(a), flat(b)), s = P.length > 2 ? size(P) / Math.abs(a.n[m]) : 0; if (s < 1e-7) continue;
    const mid = [0, 1].map((k) => P.reduce((x, q) => x + q[k], 0) / P.length), at = [0, 0, 0]; at[ax[0]] = mid[0]; at[ax[1]] = mid[1]; at[m] = (a.d - a.n[ax[0]] * mid[0] - a.n[ax[1]] * mid[1]) / a.n[m];
    const hex = (q) => '#' + q.map((x) => Math.round(255 * Math.min(1, x <= 0.0031308 ? x * 12.92 : 1.055 * x ** (1 / 2.4) - 0.055)).toString(16).padStart(2, '0')).join(''), key = [hex(a.c), hex(b.c)].sort().join(' on '); if (!found.has(key)) found.set(key, []); found.get(key).push({ s, at, n: a.n });
  } }
  const out = []; for (const [key, l] of found) { if (l.reduce((x, q) => x + q.s, 0) < TINY) continue; l.sort((a, b) => b.s - a.s); let seen = 0, at = null; for (const q of l.slice(0, 60)) if (!hidden(q.at, q.n)) { seen += q.s; at ||= q; } if (seen >= TINY) out.push({ colors: key, cm2: +(seen * 1e4).toFixed(1), at: at.at.map((q) => +q.toFixed(3)), faces: at.n.map((q) => +q.toFixed(1)) }); }
  return out;
}
const t0 = Date.now(), done = new Set(), bad = []; let n = 0;
for (const [, list] of Object.entries(F.CATALOG)) for (const t of list) {
  if (only && t.s !== only) continue; if (t.s === 'person' || t.s === 'freddy') continue;
  const key = [t.s, t.w, t.d, t.h, t.c].join(); if (done.has(key)) continue; done.add(key); const how = [['', 0], ['open', 1]], d = F.drawersIn(t); if (d) how.push(['drawers out', [0, Array(d).fill(1)]], ['open, drawers out', [1, Array(d).fill(1)]]); if (/^(console|recline)sectional$/.test(t.s)) how.push(['reclined', [0, [1, 1, 1, 1]]], ['flipped, reclined', [1, [1, 1, 1, 1]]], ['half way', [0, [0.5, 0.5, 0.5, 0.5]]]); if (t.s === 'plastic') how.push(['cups', { cups: 1 }]); if (t.s === 'hoop' || t.s === 'tv') how.push(['strip', { led: F.LED }]); if (t.s === 'watertube') how.push(['cloth', { cs: '' }], ['wood box', { cs: 1 }], ['no casing', { cs: 2 }]);
  for (const [name, f] of how) { let g; try { g = F.buildShape(t.s, t.w, t.h, t.d, t.c, f); } catch (e) { bad.push(`${t.n} (${t.s})${name && ', ' + name}: does not build: ${e.message}`); continue; } n++; for (const q of flicker(g)) bad.push(`${t.n} (${t.s})${name && ', ' + name}: ${q.colors}, ${q.cm2} cm² at ${q.at.join(' ')}, facing ${q.faces.join(' ')}`); g.dispose(); }
}
console.log(`Flicker check: ${n} objects and states in ${((Date.now() - t0) / 1000).toFixed(1)} s, ${bad.length} problem${bad.length === 1 ? '' : 's'}`); if (bad.length) { console.error(bad.join('\n')); process.exit(1); }
