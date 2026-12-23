/* Fire for the 14 Harrison 3D tab: moving flames and sparks over each lit fire pit, and the flicker its light has on everything around it.
   The flames are three soft cards per pit that turn to face you; the drawing card animates them, so a fire costs next to nothing. */
import * as THREE from 'three';
import { L } from './h3d-lamps.js';
import { INCH } from './h3d-furniture.js';

const NOISE = `float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y); }`;
const CARDS = [[0, 0, 1, 1], [-0.34, 0.16, 0.66, 0.7], [0.32, -0.14, 0.72, 0.78]]; // where each flame stands, how wide, how tall
const SPARKS = 14;

export function makeFire({ scene, items, things, seen }) {
  const all = new Map(), t = { value: 0 }, calm = matchMedia('(prefers-reduced-motion: reduce)'), eye = new THREE.Frustum(), m4 = new THREE.Matrix4(), ball = new THREE.Sphere(new THREE.Vector3(), 1.2);
  const flame = (up) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t, up },
    vertexShader: `attribute vec4 spot; attribute float seed; uniform float up; varying vec2 q; varying float s;
      void main() { q = vec2(position.x * 2.0, position.y); s = seed; vec3 side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), top = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
        float k = length(modelMatrix[0].xyz), h = length(modelMatrix[1].xyz); vec3 at = (modelMatrix * vec4(spot.x, 0.0, spot.y, 1.0)).xyz, rise = normalize(mix(vec3(0.0, 1.0, 0.0), top, 0.4));
        gl_Position = projectionMatrix * viewMatrix * vec4(at + side * position.x * 1.7 * spot.z * k + rise * position.y * spot.w * h * up, 1.0); }`,
    fragmentShader: `uniform float t; uniform float up; varying vec2 q; varying float s; ${NOISE}
      void main() { float y = q.y, lick = noise(vec2(q.x * 1.6 + s, y * 2.1 - t * 1.9 + s)) * 0.62 + noise(vec2(q.x * 3.7 - s, y * 4.6 - t * 3.3)) * 0.38;
        float x = q.x + (noise(vec2(s * 3.0, y * 1.5 - t * 1.3)) - 0.5) * 0.9 * y, wide = 0.78 * pow(max(0.0, 1.0 - y), 0.72) * smoothstep(-0.12, 0.2, y) + 0.001;
        float f = (1.0 - abs(x) / wide) + (lick - 0.55) * (0.5 + 1.7 * y); f *= smoothstep(0.0, 0.07, y); if (f <= 0.02) discard;
        vec3 c = mix(vec3(0.86, 0.16, 0.03), vec3(1.0, 0.5, 0.08), smoothstep(0.05, 0.5, f)); c = mix(c, vec3(1.0, 0.86, 0.42), smoothstep(0.5, 1.05, f * (1.15 - y * 0.75)));
        gl_FragColor = vec4(c, smoothstep(0.02, 0.4, f) * 0.92 * up); }` });
  const spark = (up) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t, up, px: { value: 600 } },
    vertexShader: `attribute float seed; uniform float t; uniform float up; uniform float px; varying float a;
      void main() { float life = fract(t * (0.16 + 0.16 * fract(seed * 7.3)) + seed), n = floor(t * (0.16 + 0.16 * fract(seed * 7.3)) + seed), r = fract(sin(seed * 91.7 + n * 12.9) * 4375.5), b = r * 6.283;
        vec3 p = vec3(cos(b) * 0.35 + sin(life * 7.0 + b) * 0.16 * life, life * 1.75, sin(b) * 0.35 + cos(life * 6.0 + b) * 0.16 * life); a = up * smoothstep(0.0, 0.06, life) * (1.0 - life) * step(0.35, r);
        vec4 v = modelViewMatrix * vec4(p, 1.0); gl_PointSize = clamp(0.011 * px / -v.z, 1.5, 9.0); gl_Position = projectionMatrix * v; }`,
    fragmentShader: 'varying float a; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; if (a <= 0.01 || r > 1.0) discard; gl_FragColor = vec4(1.0, 0.62, 0.2, a * (1.0 - r * r)); }' });
  const cards = new THREE.BufferGeometry(), v = [], spot = [], seed = [], idx = [];
  CARDS.forEach((c, i) => { for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { v.push(x, y, 0); spot.push(...c); seed.push(i * 4.7 + 1.3); } idx.push(...[0, 1, 2, 0, 2, 3].map((n) => n + i * 4)); });
  cards.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)).setAttribute('spot', new THREE.Float32BufferAttribute(spot, 4)).setAttribute('seed', new THREE.Float32BufferAttribute(seed, 1)).setIndex(idx);
  const dots = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SPARKS * 3), 3)).setAttribute('seed', new THREE.Float32BufferAttribute(Array.from({ length: SPARKS }, (_, i) => (i + 0.5) / SPARKS), 1));
  /* Once a frame. on(id): is it lit; power: how strongly its light shows. True while a fire is burning where you can see it. */
  function step(dt, cam, height, on, power) {
    const l = items(), lit = []; let live = false; m4.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); eye.setFromProjectionMatrix(m4); if (!calm.matches) t.value = (t.value + dt) % 3600;
    for (const id in l) if (l[id].s === 'firepit' && !l[id].m && !all.has(id) && things.has(id) && on(id)) {
      const up = { value: 0 }, g = new THREE.Group(), a = new THREE.Mesh(cards, flame(up)), b = new THREE.Points(dots, spark(up)); for (const m of [a, b]) { m.raycast = () => {}; m.frustumCulled = false; m.renderOrder = 7; g.add(m); } g.scale.setScalar(1e-3); scene.add(g); all.set(id, { g, up, b, n: all.size * 1.7 });
    }
    for (const [id, f] of all) {
      const o = l[id], obj = things.get(id)?.obj, want = o && o.s === 'firepit' && obj && seen(id) && on(id) ? 1 : 0; f.up.value += Math.max(-dt * 2.4, Math.min(dt * 1.8, want - f.up.value)); if (!want && (f.up.value <= 0.001 || !o || !obj)) { scene.remove(f.g); f.g.children.forEach((m) => m.material.dispose()); all.delete(id); continue; }
      if (o && obj) { const r = (Math.min(o.w, o.d) * INCH) / 2, k = obj.scale.x; f.g.scale.set(r * 0.78 * k, Math.min(1.1, r * 1.75) * k, r * 0.78 * k); f.g.position.copy(obj.position); f.g.position.y += o.h * INCH * 0.8 * k; } f.b.material.uniforms.px.value = height;
      const s = t.value * 1.9 + f.n, flick = 0.86 + 0.08 * Math.sin(s * 3.1) + 0.06 * Math.sin(s * 7.7 + 1.3) + 0.05 * Math.sin(s * 13.1 + 0.4); lit.push([f, flick * f.up.value * power]); ball.center.copy(f.g.position); if (f.up.value !== want || (!calm.matches && eye.intersectsSphere(ball.set(ball.center, 4.5)))) live = true;
    }
    lit.sort((a, b) => a[0].g.position.distanceToSquared(cam.position) - b[0].g.position.distanceToSquared(cam.position)); L.uFire.value.forEach((u, i) => { const q = lit[i]; if (q) u.set(q[0].g.position.x, q[0].g.position.y + 0.32, q[0].g.position.z, q[1]); else u.w = 0; }); return live;
  }
  /* Flames to put on something else: move and scale g, up.value 0 to 1 is how high they burn, free() when done. */
  const torch = () => { const up = { value: 0 }, g = new THREE.Group(), m = new THREE.Mesh(cards, flame(up)); m.raycast = () => {}; m.frustumCulled = false; m.renderOrder = 8; g.add(m); scene.add(g); return { g, up, free() { scene.remove(g); m.material.dispose(); } }; };
  return { step, torch, get count() { return all.size; } };
}
