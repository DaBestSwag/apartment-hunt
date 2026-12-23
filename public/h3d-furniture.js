// Furniture for the 3D tab: every object is a few simple solids merged into one mesh, so a full apartment stays light on a phone.
// Local axes (metres): x = side to side, z = front (+) to back (-), y = up from 0. Sizes in the catalog are inches.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const INCH = 0.0254;
const col = new THREE.Color();
const shade = (c, k) => '#' + col.set(c).multiplyScalar(k).getHexString();
const tint = (c, k) => '#' + col.set(c).lerp(new THREE.Color('#fff'), k).getHexString();
const WOOD = '#9a6b3f', DARK = '#2b2b2e', METAL = '#8d9299', WHITE = '#f3f1ec', LINEN = '#f4f1ea';

function painter() {
  const parts = [];
  const add = (g, c) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
    col.set(c);
    const n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { a[i * 3] = col.r; a[i * 3 + 1] = col.g; a[i * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(a, 3)); parts.push(g);
  };
  const p = {
    raw: add, // a ready-made geometry in this item's space
    // box by its middle (x, z), bottom y, and size
    box: (x, y, z, w, h, d, c) => { if (w > 0 && h > 0 && d > 0) add(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), c); },
    soft: (x, y, z, w, h, d, c, r = 0.05) => { if (w > 0 && h > 0 && d > 0) add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y + h / 2, z), c); },
    cyl: (x, y, z, r, h, c, r2 = r, seg = 18) => add(new THREE.CylinderGeometry(r2, r, h, seg).translate(x, y + h / 2, z), c),
    ball: (x, y, z, r, c, sy = 1) => add(new THREE.IcosahedronGeometry(r, 1).scale(1, sy, 1).translate(x, y, z), c),
    legs: (w, d, h, t, c, ix = 0.03) => { for (const sx of [-1, 1]) for (const sz of [-1, 1]) p.box(sx * (w / 2 - t / 2 - ix), 0, sz * (d / 2 - t / 2 - ix), t, h, t, c); },
    done: () => { const g = mergeGeometries(parts); parts.forEach((x) => x.dispose()); return g; },
  };
  return p;
}
const fronts = (p, w, h, d, y0, cols, rows, c, knob = METAL) => { // drawer / door fronts on the front face
  const g = 0.012, cw = (w - g * (cols + 1)) / cols, rh = (h - g * (rows + 1)) / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = -w / 2 + g + cw / 2 + i * (cw + g), y = y0 + g + j * (rh + g);
    p.box(x, y, d / 2 + 0.006, cw, rh, 0.012, c); p.box(x, y + rh * 0.72, d / 2 + 0.02, Math.min(0.12, cw * 0.3), 0.012, 0.018, knob);
  }
};

/* shape -> (painter, w, h, d in metres, colour, flipped) */
export const SHAPES = {
  bed(p, w, h, d, c) {
    const head = Math.min(0.08, d * 0.05), top = Math.min(0.56, h * 0.62);
    p.soft(0, 0.02, -d / 2 + head / 2, w, h - 0.02, head, shade(c, 0.82), 0.03);
    p.box(0, 0.08, head / 2, w * 0.98, top * 0.38, d - head, shade(c, 0.7)); p.legs(w * 0.96, d * 0.96, 0.08, 0.05, DARK);
    p.soft(0, top * 0.42 + 0.03, head / 2, w * 0.97, top * 0.5, d - head - 0.02, LINEN, 0.06);
    p.soft(0, top * 0.5 + 0.05, d * 0.14, w, top * 0.5, d * 0.7, c, 0.06);
    const n = w > 1.2 ? 2 : 1, pw = Math.min(0.68, (w - 0.1) / n);
    for (let i = 0; i < n; i++) p.soft((i - (n - 1) / 2) * (pw + 0.03), top * 0.9, -d / 2 + head + 0.24, pw, 0.13, 0.4, '#ffffff', 0.06);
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
  armchair(p, w, h, d, c) { SHAPES.sofa(p, w, h, d, c); },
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
  island(p, w, h, d, c) { p.legs(w, d, h - 0.05, 0.07, shade(c, 0.85), 0.02); p.box(0, h - 0.05, 0, w, 0.05, d, c); for (const y of [0.18, h * 0.5]) p.box(0, y, 0, w * 0.92, 0.025, d * 0.88, shade(c, 0.9)); },
  desk(p, w, h, d, c) { const dw = Math.min(0.42, w * 0.32); p.box(0, h - 0.035, 0, w, 0.035, d, c); p.box(-w / 2 + 0.03, 0, 0, 0.03, h - 0.03, d * 0.9, shade(c, 0.8)); p.box(w / 2 - dw / 2 - 0.02, 0.05, 0, dw, h - 0.09, d * 0.88, shade(c, 0.88)); fronts({ box: (x, y, z, ...r) => p.box(x + w / 2 - dw / 2 - 0.02, y, z, ...r) }, dw, h - 0.09, d * 0.88, 0.05, 1, 3, c); },
  ldesk(p, w, h, d, c, flip) { // main top along the back, a wing down one side
    const s = flip ? -1 : 1, t = Math.min(0.6, d * 0.5, w * 0.45), top = shade(c, 0.8);
    p.box(0, h - 0.035, -d / 2 + t / 2, w, 0.035, t, c); p.box(-s * (w / 2 - t / 2), h - 0.035, t / 2, t, 0.035, d - t, c);
    p.box(s * (w / 2 - 0.03), 0, -d / 2 + t / 2, 0.03, h - 0.035, t * 0.9, top); p.box(-s * (w / 2 - 0.03), 0, -d / 2 + t / 2, 0.03, h - 0.035, t * 0.9, top); p.box(-s * (w / 2 - t / 2), 0, d / 2 - 0.03, t * 0.9, h - 0.035, 0.03, top);
  },
  deskset(p, w, h, d, c) { // a desk with a chair facing it
    const off = (x0, z0, k) => { const q = {}; for (const f of ['box', 'soft', 'cyl', 'ball']) q[f] = (x, y, z, ...a) => p[f](x0 + x * k, y, z0 + z * k, ...a); return q; };
    const dd = Math.min(0.75, d * 0.6), cd = Math.min(0.62, d * 0.55); SHAPES.desk(off(0, -d / 2 + dd / 2, 1), w, Math.min(h, 0.74), dd, c); SHAPES.office(off(-w * 0.1, d / 2 - cd / 2, -1), Math.min(0.62, w * 0.5), h, cd, '#33363c');
  },
  standing(p, w, h, d, c) { for (const s of [-1, 1]) { p.box(s * w * 0.36, 0, 0, 0.07, 0.03, d * 0.9, DARK); p.box(s * w * 0.36, 0.03, 0, 0.07, h - 0.06, 0.08, DARK); } p.box(0, h - 0.09, 0, w * 0.72, 0.04, 0.05, DARK); p.soft(0, h - 0.035, 0, w, 0.035, d, c, 0.01); },
  dresser(p, w, h, d, c) { p.legs(w, d, 0.07, 0.05, shade(c, 0.6)); p.box(0, 0.06, 0, w, h - 0.06, d - 0.03, shade(c, 0.88)); p.box(0, h - 0.02, 0, w + 0.01, 0.022, d, c); fronts(p, w - 0.02, h - 0.1, d - 0.03, 0.07, Math.max(1, Math.round(w / 0.75)), Math.max(1, Math.round(h / 0.24)), c); },
  nightstand(p, w, h, d, c) { p.legs(w, d, h * 0.3, 0.035, shade(c, 0.7)); p.box(0, h * 0.28, 0, w, h * 0.72, d - 0.03, shade(c, 0.88)); fronts(p, w, h * 0.68, d - 0.03, h * 0.3, 1, 2, c); },
  wardrobe(p, w, h, d, c) { p.box(0, 0, 0, w, h, d - 0.03, shade(c, 0.88)); const n = Math.max(1, Math.round(w / 0.5)); for (let i = 0; i < n; i++) { const cw = w / n, x = -w / 2 + cw * (i + 0.5); p.box(x, 0.05, d / 2 - 0.012, cw - 0.012, h - 0.07, 0.02, c); p.box(x + (i % 2 ? -1 : 1) * cw * 0.38, h * 0.42, d / 2 + 0.004, 0.014, Math.min(0.2, h * 0.2), 0.016, METAL); } },
  shelf(p, w, h, d, c) {
    const n = Math.max(1, Math.round(h / 0.36)), t = 0.025, bk = ['#8c4a3c', '#3d5a6c', '#c9a24b', '#5d6b4e', '#d8d2c4'];
    for (const s of [-1, 1]) p.box(s * (w / 2 - t / 2), 0, 0, t, h, d, c); p.box(0, 0, -d / 2 + 0.005, w, h, 0.01, shade(c, 0.8));
    for (let i = 0; i <= n; i++) p.box(0, i * ((h - t) / n), 0, w, t, d, c);
    for (let i = 0; i < n; i++) for (let k = 0, x = -w / 2 + 0.05; k < 5 && x < w * 0.25; k++, x += 0.045) p.box(x, i * ((h - t) / n) + t, 0, 0.034, Math.min(0.24, h / n * 0.7) - (k % 3) * 0.02, d * 0.7, bk[(i + k) % 5]);
  },
  cubes(p, w, h, d, c) { const nx = Math.max(1, Math.round(w / 0.37)), ny = Math.max(1, Math.round(h / 0.37)), t = 0.035; p.box(0, 0, -d / 2 + 0.01, w, h, 0.015, shade(c, 0.8)); for (let i = 0; i <= nx; i++) p.box(-w / 2 + t / 2 + (i * (w - t)) / nx, 0, 0, t, h, d, c); for (let j = 0; j <= ny; j++) p.box(0, (j * (h - t)) / ny, 0, w, t, d, c); },
  wire(p, w, h, d, c) { p.legs(w, d, h, 0.025, c, 0); const n = Math.max(2, Math.round(h / 0.4)); for (let i = 1; i <= n; i++) p.box(0, (i * h) / n - 0.03, 0, w, 0.02, d, tint(c, 0.12)); },
  rack(p, w, h, d, c) { for (const s of [-1, 1]) { p.box(s * (w / 2 - 0.02), 0, 0, 0.03, h, 0.03, c); p.box(s * (w / 2 - 0.02), 0, 0, 0.03, 0.03, d, c); } p.box(0, h - 0.03, 0, w, 0.03, 0.03, c); const cl = ['#26272b', '#6e7683', '#b9b2a4', '#3b4a3f', '#1d1e22', '#7d5a45'], n = Math.floor((w - 0.12) / 0.07); for (let i = 0; i < n; i++) p.soft(-w / 2 + 0.09 + i * 0.07, h * 0.36 + (i % 3) * 0.05, 0, 0.05, h * 0.6 - (i % 3) * 0.05, Math.min(d, 0.46) * 0.9, cl[i % 6], 0.02); },
  cart(p, w, h, d, c) { p.legs(w, d, h, 0.02, METAL, 0); for (const y of [0.12, h * 0.48, h * 0.84]) { p.box(0, y, 0, w, 0.015, d, c); for (const s of [-1, 1]) { p.box(0, y, s * (d / 2 - 0.006), w, 0.08, 0.012, c); p.box(s * (w / 2 - 0.006), y, 0, 0.012, 0.08, d, c); } } },
  tv(p, w, h, d, c) { p.box(0, 0, 0, w, h, d * 0.7, '#0e0f12'); p.box(0, 0.012, d * 0.36, w - 0.02, h - 0.024, 0.004, '#1d2430'); },
  tvstandup(p, w, h, d, c) { p.box(0, 0, 0, w * 0.4, 0.015, d, DARK); p.box(0, 0.01, 0, 0.05, 0.08, 0.05, DARK); p.box(0, 0.08, 0, w, h - 0.08, 0.04, '#0e0f12'); p.box(0, 0.09, 0.022, w - 0.02, h - 0.1, 0.004, '#1d2430'); },
  rug(p, w, h, d, c) { p.box(0, 0, 0, w, h, d, c); p.box(0, h, 0, w * 0.92, 0.002, d * 0.92, tint(c, 0.25)); p.box(0, h + 0.002, 0, w * 0.86, 0.002, d * 0.86, c); },
  roundrug(p, w, h, d, c) { p.cyl(0, 0, 0, Math.min(w, d) / 2, h, c, Math.min(w, d) / 2, 40); },
  lamp(p, w, h, d, c) { const r = Math.min(w, d) / 2; p.cyl(0, 0, 0, r * 0.7, 0.025, DARK); p.cyl(0, 0.02, 0, 0.012, h * 0.85, DARK, 0.012, 8); p.cyl(0, h * 0.8, 0, r, h * 0.2, c, r * 0.75); },
  plant(p, w, h, d, c) { const r = Math.min(w, d) / 2; p.cyl(0, 0, 0, r * 0.45, h * 0.24, '#c9c3b6', r * 0.58); p.cyl(0, h * 0.2, 0, 0.018, h * 0.4, '#6b4f35', 0.012, 7); for (let i = 0; i < 9; i++) { const a = i * 2.4, q = r * (0.25 + (i % 3) * 0.2); p.ball(Math.cos(a) * q, h * (0.5 + (i % 5) * 0.085), Math.sin(a) * q, r * 0.42, i % 2 ? c : shade(c, 0.8), 0.7); } },
  mirror(p, w, h, d, c) { p.box(0, 0, -0.005, w, h, d * 0.8, c); p.box(0, 0.03, d * 0.4, w - 0.06, h - 0.06, 0.006, '#cfdbe3'); },
  ac(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d, c, 0.03); for (let i = 0; i < 6; i++) p.box(0, h * 0.55 + i * h * 0.06, d / 2 + 0.002, w * 0.8, 0.008, 0.006, shade(c, 0.6)); },
  fridge(p, w, h, d, c) { p.box(0, 0.03, -0.02, w, h - 0.03, d - 0.07, shade(c, 0.8)); p.box(0, 0.05, d / 2 - 0.035, w, h * 0.66, 0.06, c); p.box(0, h * 0.73, d / 2 - 0.035, w, h * 0.27, 0.06, c); for (const [y, l] of [[h * 0.4, h * 0.28], [h * 0.76, h * 0.16]]) p.box(-w * 0.4, y, d / 2 + 0.02, 0.025, l, 0.03, METAL); },
  stove(p, w, h, d, c) { const b = h > 1 ? h - 0.92 : 0, t = h - b; p.box(0, 0.04, -0.01, w, t - 0.05, d - 0.05, c); p.box(0, t - 0.015, 0, w, 0.02, d, '#151517'); p.box(0, t * 0.24, d / 2 - 0.02, w * 0.94, t * 0.5, 0.03, shade(c, 1.4)); p.box(0, t * 0.32, d / 2 - 0.003, w * 0.66, t * 0.27, 0.004, '#08080a'); p.box(0, t * 0.76, d / 2 + 0.01, w * 0.82, 0.02, 0.025, METAL); for (const x of [-0.24, 0.24]) for (const z of [-0.2, 0.22]) p.cyl(x * w, t, z * d, 0.085, 0.02, '#2d2d31'); for (let i = 0; i < 5; i++) p.box((i - 2) * w * 0.17, t * 0.89, d / 2, 0.035, 0.035, 0.03, METAL); if (b) p.box(0, t, -d / 2 + 0.03, w, b, 0.05, c); },
  counter(p, w, h, d, c) { p.box(0, 0, -0.03, w, 0.1, d - 0.1, shade(c, 0.5)); p.box(0, 0.1, -0.01, w, h - 0.14, d - 0.04, shade(c, 0.9)); const n = Math.max(1, Math.round(w / 0.42)), cw = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + cw * (i + 0.5); p.box(x, h - 0.2, d / 2 - 0.028, cw - 0.016, 0.13, 0.016, c); p.box(x, 0.13, d / 2 - 0.028, cw - 0.016, h - 0.36, 0.016, c); p.box(x, 0.19, d / 2 - 0.018, cw - 0.12, h - 0.48, 0.008, tint(c, 0.12)); } p.box(0, h - 0.04, 0, w, 0.04, d, '#33343a'); },
  sinkcounter(p, w, h, d, c) { SHAPES.counter(p, w, h, d, c); p.box(w * 0.12, h, 0.02, 0.54, 0.006, 0.4, '#b9bec4'); p.box(w * 0.12, h + 0.006, 0.02, 0.46, 0.003, 0.32, '#777c83'); p.cyl(w * 0.12, h, -0.2, 0.014, 0.2, '#c4c8cd', 0.014, 8); p.box(w * 0.12, h + 0.19, -0.13, 0.024, 0.02, 0.16, '#c4c8cd'); },
  upper(p, w, h, d, c) { p.box(0, 0, -0.01, w, h, d - 0.02, shade(c, 0.88)); const n = Math.max(1, Math.round(w / 0.45)), cw = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + cw * (i + 0.5); p.box(x, 0.01, d / 2 - 0.01, cw - 0.014, h - 0.02, 0.018, c); p.box(x, 0.07, d / 2, cw - 0.13, h - 0.14, 0.008, tint(c, 0.12)); } },
  washer(p, w, h, d, c) { p.box(0, 0, 0, w, h, d - 0.02, c); p.box(0, h * 0.86, d / 2 - 0.008, w * 0.96, h * 0.12, 0.012, shade(c, 0.8)); const g = new THREE.CylinderGeometry(w * 0.32, w * 0.32, 0.03, 28).rotateX(Math.PI / 2).translate(0, h * 0.46, d / 2); p.raw(g, '#3a3f47'); },
  toilet(p, w, h, d, c) { p.soft(0, h * 0.42, -d / 2 + 0.1, w, h * 0.58, 0.19, c, 0.03); p.soft(0, 0, -0.02, w * 0.5, h * 0.42, d * 0.6, c, 0.05); p.soft(0, h * 0.36, d * 0.12, w * 0.88, 0.1, d * 0.68, c, 0.05); p.soft(0, h * 0.48, d * 0.12, w * 0.86, 0.03, d * 0.66, tint(c, 0.5), 0.014); },
  vanity(p, w, h, d, c) { p.box(0, 0, -0.01, w * 0.94, h - 0.05, d - 0.05, shade(c, 0.93)); p.box(0, 0.1, d / 2 - 0.03, w * 0.84, h - 0.3, 0.015, c); p.soft(0, h - 0.055, 0, w, 0.055, d, '#ffffff', 0.015); p.box(0, h, 0.02, w * 0.6, 0.003, d * 0.5, '#d9dde0'); p.cyl(0, h, -d * 0.34, 0.012, 0.12, '#c4c8cd', 0.012, 8); p.box(0, h + 0.11, -d * 0.24, 0.02, 0.016, 0.1, '#c4c8cd'); },
  tub(p, w, h, d, c) { p.box(0, 0, 0, w, h * 0.3, d, c); for (const s of [-1, 1]) { p.box(0, 0, s * (d / 2 - 0.04), w, h, 0.08, c); p.box(s * (w / 2 - 0.05), 0, 0, 0.1, h, d, c); } },
  radiator(p, w, h, d, c) { const n = Math.max(3, Math.round(w / 0.065)); for (let i = 0; i < n; i++) p.soft(-w / 2 + (w / n) * (i + 0.5), 0.04, 0, (w / n) * 0.72, h - 0.04, d, c, 0.02); p.box(0, 0.12, 0, w * 0.98, 0.04, d * 0.3, c); p.legs(w, d, 0.06, 0.04, c); },
  grill(p, w, h, d, c) { // gas grill: cabinet with doors, burner knobs, rounded hood, side shelves
    const bw = w * 0.52, shelf = h * 0.74;
    for (const x of [-1, 1]) for (const z of [-1, 1]) p.ball(x * bw * 0.42, 0.035, z * d * 0.36, 0.035, '#111');
    p.box(0, 0.06, 0, bw, shelf - 0.18, d * 0.84, shade(c, 0.85)); for (const x of [-1, 1]) { p.box(x * bw * 0.245, 0.09, d * 0.42, bw * 0.46, shelf - 0.25, 0.015, c); p.box(x * bw * 0.06, shelf * 0.42, d * 0.45, 0.014, 0.14, 0.018, METAL); }
    p.box(0, shelf - 0.12, 0.01, bw, 0.13, d * 0.92, METAL); for (let i = 0; i < 4; i++) p.box((i - 1.5) * bw * 0.22, shelf - 0.085, d * 0.48, 0.045, 0.045, 0.03, '#1a1a1c');
    p.soft(0, shelf, -d * 0.03, bw, h - shelf, d * 0.8, c, 0.1); p.box(0, shelf + (h - shelf) * 0.42, d * 0.41, bw * 0.8, 0.022, 0.035, METAL);
    for (const x of [-1, 1]) p.box(x * (bw / 2 + (w - bw) / 4), shelf - 0.04, 0, (w - bw) / 2, 0.03, d * 0.8, METAL);
  },
  firepit(p, w, h, d, c) { const r = Math.min(w, d) / 2; p.cyl(0, 0, 0, r * 0.8, h * 0.8, c, r, 20); p.cyl(0, h * 0.78, 0, r * 0.86, 0.02, '#1a1512', r * 0.86, 20); for (let i = 0; i < 3; i++) p.box(0.05 * (i - 1), h * 0.8, 0.04 * (i - 1), r * 1.1 - i * 0.1, 0.06, 0.07, '#5c4028'); p.ball(0, h * 0.98, 0, r * 0.25, '#ff8a2a', 1.3); },
  lounge(p, w, h, d, c) { p.legs(w, d, h * 0.35, 0.05, WOOD); p.box(0, h * 0.32, 0, w, 0.04, d, WOOD); p.soft(0, h * 0.36, d * 0.12, w * 0.92, 0.09, d * 0.74, c, 0.04); p.soft(0, h * 0.4, -d * 0.4, w * 0.92, h * 0.6, 0.12, c, 0.05); for (const s of [-1, 1]) p.box(s * (w / 2 - 0.03), h * 0.36, 0, 0.05, h * 0.3, d * 0.8, WOOD); },
  hammock(p, w, h, d, c) { for (const s of [-1, 1]) { p.box(s * (w / 2 - 0.04), 0, 0, 0.07, h, 0.07, WOOD); p.box(s * (w / 2 - 0.04), 0, 0, 0.07, 0.06, d, WOOD); } p.box(0, 0, 0, w, 0.06, 0.08, WOOD); const n = 12; for (let i = 0; i < n; i++) { const u = (i + 0.5) / n * 2 - 1; p.box(u * (w / 2 - 0.1), 0.42 + (h - 0.6) * u * u, 0, (w - 0.2) / n + 0.02, 0.03, d * (0.95 - 0.6 * u * u), i % 2 ? c : tint(c, 0.35)); } },
  picnic(p, w, h, d, c) { p.box(0, h - 0.05, 0, w, 0.05, d * 0.46, c); for (const s of [-1, 1]) { p.box(0, h * 0.56, s * d * 0.41, w, 0.04, d * 0.17, c); p.box(s * w * 0.34, h * 0.5, 0, 0.05, 0.08, d * 0.96, shade(c, 0.8)); p.box(s * w * 0.34, 0, d * 0.2, 0.05, h - 0.05, 0.09, shade(c, 0.8)); p.box(s * w * 0.34, 0, -d * 0.2, 0.05, h - 0.05, 0.09, shade(c, 0.8)); } },
  shed(p, w, h, d, c) {
    const e = h * 0.84; p.box(0, 0, 0, w * 0.96, e, d * 0.94, c); const z = d * 0.47 + 0.01, g = '#3f5a49';
    p.box(0, 0, z, w * 0.24, e * 0.94, 0.02, '#17181a'); for (const x of [-0.42, -0.14, 0.14, 0.42]) p.box(x * w, 0, z + 0.005, 0.05, e, 0.03, g); p.box(0, e - 0.05, 0, w, 0.07, d, g);
    const r = new THREE.BufferGeometry(), a = w / 2, b = d / 2, v = [[-a, e, -b], [a, e, -b], [a, e, b], [-a, e, b], [0, h, -b], [0, h, b]], f = [[3, 5, 4], [3, 4, 0], [2, 1, 4], [2, 4, 5], [3, 2, 5], [1, 0, 4]];
    r.setAttribute('position', new THREE.Float32BufferAttribute(f.flat().flatMap((i) => v[i]), 3)); r.computeVertexNormals(); p.raw(r, '#cfd0c8');
  },
  ladder(p, w, h, d, c) { for (const y of [0, h - 0.06]) p.box(0, y, 0, w, 0.06, d, c); const n = Math.round(w / 0.3); for (let i = 0; i < n; i++) p.box(-w / 2 + (w / n) * (i + 0.5), 0.03, 0, 0.03, h - 0.06, d * 0.6, c); },
  person(p, w, h, d, c) { for (const s of [-1, 1]) { p.soft(s * w * 0.17, 0, 0, w * 0.26, h * 0.48, d * 0.6, '#2c3444', 0.05); p.soft(s * w * 0.42, h * 0.45, 0, w * 0.15, h * 0.36, d * 0.45, c, 0.04); } p.soft(0, h * 0.46, 0, w * 0.68, h * 0.37, d * 0.8, c, 0.08); p.ball(0, h * 0.925, 0, h * 0.066, '#d9a98a', 1.15); },
  box(p, w, h, d, c) { p.soft(0, 0, 0, w, h, d, c, 0.01); },
  cylinder(p, w, h, d, c) { p.raw(new THREE.CylinderGeometry(0.5, 0.5, h, 32).scale(w, 1, d).translate(0, h / 2, 0), c); },
};
export function buildShape(shape, wIn, hIn, dIn, color, flip) {
  const p = painter();
  (Object.hasOwn(SHAPES, shape) ? SHAPES[shape] : SHAPES.box)(p, wIn * INCH, hIn * INCH, dIn * INCH, color, flip);
  return p.done();
}

/* name, shape, w, d, h (inches), colour, height off the floor */
const T = (n, s, w, d, h, c, y = 0) => ({ n, s, w, d, h, c, y });
export const CATALOG = {
  Beds: [T('Twin bed', 'bed', 40, 78, 40, '#8fa3b5'), T('Twin XL bed', 'bed', 40, 83, 40, '#8fa3b5'), T('Full bed', 'bed', 56, 78, 42, '#a9b3a0'), T('Queen bed', 'bed', 62, 83, 44, '#b7a994'), T('King bed', 'bed', 78, 83, 46, '#8a93a3'), T('Cal king bed', 'bed', 74, 87, 46, '#8a93a3'), T('Bunk bed', 'bunk', 42, 79, 66, '#9a6b3f'), T('Daybed', 'sofa', 80, 42, 34, '#c9c2b4')],
  Couches: [T('Loveseat', 'sofa', 60, 36, 33, '#7d8b99'), T('Couch', 'sofa', 84, 37, 33, '#8c8f86'), T('Big couch', 'sofa', 96, 40, 34, '#8a7a68'), T('Sectional', 'sectional', 108, 84, 33, '#9b9689'), T('Small sectional', 'sectional', 84, 60, 33, '#6f7f8c'), T('Futon', 'sofa', 76, 36, 32, '#474b55'), T('Ottoman', 'ottoman', 30, 24, 17, '#9b9689')],
  Chairs: [T('Armchair', 'armchair', 34, 34, 33, '#b0805a'), T('Recliner', 'armchair', 38, 39, 41, '#5b4a40'), T('Dining chair', 'chair', 18, 20, 34, '#b98a55'), T('Desk chair', 'office', 25, 25, 40, '#33363c'), T('Gaming chair', 'office', 27, 27, 50, '#8e2f35'), T('Folding chair', 'chair', 18, 18, 31, '#4a4d52'), T('Bar stool', 'stool', 16, 16, 28, '#a87b4c'), T('Bench', 'bench', 48, 15, 18, '#a87b4c')],
  Tables: [T('Coffee table', 'table', 48, 24, 17, '#9a6b3f'), T('Round coffee table', 'round', 34, 34, 16, '#9a6b3f'), T('Side table', 'table', 20, 20, 22, '#9a6b3f'), T('Nightstand', 'nightstand', 20, 16, 24, '#a77a4d'), T('Dining table for 4', 'table', 48, 30, 30, '#a5743f'), T('Dining table for 6', 'table', 72, 36, 30, '#a5743f'), T('Round dining table', 'round', 42, 42, 30, '#a5743f'), T('Bar table', 'island', 48, 26, 36, '#c99c62'), T('Console table', 'table', 48, 14, 30, '#7d5a3a')],
  Desks: [T('Desk + chair', 'deskset', 55, 46, 40, '#b08a5e'), T('L-shaped desk', 'ldesk', 60, 55, 29, '#7d5a3a'), T('Writing desk', 'table', 47, 24, 30, '#b98a55'), T('Small desk', 'desk', 40, 20, 29, '#b08a5e'), T('Desk', 'desk', 55, 28, 29, '#b08a5e'), T('Big desk', 'desk', 70, 30, 29, '#7d5a3a'), T('Standing desk', 'standing', 60, 30, 44, '#c9ab82')],
  Storage: [T('Dresser', 'dresser', 58, 18, 32, '#e9e6df'), T('Tall dresser', 'dresser', 32, 18, 50, '#e9e6df'), T('Wardrobe', 'wardrobe', 48, 24, 78, '#e9e6df'), T('Bookshelf', 'shelf', 32, 12, 72, '#a77a4d'), T('Cube shelf', 'cubes', 58, 15, 58, '#efece6'), T('Low cube shelf', 'cubes', 58, 15, 30, '#efece6'), T('TV stand', 'dresser', 60, 16, 21, '#8a6240'), T('Metal shelf', 'wire', 36, 16, 72, '#3a3c41'), T('Clothes rack', 'rack', 44, 18, 62, '#2f3136'), T('Rolling cart', 'cart', 18, 14, 31, '#f1f0ec')],
  Decor: [T('TV 43"', 'tv', 38, 3, 22, '#111111', 44), T('TV 55"', 'tv', 49, 3, 28, '#111111', 42), T('TV 65"', 'tv', 57, 3, 33, '#111111', 40), T('TV 75"', 'tv', 66, 3, 38, '#111111', 38), T('Rug 5 x 8', 'rug', 60, 96, 0.5, '#a56a55'), T('Rug 8 x 10', 'rug', 96, 120, 0.5, '#6d7f8e'), T('Round rug', 'roundrug', 72, 72, 0.5, '#c2b59b'), T('Floor lamp', 'lamp', 16, 16, 60, '#f2e3bd'), T('Plant', 'plant', 24, 24, 48, '#4f7a45'), T('Small plant', 'plant', 12, 12, 18, '#4f7a45'), T('Mirror', 'mirror', 24, 2, 64, '#3a3a3c')],
  Appliances: [T('Fridge', 'fridge', 30, 31, 67, '#26272a'), T('Stove', 'stove', 30, 27, 46, '#1f2023'), T('Cabinet + counter', 'counter', 36, 25, 36, '#c89455'), T('Wall cabinet', 'upper', 36, 13, 30, '#c89455', 56), T('Washer', 'washer', 27, 28, 39, '#eceef0'), T('Dryer', 'washer', 27, 28, 39, '#dfe2e6'), T('Portable AC', 'ac', 17, 14, 30, '#eceae5')],
  Outdoor: [T('Hammock', 'hammock', 114, 44, 48, '#b5483a'), T('Gas grill', 'grill', 52, 24, 46, '#26272a'), T('Fire pit', 'firepit', 32, 32, 16, '#6c6a66'), T('Lounge chair', 'lounge', 28, 32, 32, '#d8d0bf'), T('Picnic table', 'picnic', 72, 58, 30, '#a3764a'), T('Patio table', 'round', 36, 36, 29, '#4b4d50'), T('Shed', 'shed', 96, 72, 78, '#eceade')],
  Other: [T('Wall / divider', 'box', 96, 4, 96, '#ece9e2'), T('Box', 'box', 24, 24, 24, '#b9a078'), T('Cylinder', 'cylinder', 20, 20, 30, '#9aa3ab'), T('Person 5\'10"', 'person', 20, 12, 70, '#4b6a88')],
};
export const LOOKS = { bed: 'Bed', sofa: 'Couch', sectional: 'Sectional', armchair: 'Armchair', ottoman: 'Ottoman', chair: 'Chair', office: 'Desk chair', stool: 'Stool', bench: 'Bench', table: 'Table', round: 'Round table', desk: 'Desk', ldesk: 'L-shaped desk', deskset: 'Desk with chair', standing: 'Standing desk', dresser: 'Drawers', nightstand: 'Nightstand', wardrobe: 'Cabinet with doors', shelf: 'Bookshelf', cubes: 'Cube shelf', wire: 'Metal shelf', tv: 'TV', rug: 'Rug', lamp: 'Lamp', plant: 'Plant', mirror: 'Mirror', fridge: 'Fridge', washer: 'Washer / dryer', grill: 'Grill', cylinder: 'Cylinder', bunk: 'Bunk bed', box: 'Plain box' };
export { WHITE };
