/* Reclining sectionals: a curved corner, two seats on each side and seats that recline one by one.
   consolesectional: a storage console with cup holders between the two seats on the long side; all four seats recline.
   reclinesectional: no console, plump cushions and rolled arms; only the seat at each end reclines, by hand. Its numbers are La-Z-Boy's own for the Devon (style 420): loveseats 58.5 in with 46 in of seat, 37.5 deep, the corner takes 43 along each wall, a footrest comes out 20.5.
   Everything (drawing, floor it covers, where people sit, the little map in the panel) comes from planOf(). Metres; u runs along a wall from the corner, v away from it. */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const IN = 0.0254;
export const RECLINES = new Set(['consolesectional', 'reclinesectional']);
/* side: 'b' along the back, 'l' down the side. Seats are numbered from the end of the back run, round the corner, to the end of the side run. rest: how far the footrest comes out. */
export function planOf(o) {
  const w = o.w * IN, d = o.d * IN, m = Math.min(w, d), con = o.s === 'consolesectional', deep = Math.min(0.9525, m * 0.3695), wedge = deep + (con ? Math.min(0.33, m * 0.13) : Math.min(0.14, m * 0.0542)), arm = con ? Math.min(0.2, m * 0.077) : Math.min(0.3175, m * 0.1232), box = con ? Math.min(0.28, m * 0.11) : 0;
  const b = (w - wedge - arm - box) / 2, l = (d - wedge - arm) / 2, far = con ? Math.min(0.44, m * 0.17) : Math.min(0.52, m * 0.202), near = Math.min(0.32, m * 0.125);
  return { w, d, deep, wedge, arm, con, c: o.f ? 1 : -1, box: con ? [wedge + b, wedge + b + box] : null, seats: [
    { side: 'b', u0: wedge + b + box, u1: w - arm, rest: far, can: true }, { side: 'b', u0: wedge, u1: wedge + b, rest: near, can: con },
    { side: 'l', u0: wedge, u1: wedge + l, rest: near, can: con }, { side: 'l', u0: wedge + l, u1: d - arm, rest: far, can: true }] };
}
export const seatsOf = (o) => (RECLINES.has(o.s) && !o.m ? planOf(o).seats : []);
export const maskOf = (o) => seatsOf(o).reduce((n, s, i) => n | (s.can ? 1 << i : 0), 0); // every seat that can recline
const rects = (P) => (side, u0, u1, v0, v1) => { const { w, d, c } = P, r = side === 'b' ? [c * (w / 2 - u0), -d / 2 + v0, c * (w / 2 - u1), -d / 2 + v1] : [c * (w / 2 - v0), -d / 2 + u0, c * (w / 2 - v1), -d / 2 + u1]; return [Math.min(r[0], r[2]), Math.min(r[1], r[3]), Math.max(r[0], r[2]), Math.max(r[1], r[3])]; };
/* The floor it covers: both runs, the step across the inside corner, and the footrests that are out. The open middle is free. */
export function floorOf(o) {
  const P = planOf(o), at = rects(P), k = (P.wedge - P.deep) / 2;
  return [at('b', 0, P.w, 0, P.deep), at('l', P.deep, P.d, 0, P.deep), at('b', P.deep, P.deep + k, P.deep, P.deep + k), ...P.seats.flatMap((s, i) => (((o.rc || 0) >> i) & 1 ? [at(s.side, s.u0 + 0.01, s.u1 - 0.01, P.deep, P.deep + s.rest)] : []))];
}
/* For the panel: seats, corner, arms and console as fractions of the whole, seen from above. */
export function mapOf(o) {
  const P = planOf(o), at = rects(P), f = ([x0, z0, x1, z1]) => [(x0 + P.w / 2) / P.w, (z0 + P.d / 2) / P.d, (x1 - x0) / P.w, (z1 - z0) / P.d];
  return { seats: P.seats.map((s) => ({ can: s.can, at: f(at(s.side, s.u0, s.u1, 0, P.deep)) })), rest: [at('b', 0, P.wedge, 0, P.deep), at('l', P.deep, P.wedge, 0, P.deep), at('b', P.w - P.arm, P.w, 0, P.deep), at('l', P.d - P.arm, P.d, 0, P.deep), ...(P.box ? [at('b', ...P.box, 0, P.deep)] : [])].map(f) };
}
const HIGH = (h) => Math.min(0.47, h * 0.47); // top of the seat cushions
/* Where people go: x, z of their back, y in metres, the way they face, the pose. One for each seat in order, then the corner, then lying along the side without a console. */
export function placesOn(o, S) {
  const P = planOf(o), h = o.h * IN, y = HIGH(h) + 0.01, turn = P.c > 0 ? 270 : 90, on = (side, u, v) => (side === 'b' ? [P.c * (P.w / 2 - u), -P.d / 2 + v] : [P.c * (P.w / 2 - v), -P.d / 2 + u]), l = [];
  P.seats.forEach((s, i) => { const out = ((o.rc || 0) >> i) & 1, [x, z] = on(s.side, (s.u0 + s.u1) / 2, out ? 0.3 : Math.max(0.33, P.deep - 0.3 * S)); l.push({ x, z, y, r: s.side === 'b' ? 0 : turn, f: out ? 3 : 1 }); });
  { const v = 0.52, [x, z] = on('b', v, v); l.push({ x, z, y, r: P.c > 0 ? 315 : 45, f: 1 }); }
  return { l, lie: (o.rc || 0) >> 2 ? null : { x: P.c * (P.w / 2 - (0.33 + P.deep) / 2), z: P.d / 2 - P.arm, y, r: 180, len: P.d - P.arm - 0.33 } };
}
export function drawRecliner(p, wIn, hIn, dIn, c, how, shade, tint, shape) {
  const o = { s: shape, w: wIn, h: hIn, d: dIn, f: (Array.isArray(how) ? how[0] : how) ? 1 : 0 }, out = Array.isArray(how) ? how[1] : [], P = planOf(o), h = hIn * IN, { w, d, deep, wedge, arm, con } = P, sit = HIGH(h), at = rects(P), dark = shade(c, 0.78), mid = shade(c, 0.9), pad = tint(c, 0.05), BLACK = '#1d1e21';
  const soft = (side, u0, u1, v0, v1, y0, y1, k, r = 0.04) => { const [a, b, e, f] = at(side, u0, u1, v0, v1); p.soft((a + e) / 2, y0, (b + f) / 2, e - a, y1 - y0, f - b, k, r); };
  // a cushion at an angle: drawn lying along x, tipped back by `tip`, its bottom edge at (v, y)
  const lean = (side, u, v, y, wide, tall, thick, tip, k, r = 0.05) => { if (side === 'x') u = v; // across the corner
    const m = new THREE.Matrix4().makeTranslation(side === 'l' ? P.c * (w / 2 - v) : P.c * (w / 2 - u), y, side === 'l' ? -d / 2 + u : -d / 2 + v).multiply(new THREE.Matrix4().makeRotationY(side === 'b' ? 0 : side === 'l' ? (-P.c * Math.PI) / 2 : (-P.c * Math.PI) / 4)).multiply(new THREE.Matrix4().makeRotationX(-tip));
    p.raw(new RoundedBoxGeometry(wide, tall, thick, 2, Math.min(r, wide / 2.01, tall / 2.01, thick / 2.01)).translate(0, tall / 2, 0).applyMatrix4(m), k);
  };
  const prism = (pts, y0, y1, k, b = 0.025) => { const s = new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(P.c * (w / 2 - u), -d / 2 + v))); p.raw(new THREE.ExtrudeGeometry(s, { depth: y1 - y0 - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 }).rotateX(Math.PI / 2).translate(0, y1 - b, 0), k); };
  const backs = (side, u, wide, r, v0 = 0) => { // the padded back of one place: lower part and headrest, or one plump pillow
    const v = v0 + 0.3 + 0.15 * r, y = sit - 0.05, top = v0 + (con ? 0.17 : 0.19), tall = h - y - 0.004, tip = Math.atan2(v - top, tall), long = tall - 0.04 * r;
    if (!con) { lean(side, u, v, y, wide - 0.016, long * 0.985, 0.21, tip, pad, 0.09); return; }
    lean(side, u, v, y, wide - 0.014, long * 0.6, 0.17, tip, c, 0.06); lean(side, u, v - Math.sin(tip) * long * 0.6 + 0.02, y + Math.cos(tip) * long * 0.6, wide - 0.02, long * 0.385, 0.2, tip * 0.8, pad, 0.08);
  };
  // the frame: seat boxes with a gap at the floor, and a plain back shell all round
  for (const [side, len] of [['b', w], ['l', d]]) soft(side, side === 'l' ? 0.1 : 0, len, 0, 0.1, 0.05, h * (con ? 0.86 : 0.8), dark, 0.035);
  prism([[0.06, 0.06], [wedge - 0.004, 0.06], [wedge - 0.004, deep - 0.03], [deep - 0.03, wedge - 0.004], [0.06, wedge - 0.004]], 0.045, sit * 0.68, mid); prism([[0.2, 0.2], [wedge - 0.006, 0.2], [wedge - 0.006, deep], [deep, wedge - 0.006], [0.2, wedge - 0.006]], sit * 0.6, sit, c, 0.04);
  for (const side of ['b', 'l']) backs(side, (wedge + 0.36) / 2 + 0.02, wedge - 0.4, 0); backs('x', 0.12, 0.42, 0, 0.12);
  for (const [side, u] of [['b', w], ['l', d]]) { // arms
    if (con) { soft(side, u - arm, u, 0.03, deep - 0.05, 0.05, sit + 0.1, mid, 0.05); soft(side, u - arm - 0.012, u, 0.12, deep, sit + 0.07, sit + 0.18, c, 0.05); }
    else { soft(side, u - arm + 0.03, u - 0.03, 0.03, deep - 0.05, 0.05, sit + 0.12, mid, 0.05); soft(side, u - arm, u, 0.1, deep, sit + 0.04, sit + 0.2, c, 0.079); }
  }
  P.seats.forEach((s, i) => {
    const r = s.can ? Math.max(0, Math.min(1, +out[i] || 0)) : 0, u = (s.u0 + s.u1) / 2, wide = s.u1 - s.u0, go = 0.05 * r, L = Math.min(0.31, sit * 0.68), T = 0.1;
    soft(s.side, s.u0 + 0.004, s.u1 - 0.004, 0.06, deep - 0.11, 0.045, sit * 0.62, mid, 0.02); soft(s.side, s.u0 + 0.006, s.u1 - 0.006, 0.2 + go, deep + go, sit * 0.6, sit, c, 0.055);
    backs(s.side, u, wide, r);
    { const a = (r * Math.PI) / 2, v = deep - 0.055 + (deep + s.rest - L / 2 - (deep - 0.055)) * r, y = 0.055 + L / 2 + (sit - 0.09 - T / 2 - 0.055 - L / 2) * r, g = Math.cos(a) * L / 2, q = Math.sin(a) * L / 2; lean(s.side, u, v - q, y - g, wide - 0.016, L, T, -a, r ? c : tint(mid, 0.02), 0.035); }
    if (r > 0.04) for (const e of [-1, 1]) soft(s.side, u + e * wide * 0.3 - 0.012, u + e * wide * 0.3 + 0.012, deep - 0.2, deep - 0.055 + (s.rest - 0.1) * r, sit * 0.5 - 0.05, sit * 0.5 - 0.022, BLACK, 0.004);
    if (!con && s.can) { const e = s.side === 'b' ? w : d, [a, b, x, z] = at(s.side, e - 0.034, e - 0.012, deep * 0.55, deep * 0.55 + 0.09); p.box((a + x) / 2, sit * 0.62, (b + z) / 2, x - a, 0.03, z - b, BLACK); } // the pull handle on the outside of the arm
  });
  if (P.box) { // the console: a lid, two cup holders in front and a narrow back
    const [a, b] = P.box, u = (a + b) / 2, y = sit + 0.13; soft('b', a + 0.004, b - 0.004, 0.06, deep - 0.03, 0.045, y - 0.03, mid, 0.03); soft('b', a + 0.006, b - 0.006, 0.26, deep * 0.62, y - 0.05, y + 0.045, c, 0.04); soft('b', a + 0.006, b - 0.006, deep * 0.62 + 0.006, deep - 0.035, y - 0.05, y, dark, 0.012);
    backs('b', u, b - a, 0); const R = Math.min(0.042, (b - a) * 0.19); for (const e of [-1, 1]) { const [x, , x1] = at('b', u + e * (b - a) * 0.24, u + e * (b - a) * 0.24, 0, 0), z = -d / 2 + deep * 0.81; p.cyl((x + x1) / 2, y - 0.002, z, R, 0.008, '#a9b2ba', R, 20); p.cyl((x + x1) / 2, y + 0.001, z, R * 0.8, 0.0075, '#15181c', R * 0.8, 20); }
  }
}
