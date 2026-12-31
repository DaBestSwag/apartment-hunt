/* What covers the old fences of 14 Harrison's backyard: green 70% shade mesh or camo net, held by spring clamps along the top, or panels of fake ivy. One set of meshes; dress() puts another material on it. The wind in it is h3d-wind.js.
   The cloth is shaped by the pieces of fence behind it (h3d-yard.js): the top edge climbs to a post and drops to a broken board, with a dip between two clamps,
   and lower down it bulges over whatever sticks out and sinks in where a board is missing. All of that is within a few centimetres, so most of it is told by the shading.
   It stays just behind the line that wall things hang on, so string lights, a TV or anything else on a wall is in front.
   Metres; u runs along the fence, y is up from the yard's ground. The meshes come out of G like every wall piece, so they are cut low, fade and throw shadows with their fence. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeWind, windSpot, windy } from './h3d-wind.js';

export const WRAPS = { mesh: '70% mesh', camo: 'Camo net', ivy: 'Fake ivy', solid: 'Solid tarp' };
export const COSTS = { mesh: '~$166', camo: '~$125', ivy: '~$352', solid: '~$209' }; // enough for all the walls (about 82 ft) from Amazon, Dec 2026. Evan picked the ivy roll: 8 of them at $43.99, Walmart's price for it (Amazon's could not be read). Mesh: 5 of Evan's 20 x 10 ft pieces at $33.24, Walmart's price
export const LINKS = Object.fromEntries(Object.entries({ mesh: 'share-Green-Shade-Cloth-Grommets/dp/B010US59XE?th=1', camo: 'dp/B0822DMV3N', ivy: 'DOPGIB-Artificial-72-Backdrop-Greenery/dp/B0DM19R487', solid: 'Boen-Waterproof-Resistant-Reinforced-Grommets/dp/B0CGJJQ3KX' }).map(([k, p]) => [k, 'https://www.amazon.com/' + p]));

let seed = 97; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rnd = (a, b) => a + rand() * (b - a);
const WIDE = 3.05, LONG = 2.44; // the piece one picture shows, 10 by 8 feet

/* What the tarps cover up: these bits of fence would poke through or show above them */
export const COVERED = new Set(['yvine', 'ydark', 'ytimber', 'ypipe', 'yrail']);

const SIDES = [ // line: where wall things hang, the cloth stays behind it; out: behind the fence
  { k: 0, dir: 'z', line: 3.62, out: 3.705, u: [-13.02, -4.06] }, { k: 1, dir: 'z', line: -3.85, out: -3.935, u: [-13.02, -4.06] }, { k: 2, dir: 'x', line: -12.96, out: -13.045, u: [-3.9, 3.66] },
];
const CLAMPS = 8; // on each side, 24 in all: 4 feet apart along the sides, 3.5 along the back
const FOLD = 0.06, DEEP = 0.07; // how far the top edge is folded over the fence; how far behind the line the cloth can sink where there is nothing

function meshPic(phone, solid) { // solid: the plain tarp, the same cloth in a duller, closed green. Else knitted shade mesh: soft folds, a stitched hem with brass eyelets, and 70% cover, so the fence shows through a little
  const S = phone ? 512 : 1024, c = document.createElement('canvas'), g = c.getContext('2d'), L = solid ? WIDE : 2 * WIDE /* a piece of the mesh is 20 ft long, the picture shows all of one */; c.width = (S * L) / WIDE; c.height = S; g.setTransform(S / WIDE, 0, 0, -S / LONG, 0, S);
  const box = (f, x0, y0, x1, y1) => { g.fillStyle = f; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
  box(solid ? '#3d5a42' : '#1d8572', 0, 0, L, LONG);
  for (let i = 0; i < (solid ? 90 : 180); i++) { const x = rnd(0, L), y = rnd(0, LONG), r = rnd(0.15, 0.5), light = rand() < 0.5; for (const X of [x - L, x, x + L]) { const f = g.createRadialGradient(X, y, 0, X, y, r); f.addColorStop(0, light ? (solid ? 'rgba(112,132,112,.14)' : 'rgba(120,225,200,.16)') : solid ? 'rgba(20,28,21,.15)' : 'rgba(4,45,38,.2)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(X - r, y - r, 2 * r, 2 * r); } }
  { // how it hangs: soft folds from top to bottom, deeper towards the ground, drawn small and stretched smooth
    const W = 128, H = 48, f = document.createElement('canvas'), q = f.getContext('2d'), im = q.createImageData(W, H), T = 2 * Math.PI, p = Array.from({ length: 5 }, () => rnd(0, T)); f.width = W; f.height = H;
    const high = (x, y) => { const a = x * T + 0.5 * Math.sin(y * 2.6 + p[0]) + 0.35 * Math.sin(x * T * 2 + y * 1.8 + p[1]); return 0.5 * Math.sin(3 * a + p[2]) + 0.32 * Math.sin(5 * a + p[3] + y) + 0.16 * Math.sin(11 * a + p[4]); };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const y = j / H, d = (high((i + 1) / W, y) - high((i - 1) / W, y)) * 3.2 * (0.45 + 0.55 * y), k = 4 * (j * W + i), up = d > 0; im.data.set(up ? [165, 184, 165, Math.min(1, d) * 24] : [9, 15, 10, Math.min(1, -d) * 55], k); }
    q.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; for (let x = 0; x < c.width; x += S) g.drawImage(f, x, 0, S, S); g.restore();
  }
  const px = WIDE / S; if (solid) { for (let x = 0; x < L; x += px * 4) box('rgba(255,255,255,.03)', x, 0, x + px * 2, LONG); for (let y = 0; y < LONG; y += px * 4) box('rgba(0,0,0,.05)', 0, y, L, y + px * 2); } // the weave
  else { for (let x = 0; x < L; x += px * 5) { box('rgba(150,240,215,.2)', x, 0, x + px * 1.6, LONG); box('rgba(0,30,25,.28)', x + px * 2.6, 0, x + px * 4.2, LONG); } for (let y = 0; y < LONG; y += px * 6) box('rgba(0,30,25,.16)', 0, y, L, y + px * 1.5); } // knitted in upright ribs
  if (!solid) { g.globalCompositeOperation = 'destination-in'; box('rgba(0,0,0,.8)', 0, 0, L, LONG); g.globalCompositeOperation = 'source-over'; } // darker cloth lets more show than its 30% of holes: this is what it looks like from a few feet
  const hole = (x, y) => { for (const [col, r] of solid ? [['rgba(14,22,15,.5)', 0.021], ['#b89a5c', 0.016], ['#141a15', 0.008]] : [['rgba(0,0,0,.6)', 0.031], ['#e2b93f', 0.025], ['#141a15', 0.012]]) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
  if (solid) for (const [y, q] of [[0, 0.05], [LONG - 0.05 - FOLD, LONG - 0.056 - FOLD]]) { box('rgba(178,194,178,.10)', 0, y, L, y + 0.05); box('rgba(14,22,15,.45)', 0, q, L, q + 0.006); } // hems
  else { const tape = (x0, y0, x1, y1) => { box('#17191a', x0, y0, x1, y1); }; tape(0, 0, L, 0.065); tape(0, LONG - FOLD - 0.065, L, LONG); tape(0, 0, 0.065, LONG); tape(L - 0.065, 0, L, LONG); // black tape round each piece
    for (let y = 0.033; y < LONG - FOLD - 0.3; y += 0.61) for (const x of [0.033, L - 0.033]) hole(x, y); }
  for (let x = 0.305; x < L; x += 0.61) for (const y of [0.033, LONG - FOLD - 0.033]) hole(x, y);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.repeat.x = WIDE / L; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t;
}

/* What a side of the fence is like behind the cloth, on a grid: how high it is at every u, and how far it sticks out at every (u, y). */
function survey(s, pieces) {
  const du = 0.03, dy = 0.04, [a, b] = s.u, nu = Math.ceil((b - a) / du) + 1, ny = 64, inward = Math.sign(s.line - s.out), mine = pieces.filter((q) => q.dir === s.dir && Math.abs(q.c - s.line) < 0.12 && q.m !== 'yvine');
  const spans = (p, u) => { const l = []; for (let i = 0; i < p.length; i++) { const [u0, y0] = p[i], [u1, y1] = p[(i + 1) % p.length]; if (u0 <= u !== u1 <= u) l.push(y0 + ((y1 - y0) * (u - u0)) / (u1 - u0)); } return l.sort((x, z) => x - z); }; // where a vertical line goes in and out of a piece
  const shut = new Uint8Array(nu * ny), high = new Float32Array(nu), board = new Float32Array(nu), out = new Float32Array(nu * ny), firm = new Float32Array(nu * ny); // board, firm: only the pieces that are still drawn behind the cloth
  for (const q of mine) for (let i = 0; i < nu; i++) {
    const l = spans(q.p, a + i * du), stick = DEEP - inward * (s.line - q.c) + q.t / 2, seen = !COVERED.has(q.m);
    for (let k = 0; k + 1 < l.length; k += 2) { high[i] = Math.max(high[i], l[k + 1]); if (seen) board[i] = Math.max(board[i], l[k + 1]); for (let j = Math.max(0, Math.floor(l[k] / dy)); j < ny && j * dy <= l[k + 1] + dy; j++) { const n = i * ny + j; out[n] = Math.max(out[n], stick); if (seen) firm[n] = Math.max(firm[n], stick); if (q.m !== 'ylink' && j * dy >= l[k]) shut[n] = 1; } }
  }
  const line = (f, r, how, step, len, start) => { const t = new Float32Array(f.length); for (let q = 0; q < f.length / len; q++) { const o = start(q); for (let i = 0; i < len; i++) { let v = 0, n = 0; for (let x = Math.max(0, i - r); x <= Math.min(len - 1, i + r); x++) { const w = f[o + x * step]; if (how) { if (w > v) v = w; } else { v += w; n++; } } t[o + i * step] = how ? v : v / n; } } return t; };
  const each = (f, r, how) => line(line(f, r, how, 1, ny, (q) => q * ny), r, how, ny, nu, (q) => q); // the highest ('max') or the average within r, first along y, then along u
  for (let i = 0; i < nu; i++) { let most = 0; for (let j = ny - 1; j >= 0; j--) { const n = i * ny + j; most = Math.max(most * 0.992, out[n]); out[n] += (most - out[n]) * 0.7; } } // cloth hangs straight down from what sticks out above
  const soft = each(each(each(out, 1, 'max'), 1), 2), hard = each(firm, 1, 'max'); for (let n = 0; n < soft.length; n++) soft[n] = Math.min(DEEP - 0.002, Math.max(soft[n], hard[n]) + 0.004);
  const wide = each(soft, 6), at = (f, u, y) => { const x = Math.min(nu - 1.001, Math.max(0, (u - a) / du)), z = Math.min(ny - 1.001, Math.max(0, y / dy)), i = x | 0, j = z | 0, p = x - i, q = z - j, n = i * ny + j; return (f[n] * (1 - q) + f[n + 1] * q) * (1 - p) + (f[n + ny] * (1 - q) + f[n + ny + 1] * q) * p; };
  const held = board.map((_, i) => Math.max(...board.subarray(Math.max(0, i - 2), i + 3))), top = (f, u) => f[Math.min(nu - 1, Math.max(0, Math.round((u - a) / du)))];
  // the clamps, evenly spread, each on the highest bit of fence within reach
  const clamps = []; for (let k = 0, n = CLAMPS - 1; k <= n; k++) { let best = a + 0.05 + ((b - a - 0.1) * k) / n, y = 0; const mid = best; for (let u = Math.max(a + 0.04, mid - 0.2); u <= Math.min(b - 0.04, mid + 0.2); u += du) { const h = top(high, u) - 0.12 * Math.abs(u - mid); if (h > y) { y = h; best = u; } } if (!clamps.length || best - clamps.at(-1).u > 0.3) clamps.push({ u: best, y: top(high, best) + 0.006 }); }
  clamps.forEach((q, i) => { const n = clamps[i + 1]; if (n) q.sag = 0.008 + 0.055 * (n.u - q.u) + 0.12 * Math.abs(n.y - q.y) * rnd(0.6, 1); q.turn = rnd(0, 6.28); });
  const open = (u, y) => { let n = 0, t = 0; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const x = Math.round((u - a) / du) + i, z = Math.round(y / dy) + j; if (x >= 0 && x < nu && z >= 0 && z < ny) { t++; n += !shut[x * ny + z]; } } return t ? n / t : 0; }; // how much of the fence is missing around there: chain-link counts as air
  return { open, clamps, sticks: (u, y) => at(soft, u, y), around: (u, y) => at(wide, u, y), board: (u) => top(held, u) };
}

function sheet(s, YARD, land, fine, cut) { // cut: only up to there, for the overview's low walls
  const [a, b] = s.u, inward = Math.sign(s.line - s.out), { clamps } = land, cols = Math.ceil((b - a) / (fine ? 0.05 : 0.09)), down = fine ? 26 : 16, n = Math.max(1, Math.round((b - a) / WIDE)), ph = [0.7, 2.9, 4.4, 1.3];
  const span = (u) => { let i = 0; while (i < clamps.length - 2 && u > clamps[i + 1].u) i++; const p = clamps[i], q = clamps[i + 1]; return [p, q, Math.min(1, Math.max(0, (u - p.u) / (q.u - p.u)))]; };
  const top = (u) => { const [p, q, k] = span(u); return Math.max(p.y + (q.y - p.y) * k - p.sag * 4 * k * (1 - k), land.board(u) + 0.014); }; // a dip between two clamps, unless a board holds it up
  const most = Math.max(...clamps.map((q) => q.y));
  const fold = (u, y, T) => { // the loose cloth: fans out under a clamp, swags between two, long folds below, and bunches up on the ground where the fence is low
    const v = T - y, [p, q, k] = span(u); let h = 0;
    for (const c of [p, q]) { const x = u - c.u, z = Math.max(0.01, c.y - y), r = Math.hypot(x, z); h += 0.02 * Math.exp(-r / 0.4) * Math.min(1, r / 0.08) * Math.cos(Math.atan2(x, z) * 8 + c.turn); }
    h += 0.35 * p.sag * Math.exp(-v / 0.3) * Math.sin(((v - 0.5 * k * (1 - k)) * 6.283) / 0.17);
    const w = u + 0.1 * Math.sin(u * 1.7 + ph[0]) + 0.05 * y * Math.sin(u * 0.8 + ph[1]), t = Math.min(1, v / 1.2); h += t * (0.02 * Math.sin((w * 6.283) / 1.13 + ph[2]) + 0.012 * Math.sin((w * 6.283) / 0.47 + ph[3]));
    return h + (most - T) * 0.09 * Math.exp(-y / 0.16) * Math.sin((y * 6.283) / 0.12 + 1.5 * Math.sin(u * 3.1));
  };
  const pos = [], nor = [], uv = [], col = [], air = [], idx = []; let rows = 0, flip = null;
  const net = Array.from({ length: cols + 1 }, (_, i) => { const u = a + ((b - a) * i) / cols, T = top(u), end = cut == null ? T - 0.012 : Math.min(cut, T); return { u, T, l: Array.from({ length: down + 1 }, (_, j) => { const y = 0.015 + (end - 0.015) * (j / down) ** 0.9, r = land.sticks(u, y), f = fold(u, y, T); return { y, r, f, h: r + f }; }) }; }); // every point of the cloth against the fence: r is what the fence does to it, f its own folds
  for (let i = 0; i <= cols; i++) {
    const { u, T, l: here } = net[i], left = net[Math.max(0, i - 1)], right = net[Math.min(cols, i + 1)], l = []; // [height, how far from the line towards the back, which way is out of the cloth, how long the cloth is from its top edge]
    for (const { y, r, f } of here) l.push([y, Math.min(DEEP + 0.01, Math.max(0.001, DEEP - r - f * 0.12)), 1, 0, T - y + FOLD]);
    if (cut == null) { const f = l[down][1], g = Math.abs(s.out - s.line); l.push([T, f + 0.012, 0.6, 0.8, FOLD], [T, g - 0.012, -0.6, 0.8, FOLD], [T - 0.015, g, -1, 0, FOLD - 0.015], [T - FOLD, g, -1, 0, 0]); }
    rows = l.length;
    l.forEach(([y, e, out, upw, arc], j) => {
      const c = s.line - inward * e, face = j <= down, lo = face && here[Math.max(0, j - 1)], hi = face && here[Math.min(down, j + 1)], tilt = (k) => { const dy = (hi[k] - lo[k]) / (hi.y - lo.y), p = left.l[j], q = right.l[j]; return [(q[k] - p[k] - dy * (q.y - p.y)) / (right.u - left.u), dy]; }; // how it leans along the fence and upwards
      const [su, sy] = face ? tilt('h') : [0, 0], [ru, ry] = face ? tilt('r') : [0, 0], m = Math.hypot(1, su, sy);
      pos.push(...(s.dir === 'z' ? [c, YARD + y, u] : [u, YARD + y, c])); const nc = face ? inward / m : inward * out, nu = face ? -su / m : 0, nv = face ? -sy / m : upw; nor.push(...(s.dir === 'z' ? [nc, nv, nu] : [nu, nv, nc]));
      air.push(...windSpot(s.k, (u - a) / (b - a), Math.min(1, y / T)), face ? inward : 0, +(s.dir === 'z'));
      const light = face ? Math.min(1.5, Math.max(0.42, 1 - 1.4 * sy + 1.1 * su - 0.9 * ry + 1.2 * ru - 9 * (land.around(u, y) - here[j].r) - 0.2 * Math.exp(-y / 0.12))) : 1; col.push(light, light, light); uv.push(((u - a) / (b - a)) * n, 1 - arc / LONG);
      if (i < cols && j < rows - 1) { const p = i * rows + j, q = p + rows; flip ??= (s.dir === 'z') === inward < 0; idx.push(...(flip ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1])); }
    });
  }
  const g = new THREE.BufferGeometry(); for (const [k, v, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['wind', air, 4]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, w)); g.setIndex(idx); return g;
}

/* A steel spring clamp with orange tips, biting down over the top edge: two crossed arms, jaws below, handles above. x is across the fence, towards the yard. */
function clamp(wide) {
  const l = [], paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); l.push(g); };
  const arm = (x0, y0, x1, y1, w, t, hex) => { const d = Math.hypot(x1 - x0, y1 - y0); paint(new THREE.BoxGeometry(t, d, w).rotateZ(-Math.atan2(x1 - x0, y1 - y0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), hex); };
  const h = wide / 2 + 0.006;
  for (const s of [-1, 1]) { arm(s * h, -0.028, s * h * 0.8, 0.03, 0.026, 0.004, '#aeb3b6'); arm(s * h * 0.8, 0.03, -s * 0.012, 0.062, 0.026, 0.004, '#aeb3b6'); arm(s * (h + 0.001), -0.05, s * (h - 0.001), -0.012, 0.03, 0.011, '#e2622a'); arm(-s * 0.012, 0.062, -s * 0.026, 0.1, 0.024, 0.004, '#aeb3b6'); arm(-s * 0.024, 0.092, -s * 0.034, 0.142, 0.028, 0.012, '#e2622a'); }
  paint(new THREE.CylinderGeometry(0.0095, 0.0095, 0.036, 8).rotateX(Math.PI / 2).translate(0, 0.058, 0), '#6d7276'); return l;
}

/* Leaves cut out of one colour, as small pictures to stamp from */
function stamps(n, size, draw) { return Array.from({ length: n }, (_, i) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = size; g.translate(size / 2, size / 2); g.scale(size / 2, size / 2); draw(g, i); return c; }); }
const picture = (c, phone) => { const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t; };
const canvas = (S) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.setTransform(S / WIDE, 0, 0, S / LONG, 0, 0); return [c, g]; };
const stamp = (g, p, x, y, r, turn, sink = 0) => { for (const X of x < r ? [x, x + WIDE] : x > WIDE - r ? [x, x - WIDE] : [x]) { g.save(); g.translate(X, y); g.rotate(turn); if (sink) { g.save(); g.rotate(-turn); g.translate(0, sink); g.rotate(turn); g.globalAlpha = 0.5; g.drawImage(p.shade, -r, -r, 2 * r, 2 * r); g.restore(); } g.drawImage(p, -r, -r, 2 * r, 2 * r); g.restore(); } };
const shaded = (l) => l.map((p) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = p.width; g.drawImage(p, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#070b06'; g.fillRect(0, 0, c.width, c.height); p.shade = c; return p; });

function camoPic(phone) { // plain green camo net: a cord grid with leaf-cut cloth on it, full of holes
  const [c, g] = canvas(phone ? 1024 : 2048), GREENS = ['#4d5f3c', '#5f7148', '#3c4c30', '#6d7b52', '#46573a', '#33422a'];
  g.strokeStyle = '#44523a'; g.lineWidth = 0.006; g.beginPath(); for (let i = 0; i <= 40; i++) { g.moveTo((i * WIDE) / 40, 0); g.lineTo((i * WIDE) / 40, LONG); } for (let y = 0; y < LONG; y += 0.076) { g.moveTo(0, y); g.lineTo(WIDE, y); } g.stroke();
  const l = shaded(stamps(18, 128, (q, i) => { q.fillStyle = GREENS[i % 6]; for (let k = 0; k < 5; k++) { const a = (k / 5) * 6.283 + rnd(-0.4, 0.4), d = rnd(0.25, 0.5), r = rnd(0.22, 0.36); q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(a - 0.7) * d * 1.3, Math.sin(a - 0.7) * d * 1.3, Math.cos(a) * (d + r), Math.sin(a) * (d + r)); q.quadraticCurveTo(Math.cos(a + 0.7) * d * 1.3, Math.sin(a + 0.7) * d * 1.3, 0, 0); q.fill(); } q.globalCompositeOperation = 'source-atop'; const f = q.createLinearGradient(0, -1, 0, 1); f.addColorStop(0, 'rgba(225,235,190,.2)'); f.addColorStop(1, 'rgba(8,12,6,.32)'); q.fillStyle = f; q.fillRect(-1, -1, 2, 2); }));
  const tone = Array.from({ length: 40 }, () => [rnd(0, WIDE), rnd(0, LONG), Math.floor(rnd(0, 6))]); // patches of one green, like the printed cloth it is cut from
  for (let i = 0; i < 2500; i++) { const x = rnd(0, WIDE), y = rnd(0, LONG); let best = 9, k = 0; for (const [a, b, m] of tone) { const e = Math.min(Math.abs(a - x), WIDE - Math.abs(a - x)), d = Math.hypot(e, b - y); if (d < best) { best = d; k = m; } } stamp(g, l[k + 6 * Math.floor(rnd(0, 3))], x, y, rnd(0.055, 0.1), rnd(0, 6.283), 0.012); }
  return picture(c, phone);
}

const leaves = () => shaded(stamps(14, 128, (q, i) => { // ivy: five points around a stem
  const hue = rnd(88, 112), sat = rnd(26, 40), l = rnd(23, 37), p = [[0, 0.62], [0.42, 0.72], [0.86, 0.34], [0.5, 0.06], [0.62, -0.42], [0.24, -0.4], [0, -0.92]]; q.fillStyle = `hsl(${hue} ${sat}% ${l}%)`; q.beginPath(); q.moveTo(...p[0]); const all = [...p.slice(1), ...p.slice(1, -1).reverse().map(([x, y]) => [-x, y]), p[0]]; for (let k = 0; k < all.length; k++) { const [x, y] = all[k]; if (k % 2) q.quadraticCurveTo(x * 1.06, y * 1.02, x, y); else q.lineTo(x, y); } q.fill();
  q.globalCompositeOperation = 'source-atop'; const f = q.createLinearGradient(-0.7, -0.8, 0.6, 0.8); f.addColorStop(0, 'rgba(228,240,190,.26)'); f.addColorStop(0.5, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(4,10,3,.4)'); q.fillStyle = f; q.fillRect(-1, -1, 2, 2);
  q.strokeStyle = `hsl(${hue - 12} 34% ${l + 19}% / .75)`; q.lineWidth = 0.045; q.beginPath(); for (const [x, y] of [[0, -0.8], [0.7, 0.3], [-0.7, 0.3], [0.5, -0.34], [-0.5, -0.34]]) { q.moveTo(0, 0.55); q.lineTo(x, y); } q.stroke();
}));
function ivyPic(phone) { // a panel of plastic ivy: leaves on leaves over a dark mesh
  const [c, g] = canvas(phone ? 1024 : 2048), l = leaves(); g.fillStyle = '#18220f'; g.fillRect(0, 0, WIDE, LONG);
  for (let i = 0; i < 4600; i++) { const deep = i < 1500; g.globalAlpha = 1; stamp(g, l[Math.floor(rnd(0, 14))], rnd(0, WIDE), rnd(0, LONG), rnd(0.038, 0.062), Math.PI + rnd(-0.9, 0.9), 0.014); if (i === 1500) { g.fillStyle = 'rgba(10,16,6,.42)'; g.fillRect(0, 0, WIDE, LONG); } if (deep) continue; }
  return picture(c, phone);
}
function sprigPic(phone) { // four loose bunches, for the leaves that stand out
  const S = phone ? 256 : 512, c = document.createElement('canvas'), g = c.getContext('2d'), l = leaves(); c.width = c.height = S; g.scale(S / 2, S / 2);
  for (let k = 0; k < 4; k++) for (let i = 0; i < 13; i++) { const a = rnd(0, 6.283), d = 0.3 * Math.sqrt(rand()), r = 0.17, x = (k % 2) + 0.5 + Math.cos(a) * d, y = (k >> 1) + 0.5 + Math.sin(a) * d; g.save(); g.translate(x, y); g.rotate(Math.PI + rnd(-1, 1)); g.drawImage(l[Math.floor(rnd(0, 14))], -r, -r, 2 * r, 2 * r); g.restore(); }
  return picture(c, phone);
}
function sprigs(s, YARD, land, phone, cut) { // bunches of leaves on small tilted cards: a ragged top edge, and some all over
  const l = [], [a, b] = s.u, inward = Math.sign(s.line - s.out), put = (u, y, e, r, lean) => { if (land.clamps.some((q) => Math.abs(q.u - u) < r + 0.02 && y + r > q.y - 0.07)) return; /* leaves parted where a clamp bites */ const T = Math.max(0.5, land.high(u)), g = new THREE.PlaneGeometry(2 * r, 2 * r), k = Math.floor(rnd(0, 4)), uv = g.attributes.uv, n = uv.count, tone = rnd(0.78, 1.12); for (let i = 0; i < n; i++) uv.setXY(i, ((k % 2) + uv.getX(i)) / 2, ((k >> 1) + uv.getY(i)) / 2);
    g.rotateZ(rnd(-0.5, 0.5)).rotateX(-lean + rnd(-0.12, 0.12)).rotateY(rnd(-0.22, 0.22)); g.rotateY(s.dir === 'z' ? (inward * Math.PI) / 2 : inward > 0 ? 0 : Math.PI); const c = s.line - inward * e; g.translate(s.dir === 'z' ? c : u, YARD + y, s.dir === 'z' ? u : c);
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(3 * n).fill(tone), 3)); const w = windSpot(s.k, (u - a) / (b - a), Math.min(1, y / T)); g.setAttribute('wind', new THREE.BufferAttribute(Float32Array.from({ length: 4 * n }, (_, i) => [...w, inward, 2 + (s.dir === 'z')][i % 4]), 4)); l.push(g); };
  if (cut == null) for (let u = a + 0.06; u < b - 0.05; u += 0.085) put(u, land.high(u) + rnd(-0.05, 0.035), rnd(0.02, 0.07), rnd(0.09, 0.13), rnd(0, 0.5));
  for (let i = 0; i < (phone ? 170 : 330); i++) { const u = rnd(a + 0.12, b - 0.12), y = rnd(0.12, land.high(u) - 0.1); if (cut == null || y < cut - 0.1) put(u, y, DEEP - land.sticks(u, y) + 0.012, rnd(0.08, 0.12), rnd(0.08, 0.34)); }
  return mergeGeometries(l);
}

/* Hangs the meshes in G and gives back what changes them: dress(kind, materials) and the wind. */
export function hangTarps({ M, mats, G, phone, YARD, low, named }, pieces) {
  mats.ytarp = M({ side: THREE.DoubleSide, vertexColors: true }); mats.yleaf = M({ side: THREE.DoubleSide, vertexColors: true, alphaTest: 0.45 }); const pics = {}, lands = [], pic = (k) => (pics[k] ||= { mesh: meshPic, solid: (p) => meshPic(p, true), camo: camoPic, ivy: ivyPic, sprig: sprigPic }[k](phone)), high = [];
 mats.yclamp = M({ vertexColors: true });
  for (const s of SIDES) {
    const land = survey(s, pieces); lands[s.k] = land; high[s.k] = land.clamps.reduce((t, q) => t + q.y, 0) / land.clamps.length; land.high = (u) => { const l = land.clamps, i = Math.max(0, Math.min(l.length - 2, l.findIndex((q) => q.u > u) - 1)), p = l[i], q = l[i + 1], k = Math.min(1, Math.max(0, (u - p.u) / (q.u - p.u))); return u > q.u ? l.at(-1).y : p.y + (q.y - p.y) * k; }; const id = named(s.dir, s.line), inward = Math.sign(s.line - s.out); (G.full[`ytarp|${id}`] ||= []).push(sheet(s, YARD, land, !phone)); (G.low.ytarp ||= []).push(sheet(s, YARD, land, !phone, low)); (G.full[`yleaf|${id}`] ||= []).push(sprigs(s, YARD, land, phone)); (G.low.yleaf ||= []).push(sprigs(s, YARD, land, phone, low));
    for (const { u, y } of land.clamps) { const e = DEEP - land.sticks(u, y - 0.03), back = Math.abs(s.out - s.line), mid = s.line - inward * ((e + back) / 2), tilt = rnd(-0.09, 0.09); for (const g of clamp(back - e)) { g.rotateX(tilt); if (s.dir === 'x') g.rotateY(-Math.PI / 2); g.translate(s.dir === 'z' ? mid : u, YARD + y, s.dir === 'z' ? u : mid); (G.full[`yclamp|${id}`] ||= []).push(g); } }
  }
  const wind = makeWind(SIDES.map((s) => ({ long: s.u[1] - s.u[0], high: high[s.k], flow: s.dir === 'z' ? -1 : 1, open: (u, y) => { const U = s.u[0] + u * (s.u[1] - s.u[0]); return lands[s.k].open(U, y * (lands[s.k].high(U) - 0.12)); } })));
  return {
    wind, dress(kind, cloths, leafy) { // the mesh lets the fence show through, so it is drawn see-through; the net has real holes
      wind.kind(kind); for (const m of cloths) { windy(m, wind.uniforms); m.map = pic(kind); m.alphaTest = kind === 'camo' ? 0.5 : 0; m.userData.see = kind === 'mesh'; if (m.opacity === 1) m.transparent = m.userData.see; m.needsUpdate = true; }
      if (kind === 'ivy') for (const m of leafy) { windy(m, wind.uniforms); m.map = pic('sprig'); m.needsUpdate = true; }
    },
    /* Things near a fence, as [corners on the floor, bottom, top] in metres above the yard: the cloth stays behind them */
    stand(list) { const l = []; for (const [p, y0, y1] of list) for (const s of SIDES) { const z = s.dir === 'z', inward = Math.sign(s.line - s.out), d = Math.min(...p.map(([x, w]) => inward * ((z ? x : w) - s.line))), u = p.map(([x, w]) => ((z ? w : x) - s.u[0]) / (s.u[1] - s.u[0])); if (d < 0.6 && d > -0.2 && Math.max(...u) > 0 && Math.min(...u) < 1) l.push([s.k, Math.min(...u), Math.max(...u), y0 / high[s.k], y1 / high[s.k], Math.max(0, d - 0.015)]); } wind.stand(l); },
  };
}
