/* The Subway Frame for the 14 Harrison 3D tab: a 10 inch screen on a stand, drawn like the real one's page. Your photos fade past on the left; the clock and the trains are on the right.
   The clock is real. The train times are made up: a steady gap for each line, counting down with the clock. */
import * as THREE from 'three';
import { INCH, frameScreen } from './h3d-furniture.js';

const W = 1280, H = 800, LEFT = 768, FADE = 0.7, SLIDE = 12, NEAR = 9, FONT = '-apple-system, "SF Pro Display", Roboto, "Helvetica Neue", Arial, sans-serif';
const LINES = [['L', '#a7a9ac', 'Manhattan', 'Morgan Av', 6, 2], ['L', '#a7a9ac', 'Canarsie', 'Morgan Av', 6, 5], ['J', '#996633', 'Manhattan', 'Flushing Av', 9, 4], ['M', '#ff6319', 'Manhattan', 'Flushing Av', 11, 1]]; // the stations nearest this apartment; minutes between trains, and where in that gap it starts
const NY = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long', month: 'long', day: 'numeric', hour: 'numeric', minute: '2-digit' });
export const isFrame = (o) => !!o && o.s === 'subwayframe' && !o.m;

export function makeFrames({ scene, items, things, seen, picsOf, phone, kick }) {
  const all = new Map(), shots = new Map(), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), at = new THREE.Vector3(), ball = new THREE.Sphere(at, 0.2), k = phone ? 0.5 : 1; let timer = 0;
  const shot = (id) => { let s = shots.get(id); if (!s) { shots.set(id, (s = { im: null })); const im = new Image(); im.onload = () => { const c = document.createElement('canvas'), s1 = 20 / Math.max(im.width, im.height); c.width = Math.max(1, Math.round(im.width * s1)); c.height = Math.max(1, Math.round(im.height * s1)); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); s.blur = c; s.im = im; for (const A of all.values()) A.stale = true; kick(); }; im.onerror = () => shots.delete(id); im.src = '/api/photo/' + id; } return s; };
  const text = (g, s, x, y, size, weight, color, align = 'left') => { g.font = `${weight} ${size}px ${FONT}`; g.fillStyle = color; g.textAlign = align; g.fillText(s, x, y); };
  const box = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

  function slide(g, id, now) { // a photo with its own blurred colors around it, or the date when there are none
    const s = id && shot(id); g.fillStyle = '#15151b'; g.fillRect(0, 0, LEFT, H); if (id && !s.im) return;
    if (!s) { text(g, `${now.weekday},`, LEFT / 2, 350, 54, 700, '#fff', 'center'); text(g, `${now.month} ${now.day}`, LEFT / 2, 412, 54, 700, '#fff', 'center'); text(g, 'Send a photo or message from your phone', LEFT / 2, 510, 24, 400, '#7c7c82', 'center'); return; }
    const { width: w, height: h } = s.im, big = Math.max(LEFT / w, H / h) * 1.2, fit = Math.min((LEFT - 52) / w, (H - 52) / h); g.drawImage(s.blur, (LEFT - w * big) / 2, (H - h * big) / 2, w * big, h * big); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, 0, LEFT, H);
    g.save(); box(g, (LEFT - w * fit) / 2, (H - h * fit) / 2, w * fit, h * fit, 22); g.clip(); g.drawImage(s.im, (LEFT - w * fit) / 2, (H - h * fit) / 2, w * fit, h * fit); g.restore();
  }
  function trains(g, now, minute) {
    g.fillStyle = '#0b0b0d'; g.fillRect(LEFT, 0, W - LEFT, H); text(g, `${now.hour}:${now.minute}`, LEFT + 24, 58, 60, 700, '#fff'); text(g, `${now.month.slice(0, 3)} ${now.day}`, W - 22, 58, 36, 600, '#98989f', 'right');
    LINES.forEach(([line, color, to, stop, gap, from], i) => {
      const y = 94 + i * 176, h = 164, mid = y + h / 2, x = LEFT + 14; g.fillStyle = '#18181c'; box(g, x, y, W - LEFT - 28, h, 24); g.fill(); g.fillStyle = color; g.beginPath(); g.arc(x + 56, mid, 38, 0, 7); g.fill(); text(g, line, x + 56, mid + 15, 43, 800, '#fff', 'center');
      text(g, to, x + 110, mid - 2, 26, 600, '#fff'); text(g, stop, x + 110, mid + 24, 18, 500, '#8e8e93'); const m = (gap - ((minute + from) % gap)) % gap;
      text(g, m ? m : 'Now', W - 164, mid + (m ? 27 : 15), m ? 78 : 40, 700, m <= 1 ? '#ffb000' : '#fff', 'right'); text(g, m + gap, W - 90, mid + 27, 54, 600, 'rgba(255,255,255,.72)', 'right'); text(g, m + gap * 2, W - 32, mid + 27, 38, 600, 'rgba(255,255,255,.56)', 'right');
    });
  }
  function draw(A, l, minute) {
    const g = A.g, now = Object.fromEntries(NY.formatToParts(new Date()).map((p) => [p.type, p.value])); g.setTransform(k, 0, 0, k, 0, 0); slide(g, l[A.i], now);
    if (A.fade < 1 && l.length > 1) { g.save(); g.globalAlpha = 1 - A.fade; const was = A.c2.getContext('2d'); was.setTransform(k, 0, 0, k, 0, 0); slide(was, l[(A.i + l.length - 1) % l.length], now); g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(A.c2, 0, 0); g.restore(); g.setTransform(k, 0, 0, k, 0, 0); }
    trains(g, now, minute); A.map.needsUpdate = true; A.stale = false; A.minute = minute;
  }
  const canvas = (w) => Object.assign(document.createElement('canvas'), { width: w * k, height: H * k });
  function make() { const c = canvas(W), map = new THREE.CanvasTexture(c), m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ map, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8; m.raycast = () => {}; m.matrixAutoUpdate = false; scene.add(m); return { m, map, g: c.getContext('2d'), c2: canvas(LEFT), i: 0, fade: 1, left: SLIDE, key: '', pics: '', stale: true, minute: -1 }; }
  const drop = (id, A) => { scene.remove(A.m); A.m.geometry.dispose(); A.m.material.dispose(); A.map.dispose(); all.delete(id); };

  /* Once a frame. True while photos are fading where you can see it. Between fades it sleeps, and wakes itself for the next photo or the next minute. */
  function step(dt, cam) {
    const l = items(), t = performance.now(); let live = false, wake = Infinity; for (const id in l) if (isFrame(l[id]) && !all.has(id) && things.has(id)) all.set(id, make());
    if (!all.size) return false; eye.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); const minute = Math.floor(Date.now() / 60000);
    for (const [id, A] of all) {
      const o = l[id], obj = things.get(id)?.obj; if (!isFrame(o) || !obj) { drop(id, A); continue; } A.m.visible = seen(id); if (!A.m.visible) continue;
      const key = [o.w, o.h, o.d].join(); if (A.key !== key) { A.key = key; const s = frameScreen(o.w * INCH, o.h * INCH, o.d * INCH); A.m.geometry.dispose(); A.m.geometry = new THREE.PlaneGeometry(s.w, s.h).rotateX(s.tilt).translate(0, s.y, s.z); }
      obj.updateWorldMatrix(true, false); A.m.matrix.copy(obj.matrixWorld); A.m.matrixWorldNeedsUpdate = true; at.set(0, (o.h * INCH) / 2, 0).applyMatrix4(obj.matrixWorld); ball.radius = Math.hypot(o.w, o.h) * INCH; if (at.distanceTo(cam.position) > NEAR || !eye.intersectsSphere(ball)) { if (A.minute < 0) draw(A, picsOf(o), minute); continue; }
      const p = picsOf(o); if (A.pics !== p.join()) { A.pics = p.join(); A.i = Math.max(0, p.length - 1); A.fade = 1; A.next = t + SLIDE * 1000; A.stale = true; } // a photo you just added shows first
      if (p.length > 1 && A.fade === 1 && t >= A.next) { const n = (A.i + 1) % p.length; if (shot(p[n]).im) { A.i = n; A.fade = 0; } else A.next = t + 1000; }
      if (A.fade < 1) { A.fade = Math.min(1, A.fade + dt / FADE); A.stale = true; if (A.fade < 1) live = true; else A.next = t + SLIDE * 1000; } if (A.stale || A.minute !== minute) draw(A, p, minute);
      wake = Math.min(wake, 60050 - (Date.now() % 60000), p.length > 1 ? Math.max(50, A.next - t) : Infinity);
    }
    clearTimeout(timer); if (!live && wake < Infinity) timer = setTimeout(kick, wake); return live;
  }
  return { step, now: () => [...all].map(([id, A]) => ({ id, on: A.m.visible, i: A.i, fade: A.fade, minute: A.minute, c: A.g.canvas })) };
}
