/* What the sun needs to know about 22 Starr, 248 Menahan and 253 Stockholm (h3d-sun.js has 14 Harrison's own): which way they stand and what is in the sun's way. Loaded when Sun is first switched on there.
   street: the compass direction of +z, worked out by laying the city's building outlines (NYC Open Data) over the same outlines in the model: they agree to a few centimetres.
   prisms: everything around that throws a shadow, [bottom, top, outline]; the same heights the Surround switch draws. Trees are left out. house: the ground plan the rooms are in, everything else is outdoors. view: how far the shadows are drawn. */
import { STOCKHOLM as STO, MENAHAN as MEN } from './block-around.js';

const rect = (x0, z0, x1, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], slab = (x0, y0, z0, x1, y1, z1) => ({ y0, y1, p: rect(x0, z0, x1, z1) });
/* Buildings that can matter: next to it, or high enough to hide a sun more than 5 degrees up */
const blocks = (NEAR, G, [cx, cz], skip = {}) => Object.entries(NEAR).filter(([id]) => !skip[id]).filter(([, [h, p]]) => { const d = Math.min(...p.map(([x, z]) => Math.hypot(x - cx, z - cz))); return d < 28 || (h + G) / d > 0.087; }).map(([, [h, p]]) => ({ y0: G, y1: G + h, p }));
const block = (P, NEAR, top, own) => [...blocks(NEAR, P.G, [0, 0]), { y0: top + 0.1, y1: P.ROOF, p: P.own }, { y0: P.G, y1: -0.1, p: P.under }, ...P.rest.map(([x0, z0, x1, z1]) => slab(x0, 0, z0, x1, top + 0.1, z1)), ...own];

export async function menahan(top) { // the porch and the balcony have roofs of their own
  const { NEAR } = await import('./menahan-near.js'), tin = [0, 1, 2, 3].map((i) => { const z = -12.31 + i * 0.82, y = 2.3 + (i + 0.5) * 0.115; return slab(-9.3, y, z, 2.96, y + 0.13, z + 0.82); }); // the sloped tin roof, in steps thick enough to leave no gaps
  return { street: 307.35, house: [rect(-9.3, -6.05, 3, 12.1)], view: [-3.2, -0.3, -12.5, 3.2, 3.2, 12.2], glass: { 0: { u: 0.3, y0: 0.2, y1: 1.85 } },
    prisms: block(MEN, NEAR, top, [slab(-9.3, 2.74, -8.9, 3, 2.9, -6.05), slab(-9.3, 2.4, -9.02, 3, 3.15, -8.9), ...tin, slab(-8.8, 5.75, -7.15, -6.6, 5.81, -6.05), slab(0.3, 5.75, -7.15, 2.5, 5.81, -6.05)]) };
}
export async function stockholm(top) {
  const { NEAR } = await import('./stockholm-near.js');
  return { street: 126.93, house: [rect(-5.3, -3.87, 1.9, 14.8)], view: [-5.9, -0.8, -15, 2.3, 3.2, 14.8], glass: { 0: { u: 0.27, y0: 1, y1: 1.78 } }, prisms: block({ ...STO, own: rect(-5.3, -3.87, 1.9, 14.8), under: rect(-5.3, -3.87, 1.9, 14.8) }, NEAR, top, []) };
}
/* The lower level is worked out where it really is, 2.91 m under the main floor: the main floor lies over it and the earth stands around the sunken patio. */
export async function starr(top) {
  const { NEAR } = await import('./starr-near.js'), R = 16.2, F = 3.05, taller = { 3390269: [R, -12.6, -3.4, -5.15, 12.6], 3393930: [9.2, 1.32, -3.5, 7.4, 12.4], 3393929: [9.2, 7.4, -3.5, 13.55, 12.4], 3072698: [16.6, -20.15, -1.8, -12.62, 15.6], 3426432: [16.6, -27.75, -1.8, -20.15, 15.6], 3072699: [16.6, -35.35, -1.8, -27.75, 15.6], 3072696: [12.9, 13.7, -1.6, 19.7, 17.7] }; // built since the city's outlines were drawn: like starr-around.js
  const balconies = [0, 1, 2, 3].flatMap((f) => [slab(-4.2, top + 0.2 + f * F, -4.83, 0.3, top + 0.42 + f * F, -3.53), slab(-10.4, (f + 1) * F - 0.22, -4.7, -6, (f + 1) * F, -3.4)]);
  return { street: 306.98, house: [rect(-5.1, -3.5, 1.2, 12.9), rect(5, -3.4, 11.2, 12.9)], view: [-7.8, -3, -12.6, 4.5, 3, 7.4], glass: { 0: { u: 0.36, y0: 0.15, y1: 2.28 }, 6: { u: 0.26, y0: 0.15, y1: 1.95 } },
    prisms: [...blocks(NEAR, 0, [-1.6, 0], taller), ...Object.values(taller).map(([h, ...r]) => ({ y0: 0, y1: h, p: rect(...r) })), slab(4.45, 2.5, -8.4, 7.75, 2.58, -3.55), slab(-5.1, top + 0.1, -3.53, 1.3, R, 12.9), ...balconies,
      slab(-5.06, 0, -3.46, -4.67, top + 0.1, 7.3), slab(1, 0, -3.46, 1.26, top + 0.1, 4.7), slab(-1.88, 0, 4.72, 1.26, top + 0.1, 12.85), slab(-3.5, 0, 6.7, -1.88, top + 0.1, 12.85), slab(-5.06, 0, 7.32, -3.5, top + 0.1, 12.85),
      slab(-4.65, -0.27, -3.45, 1.2, -0.03, 12.9), slab(-7.6, -3, -12.5, -3.06, -0.05, -3.5), slab(1.31, -3, -12.5, 4.4, -0.05, -3.5), slab(-3.06, -3, -12.5, 1.31, -0.05, -7.24)] };
}
