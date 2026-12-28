// Works out the light inside a place you can walk through (walk3d.js) and saves it as the file its WALK.light names. Run it again after changing that place's model.
//   npx wrangler dev --port 8799 --ip 127.0.0.1      (or anything else that serves public/)
//   node scripts/bake3d.mjs menahan3d http://127.0.0.1:8799
// Rays go out from every corner of the model: one that gets out of a window brings back sky, one that lands on a wall or floor brings back the light and colour of that spot (six rounds of that), plus the lamps. The sun itself is drawn live.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { availableParallelism, homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, workerData } from 'node:worker_threads';

const [name, base = 'http://127.0.0.1:8799'] = isMainThread ? process.argv.slice(2) : [workerData.name], RAYS = 220, SKY = 5.2, GROUND = 1.7, LAMP = 1.15, OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'light', `${name}.bin`);
if (!/^[a-z0-9]+$/.test(name || '')) { console.error('Which model? e.g. menahan3d'); process.exit(1); }
let raw = workerData?.raw;
if (isMainThread) {
const puppeteer = createRequire(join(homedir(), 'package.json'))('puppeteer-core');
const exe = process.env.CHROME || ['C:/Program Files/Google/Chrome/Application/chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find((f) => fs.existsSync(f));
const b = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist'] }), g = await b.newPage();
await g.goto(`${base}/index.html`, { waitUntil: 'domcontentloaded' });
raw = JSON.parse(await g.evaluate(async (file) => {
  const s = document.createElement('div'); s.style.cssText = 'position:fixed;inset:0'; document.body.append(s);
  const j = (await import(`/${file}.js`)).mount(s, { view: 'in' }); return JSON.stringify((await j.walk()).raw());
}, name)); await b.close();
}

const pos = Float32Array.from(raw.meshes.flatMap((m) => m.pos)), nor = Float32Array.from(raw.meshes.flatMap((m) => m.nor)), N = pos.length / 3;
const lin = (h) => [1, 3, 5].map((i) => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
const alb = new Float32Array(N * 3); { let i = 0; for (const m of raw.meshes) { const c = m.m === 'thing' ? [0.7, 0.7, 0.7] : lin(raw.looks[m.m]); for (let k = 0; k < m.pos.length / 3; k++) alb.set(c, 3 * i++); } }
const boxes = raw.solids.filter((s) => s[6] !== 'thing').map((s) => s.slice(0, 6)), inside = (x, y, z, e) => boxes.some((s) => x > s[0] - e && x < s[3] + e && y > s[1] - e && y < s[4] + e && z > s[2] - e && z < s[5] + e);
if (isMainThread) console.log(`${N} corners, ${boxes.length} boxes`);

/* the nearest thing a ray meets: [distance, axis, side] in H */
const H = [0, 0, 0];
function cast(x, y, z, dx, dy, dz, far) {
  const ix = 1 / dx, iy = 1 / dy, iz = 1 / dz; let best = far, ax = -1;
  for (const s of boxes) {
    let a = (s[0] - x) * ix, b = (s[3] - x) * ix, t0 = a < b ? a : b, t1 = a < b ? b : a, w = 0; if (t1 < 0 || t0 > best) continue;
    a = (s[1] - y) * iy; b = (s[4] - y) * iy; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; w = 1; } if (b < t1) t1 = b; if (t0 > t1) continue;
    a = (s[2] - z) * iz; b = (s[5] - z) * iz; if (a > b) { const q = a; a = b; b = q; } if (a > t0) { t0 = a; w = 2; } if (b < t1) t1 = b; if (t0 > t1 || t0 < 1e-4 || t0 >= best) continue;
    best = t0; ax = w;
  }
  H[0] = best; H[1] = ax; H[2] = ax === 0 ? -Math.sign(dx) : ax === 1 ? -Math.sign(dy) : -Math.sign(dz); return ax >= 0;
}
/* corners by place and facing, to look up the light where a ray lands */
const C = 0.35, key = (x, y, z, f) => ((((Math.floor(x / C) + 200) * 100 + Math.floor(y / C) + 30) * 400 + Math.floor(z / C) + 200) * 6) + f, cells = new Map(), face = (i) => { const n = [0, 1, 2].map((k) => nor[i * 3 + k]), k = n.findIndex((v) => Math.abs(v) > 0.9); return k < 0 ? -1 : k * 2 + (n[k] > 0 ? 1 : 0); };

/* where each corner looks out from: a hair off its surface, not inside a neighbouring wall, and not past the end of its own (that is outdoors) */
const eye = new Float32Array(N * 3), ok = new Uint8Array(N);
for (let i = 0; i < N; i++) {
  const [x, y, z] = pos.subarray(i * 3, i * 3 + 3), n = nor.subarray(i * 3, i * 3 + 3), ax = Math.abs(n[0]) > 0.7 ? 0 : Math.abs(n[1]) > 0.7 ? 1 : 2, T = [0, 1, 2].filter((k) => k !== ax);
  for (const [a, c] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const p = [x + n[0] * 0.012, y + n[1] * 0.012, z + n[2] * 0.012]; p[T[0]] += a * 0.03; p[T[1]] += c * 0.03; if ((a || c) && !inside(...p.map((v, k) => v - n[k] * 0.02), 0.001)) continue; if (!inside(...p, 0.004)) { eye.set(p, i * 3); ok[i] = 1; break; } }
  const f = face(i); if (ok[i] && f >= 0) { const k = key(x, y, z, f); (cells.get(k) || cells.set(k, []).get(k)).push(i); }
}
function lookup(x, y, z, f) {
  let best = -1, bd = 0.5;
  for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) for (const i of cells.get(key(x + a * C, y + b * C, z + c * C, f)) || []) { const d = Math.abs(pos[i * 3] - x) + Math.abs(pos[i * 3 + 1] - y) + Math.abs(pos[i * 3 + 2] - z); if (d < bd) { bd = d; best = i; } }
  return best;
}
const dirs = Array.from({ length: RAYS }, (_, i) => { const r = Math.sqrt((i + 0.5) / RAYS), a = i * 2.399963; return [r * Math.cos(a), r * Math.sin(a), Math.sqrt(1 - r * r)]; }); // evenly spread, more of them straight ahead
const S = raw.sun.from, sl = Math.hypot(...S), sd = S.map((v) => v / sl), sc = lin(raw.sun.color).map((v) => (v * raw.sun.power) / Math.PI);
const shared = workerData?.shared || [N * RAYS * 4, N * 12, N * 12].map((n) => new SharedArrayBuffer(n)), land = new Int32Array(shared[0]), fixed = new Float32Array(shared[1]), lamp = new Float32Array(shared[2]), t = Date.now(), CREW = isMainThread ? Math.max(1, Math.min(10, availableParallelism() - 2)) : workerData.of;
if (isMainThread) await Promise.all(Array.from({ length: CREW }, (_, at) => new Promise((done, fail) => new Worker(fileURLToPath(import.meta.url), { workerData: { raw, shared, at, of: CREW, name } }).once('exit', (c) => (c ? fail(new Error(`worker stopped with ${c}`)) : done())).once('error', fail))));
else for (let i = workerData.at; i < N; i += CREW) { // the rays, shared out between a few workers
  if (!ok[i]) continue; const [x, y, z] = eye.subarray(i * 3, i * 3 + 3), n = nor.subarray(i * 3, i * 3 + 3), u = Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]; let tx = u[1] * n[2] - u[2] * n[1], ty = u[2] * n[0] - u[0] * n[2], tz = u[0] * n[1] - u[1] * n[0]; const l = Math.hypot(tx, ty, tz); tx /= l; ty /= l; tz /= l; const bx = n[1] * tz - n[2] * ty, by = n[2] * tx - n[0] * tz, bz = n[0] * ty - n[1] * tx;
  for (let r = 0; r < RAYS; r++) {
    const [p, q, w] = dirs[r], dx = p * tx + q * bx + w * n[0] || 1e-9, dy = p * ty + q * by + w * n[1] || 1e-9, dz = p * tz + q * bz + w * n[2] || 1e-9;
    if (cast(x, y, z, dx, dy, dz, 60)) land[i * RAYS + r] = lookup(x + dx * H[0], y + dy * H[0], z + dz * H[0], H[1] * 2 + (H[2] > 0 ? 1 : 0));
    else { land[i * RAYS + r] = -2; const s = dy > 0 ? SKY * (0.75 + 0.5 * dy) : GROUND; fixed[i * 3] += (s * (dy > 0 ? 0.94 : 1)) / RAYS; fixed[i * 3 + 1] += (s * (dy > 0 ? 0.99 : 0.98)) / RAYS; fixed[i * 3 + 2] += (s * (dy > 0 ? 1.08 : 0.94)) / RAYS; }
  }
  for (const [lx, ly, lz, pw] of raw.lamps) { const a = lx - x, c = ly - y, e = lz - z, d = Math.hypot(a, c, e), k = (a * n[0] + c * n[1] + e * n[2]) / d; if (k <= 0 || d > 9 || cast(x, y, z, a / d || 1e-9, c / d || 1e-9, e / d || 1e-9, d - 0.05)) continue; const s = (LAMP * pw * k) / (d * d + 0.6); lamp[i * 3] += s; lamp[i * 3 + 1] += s * 0.94; lamp[i * 3 + 2] += s * 0.84; }
}
if (!isMainThread) process.exit(0);
const sun = new Float32Array(N); for (let i = 0; i < N; i++) if (ok[i]) { const k = nor[i * 3] * sd[0] + nor[i * 3 + 1] * sd[1] + nor[i * 3 + 2] * sd[2]; if (k > 0 && !cast(eye[i * 3], eye[i * 3 + 1], eye[i * 3 + 2], ...sd, 60)) sun[i] = k; }
let E = new Float32Array(N * 3); for (let i = 0; i < N * 3; i++) E[i] = fixed[i] + lamp[i];
for (let round = 0; round < 6; round++) {
  const F = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) { let r = 0, gg = 0, bb = 0; for (let k = 0; k < RAYS; k++) { const j = land[i * RAYS + k]; if (j < 0) continue; r += alb[j * 3] * (E[j * 3] + sun[j] * sc[0]); gg += alb[j * 3 + 1] * (E[j * 3 + 1] + sun[j] * sc[1]); bb += alb[j * 3 + 2] * (E[j * 3 + 2] + sun[j] * sc[2]); } F[i * 3] = fixed[i * 3] + lamp[i * 3] + r / RAYS; F[i * 3 + 1] = fixed[i * 3 + 1] + lamp[i * 3 + 1] + gg / RAYS; F[i * 3 + 2] = fixed[i * 3 + 2] + lamp[i * 3 + 2] + bb / RAYS; }
  E = F;
}
/* corners buried in a wall take the light of the nearest open one that faces the same way */
for (let i = 0; i < N; i++) { if (ok[i]) continue; let bd = 1.5, j = -1; for (let k = Math.max(0, i - 1500); k < Math.min(N, i + 1500); k++) { if (!ok[k] || nor[k * 3] * nor[i * 3] + nor[k * 3 + 1] * nor[i * 3 + 1] + nor[k * 3 + 2] * nor[i * 3 + 2] < 0.9) continue; const d = Math.abs(pos[k * 3] - pos[i * 3]) + Math.abs(pos[k * 3 + 1] - pos[i * 3 + 1]) + Math.abs(pos[k * 3 + 2] - pos[i * 3 + 2]); if (d < bd) { bd = d; j = k; } } if (j >= 0) for (let k = 0; k < 3; k++) E[i * 3 + k] = E[j * 3 + k]; }
/* like a camera: dark corners lifted, bright windowsills held back. Glowing lamps stay full */
const out = new Uint8Array(4 + N * 3); new DataView(out.buffer).setInt32(0, raw.hash); let hist = [];
{ let i = 0; for (const m of raw.meshes) for (let k = 0; k < m.pos.length / 3; k++, i++) { const L = (E[i * 3] + E[i * 3 + 1] + E[i * 3 + 2]) / 3 || 0.001, v = m.m === 'lamp' ? 1.45 : 1.16 * (1 - Math.exp(-((L * 1.75) ** 0.62))); if (i % 50 === 0) hist.push(v); for (let c = 0; c < 3; c++) out[4 + i * 3 + c] = Math.min(255, Math.round(255 * Math.sqrt((v * (0.68 + (0.32 * E[i * 3 + c]) / L)) / 1.5))); } } // colour of the light at a third of its strength, like a camera set to white
hist = hist.sort((a, c) => a - c); console.log(`light ${[0.05, 0.25, 0.5, 0.75, 0.95].map((q) => hist[(hist.length * q) | 0].toFixed(2)).join(' ')}, ${((Date.now() - t) / 1000).toFixed(0)} s, ${(out.length / 1024).toFixed(0)} KB`);
fs.mkdirSync(dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, out);
