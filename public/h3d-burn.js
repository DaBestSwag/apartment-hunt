/* "Walk into the fire" for the 14 Harrison 3D tab: a person walks to the lit fire pit, steps in, catches fire, flails, runs out, falls and burns out.
   Only the picture moves and nothing is saved: Bring back, moving them, or a reload puts them right back where they were. */
import * as THREE from 'three';
import { limbs, bodySize, stature, INCH } from './h3d-furniture.js';
import { bend } from './h3d-smoke.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (u) => { const k = clamp(u, 0, 1); return k * k * (3 - 2 * k); }, turnTo = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export const NEAR_FIRE = 15 * 12 * INCH; // fifteen feet
const CELL = 0.2, FLAT = new Set(['lights', 'tarp', 'rug', 'roundrug', 'hammock', 'hoop', 'umbrella', 'curtains', 'blinds', 'sconce', 'globe', 'ceillight', 'pendant', 'watertube', 'rippler', 'string']);

export function makeBurns({ items, things, seen, walled, solid, floor, lit, busy, puff, torch, mat }) {
  const all = new Map(), calm = matchMedia('(prefers-reduced-motion: reduce)'), at = (id) => things.get(id).obj.position, facing = (id) => things.get(id).obj.rotation.y, flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
  /* The nearest lit fire within fifteen feet, on the same level with no wall between */
  function fireFor(id) {
    const l = items(), P = things.has(id) && at(id); let best = null; if (!P) return null;
    for (const k in l) if (l[k].s === 'firepit' && !l[k].m && things.has(k) && seen(k) && lit(k) && Math.abs(floor(k) - floor(id)) < 0.3) { const C = at(k), d = flat(P, C); if (d <= NEAR_FIRE && (!best || d < best.d) && !walled(P.x, P.z, C.x, C.z)) best = { k, d }; } return best?.k || null;
  }

  /* ---------- The way there, around the furniture ---------- */
  function inTheWay(skip) { // boxes to walk around
    const l = items(), out = []; for (const k in l) { const o = l[k]; if (skip.has(k) || o.s === 'person' || o.s === 'freddy' || FLAT.has(o.s) || !things.has(k) || !seen(k) || o.h * INCH < 0.2 || (o.y || 0) > 40) continue; const a = facing(k); out.push([at(k).x, at(k).z, Math.cos(a), Math.sin(a), (o.w * INCH) / 2, (o.d * INCH) / 2, (o.h + (o.y || 0)) * INCH]); }
    const over = (x, z, g) => out.filter(([cx, cz, c, s, w, d]) => { const dx = x - cx, dz = z - cz; return Math.abs(dx * c - dz * s) < w + g && Math.abs(dx * s + dz * c) < d + g; }), f = (x, z, g = 0.2) => solid(x, z) || over(x, z, g).length > 0;
    f.cost = (x, z) => { const l = over(x, z, 0.2); return l.length ? (l.some((q) => q[6] > 1) ? 40 : 9) : 1; }; f.top = (x, z) => over(x, z, 0.04).reduce((m, q) => Math.max(m, q[6] > 1 ? 0 : Math.min(q[6], 0.44)), 0); return f;
  }
  function route(P, C, reach, taken) { // cells spread out from the person until one is beside the fire
    const key = (i, j) => i * 1000 + j, from = new Map([[key(0, 0), null]]), best = new Map([[key(0, 0), 0]]), line = [[0, 0, 0]], // over a couch when there is no way around it
      pos = (i, j) => V(P.x + i * CELL, 0, P.z + j * CELL); let end = null;
    while (line.length && from.size < 4000) { let b = 0; for (let n = 1; n < line.length; n++) if (line[n][2] < line[b][2]) b = n; const [i, j, far] = line.splice(b, 1)[0]; if (flat(pos(i, j), C) < reach + CELL) { end = [i, j]; break; }
      for (let a = -1; a < 2; a++) for (let c = -1; c < 2; c++) { if (!a && !c) continue; const n = [i + a, j + c], k = key(...n), p = pos(...n); if (flat(p, C) > 6.5 || solid(p.x, p.z)) continue; const sum = far + Math.hypot(a, c) * (flat(p, P) > 0.75 ? taken.cost(p.x, p.z) : 1); if (from.has(k) && best.get(k) <= sum) continue; from.set(k, [i, j]); best.set(k, sum); line.push([...n, sum]); } }
    if (!end) return [V(P.x, 0, P.z)]; const l = []; for (let c = end; c; c = from.get(key(...c))) l.unshift(pos(...c));
    const clear = (a, b) => { const n = Math.ceil(flat(a, b) / 0.1); for (let i = 1; i < n; i++) { const p = a.clone().lerp(b, i / n); if ((flat(p, P) > 0.75 && taken(p.x, p.z)) || solid(p.x, p.z)) return false; } return true; }, out = [l[0]]; for (let i = 0; i < l.length - 1;) { let j = l.length - 1; while (j > i + 1 && !clear(l[i], l[j])) j--; out.push(l[j]); i = j; } return out;
  }

  /* ---------- One person ---------- */
  function start(id) {
    const k = fireFor(id); if (!k || all.has(id)) return false; const B = { id, k, t: 0, stage: 'wait', was: '', burn: 0, char: 0 }; all.set(id, B); return true;
  }
  const place = (B) => { const p = at(B.id), q = things.has(B.k) && at(B.k), o = items()[B.id]; return [p.x, p.y, p.z, facing(B.id), o.f || 0, q ? q.x : 0, q ? q.z : 0].map((v) => v.toFixed(3)).join(); };
  function halves(g) { // the legs as two, split down the middle
    const n = g.index ? g.toNonIndexed() : g, p = n.attributes.position, pick = [[], []]; for (let i = 0; i < p.count; i += 3) pick[p.getX(i) + p.getX(i + 1) + p.getX(i + 2) < 0 ? 0 : 1].push(i, i + 1, i + 2);
    return pick.map((l) => { const q = new THREE.BufferGeometry(); for (const [name, a] of Object.entries(n.attributes)) { const v = new Float32Array(l.length * a.itemSize); l.forEach((i, m) => { for (let c = 0; c < a.itemSize; c++) v[m * a.itemSize + c] = a.getComponent(i, c); }); q.setAttribute(name, new THREE.Float32BufferAttribute(v, a.itemSize)); } return q; });
  }
  function rise(B) { // swap the figure for one in pieces, standing
    const { id } = B, o = items()[id], t = things.get(id), base = t.obj.children[0], [h, d] = bodySize(0, stature(o)), up = { ...o, f: 0, y: 0, h, d }, F = limbs(up), rig = new THREE.Group(), torso = new THREE.Group(), skin = mat.clone(); skin.onBeforeCompile = mat.onBeforeCompile; skin.customProgramCacheKey = mat.customProgramCacheKey;
    const mk = (g, to) => { const m = new THREE.Mesh(g, skin); m.castShadow = m.receiveShadow = true; to.add(m); return m; }, hipY = F.hip.y * 0.98;
    const legs = halves(F.legs).map((g) => { const m = mk(g.translate(0, -hipY, 0), rig); m.position.y = hipY; return m; }); F.legs.dispose(); mk(F.torso.translate(-F.hip.x, -F.hip.y, -F.hip.z), torso); torso.position.copy(F.hip); rig.add(torso); const arms = [0, 1].map((i) => [mk(F.upper[i], rig), mk(F.fore[i], rig)]);
    const P = at(id).clone(), C = at(B.k).clone(), q = items()[B.k], R = (Math.min(q.w, q.d) * INCH) / 2, y0 = floor(id), skip = new Set([B.k]); const l = items(); for (const n in l) if (n !== id && things.has(n) && o.f && flat(at(n), P) < 1.1) skip.add(n); // what they were sitting on
    const taken = inTheWay(skip), way = route(P, C, R + 0.18, taken); let out = null; // where they run to and drop: the most open side
    for (let i = 0; i < 24; i++) { const a = (i * PI) / 12, v = V(Math.sin(a), 0, Math.cos(a)); let d = R + 0.3; for (; d < R + 3.2; d += 0.15) { const p = C.clone().addScaledVector(v, d); if (taken(p.x, p.z, 0.12)) break; } const s = d + 0.4 * v.dot(way.at(-1).clone().sub(C).setY(0).normalize()); if (!out || s > out.s) out = { s, d, v }; }
    Object.assign(B, { t: 0, stage: 'walk', key: t.key, base, F, rig, torso, legs, arms, skin, hand: F.idle.map((v) => v.clone()), turn: new THREE.Quaternion(), pos: V(P.x, 0, P.z), yaw: facing(id), y0, hop: Math.max(0, P.y - y0 + ((o.f ? o.y || 0 : 0) * INCH)), way: way.slice(1), over: taken.top, climb: 0, C, R, rim: q.h * INCH, out, S: F.S, gait: 0, fall: 0, torches: [], was: place(B), stop: C.clone().addScaledVector(out.v, clamp(out.d - 1.85, R + 0.3, R + 1.2)).setY(0) });
    base.visible = false; t.obj.add(rig); if (calm.matches) { Object.assign(B, { stage: 'fall', t: 9, pos: B.stop.clone(), yaw: Math.atan2(out.v.x, out.v.z), burn: 0, char: 1, hop: 0 }); B.fall = 1; }
  }
  function drop(B) { const t = things.get(B.id); for (const f of B.torches || []) f.free(); if (B.rig) { if (t) t.obj.remove(B.rig); if (B.base?.parent === t?.obj && t) B.base.visible = true; B.rig.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); B.skin.dispose(); } all.delete(B.id); }

  function act(B, dt, cam) {
    B.t += dt; const { F, S } = B, spin = (to, k) => { B.yaw += turnTo(to - B.yaw) * (1 - Math.exp(-dt * k)); }, go = (to, speed) => { const v = to.clone().sub(B.pos).setY(0), d = v.length(), s = Math.min(d, speed * dt); if (d > 1e-4) { B.pos.addScaledVector(v.divideScalar(d), s); spin(Math.atan2(v.x, v.z), 9); } B.gait += (s / (S * 0.42)) * PI; return d - s < 0.02; };
    const next = (n) => { B.stage = n; B.t = 0; }, wild = (a, b) => Math.sin(B.wave * a + b), world = (v) => B.rig.localToWorld(v.clone()); let swing = 0, lift = 0, lean = 0, tip = V(), hands = null, flames = 0; B.wave = (B.wave || 0) + dt; B.hop *= Math.exp(-dt * 5); B.climb += ((B.stage === 'walk' || B.stage === 'in' ? B.over(B.pos.x, B.pos.z) : 0) - B.climb) * (1 - Math.exp(-dt * 11));
    if (B.stage === 'walk') { swing = 0.4; if (!B.way.length || go(B.way[0], 1.25)) { B.way.shift(); if (!B.way.length) next('in'); } }
    else if (B.stage === 'in') { swing = 0.55; const d = flat(B.pos, B.C); lift = ease(1 - (d - B.R * 0.35) / (B.R * 0.75)) * B.rim * 0.62; if (go(B.C, 0.75) || B.t > 2.5) next('catch'); }
    else if (B.stage === 'catch') { lift = B.rim * 0.62; flames = ease(B.t / 0.9); lean = 0.12 * wild(9, 0); hands = B.t > 0.5; swing = B.t > 0.5 ? 0.35 : 0; B.gait += dt * (B.t > 0.5 ? 15 : 0); if (B.t > 0.5) B.yaw += Math.sin(B.t * 5) * dt * 3.4; if (B.t > 2.3) next('run'); }
    else if (B.stage === 'run') { flames = 1; hands = true; swing = 0.85; const d = flat(B.pos, B.C); lift = ease(1 - (d - B.R * 0.5) / (B.R * 0.6)) * B.rim * 0.62; const a = B.t * 4.6, aim = B.stop.clone().add(V(Math.cos(a), 0, Math.sin(a)).multiplyScalar(B.t > 0.5 ? 0.26 : 0)); go(aim, 1.9); if (B.t < 0.35) lift += 0.08 * Math.sin((B.t / 0.35) * PI); lean = 0.16 + 0.1 * wild(8, 1); if (B.t > 2.8) next('knees'); }
    else if (B.stage === 'knees') { flames = 1; hands = B.t < 0.7; spin(Math.atan2(B.out.v.x, B.out.v.z), 6); lean = 0.35 * ease(B.t / 0.8); swing = 0.1 * (1 - ease(B.t)); if (B.t > 0.95) next('fall'); }
    else if (B.stage === 'fall') { const u = clamp(B.t / 0.62, 0, 1); B.fall = u * u; if (u >= 1) B.fall = 1 - 0.045 * Math.abs(Math.sin((B.t - 0.62) * 9)) * Math.exp(-(B.t - 0.62) * 5); flames = 1 - ease((B.t - 2.4) / 3); lean = 0.35 * (1 - B.fall); }
    if (B.stage !== 'walk' && B.stage !== 'in') B.char = Math.max(B.char, ease((B.stage === 'catch' ? B.t : B.stage === 'run' ? 2.3 + B.t : B.stage === 'knees' ? 5.1 + B.t : 6 + B.t) / 8.5)); B.burn = flames;
    const bone = B.stage === 'knees' ? ease(B.t / 0.6) : B.stage === 'fall' ? 1 - B.fall : 0; // sinking on the way down
    const t = things.get(B.id).obj, inv = -t.rotation.y; B.rig.position.set(B.pos.x - t.position.x, 0, B.pos.z - t.position.z).applyAxisAngle(UP, inv); B.rig.position.y = B.y0 - t.position.y + Math.max(B.hop, B.climb) + lift - bone * 0.13 * S + B.fall * 0.075 * S; B.rig.rotation.set(0, 0, 0); B.rig.quaternion.setFromAxisAngle(UP, B.yaw + inv).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), B.fall * PI * 0.5));
    B.swing = (B.swing || 0) + (swing - (B.swing || 0)) * (1 - Math.exp(-dt * 9)); const s = Math.sin(B.gait) * B.swing, spread = B.fall * 0.14; B.legs[0].rotation.set(s - bone * 0.42, 0, -spread); B.legs[1].rotation.set(-s + bone * 0.3, 0, spread); B.rig.position.y += Math.abs(Math.cos(B.gait)) * B.swing * 0.03 * S;
    B.turn.setFromEuler(new THREE.Euler(lean, hands ? 0.3 * wild(6, 2) : 0, hands ? 0.12 * wild(7.3, 0.6) : 0, 'YXZ')); B.torso.quaternion.copy(B.turn);
    for (const i of [0, 1]) { const m = F.side[i], a = F.shoulder[i], to = hands ? a.clone().add(V(m * (0.13 + 0.1 * wild(11 + i, i * 2)) * S, (0.17 + 0.13 * wild(14 - i * 1.7, i * 3)) * S, (0.08 + 0.15 * wild(12.4, i * 2.4 + 1)) * S)) : B.fall > 0.1 ? a.clone().add(V(m * 0.12 * S, (i ? 0.2 : 0.02) * S, 0.07 * S)) : F.idle[i].clone().add(V(0, Math.abs(s) * 0.03 * S, (i ? 1 : -1) * s * 0.22 * S)); B.hand[i].lerp(to, 1 - Math.exp(-dt * (hands ? 24 : 9))); }
    bend(B, 0); bend(B, 1); B.skin.color.setScalar(1 - 0.91 * B.char); B.rig.updateWorldMatrix(true, true);
    if (flames > 0.01 && !B.torches.length) B.torches = [[0.1, 0.17], [0.55, 0.24], [0.8, 0.13], [0.42, 0.15]].map(([h, w]) => Object.assign(torch(), { h, w })); if (flames <= 0.01 && B.torches.length) { for (const f of B.torches) f.free(); B.torches = []; }
    B.torches.forEach((f, i) => { const k = ease(flames * 2.4 - i * 0.55), p = world(V(0, f.h * S, 0)); p.y -= 0.08 * S * (1 - B.fall); f.up.value = k; if (i !== 1) p.add(cam.position.clone().sub(p).setY(0).normalize().multiplyScalar(0.17 * S)); f.g.position.copy(p); f.g.scale.set(f.w * S * 0.95, (0.36 - 0.03 * i) * S * (1 - 0.2 * B.fall), f.w * S * 0.95); });
    B.air = (B.air || 0) + dt; const every = B.stage === 'fall' && B.t > 5 ? 0.22 : 0.09; if ((flames > 0.2 || (B.stage === 'fall' && B.t < 12)) && B.stage !== 'walk' && B.stage !== 'in' && B.air > every) { B.air = 0; puff(world(V((Math.random() - 0.5) * 0.2 * S, (0.2 + Math.random() * 0.75) * S, 0)), V((Math.random() - 0.5) * 0.15, 0.45 + Math.random() * 0.25, (Math.random() - 0.5) * 0.15), 0.07, 2.2, 0.32); }
    if (B.stage === 'fall' && B.t > 13) { B.stage = 'dead'; B.t = 0; }
  }
  /* Once a frame. True while somebody is on the way, burning or still smoking. */
  function step(dt, cam) {
    let live = false; for (const B of [...all.values()]) { const t = things.get(B.id), o = items()[B.id]; if (!t || !o || !seen(B.id) || (!B.rig && (!things.has(B.k) || !items()[B.k])) || (B.rig && (t.key !== B.key || B.base.parent !== t.obj || place(B) !== B.was))) { drop(B); live = true; continue; }
      if (!B.rig) { B.t += dt; live = true; if (busy(B.id) && B.t < 5) continue; rise(B); } if (B.stage !== 'dead') { act(B, Math.min(dt, 0.05), cam); live = true; } } return live;
  }
  return { step, start, fireFor, on: (id) => all.has(id), dead: (id) => all.get(id)?.stage === 'dead' || (all.get(id)?.stage === 'fall' && all.get(id).t > 1), back: (id) => { const B = all.get(id); if (B) drop(B); }, now: () => [...all.values()].map((B) => ({ id: B.id, stage: B.stage, t: B.t, pos: B.pos?.toArray(), burn: B.burn, char: B.char, fall: B.fall, way: B.way?.length, C: B.C?.toArray(), stop: B.stop?.toArray() })) };
}
