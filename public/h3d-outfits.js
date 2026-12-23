// What Freddy can wear. The body itself is `person` in h3d-furniture.js; this adds what goes on top of it.
// c: the color of the top (the color buttons change it); pants "c": the same color as the top. Saved by number in `a`: only add new ones at the end.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { shade, tint } from './h3d-objects.js';

const DENIM = '#3d5878', WHITE = '#f3f1ec', INK = '#1a1b1f', PI = Math.PI;
export const OUTFITS = [
  { n: 'T-shirt', c: '#1d1e22', pants: '#25272d', shoes: '#23252b' },
  { n: 'Button-up', c: '#2a2628', pants: '#1b1c20', shoes: '#2b211b' },
  { n: 'Hoodie', c: '#8c8f86', pants: DENIM, shoes: '#e9e7e2', long: true },
  { n: 'Suit', c: '#26324a', pants: 'c', shoes: '#3a2418', long: true },
  { n: 'Basketball', c: '#5b2a86', pants: 'c', shoes: '#f3f1ec', bare: true, shorts: true },
  { n: 'Beach', c: '#f3f1ec', pants: '#2f8a94', shoes: '#c9a06a', bare: true, shorts: true },
  { n: 'Winter', c: '#b5382f', pants: '#2c3444', shoes: '#6b4a2e', long: true, puffy: true, hat: 4 },
  { n: 'Pajamas', c: '#7f9cc0', pants: 'c', shoes: '#d8cfc0', long: true },
  { n: 'Work', c: '#39404d', pants: DENIM, shoes: '#b98a4a', hat: 1, vest: 1 },
  { n: 'Corduroys', c: '#f3f1ec', pants: '#d9a32b', shoes: '#7a4f2c', ribs: true },
];
/* Worn with any outfit; saved by number in `ha`, the vest in `ve`. An outfit's hat and vest above are only what it starts with. */
export const HATS = ['None', 'Hard hat', 'Cap', 'Flipped cap', 'Beanie', 'Bucket hat', 'Cowboy hat'];
/* What he has on after changing outfit: a hat or vest that came with the old one goes with it, one that was picked stays. */
export const outfitFor = (o, i) => { const was = OUTFITS[o.a || 0], to = OUTFITS[i], keep = (now, had, gets) => ((now || 0) === (had || 0) ? gets || 0 : now || 0); return { a: i, c: to.c, ha: keep(o.ha, was.hat, to.hat), ve: keep(o.ve, was.vest, to.vest) }; };

/* S: how tall he is; w: how wide; torso(g, color) and head(g, color) put a piece on his chest or his head, wherever those are in this pose. Sizes are parts of his height. */
export function wear(fit, S, w, c, torso, head, hat, vest) {
  const hw = (0.34 * w) / S, R = 0.055, put = (on, g, x, y, z, q) => on(g.translate(x * S, y * S, z * S), q), box = (a, b, d, r = 0.002) => new RoundedBoxGeometry(a * S, b * S, d * S, 1, r * S);
  /* A piece of cloth lying on his chest or back, following its round edges. l, r: its left and right side at each height. */
  const reach = (y, up) => hw - R + Math.sqrt(Math.max(0, (R + up) ** 2 - Math.max(0, y - 0.245, 0.035 - y) ** 2)), patch = (y0, y1, l, r, q, up = 0.0015, back = false, nx = 6, ny = 10) => {
    const at = [], ix = [], f = (v, y) => (typeof v === 'function' ? v(y) : v);
    for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const y = y0 + ((y1 - y0) * j) / ny, x = f(l, y) + ((f(r, y) - f(l, y)) * i) / nx, dx = Math.max(0, Math.abs(x) - (hw - R)), dy = Math.max(0, y - 0.245, 0.035 - y), k = Math.sqrt(Math.max(0, (R + up) ** 2 - dx * dx - dy * dy)), z = k < 0.0015 ? 0 : 0.005 + k; at.push(x * S, y * S, (back ? -z : z) * S); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, b = a + 1, u = a + nx + 1, v = u + 1; ix.push(...(back ? [a, v, b, a, u, v] : [a, b, v, a, v, u])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); g.computeVertexNormals(); torso(g, q);
  };
  const buttons = (l, q) => { for (const y of l) put(torso, new THREE.IcosahedronGeometry(0.0034 * S, 1), 0, y, 0.0625, q); }, belt = (q, metal) => { put(torso, new RoundedBoxGeometry(w * 0.68 - 0.018 * S, 0.016 * S, 0.108 * S, 2, 0.007 * S), 0, 0.004, 0, q); put(torso, box(0.017, 0.014, 0.004), 0, 0.004, 0.0545, metal); };
  const dome = (a, h, b, y, z, q) => put(head, new THREE.SphereGeometry(1, 24, 10, 0, PI * 2, 0, PI / 2).scale(a * S, h * S, b * S), 0, y, z, q), hoop = (a, h, b, y, z, q) => put(head, new THREE.CylinderGeometry(1, 1.02, h * S, 28).scale(a * S, 1, b * S), 0, y, z, q);
  switch (fit.n) {
    case 'Button-up':
      patch(0.0, 0.285, -0.007, 0.007, shade(c, 1.5)); buttons([0.05, 0.1, 0.15, 0.2], '#d9d5cc'); belt(INK, '#c4c8cd');
      for (const s of [-1, 1]) { put(torso, box(0.036, 0.02, 0.005).rotateX(-0.75).rotateZ(-s * 0.5), s * 0.021, 0.288, 0.045, shade(c, 1.7)); patch(0.185, 0.215, s * 0.047 - 0.014, s * 0.047 + 0.014, s > 0 ? shade(c, 1.35) : c); } break;
    case 'Hoodie':
      put(torso, new THREE.SphereGeometry(0.052 * S, 18, 12).scale(1.12, 0.62, 0.85), 0, 0.298, -0.034, shade(c, 0.9)); put(torso, new THREE.TorusGeometry(0.036 * S, 0.012 * S, 8, 22).rotateX(PI / 2 - 0.25), 0, 0.302, 0.004, c);
      patch(0.03, 0.105, (y) => -0.062 + (y - 0.03) * 0.3, (y) => 0.062 - (y - 0.03) * 0.3, shade(c, 0.82), 0.003); for (const s of [-1, 1]) patch(0.195 + s * 0.008, 0.283, s * 0.017 - 0.0018, s * 0.017 + 0.0018, WHITE, 0.003); patch(-0.012, 0.012, -hw * 0.93, hw * 0.93, shade(c, 0.8)); break;
    case 'Suit': {
      const v = (y) => Math.max(0.0005, (y - 0.115) * 0.2); patch(0.115, 0.292, (y) => -v(y), v, WHITE); patch(0.13, 0.268, (y) => -0.0045 - (0.27 - y) * 0.028, (y) => 0.0045 + (0.27 - y) * 0.028, '#a3232b', 0.0035); put(torso, box(0.014, 0.013, 0.008, 0.003), 0, 0.274, 0.053, '#8b1c23');
      for (const s of [-1, 1]) { const a = (y) => s * v(y), b = (y) => s * (v(y) + 0.004 + Math.max(0, 0.021 - Math.abs(y - 0.225) * 0.2)); patch(0.115, 0.29, s > 0 ? a : b, s > 0 ? b : a, shade(c, 1.45), 0.003); put(torso, box(0.03, 0.016, 0.005).rotateX(-0.8).rotateZ(-s * 0.55), s * 0.018, 0.291, 0.042, WHITE); }
      buttons([0.05, 0.095], INK); patch(0.0, 0.112, -0.0012, 0.0012, shade(c, 0.6)); patch(0.205, 0.217, 0.049, 0.071, WHITE, 0.003); break;
    }
    case 'Basketball':
      for (const back of [false, true]) { const m = back ? -1 : 1, bar = (x0, x1, y0, y1) => patch(y0, y1, Math.min(m * x0, m * x1), Math.max(m * x0, m * x1), WHITE, 0.0015, back); bar(-0.026, -0.017, 0.115, 0.195); bar(-0.004, 0.03, 0.186, 0.195); bar(-0.004, 0.005, 0.152, 0.186); bar(-0.004, 0.03, 0.151, 0.16); bar(0.021, 0.03, 0.124, 0.151); bar(-0.004, 0.03, 0.115, 0.124); for (const s of [-1, 1]) bar(s * hw * 0.8, s * hw * 0.92, 0.012, 0.24); }
      put(torso, new THREE.TorusGeometry(0.034 * S, 0.0045 * S, 6, 24).rotateX(PI / 2 - 0.12), 0, 0.3, 0.002, WHITE); break;
    case 'Beach':
      put(torso, new RoundedBoxGeometry(w * 0.68 - 0.014 * S, 0.02 * S, 0.112 * S, 2, 0.009 * S), 0, 0.002, 0, fit.pants); for (const s of [-1, 1]) put(torso, box(0.004, 0.03, 0.003).rotateZ(s * 0.35), s * 0.005, -0.004, 0.0575, WHITE);
      put(torso, new THREE.TorusGeometry(0.036 * S, 0.0035 * S, 6, 24).rotateX(PI / 2 - 0.12), 0, 0.3, 0.002, shade(c, 0.86)); break;
    case 'Winter':
      for (let i = 0; i < 5; i++) put(torso, new RoundedBoxGeometry(w * (i === 4 ? 0.68 : 0.735), 0.066 * S, 0.148 * S, 3, 0.03 * S), 0, 0.012 + i * 0.06, 0, i % 2 ? shade(c, 0.88) : c); put(torso, box(0.005, 0.26, 0.003), 0, 0.135, 0.0745, INK);
      put(torso, new THREE.TorusGeometry(0.041 * S, 0.0175 * S, 10, 24).rotateX(PI / 2), 0, 0.309, 0, '#e8dcc0'); break;
    case 'Pajamas':
      for (const back of [false, true]) for (const x of [-0.75, -0.5, -0.25, 0.25, 0.5, 0.75]) patch(0.012, 0.272, x * hw - 0.002, x * hw + 0.002, WHITE, 0.0012, back); patch(0, 0.283, -0.0035, 0.0035, shade(c, 0.8)); buttons([0.05, 0.11, 0.17, 0.23], WHITE);
      for (const s of [-1, 1]) put(torso, box(0.034, 0.018, 0.005).rotateX(-0.75).rotateZ(-s * 0.55), s * 0.02, 0.288, 0.045, tint(c, 0.25)); break;
    default:
  }
  if (vest) { // two front panels and a back, with a V at the neck, over whatever he wears
    const up = fit.puffy ? 0.033 : 0.006, lime = '#c6e62e', grey = '#d5dadd', trim = '#e8742a', open = (y) => 0.007 + Math.max(0, y - 0.15) * 0.24, side = (y) => reach(y, up);
    patch(0.016, 0.304, (y) => -side(y), side, lime, up, true, 16, 20);
    for (const m of [-1, 1]) {
      const span = (y0, y1, a, b, q, off, back) => patch(y0, y1, m > 0 ? a : (y) => -(typeof b === 'function' ? b(y) : b), m > 0 ? b : (y) => -(typeof a === 'function' ? a(y) : a), q, off, back, 10, 12);
      patch(0.016, 0.304, m > 0 ? open : (y) => -side(y), m > 0 ? side : (y) => -open(y), lime, up, false, 14, 20); span(0.016, 0.29, open, (y) => open(y) + 0.005, trim, up + 0.0012);
      for (const back of [false, true]) { const inner = back ? 0 : open, at = (y) => reach(y, up + 0.0015) - 0.001; for (const y of [0.05, 0.11]) { span(y - 0.004, y + 0.026, inner, at, trim, up + 0.0015, back); span(y, y + 0.022, inner, at, grey, up + 0.0027, back); } span(0.136, 0.298, 0.05, 0.068, trim, up + 0.0015, back); span(0.136, 0.298, 0.053, 0.065, grey, up + 0.0027, back); }
    }
  }
  const brim = (h, r, y, q, bend) => { const g = new THREE.CylinderGeometry(1, 1, h * S, 32, 1).scale(r[0] * S, 1, r[1] * S), v = g.attributes.position; for (let k = 0; k < v.count; k++) v.setY(k, v.getY(k) + bend(v.getX(k) / S, v.getZ(k) / S) * S); g.computeVertexNormals(); put(head, g, 0, y, -0.004, q); };
  switch (HATS[hat]) {
    case 'Hard hat': dome(0.077, 0.066, 0.083, 0.04, -0.006, '#f2c12e'); hoop(0.081, 0.006, 0.088, 0.04, -0.003, '#f2c12e'); put(head, new THREE.CylinderGeometry(1, 1, 0.005 * S, 24, 1, false, -PI / 2, PI).scale(0.07 * S, 1, 0.105 * S), 0, 0.039, 0, '#e3b326'); put(head, new THREE.TorusGeometry(1, 0.05, 6, 20, PI).rotateY(PI / 2).scale(0.12 * S, 0.066 * S, 0.083 * S), 0, 0.041, -0.006, '#f6d15a'); break;
    case 'Cap': case 'Flipped cap': { const m = hat === 2 ? 1 : -1; dome(0.0735, 0.062, 0.077, 0.036, -0.006, '#23334f'); hoop(0.0738, 0.012, 0.0773, 0.037, -0.006, '#1c2a42'); put(head, new THREE.IcosahedronGeometry(0.005 * S, 1), 0, 0.098, -0.006, '#1c2a42'); put(head, new THREE.CylinderGeometry(1, 1, 0.005 * S, 24, 1, false, -PI / 2, PI).scale(0.058 * S, 1, 0.066 * S).rotateX(0.16).rotateY(m > 0 ? 0 : PI), 0, 0.033, m * 0.055 - 0.004, '#1c2a42'); break; }
    case 'Beanie': dome(0.0725, 0.06, 0.0745, 0.038, -0.008, '#2f4a6b'); hoop(0.0745, 0.02, 0.0765, 0.039, -0.008, '#3d5c82'); put(head, new THREE.IcosahedronGeometry(0.017 * S, 2), 0, 0.106, -0.008, WHITE); break;
    case 'Bucket hat': put(head, new THREE.CylinderGeometry(0.062 * S, 0.0755 * S, 0.055 * S, 28), 0, 0.066, -0.006, '#b9a888'); put(head, new THREE.CylinderGeometry(0.076 * S, 0.107 * S, 0.026 * S, 32), 0, 0.034, -0.004, '#ab9a79'); break;
    case 'Cowboy hat': put(head, new THREE.CylinderGeometry(0.056 * S, 0.0745 * S, 0.075 * S, 28).scale(0.94, 1, 1.05), 0, 0.077, -0.006, '#8a5a32'); hoop(0.0735, 0.012, 0.0805, 0.047, -0.006, '#3a2418'); brim(0.005, [0.118, 0.142], 0.04, '#8a5a32', (x, z) => 3.2 * x * x - 0.9 * z * z); break;
    default:
  }
}
