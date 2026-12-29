/* 22 Starr St #1B for the 14 Harrison editor (harrison3d.js says what a place is). The walls, stairs and yard come from starr3d.js, the same drawing as the 3D popup.
   The lower level is laid out next to the main floor, DX metres to the side, so every spot has one floor under it. It is drawn under the main floor, where it is (split / drop / down below), and by itself when you are on it: Top / Bottom / Both, a room button or picking something changes floors.
   The main floor still shows the sunken patio and the stairs going down. Metres: x across, z toward the street, y = 0 is the floor of either level and the yard. */
import * as THREE from 'three';
import { build as draw, looks, BACK } from './starr3d.js';

const DX = 10, DOWN = -2.91, CUT = 1.1, TOP = 2.62, H = Math.PI / 2; // TOP: the ceilings, about 8'7" on both floors in the scan
const low = (r) => [r[0] + DX, r[1], r[2] + DX, r[3]];

/* Front to back, the lower level first: the room buttons run the other way. at / look: where Walk puts you. */
const ROOMS = [
  { id: 'lowhall', n: 'Lower hall', r: low([-4.5, 4.11, -2.37, 7.2]), at: [6.9, 6.5], look: [6.9, 4] }, { id: 'halfbath', n: 'Half bath', r: low([-1.05, 1.56, 0.46, 3.12]), at: [9.9, 1.95], look: [9.6, 3] },
  { id: 'passage', n: 'Passage', r: low([-3.09, 2.97, -1.17, 4.8]), at: [8.1, 4.3], look: [8.1, 1] }, { id: 'rec', n: 'Rec room', r: low([-4.5, -3.28, 0.466, 2.53]), at: [8, 1.8], look: [8, -3] }, { id: 'patio', n: 'Sunken patio', r: low([-2.91, -7.09, 0.78, -3.5]), at: [9.8, -4.2], look: [8.6, -7], out: 1 },
  { id: 'entry', n: 'Entry', r: [-4.555, 3.017, -1.91, 3.9], at: [-2.4, 3.45], look: [-4.4, 3.45] }, { id: 'living', n: 'Living room + kitchen', r: [-2.455, 0.23, 0.885, 4.32], at: [-1.2, 3.7], look: [-0.6, 0.3] }, { id: 'bathroom', n: 'Bathroom', r: [-4.36, 0.23, -2.555, 2.72], at: [-2.9, 2.1], look: [-4, 1.1] },
  { id: 'bed2', n: 'Bedroom 2', r: [-1.43, -3.07, 0.885, 0.13], at: [-0.9, -0.3], look: [-0.2, -3] }, { id: 'bed1', n: 'Bedroom 1', r: [-4.555, -3.07, -1.53, 0.13], at: [-2.1, -0.3], look: [-3.6, -3] },
  { id: 'yard', n: 'Backyard', r: [-7.6, -12.42, 4.34, -7.24], at: [-3.8, -8], look: [0, -12], est: 1 }, { id: 'terrace', n: 'Backyard', as: 'yard', nolab: 1, r: [-4.72, -12.42, -3.06, -3.48], at: [-3.8, -4.1], look: [-3.8, -9], out: 1 } /* the strip up to bedroom 1's door is the same yard; it runs on into it, so a thing can stand across the line */, // the scan covers 33 ft of it; how far the deck goes on is a guess
];
const HALLS = [[-2.14, -3.07, -1.53, -1.68] /* closet */, [-3.5, 3.9, -1.91, 4.58] /* inside the front door */, low([-2.37, 2.53, -1.17, 2.97]), low([-4.5, 2.63, -3.19, 4.01]) /* water heaters */];
const WAYS = [[-2.45, 0.1, -1.63, 0.26], [-1.36, 0.1, -0.5, 0.26], [-2.58, 1.69, -2.43, 2.52], [-4.27, -3.52, -3.33, -3.04], [-2.24, -2.71, -2.1, -1.8], low([-0.95, -3.54, -0.21, -3.24]), low([-0.39, 1.44, 0.32, 1.58]), low([-3.2, 3.1, -3.06, 3.88])]; // doorways
const within = (l, x, z) => l.some((r) => x >= r[0] && x <= r[2] && z >= r[1] && z <= r[3]), OUTSIDE = ROOMS.filter((q) => q.out || q.id === 'yard').map((q) => q.r), FLOOR = [...ROOMS.map((q) => q.r), ...HALLS, ...WAYS], clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* What is built in. Sizes and places from the scan; what hangs on the walls was read off the video, so give or take 3 inches. */
const D = (n, s, x, z, w, d, h, c, r = 0, more = {}) => ({ n, s, x, z, w, d, h, c, r, y: 0, b: 1, ...more });
const START = {
  fridge: D('Fridge', 'fridge', 0.54, 3.865, 27, 27, 66, '#b9bcbe', 270), sink: D('Sink + dishwasher', 'sinkcounter', 0.575, 2.74, 59, 24, 36, '#f1efea', 270), stove: D('Stove', 'stove', 0.565, 1.58, 30, 25, 36, '#2a2b2d', 270), washer: D('Washer + dryer', 'washer', 0.565, 0.745, 24, 25, 33, '#f4f4f2', 270),
  kshelf: D('Kitchen shelf', 'ledge', 0.757, 2.215, 100, 10, 1.5, '#8f8e8b', 270, { y: 52 }), micro: D('Microwave', 'microwave', 0.72, 1.5, 19, 13, 11, '#b9bcbe', 270, { y: 53.5 }), uppers: D('Wall cabinets', 'upper', 0.72, 2.215, 100, 13, 24, '#9b9a98', 270, { y: 66 }),
  tub: D('Bathtub', 'tub', -3.305, 0.68, 58, 29, 19, '#f7f7f5'), vanity: D('Bathroom sink', 'vanity', -4.14, 1.54, 27, 17, 33, '#f7f7f5', 90), toilet: D('Toilet', 'toilet', -4.01, 2.33, 15, 27, 29, '#f7f7f5', 90), medcab: D('Mirror cabinet', 'mirror', -4.305, 1.54, 24, 4, 28, '#f3f1ec', 90, { y: 48 }),
  acbed1: D('AC', 'ac', -2.75, -2.965, 24, 8, 18, '#eceae4', 0, { y: 8 }), acbed2: D('AC', 'ac', 0.155, -2.965, 24, 8, 18, '#eceae4', 0, { y: 8 }),
  ltoilet: D('Toilet', 'toilet', -0.5 + DX, 2.77, 15, 27, 29, '#f7f7f5', 180), lvanity: D('Half bath sink', 'vanity', 0.17 + DX, 2.915, 22, 16, 33, '#f7f7f5', 180), lmirror: D('Mirror', 'mirror', 0.17 + DX, 3.07, 18, 3, 24, '#f3f1ec', 180, { y: 48 }),
};

/* Hinge x, z, width, height, how far it opens, side of the hinge it hangs, direction of the wall, material, stays shut. Bedroom 2's barn door slides, so it is drawn with the walls, slid open. The video never shows the patio door open: outward, like the yard door, is a guess. */
const doors = [
  [-4.27, -3.46, 0.92, 2.43, 1.5, 1, 0, 'dark'], [-1.63, 0.14, 0.8, 2.03, -1.55, -1], [-2.555, 2.5, 0.8, 2.03, 1.55, -1, -H], [-3.25, 4.6, 0.92, 2.08, 1.55, 1], [-2.19, -2.71, 0.45, 2.03, -1.55, 1, -H], [-2.19, -1.8, 0.45, 2.03, 1.55, -1, -H],
  [-0.21 + DX, -3.44, 0.72, 2.1, -1.5, -1, 0, 'dark'], [0.32 + DX, 1.55, 0.7, 2.03, 1.55, -1], [-3.1 + DX, 3.1, 0.78, 2.03, 1.55, 1, -H], [-2.53 + DX, 7.22, 0.92, 2.03, -1.55, -1, 0, 'trim', true],
];

/* Draws the place with the editor's own walls and boxes. starr3d.js draws floor by floor; here `main` stays where it is, `low` moves over and up, and what belongs to `both` (the patio and the stairs) is drawn in both spots. */
function build({ mats, M, tex, rand, G, put, wall, solids }) {
  const tiles = (a, b, m) => tex(128, m, m, (g, s) => { g.fillStyle = a; g.fillRect(0, 0, s, s); g.strokeStyle = b; g.lineWidth = 2; g.strokeRect(0, 0, s, s); });
  for (const [k, v] of Object.entries(looks({ tex, tiles, rand }))) mats[k] = M(typeof v === 'string' ? { color: v } : v);
  let part = 'main', base = 0; const spots = () => (part === 'low' ? [[DX, 0]] : part === 'both' ? [[0, DOWN, 1], [DX, 0]] : base === DOWN ? [[0, DOWN, 1]] : [[0, 0]]); // [x, y, down in the pit?]
  const add = (m, g) => { if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]); (G.base[m] ||= []).push(g); }, block = (x0, y0, z0, x1, y1, z1) => { if (y1 > 0.25) solids.push({ x0, y0, z0, x1, y1, z1 }); };
  const box = (m, x0, y0, z0, x1, y1, z1) => {
    if (base === 0.06 && (m === 'slab' || m === 'deck')) y1 = 0; // the yard, the terrace and the deck are within an inch of each other: one level here
    for (const [dx, dy, pit] of spots()) { const at = (top) => [x0 + dx, y0 + dy, z0, x1 + dx, top + dy, z1], up = m === 'stripe' ? 1.3 : 2.45; if (pit || y1 !== CUT) put('base', m, ...at(y1)); else { put('low', m, ...at(CUT)); put('full', m, ...at(up)); } if (!pit && m !== 'mulch' && m !== 'stripe') block(...at(y1 === CUT ? up : y1)); }
  };
  const walls = (dir, c, a, b, holes = [], { t = 0.1, mat = 'wall', cut = CUT, from = 0 } = {}) => {
    for (const [dx, dy, pit] of spots()) {
      const X = dir === 'x', C = X ? c : c + dx, s = X ? dx : 0, l = holes.map((h) => [h[0] + s, h[1] + s, ...h.slice(2)]);
      if (!pit) { wall(dir, C, a + s, b + s, l, { t, mat, bottom: from, top: mat === 'boards' ? 1.9 : cut === 1.35 ? 2.1 : part === 'both' ? 2.85 : TOP, low: cut - from }); continue; }
      const one = (u0, u1, y0, y1, m = mat, h = t / 2) => { y0 = Math.max(y0, from) + dy; y1 = Math.min(y1, cut) + dy; if (u1 > u0 && y1 > y0) put('base', m, ...(X ? [u0, y0, C - h, u1, y1, C + h] : [C - h, y0, u0, C + h, y1, u1])); };
      let u = a + s; for (const [h0, h1, y0, y1, kind] of [...l, [b + s, b + s, 0, 0]]) { one(u, h0, 0, 9); one(h0, h1, 0, y0); one(h0, h1, y1, 9); if (kind) one(h0, h1, y0, y1, 'glass', 0.006); u = h1; }
    }
  };
  const bar = (m, a, b, t = 0.03, h = t) => {
    const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), n = d.length(), turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.clone().normalize()), e = t / 2;
    for (const [dx, dy, pit] of spots()) { add(m, new THREE.BoxGeometry(t, h, n).applyQuaternion(turn).translate(A.x + d.x / 2 + dx, A.y + d.y / 2 + dy, A.z + d.z / 2)); if (!pit && m !== 'green' && Math.min(Math.abs(d.x), Math.abs(d.z)) < 0.05) block(Math.min(a[0], b[0]) - e + dx, Math.min(a[1], b[1]) - e, Math.min(a[2], b[2]) - e, Math.max(a[0], b[0]) + e + dx, Math.max(a[1], b[1]) + e, Math.max(a[2], b[2]) + e); }
  };
  const prism = (m, pts, y0, y1) => {
    const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z))), X = pts.map((p) => p[0]), Z = pts.map((p) => p[1]);
    for (const [dx, dy, pit] of spots()) { add(m, new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false }).rotateX(-H).translate(dx, y0 + dy, 0)); if (!pit) block(Math.min(...X) + dx, y0, Math.min(...Z), Math.max(...X) + dx, y1, Math.max(...Z)); }
  };
  draw({ to: (p, y = 0) => { part = p; base = y; }, put: box, wall: walls, bar, prism, CUT, leaf() {}, thing() {} }); // the doors and what is built in are real ones here: doors and START
  for (const [a, b] of BACK) put('full', 'dark', a - 0.06, 2.45, -3.545, b + 0.06, 2.51, -3.4965); // the tops of the dark frames, gone when the walls are cut
  for (const [x0, z0, x1, z1] of [[-4.65, -3.4, 0.98, 4.68], [-4.65, 4.68, -3.51, 7.3], low([-4.6, -3.45, 0.56, 7.3])]) put('ceil', 'wall', x0, TOP, z0, x1, TOP + 0.05, z1);
}

/* Furniture placed on Dec 28, before both floors were laid out side by side, says l: 1 for the lower level and has the main floor's x. */
export const read = (saved) => Object.fromEntries(Object.entries(saved).map(([id, v]) => { if (typeof v !== 'string' || !v.includes('"l":1')) return [id, v]; try { const { l, ...o } = JSON.parse(v); return [id, l === 1 ? JSON.stringify({ ...o, x: o.x + DX }) : v]; } catch { return [id, v]; } }));

export const STARR = {
  name: '22 Starr', YARD: 0, BACK: -3.48, TOP, LOW: CUT, X0: -4.555, Z0: -3.07, ROOMS, HALLS, START, build, doors, OUTLETS: [], RODS: [], rodOf: () => undefined, LOCKED: new Set(), whichRoom: () => 'hall', intoRoom: () => null, ALLR: [-7.6, -12.5, 0.99 + DX, 7.3], split: 4.95, drop: DX, down: DOWN, floors: { top: [-7.6, -12.5, 4.4, 7.3], bottom: low([-4.6, -7.2, 0.8, 7.3]) }, // floors: what All shows
 
  doorNames: ['Yard door', 'Bedroom 1 door', 'Bathroom door', 'Front door', 'Closet door', 'Second closet door', 'Patio door', 'Half bath door', 'Water heater door', 'Locked hallway door'],
  doorSizes: [['x', -3.275, -4.27, -3.33], ['x', 0.18, -2.45, -1.63], ['x', 0.18, -1.36, -0.5, 'sliding door '], ['z', -2.505, 1.69, 2.52], ['x', 4.63, -3.25, -2.32], ['z', -2.19, -2.71, -1.8, 'closet '], ['x', -3.39, -0.95 + DX, -0.21 + DX], ['x', 1.51, -0.39 + DX, 0.32 + DX], ['z', -3.14 + DX, 3.1, 3.88], ['x', 7.25, -3.45 + DX, -2.53 + DX]],
  panes: [[[-3.25, -2.22, 0.92, 2.45], -3.07, 1], [[-1.39, 0.65, 0.92, 2.45], -3.07, 1], [[-2.33 + DX, -0.95 + DX, 0.62, 2.13], -3.28, 1]], paneNames: ['Bedroom 1 window', 'Bedroom 2 window', 'Rec room window'], doorPane: { t: 'Yard door window', u: 0.36, y0: 0.2, y1: 2.2 },
  out: (o) => within(OUTSIDE, o.x, o.z), off: (x, z) => !within(FLOOR, x, z),
  onSite: (x, z) => (x > 4.95 ? { x: clamp(x, 5.52, 10.76), z: clamp(z, -7.07, 7.18) } : z < -3.27 ? { x: clamp(x, -7.58, 4.32), z: Math.max(z, -12.4) } : { x: clamp(x, -4.53, 0.86), z: Math.min(z, 7.18) }),
  ceilY: (s, y) => (['ceillight', 'pendant', 'watertube', 'rippler'].includes(s) ? Math.round((y - (3.04 - TOP) / 0.0254) * 10) / 10 : y), // the catalog hangs these from 14 Harrison's ceiling
  around: () => import('./starr-around.js'), mid: [-1.6, 1.3, -2.6], // what stands around it, and the middle of the main floor and the yard
  hide: ['[data-tool="sun"]'], // the sunlight is worked out for 14 Harrison's address
};
