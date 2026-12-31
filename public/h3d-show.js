/* The projector for the 14 Harrison 3D tab: a YouTube video on whichever screen it points at.
   A YouTube player can't be drawn inside the 3D picture, so it sits behind the picture, bent into place, and the picture gets a see-through hole exactly where the screen is.
   Whatever stands in front of the screen covers the hole, so it covers the video too. */
import * as THREE from 'three';
import { INCH } from './h3d-furniture.js';

const sizeOf = (o) => [o.w, o.h, o.d].join(); // a new size needs a new player, a new color doesn't
export const plays = (o) => !!o && !o.m && (o.s === 'projector' || o.s === 'tv');
export const TRAILER = 'WREMg-KM4C8'; // The Room, on Tommy Wiseau's own channel
export function videoId(text) { // the 11 characters that name a video, out of any kind of YouTube link
  const t = String(text ?? '').trim(); if (/^[\w-]{11}$/.test(t)) return t; let u; try { u = new URL(/^https?:/i.test(t) ? t : 'https://' + t); } catch { return ''; }
  const h = u.hostname.toLowerCase().replace(/^(www|m|music)\./, ''), p = u.pathname.split('/').filter(Boolean), id = h === 'youtu.be' ? p[0] : h === 'youtube.com' || h === 'youtube-nocookie.com' ? (['embed', 'shorts', 'live', 'v'].includes(p[0]) ? p[1] : u.searchParams.get('v')) : ''; return /^[\w-]{11}$/.test(id || '') ? id : '';
}
const FAR = 9, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), HOST = 'https://www.youtube-nocookie.com';
const picture = (o) => { if (o.s === 'tv') return { w: o.w * INCH - 0.02, h: o.h * INCH - 0.024, y: (o.h * INCH) / 2, z: o.d * INCH * 0.36 + 0.0025 }; const h = o.h * INCH, H = Math.min(0.1, h * 0.3), len = h - H, m = Math.min(0.05, len / 3); return { w: o.w * INCH - 0.16, h: len - m, y: m + (len - m) / 2, z: -o.d * INCH * 0.1 + 0.0115 }; }; // the white part of a screen that is down

export function makeShow({ stage, size, canvas, scene, items, things, seen, blocked, phone, kick, hit }) {
  const back = document.createElement('div'); back.className = 'h3-show'; stage.insertBefore(back, canvas); const all = new Map(), m4 = new THREE.Matrix4(), fit = new THREE.Matrix4(); let loud = false, on = true;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  /* The screen a projector points at (rolled up or not), or null. */
  function faces(id) {
    const l = items(), P = things.get(id), o = l[id]; if (!P || !o) return null; const a = (o.r * Math.PI) / 180, dir = V(Math.sin(a), 0, Math.cos(a)), from = P.obj.position; let best = null, far = FAR;
    for (const k in l) { const q = l[k], t = things.get(k); if (q.s !== 'screen' || q.m || !t || !seen(k)) continue; const b = (q.r * Math.PI) / 180, n = V(Math.sin(b), 0, Math.cos(b)), to = t.obj.position.clone().sub(from).setY(0), face = -dir.dot(n); if (face < 0.35 || Math.abs(t.obj.position.y - from.y) > 3) continue; const d = to.dot(n) / dir.dot(n); if (d < 0.4 || d > far) continue; const hit = from.clone().addScaledVector(dir, d), side = Math.abs(hit.sub(t.obj.position).dot(V(n.z, 0, -n.x))); if (side > (q.w * INCH) / 2 + 0.25) continue; const p = t.obj.position.clone().addScaledVector(n, 0.15), s = from.clone().addScaledVector(dir, 0.15); if (blocked(s.x, s.z, p.x, p.z)) continue; far = d; best = k; } return best;
  }
  const tell = (S, func, ...args) => S.frame?.contentWindow?.postMessage(JSON.stringify({ event: 'command', func, args }), HOST);
  addEventListener('message', (e) => { // subtitles off: YouTube turns them on by itself for a muted video, and again each time it loads them
    if (e.origin !== HOST) return; const S = [...all.values()].find((q) => q.frame.contentWindow === e.source); if (!S) return; let m; try { m = JSON.parse(e.data); } catch { return; }
    const st = m.event === 'onStateChange' ? m.info : m.info?.playerState; if (Number.isInteger(st)) { S.st = st; if (st === 1) S.tries = 0; if (runs(S)) lift(); }
    if (['onApiChange', 'apiInfoDelivery', 'onStateChange', 'alreadyInitialized'].includes(m.event)) { tell(S, 'setOption', 'captions', 'track', {}); tell(S, 'unloadModule', 'captions'); }
  });
  /* An iPhone can refuse to start a video by itself, and then the player sits on its red button. So it is asked again, and if that doesn't help the player comes up
     in front of the picture until it is tapped: only a tap on the player itself counts for an iPhone. */
  const runs = (S) => S.st === 1 || S.st === 3; let up = null, timer = 0;
  function lift(S = null) { if (up === S) return; up?.frame.classList.remove('tap'); up = S; S?.frame.classList.add('tap'); stage.classList.toggle('taptv', !!S); }
  function nudge() {
    if (!all.size) { clearInterval(timer); timer = 0; lift(); return; } if (!on || document.hidden) return; let next = null;
    for (const S of all.values()) { if (!S.ready || S.up < 1 || runs(S) || S.frame.style.visibility === 'hidden') continue; S.tries++; if (S.tries < 4 || S.tries % 5 === 0) { if (!loud) tell(S, 'mute'); tell(S, 'playVideo'); }
      if (S.tries < (S.st == null ? 9 : 4)) continue; const f = S.frame.getBoundingClientRect(), q = stage.getBoundingClientRect(), x0 = Math.max(f.left, q.left), x1 = Math.min(f.right, q.right), y0 = Math.max(f.top, q.top), y1 = Math.min(f.bottom, q.bottom); if (x1 - x0 > 24 && y1 - y0 > 24 && hit((x0 + x1) / 2, (y0 + y1) / 2) === S.k) next ||= S; } // not through a wall
    lift(next);
  }
  function start(k, by, id) {
    const o = items()[k], pic = picture(o), W = phone ? 640 : 960, H = Math.round((W * pic.h) / pic.w), f = document.createElement('iframe'), S = { k, by, id, pic, W, H, frame: f, up: 0, st: null, tries: 0, ready: false, key: sizeOf(o) };
    f.width = W; f.height = H; f.title = o.s === 'tv' ? 'Video on the TV' : 'Video on the projector screen'; f.tabIndex = -1; f.allow = 'autoplay; encrypted-media'; f.referrerPolicy = 'strict-origin-when-cross-origin'; f.style.width = W + 'px'; f.style.height = H + 'px';
    f.src = `${HOST}/embed/${id}?autoplay=1&mute=1&controls=0&loop=1&playlist=${id}&playsinline=1&rel=0&iv_load_policy=3&disablekb=1&fs=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
    f.addEventListener('load', () => { const hear = () => { f.contentWindow?.postMessage(JSON.stringify({ event: 'listening', id: k, channel: 'widget' }), HOST); for (const n of ['onApiChange', 'onStateChange']) tell(S, 'addEventListener', n); }; for (const t of [0, 700, 1500, 3000, 6000]) setTimeout(hear, t); /* it says nothing to anyone who asks too early; asking again is answered with what was missed */ setTimeout(() => { S.ready = true; if (loud) tell(S, 'unMute'); if (!on) tell(S, 'pauseVideo'); kick(); }, 500); }, { once: true }); back.append(f);
    S.hole = new THREE.Mesh(new THREE.PlaneGeometry(pic.w, pic.h), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor, opacity: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 })); S.hole.matrixAutoUpdate = false;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(15), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, ...Array(12).fill(0.12)], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
    S.beam = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#cfe0ff', vertexColors: true, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); timer ||= setInterval(nudge, 1000); S.beam.renderOrder = 5; for (const m of [S.hole, S.beam]) { m.raycast = () => {}; m.frustumCulled = false; m.visible = false; scene.add(m); } all.set(k, S);
  }
  function drop(S) { if (up === S) lift(); S.frame.remove(); for (const m of [S.hole, S.beam]) { scene.remove(m); m.geometry.dispose(); m.material.dispose(); } all.delete(S.k); }
  /* Once a frame. True while a picture is still fading in or out. */
  function step(dt) {
    const l = items(), want = new Map(); let busy = false; for (const id in l) if (l[id].pj && plays(l[id]) && things.has(id) && seen(id)) { if (l[id].s === 'tv') { want.set(id, id); continue; } const k = faces(id); if (k && !l[k].f && !want.has(k)) want.set(k, id); }
    for (const S of [...all.values()]) { const by = want.get(S.k), t = things.get(S.k); if (!t || !l[S.k] || sizeOf(l[S.k]) !== S.key) { drop(S); continue; } if (by) S.by = by; const live = by && (l[by].yt || TRAILER) === S.id, goal = live && S.ready ? 1 : 0; if (S.up !== goal) { S.up = calm.matches ? goal : goal > S.up ? Math.min(1, S.up + dt / 0.6) : Math.max(0, S.up - dt / 0.35); busy = true; } if (!live && S.up <= 0) drop(S); }
    for (const [k, by] of want) if (!all.has(k)) start(k, by, l[by].yt || TRAILER); return busy;
  }
  /* Bends the players into place and opens the holes; call right before drawing, and done() right after. */
  function place(cam) {
    if (!all.size) return; const [w, h] = size(); for (const S of all.values()) {
      const t = things.get(S.k), p = things.get(S.by); if (!t) continue; t.obj.updateWorldMatrix(true, false); S.hole.matrix.copy(t.obj.matrixWorld).multiply(m4.makeTranslation(0, S.pic.y, S.pic.z)); S.hole.matrixWorldNeedsUpdate = true; S.hole.material.opacity = S.up; S.hole.visible = S.up > 0;
      fit.set(w / 2, 0, 0, w / 2, 0, -h / 2, 0, h / 2, 0, 0, 1, 0, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(S.hole.matrix).multiply(m4.set(S.pic.w / S.W, 0, 0, -S.pic.w / 2, 0, -S.pic.h / S.H, 0, S.pic.h / 2, 0, 0, 1, 0, 0, 0, 0, 1));
      const front = V().setFromMatrixPosition(cam.matrixWorld).applyMatrix4(m4.copy(S.hole.matrix).invert()).z > 0; S.frame.style.zIndex = String(9999 - Math.round(Math.min(90, V().setFromMatrixPosition(S.hole.matrix).distanceTo(cam.position)) * 100)); S.frame.style.visibility = front && (S.up > 0 || !S.ready) /* visible, behind the picture, while it loads: an iPhone won't start a hidden video */ ? 'visible' : 'hidden'; const n = fit.elements, k = 1 / (Math.max(...n.map(Math.abs)) || 1) > 1e-9 ? 1 / (n[15] || 1e-6) : 1; S.frame.style.transform = `matrix3d(${n.map((v) => (v * k).toFixed(9)).join()})`;
      if (p && S.by !== S.k && S.up > 0) { const o = items()[S.by], a = S.beam.geometry.attributes.position, put = (i, v) => a.setXYZ(i, v.x, v.y, v.z); p.obj.updateWorldMatrix(true, false); put(0, V(o.w * INCH * 0.2, o.h * INCH * 0.52, (o.d * INCH) / 2).applyMatrix4(p.obj.matrixWorld)); [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], i) => put(i + 1, V((x * S.pic.w) / 2, (y * S.pic.h) / 2, 0.004).applyMatrix4(S.hole.matrix))); a.needsUpdate = true; } S.beam.visible = !!p && S.by !== S.k && S.up > 0; S.beam.material.opacity = 0.085 * S.up;
    }
  }
  const done = () => { for (const S of all.values()) S.hole.visible = false; }; // a mirror must not get the hole
  return { step, place, done, faces, get loud() { return loud; }, sound(v) { loud = v; for (const S of all.values()) { tell(S, v ? 'unMute' : 'mute'); if (v) tell(S, 'playVideo'); } }, awake(v) { on = v; for (const S of all.values()) tell(S, v ? 'playVideo' : 'pauseVideo'); }, now: () => [...all.values()].map((S) => ({ k: S.k, by: S.by, id: S.id, st: S.st, tap: up === S, up: S.up, ready: S.ready, box: S.frame.getBoundingClientRect().toJSON(), vis: S.frame.style.visibility })) };
}
