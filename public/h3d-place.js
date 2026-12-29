/* Puts an apartment drawn for the 3D popup (menahan3d.js, stockholm3d.js) into the 14 Harrison editor, with the editor's own walls and boxes (harrison3d.js says what a place is).
   The drawing runs once, at full height; everything taller than the cut walls is kept twice, whole for Full walls and cut for the rest. */
import * as THREE from 'three';

export const inch = (m) => m / 0.0254;
export const within = (l, x, z) => l.some((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]);
/* A built-in thing. Metres for the spot, inches for the size; r: which way it faces (0 the street, 90 +x). */
export const D = (n, s, x, z, w, d, h, c, r = 0, y = 0) => ({ n, s, x, z, w, d, h, c, r, y, b: 1 });
export const ceilings = (top) => (s, y) => (['ceillight', 'pendant', 'watertube', 'rippler'].includes(s) ? Math.round((y - (3.04 - top) / 0.0254) * 10) / 10 : y); // the catalog hangs these from 14 Harrison's ceiling

/* flat: ground that is an inch below the floor, brought level with it, because things stand at 0 there. walkOnly: what would hide the place from above. seen: the ones that then stay as a see-through sheet with Full walls on. */
export function drawPlace({ mats, M, tex, rand, G, put, wall, solids }, { build, looks, HIGH, LOW, flat = [], walkOnly = [], seen = [], more }) {
  const tiles = (a, b, m) => tex(128, m, m, (g, s) => { g.fillStyle = a; g.fillRect(0, 0, s, s); g.strokeStyle = b; g.lineWidth = 2; g.strokeRect(0, 0, s, s); });
  mats.line ||= M({ color: '#dcd8d0' }); mats.brick ||= M({ color: '#a9695c' });
  for (const [k, v] of Object.entries(looks({ tex, tiles, rand }))) mats[k] = M(typeof v === 'string' ? { color: v } : v);
  const LEVEL = new Set(flat), HIDE = new Set(walkOnly), lines = []; let part = 'main', base = 0; // lines: the walls so far, numbered the way the editor numbers them
  /* what is on or in a wall fades with it */
  const host = (x0, y0, z0, x1, y1, z1) => { const i = lines.findIndex((w) => { const [c0, c1, a, b] = w.dir === 'x' ? [z0, z1, x0, x1] : [x0, x1, z0, z1]; return c0 > w.c - w.t / 2 - 0.16 && c1 < w.c + w.t / 2 + 0.16 && a > w.a - 0.12 && b < w.b + 0.12 && y0 < w.top; }); return i < 0 ? '' : '|w' + i; };
  const box = (m, x0, y0, z0, x1, y1, z1) => {
    y0 += base; y1 += base; if (part === 'far') return; if (LEVEL.has(m)) y1 = 0;
    if (m === 'ceil') { put('ceil', m, x0, y0, z0, x1, y1, z1); return; } if (y0 >= HIGH) return;
    if (HIDE.has(m) && y1 > LOW) { put('ceil', m, x0, y0, z0, x1, y1, z1); return; }
    const on = m === 'glass' ? '' : host(x0, y0, z0, x1, y1, z1); if (!on && y1 <= LOW) put('base', m, x0, y0, z0, x1, y1, z1); else { put('full', m + on, x0, y0, z0, x1, y1, z1); if (y0 < LOW) put('low', m, x0, y0, z0, x1, Math.min(y1, LOW), z1); }
    if (!on && y1 - Math.max(y0, base) > 0.25 && y0 < 2) solids.push({ x0, y0, z0, x1, y1, z1 });
  };
  const add = (m, g) => { // any other shape
    if (part === 'far') { g.dispose(); return; } if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.computeBoundingBox(); const { min: p, max: q } = g.boundingBox, to = (k, n, o) => (G[k][n] ||= []).push(o); if (p.y >= HIGH) { g.dispose(); return; }
    if (HIDE.has(m) && q.y > LOW) { if (seen.includes(m)) { mats.see ||= Object.assign(mats[m].clone(), { transparent: true, opacity: 0.42, depthWrite: false }); to('full', 'see', g.clone().translate(0, 0.012, 0)); } to('ceil', m, g); return; } const on = host(p.x, p.y, p.z, q.x, q.y, q.z); if (!on && q.y <= LOW) { to('base', m, g); return; }
    if (p.y < LOW - 0.02) { const c = g.clone(), a = c.attributes.position; for (let i = 0; i < a.count; i++) if (a.getY(i) > LOW) a.setY(i, LOW); to('low', m, c); } to('full', m + on, g);
  };
  const bar = (m, a, b, t = 0.03, h = t) => { const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), n = d.length(); if (n < 0.001) return; add(m, new THREE.BoxGeometry(t, h, n).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize())).translate(A.x + d.x / 2, A.y + d.y / 2 + base, A.z + d.z / 2));
    const e = t / 2; if (part !== 'far' && n > 0.5 && Math.abs(d.y) < 0.05 && Math.min(Math.abs(d.x), Math.abs(d.z)) < 0.05 && a[1] + base > 0.5 && a[1] + base < 1.3) solids.push({ x0: Math.min(a[0], b[0]) - e, y0: base - 0.05, z0: Math.min(a[2], b[2]) - e, x1: Math.max(a[0], b[0]) + e, y1: a[1] + base + e, z1: Math.max(a[2], b[2]) + e }); }; // a railing stops you, not only its top bar
  const prism = (m, pts, y0, y1) => add(m, new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0 + base, 0));
  const walls = (dir, c, a, b, holes = [], { t = 0.1, mat = 'wall', cut = HIGH, from = 0 } = {}) => { if (part === 'far') return; const top = Math.min(cut, HIGH); lines.push({ dir, c, a, b, t, top }); wall(dir, c, a, b, holes.map(([p, q, y0, y1, k]) => [p, q, Math.max(y0, from), Math.min(y1, top), k]), { t, mat, bottom: from, top, low: LOW - from }); };
  build({ to: (p, y = 0) => { part = p; base = y; }, put: box, wall: walls, bar, prism, add, CUT: 99, inside: true, edit: true, leaf() {}, thing() {} }); // the doors and what is built in are real ones here
  more?.({ put, solids });
}
