/* A long-arm TV wall mount (USX Mount XML035: 3.35 in from the wall folded, about 40 in pulled out, turns 90 degrees each way).
   One arm of two links on the left of a wall plate. The drawing, where the TV hangs and how far it can turn all come from armAt(), so the TV is always on the end of the arm.
   Metres, seen from above: x along the wall (right, as you face the TV), z out from the wall. The link lengths and the plate are estimates from its picture; the reach is the maker's. */
import * as THREE from 'three';

const PIVOT = { x: -0.25, z: 0.045 }, L1 = 0.33, L2 = 0.58, REACH = L1 + L2, BACK = 0.04 /* the TV's back is this far in front of the arm's end */, HALF = 0.0432 /* half as deep as the folded mount: the object's middle to the wall */, FLIP = 40, IN = 0.0254;

function elbow(x, z, side) { // where the two links meet, bent to the left (1) or right (-1); null: out of reach
  const u = x - PIVOT.x, v = z - PIVOT.z, d = Math.hypot(u, v); if (d > REACH + 1e-6 || d < L2 - L1 - 1e-6) return null;
  const a = Math.atan2(v, u) + side * Math.acos(Math.max(-1, Math.min(1, (d * d + L1 * L1 - L2 * L2) / (2 * d * L1)))); return { x: PIVOT.x + Math.cos(a) * L1, z: PIVOT.z + Math.sin(a) * L1 };
}
/* The end of the arm for one angle, at least `pull` (0 to 1) of the way out, and never with the TV in the wall or the arm in the TV. null: that TV can't turn that far. */
function solve(deg, pull, half, deep) {
  const t = (deg * Math.PI) / 180, s = Math.sin(t), c = Math.cos(t), side = deg < -FLIP ? -1 : 1, x0 = deg < 0 ? 0.33 * s : 0;
  const far = PIVOT.z + REACH, near = Math.max(PIVOT.z, half * Math.abs(s) - (BACK - deep * 0.15) * c + 0.025 + 0.04 * s * s); if (near > far) return null;
  const turn = Math.max(0, 1 - Math.abs(deg + FLIP) / 14), out = Math.max(pull, turn * turn * (3 - 2 * turn)); // to bend the other way the arm first goes all the way straight, like the real one
  const at = (z) => { const v = z - PIVOT.z, r = Math.sqrt(Math.max(0, REACH * REACH - v * v)), x = PIVOT.x + Math.max(-r, Math.min(r, x0 - PIVOT.x)), e = elbow(x, z, side); return e && e.z > 0.03 && (e.x - x) * s + (e.z - z) * c < 0.012 ? { x, z, e, deg, pull } : null; };
  const from = near + (far - near) * out; for (let z = from; z < far; z += 0.004) { const q = at(z); if (q) return q; } return at(far);
}
/* p: the mount (an: angle, ae: how far pulled out in %), w and d: the TV's size in inches. deg is the angle it really gets. */
export function armAt(p, w = 49, d = 3) {
  const half = (w * IN) / 2, pull = (p.ae || 0) / 100; let a = Math.max(-90, Math.min(90, Math.round(p.an || 0))), q = null; for (; !(q = solve(a, pull, half, d * IN)) && a; a -= Math.sign(a)); q ||= { x: 0, z: PIVOT.z, e: { x: PIVOT.x - L1, z: PIVOT.z }, deg: 0, pull };
  const t = (q.deg * Math.PI) / 180, k = BACK + d * IN * 0.35; return { ...q, tx: q.x + Math.sin(t) * k, tz: q.z + Math.cos(t) * k - HALF, gap: q.z + Math.cos(t) * BACK, wide: 2 * (Math.abs(q.x) + half * Math.cos(t)) }; // tx, tz: the TV's middle from the mount's middle; gap: from the wall to the back of the TV
}
export const smoothArm = (a, b, k) => ({ an: (a.an || 0) + ((b.an || 0) - (a.an || 0)) * k, ae: (a.ae || 0) + ((b.ae || 0) - (a.ae || 0)) * k });

export function drawArm(p, w, h, d, c, how) {
  const q = armAt(how || {}, how?.w, how?.d), dark = '#0c0d0f', steel = '#2c2e33', Z = (z) => z - HALF, m = h / 2;
  const link = (a, b, y, tall, thick, col) => { const l = Math.hypot(b.x - a.x, b.z - a.z); p.raw(new THREE.BoxGeometry(l, tall, thick).rotateY(-Math.atan2(b.z - a.z, b.x - a.x)).translate((a.x + b.x) / 2, y, Z((a.z + b.z) / 2)), col); };
  const post = (a, r, y0, y1, col) => p.raw(new THREE.CylinderGeometry(r, r, y1 - y0, 18).translate(a.x, (y0 + y1) / 2, Z(a.z)), col);
  for (const y of [0, h - 0.05]) { p.box(0, y, Z(0.011), w, 0.05, 0.022, c); for (const x of [-0.42, -0.3, 0, 0.3, 0.42]) p.box(x * w, y + 0.019, Z(0.0225), 0.034, 0.011, 0.002, dark); } // the plate: two rails with slots for the studs
  p.box(PIVOT.x, 0.05, Z(0.011), 0.075, h - 0.1, 0.022, c); p.box(w / 2 - 0.02, 0.05, Z(0.011), 0.04, h - 0.1, 0.022, c);
  const lo = m - 0.1, hi = m + 0.1; for (const y of [lo, hi]) { link(PIVOT, q.e, y, 0.05, 0.028, c); p.box(PIVOT.x, y - 0.03, Z(0.026), 0.05, 0.06, 0.03, steel); } post(PIVOT, 0.015, lo - 0.045, hi + 0.045, steel);
  post(q.e, 0.021, lo - 0.035, hi + 0.035, c); post(q.e, 0.012, hi + 0.035, hi + 0.047, steel); link(q.e, q, m, 0.075, 0.03, c); post(q, 0.018, m - 0.085, m + 0.085, steel);
  const t = (q.deg * Math.PI) / 180, head = (x, y, z, a, b, e, col) => p.raw(new THREE.BoxGeometry(a, b, e).translate(x, 0, z).rotateY(t).translate(q.x, y, Z(q.z)), col), W = Math.min(0.84, (how?.w || 49) * IN * 0.72), H = Math.min(0.5, (how?.h || 28) * IN * 0.72);
  head(0, m, 0.019, 0.12, 0.2, 0.016, c); for (const s of [-1, 1]) { head(0, m + s * 0.075, 0.026, W, 0.03, 0.014, c); head(s * (W / 2 - 0.01), m, 0.026, 0.02, 0.18, 0.012, c); head(s * W * 0.36, m, 0.0345, 0.034, H, 0.0105, steel); for (let i = -3; i < 4; i++) head(s * W * 0.36, m + i * H * 0.13, BACK, 0.009, 0.014, 0.0012, dark); }
}
