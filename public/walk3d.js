/* Walking around inside a place that scan3d.js shows from above: drag to look, tap the floor or a room's name to go there, arrow keys or WASD on a keyboard.
   place.WALK: high (ceiling, metres), bounds [x0, z0, x1, z1] you can stand in, sun { from: [x, y, z], color, power }, light (file made by scripts/bake3d.mjs: how much light reaches each corner of the model),
   lamps [[x, y, z, power]...] and tint (only used by that script) and spots { room: [x, z, turn, tilt] } in degrees: turn 0 looks to the street (+z), 90 to -x; tilt up is +.
   ground(x, z), only where it isn't flat: how high the floor is there (steps down to a yard). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const EYE = 1.58, BODY = 0.19, CELL = 0.1, RAD = Math.PI / 180, turnTo = (a, b) => ((((b - a) % 360) + 540) % 360) - 180;

export async function makeWalk({ stage, renderer, place, LOOK, phone, built: { parts, solids } }) {
  const { WALK, ROOMS } = place, ground = WALK.ground || (() => 0), scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(60, 1, 0.05, 220); scene.background = new THREE.Color('#dfe8ef');

  /* ---------- The model, one mesh per look. Its light was worked out beforehand and sits in the corners of the mesh ---------- */
  const meshes = [];
  for (const [part, by] of Object.entries(parts)) for (const [m, list] of Object.entries(by)) {
    const g = mergeGeometries(list.some((q) => !q.index) ? list.map((q) => (q.index ? q.toNonIndexed() : q)) : list), n = g.attributes.position.count, own = g.attributes.color;
    meshes.push({ m, g, n, own: own && Float32Array.from(own.array), far: part === 'far' }); if (!own) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
  }
  let hash = 7; for (const { g } of meshes) for (const v of g.attributes.position.array) hash = (Math.imul(hash, 31) + Math.round(v * 200)) | 0; // the light only fits the exact model it was made for
  const file = await fetch(WALK.light, { cache: 'no-cache' }).then((r) => (r.ok ? r.arrayBuffer() : null)).catch(() => null), lit = file && file.byteLength > 4 && new DataView(file).getInt32(0) === hash ? new Uint8Array(file, 4) : null;
  if (!lit) console.warn('walk3d: no light file for this model. Run scripts/bake3d.mjs');
  let at = 0;
  for (const q of meshes) {
    const c = q.g.attributes.color, nor = q.g.attributes.normal;
    for (let i = 0; i < q.n; i++) for (let k = 0; k < 3; k++) { const l = q.far ? 0.74 : lit ? (lit[(at + i) * 3 + k] / 255) ** 2 * 1.5 : 0.8 + 0.08 * nor.getY(i) + 0.05 * nor.getX(i); c.array[i * 3 + k] = l * (q.own ? q.own[i * 3 + k] : 1); }
    if (!q.far) at += q.n;
    const L = LOOK[q.m], mat = new THREE.MeshLambertMaterial({ ...(typeof L === 'string' ? { color: L } : L), ...(q.m === 'glass' ? { opacity: 0.1 } : {}), vertexColors: true, shadowSide: THREE.FrontSide }), mesh = new THREE.Mesh(q.g, mat); mesh.castShadow = !q.far && !mat.transparent; mesh.receiveShadow = !mat.transparent; scene.add(mesh);
  }
  const sun = new THREE.DirectionalLight(WALK.sun.color, WALK.sun.power); sun.position.set(...WALK.sun.from); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.02;
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 12, bottom: -12, near: 1, far: 60 }); scene.add(new THREE.AmbientLight('#ffffff', Math.PI), sun, sun.target);
  const sky = new THREE.SphereGeometry(180, 24, 12), sc = new Float32Array(sky.attributes.position.count * 3), c0 = new THREE.Color('#eef3f6'), c1 = new THREE.Color('#6fa6dc'); for (let i = 0; i < sc.length / 3; i++) c0.clone().lerp(c1, Math.min(1, Math.max(0, sky.attributes.position.getY(i) / 120))).toArray(sc, i * 3);
  sky.setAttribute('color', new THREE.BufferAttribute(sc, 3)); scene.add(new THREE.Mesh(sky, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.17, 0.21, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); ring.renderOrder = 2; scene.add(ring);

  /* ---------- Where you can stand: a grid of 10 cm squares, minus everything solid at body height ---------- */
  const [X0, Z0, X1, Z1] = WALK.bounds, NX = Math.ceil((X1 - X0) / CELL), NZ = Math.ceil((Z1 - Z0) / CELL), shut = new Uint8Array(NX * NZ), cx = (x) => Math.floor((x - X0) / CELL), cz = (z) => Math.floor((z - Z0) / CELL), mx = (i) => X0 + (i + 0.5) * CELL, mz = (j) => Z0 + (j + 0.5) * CELL;
  const lay = Float32Array.from({ length: NX * NZ }, (_, k) => ground(mx((k / NZ) | 0), mz(k % NZ))), [lo, hi] = lay.reduce(([a, b], v) => [Math.min(a, v), Math.max(b, v)], [0, 0]);
  for (const [a, y0, b, c, y1, d] of solids) if (y0 < hi + 1.3 && y1 > lo + 0.12) for (let i = Math.max(0, cx(a - BODY)); i <= Math.min(NX - 1, cx(c + BODY)); i++) for (let j = Math.max(0, cz(b - BODY)); j <= Math.min(NZ - 1, cz(d + BODY)); j++) { const y = lay[i * NZ + j]; if (y0 >= y + 1.3 || y1 <= y + 0.12) continue; const dx = Math.max(a - mx(i), 0, mx(i) - c), dz = Math.max(b - mz(j), 0, mz(j) - d); if (dx * dx + dz * dz < BODY * BODY) shut[i * NZ + j] = 1; }
  const free = (x, z) => { const i = cx(x), j = cz(z); return i >= 0 && j >= 0 && i < NX && j < NZ && !shut[i * NZ + j]; };
  function nearest(x, z, r = 14) { let best = null, bd = 1e9; const i0 = cx(x), j0 = cz(z); for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++) { const d = (i - i0) ** 2 + (j - j0) ** 2; if (d < bd && free(mx(i), mz(j))) { bd = d; best = [mx(i), mz(j)]; } } return best; }
  const clear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05); for (let i = 1; i < n; i++) if (!free(a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n)) return false; return true; };
  function route(from, to) { // steps out from the goal until it reaches you, then straightens the way
    const goal = cx(to[0]) * NZ + cz(to[1]), start = cx(from[0]) * NZ + cz(from[1]), dist = new Int32Array(NX * NZ).fill(-1), q = new Int32Array(NX * NZ); let h = 0, t = 0; q[t++] = goal; dist[goal] = 0;
    const near = (c, f) => { const i = (c / NZ) | 0, j = c % NZ; if (i) f(c - NZ); if (i < NX - 1) f(c + NZ); if (j) f(c - 1); if (j < NZ - 1) f(c + 1); };
    while (h < t && dist[start] < 0) { const c = q[h++]; near(c, (n) => { if (dist[n] < 0 && !shut[n]) { dist[n] = dist[c] + 1; q[t++] = n; } }); }
    if (dist[start] < 0) return null;
    const way = [from]; for (let c = start; c !== goal;) { let b = c; near(c, (n) => { if (dist[n] >= 0 && dist[n] < dist[b]) b = n; }); c = b; way.push([mx((c / NZ) | 0), mz(c % NZ)]); } way.push(to);
    const out = [from]; for (let i = 0; i < way.length - 1;) { let j = way.length - 1; while (j > i + 1 && !clear(way[i], way[j])) j--; out.push(way[i = j]); } return out;
  }

  /* ---------- You ---------- */
  const me = { x: 0, z: 0, y: 0, turn: 0, tilt: 0 }, keys = new Set(); let trip = null, spin = [0, 0], vel = [0, 0], last = 0, on = false, W = 1, H = 1, hot = false, placed = false;
  const D = new THREE.Vector3(), look = (px, py) => D.set((px / W) * 2 - 1, 1 - (py / H) * 2, 0.5).unproject(cam).sub(cam.position).normalize();
  function hit(px, py) { // what a tap at this point of the picture lands on: the floor there, or the floor in front of a wall
    look(px, py); const o = cam.position, d = [D.x, D.y, D.z], p = [o.x, o.y, o.z]; let best = 40, ax = -1, flat = false;
    for (const s of solids) { let t0 = 0.02, t1 = best, a = -1; for (let k = 0; k < 3 && t0 < t1; k++) { const i = 1 / d[k]; let u = (s[k] - p[k]) * i, v = (s[k + 3] - p[k]) * i; if (u > v) [u, v] = [v, u]; if (u > t0) { t0 = u; a = k; } if (v < t1) t1 = v; } if (t0 < t1 && a >= 0) { best = t0; ax = a; flat = a === 1 && d[1] < 0 && s[4] < ground(p[0] + d[0] * t0, p[2] + d[2] * t0) + 0.12; } }
    if (ax < 0) return null; const b = flat ? 0 : 0.4, l = Math.hypot(d[0], d[2]) || 1, x = p[0] + d[0] * best - (d[0] / l) * b, z = p[2] + d[2] * best - (d[2] / l) * b, n = nearest(x, z); return n && { x: n[0], z: n[1], flat };
  }
  function go(x, z, end) { // end: [turn, tilt] to finish on (a room's name was tapped); without it you keep looking where you look
    const from = nearest(me.x, me.z), to = nearest(x, z), pts = from && to && route(from, to); if (!pts) return; pts[0] = [me.x, me.z];
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    vel = [0, 0]; spin = [0, 0]; trip = { pts, L, len: L.at(-1), t: 0, time: Math.min(3.4, Math.max(0.45, L.at(-1) / 3)), end }; bye();
  }
  const along = ({ pts, L, len }, s) => { s = Math.min(len, Math.max(0, s)); let i = 1; while (i < L.length - 1 && L[i] < s) i++; const k = L[i] > L[i - 1] ? (s - L[i - 1]) / (L[i] - L[i - 1]) : 1; return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; };
  function step(dx, dz) { const x = me.x + dx, z = me.z + dz; if (free(x, z) || !free(me.x, me.z)) { me.x = x; me.z = z; } else if (free(x, me.z)) me.x = x; else if (free(me.x, z)) me.z = z; }
  function aim() { const a = me.turn * RAD, b = me.tilt * RAD; cam.position.set(me.x, me.y + EYE, me.z); cam.lookAt(me.x - Math.sin(a) * Math.cos(b), me.y + EYE + Math.sin(b), me.z + Math.cos(a) * Math.cos(b)); cam.updateMatrixWorld(); }
  const wide = () => { cam.aspect = W / H; cam.fov = Math.min(76, (2 * Math.atan(Math.tan(45 * RAD) / cam.aspect)) / RAD); cam.updateProjectionMatrix(); };

  /* ---------- Over the picture: the rooms, a small map, a hint ---------- */
  const el = (tag, cls, html = '') => { const n = document.createElement(tag); n.className = cls; n.innerHTML = html; return n; }, ui = el('div', 'j3-walk'), names = ROOMS.filter((r) => r[0] in WALK.spots);
  const bar = el('div', 'j3-rooms'); bar.setAttribute('role', 'group'); bar.setAttribute('aria-label', 'Go to a room');
  const chips = names.map((r) => { const b = el('button', ''); b.type = 'button'; b.textContent = r[0]; b.addEventListener('click', () => visit(r[0])); bar.append(b); return b; });
  const rects = solids.filter((s) => s[1] < 1 && s[4] > 1.4 && s[6] !== 'thing').map((s) => `<rect x="${(s[2] - Z0).toFixed(2)}" y="${(X1 - s[3]).toFixed(2)}" width="${(s[5] - s[2]).toFixed(2)}" height="${(s[3] - s[0]).toFixed(2)}"/>`).join('');
  const map = el('div', 'j3-map', `<svg viewBox="-0.3 -0.3 ${(Z1 - Z0 + 0.6).toFixed(2)} ${(X1 - X0 + 0.6).toFixed(2)}" aria-hidden="true"><g class="j3-mr">${names.map((r) => `<rect x="${r[3] - Z0}" y="${X1 - r[4]}" width="${r[5] - r[3]}" height="${r[4] - r[2]}"/>`).join('')}</g><g class="j3-mw">${rects}</g><g class="j3-me"><path d="M0 0 3.2 -2.6A4.1 4.1 0 0 1 3.2 2.6Z"/><circle r=".55"/></g></svg>`);
  const dot = map.querySelector('.j3-me'), lights = [...map.querySelectorAll('.j3-mr rect')], hint = el('p', 'j3-hint'); hint.textContent = phone ? 'Drag to look around. Tap the floor to walk' : 'Drag to look around. Click the floor or use the arrow keys to walk';
  map.addEventListener('click', (e) => { const b = map.firstChild.getBoundingClientRect(), k = (Z1 - Z0 + 0.6) / b.width, z = Z0 - 0.3 + (e.clientX - b.left) * k, x = X1 + 0.3 - (e.clientY - b.top) * k, n = nearest(x, z, 20); if (n) go(...n); });
  ui.append(map, hint, bar); let here = -1, hinted = false; const bye = () => { hinted = true; hint.classList.remove('on'); };
  function tell() { // the map and the lit room name follow you
    dot.setAttribute('transform', `translate(${(me.z - Z0).toFixed(2)} ${(X1 - me.x).toFixed(2)}) rotate(${me.turn.toFixed(1)})`);
    const i = names.findIndex((r) => me.x > r[2] && me.x < r[4] && me.z > r[3] && me.z < r[5]); if (i < 0 || i === here) return; here = i;
    chips.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-current', k === i); }); lights.forEach((r, k) => r.classList.toggle('on', k === i));
    const b = chips[i]; bar.scrollTo({ left: b.offsetLeft - (bar.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' });
  }
  const visit = (room) => { const [x, z, turn, tilt = 0] = WALK.spots[room]; go(x, z, [turn, tilt]); };

  /* ---------- Hands ---------- */
  const canvas = renderer.domElement, down = new Map(), listen = new AbortController(), opt = { signal: listen.signal }; let moved = 0, t0 = 0, pinch = 0;
  const local = (e) => { const b = canvas.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  canvas.addEventListener('pointerdown', (e) => { if (!on || (e.pointerType === 'mouse' && e.button)) return; canvas.setPointerCapture(e.pointerId); down.set(e.pointerId, [...local(e), e.timeStamp]); spin = [0, 0]; if (trip) trip.end = null; if (down.size === 1) { moved = 0; t0 = e.timeStamp; } else { moved = 99; pinch = 0; } }, opt);
  canvas.addEventListener('pointermove', (e) => {
    if (!on) return; const p = down.get(e.pointerId), [x, y] = local(e);
    if (!p) { if (e.pointerType === 'mouse') { const h = hit(x, y); hot = !!h?.flat; if (hot) ring.position.set(h.x, ground(h.x, h.z) + 0.012, h.z); } return; }
    const dx = x - p[0], dy = y - p[1], dt = Math.max(1, e.timeStamp - p[2]); p[0] = x; p[1] = y; p[2] = e.timeStamp; hot = false;
    if (down.size > 1) { const [a, b] = [...down.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) forward((d - pinch) * 0.012); pinch = d; return; } // two fingers apart: walk forward
    moved += Math.abs(dx) + Math.abs(dy); const k = cam.fov / H; me.turn -= dx * k; me.tilt = Math.max(-75, Math.min(75, me.tilt + dy * k)); spin = [0.7 * spin[0] + 0.3 * ((-dx * k) / dt) * 1000, 0.7 * spin[1] + 0.3 * ((dy * k) / dt) * 1000]; if (moved > 6) bye(); wake = true;
  }, opt);
  const lift = (e) => {
    const p = down.get(e.pointerId); if (!p) return; down.delete(e.pointerId); if (e.timeStamp - p[2] > 60) spin = [0, 0];
    if (e.type === 'pointerup' && !down.size && moved < 7 && e.timeStamp - t0 < 450) { spin = [0, 0]; const h = hit(...local(e)); if (h) { go(h.x, h.z); ring.position.set(h.x, ground(h.x, h.z) + 0.012, h.z); ring.material.opacity = 0.95; } }
  };
  canvas.addEventListener('pointerup', lift, opt); canvas.addEventListener('pointercancel', lift, opt); canvas.addEventListener('pointerleave', () => { hot = false; }, opt);
  const forward = (d) => { const a = me.turn * RAD; trip = null; step(-Math.sin(a) * d, Math.cos(a) * d); wake = true; };
  canvas.addEventListener('wheel', (e) => { if (!on) return; e.preventDefault(); forward(Math.max(-0.3, Math.min(0.3, -e.deltaY * 0.0035))); bye(); }, { ...opt, passive: false });
  const KEY = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', KeyA: 'l', KeyD: 'r', ArrowLeft: 'tl', KeyQ: 'tl', ArrowRight: 'tr', KeyE: 'tr' };
  document.addEventListener('keydown', (e) => { const k = KEY[e.code]; if (!on || !k || !stage.offsetParent || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, textarea, select')) return; e.preventDefault(); keys.add(k); trip = null; bye(); }, opt);
  document.addEventListener('keyup', (e) => keys.delete(KEY[e.code]), opt); addEventListener('blur', () => keys.clear(), opt);

  /* ---------- Each frame. Answers whether anything changed ---------- */
  let wake = true;
  function tick(n) {
    const dt = Math.min(0.05, (n - last) / 1000 || 0.016); last = n; let busy = wake; wake = false; const ease = (r) => 1 - Math.exp(-dt * r);
    if (trip) {
      busy = true; trip.t += dt; const k = Math.min(1, trip.t / trip.time), e = k < 0.5 ? 2 * k * k : 1 - 2 * (1 - k) ** 2, s = trip.len * e, p = along(trip, s); me.x += (p[0] - me.x) * ease(16); me.z += (p[1] - me.z) * ease(16);
      if (trip.end) { const left = trip.len - s, a = along(trip, s + 1), face = left > 1.1 && trip.len > 1.6 ? Math.atan2(-(a[0] - me.x), a[1] - me.z) / RAD : trip.end[0]; me.turn += turnTo(me.turn, face) * ease(5.5); me.tilt += ((left > 1.1 ? -4 : trip.end[1]) - me.tilt) * ease(5); }
      if (k === 1 && Math.hypot(p[0] - me.x, p[1] - me.z) < 0.004 && (!trip.end || Math.abs(turnTo(me.turn, trip.end[0])) + Math.abs(trip.end[1] - me.tilt) < 0.15)) trip = null;
    }
    const f = (keys.has('f') ? 1 : 0) - (keys.has('b') ? 1 : 0), r = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0), w = (keys.has('tr') ? 1 : 0) - (keys.has('tl') ? 1 : 0), q = 2.3 / Math.max(1, Math.hypot(f, r));
    vel[0] += (f * q - vel[0]) * ease(9); vel[1] += (r * q - vel[1]) * ease(9); if (Math.abs(vel[0]) + Math.abs(vel[1]) > 0.01) { const a = me.turn * RAD; step((-Math.sin(a) * vel[0] - Math.cos(a) * vel[1]) * dt, (Math.cos(a) * vel[0] - Math.sin(a) * vel[1]) * dt); busy = true; }
    if (w) { spin[0] += (w * 95 - spin[0]) * ease(10); spin[1] = 0; } // keys turn; a let-go drag glides on and slows down
    if (!down.size && Math.abs(spin[0]) + Math.abs(spin[1]) > 0.6) { me.turn += spin[0] * dt; me.tilt = Math.max(-75, Math.min(75, me.tilt + spin[1] * dt)); if (!w) { const z = Math.exp(-dt * 4.2); spin[0] *= z; spin[1] *= z; } busy = true; }
    { const d = ground(me.x, me.z) - me.y; if (Math.abs(d) > 0.002) { me.y += d * ease(9); busy = true; } } // up and down steps
    const o = trip && !trip.end ? 0.95 : hot ? 0.7 : 0; if (Math.abs(ring.material.opacity - o) > 0.01) { ring.material.opacity += (o - ring.material.opacity) * ease(12); busy = true; }
    if (hot) busy = true; if (busy) { aim(); tell(); } return busy;
  }
  const size = (w, h) => { W = w; H = h; wide(); wake = true; };
  function stand(room) { if (room || !placed) { const [x, z, turn, tilt = 0] = WALK.spots[room || WALK.first], n = nearest(x, z) || [x, z]; Object.assign(me, { x: n[0], z: n[1], y: ground(...n), turn, tilt }); placed = true; } trip = null; return me; } // put down there at once
  return {
    scene, cam, tick, size, stand, me, go: visit,
    enter(w, h) { on = true; keys.clear(); down.clear(); size(w, h); aim(); stage.append(ui); here = -1; tell(); if (!hinted) requestAnimationFrame(() => hint.classList.add('on')); },
    leave() { on = false; hot = false; keys.clear(); ui.remove(); },
    raw: () => ({ solids, lamps: WALK.lamps, sun: WALK.sun, hash, looks: Object.fromEntries(meshes.map((q) => [q.m, '#' + new THREE.Color(typeof LOOK[q.m] === 'string' ? LOOK[q.m] : WALK.tint[q.m] || '#ffffff').getHexString()])), meshes: meshes.filter((q) => !q.far).map((q) => ({ m: q.m, pos: [...q.g.attributes.position.array], nor: [...q.g.attributes.normal.array] })) }), // for scripts/bake3d.mjs
    dispose() { listen.abort(); ui.remove(); scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); }); sun.shadow.map?.dispose(); },
  };
}
