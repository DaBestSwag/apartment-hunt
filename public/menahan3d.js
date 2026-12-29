/* 248 Menahan St #2R (listed as 250 Menahan), built from the listing's floor plan and photos of Dec 17, 2026. Shown by scan3d.js, walked through with walk3d.js.
   Walls were traced from the plan drawing, which is to scale: 18.2 of its pixels are a foot. Everything here is given in those pixels, u along the building (balcony low, street high) and v across it,
   and turned into metres below: z runs to the street, x to the top of the drawing. Heights are metres: ceilings are the plan's, windows and doors were measured in the photos. */
import * as THREE from 'three';
import { mountPlace } from './scan3d.js';

export const K = 0.3048 / 18.2, X = (v) => (515 - v) * K, Z = (u) => (u - 765) * K, HIGH = 2.69, KITCHEN = 2.54, BATH = 2.41, DOOR = 2.04, SILL = 0.8, HEAD = 2.33;
const VIEWS = { main: [X(692), Z(46), X(338), Z(1485), 0] };
const room = (name, u0, v0, u1, v1, size) => [name, 'main', X(v1), Z(u0), X(v0), Z(u1), size];
const ROOMS = [ // sizes as printed on the plan, except the living room: it prints 18′11″ across, but draws 18′1″, like the porch beside it
  room('Living room', 421, 350, 600, 680, '9′10″ × 18′1″'), room('Primary bedroom', 1094, 350, 1473, 511, '21′0″ × 8′9″'), room('Bedroom 3', 1178, 516, 1473, 680, '16′3″ × 8′11″'), room('Bedroom 2', 606, 350, 897, 511, '15′11″ × 8′9″, no outside window'),
  room('Kitchen', 606, 516, 850, 680, '13′8″ × 8′11″'), room('Porch', 237, 350, 409, 680, '9′7″ × 18′1″'), room('Balcony', 52, 344, 225, 686, '9′7″ × 18′5″'), room('Bathroom', 856, 588, 1004, 680, '8′2″ × 5′0″'), room('Walk-in closet', 948, 350, 1088, 511, '7′7″ × 8′9″'), room('Entry', 1004, 516, 1172, 600, '8′11″ × 4′7″'),
];
const spot = (u, v, turn, tilt = 0) => [X(v), Z(u), turn, tilt];
const WALK = {
  high: HIGH, bounds: [X(682), Z(60), X(348), Z(1475)], light: 'data/light/menahan3d.bin', first: 'Living room', sun: { from: [11, 12, -24], color: '#ffe9c8', power: 3.4 }, // late morning: the balcony faces southeast
  spots: { // most stand where the listing's photo was taken
    'Living room': spot(578, 622, 226, -5), Porch: spot(346, 646, 228, -4), Balcony: spot(212, 640, 215, -3), Kitchen: spot(642, 548, 50, -9), 'Bedroom 2': spot(876, 496, 201, -3), Bathroom: spot(992, 602, 134, -20), 'Walk-in closet': spot(1072, 392, 138, -9), Entry: spot(1100, 560, 180, -4), 'Primary bedroom': spot(1140, 497, -27, -3), 'Bedroom 3': spot(1300, 536, 21, -3),
  },
  lamps: [[X(431), 2.6, Z(752), 1.5], [X(431), 2.6, Z(1230), 1.5], [X(560), 2.6, Z(1090), 1.3], [X(550), 2.6, Z(925), 0.8], [X(600), 2.45, Z(730), 1.6], [X(640), 2.3, Z(945), 1], [X(420), 2.6, Z(1035), 1], [X(600), 2.6, Z(1380), 0.7], [X(430), 2.6, Z(510), 0.7], [X(600), 2.6, Z(510), 0.7]],
};

WALK.tint = { oak: '#a5602f', stucco: '#c4583c', ptile: '#a99a80', slab: '#9b9a96', granite: '#7d7a72', counter: '#cdb293', mosaic: '#c3b9a0', wtile: '#eceae6', tin: '#a9adb0', siding: '#cfccbe' }; // the overall colour of each drawn surface, for the light that bounces off it

export const looks = ({ tex, rand }) => {
  const specks = (g, s, n, r, colors) => { for (let i = 0; i < n; i++) { g.fillStyle = colors[(rand() * colors.length) | 0]; g.fillRect(rand() * s, rand() * s, 1 + rand() * r, 1 + rand() * r); } };
  const strips = (n, long, color) => (g, s) => { for (let i = 0; i < n; i++) for (let j = -1; j < long; j++) { const w = s / n, h = s / long, y = (j + ((i * 0.37 + ((i * i) % 5) * 0.13) % 1)) * h; g.fillStyle = color(); g.fillRect(i * w, y, w, h); g.fillStyle = 'rgba(60,24,6,.45)'; g.fillRect(i * w, y, w, 1.5); g.fillStyle = 'rgba(60,24,6,.28)'; g.fillRect(i * w, y, 1.2, h); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(90,38,10,${rand() * 0.13})`; g.fillRect(i * w + rand() * w, y + rand() * h * 0.4, 1.2, h * 0.6); } } };
  return {
    oak: { map: tex(1024, 0.92, 2.7, strips(16, 3, () => `hsl(${21 + rand() * 5} ${36 + rand() * 8}% ${45 + rand() * 8}%)`)) }, // 2¼ inch strips, running along the building
    stucco: { map: tex(512, 1.6, 1.6, (g, s) => { g.fillStyle = '#c65b3e'; g.fillRect(0, 0, s, s); specks(g, s, 9000, 3, ['rgba(255,170,140,.10)', 'rgba(90,25,10,.10)', 'rgba(230,110,80,.14)']); }) },
    ptile: { map: tex(512, 0.66, 0.66, (g, s) => { for (const [a, b] of [[0, 0], [0, 1], [1, 0], [1, 1]]) { g.fillStyle = `hsl(${37 + rand() * 4} ${17 + rand() * 7}% ${56 + rand() * 6}%)`; g.fillRect((a * s) / 2, (b * s) / 2, s / 2, s / 2); } specks(g, s, 2600, 7, ['rgba(80,62,38,.06)', 'rgba(255,248,230,.07)']); g.strokeStyle = '#6f624e'; g.lineWidth = 7; for (const a of [0, s / 2, s]) { g.beginPath(); g.moveTo(a, 0); g.lineTo(a, s); g.moveTo(0, a); g.lineTo(s, a); g.stroke(); } }) },
    slab: { map: tex(512, 3, 3, (g, s) => { g.fillStyle = '#a09f9b'; g.fillRect(0, 0, s, s); specks(g, s, 5000, 16, ['rgba(60,58,54,.035)', 'rgba(235,235,230,.045)']); }) },
    granite: { map: tex(512, 0.6, 0.6, (g, s) => { g.fillStyle = '#85827a'; g.fillRect(0, 0, s, s); specks(g, s, 16000, 5, ['#4d4c4a', '#b7ab98', '#8f8574', '#6c6f70', '#c9c3b8', '#9a8f80']); g.strokeStyle = 'rgba(40,40,40,.4)'; g.lineWidth = 2; g.strokeRect(0, 0, s, s); }) },
    counter: { map: tex(512, 0.7, 0.7, (g, s) => { g.fillStyle = '#d2b896'; g.fillRect(0, 0, s, s); specks(g, s, 9000, 5, ['#e3d0b4', '#b99672', '#c7a47e', '#8f7156', '#dcc6a6']); }) },
    mosaic: { map: tex(512, 0.42, 0.42, (g, s) => { g.fillStyle = '#e9e4d4'; g.fillRect(0, 0, s, s); const n = 16, w = s / 8, h = s / n; for (let j = 0; j < n; j++) for (let i = -1; i < 8; i++) { g.fillStyle = ['#dfd6b8', '#d9cda6', '#e4dcc4', '#cfc39c', '#8d7a66', '#a39482', '#4b3a33', '#85868a'][(rand() * 8) | 0]; g.fillRect(i * w + (j % 2 ? w / 2 : 0) + 2, j * h + 2, w - 4, h - 4); if (j % 2 && i === -1) { g.fillRect(7 * w + w / 2 + 2, j * h + 2, w / 2, h - 4); } } }) },
    wtile: { map: tex(256, 0.25, 0.33, (g, s) => { g.fillStyle = '#f3f2ee'; g.fillRect(0, 0, s, s); g.strokeStyle = '#d4d2cc'; g.lineWidth = 4; g.strokeRect(0, 0, s, s); }) },
    tin: { map: tex(128, 0.16, 0.16, (g, s) => { const k = g.createLinearGradient(0, 0, s, 0); k.addColorStop(0, '#8d9295'); k.addColorStop(0.5, '#cdd1d3'); k.addColorStop(1, '#8d9295'); g.fillStyle = k; g.fillRect(0, 0, s, s); }), side: THREE.DoubleSide },
    siding: { map: tex(64, 0.36, 0.36, (g, s) => { g.fillStyle = '#bdbaad'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(70,65,50,.35)'; g.fillRect(0, 0, s, 3); g.fillRect(0, s / 2, s, 3); }) },
    white: '#f1f0ec', ceil: '#f7f6f3', base: '#fbfaf7', cherry: '#9a4a26', cherryd: '#6a2e16', cherryl: '#a9562e', steel: '#c3c6c9', black: '#17181a', off: '#2a2c2f', metal: '#8f9397', post: '#8a5a33', mirror: '#c9d4d8', red: '#b3261a', lamp: '#fffdf6', cream: '#cbc6b9', street: '#6d6d6b', bark: '#6b5748', pipe: '#a3a8ac', brassy: '#b8954a', dark: '#17181a',
  };
};

/* edit: drawn for the full editor (h3d-place.js), where the kitchen, bathroom, lights and furniture are real objects and the doors really open */
export function build({ put, wall, leaf, thing, bar, prism, add, to, CUT, inside, edit }) {
  const box = (m, u0, v0, y0, u1, v1, y1) => { y1 = Math.min(y1, CUT); if (y1 > y0) put(m, X(v1), y0, Z(u0), X(v0), y1, Z(u1)); }; // a box from its two corners on the drawing; from above, nothing is taller than the cut walls
  const rod = (m, a, b, t) => bar(m, [X(a[1]), a[2], Z(a[0])], [X(b[1]), b[2], Z(b[0])], t);
  /* Walls between their two faces. holes: [from, to, bottom, top, 'door' for white trim] */
  const JU = [409, 421, 600, 606, 794, 850, 856, 897, 903, 942, 948, 997, 1003, 1016, 1088, 1094, 1172, 1178, 1272, 1284, 1473], JV = [350, 452, 511, 516, 583, 588, 600, 612, 680]; // where walls meet
  const runs = (a, b, holes, joints) => { const at = inside && !edit ? joints.filter((j) => j > a && j < b && !holes.some((h) => j > h[0] && j < h[1])) : []; return [a, ...at].map((p, i) => { const q = at[i] ?? b; return [p, q, holes.filter((h) => h[0] >= p && h[1] <= q)]; }); }; // inside, a wall is built in lengths that end where another meets it, so the light of one room doesn't smear into the next
  const along = (v0, v1, a, b, holes = [], o = {}) => { for (const [p, q, hs] of runs(a, b, holes, JU)) wall('z', X((v0 + v1) / 2), Z(p), Z(q), hs.map(([c, d, ...r]) => [Z(c), Z(d), ...r]), { mat: 'white', ...o, t: (v1 - v0) * K }); };
  const across = (u0, u1, a, b, holes = [], o = {}) => { for (const [p, q, hs] of runs(a, b, holes, JV)) wall('x', Z((u0 + u1) / 2), X(q), X(p), hs.map(([c, d, ...r]) => [X(d), X(c), ...r]).reverse(), { mat: 'white', ...o, t: (u1 - u0) * K }); };
  const S = { mat: 'stucco' }, D = (a, b) => [a, b, 0, DOOR, 'door'];

  /* ---------- Outside walls; the porch side is stucco ---------- */
  along(338, 350, 409, 1485); along(338, 350, 225, 409, [], S); along(680, 692, 409, 1016); along(680, 692, 225, 409, [], S); along(680, 692, 1272, 1485);
  across(225, 237, 350, 680, [[377, 580, 0, 2.38], [613.5, 666, 0, 2.38]], S);
  const YARD = [[383, 491, SILL, 2.36], [510, 557, 0, 2.06], [576, 632, SILL, 2.36]]; across(409, 415, 350, 680, YARD, S); across(415, 421, 350, 680, YARD);
  across(1473, 1485, 350, 680, [[379, 487, SILL, HEAD], [534, 640, SILL, HEAD]]); box('white', 1460, 657, 0, 1473, 680, HIGH);
  /* ---------- Inside walls ---------- */
  across(600, 606, 350, 516, [[374, 497, 2.28, 2.66]]); across(600, 606, 583, 680); if (inside) box('white', 600, 516, KITCHEN, 606, 583, HIGH);
  along(511, 516, 606, 1473, [D(840, 888), D(908, 992), D(1104, 1153)]);
  across(897, 903, 350, 511, [D(367, 441)]); across(942, 948, 350, 452); along(447, 452, 948, 1003); across(997, 1003, 452, 511); if (!inside) along(447, 452, 903, 942); else box('white', 903, 447, 0, 942, 452, HIGH);
  across(1088, 1094, 350, 511, [D(364, 413)]); across(1172, 1178, 516, 612, [D(523, 571)]);
  along(600, 612, 1016, 1172, [D(1027, 1073)]); along(600, 612, 1178, 1284); across(1272, 1284, 612, 680); across(1004, 1016, 583, 680);
  along(583, 588, 794, 1004, [D(917, 960)]); across(850, 856, 588, 680);

  /* ---------- Floors, room by room, and the strips under the doors ---------- */
  const floor = (m, u0, v0, u1, v1, y = 0) => box(m, u0, v0, y - 0.1, u1, v1, y);
  for (const r of [[421, 350, 600, 680], [606, 350, 897, 511], [903, 350, 942, 447], [903, 452, 997, 511], [948, 350, 1088, 447], [1003, 447, 1088, 511], [1094, 350, 1473, 511], [606, 516, 850, 680], [850, 516, 1004, 583], [1004, 516, 1172, 600], [1178, 516, 1473, 600], [1284, 600, 1473, 680],
    [600, 516, 606, 583], [409, 510, 421, 557], [840, 511, 888, 516], [908, 511, 992, 516], [1104, 511, 1153, 516], [897, 367, 903, 441], [1088, 364, 1094, 413], [1172, 523, 1178, 571], [1027, 600, 1073, 612]]) floor('oak', ...r);
  floor('granite', 856, 583, 1004, 680, 0.006); floor('ptile', 225, 338, 409, 692, -0.02); floor('slab', 46, 338, 225, 692, -0.05);

  /* ---------- Black window frames: two sashes, one above the other, per unit ---------- */
  function win(u, v0, v1, y0, y1, n) {
    const f = (a, b, c, d) => box('black', u - 2.4, a, c, u + 2.4, b, d), w = (v1 - v0) / n, mid = (y0 + y1) / 2;
    for (let i = 0; i < n; i++) { const a = v0 + i * w, b = a + w; f(a, a + 3.2, y0, y1); f(b - 3.2, b, y0, y1); f(a + 3.2, b - 3.2, y0, y0 + 0.055); f(a + 3.2, b - 3.2, y1 - 0.05, y1); f(a + 3.2, b - 3.2, mid - 0.025, mid + 0.025); }
    box('glass', u - 0.3, v0, y0, u + 0.3, v1, y1);
  }
  win(413, 383, 491, SILL, 2.36, 2); win(413, 576, 632, SILL, 2.36, 1); win(1480, 379, 487, SILL, HEAD, 2); win(1480, 534, 640, SILL, HEAD, 2);
  for (const [a, b] of [[377, 489], [532, 642]]) box('base', 1471.4, a, SILL - 0.07, 1476, b, SILL);
  if (inside) { box('glass', 602.6, 374, 2.28, 603.4, 497, 2.66); for (const v of [374, 434, 494.5]) box('base', 601.5, v, 2.28, 604.5, v + 2.5, 2.66); }
  /* the glass door to the porch, open like on the plan */
  if (!edit) { for (const [a, b, c, d] of [[362, 409, 0, 0.12], [362, 409, 1.95, 2.03], [362, 367, 0.12, 1.95], [404, 409, 0.12, 1.95]]) put('dark', X(556.5), Math.min(c, CUT), Z(a), X(553.5), Math.min(d, CUT), Z(b)); box('glass', 367, 554.6, 0.12, 404, 555.4, 1.95); rod('black', [365, 552.4, 1.02], [371, 552.4, 1.02], 0.02); }
  for (const v of [510, 554.4]) box('black', 409, v, 0, 421, v + 2.6, 2.06); if (inside) box('black', 409, 510, 2.01, 421, 557, 2.06);

  /* ---------- Doors ---------- */
  const door = (u, v, wide, du, dv) => leaf(X(v), Z(u), wide * K, -dv, du);
  door(886, 509, 46, 0.03, -1); door(1106, 509, 47, -0.03, -1); door(1086, 366, 47, -1, 0.03); door(1180, 525, 46, 1, 0.03); door(958, 590, 41, 0.995, 0.1); door(1073, 606, 46, -1, 0);
  if (!edit) for (const [a, u] of [[367, 898.6], [403, 901]]) { box('base', u - 0.9, a, 0.01, u + 0.9, a + 38, DOOR - 0.01); if (inside) for (const [p, q] of [[0.15, 0.9], [1.05, 1.9]]) { box('line', u - 1.1, a + 5, p, u + 1.1, a + 33, q); box('base', u - 1.4, a + 6.5, p + 0.025, u + 1.4, a + 31.5, q - 0.025); } } // sliding closet doors
  if (edit) { add('steel', new THREE.CylinderGeometry(0.27, 0.27, 1.45, 24).translate(X(482), 0.8, Z(928))); add('metal', new THREE.CylinderGeometry(0.05, 0.05, 1.1, 12).translate(X(482), 2.05, Z(928))); box('metal', 953, 462, 0.25, 987, 498, 1.7); box('black', 958, 498, 0.45, 982, 498.6, 0.75); } // what the plan draws in there: a heater and a boiler, a guess at how they look
  if (!edit) for (const a of [908.4, 950.2]) box('metal', a, 512.5, 0.01, a + 41.4, 514.5, DOOR - 0.01); if (!edit) for (const u of [946, 954]) box('black', u - 0.7, 514.5, 0.98, u + 0.7, 517, 1.1); // the boiler closet

  /* ---------- Kitchen ---------- */
  if (edit) { box('mosaic', 655, 679.2, 0.92, 850, 680, 1.4); box('mosaic', 849.2, 589, 0.92, 850, 679.2, 1.4); } else {
  const panel = (axis, at, a, b, y0, y1, out) => { // a cherry door with a raised middle. axis u: it runs along the building at v = at; out: which way it faces
    const p = (m, i, d) => (axis === 'u' ? box(m, a + i, Math.min(at, at + out * d), y0 + i * K, b - i, Math.max(at, at + out * d), y1 - i * K) : box(m, Math.min(at, at + out * d), a + i, y0 + i * K, Math.max(at, at + out * d), b - i, y1 - i * K));
    p('cherry', 0.5, 1); p('cherryd', 3.4, 1.12); p('cherryl', 4.4, 1.35);
  };
  const front = (axis, at, stops, y0, y1, out) => stops.slice(1).forEach((b, i) => panel(axis, at, stops[i], b, y0, y1, out));
  const BASE = [703, 728, 752, 777], RET = [589, 603, 618];
  box('cherryd', 703, 648, 0, 850, 680, 0.1); box('cherry', 703, 645, 0.1, 850, 680, 0.88); box('cherry', 814, 589, 0.1, 850, 645, 0.88); box('cherryd', 817, 589, 0, 850, 645, 0.1);
  front('u', 645, BASE, 0.12, 0.68, -1); front('u', 645, BASE, 0.7, 0.86, -1); front('v', 814, RET, 0.12, 0.68, -1); panel('v', 814, 589, 618, 0.7, 0.86, -1);
  const wedge = (m, pts, y0, y1) => prism(m, pts.map(([u, v]) => [X(v), Z(u)]), y0, Math.min(y1, CUT)); // the corner cabinet, cut across at 45°
  wedge('cherry', [[777, 645], [814, 618], [815, 646]], 0.1, 0.88); wedge('counter', [[775, 643], [812, 616], [815, 646]], 0.88, 0.92);
  box('counter', 703, 643, 0.88, 850, 680, 0.92); box('counter', 812, 589, 0.88, 850, 643, 0.92);
  { const a = [782, 639.7], b = [809, 620], n = [-0.59, -0.807], q = (k, d) => [a[0] + (b[0] - a[0]) * k + n[0] * d, a[1] + (b[1] - a[1]) * k + n[1] * d]; for (const [m, i, d, y0, y1] of [['cherryd', 0.1, 0.5, 0.2, 0.8], ['cherryl', 0.13, 0.9, 0.22, 0.78]]) wedge(m, [q(i, 0), q(1 - i, 0), q(1 - i, d), q(i, d)], y0, y1); }
  if (inside) { box('mosaic', 703, 679.2, 0.92, 850, 680, 1.4); box('mosaic', 655, 679.2, 0.9, 703, 680, 1.4); box('mosaic', 849.2, 589, 0.92, 850, 680, 1.4); }
  thingSink();
  function thingSink() { const c = [822, 652]; const g = new THREE.CylinderGeometry(0.2, 0.2, 0.006, 28).scale(1.15, 1, 0.85).rotateY(Math.PI / 4).translate(X(c[1]), 0.924, Z(c[0])), r = new THREE.CylinderGeometry(0.17, 0.17, 0.004, 28).scale(1.15, 1, 0.85).rotateY(Math.PI / 4).translate(X(c[1]), 0.927, Z(c[0])); add('steel', g); add('off', r); rod('pipe', [833, 664, 0.92], [833, 664, 1.16], 0.025); rod('pipe', [833, 664, 1.15], [824, 655, 1.12], 0.022); }
  // stove
  box('steel', 657, 641, 0.08, 702, 679, 0.9); box('black', 657, 640.6, 0.9, 702, 676, 0.93); box('black', 657, 639.6, 0.76, 702, 641, 0.9); box('off', 663, 640.4, 0.32, 696, 641, 0.66); box('black', 660, 640.7, 0.28, 699, 641, 0.7); box('steel', 657, 676, 0.9, 702, 679.5, 1.14); if (inside) { box('black', 672, 675.7, 1.02, 688, 676, 1.1); }
  rod('steel', [660, 638, 0.73], [699, 638, 0.73], 0.025); rod('steel', [660, 638, 0.24], [699, 638, 0.24], 0.02); for (const u of [664, 672, 687, 695]) box('steel', u - 1.4, 638.6, 0.81, u + 1.4, 639.6, 0.86); for (const u of [668, 691]) for (const v of [649, 666]) for (const [a, b] of [[8, 0.7], [0.7, 7]]) box('off', u - a, v - b, 0.93, u + a, v + b, 0.955);
  // fridge, freezer on top
  box('off', 609, 646, 0.02, 654, 679, 1.7); box('steel', 609.3, 641, 0.08, 653.7, 646, 1.13); if (inside) box('steel', 609.3, 641, 1.15, 653.7, 646, 1.69); box('off', 609.6, 642, 0.02, 653.4, 646, 0.08); rod('pipe', [650, 638.6, 0.62], [650, 638.6, 1.08], 0.032); if (inside) rod('pipe', [650, 638.6, 1.2], [650, 638.6, 1.6], 0.032);
  if (inside) { // wall cabinets, microwave
    const T = 2.44; box('cherry', 703, 662, 1.4, 850, 680, T); box('cherry', 832, 589, 1.4, 850, 662, T); wedge('cherry', [[803, 662], [832, 639], [834, 664]], 1.4, T); front('u', 662, [703, 727, 751, 769, 787, 803], 1.42, T - 0.03, -1); front('v', 832, [589, 606, 623, 639], 1.42, T - 0.03, -1);
    { const a = [804.5, 660.8], b = [830.5, 640.2], n = [-0.62, -0.784], q = (k, d) => [a[0] + (b[0] - a[0]) * k + n[0] * d, a[1] + (b[1] - a[1]) * k + n[1] * d]; for (const [m, i, d, y] of [['cherryd', 0.13, 0.5, 0.09], ['cherryl', 0.17, 0.9, 0.11]]) wedge(m, [q(i, 0), q(1 - i, 0), q(1 - i, d), q(i, d)], 1.4 + y, T - y); }
    box('cherry', 655, 662, 1.86, 703, 680, T); front('u', 662, [655, 679, 703], 1.88, T - 0.03, -1); box('cherry', 606, 654, 1.92, 655, 680, T); front('u', 654, [606, 630.5, 655], 1.94, T - 0.03, -1); box('cherryd', 606, 661, T, 850, 680, KITCHEN); box('cherryd', 831, 589, T, 850, 662, KITCHEN);
    box('steel', 657, 658, 1.43, 702, 679, 1.86); box('off', 662, 657.6, 1.5, 688, 658, 1.78); box('off', 690.5, 657.6, 1.5, 700, 658, 1.78); rod('pipe', [689.3, 656, 1.52], [689.3, 656, 1.77], 0.022); box('lamp', 690, 575, KITCHEN - 0.05, 770, 600, KITCHEN);
  }
  }

  /* ---------- Bathroom ---------- */
  thing('tub', 60, 30, 18, '#f7f7f5', X(634.5), Z(881.5), 0); thing('vanity', 24, 19, 32, '#f5f5f2', X(661), Z(929), 90); thing('toilet', 15, 27, 29, '#f7f7f5', X(655), Z(978), 90);
  box('wtile', 856, 679.2, 0, 906, 680, BATH); box('wtile', 906, 679.2, 0, 1004, 680, 1.22); box('wtile', 856, 588, 0, 856.8, 679.2, BATH); box('wtile', 856.8, 588, 0, 906, 588.8, BATH);
  if (inside) { box('mirror', 908, 679, 1.24, 1003, 680, 2.12); rod('pipe', [904, 589, 2.0], [904, 679, 2.0], 0.025); rod('pipe', [881, 679, 1.92], [881, 671, 1.98], 0.02); rod('pipe', [881, 672, 1.99], [881, 668, 1.96], 0.07); rod('pipe', [886, 677.5, 1.25], [886, 677.5, 1.9], 0.012); box('pipe', 878, 678.4, 0.98, 884, 679.2, 1.08); box('pipe', 880, 673, 0.62, 882.5, 679.2, 0.66); rod('pipe', [929, 673, 0.84], [929, 673, 1.0], 0.02); rod('pipe', [929, 673, 1.0], [929, 666, 0.97], 0.018); }

  /* ---------- Walk-in closet: wire shelves on the far wall, shelf and rod by the door ---------- */
  if (inside) {
    for (const y of [1.08, 1.62, 1.95]) { rod('base', [965, 351, y], [965, 446, y], 0.014); for (let v = 352; v < 446; v += 4) rod('base', [948.5, v, y], [965, v, y], 0.005); } for (const v of [372, 424]) box('base', 948, v - 0.8, 0.05, 949.6, v + 0.8, 2.2);
    box('base', 1070, 420, 1.62, 1088, 511, 1.645); rod('post', [1076, 421, 1.54], [1076, 510, 1.54], 0.032); rod('post', [1005, 496, 2.0], [1086, 496, 2.0], 0.032); box('base', 903, 352, 1.7, 940, 446, 1.72); rod('post', [922, 351, 1.62], [922, 446, 1.62], 0.03);
  }

  /* ---------- Balcony: iron railing, posts, tin roof on rafters ---------- */
  const rail = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) * K, n = Math.round(L / 0.115), at = (k, y) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, y - 0.05]; rod('black', at(0, 1), at(1, 1), 0.035); rod('black', at(0, 0.1), at(1, 0.1), 0.025); for (let i = 0; i <= n; i++) rod('black', at(i / n, i % 12 ? 0.1 : 0), at(i / n, 1), i % 12 ? 0.013 : 0.03); };
  rail([52, 346], [52, 684]); rail([52, 346], [225, 346]); rail([52, 684], [225, 684]);
  for (const v of [350, 515, 680]) box('post', 53, v - 2.6, -0.05, 58, v + 2.6, 2.2);
  if (inside) {
    const roof = (u) => 2.34 + ((u - 46) / 179) * 0.42; box('black', 53, 342, 2.2, 58, 688, 2.3); for (let v = 346; v < 690; v += 33.6) rod('post', [50, v, roof(50) - 0.045], [225, v, roof(225) - 0.045], 0.07);
    const g = new THREE.PlaneGeometry(1, 1), p = g.attributes.position, uv = g.attributes.uv; [[30, 338], [30, 692], [225, 338], [225, 692]].forEach(([u, v], i) => { p.setXYZ(i, X(v), roof(u), Z(u)); uv.setXY(i, v * K, u * K); }); g.computeVertexNormals(); add('tin', g);
  }

  /* ---------- What is left only shows when you stand inside: ceilings, baseboards, lights, and the view out ---------- */
  if (!inside) return;
  const roofed = (u0, v0, u1, v1, y = HIGH) => put('ceil', X(v1), y, Z(u0), X(v0), HIGH + 0.12, Z(u1));
  for (const r of [[237, 350, 409, 680], [421, 350, 600, 680], [606, 350, 897, 511], [903, 350, 942, 447], [948, 350, 1088, 447], [1003, 447, 1088, 511], [1094, 350, 1473, 511], [606, 516, 850, 680, KITCHEN], [850, 516, 1004, 583], [1004, 516, 1172, 600], [1178, 516, 1473, 600], [1284, 600, 1473, 680], [856, 588, 1004, 680, BATH]]) roofed(...r);
  put('white', X(692), HIGH + 0.002, Z(225), X(338), HIGH + 0.25, Z(1485)); // the floor above, so no sun slips in over the walls
  const skirt = (u0, v0, u1, v1) => box('base', u0, v0, 0, u1, v1, 0.1), sx = (v, side, ...runs) => runs.forEach(([a, b]) => skirt(a, side > 0 ? v : v - 0.9, b, side > 0 ? v + 0.9 : v)), sy = (u, side, ...runs) => runs.forEach(([a, b]) => skirt(side > 0 ? u : u - 0.9, a, side > 0 ? u + 0.9 : u, b)); // along v = or u =, on that side of the wall
  sx(350, 1, [421, 600], [606, 897], [903, 942], [948, 1088], [1094, 1473]); sx(680, -1, [421, 600], [1284, 1460]); sx(511, -1, [606, 836], [892, 897], [1003, 1088], [1094, 1100], [1157, 1473]); sx(516, 1, [606, 836], [892, 904], [996, 1100], [1157, 1172], [1178, 1473]);
  sy(421, 1, [350, 508], [559, 680]); sy(600, -1, [350, 516], [583, 680]); sy(606, 1, [350, 511], [583, 640]); sy(897, -1, [350, 363], [445, 511]); sy(948, 1, [350, 447]); sy(1088, -1, [417, 511]); sy(1094, 1, [417, 511]); sy(1473, -1, [350, 511], [516, 657]); sy(1172, -1, [575, 600]); sy(1178, 1, [575, 600]); sy(1284, 1, [612, 680]); sx(600, -1, [1010, 1023], [1077, 1172], [1178, 1284]); sx(583, -1, [794, 913], [964, 1004]); sx(447, -1, [948, 1003]); sy(1003, 1, [452, 511]);
  const dome = (u, v, y = HIGH) => { const at = (g, d) => g.translate(X(v), y - d, Z(u)); add('brassy', at(new THREE.CylinderGeometry(0.17, 0.15, 0.04, 28), 0.02)); add('lamp', at(new THREE.SphereGeometry(0.14, 24, 10, 0, 7, Math.PI / 2, Math.PI / 2).scale(1, 0.75, 1), 0.04)); };
  if (!edit) { dome(752, 431); dome(1230, 431); dome(1090, 560); dome(925, 550); dome(1035, 420); dome(1380, 600); dome(945, 640, BATH); }
  for (const [u, v] of [[480, 420], [480, 610], [550, 420], [550, 610], [300, 430], [300, 600]]) add('lamp', new THREE.CylinderGeometry(0.06, 0.06, 0.01, 20).translate(X(v), HIGH - 0.004, Z(u)));
  rod('red', [618, 511, 2.58], [618, 430, 2.58], 0.035); rod('red', [618, 432, 2.6], [618, 432, 2.5], 0.03); rod('red', [596, 408, 2.5], [588, 408, 2.5], 0.03); // sprinkler pipe

  to('far'); // drawn from the photos' views: the houses across the street, a bare tree, the low roof and the brick house behind
  const far = (m, u0, v0, y0, u1, v1, y1) => put(m, X(v1), y0, Z(u0), X(v0), y1, Z(u1)), M = 1 / K;
  far('street', 1486, -1500, -4.3, 1486 + 60 * M, 2500, -4.2); far('slab', 1486, -1500, -4.2, 1486 + 4 * M, 2500, -4.12);
  const W0 = 1486 + 17 * M; for (const [a, b, h, m] of [[-900, 60, 5, 'cream'], [64, 760, 5.4, 'siding'], [766, 1200, 4.2, 'cream'], [1206, 2300, 6, 'siding']]) { far(m, W0, a, -4.2, W0 + 8 * M, b, h); far('off', W0 - 4, a, h - 0.25, W0 + 8 * M, b, h); for (let v = a + 60; v < b - 60; v += 150) for (const y of [-3, 0.1, 3.0]) if (y + 1.6 < h) { far('base', W0 - 5, v - 5, y - 0.1, W0, v + 58, y + 1.6); far('off', W0 - 7, v, y, W0, v + 53, y + 1.5); far('base', W0 - 8, v, y + 0.72, W0, v + 53, y + 0.78); } }
  const branch = (p, a, tilt, len, t, n) => { const q = [p[0] + Math.cos(a) * Math.sin(tilt) * len, p[1] + Math.cos(tilt) * len, p[2] + Math.sin(a) * Math.sin(tilt) * len]; bar('bark', p, q, t); if (n) for (let i = 0; i < 3; i++) branch(q, a + i * 2.1 + n * 0.7, Math.min(1.25, tilt + 0.28 + i * 0.09), len * 0.72, t * 0.6, n - 1); };
  branch([X(430), -4.2, Z(1486 + 5 * M)], 0.4, 0.05, 2.9, 0.26, 5); branch([X(1000), -4.2, Z(1486 + 5 * M)], 2, 0.05, 2.6, 0.22, 4);
  far('slab', 46 - 9 * M, -700, -0.75, 40, 1500, -0.65); far('cream', 46 - 9 * M, -700, -0.75, 46 - 8.7 * M, 1500, 0.35); far('street', -2600, -1600, -4.4, 40, 2600, -4.3);
  const B0 = 46 - 15 * M; for (const [a, b, h, m] of [[-900, 120, 4.2, 'siding'], [124, 900, 7, 'cream'], [904, 1900, 5, 'white']]) { far(m, B0 - 8 * M, a, -4.3, B0, b, h); far('off', B0, a, h - 0.3, B0 + 9, b, h); for (let v = a + 70; v < b - 60; v += 165) for (const y of [-2.6, 0.5, 3.6]) if (y + 1.7 < h) { far('off', B0, v, y, B0 + 4, v + 58, y + 1.6); far('base', B0, v - 4, y - 0.12, B0 + 8, v + 62, y); far('base', B0, v, y + 0.77, B0 + 5, v + 58, y + 0.83); } }
  for (const y of [0.35, 3.45]) { far('black', B0, 440, y - 0.06, B0 + 1.1 * M, 640, y); for (let v = 440; v <= 640; v += 10) rod('black', [B0 + 1.1 * M, v, y], [B0 + 1.1 * M, v, y + 0.9], 0.03); rod('black', [B0 + 1.1 * M, 440, y + 0.9], [B0 + 1.1 * M, 640, y + 0.9], 0.05); } for (const s of [0, 26]) rod('black', [B0 + 0.4 * M + s, 470, 3.4], [B0 + 0.4 * M + s, 610, 0.4], 0.06); // fire escape
  for (let i = 0; i < 9; i++) branch([X(300 - i * 45), -0.7, Z(30 - i * 38)], i * 1.3, 0.2, 0.85, 0.045, 3); // the overgrown corner by the railing
}

export const mount = (stage, opts) => mountPlace(stage, { VIEWS, ROOMS, WALK, looks, build }, opts);
