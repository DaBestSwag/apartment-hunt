/* Lamps for the 14 Harrison 3D tab: which objects give light, how they look switched off, and the soft glow they cast.
   The glow is one small picture of the floor plan that every surface reads, so forty lamps cost the same as one. Walls block it. */
import * as THREE from 'three';
import { LED } from './h3d-furniture.js';

const WARM = '#ffc27a', S = 0.2, NX = 42, NZ = 134, X0 = -4.2, Z0 = -13.4, N = NX * NZ;
/* shape: [colour (0 = the object's own), strength, reach in metres] */
const KINDS = { lights: [0, 0.55, 2.3], sconce: [WARM, 0.8, 2.6], globe: ['#ffd694', 0.8, 2.6], lamp: [WARM, 1, 3.2], tablelamp: [WARM, 0.85, 2.6], desklamp: ['#ffe0a8', 0.75, 1.8], candles: ['#ff9f4a', 0.45, 1.2], neon: [0, 0.6, 1.9], partylight: ['party', 0.9, 3], softbox: ['#fff0d8', 1.1, 3.4], torch: ['#ff9a3c', 0.7, 2.3], ceillight: ['#ffe0b0', 1.25, 4], pendant: ['#ffd9a0', 1.1, 3.2], firepit: ['fire', 1, 4.6], hoop: ['led', 0.7, 2.6], tv: ['led', 0.6, 2.2] };
const PARTY = ['#ff3d6a', '#ffd23d', '#4dff7a', '#35c4ff', '#b45dff'].map((c) => new THREE.Color(c));
export const isLamp = (o) => !o.m && Object.hasOwn(KINDS, o.s);

/* A copy of the lamp with everything that glows gone dull. Glowing parts are the ones coloured brighter than white. */
export function unlit(g) {
  const out = g.clone(), a = out.attributes.color.array; for (let i = 0; i < a.length; i += 3) { const m = Math.max(a[i], a[i + 1], a[i + 2]); if (m <= 1.001) continue; const grey = (a[i] + a[i + 1] + a[i + 2]) / 3; for (let k = i; k < i + 3; k++) a[k] = ((a[k] * 0.35 + grey * 0.65) / m) * 0.42; }
  return out;
}

/* A copy of the lamp turned down: 0 to 1. */
export function dimmed(g, k) { const out = g.clone(), a = out.attributes.color.array; for (let i = 0; i < a.length; i += 3) if (Math.max(a[i], a[i + 1], a[i + 2]) > 1.001) for (let j = i; j < i + 3; j++) a[j] *= 0.38 + 0.62 * k; return out; }

/* A fire is brighter and has a direction: the map only says what it can reach (its alpha), the drawing does the rest from uFire: the two nearest fires, x y z and strength. */
export const L = { uLamp: { value: null }, uLampOn: { value: 0 }, uFire: { value: [new THREE.Vector4(), new THREE.Vector4()] } };

export function makeLamps(solids) {
  const thin = solids.filter((s) => s.y0 < 1 && s.y1 > 1), data = new Uint8Array(N * 4), tex = new THREE.DataTexture(data, NX, NZ), all = new Map(), col = new THREE.Color(); tex.magFilter = tex.minFilter = THREE.LinearFilter; L.uLamp.value = tex;
  function blocked(x, z, a, b) { // does a wall stand between the two spots?
    const dx = a - x, dz = b - z;
    for (const s of thin) { let t0 = 0, t1 = 1, ok = true; for (const [p, d, lo, hi] of [[x, dx, s.x0, s.x1], [z, dz, s.z0, s.z1]]) { if (Math.abs(d) < 1e-9) { if (p < lo || p > hi) { ok = false; break; } continue; } const u = (lo - p) / d, v = (hi - p) / d; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 >= t1) { ok = false; break; } } if (ok) return true; }
    return false;
  }
  function cast(o) { // [cell, red, green, blue, ...] for one lamp
    const [tint, k, R] = KINDS[o.s], a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), W = o.w * 0.0254, fz = o.d * 0.0254 * 0.3, n = o.s === 'lights' ? Math.max(1, Math.min(10, Math.round(W / 1.3))) : 1, sum = new Map(); col.set(tint === 'led' ? o.jc || LED : tint && tint !== 'party' && tint !== 'fire' ? tint : o.c);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? -W / 2 + (W * (i + 0.5)) / n : 0, x = o.x + u * c + fz * s, z = o.z - u * s + fz * c;
      for (let j = Math.max(0, Math.floor((z - R - Z0) / S)); j < Math.min(NZ, (z + R - Z0) / S); j++) for (let h = Math.max(0, Math.floor((x - R - X0) / S)); h < Math.min(NX, (x + R - X0) / S); h++) {
        const px = X0 + (h + 0.5) * S, pz = Z0 + (j + 0.5) * S, q = 1 - ((px - x) ** 2 + (pz - z) ** 2) / (R * R); if (q <= 0 || blocked(x, z, px, pz)) continue;
        if (tint === 'party') { const w = ((Math.atan2(pz - z, px - x) + Math.PI) / (2 * Math.PI)) * 5, b = Math.floor(w) % 5; col.copy(PARTY[b]).lerp(PARTY[(b + 1) % 5], w - Math.floor(w)); }
        const id = j * NX + h, v = sum.get(id) || [0, 0, 0], g = k * q * q; v[0] += col.r * g; v[1] += col.g * g; v[2] += col.b * g; sum.set(id, v);
      }
    }
    return Float32Array.from([...sum].flatMap(([id, v]) => [id, ...v]));
  }
  /* Call once a frame with the lamps there are: [id, object, how bright from 0 (off) to 1]. Lamps ease on and off. True while something is still easing. */
  function step(list, dt, jump) {
    let dirty = false, busy = false; const seen = new Set();
    const ease = (l, to) => { if (l.v === to) return; const d = jump ? 1 : dt * 4; l.v = to > l.v ? Math.min(to, l.v + d) : Math.max(to, l.v - d); dirty = true; if (l.v !== to) busy = true; };
    for (const [id, o, on] of list) {
      seen.add(id); let l = all.get(id); if (!l) { if (!on) continue; all.set(id, (l = { v: 0, key: '' })); }
      const key = [o.s, o.x.toFixed(2), o.z.toFixed(2), Math.round(o.r), o.w, o.d, o.c, o.jc].join(); if (on && l.key !== key) { l.key = key; l.f = cast(o); l.fire = KINDS[o.s][0] === 'fire'; dirty = true; } ease(l, +on);
    }
    for (const [id, l] of all) { if (!seen.has(id)) ease(l, 0); if (!l.v) all.delete(id); }
    if (dirty) {
      const sum = new Float32Array(N * 3), reach = new Float32Array(N); for (const { v, f, fire } of all.values()) if (fire) for (let i = 0; i < f.length; i += 4) reach[f[i]] = Math.max(reach[f[i]], v); else for (let i = 0; i < f.length; i += 4) { const k = f[i] * 3; sum[k] += f[i + 1] * v; sum[k + 1] += f[i + 2] * v; sum[k + 2] += f[i + 3] * v; }
      for (let k = 0; k < N; k++) { for (let i = 0; i < 3; i++) data[k * 4 + i] = 255 * (1 - Math.exp(-sum[k * 3 + i])); data[k * 4 + 3] = 255 * reach[k]; } tex.needsUpdate = true;
    }
    return busy;
  }
  return { step, blocked, at: (x, z) => [...data.subarray((Math.floor((z - Z0) / S) * NX + Math.floor((x - X0) / S)) * 4)].slice(0, 3), get count() { return all.size; } };
}
