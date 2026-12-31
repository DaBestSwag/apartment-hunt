/* Lamps for the 14 Harrison 3D tab: which objects give light, how they look switched off, and the soft glow they cast.
   The glow is one small picture of the floor plan that every surface reads, so forty lamps cost the same as one. Walls block it. */
import * as THREE from 'three';
import { ledFor } from './h3d-furniture.js';

const WARM = '#ffc27a', S = 0.1;
/* shape: [colour (0 = the object's own), strength, reach in metres] */
const KINDS = { lights: [0, 0.55, 2.3], sconce: [WARM, 0.8, 2.6], globe: ['#ffd694', 0.8, 2.6], lamp: [WARM, 1, 3.2], tablelamp: [WARM, 0.85, 2.6], desklamp: ['#ffe0a8', 0.75, 1.8], candles: ['#ff9f4a', 0.45, 1.2], neon: [0, 0.6, 1.9], partylight: ['party', 0.9, 3], softbox: ['#fff0d8', 1.1, 3.4], torch: ['#ff9a3c', 0.7, 2.3], ceillight: ['#ffe0b0', 1.25, 4], pendant: ['#ffd9a0', 1.1, 3.2], firepit: ['fire', 1, 4.6], hoop: ['led', 0.7, 2.6], tv: ['led', 0.6, 2.2], watertube: ['led', 0.45, 2.6], rippler: ['led', 0, 0.1] }; // the ripple projector lights its picture and nothing else (h3d-ripple.js)
const PARTY = ['#ff3d6a', '#ffd23d', '#4dff7a', '#35c4ff', '#b45dff'].map((c) => new THREE.Color(c));
/* A colored LED uses one of its four small chips, so a pure color is about a quarter as bright as white. */
export const oneColor = (c) => { const m = Math.max(c.r, c.g, c.b, 1e-6); return 1 - 0.75 * THREE.MathUtils.smoothstep(1 - Math.min(c.r, c.g, c.b) / m, 0.7, 0.97); };
export const isLamp = (o) => !o.m && Object.hasOwn(KINDS, o.s);

/* A copy of the lamp with everything that glows gone dull. Glowing parts are the ones coloured brighter than white. */
export function unlit(g) {
  const out = g.clone(), a = out.attributes.color.array; for (let i = 0; i < a.length; i += 3) { const m = Math.max(a[i], a[i + 1], a[i + 2]); if (m <= 1.001) continue; const grey = (a[i] + a[i + 1] + a[i + 2]) / 3; for (let k = i; k < i + 3; k++) a[k] = ((a[k] * 0.35 + grey * 0.65) / m) * 0.42; }
  return out;
}

/* A copy of the lamp turned down: 0 to 1. */
export function dimmed(g, k) { const out = g.clone(), a = out.attributes.color.array; for (let i = 0; i < a.length; i += 3) if (Math.max(a[i], a[i + 1], a[i + 2]) > 1.001) for (let j = i; j < i + 3; j++) a[j] *= 0.38 + 0.62 * k; return out; }

/* A fire is brighter and has a direction: the map only says what it can reach (its alpha), the drawing does the rest from uFire: the two nearest fires, x y z and strength. */
export const L = { uLamp: { value: null }, uLampBox: { value: new THREE.Vector4() }, uLampOn: { value: 0 }, uFire: { value: [new THREE.Vector4(), new THREE.Vector4()] } };

/* The light strip round a hoop's backboard shines by itself: one flat picture just in front of it, with the strip bright and a soft glow round it. Strongest when it is dark. */
export function stripGlow(o) {
  const I = 0.0254, w = o.w * I, h = o.h * I, lb = h * 0.8 - 0.12, bh = h - lb, R = 0.3, geo = new THREE.PlaneGeometry(w + 2 * R, bh + 2 * R).translate(0, lb + bh / 2, o.d * I * 0.02 + 0.034);
  const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { on: L.uLampOn, k: { value: o.br ? 0.38 + (0.62 * o.br) / 100 : 1 }, c: { value: new THREE.Color(ledFor(o)) }, half2: { value: new THREE.Vector2(w / 2 - 0.012, bh / 2 - 0.012) }, mid: { value: lb + bh / 2 } },
    vertexShader: 'uniform float mid; varying vec2 v; void main() { v = position.xy - vec2(0.0, mid); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float on; uniform float k; uniform vec3 c; uniform vec2 half2; varying vec2 v; void main() { vec2 q = abs(v) - half2; float d = abs(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0)), f = max(0.0, 1.0 - d / 0.28), core = 1.0 - smoothstep(0.006, 0.014, d); vec3 l = c * (0.4 * exp(-d * 22.0) + 0.2 * f * f) * f + (c + 0.08) * core; gl_FragColor = vec4(l * k * (0.06 + 1.4 * on * on), 1.0); \n#include <colorspace_fragment>\n }' }));
  m.raycast = () => {}; m.renderOrder = 5; return m;
}

/* area: the part of the floor the map covers [x0, z0, x1, z1]; 14 Harrison's unless the place says otherwise */
export function makeLamps(solids, [X0, Z0, X1, Z1] = [-4.2, -13.4, 4.2, 13.4]) {
  const NX = Math.ceil((X1 - X0) / S - 1e-6), NZ = Math.ceil((Z1 - Z0) / S - 1e-6), N = NX * NZ, box = new THREE.Vector4(X0, Z0, NX * S, NZ * S);
  const thin = solids.filter((s) => s.y0 < 1 && s.y1 > 1), data = new Uint8Array(N * 4), tex = new THREE.DataTexture(data, NX, NZ), all = new Map(), col = new THREE.Color(); tex.magFilter = tex.minFilter = THREE.LinearFilter;
  function blocked(x, z, a, b, among = thin) { // does a wall stand between the two spots?
    const dx = a - x, dz = b - z, sx = Math.abs(dx) < 1e-9, sz = Math.abs(dz) < 1e-9; // runs thousands of times for each light: plain numbers only
    for (let i = 0; i < among.length; i++) {
      const s = among[i]; let t0 = 0, t1 = 1;
      if (sx) { if (x < s.x0 || x > s.x1) continue; } else { const u = (s.x0 - x) / dx, v = (s.x1 - x) / dx; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 >= t1) continue; }
      if (sz) { if (z < s.z0 || z > s.z1) continue; } else { const u = (s.z0 - z) / dz, v = (s.z1 - z) / dz; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); if (t0 >= t1) continue; }
      return true;
    }
    return false;
  }
  const pad = new Float32Array(N * 3), mark = new Uint8Array(N); // cast adds up here, and leaves it empty again
  /* How much of each cell around a light it reaches, 0 to 1. A cell on the edge of a wall's shadow is measured at 16 spots, so the edge comes out as a clean line and not as steps. */
  function reached(x, z, R) {
    const h0 = Math.max(0, Math.floor((x - R - X0) / S)), h1 = Math.min(NX, Math.ceil((x + R - X0) / S)), j0 = Math.max(0, Math.floor((z - R - Z0) / S)), j1 = Math.min(NZ, Math.ceil((z + R - Z0) / S)), w = Math.max(0, h1 - h0), l = Math.max(0, j1 - j0), hit = new Uint8Array(w * l), part = new Float32Array(w * l).fill(1);
    const near = thin.filter((s) => s.x1 > x - R && s.x0 < x + R && s.z1 > z - R && s.z0 < z + R), px = (h) => X0 + (h0 + h + 0.5) * S, pz = (j) => Z0 + (j0 + j + 0.5) * S; if (!near.length) return { h0, j0, w, l, part };
    for (let j = 0; j < l; j++) for (let h = 0; h < w; h++) if ((px(h) - x) ** 2 + (pz(j) - z) ** 2 < (R + 2 * S) ** 2) hit[j * w + h] = +!blocked(x, z, px(h), pz(j), near);
    for (let j = 0; j < l; j++) for (let h = 0; h < w; h++) {
      if ((px(h) - x) ** 2 + (pz(j) - z) ** 2 >= R * R) continue; const v = hit[j * w + h]; let edge = false; for (let b = Math.max(0, j - 1); b <= Math.min(l - 1, j + 1); b++) for (let a = Math.max(0, h - 1); a <= Math.min(w - 1, h + 1); a++) if (hit[b * w + a] !== v) edge = true;
      if (!edge) { part[j * w + h] = v; continue; } let n = 0; for (let k = 0; k < 16; k++) n += +!blocked(x, z, px(h) + ((k % 4) - 1.5) * S * 0.5, pz(j) + ((k >> 2) - 1.5) * S * 0.5, near); part[j * w + h] = n / 16; // measured a little past the cell's own edges, which also softens the line
    }
    return { h0, j0, w, l, part };
  }
  function cast(o) { // [cell, red, green, blue, ...] for one lamp; for a fire red is how much of it reaches the cell
    const [tint, k, R] = KINDS[o.s], dim = o.s === 'watertube' ? (o.rb ? 1.4 : 0.9) : 1, a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), W = o.w * 0.0254, fz = o.d * 0.0254 * 0.3, n = o.s === 'lights' ? Math.max(1, Math.min(10, Math.round(W / 1.3))) : 1, used = []; col.set(tint === 'led' ? ledFor(o) : tint && tint !== 'party' && tint !== 'fire' ? tint : o.c);
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? -W / 2 + (W * (i + 0.5)) / n : 0, x = o.x + u * c + fz * s, z = o.z - u * s + fz * c, { h0, j0, w, l, part } = reached(x, z, R);
      for (let j = 0; j < l; j++) for (let h = 0; h < w; h++) {
        const px = X0 + (h0 + h + 0.5) * S, pz = Z0 + (j0 + j + 0.5) * S, q = 1 - ((px - x) ** 2 + (pz - z) ** 2) / (R * R), p = part[j * w + h]; if (q <= 0 || !p) continue;
        if (tint === 'party') { const w = ((Math.atan2(pz - z, px - x) + Math.PI) / (2 * Math.PI)) * 5, b = Math.floor(w) % 5; col.copy(PARTY[b]).lerp(PARTY[(b + 1) % 5], w - Math.floor(w)); }
        const id = (j0 + j) * NX + h0 + h, v = id * 3, g = k * dim * q * q * p; if (!mark[id]) { mark[id] = 1; used.push(id); } if (tint === 'fire') pad[v] = Math.max(pad[v], p); else { pad[v] += col.r * g; pad[v + 1] += col.g * g; pad[v + 2] += col.b * g; }
      }
    }
    const out = new Float32Array(used.length * 4); used.forEach((id, i) => { out.set([id, pad[id * 3], pad[id * 3 + 1], pad[id * 3 + 2]], i * 4); mark[id] = pad[id * 3] = pad[id * 3 + 1] = pad[id * 3 + 2] = 0; }); return out;
  }
  /* Call once a frame with the lamps there are: [id, object, how bright from 0 (off) to 1]. Lamps ease on and off. True while something is still easing. */
  const use = () => { L.uLamp.value = tex; L.uLampBox.value = box; }; // two places side by side share the drawing
  function step(list, dt, jump) {
    use(); let dirty = false, busy = false; const seen = new Set();
    const ease = (l, to) => { if (l.v === to) return; const d = jump ? 1 : dt * 4; l.v = to > l.v ? Math.min(to, l.v + d) : Math.max(to, l.v - d); dirty = true; if (l.v !== to) busy = true; };
    for (const [id, o, on] of list) {
      seen.add(id); let l = all.get(id); if (!l) { if (!on) continue; all.set(id, (l = { v: 0, key: '' })); }
      const key = [o.s, o.x.toFixed(2), o.z.toFixed(2), Math.round(o.r), o.w, o.d, o.c, o.jc, o.rb].join(); if (on && l.key !== key) { l.key = key; l.f = cast(o); l.fire = KINDS[o.s][0] === 'fire'; dirty = true; } ease(l, +on);
    }
    for (const [id, l] of all) { if (!seen.has(id)) ease(l, 0); if (!l.v) all.delete(id); }
    if (dirty) {
      const sum = new Float32Array(N * 3), reach = new Float32Array(N); for (const { v, f, fire } of all.values()) if (fire) for (let i = 0; i < f.length; i += 4) reach[f[i]] = Math.max(reach[f[i]], v * f[i + 1]); else for (let i = 0; i < f.length; i += 4) { const k = f[i] * 3; sum[k] += f[i + 1] * v; sum[k + 1] += f[i + 2] * v; sum[k + 2] += f[i + 3] * v; }
      for (let k = 0; k < N; k++) { for (let i = 0; i < 3; i++) data[k * 4 + i] = 255 * (1 - Math.exp(-sum[k * 3 + i])); data[k * 4 + 3] = 255 * reach[k]; } tex.needsUpdate = true;
    }
    return busy;
  }
  return { step, use, blocked, at: (x, z) => [...data.subarray((Math.floor((z - Z0) / S) * NX + Math.floor((x - X0) / S)) * 4)].slice(0, 3), get count() { return all.size; } };
}
