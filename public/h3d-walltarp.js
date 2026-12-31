/* "Tarp walls" for 14 Harrison's backyard: forest green tarps hung over the old fences, from the top edge down to the ground, with a flap over the back.
   They lie flat against the fence, just behind the line that wall things hang on, so string lights, a TV or anything else on a wall stays in front. The folds are mostly shading: the cloth itself moves less than half a centimetre.
   Metres; u runs along the fence, y is up from the yard's ground. The meshes come out of G like every wall piece, so they are cut low, fade and throw shadows with their fence. */
import * as THREE from 'three';

let seed = 97; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rnd = (a, b) => a + rand() * (b - a);
const WIDE = 3, LONG = 2.95; // one tarp: how much fence it covers, and from its bottom hem over the top to the end of the flap

/* What the tarps cover up: these bits of fence would poke through or show above them */
export const COVERED = new Set(['yvine', 'ydark', 'ytimber', 'ypipe', 'yrail']);

const SIDES = [ // in: the side you see; out: behind the fence; top: how high it is held up, and where
  { dir: 'z', in: 3.626, out: 3.715, u: [-13.02, -4.06], sag: 0.012, top: [[-13.02, 2.3], [-9, 2.32], [-4.06, 2.34]] },
  { dir: 'z', in: -3.854, out: -3.945, u: [-13.02, -4.06], sag: 0.02, top: [[-13.02, 2.06], [-11.7, 2.11], [-9.9, 2.17], [-8, 2.16], [-6, 2.17], [-4.06, 2.16]] },
  { dir: 'x', in: -12.966, out: -13.055, u: [-3.9, 3.66], sag: 0.05, top: [[-3.9, 2.39], [-1.61, 2.24], [0.53, 2.17], [3.56, 2.35], [3.66, 2.35]] }, // over the crooked posts
];

function cloth(phone) { // one tarp: woven plastic with the creases it was folded with, a stitched hem, brass eyelets, and the edge of the next one lying over it
  const S = phone ? 512 : 1024, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.setTransform(S / WIDE, 0, 0, -S / LONG, 0, S);
  const box = (f, x0, y0, x1, y1) => { g.fillStyle = f; g.fillRect(x0, y0, x1 - x0, y1 - y0); };
  box('#255a37', 0, 0, WIDE, LONG);
  for (let i = 0; i < 90; i++) { const x = rnd(0, WIDE), y = rnd(0, LONG), r = rnd(0.15, 0.5), light = rand() < 0.5; for (const X of [x - WIDE, x, x + WIDE]) { const f = g.createRadialGradient(X, y, 0, X, y, r); f.addColorStop(0, light ? 'rgba(74,140,92,.13)' : 'rgba(10,34,18,.15)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(X - r, y - r, 2 * r, 2 * r); } }
  { // how it hangs: soft folds from top to bottom, deeper towards the ground, drawn small and stretched smooth
    const W = 128, H = 48, f = document.createElement('canvas'), q = f.getContext('2d'), im = q.createImageData(W, H), T = 2 * Math.PI, p = Array.from({ length: 5 }, () => rnd(0, T)); f.width = W; f.height = H;
    const high = (x, y) => { const a = x * T + 0.5 * Math.sin(y * 2.6 + p[0]) + 0.35 * Math.sin(x * T * 2 + y * 1.8 + p[1]); return 0.5 * Math.sin(3 * a + p[2]) + 0.32 * Math.sin(5 * a + p[3] + y) + 0.16 * Math.sin(11 * a + p[4]); };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const y = j / H, d = (high((i + 1) / W, y) - high((i - 1) / W, y)) * 3.2 * (0.45 + 0.55 * y), k = 4 * (j * W + i), up = d > 0; im.data.set(up ? [150, 205, 165, Math.min(1, d) * 46] : [3, 18, 8, Math.min(1, -d) * 105], k); }
    q.putImageData(im, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingQuality = 'high'; g.drawImage(f, 0, 0, S, S); g.restore();
  }
  const px = WIDE / S; for (let x = 0; x < WIDE; x += px * 4) box('rgba(255,255,255,.03)', x, 0, x + px * 2, LONG); for (let y = 0; y < LONG; y += px * 4) box('rgba(0,0,0,.05)', 0, y, WIDE, y + px * 2); // the weave
  const crease = (x0, y0, x1, y1) => { const across = y0 === y1, k = rnd(0.15, 1); for (const [col, o] of [[`rgba(8,30,15,${0.24 * k})`, 0], [`rgba(150,205,165,${0.15 * k})`, 0.011]]) { g.strokeStyle = col; g.lineWidth = 0.009; g.beginPath(); g.moveTo(x0 + (across ? 0 : o), y0 + (across ? o : 0)); g.lineTo(x1 + (across ? 0 : o), y1 + (across ? o : 0)); g.stroke(); } };
  for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { if (i) crease(i * 0.6, j * 0.59, i * 0.6, (j + 1) * 0.59); if (j) crease(i * 0.6, j * 0.59, (i + 1) * 0.6, j * 0.59); }
  const hole = (x, y) => { for (const [col, r] of [['rgba(8,26,14,.5)', 0.021], ['#b89a5c', 0.016], ['#141a15', 0.008]]) { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); } };
  box('rgba(170,215,180,.10)', 0, 0, WIDE, 0.05); box('rgba(6,24,12,.45)', 0, 0.05, WIDE, 0.056); // hem
  box('rgba(4,18,9,.5)', 0, 0, 0.03, LONG); box('rgba(170,215,180,.12)', 0.03, 0, 0.085, LONG); box('rgba(6,24,12,.35)', 0.085, 0, 0.091, LONG); // the edge that lies over, and the shadow beside it
  for (let y = 0.028; y < LONG; y += 0.59) hole(0.058, y); for (let x = 0.6; x < WIDE; x += 0.6) hole(x, 0.026);
  const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t;
}

function sheet(s, YARD, cut) { // cut: only up to there, for the overview's low walls
  const [a, b] = s.u, inward = Math.sign(s.in - s.out), cols = Math.ceil((b - a) / 0.08), n = Math.max(1, Math.round((b - a) / WIDE)), ph = Array.from({ length: 6 }, () => rnd(0, 6.28));
  const top = (u) => { const l = s.top; let i = 1; while (i < l.length - 1 && u > l[i][0]) i++; const [u0, y0] = l[i - 1], [u1, y1] = l[i], k = Math.min(1, Math.max(0, (u - u0) / (u1 - u0))); return y0 + (y1 - y0) * k - s.sag * Math.sin(Math.PI * k); };
  const fold = (u, y, T) => { // how far the cloth bulges into the yard, as the light sees it
    const t = Math.min(1, Math.max(0, 1 - y / T)), w = u + 0.12 * Math.sin(u * 1.7 + ph[0]) + 0.05 * y * Math.sin(u * 0.8 + ph[1]);
    let h = (0.5 + 0.5 * t) * (0.062 * Math.sin((w * 6.283) / 1.13 + ph[2]) + 0.03 * Math.sin((w * 6.283) / 0.57 + ph[3]) + 0.011 * Math.sin((w * 6.283) / 0.33 + ph[4])) + 0.04 * Math.sin(Math.PI * t) * Math.sin(u * 2.1 + ph[5]);
    for (const [q] of s.top) { const du = u - q, dy = T - y, r = Math.hypot(du, dy); if (r < 1.6) h += 0.03 * Math.exp(-r / 0.5) * Math.sin(Math.atan2(du, dy + 0.02) * 9) * Math.min(1, r / 0.15); } // pulled tight from where it is held up
    return h;
  };
  // from the hem up the front, over the top and down the back: [how far across the fence, height, which way is out of the cloth]
  const rows = (T) => { const l = []; for (let i = 0; i <= 13; i++) l.push([0, 0.02 + (((cut ?? T - 0.03) - 0.02) * i) / 13, 1, 0]); if (cut == null) l.push([0.12, T - 0.008, 0.7, 0.7], [0.35, T + 0.004, 0, 1], [0.65, T + 0.004, 0, 1], [0.88, T - 0.008, -0.7, 0.7], [1, T - 0.03, -1, 0], [1, T - 0.2, -1, 0], [1, T - 0.4, -1, 0]); return l; };
  const at = (u, j, shade) => { const T = top(u), [f, y, nc, ny] = rows(T)[j], h = fold(u, y, T), k = shade ? h : Math.max(-0.003, Math.min(0.003, h * 0.04)) + (f ? 0 : 0.012 * Math.max(0, 1 - y / 0.25) * (0.5 + 0.5 * Math.sin(u * 9 + ph[1]))), c = s.in + (s.out - s.in) * f + inward * nc * k; return s.dir === 'z' ? new THREE.Vector3(c, YARD + y + ny * k, u) : new THREE.Vector3(u, YARD + y + ny * k, c); };
  const R = rows(2).length, pos = [], nor = [], uv = [], idx = []; let flip = false;
  for (let i = 0; i <= cols; i++) {
    const u = a + ((b - a) * i) / cols, l = rows(top(u)); let arc = l[0][1];
    for (let j = 0; j < R; j++) {
      if (j) arc += Math.hypot((l[j][0] - l[j - 1][0]) * (s.out - s.in), l[j][1] - l[j - 1][1]);
      const du = at(u + 0.02, j, true).sub(at(u - 0.02, j, true)), dv = at(u, Math.min(R - 1, j + 1), true).sub(at(u, Math.max(0, j - 1), true)), v = du.cross(dv).normalize(), face = s.dir === 'z' ? [inward * l[j][2], l[j][3], 0] : [0, l[j][3], inward * l[j][2]];
      const back = v.x * face[0] + v.y * face[1] + v.z * face[2] < 0; if (back) v.negate(); if (!i && !j) flip = back;
      pos.push(...at(u, j)); nor.push(v.x, v.y, v.z); uv.push(((u - a) / (b - a)) * n, arc / LONG);
      if (i < cols && j < R - 1) { const p = i * R + j, q = p + R; idx.push(...(flip ? [p, p + 1, q, q, p + 1, q + 1] : [p, q, p + 1, q, q + 1, p + 1])); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}

export function hangTarps({ M, mats, G, phone, YARD, low, named }) {
  mats.ytarp = M({ map: cloth(phone), side: THREE.DoubleSide });
  for (const s of SIDES) { (G.full[`ytarp|${named(s.dir, s.in)}`] ||= []).push(sheet(s, YARD)); (G.low.ytarp ||= []).push(sheet(s, YARD, low)); }
}
