/* 248 Menahan St #2R for the 14 Harrison editor (harrison3d.js says what a place is, h3d-place.js draws it from menahan3d.js, the same drawing as the 3D popup; open: from an angle the building above stays open, it only stands whole from far off).
   Spots are given on the listing's floor plan, u along the building (balcony low, street high) and v across it, like there. Metres: x across, z toward the street, y = 0 is the floor; the porch and the balcony are level with it. */
import { build as draw, looks, K } from './menahan3d.js';
import { drawPlace, D, within, ceilings, inch } from './h3d-place.js';

const X = (v) => (515 - v) * K, Z = (u) => (u - 765) * K, HIGH = 2.69, LOW = 1.1, H = Math.PI / 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = (u0, v0, u1, v1) => [X(v1), Z(u0), X(v0), Z(u1)], at = (u, v) => [X(v), Z(u)];

const ROOMS = [ // front to back; the room buttons run the other way
  { id: 'bed1', n: 'Primary bedroom', r: R(1094, 350, 1473, 511), at: at(1140, 470), look: at(1470, 400) }, { id: 'bed3', n: 'Bedroom 3', r: R(1178, 516, 1473, 680), at: at(1220, 556), look: at(1470, 590) },
  { id: 'entry', n: 'Entry', r: R(1004, 516, 1172, 600), at: at(1110, 558), look: at(800, 556) }, { id: 'wic', n: 'Walk-in closet', r: R(948, 350, 1088, 511), at: at(1050, 400), look: at(950, 400) },
  { id: 'bath', n: 'Bathroom', r: R(856, 588, 1004, 680), at: at(960, 612), look: at(880, 660) }, { id: 'bed2', n: 'Bedroom 2', r: R(606, 350, 897, 511), at: at(866, 480), look: at(606, 420) },
  { id: 'cook', n: 'Kitchen', r: R(606, 516, 850, 680), at: at(640, 556), look: at(820, 660) }, { id: 'living', n: 'Living room', r: R(421, 350, 600, 680), at: at(575, 600), look: at(421, 420) },
  { id: 'porch', n: 'Porch', r: R(237, 350, 409, 680), at: at(380, 620), look: at(230, 460), out: 1 }, { id: 'yard', n: 'Balcony', r: R(56, 350, 222, 680), at: at(205, 600), look: at(40, 460) },
];
const HALLS = [R(850, 516, 1004, 583), R(903, 350, 942, 447)], OUT = [R(237, 350, 409, 680), R(46, 338, 237, 692)];
const WAYS = [[600, 516, 606, 583], [840, 505, 888, 520], [1104, 505, 1153, 520], [895, 367, 905, 441], [1086, 364, 1096, 413], [1170, 523, 1180, 571], [915, 580, 962, 592], [407, 510, 423, 557], [221, 377, 239, 580], [221, 613, 239, 666]].map((r) => R(...r)); // doorways
const FLOOR = [...ROOMS.map((q) => q.r), ...HALLS, ...WAYS];

/* What is built in, from its outline on the plan. r: which way it faces. Sizes and heights were read off the photos. */
const P = (n, s, u0, v0, u1, v1, h, c, r, y = 0) => { const a = inch((u1 - u0) * K), b = inch((v1 - v0) * K), side = r % 180 !== 0, q = (v) => Math.round(v * 2) / 2; return D(n, s, X((v0 + v1) / 2), Z((u0 + u1) / 2), q(side ? a : b), q(side ? b : a), h, c, r, y); };
const lamp = (u, v, top = HIGH) => D('Ceiling light', 'ceillight', X(v), Z(u), 13, 13, 5, '#b8954a', 0, Math.round((inch(top) - 5) * 10) / 10), CHERRY = '#9a4a26', STEEL = '#c3c6c9';
const START = {
  fridge: P('Fridge', 'fridge', 609, 641, 654, 679.5, 67, STEEL, 90), stove: P('Stove', 'stove', 656.5, 641, 702, 679.5, 45, STEEL, 90), counter: P('Cabinets + counter', 'counter', 703, 643, 812, 679.2, 36, CHERRY, 90), sink: P('Corner sink + counter', 'sinkcounter', 812.5, 589, 849.4, 679.2, 36, CHERRY, 180),
  micro: P('Microwave', 'microwave', 657, 658, 702, 679.2, 17, '#b9bcbe', 90, 56), over: P('Cabinet over the stove', 'upper', 655.5, 662, 702.5, 679.2, 22.5, CHERRY, 90, 73.5), overf: P('Cabinet over the fridge', 'upper', 607, 654, 655, 679.5, 20, CHERRY, 90, 76), uppers: P('Wall cabinets', 'upper', 703, 662, 831.5, 679.2, 41, CHERRY, 90, 55), uppers2: P('Wall cabinets, side', 'upper', 832, 589, 849.4, 679.2, 41, CHERRY, 180, 55),
  tub: D('Bathtub', 'tub', X(634.5), Z(881.5), 60, 30, 18, '#f7f7f5'), vanity: D('Bathroom sink', 'vanity', X(661), Z(929), 24, 19, 32, '#f5f5f2', 90), toilet: D('Toilet', 'toilet', X(655), Z(978), 15, 27, 29, '#f7f7f5', 90),
  light1: lamp(752, 431), light2: lamp(1230, 431), light3: lamp(1090, 560), light4: lamp(925, 550), light5: lamp(1035, 420), light6: lamp(1380, 600), light7: lamp(945, 640, 2.41),
};

/* Hinge x, z, width, height, how far it opens, side of the hinge it hangs, direction of the wall, material, stays shut. Then, for doors that slide: how far along the wall, and which door they slide past. */
const doors = [
  [X(556), Z(415), 0.76, 2.0, 1.55, 1, 0, 'dark'], [X(513.5), Z(886.5), 0.76, 2.01, -1.55, -1, -H], [X(513.5), Z(1105.5), 0.78, 2.01, 1.55, 1, -H], [X(365.5), Z(1091), 0.78, 2.01, -1.55, -1], [X(524.5), Z(1175), 0.76, 2.01, 1.55, -1],
  [X(585.5), Z(959), 0.68, 2.01, 2.95, -1, -H], [X(606), Z(1072), 0.73, 2.01, -1.55, -1, -H, 'trim', true],
  [X(367), Z(898.6), 38 * K, 2.02, 1, -1, 0, 'base', true, -36 * K, 8], [X(403), Z(901), 38 * K, 2.02, 1, -1, 0, 'base', true, 36 * K, 7], // the closet's two sliding doors
  [X(513.5), Z(908.4), 41.4 * K, 2.02, -1.55, 1, -H, 'metal', true], [X(513.5), Z(991.6), 41.4 * K, 2.02, 1.55, -1, -H, 'metal', true], // the boiler closet
];
const win = (v0, v1, y1) => [X(v1), X(v0), 0.8, y1];

export const MENAHAN = {
  name: '248 Menahan', YARD: 0, BACK: Z(409), TOP: HIGH, LOW, X0: X(680), Z0: Z(421), ROOMS, HALLS, START, doors, OUTLETS: [], RODS: [], rodOf: () => undefined, LOCKED: new Set(), whichRoom: () => 'hall', intoRoom: () => null, ALLR: R(46, 338, 1485, 692),
  build: (tools) => drawPlace(tools, { build: draw, looks, HIGH, LOW, flat: ['ptile', 'slab'], walkOnly: ['tin'], seen: ['tin'], more: ({ solids }) => { for (const [x0, z0, x1, z1] of [R(1178, 612, 1272, 680), R(905, 454, 995, 509)]) solids.push({ x0, y0: 0, z0, x1, y1: HIGH, z1 }); } }), // the building's stairs behind Bedroom 3 and the boiler closet are solid
  doorNames: ['Porch door', 'Bedroom 2 door', 'Primary bedroom door', 'Walk-in closet door', 'Bedroom 3 door', 'Bathroom door', 'Front door', 'Closet door, left', 'Closet door, right', 'Boiler closet door, left', 'Boiler closet door, right'],
  doorSizes: [['x', Z(415), X(557), X(510)], ['z', X(513.5), Z(840), Z(888)], ['z', X(513.5), Z(1104), Z(1153)], ['x', Z(1091), X(413), X(364)], ['x', Z(1175), X(571), X(523)], ['z', X(585.5), Z(917), Z(960)], ['z', X(606), Z(1027), Z(1073)], ['z', X(513.5), Z(908), Z(992), 'boiler closet '], ['x', Z(900), X(441), X(367), 'closet ']],
  panes: [[win(383, 491, 2.36), Z(421), 1], [win(576, 632, 2.36), Z(421), 1], [win(379, 487, 2.33), Z(1473), -1], [win(534, 640, 2.33), Z(1473), -1]], paneNames: ['Living room, big window', 'Living room, small window', 'Primary bedroom window', 'Bedroom 3 window'], doorPane: { t: 'Porch door window', u: 0.3, y0: 0.2, y1: 1.85 },
  out: (o) => within(OUT, o.x, o.z), off: (x, z) => !within(FLOOR, x, z), onSite: (x, z) => ({ x: clamp(x, X(679), X(351)), z: clamp(z, Z(57), Z(1472)) }), ceilY: ceilings(HIGH), mid: [X(515), 1.3, Z(765)], open: true, hide: ['[data-tool="sun"]'], // the sunlight is worked out for 14 Harrison's address
  around: () => Promise.all([import('./block-around.js'), import('./menahan-near.js')]).then(([m, city]) => ({ makeSurround: (o) => m.makeBlock(o, city, m.MENAHAN) })),
};
