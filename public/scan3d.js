/* The 3D popup: a clean model of a place in the look of the 14 Harrison tab, opened from the 3D button on a listing's card. View only.
   One file per place (jefferson3d.js, menahan3d.js) gives its VIEWS, ROOMS, looks and build; this one draws it. A place that also has a WALK can be stepped into (walk3d.js).
   Metres. x across the building, z from the yard (low) to the street (high), y = 0 is the main floor. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildShape } from './h3d-furniture.js';

const CUT = 1.1; // walls are drawn this high, like the 14 Harrison overview
const ftin = (m) => { const i = Math.round(m / 0.0254); return `${Math.floor(i / 12)}′${i % 12}″`; };

/* place.VIEWS: main, low, yard = [x0, z0, x1, z1, height] each view frames. place.ROOMS: [name, view, x0, z0, x1, z1, size] inside sizes, most important first: when two labels would touch, the later one steps aside. size: leave it out to have it worked out, 1 for none, or the text to show. place.SPOTS (only where furniture can be added): the floor areas it can stand on.
   onView(v) is called when the model itself changes the view (a tap on a room steps inside: 'in'). */
export function mountPlace(stage, place, { view = 'main', onView } = {}) {
  const { VIEWS, ROOMS } = place;
  const phone = matchMedia('(pointer: coarse)').matches, dark = matchMedia('(prefers-color-scheme: dark)');
  const canvas = document.createElement('canvas'), tags = document.createElement('div'); tags.className = 'j3-tags'; stage.append(canvas, tags);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.3, 200), ctl = new OrbitControls(cam, canvas);
  Object.assign(ctl, { enableDamping: true, dampingFactor: 0.12, minDistance: 3, maxDistance: 90, maxPolarAngle: 1.4, zoomToCursor: true, screenSpacePanning: false, rotateSpeed: 0.8 });
  const sun = new THREE.DirectionalLight('#fff3df', 2); sun.position.set(-9, 17, -5); sun.castShadow = true; sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -17, right: 17, top: 14, bottom: -14, near: 1, far: 50 }); scene.add(new THREE.HemisphereLight('#ffffff', '#d6cbbd', 2.2), sun, sun.target);

  /* ---------- Materials: the 14 Harrison ones. Each floor has its own set, so it can fade on its own ---------- */
  const tex = (size, sx, sy, draw) => { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / sx, 1 / sy); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t; };
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const tiles = (a, b, m) => tex(128, m, m, (g, s) => { g.fillStyle = a; g.fillRect(0, 0, s, s); g.strokeStyle = b; g.lineWidth = 2; g.strokeRect(0, 0, s, s); });
  const LOOK = {
    wall: '#efece5', trim: '#fbfaf7', cream: '#ebe5cb', dark: '#3a3836', conc: '#9b9992', pane: '#a9c6d6', brass: '#c9a24b', brick: '#a9695c', panel: '#6b3420', moss: '#8d917c', glass: { color: '#bfdcec', transparent: true, opacity: 0.35, depthWrite: false }, line: '#dcd8d0', thing: { vertexColors: true },
    wood: { map: tex(512, 0.72, 2.4, (g, s) => { for (let i = 0; i < 9; i++) for (let j = -1; j < 3; j++) { const w = s / 9, y = (j + (i * 0.37) % 1) * s * 0.5; g.fillStyle = `hsl(${25 + rand() * 6} ${46 + rand() * 8}% ${41 + rand() * 7}%)`; g.fillRect(i * w, y, w, s * 0.5); g.fillStyle = 'rgba(60,30,10,.35)'; g.fillRect(i * w, y, w, 2); g.fillRect(i * w, y, 1.5, s * 0.5); for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(70,35,10,${rand() * 0.1})`; g.fillRect(i * w + rand() * w, y, 1.5, s * 0.5); } } }) },
  };

  /* ---------- Building blocks. Built with the walls cut at CUT to be seen from above; again at full height, in small pieces that can each take their own light, to be walked through ---------- */
  Object.assign(LOOK, place.looks?.({ tex, tiles, rand }));
  function construct(CUT, inside = false) {
  const parts = { main: {}, low: {}, both: {}, far: {} }, solids = [], blocks = []; let F = parts.main, part = 'main', base = 0; // solids: every box that can't be walked or seen through [x0, y0, z0, x1, y1, z1, look]
  // far: what is seen out of the windows, only when inside
  const cuts = (d) => (inside ? Math.max(1, Math.round(d / 0.3)) : 1);
  const solid = (k, x0, y0, z0, x1, y1, z1) => blocks.push({ k, part, x0, y0: y0 + base, z0, x1, y1: y1 + base, z1 }); // blocks: every box as built, walls at full height whatever CUT is: what furniture can't stand in (starr-furniture.js)
  const add = (m, g) => { (F[m] ||= []).push(g); };
  function put(m, ...at) { solid(m, ...at); cube(m, ...at); }
  function cube(m, x0, y0, z0, x1, y1, z1) {
    if (x1 - x0 < 0.002 || y1 - y0 < 0.002 || z1 - z0 < 0.002) return;
    if (m !== 'glass' && m !== 'trim' && F !== parts.far) solids.push([x0, y0 + base, z0, x1, y1 + base, z1, m]);
    const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0, cuts(x1 - x0), cuts(y1 - y0), cuts(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2 + base, (z0 + z1) / 2), p = b.attributes.position, n = b.attributes.normal, uv = b.attributes.uv;
    for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > 0.5 ? uv.setXY(i, p.getX(i), p.getZ(i)) : Math.abs(n.getX(i)) > 0.5 ? uv.setXY(i, p.getZ(i), p.getY(i)) : uv.setXY(i, p.getX(i), p.getY(i)); // textures in real metres
    add(m, b);
  }
  /* A wall along x or z, a..b, at line c, with openings [from, to, bottom, top, kind], cut at CUT. */
  function wall(dir, c, a, b, holes = [], { t = 0.1, mat = 'wall', cut = CUT, from = 0 } = {}) { // from: leave out what is under this height
    const one = (u0, u1, y0, y1, m = mat, h = t / 2) => { y0 = Math.max(y0, from); const top = Math.min(y1, 2.7), at = (y) => (dir === 'x' ? [u0, y0, c - h, u1, y, c + h] : [c - h, y0, u0, c + h, y, u1]); if (u1 <= u0) return; if (m !== 'trim' && top > y0) solid(m === 'glass' ? 'glass' : 'wall', ...at(top)); y1 = Math.min(y1, m === 'trim' ? cut + 0.004 : cut); if (y1 > y0) cube(m, ...at(y1)); };
    let u = a;
    for (const [h0, h1, y0, y1, kind] of [...holes, [b, b, 0, 0]]) {
      one(u, h0, 0, 9); one(h0, h1, 0, y0); one(h0, h1, y1, 9);
      if (kind) { const e = 0.05, hh = t / 2 + 0.015, i = 0.004; one(h0 - e, h0 + i, y0, y1 + e, 'trim', hh); one(h1 - i, h1 + e, y0, y1 + e, 'trim', hh); one(h0 - e, h1 + e, y1 - i, y1 + e, 'trim', hh); if (kind === 'win') { one(h0 - e, h1 + e, y0 - 0.04, y0 + i, 'trim', hh + 0.03); // i: the trim stands a hair proud of the opening, so wall and trim never share a surface and flicker
        one(h0, h1, y0, y1, 'glass', 0.006); } }
      u = h1;
    }
  }
  /* A door leaf from its hinge, pointing dx, dz, cut like the walls. */
  function leaf(x, z, w, dx, dz, m = 'trim', panes = 0, rows = 3) {
    const a = Math.atan2(-dz, dx), at = (g, k) => add(k, g.rotateY(a).translate(x, base + 0.005, z)), box = (x0, x1, y0, y1, t, k) => at(new THREE.BoxGeometry(x1 - x0, y1 - y0, t).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), k);
    box(0, w, 0, Math.min(CUT, 2.03), 0.045, m); if (inside && !panes) for (const [y0, y1] of [[0.14, 0.72], [0.84, 1.5], [1.62, 1.9]]) for (const k of [0, 1]) { const a0 = 0.1 + k * (w / 2 - 0.06), a1 = a0 + w / 2 - 0.14; box(a0, a1, y0, y1, 0.047, 'line'); box(a0 + 0.02, a1 - 0.02, y0 + 0.02, y1 - 0.02, 0.055, m); } // six panels
    at(new THREE.SphereGeometry(0.032, 10, 8).scale(1, 1, 2.6).translate(w - 0.07, 1, 0), 'brass');
    for (let i = 0; i < panes; i++) for (let j = 0; j < rows; j++) { const s = (w - 0.2) / panes, r = 0.9 / rows; box(0.1 + i * s + 0.015, 0.1 + (i + 1) * s - 0.015, 0.2 + j * r, 0.16 + (j + 1) * r, 0.052, 'pane'); }
  }
  const thing = (shape, w, d, h, color, x, z, r = 0, y = 0) => { const [a, b] = (r % 180 ? [d, w] : [w, d]).map((v) => v * 0.0127); solid(shape, x - a, y, z - b, x + a, y + h * 0.0254, z + b); const g = buildShape(shape, w, h, d, color).rotateY((r * Math.PI) / 180).translate(x, base + y, z); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); g.computeBoundingBox(); const { min: p, max: q } = g.boundingBox; solids.push([p.x, p.y, p.z, q.x, q.y, q.z, 'thing']); add('thing', g.index ? g.toNonIndexed() : g); }; // inches
  const bar = (m, a, b, t = 0.03, h = t) => { const e = t / 2, lo = (i) => Math.min(a[i], b[i]) - e, hi = (i) => Math.max(a[i], b[i]) + e; if (Math.min(hi(0) - lo(0), hi(2) - lo(2)) < 0.1) solid(m, lo(0), lo(1), lo(2), hi(0), hi(1), hi(2)); const A = new THREE.Vector3(...a), D = new THREE.Vector3(...b).sub(A), g = new THREE.BoxGeometry(t, h, D.length()); add(m, g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), D.clone().normalize())).translate(A.x + D.x / 2, A.y + D.y / 2 + base, A.z + D.z / 2)); }; // a rail or post from a to b, h tall if it isn't square
  const prism = (m, pts, y0, y1) => { const X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]); solid(m, Math.min(...X), y0, Math.min(...Z), Math.max(...X), y1, Math.max(...Z)); const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))); add(m, new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, y0 + base, 0)); }; // a flat shape given by its corners [x, z]

  /* The place itself. to(part, y): what follows belongs to that part (main lifts off and fades to show low; both is always there) and is measured from height y. */
  place.build({ to: (name, y = 0) => { F = parts[part = name]; base = y; }, put, wall, leaf, thing, bar, prism, add, CUT, inside });
  return { parts, solids, blocks };
  }
  const { parts, blocks } = construct(CUT);

  const floors = {};
  for (const [name, by] of Object.entries(parts)) {
    const o = floors[name] = new THREE.Group(); o.userData.mats = [];
    for (const [m, list] of Object.entries(by)) {
      const L = LOOK[m], mat = new THREE.MeshLambertMaterial(typeof L === 'string' ? { color: L } : L), mesh = new THREE.Mesh(mergeGeometries(m === 'thing' ? list : list.map((g) => (g.index ? g.toNonIndexed() : g))), mat); mat.userData.o = mat.opacity; o.userData.mats.push(mat);
      mesh.castShadow = mesh.receiveShadow = m !== 'glass'; o.add(mesh);
    }
    scene.add(o);
  }

  /* ---------- Labels: name and size, always the same size on screen ---------- */
  const labels = ROOMS.map(([n, v, x0, z0, x1, z1, plain]) => { const el = document.createElement('div'); el.className = 'j3-tag'; const b = document.createElement('b'); b.textContent = n; el.append(b); if (plain !== 1) { const s = document.createElement('span'); s.textContent = plain || `${ftin(x1 - x0)} × ${ftin(z1 - z0)}`; el.append(s); } tags.append(el); return { el, n, v, at: new THREE.Vector3((x0 + x1) / 2, VIEWS[v][4] + 0.3, (z0 + z1) / 2) }; });
  const P = new THREE.Vector3(), STEPS = Array.from({ length: 12 }, (_, i) => 0.4 + i * 0.1).flatMap((k) => [k, -k]); let W = 1, H = 1, sign = null; // sign: where the hint sits on a phone (at the top), so no label ends up under it
  function placeLabels() {
    const taken = sign ? [sign] : [], put = (l, k) => { // k: how far the label sits from the middle of its room, in label heights
      const y = l.y + k * (l.h + 7), r = [l.x - l.w / 2 - 2, y - l.h / 2 - 2, l.x + l.w / 2 + 2, y + l.h / 2 + 2];
      if (!l.here || r[0] <= 0 || r[2] >= W || r[1] <= 0 || r[3] >= H || taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) return false;
      l.r = r; l.k = k; taken.push(r); l.el.style.transform = `translate(${l.x}px, ${y}px) translate(-50%, -50%)`; return true;
    };
    const all = [...labels].sort((a, b) => (b.v === now) - (a.v === now)); // the view you are on gets its labels first
    for (const l of all) { l.w ||= l.el.offsetWidth; l.h ||= l.el.offsetHeight; P.copy(l.at).project(cam); l.x = ((P.x + 1) / 2) * W; l.y = ((1 - P.y) / 2) * H; l.here = (now === 'low') === (l.v === 'low') && P.z < 1; l.r = null; put(l, 0); }
    if (W < H) for (const l of all) if (!l.r) [l.k || STEPS[0], ...STEPS].some((k) => put(l, k)); // on a tall, narrow screen the rest may sit a little up or down to miss their neighbors
    for (const l of all) { if (!l.r) l.el.style.transform = `translate(${l.x}px, ${l.y}px) translate(-50%, -50%)`; l.el.classList.toggle('on', !!l.r); }
  }

  /* ---------- Camera and switching ---------- */
  let now = view in VIEWS ? view : 'main', dirty = true, raf = 0, anim = null, touched = false, walk = null; // walk: set while you are inside
  function framed(v) { // where the camera goes to show a view whole: the street to the right on a wide screen, at the top on a tall one
    const [x0, z0, x1, z1, y] = VIEWS[v], mid = new THREE.Vector3((x0 + x1) / 2, y, (z0 + z1) / 2), dir = W > H ? new THREE.Vector3(-0.62, 1, 0).normalize() : new THREE.Vector3(0, 1, -0.42).normalize();
    const c = cam.clone(); let lo = 3, hi = 80;
    for (let i = 0; i < 24; i++) { const d = (lo + hi) / 2; c.position.copy(mid).addScaledVector(dir, d); c.lookAt(mid); c.updateMatrixWorld(); let fits = true; for (const x of [x0, x1]) for (const z of [z0, z1]) for (const h of [0, CUT]) { P.set(x, y + h, z).project(c); if (Math.abs(P.x) > 0.94 || Math.abs(P.y) > 0.9) fits = false; } if (fits) hi = d; else lo = d; }
    return { p: mid.clone().addScaledVector(dir, hi), t: mid };
  }
  function fade(k) { // k: how much of the main floor is there. It lifts off to show the level under it
    for (const m of floors.main.userData.mats) { const see = k < 1 || m.userData.o < 1; if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; } m.opacity = m.userData.o * k; m.depthWrite = k > 0.6 && m.userData.o === 1; }
    floors.main.position.y = (1 - k) * 2.5; floors.main.visible = k > 0.01; floors.low.visible = k < 0.99;
    dirty = true;
  }
  let up = now === 'low' ? 0 : 1; fade(up);
  const shade = () => { renderer.shadowMap.needsUpdate = true; dirty = true; };
  function show(v) {
    if (v === 'in' && place.WALK) return stepIn();
    if (!(v in VIEWS)) return; wants = false; if (walk) { swap(() => { walk.leave(); walk = null; const f = framed(v); cam.position.copy(f.p).lerp(f.t, 0.45); ctl.target.copy(f.t); }); } now = v; touched = false; const to = framed(v), p = cam.position.clone(), t = ctl.target.clone(), u0 = up, u1 = v === 'low' ? 0 : 1, s = performance.now(); ctl.enabled = false; floors.low.visible = floors.main.visible = true;
    anim = (n) => { const k = Math.min(1, (n - s) / 620), e = 1 - (1 - k) ** 3; cam.position.lerpVectors(p, to.p, e); ctl.target.lerpVectors(t, to.t, e); if (u0 !== u1) { up = u0 + (u1 - u0) * e; fade(up); } dirty = true; if (k === 1) { up = u1; fade(up); anim = null; ctl.enabled = true; shade(); } };
  }
  /* ---------- Stepping inside. The picture you were looking at fades over the new one ---------- */
  let walkUp = null, wants = false; const hint = place.WALK && Object.assign(document.createElement('p'), { className: 'j3-hint on', textContent: 'Tap a room to step inside' }); if (hint) stage.append(hint);
  function swap(change) {
    const v = document.createElement('canvas'); v.className = 'j3-veil'; v.width = canvas.width; v.height = canvas.height; draw(); v.getContext('2d').drawImage(canvas, 0, 0); stage.append(v); v.addEventListener('animationend', () => v.remove());
    change(); tags.classList.toggle('off', !!walk); hint?.classList.toggle('on', !walk); dirty = true; shade();
  }
  function stepIn(room) { // room: its name; none = where you last stood
    if (walk) { if (room) walk.go(room); return Promise.resolve(); }
    wants = true; anim = null; ctl.enabled = true;
    walkUp ||= import('./walk3d.js').then((m) => m.makeWalk({ stage, renderer, place, LOOK, phone, built: construct(place.WALK.high, true) })).catch(() => { walkUp = null; });
    return walkUp.then((w) => {
      if (!w) { if (wants) { wants = false; onView?.('main'); hint.textContent = 'That didn’t load. Tap a room to try again'; } return; }
      if (!wants || walk) return; const at = w.stand(room), p = cam.position.clone(), t = ctl.target.clone(), s = performance.now(), far = W > 1 && raf && t.lengthSq() + p.lengthSq() > 0; touched = true; ctl.enabled = false;
      const land = () => { anim = null; if (!wants) { ctl.enabled = true; return; } swap(() => { walk = w; w.enter(W, H); }); };
      if (!far) return land();
      anim = (n) => { const k = Math.min(1, (n - s) / 480), e = k * k * (3 - 2 * k); cam.position.lerpVectors(p, new THREE.Vector3(at.x, 3.2, at.z), e); ctl.target.lerpVectors(t, new THREE.Vector3(at.x, 0, at.z + 0.01), e); dirty = true; if (k === 1) land(); }; // down through the open top of the room
    });
  }
  if (place.WALK) { // a tap on a room, seen from above
    let d = null; canvas.addEventListener('pointerdown', (e) => { d = walk || !e.isPrimary ? null : [e.clientX, e.clientY, e.timeStamp]; });
    canvas.addEventListener('pointerup', (e) => {
      if (!d || walk || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 7 || e.timeStamp - d[2] > 400) return; const b = canvas.getBoundingClientRect(), px = e.clientX - b.left, py = e.clientY - b.top, tag = labels.find(({ r }) => r && px > r[0] && px < r[2] && py > r[1] && py < r[3]); // its label counts too
      P.set((px / b.width) * 2 - 1, 1 - (py / b.height) * 2, 0.5).unproject(cam).sub(cam.position); const k = -cam.position.y / P.y, x = cam.position.x + P.x * k, z = cam.position.z + P.z * k;
      const room = ROOMS.find((r) => r[0] in place.WALK.spots && (tag ? r[0] === tag.n : x > r[2] - 0.1 && x < r[4] + 0.1 && z > r[3] - 0.1 && z < r[5] + 0.1)); if (room) { onView?.('in'); stepIn(room[0]); }
    });
  }
  function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (w === W && h === H)) return; W = w; H = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); sign = null; if (hint && W < H) { const a = hint.getBoundingClientRect(), b = stage.getBoundingClientRect(); sign = [a.left - b.left, a.top - b.top, a.right - b.left, a.bottom - b.top]; } if (!touched) { const f = framed(now); anim = null; ctl.enabled = true; up = now === 'low' ? 0 : 1; fade(up); cam.position.copy(f.p); ctl.target.copy(f.t); } walk?.size(W, H); shade(); }
  const paint = () => { scene.background = new THREE.Color(dark.matches ? '#22252a' : '#e6e9ed'); dirty = true; }; paint(); dark.addEventListener('change', paint);
  ctl.addEventListener('start', () => { touched = true; }); ctl.addEventListener('change', () => { dirty = true; });
  const ro = new ResizeObserver(size); ro.observe(stage);
  const draw = () => { if (walk) renderer.render(walk.scene, walk.cam); else { renderer.render(scene, cam); placeLabels(); } };
  function loop(n) { raf = requestAnimationFrame(loop); anim?.(n); if (walk) { if (walk.tick(n)) dirty = true; } else ctl.update(); if (dirty) { dirty = false; draw(); } }
  const start = () => { if (!raf) { size(); dirty = true; raf = requestAnimationFrame(loop); } }, stop = () => { cancelAnimationFrame(raf); raf = 0; };
  function dispose() { // another place's model takes over the popup
    stop(); wants = false; walkUp?.then((w) => w?.dispose()); hint?.remove(); stage.querySelectorAll('.j3-veil').forEach((n) => n.remove()); ro.disconnect(); dark.removeEventListener('change', paint); ctl.dispose();
    scene.traverse((o) => { o.geometry?.dispose(); if (o.material) { o.material.map?.dispose(); o.material.dispose(); } }); sun.shadow.map?.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove(); tags.remove();
  }
  start(); if (view === 'in' && place.WALK) stepIn();
  return { show, start, stop, dispose, cam, ctl, scene, views: VIEWS, walk: () => walkUp, canvas, floors, solids: blocks, spots: place.SPOTS || [], view: () => now, redraw: shade };
}
