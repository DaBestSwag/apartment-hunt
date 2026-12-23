// "14H Buy" tab. List: everything in the 14 Harrison 3D model with its size, what still has to be bought, how close a match must be
// and the most to pay. Inquiry: listings found for each thing, how far off their size is, and where the conversation stands.
// Saved in the site's shared edits as edits.buy, one JSON string per record ("" or null = gone):
//   g:<object id>  { s: need|have|bought|skip, m: max price each, t: 5|10|20 }   settings of a thing (identical objects share one record)
//   c:<id>         { n, w, d, h, q }                                             something to buy that isn't in the 3D model
//   l:<id>         { g, n, u, p, w, d, a, f, s }                                 a listing: for which object, title, link, price, size, area, fit note, status
// The site is public: no seller names, phone numbers or messages belong in here.
import { START, LOCKED } from './h3d-items.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EASE = 'cubic-bezier(.2,.8,.2,1)', rnd = (v) => Math.round(v * 2) / 2, money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const ft = (v) => { const t = Math.round(v), f = Math.floor(t / 12); return `${f}′${t - f * 12}″`; };
const STATES = [['need', 'Need'], ['have', 'Have'], ['bought', 'Bought'], ['skip', 'Skip']], TIERS = [[5, 'Close'], [10, 'Near'], [20, 'Loose']];
const STEPS = [['found', 'Found'], ['pick', 'Picked'], ['sent', 'Messaged'], ['reply', 'Replied'], ['pickup', 'Pickup set'], ['bought', 'Bought'], ['pass', 'Passed']];
const KINDS = [ // in this order; the first whose shapes hold the object
  ['Couches', 'sofa sectional armchair ottoman patiosofa patiosectional patiochair lounge'],
  ['Tables and counters', 'table round plastic island desk ldesk deskset standing counter picnic'],
  ['Chairs', 'chair foldchair foldedchair chairstack office stool bench'],
  ['Beds and storage', 'bed bunk dresser wardrobe shelf cubes wire console shoerack rack nightstand cart ledge'],
  ['TV and games', 'tv foosball pool pingpong beerpong poker airhockey multigame arcade darts hoop'],
  ['Outdoor', 'grill firepit hammock cooler'],
  ['Electronics and appliances', 'tvstandup screen laptop keyboard soundbar subwoofer satellite partyspeaker projector projstand microwave airfryer minifridge fridge dishwasher induction griddle washer ac'],
  ['Lights and decor', 'lamp sconce globe rug roundrug plant mirror'],
];
const OWNED = /monitor|soundbar|griddle/i; // Evan has these already
const NOT_BOUGHT = new Set(['person', 'lights', 'jacket', 'hoodie', 'pocket', 'shoes']);
const read = (v) => { try { const o = typeof v === 'string' && v ? JSON.parse(v) : null; return o && typeof o === 'object' ? o : null; } catch { return null; } };
const link = (u) => (/^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '');
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function mount(root, api) {
  let sub = api.store.get('buy.sub', 'list'), sort = api.store.get('buy.sort', 'size'), only = api.store.get('buy.only', 'all'), find = '', adding = '';
  root.innerHTML = `<div class="buy"><div class="buy-head"><nav class="seg small buy-tabs" style="--n:2" role="tablist" aria-label="14H Buy"><span class="ind"></span><button type="button" role="tab" data-sub="list">List</button><button type="button" role="tab" data-sub="inq">Inquiry</button></nav>
    <p class="buy-sum" role="status"></p><button type="button" class="btn primary buy-add"></button></div>
    <div class="buy-tools"><label class="lsearch"><input type="search" placeholder="Search" aria-label="Search things to buy" autocomplete="off"></label><div class="chips scroll buy-chips"></div></div><div class="buy-body"></div></div>
    <dialog class="edlg" aria-labelledby="buy-dt"><form novalidate><div class="edit-head"><h2 id="buy-dt"></h2></div><div class="edit-body"></div><div class="edit-foot"><span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Add</button></div></form></dialog>`;
  const $ = (s, r = root) => r.querySelector(s), $$ = (s, r = root) => [...r.querySelectorAll(s)], body = $('.buy-body'), dlg = $('dialog');
  const recs = () => api.get(), save = (id, o) => api.save({ [id]: o && JSON.stringify(o) });

  /* Things to buy: the 3D model's objects, identical ones together, plus the ones added here. */
  function things() {
    const saved = api.items(), all = Object.fromEntries(Object.entries(START)), out = new Map(), r = recs();
    for (const [id, v] of Object.entries(saved)) { if (LOCKED.has(id)) continue; if (v === 'x') delete all[id]; else { const o = read(v); if (o) all[id] = o; } }
    for (const [id, o] of Object.entries(all)) {
      if (o.b || LOCKED.has(id) || NOT_BOUGHT.has(o.s) || !(o.w > 0 && o.d > 0 && o.h > 0)) continue;
      const key = [o.n, o.s, o.w, o.d, o.h].join('|'); if (!out.has(key)) out.set(key, { n: String(o.n || 'Object'), s: o.s, w: o.w, d: o.d, h: o.h, ids: [], yard: 0, c: o.c });
      const t = out.get(key); t.ids.push(id); if (o.z < -3.98) t.yard++;
    }
    for (const [k, v] of Object.entries(r)) if (k.startsWith('c:')) { const o = read(v); if (o) out.set(k, { n: String(o.n || 'Thing'), s: '', own: k, w: +o.w || 0, d: +o.d || 0, h: +o.h || 0, ids: [k], qty: Math.max(1, +o.q || 1), yard: 0 }); }
    return [...out.values()].map((t) => {
      t.ids.sort(); const at = t.ids.find((id) => read(r['g:' + id])) || t.ids[0], g = read(r['g:' + at]) || {}; t.id = at; t.qty ||= t.ids.length;
      const k = t.own ? -1 : KINDS.findIndex(([, l]) => l.split(' ').includes(t.s)); t.kind = t.own ? 'Added by you' : KINDS[k]?.[0] || 'Kitchen and small things';
      t.st = STATES.some(([s]) => s === g.s) ? g.s : OWNED.test(t.n) ? 'have' : t.own || (k >= 0 && k < 6) ? 'need' : ''; t.max = +g.m > 0 ? +g.m : 0; t.tol = TIERS.some(([v]) => v === g.t) ? g.t : 10; t.set = g; return t;
    });
  }
  const setThing = (t, patch) => { const o = { ...t.set, ...patch }; for (const k of Object.keys(o)) if (o[k] === '' || o[k] === 0) delete o[k]; save('g:' + t.id, o); };
  const listings = () => Object.entries(recs()).filter(([k]) => k.startsWith('l:')).map(([id, v]) => ({ ...(read(v) || {}), id, ok: !!read(v) })).filter((l) => l.ok);
  /* How far off a listing's size is. Sides compare long to long, so "30 x 60" matches a 60 x 30 table. */
  function compare(l, t) {
    const a = [+l.w || 0, +l.d || 0], b = [t.w, t.d]; if (!a[0] || !b[0]) return { off: null, text: 'Size not listed' };
    if (a[1] && b[1]) { a.sort((x, y) => y - x); b.sort((x, y) => y - x); }
    const off = Math.max(Math.abs(a[0] / b[0] - 1), a[1] && b[1] ? Math.abs(a[1] / b[1] - 1) : 0) * 100, say = (v, more, less) => (Math.abs(v) < 0.5 ? '' : `${rnd(Math.abs(v))} in ${v > 0 ? more : less}`);
    return { off, text: [say(a[0] - b[0], 'longer', 'shorter'), a[1] && b[1] ? say(a[1] - b[1], 'deeper', 'shallower') : 'depth not listed'].filter(Boolean).join(', ') || 'Same size' };
  }
  const tier = (off) => (off === null ? ['ask', 'Ask for size'] : off <= 5 ? ['yes', 'Close'] : off <= 10 ? ['near', 'Near'] : off <= 20 ? ['maybe', 'Loose'] : ['no', 'Too far off']);
  const range = (v, p) => `${Math.ceil(v * (1 - p / 100))}–${Math.floor(v * (1 + p / 100))}`;
  const size = (t) => (t.w && t.d ? `${t.w} × ${t.d}${t.h ? ` × ${t.h}` : ''} in` : 'No size yet'), aim = (t) => (t.w && t.d ? `${range(t.w, t.tol)} × ${range(t.d, t.tol)} in` : 'Any size');
  const word = (t) => t.n.replace(/\s*\d+(?:\.\d+)?\s*(?:"|″|ft)/g, '').trim(), search = (t) => `https://www.facebook.com/marketplace/nyc/search?query=${encodeURIComponent(/^tv/i.test(t.n) ? t.n.replace(/["″]/g, ' inch') : word(t))}${t.max ? `&maxPrice=${t.max}` : ''}`;
  const seg = (attr, l, on, label) => `<div class="seg buy-seg" style="--n:${l.length};--i:${Math.max(0, l.findIndex(([v]) => v === on))}" role="group" aria-label="${esc(label)}">${l.some(([v]) => v === on) ? '<span class="ind"></span>' : ''}${l.map(([v, n]) => `<button type="button" data-${attr}="${v}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${n}</button>`).join('')}</div>`;
  const section = (key, name, n, html) => { const id = 'buy-' + key, shut = !!api.shut(id); return `<section class="buy-sec"><div class="section-head"><button class="collapse" type="button" data-collapse="${esc(id)}" aria-label="Collapse or expand ${esc(name)}" aria-expanded="${!shut}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button><h2>${esc(name)} <span class="badge">${n}</span></h2></div><div class="collapsible" data-collapsible="${esc(id)}" data-open="${!shut}"><div class="inner"><div class="buy-rows">${html}</div></div></div></section>`; };
  const hit = (...s) => { const q = find.trim().toLowerCase(); return !q || q.split(/\s+/).every((w) => s.join(' ').toLowerCase().includes(w)); };

  function drawList(all) {
    const n = (s) => all.filter((t) => t.st === s).length, chips = [['all', 'All'], ...STATES, ['', 'Not sorted']];
    $('.buy-chips').innerHTML = chips.map(([v, l]) => `<button type="button" class="chip-btn ${only === v ? 'on' : ''}" data-only="${v}" aria-pressed="${only === v}">${l} · ${v === 'all' ? all.length : n(v)}</button>`).join('') + `<select class="fsel" data-sort aria-label="Sort">${[['size', 'Biggest first'], ['name', 'Name'], ['max', 'Max price']].map(([v, l]) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const by = { size: (a, b) => b.w * b.d - a.w * a.d, name: (a, b) => a.n.localeCompare(b.n), max: (a, b) => b.max - a.max }[sort] || (() => 0), ls = listings();
    const show = all.filter((t) => (only === 'all' || t.st === only) && hit(t.n, t.kind, t.yard ? 'yard backyard outdoor' : 'inside')).sort((a, b) => by(a, b) || a.n.localeCompare(b.n));
    body.innerHTML = [...KINDS.map(([k]) => k), 'Added by you', 'Kitchen and small things'].map((k) => {
      const l = show.filter((t) => t.kind === k); if (!l.length) return '';
      return section(k.toLowerCase().replace(/\W+/g, '-'), k, l.length, l.map((t) => { const m = ls.filter((x) => t.ids.includes(x.g)).length; return `<article class="buy-row" data-id="${esc(t.id)}">
        <div class="buy-what"><h3>${esc(t.n)}${t.qty > 1 ? ` <b>× ${t.qty}</b>` : ''}</h3><p>${esc(size(t))}${t.w >= 24 ? ` <span>(${ft(t.w)} long)</span>` : ''}</p><p class="buy-dim">${t.own ? 'Not in the 3D model' : t.yard === t.ids.length ? 'Backyard' : t.yard ? `${t.yard} in the backyard, ${t.ids.length - t.yard} inside` : 'Inside'}</p></div>
        <div class="buy-ctl">${seg('st', STATES, t.st, 'Do you need it')}</div>
        <div class="buy-ctl">${t.w && t.d ? seg('tol', TIERS, t.tol, 'How close the size must be') : ''}<p class="buy-dim buy-aim">Look for ${esc(aim(t))}</p></div>
        <div class="buy-end"><label class="buy-max"><span>Max $</span><input inputmode="numeric" maxlength="6" value="${t.max || ''}" placeholder="–" aria-label="Most to pay for each ${esc(t.n)}"></label><a class="btn" href="${esc(search(t))}" target="_blank" rel="noopener">Search</a><button type="button" class="btn" data-go>Matches · ${m}</button>${t.own ? '<button type="button" class="btn" data-del>Delete</button>' : ''}</div></article>`; }).join(''));
    }).join('') || `<p class="empty">Nothing here. Try another filter, or use + Add thing.</p>`;
  }

  function drawInq(all) {
    const ls = listings(), n = (s) => ls.filter((l) => (l.s || 'found') === s).length;
    $('.buy-chips').innerHTML = [['all', 'All'], ...STEPS].map(([v, l]) => `<button type="button" class="chip-btn ${step === v ? 'on' : ''}" data-step="${v}" aria-pressed="${step === v}">${l} · ${v === 'all' ? ls.length : n(v)}</button>`).join('');
    const pool = ls.filter((l) => step === 'all' || (l.s || 'found') === step), used = new Set(), groups = all.map((t) => { const l = pool.filter((x) => t.ids.includes(x.g)); l.forEach((x) => used.add(x.id)); return { t, l }; }).filter((g) => g.l.length); const left = pool.filter((x) => !used.has(x.id)); if (left.length) groups.push({ t: null, l: left });
    body.innerHTML = groups.map(({ t, l }) => {
      const rows = l.map((x) => ({ x, c: t ? compare(x, t) : { off: null, text: 'No longer in the 3D model' } })).filter(({ x }) => hit(x.n, x.a, t?.n)).sort((a, b) => (a.x.s === 'pass') - (b.x.s === 'pass') || (a.c.off ?? 999) - (b.c.off ?? 999)), keep = ({ x, c }) => !t || c.off === null || c.off <= t.tol || (x.s && x.s !== 'found'), near = rows.filter(keep), hid = rows.length - near.length, all1 = t && more.has(t.id), show = all1 ? rows : near; if (!rows.length) return '';
      return section('inq-' + (t ? t.id : 'other'), t ? t.n : 'Other', rows.length, `${t ? `<div class="buy-for"><p>Yours: ${esc(size(t))}${t.max ? ` · up to ${money(t.max)}` : ''}</p>${t.w && t.d ? `<div data-id="${esc(t.id)}">${seg('tol', TIERS, t.tol, 'How close the size must be')}</div>` : ''}</div>` : ''}${show.map(({ x, c }) => { const [k, name] = tier(c.off), over = t?.max && +x.p > t.max; return `<article class="buy-row buy-lst ${x.s === 'pass' ? 'off' : ''}" data-l="${esc(x.id)}">
        <div class="buy-what"><h3>${link(x.u) ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.n || 'Listing')}</a>` : esc(x.n || 'Listing')}</h3><p>${+x.w ? esc([+x.w, +x.d || '?'].join(' × ')) + ' in' : 'No size in the listing'}${x.a ? ` · ${esc(x.a)}` : ''}</p>${x.f ? `<p class="buy-dim">${esc(x.f)}</p>` : ''}</div>
        <div class="buy-price ${over ? 'over' : ''}">${Number.isFinite(+x.p) && x.p !== '' && x.p != null ? (+x.p ? money(+x.p) : 'Free') : 'No price'}${over ? '<small>over your max</small>' : ''}</div>
        <div class="buy-fit"><span class="buy-tier" data-k="${k}">${name}</span><p class="buy-dim">${esc(c.text)}</p></div>
        <div class="buy-end"><button type="button" class="chip-btn ${(x.s || 'found') !== 'found' && x.s !== 'pass' ? 'on' : ''}" data-pick aria-pressed="${(x.s || 'found') !== 'found' && x.s !== 'pass'}" ${['found', 'pick', undefined].includes(x.s) ? '' : 'disabled'}>Message this one</button><select class="fsel" data-stat aria-label="Status">${STEPS.map(([v, s]) => `<option value="${v}" ${(x.s || 'found') === v ? 'selected' : ''}>${s}</option>`).join('')}</select><button type="button" class="btn icon" data-del aria-label="Delete this listing" title="Delete"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></article>`; }).join('')}${hid ? `<div data-id="${esc(t.id)}"><button type="button" class="btn buy-hid" data-more aria-pressed="${all1}">${all1 ? 'Hide' : 'Show'} ${hid} further off in size</button></div>` : ''}`);
    }).join('') || `<p class="empty">${ls.length ? 'Nothing matches this filter.' : 'No listings yet. Use + Add furniture listing to save one you found.'}</p>`;
  }
  let step = api.store.get('buy.step', 'all'); const more = new Set(); // things whose too-far-off listings are shown
  function render() {
    const all = things(), need = all.filter((t) => t.st === 'need'), set = need.filter((t) => t.max);
    $$('.buy-tabs button').forEach((b, i) => { const on = b.dataset.sub === sub; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) $('.buy-tabs').style.setProperty('--i', i); });
    $('.buy-sum').textContent = `${plural(need.reduce((n, t) => n + t.qty, 0), 'piece')} to buy · ${set.length ? `up to ${money(set.reduce((n, t) => n + t.max * t.qty, 0))}${set.length < need.length ? ` (${need.length - set.length} without a max price)` : ''}` : 'no max prices set'}`;
    $('.buy-add').textContent = sub === 'list' ? '+ Add thing' : '+ Add furniture listing'; (sub === 'list' ? drawList : drawInq)(all);
  }
  /* Redraw without a jump: rows that stay glide to their new place, new ones fade in, and the button you pressed keeps the focus. */
  function redraw() {
    const key = (e) => e.dataset.id || e.dataset.l, was = new Map($$('.buy-row').map((e) => [key(e), e.getBoundingClientRect().top])), inds = new Map($$('.buy-row, .buy-for > [data-id]').flatMap((e) => $$('.seg', e).map((s, i) => [key(e) + e.className.slice(0, 7) + i, s.style.getPropertyValue('--i')]))), a = document.activeElement, row = a?.closest?.('[data-id], [data-l]'), at = row && [key(row), $$('button, input, select, a', row).indexOf(a)], y = scrollY;
    render(); scrollTo({ top: y, behavior: 'instant' });
    for (const e of $$('.buy-row')) { const t = was.get(key(e)), d = t === undefined ? 0 : t - e.getBoundingClientRect().top; if (t === undefined) e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); else if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 280, easing: EASE }); }
    for (const e of $$('.buy-row, .buy-for > [data-id]')) $$('.seg', e).forEach((s, i) => { const from = inds.get(key(e) + e.className.slice(0, 7) + i), to = s.style.getPropertyValue('--i'); if (from !== undefined && from !== to && $('.ind', s)) $('.ind', s).animate([{ transform: `translateX(${from * 100}%)` }, { transform: `translateX(${to * 100}%)` }], { duration: 280, easing: EASE }); });
    if (at && at[1] >= 0) { const r = $$('[data-id], [data-l]').find((e) => key(e) === at[0]); $$('button, input, select, a', r || body)[at[1]]?.focus({ preventScroll: true }); }
  }
  const thing = (el) => { const id = el.closest('[data-id]')?.dataset.id; return id && things().find((t) => t.id === id); }, listing = (el) => { const id = el.closest('[data-l]')?.dataset.l; return id && listings().find((l) => l.id === id); };
  const setListing = (l, patch) => { const { id, ok, ...o } = l; save(id, { ...o, ...patch }); };

  /* Add a thing or a listing. */
  const fld = (label, name, more = '') => `<label class="fld"><span>${label}</span><input name="${name}" autocomplete="off" ${more}></label>`, num = 'inputmode="decimal" maxlength="6"';
  function openAdd(kind, g) {
    adding = kind; $('h2', dlg).textContent = kind === 'thing' ? 'Add a thing to buy' : 'Add a furniture listing';
    const opts = kind === 'listing' ? things().filter((t) => ['need', ''].includes(t.st) || t.ids.includes(g)).sort((a, b) => a.n.localeCompare(b.n)) : [];
    $('.edit-body', dlg).innerHTML = (kind === 'thing' ? fld('What', 'n', 'maxlength="60" required') + `<div class="trio">${fld('Length (in)', 'w', num)}${fld('Depth (in)', 'd', num)}${fld('Height (in)', 'h', num)}</div>` + fld('How many', 'q', 'inputmode="numeric" maxlength="2" value="1"')
      : `<div class="add-options buy-one"><label class="fld"><span>For</span><select name="g">${opts.map((t) => `<option value="${esc(t.id)}" ${t.ids.includes(g) ? 'selected' : ''}>${esc(t.n)} (${esc(size(t))})</option>`).join('')}</select></label></div>` + fld('Link', 'u', 'type="url" maxlength="600" placeholder="https://www.facebook.com/marketplace/item/…"') + fld('Title', 'n', 'maxlength="120" required') + `<div class="trio">${fld('Price $', 'p', num)}${fld('Length (in)', 'w', num)}${fld('Depth (in)', 'd', num)}</div>` + fld('Area', 'a', 'maxlength="60" placeholder="Bushwick"')) + '<p class="err" role="status"></p>';
    dlg.showModal();
  }
  const closeAdd = () => { if (!dlg.open || dlg.classList.contains('closing')) return; dlg.classList.add('closing'); setTimeout(() => { dlg.classList.remove('closing'); dlg.close(); }, 200); };
  $('form', dlg).addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target), v = (k) => String(f.get(k) || '').trim(), pos = (k) => { const x = parseFloat(v(k).replace(/[$,]/g, '')); return Number.isFinite(x) && x >= 0 ? x : ''; }, err = (m, k) => { $('.err', dlg).textContent = m; $(`[name="${k}"]`, dlg)?.focus(); };
    if (!v('n')) return err('Give it a name.', 'n');
    if (adding === 'thing') save('c:' + newId(), { n: v('n'), w: pos('w') || 0, d: pos('d') || 0, h: pos('h') || 0, q: Math.max(1, Math.round(pos('q') || 1)) });
    else { const u = v('u').split(/[?#]/)[0]; if (v('u') && !link(u)) return err('That link should start with https://', 'u'); if (u && listings().some((l) => l.u === u)) return err('That listing is already saved.', 'u'); save('l:' + newId(), { g: v('g'), n: v('n'), u, p: pos('p'), w: pos('w'), d: pos('d'), a: v('a'), s: 'found' }); if (step !== 'found') setStep('all'); }
    closeAdd(); redraw(); api.toast(adding === 'thing' ? 'Added to the list' : 'Listing saved', api.undo);
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeAdd(); }); dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) closeAdd(); });

  const setStep = (v) => { step = v; api.store.set('buy.step', v); };
  function goSub(v) { if (v === sub) return; const dir = v === 'inq' ? 1 : -1; sub = v; api.store.set('buy.sub', v); find = ''; $('.lsearch input').value = ''; render(); body.animate([{ opacity: 0, transform: `translateX(${dir * 16}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || dlg.contains(b)) return; const d = b.dataset;
    if (d.sub) goSub(d.sub); else if (b.classList.contains('buy-add')) openAdd(sub === 'list' ? 'thing' : 'listing');
    else if ('only' in d) { only = d.only; api.store.set('buy.only', only); redraw(); } else if (d.step) { setStep(d.step); redraw(); }
    else if (d.st) { const t = thing(b); if (t) { setThing(t, { s: d.st }); redraw(); } } else if (d.tol) { const t = thing(b); if (t) { setThing(t, { t: +d.tol }); redraw(); } }
    else if ('more' in d) { const id = b.closest('[data-id]').dataset.id; if (!more.delete(id)) more.add(id); redraw(); }
    else if ('go' in d) { const t = thing(b); setStep('all'); goSub('inq'); find = t.n; $('.lsearch input').value = t.n; render(); if (!$('.buy-row')) openAdd('listing', t.id); }
    else if ('pick' in d) { const l = listing(b); if (l) { setListing(l, { s: l.s === 'pick' ? 'found' : 'pick' }); redraw(); } }
    else if ('del' in d) { const l = listing(b), t = !l && thing(b), id = l ? l.id : t?.own; if (id) { save(id, null); redraw(); api.toast(`${l ? 'Listing' : t.n} deleted`, api.undo); } }
  });
  root.addEventListener('change', (e) => {
    const el = e.target; if (dlg.contains(el)) return; if ('sort' in el.dataset) { sort = el.value; api.store.set('buy.sort', sort); redraw(); }
    else if ('stat' in el.dataset) { const l = listing(el); if (l) { setListing(l, { s: el.value }); redraw(); } }
    else if (el.closest('.buy-max')) { const t = thing(el), v = Math.round(+el.value.replace(/[^\d.]/g, '')) || 0; if (t && v !== t.max) { setThing(t, { m: v }); redraw(); } else el.value = t?.max || ''; }
  });
  root.addEventListener('input', (e) => { if (e.target.closest('.lsearch')) { find = e.target.value; (sub === 'list' ? drawList : drawInq)(things()); } });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.buy-max')) e.target.blur(); });
  root.addEventListener('focusin', (e) => root.classList.toggle('editing', !!e.target.closest('.buy-max, .lsearch'))); root.addEventListener('focusout', () => root.classList.remove('editing')); // a sync waits while you type
  render();
  return { refresh: redraw };
}
