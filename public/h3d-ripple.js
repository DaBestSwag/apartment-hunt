/* The ripple projector for the 14 Harrison 3D tab: a small projector on the ceiling that plays moving water light on one picture and nothing else.
   It finds the picture by itself and points at it. The plate and pole are drawn by `rippler` in h3d-objects.js; the head and the light on the picture are drawn here. There is no beam in the air: it brightened the wall behind it.
   The light multiplies what is already drawn, like real light on paint, so it works on any picture. */
import * as THREE from 'three';
import { INCH, ART, artSpots, buildShape, ledFor } from './h3d-furniture.js';

const NEAR = 22, REACH = 4.5, PIVOT = 4, THROW = 1.25, STEEP = 40; // PIVOT: inches from the bottom to the lens. THROW: distance / picture width; cheap ones run from about 0.8 to 1.4. STEEP: my guess at how far they can square up a slanted picture
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
/* Pictures it knows the wave in: the photo's id -> a drawing of just the wave (white), and the photo's shape. The ids come from the photo itself, so the same photo in another frame works too. */
const WAVES = { fb34f042fdf92e45fb13fc57: ['/h3d-wave.png', 1000 / 690] };
const hangs = (q) => !q.m && Object.hasOwn(ART, q.s) && q.s !== 'subwayframe'; // a picture on a wall, not a screen
const wavesIn = (q) => (typeof q.pic === 'string' && !q.mu ? q.pic.split(' ') : []).map((p) => (Object.hasOwn(WAVES, p) ? WAVES[p] : null)), waveOf = (q) => wavesIn(q).find(Boolean);
const VERT = 'attribute vec2 at; attribute vec3 cut; varying vec2 q; varying vec3 c; void main() { q = at; c = cut; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG = `precision highp float; varying vec2 q; varying vec3 c; uniform sampler2D wave; uniform float only; uniform vec2 rim; uniform vec3 tint; uniform float t, gain, dim, mag, soft, v;
float lines(vec2 u) { vec2 p = mod(u * 6.2832, 6.2832) - 250.0, i = p; float c = 1.0; for (int n = 0; n < 5; n++) { float k = t * (1.0 - 3.5 / float(n + 1)); i = p + vec2(cos(k - i.x) + sin(k + i.y), sin(k - i.y) + cos(k + i.x)); c += 1.0 / length(vec2(p.x / (sin(i.x + k) * 200.0), p.y / (cos(i.y + k) * 200.0))); } return pow(abs(1.17 - pow(c / 5.0, 1.4)), 8.0); }
void main() { vec2 e = smoothstep(-soft, soft, rim - abs(q)); float water = 0.22 + 1.35 * min(1.5, lines(q / vec2(21.0, 17.0) / mag)); vec3 f = (1.0 + gain * tint * water * e.x * e.y * mix(1.0, c.z * texture2D(wave, c.xy).r, only)) / (1.0 + dim * gain);
  gl_FragColor = vec4(pow(mix(vec3(1.0), f, v), vec3(1.0 / 2.2)) * 0.5, 1.0); }`; // drawn at twice its value, so 0.5 leaves the picture as it was
/* In the dark there is almost nothing drawn to multiply, so the light is added on top in the picture's own colors. */
const VERT2 = 'uniform float mid; varying vec2 q; varying vec2 c; void main() { q = position.xy / 0.0254 - vec2(0.0, mid); c = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
const FRAG2 = FRAG.slice(0, FRAG.indexOf('void main()')).replace('varying vec3 c;', 'varying vec2 c; uniform sampler2D map; uniform float has, power;') + `void main() { vec2 e = smoothstep(-soft, soft, rim - abs(q)); float water = 0.22 + 1.35 * min(1.5, lines(q / vec2(21.0, 17.0) / mag)); vec3 f = texture2D(map, c).rgb * tint * water * power * v * e.x * e.y * mix(1.0, has * texture2D(wave, c).r, only);
  gl_FragColor = vec4(pow(min(f, vec3(1.0)), vec3(1.0 / 2.2)), 1.0); }`;
const PLAIN = Object.assign(new THREE.DataTexture(new Uint8Array([77, 77, 77, 255]), 1, 1), { needsUpdate: true }); // for a picture that isn't a photo

export const isRippler = (o) => !!o && o.s === 'rippler' && !o.m;

export function makeRipples({ scene, items, things, seen, blocked, floor, on, dark, mat, kick }) {
  const drawn = new Map(), waveTex = (src) => { let t = drawn.get(src); if (!t) { drawn.set(src, (t = { map: null, bad: false })); new THREE.TextureLoader().loadAsync(src).then((m) => { m.anisotropy = 8; t.map = m; kick(); }, () => { t.bad = true; kick(); }); } return t; };
  const all = new Map(), aimed = new Map(), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(V(), 1), calm = matchMedia('(prefers-reduced-motion: reduce)'), white = new THREE.Color('#e8f4ff');
  const dirOf = (o) => { const a = (o.r * Math.PI) / 180; return [Math.sin(a), Math.cos(a)]; };
  const middle = (k) => { const q = items()[k], [nx, nz] = dirOf(q); return { x: q.x, y: floor(k) + (q.y + q.h / 2) * INCH, z: q.z, nx, nz }; };
  const open = (p, x, z) => !blocked(x, z, p.x + p.nx * 0.12, p.z + p.nz * 0.12);
  /* The picture it shines on: the nearest one in front of it, with a preference for the way it is turned. Everything in inches and degrees. */
  function aim(id) {
    const l = items(), o = l[id]; if (!isRippler(o)) return null; const y = floor(id) + (o.y + PIVOT) * INCH, [fx, fz] = dirOf(o); let best = null, low = Infinity;
    for (const k in l) {
      const q = l[k]; if (!hangs(q) || !seen(k)) continue; const p = middle(k), dx = p.x - o.x, dz = p.z - o.z, far = -(dx * p.nx + dz * p.nz), len = Math.hypot(dx, dz), side = Math.abs(dx * p.nz - dz * p.nx); if (far < 0.25 || len > REACH || side > far * 1.2 || p.y > y + 0.6) continue;
      const cost = len + 1.4 * (1 - (dx * fx + dz * fz) / len) - (aimed.get(id) === k ? 0.1 : 0); if (cost >= low || !open(p, o.x, o.z)) continue; low = cost; best = { k, p, far: far / INCH, drop: (y - p.y) / INCH, yaw: Math.atan2(dx, dz), len };
    }
    aimed.set(id, best?.k); if (!best) return null; const q = l[best.k]; best.D = Math.hypot(best.len / INCH, best.drop); best.tilt = Math.atan2(best.drop, best.len / INCH); best.deg = Math.abs(best.tilt * 180) / Math.PI; best.w = best.D / THROW; best.h = (best.w * 0.5625 * best.D) / Math.max(1, best.far); best.fits = best.w >= q.w * 0.98 && best.h >= q.h * 0.98; return best;
  }
  /* How bright it is next to the light already in the room. */
  const level = (o, a) => ((o.rp ? 4.9 : 0.7) * (58.2 / Math.max(20, a.D)) ** 2 * (o.jc && o.jc !== '#ffffff' ? 0.5 : 1) * on(o)) / (dark() === null ? 0.3 : 1.5 * (0.08 ** dark()));
  function say(id) {
    const o = items()[id], a = aim(id); if (!a) return 'No picture in front of it. Hang one nearby, or turn this toward one.'; const q = items()[a.k], ft = (v) => `${(v / 12).toFixed(1)} ft`; let fit = waveOf(q) && !o.wp ? 'It reaches all of it.' : 'Its light covers the whole picture.';
    if (!a.fits) { let z = a.far; const ok = (f) => { const D = Math.hypot(f, a.drop), w = D / THROW; return w >= q.w && (w * 0.5625 * D) / f >= q.h; }; while (z < 150 && !ok(z)) z++; fit = z < 150 ? `Too close to cover it. Move it back to about ${ft(z)}.` : 'This picture is too big for it.'; }
    else if (a.deg > STEEP) fit = `Steep angle (${Math.round(a.deg)}°), so the light may stretch and go soft. ${ft(a.drop / Math.tan((STEEP * Math.PI) / 180))} away is safer, or hang it lower.`;
    const r = level(o, a), see = o.lo ? 'The light is off.' : r >= 4 ? 'Ripples: strong.' : r >= 1.5 ? 'Ripples: easy to see.' : r >= 0.5 ? 'Ripples: faint.' : 'Ripples: mostly washed out.'; return `Shining on ${waveOf(q) && !o.wp ? 'just the wave in ' : ''}${q.n}, ${ft(a.far)} from the wall. ${fit} ${see}`;
  }
  /* How far out it may go, in inches, and the spot straight in front of the picture at a distance. */
  function track(id, a = aim(id)) {
    if (!a) return null; const { p } = a, spot = (f) => [p.x + p.nx * f * INCH, p.z + p.nz * f * INCH]; let hi = 20; while (hi < 144 && open(p, ...spot(hi + 7))) hi++; return { v: a.far, lo: 20, hi: Math.max(hi, Math.min(a.far, 144)), to: (f) => { const [x, z] = spot(f), [r] = [((Math.atan2(-p.nx, -p.nz) * 180) / Math.PI + 360) % 360]; return { x: Math.round(x * 1000) / 1000, z: Math.round(z * 1000) / 1000, r: Math.round(r) % 360 }; } };
  }
  /* A new one goes 4 feet in front of the nearest picture. */
  function hang(id) {
    const l = items(), o = l[id]; let best = null; for (const k in l) { if (!hangs(l[k]) || !seen(k)) continue; const p = middle(k), x = p.x + p.nx * 0.3, z = p.z + p.nz * 0.3; if (blocked(x, z, o.x, o.z)) continue; const d = Math.hypot(x - o.x, z - o.z); if (!best || d < best.d) best = { d, k, p }; }
    if (!best) return; const q = track(id, { k: best.k, p: best.p, far: 48 }); Object.assign(o, q.to(clamp(48, q.lo, q.hi)));
  }

  function build(o) {
    const g = new THREE.Group(), k = o.w / 8, head = new THREE.Mesh(buildShape('rippler', 8, 8, 8, o.c, o.rp ? 'big' : 'head'), mat), lens = new THREE.Mesh(new THREE.CircleGeometry(0.017, 24).translate(0, 0, (o.rp ? 3.62 : 2.92) * INCH), new THREE.MeshBasicMaterial()); head.castShadow = true; g.add(head, lens); g.scale.setScalar(k); g.position.y = PIVOT * INCH; g.rotation.order = 'YXZ';
    return { g, lens, free: () => { g.removeFromParent(); head.geometry.dispose(); lens.geometry.dispose(); lens.material.dispose(); } };
  }
  function light() {
    const pic = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: Object.fromEntries([['rim', new THREE.Vector2(99, 99)], ['tint', new THREE.Color(1, 1, 1)], ['t', 20], ['gain', 0], ['dim', 0], ['mag', 1], ['soft', 0.2], ['v', 0], ['wave', null], ['only', 0]].map(([k, value]) => [k, { value }])), vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.CustomBlending, blendSrc: THREE.DstColorFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor }));
    pic.renderOrder = 1; pic.raycast = () => {}; pic.frustumCulled = false; pic.visible = false; scene.add(pic); pic.matrixAutoUpdate = false; return { pic, lit: [] };
  }
  function fit(pic, q) { // one flat piece over each picture in the frame
    const at = [], uv = [], ix = [], cut = [], waves = wavesIn(q), z = (q.d * INCH) / 2 + 0.003, H = (q.h * INCH) / 2; artSpots(q.s, q.w * INCH, q.h * INCH).forEach(([x, y, w, h], i) => { const k = waves[i] ? waves[i][1] / (w / h) : 1, n = at.length / 3; for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const X = x + (a * w) / 2, Y = y + (b * h) / 2; at.push(X, Y, z); uv.push(X / INCH, (Y - H) / INCH); cut.push(0.5 + (a / 2) / Math.max(1, k), 0.5 + (b / 2) * Math.min(1, k), waves[i] ? 1 : 0); /* cropped like the photo in the frame */ } ix.push(n, n + 1, n + 2, n, n + 2, n + 3); });
    pic.geometry.dispose(); pic.geometry = new THREE.BufferGeometry(); pic.geometry.setAttribute('position', new THREE.Float32BufferAttribute(at, 3)); pic.geometry.setAttribute('at', new THREE.Float32BufferAttribute(uv, 2)); pic.geometry.setAttribute('cut', new THREE.Float32BufferAttribute(cut, 3)); pic.geometry.setIndex(ix);
  }
  function light2(l, q, art, power) { // the added light: one flat piece on each photo, using the photo's own shape and crop
    const on = power > 0.001 ? (art?.length ? art : [null]) : [], waves = wavesIn(q), S = l.pic.material.uniforms;
    while (l.lit.length < on.length) { const { tint, t, mag, soft, rim, v, wave, only } = S, m = new THREE.Mesh(l.pic.geometry, new THREE.ShaderMaterial({ uniforms: { tint, t, mag, soft, rim, v, wave, only, map: { value: PLAIN }, has: { value: 0 }, power: { value: 0 }, mid: { value: 0 } }, vertexShader: VERT2, fragmentShader: FRAG2, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor })); m.position.z = 0.002; m.renderOrder = 2; m.raycast = () => {}; m.frustumCulled = false; l.pic.add(m); l.lit.push(m); }
    l.lit.forEach((m, i) => { const a = on[i], U = m.material.uniforms; m.visible = i < on.length && (!a || a.visible); if (!m.visible) return; m.geometry = a ? a.geometry : l.pic.geometry; U.map.value = a?.material.map || PLAIN; U.has.value = waves[i] ? 1 : 0; U.power.value = power; U.mid.value = q.h / 2; });
  }
  const drop = (id, A) => { for (const m of A.l.lit) m.material.dispose(); A.p?.free(); scene.remove(A.l.pic); A.l.pic.geometry.dispose(); A.l.pic.material.dispose(); all.delete(id); aimed.delete(id); };
  /* Once a frame. True while water light is moving where you can see it, or a head or a light is still easing. */
  function step(dt, cam) {
    const l = items(); let live = false, easing = false; for (const id in l) if (isRippler(l[id]) && !all.has(id) && things.has(id)) all.set(id, { l: light(), v: 0, t: 20 + Math.random() * 40, key: '', pic: '', aim: null });
    if (!all.size) return false; eye.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const near = (a, b, k = 9) => { if (calm.matches || Math.abs(b - a) < 1e-3 * Math.max(1, Math.abs(b))) return b; easing = true; return a + (b - a) * Math.min(1, dt * k); };
    for (const [id, A] of all) {
      const o = l[id], obj = things.get(id)?.obj; if (!isRippler(o) || !obj) { drop(id, A); continue; } const key = [o.w, o.c, o.rp].join(); if (A.key !== key) { A.p?.free(); A.p = build(o); A.key = key; A.set = false; } const { g } = A.p; if (g.parent !== obj) obj.add(g);
      const a = seen(id) ? aim(id) : null, yaw = a ? a.yaw - (o.r * Math.PI) / 180 : 0, tilt = a ? a.tilt : 0.6; let turn = Math.atan2(Math.sin(yaw - g.rotation.y), Math.cos(yaw - g.rotation.y)); if (!A.set) { g.rotation.y = yaw; g.rotation.x = tilt; A.set = true; } else { g.rotation.y = near(g.rotation.y, g.rotation.y + turn, 14); g.rotation.x = near(g.rotation.x, tilt, 14); }
      const U = A.l.pic.material.uniforms, moved = a && A.pic && !A.pic.startsWith(a.k + ':'), wv = a && !o.wp ? waveOf(l[a.k]) : null, tex = wv && waveTex(wv[0]), to = a && !moved && !o.lo && (!tex || tex.map || tex.bad) ? 1 : 0; if (A.v !== to) { A.v = calm.matches ? to : to > A.v ? Math.min(to, A.v + dt * 4) : Math.max(to, A.v - dt * 6); easing = true; } if (moved && !A.v) A.pic = ''; // a new picture: out on the old one first, then in on the new one
      const tint = ledFor(o), c = (A.c ||= new THREE.Color(tint).multiply(white)), want = V(...new THREE.Color(tint).multiply(white).toArray()); c.setRGB(near(c.r, want.x), near(c.g, want.y), near(c.b, want.z)); A.p.lens.material.color.copy(c).multiplyScalar(0.12 + 1.1 * A.v * on(o)); const k = A.pic ? A.pic.split(':')[0] : a?.k, q = k && l[k], frame = q && things.get(k)?.obj;
      const show = !!q && !!frame && A.v > 0 && seen(k); A.l.pic.visible = show; if (!q || !frame) { A.pic = ''; continue; } const pk = `${k}:${[q.s, q.w, q.h, q.d, q.pic, q.mu].join()}`; if (A.pic !== pk) { A.pic = pk; fit(A.l.pic, q); A.fresh = true; }
      if (a && a.k === k) { const r = level(o, a), gain = r / (1 + r / 4), put = (u, v) => { u.value = A.fresh ? v : near(u.value, v); }; if (tex?.map) U.wave.value = tex.map; put(U.only, tex?.map ? 1 : 0); put(U.gain, gain); A.add = (dark() ?? 0) * (r / (r + 8)); put(U.dim, 0.45 * (1 - (dark() ?? 0))); put(U.mag, (o.rz || 100) / 100); put(U.soft, 0.2 + Math.max(0, a.deg - STEEP) * 0.12); U.rim.value.set(a.w / 2, a.h / 2); A.fresh = !A.v; /* nothing showing yet: the first frame that shows starts right */ } U.tint.value.copy(c); U.v.value = A.v; light2(A.l, q, things.get(k).art, show ? A.add || 0 : 0);
      frame.updateWorldMatrix(true, false); A.l.pic.matrix.copy(frame.matrixWorld); A.l.pic.matrixWorldNeedsUpdate = true; ball.center.set(0, (q.h * INCH) / 2, 0).applyMatrix4(frame.matrixWorld); ball.radius = (Math.hypot(q.w, q.h) * INCH) / 2;
      const speed = o.rs === '' || o.rs === undefined ? 1 : o.rs / 100; A.near = show && speed > 0 && ball.center.distanceTo(cam.position) < NEAR && eye.intersectsSphere(ball); if (A.near && !calm.matches) { A.t += dt * 0.55 * speed; if (A.t > 620) A.t -= 600; live = true; } U.t.value = A.t;
    }
    return easing || live;
  }
  return { step, aim, say, hasWave: (id) => { const a = aim(id); return !!a && !!waveOf(items()[a.k]); }, track, hang, now: () => [...all].map(([id, A]) => ({ id, v: A.v, t: A.t, pic: A.pic, on: A.l.pic.visible, gain: A.l.pic.material.uniforms.gain.value, only: A.l.pic.material.uniforms.only.value })) };
}
