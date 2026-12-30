/* The basketball net, for the 14 Harrison 3D tab: a ball going through stretches it and flips it up, a ball on the rim shakes it, and it hangs still again a moment later. Only the picture moves.
   The net is part of the hoop's one mesh, so a hoop in use gets a copy of its shape, and its own back once the net is still. */
import * as THREE from 'three';
import { hoopNet } from './h3d-furniture.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), UP = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
const spring = (s, k, damp, dt) => { s.v += (-k * s.x - damp * s.v) * dt; s.x += s.v * dt; };

export function makeNets({ items, things }) {
  const nets = new Map();
  function open(id) {
    const t = things.get(id), m = t?.obj.children[0], o = items()[id]; if (!m?.geometry || !o) return null; const N = hoopNet(o), own = m.geometry, g = own.clone(), rest = own.attributes.position, l = [];
    for (let i = 0; i < rest.count; i++) { const x = rest.getX(i), y = N.y - rest.getY(i), z = rest.getZ(i) - N.z; if (y > 0.012 && y < N.long + 0.02 && Math.hypot(x, z) < N.R + 0.012) l.push([i, x, y, z]); }
    if (!l.length) { g.dispose(); return null; } m.geometry = g; const n = { id, m, own, g, N, l, balls: new Map(), sx: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, up: { x: 0, v: 0 }, wave: 0, t: 0 }; nets.set(id, n); return n;
  }
  function close(n) { if (n.m.geometry === n.g) n.m.geometry = n.own; n.g.dispose(); nets.delete(n.id); }
  /* Where somebody's ball is now, in the room. */
  function ball(id, who, at, r) {
    const t = things.get(id), o = items()[id]; if (!t || !o) return; const N = nets.get(id)?.N || hoopNet(o); p.copy(at).sub(t.obj.position).applyAxisAngle(UP, -t.obj.rotation.y); const x = p.x, y = N.y - p.y, z = p.z - N.z, far = Math.hypot(x, z); if (!nets.has(id) && (far > N.R + r + 0.05 || y < -0.3 || y > N.long + r)) return;
    const n = nets.get(id) || open(id); if (n) n.balls.set(who, { ...n.balls.get(who), x, y, z, r, far, now: true });
  }
  function step(dt) {
    dt = Math.min(dt, 0.05); for (const n of [...nets.values()]) {
      const t = things.get(n.id); if (!t || t.obj.children[0] !== n.m || n.m.geometry !== n.g) { close(n); continue; } const { N } = n, deep = N.long; n.t += dt; let pull = 0; const touching = [];
      for (const [who, b] of n.balls) {
        if (!b.now) { n.balls.delete(who); continue; } b.now = false; const was = b.was; b.was = { x: b.x, y: b.y, z: b.z }; if (b.far < N.R + b.r && b.y > -b.r && b.y < deep + b.r) touching.push(b); if (!was || Math.hypot(b.x - was.x, b.y - was.y, b.z - was.z) > 0.6) continue;
        const inside = b.far < N.R - 0.02, wx = clamp((b.x - was.x) / dt, -4, 4), wz = clamp((b.z - was.z) / dt, -4, 4); if (b.y <= 0 && Math.hypot(wx, wz) > 0.5) b.v = [wx, wz]; /* how it flew in */ const [vx, vz] = b.v || [wx, wz]; if (inside && b.y > 0 && b.y < deep) pull = Math.max(pull, Math.min(1, b.y / 0.15));
        if (was.y <= 0 && b.y > 0 && b.far < N.R + b.r + 0.03) { if (inside) { n.sx.v += vx * 0.26 + b.x * 3; n.sz.v += vz * 0.26 + b.z * 3; b.v = null; } else { const q = 0.9 / (b.far || 1); n.sx.v += b.x * q; n.sz.v += b.z * q; n.up.v += 0.5; n.wave = 0.5; n.t = 0; } } // through it, or off the rim
        if (inside && was.y <= deep && b.y > deep) { n.up.v += 2.8; n.wave = 1; n.t = 0; } // out at the bottom: it whips up
      }
      const sub = Math.ceil(dt / 0.012), h = dt / sub; for (let i = 0; i < sub; i++) { n.up.v += (-pull * 0.045 - n.up.x) * pull * 420 * h; spring(n.up, 190, 6.5, h); spring(n.sx, 95, 3.4, h); spring(n.sz, 95, 3.4, h); } n.wave *= Math.exp(-dt * 3); n.up.x = clamp(n.up.x, -0.08, 0.16); const bend = Math.hypot(n.sx.x, n.sz.x), cap = bend > 0.16 ? 0.16 / bend : 1;
      const quiet = !touching.length && n.wave < 0.02 && bend + Math.abs(n.up.x) < 0.002 && Math.abs(n.up.v) + Math.abs(n.sx.v) + Math.abs(n.sz.v) < 0.02; if (quiet) { close(n); continue; }
      const pos = n.g.attributes.position; for (const [i, x0, y0, z0] of n.l) {
        const s = clamp(y0 / deep, 0, 1), s2 = s * s, wave = n.wave * 0.035 * s * Math.sin(s * 7 - n.t * 22), wide = 1 + Math.max(0, n.up.x) * 2.6 * s2 + Math.min(0, n.up.x) * 1.5 * s * (1 - s) + wave * 3; let x = x0 * wide + n.sx.x * cap * s2 + wave * 0.4, z = z0 * wide + n.sz.x * cap * s2, y = y0 - n.up.x * s * (0.4 + 0.6 * s) * 1.5;
        for (const b of touching) { const dy = y - b.y, q = b.r * b.r - dy * dy; if (q <= 0) continue; const need = Math.sqrt(q) + 0.005, dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1e-4; if (d < need) { const k = Math.min(1, s * 6); x += ((dx / d) * need - dx) * k; z += ((dz / d) * need - dz) * k; } } // never through the ball
        pos.setXYZ(i, x, N.y - y, N.z + z);
      } pos.needsUpdate = true;
    } return nets.size > 0;
  }
  return { ball, step, now: () => [...nets.values()].map((n) => ({ id: n.id, up: n.up.x, x: n.sx.x, z: n.sz.x, low: Math.min(...n.l.map(([i]) => n.g.attributes.position.getY(i))) - n.N.y })) };
}
