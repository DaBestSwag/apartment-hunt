// "14H Buy" tab. List: everything in the 14 Harrison 3D model with its size, what still has to be bought, how close a match must be
// and the most to pay. Inquiry: listings found for each thing, how far off their size is, and where the conversation stands.
// Saved in the site's shared edits as edits.buy, one JSON string per record ("" or null = gone):
//   g:<object id>  { s: need|have|bought|skip, m: max price each, t: 5|10|20, p: 1-4 }   settings of a thing (identical objects share one record). Without an s it is Skip, or Need once it has a P1 to P4
//   c:<id>         { n, w, d, h, q }                                             something to buy that isn't in the 3D model
//   l:<id>         { g, n, u, p, w, d, a, f, s }                                 a listing: for which object, title, link, price, size, area, fit note, status
// Listings found by the Marketplace search live apart from the shared edits (KV "buy.finds", /api/buy-finds, see scripts/BUY-SCAN.md), so there can be
// thousands: { sheets: [{ id, c: columns, r: rows }], list: [{ no, c: kind of thing, n, p, a, w, d, i: [sheet, position], seen, gone, sv: 1 = saved on Facebook }] }. What you do with one
// (status, delete, save, star) is a small l:m<no> record on top: { s, sv, star } or { x: 1 }. sv there (1 or 0) wins over the find's own.
// The site is public: no seller names, phone numbers or messages belong in here.
import { START, LOCKED } from './h3d-items.js';
import { roomAt, intoRoom } from './h3d-fit.js';

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EASE = 'cubic-bezier(.2,.8,.2,1)', rnd = (v) => Math.round(v * 2) / 2, money = (v) => '$' + Math.round(v).toLocaleString('en-US');
const ft = (v) => { const t = Math.round(v), f = Math.floor(t / 12); return `${f}′${t - f * 12}″`; };
const STATES = [['need', 'Need'], ['have', 'I have it'], ['bought', 'Bought'], ['skip', 'Skip']], TIERS = [[5, 'Close'], [10, 'Near'], [20, 'Loose']];
const STEPS = [['found', 'Found'], ['pick', 'Picked'], ['sent', 'Messaged'], ['reply', 'Replied'], ['pickup', 'Pickup set'], ['bought', 'Bought'], ['pass', 'Passed'], ['gone', 'No longer available']];
const KINDS = [ // in this order; the first whose shapes hold the object
  ['Couches', 'sofa sectional consolesectional reclinesectional armchair ottoman patiosofa patiosectional patiochair lounge'],
  ['Tables and counters', 'table round plastic island desk ldesk deskset standing counter picnic'],
  ['Chairs', 'chair foldchair foldedchair chairstack office stool bench barchair beanbag cushion campchair adirondack'],
  ['Beds and storage', 'bed softbed bunk dresser wardrobe shelf cubes wire console shoerack rack nightstand cart ledge trunk filecab safe coattree overtoilet suitcase'],
  ['TV and games', 'tv foosball pool pingpong beerpong poker airhockey multigame arcade darts hoop cornhole blocktower keg'],
  ['Outdoor', 'grill firepit hammock cooler umbrella patioheater planterbox hottub kiddiepool torch propane wheelie hosereel'],
  ['Electronics and appliances', 'tvstandup screen laptop keyboard soundbar subwoofer satellite partyspeaker projector projstand tvcart tvarm microwave airfryer minifridge fridge dishwasher induction griddle washer ac boxfan towerfan standfan heater windowac purifier dehumidifier humidifier watercooler gameconsole gamepad pc router printer powerstrip headphones turntable djdeck micstand guitar guitaramp piano tripod softbox blender standmixer ricecooker multicooker toasteroven deepfryer icemaker'],
  ['Lights and decor', 'lamp sconce globe rug roundrug plant mirror wallmirror roundmirror tablelamp desklamp frame gallery clock alarmclock curtains blinds vase candles whiteboard pegboard neon partylight'],
  ['Gym and bikes', 'dumbbells dbrack kettlebell yogaroll weightbench flatbench benchpress exbike treadmill walkpad elliptical rower stairclimber punchbag bicycle skateboard barbell ezbar wplate adjdumbbells kbrack platetree barholder powerrack squatstand smith cable latpull legpress powertower pullupbar plyobox medball exball foamroller abwheel jumprope bands aerostep pushupbars battlerope'],
  ['Bathroom and cleaning', 'tproll tpstand plunger toiletbrush towelbar towels brushcup toiletries soappump medcabinet scale showercurtain stickvac robovac broom mopbucket detergent spray ironing stepladder extinguisher toolbox movingbox bin minibin hamper basket airer'],
];
/* What counts as the same kind of thing when looking for listings: one group in Inquiry each. The first test that fits wins; anything else is its own group. */
export const CATS = [
  ['sectional', 'Couches', (t) => /^(sofa|(console|recline)?sectional)$/.test(t.s)], ['outsectional', 'Outdoor sectionals', (t) => t.s === 'patiosectional'], ['outsofa', 'Outdoor sofas', (t) => t.s === 'patiosofa'],
  ['console', 'Narrow tables', (t) => /^(table|island)$/.test(t.s) && t.d <= 12], ['kitchencart', 'Kitchen carts and counters', (t) => t.s === 'island'],
  ['coffee', 'Coffee tables', (t) => t.s === 'table' && /coffee/i.test(t.n)], ['outcoffee', 'Outdoor coffee and side tables', (t) => t.s === 'plastic' && /coffee|side/i.test(t.n)], ['foldtable', 'Plastic and folding tables', (t) => /^(plastic|foldedtable|tablestack)$/.test(t.s)],
  ['dintable', 'Dining tables', (t) => /^(table|round)$/.test(t.s)], ['dinchair', 'Dining chairs', (t) => t.s === 'chair'], ['foldchair', 'Folding chairs', (t) => /^(foldchair|foldedchair|chairstack)$/.test(t.s)], ['deskchair', 'Desk chairs', (t) => t.s === 'office'],
  ['desk', 'Desks', (t) => /desk/.test(t.s)], ['queenbed', 'Queen beds', (t) => t.s === 'bed' || t.s === 'softbed'], ['dresser', 'Dressers', (t) => t.s === 'dresser'], ['wallshelf', 'Wall shelves', (t) => t.s === 'ledge'],
  ['tv65', 'TVs', (t) => t.s === 'tv'], ['foosball', 'Foosball tables', (t) => t.s === 'foosball'], ['arcade', 'Arcade machines', (t) => t.s === 'arcade'], ['hoop', 'Basketball hoops', (t) => t.s === 'hoop'], ['grill', 'Gas grills', (t) => t.s === 'grill'], ['firepit', 'Fire pits', (t) => t.s === 'firepit'], ['cooler', 'Coolers', (t) => t.s === 'cooler'],
  ['minifridge', 'Mini fridges', (t) => /fridge/.test(t.s) && t.h < 50], ['dishwasher', 'Countertop dishwashers', (t) => t.s === 'dishwasher'], ['microwave', 'Microwaves', (t) => t.s === 'microwave'], ['airfryer', 'Air fryers', (t) => t.s === 'airfryer'], ['induction', 'Induction cooktops', (t) => t.s === 'induction'],
  ['projector', 'Projectors', (t) => t.s === 'projector'], ['screen', 'Projector screens', (t) => t.s === 'screen'], ['partyspeaker', 'Party speakers', (t) => t.s === 'partyspeaker'],
  ['floorlamp', 'Floor lamps', (t) => t.s === 'lamp'], ['sconce', 'Wall sconces', (t) => t.s === 'sconce'], ['hamper', 'Laundry hampers', (t) => t.s === 'hamper'], ['dishrack', 'Dish drying racks', (t) => t.s === 'dishrack'], ['trashcan', 'Trash cans', (t) => t.s === 'bin'], ['spicerack', 'Spice racks', (t) => t.s === 'spice'], ['panrack', 'Hanging pan racks', (t) => t.s === 'panrack'],
];
/* Miles from 14 Harrison Pl. Marketplace only names the town, so this is to the middle of it (a neighborhood when the listing names one). */
const HOME = [40.707, -73.933], AREAS = {
  'new york': [40.758, -73.985], 'manhattan': [40.758, -73.985], 'brooklyn': [40.665, -73.95], 'queens': [40.728, -73.795], 'bronx': [40.845, -73.865], 'staten island': [40.58, -74.15], 'bushwick': [40.696, -73.918], 'east williamsburg': [40.714, -73.933],
  'williamsburg': [40.714, -73.955], 'greenpoint': [40.73, -73.951], 'bed-stuy': [40.687, -73.942], 'crown heights': [40.668, -73.945], 'fort greene': [40.692, -73.974], 'midwood': [40.625, -73.961], 'coney island': [40.576, -73.97], 'west village': [40.736, -74.003],
  'upper east side': [40.774, -73.956], 'ridgewood': [40.704, -73.902], 'maspeth': [40.723, -73.912], 'middle village': [40.717, -73.877], 'glendale': [40.702, -73.88], 'long island city': [40.745, -73.948], 'sunnyside': [40.743, -73.92], 'woodside': [40.745, -73.903],
  'astoria': [40.764, -73.923], 'jackson heights': [40.756, -73.885], 'elmhurst': [40.738, -73.88], 'east elmhurst': [40.761, -73.865], 'corona': [40.747, -73.86], 'rego park': [40.726, -73.862], 'forest hills': [40.719, -73.845], 'kew gardens': [40.709, -73.83],
  'woodhaven': [40.689, -73.858], 'richmond hill': [40.699, -73.831], 'south richmond hill': [40.689, -73.82], 'ozone park': [40.677, -73.847], 'south ozone park': [40.673, -73.815], 'howard beach': [40.657, -73.836], 'jamaica': [40.702, -73.789], 'hollis': [40.712, -73.762],
  'st albans': [40.691, -73.765], 'saint albans': [40.691, -73.765], 'springfield gardens': [40.665, -73.762], 'rosedale': [40.662, -73.735], 'queens village': [40.719, -73.741], 'bellerose': [40.729, -73.717], 'fresh meadows': [40.734, -73.783], 'flushing': [40.759, -73.83],
  'college point': [40.787, -73.846], 'whitestone': [40.794, -73.818], 'bayside': [40.768, -73.777], 'little neck': [40.763, -73.732], 'oakland gardens': [40.74, -73.754], 'far rockaway': [40.603, -73.755], 'rockaway park': [40.58, -73.837], 'arverne': [40.592, -73.793],
  'kew gardens hills': [40.726, -73.82], 'cambria heights': [40.694, -73.738], 'glen oaks': [40.747, -73.711], 'bogota': [40.876, -74.03], 'island park': [40.604, -73.655], 'floral park': [40.724, -73.705], 'new hyde park': [40.735, -73.688], 'garden city': [40.727, -73.634], 'mineola': [40.749, -73.641], 'great neck': [40.8, -73.729], 'manhasset': [40.798, -73.7],
  'port washington': [40.826, -73.698], 'elmont': [40.701, -73.713], 'franklin square': [40.707, -73.676], 'valley stream': [40.664, -73.708], 'lynbrook': [40.655, -73.672], 'malverne': [40.679, -73.674], 'east rockaway': [40.642, -73.67], 'hewlett': [40.643, -73.696],
  'lawrence': [40.616, -73.73], 'woodmere': [40.632, -73.713], 'cedarhurst': [40.623, -73.724], 'oceanside': [40.639, -73.64], 'rockville centre': [40.659, -73.641], 'west hempstead': [40.705, -73.65], 'hempstead': [40.706, -73.619], 'uniondale': [40.7, -73.593],
  'baldwin': [40.656, -73.609], 'freeport': [40.658, -73.583], 'long beach': [40.588, -73.658], 'roosevelt': [40.679, -73.589], 'westbury': [40.756, -73.588], 'hicksville': [40.768, -73.525], 'merrick': [40.663, -73.552], 'east meadow': [40.714, -73.559],
  'levittown': [40.726, -73.514], 'yonkers': [40.931, -73.899], 'mount vernon': [40.913, -73.837], 'new rochelle': [40.911, -73.782], 'pelham': [40.91, -73.808], 'bronxville': [40.938, -73.832], 'eastchester': [40.955, -73.81], 'scarsdale': [40.989, -73.785],
  'larchmont': [40.928, -73.752], 'mamaroneck': [40.949, -73.733], 'white plains': [41.034, -73.763], 'jersey city': [40.72, -74.055], 'hoboken': [40.744, -74.032], 'weehawken': [40.77, -74.02], 'weehawk': [40.77, -74.02], 'union city': [40.768, -74.032],
  'west new york': [40.788, -74.014], 'north bergen': [40.804, -74.012], 'guttenberg': [40.792, -74.004], 'secaucus': [40.79, -74.057], 'edgewater': [40.827, -73.976], 'cliffside park': [40.822, -73.988], 'fairview': [40.813, -73.999], 'fort lee': [40.851, -73.971],
  'palisades park': [40.848, -73.998], 'ridgefield': [40.834, -74.009], 'ridgefield park': [40.857, -74.022], 'leonia': [40.861, -73.988], 'englewood': [40.893, -73.973], 'teaneck': [40.891, -74.011], 'bergenfield': [40.927, -73.998], 'hackensack': [40.886, -74.043],
  'little ferry': [40.853, -74.042], 'bayonne': [40.669, -74.114], 'kearny': [40.768, -74.146], 'harrison': [40.746, -74.156], 'newark': [40.736, -74.172], 'east orange': [40.767, -74.205], 'orange': [40.77, -74.233], 'west orange': [40.799, -74.239],
  'irvington': [40.727, -74.235], 'bloomfield': [40.807, -74.185], 'belleville': [40.794, -74.15], 'nutley': [40.822, -74.16], 'montclair': [40.826, -74.209], 'lyndhurst': [40.812, -74.124], 'north arlington': [40.788, -74.133], 'rutherford': [40.826, -74.107],
  'east rutherford': [40.834, -74.097], 'carlstadt': [40.84, -74.091], 'clifton': [40.858, -74.164], 'passaic': [40.857, -74.129], 'paterson': [40.917, -74.172], 'garfield': [40.881, -74.113], 'lodi': [40.882, -74.083], 'hasbrouck heights': [40.858, -74.081],
  'elizabeth': [40.664, -74.211], 'hillside': [40.701, -74.23], 'union': [40.698, -74.263], 'linden': [40.622, -74.245], 'maplewood': [40.731, -74.274], 'south orange': [40.749, -74.261], 'livingston': [40.796, -74.315], 'roselle': [40.664, -74.263],
  'rahway': [40.608, -74.278], 'perth amboy': [40.507, -74.265], 'fair lawn': [40.94, -74.132], 'paramus': [40.945, -74.071],
  'carle place': [40.752, -73.61], 'lindenhurst': [40.687, -73.373], 'ronkonkoma': [40.815, -73.112], 'hastings-on-hudson': [40.994, -73.879], 'buchanan': [41.262, -73.938], 'mohegan lake': [41.318, -73.846], 'monroe': [41.331, -74.187], 'park ridge': [41.037, -74.041],
  'carteret': [40.577, -74.228], 'colonia': [40.592, -74.314], 'fanwood': [40.641, -74.384], 'old bridge': [40.415, -74.365], 'spotswood': [40.392, -74.398], 'north brunswick': [40.454, -74.482], 'somerset': [40.498, -74.489], 'hillsborough': [40.478, -74.627], 'marlboro': [40.315, -74.246], 'red bank': [40.347, -74.064], 'howell': [40.18, -74.198], 'brick': [40.058, -74.11],
};
/* A couch's length when only its title says it: 7.5' or 84". */
const COUCHY = new Set(['sectional', 'outsectional', 'outsofa']), titled = (n) => { const s = String(n || ''), i = /(\d{2,3}(?:\.\d+)?)\s*(?:"|”|″|''|-?in(?:ch(?:es)?)?\b)/i.exec(s), f = /(\d{1,2}(?:\.\d+)?)\s*(?:'|’|′|-?\s?f(?:oo|ee)?t\b)(?!')/i.exec(s), v = i ? +i[1] : f ? +f[1] * 12 : 0; return v >= 48 && v <= 170 ? v : ''; };
export const miles = (area) => { const l = String(area || '').toLowerCase().split(/[,/]/).map((x) => AREAS[x.trim()]).find(Boolean); return l ? Math.hypot((l[0] - HOME[0]) * 69, (l[1] - HOME[1]) * 52.3) : null; };
const OWNED = /monitor|soundbar|griddle/i; // Evan has these already
const NOT_BOUGHT = new Set(['person', 'freddy', 'lights', 'jacket', 'hoodie', 'pocket', 'shoes', 'alexa', 'alexabody', 'alexatripod', 'goldcharger', 'jasoncase', 'camcoffin']);
const TAGS = [['sv', 'Save', 'Saved', '<path d="M7 4h10a1 1 0 0 1 1 1v15l-6-4.5L6 20V5a1 1 0 0 1 1-1z"/>'], ['star', 'Star', 'Starred', '<path d="m12 3.6 2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>']];
const PAGE = 8, TIERKEYS = [['yes', 'Close'], ['near', 'Near'], ['maybe', 'Loose'], ['ask', 'Size not listed'], ['no', 'Too far off']];
const NOPIC = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3M3 13a2 2 0 0 1 4 0v2h10v-2a2 2 0 0 1 4 0v5H3zM6 18v2M18 18v2"/></svg>';
const read = (v) => { try { const o = typeof v === 'string' && v ? JSON.parse(v) : null; return o && typeof o === 'object' ? o : null; } catch { return null; } };
const link = (u) => (/^https:\/\/[^\s"'<>]+$/.test(u || '') ? u : '');
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;

export function mount(root, api) {
  let sub = api.store.get('buy.sub', 'list'), sort = api.store.get('buy.sort', 'size'), only = api.store.get('buy.only', 'all'), find = '', adding = '';
  root.innerHTML = `<div class="buy"><div class="buy-head"><nav class="seg small buy-tabs" style="--n:3" role="tablist" aria-label="14H Buy"><span class="ind"></span><button type="button" role="tab" data-sub="list">List</button><button type="button" role="tab" data-sub="short">Shortlist</button><button type="button" role="tab" data-sub="inq">Inquiry</button></nav>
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
      if (o.s === 'onend' && o.vs) Object.assign(o, { s: o.vs, w: o.h, h: o.vs === 'weightbench' ? o.w * 2.4 : o.w }); // stood on one end: still the same couch or table
      const key = [o.n, o.s, o.w, o.d, o.h].join('|'); if (!out.has(key)) out.set(key, { n: String(o.n || 'Object'), s: o.s, w: o.w, d: o.d, h: o.h, ids: [], yard: 0, c: o.c, rooms: new Set() });
      const t = out.get(key); t.ids.push(id); t.rooms.add(roomAt(o.x, o.z)); if (o.z < -3.98) t.yard++;
    }
    for (const [k, v] of Object.entries(r)) if (k.startsWith('c:')) { const o = read(v); if (o) out.set(k, { n: String(o.n || 'Thing'), s: '', own: k, w: +o.w || 0, d: +o.d || 0, h: +o.h || 0, ids: [k], qty: Math.max(1, +o.q || 1), yard: 0 }); }
    return [...out.values()].map((t) => {
      t.ids.sort(); const at = t.ids.find((id) => read(r['g:' + id])) || t.ids[0], g = read(r['g:' + at]) || {}; t.id = at; t.qty ||= t.ids.length;
      const k = t.own ? -1 : KINDS.findIndex(([, l]) => l.split(' ').includes(t.s)); t.kind = t.own ? 'Added by you' : KINDS[k]?.[0] || 'Kitchen and small things';
      t.st = STATES.some(([s]) => s === g.s) ? g.s : OWNED.test(t.n) ? 'have' : t.own || [1, 2, 3, 4].includes(g.p) ? 'need' : 'skip'; t.max = +g.m > 0 ? +g.m : 0; t.pri = [1, 2, 3, 4].includes(g.p) ? g.p : 0; t.tol = TIERS.some(([v]) => v === g.t) ? g.t : 20; t.set = g; const c = t.own ? null : CATS.find(([, , f]) => f(t)); t.cat = c ? c[0] : t.id; t.catN = c ? c[1] : t.n; return t;
    });
  }
  const setThing = (t, patch) => { const o = { ...t.set, ...patch }; for (const k of Object.keys(o)) if (o[k] === '' || o[k] === 0) delete o[k]; save('g:' + t.id, o); };
  let finds = { sheets: [], list: [] };
  function listings() { // the search's finds with your changes on top, then the ones added by hand
    const r = recs(), out = [], used = new Set();
    for (const f of finds.list) { const id = 'l:m' + f.no, o = read(r[id]); used.add(id); if (o?.x) continue; out.push({ u: `https://www.facebook.com/marketplace/item/${f.no}/`, ...f, ...(!f.w && COUCHY.has(f.c) ? { w: titled(f.n) } : {}), ...o, id, c: f.c, i: f.i, a: o?.a || f.a, s: f.gone && [undefined, 'found', 'pick'].includes(o?.s) ? 'gone' : o?.s || 'found' }); }
    for (const [id, v] of Object.entries(r)) if (id.startsWith('l:') && !used.has(id)) { const o = read(v); if (o && !o.x && (o.n || o.u)) out.push({ s: 'found', u: '', ...o, id }); } // without a name or link it is only a mark on a find that hasn't loaded
    return out;
  }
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
  const word = (t) => t.n.replace(/\s*\d+(?:\.\d+)?\s*(?:"|″|ft)/g, '').trim(), search = (t) => `https://www.facebook.com/marketplace/nyc/search?query=${encodeURIComponent(/^tv/i.test(t.n) ? t.n.replace(/["″]/g, ' inch') : word(t))}&radius=40${t.max ? `&maxPrice=${t.max}` : ''}`;
  const seg = (attr, l, on, label) => `<div class="seg buy-seg" style="--n:${l.length};--i:${Math.max(0, l.findIndex(([v]) => v === on))}" role="group" aria-label="${esc(label)}">${l.some(([v]) => v === on) ? '<span class="ind"></span>' : ''}${l.map(([v, n]) => `<button type="button" data-${attr}="${v}" class="${v === on ? 'on' : ''}" aria-pressed="${v === on}">${n}</button>`).join('')}</div>`;
  const section = (key, name, n, html) => { const id = 'buy-' + key, shut = !!api.shut(id); return `<section class="buy-sec"><div class="section-head"><button class="collapse" type="button" data-collapse="${esc(id)}" aria-label="Collapse or expand ${esc(name)}" aria-expanded="${!shut}"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg></button><h2>${esc(name)} <span class="badge">${n}</span></h2></div><div class="collapsible" data-collapsible="${esc(id)}" data-open="${!shut}"><div class="inner"><div class="buy-rows">${html}</div></div></div></section>`; };
  const hit = (...s) => { const q = find.trim().toLowerCase(); return !q || q.split(/\s+/).every((w) => s.join(' ').toLowerCase().includes(w)); };

  /* Getting it in: the worst answer over the rooms it is meant for. A listing's missing depth or height is taken from yours, and said so. */
  const RANK = ['yes', 'ask', 'near', 'no'], DOORS = { yes: 'Fits the doors', ask: 'Ask its size', near: 'Tight fit', no: 'Won’t fit' };
  const into = (o, t, unsure) => [...(t?.rooms || [])].map((r) => intoRoom(o, r, unsure)).filter(Boolean).sort((a, b) => RANK.indexOf(b.k) - RANK.indexOf(a.k))[0] || null;
  const doorLine = (q) => (q ? `<p class="buy-dim buy-door" data-k="${q.k}"><b>${DOORS[q.k]}.</b> ${esc(q.text)}</p>` : '');
  const theirs = (x, t) => { const a = +x.w, b = +x.d; if (!a || !t || !t.s) return null; const h = +x.h || 0, [pw, pd] = String(x.pc || '').split('x').map(Number); if (pw > 0 && pd > 0 && h) { const q = into({ s: 'piece', w: pw, d: pd, h }, t, []); return q && { ...q, text: 'Biggest piece: ' + q.text.replace(/^It /, 'it ') }; } /* the ad gives the size of one piece */ return into({ s: t.s, w: a, d: b || t.d, h: h || t.h }, t, [!b && 'depth', !h && 'height'].filter(Boolean)); };
  const priSeg = (t) => `<div class="buy-pri" role="group" aria-label="Shortlist ${esc(t.n)}">${[1, 2, 3, 4].map((v) => `<button type="button" data-pri="${v}" style="--c:var(--p${v})" class="${t.pri === v ? 'on' : ''}" aria-pressed="${t.pri === v}">P${v}</button>`).join('')}</div>`;
  const TRY = new Set(['sofa', 'sectional', 'consolesectional', 'reclinesectional', 'patiosofa', 'patiosectional', 'armchair', 'patiochair']);
  const tags = (x) => TAGS.map(([k, name, , d]) => `<button type="button" class="chip-btn buy-tag ${x[k] ? 'on' : ''}" data-tag="${k}" aria-pressed="${!!x[k]}"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${d}</svg>${name}</button>`).join('');
  const lrow = ({ x, c, far }, many) => { const [k, name] = tier(c.off), over = c.t?.max && +x.p > c.t.max; return `<article class="buy-row buy-lst ${['pass', 'gone'].includes(x.s) ? 'off' : ''}" data-l="${esc(x.id)}">
        <${link(x.u) ? `a href="${esc(x.u)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"` : 'div'} class="buy-pic" ${x.i && finds.sheets[x.i[0]] ? `data-pic="${+x.i[0]},${+x.i[1]}"` : ''}>${x.i && finds.sheets[x.i[0]] ? '' : NOPIC}</${link(x.u) ? 'a' : 'div'}>
        <div class="buy-what"><h3>${link(x.u) ? `<a href="${esc(x.u)}" target="_blank" rel="noopener">${esc(x.n || 'Listing')}</a>` : esc(x.n || 'Listing')}</h3><p>${+x.w ? esc([+x.w, +x.d || '?'].join(' × ')) + ' in' : 'No size in the listing'}${x.a ? ` · ${esc(x.a)}` : ''}${far === null ? '' : ` · ${+x.mi > 0 ? '' : 'about '}${Math.max(1, Math.round(far))} mi`}</p>${x.f ? `<p class="buy-dim">${esc(x.f)}</p>` : ''}${doorLine(theirs(x, c.t))}</div>
        <div class="buy-price ${over ? 'over' : ''}">${Number.isFinite(+x.p) && x.p !== '' && x.p != null ? (+x.p ? money(+x.p) : 'Free') : 'No price'}${over ? '<small>over your max</small>' : ''}</div>
        <div class="buy-fit"><span class="buy-tier" data-k="${k}">${name}</span><p class="buy-dim">${esc(c.text)}${many > 1 && c.off !== null ? ` than your ${esc(size(c.t))}` : ''}</p></div>
        <div class="buy-end">${tags(x)}${+x.w && c.t && TRY.has(c.t.s) && +x.w >= c.t.w * 0.4 ? `<button type="button" class="chip-btn" data-try="${esc(c.t.id)}">Try in 3D</button>` : ''}<button type="button" class="chip-btn ${!['found', 'pass', 'gone'].includes(x.s) ? 'on' : ''}" data-pick aria-pressed="${!['found', 'pass', 'gone'].includes(x.s)}" ${['found', 'pick'].includes(x.s) ? '' : 'disabled'}>Message this one</button><select class="fsel" data-stat aria-label="Status">${STEPS.map(([v, s]) => `<option value="${v}" ${x.s === v ? 'selected' : ''}>${s}</option>`).join('')}</select><button type="button" class="btn icon" data-del aria-label="Delete this listing" title="Delete"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div></article>`; };

  function drawList(all) {
    const n = (s) => all.filter((t) => t.st === s).length, chips = [['all', 'All'], ['short', 'Shortlist'], ...STATES]; if (!chips.some(([v]) => v === only)) only = 'all';
    $('.buy-chips').innerHTML = chips.map(([v, l]) => `<button type="button" class="chip-btn ${only === v ? 'on' : ''}" data-only="${v}" aria-pressed="${only === v}">${l} · ${v === 'all' ? all.length : v === 'short' ? all.filter((t) => t.pri).length : n(v)}</button>`).join('') + `<select class="fsel" data-sort aria-label="Sort">${[['size', 'Biggest first'], ['pri', 'P1 first'], ['name', 'Name'], ['max', 'Max price']].map(([v, l]) => `<option value="${v}" ${sort === v ? 'selected' : ''}>${l}</option>`).join('')}</select>`;
    const by = { size: (a, b) => b.w * b.d - a.w * a.d, pri: (a, b) => (a.pri || 9) - (b.pri || 9), name: (a, b) => a.n.localeCompare(b.n), max: (a, b) => b.max - a.max }[sort] || (() => 0), ls = grouped(all);
    const show = all.filter((t) => (only === 'all' || (only === 'short' ? t.pri : t.st === only)) && hit(t.n, t.kind, t.yard ? 'yard backyard outdoor' : 'inside')).sort((a, b) => by(a, b) || a.n.localeCompare(b.n));
    body.innerHTML = [...KINDS.map(([k]) => k), 'Added by you', 'Kitchen and small things'].map((k) => {
      const l = show.filter((t) => t.kind === k); if (!l.length) return '';
      return section(k.toLowerCase().replace(/\W+/g, '-'), k, l.length, l.map((t) => { const m = (ls.get(t.cat)?.l || []).filter((x) => { if (x.g && !t.ids.includes(x.g)) return false; const { off } = compare(x, t); return off === null || off <= t.tol; }).length; return `<article class="buy-row buy-thing" data-id="${esc(t.id)}">
        <div class="buy-pic" data-draw="${esc(t.id)}">${t.own ? NOPIC : ''}</div><div class="buy-what"><h3>${esc(t.n)}${t.qty > 1 ? ` <b>× ${t.qty}</b>` : ''}</h3><p>${esc(size(t))}${t.w >= 24 ? ` <span>(${ft(t.w)} long)</span>` : ''}</p><p class="buy-dim">${t.own ? 'Not in the 3D model' : t.yard === t.ids.length ? 'Backyard' : t.yard ? `${t.yard} in the backyard, ${t.ids.length - t.yard} inside` : 'Inside'}</p>${t.own ? '' : doorLine(into(t, t))}</div>
        <div class="buy-ctl">${seg('st', STATES, t.st, 'Do you need it')}${priSeg(t)}</div>
        <div class="buy-ctl">${t.w && t.d ? seg('tol', TIERS, t.tol, 'How close the size must be') : ''}<p class="buy-dim buy-aim">Look for ${esc(aim(t))}</p></div>
        <div class="buy-end"><label class="buy-max"><span>Max $</span><input inputmode="numeric" maxlength="6" value="${t.max || ''}" placeholder="–" aria-label="Most to pay for each ${esc(t.n)}"></label><a class="btn" href="${esc(search(t))}" target="_blank" rel="noopener">Search</a><button type="button" class="btn" data-go>Matches · ${m}</button>${t.own ? '<button type="button" class="btn" data-del>Delete</button>' : ''}</div></article>`; }).join(''));
    }).join('') || `<p class="empty">Nothing here. Try another filter, or use + Add thing.</p>`;
  }

  /* Listings by kind of thing. One found for several of your things (two coffee tables) is measured against the closest one. */
  function grouped(all) {
    const out = new Map(), own = new Map(); for (const t of all) { if (!out.has(t.cat)) out.set(t.cat, { cat: t.cat, name: t.catN, ts: [], l: [] }); out.get(t.cat).ts.push(t); for (const id of t.ids) own.set(id, t); }
    for (const x of listings()) { const t = own.get(x.g), k = t ? t.cat : x.c || 'other'; if (!out.has(k)) out.set(k, { cat: k, name: CATS.find(([c]) => c === k)?.[1] || 'Other', ts: [], l: [] }); out.get(k).l.push(t ? { ...x, t } : { ...x, g: '' }); }
    return out;
  }
  const gotIt = (t) => ['have', 'bought', 'skip'].includes(t.st);
  function drawInq(all) {
    const gs = [...grouped(all).values()].filter((g) => g.l.length), n = Object.fromEntries(TIERKEYS.map(([k]) => [k, 0])), steps = {}, tagN = { sv: 0, star: 0 }, tag = pref.tag; let total = 0;
    if (pref.cat && !gs.some((g) => g.cat === pref.cat)) pref.cat = '';
    const shown = pref.mine || pref.cat; // a group picked by name shows even when it is skipped
    const rows = gs.map((g) => {
      const mine = g.ts.filter((t) => tag || shown || !gotIt(t)), l = [], own = !shown && g.ts.length && g.ts.every(gotIt);
      for (const x of g.l) {
        const to = x.t ? [x.t] : mine, c = to.map((t) => ({ t, ...compare(x, t) })).sort((a, b) => (a.off ?? 1e9) - (b.off ?? 1e9))[0] || { off: null, text: 'Not in the 3D model' }, far = +x.mi > 0 ? +x.mi : miles(x.a); if (pref.cat && g.cat !== pref.cat) continue;
        if ((pref.mi && !(far <= pref.mi && far !== null)) || !hit(x.n, x.a, g.name, x.f)) continue; for (const [k] of TAGS) if (x[k]) tagN[k]++;
        if (tag ? !x[tag] : own || (x.t && !shown && gotIt(x.t))) continue; steps[x.s] = (steps[x.s] || 0) + 1; total++; if (step !== 'all' && x.s !== step) continue;
        const k = c.off !== null && c.t && c.off > c.t.tol ? 'no' : tier(c.off)[0]; n[k]++; if (tag || x.sv || x.star || pref.show.includes(k) || !['found', 'gone'].includes(x.s)) l.push({ x, c, far });
      }
      const price = (r) => (Number.isFinite(+r.x.p) && r.x.p !== '' && r.x.p != null ? +r.x.p : 1e9), last = (r) => ['pass', 'gone'].includes(r.x.s), fit = (a, b) => (a.c.off ?? 1e6) - (b.c.off ?? 1e6), by = { fit, price: (a, b) => price(a) - price(b) || fit(a, b), mi: (a, b) => (a.far ?? 1e6) - (b.far ?? 1e6) || fit(a, b) }[pref.sort] || fit;
      return { ...g, mine, l: l.sort((a, b) => last(a) - last(b) || by(a, b)) };
    }).filter((g) => g.l.length);
    const sel = (attr, label, on, l) => `<select class="fsel ${on && on !== 'all' && on !== 'fit' ? 'on' : ''}" ${attr} aria-label="${label}">${l.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(on) ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>`;
    $('.buy-chips').innerHTML = `<div class="buy-tiers" role="group" aria-label="Saved and starred">${TAGS.map(([k, , name, d]) => `<button type="button" class="chip-btn buy-tag ${tag === k ? 'on' : ''}" data-tagonly="${k}" aria-pressed="${tag === k}"><svg viewBox="0 0 24 24" width="16" height="16" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true">${d}</svg>${name} · ${tagN[k]}</button>`).join('')}</div><div class="buy-tiers" role="group" aria-label="How close in size">${TIERKEYS.map(([k, name]) => `<button type="button" class="chip-btn ${pref.show.includes(k) ? 'on' : ''}" data-tier="${k}" aria-pressed="${pref.show.includes(k)}">${name} · ${n[k]}</button>`).join('')}<button type="button" class="chip-btn ${pref.mine ? 'on' : ''}" data-showmine aria-pressed="${!!pref.mine}">Skipped and owned</button></div><div class="buy-sels">${sel('data-pref="mi"', 'Miles from 14 Harrison', pref.mi, [[0, 'Any distance'], ...[2, 5, 10, 15, 25].map((v) => [v, `Within ${v} miles`])])}${sel('data-pref="cat"', 'Which thing', pref.cat, [['', 'All furniture'], ...gs.map((g) => [g.cat, `${g.name} · ${g.l.length}`]).sort((a, b) => a[1].localeCompare(b[1]))])}${sel('data-step', 'Status', step, [['all', `Any status · ${total}`], ...STEPS.map(([v, l]) => [v, `${l} · ${steps[v] || 0}`])])}${sel('data-pref="sort"', 'Sort', pref.sort, [['fit', 'Best size first'], ['price', 'Cheapest first'], ['mi', 'Closest first']])}</div>`;
    body.innerHTML = rows.map((g) => {
      const max = lim.get(g.cat) || PAGE, left = g.l.length - max;
      return section('inq-' + g.cat, g.name, g.l.length, `${g.mine.length ? `<div class="buy-mine">${g.mine.map((t) => `<p><span>Yours: ${esc(t.n)}, ${esc(size(t))}${t.max ? `, up to ${money(t.max)}` : ''}</span><button type="button" class="chip-btn ${t.st === 'have' ? 'on' : ''}" data-mine data-id="${esc(t.id)}" aria-pressed="${t.st === 'have'}" aria-label="I have this: ${esc(t.n)}">I have this</button></p>`).join('')}</div>` : ''}${g.l.slice(0, max).map((r) => lrow(r, g.mine.length)).join('')}${g.l.length > PAGE ? `<div class="buy-pages"><button type="button" class="btn buy-hid" data-more="${esc(g.cat)}" data-n="${left > 0 ? max + 24 : PAGE}">${left > 0 ? `Show ${Math.min(24, left)} more of ${left}` : 'Show fewer'}</button></div>` : ''}`);
    }).join('') || `<p class="empty">${gs.length ? (!tag && !shown && all.every(gotIt) ? 'Everything is set to Skip. Set what you want to Need in List, or press Skipped and owned.' : 'Nothing matches these filters.') : 'No listings yet. Use + Add furniture listing to save one you found.'}</p>`;
  }
  /* Shortlist: the objects you gave a P1 to P4, most wanted first, each with the best listings for it. */
  const BAD = /\b(broken|non.?functional|as.is|cracked|for parts|parts only|repairs?|not working|damaged|wanted|iso|looking for|rental|rent|cushions? only|covers? only|slipcover|dollhouse|barbie|toy|doll|kids?|toddler|cover for|mattress only)\b/i;
  function best(t, l) {
    const sane = l.filter((x) => (!x.g || t.ids.includes(x.g)) && !['pass', 'gone', 'bought'].includes(x.s) && (x.sv || x.star || !BAD.test(x.n || '')) && !((t.s === 'bed' || t.s === 'softbed') && /mattress/i.test(x.n) && !/frame/i.test(x.n))), cost = (x) => (Number.isFinite(+x.p) && +x.p > 1 && !/^(\d)\1{3,}$|^1234/.test(String(x.p)) ? +x.p : null), ps = sane.map(cost).filter((p) => p !== null).sort((a, b) => a - b), mid = ps[ps.length >> 1] || 100;
    return sane.map((x) => {
      if (+x.w && t.w && Math.max(+x.w, +x.d || 0) < Math.max(t.w, t.d) * 0.4) x = { ...x, w: '', d: '' }; // a date or a price read as a size
      const c = { t, ...compare(x, t) }, far = +x.mi > 0 ? +x.mi : miles(x.a), p = cost(x), door = theirs(x, t); if (!x.sv && !x.star && ((c.off !== null && c.off > t.tol) || (t.max && p !== null && p > t.max))) return null;
      const cheap = p !== null && p < mid * 0.2; return { x, c, far, score: (c.off === null ? 0.7 : c.off / 20) + (p === null ? 1 : cheap ? 0.7 : Math.min(2.5, p / mid)) * 0.7 + (far === null ? 0.8 : far / 25) + (door?.k === 'no' ? 3 : 0) - (x.f ? 0.4 : 0) - (x.star ? 4 : 0) - (x.sv ? 2 : 0) - (['pick', 'sent', 'reply', 'pickup'].includes(x.s) ? 5 : 0) };
    }).filter(Boolean).sort((a, b) => a.score - b.score);
  }
  function drawShort(all) {
    const mine = all.filter((t) => t.pri && hit(t.n, t.kind)).sort((a, b) => a.pri - b.pri || b.w * b.d - a.w * a.d), rest = all.filter((t) => !t.pri && t.st === 'need' && hit(t.n, t.kind)).sort((a, b) => b.w * b.d - a.w * a.d), ls = grouped(all);
    $('.buy-chips').innerHTML = [1, 2, 3, 4].map((v) => `<span class="buy-count" style="--c:var(--p${v})">P${v} · ${all.filter((t) => t.pri === v).length}</span>`).join('');
    const head = (t) => `<div class="buy-short" data-id="${esc(t.id)}"><div class="buy-pic" data-draw="${esc(t.id)}">${t.own ? NOPIC : ''}</div><div class="buy-what"><h3>${esc(t.n)}${t.qty > 1 ? ` <b>× ${t.qty}</b>` : ''}</h3><p>${esc(size(t))}</p>${t.own ? '' : doorLine(into(t, t))}</div>${priSeg(t)}<label class="buy-max"><span>Max $</span><input inputmode="numeric" maxlength="6" value="${t.max || ''}" placeholder="–" aria-label="Most to pay for each ${esc(t.n)}"></label>`;
    body.innerHTML = mine.map((t) => { const l = best(t, (ls.get(t.cat)?.l || []).map((x) => ({ ...x }))); return section('short-' + t.id, `P${t.pri} · ${t.n}`, l.length, `<article class="buy-row buy-pickrow" data-id="${esc(t.id)}">${head(t)}<button type="button" class="btn" data-go>All listings</button></div></article>${l.slice(0, 3).map((r) => lrow(r, 1)).join('') || '<p class="buy-dim">No listing fits your size and max price yet. The daily search keeps looking.</p>'}`); }).join('')
      + (rest.length ? section('short-rest', 'Not on your shortlist', rest.length, rest.map((t) => `<article class="buy-row buy-pickrow" data-id="${esc(t.id)}">${head(t)}</div></article>`).join('')) : '') || '<p class="empty">Nothing here. Use + Add thing to add something you need.</p>';
  }
  let step = api.store.get('buy.step', 'all'); const lim = new Map(), pref = { show: ['yes', 'near', 'maybe', 'ask'], mi: 0, cat: '', sort: 'fit', mine: false, tag: '', ...api.store.get('buy.inq', {}) }; // lim: how many listings a group shows
  const DRAW = { list: drawList, short: drawShort, inq: drawInq }; if (!DRAW[sub]) sub = 'list';
  function render() {
    const all = things(), need = all.filter((t) => t.st === 'need'), set = need.filter((t) => t.max);
    $$('.buy-tabs button').forEach((b, i) => { const on = b.dataset.sub === sub; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) $('.buy-tabs').style.setProperty('--i', i); });
    $('.buy-sum').textContent = `${plural(need.reduce((n, t) => n + t.qty, 0), 'piece')} to buy · ${set.length ? `up to ${money(set.reduce((n, t) => n + t.max * t.qty, 0))}${set.length < need.length ? ` (${need.length - set.length} without a max price)` : ''}` : 'no max prices set'}`;
    $('.buy-add').textContent = sub !== 'inq' ? '+ Add thing' : '+ Add furniture listing'; DRAW[sub](all); $('.buy-tools').classList.toggle('inq', sub === 'inq'); pictures(all);
  }
  /* Pictures. Listings: a square of a sheet of small photos, fetched when it comes near the screen. Things: drawn from the 3D model's own shapes, once each. */
  const drawn = new Map(), key3 = (t) => [t.s, t.w, t.d, t.h, t.c].join('|'); let eye = null, queue = [], studio = null, busy = false, idle = 0;
  function pictures(all) {
    eye?.disconnect(); queue = []; eye = new IntersectionObserver((l) => { for (const { target: e, isIntersecting: on } of l) { if (!on) continue; eye.unobserve(e); if (e.dataset.pic) sheetPic(e); else { const t = all.find((x) => x.id === e.dataset.draw); if (t) { queue.push([e, t]); draw(); } } } }, { rootMargin: '300px' });
    for (const e of $$('[data-pic], [data-draw]')) { const t = e.dataset.draw && all.find((x) => x.id === e.dataset.draw), src = t && drawn.get(key3(t)); if (t?.own) continue; if (src) e.innerHTML = `<img src="${src}" alt="">`; else eye.observe(e); }
  }
  function sheetPic(e) { const [a, i] = e.dataset.pic.split(',').map(Number), { id, c, r } = finds.sheets[a], x = i % c, y = Math.floor(i / c); if (!/^[a-f0-9]{24}$/.test(id)) return; e.style.background = `url(/api/photo/${id}) ${c > 1 ? (x / (c - 1)) * 100 : 0}% ${r > 1 ? (y / (r - 1)) * 100 : 0}% / ${c * 100}% ${r * 100}%`; }
  async function draw() {
    if (busy) return; busy = true; clearTimeout(idle);
    try {
      const [T, F] = await Promise.all([import('three'), import('./h3d-furniture.js')]);
      while (queue.length) {
        const [e, t] = queue.shift(); if (!e.isConnected) continue; let src = drawn.get(key3(t));
        if (!src) {
          if (!studio) { const r = new T.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }), s = new T.Scene(), l = new T.DirectionalLight('#fff', 2.2); r.setSize(240, 240, false); l.position.set(-2, 4, 3); s.add(new T.HemisphereLight('#fff', '#998', 2), l); studio = { r, s, c: new T.PerspectiveCamera(28, 1, 0.05, 80), m: new T.MeshLambertMaterial({ vertexColors: true }) }; }
          const { r, s, c, m } = studio, g = F.buildShape(t.s, t.w, t.h, t.d, t.c, t.s === 'utensildrawer' ? 0.8 : undefined), o = new T.Mesh(g, m); g.computeBoundingSphere(); const b = g.boundingSphere; s.add(o); c.position.set(b.center.x - b.radius * 2, b.center.y + b.radius * 1.9, b.center.z + b.radius * 3.6); c.lookAt(b.center); r.render(s, c); src = r.domElement.toDataURL(); drawn.set(key3(t), src); s.remove(o); g.dispose();
        }
        e.innerHTML = `<img src="${src}" alt="">`; e.firstChild.animate([{ opacity: 0, transform: 'scale(.92)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE }); await new Promise((r) => setTimeout(r));
      }
    } catch (e) { console.error(e); queue = []; }
    busy = false; idle = setTimeout(() => { studio?.r.dispose(); studio?.r.forceContextLoss(); studio = null; }, 4000);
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
  /* What the 3D tab needs to stand a listing where yours is. Nothing about it gets saved. */
  const offer = (x, t) => ({ id: t.ids[0], no: x.id, n: String(x.n || 'Listing').slice(0, 60), u: link(x.u), p: x.p, w: +x.w, d: +x.d || t.d, h: +x.h || t.h, guess: [!+x.d && 'depth', !+x.h && 'height'].filter(Boolean), door: theirs(x, t)?.text || '' });
  const tryList = (t) => (grouped(things()).get(t.cat)?.l || []).filter((x) => +x.w >= t.w * 0.4 && !['pass', 'gone'].includes(x.s) && !BAD.test(x.n || '') && (!x.g || t.ids.includes(x.g))).sort((a, b) => (compare(a, t).off ?? 1e6) - (compare(b, t).off ?? 1e6));
  const setListing = (l, patch) => save(l.id, { ...read(recs()[l.id]), ...patch }); // a find keeps only what you changed

  /* Add a thing or a listing. */
  const fld = (label, name, more = '') => `<label class="fld"><span>${label}</span><input name="${name}" autocomplete="off" ${more}></label>`, num = 'inputmode="decimal" maxlength="6"';
  function openAdd(kind, g) {
    adding = kind; $('h2', dlg).textContent = kind === 'thing' ? 'Add a thing to buy' : 'Add a furniture listing';
    const opts = kind === 'listing' ? things().filter((t) => ['need', 'skip'].includes(t.st) || t.ids.includes(g)).sort((a, b) => a.n.localeCompare(b.n)) : [];
    $('.edit-body', dlg).innerHTML = (kind === 'thing' ? fld('What', 'n', 'maxlength="60" required') + `<div class="trio">${fld('Length (in)', 'w', num)}${fld('Depth (in)', 'd', num)}${fld('Height (in)', 'h', num)}</div>` + fld('How many', 'q', 'inputmode="numeric" maxlength="2" value="1"')
      : `<div class="add-options buy-one"><label class="fld"><span>For</span><select name="g">${opts.map((t) => `<option value="${esc(t.id)}" ${t.ids.includes(g) ? 'selected' : ''}>${esc(t.n)} (${esc(size(t))})</option>`).join('')}</select></label></div>` + fld('Link', 'u', 'type="url" maxlength="600" placeholder="https://www.facebook.com/marketplace/item/…"') + fld('Title', 'n', 'maxlength="120" required') + `<div class="trio">${fld('Price $', 'p', num)}${fld('Length (in)', 'w', num)}${fld('Depth (in)', 'd', num)}</div>` + fld('Area', 'a', 'maxlength="60" placeholder="Bushwick"')) + '<p class="err" role="status"></p>';
    dlg.showModal();
  }
  const closeAdd = () => { if (!dlg.open || dlg.classList.contains('closing')) return; dlg.classList.add('closing'); setTimeout(() => { dlg.classList.remove('closing'); dlg.close(); }, 200); };
  $('form', dlg).addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target), v = (k) => String(f.get(k) || '').trim(), pos = (k) => { const x = parseFloat(v(k).replace(/[$,]/g, '')); return Number.isFinite(x) && x >= 0 ? x : ''; }, err = (m, k) => { $('.err', dlg).textContent = m; $(`[name="${k}"]`, dlg)?.focus(); };
    if (!v('n')) return err('Give it a name.', 'n');
    if (adding === 'thing') save('c:' + newId(), { n: v('n'), w: pos('w') || 0, d: pos('d') || 0, h: pos('h') || 0, q: Math.max(1, Math.round(pos('q') || 1)) });
    else { const u = v('u').split(/[?#]/)[0]; if (v('u') && !link(u)) return err('That link should start with https://', 'u'); if (u && listings().some((l) => l.u.replace(/\/$/, '') === u.replace(/\/$/, ''))) return err('That listing is already saved.', 'u'); save('l:' + newId(), { g: v('g'), n: v('n'), u, p: pos('p'), w: pos('w'), d: pos('d'), a: v('a'), s: 'found' }); if (step !== 'found') setStep('all'); const t = things().find((q) => q.ids.includes(v('g'))); if (t && gotIt(t)) setPref('cat', t.cat); /* a skipped thing's group only shows when picked */ }
    closeAdd(); redraw(); api.toast(adding === 'thing' ? 'Added to the list' : 'Listing saved', api.undo);
  });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); closeAdd(); }); dlg.addEventListener('click', (e) => { if (e.target === dlg || e.target.closest('[data-close]')) closeAdd(); });

  const setStep = (v) => { step = v; api.store.set('buy.step', v); }, setPref = (k, v) => { pref[k] = v; api.store.set('buy.inq', pref); };
  function goSub(v) { if (v === sub) return; const o = ['list', 'short', 'inq'], dir = o.indexOf(v) > o.indexOf(sub) ? 1 : -1; sub = v; api.store.set('buy.sub', v); find = ''; $('.lsearch input').value = ''; render(); body.animate([{ opacity: 0, transform: `translateX(${dir * 16}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); }
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || dlg.contains(b)) return; const d = b.dataset;
    if (d.sub) goSub(d.sub); else if (b.classList.contains('buy-add')) openAdd(sub !== 'inq' ? 'thing' : 'listing');
    else if ('only' in d) { only = d.only; api.store.set('buy.only', only); redraw(); }
    else if (d.pri) { const t = thing(b); if (t) { const p = t.pri === +d.pri ? 0 : +d.pri; setThing(t, { p, s: p ? 'need' : t.st }); redraw(); } }
    else if ('try' in d) { const l = listing(b), t = l && things().find((q) => q.id === d.try); if (l && t) api.tryIn(offer(l, t), tryList(t).map((x) => offer(x, t))); }
    else if (d.st) { const t = thing(b); if (t) { setThing(t, { s: d.st }); redraw(); } } else if (d.tol) { const t = thing(b); if (t) { setThing(t, { t: +d.tol }); redraw(); } }
    else if ('more' in d) { lim.set(d.more, +d.n); redraw(); }
    else if (d.tier) { setPref('show', pref.show.includes(d.tier) ? pref.show.filter((k) => k !== d.tier) : [...pref.show, d.tier]); redraw(); }
    else if ('showmine' in d) { setPref('mine', !pref.mine); redraw(); }
    else if ('mine' in d) { const t = thing(b); if (t) { const on = t.st !== 'have'; setThing(t, { s: on ? 'have' : 'need' }); if (on && !pref.mine && pref.cat && things().every((x) => x.cat !== pref.cat || gotIt(x))) setPref('cat', ''); redraw(); api.toast(on ? `${t.n}: you have it` : `${t.n}: back on the list`, api.undo); } }
    else if ('go' in d) { const t = thing(b); setStep('all'); goSub('inq'); setPref('cat', t.cat); setPref('tag', ''); render(); if (!$('.buy-row')) openAdd('listing', t.id); }
    else if (d.tagonly) { setPref('tag', pref.tag === d.tagonly ? '' : d.tagonly); redraw(); }
    else if (d.tag) { const l = listing(b); if (l) { setListing(l, { [d.tag]: l[d.tag] ? 0 : 1 }); redraw(); $(`[data-l="${CSS.escape(l.id)}"] [data-tag="${d.tag}"] svg`)?.animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 300, easing: EASE }); } }
    else if ('pick' in d) { const l = listing(b); if (l) { setListing(l, { s: l.s === 'pick' ? 'found' : 'pick' }); redraw(); } }
    else if ('del' in d) { const l = listing(b), t = !l && thing(b), id = l ? l.id : t?.own; if (id) { save(id, l && l.no ? { x: 1 } : null); redraw(); api.toast(`${l ? 'Listing' : t.n} deleted`, api.undo); } }
  });
  root.addEventListener('change', (e) => {
    const el = e.target; if (dlg.contains(el)) return; if ('sort' in el.dataset) { sort = el.value; api.store.set('buy.sort', sort); redraw(); }
    else if (el.dataset.pref) { setPref(el.dataset.pref, el.dataset.pref === 'mi' ? +el.value : el.value); redraw(); } else if ('step' in el.dataset) { setStep(el.value); redraw(); }
    else if ('stat' in el.dataset) { const l = listing(el); if (l) { setListing(l, { s: el.value }); redraw(); } }
    else if (el.closest('.buy-max')) { const t = thing(el), v = Math.round(+el.value.replace(/[^\d.]/g, '')) || 0; if (t && v !== t.max) { setThing(t, { m: v }); redraw(); } else el.value = t?.max || ''; }
  });
  root.addEventListener('input', (e) => { if (e.target.closest('.lsearch')) { find = e.target.value; const all = things(); DRAW[sub](all); pictures(all); } });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.closest('.buy-max')) e.target.blur(); });
  root.addEventListener('focusin', (e) => root.classList.toggle('editing', !!e.target.closest('.buy-max, .lsearch'))); root.addEventListener('focusout', () => root.classList.remove('editing')); // a sync waits while you type
  render();
  let looked = Date.now(); const load = () => { looked = Date.now(); return fetch('/api/buy-finds', { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (Array.isArray(j?.list) && Array.isArray(j.sheets)) { finds = j; redraw(); } }).catch(() => {}); }; load();
  return { refresh: () => { redraw(); if (Date.now() - looked > 600000) load(); } };
}
