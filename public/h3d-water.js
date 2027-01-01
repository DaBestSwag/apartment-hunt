/* The hanging water light for the 14 Harrison 3D tab: what is see-through or moves in it (the clear tube, the water, its small waves, the bubbles), and the ripples of light it throws on whatever is underneath.
   The wood bar, cables, pump and lamp are drawn by `watertube` in h3d-objects.js. The ripples are drawn by the light patch in h3d-sun.js, from uWet* below. */
import * as THREE from 'three';
import { INCH, tubePlan, tubeLook, ledFor } from './h3d-furniture.js';
import { L, oneColor } from './h3d-lamps.js';

const NEAR = 22, FAR = 4;
Object.assign(L, { uWet: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uWetWay: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uWetBox: { value: [new THREE.Vector4(), new THREE.Vector4()] }, uWetCol: { value: [new THREE.Color(), new THREE.Color()] }, uWetGap: { value: [new THREE.Vector3(0.33, 1, 1), new THREE.Vector3(0.33, 1, 1)] }, uWetT: { value: 20 } });

function parts(o) {
  const { r, y, hl } = tubePlan(o), g = new THREE.Group(), ri = r * 0.94, a0 = Math.asin(-0.27), own = [], see = (c, k, more) => { const m = new THREE.MeshPhongMaterial({ color: c, transparent: true, opacity: k, depthWrite: false, shininess: 120, ...more }); own.push(m); return m; };
  const add = (geo, m, order) => { const q = new THREE.Mesh(geo, m); q.renderOrder = order; g.add(q); return q; }, long = (geo) => geo.rotateZ(Math.PI / 2).translate(0, y, 0);
  const cut = new THREE.Shape(); for (let i = 0; i <= 24; i++) { const a = Math.PI - a0 + ((Math.PI + 2 * a0) * i) / 24; cut.lineTo(Math.cos(a) * ri, Math.sin(a) * ri); }
  const water = see('#3fb6c4', 0.55), top = see('#c4f6f4', 0.6, { side: THREE.DoubleSide }), len = hl * 2 - 0.004;
  add(new THREE.ExtrudeGeometry(cut, { depth: len, bevelEnabled: false }).translate(0, 0, -len / 2).rotateY(Math.PI / 2).translate(0, y, 0), water, 1);
  const wave = add(new THREE.PlaneGeometry(len, Math.cos(a0) * ri * 2, Math.min(90, Math.max(24, Math.round(hl * 120))), 6).rotateX(-Math.PI / 2), top, 2); wave.position.y = y + Math.sin(a0) * ri + 0.001;
  const dot = new THREE.SphereGeometry(1, 8, 6), white = see('#ffffff', 0.85), bubbles = Array.from({ length: 9 }, (_, i) => { const b = add(dot, white, 3); b.scale.setScalar(INCH * (0.08 + 0.05 * (i % 3))); return b; });
  add(long(new THREE.CylinderGeometry(r, r, hl * 2, 40, 1, true)), see('#cfeeea', 0.2, { side: THREE.DoubleSide }), 4); for (const s of [-1, 1]) add(new THREE.CircleGeometry(r, 40).rotateY((s * Math.PI) / 2).translate(s * (hl + 0.003), y, 0), see('#cfeeea', 0.3, { side: THREE.DoubleSide }), 4);
  const stir = (t) => { // small waves spreading from the air stone, and bubbles on their way up
    const p = wave.geometry.attributes.position, from = hl * 0.84; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / INCH, z = p.getZ(i) / INCH, d = Math.hypot(x - from / INCH, z); p.setY(i, INCH * ((0.13 * Math.sin(d * 3.6 - t * 7)) / (1 + d * 0.12) + 0.05 * Math.sin(x * 2.3 + z * 3 + t * 4))); } p.needsUpdate = true; wave.geometry.computeVertexNormals();
    bubbles.forEach((b, i) => { const f = (i / 9 + t * 0.9) % 1; b.position.set(from + INCH * Math.sin(i * 2.1 + f * 5) * 0.35, y + r * (-0.62 + f * 0.36), INCH * Math.cos(i * 1.7 + f * 4) * 0.3); });
  };
  stir(1); return { g, stir, shine: (c, v) => { water.emissive.copy(c).multiplyScalar(0.22 * v); top.emissive.copy(c).multiplyScalar(0.4 * v); }, free: () => { g.removeFromParent(); g.children.forEach((q) => q.geometry.dispose()); own.forEach((m) => m.dispose()); } };
}

export function makeWater({ items, things, seen, blocked, floor, on }) {
  const all = new Map(), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 2), calm = matchMedia('(prefers-reduced-motion: reduce)'), at = new THREE.Vector3(), col = new THREE.Color(); let t = 1;
  const room = (x, z) => { const far = (a, b) => { let n = 0; while (n < FAR && !blocked(x, z, x + a * (n + 0.1), z + b * (n + 0.1))) n += 0.1; return n; }; return [x - far(-1, 0), z - far(0, -1), x + far(1, 0), z + far(0, 1)]; }; // its light stops at the walls
  /* Once a frame. True while water is moving where you can see it, or a light is still easing on or off. */
  function step(dt, cam) {
    const l = items(); let live = false, easing = false;
    for (const id in l) if (l[id].s === 'watertube' && !l[id].m && !all.has(id) && things.has(id)) all.set(id, { v: 0, real: +!l[id].rb, key: '', spot: '' });
    if (!all.size) { for (const u of L.uWet.value) u.w = 0; return false; } /* another place's ripples may still be in there */ eye.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const lit = [];
    for (const [id, A] of all) {
      const o = l[id], obj = things.get(id)?.obj; if (!o || o.s !== 'watertube' || o.m || !obj) { A.p?.free(); all.delete(id); continue; }
      const key = [o.w, o.h, o.d].join(); if (A.key !== key) { A.p?.free(); A.p = parts(o); A.key = key; } if (A.p.g.parent !== obj) obj.add(A.p.g);
      const to = seen(id) ? on(id) : 0; if (A.v !== to) { A.v = calm.matches ? to : to > A.v ? Math.min(to, A.v + dt * 4) : Math.max(to, A.v - dt * 4); if (A.v !== to) easing = true; } const real = +!o.rb; if (A.real !== real) { A.real = calm.matches ? real : real > A.real ? Math.min(1, A.real + dt * 4) : Math.max(0, A.real - dt * 4); if (A.real !== real) easing = true; } col.set(ledFor(o)); A.p.shine(col, A.v); A.c = (A.c || new THREE.Color()).copy(col);
      obj.updateWorldMatrix(true, false); at.set(0, tubePlan(o).y, 0).applyMatrix4(obj.matrixWorld); const spot = `${at.x.toFixed(2)},${at.z.toFixed(2)}`; if (A.spot !== spot) { A.spot = spot; A.box = room(at.x, at.z); } if (A.v > 0) lit.push([at.distanceToSquared(cam.position), A, o, at.clone()]);
      ball.center.copy(at); ball.center.y = (at.y + floor(id)) / 2; if (seen(id) && at.distanceTo(cam.position) < NEAR && eye.intersectsSphere(ball)) A.near = live = true; else A.near = false;
    }
    lit.sort((a, b) => a[0] - b[0]); for (let i = 0; i < 2; i++) { const q = lit[i]; if (!q) { L.uWet.value[i].w = 0; continue; } const [, A, o, p] = q, a = (o.r * Math.PI) / 180, gap = tubePlan(o).gap, look = tubeLook(gap / INCH); L.uWetGap.value[i].set(gap, Math.max(0.65, Math.min(1, 1 - (13 - gap / INCH) * 0.043)), look.lines); L.uWet.value[i].set(p.x, p.y, p.z, A.v * look.gain * (1 - A.real * (1 - oneColor(A.c)))); L.uWetWay.value[i].set(Math.cos(a), Math.sin(a), tubePlan(o).hl, A.real); L.uWetBox.value[i].set(...A.box); L.uWetCol.value[i].copy(A.c); }
    if (live && !calm.matches) { t += dt; L.uWetT.value = 20 + (t % 600) * 0.55; for (const A of all.values()) if (A.near) A.p.stir(t); } return easing || (live && !calm.matches);
  }
  return { step, now: () => [...all].map(([id, A]) => ({ id, v: A.v, real: A.real, box: A.box, near: A.near, t: L.uWetT.value })) };
}
