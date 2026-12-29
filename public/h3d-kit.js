/* The tools the surroundings are drawn with, for every place that has them (h3d-surround.js: 14 Harrison, starr-around.js: 22 Starr): painted fronts, buildings that fade when they are in the way, ground, fences, cars and trees.
   Everything random comes from one seed, so a place looks the same every time; the order things are made in is part of that. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ghost: how much is left of a building in the way; clear: from far off, when the building stands whole, nothing needs to give way. G: how high the ground is. FRONTS: the painted fronts by name. look: points in the apartment nothing may stand in front of. */
export function makeKit({ scene, phone, G, FRONTS, look, ghost = [0.08, 0.1], clear = false }) {
  const LOW = G - 0.05; // the ground outside, a hair under the yard
  const root = new THREE.Group(), fades = []; root.position.y = LOW; root.visible = false; scene.add(root);
  let seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, pick = (l) => l[Math.floor(rnd() * l.length)];
  /* Its own plain light: the lamps and daylight maps only cover the apartment and yard. */
  const M = (o) => { const m = new THREE.MeshLambertMaterial(o); m.onBeforeCompile = () => {}; m.customProgramCacheKey = () => 'around'; return m; };
  const add = (to, g, m) => { const o = new THREE.Mesh(g, m); o.raycast = () => {}; o.matrixAutoUpdate = false; o.updateMatrix(); if (m.userData.order) o.renderOrder = m.userData.order; to.add(o); return o; };
  const Y = (y) => y - LOW; // the group stands on the ground, so it can rise out of it

  /* ---------- Pictures, drawn in metres from the top left ---------- */
  function paint(w, h, draw, most = 1024) {
    const c = document.createElement('canvas'), k = Math.min(48, (phone ? most / 2 : most) / Math.max(w, h)); c.width = Math.max(4, Math.round(w * k)); c.height = Math.max(4, Math.round(h * k)); const x = c.getContext('2d'); x.scale(c.width / w, c.height / h); draw(x, w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t;
  }
  const tile = (w, h, draw) => { const t = paint(w, h, draw, 512); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / w, 1 / h); return t; };
  const R = (x, c, a, b, w, h) => { x.fillStyle = c; x.fillRect(a, b, w, h); };
  const bricks = (x, w, h, c, dark, light) => { R(x, c, 0, 0, w, h); for (let y = 0, i = 0; y < h; y += 0.16, i++) for (let a = i % 2 ? -0.17 : 0; a < w; a += 0.34) { const r = rnd(); if (r < 0.5) { x.globalAlpha = 0.1 + r * 0.25; R(x, r < 0.25 ? dark : light, a, y, 0.31, 0.13); x.globalAlpha = 1; } } x.globalAlpha = 0.16; for (let y = 0; y < h; y += 0.16) R(x, dark, 0, y, w, 0.025); x.globalAlpha = 1; };
  const lap = (x, w, h, c, dark) => { R(x, c, 0, 0, w, h); x.globalAlpha = 0.35; for (let y = 0; y < h; y += 0.22) R(x, dark, 0, y, w, 0.035); x.globalAlpha = 1; };
  const blotch = (x, w, h, l, n, s) => { for (let i = 0; i < n; i++) { x.globalAlpha = 0.06 + rnd() * 0.12; x.fillStyle = pick(l); x.beginPath(); x.ellipse(rnd() * w, rnd() * h, s * (0.3 + rnd()), s * (0.2 + rnd() * 0.7), rnd() * 3, 0, 7); x.fill(); } x.globalAlpha = 1; };
  const pane = (x, a, b, w, h, frame = '#e9e6de', bars = 1) => { R(x, frame, a - 0.07, b - 0.07, w + 0.14, h + 0.14); const g = x.createLinearGradient(a, b, a + w * 0.4, b + h); g.addColorStop(0, '#6f8796'); g.addColorStop(0.5, '#3c4a55'); g.addColorStop(1, '#2b343c'); x.fillStyle = g; x.fillRect(a, b, w, h); if (bars) R(x, frame, a, b + h / 2 - 0.03, w, 0.06); x.globalAlpha = 0.35; R(x, '#e8e2d2', a, b, w, h * (0.12 + rnd() * 0.3)); x.globalAlpha = 1; R(x, '#cfcabd', a - 0.12, b + h + 0.05, w + 0.24, 0.09); };
  const rows = (x, w, n, floors, y0, step, pw, ph, frame, bars) => { for (let f = 0; f < floors; f++) for (let i = 0; i < n; i++) pane(x, ((i + 0.5) * w) / n - pw / 2, y0 + f * step, pw, ph, frame, bars); };
  const shutter = (x, a, b, w, h, c) => { R(x, c, a, b, w, h); x.globalAlpha = 0.4; for (let y = b; y < b + h; y += 0.12) R(x, '#1b1c1e', a, y, w, 0.03); x.globalAlpha = 1; };
  const tag = (x, s, a, b, size, c, turn = 0) => { x.save(); x.translate(a, b); x.rotate(turn); x.font = `italic 900 ${size}px Impact, "Arial Black", sans-serif`; x.lineJoin = 'round'; x.lineWidth = size * 0.2; x.strokeStyle = '#15161a'; x.strokeText(s, 0, 0); x.lineWidth = size * 0.07; x.strokeStyle = '#f4f3ef'; x.strokeText(s, 0, 0); x.fillStyle = c; x.fillText(s, 0, 0); x.restore(); };

  const WALLS = { grey: tile(6, 4, (x, w, h) => { R(x, '#9a9a96', 0, 0, w, h); blotch(x, w, h, ['#6f706d', '#c4c3bd', '#85857f'], 40, 1.1); x.globalAlpha = 0.3; for (let y = 0; y < h; y += 0.5) R(x, '#6d6e6b', 0, y, w, 0.03); x.globalAlpha = 1; }), brick: tile(3.4, 3.2, (x, w, h) => bricks(x, w, h, '#9a6a50', '#5b3a2c', '#c0907a')) };
  const roofTex = tile(8, 8, (x, w, h) => { R(x, '#8b8d8f', 0, 0, w, h); blotch(x, w, h, ['#6b6d70', '#b1b3b5', '#7a7c7f'], 46, 1.3); });

  /* ---------- Buildings: each its own, so the one in the way can fade ---------- */
  function edgeWalls(p) { // the outline as walls: each with where it runs and which way it looks
    let area = 0; for (let i = 0; i < p.length; i++) { const [a, b] = p[i], [c, d] = p[(i + 1) % p.length]; area += a * d - c * b; } const l = area > 0 ? p : [...p].reverse();
    return l.map(([a, b], i) => { const [c, d] = l[(i + 1) % l.length], n = Math.hypot(c - a, d - b); return { a: [a, b], b: [c, d], n, nx: (d - b) / n, nz: -(c - a) / n }; }).filter((e) => e.n > 0.05);
  }
  function wallGeo(e, y0, y1, metres) { // seen from outside: left to right
    const g = new THREE.BufferGeometry(), [l, r] = [e.b, e.a], h = y1 - y0, u = metres ? e.n : 1, v = metres ? h : 1; g.setAttribute('position', new THREE.Float32BufferAttribute([l[0], y0, l[1], r[0], y0, r[1], r[0], y1, r[1], l[0], y1, l[1]], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(4).fill([e.nx, 0, e.nz]).flat(), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, u, 0, u, v, 0, v], 2)); g.setIndex([0, 1, 2, 0, 2, 3]); return g;
  }
  const roof = (p, y) => { const s = new THREE.Shape(p.map(([x, z]) => new THREE.Vector2(x, -z))); return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).translate(0, y, 0); };
  function house(poly, h, { front, back, side = 'brick', tall = Y(G + h), foot = 0, to = root, roofs = '#8d8f91', wide = 5, face, extra, bare } = {}) { // bare: walls only
    const g = new THREE.Group(), mats = [], own = (o) => { const m = M(o); mats.push(m); return m; }, walls = [], sm = own({ map: WALLS[side] || WALLS.brick, side: THREE.DoubleSide }); to.add(g);
    for (const e of edgeWalls(poly)) { const f = face?.(e) ?? (e.nz > 0.9 && e.n > wide ? front : e.nz < -0.9 && e.n > wide ? back : null); if (f === 'none') continue; if (f?.isTexture) add(g, wallGeo(e, foot, tall, true), own({ map: f, side: THREE.DoubleSide })); /* a picture that repeats */ else if (f) add(g, wallGeo(e, foot, tall), own({ map: paint(e.n, tall - foot, FRONTS[f]), side: THREE.DoubleSide })); else walls.push(wallGeo(e, foot, tall, true)); }
    if (walls.length) add(g, mergeGeometries(walls), sm); if (!bare) { const flat = roof(poly, tall - 0.25); add(g, flat, own({ map: roofTex, color: roofs, side: THREE.DoubleSide }));
    const lip = edgeWalls(poly).map((e) => new THREE.BoxGeometry(e.n + 0.1, 0.18, 0.26).rotateY(-Math.atan2(e.b[1] - e.a[1], e.b[0] - e.a[0])).translate((e.a[0] + e.b[0]) / 2, tall - 0.04, (e.a[1] + e.b[1]) / 2)); add(g, mergeGeometries(lip), own({ color: '#b9b5aa' })); } extra?.(g, own, tall);
    const xs = poly.map((q) => q[0]), zs = poly.map((q) => q[1]); fades.push({ g, mats, k: 1, to: 1, box: new THREE.Box3(V(Math.min(...xs) - 0.4, G - 1, Math.min(...zs) - 0.4), V(Math.max(...xs) + 0.4, LOW + tall + 0.6, Math.max(...zs) + 0.4)) }); return g;
  }
  const bar = (a, b, t) => { const d = b.clone().sub(a), l = d.length(); return new THREE.BoxGeometry(t, l, t).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); };
  const escape = (x, z, w, floors, y0, step) => (g, own) => { const l = [], d = 1.1; for (let f = 0; f < floors; f++) { const y = y0 + f * step; l.push(new THREE.BoxGeometry(w, 0.07, d).translate(x, y, z + d / 2)); for (const h of [0.5, 0.95]) { l.push(new THREE.BoxGeometry(w, 0.05, 0.05).translate(x, y + h, z + d)); for (const s of [-1, 1]) l.push(new THREE.BoxGeometry(0.05, 0.05, d).translate(x + (s * w) / 2, y + h, z + d / 2)); } for (let i = 0; i <= 10; i++) l.push(new THREE.BoxGeometry(0.03, 0.95, 0.03).translate(x - w / 2 + (i * w) / 10, y + 0.48, z + d)); if (f < floors - 1) for (const s of [0.3, 0.75]) l.push(bar(V(x - w * 0.34, y, z + s), V(x + w * 0.3, y + step, z + s), 0.06)); } l.push(bar(V(x - w * 0.4, y0 - 2.2, z + 0.8), V(x - w * 0.4, y0, z + 0.8), 0.07)); add(g, mergeGeometries(l), own({ color: '#1d1e21' })); };

  /* ---------- Ground ---------- */
  /* A stack of nearly level sheets. From far off a phone can't tell which of two is higher and they flicker through each other, so none counts as in front of another: they are painted in this order. */
  const sheet = (o, order) => Object.assign(M(o), { transparent: true, depthWrite: false, userData: { order } });
  const flat = (x0, z0, x1, z1, y, m) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, y, (z0 + z1) / 2), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i), -p.getZ(i)); return add(root, g, m); };
  const asphalt = () => tile(9, 9, (x, w, h) => { R(x, '#4b4d50', 0, 0, w, h); blotch(x, w, h, ['#37393c', '#67696c', '#55575a'], 60, 1); for (let i = 0; i < 700; i++) { x.globalAlpha = 0.25; R(x, pick(['#7c7e81', '#2c2e30']), rnd() * w, rnd() * h, 0.035, 0.035); } x.globalAlpha = 0.4; x.strokeStyle = '#2b2c2e'; x.lineWidth = 0.03; for (let i = 0; i < 5; i++) { x.beginPath(); let a = rnd() * w, b = rnd() * h; x.moveTo(a, b); for (let j = 0; j < 7; j++) x.lineTo((a += rnd() - 0.4), (b += rnd() - 0.4)); x.stroke(); } x.globalAlpha = 1; });
  const walk = () => tile(3, 3, (x, w, h) => { R(x, '#b5b2a9', 0, 0, w, h); blotch(x, w, h, ['#96938a', '#cbc8bf', '#a5a299'], 26, 0.6); x.globalAlpha = 0.5; for (const a of [0, 1.5]) { R(x, '#807d75', a, 0, 0.03, h); R(x, '#807d75', 0, a, w, 0.03); } x.globalAlpha = 1; });
  const weeds = () => tile(7.5, 9, (x, w, h) => { R(x, '#7b7154', 0, 0, w, h); blotch(x, w, h, ['#5d6b3a', '#8b8360', '#6f7f45', '#9a8d6a', '#55502f'], 110, 0.9); for (let i = 0; i < 900; i++) { x.globalAlpha = 0.5; x.strokeStyle = pick(['#6d8242', '#8f9a55', '#4f6231', '#a39a62']); x.lineWidth = 0.03; const a = rnd() * w, b = rnd() * h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + (rnd() - 0.5) * 0.2, b - 0.1 - rnd() * 0.18); x.stroke(); } x.globalAlpha = 1; });

  /* ---------- Fences ---------- */
  const link = tile(0.32, 0.32, (x, w) => { x.clearRect(0, 0, w, w); x.strokeStyle = '#b4b9bd'; x.lineWidth = 0.022; for (const s of [0, 1]) { x.beginPath(); x.moveTo(s * w, 0); x.lineTo((1 - s) * w, w); x.stroke(); } }), linkM = M({ map: link, transparent: true, alphaTest: 0.12, side: THREE.DoubleSide, depthWrite: false }), steel = M({ color: '#9aa0a5' }), black = M({ color: '#1b1c1f' });
  function chain(x0, z0, x1, z1, h, wire, net = linkM, metal = steel) { const n = Math.hypot(x1 - x0, z1 - z0), a = -Math.atan2(z1 - z0, x1 - x0), at = (g) => g.rotateY(a).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), p = new THREE.PlaneGeometry(n, h).translate(0, h / 2, 0), uv = p.attributes.uv; for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * n, uv.getY(i) * h); add(root, at(p), net); const l = [new THREE.CylinderGeometry(0.025, 0.025, n, 6).rotateZ(Math.PI / 2).translate(0, h, 0)], k = Math.max(1, Math.round(n / 2.6)); for (let i = 0; i <= k; i++) { const u = -n / 2 + (i * n) / k; l.push(new THREE.CylinderGeometry(0.035, 0.035, h, 7).translate(u, h / 2, 0)); if (wire) l.push(bar(V(u, h, 0), V(u, h + 0.3, 0.22), 0.03)); } if (wire) for (const q of [0.33, 0.66, 1]) l.push(new THREE.BoxGeometry(n, 0.012, 0.012).translate(0, h + 0.3 * q, 0.22 * q)); add(root, at(mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g)))), metal); }

  /* ---------- Cars: one body and one set of trim, drawn many times ---------- */
  const prof = (pts, w) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2), carBody = prof([[-2.2, 0.32], [2.2, 0.32], [2.24, 0.72], [1.35, 0.9], [0.65, 1.42], [-1.1, 1.44], [-1.85, 0.98], [-2.24, 0.92]], 1.76);
  const wheel = (x, z) => new THREE.CylinderGeometry(0.33, 0.33, 0.24, 14).rotateX(Math.PI / 2).translate(x, 0.33, z).toNonIndexed(), carTrim = mergeGeometries([prof([[1.18, 0.95], [0.62, 1.34], [-1.06, 1.36], [-1.66, 1]], 1.78), ...[-1.38, 1.38].flatMap((x) => [wheel(x, 0.79), wheel(x, -0.79)])]), cars = [], COL = ['#f0f0ee', '#1f2124', '#8c9196', '#b9bdc1', '#27456b', '#7e2a26', '#3d4a43', '#d9d6cc', '#565b61'];
  const car = (x, y, z, turn) => cars.push([x, y, z, turn + (rnd() - 0.5) * 0.04, pick(COL)]);
  const parkAll = () => { const m4 = new THREE.Matrix4(), col = new THREE.Color(), a = new THREE.InstancedMesh(carBody, M({ color: '#ffffff' }), cars.length), b = new THREE.InstancedMesh(carTrim, M({ color: '#1a1d21' }), cars.length); cars.forEach(([x, y, z, t, c], i) => { m4.makeRotationY(t).setPosition(x, y, z); a.setMatrixAt(i, m4); b.setMatrixAt(i, m4); a.setColorAt(i, col.set(c)); }); for (const o of [a, b]) { o.raycast = () => {}; o.frustumCulled = false; root.add(o); } };

  /* ---------- Trees and bushes ---------- */
  /* trees: [x, z, height, how full of leaves (1)]. more(leaf) can add bushes: [x, y, z, size]. */
  function plant(trees, more) {
    const leaf = [], trunk = [], K = phone ? 6 : 10;
    for (const [x, z, h, full = 1] of trees) { trunk.push(new THREE.CylinderGeometry(h * 0.014, h * 0.026, h * 0.62, 7).translate(x, h * 0.31, z)); for (let i = 0; i < 3; i++) { const a = rnd() * 6.3; trunk.push(bar(V(x, h * (0.34 + i * 0.07), z), V(x + Math.cos(a) * h * 0.17, h * (0.56 + i * 0.07), z + Math.sin(a) * h * 0.17), h * 0.012).toNonIndexed()); } for (let i = 0; i < K * full; i++) { const a = rnd() * 6.3, r = h * 0.2 * Math.sqrt(rnd()); leaf.push([x + Math.cos(a) * r, h * (0.58 + rnd() * 0.32), z + Math.sin(a) * r, h * (0.1 + rnd() * 0.07)]); } }
    more?.(leaf);
    add(root, mergeGeometries(trunk.map((g) => (g.index ? g.toNonIndexed() : g))), M({ color: '#5e4c3c' }));
    { const o = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M({ color: '#ffffff' }), leaf.length), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), c = new THREE.Color(); leaf.forEach(([x, y, z, r], i) => { q.setFromEuler(new THREE.Euler(rnd() * 3, rnd() * 3, 0)); m4.compose(V(x, y, z), q, V(r, r * (0.7 + rnd() * 0.3), r)); o.setMatrixAt(i, m4); o.setColorAt(i, c.set(pick(['#6c7f3e', '#8b8a42', '#b08a3c', '#57703a', '#a3703a', '#7a8c4a']))); }); o.raycast = () => {}; o.frustumCulled = false; root.add(o); }
  }

  /* ---------- Each frame ---------- */
  const ray = new THREE.Ray(), hit = new THREE.Vector3();
  /* own: the floors above the apartment. home: stands whole once you see it from far off. gone: only there then, and in Walk. hide: not now.
     grow: 0 flat to 1 standing. A building between you and the apartment, or one you are inside of, goes see-through. True while something still moves. */
  function step(dt, cam, mode, high, on, jump, whole) { // whole: seen from far enough to show the building with all its floors
    let busy = false; const s = root.scale.y, to = on ? 1 : 0.001, v = root.visible ? s : 0.001, n = jump ? to : v + (to - v) * Math.min(1, dt * 7); root.scale.y = Math.abs(n - to) < 0.002 ? to : n; root.visible = on || root.scale.y > 0.002; if (!root.visible) return false; if (root.scale.y !== to) busy = true;
    for (const f of fades) {
      let want = f.hide ? 0 : 1; if (!f.hide && mode !== 'walk' && !(whole && (clear || f.home))) { if (f.gone || (f.own && mode === 'top')) want = 0; else if (f.own && !high) want = ghost[1]; else if (f.box.containsPoint(cam.position)) want = 0.05; else for (const p of look) { ray.origin.copy(cam.position); ray.direction.copy(p).sub(cam.position); const l = ray.direction.length(); ray.direction.divideScalar(l); if (ray.intersectBox(f.box, hit) && hit.distanceTo(cam.position) < l) { want = ghost[f.own ? 1 : 0]; break; } } }
      if (f.k === want) continue; const d = Math.min(1, dt * 8); f.k = jump || Math.abs(want - f.k) < 0.01 ? want : f.k + (want - f.k) * d; if (f.k !== want) busy = true;
      for (const m of f.mats) { if (m.userData.edge) { m.opacity = f.k < 0.03 ? 0 : 0.6 * (1 - f.k); continue; } const clear = f.k < 0.999 || !!m.userData.clear; if (m.transparent !== clear) { m.transparent = clear; m.needsUpdate = true; } m.opacity = f.k; m.depthWrite = f.k > 0.9 && !m.userData.clear; } f.g.visible = f.k > 0.02;
    }
    return busy;
  }
  return { root, step, fades, LOW, rnd, pick, M, add, Y, paint, tile, R, bricks, lap, blotch, pane, rows, shutter, tag, WALLS, roofTex, edgeWalls, wallGeo, roof, house, bar, escape, sheet, flat, asphalt, walk, weeds, chain, linkM, black, cars, car, prof, COL, parkAll, plant };
}
