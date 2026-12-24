/* How people dance, for the 14 Harrison 3D tab: ten dances, each a pose for a moment in the music, and legs that bend at the knee to follow it.
   Only the picture moves: the person stays where they were put. */
import * as THREE from 'three';

const PI = Math.PI, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), sin = (b) => Math.sin(b * PI), hop = (b) => Math.abs(Math.sin(b * PI)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, up = (v) => Math.max(0, v);
const swing = (b) => { const n = Math.floor(b), u = ease((b - n) * 1.8); return n % 2 ? 1 - 2 * u : 2 * u - 1; }; // -1 to 1 and back, a snap on every beat

/* b: beats so far. Everything is in parts of the person's height.
   off: the hips; ry: hips turned while the feet stay; spin: the whole body turned; bend, twist, tip: the upper body forward, round and sideways;
   feet: [left, right] moved [x, y, z]; hands: [left, right] from the shoulder, x outward. */
const MOVES = [
  ['Two-step', (b) => { const s = swing(b / 2), a = b % 2; return { off: [0.05 * s, -0.018 - 0.014 * hop(b), 0], tip: -0.07 * s, twist: 0.12 * s, feet: [[-0.03 + 0.05 * up(s), 0.035 * up(sin(a)) * up(s), 0], [0.03 - 0.05 * up(-s), 0.035 * up(sin(a)) * up(-s), 0]], hands: [[0.03, -0.13, 0.13 + 0.05 * s], [0.03, -0.13, 0.13 - 0.05 * s]] }; }],
  ['Fist pump', (b) => ({ off: [0, -0.012 - 0.026 * hop(b), 0], bend: 0.05 + 0.05 * hop(b), twist: 0.18, feet: [[-0.035, 0, 0.03], [0.035, 0, -0.03]], hands: [[0.07, -0.2, 0.08], [0.04, 0.13 + 0.12 * hop(b + 0.5), 0.09]] })],
  ['Twist', (b) => { const s = sin(b); return { off: [0.012 * s, -0.05 - 0.016 * sin(b / 4), 0], ry: 0.55 * s, twist: -0.85 * s, bend: 0.1, feet: [[-0.03, 0, 0], [0.03, 0, 0]], turn: 0.4 * s, hands: [[0.05, -0.12, 0.15 + 0.06 * s], [0.05, -0.12, 0.15 - 0.06 * s]] }; }],
  ['Disco', (b) => { const s = swing(b), u = (s + 1) / 2; return { off: [-0.035 * s, -0.016 - 0.012 * hop(b), 0], tip: 0.1 * s, twist: 0.25 * s, feet: [[-0.05, 0, 0], [0.06, 0, 0.02]], hands: [[0.09, -0.2, 0.03], [-0.1 + 0.26 * u, -0.17 + 0.4 * u, 0.14 - 0.05 * u]] }; }],
  ['Floss', (b) => { const s = swing(b), n = Math.floor(b) % 4 < 2 ? 1 : -1, z = 0.13 * n * (1 - s * s * 0.3); return { off: [-0.045 * s, -0.022 - 0.008 * hop(b), 0], tip: 0.06 * s, feet: [[-0.03, 0, 0], [0.03, 0, 0]], hands: [[-0.15 * s, -0.23, z], [0.15 * s, -0.23, -z * 0.8 + 0.03]] }; }],
  ['Robot', (b) => { const n = Math.floor(b), u = ease((b - n) * 3.4), K = [[0.02, -0.12, 0.17, 0.1, -0.14, 0.13, 0], [0.13, 0.1, 0.12, 0.1, -0.14, 0.13, 0.4], [0.13, 0.1, 0.12, 0.13, 0.1, 0.12, 0], [0.02, -0.12, 0.17, 0.13, 0.1, 0.12, -0.4], [0.16, -0.02, 0.1, 0.16, -0.02, 0.1, -0.4], [0.02, -0.12, 0.17, 0.02, -0.12, 0.17, 0.2]], p = K[n % 6], q = K[(n + 1) % 6], k = p.map((v, i) => v + (q[i] - v) * u); return { off: [0, -0.014, 0], twist: k[6], ry: k[6] * 0.25, bend: 0.03, feet: [[-0.02, 0, 0], [0.02, 0, 0]], hands: [k.slice(0, 3), k.slice(3, 6)] }; }],
  ['Running man', (b) => { const leg = (u) => { u = ((u % 2) + 2) % 2; return u < 1 ? [0, 0, 0.09 - 0.18 * u] : [0, 0.13 * Math.sin((u - 1) * PI), -0.09 + 0.18 * ease(u - 1)]; }, s = sin(b + 0.5); return { off: [0, -0.02 - 0.02 * hop(b), 0], bend: 0.1, twist: 0.14 * s, feet: [leg(b), leg(b + 1)], hands: [[0.02, -0.11 + 0.05 * s, 0.13 + 0.07 * s], [0.02, -0.11 - 0.05 * s, 0.13 - 0.07 * s]] }; }],
  ['Spin', (b) => { const n = b % 8, s = swing(b / 2), g = ease((n - 5.8) / 1.9), t = up(Math.sin(PI * clamp((n - 5.6) / 2.3, 0, 1))), mix = (p, q) => p.map((v, i) => v + (q[i] - v) * t); return { off: [0.04 * s * (1 - t), -0.02 - 0.014 * hop(b) * (1 - t), 0], spin: 2 * PI * g, tip: -0.06 * s * (1 - t), feet: [[0.02 * t, 0.03 * up(s) * hop(b) * (1 - t), 0], [-0.02 * t, 0.03 * up(-s) * hop(b) * (1 - t), 0]], hands: [mix([0.08, -0.1, 0.14], [-0.08, -0.1, 0.13]), mix([0.08, -0.1 + 0.03 * s, 0.14], [-0.08, -0.07, 0.15])] }; }],
  ['Hands up', (b) => { const s = sin(b / 2); return { off: [0.04 * s, -0.012 - 0.018 * hop(b), 0], tip: -0.12 * s, feet: [[-0.04, 0, 0], [0.04, 0, 0]], hands: [[0.03 - 0.09 * s, 0.25, 0.05], [0.03 + 0.09 * s, 0.25, 0.05]] }; }],
  ['Kicks', (b) => { const n = Math.floor(b / 2) % 2, u = (b / 2) % 1, k = Math.sin(u * PI) ** 2, foot = [0, 0.1 * k, 0.24 * k], s = n ? -1 : 1; return { off: [0.03 * s * -1, -0.014 - 0.014 * hop(b), -0.02 * k], bend: -0.05 * k, twist: -0.25 * s * k, feet: [n ? [0, 0, 0] : foot, n ? foot : [0, 0, 0]].map((f, i) => [f[0] + (i ? 0.01 : -0.01), f[1], f[2]]), hands: [[0.09, -0.12, 0.1 + 0.1 * k * (n ? 1 : -1)], [0.09, -0.12, 0.1 + 0.1 * k * (n ? -1 : 1)]] }; }],
];
export const DANCES = MOVES.map((m) => m[0]);
export const danceAt = (style, b) => ({ off: [0, 0, 0], ry: 0, spin: 0, turn: 0, bend: 0, twist: 0, tip: 0, ...MOVES[(style - 1) % MOVES.length][1](b) });

/* Legs in one piece that bend: every point follows the thigh, the shin or the foot, with a soft change at the knee and the ankle. */
export function bendyLegs(geometry, S, hipY) {
  const pos = geometry.attributes.position, nor = geometry.attributes.normal, rest = pos.array.slice(), restN = nor.array.slice(), n = pos.count, foot = 0.05 * S, top = hipY - 0.015 * S, knee = foot + (top - foot) * 0.5, l1 = top - knee, l2 = knee - foot; let a = 0, m = 0;
  for (let i = 0; i < n; i++) if (Math.abs(rest[i * 3 + 1] - knee) < 0.12 * S) { a += Math.abs(rest[i * 3]); m++; } a = m ? a / m : 0.05 * S;
  const step = (y, at, r) => ease((y - at + r) / (2 * r)), W = Array.from({ length: n }, (_, i) => { const y = rest[i * 3 + 1], hip = step(y, top - 0.01 * S, 0.045 * S), th = step(y, knee, 0.045 * S), sh = step(y, foot, 0.022 * S); return [hip, (1 - hip) * th, (1 - th) * sh, (1 - th) * (1 - sh)]; });
  const down = V(0, -1, 0), v = V(), u = V(), p = V(), q = V(), Y = V(0, 1, 0);
  return (feet, yaw) => { // feet: where each ankle goes, as the body sees it; yaw: which way the feet point
    const legs = [0, 1].map((i) => {
      const x = (i ? 1 : -1) * a, A = V(x, top, 0), F = feet[i].clone().add(V(x, foot, 0)), d = F.clone().sub(A), l = clamp(d.length(), 0.3 * (l1 + l2), (l1 + l2) * 0.9995); d.normalize(); const pole = V((i ? 1 : -1) * 0.2, 0, 1).applyAxisAngle(Y, yaw * 0.6); pole.addScaledVector(d, -pole.dot(d)).normalize();
      const c = (l * l + l1 * l1 - l2 * l2) / (2 * l), K = A.clone().addScaledVector(d, c).addScaledVector(pole, Math.sqrt(Math.max(0, l1 * l1 - c * c))), E = A.clone().addScaledVector(d, l); // out of reach: the foot comes along
      return { A, K, E, x, Q1: new THREE.Quaternion().setFromUnitVectors(down, K.clone().sub(A).normalize()), Q2: new THREE.Quaternion().setFromUnitVectors(down, E.clone().sub(K).normalize()), Q3: new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), clamp(feet[i].y / S, 0, 0.12) * 4)) };
    });
    for (let i = 0; i < n; i++) {
      const j = i * 3, x = rest[j], y = rest[j + 1], z = rest[j + 2], L = legs[x < 0 ? 0 : 1], w = W[i]; p.set(0, 0, 0); u.set(0, 0, 0); q.fromArray(restN, j);
      if (w[0]) { p.addScaledVector(v.set(x, y, z), w[0]); u.addScaledVector(q, w[0]); }
      if (w[1]) { p.addScaledVector(v.set(x - L.x, y - top, z).applyQuaternion(L.Q1).add(L.A), w[1]); u.addScaledVector(v.copy(q).applyQuaternion(L.Q1), w[1]); }
      if (w[2]) { p.addScaledVector(v.set(x - L.x, y - knee, z).applyQuaternion(L.Q2).add(L.K), w[2]); u.addScaledVector(v.copy(q).applyQuaternion(L.Q2), w[2]); }
      if (w[3]) { p.addScaledVector(v.set(x - L.x, y - foot, z).applyQuaternion(L.Q3).add(L.E), w[3]); u.addScaledVector(v.copy(q).applyQuaternion(L.Q3), w[3]); }
      p.toArray(pos.array, j); u.normalize().toArray(nor.array, j);
    }
    pos.needsUpdate = nor.needsUpdate = true;
  };
}
