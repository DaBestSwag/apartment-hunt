/* What people do next to things, for the 14 Harrison 3D tab: play foosball, ping pong, beer pong, darts and basketball (with the ball beside them, hoop or not), flip burgers, warm their hands at a fire, use the computer,
   play the piano or a video game, box, lift, snack and drink.
   Only the picture moves: nothing here is saved and every object stays where it was put. Someone standing takes a small step to the right spot and turns to it. Smoking (h3d-smoke.js) comes first. */
import * as THREE from 'three';
import { limbs, buildShape, foosPlan, INCH } from './h3d-furniture.js';
import { bend, via, clear } from './h3d-smoke.js';
import { danceAt, bendyLegs } from './h3d-dance.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = (x = 0, y = 0, z = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z, 'YXZ')), UP = V(0, 1, 0), PI = Math.PI, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }, rnd = (a, b) => a + Math.random() * (b - a), turnTo = (a) => ((((a + PI) % (2 * PI)) + 2 * PI) % (2 * PI)) - PI, near = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-dt * k));
const STEP = 0.95, FIRE = 2.6, DESKS = new Set(['desk', 'ldesk', 'standing', 'deskset']), FLAT = new Set(['lights', 'rug', 'roundrug', 'hammock', 'hoop', 'umbrella', 'curtains', 'blinds', 'sconce', 'globe', 'ceillight', 'pendant']);
const NECK = 0.14, BOTTLED = new Set(['beers', 'cooler', 'minifridge']), DRINK = { beers: '#c9a227', cooler: '#c33b2e', sodabox: '#c33b2e', keg: '#d2342f', partycups: '#d2342f', watercase: '#7fb8d6', minifridge: '#3a7f4c' }, EAT = new Set(['chips', 'popcorn', 'cookies', 'pizza', 'snackjar']), HIDES = new Set(['dumbbells', 'gamepad', 'sportsball']);
const HOOPS = (q) => q.s === 'sportsball' && !/soccer|football|volley|tennis/i.test(q.n), GAME = (q) => (q.bp ? 'beerpong' : q.s);
const person = (o) => !!o && !o.m && (o.s === 'person' || o.s === 'freddy');

export function makeDoers({ items, things, seen, blocked, still, floor, lit, busy, puff, mat }) {
  const all = new Map(), stages = new Map(), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(V(), 1.8), calm = matchMedia('(prefers-reduced-motion: reduce)');
  const at = (id) => things.get(id).obj.position, facing = (id) => things.get(id).obj.rotation.y, world = (id, v) => v.clone().applyAxisAngle(UP, facing(id)).add(at(id)), within = (id, v) => v.clone().sub(at(id)).applyAxisAngle(UP, -facing(id));
  const toEdge = (id, o, P) => { const q = within(id, P); return Math.hypot(Math.max(0, Math.abs(q.x) - (o.w * INCH) / 2), Math.max(0, Math.abs(q.z) - (o.d * INCH) / 2)); }; // beer pong: within 3 ft of the table
  const flat = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), mesh = (g, m = mat) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; }, paint = (c) => new THREE.MeshLambertMaterial({ color: c });

  /* ---------- Where someone would stand ---------- */
  function standsIn(p, skip) { // is this spot on the floor taken by something?
    const l = items(); for (const id in l) { const o = l[id]; if (id === skip || person(o) || FLAT.has(o.s) || !things.has(id) || !seen(id) || o.h * INCH < 0.2 || (o.y || 0) * INCH > 1.2 || (o.y || 0) > 2) continue; const q = within(id, p); if (Math.abs(q.x) < (o.w * INCH) / 2 + 0.06 && Math.abs(q.z) < (o.d * INCH) / 2 + 0.06) return true; } return false;
  }
  function outFrom(id, x, side, first = 0.22) { // in front of it (side 1) or behind it (-1), past whatever it stands on
    const o = items()[id], y = floor(id); for (let g = first; g < 0.85; g += 0.06) { const p = world(id, V(x, 0, side * ((o.d * INCH) / 2 + g))); p.y = y; if (!standsIn(p)) return p; } return null;
  }
  const atEnds = (id, o) => [1, -1].map((s) => { let p = null; for (let g = o.s === 'pingpong' ? 0.46 : 0.26; g < 0.9 && !p; g += 0.06) { const q = world(id, V(s * ((o.w * INCH) / 2 + g), 0, 0)); q.y = floor(id); if (!standsIn(q)) p = q; } return { p, look: at(id), side: s }; });
  const inFront = (id, P, from, to, y) => { const q = within(id, P); return q.z > from && Math.hypot(q.x, q.z) < to && Math.abs(q.x) < q.z * 1.1 ? world(id, V(0, y, 0)) : null; };
  const FT6 = 1.83, COURT = 5.5; // on their own, people play within 6 ft of the rim; with a ball or the switch on, from further out
  const rimOf = (k, q, P, y, far) => { // the rim, if this is a good place to shoot at it from
    if (flat(P, at(k)) > COURT + 0.6 || Math.abs(floor(k) - y) > 0.3) return null; const z = q.d * INCH * 0.02 + 0.17 + Math.min(0.2286, q.w * INCH * 0.22), R = world(k, V(0, q.h * INCH * 0.8, z)); return flat(P, R) <= far && inFront(k, P, z + 0.5, COURT + 0.6, 0) && !blocked(P.x, P.z, R.x, R.z) ? R : null;
  };
  const hoopFor = (P, y) => { const l = items(); return Object.keys(l).filter((k) => l[k].s === 'hoop' && !l[k].m && things.has(k) && seen(k) && !still(k)).map((k) => ({ k, c: rimOf(k, l[k], P, y, COURT), d: flat(P, at(k)) })).filter((h) => h.c).sort((a, b) => a.d - b.d)[0]; };
  function roomToBounce(id, P) { // no hoop: the way they already face, or the first way with some room
    const a = facing(id); for (const t of [0, PI / 4, -PI / 4, PI / 2, -PI / 2, PI * 0.75, -PI * 0.75, PI]) { const v = V(Math.sin(a + t), 0, Math.cos(a + t)), p = P.clone().addScaledVector(v, 1.1); if (!blocked(P.x, P.z, p.x, p.z) && ![0.45, 0.8].some((g) => standsIn(P.clone().addScaledVector(v, g)))) return p; } return null;
  }
  const SPOTS = {
    pingpong: atEnds, beerpong: (id, o) => atEnds(id, o).flatMap((e) => [0, 0.5, -0.5].map((z) => { if (!e.p) return e; const p = e.p.clone().add(V(0, 0, z).applyAxisAngle(UP, facing(id))); return { ...e, z, p: z && standsIn(p) ? null : p, look: world(id, V(0, 0, z * 0.5)), step: 2.6 }; })), piano: (id) => [{ p: outFrom(id, 0, 1, 0.24), look: at(id), solo: true }], arcade: (id) => [{ p: outFrom(id, 0, 1, 0.2), look: at(id), solo: true }],
    multigame: (id, o) => SPOTS.foosball(id, o), foosball: (id, o) => [1, -1].flatMap((s) => [0, -0.24, 0.24].map((k) => ({ p: outFrom(id, k * o.w * INCH, s, 0.2), look: world(id, V(k * o.w * INCH, 0, 0)), side: s }))),
    djdeck: (id, o) => { const h = at(id).y - floor(id); return h > 0.4 && h < 1.35 ? [{ p: outFrom(id, 0, 1, 0.2), look: world(id, V(0, o.h * INCH, 0)), solo: true, step: 1.3 }] : []; }, // on a table, from the side with the controls
    grill: (id) => [{ p: outFrom(id, 0, 1), look: at(id), solo: true }], griddle: (id) => [{ p: outFrom(id, 0, 1), look: at(id), solo: true }],
  };
  const PLAY = { foosball: 'foos', multigame: 'foos', grill: 'cook', griddle: 'cook', pingpong: 'pong', beerpong: 'toss', piano: 'type', arcade: 'arcade', djdeck: 'dj' };

  /* Sitting by the fire: half the time warming hands, half the time a beer, and not everyone at once */
  let clock = 0; const TURN = 15, beerTurn = (id) => Math.floor(clock / TURN + ([...id].reduce((n, c) => n * 31 + c.charCodeAt(0), 7) * 377 % 997) / 498.5) % 2 === 1;
  /* ---------- What is there to do here? The nearest thing wins ---------- */
  function find(id) {
    const l = items(), o = l[id], P = at(id), y = floor(id), sit = o.f === 1 || o.f === 3; if (o.da && !o.f) return { d: 0, k: 'dance', item: id }; if (o.f && !sit) return null; let best = null; const take = (d, a) => { if (!best || d < best.d) best = { d, ...a }; }, others = [...all.values()].filter((D) => D.id !== id && !D.ending);
    for (const k in l) {
      const q = l[k]; if (q.m || k === id || !things.has(k) || !seen(k) || still(k)) continue; const C = at(k), far = flat(P, C);
      if (q.s === 'firepit' && far < FIRE + (q.w * INCH) / 2 && lit(k) && !blocked(P.x, P.z, C.x, C.z) && Math.abs(floor(k) - y) < 0.3) {
        if (sit) { if (Math.abs(turnTo(Math.atan2(C.x - P.x, C.z - P.z) - facing(id))) < 1.2) take(1.5 + far * 0.2, beerTurn(id) ? { k: 'sip', item: k, beer: true } : { k: 'warm', item: k, turns: true }); }
        else if (far < 1.9) { const min = (q.w * INCH) / 2 + 0.42, p = P.clone(); if (far < min) { const v = P.clone().sub(C).setY(0); if (v.length() < 0.05) v.set(0, 0, 1); p.copy(C).addScaledVector(v.normalize(), min).setY(P.y); } if (p.distanceTo(P) < STEP) take(1.2 + far * 0.2, { k: 'warm', item: k, spot: { p, look: C } }); }
      }
      if (!sit && (o.y || 0) < 2 && SPOTS[GAME(q)] && (GAME(q) === 'beerpong' ? toEdge(k, q, P) < 0.9144 : far < 2.6) && Math.abs(floor(k) - y) < 0.3) for (const s of SPOTS[GAME(q)](k, q)) { if (!s.p) continue; const d = flat(P, s.p); if (d > (s.step || STEP) || blocked(P.x, P.z, s.p.x, s.p.z) || others.some((D) => (s.solo && D.item === k) || (D.spot && flat(D.spot.p, s.p) < 0.42))) continue; take(d * (s.step ? 0.5 : 1) + (s.z ? 0.05 : 0), { k: PLAY[GAME(q)], item: k, spot: s, c: q.s === 'piano' && world(k, V(0, q.h * INCH, q.d * INCH * 0.25)), keys: q.s === 'piano' }); }
      if (q.s === 'piano' && sit && far < 1.1) { const c = world(k, V(0, q.h * INCH, q.d * INCH * 0.25)), a = desk(id, o, sit, c); if (a) take(0.2, { k: 'type', item: k, c, keys: true }); }
      if (!sit && (o.y || 0) < 2) {
        if (q.s === 'punchbag' && far < 1.5 && !blocked(P.x, P.z, C.x, C.z)) { const v = P.clone().sub(C).setY(0), p = C.clone().addScaledVector(v.length() < 0.05 ? V(0, 0, 1) : v.normalize(), (q.w * INCH) / 2 + 0.2).setY(P.y); if (flat(p, P) < STEP) take(1 + far * 0.1, { k: 'box', item: k, spot: { p, look: C } }); }
        if ((q.s === 'dumbbells' || q.s === 'dbrack') && far < 1.2 && !blocked(P.x, P.z, C.x, C.z) && !(q.s === 'dumbbells' && others.some((D) => D.item === k))) take(1.1 + far * 0.1, { k: 'lift', item: k });
        if (q.s === 'darts' && far < 3.4) { const c = inFront(k, P, 1.1, 3.4, (q.h * INCH) / 2); if (c) { const f = world(k, V(0, 0, 0.35)); if (!blocked(P.x, P.z, f.x, f.z)) take(1.3 + far * 0.1, { k: 'darts', item: k, c, spot: { p: P.clone(), look: c } }); } }
        if (q.s === 'hoop' && o.bb !== 2) { const c = rimOf(k, q, P, y, o.bb ? COURT : FT6); if (c) take((o.bb ? 0.02 : 1.4) + far * 0.1, { k: 'hoop', item: k, c, spot: { p: P.clone(), look: c } }); }
        if (HOOPS(q) && o.bb !== 2 && far < 1.5 && Math.abs(floor(k) - y) < 0.3 && !blocked(P.x, P.z, C.x, C.z) && !others.some((D) => D.item === k)) { const h = hoopFor(P, y), look = h ? h.c : roomToBounce(id, P); if (look) take((o.bb ? 0 : 0.3) + far * 0.01, { k: 'ball', item: k, hoop: h?.k, c: h?.c, spot: { p: P.clone(), look } }); }
      }
      if (sit && q.s === 'gamepad' && far < 1.4 && !others.some((D) => D.item === k)) take(1 + far * 0.1, { k: 'pad', item: k });
      if (q.s in DRINK && far < 1.4 && !blocked(P.x, P.z, C.x, C.z)) take(2.6 + far * 0.2, { k: 'sip', item: k });
      if (EAT.has(q.s) && far < 1.15 && !blocked(P.x, P.z, C.x, C.z)) { const c = world(k, V(0, q.h * INCH, 0)), h = c.y - P.y; if (h > (sit ? -0.35 : 0.5) && h < 1.4 && Math.abs(turnTo(Math.atan2(C.x - P.x, C.z - P.z) - facing(id))) < 1.9) take(2.2 + far * 0.2, { k: 'eat', item: k, c }); }
      if ((q.s === 'laptop' || q.s === 'keyboard') && far < 1.35) { const c = world(k, q.s === 'laptop' ? V(0, 0.03, (q.d * INCH) / 2 - Math.min(q.d * INCH * 0.72, 0.26) * 0.64) : V(q.w > 17 ? -0.05 : 0, q.h * INCH + 0.004, 0)); const a = desk(id, o, sit, c); if (a) take((q.s === 'laptop' ? 0.02 : 0) + flat(P, c) * 0.3, { k: 'type', item: k, c, ...a, mouse: q.s === 'keyboard' && q.w * INCH > 0.45 ? world(k, V((q.w * INCH) / 2 - 0.032, q.h * INCH + 0.012, 0)) : null }); }
      if (q.s === 'tvstandup' && far < 1.6) { const f = V(Math.sin(facing(k)), 0, Math.cos(facing(k))), c = C.clone().addScaledVector(f, 0.3); c.y += 0.03; const a = desk(id, o, sit, c); if (a && !Object.keys(l).some((n) => (l[n].s === 'laptop' || l[n].s === 'keyboard') && things.has(n) && flat(at(n), c) < 0.6)) take(0.4 + flat(P, c) * 0.3, { k: 'type', item: k, c, ...a, prop: 'keyboard' }); }
      if (!sit && (o.y || 0) < 2 && (q.s === 'desk' || q.s === 'standing') && far < 1.9 && Math.abs(floor(k) - y) < 0.3) { // standing at a desk: in front of it, beside the chair if there is one
        const w = (q.w * INCH) / 2, spots = [0, -0.35, 0.35, -0.6, 0.6].filter((x) => Math.abs(x) < w - 0.1).map((x) => ({ x, p: outFrom(k, x, 1, 0.16) })).filter((s) => s.p && Math.abs(within(k, s.p).z) < (q.d * INCH) / 2 + 0.36).map((s) => ({ ...s, d: flat(s.p, P) })).sort((a, b) => a.d - b.d), s = spots[0];
        if (s && s.d < STEP && !blocked(P.x, P.z, s.p.x, s.p.z)) { const own = Object.keys(l).filter((n) => l[n].s === 'laptop' && things.has(n) && l[n].y > 5 && flat(at(n), C) < w + 0.2), cx = clamp(s.x, -w + 0.2, w - 0.2), c = world(k, V(cx, q.h * INCH + 0.03, (q.d * INCH) / 2 - 0.19)); if (!own.length && !Object.keys(l).some((n) => n !== k && things.has(n) && l[n].y > 5 && !person(l[n]) && flat(at(n), c) < 0.2)) take(0.7 + s.d * 0.3, { k: 'type', item: k, c, spot: { p: s.p, look: c }, prop: 'laptop' }); }
      }
      if (DESKS.has(q.s) && far < 1.6 && sit) { const c = topOf(k, q, id); if (c) { const a = desk(id, o, sit, c); if (a && !Object.keys(l).some((n) => n !== k && things.has(n) && l[n].y > 5 && flat(at(n), c) < 0.24 && !person(l[n]))) take(0.8 + flat(P, c) * 0.3, { k: 'type', item: k, c, ...a, prop: 'laptop' }); } }
    }
    return best;
  }
  /* Someone given a joint puts it away for a game, cooking and so on; at a fire they take turns, and it stays with drinks and snacks. */
  const looked = new Map(), look = (id) => { const l = looked.get(id), t = performance.now(); if (l && t - l.t < 350) return l.a; const a = find(id); looked.set(id, { t, a }); return a; };
  function wants(id) { if (calm.matches || !person(items()[id]) || !things.has(id) || !seen(id) || still(id)) return false; const D = all.get(id), a = D && !D.ending ? D : look(id); return !!a && (a.k !== 'sip' || !!a.beer) && a.k !== 'eat' && ((a.k !== 'warm' && !a.beer) || clock % 38 < 17); }
  function desk(id, o, sit, c) { // can this one reach the keys at c?
    const P = at(id), d = flat(P, c), h = c.y - P.y; if (blocked(P.x, P.z, c.x, c.z)) return null; const a = Math.abs(turnTo(Math.atan2(c.x - P.x, c.z - P.z) - facing(id)));
    if (sit) { if (h < 0.05 || h > 0.75) return null; const near = d < 1.05 && a < 0.8 ? {} : null; if (near && d > 0.26) return near; const f = V(Math.sin(facing(id)), 0, Math.cos(facing(id))), to = c.clone().sub(P), s = 0.4 - to.dot(f); if (s < 0 || s > 0.62 || Math.abs(to.x * f.z - to.z * f.x) > 0.35) return near; // pushed in under the desk: the chair rolls back a little
      const l = items(), seat = Object.keys(l).find((k) => ['chair', 'foldchair', 'office', 'stool'].includes(l[k].s) && things.has(k) && flat(at(k), P) < 0.3), p = P.clone().addScaledVector(f, -s); return seat ? { seat, spot: { p, look: p.clone().add(f) } } : near; }
    if (h < 0.62 || h > 1.35 || d > 1.35) return null; const v = P.clone().sub(c).setY(0).normalize(); for (let g = Math.min(d, 0.44); g < 0.78; g += 0.05) { const p = c.clone().addScaledVector(v, g).setY(P.y); if (flat(p, P) < STEP && !standsIn(p)) return { spot: { p, look: c } }; } return null;
  }
  function topOf(k, q, id) { // a spot for a laptop on a bare desk, right in front of whoever is there
    const w = (q.w * INCH) / 2, d = (q.d * INCH) / 2, deep = q.s === 'deskset' ? Math.min(0.75, d * 1.2) : q.s === 'ldesk' ? 0.6 : d * 2, y = q.s === 'deskset' ? Math.min(q.h * INCH, 0.74) : q.h * INCH, f = V(Math.sin(facing(id)), 0, Math.cos(facing(id))); for (let g = 0.24; g < 0.9; g += 0.05) { const p = within(k, at(id).clone().addScaledVector(f, g)); if (Math.abs(p.x) < w - 0.17 && p.z > -d + 0.1 && p.z < -d + deep - 0.13) return world(k, V(p.x, y + 0.03, p.z)); } return null;
  }

  /* ---------- Things in use: a table being played on, a grill with its hood up ---------- */
  function stage(id) {
    const o = items()[id], t = things.get(id); if (stages.has(id)) return stages.get(id); const g = new THREE.Group(), st = { id, key: t.key, base: t.obj.children[0], g, users: new Set(), open: 0, t: 0 }; t.obj.add(g); const part = (how) => { const m = mesh(buildShape(o.s, o.w, o.h, o.d, o.c, how), st.base.material); g.add(m); return m; };
    if (HIDES.has(o.s)) st.base.visible = false; else if (o.s === 'dbrack') st.t = 0;
    else if (o.s === 'punchbag') { part('foot'); st.bag = new THREE.Group(); const m = part('bag'), y = o.h * INCH * 0.2; g.remove(m); m.position.y = -y; st.bag.position.y = y; st.bag.add(m); g.add(st.bag); st.tip = V(); st.v = V(); st.base.visible = false; }
    else if (o.s === 'pingpong') { st.w = (o.w * INCH) / 2; st.h = o.h * INCH; st.d = o.d * INCH; st.ball = mesh(new THREE.SphereGeometry(0.02, 14, 10), paint('#fff7ea')); g.add(st.ball); st.from = { s: -1, z: 0 }; st.to = { s: 1, z: rnd(-0.25, 0.25) * st.d }; st.u = 0; st.hit = { 1: 0, '-1': 0 }; st.ball.position.set(0, st.h + 0.02, 0); }
    else if (o.s === 'beerpong') st.t = 0;
    else if (o.s === 'foosball' || o.s === 'multigame') {
      const F = st.F = foosPlan(o); part('bare'); st.rods = F.rods.map((r, i) => { const m = part({ rod: i }); m.position.set(r.x, r.y, 0); return { ...r, m, z: 0, a: 0, spin: 0, to: 0 }; }); st.ball = mesh(new THREE.SphereGeometry(0.017, 14, 10), paint('#f6f4ea')); st.ball.position.set(0, F.y + 0.017, 0); g.add(st.ball); st.v = V(rnd(-0.5, 0.5), 0, rnd(-0.4, 0.4)); st.wait = 0.8; st.base.visible = false;
    } else {
      const w = o.w * INCH, h = o.h * INCH, d = o.d * INCH, grill = o.s === 'grill'; if (grill) { part('open'); st.lid = new THREE.Group(); const m = part('lid'); g.remove(m); st.lid.position.set(0, h * 0.74, -d * 0.42); m.position.set(0, -h * 0.74, d * 0.42); st.lid.add(m); g.add(st.lid); st.base.visible = false; }
      const lip = d * 0.13, W = grill ? w * 0.52 * 0.72 : w * 0.74, D = grill ? d * 0.4 : (d - lip) * 0.5, nx = Math.max(1, Math.min(3, Math.floor(W / 0.12))), nz = D > 0.13 ? 2 : 1; st.y = grill ? h * 0.74 + 0.014 : h * 0.7; st.mid = grill ? -d * 0.03 : -lip / 2; st.food = [];
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const m = new THREE.Group(), top = paint('#b0564a'), low = paint('#b0564a'); for (const [k, y] of [[low, 0.004], [top, 0.012]]) m.add(mesh(new THREE.CylinderGeometry(0.047, 0.049, 0.008, 20).translate(0, y - 0.008, 0), k)); g.add(m); const p = V(nx > 1 ? (i / (nx - 1) - 0.5) * (W - 0.1) : 0, st.y + 0.008, st.mid + (nz > 1 ? (0.5 - j) * (D - 0.06) : 0)); m.position.copy(p); m.scale.setScalar(1e-3); st.food.push({ m, p, up: 0, done: [rnd(0, 0.5), rnd(0.2, 0.9)], sides: [low, top], grow: 0, wait: (i + j * nx) * 0.18, air: null }); }
    } stages.set(id, st); return st;
  }
  function shut(st) { const t = things.get(st.id); st.g.parent?.remove(st.g); st.g.traverse((m) => { if (!m.isMesh) return; m.geometry.dispose(); if (m.material !== mat && m.material !== st.base.material) m.material.dispose(); }); if (t && st.base.parent === t.obj) st.base.visible = true; stages.delete(st.id); }
  const RAW = new THREE.Color('#9a5548'), DONE = new THREE.Color('#4d2c1e');
  function run(st, dt) {
    const on = st.users.size > 0; st.open = near(st.open, on ? 1 : 0, on ? 5 : 7, dt); st.t += dt;
    if (st.bag) { st.v.addScaledVector(st.tip, -dt * 55).multiplyScalar(Math.exp(-dt * 2.6)); st.tip.addScaledVector(st.v, dt).clampLength(0, 0.4); if (!on) st.tip.multiplyScalar(Math.exp(-dt * 6)); st.bag.rotation.set(st.tip.z, 0, -st.tip.x); }
    if (st.hit) {
      const p = st.ball.position, sides = new Set([...st.users].filter((D) => D.here && !D.ending).map((D) => D.spot.side)); st.pair = sides.size > 1; for (const s of [1, -1]) st.hit[s] = near(st.hit[s], 0, 9, dt); st.ball.scale.setScalar(Math.max(1e-3, st.open));
      if (st.pair) { st.u += dt / 0.82; const far = (s) => s * (st.w + 0.1), u = st.u, a = far(st.from.s), b = -st.from.s * st.w * 0.45, c = far(st.to.s), zb = st.from.z + (st.to.z - st.from.z) * 0.6; const k = u < 0.6 ? u / 0.6 : Math.min(1, (u - 0.6) / 0.4), to = u < 0.6 ? V(a + (b - a) * k, st.h + 0.2 - 0.18 * k + 0.95 * k * (1 - k), st.from.z + (zb - st.from.z) * k) : V(b + (c - b) * k, st.h + 0.02 + 0.18 * k + 0.5 * k * (1 - k), zb + (st.to.z - zb) * k); p.lerp(to, 1 - Math.exp(-dt * 45)); if (u >= 1) { st.u = 0; st.hit[st.to.s] = 1; st.from = st.to; st.to = { s: -st.from.s, z: rnd(-0.27, 0.27) * st.d }; } }
      else { const D = [...st.users][0]; if (D) { const k = Math.abs(Math.sin(st.t * 4.2)), s = D.spot.side; st.hit[s] = k < 0.2 ? 0.25 : st.hit[s]; p.lerp(V(s * (st.w + 0.02), st.h + 0.24 + 0.3 * k, 0), 1 - Math.exp(-dt * 25)); st.from = { s, z: 0 }; st.to = { s: -s, z: 0 }; st.u = 0; } }
    }
    if (st.lid) st.lid.rotation.x = -1.35 * ease(st.open);
    for (const b of st.food || []) {
      b.grow = near(b.grow, on && st.t > 0.5 + b.wait ? 1 : 0, 9, dt); b.m.scale.setScalar(Math.max(1e-3, b.grow)); if (!b.held && !b.air) { b.done[b.up] = Math.min(1, b.done[b.up] + dt * 0.07); if (on && b.grow > 0.9 && Math.random() < dt * 0.55) puff(world(st.id, b.p).add(V(0, 0.02, 0)), V(rnd(-0.03, 0.03), rnd(0.1, 0.18), rnd(-0.03, 0.03)), 0.02, 1.5, 0.22); }
      b.sides.forEach((m, i) => m.color.copy(RAW).lerp(DONE, b.done[i]));
      if (b.air) { b.air.t += dt / 0.62; const u = Math.min(1, b.air.t); b.m.position.lerpVectors(b.air.from, b.p, u); b.m.position.y += Math.sin(PI * u) * 0.2; b.m.rotation.x = b.air.a + PI * ease(u); if (u >= 1) { b.up = 1 - b.up; b.m.rotation.x = b.up ? PI : 0; b.m.position.copy(b.p); b.air = null; for (let i = 0; i < 3; i++) puff(world(st.id, b.p), V(rnd(-0.12, 0.12), rnd(0.12, 0.25), rnd(-0.12, 0.12)), 0.025, 1.3, 0.3); if (b.done[0] > 0.95 && b.done[1] > 0.95) b.gone = 1.5; } }
      if (b.gone) { b.gone -= dt; if (b.gone < 0.4) { b.grow = near(b.grow, 0, 18, dt); b.m.scale.setScalar(Math.max(1e-3, b.grow)); } if (b.gone <= 0) { b.gone = 0; b.done = [0, 0]; } } // done: served, and a fresh one goes on
    }
    if (st.rods) {
      const { F, v } = st, p = st.ball.position, mine = new Set([...st.users].map((D) => D.spot.side)); st.wait -= dt; const r = 0.017;
      if (st.wait <= 0 && on) for (let n = 0, h = dt / 2; n < 2; n++) {
        const x0 = p.x; p.x += v.x * h; p.z += v.z * h; if (Math.abs(p.z) > F.z - r) { p.z = Math.sign(p.z) * (F.z - r); v.z *= -0.85; }
        if (Math.abs(p.x) > F.x - r) { if (Math.abs(p.z) < F.goal) { st.wait = 1.1; st.goal = 1; v.set(rnd(-0.4, 0.4), 0, rnd(-0.5, 0.5)); break; } p.x = Math.sign(p.x) * (F.x - r); v.x *= -0.8; }
        for (const q of st.rods) if ((x0 - q.x) * (p.x - q.x) <= 0 && x0 !== p.x) { const man = q.men.find((z) => Math.abs(z + q.z - p.z) < 0.032); if (man == null) continue; if (mine.has(q.s) && Math.random() < 0.8) { v.set(q.s * rnd(0.7, 1.5), 0, rnd(-0.7, 0.7)); q.spin = q.s * 15; p.x = q.x + q.s * 0.004; } else { v.x *= -0.55; v.z += rnd(-0.25, 0.25); p.x = x0; } }
        const s = v.length(); if (s > 1.6) v.multiplyScalar(1.6 / s); else if (s < 0.3) v.set((v.x || 0.1) * 2, 0, rnd(-0.3, 0.3)); else v.multiplyScalar(1 - h * 0.12);
      }
      if (st.goal && st.wait < 0.7) { p.x = near(p.x, 0, 14, dt); p.z = near(p.z, 0, 14, dt); if (st.wait <= 0) st.goal = 0; } st.ball.rotation.x += v.z * dt * 40; st.ball.rotation.z -= v.x * dt * 40;
      for (const q of st.rods) { if (on && mine.has(q.s)) { const best = q.men.reduce((a, z) => (Math.abs(z + q.z - p.z) < Math.abs(a + q.z - p.z) ? z : a), q.men[0]), close = Math.abs(p.x - q.x) < F.w * 0.3; q.to = close ? clamp(p.z - best, -q.room, q.room) : q.to * (1 - dt); } else q.to = 0; q.z = near(q.z, q.to, 9, dt); q.spin *= Math.exp(-dt * 7); q.a = (q.a + q.spin * dt) * Math.exp(-dt * 3.2); q.m.position.z = q.z; q.m.rotation.z = -q.a + (on && mine.has(q.s) ? Math.sin(st.t * 5 + q.x * 9) * 0.1 : 0); }
    }
    if (!on && st.open < 0.03) shut(st);
  }

  /* ---------- The things they do. Each says where the hands go (in the room), and how far to lean ---------- */
  const right = (D) => V(1, 0, 0).applyQuaternion(D.rig.getWorldQuaternion(new THREE.Quaternion())); // towards hand 1
  const ACTS = {
    warm(D, dt) {
      const C = at(D.item), S = D.F.S, from = D.rig.localToWorld(via(D.F.hip.clone().add(V(0, 0.2 * S, 0)), D)), v = C.clone().sub(from).setY(0), far = v.length(); v.normalize(); const x = V(v.z, 0, -v.x); D.beat = (D.beat ?? rnd(0, 6)) + dt; const c = D.beat % 9, into = ease((c - 0.4) / 1.6) * (1 - ease((c - 5.4) / 1.6)), rub = ease((c - 6.9) / 0.4) * (1 - ease((c - 8.5) / 0.4)), wide = 0.085 * S * (1 - rub) + 0.022 * S * rub, out = Math.min(far - 0.12, ((D.sit ? 0.27 : 0.235) + (D.sit ? 0.09 : 0.05) * into - 0.07 * rub) * S);
      const base = from.clone().addScaledVector(v, out); base.y += (0.02 - 0.05 * into) * S; return { h: [-1, 1].map((s, i) => base.clone().addScaledVector(x, s * wide).add(V(0, Math.sin(D.beat * 1.7 + i) * 0.008, 0)).addScaledVector(v, rub * Math.sin(D.beat * 13) * 0.03 * s)), lean: D.sit ? 0.12 + 0.3 * into : 0.03 + 0.13 * into, look: C, fast: 5 };
    },
    type(D, dt) {
      const x = right(D), n = D.beat = (D.beat ?? rnd(0, 9)) + dt; D.think = (D.think ?? rnd(2, 6)) - dt; if (D.think < -rnd(1, 2)) D.think = rnd(3, 8); const go = D.think > 0 ? 1 : 0, w = D.keys ? 0.17 + 0.07 * Math.sin(n * 0.7) : D.prop === 'keyboard' || D.mouse ? 0.085 : 0.062; const h = [-1, 1].map((s, i) => D.c.clone().addScaledVector(x, s * w + go * Math.sin(n * (D.keys ? 1.1 + i * 0.4 : 3.1 + i)) * (D.keys ? 0.09 : 0.022)).add(V(0, 0.022 + go * 0.013 * Math.abs(Math.sin(n * (8.3 + i * 1.7) + i)), 0)));
      if (D.mouse && !go) { const i = D.mouse.clone().sub(D.c).dot(x) < 0 ? 0 : 1; h[i] = D.mouse.clone().add(V(0.012 * Math.sin(n * 2.3), 0.02, 0.012 * Math.sin(n * 3.1))); } return { h, lean: 0.03 * Math.sin(n * 0.5), look: D.c, fast: 12 };
    },
    foos(D, dt) {
      const st = stages.get(D.item); if (!st) return { h: [] }; const own = st.rods.filter((q) => q.s === D.spot.side), x = within(D.item, D.rig.getWorldPosition(V())).x, b = st.ball.position.x * 0.6 + x * 0.4; D.hold = (D.hold ?? 0) - dt; if (!D.pair || D.hold < 0) { const l = own.slice(1).map((q, i) => [own[i], q]).sort((p, q) => Math.abs((p[0].x + p[1].x) / 2 - b) - Math.abs((q[0].x + q[1].x) / 2 - b))[0]; if (l[0] !== D.pair?.[0]) { D.pair = l; D.hold = 1.4; } }
      const h = D.pair.map((q) => world(D.item, V(q.x + Math.sin(q.a) * 0.014, q.y + 0.012, q.grip + q.z))), X = right(D); if (h[0].clone().sub(h[1]).dot(X) > 0) h.reverse(); return { h, lean: 0.1, look: world(D.item, st.ball.position), fast: 13 };
    },
    cook(D, dt) {
      const st = stages.get(D.item); if (!st) return { h: [] }; const hand = D.F.side[0] < 0 ? 0 : 1; D.beat = (D.beat ?? -0.9) + dt; let b = D.b; if (D.beat > 0 && !b) { const l = st.food.filter((q) => q.grow > 0.9 && !q.gone && !q.air); if (l.length) { b = D.b = l.sort((p, q) => q.done[q.up] - p.done[p.up])[0]; D.beat = 0; D.tossed = 0; } }
      const t = D.beat, me = within(D.item, D.rig.getWorldPosition(V())), front = V(me.x * 0.4, st.y + 0.17, st.mid + 0.1); let tip = front.clone().add(V(0.02 * Math.sin(t * 2), 0.012 * Math.sin(t * 3), 0)), roll = 0;
      if (b) { const p = b.p; if (t < 0.55) tip = p.clone().add(V(0, 0.02, 0.085)); else if (t < 0.85) tip = p.clone().add(V(0, -0.004, 0.02)); else if (t < 1.25) { tip = p.clone().add(V(0, 0.09 * ease((t - 0.85) / 0.4), 0.02)); } else if (t < 1.5) { tip = p.clone().add(V(0, 0.13, 0.03)); roll = ease((t - 1.25) / 0.2) * 1.3; } else if (t > 2.7 && t < 3.5) tip = p.clone().add(V(0, 0.02 + 0.03 * Math.abs(Math.cos((t - 2.7) * 4)), 0.03)); // a pat to finish
        b.held = t > 0.85 && t < 1.25; if (t >= 1.25 && !D.tossed) { D.tossed = 1; b.held = false; b.air = { t: 0, from: b.m.position.clone(), a: b.up ? PI : 0 }; } if (t > 3.6) { D.b = null; D.beat = -rnd(0.5, 1.8); } }
      const toMe = me.clone().sub(tip).setY(0).normalize(), u = toMe.multiplyScalar(0.76).add(V(0, 0.65, 0)).normalize(); D.u = u; D.roll = near(D.roll || 0, roll, 16, dt); const h = [null, null]; h[hand] = world(D.item, tip.clone().addScaledVector(u, 0.3)); return { h, lean: 0.08, look: world(D.item, b ? b.p : front), fast: 15, after: (ends) => {
        const s = (D.tool ||= spatula(D)), end = within(D.item, D.rig.localToWorld(ends[hand].clone())), z = D.u, X = V().crossVectors(UP, z).normalize(), Yy = V().crossVectors(z, X), q = new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(X, Yy, z)).multiply(Q(0, 0, D.roll)); s.quaternion.copy(at0(D.item)).multiply(q); const T = end.clone().addScaledVector(z, -0.3); s.position.copy(world(D.item, T)); D.size = near(D.size || 0, D.ending ? 0 : 1, 9, dt); s.scale.setScalar(Math.max(1e-3, D.size)); if (b?.held) { b.m.position.lerp(T.clone().add(V(0, 0.012, 0)), 1 - Math.exp(-dt * 25)); } } };
    },
    pong(D, dt) {
      const st = stages.get(D.item); if (!st) return { h: [] }; const s = D.spot.side, me = D.F.main, mine = st.to.s === s, sw = st.hit[s], z = st.pair ? (mine ? st.to.z : (D.z || 0) * 0.5) : 0; D.z = near(D.z || 0, z, 7, dt); const h = [null, null]; h[me] = st.pair ? world(D.item, V(s * (st.w + 0.14 + (mine ? 0.08 * Math.min(1, st.u * 1.5) : 0)) - s * 0.2 * sw, st.h + 0.1 + 0.08 * sw, D.z + D.F.side[me] * (mine ? 0 : 0.08) * s)) : world(D.item, V(s * (st.w + 0.13), st.h + 0.2 + 0.05 * sw, 0));
      return { h, lean: 0.16, look: world(D.item, st.ball.position), fast: 14, after: (ends) => { const m = hold(D, 'paddle', () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.006, 24).rotateX(PI / 2).translate(0, 0.125, 0.004), paint('#c0322c')), mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.006, 24).rotateX(PI / 2).translate(0, 0.125, -0.004), paint('#1b1c1f')), mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.1, 10), paint('#c99b62'))); return g; }); m.position.copy(D.rig.localToWorld(ends[me].clone())); m.quaternion.copy(at0(D.item)).multiply(Q(0, s * PI / 2)).multiply(st.pair ? Q(0.35 - 0.8 * sw) : Q(-PI / 2 + 0.1)); } };
    },
    toss(D, dt) {
      const o = items()[D.item], w = (o.w * INCH) / 2, H = o.h * INCH, s = D.spot.side, me = D.F.main; D.beat = (D.beat ?? (s > 0 ? 0 : -1.7) - (D.spot.z ? 0.85 : 0)) + dt; if (D.beat > 3.4 || !D.aim) { D.beat = D.aim ? 0 : D.beat; const i = Math.floor(rnd(0, 4)), j = Math.floor(rnd(0, i + 1)); D.aim = V(-s * (w - 0.36 + i * 0.085), H + 0.105, (j - i / 2) * 0.095); D.in = Math.random() < 0.65; if (!D.in) D.aim.z += rnd(0, 1) < 0.5 ? 0.06 : -0.06; } const t = D.beat, out = ease((t - 0.9) / 0.18), back = ease((t - 0.35) / 0.4) * (1 - out), away = ease((t - 1.5) / 0.4);
      const from = V(s * (w + 0.12), H + 0.52, D.spot.z || 0), held = from.clone().add(V(s * (0.12 * back - 0.16 * out), 0.05 * back - 0.03 * out, 0)), h = [null, null]; if (t < 1.6 || t > 2.7) h[me] = world(D.item, held); D.size2 = near(D.size2 ?? 0, t < 2.05 && t > -1 ? 1 : 0, 14, dt);
      return { h, lean: 0.05 + 0.08 * out * (1 - away), look: world(D.item, V(-s * w * 0.8, H, 0)), fast: 13, after: (ends) => { const m = hold(D, 'ball', () => mesh(new THREE.SphereGeometry(0.02, 14, 10), paint('#fff7ea')), D.size2), hand = within(D.item, D.rig.localToWorld(ends[me].clone())).add(V(-s * 0.03, 0.04, 0)); if (t < 1.06) { D.let = hand.clone(); m.position.copy(world(D.item, hand)); } else { const u = Math.min(1, (t - 1.06) / 0.72), p = D.let.clone().lerp(D.aim, u); p.y += 1.5 * u * (1 - u); if (t > 1.78) { const q = t - 1.78; if (D.in) p.y -= Math.min(0.07, q * 0.5); else { p.x += -s * q * 0.6; p.z += Math.sign(D.aim.z) * q * 0.5; p.y += q * 0.8 - q * q * 4.9; } } m.position.copy(world(D.item, p)); } } };
    },
    dj(D, dt) { // a hand on the record, the other on the mixer; now and then both on the records, or one in the air
      const o = items()[D.item], w = o.w * INCH, H = o.h * INCH, d = o.d * INCH, two = w > 0.8, m = Math.min(0.32, w * 0.21), W = two ? (w - m) / 2 - 0.006 : w, R = Math.min(W * 0.37, d * 0.45), tall = H / (H * 0.52 + 0.056), top = (H * 0.52 + 0.025) * tall, disc = (two ? [-1, 1] : [0]).map((s) => (s * (w - W)) / 2 - W * 0.1);
      const beat = clock * 2.07 + (D.from ??= Math.floor(rnd(0, 4)) * 8), part = Math.floor(beat / 8) % 4, sway = Math.sin(beat * PI), rub = 0.45 * Math.sin(beat * PI * 2) * (beat % 4 < 3 ? 1 : 0.2), on = (i) => V(disc[i] + R * 0.62 * Math.sin(rub * (i ? 1 : -1)), top + 0.02, R * 0.62 * Math.cos(rub)), mix = (s) => (two ? V(s * m * 0.3, H * 0.6 * tall + 0.035, d * (0.12 + 0.13 * Math.sin(beat * 0.8))) : V(W * 0.38, top + 0.02, d * (0.2 + 0.09 * Math.sin(beat * 0.8))));
      const l = two ? (part === 1 ? [mix(-1), on(1)] : part === 2 ? [on(0), on(1)] : [on(0), mix(1)]) : [on(0), mix(1)], h = l.map((v) => world(D.item, v)); let air = -1; if (h[0].clone().sub(h[1]).dot(right(D)) > 0) h.reverse();
      if (part === 3) { air = h.indexOf(h.find((q) => q.distanceTo(world(D.item, mix(1))) < 0.01)); const { F } = D; if (air >= 0) h[air] = D.rig.localToWorld(F.shoulder[air].clone().add(V(F.side[air] * 0.12, 0.36 + 0.07 * sway, 0.16).multiplyScalar(F.S))); }
      const used = disc.map((_, i) => part !== 3 && (two ? part === 2 || (part === 1 ? i === 1 : i === 0) : true)); D.spin ||= disc.map(() => 0);
      return { h, lean: 0.07 + 0.035 * Math.abs(sway), look: world(D.item, V(0, H, 0)), fast: 13, after: () => disc.forEach((x, i) => { D.spin[i] = used[i] ? near(D.spin[i], D.spin[i] + rub * 0.4, 9, dt) : D.spin[i] - dt * 3.5; const q = hold(D, 'mark' + i, () => mesh(new THREE.BoxGeometry(R * 0.55, 0.0012, 0.007).translate(R * 0.55, 0, 0), paint('#f1efe9'))); q.position.copy(world(D.item, V(x, top + 0.001, 0))); q.rotation.y = facing(D.item) + D.spin[i]; }) };
    },
    arcade(D, dt) {
      const o = items()[D.item], w = o.w * INCH, H = o.h * INCH, d = o.d * INCH, n = D.beat = (D.beat ?? 0) + dt, X = right(D), j = Math.sin(n * 2.3) * Math.sin(n * 0.9), h = [V(-w * 0.27 + 0.03 * j, H * 0.585 + 0.09, d * 0.3 + 0.02 * Math.sin(n * 3.1)), V(w * 0.1 + 0.03 * Math.sin(n * 5), H * 0.585 + 0.03 + 0.014 * Math.abs(Math.sin(n * 11)), d * 0.34)].map((v) => world(D.item, v)); if (h[0].clone().sub(h[1]).dot(X) > 0) h.reverse(); return { h, lean: 0.07 + 0.04 * Math.sin(n * 1.3), look: world(D.item, V(0.1 * j, H * 0.7, 0)), fast: 13 };
    },
    box(D, dt) {
      const st = stages.get(D.item), { F } = D, S = F.S; if (!st) return { h: [] }; D.beat = (D.beat ?? 0) + dt; if (D.beat > (D.gap ?? 0.6)) { D.beat = 0; D.fist = 1 - (D.fist ?? 0); D.gap = Math.random() < 0.25 ? rnd(1, 1.7) : rnd(0.42, 0.6); D.hitting = false; } const t = D.beat, go = ease(t / 0.13) * (1 - ease((t - 0.15) / 0.22)), C = at(D.item), from = D.rig.getWorldPosition(V()), v = C.clone().sub(from).setY(0).normalize(), x = right(D), bob = 0.012 * Math.sin(D.t * 6), y = F.shoulder[0].y - 0.02 * S, o = items()[D.item], face = flat(C, from) - o.w * INCH * 0.29 - 0.03;
      const h = [-1, 1].map((s, i) => from.clone().addScaledVector(x, s * 0.055 * S).addScaledVector(v, 0.17 * S).add(V(0, y + 0.02 * S + bob, 0)).lerp(from.clone().addScaledVector(v, face).addScaledVector(x, s * 0.02).add(V(0, y - 0.02 * S, 0)), i === D.fist ? go : 0)); if (t > 0.11 && !D.hitting) { D.hitting = true; const l = v.clone().applyAxisAngle(UP, -facing(D.item)); st.v.addScaledVector(l, rnd(0.9, 1.5)); } return { h, lean: 0.1 + 0.07 * go, look: C.clone().addScaledVector(x, (D.fist ? -1 : 1) * 0.25 * go), fast: 26 };
    },
    lift(D, dt) {
      const { F } = D, n = D.beat = (D.beat ?? 0) + dt, c = n % 13, up = (i) => { const u = (c / 1.5 + i) % 2; return c > 10.5 ? 0 : ease(u < 1 ? u * 1.6 : 1.6 - (u - 1) * 1.6); }, h = [0, 1].map((i) => { const a = 0.25 + 2.1 * up(i), e = F.shoulder[i].clone().add(V(F.side[i] * 0.05, -F.L1 * 0.97, 0.02)); return D.rig.localToWorld(via(e.add(V(0, -Math.cos(a) * F.L2, Math.sin(a) * F.L2 * 0.95)), D)); });
      return { h, lean: 0.02 - 0.05 * Math.max(up(0), up(1)), fast: 11, after: (ends) => { for (const i of [0, 1]) { const m = hold(D, 'bell' + i, () => { const g = mesh(buildShape('dumbbells', 9.5, 4, 4, items()[D.item]?.c || '#26282c').translate(0, -2 * INCH, 0)); return g; }); m.position.copy(D.rig.localToWorld(ends[i].clone().add(V(0, -0.005, 0.02)))); m.quaternion.copy(D.rig.getWorldQuaternion(new THREE.Quaternion())); } } };
    },
    darts(D, dt) {
      const { F } = D, S = F.S, me = F.main, s = F.side[me], o = items()[D.item], R = (o.w * INCH) / 2; D.beat = (D.beat ?? -0.4) + dt; D.n ??= 0; D.spots ??= []; const t = D.beat; if (t > (D.n < 3 ? 1.7 : 2.6)) { D.beat = 0; if (D.n >= 3) { D.n = 0; D.spots = []; } }
      const aim = V(s * 0.055 * S, F.shoulder[me].y + 0.045 * S, 0.15 * S), pull = ease((t - 0.45) / 0.35) * (1 - ease((t - 0.85) / 0.08)), go = ease((t - 0.87) / 0.12) * (1 - ease((t - 1.15) / 0.4)), h = [null, null], ready = D.n < 3; if (ready) h[me] = D.rig.localToWorld(aim.add(V(0, 0.01 * pull - 0.03 * go, (-0.055 * pull + 0.16 * go) * S)));
      const spot = (i) => (D.spots[i] ||= (() => { const a = rnd(0, 2 * PI), q = R * 0.62 * Math.sqrt(Math.random()); return V(Math.cos(a) * q, (o.h * INCH) / 2 + Math.sin(a) * q, (o.d * INCH) / 2 + 0.055); })());
      if (ready && t > 1.35) D.n++, D.beat = 0.0; return { h, lean: 0.03 + 0.08 * go, look: D.c, fast: 17, after: (ends) => { for (let i = 0; i < 3; i++) { const now = i === D.n && ready, m = hold(D, 'dart' + i, () => { const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(0.004, 0.0055, 0.06, 8).rotateX(PI / 2), paint('#b9bec4')), mesh(new THREE.CylinderGeometry(0.0012, 0.002, 0.03, 6).rotateX(-PI / 2).translate(0, 0, 0.045), paint('#d8dcdf')), mesh(new THREE.BoxGeometry(0.03, 0.001, 0.035).translate(0, 0, -0.05), paint('#e2432f')), mesh(new THREE.BoxGeometry(0.001, 0.03, 0.035).translate(0, 0, -0.05), paint('#e2432f'))); return g; }, i < D.n || now ? 1 : 0), goal = world(D.item, spot(i)); if (i < D.n) { m.position.copy(goal); m.lookAt(world(D.item, spot(i).clone().add(V(0, 0, -1)))); } else if (now) { const p = D.rig.localToWorld(ends[me].clone()).add(V(0, 0.03, 0)); if (t < 0.98) { D.let = p.clone(); m.position.copy(p); } else { const u = Math.min(1, (t - 0.98) / 0.3); m.position.lerpVectors(D.let, goal, u); m.position.y += 0.25 * u * (1 - u); } m.lookAt(goal); } } } };
    },
    hoop(D, dt) { // dribble, gather, shoot, and the ball comes back. With a ball of their own (D.k 'ball') they pick that one up first; without a hoop they shoot it up in the air
      const { F } = D, S = F.S, own = D.k === 'ball' && items()[D.item], me = D.rig.getWorldPosition(V()), x = right(D), v = D.c ? D.c.clone().sub(me).setY(0).normalize() : V(-x.z, 0, x.x), r = own ? (Math.min(own.w, own.d, own.h) * INCH) / 2 : 0.12, T = D.c ? 5.4 : 5; D.beat = (D.beat ?? (own ? -0.75 : 0)) + dt;
      const C = D.c || me.clone().addScaledVector(v, 0.42 * S).setY(me.y + 1.1 * S), arc = D.c ? 0.75 : floor(D.id) < -0.05 ? 1.1 : 0.3, fly = D.c ? 0.95 : 2 * Math.sqrt((2 * arc) / 9.8);
      if (D.beat > T || !D.aim) { D.beat = D.aim ? 0 : D.beat; D.good = !D.c || Math.random() < 0.7; D.aim = C.clone(); if (!D.good) D.aim.add(V(rnd(-1, 1) < 0 ? -0.2 : 0.2, 0.12, 0).applyAxisAngle(UP, facing(D.hoop || D.item))); else if (D.c) D.aim.y += 0.05; D.shot = null; } const t = D.beat, spot = (f, y, z = 0) => me.clone().addScaledVector(v, f * S).addScaledVector(x, z).add(V(0, y * S, 0)), chest = spot(0.2, 0.68), high = spot(0.13, 1.1), one = F.main, sx = F.side[one] * 0.14, drib = spot(0.19, 0.53, sx);
      let ball, h = [null, null]; const grab = (p, k = 1) => [-1, 1].map((s) => p.clone().addScaledVector(x, s * r * 0.95 * k).add(V(0, -0.02, 0)));
      if (t < 0) { const u = ease(1 + t / 0.75), from = at(D.item).clone().add(V(0, r, 0)), to = drib.clone().add(V(0, -0.1, 0)); ball = from.lerp(to, u); ball.y += 0.5 * u * (1 - u); h[one] = to.clone().add(V(0, 0.1 - 0.12 * Math.sin(PI * u), 0)); } // up into the hand
      else if (t < 1.5) { const u = (t % 0.75) / 0.75, k = Math.abs(2 * u - 1); ball = drib.clone(); ball.y = me.y + r + (drib.y - me.y - r - 0.1) * (1 - (1 - k) ** 1.6); h[one] = drib.clone().add(V(0, k > 0.7 ? 0.02 : -0.06 * (1 - k), 0)); }
      else if (t < 2.2) { const u = ease((t - 1.5) / 0.35), w = ease((t - 1.85) / 0.33); ball = drib.clone().lerp(chest, u).lerp(high, w); h = grab(ball); } else {
        const a = t - 2.2, G = C.clone().setY(me.y + r); D.shot ||= high.clone(); if (a < fly) { const u = a / fly; ball = D.shot.clone().lerp(D.aim, u); ball.y += 4 * arc * u * (1 - u); }
        else { const land = D.good ? G : G.clone().addScaledVector(v, -0.7).addScaledVector(x, (D.aim.clone().sub(C).dot(x) > 0 ? 1 : -1) * 0.6), H = D.aim.y - me.y - r, w = D.c ? 0 : 4.43 * Math.sqrt(arc), f = (Math.sqrt(w * w + 2 * 9.8 * H) - w) / 9.8, b = a - fly; if (b < f) { ball = D.aim.clone().lerp(land, b / f); ball.y = D.aim.y - w * b - 4.9 * b * b; } else { const u = Math.min(1, (b - f) / Math.max(0.5, T - 2.2 - fly - f)), two = u < 0.5 ? u * 2 : u * 2 - 1; ball = land.clone().lerp(drib, u); ball.y = u < 0.5 ? me.y + r + 4 * 0.5 * two * (1 - two) : me.y + r + (drib.y - 0.1 - me.y - r) * two + 4 * 0.25 * two * (1 - two); if (u > 0.6) h = grab(drib, 1.2); } }
        if (a < 0.5) h = grab(high.clone().addScaledVector(v, 0.12), 0.9); }
      return { h, lean: t < 0 ? 0.3 * Math.sin(PI * (1 + t / 0.75)) : t < 1.5 ? 0.14 : 0.02, look: t < 1.5 ? null : D.c || D.aim, fast: 16, after: () => { const m = hold(D, 'ball', () => mesh(own ? buildShape('sportsball', own.w, own.h, own.d, own.c).translate(0, -r, 0) : buildShape('sportsball', 9.45, 9.45, 9.45, '#d9742b').translate(0, -0.12, 0))); if (own) D.props.ball.k = 1; m.position.lerp(ball, D.set ? 1 : (D.set = 1)); m.rotation.x = D.t * 5; } };
    },
    dance(D, dt) {
      const { F } = D, m = (D.move = danceAt(D.da, clock * 1.75 + (D.late ??= rnd(-0.12, 0.12)))); D.elbow = true; D.mix = near(D.mix || 0, 1, 4, dt); dancePose(D, m, D.mix);
      return { h: m.hands.map((v, i) => D.rig.localToWorld(via(F.shoulder[i], D).add(V(v[0] * F.side[i], v[1], v[2]).multiplyScalar(F.L1 + F.L2)))), lean: 0, turn: Q(m.bend, m.twist, m.tip), fast: 20 };
    },
    ball: (D, dt) => ACTS.hoop(D, dt),
    pad(D, dt) {
      const { F } = D, S = F.S, n = D.beat = (D.beat ?? rnd(0, 5)) + dt, hot = ease(Math.sin(n * 0.6) * 1.5), tilt = Math.sin(n * 1.9) * 0.25 * hot, q = V(0.03 * Math.sin(n * 1.1) * hot, F.hip.y + (0.155 + 0.03 * hot) * S, F.hip.z + (0.225 + 0.02 * hot) * S), h = [-1, 1].map((s, i) => D.rig.localToWorld(q.clone().add(V(s * 0.07, s * 0.07 * Math.sin(tilt) + 0.002 * Math.sin(n * (17 + i * 4)), -0.02)))); return { h, lean: 0.06 + 0.16 * hot, fast: 11, after: () => { const m = hold(D, 'pad', () => mesh(buildShape('gamepad', 6.3, 4.2, 2.4, items()[D.item]?.c || '#f1f1ee').translate(0, -0.03, 0))); m.position.copy(D.rig.localToWorld(q.clone().add(V(0, 0.01, 0.015)))); m.quaternion.copy(D.rig.getWorldQuaternion(new THREE.Quaternion())).multiply(Q(0.5, 0, tilt)); } };
    },
    sip(D, dt) {
      const { F } = D, S = F.S, me = F.main, s = F.side[me], n = D.beat = (D.beat ?? rnd(1, 4)) + dt, c = n % 7.5, up = ease((c - 4) / 0.8) * (1 - ease((c - 6.1) / 0.8)), low = V(s * 0.1 * S, F.hip.y + 0.14 * S, F.hip.z + (D.sit ? 0.2 : 0.15) * S), top = via(F.mouth, D).add(V(0, -0.065, 0.075)), p = low.lerp(top, up), h = [null, null]; h[me] = D.rig.localToWorld(p.clone()); const kind = D.beer ? 'beers' : items()[D.item].s, cup = kind === 'keg' || kind === 'partycups', bottle = BOTTLED.has(kind), tilt = ease((c - 4.6) / 0.5) * (1 - ease((c - 5.8) / 0.5)), lean = bottle ? -0.75 * up - 0.75 * tilt : -tilt;
      if (bottle) { const lip = V(0, NECK, 0).applyQuaternion(Q(lean)); p.copy(V(s * 0.1 * S, F.hip.y + 0.14 * S, F.hip.z + (D.sit ? 0.2 : 0.15) * S)).lerp(via(F.mouth, D).add(V(0, -0.015, -0.035)).sub(lip), up); h[me] = D.rig.localToWorld(p.clone()); } // the neck, not the hand, goes to the mouth
      return { h, lean: -0.05 * tilt, fast: 9, after: (ends) => { const m = hold(D, 'drink', () => { const g = new THREE.Group(), col = paint(DRINK[kind]); if (bottle) g.add(mesh(buildShape('beers', 2.5, 9.2, 2.5, DRINK[kind]).translate(0, 0.14 - 9.2 * INCH, 0))); else if (cup) g.add(mesh(new THREE.CylinderGeometry(0.045, 0.03, 0.115, 18, 1, true), Object.assign(col, { side: THREE.DoubleSide }))); else g.add(mesh(new THREE.CylinderGeometry(0.033, 0.033, 0.105, 18), col), mesh(new THREE.CylinderGeometry(0.026, 0.033, 0.01, 18).translate(0, 0.057, 0), paint('#c9ced2')), mesh(new THREE.CylinderGeometry(0.033, 0.026, 0.008, 18).translate(0, -0.056, 0), paint('#c9ced2'))); return g; }); m.position.copy(D.rig.localToWorld(ends[me].clone().add(V(0, 0.015, 0.045)))); m.quaternion.copy(D.rig.getWorldQuaternion(new THREE.Quaternion())).multiply(Q(lean)); } };
    },
    eat(D, dt) {
      const { F } = D, me = within(D.id, D.c).x < 0 ? 0 : 1, n = D.beat = (D.beat ?? rnd(-1, 1)) + dt, c = n % 6.5, low = D.rig.localToWorld(F.idle[me].clone()), mouth = D.rig.localToWorld(via(F.mouth, D).add(V(0, -0.015, 0.03))), dip = D.c.clone().add(V(0, 0.02 + 0.015 * Math.sin(n * 9), 0)), a = ease((c - 0.3) / 0.8), b = ease((c - 1.8) / 0.8), z = ease((c - 3) / 0.9), h = [null, null]; if (c > 0.3 && c < 3.9) h[me] = low.clone().lerp(dip, a).lerp(mouth, b).lerp(low, z); const has = c > 1.5 && c < 2.9 ? 1 : 0;
      return { h, lean: 0.02, look: c < 2 && c > 0.2 ? D.c : null, fast: 10, after: (ends) => { D.crumb = near(D.crumb || 0, has, 18, dt); const m = hold(D, 'bite', () => mesh(new THREE.SphereGeometry(0.02, 10, 6).scale(1, 0.35, 0.8), paint(items()[D.item].s === 'cookies' ? '#4a2f20' : '#eab54d')), D.crumb); m.position.copy(D.rig.localToWorld(ends[me].clone())).add(V(0, 0.035, 0)); } };
    },
  };
  function hold(D, name, make, size = 1) { // something in their hands, made the first time it is asked for
    const l = (D.props ||= {}); if (!l[name]) { const m = make(); m.traverse((q) => { q.raycast = () => {}; }); m.scale.setScalar(1e-3); D.rig.parent.parent.add(m); l[name] = { m, k: 0 }; } l[name].want = size; return l[name].m;
  }
  /* Dancing: the hips lead, the knees bend to keep the feet on the floor, and everyone hears the same beat */
  function dancePose(D, m, k) { // k: how far into it they are
    const { F, rig } = D, S = F.S, ry = m.ry * k, off = V(...m.off).multiplyScalar(S * k); D.legs ||= bendyLegs(rig.children[0].geometry, S, F.hip.y); rig.children[0].frustumCulled = false;
    rig.position.add(off.clone().applyAxisAngle(UP, D.r + m.spin * k)); rig.rotation.y = D.r + m.spin * k + ry; rig.updateWorldMatrix(true, false); D.legs(m.feet.map((f) => V(...f).multiplyScalar(S * k).sub(off).applyAxisAngle(UP, -ry)), (m.turn || 0) * k - ry);
  }
  const at0 = (id) => things.get(id).obj.quaternion;
  function spatula(D) { const g = new THREE.Group(), steel = paint('#c3c8cc'), dark = paint('#1d1e21'), blade = mesh(new THREE.BoxGeometry(0.078, 0.003, 0.092).rotateX(0.7), steel), neck = mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.2, 8).rotateX(PI / 2).translate(0, 0, 0.12), steel), grip = mesh(new THREE.CylinderGeometry(0.011, 0.009, 0.13, 10).rotateX(PI / 2).translate(0, 0, 0.285), dark); g.add(blade, neck, grip); g.traverse((m) => { m.raycast = () => {}; }); D.rig.parent.parent.add(g); return g; }

  /* ---------- One person ---------- */
  function start(id, a) {
    const o = items()[id], t = things.get(id), base = t.obj.children[0], F = limbs(o), rig = new THREE.Group(), torso = new THREE.Group(), mk = (g, to) => { const m = mesh(g, base.material); to.add(m); return m; };
    mk(F.legs, rig); mk(F.torso.translate(-F.hip.x, -F.hip.y, -F.hip.z), torso); torso.position.copy(F.hip); rig.add(torso); const arms = [0, 1].map((i) => [mk(F.upper[i], rig), mk(F.fore[i], rig)]), D = { ...a, id, F, rig, torso, arms, base, key: t.key, sit: !!o.f, bb: o.bb || 0, da: o.da || 0, hand: F.idle.map((v) => v.clone()), turn: new THREE.Quaternion(), lean: 0, tw: 0, up: 0, off: V(), r: 0, t: 0, was: place(id, a.item, a.hoop) };
    base.visible = false; t.obj.add(rig); if (D.seat) D.stood = at(D.seat).clone(); if (D.spot) { D.to = within(id, D.spot.p).setY(0); D.toR = turnTo(Math.atan2(D.spot.look.x - D.spot.p.x, D.spot.look.z - D.spot.p.z) - facing(id)); }
    if (D.prop) { const c = D.c, w = D.prop === 'laptop' ? [12.5, 9, 13] : [13, 1, 5], m = (D.gear = mesh(buildShape(D.prop, ...w, '#3a3c41'))); m.raycast = () => {}; m.rotation.y = Math.atan2(at(id).x - c.x, at(id).z - c.z); if (D.item && DESKS.has(items()[D.item].s)) { const q = facing(D.item); m.rotation.y = q + Math.round(turnTo(m.rotation.y - q) / (PI / 2)) * (PI / 2); } m.position.copy(c); m.position.y -= 0.03; if (D.prop === 'laptop') m.position.addScaledVector(V(Math.sin(m.rotation.y), 0, Math.cos(m.rotation.y)), 0.01); m.scale.setScalar(1e-3); t.obj.parent.add(m); }
    all.set(id, D);
  }
  const place = (id, item, also) => [id, item, also].filter((k) => k && things.has(k)).map((k) => { const p = at(k); return [p.x, p.y, p.z, facing(k)].map((v) => v.toFixed(3)).join(); }).join('|');
  /* The chair somebody sits on goes along while they use a desk. Moved by anyone else, it is left alone. */
  function roll(D, off) { const p = D.seat && things.has(D.seat) && at(D.seat); if (!p) return; if (p.distanceTo(D.put || D.stood) > 1e-4) { D.seat = null; return; } p.copy(D.stood).add(off.clone().applyAxisAngle(UP, facing(D.id))); D.put = p.clone(); }
  function drop(D) { roll(D, V()); const t = things.get(D.id); if (t) { t.obj.remove(D.rig); if (D.base.parent === t.obj && !busy(D.id)) D.base.visible = true; } D.rig.traverse((m) => { if (m.isMesh) m.geometry.dispose(); }); for (const g of [D.tool, D.gear, ...Object.values(D.props || {}).map((q) => q.m)]) if (g) { g.parent?.remove(g); g.traverse((m) => m.geometry?.dispose()); } leave(D); all.delete(D.id); }
  function leave(D) { const st = stages.get(D.item); if (st) { st.users.delete(D); if (D.b) { D.b.held = false; if (!D.b.air) D.b.m.position.copy(D.b.p); } } }
  const asked = new Map(), ask = (id) => { const D = all.get(id); if (!D) return true; if (['warm', 'sip', 'eat'].includes(D.k)) { asked.set(id, clock + 1.5); stop(D); } return false; };
  function stop(D) { if (D.ending) return; D.ending = true; D.end = 0; leave(D); D.b = null; }
  function act(D, dt) {
    const { F, rig } = D; D.t += dt; if (D.ending) D.end += dt;
    const goal = D.ending || !D.to ? V() : D.to, r = D.ending || !D.to ? 0 : D.toR, k = D.ending ? 9 : 4.5; D.off.lerp(goal, 1 - Math.exp(-dt * k)); D.r = near(D.r, r, k, dt); const left = D.off.distanceTo(goal); rig.position.copy(D.off); if (D.seat) roll(D, D.off); rig.position.y = D.sit ? 0 : Math.min(0.02, left * 0.12) * Math.abs(Math.sin(D.t * 11)); rig.rotation.y = D.r; rig.scale.copy(D.base.scale); rig.updateWorldMatrix(true, false);
    const here = !D.ending && left < 0.1 && Math.abs(D.r - r) < 0.25; if (here && !D.here) { D.here = true; if (PLAYED.has(D.k)) stage(D.item).users.add(D); } const p = here ? ACTS[D.k](D, dt) : { h: [], lean: 0, fast: 9 }; if (!here && D.move) { D.mix = near(D.mix, 0, 11, dt); D.move.spin = turnTo(D.move.spin); dancePose(D, D.move, D.mix); }
    const aim = p.h.map((v) => v && rig.worldToLocal(v.clone())), look = p.look && rig.worldToLocal(p.look.clone()), dir = look ? clamp(Math.atan2(look.x - F.hip.x, look.z - F.hip.z), -1, 1) : 0; let lean = p.lean || 0, reach = 0; const up = V(0, 1, 0);
    for (const i of [0, 1]) if (aim[i]) { const s = F.shoulder[i].clone().sub(F.hip).applyQuaternion(Q(lean, dir * 0.6).multiply(Q(F.sit * D.up))).add(F.hip); reach = Math.max(reach, (aim[i].distanceTo(s) - (F.L1 + F.L2) * 0.93) / (0.27 * F.S)); } if (!p.turn) lean += clamp(reach, 0, 0.62);
    D.lean = near(D.lean, here ? lean : 0, D.ending ? 11 : 4.5, dt); D.tw = near(D.tw, here ? dir * 0.6 : 0, D.ending ? 11 : 4, dt); D.up = near(D.up, D.ending || F.sit > 0.3 ? 0 : 1, 5, dt); D.turn.setFromAxisAngle(V(Math.cos(dir), 0, -Math.sin(dir)), D.lean).multiply(Q(0, D.tw)).multiply(Q(F.sit * D.up)); if (D.move) D.turn.multiply(Q().slerp(p.turn || Q(D.move.bend, D.move.twist, D.move.tip), D.mix)); D.torso.quaternion.copy(D.turn);
    D.warm = near(D.warm || 0, here ? 1 : 0, 3, dt); for (const i of [0, 1]) { const to = aim[i] || via(F.idle[i], D); D.hand[i].lerp(to, 1 - Math.exp(-dt * (aim[i] ? 3.5 + (p.fast - 3.5) * D.warm : D.ending ? 11 : 5))); if (F.lap?.length) clear(D, D.hand[i], F.thick); }
    const ends = [bend(D, 0), bend(D, 1)]; p.after?.(ends); for (const q of Object.values(D.props || {})) { q.k = near(q.k, D.ending ? 0 : q.want, D.ending ? 16 : 11, dt); q.m.scale.setScalar(Math.max(1e-3, q.k)); } if (D.gear) { D.size = near(D.size || 0, D.ending ? 0 : 1, 9, dt); D.gear.scale.setScalar(Math.max(1e-3, D.size)); } if (D.ending && D.tool) { D.size = near(D.size, 0, 14, dt); D.tool.scale.setScalar(Math.max(1e-3, D.size)); }
    for (const m of rig.children) if (m.isMesh) m.material = D.base.material; D.torso.children[0].material = D.base.material; if (D.ending && D.end > 0.55) drop(D);
  }
  const PLAYED = new Set(['foos', 'cook', 'pong', 'box', 'lift', 'pad', 'ball']);

  /* Once a frame, after the smokers. True while somebody in view is busy. */
  function step(dt, cam) {
    const l = items(); let live = false; clock += dt; if (calm.matches) return false; eye.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const D of [...all.values()]) { const t = things.get(D.id), o = l[D.id], q = l[D.item]; if (!t || !o || !seen(D.id) || busy(D.id) || t.key !== D.key || D.base.parent !== t.obj || !q || !things.has(D.item)) { drop(D); continue; } if (!D.ending && (still(D.id) || still(D.item) || (o.bb || 0) !== D.bb || (o.da || 0) !== D.da || (D.seat && still(D.seat)) || !seen(D.item) || (o.jo && !wants(D.id)) || place(D.id, D.item, D.hoop) !== D.was || (D.hoop && (!l[D.hoop] || !seen(D.hoop) || still(D.hoop))) || ((D.k === 'warm' || D.beer) && !lit(D.item)) || ((D.turns || D.beer) && beerTurn(D.id) !== !!D.beer))) stop(D); }
    for (const D of all.values()) if (!D.ending && (D.look = (D.look ?? 1.5) - dt) < 0) { D.look = 1.5; if (D.k === 'ball' && D.hoop) continue; const a = find(D.id); if (a?.k === 'ball' && (D.k === 'ball' ? a.hoop : a.d < D.d)) stop(D); } // a ball or a hoop was put down next to them meanwhile
    for (const st of [...stages.values()]) { const t = things.get(st.id); if (!t || !l[st.id] || t.key !== st.key || st.base.parent !== t.obj) { for (const D of [...st.users]) drop(D); shut(st); } }
    for (const id in l) if (person(l[id]) && (!l[id].jo || wants(id)) && !all.has(id) && !(asked.get(id) > clock) && things.has(id) && seen(id) && !busy(id) && !still(id) && things.get(id).obj.scale.x > 0.99) { const a = find(id); looked.delete(id); if (a) start(id, a); }
    for (const D of [...all.values()]) { ball.center.copy(at(D.id)); ball.center.y += 0.8; if (!eye.intersectsSphere(ball) && !D.ending) continue; live = true; act(D, dt); }
    for (const st of [...stages.values()]) { live = true; run(st, dt); }
    return live;
  }
  /* How far someone has stepped from where they were put (metres and degrees), and an instant end to it when they are picked up. */
  const shift = (id) => { const D = all.get(id); if (!D) return null; const v = D.off.clone().applyAxisAngle(UP, facing(id)); return { x: v.x, z: v.z, r: (D.r * 180) / PI }; }, lift = (id) => { const s = shift(id); if (s) { drop(all.get(id)); looked.delete(id); } return s; };
  const court = (id) => { // for the switch: is there a hoop or a ball to play with, and are they playing
    const l = items(), o = l[id]; if (!person(o) || o.f || !things.has(id)) return null; const P = at(id), y = floor(id), h = hoopFor(P, y), b = Object.keys(l).some((k) => HOOPS(l[k]) && things.has(k) && seen(k) && flat(P, at(k)) < 1.5 && Math.abs(floor(k) - y) < 0.3); return h || b ? { on: o.bb ? o.bb === 1 : b || flat(P, h.c) <= FT6 } : null;
  };
  return { step, wants, court, ask, shift, lift, spots: (id) => { const o = items()[id], f = o && things.has(id) && SPOTS[GAME(o)]; return f ? f(id, o).map((s) => s.p && { x: s.p.x, z: s.p.z, look: at(id) }).filter(Boolean) : []; }, now: () => [...all.values()].map((D) => ({ id: D.id, k: D.k, item: D.item, here: !!D.here, ending: !!D.ending, off: D.off.length(), prop: D.prop, lean: D.lean, hands: D.hand.map((v) => D.rig.localToWorld(v.clone()).toArray()) })), stages: () => [...stages.values()].map((s) => ({ id: s.id, open: s.open, ball: s.ball?.position.toArray(), food: s.food?.map((b) => [b.up, ...b.done, b.grow, b.m.position.y]) })) };
}
