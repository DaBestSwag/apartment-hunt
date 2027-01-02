// What the 14 Harrison 3D model starts with. Its own file so the 14H Buy tab can read it without loading three.js.
/* What's in the place now. b = built in (always shown); the rest is the current tenants' furniture. x, z in metres; sizes in inches; r = which way it faces. */
const D = (n, s, x, z, w, d, h, c, r = 0, more = {}) => ({ n, s, x, z, w, d, h, c, r, y: 0, ...more });
export const START = {
  hammock: D('Hammock', 'hammock', -2.3, -8.7, 114, 44, 48, '#b5483a', 90),
  stove: D('Stove', 'stove', 3.323, 4.99, 30, 22.4, 46, '#1f2023', 270, { b: 1 }), sink: D('Sink + cabinets', 'sinkcounter', 3.338, 5.99, 47, 21.2, 36, '#c89455', 270, { b: 1 }),
  uppers: D('Wall cabinets', 'upper', 3.454, 5.95, 53, 12, 30, '#c89455', 270, { b: 1, y: 65 }), fridge: D('Fridge', 'fridge', 3.265, 7.0, 30, 27, 67, '#26272a', 270, { b: 1 }), micro: D('Microwave', 'microwave', 3.34, 6.98, 19, 14, 11, '#eceef0', 270, { y: 67 }),
  kitchlight: D('Kitchen ceiling light', 'ceillight', 2.35, 5.9, 15, 15, 5, '#b9bec4', 0, { y: 114.6 }),
  toilet: D('Toilet', 'toilet', 3.36, 7.9, 16, 27, 31, '#f4f4f1', 270, { b: 1 }), vanity: D('Bathroom sink', 'vanity', 3.49, 8.5, 21, 17, 33, '#f1efe9', 270, { b: 1 }),
  tub: D('Bathtub', 'tub', 2.93, 9.17, 61, 27, 16, '#f6f6f4', 180, { b: 1 }), medcab: D('Mirror cabinet', 'mirror', 3.66, 8.5, 16, 4, 24, '#f3f1ec', 270, { b: 1, y: 50 }),
  radfront: D('Radiator', 'radiator', 2.36, 12.83, 27, 8, 26, '#55585c', 180, { b: 1 }), radback: D('Radiator', 'radiator', 3.58, -3.42, 24, 8, 26, '#55585c', 270, { b: 1 }), radhall: D('Radiator', 'radiator', 1.22, 8.08, 7, 5, 20, '#2b2c2e', 90, { b: 1 }),
  shed: D('Shed', 'shed', 0.52, -11.85, 103, 74, 75, '#eceade', 0, { b: 1 }), ladder: D('Ladder', 'ladder', 3.52, -7.9, 150, 3, 17, '#b9bcbd', 270, { b: 1, y: 40 }),
  lightsr: D('String lights', 'lights', 3.565, -8.48, 352, 4, 18, '#ffc36a', 270, { y: 62 }), lightsl: D('String lights', 'lights', -3.795, -8.48, 352, 4, 18, '#ffc36a', 90, { y: 62 }),
  lightsb: D('String lights', 'lights', -0.115, -4.052, 294, 4, 18, '#ffc36a', 180, { y: 133 }), // on the house, above the windows
  bedback: D('Queen bed', 'bed', 2.23, -2.1, 60, 80, 36, '#c9a86a', 270), drawers: D('White drawers', 'dresser', 3.49, -2.35, 44.5, 17, 56.5, '#efede7', 270),
  coats: D('Coat rack', 'rack', 2.76, -0.55, 44, 18, 60, '#2f3136', 180), lowshelf: D('Low shelf + AC', 'cubes', 1.24, -0.92, 32, 14, 24, '#f1f0ec', 90),
  cart: D('Rolling cart', 'cart', 1.98, -3.6, 20, 16, 34, '#f1f0ec'), desk: D('Desk', 'table', 2.56, 0.24, 50, 27, 30, '#5a4030'), monitor: D('Monitor', 'tvstandup', 2.4, 0.06, 27, 8, 20, '#111111', 0, { y: 30 }),
  deskchair: D('Desk chair', 'office', 2.6, 0.95, 24, 24, 40, '#2f3338', 180), metalshelf: D('Metal shelf', 'wire', 3.47, 0.12, 18, 16, 76, '#3a3c41', 0),
  dining: D('Dining table', 'table', 2.68, 2.51, 53, 37.5, 31, '#7a5230', 90), chair1: D('Chair', 'chair', 3.42, 2.6, 17, 18, 34, '#b98a55', 270), chair2: D('Chair', 'chair', 2.05, 2.4, 17, 18, 34, '#2f7f86', 90),
  darkcab: D('Dark cabinet', 'wardrobe', 3.47, 3.4, 26, 18, 34, '#2c2a29', 270), island: D('Bar table', 'island', 3.0, 4.28, 50, 26, 36, '#c99c62'),
  tv: D('TV', 'tv', 1.18, 2.5, 43, 3, 25, '#111111', 90, { y: 50 }), palm: D('Palm', 'plant', 1.47, 1.45, 24, 24, 44, '#46683f'),
  bedfront: D('Twin bed', 'bed', 1.36, 11.7, 39, 78, 24, '#7f9a63', 180), sidecart: D('White cart', 'cart', 2.15, 11.9, 20, 15, 26, '#f4f4f2'), acfront: D('Portable AC', 'ac', 2.95, 12.45, 17, 14, 30, '#eceae5', 180),
  rackfront: D('Clothes rack', 'rack', 3.6, 12.61, 24, 14, 62, '#d9d7d1', 270), tallplant: D('Tall plant', 'plant', 2.35, 9.95, 24, 24, 58, '#3f7a3a'),
};
export const LOCKED = new Set(['shed']); // part of the property: stays exactly where and how big the scan has it
