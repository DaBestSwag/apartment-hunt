/* "Tarp walls" for 14 Harrison's backyard: green tarps hung over the old fences with spring clamps along the top.
   The cloth is shaped by the pieces of fence behind it (h3d-yard.js): the top edge climbs to a post and drops to a broken board, with a dip between two clamps,
   and lower down it bulges over whatever sticks out and sinks in where a board is missing. All of that is within a few centimetres, so most of it is told by the shading.
   It stays just behind the line that wall things hang on, so string lights, a TV or anything else on a wall is in front.
   Metres; u runs along the fence, y is up from the yard's ground. The meshes come out of G like every wall piece, so they are cut low, fade and throw shadows with their fence. */
import * as THREE from 'three';

let seed = 97; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rnd = (a, b) => a + rand() * (b - a);
const WIDE = 3.05, LONG = 2.44; // one tarp, 10 by 8 feet

/* What the tarps cover up: these bits of fence would poke through or show above them */
export const COVERED = new Set(['yvine', 'ydark', 'ytimber', 'ypipe', 'yrail']);

const SIDES = [ // line: where wall things hang, the cloth stays behind it; out: behind the fence
  { dir: 'z', line: 3.62, out: 3.705, u: [-13.02, -4.06] }, { dir: 'z', line: -3.85, out: -3.935, u: [-13.02, -4.06] }, { dir: 'x', line: -12.96, out: -13.045, u: [-3.9, 3.66] },
];
const FOLD = 0.06, DEEP = 0.07; // how far the top edge is folded over the fence; how far behind the line the cloth can sink where there is nothing

function cloth(phone) { // one tarp: woven plastic with the creases it was folded with, a stitched hem, brass eyelets, and the edge of the next one lying over it
  const S = phone ? 512 : 1024, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.setTransform(S / WIDE, 0, 0, -S / LONG, 0, S);
  const box = (f, x0, y0, x1, y1) => { g.fillStyle = f; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
  box('#4a604b', 0, 0, WIDE, LONG);
  for (let i = 0; i < 90; i++) { const x = rnd(0, WIDE), y = rnd(0, LONG), r = rnd(0.15, 0.5), light = rand() < 0.5; for (const X of [x - WIDE, x, x + WIDE]) { const f = g.createRadialGradient(X, y, 0, X, y, r); f.addColorStop(0, light ? 'rgba(112,132,112,.14)' : 'rgba(20,28,21,.15)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(X - r, y - r, 2 * r, 2 * r); } }
  { // how it hangs: soft folds from top to bottom, deeper towards the ground, drawn small and stretched smooth
    const W = 128, H = 48, f = document.createElement('canvas'), q = f.getContext('2d'), im = q.createImageData(W, H), T = 2 * Math.PI, p = Array.from({ length: 5 }, () => rnd(0, T)); f.width = W; f.height = H;
    const high = (x, y) => { const a = x * T + 0.5 * Math.sin(y * 2.6 + p[0]) + 0.35 * Math.sin(x * T * 2 + y * 1.8 + p[1]); return 0.5 * Math.sin(3 * a + p[2]) + 0.32 * Math.sin(5 * a + p[3] + y) + 0.16 * Math.sin(11 * a + p[4]); };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const y = j / H, d = (high((i + 1) / W, y) - high((i - 1) / W, y)) * 3.2 * (0.45 + 0.55 * y), k = 4 * (j * W + i), up = d > 0; im.data.set(up ? [165, 184, 165, Math.min(1, d) * 24] : [9, 15, 10, Math.min(1, -d) * 55], k); }
    q.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(f, 0, 0, S, S); g.restore();
  }
  const px = WIDE / S; for (let x = 0; x < WIDE; x += px * 4) box('rgba(255,255,255,.03)', x, 0, x + px * 2, LONG); for (let y = 0; y < LONG; y += px * 4) box('rgba(0,0,0,.05)', 0, y, WIDE, y + px * 2); // the weave
  const crease = (x0, y0, x1, y1) => { const across = y0 === y1, k = rnd(0.15, 1); for (const [col, o] of [[`rgba(18,26,19,${0.26 * k})`, 0], [`rgba(168,186,168,${0.15 * k})`, 0.011]]) { g.strokeStyle = col; g.lineWidth = 0.009; g.beginPath(); g.moveTo(x0 + (across ? 0 : o), y0 + (across ? o : 0)); g.lineTo(x1 + (across ? 0 : o), y1 + (across ? o : 0)); g.stroke(); } };
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) { if (i) crease(i * 0.61, j * 0.61, i * 0.61, (j + 1) * 0.61); if (j) crease(i * 0.61, j * 0.61, (i + 1) * 0.61, j * 0.61); }
  const hole = (x, y) => { for (const [col, r] of [['rgba(14,22,15,.5)', 0.021], ['#b89a5c', 0.016], ['#141a15', 0.008]]) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
  for (const [y, q] of [[0, 0.05], [LONG - 0.05 - FOLD, LONG - 0.056 - FOLD]]) { box('rgba(178,194,178,.10)', 0, y, WIDE, y + 0.05); box('rgba(14,22,15,.45)', 0, q, WIDE, q + 0.006); } // hems
  box('rgba(10,17,11,.5)', 0, 0, 0.03, LONG); box('rgba(178,194,178,.12)', 0.03, 0, 0.085, LONG); box('rgba(14,22,15,.35)', 0.085, 0, 0.091, LONG); // the edge that lies over, and the shadow beside it
  for (let y = 0.028; y < LONG; y += 0.59) hole(0.058, y); for (let x = 0.305; x < WIDE; x += 0.61) for (const y of [0.026, LONG - FOLD - 0.026]) hole(x, y);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t;
}

/* What a side of the fence is like behind the cloth, on a grid: how high it is at every u, and how far it sticks out at every (u, y). */
function survey(s, pieces) {
  const du = 0.03, dy = 0.04, [a, b] = s.u, nu = Math.ceil((b - a) / du) + 1, ny = 64, inward = Math.sign(s.line - s.out), mine = pieces.filter((q) => q.dir === s.dir && Math.abs(q.c - s.line) < 0.12 && q.m !== 'yvine');
  const spans = (p, u) => { const l = []; for (let i = 0; i < p.length; i++) { const [u0, y0] = p[i], [u1, y1] = p[(i + 1) % p.length]; if (u0 <= u !== u1 <= u) l.push(y0 + ((y1 - y0) * (u - u0)) / (u1 - u0)); } return l.sort((x, z) => x - z); }; // where a vertical line goes in and out of a piece
  const high = new Float32Array(nu), board = new Float32Array(nu), out = new Float32Array(nu * ny), firm = new Float32Array(nu * ny); // board, firm: only the pieces that are still drawn behind the cloth
  for (const q of mine) for (let i = 0; i < nu; i++) {
    const l = spans(q.p, a + i * du), stick = DEEP - inward * (s.line - q.c) + q.t / 2, seen = !COVERED.has(q.m);
    for (let k = 0; k + 1 < l.length; k += 2) { high[i] = Math.max(high[i], l[k + 1]); if (seen) board[i] = Math.max(board[i], l[k + 1]); for (let j = Math.max(0, Math.floor(l[k] / dy)); j < ny && j * dy <= l[k + 1] + dy; j++) { const n = i * ny + j; out[n] = Math.max(out[n], stick); if (seen) firm[n] = Math.max(firm[n], stick); } }
  }
  const line = (f, r, how, step, len, start) => { const t = new Float32Array(f.length); for (let q = 0; q < f.length / len; q++) { const o = start(q); for (let i = 0; i < len; i++) { let v = 0, n = 0; for (let x = Math.max(0, i - r); x <= Math.min(len - 1, i + r); x++) { const w = f[o + x * step]; if (how) { if (w > v) v = w; } else { v += w; n++; } } t[o + i * step] = how ? v : v / n; } } return t; };
  const each = (f, r, how) => line(line(f, r, how, 1, ny, (q) => q * ny), r, how, ny, nu, (q) => q); // the highest ('max') or the average within r, first along y, then along u
  for (let i = 0; i < nu; i++) { let most = 0; for (let j = ny - 1; j >= 0; j--) { const n = i * ny + j; most = Math.max(most * 0.992, out[n]); out[n] += (most - out[n]) * 0.7; } } // cloth hangs straight down from what sticks out above
  const soft = each(each(each(out, 1, 'max'), 1), 2), hard = each(firm, 1, 'max'); for (let n = 0; n < soft.length; n++) soft[n] = Math.min(DEEP - 0.002, Math.max(soft[n], hard[n]) + 0.004);
  const wide = each(soft, 6), at = (f, u, y) => { const x = Math.min(nu - 1.001, Math.max(0, (u - a) / du)), z = Math.min(ny - 1.001, Math.max(0, y / dy)), i = x | 0, j = z | 0, p = x - i, q = z - j, n = i * ny + j; return (f[n] * (1 - q) + f[n + 1] * q) * (1 - p) + (f[n + ny] * (1 - q) + f[n + ny + 1] * q) * p; };
  const held = board.map((_, i) => Math.max(...board.subarray(Math.max(0, i - 2), i + 3))), top = (f, u) => f[Math.min(nu - 1, Math.max(0, Math.round((u - a) / du)))];
  // clamps about a foot apart: first every two feet on the highest bit of fence within reach, then one halfway between each two
  const clamps = []; for (let k = 0, n = Math.round((b - a) / 0.62); k <= n; k++) { let best = a + 0.05 + ((b - a - 0.1) * k) / n, y = 0; const mid = best; for (let u = Math.max(a + 0.04, mid - 0.2); u <= Math.min(b - 0.04, mid + 0.2); u += du) { const h = top(high, u) - 0.12 * Math.abs(u - mid); if (h > y) { y = h; best = u; } } if (!clamps.length || best - clamps.at(-1).u > 0.3) clamps.push({ u: best, y: top(high, best) + 0.006 }); }
  for (let i = clamps.length - 1; i > 0; i--) { const u = (clamps[i - 1].u + clamps[i].u) / 2; clamps.splice(i, 0, { u, y: top(high, u) + 0.006 }); }
  clamps.forEach((q, i) => { const n = clamps[i + 1]; if (n) q.sag = 0.008 + 0.055 * (n.u - q.u) + 0.12 * Math.abs(n.y - q.y) * rnd(0.6, 1); q.turn = rnd(0, 6.28); });
  return { clamps, sticks: (u, y) => at(soft, u, y), around: (u, y) => at(wide, u, y), board: (u) => top(held, u) };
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
  const pos = [], nor = [], uv = [], col = [], idx = []; let rows = 0, flip = null;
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
      const light = face ? Math.min(1.5, Math.max(0.42, 1 - 1.4 * sy + 1.1 * su - 0.9 * ry + 1.2 * ru - 9 * (land.around(u, y) - here[j].r) - 0.2 * Math.exp(-y / 0.12))) : 1; col.push(light, light, light); uv.push(((u - a) / (b - a)) * n, 1 - arc / LONG);
      if (i < cols && j < rows - 1) { const p = i * rows + j, q = p + rows; flip ??= (s.dir === 'z') === inward < 0; idx.push(...(flip ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1])); }
    });
  }
  const g = new THREE.BufferGeometry(); for (const [k, v, w] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3]]) g.setAttribute(k, new THREE.Float32BufferAttribute(v, w)); g.setIndex(idx); return g;
}

/* A steel spring clamp with orange tips, biting down over the top edge: two crossed arms, jaws below, handles above. x is across the fence, towards the yard. */
function clamp(wide) {
  const l = [], paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, k = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(k, i * 3); g.setAttribute('color', new THREE.BufferAttribute(k, 3)); l.push(g); };
  const arm = (x0, y0, x1, y1, w, t, hex) => { const d = Math.hypot(x1 - x0, y1 - y0); paint(new THREE.BoxGeometry(t, d, w).rotateZ(-Math.atan2(x1 - x0, y1 - y0)).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), hex); };
  const h = wide / 2 + 0.006;
  for (const s of [-1, 1]) { arm(s * h, -0.028, s * h * 0.8, 0.03, 0.026, 0.004, '#aeb3b6'); arm(s * h * 0.8, 0.03, -s * 0.012, 0.062, 0.026, 0.004, '#aeb3b6'); arm(s * (h + 0.001), -0.05, s * (h - 0.001), -0.012, 0.03, 0.011, '#e2622a'); arm(-s * 0.012, 0.062, -s * 0.026, 0.1, 0.024, 0.004, '#aeb3b6'); arm(-s * 0.024, 0.092, -s * 0.034, 0.142, 0.028, 0.012, '#e2622a'); }
  paint(new THREE.CylinderGeometry(0.0095, 0.0095, 0.036, 8).rotateX(Math.PI / 2).translate(0, 0.058, 0), '#6d7276'); return l;
}

export function hangTarps({ M, mats, G, phone, YARD, low, named }, pieces) {
  mats.ytarp = M({ map: cloth(phone), side: THREE.DoubleSide, vertexColors: true }); mats.yclamp = M({ vertexColors: true });
  for (const s of SIDES) {
    const land = survey(s, pieces), id = named(s.dir, s.line), inward = Math.sign(s.line - s.out); (G.full[`ytarp|${id}`] ||= []).push(sheet(s, YARD, land, !phone)); (G.low.ytarp ||= []).push(sheet(s, YARD, land, !phone, low));
    for (const { u, y } of land.clamps) { const e = DEEP - land.sticks(u, y - 0.03), back = Math.abs(s.out - s.line), mid = s.line - inward * ((e + back) / 2), tilt = rnd(-0.09, 0.09); for (const g of clamp(back - e)) { g.rotateX(tilt); if (s.dir === 'x') g.rotateY(-Math.PI / 2); g.translate(s.dir === 'z' ? mid : u, YARD + y, s.dir === 'z' ? u : mid); (G.full[`yclamp|${id}`] ||= []).push(g); } }
  }
}
