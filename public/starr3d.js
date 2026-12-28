/* 22 Starr St #1B, rebuilt from the Polycam scan of Dec 28, 2026. Shown by scan3d.js (which says what the axes are).
   The scan drifts a degree or two between the floors and the yard, so each room was measured along its own walls and is drawn square. */
import { mountPlace } from './scan3d.js';

const DOWN = -2.91, YARD = 0.06; // the lower level and its sunken patio; the yard, level with the main floor
const VIEWS = { main: [-4.6, -3.5, 0.95, 7.2, 0], low: [-4.6, -8, 1.1, 7.3, DOWN], yard: [-6, -12.5, 4.5, -3.3, 0] };
const ROOMS = [
  ['Living + kitchen', 'main', -2.455, 0.23, 0.89, 4.32], ['Bedroom 1', 'main', -4.555, -3.12, -1.53, 0.13], ['Bedroom 2', 'main', -1.43, -3.07, 0.885, 0.13], ['Bathroom', 'main', -4.36, 0.3, -2.56, 2.72], ['Entry', 'main', -4.555, 3.017, -1.91, 4.585], ['Stairs down', 'main', -4.555, 3.95, -3.61, 7.2, 1], ['Closet', 'main', -2.14, -3.07, -1.53, -1.68, 1],
  ['Rec room', 'low', -4.5, -3.28, 0.466, 2.53], ['Sunken patio', 'low', -2.91, -7.09, 0.78, -3.52], ['Lower hall', 'low', -4.5, 4.11, -2.37, 7.2], ['Half bath', 'low', -1.05, 1.56, 0.46, 3.12], ['Passage', 'low', -3.09, 2.97, -1.17, 4.8], ['Not scanned', 'low', -4.5, 2.63, -3.19, 4.01, 1],
  ['Backyard (shared)', 'yard', -5.85, -12.42, 4.2, -7.1], ['Sunken patio', 'yard', -2.91, -7.09, 0.78, -3.52], ['Terrace', 'yard', -4.72, -7.1, -2.95, -3.5],
];
const looks = ({ tex, tiles, rand }) => {
 const blots = (g, s, n, r, a, c0, c1) => { for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rand() < 0.5 ? c0 : c1},${rand() * a})`; g.beginPath(); g.ellipse(rand() * s, rand() * s, 2 + rand() * r, 2 + rand() * r * 0.7, rand() * 3, 0, 7); g.fill(); } }; // stains on concrete
 return {
  plank: { map: tex(512, 1.26, 2.4, (g, s) => { for (let i = 0; i < 7; i++) for (let j = -1; j < 3; j++) { const w = s / 7, y = (j + ((i * 0.37) % 1)) * s * 0.5; g.fillStyle = `hsl(${25 + rand() * 5} ${12 + rand() * 5}% ${39 + rand() * 7}%)`; g.fillRect(i * w, y, w, s * 0.5); g.fillStyle = 'rgba(35,25,18,.35)'; g.fillRect(i * w, y, w, 2); g.fillRect(i * w, y, 1.5, s * 0.5); for (let k = 0; k < 6; k++) { g.fillStyle = `rgba(40,28,20,${rand() * 0.16})`; g.fillRect(i * w + rand() * w, y, 1.5, s * 0.5); } } }) },
  gtile: { map: tiles('#8f8a85', '#77726d', 0.6) }, tread: '#bca98f', tan: '#cdbf9f', mulch: '#5d5345', green: '#6f8f3f',
  slab: { map: tex(256, 2.4, 2.4, (g, s) => { g.fillStyle = '#c3bfb3'; g.fillRect(0, 0, s, s); blots(g, s, 300, 14, 0.09, '90,86,74', '235,232,222'); g.fillStyle = 'rgba(80,76,64,.55)'; g.fillRect(0, 0, s, 2); g.fillRect(0, 0, 2, s); }) },
  stained: { map: tex(256, 3.7, 3.7, (g, s) => { g.fillStyle = '#b3a07c'; g.fillRect(0, 0, s, s); blots(g, s, 340, 20, 0.13, '92,74,48', '205,196,172'); }) },
  boards: { map: tex(256, 2.4, 1.2, (g, s) => { for (let i = 0; i < 8; i++) { g.fillStyle = `hsl(40 5% ${48 + rand() * 12}%)`; g.fillRect(0, (i * s) / 8, s, s / 8); g.fillStyle = 'rgba(30,28,24,.55)'; g.fillRect(0, (i * s) / 8, s, 2.5); } }) },
  deck: { map: tex(256, 1.2, 2.4, (g, s) => { for (let i = 0; i < 9; i++) { g.fillStyle = `hsl(28 14% ${20 + rand() * 9}%)`; g.fillRect((i * s) / 9, 0, s / 9, s); g.fillStyle = 'rgba(10,8,6,.6)'; g.fillRect((i * s) / 9, 0, 2, s); } }) },
  stripe: { map: tex(64, 0.09, 0.09, (g, s) => { g.fillStyle = '#e4ddd0'; g.fillRect(0, 0, s, s); g.fillStyle = '#6d645a'; g.fillRect(0, 0, s / 2, s); }) },
 };
};

function build({ to, put, wall, leaf, thing, bar, prism, CUT }) {
  /* A black iron railing from one point to another, standing on the height set by to(). */
  const rail = (x0, z0, x1, z1, y0 = 0, y1 = y0, h = 0.95) => {
    const L = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 0.16)), at = (k, y) => [x0 + (x1 - x0) * k, y0 + (y1 - y0) * k + y, z0 + (z1 - z0) * k];
    bar('dark', at(0, h), at(1, h), 0.04); bar('dark', at(0, 0.1), at(1, 0.1)); for (let i = 0; i <= n; i++) { const end = i === 0 || i === n; bar('dark', at(i / n, end ? 0 : 0.1), at(i / n, h), end ? 0.04 : 0.014); }
  };

  /* ---------- Main floor ---------- */
  wall('z', -4.605, -3.48, 7.3); wall('z', 0.935, -3.48, 4.68);
  wall('x', -3.275, -4.655, 0.985, [[-4.27, -3.33, 0, 2.45, 'door'], [-3.25, -2.22, 0.92, 2.45, 'win'], [-1.39, 0.65, 0.92, 2.45, 'win']], { t: 0.41 });
  for (const x of [-2.735, -0.37]) put('dark', x - 0.03, 0.92, -3.3, x + 0.03, CUT, -3.25);
  wall('x', 0.18, -4.555, 0.885, [[-2.45, -1.63, 0, 2.05, 'door'], [-1.36, -0.5, 0, 2.05, 'door']]); wall('z', -1.48, -3.07, 0.13);
  wall('x', -1.63, -2.23, -1.53, [], { t: 0.08 }); wall('z', -2.19, -3.07, -1.67, [[-2.71, -1.8, 0, 2.05, 'door']], { t: 0.08 });
  wall('z', -4.4575, 0.23, 2.72, [], { t: 0.195 }); wall('z', -4.2, 0.23, 1.05, [], { t: 0.32 });
  wall('z', -2.505, 0.23, 2.72, [[1.69, 2.52, 0, 2.05, 'door']]); wall('x', 2.8685, -4.555, -2.455, [], { t: 0.297 });
  wall('x', 4.63, -3.61, -1.91, [[-3.25, -2.32, 0, 2.1, 'door']]); wall('x', 4.5, -1.91, 0.885, [], { t: 0.36 });
  wall('z', -3.56, 4.58, 7.2); wall('x', 7.25, -4.555, -3.51);
  for (const [x0, z0, x1, z1] of [[-4.65, -3.4, 0.98, 3.9], [-3.61, 3.9, 0.98, 4.68]]) put('wood', x0, -0.06, z0, x1, 0, z1);
  for (const [x0, z0, x1, z1] of [[-4.66, 3.85, -4.615, 7.3], [-3.555, 3.85, -3.51, 7.3], [-4.615, 7.255, -3.555, 7.3], [-4.615, 3.85, -3.555, 3.895]]) put('wall', x0, DOWN, z0, x1, -0.06, z1); // around the stairs, under the floor
  put('gtile', -4.36, 0, 0.23, -2.555, 0.008, 2.72);
  leaf(-4.27, -3.2, 0.92, 0.25, 0.97, 'dark', 1, 1); leaf(-1.6, 0.1, 0.8, 0, -1); leaf(-0.48, 0.085, 0.88, 1, 0); // yard door; the bedroom doors, both folded back against a wall
  leaf(-2.19, -2.71, 0.45, 0, 1); leaf(-2.25, -1.79, 0.45, -1, 0); leaf(-2.56, 2.5, 0.8, -0.97, -0.24); leaf(-3.25, 4.63, 0.92, 1, 0); // closet pair, bathroom, front door
  thing('fridge', 27, 27, 66, '#b9bcbe', 0.54, 3.865, -90); thing('sinkcounter', 59, 24, 36, '#f1efea', 0.575, 2.74, -90); thing('stove', 30, 25, 36, '#2a2b2d', 0.565, 1.58, -90); thing('washer', 24, 25, 33, '#f4f4f2', 0.565, 0.745, -90);
  put('stripe', 0.865, 0.93, 1.19, 0.8845, CUT, 3.5);
  thing('tub', 58, 29, 19, '#f7f7f5', -3.305, 0.68); thing('vanity', 27, 17, 33, '#f7f7f5', -4.14, 1.54, 90); thing('toilet', 15, 27, 29, '#f7f7f5', -4.01, 2.33, 90);
  for (const x of [-2.75, 0.155]) thing('ac', 24, 8, 18, '#eceae4', x, -2.965, 0, 0.2);

  /* ---------- Yard, level with the main floor: concrete, the terrace outside bedroom 1, and the open side of the sunken patio ---------- */
  to('main', YARD);
  put('slab', -5.1, -0.12, -12.46, 4.6, 0, -7.24); put('slab', 1.31, -0.12, -7.24, 4.6, 0, -7.14); put('slab', -4.78, -0.12, -7.24, -3.06, 0.02, -3.48); put('deck', -5.9, -0.12, -12.46, -5.1, 0.01, -7.24);
  put('mulch', -0.35, 0, -12.42, 1.74, 0.05, -10.6); for (const [x, z, r] of [[0.1, -11.7, 0.34], [0.8, -11.2, 0.26], [1.3, -11.9, 0.3]]) for (let i = 0; i < 9; i++) bar('green', [x, 0.05, z], [x + Math.cos(i * 0.7) * r, 0.12 + (i % 3) * 0.09, z + Math.sin(i * 0.7) * r], 0.035);
  const FENCE = { t: 0.08, mat: 'boards', cut: 1.35 };
  wall('x', -12.5, -5.9, 4.6, [], FENCE); wall('x', -7.18, 2.2, 4.34, [], FENCE); wall('z', 4.38, -8.65, -7.14, [], FENCE); wall('z', 1.35, -7.24, -3.48, [], FENCE); wall('z', -4.77, -7.3, -3.48, [], { cut: 1.35 });
  rail(1.43, -7.18, 2.16, -7.18, 0, 0, 1.3); // the neighbor's gate
  rail(-2.985, -7.16, -2.985, -3.55, 0.02); rail(-2.12, -7.165, 1.0, -7.165); rail(1.02, -7.16, 1.02, -3.55, 0.12);
  const HOLES = [[-2.33, -0.95, 0.62, 2.13, 'win'], [-0.95, -0.21, 0, 2.13, 'door']], TOP = { from: CUT, cut: 2.905 };
  to('main', DOWN); // the patio's walls and the back of the house down there: the part above CUT leaves with the main floor
  wall('x', -3.39, -3.06, 1.31, HOLES, { t: 0.22, ...TOP }); put('dark', -2.33, CUT, -3.25, -0.21, 2.13, -3.24);
  wall('z', -2.985, -7.09, -3.5, [], { t: 0.15, ...TOP }); wall('x', -7.165, -3.06, 1.31, [], { t: 0.15, ...TOP }); wall('z', 1.045, -7.09, -3.5, [], { t: 0.53, from: CUT, cut: 3.09 });

  /* ---------- Always there: the sunken patio, its iron stairs, and the stairs indoors ---------- */
  to('both', DOWN);
  put('stained', -2.91, -0.06, -7.09, 0.78, 0, -3.5); wall('x', -3.39, -3.06, 1.31, HOLES, { t: 0.22 }); put('dark', -1.67, 0.62, -3.41, -1.61, CUT, -3.37);
  wall('z', -2.985, -7.09, -3.5, [], { t: 0.15 }); wall('x', -7.165, -3.06, 1.31, [], { t: 0.15 }); wall('z', 1.045, -7.09, -3.5, [], { t: 0.53 });
  leaf(-0.95, -3.39, 0.72, 1, 0, 'dark', 1, 1);
  const N = 12, Z0 = -7.05, RUN = 2.55 / N, RISE = 2.4 / N, TOPY = 2.97; // iron: down from the yard toward the house, a landing, then two steps to the patio floor
  for (let i = 1; i <= N; i++) put('dark', -2.85, TOPY - i * RISE - 0.03, Z0 + (i - 1) * RUN, -2.2, TOPY - i * RISE, Z0 + i * RUN);
  for (const x of [-2.85, -2.2]) bar('dark', [x, TOPY - 0.12, Z0], [x, TOPY - N * RISE - 0.12, Z0 + N * RUN], 0.05);
  rail(-2.2, Z0, -2.2, Z0 + N * RUN, TOPY, TOPY - N * RISE, 0.9);
  put('dark', -2.85, 0.53, -4.5, -1.6, 0.57, -3.58); put('dark', -1.6, 0.34, -4.5, -1.34, 0.37, -3.58); put('dark', -1.34, 0.14, -4.5, -1.08, 0.17, -3.58); rail(-2.2, -4.5, -1.6, -4.5, 0.57, 0.57, 0.9);
  put('plank', -4.6, -0.06, 3.9, -3.6, 0, 7.3);
  prism('tread', [[-3.74, 6.375], [-3.74, 7.2], [-4.24, 7.2]], 0, 0.208); prism('tread', [[-3.74, 6.375], [-4.24, 7.2], [-4.5, 7.2], [-4.5, 6.375]], 0, 0.416); // two corner steps, then eleven straight ones
  for (let k = 0; k < 11; k++) { const y = 0.624 + k * 0.208, z = 6.375 - k * 0.2245; put('tread', -4.5, y - 0.3, z - 0.2245, -3.74, y, z); }

  /* ---------- Lower level ---------- */
  to('low', DOWN); wall('x', -3.39, -4.5, -3.06, [], { t: 0.22 });
  wall('z', -4.55, -3.5, 7.3); wall('z', 0.516, -3.28, 3.22); wall('x', 1.51, -1.06, 0.466, [[-0.39, 0.32, 0, 2.05, 'door']]); wall('z', -1.11, 1.46, 4.9, [], { t: 0.12 }); wall('x', 3.17, -1.05, 0.466);
  wall('x', 4.85, -2.37, -1.17); wall('z', -2.32, 4.8, 7.3); wall('x', 7.25, -4.5, -2.37, [[-3.45, -2.53, 0, 2.05, 'door']]);
  wall('x', 4.06, -4.5, -3.09); wall('z', -3.14, 2.92, 4.01, [[3.1, 3.88, 0, 2.05, 'door']]); wall('x', 2.92, -3.09, -2.37); wall('z', -2.42, 2.53, 2.87); wall('x', 2.58, -4.5, -2.47);
  for (const [x0, z0, x1, z1] of [[-4.6, -3.5, 0.56, 3.22], [-4.6, 3.22, -1.05, 3.9], [-3.6, 3.9, -1.05, 4.9], [-3.6, 4.9, -2.27, 7.3]]) put('plank', x0, -0.06, z0, x1, 0, z1);
  leaf(0.32, 1.6, 0.7, -0.05, 1); leaf(-2.53, 7.25, 0.92, -1, 0); leaf(-3.14, 3.1, 0.78, 0, 1);
  thing('toilet', 15, 27, 29, '#f7f7f5', -0.5, 2.77, 180); thing('vanity', 22, 16, 33, '#f7f7f5', 0.17, 2.915, 180);
  put('tan', -2.18, 0.12, -3.28, -1.11, 0.56, -2.98); put('dark', -2.12, 0.47, -2.985, -1.17, 0.54, -2.975);
}

export const mount = (stage, opts) => mountPlace(stage, { VIEWS, ROOMS, looks, build }, opts);
