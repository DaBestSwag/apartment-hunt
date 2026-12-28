/* 259 Jefferson St #1A, rebuilt from the Polycam scan of Dec 22, 2026. Shown by scan3d.js (which says what the axes are). */
import { mountPlace } from './scan3d.js';

const YARD = -1.2, DOWN = -2.6;
const VIEWS = { main: [0.4, -1.6, 3.7, 15.1, 0], low: [0.3, -0.9, 3.65, 14.6, DOWN], yard: [-3.9, -14.8, 3.6, -1.5, YARD] }; // what each view frames: x0, z0, x1, z1, height
const ROOMS = [ // name, view, x0, z0, x1, z1 (inside sizes); most important first: when two labels would touch, the later one steps aside. ~ = partly scanned
  ['Living room', 'main', 0.12, 1.88, 3.65, 6.11], ['Rear bedroom', 'main', 0.51, -1.25, 3.65, 1.76], ['Front bedroom', 'main', 0.67, 11.98, 3.65, 14.8], ['Kitchen', 'main', 0.64, 6.11, 2.43, 8.86], ['Bathroom', 'main', 2.06, 8.91, 3.5, 11.1], ['Entry', 'main', 0.97, 10.15, 2.0, 11.94, 1], ['Closet', 'main', 2.06, 11.24, 3.65, 11.92, 1], ['Stairs down', 'main', 2.65, 6.2, 3.65, 8.86, 1],
  ['Rec room', 'low', 0.35, -0.87, 3.58, 5.98], ['Lower room', 'low', 1.0, 10.39, 3.35, 13.29], ['Half bath', 'low', 0.38, 6.06, 1.86, 7.46], ['Stairs up', 'low', 2.7, 6.2, 3.65, 8.8, 1], ['Not scanned', 'low', 0.35, 5.14, 1.28, 5.98, 1],
  ['Backyard (shared)', 'yard', -3.9, -14.8, 3.5, -1.56],
];
const looks = ({ tex, tiles, rand }) => ({
  leaves: { map: tex(512, 2.6, 2.6, (g, s) => { g.fillStyle = '#5f5a3c'; g.fillRect(0, 0, s, s); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#a98d4c', '#8a6d3a', '#7c7146', '#6d6a3a', '#75572f', '#58602f'][i % 6]; g.save(); g.translate(rand() * s, rand() * s); g.rotate(rand() * 6.3); g.fillRect(-5, -2.5, 6 + rand() * 6, 3 + rand() * 3); g.restore(); } }) },
  siding: { map: tex(64, 0.4, 0.4, (g, s) => { g.fillStyle = '#e6e5df'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(70,65,50,.4)'; g.fillRect(0, 0, s, 3); g.fillRect(0, s / 2, s, 3); }) },
  fence: { map: tex(256, 1.5, 3, (g, s) => { g.fillStyle = '#5b5046'; g.fillRect(0, 0, s, s); for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(25 12% ${24 + rand() * 14}%)`; g.fillRect((i * s) / 12, 0, s / 12 - 2, s); } }) },
  btile: { map: tiles('#b59f86', '#8f7a63', 0.3) }, ltile: { map: tiles('#c3beb2', '#9d988c', 0.6) },
});

function build({ to, put, wall, leaf, thing, bar, CUT }) {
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
  to('main', YARD); put('moss', -3.9, -0.08, -5.2, 3.5, 0, -1.55); put('leaves', -3.9, -0.08, -14.85, 3.5, 0, -5.2);
  wall('z', 3.54, -14.85, -1.56, [], { t: 0.08, mat: 'fence', cut: 1.35 }); wall('z', -3.94, -14.85, -1.56, [], { t: 0.08, mat: 'fence', cut: 1.35 }); wall('x', -14.89, -3.98, 3.58, [], { t: 0.08, mat: 'fence', cut: 1.35 });
  for (const [x0, x1] of [[0.95, 2.1], [-1.75, -0.7]]) {
    put('brick', x0, 0, -2.5, x1, 1.14, -1.56); for (let i = 0; i < 4; i++) put('brick', x0, 0, -2.78 - i * 0.28, x1, 0.912 - i * 0.228, -2.5 - i * 0.28);
    for (const x of [x0, x1 - 0.03]) { put('dark', x, 0, -3.62, x + 0.03, 0.95, -3.59); put('dark', x, 1.14, -2.5, x + 0.03, 2, -2.47); put('dark', x, 1.97, -2.5, x + 0.03, 2, -1.56); bar('dark', [x + 0.015, 0.945, -3.605], [x + 0.015, 1.985, -2.485]); }
  }

  /* ---------- The stairs, seen from both floors: 13 steps ---------- */
  to('both', DOWN); const N = 13, RUN = 2.4 / N;
  for (let i = 0; i < N - 1; i++) put('wood', 2.7, 0, 6.2 + i * RUN, 3.63, 2.6 - (i + 1) * 0.2, 6.2 + (i + 1) * RUN);

  /* ---------- Lower level. The scan drifted about 16 inches sideways on the way down; it is lined up again by the stairs ---------- */
  to('low', DOWN);
  wall('x', -0.92, 0.25, 2.62, [[1.5, 2.3, 1.52, 1.85, 'win']], { cut: 2.05 }); // the one wall left taller: its only window is up high
  wall('z', 2.67, -0.97, 0.18); wall('x', 0.13, 2.72, 3.63); wall('z', 3.68, 0.08, 8.8); wall('z', 0.3, -0.87, 7.46);
  wall('x', 5.09, 0.35, 1.28, [[0.42, 1.17, 0, 2, 'door']]); wall('z', 1.33, 5.04, 5.98); wall('x', 6.02, 0.35, 1.93, [], { t: 0.08 }); wall('x', 6.02, 2.69, 3.63, [], { t: 0.08 });
  wall('z', 1.895, 6.06, 10.39, [[6.87, 7.44, 0, 2, 'door']], { t: 0.07 }); wall('z', 2.665, 6.06, 8.8, [], { t: 0.07 }); wall('x', 7.5, 0.25, 1.86, [], { t: 0.08 });
  wall('x', 8.84, 3.4, 3.73, [], { t: 0.08 }); wall('z', 3.4, 8.88, 14.6); wall('x', 10.35, 0.9, 1.86, [], { t: 0.08 }); wall('z', 0.95, 10.39, 13.29);
  wall('x', 13.34, 0.9, 3.35, [[1.07, 1.85, 0, 2, 'door'], [2.8, 3.28, 0, 2, 'door']]); wall('z', 2.7, 13.39, 14.6); wall('x', 14.65, 2.65, 3.45);
  for (const [x0, z0, x1, z1] of [[0.25, -0.97, 2.72, 0.08], [0.25, 0.08, 3.73, 6.06], [0.25, 6.06, 1.86, 7.54], [1.86, 6.06, 3.73, 8.88], [1.86, 8.88, 3.45, 10.31], [0.9, 10.31, 3.45, 13.39], [2.65, 13.39, 3.45, 14.7]]) put('ltile', x0, -0.06, z0, x1, 0, z1);
  leaf(0.42, 5.09, 0.75, 1, 0, 'dark'); leaf(1.86, 6.87, 0.56, -0.2, -0.98); leaf(1.07, 13.34, 0.78, 1, 0); leaf(3.28, 13.29, 0.47, 0, -1);
  thing('toilet', 15, 27, 29, '#f7f7f5', 0.72, 6.5, 90); thing('vanity', 16, 15, 32, '#9a6a35', 0.57, 7.22, 90);
}

export const mount = (stage, opts) => mountPlace(stage, { VIEWS, ROOMS, looks, build }, opts);
