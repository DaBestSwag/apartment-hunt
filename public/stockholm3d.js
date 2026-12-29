/* 253 Stockholm St #1B, built from the listing's 20 photos (Nooklyn, looked at Dec 28, 2026). Shown by scan3d.js, walked through with walk3d.js.
   There is no floor plan and no scan. The cameras of 11 photos and the walls they show were solved together, scaled by things with a known size (dishwasher, range, counter, doors) and by the city's depth for the building (60 ft).
   So the layout is right and the sizes are estimates, good to about half a foot. Everything here is in those feet: u from the yard wall (0) to the street (60), s from the chimney wall (0) across, h up from the floor.
   Turned into metres below: z runs to the street, x away from the stairs. The yard and what is seen past it are placed by eye. */
import * as THREE from 'three';
import { mountPlace } from './scan3d.js';

export const F = 0.3048, X = (s) => (5.7 - s) * F, Z = (u) => (u - 12) * F, HIGH = 9.5, DOOR = 6.65, DECK = -0.17, YARD = -2.1, BATH = 8.4;
const VIEWS = { main: [X(15.7), Z(-15.5), X(-0.5), Z(60.5), 0], yard: [X(24.5), Z(-37), X(-1.5), Z(-0.5), YARD * F] };
const room = (name, u0, s0, u1, s1, size, view = 'main') => [name, view, X(s1), Z(u0), X(s0), Z(u1), size];
const ROOMS = [
  room('Living room', 29.7, 0, 51.03, 8.4, 'about 21 × 8½ ft'), room('Rear bedroom', 0, 0, 12.12, 11.4, 'about 12 × 11½ ft'), room('Front bedroom', 51.43, 0, 59.95, 9.25, 'about 8½ × 9 ft'), room('Kitchen', 18.46, 0, 29.7, 8.06, 'about 11 × 8 ft'),
  room('Deck', -13.3, -0.3, -0.55, 9.3, 'about 13 × 9½ ft'), room('Bathroom', 17.66, 8.4, 22.7, 15.3, 'about 5 × 7 ft'), room('Dining nook', 12.52, 0, 18.46, 11.1, 'about 6 × 11 ft'), room('Yard', -36.5, -0.3, -13.3, 24, 'looks shared with next door', 'yard'),
];
const spot = (u, s, turn, tilt = 0) => [X(s), Z(u), turn, tilt];
/* the ground outside is lower than the floor: the deck a step down, then three steps to the yard */
export const STEPS = [4.7, 8.9], ground = (x, z) => { const s = 5.7 - x / F, u = z / F + 12; return (u > -0.3 ? 0 : u > -13.3 && s < 9.6 ? DECK : s > STEPS[0] && s < STEPS[1] && u > -16.4 ? DECK + (YARD - DECK) * Math.max(0, (-13.95 - u) / 2.45) : YARD) * F; };
const WALK = {
  high: HIGH * F, bounds: [X(23.6), Z(-35.8), X(0), Z(59.95)], ground, light: 'data/light/stockholm3d.bin', first: 'Living room', sun: { from: [-7, 13, -17], color: '#ffeccf', power: 3.1 },
  spots: { // most stand where the listing's photo was taken
    'Living room': spot(30.4, 3.9, 1, -3), Kitchen: spot(29, 1.3, 132, -8), 'Dining nook': spot(13.4, 1.1, 43, -4), 'Front bedroom': spot(52.3, 7.6, -37, -5), 'Rear bedroom': spot(11.3, 9.8, 220, -4), Bathroom: spot(18.3, 9.8, 35, -14), Deck: spot(-3.2, 2.5, 153, -4), Yard: spot(-17.5, 8, 150, -6),
  },
  lamps: [...[16.1, 31.8, 40.2, 47.8].map((u) => [X(4.1), 8.9 * F, Z(u), 1.45]), [X(4.1), 8.9 * F, Z(24), 0.8], [X(4.6), 8.8 * F, Z(6.6), 1.5], [X(5.2), 8.8 * F, Z(55.4), 1.4], [X(11.8), 7.9 * F, Z(20), 1.2]],
};
WALK.tint = { oak: '#b87c43', frost: '#dfe6e6', steel: '#a49e95', brick: '#8f5a43', walnut: '#4b2a20', quartz: '#ddd3c1', tile: '#efefec', octo: '#dcdcd8', turf: '#4d6d33', siding: '#cbc4b0', plank: '#5f584a', soil: '#6d5a45', flag: '#8d8b86', wicker: '#4b4744', camo: '#4d5a3d', leaf: '#40602b', bamboo: '#4d6a30', iron: '#1c1d20', slot: '#cfcdc6', light: '#c9a26b' }; // the overall colour of each drawn surface, for the light that bounces off it

export const looks = ({ tex, rand }) => {
  const specks = (g, s, n, r, colors) => { for (let i = 0; i < n; i++) { g.fillStyle = colors[(rand() * colors.length) | 0]; g.fillRect(rand() * s, rand() * s, 1 + rand() * r, 1 + rand() * r); } };
  const strips = (n, long, color) => (g, s) => { for (let i = 0; i < n; i++) for (let j = -1; j < long; j++) { const w = s / n, h = s / long, y = (j + ((i * 0.37 + ((i * i) % 5) * 0.13) % 1)) * h; g.fillStyle = color(); g.fillRect(i * w, y, w, h); g.fillStyle = 'rgba(60,24,6,.42)'; g.fillRect(i * w, y, w, 1.5); g.fillStyle = 'rgba(60,24,6,.26)'; g.fillRect(i * w, y, 1.2, h); for (let k = 0; k < 7; k++) { g.fillStyle = `rgba(96,42,10,${rand() * 0.15})`; g.fillRect(i * w + rand() * w, y + rand() * h * 0.4, 1.2, h * 0.6); } } };
  const leaves = (n, w, h, hue) => (g, s) => { g.clearRect(0, 0, s, s); for (let i = 0; i < n; i++) { const a = rand() * 6.3, r = Math.sqrt(rand()) * s * 0.43; g.save(); g.translate(s / 2 + Math.cos(a) * r, s / 2 + Math.sin(a) * r); g.rotate(rand() * 6.3); g.fillStyle = `hsl(${hue + rand() * 26} ${28 + rand() * 20}% ${15 + rand() * 24}%)`; g.beginPath(); g.ellipse(0, 0, w * (0.6 + rand() * 0.6), h * (0.6 + rand() * 0.6), 0, 0, 7); g.fill(); g.restore(); } };
  return {
    oak: { map: tex(1024, 0.92, 2.7, strips(16, 3, () => (rand() < 0.06 ? `hsl(${26 + rand() * 4} 43% ${44 + rand() * 5}%)` : `hsl(${27 + rand() * 6} ${48 + rand() * 9}% ${50 + rand() * 6}%)`))) }, // 2¼ inch strips, running along the building
    brick: { map: tex(512, 0.86, 0.62, (g, s) => { g.fillStyle = '#8f7d6d'; g.fillRect(0, 0, s, s); const n = 8, h = s / n, w = s / 4; for (let j = 0; j < n; j++) for (let i = -1; i < 4; i++) { g.fillStyle = `hsl(${14 + rand() * 12} ${32 + rand() * 18}% ${32 + rand() * 19}%)`; const x = i * w + (j % 2 ? w / 2 : 0), f = g.fillStyle; g.fillRect(x + 3, j * h + 3, w - 6, h - 6); if (x < 0) { g.fillStyle = f; g.fillRect(x + s + 3, j * h + 3, w - 6, h - 6); } } specks(g, s, 3500, 5, ['rgba(20,10,8,.22)', 'rgba(220,190,170,.13)']); }) },
    walnut: { map: tex(512, 0.6, 0.6, (g, s) => { g.fillStyle = '#4d2b20'; g.fillRect(0, 0, s, s); for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '20,8,5' : '130,82,60'},${rand() * 0.2})`; g.fillRect(rand() * s, rand() * s, 1.4, 40 + rand() * 160); } }) },
    quartz: { map: tex(256, 0.5, 0.5, (g, s) => { g.fillStyle = '#e4dccb'; g.fillRect(0, 0, s, s); specks(g, s, 2600, 2, ['rgba(150,130,100,.22)', 'rgba(255,255,255,.3)']); }) },
    tile: { map: tex(512, 0.406, 0.208, (g, s) => { g.fillStyle = '#f5f5f3'; g.fillRect(0, 0, s, s); g.fillStyle = '#c4beb2'; g.fillRect(0, 0, s, 7); g.fillRect(0, s / 2, s, 7); g.fillRect(0, 0, 4, s); }) }, // 4 by 16 inches, joints lined up
    octo: { map: tex(256, 0.2, 0.2, (g, s) => { g.fillStyle = '#b9b7b0'; g.fillRect(0, 0, s, s); const w = s / 4; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = '#f2f2ef'; g.beginPath(); for (const [k, [a, b]] of [[0.24, 0.03], [0.76, 0.03], [0.97, 0.24], [0.97, 0.76], [0.76, 0.97], [0.24, 0.97], [0.03, 0.76], [0.03, 0.24]].entries()) g[k ? 'lineTo' : 'moveTo']((i + a) * w, (j + b) * w); g.fill(); } g.fillStyle = '#17181a'; for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) { g.save(); g.translate(i * w, j * w); g.rotate(Math.PI / 4); g.fillRect(-w * 0.15, -w * 0.15, w * 0.3, w * 0.3); g.restore(); } }) },
    turf: { map: tex(512, 0.8, 0.8, (g, s) => { g.fillStyle = '#4c6b30'; g.fillRect(0, 0, s, s); for (let i = 0; i < 12000; i++) { g.fillStyle = `hsl(${84 + rand() * 20} ${24 + rand() * 15}% ${19 + rand() * 24}%)`; g.fillRect(rand() * s, rand() * s, 1.6, 4 + rand() * 7); } specks(g, s, 90, 7, ['rgba(150,110,60,.5)', 'rgba(190,150,90,.45)']); }) },
    siding: { map: tex(128, 0.42, 0.42, (g, s) => { g.fillStyle = '#cfcbc0'; g.fillRect(0, 0, s, s); for (const y of [0, s / 3, (2 * s) / 3]) { g.fillStyle = 'rgba(80,72,50,.5)'; g.fillRect(0, y, s, 3); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(0, y + 3, s, 4); } }) },
    plank: { map: tex(256, 0.28, 1.6, (g, s) => { for (let i = 0; i < 2; i++) { g.fillStyle = `hsl(${38 + rand() * 14} ${12 + rand() * 6}% ${32 + rand() * 6}%)`; g.fillRect((i * s) / 2, 0, s / 2, s); g.fillStyle = 'rgba(25,22,12,.6)'; g.fillRect((i * s) / 2, 0, 4, s); } for (let i = 0; i < 300; i++) { g.fillStyle = `rgba(${rand() < 0.4 ? '70,90,40' : '30,26,16'},${rand() * 0.22})`; g.fillRect(rand() * s, rand() * s, 2, 20 + rand() * 90); } }) },
    soil: { map: tex(512, 1.7, 1.7, (g, s) => { g.fillStyle = '#6f5b45'; g.fillRect(0, 0, s, s); specks(g, s, 9000, 6, ['rgba(40,28,18,.28)', 'rgba(170,146,112,.2)', 'rgba(82,104,50,.3)', 'rgba(120,80,45,.25)']); }) },
    flag: { map: tex(256, 1.2, 1.2, (g, s) => { g.fillStyle = '#918f8a'; g.fillRect(0, 0, s, s); specks(g, s, 3000, 9, ['rgba(50,48,46,.06)', 'rgba(220,214,206,.07)', 'rgba(120,96,84,.06)']); }) },
    camo: { map: tex(512, 1.1, 1.1, (g, s) => { g.fillStyle = '#39432d'; g.fillRect(0, 0, s, s); for (let i = 0; i < 900; i++) { g.fillStyle = `hsl(${62 + rand() * 40} ${16 + rand() * 16}% ${18 + rand() * 30}%)`; g.beginPath(); g.ellipse(rand() * s, rand() * s, 8 + rand() * 12, 5 + rand() * 7, rand() * 3, 0, 7); g.fill(); } }) },
    wicker: { map: tex(128, 0.09, 0.09, (g, s) => { g.fillStyle = '#3b3735'; g.fillRect(0, 0, s, s); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { g.fillStyle = (i + j) % 2 ? '#66605c' : '#524d4a'; g.fillRect((i * s) / 4 + 3, (j * s) / 4 + 3, s / 4 - 6, s / 4 - 6); } }) },
    leaf: { map: tex(512, 1, 1, leaves(520, 21, 12, 78)), alphaTest: 0.5, side: THREE.DoubleSide }, bamboo: { map: tex(512, 1, 1, leaves(560, 30, 5, 72)), alphaTest: 0.5, side: THREE.DoubleSide },
    cream: '#f2ede1', brass: '#b4b1aa', rose: '#cdb8ac', ceil: '#f5f1e8', base: '#fbfaf7', white: '#f8f6f0', orange: '#c98d4e', knob: '#6f6b66', steel: { map: tex(256, 0.75, 1.5, (g, s) => { const k = g.createLinearGradient(0, 0, s, s * 0.5); for (const [a, c] of [[0, '#a39c92'], [0.3, '#c0bab1'], [0.55, '#8f887e'], [0.8, '#b1aba2'], [1, '#a39c92']]) k.addColorStop(a, c); g.fillStyle = k; g.fillRect(0, 0, s, s); for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? '60,54,48' : '255,255,255'},.05)`; g.fillRect(0, rand() * s, s, 1); } }) }, steeld: '#8e8983', black: '#17181a', off: '#2b2c2f', chrome: '#b4b8bc', iron: '#1d1e21', frost: { color: '#e9eeee', emissive: '#7d888b' }, mirror: '#c9d4d8', slot: '#a9a69e', amber: '#e8751f', china: '#f7f7f5', lamp: '#fffdf6', table: '#4b3226', tableb: '#4a3a33', light: '#c9a26b', cane: '#5f7038', bark: '#5f5044', clay: '#a5623f', street: '#66676a', walk: '#a5a39d', red: '#a8372c', grey: '#59616b', dim: '#d2cbb8', yellow: '#d9a21b',
  };
};

/* edit: drawn for the full editor (h3d-place.js), where the kitchen, bathroom, lights and furniture are real objects and the doors really open */
export function build({ put, wall, leaf, thing, bar, prism, add, to, CUT, inside, edit }) {
  const box = (m, u0, s0, h0, u1, s1, h1) => { const y1 = Math.min(h1 * F, Math.max(CUT, 0)); if (y1 > h0 * F) put(m, X(s1), h0 * F, Z(u0), X(s0), y1, Z(u1)); }; // a box from its two corners, in feet; from above, nothing is taller than the cut walls
  const rod = (m, a, b, t) => { const [p, q] = a[2] <= b[2] ? [a, b] : [b, a], top = CUT / F; if (p[2] >= top) return; const k = q[2] > top ? (top - p[2]) / (q[2] - p[2]) : 1, e = q.map((v, i) => p[i] + (v - p[i]) * k); bar(m, [X(p[1]), p[2] * F, Z(p[0])], [X(e[1]), e[2] * F, Z(e[0])], t * F); }; // [u, s, h]
  /* Walls between their two faces. holes: [from, to, bottom, top]. Inside, a wall is built in lengths that end where another meets it, so the light of one room doesn't smear into the next */
  const JU = [0, 12.12, 12.52, 17.26, 17.66, 22.7, 23.1, 29.7, 45.93, 46.33, 51.03, 51.43, 59.95], JS = [0, 8.06, 8.4, 9.25, 11.1, 11.4, 15.3];
  const runs = (a, b, holes, joints) => { const at = inside && !edit ? joints.filter((j) => j > a && j < b && !holes.some((h) => j > h[0] && j < h[1])) : []; return [a, ...at].map((p, i) => { const q = at[i] ?? b; return [p, q, holes.filter((h) => h[0] >= p && h[1] <= q)]; }); };
  const M = ([c, d, y0, y1]) => [y0 * F, y1 * F];
  const along = (s0, s1, a, b, holes = [], o = {}) => { for (const [p, q, hs] of runs(a, b, holes, JU)) wall('z', X((s0 + s1) / 2), Z(p), Z(q), hs.map((h) => [Z(h[0]), Z(h[1]), ...M(h)]), { mat: 'cream', ...o, t: (s1 - s0) * F }); };
  const across = (u0, u1, a, b, holes = [], o = {}) => { for (const [p, q, hs] of runs(a, b, holes, JS)) wall('x', Z((u0 + u1) / 2), X(q), X(p), hs.map((h) => [X(h[1]), X(h[0]), ...M(h)]).reverse(), { mat: 'cream', ...o, t: (u1 - u0) * F }); };
  /* White casing, 4 inches wide, around an opening a..b in a wall across the building (dir 'x', faces u0 and u1) or along it ('z', faces s0 and s1). sides: which faces */
  const casing = (dir, f0, f1, a, b, y0, y1, sides = [0, 1], w = 0.33, m = 'base') => {
    for (const k of sides) { const [p, q] = k ? [f1, f1 + 0.07] : [f0 - 0.07, f0], c = (a0, h0, a1, h1) => (dir === 'x' ? box(m, p, a0, h0, q, a1, h1) : box(m, a0, p, h0, a1, q, h1)); c(a - w, y0 ? y0 - w : 0, a, y1); c(b, y0 ? y0 - w : 0, b + w, y1); c(a - w, y1, b + w, y1 + w); if (y0) c(a, y0 - w, b, y0); }
    const j = (a0, h0, a1, h1) => (dir === 'x' ? box(m, f0 - 0.01, a0, h0, f1 + 0.01, a1, h1) : box(m, a0, f0 - 0.01, h0, a1, f1 + 0.01, h1)); j(a, y0, a + 0.05, y1); j(b - 0.05, y0, b, y1); j(a + 0.05, y1 - 0.05, b - 0.05, y1); if (y0) j(a + 0.05, y0, b - 0.05, y0 + 0.05); // and the lining of the opening itself
  };

  /* ---------- Outside walls ---------- */
  const DECKDOOR = [1.38, 3.67, 0, 6.55], BACK = [6.28, 8.5, 2.35, 8.49], FRONT = [[0.92, 3.03, 2.1, 7.96], [5.98, 8.09, 2.1, 7.96]];
  along(-0.5, 0, -0.5, 60.45); across(-0.5, 0, 0, 11.8, [DECKDOOR, BACK]); across(59.95, 60.45, 0, 9.25, FRONT);
  along(11.4, 11.8, 0, 12.52); along(11.1, 11.5, 12.52, 17.26); along(9.25, 9.65, 46.33, 60.45, [[47.95, 50.5, 0, DOOR]]); along(8.4, 8.8, 29.7, 46.33); across(45.93, 46.33, 8.8, 9.65);
  along(15.3, 15.7, 17.26, 23.1); across(22.7, 23.1, 8.4, 15.3); along(8.06, 8.4, 17.66, 29.7);
  /* ---------- Inside walls; both bedrooms borrow light through a high window onto the living room ---------- */
  const DR = [8.33, 10.69, 0, DOOR], TR = [2.7, 5.44, 7.07, 8.11], DF = [6.28, 8.63, 0, DOOR], TF = [1.66, 4.27, 7.04, 8.12], DB = [9, 10.77, 0, DOOR];
  across(12.12, 12.52, 0, 11.4, [TR, DR]); across(51.03, 51.43, 0, 9.25, [TF, DF]); across(17.26, 17.66, 8.06, 15.3, [DB]);
  casing('x', 12.12, 12.52, DR[0], DR[1], 0, DOOR); casing('x', 51.03, 51.43, DF[0], DF[1], 0, DOOR); casing('x', 17.26, 17.66, DB[0], DB[1], 0, DOOR, [0]); casing('z', 9.25, 9.65, 47.95, 50.5, 0, DOOR, [0]); casing('x', -0.5, 0, DECKDOOR[0], DECKDOOR[1], 0, DECKDOOR[3]);
  if (inside) for (const [f0, f1, [a, b, y0, y1]] of [[12.12, 12.52, TR], [51.03, 51.43, TF]]) { casing('x', f0, f1, a, b, y0, y1, [0, 1], 0.3); box('glass', f0 + 0.19, a, y0, f0 + 0.21, b, y1); }

  /* ---------- Floors, room by room, and the strips under the doors ---------- */
  const floor = (m, u0, s0, u1, s1, h = 0) => box(m, u0, s0, h - 0.3, u1, s1, h);
  for (const r of [[0, 0, 12.12, 11.4], [12.12, DR[0], 12.52, DR[1]], [12.52, 0, 17.26, 11.1], [17.26, 0, 29.7, 8.06], [29.7, 0, 46.33, 8.4], [46.33, 0, 51.03, 9.25], [51.03, DF[0], 51.43, DF[1]], [51.43, 0, 59.95, 9.25]]) floor('oak', ...r);
  floor('octo', 17.66, 8.4, 22.7, 15.3, 0.01); floor('walk', 17.26, DB[0], 17.66, DB[1], 0.03); floor('off', -0.5, DECKDOOR[0], 0, DECKDOOR[1], 0.02); if (!inside) floor('cream', 47.95, 9.25, 50.5, 9.65);

  /* ---------- Windows: black, two sashes, barred outside. The front ones have frosted lower panes ---------- */
  function win(u, out, [a, b, y0, y1], frosted) {
    const f = (m, s0, h0, s1, h1, d = 0.12) => box(m, u - d, s0, h0, u + d, s1, h1), mid = (y0 + y1) / 2;
    f('black', a, y0, a + 0.17, y1); f('black', b - 0.17, y0, b, y1); f('black', a + 0.17, y0, b - 0.17, y0 + 0.2); f('black', a + 0.17, y1 - 0.17, b - 0.17, y1); f('black', a + 0.17, mid - 0.08, b - 0.17, mid + 0.08);
    if (frosted) f('frost', a + 0.17, y0 + 0.2, b - 0.17, mid - 0.08, 0.02); else f('glass', a + 0.17, y0 + 0.2, b - 0.17, mid - 0.08, 0.02); f('glass', a + 0.17, mid + 0.08, b - 0.17, y1 - 0.17, 0.02);
    const o = u + out * 0.42; for (let i = 0; i <= 5; i++) rod('iron', [o, a + 0.1 + (i * (b - a - 0.2)) / 5, y0 - 0.1], [o, a + 0.1 + (i * (b - a - 0.2)) / 5, y1 + 0.1], 0.05); for (let i = 0; i < 4; i++) { const h = y0 + 0.3 + (i * (y1 - y0 - 0.6)) / 3; if (h * F < CUT) rod('iron', [o, a, h], [o, b, h], 0.06); }
  }
  for (const w of FRONT) { win(60.2, 1, w, true); casing('x', 59.95, 60.45, w[0], w[1], w[2], w[3]); } win(-0.25, -1, BACK); casing('x', -0.5, 0, BACK[0], BACK[1], BACK[2], BACK[3]);

  /* ---------- Doors ---------- */
  const door = (u, s, wide, du, ds) => leaf(X(s), Z(u), wide * F, -ds, du, 'trim', -1); // -1: plain slabs, no panels
  door(51.4, 8.58, 2.25, 1, -0.16); door(12.15, 10.64, 2.26, -1, 0.12); door(17.66, 9.05, 1.7, 1, -0.05);
  if (!edit) { box('base', 48, 9.33, 0.02, 50.45, 9.5, DOOR - 0.05); if (inside) { for (const [y0, y1] of [[0.45, 2.4], [2.8, 4.9], [5.3, 6.2]]) for (const u of [48.3, 49.4]) { box('line', u, 9.315, y0, u + 0.75, 9.34, y1); box('base', u + 0.06, 9.3, y0 + 0.06, u + 0.69, 9.34, y1 - 0.06); } } rod('chrome', [48.3, 9.22, 3.2], [48.3, 9.33, 3.2], 0.16); box('chrome', 48.2, 9.29, 3.9, 48.4, 9.34, 4.15); }
  if (!edit) { const at = (m, a, h0, b, h1, d = 0.07) => box(m, a, 1.45 - d, h0, b, 1.45 + d, h1); at('base', 0.02, 0.05, 2.25, 3.1); at('base', 0.02, 3.1, 0.35, 6.45); at('base', 1.92, 3.1, 2.25, 6.45); at('base', 0.35, 6.1, 1.92, 6.45); at('glass', 0.35, 3.1, 1.92, 6.1, 0.01); if (inside) { for (let i = 1; i < 4; i++) at('iron', 0.35 + i * 0.39, 3.1, 0.37 + i * 0.39, 6.1, 0.09); for (let i = 1; i < 5; i++) at('iron', 0.35, 3.1 + i * 0.6, 1.92, 3.12 + i * 0.6, 0.09); } rod('knob', [2.05, 1.33, 2.95], [2.05, 1.57, 2.95], 0.14); } // the deck door, open, glass with a grille in its upper half

  /* ---------- A fireplace that is only for show: brick above a white mantel, cream below. u0..u1 along the wall, d deep, o0..o1 the opening ---------- */
  function hearth(u0, u1, d, o0, o1, top, end0, end1) {
    const T = 2.62; box('cream', u0, 0, 0, o0, d, top); box('cream', o1, 0, 0, u1, d, top); box('cream', o0, 0, T, o1, d, top); box('cream', o0, 0, 0, o1, 0.6, T);
    const t = (a, h0, b, h1) => box('base', a, d, h0, b, d + 0.06, h1); t(o0 - 0.33, 0, o0, T); t(o1, 0, o1 + 0.33, T); t(o0 - 0.33, T, o1 + 0.33, T + 0.33); t(u0, 0, u0 + 0.3, top - 0.35); t(u1 - 0.3, 0, u1, top - 0.35); t(u0, top - 0.35, u1, top); t(u0 + 0.3, 0, o0 - 0.33, 0.58); t(o1 + 0.33, 0, u1 - 0.3, 0.58); box('base', o0, 0.6, 0, o1, 0.66, 0.4);
    box('base', u0 - end0, 0, top, u1 + end1, d + 0.22, top + 0.1); if (inside) box('brick', u0 + (end0 ? 0.1 : 0), 0, top + 0.1, u1, d - 0.1, HIGH);
  }
  hearth(51.43, 56.02, 1.86, 52.8, 54.44, 4.2, 0, 0.1); hearth(7.05, 12.12, 1.96, 8.3, 10.58, 4.36, 0.2, 0);
  if (inside) { box('base', 6.99, 0, 0, 7.05, 0.3, 4.36); box('base', 6.99, 1.66, 0, 7.05, 1.96, 4.36); box('base', 6.99, 0.3, 0, 7.05, 1.66, 0.58); box('base', 6.99, 0.3, 4.01, 7.05, 1.66, 4.36); }
  /* closets: the front one stands open, with a shelf and a rod */
  along(1.56, 1.86, 56.02, 58.63, [[56.3, 58.1, 0, 6.6]]); across(58.33, 58.63, 0, 1.56); box('cream', 56.02, 0, 0, 56.12, 1.56, HIGH); casing('z', 1.56, 1.86, 56.3, 58.1, 0, 6.6, [1], 0.28);
  if (inside) { box('base', 56.12, 0, 5.75, 58.33, 1.3, 5.83); rod('steeld', [56.12, 0.85, 5.45], [58.33, 0.85, 5.45], 0.1); }
  along(9.36, 9.66, 0, 2.9, [[0.42, 2.1, 0, DOOR]]); across(2.6, 2.9, 9.66, 11.4); casing('z', 9.36, 9.66, 0.42, 2.1, 0, DOOR, [0], 0.3); box('base', 0.47, 9.42, 0.03, 2.05, 9.55, DOOR - 0.05); rod('chrome', [1.85, 9.3, 3.2], [1.85, 9.45, 3.2], 0.1); rod('chrome', [1.85, 9.28, 3.2], [1.5, 9.28, 3.2], 0.07);

  /* ---------- Heat: a white cover by the front windows, one in the living room, bare iron under the rear window ---------- */
  const cover = (u0, s0, u1, s1, h, face) => { box('base', u0, s0, 0, u1, s1, h); const f = (m, a, y0, b, y1, d) => (face > 0 ? box(m, a, s1, y0, b, s1 + d, y1) : box(m, a, s0 - d, y0, b, s0, y1)); for (const [y0, y1] of [[0.1, 0.42], [h - 0.6, h - 0.25]]) { f('steeld', u0 + 0.22, y0, u1 - 0.22, y1, 0.012); for (let u = u0 + 0.22; u < u1 - 0.24; u += 0.15) f('base', u, y0, u + 0.08, y1, 0.03); } };
  cover(56.34, 8.5, 59.35, 9.25, 1.85, -1); cover(31, 0, 33.6, 0.36, 2.08, 1);
  for (let i = 0; i < 9; i++) box('iron', 0.1, 6.3 + i * 0.29, 0.2, 0.6, 6.5 + i * 0.29, 1.85); box('iron', 0.2, 6.3, 0.35, 0.5, 8.85, 0.55); box('iron', 0.2, 6.3, 1.5, 0.5, 8.85, 1.7);

  /* ---------- Kitchen, from the street end: cabinets, dishwasher, range, fridge ---------- */
  if (!edit) {
  const f0 = 6.38, face = (m, u0, h0, u1, h1, d = 0.06, at = f0) => box(m, u0 + 0.015, at - d, h0 + 0.015, u1 - 0.015, at, h1 - 0.015), knob = (u, h, at) => add('knob', new THREE.SphereGeometry(0.05 * F, 10, 8).translate(X(at - 0.09), h * F, Z(u)));
  box('walnut', 25.5, f0, 0.32, 28.94, 8.06, 2.9); box('black', 25.51, f0 - 0.012, 0.34, 28.93, f0, 2.89); box('off', 25.5, 6.62, 0, 28.8, 8.06, 0.32); box('walnut', 20.96, f0, 0.32, 21.4, 8.06, 2.9); face('walnut', 27.6, 2.35, 28.94, 2.88); face('walnut', 27.6, 0.34, 28.94, 2.35); face('walnut', 25.51, 2.35, 27.6, 2.88); face('walnut', 25.51, 0.34, 27.6, 2.35); knob(28.27, 2.62, f0); knob(27.82, 2.15, f0); knob(25.73, 2.15, f0);
  box('quartz', 23.42, 6.28, 2.9, 29.04, 8.06, 3); box('quartz', 20.96, 6.28, 2.9, 21.38, 8.06, 3);
  box('off', 23.45, f0, 0.3, 25.48, 8, 2.9); face('steel', 23.47, 0.75, 25.46, 2.32); face('steel', 23.47, 0.35, 25.46, 0.73, 0.04); face('black', 23.47, 2.34, 25.46, 2.88, 0.08); add('off', new THREE.CylinderGeometry(0.12 * F, 0.12 * F, 0.05 * F, 20).rotateZ(Math.PI / 2).translate(X(f0 - 0.1), 2.6 * F, Z(23.85))); // dishwasher
  box('black', 21.42, 6.3, 0.15, 23.38, 8, 2.98); face('black', 21.42, 0.98, 23.38, 2.4, 0.1, 6.3); face('off', 21.8, 1.25, 23, 2.05, 0.13, 6.3); face('steel', 21.44, 0.5, 23.36, 0.94, 0.09, 6.3); face('steel', 21.42, 2.44, 23.38, 2.95, 0.12, 6.3); rod('off', [21.6, 6.1, 2.3], [23.2, 6.1, 2.3], 0.08); for (const u of [21.68, 21.94, 22.2, 22.46, 23.08]) knob(u, 2.68, 6.2); box('off', 21.42, 7.86, 2.98, 23.38, 8.04, 3.5); // range
  for (const u of [21.9, 22.9]) for (const s of [6.75, 7.4]) { for (const [a, b] of [[0.42, 0.03], [0.03, 0.27]]) box('iron', u - a, s - b, 3.04, u + a, s + b, 3.1); add('off', new THREE.CylinderGeometry(0.15 * F, 0.15 * F, 0.05 * F, 18).translate(X(s), 3 * F, Z(u))); }
  box('black', 18.68, 6.12, 0.2, 20.86, 8, 5.45); face('steel', 18.68, 0.28, 20.86, 3.95, 0.28, 6.12); face('steel', 18.68, 3.99, 20.86, 5.47, 0.28, 6.12); for (const [a, b] of [[2.7, 3.85], [4.1, 5.1]]) { rod('black', [20.62, 5.72, a], [20.62, 5.72, b], 0.1); for (const h of [a, b]) if (h * F < CUT) rod('black', [20.62, 5.72, h], [20.62, 5.85, h], 0.1); } if (inside) box('chrome', 18.95, 5.835, 5.05, 19.25, 5.845, 5.13); // fridge
  box('white', 20.88, 6, 0, 20.96, 8.06, 7.4); box('white', 18.46, 6.16, 0, 18.6, 8.06, 7.4);
  if (inside) {
    const cab = (u0, u1, n, rows, at) => { box('white', u0, at, rows[0], u1, 8.06, rows.at(-1)); const w = (u1 - u0) / n; for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = u0 + i * w; box('slot', a, at - 0.012, rows[j], a + w, at, rows[j + 1]); face(j === 0 && i === 0 && n === 6 ? 'orange' : 'white', a, rows[j], a + w, rows[j + 1], 0.06, at); knob(i % 2 ? a + 0.13 : a + w - 0.13, rows[j] + 0.17, at); } };
    cab(20.96, 28.99, 6, [4.44, 5.98, 7.5], 7); cab(18.6, 20.88, 2, [5.85, 7.38], 6);
    box('steel', 21.25, 6.75, 4.02, 23.4, 8.06, 4.43); prism('steel', [[X(6.75), Z(21.25)], [X(6.4), Z(21.25)], [X(6.4), Z(23.4)], [X(6.75), Z(23.4)]], 4.02 * F, 4.17 * F); for (const u of [27.75, 24.57]) { box('steeld', u - 0.13, 8.04, 3.45, u + 0.13, 8.06, 3.85); box('base', u - 0.07, 8.03, 3.52, u + 0.07, 8.06, 3.78); }
    const arc = Array.from({ length: 9 }, (_, i) => { const a = (Math.PI * i) / 8; return [26.05, 7.45 + 0.3 * Math.cos(a), 4 + 0.32 * Math.sin(a)]; }); rod('chrome', [26.05, 7.75, 3], [26.05, 7.75, 4], 0.09); arc.slice(1).forEach((p, i) => bar('chrome', [X(arc[i][1]), arc[i][2] * F, Z(arc[i][0])], [X(p[1]), p[2] * F, Z(p[0])], 0.07 * F)); rod('chrome', [26.05, 7.15, 4], [26.05, 7.12, 3.72], 0.12);
  }
  box('steeld', 25.95, 6.75, 3, 27.25, 7.55, 3.012); box('off', 26, 6.8, 3.012, 27.2, 7.5, 3.02);
  }

  /* ---------- Bathroom: long white tile with black bands, tub across the far end ---------- */
  thing('tub', 60, 30, 16, '#f7f7f5', X(14.02), Z(20.18), 90); thing('toilet', 15, 27, 29, '#f7f7f5', X(11.65), Z(21.55), 180);
  if (!edit) { box('black', 21.15, 8.47, 0, 22.66, 10.45, 2.55); for (const [a, b] of [[8.55, 9.43], [9.49, 10.37]]) { box('off', 21.1, a, 0.35, 21.15, b, 2.05); box('black', 21.08, a + 0.15, 0.5, 21.1, b - 0.15, 1.9); } for (const s of [9.33, 9.59]) add('chrome', new THREE.SphereGeometry(0.05 * F, 10, 8).translate(X(s), 1.85 * F, Z(21.05)));
  box('china', 21, 8.44, 2.55, 22.66, 10.55, 2.8); { const g = (r, h, y, m) => add(m, new THREE.CylinderGeometry(r * F, r * 0.75 * F, h * F, 32).scale(1, 1, 0.62).translate(X(9.5), y * F, Z(21.3))); g(1.02, 0.42, 2.58, 'china'); g(0.7, 0.02, 2.802, 'slot'); } }
  if (inside) {
    const TILE = [['tile', 0, 1.33], ['black', 1.33, 1.67], ['tile', 1.67, 3.62], ['black', 3.62, 3.96], ['tile', 3.96, 6.2], ['black', 6.2, 6.54], ['tile', 6.54, BATH]], t = 0.03;
    for (const [m, a, b] of TILE) { box(m, 22.7 - t, 8.4, a, 22.7, 15.3, b); box(m, 17.66 + t, 15.3 - t, a, 22.7 - t, 15.3, b); box(m, 17.66 + t, 8.4, a, 22.7 - t, 8.4 + t, b); box(m, 17.66, DB[1] + 0.05, a, 17.66 + t, 15.3, b); if (b <= DOOR) box(m, 17.66, 8.4, a, 17.66 + t, DB[0] - 0.05, b); }
    box('tile', 17.66, 8.4, DOOR, 17.66 + t, DB[1] + 0.05, BATH);
    box('black', 22.58, 9.15, 4.1, 22.67, 10.5, 6.35); box('mirror', 22.57, 9.32, 4.27, 22.58, 10.33, 6.18); for (const h of [5.05, 5.7]) { box('amber', 22.3, 8.45, h, 22.67, 9.05, h + 0.04); box('amber', 22.27, 8.45, h, 22.3, 9.05, h + 0.16); } box('steeld', 22.65, 9.55, 3.6, 22.67, 9.95, 3.98);
    if (!edit) rod('chrome', [22.4, 9.5, 2.8], [22.4, 9.5, 3], 0.12); if (!edit) rod('chrome', [22.4, 9.5, 2.98], [22.05, 9.5, 2.92], 0.08); for (const s of [9.2, 9.8]) rod('chrome', [22.42, s, 2.8], [22.42, s, 2.93], 0.12);
    rod('black', [22.67, 14.2, 6.6], [22.25, 14.2, 6.7], 0.07); rod('black', [22.3, 14.2, 6.72], [22.1, 14.2, 6.55], 0.42); for (const [a, b] of [[[22.45, 14.2, 6.6], [22.5, 14.12, 5.1]], [[22.5, 14.12, 5.1], [22.5, 14.32, 5.1]], [[22.5, 14.32, 5.1], [22.4, 14.36, 6.5]]]) rod('black', a, b, 0.045); add('chrome', new THREE.CylinderGeometry(0.22 * F, 0.22 * F, 0.04 * F, 24).rotateX(Math.PI / 2).translate(X(14.1), 2.85 * F, Z(22.64))); rod('chrome', [22.64, 14.1, 2.85], [22.45, 14.1, 2.85], 0.1); rod('chrome', [22.67, 14.1, 1.85], [22.25, 14.1, 1.82], 0.13); box('black', 21.9, 15.02, 4.2, 22.6, 15.27, 4.24); box('black', 21.9, 15.02, 4.24, 22.6, 15.05, 4.5);
  }

  /* ---------- Deck: green turf, weathered railings, the big table, three steps down to the yard ---------- */
  to('main'); floor('turf', -13.3, -0.3, -0.55, 9.3, DECK); box('plank', -13.45, -0.35, DECK - 0.75, -13.3, 9.35, DECK + 0.02); box('plank', -13.3, 9.3, DECK - 0.75, -0.55, 9.4, DECK + 0.02);
  const TOP = 3.15; // height of the railings
  function rail(a, b, { top = TOP, y = DECK, gap = 0.42, m = 'plank' } = {}) { // pickets between posts. a, b: [u, s]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(len / gap)), at = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], [lo, hi] = [[Math.min(a[0], b[0]), Math.min(a[1], b[1])], [Math.max(a[0], b[0]), Math.max(a[1], b[1])]];
    box(m, lo[0] - 0.09, lo[1] - 0.09, y + top - 0.3, hi[0] + 0.09, hi[1] + 0.09, y + top); box(m, lo[0] - 0.07, lo[1] - 0.07, y + 0.1, hi[0] + 0.07, hi[1] + 0.07, y + 0.38); for (let i = 1; i < n; i++) { const [u, s] = at(i / n); rod(m, [u, s, y + 0.38], [u, s, y + top - 0.3], 0.13); }
    const p = Math.max(1, Math.round(len / 5)); for (let i = 0; i <= p; i++) { const [u, s] = at(i / p); box(m, u - 0.16, s - 0.16, y - 0.6, u + 0.16, s + 0.16, y + top + 0.18); }
  }
  rail([-13.2, -0.2], [-0.8, -0.2]); rail([-13.2, 9.2], [-0.8, 9.2]); rail([-13.2, 0.15], [-13.2, 4.5]); rail([-3, 4.5], [-3, 7.1]); rail([-2.7, 4.5], [-0.8, 4.5]);
  for (const [i, u] of [-14.1, -14.9, -15.7].entries()) box('light', u, STEPS[0], DECK - 0.62 * (i + 1) + 0.13, u + 0.95, STEPS[1], DECK - 0.62 * (i + 1) + 0.25); for (const s of [STEPS[0], STEPS[1] - 0.15]) for (const [i, u] of [-14.1, -14.9, -15.7].entries()) box('light', u + 0.1, s, YARD, u + 0.9, s + 0.15, DECK - 0.62 * (i + 1) + 0.13);
  if (!edit) { const h = DECK + 2.45, [a, b, c, d] = [-10.9, 0.95, -7.5, 6.05]; for (let i = 0; i < 8; i++) box('tableb', a + i * 0.425, b, h - 0.09, a + i * 0.425 + 0.4, d, h); box('table', a + 0.35, b + 0.6, h - 0.35, c - 0.35, b + 0.7, h - 0.09); box('table', a + 0.35, d - 0.7, h - 0.35, c - 0.35, d - 0.6, h - 0.09); // legs bow in and out again
    for (const u of [a + 0.45, c - 0.45]) for (const [s, k] of [[b + 0.65, 1], [d - 0.65, -1]]) { const p = [[u, s, h - 0.2], [u, s + k * 0.22, DECK + 1.55], [u, s + k * 0.12, DECK + 0.75], [u, s - k * 0.3, DECK]]; p.slice(1).forEach((q, i) => rod('table', p[i], q, 0.15)); rod('table', [u, s + k * 0.2, DECK + 1.1], [u, s + k * 0.95, h - 0.2], 0.11); }
    box('yellow', -9.4, 2.9, h, -8.9, 4.1, h + 0.04); }

  /* ---------- Yard: bare soil and flagstones, wicker seats, pots. Next door's deck has steps into it too ---------- */
  floor('soil', -36.6, -1.4, -0.55, 24.4, YARD);
  { let n = 5; const r = () => (n = (n * 16807) % 2147483647) / 2147483647; for (const [u, s] of [[-17, 5.2], [-17, 7.4], [-19.2, 6.2], [-19.3, 8.4], [-21.5, 7.3], [-21.6, 9.6], [-23.8, 8.6], [-24, 10.9], [-26.2, 10], [-26.3, 12.3], [-21.7, 11.9], [-19.5, 10.7], [-19.5, 13], [-17.2, 13.6], [-17.2, 15.9], [-19.4, 15.4], [-21.8, 14.2], [-28.5, 11.5], [-28.4, 13.8]]) { const w = 1.85 + r() * 0.3; box('flag', u, s, YARD, u + w, s + w, YARD + 0.05 + r() * 0.05); } }
  const seat = (u, s, w, r, y = YARD) => { // wicker: w wide, back towards r (0 the street, 90 north, 180 the far fence, 270 south)
    const q = ((r / 90) % 4 + 4) % 4, at = (a0, b0, h0, a1, b1, h1, m = 'wicker') => { const c = [[a0, b0], [a1, b1]].map(([a, b]) => [[u - b, s + a], [u - a, s - b], [u + b, s - a], [u + a, s + b]][q]); box(m, Math.min(c[0][0], c[1][0]), Math.min(c[0][1], c[1][1]), y + h0, Math.max(c[0][0], c[1][0]), Math.max(c[0][1], c[1][1]), y + h1); };
    at(-w / 2, -1.25, 0.15, w / 2, 1.25, 1.2); at(-w / 2, -1.25, 1.2, w / 2, -0.85, 2.55); for (const k of [-1, 1]) at(k > 0 ? w / 2 - 0.35 : -w / 2, -0.85, 1.2, k > 0 ? w / 2 : -w / 2 + 0.35, 1.25, 1.95);
  };
  if (!edit) { seat(-31, 8.5, 4.6, 180); seat(-26.5, 5, 2.7, 270); seat(-26.8, 17, 5.4, 90); seat(-22.4, 17.4, 2.7, 90); for (const [u, s] of [[-27.4, 8.2], [-24.6, 13.6]]) { box('wicker', u - 0.9, s - 1.3, YARD + 0.1, u + 0.9, s + 1.3, YARD + 1.25); } }
  const pot = (u, s, r, h, m = 'clay') => { add(m, new THREE.CylinderGeometry(r * F, r * 0.72 * F, h * F, 20).translate(X(s), (YARD + h / 2) * F, Z(u))); add('soil', new THREE.CylinderGeometry(r * 0.9 * F, r * 0.9 * F, 0.02, 20).translate(X(s), (YARD + h) * F, Z(u))); };
  const POTS = edit ? [] : [[-16.9, 3.5, 0.75, 1.3, 'flag'], [-18.6, 3.1, 0.6, 1.1, 'clay'], [-17.4, 10.6, 0.7, 1.25, 'flag'], [-16.3, 11.9, 0.5, 0.9, 'clay'], [-18.9, 1.9, 0.5, 0.8, 'clay']]; for (const p of POTS) pot(...p); if (!edit) box('yellow', -23.4, 2.2, YARD, -22.6, 3, YARD + 0.75);
  if (!edit) for (const [u, s] of [[-34, 11.5], [-19.7, 19.2]]) { const h = YARD + 2.6; for (const [a, b] of [[-0.6, -0.4], [0.6, -0.4], [-0.6, 0.4], [0.6, 0.4]]) rod('iron', [u + b, s + a, YARD], [u + b * 0.7, s + a * 0.8, h], 0.08); add('black', new THREE.CylinderGeometry(0.62 * F, 0.62 * F, 1.9 * F, 20).rotateZ(Math.PI / 2).translate(X(s), Math.min(h + 0.3, 3) * F, Z(u))); }
  // next door's deck, railing and steps
  floor('plank', -10.8, 11.9, -0.55, 24.2, DECK); box('plank', -10.95, 11.85, DECK - 0.75, -10.8, 24.25, DECK + 0.02); rail([-10.7, 12], [-0.8, 12]); rail([-10.7, 16.6], [-10.7, 24.1]); rail([-10.7, 24.1], [-0.8, 24.1]); for (const [i, u] of [-11.6, -12.4, -13.2].entries()) box('light', u, 12.6, DECK - 0.62 * (i + 1) + 0.13, u + 0.95, 16, DECK - 0.62 * (i + 1) + 0.25);
  if (!inside) { box('camo', -36.6, -1.4, YARD, -36.45, 24.4, 3.4); box('plank', -36.45, -1.4, YARD, -13.5, -1.3, 1.2); box('plank', -36.45, 24.3, YARD, -0.55, 24.4, 1.2); }
  /* leaves: a drawn spray of them on two crossed sheets, never solid */
  const spray = (m, u, s, h, w, t, k = 1) => { for (let i = 0; i < 2 + k; i++) { const g = new THREE.PlaneGeometry(w * F, t * F).rotateX(((i * 37) % 50 - 25) * 0.012).rotateY((i * Math.PI) / (2 + k) + u * 1.7 + s).translate(X(s), h * F, Z(u)); add(m, g); } };
  for (const [u, s, r, h] of POTS) spray('leaf', u, s, YARD + h + r * 0.9, r * 3.4, r * 2.8); if (!inside) { for (let i = 0; i < 12; i++) spray('leaf', -34.5 + i * 1.65, 0.1 + (i % 3) * 0.4, YARD + 0.9, 2.2, 1.7); return; }

  /* ---------- What is left only shows when you stand inside: ceilings, baseboards, lights, the back of the house and the trees ---------- */
  const roofed = (u0, s0, u1, s1, h = HIGH) => put('ceil', X(s1), h * F, Z(u0), X(s0), (HIGH + 0.4) * F, Z(u1));
  for (const r of [[0, 0, 12.12, 11.4], [12.52, 0, 17.26, 11.1], [17.26, 0, 29.7, 8.06], [29.7, 0, 46.33, 8.4], [46.33, 0, 51.03, 9.25], [51.43, 0, 59.95, 9.25], [17.66, 8.4, 22.7, 15.3, BATH]]) roofed(...r);
  put('cream', X(24.4), (HIGH + 0.01) * F, Z(-0.5), X(-0.5), (HIGH + 1) * F, Z(60.45)); // the floor above, so no sun slips in over the walls
  const skirt = (u0, s0, u1, s1) => box('base', u0, s0, 0, u1, s1, 0.58), T = 0.06, ss = (s, side, ...r) => r.forEach(([a, b]) => skirt(a, side > 0 ? s : s - T, b, side > 0 ? s + T : s)), su = (u, side, ...r) => r.forEach(([a, b]) => skirt(side > 0 ? u : u - T, a, side > 0 ? u + T : u, b)); // along s = or u =, on that side of the wall
  ss(0, 1, [0, 7], [12.52, 31], [33.6, 51.03], [56.12, 58.33], [58.63, 59.95]); ss(11.4, -1, [2.9, 12.12]); ss(11.1, -1, [12.52, 17.26]); ss(8.4, -1, [29.7, 46.33]); ss(8.06, -1, [17.26, 18.46], [29, 29.7]); ss(9.25, -1, [46.33, 47.62], [50.83, 51.03], [51.43, 56.34], [59.35, 59.95]); ss(9.36, -1, [0, 0.12], [2.4, 2.9]); ss(1.86, 1, [58.38, 58.63]);
  su(0, 1, [0, 1.05], [4, 9.36]); su(12.12, -1, [1.96, 8], [11.02, 11.4]); su(12.52, 1, [0, 8], [11.02, 11.1]); su(17.26, -1, [8.06, 8.67]); su(2.9, 1, [9.36, 11.4]); su(29.7, 1, [8.06, 8.4]); su(46.33, 1, [8.4, 9.25]); su(51.03, -1, [0, 5.95], [8.96, 9.25]); su(51.43, 1, [1.86, 5.95], [8.96, 9.25]); su(59.95, -1, [0, 9.25]); su(58.63, 1, [0, 1.86]);
  if (!edit) for (const u of [16.1, 31.8, 40.2, 47.8]) { add('base', new THREE.CylinderGeometry(0.56 * F, 0.56 * F, 0.08 * F, 36).translate(X(4.1), (HIGH - 0.04) * F, Z(u))); add('lamp', new THREE.SphereGeometry(0.52 * F, 28, 8, 0, 7, Math.PI / 2, Math.PI / 2).scale(1, 0.42, 1).translate(X(4.1), (HIGH - 0.08) * F, Z(u))); }
  if (!edit) add('lamp', new THREE.SphereGeometry(0.4 * F, 24, 8, 0, 7, Math.PI / 2, Math.PI / 2).scale(1, 0.6, 1).translate(X(11.8), (BATH - 0.01) * F, Z(20)));
  for (const [u, s] of [[6.6, 4.6], [55.4, 5.2]]) { box('steeld', u - 0.06, s - 1.9, HIGH - 0.12, u + 0.06, s + 1.9, HIGH); for (const k of [-1.6, -0.55, 0.55, 1.6]) { const d = k < 0 ? -0.22 : 0.22; rod('steeld', [u, s + k, HIGH - 0.55], [u, s + k, HIGH - 0.1], 0.05); rod('steeld', [u + 0.12, s + k + d, HIGH - 0.8], [u, s + k, HIGH - 0.45], 0.2); add('lamp', new THREE.SphereGeometry(0.1 * F, 12, 8).translate(X(s + k + d * 1.1), (HIGH - 0.83) * F, Z(u + 0.13))); } } // track lights
  box('slot', 42.27, 8.385, 4.72, 42.58, 8.4, 5.53); box('base', 42.3, 8.28, 4.75, 42.55, 8.385, 5.5); box('slot', 41.53, 8.385, 5.63, 41.92, 8.4, 5.97); box('base', 41.55, 8.33, 5.65, 41.9, 8.385, 5.95); box('slot', 39.07, 8.385, 4.47, 40.03, 8.4, 5.93); box('cream', 39.1, 8.375, 4.5, 40, 8.385, 5.9); for (const [u, s, d] of [[51.02, 5.6, -1], [12.11, 7.6, -1]]) box('off', u - 0.02, s, 3.7, u + 0.02, s + 0.2, 4.05); // intercom, thermostat, breaker panel, switches

  /* the back of the house: cream siding, next door's window and door, windows above, the fire escape */
  const skin = (a, b, y0, y1, holes = []) => wall('x', Z(-0.53), X(b), X(a), holes.map((h) => [X(h[1]), X(h[0]), ...M(h)]).reverse(), { mat: 'siding', t: 0.06 * F, cut: y1 * F, from: y0 * F });
  skin(-0.5, 11.8, 0, HIGH, [[DECKDOOR[0] - 0.33, DECKDOOR[1] + 0.33, 0, DECKDOOR[3] + 0.33], [BACK[0] - 0.33, BACK[1] + 0.33, BACK[2] - 0.33, BACK[3] + 0.33]]); box('siding', -0.56, 11.8, 0, -0.5, 24.4, HIGH); box('siding', -0.56, -0.5, YARD, -0.5, 24.4, 0); put('siding', X(24.4), HIGH * F, Z(-0.56), X(-0.5), 9.2, Z(-0.5));
  const pane = (s0, h0, s1, h1) => { const y = (m, a, p, b, q, d) => put(m, X(b), p * F, Z(-0.56 - d), X(a), q * F, Z(-0.56)); y('base', s0 - 0.3, h0 - 0.3, s1 + 0.3, h1 + 0.3, 0.05); y('off', s0, h0, s1, h1, 0.08); y('iron', s0, (h0 + h1) / 2 - 0.07, s1, (h0 + h1) / 2 + 0.07, 0.12); };
  pane(13.4, 2.35, 15.7, 8.4); pane(18.6, 0, 21, 6.8); for (const h of [12.6, 22.4]) for (const s of [2, 7.6, 14, 19.6]) pane(s, h, s + 2.4, h + 5.4);
  for (const h of [11.2, 21]) { put('iron', X(17.4), h * F, Z(-4), X(7), (h + 0.12) * F, Z(-0.56)); for (const k of [0.12, 1.4, 2.8]) { bar('iron', [X(17.4), (h + k) * F, Z(-4)], [X(7), (h + k) * F, Z(-4)], 0.03); for (const s of [7, 17.4]) bar('iron', [X(s), (h + k) * F, Z(-4)], [X(s), (h + k) * F, Z(-0.56)], 0.03); } for (let s = 7; s <= 17.4; s += 0.8) bar('iron', [X(s), h * F, Z(-4)], [X(s), (h + 2.8) * F, Z(-4)], 0.015); } for (const u of [-1.4, -2.9]) bar('iron', [X(8.4), 21 * F, Z(u)], [X(14.6), 11.3 * F, Z(u)], 0.05);
  // the end fence with its leaf screen, the bamboo along the south side, wire on the north
  box('camo', -36.6, -1.4, YARD, -36.4, 24.4, 4); box('plank', -36.4, -1.4, YARD, -0.55, -1.2, 2.6); for (let i = 0; i <= 14; i++) rod('steeld', [-36 + i * 2.5, 24.2, YARD], [-36 + i * 2.5, 24.2, 3.6], 0.12); for (const h of [YARD + 0.2, 0.8, 3.5]) box('steeld', -36.4, 24.17, h, -0.6, 24.23, h + 0.07); for (let i = 0; i < 13; i++) spray('leaf', -35 + i * 2.7, 23.9, YARD + 2.2 + (i % 3), 4.4, 4.2);
  { let n = 11; const r = () => (n = (n * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 84; i++) { const u = -35.6 + r() * 22, s = -1 + r() * 2.2, lean = (r() - 0.4) * 2.4, h = 13 + r() * 8; rod('cane', [u, s, YARD], [u + (r() - 0.5) * 1.5, s + lean, h], 0.1); spray('bamboo', u, s + lean * 0.75, h * (0.4 + r() * 0.5), 4.6, 5); if (i % 2) spray('bamboo', u, s + lean, h, 4.4, 4.6); } for (let i = 0; i < 16; i++) spray('leaf', -34 + i * 1.3, 1.1 + r() * 1.6, YARD + 0.8, 2.4, 1.8);
    const branch = (p, a, tilt, len, t, k) => { const q = [p[0] + Math.cos(a) * Math.sin(tilt) * len, p[1] + Math.sin(a) * Math.sin(tilt) * len, p[2] + Math.cos(tilt) * len]; rod('bark', p, q, t); if (k) for (let i = 0; i < 3; i++) branch(q, a + i * 2.1 + k * 0.7, Math.min(1.25, tilt + 0.3 + i * 0.09), len * 0.72, t * 0.6, k - 1); else spray('leaf', q[0], q[1], q[2], 5.4, 4.6); };
    branch([-33.5, 14.5, YARD], 0.4, 0.06, 9, 0.62, 2); branch([-34.2, 6.2, YARD], 2.2, 0.05, 8, 0.42, 2); box('bark', -33.8, 14.2, YARD, -33.2, 14.8, 5); box('bark', -34.4, 6, YARD, -34, 6.4, 5); }

  to('far'); // drawn from the photos' views: the houses over the back fence, the red house next door and the ones across Stockholm Street
  const far = (m, u0, s0, h0, u1, s1, h1) => put(m, X(s1), h0 * F, Z(u0), X(s0), h1 * F, Z(u1));
  const house = (u, d, a, b, h, m, y0) => { far(m, Math.min(u, u + d * 24), a, y0, Math.max(u, u + d * 24), b, h); const k = (p, q) => [Math.min(u - d * p, u - d * q), Math.max(u - d * p, u - d * q)], w = Math.max(2, Math.round((b - a) / 6)), g = (b - a) / w; far('off', ...((c) => [c[0], a, h - 1, c[1], b, h])(k(0, 0.5))); for (let i = 0; i < w; i++) for (let y = y0 + 4; y + 6 < h; y += 10) { const s = a + (i + 0.5) * g - 1.3; for (const [q, e0, e1, m2] of [[0.15, -0.35, 5.6, 'base'], [0.22, 0, 5.3, 'grey']]) { const c = k(0, q); far(m2, c[0], s - (e0 ? 0.3 : 0), y + e0, c[1], s + 2.6 + (e0 ? 0.3 : 0), y + e1); } const c = k(0, 0.28); far('base', c[0], s, y + 2.6, c[1], s + 2.6, y + 2.8); } };
  far('soil', -140, -120, YARD - 0.4, -36.6, 140, YARD - 0.2); for (const [a, b, h, m] of [[-70, -28, 30, 'siding'], [-27, 2, 31, 'rose'], [3, 30, 34, 'siding'], [31, 60, 29, 'dim'], [61, 100, 32, 'siding']]) house(-76, -1, a, b, h, m, YARD); for (const [a, b, h] of [[-26, -0.6, 30], [24.6, 50, 32]]) { far('dim', -0.6, a, YARD, 60, b, h); for (const s of a < 0 ? [-20, -13, -6] : [28, 35, 42]) for (const y of [2, 12.6, 22.4]) { far('base', -0.7, s - 0.3, y - 0.3, -0.6, s + 2.8, y + 5.8); far('grey', -0.75, s, y, -0.7, s + 2.5, y + 5.5); } } far('soil', -36.6, -120, YARD - 0.4, 60, -1.5, YARD - 0.2); far('soil', -36.6, 24.5, YARD - 0.4, 60, 140, YARD - 0.2);
  for (let i = 0; i < 9; i++) spray('leaf', -46 - (i % 3) * 5, -20 + i * 8, 4 + (i % 4) * 2.5, 15, 13, 2);
  far('walk', 60.5, -120, -2.6, 74, 140, -2.4); far('street', 74, -120, -3, 104, 140, -2.9); far('walk', 104, -120, -2.6, 116, 140, -2.4); for (const [a, b, h, m] of [[-90, -62, 30, 'dim'], [-61, -36, 32, 'red'], [-35, -8, 30, 'siding'], [-7, 18, 33, 'dim'], [19, 44, 30, 'red'], [45, 72, 31, 'siding']]) house(116, 1, a, b, h, m, -2.4);
  for (let s = -6; s < 16; s += 0.45) far('iron', 66, s, -2.4, 66.06, s + 0.06, 1.2); far('iron', 65.98, -6, 1.1, 66.08, 16, 1.2); for (const [s, m] of [[-14, 'grey'], [8, 'black']]) { far(m, 75.5, s, -2.3, 81.3, s + 15, -0.2); far(m, 76, s + 3.2, -0.2, 80.8, s + 12, 1.5); far('off', 75.95, s + 3.6, 0, 80.85, s + 11.6, 1.2); }
  spray('leaf', 70, -9, 14, 18, 14, 3); far('bark', 69.7, -9.3, -2.4, 70.3, -8.7, 9);
}

export const mount = (stage, opts) => mountPlace(stage, { VIEWS, ROOMS, WALK, looks, build }, opts);
