/* A game of pool on the multi game table, for the 14 Harrison 3D tab: the balls, and which shot to take from where. Nothing here is saved.
   Everything is measured from the middle of the table, in metres: x along it, z across it. h3d-doing.js moves the people. */
import * as THREE from 'three';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.random() * (b - a), near = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k)), len = Math.hypot, SLOW = 0.32, DRAG = 0.45;
export const SIDE = 0.2, GRIP = 0.6, REACH = 0.66; // how close someone stands to the table, from one hand to the other on the cue, and how far ahead the front hand gets

export function poolGame(P, make) { // P: poolPlan(o); make(n): a ball to look at
  const balls = P.rack.map((q, n) => ({ n, x: q.x, z: q.z, vx: 0, vz: 0, in: 0, k: 1, m: make(n) })), cue = balls[0], axis = new THREE.Vector3(), spin = new THREE.Quaternion(), G = { P, balls, cue, turn: null, fresh: true, rest: 0, potted: 0, shots: 0, total: 0, foul: false, again: 0 };
  const show = (b) => { const sink = b.in ? Math.min(1, b.in / 0.2) : 0; b.m.position.set(b.x, P.y + P.r - sink * 0.05, b.z); b.m.visible = b.k * (1 - sink) > 0.02; b.m.scale.setScalar(Math.max(1e-3, b.k * (1 - sink))); }; balls.forEach(show);
  const taken = (x, z, me) => balls.some((b) => b !== me && !b.in && len(b.x - x, b.z - z) < P.r * 2.1), left = () => balls.filter((b) => b.n && !b.in);
  const rack = () => { for (const b of balls) { Object.assign(b, { x: P.rack[b.n].x, z: P.rack[b.n].z, vx: 0, vz: 0, in: 0, k: 0 }); b.m.quaternion.identity(); } G.fresh = true; };
  function roll(h) {
    for (const b of balls) {
      if (b.in) continue; const v = len(b.vx, b.vz); if (!v) continue; const dx = b.vx * h, dz = b.vz * h; b.x += dx; b.z += dz; b.m.quaternion.premultiply(spin.setFromAxisAngle(axis.set(b.vz / v, 0, -b.vx / v), (v * h) / P.r));
      const w = Math.max(0, v - (SLOW + DRAG * v) * h) / v; b.vx *= w; b.vz *= w; if (v < 0.012) b.vx = b.vz = 0;
      const k = P.pockets.find((q) => len(q.x - b.x, q.z - b.z) < q.r); if (k) { b.in = 1e-3; b.x = k.x; b.z = k.z; b.vx = b.vz = 0; if (b.n) { G.potted++; G.total++; } else G.foul = true; continue; }
      if (Math.abs(b.x) > P.X - P.r) { b.x = Math.sign(b.x) * (P.X - P.r); b.vx *= -0.78; } if (Math.abs(b.z) > P.Z - P.r) { b.z = Math.sign(b.z) * (P.Z - P.r); b.vz *= -0.78; }
    }
    for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) { const a = balls[i], b = balls[j]; if (a.in || b.in) continue; let nx = b.x - a.x, nz = b.z - a.z; const d = len(nx, nz); if (d >= P.r * 2 || !d) continue; nx /= d; nz /= d; const o = (P.r * 2 - d) / 2; a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o; const s = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (s <= 0) continue; const q = s * 0.97; a.vx -= q * nx; a.vz -= q * nz; b.vx += q * nx; b.vz += q * nz; }
  }
  G.strike = (s) => { const a = Math.atan2(s.x, s.z) + s.off; cue.vx = Math.sin(a) * s.v; cue.vz = Math.cos(a) * s.v; G.fresh = false; G.rest = 0; G.potted = 0; G.foul = false; G.shots++; G.shot = true; };
  G.moving = () => balls.some((b) => b.vx || b.vz);
  G.step = (dt, players) => {
    dt = Math.min(dt, 0.05); const on = players.length > 0; if (!on) { G.turn = null; for (const b of balls) { const q = P.rack[b.n]; if (b.in) { b.in = 0; b.k = 0; b.x = q.x; b.z = q.z; } b.vx = b.vz = 0; b.x = near(b.x, q.x, 9, dt); b.z = near(b.z, q.z, 9, dt); b.k = near(b.k, 1, 9, dt); show(b); } return; } // everyone left: back in the triangle
    const n = Math.max(1, Math.ceil((Math.max(...balls.map((b) => len(b.vx, b.vz))) * dt) / (P.r * 0.4))); for (let i = 0; i < n; i++) roll(dt / n);
    for (const b of balls) { if (b.in) b.in += dt; else b.k = near(b.k, G.again ? 0 : 1, 9, dt); }
    G.rest = G.moving() ? 0 : G.rest + dt; if (G.again) { G.again -= dt; if (G.again <= 0) { G.again = 0; rack(); G.rest = 0; } }
    if (!players.includes(G.turn)) { G.turn = players[0]; G.shot = false; }
    if (G.shot && G.rest > 0.35) { G.shot = false; if (!G.potted || G.foul) G.turn = players[(players.indexOf(G.turn) + 1) % players.length]; if (!left().length) G.again = 0.6; }
    if (!G.shot && !G.again && !G.moving() && !left().length) G.again = 0.6; /* the last ball went in as somebody left */
    if (cue.in > 0.4 && G.rest > 0.3) { let x = -P.X * 0.5, z = 0; for (let i = 0; i < 40 && taken(x, z, cue); i++) { x = rnd(-0.85, 0.2) * P.X; z = rnd(-0.8, 0.8) * P.Z; } Object.assign(cue, { x, z, in: 0, k: 0 }); G.rest = 0; } // it went down a pocket: back on the table
    balls.forEach(show);
  };
  G.ready = () => !G.shot && !G.again && !cue.in && G.rest > 0.25;

  const clear = (ax, az, bx, bz, skip) => { const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1e-9; return !balls.some((b) => { if (b.in || skip.includes(b)) return false; const u = clamp(((b.x - ax) * dx + (b.z - az) * dz) / l2, 0, 1); return len(b.x - ax - dx * u, b.z - az - dz * u) < P.r * 2; }); };
  /* Where the body goes for a shot: beside the line, far enough back to be off the table. side: which way the hand at the back of the cue is. */
  function stance(x, z, side) { const at = (L) => [cue.x - x * L - side * z * 0.14, cue.z - z * L + side * x * 0.14], off = ([a, b]) => Math.max(Math.abs(a) - P.w / 2, Math.abs(b) - P.b / 2) >= SIDE; let L = 0.6; while (L < 2 && !off(at(L))) L += 0.03; const [a, b] = at(L); return { L, p: { x: a, z: b } }; }
  /* The best shot this person can walk to. way(p) gives the way there ({ d, l }), or nothing. */
  G.pick = (side, way, me) => {
    const l = [], goal = left(), add = (x, z, cost, v) => { const d = len(x, z); if (d) l.push({ x: x / d, z: z / d, cost, v }); };
    if (G.fresh) add(goal[0].x - cue.x, goal[0].z - cue.z + rnd(-0.012, 0.012), 0, 3.4); else for (const t of goal) {
      for (const k of P.pockets) { const d2 = len(k.x - t.x, k.z - t.z) || 1e-6, ux = (k.x - t.x) / d2, uz = (k.z - t.z) / d2, gx = t.x - ux * P.r * 2, gz = t.z - uz * P.r * 2, d1 = len(gx - cue.x, gz - cue.z), cut = ((gx - cue.x) * ux + (gz - cue.z) * uz) / (d1 || 1e-6); if (cut < 0.4 || (!k.x && Math.abs(uz) < 0.5) || Math.abs(gx) > P.X - P.r * 0.9 || Math.abs(gz) > P.Z - P.r * 0.9 || !clear(cue.x, cue.z, gx, gz, [cue, t]) || !clear(t.x, t.z, k.x, k.z, [cue, t])) continue; add(gx - cue.x, gz - cue.z, d1 + d2 * 1.2 + (1 - cut) * 2, clamp(0.75 + d1 * 0.8 + (d2 * 1.1) / cut, 0.9, 2.3)); }
      if (clear(cue.x, cue.z, t.x, t.z, [cue, t])) add(t.x - cue.x, t.z - cue.z, 4 + len(t.x - cue.x, t.z - cue.z), 1.5);
    }
    if (!l.length) { const t = goal[0]; add(t.x - cue.x, t.z - cue.z, 9, 1.6); }
    let best = null; for (const s of l) { const q = stance(s.x, s.z, side), far = Math.max(0, q.L - REACH - 0.4); if (best && s.cost + far * 8 >= best.total) continue; const w = way(q.p); if (!w) continue; const total = s.cost + far * 8 + w.d * 0.25; if (!best || total < best.total) best = { ...s, ...q, l: w.l, total }; }
    if (!best) { const to = (s) => s.x * (cue.x - me.x) + s.z * (cue.z - me.z), s = l.sort((a, b) => to(b) - to(a))[0]; best = { ...s, p: me, L: Math.max(0.6, to(s)), l: [], total: 99 }; } // boxed in: from where they are
    const ahead = Math.min(REACH, best.L - 0.17), toRail = Math.min(best.x ? (P.X + Math.sign(best.x) * cue.x) / Math.abs(best.x) : 9, best.z ? (P.Z + Math.sign(best.z) * cue.z) / Math.abs(best.z) : 9); // up over the rail when the ball lies against it
    return { ...best, b: best.L - ahead, up: clamp((P.rh + 0.014 - P.r) / Math.max(0.02, toRail - P.r), 0.08, 0.42), off: (Math.random() + Math.random() - 1) * (G.fresh ? 0.004 : 0.013), c: { x: cue.x, z: cue.z } };
  };
  /* All the way round the table, a step away from it: how to walk from a to b. free(p): can somebody stand there? */
  const N = 40, M = 0.33, ring = Array.from({ length: N }, (_, i) => { const a = (i / N) * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), k = (v, h) => Math.sign(v) * Math.min(1, Math.abs(v) * 1.35) * h; return { x: k(c, P.w / 2 + M), z: k(s, P.b / 2 + M) }; });
  const closest = (p, ok) => ring.reduce((m, q, i) => (ok[i] && (m < 0 || len(q.x - p.x, q.z - p.z) < len(ring[m].x - p.x, ring[m].z - p.z)) ? i : m), -1), over = (a, b) => { for (let i = 0; i <= 12; i++) { const x = a.x + ((b.x - a.x) * i) / 12, z = a.z + ((b.z - a.z) * i) / 12; if (Math.abs(x) < P.w / 2 + SIDE - 0.03 && Math.abs(z) < P.b / 2 + SIDE - 0.03) return true; } return false; };
  G.ways = (a, free) => { const ok = ring.map(free), i = closest(a, ok), long = (l) => l.reduce((n, p, j) => n + len(p.x - (l[j - 1] || a).x, p.z - (l[j - 1] || a).z), 0);
    return (b) => { if (!free(b)) return null; if (len(a.x - b.x, a.z - b.z) < 0.9 && !over(a, b)) return { d: len(a.x - b.x, a.z - b.z), l: [b] }; const j = closest(b, ok); if (i < 0 || j < 0) return null; let best = null; for (const s of [1, -1]) { const l = [ring[i]]; let k = i, good = true; while (k !== j && good) { k = (k + s + N) % N; good = ok[k]; l.push(ring[k]); } if (!good) continue; while (l.length > 1 && !over(a, l[1])) l.shift(); l.push(b); while (l.length > 2 && !over(l[l.length - 3], b)) l.splice(-2, 1); const d = long(l); if (!best || d < best.d) best = { d, l }; } return best; }; };
  return G;
}
