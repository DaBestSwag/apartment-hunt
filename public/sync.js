// Cloudflare holds the shared copy. This browser caches it and queues changes awaiting Cloudflare.
// Local and shared copies are merged field by field. When values conflict, the newer timestamp wins.
// Because nothing is ever deleted, the app "un-sets" a field by storing null (or false for flags), never by removing it.
(() => {
  const KEYS = ['edits', 'board', 'places']; // what syncs; view/sort/filters/collapse stay per device
  const LS = localStorage, P = 'ah.';
  const read = (k, d) => { try { const v = LS.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return d; } };
  const rawSet = Storage.prototype.setItem;
  const write = (k, v) => rawSet.call(LS, P + k, JSON.stringify(v));

  // Unlock link: ...workers.dev/?key=XXXX  -> remembered on this device, then removed from the address bar.
  const u = new URL(location.href), qk = u.searchParams.get('key');
  if (qk) { write('key', qk); u.searchParams.delete('key'); history.replaceState(null, '', u); }
  const key = () => read('key', '');

  const local = () => Object.fromEntries(KEYS.map((k) => [k, read(k, {})]));
  const localTs = () => read('syncTs', 0);   // when this device last changed or received synced data

  // Field-level merge of { id: { field: value } } (edits) and plain maps (board).
  const merge = (a, b, bNewer) => {
    const out = { ...a };
    for (const [id, v] of Object.entries(b || {})) {
      if (!(id in out)) out[id] = v;
      else if (v && typeof v === 'object' && !Array.isArray(v) && out[id] && typeof out[id] === 'object' && !Array.isArray(out[id])) {
        const m = { ...out[id] };
        for (const [f, fv] of Object.entries(v)) if (!(f in m) || bNewer) m[f] = fv;
        out[id] = m;
      } else if (bNewer) out[id] = v;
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
  let pushT = null, pulling = false, pushing = false, revision = 0;
  async function push() {
    if (!key() || pushing) return;
    pushing = true;
    const sentRevision = revision;
    const ts = Date.now();
    try {
      const r = await fetch('/api/state', { method: 'PUT', headers: { 'content-type': 'application/json', 'x-edit-key': key() }, body: JSON.stringify({ data: local(), ts }) });
      if (r.ok && sentRevision === revision) {
        write('pendingSync', false); write('syncTs', ts); status('');
      } else if (r.status === 403) status('Edits are waiting to sync. Open your private edit link to unlock this device.');
      else if (!r.ok) status('Edits are waiting to sync. Cloudflare did not accept the save yet.');
    } catch {
      status('Edits are waiting to sync. Check your connection.');
    } finally {
      pushing = false;
      if (sentRevision !== revision) schedulePush();
    }
  }
  const schedulePush = () => { clearTimeout(pushT); pushT = setTimeout(push, 800); };

  // Any app write to a synced key -> mark it newer and push it.
  Storage.prototype.setItem = function (k, v) {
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
    if (!first && key() && read('pendingSync', false)) return push();
    let remote;
    try { const r = await fetch('/api/state', { cache: 'no-store' }); if (!r.ok) return; remote = await r.json(); } catch { return; }
    const mine = local();
    const hasLocal = KEYS.some((k) => Object.keys(mine[k] || {}).length);
    if (!remote.data) { if (hasLocal) push(); return; }            // shared copy empty: seed it from this device, never the reverse
    const rNewer = remote.ts > localTs();
    const merged = Object.fromEntries(KEYS.map((k) => [k, merge(mine[k] || {}, remote.data[k] || {}, rNewer)]));
    // Things only this device has (made before it was unlocked) get uploaded too.
    const remoteMissing = KEYS.some((k) => !same(merged[k], remote.data[k] || {}));
    if (!KEYS.some((k) => !same(merged[k], mine[k] || {}))) { if (remoteMissing) push(); return; }
    if (!first && busy()) return;                                   // don't yank the page while you're editing; try next time
    pulling = true;
    KEYS.forEach((k) => write(k, merged[k]));
    write('syncTs', Math.max(remote.ts, localTs()));
    pulling = false;
    // Reload straight away (no waiting on an upload, during which a tap could overwrite what was just merged).
    // The fresh page's first pull uploads anything the shared copy is still missing, and the app puts the map back where it was.
    try { sessionStorage.setItem('ah.syncReload', '1'); } catch { /* private mode */ }
    location.reload();
  }

  pull(true);
  window.addEventListener('online', () => pull(false));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pull(false); });
  setInterval(() => { if (document.visibilityState === 'visible') pull(false); }, 30000);
})();
