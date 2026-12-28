/* Furniture in the 22 Starr 3D tab: add from the 14 Harrison catalog, drag, turn, resize, color, copy, delete, on both floors and outside.
   Saved in the site's shared edits as edits.starr = { id: JSON text } (null = deleted), never in edits.h3d: 14H Buy reads that one.
   Metres in the room, inches for the furniture. x across, z toward the street. Quarter turns only, so everything is a plain box when it is checked against walls. */
import * as THREE from 'three';
import { CATALOG, KIND, LOOKS, SHAPES, INCH, buildShape, levels } from './h3d-furniture.js';
import { parseLen } from './h3d-size.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (v) => Math.round(v * 1000) / 1000, num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), ft = (v) => { const t = Math.round(v), f = Math.floor(t / 12); return `${f ? f + '′' : ''}${t - f * 12}″`; };
const set = (s) => new Set(s.split(' '));
const NOT_HERE = set('person freddy jacket hoodie lights tarp ceillight pendant watertube rippler curtains blinds windowac showercurtain'); // these need 14 Harrison's own doors, ceilings, windows or people
const WALL = new Set([...KIND.wall, ...set('tv screen upper ledge wallmirror roundmirror darts sconce globe utensils panrack')]); // hangs on a wall
const FLAT = set('rug roundrug'); // things stand on it, nothing bumps into it
const SMALL = new Set([...KIND.small, ...KIND.light, ...set('papertowel tissue foodbox shoes pocket colander sauce dishsoap sponges airfryer crock cups bowl bowls chips cereal cookies popcorn snackjar griddle induction dishrack spice spinrack pots pot pan microwave toaster coffee kettle knives tvstandup laptop keyboard projector books plates mugs folded crate beers soundbar satellite ampbox minibin plant basket lamp')]); // goes on top of things
const HOSTS = set('table round plastic island desk ldesk standing dresser nightstand console shelf cubes counter sinkcounter vanity wardrobe bench box cart stove washer dishwasher fridge minifridge ottoman stool cooler trunk filecab sofatable bed softbed poker pool wire picnic sofa'); // has a top to put things on
const SEATS = set('chair office stool foldchair barchair bench patiochair campchair'), TABLES = set('table round plastic island desk ldesk standing poker picnic'); // chairs slide under tables
const COLORS = ['#f3f1ec', '#c9c2b4', '#8c8f86', '#474b55', '#1f2023', '#9a6b3f', '#c99c62', '#4f7a45', '#3d5a7c', '#b5483a'], MAX = 200;
const CATS = Object.entries(CATALOG).map(([k, l]) => [k, l.filter((t) => !NOT_HERE.has(t.s))]).filter(([, l]) => l.length), ALL = CATS.flatMap(([cat, l]) => l.map((t) => ({ ...t, cat })));
const I = (d) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = { plus: I('<path d="M12 5v14M5 12h14"/>'), turn: I('<path d="M20 11a8 8 0 1 0-2.3 6"/><path d="M20 4v7h-7"/>'), copy: I('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V6a2 2 0 0 1 2-2h8"/>'), trash: I('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'), size: I('<path d="M4 9V4h5M20 15v5h-5M4 4l7 7M20 20l-7-7"/>'), shut: I('<path d="M6 6l12 12M18 6 6 18"/>'), back: I('<path d="m15 5-7 7 7 7"/>'), chev: I('<path d="m6 9 6 6 6-6"/>') };

/* The saved form. Anyone can write to the shared state, so everything read back is checked. */
function unpack(v) {
  let o; try { o = JSON.parse(v); } catch { return null; }
  if (!o || typeof o !== 'object' || !Object.hasOwn(SHAPES, o.s) || NOT_HERE.has(o.s)) return null;
  return { n: (typeof o.n === 'string' && o.n.slice(0, 40)) || 'Object', s: o.s, x: num(o.x, -8, 5, 0), z: num(o.z, -13, 8, 0), y: num(o.y, 0, 130, 0), r: (Math.round(num(o.r, 0, 360, 0) / 90) * 90) % 360, w: num(o.w, 0.5, 240, 24), d: num(o.d, 0.5, 240, 24), h: num(o.h, 0.1, 160, 24), c: /^#[0-9a-f]{6}$/i.test(o.c) ? o.c : '#b9a078', l: o.l === 1 ? 1 : 0 };
}
const pack = ({ n, s, x, z, y, r, w, d, h, c, l }) => JSON.stringify({ n, s, x: rnd(x), z: rnd(z), ...(y ? { y: rnd(y) } : {}), ...(r ? { r } : {}), w, d, h, c, ...(l ? { l } : {}) });

export function furnish({ model: M, stage, panel, dock, api, goFloor }) {
  const { floors, solids, spots, ctl, cam, canvas } = M;
  let items = {}, sel = null, drag = null, down = null;

  /* ---------- Where things fit ---------- */
  const level = () => (M.view() === 'low' ? 1 : 0), spotAt = (l, x, z) => spots.find((p) => p[0] === l && x >= p[2] && x <= p[4] && z >= p[3] && z <= p[5]);
  const baseOf = (o) => spotAt(o.l, o.x, o.z)?.[6] ?? (o.l ? spots.find((p) => p[0] === 1)[6] : 0), roomOf = (o) => spotAt(o.l, o.x, o.z)?.[1] || (o.l ? 'Lower level' : 'Main floor');
  const box = (o) => { const [a, b] = (o.r % 180 ? [o.d, o.w] : [o.w, o.d]).map((v) => (v * INCH) / 2), y = baseOf(o) + o.y * INCH; return { x0: o.x - a, x1: o.x + a, z0: o.z - b, z1: o.z + b, y0: y, y1: y + o.h * INCH }; };
  const over = (a, b, e = 0.005) => Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0) > e && Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0) > e && Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0) > 0.03;
  const built = [0, 1].map((l) => solids.filter((s) => s.part !== (l ? 'main' : 'low'))); // the lower level's ceiling and the lining of the stairwell belong to the main floor
  const inPlace = (o) => { // the whole footprint is over floor, not over the stairs, the pit or the neighbors
    const b = box(o), nx = Math.max(1, Math.ceil((b.x1 - b.x0) / 0.3)), nz = Math.max(1, Math.ceil((b.z1 - b.z0) / 0.3)), e = 0.012;
    for (let i = 0; i <= nx; i++) for (let j = 0; j <= nz; j++) if (!spotAt(o.l, clamp(b.x0 + ((b.x1 - b.x0) * i) / nx, b.x0 + e, b.x1 - e), clamp(b.z0 + ((b.z1 - b.z0) * j) / nz, b.z0 + e, b.z1 - e))) return false;
    return true;
  };
  const passes = (a, b) => FLAT.has(a.s) || FLAT.has(b.s) || (SEATS.has(a.s) && TABLES.has(b.s)) || (SEATS.has(b.s) && TABLES.has(a.s));
  const others = (o, skip) => Object.entries(items).filter(([id, p]) => !skip.has(id) && p.l === o.l && !passes(o, p)).map(([, p]) => box(p));
  function pushOut(o, blocks) { // slide off whatever it is in, the shortest way; false when it can't get clear
    for (let i = 0; i < 12; i++) {
      const b = box(o), s = blocks.find((q) => over(b, q)); if (!s) return inPlace(o);
      const [x, z] = [[s.x0 - b.x1, s.x1 - b.x0], [s.z0 - b.z1, s.z1 - b.z0]].map((p) => p.reduce((m, v) => (Math.abs(v) < Math.abs(m) ? v : m)));
      if (Math.abs(x) < Math.abs(z)) o.x += x + Math.sign(x) * 0.001; else o.z += z + Math.sign(z) * 0.001;
    }
    return false;
  }
  const topOf = (o) => levels(o).filter((q) => !q[2]).at(-1)?.[0] ?? o.h, within = (b, x, z) => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1;
  function hostOf(o, skip) { // the highest table, shelf or counter under it
    if (!SMALL.has(o.s)) return null; const base = baseOf(o), l = [];
    for (const [id, p] of Object.entries(items)) if (!skip.has(id) && p.l === o.l && HOSTS.has(p.s) && !WALL.has(p.s)) l.push([box(p), p.y + topOf(p)]);
    for (const s of built[o.l]) if (HOSTS.has(s.k)) l.push([s, s.k === 'stove' ? 36 : (s.y1 - base) / INCH]);
    return l.filter(([b, y]) => within(b, o.x, o.z) && y < 75 && Math.min(o.w, o.d) * INCH <= Math.max(b.x1 - b.x0, b.z1 - b.z0) + 0.05).sort((a, b) => b[1] - a[1])[0] || null;
  }
  function hang(o, x, z) { // back against the nearest wall with room for it
    let best = null; const mid = baseOf({ ...o, x, z }) + (o.y + o.h / 2) * INCH, w = o.w * INCH, out = (o.d * INCH) / 2 + 0.006;
    for (const s of built[o.l]) {
      if (s.k !== 'wall' || s.y0 > mid || s.y1 < mid) continue; const alongX = s.x1 - s.x0 > s.z1 - s.z0, [a0, a1] = alongX ? [s.x0, s.x1] : [s.z0, s.z1]; if (a1 - a0 < w) continue;
      for (const n of [-1, 1]) {
        const c = (alongX ? (n < 0 ? s.z0 : s.z1) : n < 0 ? s.x0 : s.x1) + n * out, u = clamp(alongX ? x : z, a0 + w / 2, a1 - w / 2), q = { ...o, x: alongX ? u : c, z: alongX ? c : u, r: alongX ? (n > 0 ? 0 : 180) : n > 0 ? 90 : 270 }, far = Math.hypot(q.x - x, q.z - z);
        if ((!best || far < best.far) && spotAt(o.l, q.x, q.z) && spotAt(o.l, q.x + (alongX ? 0 : n * 0.15), q.z + (alongX ? n * 0.15 : 0))) best = { q, far };
      }
    }
    return best?.q || null;
  }
  function settle(o, x, z, skip = new Set(), loose = true) { // the closest it can really stand to x, z; null when it can't. loose: rather overlap other furniture than refuse
    if (WALL.has(o.s) && o.y > 0) return hang(o, x, z);
    const q = { ...o, x, z, y: 0 }, host = hostOf(q, skip);
    if (host) { q.y = Math.round(host[1] * 100) / 100; const [a, b] = q.r % 180 ? [q.d, q.w] : [q.w, q.d], h = host[0]; for (const [k, lo, hi, s] of [['x', h.x0, h.x1, a], ['z', h.z0, h.z1, b]]) { const m = Math.min((s * INCH) / 2, (hi - lo) / 2); q[k] = clamp(q[k], lo + m, hi - m); } return q; }
    for (const blocks of loose ? [[...built[o.l], ...others(o, skip)], built[o.l]] : [[...built[o.l], ...others(o, skip)]]) { const t = { ...q }; if (pushOut(t, blocks)) return t; }
    return null;
  }
  function findSpot(o, x, z, reach = 8) { // the nearest free place, looking around in growing circles
    for (const r of o.w === o.d || (WALL.has(o.s) && o.y > 0) ? [0] : [0, 90]) for (let R = 0; R < reach; R += 0.25) for (let i = 0, n = Math.max(1, Math.round(R * 14)); i < n; i++) {
      const a = (i / n) * Math.PI * 2, px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R; if (!spotAt(o.l, px, pz)) continue;
      const q = settle({ ...o, r: (o.r + r) % 360 }, px, pz, new Set(), false); if (q && Math.hypot(q.x - px, q.z - pz) < 0.6) return q;
    }
    return null;
  }
  const ridersOf = (id) => { const o = items[id], b = box(o), t = o.y + topOf(o); return HOSTS.has(o.s) ? Object.keys(items).filter((k) => k !== id && items[k].l === o.l && !WALL.has(items[k].s) && items[k].y > 0.4 && Math.abs(items[k].y - t) < 1.5 && within(b, items[k].x, items[k].z)) : []; };

  /* ---------- Drawing ---------- */
  const mats = Object.fromEntries(['main', 'low', 'both'].map((k) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true }); m.userData.o = 1; floors[k].userData.mats.push(m); return [k, m]; }));
  const things = new Map(), shapeOf = (o) => [o.s, o.w, o.h, o.d, o.c].join('|'), groupOf = (o) => (!o.l ? 'main' : roomOf(o) === 'Sunken patio' ? 'both' : 'low');
  const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), new THREE.LineBasicMaterial({ color: '#0a84ff', depthTest: false, transparent: true })); edge.renderOrder = 9; edge.visible = false; M.scene.add(edge);
  let raf = 0, last = 0;
  const goal = (o) => [o.x, baseOf(o) + o.y * INCH, o.z];
  function sync(quick) { // make the scene match `items`; things glide to where they now belong
    for (const [id, o] of Object.entries(items)) {
      let t = things.get(id); const key = shapeOf(o), g = groupOf(o);
      if (!t) { t = { m: new THREE.Mesh(), key: '', k: quick ? 1 : 0.6 }; t.m.castShadow = t.m.receiveShadow = true; t.m.userData.id = id; t.m.position.set(...goal(o)); t.m.rotation.y = (o.r * Math.PI) / 180; t.m.scale.setScalar(t.k); things.set(id, t); }
      if (t.key !== key) { t.m.geometry.dispose(); t.m.geometry = buildShape(o.s, o.w, o.h, o.d, o.c); t.key = key; }
      if (t.g !== g) { floors[g].add(t.m); t.m.material = mats[g]; t.g = g; }
      t.gone = false;
    }
    for (const [id, t] of things) if (!items[id]) t.gone = true;
    if (quick) for (const [id, t] of things) if (!t.gone) snap(id, t); wake();
  }
  const snap = (id, t) => { const o = items[id]; t.m.position.set(...goal(o)); t.m.rotation.y = (o.r * Math.PI) / 180; t.m.scale.setScalar(1); };
  function tick(now) {
    const k = 1 - Math.exp(-Math.min(60, now - last) / 60); last = now; let busy = false;
    for (const [id, t] of things) {
      const m = t.m, o = items[id], to = t.gone ? 0 : 1; m.scale.setScalar(m.scale.x + (to - m.scale.x) * k);
      if (t.gone) { if (m.scale.x < 0.05) { m.removeFromParent(); m.geometry.dispose(); things.delete(id); } else busy = true; continue; }
      const p = goal(o), a = (o.r * Math.PI) / 180 - m.rotation.y, turn = Math.atan2(Math.sin(a), Math.cos(a)); if (drag?.ids.has(id)) { m.position.set(...p); }
      else { m.position.x += (p[0] - m.position.x) * k; m.position.y += (p[1] - m.position.y) * k; m.position.z += (p[2] - m.position.z) * k; }
      m.rotation.y += turn * k; if (Math.hypot(p[0] - m.position.x, p[1] - m.position.y, p[2] - m.position.z) > 0.001 || Math.abs(turn) > 0.004 || Math.abs(1 - m.scale.x) > 0.004) busy = true; else snap(id, t);
    }
    const o = items[sel], t = things.get(sel); edge.visible = !!o && !!t && o.l === level(); if (edge.visible) { edge.position.copy(t.m.position); edge.rotation.y = t.m.rotation.y; edge.scale.set(o.w * INCH + 0.02, o.h * INCH + 0.02, o.d * INCH + 0.02); }
    M.redraw(); raf = busy || drag ? requestAnimationFrame(tick) : 0;
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(tick); } };

  /* ---------- Changes ---------- */
  const save = (ids) => api.save(Object.fromEntries([...ids].map((id) => [id, items[id] ? pack(items[id]) : null]))), after = () => { sync(); rows(); showDock(); };
  const newId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function read() { items = {}; for (const [id, v] of Object.entries(api.get())) { const o = typeof v === 'string' && unpack(v); if (o && Object.keys(items).length < MAX) items[id] = o; } }
  function add(t) {
    if (Object.keys(items).length >= MAX) { api.toast(`That is the most this can hold (${MAX})`); return null; }
    const l = level(), at = M.view() === 'yard' ? { x: -0.6, z: -9.6 } : ctl.target, o = { n: t.n, s: t.s, x: 0, z: 0, y: t.y || 0, r: t.r || 0, w: t.w, d: t.d, h: t.h, c: t.c, l }, on = items[sel];
    const q = (on && on.l === l && SMALL.has(o.s) && HOSTS.has(on.s) && settle(o, on.x, on.z)) || findSpot(o, at.x, at.z); if (!q) { api.toast(`No free spot for ${t.n} on this floor`); return null; }
    const id = newId(); items[id] = q; save([id]); select(id, true); after(); return id;
  }
  function turn(id) {
    const o = items[id]; if (WALL.has(o.s) && o.y > 0) return; const ids = ridersOf(id), skip = new Set([id, ...ids]), q = { ...o, r: (o.r + 90) % 360 }, t = o.y ? { ...q } : settle(q, o.x, o.z, skip); if (!t) { api.toast(`No room to turn ${o.n} there`); return; }
    for (const k of ids) { const p = items[k], dx = p.x - o.x, dz = p.z - o.z; items[k] = { ...p, x: t.x + dz, z: t.z - dx, r: (p.r + 90) % 360 }; } items[id] = t; save(skip); after(); fields();
  }
  function copy(id) { const o = items[id], q = o && findSpot({ ...o, y: WALL.has(o.s) ? o.y : 0 }, o.x + 0.3, o.z + 0.3); if (!q) { api.toast('No free spot for a copy on this floor'); return; } const k = newId(); items[k] = q; save([k]); select(k, true); after(); }
  function remove(id) { const o = items[id]; if (!o) return; const ids = ridersOf(id); delete items[id]; for (const k of ids) items[k] = settle({ ...items[k], y: 0 }, items[k].x, items[k].z, new Set(ids)) || { ...items[k], y: 0 }; save([id, ...ids]); select(null); after(); api.toast(`${o.n} deleted`, api.undo); }
  function resize(id, patch) { const o = items[id], q = { ...o, ...patch }, ids = ridersOf(id), t = o.y ? (WALL.has(o.s) ? hang(q, o.x, o.z) : q) : settle(q, o.x, o.z, new Set([id, ...ids])); if (!t) { api.toast('That size doesn’t fit there'); fields(); return; } const up = topOf(t) - topOf(o); items[id] = t; for (const k of ids) items[k] = { ...items[k], y: items[k].y + up }; save([id, ...ids]); after(); fields(); }

  /* ---------- Pointer: drag a thing to move it, anywhere else turns the view. With a finger, only the selected thing moves, so looking around never shifts the furniture ---------- */
  const ray = new THREE.Raycaster(), v2 = new THREE.Vector2(), v3 = new THREE.Vector3(), aim = (e) => { const r = canvas.getBoundingClientRect(); ray.setFromCamera(v2.set(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), cam); };
  const pick = (e) => { aim(e); const l = level(), h = ray.intersectObjects([...things.values()].filter((t) => !t.gone && items[t.m.userData.id]?.l === l).map((t) => t.m), false)[0]; return h ? { id: h.object.userData.id, at: h.point } : null; };
  const onPlane = (y) => ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), v3);
  function finish(ok) { if (!drag) return; const d = drag; drag = null; ctl.enabled = true; stage.classList.remove('editing', 'sf-drag'); if (d.moved) { if (ok) save(d.ids); else for (const [k, o] of d.was) items[k] = o; after(); fields(); } wake(); }
  stage.addEventListener('pointerdown', (e) => {
    if (e.target !== canvas) return; if (!e.isPrimary) { finish(false); down = null; return; } if (e.button) return;
    const h = pick(e); down = { x: e.clientX, y: e.clientY, id: h?.id || null }; if (!h || (e.pointerType !== 'mouse' && h.id !== sel)) return;
    ctl.enabled = false; if (h.id !== sel) select(h.id); const o = items[h.id], ids = new Set([h.id, ...ridersOf(h.id)]); drag = { id: h.id, ids, was: [...ids].map((k) => [k, { ...items[k] }]), dx: o.x - h.at.x, dz: o.z - h.at.z, y: h.at.y - o.y * INCH, high: o.y, moved: false }; try { canvas.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
  }, true);
  stage.addEventListener('pointermove', (e) => {
    if (!drag || !e.isPrimary) return; if (!drag.moved) { if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 4) return; drag.moved = true; stage.classList.add('editing', 'sf-drag'); } // .editing: sync.js won't reload the page mid-drag
    aim(e); const g = onPlane(drag.y + drag.high * INCH); if (!g) return; const o = items[drag.id], x = g.x + drag.dx, z = g.z + drag.dz, q = settle(o, x, z, drag.ids) || settle(o, x, o.z, drag.ids) || settle(o, o.x, z, drag.ids); if (!q) return;
    for (const k of drag.ids) if (k !== drag.id) { const p = items[k]; items[k] = { ...p, x: p.x + q.x - o.x, z: p.z + q.z - o.z, y: p.y + q.y - o.y }; } items[drag.id] = q; wake();
  }, true);
  stage.addEventListener('pointerup', (e) => { if (!e.isPrimary) return; const d = down, still = d && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6; down = null; if (drag) finish(true); else if (still && e.target === canvas) select(d.id); }, true);
  stage.addEventListener('pointercancel', () => { finish(false); down = null; }, true);
  document.addEventListener('keydown', (e) => {
    if (!document.body.classList.contains('starrmode') || document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, select')) return; const k = e.key.toLowerCase();
    if (k === 'escape') { if (drag) finish(false); else if (panel.classList.contains('open')) openPanel(false); else select(null); return; } if (!sel || e.metaKey || e.altKey) return;
    if (e.ctrlKey) { if (k === 'd') { e.preventDefault(); copy(sel); } return; }
    if (k === 'r') turn(sel); else if (k === 'delete' || k === 'backspace') { e.preventDefault(); remove(sel); }
  });

  /* ---------- Panel: Add, Placed, and the settings of what is selected ---------- */
  const st = { tab: 'add', cat: CATS[0][0], shut: {}, ...api.store.get('starrpanel', {}) }, keep = () => api.store.set('starrpanel', { tab: st.tab, cat: st.cat, shut: st.shut }); if (!CATS.some(([k]) => k === st.cat)) st.cat = CATS[0][0];
  let q = '';
  panel.innerHTML = `<div class="sf-top"><nav class="seg sf-tabs" role="tablist" aria-label="Furniture" style="--n:2"><span class="ind"></span><button type="button" role="tab" data-p="add">Add</button><button type="button" role="tab" data-p="placed">Placed <span class="sf-n"></span></button></nav><button type="button" class="btn icon sf-shut" data-a="shut" aria-label="Close">${IC.shut}</button></div><div class="sf-body"></div>`;
  const body = panel.querySelector('.sf-body'), openPanel = (on) => panel.classList.toggle('open', on);
  const count = () => { panel.querySelector('.sf-n').textContent = dock.querySelector('.sf-n').textContent = Object.keys(items).length || ''; };
  const pics = new Map(); let shot = null, queue = [], qf = 0;
  function photo(t) { // a small picture of a catalog item, drawn once
    const key = shapeOf(t); if (pics.has(key)) return pics.get(key);
    if (!shot) { const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(176, 120, false); const s = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff3df', 2.2); sun.position.set(-2, 4, 3); s.add(new THREE.HemisphereLight('#ffffff', '#cfc4b6', 2.2), sun); shot = { r, s, c: new THREE.PerspectiveCamera(26, 176 / 120, 0.01, 60), m: new THREE.Mesh(undefined, new THREE.MeshLambertMaterial({ vertexColors: true })) }; s.add(shot.m); }
    shot.m.geometry.dispose(); shot.m.geometry = buildShape(t.s, t.w, t.h, t.d, t.c); shot.m.geometry.computeBoundingSphere(); const b = shot.m.geometry.boundingSphere; shot.c.position.copy(b.center).add(new THREE.Vector3(0.55, 0.5, 1).normalize().multiplyScalar(b.radius * 4.1)); shot.c.lookAt(b.center); shot.r.render(shot.s, shot.c); const u = shot.r.domElement.toDataURL(); pics.set(key, u); return u;
  }
  const seen = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { seen.unobserve(e.target); queue.push(e.target); } if (queue.length && !qf) qf = requestAnimationFrame(develop); }, { root: body, rootMargin: '200px' });
  function develop() { for (const el of queue.splice(0, 3)) { if (!el.isConnected) continue; const i = new Image(); i.alt = ''; i.src = photo(ALL[+el.closest('[data-t]').dataset.t]); el.replaceChildren(i); } qf = queue.length ? requestAnimationFrame(develop) : 0; }
  function cards() {
    const box = body.querySelector('.sf-cards'), words = q.toLowerCase().split(/\s+/).filter(Boolean), l = ALL.map((t, i) => [t, i]).filter(([t]) => (words.length ? words.every((w) => `${t.n} ${t.cat} ${LOOKS[t.s] || ''}`.toLowerCase().includes(w)) : t.cat === st.cat));
    box.innerHTML = l.map(([t, i]) => `<button type="button" class="sf-card" data-t="${i}"><span class="sf-pic"></span><b>${esc(t.n)}</b><small>${ft(t.w)} × ${WALL.has(t.s) ? ft(t.h) : ft(t.d)}</small></button>`).join('') || `<p class="sf-none">Nothing called “${esc(q)}”. Try a simpler word, or add a Box from Other and set its size.</p>`;
    body.querySelectorAll('[data-cat]').forEach((b) => b.classList.toggle('on', !words.length && b.dataset.cat === st.cat)); box.querySelectorAll('.sf-pic').forEach((p) => seen.observe(p));
  }
  const GROUPS = [['Main floor', (o) => !o.l && !/^(Backyard|Terrace|Deck)$/.test(roomOf(o)), 'main'], ['Lower level', (o) => !!o.l && roomOf(o) !== 'Sunken patio', 'low'], ['Outside', (o) => /^(Backyard|Terrace|Deck|Sunken patio)$/.test(roomOf(o)), 'yard']];
  function rows() {
    count(); const el = body.querySelector('.sf-rows'); if (!el) return; const all = Object.entries(items);
    el.innerHTML = all.length ? GROUPS.map(([n, is, k]) => { const l = all.filter(([, o]) => is(o)).sort((a, b) => a[1].n.localeCompare(b[1].n)); return l.length ? `<section class="sf-sec${st.shut[k] ? ' shut' : ''}"><button type="button" class="sf-h" data-fold="${k}" aria-expanded="${!st.shut[k]}"><b>${n}</b><span>${l.length}</span>${IC.chev}</button><div class="sf-fold"><div>${l.map(([id, o]) => `<button type="button" class="sf-row${id === sel ? ' on' : ''}" data-id="${id}"><i style="background:${o.c}"></i><span><b>${esc(o.n)}</b><small>${esc(roomOf(o))} · ${ft(o.w)} × ${ft(o.d)} × ${ft(o.h)}</small></span></button>`).join('')}</div></div></section>` : ''; }).join('') : `<div class="sf-empty"><p>Nothing placed yet.</p><button type="button" class="btn primary" data-p="add">Add furniture</button></div>`;
  }
  function show(tab) { // which side of the panel is up
    if (tab === 'add' || tab === 'placed') { st.tab = tab; keep(); } panel.dataset.show = tab; api.setSeg(panel.querySelector('.sf-tabs'), 'p', tab === 'edit' ? st.tab : tab);
    if (tab === 'add') { body.innerHTML = `<input class="sf-find" type="search" placeholder="Search furniture" aria-label="Search furniture" autocomplete="off" value="${esc(q)}"><div class="sf-cats">${CATS.map(([k]) => `<button type="button" data-cat="${esc(k)}">${esc(k)}</button>`).join('')}</div><div class="sf-cards"></div>`; cards(); }
    else if (tab === 'placed') { body.innerHTML = '<div class="sf-rows"></div>'; rows(); }
    else if (items[sel]) {
      const o = items[sel], wall = WALL.has(o.s) && o.y > 0;
      body.innerHTML = `<button type="button" class="sf-back" data-a="done">${IC.back}<span>All furniture</span></button><input class="sf-name" data-f="n" maxlength="40" aria-label="Name" value="${esc(o.n)}"><p class="sf-where"></p>
        <div class="sf-grid">${[['w', 'Width'], ['d', 'Depth'], ['h', 'Height'], ...(wall ? [['y', 'Off floor']] : [])].map(([k, n]) => `<label><span>${n}</span><input data-f="${k}" inputmode="text" autocomplete="off"></label>`).join('')}</div>
        <div class="sf-colors">${COLORS.map((c) => `<button type="button" data-c="${c}" style="background:${c}" aria-label="Color ${c}"></button>`).join('')}<label class="sf-any" title="Any color"><input type="color" data-f="c" aria-label="Any color" value="${o.c}"></label></div>
        <div class="sf-acts"><button type="button" class="btn" data-a="turn"${wall ? ' disabled' : ''}>${IC.turn}Turn</button><button type="button" class="btn" data-a="copy">${IC.copy}Copy</button><button type="button" class="btn sf-del" data-a="del">${IC.trash}Delete</button></div>`; fields();
    }
  }
  function fields() { const o = items[sel]; if (!o || panel.dataset.show !== 'edit') return; for (const k of ['w', 'd', 'h', 'y']) { const i = body.querySelector(`[data-f="${k}"]`); if (i && i !== document.activeElement) i.value = `${Math.round(o[k] * 4) / 4}″`; } body.querySelector('.sf-where').textContent = `${roomOf(o)} · ${ft(o.w)} × ${ft(o.d)} × ${ft(o.h)}`; body.querySelectorAll('[data-c]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === o.c)); }
  function showDock() { const o = items[sel]; dock.classList.toggle('on', !!o); if (o) { dock.querySelector('.sf-dn').textContent = o.n; dock.querySelector('[data-a="turn"]').disabled = WALL.has(o.s) && o.y > 0; } }
  function select(id, quiet) { sel = items[id] ? id : null; showDock(); if (sel) show('edit'); else if (panel.dataset.show === 'edit') show(st.tab); if (!sel || !quiet) body.querySelectorAll('.sf-row').forEach((b) => b.classList.toggle('on', b.dataset.id === sel)); wake(); }
  const small = matchMedia('(max-width: 860px)');
  function act(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const d = b.dataset;
    if (d.p) { show(d.p); openPanel(true); } /* what is selected stays selected: a lamp added now goes on that table */ else if (d.cat) { st.cat = d.cat; q = ''; const f = body.querySelector('.sf-find'); if (f) f.value = ''; keep(); cards(); body.scrollTop = 0; } else if (d.t) { if (add(ALL[+d.t]) && small.matches) openPanel(false); }
    else if (d.fold) { st.shut[d.fold] = !st.shut[d.fold]; keep(); b.setAttribute('aria-expanded', !st.shut[d.fold]); b.parentElement.classList.toggle('shut', st.shut[d.fold]); }
    else if (d.id) { const o = items[d.id]; if (!o) return; if (o.l !== level()) goFloor(o.l ? 'low' : /^(Backyard|Terrace|Deck)$/.test(roomOf(o)) ? 'yard' : 'main'); select(d.id); if (small.matches) openPanel(false); }
    else if (d.c && sel) { items[sel] = { ...items[sel], c: d.c }; save([sel]); after(); fields(); }
    else if (d.a === 'turn') turn(sel); else if (d.a === 'copy') copy(sel); else if (d.a === 'del') { remove(sel); openPanel(false); } else if (d.a === 'more') { show('edit'); openPanel(true); } else if (d.a === 'done') { select(null); if (small.matches) openPanel(false); } else if (d.a === 'shut') openPanel(false);
  }
  panel.addEventListener('click', act);
  dock.innerHTML = `<div class="sf-go"><button type="button" class="btn primary" data-p="add">${IC.plus}Add</button><button type="button" class="btn" data-p="placed">Placed <span class="sf-n"></span></button></div><div class="sf-sel"><b class="sf-dn"></b><button type="button" data-a="turn" aria-label="Turn" title="Turn (R)">${IC.turn}</button><button type="button" data-a="more" class="sf-more" aria-label="Size and color" title="Size and color">${IC.size}</button><button type="button" data-a="copy" aria-label="Copy" title="Copy (Ctrl+D)">${IC.copy}</button><button type="button" data-a="del" class="sf-del" aria-label="Delete" title="Delete">${IC.trash}</button><button type="button" data-a="done" aria-label="Done" title="Done (Esc)">${IC.shut}</button></div>`; dock.addEventListener('click', act);
  body.addEventListener('input', (e) => { if (e.target.matches('.sf-find')) { q = e.target.value; cards(); } else if (e.target.dataset.f === 'c' && sel) { items[sel] = { ...items[sel], c: e.target.value }; sync(); } });
  body.addEventListener('change', (e) => {
    const k = e.target.dataset.f, o = items[sel]; if (!k || !o) return; if (k === 'c') { save([sel]); after(); fields(); return; } if (k === 'n') { const n = e.target.value.trim().slice(0, 40); if (n) { items[sel] = { ...o, n }; save([sel]); after(); } else e.target.value = o.n; return; }
    const v = parseLen(e.target.value), [lo, hi] = k === 'h' ? [0.1, 160] : k === 'y' ? [1, 130] : [0.5, 240]; if (v == null || v < lo || v > hi) { api.toast('Type a size like 84, 7′ or 210 cm'); e.target.value = `${o[k]}″`; return; } e.target.blur(); resize(sel, { [k]: v });
  });
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches('input[data-f]')) e.target.blur(); });

  read(); sync(true); show(st.tab); count();
  const spotOn = (x, y, z) => { v3.set(x, y, z).project(cam); return { x: ((v3.x + 1) / 2) * canvas.clientWidth, y: ((1 - v3.y) / 2) * canvas.clientHeight }; };
  const debug = { // for the tests (window.__starr)
    count: () => [...things.values()].filter((t) => !t.gone).length, point: spotOn, screen: (id, k = 0.5) => { const o = items[id]; return o ? spotOn(o.x, baseOf(o) + (o.y + o.h * k) * INCH, o.z) : null; },
    check: (id) => { const o = items[id], b = box(o), hits = [...built[o.l].filter((s) => over(b, s, 0.01)).map((s) => s.k), ...Object.entries(items).filter(([k, p]) => k !== id && p.l === o.l && !passes(o, p) && over(b, box(p), 0.01)).map(([, p]) => p.n)]; return { ok: !hits.length && (inPlace(o) || o.y > 0), hits, room: roomOf(o) }; },
    sweep: () => { const bad = []; for (const t of ALL) try { const g = buildShape(t.s, t.w, t.h, t.d, t.c), n = g.attributes.position.count; g.computeBoundingBox(); if (!n || !Number.isFinite(g.boundingBox.max.y) || !g.attributes.color) bad.push(t.n); g.dispose(); } catch (e) { bad.push(`${t.n}: ${e.message}`); } return { n: ALL.length, bad }; },
  };
  return { debug, refresh() { finish(false); read(); if (sel && !items[sel]) select(null); sync(); rows(); if (panel.dataset.show === 'edit') show('edit'); showDock(); }, floorChanged() { if (items[sel] && items[sel].l !== level()) select(null); else wake(); } };
}
