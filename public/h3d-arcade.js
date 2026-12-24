/* The arcade machine's screen for the 14 Harrison 3D tab: a small space shooter that plays by itself, with "insert coin" blinking until someone stands at the machine.
   Each machine draws its own 96 x 66 picture about 15 times a second, and only while you are close enough to see it. */
import * as THREE from 'three';
import { INCH } from './h3d-furniture.js';

const W = 96, H = 66, NEAR = 14, TICK = 1 / 15, COLS = 7, ROWS = 3, GAP = 10;
const FOES = [['00100100', '00011000', '00111100', '01011010', '11111111', '10100101'], ['00111100', '01111110', '11011011', '11111111', '00100100', '01000010'], ['00011000', '00111100', '01111110', '11011011', '01111110', '10100101']], HUES = ['#ff5fa2', '#ffd45e', '#58d17a', '#4aa8ff', '#ff8a3d', '#b98cff'];
const SHIP = ['000010000', '000111000', '011111110', '111111111'];
const GLYPHS = { I: '111010010010111', N: '110101101101101', S: '011100010001110', E: '111100110100111', R: '110101110101101', T: '111010010010010', C: '011100100100011', O: '010101101101010', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010', 9: '010101011001110' };

function game() { // its own little world: the wave, the ship, shots and sparks
  const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), stars = Array.from({ length: 22 }, () => [Math.random() * W, Math.random() * H, 0.15 + Math.random() * 0.5]);
  let foes, wave = 0, ship = W / 2, shots = [], bombs = [], bits = [], score = 0, dir = 1, n = 0, wait = 0;
  const fresh = () => { foes = Array.from({ length: COLS * ROWS }, (_, i) => ({ x: 14 + (i % COLS) * GAP, y: 11 + Math.floor(i / COLS) * 8, k: Math.floor(i / COLS) })); dir = 1; wave++; }; fresh();
  const art = (l, px, py) => l.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] === '1') x.fillRect(Math.round(px) + i, Math.round(py) + j, 1, 1); }), wide = (s) => s.length * 4 - 1;
  const text = (s, px, py) => { for (const ch of s) { const g = GLYPHS[ch]; if (g) for (let i = 0; i < 15; i++) if (g[i] === '1') x.fillRect(px + (i % 3), py + Math.floor(i / 3), 1, 1); px += 4; } };
  const burst = (px, py, h) => { for (let i = 0; i < 9; i++) { const a = Math.random() * 6.283, v = 0.4 + Math.random() * 1.3; bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 9, h }); } };
  function step() {
    n++; if (!foes.length && ++wait > 16) { wait = 0; bombs = []; fresh(); }
    if (foes.some((f) => (dir > 0 ? f.x > W - 12 : f.x < 4))) { dir = -dir; for (const f of foes) f.y += 2; } if (foes.some((f) => f.y > H - 22)) { for (const f of foes) f.y -= 24; } // too close: they start over from the top
    for (const f of foes) f.x += dir * (0.32 + 0.05 * (COLS * ROWS - foes.length));
    const aim = foes.reduce((a, f) => (!a || Math.abs(f.x + 4 - ship) < Math.abs(a.x + 4 - ship) ? f : a), null), threat = bombs.find((b) => b.y > H - 26 && Math.abs(b.x - ship) < 6); // dodges what falls, else lines up a shot
    const want = threat ? (threat.x > ship ? -1 : 1) : aim ? Math.max(-1, Math.min(1, (aim.x + 4 + dir * 4 - ship) / 4)) : (W / 2 - ship) / 20; ship = Math.max(6, Math.min(W - 6, ship + want * 1.7));
    if (n % 7 === 0 && foes.length) shots.push({ x: ship, y: H - 14 }); if (n % 23 === 0 && foes.length) { const f = foes[Math.floor(Math.random() * foes.length)]; bombs.push({ x: f.x + 4, y: f.y + 6 }); }
    for (const s of shots) { s.y -= 3.4; const i = foes.findIndex((f) => s.x >= f.x - 1 && s.x <= f.x + 8 && s.y <= f.y + 6 && s.y >= f.y - 3); if (i >= 0) { const f = foes[i]; burst(f.x + 4, f.y + 3, HUES[(f.k + wave) % HUES.length]); foes.splice(i, 1); s.y = -9; score = (score + 10 * (ROWS - f.k)) % 100000; } }
    for (const b of bombs) b.y += 1.3; for (const b of bits) { b.x += b.vx; b.y += b.vy; b.t--; } shots = shots.filter((s) => s.y > 0); bombs = bombs.filter((b) => b.y < H - 4); bits = bits.filter((b) => b.t > 0); for (const s of stars) { s[1] += s[2]; if (s[1] > H) { s[1] = 0; s[0] = Math.random() * W; } }
  }
  function paint(played) {
    x.fillStyle = '#070b1c'; x.fillRect(0, 0, W, H); x.fillStyle = '#5b6aa8'; for (const s of stars) x.fillRect(s[0] | 0, s[1] | 0, 1, 1);
    for (const f of foes) { x.fillStyle = HUES[(f.k + wave) % HUES.length]; art(FOES[f.k], f.x, f.y + (n % 14 < 7 ? 0 : 1)); }
    x.fillStyle = '#fff6b0'; for (const s of shots) x.fillRect(s.x | 0, s.y | 0, 1, 4); x.fillStyle = '#ff6b5a'; for (const b of bombs) x.fillRect(b.x | 0, b.y | 0, 1, 3); for (const b of bits) { x.fillStyle = b.h; x.fillRect(b.x | 0, b.y | 0, 1, 1); }
    x.fillStyle = '#7fe3ff'; art(SHIP, ship - 4, H - 10); x.fillStyle = '#ffffff'; text(String(score).padStart(5, '0'), 3, 2);
    if (!played && n % 22 < 14) { const s = 'INSERT COIN', l = Math.round((W - wide(s)) / 2); x.fillStyle = '#070b1c'; x.fillRect(l - 2, 45, wide(s) + 4, 9); x.fillStyle = '#ffd45e'; text(s, l, 47); }
  }
  for (let i = 0; i < 40; i++) step(); paint(false); return { c, step, paint };
}

export function makeArcade({ scene, items, things, seen }) {
  const all = new Map(), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 0.6);
  const glass = (o) => { const w = o.w * INCH, h = o.h * INCH, d = o.d * INCH; return new THREE.PlaneGeometry(w * 0.8 - 0.012, h * 0.21 - 0.012).translate(0, 0, 0.013).rotateX(-0.28).translate(0, h * 0.735, d * 0.085); }; // on the panel that `arcade` in h3d-furniture.js draws
  const drop = (id, A) => { scene.remove(A.m); A.m.geometry.dispose(); A.m.material.map.dispose(); A.m.material.dispose(); all.delete(id); };
  /* Once a frame. played(id): is someone at it. True while a game is moving where you can see it. */
  function step(dt, cam, played) {
    const l = items(); let live = false; for (const id in l) if (l[id].s === 'arcade' && !l[id].m && !all.has(id) && things.has(id)) {
      const G = game(), t = new THREE.CanvasTexture(G.c); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.NearestFilter; const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map: t, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }));
      m.raycast = () => {}; m.matrixAutoUpdate = false; scene.add(m); all.set(id, { m, G, t, due: Math.random() * TICK, key: '' });
    }
    if (!all.size) return false; m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); eye.setFromProjectionMatrix(m4);
    for (const [id, A] of all) {
      const o = l[id], obj = things.get(id)?.obj; if (!o || o.s !== 'arcade' || o.m || !obj) { drop(id, A); continue; } A.m.visible = seen(id); if (!A.m.visible) continue;
      const key = [o.w, o.h, o.d].join(); if (A.key !== key) { A.key = key; A.m.geometry.dispose(); A.m.geometry = glass(o); }
      obj.updateWorldMatrix(true, false); A.m.matrix.copy(obj.matrixWorld); A.m.matrixWorldNeedsUpdate = true; ball.center.set(0, o.h * INCH * 0.735, 0).applyMatrix4(obj.matrixWorld);
      if (ball.center.distanceTo(cam.position) > NEAR || !eye.intersectsSphere(ball)) continue; live = true; A.due -= dt; if (A.due > 0) continue; A.due = Math.max(0, A.due + TICK); A.G.step(); A.G.paint(played(id)); A.t.needsUpdate = true;
    }
    return live;
  }
  return { step, now: () => [...all].map(([id, A]) => ({ id, on: A.m.visible, at: A.m.matrix.elements.slice(12, 15), size: A.key, art: A.G.c.toDataURL() })) };
}
