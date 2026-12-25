/* Music lights for the 14 Harrison 3D tab: a framed picture turned into a light box. Rows of LEDs behind white acrylic show bars that jump with a beat, blue at the bottom up to red.
   The page can't hear what is playing, so the beat is made up: a kick on every beat, a snare on every other one, small sounds in between. */
import * as THREE from 'three';
import { INCH, artSpots } from './h3d-furniture.js';

const BARS = 11, NEAR = 20, BEAT = 60 / 118;
const VERT = 'varying vec2 v; void main() { v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
/* The acrylic blurs the LEDs, so bars have soft sides and soft tops. */
const FRAG = `uniform float bars[${BARS}]; varying vec2 v;
vec3 hue(float y) { vec3 c = mix(vec3(0.004, 0.11, 0.19), vec3(0.06, 0.22, 0.2), smoothstep(0.02, 0.24, y)); c = mix(c, vec3(0.32, 0.29, 0.085), smoothstep(0.2, 0.45, y)); c = mix(c, vec3(0.66, 0.32, 0.05), smoothstep(0.4, 0.62, y)); c = mix(c, vec3(0.62, 0.13, 0.035), smoothstep(0.6, 0.82, y)); return mix(c, vec3(0.5, 0.045, 0.03), smoothstep(0.8, 1.0, y)); }
void main() { float x = v.x * ${BARS}.0, lit = 0.0; for (int i = 0; i < ${BARS}; i++) { float a = float(i), w = smoothstep(a - 0.16, a + 0.16, x) * (1.0 - smoothstep(a + 0.84, a + 1.16, x)); if (i == 0) w = 1.0 - smoothstep(0.84, 1.16, x); if (i == ${BARS - 1}) w = smoothstep(a - 0.16, a + 0.16, x); lit += w * (1.0 - smoothstep(bars[i] - 0.09, bars[i] + 0.06, v.y)); }
  gl_FragColor = vec4(mix(vec3(0.0035, 0.002, 0.0015), hue(v.y) * 1.25, clamp(lit, 0.0, 1.0)), 1.0);
  #include <colorspace_fragment>
}`;

export const hasMusic = (o) => o.s === 'frame' && !o.m && !!o.mu;

export function makeMusic({ scene, items, things, seen }) {
  const all = new Map(), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), at = new THREE.Vector3(), ball = new THREE.Sphere(at, 1), calm = matchMedia('(prefers-reduced-motion: reduce)'), bars = Array.from({ length: BARS }, (_, i) => 0.35 + 0.3 * Math.sin(i * 1.9)); let t = 0, n = -1;
  function play(dt) { // one tune for all of them, so two panels move together
    t += dt; const k = Math.floor(t / (BEAT / 2)); if (k !== n) { n = k; const kick = k % 2 === 0, snare = k % 4 === 2; for (let i = 0; i < BARS; i++) { const low = 1 - i / (BARS - 1), hit = (kick ? 0.72 * low ** 1.4 : 0) + (snare ? 0.6 * Math.exp(-(((i - 5) / 2.2) ** 2)) : 0) + (0.2 + 0.55 * Math.random() ** 1.6); goal[i] = Math.min(0.97, Math.max(0.14, hit)); } }
    for (let i = 0; i < BARS; i++) { if (goal[i] > bars[i]) { bars[i] += (goal[i] - bars[i]) * Math.min(1, dt * 18); if (goal[i] - bars[i] < 0.03) goal[i] = 0; } else bars[i] = Math.max(0.12, bars[i] - dt * 0.75); }
  }
  const goal = new Array(BARS).fill(0), drop = (id, A) => { scene.remove(A.m); A.m.geometry.dispose(); A.m.material.dispose(); all.delete(id); };
  /* Once a frame. True while one is playing where you can see it. */
  function step(dt, cam) {
    const l = items(); let live = false;
    for (const id in l) if (hasMusic(l[id]) && !all.has(id) && things.has(id)) { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.ShaderMaterial({ uniforms: { bars: { value: bars } }, vertexShader: VERT, fragmentShader: FRAG, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); m.raycast = () => {}; m.matrixAutoUpdate = false; scene.add(m); all.set(id, { m, key: '' }); }
    if (!all.size) return false; eye.setFromProjectionMatrix(m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const [id, A] of all) {
      const o = l[id], obj = things.get(id)?.obj; if (!o || !hasMusic(o) || !obj) { drop(id, A); continue; } A.m.visible = seen(id); if (!A.m.visible) continue;
      const key = [o.w, o.h, o.d].join(); if (A.key !== key) { A.key = key; const [x, y, w, h] = artSpots(o.s, o.w * INCH, o.h * INCH)[0]; A.m.geometry.dispose(); A.m.geometry = new THREE.PlaneGeometry(w, h).translate(x, y, o.d * INCH * 0.3 + 0.001 /* set into the trim */); }
      obj.updateWorldMatrix(true, false); A.m.matrix.copy(obj.matrixWorld); A.m.matrixWorldNeedsUpdate = true; at.set(0, (o.h * INCH) / 2, 0).applyMatrix4(obj.matrixWorld); ball.radius = (Math.hypot(o.w, o.h) * INCH) / 2;
      if (at.distanceTo(cam.position) < NEAR && eye.intersectsSphere(ball)) live = true;
    }
    if (live && !calm.matches) play(dt); return live && !calm.matches;
  }
  return { step, now: () => [...all].map(([id, A]) => ({ id, on: A.m.visible, bars: [...bars] })) };
}
