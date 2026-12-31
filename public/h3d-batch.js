/* Draws furniture that stands still as a few big pieces instead of hundreds of small ones, which is most of the work in a picture.
   The real objects stay where they are, on a layer only the pointer sees: picking, measuring and everything else goes on using them.
   The moment one moves, hides, opens or changes, it is taken out of the big piece and draws itself again. Once it has been still for a bit it goes back in. */
import * as THREE from 'three';

const AWAY = 3, CELL = 6.5; // AWAY: the layer of what the big pieces draw. CELL: metres of building in one piece, so what is out of view is still skipped.
export const seesAll = (ray) => { ray.layers.enable(AWAY); return ray; }; // for rays that look for objects

export function makeBatch({ scene, things, mat, can }) {
  const all = new Map(), pieces = new Map(), now = new Float64Array(20), v = new THREE.Vector3(), n3 = new THREE.Matrix3(), m4 = new THREE.Matrix4();
  const pose = (o, m) => { const p = o.position, q = o.quaternion, s = o.scale, a = m.position, b = m.quaternion, c = m.scale; now[0] = p.x; now[1] = p.y; now[2] = p.z; now[3] = q.x; now[4] = q.y; now[5] = q.z; now[6] = q.w; now[7] = s.x; now[8] = s.y; now[9] = s.z; now[10] = a.x; now[11] = a.y; now[12] = a.z; now[13] = b.x; now[14] = b.y; now[15] = b.z; now[16] = b.w; now[17] = c.x; now[18] = c.y; now[19] = c.z; };
  const looks = (g) => g.attributes.position.version + g.attributes.color.version * 1e5;
  function out(q) { // draws itself again
    q.mesh.layers.set(0); const P = q.piece; q.piece = null; if (!P) return; P.list.delete(q); const ix = P.mesh.geometry.index; ix.array.fill(0, q.from, q.from + q.count); ix.addUpdateRange(q.from, q.count); ix.needsUpdate = true; if (!P.list.size) toss(P);
  }
  function toss(P) { scene.remove(P.mesh); P.mesh.geometry.dispose(); pieces.delete(P.key); }
  function build(key, list) {
    let nv = 0, ni = 0; for (const { geo } of list) { nv += geo.attributes.position.count; ni += geo.index ? geo.index.count : geo.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), ix = new Uint32Array(ni), old = pieces.get(key), P = { key, list: new Set(list), mesh: null }; let a = 0, b = 0;
    for (const q of list) {
      const g = q.geo, { position: p, normal: n, color: c } = g.attributes, k = p.count; q.obj.updateMatrix(); q.mesh.updateMatrix(); m4.multiplyMatrices(q.obj.matrix, q.mesh.matrix); n3.getNormalMatrix(m4);
      for (let i = 0; i < k; i++) { const j = (a + i) * 3; v.fromBufferAttribute(p, i).applyMatrix4(m4).toArray(pos, j); v.fromBufferAttribute(n, i).applyNormalMatrix(n3).toArray(nor, j); col[j] = c.getX(i); col[j + 1] = c.getY(i); col[j + 2] = c.getZ(i); }
      q.from = b; if (g.index) { const l = g.index.array, m = g.index.count; for (let i = 0; i < m; i++) ix[b + i] = l[i] + a; b += m; } else for (let i = 0; i < k; i++) ix[b++] = a + i;
      q.count = b - q.from; a += k;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)).setAttribute('normal', new THREE.BufferAttribute(nor, 3)).setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere();
    const m = new THREE.Mesh(g, mat); m.castShadow = key[0] === 'c'; m.receiveShadow = true; m.matrixAutoUpdate = false; m.raycast = () => {}; m.name = 'batch'; if (old) { scene.remove(old.mesh); old.mesh.geometry.dispose(); } P.mesh = m; pieces.set(key, P); scene.add(m); for (const q of list) { q.piece = P; q.mesh.layers.set(AWAY); }
  }
  /* Before every picture. free: nobody is moving the view or a thing, so there is time to put things together. Gives back how long until something can go in (0: nothing waits). */
  function step(t, free) {
    let wait = 0; const due = new Map();
    for (const [id, q] of all) if (things.get(id)?.obj !== q.obj || q.obj.children[0] !== q.mesh) { out(q); all.delete(id); }
    for (const [id, { obj }] of things) {
      const mesh = obj.children[0]; let q = all.get(id); if (!mesh?.isMesh || !can(id)) { if (q) { out(q); all.delete(id); } continue; }
      const geo = mesh.geometry, ok = obj.visible && mesh.visible && mesh.material === mat && !!geo.attributes.color && !!geo.attributes.normal && obj.scale.x > 0.99; pose(obj, mesh);
      if (!q) { q = { obj, mesh, geo, look: 0, at: new Float64Array(20), since: t, moves: 0, piece: null, from: 0, count: 0 }; all.set(id, q); }
      let same = ok && q.geo === geo && q.look === looks(geo); for (let i = 0; same && i < 20; i++) same = q.at[i] === now[i];
      if (!same) { if (q.piece) { out(q); q.moves++; } q.geo = geo; q.look = ok ? looks(geo) : 0; q.at.set(now); q.since = t; q.ok = ok; if (!ok) continue; }
      if (q.piece || !q.ok) continue;
      const left = q.since + Math.min(700 * 2 ** q.moves, 20000) - t; // what keeps moving waits longer each time
      if (left > 0) wait = Math.min(wait || Infinity, left); else { const key = (mesh.castShadow ? 'c' : 'n') + (obj.position.y < 0.3 ? 'a' : 'b') + Math.floor(obj.position.z / CELL); if (due.has(key)) due.get(key).push(q); else due.set(key, [q]); }
    }
    if (free && due.size) { const [key, l] = due.entries().next().value; build(key, [...(pieces.get(key)?.list || []), ...l]); due.delete(key); } // one piece per picture
    return due.size ? 1 : wait;
  }
  return { step, now: () => ({ pieces: pieces.size, inside: [...all.values()].filter((q) => q.piece).length, all: all.size }) };
}
