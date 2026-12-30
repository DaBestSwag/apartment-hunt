/* The basketball net, for the 14 Harrison 3D tab: a ball going through stretches it and flips it up, a ball on the rim shakes it, and it hangs still again a moment later. Only the picture moves.
   The net is part of the hoop's one mesh. A hoop in use gets a shape of its own that shares everything with the still one except where the points are; that is made once for each hoop, and only the net's part of it is sent again for each picture. */
import * as THREE from 'three';
import { hoopNet } from './h3d-furniture.js';

const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), UP = new THREE.Vector3(0, 1, 0), p = new THREE.Vector3();
const spring = (s, k, damp, dt) => { s.v += (-k * s.x - damp * s.v) * dt; s.x += s.v * dt; };

export function makeNets({ items, things }) {
  const nets = new Map(), kept = new Map(); // moving right now; the moving shape of each hoop that was ever played on
  function forget(id) { const k = kept.get(id); if (!k) return; kept.delete(id); for (const n of Object.keys(k.g.attributes)) if (n !== 'position') k.g.deleteAttribute(n); k.g.index = null; /* these belong to the still one */ k.g.dispose(); }
  function shape(id, own, o) {
    const k = kept.get(id); if (k?.own === own) return k; forget(id); const N = hoopNet(o), rest = own.attributes.position, l = [], at = [], same = new Map(); let first = Infinity, last = -1; // at: which point of the shape, and which spot it is at. Every string has the same spot many times over: each is worked out once
    for (let i = 0; i < rest.count; i++) { const x = rest.getX(i), y = N.y - rest.getY(i), z = rest.getZ(i) - N.z; if (y > 0.012 && y < N.long + 0.02 && Math.hypot(x, z) < N.R + 0.012) { const k = [x, y, z].join(); if (!same.has(k)) { same.set(k, same.size); l.push(x, y, z); } at.push(i, same.get(k)); first = Math.min(first, i); last = i; } }
    if (!at.length) return null; const g = new THREE.BufferGeometry(); for (const [n, a] of Object.entries(own.attributes)) g.setAttribute(n, n === 'position' ? a.clone() : a); g.index = own.index; g.boundingSphere = own.boundingSphere?.clone() ?? null; g.boundingBox = own.boundingBox?.clone() ?? null; g.attributes.position.setUsage(THREE.DynamicDrawUsage);
    const q = { own, g, N, at: Uint32Array.from(at), l: Float64Array.from(l), to: new Float32Array(l.length), first, many: last + 1 - first }; for (const k of [...kept.keys()]) if (!things.has(k)) forget(k); kept.set(id, q); return q;
  }
  function open(id) {
    const t = things.get(id), m = t?.obj.children[0], o = items()[id]; if (!m?.geometry || !o) return null; const own = m.geometry, q = shape(id, own, o); if (!q) return null;
    m.geometry = q.g; const n = { ...q, id, m, balls: new Map(), sx: { x: 0, v: 0 }, sz: { x: 0, v: 0 }, up: { x: 0, v: 0 }, wave: 0, t: 0 }; nets.set(id, n); return n;
  }
  function close(n) { if (n.m.geometry === n.g) n.m.geometry = n.own; nets.delete(n.id); }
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
      const { l, to, at } = n, hits = touching.length, ux = n.up.x, wide1 = Math.max(0, ux) * 2.6, wide2 = Math.min(0, ux) * 1.5, gx = n.sx.x * cap, gz = n.sz.x * cap;
      for (let i = 0; i < l.length; i += 3) {
        const x0 = l[i], y0 = l[i + 1], z0 = l[i + 2], s = clamp(y0 / deep, 0, 1), s2 = s * s, wave = n.wave * 0.035 * s * Math.sin(s * 7 - n.t * 22), wide = 1 + wide1 * s2 + wide2 * s * (1 - s) + wave * 3, y = y0 - ux * s * (0.4 + 0.6 * s) * 1.5; let x = x0 * wide + gx * s2 + wave * 0.4, z = z0 * wide + gz * s2;
        for (let j = 0; j < hits; j++) { const b = touching[j], dy = y - b.y, q = b.r * b.r - dy * dy; if (q <= 0) continue; const need = Math.sqrt(q) + 0.005, dx = x - b.x, dz = z - b.z, d = Math.sqrt(dx * dx + dz * dz) || 1e-4; if (d < need) { const k = Math.min(1, s * 6); x += ((dx / d) * need - dx) * k; z += ((dz / d) * need - dz) * k; } } // never through the ball
        to[i] = x; to[i + 1] = N.y - y; to[i + 2] = N.z + z;
      }
      const pos = n.g.attributes.position, a = pos.array; for (let i = 0; i < at.length; i += 2) { const j = at[i] * 3, k = at[i + 1] * 3; a[j] = to[k]; a[j + 1] = to[k + 1]; a[j + 2] = to[k + 2]; }
      pos.clearUpdateRanges(); pos.addUpdateRange(n.first * 3, n.many * 3); pos.needsUpdate = true;
    } return nets.size > 0;
  }
  return { ball, step, now: () => [...nets.values()].map((n) => ({ id: n.id, up: n.up.x, x: n.sx.x, z: n.sz.x, low: n.to.reduce((m, v, i) => (i % 3 === 1 ? Math.min(m, v) : m), 9) - n.N.y })) };
}
