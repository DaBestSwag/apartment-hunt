/* Wind on what hangs over 14 Harrison's fences: a small live simulation, not a recording.
   Each side is a sheet that hangs from its top edge, on a grid of 64 by 12 points; every point has one number, how far the cloth is off the fence.
   What moves it: its own weight pulls it straight (more towards the top, where it carries more), gusts travel along it and push or suck, the air slows it, and it can't go into the fence or through what stands in front of it.
   The yard is behind the house and between two open lots, so the air comes down both sides from the street (+z to -z) in gusts, with little steady wind; the back gets what swirls round.
   Where the fence itself is open (the missing board and the chain-link at the back, the gap under the plywood on the left) the wind also comes through from behind and blows the cover out there; closed sheet metal only lets it slide past.
   The picture reads the numbers from a small texture, so the big meshes themselves never change. Metres and seconds. */
import * as THREE from 'three';

const NU = 64, NY = 12, G = 9.8;
export const windSpot = (side, u, y) => [(0.5 + u * (NU - 1)) / NU, (side * NY + 0.5 + y * (NY - 1)) / (3 * NY)]; // where in the texture: u and y from 0 to 1, y 1 at the top edge

/* How each cover takes the wind.
   mesh: light and closely knitted, so it bellies out in wide slow waves, and its loose bottom edge flaps. camo: air goes through the holes, so it hangs limp and sways a little, in small patches, while the cut leaves flutter. ivy: heavy panels tied flat, so they hardly move, but the leaves shiver where a gust passes.
   catches: how hard a gust pushes for its weight; slow: how fast the air stops it; stiff: how much a point takes its neighbours along; wave: how long the gusts look on it (m); through: how much comes through an open bit of fence; tied: also held every so many points along the bottom and halfway; rustle: how far single leaves shake (m); hem: how far the bottom edge flaps (m) */
const KIND = {
  mesh: { catches: 0.75, slow: 2, stiff: 0.5, wave: 1.7, through: 1, tied: 0, rustle: 0, hem: 0.022 },
  solid: { catches: 2.6, slow: 1.2, stiff: 0.45, wave: 2.2, through: 1, tied: 0, rustle: 0, hem: 0.085 }, // a sail: no holes, so it balloons about three times as far as the mesh and its bottom edge slaps
  camo: { catches: 0.42, slow: 3.4, stiff: 0.12, wave: 0.8, through: 0.45, tied: 0, rustle: 0.014, hem: 0 },
  ivy: { catches: 0.16, slow: 5, stiff: 1.2, wave: 1.5, through: 0.3, tied: 5, rustle: 0.02, hem: 0 },
};

export function makeWind(sides) { // sides: { long, high, flow, open }: metres along it and up, how the gusts travel along it (-1 or 1), and open(u, y) from 0 to 1: how much air the fence lets through there
  const n = NU * NY, h = sides.map(() => new Float32Array(n)), v = sides.map(() => new Float32Array(n)), room = sides.map(() => new Float32Array(n).fill(0.6)), half = new Uint16Array(NU * NY * 12), gaps = sides.map((s) => Float32Array.from({ length: n }, (_, c) => s.open(Math.floor(c / NY) / (NU - 1), (c % NY) / (NY - 1)))), felt = sides.map(() => new Float32Array(n));
  const tex = new THREE.DataTexture(half, NU, NY * 3, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
  const uniforms = { windMap: { value: tex }, windT: { value: 0 }, windR: { value: 0 }, windH: { value: 0 } }; let kind = KIND.mesh, t = Math.random() * 1000, left = 0, speed = 0;
  const dice = Float32Array.from({ length: 1024 }, () => Math.random() * 2 - 1), noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, p = a * a * (3 - 2 * a), q = b * b * (3 - 2 * b), d = (m, k) => dice[(m + k * 57) & 1023]; return (d(i, j) * (1 - p) + d(i + 1, j) * p) * (1 - q) + (d(i, j + 1) * (1 - p) + d(i + 1, j + 1) * p) * q; };
  const push = new Float32Array(NU), blast = new Float32Array(NU), tilt = new Float32Array(NU);
  function tick(dt) {
    t += dt; speed = Math.min(6, 1.9 + 1.1 * noise(t / 7, 3) + 5.2 * Math.max(0, noise(t / 3.1, 11) + 0.35 * noise(t / 0.9, 19)) ** 1.5); // m/s down in the yard: a light breeze, and a gust every few seconds
    sides.forEach((s, k) => {
      const H = h[k], W = v[k], R = room[k], dx = s.long / (NU - 1), dy = s.high / (NY - 1), q = (speed * (k === 2 ? 0.8 : 1)) ** 2 * 0.085 * kind.catches, side = kind.stiff / (dx * dx), P = gaps[k], F = felt[k], soft = 1 - Math.exp(-7 * dt), slow = Math.exp(-kind.slow * dt);
      for (let i = 0; i < NU; i++) { const x = s.flow * i * dx - t * 2.6; push[i] = q * (0.22 + 1.25 * noise(x / kind.wave, t * 0.45 + k * 31) + 0.6 * noise((x * 2.7) / kind.wave, t * 0.9 + k * 17)); tilt[i] = 0.8 * q * noise((x * 1.4) / kind.wave, t * 0.7 + 40 + k * 23); blast[i] = (speed / 6) * Math.max(0, 0.35 + 1.3 * noise(x / 1.2, t * 0.6 + k * 13)); }
      const back = speed ** 2 * 0.085 * kind.catches * kind.through * (0.75 + 0.5 * noise(t * 0.8, k * 7 + 3)); // what comes through the open bits
      for (let i = 0; i < NU; i++) for (let j = 0; j < NY - 1; j++) { // the top row stays 0: clamped to the fence
        const c = i * NY + j, a = H[c]; let f = (G * (j + 0.5) * (H[c + 1] - a)) / dy; if (j) f -= (G * (j - 0.5) * (a - H[c - 1])) / dy; // its weight: each strip carries what hangs below it
        F[c] += (blast[i] * (1 + 0.6 * P[c]) - F[c]) * soft; f += back * P[c] + side * ((i ? H[c - NY] : a) + (i < NU - 1 ? H[c + NY] : a) - 2 * a) + push[i] + tilt[i] * (1 - (2 * j) / (NY - 1)); W[c] = (W[c] + f * dt) * slow;
      }
      for (let i = 0; i < NU; i++) for (let j = 0; j < NY - 1; j++) { const c = i * NY + j, held = kind.tied && i % kind.tied === 0 && (j === 0 || j === 6); let a = H[c] + W[c] * dt; if (held || a < 0) { a = 0; W[c] = 0; } else if (a > R[c]) { a = Math.max(R[c], H[c] - 0.6 * dt); W[c] = Math.min(0, W[c]); } H[c] = a; }
    });
  }
  const free = () => { for (let k = 0; k < 3; k++) for (let i = 0; i < NU; i++) for (let j = 0; j < NY; j++) half[4 * ((k * NY + j) * NU + i) + 1] = THREE.DataUtils.toHalfFloat(Math.min(1, room[k][i * NY + j] / 0.06)); }; free(); // whether something hangs right on it there
  return {
    uniforms, now: () => ({ gaps: gaps.map((a) => [...a]), speed, most: h.map((a) => Math.max(...a)), lows: h.map((a) => Math.min(...a)), t }),
    kind(k) { kind = KIND[k]; uniforms.windR.value = kind.rustle; uniforms.windH.value = kind.hem; },
    /* What is in front of each side: [side, from, to along it, bottom, top (all 0 to 1), how far it is from the cloth] */
    stand(list) { for (const r of room) r.fill(0.6); for (const [k, u0, u1, y0, y1, d] of list) for (let i = Math.max(0, Math.floor(u0 * (NU - 1))); i <= Math.min(NU - 1, Math.ceil(u1 * (NU - 1))); i++) for (let j = Math.max(0, Math.floor(y0 * (NY - 1))); j <= Math.min(NY - 1, Math.ceil(y1 * (NY - 1))); j++) room[k][i * NY + j] = Math.min(room[k][i * NY + j], d); free(); },
    step(dt) { // always in steps of 1/60 s, so it moves the same on a slow phone
      left = Math.min(0.1, left + dt); while (left >= 1 / 60) { tick(1 / 60); left -= 1 / 60; }
      for (let k = 0; k < 3; k++) for (let i = 0; i < NU; i++) for (let j = 0; j < NY; j++) { const c = i * NY + j, o = 4 * ((k * NY + j) * NU + i); half[o] = THREE.DataUtils.toHalfFloat(h[k][c]); half[o + 2] = THREE.DataUtils.toHalfFloat(felt[k][c]); }
      tex.needsUpdate = true; uniforms.windT.value = t % 1000;
    },
  };
}

/* Lets a material follow it. Needs the attribute `wind` on the geometry: where in the texture (2), which way is off the fence (+1, -1, 0: stays put), 1 for a fence along z (2 more for the leaves that stand out: they duck behind what hangs on the wall). */
export function windy(m, uniforms) {
  if (m.userData.windy) return; m.userData.windy = true;
  m.onBeforeCompile = (s) => {
    THREE.Material.prototype.onBeforeCompile.call(m, s); Object.assign(s.uniforms, uniforms); // daylight and lamps first (h3d-sun.js)
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
      attribute vec4 wind; uniform sampler2D windMap; uniform float windT, windR, windH; float off(vec2 d) { return texture2D(windMap, wind.xy + d).r; }`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
      vec2 wd = vec2(1.0 / ${NU}.0, 0.0), we = vec2(0.0, 1.0 / ${NY * 3}.0); float wOn = abs(wind.z), wZ = mod(wind.w, 2.0), wFree = texture2D(windMap, wind.xy).g, wGust = texture2D(windMap, wind.xy).b, wUp = fract(wind.y * 3.0), wH = off(vec2(0.0)) * wOn;
      float wU = (off(wd) - off(-wd)) * wOn * 3.4, wB = floor(wind.y * 3.0) / 3.0, wLo = max(wind.y - we.y, wB + 0.5 * we.y), wHi = min(wind.y + we.y, wB + ${(NY - 0.5).toFixed(1)} * we.y);
      float wY = (texture2D(windMap, vec2(wind.x, wHi)).r - texture2D(windMap, vec2(wind.x, wLo)).r) * wOn * 2.7;
      objectNormal = normalize(objectNormal - vec3(wZ > 0.5 ? 0.0 : wU, wY, wZ > 0.5 ? wU : 0.0));`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      float wK = windR * wOn * wFree * (0.08 + min(1.3, wGust)), wP = dot(position, vec3(23.0, 31.0, 27.0)); wH += wK * (0.6 + 0.4 * sin(wP + windT * 7.0) + 0.5 * sin(wP * 1.7 - windT * 11.0));
      wH += windH * wOn * wFree * wGust * pow(1.0 - wUp, 4.0) * (1.0 + sin(wind.x * 95.0 + windT * 15.0) + 0.5 * sin(wind.x * 41.0 - windT * 9.0));
      if (wind.w > 1.5) wH -= (1.0 - wFree) * 0.055;
      if (wZ > 0.5) transformed.x += wind.z * wH; else transformed.z += wind.z * wH; transformed.y += 0.3 * wH * wH; // it swings, so it comes up a little
      #ifdef USE_COLOR
        vColor.rgb *= clamp(1.0 - 0.7 * wY + 0.55 * wU, 0.6, 1.4);
      #endif`);
  };
  m.customProgramCacheKey = () => 'windy'; m.needsUpdate = true;
}
