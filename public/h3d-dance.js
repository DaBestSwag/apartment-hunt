/* How people dance, for the 14 Harrison 3D tab: ten dances, each a pose for a moment in the music, and legs that bend at the knee to follow it.
   Only the picture moves: the person stays where they were put. */
import * as THREE from 'three';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sin = (b) => Math.sin(b * PI), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, up = (v) => Math.max(0, v);
const dip = (b) => (1 - Math.cos(b * 2 * PI)) / 2, LOW = [0.09, -0.95, 0.13], MID = [0.08, -0.72, 0.46], at = (h, x = 0, y = 0, z = 0) => [h[0] + 3 * x, h[1] + 3 * y, h[2] + 3 * z]; // a soft give in the knees on every beat; arms hanging loose, or a little bent

/* b: beats so far. Everything is in parts of the person's height.
   off: the hips; ry: hips turned while the feet stay; spin: the whole body turned; bend, twist, tip: the upper body forward, round and sideways;
   feet: [left, right] moved [x, y, z]; hands: [left, right] from the shoulder, x outward. */
// Kept small on purpose: how people really move at a backyard party.
const MOVES = [
  ['Sway', (b) => { const s = sin(b); return { off: [0.02 * s, -0.006 - 0.004 * dip(b), 0], tip: -0.025 * s, feet: [[-0.012, 0, 0], [0.012, 0, 0]], hands: [at(LOW, 0, 0, 0.012 * s), at(LOW, 0, 0, -0.012 * s)] }; }],
  ['Nod', (b) => ({ off: [0.012, -0.006 - 0.007 * dip(b), 0], bend: 0.02 + 0.035 * dip(b), tip: -0.015, feet: [[-0.02, 0, 0.025], [0.008, 0, 0]], hands: [at(LOW), at(MID, 0, 0.008 * dip(b))] })],
  ['Step touch', (b) => { const u = (((2 * b) % 4) + 4) % 4, s = u < 2 ? 1 : -1, t = u % 2, go = ease(t / 0.9), x = 0.035 * (u < 2 ? 2 * go - 1 : 1 - 2 * go), lift = 0.012 * up(Math.sin(PI * clamp(t / 0.9, 0, 1))), late = 0.012 * up(Math.sin(PI * clamp((t - 0.9) / 0.9, 0, 1))), go2 = ease((t - 0.9) / 0.9), y = 0.035 * (u < 2 ? 2 * go2 - 1 : 1 - 2 * go2); return { off: [(x + y) / 2, -0.008 - 0.005 * dip(b), 0], tip: -0.012 * sin(b), feet: s > 0 ? [[y - 0.012, late, 0], [x + 0.012, lift, 0]] : [[x - 0.012, lift, 0], [y + 0.012, late, 0]], hands: [at(LOW, 0, 0.01, 0.02 + 0.015 * sin(b)), at(LOW, 0, 0.01, 0.02 - 0.015 * sin(b))] }; }],
  ['Easy bounce', (b) => ({ off: [0.006 * sin(b), -0.007 - 0.011 * dip(b), 0], bend: 0.025, twist: 0.03 * sin(b), feet: [[-0.012, 0, 0.01], [0.012, 0, -0.01]], hands: [at(MID, 0, 0.012 * dip(b + 0.15)), at(MID, 0, 0.012 * dip(b + 0.3))] })],
  ['Groove', (b) => { const s = sin(b); return { off: [0.012 * s, -0.012 - 0.005 * dip(b), 0], ry: 0.13 * s, twist: -0.16 * s, bend: 0.02, feet: [[-0.012, 0, 0], [0.012, 0, 0]], hands: [at(MID, 0, 0, 0.018 * s), at(MID, 0, 0, -0.018 * s)] }; }],
  ['Shoulders', (b) => { const s = sin(b); return { off: [0.01 * s, -0.007 - 0.004 * dip(b), 0], twist: 0.13 * s, tip: 0.02 * sin(b + 0.3), feet: [[-0.015, 0, 0], [0.01, 0, 0.015]], hands: [at(LOW, 0, 0.012, 0.01), at(LOW, 0, 0.012, 0.01)] }; }],
  ['Loose arms', (b) => { const s = sin(b); return { off: [0.016 * s, -0.007 - 0.006 * dip(b), 0], twist: 0.05 * s, tip: -0.015 * s, feet: [[-0.01, 0.01 * up(s), 0], [0.01, 0.01 * up(-s), 0]], hands: [at(LOW, 0, 0.012 * Math.abs(s), 0.045 * s), at(LOW, 0, 0.012 * Math.abs(s), -0.045 * s)] }; }],
  ['One hand up', (b) => { const s = sin(b); return { off: [0.014 * s, -0.006 - 0.006 * dip(b), 0], tip: -0.02 * s, twist: 0.06, feet: [[-0.012, 0, 0], [0.012, 0, 0.01]], hands: [at(LOW), [0.08 + 0.04 * s, -0.06 + 0.05 * dip(b), 0.62]] }; }],
  ['Lean back', (b) => { const s = sin(b + 0.25); return { off: [0.015 * s, -0.01 - 0.005 * dip(b), 0.008], bend: -0.045 + 0.015 * dip(b), tip: -0.018 * s, feet: [[-0.012, 0, 0.02], [0.015, 0, -0.01]], hands: [at(MID, 0, -0.02, 0), at(LOW, 0, 0, 0.01)] }; }],
  ['On the spot', (b) => { const s = sin(b); return { off: [0.012 * s, -0.007 - 0.004 * dip(b), 0], tip: -0.012 * s, bend: 0.015, feet: [[-0.01, 0.02 * up(s) ** 1.5, 0], [0.01, 0.02 * up(-s) ** 1.5, 0]], hands: [at(MID, 0, -0.015, -0.015 * s), at(MID, 0, -0.015, 0.015 * s)] }; }],
];
export const DANCES = MOVES.map((m) => m[0]);
const SIZE = 1.45, still = new Map(), poseOf = (k, b) => ({ off: [0, 0, 0], ry: 0, spin: 0, turn: 0, bend: 0, twist: 0, tip: 0, ...MOVES[k][1](b) }); // SIZE: how much bigger than written, around the middle of each move
const each = (p, f) => Object.fromEntries(Object.entries(p).map(([n, v]) => [n, Array.isArray(v) ? v.map((q, i) => (Array.isArray(q) ? q.map((x, l) => f(x, n, i, l)) : f(q, n, i))) : f(v, n)]));
function middle(k) { if (!still.has(k)) { const l = Array.from({ length: 16 }, (_, i) => poseOf(k, i / 8)); still.set(k, each(l[0], (_, n, i, j) => l.reduce((t, p) => t + (i === undefined ? p[n] : j === undefined ? p[n][i] : p[n][i][j]), 0) / 16)); } return still.get(k); }
export function danceAt(style, b) {
  const k = (style - 1) % MOVES.length, m = middle(k);
  return each(poseOf(k, b), (v, n, i, j) => { if (n === 'feet' && j === 1) return v * SIZE; const c = i === undefined ? m[n] : j === undefined ? m[n][i] : m[n][i][j]; return c + (v - c) * SIZE; }); // feet only ever go up from the floor
}

/* Legs in one piece that bend: every point follows the thigh, the shin or the foot, with a soft change at the knee and the ankle. */
export function bendyLegs(geometry, S, hipY) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, rest = pos.array.slice(), restN = nor.array.slice(), n = pos.count, foot = 0.05 * S, top = hipY - 0.015 * S, knee = foot + (top - foot) * 0.5, l1 = top - knee, l2 = knee - foot; let a = 0, m = 0;
  for (let i = 0; i < n; i++) if (Math.abs(rest[i * 3 + 1] - knee) < 0.12 * S) { a += Math.abs(rest[i * 3]); m++; } a = m ? a / m : 0.05 * S;
  const step = (y, at, r) => ease((y - at + r) / (2 * r)), W = Array.from({ length: n }, (_, i) => { const y = rest[i * 3 + 1], hip = step(y, top - 0.01 * S, 0.045 * S), th = step(y, knee, 0.045 * S), sh = step(y, foot, 0.022 * S); return [hip, (1 - hip) * th, (1 - th) * sh, (1 - th) * (1 - sh)]; });
  const down = V(0, -1, 0), Y = V(0, 1, 0), move = W.flatMap((w, i) => (w[0] < 1 ? [i] : [])), first = move[0] ?? 0, many = (move.at(-1) ?? -1) + 1 - first; // the hips never move
  const part = (q, x, y, to) => { const e = new THREE.Matrix4().makeRotationFromQuaternion(q).elements; return [e[0], e[4], e[8], e[1], e[5], e[9], e[2], e[6], e[10], to.x - (e[0] * x + e[4] * y), to.y - (e[1] * x + e[5] * y), to.z - (e[2] * x + e[6] * y)]; }; // turned about (x, y, 0), then put at `to`
  return (feet, yaw) => { // feet: where each ankle goes, as the body sees it; yaw: which way the feet point
    const legs = [0, 1].map((i) => {
      const x = (i ? 1 : -1) * a, A = V(x, top, 0), F = feet[i].clone().add(V(x, foot, 0)), d = F.clone().sub(A), l = clamp(d.length(), 0.3 * (l1 + l2), (l1 + l2) * 0.9995); d.normalize(); const pole = V((i ? 1 : -1) * 0.2, 0, 1).applyAxisAngle(Y, yaw * 0.6); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const c = (l * l + l1 * l1 - l2 * l2) / (2 * l), K = A.clone().addScaledVector(d, c).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - c * c))), E = A.clone().addScaledVector(d, l); // out of reach: the foot comes along
      return [part(new THREE.Quaternion().setFromUnitVectors(down, K.clone().sub(A).normalize()), x, top, A), part(new THREE.Quaternion().setFromUnitVectors(down, E.clone().sub(K).normalize()), x, knee, K), part(new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), clamp(feet[i].y / S, 0, 0.12) * 4)), x, foot, E)];
    });
    const P = pos.array, N = nor.array;
    for (const i of move) { // thousands of points for each picture: plain numbers only
      const j = i * 3, x = rest[j], y = rest[j + 1], z = rest[j + 2], a = restN[j], b = restN[j + 1], c = restN[j + 2], L = legs[x < 0 ? 0 : 1], w = W[i], h = w[0]; let px = x * h, py = y * h, pz = z * h, nx = a * h, ny = b * h, nz = c * h;
      for (let k = 0; k < 3; k++) { const s = w[k + 1]; if (!s) continue; const m = L[k]; px += s * (m[0] * x + m[1] * y + m[2] * z + m[9]); py += s * (m[3] * x + m[4] * y + m[5] * z + m[10]); pz += s * (m[6] * x + m[7] * y + m[8] * z + m[11]); nx += s * (m[0] * a + m[1] * b + m[2] * c); ny += s * (m[3] * a + m[4] * b + m[5] * c); nz += s * (m[6] * a + m[7] * b + m[8] * c); }
      const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; P[j] = px; P[j + 1] = py; P[j + 2] = pz; N[j] = nx / l; N[j + 1] = ny / l; N[j + 2] = nz / l;
    }
    for (const q of [pos, nor]) { q.clearUpdateRanges(); q.addUpdateRange(first * 3, many * 3); q.needsUpdate = true; }
  };
}
