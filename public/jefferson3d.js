/* 259 Jefferson St #1A in 3D: a clean model in the look of the 14 Harrison tab, rebuilt from the Polycam scan of Dec 22, 2026. Opens in a popup from the 3D button on its card.
   Metres. x across the building, z from the back wall (low) to the street (high), y = 0 is the main floor. View only. */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildShape } from './h3d-furniture.js';

const CUT = 1.1, YARD = -1.2, DOWN = -2.6; // CUT: walls are drawn this high, like the 14 Harrison overview
const VIEWS = { main: [0.4, -1.6, 3.7, 15.1, 0], low: [0.3, -0.9, 3.65, 14.6, DOWN], yard: [-3.9, -14.8, 3.6, -1.5, YARD] }; // what each view frames: x0, z0, x1, z1, height
const ROOMS = [ // name, view, x0, z0, x1, z1 (inside sizes); most important first: when two labels would touch, the later one steps aside. ~ = partly scanned
  ['Living room', 'main', 0.12, 1.88, 3.65, 6.11], ['Rear bedroom', 'main', 0.51, -1.25, 3.65, 1.76], ['Front bedroom', 'main', 0.67, 11.98, 3.65, 14.8], ['Kitchen', 'main', 0.64, 6.11, 2.43, 8.86], ['Bathroom', 'main', 2.06, 8.91, 3.5, 11.1], ['Entry', 'main', 0.97, 10.15, 2.0, 11.94, 1], ['Closet', 'main', 2.06, 11.24, 3.65, 11.92, 1], ['Stairs down', 'main', 2.65, 6.2, 3.65, 8.86, 1],
  ['Rec room', 'low', 0.35, -0.87, 3.58, 5.98], ['Lower room', 'low', 1.0, 10.39, 3.35, 13.29], ['Half bath', 'low', 0.38, 6.06, 1.86, 7.46], ['Stairs up', 'low', 2.7, 6.2, 3.65, 8.8, 1], ['Not scanned', 'low', 0.35, 5.14, 1.28, 5.98, 1],
  ['Backyard (shared)', 'yard', -3.9, -14.8, 3.5, -1.56],
];
const ftin = (m) => { const i = Math.round(m / 0.0254); return `${Math.floor(i / 12)}′${i % 12}″`; };

export function mount(stage, { view = 'main' } = {}) {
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
    wall: '#efece5', trim: '#fbfaf7', cream: '#ebe5cb', dark: '#3a3836', conc: '#9b9992', pane: '#a9c6d6', brass: '#c9a24b', brick: '#a9695c', panel: '#6b3420', moss: '#8d917c', glass: { color: '#bfdcec', transparent: true, opacity: 0.35, depthWrite: false }, thing: { vertexColors: true },
    wood: { map: tex(512, 0.72, 2.4, (g, s) => { for (let i = 0; i < 9; i++) for (let j = -1; j < 3; j++) { const w = s / 9, y = (j + (i * 0.37) % 1) * s * 0.5; g.fillStyle = `hsl(${25 + rand() * 6} ${46 + rand() * 8}% ${41 + rand() * 7}%)`; g.fillRect(i * w, y, w, s * 0.5); g.fillStyle = 'rgba(60,30,10,.35)'; g.fillRect(i * w, y, w, 2); g.fillRect(i * w, y, 1.5, s * 0.5); for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(70,35,10,${rand() * 0.1})`; g.fillRect(i * w + rand() * w, y, 1.5, s * 0.5); } } }) },
    leaves: { map: tex(512, 2.6, 2.6, (g, s) => { g.fillStyle = '#5f5a3c'; g.fillRect(0, 0, s, s); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#a98d4c', '#8a6d3a', '#7c7146', '#6d6a3a', '#75572f', '#58602f'][i % 6]; g.save(); g.translate(rand() * s, rand() * s); g.rotate(rand() * 6.3); g.fillRect(-5, -2.5, 6 + rand() * 6, 3 + rand() * 3); g.restore(); } }) },
    siding: { map: tex(64, 0.4, 0.4, (g, s) => { g.fillStyle = '#e6e5df'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(70,65,50,.4)'; g.fillRect(0, 0, s, 3); g.fillRect(0, s / 2, s, 3); }) },
    fence: { map: tex(256, 1.5, 3, (g, s) => { g.fillStyle = '#5b5046'; g.fillRect(0, 0, s, s); for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(25 12% ${24 + rand() * 14}%)`; g.fillRect((i * s) / 12, 0, s / 12 - 2, s); } }) },
    btile: { map: tiles('#b59f86', '#8f7a63', 0.3) }, ltile: { map: tiles('#c3beb2', '#9d988c', 0.6) },
  };

  /* ---------- Building blocks ---------- */
  const parts = { main: {}, low: {}, stairs: {} }; let F = parts.main, base = 0;
  const add = (m, g) => { (F[m] ||= []).push(g); };
  function put(m, x0, y0, z0, x1, y1, z1) {
    if (x1 - x0 < 0.002 || y1 - y0 < 0.002 || z1 - z0 < 0.002) return;
    const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2 + base, (z0 + z1) / 2), p = b.attributes.position, n = b.attributes.normal, uv = b.attributes.uv;
    for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > 0.5 ? uv.setXY(i, p.getX(i), p.getZ(i)) : Math.abs(n.getX(i)) > 0.5 ? uv.setXY(i, p.getZ(i), p.getY(i)) : uv.setXY(i, p.getX(i), p.getY(i)); // textures in real metres
    add(m, b);
  }
  /* A wall along x or z, a..b, at line c, with openings [from, to, bottom, top, kind], cut at CUT. */
  function wall(dir, c, a, b, holes = [], { t = 0.1, mat = 'wall', cut = CUT } = {}) {
    const one = (u0, u1, y0, y1, m = mat, h = t / 2) => { y1 = Math.min(y1, cut); if (y1 > y0 && u1 > u0) dir === 'x' ? put(m, u0, y0, c - h, u1, y1, c + h) : put(m, c - h, y0, u0, c + h, y1, u1); };
    let u = a;
    for (const [h0, h1, y0, y1, kind] of [...holes, [b, b, 0, 0]]) {
      one(u, h0, 0, 9); one(h0, h1, 0, y0); one(h0, h1, y1, 9);
      if (kind) { const e = 0.05, hh = t / 2 + 0.015; one(h0 - e, h0, y0, y1 + e, 'trim', hh); one(h1, h1 + e, y0, y1 + e, 'trim', hh); one(h0 - e, h1 + e, y1, y1 + e, 'trim', hh); if (kind === 'win') { one(h0 - e, h1 + e, y0 - 0.04, y0, 'trim', hh + 0.03); one(h0, h1, y0, y1, 'glass', 0.006); } }
      u = h1;
    }
  }
  /* A door leaf from its hinge, pointing dx, dz, cut like the walls. */
  function leaf(x, z, w, dx, dz, m = 'trim', panes = 0) {
    const a = Math.atan2(-dz, dx), at = (g, k) => add(k, g.rotateY(a).translate(x, base + 0.005, z)), box = (x0, x1, y0, y1, t, k) => at(new THREE.BoxGeometry(x1 - x0, y1 - y0, t).translate((x0 + x1) / 2, (y0 + y1) / 2, 0), k);
    box(0, w, 0, CUT, 0.045, m); at(new THREE.SphereGeometry(0.032, 10, 8).scale(1, 1, 2.6).translate(w - 0.07, 1, 0), 'brass');
    for (let i = 0; i < panes; i++) for (let j = 0; j < 3; j++) { const s = (w - 0.2) / panes; box(0.1 + i * s + 0.015, 0.1 + (i + 1) * s - 0.015, 0.2 + j * 0.3, 0.46 + j * 0.3, 0.052, 'pane'); }
  }
  const thing = (shape, w, d, h, color, x, z, r = 0, y = 0) => { const g = buildShape(shape, w, h, d, color).rotateY((r * Math.PI) / 180).translate(x, base + y, z); for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k); add('thing', g.index ? g.toNonIndexed() : g); }; // inches

  /* ---------- Main floor ---------- */
  wall('z', 3.7, -1.25, 8.86); wall('z', 3.7, 8.86, 14.8); wall('z', 0.46, -1.25, 1.76); wall('z', 0.07, 1.76, 5.4); wall('x', 5.35, 0.12, 0.64); wall('z', 0.59, 5.4, 10.2); wall('x', 10.15, 0.64, 0.97);
  wall('z', 0.92, 10.2, 11.92, [[10.77, 11.72, 0, 2.45, 'door']]); wall('z', 0.62, 11.92, 14.8);
  wall('x', 1.82, 0.12, 3.65, [[1.1, 2.9, 0, 2.42, 'door']], { t: 0.12 });
  wall('x', 11.96, 0.67, 3.65, [[1.05, 1.95, 0, 2.45, 'door'], [2.2, 3.4, 0, 2.45, 'door']], { t: 0.08 });
  wall('x', 11.17, 2.06, 3.65, [], { t: 0.13 }); wall('z', 2.03, 8.86, 11.92, [[9.4, 10.15, 0, 2.05, 'door']], { t: 0.06 }); wall('x', 8.885, 2.06, 3.65, [], { t: 0.05 }); wall('z', 3.575, 8.91, 11.105, [], { t: 0.15 });
  wall('z', 2.54, 6.11, 8.86, [], { t: 0.2 });
  wall('x', 14.95, 0.57, 3.75, [[0.88, 3.5, 0.77, 2.2, 'win']], { t: 0.3 }); for (const x of [1.63, 2.77]) put('dark', x - 0.04, 0.77, 14.92, x + 0.04, CUT, 14.98);
  const BACK = [[1.12, 1.9, 0, 2.35, 'door'], [2.68, 3.35, 0.65, 2.3, 'win']];
  wall('x', -1.39, 0.41, 3.75, BACK, { t: 0.28 }); wall('x', -1.54, 0.41, 3.75, BACK.map((h) => h.slice(0, 4)), { t: 0.02, mat: 'siding' }); wall('x', -1.43, -4, 0.41, [], { t: 0.24, mat: 'siding' });
  put('siding', -4, YARD, -1.55, 3.75, 0, -1.31);
  for (const [x0, z0, x1, z1] of [[0.41, -1.31, 3.75, 1.82], [0.02, 1.82, 3.75, 5.35], [0.54, 5.35, 3.75, 6.2], [0.54, 6.2, 2.65, 8.86], [0.54, 8.86, 3.75, 15.1]]) put('wood', x0, -0.06, z0, x1, 0, z1);
  put('btile', 2.06, 0, 8.91, 3.5, 0.008, 11.1);
  leaf(1.12, -1.25, 0.76, -0.2, 0.98, 'trim', 3); leaf(1.1, 1.82, 0.89, 0.99, 0.15, 'trim', 3); leaf(2.9, 1.82, 0.89, -0.35, -0.94, 'trim', 3); // yard door; the French doors
  leaf(0.92, 11.72, 0.95, 0, -1, 'cream'); leaf(1.05, 12.0, 0.88, -0.36, 0.93); leaf(2.2, 12.0, 0.58, 0.8, 0.6); leaf(3.4, 12.0, 0.58, -0.05, 1); leaf(2.06, 10.15, 0.74, 0.4, -0.92);
  put('panel', 1.78, 0, 6.11, 2.43, 2.1, 6.14);
  thing('fridge', 24, 25, 66, '#26272a', 2.11, 6.45, -90); thing('sinkcounter', 47, 24, 36, '#8a5a3c', 2.125, 7.36, -90); thing('stove', 30, 25, 36, '#c9ccd0', 2.11, 8.36, -90); thing('upper', 47, 12, 27, '#f3f1ec', 2.275, 7.36, -90, 1.4);
  thing('toilet', 15, 27, 29, '#f7f7f5', 3.155, 9.3, -90); thing('vanity', 27, 19, 33, '#2e2a28', 3.255, 10.03, -90); thing('tub', 56, 27, 18, '#f4f3ef', 2.78, 10.745);
  // yard: concrete by the house, dirt and leaves behind it, fences, the steps down from the bedroom door and the neighbor's
  base = YARD; put('moss', -3.9, -0.08, -5.2, 3.5, 0, -1.55); put('leaves', -3.9, -0.08, -14.85, 3.5, 0, -5.2);
  wall('z', 3.54, -14.85, -1.56, [], { t: 0.08, mat: 'fence', cut: 1.35 }); wall('z', -3.94, -14.85, -1.56, [], { t: 0.08, mat: 'fence', cut: 1.35 }); wall('x', -14.89, -3.98, 3.58, [], { t: 0.08, mat: 'fence', cut: 1.35 });
  for (const [x0, x1] of [[0.95, 2.1], [-1.75, -0.7]]) {
    put('brick', x0, 0, -2.5, x1, 1.14, -1.56); for (let i = 0; i < 4; i++) put('brick', x0, 0, -2.78 - i * 0.28, x1, 0.912 - i * 0.228, -2.5 - i * 0.28);
    for (const x of [x0, x1 - 0.03]) { put('dark', x, 0, -3.62, x + 0.03, 0.95, -3.59); put('dark', x, 1.14, -2.5, x + 0.03, 2, -2.47); put('dark', x, 1.97, -2.5, x + 0.03, 2, -1.56); add('dark', new THREE.BoxGeometry(0.03, 0.03, Math.hypot(1.12, 1.04)).rotateX(-Math.atan2(1.04, 1.12)).translate(x + 0.015, base + 1.465, -3.045)); }
  }

  /* ---------- The stairs, seen from both floors: 13 steps ---------- */
  F = parts.stairs; base = DOWN; const N = 13, RUN = 2.4 / N;
  for (let i = 0; i < N - 1; i++) put('wood', 2.7, 0, 6.2 + i * RUN, 3.63, 2.6 - (i + 1) * 0.2, 6.2 + (i + 1) * RUN);

  /* ---------- Lower level. The scan drifted about 16 inches sideways on the way down; it is lined up again by the stairs ---------- */
  F = parts.low;
  wall('x', -0.92, 0.25, 2.62, [[1.5, 2.3, 1.52, 1.85, 'win']], { cut: 2.05 }); // the one wall left taller: its only window is up high
  wall('z', 2.67, -0.97, 0.18); wall('x', 0.13, 2.72, 3.63); wall('z', 3.68, 0.08, 8.8); wall('z', 0.3, -0.87, 7.46);
  wall('x', 5.09, 0.35, 1.28, [[0.42, 1.17, 0, 2, 'door']]); wall('z', 1.33, 5.04, 5.98); wall('x', 6.02, 0.35, 1.93, [], { t: 0.08 }); wall('x', 6.02, 2.69, 3.63, [], { t: 0.08 });
  wall('z', 1.895, 6.06, 10.39, [[6.87, 7.44, 0, 2, 'door']], { t: 0.07 }); wall('z', 2.665, 6.06, 8.8, [], { t: 0.07 }); wall('x', 7.5, 0.25, 1.86, [], { t: 0.08 });
  wall('x', 8.84, 3.4, 3.73, [], { t: 0.08 }); wall('z', 3.4, 8.88, 14.6); wall('x', 10.35, 0.9, 1.86, [], { t: 0.08 }); wall('z', 0.95, 10.39, 13.29);
  wall('x', 13.34, 0.9, 3.35, [[1.07, 1.85, 0, 2, 'door'], [2.8, 3.28, 0, 2, 'door']]); wall('z', 2.7, 13.39, 14.6); wall('x', 14.65, 2.65, 3.45);
  for (const [x0, z0, x1, z1] of [[0.25, -0.97, 2.72, 0.08], [0.25, 0.08, 3.73, 6.06], [0.25, 6.06, 1.86, 7.54], [1.86, 6.06, 3.73, 8.88], [1.86, 8.88, 3.45, 10.31], [0.9, 10.31, 3.45, 13.39], [2.65, 13.39, 3.45, 14.7]]) put('ltile', x0, -0.06, z0, x1, 0, z1);
  leaf(0.42, 5.09, 0.75, 1, 0, 'dark'); leaf(1.86, 6.87, 0.56, -0.2, -0.98); leaf(1.07, 13.34, 0.78, 1, 0); leaf(3.28, 13.29, 0.47, 0, -1);
  thing('toilet', 15, 27, 29, '#f7f7f5', 0.72, 6.5, 90); thing('vanity', 16, 15, 32, '#9a6a35', 0.57, 7.22, 90);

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
  const labels = ROOMS.map(([n, v, x0, z0, x1, z1, plain]) => { const el = document.createElement('div'); el.className = 'j3-tag'; const b = document.createElement('b'); b.textContent = n; el.append(b); if (!plain) { const s = document.createElement('span'); s.textContent = `${ftin(x1 - x0)} × ${ftin(z1 - z0)}`; el.append(s); } tags.append(el); return { el, v, at: new THREE.Vector3((x0 + x1) / 2, VIEWS[v][4] + 0.3, (z0 + z1) / 2) }; });
  const P = new THREE.Vector3(); let W = 1, H = 1;
  function placeLabels() {
    const taken = [];
    for (const l of labels) {
      l.w ||= l.el.offsetWidth; l.h ||= l.el.offsetHeight; P.copy(l.at).project(cam); const x = ((P.x + 1) / 2) * W, y = ((1 - P.y) / 2) * H, r = [x - l.w / 2 - 3, y - l.h / 2 - 3, x + l.w / 2 + 3, y + l.h / 2 + 3];
      const on = (now === 'low') === (l.v === 'low') && P.z < 1 && r[0] > 0 && r[2] < W && r[1] > 0 && r[3] < H && !taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
      if (on) taken.push(r); l.el.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; l.el.classList.toggle('on', on);
    }
  }

  /* ---------- Camera and switching ---------- */
  let now = view in VIEWS ? view : 'main', dirty = true, raf = 0, anim = null, touched = false;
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
    if (!(v in VIEWS)) return; now = v; touched = false; const to = framed(v), p = cam.position.clone(), t = ctl.target.clone(), u0 = up, u1 = v === 'low' ? 0 : 1, s = performance.now(); ctl.enabled = false; floors.low.visible = floors.main.visible = true;
    anim = (n) => { const k = Math.min(1, (n - s) / 620), e = 1 - (1 - k) ** 3; cam.position.lerpVectors(p, to.p, e); ctl.target.lerpVectors(t, to.t, e); if (u0 !== u1) { up = u0 + (u1 - u0) * e; fade(up); } dirty = true; if (k === 1) { up = u1; fade(up); anim = null; ctl.enabled = true; shade(); } };
  }
  function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (w === W && h === H)) return; W = w; H = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (!touched) { const f = framed(now); anim = null; ctl.enabled = true; up = now === 'low' ? 0 : 1; fade(up); cam.position.copy(f.p); ctl.target.copy(f.t); } shade(); }
  const paint = () => { scene.background = new THREE.Color(dark.matches ? '#22252a' : '#e6e9ed'); dirty = true; }; paint(); dark.addEventListener('change', paint);
  ctl.addEventListener('start', () => { touched = true; }); ctl.addEventListener('change', () => { dirty = true; });
  const ro = new ResizeObserver(size); ro.observe(stage);
  function loop(n) { raf = requestAnimationFrame(loop); anim?.(n); ctl.update(); if (dirty) { dirty = false; renderer.render(scene, cam); placeLabels(); } }
  const start = () => { if (!raf) { size(); dirty = true; raf = requestAnimationFrame(loop); } }, stop = () => { cancelAnimationFrame(raf); raf = 0; };
  start();
  return { show, start, stop, cam, scene, views: VIEWS };
}
