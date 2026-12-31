/* People next to a bong, pipe or joint smoke it, and so does anyone (gremlins and teddy bears too) given one of their own to hold (`jo`), for the 14 Harrison 3D tab.
   Only the picture moves: nothing here is saved, and the objects stay where they were put. While someone holds an object, its own mesh is drawn in their hand, so clicking it still picks it. */
import { seesAll } from './h3d-batch.js';
import * as THREE from 'three';
import { limbs, buildShape, coneAt, JOINT, BEASTS } from './h3d-furniture.js';

const INCH = 0.0254, REACH = 1.15, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), UP = V(0, 1, 0), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (u) => u * u * (3 - 2 * u);
export const SMOKES = new Set(['bong', 'weedpipe', 'joint', 'joints']);

/* How each one is held, in its own space (metres; w, h, d its size): m the end that goes to the mouth, g where the hand is, tip where it burns, mouth/hold/ash the way it is turned then. */
const HELD = {
  bong: (w, h, d) => { const R = Math.min(w, d) * 0.42; return { m: V(0, h, -R * 0.3), g: V(0, h * 0.62, 0), tip: V(0, h * 0.62, d * 0.4), foot: V(0, R, 0), wide: R, mouth: Q(-0.42), hold: Q(-0.1), fire: true }; },
  weedpipe: (w, h) => ({ m: V(-w / 2, h * 0.42, 0), g: V(w * 0.02, h * 0.1, 0), off: 0.036, tip: V(w * 0.34, h, 0), mouth: Q(0.1, -Math.PI / 2), hold: Q(0.1, -Math.PI / 2 + 0.5), ash: Q(0, -Math.PI / 2, 2.6), fire: true }),
  joint: (w, h) => ({ m: V(-w / 2, h / 2, 0), g: V(-w * 0.3, h * 0.2, 0), off: 0.05, tip: V(w / 2, h / 2, 0), mouth: Q(0, -Math.PI / 2, -0.12), hold: Q(0, -Math.PI / 2 + 0.75, 0.95), ash: Q(0, -Math.PI / 2, -0.95), ember: true }),
};
/* What someone can be given to hold (jo = its number), with its size in a person's hand and its colour unless another one is picked (jc). */
export const OWN = [null, { s: 'joint', n: 'Joint', w: 6.4, h: 0.95, d: 0.95, c: JOINT }, { s: 'bong', n: 'Bong', w: 6, h: 14, d: 8, c: '#8fd0c8' }, { s: 'weedpipe', n: 'Pipe', w: 4.5, h: 1.8, d: 1.6, c: '#3f7fb8' }];
export const holds = (o) => !o.m && (o.s === 'person' || o.s === 'freddy' || BEASTS.has(o.s)); // has hands
const ONE = OWN[1], STUB = 0.42;

/* How an arm bends, for anyone whose figure is in pieces (S: F the pieces, turn of the torso, where the hands go, the arm meshes). */
const via = (v, S) => v.clone().sub(S.F.hip).applyQuaternion(S.turn).add(S.F.hip);
const yaw = (S) => { const f = V(0, 0, 1).applyQuaternion(S.turn); return Q(0, Math.atan2(f.x, f.z)); };
const near = V(), clear = (S, p, r) => { // moves p out of the legs of someone sitting or lying down
  for (const [a, b, R] of S.F.lap || []) { const d = b.clone().sub(a); near.copy(a).addScaledVector(d, clamp(p.clone().sub(a).dot(d) / d.lengthSq(), 0, 1)); const v = p.clone().sub(near); v.y = Math.max(v.y, 0.01); const l = v.length(); if (l < R + r) p.addScaledVector(v, (R + r - l) / l); } return p;
};
export function bend(S, i) { // shoulder, elbow, hand
  const { F } = S, a = via(F.shoulder[i], S), v = S.hand[i].clone().sub(a), give = F.toy ? clamp(v.length() / ((F.L1 + F.L2) * 0.98), 1, 1.6) : 1, L1 = F.L1 * give, L2 = F.L2 * give, // short arms stretch: they are soft
    l = clamp(v.length(), 0.2 * (L1 + L2), (L1 + L2) * 0.998); v.normalize(); const pole = (S.elbow ? V(F.side[i] * 0.22, -0.25, -1) : V(F.side[i] * 0.75, -1, -0.35)).applyQuaternion(F.back ? S.turn.clone().multiply(Q(F.back)) : yaw(S)); pole.addScaledVector(v, -pole.dot(v)).normalize();
  const x = (l * l + L1 * L1 - L2 * L2) / (2 * l), e = a.clone().addScaledVector(v, x).addScaledVector(pole, Math.sqrt(Math.max(0, L1 * L1 - x * x))), end = a.clone().addScaledVector(v, l), [u, f] = S.arms[i]; if (F.lap?.length) { clear(S, e, F.thick * 0.8); const m = e.clone().add(end).multiplyScalar(0.5); e.add(clear(S, m.clone(), F.thick * 0.7).sub(m).multiplyScalar(2)); } u.position.copy(a); u.quaternion.setFromUnitVectors(UP, e.clone().sub(a).normalize()); f.position.copy(e); f.quaternion.setFromUnitVectors(UP, end.clone().sub(e).normalize()); u.scale.y = F.lap?.length ? e.distanceTo(a) / L1 : give; f.scale.y = F.lap?.length ? end.distanceTo(e) / L2 : give; return end;
}
export { via, clear };

/* Looking for something to do means going through every object, so nobody does it for every picture: once something changed everybody looks again, spread over a third of a second, and otherwise only now and then.
   changes: a number that goes up whenever something was changed. owed: somebody still has to look, so keep drawing. */
export function takeTurns(changes) {
  const l = new Map(); let late = false;
  return { due(id, now) { const q = l.get(id), n = changes(); if (q && now < (q.n === n ? q.idle : q.soon)) { if (q.n !== n) late = true; return false; } l.set(id, { n, soon: now + 0.12 + Math.random() * 0.2, idle: now + 1 + Math.random() * 0.8 }); return true; }, forget: (id) => l.delete(id), owed() { const was = late; late = false; return was; } };
}

export function makeSmokers({ scene, items, things, seen, blocked, still, floor, mat, phone, changes = () => 0, away = () => false, free = () => true }) {
  const turns = takeTurns(changes), all = new Map(), taken = new Map(), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(), flameMat = new THREE.MeshBasicMaterial({ color: '#ffb03a' }), emberMat = new THREE.MeshBasicMaterial({ color: '#ff5a1c' }), dot = new THREE.IcosahedronGeometry(1, 1), kit = {};

  /* ---------- Smoke: one cloud of soft puffs for everybody ---------- */
  const N = phone ? 150 : 260, pos = new Float32Array(N * 3), look = new Float32Array(N * 3), puffs = Array.from({ length: N }, () => ({ t: 9, life: 1 })), cloud = new THREE.BufferGeometry(); let next = 0, air = 0;
  cloud.setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('look', new THREE.BufferAttribute(look, 3)); const view = { value: 600 }, tone = { value: 1 };
  const smoke = new THREE.Points(cloud, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { view, tone }, vertexShader: 'attribute vec3 look; varying float a; varying float ash; uniform float view; void main() { a = look.y; ash = look.z; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_PointSize = look.y > 0.0 ? clamp(look.x * view / -p.z, look.z > 0.5 ? 3.0 : 0.0, 400.0) : 0.0; gl_Position = projectionMatrix * p; }', fragmentShader: 'varying float a; varying float ash; uniform float tone; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; float k = 1.0 - smoothstep(ash > 0.5 ? 0.6 : 0.0, 1.0, r); if (a <= 0.0 || k <= 0.0) discard; gl_FragColor = vec4((ash > 0.5 ? vec3(0.74, 0.73, 0.71) : vec3(0.86, 0.88, 0.9)) * tone, k * a); }' }));
  smoke.frustumCulled = false; smoke.raycast = () => {}; smoke.visible = false; smoke.renderOrder = 6; scene.add(smoke); const butts = []; // smoked ends that were let go
  const puff = (at, dir, size, life, thick) => { Object.assign(puffs[next], { t: 0, life, size, thick, p: at.clone(), v: dir.clone(), floor: null }); next = (next + 1) % N; };
  const ray = seesAll(new THREE.Raycaster()), DOWN = V(0, -1, 0);
  const under = (id, at) => { // what ash dropped here lands on: a table, a couch, or the floor
    ray.set(at, DOWN); let y = floor(id); for (const [k, t] of things) { const o = items()[k]; if (k === id || !o || !seen(k) || Math.hypot(t.obj.position.x - at.x, t.obj.position.z - at.z) > (o.w + o.d) * INCH) continue; const hit = ray.intersectObject(t.obj, true)[0]; if (hit) y = Math.max(y, hit.point.y); } return y;
  };
  const flake = (at, floor) => { Object.assign(puffs[next], { t: 0, life: 9 + Math.random() * 5, size: 0.012 + Math.random() * 0.014, thick: 1, p: at.clone(), v: V((Math.random() - 0.5) * 0.12, -0.1, (Math.random() - 0.5) * 0.12), floor: floor + 0.006 }); next = (next + 1) % N; };
  function drift(dt) {
    air = 0; puffs.forEach((f, i) => {
      if (f.t >= f.life) { look[i * 3 + 1] = 0; return; } f.t += dt; air++;
      if (f.floor != null) { if (f.p.y > f.floor) { f.v.y -= dt * 3.2; f.p.addScaledVector(f.v, dt); f.p.y = Math.max(f.floor, f.p.y); } f.p.toArray(pos, i * 3); look[i * 3] = f.size; look[i * 3 + 1] = f.thick * Math.min(1, (f.life - f.t) / 2); look[i * 3 + 2] = 1; return; }
      f.v.multiplyScalar(Math.exp(-dt * 1.5)); f.v.y += dt * 0.07; f.p.addScaledVector(f.v, dt); const u = clamp(f.t / f.life, 0, 1); f.p.toArray(pos, i * 3); look[i * 3] = f.size * (1 + u * 4); look[i * 3 + 1] = f.thick * Math.min(1, u * 8) * (1 - u) ** 1.4; look[i * 3 + 2] = 0;
    });
    smoke.visible = air > 0; cloud.attributes.position.needsUpdate = cloud.attributes.look.needsUpdate = true;
  }

  /* ---------- Passing it around: people next to each other share what one of them was given ---------- */
  const lent = new Map(), had = new Map(), NEXT = 1.35; let clock = 0; // whose it is -> who has it now; when each last had it
  const ownerOf = (id) => { for (const [k, to] of lent) if (to === id) return k; return items()[id]?.jo ? id : null; }, ownOf = (id) => (lent.has(id) ? 0 : items()[ownerOf(id)]?.jo || 0);
  const upright = (o) => !!o && !o.m && (o.s === 'person' || o.s === 'freddy') && (!o.f || o.f === 1 || o.f === 3);
  const beside = (a, b, far) => { const A = things.get(a)?.obj, B = things.get(b)?.obj; if (!A || !B || !seen(a) || !seen(b) || still(a) || still(b)) return false; const p = A.position, q = B.position; return Math.hypot(p.x - q.x, p.z - q.z) < far && Math.abs(p.y - q.y) < 0.75 && !blocked(p.x, p.z, q.x, q.z); };
  const faces = (a, b) => { const A = things.get(a).obj, v = things.get(b).obj.position.clone().sub(A.position).applyQuaternion(A.quaternion.clone().invert()); return Math.abs(Math.atan2(v.x, v.z)) < 2; }; // not behind their back
  function partner(S) { // whoever has waited longest
    const l = items(); if (!upright(l[S.id])) return null; let best = null; for (const id in l) { if (id === S.id || !upright(l[id]) || (l[id].jo && id !== S.owner) || all.has(id) || [...lent.values()].includes(id) || away(id) || !beside(S.id, id, NEXT) || !faces(S.id, id) || !faces(id, S.id)) continue; const t = had.get(id) ?? -1, d = things.get(id).obj.position.distanceTo(things.get(S.id).obj.position); if (!best || t < best.t || (t === best.t && d < best.d)) best = { id, t, d }; } return best?.id || null;
  }
  const chest = (S) => { const P = things.get(S.id).obj; return S.F.hip.clone().add(V(0, 0.24 * S.F.S, 0.16 * S.F.S)).applyQuaternion(P.quaternion).add(P.position); }, toLocal = (S, v) => { const P = things.get(S.id).obj; return v.clone().sub(P.position).applyQuaternion(P.quaternion.clone().invert()); };
  const meet = (S, k) => { const T = all.get(S.with); if (!T) return S.hand[S.main].clone(); const a = chest(S), b = chest(T), v = b.clone().sub(a).setY(0).normalize(); return toLocal(S, a.lerp(b, 0.5).addScaledVector(v, k)); }; // halfway between the two
  function offer(S, id) {
    const T = start(id, null, S); T.with = S.id; S.with = id; T.plan = [{ n: 'take', ms: 950, reach: () => meet(T, -0.05) }, { n: 'taking', ms: 3000, now: true, reach: () => meet(T, 0.01) }, { n: 'back', ms: 500, last: true }]; T.step = null; const x = () => at(S, S.H.g, S.H.hold, meet(S, 0.02).add(V(0, (S.H.off || 0) * S.F.hand, 0)));
    S.plan = [{ n: 'offer', ms: 950, x }, { n: 'offering', ms: 2600, x, now: true }];
  }
  function handOver(S, T) { // from S to T, without it jumping
    const A = things.get(S.id).obj.quaternion, B = things.get(T.id).obj.quaternion.clone().invert(), w = S.held.p.clone().applyQuaternion(A).add(things.get(S.id).obj.position), k = T.id === S.owner; if (k) lent.delete(S.owner); else lent.set(S.owner, T.id); had.set(S.id, clock); had.set(T.id, clock + 1e-3);
    Object.assign(T, { taking: null, with: null, left: S.left, size: 1, hit: S.hit, held: { p: toLocal(T, w), q: B.multiply(A.clone().multiply(S.held.q)) } }); round(T); T.plan.unshift({ n: 'lower', ms: 900, x: toHold });
    if (S.single) { S.rig.remove(S.single); S.single.geometry.dispose(); S.single = null; } Object.assign(S, { held: null, cut: '', with: null, hit: 0, ending: true, plan: [] }); begin(S, { n: 'back', ms: 650, last: true });
  }
  function share() {
    const l = items(); for (const [k, to] of [...lent]) if (!l[k]?.jo || !upright(l[to]) || l[to].jo || away(to) || !upright(l[k]) || !beside(k, to, NEXT + 0.3) && !beside(to, k, NEXT + 0.3)) lent.delete(k);
    for (const S of [...all.values()]) { if (S.taking) { const T = all.get(S.taking); if (!S.ending && (!T || T.ending || T.with !== S.id || still(S.id))) stop(S); continue; } if (!S.with || S.ending) continue; const T = all.get(S.with); if (!T || T.taking !== S.id || T.ending) { S.with = null; if (/^offer/.test(S.step?.n)) { S.plan = []; round(S); } } else if (S.step?.n === 'offering' && T.step?.n === 'taking' && S.held) handOver(S, T); }
  }

  /* ---------- One smoker ---------- */
  const lighter = () => (kit.lighter ||= (() => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.021, 0.055, 0.012), new THREE.MeshLambertMaterial({ color: '#e2572b' })), b = new THREE.Mesh(new THREE.BoxGeometry(0.019, 0.014, 0.011).translate(0, 0.034, 0), new THREE.MeshLambertMaterial({ color: '#b9bec4' })); g.add(a, b); return g; })()).clone();
  const speck = (material) => { const m = new THREE.Mesh(dot, material); m.raycast = () => {}; m.scale.setScalar(1e-4); return m; };
  function start(id, item, from) { // from: somebody handing it over
    const o = items()[id], t = things.get(id), base = t.obj.children[0], F = limbs(o), own = item ? 0 : from ? from.own : ownOf(id), rig = new THREE.Group(), torso = new THREE.Group(), mk = (g, to) => { const m = new THREE.Mesh(g, base.material); m.castShadow = m.receiveShadow = true; to.add(m); return m; };
    mk(F.legs, rig); mk(F.torso.translate(-F.hip.x, -F.hip.y, -F.hip.z), torso); torso.position.copy(F.hip); rig.add(torso); const arms = [0, 1].map((i) => [mk(F.upper[i], rig), mk(F.fore[i], rig)]), S = { id, item, own, owner: from ? from.owner : ownerOf(id), taking: from ? from.id : null, with: null, left: 1, col: '', cut: '', size: own ? 0 : 1, over: 0, o, key: t.key, base, rig, torso, F, arms, hand: F.idle.map((v) => v.clone()), turn: new THREE.Quaternion(), sit: 0, held: null, flame: speck(flameMat), ember: speck(emberMat), fire: lighter(), step: null, plan: [], hit: 0, t: 0, puffT: 0 };
    rig.add(S.flame, S.ember, S.fire); S.fire.traverse((m) => { m.raycast = () => {}; }); S.fire.visible = false; base.visible = false; t.obj.add(rig); all.set(id, S); if (!own) taken.set(item, id); round(S); if (own && !from) S.held = at(S, S.H.g, S.H.hold, S.hand[1].clone()); return S;
  }
  function drop(S) { // back to the plain figure, everything where it was put
    const t = things.get(S.id); if (t) { t.obj.remove(S.rig); if (S.base.parent === t.obj) S.base.visible = true; } S.rig.traverse((m) => { if (m.isMesh && m.geometry !== dot && !S.fire.children.includes(m)) m.geometry.dispose(); }); home(S.item); all.delete(S.id); if (taken.get(S.item) === S.id) taken.delete(S.item);
  }
  /* The little piece in the hand (their own, or one off a tray). A joint gets shorter as it burns: the mouth end stays where it is. */
  const inHand = (S) => S.own || items()[S.item]?.s === 'joints', dims = (S) => { const o = OWN[S.own || 1], k = S.F.toy ? S.F.toy * (o.s === 'bong' ? 0.55 : 0.9) : 1; return [o.w * k, o.h * k, o.d * k]; };
  function piece(S) {
    const o = OWN[S.own || 1], [w, h, d] = dims(S), c = (S.own ? items()[S.owner]?.jc : items()[S.item]?.c) || o.c, left = o.s === 'joint' ? Math.ceil(S.left * 30) / 30 : 1, cut = [S.own, c, left].join(); if (S.single && S.cut === cut) return S.single;
    const hh = o.s === 'joint' ? h * coneAt(left) : h, g = buildShape(o.s, w * left, hh, o.s === 'joint' ? hh : d, c, left < 1 ? left : 0).translate((-(w - w * left) / 2) * INCH, ((h - hh) / 2) * INCH, 0); S.cut = cut;
    if (S.single) { S.single.geometry.dispose(); S.single.geometry = g; } else { S.single = new THREE.Mesh(g, mat); S.single.raycast = () => {}; S.rig.add(S.single); } if (o.s === 'joint') S.H.tip.x = (left - 0.5) * w * INCH; return S.single;
  }
  function letGo(S) { // the end of a joint: it drops into the ashtray, or to the ground
    const m = S.single; if (!m || !S.held) return; const P = things.get(S.id).obj, tray = S.tray && things.get(S.tray)?.obj.position, mid = m.geometry.computeBoundingBox() || m.geometry.boundingBox.getCenter(V()); m.geometry.translate(-mid.x, 0, -mid.z); const p = V(mid.x, 0, mid.z).multiplyScalar(m.scale.x).applyQuaternion(S.held.q).add(S.held.p).applyQuaternion(P.quaternion).add(P.position), to = tray ? V(tray.x, p.y, tray.z) : p.clone(), y = under(S.id, to) + 0.003; m.position.copy(p); m.quaternion.copy(P.quaternion).multiply(S.held.q); scene.add(m); butts.push({ m, to, v: 0, y, t: 0, k: m.scale.x, flat: new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.random() * 6, 0)) });
    S.single = null; S.cut = ''; S.held = null; S.left = 1; S.lit = false; S.hit = 0; S.size = 0;
  }
  function fall(dt) { for (let i = butts.length; i--;) { const b = butts[i]; b.t += dt; const g = 1 - Math.exp(-dt * 12); b.m.position.x += (b.to.x - b.m.position.x) * g; b.m.position.z += (b.to.z - b.m.position.z) * g; if (b.m.position.y > b.y) { b.v += dt * 6; b.m.position.y = Math.max(b.y, b.m.position.y - b.v * dt); } b.m.quaternion.slerp(b.flat, 1 - Math.exp(-dt * 9)); b.m.scale.setScalar(b.k * clamp((7 - b.t) / 0.5, 1e-3, 1)); if (b.t > 7) { scene.remove(b.m); b.m.geometry.dispose(); butts.splice(i, 1); } } return butts.length > 0; }
  const home = (id) => { const m = things.get(id)?.obj.children[0]; if (m) { m.position.set(0, 0, 0); m.quaternion.identity(); } };
  const kindOf = (o) => (o.s === 'joints' ? 'joint' : o.s);
  function local(S, id) { // where an object rests, as the smoker sees it
    const a = things.get(S.id).obj, b = things.get(id).obj, o = items()[id], p = b.position.clone(), q = b.quaternion.clone(), back = a.quaternion.clone().invert(); if (o.s === 'joints') p.add(V(0, o.h * INCH * 0.6, 0));
    return { p: p.sub(a.position).applyQuaternion(back), q: back.multiply(q) };
  }
  const grip = (S, x, over = S.over) => S.H.g.clone().applyQuaternion(x.q).add(x.p).add(V(0, -1, 0).applyQuaternion(x.q).lerp(UP, over).multiplyScalar((S.H.off || 0) * S.F.hand)); // held from below, picked up from above
  const at = (S, point, q, spot) => { const r = yaw(S).multiply(q); return { q: r, p: spot.clone().sub(point.clone().applyQuaternion(r)) }; }; // turned like q, with `point` of it at `spot`
  const toMouth = (S) => at(S, S.H.m, S.H.mouth, via(S.F.mouth, S)), toHold = (S) => at(S, S.H.g, S.H.hold, via(S.F.mouth.clone().add(V(S.F.side[S.main] * 0.1 * S.F.S, (S.H.ember ? -0.16 : -0.2) * S.F.S, 0.13 * S.F.S).applyQuaternion(Q(S.F.back || 0))), S));
  function trayFor(S) { let best = null, far = S.F.toy ? (S.F.L1 + S.F.L2) * 3.3 : REACH + 0.1; const all = items(); for (const id in all) if (all[id].s === 'ashtray' && !all[id].m && seen(id) && things.has(id)) { const p = local(S, id).p, l = S.F.toy ? p.distanceTo(S.F.shoulder[S.F.main]) : Math.hypot(p.x, p.z); if (l < far) { far = l; best = id; } } return best; }
  const ashAt = (S, y) => (S.tray && things.has(S.tray) && items()[S.tray] ? local(S, S.tray).p.add(V(0, items()[S.tray].h * INCH + y, 0)) : S.F.shoulder[S.main].clone().add(V(S.F.side[S.main] * 0.13 * S.F.S, y - 0.2 * S.F.S, 0.17 * S.F.S))), overTray = (S, y) => at(S, S.H.tip, S.H.ash, ashAt(S, 0.012 + y)); // no ashtray near: out to the side, over the ground

  /* What happens next: a list of steps, each easing from wherever things are to its own goal. x: where the held thing goes; h: where the free hand goes. */
  function round(S) {
    const o = S.own ? OWN[S.own] : items()[S.item], k = kindOf(o); if (!S.own) S.left = 1; S.H = HELD[k](...(inHand(S) ? dims(S) : [o.w, o.h, o.d]).map((v) => v * INCH)); if (k === 'joint' && inHand(S)) { S.cut = ''; } S.tray = trayFor(S); S.hits = 2 + Math.floor(Math.random() * 2); S.main = S.own ? S.F.main : local(S, S.item).p.x < 0 ? 0 : 1; const l = S.own ? (S.left < STUB + 0.02 ? afresh(S) : []) : [{ n: 'reach', ms: 750, reach: () => grip(S, local(S, S.item), 1) }];
    for (let i = 0; i < S.hits; i++) {
      const lit = S.H.fire || (!i && !S.lit); l.push({ n: 'lift', ms: 950, x: toMouth, other: lit, first: !i && !S.own }, { n: 'inhale', ms: 1500, x: toMouth, other: lit, burn: true }, { n: 'lower', ms: 700, x: toHold }, { n: 'exhale', ms: 1500, x: toHold, out: true });
      if (S.H.ash && (i === 1 || (S.hits < 3 && i === S.hits - 1))) l.push({ n: 'ash', ms: 750, x: (q) => overTray(q, 0.03) }, { n: 'tap', ms: 900, x: (q) => overTray(q, 0.006 + 0.024 * Math.abs(Math.cos(q.t * Math.PI * 3))), now: true }, { n: 'lower', ms: 700, x: toHold }); l.push({ n: 'rest', ms: 500 + Math.random() * 900, x: toHold });
    }
    if (S.own) { S.lit = true; l.push({ n: 'rest', ms: 1500 + Math.random() * 2500, x: toHold }); S.plan = l; S.step = null; return; }
    l.push({ n: 'putdown', ms: 900, x: (q) => local(q, q.item), arc: 0.05 });
    if (S.tray && !S.H.ash) l.push({ n: 'bowl', ms: 700, reach: () => S.H.tip.clone().applyQuaternion(local(S, S.item).q).add(local(S, S.item).p).add(V(0, 0.03, 0)) }, { n: 'ash', ms: 800, reach: () => ashAt(S, 0.075) }, { n: 'tap', ms: 900, now: true, reach: () => ashAt(S, 0.045 + 0.03 * Math.abs(Math.cos(S.t * Math.PI * 3))) }); // a bong can't tip out, so its bowl gets emptied by hand
    l.push({ n: 'back', ms: 750 }, { n: 'wait', ms: 1600 + Math.random() * 2600, free: true }); S.plan = l; S.step = null;
  }
  function afresh(S) { // smoked down to the tip: get rid of it and take a new one out of the pocket
    const p = pocket(S), dig = (q) => p.clone().add(V(0, 0.012 * Math.sin(q.t * Math.PI * 5) * S.F.S, 0)); return [{ n: 'ash', ms: 750, x: (q) => overTray(q, 0.03) }, { n: 'toss', ms: 350, x: (q) => overTray(q, 0.012) }, { n: 'between', ms: 5400 }, { n: 'pocket', ms: 850, reach: () => p }, { n: 'dig', ms: 900, now: true, reach: () => dig(S) }, { n: 'draw', ms: 950, x: toHold }];
  }
  const pocket = (S) => { const p = S.F.pocket.clone(); p.x = Math.abs(p.x) * S.F.side[S.main]; return p; };
  function begin(S, step) { S.step = step; S.t = 0; S.from = { hand: S.hand.map((v) => v.clone()), x: S.held && { p: S.held.p.clone(), q: S.held.q.clone() } }; if (step.x && !S.from.x) S.from.x = S.own ? at(S, S.H.g, S.H.hold, S.hand[S.main].clone().add(V(0, (S.H.off || 0) * S.F.hand, 0))) : local(S, S.item); if (step.free) { if (taken.get(S.item) === S.id) taken.delete(S.item); } }
  function stop(S) { S.ending = true; S.plan = []; S.sitTo = 0; begin(S, S.own && S.held ? { n: 'back', ms: 320, x: (q) => at(q, q.H.g, q.H.hold, via(q.F.idle[q.main], q)), last: true, gone: true } : S.held ? { n: 'putdown', ms: 320, x: (q) => local(q, q.item), last: true } : { n: 'back', ms: 320, last: true }); }

  function act(S, dt) {
    const { F } = S, P = things.get(S.id).obj; if (!S.step || S.t >= 1) { if (S.step?.last) { drop(S); return; } if (S.step?.n === 'putdown') { S.held = null; home(S.item); if (S.single) S.single.visible = false; } if (S.step?.n === 'toss') letGo(S); if (!S.plan.length) { const id = !S.own && pick(S.id); if (S.own) { const p = S.tried || S.left < STUB + 0.02 ? null : partner(S); if (!p) { S.tried = 0; round(S); } else if (free(p)) { S.tried = 1; offer(S, p); } else { S.asks = (S.asks || 0) + 1; if (S.asks > 3) { S.asks = 0; S.tried = 1; } S.plan = [{ n: 'rest', ms: 700, x: toHold }]; } } else if (id) { S.item = id; taken.set(id, S.id); round(S); } else if (pick(S.id, true)) S.plan = [{ n: 'wait', ms: 1200, free: true }]; /* somebody else has it: wait for a turn */ else { stop(S); return; } } begin(S, S.plan.shift()); }
    const s = S.step; S.t = Math.min(1, S.t + (dt * 1000) / s.ms); const u = s.now ? 1 : ease(S.t), main = S.main, off = 1 - main;
    // lean and turn toward what they reach for; sit up if they were lying down
    const goal = s.reach ? s.reach() : s.x && s.n !== 'lift' && s.n !== 'inhale' && !(F.sit && /lower|exhale|rest|draw/.test(s.n)) ? grip(S, s.x(S)) : null, sh = F.sit ? via(F.shoulder[main], { F, turn: Q(S.sit) }) : F.shoulder[main]; let lean = 0, tw = 0, dir = 0; if (goal && !s.last) { const v = goal.clone().sub(sh), side = Math.hypot(goal.x - F.hip.x, goal.z - F.hip.z); dir = Math.atan2(goal.x - F.hip.x, goal.z - F.hip.z); lean = F.toy ? clamp((v.length() - (F.L1 + F.L2) * 1.45) / (0.3 * F.S), 0, 0.55) : clamp((v.length() - (F.L1 + F.L2) * 0.94) / (0.26 * F.S), 0, 0.85); tw = side < 0.12 ? 0 : clamp(dir, -1.1, 1.1) * clamp((Math.abs(dir) - 0.5) / 0.9, 0, 1) * 0.8; } if (s.n === 'exhale') lean = -0.07;
    const k = 1 - Math.exp(-dt * 5); S.sit += ((s.last ? 0 : F.sit) - S.sit) * (1 - Math.exp(-dt * (s.last ? 14 : 4))); const want = new THREE.Quaternion().setFromAxisAngle(V(Math.cos(dir), 0, -Math.sin(dir)), lean).multiply(Q(0, tw)); (S.sway ||= new THREE.Quaternion()).slerp(want, s.last ? 1 - Math.exp(-dt * 14) : k); S.turn.copy(S.sway).multiply(Q(S.sit)); S.torso.quaternion.copy(S.turn);
    // the thing in hand, then the hands
    S.over = S.own ? 0 : s.n === 'reach' ? 1 : s.first ? 1 - u : s.n === 'putdown' ? u : 0; if (S.own) S.size = s.gone ? Math.min(S.size, 1 - u) : s.reach ? 0 : Math.min(1, S.size + dt * 4); if (s.burn && S.H.ember && inHand(S)) S.left = Math.max(STUB - 0.06, Math.min(S.left, 0.93) - dt * 0.0155);
    if (s.x) { const g = s.x(S), a = S.from.x; S.held = { p: a.p.clone().lerp(g.p, u), q: a.q.clone().slerp(g.q, u) }; if (s.n === 'putdown' || s.first) S.held.p.y += Math.sin(Math.PI * u) * 0.05; if (F.lap?.length && s.n !== 'inhale' && s.n !== 'putdown' && !s.first && !s.last) for (const q of [S.H.foot, S.H.tip]) if (q) { const w = q.clone().applyQuaternion(S.held.q).add(S.held.p); S.held.p.add(clear(S, w.clone(), q === S.H.foot ? S.H.wide : 0.01).sub(w)); } }
    const small = F.toy ? 0.62 * F.toy : 1, idle = (i) => via(F.idle[i], { F, turn: S.turn }), tip = S.held && S.H.tip.clone().applyQuaternion(S.held.q).add(S.held.p); S.hand[main].copy(S.held ? grip(S, S.held) : S.from.hand[main].clone().lerp(s.reach ? s.reach() : idle(main), u));
    const flick = s.other && tip ? tip.clone().add(V(F.side[off] * 0.022, -0.02, 0.055).multiplyScalar(small).applyQuaternion(yaw(S))) : null; S.hand[off].copy(S.from.hand[off]).lerp(flick || idle(off), s.n === 'inhale' ? 1 : u);
    if (F.lap?.length) for (const i of [0, 1]) if (i !== main || S.held && s.n !== 'putdown' && !s.first) clear(S, S.hand[i], F.thick); const ends = [bend(S, 0), bend(S, 1)]; if (S.held) { const slip = ends[main].clone().sub(S.hand[main]); if (s.n !== 'putdown' && !(s.first && u < 0.5)) S.held.p.add(slip); }
    // draw the held thing in place of the real one (a joint off the tray is its own little piece)
    if (S.held) { if (inHand(S)) { piece(S).visible = true; S.single.position.copy(S.held.p); S.single.scale.setScalar(Math.max(1e-3, S.size)); S.single.quaternion.copy(S.held.q); } else { const b = things.get(S.item).obj, m = b.children[0], w = S.held.p.clone().applyQuaternion(P.quaternion).add(P.position), inv = b.quaternion.clone().invert(); m.position.copy(w.sub(b.position).applyQuaternion(inv)); m.quaternion.copy(inv.multiply(P.quaternion.clone().multiply(S.held.q))); } }
    const world = (v) => v.clone().applyQuaternion(P.quaternion).add(P.position), rnd = () => Math.random() - 0.5, tick = (every) => { S.puffT += dt; if (S.puffT < every) return false; S.puffT = 0; return true; };
    const burning = s.burn && S.held; S.fire.visible = !!flick; if (flick) { S.fire.position.copy(ends[off]).add(V(0, 0.02 * small, 0)); S.fire.scale.setScalar(small); } S.flame.scale.setScalar(burning && s.other && S.t < 0.85 ? (0.009 + Math.random() * 0.004) * small : 1e-4); if (burning && flick) S.flame.position.copy(tip).add(V(0, 0.008, 0)); S.flame.scale.y *= 1.9;
    S.ember.scale.setScalar(S.held && S.H.ember && (S.hit || s.n !== 'lift') ? (burning ? 0.0066 + 0.0012 * Math.sin(S.t * 9) : 0.0045) * small * S.size : 1e-4); if (tip) S.ember.position.copy(tip); if (s.burn) S.hit = 1; if (s.n === 'putdown') S.hit = 0;
    if (s.n === 'tap') { if (!s.did) { s.did = 1; for (let i = 0; i < 10; i++) { const p = world(tip && S.H.ash ? tip : S.hand[main]).add(V(rnd() * 0.02, rnd() * 0.05, rnd() * 0.02)); if (S.tray && things.has(S.tray)) { const c = things.get(S.tray).obj.position, r = items()[S.tray].w * INCH * 0.3; p.x = c.x + rnd() * r; p.z = c.z + rnd() * r; } flake(p, under(S.id, p)); } } }
    else if (s.out && S.t > 0.04 && S.t < 0.9 && tick(phone ? 0.05 : 0.03)) { const f = V(rnd() * 0.12, -0.05 + rnd() * 0.1, 1).applyQuaternion(yaw(S)).applyQuaternion(P.quaternion).multiplyScalar(0.7 + Math.random() * 0.45); puff(world(via(F.mouth, S)), f, (0.055 + Math.random() * 0.035) * Math.min(1.4, 0.35 + small * 0.65), 2.2 + Math.random() * 1.6, 0.5); }
    else if (S.held && S.H.ember && !s.out && tick(0.2)) puff(world(tip), V(rnd() * 0.03, 0.11, rnd() * 0.03), 0.012, 1.6, 0.3);
    if (s.burn && !S.H.ember && S.t > 0.3 && tick(0.16)) puff(world(tip), V(rnd() * 0.04, 0.12, rnd() * 0.04), 0.016, 1.3, 0.3);
    for (const m of S.rig.children) if (m.isMesh && m !== S.flame && m !== S.ember && m !== S.single) m.material = S.base.material; S.torso.children[0].material = S.base.material; S.rig.scale.copy(S.base.scale);
  }

  /* ---------- Who smokes what: the nearest thing in reach that nobody else has, on this side of the wall ---------- */
  function gap(id, k) { // how far it is, or Infinity when they can't get at it
    const P = things.get(id)?.obj.position, b = things.get(k)?.obj.position, q = items()[k]; if (!P || !b || !q || !SMOKES.has(q.s) || q.m || !seen(k) || still(k)) return Infinity; const d = Math.hypot(b.x - P.x, b.z - P.z), y = b.y - P.y; return d < REACH && y > -1 && y < (items()[id].f ? 1.2 : 1.75) && !blocked(P.x, P.z, b.x, b.z) ? d : Infinity;
  }
  function pick(id, any) { let best = null, far = Infinity; const l = items(); for (const k in l) { if (!SMOKES.has(l[k].s) || (!any && l[k].s !== 'joints' && taken.has(k) && taken.get(k) !== id)) continue; const d = gap(id, k); if (d < far) { far = d; best = k; } } return best; }
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* Once a frame. True while someone in view is smoking or there is smoke in the air. */
  function step(dt, cam, px, bright = 1) {
    const l = items(); tone.value = bright; view.value = px / (2 * Math.tan((cam.fov * Math.PI) / 360)); let live = false; clock += dt; share(); eye.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const S of [...all.values()]) { const t = things.get(S.id), q = l[S.item]; if (!t || !l[S.id] || l[S.id].hp || !seen(S.id) || t.key !== S.key || S.base.parent !== t.obj || (!S.own && ownOf(S.id)) || (!S.own && (!q || !things.has(S.item) || q.m))) { if (t && things.has(S.item)) home(S.item); drop(S); continue; } if (S.taking) continue; if (S.own) { if (!S.ending && (ownOf(S.id) !== S.own || away(S.id))) stop(S); } else if (!S.ending && (still(S.id) || l[S.id].da || (S.step?.n !== 'wait' && gap(S.id, S.item) === Infinity))) stop(S); }
    for (const id in l) { if (!holds(l[id]) || l[id].hp || lent.has(id) || all.has(id)) continue; const own = ownOf(id); if (!own && still(id)) { turns.forget(id); continue; } if ((!calm.matches || own) && (own || !BEASTS.has(l[id].s)) && seen(id) && things.has(id) && things.get(id).obj.scale.x > 0.99) { if (own) { if (away(id)) continue; const S = start(id, null); if (calm.matches) { S.size = 1; begin(S, { n: 'rest', ms: 1, x: toHold, now: true }); S.t = 0.5; } } /* less motion: they just hold it */ else { const k = !l[id].da && turns.due(id, clock) && pick(id); if (k) { turns.forget(id); start(id, k); } } } }
    for (const S of [...all.values()]) { ball.center.copy(things.get(S.id).obj.position); ball.center.y += 0.8; ball.radius = 1.8; if (!eye.intersectsSphere(ball) && !S.ending) continue; if (calm.matches && !S.ending) { act(S, 0); continue; } live = true; act(S, dt); }
    if (fall(dt)) live = true; if (air || live) drift(dt); return turns.owed() || live || air > 0;
  }
  return { step, now: () => [...all.values()].map((S) => ({ id: S.id, item: S.item, own: S.own, owner: S.owner, with: S.with, left: S.left, butts: butts.map((b) => [...b.m.position.toArray(), b.y]), step: S.step?.n, t: S.t, tray: S.tray, held: S.held?.p.toArray(), at: S.held?.p.clone().applyQuaternion(things.get(S.id).obj.quaternion).add(things.get(S.id).obj.position).toArray() })), get air() { return air; }, has: (id) => all.has(id), puff(...a) { puff(...a); air = Math.max(1, air); }, clear() { for (const S of [...all.values()]) drop(S); } };
}
