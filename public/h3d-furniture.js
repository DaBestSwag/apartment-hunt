// Furniture for the 3D tab: every object is a few simple solids merged into one mesh, so a full apartment stays light on a phone.
// Local axes (metres): x = side to side, z = front (+) to back (-), y = up from 0. Sizes in the catalog are inches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { OUTFITS, TOPS, BOTTOMS, HATS, HAIR, HAIRS, wearing, putOn, wear } from './h3d-outfits.js';
export { OUTFITS, TOPS, BOTTOMS, HATS, HAIR, HAIRS, wearing, putOn };
import { RECLINES, drawRecliner, floorOf, placesOn } from './h3d-recliner.js';
import * as MORE from './h3d-objects.js'; // bathroom, cleaning, tech, fitness, pets and other small things

export const INCH = 0.0254;
const col = new THREE.Color();
const shade = (c, k) => '#' + col.set(c).multiplyScalar(k).getHexString();
const tint = (c, k) => '#' + col.set(c).lerp(new THREE.Color('#fff'), k).getHexString();
export const LED = '#2f8bff'; // the strip round the hoop's backboard, until another color is picked
const WOOD = '#9a6b3f', DARK = '#2b2b2e', METAL = '#8d9299', WHITE = '#f3f1ec', LINEN = '#f4f1ea';

/* Two pieces of different colors with a face in exactly the same place flicker. The one added later is the detail, so that face moves half a millimetre out. */
function settle(parts) {
  const S = 0.0006, B = parts.map((g) => { g.computeBoundingBox(); const { min: a, max: b } = g.boundingBox, c = g.attributes.color.array; g.boundingBox = null; return { a: a.toArray(), b: b.toArray(), c: [c[0], c[1], c[2]] }; });
  for (let i = 1; i < parts.length; i++) for (let k = 0; k < 3; k++) for (const s of [1, -1]) {
    const me = B[i], side = s > 0 ? 'b' : 'a', u = (k + 1) % 3, v = (k + 2) % 3, was = me[side][k], next = []; let to = was;
    for (let j = 0; j < i; j++) { const o = B[j]; if (Math.abs(o[side][k] - was) < 0.02 && Math.min(me.b[u], o.b[u]) - Math.max(me.a[u], o.a[u]) > 0.0003 && Math.min(me.b[v], o.b[v]) - Math.max(me.a[v], o.a[v]) > 0.0003 && Math.abs(o.c[0] - me.c[0]) + Math.abs(o.c[1] - me.c[1]) + Math.abs(o.c[2] - me.c[2]) > 0.02) next.push(o[side][k]); }
    for (let n = 0; n < 8 && next.some((q) => Math.abs(q - to) < S * 0.8); n++) to += s * S;
    if (to !== was) { const P = parts[i].attributes.position; for (let n = 0; n < P.count; n++) if (Math.abs(P.getComponent(n, k) - was) < 1e-5) P.setComponent(n, k, to); me[side][k] = to; }
  }
}
function painter() {
  const parts = [], tags = []; let tag = '';
  const add = (g, c) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
    col.set(c);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g); tags.push(tag);
  };
  const p = {
    part: (n = '') => { tag = n; }, rig: (r) => { p.bones = r; }, tags, parts, // for the ones that hold things: which piece comes next, and where its joints are
    raw: add, // a ready-made geometry in this item's space
    // box by its middle (x, z), bottom y, and size
    box: (x, y, z, w, h, d, c) => { if (w > 0 && h > 0 && d > 0) add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c); },
    soft: (x, y, z, w, h, d, c, r = 0.05) => { if (w > 0 && h > 0 && d > 0) add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y + h / 2, z), c); },
    cyl: (x, y, z, r, h, c, r2 = r, seg = 18) => add(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y + h / 2, z), c),
    ball: (x, y, z, r, c, sy = 1) => add(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), c),
    legs: (w, d, h, t, c, ix = 0.03) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(sx * (w / 2 - t / 2 - ix), 0, sz * (d / 2 - t / 2 - ix), t, h, t, c); },
    done: () => { if (!parts.length) add(new THREE.BoxGeometry(0.002, 0.002, 0.002), '#888888'); /* so thin that nothing was drawn */ if (!p.bones) settle(parts); const g = mergeGeometries(parts); parts.forEach((x) => x.dispose()); return g; },
  };
  return p;
}
const clampTo = (v, m) => Math.max(-m, Math.min(m, v));
const seeded = (n) => () => { n = (n * 16807) % 2147483647; return n / 2147483647; }; // the same scatter every time
const ledOf = (c) => { const k = new THREE.Color(c || LED); return k.multiplyScalar(1.9 / Math.max(0.3, k.r, k.g, k.b)); }; // brighter than white: it glows
function garment(p, w, h, d, c, how) { // a top on a hanger, on a wall hook (how.rod: on a closet rod): body and sleeves cut from one outline
  const cut = (pts, t, k) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * w, y * h))), b = Math.min(0.012, t * 0.2); p.raw(new THREE.ExtrudeGeometry(s, { depth: t - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 2, curveSegments: 1 }).translate(0, 0, b - t / 2), k); };
  cut([[-0.29, 0.02], [0.29, 0.02], [0.3, 0.62], [0.35, 0.82], [0.12, 0.92], [-0.12, 0.92], [-0.35, 0.82], [-0.3, 0.62]], d * 0.7, c);
  for (const s of [-1, 1]) { const q = [[0.34, 0.83], [0.29, 0.62], [0.36, 0.12], [0.47, 0.13], [0.44, 0.66]].map(([x, y]) => [x * s, y]); cut(s > 0 ? q : q.reverse(), d * 0.55, shade(c, 0.92)); }
  if (how?.rod) { p.box(0, h * 0.92, 0, 0.007, 0.06, 0.007, METAL); return; } p.box(0, h * 0.92, 0, 0.008, h * 0.06, 0.008, METAL); p.box(0, h * 0.965, -d / 4, 0.03, h * 0.035, d / 2, DARK);
}
function foosTop(p, w, h, d, c, t, bare) { // the foosball box: field, men on eight rods, handles sticking out on both long sides
  const b = d * (d / w > 0.875 ? 0.568 : 0.62), y0 = h - t, k = 0.022, red = '#d2342f', blue = '#2f62c4', rows = [[1, red], [2, red], [3, blue], [5, red], [5, blue], [3, red], [2, blue], [1, blue]];
  p.box(0, y0, 0, w - 0.02, t * 0.25, b - 0.02, shade(c, 0.8)); p.box(0, y0 + t * 0.25, 0, w - k * 2, 0.004, b - k * 2, '#2f8f55'); p.box(0, y0 + t * 0.25 + 0.004, 0, 0.008, 0.001, b - k * 2, '#f4f6f8');
  for (const s of [-1, 1]) { p.box(0, y0, s * (b / 2 - k / 2), w, t, k, c); p.box(s * (w / 2 - k / 2), y0, 0, k, t, b, c); p.box(s * (w / 2 - k - 0.004), y0 + t * 0.27, 0, 0.006, t * 0.36, b * 0.3, '#141416'); }
  if (!bare) rows.forEach(([n, col], i) => { const x = ((i + 0.5) / 8 - 0.5) * (w - k * 2), y = h - t * 0.24, s = col === red ? 1 : -1, L = d - 0.06; p.raw(new THREE.CylinderGeometry(0.0065, 0.0065, L, 8).rotateX(Math.PI / 2).translate(x, y, 0), METAL); p.raw(new THREE.CylinderGeometry(0.016, 0.016, 0.1, 10).rotateX(Math.PI / 2).translate(x, y, s * (d / 2 - 0.05)), '#17181a'); for (let j = 0; j < n; j++) { const z = ((j + 0.5) / n - 0.5) * (b - 0.08) * (n > 1 ? 1 : 0); p.box(x, y - t * 0.42, z, 0.016, t * 0.5, 0.022, col); p.ball(x, y + t * 0.12, z, 0.012, '#e8c39e'); } });
}
/* The same table in play (h3d-doing.js): the field, and each rod on its own, lying along z around its middle. */
export const hoopNet = (o) => { const w = o.w * INCH, R = Math.min(0.2286, w * 0.22); return { R, y: o.h * INCH * 0.8, z: o.d * INCH * 0.02 + 0.17 + R, long: 0.4 }; }; // the rim's middle, and how far the net hangs under it (h3d-net.js moves it)
export function foosPlan(o) { const w = o.w * INCH, h = o.h * INCH, d = o.d * INCH, t = o.s === 'multigame' ? 0.152 : Math.min(0.24, h * 0.3), b = d * (o.s === 'multigame' || d / w > 0.875 ? 0.568 : 0.62), k = 0.022; return { w, d, b, x: w / 2 - k, z: b / 2 - k, y: h - t * 0.75 + 0.004, goal: b * 0.15, rods: [[1, 1], [2, 1], [3, -1], [5, 1], [5, -1], [3, 1], [2, -1], [1, -1]].map(([n, s], i) => ({ n, s, x: ((i + 0.5) / 8 - 0.5) * (w - k * 2), y: h - t * 0.24, grip: s * (d / 2 - 0.05), men: Array.from({ length: n }, (_, j) => ((j + 0.5) / n - 0.5) * (b - 0.08) * (n > 1 ? 1 : 0)), room: n > 1 ? Math.min(0.06, (b - 0.08) / n / 2) : b * 0.2 })) }; }
/* The multi game table set to pool: where the felt, cushions, pockets and the 16 balls are (the first is the white one), in metres from its middle. */
export function poolPlan(o) {
  const w = o.w * INCH, b = o.d * INCH * 0.568, rail = Math.min(0.05, b * 0.12), rh = 0.028, r = Math.min(0.019, b * 0.034), X = w / 2 - rail, Z = b / 2 - rail, rack = [{ x: -X * 0.5, z: 0 }]; for (let i = 0; i < 5; i++) for (let j = 0; j <= i; j++) rack.push({ x: X * 0.34 + i * r * 1.76, z: (j - i / 2) * r * 2.03 });
  return { w, b, rail, rh, r, X, Z, y: o.h * INCH - rh, rack, pockets: [-1, 0, 1].flatMap((x) => [-1, 1].map((z) => ({ x: x * (X + r * 0.2), z: z * (Z + (x ? r * 0.2 : r * 0.65)), r: x ? r * 2.1 : r * 1.95 }))) };
}
const POOLED = ['#f6f4ea', '#e8b923', '#1f4fa8', '#c4302b', '#5a2d82', '#e2711d', '#1c7a43', '#7d1f2b', '#141414'];
function poolBall(p, n, r, x = 0, y = 0, z = 0) { p.raw(new THREE.SphereGeometry(r, 16, 12).translate(x, y, z), n > 8 ? POOLED[0] : POOLED[n]); if (n > 8) p.raw(new THREE.SphereGeometry(r * 1.012, 16, 6, 0, Math.PI * 2, Math.PI * 0.32, Math.PI * 0.36).translate(x, y, z), POOLED[n - 8]); }
function poolTop(p, w, h, d, c, bare) { // pool on top, the other games put away on the shelf under it
  const P = poolPlan({ w: w / INCH, h: h / INCH, d: d / INCH }), { b, rail, rh, r, X, Z, y } = P, ft = '#1f7a4c', t = 0.12; p.legs(w * 0.88, b * 0.94, h - t, 0.06, shade(c, 0.8), 0); p.box(0, h - t, 0, w - 0.01, t - rh - 0.006, b - 0.01, shade(c, 0.9)); p.box(0, y - 0.006, 0, X * 2 + 0.01, 0.006, Z * 2 + 0.01, ft);
  const gap = r * 2.2; for (const s of [-1, 1]) { p.box(s * (w / 2 - rail * 0.32), y - 0.008, 0, rail * 0.64, rh + 0.008, b, c); p.box(0, y - 0.008, s * (b / 2 - rail * 0.32), w - rail * 1.28, rh + 0.008, rail * 0.64, c); p.box(s * (X + rail * 0.18), y, 0, rail * 0.36, rh * 0.86, Z * 2 - gap * 1.5, shade(ft, 0.82)); for (const x of [-1, 1]) p.box(x * (X / 2), y, s * (Z + rail * 0.18), X - gap * 1.6, rh * 0.86, rail * 0.36, shade(ft, 0.82)); }
  for (const q of P.pockets) { const a = Math.sign(q.x), e = Math.sign(q.z); p.cyl(q.x, y + 0.0004, q.z, r * 1.5, 0.0016, '#0d0d0f'); p.cyl(a * (X + r), y + 0.0004, e * (Z + r * (a ? 1 : 1.25)), r * (a ? 1.45 : 1.25), rh + 0.0014, '#0d0d0f'); } // the hole in the felt, and the bite out of the rail behind it
  const k = 0.17; p.box(0, k, 0, w * 0.86, 0.018, b * 0.9, shade(c, 0.85)); p.box(0, k + 0.018, 0, w * 0.78, 0.13, b * 0.8, c); p.box(0, k + 0.148, 0, w * 0.76, 0.008, b * 0.77, '#2f8f55'); p.box(0, k + 0.156, 0, w * 0.78, 0.022, b * 0.8, '#2c4f8f'); p.box(0, k + 0.178, 0, w * 0.78, 0.022, b * 0.8, '#e9e4d6');
  if (bare) return; P.rack.forEach((q, n) => poolBall(p, n, r, q.x, y + r, q.z)); p.raw(new THREE.CylinderGeometry(0.0045, 0.0105, w * 0.86, 8).rotateZ(Math.PI / 2 + 0.008).translate(0, h + 0.012, b / 2 - rail * 0.32), '#d9b27a');
}
function foosRod(p, w, h, d, i, s) { const { rods } = foosPlan({ s, w: w / INCH, h: h / INCH, d: d / INCH }), r = rods[i], t = s === 'multigame' ? 0.152 : Math.min(0.24, h * 0.3), col = r.s > 0 ? '#d2342f' : '#2f62c4'; p.raw(new THREE.CylinderGeometry(0.0065, 0.0065, d - 0.06, 8).rotateX(Math.PI / 2), METAL); p.raw(new THREE.CylinderGeometry(0.016, 0.016, 0.1, 10).rotateX(Math.PI / 2).translate(0, 0, r.grip), '#17181a'); for (const z of r.men) { p.box(0, -t * 0.42, z, 0.016, t * 0.5, 0.022, col); p.ball(0, t * 0.12, z, 0.012, '#e8c39e'); } }
function shutTable(p, w, h, d, c, z, x = 0) { // one plastic table folded in half, standing on its long edge: two moulded halves, hinges on top, a carry handle on the front
  const t = d * 0.44; for (const s of [-1, 1]) { p.soft(x, 0, z + s * (d / 2 - t / 2), w, h - 0.008, t, c, Math.min(0.012, t * 0.4)); p.box(x, h * 0.07, z + s * (d / 2 - 0.0004), w * 0.88, h * 0.8, 0.0012, shade(c, 0.9)); p.cyl(x + s * w * 0.32, h - 0.014, z, 0.008, 0.014, '#7d8389', 0.008, 10); }
  p.box(x, h * 0.1, z, w * 0.9, h * 0.78, d * 0.1, '#7d8389'); p.box(x, h - 0.075, z + d / 2, Math.min(0.13, w * 0.2), 0.022, 0.004, '#3a3c41');
}
const steel = (c) => { const q = new THREE.Color(c); return q.r + q.g + q.b > 1 ? '#6b7076' : shade(c, 0.7); }; // light plastic chairs stand on a grey metal frame
function folded(p, w, h, d, c, at) { // one folding chair, shut, standing up
  const k = steel(c), put = (g, col) => p.raw(at(g), col), t = d * 0.3; for (const s of [-1, 1]) { put(new THREE.BoxGeometry(0.02, h, t).translate(s * (w / 2 - 0.012), h / 2, -d / 2 + t / 2), k); put(new THREE.BoxGeometry(0.018, h * 0.8, t).translate(s * (w / 2 - 0.04), h * 0.4, d / 2 - t / 2), k); }
  put(new THREE.BoxGeometry(w - 0.09, h * 0.44, d * 0.4).translate(0, h * 0.42, 0), c); put(new THREE.BoxGeometry(w - 0.03, h * 0.19, d * 0.4).translate(0, h * 0.89, -d * 0.1), c); put(new THREE.BoxGeometry(w - 0.05, 0.018, t).translate(0, h * 0.08, 0), k);
}
/* Where the drawers of a piece sit: [width, height, depth, bottom, columns, rows, centre x, centre z] of its block of drawer fronts, in metres. */
const near1 = (v) => Math.max(1, Math.round(v));
const BLOCK = {
  dresser: (w, h, d) => [w - 0.02, h - 0.1, d - 0.03, 0.07, near1(w / 0.75), near1(h / 0.24), 0, 0],
  nightstand: (w, h, d) => [w, h * 0.68, d - 0.03, h * 0.3, 1, 2, 0, 0],
  console: (w, h, d) => { const y = h * 0.56, lo = y * 0.3; return [w, y - lo - 0.01, d - 0.03, lo, Math.max(2, Math.round(w / 0.5)), 1, 0, 0]; },
  desk: (w, h, d) => { const dw = Math.min(0.42, w * 0.32); return [dw, h - 0.09, d * 0.88, 0.05, 1, 3, w / 2 - dw / 2 - 0.02, 0]; },
  deskset: (w, h, d) => { const dd = Math.min(0.75, d * 0.6), b = BLOCK.desk(w, Math.min(h, 0.74), dd); b[7] = -d / 2 + dd / 2; return b; },
  counter: (w, h, d) => [w, 0.154, d - 0.044, h - 0.212, near1(w / 0.42), 1, 0, 0],
};
BLOCK.sinkcounter = BLOCK.counter;
const slots = ([w, h, d, y0, cols, rows, cx, cz]) => { const g = 0.012, cw = (w - g * (cols + 1)) / cols, rh = (h - g * (rows + 1)) / rows; return Array.from({ length: cols * rows }, (_, n) => { const i = Math.floor(n / rows), j = n % rows; return { x: cx - w / 2 + g + cw / 2 + i * (cw + g), y: y0 + g + j * (rh + g), z: cz + d / 2, w: cw, h: rh, d, j }; }); };
export const drawersOf = (o) => (Object.hasOwn(BLOCK, o.s) && !o.m ? slots(BLOCK[o.s](o.w * INCH, o.h * INCH, o.d * INCH)).slice(0, 30) : []); // up to 30 can open
export const drawersIn = (o) => drawersOf(o).length;
const outOf = (how) => (Array.isArray(how) ? how[1] : []);
/* An open drawer, pulled out by L: the gap it leaves, its floor, sides and back. */
function tray(p, x, y, z, w, h, L, c) { const k = tint(c, 0.18), m = z + L / 2; p.box(x, y + 0.004, z, w - 0.014, h - 0.01, 0.003, '#1f1a16'); p.box(x, y + 0.008, m, w - 0.024, 0.01, L, k); for (const s of [-1, 1]) p.box(x + s * (w / 2 - 0.018), y + 0.008, m, 0.012, h * 0.77, L, k); p.box(x, y + 0.008, z + L - 0.005, w - 0.024, h * 0.77, 0.01, k); }
/* How far each drawer sticks out, in metres. With drawers open below it, one comes out less, so you can see into them all. */
const pullOf = (l, rows, D) => l.map(({ d, j }, n) => { let under = 0; for (let i = 1; i <= j; i++) under += D[n - i] || 0; return (D[n] || 0) * d * 0.62 * (1 - (0.7 * under) / Math.max(1, rows - 1)); });
export const drawerPull = (o, D) => pullOf(drawersOf(o), BLOCK[o.s](o.w * INCH, o.h * INCH, o.d * INCH)[5], D);
/* Drawer fronts on the front face; D: how far each one is out, 0 to 1. */
const fronts = (p, block, c, D = [], knob = METAL) => {
  const l = slots(block), out = pullOf(l, block[5], D); l.forEach(({ x, y, z, w, h }, n) => {
    const L = out[n];
    if (L > 0.004) tray(p, x, y, z, w, h, L, c); p.box(x, y, z + 0.006 + L, w, h, 0.012, c); p.box(x, y + h * 0.72, z + 0.02 + L, Math.min(0.12, w * 0.3), 0.012, 0.018, knob);
  });
};

/* Where things can stand in or on a piece: [height, room above it, inside?] in inches, lowest first. The drawings below use the same numbers. */
const SHELF_T = 0.025, CUBE_T = 0.035, nShelf = (h) => Math.max(1, Math.round(h / 0.36)), nShoe = (h) => Math.max(2, Math.round((h - 0.082) / 0.21) + 1), nCube = (h) => Math.max(1, Math.round(h / 0.37)), nWire = (h) => Math.max(2, Math.round(h / 0.4));
const cupboard = (s, h) => { const [a, b, n] = s === 'wardrobe' ? [0.05, h - 0.03, Math.max(2, Math.round(h / 0.42))] : s === 'upper' ? [0.02, h - 0.02, Math.max(1, Math.round(h / 0.27))] : s === 'vanity' ? [0.052, h - 0.2, 1] : [0.12, h - 0.22, 2]; return Array.from({ length: n }, (_, i) => [a + (i * (b - a)) / n, (b - a) / n - 0.02]); };
function dish(w, h, d, foot = 0.45, deep = false) { // a hollow bowl, or a cup when deep
  const t = deep ? 0.05 : 0.045, l = [[0, 0], [foot, 0]]; if (deep) l.push([1, 1], [1 - t * 2, 1], [foot - t * 1.4, 0.06]); else { for (let i = 1; i <= 7; i++) { const a = ((i / 7) * Math.PI) / 2; l.push([foot + (1 - foot) * Math.sin(a), 1 - Math.cos(a) * 0.94]); } for (let i = 7; i >= 1; i--) { const a = ((i / 7) * Math.PI) / 2; l.push([(foot + (1 - foot) * Math.sin(a)) * (1 - t * 1.6), 1 - Math.cos(a) * (0.94 - t)]); } } l.push([0, 0.08]);
  return new THREE.LatheGeometry(l.map(([x, y]) => new THREE.Vector2(Math.max(0, x), y)), 30).scale(w / 2, h, d / 2);
}
const PLATE = 0.7; // how far up a griddle its hot plate sits; the splash guard stands above it
const RACKS = [[0.25, 0.2], [0.47, 0.2]]; // the oven's two racks
const consoleShelf = (h) => [h * 0.56, h - 0.028];
/* Where things can stand on a piece, seen from above: all of it, except a grill, which has a shelf on each side of the hood. */
/* The part of a mattress to put things on, front to back in metres: past the pillows. */
export const bedding = (o) => { const d = o.d * INCH; return o.s === 'bunk' ? [-d * 0.4 + 0.17, d * 0.47] : [Math.max(-d * 0.2, -d / 2 + Math.min(0.08, d * 0.05) + 0.45), d * 0.48]; };
export function tops(o) { if (o.s === 'bed' || o.s === 'softbed') { const a = (o.w * INCH) / 2, d = o.d * INCH; return [[-a, -d / 2 + Math.min(0.08, d * 0.05), a, d / 2]]; } if (o.s !== 'grill') return footprint(o); const w = (o.w * INCH) / 2, d = o.d * INCH * 0.4, b = w * 0.52; return [[-w, -d, -b, d], [b, -d, w, d]]; }
export function levels(o) {
  if (Object.hasOwn(MORE.LEVELS, o.s)) return MORE.LEVELS[o.s](o.h * INCH).map(([y, gap, inside]) => [y / INCH, gap / INCH, inside]);
  const h = o.h * INCH, up = (l) => l.map(([y, gap]) => [y / INCH, gap / INCH, true]), top = [[o.h, 1e3, false]];
  switch (o.s) {
    case 'shelf': { const n = nShelf(h), g = (h - SHELF_T) / n; return [...up(Array.from({ length: n }, (_, i) => [i * g + SHELF_T, g - SHELF_T])), ...top]; }
    case 'shoerack': { const n = nShoe(h), s = (h - 0.082) / (n - 1); return [...up(Array.from({ length: n - 1 }, (_, i) => [0.082 + i * s, s - 0.016])), ...top]; }
    case 'cubes': { const n = nCube(h), g = (h - CUBE_T) / n; return [...up(Array.from({ length: n }, (_, i) => [i * g + CUBE_T, g - CUBE_T])), ...top]; }
    case 'wire': { const n = nWire(h); return [...up(Array.from({ length: n - 1 }, (_, i) => [((i + 1) * h) / n - 0.01, h / n - 0.02])), [(h - 0.01) / INCH, 1e3, false]]; }
    case 'console': { const [a, b] = consoleShelf(h); return [...up([[a + 0.002, b - a - 0.004]]), ...top]; }
    case 'cart': return [...up([[0.135, h * 0.48 - 0.135], [h * 0.48 + 0.015, h * 0.36 - 0.02]]), [(h * 0.84 + 0.015) / INCH, 1e3, false]];
    case 'island': return [...up([[0.205, h * 0.5 - 0.205], [h * 0.5 + 0.025, h * 0.5 - 0.075]]), ...top];
    case 'wardrobe': case 'counter': case 'sinkcounter': case 'vanity': return [...up(cupboard(o.s, h)), ...top];
    case 'upper': return up(cupboard('upper', h));
    case 'fridge': case 'minifridge': return [...up(chill(o.s, h)), ...top];
    case 'bed': case 'softbed': return [[(Math.min(0.56, h * 0.62) + 0.05) / INCH, 1e3, false]]; // on the blanket
    case 'bunk': return [[(h * 0.2 + 0.25) / INCH, (h * 0.46 - 0.25) / INCH, false], [(h * 0.66 + 0.25) / INCH, 1e3, false]];
    case 'dishrack': return [[o.h * 0.55, 1e3, false]];
    case 'grill': return [[(h * 0.74 - 0.01) / INCH, 1e3, false]]; // its side shelves
    case 'griddle': return [[o.h * PLATE, 1e3, false]];
    case 'stove': return [...up(RACKS), [Math.min(36, o.h), 1e3, false]];
    default: return top;
  }
}
/* A cupboard with its doors swung open (a: 0 shut to 1 open), shelves showing. y0..y1 is the part behind the doors. */
function opened(p, s, w, h, d, c, y0, y1, cols, a) {
  const t = 0.018, body = shade(c, 0.88), cw = w / cols, dh = y1 - y0; p.box(0, y0, -d / 2 + 0.006, w, dh, 0.012, shade(c, 0.7));
  for (const x of [-1, 1]) p.box(x * (w / 2 - t / 2), y0, -0.01, t, dh, d - 0.02, body); p.box(0, y1 - t, -0.01, w, t, d - 0.02, body);
  for (const [y] of cupboard(s, h)) p.box(0, y - t, -0.015, w - 2 * t, t, d - 0.04, tint(c, 0.12));
  for (let i = 0; i < cols; i++) { const q = i % 2 ? -1 : 1, g = new THREE.BoxGeometry(cw - 0.012, dh - 0.014, 0.018).translate((q * cw) / 2, y0 + dh / 2, 0).rotateY(-q * a * 1.75), hx = -w / 2 + cw * (i + (q > 0 ? 0 : 1)); p.raw(g.translate(hx, 0, d / 2 - 0.01), c); }
}

/* Fridges: where the shelves are, [height, room above], and how they look open. The freezer on top is a space of its own. */
const chill = (s, h) => { const [a, b] = s === 'minifridge' ? [0.045, h - 0.045] : [0.085, h * 0.7], n = Math.max(2, Math.round((b - a) / 0.28)), g = (b - a) / n; return [...Array.from({ length: n }, (_, i) => [a + i * g + 0.008, g - 0.02]), ...(s === 'minifridge' ? [] : [[h * 0.735, h * 0.265 - 0.045]])]; };
function chilled(p, s, w, h, d, c, y0, zc, D, doors, T, a) { // zc, D: middle and depth of the body; doors: [from, height]; T: how thick they are
  const out = shade(c, 0.8), white = '#eef1f3', back = zc - D / 2, H = h - y0, t = 0.028, wi = w - 2 * t; p.box(0, y0, back + 0.006, w, H, 0.012, out); p.box(0, y0 + 0.01, back + 0.018, w - 0.02, H - 0.02, 0.012, white);
  for (const x of [-1, 1]) { p.box(x * (w / 2 - 0.007), y0, zc, 0.014, H, D, out); p.box(x * (w / 2 - 0.02), y0 + 0.01, zc, 0.014, H - 0.02, D - 0.004, white); }
  const slab = (y, q, k, x = w - 0.03) => p.box(0, y, zc, x, q, D - 0.006, k); slab(y0, 0.034, white); p.box(0, h - 0.012, zc, w, 0.012, D, out); slab(h - 0.036, 0.024, white); if (doors.length > 1) slab(h * 0.7, h * 0.035, white);
  for (const [y] of chill(s, h)) p.box(0, y - 0.008, zc - 0.012, wi, 0.008, D - 0.05, '#c9dbe2'); const lit = new THREE.Color('#fff6e2').multiplyScalar(1.35); for (const [q, l] of doors) p.box(0, q + l - 0.05, back + 0.032, wi * 0.6, 0.012, 0.014, lit);
  for (const [q, l] of doors) { const part = (x, y, z, W, L, Z, k) => p.raw(new THREE.BoxGeometry(W, L, Z).translate(x, y + L / 2, z).rotateY(a * 1.8).translate(w / 2, 0, d / 2 - T / 2 - 0.004), k); // hinged on the right, handle on the left
    part(-w / 2, q, 0, w, l, T, c); part(-w / 2, q + 0.015, -T / 2 - 0.004, w - 0.05, l - 0.03, 0.01, white); part(-w * 0.92, q + l * (s === 'minifridge' ? 0.5 : 0.2), T / 2 + (s === 'minifridge' ? 0.002 : 0.02), s === 'minifridge' ? 0.016 : 0.025, l * 0.45, s === 'minifridge' ? 0.006 : 0.03, METAL);
    const n = l > 0.7 ? 3 : l > 0.4 ? 2 : 1; for (let i = 0; i < n; i++) { const y = q + 0.05 + (i * (l - 0.06)) / n; part(-w / 2, y, -T / 2 - 0.05, w - 0.09, 0.008, 0.08, white); part(-w / 2, y, -T / 2 - 0.088, w - 0.09, 0.06, 0.006, '#c9dbe2'); } }
}

/* Under the sink, an estimate: the drain with its trap going into the wall, and a shut-off valve with a braided hose for hot and for cold. x: under the drain, top: underside of the drawers, back: the cabinet's back. */
function pipes(p, x, top, back) {
  const pvc = '#eceae4', nut = '#d3d0c8', z = 0.02, R = 0.045, y = top - 0.15, tube = (l, r, k) => p.raw(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((q) => new THREE.Vector3(...q)), false, 'catmullrom', 0.5), 28, r, 10), k);
  const bend = Array.from({ length: 7 }, (_, i) => { const a = (i * Math.PI) / 6; return [x, y - Math.sin(a) * R, z - R + Math.cos(a) * R]; }); // the U that holds water
  p.cyl(x, y, z, 0.019, top - y, pvc, 0.019, 14); tube(bend, 0.019, pvc); tube([[x, y, z - R * 2], [x, y + 0.03, z - R * 2 - 0.004], [x, y + 0.05, z - R * 2 - 0.03], [x, y + 0.052, back]], 0.019, pvc);
  for (const [q, u] of [[z, y - 0.005], [z - R * 2, y - 0.005], [z, top - 0.03]]) p.cyl(x, u, q, 0.026, 0.022, nut, 0.026, 12);
  p.raw(new THREE.CylinderGeometry(0.036, 0.036, 0.006, 20).rotateX(Math.PI / 2).translate(x, y + 0.052, back + 0.004), METAL);
  for (const [s, k] of [[-1, '#c4473a'], [1, '#3d6fb0']]) { const X = x + s * 0.11, Y = y - 0.02; p.raw(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 10).rotateX(Math.PI / 2).translate(X, Y, back + 0.025), METAL); p.cyl(X, Y - 0.012, back + 0.05, 0.012, 0.034, METAL, 0.012, 12); p.raw(new THREE.CylinderGeometry(0.016, 0.016, 0.012, 14).rotateX(Math.PI / 2).translate(X, Y, back + 0.07), k); tube([[X, Y + 0.02, back + 0.05], [X, Y + 0.07, back + 0.055], [X - s * 0.03, top - 0.05, back + 0.05], [x + s * 0.03, top + 0.005, back + 0.045]], 0.006, '#b4b9be'); }
}
/* shape -> (painter, w, h, d in metres, colour, flipped: 0 to 1; for cupboards how far the doors are open, for a projector screen how far it is rolled up) */
const WICKER = '#6b5a49';
const weave = (p, x, y, z, w, h, d) => { p.box(x, y, z, w, h, d, WICKER); const n = Math.max(2, Math.round(h / 0.035)); for (let i = 0; i < n; i++) p.box(x, y + (h * (i + 0.25)) / n, z, w + 0.006, (h / n) * 0.45, d + 0.006, i % 2 ? shade(WICKER, 0.82) : tint(WICKER, 0.14)); }; // rows of wicker
const shine = (p, W, H, y, z) => { for (const [x, k] of [[-0.16, 0.07], [0.06, 0.03]]) { const e = [[x - k, -0.3], [x + k, -0.3], [x + k + 0.16, 0.3], [x - k + 0.16, 0.3]].map(([u, v]) => new THREE.Vector2(u * W, v * H)); p.raw(new THREE.ShapeGeometry(new THREE.Shape(e)).translate(0, y, z), '#eef4f8'); } }; // light caught by a mirror
/* The glass of a mirror as a flat sheet just in front of the drawn one, for the live reflection (sizes in inches, like buildShape). */
export function mirrorGlass(s, wIn, hIn, dIn) {
  const [w, h, d] = [wIn, hIn, dIn].map((v) => v * INCH), round = s === 'roundmirror', f = s === 'mirror' ? 0.03 : Math.min(round ? 0.025 : 0.03, w * 0.06), W = Math.max(0.01, w - f * 2), H = Math.max(0.01, h - f * 2);
  return (round ? new THREE.CircleGeometry(0.5, 56).scale(W, H, 1) : new THREE.PlaneGeometry(W, H)).translate(0, h / 2, d * (s === 'mirror' ? 0.4 : 0.3) + 0.008);
}
/* Freddy's head: a simple face, and a mop of dark curls that is short at the sides. */
function curls(part, S, tilt, head, skin, hat, color) {
  const at = (g, x, y, z, c) => part(g.translate(x * S, y * S, z * S), tilt, head, c), egg = (r, sx, sy, sz, n = 1) => new THREE.IcosahedronGeometry(r * S, n).scale(sx, sy, sz), hair = [color, shade(color, 1.42), shade(color, 0.78)], brow = shade(color, 0.86), red = shade(skin, 0.8);
  const face = egg(0.06, 0.88, 1.18, 1, 4), v = face.attributes.position; for (let i = 0; i < v.count; i++) { const u = Math.max(0, -v.getY(i) / (0.0708 * S)), k = 1 + 0.32 * u * u; v.setX(i, v.getX(i) * k); v.setZ(i, v.getZ(i) * k); } at(face, 0, 0, 0, skin); // an egg, fuller towards the jaw
  at(new THREE.ConeGeometry(0.0085 * S, 0.026 * S, 8).rotateX(-0.28), 0, -0.004, 0.061, shade(skin, 0.95)); at(egg(0.008, 1.05, 0.75, 0.9), 0, -0.014, 0.062, shade(skin, 0.95));
  at(new RoundedBoxGeometry(0.018 * S, 0.0042 * S, 0.006 * S, 1, 0.002 * S), 0, -0.0355, 0.0533, red);
  for (const s of [-1, 1]) {
    at(new RoundedBoxGeometry(0.009 * S, 0.0036 * S, 0.006 * S, 1, 0.0017 * S).rotateZ(s * 0.35), s * 0.0105, -0.0343, 0.052, red); // the corners turn up a little
    at(egg(0.0062, 1.35, 0.72, 0.5, 2).rotateY(s * 0.42), s * 0.0202, 0.007, 0.0533, '#f5f1ea'); at(egg(0.0035, 1, 1, 0.5, 2).rotateY(s * 0.42), s * 0.0206, 0.007, 0.0553, '#3f4a42');
    at(new RoundedBoxGeometry(0.021 * S, 0.0048 * S, 0.007 * S, 1, 0.002 * S).rotateZ(-s * 0.1).rotateY(s * 0.42), s * 0.0215, 0.0195, 0.0512, brow); at(egg(0.013, 0.45, 1.15, 0.8), s * 0.054, 0, 0.002, shade(skin, 0.95));
  }
  at(egg(0.0605, 0.9, 1.02, 0.96, 2), 0, 0.016, -0.011, hair[2]);
  const n = 270, g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (i / (n - 1)) * 2, r = Math.sqrt(1 - y * y), x = Math.cos(i * g) * r, z = Math.sin(i * g) * r, line = z > 0.45 ? 0.52 : z > -0.1 ? 0.12 + Math.max(0, z) * 0.7 : -0.42; if (y < line || (hat && y > 0.3)) continue; // the hairline: high in front, above the ears, down to the neck behind
    const top = Math.max(0, Math.min(1, (y - 0.1) / 0.5)), k = 0.0098 + top * 0.0042 + (i % 3) * 0.0012, out = 1 + top * 0.13; at(egg(k, 1, 0.9 + (i % 2) * 0.2, 1), x * 0.056 * out, 0.012 + y * 0.064 * out, -0.006 + z * 0.06 * out, hair[i % 3]);
  }
}
const pongCups = (p, w, h) => { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) p.cyl(s * (w / 2 - 0.36 + i * 0.085), h, (j - i / 2) * 0.095, 0.03, 0.115, '#d2342f', 0.045, 14); };
export const SHAPES = {
  onend(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d, c, 0.03); }, // a couch or table standing on its end: buildShape draws the real thing
  bed(p, w, h, d, c) {
    const head = Math.min(0.08, d * 0.05), top = Math.min(0.56, h * 0.62);
    p.soft(0, 0.02, -d / 2 + head / 2, w, h - 0.02, head, shade(c, 0.82), 0.03);
    p.box(0, 0.08, head / 2, w * 0.98, top * 0.38, d - head, shade(c, 0.7)); p.legs(w * 0.96, d * 0.96, 0.08, 0.05, DARK);
    p.soft(0, top * 0.42 + 0.03, head / 2, w * 0.97, top * 0.5, d - head - 0.02, LINEN, 0.06);
    p.soft(0, top * 0.5 + 0.05, d * 0.14, w, top * 0.5, d * 0.7, c, 0.06);
    const n = w > 1.2 ? 2 : 1, pw = Math.min(0.68, (w - 0.1) / n);
    for (let i = 0; i < n; i++) p.soft((i - (n - 1) / 2) * (pw + 0.03), top * 0.9, -d / 2 + head + 0.24, pw, 0.13, 0.4, '#ffffff', 0.06);
  },
  softbed(p, w, h, d, c) { // fabric all round, with a padded headboard in upright channels
    const head = Math.min(0.08, d * 0.05), top = Math.min(0.56, h * 0.62), n = Math.max(3, Math.round(w / 0.2)), cw = w / n, y = top * 0.6;
    p.soft(0, 0.03, -d / 2 + head * 0.3, w, h - 0.03, head * 0.6, shade(c, 0.86), 0.022);
    for (let i = 0; i < n; i++) p.soft(-w / 2 + cw * (i + 0.5), y, -d / 2 + head * 0.62, cw - 0.004, h - 0.012 - y, head * 0.76, c, 0.028);
    p.soft(0, 0.07, head / 2, w - 0.004, top * 0.52 - 0.04, d - head, shade(c, 0.95), 0.025); p.legs(w * 0.92, d * 0.92, 0.08, 0.045, DARK);
    p.soft(0, top * 0.42 + 0.03, head / 2 - 0.012, w - 0.07, top * 0.5, d - head - 0.045, LINEN, 0.06);
    p.soft(0, top * 0.5 + 0.05, d * 0.13, w - 0.03, top * 0.5, d * 0.69, '#e4ddcf', 0.06);
    const m = w > 1.2 ? 2 : 1, pw = Math.min(0.68, (w - 0.1) / m);
    for (let i = 0; i < m; i++) p.soft((i - (m - 1) / 2) * (pw + 0.03), top * 0.9, -d / 2 + head + 0.24, pw, 0.13, 0.4, '#ffffff', 0.06);
  },
  bunk(p, w, h, d, c) {
    p.legs(w, d, h, 0.06, c, 0);
    for (const y of [h * 0.2, h * 0.66]) { p.box(0, y, 0, w, 0.1, d, c); p.soft(0, y + 0.09, 0, w * 0.94, 0.16, d * 0.96, LINEN, 0.05); p.soft(0, y + 0.23, -d * 0.4, w * 0.7, 0.1, 0.32, '#ffffff', 0.05); }
    for (const s of [-1, 1]) p.box(s * (w / 2 - 0.02), h * 0.9, 0, 0.03, 0.05, d, c);
    for (let i = 1; i < 6; i++) p.box(w / 2 + 0.01, (h * 0.66 * i) / 6, d * 0.3, 0.03, 0.03, 0.36, shade(c, 0.8));
  },
  sofa(p, w, h, d, c) {
    const arm = Math.min(0.17, w * 0.13), seat = Math.min(0.44, h * 0.55), back = d * 0.24, iw = w - arm * 2, n = Math.max(1, Math.round(iw / 0.72));
    p.legs(w, d, 0.09, 0.05, WOOD); p.soft(0, 0.08, 0, w, seat * 0.55, d, shade(c, 0.9), 0.04);
    for (const s of [-1, 1]) p.soft(s * (w / 2 - arm / 2), 0.08, 0, arm, Math.min(h * 0.74, seat + 0.2) - 0.08, d, shade(c, 0.95), 0.05);
    p.soft(0, 0.08, -d / 2 + back * 0.35, w - 0.04, h - 0.12, back * 0.7, shade(c, 0.92), 0.05);
    for (let i = 0; i < n; i++) {
      const x = -iw / 2 + (iw / n) * (i + 0.5);
      p.soft(x, seat * 0.62, back * 0.35, iw / n - 0.012, seat * 0.42, d - back * 0.75, c, 0.05);
      p.soft(x, seat, -d / 2 + back * 0.95, iw / n - 0.02, h - seat, back * 0.75, tint(c, 0.08), 0.07);
    }
  },
  sectional(p, w, h, d, c, flip) { // a sofa along the back plus a chaise down one side
    const sd = Math.min(d, 0.95), arm = 0.15, seat = Math.min(0.44, h * 0.55), back = 0.22, cw = Math.min(0.95, w * 0.4), s = flip ? -1 : 1;
    for (const [x, z] of [[-1, -d / 2 + 0.08], [1, -d / 2 + 0.08], [-s, -d / 2 + sd - 0.08], [s, d / 2 - 0.08]]) p.box(x * (w / 2 - 0.08), 0, z, 0.05, 0.09, 0.05, WOOD); // no foot in the open corner
    const zb = -d / 2;
    p.soft(0, 0.08, zb + sd / 2, w, seat * 0.55, sd, shade(c, 0.9), 0.04); p.soft(s * (w / 2 - cw / 2), 0.08, 0, cw, seat * 0.55, d, shade(c, 0.9), 0.04);
    p.soft(0, 0.08, zb + back / 2, w, h - 0.12, back, shade(c, 0.93), 0.05); p.soft(-s * (w / 2 - arm / 2), 0.08, zb + sd / 2, arm, seat + 0.12, sd, shade(c, 0.95), 0.05);
    p.soft(s * (w / 2 - cw / 2), seat * 0.62, back / 2, cw - 0.02, seat * 0.42, d - back - 0.02, c, 0.05);
    const iw = w - cw - arm, n = Math.max(1, Math.round(iw / 0.75));
    for (let i = 0; i < n; i++) { const x = -s * (w / 2 - arm - (iw / n) * (i + 0.5)); p.soft(x, seat * 0.62, zb + back + (sd - back) / 2, iw / n - 0.012, seat * 0.42, sd - back - 0.01, c, 0.05); p.soft(x, seat, zb + back + 0.07, iw / n - 0.02, h - seat, 0.17, tint(c, 0.08), 0.06); }
    p.soft(s * (w / 2 - cw / 2), seat, zb + back + 0.07, cw - 0.04, h - seat, 0.17, tint(c, 0.08), 0.06);
  },
  consolesectional(p, w, h, d, c, how) { drawRecliner(p, w / INCH, h / INCH, d / INCH, c, how, shade, tint, 'consolesectional'); },
  reclinesectional(p, w, h, d, c, how) { drawRecliner(p, w / INCH, h / INCH, d / INCH, c, how, shade, tint, 'reclinesectional'); },
  armchair(p, w, h, d, c) { SHAPES.sofa(p, w, h, d, c); },
  patiosofa(p, w, h, d, c) { // outdoor sofa: woven frame down to the ground, loose cushions
    const arm = Math.min(0.14, w * 0.13), base = Math.min(0.28, h * 0.34), th = 0.14, back = 0.1, iw = w - arm * 2, n = Math.max(1, Math.round(iw / 0.72)), ah = Math.min(h * 0.74, base + 0.36);
    weave(p, 0, 0.03, 0, w - 0.02, base - 0.03, d - 0.02); weave(p, 0, base, -d / 2 + back / 2, w, h * 0.9 - base, back); for (const s of [-1, 1]) { weave(p, s * (w / 2 - arm / 2), 0.03, 0, arm, ah - 0.03, d); p.soft(s * (w / 2 - arm / 2), ah, 0, arm + 0.01, 0.022, d, shade(WICKER, 0.75), 0.008); }
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.box(x * (w / 2 - 0.05), 0, z * (d / 2 - 0.05), 0.04, 0.035, 0.04, DARK);
    for (let i = 0; i < n; i++) { const x = -iw / 2 + (iw / n) * (i + 0.5); p.soft(x, base, back / 2 + 0.005, iw / n - 0.012, th, d - back - 0.02, c, 0.045); p.soft(x, base + th, -d / 2 + back + 0.075, iw / n - 0.03, h - base - th, 0.15, tint(c, 0.12), 0.06); }
  },
  patiochair(p, w, h, d, c) { SHAPES.patiosofa(p, w, h, d, c); },
  patiosectional(p, w, h, d, c, flip) { // the same with a chaise down one side
    const sd = Math.min(d, 0.95), arm = 0.13, base = Math.min(0.28, h * 0.34), th = 0.14, back = 0.1, cw = Math.min(0.95, w * 0.4), s = flip ? -1 : 1, zb = -d / 2, ah = Math.min(h * 0.74, base + 0.36), cx = s * (w / 2 - cw / 2);
    weave(p, -s * (cw / 2), 0.03, zb + sd / 2, w - cw, base - 0.03, sd - 0.02); weave(p, cx, 0.03, 0, cw, base - 0.03, d - 0.01); weave(p, 0, base, zb + back / 2, w, h * 0.9 - base, back); weave(p, -s * (w / 2 - arm / 2), 0.03, zb + sd / 2, arm, ah - 0.03, sd); p.soft(-s * (w / 2 - arm / 2), ah, zb + sd / 2, arm + 0.01, 0.022, sd, shade(WICKER, 0.75), 0.008);
    for (const [x, z] of [[-1, zb + 0.06], [1, zb + 0.06], [-s, zb + sd - 0.07], [s, d / 2 - 0.06]]) p.box(x * (w / 2 - 0.06), 0, z, 0.04, 0.035, 0.04, DARK); // no foot in the open corner
    p.soft(cx, base, back / 2 + 0.005, cw - 0.012, th, d - back - 0.02, c, 0.045); p.soft(cx, base + th, zb + back + 0.075, cw - 0.03, h - base - th, 0.15, tint(c, 0.12), 0.06);
    const iw = w - cw - arm, n = Math.max(1, Math.round(iw / 0.75)); for (let i = 0; i < n; i++) { const x = -s * (w / 2 - arm - (iw / n) * (i + 0.5)); p.soft(x, base, zb + back + (sd - back) / 2, iw / n - 0.012, th, sd - back - 0.02, c, 0.045); p.soft(x, base + th, zb + back + 0.075, iw / n - 0.03, h - base - th, 0.15, tint(c, 0.12), 0.06); }
  },
  ottoman(p, w, h, d, c) { p.legs(w, d, h * 0.25, 0.04, WOOD); p.soft(0, h * 0.22, 0, w, h * 0.78, d, c, 0.06); },
  chair(p, w, h, d, c) {
    const s = Math.min(0.46, h * 0.53), t = 0.035;
    p.legs(w, d, s, t, shade(c, 0.85), 0); p.soft(0, s - 0.02, 0, w, 0.045, d, c, 0.02);
    for (const x of [-1, 1]) p.box(x * (w / 2 - t / 2), s, -d / 2 + t / 2, t, h - s, t, shade(c, 0.85));
    p.box(0, h - 0.13, -d / 2 + t / 2, w, 0.12, t * 0.8, c); p.box(0, s + (h - s) * 0.4, -d / 2 + t / 2, w, 0.05, t * 0.7, c);
  },
  office(p, w, h, d, c) {
    const s = Math.min(0.48, h * 0.48);
    for (let i = 0; i < 5; i++) { const a = (i * Math.PI * 2) / 5; p.box(Math.sin(a) * w * 0.22, 0.06, Math.cos(a) * w * 0.22, 0.05 + Math.abs(Math.sin(a)) * w * 0.35, 0.035, 0.05 + Math.abs(Math.cos(a)) * w * 0.35, DARK); p.ball(Math.sin(a) * w * 0.42, 0.035, Math.cos(a) * w * 0.42, 0.035, '#111'); }
    p.cyl(0, 0.06, 0, 0.03, s - 0.08, METAL); p.soft(0, s - 0.05, 0.02, w * 0.8, 0.09, d * 0.78, c, 0.04);
    p.soft(0, s + 0.1, -d * 0.36, w * 0.74, h - s - 0.1, 0.08, c, 0.04);
    for (const x of [-1, 1]) { p.box(x * w * 0.45, s + 0.18, 0, 0.05, 0.03, d * 0.42, DARK); p.box(x * w * 0.45, s - 0.02, -0.02, 0.03, 0.2, 0.04, DARK); }
  },
  stool(p, w, h, d, c) { p.legs(w, d, h, 0.03, shade(c, 0.7), 0.01); p.box(0, h * 0.3, 0, w * 0.9, 0.02, 0.02, shade(c, 0.7)); p.soft(0, h - 0.05, 0, w, 0.05, d, c, 0.02); },
  bench(p, w, h, d, c) { p.legs(w, d, h, 0.05, shade(c, 0.8)); p.box(0, h - 0.05, 0, w, 0.05, d, c); },
  table(p, w, h, d, c) { p.legs(w, d, h - 0.03, Math.min(0.06, h * 0.12), shade(c, 0.75)); p.box(0, h - 0.085, 0, w * 0.92, 0.05, d * 0.88, shade(c, 0.85)); p.soft(0, h - 0.035, 0, w, 0.035, d, c, 0.012); },
  round(p, w, h, d, c) { const g = Math.min(w, d) / 2; p.cyl(0, 0, 0, g * 0.55, 0.03, shade(c, 0.7), g * 0.5); p.cyl(0, 0.02, 0, 0.04, h - 0.05, shade(c, 0.75)); p.cyl(0, h - 0.035, 0, g, 0.035, c, g, 36); },
  plastic(p, w, h, d, c, how) {
    if (how?.cups) pongCups(p, w, h); // a folding plastic table: moulded top with a lip, a seam where it folds, steel legs with cross bars
    if (h < 0.62) { p.legs(w, d, h - 0.03, Math.min(0.06, h * 0.13), shade(c, 0.9)); p.box(0, h - 0.08, 0, w * 0.93, 0.05, d * 0.9, shade(c, 0.88)); p.soft(0, h - 0.036, 0, w, 0.036, d, c, 0.016); const n = Math.max(2, Math.round(w / 0.12)); for (let i = 1; i < n; i++) p.box(-w / 2 + (w * i) / n, h - 0.0008, 0, 0.005, 0.0014, d * 0.86, shade(c, 0.78)); return; } // low ones: one moulded piece, slatted top
    const k = '#7d8389', top = h - 0.045, rod = (a, b, r = 0.0125) => { const A = new THREE.Vector3(...a), v = new THREE.Vector3(...b).sub(A), l = v.length(); p.raw(new THREE.CylinderGeometry(r, r, l, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())).translate(A.x + v.x / 2, A.y + v.y / 2, A.z + v.z / 2), k); };
    p.soft(0, top, 0, w, 0.045, d, c, 0.02); p.box(0, top - 0.012, 0, w * 0.95, 0.014, d * 0.9, shade(c, 0.86)); if (w > 1.1) p.box(0, h - 0.0008, 0, 0.004, 0.0014, d * 0.985, shade(c, 0.72));
    for (const s of [-1, 1]) { const x = s * (w / 2 - Math.min(0.2, w * 0.12)), z = d / 2 - 0.09; for (const q of [-1, 1]) { rod([x + s * 0.05, 0.012, q * z], [x, top, q * z]); p.cyl(x + s * 0.05, 0, q * z, 0.017, 0.022, '#26272a', 0.017, 12); rod([x + s * 0.012, top * 0.72, q * z], [x - s * Math.min(0.24, w * 0.18), top, q * z * 0.5], 0.008); } rod([x + s * 0.043, top * 0.16, -z], [x + s * 0.043, top * 0.16, z]); rod([x + s * 0.012, top * 0.76, -z], [x + s * 0.012, top * 0.76, z]); }
  },
  island(p, w, h, d, c) { p.legs(w, d, h - 0.05, 0.07, shade(c, 0.85), 0.02); p.box(0, h - 0.05, 0, w, 0.05, d, c); for (const y of [0.18, h * 0.5]) p.box(0, y, 0, w * 0.92, 0.025, d * 0.88, shade(c, 0.9)); },
  desk(p, w, h, d, c, how) { const dw = Math.min(0.42, w * 0.32); p.box(0, h - 0.035, 0, w, 0.035, d, c); p.box(-w / 2 + 0.03, 0, 0, 0.03, h - 0.03, d * 0.9, shade(c, 0.8)); p.box(w / 2 - dw / 2 - 0.02, 0.05, 0, dw, h - 0.09, d * 0.88, shade(c, 0.88)); fronts(p, BLOCK.desk(w, h, d), c, outOf(how)); },
  ldesk(p, w, h, d, c, flip) { // main top along the back, a wing down one side
    const s = flip ? -1 : 1, t = Math.min(0.6, d * 0.5, w * 0.45), top = shade(c, 0.8);
    p.box(0, h - 0.035, -d / 2 + t / 2, w, 0.035, t, c); p.box(-s * (w / 2 - t / 2), h - 0.035, t / 2, t, 0.035, d - t, c);
    p.box(s * (w / 2 - 0.03), 0, -d / 2 + t / 2, 0.03, h - 0.035, t * 0.9, top); p.box(-s * (w / 2 - 0.03), 0, -d / 2 + t / 2, 0.03, h - 0.035, t * 0.9, top); p.box(-s * (w / 2 - t / 2), 0, d / 2 - 0.03, t * 0.9, h - 0.035, 0.03, top);
  },
  deskset(p, w, h, d, c, how) { // a desk with a chair facing it
    const off = (x0, z0, k) => { const q = {}; for (const f of ['box', 'soft', 'cyl', 'ball']) q[f] = (x, y, z, ...a) => p[f](x0 + x * k, y, z0 + z * k, ...a); return q; };
    const dd = Math.min(0.75, d * 0.6), cd = Math.min(0.62, d * 0.55); SHAPES.desk(off(0, -d / 2 + dd / 2, 1), w, Math.min(h, 0.74), dd, c, how); SHAPES.office(off(-w * 0.1, d / 2 - cd / 2, -1), Math.min(0.62, w * 0.5), h, cd, '#33363c');
  },
  standing(p, w, h, d, c) { for (const s of [-1, 1]) { p.box(s * w * 0.36, 0, 0, 0.07, 0.03, d * 0.9, DARK); p.box(s * w * 0.36, 0.03, 0, 0.07, h - 0.06, 0.08, DARK); } p.box(0, h - 0.09, 0, w * 0.72, 0.04, 0.05, DARK); p.soft(0, h - 0.035, 0, w, 0.035, d, c, 0.01); },
  dresser(p, w, h, d, c, how) { p.legs(w, d, 0.07, 0.05, shade(c, 0.6)); p.box(0, 0.06, 0, w, h - 0.06, d - 0.03, shade(c, 0.88)); p.box(0, h - 0.02, 0, w + 0.01, 0.022, d, c); fronts(p, BLOCK.dresser(w, h, d), c, outOf(how)); },
  nightstand(p, w, h, d, c, how) { p.legs(w, d, h * 0.3, 0.035, shade(c, 0.7)); p.box(0, h * 0.28, 0, w, h * 0.72, d - 0.03, shade(c, 0.88)); fronts(p, BLOCK.nightstand(w, h, d), c, outOf(how)); },
  wardrobe(p, w, h, d, c, a = 0) { if (a) { p.box(0, 0, -0.02, w * 0.96, 0.03, d - 0.08, shade(c, 0.6)); opened(p, 'wardrobe', w, h, d, c, 0.03, h, Math.max(1, Math.round(w / 0.5)), a); return; } p.box(0, 0, 0, w, h, d - 0.03, shade(c, 0.88)); const n = Math.max(1, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const cw = w / n, x = -w / 2 + cw * (i + 0.5); p.box(x, 0.05, d / 2 - 0.012, cw - 0.012, h - 0.07, 0.02, c); p.box(x + (i % 2 ? -1 : 1) * cw * 0.38, h * 0.42, d / 2 + 0.004, 0.014, Math.min(0.2, h * 0.2), 0.016, METAL); } },
  shelf(p, w, h, d, c) {
    const n = nShelf(h), t = SHELF_T;
    for (const s of [-1, 1]) p.box(s * (w / 2 - t / 2), 0, 0, t, h, d, c); p.box(0, 0, -d / 2 + 0.005, w, h, 0.01, shade(c, 0.8));
    for (let i = 0; i <= n; i++) p.box(0, i * ((h - t) / n), 0, w, t, d, c);
  },
  lights(p, w, h, d, c) { // cafe lights: a cable draped from hook to hook, a warm bulb every foot or so
    const n = Math.max(1, Math.round(w / 1.5)), s = w / n, top = h - 0.02, sag = Math.max(0.02, h - 0.12), glow = new THREE.Color(c).multiplyScalar(2.2), at = (t) => top - sag * 4 * t * (1 - t);
    for (let i = 0; i < n; i++) {
      const x0 = -w / 2 + i * s, pts = []; for (let j = 0; j <= 10; j++) pts.push(new THREE.Vector3(x0 + (s * j) / 10, at(j / 10), 0)); p.raw(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 14, 0.006, 4), DARK);
      const k = Math.max(2, Math.round(s / 0.3)); for (let j = 0; j < k; j++) { const t = (j + 0.5) / k, x = x0 + s * t, y = at(t); p.cyl(x, y - 0.035, 0, 0.011, 0.035, DARK, 0.011, 6); p.ball(x, y - 0.062, 0, 0.03, glow, 1.15); }
    }
    for (let i = 0; i <= n; i++) p.box(clampTo(-w / 2 + i * s, w / 2 - 0.01), top - 0.012, -d / 4, 0.02, 0.024, d / 2, METAL);
  },
  jacket(p, w, h, d, c, how) { garment(p, w, h, d, c, how); const f = d * 0.36, k = shade(c, 0.62); p.box(0, h * 0.02, f, 0.012, h * 0.8, 0.008, METAL); for (const s of [-1, 1]) { p.raw(new THREE.BoxGeometry(w * 0.15, h * 0.1, 0.02).rotateZ(s * 0.5).translate(s * w * 0.075, h * 0.85, f), k); p.box(s * w * 0.17, h * 0.2, f, w * 0.14, h * 0.13, 0.008, shade(c, 0.86)); } },
  hoodie(p, w, h, d, c, how) { garment(p, w, h, d, c, how); const f = d * 0.36, k = shade(c, 0.8); p.raw(new THREE.SphereGeometry(1, 14, 10).scale(w * 0.17, h * 0.12, d * 0.42).translate(0, h * 0.86, 0), k); p.raw(new THREE.SphereGeometry(1, 12, 8).scale(w * 0.1, h * 0.075, d * 0.1).translate(0, h * 0.86, d * 0.38), shade(c, 0.45)); p.soft(0, h * 0.12, f, w * 0.36, h * 0.17, 0.014, k, 0.006); p.box(0, 0, 0, w * 0.6, h * 0.05, d * 0.74, k); for (const s of [-1, 1]) p.box(s * w * 0.045, h * 0.56, f + 0.004, 0.008, h * 0.2, 0.006, WHITE); },
  minibin(p, w, h, d, c) { // small open basket with a white liner folded over the rim
    const r = Math.min(w, d) / 2 - 0.004, oval = [w / 2 / r - 0.004 / r, 1, d / 2 / r - 0.004 / r], tube = (a, b, y, t, k, open = true) => { const g = new THREE.CylinderGeometry(a, b, t, 24, 1, open).scale(...oval).translate(0, y + t / 2, 0); p.raw(g, k); };
    tube(r * 0.96, r * 0.74, 0, h * 0.97, c); tube(r, r * 0.985, h * 0.86, h * 0.14, LINEN); tube(r * 0.93, r * 0.93, h * 0.8, 0.004, shade(LINEN, 0.55), false); p.raw(new THREE.TorusGeometry(r * 0.985, 0.004, 6, 28).rotateX(Math.PI / 2).scale(...oval).translate(0, h - 0.004, 0), LINEN);
  },
  ledge(p, w, h, d, c) { p.box(0, 0, 0, w, h, d, c); },
  cubes(p, w, h, d, c) { const nx = Math.max(1, Math.round(w / 0.37)), ny = Math.max(1, Math.round(h / 0.37)), t = 0.035; p.box(0, 0, -d / 2 + 0.01, w, h, 0.015, shade(c, 0.8)); for (let i = 0; i <= nx; i++) p.box(-w / 2 + t / 2 + (i * (w - t)) / nx, 0, 0, t, h, d, c); for (let j = 0; j <= ny; j++) p.box(0, (j * (h - t)) / ny, 0, w, t, d, c); },
  wire(p, w, h, d, c) { p.legs(w, d, h, 0.025, c, 0); const n = Math.max(2, Math.round(h / 0.4)); for (let i = 1; i <= n; i++) p.box(0, (i * h) / n - 0.03, 0, w, 0.02, d, tint(c, 0.12)); },
  rack(p, w, h, d, c) { for (const s of [-1, 1]) { p.box(s * (w / 2 - 0.02), 0, 0, 0.03, h, 0.03, c); p.box(s * (w / 2 - 0.02), 0, 0, 0.03, 0.03, d, c); } p.box(0, h - 0.03, 0, w, 0.03, 0.03, c); const cl = ['#26272b', '#6e7683', '#b9b2a4', '#3b4a3f', '#1d1e22', '#7d5a45'], n = Math.floor((w - 0.12) / 0.07); for (let i = 0; i < n; i++) p.soft(-w / 2 + 0.09 + i * 0.07, h * 0.36 + (i % 3) * 0.05, 0, 0.05, h * 0.6 - (i % 3) * 0.05, Math.min(d, 0.46) * 0.9, cl[i % 6], 0.02); },
  cart(p, w, h, d, c) { p.legs(w, d, h, 0.02, METAL, 0); for (const y of [0.12, h * 0.48, h * 0.84]) { p.box(0, y, 0, w, 0.015, d, c); for (const s of [-1, 1]) { p.box(0, y, s * (d / 2 - 0.006), w, 0.08, 0.012, c); p.box(s * (w / 2 - 0.006), y, 0, 0.012, 0.08, d, c); } } },
  tv(p, w, h, d, c, how) { const led = ledOf(how?.led), z = -d * 0.4; for (const s of [-1, 1]) { p.box(s * (w / 2 + 0.001), 0.01, z, 0.014, h - 0.02, 0.01, led); p.box(0, s < 0 ? -0.006 : h - 0.008, z, w - 0.02, 0.014, 0.01, led); } /* the LED strip behind it, just showing round the edge */ p.box(0, 0, 0, w, h, d * 0.7, '#0e0f12'); p.box(0, 0.012, d * 0.36, w - 0.02, h - 0.024, 0.004, '#1d2430'); },
  tvstandup(p, w, h, d, c) { p.box(0, 0, 0, w * 0.4, 0.015, d, DARK); p.box(0, 0.01, 0, 0.05, 0.08, 0.05, DARK); p.box(0, 0.08, 0, w, h - 0.08, 0.04, '#0e0f12'); p.box(0, 0.09, 0.022, w - 0.02, h - 0.1, 0.004, '#1d2430'); },
  rug(p, w, h, d, c) { p.box(0, 0, 0, w, h, d, c); p.box(0, h, 0, w * 0.92, 0.002, d * 0.92, tint(c, 0.25)); p.box(0, h + 0.002, 0, w * 0.86, 0.002, d * 0.86, c); },
  roundrug(p, w, h, d, c) { p.cyl(0, 0, 0, Math.min(w, d) / 2, h, c, Math.min(w, d) / 2, 40); },
  lamp(p, w, h, d, c) { const r = Math.min(w, d) / 2; p.cyl(0, 0, 0, r * 0.7, 0.025, DARK); p.cyl(0, 0.02, 0, 0.012, h * 0.85, DARK, 0.012, 8); p.cyl(0, h * 0.8, 0, r, h * 0.2, c, r * 0.75); const glow = new THREE.Color('#ffe0a0').multiplyScalar(1.6); p.cyl(0, h * 0.8 - 0.003, 0, r * 0.93, 0.004, glow, r * 0.93, 24); p.cyl(0, h - 0.002, 0, r * 0.69, 0.003, glow, r * 0.69, 24); },
  plant(p, w, h, d, c) { const r = Math.min(w, d) / 2; p.cyl(0, 0, 0, r * 0.45, h * 0.24, '#c9c3b6', r * 0.58); p.cyl(0, h * 0.2, 0, 0.018, h * 0.4, '#6b4f35', 0.012, 7); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * (0.25 + (i % 3) * 0.2); p.ball(Math.cos(a) * q, h * (0.5 + (i % 5) * 0.085), Math.sin(a) * q, r * 0.42, i % 2 ? c : shade(c, 0.8), 0.7); } },
  mirror(p, w, h, d, c) { p.box(0, 0, -0.005, w, h, d * 0.8, c); p.box(0, 0.03, d * 0.4, w - 0.06, h - 0.06, 0.006, '#cfdbe3'); },
  wallmirror(p, w, h, d, c) { // hung flat on the wall: a thin frame, the glass, two slanted lines of light
    const f = Math.min(0.03, w * 0.06), W = w - f * 2, H = h - f * 2, z = d * 0.3; p.box(0, 0, -d * 0.1, w, h, d * 0.8, c); p.box(0, f, z, W, H, 0.004, '#cfdbe3'); shine(p, W, H, h / 2, z + 0.003);
  },
  roundmirror(p, w, h, d, c) { // round, or oval when it is taller than wide
    const f = Math.min(0.025, w * 0.06), disc = (W, H, t, z, k) => p.raw(new THREE.CylinderGeometry(1, 1, t, 56).rotateX(Math.PI / 2).scale(W / 2, H / 2, 1).translate(0, h / 2, z), k);
    disc(w, h, d * 0.8, -d * 0.1, c); disc(w - f * 2, h - f * 2, 0.004, d * 0.3 + 0.002, '#cfdbe3'); shine(p, w * 0.62, h * 0.62, h / 2, d * 0.3 + 0.005);
  },
  ac(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d, c, 0.03); for (let i = 0; i < 6; i++) p.box(0, h * 0.55 + i * h * 0.06, d / 2 + 0.002, w * 0.8, 0.008, 0.006, shade(c, 0.6)); },
  minifridge(p, w, h, d, c, a = 0) { // one door, a thin worktop, a recessed grip along the door's side
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.cyl(x * (w / 2 - 0.04), 0, z * (d / 2 - 0.06), 0.014, 0.02, DARK);
    if (a) { chilled(p, 'minifridge', w, h - 0.02, d, c, 0.02, -0.025, d - 0.05, [[0.035, h - 0.06]], 0.048, a); p.box(0, h - 0.02, -0.01, w, 0.02, d - 0.02, shade(c, 0.9)); return; }
    p.box(0, 0.02, -0.025, w, h - 0.04, d - 0.05, shade(c, 0.8)); p.box(0, h - 0.02, -0.01, w, 0.02, d - 0.02, shade(c, 0.9)); p.box(0, 0.035, d / 2 - 0.024, w, h - 0.06, 0.048, c);
    p.box(-w * 0.45, h * 0.52, d / 2 - 0.003, 0.016, h * 0.3, 0.006, METAL);
  },
  fridge(p, w, h, d, c, a = 0) { if (a) { chilled(p, 'fridge', w, h, d, c, 0.03, -0.02, d - 0.07, [[0.05, h * 0.66], [h * 0.73, h * 0.27]], 0.06, a); return; } p.box(0, 0.03, -0.02, w, h - 0.03, d - 0.07, shade(c, 0.8)); p.box(0, 0.05, d / 2 - 0.035, w, h * 0.66, 0.06, c); p.box(0, h * 0.73, d / 2 - 0.035, w, h * 0.27, 0.06, c); for (const [y, l] of [[h * 0.4, h * 0.28], [h * 0.76, h * 0.16]]) p.box(-w * 0.4, y, d / 2 + 0.02, 0.025, l, 0.03, METAL); },
  stove(p, w, h, d, c, a = 0) {
    const b = h > 1 ? h - 0.92 : 0, t = h - b, lo = t * 0.24, hi = t * 0.76, z = d / 2 - 0.02, part = (x, y, q, W, H, D, k) => p.raw(new THREE.BoxGeometry(W, H, D).translate(x, y + H / 2, q).rotateX(a * 1.5).translate(0, lo, z), k); // the door, hinged along its bottom edge
    if (a) { p.box(0, 0.04, -0.01, w, lo - 0.04, d - 0.05, c); p.box(0, hi, -0.01, w, t - 0.01 - hi, d - 0.05, c); for (const s of [-1, 1]) p.box(s * (w / 2 - 0.025), lo, -0.01, 0.05, hi - lo, d - 0.05, c); p.box(0, lo, -d / 2 + 0.03, w - 0.1, hi - lo, 0.03, '#3b3b40'); for (const [y] of RACKS) { for (let i = 0; i < 11; i++) p.box(0, y - 0.006, -d / 2 + 0.07 + (i * (d - 0.15)) / 10, w - 0.1, 0.006, 0.005, '#b9bec4'); for (const s of [-1, 1]) p.box(s * (w / 2 - 0.06), y - 0.008, -0.01, 0.006, 0.006, d - 0.12, '#b9bec4'); } }
    else p.box(0, 0.04, -0.01, w, t - 0.05, d - 0.05, c); p.box(0, t - 0.015, 0, w, 0.02, d, '#151517'); part(0, 0, 0, w * 0.94, t * 0.5, 0.03, shade(c, 1.4)); part(0, t * 0.08, 0.017, w * 0.66, t * 0.27, 0.004, '#08080a'); part(0, t * 0.46, 0.035, w * 0.82, 0.02, 0.025, METAL); for (const x of [-0.24, 0.24]) for (const z of [-0.2, 0.22]) p.cyl(x * w, t, z * d, 0.085, 0.02, '#2d2d31'); for (let i = 0; i < 5; i++) p.box((i - 2) * w * 0.17, t * 0.89, d / 2, 0.035, 0.035, 0.03, METAL); if (b) p.box(0, t, -d / 2 + 0.03, w, b, 0.05, c); },
  counter(p, w, h, d, c, how = 0) { // how: how far the doors are open, or [doors, [each drawer]]
    const [a, D] = Array.isArray(how) ? how : [how, []]; p.box(0, 0, -0.03, w, 0.1, d - 0.1, shade(c, 0.5)); if (a) { opened(p, 'counter', w, h, d - 0.04, c, 0.1, h - 0.21, Math.max(1, Math.round(w / 0.42)), a); p.box(0, h - 0.21, -0.01, w, 0.17, d - 0.04, shade(c, 0.9)); } else p.box(0, 0.1, -0.01, w, h - 0.14, d - 0.04, shade(c, 0.9)); const n = Math.max(1, Math.round(w / 0.42)), cw = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + cw * (i + 0.5); const L = (D[i] || 0) * d * 0.6; p.box(x, h - 0.2, d / 2 - 0.028 + L, cw - 0.016, 0.13, 0.016, c); if (L > 0.004) tray(p, x, h - 0.2, d / 2 - 0.03, cw - 0.016, 0.13, L, c); if (a) continue; p.box(x, 0.13, d / 2 - 0.028, cw - 0.016, h - 0.36, 0.016, c); p.box(x, 0.19, d / 2 - 0.018, cw - 0.12, h - 0.48, 0.008, tint(c, 0.12)); } p.box(0, h - 0.04, 0, w, 0.04, d, '#33343a'); },
  sinkcounter(p, w, h, d, c, a = 0) { SHAPES.counter(p, w, h, d, c, a); if (Array.isArray(a) ? a[0] : a) pipes(p, w * 0.12, h - 0.21, -d / 2 + 0.014); p.box(w * 0.12, h, 0.02, 0.54, 0.006, 0.4, '#b9bec4'); p.box(w * 0.12, h + 0.006, 0.02, 0.46, 0.003, 0.32, '#777c83'); p.cyl(w * 0.12, h, -0.2, 0.014, 0.2, '#c4c8cd', 0.014, 8); p.box(w * 0.12, h + 0.19, -0.13, 0.024, 0.02, 0.16, '#c4c8cd'); },
  upper(p, w, h, d, c, a = 0) { if (a) { opened(p, 'upper', w, h, d, c, 0, h, Math.max(1, Math.round(w / 0.45)), a); return; } p.box(0, 0, -0.01, w, h, d - 0.02, shade(c, 0.88)); const n = Math.max(1, Math.round(w / 0.45)), cw = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + cw * (i + 0.5); p.box(x, 0.01, d / 2 - 0.01, cw - 0.014, h - 0.02, 0.018, c); p.box(x, 0.07, d / 2, cw - 0.13, h - 0.14, 0.008, tint(c, 0.12)); } },
  /* kitchen */
  dishrack(p, w, h, d, c) { const t = 0.008; p.box(0, 0, 0, w, 0.02, d, tint(c, 0.3)); for (const s of [-1, 1]) { p.box(s * (w / 2 - t), 0.02, 0, t, h * 0.55, t, c); p.box(0, h * 0.5, s * (d / 2 - t / 2), w, t, t, c); p.box(s * (w / 2 - t / 2), h * 0.5, 0, t, t, d, c); for (const q of [-1, 1]) p.box(s * (w / 2 - t / 2), 0.02, q * (d / 2 - t / 2), t, h * 0.5, t, c); } const n = Math.max(3, Math.floor(w / 0.055)); for (let i = 1; i < n; i++) p.box(-w / 2 + (i * w) / n, 0.02, 0, 0.004, h * 0.3, d * 0.9, c); for (let i = 0; i < 4; i++) p.raw(new THREE.CylinderGeometry(Math.min(h * 0.46, d * 0.42), Math.min(h * 0.46, d * 0.42), 0.012, 24).rotateZ(Math.PI / 2 - 0.12).translate(-w * 0.3 + i * w * 0.13, h * 0.5 + 0.02, 0), i % 2 ? '#dfe6ea' : '#fbfaf6'); },
  airer(p, w, h, d, c) { const t = 0.018; for (const s of [-1, 1]) for (const q of [-1, 1]) p.raw(new THREE.CylinderGeometry(t / 2, t / 2, Math.hypot(h, d * 0.94), 8).rotateX(q * Math.atan2(d * 0.94, h)).translate(s * (w / 2 - t), h / 2, 0), c); for (let i = 0; i < 9; i++) p.box(0, h - 0.02, -d / 2 + 0.02 + (i * (d - 0.04)) / 8, w, 0.01, 0.01, c); for (const s of [-1, 1]) p.box(s * (w / 2 - t / 2), h - 0.022, 0, t, 0.018, d, c); p.box(0, h * 0.3, d * 0.19, w, 0.012, 0.012, c); p.box(0, h * 0.3, -d * 0.19, w, 0.012, 0.012, c); },
  spinrack(p, w, h, d, c) { // a rotary spice rack: round tiers of jars on a turning post
    const R = Math.min(w, d) / 2, n = Math.max(1, Math.round(h / 0.14)), t = 0.01, base = 0.02, g = (h - base - 0.03) / n, m = Math.max(5, Math.floor((Math.PI * 2 * (R - 0.027)) / 0.05)), sp = ['#b5483a', '#c99c2e', '#6b7d3a', '#7d4a2a', '#d8b46a', '#a83e22', '#51606b'];
    p.cyl(0, 0, 0, R * 0.9, base, shade(c, 0.6), R * 0.9, 28); p.cyl(0, base, 0, 0.013, h - base - 0.02, c, 0.013, 12); p.ball(0, h - 0.016, 0, 0.016, c);
    for (let i = 0; i < n; i++) { const y = base + i * g, q = Math.min(0.085, g - 0.045); p.cyl(0, y, 0, R, t, c, R, 28); p.raw(new THREE.TorusGeometry(R - 0.003, 0.003, 6, 32).rotateX(Math.PI / 2).translate(0, y + 0.035, 0), c); for (let j = 0; j < m; j++) { const a = ((j + (i % 2) / 2) * Math.PI * 2) / m, x = Math.sin(a) * (R - 0.027), z = Math.cos(a) * (R - 0.027); p.cyl(x, y + t, z, 0.02, q, sp[(i * 3 + j) % 7], 0.02, 10); p.cyl(x, y + t + q, z, 0.021, 0.016, '#2b2b2e', 0.021, 10); } }
  },
  spice(p, w, h, d, c) { const n = Math.max(1, Math.round(h / 0.13)), t = 0.012, lid = ['#2b2b2e', '#b98a55'], sp = ['#b5483a', '#c99c2e', '#6b7d3a', '#7d4a2a', '#d8b46a', '#a83e22', '#51606b']; for (const s of [-1, 1]) p.box(s * (w / 2 - t / 2), 0, 0, t, h, d, c); p.box(0, 0, -d / 2 + 0.004, w, h, 0.008, shade(c, 0.8)); for (let i = 0; i < n; i++) { const y = (i * h) / n, m = Math.max(1, Math.floor((w - 0.04) / 0.055)); p.box(0, y, 0, w, t, d, c); p.box(0, y + 0.035, d / 2 - 0.004, w, 0.01, 0.008, c); for (let j = 0; j < m; j++) { const x = -w / 2 + 0.02 + ((j + 0.5) * (w - 0.04)) / m, q = Math.min(0.08, h / n - 0.05); p.cyl(x, y + t, 0, 0.021, q, sp[(i * 3 + j) % 7], 0.021, 10); p.cyl(x, y + t + q, 0, 0.022, 0.016, lid[i % 2], 0.022, 10); } } },
  induction(p, w, h, d, c) { // portable induction cooktop: a slim body, black glass, one or two marked rings, touch controls along the front
    const n = w > 0.45 ? 2 : 1, g = 0.006, cw = w / n, zc = -d * 0.1, R = Math.min(cw * 0.4, d * 0.36), line = '#c9ced4';
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.cyl(x * (w / 2 - 0.035), 0, z * (d / 2 - 0.035), 0.012, 0.01, '#111214');
    p.soft(0, 0.008, 0, w * 0.97, h - g - 0.008, d * 0.97, shade(c, 1.6), 0.008); p.box(0, h - g, 0, w, g, d, c);
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * cw; for (const [r, t] of [[R, 0.0022], [R * 0.55, 0.0014]]) p.raw(new THREE.RingGeometry(r - t * 2, r, 40).rotateX(-Math.PI / 2).translate(x, h + 0.0006, zc), line);
      p.box(x, h, zc, 0.022, 0.0006, 0.0018, line); p.box(x, h, zc, 0.0018, 0.0006, 0.022, line);
      p.box(x, h, d * 0.4, 0.05, 0.0006, 0.016, '#e0402c'); p.box(x - 0.05, h, d * 0.4, 0.012, 0.0006, 0.002, line); p.box(x + 0.05, h, d * 0.4, 0.012, 0.0006, 0.002, line); p.box(x + 0.05, h, d * 0.4, 0.002, 0.0006, 0.012, line);
    }
  },
  griddle(p, w, h, d, c) { // countertop flat top griddle: steel body on feet, a dark plate with a guard on three sides, knobs and a grease drawer in front
    const top = h * PLATE, foot = h * 0.12, lip = d * 0.13, g = 0.008, pd = d - lip - g, pz = -d / 2 + g + pd / 2, n = w > 0.6 ? 2 : 1, F = d / 2 - 0.02;
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.cyl(x * (w / 2 - 0.04), 0, z * (d / 2 - 0.05), 0.016, foot, '#1a1a1c', 0.02, 14);
    p.box(0, foot, -0.01, w, top - foot - 0.012, d - 0.02, c); p.box(0, top - 0.012, pz, w - g * 2, 0.012, pd, '#2b2c2f'); p.box(0, top - 0.012, d / 2 - lip / 2, w, 0.006, lip, shade(c, 0.8));
    p.box(0, top - 0.012, -d / 2 + g / 2, w, h - top + 0.012, g, c); for (const s of [-1, 1]) p.box(s * (w / 2 - g / 2), top - 0.012, pz, g, h - top + 0.012, pd, c);
    p.box(0, top - 0.006, d / 2 - lip + 0.012, w * 0.82, 0.001, 0.018, '#17181a');
    const mid = foot + (top - foot) * 0.52; p.box(0, foot + 0.012, F, w * 0.3, (top - foot) * 0.3, 0.012, shade(c, 0.88)); p.box(0, foot + (top - foot) * 0.2, F + 0.008, w * 0.12, 0.01, 0.012, '#1a1a1c');
    for (let i = 0; i < n; i++) { const x = n > 1 ? (i - 0.5) * w * 0.56 : w * 0.3; p.raw(new THREE.CylinderGeometry(0.021, 0.024, 0.02, 24).rotateX(Math.PI / 2).translate(x, mid, F + 0.01), '#1a1a1c'); p.box(x, mid + 0.004, F + 0.0195, 0.003, 0.014, 0.001, '#f1f1ee'); p.raw(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 12).rotateX(Math.PI / 2).translate(x - 0.05, mid + 0.012, F + 0.003), '#e0402c'); p.raw(new THREE.CylinderGeometry(0.005, 0.005, 0.006, 12).rotateX(Math.PI / 2).translate(x - 0.05, mid - 0.01, F + 0.003), '#3f9d52'); }
  },
  airfryer(p, w, h, d, c) { p.soft(0, 0, -d * 0.04, w, h, d * 0.9, c, Math.min(w, d) * 0.28); p.soft(0, h * 0.1, d * 0.36, w * 0.8, h * 0.45, d * 0.12, shade(c, 1.5), 0.02); p.soft(0, h * 0.28, d * 0.45, w * 0.16, h * 0.12, d * 0.1, METAL, 0.01); p.box(0, h * 0.68, d * 0.405, w * 0.42, h * 0.14, 0.01, '#5fb7d6'); },
  pot(p, w, h, d, c) { const R = Math.min(w * 0.4, d / 2); p.cyl(0, 0, 0, R, h * 0.76, c, R, 28); p.cyl(0, h * 0.76, 0, R * 1.03, h * 0.05, shade(c, 1.15), R * 1.03, 28); p.cyl(0, h * 0.81, 0, R, h * 0.06, shade(c, 0.9), R * 0.5, 28); p.cyl(0, h * 0.87, 0, 0.016, h * 0.13, DARK, 0.022, 12); for (const s of [-1, 1]) p.box(s * (R + (w / 2 - R) / 2), h * 0.55, 0, w / 2 - R + 0.01, 0.014, R * 0.7, DARK); },
  pan(p, w, h, d, c) { const R = Math.min(d, w * 0.6) / 2; p.cyl(-w / 2 + R, 0, 0, R * 0.82, h, c, R, 30); p.cyl(-w / 2 + R, h * 0.94, 0, R * 0.9, h * 0.07, shade(c, 0.55), R * 0.9, 30); p.box(-w / 2 + 2 * R + (w - 2 * R) / 2 - 0.01, h * 0.72, 0, w - 2 * R + 0.02, h * 0.28, 0.026, DARK); },
  pots(p, w, h, d, c) { // a pot, a saucepan and a frying pan, side by side
    const at = (x0, z0) => { const q = {}; for (const f of ['box', 'cyl']) q[f] = (x, y, z, ...a) => p[f](x0 + x, y, z0 + z, ...a); return q; };
    SHAPES.pot(at(-w * 0.27, -d * 0.06), w * 0.46, h, d * 0.88, c); SHAPES.pot(at(w * 0.27, -d * 0.24), w * 0.42, h * 0.66, d * 0.52, tint(c, 0.15)); SHAPES.pan(at(w * 0.25, d * 0.27), w * 0.5, h * 0.24, d * 0.46, '#2c2d30');
  },
  console(p, w, h, d, c, how) { // TV console: an open shelf for boxes and speakers over a row of drawers, on short legs
    const [y0, y1] = consoleShelf(h), t = 0.022; p.legs(w - 0.06, d - 0.06, y0 * 0.32, 0.035, shade(c, 0.6)); const lo = y0 * 0.3; p.box(0, lo, 0, w, y0 - lo, d - 0.03, shade(c, 0.88)); fronts(p, BLOCK.console(w, h, d), c, outOf(how));
    p.box(0, y0 - 0.004, 0, w, 0.006, d - 0.01, tint(c, 0.08)); for (const s of [-1, 1]) p.box(s * (w / 2 - t / 2), y0, 0, t, y1 - y0, d - 0.01, c); p.box(0, y0, -d / 2 + 0.01, w - 2 * t, y1 - y0, 0.012, shade(c, 0.7)); p.box(0, y1, 0, w + 0.004, h - y1, d, c);
  },
  utensils(p, w, h, d, c) { // a rail on the wall with spatulas, a ladle, a whisk and spoons hanging off it
    const B = -d / 2, y = h - 0.02, n = Math.max(3, Math.round(w / 0.075)), z = B + d * 0.62, wood = '#b98a55', black = '#26272a';
    p.box(0, y - 0.018, B + 0.004, w, 0.036, 0.008, shade(c, 0.85)); p.raw(new THREE.CylinderGeometry(0.005, 0.005, w, 10).rotateZ(Math.PI / 2).translate(0, y, z), c); for (const s of [-1, 1]) p.box(s * (w / 2 - 0.01), y - 0.006, (B + z) / 2, 0.012, 0.012, z - B, c);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + ((i + 0.5) * w) / n, kind = i % 5, l = (h - 0.04) * [0.96, 0.88, 0.92, 0.84, 0.94][kind], k = [black, METAL, wood, METAL, wood][kind], top = y - 0.022, end = top - l + 0.02, neck = end + l * 0.3;
      p.box(x, y - 0.024, z, 0.004, 0.03, 0.004, c); p.box(x, neck, z, 0.011, top - neck, 0.007, k);
      if (kind === 0) p.box(x, end, z, 0.06, l * 0.3, 0.005, k); else if (kind === 1) p.ball(x, end + 0.03, z + 0.004, 0.032, k, 0.8); else if (kind === 3) { for (const a of [0, 1, 2]) p.raw(new THREE.TorusGeometry(0.024, 0.0014, 5, 18).scale(1, (l * 0.3) / 0.048, 1).rotateY((a * Math.PI) / 3).translate(x, end + l * 0.15, z), k); } else p.raw(new THREE.SphereGeometry(0.027, 12, 8).scale(1, 1.5, 0.28).translate(x, end + 0.045, z), k);
    }
  },
  sconce(p, w, h, d, c) { // up-and-down wall light: a plate, an arm, a shade open at both ends with the bulb showing
    const B = -d / 2, R = Math.min(w / 2, d * 0.36), z = d / 2 - R, glow = new THREE.Color('#ffc36a').multiplyScalar(2.2); p.soft(0, h * 0.26, B, w * 0.62, h * 0.48, 0.016, c, 0.006); p.box(0, h * 0.46, (B + z) / 2, 0.02, 0.02, Math.max(0.01, z - B), c);
    p.raw(new THREE.CylinderGeometry(R, R, h * 0.86, 24, 1, true).translate(0, h / 2, z), c); p.raw(new THREE.CylinderGeometry(R * 0.93, R * 0.93, h * 0.84, 24, 1, true).scale(-1, 1, 1).translate(0, h / 2, z), '#ffe2ae'); for (const s of [0.13, 0.87]) p.cyl(0, h * s, z, R * 0.86, 0.006, glow, R * 0.86, 20);
  },
  globe(p, w, h, d, c) { // wall light with a round glass globe
    const B = -d / 2, R = Math.min(w / 2, d * 0.4, h * 0.34), z = d / 2 - R, glow = new THREE.Color('#ffd694').multiplyScalar(1.7); p.raw(new THREE.CylinderGeometry(w * 0.32, w * 0.32, 0.018, 24).rotateX(Math.PI / 2).translate(0, h * 0.3, B + 0.009), c); p.box(0, h * 0.3 - 0.007, (B + z) / 2, 0.014, 0.014, z - B, c); p.cyl(0, h * 0.3 - 0.007, z, 0.007, h * 0.12, c); p.cyl(0, h * 0.36, z, R * 0.45, 0.02, c, R * 0.5, 18); p.raw(new THREE.SphereGeometry(R, 22, 16).translate(0, h - R, z), glow);
  },
  panrack(p, w, h, d, c) { // a rail on the wall with pans and tools hanging off it
    p.box(0, h - 0.03, -d / 2 + 0.02, w, 0.025, 0.02, c); const n = Math.max(2, Math.round(w / 0.24)); for (let i = 0; i < n; i++) { const x = -w / 2 + (w * (i + 0.5)) / n, R = Math.min(w / n / 2.2, h * 0.24) * (i % 2 ? 0.82 : 1); p.box(x, h * 0.5, -d / 2 + 0.03, 0.022, h * 0.46, 0.012, DARK); p.raw(new THREE.CylinderGeometry(R, R * 0.86, Math.min(0.05, d * 0.6), 26).rotateX(Math.PI / 2).translate(x, R + (i % 2 ? h * 0.1 : 0), -d / 2 + 0.05), i % 2 ? '#8d9299' : '#2c2d30'); }
  },
  dishwasher(p, w, h, d, c) { const f = h > 0.6 ? 0.05 : 0.015; if (f > 0.02) for (const s of [-1, 1]) for (const q of [-1, 1]) p.ball(s * (w / 2 - 0.05), 0.025, q * (d / 2 - 0.06), 0.025, '#111'); p.box(0, f, -0.01, w, h - f - 0.03, d - 0.05, shade(c, 0.9)); p.box(0, h - 0.03, 0, w, 0.03, d, f > 0.02 ? '#b98a55' : c); p.box(0, f + 0.02, d / 2 - 0.03, w - 0.01, h * 0.76, 0.02, c); p.box(0, h * 0.84, d / 2 - 0.03, w - 0.01, h * 0.1, 0.022, '#2b2d31'); p.box(0, h * 0.77, d / 2 - 0.012, w * 0.7, 0.016, 0.022, METAL); p.box(w * 0.3, h * 0.875, d / 2 - 0.016, w * 0.16, h * 0.035, 0.004, '#5fb7d6'); },
  microwave(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d - 0.03, c, 0.012); p.box(-w * 0.12, h * 0.1, d / 2 - 0.014, w * 0.7, h * 0.8, 0.01, '#17181b'); p.box(w * 0.36, h * 0.1, d / 2 - 0.014, w * 0.2, h * 0.8, 0.01, shade(c, 0.75)); p.box(w * 0.36, h * 0.72, d / 2 - 0.008, w * 0.14, h * 0.1, 0.004, '#5fb7d6'); p.box(w * 0.225, h * 0.16, d / 2 - 0.002, 0.014, h * 0.68, 0.02, METAL); },
  toaster(p, w, h, d, c) { p.soft(0, 0.01, 0, w, h - 0.01, d, c, 0.03); for (const s of [-1, 1]) p.box(0, h - 0.004, s * d * 0.18, w * 0.7, 0.006, d * 0.13, '#17181b'); p.box(w / 2 - 0.004, h * 0.55, 0, 0.008, 0.02, d * 0.2, DARK); },
  coffee(p, w, h, d, c) { p.soft(0, 0, 0, w, h * 0.1, d, c, 0.01); p.soft(0, 0, -d * 0.3, w, h, d * 0.4, c, 0.015); p.soft(0, h * 0.72, 0, w, h * 0.28, d * 0.98, c, 0.015); p.cyl(0, h * 0.11, d * 0.16, Math.min(w, d) * 0.3, h * 0.42, '#5b6a72', Math.min(w, d) * 0.22, 20); p.cyl(0, h * 0.11, d * 0.16, Math.min(w, d) * 0.305, h * 0.2, '#3a241a', Math.min(w, d) * 0.29, 20); },
  kettle(p, w, h, d, c) { const R = Math.min(w * 0.36, d / 2), x = -w / 2 + R + w * 0.1; p.cyl(x, 0, 0, R, 0.02, DARK, R, 22); p.cyl(x, 0.02, 0, R * 0.98, h * 0.8, c, R * 0.7, 22); p.ball(x, h * 0.86, 0, R * 0.7, c, 0.35); p.cyl(x, h * 0.9, 0, 0.012, h * 0.1, DARK, 0.016, 10); p.box(-w / 2 + w * 0.08, h * 0.62, 0, w * 0.16, 0.03, 0.03, c); p.box(w / 2 - 0.012, h * 0.2, 0, 0.024, h * 0.58, 0.026, DARK); for (const y of [0.2, 0.74]) p.box(w / 2 - (w / 2 - x) / 3, h * y, 0, ((w / 2 - x) * 2) / 3, 0.022, 0.022, DARK); },
  knives(p, w, h, d, c) { p.soft(0, 0, -d * 0.05, w, h * 0.62, d * 0.9, c, 0.01); for (let i = 0; i < 6; i++) p.box(-w * 0.3 + (i % 3) * w * 0.3, h * 0.6, -d * 0.25 + (i > 2 ? d * 0.3 : 0), w * 0.12, h * (i > 2 ? 0.3 : 0.4), 0.022, '#1d1e22'); },
  bin(p, w, h, d, c) { p.soft(0, 0, 0, w * 0.94, h * 0.9, d * 0.94, c, 0.04); p.soft(0, h * 0.9, 0, w, h * 0.1, d, shade(c, 0.6), 0.03); p.box(0, 0.01, d / 2 - 0.012, w * 0.4, 0.02, 0.024, DARK); },
  basket(p, w, h, d, c) { // slatted sides, wider at the top, with clothes in it
    const t = 0.008, k = 0.84, rim = 0.022; p.box(0, 0, 0, w * k, 0.012, d * k, shade(c, 0.9));
    const wall = (L, off, turn) => { const m = Math.max(4, Math.round(L / 0.04)), lean = Math.atan2(off * (1 - k), h); for (let i = 0; i <= m; i++) p.raw(new THREE.BoxGeometry(0.014, h - rim, t).rotateX(lean).translate((-L / 2 + 0.012 + (i * (L - 0.024)) / m) * 0.92, (h - rim) / 2, (off * (1 + k)) / 2 - t / 2).rotateY(turn), c); };
    wall(w, d / 2, 0); wall(w, d / 2, Math.PI); wall(d, w / 2, Math.PI / 2); wall(d, w / 2, -Math.PI / 2);
    for (const s of [-1, 1]) { p.box(0, h - rim, s * (d / 2 - 0.009), w, rim, 0.018, c); p.box(s * (w / 2 - 0.009), h - rim, 0, 0.018, rim, d, c); }
    p.soft(-w * 0.14, 0.02, 0, w * 0.5, h * 0.62, d * 0.68, '#8fa3b5', 0.05); p.soft(w * 0.17, 0.02, d * 0.05, w * 0.42, h * 0.54, d * 0.6, '#d9d3c6', 0.05); p.soft(w * 0.02, h * 0.4, -d * 0.1, w * 0.4, h * 0.34, d * 0.4, '#b5705f', 0.04);
  },
  hamper(p, w, h, d, c) { const n = Math.max(1, Math.round(w / 0.36)); p.soft(0, 0, 0, w * 0.97, h - 0.03, d * 0.97, c, 0.03); p.soft(0, h - 0.04, 0, w, 0.04, d, shade(c, 0.78), 0.014); for (let i = 1; i < n; i++) p.box(-w / 2 + (i * w) / n, 0.03, d / 2 - 0.012, 0.008, h - 0.08, 0.008, shade(c, 0.65)); for (const s of [-1, 1]) p.box(s * (w / 2 - 0.008), h * 0.72, 0, 0.016, 0.03, d * 0.36, shade(c, 0.6)); },
  laptop(p, w, h, d, c) { const b = Math.min(d * 0.72, 0.26), z = d / 2 - b / 2; p.soft(0, 0, z, w, 0.018, b, c, 0.006); p.box(0, 0.018, z - b * 0.14, w * 0.88, 0.002, b * 0.48, '#1c1d20'); p.box(0, 0.018, z + b * 0.3, w * 0.34, 0.002, b * 0.26, shade(c, 0.85)); const L = Math.hypot(h - 0.02, d - b), t = -Math.atan2(d - b - 0.012, h - 0.02), y = h / 2 + 0.008, zz = -d / 2 + (d - b) / 2 + 0.006; p.raw(new THREE.BoxGeometry(w, L, 0.008).rotateX(t).translate(0, y, zz), c); p.raw(new THREE.BoxGeometry(w * 0.95, L * 0.92, 0.002).rotateX(t).translate(0, y + 0.002, zz + 0.006), '#1d2a3d'); },
  keyboard(p, w, h, d, c, flip) { const mouse = w > 0.45, kw = mouse ? w - 0.1 : w, x0 = -w / 2 + kw / 2; p.soft(x0, 0, 0, kw, h * 0.7, d, c, 0.006); const n = Math.round(kw / 0.022); for (let r = 0; r < 4; r++) for (let i = 0; i < n; i++) p.box(x0 - kw / 2 + 0.008 + ((i + 0.5) * (kw - 0.016)) / n, h * 0.7, -d / 2 + ((r + 0.5) * d) / 5.4 + 0.006, (kw / n) * 0.72, h * 0.3, d * 0.13, '#2f3136'); p.box(x0, h * 0.7, d / 2 - 0.016, kw * 0.4, h * 0.3, d * 0.13, '#2f3136'); if (mouse) p.soft(w / 2 - 0.032, 0, 0, 0.062, h, Math.min(0.11, d), c, 0.014); },
  screen(p, w, h, d, c, a = 0) { // a case along the top with the screen hanging out of it
    const H = Math.min(0.1, h * 0.3), len = Math.max(0.012, (h - H) * (1 - a)), y = h - H - len, m = Math.min(0.05, len / 3);
    p.soft(0, h - H, 0, w, H, d, '#e4e4e0', 0.02); p.box(0, y, -d * 0.1, w - 0.06, len, 0.012, '#17181b'); p.box(0, y + m, -d * 0.1 + 0.008, w - 0.16, len - m, 0.004, c); p.box(0, Math.max(0, y - 0.012), -d * 0.1, w - 0.05, 0.026, 0.03, '#2a2b2e');
  },
  projector(p, w, h, d, c, wall = 0) { // lens to the front; on a wall it sits on a small bracket
    const r = Math.min(w, h) * 0.3; if (wall) { p.box(0, 0, -d / 2 + 0.006, w * 0.55, h, 0.012, DARK); p.box(0, 0, 0, w * 0.6, 0.01, d * 0.96, DARK); }
    p.soft(0, 0.01, 0.006, w, h - 0.012, d - 0.02, c, Math.min(0.03, h * 0.25)); p.raw(new THREE.CylinderGeometry(r, r, 0.03, 24).rotateX(Math.PI / 2).translate(w * 0.2, h * 0.52, d / 2 - 0.015), '#1c1d20'); p.raw(new THREE.CylinderGeometry(r * 0.68, r * 0.68, 0.032, 24).rotateX(Math.PI / 2).translate(w * 0.2, h * 0.52, d / 2 - 0.0155), '#5b7fa6');
    for (let i = 0; i < 5; i++) p.box(-w * 0.24, h * (0.28 + i * 0.1), d / 2 - 0.006, w * 0.3, h * 0.04, 0.006, shade(c, 0.45));
  },
  projstand(p, w, h, d, c) { const R = Math.min(w, d) * 0.46; p.box(0, h - 0.018, 0, w, 0.018, d, c); p.cyl(0, h * 0.18, 0, 0.013, h * 0.8, DARK, 0.013, 12); p.cyl(0, h * 0.42, 0, 0.022, 0.05, DARK, 0.022, 12); for (let i = 0; i < 3; i++) { const a = (i * Math.PI * 2) / 3, L = Math.hypot(R, h * 0.36); p.raw(new THREE.CylinderGeometry(0.009, 0.009, L, 8).rotateX(-Math.atan2(R, h * 0.36)).translate(0, h * 0.18, R / 2).rotateY(a), DARK); } },
  cooler(p, w, h, d, c, a = 0) { // hard cooler: body, white lid, latches, carry handles, drain plug. a: how far the lid is open, with beer cans in ice under it
    const b = h * 0.76; if (a) {
      const W = w * 0.95, D = d * 0.93, t = 0.032, ice = b * 0.74, r = seeded(7); p.soft(0, 0, 0, W, ice, D, c, 0.03); for (const s of [-1, 1]) { p.box(s * (W / 2 - t / 2), ice * 0.8, 0, t, b - ice * 0.8 - 0.012, D - 0.02, c); p.box(0, ice * 0.8, s * (D / 2 - t / 2), W - 0.02, b - ice * 0.8 - 0.012, t, c); p.box(s * (W / 2 - t / 2 - 0.004), ice, 0, t, b - ice, D - 0.028, WHITE); p.box(0, ice, s * (D / 2 - t / 2 - 0.004), W - 0.028, b - ice, t, WHITE); }
      p.raw(new RoundedBoxGeometry(w * 0.98, h - b, d * 0.98, 2, 0.025).translate(0, (h - b) / 2, d * 0.49).rotateX(-a * 1.85).translate(0, b, -d * 0.49), WHITE); const iw = W - 2 * t - 0.01, id = D - 2 * t - 0.01; p.box(0, ice - 0.006, 0, iw + 0.01, 0.012, id + 0.01, '#d3e8f2');
      const nx = Math.max(2, Math.floor(iw / 0.098)), nz = Math.max(1, Math.floor(id / 0.098)), put = (g, x, y, z, e, k) => p.raw(g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(e).setPosition(x, y, z)), k), CAN = '#c99c2e';
      for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = ((i + 0.5) / nx - 0.5) * iw + (r() - 0.5) * 0.016, z = ((j + 0.5) / nz - 0.5) * id + (r() - 0.5) * 0.016, e = new THREE.Euler((r() - 0.5) * 0.5, r() * 6, (r() - 0.5) * 0.5), y = ice - 0.03 + r() * 0.02; for (const [r1, r2, y0, l, k] of [[0.0325, 0.0325, 0, 0.1, CAN], [0.0329, 0.0329, 0.03, 0.036, WHITE], [0.0333, 0.0333, 0.041, 0.014, CAN], [0.026, 0.0325, 0.1, 0.01, METAL], [0.022, 0.022, 0.1095, 0.001, shade(METAL, 0.75)]]) put(new THREE.CylinderGeometry(r1, r2, l, 18).translate(0, y0 + l / 2 - 0.04, 0), x, y, z, e, k); }
      for (let i = 0, n = Math.round(iw * id * 620); i < n; i++) put(new THREE.BoxGeometry(0.03, 0.026, 0.028), (r() - 0.5) * (iw - 0.03), ice + r() * 0.014, (r() - 0.5) * (id - 0.03), new THREE.Euler(r() * 3, r() * 3, r() * 3), ['#eef8fd', '#d9edf6', '#ffffff', '#c8e2ef'][Math.floor(r() * 4)]);
    } else { p.soft(0, 0, 0, w * 0.95, b, d * 0.93, c, 0.03); p.soft(0, b, 0, w * 0.98, h - b, d * 0.98, WHITE, 0.025); } for (const s of [-1, 1]) { p.box(s * w * 0.27, b - 0.035, d * 0.475, 0.035, 0.07, 0.014, DARK); p.box(s * (w * 0.49 - 0.004), b * 0.62, 0, 0.02, 0.03, d * 0.46, DARK); }
    p.raw(new THREE.CylinderGeometry(0.014, 0.014, 0.012, 12).rotateX(Math.PI / 2).translate(w * 0.38, 0.05, d * 0.468), WHITE);
  },
  beers(p, w, h, d, c) { const nx = Math.max(1, Math.round(w / 0.068)), nz = Math.max(1, Math.round(d / 0.068)), r = Math.min(w / nx, d / nz) * 0.47; for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) { const x = -w / 2 + (w * (i + 0.5)) / nx, z = -d / 2 + (d * (j + 0.5)) / nz; p.raw(new THREE.LatheGeometry([[0, 0], [0.92, 0], [1, 0.02], [1, 0.54], [0.93, 0.61], [0.62, 0.7], [0.46, 0.78], [0.41, 0.93], [0.46, 0.94], [0.46, 0.965], [0, 0.965]].map(([a, b]) => new THREE.Vector2(a * r, b * h)), 18).translate(x, 0, z), '#5f3212'); p.cyl(x, h * 0.16, z, r + 0.0009, h * 0.3, c, r + 0.0009, 18); p.cyl(x, h * 0.8, z, r * 0.5, h * 0.06, c, r * 0.48, 18); p.cyl(x, h * 0.96, z, r * 0.52, h * 0.04, '#d8b04a', r * 0.49, 18); }
    if (nx === 3 && nz === 2 && h > 0.18) { const k = '#8a5a34', t = 0.004; p.box(0, 0, 0, w, t, d, k); for (const s of [-1, 1]) { p.box(0, 0, s * (d / 2 - t / 2), w, h * 0.4, t, c); p.box(s * (w / 2 - t / 2), 0, 0, t, h * 0.4, d, c); } p.box(0, 0, 0, w * 0.98, h * 0.86, t, k); p.box(0, h * 0.86, 0, w * 0.5, h * 0.14, t * 1.6, k); } }, // brown bottles; six of them come in a cardboard carrier
  books(p, w, h, d, c) { const cl = [c, '#3d5a6c', '#c9a24b', '#5d6b4e', '#d8d2c4', '#6e4a63']; let x = -w / 2; for (let i = 0; x < w / 2 - 0.012; i++) { const t = Math.min(w / 2 - x, 0.022 + ((i * 7) % 5) * 0.005); p.box(x + t / 2, 0, 0, t - 0.002, i % 4 === 1 ? h : h * (0.78 + ((i * 5) % 4) * 0.055), d * (0.86 + (i % 3) * 0.06), cl[i % 6]); x += t; } },
  plates(p, w, h, d, c) { const n = Math.max(2, Math.round(h / 0.016)), r = Math.min(w, d) / 2; for (let i = 0; i < n; i++) p.cyl(0, (i * h) / n, 0, r * 0.62, (h / n) * 0.9, i % 2 ? shade(c, 0.94) : c, r, 28); },
  mugs(p, w, h, d, c) { const n = Math.max(1, Math.round(w / 0.1)), m = Math.max(1, Math.round(d / 0.1)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const x = -w / 2 + (w * (i + 0.5)) / n, z = -d / 2 + (d * (j + 0.5)) / m, r = Math.min(w / n, d / m) * 0.36; p.cyl(x, 0, z, r, h, (i + j) % 2 ? tint(c, 0.5) : c, r, 18); p.cyl(x, h - 0.002, z, r * 0.86, 0.004, '#3a2a20', r * 0.86, 18); p.box(x + r + 0.008, h * 0.25, z, 0.02, h * 0.5, 0.012, (i + j) % 2 ? tint(c, 0.5) : c); } },
  utensildrawer(p, w, h, d, c, a = 0) { // a drawer unit of its own; the top drawer slides out (a: 0 shut, 1 open) and holds cutlery in a divided tray
    const t = 0.012, foot = h > 0.6 ? 0.05 : 0.006, H = h - foot - t, n = Math.max(1, Math.round(H / 0.2)), dh = H / n, y = h - t - dh, out = a * d * 0.62, body = shade(c, 0.88), z = -0.01, D = d - 0.02;
    for (const x of [-1, 1]) for (const q of [-1, 1]) p.cyl(x * (w / 2 - 0.03), 0, q * (d / 2 - 0.035), foot > 0.02 ? 0.014 : 0.01, foot, DARK);
    p.box(0, h - t, 0, w, t, d, c); p.box(0, foot, z, w, t, D, body); for (const s of [-1, 1]) p.box(s * (w / 2 - t / 2), foot, z, t, H, D, body); p.box(0, foot, -d / 2 + 0.006, w, H, 0.012, body);
    const face = (Y, q) => { p.box(0, Y + 0.004, q + d / 2 - 0.009, w - 0.006, dh - 0.008, 0.018, c); p.box(0, Y + dh * 0.55, q + d / 2 + 0.008, Math.min(0.13, w * 0.35), 0.012, 0.014, METAL); };
    for (let i = 0; i < n - 1; i++) { face(foot + i * dh, 0); p.box(0, foot + (i + 1) * dh - 0.004, z, w - 2 * t, 0.006, D, body); }
    const W = w - 2 * t - 0.008, L = d - 0.05, side = Math.min(dh * 0.62, 0.09), fy = y + 0.008, tray = shade(c, 1.12); face(y, out); p.box(0, fy, out - 0.005, W, 0.006, L, tray);
    for (const s of [-1, 1]) p.box(s * (W / 2 - 0.004), fy, out - 0.005, 0.008, side, L, tray); p.box(0, fy, out - L / 2, W, side, 0.008, tray); if (!a) return; // shut: nothing inside to draw
    const back = L * 0.24, m = Math.max(3, Math.round(W / 0.085)), cw = W / m, z0 = out - 0.005 - L / 2 + back, len = L - back - 0.03; p.box(0, fy, z0, W, side * 0.8, 0.005, tray); // a wide slot across the back, the rest side by side
    const lie = (x, q, l, head, k, hw) => { p.box(x, fy + 0.007, q, 0.009, 0.004, l * 0.72, k); if (head === 'spoon') p.raw(new THREE.SphereGeometry(1, 12, 6).scale(hw, 0.004, l * 0.16).translate(x, fy + 0.011, q - l * 0.42), k); else if (head === 'fork') { p.box(x, fy + 0.007, q - l * 0.38, hw * 1.7, 0.004, l * 0.07, k); for (const s of [-1, 0, 1]) p.box(x + s * hw * 0.7, fy + 0.007, q - l * 0.47, 0.003, 0.004, l * 0.14, k); } else p.box(x, fy + 0.007, q - l * 0.42, hw * 1.3, 0.004, l * 0.3, k); };
    for (let i = 0; i < m; i++) { const x = -W / 2 + cw * (i + 0.5); if (i) p.box(x - cw / 2, fy, z0 + (L - back) / 2 - 0.01, 0.005, side * 0.8, L - back - 0.02, tray); for (const s of [-1, 1]) lie(x + s * cw * 0.2, z0 + 0.012 + len * 0.55, Math.min(len * 0.86, 0.2), ['fork', 'knife', 'spoon'][i % 3], METAL, Math.min(0.01, cw * 0.13)); }
    p.box(0, fy + 0.007, z0 - back * 0.65, W * 0.6, 0.008, 0.012, '#b98a55'); p.raw(new THREE.SphereGeometry(1, 12, 6).scale(W * 0.09, 0.008, back * 0.2).translate(W * 0.32, fy + 0.014, z0 - back * 0.65), '#b98a55'); p.box(-W * 0.05, fy + 0.007, z0 - back * 0.3, W * 0.62, 0.006, 0.012, '#26272a'); p.box(W * 0.33, fy + 0.007, z0 - back * 0.3, W * 0.2, 0.005, back * 0.32, '#26272a');
  },
  colander(p, w, h, d, c) { // a strainer bowl: rows of holes, a foot ring and a loop handle on each side
    const bw = w * 0.84, base = h * 0.09, H = h - base, foot = 0.45, dark = '#2e3033', at = (a, k, m) => [(foot + (1 - foot) * Math.sin(a)) * k, 1 - Math.cos(a) * m]; p.raw(dish(bw, H, d, foot).translate(0, base, 0), c); p.cyl(0, 0, 0, d * 0.2, base + H * 0.08, shade(c, 0.85), d * 0.22, 28);
    p.raw(new THREE.TorusGeometry(1, 0.025, 8, 36).rotateX(Math.PI / 2).scale(bw / 2, d * 0.4, d / 2).translate(0, h - 0.002, 0), c);
    for (const s of [-1, 1]) p.raw(new THREE.TorusGeometry(d * 0.13, 0.0045, 8, 18, Math.PI).rotateX(Math.PI / 2).rotateY(s * Math.PI / 2).scale(((w - bw) / 2 + 0.006) / (d * 0.13), 1, 1).translate(s * (bw / 2 - 0.004), h - 0.006, 0), c);
    for (let i = 0; i < 5; i++) { const a = 0.38 + i * 0.22, [r1, y1] = at(a, 1, 0.94), [r0, y0] = at(a, 0.928, 0.895), n = Math.round(12 + i * 3); for (let j = 0; j < n; j++) { const t = ((j + (i % 2) / 2) * Math.PI * 2) / n, u = Math.cos(t), v = Math.sin(t), A = new THREE.Vector3((u * r1 * bw) / 2, base + y1 * H, (v * r1 * d) / 2), B = new THREE.Vector3((u * r0 * bw) / 2, base + y0 * H, (v * r0 * d) / 2), dir = A.clone().sub(B), l = dir.length(); p.raw(new THREE.CylinderGeometry(d * 0.014, d * 0.014, l + 0.002, 7).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), dark); } }
  },
  pocket(p, w, h, d, c) { // what comes out of your pockets: wallet, phone, keys on a ring, sunglasses, earbuds, a few coins
    const k = Math.min(w / 0.28, d / 0.2), v = h / 0.045, put = (g, x, y, z, turn, col) => p.raw(g.rotateY(turn).scale(k, v, k).translate((x * w) / 0.28, y * v, (z * d) / 0.2), col), slab = (a, b, e) => new THREE.BoxGeometry(a, b, e).translate(0, b / 2, 0), ring = (r, t) => new THREE.TorusGeometry(r, t, 8, 24).rotateX(Math.PI / 2), gold = '#c9a24b';
    put(slab(0.112, 0.02, 0.088), -0.07, 0, -0.035, 0.18, c); put(slab(0.114, 0.0025, 0.09), -0.07, 0.009, -0.035, 0.18, shade(c, 0.6)); put(slab(0.05, 0.004, 0.03).translate(0.02, 0, -0.045), -0.07, 0.013, -0.035, 0.18, '#e6e1d3'); // wallet, a card peeking out
    put(slab(0.074, 0.008, 0.15), 0.035, 0, -0.018, -0.3, '#25272b'); put(slab(0.068, 0.001, 0.143), 0.035, 0.008, -0.018, -0.3, '#0d1117'); // phone
    put(ring(0.014, 0.0014), -0.045, 0.0225, -0.02, 0, METAL); // keys, spread out from their ring on top of the wallet
    for (const [a, col] of [[0.5, METAL], [1.15, gold], [1.9, METAL]]) { const y = 0.0215 - a * 0.0006; put(new THREE.CylinderGeometry(0.0115, 0.0115, 0.0025, 18).translate(0.024, 0, 0), -0.045, y, -0.02, -a, col); put(slab(0.034, 0.0025, 0.007).translate(0.05, -0.00125, 0), -0.045, y, -0.02, -a, col); for (const t of [0.052, 0.06]) put(slab(0.004, 0.0025, 0.004).translate(t, -0.00125, 0.005), -0.045, y, -0.02, -a, col); }
    for (const s of [-1, 1]) { put(new THREE.CylinderGeometry(0.026, 0.024, 0.004, 24).rotateX(Math.PI / 2 - 0.12).translate(s * 0.031, 0.022, 0), -0.06, 0, 0.055, 0.12, '#17181b'); put(slab(0.004, 0.004, 0.075).translate(s * 0.058, 0.03, -0.036), -0.06, 0, 0.055, 0.12, '#17181b'); } put(slab(0.018, 0.004, 0.004).translate(0, 0.028, 0), -0.06, 0, 0.055, 0.12, '#17181b'); // sunglasses
    p.soft((0.095 * w) / 0.28, 0, (0.055 * d) / 0.2, 0.055 * k, 0.022 * v, 0.045 * k, '#f3f3f1', 0.01); // earbuds case
    for (const [x, y, z, r, col] of [[0.045, 0, 0.075, 0.012, METAL], [0.053, 0.0018, 0.07, 0.0095, '#b0693f'], [0.112, 0, 0.01, 0.0105, METAL], [0.105, 0, -0.03, 0.012, METAL], [0.02, 0, 0.082, 0.009, '#b0693f']]) put(new THREE.CylinderGeometry(r, r, 0.0018, 20).translate(0, 0.0009, 0), x, y, z, 0, col);
  },
  shoerack(p, w, h, d, c) { // slatted tiers between two side frames
    const n = nShoe(h), s = (h - 0.082) / (n - 1); for (const x of [-1, 1]) { for (const z of [-1, 1]) p.box(x * (w / 2 - 0.01), 0, z * (d / 2 - 0.01), 0.02, h - 0.012, 0.02, shade(c, 0.85)); p.box(x * (w / 2 - 0.01), h - 0.03, 0, 0.02, 0.018, d, shade(c, 0.85)); }
    for (let i = 0; i < n; i++) for (let k = 0; k < 5; k++) p.box(0, 0.07 + i * s, -d / 2 + (d * (k + 0.5)) / 5, w, 0.012, (d / 5) * 0.62, c);
  },
  shoes(p, w, h, d, c) { // pairs side by side, toes to the front
    const n = Math.max(1, Math.round(w / 0.21)), cols = [c, '#2b2b2e', '#8a5a3a', '#4d6a8a'], wd = Math.min(0.095, (w / n) * 0.44); for (let i = 0; i < n; i++) for (const s of [-1, 1]) {
      const x = -w / 2 + (w * (i + 0.5)) / n + s * wd * 0.56, k = cols[i % 4]; p.soft(x, 0, 0, wd, h * 0.2, d, i % 4 === 2 ? '#3a2a20' : '#efeee9', 0.02); p.soft(x, h * 0.16, d * 0.17, wd * 0.92, h * 0.42, d * 0.6, k, 0.03); p.soft(x, h * 0.16, -d * 0.2, wd * 0.86, h * 0.84, d * 0.54, k, 0.03); p.box(x, h * 0.965, -d * 0.24, wd * 0.5, h * 0.04, d * 0.3, '#1b1b1d'); for (let j = 0; j < 3; j++) p.box(x, h * (0.585 + j * 0.09), d * (0.17 - j * 0.045), wd * 0.5, h * 0.03, d * 0.025, i % 4 === 0 ? '#d9d8d2' : '#f4f3ee');
    }
  },
  foodbox(p, w, h, d, c) { // food containers: frosted tub, snap-on lid; stacked when there is height, two side by side when there is width
    const m = Math.max(1, Math.round(w / 0.24)), n = Math.max(1, Math.round(h / 0.07)), t = h / n, W = w / m, lids = [c, '#d9534a', '#5a9e6f', '#e0a53a'];
    for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const x = -w / 2 + W * (j + 0.5), k = 1 - ((i + j) % 3) * 0.06, y = i * t, a = W * 0.97 * k, b = d * k, lid = lids[(i + j * 2) % 4]; p.soft(x, y, 0, a * 0.9, t * 0.8, b * 0.9, '#dfe7ea', 0.018); p.soft(x, y + t * 0.1, 0, a * 0.93, t * 0.42, b * 0.93, ['#d98a4a', '#8fae5a', '#e6d9b8'][(i + j) % 3], 0.018); p.soft(x, y + t * 0.76, 0, a, t * 0.2, b, lid, 0.012); p.soft(x, y + t * 0.9, 0, a * 0.78, t * 0.08, b * 0.78, tint(lid, 0.2), 0.008); for (const s of [-1, 1]) p.box(x + s * a * 0.485, y + t * 0.58, 0, a * 0.03, t * 0.3, b * 0.36, shade(lid, 0.85)); }
  },
  papertowel(p, w, h, d, c) { // one roll on a stand, or a pack of rolls when it is wide
    const m = Math.max(1, Math.round(w / 0.14)), n = Math.max(1, Math.round(d / 0.14)), R = Math.min(w / m, d / n) / 2, one = m * n === 1, roll = (x, z, y, H, r) => { p.cyl(x, y, z, r, H, '#fbfaf6', r, 32); for (const k of [0.25, 0.5, 0.75]) p.cyl(x, y + H * k, z, r + 0.0009, 0.002, '#e4e1d8', r + 0.0009, 32); p.cyl(x, y + H, z, r * 0.36, 0.001, '#b79a72', r * 0.36, 20); };
    if (one) { p.cyl(0, 0, 0, R, 0.012, c, R, 32); p.cyl(0, 0.012, 0, 0.007, h - 0.024, c, 0.007, 12); p.raw(new THREE.SphereGeometry(0.012, 14, 10).translate(0, h - 0.012, 0), c); roll(0, 0, 0.013, h * 0.8, R * 0.86); p.box(R * 0.42, 0.013, R * 0.8, R * 0.86, h * 0.8, 0.002, '#fbfaf6'); return; }
    for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) roll(-w / 2 + (w * (i + 0.5)) / m, -d / 2 + (d * (j + 0.5)) / n, 0, h * 0.985, R * 0.985); p.box(0, h * 0.3, d / 2 - 0.001, w * 0.8, h * 0.36, 0.002, '#4a86c5'); p.box(0, h * 0.42, d / 2, w * 0.5, h * 0.1, 0.003, '#f4f3ee');
  },
  tissue(p, w, h, d, c) { // a box of tissues with one coming out of the top; tall ones are the cube kind
    const b = h * 0.72, long = w > d * 1.3; p.soft(0, 0, 0, w, b, d, c, 0.004); for (const s of [-1, 1]) { p.box(0, b * 0.14, s * (d / 2), w * 0.96, b * 0.12, 0.0015, tint(c, 0.45)); p.box(s * (w / 2), b * 0.14, 0, 0.0015, b * 0.12, d * 0.96, tint(c, 0.45)); }
    p.raw(new THREE.CylinderGeometry(0.5, 0.5, 0.0015, 32).scale(long ? w * 0.62 : w * 0.6, 1, d * 0.5).translate(0, b + 0.0006, 0), shade(c, 0.45));
    const g = new THREE.PlaneGeometry(w * (long ? 0.42 : 0.5), h - b + 0.012, 10, 5), q = g.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), t = (q.getY(i) + (h - b + 0.012) / 2) / (h - b + 0.012), u = (x / w) * 14; q.setXYZ(i, x * (0.72 + 0.28 * t) * (1 - 0.35 * t * t), b - 0.012 + t * (h - b + 0.012) * (1 - 0.35 * Math.abs(Math.sin(u))), Math.sin(u) * d * 0.09 * (0.5 + t)); } g.computeVertexNormals(); const back = g.clone(); back.setIndex([...back.index.array].reverse()); back.computeVertexNormals(); p.raw(g, '#ffffff'); p.raw(back, '#f3f2ee');
  },
  sauce(p, w, h, d, c) { // glass jars of sauce: one, or as many as the size has room for, each its own flavour
    const n = Math.max(1, Math.round(w / 0.085)), m = Math.max(1, Math.round(d / 0.085)), kinds = [c, '#4f7a3a', '#e9dcc0', '#c8702a', '#7a2f1d'], lids = ['#d8b24a', '#2b2b2e', '#c9ced4'];
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const x = -w / 2 + (w * (i + 0.5)) / n, z = -d / 2 + (d * (j + 0.5)) / m, r = Math.min(w / n, d / m) * 0.46, q = i + j * 2, k = kinds[q % 5];
      p.raw(new THREE.LatheGeometry([[0, 0], [0.9, 0], [1, 0.03], [1, 0.68], [0.93, 0.76], [0.76, 0.83], [0.76, 0.87], [0, 0.87]].map(([a, b]) => new THREE.Vector2(a * r, b * h)), 24).translate(x, 0, z), k);
      p.cyl(x, h * 0.2, z, r + 0.0009, h * 0.4, '#f4f0e4', r + 0.0009, 24); p.cyl(x, h * 0.33, z, r + 0.0018, h * 0.13, shade(k, 0.85), r + 0.0018, 24); p.cyl(x, h * 0.86, z, r * 0.82, h * 0.14, lids[q % 3], r * 0.82, 24);
    }
  },
  dishsoap(p, w, h, d, c) { // an upside-down squeeze bottle: stands on its flat cap, narrow at the bottom, wide and round at the top
    const turn = (l, k, o = 1, from = 0, sweep = Math.PI * 2, n = 36) => p.raw(new THREE.LatheGeometry(l.map(([r, y]) => new THREE.Vector2(r * o, y * h)), n, from, sweep).scale(w / 2, 1, d / 2), k);
    turn([[0, 0], [0.6, 0], [0.64, 0.012], [0.6, 0.1], [0.52, 0.125], [0, 0.125]], '#f2f3f1'); turn([[0.5, 0.12], [0.5, 0.145]], shade(c, 0.7));
    const side = [[0.55, 0.15], [0.66, 0.2], [0.77, 0.28], [0.85, 0.38], [0.91, 0.5], [0.96, 0.62], [1, 0.74], [0.99, 0.82], [0.93, 0.89], [0.8, 0.945], [0.58, 0.98], [0.3, 0.996], [0, 1]]; turn([[0, 0.14], [0.5, 0.14], ...side], c);
    const r = (y) => { const i = side.findIndex((q) => q[1] >= y), [r0, y0] = side[i - 1], [r1, y1] = side[i]; return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); }, wrap = (y0, y1, k, o, half) => { const l = Array.from({ length: 7 }, (_, i) => { const y = y0 + ((y1 - y0) * i) / 6; return [r(y), y]; }); for (const from of [-half, Math.PI - half]) turn(l, k, o, from, half * 2, 18); };
    wrap(0.36, 0.78, '#f7f7f3', 1.035, 0.85); wrap(0.52, 0.66, shade(c, 0.72), 1.07, 0.7); wrap(0.42, 0.46, '#f0cf4a', 1.07, 0.55); // the label, curved with the bottle, front and back
  },
  sponges(p, w, h, d, c) { // kitchen sponges with a green scrubbing side, stacked when there is height for more than one
    const n = Math.max(1, Math.round(h / 0.03)), t = h / n; for (let i = 0; i < n; i++) { const k = n > 1 ? (i % 2 ? 0.94 : 1) : 1, x = n > 1 ? (i % 2 ? 0.02 : -0.02) * w : 0; p.soft(x, i * t, 0, w * k, t * 0.76, d * k, i % 3 === 1 ? '#7fb6d9' : i % 3 === 2 ? '#e58aa0' : c, 0.004); p.soft(x, (i + 0.72) * t, 0, w * k, t * 0.28, d * k, '#4d7a4a', 0.002); }
  },
  crock(p, w, h, d, c) { // a jar on the counter with spatulas, spoons, a whisk and tongs standing in it
    const H = h * 0.5, k = 0.8, wood = '#b98a55', black = '#26272a'; p.raw(dish(w * k, H, d * k, 0.94, true), c); p.raw(new THREE.TorusGeometry(1, 0.05, 6, 30).rotateX(Math.PI / 2).scale((w * k) / 2, w * 0.4, (d * k) / 2).translate(0, H, 0), shade(c, 0.85));
    [[wood, 'spoon', 1], [black, 'flip', 0.95], [METAL, 'whisk', 0.93], [black, 'spoon', 0.88], ['#c4473a', 'scrape', 0.92], [wood, 'flip', 0.86]].forEach(([q, kind, l], i) => {
      const a = (i * Math.PI) / 3 + 0.4, L = h * l * 0.97, lean = 0.13, put = (g) => p.raw(g.rotateX(lean).translate(0, 0.01, w * 0.12).rotateY(a), kind === 'scrape' && g.userData.stick ? wood : q), stick = new THREE.CylinderGeometry(0.0045, 0.0055, L * 0.76, 8).translate(0, L * 0.38, 0); stick.userData.stick = true; put(stick);
      if (kind === 'spoon') put(new THREE.SphereGeometry(1, 14, 8).scale(w * 0.14, L * 0.13, 0.007).translate(0, L * 0.87, 0));
      else if (kind === 'whisk') for (const t of [0, 1, 2]) put(new THREE.TorusGeometry(1, 0.05, 5, 18).scale(w * 0.12, L * 0.13, 0.03).rotateY((t * Math.PI) / 3).translate(0, L * 0.87, 0));
      else { put(new THREE.BoxGeometry(w * 0.26, L * 0.22, 0.005).translate(0, L * 0.86, 0)); }
    });
  },
  bowl(p, w, h, d, c) { p.raw(dish(w, h, d), c); },
  bowls(p, w, h, d, c) { // cereal bowls stacked up; wide ones are serving bowls sitting inside each other
    if (w > 0.23) { for (const [k, y, t] of [[1, 0, c], [0.8, 0.13, tint(c, 0.35)], [0.6, 0.26, shade(c, 0.8)]]) p.raw(dish(w * k, h * 0.74 * k + h * 0.05, d * k).translate(0, h * y + 0.004, 0), t); return; }
    const one = Math.min(h, w * 0.42), n = Math.max(1, Math.round((h - one) / 0.018) + 1); for (let i = 0; i < n; i++) p.raw(dish(w, one, d).translate(0, n > 1 ? (i * (h - one)) / (n - 1) : 0, 0), i % 2 ? tint(c, 0.3) : c);
  },
  cups(p, w, h, d, c) { // plain drinking cups, one or a few rows
    const n = Math.max(1, Math.round(w / 0.1)), m = Math.max(1, Math.round(d / 0.1)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const s = Math.min(w / n, d / m) * 0.86; p.raw(dish(s, h, s, 0.76, true).translate(-w / 2 + (w * (i + 0.5)) / n, 0, -d / 2 + (d * (j + 0.5)) / m), (i + j) % 2 ? tint(c, 0.25) : c); }
  },
  chips(p, w, h, d, c) { // puffy bags with crimped ends, side by side
    const n = Math.max(1, Math.round(w / 0.23)), s = w / n, cl = [c, '#e8a91c', '#2f7fc1', '#3f8f4a'];
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + s * (i + 0.5), W = s * 0.96, k = cl[i % 4], g = new THREE.BoxGeometry(W, h, d, 10, 12, 1), v = g.attributes.position;
      for (let j = 0; j < v.count; j++) { const a = Math.abs((2 * v.getX(j)) / W), b = Math.abs((2 * v.getY(j)) / h), puff = Math.max(0.03, (1 - a ** 3) * (1 - Math.min(1, b / 0.9) ** 4)); v.setZ(j, Math.sign(v.getZ(j)) * (d / 2) * puff); v.setX(j, v.getX(j) * (1 - 0.06 * (1 - b ** 4))); }
      g.computeVertexNormals(); p.raw(g.translate(x, h / 2, 0), k); for (const y of [0, h * 0.955]) p.box(x, y, 0, W, h * 0.045, 0.006, shade(k, 0.75));
      p.raw(new THREE.SphereGeometry(1, 20, 10).scale(W * 0.33, h * 0.15, d * 0.1).translate(x, h * 0.62, d * 0.43), '#fbf3dc'); for (const [u, y] of [[-0.13, 0.33], [0.1, 0.29], [0.02, 0.38]]) p.raw(new THREE.SphereGeometry(1, 12, 8).scale(W * 0.12, h * 0.05, d * 0.08).translate(x + u * W, h * y, d * 0.42), '#f0c24b');
    }
  },
  cereal(p, w, h, d, c) { // boxes with a bowl on the front; a flat wide one is a box of bars or crackers
    const n = Math.max(1, Math.round(w / 0.2)), s = w / n, cl = [c, '#2f6fb0', '#d9482f', '#4b8f4e'];
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + s * (i + 0.5), W = s - (n > 1 ? 0.006 : 0), k = cl[i % 4], F = d / 2; p.box(x, 0, 0, W, h, d, k); p.box(x, h, 0, W * 0.98, 0.0008, d * 0.5, tint(k, 0.3));
      p.box(x, h * 0.72, F, W * 0.8, h * 0.16, 0.0012, '#fbfaf6'); p.box(x, h * 0.775, F + 0.001, W * 0.6, h * 0.05, 0.0012, shade(k, 0.6));
      const r = Math.min(W * 0.34, h * 0.28); p.raw(new THREE.CircleGeometry(r, 28, Math.PI, Math.PI).translate(x, h * 0.42, F + 0.0012), '#fbfaf6'); for (let j = 0; j < 7; j++) p.raw(new THREE.CircleGeometry(r * 0.17, 12).translate(x + ((j - 3) * r) / 3.7, h * 0.42 + (j % 2 ? r * 0.18 : r * 0.05), F + 0.0018), j % 3 ? '#e2a13c' : '#c9632f');
      p.box(x + W / 2, h * 0.3, 0, 0.001, h * 0.45, d * 0.7, '#fbfaf6');
    }
  },
  cookies(p, w, h, d, c) { // a tray of cookies in rows, in an open pack
    p.soft(0, 0, 0, w, h * 0.7, d, c, 0.008); const n = 3, s = (w * 0.9) / n; for (let i = 0; i < n; i++) { const R = Math.min(s * 0.44, h * 0.52), m = Math.max(4, Math.round((d * 0.86) / 0.013)); for (let j = 0; j < m; j++) p.raw(new THREE.CylinderGeometry(R, R, 0.009, 18).rotateX(Math.PI / 2).translate((i - 1) * s, h - R, -d * 0.43 + (d * 0.86 * (j + 0.5)) / m), j % 2 ? '#3a2418' : '#8a5a34'); }
  },
  popcorn(p, w, h, d, c) { // a striped tub, heaped up
    const R = Math.min(w, d) / 2, t = h * 0.8, n = 16; for (let i = 0; i < n; i++) p.raw(new THREE.CylinderGeometry(R, R * 0.74, t, 2, 1, true, (i * 2 * Math.PI) / n, (2 * Math.PI) / n).translate(0, t / 2, 0), i % 2 ? '#fbfaf6' : c);
    p.cyl(0, 0, 0, R * 0.74, 0.004, '#fbfaf6', R * 0.74, 24); p.cyl(0, t * 0.9, 0, R * 0.95, 0.004, '#e8c56a', R * 0.95, 24); for (let i = 0; i < 46; i++) { const a = i * 2.4, q = Math.sqrt((i + 0.5) / 46), r = R * 0.17; p.raw(new THREE.IcosahedronGeometry(r, 0).translate(Math.cos(a) * q * (R - r), t * 0.92 + (1 - q * q) * (h - t * 0.92 - r), Math.sin(a) * q * (R - r)), i % 3 ? '#fbf0c8' : '#f0d583'); }
  },
  snackjar(p, w, h, d, c) { // a tub of pretzels with a screw lid
    const R = Math.min(w, d) / 2; p.cyl(0, 0, 0, R * 0.95, h * 0.84, '#a8662f', R * 0.95, 24); p.cyl(0, h * 0.24, 0, R * 0.965, h * 0.34, '#fbfaf6', R * 0.965, 24); p.cyl(0, h * 0.34, 0, R * 0.972, h * 0.13, c, R * 0.972, 24); p.cyl(0, h * 0.84, 0, R, h * 0.16, c, R, 24);
    for (let y = 0; y < 5; y++) for (let i = 0; i < 9; i++) { const f = [0.05, 0.13, 0.63, 0.7, 0.77][y]; const a = ((i + (y % 2) / 2) * 2 * Math.PI) / 9; p.raw(new THREE.TorusGeometry(R * 0.13, R * 0.035, 5, 10).translate(0, 0, R * 0.95).rotateY(a).translate(0, h * (f + 0.03), 0), y % 2 ? '#c98a4b' : '#8a4f22'); }
  },
  folded(p, w, h, d, c) { const n = Math.max(2, Math.round(h / 0.05)), cl = [c, '#d9d3c6', '#5d6b7e', '#b5705f', '#8c8f86']; for (let i = 0; i < n; i++) p.soft(((i % 3) - 1) * 0.006, (i * h) / n, 0, w - 0.014, h / n - 0.002, d - 0.01, cl[i % 5], 0.014); },
  crate(p, w, h, d, c) { p.soft(0, 0, 0, w * 0.93, h * 0.85, d * 0.93, c, 0.02); p.soft(0, h * 0.85, 0, w, h * 0.15, d, tint(c, 0.4), 0.012); for (const s of [-1, 1]) p.box(s * (w / 2 - 0.012), h * 0.6, 0, 0.024, 0.02, d * 0.3, shade(c, 0.7)); },
  hoop(p, w, h, d, c, how) { const rim = h * 0.8, bz = d * 0.02, R = Math.min(0.2286, w * 0.22), pz = -d / 2 + 0.36; p.soft(0, 0, -d / 2 + d * 0.27, w * 0.72, 0.18, d * 0.54, '#1d1f23', 0.05); p.box(0, 0.15, pz, 0.09, h * 0.86, 0.09, '#2b2d31'); p.box(0, rim + 0.05, (pz + bz) / 2, 0.06, 0.05, Math.abs(bz - pz), '#2b2d31'); p.box(0, rim + 0.42, (pz + bz) / 2, 0.06, 0.05, Math.abs(bz - pz), '#2b2d31'); p.box(0, rim - 0.12, bz, w, h - rim + 0.12, 0.04, c); const f = 0.025, y = rim + 0.12, bw = Math.min(0.61, w * 0.55); for (const s of [-1, 1]) p.box((s * bw) / 2, y, bz + 0.023, f, 0.42, 0.006, '#d6452b'); for (const q of [0, 0.42]) p.box(0, y + q, bz + 0.023, bw + f, f, 0.006, '#d6452b'); const lb = rim - 0.12, lh = h - lb, led = ledOf(how?.led); for (const s of [-1, 1]) { p.box(s * (w / 2 - 0.012), lb, bz + 0.026, 0.016, lh, 0.012, led); p.box(0, s < 0 ? lb + 0.004 : h - 0.02, bz + 0.026, w - 0.04, 0.016, 0.012, led); } /* the LED strip round the front edge */ const cz = bz + 0.02 + 0.15 + R; p.box(0, rim - 0.01, bz + 0.1, 0.1, 0.02, 0.17, '#e2622a'); p.raw(new THREE.TorusGeometry(R, 0.01, 8, 28).rotateX(Math.PI / 2).translate(0, rim, cz), '#e2622a'); for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6; for (const t of [-1, 1]) { const b = a + t * 0.5, x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, x1 = Math.cos(b) * R * 0.6, z1 = Math.sin(b) * R * 0.6, v = new THREE.Vector3(x1 - x0, -0.4, z1 - z0), g = new THREE.CylinderGeometry(0.004, 0.004, v.length(), 4, 6); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); p.raw(g.translate((x0 + x1) / 2, rim - 0.2, cz + (z0 + z1) / 2), '#f1efe9'); } } },
  washer(p, w, h, d, c) { p.box(0, 0, 0, w, h, d - 0.02, c); p.box(0, h * 0.86, d / 2 - 0.008, w * 0.96, h * 0.12, 0.012, shade(c, 0.8)); const g = new THREE.CylinderGeometry(w * 0.32, w * 0.32, 0.03, 28).rotateX(Math.PI / 2).translate(0, h * 0.46, d / 2); p.raw(g, '#3a3f47'); },
  toilet(p, w, h, d, c) { p.soft(0, h * 0.42, -d / 2 + 0.1, w, h * 0.58, 0.19, c, 0.03); p.soft(0, 0, -0.02, w * 0.5, h * 0.42, d * 0.6, c, 0.05); p.soft(0, h * 0.36, d * 0.12, w * 0.88, 0.1, d * 0.68, c, 0.05); p.soft(0, h * 0.48, d * 0.12, w * 0.86, 0.03, d * 0.66, tint(c, 0.5), 0.014); },
  vanity(p, w, h, d, c, a = 0) { // two doors under the basin; open: one tall space with the drain pipe at the back
    const W = w * 0.94, D = d - 0.05; if (a) { p.box(0, 0, -0.01, W, 0.05, D, shade(c, 0.85)); opened(p, 'vanity', W, h, D, c, 0.05, h - 0.2, 2, a); p.box(0, h - 0.2, -0.01, W, 0.15, D, shade(c, 0.93)); pipes(p, 0, h - 0.2, -D / 2 + 0.014); }
    else { p.box(0, 0, -0.01, W, h - 0.05, D, shade(c, 0.93)); for (const s of [-1, 1]) { p.box(s * W * 0.25, 0.06, d / 2 - 0.03, W * 0.5 - 0.012, h - 0.27, 0.015, c); p.box(s * 0.03, h * 0.5, d / 2 - 0.014, 0.012, 0.09, 0.014, METAL); } }
    p.soft(0, h - 0.055, 0, w, 0.055, d, '#ffffff', 0.015); p.box(0, h, 0.02, w * 0.6, 0.003, d * 0.5, '#d9dde0'); p.cyl(0, h, -d * 0.34, 0.012, 0.12, '#c4c8cd', 0.012, 8); p.box(0, h + 0.11, -d * 0.24, 0.02, 0.016, 0.1, '#c4c8cd'); },
  tub(p, w, h, d, c) { p.box(0, 0, 0, w, h * 0.3, d, c); for (const s of [-1, 1]) { p.box(0, 0, s * (d / 2 - 0.04), w, h, 0.08, c); p.box(s * (w / 2 - 0.05), 0, 0, 0.1, h, d, c); } },
  radiator(p, w, h, d, c) { const n = Math.max(3, Math.round(w / 0.065)); for (let i = 0; i < n; i++) p.soft(-w / 2 + (w / n) * (i + 0.5), 0.04, 0, (w / n) * 0.72, h - 0.04, d, c, 0.02); p.box(0, 0.12, 0, w * 0.98, 0.04, d * 0.3, c); p.legs(w, d, 0.06, 0.04, c); },
  grill(p, w, h, d, c, how) { // gas grill: cabinet with doors, burner knobs, rounded hood, side shelves. how: 'open' without its hood, 'lid' only the hood
    const bw = w * 0.52, shelf = h * 0.74, lid = () => { p.soft(0, shelf, -d * 0.03, bw, h - shelf, d * 0.8, c, 0.1); p.box(0, shelf + (h - shelf) * 0.42, d * 0.41, bw * 0.8, 0.022, 0.035, METAL); }; if (how === 'lid') { lid(); p.box(0, shelf - 0.004, -d * 0.03, bw * 0.9, 0.006, d * 0.68, '#1a1a1c'); return; }
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.ball(x * bw * 0.42, 0.035, z * d * 0.36, 0.035, '#111');
    p.box(0, 0.06, 0, bw, shelf - 0.18, d * 0.84, shade(c, 0.85)); for (const x of [-1, 1]) { p.box(x * bw * 0.245, 0.09, d * 0.42, bw * 0.46, shelf - 0.25, 0.015, c); p.box(x * bw * 0.06, shelf * 0.42, d * 0.45, 0.014, 0.14, 0.018, METAL); }
    p.box(0, shelf - 0.12, 0.01, bw, 0.13, d * 0.92, METAL); for (let i = 0; i < 4; i++) p.box((i - 1.5) * bw * 0.22, shelf - 0.085, d * 0.48, 0.045, 0.045, 0.03, '#1a1a1c');
    if (how === 'open') { p.box(0, shelf, -d * 0.03, bw * 0.96, 0.006, d * 0.76, '#141416'); const n = Math.round((bw * 0.92) / 0.028); for (let i = 0; i < n; i++) p.box(-bw * 0.46 + ((i + 0.5) * bw * 0.92) / n, shelf + 0.006, -d * 0.03, 0.008, 0.008, d * 0.72, '#55585d'); } else lid();
    for (const x of [-1, 1]) p.box(x * (bw / 2 + (w - bw) / 4), shelf - 0.04, 0, (w - bw) / 2, 0.03, d * 0.8, METAL);
  },
  firepit(p, w, h, d, c) { // a cast bowl with a rolled rim, a bed of ash and embers, logs leaned together; the flames are drawn by h3d-fire.js
    const r = Math.min(w, d) / 2, q = (a, b) => new THREE.Vector2(a * r, b * h), hot = (k, m) => new THREE.Color(k).multiplyScalar(m); let s = 11; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    p.raw(new THREE.LatheGeometry([q(0, 0.05), q(0.6, 0.05), q(0.68, 0.09), q(0.84, 0.42), q(0.94, 0.8), q(1, 0.86), q(1, 0.96), q(0.97, 1), q(0.88, 1), q(0.85, 0.96), q(0.83, 0.72)], 48), c); p.cyl(0, 0, 0, r * 0.52, h * 0.06, shade(c, 0.6), r * 0.52, 32); p.cyl(0, h * 0.7, 0, r * 0.83, h * 0.05, '#2b2623', r * 0.83, 40);
    for (let i = 0; i < 54; i++) { const a = rnd() * 6.283, u = Math.sqrt(rnd()) * 0.74 * r, z = r * (0.05 + rnd() * 0.06), near = u < r * 0.5, k = near && i % 3 ? hot(['#ff4a14', '#ff6a1e', '#e03a10'][i % 3], 1.5) : ['#4a443f', '#6b645d', '#1d1917'][i % 3]; p.raw(new THREE.DodecahedronGeometry(z, 0).scale(1, 0.6, 1).rotateY(a * 3).translate(Math.cos(a) * u, h * 0.755, Math.sin(a) * u), k); }
    const log = (a, u0, y0, u1, y1, t, b = a) => { const A = new THREE.Vector3(Math.cos(a) * u0, y0, Math.sin(a) * u0), B = new THREE.Vector3(Math.cos(b) * u1, y1, Math.sin(b) * u1), D = B.clone().sub(A), l = D.length(), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), D.normalize()), put = (g, y, k) => p.raw(g.translate(0, y, 0).applyQuaternion(Q).translate(A.x, A.y, A.z), k); put(new THREE.CylinderGeometry(t * 0.93, t, l, 9), l / 2, '#5b402c'); put(new THREE.CylinderGeometry(t * 0.99, t * 1.05, l * 0.41, 9), l * 0.805, '#231b17'); put(new THREE.CylinderGeometry(t * 0.86, t * 0.86, 0.004, 9), -0.001, '#c79c66'); put(new THREE.CylinderGeometry(t * 1.03, t * 1.03, l * 0.05, 9), l * 0.56, hot('#ff5a1c', 1.4)); };
    const y = h * 0.76, t = r * 0.085; for (const m of [-1, 1]) log(Math.PI * 0.08, r * 0.62 * m, y + t, -r * 0.5 * m, y + t * 1.1, t, Math.PI * (m > 0 ? 0.24 : -0.1)); for (let i = 0; i < 5; i++) { const a = (i * 6.283) / 5 + 0.5; log(a, r * 0.6, y + t * 0.6, r * 0.05, y + r * 0.62, t * (0.8 + 0.12 * (i % 3)), a + 0.6); }
  },
  lounge(p, w, h, d, c) { p.legs(w, d, h * 0.35, 0.05, WOOD); p.box(0, h * 0.32, 0, w, 0.04, d, WOOD); p.soft(0, h * 0.36, d * 0.12, w * 0.92, 0.09, d * 0.74, c, 0.04); p.soft(0, h * 0.4, -d * 0.4, w * 0.92, h * 0.6, 0.12, c, 0.05); for (const s of [-1, 1]) p.box(s * (w / 2 - 0.03), h * 0.36, 0, 0.05, h * 0.3, d * 0.8, WOOD); },
  hammock(p, w, h, d, c) { // just the fabric, tied to the walls with cords at both ends
    const low = Math.min(0.42, h * 0.4), top = h - 0.03, at = (u) => low + (top - low) * u * u, E = 0.74, n = 30, half = w / 2, wide = (u) => d * (0.96 - 0.62 * (u / E) ** 2), cord = (a, b) => { const v = new THREE.Vector3().subVectors(b, a), g = new THREE.CylinderGeometry(0.005, 0.005, v.length(), 5); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); p.raw(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), '#e9e0cc'); };
    for (let i = 0; i < n; i++) { const u0 = -E + (2 * E * i) / n, u1 = u0 + (2 * E) / n, u = (u0 + u1) / 2, dx = (u1 - u0) * half, dy = at(u1) - at(u0), k = Math.floor(i / 2) % 2 ? c : tint(c, 0.35); for (const s of [-1, 0, 1]) p.raw(new THREE.BoxGeometry(Math.hypot(dx, dy) + 0.006, 0.014, wide(u) / 3 + 0.004).rotateX(-s * 0.22).translate(0, s ? 0.02 : 0, (s * wide(u)) / 3).rotateZ(Math.atan2(dy, dx)).translate(u * half, at(u), 0), k); }
    for (const s of [-1, 1]) { const x = s * E * half, y = at(E), W = wide(E), knot = new THREE.Vector3(s * (half - 0.12), top - 0.03, 0); p.raw(new THREE.CylinderGeometry(0.014, 0.014, W + 0.04, 8).rotateX(Math.PI / 2).translate(x, y + 0.01, 0), WOOD); for (let i = 0; i < 7; i++) cord(new THREE.Vector3(x, y + 0.01, -W / 2 + (W * i) / 6), knot); cord(knot, new THREE.Vector3(s * half, top, 0)); p.raw(new THREE.TorusGeometry(0.02, 0.005, 6, 14).rotateY(Math.PI / 2).translate(s * (half - 0.004), top, 0), METAL); }
  },
  picnic(p, w, h, d, c) { p.box(0, h - 0.05, 0, w, 0.05, d * 0.46, c); for (const s of [-1, 1]) { p.box(0, h * 0.56, s * d * 0.41, w, 0.04, d * 0.17, c); p.box(s * w * 0.34, h * 0.5, 0, 0.05, 0.08, d * 0.96, shade(c, 0.8)); p.box(s * w * 0.34, 0, d * 0.2, 0.05, h - 0.05, 0.09, shade(c, 0.8)); p.box(s * w * 0.34, 0, -d * 0.2, 0.05, h - 0.05, 0.09, shade(c, 0.8)); } },
  shed(p, w, h, d, c) {
    const e = h * 0.84; p.box(0, 0, 0, w * 0.96, e, d * 0.94, c); const z = d * 0.47 + 0.01, g = '#3f5a49';
    p.box(0, 0, z, w * 0.24, e * 0.94, 0.02, '#17181a'); for (const x of [-0.42, -0.14, 0.14, 0.42]) p.box(x * w, 0, z + 0.005, 0.05, e, 0.03, g); p.box(0, e - 0.05, 0, w, 0.07, d, g);
    const r = new THREE.BufferGeometry(), a = w / 2, b = d / 2, v = [[-a, e, -b], [a, e, -b], [a, e, b], [-a, e, b], [0, h, -b], [0, h, b]], f = [[3, 5, 4], [3, 4, 0], [2, 1, 4], [2, 4, 5], [3, 2, 5], [1, 0, 4]];
    r.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((i) => v[i]), 3)); r.computeVertexNormals(); p.raw(r, '#cfd0c8');
  },
  /* ---- Speakers ---- */
  soundbar(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d, c, 0.012); p.box(0, h * 0.12, d / 2 - 0.001, w * 0.965, h * 0.76, 0.004, tint(c, 0.12)); for (const x of [-1, 0, 1]) p.box(x * w * 0.32, h * 0.12, d / 2 + 0.002, 0.004, h * 0.76, 0.003, shade(c, 0.6)); },
  subwoofer(p, w, h, d, c) { p.soft(0, 0.012, 0, w, h - 0.012, d, c, 0.015); for (const x of [-1, 1]) for (const z of [-1, 1]) p.cyl(x * w * 0.38, 0, z * d * 0.38, 0.016, 0.014, '#0c0c0e'); p.box(0, h * 0.06, d / 2 - 0.001, w * 0.9, h * 0.86, 0.005, tint(c, 0.1)); p.box(0, h * 0.94, d / 2 + 0.001, 0.03, 0.004, 0.003, METAL); },
  satellite(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d, c, 0.012); p.box(0, h * 0.05, d / 2 - 0.001, w * 0.86, h * 0.88, 0.004, tint(c, 0.12)); },
  ampbox(p, w, h, d, c) { p.soft(0, 0.004, 0, w, h - 0.004, d, c, 0.01); p.box(0, h * 0.4, d / 2, 0.006, 0.006, 0.003, '#58d17a'); for (let i = 0; i < 6; i++) p.box(0, h, -d * 0.3 + i * d * 0.12, w * 0.6, 0.001, 0.006, shade(c, 0.5)); },
  partyspeaker(p, w, h, d, c) { // two woofers with light rings, a tweeter, handle on top, wheels at the back
    p.soft(0, 0.03, 0, w, h - 0.09, d, c, 0.035); for (const x of [-1, 1]) { p.box(x * w * 0.36, h - 0.07, 0, 0.03, 0.05, 0.04, DARK); p.raw(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16).rotateZ(Math.PI / 2).translate(x * w * 0.4, 0.035, -d * 0.38), '#111214'); p.box(x * w * 0.36, 0, d * 0.34, 0.05, 0.03, 0.05, '#111214'); } p.box(0, h - 0.025, 0, w * 0.8, 0.025, 0.045, DARK);
    p.box(0, 0.06, d / 2 - 0.002, w * 0.88, h - 0.17, 0.008, shade(c, 0.6)); const r = Math.min(w * 0.36, (h - 0.2) * 0.22), z = d / 2 + 0.008, ring = (y, R, k) => p.raw(new THREE.TorusGeometry(R, 0.007, 8, 32).translate(0, y, z), k);
    for (const [y, k] of [[0.08 + r * 1.12, '#ff7a2f'], [0.08 + r * 3.4, '#4aa8ff']]) { ring(y, r, k); p.raw(new THREE.CylinderGeometry(r * 0.9, r * 0.9, 0.006, 28).rotateX(Math.PI / 2).translate(0, y, z), '#1b1c20'); p.raw(new THREE.SphereGeometry(r * 0.34, 14, 8).scale(1, 1, 0.35).translate(0, y, z), '#3b3d44'); }
    p.raw(new THREE.CylinderGeometry(r * 0.26, r * 0.26, 0.01, 18).rotateX(Math.PI / 2).translate(0, Math.min(h - 0.13, 0.08 + r * 4.9), z), '#3b3d44');
  },
  /* ---- Games ---- */
  foosball(p, w, h, d, c, how) { if (how?.rod != null) { foosRod(p, w, h, d, how.rod); return; } foosTop(p, w, h, d, c, Math.min(0.24, h * 0.3), how === 'bare'); const b = d * 0.62, t = Math.min(0.24, h * 0.3); p.legs(w * 0.94, b * 0.94, h - t, 0.075, shade(c, 0.75), 0); for (const x of [-1, 1]) p.box(x * w * 0.43, h * 0.16, 0, 0.04, 0.06, b * 0.8, shade(c, 0.7)); },
  multigame(p, w, h, d, c, how) { // the 10-in-1 set: foosball on top, the other playing boards stacked on the pool base under it
    if (how?.ball != null) { poolBall(p, how.ball, poolPlan({ w: w / INCH, h: h / INCH, d: d / INCH }).r); return; } if (how?.pool || how === 'poolbare') { poolTop(p, w, h, d, c, how === 'poolbare'); return; } if (how?.rod != null) { foosRod(p, w, h, d, how.rod, 'multigame'); return; } const b = d * 0.568, t = 0.152, base = 0.67; foosTop(p, w, h - 0.0, d, c, t, how === 'bare'); p.legs(w * 0.84, b * 0.96, base - 0.1, 0.06, shade(c, 0.8), 0); p.box(0, base - 0.1, 0, w * 0.844, 0.1, b * 0.96, c); p.box(0, base - 0.018, 0, w * 0.8, 0.019, b * 0.88, '#2f7d4f'); const n = Math.max(0, h - t - base); p.box(0, base, 0, w * 0.78, n * 0.45, b * 0.82, '#2c4f8f'); p.box(0, base + n * 0.5, 0, w * 0.78, n * 0.45, b * 0.82, '#e9e4d6');
  },
  pingpong(p, w, h, d, c) { const t = 0.022, y = h - t, line = '#f4f6f8', L = (x, z, a, b) => p.box(x, h - 0.0005, z, a, 0.002, b, line); for (const s of [-1, 1]) { p.box(s * (w / 4 + 0.003), y, 0, w / 2 - 0.006, t, d, c); p.box(s * w * 0.25, y - 0.05, 0, w * 0.46, 0.05, d * 0.94, shade(c, 0.45)); for (const z of [-1, 1]) for (const k of [0.13, 0.4]) p.box(s * w * k, 0, z * d * 0.36, 0.035, y - 0.04, 0.035, '#2b2d31'); }
    L(0, 0, w, 0.006); for (const s of [-1, 1]) { L(0, s * (d / 2 - 0.01), w, 0.02); L(s * (w / 2 - 0.01), 0, 0.02, d); p.box(0, h - 0.03, s * (d / 2 + 0.03), 0.02, 0.18, 0.02, '#2b2d31'); p.box(0, h - 0.01, s * d / 2, 0.02, 0.02, 0.07, '#2b2d31'); } p.box(0, h + 0.002, 0, 0.004, 0.14, d + 0.05, '#dfe4ea'); p.box(0, h + 0.142, 0, 0.008, 0.012, d + 0.05, line); },
  pool(p, w, h, d, c) { // felt, six pockets, balls and a cue
    const rail = 0.11, rh = 0.045, top = h - rh, ft = '#1f7a4c', r = 0.0286; for (const x of [-1, 1]) for (const z of [-1, 1]) p.box(x * (w / 2 - 0.2), 0, z * (d / 2 - 0.17), 0.13, h * 0.68, 0.13, shade(c, 0.8)); p.box(0, h * 0.62, 0, w * 0.95, top - h * 0.62, d * 0.92, shade(c, 0.88)); p.box(0, top - 0.002, 0, w - rail, 0.008, d - rail, ft);
    for (const s of [-1, 1]) { p.soft(0, top - 0.02, s * (d / 2 - rail / 2), w, rh + 0.02, rail, c, 0.015); p.soft(s * (w / 2 - rail / 2), top - 0.02, 0, rail, rh + 0.02, d, c, 0.015); p.box(0, top, s * (d / 2 - rail - 0.02), w - rail * 2, rh * 0.85, 0.045, shade(ft, 0.85)); p.box(s * (w / 2 - rail - 0.02), top, 0, 0.045, rh * 0.85, d - rail * 2, shade(ft, 0.85)); }
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) p.cyl(x * (w / 2 - rail - 0.005), h - 0.012, z * (d / 2 - rail + (x ? 0.005 : 0.03)), 0.06, 0.014, '#0d0d0f');
    const K = ['#e8b923', '#1f4fa8', '#c4302b', '#5a2d82', '#e2711d', '#1c7a43', '#7d1f2b', '#141414'], ball = (x, z, k) => p.raw(new THREE.SphereGeometry(r, 10, 8).translate(x, top + 0.006 + r, z), k); let n = 0; for (let i = 0; i < 5; i++) for (let j = 0; j <= i; j++) ball(w * 0.2 + i * r * 1.75, (j - i / 2) * r * 2.02, K[n++ % 8]); ball(-w * 0.24, 0, '#f6f4ea');
    p.raw(new THREE.CylinderGeometry(0.006, 0.013, 1.35, 8).rotateZ(Math.PI / 2 + 0.02).rotateY(0.25).translate(-w * 0.12, h + 0.012, d * 0.2), '#d9b27a');
  },
  airhockey(p, w, h, d, c) { const top = h - 0.05, ice = '#f1f6fb'; for (const x of [-1, 1]) p.box(x * w * 0.36, 0, 0, 0.12, h * 0.75, d * 0.72, shade(c, 0.75)); p.soft(0, h * 0.68, 0, w, top - h * 0.68 + 0.01, d, c, 0.03); p.box(0, top + 0.004, 0, w * 0.93, 0.008, d * 0.88, ice); for (const s of [-1, 1]) { p.soft(0, top, s * (d / 2 - 0.03), w, 0.05, 0.06, shade(c, 0.85), 0.02); for (const z of [-1, 1]) p.soft(s * (w / 2 - 0.03), top, z * d * 0.345, 0.06, 0.05, d * 0.31, shade(c, 0.85), 0.02); p.box(s * w * 0.27, top + 0.0125, 0, 0.012, 0.002, d * 0.88, '#2f6fd0'); p.cyl(s * w * 0.33, top + 0.012, d * 0.06 * s, 0.05, 0.02, '#d43a3a'); p.cyl(s * w * 0.33, top + 0.03, d * 0.06 * s, 0.02, 0.04, '#d43a3a'); } p.box(0, top + 0.0125, 0, 0.014, 0.002, d * 0.88, '#d43a3a'); p.cyl(w * 0.08, top + 0.012, -d * 0.1, 0.032, 0.006, '#d43a3a'); },
  poker(p, w, h, d, c) { const k = d / w, el = (r, t, y, col) => p.raw(new THREE.CylinderGeometry(r, r, t, 44).scale(1, 1, k).translate(0, y + t / 2, 0), col); for (const s of [-1, 1]) { p.box(s * w * 0.24, 0, 0, 0.07, h - 0.05, d * 0.42, shade('#3a2c22', 1)); p.box(s * w * 0.24, 0, 0, 0.1, 0.04, d * 0.62, '#2b211a'); } el(w / 2, 0.055, h - 0.055, '#2a2a2d'); el(w * 0.425, 0.004, h - 0.002, c); for (let i = 0; i < 4; i++) p.cyl(-w * 0.08 + i * 0.055, h + 0.002, i % 2 ? 0.03 : 0, 0.02, 0.02 + i * 0.008, ['#c4302b', '#1f4fa8', '#f2efe6', '#1c1c1f'][i]); },
  beerpong(p, w, h, d, c) { p.box(0, h - 0.03, 0, w, 0.03, d, c); for (const s of [-1, 1]) { p.box(s * (w / 2 - 0.006), h - 0.031, 0, 0.013, 0.032, d + 0.002, METAL); for (const z of [-1, 1]) p.raw(new THREE.CylinderGeometry(0.013, 0.013, h - 0.02, 8).rotateZ(s * 0.12).translate(s * w * 0.36, (h - 0.03) / 2, z * d * 0.4), METAL); } pongCups(p, w, h); },
  darts(p, w, h, d, c) { const R = Math.min(w, h) / 2, Z = d / 2, seg = (r0, r1, z, f) => { for (let i = 0; i < 20; i++) p.raw(new THREE.RingGeometry(r0 * R, r1 * R, 3, 1, (i - 0.5) * Math.PI / 10, Math.PI / 10).translate(0, R, z), f(i)); }; p.raw(new THREE.CylinderGeometry(R, R, d * 0.9, 40).rotateX(Math.PI / 2).translate(0, R, -d * 0.05), c); seg(0.07, 0.76, Z * 0.86, (i) => (i % 2 ? '#e8dcc0' : '#161616')); seg(0.44, 0.48, Z * 0.9, (i) => (i % 2 ? '#1f8a4c' : '#c4302b')); seg(0.72, 0.76, Z * 0.9, (i) => (i % 2 ? '#1f8a4c' : '#c4302b')); for (const [r, k] of [[0.075, '#1f8a4c'], [0.035, '#c4302b']]) p.raw(new THREE.CircleGeometry(r * R, 16).translate(0, R, Z * (r < 0.05 ? 0.95 : 0.92)), k); },
  arcade(p, w, h, d, c) { const t = 0.02, side = [[-0.5, 0], [0.42, 0], [0.42, 0.42], [0.5, 0.52], [0.5, 0.56], [0.14, 0.64], [0.02, 0.84], [0.3, 0.88], [0.3, 1], [-0.5, 1]]; for (const s of [-1, 1]) { const g = new THREE.ExtrudeGeometry(new THREE.Shape(side.map(([z, y]) => new THREE.Vector2(z * d, y * h))), { depth: t, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(s * (w / 2) + (s > 0 ? 0 : t), 0, 0); p.raw(g, c); }
    p.box(0, 0, -0.04 * d, w - t * 2, h * 0.52, d * 0.88, shade(c, 0.7)); p.box(0, h * 0.5, -d * 0.24, w - t * 2, h * 0.48, d * 0.48, shade(c, 0.55)); p.box(0, h * 0.89, d * 0.05, w - t * 2, h * 0.1, d * 0.48, '#ffd45e'); p.raw(new THREE.BoxGeometry(w - t * 2, 0.03, d * 0.42).rotateX(0.2).translate(0, h * 0.575, d * 0.3), '#202227'); p.raw(new THREE.BoxGeometry(w * 0.8, h * 0.21, 0.02).rotateX(-0.28).translate(0, h * 0.735, d * 0.085), '#16304f'); for (const s of [-1, 1]) { p.cyl(s * w * 0.27, h * 0.585, d * 0.3, 0.006, 0.06, METAL); p.ball(s * w * 0.27, h * 0.585 + 0.07, d * 0.3, 0.018, '#d2342f'); for (let i = 0; i < 3; i++) p.cyl(s * w * 0.1 + i * 0.035 - 0.035, h * 0.585, d * 0.33, 0.012, 0.012, ['#4aa8ff', '#ffd45e', '#58d17a'][i]); } p.box(0, h * 0.2, d * 0.405, w * 0.3, h * 0.16, 0.012, '#26282d'); },
  /* ---- Folding chairs ---- */
  foldchair(p, w, h, d, c) { // open: crossed legs, seat, curved back
    const seat = h * 0.56, k = steel(c), rod = (x, a, b) => { const v = new THREE.Vector3(0, b[0] - a[0], b[1] - a[1]), g = new THREE.CylinderGeometry(0.011, 0.011, v.length(), 8).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize())); p.raw(g.translate(x, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2), k); }, x = w / 2 - 0.015;
    for (const s of [-1, 1]) { rod(s * x, [0.005, d / 2 - 0.02], [h - 0.02, -d / 2 + 0.02]); rod(s * (x - 0.03), [0.005, -d / 2 + 0.02], [seat, d / 2 - 0.09]); } for (const [y, z] of [[0.09, -d / 2 + 0.07], [0.09, d / 2 - 0.05]]) p.raw(new THREE.CylinderGeometry(0.009, 0.009, w - 0.06, 8).rotateZ(Math.PI / 2).translate(0, y, z), k);
    p.soft(0, seat - 0.02, 0.01, w - 0.05, 0.03, d * 0.8, c, 0.012); p.raw(new THREE.BoxGeometry(w - 0.02, h * 0.2, 0.018).rotateX(-0.3).translate(0, h * 0.88, -d / 2 + 0.05), c);
  },
  foldedchair(p, w, h, d, c) { folded(p, w, h, d, c, (g) => g); },
  foldedtable(p, w, h, d, c) { shutTable(p, w, h, d, c, 0); },
  tablestack(p, w, h, d, c) { // folded tables standing up in a row, front to back: a deeper stack has more tables
    const n = Math.max(1, Math.round(d / 0.076)), s = d / n; for (let i = 0; i < n; i++) shutTable(p, w - 0.014, h, s * 0.93, i % 2 ? shade(c, 0.93) : c, s * (i + 0.5) - d / 2, i % 2 ? 0.007 : -0.007);
  },
  chairstack(p, w, h, d, c) { // folded chairs standing up in a row, front to back: a deeper stack has more chairs
    const n = Math.max(1, Math.round(d / 0.045)), s = d / n; for (let i = 0; i < n; i++) folded(p, w - 0.012, h, s * 0.92, i % 2 ? shade(c, 0.9) : c, (g) => g.translate(i % 2 ? 0.006 : -0.006, 0, s * (i + 0.5) - d / 2));
  },
  ladder(p, w, h, d, c) { for (const y of [0, h - 0.06]) p.box(0, y, 0, w, 0.06, d, c); const n = Math.round(w / 0.3); for (let i = 0; i < n; i++) p.box(-w / 2 + (w / n) * (i + 0.5), 0.03, 0, 0.03, h - 0.06, d * 0.6, c); },
  freddy(p, w, h, d, c, how) { SHAPES.person(p, w, h, d, c, how, wearing({ ...(Array.isArray(how) ? how[2] : null), c })); },
  person(p, w, h, d, c, how, fit) { // one jointed figure; how = [pose, height of what it sits on in inches, and for Freddy the object itself, for his clothes, and 'legs' or 'torso' for just that part]; fit: Freddy, in this outfit
    const [k, up, , only] = Array.isArray(how) ? how : [0, 0], S = stature({ f: k, h: h / INCH, d: d / INCH }) * INCH, q = S / 1.778, u = w / 0.508, skin = fit ? '#e0b092' : '#d9a98a', pants = !fit ? '#2c3444' : fit.pants, puff = fit?.puffy ? 1.3 : 1, turn = (a) => (a * Math.PI) / 180;
    const go = (from, a, l) => new THREE.Vector3(from.x, from.y + Math.cos(turn(a)) * l, from.z + Math.sin(turn(a)) * l); // angles: 0 up, 90 to the front, 180 down, -90 to the back
    const limb = (A, B, r, col) => { const v = new THREE.Vector3().subVectors(B, A); p.raw(new THREE.CapsuleGeometry(r, v.length(), 4, 10).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), col); };
    const part = (g, a, at, col) => p.raw(g.rotateX(turn(a)).translate(at.x, at.y, at.z), col), T = 0.245 * S, tr = 0.072 * q;
    let y = tr, z = 0, back = 0, thigh = 180, shin = 180, arm = 178, fore = 170;
    if (k === 0) y = 0.53 * S;
    else if (k === 1) { // knees over the edge; a low seat lifts the knees, then the feet slide forward
      const rise = clampTo(Math.max(0, 0.285 * S - up * INCH - tr), T * 0.6), v = up * INCH + tr + rise - 0.04 * S; z = -d / 2 + 0.085 * S; back = -6; thigh = 90 - Math.asin(rise / T) * (180 / Math.PI); shin = v < T ? 180 - Math.acos(Math.max(0, v / T)) * (180 / Math.PI) : 180; arm = 163; fore = 106;
    } else if (k === 2) { y = 0.062 * S; z = -0.03 * S; back = -90; thigh = shin = arm = fore = 90; }
    else if (k === 3) { z = -d / 2 + 0.23 * S; back = -22; thigh = 72; shin = 108; arm = 160; fore = 100; }
    else { y = tr * 0.8; z = -d / 2 + 0.44 * S; back = -62; thigh = 80; shin = 80; arm = 112; fore = 66; }
    const hip = new THREE.Vector3(0, y, z), neck = go(hip, back, 0.3 * S), tilt = k === 2 ? back : back * 0.7, head = go(neck, tilt, 0.082 * S);
    for (const s of [-1, 1]) {
      const a = new THREE.Vector3(s * w * 0.17, y, z), b = go(a, thigh, T), e = go(b, shin, T); if (only !== 'torso') { limb(a, b, tr * Math.min(1.15, u), pants); limb(b, e, (fit?.shorts ? 0.047 : 0.053) * q * Math.min(1.15, u), fit?.shorts ? skin : pants);
      if (fit?.ribs) for (const [A, B, r] of [[a, b, tr * Math.min(1.15, u)], [b, e, 0.053 * q * Math.min(1.15, u)]]) { const v = new THREE.Vector3().subVectors(B, A), l = v.length(), Q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.normalize()); for (let i = 0; i < 16; i++) { const t = (i * Math.PI) / 8; p.raw(new THREE.CylinderGeometry(0.0034 * q, 0.0034 * q, l, 5, 1, true).translate(Math.cos(t) * r, 0, Math.sin(t) * r).applyQuaternion(Q).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), shade(pants, 0.8)); } } // corduroy
      const flat = k === 1 ? 180 : shin; part(new RoundedBoxGeometry(0.095 * q, 0.07 * q, 0.145 * S, 2, 0.03 * q).translate(0, -0.005 * q, 0.035 * S), flat - 180, e, fit?.shoes || '#23252b'); } if (only) continue;
      const m = go(hip, back, 0.262 * S); m.x = s * (w / 2 - 0.052 * q); const n = go(m, arm, 0.165 * S), i = go(n, fore, 0.135 * S); limb(m, n, (fit?.bare ? 0.04 : 0.044) * q * puff, fit?.bare ? skin : c); limb(n, i, (fit?.long ? 0.038 : 0.034) * q * puff, fit?.long ? c : skin); part(new THREE.IcosahedronGeometry(0.045 * q, 1), 0, go(i, fore, 0.025 * S), skin);
    }
    if (only === 'legs') return; part(new RoundedBoxGeometry(w * 0.68, 0.32 * S, 0.12 * S, 3, 0.055 * S).translate(0, 0.14 * S, 0), back, hip, c); limb(neck, go(neck, tilt, 0.03 * S), 0.045 * q, skin);
    if (fit) { wear(fit, S, w, c, (g, col) => part(g, back, hip, col), (g, col) => part(g, tilt, head, col), how?.[2]?.ha, how?.[2]?.ve); curls(part, S, tilt, head, skin, how?.[2]?.ha, how?.[2]?.hc || HAIR); return; } part(new THREE.IcosahedronGeometry(0.06 * S, 2).scale(0.88, 1.18, 1), tilt, head, skin); part(new THREE.IcosahedronGeometry(0.063 * S, 2).scale(0.9, 1.06, 0.98).translate(0, 0.014 * S, -0.012 * S), tilt, head, '#3b2a20');
  },
  box(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d, c, 0.01); },
  cylinder(p, w, h, d, c) { p.raw(new THREE.CylinderGeometry(0.5, 0.5, h, 32).scale(w, 1, d).translate(0, h / 2, 0), c); },
};
/* People. Poses: 0 standing, 1 sitting, 2 lying, 3 sitting with the legs out, 4 lying in a hammock.
   bodySize: height and depth in inches for a person that tall; stature: how tall they are, back from their size in a pose. */
const POSED = [[1, 12 / 70], [0.53, 0.35], [0.17, 1], [0.5, 0.78], [0.34, 0.95]];
export const bodySize = (f, tall) => POSED[f].map((k) => k * tall);
export const stature = (o) => { const f = o.f || 0, by = f > 1 ? 1 : 0; return Math.max(0.5, Math.round(((by ? o.d : o.h) / POSED[f][by]) * 2) / 2); };
/* The same for a gremlin or a teddy bear: its own drawing cut at the shoulders and elbows, so at rest it looks exactly the same. */
const LEFTY = new Set(['gremlinfat', 'gremlinparty', 'gremlinwizard']); // the other hand is full
function toyLimbs(o) {
  const p = painter(); SHAPES[o.s](p, o.w * INCH, o.h * INCH, o.d * INCH, o.c); const { bones: B, parts, tags } = p, box = new THREE.Box3(); for (const g of parts) { g.computeBoundingBox(); box.union(g.boundingBox); }
  const size = box.getSize(new THREE.Vector3()), T = new THREE.Matrix4().makeScale((o.w * INCH) / size.x, (o.h * INCH) / size.y, (o.d * INCH) / size.z).multiply(new THREE.Matrix4().makeTranslation(-(box.min.x + box.max.x) / 2, -box.min.y, -(box.min.z + box.max.z) / 2)); // the same last stretch as buildShape
  const v = (a) => new THREE.Vector3(...B.at(a)).applyMatrix4(T), piece = (n) => { const g = mergeGeometries(parts.filter((_, i) => tags[i] === n)); return g.applyMatrix4(T); }, UP = new THREE.Vector3(0, 1, 0);
  const arms = B.arms.map((a) => a.map(v)), own = (g, a, b) => g.translate(-a.x, -a.y, -a.z).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(b.clone().sub(a).normalize(), UP)), k = B.k, out = { S: B.S * k, hip: v(B.hip), shoulder: arms.map((a) => a[0]), idle: arms.map((a) => a[2]), side: [-1, 1], sit: 0, L1: arms[0][0].distanceTo(arms[0][1]), L2: arms[0][1].distanceTo(arms[0][2]), mouth: v(B.mouth), toy: k, hand: B.hand * k, main: LEFTY.has(o.s) ? 0 : 1, pocket: v(B.pocket), legs: piece('legs'), torso: piece(''), upper: arms.map((a, i) => own(piece('u' + i), a[0], a[1])), fore: arms.map((a, i) => own(piece('f' + i), a[1], a[2])) };
  parts.forEach((g) => g.dispose()); return out;
}
/* A person in pieces that can move: legs, torso with the head, and both arms, each arm piece starting at its joint and pointing up. Joints in metres, in the person's own space. */
export function limbs(o) {
  if (MORE.BEASTS.has(o.s)) return toyLimbs(o);
  const fit = o.s === 'freddy' ? wearing(o) : null, k = o.f || 0, S = stature(o) * INCH, q = S / 1.778, w = o.w * INCH, d = o.d * INCH, skin = fit ? '#e0b092' : '#d9a98a', puff = fit?.puffy ? 1.3 : 1, L1 = 0.165 * S, L2 = 0.135 * S, tr = 0.072 * q, T = 0.245 * S;
  const go = (from, a, l) => new THREE.Vector3(from.x, from.y + Math.cos((a * Math.PI) / 180) * l, from.z + Math.sin((a * Math.PI) / 180) * l), low = clampTo(Math.max(0, 0.285 * S - (o.y || 0) * INCH - tr), T * 0.6);
  const [y, z, back, arm, fore, sit] = [[0.53 * S, 0, 0, 178, 170, 0], [tr, -d / 2 + 0.085 * S, -6, 163, 106, 0], [0.062 * S, -0.03 * S, -90, 90, 90, 1.15], [tr, -d / 2 + 0.23 * S, -22, 160, 100, 0.12], [tr * 0.8, -d / 2 + 0.44 * S, -62, 112, 66, 0.6]][k], lap = low + tr + (o.y || 0) * INCH - 0.04 * S, [thigh, shin] = [[180, 180], [90 - Math.asin(low / T) * (180 / Math.PI), lap < T ? 180 - Math.acos(Math.max(0, lap / T)) * (180 / Math.PI) : 180], [90, 90], [72, 108], [80, 80]][k];
  const hip = new THREE.Vector3(0, y, z), neck = go(hip, back, 0.3 * S), tilt = k === 2 ? back : back * 0.7, head = go(neck, tilt, 0.082 * S), t = (tilt * Math.PI) / 180, side = [-1, 1], legs = k ? side.flatMap((s) => { const a = new THREE.Vector3(s * w * 0.17, y, z), b = go(a, thigh, T); return [[a, b, tr], [b, go(b, shin, T), 0.053 * q]]; }) : [];
  const shoulder = side.map((s) => { const m = go(hip, back, 0.262 * S); m.x = s * (w / 2 - 0.052 * q); return m; }), idle = shoulder.map((m) => go(go(m, arm, L1), fore, L2 + 0.025 * S)), piece = (fn) => { const p = painter(); fn(p); return p.done(); }, pill = (p, r, l, c) => p.raw(new THREE.CapsuleGeometry(r, l, 4, 10).translate(0, l / 2, 0), c), part = (n) => buildShape(o.s, o.w, o.h, o.d, o.c, [k, o.y, o, n]);
  return { S, hip, shoulder, idle, side, sit, back: (back * Math.PI) / 180, lap: legs, thick: 0.045 * q, hand: 1, main: 1, pocket: hip.clone().add(new THREE.Vector3(0.1 * S, k ? 0.05 * S : -0.01 * S, 0.035 * S)), L1, L2: L2 + 0.025 * S, mouth: new THREE.Vector3(0, -0.0355 * S, 0.062 * S).applyAxisAngle(new THREE.Vector3(1, 0, 0), t).add(head), legs: part('legs'), torso: part('torso'), upper: side.map(() => piece((p) => pill(p, (fit?.bare ? 0.04 : 0.044) * q * puff, L1, fit?.bare ? skin : o.c))), fore: side.map(() => piece((p) => { pill(p, (fit?.long ? 0.038 : 0.034) * q * puff, L2, fit?.long ? o.c : skin); p.raw(new THREE.IcosahedronGeometry(0.045 * q, 1).translate(0, L2 + 0.025 * S, 0), skin); })) };
}
/* Where a person fits on a piece: where their back (or the top of their head) goes, in metres around its middle; y in inches; r the way they face; f the pose.
   alt: only when asked for (lying on a couch, sitting on the edge of a bed). tall in inches. */
export function seats(o, tall = 70) {
  if (o.m) return []; const w = o.w * INCH, h = o.h * INCH, d = o.d * INCH, S = tall * INCH, l = [], edge = (back, front) => Math.max(back, front - 0.3 * S), put = (x, z, y, r = 0, f = 1, more) => l.push({ x, z, y: Math.round((y / INCH) * 4) / 4, r, f, ...more }), row = (n, wide, fn) => { for (let i = 0; i < n; i++) fn((wide / n) * (i + 0.5) - wide / 2); }, long = (len) => (len >= S * 0.95 ? 2 : len >= S * 0.72 ? 3 : 0);
  switch (o.s) {
    case 'chair': put(0, -d / 2 + 0.035, Math.min(0.46, h * 0.53) + 0.025); break;
    case 'foldchair': put(0, -d / 2 + 0.07, h * 0.56 + 0.01); break;
    case 'barchair': put(0, -d / 2 + 0.06, h * 0.68 + 0.055); break;
    case 'campchair': put(0, -d * 0.36, h * 0.46 + 0.015); break;
    case 'adirondack': put(0, -d * 0.16, h * 0.33 + 0.01); break;
    case 'beanbag': put(0, -d * 0.12, h * 0.66); break;
    case 'hottub': put(0, -d / 2 + 0.3, h * 0.3, 0, 3); put(0, d / 2 - 0.3, h * 0.3, 180, 3); break;
    case 'office': put(0, -d * 0.36 + 0.04, Math.min(0.48, h * 0.48) + 0.04); break;
    case 'deskset': { const cd = Math.min(0.62, d * 0.55); put(-w * 0.1, d / 2 - cd / 2 + cd * 0.36 - 0.04, Math.min(0.48, h * 0.48) + 0.04, 180); break; }
    case 'stool': put(0, -0.13, h); break;
    case 'bench': case 'flatbench': row(Math.max(1, Math.round(w / 0.6)), w, (x) => put(x, -0.14, h)); break;
    case 'ottoman': row(Math.max(1, Math.round(w / 0.7)), w, (x) => put(x, -0.15, h)); break;
    case 'lounge': put(0, edge(-d * 0.4 + 0.07, d * 0.49), h * 0.36 + 0.09); break;
    case 'toilet': put(0, -d / 2 + 0.2, h * 0.48 + 0.03); break;
    case 'picnic': for (const s of [1, -1]) row(Math.max(1, Math.round(w / 0.65)), w, (x) => put(x, s * (d * 0.41 + 0.14), h * 0.56 + 0.04, s > 0 ? 180 : 0)); break;
    case 'sofa': case 'armchair': case 'patiosofa': case 'patiochair': {
      const arm = Math.min(0.17, w * 0.13), seat = Math.min(0.44, h * 0.55) * 1.04, back = d * 0.24, iw = w - arm * 2; row(Math.max(1, Math.round(iw / 0.72)), iw, (x) => put(x, edge(-d / 2 + back * 1.3, d / 2), seat));
      const f = long(iw); if (f) put(-iw / 2, back * 0.4, seat, 90, f, { alt: true }); break;
    }
    case 'sectional': case 'patiosectional': {
      const sd = Math.min(d, 0.95), arm = 0.15, seat = Math.min(0.44, h * 0.55) * 1.04, cw = Math.min(0.95, w * 0.4), s = o.f ? -1 : 1, iw = w - cw - arm, zb = -d / 2 + 0.36, n = Math.max(1, Math.round(iw / 0.75));
      for (let i = 0; i < n; i++) put(-s * (w / 2 - arm - (iw / n) * (i + 0.5)), edge(zb, -d / 2 + sd), seat); put(s * (w / 2 - cw / 2), zb, seat, 0, d - 0.36 > S * 0.62 ? 3 : 1);
      const f = long(iw + cw); if (f) put(-s * (w / 2 - arm), -d / 2 + 0.36 + (sd - 0.36) / 2, seat, s > 0 ? 90 : 270, f, { alt: true }); break;
    }
    case 'consolesectional': case 'reclinesectional': { const { l: spots, lie } = placesOn(o, S); for (const q of spots) put(q.x, q.z, q.y, q.r, q.f); const f = lie && long(lie.len); if (f) put(lie.x, lie.z, lie.y, lie.r, f, { alt: true }); break; }
    case 'bed': case 'softbed': {
      const head = Math.min(0.08, d * 0.05), y = Math.min(0.56, h * 0.62) + 0.05, n = w > 1.2 ? 2 : 1, pw = Math.min(0.68, (w - 0.1) / n) + 0.03; for (let i = 0; i < n; i++) put((i - (n - 1) / 2) * pw, -d / 2 + head + 0.05, y, 0, 2);
      put(w / 2 - 0.42, d * 0.08, y, 90, 1, { alt: true }); put(-w / 2 + 0.42, d * 0.08, y, 270, 1, { alt: true }); put(0, d / 2 - 0.42, y, 0, 1, { alt: true }); break;
    }
    case 'bunk': for (const y of [h * 0.2, h * 0.66]) put(0, -d / 2 + 0.05, y + 0.25, 0, 2); break;
    case 'tub': if (w > d) put(-w / 2 + 0.12, 0, h * 0.3, 90, 3); else put(0, -d / 2 + 0.12, h * 0.3, 0, 3); break;
    case 'hammock': put(0, 0, Math.min(0.42, h * 0.4) + 0.015, 90, 4, { mid: true }); break;
  }
  return l;
}
/* The floor a piece really covers, as rectangles around its middle [x0, z0, x1, z1] in metres. The open corner of an L is free. */
export function footprint(o) {
  const w = o.w * INCH, d = o.d * INCH, a = w / 2, b = d / 2, s = o.f ? -1 : 1, L = (t, side, cw) => [[-a, -b, a, -b + t], side > 0 ? [a - cw, -b, a, b] : [-a, -b, -a + cw, b]];
  if (o.m) return [[-a, -b, a, b]];
  if (Object.hasOwn(MORE.FOOT, o.s)) { const [x, z] = MORE.FOOT[o.s](); return [[-Math.min(a, x / 2), -Math.min(b, z / 2), Math.min(a, x / 2), Math.min(b, z / 2)]]; }
  if (RECLINES.has(o.s)) return floorOf(o);
  if (o.s === 'sectional' || o.s === 'patiosectional') return L(Math.min(d, 0.95), s, Math.min(0.95, w * 0.4));
  if (o.s === 'ldesk') { const t = Math.min(0.6, d * 0.5, w * 0.45); return L(t, -s, t); }
  return [[-a, -b, a, b]];
}
/* What a basketball hoop is really made of, as boxes [x0, z0, x1, z1, from, to] in metres (the drawing uses the same numbers): the space under the arms, backboard and rim is free. null: a plain block. */
export function bulk(o) {
  if (o.s !== 'hoop' || o.m) return null; const w = o.w * INCH, h = o.h * INCH, d = o.d * INCH, rim = h * 0.8, bz = d * 0.02, R = Math.min(0.2286, w * 0.22), pz = -d / 2 + 0.36;
  return [[-w * 0.36, -d / 2, w * 0.36, d * 0.04, 0, 0.18], [-0.045, pz - 0.045, 0.045, pz + 0.045, 0.15, 0.15 + h * 0.86], [-0.03, Math.min(pz, bz), 0.03, Math.max(pz, bz), rim + 0.05, rim + 0.47], [-w / 2, bz - 0.02, w / 2, bz + 0.03, rim - 0.12, h], [-R, bz + 0.02, R, bz + 0.17 + R * 2, rim - 0.4, rim + 0.02]];
}
/* Couches, tables, benches and gym gear that can be stood on one end to store them. Their saved shape is then 'onend', with the real one in `vs` and width and height swapped, so everything else treats them as a plain tall block. */
export const STANDS = new Set(['sofa', 'sectional', 'consolesectional', 'reclinesectional', 'patiosofa', 'patiosectional', 'table', 'round', 'plastic', 'poker', 'foldedtable', 'tablestack', 'multigame', 'foosball', 'pool', 'pingpong', 'airhockey', 'beerpong', 'picnic', 'sofatable', 'bench', 'weightbench', 'flatbench', 'walkpad', 'rower', 'barbell', 'ezbar', 'wplate', 'aerostep']);
export const laidDown = (o) => (o.s === 'onend' && STANDS.has(o.vs) ? { ...o, s: o.vs, vs: '', w: o.h, h: o.w * folds(o.vs) } : o);
export const folds = (s) => (s === 'weightbench' ? 2.4 : 1); // its back folds flat when it is stood up, so it is that much thinner
/* Things made of many small pieces: past this size (inches) they are drawn that big and stretched. A 100 in pile of toilet paper would lock the page. */
const MOST = { beers: 40, cups: 40, eggs: 40, foodbox: 40, mugs: 40, papertowel: 40, partycups: 40, sauce: 40, spice: 60, spinrack: 40, tproll: 30, watercase: 40, winerack: 72, pegboard: 120, patiosectional: 220 };
export function buildShape(shape, wIn, hIn, dIn, color, flip) {
  const most = Object.hasOwn(MOST, shape) ? MOST[shape] : 1e9; if (Math.max(wIn, hIn, dIn) > most) { const s = [wIn, hIn, dIn], m = s.map((v) => Math.min(v, most)); return buildShape(shape, ...m, color, flip).scale(...s.map((v, i) => v / m[i])); }
  if (shape === 'onend' && STANDS.has(flip?.vs)) return buildShape(flip.vs === 'weightbench' ? 'flatbench' : flip.vs, hIn, wIn, dIn, color, flip.f).rotateZ(Math.PI / 2).translate((wIn * INCH) / 2, (hIn * INCH) / 2, 0);
  const p = painter();
  (Object.hasOwn(SHAPES, shape) ? SHAPES[shape] : SHAPES.box)(p, wIn * INCH, hIn * INCH, dIn * INCH, color, flip);
  const g = p.done(); if (!Object.hasOwn(MORE.SHAPES, shape) || shape === 'tvarm' /* its arm reaches out of its size */ || typeof flip === 'string') return g; // a string: only a part of it
  g.computeBoundingBox(); const { min: a, max: b } = g.boundingBox, k = [wIn, hIn, dIn].map((v, i) => (v * INCH) / Math.max(1e-4, b.getComponent(i) - a.getComponent(i))); // stretched the last bit, so it is exactly the size it says
  return g.translate(-(a.x + b.x) / 2, -a.y, -(a.z + b.z) / 2).scale(...k);
}

/* name, shape, w, d, h (inches), colour, height off the floor */
const T = (n, s, w, d, h, c, y = 0) => ({ n, s, w, d, h, c, y });
export const CATALOG = {
  Beds: [T('Twin bed', 'bed', 40, 78, 40, '#8fa3b5'), T('Twin XL bed', 'bed', 40, 83, 40, '#8fa3b5'), T('Full bed', 'bed', 56, 78, 42, '#a9b3a0'), T('Queen bed', 'bed', 62, 83, 44, '#b7a994'), T('King bed', 'bed', 78, 83, 46, '#8a93a3'), T('Cal king bed', 'bed', 74, 87, 46, '#8a93a3'), T('Upholstered full bed', 'softbed', 57, 79, 43, '#b7a994'), T('Upholstered queen bed', 'softbed', 63, 84, 43, '#b7a994'), T('Upholstered king bed', 'softbed', 79, 84, 45, '#8d9096'), T('Bunk bed', 'bunk', 42, 79, 66, '#9a6b3f'), T('Daybed', 'sofa', 80, 42, 34, '#c9c2b4')],
  Couches: [T('Loveseat', 'sofa', 60, 36, 33, '#7d8b99'), T('Couch', 'sofa', 84, 37, 33, '#8c8f86'), T('Big couch', 'sofa', 96, 40, 34, '#8a7a68'), T('Sectional', 'sectional', 108, 84, 33, '#9b9689'), T('Small sectional', 'sectional', 84, 60, 33, '#6f7f8c'), T('Reclining sectional', 'consolesectional', 114, 102, 41.5, '#5c5d62'), T('La-Z-Boy reclining sectional', 'reclinesectional', 101.5, 101.5, 40, '#6e5747'), T('Futon', 'sofa', 76, 36, 32, '#474b55'), T('Ottoman', 'ottoman', 30, 24, 17, '#9b9689')],
  Chairs: [T('Armchair', 'armchair', 34, 34, 33, '#b0805a'), T('Recliner', 'armchair', 38, 39, 41, '#5b4a40'), T('Dining chair', 'chair', 18, 20, 34, '#b98a55'), T('Desk chair', 'office', 25, 25, 40, '#33363c'), T('Gaming chair', 'office', 27, 27, 50, '#8e2f35'), T('Folding chair', 'foldchair', 18, 19, 31, '#4a4d52'), T('Plastic folding chair', 'foldchair', 18, 19, 31, '#d9d2c2'), T('Folded chair', 'foldedchair', 18, 3, 38, '#4a4d52'), T('Folded chair stack', 'chairstack', 18, 14, 38, '#4a4d52'), T('Bar stool', 'stool', 16, 16, 28, '#a87b4c'), T('Bench', 'bench', 48, 15, 18, '#a87b4c')],
  Tables: [T('Coffee table', 'table', 48, 24, 17, '#9a6b3f'), T('Round coffee table', 'round', 34, 34, 16, '#9a6b3f'), T('Side table', 'table', 20, 20, 22, '#9a6b3f'), T('Nightstand', 'nightstand', 20, 16, 24, '#a77a4d'), T('Dining table for 4', 'table', 48, 30, 30, '#a5743f'), T('Plastic table 4 ft', 'plastic', 48, 24, 29, '#d9d2c2'), T('Plastic table 6 ft', 'plastic', 72, 30, 29, '#d9d2c2'), T('Plastic table 8 ft', 'plastic', 96, 30, 29, '#d9d2c2'), T('Plastic coffee table', 'plastic', 48, 24, 17, '#d9d2c2'), T('Plastic side table', 'plastic', 20, 20, 22, '#d9d2c2'), T('Plastic cart', 'island', 36, 20, 36, '#d9d2c2'), T('Plastic card table', 'plastic', 34, 34, 29, '#d9d2c2'), T('Folded table', 'foldedtable', 36, 3, 30, '#d9d2c2'), T('Folded table stack', 'tablestack', 36, 12, 30, '#d9d2c2'), T('Dining table for 6', 'table', 72, 36, 30, '#a5743f'), T('Round dining table', 'round', 42, 42, 30, '#a5743f'), T('Bar table', 'island', 48, 26, 36, '#c99c62'), T('Console table', 'table', 48, 14, 30, '#7d5a3a')],
  Desks: [T('Desk + chair', 'deskset', 55, 46, 40, '#b08a5e'), T('L-shaped desk', 'ldesk', 60, 55, 29, '#7d5a3a'), T('Writing desk', 'table', 47, 24, 30, '#b98a55'), T('Small desk', 'desk', 40, 20, 29, '#b08a5e'), T('Desk', 'desk', 55, 28, 29, '#b08a5e'), T('Big desk', 'desk', 70, 30, 29, '#7d5a3a'), T('Standing desk', 'standing', 60, 30, 44, '#c9ab82'), T('Monitor 24"', 'tvstandup', 21.5, 8, 17.5, '#111111'), T('Monitor 27"', 'tvstandup', 24, 8, 19, '#111111'), T('Monitor 32"', 'tvstandup', 28.5, 9, 21.5, '#111111'), T('Ultrawide monitor 34"', 'tvstandup', 32, 9, 18, '#111111'), T('Laptop', 'laptop', 13, 13, 9, '#b9bec4'), T('Keyboard', 'keyboard', 17, 5, 1.2, '#d9dbde'), T('Keyboard + mouse', 'keyboard', 22, 5, 1.4, '#d9dbde')],
  Storage: [T('Shoe rack', 'shoerack', 30, 12, 20, '#b98a55'), T('Tall shoe rack', 'shoerack', 30, 12, 45, '#3a3c41'), T('Pair of shoes', 'shoes', 8, 11, 4.5, '#c9cdd2'), T('Shoes, 3 pairs', 'shoes', 26, 11, 4.5, '#c9cdd2'), T('Dresser', 'dresser', 58, 18, 32, '#e9e6df'), T('Tall dresser', 'dresser', 32, 18, 50, '#e9e6df'), T('Wardrobe', 'wardrobe', 48, 24, 78, '#e9e6df'), T('Bookshelf', 'shelf', 32, 12, 72, '#a77a4d'), T('Wall shelf', 'ledge', 32, 9, 1.5, '#a77a4d', 54), T('Small wall shelf', 'ledge', 18, 7, 1.5, '#a77a4d', 54), T('Long wall shelf', 'ledge', 48, 10, 1.5, '#a77a4d', 54), T('Hoodie', 'hoodie', 25, 6, 31, '#8b8f94', 38), T('Black hoodie', 'hoodie', 25, 6, 31, '#26272b', 38), T('Jacket', 'jacket', 25, 6, 31, '#55603f', 38), T('Denim jacket', 'jacket', 24, 5, 27, '#4d6f94', 42), T('Leather jacket', 'jacket', 25, 6, 28, '#2b2422', 41), T('Long coat', 'jacket', 25, 6, 46, '#a98357', 24), T('Mini bedroom trash can', 'minibin', 9, 9, 11, '#3a3c41'), T('Keys, wallet, phone', 'pocket', 11, 8, 1.8, '#6b4630'), T('Books', 'books', 12, 7, 10, '#8c4a3c'), T('Folded clothes', 'folded', 12, 10, 9, '#8fa3b5'), T('Storage bin', 'crate', 16, 11, 9, '#8d9aa6'), T('Cube shelf', 'cubes', 58, 15, 58, '#efece6'), T('Low cube shelf', 'cubes', 58, 15, 30, '#efece6'), T('TV console', 'console', 60, 16, 22, '#7a5236'), T('Long TV console', 'console', 78, 17, 22, '#7a5236'), T('White TV console', 'console', 60, 16, 22, '#efece6'), T('TV stand', 'dresser', 60, 16, 21, '#8a6240'), T('Metal shelf', 'wire', 36, 16, 72, '#3a3c41'), T('Clothes rack', 'rack', 44, 18, 62, '#2f3136'), T('Rolling cart', 'cart', 18, 14, 31, '#f1f0ec'), T('Clothes drying rack', 'airer', 30, 22, 40, '#eceef0'), T('Small laundry basket', 'basket', 18, 13, 9, '#f1f0ec'), T('Medium laundry basket', 'basket', 23, 17, 11, '#f1f0ec'), T('Large laundry basket', 'basket', 27, 19, 15, '#f1f0ec'), T('Laundry hamper', 'hamper', 17, 13, 24, '#c9b79a'), T('Double laundry hamper', 'hamper', 28, 15, 26, '#8d9299')],
  Decor: [T('TV 43"', 'tv', 38, 3, 22, '#111111', 44), T('TV 55"', 'tv', 49, 3, 28, '#111111', 42), T('TV 65"', 'tv', 57, 3, 33, '#111111', 40), T('TV 75"', 'tv', 66, 3, 38, '#111111', 38), T('TV 85"', 'tv', 74.5, 3, 42.5, '#111111', 34), T('Projector', 'projector', 13, 10, 5, '#f1f1ee'), T('Mini projector', 'projector', 7, 6, 5, '#2c2e33'), T('Projector stand', 'projstand', 16, 14, 42, '#2b2b2e'), T('Projector screen 100"', 'screen', 92, 3, 54, '#f4f4f1', 30), T('Projector screen 120"', 'screen', 109.5, 3, 64, '#f4f4f1', 24), T('Wall sconce', 'sconce', 5, 6, 12, '#2b2b2e', 62), T('Brass wall sconce', 'sconce', 5, 6, 12, '#b08d4f', 62), T('Globe wall sconce', 'globe', 7, 8, 12, '#b08d4f', 62), T('String lights', 'lights', 120, 4, 18, '#ffc36a', 62), T('Rug 5 x 8', 'rug', 60, 96, 0.5, '#a56a55'), T('Rug 8 x 10', 'rug', 96, 120, 0.5, '#6d7f8e'), T('Round rug', 'roundrug', 72, 72, 0.5, '#c2b59b'), T('Floor lamp', 'lamp', 16, 16, 60, '#f2e3bd'), T('Plant', 'plant', 24, 24, 48, '#4f7a45'), T('Small plant', 'plant', 12, 12, 18, '#4f7a45'), T('Mirror', 'mirror', 24, 2, 64, '#3a3a3c'), T('Small wall mirror', 'wallmirror', 16, 1.5, 20, '#3a3a3c', 50), T('Wall mirror', 'wallmirror', 24, 1.5, 36, '#3a3a3c', 42), T('Large wall mirror', 'wallmirror', 36, 1.5, 48, '#b08d4f', 34), T('Wide wall mirror', 'wallmirror', 48, 1.5, 30, '#3a3a3c', 44), T('Full length wall mirror', 'wallmirror', 20, 1.5, 60, '#b98a55', 12), T('Small round wall mirror', 'roundmirror', 18, 1.5, 18, '#b08d4f', 52), T('Round wall mirror', 'roundmirror', 28, 1.5, 28, '#3a3a3c', 46), T('Large round wall mirror', 'roundmirror', 36, 1.5, 36, '#3a3a3c', 42), T('Oval wall mirror', 'roundmirror', 22, 1.5, 34, '#b08d4f', 43)],
  Appliances: [T('Fridge', 'fridge', 30, 31, 67, '#26272a'), T('Mini fridge', 'minifridge', 18.75, 17.5, 33, '#26272a'), T('Mini fridge + freezer', 'fridge', 18, 19.75, 34, '#26272a'), T('Stove', 'stove', 30, 27, 46, '#1f2023'), T('Cabinet + counter', 'counter', 36, 25, 36, '#c89455'), T('Wall cabinet', 'upper', 36, 13, 30, '#c89455', 56), T('Washer', 'washer', 27, 28, 39, '#eceef0'), T('Dryer', 'washer', 27, 28, 39, '#dfe2e6'), T('Portable AC', 'ac', 17, 14, 30, '#eceae5')],
  Kitchen: [T('Air fryer', 'airfryer', 11, 14, 13, '#26272a'), T('Single induction cooktop', 'induction', 11.5, 14, 2.5, '#141518'), T('Double induction cooktop', 'induction', 23.5, 14, 2.5, '#141518'), T('VEVOR griddle 14"', 'griddle', 14.25, 15, 8, '#c4c8cd'), T('VEVOR griddle 21"', 'griddle', 21.25, 17, 8.75, '#c4c8cd'), T('VEVOR griddle 28"', 'griddle', 29, 19, 9, '#c4c8cd'), T('Dish drying rack', 'dishrack', 17, 13, 9, '#8d9299'), T('Spice rack', 'spice', 13, 4, 15, '#b98a55'), T('Rotary spice rack', 'spinrack', 8, 8, 12, '#b9bec4'), T('Pots and pans', 'pots', 26, 20, 9, '#a9aeb4'), T('Pot', 'pot', 13, 10, 8, '#a9aeb4'), T('Frying pan', 'pan', 19, 11, 2, '#2c2d30'), T('Colander', 'colander', 12.5, 10.5, 5, '#c4c8cd'), T('Small colander', 'colander', 9, 7.5, 4, '#b5483a'), T('Paper towels', 'papertowel', 6, 6, 13, '#8f9499'), T('Paper towels, 6 pack', 'papertowel', 16.5, 11, 11, '#8f9499'), T('Tissue box', 'tissue', 9, 4.7, 5.5, '#7fa9c9'), T('Tissue cube', 'tissue', 4.4, 4.4, 7, '#c58a9a'), T('Tupperware', 'foodbox', 8.5, 6, 2.8, '#4a86c5'), T('Tupperware stack', 'foodbox', 8.5, 6, 8.4, '#4a86c5'), T('Tupperware set', 'foodbox', 18, 7, 8.4, '#4a86c5'), T('Sauce jar', 'sauce', 3.4, 3.4, 6.5, '#b3321f'), T('Sauce jars', 'sauce', 10.5, 3.5, 6.5, '#b3321f'), T('Sauce jars, 6', 'sauce', 10.5, 7, 6.5, '#b3321f'), T('Dish soap', 'dishsoap', 3.5, 2, 9, '#4f9fc4'), T('Green dish soap', 'dishsoap', 3.5, 2, 9, '#5fa65a'), T('Sponge', 'sponges', 4.5, 3, 1.2, '#f0cf4a'), T('Sponges', 'sponges', 4.5, 3, 3.6, '#f0cf4a'), T('Utensil drawer', 'utensildrawer', 15, 17, 5.5, '#c9a473'), T('Utensil drawer, floor', 'utensildrawer', 16, 18, 34, '#efede7'), T('Utensil jar', 'crock', 7, 7, 13, '#e4ddd0'), T('Utensil wall rack', 'utensils', 20, 3, 14, '#8d9299', 39), T('Hanging pan rail', 'panrack', 30, 4, 22, '#8d9299', 48), T('Portable dishwasher', 'dishwasher', 24, 25, 36, '#eceef0'), T('Slim portable dishwasher', 'dishwasher', 18, 24, 36, '#eceef0'), T('Countertop dishwasher', 'dishwasher', 22, 20, 17, '#eceef0'), T('Microwave', 'microwave', 20, 16, 12, '#c9ccd0'), T('Toaster', 'toaster', 12, 8, 8, '#b9bec4'), T('Coffee maker', 'coffee', 9, 10, 14, '#26272a'), T('Kettle', 'kettle', 9, 6, 9, '#c9ccd0'), T('Knife block', 'knives', 5, 9, 14, '#9a6b3f'), T('Plates', 'plates', 11, 11, 4, '#f3f1ec'), T('Mugs', 'mugs', 12, 8, 4, '#3d5a7c'), T('Mug', 'mugs', 4.5, 4, 4, '#3d5a7c'), T('Cups', 'cups', 12, 8, 5, '#8fb7c9'), T('Cup', 'cups', 3.5, 3.5, 5, '#8fb7c9'), T('Bowls', 'bowls', 6.5, 6.5, 5, '#e4ddd0'), T('Bowl', 'bowl', 6.5, 6.5, 2.75, '#e4ddd0'), T('Serving bowls', 'bowls', 13, 13, 6, '#4f7f86'), T('Serving bowl', 'bowl', 11, 11, 4.5, '#b98a55'), T('Big serving bowl', 'bowl', 15, 15, 5.5, '#f3f1ec'), T('Trash can', 'bin', 16, 13, 26, '#b9bec4'), T('Kitchen cart', 'island', 36, 20, 36, '#c99c62')],
  Snacks: [T('Bag of chips', 'chips', 8.5, 3.5, 11.5, '#d3382c'), T('Bags of chips', 'chips', 26, 3.5, 11.5, '#d3382c'), T('Party size chips', 'chips', 11, 4.5, 15, '#e8a91c'), T('Cereal box', 'cereal', 7.75, 2.5, 12, '#e8a91c'), T('Cereal boxes', 'cereal', 24, 2.5, 12, '#e8a91c'), T('Box of crackers', 'cereal', 6, 2.5, 8.5, '#d9482f'), T('Granola bars', 'cereal', 7.5, 3, 5.5, '#4b8f4e'), T('Pack of cookies', 'cookies', 7, 10, 2.5, '#2f5fa8'), T('Popcorn', 'popcorn', 8, 8, 9, '#d3382c'), T('Pretzel jar', 'snackjar', 7, 7, 10, '#2f5fa8')],
  Games: [T('Multi game table', 'multigame', 48, 42.25, 31.25, '#c9a06a'), T('Foosball table', 'foosball', 55, 48, 35, '#6b4a30'), T('Pool table 7 ft', 'pool', 93, 53, 32, '#7a4a2a'), T('Pool table 8 ft', 'pool', 101, 57, 32, '#7a4a2a'), T('Ping pong table', 'pingpong', 108, 60, 30, '#1f4f8f'), T('Small ping pong', 'pingpong', 72, 36, 30, '#1f4f8f'), T('Air hockey table', 'airhockey', 84, 48, 32, '#24272e'), T('Beer pong table', 'beerpong', 96, 24, 27.5, '#22242a'), T('Poker table', 'poker', 84, 42, 30, '#1f6b45'), T('Dartboard', 'darts', 18, 2, 18, '#1b1b1d', 59), T('Arcade machine', 'arcade', 26, 32, 68, '#2a3f8f')],
  Speakers: [T('Party speaker', 'partyspeaker', 16, 15, 36, '#1d1e22'), T('Sony soundbar', 'soundbar', 35.75, 3.5, 2.5, '#1a1b1e'), T('Sony subwoofer', 'subwoofer', 10.75, 15.25, 15.25, '#1a1b1e'), T('Sony rear speaker', 'satellite', 4.25, 3.75, 8.5, '#1a1b1e'), T('Sony amp box', 'ampbox', 7, 7, 2, '#1a1b1e')],
  Outdoor: [T('Outdoor sofa', 'patiosofa', 84, 34, 32, '#d8d0c0'), T('Outdoor loveseat', 'patiosofa', 56, 32, 32, '#d8d0c0'), T('Big outdoor sofa', 'patiosofa', 96, 40, 34, '#d8d0c0'), T('Outdoor sectional', 'patiosectional', 108, 84, 33, '#d8d0c0'), T('Small outdoor sectional', 'patiosectional', 84, 60, 33, '#d8d0c0'), T('Outdoor armchair', 'patiochair', 32, 32, 32, '#d8d0c0'), T('Hammock', 'hammock', 114, 44, 48, '#b5483a'), T('Gas grill', 'grill', 52, 24, 46, '#26272a'), T('Basketball hoop', 'hoop', 44, 76, 150, '#f1f1ee'), T('Fire pit', 'firepit', 32, 32, 16, '#6c6a66'), T('Lounge chair', 'lounge', 28, 32, 32, '#d8d0bf'), T('Picnic table', 'picnic', 72, 58, 30, '#a3764a'), T('Patio table', 'round', 36, 36, 29, '#4b4d50'), { ...T('Beer cooler', 'cooler', 26, 15, 15, '#3d6f8f'), f: 1 }, { ...T('Big cooler', 'cooler', 38, 18, 18, '#b5483a'), f: 1 }, T('Six-pack of beer', 'beers', 8.4, 5.6, 9.2, '#c99c2e'), T('Shed', 'shed', 96, 72, 78, '#eceade')],
  Other: [T('Wall / divider', 'box', 96, 4, 96, '#ece9e2'), T('Box', 'box', 24, 24, 24, '#b9a078'), T('Cylinder', 'cylinder', 20, 20, 30, '#9aa3ab'), T('Person 5\'10"', 'person', 20, 12, 70, '#4b6a88'), T('Freddy', 'freddy', 20, 12.5, 73, '#1d1e22')],
};
export const LOOKS = { bed: 'Bed', softbed: 'Upholstered bed', sofa: 'Couch', sectional: 'Sectional', consolesectional: 'Reclining sectional with console', reclinesectional: 'Reclining sectional', armchair: 'Armchair', ottoman: 'Ottoman', chair: 'Chair', office: 'Desk chair', stool: 'Stool', bench: 'Bench', table: 'Table', round: 'Round table', desk: 'Desk', ldesk: 'L-shaped desk', deskset: 'Desk with chair', standing: 'Standing desk', dresser: 'Drawers', console: 'TV console', nightstand: 'Nightstand', wardrobe: 'Cabinet with doors', shelf: 'Bookshelf', cubes: 'Cube shelf', wire: 'Metal shelf', tv: 'TV', rug: 'Rug', lamp: 'Lamp', plant: 'Plant', mirror: 'Mirror', wallmirror: 'Wall mirror', roundmirror: 'Round wall mirror', fridge: 'Fridge', minifridge: 'Mini fridge', washer: 'Washer / dryer', grill: 'Grill', airfryer: 'Air fryer', induction: 'Induction cooktop', griddle: 'Flat top griddle', dishrack: 'Dish rack', spinrack: 'Rotary spice rack', airer: 'Clothes drying rack', ledge: 'Wall shelf (floating)', lights: 'String lights', jacket: 'Jacket', hoodie: 'Hoodie', projector: 'Projector', projstand: 'Projector stand', cooler: 'Cooler', beers: 'Cans of beer', shoerack: 'Shoe rack', shoes: 'Shoes', pocket: 'Keys, wallet, phone', books: 'Books', plates: 'Plates', mugs: 'Mugs', cups: 'Cups', colander: 'Colander', papertowel: 'Paper towels', tissue: 'Tissue box', patiosofa: 'Outdoor sofa', patiosectional: 'Outdoor sectional', patiochair: 'Outdoor armchair', plastic: 'Plastic table', foodbox: 'Tupperware', sauce: 'Sauce jars', dishsoap: 'Dish soap', sponges: 'Sponges', utensildrawer: 'Utensil drawer', crock: 'Jar of spatulas and utensils', bowl: 'Bowl', bowls: 'Bowls', chips: 'Chips snack', cereal: 'Cereal or snack box', cookies: 'Cookies snack', popcorn: 'Popcorn snack', snackjar: 'Snack jar', folded: 'Folded clothes', crate: 'Storage bin', basket: 'Laundry basket', hamper: 'Laundry hamper', spice: 'Spice rack', pots: 'Pots and pans', pot: 'Pot', pan: 'Pan', panrack: 'Hanging pans', utensils: 'Hanging utensils', sconce: 'Wall sconce', globe: 'Globe wall light', dishwasher: 'Dishwasher', microwave: 'Microwave', toaster: 'Toaster', coffee: 'Coffee maker', kettle: 'Kettle', knives: 'Knife block', bin: 'Trash can', minibin: 'Mini trash can', screen: 'Projector screen', tvstandup: 'Monitor', laptop: 'Laptop', keyboard: 'Keyboard', hoop: 'Basketball hoop', cylinder: 'Cylinder', bunk: 'Bunk bed', foldchair: 'Folding chair', foldedchair: 'Folding chair, folded', chairstack: 'Stack of folding chairs, folded', foldedtable: 'Folding table, folded', tablestack: 'Stack of folding tables, folded', multigame: 'Multi game table', foosball: 'Foosball table', pool: 'Pool table', pingpong: 'Ping pong table', airhockey: 'Air hockey table', beerpong: 'Beer pong table', poker: 'Poker table', darts: 'Dartboard', arcade: 'Arcade machine', partyspeaker: 'Party speaker', soundbar: 'Soundbar', subwoofer: 'Subwoofer', satellite: 'Small speaker', ampbox: 'Amp box', box: 'Plain box' };
export { WHITE };
Object.assign(SHAPES, MORE.SHAPES); for (const [k, n] of Object.entries(MORE.LOOKS)) LOOKS[k] ??= n;
{ const last = CATALOG.Other; delete CATALOG.Other; for (const [k, l] of Object.entries(MORE.CATALOG)) (CATALOG[k] ||= []).push(...l); CATALOG.Other = last; }
export const KIND = MORE.KIND, { JOINT, JOINTS, BEASTS, coneAt, ART, artSpots, frameScreen, tubePlan, tubeAt, tubeLook, TUBE_GAP, WATER_LIGHT, TV_MOUNT } = MORE;
export const ledFor = (o) => o.jc || (o.s === 'watertube' ? WATER_LIGHT : o.s === 'rippler' ? '#ffffff' : LED); // the color its light has now
