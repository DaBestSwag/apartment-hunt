// "WIFI" tab: internet plans for 14 Harrison, what each costs a year and a month with its special and after it, and which one is picked.
// Your pick and plans added by hand are in the site's shared edits as edits.wifi: { pick: plan id ('none' = unstarred, nothing saved yet = Fios 1 Gig), "p:<id>": JSON text of a plan (null = deleted), "g:<id>": the same for routers and repeaters }.
// How you look at it (sort, Auto Pay, where the router and repeater go) stays on this device.
// The built-in prices were read on each company's own site for this address on CHECKED. To update one, change it here.
const CHECKED = 'December 25, 2026', EXTENDER = 80; // the TP-Link RE615X below, at its regular price
// m: monthly price with Auto Pay. free: free months first. intro: months the special lasts, after: price once it ends. hold: months the company holds the price.
// ap: extra a month without Auto Pay. wifi: monthly WiFi fee. ext: 1 = a yard extender comes free if their test shows you need it. up / down: Mbps.
const FIOS = { co: 'Verizon Fios', u: 'https://www.verizon.com/home/internet/fios-fastest-internet/', free: 2, ap: 10 }, SPEC = { co: 'Spectrum', u: 'https://www.spectrum.com/internet', intro: 12, setup: 20, setupN: 'activation' };
const PLANS = [
  { ...FIOS, id: 'fios-300', n: '300 Mbps', down: 300, up: 300, m: 30, hold: 36, setup: 50 },
  { ...FIOS, id: 'fios-500', n: '500 Mbps', down: 500, up: 500, m: 65, hold: 36, setup: 50 },
  { ...FIOS, id: 'fios-1g', n: '1 Gig', down: 940, up: 880, m: 80, hold: 60, gift: 200, ext: 1, note: 'Or take a Samsung 43″ TV and soundbar (that offer ends January 6) or a Skylight calendar instead of the gift card.' },
  { ...FIOS, id: 'fios-2g', n: '2 Gig', down: 2300, up: 2300, m: 90, hold: 60, gift: 200, ext: 1, note: 'Most phones and laptops can’t use this much speed over WiFi.' },
  { ...FIOS, id: 'fios-5g', n: '5 Gig', down: 5300, up: 5300, m: 100, hold: 60, gift: 250, ext: 1, note: 'Most phones and laptops can’t use this much speed over WiFi.' },
  { ...SPEC, id: 'spec-500', n: '500 Mbps', down: 572, up: 23, m: 40, after: 85, wifi: 10 },
  { ...SPEC, id: 'spec-1g', n: '1 Gig', down: 1045, up: 40, m: 60, after: 105 },
];
// Routers and repeaters for the yard. k: router, rep (plug-in repeater) or out (weatherproof, on the back wall).
const KINDS = { rep: 'Plug-in repeater', router: 'Router', out: 'Outdoor unit' };
const GEAR = [
  { id: 'own', k: 'router', n: 'Router that comes with the plan', c: 'Included', w: 'Nothing to buy' },
  { id: 'be63', k: 'router', n: 'TP-Link Deco BE63', c: '$200', w: 'Any plan. Faster indoors, about the same reach outside', u: 'https://shop.tp-link.com/products/deco-be63-1-pack' },
  { id: 'vz', k: 'rep', n: 'Verizon’s own extender', c: 'Free', w: 'Fios 1 Gig and up, if their test shows you need it or you report weak WiFi' },
  { id: 're615x', k: 'rep', n: 'TP-Link RE615X', c: '$80', w: 'Any router', u: 'https://www.bhphotovideo.com/c/product/1794034-REG/tp_link_re615x_ax1800_wifi_6.html' },
  { id: 're715x', k: 'rep', n: 'TP-Link RE715X', c: '$120', w: 'Any router. Faster than the RE615X, same signal strength', u: 'https://www.bhphotovideo.com/c/product/1722314-REG/tp_link_re715x_ax3000_wi_fi_6.html' },
  { id: 'be25o', k: 'out', n: 'TP-Link Deco BE25-Outdoor', c: '$150', w: 'A cable to your router, or another Deco near the yard window', u: 'https://www.bhphotovideo.com/c/product/1891974-REG/tp_link_deco_be25_outdoor_1_pack_deco_be25_outdoor_be5000_outdoor_indoor.html' },
  { id: 'eero', k: 'out', n: 'eero Outdoor 7', c: '$400', w: 'An eero inside, by the yard window or joined by a cable. Price includes its power adapter', u: 'https://eero.com/shop/eero-outdoor-7' },
];
const OUTLET = 3.7; // metres from the one outlet seen in Evan's Room to the yard window
// Where the router and the repeater can go: name, metres to the back wall, inside walls on the way. From the 3D tab's room sizes.
const SPOTS = { front: ['Freddy’s Room', 15, 3], mid: ['Living room', 7.6, 1], back: ['Evan’s Room', OUTLET, 0] };
const LEVELS = ['Barely', 'Weak', 'OK', 'Strong'];
/* Estimated 5 GHz signal so many metres into the yard, as 0 to 3. Typical losses: 4 dB an inside wall, 15 the back wall (siding outside, inside unknown; brick is 10 to 20), 8 through the window, in line with it. A repeater is only as good as what reaches it. An outdoor unit is assumed to be fed by a cable or a matching unit by the window. */
export function reach(kind, spot, yard, rep = 'back') {
  const at = (power, d, loss) => power - 47 - 22 * Math.log10(d) - loss, out = (power, k) => at(power, SPOTS[k][1] + yard, SPOTS[k][2] * 4 + (k === 'back' ? 8 : 15));
  const [, m, walls] = SPOTS[spot], [, m2, walls2] = SPOTS[rep], fed = rep === spot ? 0 : at(24, Math.abs(m - m2), Math.abs(walls - walls2) * 4);
  const v = kind === 'out' ? at(24, yard, 0) : kind === 'router' ? out(24, spot) : Math.max(out(24, spot), Math.min(out(21, rep), fed)); // your phone uses whichever is stronger
  return v >= -57 ? 3 : v >= -67 ? 2 : v >= -75 ? 1 : 0;
}
const GONE = [['Optimum', 'Its address checker sent 14 Harrison to Spectrum’s site instead of showing plans.']];

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EASE = 'cubic-bezier(.2,.8,.2,1)', money = (v) => (v < 0 ? '−$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US'), years = (y) => (y === 1 ? '1 year' : `${y} years`);
const read = (v) => { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const link = (u) => (/^https:\/\//i.test(u || '') ? u : ''), num = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
const name = (p) => [p.co, p.n].filter(Boolean).join(' ');
const after = (p) => (p.intro ? p.after : p.m) + (p.wifi || 0);
/* 100 GB at this upload speed. */
const upload = (mbps) => { if (!mbps) return 'Not listed'; const min = 800000 / mbps / 60; return min < 1 ? 'under a minute' : min < 90 ? `${Math.round(min)} min` : `${(min / 60).toFixed(1)} hours`; };
const CHEVRON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

/* What the first 12 months of service cost, special included. Setup and gift card are left out: they are in each plan's details. */
export function firstYear(p, auto) {
  const free = p.free || 0, special = p.intro ? Math.min(p.intro, 12) : 0, extra = (p.wifi || 0) + (auto ? 0 : p.ap || 0);
  return special * (p.m + extra) + (12 - free - special) * ((p.intro ? p.after : p.m) + extra);
}

export function mount(root, api) {
  const old = api.store.get('wifi', {}), pref = { auto: old.auto !== false, spot: SPOTS[old.spot] ? old.spot : 'mid', rep: SPOTS[old.rep] ? old.rep : 'back', sort: ['first', 'after', 'down', 'up'].includes(old.sort) ? old.sort : 'first' };
  const section = (id, title, html) => { const shut = !!api.shut(id); return `<section><div class="section-head"><button class="collapse" type="button" data-collapse="${id}" aria-label="Collapse or expand ${title}" aria-expanded="${!shut}">${CHEVRON}</button><h2>${title} <span class="badge"></span></h2></div><div class="collapsible" data-collapsible="${id}" data-open="${!shut}"><div class="inner">${html}</div></div></section>`; };
  const fld = (label, k, more = 'inputmode="decimal" maxlength="7"') => `<label class="fld"><span>${label}</span><input name="${k}" autocomplete="off" ${more}></label>`;
  root.innerHTML = `<div class="wifi">
    <div class="wifi-head"><p class="wifi-sum" role="status"></p><button type="button" class="btn primary" data-add>+ Add plan</button></div>
    <div class="wifi-tools">
      <div class="wifi-ctl"><span id="wifi-l-sort">Sort by</span><select class="fsel" data-sort aria-labelledby="wifi-l-sort"><option value="first">Lowest first year</option><option value="after">Lowest price after the special</option><option value="down">Fastest download</option><option value="up">Fastest upload</option></select></div>
      <div class="wifi-ctl"><span id="wifi-l-sw">Count in the prices</span><div class="chips" role="group" aria-labelledby="wifi-l-sw"><button type="button" class="chip-btn" data-auto>Auto Pay discount</button></div></div></div>
    ${section('wifi-plans', 'Plans at 14 Harrison', '<div class="wifi-cols" aria-hidden="true"><span></span><span>Plan</span><span>Speed</span><span>With the special</span><span>After the special</span><span></span></div><div class="wifi-rows"></div>')}
    ${section('wifi-rep', 'Yard range: routers and repeaters', `<div class="wifi-tools">${[['spot', 'Router goes in'], ['rep', 'Repeater goes in']].map(([p, t]) => `<div class="wifi-ctl wifi-spot"><span id="wifi-l-${p}">${t}</span><div class="seg" data-place="${p}" style="--n:3" role="group" aria-labelledby="wifi-l-${p}"><span class="ind"></span>${Object.entries(SPOTS).map(([k, [n]]) => `<button type="button" data-at="${k}">${n}</button>`).join('')}</div></div>`).join('')}<button type="button" class="btn" data-addgear>+ Add gear</button></div>
      <div class="wifi-cols wifi-g" aria-hidden="true"><span>Gear</span><span>Price</span><span>Middle of the yard</span><span>Far end, 29 ft</span><span>Needs</span><span></span></div><div class="wifi-rows wifi-gear"></div>
      <div class="wifi-tips"><p><b>Try this before buying anything:</b> ask the installer to put the router in Evan’s Room. Freddy’s Room should still be OK.</p><p><b>If it has to go somewhere else:</b> put a repeater in Evan’s Room. The only outlet seen in there is by the living room door, 12 ft from the yard window, and the bars assume you use it. Closer to the window is better.</p><p>Where the router sits matters more than which one you buy. WiFi power is limited by law, so a pricier router barely reaches farther.</p></div>`)}
    ${section('wifi-gone', 'Not at 14 Harrison', `<div class="wifi-rows">${GONE.map(([n, t]) => `<article class="wifi-row wifi-no"><h3>${n}</h3><p>${t}</p></article>`).join('')}</div>`)}
    <p class="wifi-note">Prices checked ${CHECKED} on Verizon’s and Spectrum’s own sites for this address. Verizon holds the 300 and 500 price for 3 years and the others for 5; after that it doesn’t say. Spectrum can change its price after the first year. “With the special” is what the first 12 months cost, and its monthly price is that cost averaged over the year. Yard range is worked out from the room sizes and typical wall losses, not tested there. It goes by the kind of gear and where the router and repeater sit, not by tests of each product. The back wall has siding and what’s behind it isn’t known: a light wall would be about a bar better, brick about a bar worse. Gear prices come from store pages and reviews, some of them old: the Deco BE63 is on sale from $270, and the eero price is from 2024. Check before buying. Verizon’s prices need Auto Pay from a bank account or Verizon Visa.</p></div>
    <dialog class="edlg" aria-labelledby="wifi-dt"><form novalidate><div class="edit-head"><h2 id="wifi-dt">Add a plan</h2></div><div class="edit-body">${fld('Company and plan', 'n', 'maxlength="60" placeholder="T-Mobile Home Internet"')}
      <div class="trio">${fld('$ a month', 'm')}${fld('Special, months', 'intro', 'inputmode="numeric" maxlength="2" placeholder="None"')}${fld('$ after it', 'after')}</div><div class="trio">${fld('Download Mbps', 'down')}${fld('Upload Mbps', 'up')}${fld('Setup $', 'setup')}</div>${fld('Gift card $', 'gift')}${fld('Link', 'u', 'type="url" maxlength="600" placeholder="https://"')}<p class="err" role="status"></p></div>
      <div class="edit-foot"><span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Add</button></div></form></dialog>
    <dialog class="edlg" aria-labelledby="wifi-gt"><form novalidate><div class="edit-head"><h2 id="wifi-gt">Add a router or repeater</h2></div><div class="edit-body">${fld('Name', 'n', 'maxlength="60" placeholder="Netgear EAX15"')}<label class="fld"><span>Kind</span><select class="fsel" name="k">${Object.entries(KINDS).map(([k, n]) => `<option value="${k}">${n}</option>`).join('')}</select></label>${fld('Price $', 'c')}${fld('Link', 'u', 'type="url" maxlength="600" placeholder="https://"')}<p class="err" role="status"></p></div>
      <div class="edit-foot"><span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Add</button></div></form></dialog>`;
  const $ = (s, r = root) => r.querySelector(s), list = $('.wifi-rows'), [dlg, gdlg] = root.querySelectorAll('dialog'), rows = new Map(), gears = new Map();

  const plans = () => [...PLANS, ...Object.entries(api.get()).filter(([k]) => k.startsWith('p:')).map(([id, v]) => { const o = read(v); return o && { n: String(o.n || 'Plan'), m: num(o.m), intro: num(o.intro), after: num(o.after), down: num(o.down), up: num(o.up), setup: num(o.setup), gift: num(o.gift), u: link(o.u), id, own: 1 }; }).filter(Boolean)];
  const cell = (k, label, big = '', small = '') => `<p class="wifi-cell" data-c="${k}"><span>${label}</span><b>${big}</b><small>${small}</small></p>`;
  function build(p) {
    const e = document.createElement('article'), d = 'wifi-d-' + p.id, open = api.shut(d) === false; e.className = 'wifi-row'; e.dataset.id = p.id;
    const facts = [...(p.free ? [['Free months', 'Claim them in My Verizon within 30 days of install']] : []), ['Price held', p.hold ? years(p.hold / 12) : p.own ? 'Not listed' : 'No, it can change'], ['Upload 100 GB', upload(p.up)], ['Yard repeater', p.ext ? 'Free if their test shows you need it, or if you report weak WiFi' : `${p.own ? 'Not listed' : 'Not included'}, about ${money(EXTENDER)} to buy`], ['Setup', p.setup ? `${money(p.setup)} ${p.setupN || 'setup'}` : p.own ? 'Not listed' : 'Free'], ...(p.gift ? [['Gift card', money(p.gift)]] : []), ...(p.ap ? [['Auto Pay', `Needs a bank account or Verizon Visa. Any other card adds ${money(p.ap)} a month`]] : []), ...(p.wifi ? [['WiFi fee', `${money(p.wifi)} a month, counted in every price here`]] : [])];
    e.innerHTML = `<button type="button" class="wifi-pick" data-pick aria-label="Pick ${esc(name(p))}"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/></svg></button>
      <h3>${esc(name(p))}</h3>
      ${cell('speed', 'Speed', p.down ? `${p.down.toLocaleString('en-US')} down` : 'Speed not listed', p.up ? `${p.up.toLocaleString('en-US')} up` : '')}${cell('first', 'With the special', '', p.free ? `Average, with ${p.free} months free` : p.intro ? `${p.intro < 12 ? "Average, special" : "Special"} lasts ${p.intro} months` : 'No special')}${cell('after', 'After the special', '', p.free || p.intro ? `From month ${(p.free || p.intro) + 1}` : '')}
      <button class="collapse" type="button" data-collapse="${esc(d)}" aria-label="Details of ${esc(name(p))}" aria-expanded="${open}">${CHEVRON}</button>
      <div class="collapsible wifi-more" data-collapsible="${esc(d)}" data-open="${open}"><div class="inner"><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>${p.note ? `<p>${p.note}</p>` : ''}<div class="wifi-links">${p.u ? `<a class="btn" href="${esc(p.u)}" target="_blank" rel="noopener">See the plan</a>` : ''}${p.own ? '<button type="button" class="btn danger" data-del>Delete</button>' : ''}</div></div></div>`;
    return e;
  }
  const picked = () => api.get().pick || 'fios-1g';
  const signal = (k, label) => `<p class="wifi-cell" data-c="${k}"><span>${label}</span><b class="wifi-sig"><i aria-hidden="true"><em></em><em></em><em></em></i><u></u></b></p>`;
  /* The yard table. Bars glide when the router or repeater moves. */
  function drawGear(first) {
    const own = Object.entries(api.get()).filter(([k]) => k.startsWith('g:')).map(([id, v]) => { const o = read(v); return o && { id, own: 1, n: String(o.n || 'Gear'), k: KINDS[o.k] ? o.k : 'rep', c: num(o.c) ? money(o.c) : 'Not listed', w: 'Added by hand', u: link(o.u) }; }).filter(Boolean), all = [...GEAR, ...own], box = $('.wifi-gear');
    for (const [id, e] of gears) if (!all.some((g) => g.id === id)) { gears.delete(id); e.style.pointerEvents = 'none'; e.animate([{ height: `${e.offsetHeight}px`, opacity: 1 }, { height: 0, paddingBlock: 0, marginBottom: '-8px', opacity: 0 }], { duration: 260, easing: EASE }).onfinish = () => e.remove(); }
    for (const g of all) {
      let e = gears.get(g.id);
      if (!e) {
        e = document.createElement('article'); e.className = 'wifi-row wifi-g'; e.dataset.gear = g.id; gears.set(g.id, e);
        e.innerHTML = `<div><h3>${g.u ? `<a href="${esc(g.u)}" target="_blank" rel="noopener">${esc(g.n)}</a>` : esc(g.n)}</h3><small>${KINDS[g.k]}</small></div>${cell('price', 'Price', esc(g.c))}${signal('near', 'Middle of the yard')}${signal('far', 'Far end, 29 ft')}<p class="wifi-cell" data-c="needs"><span>Needs</span><small>${esc(g.w)}</small></p>${g.own ? `<button type="button" class="wifi-pick" data-delgear aria-label="Delete ${esc(g.n)}"><svg viewBox="0 0 24 24" width="18" height="18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg></button>` : ''}`;
        box.append(e); if (!first) e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
      }
      for (const [k, m] of [['near', 4.5], ['far', 9]]) { const n = reach(g.k, pref.spot, m, pref.rep), b = $(`[data-c="${k}"] b`, e); b.dataset.n = n; $('u', b).textContent = LEVELS[n]; }
    }
    $('[data-collapse="wifi-rep"] + h2 .badge').textContent = all.length;
    for (const seg of root.querySelectorAll('[data-place]')) { const now = pref[seg.dataset.place]; seg.style.setProperty('--i', Object.keys(SPOTS).indexOf(now)); for (const b of seg.querySelectorAll('button')) { const on = b.dataset.at === now; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); } }
  }
  /* Rows stay in place and only their numbers change, so bars and order glide. */
  function draw(first = false) {
    const all = plans(), pick = picked(), first12 = (p) => firstYear(p, pref.auto), later = (p) => after(p) + (pref.auto ? 0 : p.ap || 0), both = (y) => `${money(y)}/yr · ${money(y / 12)}/mo`;
    const by = { first: (a, b) => first12(a) - first12(b), after: (a, b) => later(a) - later(b), down: (a, b) => b.down - a.down, up: (a, b) => b.up - a.up }[pref.sort], order = [...all].sort((a, b) => by(a, b) || later(a) - later(b));
    const was = new Map([...rows].map(([id, e]) => [id, e.getBoundingClientRect().top]));
    for (const [id, e] of rows) if (!all.some((p) => p.id === id)) { e.remove(); rows.delete(id); }
    order.forEach((p, i) => {
      let e = rows.get(p.id); if (!e) { e = build(p); rows.set(p.id, e); }
      if (list.children[i] !== e) list.insertBefore(e, list.children[i] || null);
      const on = p.id === pick;
      e.classList.toggle('on', on); $('[data-pick]', e).setAttribute('aria-pressed', on);
      $('[data-c="first"] b', e).textContent = both(first12(p)); $('[data-c="after"] b', e).textContent = both(later(p) * 12);
    });
    if (!first) for (const [id, e] of rows) { const y = was.get(id), d = y === undefined ? 0 : y - e.getBoundingClientRect().top; if (y === undefined) e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); else if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320, easing: EASE }); }
    const mine = all.find((p) => p.id === pick);
    $('.wifi-sum').innerHTML = mine ? `<b>Picked: ${esc(name(mine))}</b><span>${money(first12(mine))} the first year, then ${money(later(mine) * 12)} a year</span>` : '<b>No plan picked</b><span>Tap a star to pick one</span>';
    $('[data-collapse="wifi-plans"] + h2 .badge').textContent = all.length; $('[data-collapse="wifi-gone"] + h2 .badge').textContent = GONE.length;
    const auto = $('[data-auto]'); auto.classList.toggle('on', pref.auto); auto.setAttribute('aria-pressed', pref.auto); $('[data-sort]').value = pref.sort;
    drawGear(first);
  }
  const set = (k, v) => { pref[k] = v; api.store.set('wifi', pref); draw(); };
  const close = (g = dlg.open ? dlg : gdlg) => { if (!g.open || g.classList.contains('closing')) return; g.classList.add('closing'); setTimeout(() => { g.classList.remove('closing'); g.close(); }, 200); };
  const openForm = (g) => { $('form', g).reset(); $('.err', g).textContent = ''; g.showModal(); };

  root.addEventListener('click', (e) => {
    if (e.target === dlg || e.target === gdlg || e.target.closest('[data-close]')) return close();
    const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; const d = b.dataset, id = b.closest('[data-id]')?.dataset.id;
    if ('auto' in d) set('auto', !pref.auto);
    else if ('add' in d) openForm(dlg); else if ('addgear' in d) openForm(gdlg); else if (d.at) set(b.closest('[data-place]').dataset.place, d.at);
    else if ('delgear' in d) { api.save({ [b.closest('[data-gear]').dataset.gear]: null }); draw(); api.toast('Gear deleted', api.undo); }
    else if ('pick' in d) { api.save({ pick: id === picked() ? 'none' : id }); draw(); $('svg', b).animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.2)' }, { transform: 'none' }], { duration: 300, easing: EASE }); }
    else if ('del' in d) { api.save({ [id]: null }); draw(); api.toast('Plan deleted', api.undo); }
  });
  root.addEventListener('change', (e) => { if ('sort' in e.target.dataset) set('sort', e.target.value); });
  for (const g of [dlg, gdlg]) g.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  $('form', dlg).addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target), v = (k) => String(f.get(k) || '').trim(), n = (k) => num(v(k).replace(/[$,]/g, '')), err = (m, k) => { $('.err', dlg).textContent = m; $(`[name="${k}"]`, dlg).focus(); };
    if (!v('n')) return err('Give it a name.', 'n'); if (!n('m')) return err('Add the monthly price.', 'm'); if (n('intro') && !n('after')) return err('Add the price after the special ends.', 'after'); if (v('u') && !link(v('u'))) return err('That link should start with https://', 'u');
    api.save({ ['p:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)]: JSON.stringify({ n: v('n'), m: n('m'), intro: Math.round(n('intro')), after: n('after'), down: n('down'), up: n('up'), setup: n('setup'), gift: n('gift'), u: v('u') }) });
    close(); draw(); api.toast('Plan added', api.undo);
  });
  $('form', gdlg).addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target), v = (k) => String(f.get(k) || '').trim(), err = (m, k) => { $('.err', gdlg).textContent = m; $(`[name="${k}"]`, gdlg).focus(); };
    if (!v('n')) return err('Give it a name.', 'n'); if (v('u') && !link(v('u'))) return err('That link should start with https://', 'u');
    api.save({ ['g:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)]: JSON.stringify({ n: v('n'), k: v('k'), c: num(v('c').replace(/[$,]/g, '')), u: v('u') }) });
    close(); draw(); api.toast('Gear added', api.undo);
  });
  draw(true);
  return { refresh: () => draw() };
}
