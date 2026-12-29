/* 253 Stockholm St #1B for the 14 Harrison editor (harrison3d.js says what a place is, h3d-place.js draws it from stockholm3d.js, the same drawing as the 3D popup).
   Spots are in that drawing's feet: u from the yard wall (0) to the street (60), s across from the chimney wall. Metres: x across, z toward the street, y = 0 is the floor. The deck is level with it, the yard three steps down. */
import { build as draw, looks, F, STEPS } from './stockholm3d.js';
import { drawPlace, D, within, ceilings, inch } from './h3d-place.js';

const X = (s) => (5.7 - s) * F, Z = (u) => (u - 12) * F, HIGH = 9.5 * F, LOW = 1.1, YARD = -2.1 * F, H = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = (u0, s0, u1, s1) => [X(s1), Z(u0), X(s0), Z(u1)], at = (u, s) => [X(s), Z(u)];

const ROOMS = [ // front to back; the room buttons run the other way
  { id: 'bed1', n: 'Front bedroom', r: R(51.43, 0, 59.95, 9.25), at: at(52.6, 7.4), look: at(60, 3) }, { id: 'living', n: 'Living room', r: R(29.7, 0, 51.03, 8.4), at: at(31, 4), look: at(51, 4) },
  { id: 'bath', n: 'Bathroom', r: R(17.66, 8.4, 22.7, 15.3), at: at(19, 10), look: at(21.5, 15) }, { id: 'cook', n: 'Kitchen', r: R(18.46, 0, 29.7, 8.06), at: at(28.6, 2), look: at(20, 7) },
  { id: 'nook', n: 'Dining nook', r: R(12.52, 0, 18.46, 11.1), at: at(13.6, 1.4), look: at(18, 9) }, { id: 'bed2', n: 'Rear bedroom', r: R(0, 0, 12.12, 11.4), at: at(10.8, 9.2), look: at(1, 3) },
  { id: 'deck', n: 'Deck', r: R(-13.1, 0, -0.65, 9.1), at: at(-2.4, 3), look: at(-13, 6), air: 1 }, { id: 'yard', n: 'Yard', r: R(-36.3, -1.1, -13.6, 24.2), at: at(-18, 8), look: at(-33, 14) },
];
const HALLS = [R(46.33, 0, 51.03, 9.25)], FLOOR = [...ROOMS.map((q) => q.r), ...HALLS, ...[[-0.8, 1.45, 0.1, 3.6], [12, 8.4, 12.7, 10.6], [50.9, 6.35, 51.6, 8.55], [17.1, 9.05, 17.8, 10.7], [-14, STEPS[0], -12.9, STEPS[1]]].map((r) => R(...r))]; // rooms and the doorways between them

const ft = (v) => Math.round(v * 24) / 2; // feet to inches, to the half inch
const P = (n, s, u0, s0, u1, s1, h, c, r, y = 0) => { const side = r % 180 !== 0; return D(n, s, X((s0 + s1) / 2), Z((u0 + u1) / 2), ft(side ? u1 - u0 : s1 - s0), ft(side ? s1 - s0 : u1 - u0), ft(h), c, r, ft(y)); };
const lamp = (u, s, top = 9.5) => D('Ceiling light', 'ceillight', X(s), Z(u), 13, 13, 5, '#f1f0ec', 0, top * 12 - 5), seat = (n, u, s, w, r) => D(n, w > 3 ? 'patiosofa' : 'patiochair', X(s), Z(u), w * 12, 30, 30, '#4b4744', r), pot = (u, s, w, h) => ({ ...D('Potted plant', 'plant', X(s), Z(u), w, w, h, '#40602b') });
const START = {
  sink: P('Sink + cabinets', 'sinkcounter', 25.5, 6.28, 29.04, 8.04, 3, '#4b2a20', 90), washer: P('Dishwasher', 'dishwasher', 23.44, 6.28, 25.48, 8.04, 3, '#a49e95', 90), stove: P('Stove', 'stove', 21.42, 6.1, 23.4, 8.04, 3.5, '#1f2023', 90), fridge: P('Fridge', 'fridge', 18.66, 5.75, 20.88, 8.02, 5.47, '#a49e95', 90),
  uppers: P('Wall cabinets', 'upper', 20.96, 7, 28.99, 8.05, 3.06, '#f1efe9', 90, 4.44), over: P('Cabinet over the fridge', 'upper', 18.6, 6, 20.9, 8.05, 1.53, '#f1efe9', 90, 5.85), hood: P('Range hood', 'ledge', 21.25, 6.4, 23.4, 8.05, 0.4, '#a49e95', 90, 4.02),
  tub: D('Bathtub', 'tub', X(14.02), Z(20.18), 58, 30, 16, '#f7f7f5', 90), toilet: D('Toilet', 'toilet', X(11.65), Z(21.5), 15, 27, 29, '#f7f7f5', 180), vanity: P('Bathroom sink', 'vanity', 21, 8.46, 22.64, 10.5, 2.8, '#26272a', 180),
  light1: lamp(16.1, 4.1), light2: lamp(31.8, 4.1), light3: lamp(40.2, 4.1), light4: lamp(47.8, 4.1), light5: lamp(20, 11.8, 8.4),
  decktable: D('Deck table', 'table', X(3.5), Z(-9.2), 61, 41, 29.5, '#7a6a55'),
  sofa1: seat('Wicker sofa', -31, 8.5, 4.6, 0), sofa2: seat('Wicker sofa', -26.8, 17, 5.4, 90), chair1: seat('Wicker chair', -26.5, 5, 2.7, 270), chair2: seat('Wicker chair', -22.2, 17.4, 2.7, 90), low1: D('Wicker table', 'table', X(8.4), Z(-27.2), 30, 21, 15, '#4b4744'), low2: D('Wicker table', 'table', X(13.6), Z(-24.6), 30, 21, 15, '#4b4744'),
  pot1: pot(-16.9, 3.4, 26, 34), pot2: pot(-18.8, 2.9, 22, 28), pot3: pot(-17.4, 10.6, 24, 32), pot4: pot(-16, 12.2, 18, 24), pot5: pot(-19, 0.9, 18, 22), grill1: D('Grill', 'grill', X(11.5), Z(-34), 44, 22, 42, '#1f2023'), grill2: D('Grill', 'grill', X(19.6), Z(-19.4), 44, 22, 42, '#1f2023', 90),
};

/* Hinge x, z, width, height, how far it opens, side of the hinge it hangs, direction of the wall, material, stays shut. The rear bedroom's closet door is drawn with the walls. */
const doors = [[X(1.43), Z(-0.25), 0.68, 1.96, 1.55, -1], [X(10.65), Z(12.32), 0.7, 2, 1.55, 1], [X(8.59), Z(51.23), 0.7, 2, -1.55, 1], [X(9.04), Z(17.46), 0.52, 2, 1.55, -1], [X(9.45), Z(50.46), 0.75, 2, -1.55, -1, -H, 'trim', true]];

export const STOCKHOLM = {
  name: '253 Stockholm', about: true /* sizes come from photos */, YARD, BACK: Z(-13.45), TOP: HIGH, LOW, X0: X(8.4), Z0: Z(0), ROOMS, HALLS, START, doors, glassDoor: 0, OUTLETS: [], RODS: [], rodOf: () => undefined, LOCKED: new Set(), whichRoom: () => 'hall', intoRoom: () => null, ALLR: [X(24.4), Z(-36.6), X(-1.4), Z(60.45)],
  build: (tools) => drawPlace(tools, { build: draw, looks, HIGH, LOW, flat: ['turf'], walkOnly: ['cane', 'bamboo', 'bark', 'leaf'] }),
  ground: (x, z) => { const s = 5.7 - x / F, u = z / F + 12; return u > -13.45 ? 0 : s > STEPS[0] && s < STEPS[1] && u > -16.4 ? YARD * Math.min(1, Math.max(0, (-13.95 - u) / 2.45)) : YARD; }, // the steps
  doorNames: ['Deck door', 'Rear bedroom door', 'Front bedroom door', 'Bathroom door', 'Front door'],
  doorSizes: [['x', Z(-0.25), X(3.67), X(1.38)], ['x', Z(12.32), X(10.69), X(8.33)], ['x', Z(51.23), X(8.63), X(6.28)], ['x', Z(17.46), X(10.77), X(9)], ['z', X(9.45), Z(47.95), Z(50.5)]],
  panes: [[[X(8.5), X(6.28), 2.35 * F, 8.49 * F], Z(0), 1], [[X(3.03), X(0.92), 2.1 * F, 7.96 * F], Z(59.95), -1], [[X(8.09), X(5.98), 2.1 * F, 7.96 * F], Z(59.95), -1]], paneNames: ['Rear bedroom window', 'Front bedroom, right window', 'Front bedroom, left window'], doorPane: { t: 'Deck door window', u: 0.27, y0: 1, y1: 1.78 },
  out: (o) => o.z < Z(-13.45), off: (x, z) => !within(FLOOR, x, z), onSite: (x, z) => (z < Z(-13.45) ? { x: clamp(x, X(24.1), X(-1)), z: Math.max(z, Z(-36.2)) } : { x: clamp(x, X(15.2), X(0.1)), z: Math.min(z, Z(59.9)) }), ceilY: ceilings(HIGH), mid: [X(8), 1.3, Z(14)], open: true, sun: (top) => import('./h3d-sites.js').then((m) => m.stockholm(top)), WAYS: FLOOR.slice(ROOMS.length + HALLS.length),
  around: () => Promise.all([import('./block-around.js'), import('./stockholm-near.js')]).then(([m, city]) => ({ makeSurround: (o) => m.makeBlock(o, city, m.STOCKHOLM) })),
};
