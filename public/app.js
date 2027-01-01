// Apt.ai (apartment hunt) dashboard — vanilla JS, no build step.
import { renderPlan, planPanels, planSummary } from './floorplan.js';
import { areaOf, areaText, measured } from './sqft.js';
import { listingSource } from './listing-source.js';
import { splitView, most } from './split.js';
const PARK = [40.7031656, -73.923867];
const PROG = ['To contact', 'Contacted', 'Touring', 'Applied', 'Pass'];
const EASE = 'cubic-bezier(.2,.8,.2,1)';

const phoneMQ = matchMedia('(max-width: 860px)'), narrowMQ = matchMedia('(max-width: 560px)'); // phone layout: map bottom sheet; narrow: stacked floor plans
// iPhone's keyboard covers the bottom of the screen without resizing the page, which hid the bottom-sheet dialogs behind it.
// Track the visible area and expose it to CSS (--kb: keyboard height, --vvh: visible height).
if (window.visualViewport) {
  const vv = visualViewport, rs = document.documentElement.style;
  const fit = () => {
    const zoomed = vv.scale > 1.01; // a pinch-zoomed page also shrinks the visible area: that's not a keyboard
    rs.setProperty('--kb', (zoomed ? 0 : Math.max(0, Math.round(innerHeight - vv.height - vv.offsetTop))) + 'px');
    rs.setProperty('--vvh', Math.round(zoomed ? innerHeight : vv.height) + 'px');
  };
  vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const inMobilePreview = window.parent !== window && new URLSearchParams(location.search).has('mobile-preview');
const sharedCache = new Set(['edits', 'board', 'places', 'geo', 'seen']);
const storageKey = (key) => (inMobilePreview && !sharedCache.has(key) ? 'ah.preview.' : 'ah.') + key;
const store = {
  get(k, d) { try { const v = localStorage.getItem(storageKey(k)); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(storageKey(k), JSON.stringify(v)); } catch {} },
};

/* ---------- State ---------- */
let listings = [];
let bots = []; // the daily scan's finds (/api/bot) not on your list yet: square pins on the map only
let alls = []; // Bot all: every match of the scan's search (/api/bot-all), unjudged, not yours, not dismissed; small dots, only under Bot all
let allsGone = []; // Bot all matches you dismissed: hidden everywhere (not under the Dismissed filter); kept only so Undo can bring one back
let peek = null; // a listing opened from the Inquiries tab that the Show / filters would hide: shown on the map anyway until a reload
const keepShown = new Set(); // finds you added to your list while looking at Bot filtered / Bot all: they stay on that map until a reload
let removed = []; // your removed listings + dismissed bot finds (edits[id].dismissed); shown only under the Removed filter, where Restore brings them back
let extra = {};
let updatedAt = null;
let loadError = null;
let loading = false;
const prefs = {
  view: store.get('view', 'map') === 'screens' ? 'projector' : store.get('view', 'map'), // Screens is now part of Projector
  sort: store.get('sort', { key: 'mi', dir: 'asc' }),
  filters: store.get('filters', { yard: [], basement: [], pri: [] }),
  group: store.get('group', 'progress'),
  src: store.get('src', 'both'), // old map switch, read once to set the Show filter (prefs.filters.src)
};
// The Board tab is hidden, and everyone starts on the map once (after that the last tab you used is remembered).
if (!store.get('v2') || prefs.view === 'board') { prefs.view = 'map'; store.set('view', 'map'); store.set('v2', 1); }
let board = store.get('board', {});
let collapsed = store.get('collapsed', {});
collapsed.mapfilters ??= true; collapsed.mapsort ??= true; // the map list's filter and sort drawers start closed
const sheetNew = collapsed.maplist === undefined; // first visit on a phone: start with the map showing and the sheet peeking
let edits = store.get('edits', {}); // { [listingId]: { field: value } }, cached from Cloudflare

/* ---------- CSV ---------- */
function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(cell); cell = ''; rows.push(row); row = [];
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows;
}
const ynm = (v) => { const s = String(v || '').trim().toLowerCase(); return s === 'yes' ? 'Yes' : s === 'no' ? 'No' : s === 'maybe' ? 'Maybe' : ''; };
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) ? n : null; };

/* Editable fields -> the raw listing property each one overrides. Numeric fields are re-derived like the CSV parser does. */
const RAW = { address: 'address', price: 'priceRaw', rooms: 'roomsRaw', baths: 'bathsRaw', mi: 'miRaw', yard: 'yard', basement: 'basement', shared: 'shared', notes: 'notes', link: 'link', pri: 'pri', move: 'moveRaw' };
const byId = (id) => listings.find((l) => l.id === id);
const anyById = (id) => byId(id) || bots.find((l) => l.id === id) || alls.find((l) => l.id === id) || removed.find((l) => l.id === id);
const isRemoved = (l) => edits[l.id]?.dismissed === true;
const rmOn = () => !!prefs.filters?.rm?.length || !!prefs.filters?.dm?.length;
// Removed = your listings you removed; Dismissed = daily-scan finds you dismissed (kept, so you can go back for them).
const rmPool = () => removed.filter((l) => (isMine(l) ? prefs.filters.rm?.length : prefs.filters.dm?.length));
const restoreBtn = (l) => `<button type="button" class="adopt" data-restore="${esc(l.id)}">Restore</button>`;
// A bot find becomes yours with edits[id].mine = true (synced like any edit). Un-adding sets false, never deletes: sync would re-add a deleted field.
const isMine = (l) => !l.bot || edits[l.id]?.mine === true;
/* Sizes (Big/Med/Small/N/A) aren't in the sheet: an owner choice lives in edits, otherwise we guess from the notes. */
const SZ = ['ysize', 'bsize', 'lsize'];
{ // one-time silent migration: the size label "Mid" is now "Med"
  let moved = false;
  for (const e of Object.values(edits)) for (const k of SZ) if (e?.[k] === 'Mid') { e[k] = 'Med'; moved = true; }
  if (moved) store.set('edits', edits);
}
const SZV = { Big: 3, Med: 2, Small: 1 };
const SZNAME = { ysize: 'Yard size', bsize: 'Basement size', lsize: 'Living room size' };
const SUBJ = { ysize: /^(yard|backyard|outdoor|patio|garden|terrace)s?$/, bsize: /^(basement|cellar)s?$/, lsize: /^(living|livingroom)s?$/ };
const SIZEW = [[/^(big|large|huge|spacious|massive|biggish|largish|roomy|generous|oversized|sizable|sizeable)$/, 'Big'], [/^(medium|mid|decent|ok|okay|average|standard|normal|moderate)$/, 'Med'], [/^(small|tiny|little|smallish|tinyish|cramped|compact)$/, 'Small']];
function guessSize(notes, k) {
  for (const clause of notes.toLowerCase().split(/[-–—,;\n]/)) {
    const t = clause.split(/[^a-z']+/).filter(Boolean);
    const subs = t.flatMap((w, i) => (SUBJ[k].test(w) ? [i] : []));
    let best = null;
    t.forEach((w, j) => {
      const s = SIZEW.find(([re]) => re.test(w));
      if (s) subs.forEach((i) => { const d = Math.abs(i - j); if (!best || d < best.d) best = { d, v: s[1] }; });
    });
    if (best) return best.v;
  }
  return '';
}
const SHARED_RE = /\bshared\b[^.\n-]{0,20}\b(back\s?yard|yard|garden|outdoor|patio)|\b(back\s?yard|yard|garden|patio)\b[^.\n-]{0,25}\bshared\b/i;
const AI_RE = /\bAI\b|virtual(ly)?[ -]?stag|digitally (altered|enhanced)|render(ed|ing)s?\b/i;
const aiWhy = (l) => (amen[l.zpid]?.ai ? amen[l.zpid].ai.why || 'Marked as AI photos' : extra[l.zpid]?.ai ? extra[l.zpid].ai.why || 'Photos may be AI-generated or edited' : AI_RE.test(l.notes) ? 'Your notes mention AI/staging' : '');
/* Dishwasher (dw) and washer/dryer (wd): Yes / No / '' (not checked, shows striped). Any laundry in the building counts as Yes. */
const AM = ['dw', 'wd'];
const amOk = (a) => a && (a.v === 'Yes' || a.v === 'No') ? { v: a.v, why: String(a.why || '').slice(0, 140) } : null;
let amen = {}; // data/amenities.json: what the photo check saw, for listings whose text didn't say
const takeAm = (z, src) => {
  for (const k of AM) { const a = amOk(src?.[k]); if (z && a && !extra[z]?.[k]) extra[z] = { ...extra[z], [k]: a }; }
  // The StreetEasy page the scan read for this find (its "se" field) becomes the card's "View on StreetEasy" link.
  if (z && /^\/building\/[a-z0-9_\-\/]+$/.test(src?.se || '') && !extra[z]?.se?.path) extra[z] = { ...extra[z], se: { ...extra[z]?.se, path: src.se } };
};
/* Miles to the park: walking estimate to the nearest edge of Maria Hernandez Park (outline from OpenStreetMap), not its middle.
   Walking = distance along the street grid (Bushwick's streets run at about 38 degrees, the same as the park's sides), so it's
   never less than the straight line. Inside the park = 0. Replaces the stored number; a number you typed in yourself still wins. */
const PARK_EDGE = [[40.7028595, -73.9252061], [40.7021128, -73.9239416], [40.7021122, -73.9238674], [40.7034716, -73.9225227], [40.7035412, -73.9225428],
  [40.7036803, -73.9227873], [40.7040188, -73.9233824], [40.7042398, -73.9237924], [40.7042382, -73.9238654], [40.7028595, -73.9252061]];
function walkMi([lat, lng]) {
  const kx = 69.172 * Math.cos(lat * Math.PI / 180), ky = 69.0, a = 37.8 * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  const g = ([la, ln]) => { const x = (ln - lng) * kx, y = (la - lat) * ky; return [x * c + y * s, y * c - x * s]; }; // miles from the listing, turned onto the grid
  const pts = PARK_EDGE.map(g);
  let inside = false;
  for (let i = 0, j = pts.length - 2; i < pts.length - 1; j = i++) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if ((yi > 0) !== (yj > 0) && 0 < ((xj - xi) * (0 - yi)) / (yj - yi) + xi) inside = !inside; }
  if (inside) return 0;
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], dx = x2 - x1, dy = y2 - y1;
    // grid distance along a straight side is smallest at an end or where the side crosses one of the listing's two grid lines
    for (const t of [0, 1, dx ? -x1 / dx : 0, dy ? -y1 / dy : 0]) if (t >= 0 && t <= 1) best = Math.min(best, Math.abs(x1 + t * dx) + Math.abs(y1 + t * dy));
  }
  return Math.round(best * 100) / 100;
}
function refresh(l) {
  const at = posOf(l);
  if (at) l.base.mi = String(walkMi(at));
  for (const k in RAW) l[RAW[k]] = edits[l.id]?.[k] ?? l.base[k];
  // Shared yard: a private yard shows nothing. The listing (extra.json) or the notes can say shared; your own Yes/No override wins.
  const sh = extra[l.zpid]?.shared;
  l.sharedAuto = sh ? (typeof sh === 'object' && sh.why) || 'Listing says the yard is shared' : SHARED_RE.test(l.notes) ? 'Your notes say the yard is shared' : '';
  l.sharedOn = l.shared === 'Yes' || (l.shared !== 'No' && !!l.sharedAuto);
  l.sharedWhy = l.shared === 'Yes' ? 'Set by you' + (l.sharedAuto ? ' \u00b7 ' + l.sharedAuto : '') : l.sharedAuto;
  l.price = /\$/.test(l.priceRaw) ? num(l.priceRaw) : null;
  l.rooms = num(l.roomsRaw); l.baths = num(l.bathsRaw); l.mi = num(l.miRaw);
  l.move = /^\d{4}-\d{2}-\d{2}$/.test(l.moveRaw || '') ? l.moveRaw : null; // move-in date, YYYY-MM-DD
  l.amWhy = {};
  for (const k of AM) {
    const a = extra[l.zpid]?.[k] || amen[l.zpid]?.[k], e = edits[l.id]?.[k];
    l.base[k] = a?.v || ''; l[k] = e ?? l.base[k];
    l.amWhy[k] = e != null ? 'set by you' : a?.why || '';
  }
  l.base.inq = inquired.has(addrKey(l.address)) ? 'Yes' : 'No'; l.inq = inqOf(l) ? 'Yes' : 'No'; // base = what the scan says, so picking it clears your override
  l.base.star = 'No'; l.star = edits[l.id]?.star === 'Yes' ? 'Yes' : 'No'; // your star: places you visited and like
  l.base.sold = 'No'; l.sold = isSold(l.id) ? 'Yes' : 'No';
  l.guess = {};
  for (const k of SZ) {
    const e = edits[l.id]?.[k], g = e ? '' : guessSize(l.notes, k);
    l[k] = e || g || 'N/A'; l.guess[k] = !!g;
  }
}
function initListing(l) {
  l.base = Object.fromEntries(Object.entries(RAW).map(([k, f]) => [k, l[f]]));
  refresh(l);
}

function toListings(csv) {
  const rows = parseCSV(csv);
  const h = {};
  (rows[0] || []).forEach((n, i) => { const k = n.trim().toLowerCase(); if (!(k in h)) h[k] = i; });
  const miKey = 'mi - mh' in h ? 'mi - mh' : Object.keys(h).find((k) => k.startsWith('mi'));
  const get = (r, k) => (k in h ? (r[h[k]] || '').trim() : '');
  const seen = new Set();
  const out = [];
  for (const r of rows.slice(1)) {
    const link = get(r, 'link');
    if (!link) continue;
    const zpid = link.match(/(\d+)_zpid/)?.[1] || '';
    const id = zpid || link;
    if (seen.has(id)) continue;
    seen.add(id);
    const priceRaw = get(r, 'price');
    out.push({
      id, zpid, link, address: get(r, 'address') || '(no address)',
      priceRaw, price: /\$/.test(priceRaw) ? num(priceRaw) : null,
      roomsRaw: get(r, 'rooms'), rooms: num(get(r, 'rooms')),
      bathsRaw: get(r, 'bathroom'), baths: num(get(r, 'bathroom')),
      miRaw: miKey ? get(r, miKey) : '', mi: miKey ? num(get(r, miKey)) : null,
      pri: '', shared: '', yard: ynm(get(r, 'yard')), basement: ynm(get(r, 'basement')), notes: get(r, 'notes'), moveRaw: '',
    });
  }
  return out;
}

// A listing added through the form: photos and map position from the computer's lookup (KV lk:<id>), when there was one.
// A StreetEasy add takes the Zillow ID the lookup found, so it gets Zillow's photos too.
async function withLookup(l) {
  if (extra[l.zpid]?.photos?.length) return;
  try {
    const r = await (await fetch(`/api/lookup/${encodeURIComponent(l.id)}`, { cache: 'no-store' })).json();
    if (!r.photos?.length || !r.zpid) return;
    l.zpid ||= r.zpid;
    if (l.zpid === r.zpid) { extra[r.zpid] = { ...extra[r.zpid], photos: r.photos, lat: r.lat, lng: r.lng }; takeAm(r.zpid, r); if (MODELS[r.zpid] && !plans[r.zpid]) await loadPlan(r.zpid, r.photos.length); }
  } catch { /* no lookup: no photos, as before */ }
}

function fromCloudListing(record) {
  const { id, url: link, address, price, rooms, baths, yard, basement, notes } = record;
  return {
    id, zpid: /^\d+$/.test(id) ? id : UNIT[id] || '', link, address,
    priceRaw: price, roomsRaw: rooms, bathsRaw: baths, miRaw: '',
    pri: '', shared: '', yard: ynm(yard), basement: ynm(basement), notes, moveRaw: String(record.move || ''),
  };
}

/* ---------- Photos / geo ---------- */
// Zillow photos are stored as hashes; Manny (rennit.nyc) and Mike (nooklyn.com) photos are full https URLs and are used as they are.
const zph = (size) => (h) => (/^https:\/\//.test(h) ? h : `https://photos.zillowstatic.com/fp/${h}-${size}.webp`);
const thumb = zph('cc_ft_384'), mid = zph('cc_ft_768'), full = zph('uncropped_scaled_within_1536_1152');
/* Floor plans: public/data/floorplans/<zpid>.json, all fetched at load. plans[zpid] is the plan, or null when the listing has none. */
let plans = {};
const loadPlan = (zpid, nPhotos, url = `data/floorplans/${zpid}.json`) => fetch(url, { cache: 'no-cache' }) // bot finds: url = api/fp/<zpid> (KV)
  .then((r) => (r.ok ? r.json() : null)).catch(() => null)
  .then((p) => {
    plans[zpid] = p && (p.source === 'ai' ? (p.floors?.length || p.outdoor?.length ? p : null) : p.source === 'listing' && Number.isInteger(p.photoIndex) && p.photoIndex >= 0 && p.photoIndex < nPhotos ? p : null);
    try { if (plans[zpid]?.source === 'ai') renderPlan(plans[zpid]); } catch { plans[zpid] = null; } // a badly shaped plan is dropped here, so it can't break a popup (and every pin after it) later
  });
/* Places with a 3D model (scan3d.js): the file it is in, where it came from, and its views (the first is where it opens the first time). */
const MODELS = {
  467027611: { file: 'jefferson3d', src: 'Rebuilt from your 3D scan', scan: true, tabs: { main: 'Main floor', low: 'Lower level', yard: 'Backyard' } }, // 259 Jefferson #1A
  2079440126: { file: 'starr3d', src: 'Rebuilt from your 3D scan', scan: true, tabs: { main: 'Main floor', low: 'Lower level', yard: 'Backyard' } }, // 22 Starr #1B
  467149310: { file: 'menahan3d', src: 'Built from the listing’s floor plan and photos', tabs: { in: 'Walk inside', main: 'From above' } }, // 248 Menahan #2R
  467292612: { file: 'stockholm3d', src: 'Built from the listing’s photos, sizes are estimates', tabs: { in: 'Walk inside', main: 'From above', yard: 'Yard' } }, // 253 Stockholm #1B
};
/* A StreetEasy add whose lookup only found the building, not the apartment: the apartment's own Zillow ID. Its photos are in extra.json. */
const UNIT = { 'se:/building/248-menahan-street-brooklyn/2r': '467149310' };
const planOf = (l) => (l.zpid && plans[l.zpid]) || null;
// A listing-source plan is one of the listing's own photos: it's moved to the end so the floor plan is always the last photo.
const photosOf = (l) => {
  const p = extra[l.zpid]?.photos || [], pl = planOf(l), i = pl?.source === 'listing' ? pl.photoIndex : -1;
  return i >= 0 && i < p.length - 1 ? [...p.slice(0, i), ...p.slice(i + 1), p[i]] : p;
};
/* The walkthrough videos the 3D was checked against (zpid -> video, still, shape). The files are in Cloudflare KV, not in this repo: scripts/putVideo.mjs. */
const VIDEOS = {
  2105345224: { src: '/api/video/c3f09cdde00571d276111820', pic: '/api/photo/1da6517b13c009e4ca35a9c0', ar: 0.75 },
  2079440126: { src: '/api/video/274a0341b4cd926b41195aed', pic: '/api/photo/b93c67f1788a9ec3e1adf0de', ar: 0.5625 },
};
// Photos plus, for an AI plan, a final { plan } slide. .fp marks that the last slide is the floor plan.
// Order: the listing's own photos, then its walkthrough video ({ vid }), then photos from other listings (extra.json "outside"), then the floor plan, always last.
const slidesOf = (l) => {
  let p = photosOf(l);
  const pl = planOf(l), own = extra[l.zpid]?.photos?.length || 0;
  const tail = pl?.source === 'listing' && pl.photoIndex < own ? p.slice(-1) : [];
  if (tail.length) p = p.slice(0, -1);
  const out = (extra[l.zpid]?.outside || []).filter((o) => o?.url).map((o) => ({ url: o.url, label: o.label || '' }));
  const s = [...p, ...(p.length && VIDEOS[l.zpid] ? [{ vid: VIDEOS[l.zpid] }] : []), ...out, ...tail, ...(pl?.source === 'ai' && p.length ? [{ plan: pl }] : [])];
  s.fp = !!tail.length || (pl?.source === 'ai' && p.length > 0);
  s.fpAt = s.fp ? s.length - 1 : -1; // where the floor plan is
  if (prefs.view === 'inq' && posOf(l)) s.push({ map: l }); // on the Inquiries tab, the last slide is where the place is on the map
  return s;
};
const geoCache = store.get('geo', {});
const posOf = (l) => {
  const e = extra[l.zpid];
  if (e && !edits[l.id]?.address && Number.isFinite(e.lat) && Number.isFinite(e.lng)) return [e.lat, e.lng];
  const g = geoCache[l.address];
  return g ? [g.lat, g.lng] : null;
};

// A small map of where a listing is, built from map tiles (zoom 15) with its pin in the middle and the park when it's in view.
// n = tiles drawn each way from the middle (1 for the card's photo strip, 2 for the full-screen gallery).
const PARK_SVG = '<svg width="14" height="14" viewBox="0 0 24 24" fill="#fff"><path d="M12 2 6 10h3l-4 6h5v6h4v-6h5l-4-6h3z"/></svg>';
// Subway lines and stations drawn over the snapshot, from the same data/subway.json the big map uses.
// If it hasn't loaded yet, snapshots already on screen get their lines added once it arrives.
let subwaySnap = null;
const msPx = ([la, ln]) => { const W = 256 * 2 ** 15, rad = Math.PI / 180; return [(ln + 180) / 360 * W, (1 - Math.log(Math.tan(la * rad) + 1 / Math.cos(la * rad)) / Math.PI) / 2 * W]; };
function subwaySvg(x, y, big) {
  const d = subwaySnap || window.subwayData;
  if (!d?.lines) {
    subwaySnap ??= fetch('data/subway.json').then((r) => (r.ok ? r.json() : null)).then((j) => {
      subwaySnap = j;
      if (j) document.querySelectorAll('.mapslide[data-xy]:not(.has-sub)').forEach((m) => {
        const [mx, my] = m.dataset.xy.split(',').map(Number);
        m.querySelector('.ms-tiles')?.insertAdjacentHTML('afterend', subwaySvg(mx, my, m.dataset.big === '1'));
        m.classList.add('has-sub');
      });
    }).catch(() => { subwaySnap = null; });
    return '';
  }
  const pt = (c) => { const [a, b] = msPx(c); return `${Math.round(a - x)},${Math.round(b - y)}`; };
  const lines = d.lines.filter((ln) => ln.coords?.length > 1).map((ln) => ln.coords.map(pt).join(' '));
  const casing = lines.map((p) => `<polyline points="${p}" stroke="#0b0b0d" stroke-width="7" stroke-opacity=".5"/>`).join('');
  const color = d.lines.filter((ln) => ln.coords?.length > 1).map((ln, i) => `<polyline points="${lines[i]}" stroke="${esc(ln.color || '#808183')}" stroke-width="4"/>`).join('');
  const dots = (d.stations || []).map((s) => { const [a, b] = pt([s.lat, s.lng]).split(','); return `<circle cx="${a}" cy="${b}" r="4.5" fill="#fff" stroke="#1c1c1e" stroke-width="2"><title>${esc(s.name)}</title></circle>`; }).join('');
  return `<svg class="ms-sub${big ? ' big' : ''}" width="1" height="1" aria-hidden="true"><g fill="none" stroke-linecap="round" stroke-linejoin="round">${casing}${color}</g>${dots}</svg>`;
}
function mapSlideHtml(l, n = 1) {
  const z = 15, T = 256, px = msPx;
  const [x, y] = px(posOf(l)), tx = Math.floor(x / T), ty = Math.floor(y / T);
  let tiles = '';
  for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) tiles += `<img src="https://tile.openstreetmap.org/${z}/${tx + i}/${ty + j}.png" style="left:${Math.round((tx + i) * T - x)}px;top:${Math.round((ty + j) * T - y)}px" alt="" draggable="false">`;
  const [kx, ky] = px(PARK), dx = Math.round(kx - x), dy = Math.round(ky - y), lim = (n + 0.5) * T;
  const park = Math.abs(dx) < lim && Math.abs(dy) < lim ? `<span class="ms-park" style="left:${dx}px;top:${dy}px" title="Maria Hernandez Park">${PARK_SVG}</span>` : '';
  const sub = subwaySvg(x, y, n > 1);
  return `<div class="mapslide${sub ? ' has-sub' : ''}" data-xy="${Math.round(x)},${Math.round(y)}" data-big="${n > 1 ? 1 : 0}"><div class="ms-c"><div class="ms-tiles">${tiles}</div>${sub}${park}<span class="ms-pin"></span></div></div>`;
}

/* ---------- Small renderers ---------- */
const chev8 = '<svg class="cv" width="8" height="8" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 3.5 5 6.5 8 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// Chips are buttons: tapping one opens the Yes/Maybe/No (or Big/Med/Small/N-A) popover; see onAction.
/* Priority (P1-P4, '' = untagged): Todoist colours; untagged is black. */
const PRI = ['P1', 'P2', 'P3', 'P4'];
const priColor = (v) => `var(--p${v ? v[1] : 0})`;
const priDot = (v) => `<span class="dotc${v ? '' : ' blk'}" style="--c:${priColor(v)}"></span>`;
const flagSvg = (filled) => `<svg width="11" height="11" viewBox="0 0 24 24" fill="${filled ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 22V3h13l-3 5 3 5H5"/></svg>`;
const priChip = (l) => `<button type="button" class="chip edit pri ${l.pri ? l.pri.toLowerCase() : 'none'}" data-lid="${esc(l.id)}" data-f="pri" aria-haspopup="menu" aria-label="Priority: ${l.pri || 'none'}. Change">${flagSvg(l.pri)}<span>${l.pri || '\u2014'}</span>${chev8}</button>`;
// A size chip is hidden (not removed, so it can fade) while its Yard/Basement is "No". The stored size is kept.
const sizeHidden = (l, k) => (k === 'ysize' || k === 'shared' ? l.yard : k === 'bsize' ? l.basement : '') === 'No';
const peopleSvg = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75"/></svg>';
// "Shared" only when the yard is shared and Yard isn't "No"; otherwise kept in the row, collapsed, so it can fade in and out.
const sharedChip = (l) => { const hid = !l.sharedOn || l.yard === 'No'; return `<span class="chip shared${hid ? ' hid' : ''}" data-f="shared"${hid ? ' aria-hidden="true"' : ' role="img" aria-label="Shared yard"'} title="Shared yard: ${esc(l.sharedWhy)}">${peopleSvg}</span>`; };
/* Feature chips (cards, rows, popups): one per thing, its glyph plus its size (Big green, Med yellow, Small red).
   Yes = solid (green until a size is set), Maybe or not checked yet = striped, No = grey with a slash. Dishwasher and washer/dryer are just the glyph.
   The size slot keeps the width of "Small" in every state, so a chip never changes size. */
const FC = {
  yard: { name: 'Yard', ico: 'yard', sz: 'ysize' }, basement: { name: 'Basement', ico: 'base', sz: 'bsize' },
  lsize: { name: 'Living room', ico: 'living', sz: 'lsize' }, dw: { name: 'Dishwasher', ico: 'dw' }, wd: { name: 'Washer/dryer', ico: 'wd' },
};
const SZT = { Big: ['var(--yes)', 'var(--yes-t)'], Med: ['var(--maybe)', 'var(--maybe-t)'], Small: ['var(--no)', 'var(--no-t)'] };
const fchip = (l, k, ro) => {
  const f = FC[k], v = l[k], st = k === 'lsize' || v === 'Yes' ? 'yes' : v === 'No' ? 'no' : 'maybe';
  const size = f.sz && st !== 'no' && SZV[l[f.sz]] ? l[f.sz] : '', guess = !!(size && l.guess?.[f.sz]);
  const [c, t] = st === 'no' ? ['var(--unk)', 'var(--unk-t)'] : f.sz ? SZT[size] || (st === 'yes' && k !== 'lsize' ? SZT.Big : ['var(--unk)', 'var(--unk-t)']) : st === 'yes' ? SZT.Big : ['var(--unk)', 'var(--unk-t)'];
  const label = `${f.name}: ${[k === 'lsize' ? '' : v || 'not checked', size].filter(Boolean).join(', ') || 'size not set'}`;
  const why = l.amWhy?.[k] || (guess ? 'size guessed from your notes' : '');
  const tag = ro ? 'span' : 'button';
  return `<${tag} ${ro ? 'role="img"' : 'type="button" aria-haspopup="menu"'} class="chip fchip st-${st}${ro ? '' : ' edit'}${f.sz ? '' : ' solo'}${guess ? ' guess' : ''}" style="--c:${c};--t:${t}" data-lid="${esc(l.id)}" data-f="${k}" aria-label="${esc(label + (ro ? '' : '. Change'))}" title="${esc(why ? `${label} (${why})` : label)}">`
    + `<svg class="fi" viewBox="0 0 24 24" aria-hidden="true">${ICO[f.ico]}<path class="fx" d="M3.5 20.5 20.5 3.5"/></svg>`
    + (f.sz ? `<span class="sv"><span${size || st === 'no' ? '' : ' class="nosz"'}>${size || (st === 'no' ? '' : '\u2013')}</span></span>` : '') + (ro ? '' : chev8) + `</${tag}>`;
};
const chipsRow = (l) => `<div class="chips-row"><span class="cgrp">${fchip(l, 'yard')}${sharedChip(l)}</span>${fchip(l, 'basement')}${fchip(l, 'lsize')}${fchip(l, 'dw')}${fchip(l, 'wd')}</div>`;
/* Agents whose own listings have a button under Show: the name on it, the site they come from, and what their ids, pages and photos look like */
const AGENTS = {
  manny: { name: 'Manny', site: 'Manny', id: 'rn', page: /^https:\/\/rennit\.nyc\//, photo: /^https:\/\/rennit\.nyc3\.cdn\.digitaloceanspaces\.com\// },
  mike: { name: 'Mike', site: 'Nooklyn', id: 'nk', page: /^https:\/\/nooklyn\.com\/listings\//, photo: /^https:\/\/nook\.land\/rails\/active_storage\/[\w\-=.%\/]+$/ },
};
const pencil = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>';
const trashIcon = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/></svg>';
const editBtn = (l) => `<button type="button" class="edit-btn" data-edit="${esc(l.id)}" aria-label="Edit listing">${pencil}</button>`;
const fpIcon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="2.5"/><path d="M3 10h7M14 3v6h7M10 21v-6M14 15h7"/></svg>';
/* 3D popup: only for places in MODELS */
const d3Icon = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.8 20 7.3v9.4l-8 4.5-8-4.5V7.3z"/><path d="M4.3 7.5 12 12l7.7-4.5M12 12v9"/></svg>';
const areaHtml = (l) => { const t = areaText(areaOf(l.zpid, planOf(l))); return t.length ? `<span class="sub sqft" title="Floor space inside the walls: rooms, halls and closets. The total adds the outdoor space.">${t.map((s, i) => `<span>${i ? s.replace(' sq ft', '') : s}</span>`).join(' · ')}</span>` : ''; };
const has3d = (l) => !!MODELS[l.zpid] && !!planOf(l);
const d3Btn = (l) => (has3d(l) ? `<button type="button" class="fp-btn d3-btn" data-d3="${esc(l.id)}" aria-label="3D model: ${esc(l.address)}" title="3D model">${d3Icon}</button>` : '');
const fpBtn = (l) => d3Btn(l) + (planOf(l) ? `<button type="button" class="fp-btn" data-fp="${esc(l.id)}" aria-label="Floor plan: ${esc(l.address)}" title="Floor plan">${fpIcon}</button>` : '');
const FLAGS = ['mine', 'dismissed', 'reviewed', 'backSeen', 'relistSeen', 'inq', 'tour', 'star', 'sold', 'vnote', 'vq', 'fuDone', 'rdDone']; // not edits to the listing itself
const isEdited = (l) => Object.entries(edits[l.id] || {}).some(([k, v]) => v != null && !FLAGS.includes(k));
const edMark = (l) => (isEdited(l) ? '<span class="edmark" title="Reset edits in Edit listing" role="img" aria-label="Edited listing"></span>' : '');
const aiChip = (l) => { const w = aiWhy(l); return w ? `<span class="aichip" title="${esc(w)}" role="img" aria-label="AI warning: ${esc(w)}">⚠ AI</span>` : ''; };
const starMark = (l) => (l.star === 'Yes' ? '<span class="starmark" title="Starred by you" role="img" aria-label="Starred">★</span>' : '');
const title = (l) => `${starMark(l)}${aiChip(l)}${esc(l.address)}${edMark(l)}`;
// Off market: the price says so, or the computer's status check found it no longer for rent on Zillow (/api/status). Shown as a red X on the pin.
let zstatus = {};
// A relisted listing (l.relist: the same apartment back on Zillow under a new ID) goes by the new listing's status.
const offMarket = (l) => { const z = l.relist?.zpid || l.zpid; return /off.?market|rented/i.test(l.priceRaw || '') || (!!z && !!zstatus[z] && !/^(FOR_RENT|FOR_SALE|UNKNOWN)$/.test(zstatus[z].s)); };
// Sold: marked by you on an Inquiries card or a map card (edits[id].sold = Yes; "~" cards too). Shows like off market everywhere, but never counts as
// Zillow taking it down, so another listing with the same photos isn't merged into it (offMarket decides that).
const isSold = (id) => edits[id]?.sold === 'Yes';
const isOff = (l) => isSold(l.id) || offMarket(l);
const offTag = (l) => (isOff(l) ? `<span class="offtag${isSold(l.id) ? ' sold' : ''}">${isSold(l.id) ? 'Sold' : 'Off market'}</span>` : '');
const soldBtn = (id, cls = '') => `<button type="button" class="sold-btn${cls}" data-sold="${esc(id)}" aria-pressed="${isSold(id)}" aria-label="Mark as sold" title="${isSold(id) ? 'Marked as sold: tap to undo' : 'Mark as sold'}">${isSold(id) ? 'Sold' : 'Mark as sold'}</button>`;
function setSold(id, on) {
  const l = anyById(id);
  if (l) return saveEdits(l, { sold: on ? 'Yes' : 'No' });
  edits[id] = { ...edits[id], sold: on ? 'Yes' : null };
  store.set('edits', edits);
  renderInq(true);
}
const relistTag = (l) => (l.relist && !isOff(l) ? `<span class="relisttag" title="Back on Zillow as ${esc(l.relist.address)}">Relisted</span>` : '');
// Inquired: you messaged about this unit (StreetEasy / Zillow / Rennit confirmation emails, read by the daily scan into KV
// "inquired"). Matched on street number + street + unit, so "1505 Gates Ave APT 1R" = "1505 Gates Avenue #1R".
let inquired = new Map();
const TOUR_RE = /^\d{4}-\d\d-\d\dT\d\d:\d\d$/; // a tour time: YYYY-MM-DDTHH:MM, New York time
const offerEd = {}; // pending tour times you changed on the card before tapping Set (this visit only)
const MAIL_RE = /^https:\/\/mail\.google\.com\/mail\/u\/0\/#all\/[0-9a-f]{8,20}$/; // the only link a reply may carry: its own Gmail thread
const CONTACT_RE = /^(?:[\w.+-]+@[\w-]+(?:\.[\w-]+)+|\+?\d[\d ().-]{6,18}\d)$/; // who replied: an email address or a phone number, nothing else
let replies = new Map(); // addrKey -> replies to that inquiry (KV "replies"), newest first
const ADDR_SUF = { avenue: 'ave', av: 'ave', street: 'st', place: 'pl', road: 'rd', boulevard: 'blvd', drive: 'dr', court: 'ct', lane: 'ln' };
const addrKey = (a) => String(a || '').toLowerCase().split(',')[0].replace(/\b(apt|apartment|unit)\b\.?|#/g, ' # ').replace(/[^a-z0-9# ]/g, ' ')
  .split(/\s+/).filter(Boolean).map((w) => ADDR_SUF[w] || w).join(' ').replace(/ # /g, '#').replace(/#\s*$/, '');
// Right-click "Inquired" (edits[id].inq = Yes / No) overrides what the scan found; unset follows the scan.
const inqOf = (l) => { const m = edits[l.id]?.inq; return m === 'No' ? undefined : inquired.get(addrKey(l.address)) || (m === 'Yes' ? { manual: true } : undefined); };
const inqTag = (l) => { const q = inqOf(l); return q ? `<span class="inqtag" title="${q.manual ? 'Marked inquired by you' : `You sent an inquiry${q.date ? ' on ' + esc(q.date) : ''}${q.site ? ' via ' + esc(q.site) : ''}`}">${visited(l.id) ? 'Visited' : 'Inquired'}</span>` : ''; };
const priceHtml = (l) => (l.price != null ? `<span class="price" data-ed="price">${esc(l.priceRaw)}</span>${offTag(l) || relistTag(l)}${inqTag(l)}` : `<span class="price off" data-ed="price">${esc(l.priceRaw || 'No price')}</span>${isSold(l.id) ? offTag(l) : ''}${inqTag(l)}`);
const bedbath = (l) => {
  const r = l.rooms != null ? `${l.rooms} bd` : l.roomsRaw ? esc(l.roomsRaw) : '';
  const b = l.baths != null ? `${l.baths} ba` : l.bathsRaw ? esc(l.bathsRaw) : '';
  return [r, b, moveText(l)].filter(Boolean).join(' · ');
};
// Move-in date: "Move-in Now" once the date has come, else "Move-in Jan 15". Today is the phone's own date.
const today = () => new Date().toLocaleDateString('en-CA');
const moveText = (l) => (!l.move ? '' : l.move <= today() ? 'Move-in Now'
  : 'Move-in ' + new Date(l.move + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', ...(new Date(l.move) - new Date() > 300 * 864e5 ? { year: 'numeric' } : {}) })); // year only when it's far off
// "Move in by" filter choices: Now plus the 1st of each of the next three months.
const moveOpts = () => { const d = new Date(); return ['now', ...[1, 2, 3].map((k) => new Date(d.getFullYear(), d.getMonth() + k, 1).toLocaleDateString('en-CA'))]; };
const moveCut = (v) => (v === 'now' ? today() : v);
// Walking miles to Nayla's (her pin under Places, found by name), measured along the street grid like the park distance.
function friendMi(l) {
  const p = Object.values(places).find((x) => x && !x.gone && /nayla/i.test(x.name || '') && Number.isFinite(x.lat)), at = p && posOf(l);
  if (!at) return null;
  return { name: p.name.replace(/\s*(house|place|apartment|apt)$/i, '').trim() || p.name, mi: Math.round(gridMi(at, [p.lat, p.lng]) * 10) / 10 };
}
// Walking miles between two points along Bushwick's street grid (turned about 38 degrees), as for the park.
function gridMi([la1, ln1], [la2, ln2]) {
  const kx = 69.172 * Math.cos(la1 * Math.PI / 180), a = 37.8 * Math.PI / 180, x = (ln2 - ln1) * kx, y = (la2 - la1) * 69.0;
  return Math.abs(x * Math.cos(a) + y * Math.sin(a)) + Math.abs(y * Math.cos(a) - x * Math.sin(a));
}
// No washer/dryer in the unit (No or not sure): walking miles to the nearest laundromat (public/laundromats.js, from OpenStreetMap).
function laundryHtml(l) {
  const at = l.wd !== 'Yes' && posOf(l), all = window.LAUNDROMATS || [];
  if (!at || !all.length) return '';
  const near = all.reduce((b, p) => { const d = gridMi(at, p); return d < b.d ? { d, p } : b; }, { d: Infinity });
  return `<span title="${esc(near.p[2])}">${Math.round(near.d * 10) / 10} mi to laundromat</span>`;
}
const friendHtml = (l) => { const f = friendMi(l); return f ? `${f.mi} mi to ${esc(f.name)}` : ''; };
const miHtml = (l) => [l.mi != null ? `${l.mi} mi to park` : '', friendHtml(l), laundryHtml(l)].filter(Boolean).join(' · ');
const streetEasyPath = (l) => {
  const path = extra[l.zpid]?.se?.path;
  if (/^\/building\/[a-z0-9_\-\/]+$/.test(path || '')) return path;
  // Not looked up yet: link the building page built from the address (the same page the scan opens), unless the
  // scan found StreetEasy doesn't have it.
  if (extra[l.zpid]?.seNone) return '';
  const [street, city] = String(l.address || '').split(',').map((s) => s.trim().toLowerCase());
  const SUF = { st: 'street', ave: 'avenue', av: 'avenue', pl: 'place', rd: 'road', blvd: 'boulevard', dr: 'drive', ct: 'court', ln: 'lane', saint: 'st' };
  // Unit part cut off by whole words only: "Flushing Ave" isn't "Fl 2".
  const words = (street || '').replace(/\s+(apt|unit|fl|floor)\b.*$|\s*#.*$/, '').replace(/[^a-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  if (words.length < 2 || !/^\d/.test(words[0]) || !city) return '';
  return `/building/${words.map((w) => SUF[w] || w).join('-')}-${city.replace(/[^a-z]+/g, '-')}`;
};
const listingLinks = (l) => {
  const link = (url, site) => `<a href="${esc(url)}" target="_blank" rel="noopener">View on ${site} ↗</a>`;
  const primary = listingSource(l.link);
  const zillow = /^https?:\/\//i.test(l.link || '') && primary?.site !== 'StreetEasy' ? link(l.link, l.agent ? AGENTS[l.agent].site : 'Zillow') : '';
  const path = streetEasyPath(l);
  const streetEasyUrl = primary?.site === 'StreetEasy' ? primary.url : path ? `https://streeteasy.com${path}` : '';
  const streetEasy = streetEasyUrl ? link(streetEasyUrl, 'StreetEasy') : '';
  return zillow || streetEasy ? `<div class="listing-links">${zillow}${streetEasy}</div>` : '';
};
const photoHtml = (l, size = thumb) => {
  const p = photosOf(l);
  if (!p.length) return `<div class="ph none"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 11 12 4l9 7v9H3z"/></svg><span>No photos</span></div>`;
  return `<div class="ph" data-lb="${esc(l.id)}" role="button" tabindex="0" aria-label="Open photos of ${esc(l.address)}"><img src="${size(p[0])}" alt="" loading="lazy" decoding="async"><span class="n">${slidesOf(l).length}</span></div>`;
};

// Why a yard is tagged shared, in plain sight under the notes: the listing's own words. Nothing when your own notes already say it
// (the reason is right there), when you set Shared yourself, or when the tag is off.
const sharedWhyHtml = (l) => (l.sharedOn && l.yard !== 'No' && l.sharedAuto && !l.sharedAuto.startsWith('Your notes') && !saidAlready(l.sharedAuto.replace(/^Listing says:\s*/i, ''), l.notes) ? `${peopleSvg}<span>Shared yard · ${esc(l.sharedAuto)}</span>` : '');
const sharedNote = (l) => { const s = sharedWhyHtml(l); return `<p class="autonote${s ? '' : ' hid'}">${s}</p>`; };
// Flagged where StreetEasy disagrees with the site, until you press Reviewed (edits[id].reviewed, synced like Dismiss).
const needsCheck = (l) => { const r = extra[l.zpid]?.se?.review; return typeof r === 'string' && !!r && edits[l.id]?.reviewed !== true; };
// What StreetEasy's own outdoor-space field says for this listing (data/streeteasy.json): a second source for private vs shared.
const seNote = (l) => {
  const s = extra[l.zpid]?.se, list = (a) => (Array.isArray(a) ? a.map((x) => String(x).toLowerCase()).join(', ') : '');
  if (!s) return ''; // a building-page link guessed from the notes has no StreetEasy fields to show
  const flag = needsCheck(l), rv = flag ? `<b class="rv">⚠ Check: ${esc(s.review)}.</b> ` : '';
  const before = `${l.notes} ${flag ? s.review : ''} ${l.sharedAuto || ''}`;
  const parts = [s.private && `private outdoor space (${list(s.private)})`, s.shared && `shared outdoor space (${list(s.shared)})`, s.deal && `deal: ${s.deal}`].filter((x) => x && !saidAlready(x, before));
  if (!parts.length && rv) return `<p class="autonote senote review" data-sid="${esc(l.id)}"><span>${rv}<button type="button" class="rv-btn" data-reviewed="${esc(l.id)}">Reviewed</button></span></p>`;
  const btn = flag ? ` <button type="button" class="rv-btn" data-reviewed="${esc(l.id)}">Reviewed</button>` : '';
  return parts.length ? `<p class="autonote senote${rv ? ' review' : ''}" data-sid="${esc(l.id)}"><span>${rv}StreetEasy lists: ${esc(parts.join(' · '))}${btn}</span></p>` : '';
};
const notesHtml = (l) => `<p class="notes${l.notes ? '' : ' empty'}" data-ed="notes">${l.notes ? esc(l.notes) : 'Add note'}</p>${sharedNote(l)}${seNote(l)}`; // empty = faint placeholder, double-click to add
// Same words twice: an auto line whose words are already in your notes (or in a line above it) adds nothing.
const words = (t) => String(t).toLowerCase().replace(/<[^>]*>/g, ' ').replace(/[^a-z0-9$]+/g, ' ').trim();
const FILLER = new Set(['outdoor', 'space', 'lists', 'says', 'listing', 'the', 'a', 'an', 'and', 'of', 'with', 'in', 'deal']);
const saidAlready = (line, before) => {
  const have = new Set(words(before).split(' ')), need = words(line).split(' ').filter((w) => w && !FILLER.has(w));
  return need.length > 0 && need.every((w) => have.has(w)); // every real word of it is already on screen above
};
const rowCache = new Map(), cardCache = new Map(), miniCache = new Map();
function rowEl(l) {
  let e = rowCache.get(l.id);
  if (e) return e;
  e = document.createElement('article');
  e.className = 'row' + (l.price == null || isOff(l) ? ' off' : '') + (planOf(l) ? ' has-fp' : '') + (has3d(l) ? ' has-3d' : '') + (justAdded.has(l.id) ? ' nw' : '');
  e.dataset.id = l.id;
  e.innerHTML = `${photoHtml(l)}<div class="info"><h3 data-ed="address">${title(l)}</h3>
    <div class="line">${priChip(l)}${priceHtml(l)}<span class="sub">${bedbath(l)}</span>${areaHtml(l)}<span class="sub">${miHtml(l)}</span></div>
    ${chipsRow(l)}
    ${notesHtml(l)}${listingLinks(l)}${isRemoved(l) ? restoreBtn(l) : ''}</div>${editBtn(l)}${fpBtn(l)}`;
  rowCache.set(l.id, e);
  return e;
}
const gripSvg = '<svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="9" cy="6" r="1.8"/><circle cx="15" cy="6" r="1.8"/><circle cx="9" cy="12" r="1.8"/><circle cx="15" cy="12" r="1.8"/><circle cx="9" cy="18" r="1.8"/><circle cx="15" cy="18" r="1.8"/></svg>';
function cardEl(l) {
  let e = cardCache.get(l.id);
  if (e) return e;
  e = document.createElement('div');
  e.className = 'card' + (planOf(l) ? ' has-fp' : '') + (has3d(l) ? ' has-3d' : '');
  e.dataset.id = l.id;
  e.innerHTML = `${photoHtml(l, mid)}<span class="handle" aria-label="Drag to move">${gripSvg}</span>
    <div class="body"><h4 data-ed="address">${title(l)}</h4>${editBtn(l)}${fpBtn(l)}
    <div class="line">${priChip(l)}${priceHtml(l)}<span class="sub">${bedbath(l)}</span>${areaHtml(l)}<span class="sub">${miHtml(l)}</span></div>
    ${chipsRow(l)}${notesHtml(l)}</div>`;
  cardCache.set(l.id, e);
  return e;
}
const colorVar = (v) => (v === 'Yes' ? 'var(--yes)' : v === 'No' ? 'var(--no)' : v === 'Maybe' ? 'var(--maybe)' : 'var(--unk)');
function miniEl(l) {
  let e = miniCache.get(l.id);
  if (e) return e;
  e = document.createElement('button');
  e.type = 'button';
  e.className = 'mini';
  e.dataset.id = l.id;
  const p = photosOf(l);
  e.innerHTML = `<div class="ph ${p.length ? '' : 'none'}">${p.length ? `<img src="${thumb(p[0])}" alt="" loading="lazy" decoding="async">` : ''}</div>
    <div><div class="t">${starMark(l)}${aiChip(l)}${esc(l.address)}${edMark(l)}</div><div class="s">${isMine(l) || l.pri ? priDot(l.pri) : '<span class="sqc" title="Found by the daily scan"></span>'}${esc(l.priceRaw || '—')}${l.mi != null ? ` · ${l.mi} mi` : ''}${isSold(l.id) ? offTag(l) : inqTag(l)}</div></div>`;
  miniCache.set(l.id, e);
  return e;
}

/* ---------- FLIP: animate reorders, enters and leaves ---------- */
function flip(root, mutate) {
  const first = new Map();
  $$('[data-id]', root).forEach((e) => first.set(e.dataset.id, { r: e.getBoundingClientRect(), e }));
  mutate();
  const seen = new Set();
  $$('[data-id]', root).forEach((e) => {
    const id = e.dataset.id;
    seen.add(id);
    const f = first.get(id);
    if (!f) {
      e.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
      return;
    }
    const r = e.getBoundingClientRect();
    const dx = f.r.left - r.left, dy = f.r.top - r.top;
    if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
      e.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 300, easing: EASE });
    }
  });
  first.forEach((f, id) => {
    if (seen.has(id) || !f.r.width || !f.r.height) return;
    const g = f.e.cloneNode(true);
    Object.assign(g.style, { position: 'fixed', left: f.r.left + 'px', top: f.r.top + 'px', width: f.r.width + 'px', height: f.r.height + 'px', margin: 0, pointerEvents: 'none', zIndex: 5 });
    document.body.appendChild(g);
    g.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.96)' }], { duration: 200, easing: EASE }).onfinish = () => g.remove();
  });
}

/* ---------- Collapsibles ---------- */
function setCollapsed(name, closed, animate = true) {
  collapsed[name] = closed;
  store.set('collapsed', collapsed);
  const box = document.querySelector(`[data-collapsible="${CSS.escape(name)}"]`);
  const btn = document.querySelector(`[data-collapse="${CSS.escape(name)}"]`);
  if (box) {
    if (!animate) box.style.transition = 'none';
    box.dataset.open = String(!closed);
    if (!animate) { box.offsetHeight; box.style.transition = ''; }
  }
  if (btn) btn.setAttribute('aria-expanded', String(!closed));
}
const MAPDRAWERS = ['mapfilters', 'mapsort'];
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-collapse]');
  if (!b) return;
  if (b.dataset.collapse === 'maplist' && phoneMQ.matches) sheetToggle(); // on phones this button drives the bottom sheet
  else {
    const name = b.dataset.collapse, drawer = MAPDRAWERS.includes(name);
    // Sort or Filters tapped on the peeking sheet: lift it and show the drawer
    if (drawer && phoneMQ.matches && snap === 'peek') { sheetGo(sheetOpenSnap()); setCollapsed(name, false); }
    else setCollapsed(name, b.getAttribute('aria-expanded') === 'true');
    // only one of the map list's two drawers is open at a time
    if (drawer && !collapsed[name]) MAPDRAWERS.filter((d) => d !== name).forEach((d) => setCollapsed(d, true));
  }
});
// Nothing saved yet: a drawer starts the way the page draws it (Filters drawers start closed).
$$('[data-collapse]').forEach((b) => { const n = b.dataset.collapse; setCollapsed(n, collapsed[n] ?? document.querySelector(`[data-collapsible="${CSS.escape(n)}"]`)?.dataset.open === 'false', false); });

/* ---------- Segmented controls ---------- */
function setSeg(seg, attr, val) {
  const btns = $$('button, a', seg);
  btns.forEach((b, i) => { const on = b.dataset[attr] === val; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) seg.style.setProperty('--i', i); });
}

// The tabs are as wide as their names, so the highlight takes the open tab's own place and width (again whenever a tab changes size).
const TABROWS = ['#tabs', ...$$('.subs').map((s) => `.subs[data-g="${s.dataset.g}"] nav`)].map((s) => $(s));
function placeTab() {
  for (const t of TABROWS) { const b = $('a.on', t); if (b?.offsetWidth) { t.style.setProperty('--x', b.offsetLeft + 'px'); t.style.setProperty('--w', b.offsetWidth + 'px'); } }
}
{ const ro = new ResizeObserver(() => { placeTab(); requestAnimationFrame(() => TABROWS.forEach((t) => { if (t.offsetWidth) t.classList.add('placed'); })); }); [...TABROWS, ...TABROWS.flatMap((t) => $$('a', t))].forEach((el) => ro.observe(el)); }

/* ---------- Header ---------- */
function renderHeader() {
  $('#count').textContent = `${listings.length} listing${listings.length === 1 ? '' : 's'}`;
  $('#updated').textContent = updatedAt ? `Updated ${updatedAt.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : loading ? 'Loading…' : 'Not loaded';
  $('#refresh').classList.toggle('spin', loading);
  $('#refresh').title = `${$('#count').textContent} · ${$('#updated').textContent}`; // the header text is hidden; hover Refresh to see it
  $('#error').hidden = !loadError;
  if (loadError) $('#error-msg').textContent = `Couldn't load the listings (${loadError}).`;
}

/* ---------- List view ---------- */
const VAL = { Yes: 2, Maybe: 1, No: 0 };
// One set of filters for the List tab and the map (pins + its side list).
// Search box (map list and List view share it): every word typed must appear in the address, notes or price.
let query = [];
const matchesQuery = (l) => { if (!query.length) return true; const hay = `${l.address} ${l.notes || ''} ${l.priceRaw || ''} ${l.price || ''}`.toLowerCase().replace(/[#,]/g, ''); return query.every((w) => hay.includes(w)); };
function passes(l, inq = false) { // inq: the Inquiries tab, where the Inquiry filter doesn't apply (its chip is hidden there)
  const f = prefs.filters;
  return matchesQuery(l) && (!f.rooms.length || (l.rooms != null && (f.rooms[0][0] === '=' ? l.rooms === Number(f.rooms[0].slice(1)) : l.rooms >= Number(f.rooms[0]))))
    && (!f.st?.length || l.star === 'Yes') // Starred only
    && (!f.om?.length || !isOff(l)) // On market only: hides off-market and rented places
    && (!f.pmax?.length || l.price == null || l.price <= Number(f.pmax[0])) // Max price; no price known: stays visible
    && (!f.mv.length || !l.move || l.move <= moveCut(f.mv[0])) // no date known: stays visible
    && (inq || !f.iq?.length || !!inqOf(l) === (f.iq[0] === 'yes')) // Inquiry: Not yet / Inquired
    && (!f.yard.length || f.yard.includes(l.yard)) && (!f.basement.length || f.basement.includes(l.basement)) && (!f.pri.length || f.pri.includes(l.pri || 'Untagged'))
    && (!f.ys?.length || l.sharedOn === (f.ys[0] === 'shared'))
    && (!f.rv?.length || needsCheck(l)) && (!f.nw?.length || isMine(l) || isNew(l)); // New only: hides bot finds you've seen, never your own
}
const listPool = () => (rmOn() ? rmPool() : listings);
const sortedFiltered = () => sortItems(listPool().filter(passes));
// Shared by the List view and the map's list.
function sortItems(items) {
  const { key, dir } = prefs.sort;
  const m = dir === 'asc' ? 1 : -1;
  const val = (l) => (key === 'pri' ? (l.pri ? +l.pri[1] : null) : key === 'yard' || key === 'basement' ? (l[key] in VAL ? VAL[l[key]] : null) : SZ.includes(key) ? SZV[l[key]] ?? null : l[key]);
  return items
    .map((l, i) => [l, i])
    .sort(([a, ai], [b, bi]) => {
      const x = val(a), y = val(b);
      if (x == null && y == null) return ai - bi;
      if (x == null) return 1;
      if (y == null) return -1;
      return x === y ? ai - bi : (x - y) * m;
    })
    .map(([l]) => l);
}
function emptyText(filteredOut) {
  if (query.length) return `Nothing matches “${esc(query.join(' '))}”. Clear the search to see everything.`;
  if (rmOn()) return `Nothing ${prefs.filters.rm?.length ? 'removed' : 'dismissed'}. Turn off the <b>${prefs.filters.rm?.length ? 'Removed' : 'Dismissed'}</b> filter to see your listings.`;
  return filteredOut ? `No listings match these filters together: <b>${esc(activeFilterNames().join(', '))}</b>. Tap one to turn it off, or Clear all.`
    : 'No listings yet. Tap <b>+ Add listing</b> in the top bar.';
}
// Names of the filters that are on, for the empty message: "Bedrooms 3+, Inquired: yes".
const activeFilterNames = () => $$('#mapfilters .chip-btn[data-f].on, #mapfilters .tri[data-st="yes"], #mapfilters .tri[data-st="no"], #mapfilters .fsel.on, .newonly.on').map((b) => {
  if (b.matches('.fsel')) return `Max price ${b.selectedOptions[0].textContent}`;
  if (b.dataset.st) return `${b.dataset.label}: ${b.dataset.st}`;
  const own = [...b.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join('').trim();
  const grp = $('.tool-label', b.closest('.grp'))?.textContent.trim();
  return grp ? `${grp} ${own}` : own;
});
function renderList() {
  const items = sortedFiltered();
  const list = $('#list');
  const pool = listPool();
  $('#list-count').textContent = items.length === pool.length ? pool.length : `${items.length} of ${pool.length}`;
  flip(list, () => {
    const want = items.map(rowEl);
    $$(':scope > *', list).forEach((c) => { if (!want.includes(c)) c.remove(); });
    want.forEach((e) => list.appendChild(e));
  });
  const empty = $('#list-empty');
  empty.hidden = items.length > 0 || (loading && !listings.length);
  if (!empty.hidden) empty.innerHTML = emptyText(pool.length > 0);
  syncSort();
}
function syncSort() {
  $$('.sort-chips .chip-btn').forEach((b) => { const on = b.dataset.k === prefs.sort.key; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  $$('.sort-dir').forEach((b) => b.classList.toggle('desc', prefs.sort.dir === 'desc'));
}
const tri = (f, vals, label) => `<button type="button" class="chip-btn tri" data-f="${f}" data-tri="${vals}" data-label="${label}"><i class="tri-ic" aria-hidden="true"></i>${label}</button>`;
function buildFilters() {
  const html = `<div class="grp srcgrp" role="group" aria-label="Show on map"><span class="tool-label" style="min-width:0">Show</span>${[['mine', 'Mine', 'Your list (round pins)'], ['bot', 'Bot filtered', 'Daily scan finds with a yard (diamonds)'], ['all', 'Bot all', 'Every 2+ bed under $4,600 or 3+ bed under $7,000 within 1.5 mi (small dots)'], ['manny', 'Manny', 'Every Manny listing, updated daily (diamonds)'], ['mike', 'Mike', 'Mike’s Nooklyn listings: his profile page, plus anything in his collections still for rent, updated daily (diamonds)']].map(([v, t, tip]) =>
      `<button type="button" class="chip-btn" data-f="src" data-v="${v}" title="${tip}">${t}${v === 'mine' ? '' : '<b class="nb" aria-hidden="true"></b>'}</button>`).join('')}</div>`
    + `<div class="grp" role="group" aria-label="Bedrooms (tap: at least, double-tap: exactly)"><span class="tool-label" style="min-width:0">Bedrooms</span>${[1, 2, 3, 4, 5].map((n) =>
      `<button type="button" class="chip-btn" data-f="rooms" data-v="${n}">${n}<span class="rplus">+</span></button>`).join('')}</div>`
    + `<div class="grp" role="group" aria-label="Maximum price"><span class="tool-label" style="min-width:0">Max price</span><select class="fsel" data-f="pmax" aria-label="Maximum price"><option value="">Any</option>${[3000, 3500, 4000, 4500, 5000, 5500, 6000, 6500, 7000].map((n) =>
      `<option value="${n}">$${n.toLocaleString('en-US')}</option>`).join('')}</select></div>`
    + `<div class="grp" role="group" aria-label="Move in by"><span class="tool-label" style="min-width:0">Move in by</span>${moveOpts().map((v) =>
      `<button type="button" class="chip-btn" data-f="mv" data-v="${v}">${v === 'now' ? 'Now' : new Date(v + 'T12:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</button>`).join('')}</div>`
    + `<div class="grp"><span class="tool-label" style="min-width:0">Priority</span>${[...PRI, 'Untagged'].map((v) =>
      `<button type="button" class="chip-btn"${v === 'Untagged' ? '' : ` data-c="${v.toLowerCase()}"`} data-f="pri" data-v="${v}">${v}</button>`).join('')}</div>`
    // Yes/no filters: one button each, tapped through any -> yes (green tick) -> no (red cross) -> any.
    + `<div class="grp" role="group" aria-label="Yes or no">${tri('yard', 'Yes,No', 'Yard')}${[['private', 'Private'], ['shared', 'Shared']].map(([value, text]) =>
      `<button type="button" class="chip-btn" data-f="ys" data-v="${value}">${text}</button>`).join('')}</div><div class="grp" role="group" aria-label="Basement and inquiry">${tri('basement', 'Yes,No', 'Basement')}${tri('iq', 'yes,no', 'Inquired')}</div>`
    + `<div class="grp"><button type="button" class="chip-btn" data-c="maybe" data-f="st" data-v="on" title="Places you starred">★ Starred</button><button type="button" class="chip-btn" data-f="om" data-v="on" title="Hide places that are off the market or rented">On market</button><button type="button" class="chip-btn" data-c="maybe" data-f="rv" data-v="on">⚠ To check</button><button type="button" class="chip-btn" data-f="rm" data-v="on">Removed</button><button type="button" class="chip-btn" data-f="dm" data-v="on">Dismissed</button></div>`
    + '<div class="grp"><button type="button" class="chip-btn clearf" data-clear>Clear all</button></div>'; // always there (dimmed with nothing on), so the row never shifts
  $$('.filters').forEach((el) => { el.innerHTML = html; });
  syncFilters();
}
delete prefs.filters.ai;
for (const key of ['yard', 'basement']) {
  prefs.filters[key] = (prefs.filters[key] || []).filter((value) => value === 'Yes' || value === 'No');
  if (prefs.filters[key].length > 1) prefs.filters[key] = []; // old two-button setting with both on meant "any"
}
prefs.filters.rooms ||= [];
prefs.filters.mv = (prefs.filters.mv || []).filter((v) => moveOpts().includes(v)); // a saved month that has passed drops off
prefs.filters.iq ||= []; prefs.filters.pmax ||= []; prefs.filters.st ||= [];
if (!Array.isArray(prefs.filters.src)) { const o = prefs.src; prefs.filters.src = o === 'mine' ? ['mine'] : o === 'bot' ? ['bot'] : o === 'all' ? ['bot', 'all'] : o === 'manny' ? ['manny'] : []; } // from the old map switch
prefs.filters.ys ||= []; prefs.filters.pri ||= []; prefs.filters.rv ||= []; prefs.filters.rm ||= []; prefs.filters.dm ||= []; prefs.filters.nw ||= []; prefs.filters.om ||= [];
const syncFilters = () => {
  $$('.filters .chip-btn[data-f]:not(.tri)').forEach((b) => {
    const exact = b.dataset.f === 'rooms' && prefs.filters.rooms[0] === '=' + b.dataset.v, on = exact || prefs.filters[b.dataset.f].includes(b.dataset.v);
    b.classList.toggle('on', on); b.classList.toggle('exact', exact); b.setAttribute('aria-pressed', on);
  });
  $$('.filters .fsel').forEach((s) => { s.value = prefs.filters[s.dataset.f][0] || ''; s.classList.toggle('on', !!s.value); });
  $$('.filters .chip-btn.tri').forEach((b) => {
    const i = b.dataset.tri.split(',').indexOf(prefs.filters[b.dataset.f][0]), st = i === 0 ? 'yes' : i === 1 ? 'no' : '';
    b.dataset.st = st; b.setAttribute('aria-pressed', st ? 'true' : 'false');
    b.title = `${b.dataset.label}: ${st === 'yes' ? 'only yes' : st === 'no' ? 'only no' : 'any'} (tap to change)`;
  });
  const n = Object.values(prefs.filters).reduce((a, v) => a + (v?.length || 0), 0);
  $$('.fbtn .fn').forEach((c) => { c.textContent = n || ''; c.classList.toggle('on', n > 0); });
  $$('.filters [data-clear], .hclear').forEach((b) => { b.disabled = !n && !query.length; }); // lit while a filter or a search narrows the list
  const nb = $('.newonly'); if (nb) { nb.classList.toggle('on', !!prefs.filters.nw.length); nb.setAttribute('aria-pressed', !!prefs.filters.nw.length); }
};
$$('.hclear').forEach((b) => b.addEventListener('click', () => $('#mapfilters [data-clear]').click())); // header Clear, beside Sort: same as Clear all in Filters
let roomTap = null;
$$('.filters').forEach((el) => el.addEventListener('click', (e) => {
  const b = e.target.closest('.chip-btn');
  if (!b || b.disabled) return;
  if (b.dataset.clear != null) { // Clear all: every filter chip off and the search box emptied (sort stays)
    Object.values(prefs.filters).forEach((a) => { if (Array.isArray(a)) a.length = 0; });
    query = []; $$('.lsearch input').forEach((i) => { i.value = ''; });
  }
  else {
    const a = prefs.filters[b.dataset.f], i = a.indexOf(b.dataset.v);
    if (b.dataset.tri) { const [y, n] = b.dataset.tri.split(','), next = !a.length ? y : a[0] === y ? n : null; a.length = 0; if (next) a.push(next); } // any -> yes -> no -> any
    else if (b.dataset.f === 'rooms') { // tap: "2+" (at least 2); a quick second tap: exactly 2 (shown as "2"); a tap on a lit one turns it off
      const now = Date.now(), dbl = roomTap && roomTap.v === b.dataset.v && now - roomTap.t < 350, on = a[0] === b.dataset.v || a[0] === '=' + b.dataset.v;
      a.length = 0; if (dbl) a.push('=' + b.dataset.v); else if (!on) a.push(b.dataset.v);
      roomTap = dbl ? null : { v: b.dataset.v, t: now };
    }
    else if (b.dataset.f === 'ys' || b.dataset.f === 'mv' || b.dataset.f === 'iq') { a.length = 0; if (i < 0) a.push(b.dataset.v); } else i < 0 ? a.push(b.dataset.v) : a.splice(i, 1);
  }
  store.set('filters', prefs.filters); inqPeek = null; // a filter you pick applies to the card you jumped to as well
  syncFilters(); renderList(); renderInq(true);
  if (b.dataset.f === 'src' || b.dataset.clear != null) { map?.closePopup(); renderMap(true); } else { renderMini(); syncMarkers(); }
}));
// Dropdown filters (Max price): one value or none.
$$('.filters').forEach((el) => el.addEventListener('change', (e) => {
  const s = e.target.closest('.fsel');
  if (!s) return;
  prefs.filters[s.dataset.f] = s.value ? [s.value] : [];
  store.set('filters', prefs.filters); inqPeek = null;
  syncFilters(); renderList(); renderMini(); syncMarkers(); renderInq(true);
}));
$$('.lsearch input').forEach((inp, _, all) => inp.addEventListener('input', () => {
  query = inp.value.toLowerCase().replace(/[#,$]/g, '').split(/\s+/).filter(Boolean);
  all.forEach((o) => { if (o !== inp) o.value = inp.value; });
  inqPeek = null; syncFilters(); renderList(); renderMini(); syncMarkers(); renderInq();
}));
// The map's list gets the same sort controls as the List view; one saved sort drives both.
$('#map-sort-chips').innerHTML = $('#sort-chips').innerHTML;
$('#map-sort-dir').innerHTML = $('#sort-dir').innerHTML;
const sortChanged = () => { store.set('sort', prefs.sort); renderList(); renderMini(); };
$$('.sort-chips').forEach((el) => el.addEventListener('click', (e) => {
  const b = e.target.closest('.chip-btn');
  if (!b) return;
  prefs.sort.key = b.dataset.k;
  sortChanged();
}));
$$('.sort-dir').forEach((el) => el.addEventListener('click', () => {
  prefs.sort.dir = prefs.sort.dir === 'asc' ? 'desc' : 'asc';
  sortChanged();
}));

/* ---------- Board view ---------- */
let sortables = [];
function boardCols() {
  if (prefs.group === 'progress') return PROG;
  if (prefs.group === 'pri') return [...PRI, 'Untagged'];
  const c = ['Yes', 'Maybe', 'No'];
  if (listings.some((l) => !l[prefs.group])) c.push('Unknown');
  return c;
}
function boardBuckets() {
  const mode = prefs.group, cols = boardCols(), saved = board[mode] || {};
  const rank = {};
  Object.entries(saved).forEach(([col, ids]) => ids.forEach((id, i) => { rank[id] = { col, i }; }));
  const buckets = Object.fromEntries(cols.map((c) => [c, []]));
  listings.forEach((l, idx) => {
    let col = mode === 'progress' ? rank[l.id]?.col : mode === 'pri' ? l.pri || 'Untagged' : l[mode] || 'Unknown';
    if (!buckets[col]) col = 'To contact';
    const r = rank[l.id];
    buckets[col].push({ l, idx, i: r && r.col === col ? r.i : Infinity });
  });
  return cols.map((c) => [c, buckets[c].sort((a, b) => (a.i === b.i ? a.idx - b.idx : a.i - b.i)).map((x) => x.l)]);
}
function saveBoard() {
  const o = {};
  $$('#board .cards').forEach((c) => { o[c.dataset.col] = $$(':scope > .card', c).map((e) => e.dataset.id); });
  board[prefs.group] = o;
  store.set('board', board);
  $$('#board .col').forEach((c) => { $('.cnt', c).textContent = $$(':scope .card', c).length; });
}
function renderBoard() {
  if (prefs.view !== 'board') return; // hidden: showView builds it if it's ever opened
  const root = $('#board');
  sortables.forEach((s) => s.destroy());
  sortables = [];
  setSeg($('#group-seg'), 'g', prefs.group);
  $('#board-hint').textContent = prefs.group === 'progress'
    ? 'Drag a card by its handle to move it between columns or reorder it.'
    : prefs.group === 'pri' ? 'Drag a card by its handle to another column to set its priority, or reorder within a column.'
    : `Columns come from each listing's ${prefs.group === 'yard' ? 'Yard' : 'Basement'} value. Reorder within a column, or tap the chip on a card to move it to another column.`;
  const empty = $('#board-empty');
  empty.hidden = listings.length > 0 || loading;
  empty.innerHTML = emptyText(false);
  flip(root, () => {
    const cols = boardBuckets().map(([name, items]) => {
      const key = `col:${prefs.group}:${name}`;
      const sec = document.createElement('section');
      sec.className = 'col';
      sec.innerHTML = `<header><button class="collapse" type="button" data-collapse="${esc(key)}" aria-label="Collapse or expand ${esc(name)}" aria-expanded="${!collapsed[key]}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button><h3>${esc(name)}</h3><span class="cnt">${items.length}</span></header>
        <div class="collapsible" data-collapsible="${esc(key)}" data-open="${!collapsed[key]}"><div class="inner"><div class="cards" data-col="${esc(name)}"></div></div></div>`;
      const cards = $('.cards', sec);
      items.forEach((l) => cards.appendChild(cardEl(l)));
      return sec;
    });
    root.replaceChildren(...cols);
  });
  $$('#board .cards').forEach((el) => {
    sortables.push(Sortable.create(el, {
      group: prefs.group === 'progress' || prefs.group === 'pri' ? prefs.group : { name: 'g-' + el.dataset.col, pull: false, put: false },
      handle: '.handle', animation: 240, easing: 'cubic-bezier(.2,.9,.3,1.2)',
      ghostClass: 'ghost', chosenClass: 'chosen', dragClass: 'drag', fallbackOnBody: true,
      forceFallback: matchMedia('(pointer: coarse)').matches, // touch: pointer-event drag straight from the handle (native drag needs a long-press, and iOS is flaky)
      onStart: () => root.classList.add('dragging'), // no scroll-snap fighting the edge auto-scroll
      onEnd: (e) => {
        root.classList.remove('dragging');
        saveBoard();
        const l = prefs.group === 'pri' && e.from !== e.to && byId(e.item.dataset.id);
        if (l) setTimeout(() => saveEdits(l, { pri: e.to.dataset.col === 'Untagged' ? '' : e.to.dataset.col }), 0);
      },
    }));
  });
}
$('#group-seg').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || b.dataset.g === prefs.group) return;
  prefs.group = b.dataset.g; store.set('group', prefs.group); renderBoard();
});

/* ---------- Lightbox ---------- */
const lb = $('#lb'), lbStage = $('.lb-stage', lb), lbImg = $('img', lb);
const lbPlan = $('.lb-plan', lb), lbCap = $('.lb-cap', lb), lbMap = $('.lb-map', lb), lbVid = $('.lb-vid', lb);
let lbPhotos = [], lbIdx = 0, lbOrigin = null, lbReturn = null; // lbReturn: reopen this floor plan popup when the gallery closes
const aiTag = (p) => p.measured ? '<span class="fp-ai scan">Measured from your 3D scan</span>' : `<span class="fp-ai">AI estimate · confidence ${Math.round((p.confidence || 0) * 100)}%</span>`;
function lbShow(i, dir = 0) {
  lbIdx = (i + lbPhotos.length) % lbPhotos.length;
  zReset(); lbTap = null;
  const h = lbPhotos[lbIdx], isPlan = typeof h !== 'string' && !!h.plan, isMap = typeof h !== 'string' && !!h.map, isVid = typeof h !== 'string' && !!h.vid, other = typeof h !== 'string' && !isPlan && !isMap && !isVid;
  lbImg.hidden = isPlan || isMap || isVid; lbPlan.hidden = !isPlan; lbMap.hidden = !isMap; lbVid.hidden = !isVid; lbVid.pause();
  if (lbLeaf && !isMap) { lbLeaf.remove(); lbLeaf = null; }
  if (isMap) lbMapShow(h.map);
  else if (isVid) { if (lbVid.getAttribute('src') !== h.vid.src) { lbVid.style.aspectRatio = h.vid.ar; lbVid.poster = h.vid.pic; lbVid.src = h.vid.src; } lbVid.play().catch(() => {}); }
  else if (isPlan) lbPlan.innerHTML = `${renderPlan(h.plan, undefined, narrowMQ.matches)}<div class="fp-meta">${aiTag(h.plan)}<span>${esc(planSummary(h.plan))}</span></div>`;
  else if (other) lbImg.src = h.url;
  else {
    lbImg.src = thumb(h);
    const big = new Image();
    big.onload = () => { if (lbPhotos[lbIdx] === h) lbImg.src = big.src; };
    big.src = full(h);
  }
  [1, -1].forEach((d) => { const s = lbPhotos[(lbIdx + d + lbPhotos.length) % lbPhotos.length]; if (typeof s === 'string' || s.url) new Image().src = typeof s === 'string' ? full(s) : s.url; });
  lbCap.hidden = !other; if (other) lbCap.innerHTML = `<b>From another listing</b>${h.label ? ` \u00b7 ${esc(h.label)}` : ''}`;
  $('.lb-count', lb).textContent = `${lbIdx + 1} / ${lbPhotos.length}${lbIdx === lbPhotos.fpAt ? ' · Floor plan' : isMap ? ' · Map' : isVid ? ' · Video' : ''}`;
  const multi = lbPhotos.length > 1;
  $('.lb-prev', lb).style.visibility = $('.lb-next', lb).style.visibility = multi ? 'visible' : 'hidden';
  if (dir) (isPlan ? lbPlan : isMap ? lbMap : isVid ? lbVid : lbImg).animate([{ opacity: 0.2, transform: `translateX(${dir * 40}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE });
}
// The gallery's map slide is a real map: drag, pinch or scroll to move and zoom (the arrows still change slide).
// Subway lines come from subway.js, which adds them (and their on/off button) to every map.
let lbLeaf = null;
function lbMapShow(l) {
  lbLeaf?.remove();
  lbMap.innerHTML = `<div class="lb-leaf"></div><div class="fp-meta"><span>${esc(l.address)}${l.mi != null ? ` · ${l.mi} mi to the park` : ''}</span></div>`;
  const pos = posOf(l), dot = (html) => L.divIcon({ className: 'lb-mk', html, iconSize: [0, 0] });
  lbLeaf = L.map($('.lb-leaf', lbMap), { zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 200 }).setView(pos, 15);
  tileLayer().addTo(lbLeaf);
  L.marker(PARK, { icon: dot(`<span class="ms-park" title="Maria Hernandez Park">${PARK_SVG}</span>`), interactive: false, keyboard: false }).addTo(lbLeaf);
  L.marker(pos, { icon: dot('<span class="ms-pin"></span>'), interactive: false, keyboard: false, zIndexOffset: 1000 }).addTo(lbLeaf);
  requestAnimationFrame(() => lbLeaf?.invalidateSize());
}
function originTransform() {
  if (!lbOrigin || !lbOrigin.isConnected) return null;
  const o = lbOrigin.getBoundingClientRect(), s = lbStage.getBoundingClientRect();
  if (!o.width || o.bottom < 0 || o.top > innerHeight) return null;
  const sc = Math.max(o.width / s.width, 0.05);
  return `translate(${o.left + o.width / 2 - (s.left + s.width / 2)}px, ${o.top + o.height / 2 - (s.top + s.height / 2)}px) scale(${sc})`;
}
const lbBehind = (on) => $$('body > header, body > main, body > .bar, body > nav').forEach((el) => { el.inert = on; }); // Tab stays inside the photo viewer
function openLightbox(photos, idx, origin, ret = null) {
  if (!photos.length) return;
  lbPhotos = photos; lbOrigin = origin; lbReturn = ret;
  lb.hidden = false; lbBehind(true);
  lbShow(idx);
  const t = originTransform() || 'scale(.9)';
  lbStage.animate([{ transform: t, opacity: 0.4 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: EASE });
  $('.lb-bg', lb).animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: EASE });
  $$('.lb-btn, .lb-count', lb).forEach((b) => b.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: EASE }));
  $('.lb-close', lb).focus({ preventScroll: true });
}
let lbClosing = false;
function closeLightbox() {
  if (lb.hidden || lbClosing) return;
  lbClosing = true; lbVid.pause();
  const t = originTransform() || 'scale(.9)';
  const a = lbStage.animate([{ transform: 'none', opacity: 1 }, { transform: t, opacity: 0 }], { duration: 240, easing: EASE, fill: 'forwards' });
  $('.lb-bg', lb).animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: EASE, fill: 'forwards' });
  $$('.lb-btn, .lb-count', lb).forEach((b) => b.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: EASE, fill: 'forwards' }));
  a.onfinish = () => { lb.hidden = true; lbBehind(false); lbClosing = false; zReset(); lbLeaf?.remove(); lbLeaf = null; lb.getAnimations({ subtree: true }).forEach((x) => x.cancel());
    if (lbReturn) { const r = lbReturn; lbReturn = null; openFloorplan(r.id, r.tab); } else lbOrigin?.focus?.({ preventScroll: true }); };
}
$('.lb-close', lb).addEventListener('click', closeLightbox);
$('.lb-prev', lb).addEventListener('click', () => lbShow(lbIdx - 1, -1));
$('.lb-next', lb).addEventListener('click', () => lbShow(lbIdx + 1, 1));
$('.lb-bg', lb).addEventListener('click', closeLightbox);
lbStage.addEventListener('click', (e) => { if (e.target === lbStage) closeLightbox(); });
document.addEventListener('keydown', (e) => {
  if (lb.hidden) return;
  if (e.key === 'Escape') closeLightbox();
  else if (e.key === 'ArrowLeft') lbShow(lbIdx - 1, -1);
  else if (e.key === 'ArrowRight') lbShow(lbIdx + 1, 1);
});
/* Photo zoom: pinch, double-tap/double-click, scroll wheel, + / - / 0 keys. Zoomed in, one finger pans (with a little
   momentum); at normal size a swipe still changes photo. The image may grow past the stage, up to the screen edges. */
const ZMAX = 5;
let zs = 1, zx = 0, zy = 0;
const zApply = (anim) => {
  lbImg.style.transition = anim ? `transform .32s ${EASE}` : 'none';
  lbImg.style.transform = zs === 1 && !zx && !zy ? '' : `translate(${zx}px, ${zy}px) scale(${zs})`;
  lbImg.classList.toggle('zoomed', zs > 1);
};
const zClamp = () => {
  zs = Math.min(ZMAX, Math.max(1, zs));
  const mx = Math.max(0, (lbImg.offsetWidth * zs - innerWidth) / 2), my = Math.max(0, (lbImg.offsetHeight * zs - innerHeight) / 2);
  zx = Math.min(mx, Math.max(-mx, zx)); zy = Math.min(my, Math.max(-my, zy));
};
const zCenter = () => { const r = lbStage.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
function zoomAt(ns, px, py, anim) { // keep the point under the finger/cursor still while the scale changes
  const [cx, cy] = zCenter(), k = Math.min(ZMAX, Math.max(1, ns)) / zs;
  zx = px - cx - (px - cx - zx) * k; zy = py - cy - (py - cy - zy) * k; zs *= k;
  if (zs <= 1.01) { zs = 1; zx = zy = 0; }
  zClamp(); zApply(anim);
}
const zReset = () => { zs = 1; zx = zy = 0; zApply(false); };
const zSync = () => { // a gesture that starts mid-animation picks up from what's on screen
  if (!lbImg.style.transform) return;
  const m = new DOMMatrix(getComputedStyle(lbImg).transform); zs = m.a; zx = m.e; zy = m.f; zApply(false);
};
const ptrs = new Map();
let g = null, lbTap = null, lbMoved = false;
const pinchOf = () => { const [a, b] = [...ptrs.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; };
// Listens on the whole viewer, so a pinch works wherever the fingers land (iPhone: fingers just outside the photo used to zoom the page instead).
lb.addEventListener('pointerdown', (e) => {
  if (e.button > 0 || e.target.closest('.lb-btn, .lb-plan, .lb-map, .lb-vid')) return; // the map slide pans and zooms itself, the video has its own controls
  if (e.isPrimary) ptrs.clear(); // first finger of a new touch: drop any pointer whose "up" got lost
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  lbMoved = false;
  if (lbImg.hidden || e.target !== lbImg && ptrs.size === 1 && zs === 1) { g = { swipe: true, sx: e.clientX, sy: e.clientY }; return; }
  try { lbImg.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } // on the photo, not the stage: a captured click must not read as a tap on the background (which closes)
  zSync();
  if (ptrs.size === 2) { const p = pinchOf(); g = { pinch: true, d: p.d, x: p.x, y: p.y, s: zs }; }
  else g = { sx: e.clientX, sy: e.clientY, x0: zx, y0: zy, hist: [[e.timeStamp, e.clientX, e.clientY]] };
});
lb.addEventListener('pointermove', (e) => {
  if (!ptrs.has(e.pointerId) || !g) return;
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (g.pinch && ptrs.size === 2) {
    const p = pinchOf();
    zx += p.x - g.x; zy += p.y - g.y; g.x = p.x; g.y = p.y; // two fingers also pan
    const [cx, cy] = zCenter(), ns = Math.min(ZMAX * 1.2, Math.max(0.8, g.s * p.d / g.d)), k = ns / zs; // a little give past the limits
    zx = p.x - cx - (p.x - cx - zx) * k; zy = p.y - cy - (p.y - cy - zy) * k; zs = ns;
    lbMoved = true; zApply(false);
  } else if (!g.pinch && !g.swipe && zs > 1) {
    const dx = e.clientX - g.sx, dy = e.clientY - g.sy;
    if (Math.hypot(dx, dy) > 4) lbMoved = true;
    zx = g.x0 + dx; zy = g.y0 + dy; zApply(false);
    g.hist.push([e.timeStamp, e.clientX, e.clientY]); if (g.hist.length > 5) g.hist.shift();
  } else if (Math.hypot(e.clientX - g.sx, e.clientY - g.sy) > 8) lbMoved = true;
});
function lbUp(e) {
  if (!ptrs.delete(e.pointerId) || !g) return;
  if (g.pinch) {
    if (ptrs.size === 1) { const [p] = ptrs.values(); zSync(); g = { sx: p.x, sy: p.y, x0: zx, y0: zy, hist: [] }; } // keep panning with the finger left
    else g = null;
    if (zs < 1.01) { zs = 1; zx = zy = 0; }
    zClamp(); zApply(true); return;
  }
  const o = g; g = null;
  if (e.type === 'pointercancel') return;
  const dx = e.clientX - o.sx, dy = e.clientY - o.sy;
  if (!lbMoved && !o.swipe) { // a tap on the photo: two quick ones toggle zoom at that point
    const t = e.timeStamp;
    if (lbTap && t - lbTap.t < 320 && Math.hypot(e.clientX - lbTap.x, e.clientY - lbTap.y) < 30) {
      lbTap = null;
      if (zs > 1) { zs = 1; zx = zy = 0; zApply(true); } else zoomAt(2.5, e.clientX, e.clientY, true);
    } else lbTap = { t, x: e.clientX, y: e.clientY };
    return;
  }
  if (zs > 1 && !o.swipe) { // carry the flick's speed a little further, then settle inside the edges
    const h = o.hist, a = h[0], b = h[h.length - 1], dt = b && a ? b[0] - a[0] : 0;
    if (dt > 12 && e.timeStamp - b[0] < 80) { const f = 0.998 / (1 - 0.998) / 1000; zx += (b[1] - a[1]) / dt * 1000 * f; zy += (b[2] - a[2]) / dt * 1000 * f; }
    zClamp(); zApply(true); return;
  }
  if (zs === 1 && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) lbShow(lbIdx + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
}
lb.addEventListener('pointerup', lbUp);
lb.addEventListener('pointercancel', lbUp);
// iPhone Safari zooms the page on a pinch unless told not to, even with touch-action: none on the viewer.
['gesturestart', 'gesturechange'].forEach((t) => lb.addEventListener(t, (e) => e.preventDefault()));
lb.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !e.target.closest('.lb-plan, .lb-vid')) e.preventDefault(); }, { passive: false });
// Two fingers on a listing photo (popup, list, board) open it full screen, ready to pinch, instead of zooming the map or page.
document.addEventListener('touchstart', (e) => {
  const p = e.touches.length === 2 && lb.hidden && e.target.closest?.('.ph[data-lb]');
  if (!p) return;
  e.preventDefault(); e.stopPropagation(); wireLb(p);
}, { capture: true, passive: false });
lb.addEventListener('click', (e) => { if (lbMoved) { e.stopImmediatePropagation(); lbMoved = false; } }, true); // a pan that ends off the photo isn't a "close" tap
lb.addEventListener('wheel', (e) => {
  if (lbImg.hidden) return;
  e.preventDefault();
  zSync();
  zoomAt(zs * Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0025)), e.clientX, e.clientY, false); // ctrlKey = trackpad pinch
}, { passive: false });
document.addEventListener('keydown', (e) => {
  if (lb.hidden || lbImg.hidden) return;
  const [cx, cy] = zCenter();
  if (e.key === '+' || e.key === '=') zoomAt(zs * 1.5, cx, cy, true);
  else if (e.key === '-') zoomAt(zs / 1.5, cx, cy, true);
  else if (e.key === '0') { zs = 1; zx = zy = 0; zApply(true); }
});
function wireLb(el) {
  const l = anyById(el.dataset.lb);
  if (l) openLightbox(slidesOf(l), +el.dataset.i || 0, el);
}
document.addEventListener('click', (e) => { const p = e.target.closest('.ph[data-lb]'); if (p) wireLb(p); });
document.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('.ph[data-lb]')) { e.preventDefault(); wireLb(e.target); }
});

/* ---------- Map view ---------- */
let map = null, tiles = null, markers = new Map(), markerLayer = null, fitted = false, selected = null;
let syncReloaded = false; // true only on the page load that sync itself triggered
try { syncReloaded = !!sessionStorage.getItem(storageKey('syncReload')); sessionStorage.removeItem(storageKey('syncReload')); } catch { /* private mode */ }
let keepView = null, userMoved = false, fitting = false; // userMoved: has anything other than fitMap moved the map since the last fit?
// The view restored after a sync reload. The page is still widening to full size at that moment, which would slide the map sideways,
// so the same centre is re-applied on each resize until you move the map yourself.
const holdView = () => { if (!keepView || userMoved) return; fitting = true; map.setView([keepView[0], keepView[1]], keepView[2], { animate: false }); fitting = false; };
// CARTO's free basemap URLs now return an "API KEY REQUIRED" watermark, so use OSM tiles;
// dark mode is done with a CSS filter on the tile pane (see styles.css).
function tileLayer() {
  return L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
  });
}
const chev = (d) => `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;
// Popup photo strip: swipe/trackpad-scroll natively (scroll-snap), arrows for mouse, tap opens the gallery at that photo.
function popPhotos(l) {
  const p = slidesOf(l);
  if (p.length < 2) return photoHtml(l, mid);
  const id = esc(l.id), last = p.length - 1, listingPlan = planOf(l)?.source === 'listing';
  // The floor plan comes after the photos (an AI plan is drawn as SVG, a listing plan is the listing's own photo); on the Inquiries tab a map comes last.
  const slide = (s, i, clone) => {
    if (s.map) return `<div class="ph mapph" data-lb="${id}" data-i="${i}" role="button" tabindex="${clone ? -1 : 0}"${clone ? ' aria-hidden="true"' : ''} aria-label="Open the map of ${esc(l.address)}">${mapSlideHtml(l)}<span class="fp-tag">Map</span></div>`;
    if (s.vid) return `<div class="ph vidph" data-lb="${id}" data-i="${i}" role="button" tabindex="${clone ? -1 : 0}"${clone ? ' aria-hidden="true"' : ''} aria-label="Play the walkthrough video of ${esc(l.address)}"><img src="${s.vid.pic}" alt="" loading="lazy" decoding="async" draggable="false"><i><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor" aria-hidden="true"><path d="M8 4.5v15l12-7.5z"/></svg></i><span class="fp-tag">Video</span></div>`;
    const plan = typeof s !== 'string' && !!s.plan, other = typeof s !== 'string' && !plan, tag = plan ? (s.plan.measured ? 'Measured' : 'AI estimate') : other ? 'From another listing' : listingPlan && i === p.fpAt ? 'Floor plan' : '';
    return `<div class="ph${plan ? ' plan' : ''}${plan && s.plan.measured ? ' scan' : ''}"${other && s.label ? ` title="${esc(s.label)}"` : ''} data-lb="${id}" data-i="${i}" role="button" tabindex="${clone ? -1 : 0}"${clone ? ' aria-hidden="true"' : ''} aria-label="${plan || (tag && !other) ? 'Open floor plan' : `Open photo ${i + 1}`} of ${esc(l.address)}">`
      + (plan ? renderPlan(s.plan) : `<img src="${other ? esc(s.url) : mid(s)}" alt="${other ? esc(s.label) : ''}" loading="${clone ? 'eager' : 'lazy'}" decoding="async" draggable="false">`) + (tag ? `<span class="fp-tag${other ? ' other' : ''}">${tag}</span>` : '') + '</div>';
  };
  // Loops forever: a copy of the last slide sits before the first and a copy of the first after the last; wireCarousel jumps off them.
  return `<div class="pcar"><div class="pcar-track">${slide(p[last], last, true)}${p.map((h, i) => slide(h, i)).join('')}${slide(p[0], 0, true)}</div>
    <button class="pcar-btn prev" aria-label="Previous photo">${chev('M15 5l-7 7 7 7')}</button><button class="pcar-btn next" aria-label="Next photo">${chev('M9 5l7 7-7 7')}</button><span class="pcar-n">1 / ${p.length}</span></div>`;
}
function wireCarousel(car) {
  const track = $('.pcar-track', car), n = track.children.length - 2; // minus the two loop copies
  const prev = $('.prev', car), next = $('.next', car), count = $('.pcar-n', car);
  const w = () => track.clientWidth;
  const pos = () => Math.round(track.scrollLeft / w()); // 0 = copy of last, 1..n = real, n+1 = copy of first
  const jump = (p) => { track.style.scrollSnapType = 'none'; track.scrollLeft = p * w(); track.offsetWidth; track.style.scrollSnapType = ''; };
  jump(1);
  const settle = () => { const p = pos(); if (p === 0) jump(n); else if (p === n + 1) jump(1); };
  const go = (d) => { settle(); track.scrollTo({ left: (pos() + d) * w(), behavior: 'smooth' }); };
  prev.addEventListener('click', (e) => { e.stopPropagation(); go(-1); });
  next.addEventListener('click', (e) => { e.stopPropagation(); go(1); });
  let t;
  track.addEventListener('scroll', () => {
    const p = pos();
    count.textContent = `${p === 0 ? n : p === n + 1 ? 1 : p} / ${n}`;
    clearTimeout(t); t = setTimeout(settle, 140); // works where 'scrollend' isn't supported (older Safari)
  }, { passive: true });
}
const plusSvg = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
function popupHtml(l) {
  if (!isMine(l)) { // a bot find: its dropdowns work (edits stay if you add it), plus Dismiss / Add to my list
    return `<div class="pop bot" data-lid="${esc(l.id)}">${popPhotos(l)}<h4>${esc(l.address)}</h4><div class="line">${priceHtml(l)}<span class="sub">${bedbath(l)}</span>${areaHtml(l)}</div>
    <div class="sub miline">${priChip(l)}<span class="botlbl">${l.agent ? `From ${AGENTS[l.agent].name}` : l.saved ? 'From your StreetEasy saves' : 'Found by daily scan'}</span>${miHtml(l)}</div><div class="sub near"></div>${chipsRow(l)}${l.notes ? `<p class="notes">${esc(l.notes)}</p>` : ''}${seNote(l)}
    ${inqGoBtn(l)}<div class="pfoot">${listingLinks(l)}${soldBtn(l.id)}${fpBtn(l)}${isRemoved(l) ? restoreBtn(l) : `<button type="button" class="unadopt" data-dismiss="${esc(l.id)}" title="Hide this find">Dismiss</button><button type="button" class="adopt" data-adopt="${esc(l.id)}">${plusSvg}Add to my list</button>`}</div></div>`;
  }
  return `<div class="pop" data-lid="${esc(l.id)}">${popPhotos(l)}<h4 data-ed="address">${title(l)}</h4><div class="line">${priceHtml(l)}<span class="sub">${bedbath(l)}</span>${areaHtml(l)}</div>
    <div class="sub miline">${priChip(l)}${miHtml(l)}</div><div class="sub near"></div>${chipsRow(l)}${notesHtml(l)}${inqGoBtn(l)}<div class="pfoot">${listingLinks(l)}${isRemoved(l) ? restoreBtn(l) : `<button type="button" class="edit-btn rm-btn" data-remove="${esc(l.id)}" aria-label="Remove this listing" title="Remove this listing">${trashIcon}</button>`}${soldBtn(l.id)}${fpBtn(l)}${editBtn(l)}</div></div>`;
}
// "Open in Inquiries": on a map card for a place you inquired about (or that replied). Hidden on the Inquiries tab's own card.
const inqGoBtn = (l) => (prefs.view !== 'inq' && (inqOf(l) || replies.has(addrKey(l.address)))
  ? `<button type="button" class="inq-go" data-inqgo="${esc(l.id)}">${INQ_IC.email.replace('width="13" height="13"', 'width="15" height="15"')}Open in Inquiries</button>` : '');
let inqPeek = null; // a card the filters would hide, shown anyway after "Open in Inquiries"
function goToInq(id) {
  map?.closePopup(); inqCard.hidden = true; inqPeek = id;
  if (inqFold[id] === 1 || (inqFold[id] == null && phoneMQ.matches)) { inqFold[id] = 0; store.set('inqfold', inqFold); } // open the card you came for
  if (prefs.view !== 'inq') showView('inq'); else renderInq();
  setTimeout(() => {
    const row = $(`.inqrow[data-id="${CSS.escape(id)}"]`);
    if (!row) return;
    row.scrollIntoView({ behavior: 'smooth', block: row.offsetHeight > innerHeight * .6 ? 'start' : 'center', inline: 'start' });
    row.animate([{ boxShadow: '0 0 0 0 transparent' }, { boxShadow: '0 0 0 3px var(--accent)', offset: .25 }, { boxShadow: '0 0 0 3px var(--accent)', offset: .75 }, { boxShadow: '0 0 0 0 transparent' }],
      { duration: 1400, delay: 250, easing: EASE });
  }, 320);
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-inqgo]'); if (b) { e.stopPropagation(); goToInq(b.dataset.inqgo); } });
function wirePopup(el) {
  $$('.ph[data-lb]', el).forEach((p) => p.addEventListener('click', (ev) => { ev.stopPropagation(); wireLb(p); }));
  $$('.pcar', el).forEach(wireCarousel);
}
/* Feature pill beside each pin: yard (+ shared), basement, living room, each tinted by its size (Big green, Med yellow, Small red, not set gray).
   Yes = solid icon, Maybe = dashed outline, No = left out; the living room always shows. Hidden when zoomed out unless you hover the pin. */
const ICO = {
  yard: '<path d="M12 3 6.5 11h3L6 16h12l-3.5-5h3z"/><path d="M12 16v5"/>',
  base: '<path d="M3 5h5v5h5v5h5v5"/><path d="M3 5v15h18"/>',
  living: '<path d="M4 11V8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3"/><path d="M2 13a2 2 0 0 1 4 0v2h12v-2a2 2 0 0 1 4 0v5H2z"/><path d="M5 18v2M19 18v2"/>',
  dw: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M4 8h16M7 5.5h3"/><path d="M7.5 13.5c1.5-1.2 3-1.2 4.5 0s3 1.2 4.5 0"/>',
  wd: '<rect x="4" y="3" width="16" height="18" rx="2"/><circle cx="12" cy="13.5" r="4.5"/><path d="M7.5 6h.01M10.5 6h.01"/>',
  shared: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20v-1.5A4.5 4.5 0 0 1 7.5 14h3A4.5 4.5 0 0 1 15 18.5V20"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.3M21 20v-1.5a4.5 4.5 0 0 0-3-4.2"/>',
};
const SZC = { Big: 'var(--yes)', Med: 'var(--maybe)', Small: 'var(--no)' };
const fico = (k, size, maybe, name) => `<svg class="fi${maybe ? ' mb' : ''}" style="--c:${SZC[size] || 'var(--unk)'}" viewBox="0 0 24 24" aria-hidden="true"><title>${name}</title>${ICO[k]}</svg>`;
function pillHtml(l) {
  const yard = l.yard === 'Yes' || l.yard === 'Maybe', base = l.basement === 'Yes' || l.basement === 'Maybe';
  return `<span class="pinpill">${yard ? fico('yard', l.ysize, l.yard === 'Maybe', 'Yard') + (l.sharedOn ? fico('shared', l.ysize, false, 'Shared yard') : '') : ''}`
    + `${base ? fico('base', l.bsize, l.basement === 'Maybe', 'Basement') : ''}${fico('living', l.lsize, false, 'Living room')}</span>`;
}
/* Nothing on the map covers anything else (run after a zoom or when pins change; panning doesn't change who overlaps whom):
   1. Pins that would sit on top of each other (two flats in one building, next-door houses) are nudged apart on screen, at most 16px.
      The marker itself stays at the true spot, so popups and distances are unaffected; zoom in and the nudge shrinks to nothing.
   2. Each pin's feature pill then takes the first free spot around its pin (right, left, below, above, then the four corners), clear of every pin,
      the park, your places, subway station labels and the pills already placed. No free spot: it hides (hovering the pin still shows it).
      P1 picks first, bot finds last. */
let pillRaf = 0;
function layoutPills() {
  cancelAnimationFrame(pillRaf);
  pillRaf = requestAnimationFrame(() => {
    if (!map || prefs.view !== 'map') return;
    const hit = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
    const pt = (ll) => map.latLngToLayerPoint(ll);
    const items = [...markers].map(([id, m]) => ({ id, l: anyById(id), el: m.getElement(), p: pt(m.getLatLng()) })).filter((o) => o.l && o.el).sort((a, b) => (a.id < b.id ? -1 : 1));
    const fixed = [{ p: pt(PARK), r: 18 }];
    placeLayer?.eachLayer((m) => fixed.push({ p: pt(m.getLatLng()), r: 15 }));
    // 1. nudge overlapping pins apart
    const GAP = 22, MAX = 16;
    items.forEach((o) => { o.q = { x: o.p.x, y: o.p.y }; });
    const push = (o, from, want, k, i) => {
      let dx = o.q.x - from.x, dy = o.q.y - from.y, d = Math.hypot(dx, dy);
      if (d >= want) return;
      if (d < 0.01) { dx = Math.cos(i * 2.4); dy = Math.sin(i * 2.4); d = 1; } // same spot exactly: fan out
      o.q.x += (dx / d) * (want - d) * k; o.q.y += (dy / d) * (want - d) * k;
    };
    for (let n = 0; n < 16; n++) {
      items.forEach((a, i) => { for (let j = i + 1; j < items.length; j++) { const b = items[j], qa = { ...a.q }; push(a, b.q, GAP, 0.5, i); push(b, qa, GAP, 0.5, j + 7); } });
      items.forEach((o, i) => {
        fixed.forEach((f) => push(o, f.p, f.r + 11, 1, i));
        const dx = o.q.x - o.p.x, dy = o.q.y - o.p.y, d = Math.hypot(dx, dy);
        if (d > MAX) { o.q.x = o.p.x + (dx / d) * MAX; o.q.y = o.p.y + (dy / d) * MAX; }
      });
    }
    items.forEach((o) => {
      o.ox = Math.round(o.q.x - o.p.x); o.oy = Math.round(o.q.y - o.p.y);
      o.el.style.setProperty('--ox', o.ox + 'px'); o.el.style.setProperty('--oy', o.oy + 'px');
    });
    // 2. place the pills
    const box = (q, r) => [q.x - r, q.y - r, q.x + r, q.y + r];
    const taken = [...items.map((o) => box({ x: o.p.x + o.ox, y: o.p.y + o.oy }, 12)), ...fixed.map((f) => box(f.p, f.r))];
    const c = map.getContainer().getBoundingClientRect(), o0 = map.containerPointToLayerPoint([0, 0]);
    $$('.sw-tip', map.getContainer()).forEach((t) => { // station names (and the dot to their left)
      const r = t.getBoundingClientRect();
      if (r.width) taken.push([r.left - c.left + o0.x - 14, r.top - c.top + o0.y, r.right - c.left + o0.x, r.bottom - c.top + o0.y]);
    });
    const rank = (l) => (l.pri ? +l.pri[1] : isMine(l) ? 5 : 9);
    // Spots in order: right, left, below, above, then corners. OPP[i] is the spot across the pin from spot i (where the rent pill goes).
    const spotsFor = (w, h, g) => [[g, -h / 2], [-g - w, -h / 2], [-w / 2, g], [-w / 2, -g - h], [g - 2, g - 4], [g - 2, 4 - g - h], [2 - g - w, g - 4], [2 - g - w, 4 - g - h]];
    const OPP = [1, 0, 3, 2, 7, 6, 5, 4];
    const free = (x, y, w, h, [dx, dy]) => !taken.some((t) => hit([x + dx - 1, y + dy - 1, x + dx + w + 1, y + dy + h + 1], t));
    const place = (el, x, y, w, h, ox, oy, [dx, dy], ok) => { // ok = the spot is free; a hidden pill (hover shows it) reserves nothing
      el.classList.toggle('off', !ok);
      el.style.setProperty('--dx', dx + ox + 'px'); el.style.setProperty('--dy', dy + oy + 'px');
      if (ok) taken.push([x + dx, y + dy, x + dx + w, y + dy + h]);
    };
    items.map((o) => ({ ...o, pill: $('.pinpill', o.el), price: $('.pricepill', o.el) })).filter((o) => o.pill).sort((a, b) => rank(a.l) - rank(b.l)).forEach(({ pill, price, p, ox, oy }) => {
      const w = pill.children.length * 17 + 6, h = 19, g = 14, x = p.x + ox, y = p.y + oy;
      const spots = spotsFor(w, h, g), i = spots.findIndex((s) => free(x, y, w, h, s));
      place(pill, x, y, w, h, ox, oy, spots[i] || spots[0], i >= 0);
      if (!price) return;
      const pw = price.textContent.length * 6.6 + 10, ps = spotsFor(pw, h, g);
      const want = i < 0 ? [1, 0, 3, 2] : [OPP[i], ...ps.keys()].filter((k) => k !== i); // across from the feature pill first
      const k = want.find((j) => free(x, y, pw, h, ps[j]));
      place(price, x, y, pw, h, ox, oy, ps[k ?? want[0]], k != null);
    });
  });
}
// Rent beside each pin, on the side away from its feature pill: $3,400 -> "$3.4k", $4,000 -> "$4k".
const kPrice = (l) => (l.price > 0 ? '$' + (Math.round(l.price / 100) / 10).toString().replace(/\.0$/, '') + 'k' : '');
const pricePillHtml = (l) => { const k = kPrice(l); return k ? `<span class="pricepill">${k}</span>` : ''; };
const PINX = '<span class="pinx" aria-label="Off market"></span>';
const pinIcon = (l) => L.divIcon({ className: '', iconSize: [22, 22], iconAnchor: [11, 11], popupAnchor: [0, -12], html: (l.all && !l.agent && !isMine(l) ? `<span class="pin dot in${isNew(l) ? ' nw' : ''}"></span>` : isMine(l) // Bot all extra: a small dot (same labels as a diamond)
  ? `<span class="pin in${l.pri ? '' : ' blk'}${isNew(l) ? ' nw' : ''}" style="--c:${priColor(l.pri)}"></span>`
  : `<span class="pin sq in${isNew(l) ? ' nw' : ''}"></span>`) + (isOff(l) ? PINX : '') + pillHtml(l) + pricePillHtml(l) }); // bot find: a purple diamond (blue squares are the map's subway entrances)
// What the map shows, per the Mine / Bot filtered / Bot all / Manny / Mike / All switch (All is stored as 'both', so saved choices carry over). Manny's and Mike's listings live in `alls` (so add,
// dismiss and undo work the same) with l.agent set; they only show under that name. Things you added from the bot count as yours
// (and stay on the bot view you added them from until a reload). Bot all = the filtered finds plus every other match.
const kept = () => listings.filter((l) => keepShown.has(l.id));
// Show filter (prefs.filters.src, pick any): mine / bot (Bot filtered) / all (Bot all) / manny / mike. None picked = everything.
const srcOn = (k) => { const s = prefs.filters.src; return !s.length || s.includes(k); };
const srcSet = () => (rmOn() ? rmPool() : [
  ...(srcOn('mine') ? listings : kept()), ...(srcOn('bot') ? bots : []),
  ...alls.filter((l) => srcOn(l.agent || 'all')),
  ...(peek ? [peek] : []),
]);
const shownOnMap = () => [...new Set(srcSet())].filter((l) => l === peek || passes(l));
function ensureMap() {
  if (map) return;
  // Slower, finer zoom: default wheel is 60px per level, which jumps too fast on trackpads/mice.
  map = L.map('map', { zoomControl: true, zoomSnap: 0.25, zoomDelta: 0.5, wheelPxPerZoomLevel: 200, wheelDebounceTime: 60 }).setView(PARK, 15);
  tiles = tileLayer().addTo(map);
  // Collapse, drag-resize, window resize, view switch: keep tiles filling the box. The map stays put (no re-centring every frame) and
  // tiles reload once the size settles, so a resize animation doesn't stutter.
  new ResizeObserver(() => { map.invalidateSize({ pan: false, debounceMoveend: true }); holdView(); }).observe($('#map'));
  const parkIcon = L.divIcon({ className: '', iconSize: [32, 32], iconAnchor: [16, 16],
    html: '<span class="parkpin"><svg width="18" height="18" viewBox="0 0 24 24" fill="#fff"><path d="M12 2 6 10h3l-4 6h5v6h4v-6h5l-4-6h3z"/></svg></span>' });
  L.marker(PARK, { icon: parkIcon, zIndexOffset: 1000, title: 'Maria Hernandez Park' }).addTo(map).bindPopup('<b>Maria Hernandez Park</b><br><span class="sub">MH Park</span>');
  markerLayer = L.layerGroup().addTo(map);
  // + Place and New only, top-right of the map. (Mine / Bot filtered / Bot all / Manny is the Show filter.)
  const src = L.control({ position: 'topright' });
  src.onAdd = () => {
    const d = L.DomUtil.create('div', 'srcctl');
    d.innerHTML = `<button type="button" class="addplace" aria-label="Add a place: a friend’s home, a bar, anything">${plusSvg}Place</button><button type="button" class="newonly" aria-pressed="false" title="Show only the bot finds that are new since you last looked">New only</button>`;
    L.DomEvent.disableClickPropagation(d); L.DomEvent.disableScrollPropagation(d);
    d.addEventListener('click', (e) => {
      if (e.target.closest('.addplace')) return openPlace(null);
      if (e.target.closest('.newonly')) return toggleNewOnly();
    });
    return d;
  };
  src.addTo(map);
  placeLayer = L.layerGroup().addTo(map);
  renderPlaces();
  map.on('popupopen', (e) => {
    const el = e.popup.getElement();
    wirePopup(el);
    if (phoneMQ.matches && snap !== 'peek') sheetGo('peek');
    { const pe = $('.pop', el); if (pe) fillNear(pe, anyById(pe.dataset.lid)); }
    e.popup._hover = hoverOpen;
    placePopup(e.popup, !hoverOpen);
    const wrap = $('.leaflet-popup-content-wrapper', el);
    e.popup._ro = new ResizeObserver(() => { if (wrap.offsetHeight !== e.popup._ph || wrap.offsetWidth !== e.popup._pw) placePopup(e.popup, false); }); // content grew or shrank (a size chip hid, a photo loaded)
    e.popup._ro.observe(wrap);
    el.addEventListener('click', onAction); // Leaflet popups may swallow clicks before they reach document
    const id = [...markers].find(([, m]) => m === e.popup._source)?.[0];
    if (id) selectMini(id);
  });
  map.on('click', () => { hidePlaceTip(); if (phoneMQ.matches && snap !== 'peek') sheetGo('peek'); });
  map.on('popupclose', (e) => { e.popup._ro?.disconnect(); selectMini(null); });
  map.on('zoomend resize', () => map._popup && placePopup(map._popup, false));
  const controlsResize = new ResizeObserver(() => {
    if (phoneMQ.matches && map._popup) placePopup(map._popup, false);
  });
  $$('.leaflet-top', map.getContainer()).forEach((controls) => controlsResize.observe(controls));
  // A new pin pops in once ("in"); dropping the class afterwards stops it replaying every time the map tab is shown again.
  map.getContainer().addEventListener('animationend', (e) => { if (e.animationName === 'pinIn') e.target.classList.remove('in'); });
  const zoomCls = () => map.getContainer().classList.toggle('far', map.getZoom() < 13.75); // zoomed out: pills hide (hover shows one)
  map.on('zoomend', zoomCls); zoomCls();
  map.on('zoomend', layoutPills);
  new MutationObserver(layoutPills).observe(map.getContainer(), { attributes: true, attributeFilter: ['class'] }); // subway labels switch on/off through a class here
  map.on('movestart', () => { if (!fitting) userMoved = true; });
  // Remember the view for a sync reload. A hidden map reports a meaningless centre, so only save while it's showing.
  map.on('moveend', () => { if (prefs.view !== 'map' || !map.getSize().x) return; try { const c = map.getCenter(); sessionStorage.setItem(storageKey('mapview'), JSON.stringify([c.lat, c.lng, map.getZoom()])); } catch { /* private mode */ } });
  map.attributionControl.setPrefix(false); // just the required map credits: one line instead of two on a phone
}
/* Keep a popup inside the map: show it below the pin when it would run off the top, slide it sideways when it would run off an edge
   (the tip keeps pointing at the pin). A click or side-list open may also pan the map for a popup taller than the room; hover never moves the map. */
let hoverOpen = false;
function placePopup(pop, pan) {
  const el = pop.getElement(), src = pop._source;
  if (!el || !src || !map) return;
  const wrap = $('.leaflet-popup-content-wrapper', el), pin = src.getElement();
  if (!wrap || !pin) return;
  const PAD = 8, TIP = 20, base = pop._base ||= L.point(pop.options.offset);
  const mapEl = map.getContainer(), c = mapEl.getBoundingClientRect();
  const content = $('.leaflet-popup-content', wrap);
  const phoneCard = phoneMQ.matches && !!$('.pop', content);
  let topEdge = c.top, bottomEdge = c.bottom;
  if (phoneMQ.matches) {
    const controls = $$('.leaflet-top .leaflet-control', mapEl);
    topEdge = Math.max(topEdge, ...controls.map((control) => control.getBoundingClientRect().bottom));
    bottomEdge = Math.min(bottomEdge, sheetTop());
  }
  if (phoneCard) {
    const chrome = wrap.offsetHeight - content.offsetHeight;
    el.style.setProperty('--popup-scroll-height', Math.max(0, bottomEdge - topEdge - 2 * PAD - chrome - 1) + 'px');
  } else el.style.removeProperty('--popup-scroll-height');
  const set = (x, y) => { pop.options.offset = base.add([x, y]); pop._updatePosition(); }; // not update(): that would rebuild the content and lose the carousel wiring
  set(0, 0);
  let r = wrap.getBoundingClientRect();
  const pr = pin.getBoundingClientRect();
  const overTop = r.top - TIP - topEdge < PAD; // the tip is part of the popup's height on whichever side it sits
  const roomAbove = pr.top - topEdge - PAD, roomBelow = bottomEdge - pr.bottom - PAD;
  const below = overTop && roomBelow > roomAbove;
  const oy = below ? pr.bottom + TIP - r.top : 0;
  let ox = 0;
  if (r.left - c.left < PAD) ox = PAD - (r.left - c.left); else if (r.right > c.right - PAD) ox = c.right - PAD - r.right;
  set(ox, oy);
  // Neither side has room: a click pans the map (below); a hover must not move the map, so slide the popup over the pin instead.
  let slid = false;
  if (phoneCard) {
    const q = wrap.getBoundingClientRect();
    const dy = Math.max(topEdge + PAD, Math.min(q.top, bottomEdge - PAD - q.height)) - q.top;
    if (dy) set(ox, oy + dy);
    slid = Math.abs(dy) > 1 || (below ? q.top - TIP < topEdge : q.bottom + TIP > bottomEdge);
  } else if (!pan && pop._hover) {
    const q = wrap.getBoundingClientRect(), top = q.top - (below ? TIP : 0) - topEdge, bot = q.bottom + (below ? 0 : TIP) - bottomEdge;
    const dy = top < PAD ? PAD - top : bot > -PAD ? -PAD - bot : 0;
    if (dy) { set(ox, oy + dy); slid = true; }
  }
  const half = wrap.offsetWidth / 2, tipx = -ox;
  el.classList.toggle('below', below);
  el.classList.toggle('notip', slid || Math.abs(tipx) > half - TIP);
  el.style.setProperty('--tipx', tipx + 'px');
  pop._ph = wrap.offsetHeight; pop._pw = wrap.offsetWidth;
  if (!pan || phoneCard) return;
  r = wrap.getBoundingClientRect();
  const top = r.top - (below ? TIP : 0), bottom = r.bottom + (below ? 0 : TIP);
  if (top - topEdge < PAD) map.panBy([0, top - topEdge - PAD]); else if (bottom > bottomEdge - PAD) map.panBy([0, bottom - bottomEdge + PAD]);
}
/* ---------- Nearest subway station (the map overlay itself lives in subway.js, which sets window.subwayData) ---------- */
const bullet = (r, colors) => {
  const c = colors[r] || '#6e6e73', n = parseInt(c.slice(1), 16), lum = 0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255);
  return `<i class="rb" style="--c:${c};--t:${lum > 150 ? '#000' : '#fff'}">${esc(r)}</i>`;
};
// Nearest station to a listing (straight-line, so approximate), filled into the popup's .near line.
function fillNear(pop, l) {
  const el = $('.near', pop), p = l && posOf(l);
  if (!el) return;
  const sub = window.subwayData;
  if (!sub?.stations?.length || !p) { el.innerHTML = ''; return; }
  const colors = {};
  (sub.lines || []).forEach((ln) => String(ln.routes || '').split(/\s+/).filter(Boolean).forEach((r) => { colors[r] ||= ln.color; }));
  let best = null;
  for (const st of sub.stations) {
    const dx = (st.lng - p[1]) * Math.cos(p[0] * Math.PI / 180), dy = st.lat - p[0], d = Math.hypot(dx, dy) * 69.09; // degrees -> miles
    if (!best || d < best.d) best = { d, st };
  }
  el.innerHTML = best ? `<span title="Straight-line distance, approximate">Nearest: ${esc(best.st.name)} ${(best.st.routes || []).map((r) => bullet(r, colors)).join('')} \u00b7 \u2248${best.d.toFixed(2)} mi</span>` : '';
}
function selectMini(id) {
  selected = id;
  $$('#maplist .mini').forEach((m) => m.classList.toggle('sel', m.dataset.id === id));
}
function previewPopup(marker) {
  if (!marker || marker.isPopupOpen()) return;
  hoverOpen = true;
  try { marker.openPopup(); } finally { hoverOpen = false; }
}
function openListingPopup(marker) {
  if (!marker.isPopupOpen()) marker.openPopup();
  else {
    marker.getPopup()._hover = false;
    placePopup(marker.getPopup(), true);
  }
}
function addMarker(l) {
  const p = posOf(l);
  if (!p || markers.has(l.id)) return false;
  layoutPills();
  const m = L.marker(p, { icon: pinIcon(l), title: l.address, riseOnHover: true }).bindPopup(popupHtml(l), { maxWidth: 240, autoPan: false }); // placePopup keeps it in view
  // Hover opens the popup (mouse only); it stays open so you can move into it, and closes when another opens or you click the map.
  // No auto-pan on hover, or the map would slide under the cursor onto other pins.
  m.on('mouseover', () => {
    if (matchMedia('(hover: hover)').matches) previewPopup(m);
  });
  // Leaflet's own marker click toggles the popup, so a click right after a hover would close it. A click only ever opens or keeps it open;
  // it closes via the popup's ×, Esc, a map click, or another pin.
  m.off('click', m._openPopup);
  m.on('click', () => openListingPopup(m));
  m.addTo(markerLayer);
  markers.set(l.id, m);
  return true;
}
function renderMini() {
  noteNew();
  const list = $('#maplist');
  const shown = sortItems(shownOnMap());
  const all = srcSet().length;
  $('#map-count').textContent = shown.length === all ? all : `${shown.length} of ${all}`;
  const empty = $('#map-empty');
  empty.hidden = shown.length > 0 || loading;
  empty.innerHTML = all || rmOn() ? emptyText(true) : prefs.filters.src.length && !srcOn('mine') && listings.length ? 'Nothing to show yet. The daily scan adds finds at 4pm.' : emptyText(false);
  flip(list, () => {
    const want = shown.map(miniEl);
    $$(':scope > *', list).forEach((c) => { if (!want.includes(c)) c.remove(); });
    want.forEach((e) => list.appendChild(e));
  });
  selectMini(selected);
  paintNew();
}
// After an edit: refresh just this listing's marker (pin colour, popup, position) without closing an open popup.
function updateMarker(l, chipOnly) {
  if (!map) return;
  layoutPills();
  const m = markers.get(l.id), p = posOf(l);
  if (m && p) {
    m.setLatLng(p);
    const pin = $('.pin', m.getElement() || document.createElement('i'));
    if (pin) {
      if (isMine(l)) { pin.style.setProperty('--c', priColor(l.pri)); pin.classList.toggle('blk', !l.pri); } // a bot find keeps its purple diamond
      const pill = $('.pinpill', m.getElement()), t = document.createElement('template'); t.innerHTML = pillHtml(l);
      if (pill && pill.innerHTML !== t.content.firstElementChild.innerHTML) pill.replaceWith(t.content.firstElementChild); // a size/yard edit recolours its icon
      const pp = $('.pricepill', m.getElement()); if (pp && pp.textContent !== kPrice(l)) pp.textContent = kPrice(l); // a rent edit
      const x = $('.pinx', m.getElement()); if (!isOff(l)) x?.remove(); else if (!x) pin.insertAdjacentHTML('afterend', PINX);
    } else m.setIcon(pinIcon(l));
    const html = popupHtml(l), pop = m.isPopupOpen() && $('.pop', m.getPopup().getElement());
    if (!pop) { m.setPopupContent(html); return; }
    // Open popup: never rebuild it (that would reset the photo carousel). Patch the text parts in place, keep the photo node.
    m.getPopup()._content = html; // so the next open matches
    if (chipOnly) patchEl(pop, l);
    else {
      const t = document.createElement('template'); t.innerHTML = html;
      [...pop.children].slice(1).forEach((c) => c.remove());
      pop.append(...[...t.content.firstElementChild.children].slice(1));
      fillNear(pop, l);
    }
    return;
  }
  if (m) { markerLayer.removeLayer(m); markers.delete(l.id); }
  if (p) addMarker(l); else if (prefs.view === 'map') geocodeMissing();
}
/* ---------- New since you last looked (Bot filtered / Bot all) ----------
   seen (synced to every device): { zpid: 1 } for each bot find that was on a Bot tab you had open. A find missing from it is new
   for this whole visit: a gold ring on its pin, a New tag in the map's list, a count on its tab, and the New only button. A reload
   or a later visit starts fresh. Worked out only once the first sync pull is in, so finds looked at on your phone don't show as new
   on the computer; kept across the reloads sync itself does (another device's edit) in sessionStorage. */
let seen = store.get('seen', {}), newIds = null, syncOk = false; // newIds: this visit's new finds (null until worked out)
try { if (syncReloaded) { const v = JSON.parse(sessionStorage.getItem(storageKey('newIds'))); if (Array.isArray(v)) newIds = new Set(v); } } catch { /* private mode */ }
const justAdded = new Set(); // listings you added with + Add listing this visit: the same gold New marks, until a reload
const isNew = (l) => !!l && (justAdded.has(l.id) || (!!newIds?.has(l.id) && !isMine(l)));
function noteNew() {
  if (!syncOk || loading) return;
  const finds = [...bots, ...alls];
  if (!finds.length) return;
  let changed = false;
  // First run (nothing looked at yet on any device): only the latest scan's finds count as new.
  if (!Object.keys(seen).length) {
    const last = finds.reduce((m, l) => (l.added > m ? l.added : m), '');
    finds.forEach((l) => { if (!last || l.added !== last) { seen[l.id] = 1; changed = true; } });
  }
  newIds ||= new Set();
  finds.forEach((l) => { if (seen[l.id] !== 1) newIds.add(l.id); });
  // Looking: the open Bot tab's finds are seen from now on (they stay marked new until the next visit).
  if (prefs.view === 'map' && !rmOn()) srcSet().filter((l) => !isMine(l)).forEach((l) => { if (seen[l.id] !== 1) { seen[l.id] = 1; changed = true; } });
  if (changed) store.set('seen', seen);
  try { sessionStorage.setItem(storageKey('newIds'), JSON.stringify([...newIds])); } catch { /* private mode */ }
}
// Marks on what's already drawn (no rebuild): pins, the map's list, the tab counts, the New only button.
function paintNew() {
  markers.forEach((m, id) => { const p = $('.pin', m.getElement() || document.createElement('i')), l = anyById(id); if (p && l && (!isMine(l) || justAdded.has(id))) p.classList.toggle('nw', isNew(l)); });
  rowCache.forEach((e, id) => e.classList.toggle('nw', justAdded.has(id)));
  miniCache.forEach((e, id) => e.classList.toggle('nw', isNew(anyById(id))));
  const nBot = bots.filter(isNew).length, nAll = nBot + alls.filter((l) => !l.agent && isNew(l)).length, nBy = (k) => alls.filter((l) => l.agent === k && isNew(l)).length;
  const nOf = { bot: nBot, all: nAll - nBot, manny: nBy('manny'), mike: nBy('mike') };
  $$('.filters .chip-btn[data-f="src"] .nb').forEach((b) => { const n = nOf[b.parentElement.dataset.v] || 0; if (n) b.textContent = n > 99 ? '99+' : n; b.classList.toggle('on', n > 0); });
  const nb = $('.newonly'), here = srcSet().filter((l) => !isMine(l) && isNew(l)).length;
  if (nb) nb.classList.toggle('show', !rmOn() && (here > 0 || !!prefs.filters.nw.length));
}
function toggleNewOnly() {
  prefs.filters.nw = prefs.filters.nw.length ? [] : ['on'];
  store.set('filters', prefs.filters);
  syncFilters(); renderList(); renderMini(); syncMarkers();
}
Promise.resolve(window.syncReady ?? true).then((ok) => { if (!ok) return; seen = store.get('seen', {}); syncOk = true; renderMini(); });
let mapStale = true; // listings changed while the map was hidden: rebuild pins when it's next shown
function renderMap(noFit) {
  renderMini();
  if (!map || prefs.view !== 'map') { mapStale = true; return; }
  mapStale = false;
  markerLayer.clearLayers(); markers.clear();
  shownOnMap().forEach(addMarker);
  if (!noFit) fitMap();
  geocodeMissing();
}
// Filters changed, or an edit moved a listing in or out of them: add and take away only the pins that differ (no rebuild, no re-zoom).
function syncMarkers() {
  if (!map || prefs.view !== 'map') return;
  layoutPills();
  const want = new Map(shownOnMap().map((l) => [l.id, l]));
  [...markers].forEach(([id, m]) => { if (!want.has(id)) { markerLayer.removeLayer(m); markers.delete(id); } });
  want.forEach((l) => addMarker(l));
  geocodeMissing(); // a filter change or an address edited on the List tab can reveal listings whose address was never looked up
}
function fitMap() {
  if (keepView) return; // restored after a sync reload: the fresh data arriving a moment later must not zoom back out
  if (!fitted) { // sync just reloaded the page for another device's edit: put the map back where you had it, don't zoom out to everything
    let v = null;
    try { if (syncReloaded) v = JSON.parse(sessionStorage.getItem(storageKey('mapview'))); } catch { /* private mode */ }
    if (Array.isArray(v) && v.every(Number.isFinite)) { map.invalidateSize(); keepView = v; holdView(); fitted = true; return; }
  }
  if (fitted && !shownOnMap().length) return;
  const pts = [PARK, ...shownOnMap().map(posOf).filter(Boolean)];
  map.invalidateSize();
  // On a phone the sheet covers the bottom of the map: fit the pins into the part you can see (at most 60% covered, so a full sheet doesn't zoom to nothing).
  const box = map.getContainer().getBoundingClientRect(), cover = Math.max(0, Math.min(box.bottom - sheetTop(), box.height * 0.6));
  fitting = true; map.once('moveend', () => { fitting = false; });
  map.fitBounds(L.latLngBounds(pts), { paddingTopLeft: [40, 40], paddingBottomRight: [40, 40 + cover], maxZoom: 16, animate: fitted });
  fitted = true; userMoved = false;
}
const mapList = $('#maplist');
let miniHoverTimer, cancelMiniClick;
mapList.addEventListener('pointerover', (e) => {
  const row = e.target.closest('.mini');
  if (e.pointerType !== 'mouse' || phoneMQ.matches || !row || row.contains(e.relatedTarget)) return;
  clearTimeout(miniHoverTimer);
  miniHoverTimer = setTimeout(() => {
    if (!row.isConnected || prefs.view !== 'map' || phoneMQ.matches) return;
    const marker = markers.get(row.dataset.id);
    if (!marker) return;
    cancelMiniClick?.();
    previewPopup(marker);
  }, 180);
});
mapList.addEventListener('pointerout', (e) => {
  const row = e.target.closest('.mini');
  if (e.pointerType === 'mouse' && row && !row.contains(e.relatedTarget)) clearTimeout(miniHoverTimer);
});
mapList.addEventListener('click', (e) => { const b = e.target.closest('.mini'); if (b) flyToListing(b.dataset.id); });
function flyToListing(id) {
  const m = markers.get(id);
  if (!m) return false;
  clearTimeout(miniHoverTimer);
  cancelMiniClick?.();
  if (phoneMQ.matches) sheetGo('peek');
  map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 16), { duration: 0.8 });
  // Open once the fly-to settles, so Leaflet can pan the whole popup into view (opening mid-flight left its top cut off).
  const open = () => {
    cancelMiniClick();
    if (markers.get(id) === m && prefs.view === 'map') openListingPopup(m);
  };
  const timer = setTimeout(open, 1000);
  cancelMiniClick = () => {
    clearTimeout(timer); map.off('moveend', open);
    cancelMiniClick = null;
  };
  map.once('moveend', open);
  selectMini(id);
  return true;
}

/* Geocode listings the build-time file doesn't know about (max 1 request/second, cached) */
let geoBusy = false;
async function geocodeMissing() {
  if (geoBusy) return;
  geoBusy = true;
  try {
    for (;;) {
      const l = shownOnMap().find((x) => !posOf(x) && !(x.address in geoCache) && x.address !== '(no address)');
      if (!l) break;
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(l.address)}`, { headers: { Accept: 'application/json' } });
        const j = await r.json();
        geoCache[l.address] = j[0] ? { lat: +j[0].lat, lng: +j[0].lon } : null;
        store.set('geo', geoCache); refresh(l); // its miles to the park come from where it is
        if (map && addMarker(l) && !userMoved) fitMap(); // once you've moved the map yourself, a late-found pin doesn't yank it back
      } catch { break; }
      await new Promise((r) => setTimeout(r, 1100));
    }
  } finally { geoBusy = false; }
}

/* ---------- Map bottom sheet (phones: the Listings panel) ----------
   Three resting heights: peek (header only), half, full. Drag the grab bar / header: it follows the finger 1:1, rubber-bands past the ends,
   and on release a spring carries the finger's velocity to the snap nearest where a flick would have landed. Tap the header or chevron to
   toggle with an ease-out tween. The snap is saved (collapsed.maplist = peek, 'sheet' = half or full). */
const sheet = $('.maplist');
let snap = 'peek', sheetY = 0, sheetPts = null, sheetAnim = 0, sheetDrag = null;
const setY = (y) => { sheetY = y; sheet.style.transform = `translateY(${y}px)`; };
function sheetLayout() {
  const H = sheet.offsetHeight, head = $('.section-head', sheet);
  if (!H || !phoneMQ.matches) return false;
  const safe = parseFloat(getComputedStyle(sheet).paddingBottom) || 0, peek = head.offsetTop + head.offsetHeight + 8 + safe;
  const mapH = sheet.parentElement.clientHeight;
  sheetPts = { full: 0, half: Math.max(0, H - Math.max(peek + 140, mapH * 0.5)), peek: H - peek };
  return true;
}
const rubber = (o, dim) => (o * dim * 0.55) / (dim + 0.55 * Math.abs(o)); // progressive resistance past either end
function sheetMove(to, v = 0, spring = false) {
  cancelAnimationFrame(sheetAnim);
  const from = sheetY, t0 = performance.now();
  const done = () => { setY(to); sheet.style.setProperty('--hid', to + 'px'); };
  if (Math.abs(from - to) < 0.5) return done();
  if (!spring) { // tap: ease-out tween
    const tick = (now) => { const p = Math.min(1, (now - t0) / 320); setY(from + (to - from) * (1 - (1 - p) ** 4)); p < 1 ? (sheetAnim = requestAnimationFrame(tick)) : done(); };
    return void (sheetAnim = requestAnimationFrame(tick));
  }
  // flick: critically-ish damped spring (response .4s, damping .85) starting at the release velocity
  const w = (2 * Math.PI) / 0.4, k = w * w, c = 2 * 0.85 * w;
  let x = from, vel = v, last = t0;
  const tick = (now) => {
    let dt = Math.min(0.05, (now - last) / 1000); last = now;
    for (; dt > 0; dt -= 1 / 240) { const h = Math.min(dt, 1 / 240); vel += (-k * (x - to) - c * vel) * h; x += vel * h; }
    setY(x);
    Math.abs(x - to) < 0.4 && Math.abs(vel) < 8 ? done() : (sheetAnim = requestAnimationFrame(tick));
  };
  sheetAnim = requestAnimationFrame(tick);
}
function sheetGo(next, opts = {}) {
  snap = next;
  document.body.classList.toggle('sheet-full', next === 'full'); // phone: undo / redo step aside so they don't cover the sheet's Filters button
  collapsed.maplist = next === 'peek'; store.set('collapsed', collapsed);
  if (next !== 'peek') store.set('sheet', next);
  $('[data-collapse="maplist"]').setAttribute('aria-expanded', String(next !== 'peek'));
  if (next !== 'peek' && map) map.closePopup(); // the sheet would cover it
  if (!sheetLayout()) return;
  if (opts.instant) { cancelAnimationFrame(sheetAnim); setY(sheetPts[next]); sheet.style.setProperty('--hid', sheetPts[next] + 'px'); }
  else sheetMove(sheetPts[next], opts.v, opts.spring);
}
const sheetOpenSnap = () => (store.get('sheet', 'half') === 'full' ? 'full' : 'half');
function sheetToggle() { sheetGo(snap === 'peek' ? sheetOpenSnap() : 'peek'); }
// Where the sheet's top edge will be once it settles (it may still be sliding there).
const sheetTop = () => { if (!phoneMQ.matches || sheet.closest('[hidden]')) return Infinity; const top = sheet.getBoundingClientRect().top; return sheetPts ? top - sheetY + sheetPts[snap] : top; };
function sheetInit() {
  snap = sheetNew && !store.get('sheet', null) || collapsed.maplist ? 'peek' : sheetOpenSnap();
  if (phoneMQ.matches) sheetGo(snap, { instant: true });
}
sheet.addEventListener('pointerdown', (e) => {
  if (!phoneMQ.matches || e.button || e.target.closest('button') || !e.target.closest('.grab, .section-head') || !sheetLayout()) return;
  cancelAnimationFrame(sheetAnim); // grab it mid-flight: continue from where it is on screen
  sheetDrag = { y0: e.clientY, s0: sheetY, hist: [[e.timeStamp, e.clientY]], moved: false };
  sheet.setPointerCapture(e.pointerId);
});
sheet.addEventListener('pointermove', (e) => {
  const d = sheetDrag;
  if (!d) return;
  const dy = e.clientY - d.y0;
  if (!d.moved && Math.abs(dy) < 6) return; // hysteresis before it counts as a drag
  d.moved = true;
  d.hist.push([e.timeStamp, e.clientY]); if (d.hist.length > 6) d.hist.shift();
  const y = d.s0 + dy, lo = sheetPts.full, hi = sheetPts.peek;
  setY(y < lo ? lo - rubber(lo - y, 300) : y > hi ? hi + rubber(y - hi, 300) : y);
});
const sheetEnd = (e) => {
  const d = sheetDrag;
  if (!d) return;
  sheetDrag = null;
  if (!d.moved) return e.type === 'pointerup' ? sheetToggle() : undefined;
  const a = d.hist[0], b = d.hist[d.hist.length - 1], v = b[0] > a[0] ? ((b[1] - a[1]) / (b[0] - a[0])) * 1000 : 0;
  const proj = sheetY + v * 0.099; // where a flick would coast to (UIScrollView-style, decel .99)
  const best = Object.entries(sheetPts).sort((p, q) => Math.abs(p[1] - proj) - Math.abs(q[1] - proj))[0][0];
  sheetGo(best, { v, spring: true });
};
sheet.addEventListener('pointerup', sheetEnd);
sheet.addEventListener('pointercancel', sheetEnd);
phoneMQ.addEventListener('change', () => {
  if (phoneMQ.matches) sheetGo(snap, { instant: true });
  else { cancelAnimationFrame(sheetAnim); sheet.style.transform = ''; sheet.style.removeProperty('--hid'); setCollapsed('maplist', !!collapsed.maplist, false); }
});
new ResizeObserver(() => { if (phoneMQ.matches && !sheetDrag && sheetLayout()) { cancelAnimationFrame(sheetAnim); setY(sheetPts[snap]); sheet.style.setProperty('--hid', sheetPts[snap] + 'px'); } }).observe(sheet.parentElement);

/* ---------- View switching ---------- */
let viewTurn = 0;
/* 14 Harrison 3D: its code (and three.js) loads the first time the tab opens. Objects are saved in edits.h3d, one JSON string each, so they sync and undo like listing edits. */
let h3d = null, h3dP = null;
function openH3d() {
  if (h3d) { h3d.show(); return; }
  const el = $('#view-h3d');
  el.innerHTML ||= '<p class="empty">Loading 3D…</p>';
  h3dP ||= import('./harrison3d.js').then((m) => {
    h3d = m.mount(el, {
      viewOnly: VIEW_ONLY, store, scaled: (s) => side.scaled('h3d', s), same: (s) => side.same('h3d', s), viewed: (q) => viewStep('h3d', q), room: (k) => { alongside = side.go('h3d', k); }, lamps: (on) => side.lamps('h3d', on), area: areaText(areaOf(2105345224)), undo: () => undo(true), toast: (msg, un) => toast(msg, un),
      get: () => edits.h3d || {},
      save: (patch) => { if (VIEW_ONLY) return; edits.h3d = { ...edits.h3d, ...patch }; store.set('edits', edits); },
      plans: () => edits.h3dplans || {},
      savePlan: (id, v) => { if (VIEW_ONLY) return; edits.h3dplans = { ...edits.h3dplans, [id]: v }; store.set('edits', edits); },
    });
    window.__h3d = h3d.debug; placeNames();
    mounted('h3d', h3d);
  }).catch((e) => { console.error(e); h3dP = null; el.innerHTML = '<p class="empty">The 3D view couldn\u2019t load. Check your connection, then open this tab again.</p>'; });
}
/* The other apartments in the 14 Harrison editor, one tab each: its tab name -> what it is called and the file that says what the apartment is. Its furniture is saved in edits.<tab> and its versions in edits.<tab>plans; on this device its settings are kept apart too. */
const PLACES = {
  starr: { t: '22 Starr 3D', zpid: 2079440126, load: () => import('./starr-place.js').then((m) => [m.STARR, m.read]) },
  menahan: { t: '250 Menahan 3D', zpid: 467149310, load: () => import('./menahan-place.js').then((m) => [m.MENAHAN]), first: { tall: true, around: true } },
  stockholm: { t: '253 Stockholm 3D', zpid: 467292612, load: () => import('./stockholm-place.js').then((m) => [m.STOCKHOLM]), first: { tall: true, around: true } },
}; // first: the switches that are on until you change them
const vidDlg = $('#vid-dlg'), vidEl = $('#vid-play');
let vidClosing = false;
function openVideo(z) {
  const v = VIDEOS[z], l = [listings, bots, alls, removed].flat().find((x) => String(x.zpid) === String(z)); if (!v || vidDlg.open) return;
  $('#vid-title').textContent = l ? l.address.split(',')[0] : 'Walkthrough video';
  vidDlg.style.setProperty('--ar', v.ar);
  if (vidEl.getAttribute('src') !== v.src) { vidEl.poster = v.pic; vidEl.src = v.src; } // the same video again: where you left it
  vidDlg.showModal(); vidEl.play().catch(() => {});
}
function closeVideo() {
  if (!vidDlg.open || vidClosing) return;
  vidClosing = true; vidEl.pause(); vidDlg.classList.add('closing');
  const done = (e) => { if (e.target !== vidDlg) return; vidDlg.removeEventListener('animationend', done); vidDlg.close(); vidDlg.classList.remove('closing'); vidClosing = false; };
  vidDlg.addEventListener('animationend', done);
}
vidDlg.addEventListener('cancel', (e) => { e.preventDefault(); closeVideo(); });
vidDlg.addEventListener('click', (e) => { if (e.target === vidDlg) closeVideo(); });
vidDlg.addEventListener('keydown', (e) => e.stopPropagation()); // the 3D's own keys stay out of it
$('#vid-close').addEventListener('click', closeVideo);
document.addEventListener('click', (e) => { const b = e.target.closest('[data-video]'); if (b) openVideo(b.dataset.video); });
/* The apartment's full address beside its square feet in each 3D tab. Clicking it opens the listing's card there (not on the view-only link, which is for looking around). */
function placeNames() {
  for (const [v, z] of [['h3d', 2105345224], ...Object.entries(PLACES).map(([k, p]) => [k, p.zpid])]) {
    const b = $(`#view-${v} .h3-addr`), vid = $(`#view-${v} .h3-vid`); if (!b) continue;
    if (vid) { vid.hidden = !VIDEOS[z]; vid.dataset.video = z; }
    const l = [listings, bots, alls, removed].flat().find((x) => String(x.zpid) === String(z));
    b.hidden = !l; if (!l) continue;
    const [street, ...city] = l.address.split(/,\s*/), html = `<span>${esc(street)}</span>${city.length ? `<span>${esc(city.join(', '))}</span>` : ''}${chev('M9 5l7 7-7 7')}`;
    if (b.dataset.was !== html) { b.innerHTML = html; b.dataset.was = html; }
    b.dataset.card3d = l.id; b.disabled = VIEW_ONLY; b.setAttribute('aria-label', `${l.address}: open its card`);
  }
}
document.addEventListener('click', (e) => { const b = e.target.closest('[data-card3d]'); if (b) openInqCard(b.dataset.card3d); });
const placeOf = {}, placeP = {}, eachPlace = (f) => Object.values(placeOf).forEach(f);
function openEditor(id) {
  if (placeOf[id]) { placeOf[id].show(); return; }
  const el = $('#view-' + id), at = id + '-', plans = id + 'plans'; el.innerHTML ||= '<p class="empty">Loading 3D…</p>';
  placeP[id] ||= Promise.all([import('./harrison3d.js'), PLACES[id].load()]).then(([m, [apt, read = (v) => v]]) => {
    placeOf[id] = m.mount(el, {
      area: areaText(areaOf(PLACES[id].zpid)), scaled: (s) => side.scaled(id, s), same: (s) => side.same(id, s), viewed: (q) => viewStep(id, q), room: (k) => { alongside = side.go(id, k); }, lamps: (on) => side.lamps(id, on),
      viewOnly: VIEW_ONLY, store: { get: (k, d) => store.get(at + k, k === 'h3dview' && PLACES[id].first ? PLACES[id].first : d), set: (k, v) => store.set(at + k, v) }, undo: () => undo(true), toast: (msg, un) => toast(msg, un),
      get: () => read(edits[id] || {}), save: (patch) => { if (VIEW_ONLY) return; edits[id] = { ...edits[id], ...patch }; store.set('edits', edits); },
      plans: () => edits[plans] || {}, savePlan: (k, v) => { if (VIEW_ONLY) return; edits[plans] = { ...edits[plans], [k]: v }; store.set('edits', edits); },
    }, apt);
    window['__' + id] = placeOf[id].debug; placeNames(); mounted(id, placeOf[id]);
  }).catch((e) => { console.error(e); delete placeP[id]; el.innerHTML = '<p class="empty">The 3D view couldn\u2019t load. Check your connection, then open this tab again.</p>'; });
}
/* 14H Buy: what to buy for 14 Harrison, read from the 3D model, and the listings found for it. Saved in edits.buy (see buy.js). */
let buy = null, buyP = null;
function openBuy() {
  if (buy) { buy.refresh(); return; }
  const el = $('#view-buy'); el.innerHTML ||= '<p class="empty">Loading…</p>';
  buyP ||= import('./buy.js').then((m) => {
    buy = m.mount(el, { store, toast: (msg, un) => toast(msg, un), undo: () => undo(), shut: (k) => collapsed[k], items: () => edits.h3d || {}, get: () => edits.buy || {}, tryIn: (o, l) => { showView('h3d'); openH3d(); h3dP?.then(() => h3d?.tryOn(o, l)); },
      save: (patch) => { if (VIEW_ONLY) return; edits.buy = { ...edits.buy, ...patch }; store.set('edits', edits); } });
  }).catch((e) => { console.error(e); buyP = null; el.innerHTML = '<p class="empty">This tab couldn\u2019t load. Check your connection, then open it again.</p>'; });
}
/* WIFI: internet plans for 14 Harrison compared. The pick and added plans are saved in edits.wifi (see wifi.js). */
let wifi = null, wifiP = null;
function openWifi() {
  if (wifi) { wifi.refresh(); return; }
  const el = $('#view-wifi'); el.innerHTML ||= '<p class="empty">Loading…</p>';
  wifiP ||= import('./wifi.js').then((m) => {
    wifi = m.mount(el, { store, toast: (msg, un) => toast(msg, un), undo: () => undo(), shut: (k) => collapsed[k], get: () => edits.wifi || {},
      save: (patch) => { if (VIEW_ONLY) return; edits.wifi = { ...edits.wifi, ...patch }; store.set('edits', edits); } });
  }).catch((e) => { console.error(e); wifiP = null; el.innerHTML = '<p class="empty">This tab couldn\u2019t load. Check your connection, then open it again.</p>'; });
}
/* Projector: projectors under $1,000 compared. Stars and added ones are saved in edits.projector (see projector.js). */
let projector = null, projectorP = null;
function openProjector() {
  if (projector) { projector.refresh(); return; }
  const el = $('#view-projector'); el.innerHTML ||= '<p class="empty">Loading…</p>';
  projectorP ||= import('./projector.js').then((m) => {
    projector = m.mount(el, { store, toast: (msg, un) => toast(msg, un), undo: () => undo(), shut: (k) => collapsed[k], get: () => edits.projector || {},
      save: (patch) => { if (VIEW_ONLY) return; edits.projector = { ...edits.projector, ...patch }; store.set('edits', edits); },
      fill: (patch) => { if (VIEW_ONLY) return; edits.projector = { ...edits.projector, ...patch }; quiet(() => store.set('edits', edits)); } }); // specs found for a row you added: part of adding it, not a step of its own to undo
  }).catch((e) => { console.error(e); projectorP = null; el.innerHTML = '<p class="empty">This tab couldn\u2019t load. Check your connection, then open it again.</p>'; });
}
const VIEW_ONLY = new URLSearchParams(location.search).has('view'); // /14-harrison-3d?view: a link to share, only the 3D tab and nothing to edit (sync.js saves nothing either)
if (VIEW_ONLY) document.body.classList.add('viewonly');
// Every tab has its own link (3D and Buy open the last one you used in them). A new tab goes here, in GROUPS, in its href in index.html, in TAB_PATHS in src/worker.js and in run_worker_first in wrangler.jsonc.
const PATHS = { map: '/map', list: '/list', inq: '/inquiries', h3d: '/14-harrison-3d', starr: '/22-starr-3d', menahan: '/250-menahan-3d', stockholm: '/253-stockholm-3d', buy: '/14h-buy', wifi: '/wifi', projector: '/projector' };
const GROUPS = { '3d': ['h3d', 'starr', 'menahan', 'stockholm'], shop: ['buy', 'wifi', 'projector'] }; // the tabs that hold others
const groupOf = (v) => Object.keys(GROUPS).find((g) => GROUPS[g].includes(v)), is3d = (v) => GROUPS['3d'].includes(v);
const lastIn = store.get('lastin', {}); // the one last used in each
// The 3D places side by side, left to right (split.js). This browser tab remembers its own on a reload.
const PANES = storageKey('panes'), panesOk = (l) => (Array.isArray(l) ? [...new Set(l.filter(is3d))].slice(0, 3) : []);
let panes = panesOk((() => { try { return JSON.parse(sessionStorage.getItem(PANES)); } catch { return null; } })() || (is3d(Object.keys(PATHS).find((v) => PATHS[v] === location.pathname)) ? null : store.get('panes', null)));
const shownPanes = () => { // what fits: one on a phone or the share link, always with the one in use
  const f = prefs.view; if (!is3d(f)) return []; const n = VIEW_ONLY ? 1 : most(), l = panes.includes(f) ? panes : [f]; if (l.length <= n) return l;
  const i = Math.max(0, Math.min(l.indexOf(f), l.length - n)); return l.slice(i, i + n);
};
const place3d = (id) => (id === 'h3d' ? h3d : placeOf[id]);
const mounted = (id, p) => { const l = shownPanes(); if (!l.includes(id)) { p.hide(); return; } p.split(l.length); p.focus(id === prefs.view); if (l.length > 1) { side.join(id); side.lead(true); } };
const keepPanes = () => { try { sessionStorage.setItem(PANES, JSON.stringify(panes)); } catch { /* private window */ } store.set('panes', panes); };
const side = splitView($('main'), $('.subs[data-g="3d"] nav'), { store, names: { h3d: '14 Harrison', starr: '22 Starr', menahan: '250 Menahan', stockholm: '253 Stockholm' }, open: shownPanes, focus: () => prefs.view, of: place3d, set: (l, f) => { panes = panesOk(l); showView(f); }, use: (id) => usePlace(id) });
function usePlace(id) { // clicking, scrolling or typing in one of the places side by side: the keyboard and the address go to it
  if (id === prefs.view || !shownPanes().includes(id)) return;
  history.replaceState(null, '', PATHS[id] + location.search); nowIn(id); for (const x of shownPanes()) place3d(x)?.focus(x === id); side.mark();
}
function nowIn(v) { // the names, the highlights and what is remembered
  document.title = v === 'h3d' ? '14 Harrison 3D' : PLACES[v]?.t || 'Apt.ai';
  prefs.view = v; store.set('view', v); const g = groupOf(v);
  if (g) { lastIn[g] = v; store.set('lastin', lastIn); }
  $$('.subs').forEach((s) => { const on = s.dataset.g === g; if (on && s.hidden) { s.hidden = false; s.animate([{ opacity: 0, transform: 'translateY(-6px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE }); } else if (!on) s.hidden = true; });
  for (const k of Object.keys(GROUPS)) { const a = $(`#tabs [data-v="${k}"]`); if (GROUPS[k].includes(lastIn[k])) a.setAttribute('href', PATHS[lastIn[k]]); }
  setSeg($('#tabs'), 'v', g || v); if (g) setSeg($(`.subs[data-g="${g}"] nav`), 'v', v); placeTab();
}
const viewAt = () => Object.keys(PATHS).find((v) => PATHS[v] === location.pathname);
function showView(v, first = false, fromBack = false) {
  const path = PATHS[v] || '/'; // in the phone preview the address is swapped, not added, so Back isn't filled with its taps
  if (!fromBack && location.pathname !== path) history[first || inMobilePreview ? 'replaceState' : 'pushState'](null, '', path + location.search);
  if (is3d(v) && !panes.includes(v)) panes = panes.length > 1 && shownPanes().length > 1 ? panes.map((x) => (x === prefs.view ? v : x)) : [v]; // side by side, a place you pick takes the spot of the one in use
  if (is3d(v)) keepPanes();
  side.note();
  if (v !== 'inq') inqPeek = null;
  nowIn(v); const want = is3d(v) ? shownPanes() : [v];
  for (const id of GROUPS['3d']) if (!want.includes(id)) place3d(id)?.hide();
  { const t = $('#tabs'), b = $('a.on', t); if (b) t.scrollTo({ left: b.offsetLeft - (t.clientWidth - b.offsetWidth) / 2, behavior: first ? 'auto' : 'smooth' }); } // on a phone the tabs scroll sideways: keep the open one in sight
  const next = $('#view-' + v), gone = $$('main > .view').filter((s) => !s.hidden && !want.includes(s.id.slice(5))), turn = ++viewTurn;
  const enter = () => {
    document.body.classList.toggle('mapmode', v === 'map'); document.body.classList.toggle('inqmode', v === 'inq'); document.body.classList.toggle('h3dmode', is3d(v)); document.body.classList.toggle('buymode', v === 'buy' || v === 'wifi' || v === 'projector');
    for (const id of want) $('#view-' + id).hidden = false;
    side.lay(first);
    // Map work first, then the fade, so the fade never starts on a busy frame. Pins are rebuilt only if something changed while the map was hidden
    // (rebuilding all of them on every switch made them pop in again and re-zoomed the map).
    if (v === 'board') renderBoard();
    if (v === 'inq') renderInq();
    if (is3d(v)) for (const id of want) { if (id === 'h3d') openH3d(); else openEditor(id); place3d(id)?.focus(id === v); }
    if (v === 'buy') openBuy();
    if (v === 'wifi') openWifi();
    if (v === 'projector') openProjector();
    if (v === 'map') { const fresh = !map; ensureMap(); sheetInit(); if (fresh || mapStale) renderMap(); else { renderMini(); syncMarkers(); } layoutPills(); setTimeout(() => map.invalidateSize(), 0); }
    if (!first && want.length === 1 && (gone.length === 1 || !is3d(v))) next.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE });
    histBtns(); // what can be undone differs between the 3D tabs and the rest
  };
  if (gone.length) {
    const fades = gone.map((s) => s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: EASE })); fades[0].onfinish = () => { if (turn !== viewTurn) return; gone.forEach((s) => { s.hidden = true; }); enter(); };
  } else enter();
}
/* ---------- Inquiries tab: every place you inquired about, with the replies under it ---------- */
const inqOpen = store.get('inqopen', {}); // replies whose long text is expanded
const INQ_IC = {
  email: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  text: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1 1 .4 1.9.7 2.8a2 2 0 0 1-.5 2.1L8.1 9.9a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.8.7a2 2 0 0 1 1.7 2z"/></svg>',
};
const inqDate = (s) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : new Date(s || NaN); }; // a bare date is local, not UTC
const inqWhen = (s, time) => { const d = inqDate(s); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString([], time ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' } : { month: 'short', day: 'numeric' }); };
function inqItems() {
  const items = [], used = new Set(), add = (it) => { used.add(it.k); items.push(it); };
  const have = new Set(); // addresses that are listings (an inquiry you marked No stays off the tab)
  for (const l of new Set([...listings, ...bots, ...alls, ...allsGone, ...removed])) { // yours, bot finds, Manny, removed ones
    const k = addrKey(l.address), q = inqOf(l);
    have.add(k);
    if (!used.has(k) && (q || replies.has(k))) add({ id: l.id, l, k, q: q || {}, reps: replies.get(k) || [] });
  }
  for (const q of inquired.values()) { const k = addrKey(q.address); if (!used.has(k) && !have.has(k)) add({ id: '~' + k, k, q, reps: replies.get(k) || [] }); } // no listing on the site
  for (const [k, reps] of replies) if (!used.has(k) && !have.has(k)) add({ id: '~' + k, k, q: {}, reps });
  const t = (s) => inqDate(s).getTime() || 0;
  for (const it of items) { it.theirs = it.reps.filter((r) => !r.me); it.offer = offerEd[it.id] || it.reps.map((r) => r.offer).filter((o) => o && o > nowLocal()).sort()[0] || '';
    it.tour = tourOf(it.id); if (it.tour) it.offer = ''; it.stage = visited(it.id) ? 'visited' : it.tour ? 'tour' : it.theirs.length ? 'replied' : 'sent'; }
  // Tours less than an hour apart (a tour plus getting there) clash; a pending time is checked against the booked ones too.
  const at = (s) => new Date(s).getTime(), nameOf = (x) => (x.l?.address || x.q.address || x.reps[0]?.address || '').split(',')[0];
  const booked = items.filter((x) => x.stage === 'tour' && !isSold(x.id));
  for (const x of items) { const when = x.stage === 'tour' ? x.tour : x.offer; x.clash = when && !isSold(x.id) ? booked.filter((y) => y !== x && Math.abs(at(y.tour) - at(when)) < 36e5).map((y) => ({ name: nameOf(y), tour: y.tour })) : []; }
  // Each column has its own order. Tour set: soonest tour first. Visited: latest visit first. Replied: newest reply first. Sent: newest first.
  // Places you marked sold go last (Tour set keeps date order).
  const by = { tour: (x, y) => x.tour.localeCompare(y.tour), visited: (x, y) => y.tour.localeCompare(x.tour), replied: (x, y) => !!y.offer - !!x.offer || t(y.theirs[0].date) - t(x.theirs[0].date), sent: (x, y) => t(y.q.date) - t(x.q.date) };
  const si = { sent: 0, replied: 1, tour: 2, visited: 3 };
  return items.sort((x, y) => si[x.stage] - si[y.stage] || (x.stage !== 'tour' && isSold(x.id) - isSold(y.id)) || by[x.stage](x, y));
}
// Tour date and time (YYYY-MM-DDTHH:MM, your local time), set by you on the card; synced with your other edits.
// A place that isn't a listing on the site keeps it under its address key ("~<address>").
// It fills in by itself when a reply carries the agreed time (its "tour" field, set by whoever reads the messages); your own pick wins,
// and clearing a filled-in one stores "none" so it stays cleared.
const autoTour = (id) => { const l = anyById(id), k = l ? addrKey(l.address) : id.slice(1); const r = (replies.get(k) || []).find((x) => x.tour || x.cancel); return r?.tour || ''; }; // the newest message with a time or a call-off decides (a reschedule can be earlier)
const tourOf = (id) => { const e = edits[id]?.tour; return TOUR_RE.test(e || '') ? e : e === 'none' ? '' : autoTour(id); };
const nowLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const visited = (id) => { const t = tourOf(id); return !!t && t < nowLocal(); }; // the tour time has passed
function setTour(id, v) {
  delete offerEd[id]; // a pending time you changed is used up once a tour is set or cleared
  if (!v && autoTour(id)) v = 'none';
  const l = anyById(id);
  if (l) return saveEdits(l, { tour: v });
  edits[id] = { ...edits[id], tour: v };
  store.set('edits', edits);
  renderInq(true);
}
const INQ_COLS = [['sent', 'Sent'], ['replied', 'Replied'], ['tour', 'Tour set'], ['visited', 'Visited']];
const INQ_NONE = { tour: 'Pick a date and time on a card to put it here.', visited: 'A place moves here once its tour time has passed.' };
// iPhone/iPad: "Open email" opens the thread in the Gmail app (googlegmail://conversation with the thread id in decimal, the format
// Gmail 6.x accepts; the old googlegmail:///cv= link is dead), with a small "Web" link beside it as a fallback.
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
// Tour set: directions to the place. iPhone opens the Google Maps app (comgooglemaps://), with a small "Web" link as a fallback;
// elsewhere the web link (Android hands it to the app on its own).
const PIN = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
function gmapRow(addr) {
  const q = encodeURIComponent(addr), web = `https://www.google.com/maps/dir/?api=1&destination=${q}`;
  return `<div class="inq-gmap"><a class="inq-gm" href="${IOS ? `comgooglemaps://?daddr=${q}` : web}"${IOS ? '' : ' target="_blank" rel="noopener"'}>${PIN}Directions in Google Maps</a>${IOS ? `<a class="inq-gweb" href="${web}" target="_blank" rel="noopener">Web</a>` : ''}</div>`;
}
const gmailApp = (link) => { const t = IOS && link.match(/#all\/([0-9a-f]{8,20})$/); return t ? String(BigInt('0x' + t[1])) : ''; };
// The Gmail app needs the account too. It's asked once and kept only in this phone's browser (never sent to the site),
// so the public page never carries the address.
document.addEventListener('click', (e) => {
  const a = e.target.closest?.('a[data-gm]');
  if (!a) return;
  e.preventDefault();
  let acct = localStorage.getItem('gmailAccount') || '';
  if (!acct) {
    acct = (prompt('Your Gmail address, so the Gmail app opens the right account (saved on this phone only):') || '').trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(acct)) return;
    localStorage.setItem('gmailAccount', acct);
  }
  location.href = `googlegmail://conversation/?conversationID=thread-f:${a.dataset.gm}&account=${encodeURIComponent(acct)}`;
});
// One block per contact (an agent's email address, a phone number): their messages and yours together, newest on top.
// Reply opens your own mail or messages app addressed to them; nothing is sent from this site.
function inqThreads(k, reps) {
  if (!reps.length) return '';
  const groups = new Map();
  for (const r of reps) { const g = (r.contact.includes('@') ? r.contact.toLowerCase() : r.contact.replace(/\D/g, '').slice(-10)) || r.from || r.via; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); }
  return `<div class="inq-reps">${[...groups.values()].map((ms) => {
    const h = ms.find((m) => !m.me) || ms[0], link = ms.find((m) => m.link)?.link, mail = h.contact.includes('@'), num = h.contact.replace(/[^\d+]/g, '');
    const rk = k + '|' + (h.contact || h.from || h.via);
    return `<div class="inq-rep${inqOpen[rk] ? ' open' : ''}" data-rk="${esc(rk)}" data-n="${ms.length}"><div class="inq-rh"><button type="button" class="inq-more${inqOpen[rk] ? '' : ' hid'}" aria-expanded="${!!inqOpen[rk]}" aria-label="Show or hide the whole conversation" title="${ms.length > 1 ? ms.length + ' messages' : 'Show all'}">${CHEV}</button>${INQ_IC[h.via]}<b>${esc(h.from || 'Unknown sender')}</b>${h.contact ? `<a class="inq-ct" href="${mail ? 'mailto:' + esc(h.contact) : 'tel:' + esc(num)}">${esc(h.contact)}</a>` : `<span>${h.via === 'text' ? 'Text' : 'Email'}</span>`}`
      + `<span class="inq-acts">${link ? (gmailApp(link) ? `<a class="inq-open" href="#" data-gm="${gmailApp(link)}">Open email</a><a class="inq-open" href="${esc(link)}" target="_blank" rel="noopener">Web</a>` : `<a class="inq-open" href="${esc(link)}" target="_blank" rel="noopener">Open email</a>`) : ''}${h.contact ? `<a class="inq-open" href="${mail ? 'mailto:' + esc(h.contact) : 'sms:' + esc(num)}">Reply</a>` : ''}</span></div>`
      + ms.map((r) => `<div class="inq-msg${r.me ? ' me' : ''}"><time>${r.me ? 'You · ' : ''}${esc(inqWhen(r.date, true))}</time><div class="inq-tx">${esc(r.text)}</div></div>`).join('') + '</div>';
  }).join('')}</div>`;
}
// Cards you folded (1) or opened (0). With no choice saved, a card starts open, and on a phone it starts folded.
const inqFold = store.get('inqfold', {});
const isFolded = (id) => inqFold[id] === 1 || (inqFold[id] == null && (phoneMQ.matches || visited(id))); // Visited cards start folded everywhere
const CHEV = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';
// Questions to ask on a tour: the same list for every place, answered in a full-screen popup (#vq-dlg).
// Answers live in edits[id].vq by key (letters only, up to 12: the Worker checks); Misc notes is the card's own visit note (edits[id].vnote).
const VISIT_QS = [['movein', 'What is the move-in date?'], ['packages', 'How are Amazon packages handled?'], ['utilities', 'What do utilities cost, and are any included?'],
  ['hvac', 'What are the heat and AC like?'], ['fees', 'Are there any hidden fees?'], ['yardvolume', 'Yard: how loud can we be with the neighbors?'],
  ['yardfire', 'Yard: are a fireplace and grill allowed?'], ['yardshared', 'Shared yard: what is the dynamic with the neighbors?'],
  ['flooding', 'Basement: does it ever flood?'], ['other', 'Do you have any additional places?'], ['macro', 'Macro summary: your overall take on the place']];
// Questions from the earlier list: shown only where they already have an answer, so nothing written down is lost.
const OLD_QS = [['light', 'Natural light'], ['water', 'Water pressure and hot water'], ['noise', 'Noise'], ['cell', 'Cell signal'], ['heat', 'Heat type and utilities included'],
  ['storage', 'Closets and storage'], ['pests', 'Pests, leaks or damage'], ['yard', 'Yard'], ['basement', 'Basement'], ['wd', 'Washer and dryer'], ['laundry', 'Laundry'],
  ['dw', 'Dishwasher'], ['rooms', 'Bedrooms'], ['costs', 'Lease length, broker fee and move-in costs']]; // macro is in VISIT_QS again
const vqCount = (id) => `${VISIT_QS.filter(([k]) => edits[id]?.vq?.[k]?.trim()).length + (edits[id]?.vnote?.trim() ? 1 : 0)}/${VISIT_QS.length + 1}`;
const inqQs = (id) => `<button type="button" class="inq-qh" data-qs="${esc(id)}" aria-haspopup="dialog"><span>Visit questions</span><span class="badge">${vqCount(id)}</span>${CHEV}</button>`;
// "New": landlord messages that came in after you last tapped that card or wrote to them (this phone or computer only). On first use
// everything already there counts as seen. Cards show "N new"; columns and Replied groups show their total.
const inqSeen = store.get('inqseen', null) || { _base: new Date().toISOString() };
store.set('inqseen', inqSeen);
const newOf = (id, reps) => { // after you last tapped the card, and after your own latest message (answering it means you saw it)
  const mine = (reps || []).find((r) => r.me), since = Math.max(Date.parse(inqSeen[id] || inqSeen._base), mine ? inqDate(mine.date).getTime() : 0);
  return (reps || []).filter((r) => !r.me && inqDate(r.date).getTime() > since).length;
};
const newPill = (n) => `<span class="inq-new" data-n="${n}"${n ? '' : ' hidden'}>${n} new</span>`;
function inqNewTotals() { // headers add up the pills on their cards, so marking a card seen updates them in place
  for (const box of $$('#inq-list .inq-col, #inq-list .inq-grp')) {
    const pill = $(':scope > h3 > .inq-new, :scope > .inq-gh > .inq-new', box);
    if (!pill) continue;
    const n = $$('.inqrow .inq-new', box).reduce((t, x) => t + +x.dataset.n, 0);
    pill.dataset.n = n; pill.textContent = `${n} new`; pill.hidden = !n;
  }
}
function inqMarkSeen(row) {
  const pill = $('.inq-meta .inq-new', row);
  if (!pill || pill.hidden || pill.dataset.n === '0') return;
  inqSeen[row.dataset.id] = new Date().toISOString();
  store.set('inqseen', inqSeen);
  pill.dataset.n = 0;
  pill.animate([{ opacity: 1, transform: 'scale(1)' }, { opacity: 0, transform: 'scale(.6)' }], { duration: 200, easing: 'ease-out' }).onfinish = () => { pill.style.visibility = 'hidden'; }; // keeps its room until the next redraw, so the card doesn't jump
  inqNewTotals();
}
$('#inq-list').addEventListener('click', (e) => { const row = e.target.closest('.inqrow'); if (row) inqMarkSeen(row); }, true);
const clashBar = (c) => (c?.length ? `<div class="inq-clash" role="alert">⚠ Less than an hour from ${c.map((y) => `${esc(y.name)} (${esc(inqWhen(y.tour, true))})`).join(' and ')}</div>` : '');
function inqRow({ id, l, k, q, reps, tour, offer, clash }) {
  const site = q.site || (l?.agent ? AGENTS[l.agent].name : /streeteasy/i.test(l?.link) ? 'StreetEasy' : /zillow/i.test(l?.link) ? 'Zillow' : '');
  const sent = q.manual ? 'Marked by you' : q.date ? 'Sent ' + inqWhen(q.date) : '';
  const fu = typeof q.fu === 'string' && !isNaN(Date.parse(q.fu)) ? 'Followed up ' + inqWhen(q.fu) : ''; // set by the follow-up sender (KV "inquired")
  const meta = [l && `<span class="inq-pr">${isMine(l) || l.pri ? priDot(l.pri) : '<span class="sqc"></span>'}${esc(l.priceRaw || '—')}</span>`, l && [l.mi != null ? `${Math.round(l.mi * 10) / 10} mi to MH` : '', friendHtml(l)].filter(Boolean).join(' · '), l && laundryHtml(l), site && esc(site), sent && esc(sent), fu && esc(fu)].filter(Boolean).map((m, i) => `<span class="inq-mi">${i ? '<span class="dot">·</span> ' : ''}${m}</span>`).join(' ');
  const known = l?.address || q.address || reps[0]?.address, tel = telId(reps[0]?.contact), full = known || (tel ? tel.replace(/(\d{3})(\d{3})(\d{4})/, '($1) $2-$3') : '(no address)'), cut = full.indexOf(',');
  const addr = cut > 0 ? `${esc(full.slice(0, cut))}<span class="inq-city">${esc(full.slice(cut))}</span>` : esc(full), f = isFolded(id), p = l ? photosOf(l) : [];
  const ph = p.length ? `<button type="button" class="inq-ph" data-lb="${esc(id)}" aria-label="Open photos of ${esc(full)}${isSold(id) ? ', sold' : ''}"><img src="${thumb(p[0])}" alt="" loading="lazy" decoding="async"></button>` : '<span class="inq-ph none" aria-hidden="true"></span>';
  return `<div class="inqrow${f ? ' folded' : ''}${isSold(id) ? ' sold' : ''}" data-id="${esc(id)}"><div class="inq-top"><button type="button" class="inq-fold" data-fold="${esc(id)}" aria-expanded="${!f}" aria-label="Collapse or expand this place">${CHEV}</button>${ph}<div class="inq-hd">`
    + `${l ? `<button type="button" class="inq-addr" data-go="${esc(id)}" title="Open this listing">${addr}</button>` : `<span class="inq-addr">${addr}</span>`}<div class="inq-meta">${meta}${newPill(newOf(id, reps))}</div></div>`
    + `${l ? `<button type="button" class="inq-star" data-star="${esc(id)}" aria-pressed="${l.star === 'Yes'}" aria-label="Star this place" title="Star: places you visited and like">★</button>` : ''}</div>`
    + `<label class="inq-tour${tour ? ' on' : ''}"><span>Tour</span><input type="datetime-local" data-tour="${esc(id)}" value="${esc(tour)}" aria-label="Tour date and time"><button type="button" class="inq-tclr" data-tourclr="${esc(id)}" aria-label="Remove the tour date" title="Remove the tour date"${tour ? '' : ' tabindex="-1"'}>&times;</button></label>${tour && known ? gmapRow(full) : ''}${l && has3d(l) ? `<div class="inq-gmap"><button type="button" class="inq-gm" data-d3="${esc(id)}">${d3Icon.replace('width="18" height="18"', 'width="15" height="15"')}Open in 3D</button></div>` : ''}${clashBar(clash)}<div class="inq-body">` + placeRow({ id, l, q, reps })
    + (offer ? `<div class="inq-offer"><span>Pending tour · <label class="inq-oed" title="Change the time before you set it">${esc(inqWhen(offer, true))}<input type="datetime-local" data-offer="${esc(id)}" value="${esc(offer)}" aria-label="Change the pending tour time"></label></span><button type="button" data-accept="${esc(id)}" data-v="${esc(offer)}" title="You agreed to this time: move the card to Tour set">Set</button></div>` : '')
    + (tour ? inqQs(id) + `<textarea class="inq-note" data-vnote="${esc(id)}" rows="2" maxlength="4000" placeholder="Notes from your visit" aria-label="Notes from your visit">${esc(edits[id]?.vnote || '')}</textarea>` : '')
    + inqThreads(k, reps) + soldBtn(id, ' inq-gm') + '</div></div>';
}
// "More" shows only where the text is cut off at 3 lines.
const inqFit = () => $$('#inq-list .inq-rep:not(.open)').forEach((b) => { const tx = $('.inq-tx', b); $('.inq-more', b).classList.toggle('hid', +b.dataset.n < 2 && tx.scrollHeight <= tx.clientHeight + 1); });
// Replies (KV "replies") into the per-address map, newest first. Also used by the 30-second re-check below.
let repSeen = '', repLast = []; // the replies last drawn, to skip redraws when nothing changed
const telId = (c) => String(c || '').replace(/\D/g, '').slice(-10);
function setReplies(repRaw) {
  repSeen = JSON.stringify(repRaw ?? null); repLast = repRaw;
  replies = new Map();
  const repOf = new Map(); // sender -> the address their other messages are about
  for (const r of Array.isArray(repRaw) ? repRaw : []) if (r && r.address && typeof r.address === 'string' && typeof r.contact === 'string' && r.contact && !repOf.has(r.contact)) repOf.set(r.contact, r.address);
  for (const r0 of Array.isArray(repRaw) ? repRaw : []) { // untrusted text: capped here, escaped when drawn
    if (!r0 || typeof r0.address !== 'string' || typeof r0.text !== 'string') continue;
    const who = `tel ${telId(r0.contact) || 'unknown'}`, r = { ...r0, address: r0.address || edits['~' + who]?.place || repOf.get(r0.contact) || '' }; // place: picked by you on the card
    const k = addrKey(r.address) || who; // no place known: one card per number
    replies.set(k, [...(replies.get(k) || []), { address: r.address.slice(0, 200), from: String(r.from || '').slice(0, 80), date: String(r.date || '').slice(0, 40), via: r.via === 'text' ? 'text' : 'email', text: r.text.slice(0, 2000), tour: TOUR_RE.test(r.tour || '') ? r.tour : '', offer: TOUR_RE.test(r.offer || '') ? r.offer : '', cancel: r.cancel === true, me: r.me === true, link: MAIL_RE.test(r.link || '') ? r.link : '', contact: CONTACT_RE.test(r.contact || '') ? r.contact : '' }]);
  }
  replies.forEach((v) => v.sort((a, b) => (inqDate(b.date).getTime() || 0) - (inqDate(a.date).getTime() || 0)));
}
// New replies show up without a reload: re-check every 30 s while the page is in front, and right away when you come back to it.
// Redraws only when something changed, and never while you're typing in the Inquiries tab.
async function pollReplies() {
  if (document.hidden || loading) return;
  const raw = await fetch('api/replies', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
  if (!raw || JSON.stringify(raw) === repSeen) return;
  if (document.activeElement?.closest?.('#inq-list') && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return; // try again next round
  setReplies(raw);
  renderInq();
}
setInterval(pollReplies, 30000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) pollReplies(); });
// Replied splits in three, each foldable (remembered): Response needed (their message is the newest), Follow up? (yours is, and
// they haven't answered in over a day) and Responded (yours is). Dismiss on a Follow up? card moves it to Responded until you
// send them something new (it remembers which message of yours it was dismissed on).
const INQ_GRPS = [['need', 'Response needed'], ['follow', 'Follow up?'], ['done', 'Responded']];
const FU_MS = 864e5;
function inqGrp(i) {
  const r = i.reps[0];
  if (!r || isSold(i.id)) return 'done'; // sold: nothing to answer or chase
  if (!r.me) return edits[i.id]?.rdDone === r.date ? 'done' : 'need'; // marked responded (by phone, in person): until their next message
  return Date.now() - inqDate(r.date).getTime() > FU_MS && edits[i.id]?.fuDone !== r.date ? 'follow' : 'done';
}
function fuRow(i) {
  const days = Math.floor((Date.now() - inqDate(i.reps[0].date).getTime()) / FU_MS);
  const bar = `<div class="inq-offer inq-fu"><span>No reply in ${days} ${days === 1 ? 'day' : 'days'}</span><button type="button" data-fudone="${esc(i.id)}" data-v="${esc(i.reps[0].date)}" title="Move it back to Responded">Dismiss</button></div>`;
  return inqRow(i).replace('<div class="inq-body">', '<div class="inq-body">' + bar);
}
function needRow(i) {
  const bar = `<div class="inq-offer inq-rd"><span>Answered another way?</span><button type="button" data-rddone="${esc(i.id)}" data-v="${esc(i.reps[0].date)}" title="Move it to Responded until they write again">Mark responded</button></div>`;
  return inqRow(i).replace('<div class="inq-body">', '<div class="inq-body">' + bar);
}
// A chat that names no place gets its own card and a list to file it: places on a street the chat mentions first, then the rest.
function placeRow(i) {
  if (i.l || i.q.address || i.reps[0]?.address) return '';
  const said = ` ${i.reps.map((r) => r.text).join(' ').toLowerCase().replace(/[^a-z0-9]+/g, ' ')} `, near = [], rest = [];
  for (const [k, q] of inquired) { const st = k.split('#')[0].replace(/^\d+\S* /, '').replace(/ (ave|st|pl|rd|blvd|dr|ct|ln)( .*)?$/, ''); (st && said.includes(` ${st} `) ? near : rest).push(q.address); }
  const opts = (name, l) => (l.length ? `<optgroup label="${name}">${l.sort((x, y) => x.localeCompare(y, undefined, { numeric: true })).map((a) => `<option value="${esc(a)}">${esc(a.split(',')[0])}</option>`).join('')}</optgroup>` : '');
  return `<label class="inq-offer inq-place"><span>Which place?</span><select data-place="${esc(i.id)}" aria-label="Which place is this chat about?"><option value="">Pick</option>${opts('On a street they named', near)}${opts('Other places you messaged', rest)}</select></label>`;
}
// Filing a chat under a place takes along what you put on its card (tour, notes, answers, sold), where that place has nothing yet. Gives back what undoes it.
function setPlace(id, v) {
  const k = addrKey(v), to = [...listings, ...bots, ...alls, ...allsGone, ...removed].find((l) => addrKey(l.address) === k)?.id || '~' + k, a = edits[id] || {}, b = edits[to] || {}, mine = { place: a.place ?? '' }, theirs = {};
  for (const f of ['tour', 'vnote', 'vq', 'sold', 'rdDone', 'fuDone']) if (a[f] != null && a[f] !== '' && (b[f] == null || b[f] === '')) { mine[f] = a[f]; theirs[f] = b[f] ?? null; }
  const put = (p, q) => { edits[id] = { ...edits[id], ...p }; if (Object.keys(q).length) edits[to] = { ...edits[to], ...q }; store.set('edits', edits); if (to[0] !== '~' && Object.keys(q).length) reapply(); else { setReplies(repLast); renderInq(true); } };
  put({ ...Object.fromEntries(Object.keys(mine).map((f) => [f, null])), place: v }, Object.fromEntries(Object.keys(theirs).map((f) => [f, a[f]])));
  return () => put(mine, theirs);
}
function setFuDone(id, v, k = 'fuDone') {
  const l = anyById(id);
  if (l) return saveEdits(l, { [k]: v });
  edits[id] = { ...edits[id], [k]: v };
  store.set('edits', edits);
  renderInq(true);
}
// Tour set: one collapsible group per day, in date order (the cards are already soonest first).
function tourDays(its) {
  const days = [...new Set(its.map((i) => i.tour.slice(0, 10)))], today = nowLocal().slice(0, 10);
  const tmr = (() => { const d = new Date(today + 'T12:00'); d.setDate(d.getDate() + 1); return d.toLocaleDateString('en-CA'); })();
  return days.map((day) => {
    const mine = its.filter((i) => i.tour.startsWith(day)), g = 'day-' + day, open = !inqOpen['gshut|' + g];
    const nice = new Date(day + 'T12:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    const name = day === today ? `Today · ${nice}` : day === tmr ? `Tomorrow · ${nice}` : nice;
    return `<div class="inq-grp${open ? ' open' : ''}" data-grp="${g}"><button type="button" class="inq-gh" aria-expanded="${open}">${CHEV}<span>${esc(name)}</span>${newPill(0)}<span class="badge">${mine.length}</span></button>`
      + `<div class="inq-gl"><div class="inq-stack">${mine.map(inqRow).join('')}</div></div></div>`;
  }).join('');
}
function inqGroups(its) {
  return INQ_GRPS.map(([g, name]) => {
    const mine = its.filter((i) => inqGrp(i) === g), open = !inqOpen['gshut|' + g];
    if (g === 'follow' && !mine.length) return ''; // Follow up? only shows when something needs a nudge
    return `<div class="inq-grp${open ? ' open' : ''}" data-grp="${g}"><button type="button" class="inq-gh" aria-expanded="${open}">${CHEV}<span>${name}</span>${newPill(0)}<span class="badge">${mine.length}</span></button>`
      + `<div class="inq-gl"><div class="inq-stack">${mine.map((i) => (g === 'follow' ? fuRow(i) : g === 'need' ? needRow(i) : inqRow(i))).join('')}</div></div></div>`; // an empty group shows just its header
  }).join('');
}
function renderInq(animate = false) {
  // The map's filters and search apply here too; a card with no listing behind it always shows.
  const list = $('#inq-list'), all = inqItems(), items = all.filter((i) => !i.l || i.id === inqPeek || passes(i.l, true)), n = items.length, done = items.filter((i) => i.theirs.length).length, tours = items.filter((i) => i.tour).length;
  $('#inq-count').textContent = all.length ? `${n < all.length ? `${n} of ${all.length}` : n} ${all.length === 1 ? 'inquiry' : 'inquiries'} · ${done} replied · ${tours} ${tours === 1 ? 'tour' : 'tours'} set` : '';
  const empty = $('#inq-empty');
  empty.hidden = n > 0 || loading;
  empty.innerHTML = 'No inquiries yet.<br>Places you message show up here with their replies. To mark one yourself, right-click it (or long-press on a phone) and pick <b>Inquired: Yes</b>.';
  if (list.contains(document.activeElement) && document.activeElement.matches('textarea')) return; // typing a visit note: leave the cards alone
  const build = () => {
    // One column per stage. A card moves on by itself: a reply puts it under Replied, a tour date and time under Tour set.
    list.hidden = !n;
    list.innerHTML = INQ_COLS.map(([st, name]) => { const its = items.filter((i) => i.stage === st); return `<section class="inq-col" data-st="${st}" aria-label="${name}"><h3>${name} <span class="badge">${its.length}</span>${newPill(0)}${st === 'visited' && its.length ? `<button type="button" class="inq-all" data-all="visited" aria-expanded="${its.some((i) => !isFolded(i.id))}" aria-label="Fold or open every card here" title="Fold or open every card here">${CHEV}</button>` : ''}</h3>${st === 'replied' && its.length ? inqGroups(its) : st === 'tour' && its.length ? tourDays(its) : `<div class="inq-stack">${its.map(inqRow).join('') || `<p class="inq-none">${INQ_NONE[st] || 'Nothing here.'}</p>`}</div>`}</section>`; }).join('');
    inqFit();
    inqNewTotals();
    inqAllSync();
  };
  if (animate) flip(list, build); else build();
}
addEventListener('resize', () => { if (prefs.view === 'inq') inqFit(); });
$('#inq-list').addEventListener('change', (e) => { const pl = e.target.closest('[data-place]'); if (pl?.value) { const id = pl.dataset.place, a = pl.value; pl.blur(); const back = setPlace(id, a); toast(`Moved to ${a.split(',')[0]}`, back); return; }
  const i = e.target.closest('[data-tour]'); if (i) { i.blur(); setTour(i.dataset.tour, i.value); }
  const o = e.target.closest('[data-offer]'); if (o && TOUR_RE.test(o.value)) { offerEd[o.dataset.offer] = o.value; if (!TOUCH_PICK) { o.blur(); renderInq(true); } } });
// Phone: the picker's check mark sets the tour, even with the suggested time left as it is (then only the closing is reported, no change).
// The page can't tell the check from a tap outside the picker, so the message carries Undo. On a computer you still press Set.
const TOUCH_PICK = matchMedia('(pointer: coarse)').matches;
$('#inq-list').addEventListener('focusout', (e) => { const o = TOUCH_PICK && e.target.closest('[data-offer]'); if (!o) return;
  setTimeout(() => { // a moment later: the picked value can arrive just after the closing
    const id = o.dataset.offer, v = o.value;
    if (!TOUR_RE.test(v) || v <= nowLocal() || tourOf(id)) return;
    setTour(id, v); toast(`Tour set: ${inqWhen(v, true)}`, () => setTour(id, ''));
  }, 60); });
// Visit notes save as you type (synced with your other edits); the card isn't rebuilt, so the cursor stays put.
let vnoteT = 0;
const vnoteFlush = () => { if (vnoteT) { clearTimeout(vnoteT); vnoteT = 0; store.set('edits', edits); } };
// The popup's answer boxes are editable divs that grow as you type and show bold and bullets. They still save plain text:
// **bold** and lines starting "• " (old plain answers read the same), so the card's note box and the Worker's checks stay simple.
const RICH_BLOCK = /^(DIV|P|UL|OL|LI)$/;
function richWalk(n) {
  if (n.nodeType === 3) return n.nodeValue.replace(/ /g, ' ');
  if (n.nodeName === 'BR') return '\n';
  let s = [...n.childNodes].map(richWalk).join('');
  const w = n.style?.fontWeight || '';
  if ((/^(B|STRONG)$/.test(n.nodeName) || w === 'bold' || +w >= 600) && s.trim() && !s.includes('\n')) s = s.replace(/^(\s*)(.*?)(\s*)$/s, '$1**$2**$3');
  if (!RICH_BLOCK.test(n.nodeName)) return s;
  s = s.replace(/\n$/, ''); // a line's own trailing <br>
  if (n.nodeName === 'LI') s = '• ' + s;
  // \u0001 marks a line edge (several in a row are one break); \u0002 is an empty line, which must survive that merge.
  return `\u0001${s || (/^(UL|OL)$/.test(n.nodeName) ? '' : '\u0002')}\u0001`;
}
const richToText = (el) => [...el.childNodes].map(richWalk).join('').replace(/\u0001+/g, '\n').replace(/\u0002|\*\*\*\*/g, '').replace(/^\n+|\s+$/g, '');
function textToRich(t) {
  if (!t) return '';
  const inl = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  let h = '', list = false;
  for (const ln of String(t).split('\n')) {
    const m = ln.match(/^\s*[•-]\s+(.*)$/);
    if (m) { h += (list ? '' : '<ul>') + `<li>${inl(m[1]) || '<br>'}</li>`; list = true; continue; }
    if (list) { h += '</ul>'; list = false; }
    h += `<div>${inl(ln) || '<br>'}</div>`;
  }
  return h + (list ? '</ul>' : '');
}
const fieldText = (el) => {
  if (!el.isContentEditable) return el.value;
  const v = richToText(el), max = +el.dataset.max || 2000;
  el.setAttribute('aria-invalid', v.length > max ? 'true' : 'false'); // too long: red, and only the first part is kept
  if (!v) el.replaceChildren(); // empty again: let :empty show the box as blank
  return v.slice(0, max);
};
function visitInput(e) { // the card's note and the popup's answers
  const t = e.target.closest('[data-vnote]'), a = e.target.closest('[data-vq]'), id = t?.dataset.vnote ?? a?.dataset.vq;
  if (id == null) return;
  if (t?.tagName === 'TEXTAREA') { t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px'; } // the card's note grows too
  const v = fieldText(a || t);
  edits[id] = { ...edits[id], ...(a ? { vq: { ...edits[id]?.vq, [a.dataset.k]: v } } : { vnote: v }) };
  for (const b of $$('.inq-qh')) if (b.dataset.qs === id) $('.badge', b).textContent = vqCount(id);
  if (vqDlg.open) {
    $('#vq-count').textContent = vqCount(id);
    if (t) for (const n of $$('#inq-list [data-vnote]')) if (n.dataset.vnote === id) n.value = v; // the card behind shows the same note
  }
  clearTimeout(vnoteT); vnoteT = setTimeout(vnoteFlush, 500);
}
const vqDlg = $('#vq-dlg');
let vqClosing = false;
function openVq(id) {
  if (vqDlg.open) return;
  const l = anyById(id), a = edits[id]?.vq || {}, old = OLD_QS.filter(([k]) => a[k]?.trim());
  const row = $$('#inq-list .inqrow').find((r) => r.dataset.id === id);
  const box = (k, label, attrs, text) => `<div class="fld"><span id="vqh-${k}">${esc(label)}</span><div class="rich" contenteditable="true" role="textbox" aria-multiline="true" aria-labelledby="vqh-${k}" ${attrs}>${textToRich(text)}</div></div>`;
  const q = ([k, t]) => box(k, t, `data-vq="${esc(id)}" data-k="${k}" data-max="2000"`, a[k] || '');
  $('#vq-title').textContent = l?.address || (row && $('.inq-addr', row).textContent) || 'Visit questions';
  $('#vq-count').textContent = vqCount(id);
  // Visited (the tour is over): questions you didn't answer wait behind "N more questions", so the answers read as a summary.
  const done = visited(id), has = ([k]) => !!a[k]?.trim(), rest = done ? VISIT_QS.filter((x) => !has(x)) : [];
  $('#vq-body').innerHTML = (done ? VISIT_QS.filter(has) : VISIT_QS).map(q).join('')
    + box('misc', 'Misc notes', `data-vnote="${esc(id)}" data-max="4000" style="min-height: 96px"`, edits[id]?.vnote || '')
    + (rest.length ? `<button type="button" class="vq-mbtn" aria-expanded="false" aria-controls="vq-more">${CHEV}<span>${rest.length} more ${rest.length === 1 ? 'question' : 'questions'}</span></button><div class="vq-more" id="vq-more">${rest.map(q).join('')}</div>` : '')
    + (old.length ? `<h3>Earlier answers</h3>${old.map(q).join('')}` : '');
  vqDlg.showModal();
  $('#vq-body').scrollTop = 0;
}
function closeVq() {
  if (!vqDlg.open || vqClosing) return;
  vnoteFlush();
  vqClosing = true; vqDlg.classList.add('closing');
  vqDlg.addEventListener('animationend', () => { vqDlg.close(); vqDlg.classList.remove('closing'); vqClosing = false; }, { once: true });
}
vqDlg.addEventListener('cancel', (e) => { e.preventDefault(); closeVq(); });
$('#vq-close').addEventListener('click', closeVq);
$('#vq-done').addEventListener('click', closeVq);
$('#vq-body').addEventListener('click', (e) => { // "N more questions": open or close the unanswered ones
  const b = e.target.closest('.vq-mbtn'), box = b && $('#vq-more');
  if (!box) return;
  const open = b.getAttribute('aria-expanded') !== 'true', from = box.offsetHeight;
  b.setAttribute('aria-expanded', open);
  box.classList.add('open');
  const to = open ? box.scrollHeight : 0;
  box.getAnimations().forEach((x) => x.cancel());
  box.animate([{ height: from + 'px', opacity: open ? 0 : 1 }, { height: to + 'px', opacity: open ? 1 : 0 }], { duration: 260, easing: EASE }).onfinish = () => box.classList.toggle('open', open);
});
for (const el of [$('#inq-list'), vqDlg]) {
  el.addEventListener('input', visitInput);
  el.addEventListener('focusout', (e) => { if (e.target.closest('[data-vnote], [data-vq]')) vnoteFlush(); });
}
// Bold and Bullets (next to Done) act on the answer box you're typing in. Taps must not take focus from it (that would
// drop the selection and close the iPhone keyboard), so they run on pointerdown with the default cancelled.
const richFocused = () => { const el = document.activeElement; return el?.isContentEditable && vqDlg.contains(el) ? el : null; };
const vqFmt = () => { for (const [b, cmd] of [[$('#vq-bold'), 'bold'], [$('#vq-list'), 'insertUnorderedList']]) b.setAttribute('aria-pressed', String(!!richFocused() && document.queryCommandState(cmd))); };
for (const [b, cmd] of [[$('#vq-bold'), 'bold'], [$('#vq-list'), 'insertUnorderedList']]) {
  b.addEventListener('pointerdown', (e) => { e.preventDefault(); if (richFocused()) { document.execCommand(cmd); vqFmt(); } });
}
document.addEventListener('selectionchange', () => { if (vqDlg.open) vqFmt(); });
addEventListener('pagehide', vnoteFlush);
function foldRows(rows, shut) { // fold cards down to their address and price line, or open them again; remembered
  const from = rows.map((r) => r.offsetHeight);
  for (const r of rows) { const f = $('[data-fold]', r); r.classList.toggle('folded', shut); f.setAttribute('aria-expanded', !shut); inqFold[f.dataset.fold] = shut ? 1 : 0; }
  store.set('inqfold', inqFold);
  if (!shut) inqFit();
  const to = rows.map((r) => r.offsetHeight);
  rows.forEach((r, i) => {
    if (shut) r.classList.remove('folded'); // keep the body drawn while the card closes over it
    r.style.overflow = 'hidden';
    r.animate([{ height: from[i] + 'px' }, { height: to[i] + 'px' }], { duration: 260, easing: EASE }).onfinish = () => { r.style.overflow = ''; r.classList.toggle('folded', isFolded(r.dataset.id)); };
  });
  inqAllSync();
}
const foldRow = (fold) => { const r = fold.closest('.inqrow'); foldRows([r], !isFolded(r.dataset.id)); };
// Expand all / Collapse all beside the search: every card shown. Any card open: it collapses; none open: it opens them all, and the shut groups.
const inqAnyOpen = (box) => $$('.inqrow', box).some((r) => !isFolded(r.dataset.id));
function inqAllSync() {
  const b = $('#inq-foldall'), any = !!$('#inq-list .inqrow');
  b.disabled = !any; b.textContent = !any || inqAnyOpen($('#inq-list')) ? 'Collapse all' : 'Expand all';
  for (const c of $$('#inq-list [data-all]')) c.setAttribute('aria-expanded', inqAnyOpen(c.closest('.inq-col')));
}
$('#inq-foldall').addEventListener('click', () => {
  const list = $('#inq-list'), shut = inqAnyOpen(list);
  if (!shut) for (const gh of $$('.inq-grp:not(.open) > .inq-gh', list)) gh.click();
  foldRows($$('.inqrow', list).filter((r) => isFolded(r.dataset.id) !== shut), shut);
});
$('#inq-list').addEventListener('click', (e) => {
  const go = e.target.closest('[data-go]'), more = e.target.closest('.inq-more'), star = e.target.closest('[data-star]');
  const shut0 = e.target.closest('.inqrow.folded'); // a folded card opens on a tap anywhere but its buttons, links and fields
  const fold = e.target.closest('[data-fold]') || (shut0 && !e.target.closest('a,button,input,label,textarea,select') ? $('[data-fold]', shut0) : null), acc = e.target.closest('[data-accept]'), ph = e.target.closest('.inq-ph[data-lb]'), qh = e.target.closest('.inq-qh');
  if (acc) return setTour(acc.dataset.accept, acc.dataset.v);
  const oed = e.target.closest('[data-offer]'); if (oed) { try { oed.showPicker(); } catch {} return; } // desktop: open the picker anywhere on the time
  const fu = e.target.closest('[data-fudone]');
  if (fu) return setFuDone(fu.dataset.fudone, fu.dataset.v);
  const rd = e.target.closest('[data-rddone]');
  if (rd) return setFuDone(rd.dataset.rddone, rd.dataset.v, 'rdDone');
  const clr = e.target.closest('[data-tourclr]');
  if (clr) { e.preventDefault(); return setTour(clr.dataset.tourclr, ''); } // the x beside the tour date: no tour (a date found in a message stays off too)
  const gh = e.target.closest('.inq-gh');
  if (gh) { // Replied subgroups: fold or open; remembered
    const box = gh.closest('.inq-grp'), gl = $('.inq-gl', box), open = !box.classList.contains('open'), from = gl.offsetHeight;
    box.classList.toggle('open', open); gh.setAttribute('aria-expanded', open);
    if (open) delete inqOpen['gshut|' + box.dataset.grp]; else inqOpen['gshut|' + box.dataset.grp] = 1;
    store.set('inqopen', inqOpen);
    if (!open) box.classList.add('closing');
    gl.animate([{ height: from + 'px' }, { height: (open ? gl.scrollHeight : 0) + 'px' }], { duration: 260, easing: EASE }).onfinish = () => box.classList.remove('closing');
    return;
  }
  if (ph) return wireLb(ph);
  if (qh) return openVq(qh.dataset.qs);
  const all = e.target.closest('[data-all]');
  if (all) { // every card in the column: fold them all if any is open, else open them all
    const col = all.closest('.inq-col'), open = inqAnyOpen(col);
    foldRows($$('.inqrow', col).filter((r) => isFolded(r.dataset.id) !== open), open);
    return;
  }
  if (fold) return foldRow(fold);
  if (star) { const l = anyById(star.dataset.star); if (l) saveEdits(l, { star: l.star === 'Yes' ? 'No' : 'Yes' }); return; }
  if (go) return openInqCard(go.dataset.go);
  if (!more) return;
  const blk = more.closest('.inq-rep'), open = !blk.classList.contains('open'), from = blk.offsetHeight;
  blk.classList.toggle('open', open);
  more.setAttribute('aria-expanded', open);
  if (open) inqOpen[blk.dataset.rk] = 1; else delete inqOpen[blk.dataset.rk];
  store.set('inqopen', inqOpen);
  blk.style.overflow = 'hidden';
  blk.animate([{ height: from + 'px' }, { height: blk.offsetHeight + 'px' }], { duration: 260, easing: EASE }).onfinish = () => { blk.style.overflow = ''; };
});
// Map tab, with this listing's popup open. A listing the Show / filters hide is added to the map anyway (peek), like keepShown.
function showListingOnMap(id) {
  const l = anyById(id);
  if (!l) return;
  if (!shownOnMap().includes(l)) peek = l;
  showView('map');
  const t0 = Date.now(), go = () => { if (prefs.view !== 'map') return; if (!flyToListing(id) && Date.now() - t0 < 4000) setTimeout(go, 150); };
  setTimeout(go, 400);
}
// The listing's own card, opened over the Inquiries tab (the same card as its map popup), so you stay on this tab.
const inqCard = document.createElement('div');
inqCard.className = 'inq-card'; inqCard.hidden = true;
inqCard.innerHTML = '<div class="inq-card-box" role="dialog" aria-modal="true" aria-label="Listing"><div class="inq-card-bar"><button type="button" class="chip-btn" data-onmap>Show on map</button><button type="button" class="chip-btn" data-x>Close</button></div><div class="inq-card-in"></div></div>';
document.body.appendChild(inqCard);
function openInqCard(id) {
  const l = anyById(id);
  if (!l) return;
  const box = $('.inq-card-in', inqCard);
  box.innerHTML = popupHtml(l);
  inqCard.dataset.id = id;
  const was = !inqCard.hidden;
  inqCard.hidden = false; wirePopup(box); // wired once visible: the photo strip needs its width to start on the first photo
  if (was) return; // already open: just redrawn after an edit
  inqCard.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: EASE });
  $('.inq-card-box', inqCard).animate([{ transform: 'scale(.94)' }, { transform: 'none' }], { duration: 260, easing: EASE });
}
function closeInqCard() {
  if (inqCard.hidden) return;
  inqCard.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE }).onfinish = () => { inqCard.hidden = true; };
}
inqCard.addEventListener('click', (e) => {
  if (e.target.closest('[data-onmap]')) { const id = inqCard.dataset.id; inqCard.hidden = true; return showListingOnMap(id); }
  if (e.target === inqCard || e.target.closest('[data-x]')) closeInqCard();
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !inqCard.hidden && lb.hidden && !cpopFor && !cmFor && !$('dialog[open]')) closeInqCard(); });
function pickTab(e) { const b = e.target.closest('a'); if (!b || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return; e.preventDefault(); const g = GROUPS[b.dataset.v], v = g ? (g.includes(lastIn[b.dataset.v]) ? lastIn[b.dataset.v] : g[0]) : b.dataset.v; if (v !== prefs.view && !(g && g.includes(prefs.view))) { inqCard.hidden = true; showView(v); } }
// The tabs are real links, so right-click, middle-click and Ctrl/Cmd/Shift-click open one in a new tab or window; a plain click switches here.
TABROWS.forEach((t) => { t.addEventListener('click', pickTab); t.addEventListener('keydown', (e) => { if (e.key === ' ' && e.target.matches('a')) { e.preventDefault(); e.stopPropagation(); e.target.click(); } }); });
{ let n = most(); addEventListener('resize', () => { if (most() === n) return; n = most(); if (is3d(prefs.view) && panes.length > 1) showView(prefs.view, false, true); else side.mark(); }); } // a smaller window fits fewer places

/* ---------- Editing (saved in this browser only, in ah.edits) ---------- */
const SNAP_F = [...Object.values(RAW), ...SZ, 'sold'];
const CHIP_F = new Set(['yard', 'basement', 'pri', 'address', 'priceRaw', 'notes', 'shared', ...SZ]); // fields patched in place (see patchEl)
// Run an edit, then update the UI. If only chip-type fields changed, listing elements are patched in place (photos untouched).
function applyEdit(l, mutate) {
  const before = SNAP_F.map((f) => l[f]);
  mutate(); refresh(l);
  updateListing(l, SNAP_F.every((f, i) => l[f] === before[i] || CHIP_F.has(f)));
}
function saveEdits(l, vals) {
  applyEdit(l, () => {
    const ed = { ...edits[l.id] };
    // Back to the sheet's value = null, not a removed field: sync never deletes, so a removed field would come back from the other device.
    for (const [k, v] of Object.entries(vals)) { if (v !== l.base[k]) ed[k] = v; else if (k in ed) ed[k] = null; }
    if (Object.keys(ed).length) edits[l.id] = ed;
    store.set('edits', edits);
  });
  if (vals.pri && l.bot && !isMine(l)) setMine(l.id, true); // giving a bot find a priority puts it on your list
}
function resetEdits(l) {
  applyEdit(l, () => { // every edit goes back to the sheet's value (null, see saveEdits); "on my list" stays
    if (edits[l.id]) edits[l.id] = Object.fromEntries(Object.entries(edits[l.id]).map(([k, v]) => [k, FLAGS.includes(k) ? v : null]));
    store.set('edits', edits);
  });
}
const sizeState = (root) => root && Object.fromEntries(['shared'].map((k) => { const c = $(`[data-f="${k}"]`, root); return [k, c && { hid: c.classList.contains('hid'), w: c.offsetWidth }]; }));
// Fade/scale a size chip in or out when its Yard/Basement flips to or from "No" (the new chip is already in its final state).
function animSizeChips(root, was) {
  if (!root || !was) return;
  for (const k in was) {
    const c = $(`[data-f="${k}"]`, root), w = was[k];
    if (!c || !w) continue;
    const hid = c.classList.contains('hid');
    if (hid === w.hid) continue;
    const full = { opacity: 1, transform: 'none', maxWidth: (hid ? w.w : c.offsetWidth) + 'px', paddingLeft: '6px', paddingRight: '6px', marginLeft: '0px' };
    const gone = { opacity: 0, transform: 'scale(.8)', maxWidth: '0px', paddingLeft: '0px', paddingRight: '0px', marginLeft: '-3px' };
    c.animate(hid ? [full, gone] : [gone, full], { duration: 220, easing: EASE });
  }
}
// Swap only the text-ish parts of an existing row / card / mini row / popup body: chips, title, dot. Photos stay as they are.
function patchEl(e, l) {
  const pc = $('.chip.pri', e); // the priority chip lives beside the price / miles text, outside .chips-row
  if (pc) { const t = document.createElement('template'); t.innerHTML = priChip(l); const n = t.content.firstElementChild; pc.replaceWith(n); n.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 220, easing: EASE }); }
  const cr = $('.chips-row', e);
  if (cr) { const t = document.createElement('template'); t.innerHTML = chipsRow(l); const n = t.content.firstElementChild; cr.replaceWith(n); n.animate([{ opacity: 0.35 }, { opacity: 1 }], { duration: 220, easing: EASE }); }
  const h = $('h3, h4', e); if (h && !$('.inl', h)) h.innerHTML = title(l);
  const nt = $('.notes', e); if (nt && !$('.inl', nt)) { nt.textContent = l.notes || 'Add note'; nt.classList.toggle('empty', !l.notes); }
  const an = $('.autonote', e); if (an) { const s = sharedWhyHtml(l); an.classList.toggle('hid', !s); if (s) an.innerHTML = s; } // keeps its text while it folds away
  const pr = $('.price', e); if (pr && !$('.inl', pr)) { pr.className = l.price != null ? 'price' : 'price off'; pr.textContent = l.price != null ? l.priceRaw : l.priceRaw || 'No price'; }
  if (e.classList.contains('row')) e.classList.toggle('off', l.price == null || isOff(l));
  const ms = $('.mini .s, .s', e); if (ms && e.classList.contains('mini')) ms.innerHTML = `${priDot(l.pri)}${esc(l.priceRaw || '—')}${l.mi != null ? ` · ${l.mi} mi` : ''}${isSold(l.id) ? offTag(l) : inqTag(l)}`;
  else if (pr) { // the Inquired tag sits after the price (and its Off market / Relisted tag)
    const cur = $('.inqtag:not([data-gone])', e), t = document.createElement('template'); t.innerHTML = inqTag(l); const n = t.content.firstElementChild;
    if (cur && !n) { cur.dataset.gone = 1; cur.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE }).onfinish = () => cur.remove(); }
    else if (!cur && n) { let at = pr; while (at.nextElementSibling?.matches('.offtag, .relisttag')) at = at.nextElementSibling; at.after(n); n.animate([{ opacity: 0, transform: 'scale(.8)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE }); }
    else if (cur && n) cur.title = n.title;
  }
  const t2 = $('.t', e); if (t2) t2.innerHTML = `${starMark(l)}${aiChip(l)}${esc(l.address)}${edMark(l)}`;
  const d = $('.dotc', e); if (d) d.outerHTML = priDot(l.pri);
}
// Update this listing everywhere, then re-apply sort/filter/grouping (FLIP animates any move).
// chipOnly: patch in place. Otherwise rebuild the elements but carry the existing photo node over (no reload).
function updateListing(l, chipOnly) {
  const pm = markers.get(l.id), popEl = pm?.isPopupOpen() ? $('.pop', pm.getPopup().getElement()) : null;
  const was = [rowCache, cardCache].map((c) => sizeState(c.get(l.id))), wasPop = sizeState(popEl);
  [[rowCache, rowEl], [cardCache, cardEl], [miniCache, miniEl]].forEach(([c, build]) => {
    const old = c.get(l.id);
    if (!old) return;
    if (chipOnly) return patchEl(old, l);
    c.delete(l.id);
    const o = $('.ph', old), n = $('.ph', build(l));
    if (o && n) n.replaceWith(o);
  });
  renderList(); renderBoard(); renderMini(); updateMarker(l, chipOnly); syncMarkers();
  if (cmFor === l.id) cmSync();
  placeNames();
  if (prefs.view === 'inq') renderInq(true);
  if (!inqCard.hidden && inqCard.dataset.id === l.id) openInqCard(l.id); // the card open over the Inquiries tab shows the edit too
  [rowCache, cardCache].forEach((c, i) => animSizeChips(c.get(l.id), was[i]));
  animSizeChips(popEl, wasPop);
}

/* Chip popover */
const cpop = document.createElement('div');
cpop.className = 'cpop'; cpop.hidden = true; cpop.setAttribute('role', 'menu');
document.body.appendChild(cpop);
const ck = '<svg class="ck" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12 5 5 9-10"/></svg>';
let cpopFor = null;
function openChipPop(chip) {
  const l = anyById(chip.dataset.lid), k = chip.dataset.f; // bot finds too: their dropdowns work before Add to my list
  if (!l) return;
  if (cpopFor?.chip === chip) return closeChipPop();
  const pri = k === 'pri', f = FC[k], groups = []; // [field, [[value, label]...]]; a line between groups
  if (pri) groups.push(['pri', [...PRI.map((v) => [v, v]), ['', 'Untagged']]]);
  else if (f.sz) groups.push([f.sz, SIZES.map((v) => [v, v])]); // yard / basement / living room: just the size (a yard size also means Yes, N/A means none)
  else groups.push([k, [['Yes', 'Yes'], ['No', 'No'], ['', 'Not sure']]]);
  const dot = (gk, v) => (gk === 'pri' ? priDot(v) : `<span class="dotc" style="--c:${SZ.includes(gk) ? SZT[v]?.[0] || 'var(--unk)' : v ? colorVar(v) : 'transparent'}"></span>`);
  cpop.innerHTML = groups.map(([gk, opts]) => opts.map(([v, t]) => `<button type="button" role="menuitem" data-k="${gk}" data-v="${v}" class="${(gk === 'pri' ? v === l.pri : FC[k]?.sz && k !== 'lsize' ? (l[k] === 'No' ? v === 'N/A' : l[k] === 'Yes' && v !== 'N/A' && v === l[gk]) : v && v === l[gk]) ? 'on' : ''}"${gk !== 'pri' && !v && !l[gk] ? ' disabled' : ''}>`
    + `${dot(gk, v)}${t}${ck}</button>`).join('')).join('<div class="cpsep" role="separator"></div>');
  cpopFor = { l, k, chip };
  cpop.hidden = false;
  const r = chip.getBoundingClientRect(), w = cpop.offsetWidth, h = cpop.offsetHeight;
  const left = Math.min(Math.max(8, r.left), innerWidth - w - 8);
  const below = r.bottom + 6 + h <= innerHeight - 8;
  cpop.style.left = left + 'px';
  cpop.style.top = (below ? r.bottom + 6 : Math.max(8, r.top - 6 - h)) + 'px';
  cpop.style.transformOrigin = `${Math.min(w, Math.max(0, r.left + r.width / 2 - left))}px ${below ? '0' : '100%'}`;
  cpop.getAnimations().forEach((a) => a.cancel());
  cpop.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE });
  ($('.on', cpop) || $('button:not(:disabled)', cpop))?.focus({ preventScroll: true });
}
function closeChipPop() {
  if (!cpopFor) return;
  cpopFor = null;
  const a = cpop.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 140, easing: EASE, fill: 'forwards' });
  a.onfinish = () => { cpop.hidden = true; a.cancel(); };
}
cpop.addEventListener('click', (e) => {
  const b = e.target.closest('button[data-v]');
  if (!b || b.disabled || !cpopFor) return;
  const { l, k } = cpopFor, v = b.dataset.v, vals = { [b.dataset.k]: v };
  if (FC[k]?.sz && k !== 'lsize') vals[k] = v === 'N/A' ? 'No' : 'Yes'; // picking a yard/basement size settles whether there is one
  closeChipPop();
  saveEdits(l, vals);
});
document.addEventListener('pointerdown', (e) => { if (cpopFor && !cpop.contains(e.target) && !e.target.closest('.chip.edit')) closeChipPop(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeChipPop(); });
addEventListener('scroll', closeChipPop, true);
addEventListener('resize', closeChipPop);

function onAction(e) {
  const c = e.target.closest('.chip.edit'), b = e.target.closest('[data-edit]'), f = e.target.closest('[data-fp]'), d = e.target.closest('[data-d3]'), s = e.target.closest('[data-sold]');
  if (!c && !b && !f && !d && !s) return;
  e.stopPropagation();
  if (s) { const id = s.dataset.sold, on = !isSold(id); setSold(id, on); toast(on ? 'Marked as sold' : 'Not sold anymore', () => setSold(id, !on)); return; }
  if (d) open3d(d.dataset.d3); else if (c) openChipPop(c); else if (b) openEdit(b.dataset.edit); else openFloorplan(f.dataset.fp);
}
document.addEventListener('click', onAction);

/* Inline editing: double-click (touch: double-tap) or Alt-click a listing's address, price or notes to edit it in place.
   Enter or clicking away saves to ah.edits, Shift+Enter adds a line in notes, Esc cancels. Elements are patched, never rebuilt. */
const INL_NAME = { address: 'Address', price: 'Price', notes: 'Notes' };
const priceOk = (v) => !v || /\d/.test(v) || /^(off market|no price|n\/?a|tbd|call|\?)$/i.test(v);
let inl = null;
function startInline(el) {
  const f = el.dataset.ed, host = el.closest('[data-id], .pop[data-lid]'), l = host && byId(host.dataset.id || host.dataset.lid);
  if (!l || inl || !INL_NAME[f]) return;
  closeChipPop(); closeCmenu();
  const multi = f === 'notes', cur = f === 'address' ? (l.address === '(no address)' ? '' : l.address) : f === 'price' ? l.priceRaw : l.notes;
  const ed = document.createElement(multi ? 'textarea' : 'input');
  ed.className = 'inl'; ed.value = cur; ed.setAttribute('aria-label', INL_NAME[f]);
  if (multi) ed.rows = 1; else { ed.type = 'text'; ed.autocomplete = 'off'; }
  const keep = el.innerHTML;
  const grow = () => { if (multi) { ed.style.height = 'auto'; ed.style.height = ed.scrollHeight + 'px'; } else if (f === 'price') ed.style.width = Math.max(8, ed.value.length + 2) + 'ch'; };
  let done = false;
  const finish = (save, blur) => {
    if (done) return;
    const v = ed.value.trim();
    if (save && f === 'price' && !priceOk(v)) { if (!blur) { ed.setAttribute('aria-invalid', 'true'); return; } save = false; }
    done = true; inl = null;
    el.classList.remove('editing'); el.innerHTML = keep;
    const val = f === 'address' ? v || '(no address)' : v;
    if (save && val !== (f === 'address' ? l.address : cur)) {
      saveEdits(l, { [f]: val });
      el.animate([{ backgroundColor: 'color-mix(in srgb, var(--accent) 30%, transparent)' }, { backgroundColor: 'transparent' }], { duration: 700, easing: EASE });
    }
  };
  ed.addEventListener('keydown', (e) => {
    e.stopPropagation(); // the map would pan on arrows and close the popup on Esc
    if (e.key === 'Escape') { e.preventDefault(); finish(false); }
    else if (e.key === 'Enter' && !e.isComposing && !(multi && e.shiftKey)) { e.preventDefault(); finish(true); }
  });
  ed.addEventListener('input', () => { ed.removeAttribute('aria-invalid'); grow(); });
  ed.addEventListener('blur', () => finish(true, true));
  inl = ed;
  el.classList.add('editing'); el.replaceChildren(ed);
  grow(); ed.focus({ preventScroll: !matchMedia('(pointer: coarse)').matches || !!el.closest('.leaflet-popup') }); // touch: let the browser scroll the field above the keyboard (not inside the map, where it would shift the panes)
  ed.setSelectionRange(ed.value.length, ed.value.length);
}
// Capture phase, so it still runs inside map popups (Leaflet stops dblclick there) and stops the map's double-click zoom.
document.addEventListener('dblclick', (e) => {
  const el = e.target.closest?.('[data-ed]');
  if (!el || e.target.closest('.inl')) return;
  e.preventDefault(); e.stopPropagation(); getSelection()?.removeAllRanges(); startInline(el);
}, true);
document.addEventListener('click', (e) => {
  const el = e.altKey && e.target.closest?.('[data-ed]');
  if (!el || e.target.closest('.inl')) return;
  e.preventDefault(); e.stopPropagation(); startInline(el);
}, true);
let lastTap = null;
document.addEventListener('pointerup', (e) => {
  if (e.pointerType !== 'touch') return;
  const el = e.target.closest?.('[data-ed]');
  if (!el || e.target.closest('.inl')) { lastTap = null; return; }
  if (lastTap && lastTap.el === el && Date.now() - lastTap.t < 350 && Math.hypot(e.clientX - lastTap.x, e.clientY - lastTap.y) < 30) { lastTap = null; startInline(el); }
  else lastTap = { el, t: Date.now(), x: e.clientX, y: e.clientY };
}, true);

/* Context menu: right-click (or ~500ms touch long-press) on a pin, mini row, list row or board card.
   Every dropdown option in one place; picks save immediately and update in place; the menu stays open. */
const SIZES = ['Big', 'Med', 'Small', 'N/A'], YNM = ['Yes', 'Maybe', 'No'];
const CM = [['pri', 'Priority', [...PRI, ''], (v) => v || 'Untagged'], ['star', 'Starred', ['Yes', 'No']], ['inq', 'Inquired', ['Yes', 'No']], ['yard', 'Yard', YNM], ['shared', 'Shared yard', ['Yes', 'No', ''], (v) => v || 'Auto'], ['ysize', 'Yard size', SIZES], ['basement', 'Basement', YNM], ['bsize', 'Basement size', SIZES], ['lsize', 'Living room size', SIZES], ['dw', 'Dishwasher', ['Yes', 'No', ''], (v) => v || 'Not sure'], ['wd', 'Washer/dryer', ['Yes', 'No', ''], (v) => v || 'Not sure']];
const cmenu = document.createElement('div');
cmenu.className = 'cmenu'; cmenu.hidden = true; cmenu.setAttribute('role', 'menu');
document.body.appendChild(cmenu);
let cmFor = null;
function cmSync() {
  const l = anyById(cmFor);
  if (!l) return closeCmenu();
  $$('.cm-sec', cmenu).forEach((sec) => {
    const k = sec.dataset.k, gone = sizeHidden(l, k);
    sec.classList.toggle('gone', gone); sec.setAttribute('aria-hidden', gone);
    $$('button', sec).forEach((b) => { const on = b.dataset.v === (l[k] || ''); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); b.tabIndex = gone ? -1 : 0; });
  });
}
function openCmenu(id, x, y) {
  if (!anyById(id)) return;
  closeChipPop();
  cmFor = id;
  cmenu.innerHTML = CM.map(([k, name, vals, label = (v) => v]) => `<div class="cm-sec" data-k="${k}" role="group" aria-label="${name}"><div class="cm-lbl">${name}</div><div class="cm-pills">`
    + vals.map((v) => `<button type="button" role="menuitemradio" data-k="${k}" data-v="${v}">${k === 'pri' ? priDot(v) : ''}${label(v)}</button>`).join('') + '</div></div>').join('')
    + '<button type="button" class="cm-edit" role="menuitem" data-edit-all>Edit all…</button>';
  cmSync();
  cmenu.hidden = false;
  const w = cmenu.offsetWidth, h = cmenu.offsetHeight;
  const left = Math.min(Math.max(8, x), innerWidth - w - 8), top = Math.min(Math.max(8, y), innerHeight - h - 8);
  cmenu.style.left = left + 'px'; cmenu.style.top = top + 'px';
  cmenu.style.transformOrigin = `${Math.min(w, Math.max(0, x - left))}px ${Math.min(h, Math.max(0, y - top))}px`;
  cmenu.getAnimations().forEach((a) => a.cancel());
  cmenu.animate([{ opacity: 0, transform: 'scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 180, easing: EASE });
  ($('.on', cmenu) || $('button:not([tabindex="-1"])', cmenu))?.focus({ preventScroll: true });
}
function closeCmenu() {
  if (!cmFor) return;
  cmFor = null;
  const a = cmenu.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.9)' }], { duration: 140, easing: EASE, fill: 'forwards' });
  a.onfinish = () => { if (!cmFor) cmenu.hidden = true; a.cancel(); };
}
cmenu.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b || !cmFor) return;
  const l = anyById(cmFor);
  if (b.matches('[data-edit-all]')) { closeCmenu(); if (l) openEdit(l.id); return; }
  if (l && b.dataset.k) saveEdits(l, { [b.dataset.k]: b.dataset.v });
});
cmenu.addEventListener('keydown', (e) => {
  const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (!d) return;
  e.preventDefault();
  const bs = $$('button', cmenu).filter((b) => b.tabIndex >= 0), i = bs.indexOf(document.activeElement);
  bs[(i + d + bs.length) % bs.length]?.focus();
});
document.addEventListener('pointerdown', (e) => { if (cmFor && !cmenu.contains(e.target)) closeCmenu(); }, true);
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeCmenu(); });
// Escape closes an open map popup, unless something on top of it (photos, a chip menu, a dialog) takes this Escape first.
// Capture phase: runs before those handlers clear their open state.
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || !map || !lb.hidden || cpopFor || cmFor || document.querySelector('dialog[open]')) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable="true"]')) return; // Escape while typing cancels the edit only
  map.closePopup();
}, true);
const carScroll = (e) => e.target.closest?.('.pcar-track, .cmenu'); // photo carousels scroll themselves; ignore
addEventListener('scroll', (e) => { if (!carScroll(e)) closeCmenu(); }, true);
addEventListener('resize', closeCmenu);
function listingAt(t) {
  const pin = t.closest('.leaflet-marker-icon');
  if (pin) return [...markers].find(([, m]) => m.getElement() === pin)?.[0];
  if (t.closest('.leaflet-popup')) return [...markers].find(([, m]) => m.isPopupOpen())?.[0];
  const id = t.closest('.row, .card, .mini, .inqrow')?.dataset.id || t.closest('.inq-card .pop[data-lid]')?.dataset.lid;
  return id?.[0] === '~' ? undefined : id; // '~...': an inquiry with no listing on the site
}
const CM_SKIP = 'a, input, textarea, select, [contenteditable], .cmenu';
let lpAt = 0, lp = null;
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest(CM_SKIP)) return;
  const id = listingAt(e.target);
  if (!id) return;
  e.preventDefault(); e.stopPropagation(); // also keeps Leaflet's own contextmenu from firing
  if (Date.now() - lpAt < 900) return; // a long-press already opened it
  clearTimeout(lp?.t);
  let x = e.clientX, y = e.clientY;
  if (!x && !y) { const r = e.target.getBoundingClientRect(); x = r.left + r.width / 2; y = r.top + r.height / 2; } // keyboard (Shift+F10)
  openCmenu(id, x, y);
}, true);
const lpCancel = () => { clearTimeout(lp?.t); lp = null; };
document.addEventListener('pointerdown', (e) => {
  lpCancel();
  if (e.pointerType === 'mouse' || e.target.closest(`${CM_SKIP}, .handle`)) return;
  const id = listingAt(e.target);
  if (!id) return;
  const { clientX: x, clientY: y } = e;
  lp = { x, y, t: setTimeout(() => {
    lp = null; lpAt = Date.now();
    openCmenu(id, x, y);
    const eat = (ev) => { ev.stopPropagation(); ev.preventDefault(); };
    document.addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => document.removeEventListener('click', eat, true), 800);
  }, 500) };
}, true);
document.addEventListener('pointermove', (e) => { if (lp && Math.hypot(e.clientX - lp.x, e.clientY - lp.y) > 10) lpCancel(); }, true);
['pointerup', 'pointercancel'].forEach((t) => document.addEventListener(t, lpCancel, true));
addEventListener('scroll', (e) => { if (!carScroll(e)) lpCancel(); }, true);

/* Edit dialog */
const dlg = $('#edit-dlg'), form = $('form', dlg), ef = form.elements;
const NUMF = ['rooms', 'baths', 'mi'];
const SEGS = { pri: 'pri', yard: 'yard', shared: 'shared', basement: 'basement', ysize: 'ysize', bsize: 'bsize', lsize: 'lsize', dw: 'dw', wd: 'wd' };
const segVal = (k) => $(`#seg-${k} .on`)?.dataset.y ?? '';
let editing = null, initSz = {}, dlgClosing = false;
function openEdit(id) {
  const l = byId(id);
  if (!l) return;
  closeChipPop();
  editing = l;
  const raw = (k) => l[RAW[k]];
  ['price', 'rooms', 'baths', 'mi', 'notes', 'link'].forEach((k) => { ef[k].value = raw(k); });
  ef.move.value = l.move || '';
  ef.address.value = l.address === '(no address)' ? '' : l.address;
  for (const k in SEGS) setSeg($(`#seg-${k}`), 'y', l[k]);
  syncSizeOff(false);
  initSz = Object.fromEntries(SZ.map((k) => [k, l[k]]));
  SZ.forEach((k) => { $(`#g-${k}`).textContent = l.guess[k] ? ' · guessed from notes' : ''; });
  $('#g-shared').textContent = l.sharedAuto ? ' · detected from the listing or notes' : '';
  const why = aiWhy(l);
  $('#ed-ai').hidden = !why;
  $('#ed-ai').textContent = why ? `⚠ AI warning: ${why}` : '';
  $('#ed-reset').disabled = !isEdited(l);
  validate();
  dlg.showModal();
}
// Size control is dimmed and disabled while its Yes/No is "No" (the stored size is kept).
function syncSizeOff() {
  [['ysize', 'yard'], ['shared', 'yard'], ['bsize', 'basement']].forEach(([k, f]) => {
    const off = segVal(f) === 'No', seg = $(`#seg-${k}`);
    seg.closest('.fld').classList.toggle('off', off);
    $$('button', seg).forEach((b) => { b.disabled = off; });
  });
}
function validate() {
  let ok = true;
  const bad = {};
  NUMF.forEach((k) => { const v = ef[k].value.trim(); bad[k] = v && !/^(\d+\.?\d*|\.\d+)$/.test(v) && v !== editing[RAW[k]] ? 'Numbers only' : ''; });
  const lk = ef.link.value.trim();
  bad.link = lk && !/^https?:\/\//i.test(lk) && lk !== editing.link ? 'Link should start with https://' : '';
  for (const k in bad) { ef[k].setAttribute('aria-invalid', !!bad[k]); $(`[data-err="${k}"]`).textContent = bad[k]; if (bad[k]) ok = false; }
  $('#ed-save').disabled = !ok;
  return ok;
}
function closeDlg() {
  if (!dlg.open || dlgClosing) return;
  dlgClosing = true; dlg.classList.add('closing');
  const done = (e) => {
    if (e.target !== dlg) return;
    dlg.removeEventListener('animationend', done);
    dlg.close(); dlg.classList.remove('closing'); dlgClosing = false;
  };
  dlg.addEventListener('animationend', done);
}
dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeDlg(); });
dlg.addEventListener('click', (e) => { if (e.target === dlg) closeDlg(); });
$('#ed-cancel').addEventListener('click', closeDlg);
$('#ed-reset').addEventListener('click', () => { resetEdits(editing); closeDlg(); });
$('#ed-remove').addEventListener('click', () => { const id = editing?.id; closeDlg(); if (id) hideItem(id, 'Removed'); });
form.addEventListener('input', validate);
form.addEventListener('click', (e) => {
  const b = e.target.closest('.seg button');
  if (b) { setSeg(b.closest('.seg'), 'y', b.dataset.y); syncSizeOff(); }
});
form.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || e.isComposing || !e.target.matches('input, textarea') || (e.target.tagName === 'TEXTAREA' && e.shiftKey)) return;
  e.preventDefault(); // Enter saves everywhere in the form; Shift+Enter keeps a new line in Notes
  if (validate()) form.requestSubmit(); else $('[aria-invalid="true"]', form)?.focus();
});
form.addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validate()) return;
  const v = (k) => ef[k].value.trim();
  const vals = { pri: segVal('pri'), address: v('address') || '(no address)', price: v('price'), rooms: v('rooms'), baths: v('baths'), mi: v('mi'), notes: v('notes'), link: v('link'), move: v('move'), yard: segVal('yard'), shared: segVal('shared'), basement: segVal('basement'), dw: segVal('dw'), wd: segVal('wd') };
  SZ.forEach((k) => { if (segVal(k) !== initSz[k]) vals[k] = segVal(k); }); // untouched sizes stay guesses
  saveEdits(editing, vals);
  closeDlg();
});

/* ---------- 3D popup ---------- */
const j3d = $('#j3-dlg'), j3Tabs = $('#j3-tabs'), j3Stage = $('#j3-stage');
let j3 = null, j3For = '', j3Closing = false; // j3For: the place in the popup (or on its way there)
const j3Key = () => (MODELS[j3For].scan ? 'j3view' : `j3view:${j3For}`); // the view you last looked at; the scanned places share one
const j3View = () => { const tabs = Object.keys(MODELS[j3For].tabs), v = store.get(j3Key(), tabs[0]); return tabs.includes(v) ? v : tabs[0]; };
const j3Pick = (v) => { store.set(j3Key(), v); setSeg(j3Tabs, 'v', v); };
function open3d(id) {
  const l = anyById(id), M = MODELS[l?.zpid]; if (!M || j3d.open) return;
  closeChipPop(); closeCmenu();
  const same = j3For === l.zpid, z = j3For = l.zpid, view = j3View();
  $('#j3-title').textContent = l.address; $('#j3-src').textContent = M.src; $('#j3-area').textContent = areaText(areaOf(l.zpid, planOf(l))).join(' · '); $('#j3-src').classList.toggle('scan', !!M.scan);
  if (!same) { j3Tabs.style.setProperty('--n', Object.keys(M.tabs).length); $$('button', j3Tabs).forEach((b) => b.remove()); for (const [v, name] of Object.entries(M.tabs)) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.dataset.v = v; b.textContent = name; j3Tabs.append(b); } }
  setSeg(j3Tabs, 'v', view); j3d.showModal();
  if (same && j3) { j3.start(); j3.show(view); return; }
  if (same) return; // closed and opened again while it was still loading
  $('#j3-load').textContent = 'Loading 3D…'; $('#j3-load').hidden = false; j3?.dispose(); j3 = null; // another place: its model replaces the last one
  import(`./${M.file}.js`).then((m) => { if (j3For !== z) return; j3 = m.mount(j3Stage, { view: j3View(), onView: j3Pick }); $('#j3-load').hidden = true; if (!j3d.open) j3.stop(); })
    .catch(() => { if (j3For !== z) return; j3For = ''; j3Stage.querySelectorAll('canvas, .j3-tags').forEach((n) => n.remove()); $('#j3-load').textContent = '3D didn’t load. Check your connection, then close this and open it again.'; });
}
function close3d() {
  if (!j3d.open || j3Closing) return;
  j3Closing = true; j3d.classList.add('closing');
  const done = (e) => { if (e.target !== j3d) return; j3d.removeEventListener('animationend', done); j3d.close(); j3d.classList.remove('closing'); j3Closing = false; j3?.stop(); };
  j3d.addEventListener('animationend', done);
}
j3d.addEventListener('cancel', (e) => { e.preventDefault(); close3d(); });
j3d.addEventListener('click', (e) => { if (e.target === j3d) close3d(); });
$('#j3-close').addEventListener('click', close3d);
j3Tabs.addEventListener('click', (e) => { const b = e.target.closest('button[data-v]'); if (!b) return; j3Pick(b.dataset.v); j3?.show(b.dataset.v); });

/* ---------- Floor plan popup ---------- */
const fpd = $('#fp-dlg'), fpStage = $('#fp-stage'), fpTabs = $('#fp-tabs');
let fpFor = null, fpTab = null, fpClosing = false;
function fpShow(tab, animate) {
  const l = anyById(fpFor), plan = planOf(l);
  fpTab = tab;
  if (plan.source === 'listing') {
    const p = photosOf(l);
    fpStage.innerHTML = `<img class="fp-img" src="${full(p[p.length - 1])}" alt="Floor plan from the listing" draggable="false">`;
  } else fpStage.innerHTML = renderPlan(plan, undefined, narrowMQ.matches); // every floor + outdoor on one page: side by side, stacked on phones
  setSeg(fpTabs, 't', tab);
  if (animate) fpStage.firstElementChild?.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE });
}
function openFloorplan(id, tab) {
  const l = anyById(id), plan = l && planOf(l);
  if (!plan || fpd.open) return;
  closeChipPop(); closeCmenu();
  fpFor = l.id;
  const ai = plan.source === 'ai', panels = ai ? planPanels(plan) : [];
  $('#fp-title').textContent = l.address;
  $('#fp-sub').innerHTML = ai ? aiTag(plan) : '<span class="fp-src">Floor plan from the listing</span>';
  const hasPh = panels.some((p) => p.rooms.some((r) => r.photos?.length));
  $('#fp-info').innerHTML = ai ? `<p class="fp-sum">${esc(measured(l.zpid) ? areaText(areaOf(l.zpid)).join(' · ') + ', from the 3D model' : planSummary(plan))}</p>${plan.note ? `<p class="fp-note">${esc(plan.note)}</p>` : ''}${plan.measured ? '' : `<p class="fp-note">Sizes are estimated from the photos${hasPh ? '. Tap a room to see its photos.' : '.'}</p>`}`
    : (measured(l.zpid) ? `<p class="fp-sum">${areaText(areaOf(l.zpid)).join(' · ')}</p>` : '') + '<p class="fp-note">Tap the plan to zoom in or out.</p>';
  fpTabs.hidden = true;
  fpTabs.style.setProperty('--n', panels.length);
  fpTabs.innerHTML = '<span class="ind"></span>' + panels.map((p) => `<button type="button" role="tab" data-t="${p.id}">${esc(p.title)}</button>`).join('');
  fpShow(panels.some((p) => p.id === tab) ? tab : panels[0]?.id, false);
  fpd.showModal();
}
function closeFp(then) {
  if (!fpd.open || fpClosing) return;
  fpClosing = true; fpd.classList.add('closing');
  const done = (e) => {
    if (e.target !== fpd) return;
    fpd.removeEventListener('animationend', done);
    fpd.close(); fpd.classList.remove('closing'); fpClosing = false; fpFor = null;
    then?.();
  };
  fpd.addEventListener('animationend', done);
}
fpd.addEventListener('cancel', (e) => { e.preventDefault(); closeFp(); });
fpd.addEventListener('click', (e) => { if (e.target === fpd) closeFp(); });
$('#fp-close').addEventListener('click', () => closeFp());
fpTabs.addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (b && b.dataset.t !== fpTab) fpShow(b.dataset.t, true); });
function fpPick(e) {
  const l = anyById(fpFor), img = e.target.closest('.fp-img'), room = e.target.closest('[data-ph]');
  if (img) {
    const z = img.classList.toggle('zoom');
    if (z) img.addEventListener('transitionend', () => fpStage.scrollTo({ left: (fpStage.scrollWidth - fpStage.clientWidth) / 2, top: (fpStage.scrollHeight - fpStage.clientHeight) / 2, behavior: 'smooth' }), { once: true });
  } else if (room && l) {
    const ret = { id: l.id, tab: fpTab };
    closeFp(() => openLightbox(slidesOf(l), +room.dataset.ph.split(',')[0], null, ret)); // gallery opens on that room's first photo; closing it brings the plan back
  }
}
fpStage.addEventListener('click', fpPick);
fpStage.addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.matches?.('[data-ph]')) { e.preventDefault(); fpPick(e); } });

/* ---------- Bot finds ---------- */
// One /api/bot entry -> the same shape toListings makes, flagged .bot. Its "why" (what the scan saw) shows as the notes.
// The listing a bot find re-lists: at least 3 shared photos, and at least half of the smaller photo set (one shared building shot isn't enough).
function relistOf(b, ls) {
  const p = new Set(extra[b.zpid]?.photos || []);
  if (p.size < 3) return null;
  return ls.find((l) => {
    const q = l.zpid && l.zpid !== b.zpid ? extra[l.zpid]?.photos || [] : [];
    const n = q.filter((h) => p.has(h)).length;
    return n >= 3 && n * 2 >= Math.min(p.size, q.length);
  }) || null;
}
// A find with no single-unit Zillow listing (StreetEasy only, or a Zillow building page) has id "se-<building>-<unit>" and
// links to its StreetEasy page; its photos are full image URLs instead of Zillow photo codes.
const SE_ID = /^se-[a-z0-9-]{1,120}$/;
function botListing(b) {
  const zpid = String(b?.zpid || '').match(/^\d+$|^se-[a-z0-9-]{1,120}$/)?.[0];
  if (!zpid) return null;
  const price = Number.isFinite(+b.price) && +b.price > 0 ? '$' + Math.round(+b.price).toLocaleString('en-US') + '/mo' : String(b.price || '');
  const s = (v) => (v == null ? '' : String(v));
  return {
    id: zpid, zpid, bot: true, link: SE_ID.test(zpid) ? (/^https:\/\/streeteasy\.com\//.test(s(b.link)) ? s(b.link) : '') : s(b.link) || `https://www.zillow.com/homedetails/${zpid}_zpid/`, address: s(b.address) || '(no address)',
    priceRaw: price, price: /\$/.test(price) ? num(price) : null, roomsRaw: s(b.beds), rooms: num(b.beds), bathsRaw: s(b.baths), baths: num(b.baths),
    miRaw: s(b.mi), mi: num(b.mi), pri: '', shared: '', yard: ynm(b.yard), basement: ynm(b.basement), notes: s(b.why), saved: !!b.saved, added: s(b.added), moveRaw: /^\d{4}-\d{2}-\d{2}$/.test(s(b.avail)) ? s(b.avail) : '',
  };
}
// An agent's listing shaped like a bot find: Manny's from rennit.nyc (KV "manny", scripts/manny-scan.mjs), Mike's from nooklyn.com (KV "mike",
// scripts/mike-scan.mjs). Its id is "rn" or "nk" + the site's own id, so it never collides with a Zillow ID; photos and map spot go in extra under that id.
function agentListing(b, agent) {
  const rid = String(b?.id || '').match(/^\d+$/)?.[0];
  if (!rid) return null;
  const s = (v) => (v == null ? '' : String(v)), A = AGENTS[agent], id = A.id + rid;
  const price = +b.price > 0 ? '$' + Math.round(+b.price).toLocaleString('en-US') + '/mo' : '';
  extra[id] = { ...extra[id], photos: Array.isArray(b.photos) ? b.photos.filter((u) => A.photo.test(u)) : [], lat: parseFloat(b.lat), lng: parseFloat(b.lng) };
  return {
    id, zpid: id, bot: true, all: true, agent, link: A.page.test(s(b.link)) ? s(b.link) : '',
    address: s(b.address) || '(no address)', priceRaw: price, price: price ? num(price) : null, roomsRaw: b.beds === 0 ? 'Studio' : s(b.beds), rooms: num(b.beds),
    bathsRaw: s(b.baths), baths: num(b.baths), miRaw: s(b.mi), mi: num(b.mi), pri: '', shared: '', yard: '', basement: '', notes: s(b.why), saved: false, added: s(b.added), moveRaw: /^\d{4}-\d{2}-\d{2}$/.test(s(b.avail)) ? s(b.avail) : '',
  };
}
// A find's photos and map spot go in extra under its id. Zillow photo codes, or full https image URLs for a StreetEasy-only find;
// a StreetEasy-only find's own page is also its "View on StreetEasy" link.
function botExtra(l, b) {
  if (!extra[l.zpid]?.photos?.length) extra[l.zpid] = { ...extra[l.zpid], photos: Array.isArray(b.photos) ? b.photos.filter((h) => /^[a-f0-9]{32}$/.test(h) || /^https:\/\/[^\s"'<>]+$/.test(h)) : [], lat: parseFloat(b.lat), lng: parseFloat(b.lng) };
  const se = SE_ID.test(l.zpid) && l.link.match(/^https:\/\/streeteasy\.com(\/building\/[a-z0-9_\-\/]+)/)?.[1];
  if (se && !extra[l.zpid].se?.path) extra[l.zpid] = { ...extra[l.zpid], se: { ...extra[l.zpid].se, path: se } };
}
// Add a Cloudflare bot find to your list (or put it back).
function setMine(id, on) {
  const l = anyById(id);
  if (!l?.bot || isMine(l) === on) return;
  edits[id] = { ...edits[id], mine: on }; store.set('edits', edits);
  listings = on ? [...listings, l] : listings.filter((x) => x !== l);
  if (on) { bots = bots.filter((x) => x !== l); alls = alls.filter((x) => x !== l); } else if (l.all) alls = [...alls, l]; else bots = [...bots, l];
  if (on && !srcOn('mine')) keepShown.add(id); else keepShown.delete(id); // stays on this map (now as yours) until a reload
  rowCache.delete(id); cardCache.delete(id); miniCache.delete(id);
  const m = markers.get(id);
  if (m) {
    const open = m.isPopupOpen();
    if (open) m.closePopup();
    m.setIcon(pinIcon(l)); m.setPopupContent(popupHtml(l)); layoutPills();
    const pin = $('.pin', m.getElement());
    pin?.animate([{ transform: 'scale(.4)', opacity: 0.4 }, { transform: 'scale(1.25)', offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: EASE });
    if (open) m.openPopup();
  }
  renderHeader(); renderList(); renderBoard(); renderMini(); syncMarkers(); // syncMarkers: the Mine/Bot switch or a filter may now hide it
  if (prefs.view === 'inq') renderInq(true);
  if (!inqCard.hidden && inqCard.dataset.id === id) openInqCard(id);
}
// Reviewed clears a StreetEasy flag on every device; Undo in the toast puts it back.
function markReviewed(id, on) {
  const l = [...listings, ...bots].find((x) => x.id === id);
  if (!l) return;
  edits[id] = { ...edits[id], reviewed: on }; store.set('edits', edits);
  const html = seNote(l);
  $$(`.senote[data-sid="${CSS.escape(id)}"]`).forEach((p) => { p.outerHTML = html; }); // in place, so an open popup keeps its photo
  const m = markers.get(id);
  if (m) { if (m.isPopupOpen()) m.once('popupclose', () => m.setPopupContent(popupHtml(l))); else m.setPopupContent(popupHtml(l)); }
  rowCache.delete(id); cardCache.delete(id); miniCache.delete(id);
  if (prefs.filters.rv?.length) { renderHeader(); renderList(); renderBoard(); renderMini(); syncMarkers(); } // drops out of (or back into) To check
  if (on) toast('Marked reviewed', () => markReviewed(id, false));
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-reviewed]');
  if (!b) return;
  e.stopPropagation();
  markReviewed(b.dataset.reviewed, true);
}, true);
// Dismiss (a bot find) and Remove (your listing) both set edits[id].dismissed, synced to every device. The item moves to
// `removed`: the Removed filter shows it with a Restore button, and Undo in the toast restores it straight away.
const fadeOut = [{ transform: 'none', opacity: 1 }, { transform: 'scale(.3)', opacity: 0 }];
function hideItem(id, msg) {
  const l = listings.find((x) => x.id === id) || bots.find((x) => x.id === id) || alls.find((x) => x.id === id);
  if (!l) return;
  edits[id] = { ...edits[id], dismissed: true }; store.set('edits', edits);
  listings = listings.filter((x) => x !== l); bots = bots.filter((x) => x !== l); alls = alls.filter((x) => x !== l); keepShown.delete(id);
  if (l.all && !isMine(l)) allsGone = [...allsGone, l]; else removed = [...removed, l]; // a Bot all match isn't listed under Dismissed
  rowCache.delete(id); cardCache.delete(id); miniCache.delete(id);
  const m = markers.get(id);
  if (m) {
    m.closePopup(); m.setPopupContent(popupHtml(l));
    const a = $('.pin', m.getElement())?.animate(fadeOut, { duration: 220, easing: EASE, fill: 'forwards' });
    const rm = () => { if (!isRemoved(l) || rmOn()) return; markerLayer.removeLayer(m); markers.delete(id); layoutPills(); }; // Undo during the fade keeps it
    if (a) a.onfinish = rm; else rm();
  }
  renderHeader(); renderList(); renderBoard(); renderMini();
  toast(msg, () => restoreItem(id, true));
}
function restoreItem(id, undo) {
  const l = removed.find((x) => x.id === id) || allsGone.find((x) => x.id === id);
  if (!l) return;
  edits[id] = { ...edits[id], dismissed: false }; store.set('edits', edits);
  removed = removed.filter((x) => x !== l); allsGone = allsGone.filter((x) => x !== l);
  if (isMine(l)) listings = [...listings, l]; else if (l.all) alls = [...alls, l]; else bots = [...bots, l];
  rowCache.delete(id); cardCache.delete(id); miniCache.delete(id);
  const m = markers.get(id), pin = m && $('.pin', m.getElement());
  if (m) { m.closePopup(); m.setPopupContent(popupHtml(l)); }
  if (pin) { pin.getAnimations().forEach((x) => x.cancel()); if (undo) pin.animate(fadeOut.slice().reverse(), { duration: 220, easing: EASE }); } // still fading out: grow it back
  renderHeader(); renderList(); renderBoard(); renderMini(); syncMarkers(); // under the Removed filter it leaves the view; otherwise it's back on the map
  if (!undo) toast('Restored', () => hideItem(id, isMine(l) ? 'Removed' : 'Dismissed'));
}
document.addEventListener('click', (e) => {
  const r = e.target.closest('[data-remove], [data-restore]');
  if (!r || Date.now() - lpAt < 900) return;
  e.stopPropagation();
  if (r.dataset.restore) restoreItem(r.dataset.restore); else hideItem(r.dataset.remove, 'Removed');
}, true);
const toastEl = document.createElement('div');
toastEl.className = 'toast'; toastEl.hidden = true; toastEl.setAttribute('role', 'status');
document.body.appendChild(toastEl);
let toastT = null;
function toast(msg, undo) {
  clearTimeout(toastT);
  toastEl.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">Undo</button>' : ''}`;
  toastEl.hidden = false;
  toastEl.animate([{ opacity: 0, transform: 'translate(-50%, 12px)' }, { opacity: 1, transform: 'translate(-50%, 0)' }], { duration: 220, easing: EASE });
  const hide = () => { const a = toastEl.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%, 12px)' }], { duration: 180, easing: EASE }); a.onfinish = () => { toastEl.hidden = true; }; };
  if (undo) $('button', toastEl).onclick = () => { clearTimeout(toastT); undo(); hide(); };
  toastT = setTimeout(hide, 6000);
}

/* Undo / redo: Cmd/Ctrl+Z, Shift+Cmd/Ctrl+Z (or Ctrl+Y), and the floating buttons. Covers every change you make to your
   listings, finds, board and places (edits / board / places): one step per action, since writes in the same moment count
   as one. Text fields keep their own typing undo. In memory only: a reload starts a fresh history. */
const HIST_KEYS = ['edits', 'board', 'places'], undoStack = [], redoStack = [];
let histStep = null, histOff = 0;
const rawStoreSet = store.set.bind(store), rawGet = (k) => localStorage.getItem(storageKey(k));
store.set = (k, v) => {
  if (HIST_KEYS.includes(k) && !histOff) {
    if (!histStep) {
      const step = histStep = {};
      queueMicrotask(() => { // drop a step that changed nothing; a new action clears redo
        histStep = null;
        if (Object.keys(step).every((key) => step[key] === rawGet(key))) return;
        undoStack.push(step); if (undoStack.length > 200) undoStack.shift();
        redoStack.length = 0; histBtns();
      });
    }
    if (!(k in histStep)) histStep[k] = rawGet(k);
  }
  rawStoreSet(k, v);
};
const quiet = (fn) => { histOff++; try { return fn(); } finally { histOff--; } }; // app-made writes (back on the market) aren't your actions
// Re-read edits / board / places and redraw everything from them, in place (no reload).
function reapply() {
  const all = [...new Set([...listings, ...removed, ...bots, ...alls, ...allsGone])], was = new Map(all.map((l) => [l.id, isMine(l)]));
  edits = store.get('edits', {}); board = store.get('board', {}); places = store.get('places', {}); setReplies(repLast); // a chat may have been filed under a place on another device
  all.forEach(refresh);
  listings = all.filter((l) => isMine(l) && !isRemoved(l));
  bots = all.filter((l) => !l.all && !isMine(l) && !isRemoved(l));
  alls = all.filter((l) => l.all && !isMine(l) && !isRemoved(l));
  allsGone = all.filter((l) => l.all && !isMine(l) && isRemoved(l));
  removed = all.filter((l) => isRemoved(l) && !(l.all && !isMine(l)));
  rowCache.clear(); cardCache.clear(); miniCache.clear(); closeChipPop();
  for (const l of all) {
    const m = markers.get(l.id);
    if (!m) continue;
    if (was.get(l.id) !== isMine(l)) { markerLayer.removeLayer(m); markers.delete(l.id); } // a find became yours (or back): new pin shape
    else updateMarker(l);
  }
  renderAll(); renderPlaces(); syncMarkers(); h3d?.refresh(); eachPlace((p) => p.refresh()); if (prefs.view === 'buy') buy?.refresh(); if (prefs.view === 'wifi') wifi?.refresh(); if (prefs.view === 'projector') projector?.refresh();
}
// Going back to an older copy must un-set, not delete, what the step added: sync never deletes, so a missing field would come
// back from the other device. Edits fields go to null, a place to { gone: true }, a board grouping to null.
function unsetAdded(k, prev, cur) {
  const out = { ...prev };
  for (const id in cur) {
    if (!(id in out)) out[id] = k === 'places' ? { gone: true } : k === 'board' ? null : Object.fromEntries(Object.keys(cur[id] || {}).map((f) => [f, null]));
    else if (k === 'edits' && cur[id] && out[id]) for (const f in cur[id]) if (!(f in out[id])) out[id] = { ...out[id], [f]: null };
  }
  return out;
}
// In the 3D tabs a change of view is a step too (moving around, View / Edit / Walk, the switches). Those only count while their place
// is on screen, and only they do where nothing can be edited (View and Walk).
let alongside = []; // where the other places were when a room picked in one took them along
function viewStep(id, view) { undoStack.push({ id, view, also: alongside }); alongside = []; if (undoStack.length > 200) undoStack.splice(Math.max(0, undoStack.findIndex((s) => s.view)), 1); histBtns(); }
const lookOnly = () => document.body.matches('.h3dmode.h3walk');
const nextStep = (l) => l.findLastIndex((s) => (s.view ? shownPanes().includes(s.id) && !!place3d(s.id) : !lookOnly()));
function histGo(from, to, msg, saved) { // saved: the newest change to what is saved, whatever was looked at since
  const i = saved ? from.findLastIndex((s) => !s.view) : nextStep(from); if (i < 0) return;
  const [step] = from.splice(i, 1);
  if (step.view) { usePlace(step.id); const p = place3d(step.id); const also = (step.also || []).filter((x) => shownPanes().includes(x.id) && place3d(x.id)); to.push({ id: step.id, view: p.view(), also: also.map((x) => ({ id: x.id, view: place3d(x.id).view() })) }); p.goView(step.view); for (const x of also) place3d(x.id).goView(x.view); histBtns(); return; }
  const back = {}, parse = (v) => { try { return JSON.parse(v) || {}; } catch { return {}; } };
  quiet(() => { for (const k in step) { back[k] = rawGet(k); store.set(k, unsetAdded(k, parse(step[k]), parse(back[k]))); } });
  to.push(back);
  reapply(); histBtns(); toast(msg);
}
const undo = (saved) => { h3d?.flush(); eachPlace((p) => p.flush()); queueMicrotask(() => histGo(undoStack, redoStack, 'Undone', saved === true)); }; // after the step that flush just made is on the stack
const redo = () => histGo(redoStack, undoStack, 'Redone');
document.addEventListener('keydown', (e) => {
  if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
  const k = e.key.toLowerCase();
  if (k !== 'z' && k !== 'y') return;
  if (e.target.closest?.('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return; // typing undo stays the field's own
  if (document.querySelector('dialog[open]')) return;
  e.preventDefault();
  if (k === 'y' || e.shiftKey) redo(); else undo();
});
const histBar = document.createElement('div');
histBar.className = 'histbar'; histBar.setAttribute('role', 'toolbar'); histBar.setAttribute('aria-label', 'Undo and redo');
const mac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent), modKey = mac ? '\u2318' : 'Ctrl+';
histBar.innerHTML = `<button type="button" data-h="undo" aria-label="Undo" title="Undo (${modKey}Z)"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/></svg></button>`
  + `<button type="button" data-h="redo" aria-label="Redo" title="Redo (${mac ? '\u21e7\u2318Z' : 'Ctrl+Y'})"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/></svg></button>`;
document.body.appendChild(histBar);
histBar.addEventListener('click', (e) => { const b = e.target.closest('button[data-h]'); if (b && !b.disabled) (b.dataset.h === 'undo' ? undo : redo)(); });
function histBtns() {
  $('[data-h="undo"]', histBar).disabled = nextStep(undoStack) < 0;
  $('[data-h="redo"]', histBar).disabled = nextStep(redoStack) < 0;
}
histBtns();
document.addEventListener('click', (e) => {
  const d = e.target.closest('[data-dismiss]');
  if (d && Date.now() - lpAt < 900) return; // a long-press just opened the menu: that release isn't a tap
  if (d) { e.stopPropagation(); hideItem(d.dataset.dismiss, 'Dismissed'); }
}, true);
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-adopt], [data-unadopt]');
  if (!a || Date.now() - lpAt < 900) return;
  e.stopPropagation();
  setMine(a.dataset.adopt || a.dataset.unadopt, !!a.dataset.adopt);
}, true);

/* ---------- Places: friends' homes, bars, anything. Just icons on the map (hover shows the name).
   Right-click or long-press an icon to edit or delete it. Saved in ah.places and synced like edits; a delete leaves { gone: true }
   so sync can't bring it back. ---------- */
const PTYPE = { friend: '🏠', bar: '🍺', club: '🎉', food: '🍴', other: '⭐' };
// Tap a place: a label with its name, address and an Edit button (tap the map to hide it). On a computer, hovering shows just the name.
const canHover = matchMedia('(hover: hover)').matches;
let placeTip = null, placeTipFor = null;
function showPlaceTip(id, m) {
  const p = places[id]; if (!p || !map) return;
  m.closeTooltip();
  placeTip ||= L.tooltip({ direction: 'top', offset: [0, -14], className: 'placetip sticky', opacity: 1, interactive: true });
  placeTip.setContent(`<b>${PTYPE[p.type] || PTYPE.other} ${esc(p.name || p.addr || 'Place')}</b>${p.name && p.addr ? `<span>${esc(p.addr)}</span>` : ''}<button type="button" class="pt-edit" data-pedit="${esc(id)}">Edit</button>`);
  map.openTooltip(placeTip, m.getLatLng()); placeTipFor = id;
}
const hidePlaceTip = () => { if (placeTip && map) map.closeTooltip(placeTip); placeTipFor = null; };
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-pedit]'); if (!b) return;
  e.stopPropagation(); hidePlaceTip(); openPlace(b.dataset.pedit);
}, true);
let places = store.get('places', {}), placeLayer = null, placeFor = null;
function renderPlaces() {
  if (!placeLayer) return;
  hidePlaceTip();
  layoutPills();
  placeLayer.clearLayers();
  for (const [id, p] of Object.entries(places)) {
    if (!p || p.gone || !Number.isFinite(p.lat) || !Number.isFinite(p.lng)) continue;
    const m = L.marker([p.lat, p.lng], { zIndexOffset: -500, keyboard: false, alt: p.name || p.addr || 'Place',
      icon: L.divIcon({ className: '', iconSize: [28, 28], iconAnchor: [14, 14], html: `<span class="placepin in" data-place="${esc(id)}">${PTYPE[p.type] || PTYPE.other}</span>` }) });
    if (canHover) m.bindTooltip(`<b>${esc(p.name || p.addr || 'Place')}</b>`, { direction: 'top', offset: [0, -14], className: 'placetip', opacity: 1 });
    m.on('click', () => { if (lpDone) { lpDone = false; return; } if (placeTipFor === id) hidePlaceTip(); else showPlaceTip(id, m); });
    m.on('mouseover', () => { if (placeTipFor === id) m.closeTooltip(); }); // the full label is already open
    m.on('contextmenu', (e) => { L.DomEvent.preventDefault(e.originalEvent); openPlace(id); });
    m.addTo(placeLayer);
    const el = m.getElement(); // touch: long-press opens the editor (Leaflet only does this itself on some browsers)
    let t = null, lpDone = false;
    el.addEventListener('pointerdown', (e) => { lpDone = false; if (e.pointerType !== 'mouse') t = setTimeout(() => { t = null; lpDone = true; m.closeTooltip(); openPlace(id); }, 500); });
    ['pointerup', 'pointercancel', 'pointermove'].forEach((ev) => el.addEventListener(ev, (e) => { if (ev !== 'pointermove' || Math.abs(e.movementX) + Math.abs(e.movementY) > 6) clearTimeout(t); }));
  }
}
const pdlg = $('#place-dlg'), pform = $('form', pdlg);
let ptype = 'friend', pClosing = false, ppos = null; // ppos: coordinates of the last picked suggestion
/* Search as you type. Name: businesses and spots near the park (OpenStreetMap via Photon). Address: NYC addresses (NYC Planning GeoSearch).
   Arrow keys + Enter or a click picks one; picking a business fills its address and kind too. */
const KIND = { bar: 'bar', pub: 'bar', biergarten: 'bar', nightclub: 'club', restaurant: 'food', cafe: 'food', fast_food: 'food', bakery: 'food', ice_cream: 'food' };
const title1 = (s) => s.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()).replace(/\bNy\b/g, 'NY');
const SUGG = {
  name: async (q, sig) => {
    const j = await (await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=8&lat=40.7032&lon=-73.9239&location_bias_scale=0.2&zoom=12`, { signal: sig })).json();
    return (j.features || []).filter((f) => f.properties.state === 'New York' && f.properties.name).slice(0, 5).map((f) => {
      const p = f.properties, addr = [[p.housenumber, p.street].filter(Boolean).join(' '), p.district || p.city].filter(Boolean).join(', ');
      return { main: p.name, sub: addr || p.osm_value, name: p.name, addr: addr || p.name, type: KIND[p.osm_value], lat: f.geometry.coordinates[1], lng: f.geometry.coordinates[0] };
    });
  },
  addr: async (q, sig) => {
    const j = await (await fetch(`https://geosearch.planninglabs.nyc/v2/autocomplete?text=${encodeURIComponent(q)}`, { signal: sig })).json();
    const seen = new Set();
    return (j.features || []).map((f) => ({ label: title1(f.properties.label.replace(/, USA$/, '')), c: f.geometry.coordinates }))
      .filter((x) => !seen.has(x.c + '') && seen.add(x.c + '')).slice(0, 5)
      .map((x) => ({ main: x.label.split(', ')[0], sub: x.label.split(', ').slice(1).join(', '), addr: x.label, lat: x.c[1], lng: x.c[0] }));
  },
};
for (const f of ['name', 'addr']) {
  const inp = pform[f], box = document.createElement('div');
  box.className = 'sugg'; box.hidden = true; box.setAttribute('role', 'listbox'); box.id = 'sugg-' + f;
  inp.closest('.fld').appendChild(box);
  inp.setAttribute('role', 'combobox'); inp.setAttribute('aria-autocomplete', 'list'); inp.setAttribute('aria-controls', box.id); inp.setAttribute('aria-expanded', 'false');
  let items = [], hi = -1, ctl = null, t = null;
  const show = () => {
    box.hidden = !items.length;
    inp.setAttribute('aria-expanded', String(!box.hidden));
    if (hi >= 0) inp.setAttribute('aria-activedescendant', `${box.id}-${hi}`); else inp.removeAttribute('aria-activedescendant');
    box.innerHTML = items.map((it, i) => `<button type="button" role="option" id="${box.id}-${i}" aria-selected="${i === hi}" class="${i === hi ? 'hi' : ''}" data-i="${i}"><b>${esc(it.main)}</b><span>${esc(it.sub || '')}</span></button>`).join('');
  };
  const hide = () => { items = []; hi = -1; show(); };
  const pick = (it) => {
    if (it.name && (f === 'name' || !pform.name.value.trim())) pform.name.value = it.name;
    pform.addr.value = it.addr; ppos = { lat: it.lat, lng: it.lng, addr: it.addr };
    if (it.type) { ptype = it.type; setSeg($('#seg-ptype'), 'y', ptype); }
    $('[data-err="addr"]', pdlg).textContent = ''; pform.addr.removeAttribute('aria-invalid');
    hide();
  };
  inp.addEventListener('input', () => {
    clearTimeout(t); ctl?.abort();
    const q = inp.value.trim();
    if (q.length < 3) return hide();
    t = setTimeout(async () => {
      ctl = new AbortController();
      try { items = await SUGG[f](q, ctl.signal); hi = -1; if (document.activeElement === inp) show(); } catch { /* typing on, or offline: Save still looks the address up */ }
    }, 220);
  });
  inp.addEventListener('keydown', (e) => {
    if (box.hidden) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); hi = e.key === 'ArrowDown' ? (hi + 1 >= items.length ? -1 : hi + 1) : (hi <= -1 ? items.length - 1 : hi - 1); show(); }
    else if (e.key === 'Enter' && hi >= 0) { e.preventDefault(); pick(items[hi]); }
    else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); hide(); }
  });
  box.addEventListener('pointerdown', (e) => e.preventDefault()); // keep focus in the field
  box.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) pick(items[+b.dataset.i]); });
  inp.addEventListener('blur', () => setTimeout(hide, 120));
}
let pGen = 0; // bumps whenever the dialog opens or closes
function openPlace(id) {
  pGen++;
  const p = id ? places[id] : null;
  placeFor = id;
  $('#pl-title').textContent = p ? 'Edit place' : 'Add a place';
  pform.name.value = p?.name || ''; pform.addr.value = p?.addr || '';
  ptype = p?.type || 'friend'; setSeg($('#seg-ptype'), 'y', ptype);
  $('#pl-del').hidden = !p;
  $('[data-err="addr"]', pdlg).textContent = ''; pform.addr.removeAttribute('aria-invalid');
  $('#pl-save').disabled = false; $('#pl-save').textContent = 'Save';
  ppos = null;
  pdlg.showModal();
  pform.name.focus();
}
function closePlace() {
  if (pClosing || !pdlg.open) return;
  pClosing = true; pGen++; pdlg.classList.add('closing');
  pdlg.addEventListener('animationend', () => { pdlg.close(); pdlg.classList.remove('closing'); pClosing = false; }, { once: true });
}
const savePlaces = () => { store.set('places', places); renderPlaces(); };
$('#seg-ptype').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { ptype = b.dataset.y; setSeg($('#seg-ptype'), 'y', ptype); } });
$('#pl-cancel').addEventListener('click', closePlace);
pdlg.addEventListener('cancel', (e) => { e.preventDefault(); closePlace(); });
pdlg.addEventListener('click', (e) => { if (e.target === pdlg) closePlace(); });
$('#pl-del').addEventListener('click', () => { if (placeFor) { places[placeFor] = { gone: true }; savePlaces(); } closePlace(); });
pform.addEventListener('submit', async (e) => {
  e.preventDefault();
  const gen = pGen;
  const name = pform.name.value.trim(), addr = pform.addr.value.trim(), old = placeFor && places[placeFor], err = $('[data-err="addr"]', pdlg);
  const bad = (m) => { err.textContent = m; pform.addr.setAttribute('aria-invalid', 'true'); pform.addr.focus(); };
  if (!addr) return bad('Type an address');
  let pos = ppos && ppos.addr === addr ? { lat: ppos.lat, lng: ppos.lng } : old && old.addr === addr ? { lat: old.lat, lng: old.lng } : null;
  if (!pos) {
    $('#pl-save').disabled = true; $('#pl-save').textContent = 'Finding…';
    for (const q of [addr, addr + ', Brooklyn, NY']) { // bare street addresses usually mean Brooklyn
      try {
        const j = await (await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(q)}`, { headers: { Accept: 'application/json' } })).json();
        if (j[0]) { pos = { lat: +j[0].lat, lng: +j[0].lon }; break; }
      } catch { break; }
    }
    $('#pl-save').disabled = false; $('#pl-save').textContent = 'Save';
    if (gen !== pGen) return; // cancelled, or another place opened, while the address was being looked up
    if (!pos) return bad("Couldn't find that address. Try adding the city.");
  }
  const id = placeFor || 'p' + Date.now().toString(36);
  places[id] = { name, addr, type: ptype, ...pos };
  savePlaces(); closePlace();
  if (map && !map.getBounds().contains([pos.lat, pos.lng])) map.flyTo([pos.lat, pos.lng], Math.max(map.getZoom(), 15), { duration: 0.8 });
});

/* ---------- Data loading ---------- */
function renderAll() {
  placeNames();
  renderHeader(); renderList(); renderBoard(); renderMap();
  if (prefs.view === 'inq') renderInq(true);
}

const addDialog = $('#add-dlg'), addForm = $('form', addDialog), addFields = addForm.elements;
const addDetails = $('.add-details', addDialog), addSave = $('#add-save'), addError = $('#add-error');
let pendingSource = null, savingListing = false;
/* Fill the form from the listing itself. Zillow blocks the site's server, so the request goes to Evan's PC/Mac
   (scripts/lookup-helper.mjs), which reads the page and answers within seconds. Fields you've typed in are never overwritten. */
const addStatus = $('#add-status');
let lookupGen = 0;
const touched = new Set();
['address', 'price', 'rooms', 'baths', 'yard', 'basement', 'notes'].forEach((n) => addFields[n].addEventListener('input', () => touched.add(n)));
const setStatus = (msg, kind = '') => { addStatus.hidden = !msg; addStatus.textContent = msg; addStatus.className = 'add-status' + (kind ? ' ' + kind : ''); };
function guessFromText(desc) {
  const sentences = desc.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+/);
  const yardRe = /\b(back ?yard|yard|garden|patio|courtyard|outdoor space|terrace)\b/i;
  const hit = sentences.find((x) => yardRe.test(x));
  const yard = !hit ? '' : /\bprivate\b[^.]{0,30}\b(back ?yard|yard|garden|patio|outdoor)/i.test(desc) || /\bback ?yard\b/i.test(hit) && !/\bshared\b/i.test(hit) ? 'Yes' : 'Maybe';
  const basement = /\b(basement|cellar)\b/i.test(desc) ? 'Maybe' : '';
  const quote = hit ? `Listing says: "${hit.length > 220 ? hit.slice(0, 217) + '…' : hit}"` : '';
  return { yard, basement, quote };
}
function applyLookup(r, site) {
  const put = (n, v) => { if (v != null && v !== '' && !touched.has(n)) addFields[n].value = v; };
  put('address', r.address); put('price', r.price != null ? String(r.price) : ''); put('rooms', r.beds != null ? String(r.beds) : ''); put('baths', r.baths != null ? String(r.baths) : '');
  const g = guessFromText(r.desc || '');
  put('yard', g.yard); put('basement', g.basement); put('notes', g.quote);
  const off = r.status && !/FOR_RENT|FOR_SALE/.test(r.status);
  setStatus(off ? `Filled in from Zillow. Heads up: Zillow lists it as ${r.status.replace(/_/g, ' ').toLowerCase()}.` : 'Filled in from Zillow. Check it, then save.', off ? 'warn' : 'ok');
  if (site === 'StreetEasy' && !off) setStatus('Filled in from the same apartment on Zillow. Check it, then save.', 'ok');
}
async function startLookup(source) {
  const gen = ++lookupGen;
  setStatus('Looking it up on your computer…', 'busy');
  try {
    let r = await (await fetch('/api/lookup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: source.url }) })).json();
    for (let i = 0; r.state === 'pending' && i < 25; i++) { // about 30 seconds
      await new Promise((ok) => setTimeout(ok, 1200));
      if (gen !== lookupGen) return;
      r = await (await fetch(`/api/lookup/${encodeURIComponent(source.id)}`, { cache: 'no-store' })).json();
    }
    if (gen !== lookupGen) return;
    if (r.state === 'done' && !r.error) applyLookup(r, source.site);
    else setStatus(r.error ? (/answered (403|429)|robot check/.test(r.error) ? 'Zillow is turning away automatic reads right now. Fill in the rent, beds and baths; the photos come in on their own later.' : `Couldn't read it: ${r.error}. Fill in the details.`) : 'Your computers didn\'t answer (PC and Mac off or asleep?). Fill in the details.', 'warn');
  } catch { if (gen === lookupGen) setStatus('Couldn\'t reach the site to look it up. Fill in the details.', 'warn'); }
}
const sameSource = (listing, source) => listing.id === source.id
  || listingSource(listing.link)?.id === source.id
  || (source.site === 'StreetEasy' && `se:${streetEasyPath(listing)}` === source.id);

function closeAdd() {
  if (savingListing || addDialog.classList.contains('closing')) return;
  addDialog.classList.add('closing');
  const animation = addDialog.getAnimations().find((item) => item.animationName === 'dlg-out');
  const finish = () => { addDialog.close(); addDialog.classList.remove('closing'); };
  if (animation) animation.finished.then(finish, finish);
  else finish();
}

// Priority and sizes in the Add form: saved as your edits on the new listing ("?" / None = not set; sizes then come from the notes).
const addSegs = () => $$('.seg[data-add]', addForm);
addForm.addEventListener('click', (e) => { const b = e.target.closest('.seg[data-add] button'); if (b) setSeg(b.closest('.seg'), 'y', b.dataset.y); });
$('#add').addEventListener('click', () => {
  addForm.reset();
  addSegs().forEach((s) => setSeg(s, 'y', ''));
  pendingSource = null; lookupGen++; touched.clear(); setStatus('');
  addDetails.hidden = true;
  addSave.textContent = 'Review details';
  addError.textContent = '';
  addDialog.showModal();
  addFields.url.focus();
});
$('#add-cancel').addEventListener('click', closeAdd);
addDialog.addEventListener('cancel', (event) => { event.preventDefault(); closeAdd(); });
addDialog.addEventListener('click', (event) => { if (event.target === addDialog) closeAdd(); });
addFields.url.addEventListener('input', (event) => {
  pendingSource = null; lookupGen++; setStatus('');
  addDetails.hidden = true;
  addSave.textContent = 'Review details';
  addFields.url.removeAttribute('aria-invalid');
  addError.textContent = '';
  // A pasted (or dropped / autofilled) link goes straight to the details, which fill themselves in. Typing letter by letter waits
  // for Review details, or a half-typed link like ".../building/1" would jump ahead and the rest of the typing would land in Address.
  if (event.inputType !== 'insertText' && event.inputType !== 'deleteContentBackward' && listingSource(addFields.url.value)) addForm.requestSubmit();
});
addForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (savingListing) return;
  const showError = (message, field) => {
    addError.textContent = message;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  };
  addError.textContent = '';
  const source = listingSource(addFields.url.value);
  if (!source) return showError('Paste a full Zillow home or StreetEasy listing link.', addFields.url);
  if (listings.some((listing) => sameSource(listing, source))) return showError('This listing is already on your list.', addFields.url);
  const gone = removed.find((listing) => sameSource(listing, source));
  if (gone) { closeAdd(); restoreItem(gone.id); return; } // you removed it earlier: bring that one back (a new copy would stay hidden as removed)
  if (pendingSource?.id !== source.id) {
    const known = [...bots, ...alls].find((listing) => sameSource(listing, source));
    pendingSource = source;
    addFields.address.value = known?.address || source.address;
    addFields.price.value = known?.price ?? '';
    addFields.rooms.value = known?.roomsRaw || '';
    addFields.baths.value = known?.bathsRaw || '';
    addFields.yard.value = known?.yard || '';
    addFields.basement.value = known?.basement || '';
    addFields.notes.value = known?.notes || '';
    addDetails.hidden = false;
    addSave.textContent = 'Save listing';
    touched.clear();
    if (!known) startLookup(source); else setStatus('Filled in from the daily scan.', 'ok');
    if (!phoneMQ.matches) addFields.address.focus(); // phone: keep the keyboard down so the filled-in form is visible
    else document.activeElement?.blur?.();
    return;
  }
  if (!addFields.address.value.trim()) return showError('Enter the full listing address.', addFields.address);
  addFields.address.removeAttribute('aria-invalid');
  const data = Object.fromEntries(new FormData(addForm));
  const price = data.price.trim();
  if (price && !/^\$?\s*\d[\d,]*(?:\.\d{1,2})?(?:\/mo)?$/i.test(price)) return showError('Enter the monthly rent as a number.', addFields.price);
  addFields.price.removeAttribute('aria-invalid');
  for (const name of ['rooms', 'baths']) {
    if (data[name].trim() && !/^\d+(?:\.\d+)?$/.test(data[name].trim())) return showError('Enter a number or leave this field blank.', addFields[name]);
    addFields[name].removeAttribute('aria-invalid');
  }
  const amount = price.replace(/^\$\s*/, '').replace(/\/mo$/i, '');
  data.price = price ? '$' + (/^\d+$/.test(amount) ? Number(amount).toLocaleString('en-US') : amount) + '/mo' : '';
  data.url = source.url;
  savingListing = true;
  addFields.url.readOnly = true;
  addSave.disabled = true;
  addSave.textContent = 'Saving…';
  let saved;
  try {
    const response = await fetch('/api/listings', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(data),
    });
    const result = await response.json();
    if (!response.ok) return showError(result.error || 'Cloudflare could not save this listing.');
    saved = result;
  } catch {
    return showError('Could not reach Cloudflare. Check your connection and retry.');
  } finally {
    savingListing = false;
    addFields.url.readOnly = false;
    addSave.disabled = false;
    addSave.textContent = 'Save listing';
  }
  const listing = fromCloudListing(saved);
  const picked = Object.fromEntries(addSegs().map((s) => [s.dataset.add, $('.on', s)?.dataset.y || '']).filter(([, v]) => v));
  if (Object.keys(picked).length) { edits[listing.id] = { ...edits[listing.id], ...picked }; quiet(() => store.set('edits', edits)); }
  await withLookup(listing); // its photos and pin show right away, not only after a reload
  initListing(listing);
  justAdded.add(listing.id); // highlighted (gold New ring, tag and outline) until the page reloads
  const bot = [...bots, ...alls].find((item) => sameSource(item, source));
  if (bot) { bots = bots.filter((item) => item !== bot); alls = alls.filter((item) => item !== bot); miniCache.delete(bot.id); }
  listings = [...listings, listing];
  renderAll();
  closeAdd();
  // Undo of an add removes it (it lives on Cloudflare, so it moves to Removed); redo brings it back.
  undoStack.push({ edits: JSON.stringify({ ...edits, [listing.id]: { ...edits[listing.id], dismissed: true } }) }); redoStack.length = 0; histBtns();
  toast('Listing saved to Cloudflare');
  if (inMobilePreview) window.parent.postMessage('apartment-listing-saved', location.origin);
});

async function load() {
  if (loading) return;
  loading = true; renderHeader();
  try {
    // Load the original Cloudflare-hosted listings and the listings subsequently saved in KV.
    const [res, ex, botRaw, seRaw, added, , am, allRaw, seLinks, mannyRaw, inqRaw, repRaw, mikeRaw] = await Promise.all([ // the empty slot is /api/status (it sets zstatus itself)
      fetch('data/listings.csv', { cache: 'no-cache' }),
      fetch('data/extra.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({}))
        .then(async (j) => { await Promise.all(Object.keys(j).filter((z) => /^\d+$/.test(z)).map((z) => loadPlan(z, j[z]?.photos?.length || 0))); return j; }),
      fetch('api/bot', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []), // the site still works if the scan has never run
      fetch('data/streeteasy.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
      fetch('/api/listings', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []), // added listings are extras: the site still loads without them
      fetch('/api/status', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((j) => { zstatus = j && typeof j === 'object' ? j : {}; }),
      fetch('data/amenities.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})),
      fetch('api/bot-all', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []), // Bot all tab; also holds finds you added from it until the scan copies them into "bot"
      fetch('api/se-links', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : {})).catch(() => ({})), // StreetEasy page per listing, from the daily scan
      fetch('api/manny', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []), // Manny tab: rennit.nyc listings
      fetch('api/inquired', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []), // units you've messaged about
      fetch('api/replies', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []), // answers to those (email / text), shown on the Inquiries tab
      fetch('api/mike', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : [])).catch(() => []), // Mike: his Nooklyn profile and collections, still for rent
    ]);
    inquired = new Map((Array.isArray(inqRaw) ? inqRaw : []).filter((q) => q?.address).map((q) => [addrKey(q.address), q]));
    setReplies(repRaw);
    amen = am && typeof am === 'object' ? am : {};
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const next = toListings(await res.text());
    const initialIds = new Set(next.map((listing) => listing.id));
    for (const record of Array.isArray(added) ? added : []) if (!initialIds.has(record.id)) next.push(fromCloudListing(record));
    extra = ex;
    // Listings added through the form: photos and map position from the computer's lookup (KV lk:<zpid>), when there was one.
    // A StreetEasy add takes the Zillow ID the lookup found, so it gets Zillow's photos too.
    const addedIds = new Set((Array.isArray(added) ? added : []).map((r) => r.id));
    await Promise.all(next.filter((l) => addedIds.has(l.id)).map(withLookup));
    for (const [z, v] of Object.entries(seRaw || {})) if (v && typeof v === 'object') extra[z] = { ...extra[z], se: v };
    // The scan's StreetEasy lookup: the unit's page, or "none" when StreetEasy doesn't have it (then no guessed link either).
    for (const [z, v] of Object.entries(seLinks && typeof seLinks === 'object' ? seLinks : {})) {
      if (v === 'none') extra[z] = { ...extra[z], seNone: true };
      else if (/^\/building\/[a-z0-9_\-\/]+$/.test(v || '') && !extra[z]?.se?.path) extra[z] = { ...extra[z], se: { ...extra[z]?.se, path: v } };
    }
    next.forEach(initListing);
    // Existing listings win over duplicate bot finds but can still borrow their photos, coordinates and floor plans.
    // A Zillow find you added yourself is never hidden as a duplicate: its priority and tour are saved on that card (250 Menahan #2R).
    const have = new Set(next.flatMap((l) => (l.zpid && edits[l.zpid]?.mine !== true ? [l.id, l.zpid] : [l.id]))), found = [], withPlan = [];
    // Added listings get their floor plan the same way as bot finds: the nightly scan draws it into KV (fp:<zpid>, /api/fp/<zpid>).
    for (const l of next) if (addedIds.has(l.id) && l.zpid && extra[l.zpid]?.photos?.length && !plans[l.zpid]) withPlan.push(l.zpid);
    for (const b of Array.isArray(botRaw) ? botRaw : []) {
      const l = botListing(b);
      if (!l) continue;
      botExtra(l, b);
      takeAm(l.zpid, b);
      // Relisted: a find that shares most of its photos with one of your listings is that apartment back on Zillow under a new ID.
      // It doesn't get its own pin: your listing takes its link and rent (your own edits still win) and its market status.
      const was = !have.has(l.id) && !isMine(l) && relistOf(l, next);
      // Same rule as Bot all: merge only when yours went off market; while yours is for rent it's a sister unit reusing the photos, so just hide it.
      if (was) { if (!was.relist && offMarket(was)) { was.relist = l; was.base.link = l.link; if (l.priceRaw) was.base.price = l.priceRaw; } continue; }
      if (!plans[l.zpid]) withPlan.push(l.zpid);
      if (have.has(l.id)) continue;
      have.add(l.id);
      initListing(l); found.push(l);
    }
    // Bot all: every other match of the search, with the scan's AI check (yard, basement, dishwasher, laundry). No floor plans.
    const foundAll = [];
    for (const b of Array.isArray(allRaw) ? allRaw : []) {
      const l = botListing(b);
      if (!l || have.has(l.id)) continue;
      have.add(l.id); l.all = true;
      botExtra(l, b);
      takeAm(l.zpid, b); // dishwasher / washer-dryer from the scan's AI check
      // Duplicates (most photos shared) never get a second dot. If your listing went off market, it's that apartment relisted:
      // merge it in, like Bot filtered relists. If yours is still for rent, it's a sister unit reusing the photos: just hide it
      // (e.g. 28 Starr #4FF shows the same 5 photos as your 26 Starr #3FF).
      const was = !isMine(l) && relistOf(l, next);
      if (was) { if (!was.relist && offMarket(was)) { was.relist = l; was.base.link = l.link; if (l.priceRaw) was.base.price = l.priceRaw; } continue; }
      if (relistOf(l, found)) continue;
      initListing(l); foundAll.push(l);
    }
    for (const [raw, who] of [[mannyRaw, 'manny'], [mikeRaw, 'mike']]) for (const b of Array.isArray(raw) ? raw : []) { // no floor plans or AI check
      const l = agentListing(b, who);
      if (!l || have.has(l.id)) continue;
      have.add(l.id); initListing(l); foundAll.push(l);
    }
    await Promise.all(withPlan.map((z) => loadPlan(z, extra[z].photos.length, `api/fp/${z}`)));
    next.forEach(refresh); // listings that just borrowed bot photos
    // Back on the market: a removed listing whose Zillow status went off market and then back to for rent (the computer's status
    // check, about once a day) comes back once per return. backSeen remembers that return, so removing it again keeps it removed.
    backAgain = [];
    for (const l of [...next, ...found]) {
      const z = zstatus[l.zpid];
      if (!z?.back || !isRemoved(l) || !isMine(l) || edits[l.id]?.backSeen === String(z.back)) continue; // a dismissed find stays dismissed (see the Dismissed filter)
      edits[l.id] = { ...edits[l.id], dismissed: false, backSeen: String(z.back) };
      backAgain.push(l);
    }
    for (const l of next) { // relisted: a removed listing comes back once per relisting, same as above
      if (!l.relist || !isRemoved(l) || edits[l.id]?.relistSeen === l.relist.zpid) continue;
      edits[l.id] = { ...edits[l.id], dismissed: false, relistSeen: l.relist.zpid };
      backAgain.push(l);
    }
    if (backAgain.length) quiet(() => store.set('edits', edits));
    listings = [...next, ...found.filter(isMine), ...foundAll.filter(isMine)].filter((l) => !isRemoved(l)); // removed listings stay hidden (synced)
    removed = [...next, ...found, ...foundAll.filter(isMine)].filter(isRemoved);
    bots = found.filter((l) => !isMine(l) && edits[l.id]?.dismissed !== true); // dismissed finds stay hidden (synced)
    alls = foundAll.filter((l) => !isMine(l) && !isRemoved(l));
    allsGone = foundAll.filter((l) => !isMine(l) && isRemoved(l)); // dismissed Bot all matches: hidden, not under Dismissed
    keepShown.clear(); peek = null;
    rowCache.clear(); cardCache.clear(); miniCache.clear();
    updatedAt = new Date(); loadError = null;
  } catch (e) {
    loadError = e.message || 'network error';
  }
  loading = false;
  renderAll();
  if (backAgain.length) toast(backAgain.length === 1 ? `Back on the market: ${backAgain[0].address}` : `${backAgain.length} removed listings are back on the market`);
}
let backAgain = [];
$('#refresh').addEventListener('click', load);
$('#retry').addEventListener('click', load);

/* ---------- Init ---------- */
{
  const dialog = $('#mobile-preview'), frame = $('#mobile-preview-frame'), rotate = $('#rotate-mobile-preview');
  let refreshAfterPreview = false;
  const setOrientation = (landscape) => {
    dialog.classList.toggle('landscape', landscape);
    rotate.setAttribute('aria-pressed', String(landscape));
  };
  setOrientation(store.get('previewLandscape', false));
  $('#open-mobile-preview').addEventListener('click', () => {
    if (frame.dataset.live !== '1') {
      const url = new URL(location.href);
      url.searchParams.set('mobile-preview', '1');
      frame.src = url; frame.dataset.live = '1';
    }
    dialog.showModal();
  });
  rotate.addEventListener('click', () => {
    const next = !dialog.classList.contains('landscape');
    setOrientation(next);
    store.set('previewLandscape', next);
  });
  const close = () => {
    if (dialog.classList.contains('closing')) return;
    dialog.classList.add('closing');
    const finish = () => { dialog.close(); dialog.classList.remove('closing'); };
    const animation = dialog.getAnimations().find((item) => item.animationName === 'dlg-out');
    if (animation) animation.finished.then(finish, finish);
    else finish();
  };
  $('#close-mobile-preview').addEventListener('click', close);
  dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(); });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) close(); });
  addEventListener('storage', (event) => {
    if (dialog.open && ['ah.edits', 'ah.board', 'ah.places'].includes(event.key)) refreshAfterPreview = true;
  });
  addEventListener('message', (event) => {
    if (event.origin === location.origin && event.source === frame.contentWindow && event.data === 'apartment-listing-saved') refreshAfterPreview = true;
  });
  dialog.addEventListener('close', () => {
    frame.src = 'about:blank'; frame.dataset.live = ''; // a hidden preview would keep syncing and leave this page's copy stale
    if (!refreshAfterPreview) return;
    refreshAfterPreview = false;
    edits = store.get('edits', {});
    board = store.get('board', {});
    places = store.get('places', {});
    renderPlaces();
    load();
  });
}
new ResizeObserver(() => document.documentElement.style.setProperty('--bar-h', $('.bar').offsetHeight + 'px')).observe($('.bar'));
/* Drag the gap between the map and the list to resize the list (wide screens; phones use the bottom sheet). Saved per device.
   Double-click the gap to go back to the default; arrow keys work when it has focus. */
{
  const wrap = $('.mapwrap'), split = $('#msplit'), DEF = 380, MIN = 260, MAX = 760;
  const setW = (w, save) => {
    w = Math.round(Math.max(MIN, Math.min(w, MAX, (wrap.clientWidth || 9999) * 0.6)));
    wrap.style.setProperty('--listw', w + 'px'); split.setAttribute('aria-valuenow', w);
    if (save) store.set('listw', w);
  };
  setW(store.get('listw', DEF));
  let from = null; // { x, w } while dragging: the list follows the pointer 1:1 from where it was grabbed
  split.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    split.setPointerCapture(e.pointerId); e.preventDefault();
    from = { x: e.clientX, w: $('.maplist').offsetWidth };
    wrap.classList.add('sizing'); // no easing while the pointer is driving
  });
  split.addEventListener('pointermove', (e) => { if (from) setW(from.w + e.clientX - from.x); });
  const end = () => { if (!from) return; from = null; wrap.classList.remove('sizing'); setW($('.maplist').offsetWidth, true); };
  split.addEventListener('pointerup', end); split.addEventListener('pointercancel', end);
  split.addEventListener('dblclick', () => setW(DEF, true));
  split.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowLeft' ? -24 : e.key === 'ArrowRight' ? 24 : 0;
    if (d) { e.preventDefault(); setW($('.maplist').offsetWidth + d, true); }
  });
  split.setAttribute('aria-valuemin', MIN); split.setAttribute('aria-valuemax', MAX);
}
buildFilters();
setSeg($('#group-seg'), 'g', prefs.group);
prefs.view = viewAt() || (VIEW_ONLY ? 'h3d' : prefs.view); // a tab's link opens that tab; / opens the one you were on
showView(prefs.view, true);
addEventListener('popstate', () => { const v = viewAt() || 'map'; if (v !== prefs.view) showView(v, false, true); });
renderHeader();
load();

/* ---------- Feedback ----------
   A note + screenshot goes to /api/feedback; the Mac's feedback watcher builds it. No connection: it waits in this browser and sends later. */
store.set('owner', ''); // leftover from the short-lived owner link
const fbOpen = $('#fb-open'), fbDlg = $('#fb-dlg'), fbForm = $('form', fbDlg), fbBox = $('.fb-shot', fbDlg), fbSend = $('#fb-send');
let fbShot = null, fbGen = 0, fbClosing = false;
async function takeShot() {
  const { domToJpeg } = await import('https://unpkg.com/modern-screenshot@4.6.8/dist/index.mjs');
  const W = innerWidth, H = innerHeight;
  // Only what's on screen: the hidden List view, off-screen map tiles and this sheet are skipped. Copying the whole page froze the tab.
  const keep = (n) => {
    if (!(n instanceof Element) || n.tagName === 'HEAD' || n.tagName === 'STYLE') return true;
    if (n.hasAttribute('data-feedback-ignore')) return false;
    const r = n.getBoundingClientRect();
    if (!r.width && !r.height && !n.getClientRects().length) return n instanceof SVGElement; // display:none, except SVG <defs>/<path>
    return r.right > 0 && r.bottom > 0 && r.left < W && r.top < H;
  };
  let scale = Math.min(devicePixelRatio || 1, 2, 1400 / W), url = '';
  for (let i = 0; i < 6; i++) {
    url = await domToJpeg(document.body, { quality: 0.7, scale, width: W, height: H, font: false, timeout: 6000, filter: keep });
    if (url.length < 1_900_000) return url;
    scale *= 0.75;
  }
  return null;
}
function openFeedback() {
  const gen = ++fbGen;
  fbShot = null; fbForm.text.value = ''; fbForm.inc.checked = true; fbBox.classList.remove('off');
  $('[data-err="fbtext"]', fbDlg).textContent = ''; fbSend.disabled = false; fbSend.textContent = 'Send';
  fbBox.dataset.state = 'busy'; $('.fb-msg', fbBox).textContent = 'Taking screenshot…'; $('img', fbBox).removeAttribute('src');
  fbDlg.showModal(); fbForm.text.focus();
  Promise.race([takeShot(), new Promise((r) => setTimeout(() => r(null), 30000))]).catch(() => null).then((url) => {
    if (gen !== fbGen) return;
    fbShot = url;
    if (url) { $('img', fbBox).src = url; fbBox.dataset.state = 'ok'; }
    else { fbBox.dataset.state = 'fail'; $('.fb-msg', fbBox).textContent = 'No screenshot this time (the note still sends)'; }
  });
}
function closeFeedback() {
  if (fbClosing || !fbDlg.open) return;
  fbClosing = true; fbGen++; fbDlg.classList.add('closing');
  fbDlg.addEventListener('animationend', () => { fbDlg.close(); fbDlg.classList.remove('closing'); fbClosing = false; }, { once: true });
}
const fbOutbox = { get: () => store.get('fbOutbox', []), set: (v) => store.set('fbOutbox', v) };
async function postFeedback(note) {
  const r = await fetch('api/feedback', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(note) });
  if (!r.ok) throw Object.assign(new Error((await r.json().catch(() => ({}))).error || 'Could not send'), { final: r.status < 500, status: r.status });
}
let flushing = false;
async function flushFeedback() {
  if (flushing) return;
  flushing = true;
  let sent = 0;
  try {
    let box = fbOutbox.get();
    while (box.length && navigator.onLine) {
      try { await postFeedback(box[0]); sent++; } catch (e) { if (!e.final || e.status === 429) break; } // 429 = today's cap: keep it for tomorrow
      box = box.slice(1); fbOutbox.set(box);
    }
  } finally { flushing = false; }
  if (sent) toast(sent === 1 ? 'Saved feedback sent' : `${sent} saved notes sent`);
}
fbOpen.addEventListener('click', openFeedback);
$('#fb-cancel').addEventListener('click', closeFeedback);
fbDlg.addEventListener('cancel', (e) => { e.preventDefault(); closeFeedback(); });
fbDlg.addEventListener('click', (e) => { if (e.target === fbDlg) closeFeedback(); });
fbForm.inc.addEventListener('change', () => fbBox.classList.toggle('off', !fbForm.inc.checked));
fbForm.text.addEventListener('keydown', (e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); fbForm.requestSubmit(); } });
fbForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = fbForm.text.value.trim(), err = $('[data-err="fbtext"]', fbDlg);
  if (!text) { err.textContent = 'Write what to change'; fbForm.text.focus(); return; }
  const note = { text, screenshot: fbForm.inc.checked ? fbShot : null, context: { view: prefs.view, w: innerWidth, h: innerHeight, ua: navigator.userAgent.slice(0, 200) } };
  fbSend.disabled = true; fbSend.textContent = 'Sending…';
  try { await postFeedback(note); closeFeedback(); toast(text.startsWith('$') ? 'Sent, held for your OK' : 'Sent. It will be built on its own'); }
  catch (e2) {
    if (e2.final) { err.textContent = e2.message; fbSend.disabled = false; fbSend.textContent = 'Send'; return; }
    const box = fbOutbox.get();
    try { localStorage.setItem(storageKey('fbOutbox'), JSON.stringify([...box, note])); } catch { fbOutbox.set([...box, { ...note, screenshot: null }]); } // full storage: keep the note, drop the picture
    closeFeedback(); toast('No connection. Saved; it sends when you are back online');
  }
});
addEventListener('online', flushFeedback);
flushFeedback();
