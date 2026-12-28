// Cloudflare holds the shared copy. This browser caches it and queues changes awaiting Cloudflare.
// Local and shared copies are merged field by field against the last copy both agreed on ("base"): whichever side changed
// a field wins; only when both changed the same field does the newer timestamp decide. The server refuses a save made
// from an out-of-date copy (409), and the device merges and tries again, so one device can't wipe another's edits.
// Because nothing is ever deleted, the app "un-sets" a field by storing null (or false for flags), never by removing it.
(() => {
  const KEYS = ['edits', 'board', 'places', 'seen']; // what syncs (seen: bot finds you've looked at); view/sort/filters/collapse stay per device
  const LS = localStorage, P = 'ah.';
  const read = (k, d) => { try { const v = LS.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const rawSet = Storage.prototype.setItem;
  const write = (k, v) => rawSet.call(LS, P + k, JSON.stringify(v));

  // Remove obsolete key parameters from old bookmarks.
  const u = new URL(location.href);
  if (u.searchParams.has('key')) { u.searchParams.delete('key'); history.replaceState(null, '', u); }
  const VIEW = u.searchParams.has('view'); // the view-only link: reads the shared copy, never writes to it
  const reloadKey = window.parent !== window && u.searchParams.has('mobile-preview') ? 'ah.preview.syncReload' : 'ah.syncReload';

  const local = () => Object.fromEntries(KEYS.map((k) => [k, read(k, {})]));
  const localTs = () => read('syncTs', 0);   // when this device last changed or received synced data
  const baseTs = () => read('baseTs', null); // the server's ts of the copy in "base" (null: never agreed yet)

  const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);
  // One value, three ways: the side that changed it since base wins; both changed -> the newer side (rWins).
  const pick = (b, m, r, rWins) => {
    if (m === undefined) return r;
    if (r === undefined || same(m, r)) return m;
    const mc = !same(m, b), rc = !same(r, b);
    if (mc !== rc) return mc ? m : r;
    return rWins ? r : m;
  };
  // { id: { field: value } } (edits, places) field by field. deep = false (board): each grouping's columns as one unit,
  // so a card dragged between columns on two devices can't end up in two columns or none.
  const merge3 = (base, mine, remote, rWins, deep = true) => {
    const out = {};
    for (const id of new Set([...Object.keys(mine || {}), ...Object.keys(remote || {})])) {
      const b = base?.[id], m = mine?.[id], r = remote?.[id];
      if (deep && isObj(m) && isObj(r)) {
        const o = {};
        for (const f of new Set([...Object.keys(m), ...Object.keys(r)])) o[f] = pick(isObj(b) ? b[f] : undefined, m[f], r[f], rWins);
        out[id] = o;
      } else out[id] = pick(b, m, r, rWins);
    }
    return out;
  };
  // Compare ignoring key order: two devices can hold the same fields in a different order, and treating that as a
  // difference made them upload to each other forever.
  const sorted = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sorted(v[k])])) : v);
  const same = (x, y) => JSON.stringify(sorted(x)) === JSON.stringify(sorted(y));

  const status = (text) => {
    const el = document.querySelector('#sync-status');
    if (el) { el.textContent = text; el.hidden = !text; }
  };
  let reloading = false; // the first pull is about to reload the page with merged data
  let pushT = null, pulling = false, pushing = false, revision = 0, conflicts = 0;
  async function push() {
    if (pushing || VIEW) return;
    pushing = true;
    const sentRevision = revision, data = local();
    let stale = false;
    try {
      // base: the server copy this one was built on. The server refuses it (409) if someone saved since.
      const r = await fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ data, base: baseTs(), ts: Date.now() }) });
      if (r.ok) {
        const { ts } = await r.json();
        write('syncBase', data); write('baseTs', ts); conflicts = 0; // the server now holds exactly what was sent
        if (sentRevision === revision) { write('pendingSync', false); write('syncTs', ts); status(''); }
      } else if (r.status === 409) stale = true;
      else status('Edits are waiting to sync. Cloudflare did not accept the save yet.');
    } catch {
      status('Edits are waiting to sync. Check your connection.');
    } finally {
      pushing = false;
      // Out of date: merge the newer shared copy in, then pull() saves the result. Give up after a few rounds in a row.
      if (stale) { if (++conflicts <= 3) pull(false); else status('Edits are waiting to sync. Reload the page to retry.'); }
      else if (sentRevision !== revision) schedulePush();
    }
  }
  const schedulePush = () => { clearTimeout(pushT); pushT = setTimeout(push, document.body?.matches('.h3dmode, .starrmode') ? 4000 : 800); /* 3D tabs: moving furniture makes many small saves; send them together */ };

  // Any app write to a synced key -> mark it newer and push it.
  Storage.prototype.setItem = function (k, v) {
    if (VIEW && this === LS && KEYS.some((s) => k === P + s)) return;
    rawSet.call(this, k, v);
    if (this === LS && KEYS.some((s) => k === P + s) && !pulling) {
      revision++;
      write('pendingSync', true);
      write('syncTs', Date.now());
      schedulePush();
    }
  };

  const busy = () => document.querySelector('dialog[open], .inl, .editing, .sortable-chosen, #lb:not([hidden]), .cpop:not([hidden]), .cmenu:not([hidden]), .leaflet-popup');
  async function pull(first) {
    if (pushing) return;
    // Always read the shared copy first, even with edits waiting: pushing blind would overwrite other devices' edits.
    let remote;
    // Ask only for changes: with an agreed copy ("base") on hand, an unchanged server answers { same } and base stands in for its data.
    const haveBase = read('syncBase', null), haveTs = baseTs();
    const q = haveBase && Number.isFinite(haveTs) ? '?ts=' + haveTs : '';
    try { const r = await fetch('/api/state' + q, { cache: 'no-store' }); if (!r.ok) return; remote = await r.json(); } catch { return; }
    if (remote?.same) { if (remote.ts !== haveTs) return; remote = { data: haveBase, ts: haveTs }; }
    if (pushing) return;
    const mine = local();
    const hasLocal = KEYS.some((k) => Object.keys(mine[k] || {}).length);
    if (!remote.data) { if (hasLocal) push(); return; }            // shared copy empty: seed it from this device, never the reverse
    // No base yet (first run of this version): with nothing waiting, this device's copy is what it last agreed on;
    // with edits waiting, treat every field as changed on both sides and let timestamps decide, as before.
    const base = read('syncBase', null) || (read('pendingSync', false) ? {} : mine);
    const rNewer = remote.ts > localTs();
    const merged = Object.fromEntries(KEYS.map((k) => [k, merge3(base[k] || {}, mine[k] || {}, remote.data[k] || {}, rNewer, k !== 'board')]));
    // Upload edits that were saved locally but have not reached Cloudflare.
    const remoteMissing = KEYS.some((k) => !same(merged[k], remote.data[k] || {}));
    const absorb = () => { write('syncBase', remote.data); write('baseTs', remote.ts); }; // only once this page holds the remote copy
    if (!KEYS.some((k) => !same(merged[k], mine[k] || {}))) { absorb(); if (remoteMissing) push(); else write('pendingSync', false); return; }
    if (!first && busy()) return;                                   // don't yank the page while you're editing; try next time
    pulling = true;
    KEYS.forEach((k) => write(k, merged[k]));
    absorb();
    write('pendingSync', remoteMissing);
    write('syncTs', Math.max(remote.ts, localTs()));
    pulling = false;
    reloading = true;
    // Reload straight away (no waiting on an upload, during which a tap could overwrite what was just merged).
    // The fresh page's first pull uploads anything the shared copy is still missing, and the app puts the map back where it was.
    try { sessionStorage.setItem(reloadKey, '1'); } catch { /* private mode */ }
    location.reload();
  }

  // Another tab (or the mobile preview frame) changed the synced copy: this page's in-memory copy is now stale, and its
  // next save would write the old values back. Reload once nothing is being edited.
  const reloadWhenIdle = () => { if (busy()) { setTimeout(reloadWhenIdle, 1000); return; } try { sessionStorage.setItem(reloadKey, '1'); } catch { /* private mode */ } location.reload(); };
  let reloadQueued = false;
  window.addEventListener('storage', (e) => { if (!reloadQueued && KEYS.some((k) => e.key === P + k)) { reloadQueued = true; reloadWhenIdle(); } });
  // Resolves once this device holds the shared copy (false: the page is reloading with it). The app waits for it before
  // deciding which bot finds are new, so finds already looked at on another device don't count as new here.
  window.syncReady = pull(true).then(() => !reloading, () => true);
  window.addEventListener('online', () => pull(false));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(false); });
  setInterval(() => { if (document.visibilityState === 'visible') pull(false); }, 30000);
})();
