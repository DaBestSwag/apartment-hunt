/* Sunlight for the 3D tabs: where the sun really is for a date and time at the address, what gets in its way, and how much daylight reaches each room. 14 Harrison's surroundings are here, the other places bring theirs (`site`, h3d-sites.js). */
import * as THREE from 'three';
import { L } from './h3d-lamps.js';

const LAT = 40.706, LON = -73.9328, ZONE = 'America/New_York', RAD = Math.PI / 180;
/* The street end of the building (+z) points to compass 347.9 degrees and +x to 257.9: from the city's outline of the building, which fits the scan to about half a metre. So the backyard faces south-southeast. */
const STREET = 347.86 * RAD;
/* Buildings around it, from New York City's building footprints: [roof height above the building's ground in metres, outline in the model's x, z]. */
export const NEAR = [[11.5,[[-18.9,-4.3],[-18.9,-12.5],[-11.5,-12.5],[-11.6,12.6],[-11.7,13.8],[-12.7,13.8],[-19,13.8]]],[17,[[21,-26],[20.9,-36.9],[19.5,-36.9],[19.4,-47],[20.6,-47],[49.2,-47],[49.3,13.6],[19.5,13.7],[19.5,4.3],[21,4.3]]],[12.5,[[-26.9,-4.4],[-18.9,-4.3],[-19,13.8],[-26.9,13.7]]],[18.9,[[18.4,-47.6],[18.4,-23.1],[-11.9,-23.1],[-11.8,-47.6]]],[12.4,[[-26.9,-4.4],[-26.9,13.7],[-34.2,13.7],[-34.1,-4.4]]],[8.8,[[-34.2,-18.2],[-34.5,-46.8],[-26.7,-46.9],[-26.7,-45],[-26.5,-32.7],[-26.4,-25.3],[-26.3,-12.8],[-34.1,-12.7],[-34.1,-14.3]]],[8,[[-18.8,-45.1],[-13.8,-45.1],[-11.7,-45.2],[-11.5,-33],[-18.6,-32.9],[-18.7,-37.2]]],[8,[[-26.7,-45],[-18.8,-45.1],[-18.7,-37.2],[-18.6,-32.9],[-21.5,-32.8],[-26.5,-32.7]]],[9,[[-41.6,-24.8],[-41.7,-31.6],[-41.8,-39.7],[-41.9,-46.7],[-34.5,-46.8],[-34.2,-18.2],[-41.5,-18.1]]],[4,[[-41.7,-31.6],[-41.6,-24.8],[-46.3,-24.7],[-46.4,-31.6]]],[21.9,[[-27.5,92.6],[-72.5,92],[-72.9,32.3],[-34.2,31.2],[-33.2,77.6],[-27.7,77.7]]],[5.6,[[-41.9,-46.7],[-41.8,-39.7],[-47.2,-39.6],[-48.8,-39.6],[-48.9,-47.1],[-44.7,-47.1],[-41.9,-47.2]]],[13.2,[[-72.2,-25.2],[-54.2,-25.4],[-54.1,-17.1],[-72.1,-16.9]]],[13.1,[[-72.3,-32],[-54.3,-32.2],[-54.2,-25.4],[-72.2,-25.2]]],[5,[[4.4,-78.2],[4.4,-86],[4.4,-95.2],[9.7,-95.2],[12.1,-95.2],[12.1,-94.8],[12,-65.8],[4.3,-65.8]]],[13.1,[[-72.1,-39.8],[-56.7,-40],[-54.4,-40],[-54.3,-32.2],[-72.3,-32],[-72.3,-33.9],[-72.4,-39.8]]],[5.7,[[-18.5,-96.6],[-11.4,-96.6],[-10.9,-96.6],[-10.9,-75],[-10.9,-65.8],[-17.3,-65.8],[-17.3,-77.9],[-18.6,-77.9]]],[9.1,[[12.1,-94.8],[19.6,-94.7],[19.5,-89.1],[19.5,-83.4],[19.5,-73.7],[19.5,-65.8],[12,-65.8]]],[10,[[-18.5,-96.6],[-18.6,-77.9],[-17.3,-77.9],[-17.3,-65.8],[-26.1,-65.8],[-26.1,-79.6],[-26,-91.9],[-26,-96.6]]],[5.1,[[19.5,-73.7],[25.4,-73.7],[25.4,-71.4],[25.4,-65.8],[22.4,-65.8],[19.5,-65.8]]],[13.1,[[-54.4,-40],[-56.7,-40],[-72.1,-39.8],[-72.1,-47.2],[-54.4,-47.4],[-54.4,-43.7]]],[12.9,[[68.5,11.9],[68.6,-14.9],[85.5,-15.6],[88,-15.7],[124.6,-17.3],[128.5,-17.4],[128.6,-14.8],[129.4,6],[129.6,9.3],[116.1,9.8],[116,9.1],[115.9,7.1],[82.1,8.5],[82.2,11.2],[82.2,11.3],[81.6,11.3]]],[4.8,[[72,33],[72.1,25.8],[68,25.7],[68,24.4],[68.1,20.5],[69.1,20.5],[72.2,20.6],[72.3,13.3],[72.3,12.6],[75,12.6],[85.7,12.7],[85.7,14.2],[85.7,15.4],[83.8,15.4],[80.5,15.3],[80.4,18.1],[83.8,18.2],[84.5,18.2],[84.4,28.5],[84.1,28.5],[80.3,28.5],[80.3,30.2],[84.1,30.2],[85.6,30.2],[85.6,33.1],[82.1,33.1]]],[5.1,[[19.5,-83.4],[25.4,-83.4],[25.4,-81.3],[25.4,-79.1],[25.4,-73.7],[19.5,-73.7]]],[15.4,[[67.9,-57.2],[77.4,-57.5],[78,-40.9],[78.2,-34.8],[73.4,-34.7],[68.7,-34.5]]],[5.8,[[-51.8,-73.4],[-41.7,-73.4],[-41.7,-72.3],[-41.7,-69.8],[-41.7,-65.9],[-45.2,-65.9],[-51.8,-65.9]]],[9.6,[[-71.9,-82.7],[-68.7,-82.7],[-41.7,-82.7],[-41.7,-73.4],[-51.8,-73.4],[-53.9,-73.4],[-71.9,-73.4],[-71.9,-80.2]]],[6.9,[[19.5,-89.1],[32.9,-89.1],[32.9,-83.4],[25.4,-83.4],[19.5,-83.4]]],[15.3,[[77.4,-57.5],[89.1,-57.9],[89.5,-46.3],[89.9,-35.2],[78.2,-34.8],[78,-40.9]]],[13.1,[[-71.9,-73.4],[-53.9,-73.4],[-53.9,-65.9],[-71.9,-65.9]]],[15.3,[[68.1,-72.2],[90.7,-72.9],[95.7,-73.1],[96,-62.4],[89,-62.1],[89.1,-57.9],[77.4,-57.5],[67.9,-57.2],[67.5,-72.1],[67.5,-72.2],[67.8,-72.2]]],[6,[[32.9,-89.1],[40,-89.1],[49.7,-89.1],[49.7,-83.3],[34.9,-83.4],[32.9,-83.4]]],[15.1,[[-71.8,-96.7],[-62.1,-96.7],[-55,-96.7],[-53.4,-96.7],[-41.7,-96.6],[-41.7,-88.7],[-41.7,-82.7],[-68.7,-82.7],[-71.9,-82.7]]],[12.2,[[-100.1,-7.2],[-90.7,-7.2],[-89.6,-7.2],[-89.7,10.5],[-90.7,10.4],[-100.2,10.4]]],[11.3,[[-11.4,-96.6],[-26,-96.6],[-29,-96.6],[-29,-106.1],[-29,-126.7],[-13.3,-126.7],[-13.3,-114],[-13.3,-106.3],[-11.4,-106.3]]],[7.2,[[89.1,-57.9],[89,-62.1],[96,-62.4],[97.8,-62.4],[98.1,-50.7],[98.3,-45.3],[100.5,-45.4],[100.8,-35.6],[89.9,-35.2],[89.5,-46.3]]],[4.2,[[68,-74.8],[84.3,-75.4],[83.6,-95.6],[86.1,-95.7],[90.8,-95.8],[90.8,-95.7],[90.7,-72.9],[68.1,-72.2]]],[6.8,[[-35.5,-98],[-35.5,-106.2],[-29,-106.1],[-29,-96.6],[-35.5,-96.6]]],[8.1,[[83.6,-95.6],[84.3,-75.4],[68,-74.8],[67.7,-83.2],[67.4,-95.1],[67.8,-95.1]]],[6.8,[[-35.4,-126.7],[-35.5,-106.2],[-35.5,-98],[-37.1,-98],[-37.1,-96.6],[-41.7,-96.6],[-53.4,-96.7],[-53.4,-99.2],[-53.3,-126.8],[-42.9,-126.8]]],[7.9,[[100.5,-45.4],[100.3,-51.9],[99.8,-65.4],[117.9,-66],[118,-64.1],[118.9,-36.2],[100.8,-35.6]]],[8.6,[[-62.1,-96.7],[-71.8,-96.7],[-71.8,-126.8],[-62,-126.8]]],[4.1,[[117.9,-66],[116.9,-96.6],[126.8,-97],[139.5,-97.4],[139.5,-97.2],[140.4,-68.2],[140.5,-67.1],[141,-49.7],[141.4,-38.1],[141.4,-37],[122.4,-36.3],[118.9,-36.2],[118,-64.1]]]];
export const GROUND = -0.99, ROOF = 10.9; const MASS = [[-3.55, -4.0], [3.86, -4.0], [3.95, 13.05], [-3.5, 13.05]]; // the rest of 14 Harrison sits on top of the apartment
const DOOR = { x0: 2.45, x1: 3.19, z: -3.93, y0: 1.0, y1: 1.79 }; // the yard door only has glass in its top half
const HOLES = [ // openings to the outside: corners in x and y, wall line, and which way is in
  { id: 'back window', x0: 1.0, x1: 1.76, y0: 0.65, y1: 2.3, z: -3.93, dir: 1 }, { id: 'yard door', x0: 2.56, x1: 3.08, y0: DOOR.y0, y1: DOOR.y1, z: DOOR.z, dir: 1 },
  { id: 'front window', x0: 1.2, x1: 1.87, y0: 0.77, y1: 2.56, z: 13.0, dir: -1 }, { id: 'front window 2', x0: 2.87, x1: 3.71, y0: 0.75, y1: 2.51, z: 13.0, dir: -1 },
];

/* The small window over the back bedroom door. The sun always comes down from the bedroom window (top at 2.3 m), so its rays can't climb through this one (2.32 m up): what gets through is the bright room's soft light. */
const OVER = { x0: 2.2, x1: 3.1, y0: 2.32, y1: 2.68, z: -0.19 };

/* ---------- Time and sun position ---------- */
const PARTS = new Intl.DateTimeFormat('en-US', { timeZone: ZONE, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' });
const wall = (ms) => { const p = Object.fromEntries(PARTS.formatToParts(ms).map((q) => [q.type, +q.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute); };
export function moment(day, min) { // day: [year, month, date] in Brooklyn, min: minutes after midnight on a Brooklyn clock
  const want = Date.UTC(day[0], day[1] - 1, day[2], 0, min); let t = want; for (let i = 0; i < 2; i++) t += want - wall(Math.floor(t / 60000) * 60000); return t;
}
export function now() { const d = new Date(wall(Date.now())); return { day: [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()], min: d.getUTCHours() * 60 + d.getUTCMinutes() }; }
export function sunAt(ms) { // altitude and compass direction in radians (NOAA's method, good to a fraction of a degree)
  const T = (ms / 86400000 + 2440587.5 - 2451545) / 36525, L = (280.46646 + T * (36000.76983 + T * 0.0003032)) % 360, A = (357.52911 + T * (35999.05029 - 0.0001537 * T)) * RAD, e = 0.016708634 - T * 0.000042037;
  const C = Math.sin(A) * (1.914602 - T * 0.004817) + Math.sin(2 * A) * 0.019993 + Math.sin(3 * A) * 0.000289, om = (125.04 - 1934.136 * T) * RAD, lam = (L + C - 0.00569 - 0.00478 * Math.sin(om)) * RAD, ob = (23.439291 - 0.0130042 * T + 0.00256 * Math.cos(om)) * RAD;
  const dec = Math.asin(Math.sin(ob) * Math.sin(lam)), y = Math.tan(ob / 2) ** 2, l = L * RAD, eq = 4 * (y * Math.sin(2 * l) - 2 * e * Math.sin(A) + 4 * e * y * Math.sin(A) * Math.cos(2 * l) - 0.5 * y * y * Math.sin(4 * l) - 1.25 * e * e * Math.sin(2 * A)) / RAD;
  const ha = ((((ms / 60000) % 1440) + eq + 4 * LON) / 4 - 180) * RAD, la = LAT * RAD;
  return { alt: Math.asin(Math.sin(la) * Math.sin(dec) + Math.cos(la) * Math.cos(dec) * Math.cos(ha)), az: Math.atan2(-Math.sin(ha), Math.tan(dec) * Math.cos(la) - Math.sin(la) * Math.cos(ha)) };
}
export const toward = ({ alt, az }, street = STREET) => [Math.cos(alt) * Math.sin(street - az), Math.sin(alt), Math.cos(alt) * Math.cos(street - az)]; // unit vector from the apartment to the sun, in the model
export function dayEnds(day) { // sunrise and sunset, minutes after midnight
  const up = (m) => sunAt(moment(day, m)).alt > -0.833 * RAD, out = []; for (const [a, b] of [[180, 720], [780, 1320]]) { let lo = a, hi = b; const s = up(lo); while (hi - lo > 1) { const m = (lo + hi) >> 1; if (up(m) === s) lo = m; else hi = m; } out.push(hi); } return out;
}

/* ---------- Light in the drawing: every material reads a small map of how much daylight reaches that spot ---------- */
const U = { uDay: { value: null }, uDayBox: { value: new THREE.Vector4(-4.2, -13.4, 8.4, 26.8) }, uDayOn: { value: 0 }, uDayOut: { value: new THREE.Vector2() }, uDayLow: { value: new THREE.Vector4() } }; // uDayOut: above this height, and past the map, it is outdoors, this bright. uDayLow: a lower floor drawn to the side [from this x on, how far, how deep it really is, sun on]
/* Shadows are worked out where things really are: a floor drawn to the side is looked up, and throws its own shadows, from its real spot. */
const REAL = (v) => `if (uDayLow.w > 0.0 && ${v}.x > uDayLow.x) ${v}.xyz += vec3(-uDayLow.y, uDayLow.z, 0.0);`;
THREE.Material.prototype.onBeforeCompile = function (s) {
  if (this.isMeshDepthMaterial) { s.uniforms.uDayLow = U.uDayLow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uDayLow;').replace('#include <project_vertex>', `#include <project_vertex>\nif (uDayLow.w > 0.0) { vec4 real = modelMatrix * vec4(transformed, 1.0); ${REAL('real')} gl_Position = projectionMatrix * viewMatrix * real; }`); return; }
  if (!s.fragmentShader.includes('#include <lights_fragment_end>')) return;
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uDayLow;').replace('#include <shadowmap_vertex>', `#ifdef USE_SHADOWMAP\n${REAL('worldPosition')}\n#endif\n#include <shadowmap_vertex>`);
  Object.assign(s.uniforms, U, L);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uDay; uniform vec4 uDayBox; uniform float uDayOn; uniform vec2 uDayOut; uniform vec4 uDayLow; uniform sampler2D uLamp; uniform vec4 uLampBox; uniform float uLampOn; uniform vec4 uFire[2]; uniform vec4 uWet[2]; uniform vec4 uWetWay[2]; uniform vec4 uWetBox[2]; uniform vec3 uWetCol[2]; uniform vec3 uWetGap[2]; uniform float uWetT;').replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
  if (uDayOn > 0.0 || uLampOn > 0.0) { vec3 dn = inverseTransformDirection(normal, viewMatrix), dp = inverseTransformDirection(-vViewPosition, viewMatrix) * length(vViewPosition) + cameraPosition;
    vec2 duv = (dp.xz + dn.xz * 0.2 + vec2(uDayLow.w > 0.0 && dp.y < -0.2 ? uDayLow.y : 0.0, 0.0) - uDayBox.xy) / uDayBox.zw; float day = texture2D(uDay, duv).r; if (uDayOut.x > 0.0 && (dp.y > uDayOut.x || duv.x < 0.0 || duv.y < 0.0 || duv.x > 1.0 || duv.y > 1.0)) day = uDayOut.y; reflectedLight.indirectDiffuse *= mix(1.0, day, uDayOn); vec4 lamp = texture2D(uLamp, (dp.xz + dn.xz * 0.2 - uLampBox.xy) / uLampBox.zw); reflectedLight.indirectDiffuse += diffuseColor.rgb * lamp.rgb * uLampOn;
    if (uLampOn > 0.0 && lamp.a > 0.0) for (int i = 0; i < 2; i++) if (uFire[i].w > 0.0) { vec3 fd = uFire[i].xyz - dp; float fr = length(fd), fa = max(0.0, 1.0 - fr * fr / 20.0); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1.0, 0.43, 0.13) * (lamp.a * uFire[i].w * fa * fa * (0.22 + 0.78 * max(0.0, dot(dn, fd / fr))) * min(1.6, 1.5 / (0.6 + fr))); }
    if (uLampOn > 0.0 && dn.y > 0.1) for (int i = 0; i < 2; i++) if (uWet[i].w > 0.0) { float drop = uWet[i].y - dp.y; if (drop < 0.12 || drop > 4.5 || dp.x < uWetBox[i].x || dp.z < uWetBox[i].y || dp.x > uWetBox[i].z || dp.z > uWetBox[i].w) continue; // ripples under a hanging tube of water (h3d-water.js)
      vec2 wd = dp.xz - uWet[i].xz, wq = vec2(wd.x * uWetWay[i].x - wd.y * uWetWay[i].y, wd.x * uWetWay[i].y + wd.y * uWetWay[i].x), wr = wq / vec2((uWetWay[i].z + 0.08 + 0.36 * drop) * clamp(sqrt(uWetGap[i].z), 0.6, 1.3), 0.1 + 0.44 * drop), wn = wq / vec2(uWetWay[i].z * (drop + 0.3) / 0.3 * uWetGap[i].z, (0.02 + abs(drop - 0.3) * 0.15 + 0.05 * drop) * uWetGap[i].y); wr *= wr; wn *= wn; float real = uWetWay[i].w, fall = 1.0 + wq.x * wq.x / ((drop + 0.3) * (drop + 0.3)); // true to life: a 4 inch tube bends its light into a long narrow band
      float we = exp(-1.2 * wr.x * wr.x - 1.5 * wr.y * wr.y) * (1.0 - real), wt = exp(-wn.x * wn.x - 1.2 * wn.y * wn.y) / (fall * fall) * real; if (we + wt < 0.01) continue;
      float wsum = 0.0; for (int m = 0; m < 2; m++) { vec2 wp = mod(wq * vec2(7.0, 8.6) / uWetGap[i].z + float(m) * vec2(2.3, 0.9), 6.2832) - 250.0, wi = wp; float wc = 1.0; for (int n = 0; n < 5; n++) { float k = uWetT * (1.0 - 3.5 / float(n + 1)); wi = wp + vec2(cos(k - wi.x) + sin(k + wi.y), sin(k - wi.y) + cos(k + wi.x)); wc += 1.0 / length(vec2(wp.x / (sin(wi.x + k) * 200.0), wp.y / (cos(wi.y + k) * 200.0))); }
      wsum += min(1.4, pow(abs(1.17 - pow(wc / 5.0, 1.4)), 8.0)); } // two lights: each throws its own lines
      reflectedLight.indirectDiffuse += diffuseColor.rgb * uWetCol[i] * (uWet[i].w * smoothstep(0.1, 0.7, dn.y) * (we * (0.12 + 2.6 * wsum) * (0.4 + uLampOn) + wt * (0.24 + 0.9 * wsum) * uLampOn)); } }`);
};
export const dayOn = (light) => { U.uDayOn.value = +!!light?.on; U.uDayLow.value.w = 0; if (light?.on) light.mine(); }; // each frame: another place's daylight may still be in there
export const plain = (fn) => { const v = U.uDayOn.value, w = L.uLampOn.value; U.uDayOn.value = L.uLampOn.value = 0; try { return fn(); } finally { U.uDayOn.value = v; L.uLampOn.value = w; } }; // for the small object pictures

/* ---------- The sun in the scene ---------- */
/* site: what h3d-sites.js says about another place. panes: its windows, as harrison3d.js has them. split / drop / down: a lower floor drawn drop metres to the side, past x = split, that is really down metres lower. floor: which floor is shown. */
export function makeSun({ scene, sun, hemi, solids, walls, ceil, swing, rooms, things, site, panes, split = Infinity, drop = 0, down = 0, floor, all: area, top = 2.85, ground }) {
  const STREET_ = site ? site.street * RAD : STREET, aim = (p) => toward(p, STREET_), LOWER = split < Infinity, low = (x) => x > split;
  const glassy = (s) => holesAt.some((w) => s.z1 - s.z0 < 0.03 && Math.abs(s.z0 - w.z) < 0.35 && s.x0 > w.x0 - 0.1 && s.x1 < w.x1 + 0.1), holesAt = site ? panes.map((q) => ({ x0: q.a, x1: q.b, z: q.z })) : []; if (site) solids = solids.filter((s) => !glassy(s)); // some windows' glass counts as a wall for the furniture
  const real = LOWER ? solids.map((s) => (low(s.x0) ? { ...s, x0: s.x0 - drop, x1: s.x1 - drop, y0: s.y0 + down, y1: s.y1 + down } : s)) : solids; // where the walls really are
  const span = (s) => { const c = s.side * s.w / 2; return [s.o.position.x + c - s.w / 2, s.o.position.x + c + s.w / 2]; }, GLASS = site?.glass || {}; // doors with glass in them, all in walls that run along x
  const holes = site ? [...panes.map((q) => ({ x0: q.a, x1: q.b, y0: q.y0, y1: q.y1, z: q.z, dir: q.n })), ...Object.entries(GLASS).map(([i, g]) => { const [a, b] = span(swing[i]), m = (a + b) / 2; return { x0: m - g.u, x1: m + g.u, y0: g.y0, y1: g.y1, z: swing[i].z0, dir: 1 }; })] : HOLES;
  const HOLE = holes.map((w) => (low(w.x0) ? { ...w, x0: w.x0 - drop, x1: w.x1 - drop, y0: w.y0 + down, y1: w.y1 + down } : w));
  const normal = { pos: sun.position.clone(), tgt: sun.target.position.clone(), col: sun.color.clone(), i: sun.intensity, hc: hemi.color.clone(), hg: hemi.groundColor.clone(), hi: hemi.intensity, bias: sun.shadow.bias, nb: sun.shadow.normalBias, cam: Object.fromEntries(['left', 'right', 'top', 'bottom', 'near', 'far'].map((k) => [k, sun.shadow.camera[k]])) };
  let on = false, casters = null, beams = null, beamsLow = null, glow = null, soft = 0, doors = [], basis = null, tex = null, bright = 1, dir = [0, 1, 0], alt = 1;
  const S = 0.2, [X0, ZZ, X1, Z1] = site ? [area[0] - 0.4, area[1] - 0.4, area[2] + 0.4, area[3] + 0.4] : [-4.2, -13.4, 4.2, 13.4], NX = Math.round((X1 - X0) / S), NZ = Math.round((Z1 - ZZ) / S), size = new THREE.Vector4(X0, ZZ, NX * S, NZ * S);

  /* What blocks the sun, for the numbers (the drawing uses the same shapes) */
  const prisms = (site ? site.prisms : [...NEAR.map(([h, p]) => ({ y0: GROUND, y1: GROUND + h, p })), { y0: 2.95, y1: ROOF, p: MASS }]).map((q) => { const xs = q.p.map((v) => v[0]), zs = q.p.map((v) => v[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2; return { ...q, cx, cz, r: Math.max(...q.p.map((v) => Math.hypot(v[0] - cx, v[1] - cz))) + 0.01 }; });
  const inside = (p, x, z) => { let c = false; for (let i = 0, k = p.length - 1; i < p.length; k = i++) { const [a, b] = p[i], [d, e] = p[k]; if ((b > z) !== (e > z) && x < ((d - a) * (z - b)) / (e - b) + a) c = !c; } return c; };
  function city(x, y, z, d) { // is a building between this point and the sky in that direction?
    const flat = Math.hypot(d[0], d[2]);
    for (const q of prisms) {
      if (y >= q.y1 && d[1] >= 0) continue; if (Math.abs((q.cx - x) * d[2] - (q.cz - z) * d[0]) > q.r * flat && !(flat < 1e-6)) continue; // over it already, or it passes by
      if (inside(q.p, x, z) && y >= q.y0 && y < q.y1) return true; const own = inside(q.p, x, z); let near = Infinity, far = -Infinity;
      for (let i = 0, k = q.p.length - 1; i < q.p.length; k = i++) { const [a, b] = q.p[k], [c, e] = q.p[i], ux = c - a, uz = e - b, den = d[0] * uz - d[2] * ux; if (Math.abs(den) < 1e-9) continue; const t = ((a - x) * uz - (b - z) * ux) / den, u = ((a - x) * d[2] - (b - z) * d[0]) / den; if (t > 1e-4 && u >= 0 && u <= 1) { near = Math.min(near, t); far = Math.max(far, t); } }
      if (far < 0) continue; if (own) near = 0; const a = y + near * d[1], b = y + far * d[1]; if (Math.min(a, b) < q.y1 && Math.max(a, b) > q.y0) return true;
    }
    return false;
  }
  const hits = (s, x, y, z, d, max) => { let a = 1e-3, b = max; for (const [p, v, lo, hi] of [[x, d[0], s.x0, s.x1], [y, d[1], s.y0, s.y1], [z, d[2], s.z0, s.z1]]) { if (Math.abs(v) < 1e-9) { if (p < lo || p > hi) return -1; continue; } const t0 = (lo - p) / v, t1 = (hi - p) / v; a = Math.max(a, Math.min(t0, t1)); b = Math.min(b, Math.max(t0, t1)); if (a > b) return -1; } return a; };
  const yardDoor = site ? [] : [{ x0: DOOR.x0, x1: DOOR.x1, z0: DOOR.z - 0.03, z1: DOOR.z + 0.03, y0: 0, y1: DOOR.y0 }, { x0: DOOR.x0, x1: DOOR.x1, z0: DOOR.z - 0.03, z1: DOOR.z + 0.03, y0: DOOR.y1, y1: 1.99 }], ajar = (i) => Math.abs(swing[i].to - swing[i].dir) > 1, panels = (site ? swing : []).map((s, i) => { const g = GLASS[i]; if (!g) { const dx = low(s.x) ? -drop : 0, dy = low(s.x) ? down : 0, cx = Math.abs(Math.cos(s.dir)) * s.w / 2 + 0.03, cz = Math.abs(Math.sin(s.dir)) * s.w / 2 + 0.03; return [i, [{ x0: s.x + dx - cx, x1: s.x + dx + cx, z0: s.z - cz, z1: s.z + cz, y0: dy, y1: s.h + dy }]]; } const [a, b] = span(s), m = (a + b) / 2, dx = low(a) ? -drop : 0, dy = low(a) ? down : 0; return [i, [[a, b, 0, g.y0], [a, b, g.y1, s.h], [a, m - g.u, g.y0, g.y1], [m + g.u, b, g.y0, g.y1]].map(([x0, x1, y0, y1]) => ({ x0: x0 + dx, x1: x1 + dx, y0: y0 + dy, y1: y1 + dy, z0: s.z0 - 0.03, z1: s.z0 + 0.03 }))]; }), shut = () => (site ? panels.flatMap(([i, l]) => (ajar(i) ? [] : l)) : ajar(0) ? [] : yardDoor);
  const wall = (x, y, z, d, max) => real.some((s) => hits(s, x, y, z, d, max) >= 0), sky = site ? (x, y, z, d) => city(x, y, z, d) || wall(x, y, z, d, 60) : city;
  const leaves = (x, y, z, d, under) => HOLE.some((w, i) => { if (low(holes[i].x0) !== under) return false; const t = (w.z - z) / d[2]; if (!(t > 0)) return false; const g = i - panes.length, s = g >= 0 && ajar(Object.keys(GLASS)[g]) ? doorway[g] : w, a = x + t * d[0], b = y + t * d[1]; return a > s.x0 - 0.02 && a < s.x1 + 0.02 && b > s.y0 - 0.02 && b < s.y1 + 0.02; });
  const doorway = site ? Object.keys(GLASS).map((i) => { const [a, b] = span(swing[i]), l = low(a); return { x0: a - (l ? drop : 0), x1: b - (l ? drop : 0), y0: l ? down : 0, y1: swing[i].h + (l ? down : 0) }; }) : [], indoors = (x, z) => !!site && site.house.some((p) => inside(p, x, z));
  function lit(x, y, z, d = dir) { if (d[1] <= 0) return false; const inn = indoors(x, z), under = low(x); if (under) { x -= drop; y += down; } if (inn && !leaves(x, y, z, d, under)) return false; // from inside, only a window or an open glass door leads out
    for (const s of real) if (hits(s, x, y, z, d, 60) >= 0) return false; for (const s of shut()) if (hits(s, x, y, z, d, 60) >= 0) return false; return !city(x, y, z, d); }

  /* Shadow-only copies: full-height walls, ceilings, doors, the floors above and the buildings around. They are never drawn, they only block the sun. */
  function build() {
    const ghost = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); casters = new THREE.Group(); const spot = LOWER ? new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }) : null; if (spot) spot.onBeforeCompile = () => {}; // these already stand where they really are
    const add = (g, to = casters) => { const m = new THREE.Mesh(g, ghost); m.castShadow = true; m.renderOrder = -1; if (spot) m.customDepthMaterial = spot; to.add(m); return m; }, sunk = (m) => { if (low((m.geometry.boundingBox || (m.geometry.computeBoundingBox(), m.geometry.boundingBox)).min.x)) m.position.set(-drop, down, 0); };
    for (const m of walls) if (!m.userData.glass) sunk(add(m.geometry)); for (const m of ceil) if (!m.userData.glass) sunk(add(m.geometry));
    for (const q of prisms) { const s = new THREE.Shape(q.p.map(([x, z]) => new THREE.Vector2(x, -z))); add(new THREE.ExtrudeGeometry(s, { depth: q.y1 - q.y0, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, q.y0, 0)); }
    doors = swing.map((s, i) => { const o = new THREE.Group(), box = (x0, x1, y0, y1) => add(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.045).translate(s.side * (x0 + x1) / 2, (y0 + y1) / 2, 0), o); const g = GLASS[i]; if (g) { const m = s.w / 2; box(0, s.w, 0, g.y0); box(0, s.w, g.y1, s.h); box(0, m - g.u, g.y0, g.y1); box(m + g.u, s.w, g.y0, g.y1); } else if (i || site) box(0, s.w, 0, s.h); else { box(0, s.w, 0, DOOR.y0); box(0, s.w, DOOR.y1, s.h); box(0, 0.11, DOOR.y0, DOOR.y1); box(s.w - 0.11, s.w, DOOR.y0, DOOR.y1); } casters.add(o); return o; });
    scene.add(casters);
    beams = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: '#ffd89a', transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); beams.renderOrder = 5; beams.frustumCulled = false; beams.raycast = () => {}; scene.add(beams); if (LOWER) { beamsLow = beams.clone(); beamsLow.geometry = new THREE.BufferGeometry(); beamsLow.raycast = () => {}; scene.add(beamsLow); }
    glow = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); glow.renderOrder = 5; glow.frustumCulled = false; glow.raycast = () => {}; scene.add(glow);
  }

  /* Daylight map: how well every spot sees each window, plus light bouncing on through the rooms */
  function daylight() {
    const outdoors = site ? (x, z) => !site.house.some((p) => inside(p, x, z)) : (x, z) => z < -4.0;
    const N = NX * NZ, open = new Uint8Array(N), out = new Uint8Array(N), px = (i) => X0 + (i + 0.5) * S, pz = (j) => ZZ + (j + 0.5) * S;
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = px(i), z = pz(j), k = j * NX + i; if (outdoors(x, z)) { out[k] = 1; continue; } open[k] = +(rooms.some((r) => x > r[0] - 0.06 && x < r[2] + 0.06 && z > r[1] - 0.06 && z < r[3] + 0.06) && !solids.some((s) => s.y0 < 1 && s.y1 > 1 && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)); }
    const thin = solids.filter((s) => s.y0 < 1 && s.y1 > 1), pass = (k, q) => { if (!open[k] || !open[q]) return 0; const a = [px(k % NX), pz(Math.floor(k / NX))], b = [px(q % NX), pz(Math.floor(q / NX))]; return +!thin.some((s) => Math.max(a[0], b[0]) > s.x0 && Math.min(a[0], b[0]) < s.x1 && Math.max(a[1], b[1]) > s.z0 && Math.min(a[1], b[1]) < s.z1); }, right = new Uint8Array(N), down = new Uint8Array(N);
    for (let k = 0; k < N - NX; k++) if (open[k]) { right[k] = pass(k, k + 1); down[k] = pass(k, k + NX); }
    const waysOut = [...Array(48)].map((_, i) => { const a = ((i % 12) + 0.5) * 30 * RAD, h = (10 + 20 * Math.floor(i / 12)) * RAD; return [Math.cos(h) * Math.sin(a), Math.sin(h), Math.cos(h) * Math.cos(a)]; });
    const list = holes.map((w, n) => {
      const f = new Float32Array(N), cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2, area = (w.x1 - w.x0) * (w.y1 - w.y0);
      for (let k = 0; k < N; k++) if (open[k]) { const x = px(k % NX), z = pz(Math.floor(k / NX)); let sum = 0; for (const u of [0.15, 0.5, 0.85]) { const dx = w.x0 + (w.x1 - w.x0) * u - x, dy = cy - 1, dz = w.z - w.dir * -0.07 - z, l = Math.hypot(dx, dy, dz), d = [dx / l, dy / l, dz / l]; if (dz * w.dir >= 0 || solids.some((s) => hits(s, x, 1, z, d, l - 0.02) >= 0)) continue; sum += (area * Math.abs(dz / l)) / (Math.PI * l * l + area) / 3; } f[k] = sum; }
      let a = f.slice(), b = new Float32Array(N); for (let n = 0; n < 90; n++) { for (let k = 0; k < N; k++) { if (!open[k]) { b[k] = 0; continue; } let s = 0, c = 0; if (right[k - 1]) { s += a[k - 1]; c++; } if (right[k]) { s += a[k + 1]; c++; } if (down[k - NX]) { s += a[k - NX]; c++; } if (down[k]) { s += a[k + NX]; c++; } b[k] = f[k] * 0.12 + 0.93 * (c ? s / c : 0); } [a, b] = [b, a]; }
      for (let k = 0; k < N; k++) a[k] = f[k] + a[k] * 0.35;
      if (w.dir > 0 && !site) for (let k = 0; k < N; k++) { const dz = pz(Math.floor(k / NX)) - OVER.z; if (!open[k] || dz < 0.05 || dz > 7.6) continue; const x = px(k % NX), l = Math.hypot(x - Math.min(OVER.x1, Math.max(OVER.x0, x)), 1.5, dz); a[k] += 0.09 * Math.sqrt(area / 1.25) / (1 + (l / 2.6) ** 2); } // soft light through the window over the door, drawn a little stronger than life so it shows
      let seen = 0, all = 0; for (const d of waysOut) { if (d[2] * w.dir >= 0) continue; const c = -d[2] * w.dir * Math.cos(Math.asin(d[1])); all += c; const v = HOLE[n]; if (!sky((v.x0 + v.x1) / 2, (v.y0 + v.y1) / 2, w.z - w.dir * 0.3, d)) seen += c; }
      return { w: HOLE[n], f: a, sky: seen / all };
    });
    const tot = waysOut.reduce((n, d) => n + d[1], 0), above = (x, y, z) => { let n = 0; for (const d of waysOut) if (!sky(x, y, z, d)) n += d[1]; return n / tot; }; let yard, spots = null; // how much sky there is outside
    if (site) { // under a roof, down in the patio or out in the open: each spot its own, every 60 cm
      const v = new Map(), at = (i, j) => { const q = i + j * NX; if (!v.has(q)) { let x = px(i), z = pz(j), y = (ground?.(x, z) || 0) + 0.25; if (low(x)) { x -= drop; y += down; } v.set(q, prisms.some((p) => y >= p.y0 && y < p.y1 && inside(p.p, x, z)) ? -1 : above(x, y, z)); } return v.get(q); };
      spots = new Float32Array(N); let sum = 0, n = 0; const holds = []; for (let k = 0; k < N; k++) if (out[k]) { const s = at(Math.min(NX - 1, Math.floor((k % NX) / 3) * 3 + 1), Math.min(NZ - 1, Math.floor(Math.floor(k / NX) / 3) * 3 + 1)); if (s < 0) holds.push(k); else { spots[k] = s; if (!low(px(k % NX))) { sum += s; n++; } } } yard = n ? sum / n : 1; for (const k of holds) spots[k] = yard;
    } else yard = above(-0.2, 0.2, -8.5);
    // cells inside walls take the value of the nearest open one, so walls and edges have no dark seams
    const from = new Int32Array(N).fill(-1); let edge = []; for (let k = 0; k < N; k++) if (open[k]) { from[k] = k; edge.push(k); } while (edge.length) { const nx = []; for (const k of edge) for (const q of [k - 1, k + 1, k - NX, k + NX]) if (q >= 0 && q < N && Math.abs((q % NX) - (k % NX)) < 2 && !out[q] && from[q] < 0) { from[q] = from[k]; nx.push(q); } edge = nx; }
    basis = { list, out, from, open, yard, spots, data: new Uint8Array(N * 4), val: new Float32Array(N) };
    tex = new THREE.DataTexture(basis.data, NX, NZ); tex.magFilter = tex.minFilter = THREE.LinearFilter;
  }
  const smooth = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const mix = (a, b, t) => new THREE.Color(a).lerp(new THREE.Color(b), t);

  function set(ms) { // move the sun
    if (!casters) { build(); daylight(); }
    const p = sunAt(ms); alt = p.alt / RAD; dir = aim(p); on = true; casters.visible = beams.visible = true;
    const v = new THREE.Vector3(...dir), c = new THREE.Vector3(0, 1, 0), day = smooth(alt, -6, 12), power = smooth(alt, -0.8, 9);
    // light and sky
    sun.intensity = 3.6 * power; sun.color.copy(mix('#ff9a4d', '#fff1d6', smooth(alt, 0, 22))); hemi.intensity = 0.55 + 1.75 * day; hemi.color.copy(mix('#7f95d6', '#eaf2ff', day)); hemi.groundColor.copy(mix('#3a4260', '#c9bfb0', day));
    // the shadow camera hugs the apartment and yard, however low the sun is
    if (alt > -0.8) {
      sun.target.position.copy(c); sun.position.copy(c).addScaledVector(v, 170); const m = new THREE.Matrix4().lookAt(sun.position, c, new THREE.Vector3(0, 1, 0)).invert(), b = new THREE.Box3(); // rotation only
      const [vx, vy, vz, wx, wy, wz] = site?.view || [-4.1, -1.1, -13.2, 4.1, 3.4, 13.3]; for (const x of [vx, wx]) for (const y of [vy, wy]) for (const z of [vz, wz]) b.expandByPoint(new THREE.Vector3(x, y, z).sub(c).applyMatrix4(m));
      const s = sun.shadow; Object.assign(s.camera, { left: b.min.x, right: b.max.x, bottom: b.min.y, top: b.max.y, near: 1, far: 172 - b.min.z }); s.camera.updateProjectionMatrix(); s.bias = -0.00012; s.normalBias = 0.025;
    }
    // how bright each spot is
    const { list, out, from, val, data } = basis, wins = list.map(({ w, sky }) => { let n = 0; for (let i = 0; i < 9; i++) if (dir[1] > 0 && dir[2] * w.dir < 0 && !city(w.x0 + ((w.x1 - w.x0) * ((i % 3) + 0.5)) / 3, w.y0 + ((w.y1 - w.y0) * (Math.floor(i / 3) + 0.5)) / 3, w.z - w.dir * 0.3, dir) && !real.some((s) => hits(s, w.x0 + ((w.x1 - w.x0) * ((i % 3) + 0.5)) / 3, w.y0 + ((w.y1 - w.y0) * (Math.floor(i / 3) + 0.5)) / 3, w.z - w.dir * 0.3, dir, 60) >= 0)) n++; const sunny = (n / 9) * power * Math.max(0, -dir[2] * w.dir); return { sunny, s: day * (0.25 + 0.75 * sky) + 2.4 * sunny }; });
    const yard = 0.35 + 0.65 * basis.yard, { spots } = basis; bright = yard;
    for (let k = 0; k < val.length; k++) { let q = 0; if (out[k]) q = spots ? 0.35 + 0.65 * spots[k] : yard; else { const j = from[k]; if (j >= 0) for (let i = 0; i < list.length; i++) q += list[i].f[j] * wins[i].s; q = 0.2 * (1 - day) + 0.27 + 0.73 * (q / (q + 0.16)); } val[k] = q; data[k * 4] = Math.min(255, q * 255); }
    tex.needsUpdate = true; soft = site ? 0 : wins.reduce((n, w, i) => n + (HOLES[i].dir > 0 ? w.sunny : 0), 0); shafts(wins, power); if (!site) spill(); follow();
    return { alt, wins };
  }
  function shafts(wins, power) { // see-through beams from each sunny window to where they land
    const main = [], under = [], away = [-dir[0], -dir[1], -dir[2]];
    HOLE.forEach((w, i) => {
      const v = low(holes[i].x0) ? under : main, y0 = v === under ? down : 0;
      if (wins[i].sunny < 0.03) return; const zi = w.z + w.dir * 0.06, cs = [[w.x0, w.y0], [w.x1, w.y0], [w.x1, w.y1], [w.x0, w.y1]].map(([x, y]) => { let t = (0.01 + y0 - y) / away[1]; for (const s of real) { const h = hits(s, x, y, zi, away, t); if (h >= 0) t = Math.min(t, h); } return [[x, y, zi], [x + away[0] * t, y + away[1] * t, zi + away[2] * t]]; });
      for (let k = 0; k < 4; k++) { const [a, b] = cs[k], [c, d] = cs[(k + 1) % 4]; v.push(...a, ...b, ...c, ...c, ...b, ...d); }
    });
    for (const [m, v] of [[beams, main], [beamsLow, under]]) if (m) { m.geometry.dispose(); m.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); m.userData.any = m.visible = v.length > 0; } beams.material.opacity = 0.11 * power;
  }
  function follow() { // doors block light where they stand now
    if (on) doors.forEach((o, i) => { o.rotation.y = swing[i].o.rotation.y; o.position.copy(swing[i].o.position); if (low(swing[i].x)) { o.position.x -= drop; o.position.y += down; } });
    for (const i of site ? Object.keys(GLASS) : [0]) swing[i].o.children[0].castShadow = !on; if (!LOWER) return;
    const f = floor(); if (on) { beams.visible = beams.userData.any && f !== 'bottom'; beamsLow.visible = beamsLow.userData.any; const aside = f !== 'top'; beamsLow.position.set(aside ? drop : 0, aside ? -down : 0, 0); }
    for (const o of things.children) if (low(o.position.x)) o.traverse((m) => { m.frustumCulled = !on; }); // drawn to the side, out of the sun's view, but it throws its shadow from its real spot
  }
  function spill() { // a faint glow fanning out from the window over the door, fading before it reaches the floor
    const v = [], c = [], n = 6, k = Math.min(1, soft * 1.6) * 0.0013 /* six sheets add up on screen, so each one stays very faint: always dimmer than the sunny bedroom */, lean = Math.max(-0.5, Math.min(0.5, -dir[0] * 0.6)); glow.geometry.dispose();
    for (let i = 0; i < n; i++) { const t = i / (n - 1), y = OVER.y0 + (OVER.y1 - OVER.y0) * t, far = 1.5 + 2.6 * t, wide = 0.25, a = [[OVER.x0, y, OVER.z + 0.06], [OVER.x1, y, OVER.z + 0.06], [Math.min(3.68, OVER.x1 + wide + lean), 0.25 + t * 0.7, OVER.z + far], [Math.max(1.17, OVER.x0 - wide + lean), 0.25 + t * 0.7, OVER.z + far]]; for (const q of [0, 1, 2, 0, 2, 3]) { v.push(...a[q]); const s = q < 2 ? k : 0; c.push(s, s * 0.82, s * 0.55); } }
    glow.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)).setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); glow.visible = k > 0.0003;
  }
  function off() {
    if (!on) return; on = false; casters.visible = beams.visible = glow.visible = false; if (beamsLow) beamsLow.visible = false; sun.position.copy(normal.pos); sun.target.position.copy(normal.tgt); sun.color.copy(normal.col); sun.intensity = normal.i; hemi.color.copy(normal.hc); hemi.groundColor.copy(normal.hg); hemi.intensity = normal.hi;
    sun.shadow.bias = normal.bias; sun.shadow.normalBias = normal.nb; Object.assign(sun.shadow.camera, normal.cam); sun.shadow.camera.updateProjectionMatrix(); follow();
  }
  /* Share of a room's floor in direct sun */
  function share(r, y, d = dir, n = 5) { if (d[1] <= 0.012) return 0; let c = 0, a = 0; const w = r[2] - r[0], l = r[3] - r[1], m = Math.max(n, Math.round((n * l) / w)); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { a++; if (lit(r[0] + (w * (i + 0.5)) / n, y, r[1] + (l * (j + 0.5)) / m, d)) c++; } return c / a; }
  const viaWindow = (d) => d[1] > 0.012 && HOLE.some((w) => d[2] * w.dir < 0 && [0.2, 0.5, 0.8].some((u) => [0.2, 0.8].some((h) => !city(w.x0 + (w.x1 - w.x0) * u, w.y0 + (w.y1 - w.y0) * h, w.z - w.dir * 0.3, d)))); // could any sun come in at all?
  /* When a room gets sun on its floor or furniture that day: [[from, to], ...] in minutes. Short gaps are bridged and slivers under 20 minutes left out. */
  function* hours(day, r, y, out_ = y < 0) { /* hands back control after every step, so the page can breathe */ const [a, b] = dayEnds(day), out = []; let cur = null; for (let m = Math.ceil(a / 10) * 10; m <= b; m += 10) { yield; const d = aim(sunAt(moment(day, m))), ok = out_ ? share(r, y + 0.03, d, 6) > 0.04 : viaWindow(d) && (share(r, 0.03, d, 8) > 0 || share(r, 0.8, d, 6) > 0); if (ok) { if (!cur && out.length && m - out[out.length - 1][1] <= 40) cur = out[out.length - 1]; if (cur) cur[1] = m; else out.push((cur = [m, m])); } else cur = null; } return out.filter((q) => q[1] - q[0] >= 20); }
  function level(r) { let s = 0, n = 0; for (let k = 0; k < NX * NZ; k++) { const x = X0 + ((k % NX) + 0.5) * S, z = ZZ + (Math.floor(k / NX) + 0.5) * S; if (basis.open[k] && x > r[0] && x < r[2] && z > r[1] && z < r[3]) { s += basis.val[k]; n++; } } return n ? s / n : 0; }
  const mine = () => { U.uDay.value = tex; U.uDayBox.value = size; U.uDayOut.value.set(site ? top + 0.25 : 0, bright); U.uDayLow.value.set(split < Infinity ? split : 1e6, drop, down, LOWER ? 1 : 0); };
  return { set, off, follow, share, hours, level, lit, mine, ajar: () => (site ? swing : [0]).map((_, i) => +ajar(i)).join(''), holes, solids: real, prisms: prisms.length, get on() { return on; }, get alt() { return alt; }, get soft() { return soft; }, get dir() { return dir; } };
}
