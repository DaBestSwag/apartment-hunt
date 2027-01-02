/* Floor space in square feet, inside the walls: rooms, halls and closets. "Total" adds the outdoor space that goes with the apartment, shared yards too. */
import { planArea } from './floorplan.js';

/* Measured: worked out from the rooms of the 3D model (debug.area() in harrison3d.js gives the live numbers; keep these the same), or from the sizes printed on the listing's plan. ~: an estimate. */
const KNOWN = {
  2105345224: { in: 480, out: 719 }, // 14 Harrison
  2079440126: { in: 857, out: 876, roughOut: true }, // 22 Starr: how far its deck goes on is a guess
  467149310: { in: 965, out: 337 }, // 248 Menahan
  467292612: { in: 590, out: 687, rough: true }, // 253 Stockholm
  466996788: { in: 617, out: 0 }, // 107 Weirfield, printed on its plan
};
export const measured = (zpid) => !!KNOWN[zpid];
export function areaOf(zpid, plan) {
  if (KNOWN[zpid]) return KNOWN[zpid];
  const a = plan && planArea(plan); return a?.in ? { ...a, rough: true } : null;
}
const say = (n, rough) => (rough ? '~' + (Math.round(n / 10) * 10).toLocaleString('en-US') : Math.round(n).toLocaleString('en-US'));
/* ["1,209 sq ft total", "490 sq ft indoor"], or one line when there is nothing outside */
export function areaText(a) {
  if (!a) return []; const inside = say(a.in, a.rough); if (!a.out) return [`${inside} sq ft, all indoor`];
  return [`${say(a.in + a.out, a.rough || a.roughOut)} sq ft total`, `${inside} sq ft indoor`];
}
