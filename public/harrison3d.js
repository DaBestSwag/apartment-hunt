// "14 Harrison 3D" tab. Rooms are drawn in code from the Polycam scan's measurements, corrected against the walkthrough video
// (the scan called the yard a bedroom, had no bathroom walls and missed the wall between the living room and the back bedroom).
// Metres: x = across the apartment, y = up (0 = apartment floor), z = towards the street. The yard is 0.99 m lower.
// The scan's back bedroom floor drifted 0.1 m high (there is no step in the video), so heights there and in the yard are taken from that room's own floor.
// Loaded only when the tab is first opened. Draws only when something changes.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { buildShape, ledFor, tubePlan, tubeAt, tubeLook, TUBE_GAP, TV_MOUNT, STANDS, laidDown, folds, drawersIn, drawersOf, drawerPull, mirrorGlass, footprint, bulk, tops, bedding, levels, seats, bodySize, stature, CATALOG, LOOKS, SHAPES, KIND, OUTFITS, TOPS, BOTTOMS, HATS, HAIR, HAIRS, JOINTS, wearing, putOn, INCH, ART, artSpots } from './h3d-furniture.js';
import { RECLINES, seatsOf, maskOf, mapOf } from './h3d-recliner.js';
import { START, LOCKED } from './h3d-items.js';
import { roomAt as whichRoom, intoRoom } from './h3d-fit.js';
import { makeLamps, isLamp, unlit, dimmed, L as LAMP, stripGlow } from './h3d-lamps.js';
import { makeFire } from './h3d-fire.js';
import { makeArcade } from './h3d-arcade.js';
import { makeMusic } from './h3d-music.js';
import { makeWater } from './h3d-water.js';
import { makeFrames, isFrame } from './h3d-frame.js';
import { makeRipples, isRippler } from './h3d-ripple.js';
import { DANCES } from './h3d-dance.js';
import { makeSmokers, OWN, holds } from './h3d-smoke.js';
import { makeDoers } from './h3d-doing.js';
import { makeTarps, guessTarps } from './h3d-tarp.js';
import { yardFences } from './h3d-yard.js';
import { armAt, smoothArm } from './h3d-tvarm.js';
import { hangTarps, COVERED, WRAPS, COSTS, LINKS } from './h3d-walltarp.js';
import { makeBurns } from './h3d-burn.js';
import { makeBatch, seesAll } from './h3d-batch.js';
import { makeShow, videoId, plays } from './h3d-show.js';
import { dayOn, makeSun, moment, now as clock, dayEnds, plain } from './h3d-sun.js';
import { parseSize, parseLen, guessShape, readSold, soldDims, soldAs } from './h3d-size.js';

const YARD = -0.99, BACK = -3.93, TOP = 3.04, LOW = 1.1, EYE = 1.6, X0 = 1.14, Z0 = -3.88; // X0, Z0: where the X and Z numbers start (living room's plain wall, back wall)
const CLOSET = [3.51, 11.1, 3.85, 12.19]; // Freddy's: inside it
const ROOMS = [ // inner size x0,z0,x1,z1; at/look = where Walk puts you; parts: its open floor, when it isn't one rectangle (the main part first); span: the rectangle around all of it, when it is bigger than r
  { id: 'front', n: 'Freddy’s Room', r: [0.83, 9.62, 3.85, 12.95], parts: [[0.83, 9.62, 3.41, 12.95], [3.41, 12.29, 3.85, 12.95]], at: [1.55, 10.0], look: [2.75, 13] },
  { id: 'bath', n: 'Bathroom', r: [2.15, 7.61, 3.71, 9.52], at: [2.45, 8.45], look: [3.6, 8.75], est: 1 },
  { id: 'kitchen', n: 'Kitchen', r: [1.14, 3.9, 3.71, 7.51], at: [1.5, 3.7], look: [3.5, 6.3], nolab: 1 },
  { id: 'living', n: 'Living room + kitchen', r: [1.14, -0.14, 3.71, 7.51], at: [1.95, 4.0], look: [2.25, -0.2] },
  { id: 'back', n: 'Evan’s Room', r: [1.05, -3.88, 3.71, -0.24], parts: [[1.05, -3.88, 3.71, -0.24], [0.31, -3.88, 1.05, -1.9]], span: [0.31, -3.88, 3.71, -0.24], at: [1.5, -0.55], look: [2.9, -3.9] },
  { id: 'hall', n: 'Hallway', r: [-0.5, -1.79, 0.72, 12.95], at: [0.2, -1.2], look: [0.2, 6], est: 1 }, // the building's, outside the front door: neither the scan nor the video shows it, so its size is a guess
  { id: 'yard', n: 'Backyard', r: [-3.84, -12.95, 3.61, -3.98], at: [2.4, -6.6], look: [0.4, -12.5] },
];
/* The outlets the walkthrough video shows: middle of the plate, and the way it faces. All read off the video against the doors, windows and fixtures around them, so give or take 4 inches. */
const OUTLETS = [
  { n: 'Kitchen, behind the spices', r: 'living', x: 3.6, y: 1.18, z: 5.71, f: -Math.PI / 2 }, { n: 'Kitchen, by the sink', r: 'living', x: 3.6, y: 1.18, z: 6.16, f: -Math.PI / 2 },
  { n: 'Bathroom, over the sink', r: 'bath', x: 3.7, y: 1.12, z: 8.42, f: -Math.PI / 2 }, { n: 'Freddy’s Room, between the windows', r: 'front', x: 2.2, y: 0.77, z: 12.94, f: Math.PI }, { n: 'Evan’s Room, by the living room door', r: 'back', x: 1.14, y: 0.38, z: -0.24, f: Math.PI },
];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = (v, n = 1000) => Math.round(v * n) / n;
const ft = (inch) => { const t = Math.round(inch), f = Math.floor(t / 12); return `${f ? f + '′' : ''}${t - f * 12}″`; };
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const I = (d, s = 18) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PIN = I('<path d="M12 17v5"/><path d="M8 3h8l-1 7 3 4H6l3-4z"/>', 16);

/* Saved form of an object: a JSON string in the site's shared edits (one per object, so two devices editing different things never clash). 'x' = deleted. */
const ROD = { dr: 9, x: -0.15, y: 1.5, z: -3.84, len: 1.11, at: [-3.74, -3.56, -3.48, -3.2, -2.98, -2.84] }; // the rod in Evan's Room closet, with the hangers on it. dr 9: hanging there
const RODS = [{ ...ROD, turn: 0, half: 0.3, gap: 0.055 }, { dr: 10, x: 3.635, y: 1.63, z: 11.17, len: 0.97, at: [], turn: 50, half: 0.22, gap: 0.09 }], rodOf = (dr) => RODS.find((q) => q.dr === dr); // and the one in Freddy's: that closet is only 13 inches deep, so clothes hang at a slant there. turn: that slant, gap: how close two things can hang
const SHADES = new Set(['curtains', 'blinds']), onGlass = (o) => SHADES.has(o.s) && !o.m && Math.abs(o.dr) === 1; // a curtain or blind on the yard door's window swings with the door
const HOOKED = new Set(['jacket', 'hoodie']); // clothes that can also hang on a door
function unpackFor(s, doors, rodOf) {
  let o; try { o = JSON.parse(s); } catch { return null; }
  if (!o || typeof o !== 'object') return null;
  if (o.s === 'chairstack' && o.d === 38 && o.h === 14) [o.d, o.h] = [14, 38]; // saved while the stack still lay flat
  const num = (v, a, b, d) => (Number.isFinite(v) ? clamp(v, a, b) : d), str = (v, n) => (typeof v === 'string' ? v.slice(0, n) : '');
  return { n: str(o.n, 60) || 'Object', s: Object.hasOwn(SHAPES, o.s) ? o.s : 'box', x: num(o.x, -30, 30, 2), z: num(o.z, -30, 30, 2), y: num(o.y, 0, 200, 0), r: num(o.r, 0, 360, 0) % 360,
    w: num(o.w, 0.1, 400, 24), d: num(o.d, 0.1, 400, 24), h: num(o.h, 0.1, 400, 24), c: /^#[0-9a-f]{6}$/i.test(o.c) ? o.c : '#b9a078', b: o.b ? 1 : 0, k: o.p ? 1 : 0, f: o.s === 'person' || o.s === 'freddy' ? Math.round(num(o.f, 0, 4, 0)) : o.f ? 1 : 0, t: num(o.t, 0, 95, 0), a: o.s === 'freddy' ? Math.round(num(o.a, 0, OUTFITS.length - 1, 0)) : '', ha: o.s === 'freddy' ? Math.round(num(o.ha, 0, HATS.length - 1, 0)) : '', ve: o.s === 'freddy' && o.ve ? 1 : '', tp: o.s === 'freddy' && TOPS[o.tp] ? +o.tp : '', bt: o.s === 'freddy' && BOTTOMS[o.bt] ? +o.bt : '', bc: o.s === 'freddy' && /^#[0-9a-f]{6}$/i.test(o.bc) ? o.bc : '', lo: o.lo ? 1 : '', da: (o.s === 'person' || o.s === 'freddy') && o.da >= 1 && o.da <= DANCES.length ? Math.round(o.da) : '', rc: RECLINES.has(o.s) && o.rc > 0 ? Math.round(num(o.rc, 0, 15, 0)) & maskOf(o) || '' : '' /* which of its seats are reclined */, lk: o.s === 'lights' && o.lk === 2 ? 2 : '', hp: (o.s === 'person' || o.s === 'freddy') && o.hp ? 1 : '' /* a person locked where they are */, bp: o.s === 'plastic' && o.bp ? 1 : '', an: o.s === 'tvarm' && +o.an ? Math.round(num(o.an, -90, 90, 0)) : '' /* a TV arm: how far it is turned */, ae: o.s === 'tvarm' && +o.ae ? Math.round(num(o.ae, 0, 100, 0)) : '' /* and pulled out, % */, pl: o.s === 'multigame' && o.pl ? 1 : '' /* pool on top, not foosball */, mu: o.s === 'frame' && o.mu ? 1 : '', cs: o.s === 'watertube' && (o.cs === 1 || o.cs === 2) ? o.cs : '' /* what hides its lights: cloth, 1 a wood box, 2 nothing */, wp: o.s === 'rippler' && o.wp ? 1 : '' /* lights the whole picture, not just the wave */, rp: o.s === 'rippler' && o.rp ? 1 : '' /* the brighter projector */, rz: o.s === 'rippler' && +o.rz ? Math.round(num(o.rz, 60, 200, 100)) : '' /* ripple size, % */, rs: o.s === 'rippler' && (o.rs === 0 || +o.rs) ? Math.round(num(o.rs, 0, 200, 100)) : '' /* and speed */, rb: o.s === 'watertube' && o.rb ? 1 : '' /* its ripples drawn brighter and wider than real ones */, bb: (o.s === 'person' || o.s === 'freddy') && (o.bb === 1 || o.bb === 2) ? o.bb : '', vs: o.s === 'onend' && STANDS.has(o.vs) ? o.vs : '', fc: SITS.has(o.s) && o.fc ? 1 : '', sc: SITS.has(o.s) && o.sc ? 1 : '', ft: typeof o.ft === 'string' ? str(o.ft, 40) : '', av: o.av ? 1 : '' /* the same one in every version */, ln: typeof o.ln === 'string' ? str(o.ln, 24) : '' /* linked: everything with the same id moves together */, hz: typeof o.hz === 'string' ? str(o.hz, 40) : '' /* in the holding zone: '1', or the id of what it goes with */, un: o.un ? 1 : '', pj: plays(o) && o.pj ? 1 : '', yt: plays(o) && typeof o.yt === 'string' && /^[\w-]{11}$/.test(o.yt) ? o.yt : '', br: isLamp(o) && Number.isFinite(o.br) && o.br >= 5 && o.br < 100 ? Math.round(o.br) : '', dw: drawersIn(o) && Number.isInteger(o.dw) && o.dw > 0 && o.dw < 2 ** 30 ? o.dw : '', jo: holds(o) && OWN[o.jo] ? +o.jo : '', jc: ((holds(o) && OWN[o.jo]) || LEDDED(o)) && /^#[0-9a-f]{6}$/i.test(o.jc) ? o.jc : '', hc: o.s === 'freddy' && /^#[0-9a-f]{6}$/i.test(o.hc) ? o.hc : '', i: photosOf(o.i).join(' '), pic: isArt(o) ? picsOf(o).join(' ') : '',
    di: typeof o.di === 'string' ? str(o.di, 40) : '', dn: o.di && Number.isInteger(o.dn) && o.dn >= 0 && o.dn < 30 ? o.dn : '', ku: o.di ? num(o.ku, -5, 5, 0) : '', kv: o.di ? num(o.kv, 0, 5, 0.1) : '', ka: o.di ? num(o.ka, 0, 360, 0) : '', // in a drawer: whose, which one, and where in it
    dr: (HOOKED.has(o.s) && Number.isInteger(o.dr) && o.dr && (Math.abs(o.dr) <= doors || rodOf(o.dr))) || onGlass(o) ? o.dr : '', du: (HOOKED.has(o.s) && o.dr) || onGlass(o) ? num(o.du, 0, 1, 0.4) : '',
    u: /^https:\/\//.test(o.u) ? str(o.u, 600) : '', m: /^[a-f0-9]{24}$/.test(o.m) ? o.m : '' };
}
const isArt = (o) => !!o && !o.m && Object.hasOwn(ART, o.s), picsOf = (o) => (typeof o.pic === 'string' ? o.pic.split(' ').filter((p) => /^[a-f0-9]{24}$/.test(p)).slice(0, ART[o.s]) : []); // your own pictures in wall art: ids of photos kept on the site
const LEDDED = (o) => o.s === 'hoop' || o.s === 'tv' || o.s === 'watertube' || o.s === 'rippler'; // has an LED strip with a color of its own
const SITS = new Set(['table', 'round', 'plastic', 'island', 'poker']); // tables that can fill themselves with chairs
const photosOf = (v) => (typeof v === 'string' ? v.split(' ').filter((p) => p.length <= 400 && /^(?:https:\/\/[^\s"'<>]+|\/api\/photo\/[a-f0-9]{24})$/.test(p)).slice(0, 4) : []);
const pack = (o) => JSON.stringify(Object.fromEntries(Object.entries({ ...o, p: o.k, k: 0, x: rnd(o.x), z: rnd(o.z), y: rnd(o.y, 4), r: Math.round(o.r) % 360, ...(o.dr ? { du: rnd(o.du) } : {}), ...(o.di ? { ku: rnd(o.ku), kv: rnd(o.kv) } : { di: '', dn: '', ku: '', kv: '', ka: '' }) }).filter(([k, v]) => v !== '' && v !== undefined && !(v === 0 && 'bkfyrpt'.includes(k)))));

/* root: the tab's section. api: { get() -> saved objects, save(patch) , toast(msg, undo), store } */
/* The editor below works for any apartment that describes itself like this. Without a place it is 14 Harrison. A place (`apt` below) also brings: name, build (draws it), doors, doorNames, doorSizes, panes (windows), out / onSite / off (outdoors, where a drag may go, where you can't walk), split / drop / down (two floors: past x = split everything is the lower floor, kept drop metres to the side; it is shown down metres under the main floor, or by itself, see `here` and `stack`), ceilY, sun (what the sunlight needs to know, see h3d-sites.js), WAYS (doorways). */
const HARRISON = { YARD, BACK, TOP, LOW, X0, Z0, ROOMS, OUTLETS, RODS, rodOf, START, LOCKED, whichRoom, intoRoom, HALLS: [[-0.5, -1.79, 0.94, 8.28], [0.83, 8.39, 2.05, 9.52], [1.14, 7.61, 2.05, 9.52], [-0.45, -3.85, 0.21, -2.72]] /* hallway (the building's, always first), inside hall, Evan's Room closet */, ALLR: [-3.94, -13.05, 3.95, 13.05] };
export function mount(root, api, apt = null) {
  const { YARD, BACK, TOP, LOW, X0, Z0, ROOMS, OUTLETS, RODS, rodOf, START, LOCKED, whichRoom, intoRoom, HALLS, ALLR } = apt || HARRISON;
  const out = apt?.out || ((o, e = 0) => o.z < BACK - e), isOut = (q) => q.id === 'yard' || !!q.out; // outdoors: a thing, a room
  const phone = matchMedia('(pointer: coarse)').matches || innerWidth < 700, dark = matchMedia('(prefers-color-scheme: dark)');
  const small = matchMedia('(max-width: 860px), (max-height: 500px) and (pointer: coarse)'), flat = matchMedia('(min-width: 560px) and (max-height: 560px) and (orientation: landscape)'); // small: the phone layout (h3d-phone.css is loaded for exactly this). flat: a phone on its side
  { const save = api.save; api = { ...api, save: (p) => { if ('try' in p) { p = { ...p }; delete p.try; if (!Object.keys(p).length) return; } save(p); queueMicrotask(() => { if (panel.dataset.view === 'list') results(false); }); } }; } // the list follows every change
  const pref = { mode: 'over', full: true, dims: true, tall: false, doors: {}, hush: {}, hand: false, cat: 'All', sheet: false, sort: 'room', shut: {}, sun: { on: false, day: 'today', min: 720 }, ...api.store.get('h3dview', {}) };
  const wallKind = () => (WRAPS[pref.wallKind] ? pref.wallKind : 'mesh'); let fenceWear = null; // what covers the backyard's fences
  if (!pref.v) Object.assign(pref, { v: 1, full: true }); // Furnished used to start off, which hid part of the layout from anyone new
  /* Two floors: the lower one has its own stretch of x, but that is never where you see it: from the main floor it stands underneath, and with pref.floor bottom it is alone; both puts them side by side. Walk goes through both. */
  const SPLIT = apt?.split, here = (x) => SPLIT == null || pref.mode === 'walk' || pref.floor === 'both' || (x > SPLIT) === (pref.floor === 'bottom'); if (SPLIT != null && !['top', 'bottom', 'both'].includes(pref.floor)) pref.floor = 'top';
  let trial = null; // a listing standing where yours is: only on this screen, never saved
  let tell = () => {}; // side by side: the other places follow this one's buttons (set at the end)
  const savePref = () => { api.store.set('h3dview', pref); tell(); };
  const VIEW = !!api.viewOnly; if (VIEW) pref.hand = pref.sheet = false; // the view-only link: look around, measure, sun and doors, but nothing can be picked, moved or saved
  if (!VIEW && pref.v < 2) { if (pref.mode === 'over') { pref.mode = 'top'; const v = api.store.get('h3dcam', null); if (v?.m === 'over') api.store.set('h3dcam', { ...v, m: 'top' }); } pref.v = 2; } // Overview became View (look only) and Top became Edit: whoever was editing in Overview still is, at the same angle
  root.innerHTML = `<div class="h3">
    <div class="h3-stage"><canvas aria-label="3D model of ${apt?.name || '14 Harrison'}. Drag to look around, tap an object to edit it." tabindex="0"></canvas>
      <svg class="h3-marks" aria-hidden="true"></svg><div class="h3-lasso" hidden></div>
      <div class="h3-grips">${[[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, z]) => `<i class="h3-grip" data-x="${x}" data-z="${z}" title="Drag to resize · Shift keeps the proportions"></i>`).join('')}<i class="h3-grip h3-tallgrip" title="Drag to make it taller or shorter"></i><i class="h3-grip h3-lift" title="Drag up or down to raise or lower it · Shift stops it catching on what is under it"><b></b>${I('<path d="M12 4v16"/><path d="m7 9 5-5 5 5"/><path d="m7 15 5 5 5-5"/>', 15)}</i><i class="h3-grip h3-spin" title="Drag to turn · Shift for any angle"><b></b>${I('<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>', 15)}</i>${[[-1, 0], [1, 0], [0, -1], [0, 1]].map(([x, z]) => `<i class="h3-grip h3-side" data-x="${x}" data-z="${z}" title="Drag to change only the ${x ? 'width' : 'depth'}"></i>`).join('')}</div>
      <div class="h3-top">
        <nav class="seg h3-modes" role="tablist" aria-label="3D view" style="--n:3"><span class="ind"></span><button type="button" role="tab" data-m="over">${VIEW ? 'Overview' : 'View'}</button><button type="button" role="tab" data-m="top">${VIEW ? 'Top' : 'Edit'}</button><button type="button" role="tab" data-m="walk">Walk</button></nav>
        <div class="h3-about">${api.area?.length ? `<p class="h3-area" title="Floor space inside the walls: rooms, halls and closets. The total adds the outdoor space.">${api.area.map((t) => `<span>${t}</span>`).join('')}</p>` : ''}<button type="button" class="h3-addr" title="Open its card" hidden></button><button type="button" class="h3-addr h3-vid" title="Watch the original walkthrough video" aria-haspopup="dialog" hidden>${I('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>', 16)}<span>Video</span></button></div>
        <div class="h3-sws"><button type="button" class="h3-sw h3-tarp" role="switch" aria-checked="${!!pref.tarp}" aria-label="Tarp furniture" title="Cover the backyard furniture with clear tarps and take the people away">${I('<path d="M12 4 3 10v9"/><path d="m12 4 9 6v9"/><path d="M3 10c3 2 6 2 9 0 3 2 6 2 9 0"/><path d="M1.5 19h3M19.5 19h3"/>')}<span>Tarp furniture</span><i></i></button>${apt ? '' : `<div class="h3-wcover"><button type="button" class="h3-sw h3-wtarp" role="switch" aria-checked="${!!pref.wallTarp}" aria-label="Cover walls" title="Cover the old fences around the backyard">${I('<path d="M2.5 4h19"/><path d="M4 4v15.5c2 1 3.5-.8 5.3 0s3.5.8 5.4 0 3.3-.8 5.3 0V4"/><path d="M9.3 8v7.5"/><path d="M14.7 8v7.5"/>')}<span>Cover walls</span><i></i></button><button type="button" class="h3-wpick" aria-haspopup="menu" aria-label="What covers the walls" title="What covers the walls. Costs are for all the walls"><span class="h3-wname"><b>${WRAPS[wallKind()]}</b><small>${COSTS[wallKind()]}</small></span></button></div>`}<button type="button" class="h3-sw h3-tall" role="switch" aria-checked="${!!pref.tall}" aria-label="Full walls" title="Show the walls at their real height">${I('<path d="M4 21V3h16v18"/><path d="M4 21h16"/><path d="M12 17V7"/><path d="m9 10 3-3 3 3"/><path d="m9 14 3 3 3-3"/>')}<span>Full walls</span><i></i></button><button type="button" class="h3-sw h3-tall h3-around" role="switch" aria-checked="${!!pref.around}" aria-label="Surround" title="Show the street, ${apt ? 'the yards' : 'the parking lot, the empty lot'} and the buildings around">${I('<path d="M3 21h18"/><path d="M5 21V8l5-3v16"/><path d="M10 21V11h5v10"/><path d="M15 21V4h4v17"/>')}<span>Surround</span><i></i></button><button type="button" class="h3-sw h3-full" role="switch" aria-checked="false" aria-label="Furnished" title="Show or hide all the furniture">${I('<path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3"/><path d="M3 11.5a2 2 0 0 1 4 0V14h10v-2.5a2 2 0 0 1 4 0V18H3z"/><path d="M6 18v2"/><path d="M18 18v2"/>')}<span>Furnished</span><i></i></button></div>
      </div>
      <div class="h3-tools" role="group" aria-label="Tools">${[...(VIEW ? [] : [['here', 'Objects', '<path d="M5 11V8a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v3"/><path d="M3 11.5a2 2 0 0 1 4 0V14h10v-2.5a2 2 0 0 1 4 0V18H3z"/><path d="M6 18v2"/><path d="M18 18v2"/>'], ['add', 'Add', '<path d="M12 5v14"/><path d="M5 12h14"/>']]), ['show', 'Show', '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>']].map(([k, n, d]) => `<button type="button" class="h3-tool h3-dockb" data-dock="${k}" aria-pressed="false">${I(d)}<span>${n}</span></button>`).join('')}${[['select', 'Select', 'V', 'Click an object to edit it, drag it to move it', '<path d="m5 3 14 8-6.5 1.5L9 19z"/>'], ['hand', 'Hand', 'H', 'Drag to slide the view (or hold Shift)', '<path d="M12 3v18"/><path d="M3 12h18"/><path d="m9 6 3-3 3 3"/><path d="m9 18 3 3 3-3"/><path d="m6 9-3 3 3 3"/><path d="m18 9 3 3-3 3"/>'], ['ruler', 'Ruler', 'M', 'Drag between two points to measure', '<path d="M2.5 15.5 15.5 2.5l6 6-13 13z"/><path d="m7 11 2 2"/><path d="m10 8 3 3"/><path d="m13 5 2 2"/>'], ['dims', 'Sizes', '', 'Show room, door and object sizes', '<path d="M3 5v14"/><path d="M21 5v14"/><path d="M3 12h18"/><path d="m7 8-4 4 4 4"/><path d="m17 8 4 4-4 4"/>'], ['sun', 'Sun', '', 'See where sunlight falls through the day', '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.9 4.9 1.4 1.4"/><path d="m17.7 17.7 1.4 1.4"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.3 17.7-1.4 1.4"/><path d="m19.1 4.9-1.4 1.4"/>'], ...(VIEW ? [] : [['lamps', 'Lights', 'L', 'Turn all the lights on or off', '<path d="M9 18h6"/><path d="M10 21.5h4"/><path d="M12 2.5a6.5 6.5 0 0 0-4 11.6c.7.6 1 1.2 1 1.9h6c0-.7.3-1.3 1-1.9a6.5 6.5 0 0 0-4-11.6z"/>']]), ['clear', 'Clear', '', 'Clear the measurements', '<path d="M18 6 6 18"/><path d="m6 6 12 12"/>']].map(([k, n, key, tip, d]) => `<button type="button" class="h3-tool h3-${k}" data-tool="${k}" aria-label="${n}: ${tip}" title="${tip}">${I(d)}<span>${n}</span>${key ? `<kbd>${key}</kbd>` : ''}</button>`).join('')}</div>
      ${apt?.split == null ? '' : `<div class="h3-floors" role="radiogroup" aria-label="Floor"><span></span>${[['top', 'Top', 'The main floor, with the downstairs under it'], ['bottom', 'Bottom', 'Only the downstairs'], ['both', 'Both', 'Both floors next to each other']].map(([k, n, t]) => `<button type="button" role="radio" data-floor="${k}" title="${t}">${n}</button>`).join('')}</div>`}
      <button type="button" class="h3-peg" aria-label="Walk: drag this person onto the floor to look around from there" title="Drag me onto the floor to look around from there"><b>${I('<circle cx="12" cy="4.6" r="2.6" fill="currentColor"/><path d="M8.4 9.2h7.2l.9 6h-2l-.7 6.3h-3.6l-.7-6.3h-2z" fill="currentColor"/>', 26)}</b></button>
      <div class="h3-try" role="region" aria-label="Trying a listing" inert><div class="h3-tryt" aria-live="polite"></div><div class="h3-tryb"><button type="button" class="btn icon" data-try="prev" aria-label="Previous listing">${I('<path d="m15 18-6-6 6-6"/>')}</button><span class="h3-tryn"></span><button type="button" class="btn icon" data-try="next" aria-label="Next listing">${I('<path d="m9 6 6 6-6 6"/>')}</button><button type="button" class="btn" data-try="turn">Turn</button><button type="button" class="btn primary" data-try="off">Put mine back</button></div></div>
      <div class="h3-into"><span>Inside <b></b></span><button type="button" class="btn primary" data-act="out">Done</button></div>
      <div class="h3-sunbox" role="group" aria-label="Sunlight" inert><div class="h3-sunrow"><button type="button" class="btn icon" data-sun="play" aria-label="Play the day" title="Play the day from sunrise to sunset"></button><b class="h3-suntime"></b><div class="h3-days" role="group" aria-label="Time of year">${[['today', 'Today'], ['spring', 'Mar 20'], ['summer', 'Jun 21'], ['fall', 'Sep 22'], ['winter', 'Dec 21']].map(([k, n]) => `<button type="button" data-day="${k}">${n}</button>`).join('')}</div><button type="button" class="btn icon h3-sunfold" data-sun="fold" aria-expanded="true" aria-label="Show or hide the sun controls" title="Show or hide the sun controls">${I('<path d="m6 9 6 6 6-6"/>', 18)}</button></div><div class="h3-sunmore"><div><div class="h3-suntrack"><input type="range" class="h3-sunbar" min="270" max="1290" step="5" aria-label="Time of day"></div><div class="h3-sunrow"><span class="h3-sunsay" aria-live="polite"></span><span class="h3-sunup"></span></div><div class="h3-sunhrs"></div></div></div></div>
      <div class="h3-vers" role="group" aria-label="Versions"></div>
      <div class="h3-rooms" role="group" aria-label="Go to a room">${ROOMS.filter((r) => r.id !== 'hall' && !r.as).reverse().map((r) => `<button type="button" data-room="${r.id}">${r.n === 'Living room + kitchen' ? 'Living room' : r.n}</button>`).join('')}<button type="button" data-room="all" class="on">All</button></div>
      <div class="h3-hint" aria-hidden="true"></div>
      <div class="h3-load">Loading 3D…</div>
    </div>
    <button type="button" class="h3-fold-tab" aria-label="Show or hide the Objects panel" title="Show or hide the Objects panel">${I('<path d="m9 6 6 6-6 6"/>', 16)}</button><div class="h3-opts" role="group" aria-label="What to show" inert>${VIEW ? '' : `<button type="button" class="h3-note" data-act="feedback">${I('<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.9A8 8 0 1 1 21 12z"/><path d="M8.5 11h7M8.5 14.5h4.5"/>')}<span>Feedback</span></button>`}</div><aside class="h3-panel" aria-label="Objects"><i class="h3-edge" title="Drag to make the panel wider or narrower"></i><button type="button" class="h3-grab" aria-label="Open or close the panel"><i></i></button><div class="h3-body"></div><section class="h3-hold h3-sec" aria-label="Holding zone"><i class="h3-holdedge" role="separator" aria-orientation="horizontal" aria-label="Height of the holding zone" tabindex="0" title="Drag up or down to resize · double-click for the normal height"></i><button type="button" class="h3-sh" data-shut="hold" aria-expanded="true">${I('<path d="m6 9 6 6 6-6"/>', 16)}<span>Holding zone</span></button><div class="h3-fold"><div><div class="h3-holdacts"><button type="button" class="btn" data-act="holdAll">Move all here</button><button type="button" class="btn" data-act="backAll">Put all back</button></div><input type="search" class="h3-holdfind" placeholder="Search holding zone" aria-label="Search the holding zone" autocomplete="off"><div class="h3-holdlist"></div></div></div></section><div class="h3-dropin" aria-hidden="true"><b>Drop to hold</b></div></aside>
    <input type="file" class="h3-file" accept=".glb,model/gltf-binary" hidden><input type="file" class="h3-photo" accept="image/*" hidden></div>`;
  const $ = (s) => root.querySelector(s), canvas = $('canvas'), stage = $('.h3-stage'), body = $('.h3-body'), panel = $('.h3-panel'), file = $('.h3-file');

  /* ---------- Renderer: sharp when still, lighter while moving if this device can't keep up ---------- */
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true /* the projector's video shows through a hole */, powerPreference: phone ? 'default' : 'high-performance' });
  const maxDpr = Math.min(devicePixelRatio || 1, phone ? 2 : 2), Q = { level: 1, tries: 0, slow: 0, n: 0, last: 0, now: 0, floor: phone ? 0.75 : 1, far: 1 };
  renderer.setPixelRatio(maxDpr);
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.05, 420);
  cam.rotation.order = 'YXZ';
  const hemi = new THREE.HemisphereLight('#ffffff', '#d6cbbd', 2.2), sun = new THREE.DirectionalLight('#fff3df', 2.0);
  sun.position.set(-9, 17, -5); sun.target.position.set(0.5, 0, 0); sun.castShadow = true;
  sun.shadow.mapSize.setScalar(phone ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
  Object.assign(sun.shadow.camera, { left: -15, right: 15, top: 13, bottom: -13, near: 1, far: 45 });
  scene.add(hemi, sun, sun.target);
  let light = null; // sunlight by time of day, once the building exists
  const paintBg = () => { scene.background = pref.mode === 'walk' && light?.on ? new THREE.Color('#141a2c').lerp(new THREE.Color(light.alt > 12 ? '#bfd9ea' : '#e0b392'), clamp((light.alt + 8) / 12, 0, 1)) : new THREE.Color(pref.mode === 'walk' ? (dark.matches ? '#7f9db6' : '#bfd9ea') : dark.matches ? '#22252a' : '#e6e9ed'); };

  /* ---------- The building ---------- */
  const tex = (size, sx, sy, draw) => {
    const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / sx, 1 / sy); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t;
  };
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const M = (o) => new THREE.MeshLambertMaterial(o);
  const mats = {
    wall: M({ color: '#efece5' }), cream: M({ color: '#ebe5cb' }), creamt: M({ color: '#dcd7b4' }), linen: M({ color: '#d8cdb9' }), trim: M({ color: '#fbfaf7' }), glass: M({ color: '#bfdcec', transparent: true, opacity: 0.35, depthWrite: false }), entry: M({ color: '#4b4f47' }), entryin: M({ color: '#5d6259' }), street: M({ color: '#2f4d3f' }), streetin: M({ color: '#3d614f' }), dark: M({ color: '#3a3836' }), conc: M({ color: '#9b9992' }),
    bark: M({ color: '#5a4a3d' }), hatch: M({ color: '#6d4a40' }), pane: M({ color: '#a9c6d6' }), pale: M({ color: '#c9cdd0' }), bulb: new THREE.MeshBasicMaterial({ color: '#fff1cf' }), brass: M({ color: '#c9a24b' }),
    wood: M({ map: tex(512, 0.72, 2.4, (g, s) => { for (let i = 0; i < 9; i++) for (let j = -1; j < 3; j++) { const w = s / 9, y = (j + (i * 0.37) % 1) * s * 0.5; g.fillStyle = `hsl(${25 + rand() * 6} ${46 + rand() * 8}% ${41 + rand() * 7}%)`; g.fillRect(i * w, y, w, s * 0.5); g.fillStyle = 'rgba(60,30,10,.35)'; g.fillRect(i * w, y, w, 2); g.fillRect(i * w, y, 1.5, s * 0.5); for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(70,35,10,${rand() * 0.1})`; g.fillRect(i * w + rand() * w, y, 1.5, s * 0.5); } } }) }),
    leaves: M({ map: tex(512, 2.6, 2.6, (g, s) => { g.fillStyle = '#5f5a3c'; g.fillRect(0, 0, s, s); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#a98d4c', '#8a6d3a', '#c0a862', '#6d6a3a', '#75572f', '#58602f'][i % 6]; g.save(); g.translate(rand() * s, rand() * s); g.rotate(rand() * 6.3); g.fillRect(-5, -2.5, 6 + rand() * 6, 3 + rand() * 3); g.restore(); } }) }),
    siding: M({ map: tex(64, 0.4, 0.4, (g, s) => { g.fillStyle = '#e6e5df'; g.fillRect(0, 0, s, s); g.fillStyle = 'rgba(70,65,50,.4)'; g.fillRect(0, 0, s, 3); g.fillRect(0, s / 2, s, 3); }) }),
    fence: M({ map: tex(256, 1.5, 3, (g, s) => { g.fillStyle = '#5b5046'; g.fillRect(0, 0, s, s); for (let i = 0; i < 12; i++) { g.fillStyle = `hsl(25 12% ${24 + rand() * 14}%)`; g.fillRect((i * s) / 12, 0, s / 12 - 2, s); } }) }),
    tile: M({ map: tex(128, 0.6, 0.6, (g, s) => { g.fillStyle = '#dcd5c3'; g.fillRect(0, 0, s, s); g.fillStyle = '#3f4653'; g.fillRect(0, 0, s, s / 2); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, 0, 1.5, s); }) }),
    btile: M({ map: tex(128, 0.6, 0.6, (g, s) => { g.fillStyle = '#383d47'; g.fillRect(0, 0, s, s); g.strokeStyle = '#2b2f37'; g.strokeRect(0, 0, s, s); }) }), splash: M({ color: '#a8917c' }),
  };
  const solids = []; // every wall piece (full height): snapping, "does it fit" and walking into walls
  const G = { base: {}, low: {}, full: {}, ceil: {} }, sides = []; let side = ''; // sides: each full-height wall on its own, so the ones in the way can turn see-through
  const wallsOf = new Map(), plainWalls = (q) => wallsOf.get(q) || wallsOf.set(q, []).get(q); // side -> [mesh, the shared material, its own for while it is see-through]. Not kept on the side itself: copying a mesh copies what hangs on it
  function put(g, m, x0, y0, z0, x1, y1, z1) {
    if (x1 - x0 < 0.002 || y1 - y0 < 0.002 || z1 - z0 < 0.002) return;
    const b = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), p = b.attributes.position, n = b.attributes.normal, uv = b.attributes.uv;
    for (let i = 0; i < p.count; i++) Math.abs(n.getY(i)) > 0.5 ? uv.setXY(i, p.getX(i), p.getZ(i)) : Math.abs(n.getX(i)) > 0.5 ? uv.setXY(i, p.getZ(i), p.getY(i)) : uv.setXY(i, p.getX(i), p.getY(i)); // textures in real metres
    (G[g][g === 'full' && side ? m + '|' + side : m] ||= []).push(b);
  }
  /* A wall along x or z, a..b, at line c, with openings [from, to, bottom, top, kind]. Built twice: cut low for the overview, full height for walking. */
  function wall(dir, c, a, b, holes = [], { t = 0.1, mat = 'wall', bottom = 0, top = TOP, solid = true, low = LOW, trim = 'trim' } = {}) {
    const one = (g, u0, u1, y0, y1, m = mat, h = t / 2) => { y1 = g === 'low' ? Math.min(y1, bottom + low) : y1; if (y1 > y0 && u1 > u0) dir === 'x' ? put(g, m, u0, y0, c - h, u1, y1, c + h) : put(g, m, c - h, y0, u0, c + h, y1, u1); };
    const keep = (u0, u1, y0, y1) => { if (solid && u1 > u0 && y1 > y0) solids.push(dir === 'x' ? { x0: u0, x1: u1, z0: c - t / 2, z1: c + t / 2, y0, y1 } : { x0: c - t / 2, x1: c + t / 2, z0: u0, z1: u1, y0, y1 }); };
    const host = !solid && sides.find((q) => q.dir === dir && Math.abs(q.c - c) < Math.max(0.12, q.t / 2 + 0.02) && Math.min(q.b, b) - Math.max(q.a, a) > 0.3); // tile, paint and siding fade with the wall they are on
    if (host) side = host.id; else { side = 'w' + sides.length; sides.push({ id: side, dir, c, t, a, b, bottom, top, on: false, k: 1, mats: [] }); }
    let u = a;
    for (const [h0, h1, y0, y1, kind] of [...holes, [b, b, 0, 0]]) {
      for (const g of ['low', 'full']) {
        one(g, u, h0, bottom, top); one(g, h0, h1, bottom, y0); one(g, h0, h1, y1, top);
        if (kind) { // frame, and glass for windows
          const e = 0.05, hh = t / 2 + 0.015;
          one(g, h0 - e, h0, y0, y1 + e, trim, hh); one(g, h1, h1 + e, y0, y1 + e, trim, hh); one(g, h0 - e, h1 + e, y1, y1 + e, trim, hh);
          if (kind === 'win') { one(g, h0 - e, h1 + e, y0 - 0.04, y0, trim, hh + 0.03); one(g, h0, h1, y0, y1, 'glass', 0.006); if (y1 - y0 > 1) one(g, h0, h1, (y0 + y1) / 2 - 0.02, (y0 + y1) / 2 + 0.02, 'trim', 0.02); }
        }
      }
      keep(u, h0, bottom, top); keep(h0, h1, bottom, y0); keep(h0, h1, y1, top);
      u = h1;
    }
    side = '';
  }
  const W1 = [1.2, 1.87, 0.77, 2.56, 'win'], W2 = [2.84, 3.52, 0.75, 2.53, 'win'], WB = [1.0, 1.76, 0.65, 2.3, 'win'], DB = [2.45, 3.19, 0, 1.99, 'door'], DF = [1.16, 1.93, 0, 2.46, 'door'];
  if (apt) apt.build({ mats, M, tex, rand, G, put, wall, solids }); else { // 14 Harrison itself
  wall('z', 3.76, BACK - 0.05, 9.62); wall('z', 3.9, 9.52, 13.05);
  wall('z', 0.26, BACK - 0.05, -1.8, [[-3.815, -2.9, 0, 2.05, 'door']]); wall('x', -1.85, 0.21, 1.05); wall('z', 1.0, -1.85, 1.0, [[0.02, 0.88, 0, 2.05, 'door']]); wall('x', 1.0, 0.95, 1.14); wall('z', 1.09, 1.0, 8.39); wall('x', 8.34, 0.73, 1.14); wall('z', 0.78, 8.34, 13.05);
  wall('x', -0.19, 1.0, 3.76, [[1.28, 2.03, 0, 2.3, 'door'], [2.2, 3.1, 2.32, 2.68, 'win']]);
  wall('x', 7.56, 2.05, 3.76); wall('z', 2.1, 7.61, 9.57, [[7.73, 8.34, 0, 2.46, 'door']]); // the way to the back hall is open from wall to wall, right up to the ceiling; the bathroom door opens out into it, back toward the kitchen
  wall('x', 9.57, 0.78, 3.9, [DF]); wall('x', 13.0, 0.73, 3.95, [W1, W2], { trim: 'creamt' });
  /* Freddy's Room closet. The scan saw the closet through its open front (no doors) and took it for part of the room; a photo of the emptied room and four video frames, lined up with the walls around them, show where it is. Give or take 3 inches.
     From the door: 4'10" of plain wall, the opening, then a 2 foot nook before the windows. What is behind the plain wall is not known, so it is solid. */
  wall('z', 3.63, 9.62, 11.1, [], { t: 0.44 }); wall('z', 3.46, 11.1, 12.19, [[11.11, 12.1, 0, 2.05, 'door']], { top: 2.4, trim: 'creamt' }); wall('x', 12.24, 3.401, 3.9, [], { mat: 'cream' }); // no wall above 8': an open shelf up there, white inside
  // Kitchen: from the stove's left end to the bathroom the wall stands about 4 inches further out. The scan missed it; measured from three video frames, so give or take an inch.
  wall('z', 3.66, 4.73, 7.51);
  // Evan's Room, right of the closet: a boxed-out wall 14.5 inches deep, with a nook at the bottom of it. The scan caught only its side; how wide it is and the nook come from two video frames, measured against the bookcase standing next to it, so give or take 3 inches.
  wall('z', 3.5225, -1.79, -0.24, [[-1.4, -0.56, 0, 1.41]], { t: 0.365 });
  /* Evan's Room closet. What the scan called closet space is open floor: eight video frames, lined up with the walls around them, show the closet's front wall 2'5" further back, and the scan has a wall there too. Its opening: about 3 ft wide and next to the back wall, from ten video frames sized by the window (the scan also has it at the back wall, but 4'2" wide, maybe with the frame). Give or take 3 inches.
     The video never shows the top of its opening, nor the end toward the building's hallway, so those two are guesses. */
  wall('z', -0.5, -3.91, -2.67); wall('x', -2.67, -0.55, 0.21); wall('x', -3.88, -0.55, 0.21, [], { t: 0.06 });
  put('full', 'trim', -0.45, 1.585, -3.85, -0.17, 1.61, -2.72); put('full', 'trim', -0.45, 1.5, -3.85, -0.43, 1.585, -2.72); for (const z of [-3.85, -2.74]) put('full', 'trim', -0.43, 1.5, z, -0.17, 1.585, z + 0.02); // shelf and the strips it rests on
  put('base', 'wood', -0.5, -0.06, -3.89, 0.21, 0, -2.67); put('ceil', 'wall', -0.55, 2.73, -3.9, 0.21, 2.78, -2.62);
  const rod = (m, x, y, z, l, r2, dir) => { const g = new THREE.CylinderGeometry(r2, r2, l, 10); if (dir === 'z') g.rotateX(Math.PI / 2); else if (dir) g.rotateZ(dir); (G.base[m] ||= []).push(g.translate(x, y, z)); }; // also there when the overview cuts the walls: clothes hang on it
  rod('bark', ROD.x, ROD.y, ROD.z + ROD.len / 2, ROD.len, 0.016, 'z'); for (const z of [-3.84, -2.73]) rod('bulb', ROD.x, ROD.y, z, 0.02, 0.035, 'z'); // rod and end cups
  for (const z of ROD.at) { rod('brass', ROD.x, ROD.y - 0.025, z, 0.07, 0.004); for (const s of [-1, 1]) rod('bark', ROD.x + s * 0.095, ROD.y - 0.1, z, 0.215, 0.007, s * 1.12); rod('bark', ROD.x, ROD.y - 0.145, z, 0.38, 0.005, Math.PI / 2); } // empty hangers
  put('full', 'trim', 3.51, 2.36, 11.1, 3.85, 2.4, 12.19); put('full', 'trim', 3.51, 1.73, 11.1, 3.84, 1.76, 12.19); put('base', 'dark', 3.62, 1.615, 11.1, 3.65, 1.645, 12.19); // its top, shelf and rod
  for (const g of ['low', 'full']) { put(g, 'trim', 3.53, 0.02, 11.13, 3.84, 0.55, 12.1); for (const [y0, y1, n] of [[0.05, 0.27, 2], [0.3, 0.52, 3]]) for (let i = 0; i < n; i++) put(g, 'linen', 3.52, y0, 11.15 + (i * 0.93) / n + 0.012, 3.535, y1, 11.15 + ((i + 1) * 0.93) / n - 0.012); } // the fabric drawers in it: three over two
  for (const g of ['low', 'full']) { const h = g === 'low' ? LOW : TOP; (G[g].trim ||= []).push(new THREE.CylinderGeometry(0.026, 0.026, h, 12).translate(3.785, h / 2, 12.87)); } put('full', 'trim', 3.74, TOP - 0.04, 12.825, 3.83, TOP, 12.915); (G.full.trim ||= []).push(new THREE.CylinderGeometry(0.014, 0.014, 0.66, 10).rotateX(Math.PI / 2).translate(3.63, 2.42, 12.62)); // the nook: a pipe in the corner and a short rod up high
  // thin skins where a room isn't plain white: cream front bedroom, bathroom tile, siding outside, kitchen backsplash
  const skin = { t: 0.008, solid: false };
  for (const a of [['x', 12.945, 0.83, 3.85, [W1, W2]], ['x', 9.625, 0.83, 3.41, [DF]], ['z', 0.835, 9.62, 12.95], ['z', 3.845, 12.29, 12.95], ['z', 3.405, 9.62, 11.1], ['z', 3.405, 11.1, 12.19, [[11.11, 12.1, 0, 2.05]], 2.4]]) wall(a[0], a[1], a[2], a[3], (a[4] || []).map((h) => h.slice(0, 4)), { ...skin, mat: 'cream', top: a[5] || TOP });
  wall('x', 12.186, 3.51, 3.85, [], { ...skin, mat: 'wall' }); // white inside the closet
  for (const a of [['z', 3.706, 7.61, 9.52], ['x', 9.516, 2.15, 3.71], ['x', 7.614, 2.15, 3.71], ['z', 2.154, 8.39, 9.52]]) wall(a[0], a[1], a[2], a[3], [], { ...skin, mat: 'tile', top: 2.1, bottom: 0.1 });
  wall('z', 3.606, 5.38, 6.6, [], { ...skin, mat: 'splash', bottom: 0.92, top: 1.65, low: 0.18 });
  wall('x', BACK, 0.21, 3.81, [WB, DB]);
  wall('x', BACK - 0.056, 0.21, 3.81, [WB, DB].map((h) => h.slice(0, 4)), { ...skin, t: 0.02, mat: 'siding', top: TOP + 0.35 });
  wall('x', BACK - 0.02, -3.94, 0.21, [[-3.17, -2.38, 0.79, 2.2, 'win'], [-1.66, -0.79, 0.7, 2.17, 'win']], { t: 0.09, mat: 'siding', top: TOP + 0.35 });
  put('base', 'conc', -3.94, YARD, BACK - 0.08, 3.81, -0.03, BACK + 0.03);
  // the building's hallway, an estimate
  wall('z', -0.55, -1.9, 13.05); wall('x', -1.85, -0.6, 0.21); wall('x', 13.0, -0.6, 0.73);
  // its door to the street, seen from both sides. What it looks like is a guess. It stays solid when the wall it is in turns see-through, so you can always tell where the way in is
  for (const [m, x0, y0, x1, y1, out] of [['trim', -0.46, 0, -0.36, 2.62, 0.03], ['trim', 0.56, 0, 0.66, 2.62, 0.03], ['trim', -0.36, 2.1, 0.56, 2.18, 0.03], ['trim', -0.5, 2.52, 0.7, 2.66, 0.05], ['pane', -0.36, 2.18, 0.56, 2.52, 0.012], ['conc', -0.42, 0, 0.62, 0.03, 0.09],
    ['street', -0.36, 0.03, 0.56, 2.1, 0.015], ['streetin', -0.26, 0.3, 0.06, 0.88, 0.028], ['streetin', 0.14, 0.3, 0.46, 0.88, 0.028], ['trim', -0.25, 1.12, 0.45, 1.98, 0.024], ['pane', -0.21, 1.16, 0.41, 1.94, 0.03], ['trim', 0.085, 1.16, 0.115, 1.94, 0.036], ['brass', -0.3, 0.07, 0.5, 0.22, 0.024], ['brass', 0.485, 0.94, 0.52, 1.06, 0.075], ['brass', 0.48, 1.14, 0.53, 1.19, 0.035]])
    for (const g of ['low', 'full']) put(g, m, x0, y0, 12.95 - out, x1, g === 'low' ? Math.min(y1, LOW) : y1, 13.05 + out);
  put('base', 'conc', -0.6, -0.06, -1.9, 0.95, 0, 8.34); put('base', 'conc', 0.9, -0.05, 0.96, 1.08, 0.002, 8.34); put('base', 'conc', -0.6, -0.06, 8.34, 0.73, 0, 13.05); put('ceil', 'wall', -0.6, TOP, -1.9, 1.05, TOP + 0.05, 13.05);
  // floors
  put('base', 'wood', 0.73, -0.06, 8.34, 3.95, 0, 13.05); put('base', 'wood', 0.95, -0.06, -1.9, 3.81, 0, 8.4); put('base', 'wood', 0.21, -0.06, BACK - 0.03, 3.81, 0, -1.8); put('base', 'btile', 2.15, 0, 7.61, 3.71, 0.008, 9.52);
  put('base', 'leaves', -3.94, YARD - 0.08, -13.05, 3.71, YARD, BACK - 0.05);
  // fences, steps, cellar hatch
  const F = { t: 0.08, mat: 'plain', bottom: YARD, low: 1.35 };
  wall('z', 3.66, -13.05, BACK - 0.07, [], { ...F, top: YARD + 2.3 }); wall('x', -13.0, -3.94, 3.7, [], { ...F, top: YARD + 2.2 }); wall('z', -3.89, -13.05, BACK - 0.07, [], { ...F, top: YARD + 2.1 });
  { const o = { M, mats, G, phone, YARD, low: F.low, named: (dir, c) => sides.find((q) => q.dir === dir && q.bottom === YARD && Math.abs(q.c - c) < 0.1).id }; fenceWear = hangTarps(o, yardFences(o)); }
  for (const [x, z, k, n, L] of [[3.6, -8.48, 0, 6, 8.94], [-3.83, -8.48, 0, 6, 8.94], [-0.115, -12.94, 1, 5, 7.42]]) for (let i = 0; i <= n; i++) { const t = clamp(-L / 2 + (i * L) / n, 0.03 - L / 2, L / 2 - 0.03), a = x + (k ? t : 0), b = z + (k ? 0 : t); put('low', 'ydark2', a - 0.02, YARD + 1, b - 0.02, a + 0.02, YARD + 2.05, b + 0.02); } // with the fences drawn low, posts still hold up the string lights
  put('base', 'conc', 2.35, YARD, -4.42, 3.3, -0.04, BACK - 0.05);
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) put('base', 'dark', 2.35, -0.23 - i * 0.2, -4.5 - i * 0.26 - k * 0.085, 3.3, -0.2 - i * 0.2, -4.43 - i * 0.26 - k * 0.085);
  for (const x of [2.32]) { put('base', 'dark', x, YARD, -5.42, x + 0.04, YARD + 0.95, -5.38); put('base', 'dark', x, YARD, -4.44, x + 0.04, 0.85, -4.4); }
  const slab = (m, x, y, z, w, h, d, rx, ry) => (G.base[m] ||= []).push(new THREE.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).translate(x, y, z));
  slab('hatch', 0.12, YARD + 0.42, -4.48, 1.0, 0.06, 1.2, -0.64, 0); for (const x of [-0.385, 0.625]) slab('trim', x, YARD + 0.44, -4.48, 0.07, 0.08, 1.24, -0.64, 0); // between Evan's window and the neighbour's, read off two video frames
  for (const x of [2.33]) slab('dark', x, YARD + 1.32, -4.9, 0.045, 0.045, 1.35, -0.73, 0);
  // ceilings and bulbs (walking only)
  for (const [x0, z0, x1, z1, y] of [[0.73, 9.52, 3.95, 13.05, TOP], [0.73, 7.6, 2.1, 9.52, TOP], [2.1, 7.56, 3.81, 9.57, 2.83], [0.95, -0.24, 3.81, 7.6, TOP], [0.21, BACK - 0.05, 3.81, -0.19, 2.73]]) put('ceil', 'wall', x0, y, z0, x1, y + 0.05, z1);
  for (const [x, z, y] of [[2.4, 2.6, TOP], [2.4, 5.6, TOP], [2.4, -2.0, 2.73], [2.3, 11.3, TOP], [1.55, 8.6, TOP]]) (G.ceil.bulb ||= []).push(new THREE.SphereGeometry(0.06, 12, 8).translate(x, y - 0.14, z));
  }
  // open door leaves, drawn in place: [hinge x, hinge z, length, height, direction it points, material]
  /* Doors rest a little ajar, on the side they open to, and swing the rest of the way when you walk up to them.
     hinge x, z, width, height, how far they open, side of the hinge they hang (1 or -1), direction of the wall (0 = along x), material */
  const AJAR = 0.3, swing = (apt?.doors || [[3.19, BACK, 0.74, 1.98, -1.65], [1.28, -0.19, 0.75, 2.29, 1.6, 1], [1.16, 9.57, 0.77, 2.45, -1.6, 1], [2.035, 7.73, 0.61, 2.44, -2.3, 1, -Math.PI / 2], [1.0, 0.88, 0.86, 2.03, -1.55, -1, -Math.PI / 2, 'entry']]).map(([x, z, w, h, turn, side = -1, wallDir = 0, m = 'trim', shut = false, slide = 0, pair = -1], i) => { // slide: this door slides that far along its wall instead; pair: the door it slides past
    const o = new THREE.Group(), leafM = new THREE.Mesh(new THREE.BoxGeometry(w, h, slide ? 0.026 : 0.045).translate((side * w) / 2, h / 2, 0), mats[m]), knob = new THREE.Mesh(slide ? new THREE.CylinderGeometry(0.028, 0.028, 0.029, 16).rotateX(Math.PI / 2).translate((side < 0 ? -w : 0) + (slide < 0 ? w - 0.06 : 0.06), 1, 0) : new THREE.SphereGeometry(0.032, 10, 8).scale(1, 1, 2.6).translate(side * (w - 0.07), 1, 0), mats.brass);
    leafM.castShadow = leafM.receiveShadow = true; o.add(leafM, knob); o.position.set(x, 0.005, z);
    if (slide) for (const [y, t] of [[0.52, 0.74], [1.47, 0.84]]) for (const [a, d, k] of [[0, 0.03, mats.line], [0.05, 0.034, mats[m]]]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w * 0.74 - a, t - a, d).translate((side * w) / 2, y, 0), k); p.raycast = () => {}; o.add(p); }
    if (apt && m === 'dark') { const p = new THREE.Mesh(new THREE.BoxGeometry(w - 0.2, h - 0.3, 0.052).translate((side * w) / 2, h / 2, 0), mats.pane); p.userData.pane = true; o.add(p); } // a glass door
    if (z === BACK || apt?.glassDoor === i) for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.24, 0.052).translate(-w / 2 + (i - 1) * 0.18, 1.12 + j * 0.27, 0), mats.pane); p.userData.pane = true; o.add(p); }
    if (m === 'entry') for (const [y, t] of [[0.55, 0.62], [1.42, 0.86]]) for (const q of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(w * 0.34, t, 0.062).translate((side * w) / 2 + q * w * 0.21, y, 0), mats.entryin); p.raycast = () => {}; o.add(p); } // raised panels
    const rest = wallDir + (shut ? 0 : Math.sign(turn) * AJAR); o.rotation.y = rest; scene.add(o);
    return { o, slide, pair, k: 0, x0: x, z0: z, x: x + (Math.cos(wallDir) * side * w) / 2, z: z - (Math.sin(wallDir) * side * w) / 2, rest, open: wallDir + turn, h, w, side, dir: wallDir, full: wallDir + (Math.abs(turn) > AJAR ? turn : 1.55), sign: Math.sign(turn), to: rest, n: (apt?.doorNames || ['Yard door', 'Evan’s Room door', 'Freddy’s Room door', 'Bathroom door', 'Front door'])[i] };
  });
  function doorCut(k) { for (const t of things.values()) if (t.hook) t.hook.visible = k > 0.95; for (const s of swing) { s.o.scale.y = k; s.o.children.forEach((c, i) => { if (i) c.visible = k > 0.95; }); } } // the overview cuts walls and doors at the same height
  let tight = []; // doors that furniture keeps from opening: { s, id, deg }
  function doorsNear(p) {
    for (const s of swing) {
      if (s.slide) { // bypass doors: only one of the two is open at a time, in Walk the one you stand at
        const q = swing[s.pair], d = (v) => Math.hypot(p.x - v.x, p.z - v.z), set = pref.doors[s.n], to = set ? +(set === 'open') : +(pref.mode === 'walk' && pref.doors[q.n] !== 'open' && d(s) < 1.35 && d(s) < d(q) + (s.to2 ? 0.25 : -0.05)); if (to === (s.to2 || 0)) continue;
        s.to2 = to; const a = s.k; tween(s, 480, (k) => { s.k = a + (to - a) * k; s.o.position.x = s.x0 + Math.cos(s.dir) * s.slide * s.k; s.o.position.z = s.z0 - Math.sin(s.dir) * s.slide * s.k; wear(s); }, redrawShadow); continue;
      }
      const near = pref.mode === 'walk' && Math.hypot(p.x - s.x, p.z - s.z) < 1.35, q = tight.find((t) => t.s === s), room = q ? (Math.max(0, q.deg - 5) * Math.PI) / 180 : 9;
      const set = pref.doors[s.n], want = set === 'shut' ? s.dir : set === 'open' ? s.full : near ? s.open : s.rest, to = s.dir + s.sign * Math.min(Math.abs(want - s.dir), room); if (Math.abs(to - s.to) < 0.001) continue;
      s.to = to; const a = s.o.rotation.y; tween(s, 480, (k) => { s.o.rotation.y = a + (to - a) * k; wear(s); }, redrawShadow);
    }
  }
  const groups = {}, cloths = [], leafy = [], clips = [], covered = []; // Tarp walls: the green cloths, their clamps, and the bits of fence that are away while they hang
  for (const [g, by] of Object.entries(G)) {
    const o = groups[g] = new THREE.Group();
    for (const [m, all] of Object.entries(by)) for (const low of SPLIT == null ? [false] : [false, true]) {
      const list = SPLIT == null ? all : all.filter((x) => { x.computeBoundingBox(); return (x.boundingBox.min.x + x.boundingBox.max.x) / 2 > SPLIT === low; }); if (!list.length) continue;
      const [mat, id] = m.split('|'), own = id && mat !== 'glass' ? mats[mat].clone() : mats[mat], mesh = new THREE.Mesh(mergeGeometries(list), own); mesh.userData.glass = mat === 'glass' || mat === 'see' || mat === 'yvine' || mat === 'yleaf' || mat === 'ylink' /* full of holes: no solid shadow */; mesh.userData.x = low ? SPLIT + 1 : SPLIT - 1; mesh.material = mats[mat]; if (mat === 'ytarp') { mesh.geometry.computeBoundingBox(); cloths.push([mesh, mesh.geometry.boundingBox.max.y]); mesh.renderOrder = -1; /* see-through, and behind everything else that is */ } else if (mat === 'yleaf') { mesh.geometry.computeBoundingBox(); leafy.push([mesh, mesh.geometry.boundingBox.max.y]); } else if (mat === 'yclamp') clips.push(mesh); else if (COVERED.has(mat)) covered.push(mesh); if (/^y/.test(mat)) mesh.raycast = () => {}; /* the look of a yard fence: the plain wall in it takes the clicks */ if (id && mat !== 'glass') { const q = sides.find((w) => w.id === id); q.mats.push(own); plainWalls(q).push([mesh, mats[mat], own]); mesh.userData.side = q; } list.forEach((x) => x.dispose());
      mesh.castShadow = !mesh.userData.glass && mat !== 'gap' && g !== 'ceil'; mesh.receiveShadow = mat !== 'glass'; mesh.matrixAutoUpdate = false; o.add(mesh);
    }
    scene.add(o);
  }
  for (const w of swing) { // a door fades with its wall
    const { x, z } = w.o.position, q = sides.find((v) => (v.dir === 'x' ? Math.abs(v.c - z) < 0.1 && x > v.a - 0.1 && x < v.b + 0.1 : Math.abs(v.c - x) < 0.1 && z > v.a - 0.1 && z < v.b + 0.1)); if (!q) continue;
    for (const c of w.o.children) { const own = c.material.clone(); plainWalls(q).push([c, c.material, own]); c.userData.side = q; q.mats.push(own); }
  }
  const SEE = 0.2, spots = ROOMS.filter((q) => q.id !== 'kitchen').map((q) => { const l = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) l.push([q.r[0] + ((i + 0.5) * (q.r[2] - q.r[0])) / 4, (q.id === 'yard' ? YARD : 0) + 0.3, q.r[1] + ((j + 0.5) * (q.r[3] - q.r[1])) / 4]); return l; });
  function seeThrough() { // Full walls, seen from outside: any wall that hides a good part of a room turns see-through
    const eye = cam.position;
    for (const q of sides) {
      let most = 0; const low = SPLIT != null && (q.dir === 'x' ? q.a : q.c) > SPLIT, under = low && beneath.visible, c = under ? { x: eye.x - beneath.position.x, y: eye.y - beneath.position.y, z: eye.z } : eye;
      if (under || (high && pref.mode !== 'walk' && here(q.dir === 'x' ? q.a : q.c))) for (const l of spots) { if (SPLIT != null && l[0][0] > SPLIT !== low) continue;
        let n = 0; for (const [x, y, z] of l) { const [d, e, u0, u1] = q.dir === 'x' ? [q.c - c.z, z - c.z, c.x, x] : [q.c - c.x, x - c.x, c.z, z], t = d / e; if (!(t > 0 && t < 1)) continue; const u = u0 + (u1 - u0) * t, h = c.y + (y - c.y) * t; if (u > q.a && u < q.b && h > q.bottom && h < q.top) n++; }
        most = Math.max(most, n / l.length);
      }
      const on = most > (q.on ? 0.12 : 0.24); if (on === q.on) continue; q.on = on;
      const a = q.k, b = on ? SEE : 1; for (const [m, , own] of plainWalls(q)) m.material = own; /* its own material only while it is see-through: a shared one is quicker to draw */ for (const m of q.mats) if (!m.transparent) { m.transparent = true; m.needsUpdate = true; }
      tween('see' + q.id, 260, (k) => { q.k = a + (b - a) * k; for (const m of q.mats) { m.opacity = q.k; m.depthWrite = q.k > 0.9; } }, () => { if (!q.on) { for (const m of q.mats) { m.transparent = !!m.userData.see; m.needsUpdate = true; } for (const [m, plain] of plainWalls(q)) m.material = plain; } });
    }
  }
  const labels = new THREE.Group(); scene.add(labels);
  for (const r of ROOMS) if (!r.nolab) {
    const c = document.createElement('canvas'); c.width = 640; c.height = 104; const g = c.getContext('2d');
    g.fillStyle = 'rgba(20,20,22,.78)'; g.beginPath(); g.roundRect(4, 4, 632, 96, 48); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center';
    g.font = '700 58px system-ui, sans-serif'; g.fillText(r.n, 320, 73, 590);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true })); s.scale.set(2.3, 0.374, 1); s.position.set((r.r[0] + r.r[2]) / 2, isOut(r) ? 0.2 : 2.5, r.id === 'yard' && !apt ? -8.6 : (r.r[1] + r.r[3]) / 2); s.renderOrder = 9; labels.add(s);
  }

  /* Outlets: a plate with a yellow edge on the wall, and a yellow lightning bolt over it that stays the same size on screen and shows through furniture. */
  const bolts = new THREE.Group(); scene.add(bolts);
  {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    g.fillStyle = '#ffd60a'; g.strokeStyle = '#1c1c1e'; g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#1c1c1e'; g.beginPath(); [[73, 18], [35, 71], [60, 71], [53, 110], [93, 54], [67, 54]].forEach((q) => g.lineTo(...q)); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const badge = new THREE.SpriteMaterial({ map: t, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false }), yellow = new THREE.MeshBasicMaterial({ color: '#ffd60a', toneMapped: false }), B = (w, h, d, x, y, z) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
    const edge = B(0.112, 0.156, 0.004, 0, 0, 0.002), face = mergeGeometries([B(0.07, 0.114, 0.006, 0, 0, 0.005) /* starts inside the yellow edge: two faces at one depth flicker */, B(0.034, 0.03, 0.004, 0, 0.022, 0.009), B(0.034, 0.03, 0.004, 0, -0.022, 0.009)]), holes = mergeGeometries([0.024, -0.02].flatMap((y) => [B(0.003, 0.01, 0.002, -0.007, y, 0.011), B(0.003, 0.01, 0.002, 0.007, y, 0.011), B(0.005, 0.005, 0.002, 0, y - 0.011, 0.011)]));
    for (const o of OUTLETS) {
      const plate = new THREE.Group(), s = new THREE.Sprite(badge); plate.add(new THREE.Mesh(edge, yellow), new THREE.Mesh(face, mats.trim), new THREE.Mesh(holes, mats.dark)); plate.position.set(o.x, o.y, o.z); plate.rotation.y = o.f;
      s.center.set(0.5, -0.12); s.position.set(o.x + Math.sin(o.f) * 0.02, o.y + 0.078, o.z + Math.cos(o.f) * 0.02); s.renderOrder = 8; for (const q of [s, ...plate.children]) q.raycast = () => {}; s.userData = { o, plate }; bolts.add(s, plate);
    }
  }
  function placeBolts() {
    const walk = pref.mode === 'walk', p = cam.position, k = (2 * Math.tan((cam.fov * Math.PI) / 360) * (phone ? 16 : 26)) / (lastH || 800), near = walk || p.distanceTo(ctl.target) < home() * 1.6; // from far out, over the neighborhood, they would only pile up
    for (const s of bolts.children) if (s.isSprite) {
      const { o, plate } = s.userData, [x0, z0, x1, z1] = ROOMS.find((r) => r.id === o.r).r, e = 0.25;
      s.scale.set(k, k, 1); s.visible = walk ? p.x > x0 - e && p.x < x1 + e && p.z > z0 - e && p.z < z1 + e : near; // walking: only the room you are in, not through its walls
      plate.visible = (high ? cut > 0.95 : o.y + 0.08 < LOW) && (p.x - o.x) * Math.sin(o.f) + (p.z - o.z) * Math.cos(o.f) > 0; // not its back, seen through the wall: // the overview cuts the walls lower than some of them
    }
  }

  /* ---------- Objects ---------- */
  const itemMat = new THREE.MeshLambertMaterial({ vertexColors: true }), things = new Map(), objects = new THREE.Group(), geoCache = new Map(), models = new Map();
  scene.add(objects); const batch = makeBatch({ scene, things, mat: itemMat, can: (id) => !!items[id] && !items[id].m && !PERSON(items[id]) && id !== 'try' }); let batchT = 0;
  let kept = {}; // the holding zone: things that are yours but not placed in this version. They are not in `items`, so nothing in the room sees them
  let items = {}, sel = null, drag = null, carry = null, grip = null, group = new Set(); // group: two or more selected with Ctrl
  const baseOf = (o) => (!o.dr && out(o, 0.06) ? YARD : 0), OVER = (o) => o.s === 'lights' || o.s === 'tarp', shown = (o) => !!(o.b || o.k || pref.full) && !(o.di && shutIn(o)) && (o.s === 'tarp' ? !!pref.tarp : !(pref.tarp && PERSON(o) && out(o, 0.06))); // OVER: only cloth or a cable, so nothing bumps into it. With the yard under tarps nobody is out there
  /* Things in a drawer: their place follows from the drawer, so they slide out with it, move with its furniture and are out of sight when it is shut. */
  const chestOf = (o) => { const p = o.di && items[o.di]; return p && p !== o && drawersOf(p)[o.dn] ? p : null; }, shutIn = (o) => { const p = chestOf(o); return !!p && !((p.dw >> o.dn) & 1); };
  function tuckIn(o, D) {
    const p = chestOf(o); if (!p) return false; const q = drawersOf(p)[o.dn], a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = q.x + o.ku, z = q.z + drawerPull(p, D || pulled(p))[o.dn] - o.kv;
    o.x = p.x + x * c + z * s; o.z = p.z - x * s + z * c; o.y = p.y + (q.y + 0.02) / INCH; o.r = (p.r + o.ka) % 360; return true;
  }
  const leaveDrawer = (o) => { if (o.di) o.di = o.dn = o.ku = o.kv = o.ka = ''; }, inDrawersOf = (id) => Object.keys(items).filter((k) => items[k].di === id);
  function settleAt(o, p, n, x, z) { // the spot in that drawer nearest to x, z (in the furniture's own directions); false when it doesn't fit
    const q = drawersOf(p)[n], from = o.di ? o.ka : ((Math.round((o.r - p.r) / 90) * 90) % 360 + 360) % 360, L = drawerPull(p, pulled(p))[n]; if (o.h * INCH > q.h * 0.98) return false;
    for (const ka of [from, (from + 90) % 360]) { const side = ka % 180 !== 0, hw = ((side ? o.d : o.w) * INCH) / 2, hd = ((side ? o.w : o.d) * INCH) / 2, mx = q.w / 2 - 0.022 - hw, md = q.d - 0.01 - hd; if (mx < 0 || md < hd + 0.012) continue; Object.assign(o, { di: Object.keys(items).find((k) => items[k] === p), dn: n, ka, ku: clamp(x - q.x, -mx, mx), kv: clamp(q.z + L - z, hd + 0.012, md) }); return true; }
    return false;
  }
  function drawerUnder(o, floor, grab, dx, dz) { // the open drawer under the pointer, if any: true when it went in (or is too tall for it)
    let best = null; for (const p of Object.values(items)) {
      if (!p.dw || p === o || !shown(p) || riding.has(p) || !drawersIn(p)) continue; const L = drawerPull(p, pulled(p)), a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a);
      drawersOf(p).forEach((q, n) => { if (!(L[n] > 0.04)) return; const g = onPlane(baseOf(p) + p.y * INCH + q.y + 0.02 + (o.di ? grab : 0)); if (!g) return; const u = g.x + dx - p.x, v = g.z + dz - p.z, x = u * c - v * s, z = u * s + v * c, far = g.distanceTo(cam.position); if (Math.abs(x - q.x) < q.w / 2 + 0.02 && z > q.z - 0.03 && z < q.z + L[n] + 0.05 && (!best || far < best.far)) best = { p, n, x, z, far, q }; });
    }
    if (!best) return false; if (settleAt(o, best.p, best.n, best.x, best.z)) { tuckIn(o); return true; } if (o.h * INCH > best.q.h * 0.98) { snug = { p: best.p, gap: best.q.h / INCH }; return true; } return false;
  }
  function readItems() {
    const saved = api.get(), out = {}; kept = {};
    for (const [id, o] of Object.entries(START)) out[id] = { b: 0, k: 0, f: 0, u: '', m: '', ...o };
    for (const [id, v] of Object.entries(saved)) { if (v === 'x') { if (!LOCKED.has(id)) delete out[id]; } else if (typeof v === 'string') { const o = unpack(v); if (o?.hz && !LOCKED.has(id)) { delete out[id]; kept[id] = o; } else if (o) out[id] = LOCKED.has(id) ? { ...out[id], c: o.c, t: o.t } : o; } }
    for (const [id, o] of Object.entries(out)) for (let p = o, n = 0; p?.di; p = out[p.di]) if (p.di === id || ++n > 9) { leaveDrawer(o); break; } // in its own drawer, or in a ring of them: bad data that would never finish drawing
    if (trial) { // the listing stands in for yours, which is only hidden
      const q = out[trial.list[trial.i].id], n = trial.list[trial.i], now = items.try; if (q) { out.try = { ...q, n: n.n, w: clamp(n.w, 10, 300), d: clamp(n.d, 10, 200), h: clamp(n.h, 5, 120), u: '', m: '', i: '', ft: '', ...(now ? { x: now.x, z: now.z, r: now.r } : {}) }; delete out[n.id]; } else queueMicrotask(tryOff);
    }
    return out;
  }
  /* Clothes on a door: their place always follows from the door, so they swing with it. */
  const unpack = (s) => unpackFor(s, swing.length, rodOf);
  function hinge(o) {
    const R = rodOf(o.dr); if (R) { o.x = R.x; o.z = R.z + R.len * clamp(o.du, 0.03, 0.97); o.y = Math.max(0, rnd((R.y - 0.055) / INCH - o.h * 0.92, 2)); const t = (((o.r - R.turn) % 360) + 360) % 360; o.r = R.turn + (t > 90 && t < 270 ? 180 : 0); return; }
    const s = swing[Math.abs(o.dr) - 1], face = Math.sign(o.dr), a = s.o.rotation.y, c = Math.cos(a), n = Math.sin(a), half = (o.w * INCH) / 2 + 0.01, u = s.side * (s.w > 2 * half ? clamp(o.du, half, s.w - half) : s.w / 2), v = face * (0.024 + (o.d * INCH) / 2);
    o.x = s.o.position.x + u * c + v * n; o.z = s.o.position.z - u * n + v * c; o.r = ((((a * 180) / Math.PI + (face > 0 ? 0 : 180)) % 360) + 360) % 360;
  }
  function onRod(o, z, R) { // the nearest free hanger there, or a free bit of rod
    const l = Object.values(items).filter((p) => p !== o && p.dr === R.dr).map((p) => p.z), free = (q) => q > R.z + 0.05 && q < R.z + R.len - 0.05 && l.every((p) => Math.abs(p - q) > R.gap), h = R.at.filter((q) => free(q) && Math.abs(q - z) < 0.14).sort((a, b) => Math.abs(a - z) - Math.abs(b - z))[0]; let q = h;
    for (let i = 0; q == null && i < 100; i++) for (const s of [1, -1]) if (q == null && free(z + s * i * 0.02)) q = z + s * i * 0.02; return q == null ? null : (q - R.z) / R.len;
  }
  function wear(s) { const i = swing.indexOf(s) + 1; let mine = false; for (const [id, o] of Object.entries(items)) if (Math.abs(o.dr) === i && things.has(id)) { place(id); mine ||= id === sel || group.has(id); } if (mine || (pane?.door && i === 1)) outline(); }
  function doorAt(o) { // the door under the pointer, and which side of it; once something hangs there the whole height of the door counts, also where the overview cuts it off
    let best = null; swing.forEach((s, i) => {
      const m = new THREE.Matrix4().makeRotationY(s.o.rotation.y).setPosition(s.o.position).invert(), r = ray.ray.clone().applyMatrix4(m), at = r.intersectBox(new THREE.Box3(new THREE.Vector3(Math.min(0, s.side * s.w), 0, -0.023), new THREE.Vector3(Math.max(0, s.side * s.w), s.h * (Math.abs(o.dr) === i + 1 ? 1 : s.o.scale.y), 0.023)), new THREE.Vector3());
      if (at) { const far = at.distanceTo(r.origin); if (!best || far < best.far) best = { far, dr: (r.origin.z > 0 ? 1 : -1) * (i + 1), du: Math.abs(at.x), s }; }
    });
    for (const R of RODS) { const at = ray.ray.intersectBox(new THREE.Box3(new THREE.Vector3(R.x - R.half, R.y - 0.85, R.z), new THREE.Vector3(R.x + R.half, R.y + 0.12, R.z + R.len)), new THREE.Vector3()), far = at ? at.distanceTo(ray.ray.origin) : Infinity, du = at && (!best || far < best.far) ? onRod(o, at.z, R) : null; if (du != null) best = { far, dr: R.dr, du }; }
    const leaf = new Set(swing.map((s) => s.o.children[0])), w = best && ray.intersectObjects(wallsNow().filter((m) => !leaf.has(m)), false)[0]; return w && w.distance < best.far - 0.03 ? null : best;
  }
  const hookY = (o, s) => Math.max(0, rnd(s.h / INCH - o.h - 4, 4)), hookOn = (o, q) => { if (q.s && o.dr !== q.dr) o.y = hookY(o, q.s); o.dr = q.dr; o.du = q.du; hinge(o); };
  function unhook(o) { if (onGlass(o)) [o.w, o.h, o.d] = o.s === 'blinds' ? [34, 50, 2] : [60, 84, 4]; if (o.dr) { o.r = (Math.round(o.r / 90) * 90) % 360; o.dr = o.du = ''; } }
  const PERSON = (o) => (o.s === 'person' || o.s === 'freddy') && !o.m, tallOf = (o) => (PERSON(o) ? stature(o) : o.h);
  const pulled = (o) => Array.from({ length: drawersIn(o) }, (_, i) => ((o.dw || 0) >> i) & 1), reclined = (o) => seatsOf(o).map((_, i) => ((o.rc || 0) >> i) & 1), howOf = (o, f = o.f) => (ARM(o) ? armLook(o) : o.rc ? [f, reclined(o)] : LEDDED(o) ? { led: o.jc, cs: o.cs } : rodOf(o.dr) ? { rod: 1 } : o.bp ? { cups: 1 } : o.pl ? { pool: 1 } : o.mu ? { music: 1 } : o.s === 'onend' ? { vs: o.vs, f } : o.dw ? [f, pulled(o)] : f); // which drawers are out
  const shapeKey = (o) => [o.m || (o.vs ? 'onend/' + o.vs : o.bp ? 'plastic/cups' : o.pl ? 'multigame/pool' : o.mu ? 'frame/music' : o.s), o.w, o.h, o.d, o.c, o.dw ? o.f + 'w' + o.dw : o.rc ? o.f + 'r' + o.rc : o.f, o.lo ? 'off' : o.br || '', LEDDED(o) ? o.jc + (o.cs || '') : ARM(o) ? Object.values(armLook(o)).join('/') : '', o.pic || '', PERSON(o) && o.f === 1 ? o.y : '', o.s === 'freddy' ? 'a' + [o.a || 0, o.ha || 0, o.ve || 0, o.tp ?? '', o.bt ?? '', o.bc || '', o.hc || ''].join('.') : '', o.dr ? 'd' + Math.abs(o.dr) + '/' + o.y : ''].join();
  function place(id) { const o = items[id], t = things.get(id); if (o.di && !tuckIn(o) && !chestOf(o) && items[o.di] === undefined) leaveDrawer(o); if (o.dw) for (const k of inDrawersOf(id)) if (things.has(k)) place(k); if (o.dr) { hinge(o); tweens.delete('face' + id); } t.obj.position.set(o.x, baseOf(o) + o.y * INCH, o.z); if (!tweens.has('face' + id)) t.obj.rotation.y = (o.r * Math.PI) / 180; }
  function sync() { // make the scene match `items`
    for (const [id, t] of things) if (!items[id]) { things.delete(id); t.glass?.free(); pop(t, 0, () => { objects.remove(t.obj); }); }
    for (const [id, o] of Object.entries(items)) {
      let t = things.get(id); const key = shapeKey(o);
      if (!t) { const obj = new THREE.Group(); obj.userData.id = id; objects.add(obj); t = { obj, key: '', on: null }; things.set(id, t); }
      if (PERSON(o)) { pose(o, o.f); if (t.pose != null && t.pose !== o.f) settleIn(id); t.pose = o.f; }
      if (t.key !== key) { t.key = key; dress(t, o, key); }
      clear(t, o); place(id);
      const on = shown(o) && !veil.has(id) && stands(o.x);
      if (t.on !== on) { const first = t.on === null && !ready; t.on = on; if (first) { t.obj.visible = on; } else pop(t, on ? 1 : 0); }
    }
    if (into && !items[into]) lookOut();
    if (sel && !(items[sel] && shown(items[sel]))) select(null);
    if (group.size && [...group].some((id) => !items[id] || !shown(items[id]))) selectMany(group);
    stack(); redrawShadow(); outline(); lampButton(); tray();
  }
  function clear(t, o) { // see-through objects draw with a material of their own
    if (t.cloth) { tarps.tone(t.cloth, o); return; }
    const m = t.obj.children[0]; if (t.glass) t.glass.visible = !o.t; if (!m?.isMesh) return; if (!o.t) { m.material = itemMat; return; } t.mat ||= Object.assign(itemMat.clone(), { transparent: true, depthWrite: false }); t.mat.opacity = 1 - o.t / 100; m.material = t.mat;
  }
  /* Mirrors show the room. Kept light: each has a small picture of just what it can see, one mirror redraws per frame, and none while the view is still. */
  const MSIZE = phone ? 384 : 768, eye2 = new THREE.PerspectiveCamera(), mPlane = new THREE.Plane(), mv = () => new THREE.Vector3(), mP = mv(), mN = mv(), mC = mv(), mT = mv(), mQ = new THREE.Vector4(), mClip = new THREE.Vector4(), mCrop = new THREE.Matrix4(), mSeen = new THREE.Frustum(), mAll = new THREE.Matrix4(); let changes = 1;
  const pictures = new Map(); // each photo loaded once
  function hung(o) { // your pictures, just in front of the drawn ones, each filling its frame (cropped to its shape, never stretched)
    const list = picsOf(o); return artSpots(o.s, o.w * INCH, o.h * INCH).slice(0, list.length).map(([x, y, w, h], i) => {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h).translate(x, y, (o.d * INCH) / 2 + 0.001), new THREE.MeshLambertMaterial()); m.visible = false; m.receiveShadow = true;
      let p = pictures.get(list[i]); if (!p) { p = new THREE.TextureLoader().loadAsync('/api/photo/' + list[i]).then((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = phone ? 2 : 8; return t; }); pictures.set(list[i], p); p.catch(() => pictures.delete(list[i])); }
      p.then((t) => { const k = t.image.width / t.image.height / (w / h), u = m.geometry.attributes.uv; for (let q = 0; q < u.count; q++) u.setXY(q, k > 1 ? 0.5 + (u.getX(q) - 0.5) / k : u.getX(q), k > 1 ? u.getY(q) : 0.5 + (u.getY(q) - 0.5) * k); m.material.map = t; m.material.needsUpdate = true; m.visible = true; invalidate(); }).catch(() => { /* the drawn picture stays */ }); return m;
    });
  }
  function mirrorOf(o) {
    const g = new THREE.Mesh(mirrorGlass(o.s, o.w, o.h, o.d), new THREE.ShaderMaterial({ uniforms: { map: { value: null }, at: { value: new THREE.Matrix4() } }, vertexShader: 'uniform mat4 at; varying vec4 v; void main() { v = at * vec4(position, 1.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D map; varying vec4 v; void main() { gl_FragColor = vec4(texture2DProj(map, v).rgb * vec3(0.93, 0.95, 0.95) + 0.012, 1.0);\n#include <colorspace_fragment>\n}' }));
    g.geometry.computeBoundingSphere(); g.material.visible = false; g.seen = 0; g.free = () => { g.visible = false; g.shot?.dispose(); g.geometry.dispose(); g.material.dispose(); }; return g;
  }
  function reflect() { // draws the one mirror in view that is most out of date; true when others are still waiting
    let next = null, left = 0; mSeen.setFromProjectionMatrix(mAll.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse.copy(cam.matrixWorld).invert()));
    for (const t of things.values()) {
      const g = t.glass; if (!g || !g.visible || !t.obj.visible || g.seen === changes) continue; g.updateWorldMatrix(true, false);
      if (!mSeen.intersectsObject(g)) continue; mP.setFromMatrixPosition(g.matrixWorld); mP.copy(g.geometry.boundingSphere.center).applyMatrix4(g.matrixWorld); mN.set(0, 0, 1).transformDirection(g.matrixWorld); if (mC.setFromMatrixPosition(cam.matrixWorld).sub(mP).dot(mN) < 0.01) continue;
      left++; if (!next || g.seen < next.seen) next = g;
    }
    if (!next) return false; const g = next; g.seen = changes;
    mP.copy(g.geometry.boundingSphere.center).applyMatrix4(g.matrixWorld); mN.set(0, 0, 1).transformDirection(g.matrixWorld); mC.setFromMatrixPosition(cam.matrixWorld);
    // the eye, mirrored to the other side of the glass
    const flip = (v) => v.addScaledVector(mN, -2 * mT.copy(v).sub(mP).dot(mN)), ahead = mv().set(0, 0, -1).applyMatrix4(cam.matrixWorld);
    eye2.position.copy(flip(mC)); eye2.up.set(0, 1, 0).transformDirection(cam.matrixWorld).reflect(mN); eye2.lookAt(flip(ahead)); eye2.near = cam.near; eye2.far = cam.far; eye2.updateMatrixWorld(); eye2.matrixWorldInverse.copy(eye2.matrixWorld).invert(); eye2.projectionMatrix.copy(cam.projectionMatrix);
    // only the part of the view the glass covers, so a small picture is sharp and most of the building is skipped
    const pos = g.geometry.attributes.position; let x0 = 1, x1 = -1, y0 = 1, y1 = -1; mAll.multiplyMatrices(eye2.projectionMatrix, eye2.matrixWorldInverse).multiply(g.matrixWorld);
    for (let i = 0; i < pos.count; i++) { mQ.set(pos.getX(i), pos.getY(i), pos.getZ(i), 1).applyMatrix4(mAll); if (mQ.w < 0.02) { x0 = y0 = -1; x1 = y1 = 1; break; } const x = mQ.x / mQ.w, y = mQ.y / mQ.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    x0 = clamp(x0 - 0.01, -1, 1); x1 = clamp(x1 + 0.01, -1, 1); y0 = clamp(y0 - 0.01, -1, 1); y1 = clamp(y1 + 0.01, -1, 1); if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return left > 1;
    eye2.projectionMatrix.premultiply(mCrop.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1));
    g.material.uniforms.at.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(eye2.projectionMatrix).multiply(eye2.matrixWorldInverse).multiply(g.matrixWorld);
    // nothing behind the glass (the wall it hangs on) may get in the way: the near plane becomes the mirror itself
    mPlane.setFromNormalAndCoplanarPoint(mN, mP).applyMatrix4(eye2.matrixWorldInverse); const e = eye2.projectionMatrix.elements; mClip.set(mPlane.normal.x, mPlane.normal.y, mPlane.normal.z, mPlane.constant);
    mQ.set((Math.sign(mClip.x) + e[8]) / e[0], (Math.sign(mClip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); mClip.multiplyScalar(2 / mClip.dot(mQ)); e[2] = mClip.x; e[6] = mClip.y; e[10] = mClip.z + 1; e[14] = mClip.w; eye2.projectionMatrixInverse.copy(eye2.projectionMatrix).invert();
    g.shot ||= new THREE.WebGLRenderTarget(MSIZE, MSIZE, { type: THREE.HalfFloatType, samples: phone ? 0 : 4 });
    const off = []; for (const t of things.values()) if (t.glass?.visible) { t.glass.visible = false; off.push(t.glass); } for (const q of [labels, bolts, box, ...boxes]) if (q.visible) { q.visible = false; off.push(q); } // another mirror in this one shows plain glass; room names and outlines stay out
    const was = renderer.getRenderTarget(); renderer.setRenderTarget(g.shot); renderer.clear(); renderer.render(scene, eye2); renderer.setRenderTarget(was); for (const q of off) q.visible = true;
    g.material.uniforms.map.value = g.shot.texture; g.material.visible = true; return left > 1;
  }
  let tarps = null;
  function dress(t, o, key) {
    t.cloth?.free(); t.cloth = null; if (o.s === 'tarp' && !o.m) { tarps ||= makeTarps({ items: () => items, things, seen: (id) => shown(items[id]), base: baseOf, phone }); t.obj.clear(); t.obj.add((t.cloth = tarps.sheet(o))); t.hook = null; return; }
    let g = geoCache.get(key);
    if (!g || o.m) { g = buildShape(o.m ? 'box' : o.s, o.w, o.h, o.d, o.c, PERSON(o) ? [o.f, o.y, o] : howOf(o)); if ((o.lo || o.br) && isLamp(o)) { const q = o.lo ? unlit(g) : dimmed(g, o.br / 100); g.dispose(); g = q; } if (!o.m) { geoCache.set(key, g); if (geoCache.size > 300) { const k = geoCache.keys().next().value; geoCache.delete(k); } } }
    const mesh = new THREE.Mesh(g, itemMat); mesh.castShadow = o.h > 1; mesh.receiveShadow = true; t.obj.clear(); t.obj.add(mesh); t.glass?.free(); t.glass = null; if (t.art) { for (const m of t.art) { m.geometry.dispose(); m.material.dispose(); } t.art = null; } if (isArt(o) && o.pic && !o.mu && !isFrame(o)) { t.art = hung(o); t.obj.add(...t.art); } if (o.s === 'hoop' && !o.m && !o.lo) { t.art = [stripGlow(o)]; t.obj.add(...t.art); } if (!o.m && /mirror$/.test(o.s)) t.obj.add((t.glass = mirrorOf(o)));
    t.hook = null; if (o.dr && !rodOf(o.dr) && !onGlass(o)) { // a flat steel hook over the top of the door
      const s = swing[Math.abs(o.dr) - 1], y0 = (o.y + o.h * 0.96) * INCH, up = Math.max(0.01, s.h - y0 + 0.012), z = (-o.d * INCH) / 2, g = new THREE.Group(), bar = (w, h, d, y, q) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, y, q), mats.pale); g.add(m); };
      bar(0.03, up, 0.004, up / 2, z + 0.002); bar(0.03, 0.004, 0.056, up, z - 0.024); bar(0.03, 0.05, 0.004, up - 0.025, z - 0.05); bar(0.03, 0.004, 0.05, 0.004, z + 0.025); g.position.y = o.h * 0.96 * INCH; g.visible = swing[0].o.scale.y > 0.95; t.obj.add(g); t.hook = g;
    }
    if (o.m) model(o.m).then((src) => { if (t.key !== key) return; const m = src.scene.clone(); m.scale.set((o.w * INCH) / src.size.x, (o.h * INCH) / src.size.y, (o.d * INCH) / src.size.z); t.obj.clear(); t.obj.add(m); redrawShadow(); }).catch(() => { /* the plain box of the right size stays */ });
  }
  function pop(t, to, done) {
    const from = t.obj.visible ? t.obj.scale.x : 0.001; t.obj.visible = true;
    tween(t, 240, (k) => t.obj.scale.setScalar(Math.max(0.001, from + (to - from) * k)), () => { t.obj.visible = to > 0; redrawShadow(); done?.(); });
  }
  /* 3D files: loaded once each, textures shrunk to 1024 so one heavy download can't slow the page */
  let loaderP = null;
  const loader = () => (loaderP ||= Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]).then(([a, b, c]) => new a.GLTFLoader().setDRACOLoader(new b.DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.180.0/examples/jsm/libs/draco/gltf/')).setMeshoptDecoder(c.MeshoptDecoder)));
  async function readModel(buf) {
    const { scene: s } = await (await loader()).parseAsync(buf, '');
    const box = new THREE.Box3().setFromObject(s), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3()); let tris = 0;
    if (!(size.x > 0 && size.y > 0 && size.z > 0)) throw new Error('empty');
    s.traverse((o) => {
      if (o.isLight || o.isCamera) o.visible = false;
      if (!o.isMesh) return;
      tris += (o.geometry.index?.count ?? o.geometry.attributes.position.count) / 3; o.castShadow = o.receiveShadow = true;
      for (const m of [o.material].flat()) { if (m.metalness > 0.5) m.metalness = 0.5; for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap']) { const im = m[k]?.image; if (im && Math.max(im.width, im.height) > 1024) { const f = 1024 / Math.max(im.width, im.height), c = document.createElement('canvas'); c.width = Math.max(1, im.width * f); c.height = Math.max(1, im.height * f); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); m[k].image = c; m[k].needsUpdate = true; } } }
    });
    s.position.sub(new THREE.Vector3(mid.x, box.min.y, mid.z)); const holder = new THREE.Group(); holder.add(s);
    return { scene: holder, size, tris };
  }
  const model = (id) => { if (!models.has(id)) { const p = fetch('/api/model/' + id).then((r) => { if (!r.ok) throw new Error('missing'); return r.arrayBuffer(); }).then(readModel); p.catch(() => models.delete(id)); models.set(id, p); } return models.get(id); };

  /* Does it fit? Footprints that cross a wall or another object at the same height. */
  const corners = (o, g = 0.025) => { const a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), w = Math.max(0.01, (o.w * INCH) / 2 - g), d = Math.max(0.01, (o.d * INCH) / 2 - g); return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [o.x + x * c + z * s, o.z - x * s + z * c]); };
  const apart = (A, B) => { for (const P of [A, B]) for (let i = 0; i < 4; i++) { const [x0, z0] = P[i], [x1, z1] = P[(i + 1) % 4], nx = z1 - z0, nz = x0 - x1, pr = (Q2) => Q2.map(([x, z]) => x * nx + z * nz), a = pr(A), b = pr(B); if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return true; } return false; };
  const areas = (o, g = 0.025, lo = -Infinity, hi = Infinity) => { const a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return (bulk(o)?.filter((q) => q[4] < hi && q[5] > lo) || footprint(o)).map(([x0, z0, x1, z1]) => { const e = Math.min(g, (x1 - x0) / 2 - 0.005, (z1 - z0) / 2 - 0.005); return [[x0 + e, z0 + e], [x1 - e, z0 + e], [x1 - e, z1 - e], [x0 + e, z1 - e]].map(([x, z]) => [o.x + x * c + z * s, o.z - x * s + z * c]); }); }; // the floor it really covers: an L is two rectangles. lo, hi: only its parts between these heights above its own bottom (a hoop is open under the rim)
  const touch = (A, B) => A.some((a) => B.some((b) => !apart(a, b)));
  const TUCK = new Set(['chair', 'foldchair', 'office', 'stool', 'bench', 'barchair']), TBL = new Set(['plastic', 'table', 'round', 'desk', 'standing', 'island', 'picnic', 'ldesk', 'poker', 'pingpong', 'beerpong']);
  const rolled = (o) => o.s === 'screen' && o.f && !o.m, yOf = (o) => (rolled(o) ? o.y + o.h - 4 : o.y), hOf = (o) => (rolled(o) ? 4 : o.h);
  const pairs = (a, b) => (a.s === 'umbrella' && TBL.has(b.s)) || (a.s === 'overtoilet' && b.s === 'toilet') || (a.s === 'showercurtain' && b.s === 'tub') || (a.s === 'windowac' && covers(b)); // made to go through or around each other
  function clash(id, shed) { // shed: its walls count too (only for finding a free place); being in or through the shed is never an overlap
    const o = items[id]; if (!o || o.h <= 1 || OVER(o) || o.di || onGlass(o)) return ''; // lights are only a cable: nothing bumps into them
    const bottom = baseOf(o) + yOf(o) * INCH, y0 = bottom + 0.03, y1 = y0 + hOf(o) * INCH - 0.06, A = corners(o), L = areas(o);
    if (o.s !== 'hammock' && !o.dr) for (const s of solids) if (s.y1 > y0 && s.y0 < y1 && touch(L, [[[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]]])) return 'a wall';
    for (const [k, p] of Object.entries(items)) {
      if (k === id || !shown(p) || p.di || onGlass(p) || p.h <= 1 || OVER(p) || (rodOf(o.dr) && p.dr === o.dr) || pairs(o, p) || pairs(p, o) || (!shed && (p.s === 'shed' || o.s === 'shed')) || (p.s === 'shed' && o.h + o.y < p.h * 0.84 && A.every(([x, z]) => over(p, x, z))) || (TUCK.has(o.s) && TBL.has(p.s)) || (TUCK.has(p.s) && TBL.has(o.s)) || (PERSON(o) && o.f && TBL.has(p.s)) || (PERSON(p) && p.f && TBL.has(o.s)) || on(o, p) || on(p, o)) continue;
      const q = baseOf(p) + yOf(p) * INCH; const flat = WALLED.has(o.s) && WALLED.has(p.s); if (q + hOf(p) * INCH > y0 && q < y1 && touch(flat ? areas(o, 0.004) : bulk(o) ? areas(o, 0.025, q + 0.03 - bottom, q + hOf(p) * INCH - 0.03 - bottom) : L, areas(p, flat ? 0.004 : 0.025, y0 - q, y1 - q))) return p.n; // flat things on one wall are only an inch deep
    }
    return '';
  }
  const leafAt = (s, deg, u, v) => { const t = s.dir + (s.sign * deg * Math.PI) / 180, c = Math.cos(t), n = Math.sin(t); return [s.o.position.x + s.side * u * c + v * n, s.o.position.z - s.side * u * n + v * c]; };
  function checkDoors() { // swing each door to a right angle and note the first thing it would hit
    tight = [];
    for (const s of swing) {
      if (s.slide) continue; // never swings into anything
      let hit = null;
      for (const [id, o] of Object.entries(items)) {
        const y = baseOf(o) + yOf(o) * INCH; if (o.b || o.dr || !shown(o) || OVER(o) || o.h <= 1 || y > s.h || y + hOf(o) * INCH < 0.03 || Math.hypot(o.x - s.o.position.x, o.z - s.o.position.z) > s.w + (Math.hypot(o.w, o.d) * INCH) / 2) continue;
        const A = areas(o, 0.01, -y, s.h - y); for (let deg = 0; deg <= 85 && deg < (hit?.deg ?? 99); deg += 5) if (touch(A, [[leafAt(s, deg, 0.05, -0.02), leafAt(s, deg, s.w, -0.02), leafAt(s, deg, s.w, 0.02), leafAt(s, deg, 0.05, 0.02)]])) { hit = { s, id, deg }; break; }
      }
      if (hit) tight.push(hit);
    }
    if (!trial) for (const [n, id] of Object.entries(pref.hush)) if (!items[id] || (shown(items[id]) && !tight.some((t) => t.s.n === n && t.id === id))) { delete pref.hush[n]; savePref(); } // it was moved out of the way: warn again next time
    return tight;
  }
  const theDoor = (s) => (s.n.includes('’s ') ? s.n : 'the ' + s.n.toLowerCase());
  const swingDoors = () => doorsNear(cam.position), doorNote = (id) => { const t = tight.find((q) => q.id === id); return t ? `Blocks ${theDoor(t.s)}: ${t.deg < 15 ? 'it can’t open' : `it opens only ${t.deg}°`}` : ''; };
  const SMALL = new Set(['papertowel', 'tissue', 'foodbox', 'shoes', 'pocket', 'colander', 'sauce', 'dishsoap', 'sponges', 'airfryer', 'crock', 'cups', 'bowl', 'bowls', 'chips', 'cereal', 'cookies', 'popcorn', 'snackjar', 'griddle', 'induction', 'dishrack', 'spice', 'spinrack', 'pots', 'pot', 'pan', 'microwave', 'toaster', 'coffee', 'kettle', 'knives', 'tvstandup', 'laptop', 'keyboard', 'projector', 'books', 'plates', 'mugs', 'folded', 'crate', 'beers', 'soundbar', 'satellite', 'ampbox', ...KIND.small]), LIGHT = new Set([...KIND.light, 'minibin', 'box', 'cylinder', 'plant', 'basket', 'hamper', 'cooler', 'bin', 'lamp', 'subwoofer']), HOLDS = new Set([...KIND.holds, 'plastic', 'shoerack', 'grill', 'utensildrawer', 'airfryer', 'dishrack', 'spice', 'spinrack', 'toaster', 'subwoofer', 'partyspeaker', 'radiator', 'multigame', 'foosball', 'pool', 'pingpong', 'airhockey', 'beerpong', 'poker', 'induction', 'griddle', 'shelf', 'console', 'wire', 'upper', 'ledge', 'projstand', 'fridge', 'minifridge', 'crate', 'cooler', 'basket', 'hamper', 'books', 'folded', 'microwave', 'ottoman', 'ac', 'picnic', 'vanity', 'cylinder', 'stool', 'counter', 'sinkcounter', 'stove', 'table', 'round', 'desk', 'ldesk', 'standing', 'island', 'dresser', 'nightstand', 'wardrobe', 'cart', 'cubes', 'washer', 'dishwasher', 'box', 'bench', 'bed', 'softbed', 'bunk']), BEDS = new Set(['bed', 'softbed', 'bunk']);
  const WALLED = new Set(['darts', 'ledge', 'lights', 'jacket', 'hoodie', 'utensils', 'panrack', 'sconce', 'globe', 'wallmirror', 'roundmirror', ...KIND.wall]), HANGS = new Set(['projector', ...WALLED]), STACKS = new Set(['washer', 'dishwasher', 'cubes', 'box', 'dresser', 'nightstand', 'cooler', 'crate', 'bench', 'flatbench', 'plyobox', 'aerostep', 'walkpad', 'movingbox', 'trunk', 'keg']); // bigger things that go on top of each other
  const isSmall = (o) => !o.m && (SMALL.has(o.s) || ((o.s === 'dishwasher' || o.s === 'utensildrawer') && o.h < 24)), stows = (o) => isSmall(o) || (LIGHT.has(o.s) && o.h <= 30 && Math.max(o.w, o.d) <= 40);
  let riding = new Set(); // what is standing on the thing being dragged: not somewhere to land
  const holders = (o) => Object.values(items).filter((p) => p !== o && shown(p) && !p.m && !riding.has(p) && (stows(o) ? HOLDS.has(p.s) : STACKS.has(o.s) && STACKS.has(p.s) && p.h > 3 && o.w * o.d <= p.w * p.d * 1.15));
  const places = (p, all) => (p.s === 'cooler' && p.f ? [] : levels(p)).filter((l) => all || !l[2] || !DOORED.has(p.s) || p.f).map(([y, gap, inside]) => ({ y: p.y + y, gap, inside })); // behind shut doors there is nowhere to put anything
  const DOORED = new Set(['cooler', 'fridge', 'minifridge', 'utensildrawer', 'wardrobe', 'counter', 'sinkcounter', 'vanity', 'upper', 'stove']);
  /* A TV hangs on a rolling stand: it is on one when it is where the bracket holds it. */
  const ARM = (p) => p?.s === 'tvarm' && !p.m, CART = (p) => (p?.s === 'tvcart' || p?.s === 'tvarm') && !p.m, TV = (o) => o?.s === 'tv' && !o.m, WIDE = Symbol('the TV on it'); // WIDE: how wide the TV on a stand is, so a wall stops the TV too
  function mountOn(o, p) { if (ARM(p)) { const q = armAt(p, o.w, o.d), [x, z] = spun(p, q.tx, q.tz); return { x, z, y: Math.round(Math.max(1, p.y + p.h / 2 - o.h / 2) * 100) / 100, r: (((p.r + q.deg) % 360) + 360) % 360 }; } const [x, z] = spun(p, 0, TV_MOUNT.out + o.d * INCH * 0.35); return { x, z, y: Math.round((p.y + Math.max(TV_MOUNT.low, p.h - TV_MOUNT.down / INCH - o.h / 2)) * 100) / 100, r: p.r }; }
  const hungOn = (o, p) => { if (!TV(o) || !CART(p) || Math.hypot(o.x - p.x, o.z - p.z) > 1.6) return false; const q = mountOn(o, p); return Math.abs(((((o.r - q.r) % 360) + 540) % 360) - 180) <= 1 && Math.hypot(q.x - o.x, q.z - o.z) < 0.05 && Math.abs(q.y - o.y) < 7 && baseOf(o) === baseOf(p); };
  const cartOf = (id) => (TV(items[id]) ? Object.keys(items).find((k) => k !== id && shown(items[k]) && hungOn(items[id], items[k])) : undefined), tvOf = (id) => (CART(items[id]) ? Object.keys(items).find((k) => shown(items[k]) && hungOn(items[k], items[id])) : undefined);
  /* A long-arm wall mount: the TV hangs on the end of its arm, which turns (an, degrees) and pulls out (ae, %). */
  const armLook = (p) => { const t = Object.values(items).find((o) => shown(o) && hungOn(o, p)); return { an: p.an || 0, ae: p.ae || 0, w: t?.w || 49, h: t?.h || 28, d: t?.d || 3 }; }, armOf = (id) => (ARM(items[id]) ? id : ARM(items[cartOf(id)]) ? cartOf(id) : undefined), armNow = (id) => { const l = armLook(items[id]); return armAt(l, l.w, l.d); };
  const armRow = (id) => { const p = items[id], q = armNow(id); return `<h3>Arm</h3><div class="h3-turn h3-pose h3-tvs">${[['flat', 'Flat to wall'], ['-90', '90° left'], ['90', '90° right']].map(([k, n]) => `<button type="button" class="btn" data-swing="${k}" aria-pressed="${armIs(k, p, q)}">${n}</button>`).join('')}</div><label class="h3-range"><span>Turn</span><input type="range" data-arm="an" min="-90" max="90" step="1" value="${q.deg}" aria-label="Turn the TV on its arm"><output>${q.deg}°</output></label><label class="h3-range"><span>Pull out</span><input type="range" data-arm="ae" min="0" max="100" step="1" value="${p.ae || 0}" aria-label="Pull the arm out"><output class="h3-tubeup" title="From the wall to the back of the TV">${armGap(q)}</output></label>`; };
  const armIs = (k, p, q) => (k === 'flat' ? !q.deg && !p.ae : q.deg === +k), armGap = (q) => inch(Math.round(q.gap / INCH));
  function showArm() { const id = sel && armOf(sel); if (!id || !body.querySelector('[data-arm]')) return; const p = items[id], q = armNow(id); body.querySelectorAll('[data-swing]').forEach((b) => b.setAttribute('aria-pressed', armIs(b.dataset.swing, p, q))); body.querySelectorAll('[data-arm]').forEach((i) => { const an = i.dataset.arm === 'an'; if (i !== armHeld) i.value = an ? q.deg : p.ae || 0; i.nextElementSibling.textContent = an ? q.deg + '°' : armGap(q); }); }
  let armHeld = null; // the slider being dragged
  function armTv(id) { const k = Object.keys(items).find((n) => shown(items[n]) && hungOn(items[n], items[id])); return k; }
  /* The mount and the TV on it are one object to whoever uses the page: a click on either picks the mount, whose panel has the controls of both. */
  const one = (id) => { const k = TV(items[id]) && cartOf(id); return k && ARM(items[k]) ? k : id; }, armTvOf = (id) => (ARM(items[id]) ? tvOf(id) : undefined), scr = () => armTvOf(sel) || sel; // scr: whose screen, backlight and video the panel is about
  const both = (ids) => [...ids].flatMap((id) => [id, armTvOf(id)]).filter((id, i, l) => id && l.indexOf(id) === i), pairBox = (id) => { const k = armTvOf(id); return k ? bigBox([id, k]) : null; }, ON = Symbol('the TV a copied mount brings along');
  const withTv = (id) => { const o = items[id], k = armTvOf(id); return k ? { ...o, [ON]: { ...items[k] } } : { ...o }; };
  function setArm(id, to, live) { // swing it. live: a slider, so it follows straight away
    const p = items[id], k = armTv(id), t = items[k]; if (!p || LOCKED.has(id) || tied(id) || (k && tied(k))) return; const was = smoothArm(p, p, 0); let go = { ...was, ...to }, hit = false; endGlides();
    if (t) { const free = (v) => fits({ ...t, ...mountOn(t, { ...p, ...v }) }); if ((go.an || go.ae) && !free(go) && free(was)) { /* folded flat is always allowed */ hit = true; for (let i = 19, v = go; i >= 0; i--) { v = smoothArm(was, go, i / 20); if (i === 0 || free(v)) { go = v; break; } } } }
    go = { an: Math.round(go.an) || '', ae: Math.round(go.ae) || '' }; if (t) { const m = armAt({ ...p, ...go }, t.w, t.d); if (!live && Math.abs(to.an || 0) === 90 && !hit && Math.abs(m.deg) < 90) api.toast(`${t.n} stops at ${Math.abs(m.deg)}° on this arm: any further and its edge hits the wall`); go.an = m.deg || ''; } if (hit && !live) api.toast('Something solid is in the way, so it stops there');
    if (!live) flush(); Object.assign(p, go); if (t) Object.assign(t, mountOn(t, p)); sync(); later(id); if (k) later(k); if (live) tweens.delete('arm' + id); else { flush(); swingArm(id, k, was, smoothArm(p, p, 0)); } outline(); showArm(); showFields(); redrawShadow(); invalidate();
  }
  function swingArm(id, k, a, b) { // the arm and its TV move there together
    if (a.an === b.an && a.ae === b.ae) return; tween('arm' + id, 750, (s) => { const p = items[id], t = items[k], m = things.get(id)?.obj.children[0]; if (!p || !m || s >= 1) return; const v = smoothArm(a, b, s), l = { ...armLook(p), ...v }, g = buildShape(p.s, p.w, p.h, p.d, p.c, l); if (m.userData.own) m.geometry.dispose(); m.geometry = g; m.userData.own = true;
      if (t && things.has(k)) { const q = armAt(v, t.w, t.d), [x, z] = spun(p, q.tx, q.tz), o = things.get(k).obj; o.position.set(x, baseOf(t) + t.y * INCH, z); o.rotation.y = ((p.r + q.deg) * Math.PI) / 180; } if (!phone) renderer.shadowMap.needsUpdate = true; }, () => { const h = things.get(id), m = h?.obj.children[0]; if (m?.userData.own) m.geometry.dispose(); if (h) h.key = ''; if (items[id]) sync(); });
  }
  function ontoCart(id, st) { // a TV dragged near an empty stand clicks onto it, and comes off again when pulled away
    const o = items[id]; if (!TV(o)) return false; st.y0 ??= o.y; st.near0 ??= new Set(Object.keys(items).filter((n) => CART(items[n]) && Math.hypot(items[n].x - o.x, items[n].z - o.z) < 0.6)); /* the one it was just pulled off: no longer by pointing at it */ let best = null, far = 0.35; for (const [k, p] of Object.entries(items)) { if (!CART(p) || !shown(p) || riding.has(p) || Object.keys(items).some((n) => n !== id && shown(items[n]) && hungOn(items[n], p))) continue; const q = mountOn(o, p), g = Math.hypot(q.x - o.x, q.z - o.z); if (g < far) { far = g; best = p; } else if (!best && !st.near0.has(k) && bodyHit(p, 0, 0, 0)) best = p; }
    if (!best) { if (st.up) { o.y = st.y0; st.up = false; } return false; } Object.assign(o, mountOn(o, best)); st.up = true; return true;
  }
  function takeTv(id) { // a stand let go in front of a TV takes it off the wall
    const p = items[id]; if (!CART(p) || tvOf(id)) return; let k = null, far = 0.65; for (const [n, o] of Object.entries(items)) { if (!TV(o) || o.b || !shown(o) || tied(n) || cartOf(n) || baseOf(o) !== baseOf(p) || (ARM(p) && Math.abs(((((o.r - p.r) % 360) + 540) % 360) - 180) > 1) /* a wall mount only takes a TV on its own wall */) continue; const g = Math.hypot(p.x - o.x, p.z - o.z); if (g < far) { far = g; k = n; } }
    if (!k) return; const from = poses(); if (!ARM(p)) { p.r = items[k].r; p[WIDE] = items[k].w; stayIn(p, true); } Object.assign(items[k], mountOn(items[k], p)); sync(); glide(from); later(k); api.toast(`${items[k].n} is on the ${ARM(p) ? 'mount' : 'stand'} now`, api.undo);
  }
  function hangNew(id, n) { // a new TV on this stand
    if (Object.keys(items).length >= 250) { api.toast('That is the most objects this can hold (250)'); return null; } const k = newId(), p = items[id]; items[k] = { b: 0, f: 0, u: '', m: '', ...tpl(ALL.find((q) => q.s === 'tv')), ...soldDims(n, 'tv'), n: `TV ${n}"`, k: p.k || 0 }; Object.assign(items[k], mountOn(items[k], p)); return k;
  }
  const TVS = [43, 55, 65, 75, 85], tvRow = (id) => { const t = items[tvOf(id)], v = t && soldAs(t); return `<h3>TV on it</h3><div class="h3-turn h3-pose h3-tvs">${[0, ...TVS].map((n) => `<button type="button" class="btn" data-tv="${n}" aria-pressed="${n ? !!t && Math.abs(v - n) < 1.6 : !t}">${n ? n + '″' : 'No TV'}</button>`).join('')}</div>${t ? `<div class="h3-grid h3-tvsize">${field('tv', 'TV size, as sold', inch(v))}</div>` : ''}`; };
  const showTv = () => { const t = items[tvOf(sel)]; if (CART(items[sel])) body.querySelectorAll('[data-tv]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.tv ? !!t && Math.abs(soldAs(t) - b.dataset.tv) < 1.6 : !t)); const f = body.querySelector('[data-f="tv"]'); if (f && t && f !== document.activeElement) f.value = inch(soldAs(t)); };
  function setTv(id, n) { // the TV sizes in a stand's panel
    const k = tvOf(id); if (!n) { if (!k) return; putAway([k], '', true); select(id); return; } if (k) { change(k, setTo(items[k], 'sold', n), true); fields(); return; } flush(); const t = hangNew(id, n); if (!t) return; sync(); later(t); flush(); outline(); redrawShadow(); showEdit(0);
  }
  const via = (k) => (k === 'tv' && tvOf(sel) ? [tvOf(sel), 'sold'] : k === 'r' && cartOf(sel) ? [cartOf(sel), 'r'] : [sel, k]); // whose number it really is: the size of the TV on a stand, and a TV on a stand turns with it
  const on = (o, p) => TV(o) && CART(p) ? hungOn(o, p) : o.dr ? false : o.di ? items[o.di] === p : PERSON(o) ? !!o.f && o.y > 0.4 && hosts(p, o) : o.y > 0.4 && o !== p && !p.m && p.s !== 'rug' && p.s !== 'tarp' && baseOf(o) === baseOf(p) && over(p, o.x, o.z) && places(p, true).some((l) => Math.abs(l.y - o.y) < 0.6 && o.h <= l.gap + 0.6);
  /* People sit, lie down or stand by themselves, depending on what they are put on. */
  const near = (p, x, z, g = 0) => { const a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), u = x - p.x, v = z - p.z, lx = u * c - v * s, lz = u * s + v * c; return tops(p).some(([x0, z0, x1, z1]) => lx >= x0 - g && lx <= x1 + g && lz >= z0 - g && lz <= z1 + g); };
  const hosts = (p, o) => p !== o && baseOf(p) === baseOf(o) && near(p, o.x, o.z, 0.12) && seats(p, stature(o)).some((q) => Math.abs(p.y + q.y - o.y) < 1);
  const hostOf = (o) => (o.f && o.y > 0.4 ? Object.values(items).find((p) => shown(p) && hosts(p, o)) : null);
  function pose(o, f, tall = stature(o)) { [o.h, o.d] = bodySize(f, tall); o.f = f; }
  const seatSpots = (p, tall) => seats(p, tall).map((q) => { const [x, z] = spun(p, q.x, q.z), r = (((p.r + q.r) % 360) + 360) % 360, a = (r * Math.PI) / 180, half = q.mid ? 0 : (bodySize(q.f, tall)[1] * INCH) / 2; return { p, f: q.f, alt: q.alt, r, y: p.y + q.y, x: x + Math.sin(a) * half, z: z + Math.cos(a) * half }; });
  const taken = (o, q) => Object.values(items).some((b) => b !== o && PERSON(b) && b.f && shown(b) && Math.abs(b.y - q.y) < 2 && Math.hypot(b.x - q.x, b.z - q.z) < 0.4);
  const best = (o, l, x, z, y) => { let b = null, far = Infinity; for (const q of l) { const g = Math.hypot(q.x - x, q.z - z) + (y == null ? 0 : Math.abs(q.y - y) * INCH); if (g < far && !taken(o, q)) { far = g; b = q; } } return b; };
  const perches = (o) => Object.values(items).filter((p) => p !== o && shown(p) && !riding.has(p) && seats(p).length);
  const perch = (o, x, z) => best(o, perches(o).filter((p) => near(p, x, z, 0.06)).flatMap((p) => seatSpots(p, stature(o))).filter((q) => !q.alt), x, z);
  function seatUnder(o) { // the seat the pointer is on
    const l = new Map(Object.keys(items).filter((k) => perches(o).includes(items[k]) && things.has(k)).map((k) => [things.get(k).obj, items[k]])), h = ray.intersectObjects([...l.keys()], true)[0]; let p = null, at = h?.point;
    if (h) { let g = h.object; while (g && !l.has(g)) g = g.parent; p = l.get(g); } else for (const q of l.values()) { const b = TUCK.has(q.s) && bodyHit(q, 0, 0, 0); if (b && (!at || b.far < at.far)) { p = q; at = { far: b.far, x: b.x, z: b.z, y: baseOf(q) + (q.y + b.y) * INCH }; } } // pointing between the legs of a chair counts too
    return p && best(o, seatSpots(p, stature(o)).filter((q) => !q.alt), at.x, at.z, (at.y - baseOf(p)) / INCH);
  }
  function takeSeat(o, q) {
    pose(o, q.f); Object.assign(o, { x: q.x, z: q.z, y: q.y, r: q.r }); if (!['stool', 'bench', 'ottoman'].includes(q.p.s) || fits(o)) return;
    const half = (o.d * INCH) / 2 - 0.14, at = (r) => [Math.sin((r * Math.PI) / 180) * half, Math.cos((r * Math.PI) / 180) * half], [u, v] = at(q.r); // no back to lean on and a wall in front: face a side with room for the knees
    for (const turn of [180, 90, 270]) { const r = (q.r + turn) % 360, [x, z] = at(r), t = { ...o, x: q.x - u + x, z: q.z - v + z, r }; if (fits(t)) { Object.assign(o, t); return; } }
  }
  function rise(o) { pose(o, 0); o.y = 0; }
  function settleIn(id) { tween('pose' + id, 220, (k) => { const m = things.get(id)?.obj.children[0]; if (m) m.scale.setScalar(0.9 + 0.1 * k); }, redrawShadow); }
  function setPose(kind) { // the Stand, Sit and Lie down buttons: on what they are on, then the nearest free spot close by, then the floor
    const id = sel, o = items[id], host = hostOf(o), ok = kind === 'sit' ? [1, 3] : [2, 4]; if (!o) return; flush();
    if (kind === 'stand') { if (!host) rise(o); else { rise(o); free(id, ROOMS.find((q) => inRoom(q, o.x, o.z)) || ROOMS[0], true); } }
    else {
      const fit = (l) => l.filter((q) => ok.includes(q.f) || (kind === 'lie' && q.f === 3 && q.alt)), at = (host && best(o, fit(seatSpots(host, stature(o))), o.x, o.z)) || best(o, perches(o).filter((p) => baseOf(p) === baseOf(o) && Math.hypot(p.x - o.x, p.z - o.z) < 1.6).flatMap((p) => fit(seatSpots(p, stature(o)))), o.x, o.z);
      if (at) takeSeat(o, at); else { if (host) { rise(o); free(id, ROOMS.find((q) => inRoom(q, o.x, o.z)) || ROOMS[0], true); } pose(o, kind === 'sit' ? 3 : 2); o.y = 0; stayIn(o, true); }
    }
    sync(); later(id); flush(); outline(); fields(); redrawShadow();
  }
  function ridersOf(ids) { // everything standing on these, and on those, with where it stands
    const out = new Map(), from = [...ids]; for (let k; (k = from.shift());) { const p = items[k]; if (CART(p)) p[WIDE] = Math.max(0, ...Object.values(items).filter((q) => shown(q) && hungOn(q, p)).map((q) => (ARM(p) ? armAt(p, q.w, q.d).wide / INCH : q.w))); for (const [id, o] of Object.entries(items)) if (!o.b && !out.has(id) && !ids.includes(id) && (shown(o) || o.di) && on(o, p)) { out.set(id, { ...o }); from.push(id); } } return out;
  }
  function follow(was, o, l) { // move them the way their piece moved
    const a = ((o.r - was.r) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); for (const [id, q] of l) { const x = q.x - was.x, z = q.z - was.z; if (!items[id]) continue; Object.assign(items[id], { x: o.x + x * c + z * s, z: o.z - x * s + z * c, y: Math.max(0, q.y + o.y - was.y), r: (((q.r + o.r - was.r) % 360) + 360) % 360 }); place(id); }
  }
  const over = (p, x, z) => { const a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), u = x - p.x, v = z - p.z; const lx = u * c - v * s, lz = u * s + v * c; return tops(p).some(([x0, z0, x1, z1]) => lx >= x0 - 0.03 && lx <= x1 + 0.03 && lz >= z0 - 0.03 && lz <= z1 + 0.03); };
  function relevel(was, o, l) { // a piece got taller or shorter: what stands on it goes up or down with its shelf or top
    if (o.h === was.h || o.m) return; const a = levels(was), b = levels(o); for (const [id, q] of l) { if (items[id] && hungOn(q, was)) { Object.assign(items[id], mountOn(items[id], o)); place(id); continue; } if (!items[id] || q.di || q.y < 0.4 || (l.has(q.ft) || (TUCK.has(q.s) && !on(q, was)))) continue;
      if (PERSON(q)) { const u = seats(was, stature(q)), v = seats(o, stature(q)), i = u.reduce((m, s, j) => (Math.abs(s.y + was.y - q.y) < Math.abs(u[m].y + was.y - q.y) ? j : m), 0); if (v[i] && u[i]) { items[id].y += v[i].y - u[i].y; place(id); } continue; } const i = Math.max(0, a.findLastIndex((v) => v[0] <= q.y - was.y + 0.6)); items[id].y = Math.max(0, items[id].y + b[Math.min(i, b.length - 1)][0] - a[i][0]); place(id); }
  }
  function newDance() { const l = Object.values(items).map((o) => +o.da || 0), n = DANCES.map((_, i) => l.filter((d) => d === i + 1).length); return n.indexOf(Math.min(...n)) + 1; } // everybody their own: the first dance the fewest people do
  const asNew = (o) => ({ av: '', ...(STRUNG(o) ? { lk: 2 } : {}), ...(o.hp ? { hp: '' } : {}), ...(o.da ? { da: newDance() } : {}) }); // a copy: free to move, and with a dance of its own
  const STRUNG = (o) => o?.s === 'lights' && !o.m, tied = (id) => LOCKED.has(id) || !!items[id]?.hp || (STRUNG(items[id]) && items[id].lk !== 2); // string lights stay where they hang until they are unlocked (lk 2); they can still be picked
  const linkedTo = (id) => { const o = items[id]; return o?.ln && !o.dr && !o.di && !tied(id) ? Object.keys(items).filter((k) => k !== id && items[k].ln === o.ln && !items[k].dr && !items[k].di && !tied(k) && shown(items[k])) : []; };
  const dragsOut = (o, l) => !!o.ln && [...l].some(([k, q]) => q.ln === o.ln && items[k] && !fits(items[k]) && fits(q)); // moving this one would push one it is linked to through a wall
  function goWith(ids, links = true) { // what moves along with these: everything on them, and the chairs of a table that looks after its chairs
    const mates = links ? [...new Set(ids.flatMap(linkedTo))].filter((k) => !ids.includes(k)) : []; if (mates.length) { const out = goWith([...ids, ...mates], false); for (const k of mates) out.set(k, { ...items[k] }); return out; }
    const out = ridersOf(ids), l = ids.filter((id) => items[id] && !items[id].un && (items[id].fc || items[id].sc)).flatMap((id) => chairsAt(id).map((q) => q.k)).filter((k) => !ids.includes(k)); for (const k of l) out.set(k, { ...items[k] }); if (l.length) for (const [k, q] of ridersOf(l)) if (!ids.includes(k)) out.set(k, q); return out; // (unlocked chairs stay where they are)
  }
  function sink(id) { // what it stood on is gone: down to the next thing below, or the floor
    const o = items[id]; if (!o || WALLED.has(o.s)) return; leaveDrawer(o); if (PERSON(o)) { rise(o); keepIn(o); return; } if (stows(o)) rest(o); else o.y = Math.max(0, ...holders(o).filter((p) => over(p, o.x, o.z) && p.y + p.h < o.y + 0.6).map((p) => p.y + p.h));
  }
  function rest(o, whole) { // whole: only counts when all of it fits on top
    if (!stows(o)) return true; const pts = whole ? corners(o, 0) : [[o.x, o.z]], l = holders(o).filter((p) => !(whole && p.s === 'plate') && (!BEDS.has(p.s) || (!whole && o.y > 0.4)) /* new things look for a desk first, and what is kept under a bed stays there */ && pts.every(([x, z]) => over(p, x, z))).flatMap((p) => places(p)).filter((q) => o.h <= q.gap);
    const same = !whole && l.find((q) => Math.abs(q.y - o.y) < 0.6); o.y = same ? same.y : Math.max(0, ...l.filter((q) => !q.inside && (!whole || q.y < 52)).map((q) => q.y)); return o.y > 0;
  }
  let loose = false; // a hoodie or jacket held over open floor: nothing there to hang it on
  function land(o, floor, grab = 0, dx = 0, dz = 0) { // where the pointer is aiming: the highest counter or table top under it, otherwise the floor
    if (stows(o) && !PERSON(o)) { snug = null; if (drawerUnder(o, floor, grab, dx, dz)) return true; leaveDrawer(o); }
    if (into && stows(o) && shelve(o)) return true;
    if (PERSON(o)) { // over a seat or bed: take the nearest free spot on it; anywhere else: stand
      snug = null; const g = onPlane(floor + grab), x = g && g.x + dx, z = g && g.z + dz, q = (!grab && seatUnder(o)) || (g && perch(o, x, z)); if (q) { takeSeat(o, q); return true; } if (!g || g.distanceTo(cam.position) > 60) return false; rise(o); Object.assign(o, onSite(x, z)); return true;
    }
    if (forWindow(o)) { const q = holeAt(phone ? 48 : 36, false, covers(o)); if (q) { snug = null; fitHole(o, q); return true; } if (covers(o)) unhook(o); } // near a window is on it, whatever wall or floor is behind the pointer
    let best = null, tight = null; snug = null; loose = false; const low = onPlane(floor + grab), lowFar = low ? low.distanceTo(cam.position) : Infinity;
    for (const p of holders(o)) { const s = stows(o) && places(p).some((l) => l.inside) ? openingAt(p, on(o, p)) : null, mine = s && (on(o, p) || lowFar >= s.far - 0.02); for (const l of places(p)) {
      if (mine) { // pointing at one of its shelves, from any height: that one, not whichever surface comes first
        if (l !== s.l && l.y !== s.l.y) continue; if (o.h > l.gap) { if (!tight || s.far < tight.far) tight = { p, gap: l.gap, far: s.far, hold: true }; continue; } if (best && s.far >= best.far) continue;
        const q = onPlane(baseOf(p) + l.y * INCH + grab), hit = q && over(p, q.x + dx, q.z + dz); best = { far: s.far, y: l.y }; Object.assign(best, within(p, o, hit ? { x: q.x + dx, z: q.z + dz } : alongAt(p, on(o, p) ? o : p, dx, dz))); continue;
      }
      if (s && l.inside) continue;
      if (o.h > l.gap) { const q = l.inside && stows(o) && onPlane(baseOf(p) + l.y * INCH); if (q && over(p, q.x, q.z)) { const far = q.distanceTo(cam.position); if (!tight || far < tight.far) tight = { p, gap: l.gap, far }; } continue; }
      if (!stows(o)) { // a washer, crate or dresser: point at the top of another one and it hops on, lined up if they are about the same size
        const q = onPlane(baseOf(p) + l.y * INCH), far = q ? q.distanceTo(cam.position) : 0; if (!q || !over(p, q.x, q.z) || (best && far >= best.far)) continue;
        const same = Math.abs(o.w - p.w) < 6 && Math.abs(o.d - p.d) < 6; best = { far, y: l.y, ...(same ? { x: p.x, z: p.z, r: p.r } : { x: q.x, z: q.z }) }; continue;
      }
      const q = onPlane(baseOf(p) + l.y * INCH + grab); if (!q) continue; const x = q.x + dx, z = q.z + dz, hit = over(p, x, z), far = q.distanceTo(cam.position) + (hit ? 0 : 0.25); if (!(hit || (!l.inside && p.s !== 'plate' && near(p, x, z, 0.12))) || (best && far >= best.far)) continue; // a top pulls it in from 5 inches away
      best = { far, x, y: l.y, z }; const w = l.inside ? within(p, o, best) : across(p, o, best); if (l.inside || over(p, w.x, w.z)) Object.assign(best, w); // all of it on the top or shelf, not half over the edge
    } }
    if (tight?.hold && tight.far < (best ? best.far : Infinity)) { snug = tight; return true; } // too tall for that shelf: it waits where it was
    const g = onPlane(floor + grab), gFar = g ? g.distanceTo(cam.position) : Infinity; if (tight && tight.far < Math.min(gFar, best ? best.far : Infinity)) snug = tight;
    if (HOOKED.has(o.s)) { const q = doorAt(o); if (q && q.far < Math.min(gFar + 0.05, best ? best.far : Infinity)) { hookOn(o, q); return true; } unhook(o); }
    if (HANGS.has(o.s)) { if (!forWindow(o) && alongWall(o)) return true; const w = wallAt(); if (w && w.far < Math.min(gFar, best ? best.far : Infinity)) { hang(o, w); return true; } if (forWindow(o) && alongWall(o)) return true; /* from wall to wall to get to a window, but never onto the floor */ if (o.s === 'projector') o.f = 0; }
    if (!best && isSmall(o)) for (const p of holders(o)) { // pointing at the front of a counter, stove or shelf means on it, not on the floor behind it
      const h = bodyHit(p, dx, dz, grab); if (!h || h.far >= Math.min(gFar, best ? best.far : Infinity)) continue; const l = places(p).filter((q) => o.h <= q.gap).sort((a, b) => a.y - b.y), pick = l.filter((q) => q.inside && q.y <= p.y + h.y).at(-1) || (h.y > p.h * 0.3 ? l.find((q) => !q.inside) : null); if (pick) best = { far: h.far, y: pick.y, ...within(p, o, h) };
    }
    if (!best) { if (gFar > 60) return false; if (forWindow(o)) { const z = g.z + dz, q = paneBy(g.x + dx, (p) => (z - p.z) * p.n > -0.05 && (z - p.z) * p.n < 0.6); if (q) return fitWindow(o, q); } /* on the floor in front of a window */ loose = HOOKED.has(o.s); best = { x: g.x + dx, y: WALLED.has(o.s) ? o.y : 0, z: g.z + dz }; Object.assign(best, onSite(best.x, best.z)); }
    o.x = best.x; o.y = best.y; o.z = best.z; if (best.r != null) o.r = best.r; keepIn(o); return true;
  }
  /* Looking inside: doors open, the view moves in close, and small things you add or drag go onto its shelves. */
  let into = null, veil = new Set(), snug = null, leave = 0; // into: the piece being looked into; veil: what stood in the way of the view; snug: a shelf the dragged thing is too tall for
  const roomy = (o) => !!o && !o.m && levels(o).some((l) => l[2]), tallest = (p) => Math.max(...levels(p).filter((l) => l[2]).map((l) => l[1]));
  const front = (p, back) => { const a = (p.r * Math.PI) / 180 + (back ? Math.PI : 0); return new THREE.Vector3(Math.sin(a), 0, Math.cos(a)); };
  function lookInto(id) {
    const o = items[id]; if (!roomy(o)) return; if (!into) before = pref.mode === 'walk' ? null : { p: cam.position.clone(), t: ctl.target.clone(), s: offMid }; if (pref.mode !== 'top') setMode('top');
    if (DOORED.has(o.s)) openUp(id, 1); into = id; veil = new Set(); showAll(); query = ''; pref.cat = 'All'; if (sel || group.size) select(null); else showList(1); $('.h3-hint').classList.remove('on');
    const l = levels(o).filter((q) => q[2]), lo = l[0][0] * INCH, hi = Math.min(o.h, Math.max(...l.map((q) => q[0] + q[1]))) * INCH, t = new THREE.Vector3(o.x, baseOf(o) + o.y * INCH + (lo + hi) / 2, o.z), k = Math.tan((cam.fov * Math.PI) / 360), far = clamp((Math.max(hi - lo, (o.w * INCH) / cam.aspect) / (2 * k)) * (phone ? 1.8 : hi > o.h * INCH * 0.8 ? 1.75 : 1.35) + (o.d * INCH) / 2, 0.9, phone ? 4.2 : 3.4), kin = new Set([id, ...ridersOf([id]).keys()]);
    const open = (back) => { const v = front(o, back); for (let q = (o.d * INCH) / 2 + 0.05; q < 4; q += 0.05) { const x = o.x + v.x * q, z = o.z + v.z * q; if (!inside(x, z) || solids.some((s) => s.y1 > t.y && s.y0 < t.y && x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)) return q; } return 99; }; // how far you can step back before a wall or fence
    const eye = (back) => { const v = front(o, back).multiplyScalar(0.97).add(new THREE.Vector3(0, o.s === 'cart' ? 0.55 : 0.24, 0)).normalize(); ray.set(t, v); const w = ray.intersectObjects(wallsNow(), false)[0]; return t.clone().addScaledVector(v, Math.min(far, Math.max(0.7, Math.min(w ? w.distance : 99, open(back)) - 0.12))); }, // on this side of the wall across the room
       blocks = (p) => { const s = new Set(); for (const u of [-0.45, 0, 0.45]) for (const y of [lo, (lo + hi) / 2, hi]) { const [x, z] = spun(o, u * o.w * INCH, 0), v = new THREE.Vector3(x, baseOf(o) + o.y * INCH + y, z).sub(p), len = v.length(); ray.set(p, v.normalize()); for (const h of ray.intersectObjects(objects.children, true)) { if (h.distance > len) break; let q = h.object; while (q && !q.userData.id) q = q.parent; if (q && !kin.has(q.userData.id)) s.add(q.userData.id); } } return s; };
    let p = eye(false), b = blocks(p); if (['island', 'cart', 'wire'].includes(o.s)) { const p2 = eye(true), b2 = blocks(p2), cost = (l, back) => [...l].reduce((n, k) => n + (items[k].b ? 9 : 1), open(back) < (o.d * INCH) / 2 + 0.5 ? 99 : 0), c1 = cost(b, false), c2 = cost(b2, true); /* rather not hide the stove, sink or fridge, and never from behind a wall or fence */ if (c2 < c1 || (c2 === c1 && p2.distanceTo(cam.position) < p.distanceTo(cam.position))) { p = p2; b = b2; } }
    veil = b; leave = Math.max(p.distanceTo(t) * 1.6, p.distanceTo(t) + 1); sync(); ctl.minDistance = 0.4; ctl.maxPolarAngle = 1.75; fly({ p, t }); const bar = $('.h3-into'); bar.querySelector('b').textContent = o.n; bar.classList.add('on'); held(); invalidate();
  }
  let before = null;
  function lookOut(stay) { if (!into) return; into = null; held(); veil = new Set(); sync(); $('.h3-into').classList.remove('on'); ctl.minDistance = 1.5; ctl.maxPolarAngle = 1.45; if (!stay) fly(before || overview('top', room)); before = null; }
  function backedOff() { // zoomed out or moved away from it: that ends looking inside, and whatever stepped aside comes back
    const o = into && items[into]; if (o && !tweens.has('cam') && !drag && !carry && !grip && cam.position.distanceTo(v3.set(o.x, baseOf(o) + (o.y + o.h / 2) * INCH, o.z)) > leave) lookOut(true);
  }
  function openingAt(p, held) { // the shelf, or the top, at the spot where the pointer meets a piece
    const l = places(p).sort((a, b) => a.y - b.y), h = bodyHit(p, 0, 0, 0); if (h) return { far: h.far, l: l.filter((q) => q.y <= p.y + h.y + 0.8).at(-1) || l[0] };
    const top = l.at(-1), q = !top.inside && (held || ray.ray.direction.y > -0.15) && alongAt(p, p, 0, 0); if (!q || !over(p, q.x, q.z)) return null; const y = (q.y - baseOf(p)) / INCH - p.y; return y >= p.h && y < p.h + 10 ? { far: Math.hypot(q.x - cam.position.x, q.y - cam.position.y, q.z - cam.position.z), l: top } : null; // seen level or from below: just above it means on it
  }
  function alongAt(p, o, dx, dz) { // too level a look to reach the shelf itself: follow the pointer sideways and keep the depth
    const n = front(p), q = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(o.x, 0, o.z)), new THREE.Vector3()) || o, k = dx * n.x + dz * n.z; return { x: q.x + dx - n.x * k, y: q.y, z: q.z + dz - n.z * k };
  }
  function shelfAt(p) { // the shelf the pointer is on, seen straight from the front
    const q = ray.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(front(p), new THREE.Vector3(p.x, 0, p.z)), new THREE.Vector3()); if (!q) return null; const a = (p.r * Math.PI) / 180, u = (q.x - p.x) * Math.cos(a) - (q.z - p.z) * Math.sin(a), y = (q.y - baseOf(p)) / INCH;
    if (Math.abs(u) > (p.w * INCH) / 2 + 0.12 || y < p.y - 4 || y > p.y + p.h + 10) return null; const l = places(p); return l.length ? { u, l: l.filter((s) => s.y <= y + 0.5).at(-1) || l[0] } : null;
  }
  function shelve(o) {
    const p = items[into], s = p && p !== o && shelfAt(p); if (!s) return false; if (o.h > s.l.gap) { snug = { p, gap: s.l.gap }; return true; } snug = null;
    const [x, z] = spun(p, s.u + (drag?.gu || 0), 0); if (s.l.y !== o.y || !on(o, p)) o.r = p.r; Object.assign(o, { y: s.l.y, x, z }); Object.assign(o, within(p, o, o)); return true;
  }
  const tooTall = (o, gap) => `${o.n} is ${rnd(o.h, 10)}″ tall and that shelf has ${Math.floor(gap)}″ of room`;
  function fillIn(id) { // the first free spot on its shelves
    const o = items[id], p = items[into], r0 = o.r; for (const turn of [0, 90]) for (const l of places(p).sort((a, b) => b.inside - a.inside || a.y - b.y)) {
      if (o.h > l.gap) continue; const w = turn ? o.d : o.w, d = turn ? o.w : o.d, m = p.w / 2 - w / 2 - 1; if (m < 0 || d > p.d + 1) continue;
      for (let u = -m; u <= m + 0.01; u += 0.5) { const [x, z] = spun(p, u * INCH, 0); Object.assign(o, { x, z, y: l.y, r: (p.r + turn) % 360 }); if (!clash(id)) return true; }
    } o.r = r0; return false;
  }
  const onSite = apt?.onSite ? (x, z) => apt.onSite(SPLIT == null || pref.mode === 'walk' || pref.floor === 'both' ? x : pref.floor === 'bottom' ? Math.max(x, SPLIT + 0.01) : Math.min(x, SPLIT - 0.01), z) : ((x, z) => (z < BACK ? { x: clamp(x, -3.84, 3.61), z: Math.max(z, -12.95) } : { x: clamp(x, -0.48, 3.7), z: Math.min(z, 13) })); // dragged past a wall: stays inside the apartment or yard
  const rectOf = (q, x, z) => (q.span && (x > q.r[0] || z < q.parts[1][3]) ? q.span : q.r); // the room to move in from there
  const nearest = (l, x, z) => { let b = null, q = Infinity; for (const t of l) { const g = Math.hypot(Math.max(t[0] - x, 0, x - t[2]), Math.max(t[1] - z, 0, z - t[3])); if (g < q) { q = g; b = t; } } return b; };
  const halves = (o) => { const c = corners(o[WIDE] > o.w ? { ...o, w: o[WIDE] } : o, 0), f = (i) => (Math.max(...c.map((q) => q[i])) - Math.min(...c.map((q) => q[i]))) / 2; return o.h <= 1 || o.s === 'lights' || o.s === 'hammock' ? [0, 0] : [f(0), f(1)]; };
  const pokes = (o) => { if (o.s === 'tarp') return false; const [hx, hz] = halves(o), yard = out(o), r = ROOMS.filter((q) => q.id !== 'kitchen' && q.id !== 'hall' && isOut(q) === yard).map((q) => (q.span && o.z < q.parts[1][3] ? q.span : q.r)).find((r) => o.x >= r[0] && o.x <= r[2] && o.z >= r[1] && o.z <= r[3]); return !!r && (2 * hx + 0.008 >= r[2] - r[0] || 2 * hz + 0.008 >= r[3] - r[1]); }; // bigger than the room it stands in
  function stayIn(o, roam) { if (o.dr || o.di || inWindow(o)) return true; // walls are solid: slide it clear of them, and say whether all of it fits there. roam (a drop): too big for this room, it stays in the room you point at and pokes through the walls (from a hallway or closet: the nearest room it fits in)
    const cloth = o.s === 'tarp' && !o.m, yard = cloth || out(o), [hx, hz] = halves(o), G = 0.004, l = [...ROOMS.filter((q) => q.id !== 'kitchen' && isOut(q) === yard).map((q) => rectOf(q, o.x, o.z)), ...(yard ? [] : HALLS)], poke = pokes(o), big = roam && !poke && l.filter((q) => q[2] - q[0] > 2 * (hx + G) && q[3] - q[1] > 2 * (hz + G)), t = nearest(big?.length ? big : l, o.x, o.z);
    const fit = (v, a, b, h) => (b - a > 2 * h + 2 * G ? clamp(v, a + h + G, b - h - G) : poke ? clamp(v, b - h, a + h) : clamp(v, a, b)), inRect = () => o.x - hx > t[0] - 0.02 && o.x + hx < t[2] + 0.02 && o.z - hz > t[1] - 0.02 && o.z + hz < t[3] + 0.02; o.x = fit(o.x, t[0], t[2], hx); o.z = fit(o.z, t[1], t[3], hz); if (!hx) return true; if (cloth) return inRect(); // it lies over the steps and the hatch, so only the fences stop it
    const y0 = baseOf(o) + yOf(o) * INCH + 0.03, y1 = y0 + hOf(o) * INCH - 0.06, near = solids.filter((s) => s.y1 > y0 && s.y0 < y1), hit = () => { const A = areas(o); return near.find((s) => touch(A, [[[s.x0, s.z0], [s.x1, s.z0], [s.x1, s.z1], [s.x0, s.z1]]])); };
    for (let i = 0; i < 4 && !poke; i++) { const s = hit(); if (!s) break; const l = [[s.x0 - hx - G, o.z], [s.x1 + hx + G, o.z], [o.x, s.z0 - hz - G], [o.x, s.z1 + hz + G]].filter(([x, z]) => x > t[0] && x < t[2] && z > t[1] && z < t[3]).sort((a, b) => Math.hypot(a[0] - o.x, a[1] - o.z) - Math.hypot(b[0] - o.x, b[1] - o.z))[0]; if (!l) break; [o.x, o.z] = l; }
    return inRect() && !hit();
  }
  const fits = (o) => { const q = { ...o }; return stayIn(q) && Math.hypot(q.x - o.x, q.z - o.z) < 0.03; };
  function stayAll(ids) { // the same for several at once, keeping their arrangement; returns how many still don't fit
    for (let i = 0; i < 6; i++) { let best = 0, dx = 0, dz = 0; for (const id of ids) { const q = { ...items[id] }; stayIn(q); const a = q.x - items[id].x, b = q.z - items[id].z, l = Math.hypot(a, b); if (l > best) { best = l; dx = a; dz = b; } } if (best < 0.006) break; for (const id of ids) { items[id].x += dx; items[id].z += dz; } }
    return ids.filter((id) => !fits(items[id]) && !pokes(items[id])).length;
  }
  function lastFit(o, st) { if (fits(o) || pokes(o)) st.good = { x: o.x, y: o.y, z: o.z, r: o.r }; else if (st.good) Object.assign(o, st.good); }
  function front0(p, o) { // how far out from the middle of p its front is where o stands; null: nothing there at this height
    const l = bulk(p); if (!l) return (p.d * INCH) / 2; const a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = o.x - p.x, z = o.z - p.z, u = x * c - z * s, v = x * s + z * c, y = (yOf(o) - yOf(p)) * INCH;
    const m = l.filter((q) => q[4] < y + hOf(o) * INCH - 0.03 && q[5] > y + 0.03 && u > q[0] && u < q[2] && v > q[1] && v < q[3]); return m.length ? Math.max(...m.map((q) => q[3])) : null;
  }
  function keepIn(o) { // for a drop: inside the walls, and not hidden inside a cabinet
    stayIn(o, true); if ((HANGS.has(o.s) && o.y > 0.4) || holders(o).some((p) => on(o, p))) return; const [hx, hz] = halves(o); if (isSmall(o)) { if (o.y < 0.4) rest(o); return; } // under a counter: up on top of it
    if (TUCK.has(o.s) || o.h <= 1) return; const p = Object.values(items).find((q) => q !== o && shown(q) && !riding.has(q) && !q.m && q.h > 12 && backed(q) && q.s !== 'shed' && !TBL.has(q.s) && baseOf(q) === baseOf(o) && q.y < o.y + o.h && q.y + q.h > o.y && over(q, o.x, o.z) && front0(q, o) != null);
    if (p) { const a = (p.r * Math.PI) / 180, X = Math.sin(a), Z = Math.cos(a), half = Math.abs(X) * hx + Math.abs(Z) * hz, v = (o.x - p.x) * X + (o.z - p.z) * Z, by = front0(p, o) + half + 0.01 - v; o.x += X * by; o.z += Z * by; } // inside a cabinet or the fridge: out in front of it
  }
  function makeRoom(id) { // dropped onto something already standing there: slide to the nearest free spot on the same top
    const o = items[id]; if (o && loose && HOOKED.has(o.s) && !o.dr) { // let go in mid-air: over to the nearest wall
      const m = things.get(id).obj, p = m.position.clone(); loose = false; if (toWall(o)) { stayIn(o, true); const X = o.x; place(id); const t = m.position.clone(); tween('room' + id, 260, (k) => { if (items[id] === o && o.x === X) m.position.lerpVectors(p, t, k); }, redrawShadow); } return;
    }
    if (!o || !stows(o) || o.y < 0.4) return; const p = holders(o).find((q) => on(o, q)), hit = p && clash(id); if (!hit || hit === 'a wall') return; const { x, z } = o;
    for (let r = 0.02; r < 0.6; r += 0.03) for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8; o.x = x + Math.cos(a) * r; o.z = z + Math.sin(a) * r; const w = across(p, o, o); if (Math.hypot(w.x - o.x, w.z - o.z) > 0.002 || !over(p, o.x, o.z) || clash(id) || !fits(o)) continue;
      const m = things.get(id).obj, X = o.x, Z = o.z; place(id); tween('room' + id, 200, (k) => { if (items[id] === o && o.x === X) m.position.set(x + (X - x) * k, m.position.y, z + (Z - z) * k); }, redrawShadow); return;
    }
    o.x = x; o.z = z;
  }
  function bodyHit(p, dx, dz, up) { // where the pointer meets the outside of a piece
    const a = (p.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), y0 = baseOf(p) + yOf(p) * INCH, O = ray.ray.origin, D = ray.ray.direction, X = O.x + dx - p.x, Z = O.z + dz - p.z, from = [X * c - Z * n, O.y - up - y0, X * n + Z * c], dir = [D.x * c - D.z * n, D.y, D.x * n + D.z * c], lo = [(-p.w * INCH) / 2, 0, (-p.d * INCH) / 2], hi = [(p.w * INCH) / 2, hOf(p) * INCH, (p.d * INCH) / 2];
    let t0 = 0, t1 = Infinity; for (let i = 0; i < 3; i++) { if (Math.abs(dir[i]) < 1e-9) { if (from[i] < lo[i] || from[i] > hi[i]) return null; continue; } const u = (lo[i] - from[i]) / dir[i], v = (hi[i] - from[i]) / dir[i]; t0 = Math.max(t0, Math.min(u, v)); t1 = Math.min(t1, Math.max(u, v)); } if (t0 > t1) return null;
    return { far: t0, x: O.x + dx + D.x * t0, z: O.z + dz + D.z * t0, y: (O.y - up + D.y * t0 - y0) / INCH };
  }
  function within(p, o, at) { // keep a thing on a shelf from poking out through the sides or back
    const a = ((o.r - p.r) * Math.PI) / 180, c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), hw = ((o.w * c + o.d * s) * INCH) / 2, hd = ((o.w * s + o.d * c) * INCH) / 2, b = (p.r * Math.PI) / 180, C = Math.cos(b), S = Math.sin(b), mx = Math.max(0, (p.w * INCH) / 2 - hw - 0.03), mz = Math.max(0, (p.d * INCH) / 2 - hd - 0.015);
    const x = at.x - p.x, z = at.z - p.z; let u = clamp(x * C - z * S, -mx, mx), v = clamp(x * S + z * C, -mz, mz);
    if (p.s === 'grill') { const [b, , e, f] = tops(p)[1], lo = b + hw + 0.005, hi = e - hw, m = Math.max(0, f - hd); u = (u < 0 ? -1 : 1) * (lo > hi ? Math.min(lo, e) : clamp(Math.abs(u), lo, hi)); v = clamp(v, -m, m); } // beside the hood, never in it
    if (BEDS.has(p.s)) { const [f, b] = bedding(p); v = hd * 2 > b - f ? (f + b) / 2 : clamp(v, f + hd, b - hd); } // on the blanket, not in the pillows
    return { x: p.x + u * C + v * S, z: p.z - u * S + v * C };
  }
  const NOJOIN = new Set(['round', 'cylinder', 'stool', 'plate', 'grill', 'beerpong', ...BEDS]);
  function across(p, o, at) { // tables or counters of one height pushed together are one long top: a thing may stand across the join, and clicks onto the middle of it
    const flat = (q) => !NOJOIN.has(q.s) && tops(q).length === 1, high = (q) => q.y + levels(q).at(-1)[0], away = (q) => Math.hypot(q.x - at.x, q.z - at.z); let best = within(p, o, at); if (!flat(p)) return best;
    const a = (p.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), A = [(p.w * INCH) / 2, (p.d * INCH) / 2], here = (x, z) => [(x - p.x) * c - (z - p.z) * s, (x - p.x) * s + (z - p.z) * c];
    for (const q of holders(o)) {
      const turn = (((q.r - p.r) % 90) + 90) % 90; if (q === p || Math.min(turn, 90 - turn) > 1 || baseOf(q) !== baseOf(p) || !flat(q) || Math.abs(high(q) - high(p)) > 0.6) continue;
      const C = here(q.x, q.z), B = Math.round((q.r - p.r) / 90) % 2 ? [(q.d * INCH) / 2, (q.w * INCH) / 2] : [(q.w * INCH) / 2, (q.d * INCH) / 2];
      for (const i of [0, 1]) { // i: the way they are lined up, j: across it
        const j = 1 - i, lo = Math.max(-A[j], C[j] - B[j]), hi = Math.min(A[j], C[j] + B[j]); if (Math.abs(Math.abs(C[i]) - A[i] - B[i]) > 0.05 || hi - lo < 0.15) continue;
        const l = Math.min(-A[i], C[i] - B[i]), r = Math.max(A[i], C[i] + B[i]), mid = [], size = []; mid[i] = (l + r) / 2; mid[j] = (lo + hi) / 2; size[i] = (r - l) / INCH; size[j] = (hi - lo) / INCH; const [x, z] = spun(p, ...mid);
        const w = within({ ...p, s: 'table', x, z, w: size[0], d: size[1] }, o, at), u = here(w.x, w.z), g = Math.sign(C[i]), join = (g * A[i] + C[i] - g * B[i]) / 2; if (Math.abs(u[i] - join) < 0.04) u[i] = join; if (Math.abs(u[j] - mid[j]) < 0.025) u[j] = mid[j];
        const [X, Z] = spun(p, ...u), t = { x: X, z: Z }; if (Math.abs(u[i] - join) < 0.001 ? away(t) < away(best) + 0.05 : away(t) < away(best) - 0.001) best = t;
      }
    } return best;
  }
  const WALL_Y = { projector: 80 }; // where the On the wall switch puts it
  const inside = (x, z) => ROOMS.some((r) => inRoom(r, x, z)) || HALLS.some((r) => inRoom({ r }, x, z)) || (!apt && x > 0.8 && x < 3.8 && z > BACK && z < 13);
  const NOOKS = [...HALLS.filter((r) => Math.min(r[2] - r[0], r[3] - r[1]) < 0.8), ...(apt ? [] : [CLOSET])], nookOf = (x, z) => NOOKS.find((r) => inRoom({ r }, x, z)); // closets: too shallow to stand in, but things hang on their walls
  function wallAt(rays = ray, y) { // the wall under the pointer, seen from inside a room
    for (const h of rays.intersectObjects(wallsNow().filter((m) => !swing.some((s) => s.o.children[0] === m)), false)) { const n = h.face.normal; if (Math.abs(n.y) > 0.3 || !inside(h.point.x + n.x * 0.12, h.point.z + n.z * 0.12)) continue; return { far: h.distance, x: h.point.x, z: h.point.z, y: y ?? h.point.y, nx: n.x, nz: n.z }; }
    if (rays !== ray || tall()) return null; const g = onPlane(0); if (g && inside(g.x, g.z)) return null;
    for (const h of rays.intersectObjects(groups.full.children.filter((m) => m.userData.side), false)) { const n = h.face.normal; if (Math.abs(n.y) < 0.3 && inside(h.point.x + n.x * 0.12, h.point.z + n.z * 0.12)) return { far: 0, x: h.point.x, z: h.point.z, y: h.point.y, nx: n.x, nz: n.z }; } return null;
  }
  /* Curtains and blinds take the size of the window they are put on. A window AC keeps its size and sits on the sill, half in and half out. */
  const COVERS = { curtains: 0.1, blinds: 0.02 }, PANES = (apt?.panes || [[W1, 12.95, -1], [W2, 12.95, -1], [WB, BACK + 0.05, 1]]).map(([[a, b, y0, y1], z, n]) => ({ a, b, y0, y1, z, n })), covers = (o) => !o.m && Object.hasOwn(COVERS, o.s), forWindow = (o) => covers(o) || (o.s === 'windowac' && !o.m), midPane = (q) => (q.a + q.b) / 2;
  const paneBy = (x, ok) => PANES.filter((q) => x > q.a - 0.45 && x < q.b + 0.45 && ok(q)).sort((a, b) => Math.abs(x - midPane(a)) - Math.abs(x - midPane(b)))[0]; // the closest window along a wall, from a foot and a half away
  const inWindow = (o) => (covers(o) && !o.dr && PANES.some((q) => o.r === (q.n > 0 ? 0 : 180) && Math.abs(o.z - q.z) < 0.2 && Math.abs(o.x - midPane(q)) < 0.02)) || o.s === 'windowac' && !o.m && PANES.some((q) => o.r === (q.n > 0 ? 0 : 180) && Math.abs(o.z - q.z) < 0.03 && o.x - (o.w * INCH) / 2 > q.a - 0.01 && o.x + (o.w * INCH) / 2 < q.b + 0.01 && o.y * INCH > q.y0 - 0.01 && (o.y + o.h) * INCH < q.y1 + 0.01);
  function fitWindow(o, q) { // q: this window; otherwise the one it is hanging in front of
    if (!forWindow(o)) return false; if (o.dr) return true; q ||= paneBy(o.x, (p) => o.r === (p.n > 0 ? 0 : 180) && Math.abs(o.z - p.z) < 0.35); if (!q) return false; const m = q.n > 0 ? Math.min(0.05, COVERS[o.s]) : COVERS[o.s]; /* the closet is right next to Evan's Room's window */
    if (!covers(o)) { Object.assign(o, { x: midPane(q), z: q.z, y: Math.ceil((q.y0 / INCH) * 10) / 10, r: q.n > 0 ? 0 : 180 }); return true; }
    Object.assign(o, { w: rnd((q.b - q.a + 2 * m) / INCH, 10), h: rnd((q.y1 - q.y0 + 2 * m) / INCH, 10), y: rnd((q.y0 - m) / INCH, 10), x: (q.a + q.b) / 2, z: q.z + q.n * ((o.d * INCH) / 2 + 0.004), r: q.n > 0 ? 0 : 180 }); return true;
  }
  /* The windows as something to point at: the four in the walls, and the one in the yard door, which turns with it. */
  const DOORPANE = { door: 1, t: 'Backyard door window', u: 0.255, y0: 1, y1: 1.78, ...apt?.doorPane }; (apt?.paneNames || ['Freddy’s Room, right window', 'Freddy’s Room, left window', 'Evan’s Room window']).forEach((t, i) => { PANES[i].t = t; });
  let pane = null; const probe = new THREE.Raycaster(); // pane: the window whose panel is open
  function holeAt(pad, seen, door) { // the window closest to the pointer, from pad pixels away. seen: only the part the overview leaves standing
    let best = null; const mx = ((v2.x + 1) / 2) * lastW, my = ((1 - v2.y) / 2) * lastH, s = swing[0], a = s.o.rotation.y;
    for (const q of door ? [...PANES, DOORPANE] : PANES) {
      const top = seen && !tall() ? Math.min(q.y1, LOW) : q.y1; if (q.door && seen && !tall()) continue;
      const at = q.door ? (e, y) => { const u = (s.side * s.w) / 2 + e * q.u; return new THREE.Vector3(s.o.position.x + u * Math.cos(a), y, s.o.position.z - u * Math.sin(a)); } : (e, y) => new THREE.Vector3(e < 0 ? q.a : e > 0 ? q.b : midPane(q), y, q.z);
      const l = [[-1, q.y0], [1, q.y0], [1, top], [-1, top]].map(([e, y]) => at(e, y).project(cam)); if (l.some((p) => p.z > 1)) continue; const P = l.map(px); let d = Infinity, inn = false;
      P.forEach(([x, y], i) => { const [X, Y] = P[(i + 3) % 4], k = clamp(((mx - X) * (x - X) + (my - Y) * (y - Y)) / ((x - X) ** 2 + (y - Y) ** 2 || 1), 0, 1); d = Math.min(d, Math.hypot(X + (x - X) * k - mx, Y + (y - Y) * k - my)); if (y > my !== Y > my && mx < ((X - x) * (my - y)) / (Y - y) + x) inn = !inn; });
      if (inn) d = 0; if (d > pad) continue; const m = at(0, (q.y0 + (tall() ? q.y1 : Math.max(q.y0, Math.min(q.y1, LOW)))) / 2), v = m.clone().sub(cam.position), far = v.length(); probe.set(cam.position, v.normalize()); const w = probe.intersectObjects(wallsNow(), false)[0]; if (w && w.distance < far - 0.25) continue; // behind another wall
      if (!best || d < best.d - 0.5 || (Math.abs(d - best.d) <= 0.5 && far < best.far)) best = { d, far, q };
    }
    return best?.q || null;
  }
  function fitHole(o, q) { // puts a cover on this window, at its size
    if (!q.door) { o.dr = o.du = ''; o.d = covers(o) ? (o.s === 'blinds' ? 2 : 4) : o.d; return fitWindow(o, q); }
    Object.assign(o, { w: rnd((2 * q.u + 0.08) / INCH, 10), h: rnd((q.y1 - q.y0 + 0.1) / INCH, 10), d: o.s === 'blinds' ? 1 : 2, y: rnd((q.y0 - 0.05) / INCH, 10), dr: Math.abs(o.dr) === 1 ? o.dr : 1, du: swing[0].w / 2 }); hinge(o); return true; // on the room side
  }
  const onHole = (q) => Object.keys(items).find((id) => { const o = items[id]; return covers(o) && (q.door ? !!o.dr : !o.dr && Math.abs(o.z - q.z) < 0.35 && Math.abs(o.x - midPane(q)) < 0.1); });
  const CHOICES = [['', 'No cover'], ['Curtains', 'Curtains'], ['Dark curtains', 'Dark curtains'], ['Window blinds', 'Blinds']], coverNow = () => { const o = items[onHole(pane)]; return !o ? '' : o.s === 'blinds' ? 'Window blinds' : o.c === '#3b4252' ? 'Dark curtains' : 'Curtains'; };
  const paneMarks = () => { const k = coverNow(); body.querySelectorAll('[data-cover]').forEach((b) => { b.classList.toggle('on', b.dataset.cover === k); b.setAttribute('aria-pressed', b.dataset.cover === k); }); };
  function showPane(q) {
    if (sel || group.size) select(null); if (gone()) $('.h3-fold-tab').click(); pane = q; panel.dataset.view = 'window'; held();
    swap(`<div class="h3-head"><button type="button" class="btn icon" data-act="done" aria-label="Back to all objects">${I('<path d="m15 18-6-6 6-6"/>')}</button><h2>${q.t}</h2></div><div class="h3-cats" role="group" aria-label="Window cover">${CHOICES.map(([k, t]) => `<button type="button" data-cover="${k}">${t}</button>`).join('')}</div>`, 1);
    paneMarks(); if (small.matches) { sheet(true); reveal(paneBox(q)); } outline();
  }
  const paneBox = (q) => { const o = { s: 'curtains', x: 0, z: 0, y: 0, r: 0, w: 1, h: 1, d: 4, dr: '', du: '' }; fitHole(o, q); return o; };
  function setCover(name) {
    const q = pane, id = q && onHole(q), t = name && ALL.find((p) => p.n === name); if (!q || name === coverNow()) return; flush(); if (!pref.full) setFull(true);
    if (!t) putAway([id], '', true); // like Delete: it waits in the holding zone
    else {
      const spare = !id && Object.keys(kept).find((k) => kept[k].hz === '1' && kept[k].s === t.s && kept[k].c === t.c); let k = id; if (spare) { if (!wake([spare])) return; k = spare; } // one of these is waiting in the holding zone: use that
      if (!k) { if (Object.keys(items).length >= 250) { api.toast('That is the most objects this can hold (250)'); return; } k = newId(); items[k] = unpack(JSON.stringify(tpl(t))); }
      Object.assign(items[k], { n: t.n, s: t.s, c: t.c }); fitHole(items[k], q); sync(); later(k); flush(); redrawShadow();
    }
    paneMarks(); outline();
  }
  function hang(o, w) { o.r = (Math.round((Math.atan2(w.nx, w.nz) * 180) / Math.PI) + 360) % 360; o.x = w.x + w.nx * ((o.d * INCH) / 2 + 0.004); o.z = w.z + w.nz * ((o.d * INCH) / 2 + 0.004); o.y = Math.max(0, Math.round((w.y - baseOf(o)) / INCH - o.h / 2)); if (o.s === 'projector') o.f = 1; fitWindow(o); }
  /* Something already hanging on a wall slides along that wall and never drops off it. Pointing past the end of the wall, at another one, moves it over there. */
  const wallThere = (x, y, z) => solids.some((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1 && y > s.y0 && y < s.y1);
  function alongWall(o) {
    if (o.m || o.r % 90 || o.y <= 0.4 || (o.s === 'projector' && !o.f)) return false; const a = (o.r * Math.PI) / 180, nx = Math.round(Math.sin(a)), nz = Math.round(Math.cos(a)), back = (o.d * INCH) / 2 + 0.004, base = baseOf(o), H = o.h * INCH;
    const pane = forWindow(o) && PANES.find((q) => q.n === nz && Math.abs(o.z - q.z) < 0.35 && o.x > q.a && o.x < q.b), X = o.x - nx * back, Z = pane ? pane.z : o.z - nz * back, solid = (x, y, z) => wallThere(x - nx * 0.03, y, z - nz * 0.03); if (!pane && !solid(X, base + o.y * INCH + H / 2, Z)) return false;
    const { origin: p, direction: d } = ray.ray, k = ((X - p.x) * nx + (Z - p.z) * nz) / (d.x * nx + d.z * nz), t = nearest([...ROOMS.filter((q) => q.id !== 'kitchen').map((q) => rectOf(q, X + nx * 0.1, Z + nz * 0.1)), ...HALLS] /* the kitchen is part of the living room: no wall ends between them */, X + nx * 0.1, Z + nz * 0.1), [lo, hi] = nx ? [t[1], t[3]] : [t[0], t[2]], u = (nx ? p.z + d.z * k : p.x + d.x * k), y = p.y + d.y * k, half = (o.w * INCH) / 2, v0 = base + o.y * INCH + H / 2;
    const seen = wallAt(), from = nookOf(X + nx * 0.1, Z + nz * 0.1), to = seen && nookOf(seen.x + seen.nx * 0.1, seen.z + seen.nz * 0.1); // into a closet, out of it, or from one closet wall to the next: the wall you point at, if it is long enough
    if (seen && (to !== from || (to && (Math.round(seen.nx) !== nx || Math.round(seen.nz) !== nz))) && (!to || (Math.round(seen.nx) ? to[3] - to[1] : to[2] - to[0]) > o.w * INCH)) { hang(o, seen); o.y = Math.max(1, o.y); return true; }
    if (!(k > 0) || u < lo - 0.3 || u > hi + 0.3 || y > base + TOP + 0.3) { const w = wallAt(); if (w && (Math.round(w.nx) !== nx || Math.round(w.nz) !== nz || Math.abs((w.x - X) * nx + (w.z - Z) * nz) > 0.05)) { hang(o, w); o.y = Math.max(1, o.y); return true; } if (!(k > 0)) return true; }
    const U = hi - lo > 2 * half ? clamp(u, lo + half, hi - half) : (lo + hi) / 2, V = y < base ? v0 : clamp(y, base + H / 2 + INCH, Math.max(base + H / 2 + INCH, base + TOP - H / 2)), /* pointing at the floor: it keeps its height */ u0 = nx ? o.z : o.x, at = (q) => (nx ? [X, q] : [q, Z]);
    for (const [q, v] of [[U, V], [U, v0], [u0, V]]) { const [x, z] = at(q); if (!forWindow(o) && !solid(x, v, z)) continue; hang(o, { x, z, y: v, nx, nz }); o.y = Math.max(1, o.y); break; } return true; // over a doorway or window it waits at the edge
  }
  function toWall(o) { // the nearest wall around it
    const Y = WALL_Y[o.s] ?? o.y; let best = null; for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = new THREE.Raycaster(new THREE.Vector3(o.x, baseOf(o) + 0.7, o.z), new THREE.Vector3(x, 0, z)), w = wallAt(q, baseOf(o) + (Y + o.h / 2) * INCH); if (w && (!best || w.far < best.far)) best = w; }
    if (best) { hang(o, best); o.y = Y; } return !!best;
  }
  const BACKED = new Set(['onend', 'shoerack', 'foldedchair', 'foldedtable', 'tablestack', 'arcade', 'partyspeaker', 'subwoofer', 'bed', 'softbed', 'console', 'bunk', 'sofa', 'sectional', 'consolesectional', 'reclinesectional', 'armchair', 'patiosofa', 'patiosectional', 'patiochair', 'desk', 'ldesk', 'deskset', 'standing', 'dresser', 'utensildrawer', 'wardrobe', 'shelf', 'cubes', 'tv', 'screen', 'nightstand', 'mirror', 'rack', 'wire', 'fridge', 'minifridge', 'stove', 'counter', 'washer', 'dishwasher', 'cart', 'bin', 'hamper', 'basket', ...WALLED, ...KIND.back, 'table', 'island', 'shed', 'hoop', 'grill']), SEAT = new Set(['chair', 'foldchair', 'office', 'barchair']), backed = (o) => BACKED.has(o.s) && !(o.s === 'table' && o.h < 24); // a coffee table belongs out in the room
  function facing(o) { // which way it should face where it stands: chairs look at the table, small things sit like their desk, the rest put their back to the wall
    if (o.m || o.dr) return null;
    if (stows(o)) { const p = holders(o).find((q) => on(o, q)); if (p) return { key: 'on' + p.x + p.z, r: p.r }; if (isSmall(o)) return null; }
    if (SEAT.has(o.s)) {
      let best = null;
      for (const [k, p] of Object.entries(items)) {
        if (p === o || !shown(p) || !TBL.has(p.s) || baseOf(p) !== baseOf(o)) continue;
        const a = (p.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), dx = o.x - p.x, dz = o.z - p.z, u = dx * c - dz * n, v = dx * n + dz * c, gu = Math.abs(u) - (p.w * INCH) / 2, gv = Math.abs(v) - (p.d * INCH) / 2, gap = Math.max(gu, gv);
        if (gap < 0.5 && (!best || gap < best.gap)) { const side = gu > gv ? (u > 0 ? 270 : 90) : v > 0 ? 180 : 0; best = { gap, key: k + side, r: (p.r + side) % 360 }; }
      }
      if (best) return best;
    } else if (!backed(o)) return null;
    if (o.r % 90) return null; // turned by hand to an angle of its own: leave it
    const y0 = baseOf(o) + yOf(o) * INCH, y1 = y0 + hOf(o) * INCH, half = (o.d * INCH) / 2; let best = null;
    for (const s of solids) {
      if (s.y1 <= y0 + 0.02 || s.y0 >= y1) continue;
      const near = (gap, turn, key) => { if (gap < 0.25 && gap > -half) { const q = turn === o.r ? gap - 1 : gap; if (!best || q < best.q) best = { q, key, r: turn }; } }; // already backed onto a wall: stay that way
      if (o.z > s.z0 && o.z < s.z1) { if (o.x > s.x1) near(o.x - s.x1 - half, 90, 'x' + s.x1); else if (o.x < s.x0) near(s.x0 - o.x - half, 270, 'x' + s.x0); }
      if (o.x > s.x0 && o.x < s.x1) { if (o.z > s.z1) near(o.z - s.z1 - half, 0, 'z' + s.z1); else if (o.z < s.z0) near(s.z0 - o.z - half, 180, 'z' + s.z0); }
    }
    return best;
  }
  /* Chairs at one table copy each other: push one in and they all go in, slide or turn one and the others mirror it. A chair taken away from the table goes alone. */
  function seatAt(o, only) { // the table it sits at, on which side, how far out and how far along. Between two tables: the one that added it while it still looks at it, and never the one it is stuck under
    let best = null, bar = 0; for (const [k, p] of Object.entries(items)) {
      if (p === o || (only && k !== only) || p.m || !shown(p) || !TBL.has(p.s) || baseOf(p) !== baseOf(o)) continue;
      const a = (p.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), dx = o.x - p.x, dz = o.z - p.z, u = dx * c - dz * n, v = dx * n + dz * c, gu = Math.abs(u) - (p.w * INCH) / 2, gv = Math.abs(v) - (p.d * INCH) / 2, out = Math.max(gu, gv); if (out > 0.6) continue;
      const end = gu > gv, g = end ? Math.sign(u) || 1 : Math.sign(v) || 1, r = o.r - p.r - (end ? (g > 0 ? 270 : 90) : g > 0 ? 180 : 0), rank = out + (out < -0.05 ? 10 : 0) - (o.ft === k && Math.cos((r * Math.PI) / 180) > 0.7 ? 20 : 0); if (best && rank >= bar) continue; bar = rank; best = { t: k, end, g, out, e: end ? v : u, r };
    } return best;
  }
  const chairsAt = (t) => Object.entries(items).filter(([, q]) => (TUCK.has(q.s) || q.s === 'office') && !q.m && !q.b && shown(q)).map(([k, q]) => ({ k, q, was: { ...q }, half: (q.d * INCH) / 2, at: seatAt(q) })).filter((c) => c.at?.t === t);
  const tableOf = (id) => { const o = items[id]; if (!o || o.m) return null; const t = TBL.has(o.s) ? id : TUCK.has(o.s) || o.s === 'office' ? seatAt(o)?.t : null; return t && chairsAt(t).length > 1 ? t : null; };
  const freed = (o) => { if (o.m || !(TUCK.has(o.s) || o.s === 'office')) return false; const t = seatAt(o)?.t; return !!t && !!items[t].un; }; // at a table whose chairs are unlocked: no snapping, no turning, no copying each other
  const seatOf = (id) => { const o = items[id]; if (!o || o.m) return null; return TBL.has(o.s) ? id : TUCK.has(o.s) || o.s === 'office' ? seatAt(o)?.t || null : null; };
  function unlockChairs(t) { const p = items[t]; if (!p) return; p.un = p.un ? '' : 1; if (p.un) p.sc = ''; later(t); flush(); api.toast(p.un ? 'Chairs here move freely, one at a time' : 'Chairs here snap and move together again', api.undo); if (sel && panel.dataset.view === 'edit') fields(); }
  function autoLine(id) { // a chair let go at a table: the ones on that side space themselves evenly with it (Undo puts them back; Move matching chairs off leaves them alone; so does Unlock chairs)
    const o = items[id]; if (o && !o.m && !o.b && o.s !== 'bench' && TUCK.has(o.s) && !group.size) { const me = seatAt(o); if (me && !items[me.t].sc && !items[me.t].un) lineChairs(me.t, me); }
  }
  /* Tables that look after their chairs. Fill with chairs: one in every place there is room for, looking at walls, doors and whatever stands around it. Straighten chairs: the ones there are, square to the table and evenly spread over the places that are free.
     Both keep up when the table or something near it moves. Chairs a table added carry its id (ft); your own chairs are never taken away. */
  const canSeat = (o) => !!o && !o.m && SITS.has(o.s) && o.h >= 25 && o.y < 0.5 && Math.min(o.w, o.d) >= 18;
  function seatPlan(t, ch, outs, need) { // the free places round table t for a chair like ch. need: how many on each side (else as many as fit). Gives [{ x, z, r, side, e }], how many don't fit, and why
    const p = items[t], K = '~seat', W = ch.w * INCH, half = (ch.d * INCH) / 2, why = new Map(), spots = [], shed = items.shed && shown(items.shed) ? items.shed : null, ghost = shed?.t >= 50, tall = shed?.h; let lost = 0;
    const tryAt = (x, z, r, note) => {
      const q = items[K] = { ...ch, b: 0, m: '', x, z, r: ((r % 360) + 360) % 360, y: 0 }; let bad = clash(K, true) || (shed && !ghost && over(shed, x, z) && !over(shed, p.x, p.z) ? shed.n : ''); const A = areas(q); // not inside the shed with its wall between chair and table
      if (!bad) for (const [k, o] of Object.entries(items)) if (k !== t && k !== K && TBL.has(o.s) && !o.m && o.h > 1 && shown(o) && baseOf(o) === baseOf(q) && touch(A, areas(o))) { bad = o.n; break; } // under someone else's table
      if (!bad) for (const s of swing) if (!s.slide && Math.hypot(x - s.o.position.x, z - s.o.position.z) < s.w + half + 0.4) for (let deg = 0; deg <= 85 && !bad; deg += 10) if (touch(A, [[leafAt(s, deg, 0.05, -0.02), leafAt(s, deg, s.w, -0.02), leafAt(s, deg, s.w, 0.02), leafAt(s, deg, 0.05, 0.02)]])) bad = 'a door';
      if (bad && note) why.set(bad, (why.get(bad) || 0) + 1); return !bad;
    };
    const share = (runs, len, pitch, n) => { // spread n chairs (or as many as fit) over the free stretches, always into the roomiest one
      const c = runs.map(() => 0); for (let i = 0; i < n; i++) { let b = -1; runs.forEach(([a, z], j) => { const each = (z - a) / (c[j] + 1); if (each >= pitch - 1e-3 && (b < 0 || each > (runs[b][1] - runs[b][0]) / (c[b] + 1))) b = j; }); if (b < 0) break; c[b]++; }
      return runs.flatMap(([a, z], j) => Array.from({ length: c[j] }, (_, i) => a + ((i + 0.5) * (z - a)) / c[j]));
    };
    const stretch = (from, to, step, ok) => { const runs = []; let a = null, last = 0; for (let e = from; e <= to + 1e-6; e += step) { if (ok(e)) { a ??= e; last = e; } else if (a != null) { runs.push([a, last]); a = null; } } if (a != null) runs.push([a, last]); return runs; };
    if (ghost) shed.h = 0.5; // a shed turned see-through is treated as if it weren't there
    try {
      if (p.s === 'round') {
        const R = (Math.min(p.w, p.d) * INCH) / 2, at = (w, out) => [...spun(p, Math.sin(w) * (R + out + half), Math.cos(w) * (R + out + half)), Math.round(p.r + 180 + (w * 180) / Math.PI)], ok = (w, note) => outs.some((out, i) => tryAt(...at(w, out), note && !i)), round = 2 * Math.PI, pitch = (need ? W + 0.03 : Math.max(W + 0.06, 0.66)) / (R + 0.05), a0 = need?.a0 || 0;
        let runs = stretch(a0, a0 + round - 0.06, round / 72, (w) => ok(w, true)); const whole = runs.length === 1 && runs[0][1] - runs[0][0] > round - 0.2, most = Math.floor(round / pitch), n = need ? need.n : most; let l;
        if (whole) l = Array.from({ length: Math.min(n, most) }, (_, i) => a0 + (i * round) / Math.min(n, most)); else { if (runs.length > 1 && runs[0][0] < a0 + 0.05 && runs.at(-1)[1] > a0 + round - 0.12) { const f = runs.shift(); runs.at(-1)[1] = f[1] + round; } l = share(runs.map(([a, z]) => [a - pitch / 2, z + pitch / 2]), 0, pitch, n); }
        for (const w of l) { const out = outs.find((g) => tryAt(...at(w, g))); if (out == null) { lost++; continue; } const [x, z, r] = at(w, out); spots.push({ x, z, r: ((r % 360) + 360) % 360, side: 'o', e: ((w % round) + round) % round }); } lost += Math.max(0, n - l.length); return { spots, lost, why };
      }
      for (const [end, g] of [[false, 1], [false, -1], [true, 1], [true, -1]]) {
        const side = +end + '/' + g, len = (end ? p.d : p.w) * INCH, n0 = need ? need[side] || 0 : 99; if (!n0 || (!need && len < W + 0.02)) continue; const reach = ((end ? p.w : p.d) * INCH) / 2, turn = p.r + (end ? (g > 0 ? 270 : 90) : g > 0 ? 180 : 0), at = (e, out) => { const v = g * (reach + out + half); return [...spun(p, end ? v : e, end ? e : v), turn]; }, slack = Math.max(0, (len - W) / 2), step = 0.03;
        const pitch = need ? W + 0.02 : Math.max(W + 0.05, 0.5), most = Math.max(1, Math.floor((len + 0.02) / pitch)), n = Math.min(n0, need ? n0 : most), runs = stretch(-slack, slack, step, (e) => outs.some((out, i) => tryAt(...at(e, out), !i))).map(([a, z]) => [a <= -slack + 0.001 ? Math.min(-len / 2, a - W / 2) : a - W / 2, z >= slack - step ? Math.max(len / 2, z + W / 2) : z + W / 2]), l = share(runs, len, Math.min(pitch, len), n);
        const all = outs.find((out) => l.every((e) => tryAt(...at(e, out)))); for (const e of l) { const out = all ?? outs.find((o) => tryAt(...at(e, o))); if (out == null) { lost++; continue; } const [x, z, r] = at(e, out); spots.push({ x, z, r: ((r % 360) + 360) % 360, side, e }); } lost += n - l.length;
      }
      return { spots, lost, why };
    } finally { delete items[K]; if (ghost) shed.h = tall; }
  }
  const chairFor = (p) => tplChair(ALL.find((q) => q.n === (p.h >= 35 ? 'Bar stool' : p.s === 'plastic' || out(p) ? 'Folding chair' : 'Dining chair'))), tplChair = ({ n, s, w, d, h, c }) => ({ n, s, w, d, h, c });
  function arrange(t, say) { // put the chairs of one table where its switches say. True when something changed
    const p = items[t]; if (!canSeat(p) || !(p.fc || p.sc)) return false; flush(); const here = chairsAt(t).filter((q) => q.q.s !== 'bench'), mine = here.filter((q) => q.q.ft === t), move = p.sc ? here : mine, look = here.find((q) => q.q.ft !== t) || here[0], ch = look ? { ...tplChair(look.q) } : chairFor(p), rides = new Map(move.map((q) => [q.k, ridersOf([q.k])])), quiet = [...move.map((q) => q.q), ...[...rides.values()].flatMap((r) => [...r.keys()].map((k) => items[k]))], hs = quiet.map((q) => q.h), patch = {}, gone = [];
    let plan, jobs = [], fresh = []; for (const q of quiet) q.h = 0.5; // the ones about to move don't count as being in the way
    try {
      const big = p.sc ? { ...ch, w: Math.max(ch.w, ...here.map((q) => q.was.w)), d: Math.max(ch.d, ...here.map((q) => q.was.d)) } : ch, key = (q) => (p.s === 'round' ? 'o' : +q.at.end + '/' + q.at.g), ang = (q) => { const a = (p.r * Math.PI) / 180, dx = q.was.x - p.x, dz = q.was.z - p.z; return (Math.atan2(dx * Math.cos(a) - dz * Math.sin(a), dx * Math.sin(a) + dz * Math.cos(a)) + 2 * Math.PI) % (2 * Math.PI); }, spot = (q) => (p.s === 'round' ? ang(q) : q.at.e);
      if (p.fc) plan = seatPlan(t, big, [0.02, -0.12]);
      if (p.sc && (!p.fc || plan.spots.length < here.length - mine.length)) { // only straighten: as many on each side as there are now; the ones a side has no room for go round to another
        const full = seatPlan(t, big, [0.02, -0.12, -0.26], p.s === 'round' ? { n: 99, a0: 0 } : { '0/1': 99, '0/-1': 99, '1/1': 99, '1/-1': 99 }), room = {}, need = {}; for (const s of full.spots) room[s.side] = (room[s.side] || 0) + 1; for (const q of here) need[key(q)] = (need[key(q)] || 0) + 1;
        for (const s in need) while (need[s] > (room[s] || 0)) { need[s]--; const o = Object.keys(room).filter((k) => (need[k] || 0) < room[k]).sort((a, b) => room[b] - (need[b] || 0) - room[a] + (need[a] || 0))[0]; if (o) need[o] = (need[o] || 0) + 1; }
        const tucks = here.map((q) => q.at.out - q.half).sort((x, y) => x - y), first = here.length ? clamp(tucks[tucks.length >> 1], -0.22, 0.05) : 0.02; plan = seatPlan(t, big, [first, first - 0.1, -0.26], p.s === 'round' ? { n: need.o || 0, a0: here.length ? Math.round(Math.min(...here.map(ang)) / (Math.PI / 2)) * (Math.PI / 2) : 0 } : need);
      }
      const left = [...plan.spots], dist = (q, s) => Math.hypot(q.was.x - s.x, q.was.z - s.z) + (key(q) === s.side ? 0 : 0.5) + (p.s === 'round' ? 0 : Math.abs(spot(q) - s.e) * 0.01), pool = [...move].sort((a, b) => (a.q.ft === t) - (b.q.ft === t)); // your own chairs get a place first
      const pairs = pool.flatMap((q) => left.map((s) => [dist(q, s) + (q.q.ft === t ? 100 : 0), q, s])).sort((a, b) => a[0] - b[0]), done = new Set(), used = new Set(); for (const [, q, s] of pairs) if (!done.has(q) && !used.has(s)) { done.add(q); used.add(s); jobs.push([q, s]); } fresh = p.fc ? left.filter((s) => !used.has(s)) : []; if (p.fc) for (const q of pool) if (!done.has(q) && q.q.ft === t) gone.push(q);
    } finally { quiet.forEach((q, i) => { q.h = hs[i]; }); }
    const slid = []; for (const [q, s] of jobs) { const o = q.q; if (Math.hypot(o.x - s.x, o.z - s.z) < 0.006 && Math.abs(((o.r - s.r + 540) % 360) - 180) < 1) continue; Object.assign(o, { x: s.x, z: s.z, r: s.r }); follow(q.was, o, rides.get(q.k)); slid.push(q); patch[q.k] = pack(o); rides.get(q.k).forEach((_, k) => { patch[k] = pack(items[k]); }); }
    for (const q of gone) { const l = ridersOf([q.k]); delete items[q.k]; delete pend[q.k]; if (sel === q.k) sel = null; patch[q.k] = null; for (const k of l.keys()) { sink(k); patch[k] = pack(items[k]); } }
    let added = 0; for (const s of fresh) { if (Object.keys(items).length >= 250) break; const k = newId() + added; items[k] = { b: 0, f: 0, u: '', m: '', ...ch, k: p.k, y: 0, x: s.x, z: s.z, r: s.r, ft: t }; patch[k] = pack(items[k]); added++; }
    if (say) patch[t] = pack(p); if (!Object.keys(patch).length) return false; api.save(patch); sync();
    for (const { k, q, was } of slid) { const o = things.get(k)?.obj; if (!o) continue; const to = o.position.clone(), b = (q.r * Math.PI) / 180, turn = (((((q.r - was.r + 180) % 360) + 360) % 360) - 180) * (Math.PI / 180); tween('face' + k, 320, (f) => { o.position.set(was.x + (to.x - was.x) * f, to.y, was.z + (to.z - was.z) * f); o.rotation.y = b - turn * (1 - f); if (!phone) renderer.shadowMap.needsUpdate = true; }, () => { if (items[k]) place(k); redrawShadow(); }); }
    outline(); fields(); redrawShadow(); if (say) { const why = [...plan.why].sort((a, b) => b[1] - a[1])[0]?.[0], full = why && ` · ${why} is in the way of more`; api.toast(say === 'fill' ? (added ? `${added} chair${added > 1 ? 's' : ''} added` : 'No free place for another chair') + (full || '') : slid.length ? `${here.length} chairs straightened` : here.length ? 'The chairs are straight' : 'Chairs you put here will line up', api.undo); } return true;
  }
  const nudged = new Set(); let tendT = 0; function nudge(id) { nudged.add(id); clearTimeout(tendT); tendT = setTimeout(tend, 380); }
  function tend() { // something moved: tables with a switch on look at their chairs again
    if (drag || grip || carry || scrub) { tendT = setTimeout(tend, 250); return; } const ids = [...nudged]; nudged.clear(); const chair = (id) => items[id] && (TUCK.has(items[id].s) || items[id].s === 'office'), seen = new Set(ids.filter(chair).map((id) => seatAt(items[id])?.t).filter(Boolean)), other = ids.some((id) => !chair(id));
    for (const [k, q] of Object.entries(items)) if (q.ft && (!items[q.ft]?.fc || (nudgedAway(q) && ids.includes(k)))) { q.ft = ''; pend[k] = pack(q); clearTimeout(pendT); pendT = setTimeout(flush, 500); }
    for (const [t, p] of Object.entries(items)) if ((p.fc || p.sc) && !p.un && !VIEW && (other || (p.sc && seen.has(t)))) arrange(t);
  }
  const nudgedAway = (q) => seatAt(q)?.t !== q.ft;
  function unfill(ids) { // one of the chairs a table added was deleted: it stops filling, the others stay as yours
    const out = {}; for (const t of new Set(ids.map((id) => items[id]?.ft).filter((t) => items[t]?.fc && !ids.includes(t)))) { items[t].fc = ''; out[t] = pack(items[t]); for (const [k, q] of Object.entries(items)) if (q.ft === t && !ids.includes(k)) { q.ft = ''; out[k] = pack(q); } } return out;
  }
  function tableSwitch(t, k) {
    const p = items[t]; if (!canSeat(p)) return; p[k] = p[k] ? '' : 1; if (k === 'sc' && p.sc) { p.un = ''; fields(); } if (p[k]) { showAll(); arrange(t, k === 'fc' ? 'fill' : 'straight'); return; } flush(); const patch = { [t]: pack(p) };
    if (k === 'fc') { const l = Object.entries(items).filter(([, q]) => q.ft === t).map((q) => q[0]), r = ridersOf(l); for (const id of l) { delete items[id]; delete pend[id]; patch[id] = null; } for (const id of r.keys()) { sink(id); patch[id] = pack(items[id]); } if (l.length) api.toast(`${l.length} chair${l.length > 1 ? 's' : ''} put away`, api.undo); } api.save(patch); sync(); outline(); redrawShadow();
  }
  function lineChairs(t, mine) { // every chair square to its side of the table, evenly spread along it, all pushed in equally. mine: only the side this one is on
    const p = items[t], l = chairsAt(t).filter((q) => !mine || p.s === 'round' || (q.at.end === mine.end && q.at.g === mine.g && q.q.s !== 'bench')); if (mine && l.length < 2) return; const hit0 = mine && l.map((q) => clash(q.k)), a = (p.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), rides = new Map(l.map((q) => [q.k, ridersOf([q.k])])); flush();
    const tucks = l.map((q) => q.at.out - q.half).sort((x, y) => x - y), first = mine ? clamp(mine.out - (l.find((q) => q.at.out === mine.out) || l[0]).half, -0.22, 0.45) : clamp(tucks[tucks.length >> 1], -0.22, 0.05), put = (q, u, v, turn) => Object.assign(q.q, { x: p.x + u * c + v * n, z: p.z - u * n + v * c, r: (((Math.round(p.r + turn) % 360) + 360) % 360) });
    const set = (g) => {
      if (p.s === 'round') { const R = (Math.min(p.w, p.d) * INCH) / 2, ang = (q) => { const dx = q.was.x - p.x, dz = q.was.z - p.z; return Math.atan2(dx * c - dz * n, dx * n + dz * c); }, o = [...l].sort((x, y) => ang(x) - ang(y)), a0 = Math.round(ang(o[0]) / (Math.PI / 2)) * (Math.PI / 2); o.forEach((q, i) => { const w = a0 + (i * 2 * Math.PI) / o.length; put(q, Math.sin(w) * (R + g + q.half), Math.cos(w) * (R + g + q.half), 180 + (w * 180) / Math.PI); }); return; }
      for (const end of [false, true]) for (const side of [-1, 1]) {
        const o = l.filter((q) => q.at.end === end && q.at.g === side).sort((x, y) => x.at.e - y.at.e); if (!o.length) continue; const step = Math.max(((end ? p.d : p.w) * INCH) / o.length, Math.max(...o.map((q) => q.q.w * INCH)) + 0.02);
        o.forEach((q, i) => { const e = (i - (o.length - 1) / 2) * step, v = side * (((end ? p.w : p.d) * INCH) / 2 + g + q.half); put(q, end ? v : e, end ? e : v, end ? (side > 0 ? 270 : 90) : side > 0 ? 180 : 0); });
      }
    };
    for (const g of [first, first - 0.08, first - 0.16]) { set(g); if (l.every((q) => fits(q.q))) break; } l.forEach((q) => stayIn(q.q)); // a wall close by: push them all in a little further
    if (mine && l.some((q, i) => { const h = clash(q.k); return h && h !== hit0[i]; })) { l.forEach((q) => Object.assign(q.q, q.was)); return; } // something is in the way: leave them where they are
    if (l.every((q) => Math.hypot(q.q.x - q.was.x, q.q.z - q.was.z) < 0.004 && q.q.r === q.was.r)) { if (!mine) api.toast('The chairs are already lined up'); return; }
    for (const q of l) { const r = rides.get(q.k); follow(q.was, q.q, r); r.forEach((_, k) => later(k)); later(q.k); } sync(); flush();
    for (const { k, q, was } of l) { const o = things.get(k).obj, to = o.position.clone(), b = (q.r * Math.PI) / 180, d = ((((q.r - was.r + 180) % 360) + 360) % 360) - 180, turn = (d * Math.PI) / 180; tween('face' + k, 320, (f) => { o.position.set(was.x + (to.x - was.x) * f, to.y, was.z + (to.z - was.z) * f); o.rotation.y = b - turn * (1 - f); if (!phone) renderer.shadowMap.needsUpdate = true; }, () => { if (items[k]) place(k); redrawShadow(); }); }
    outline(); fields(); api.toast(`${l.length} chairs lined up`, api.undo);
  }
  function matesOf(id) {
    const o = items[id]; if (!o || o.m || o.b || group.size || !TUCK.has(o.s)) return null; const me = seatAt(o); if (!me || items[me.t].un) return null;
    const list = Object.entries(items).filter(([k, q]) => k !== id && q.s === o.s && !q.m && !q.b && shown(q)).map(([k, q]) => ({ k, at: seatAt(q), was: { ...q } })).filter((q) => q.at?.t === me.t); for (const q of list) q.load = ridersOf([q.k]); return list.length ? { me, list, src: { ...o } } : null;
  }
  const keepMates = (m) => m?.list.forEach((q) => { later(q.k); q.load.forEach((_, k) => later(k)); }); // the other chairs, and whoever sits on them
  function mirror(id, m) {
    if (!m) return; const o = items[id], now = seatAt(o, m.me.t), p = items[m.me.t]; if (!o || !p) return; const ok = now && now.end === m.me.end && now.g === m.me.g, a = (p.r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a);
    for (const { k, at, was, load } of m.list) {
      const q = items[k]; if (!q) continue; Object.assign(q, was); if (ok) {
        const same = at.end === m.me.end, way = same && Math.abs(at.e) > 0.05 && Math.abs(m.me.e) > 0.05 ? Math.sign(at.e * m.me.e) : 1, out = at.out + now.out - m.me.out, e = at.e + (same ? (now.e - m.me.e) * way : 0), v = at.g * (((at.end ? p.w : p.d) * INCH) / 2 + out), [x, z] = at.end ? [v, e] : [e, v];
        q.x = p.x + x * c + z * n; q.z = p.z - x * n + z * c; q.r = (((was.r + (now.r - m.me.r) * (same ? way * at.g * m.me.g : 1)) % 360) + 360) % 360;
        for (const f of ['w', 'd', 'h', 'c', 'y']) if (o[f] !== m.src[f]) q[f] = o[f];
      }
      stayIn(q); place(k); follow(was, q, load); }
  }
  function settle(id, st) { // while dragging: turn once on reaching a new wall or table, so turning it back by hand sticks
    const o = items[id], f = facing(o), key = f?.key || ''; if (key === st.key) return; st.key = key; if (!f || f.r === o.r) return;
    const t = things.get(id), a = t.obj.rotation.y, b = (f.r * Math.PI) / 180, by = ((((b - a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI; o.r = f.r;
    tween('face' + id, 220, (k) => { t.obj.rotation.y = a + by * k; }, redrawShadow);
  }
  /* Lines a dragged object up with its neighbours: sides click together when they nearly touch, and edges or middles line up when it stands beside, in front of or under another one. */
  const core = (p) => { const b = bulk(p)?.[0]; if (!b) return p; const [x, z] = spun(p, 0, (b[1] + b[3]) / 2); return { ...p, x, z, w: (b[2] - b[0]) / INCH, d: (b[3] - b[1]) / INCH, h: b[5] / INCH }; }; // things line up with the foot of a hoop, not with the air under its rim
  function lineUp(o, st, wx, wz) {
    const near = Object.values(items).filter((p) => p !== o && shown(p) && !riding.has(p) && !OVER(p) && o.s !== 'tarp' && baseOf(p) === baseOf(o) && Math.hypot(p.x - o.x, p.z - o.z) < ((Math.hypot(p.w, p.d) + Math.hypot(o.w, o.d)) / 2) * INCH + 0.6).map(core), up = o.y > 0.4 && holders(o).some((p) => on(o, p));
    const slant = (p) => { const m = (((p.r - o.r) % 90) + 90) % 90; return m > 45 ? m - 90 : m; };
    if (st && !up && !wx && !wz) { // almost parallel to the one it touches: turn the last few degrees
      if (st.lean != null && !near.some((p) => Math.abs(slant(p)) < 0.01 && p.r % 90 && !apart(corners(o, -0.12), corners(p)))) { o.r = st.lean; st.lean = null; }
      const p = near.find((q) => Math.abs(slant(q)) > 0.01 && Math.abs(slant(q)) <= 15 && q.h > 2 && !apart(corners(o, -0.08), corners(q))); if (p) { st.lean ??= o.r; o.r = (o.r + slant(p) + 360) % 360; }
    }
    const a = ((o.r % 90) * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), half = (q) => { const t = Math.round((q.r - (o.r % 90)) / 90) % 2, W = (q.w * INCH) / 2, D = (q.d * INCH) / 2; return t ? [D, W] : [W, D]; };
    const u = o.x * c - o.z * s, v = o.x * s + o.z * c, [hu, hv] = half(o), y0 = yOf(o), y1 = y0 + hOf(o), best = [null, null];
    const take = (i, to, now, reach, cost) => { const g = Math.abs(to - now); if (g < reach && (!best[i] || g + cost < best[i][0])) best[i] = [g + cost, to]; };
    for (const p of near) {
      if (Math.abs(slant(p)) > 0.01 || (up && Math.abs(p.y - o.y) > 0.6) || (!up && p.y > 0.4 && isSmall(p))) continue;
      const pu = p.x * c - p.z * s, pv = p.x * s + p.z * c, [qu, qv] = half(p), gu = Math.abs(u - pu) - hu - qu, gv = Math.abs(v - pv) - hv - qv, level = p.h > 2 && y1 > yOf(p) + 0.5 && y0 < yOf(p) + hOf(p) - 0.5, tuck = SEAT.has(o.s) && TBL.has(p.s), R = up ? 0.025 : 0.1, A = up ? 0.015 : 0.08;
      if (level && !tuck) { if (gv < -0.02) for (const k of [-1, 1]) take(0, pu + k * (qu + hu), u, R, 0); if (gu < -0.02) for (const k of [-1, 1]) take(1, pv + k * (qv + hv), v, R, 0); }
      if (gv > -0.12 && gv < 0.5 && gu < 0) for (const t of [pu, pu + qu - hu, pu - qu + hu]) take(0, t, u, A, 0.02);
      if (gu > -0.12 && gu < 0.5 && gv < 0) for (const t of [pv, pv + qv - hv, pv - qv + hv]) take(1, t, v, A, 0.02);
    }
    const U = best[0] && !wx ? best[0][1] : u, V = best[1] && !wz ? best[1][1] : v; o.x = U * c + V * s; o.z = V * c - U * s;
  }
  function snap(o, st) { // edges click onto walls within 4 inches (square-on objects only), then line up with other objects
    const x = o.x, z = o.z; toWalls(o); lineUp(o, st, Math.abs(o.x - x) > 1e-6, Math.abs(o.z - z) > 1e-6);
  }
  function toWalls(o) {
    if (o.r % 90) return;
    const turned = o.r % 180 !== 0, hw = ((turned ? o.d : o.w) * INCH) / 2, hd = ((turned ? o.w : o.d) * INCH) / 2, y0 = baseOf(o) + yOf(o) * INCH, y1 = y0 + hOf(o) * INCH; let bx = 0.1, bz = 0.1, x = o.x, z = o.z;
    for (const s of solids) {
      if (s.y1 <= y0 + 0.02 || s.y0 >= y1) continue;
      if (o.z + hd > s.z0 + 0.02 && o.z - hd < s.z1 - 0.02) for (const v of [s.x1 + hw, s.x0 - hw]) if (Math.abs(v - o.x) < bx) { bx = Math.abs(v - o.x); x = v; }
      if (o.x + hw > s.x0 + 0.02 && o.x - hw < s.x1 - 0.02) for (const v of [s.z1 + hd, s.z0 - hd]) if (Math.abs(v - o.z) < bz) { bz = Math.abs(v - o.z); z = v; }
    }
    o.x = x; o.z = z;
  }
  const box = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)), new THREE.LineBasicMaterial({ color: '#0a84ff', depthTest: false, transparent: true })); box.renderOrder = 10; box.visible = false; scene.add(box);
  const boxes = []; // one outline per grouped object
  function outline() {
    if (sel && items[sel] && !drag && !grip && one(sel) !== sel) { sel = one(sel); if (panel.dataset.view === 'edit') { showEdit(0); return; } } // a TV just hung on a mount: from now on they are one
    checkDoors(); swingDoors(); if (pane && panel.dataset.view !== 'window') { pane = null; held(); }
    [...group].forEach((id, i) => { const o = items[id], b = (boxes[i] ||= scene.add(new THREE.LineSegments(BLOCK_LINES, box.material.clone())) && scene.children.at(-1)); b.renderOrder = 10; b.visible = true; frameBox(b, glides.get(id) || o, 0.02); b.material.color.set('#0a84ff'); }); boxes.slice(group.size).forEach((b) => { b.visible = false; });
    const all = group.size > 1 && (grip?.whole || bigBox()); if (all) { if (box.geometry !== BLOCK_LINES) { box.geometry.dispose(); box.geometry = BLOCK_LINES; box.userData.key = ''; } box.visible = true; box.material.opacity = 0.45; box.position.set(all.x, baseOf(all) + all.y * INCH, all.z); box.rotation.y = (all.r * Math.PI) / 180; box.scale.set(all.w * INCH + 0.05, all.h * INCH + 0.05, all.d * INCH + 0.05); box.material.color.set('#0a84ff'); invalidate(); return; }
    box.material.opacity = 1; const o = sel && items[sel]; box.visible = !!o && !burns?.on(sel); if (!o) { if (pane) { box.visible = true; box.material.color.set('#0a84ff'); frameBox(box, paneBox(pane), 0.02); } invalidate(); return; }
    const tv = armTvOf(sel), hit = clash(sel) || (tv && clash(tv)), door = hit ? '' : doorNote(sel) || (tv && doorNote(tv)) || '';
    frameBox(box, (tv && pairBox(sel)) || glides.get(sel) || o, 0.02); box.material.color.set(hit || door ? '#ff9f0a' : '#0a84ff');
    const s = body.querySelector('.h3-fit'); if (s) { s.textContent = hit ? `Overlaps ${hit}` : door || (rodOf(o.dr) ? 'Hanging in the closet' : o.dr ? `Hanging on ${theDoor(swing[Math.abs(o.dr) - 1])}` : 'Fits here'); s.classList.toggle('bad', !!(hit || door)); extras(); }
    invalidate();
  }
  /* Saving: the screen changes at once; repeated nudges are saved as one step half a second later. */
  let pend = {}, pendT = 0;
  const flush = () => { clearTimeout(pendT); pendT = 0; const p = pend; pend = {}; if (Object.keys(p).length) api.save(p); };
  const later = (id) => { nudge(id); pend[id] = pack(items[id]); clearTimeout(pendT); pendT = setTimeout(flush, 500); };
  function inDrawer(o, { x = o.x, y, z = o.z, r, ...rest }) { // nudging and turning keep it inside its drawer
    const p = chestOf(o); if (!p) { leaveDrawer(o); return { x, z, ...rest }; } const q = { ...o, ka: r == null ? o.ka : (((Math.round((r - p.r) / 90) * 90) % 360) + 360) % 360 }, a = (p.r * Math.PI) / 180, u = x - p.x, v = z - p.z; if (r != null && r !== o.r && q.ka === o.ka) q.ka = (o.ka + 90) % 360;
    return settleAt(q, p, o.dn, u * Math.cos(a) - v * Math.sin(a), u * Math.sin(a) + v * Math.cos(a)) ? { ku: q.ku, kv: q.kv, ka: q.ka, ...rest } : rest;
  }
  function onDoor(o, { x = o.x, z = o.z, r, ...rest }) { // nudging slides it along the door, turning puts it on the other side
    { const R = rodOf(o.dr); if (R) { if (z !== o.z) rest.du = clamp(o.du + (z - o.z) / R.len, 0.03, 0.97); if (r != null && r !== o.r) rest.r = (o.r + 180) % 360; return rest; } }
    const s = swing[Math.abs(o.dr) - 1], a = s.o.rotation.y, half = (o.w * INCH) / 2, by = ((x - o.x) * Math.cos(a) - (z - o.z) * Math.sin(a)) * s.side; if (by) rest.du = clamp(o.du + by, Math.min(half, s.w / 2), Math.max(s.w - half, s.w / 2)); if (r != null && r !== o.r) rest.dr = -o.dr; return rest;
  }
  /* Anything changed from a button, a key, a typed number or Undo slides to its new place: `items` has the final values at once, only the picture eases over. */
  const glides = new Map(), poses = () => new Map(Object.entries(items).map(([k, o]) => [k, [{ ...o }, { ...(glides.get(k) || o) }]]));
  /* The outline of a piece that isn't a plain block (an L, footrests that are out) goes round the floor it covers. */
  const framed = (o) => {
    const l = footprint(o); if (l.length < 2 || o.m || o.s === 'onend') return null; const cut = (i) => [...new Set(l.flatMap((q) => [q[i], q[i + 2]]).map((v) => rnd(v, 1e4)))].sort((a, b) => a - b).filter((v, k, m) => !k || v - m[k - 1] > 0.002), X = cut(0), Z = cut(1), key = [X, Z, l.length].join('|'), P = [];
    const full = (i, j) => i >= 0 && j >= 0 && i < X.length - 1 && j < Z.length - 1 && l.some((q) => (X[i] + X[i + 1]) / 2 > q[0] && (X[i] + X[i + 1]) / 2 < q[2] && (Z[j] + Z[j + 1]) / 2 > q[1] && (Z[j] + Z[j + 1]) / 2 < q[3]), line = (a, b, c, d) => { for (const y of [0, 1]) P.push(a, y, b, c, y, d); };
    for (let i = 0; i < X.length; i++) for (let j = 0; j < Z.length; j++) { if (full(i, j) !== full(i, j - 1)) line(X[i], Z[j], X[i + 1], Z[j]); if (full(i, j) !== full(i - 1, j)) line(X[i], Z[j], X[i], Z[j + 1]); const n = full(i, j) + full(i - 1, j) + full(i, j - 1) + full(i - 1, j - 1); if (n % 2) P.push(X[i], 0, Z[j], X[i], 1, Z[j]); }
    return { key, P };
  }, BLOCK_LINES = box.geometry;
  function frameBox(b, o, pad) { const F = framed(o); if (F) { if (b.userData.key !== F.key) { if (b.geometry !== BLOCK_LINES) b.geometry.dispose(); b.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(F.P, 3)); b.userData.key = F.key; } b.position.set(o.x, baseOf(o) + yOf(o) * INCH, o.z); b.rotation.y = (o.r * Math.PI) / 180; b.scale.set(1, hOf(o) * INCH + pad, 1); return; } if (b.geometry !== BLOCK_LINES) { b.geometry.dispose(); b.geometry = BLOCK_LINES; b.userData.key = ''; }
     b.position.set(o.x, baseOf(o) + yOf(o) * INCH, o.z); b.rotation.y = (o.r * Math.PI) / 180; b.scale.set(o.w * INCH + pad, hOf(o) * INCH + pad, o.d * INCH + pad); }
  function glide(from, ms = 260) {
    for (const [id, [was, a]] of from) {
      const n = items[id], t0 = things.get(id); if (!n || !t0 || id === 'try' || n.dr || was.dr || n.di || was.di || !t0.obj.visible) continue; const sized = ['w', 'd', 'h'].some((k) => Math.abs(n[k] - was[k]) > 0.05);
      if (!sized && Math.hypot(n.x - was.x, n.z - was.z) < 0.006 && Math.abs(n.y - was.y) < 0.05 && Math.round(n.r) === Math.round(was.r)) continue;
      const by = ((n.r - a.r + 540) % 360) - 180, size = sized || a.w !== was.w || a.d !== was.d || a.h !== was.h; tweens.delete('face' + id);
      tween('glide' + id, ms, (k) => {
        const o = items[id], t = things.get(id); if (!o || !t) return; const p = { ...o, r: o.r - by * (1 - k) }; for (const v of ['x', 'y', 'z', 'w', 'd', 'h']) p[v] = a[v] + (o[v] - a[v]) * k; glides.set(id, p);
        t.obj.position.set(p.x, baseOf(o) + p.y * INCH, p.z); t.obj.rotation.y = (p.r * Math.PI) / 180; if (size) t.obj.scale.set(p.w / o.w, p.h / o.h, p.d / o.d);
        if (id === sel) frameBox(box, p, 0.02); else if (group.has(id)) frameBox(boxes[[...group].indexOf(id)], p, 0.02); if (!phone) renderer.shadowMap.needsUpdate = true;
      }, () => { glides.delete(id); if (size) things.get(id)?.obj.scale.setScalar(1); if (items[id]) place(id); if (id === sel) frameBox(box, items[id], 0.02); redrawShadow(); });
    }
  }
  function endGlides() { for (const id of [...glides.keys()]) { const t = tweens.get('glide' + id); tweens.delete('glide' + id); t?.fn(1); t?.done(); } } // grabbed on the way: it is where it was going
  function change(id, patch, now) { if ('r' in patch && !('x' in patch) && cartOf(id)) { id = cartOf(id); } if ('r' in patch && !('x' in patch) && ARM(items[id])) { /* turning swings the arm; past the end it starts again from the other side */ const p = items[id], a = armNow(id).deg, to = a + ((((patch.r - p.r) % 360) + 540) % 360) - 180; setArm(id, { an: to > 90 ? (a >= 90 ? -90 : 90) : to < -90 ? (a <= -90 ? 90 : -90) : to }); return; } /* a TV on a stand turns with it */ if (tied(id) && ['x', 'y', 'z', 'r', 'w', 'd', 'h'].some((k) => k in patch)) return; const o = items[id], was = { ...o }, from = poses(); if (o.dr) patch = onDoor(o, patch); if (o.di) patch = inDrawer(o, patch); const l = ['x', 'y', 'z', 'r', 'h'].some((k) => k in patch) ? goWith([id, ...group]) : new Map(), own = o.ln ? ridersOf([id]) : null; const m = matesOf(id); const solid = ['x', 'y', 'z', 'r', 'w', 'd', 'h', 's'].some((k) => k in patch) || ('f' in patch && ['sectional', 'patiosectional', 'consolesectional', 'reclinesectional', 'ldesk'].includes(o.s)), ok = !solid || o.m ? true : fits(o); Object.assign(o, patch); if (PERSON(o) && ('x' in patch || 'z' in patch)) { const on0 = hostOf(was); if (!on0 || !near(on0, o.x, o.z, 0.02)) { const q = (!o.f || on0) && perch(o, o.x, o.z); if (q) takeSeat(o, q); else if (on0) rise(o); } } if (solid && !stayIn(o) && ok) { Object.assign(o, was); api.toast(`No room for that: ${o.n} would go through a wall`); if (sel === id) fields(); return; } mirror(id, m); follow(was, o, l); if (dragsOut(o, l)) { Object.assign(o, was); mirror(id, m); for (const [k, q] of l) { Object.assign(items[k], q); place(k); } api.toast('No room: something linked to it would go through a wall'); if (sel === id) fields(); outline(); return; } keepMates(m); relevel(was, o, own || l); l.forEach((_, k) => later(k)); sync(); glide(from); if (now) { later(id); flush(); } else later(id); }
  const newId = () => 'i' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
  function setTarp(v) { // the backyard under tarps. The first time a layout gets a guess at which ones it needs; after that they are yours to move, resize, copy and delete
    if (!!pref.tarp === v) return; if (v && into) lookOut(true); pref.tarp = v; savePref(); $('.h3-tarp').setAttribute('aria-checked', v); if (v && !pref.full) setFull(true); sync(); checkDoors(); if (panel.dataset.view === 'list') results(false);
  }
  const tarpsFor = (l, n) => guessTarps(l.filter((o) => out(o)), ROOMS.find((r) => r.id === 'yard').r).slice(0, Math.max(0, 250 - n)); // the best guess for these objects
  function guess() {
    if (Object.values(items).some((o) => o.s === 'tarp' && out(o))) return; if (looking()) { api.toast('No tarps are saved in this layout'); return; }
    const l = tarpsFor(Object.values(items).filter(shown), Object.keys(items).length); if (!l.length) { api.toast('Nothing in the backyard needs a tarp'); return; }
    flush(); const made = {}; for (const o of l) { const id = newId(); items[id] = unpack(JSON.stringify(o)); made[id] = pack(items[id]); } api.save(made); sync(); if (panel.dataset.view === 'list') results(false); api.toast(`${l.length} tarp${l.length === 1 ? '' : 's'} added. Pick one to move or resize it`, api.undo);
  }
  function setFull(v) { pref.full = v; savePref(); $('.h3-full').setAttribute('aria-checked', v); sync(); if (panel.dataset.view === 'list') marks(); }
  const showAll = (o) => { if (!pref.full) setFull(true); if (o?.s === 'tarp') setTarp(true); else if (o && PERSON(o)) setTarp(false); }; // adding or dragging in something new: don't let it vanish
  function add(o) {
    showAll(o);
    if (Object.keys(items).length >= 250) { api.toast('That is the most objects this can hold (250)'); return null; }
    const id = newId(), look0 = pref.mode === 'walk' ? ahead(1.8) : [ctl.target.x, ctl.target.z], t = nearest(ROOMS.filter((q) => here(q.r[0])).map((q) => q.r), ...look0), at = [clamp(look0[0], t[0] + 0.01, t[2] - 0.01), clamp(look0[1], t[1] + 0.01, t[3] - 0.01)]; // looking past a wall: the room just inside it
    let r = ROOMS.find((q) => inRoom(q, at[0], at[1])) || ROOMS.find((q) => q.id === (out({ x: at[0], z: at[1] }) ? 'yard' : 'living'));
    if (OUT.has(o.s) && pref.mode !== 'walk' && !isOut(r)) r = ROOMS.find((q) => isOut(q) && !q.as && here(q.r[0]));
    const inside = inRoom(r, at[0], at[1]);
    if (o.di) { o = { ...o }; leaveDrawer(o); } items[id] = { b: 0, f: 0, u: '', m: '', y: 0, r: 0, ...o, ...asNew(o), k: 0, x: inside ? at[0] : (r.r[0] + r.r[2]) / 2, z: inside ? at[1] : (r.r[1] + r.r[3]) / 2 };
    if (into && items[into]) {
      const p = items[into], q = items[id]; if (!stows(q)) lookOut(true); else if (fillIn(id)) { sync(); later(id); flush(); placed(id); if (q.h > tallest(p)) api.toast(`${tooTall(q, tallest(p)).replace('that shelf has', 'the shelves have')}, so it went on top`); return id; }
      else { delete items[id]; api.toast(q.h > tallest(p) ? tooTall(q, tallest(p)).replace('that shelf has', `the shelves in ${p.n} have`) : `No free spot for ${q.n} in ${p.n}`); return null; }
    }
    if (o.dr) { // a copy goes on the other side of the same door, or on a wall if something hangs there already
      const q = items[id], R = rodOf(o.dr), du = R ? onRod(q, o.z + 0.1, R) : null; if (du != null) { q.du = du; hinge(q); sync(); later(id); flush(); placed(id); return id; } if (!R && !Object.entries(items).some(([k, p]) => k !== id && p.dr === -o.dr)) { q.dr = -o.dr; hinge(q); sync(); later(id); flush(); placed(id); return id; } hinge(q); unhook(q); o = { ...o, dr: '', du: '' }; delete o.r; q.r = 0; q.y = 38;
    }
    if (o.s === 'overtoilet' && !('r' in o)) { // around the toilet, back to the same wall
      const q = items[id], t = Object.values(items).find((p) => p.s === 'toilet' && shown(p)); if (t && !Object.values(items).some((p) => p !== q && p.s === 'overtoilet' && Math.hypot(p.x - t.x, p.z - t.z) < 0.6)) { const a = (t.r * Math.PI) / 180, g = ((q.d - t.d) / 2) * INCH; q.r = t.r; q.x = t.x + Math.sin(a) * g; q.z = t.z + Math.cos(a) * g; stayIn(q, true); sync(); later(id); flush(); placed(id); return id; }
    }
    if (TV(o) && !('r' in o)) { // an empty stand in this room gets it
      const p = Object.keys(items).filter((k) => CART(items[k]) && shown(items[k]) && !tvOf(k) && inRoom(r, items[k].x, items[k].z)).sort((a, b) => Math.hypot(items[a].x - at[0], items[a].z - at[1]) - Math.hypot(items[b].x - at[0], items[b].z - at[1]))[0]; if (p) { Object.assign(items[id], mountOn(items[id], items[p])); sync(); later(id); flush(); placed(id); return id; }
    }
    if (PERSON(o) && o.f) { const q = hostOf(o) && best(items[id], seatSpots(hostOf(o), stature(o)).filter((s) => s.f === o.f), o.x, o.z); if (q) { takeSeat(items[id], q); sync(); later(id); flush(); placed(id); return id; } rise(items[id]); } // a copy of someone sitting: next to them, or standing if it is full
    const n = !('r' in o) && !o.m && SEATS[o.n], slim = n && ARM(items[id]) && items[id].w; if (slim) items[id].w = 48.5; /* a spot with room for its TV */ const spot = n && free(id, r, false, n === 1 ? [0, 0] : n === 2 ? [0, 32] : [n > 4 || o.s === 'round' ? 34 : 0, 34]); if (slim) items[id].w = slim; if (!spot) { free(id, r, 'r' in o); if (WALLED.has(items[id].s) && !('r' in o)) toWall(items[id]); stayIn(items[id], true); if (forWindow(o)) { const home = (q) => inRoom(r, midPane(q), q.z + q.n * 0.1), all = PANES.filter((q) => !Object.entries(items).some(([k, p]) => k !== id && (covers(o) ? covers(p) : p.s === o.s) && Math.abs(p.z - q.z) < 0.25 && Math.abs(p.x - (q.a + q.b) / 2) < 0.2)), bare = PANES.some(home) ? all.filter(home) : all; /* a room without windows: the nearest free one */ if (bare.length && !('r' in o)) fitWindow(items[id], bare.sort((a, b) => Math.hypot(midPane(a) - at[0], a.z - at[1]) - Math.hypot(midPane(b) - at[0], b.z - at[1]))[0]); } }
    if (n) { withSeats(id, n); return id; } if (isRippler(items[id]) && !('r' in o)) ripples().hang(id); if (o[ON] && Object.keys(items).length < 250) { delete items[id][ON]; const k = newId(), t = { ...o[ON], ...asNew(o[ON]), b: 0, ln: '', k: 0 }; items[k] = { ...t, ...mountOn(t, items[id]) }; later(k); } sync(); later(id); flush(); placed(id); return id;
  }
  const OUT = new Set([...KIND.out, 'grill', 'firepit', 'hammock', 'picnic', 'lounge', 'shed', 'hoop']);
  const inRect = (r, x, z) => x > r[0] && x < r[2] && z > r[1] && z < r[3], inRoom = (r, x, z) => inRect(r.r, x, z) || (!!r.span && inRect(r.parts[1], x, z));
  function free(id, r, keep, pad = [0, 0], floor = false) { // nearest open spot in that room, facing the way that suits it and clear of the doors; otherwise it stays in the middle and says what it overlaps
    const o = items[id], x = o.x, z = o.z, r0 = o.r, back = !keep && !pad[0] && (backed(o) || SEAT.has(o.s)) && !o.m; let best = null; o.w += pad[0]; o.d += pad[1]; const R = r.span || r.r;
    for (const turn of keep ? [r0] : back ? [0, 90, 180, 270] : [0, 90]) for (let i = R[0] + 0.1; i < R[2]; i += 0.2) for (let j = R[1] + 0.1; j < R[3]; j += 0.2) {
      let q = Math.hypot(i - x, j - z) + (turn && !back ? 0.4 : 0); if ((best && q >= best[0]) || (r.span && !inRoom(r, i, j))) continue; Object.assign(o, { x: i, z: j, r: turn }); if (isSmall(o) && !rest(o, true) && !floor) continue;
      if (back) { const f = facing(o); if (!f || f.r !== turn) { if (WALLED.has(o.s)) continue; q += 1.5; } else if (WALLED.has(o.s) && /^[xz]-?[\d.]+$/.test(f.key)) { const k = f.key[0]; o[k] = +f.key.slice(1) + (f.r === 0 || f.r === 90 ? 1 : -1) * ((o.d * INCH) / 2 + 0.004); } else { snap(o); } if (best && q >= best[0]) continue; }
      if (WALLED.has(o.s) && pref.mode !== 'walk' && Math.sin((o.r * Math.PI) / 180) * (cam.position.x - o.x) + Math.cos((o.r * Math.PI) / 180) * (cam.position.z - o.z) < 0) q += 6; // a wall you can see the front of
      if (ARM(o) && [-0.33, 0.33].some((u) => { const [px, pz] = spun(o, u, -(o.d * INCH) / 2 - 0.03), h = baseOf(o) + (o.y + o.h / 2) * INCH; return !solids.some((s) => px > s.x0 && px < s.x1 && pz > s.z0 && pz < s.z1 && h > s.y0 && h < s.y1); })) q += 5; // its whole plate on the wall, not over the sides of a narrow column
      if (best && q >= best[0]) continue; if (clash(id, true)) continue; const d = Math.hypot(o.w, o.d) * INCH; if (swing.some((s) => Math.hypot(o.x - s.x, o.z - s.z) < s.w + d / 2) && checkDoors().some((t) => t.id === id)) q += 4;
      if (pref.mode !== 'walk') { v3.set(o.x, baseOf(o) + (o.y + o.h * 0.6) * INCH, o.z); const far = v3.distanceTo(cam.position); ray.set(cam.position, v3.sub(cam.position).normalize()); const w = ray.intersectObjects(wallsNow(), false)[0]; if (w && w.distance < far - 0.05) q += 2; } // hidden behind a wall from here
      if (!best || q < best[0]) best = [q, o.x, o.z, turn];
    }
    o.w -= pad[0]; o.d -= pad[1]; if (!best && !floor && isSmall(o)) { Object.assign(o, { x, z, r: r0 }); return free(id, r, keep, pad, true); } // no free surface in this room: the floor
    Object.assign(o, best ? { x: best[1], z: best[2], r: best[3] } : { x, z, r: keep ? r0 : 0 }); if (isSmall(o)) { rest(o, !!best); if (!keep) { const f = facing(o); if (f) o.r = f.r; } } return !!best;
  }
  /* Dining and plastic tables arrive with their chairs, each its own object */
  const SEATS = { 'Dining table for 4': 4, 'Dining table for 6': 6, 'Round dining table': 4, 'Patio table': 4, 'Plastic table 4 ft': 4, 'Plastic table 6 ft': 6, 'Plastic table 8 ft': 8, 'Plastic card table': 4, 'Bar table': 2, 'Projector stand': 1, 'Rolling outdoor TV stand with TV': 1, 'Long-arm TV wall mount with TV': 1 }; // a stand comes with its projector or TV on it
  function seat(id, n) {
    if (CART(items[id])) { const k = hangNew(id, 55); items[id].n = items[id].n.replace(' with TV', ''); return { ids: k ? [k] : [], left: 0 }; }
    if (n === 1) { if (Object.keys(items).length >= 250) return { ids: [], left: 0 }; const p = items[id], k = newId(); items[k] = { b: 0, f: 0, u: '', m: '', ...tpl(ALL.find((q) => q.n === 'Projector')), k: 0, x: p.x, z: p.z, y: p.y + p.h, r: p.r }; return { ids: [k], left: 0 }; }
    const o = items[id], stool = n === 2, t = ALL.find((q) => q.n === (stool ? 'Bar stool' : o.s === 'plastic' ? 'Folding chair' : 'Dining chair')), W = (o.w * INCH) / 2, D = (o.d * INCH) / 2, half = (t.d * INCH) / 2, ids = [];
    const spots = stool ? [[-W / 2, 1, 0], [W / 2, 1, 0]] : o.s === 'round' || o.w < 40 ? [[0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]] : [...[1, -1].flatMap((v) => (n > 6 ? [-0.64, 0, 0.64] : [-0.5, 0.5]).map((u) => [W * u, v, 0])), ...(n > 4 ? [[0, 0, 1], [0, 0, -1]] : [])];
    for (const [u, v, e] of spots) { // tuck a chair further under when a wall is close; leave it out if even that doesn't fit
      if (Object.keys(items).length >= 250) break; const k = newId(); let ok = false;
      for (const out of [0.02, -0.12, -0.26]) { const [x, z] = spun(o, e ? e * (W + half + out) : u, v * (D + half + out)); items[k] = { b: 0, f: 0, u: '', m: '', ...tpl(t), k: 0, x, z, r: (o.r + (e ? (e > 0 ? 270 : 90) : v > 0 ? 180 : 0)) % 360 }; if (!clash(k, true)) { ok = true; break; } }
      if (ok) ids.push(k); else delete items[k];
    }
    return { ids, left: spots.length - ids.length };
  }
  function withSeats(id, n) { if (canSeat(items[id])) { items[id].fc = 1; sync(); later(id); flush(); arrange(id, 'fill'); placed(id); return; } /* its chairs come from the switch, so the switch says so and takes them away again */ const { ids, left } = seat(id, n); sync(); for (const k of [id, ...ids]) later(k); flush(); if (ids.length && !CART(items[id])) selectMany([id, ...ids], true); else placed(id); if (left) api.toast(`${left} of ${ids.length + left} chairs didn’t fit there`); }
  function remove(id) { if (id === into) lookOut(); if (LOCKED.has(id)) { api.toast(`${items[id].n} is locked in place`); return; } if (!items[id].b && !trial && items[id].s !== 'tarp') { putAway([id], '', true); return; } const n = items[id].n; flush(); const l = ridersOf([id]), un = unfill([id]); nudge(id); delete items[id]; delete pend[id]; for (const k of l.keys()) sink(k); api.save({ ...un, [id]: START[id] ? 'x' : null, ...Object.fromEntries([...l.keys()].map((k) => [k, pack(items[k])])) }); sync(); if (sel === id) select(null); api.toast(`${n} deleted`, api.undo); }

  /* ---------- Camera ---------- */
  const pd = { id: null, x: 0, y: 0, moved: false };
  /* Two fingers slide the view sideways, forward and back: on a touch screen, or on a trackpad when the swipe starts out sideways (up and down stays zoom). */
  function truck(dx, dy) { // pixels: right, and toward you
    tweens.delete('cam'); goal = null; const walk = pref.mode === 'walk', k = (2 * Math.tan((cam.fov * Math.PI) / 360) * (walk ? 2.5 : cam.position.distanceTo(ctl.target))) / canvas.clientHeight, e = cam.matrixWorld.elements, n = Math.hypot(e[0], e[2]) || 1, c = e[0] / n, s = e[2] / n, x = (c * dx - s * dy) * k, z = (s * dx + c * dy) * k;
    if (walk) step(x, z); else for (const p of [cam.position, ctl.target]) { p.x += x; p.z += z; } invalidate();
  }
  let swipe = null, two = null;
  stage.addEventListener('wheel', (e) => {
    if (e.target !== canvas || e.ctrlKey) return; const now = performance.now(); if (!swipe || now - swipe.t > 250) swipe = { side: Math.abs(e.deltaX) > Math.abs(e.deltaY) }; swipe.t = now; if (!swipe.side) return;
    e.preventDefault(); e.stopPropagation(); const u = e.deltaMode ? 16 : 1; truck(e.deltaX * u, e.deltaY * u);
  }, { passive: false, capture: true });
  let spread = 0; const gap = (e) => Math.hypot(e.touches[0].clientX - e.touches[1].clientX, e.touches[0].clientY - e.touches[1].clientY);
  const mid = (e) => ({ x: (e.touches[0].clientX + e.touches[1].clientX) / 2, y: (e.touches[0].clientY + e.touches[1].clientY) / 2 });
  stage.addEventListener('touchstart', (e) => { if (e.touches.length === 2) { spread = gap(e); ctl.enableZoom = false; } two = e.touches.length === 2 && e.target === canvas && !ruler && !drag && pref.mode === 'walk' ? mid(e) : null; }, { passive: true }); // the other views already do this, with pinch to zoom
  stage.addEventListener('touchmove', (e) => { if (e.touches.length === 2 && !ctl.enableZoom && Math.abs(gap(e) / (spread || 1) - 1) > 0.1) ctl.enableZoom = true; if (!two || e.touches.length !== 2) return; const m = mid(e); truck(two.x - m.x, two.y - m.y); two = m; }, { passive: true });
  for (const k of ['touchend', 'touchcancel']) stage.addEventListener(k, () => { two = null; ctl.enableZoom = true; }, { passive: true });
  canvas.addEventListener('pointerdown', onDown); // before OrbitControls, so dragging the selected object never turns the view
  const ctl = new OrbitControls(cam, canvas); Object.assign(ctl, { enableDamping: true, dampingFactor: 0.12, minDistance: 1.5, maxDistance: 100, maxPolarAngle: 1.45, zoomToCursor: true, screenSpacePanning: false, rotateSpeed: 0.8 });
  ctl.addEventListener('change', () => { invalidate(); strayT ||= setTimeout(stray, 120); });
  const look = { yaw: 0, pitch: 0, vy: 0, vp: 0 }, keys = new Set(); let goal = null;
  const ray = seesAll(new THREE.Raycaster()), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0)), v2 = new THREE.Vector2(), v3 = new THREE.Vector3();
  const aim = (e) => { const b = canvas.getBoundingClientRect(); ray.setFromCamera(v2.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1), cam); };
  const onPlane = (y) => { plane.constant = -y; return ray.ray.intersectPlane(plane, v3) ? v3.clone() : null; };
  let whole = false; const tall = () => pref.mode === 'walk' || pref.tall || whole; // Walk always has full walls; the other views are cut low unless Full walls is on
  const wallsNow = (all) => [...(tall() ? groups.full : groups.low).children, ...swing.map((s) => s.o.children[0])].filter((m) => !m.userData.glass && m.visible && m.parent.visible && (all || !m.userData.side?.on)); // see-through walls don't get in the way of a click
  function bodyAt() { // a press between someone's legs, or just beside a thin arm, still takes hold of them
    let b = null; for (const [id, o] of Object.entries(items)) { const h = PERSON(o) && shown(o) && things.get(id)?.obj.visible && bodyHit(o, 0, 0, 0); if (h && (!b || h.far < b.far)) b = { id, far: h.far, y: baseOf(o) + (o.y + h.y) * INCH }; }
    const w = b && ray.intersectObjects(wallsNow(), false)[0]; return b && !(w && w.distance < b.far - 0.03) ? b : null;
  }
  const looking = () => VIEW || pref.mode !== 'top' || !!trial; // View and Walk are for looking around: nothing can be picked, moved or changed there
  function hitItem(e) { if (trial && pref.mode !== 'walk' && !ruler) { const h = hitAny(e); return h?.id === 'try' ? h : null; } if (looking()) return null; const g = hitAny(e), h = g && one(g.id) !== g.id ? { ...g, id: one(g.id) } : g, q = h?.at && holeAt(0, true, true), z = q && (q.door ? swing[0].o.position.z : q.z); return q && (h.at.z - z) * (cam.position.z - z) < 0 && Math.abs(h.at.z - z) > 0.1 ? null : h; } // through a window: the window, not what is out there
  function strungAt(e, before) { // the string lights nearest to the pointer, unless something is in front of them
    const b = canvas.getBoundingClientRect(), mx = e.clientX - b.left, my = e.clientY - b.top; let best = null, far = e.pointerType === 'touch' ? 20 : 11; const p = new THREE.Vector3(), at = new THREE.Vector3();
    for (const [id, o] of Object.entries(items)) { const m = STRUNG(o) && things.get(id)?.obj; if (!m?.visible) continue; const w = o.w * INCH, h = o.h * INCH, n = Math.max(1, Math.round(w / 1.5)), top = h - 0.02, sag = Math.max(0.02, h - 0.12), k = n * 10; for (let i = 0; i <= k; i++) { const t = (i / 10) % 1; p.set((i / k - 0.5) * w, top - sag * 4 * t * (1 - t) - 0.03, 0); m.localToWorld(p); at.copy(p).project(cam); if (at.z > 1) continue; const d = Math.hypot(((at.x + 1) / 2) * b.width - mx, ((1 - at.y) / 2) * b.height - my); if (d < far) { far = d; best = { id, y: p.y, at: p.clone() }; } } }
    if (!best) return null; const v = best.at.clone().sub(cam.position), l = v.length(); if (before < l - 0.05) return null; ray.set(cam.position, v.normalize()); const w = ray.intersectObjects(wallsNow(), false)[0]; return w && w.distance < l - 0.2 ? null : best;
  }
  function hitAny(e) {
    aim(e); const all = ray.intersectObjects(objects.children.filter((o) => o.visible), true), h = all.find((q) => q.object.sig !== undefined || !q.object.material.transparent) || all[0]; { const g = strungAt(e, h ? h.distance : Infinity); if (g) return g; aim(e); } if (!h) return bodyAt(); // what you can see through an object comes first
    const w = ray.intersectObjects(wallsNow(), false)[0]; if (w && w.distance < h.distance - 0.03) return null;
    let o = h.object; while (o && !o.userData.id) o = o.parent; return o?.userData.id && items[o.userData.id] ? { id: o.userData.id, y: h.point.y, at: h.point.clone() } : null;
  }
  const ahead = (d) => [cam.position.x - Math.sin(look.yaw) * d, cam.position.z - Math.cos(look.yaw) * d];
  const blocked = (x, z) => solids.some((s) => s.y0 < baseY(z, x) + 1.4 && s.y1 > baseY(z, x) + 0.35 && x > s.x0 - 0.17 && x < s.x1 + 0.17 && z > s.z0 - 0.17 && z < s.z1 + 0.17) || (apt ? apt.off(x, z) : z < BACK && (x < -3.6 || x > 3.45 || z < -12.8));
  const baseY = (z, x) => (apt?.ground ? apt.ground(x, z) : apt || z > -4.45 ? 0 : z < -5.45 ? YARD : YARD * ((-4.45 - z) / 1.0)); // the back steps
  function step(dx, dz) { let ok = false; const p = cam.position; if (!blocked(p.x + dx, p.z)) { p.x += dx; ok ||= !!dx; } if (!blocked(p.x, p.z + dz)) { p.z += dz; ok ||= !!dz; } return ok; }
  const shot = (dir, tx, tz, pts, fov = 42) => { // the closest camera along dir that keeps every point in view
    const [t0, b0] = small.matches ? resting() : [0, 0], free = small.matches && lastH ? ((lastH - t0 - b0) / lastH) * 0.96 : 0; // phone: only what is clear of the bars counts, and the picture is centered in it
    const c = new THREE.PerspectiveCamera(fov, cam.aspect, 0.1, 200), t = new THREE.Vector3(tx, 0, tz), u = new THREE.Vector3(...dir).normalize(); let d = 3;
    for (; d < 60; d += 0.4) { c.position.copy(t).addScaledVector(u, d); c.lookAt(t); c.updateMatrixWorld(); if (pts.every((p) => { v3.set(...p).project(c); return Math.abs(v3.x) < 0.94 && (free ? Math.abs(v3.y) < free : v3.y < 0.8 && v3.y > -0.9) && v3.z < 1; })) break; }
    return { p: c.position.clone(), t };
  };
  const rect = ([a, b, c, d], y0 = 0, y1 = 1.2) => [[a, y0, b], [c, y0, b], [a, y0, d], [c, y0, d], [a, y1, b], [c, y1, b], [a, y1, d], [c, y1, d]];
  function overview(mode, r) {
    const wide = cam.aspect > 1, top = mode === 'top', R = r ? r.span || r.r : apt?.floors?.[pref.floor] || ALLR;
    return shot(top ? (wide ? [-0.02, 1, 0] : [0, 1, 0.02]) : r ? (wide ? [-0.17, 1, 0] : [0, 1, 0.17]) /* one room: from above, almost a floor plan */ : wide ? [-1, 1.1, -0.1] : small.matches ? [-0.17, 1.45, 1] /* nearly end on, so the long side runs up the screen */ : [-0.42, 1.25, 1], (R[0] + R[2]) / 2, (R[1] + R[3]) / 2, rect(R, r?.id === 'yard' ? YARD : 0));
  }
  function fly(to, ms = 650) { // { p, t } or { p, yaw, pitch }
    const p0 = cam.position.clone(), t0 = ctl.target.clone(), y0 = look.yaw, a0 = look.pitch, dy = to.yaw == null ? 0 : ((to.yaw - y0 + Math.PI * 3) % (Math.PI * 2)) - Math.PI; goal = null; bound = to; steady = 0; if (offMid !== (to.s || 0)) { offMid = to.s || 0; ui(); } /* going somewhere: back to the middle */
    tween('cam', ms, (k) => { cam.position.lerpVectors(p0, to.p, k); if (to.t) { ctl.target.lerpVectors(t0, to.t, k); cam.lookAt(ctl.target); } else { look.yaw = y0 + dy * k; look.pitch = a0 + (to.pitch - a0) * k; cam.rotation.set(look.pitch, look.yaw, 0); } });
  }
  /* The view is remembered on this device, so a reload opens right where you were. */
  let bound = null, viewT = 0, viewWas = '';
  function keepView() { // mid-flight it keeps where the camera is headed; looking inside a cupboard isn't kept
    clearTimeout(viewT); viewT = 0; if (into || !ready) return; const go = tweens.has('cam') && bound, p = go ? go.p : cam.position, n = (q) => q.toArray() /* exact: straight down, a hair's width decides which way is up */, v = { m: pref.mode, r: room?.id || '', p: n(p), s: Math.round(offMid), ...(pref.mode === 'walk' ? { a: [go?.yaw ?? look.yaw, go?.pitch ?? look.pitch].map((x) => +x.toFixed(4)) } : { t: n(go?.t || ctl.target) }) }, k = JSON.stringify(v);
    if (k !== viewWas) { viewWas = k; api.store.set('h3dcam', v); }
    viewed(v);
  }
  // Undo covers the view too: when it comes to rest somewhere else because of you, where it was goes on the undo list
  let seen = null, hands = -1e9, movedT = -1e9; const rough = (q) => { const { tool, was, shut, ...s } = q.s; return JSON.stringify([s, q.f, q.v.r, [...q.v.p, ...(q.v.t || q.v.a)].map((x) => Math.round(x * 20))]); };
  function viewed(v) { const q = { v, s: state(), f: pref.floor }; if (seen && api.viewed && keyed && !trial && performance.now() - hands < 2500 && rough(seen) !== rough(q)) {
      const only = rough({ ...seen, v }) === rough(q), t = performance.now(); if (!only || t - movedT > 1200) api.viewed(seen); movedT = only ? t : -1e9; // moving on right after moving is one step
    } seen = q; }
  const mine = (e) => { if (e.type.startsWith('key') ? active && !typing(e) && !e.ctrlKey && !e.metaKey : true) hands = performance.now(); };
  for (const t of ['pointerdown', 'pointerup', 'wheel', 'click', 'input']) root.addEventListener(t, mine, { capture: true, passive: true }); for (const t of ['keydown', 'keyup']) addEventListener(t, mine);
  function goView(q) { // back to a view from the undo list
    if (trial || !ready) return; lookOut(true); same({ ...q.s, tool: state().tool, was: pref.was || '' }); if (q.f && q.f !== pref.floor) { if (q.v.m === 'walk') { pref.floor = q.f; savePref(); floorNow(); } else setFloor(q.f); }
    const at = (a) => new THREE.Vector3(...a), { v } = q; markRoom(ROOMS.find((r) => r.id === v.r) || null); strayed = true; fly(v.m === 'walk' ? { p: at(v.p), yaw: v.a[0], pitch: v.a[1] } : { p: at(v.p), t: at(v.t), s: v.s }, 420); hands = movedT = -1e9; seen = q; verBar(); chip(); told = ''; tell();
  }
  function lastView() { // puts the camera back; false when there is nothing usable to go back to
    const v = api.store.get('h3dcam', null), ok = (a, n) => Array.isArray(a) && a.length === n && a.every((x) => Number.isFinite(x) && Math.abs(x) < 80); if (!v || v.m !== pref.mode || !ok(v.p, 3) || !(v.m === 'walk' ? ok(v.a, 2) : ok(v.t, 3))) return false;
    cam.position.set(...v.p); if (v.m === 'walk') { [look.yaw, look.pitch] = v.a; cam.rotation.set(look.pitch, look.yaw, 0); } else { ctl.target.set(...v.t); ctl.update(); offMid = Number.isFinite(v.s) ? clamp(v.s, -320, 320) : 0; setLift(...liftGoal()); }
    markRoom(ROOMS.find((q) => q.id === v.r) || null); return true;
  }
  const spot = (r) => { const y = r.id === 'yard' ? YARD : 0, dx = r.look[0] - r.at[0], dz = r.look[1] - r.at[1]; return { p: new THREE.Vector3(r.at[0], y + EYE, r.at[1]), yaw: Math.atan2(-dx, -dz), pitch: -0.12 }; };
  let room = null;
  let high = false, cut = LOW / TOP; // cut: how much of the full height shows right now
  /* What stands around the building: fetched the first time it is switched on. */
  let around = null, aroundP = null;
  function surround() { if (!pref.around || around) { invalidate(); return; } aroundP ||= (apt ? apt.around() : import('./h3d-surround.js')).then((m) => { around = m.makeSurround({ scene, phone, top: TOP, low: LOW }); invalidate(); }).catch(() => { aroundP = null; pref.around = false; savePref(); $('.h3-around').setAttribute('aria-checked', false); api.toast('Could not load the surroundings. Try again in a moment.'); }); }
  const still = matchMedia('(prefers-reduced-motion: reduce)'), aroundStep = (dt) => { if (!around) return false; const jump = still.matches; seeWhole(); const near = pref.mode !== 'walk' && pref.around ? clamp(cam.position.distanceTo(ctl.target) * 0.01, 0.05, 0.6) : 0.05; if (Math.abs(near / cam.near - 1) > 0.05) { cam.near = near; cam.updateProjectionMatrix(); } /* sharper depth from far off */ return around.step(dt, cam, pref.mode, tall(), !!pref.around, jump, whole, SPLIT == null ? null : { x: lie.x, y: lie.k * (LOW + (-apt.down - LOW) * clamp((cut - LOW / TOP) / (1 - LOW / TOP), 0, 1)), floor: pref.floor }); };
  function seeWhole() { // zoomed out to where you see the house from the parking lot side or the street, or far off from anywhere: it stands there with all its floors. Closer, from above, or with something selected, it opens up again
    const c = cam.position, [mx, my, mz] = apt ? apt.mid : [1.6, 1.3, 1], d = Math.hypot(c.x - mx - lie.x, c.y - my, c.z - mz) / home() / (pref.floor === 'bottom' ? 1.6 : 1) /* its own view starts closer */, up = Math.asin(clamp((c.y - my) / Math.max(0.01, Math.hypot(c.x - mx - lie.x, c.y - my, c.z - mz)), -1, 1)) * 57.3, on = !!pref.around && pref.floor !== 'both' && !sliding && !tweens.has('floor') && pref.mode !== 'walk' && !into && !trial && !sel && !group.size && (((apt ? !apt.open : c.x > -0.6) && d > (whole ? 0.52 : 0.58) && up < (whole ? 40 : 35)) || d > (whole ? 1.16 : 1.24));
    if (on !== whole) { whole = on; walls(); }
  }
  function walls(first) { // they grow to full height and drop back, never jump
    const up = tall(), end = () => { groups.full.visible = high; groups.low.visible = !high; groups.ceil.visible = pref.mode === 'walk'; groups.full.scale.y = 1; doorCut(high ? 1 : 0.55); swingDoors(); redrawShadow(); };
    if (first || up === high) { high = up; cut = up ? 1 : LOW / TOP; if (!tweens.has('walls')) end(); return; }
    high = up; groups.ceil.visible = groups.low.visible = false; groups.full.visible = true; const a = cut, b = up ? 1 : LOW / TOP, d0 = swing[0].o.scale.y, d1 = up ? 1 : 0.55;
    tween('walls', 600, (k) => { cut = a + (b - a) * k; groups.full.scale.y = cut; doorCut(d0 + (d1 - d0) * k); }, end);
  }
  let worn = '', clothK = 0; // worn: what the cloths look like now.   Tarp walls: 0 rolled up at the top of the fence, 1 all the way down
  function unroll(k) { clothK = k; for (const [m, top] of [...cloths, ...leafy]) { m.visible = k > 0 && (m.material.alphaTest !== 0.45 || worn === 'ivy'); m.matrix.makeScale(1, Math.max(k, 0.001), 1).setPosition(0, top * (1 - k), 0); m.matrixWorldNeedsUpdate = true; } for (const m of clips) m.visible = k > 0; for (const m of covered) m.visible = k < 1; }
  function setWallTarp(v) { pref.wallTarp = v; savePref(); $('.h3-wtarp').setAttribute('aria-checked', v); hangCover(); }
  function nameKind(k) { $('.h3-wname b').textContent = WRAPS[k]; $('.h3-wname small').textContent = COSTS[k]; }
  function setWallKind(k) { pref.wallKind = k; nameKind(k); setWallTarp(true); } // picking one hangs it
  function dressFence() { const of = (n) => [mats[n], ...sides.flatMap((q) => plainWalls(q).filter((w) => w[1] === mats[n]).map((w) => w[2]))]; worn = wallKind(); fenceWear.dress(worn, of('ytarp'), of('yleaf')); }
  function hangCover() { // another kind: the old one rolls up first
    const a = clothK, b = +!!pref.wallTarp; if (b && worn !== wallKind()) { if (a > 0.01) { tween('cloth', 280, (k) => unroll(a * (1 - k)), () => { dressFence(); hangCover(); }); return; } dressFence(); }
    tween('cloth', 550, (k) => unroll(a + (b - a) * k), redrawShadow);
  }
  let airAsks = -1, airT = 0; const airBox = new THREE.Box3(new THREE.Vector3(-4, YARD, -13.1), new THREE.Vector3(3.8, YARD + 2.6, -4)), airSees = new THREE.Frustum(), airM = new THREE.Matrix4();
  function windStep(dt, now) { // only while the yard is on screen; walking indoors it stands still
    if (!clothK || into || (pref.mode === 'walk' && cam.position.z > -1) || !airSees.setFromProjectionMatrix(airM.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)).intersectsBox(airBox)) return false;
    if (asks !== airAsks && now - airT > 400) { airAsks = asks; airT = now; fenceWear.stand(Object.values(items).filter((o) => shown(o) && o.s !== 'tarp' && out(o, 0.06)).flatMap((o) => { const y = baseOf(o) - YARD + yOf(o) * INCH; return areas(o).map((p) => [p, y, y + hOf(o) * INCH + (y < 0.1 ? 0.3 : 0) /* an open lid stands higher */]); })); }
    fenceWear.wind.step(dt); return true;
  }
  if (cloths.length) { if (pref.wallTarp) dressFence(); unroll(+!!pref.wallTarp); }
  function lockUi() { const on = VIEW ? pref.mode === 'walk' || !!trial : looking(); shell.classList.toggle('walking', on); shell.classList.toggle('looking', !VIEW && pref.mode === 'over'); if (keyed) document.body.classList.toggle('h3walk', on); shell.classList.toggle('trying', !!trial); for (const b of root.querySelectorAll('[data-dock="here"], [data-dock="add"]')) b.disabled = on; if (small.matches && on && stop) goStop(0); panelSize(); ui(); }
  /* ---------- Try a listing: it stands where yours is, at its own size. Yours is only hidden, and nothing is saved. ---------- */
  const tryBox = $('.h3-try'), tryOn = (o, list) => {
    if (VIEW || !o || !(items[o.id] || trial)) { if (!VIEW) api.toast('That one is no longer in the 3D model'); return; } flush(); if (trial) tryOff(); if (pref.mode === 'walk') setMode('top'); lookOut(true); if (sel || group.size) select(null); showAll();
    const l = list.some((q) => q.no === o.no) ? list : [o, ...list]; trial = { list: l, i: l.findIndex((q) => q.no === o.no), had: clash(o.id) /* what yours already touches is not news */ }; lockUi(); tryNow(true);
  };
  function tryNow(fresh) { // put the one it is on in the room, clear of the walls
    items = readItems(); const o = items.try; if (!o) return; trial.fits = stayIn(o); sync(); if (fresh) focusOn(o, true); tryNote(true); redrawShadow(); invalidate();
  }
  function tryStep(n) { trial.i = (trial.i + n + trial.list.length) % trial.list.length; delete items.try; tryNow(); }
  function tryOff() { if (!trial) return; trial = null; tryBox.classList.remove('on'); tryBox.inert = true; select(null); items = readItems(); sync(); lockUi(); redrawShadow(); invalidate(); }
  function tryNote(swapIt) {
    const q = trial.list[trial.i], o = items.try, mine = unpack(api.get()[q.id] || '') || START[q.id], touch = clash('try'), hit = touch === trial.had ? '' : touch, say = (v, a, b) => { const n = Math.round(Math.abs(v) * 2) / 2; return n ? `${n} in ${v > 0 ? a : b}` : ''; };
    const size = mine ? [say(q.w - mine.w, 'longer', 'shorter'), q.guess.includes('depth') ? '' : say(q.d - mine.d, 'deeper', 'shallower')].filter(Boolean).join(', ') : '', room = !trial.fits || !fits(o) ? 'Too big for this spot' : hit ? (hit === 'a wall' ? 'Runs into a wall' : `Overlaps ${hit}`) : 'Fits here'; const ok = room === 'Fits here';
    $('.h3-tryt').innerHTML = `${q.u ? `<a href="${esc(q.u)}" target="_blank" rel="noopener noreferrer">${esc(q.n)}</a>` : `<b>${esc(q.n)}</b>`}<p>${+q.p > 0 ? '$' + Math.round(+q.p).toLocaleString('en-US') + ' · ' : ''}${inch(q.w)} × ${inch(q.d)}${size ? `, ${size} than yours` : `, same ${q.guess.includes('depth') ? 'length' : 'size'} as yours`}</p><p><strong class="${ok ? 'ok' : 'no'}">${esc(room)}.</strong>${q.guess.length ? ` Its ${q.guess.join(' and ')} ${q.guess.length > 1 ? 'are' : 'is'} yours, the ad doesn’t say.` : ''}</p>${q.door ? `<p>${esc(q.door)}</p>` : ''}`;
    $('.h3-tryn').textContent = `${trial.i + 1} of ${trial.list.length}`; tryBox.classList.add('on'); tryBox.inert = false; if (swapIt) $('.h3-tryt').animate([{ opacity: 0, transform: 'translateX(10px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE });
  }
  tryBox.addEventListener('click', (e) => {
    const k = e.target.closest('button')?.dataset.try; if (!k || !trial) return; if (k === 'off') tryOff(); else if (k === 'turn') { const o = items.try, r = o.r; o.r = (o.r + 90) % 360; trial.fits = stayIn(o); if (!trial.fits) { o.r = r; trial.fits = stayIn(o); api.toast('No room to turn it here'); } sync(); tryNote(); redrawShadow(); invalidate(); } else tryStep(k === 'next' ? 1 : -1);
  });
  function setMode(m, first, to) {
    lookOut(m !== 'top'); /* Edit pressed while looking inside something: back out to where you were */
    const was = pref.mode; if (SPLIT != null && was === 'walk' && m !== 'walk' && !first && pref.floor !== 'both') pref.floor = cam.position.x > SPLIT ? 'bottom' : 'top'; landed(); pref.mode = m; savePref(); lie.x = pref.floor === 'bottom' ? apt?.drop : 0; lie.k = +(pref.floor === 'bottom'); floorNow();
    const seg = $('.h3-modes'); [...seg.querySelectorAll('button')].forEach((b, i) => { const on = b.dataset.m === m; b.classList.toggle('on', on); b.setAttribute('aria-selected', on); if (on) seg.style.setProperty('--i', i); });
    const walk = m === 'walk', look0 = !VIEW && m === 'over'; if ((walk || look0) && !first) select(null); if ((walk || look0) && small.matches && stop) goStop(0); if (look0 && pref.hand) { pref.hand = false; savePref(); tools(); } lockUi(); if (ready) verBar(); ctl.enabled = !walk; paintBg(); labels.visible = !walk && !room; hint();
    cam.fov = walk ? 68 : 42; cam.updateProjectionMatrix();
    if (!first && !walk && was !== 'walk') steady = performance.now() + 1500; walls(first); ui(first);
    if (walk) { look.vy = look.vp = 0; const s = to || spot(room || ROOMS.find((r) => r.id === (pref.floor === 'bottom' ? 'rec' : 'living'))); if (first) { cam.position.copy(s.p); look.yaw = s.yaw; look.pitch = s.pitch; cam.rotation.set(s.pitch, s.yaw, 0); } else { cam.rotation.setFromQuaternion(cam.quaternion, 'YXZ'); look.yaw = cam.rotation.y; look.pitch = cam.rotation.x; fly(s, 750); } }
    else if (VIEW || first || was === 'walk') { /* going between View and Edit leaves the camera where it is */ const s = overview(m, room); if (was === 'walk' && !first) ctl.target.set(...ahead(2).flatMap((q, i) => (i ? [0, q] : [q]))); if (first) { cam.position.copy(s.p); ctl.target.copy(s.t); ctl.update(); } else fly(s); }
    invalidate();
  }
  /* From the main floor the lower one stands right under it: the same walls, doors and things again, moved to where they really are. Only to look at; Bottom lifts the main floor off. */
  let stackT = 0, sliding = null; const beneath = new THREE.Group(), beneathWalls = new THREE.Group(), lie = { x: 0, k: 0 }; beneath.visible = false; scene.add(beneath); if (SPLIT != null && pref.floor === 'bottom') { lie.x = apt.drop; lie.k = 1; } // lie: how far the neighborhood is moved over, and raised (0 to 1), to stand around the lower floor
  function stack() {
    if (SPLIT == null || stackT) return; stackT = setTimeout(() => { stackT = 0; if (sliding) return; beneath.visible = pref.floor === 'top' && pref.mode !== 'walk'; if (beneath.visible) { fillStack(); lay(restOf('top')); } else beneath.clear(); redrawShadow(); }, 60);
  }
  function fillStack() {
    beneath.clear(); beneathWalls.clear(); beneath.add(beneathWalls); const put = (m) => { const c = m.clone(); c.visible = true; c.traverse((k) => k.layers.set(0)); /* still things are drawn joined together, on a layer the camera skips */ if (!m.isMesh) { c.scale.setScalar(1); if (!m.userData.id) { c.userData.door = true; for (const k of c.children) k.visible = true; } } const to = m.isMesh ? [c] : c.children; (m.isMesh ? [m] : m.children).forEach((k, i) => { const w = k.userData.side && plainWalls(k.userData.side).find((q) => q[0] === k); if (w) to[i].material = w[2]; }); /* these fade along with the real ones */ return c; };
    for (const m of groups.base.children) if (m.userData.x > SPLIT) beneath.add(put(m)); for (const m of groups.full.children) if (m.userData.x > SPLIT) beneathWalls.add(put(m));
    for (const s of swing) if (s.x > SPLIT) beneath.add(put(s.o)); for (const [id, t] of things) if (items[id] && items[id].x > SPLIT && shown(items[id]) && !veil.has(id)) beneath.add(put(t.obj));
  }
  /* Where the lower floor stands, measured from its real place under the main one: x over to the side, y up, w how high its walls are */
  const restOf = (f) => (f === 'top' ? { x: 0, y: apt.down, w: 1 } : { x: f === 'both' ? apt.drop : 0, y: 0, w: high ? 1 : LOW / TOP });
  function lay(p) { beneath.position.set(p.x + (pref.floor === 'bottom' ? apt.drop : 0) - apt.drop, p.y, 0); beneathWalls.scale.y = p.w; for (const c of beneath.children) if (c.userData.door) c.scale.y = p.w < 0.95 ? 0.55 : 1; }
  function landed() { if (!sliding) return; sliding = null; tweens.delete('floor'); lie.k = +(pref.floor === 'bottom'); beneath.visible = false; }
  const stands = (x) => here(x) && !(sliding && x > SPLIT); // while it slides, its stand-in is what you see
  function floorNow() { // only the floor you are on can be worked on
    if (SPLIT == null) return; for (const g of Object.values(groups)) for (const m of g.children) m.visible = stands(m.userData.x); for (const s of swing) s.o.visible = stands(s.x);
    for (const [id, t] of things) if (items[id]) { const on = shown(items[id]) && !veil.has(id) && stands(items[id].x); if (on !== t.on) { tweens.delete(t); t.on = on; t.obj.visible = on; t.obj.scale.setScalar(1); } }
    floorBtn(); stack(); redrawShadow(); invalidate();
  }
  /* The picture as it is now, fading off the top of the new one: what goes away leaves without a cut. up: it lifts off toward you */
  function fadeOld(up) {
    draw(); const c = document.createElement('canvas'); c.className = 'h3-snap'; c.setAttribute('aria-hidden', 'true'); c.width = canvas.width; c.height = canvas.height; c.getContext('2d').drawImage(canvas, 0, 0); stage.querySelector('.h3-snap')?.remove(); canvas.after(c);
    const move = up && !still.matches; c.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: move ? 'scale(1.12)' : 'none' }], { duration: move ? 420 : 260, easing: EASE }).onfinish = () => c.remove();
  }
  function setFloor(f) { // top, bottom or both. The house stays where it is on screen: the lower floor slides out from under it, or back
    if (SPLIT == null) return; if (pref.mode === 'walk') { if (f === 'both') { pref.floor = f; markRoom(null); setMode('over'); } else if (inFloor() !== f) goRoom(f === 'bottom' ? 'rec' : 'living'); return; } if (pref.floor === f) return;
    lookOut(true); if (sel || group.size) select(null); const was = pref.floor, a = sliding ? { ...sliding } : restOf(was), k0 = lie.k, over = (f === 'bottom') - (was === 'bottom'); if (was === 'bottom' || f === 'bottom') fadeOld(f === 'bottom');
    pref.floor = f; savePref(); tweens.delete('cam'); if (room && (f === 'both' || !here(room.r[0]))) { markRoom(null); verBar(); chip(); }
    cam.position.x += over * apt.drop; ctl.target.x += over * apt.drop; ctl.update(); lie.x = f === 'bottom' ? apt.drop : 0;
    if (still.matches) { landed(); lie.k = +(f === 'bottom'); floorNow(); } else {
      const b = restOf(f), S = (u) => { u = clamp(u, 0, 1); return u * u * (3 - 2 * u); }; sliding = { ...a }; fillStack(); beneath.visible = true; lay(a); floorNow();
      tween('floor', 720, (e) => { // out from under: over first, then up. Back under: down first
        const u = 1 - Math.cbrt(1 - e), near = a.x === b.x || a.y === b.y, x = near ? S(u) : f === 'top' ? S((u - 0.3) / 0.7) : S(u / 0.75), y = near ? S(u) : f === 'top' ? S(u / 0.55) : S((u - 0.4) / 0.6);
        sliding.x = a.x + (b.x - a.x) * x; sliding.y = a.y + (b.y - a.y) * y; sliding.w = a.w + (b.w - a.w) * y; lie.k = k0 + ((f === 'bottom') - k0) * S(u); lay(sliding); if (!phone) redrawShadow();
      }, () => { landed(); floorNow(); if (f !== 'top') tween('names', 220, (k) => { lowNames = k; }); else { fillStack(); beneath.visible = true; lay(restOf('top')); } });
      lowNames = 0;
    }
    if (f === 'both' || was === 'both') fly(overview(pref.mode, room), 720);
  }
  let lowNames = 1; // the lower floor's room names come in once it has arrived
  const inFloor = () => (pref.mode === 'walk' ? (cam.position.x > SPLIT ? 'bottom' : 'top') : pref.floor), floorBtn = () => { const n = $('.h3-floors'); if (!n || n.dataset.now === inFloor()) return; n.dataset.now = inFloor(); [...n.querySelectorAll('button')].forEach((b, i) => { const on = b.dataset.floor === inFloor(); b.classList.toggle('on', on); b.setAttribute('aria-checked', on); if (on) n.style.setProperty('--i', i); }); };
  const otherFloor = (id) => { const o = items[id]; return SPLIT != null && o && !o.b && !o.dr && !o.di && o.s !== 'tarp' && !tied(id) && !LOCKED.has(id) ? `Move ${o.x > SPLIT ? 'upstairs' : 'downstairs'}` : ''; };
  function toFloor(id) { const x0 = items[id].x, x = x0 + (x0 > SPLIT ? -apt.drop : apt.drop); change(id, { x }, true); const o = items[id]; if (o.x > SPLIT === x0 > SPLIT) return; const to = o.x > SPLIT; if (!here(o.x)) setFloor(to ? 'bottom' : 'top'); select(id); inSight(o); api.toast(`${o.n} is ${to ? 'downstairs' : 'upstairs'} now`, api.undo); }
  function markRoom(r) { room = r; root.querySelectorAll('[data-room]').forEach((b) => b.classList.toggle('on', b.dataset.room === (room?.id || 'all'))); labels.visible = pref.mode !== 'walk' && !room; }
  /* The room buttons (and the versions above them) follow the view: the room in the middle of the picture, or All from far away. */
  let strayT = 0, strayed = false; // strayed: moved by hand since the last room button
  function stray() {
    strayT = 0; if (!ready || into || tweens.has('cam') || drag || carry) return; const walk = pref.mode === 'walk', c = cam.position; if (!walk && !strayed) return; let { x, z } = walk ? c : ctl.target; if (!walk) { const v = ctl.target.clone().sub(c); if (v.y < -0.01) { const k = -c.y / v.y; if (k < 80) { x = c.x + v.x * k; z = c.z + v.z * k; } } }
    let r = null; if (walk || c.distanceTo(ctl.target) < home() * (room ? 0.66 : 0.6)) { const l = ROOMS.filter((q) => q.id !== 'hall' && here(q.r[0])).map((q) => q.r), n = nearest(l, x, z), off = Math.hypot(Math.max(n[0] - x, 0, x - n[2]), Math.max(n[1] - z, 0, z - n[3])); r = here(x) ? roomAt(x, z, -0.2) : null; if (!r || r.id === 'hall') { const [p, s, q, t] = room?.r || [9, 9, 9, 9]; r = off < 2.5 ? (x > p - 0.3 && x < q + 0.3 && z > s - 0.3 && z < t + 0.3 ? room : ROOMS.find((g) => g.r === n)) : walk ? room : null; } } // a little way in before it changes, so it doesn't flicker on a doorstep
    if (r?.as) r = ROOMS.find((q) => q.id === r.as); if (r === room) return; markRoom(r); verBar(); chip(); invalidate();
  }
  function goRoom(id) {
    lookOut(true);
    const r = ROOMS.find((q) => q.id === id), off = !r || (pref.mode !== 'walk' && room === r && !strayed); strayed = false; if (r && pref.mode !== 'walk' && !here(r.r[0])) setFloor(r.r[0] > SPLIT ? 'bottom' : 'top'); markRoom(off ? null : r);
    if (!r && pref.mode === 'walk') setMode('over'); if (pref.mode === 'walk') fly(spot(r), 750); else fly(overview(room ? pref.mode : 'top', room)); verBar(); chip(); invalidate(); // All: straight from above, like a floor plan
  }
  /* The little person: dragged onto the floor, Walk starts right there. The ring shows where, the arrow which way you will look. */
  const roomAt = (x, z, g = 0) => ROOMS.find((q) => (q.span ? q.parts : [q.r]).some((r) => x > r[0] - g && x < r[2] + g && z > r[1] - g && z < r[3] + g));
  const tallAt = (x, z) => Object.values(items).some((o) => { if (!shown(o) || ['lights', 'tarp', 'ceillight', 'pendant', 'watertube', 'rippler', 'umbrella'].includes(o.s) || (yOf(o) + hOf(o)) * INCH < 1.45 || yOf(o) * INCH > 1.75) return false; const a = (o.r * Math.PI) / 180, dx = x - o.x, dz = z - o.z; return Math.abs(dx * Math.cos(a) - dz * Math.sin(a)) < (o.w * INCH) / 2 + 0.12 && Math.abs(dx * Math.sin(a) + dz * Math.cos(a)) < (o.d * INCH) / 2 + 0.12; });
  function standAt(x, z) { // the nearest open floor to there, looking the longest way
    if (!roomAt(x, z, 0.35)) return null; let at = null; for (const good of [(a, b) => !tallAt(a, b), () => true]) { for (let d = 0; d < 0.85 && !at; d += 0.12) for (let i = 0; i < (d ? 16 : 1) && !at; i++) { const a = x + Math.cos((i * Math.PI) / 8) * d, b = z + Math.sin((i * Math.PI) / 8) * d; if (roomAt(a, b) && !blocked(a, b) && good(a, b)) at = [a, b]; } if (at) break; } if (!at) return null;
    let far = -1, yaw = 0; for (let i = 0; i < 24; i++) { const a = (i * Math.PI) / 12, sx = -Math.sin(a), sz = -Math.cos(a); let d = 0.3; for (; d < 7 && !blocked(at[0] + sx * d, at[1] + sz * d) && !tallAt(at[0] + sx * d, at[1] + sz * d); d += 0.3); if (d > far + 0.2) { far = d; yaw = a; } }
    return { p: new THREE.Vector3(at[0], baseY(at[1], at[0]) + EYE, at[1]), yaw, pitch: -0.12 };
  }
  { const peg = $('.h3-peg'), man = peg.querySelector('b'); let from = null, spotNow = null, ring = null, moved = false;
    const mark = (s) => { if (!ring) { if (!s) return; const m = new THREE.MeshBasicMaterial({ color: '#0a84ff', transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }); ring = new THREE.Group(); const a = new THREE.Shape([[-0.17, -0.42], [0.17, -0.42], [0, -0.68]].map(([x, y]) => new THREE.Vector2(x, -y))); for (const g of [new THREE.RingGeometry(0.27, 0.34, 40), new THREE.CircleGeometry(0.1, 24), new THREE.ShapeGeometry(a)]) { const o = new THREE.Mesh(g.rotateX(-Math.PI / 2), m); o.renderOrder = 30; o.raycast = () => {}; ring.add(o); } scene.add(ring); } ring.visible = !!s; if (s) { ring.position.set(s.p.x, s.p.y - EYE + 0.03, s.p.z); ring.rotation.y = s.yaw; } invalidate(); };
    const over = (e) => { const y = e.clientY - (e.pointerType === 'mouse' ? 0 : 46), b = canvas.getBoundingClientRect(); man.style.transform = `translate(${e.clientX - from.x}px, ${y - 20 - from.y}px) scale(1.25)`; if (e.clientX < b.left || e.clientX > b.right || y < b.top || y > b.bottom) return null; aim({ clientX: e.clientX, clientY: y }); let p = onPlane(YARD); if (!p || p.z > BACK - 0.5) p = onPlane(0); return p && here(p.x) && ray.ray.direction.y < -0.02 ? standAt(p.x, p.z) : null; };
    const end = () => { from = null; mark(null); peg.classList.remove('held'); document.body.classList.remove('h3-carry'); man.style.transform = ''; removeEventListener('keydown', esc1, true); }, esc1 = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); end(); } };
    peg.addEventListener('pointerdown', (e) => { if (e.button) return; const b = peg.getBoundingClientRect(); from = { x: b.left + b.width / 2, y: b.top + b.height / 2, px: e.clientX, py: e.clientY }; moved = false; spotNow = null; peg.setPointerCapture(e.pointerId); });
    peg.addEventListener('pointermove', (e) => { if (!from) return; if (!moved && Math.hypot(e.clientX - from.px, e.clientY - from.py) < 6) return; if (!moved) { moved = true; peg.classList.add('held'); document.body.classList.add('h3-carry'); addEventListener('keydown', esc1, true); tweens.delete('cam'); } spotNow = over(e); peg.classList.toggle('no', !spotNow); mark(spotNow); });
    peg.addEventListener('pointerup', () => { if (!from) return; const s = moved && spotNow, miss = moved && !spotNow; end(); if (s) setMode('walk', false, s); else if (miss) api.toast('Drop the person on the floor inside or in the backyard'); });
    peg.addEventListener('pointercancel', () => { if (from) end(); });
    peg.addEventListener('click', () => { if (moved) { moved = false; return; } if (pref.mode !== 'walk') setMode('walk'); else api.toast('Drag the person onto any floor you can see'); });
  }
  let hintT = 0;
  function hint() { const h = $('.h3-hint'); h.textContent = ruler ? (phone ? 'Drag between two points · a second finger turns the view' : 'Drag between two points to measure · Shift for any angle · Esc when done') : pref.hand ? (pref.mode === 'walk' ? 'Drag to look around' : 'Drag to slide the view · V to go back to selecting') : pref.mode === 'walk' ? (phone ? 'Drag to look · two fingers to slide · tap the floor to walk there' : 'Hold Shift and move the mouse to look, or drag · W A S D or click the floor to walk') : VIEW || pref.mode === 'over' ? (phone ? 'Drag to turn · pinch to zoom' : 'Drag to turn · Shift-drag to slide · scroll to zoom') : phone ? 'Drag to turn · two fingers to slide or zoom · tap an object to edit' : 'Drag to turn · Shift-drag to slide · drag furniture to move · Alt-drag to copy · Shift-click to pick several · Shift while dragging ignores walls and snapping'; h.classList.add('on'); clearTimeout(hintT); hintT = setTimeout(() => h.classList.remove('on'), 4200); }

  /* ---------- Sizes and ruler: lines drawn over the picture, so they stay thin and sharp at any zoom ---------- */
  const DOORS = apt?.doorSizes || [['z', 1.0, 0.02, 0.88], ['x', BACK, 2.45, 3.19], ['x', -0.19, 1.28, 2.03], ['x', 7.56, 1.14, 2.05, 'opening '], ['z', 2.1, 7.73, 8.34], ['x', 9.57, 1.16, 1.93], ['z', 3.46, 11.11, 12.1, 'closet '], ['z', 0.26, -3.815, -2.9, 'closet ~']];
  const ftHalf = (m) => { const t = Math.round((m / INCH) * 2) / 2, f = Math.floor(t / 12), i = t - f * 12, n = Math.floor(i); return `${f ? f + '′ ' : ''}${n || i === n ? n : ''}${i === n ? '' : '½'}″`; };
  const ruled = (m) => { const t = Math.round((m / INCH) * 2) / 2; return ftHalf(m) + (t < 12 ? '' : ` · ${Math.floor(t)}${t % 1 ? '½' : ''}″`); }; // the ruler also says it all in inches: 2′ 3″ · 27″
  const V = (x, y, z) => new THREE.Vector3(x, y, z), marksEl = $('.h3-marks'), drawn = new Map(), svgG = (to, cls = '', inner = '') => { const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); if (cls) g.setAttribute('class', cls); g.innerHTML = inner; to?.append(g); return g; };
  const lineLayer = svgG(marksEl), tagLayer = svgG(marksEl); // every number sits above every line
  let ruler = false, rule = null, rules = [], ruleN = 0, dead = null;
  /* Square feet: of one room, and of all of it (what sqft.js should say) */
  const SQFT = (r) => (r[2] - r[0]) * (r[3] - r[1]) * 10.7639, own = (q) => apt || q.id !== 'hall'; // 14 Harrison's hallway is the building's
  const airy = (q) => isOut(q) || !!q.air; // a deck at the apartment's own level is outside too
  const areaNow = () => { const all = (l) => { const c = (a, b) => [...new Set(l.flatMap((r) => [r[a], r[b]]))].sort((p, q) => p - q), xs = c(0, 2), zs = c(1, 3); let s = 0; for (let i = 1; i < xs.length; i++) for (let j = 1; j < zs.length; j++) { const x = (xs[i] + xs[i - 1]) / 2, z = (zs[j] + zs[j - 1]) / 2; if (l.some((r) => x > r[0] && x < r[2] && z > r[1] && z < r[3])) s += SQFT([xs[i - 1], zs[j - 1], xs[i], zs[j]]); } return Math.round(s); }; return { in: all([...ROOMS.filter((q) => !airy(q) && own(q)).flatMap((q) => q.parts || [q.r]), ...(apt ? HALLS : [...HALLS.slice(1), CLOSET])]), out: all(ROOMS.filter(airy).map((q) => q.r)) }; };
  /* Where the living room ends and the kitchen starts: the kitchen end of the dining table, wherever it stands. To a whole inch, so the two parts add up to the whole. */
  const diningEnd = (q) => { const [, z0, , z1] = q.r, l = Object.values(items).filter((o) => /^(table|round)$/.test(o.s) && /dining/i.test(o.n || '') && inRoom(q, o.x, o.z)), z = l.length ? Math.max(...l.flatMap((o) => corners(o, 0).map((p) => p[1]))) : ROOMS.find((r) => r.id === 'kitchen').r[1]; return clamp(z0 + Math.round((z - z0) / INCH) * INCH, z0 + 0.3, z1 - 0.3); };
  function sizeLines() { // [key, from, to, text, kind]
    const list = [], walk = pref.mode === 'walk', main = ROOMS.filter((q) => !q.nolab && here(q.r[0])), one = room && (room.id === 'kitchen' ? main.find((q) => q.id === 'living') : room);
    const line = (k, a, b, pre = '', kind = 'room') => list.push([k, a, b, pre + ft(a.distanceTo(b) / INCH), kind]);
    for (const q of walk ? main.filter((m) => inRoom(m, cam.position.x, cam.position.z)) : one && !main.includes(one) ? [...main, one] : main) { // every room, whichever one is picked
      const [x0, z0, x1, z1] = q.parts?.[0] || q.r, y = (q.id === 'yard' ? YARD : 0) + 0.02, about = q.est ? '~' : '', zw = q.id === 'back' ? -0.75 : z0 + 0.45;
      const tv = !apt && q.id === 'living', xw = tv ? x0 + 0.1 : x1 - 0.35, cut = tv && diningEnd(q); // living room + kitchen: the whole along the TV wall, its two parts along the sink wall
      line(q.id + 'z', V(xw, y, z0), V(xw, y, z1), about); if (cut) { const xs = x1 - 0.1; line('livpart', V(xs, y, z0), V(xs, y, cut), 'living room '); line('kitpart', V(xs, y, cut), V(xs, y, z1), 'kitchen '); } line(q.id + 'x', V(x0, y, zw), V(x1, y, zw), about); if (q.span) line(q.id + 'w', V(q.span[0], y, q.parts[1][3] - 0.3), V(x1, y, q.parts[1][3] - 0.3), about); if (own(q)) list.push([q.id + 'a', q, y, `${about || (apt?.about ? '~' : '')}${Math.round((q.parts || [q.r]).reduce((n, r) => n + SQFT(r), 0))} sq ft`, 'area']);
      if (walk && q.id !== 'yard') { const z = q.look[1] < q.at[1] ? z0 + 0.06 : z1 - 0.06; line(q.id + 'y', V(x1 - 0.06, 0, z), V(x1 - 0.06, q.id === 'back' ? 2.73 : q.id === 'bath' ? 2.83 : TOP, z), about); }
      if (walk || one) DOORS.forEach(([dir, c, a, b, pre = 'door '], i) => { const x = dir === 'x' ? (a + b) / 2 : c, z = dir === 'x' ? c : (a + b) / 2; if (x > (q.span || [x0])[0] - 0.25 && x < x1 + 0.25 && z > z0 - 0.25 && z < z1 + 0.25 && !list.some((l) => l[0] === 'door' + i)) line('door' + i, dir === 'x' ? V(a, 0.03, c) : V(c, 0.03, a), dir === 'x' ? V(b, 0.03, c) : V(c, 0.03, b), pre, 'door'); });
    }
    const o = sel && !burns?.on(sel) && (glides.get(scr()) || items[scr()]), size = (v) => `${rnd(v, 1)}″`;
    if (o) {
      const [A, B, C] = [[-1, -1], [1, -1], [1, 1]].map(([i, j]) => { const a = (o.r * Math.PI) / 180, x = (i * o.w * INCH) / 2, z = (j * o.d * INCH) / 2; return V(o.x + x * Math.cos(a) + z * Math.sin(a), baseOf(o) + o.y * INCH, o.z - x * Math.sin(a) + z * Math.cos(a)); });
      list.push(['objw', A, B, size(o.w), 'obj'], ['objd', B, C, size(o.d), 'obj']); if (o.h > 1) list.push(['objh', A, A.clone().setY(A.y + o.h * INCH), size(tallOf(o)), 'obj']);
    }
    return list;
  }
  /* While something moves: how much room is left on each side, up to the nearest wall or object at its height. */
  let gapT = 0; const moving = () => (drag && pd.moved) || carry?.over || (grip?.on && (grip.sx || grip.sz)) || (scrub?.on && 'xzwd'.includes(scrub.k)) || performance.now() < gapT;
  function gapLines() {
    const id = carry?.id || drag?.id || sel, many = group.size > 1, o = many ? bigBox() : glides.get(id) || items[id]; if (!o || o.dr) return [];
    const rect = (q) => { const l = corners(q, 0), x = l.map((p) => p[0]), z = l.map((p) => p[1]); return { x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z), l }; }, me = rect(o), y0 = baseOf(o) + yOf(o) * INCH, y1 = y0 + hOf(o) * INCH, square = o.r % 90 === 0, all = [...solids], list = [];
    for (const [k, p] of Object.entries(items)) { if (k === id || group.has(k) || !shown(p) || p.dr || OVER(p) || p.h <= 2 || Math.abs(p.x - o.x) > 9 || Math.abs(p.z - o.z) > 9 || (!many && on(p, o))) continue; const y = baseOf(p) + yOf(p) * INCH; all.push({ ...rect(p), y0: y, y1: y + hOf(p) * INCH }); }
    for (const [key, u, v, way] of [['gapl', 'x', 'z', -1], ['gapr', 'x', 'z', 1], ['gapb', 'z', 'x', -1], ['gapf', 'z', 'x', 1]]) {
      const edge = me[u + (way > 0 ? 1 : 0)], i = u === 'x' ? 0 : 1, tip = me.l.find((p) => p[i] === edge), lo = square ? me[v + 0] + 0.02 : tip[1 - i] - 0.01, hi = square ? me[v + 1] - 0.02 : tip[1 - i] + 0.01; let best = 7, at = 0;
      for (const s of all) { if (s.y1 < y0 + 0.03 || s.y0 > y1 - 0.03) continue; const g = way > 0 ? s[u + 0] - edge : edge - s[u + 1], a = Math.max(lo, s[v + 0]), b = Math.min(hi, s[v + 1]); if (b > a && g > -0.02 && g < best) { best = g; at = (a + b) / 2; } }
      if (best > 0.012 && best < 7) { const p = (e) => (u === 'x' ? V(e, y0 + 0.02, at) : V(at, y0 + 0.02, e)); list.push([key, p(edge), p(edge + way * best), ftHalf(best), 'gap']); }
    }
    return list;
  }
  function clip2(x0, y0, x1, y1, w, h) { // the part of a line inside the picture, so its label is never off screen
    let a = 0, b = 1; const dx = x1 - x0, dy = y1 - y0;
    for (const [p, q] of [[-dx, x0], [dx, w - x0], [-dy, y0], [dy, h - y0]]) { if (Math.abs(p) < 1e-6) { if (q < 0) return null; } else if (p < 0) a = Math.max(a, q / p); else b = Math.min(b, q / p); }
    return a < b ? [x0 + dx * a, y0 + dy * a, x0 + dx * b, y0 + dy * b] : null;
  }
  const va = V(0, 0, 0), vb = V(0, 0, 0), px = (v) => [((v.x + 1) / 2) * lastW, ((1 - v.y) / 2) * lastH];
  let homeKey = '', homeD = 1; const home = () => { const key = pref.mode + pref.floor + lastW + 'x' + lastH; if (key !== homeKey) { const o = overview(pref.mode, null); homeKey = key; homeD = o.p.distanceTo(o.t); } return homeD; };
  function fadeNames() { // room names are for finding your way from afar; zoomed in they would cover the furniture
    placeBolts(); if (!labels.visible) return; home();
    const a = clamp((cam.position.distanceTo(ctl.target) / homeD - 0.6) / 0.18, 0, 1); for (const l of labels.children) { l.material.opacity = SPLIT != null && l.position.x > SPLIT ? a * lowNames : a; l.visible = l.material.opacity > 0.01 && !(apt && whole) && here(l.position.x); }
  }
  /* Each room's square feet: as near the middle of its floor as there is room beside the sizes and the names. It stays put while that spot is free. */
  const openBand = () => { const [t0, b0] = small.matches ? resting(dockH || undefined) : [46, 46]; return [t0 + (flat.matches ? 10 : 24), lastH - b0 - 14]; }; // clear of the buttons
  const areaAt = new Map(), SPOTS = [0.5, 0.35, 0.65, 0.22, 0.78, 0.1, 0.9].flatMap((u, i, l) => l.map((v) => [u, v])).sort((a, b) => Math.hypot(a[0] - 0.5, a[1] - 0.5) - Math.hypot(b[0] - 0.5, b[1] - 0.5));
  function placeAreas(list, seen, pills, lines) {
    const [top, low] = openBand();
    const put = (x, y, z) => { va.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); return va.z > -0.08 ? null : px(va.applyMatrix4(cam.projectionMatrix)); };
    if (labels.visible) { const e = cam.matrixWorld.elements; for (const l of labels.children) if (l.visible) { const p = l.position, c = put(p.x, p.y, p.z), s = c && put(p.x + e[0] * 1.15, p.y + e[1] * 1.15, p.z + e[2] * 1.15); if (s) { const h = Math.hypot(s[0] - c[0], s[1] - c[1]); pills.push([c[0], c[1], h, h * 0.16, true]); } } }
    for (const [key, q, y, text] of list) {
      const half = (text.length * 6.6 + 14) / 2, [x0, z0, x1, z1] = q.r, spot = (i) => put(x0 + (x1 - x0) * SPOTS[i][0], y, z0 + (z1 - z0) * SPOTS[i][1]), free = (p, all = true) => p && p[0] > half + 4 && p[0] < lastW - half - 4 && p[1] > top && p[1] < low && !pills.some((o) => (all || !o[4]) && Math.abs(o[0] - p[0]) < o[2] + half + 2 && Math.abs(o[1] - p[1]) < o[3] + 12);
      const clear = (p) => free(p) && !lines.some((q) => q.key !== key && crosses(q, p[0], p[1], half + 3, 13)); let i = areaAt.get(key) ?? 0, p = spot(i); if (!clear(p)) { const l = SPOTS.map((_, k) => spot(k)); i = l.findIndex((o) => clear(o)); if (i < 0 && free(p)) i = areaAt.get(key) ?? 0; if (i < 0) i = l.findIndex((o) => free(o)); if (i < 0 && free(p, false)) i = areaAt.get(key) ?? 0; if (i < 0) i = l.findIndex((o) => free(o, false)); /* crowded: over a name rather than not at all */ if (i < 0) continue; p = spot(i); areaAt.set(key, i); }
      const c = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => put(x, y, z)); if (c.every(Boolean) && pref.mode !== 'walk') { const w = Math.max(...c.map((v) => v[0])) - Math.min(...c.map((v) => v[0])), h = Math.max(...c.map((v) => v[1])) - Math.min(...c.map((v) => v[1])); if (Math.max(w, h) < 44) continue; } // too small on the screen to tell whose number it is
      seen.add(key); pills.push([p[0], p[1], half, 10]); let g = drawn.get(key);
      if (!g) { g = svgG(tagLayer, 'h3-m area', '<g><rect rx="10" height="20" y="-10"/><text y="4.2" text-anchor="middle"></text></g>'); g.dataset.key = key; drawn.set(key, g); }
      const t = g.firstChild; if (t.lastChild.textContent !== text) { t.lastChild.textContent = text; t.firstChild.setAttribute('width', half * 2); t.firstChild.setAttribute('x', -half); } t.setAttribute('transform', `translate(${p[0].toFixed(1)} ${p[1].toFixed(1)})`);
    }
  }
  const crosses = (q, x, y, hw, hh) => !!clip2(q.x0 - x + hw, q.y0 - y + hh, q.x1 - x + hw, q.y1 - y + hh, hw * 2, hh * 2); // does a line run under a label there?
  /* Where a number goes: along its own line (a door warning: around its door), where it hides the least of the other numbers, line ends and lines. It stays put until somewhere else is clearly better, then slides there. */
  const ALONG = [0, 0.1, -0.1, 0.2, -0.2, 0.3, -0.3].map((u) => [u, 0, 0]), AROUND = [0, 26, -26, 52, -52, 78, -78, 104, -104, 130, -130, 160, -160, 200, -200].flatMap((y) => [0, 90, -90, 180, -180].map((x) => [0, x, y]));
  function clearSpot(q, pills, lines) {
    const { c, g, half, at } = q, now = performance.now(), k = 1 - Math.exp(-Math.min(200, now - (g.t || now)) / 70), [top, bottom] = openBand(), pos = (o) => { const u = clamp(at + o[0], 0.1, 0.9); return [clamp(c[0] + (c[2] - c[0]) * u + o[1], half + 4, lastW - half - 4), clamp(c[1] + (c[3] - c[1]) * u + o[2], 14, lastH - 14)]; };
    const cost = (o) => {
      const [x, y] = pos(o); let n = Math.abs(o[0]) * 12 + Math.hypot(o[1], o[2]) / 12 + (q.kind === 'warn' && (y < top || y > bottom) ? 60 : 0);
      for (const p of pills) if (Math.abs(p[0] - x) < p[2] + half + 2 && Math.abs(p[1] - y) < p[3] + 12) n += p[4] ? 10 : 80;
      for (const l of lines) { for (const [ex, ey] of [[l.x0, l.y0], [l.x1, l.y1]]) if (Math.abs(ex - x) < half + 5 && Math.abs(ey - y) < 16) n += l === q ? 6 : 14; if (l !== q && crosses(l, x, y, half + 1, 11)) n += 5; }
      return n;
    };
    const spots = q.kind === 'warn' ? AROUND : ALONG; let best = spots[0], low = Infinity; for (const o of spots) { const n = cost(o); if (n < low - 1e-6) { low = n; best = o; } }
    if (!g.spot || cost(g.spot) > low + 6) g.spot = best;
    pills.push([...pos(g.spot), half, 11]); g.now ||= [...g.spot]; g.t = now; let off = 0; g.spot.forEach((v, i) => { const d = v - g.now[i]; if (Math.abs(d) < (i ? 0.5 : 0.004)) g.now[i] = v; else { g.now[i] += d * k; off = 1; } }); if (off) invalidate();
    return pos(g.now);
  }
  function drawMarks() {
    const list = into || (apt && whole) /* its walls are in front of them */ ? [] : pref.dims ? sizeLines() : grip ? sizeLines().filter((l) => l[4] === 'obj') : [], go = moving(), mid = sel && items[sel] && onScreen(items[sel].x, baseOf(items[sel]) + yOf(items[sel]) * INCH, items[sel].z); if (go) list.splice(0, list.length, ...list.filter((l) => l[4] === 'obj' && !drag), ...gapLines()); for (const m of rule?.b ? [...rules, rule] : rules) list.push(['rule' + m.id, m.a, m.b, ruled(m.a.distanceTo(m.b)), 'rule']);
    for (const t of tight) { if (pref.hush[t.s.n] === t.id) continue; const y = (t.s.o.position.z < BACK - 0.1 ? YARD : 0) + 0.04, [x, z] = leafAt(t.s, t.deg, t.s.w, 0); list.push(['tight' + t.s.n, V(t.s.o.position.x, y, t.s.o.position.z), V(x, y, z), `${t.s.n} hits ${items[t.id]?.n || ''}  ✕`, 'warn']); }
    const seen = new Set(), near = -0.08, taken = [], pills = [], lines = [];
    for (const [key, a, b, text, kind] of list) {
      if (kind === 'area') continue;
      va.copy(a).applyMatrix4(cam.matrixWorldInverse); vb.copy(b).applyMatrix4(cam.matrixWorldInverse);
      if (va.z > near && vb.z > near) continue;
      if (va.z > near) va.lerp(vb, (va.z - near) / (va.z - vb.z)); else if (vb.z > near) vb.lerp(va, (vb.z - near) / (vb.z - va.z));
      const [x0, y0] = px(va.applyMatrix4(cam.projectionMatrix)), [x1, y1] = px(vb.applyMatrix4(cam.projectionMatrix)), c = clip2(x0, y0, x1, y1, lastW, lastH);
      if (!c || (kind !== 'rule' && kind !== 'warn' && kind !== 'gap' && Math.hypot(c[2] - c[0], c[3] - c[1]) < (kind === 'room' && !room && pref.mode !== 'walk' ? 64 : 24))) continue;
      seen.add(key); let g = drawn.get(key);
      if (!g) { g = svgG(null, 'h3-m ' + kind, '<path class="o"/><path class="l"/><circle r="3.5"/><circle r="3.5"/>'); g.tag = svgG(null, 'h3-m ' + kind, '<g><rect rx="10" height="22" y="-11"/><text y="4.5" text-anchor="middle"></text></g>'); g.dataset.key = g.tag.dataset.key = key; for (const [to, e] of [[lineLayer, g], [tagLayer, g.tag]]) kind === 'gap' ? to.prepend(e) : to.append(e); drawn.set(key, g); }
      const [o, l, c0, c1] = g.children, t = g.tag.firstChild, path = `M${x0.toFixed(1)} ${y0.toFixed(1)}L${x1.toFixed(1)} ${y1.toFixed(1)}`; o.setAttribute('d', path); l.setAttribute('d', path);
      c0.setAttribute('cx', x0); c0.setAttribute('cy', y0); c1.setAttribute('cx', x1); c1.setAttribute('cy', y1);
      if (t.lastChild.textContent !== text) { t.lastChild.textContent = text; const w = Math.ceil(t.lastChild.getComputedTextLength() || text.length * 7.4) + 16; t.firstChild.setAttribute('width', w); t.firstChild.setAttribute('x', -w / 2); }
      const live = rule && key === 'rule' + rule.id; // while dragging, the number sits above the pointer so a finger doesn't cover it
      const row = { key, kind, c, g, t, x0, y0, x1, y1 }; lines.push(row); const at = key === 'kitpart' && room ? 0.28 : 0.5; /* the kitchen's number stays off the outlets by the sink */ let tx = c[0] + (c[2] - c[0]) * at, ty = c[1] + (c[3] - c[1]) * at - (live ? 28 : 0); const half = +t.firstChild.getAttribute('width') / 2; row.half = half; row.at = at; if (!live && kind !== 'obj' && kind !== 'gap') { row.free = true; continue; } // placed below, once every line is known
      if (kind === 'obj' && mid) { const dx = tx - mid[0], dy = ty - mid[1], l = Math.hypot(dx, dy) || 1, by = gripOut + 12 + (Math.abs(dx) / l) * half + (Math.abs(dy) / l) * 11; tx += (dx / l) * by; ty += (dy / l) * by; } // outside the box and its handles
      else if (kind === 'gap' && Math.hypot(c[2] - c[0], c[3] - c[1]) < half * 2 + 8) { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1; tx = x1 + (dx / l) * (half + 8); ty = y1 + (dy / l) * 18; } // too tight for its number: put it just past the end
      if (kind === 'gap') for (let i = 0; i < 4 && taken.some((q) => Math.abs(q[0] - tx) < q[2] + half + 2 && Math.abs(q[1] - ty) < 24); i++) ty += 25; /* never on top of the size you are changing */ if (kind === 'obj' || kind === 'gap') taken.push([tx, ty, half]);
      tx = clamp(tx, half + 4, lastW - half - 4); ty = clamp(ty, 14, lastH - 14); pills.push([tx, ty, half, 11]); t.setAttribute('transform', `translate(${tx.toFixed(1)} ${ty.toFixed(1)})`);
    }
    const put = (q) => { const [x, y] = clearSpot(q, pills, lines); q.t.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`); };
    for (const q of lines) if (q.free && q.kind !== 'warn') put(q);
    placeAreas(list.filter((l) => l[4] === 'area'), seen, pills, lines);
    for (const q of lines) if (q.free && q.kind === 'warn') put(q);
    for (const [k, g] of drawn) if (!seen.has(k)) { drawn.delete(k); for (const e of [g, g.tag]) if (e) e.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, easing: EASE }).onfinish = () => e.remove(); }
  }
  marksEl.addEventListener('click', (e) => { // a door warning goes away when you click it, on this device, until that thing is moved clear of the door
    const k = e.target.closest('.h3-m.warn')?.dataset.key, t = k && tight.find((q) => 'tight' + q.s.n === k); if (!t) return; pref.hush[t.s.n] = t.id; savePref(); invalidate();
    api.toast('Warning hidden', () => { delete pref.hush[t.s.n]; savePref(); invalidate(); });
  });
  /* Ruler: from the point you press to the point you drag to. Ends click onto walls and furniture edges; lines roughly along a wall run straight along it (Shift: any angle). */
  const hitDoor = (e) => { aim(e); const h = ray.intersectObjects([...wallsNow(), ...swing.map((s) => s.o.children[0]).filter((m) => m.userData.side?.on)], false)[0]; return h && swing.find((s) => s.o.children[0] === h.object); };
  function clickDoor(s) { // ajar, open, closed, and round again
    const now = pref.doors[s.n]; if (s.rest === s.dir) { pref.doors[s.n] = now === 'open' ? 'shut' : 'open'; if (s.slide) delete pref.doors[swing[s.pair].n]; /* starts shut: just open and shut */ } else if (now === 'open') pref.doors[s.n] = 'shut'; else if (now === 'shut') delete pref.doors[s.n]; else pref.doors[s.n] = 'open'; savePref(); swingDoors();
    const t = pref.doors[s.n] === 'open' && tight.find((q) => q.s === s); if (t) api.toast(`${s.n} hits ${items[t.id].n}`);
  }
  function pick(e) { aim(e); return ray.intersectObjects([...groups.base.children, ...wallsNow(), ...(pref.mode === 'walk' ? groups.ceil.children : []), ...objects.children.filter((o) => o.visible)], true)[0]?.point.clone() || null; }
  function stick(p) {
    const boxes = [...solids]; for (const o of Object.values(items)) if (shown(o) && o.r % 90 === 0 && o.h > 1) { const t = o.r % 180 !== 0, hw = ((t ? o.d : o.w) * INCH) / 2, hd = ((t ? o.w : o.d) * INCH) / 2, y = baseOf(o) + yOf(o) * INCH; boxes.push({ x0: o.x - hw, x1: o.x + hw, z0: o.z - hd, z1: o.z + hd, y0: y, y1: y + hOf(o) * INCH }); }
    let bx = 0.09, bz = 0.09, { x, z } = p;
    for (const s of boxes) {
      if (s.y0 > p.y + 0.06 || s.y1 < p.y - 0.06) continue;
      if (p.z > s.z0 - 0.02 && p.z < s.z1 + 0.02) for (const v of [s.x0, s.x1]) if (Math.abs(v - p.x) < bx) { bx = Math.abs(v - p.x); x = v; }
      if (p.x > s.x0 - 0.02 && p.x < s.x1 + 0.02) for (const v of [s.z0, s.z1]) if (Math.abs(v - p.z) < bz) { bz = Math.abs(v - p.z); z = v; }
    }
    p.x = x; p.z = z; return p;
  }
  function ruleTo(e) {
    const a = rule.a, hit = pick(e), p = hit && (pref.mode === 'walk' || hit.y >= a.y - 0.03) ? hit : onPlane(a.y) || hit; if (!p || /* lower than the start: the spot under the pointer at the start's height, or the line would lean away from it */ p.distanceTo(cam.position) > 60) return;
    if (pref.mode !== 'walk') p.y = a.y; // looking down: measure level, whatever height the pointer lands on
    stick(p); const d = ['x', 'y', 'z'].map((k) => Math.abs(p[k] - a[k])), big = Math.max(...d); ['x', 'y', 'z'].forEach((k, i) => { if (d[i] < big * (e.shiftKey ? 0.001 : 0.36)) p[k] = a[k]; }); // within 20 degrees of a wall's direction it runs along it; Shift: any angle
    rule.b = p;
  }
  const held = () => { if (ready && panel.dataset.view === 'list') queueMicrotask(picked); return root.classList.toggle('editing', !!carry || !!into || !!sel || !!pane || group.size > 0 || ruler || rules.length > 0); }; // .editing tells sync.js not to reload while something is selected or measured
  function tools() {
    for (const [k, on] of [['select', !ruler && !pref.hand], ['hand', !ruler && pref.hand], ['ruler', ruler], ['dims', pref.dims], ['sun', pref.sun.on]]) root.querySelector(`[data-tool="${k}"]`).setAttribute('aria-pressed', !!on); lampButton();
    const c = $('.h3-clear'), on = rules.length > 0, hand = !ruler && pref.hand; c.classList.toggle('on', on); c.tabIndex = on ? 0 : -1; stage.classList.toggle('ruling', ruler); stage.classList.toggle('hand', hand); stage.classList.remove('over');
    ctl.mouseButtons.LEFT = hand ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE; ctl.touches.ONE = hand ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE; held(); invalidate();
  }
  /* ---------- Lights: on unless switched off, each on its own or all at once ---------- */
  let glowing = null; const lampIds = () => Object.keys(items).filter((id) => isLamp(items[id]) && items[id].s !== 'firepit') /* a fire has its own switch */, lampOn = (id) => !items[id].lo && !(pref.tarp && items[id].s === 'firepit' && baseOf(items[id]) === YARD); // no fire under a tarp
  function lampButton() { const b = root.querySelector('[data-tool="lamps"]'); if (!b) return; const l = lampIds(), on = l.some(lampOn); b.classList.toggle('none', !l.length); b.disabled = !l.length; b.setAttribute('aria-pressed', on); }
  function fadeBulb(id, was) { // the bulb eases between its two looks, along with its glow
    const m = things.get(id)?.obj.children[0]; if (!m?.isMesh || !was || was.attributes.color.count !== m.geometry.attributes.color.count) return; const end = m.geometry, a = was.attributes.color.array.slice(), b = end.attributes.color.array, g = end.clone(), v = g.attributes.color; m.geometry = g;
    tween('bulb' + id, 260, (k) => { for (let i = 0; i < b.length; i++) v.array[i] = a[i] + (b[i] - a[i]) * k; v.needsUpdate = true; }, () => { if (m.geometry === g) m.geometry = end; g.dispose(); });
  }
  function switchLamps(ids, on) {
    const l = ids.filter((id) => items[id] && lampOn(id) !== on); if (!l.length) return; const was = l.map((id) => things.get(id)?.obj.children[0]?.geometry); for (const id of l) { items[id].lo = on ? '' : 1; later(id); } sync(); l.forEach((id, i) => fadeBulb(id, was[i])); flush(); fields(); lampButton();
  }
  function allLamps() { const l = lampIds(), on = !l.some(lampOn); switchLamps(l, on); api.toast(on ? 'Lights on' : 'Lights off'); if (beside && keyed) api.lamps?.(on); }
  let lampRest = -1; // nothing about the lamps can have changed since then
  const known = new Map(), any = (name, is) => { const q = known.get(name); if (q?.n === asks) return q.v; const v = Object.values(items).some(is); known.set(name, { n: asks, v }); return v; }; // is there one of these? Counted again only after a change
  function lampStep(dt) {
    glowing ||= makeLamps(solids, apt?.ALLR); dayOn(light); const dark = light?.on ? 1 - clamp((light.alt + 6) / 18, 0, 1) : 0; LAMP.uLampOn.value = light?.on ? 0.2 + 0.6 * dark : 0.16; // strongest after sunset, just a hint by day
    if (lampRest === asks) { glowing.use(); return false; } const l = []; for (const id in items) if (isLamp(items[id])) l.push([id, items[id], shown(items[id]) && !veil.has(id) && here(items[id].x) && lampOn(id) ? ((items[id].br || 100) / 100) ** 1.4 : 0]); const easing = glowing.step(l, dt, !ready); lampRest = easing || !ready ? -1 : asks; return easing;
  }
  let fire = null;
  function fireStep(dt) { fire ||= makeFire({ scene, items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x) }); return fire.step(dt, cam, renderer.domElement.height, lampOn, light?.on ? 0.75 + 1.1 * (1 - clamp((light.alt + 6) / 18, 0, 1)) : 0.8); }
  /* ---------- People busy with what is next to them: smoking first, then games, cooking, the fire, the computer ---------- */
  let smokers = null, doers = null, burns = null, arcade = null, music = null, frames = null, water = null, rippling = null, liveT = 0, liveN = 0;
  function smokeStep(dt) {
    const held = (id) => ((drag || carry || grip) && ((drag?.id === id && (pd.moved || !PERSON(items[id]))) || carry?.id === id || grip?.id === id || grip?.set?.has(id) || ((drag || grip) && (group.has(id) || !!riding?.has(items[id]))))) || (sel === id && !PERSON(items[id])) || (tweens.size > 0 && tweens.has('face' + id)) || !!burns?.on(id) || !!items[id]?.hp, changed = () => asks;
    smokers ||= makeSmokers({ scene, items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x), blocked: glowing.blocked, still: held, changes: changed, floor: (id) => baseOf(items[id]), mat: itemMat, phone, away: (id) => !!burns?.on(id) || !!doers?.wants(id), free: (id) => doers?.ask(id) ?? true });
    const a = smokers.step(dt, cam, renderer.domElement.height, light?.on ? 0.4 + 0.6 * clamp((light.alt + 6) / 18, 0, 1) : 1);
    doers ||= makeDoers({ items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x), blocked: glowing.blocked, still: held, changes: changed, floor: (id) => baseOf(items[id]), lit: lampOn, busy: smokers.has, puff: smokers.puff, mat: itemMat }); const c = doers.step(dt, cam);
    burns ||= makeBurns({ items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x), walled: glowing.blocked, solid: blocked, floor: (id) => baseOf(items[id]), lit: lampOn, busy: (id) => smokers.has(id) || doers.now().some((d) => d.id === id), puff: smokers.puff, torch: fire.torch, mat: itemMat }); const f = burns.step(dt, cam); burnField();
    arcade ||= makeArcade({ scene, items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x) }); const g = arcade.step(dt, cam, doers.using);
    music ||= makeMusic({ scene, items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x) }); const h = music.step(dt, cam);
    const p = frames || any('frame', isFrame) ? (frames ||= makeFrames({ scene, items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x), picsOf, phone, kick: () => invalidate() })).step(dt, cam) : false;
    water ||= makeWater({ items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x), blocked: glowing.blocked, floor: (id) => baseOf(items[id]), on: (id) => (lampOn(id) ? ((items[id].br || 100) / 100) ** 1.4 : 0) }); const w = water.step(dt, cam), r = rippling || any('rippler', isRippler) ? ripples().step(dt, cam) : false; return a || c || f || g || h || p || w || r;
  }
  const ripples = () => { glowing ||= makeLamps(solids, apt?.ALLR); return (rippling ||= makeRipples({ scene, items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x), blocked: glowing.blocked, floor: (id) => baseOf(items[id]), on: (o) => (o.lo ? 0 : ((o.br || 100) / 100) ** 1.4), dark: () => (light?.on ? 1 - clamp((light.alt + 6) / 18, 0, 1) : null), mat: itemMat, kick: () => invalidate() })); };
  const burnField = () => { const b = body.querySelector('[data-act="burn"]'); if (!b || !sel) return; const on = !!burns?.on(sel), can = on || !!burns?.fireFor(sel); b.parentElement.hidden = !can; const t = on ? 'Bring back' : 'Walk into the fire'; if (b.textContent !== t) { b.textContent = t; b.classList.toggle('danger', !on); outline(); } };
  /* ---------- The projector ---------- */
  let show = null;
  const theShow = () => (show ||= makeShow({ stage, size: () => [lastW, lastH] /* measuring the page for every picture is slow */, canvas, scene, items: () => items, things, seen: (id) => shown(items[id]) && !veil.has(id) && here(items[id].x), blocked: (...a) => !!glowing?.blocked(...a), phone, kick: () => invalidate(), hit: (x, y) => hitAny({ clientX: x, clientY: y, pointerType: 'mouse' })?.id }));
  const showStep = (dt) => { if (sel && items[sel]?.s === 'projector') { const n = body.querySelector('.h3-shownote'), t = n && showNote(sel); if (n && n.textContent !== t) n.textContent = t; } return show || any('show', (o) => o.pj) ? theShow().step(dt) : false; };
  const stepped = (o, id) => { const s = o && doers?.shift(id); return s ? { ...o, x: o.x + s.x, z: o.z + s.z, r: o.r + s.r } : o; }; // where someone busy is right now
  function draw() { dayOn(light); if (sel && box.visible && PERSON(items[sel])) { const o = stepped(items[sel], sel); box.position.x = o.x; box.position.z = o.z; box.rotation.y = (o.r * Math.PI) / 180; } show?.place(cam); renderer.render(scene, cam); show?.done(); }
  const showNote = (id) => { const k = theShow().faces(id); return k ? items[k].f ? `${items[k].n} is rolled up` : `${items[id].pj ? 'Playing on' : 'Points at'} ${items[k].n}` : 'No screen in front of it. Turn it to face a projector screen.'; };
  function runShow(id, on) { // on: a rolled up screen in front of it comes down first
    const beams = items[id].s === 'projector', k = on && beams && theShow().faces(id); if (k && items[k].f) openUp(k, 0); change(id, { pj: on ? 1 : '' }, true); if (on && beams && !k) api.toast('No projector screen in front of it'); showFields();
  }
  function showFields() { const o = sel && items[scr()], n = body.querySelector('.h3-shownote'); if (!plays(o)) return; if (n) n.textContent = showNote(sel); body.querySelector('[data-act="pj"]')?.setAttribute('aria-checked', !!o.pj); body.querySelector('[data-act="loud"]')?.setAttribute('aria-checked', !!show?.loud); const f = body.querySelector('[data-yt]'); if (f && document.activeElement !== f) f.value = o.yt ? 'https://youtu.be/' + o.yt : ''; body.querySelector('[data-act="yt0"]')?.toggleAttribute('hidden', !o.yt); }
  function setVideo(f) { const id = scr(), o = items[id], t = f.value.trim(), v = videoId(t); if (!plays(o)) return; if (t && !v) { api.toast("That isn't a YouTube video link"); showFields(); return; } if (v !== (o.yt || '')) change(id, { yt: v }, true); f.blur(); if (v && !o.pj) runShow(id, true); showFields(); }
  /* ---------- Sunlight ---------- */
  const outside = (r) => r.id === 'yard' || !!r.out || !!r.air, DAYS = { spring: [3, 20], summer: [6, 21], fall: [9, 22], winter: [12, 21] }, sunBox = $('.h3-sunbox'), sunBar = $('.h3-sunbar'), ALLDAY = ROOMS.filter((r) => r.id !== 'kitchen' && r.id !== 'hall').filter((r) => !r.nolab).reverse().map((r) => [r.id === 'living' && !apt ? 'Living room' : r.n, r.r, r.id === 'yard' ? YARD : 0, outside(r)]);
  let ajarWas = '', playing = 0, said = 0, sayT = 0, hrsKey = '';
  const oclock = (m) => `${((Math.floor(m / 60) + 11) % 12) + 1}:${String(Math.floor(m) % 60).padStart(2, '0')} ${m < 720 ? 'AM' : 'PM'}`, sunDay = () => { const t = clock().day; return pref.sun.day === 'today' ? t : [t[0], ...DAYS[pref.sun.day]]; };
  let site = null, siteP = null; // what stands around another place: fetched the first time its sun is on
  function shine() { // put the sun where it is at the chosen time
    if (apt && !site) { siteP ||= apt.sun(TOP).then((s) => { site = s; if (pref.sun.on) setSun(true); }).catch(() => { siteP = null; if (pref.sun.on) setSun(false); api.toast('Could not load the sunlight. Try again in a moment.'); }); return; }
    light ||= makeSun({ scene, sun, hemi, solids, walls: groups.full.children, ceil: groups.ceil.children, swing, rooms: [...ROOMS.filter((r) => !outside(r) && r.id !== 'hall').flatMap((r) => (r.span ? r.parts : [r.r])), ...HALLS, ...(apt?.WAYS || [])],
      ...(apt && { site, panes: PANES, things: objects, split: SPLIT, drop: apt.drop, down: apt.down, all: ALLR, top: TOP, ground: apt.ground, floor: () => (pref.mode === 'walk' ? 'both' : pref.floor) }) });
    tell(); light.set(moment(sunDay(), pref.sun.min)); sunBar.value = pref.sun.min; const t = oclock(pref.sun.min); $('.h3-suntime').textContent = t; sunBar.setAttribute('aria-valuetext', t);
    clearTimeout(sayT); if (performance.now() - said > 160) sunSay(); else sayT = setTimeout(sunSay, 170);
    paintBg(); redrawShadow();
  }
  function sunSay() {
    said = performance.now(); if (!light?.on) return; const l = light.alt < -0.8 ? [] : ALLDAY.filter(([, r, y, o]) => light.share(r, y + 0.03) + light.share(r, y + 0.8) > (o ? 0.04 : 0)).map((q) => q[0]);
    $('.h3-sunsay').textContent = light.alt < -6 ? 'Dark out' : light.alt < -0.8 ? 'Sun is below the horizon' : (l.length ? `Direct sun: ${l.join(', ')}` : 'Sun is up, but nothing here gets it directly') + (light.soft > 0.05 && !l.includes('Living room') ? ' · Soft light: Living room' : '');
    $('.h3-sunhrs').querySelectorAll('button').forEach((x) => x.classList.toggle('on', l.includes(x.dataset.n)));
  }
  function sunHours() { // when each room gets sun that day
    if (!light) return;
    const day = sunDay(), key = day.join() + light.ajar(), [a, b] = dayEnds(day), at = (m) => ((m - 270) / 1020) * 100; sunBox.style.setProperty('--rise', at(a) + '%'); sunBox.style.setProperty('--set', at(b) + '%');
    sunBox.querySelectorAll('[data-day]').forEach((x) => { const on = x.dataset.day === pref.sun.day; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); if (key === hrsKey) return; hrsKey = key;
    $('.h3-sunup').textContent = `Sun up ${oclock(a)} – ${oclock(b)}`; const el = $('.h3-sunhrs'), none = [], l = [], todo = [...ALLDAY]; let q = null, run = null; el.classList.add('wait');
    const next = () => { // one room at a time, so the page never stalls
      if (key !== hrsKey) return; if (!run) { q = todo.shift(); run = q && light.hours(day, q[1], q[2], q[3]); }
      if (q) { const t0 = performance.now(); let g; do g = run.next(); while (!g.done && performance.now() - t0 < 10); if (!g.done) { setTimeout(next); return; } const h = g.value; run = null; if (!h.length) none.push(q[0].toLowerCase()); l.push(...h.map(([f, t]) => `<button type="button" data-sunat="${Math.round((f + t) / 10) * 5}" data-n="${q[0]}" title="Show the middle of it">${q[0]} <b>${oclock(f)} – ${oclock(t)}</b></button>`)); setTimeout(next); return; }
      el.innerHTML = l.join('') + `<span>${l.length ? `${none.length ? `No direct sun in the ${none.join(', ').replace(/, ([^,]*)$/, ' or $1')}` : ''}` : 'No direct sun anywhere this day'}</span>`; el.classList.remove('wait'); sunSay();
    };
    setTimeout(next);
  }
  const PLAY = I('<path d="m7 4 12 8-12 8z"/>', 16), PAUSE = I('<path d="M8 5v14"/><path d="M16 5v14"/>', 16);
  function play(on) {
    cancelAnimationFrame(playing); playing = 0; const b = $('[data-sun="play"]'); b.innerHTML = on ? PAUSE : PLAY; b.setAttribute('aria-label', on ? 'Pause' : 'Play the day'); if (!on) { savePref(); return; }
    const [a, z] = dayEnds(sunDay()), from = Math.max(270, a - 20), to = Math.min(1290, z + 20); let at = pref.sun.min >= to - 5 || pref.sun.min < from ? from : pref.sun.min, last = performance.now();
    const go = (t) => { if (!active || !pref.sun.on) { play(false); return; } at += ((to - from) * Math.min(100, t - last)) / 16000; last = t; pref.sun.min = Math.min(to, at); shine(); if (at >= to) play(false); else playing = requestAnimationFrame(go); }; playing = requestAnimationFrame(go);
  }
  function foldSun() { sunBox.classList.toggle('min', !!pref.sunShut); sunBox.querySelector('.h3-sunfold').setAttribute('aria-expanded', !pref.sunShut); if (ready) ui(); } sunBox.classList.toggle('min', !!pref.sunShut);
  function setSun(on) { pref.sun.on = on; savePref(); sunBox.classList.toggle('on', on); stage.classList.toggle('sunny', on); sunBox.inert = !on; if (on) { play(false); shine(); sunHours(); } else { play(false); light?.off(); paintBg(); redrawShadow(); } tools(); ui(); }
  sunBar.addEventListener('input', () => { if (playing) play(false); pref.sun.min = +sunBar.value; shine(); }); sunBar.addEventListener('change', savePref);
  function setTool(k) { ruler = k === 'ruler'; rule = null; if (!ruler) { pref.hand = k === 'hand'; savePref(); } tools(); hint(); tell(); }
  addEventListener('keydown', (e) => { if (active && e.key === 'Shift' && !typing(e)) stage.classList.add('hand'); });
  addEventListener('keyup', (e) => { if (e.key === 'Shift') stage.classList.toggle('hand', !ruler && pref.hand); });

  /* ---------- Handles on the selected object: corners resize, the round one turns ---------- */
  const lasso = $('.h3-lasso'), grips = $('.h3-grips'), gripEls = [...grips.children], [tallEl, liftEl, spinEl, ...sideEls] = gripEls.slice(4), spun = (o, x, z) => { const a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a); return [o.x + x * c + z * s, o.z - x * s + z * c]; };
  const onScreen = (x, y, z) => { va.set(x, y, z).applyMatrix4(cam.matrixWorldInverse); if (va.z > -0.08) return null; return px(va.applyMatrix4(cam.projectionMatrix)); };
  const gripY = (o) => { const y = baseOf(o) + yOf(o) * INCH; return clamp(y + hOf(o) * INCH, y, Math.max(y, cam.position.y - 0.3)); }; // on the top of the box, where the outline is easiest to see
  /* Several selected objects turn as one: a box around them all, with one turn handle. */
  function bigBox(ids = group) {
    const l = [...ids].map((id) => items[id]).filter(Boolean); if (l.length < 2) return null; const r = l[0].r, a = (r * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a), b = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity], add = (i, v) => { b[i] = Math.min(b[i], v); b[i + 1] = Math.max(b[i + 1], v); };
    for (const o of l) { for (const [x, z] of corners(o, 0)) { add(0, x * c - z * n); add(2, x * n + z * c); } const y = baseOf(o) + yOf(o) * INCH; add(4, y); add(4, y + hOf(o) * INCH); }
    const u = (b[0] + b[1]) / 2, v = (b[2] + b[3]) / 2, g = { s: 'box', x: u * c + v * n, z: v * c - u * n, r, w: (b[1] - b[0]) / INCH, d: (b[3] - b[2]) / INCH, h: (b[5] - b[4]) / INCH }; g.y = (b[4] - baseOf(g)) / INCH; return g;
  }
  const wholeSet = () => new Map([...group, ...goWith([...group]).keys()].filter((id) => items[id] && !tied(id)).map((id) => [id, { ...items[id] }]));
  function turnSet(set, g, deg) { g.ox ??= g.x; g.oz ??= g.z; g.x = g.ox; g.z = g.oz; const ids = [...set.keys()].filter((id) => items[id]), a = (deg * Math.PI) / 180, c = Math.cos(a), n = Math.sin(a); for (const [id, q] of set) { const x = q.x - g.x, z = q.z - g.z; if (items[id]) { Object.assign(items[id], { x: g.x + x * c + z * n, z: g.z - x * n + z * c, r: (((q.r + deg) % 360) + 360) % 360 }); } } const x0 = items[ids[0]].x, z0 = items[ids[0]].z, bad = deg ? stayAll(ids) : 0; g.x += items[ids[0]].x - x0; g.z += items[ids[0]].z - z0; ids.forEach((id) => place(id)); return bad; }
  const lowest = (set) => Math.min(...[...set.values()].map((q) => q.y || 0)), liftSet = (set, by) => { by = clamp(by, -lowest(set), Math.max(0, 200 - Math.max(...[...set.values()].map((q) => q.y || 0)))); for (const [id, q] of set) if (items[id]) { items[id].y = Math.round(((q.y || 0) + by) * 100) / 100; place(id); } return by; }; // all of them, as far as the lowest one can go down
  function liftMany(by) { endSpin(); const set = wholeSet(), from = poses(); if (!set.size) return; if (!liftSet(set, by)) { api.toast(by < 0 ? 'The lowest one is on the floor already' : 'They are as high as they go'); return; } sync(); glide(from); for (const id of set.keys()) later(id); redrawShadow(); outline(); }
  let gripOut = 7;
  function drawGrips() {
    const all = group.size > 1 && (grip?.whole || bigBox()); grips.classList.toggle('all', !!all || (!!sel && ARM(items[sel]))); const o = all || (sel && ((ARM(items[sel]) && pairBox(sel)) || glides.get(sel) || stepped(items[sel], sel))), on = !!o && !trial && !burns?.on(sel) && !(all ? [...group].every(tied) : tied(sel)) && !ruler && !pref.hand && !drag && !carry; grips.classList.toggle('on', on); if (!on) return;
    const y = grip ? grip.y : gripY(o), w = (o.w * INCH) / 2, d = (o.d * INCH) / 2, m = onScreen(o.x, y, o.z), at = gripEls.slice(0, 4).map((g) => { const [x, z] = spun(o, g.dataset.x * w, g.dataset.z * d); return onScreen(x, y, z); });
    const big = m && at.every(Boolean) ? Math.max(...at.map((p) => Math.hypot(p[0] - m[0], p[1] - m[1]))) : 99, out = (gripOut = clamp(46 - big, 7, 30)); // sit just outside the box, further out on a small object so its middle stays free to drag
    gripEls.slice(0, 4).forEach((g, i) => {
      const p = at[i]; g.classList.toggle('off', !p || !m || !!o.dr); if (!p || !m) return; const x = p[0] - m[0], z = p[1] - m[1], l = Math.hypot(x, z) || 1; g.style.transform = `translate(${(p[0] + (x / l) * out).toFixed(1)}px, ${(p[1] + (z / l) * out).toFixed(1)}px)`;
      if (!grip) g.style.cursor = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][((Math.round(Math.atan2(z, x) / (Math.PI / 4)) % 4) + 4) % 4];
    });
    sideEls.forEach((g) => { // one side at a time, once that side is long enough to have room between its corners
      const [i, j] = g.dataset.x === '1' ? [1, 2] : g.dataset.x === '-1' ? [0, 3] : g.dataset.z === '1' ? [2, 3] : [0, 1], a = at[i], b = at[j], len = a && b && m ? Math.hypot(b[0] - a[0], b[1] - a[1]) : 0, on = len > (phone ? 110 : 76) && !o.dr && !(PERSON(o) && g.dataset.z !== '0'); g.classList.toggle('off', !on); if (!on) return;
      const [px, py] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], n = [(b[1] - a[1]) / len, (a[0] - b[0]) / len], w = (px - m[0]) * n[0] + (py - m[1]) * n[1] < 0 ? -1 : 1, turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
      g.style.transform = `translate(${(px + n[0] * w * out).toFixed(1)}px, ${(py + n[1] * w * out).toFixed(1)}px)`; g.style.setProperty('--turn', turn.toFixed(3) + 'rad'); if (!grip) g.style.cursor = ['ew-resize', 'nwse-resize', 'ns-resize', 'nesw-resize'][((Math.round(Math.atan2(n[1], n[0]) / (Math.PI / 4)) % 4) + 4) % 4];
    });
    { // straight up from the top: a square for the height, an arrow to lift the whole thing. Looking straight down there is no up to drag along, so they go away.
      const top = baseOf(o) + (yOf(o) + hOf(o)) * INCH, a = onScreen(o.x, top, o.z), b = onScreen(o.x, top + 0.3, o.z), ok = a && b && a[1] - b[1] > 14, y0 = ok ? Math.max(phone ? 152 : 66 + 64 * clamp((310 - Math.min(a[0], lastW - a[0])) / 60, 0, 1) /* clear of the buttons in the top corners */, Math.min(a[1], ...at.filter(Boolean).map((p) => p[1]))) : 0;
      liftEl.classList.toggle('off', !ok); tallEl.classList.toggle('off', !ok || rolled(o)); if (ok) { tallEl.style.transform = `translate(${a[0].toFixed(1)}px, ${(y0 - 26).toFixed(1)}px)`; liftEl.style.transform = `translate(${a[0].toFixed(1)}px, ${(y0 - (phone ? 70 : 60)).toFixed(1)}px)`; }
    }
    const [ex, ez] = spun(o, 0, d), [fx, fz] = spun(o, 0, d + 0.3), e = onScreen(ex, y, ez), n = onScreen(fx, y, fz); spinEl.classList.toggle('off', !e || !n || !!o.dr); if (!e || !n) return;
    const l = Math.hypot(n[0] - e[0], n[1] - e[1]), [ux, uy] = l > 0.5 ? [(n[0] - e[0]) / l, (n[1] - e[1]) / l] : [0, 1]; const far = phone ? 58 : 46; spinEl.style.transform = `translate(${(e[0] + ux * far).toFixed(1)}px, ${(e[1] + uy * far).toFixed(1)}px)`;
  }
  const near45 = (a) => Math.round(a / 45) * 45, wrap = (a) => ((Math.round(a) % 360) + 360) % 360;
  let spinEnd = null; // the last bit of a turn, easing onto its angle
  function endSpin() { if (!spinEnd) return; const f = spinEnd; spinEnd = null; tweens.delete('spin'); f(); }
  grips.addEventListener('pointerdown', (e) => {
    const on = sel || [...group][0]; if (e.altKey && !e.button && !grip && items[on]) { e.preventDefault(); aim(e); onDown(e, { id: on, y: gripY(items[on]) }); return; } // Alt copies, even when a handle is under the pointer
    endGlides(); if (group.size > 1) {
      const el = e.target.closest('.h3-spin, .h3-lift'), g = el && !grip && !e.button && bigBox(); if (!g) return; e.preventDefault(); e.stopPropagation(); endSpin(); aim(e); if (el === liftEl) { const sheet = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(cam.position.x - g.x, 0, cam.position.z - g.z).normalize(), new THREE.Vector3(g.x, 0, g.z)), at = ray.ray.intersectPlane(sheet, new THREE.Vector3()); if (!at) return; tweens.delete('cam'); goal = null; grip = { whole: g, up: sheet, y0: at.y, gy: g.y, set: wholeSet(), pid: e.pointerId, el, y: gripY(g), on: false, px: e.clientX, py: e.clientY }; el.setPointerCapture(e.pointerId); el.classList.add('go'); liftEl.firstElementChild.textContent = ''; invalidate(); return; }
      const y = gripY(g), p = onPlane(y); if (!p) return; tweens.delete('cam'); goal = null; group.forEach((id) => { tweens.delete('face' + id); place(id); });
      grip = { whole: g, r0: g.r, okR: g.r, bad: [...group].filter((id) => !fits(items[id])).length, set: wholeSet(), pid: e.pointerId, el, y, on: false, px: e.clientX, py: e.clientY, turn: g.r - (Math.atan2(p.x - g.x, p.z - g.z) * 180) / Math.PI }; el.setPointerCapture(e.pointerId); el.classList.add('go'); spinEl.firstElementChild.textContent = ''; invalidate(); return;
    }
    const el = e.target.closest('.h3-grip'), at = (el === spinEl && !armOf(sel) && cartOf(sel)) || sel, o = at && items[at]; if (!el || !o || grip || e.button) return; e.preventDefault(); e.stopPropagation(); endSpin(); tweens.delete('face' + at); place(at);
    aim(e); if (el === liftEl || el === tallEl) { // up and down: follow the pointer on an upright sheet through the object, facing the camera
      const n = new THREE.Vector3(cam.position.x - o.x, 0, cam.position.z - o.z).normalize(), sheet = new THREE.Plane().setFromNormalAndCoplanarPoint(n, new THREE.Vector3(o.x, 0, o.z)), at = ray.ray.intersectPlane(sheet, new THREE.Vector3()); if (!at) return; tweens.delete('cam'); goal = null;
      grip = { id: sel, pid: e.pointerId, el, y: gripY(o), sheet, y0: at.y, on: false, px: e.clientX, py: e.clientY, was: { ...o }, load: ridersOf([sel]), mates: matesOf(sel) }; riding = new Set([...grip.load.keys()].map((k) => items[k])); el.setPointerCapture(e.pointerId); el.classList.add('go'); liftEl.firstElementChild.textContent = ''; invalidate(); return;
    }
    const y = gripY(o), p = onPlane(y); if (!p) return; tweens.delete('cam'); goal = null;
    const sx = +el.dataset.x || 0, sz = +el.dataset.z || 0, [cx, cz] = spun(o, (sx * o.w * INCH) / 2, (sz * o.d * INCH) / 2), [fx, fz] = spun(o, (-sx * o.w * INCH) / 2, (-sz * o.d * INCH) / 2);
    grip = { id: at, pid: e.pointerId, el, y, sx, sz, fx, fz, on: false, px: e.clientX, py: e.clientY, ox: cx - p.x, oz: cz - p.z, was: { ...o }, ok: { ...o }, fit0: fits(o), load: el === spinEl || CART(o) ? goWith([at]) : new Map(), mates: matesOf(at), turn: el === spinEl ? o.r + (ARM(o) ? armNow(at).deg : 0) - (Math.atan2(p.x - o.x, p.z - o.z) * 180) / Math.PI : 0 }; el.setPointerCapture(e.pointerId); el.classList.add('go'); spinEl.firstElementChild.textContent = ''; invalidate();
  });
  grips.addEventListener('pointermove', (e) => {
    if (!grip || e.pointerId !== grip.pid) return; if (!grip.on && Math.hypot(e.clientX - grip.px, e.clientY - grip.py) < (e.pointerType === 'mouse' ? 2 : 6)) return; grip.on = true;
    if (grip.up) { aim(e); const at = ray.ray.intersectPlane(grip.up, new THREE.Vector3()); if (!at) return; let by = Math.round(((at.y - grip.y0) / INCH) * 2) / 2; const low = lowest(grip.set); if (!e.shiftKey) for (const s of [0, -low]) if (Math.abs(by - s) < 1.6) by = s; /* catches where it was and on the floor */ by = liftSet(grip.set, by); grip.whole.y = grip.gy + by; grip.y = gripY(grip.whole); liftEl.firstElementChild.textContent = ft(low + by); if (!phone) renderer.shadowMap.needsUpdate = true; outline(); return; }
    if (grip.whole) {
      const g = grip.whole; aim(e); const p = onPlane(grip.y); if (!p || p.distanceTo(cam.position) > 60) return; const raw = (Math.atan2(p.x - (g.ox ?? g.x), p.z - (g.oz ?? g.z)) * 180) / Math.PI + grip.turn, n = near45(raw), off = raw - n; grip.free = e.shiftKey;
      g.r = e.shiftKey ? Math.round(raw) : n + Math.sign(off) * Math.max(0, (Math.abs(off) - 7) * (22.5 / 15.5)); spinEl.firstElementChild.textContent = wrap(e.shiftKey ? raw : n) + '°'; if (turnSet(grip.set, g, g.r - grip.r0) > grip.bad) { g.r = grip.okR; turnSet(grip.set, g, g.r - grip.r0); } else grip.okR = g.r; if (!phone) renderer.shadowMap.needsUpdate = true; outline(); return;
    }
    if (grip.sheet) {
      const o = items[grip.id], t = things.get(grip.id); aim(e); const at = ray.ray.intersectPlane(grip.sheet, new THREE.Vector3()); if (!o || !t || !at) return; const was = grip.was, by = (at.y - grip.y0) / INCH;
      if (grip.el === tallEl) { o.h = clamp(Math.round((was.h + by) * 2) / 2, 0.5, 400); t.obj.scale.set(1, o.h / was.h, 1); follow(was, o, grip.load); relevel(was, o, grip.load); }
      else { // catches on the floor and on whatever is under it
        const y = clamp(Math.round((was.y + by) * 2) / 2, 0, 200), stops = e.shiftKey ? [] : [0, ...Object.values(items).filter((p) => p !== o && shown(p) && p.s !== 'tarp' && !riding.has(p) && !p.m && baseOf(p) === baseOf(o) && over(p, o.x, o.z)).flatMap((p) => places(p)).filter((l) => o.h <= l.gap).map((l) => l.y)], near = stops.find((v) => Math.abs(v - y) < 1.6);
        o.y = near ?? y; if (o.s === 'projector' && !o.y) o.f = 0; liftEl.firstElementChild.textContent = ft(o.y); follow(was, o, grip.load);
      }
      place(grip.id); mirror(grip.id, grip.mates); if (!phone) renderer.shadowMap.needsUpdate = true; outline(); fields(); return;
    }
    const o = items[grip.id], t = things.get(grip.id); aim(e); const p = onPlane(grip.y); if (!o || !t || !p || p.distanceTo(cam.position) > 60) return; const was = grip.was;
    if (grip.el === spinEl) { // turns with the pointer, with a pull towards every 45 degrees; Shift: no pull
      const raw = (Math.atan2(p.x - o.x, p.z - o.z) * 180) / Math.PI + grip.turn, n = near45(raw), off = raw - n; grip.free = e.shiftKey;
      if (ARM(o)) { const a = ((((raw - o.r) % 360) + 540) % 360) - 180, s = near45(a); setArm(grip.id, { an: clamp(!e.shiftKey && Math.abs(a - s) < 6 ? s : a, -90, 90) }, true); spinEl.firstElementChild.textContent = armNow(grip.id).deg + '°'; return; }
      o.r = e.shiftKey ? Math.round(raw) : n + Math.sign(off) * Math.max(0, (Math.abs(off) - 7) * (22.5 / 15.5)); spinEl.firstElementChild.textContent = wrap(e.shiftKey ? raw : n) + '°'; o.x = was.x; o.z = was.z; if (!stayIn(o) && grip.fit0) Object.assign(o, { x: grip.ok.x, z: grip.ok.z, r: grip.ok.r }); else if (!o.ln) grip.ok = { ...o }; follow(was, o, grip.load); if (o.ln) { if (dragsOut(o, grip.load)) { Object.assign(o, { x: grip.ok.x, z: grip.ok.z, r: grip.ok.r }); follow(was, o, grip.load); } else grip.ok = { ...o }; } place(grip.id);
    } else {
      const a = (o.r * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a), x = p.x + grip.ox - grip.fx, z = p.z + grip.oz - grip.fz, half = (v) => clamp(Math.round((v / INCH) * 2) / 2, 1, 400);
      let w = grip.sx ? half((x * c - z * s) * grip.sx) : was.w, d = grip.sz ? half((x * s + z * c) * grip.sz) : was.d; if (e.shiftKey) { const k = !grip.sx ? d / was.d : !grip.sz ? w / was.w : Math.max(w / was.w, d / was.d); w = half(was.w * k * INCH); d = half(was.d * k * INCH); }
      const size = (w, d) => { const lx = (grip.sx * w * INCH) / 2, lz = (grip.sz * d * INCH) / 2; Object.assign(o, { w, d, x: grip.fx + lx * c + lz * s, z: grip.fz - lx * s + lz * c }); return fits(o) || !grip.fit0; };
      if (size(w, d) || (!e.shiftKey && (size(w, grip.ok.d) || size(grip.ok.w, d)))) grip.ok = { ...o }; else size(grip.ok.w, grip.ok.d); w = o.w; d = o.d; place(grip.id); if (CART(o)) follow(was, o, grip.load); /* stops at the wall */ t.obj.scale.set(w / was.w, 1, d / was.d);
    }
    if (!phone) renderer.shadowMap.needsUpdate = true; mirror(grip.id, grip.mates); outline(); fields();
  });
  const letGo = (e) => {
    if (!grip || e.pointerId !== grip.pid) return;
    if (grip.up) { const g = grip; grip = null; g.el.classList.remove('go'); if (!g.on || e.type === 'pointercancel') liftSet(g.set, 0); else { for (const id of g.set.keys()) if (items[id]) later(id); flush(); } sync(); outline(); redrawShadow(); return; }
    if (grip.whole) {
      const g = grip, w = g.whole; grip = null; g.el.classList.remove('go'); if (!g.on || e.type === 'pointercancel') { turnSet(g.set, w, 0); outline(); return; }
      const a = w.r; let b = g.free ? Math.round(a) : near45(a); if (turnSet(g.set, w, b - g.r0) > g.bad) b = g.okR; spinEnd = () => { turnSet(g.set, w, b - g.r0); sync(); outline(); redrawShadow(); for (const id of g.set.keys()) if (items[id]) later(id); flush(); };
      tween('spin', 160, (k) => { turnSet(g.set, w, a + (b - a) * k - g.r0); outline(); }, endSpin); return;
    } const g = grip, o = items[g.id], t = things.get(g.id); grip = null; g.el.classList.remove('go'); if (!o || !t) return;
    if (!g.on) { if (e.type === 'pointerup') { const h = hitItem(e); if (h && e.shiftKey) more(e); else if (h) select(h.id); } invalidate(); return; } // a plain click goes to whatever is under the handle
    if (ARM(o) && g.el === spinEl) { if (e.type === 'pointercancel') setArm(g.id, { an: g.was.an || 0, ae: g.was.ae || 0 }, true); flush(); fields(); outline(); return; }
    const save = () => { if (TV(o) && g.el !== liftEl && g.el !== spinEl) { const p = Object.values(items).find((q) => hungOn(g.was, q)); if (p) Object.assign(o, mountOn(o, p)); } /* resized on a stand: it stays on the bracket */ mirror(g.id, g.mates); keepMates(g.mates); sync(); outline(); fields(); redrawShadow(); later(g.id); g.load?.forEach((_, k) => later(k)); flush(); };
    t.obj.scale.setScalar(1); if (e.type === 'pointercancel') { Object.assign(o, g.was); mirror(g.id, g.mates); g.load?.forEach((q, k) => { items[k] = { ...q }; place(k); }); sync(); outline(); fields(); return; }
    if (g.el !== spinEl) { save(); return; }
    const a = o.r, x0 = o.x, z0 = o.z, q = { ...o, x: g.was.x, z: g.was.z, r: g.free ? Math.round(a) : near45(a) }; if (!stayIn(q) && g.fit0) Object.assign(q, { x: g.ok.x, z: g.ok.z, r: g.ok.r }); const b = q.r; spinEnd = () => { Object.assign(o, { x: q.x, z: q.z, r: b }); follow(g.was, o, g.load); o.r = wrap(b); if (items[g.id] === o) save(); };
    tween('spin', 160, (k) => { if (items[g.id] !== o) return; o.r = a + (b - a) * k; o.x = x0 + (q.x - x0) * k; o.z = z0 + (q.z - z0) * k; mirror(g.id, g.mates); place(g.id); follow(g.was, o, g.load); outline(); }, endSpin);
  };
  grips.addEventListener('pointerup', letGo); grips.addEventListener('pointercancel', letGo);

  /* ---------- Pointer ---------- */
  /* Turning the view goes around the middle of the room you are looking at, wherever zooming has moved the aim. */
  let az = null, hub = null;
  function findHub() {
    const x = ctl.target.x, z = ctl.target.z, off = (t) => Math.hypot(Math.max(t[0] - x, 0, x - t[2]), Math.max(t[1] - z, 0, z - t[3])); if (into) return null;
    if (!room && cam.position.distanceTo(ctl.target) > 9) return null; const l = ROOMS.map((q) => (q.id === 'living' ? [q.r[0], q.r[1], q.r[2], 3.9] : q.r)), t = room && off(room.r) < 1.5 ? l[ROOMS.indexOf(room)] : nearest(l, x, z); return [(t[0] + t[2]) / 2, (t[1] + t[3]) / 2];
  }
  function swivel() {
    const now = Math.atan2(cam.position.x - ctl.target.x, cam.position.z - ctl.target.z), was = az; az = now; if (was == null || !hub) return; const a = Math.atan2(Math.sin(now - was), Math.cos(now - was)); if (Math.abs(a) < 1e-6) return;
    const c = Math.cos(a), n = Math.sin(a), u = hub[0] - ctl.target.x, v = hub[1] - ctl.target.z, dx = u - (u * c + v * n), dz = v - (v * c - u * n); for (const p of [cam.position, ctl.target]) { p.x += dx; p.z += dz; }
  }
  ctl.addEventListener('start', () => { strayed = true; hub = findHub(); });
  let doorT = 0; // clicking a selected cupboard or oven works its doors; a double-click looks inside instead
  canvas.addEventListener('dblclick', (e) => {
    if (ruler || pref.hand) return; clearTimeout(doorT); const h = hitItem(e); if (!h) return; const o = items[h.id], id = roomy(o) ? h.id : Object.keys(items).find((k) => roomy(items[k]) && shown(items[k]) && on(o, items[k])); if (id && id !== into) lookInto(id); // anything else: the view stays where it is
  });
  function onDown(e, held) {
    if (gaze) { e.preventDefault(); return; } endSpin(); endGlides();
    if (ruler && !(e.pointerType === 'mouse' && e.button)) {
      if (pd.id !== null) { dead = pd.id; pd.id = null; rule = null; } // a second finger: stop measuring and turn the view instead
      else { const p = pick(e); if (p) { tweens.delete('cam'); goal = null; Object.assign(pd, { id: e.pointerId, x: e.clientX, y: e.clientY, moved: false }); rule = { id: ++ruleN, a: stick(p), b: null }; e.stopImmediatePropagation(); canvas.setPointerCapture(e.pointerId); return; } }
    }
    if (pd.id !== null || (e.pointerType === 'mouse' && e.button)) return;
    if ((e.ctrlKey || e.metaKey) && !ruler && !looking() && e.pointerType === 'mouse') { const b = stage.getBoundingClientRect(); pd.id = e.pointerId; pd.x = e.clientX; pd.y = e.clientY; pd.moved = false; pd.many = { x: e.clientX - b.left, y: e.clientY - b.top }; tweens.delete('cam'); goal = null; e.stopImmediatePropagation(); canvas.setPointerCapture(e.pointerId); return; } // Ctrl: pick several
    const mine = e.shiftKey && e.pointerType === 'mouse' && !ruler && !pref.hand && !looking() && hitItem(e);
    pd.look = ruler || pref.hand || (e.shiftKey && !(mine && (mine.id === sel || group.has(mine.id)))); // Hand, or Shift held: only the view moves, except on what is selected (that moves freely)
    tweens.delete('cam'); goal = null; pd.id = e.pointerId; pd.x = pd.lx = e.clientX; pd.y = pd.ly = e.clientY; pd.moved = false; look.vy = look.vp = 0;
    const h = held || (pd.look ? null : hitItem(e)); // a mouse can grab any furniture; built-in things, and fingers, need it selected first
    let off = null; if (h && ARM(items[h.id]) && !group.has(h.id)) { /* grabbed by the TV or the arm, out in the room: the wall is found from where the mount is, not from the hand */ const o = items[h.id], b = canvas.getBoundingClientRect(), v = new THREE.Vector3(o.x, baseOf(o) + (o.y + o.h / 2) * INCH, o.z), y = v.y; v.project(cam); off = { x: b.left + ((v.x + 1) / 2) * b.width - e.clientX, y: b.top + ((1 - v.y) / 2) * b.height - e.clientY }; h.y = y; aim({ clientX: e.clientX + off.x, clientY: e.clientY + off.y }); }
    if (h && (h.id === sel || h.id === 'try' || group.has(h.id) || (e.pointerType === 'mouse' && (!items[h.id].b || e.altKey))) && !(tied(h.id) && !e.altKey)) { const o = items[h.id], up = stows(o) && o.y > 0.4, y = up ? h.y : clamp(h.y, -10, cam.position.y - 0.25), p = onPlane(y) || (into || up ? new THREE.Vector3(o.x, y, o.z) : null); if (p) { const q = { ...o }; riding = new Set([...goWith([h.id]).keys(), ...(matesOf(h.id)?.list.map((q) => q.k) || [])].map((k) => items[k]).filter((q) => !PERSON(o))); riding.add(o); rest(q); riding.delete(o); /* it must not count as standing on itself */ drag = { id: h.id, key: facing(o)?.key || '', all: group.has(h.id) ? new Map([...group, ...goWith([...group]).keys()].filter((id) => !tied(id) || e.altKey).map((id) => [id, { x: items[id].x, z: items[id].z }])) : null, load: group.has(h.id) ? new Map() : goWith([h.id]), from: { ...o }, mates: matesOf(h.id), grab: y - baseOf(o) - (PERSON(o) ? 0 : o.y * INCH), drops: !group.has(h.id) && (PERSON(o) || (stows(o) ? Math.abs(q.y - o.y) < 0.6 || (HANGS.has(o.s) && !!o.f) : HANGS.has(o.s) || (STACKS.has(o.s) && (o.y < 0.5 || holders(o).some((p) => on(o, p)))))), was: o.y, alt: e.altKey, off, y, dx: o.x - p.x, dz: o.z - p.z, x: o.x, z: o.z }; { const c = into && into !== h.id && items[into], s = c && on(o, c) && shelfAt(c); if (s) { const a = (c.r * Math.PI) / 180; drag.gu = (o.x - c.x) * Math.cos(a) - (o.z - c.z) * Math.sin(a) - s.u; } } e.stopImmediatePropagation(); canvas.setPointerCapture(e.pointerId); } }
    else if (pref.mode === 'walk') canvas.setPointerCapture(e.pointerId);
  }
  const back = () => { // everything this drag moved goes back to where it was
    if (drag.all) for (const [id, at] of drag.all) { Object.assign(items[id], at); place(id); }
    else { Object.assign(items[drag.id], drag.from); mirror(drag.id, drag.mates); drag.load.forEach((q, k) => { items[k] = { ...q }; place(k); }); sync(); place(drag.id); }
  };
  function dropDrag() { // let go of it without keeping the move
    const d = drag, from = poses(); tweens.delete('face' + d.id);
    if (d.twin) { const ids = d.all ? [...d.all.keys()] : [d.id, ...d.load.keys()]; drag = null; select(null); for (const id of ids) delete items[id]; sync(); } else { back(); drag = null; }
    snug = null; glide(from); outline(); fields(); redrawShadow();
  }
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !active || !(grip || scrub?.on || carry || (drag && pd.moved))) return; e.preventDefault(); e.stopImmediatePropagation();
    if (carry) drop(false); else if (drag) { taking(false); dropDrag(); dead = pd.id; pd.id = null; } else { const from = poses(), q = { type: 'pointercancel', pointerId: (grip || scrub).pid }; grip ? letGo(q) : scrubEnd(q); glide(from); }
  }, true);
  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId === dead) { e.stopImmediatePropagation(); return; }
    if (pd.id === null && !e.buttons && e.pointerType === 'mouse' && !ruler && !pref.hand && !e.shiftKey && !carry) stage.classList.toggle('over', !!hitItem(e) || !!hitDoor(e) || (!looking() && (aim(e), !!holeAt(5, true, true))));
    if (e.pointerId !== pd.id) return;
    if (!pd.moved && Math.hypot(e.clientX - pd.x, e.clientY - pd.y) < (e.pointerType === 'mouse' ? 4 : 9)) return;
    const first = !pd.moved; pd.moved = true; if (first && drag && !drag.all && !drag.alt && !e.altKey && linkedTo(drag.id).length) { const id = drag.id; selectMany([id, ...linkedTo(id)], true); drag.all = new Map([...group, ...goWith([...group]).keys()].map((k) => [k, { x: items[k].x, z: items[k].z }])); drag.load = new Map(); drag.drops = false; }
    if (drag && !drag.all) { const s = doers?.lift(drag.id); if (s) { drag.dx += s.x; drag.dz += s.z; } } // someone who had stepped over to something is picked up from there
    if (rule) { ruleTo(e); invalidate(); return; }
    if (pd.many) { const b = stage.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, m = pd.many; Object.assign(m, { x0: Math.min(x, m.x), y0: Math.min(y, m.y), x1: Math.max(x, m.x), y1: Math.max(y, m.y) }); lasso.hidden = false; Object.assign(lasso.style, { left: m.x0 + 'px', top: m.y0 + 'px', width: m.x1 - m.x0 + 'px', height: m.y1 - m.y0 + 'px' }); return; }
    if (drag && !drag.twin && (drag.alt || (e.altKey && e.pointerType === 'mouse'))) { // the copy moves, the original stays (Alt may be pressed after the drag began)
      if (Object.keys(items).length + (drag.all?.size || 1) > 250) { api.toast('That is the most objects this can hold (250)'); back(); drag = null; return; }
      showAll(); const now = new Map([...(drag.all?.keys() || [drag.id])].map((id) => [id, { ...items[id] }])), twin = (id) => { const n = newId(); const q = now.get(id); items[n] = { ...q, ...asNew(q), ft: '', b: 0, k: 0 }; return n; }; back(); drag.twin = true; const tv0 = !drag.all && armTvOf(drag.id) && { ...items[armTvOf(drag.id)] };
      if (drag.all) { const to = new Map([...drag.all].map(([id, at]) => [id, [twin(id), at]])); for (const [n] of to.values()) if (items[n].di) { const h = to.get(items[n].di); if (h) items[n].di = h[0]; else leaveDrawer(items[n]); } relink([...to.values()].map(([n]) => n)); drag.id = to.get(drag.id)[0]; drag.all = new Map(to.values()); sync(); selectMany(drag.all.keys()); } else { drag.id = twin(drag.id); items[drag.id].ln = ''; leaveDrawer(items[drag.id]); drag.load = new Map(); if (tv0) { const n = newId(); items[n] = { ...tv0, ...asNew(tv0), b: 0, k: 0, ln: '' }; drag.load.set(n, { ...items[n] }); } drag.mates = null; sync(); } drag.alt = false;
    }
    if (drag) { if (!drag.all && drag.id !== sel) select(drag.id, true); drag.in = !drag.twin && drag.id !== 'try' && !items[drag.id]?.b && !LOCKED.has(drag.id) && (inBox(panel, e) || (small.matches && inBox(dock, e))); taking(drag.in); if (drag.in) return; aim(drag.off ? { clientX: e.clientX + drag.off.x, clientY: e.clientY + drag.off.y } : e); const o = items[drag.id], p = onPlane(drag.y) || ((into || drag.drops) && o ? new THREE.Vector3(o.x, 0, o.z) : null); if (!p || !o || (!drag.drops && p.distanceTo(cam.position) > 45)) return; const raw = (drag.raw = e.shiftKey && e.pointerType === 'mouse'), flat = raw && drag.drops && !into && !o.dr && !o.di && !PERSON(o) && onPlane(baseOf(o) + o.y * INCH + drag.grab); /* Shift: nothing snaps, no wall stops it, and it stays at its height */ if (flat && flat.distanceTo(cam.position) < 45) Object.assign(o, onSite(flat.x + drag.dx, flat.z + drag.dz)); else if (drag.drops) { if (!land(o, baseOf(o), drag.grab, drag.dx, drag.dz)) return; } else { Object.assign(o, onSite(p.x + drag.dx, p.z + drag.dz)); } if (shapeKey(o) !== things.get(drag.id)?.key) sync(); if (raw) { snug = null; if (!tweens.has('face' + drag.id)) things.get(drag.id).obj.rotation.y = (o.r * Math.PI) / 180; } else if (!drag.all && ontoCart(drag.id, drag)) tweens.delete('face' + drag.id); else if (!drag.all && o.s === 'tarp' && !o.m) stayIn(o, true); else if (!drag.all && !o.dr && !o.di && !(PERSON(o) && o.f)) { if (!freed(o)) { settle(drag.id, drag); if (holders(o).some((p) => on(o, p))) lineUp(o, null); else if (HANGS.has(o.s) && o.y > 0.4) lineUp(o, null, o.r % 180 !== 0, o.r % 180 === 0); else snap(o, drag); } keepIn(o); fitWindow(o); lastFit(o, drag); if (!tweens.has('face' + drag.id)) things.get(drag.id).obj.rotation.y = (o.r * Math.PI) / 180; } place(drag.id); if (drag.mates) mirror(drag.id, drag.mates); if (drag.load.size) follow(drag.from, o, drag.load); if (drag.all) { const at = drag.all.get(drag.id), dx = o.x - at.x, dz = o.z - at.z; for (const [id, a] of drag.all) Object.assign(items[id], { x: a.x + dx, z: a.z + dz }); const ids = [...drag.all.keys()]; if (!raw) drag.bad ??= ids.filter((id) => !fits({ ...items[id], ...drag.all.get(id) })).length; if (raw) { /* as it is */ } else if (stayAll(ids) > drag.bad) for (const id of ids) Object.assign(items[id], drag.good?.get(id) || drag.all.get(id)); else drag.good = new Map(ids.map((id) => [id, { x: items[id].x, z: items[id].z }])); ids.forEach((id) => place(id)); } if (!phone) renderer.shadowMap.needsUpdate = true; outline(); fields(); }
    else if (two) look.vy = look.vp = 0;
    else if (pref.mode === 'walk') { const k = 0.0042 * (cam.fov / 68); look.vy = (e.clientX - pd.lx) * k; look.vp = (e.clientY - pd.ly) * k; look.yaw += look.vy; look.pitch = clamp(look.pitch + look.vp, -1.3, 1.3); invalidate(); }
    pd.lx = e.clientX; pd.ly = e.clientY; pd.t = performance.now();
  });
  const more = (e, now = new Set(group.size ? group : sel ? [sel] : [])) => { const h = hitItem(e); if (h) { now.has(h.id) ? now.delete(h.id) : now.add(h.id); selectMany(now); } }; // Shift, Ctrl or Cmd click: add or take away one
  const up = (e) => {
    if (e.pointerId === dead) dead = null;
    if (e.pointerId !== pd.id) return; pd.id = null;
    if (pd.many) {
      const m = pd.many, now = new Set(group.size ? group : sel ? [sel] : []); pd.many = null; if (!lasso.hidden) lasso.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140, easing: EASE }).onfinish = () => { lasso.hidden = true; };
      if (e.type !== 'pointerup') return;
      if (pd.moved) { for (const [id, o] of Object.entries(items)) if (!o.b && shown(o) && here(o.x)) { v3.set(o.x, baseOf(o) + (o.y + o.h / 2) * INCH, o.z).project(cam); const [x, y] = px(v3); if (v3.z < 1 && x > m.x0 && x < m.x1 && y > m.y0 && y < m.y1) now.add(id); } }
      else { more(e, now); return; }
      selectMany(now); return;
    }
    if (rule) { const m = rule; rule = null; if (pd.moved && e.type === 'pointerup' && m.b && m.a.distanceTo(m.b) > 0.02) { rules = [m]; setTimeout(() => { if (!rules.includes(m)) return; rules = []; tools(); invalidate(); }, 2500); } tools(); return; }
    if (performance.now() - (pd.t || 0) > 60) look.vy = look.vp = 0;
    taking(false); if (drag && pd.moved && e.type === 'pointercancel') { dropDrag(); return; }
    if (drag?.in && pd.moved) { const ids = drag.all ? [...drag.all.keys()].filter((id) => group.has(id)) : [drag.id]; back(); drag = null; snug = null; putAway(ids); return; }
    if (drag) { const d = drag; drag = null; if (pd.moved && items[d.id]) { if (snug) api.toast(tooTall(items[d.id], snug.gap)); snug = null; if (!d.all) { const o = items[d.id], was = { ...o }, load = d.raw ? new Map() : ridersOf([d.id]); if (!o.di && (!d.raw || loose)) makeRoom(d.id); follow(was, o, load); outline(); fields(); } redrawShadow(); if (d.id === 'try') { trial.fits = true; select(null); tryNote(); return; } for (const id of d.all ? d.all.keys() : [d.id, ...d.load.keys(), ...(d.mates?.list.flatMap((q) => [q.k, ...q.load.keys()]) || [])]) later(id); if (!d.all && !d.raw) takeTv(d.id); flush(); if (!d.all && !d.raw) autoLine(d.id); } else if (items[d.id]) { if (!d.all) { Object.assign(items[d.id], { x: d.x, z: d.z, y: d.was, r: d.from.r, f: d.from.f }); } if (e.type === 'pointerup') { if (e.shiftKey) more(e); else if (pull(hitItem(e))) { /* that drawer moved */ } else if (d.id === sel && DOORED.has(items[d.id].s) && !items[d.id].m && !e.shiftKey) { const k = d.id; clearTimeout(doorT); doorT = setTimeout(() => { if (items[k]) openUp(k, items[k].f ? 0 : 1); }, 280); } else select(d.id); } } invalidate(); return; }
    if (pd.moved || e.type === 'pointercancel' || ruler) { invalidate(); return; }
    if (e.shiftKey && !pref.hand) { more(e); return; }
    const h = pd.look ? null : hitItem(e); if (pull(h)) return; if (h) { select(h.id); return; }
    const wp = !pd.look && !looking() && (aim(e), holeAt(e.pointerType === 'touch' ? 14 : 5, true, true)); if (wp) { showPane(wp); invalidate(); return; }
    const dr = !pd.look && hitDoor(e); if (dr) { clickDoor(dr); invalidate(); return; }
    if (pref.mode === 'walk') { const p = onPlane(baseY(cam.position.z, cam.position.x)); if (p && ray.ray.direction.y < -0.05) goal = { x: p.x, z: p.z }; }
    select(null); invalidate();
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { tweens.delete('cam'); if (pref.mode === 'walk') { e.preventDefault(); const d = clamp(-e.deltaY, -120, 120) * 0.003; step(-Math.sin(look.yaw) * d, -Math.cos(look.yaw) * d); invalidate(); } }, { passive: false });
  /* Walk: while Shift is down the mouse turns your head without pressing anything, like in a game. The pointer is locked when the browser allows it, so it never runs into the edge of the screen. */
  let gaze = false; const eyes = (on) => { if (gaze === on) return; gaze = on; stage.classList.toggle('gaze', on); if (on) { tweens.delete('cam'); look.vy = look.vp = 0; try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* it still works, up to the edge of the screen */ } } else if (document.pointerLockElement === canvas) document.exitPointerLock(); invalidate(); };
  addEventListener('keydown', (e) => { if (e.key === 'Shift' && !e.repeat && active && pref.mode === 'walk' && !ruler && !drag && !grip && !carry && pd.id === null && !phone && !typing(e)) eyes(true); }); addEventListener('keyup', (e) => { if (e.key === 'Shift') eyes(false); }); addEventListener('blur', () => eyes(false));
  document.addEventListener('pointerlockchange', () => { if (gaze ? 0 : document.pointerLockElement === canvas) document.exitPointerLock(); }); // Shift was let go before the lock arrived
  addEventListener('mousemove', (e) => { if (!gaze) return; if (!e.shiftKey || !active || pref.mode !== 'walk') { eyes(false); return; } const k = 0.0024 * (cam.fov / 68), m = (v) => clamp(v, -250, 250); look.yaw -= m(e.movementX) * k; look.pitch = clamp(look.pitch - m(e.movementY) * k, -1.3, 1.3); invalidate(); });
  const typing = (e) => !keyed || e.target.closest?.('input, textarea, select, [contenteditable]') || document.querySelector('dialog[open], .inq-card:not([hidden])');
  const MOVE = { w: [0, 1], s: [0, -1], a: [-1, 0], d: [1, 0], arrowup: [0, 1], arrowdown: [0, -1], arrowleft: [-1, 0], arrowright: [1, 0] };
  addEventListener('keydown', (e) => {
    if (!active || typing(e)) return; const k = e.key.toLowerCase(), o = sel && items[sel];
    const many = group.size > 0, cmd = e.ctrlKey || e.metaKey; if (cmd && looking()) return;
    if (many && cmd && k === 'd') { e.preventDefault(); pasteMany(both(group).map((id) => items[id])); return; }
    if (many && cmd && k === 'c' && !String(getSelection())) { e.preventDefault(); clip = both(group).map((id) => ({ ...items[id] })); api.toast(`${group.size} objects copied`); return; }
    if (cmd && k === 'v' && Array.isArray(clip)) { e.preventDefault(); pasteMany(clip); clip = clip.map((q) => ({ ...q, x: q.x + 0.3, z: q.z + 0.3 })); return; }
    if (cmd && k === 'd' && o) { e.preventDefault(); copy(); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'c' && o && !String(getSelection())) { e.preventDefault(); clip = { ...withTv(sel), b: 0, ln: '' }; api.toast(`${o.n} copied`); return; }
    if ((e.ctrlKey || e.metaKey) && k === 'v' && clip) { e.preventDefault(); add({ ...clip }); return; }
    if (k === 'alt') e.preventDefault(); // otherwise Windows Chrome jumps to its menu after an Alt-drag
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (k === 'a' && !VIEW && pref.mode === 'top') setMode('over'); /* in Walk, A steps left */
    else if (k === 'v') { if (!VIEW && pref.mode !== 'top') setMode('top'); setTool('select'); } else if (k === 'h') setTool('hand'); else if (k === 'm') setTool(ruler ? 'select' : 'ruler');
    else if (k === 'l' && !e.repeat && !looking()) allLamps();
    else if (k === 'escape') { if (trial) tryOff(); else if (ruler) setTool('select'); else if (panel.dataset.view === 'own') showList(); else select(null); }
    else if (trial && !(pref.mode === 'walk' && MOVE[k])) return; // trying a listing: the stand-in and your own things stay as they are
    else if (many && (k === 'delete' || k === 'backspace')) { e.preventDefault(); removeMany(); }
    else if (many && k === 'r') turnMany(e.shiftKey ? 90 : 15);
    else if (o && (k === 'delete' || k === 'backspace')) { e.preventDefault(); remove(sel); }
    else if (o && k === 'r') change(sel, { r: (o.r + (e.shiftKey ? 90 : 15)) % 360 });
    else if (o && k === 'f') zoomTo(o);
    else if (many && (k === 'pageup' || k === 'pagedown')) { e.preventDefault(); liftMany((k === 'pageup' ? 1 : -1) * (e.shiftKey ? 12 : 1)); }
    else if (o && (k === 'pageup' || k === 'pagedown')) { e.preventDefault(); change(sel, { y: clamp(o.y + (k === 'pageup' ? 1 : -1) * (e.shiftKey ? 12 : 1), 0, 200) }); fields(); outline(); }
    else if ((o || many) && k.startsWith('arrow')) { e.preventDefault(); showGap(); const [a, b] = MOVE[k], n = (e.shiftKey ? 12 : 1) * INCH, yaw = pref.mode === 'walk' ? look.yaw : ctl.getAzimuthalAngle(), q = Math.round(yaw / (Math.PI / 2)) * (Math.PI / 2), c = Math.round(Math.cos(q)), s = Math.round(Math.sin(q)); if (many) { const from = poses(), set = wholeSet(), ids = [...set.keys()]; for (const i of ids) { items[i].x += (a * c - b * s) * n; items[i].z += (-a * s - b * c) * n; } stayAll(ids); ids.forEach((i) => { place(i); later(i); }); glide(from); redrawShadow(); } else change(sel, { x: o.x + (a * c - b * s) * n, z: o.z + (-a * s - b * c) * n }); fields(); outline(); }
    else if (pref.mode === 'walk' && MOVE[k]) { e.preventDefault(); goal = null; tweens.delete('cam'); keys.add(k); invalidate(); }
  });
  addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());

  /* ---------- Drawing ---------- */
  const tweens = new Map(); let lastW = 0, lastH = 0, raf = 0, active = true, ready = false, sharpT = 0;
  function tween(key, ms, fn, done) { tweens.set(key, { t: performance.now(), ms, fn, done }); invalidate(); }
  let mirrorN = 0, asks = 0, asksWas = -1; // asks: how often a new picture was asked for, so it stays put while only people, fire and smoke move
  function invalidate() { changes++; asks++; if (!raf && active && !document.hidden) raf = requestAnimationFrame(frame); }
  function redrawShadow() { if (light?.on) { light.follow(); const a = light.ajar(); if (a !== ajarWas && pref.mode !== 'walk') { ajarWas = a; sunHours(); } } renderer.shadowMap.needsUpdate = true; invalidate(); }
  function setRes(v) { if (Math.abs(renderer.getPixelRatio() - v) > 0.01) renderer.setPixelRatio(v); }
  /* Zoomed out a lot, everything is small: while things move the picture has a few less pixels. Never changed while the view itself is moving (that would stutter), and sharp again as soon as all is still. */
  function farOff() { const s = scaleNow(); if (!s) { Q.far = 1; return; } const k = phone ? 0.6 : 1, a = 46 * k, b = 30 * k; Q.far = s < b * (Q.far < 0.75 ? 1.12 : 1) ? 0.7 : s < a * (Q.far < 1 ? 1.12 : 1) ? 0.84 : 1; }
  function frame(now) {
    raf = 0; let busy = false; const calm = asks === asksWas; asksWas = asks; const dt = Math.min(0.05, (now - Q.now) / 1000 || 0.016);
    for (const [k, t] of [...tweens]) { const u = clamp((now - t.t) / t.ms, 0, 1); t.fn(1 - (1 - u) ** 3); if (u >= 1) { if (tweens.get(k) === t) tweens.delete(k); t.done?.(); } else busy = true; }
    if (pref.mode === 'walk') {
      const p = cam.position;
      if (!pd.moved || pd.id === null) { look.yaw += look.vy; look.pitch = clamp(look.pitch + look.vp, -1.3, 1.3); look.vy *= 0.9; look.vp *= 0.9; if (Math.abs(look.vy) + Math.abs(look.vp) > 0.0004) busy = true; }
      let mx = 0, mz = 0; for (const k of keys) { const m = MOVE[k]; if (m) { mx += m[0]; mz += m[1]; } }
      if (mx || mz) { const l = (2.1 * dt) / Math.hypot(mx, mz), s = Math.sin(look.yaw), c = Math.cos(look.yaw); step((mx * c - mz * s) * l, (-mx * s - mz * c) * l); busy = true; }
      else if (goal) { const dx = goal.x - p.x, dz = goal.z - p.z, d = Math.hypot(dx, dz), l = Math.min(d, Math.min(3, 0.6 + d * 2.2) * dt); if (d < 0.06 || !step((dx / d) * l, (dz / d) * l)) goal = null; else busy = true; }
      doorsNear(p); strayT ||= setTimeout(stray, 200);
      if (!tweens.has('cam')) { const y = baseY(p.z, p.x) + EYE; if (Math.abs(y - p.y) > 0.002) { p.y += (y - p.y) * Math.min(1, dt * 12); busy = true; } cam.rotation.set(look.pitch, look.yaw, 0); }
    } else if (tweens.has('cam')) az = null; else { if (ctl.update()) busy = true; swivel(); backedOff(); }
    if (drag || pd.id !== null) busy = true;
    // Speed: while moving, if frames come in slower than about 42 a second, draw fewer pixels (never fewer than the floor), and creep back up a few times if it copes. Back to full sharpness as soon as it's still.
    if (Q.run) { const ms = now - Q.now; if (ms < 200) { Q.slow += ms; Q.n++; } if (Q.n >= 18) { const avg = Q.slow / Q.n; if (avg > 24 && maxDpr * Q.level > Q.floor) Q.level = Math.max(Q.floor / maxDpr, Q.level * 0.8); else if (avg < 18.5 && Q.level < 1 && Q.tries < 4) { Q.level = Math.min(1, Q.level * 1.25); Q.tries++; } Q.slow = Q.n = 0; } }
    Q.now = now; Q.run = busy; if (!busy) Q.slow = Q.n = 0;
    clearTimeout(sharpT); if (!busy || !Q.was) farOff(); Q.was = busy; setRes(busy || liveT ? Math.min(maxDpr * (busy ? Q.level : 1), Math.max(Math.min(1, maxDpr), maxDpr * Q.far)) : renderer.getPixelRatio()); clearTimeout(liveT); liveT = 0;
    if (SPLIT != null) floorBtn(); // up or down the stairs
    if (lampStep(dt)) busy = true; if (aroundStep(dt)) busy = true; if (showStep(dt)) busy = true; const same = calm && !busy; /* nothing but people, fire and smoke moves: walls, names and numbers are where they were */ if (!same) { seeThrough(); fadeNames(); } cam.updateMatrixWorld(); { const s = keyed && ready && scaleNow(); if (s && Math.abs(s / scaleWas - 1) > 0.001) { scaleWas = s; api.scaled?.(s); } } const burning = ready && fireStep(dt), blown = ready && cloths.length > 0 && windStep(dt, now), live = (ready && smokeStep(dt)) || burning || blown; if (live && !busy && ++liveN % (phone ? 10 : 4) === 0) changes++; /* mirrors keep up at an easier pace */ const wait = busy && ++mirrorN % (phone ? 3 : 2) ? true : reflect(); /* while the view moves, mirrors keep up at half pace */ { const w = ready && batch.step(now, !busy); clearTimeout(batchT); batchT = w && !live && !busy ? setTimeout(invalidate, w + 10) : 0; } if (pref.tarp && tarps?.step(now)) invalidate(); draw(); if (!same || (items[sel] && PERSON(items[sel]))) { drawGrips(); drawMarks(); } stats.frames++;
    if (!busy && !viewT && !same) viewT = setTimeout(keepView, 300);
    if (busy) invalidate(); else if (live) liveT = setTimeout(() => { if (!raf && active && !document.hidden) raf = requestAnimationFrame(frame); }, phone ? 26 : 22); // about 30 pictures a second, never more than it needs
    else if (wait) { if (!raf && active && !document.hidden) raf = requestAnimationFrame(frame); } else if (renderer.getPixelRatio() < maxDpr) sharpT = setTimeout(() => { if (!raf && active) { setRes(maxDpr); frame(performance.now()); /* all of it: side by side, another place's lamps may still be set */ } }, 160);
  }
  const stats = { frames: 0 };
  // Side by side, the buttons go together: state() is how this place's stand, same() sets them like another's
  let told = '', telling = false; const state = () => ({ m: pref.mode, was: pref.was || '', tool: ruler ? 'ruler' : pref.hand ? 'hand' : 'select', dims: !!pref.dims, tall: !!pref.tall, around: !!pref.around, full: !!pref.full, tarp: !!pref.tarp, ...(cloths.length ? { wtarp: !!pref.wallTarp, wkind: wallKind() } : {}), sun: { ...pref.sun }, shut: !!pref.sunShut });
  tell = () => { if (!beside || !keyed || !ready || trial || telling) return; telling = true; queueMicrotask(() => { telling = false; const s = state(), k = JSON.stringify(s); if (k === told) return; told = k; api.same?.(s); }); };
  function same(s) {
    if (!ready || trial || VIEW) return; told = JSON.stringify(s); const now = state(), check = (c, v) => $(c).setAttribute('aria-checked', v); pref.was = s.was;
    if (s.m !== now.m) setMode(s.m); if (s.tool !== now.tool) setTool(s.tool);
    if (s.dims !== now.dims) { pref.dims = s.dims; tools(); }
    if (s.tall !== now.tall) { pref.tall = s.tall; check('.h3-tall:not(.h3-around)', s.tall); walls(); }
    if (s.around !== now.around) { pref.around = s.around; check('.h3-around', s.around); surround(); }
    if (s.wtarp != null && now.wtarp != null && (s.wtarp !== now.wtarp || (s.wkind && s.wkind !== now.wkind))) { if (WRAPS[s.wkind]) { pref.wallKind = s.wkind; nameKind(s.wkind); } setWallTarp(s.wtarp); }
    if (s.tarp !== now.tarp) { flush(); setTarp(s.tarp); if (s.tarp) guess(); } if (s.full !== !!pref.full) { flush(); setFull(s.full); }
    if (s.shut !== now.shut) { pref.sunShut = s.shut; foldSun(); }
    if (s.sun && now.sun && JSON.stringify(s.sun) !== JSON.stringify(now.sun)) { const day = s.sun.day !== now.sun.day; Object.assign(pref.sun, s.sun, { on: now.sun.on }); if (s.sun.on !== now.sun.on) setSun(s.sun.on); else if (s.sun.on) { shine(); if (day) sunHours(); } }
    savePref();
  }
  // Lock scale: pixels to a meter where the camera is looking (0 while walking or looking inside something), and going to another place's
  let scaleWas = 1; const perM = (d) => lastH / (2 * Math.tan((cam.fov * Math.PI) / 360) * d), scaleNow = () => (pref.mode === 'walk' || into || !lastH ? 0 : perM(cam.position.distanceTo(ctl.target)));
  function setScale(s, glide) {
    if (!ready || !scaleNow()) return; const t = ctl.target, d0 = cam.position.distanceTo(t), d1 = clamp(perM(1) / s, ctl.minDistance, ctl.maxDistance), to = (d) => { cam.position.sub(t).setLength(d).add(t); ctl.update(); }; if (bound?.t && tweens.has('cam')) { bound.p.sub(bound.t).setLength(d1).add(bound.t); return; } /* on its way to a room: it arrives at that scale */ tweens.delete('cam'); strayed = true;
    if (glide && Math.abs(d1 / d0 - 1) > 0.01) bound = null, tween('cam', 320, (u) => to(d0 + (d1 - d0) * u)); else to(d1); invalidate();
  }
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h || (w === lastW && h === lastH)) return;
    const turned = lastW && (w > h) !== (lastW > lastH); if (performance.now() < steady && !small.matches) /* whatever is on screen stays at the same spot */ offMid = lift[0] + (w - lastW) / 2; lastW = w; lastH = h; renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); homeKey = ''; if (stop && ready) goStop(stop, true); tweens.delete('lift'); setLift(...liftGoal());
    if (turned && pref.mode !== 'walk') fly(overview(pref.mode, room), 400);
    if (ready) { cancelAnimationFrame(raf); raf = 0; asksWas = -1; /* the numbers and handles move too */ frame(performance.now()); } // same frame as the resize: no flash
  }

  /* ---------- Panel: list, edit, add ---------- */
  let steady = 0, offMid = 0 /* computer: how far the picture sits off the middle, so it holds still when the panel opens or closes with View and Edit */, lift = [0, 0], stop = 0, kind = '', optsOn = false; // phone. stop: how far up the sheet is. 0 away, 1 just the name and the quick buttons, 2 half, 3 all the way
  const shell = $('.h3'), wide = (v) => clamp(Math.round(v), 260, Math.max(260, Math.min(620, innerWidth * 0.55)));
  let keyed = true /* the keyboard is for this place */, beside = false /* side by side with others: the panel starts shut, and opening it there isn't remembered */, besideOpen = false; const gone = () => (beside ? !besideOpen : !!pref.gone);
  function panelSize() { shell.style.setProperty('--pw', (beside ? Math.min(wide(pref.pw || 320), Math.round(root.clientWidth * 0.62)) : wide(pref.pw || 320)) + 'px'); shell.classList.toggle('gone', gone()); panel.inert = pref.mode === 'walk' || (small.matches ? !stop : gone()); }
  { const edge = $('.h3-edge'); let from = null; // computer: drag the panel's edge, double-click for the normal width
    edge.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); from = { x: e.clientX, w: panel.offsetWidth }; edge.setPointerCapture(e.pointerId); shell.classList.add('sizing'); });
    edge.addEventListener('pointermove', (e) => { if (!from) return; pref.pw = wide(from.w + from.x - e.clientX); panelSize(); });
    const end = () => { if (!from) return; from = null; shell.classList.remove('sizing'); savePref(); }; edge.addEventListener('pointerup', end); edge.addEventListener('pointercancel', end);
    edge.addEventListener('dblclick', () => { pref.pw = 320; savePref(); panelSize(); }); small.addEventListener('change', panelSize); panelSize(); }
  function swap(html, dir = 1) {
    body.getAnimations().forEach((a) => a.cancel()); body.innerHTML = html; body.scrollTop = panel.scrollTop = 0;
    body.animate([{ opacity: 0, transform: `translateX(${dir * 14}px)` }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE });
  }
  /* Phone: a bar along the bottom, one short sheet at a time coming up out of it, and the picture centered in what is left. */
  const dock = $('.h3-tools'), opts = $('.h3-opts'), chips = $('.h3-rooms'), taking = (on) => { panel.classList.toggle('taking', on); dock.classList.toggle('taking', on); };
  let dockH = 0; new ResizeObserver(() => { const h = dock.offsetHeight; if (h !== dockH) { dockH = h; invalidate(); } }).observe(dock); // measured when it changes, not for every picture
  const quick = () => body.querySelector('.h3-quick'), resting = (h = dock.offsetHeight) => (flat.matches ? [62, h] : [66, h + 60]);
  function stopH(n) { if (!n) return 0; const most = panel.offsetHeight; if (n === 3 || flat.matches) return most; const half = Math.min(most, Math.round(lastH * (quick() ? 0.5 : 0.56))), q = n === 1 && quick(); return q ? Math.min(half, Math.round(q.getBoundingClientRect().bottom + body.scrollTop - panel.getBoundingClientRect().top + 10)) : half; }
  function cover() { // how much of the picture is behind something: top, bottom, right
    if (!small.matches || pref.mode === 'walk') return [0, 0, 0]; const [t, b] = resting(), d = dock.offsetHeight; if (trial) return [t, tryBox.offsetHeight + 10, 0];
    const el = stop ? panel : optsOn ? opts : pref.sun.on && !pref.sunShut ? sunBox : null; if (!el) return [t, b, 0]; if (flat.matches) return [t, b, el.offsetWidth];
    return [t, Math.max(b, d + (el === panel ? stopH(Math.min(stop, 2)) : el.offsetHeight + (el === sunBox ? 8 : 0))), 0];
  }
  const liftGoal = () => { const [t, b, x] = cover(); return [small.matches ? x / 2 : offMid, (b - t) / 2]; };
  const setLift = (x, y) => { lift = [x, y]; if (Math.abs(x) + Math.abs(y) > 0.5) cam.setViewOffset(lastW, lastH, x, y, lastW, lastH); else cam.clearViewOffset(); };
  function ui(now) { // after anything opens, closes or changes size
    const [a, b] = lift, [x, y] = liftGoal(); if (now || !ready) { tweens.delete('lift'); setLift(x, y); } else if (Math.abs(a - x) + Math.abs(b - y) > 0.5) tween('lift', 340, (k) => setLift(a + (x - a) * k, b + (y - b) * k)); else tweens.delete('lift');
    shell.classList.toggle('up', small.matches && !!(stop || optsOn)); const d = dock.offsetHeight; document.documentElement.style.setProperty('--h3-up', `${flat.matches ? d : pref.mode === 'walk' || trial ? d + 60 : cover()[1]}px`);
    for (const el of dock.querySelectorAll('[data-dock]')) { const k = el.dataset.dock; el.setAttribute('aria-pressed', k === 'show' ? optsOn : !!stop && kind === 'l' && pref.side === k); }
  }
  function goStop(n, still) {
    const q = !!quick(); if (n === 1 && !q) n = 2; stop = n; kind = q ? 'q' : 'l'; pref.sheet = n > 0; pref.list = n > 0 && !q; if (n > 1 && !q) pref.stop = n; if (!still) savePref(); if (n === 1) body.scrollTop = 0;
    const h = stopH(n); panel.style.setProperty('--vis', h + 'px'); panel.style.setProperty('--cut', Math.max(0, panel.offsetHeight - h) + 'px'); panel.classList.toggle('open', n > 0); panel.classList.toggle('peek', n === 1 && !flat.matches); $('.h3-grab').setAttribute('aria-expanded', n > 1); panelSize(); if (!still) ui();
  }
  function sheet(open) {
    if (!small.matches) { pref.sheet = open; savePref(); return; } if (open) showOpts(false); // an object opens as a strip, so the room stays in view; a list opens as far as it was last time
    goStop(!open ? 0 : quick() ? (stop && kind === 'q' ? stop : 1) : stop && kind === 'l' ? stop : pref.stop || 2);
  }
  function away() { if (sel || group.size) select(null); else if (stop) sheet(false); } // puts the sheet away and lets go of what was selected
  function showOpts(on) { if (on === optsOn) return; if (on) away(); optsOn = on; opts.classList.toggle('on', on); opts.inert = !on; ui(); }
  function dockTap(k) {
    if (k === 'show') { showOpts(!optsOn); return; } if (stop && kind === 'l' && pref.side === k && panel.dataset.view === 'list') { sheet(false); return; }
    if (sel || group.size) select(null); const was = pref.side; if (was !== k) listTop = 0; pref.side = k; showList(!stop ? 0 : k === 'add' ? 1 : -1); sheet(true);
  }
  function chip() { if (!small.matches) return; const b = chips.querySelector('.on'); if (b) chips.scrollTo({ left: b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2, behavior: ready ? 'smooth' : 'auto' }); }
  function fold() { // the same buttons, put where a thumb finds them: everything that changes what you see goes into Show
    const p = small.matches, one = (c) => $('.h3-' + c), sws = $('.h3-sws'); one('hand').querySelector('span').textContent = p ? 'Slide view' : 'Hand'; one('ruler').querySelector('span').textContent = p ? 'Measure' : 'Ruler'; if (p) pref.side = pref.side === 'add' ? 'add' : 'here';
    if (p) { opts.prepend(...['full', 'tall:not(.h3-around)', 'around', 'wcover', 'tarp', 'dims', 'lamps', 'hand'].map(one).filter(Boolean)); stage.append(one('clear')); if (one('floors')) stage.append(one('floors')); if (['Here now', 'To add'].includes(pref.cat)) pref.cat = 'All'; }
    else { sws.append(...['tarp', 'wcover', 'tall:not(.h3-around)', 'around', 'full'].map(one).filter(Boolean)); one('select').after(one('hand')); one('ruler').after(one('dims')); if (one('lamps')) one('sun').after(one('lamps')); dock.append(one('clear')); if (one('floors')) dock.append(one('floors')); stop = 0; optsOn = false; opts.classList.remove('on'); panel.classList.remove('open', 'peek'); }
  }
  small.addEventListener('change', () => { fold(); if (!small.matches) $('.h3-dropin').before(holdBox); tray(); panelSize(); if (panel.dataset.view === 'list') showList(0); else again(); if (small.matches && (sel || group.size)) goStop(1); ui(true); invalidate(); }); flat.addEventListener('change', () => { if (stop) goStop(stop); else ui(); });
  const roomOf = (o) => (ROOMS.find((r) => r.id !== 'kitchen' && inRoom(r, o.x, o.z)) || { n: out(o) ? 'Backyard' : 'Hall + closets' }).n;
  const ALL = Object.entries(CATALOG).flatMap(([cat, list]) => list.map((t) => ({ ...t, cat }))), CATS = Object.keys(CATALOG);
  const catOf = (o) => (ALL.find((t) => t.n === o.n) || ALL.find((t) => t.s === laidDown(o).s))?.cat || ({ sinkcounter: 'Appliances', upper: 'Storage', toilet: 'Other', tub: 'Other', vanity: 'Other', tvstandup: 'Decor' })[o.s] || 'Other';
  let query = '', listTop = 0;
  const wanted = (cat, ...words) => (pref.cat === 'All' || pref.cat === 'Here now' || pref.cat === 'To add' || pref.cat === cat) && found(query, ...words);
  const found = (q, ...words) => q.toLowerCase().replace(/\bscones?\b/g, 'sconce').replace(/minifridge/g, 'mini fridge').replace(/foose?ball/g, 'foosball').replace(/table tennis/g, 'ping pong').replace(/billiards?/g, 'pool').split(/\s+/).every((w) => words.join(' ').toLowerCase().includes(w));
  function rows() {
    const by = { name: ([, a], [, b]) => a.n.localeCompare(b.n), size: ([, a], [, b]) => b.w * b.d - a.w * a.d, room: ([, a], [, b]) => roomOf(a).localeCompare(roomOf(b)) || a.n.localeCompare(b.n) };
    return Object.entries(items).filter(([id, o]) => one(id) === id && (o.s !== 'tarp' || pref.tarp) && wanted(catOf(o), o.n, roomOf(o), catOf(o))).sort(by[pref.sort] || by.room).map(([id, o]) => `<div class="h3-row${shown(o) ? '' : ' off'}"><button type="button" class="h3-pick" data-id="${esc(id)}"><i style="background:${esc(o.c)}"></i><span><b>${esc(o.n)}</b><small>${esc(roomOf(o))} · ${o.w}″ × ${/mirror$/.test(o.s) ? o.h : o.d}″</small></span></button>`
      + (o.b ? '' : `<button type="button" class="h3-keep${o.k ? ' on' : ''}" data-keep="${esc(id)}" aria-pressed="${!!o.k}" aria-label="Keep ${esc(o.n)} when empty" title="Keep when empty">${PIN}</button>`) + '</div>');
  }
  let soldI = -1; // a TV or projector screen typed by its advertised size, like "65 in tv"
  const soldAt = (q) => { const n = ({ tv: 'TV ', screen: 'Projector screen ', tvstandup: 'Monitor ' })[q.s] + q.n + '"'; let i = ALL.findIndex((t) => t.n === n); if (i < 0) i = ALL.push({ n, s: q.s, w: q.w, d: q.d, h: q.h, c: q.s === 'screen' ? '#f4f4f1' : '#111111', y: q.s === 'tvstandup' ? 0 : Math.max(0, Math.round(58 - q.h / 2)), cat: 'Decor', made: 1 }) - 1; return i; };
  const part = () => (small.matches ? pref.side : { 'Here now': 'here', 'To add': 'add' }[pref.cat] || ''); // a phone has what is here and what can be added on two buttons of their own
  const cards = () => (part() === 'here' ? [] : ALL.map((t, i) => ((soldI >= 0 ? i === soldI : !t.made && wanted(t.cat, t.n, t.cat, LOOKS[t.s] || '')) ? `<button type="button" class="h3-card" data-t="${i}" title="Click to add, or drag into the room"><span class="h3-pic"></span><b>${esc(t.n)}</b><small>${t.w}″ × ${/mirror$/.test(t.s) ? t.h : t.d}″</small></button>` : '')).map((h, i) => [h, rank(ALL[i].n)]).filter(([h]) => h).sort((a, b) => a[1] - b[1]).map(([h]) => h));
  const rank = (n) => { const q = query.toLowerCase(), t = n.toLowerCase(); return !q ? 0 : t === q ? 0 : t.startsWith(q + ' ') ? 1 : t.startsWith(q) ? 2 : (' ' + t).includes(' ' + q) ? 3 : t.includes(q) ? 4 : 5; };
  function section(key, title, n, html) { const shut = !!pref.shut[key] && !query; return `<section class="h3-sec${shut ? ' shut' : ''}"><button type="button" class="h3-sh" data-shut="${key}" aria-expanded="${!shut}">${I('<path d="m6 9 6 6 6-6"/>', 16)}<span>${title} · ${n}</span></button><div class="h3-fold"><div>${html}</div></div></section>`; }
  function results(fade = true) { // what can be added, then what's in the apartment, both narrowed by the same search and filter
    const el = body.querySelector('.h3-results'); if (!el) return; planRows(); if (small.matches) tray(); const q = readSold(query); soldI = q ? soldAt(q) : -1; const a = part() === 'add' || (q && !small.matches) ? [] : rows(), b = cards();
    queueMicrotask(picked); const p = small.matches, order = `<div class="h3-sort" role="group" aria-label="Sort">${[['room', 'Room'], ['name', 'Name'], ['size', 'Size']].map(([k, t]) => `<button type="button" data-sort="${k}" class="${pref.sort === k ? 'on' : ''}">${t}</button>`).join('')}</div>`; // phone: beside the heading, so more objects show
    el.innerHTML = (b.length ? section('add', 'Add', b.length, `<div class="h3-cards">${b.join('')}</div>`) : '')
      + (a.length ? (p ? `<div class="h3-here">${order}` : '') + section('here', p ? 'Here' : 'In the apartment', a.length, (p ? '' : order) + a.join('')) + (p ? '</div>' : '') : '') || (small.matches && pref.side === 'here' ? `<p class="h3-none">${query || pref.cat !== 'All' ? 'Nothing here matches.' : 'Nothing here yet.'}</p><button type="button" class="btn" data-dock="add">Look in Add</button>` : '<p class="h3-none">Nothing matches. Use “My size or link” to add your own.</p>');
    body.querySelectorAll('.h3-cats button').forEach((c) => { const on = c.dataset.cat === pref.cat; c.classList.toggle('on', on); c.setAttribute('aria-pressed', on); }); const cat = body.querySelector('.h3-catbox b'); if (cat) cat.textContent = pref.cat;
    if (fade) el.animate([{ opacity: 0.2, transform: 'translateY(5px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: EASE }); pics();
  }
  /* Versions: different layouts of the whole place or of one room (chill backyard, party backyard), kept side by side. One of each is in use; what you change goes into it, saved when you switch away. */
  let saving = null;
  const readPlan = (v) => { let p; try { p = JSON.parse(v); } catch { return null; } return p && typeof p === 'object' && p.items && typeof p.items === 'object' ? { n: String(p.n || 'Plan').slice(0, 60), room: ROOMS.some((r) => r.id === p.room) ? p.room : '', at: +p.at || 0, items: p.items, ...(p.on && typeof p.on === 'object' ? { on: p.on } : {}) } : null; };
  const plans = () => Object.entries(api.plans()).filter(([, v]) => typeof v === 'string').map(([id, v]) => [id, readPlan(v)]).filter(([, p]) => p);
  const roomName = (id) => ({ living: 'Living room + kitchen' })[id] || ROOMS.find((r) => r.id === id)?.n || 'Whole place';
  const partOf = (id, o) => { if (!id) return true; const [a, b, c, d] = ROOMS.find((r) => r.id === id).r; return o.x > (id === 'back' && o.z < -1.85 ? -0.5 : a - 0.06) && o.x < c + 0.06 && o.z > b - 0.06 && o.z < d + 0.06; };
  function planPic(p) { // seen from above, front of the building on the right
    const [a, b, c, d] = p.room ? ROOMS.find((r) => r.id === p.room).r : ALLR, m = 0.12, l = Object.values(p.items).map(unpack).filter((o) => o && !o.hz && !OVER(o)).sort((u, v) => u.y + u.h - v.y - v.h);
    return `<svg viewBox="${b - m} ${a - m} ${d - b + 2 * m} ${c - a + 2 * m}" aria-hidden="true">${(p.room ? [ROOMS.find((r) => r.id === p.room)] : ROOMS.filter((r) => r.id !== 'kitchen')).map(({ r }) => `<rect class="rm" x="${r[1]}" y="${r[0]}" width="${r[3] - r[1]}" height="${r[2] - r[0]}"/>`).join('')}${l.map((o) => `<rect x="${rnd((-o.d * INCH) / 2)}" y="${rnd((-o.w * INCH) / 2)}" width="${rnd(o.d * INCH)}" height="${rnd(o.w * INCH)}" rx=".05" fill="${esc(o.c)}" transform="translate(${rnd(o.z)} ${rnd(o.x)}) rotate(${-o.r})"/>`).join('')}</svg>`;
  }
  function planRows() {
    verBar(); const el = body.querySelector('.h3-plans'); if (!el) return; if (query) { el.innerHTML = ''; return; } const l = plans().sort(([, a], [, b]) => b.at - a.at), shut = !!pref.shut.plans, on = inUse(api.plans()), d = asLive(api.plans(), on);
    el.innerHTML = `<section class="h3-sec${shut ? ' shut' : ''}"><div class="h3-planhead"><button type="button" class="h3-sh" data-shut="plans" aria-expanded="${!shut}">${I('<path d="m6 9 6 6 6-6"/>', 16)}<span>Versions · ${l.length}</span></button><button type="button" class="btn" data-act="savePlan">+ Version</button></div><div class="h3-fold"><div>${l.map(([id, p]) => { const now = on[p.room] === id, q = { ...p, items: { ...(now ? inPlan(p.room) : whatIn(d, id).items), ...common(p.room) } }; return `<div class="h3-plan" data-pid="${esc(id)}"><button type="button" class="h3-pick${now ? ' on' : ''}" data-plan="${esc(id)}" aria-pressed="${now}" title="${now ? 'In use' : 'Use this version'} · right-click to rename or delete"><i class="h3-planpic${p.room ? ' one' : ''}">${planPic(q)}</i><span><b>${esc(p.n)}</b><small>${esc(roomName(p.room))} · ${planCount(q, now)}</small></span></button><button type="button" class="btn icon h3-plandots" data-planmenu="${esc(id)}" aria-label="Rename or delete ${esc(p.n)}">${I('<circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/>')}</button></div>`; }).join('') || (small.matches ? '' : '<p class="h3-tip">Make different versions of the whole place or one room, like a chill backyard and a party backyard, and switch between them.</p>')}</div></div></section>`;
  }
  const verRoom = () => (room ? (room.id === 'kitchen' ? 'living' : room.id) : ''); let verWas = null;
  function verBar() { // the versions of the room you are looking at (or of the whole place), one tap each
    const el = $('.h3-vers'); if (VIEW || !el) return; const r = verRoom(), use = inUse(api.plans()), every = !r && pref.mode === 'over', l = plans().filter(([, p]) => every || p.room === r).sort(([, a], [, b]) => !!a.room - !!b.room || a.at - b.at), html = `<button type="button" data-ver="+" title="New version of ${esc(r ? roomName(r) : 'the whole place')}">+ Version</button>${l.map(([id, p]) => `<button type="button" data-ver="${esc(id)}" class="${id === use[p.room] ? 'on' : ''}" aria-pressed="${id === use[p.room]}">${esc(every && p.room ? `${roomName(p.room)}: ${p.n}` : p.n)}</button>`).join('')}`;
    shell.classList.toggle('vers', l.length > 0); if (el.dataset.h === r + html) return; el.dataset.h = r + html; const had = new Set([...el.children].map((b) => b.dataset.ver)); el.innerHTML = html; el.setAttribute('aria-label', `Versions of ${r ? roomName(r) : 'the whole place'}`);
    [...el.children].forEach((b, i) => { if (verWas !== null && b.dataset.ver !== '+' && !had.has(b.dataset.ver)) b.animate([{ opacity: 0, transform: 'translateY(8px) scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 240, delay: Math.min(i, 6) * 25, easing: EASE, fill: 'backwards' }); }); verWas = r;
    const a = el.querySelector('.on'); if (a) el.scrollLeft = a.offsetLeft - el.clientWidth / 2 + a.offsetWidth / 2;
  }
  const asLive = (all, on) => ({ on, all: { ...all, ...Object.fromEntries(Object.entries(on).map(([r, id]) => [id, JSON.stringify({ ...readPlan(all[id]), items: inPlan(r) })])) } }); // the versions in use, as they are right now
  const planCount = (p, now) => { const l = Object.values(p.items).filter(isPlaced).map(unpack).filter((o) => o && o.s !== 'tarp'), n = l.filter(PERSON).length, m = l.length - n; return `${now ? 'In use' : `${m} object${m === 1 ? '' : 's'}`}${n ? ` · ${n} ${n === 1 ? 'person' : 'people'}` : ''}`; }; // people are counted on their own, not as objects
  const isPlaced = (v) => typeof v === 'string' && !v.includes('"hz":');
  const inPlan = (where) => Object.fromEntries([...Object.entries(items), ...Object.entries(kept)].filter(([id, o]) => !LOCKED.has(id) && !stays(o) && partOf(where, o)).map(([id, o]) => [id, pack(o)]));
  /* Locked for all versions: it is in no version but in all of them, so switching leaves it alone. Its own chairs, what is in its drawers and what is held with it go along. */
  const stays = (o) => !!(o.av || [o.ft, o.di, o.hz].some((k) => k && (items[k] || kept[k])?.av)), common = (where) => Object.fromEntries([...Object.entries(items), ...Object.entries(kept)].filter(([id, o]) => !LOCKED.has(id) && stays(o) && partOf(where, o)).map(([id, o]) => [id, pack(o)]));
  function lockAll(id) {
    flush(); const on = !items[id].av, tv = armTvOf(id); if (tv) { items[tv].av = on ? 1 : ''; later(tv); } const l = Object.entries({ ...kept, ...items }).filter(([k, o]) => k === id || k === tv || o.ft === id || o.di === id);
    for (const [pid, p] of plans()) { const q = { ...p.items }; for (const [k, o] of l) if (on) delete q[k]; else if (!q[k] && partOf(p.room, o)) q[k] = pack({ ...o, av: '' }); if (!sameItems(q, p.items)) api.savePlan(pid, JSON.stringify({ ...p, items: q })); } // off: every version gets its own, where it is now
    change(id, { av: on ? 1 : '' }, true);
  }
  const USE = '@use', sameItems = (a, b) => { const k = (o) => Object.values(o).sort().join(); return k(a) === k(b); };
  function inUse(all) { let on; try { on = JSON.parse(all[USE]).on; } catch { /* none yet */ } return Object.fromEntries(Object.entries(on && typeof on === 'object' ? on : {}).filter(([r, id]) => readPlan(all[id])?.room === r)); } // part ('' is the whole place) -> the version of it you are in
  const roomsOf = ({ '': _, ...rooms }) => rooms;
  function bank(d, part) { // before leaving: what is here now goes into the version in use, or is kept as a new one if there is none
    if (!part) for (const r of Object.keys(roomsOf(d.on))) bank(d, r);
    const live = inPlan(part), id = d.on[part], p = id && readPlan(d.all[id]), on = part ? {} : { on: roomsOf(d.on) };
    if (p) { d.all[id] = JSON.stringify({ ...p, items: live, ...on }); return; } if (!Object.keys(live).length || Object.values(d.all).some((v) => { const q = typeof v === 'string' && readPlan(v); return q && q.room === part && sameItems(q.items, live); })) return;
    d.all['p' + newId().slice(1)] = JSON.stringify({ n: (part && readPlan(d.all[d.on['']])?.n) || 'Original', room: part, at: Date.now() - 1, items: live, ...on });
  }
  const linked = (v, as) => { const o = typeof v === 'string' && unpack(v); if (!o) return null; if (as[o.di]) o.di = as[o.di]; if (as[o.ft]) o.ft = as[o.ft]; if (as[o.hz]) o.hz = as[o.hz]; return pack(o); };
  function whatIn(d, id) { // a whole-place version keeps using its rooms' own versions, so a change to the chill backyard shows everywhere it is used
    const p = readPlan(d.all[id]); if (p.room) return { items: p.items, on: { ...d.on, [p.room]: id } }; const l = { ...p.items }, on = { '': id };
    for (const [r, k] of Object.entries(p.on || {})) { const q = readPlan(d.all[k]); if (!q || !r || q.room !== r) continue; on[r] = k; for (const [i, v] of Object.entries(l)) { const o = unpack(v); if (!o || partOf(r, o)) delete l[i]; } const as = Object.fromEntries(Object.keys(q.items).map((i) => [i, l[i] ? newId() : i])); for (const [i, v] of Object.entries(q.items)) l[as[i]] = linked(v, as); }
    return { items: l, on };
  }
  function goVersion(d, { items: want, on }, part) { // puts a version's objects here, and saves all of it as one step to undo
    const all = { ...kept, ...items }; want = Object.fromEntries(Object.entries(want).filter(([k]) => !all[k] || !stays(all[k]))); const there = new Set(Object.entries(all).filter(([k, o]) => !LOCKED.has(k) && !stays(o) && partOf(part, o)).map(([k]) => k)), patch = Object.fromEntries([...there].map((k) => [k, START[k] ? 'x' : null])), as = Object.fromEntries(Object.keys(want).map((k) => [k, all[k] && !there.has(k) ? newId() : k])); // it lives in another room now: this one gets a copy
    for (const [k, v] of Object.entries(want)) { const o = !LOCKED.has(k) && linked(v, as); if (o) patch[as[k]] = o; } if (Object.keys(items).filter((k) => !there.has(k)).length + Object.values(patch).filter((v) => v !== 'x' && isPlaced(v)).length > 250) { api.toast('That would be more than 250 objects'); return false; }
    if (pref.tarp && (!part || part === 'yard')) { // each version has its own tarps: one that never had any gets a guess that fits its furniture
      const l = [...Object.entries(items).filter(([k]) => !there.has(k)).map(([, o]) => o), ...Object.values(patch).filter((v) => v && v !== 'x' && isPlaced(v)).map(unpack)].filter(Boolean); if (!l.some((o) => o.s === 'tarp' && out(o))) for (const o of tarpsFor(l.filter((o) => !o.di), l.length)) patch[newId()] = pack(unpack(JSON.stringify(o)));
    }
    d.all[USE] = JSON.stringify({ on }); if (Object.values(d.all).reduce((n, v) => n + (typeof v === 'string' ? v.length : 0), 0) > 300000) { api.toast('Versions are full. Delete one first'); return false; }
    for (const k of Object.keys(patch)) if (patch[k] && patch[k] !== 'x' && all[k] && pack(all[k]) === patch[k]) delete patch[k]; const was = api.plans(), from = poses(); if (sel || group.size) select(null);
    for (const [k, v] of Object.entries(d.all)) if (was[k] !== v) api.savePlan(k, v); if (Object.keys(patch).length) api.save(patch); items = readItems(); if (!pref.full) setFull(true); sync(); glide(from, 420); outline(); redrawShadow(); results(false); verBar(); return true; // no message: it would sit on the versions while you flip between them
  }
  function usePlan(id) {
    const p = readPlan(api.plans()[id]); if (!p || VIEW) return; flush(); lookOut(true); const d = { all: { ...api.plans() } }; d.on = inUse(d.all); if (d.on[p.room] === id) return; if (Object.keys(d.on).length || Object.values(api.get()).some((v) => v)) bank(d, p.room); /* right after Reset there is nothing to keep */ goVersion(d, whatIn(d, id), p.room);
  }
  function startWith(part, bare) { // a new version: what is here now, or only what is built in, with everything else waiting in the holding zone
    const l = inPlan(part); if (!bare) return l; const mine = Object.keys(l).filter((k) => items[k] && !items[k].b && items[k].s !== 'tarp') /* nothing left to cover */, wait = awayOf(mine); for (const k of Object.keys(l)) if (!items[k]?.b) { if (wait.has(k)) l[k] = pack(wait.get(k)); else if (items[k]) delete l[k]; } return l;
  }
  function newPlan(n, part, bare) {
    flush(); lookOut(true); const d = { all: { ...api.plans() } }, id = 'p' + newId().slice(1), l = startWith(part, bare); d.on = inUse(d.all); bank(d, part); d.all[id] = JSON.stringify({ n, room: part, at: Date.now(), items: l, ...(part ? {} : { on: {} }) }); return goVersion(d, { items: l, on: part ? { ...d.on, [part]: id } : { '': id } }, part);
  }
  function planDo(id, what) {
    const p = readPlan(api.plans()[id]); if (!p) return; if (what === 'rename') showPlan(id);
    else if (what === 'drop') { const row = body.querySelector(`.h3-plan[data-pid="${CSS.escape(id)}"]`), go = () => { api.savePlan(id, null); planRows(); api.toast(`${p.n} deleted`, api.undo); }; if (!row) { go(); return; } const h = row.offsetHeight; row.style.overflow = 'hidden'; row.animate([{ height: h + 'px', opacity: 1 }, { height: 0, opacity: 0 }], { duration: 220, easing: EASE }).onfinish = go; }
  }
  function showPlan(id, part = '') { // name a new version, or rename one
    if (pref.mode !== 'top') setMode('top'); // the form is in the panel, which only Edit has
    const p = id && readPlan(api.plans()[id]); saving = { id: id || '', room: p ? p.room : part, bare: '' }; if (small.matches) pref.side = panel.dataset.side = 'here'; if (sel || group.size) select(null); if (gone()) $('.h3-fold-tab').click(); panel.dataset.view = 'plan'; if (small.matches) sheet(true);
    swap(`<div class="h3-head"><button type="button" class="btn icon" data-act="back" aria-label="Back to all objects">${I('<path d="m15 18-6-6 6-6"/>')}</button><h2>${p ? 'Rename version' : 'New version'}</h2></div><form class="h3-form h3-planform" novalidate><label><span>Name</span><input name="n" maxlength="60" autocomplete="off" value="${esc(p ? p.n : '')}" placeholder="${{ yard: 'Party backyard', '': 'Party place' }[saving.room] || 'Movie night'}"></label>${p ? '' : `<div><span class="h3-lab">Version of</span><div class="h3-cats" role="group" aria-label="Version of">${[['', 'Whole place'], ...ROOMS.filter((r) => r.id !== 'kitchen' && r.id !== 'hall').reverse().map((r) => [r.id, roomName(r.id)])].map(([k, t]) => `<button type="button" data-part="${k}" class="${k === saving.room ? 'on' : ''}" aria-pressed="${k === saving.room}">${t}</button>`).join('')}</div></div><div><span class="h3-lab">Start with</span><div class="h3-cats" role="group" aria-label="Start with">${[['', 'What’s here now'], ['1', 'Empty']].map(([k, t]) => `<button type="button" data-bare="${k}" class="${k ? '' : 'on'}" aria-pressed="${!k}">${t}</button>`).join('')}</div></div><p class="h3-tip h3-count"></p>`}<button class="btn primary">${p ? 'Save name' : 'Make version'}</button></form>`, 1);
    if (!p) counted(); if (!small.matches) { const n = body.querySelector('.h3-planform input'); n.focus({ preventScroll: true }); n.select(); }
  }
  function counted() { const n = Object.values({ ...inPlan(saving.room), ...common(saving.room) }).filter(isPlaced).length, m = Object.values(items).filter((o) => !o.b && !stays(o) && partOf(saving.room, o)).length, c = body.querySelector('.h3-count'), on = inUse(api.plans())[saving.room]; if (c) c.textContent = `${saving.bare ? (m ? `Starts empty, with your ${m} object${m === 1 ? '' : 's'} in the holding zone.` : 'Starts empty.') : `Starts with the ${n} object${n === 1 ? '' : 's'} here now.`} ${on ? `${readPlan(api.plans()[on]).n} stays as it is.` : n ? 'How it is now is kept too, as Original.' : ''}`; }
  body.addEventListener('submit', (e) => {
    const f = e.target.closest('.h3-planform'); if (!f) return; e.preventDefault(); e.stopImmediatePropagation(); const n = f.n.value.trim().slice(0, 60); if (!n) { f.n.focus(); return; } 
    if (saving.id) { const old = readPlan(api.plans()[saving.id]); if (old) { flush(); api.savePlan(saving.id, JSON.stringify({ ...old, n })); } showList(); planRows(); api.toast('Renamed', api.undo); return; }
    if (!newPlan(n, saving.room, saving.bare)) return; delete pref.shut.plans; savePref(); if (saving.bare) { delete pref.shut.hold; tray(); savePref(); } listTop = 0; query = ''; showList(); if (small.matches) sheet(!!saving.bare);
  }, true);
  /* Holding zone: what is yours but not placed yet, at the bottom of the panel. Each version has its own. What stood on a thing, its chairs and what is in its drawers wait with it. */
  const holdBox = $('.h3-hold'), inBox = (el, e) => { const b = el.getBoundingClientRect(); return b.width > 40 && e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom; };
  const kidsOf = (id) => Object.keys(kept).filter((k) => kept[k].hz === id), tops0 = () => Object.keys(kept).filter((k) => !kept[kept[k].hz]);
  function awayOf(ids, alone) { // id -> the object as it waits, with what it goes with
    const out = new Map(), load = new Map(ids.map((id) => [id, [...goWith([id], false).keys()].filter((k) => !items[k].b && !LOCKED.has(k) && (!alone || ids.includes(k)))])), under = new Set([...load.values()].flat());
    const take = (id) => { if (out.has(id)) return; out.set(id, { ...items[id], hz: '1' }); for (const k of load.get(id)) if (!out.has(k)) out.set(k, { ...items[k], hz: id }); }; ids.filter((id) => !under.has(id)).forEach(take); ids.forEach(take); return out;
  }
  function putAway(ids, where, alone) { // alone (Delete): only these, and what stood on them goes down to the floor
    ids = both(ids);
    ids = [...ids].filter((id) => items[id] && !items[id].b && !LOCKED.has(id)); if (trial) return; if (!ids.length) { api.toast(where ? `Nothing to move in ${where}` : 'That is built in, so it stays'); return; }
    flush(); if (!alone) lookOut(true); else if (ids.includes(into)) lookOut(); const l = awayOf(ids, alone), left = alone ? [...ridersOf(ids).keys()] : [], un = unfill([...l.keys()]), top = [...l].filter(([, o]) => o.hz === '1'); if (sel || group.size) select(null); for (const [k, o] of l) { nudge(k); delete items[k]; delete pend[k]; kept[k] = o; } for (const k of left) if (items[k]) sink(k);
    api.save({ ...un, ...Object.fromEntries(left.filter((k) => items[k]).map((k) => [k, pack(items[k])])), ...Object.fromEntries([...l].map(([k, o]) => [k, pack(o)])) }); if (pref.shut.hold && !alone) { delete pref.shut.hold; savePref(); } sync(); api.toast(top.length === 1 ? `${top[0][1].n} is in the holding zone` : `${l.size} objects are in the holding zone`, api.undo);
  }
  function wake(ids) { // out of the holding zone and back into the room, where they were
    const l = ids.flatMap((id) => [id, ...kidsOf(id)]); if (Object.keys(items).length + l.length > 250) { api.toast('That is the most objects this can hold (250)'); return null; } flush(); showAll(l.map((k) => kept[k]).find((o) => o.s === 'tarp' || PERSON(o)));
    for (const k of l) { items[k] = { ...kept[k], hz: '' }; delete kept[k]; } for (const k of l) { const o = items[k]; if (o.ft && !items[o.ft]) o.ft = ''; if (o.di && !chestOf(o)) { leaveDrawer(o); rest(o); } } return l;
  }
  function takeOut(id) { // a tap: where it was, or the middle of the room you are looking at
    const r = verRoom(), was = { ...kept[id] }, l = kept[id] && wake([id]); if (!l) return; sync(); const o = items[id];
    if (r && !partOf(r, o)) { const q = ROOMS.find((p) => p.id === r).r, load = new Map(l.slice(1).map((k) => [k, { ...items[k] }])); if (o.di) leaveDrawer(o); if (o.dr) unhook(o); Object.assign(o, (apt?.onSite || onSite)((q[0] + q[2]) / 2, (q[1] + q[3]) / 2)); rest(o); keepIn(o); sync(); place(id); makeRoom(id); follow(was, o, load); }
    const open = small.matches && pref.sheet; l.forEach(later); flush(); sync(); placed(id); if (open && tops0().length) { sheet(true); reveal(o); } // more to place: the strip stays up
  }
  let holdQ = ''; const seek = () => (small.matches ? (pref.side === 'here' ? query : '') : holdQ), sought = () => { const q = seek(); return tops0().filter((id) => !q || [id, ...kidsOf(id)].some((k) => found(q, kept[k].n, roomOf(kept[k]), catOf(kept[k])))); }; // a phone has one search for what is here and what is held
  holdBox.addEventListener('input', (e) => { if (!e.target.classList.contains('h3-holdfind')) return; e.stopPropagation(); const q = e.target.value.trim(); if (q && !holdQ) holdList.style.minHeight = holdList.offsetHeight + 'px'; else if (!q) holdList.style.minHeight = ''; holdQ = q; tray(); }); // the box keeps its height while you type
  function backAll() { const l = wake(sought()); if (!l) return; sync(); l.forEach(later); flush(); api.toast(`${l.length} object${l.length === 1 ? '' : 's'} put back`, api.undo); if (small.matches) sheet(false); }
  function dropKept(id) { const n = kept[id].n, l = [id, ...kidsOf(id)]; flush(); for (const k of l) delete kept[k]; api.save(Object.fromEntries(l.map((k) => [k, START[k] ? 'x' : null]))); tray(); api.toast(`${n} removed`, api.undo); }
  const holdList = holdBox.querySelector('.h3-holdlist'), holdMost = () => Math.max(60, panel.clientHeight - (holdBox.offsetHeight - holdList.offsetHeight) - 150); // 150: the search box above stays in view
  function holdSize() { if (small.matches || !pref.hh) holdList.style.maxHeight = ''; else holdList.style.maxHeight = clamp(pref.hh, 60, holdMost()) + 'px'; }
  { const edge = holdBox.querySelector('.h3-holdedge'); let from = null; // computer: drag the line above it, double-click for the normal height
    const to = (h) => { pref.hh = Math.round(clamp(h, 60, Math.min(holdMost(), Math.max(60, holdList.scrollHeight)))); holdSize(); };
    edge.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); from = { y: e.clientY, h: holdList.offsetHeight }; edge.setPointerCapture(e.pointerId); holdBox.classList.add('sizing'); });
    edge.addEventListener('pointermove', (e) => { if (from) to(from.h + from.y - e.clientY); });
    const end = () => { if (!from) return; from = null; holdBox.classList.remove('sizing'); savePref(); }; edge.addEventListener('pointerup', end); edge.addEventListener('pointercancel', end);
    edge.addEventListener('dblclick', () => { pref.hh = 0; savePref(); holdSize(); });
    edge.addEventListener('keydown', (e) => { const d = { ArrowUp: 24, ArrowDown: -24 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); to(holdList.offsetHeight + d); savePref(); });
    new ResizeObserver(holdSize).observe(panel); small.addEventListener('change', holdSize); }
  function tray() {
    if (VIEW) return; const by = { name: (a, b) => kept[a].n.localeCompare(kept[b].n), size: (a, b) => kept[b].w * kept[b].d - kept[a].w * kept[a].d, room: (a, b) => roomOf(kept[a]).localeCompare(roomOf(kept[b])) || kept[a].n.localeCompare(kept[b].n) }, q = seek(), l = sought().sort(by[pref.sort] || by.room), n = Object.keys(kept).length, el = holdList, shut = !!pref.shut.hold && !(q && small.matches);
    holdBox.classList.toggle('shut', shut); holdBox.classList.toggle('none', !n); const h = holdBox.querySelector('.h3-sh'); h.setAttribute('aria-expanded', !shut); h.lastElementChild.textContent = `${small.matches ? 'Holding' : 'Holding zone'} · ${q ? `${l.length} of ${tops0().length}` : n}`; const put = holdBox.querySelector('[data-act="backAll"]'); put.disabled = !l.length; put.textContent = q ? `Put ${l.length} back` : 'Put all back'; const all = holdBox.querySelector('[data-act="holdAll"]'); all.textContent = small.matches ? 'Hold all' : 'Move all here'; /* phone: the row above is called Here */ all.title = `Everything in ${room ? roomName(verRoom()) : 'the whole place'}`;
    const html = l.length ? `${l.length > 1 ? `<div class="h3-sort" role="group" aria-label="Sort">${[['room', 'Room'], ['name', 'Name'], ['size', 'Size']].map(([k, t]) => `<button type="button" data-sort="${k}" class="${(by[pref.sort] ? pref.sort : 'room') === k ? 'on' : ''}">${t}</button>`).join('')}</div>` : ''}${l.map((id) => { const o = kept[id], m = kidsOf(id).length; return `<div class="h3-row" data-hid="${esc(id)}"><span class="h3-holdgrip" aria-hidden="true">${I('<path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"/>', 18)}</span><button type="button" class="h3-pick" data-kept="${esc(id)}" title="Drag into the room, or click to put it back"><i style="background:${esc(o.c)}"></i><span><b>${esc(o.n)}</b><small>${m ? `with ${m} more` : `${o.w}″ × ${o.d}″`}</small></span></button><button type="button" class="h3-keep" data-unkeep="${esc(id)}" aria-label="Remove ${esc(o.n)}" title="Remove for good">${I('<path d="M6 6l12 12M18 6 6 18"/>', 16)}</button></div>`; }).join('')}` : q && n ? '<p class="h3-tip">Nothing held matches.</p>' : '<p class="h3-tip">Drag things here to keep them for later, then drag them back into the room.</p>';
    if (el.dataset.h === html) return; el.dataset.h = html; const at = new Map([...el.querySelectorAll('.h3-row')].map((r) => [r.dataset.hid, [r.offsetLeft, r.offsetTop]])); el.innerHTML = html; if (!ready || shut) return;
    [...el.querySelectorAll('.h3-row')].slice(0, 60).forEach((r) => { const a = at.get(r.dataset.hid), dx = a && a[0] - r.offsetLeft, dy = a && a[1] - r.offsetTop; if (!a) r.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 220, easing: EASE }); else if (dx || dy) r.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 240, easing: EASE }); });
  }
  const catFold = (l) => `<section class="h3-sec h3-catbox${pref.shut.cats === false ? '' : ' shut'}"><button type="button" class="h3-sh" data-shut="cats" aria-expanded="${pref.shut.cats === false}">${I('<path d="m6 9 6 6 6-6"/>', 16)}<span>Category</span><b></b></button><div class="h3-fold"><div><div class="h3-cats" role="group" aria-label="Category">${l.map((c) => `<button type="button" data-cat="${c}">${c}</button>`).join('')}</div></div></div></section>`; // closed until you open it
  function showList(dir = -1) {
    panel.dataset.view = 'list'; const top = listTop, p = small.matches, adding = p && pref.side === 'add', own = '<div class="h3-own"><button type="button" class="btn" data-act="own">+ My size or link</button><button type="button" class="btn" data-act="file">+ 3D file</button></div>'; panel.dataset.side = p ? pref.side : '';
    if (p) swap(`<input type="search" class="h3-find" placeholder="${adding ? 'Search things to add' : 'Search what is here'}" aria-label="Search objects" autocomplete="off" enterkeyhint="search" value="${esc(query)}">
      ${catFold(['All', ...CATS])}
      ${adding ? own : '<div class="h3-plans"></div>'}<div class="h3-results"></div>${adding ? '' : `<p class="h3-tip">${PIN} keeps an object showing when Furnished is off.</p>
      <button type="button" class="btn h3-reset" data-act="reset">Reset everything to how it was</button>`}`, dir);
    if (p && !adding) body.querySelector('.h3-results').after(holdBox); // phone: the holding zone is the next row of this list
    if (!p) swap(`<div class="h3-head"><h2>Objects</h2></div><input type="search" class="h3-find" placeholder="Search objects" aria-label="Search objects" autocomplete="off" value="${esc(query)}">
      ${catFold(['All', 'Here now', 'To add', ...CATS])}
      ${own}
      <div class="h3-plans"></div><div class="h3-results"></div><p class="h3-tip">${PIN} keeps an object showing when Furnished is off.</p>
      <button type="button" class="btn h3-reset" data-act="reset">Reset everything to how it was</button>`, dir);
    results(false); body.scrollTop = top;
  }
  body.addEventListener('scroll', () => { if (panel.dataset.view === 'list') listTop = body.scrollTop; }, { passive: true });
  const field = (k, label, v, extra = '') => `<label><span>${label}</span><input data-f="${k}" inputmode="text" autocomplete="off" value="${esc(v)}" title="Drag sideways to change, or click to type" ${extra}></label>`;
  const inch = (v) => `${rnd(v, 4)}″`, posX = (o) => inch(Math.round(((o.x - X0) / INCH) * 4) / 4), posZ = (o) => inch(Math.round(((o.z - Z0) / INCH) * 4) / 4);
  const turned = (o) => ({ w: o.h, h: o.w, y: Math.max(1, o.y + (o.h - o.w) / 2) }); // the same picture stood up or laid on its side, around its middle
  const wayRow = (o) => `<h3>Shape</h3><div class="h3-turn h3-pose">${['Portrait', 'Landscape'].map((n, i) => `<button type="button" class="btn" data-way="${i}" aria-pressed="${o.w !== o.h && i === +(o.w > o.h)}"${o.w === o.h ? ' disabled' : ''}>${n}</button>`).join('')}</div>`;
  const showWay = () => { const o = items[sel]; body.querySelectorAll('[data-way]').forEach((b) => { b.setAttribute('aria-pressed', o.w !== o.h && +b.dataset.way === +(o.w > o.h)); b.disabled = o.w === o.h; }); };
  const artRow = (o) => { const l = picsOf(o), n = ART[o.s]; return `<h3>${n > 1 ? `Pictures · ${l.length} of ${n}` : 'Picture'}</h3><div class="h3-photos">${l.map((p, i) => `<span><img src="/api/photo/${p}" alt="Picture ${i + 1}"><button type="button" data-unpic="${i}" aria-label="Take this picture out">×</button></span>`).join('')}${l.length < n || n === 1 ? `<button type="button" class="h3-addphoto" data-act="pic">${l.length && n === 1 ? 'Change' : '+ Photo'}</button>` : ''}</div><div class="h3-plink"><label class="h3-yt"><span>Or a link</span><input data-plink type="url" inputmode="url" autocomplete="off" enterkeyhint="go" placeholder="Link to a picture or a page"></label><button type="button" class="btn" data-act="plink">Add</button></div>`; };
  const gallery = (list, add) => `<div class="h3-photos">${list.map((p, i) => `<span><a href="${esc(p)}" target="_blank" rel="noopener noreferrer"><img src="${esc(p)}" alt="Reference photo ${i + 1}" loading="lazy" referrerpolicy="no-referrer"></a><button type="button" data-unphoto="${i}" aria-label="Remove this photo">×</button></span>`).join('')}${add && list.length < 4 ? '<button type="button" class="h3-addphoto" data-act="photo">+ Photo</button>' : ''}</div>`;
  body.addEventListener('error', (e) => { if (e.target.closest?.('.h3-photos')) e.target.closest('span')?.remove(); }, true); // a store that won't share its picture
  const SOLD = new Set(['tv', 'screen', 'tvstandup']), SWITCH = (o) => (o.m ? '' : o.s === 'screen' ? 'Rolled up' : o.s === 'projector' ? 'On the wall' : o.s === 'stove' ? 'Oven open' : o.s === 'utensildrawer' ? 'Drawer open' : o.s === 'minifridge' ? 'Door open' : o.s === 'cooler' ? 'Lid open' : DOORED.has(o.s) ? 'Doors open' : '');
  function flag(b) { openUp(sel, items[sel].f ? 0 : 1); b.setAttribute('aria-checked', !!items[sel].f); }
  function openUp(id, to) { // the shape moves between its two states
    const o = items[id], from = o.f ? 1 : 0, t = things.get(id); if (from === to) return; if (o.s === 'cooler' && to && ridersOf([id]).size) { api.toast('Take what is on the lid off first'); return; }
    if (o.s === 'projector') { const q = { ...o }; if (to) { if (!toWall(q)) { api.toast('No wall close enough'); return; } } else { q.f = 0; q.y = 0; const w = (q.r * Math.PI) / 180; q.x += Math.sin(w) * 0.2; q.z += Math.cos(w) * 0.2; rest(q); } change(id, { x: q.x, y: q.y, z: q.z, r: q.r, f: q.f }, true); fields(); }
    else {
      change(id, { f: to }, true); tween('flag' + id, 420, (k) => { const m = t.obj.children[0]; if (!m || !items[id] || k >= 1) return; const g = buildShape(o.s, o.w, o.h, o.d, o.c, howOf(items[id], clamp(from + (to - from) * k, 0.001, 1))); if (m.userData.own) m.geometry.dispose(); m.geometry = g; m.userData.own = true; if (!phone) renderer.shadowMap.needsUpdate = true; }, () => { const m = t.obj.children[0]; if (m?.userData.own) m.geometry.dispose(); t.key = ''; if (items[id]) sync(); });
    }
    if (sel === id) body.querySelector('[data-act="flag"]')?.setAttribute('aria-checked', !!items[id].f);
  }
  function drawerAt(o, at) { // which drawer a click landed on, or -1
    const n = drawersIn(o); if (!n || !at) return -1; const a = (o.r * Math.PI) / 180, u = at.x - o.x, v = at.z - o.z, x = u * Math.cos(a) - v * Math.sin(a), z = u * Math.sin(a) + v * Math.cos(a), y = at.y - baseOf(o) - o.y * INCH; return drawersOf(o).findIndex((q) => z > q.z - 0.012 && z < q.z + q.d * 0.7 && Math.abs(x - q.x) < q.w / 2 + 0.006 && y > q.y - 0.004 && y < q.y + q.h + 0.004);
  }
  function slide(id, to) { // drawers glide out and back in
    const t = things.get(id), from = pulled(items[id]); change(id, { dw: to || '' }, true); const goal = pulled(items[id]);
    tween('draw' + id, 380, (k) => { const m = t.obj.children[0], o = items[id]; if (!m || !o || k >= 1) return; const g = buildShape(o.s, o.w, o.h, o.d, o.c, [o.f, from.map((v, i) => v + (goal[i] - v) * k)]); if (m.userData.own) m.geometry.dispose(); m.geometry = g; m.userData.own = true; const D = from.map((v, i) => v + (goal[i] - v) * k); for (const n of inDrawersOf(id)) if (tuckIn(items[n], D)) things.get(n)?.obj.position.set(items[n].x, baseOf(items[n]) + items[n].y * INCH, items[n].z); if (!phone) renderer.shadowMap.needsUpdate = true; }, () => { const m = t.obj.children[0]; if (m?.userData.own) m.geometry.dispose(); t.key = ''; if (items[id]) sync(); });
    if (sel === id) { body.querySelector('[data-act="drawers"]')?.setAttribute('aria-checked', !!to); fields(); }
  }
  const seatMap = (o) => { const { seats: l, rest } = mapOf(o), pct = ([x, y, w, h]) => `left:${rnd(x * 100)}%;top:${rnd(y * 100)}%;width:${rnd(w * 100)}%;height:${rnd(h * 100)}%`, back = (s) => (s.at[1] < 0.01 ? 'b' : s.at[0] < 0.01 ? 'l' : 'r'); // seen from above, its long back at the top
    return `<div class="h3-seats" style="aspect-ratio:${rnd(o.w)}/${rnd(o.d)}">${rest.map((r) => `<span style="${pct(r)}"></span>`).join('')}${l.map((s, i) => (s.can ? `<button type="button" data-seat="${i}" data-side="${back(s)}" style="${pct(s.at)}" aria-pressed="${!!reclined(o)[i]}" aria-label="Recline seat ${i + 1}">${i + 1}</button>` : `<span style="${pct(s.at)}"></span>`)).join('')}</div>`; };
  function recline(id, to) { // seats tip back and their footrests come out, each on its own
    const o = items[id], t = things.get(id), was = { ...o }; to &= maskOf(o); if (!t || to === (o.rc || 0)) return;
    if (to & ~(o.rc || 0) && fits(o) && !fits({ ...o, rc: to })) { api.toast('No room to recline: a footrest would hit a wall'); return; }
    const sat = Object.keys(items).filter((k) => PERSON(items[k]) && items[k].f && shown(items[k]) && hosts(o, items[k])).map((k) => { const q = items[k], l = seatSpots(was, stature(q)); return [k, l.reduce((m, s, i) => (Math.hypot(s.x - q.x, s.z - q.z) + (s.alt && q.f !== s.f ? 1 : 0) < Math.hypot(l[m].x - q.x, l[m].z - q.z) + (l[m].alt && q.f !== l[m].f ? 1 : 0) ? i : m), 0)]; }), from = reclined(o);
    change(id, { rc: to || '' }, true); const goal = reclined(items[id]);
    for (const [k, i] of sat) { const q = items[k], l = seatSpots(items[id], stature(q)), s = l[i] || best(q, l.filter((x) => !x.alt), q.x, q.z); if (!s) continue; const old = q.f; takeSeat(q, s); place(k); if (old !== q.f) settleIn(k); later(k); }
    if (sat.length) { flush(); sync(); }
    tween('draw' + id, 520, (k) => { const m = t.obj.children[0], q = items[id]; if (!m || !q || k >= 1) return; const g = buildShape(q.s, q.w, q.h, q.d, q.c, [q.f, from.map((v, i) => v + (goal[i] - v) * k)]); if (m.userData.own) m.geometry.dispose(); m.geometry = g; m.userData.own = true; if (!phone) renderer.shadowMap.needsUpdate = true; }, () => { const m = t.obj.children[0]; if (m?.userData.own) m.geometry.dispose(); t.key = ''; if (items[id]) sync(); });
    if (sel === id) { fields(); outline(); }
  }
  function pull(h) { // a click on a drawer of the thing you have open or picked
    const o = h && items[h.id], i = o && (h.id === sel || h.id === into) ? drawerAt(o, h.at) : -1; if (i < 0) return false; slide(h.id, (o.dw || 0) ^ (1 << i)); return true;
  }
  const standable = (o) => !!o && !o.m && !o.b && (STANDS.has(o.s) || (o.s === 'onend' && !!o.vs));
  function standUp(id) { // on one end, or back on its feet
    const o = items[id]; if (!standable(o) || LOCKED.has(id)) return; const up = o.s !== 'onend', riders = up ? [...ridersOf([id]).keys()] : [], patch = { s: up ? 'onend' : o.vs, vs: up ? o.s : '', w: up ? o.h / folds(o.s) : o.h, h: up ? o.w : o.w * folds(o.vs), fc: '', sc: '', rc: '' }, q = { ...o, ...patch };
    if (stayIn(q)) Object.assign(patch, { x: q.x, z: q.z }); change(id, patch); if ((items[id].s === 'onend') !== up) return; // no room: it said so
    for (const k of riders) if (items[k]) { sink(k); place(k); later(k); } // what was on it goes down to the floor
    flush(); showEdit(0); const t = things.get(id), n = items[id]; tween('tip' + id, 460, (k) => { const m = t.obj.children[0]; if (!m) return; const a = (1 - k) * (up ? -1 : 1) * (Math.PI / 2), w = n.w * INCH, h = n.h * INCH, c = Math.cos(a), s = Math.sin(a); m.rotation.z = a; m.position.set((s * h) / 2, (c * h + Math.abs(s) * w - c * h) / 2, 0); if (!phone) renderer.shadowMap.needsUpdate = true; invalidate(); }, () => { const m = t.obj.children[0]; if (m) { m.rotation.z = 0; m.position.set(0, 0, 0); } redrawShadow(); });
  }
  const TURN = '<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>', quickRow = (l) => `<div class="h3-quick">${[...l, ['data-act="more"', 'More', '<path d="m6 15 6-6 6 6"/>']].map(([d, n, p]) => `<button type="button" ${d}>${I(p, 20)}<span>${n}</span></button>`).join('')}</div>`, // phone: what you do most, right under the name
    COPY = '<rect x="9" y="9" width="12" height="12" rx="2.5"/><path d="M5 15a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2"/>', HOLD = '<path d="M12 3v10"/><path d="m8 9 4 4 4-4"/><path d="M4 14v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4"/>', BIN = '<path d="M4 7h16"/><path d="M9 7V4h6v3"/><path d="m6 7 1 13h10l1-13"/>';
  function showEdit(dir = 1) {
    $('.h3-hint').classList.remove('on');
    const o = items[sel], v = items[scr()], p = small.matches, stuck = LOCKED.has(sel); panel.dataset.view = 'edit';
    swap(`<div class="h3-head"><button type="button" class="btn icon" data-act="done" aria-label="Back to all objects">${I('<path d="m15 18-6-6 6-6"/>')}</button>${p ? '<span class="h3-title">' : ''}<input class="h3-name" data-f="n" value="${esc(o.n)}" maxlength="60" aria-label="Name">${p ? '<div class="h3-fit" role="status"></div></span>' : ''}<button type="button" class="btn icon" data-act="zoom" aria-label="Zoom to it" title="Zoom to it (F)">${I('<path d="M4 9V4h5"/><path d="M20 9V4h-5"/><path d="M4 15v5h5"/><path d="M20 15v5h-5"/><circle cx="12" cy="12" r="2.5"/>')}</button></div>
      ${p ? quickRow([...(stuck || tied(sel) ? [] : [['data-turn="90"', 'Turn', TURN]]), ['data-act="copy"', 'Copy', COPY], ...(otherFloor(sel) ? [['data-act="floor"', items[sel].x > SPLIT ? 'Upstairs' : 'Downstairs', items[sel].x > SPLIT ? '<path d="M12 19V5"/><path d="m6 11 6-6 6 6"/>' : '<path d="M12 5v14"/><path d="m6 13 6 6 6-6"/>']] : []), ...(stuck || o.b ? [] : [['data-act="hold"', 'Hold', HOLD]]), ...(stuck ? [] : [['data-act="del" class="danger"', 'Delete', BIN]])]) : '<div class="h3-fit" role="status"></div>'}
      <p class="h3-getin" role="status"></p>
      ${LOCKED.has(sel) ? '<p class="h3-lock">Locked in its original place</p>' : tied(sel) ? '' : `${SOLD.has(o.s) && !o.m && !(o.s === 'tvstandup' && o.w / o.h > 1.7) ? `<h3>Screen size, as sold</h3><div class="h3-grid">${field('sold', 'Diagonal', inch(soldAs(o)))}</div>` : ''}
      ${CART(o) ? tvRow(sel) : ''}${ARM(o) ? `${armRow(sel)}<div hidden>` : ''}<h3>Size</h3><div class="h3-grid">${field('w', 'Width', inch(o.w))}${PERSON(o) ? '' : field('d', 'Depth', inch(o.d))}${field('h', 'Height', inch(tallOf(o)))}</div>
      <label class="h3-range h3-scale" title="Bigger or smaller, keeping its shape"><span>Scale</span><input type="range" data-scale min="25" max="300" step="5" value="${pctOf(sel)}" aria-label="Scale"><output>${pctOf(sel)}%</output></label>${ARM(o) ? '</div>' /* the mount is one size; the TV's is above */ : ''}
      ${PERSON(o) ? `<h3>Pose</h3><div class="h3-turn h3-pose">${[['stand', 'Stand'], ['sit', 'Sit'], ['lie', 'Lie down']].map(([k, t]) => `<button type="button" class="btn" data-pose="${k}" aria-pressed="${k === poseOf(o)}">${t}</button>`).join('')}</div><div class="h3-turn" hidden><button type="button" class="btn danger" data-act="burn">Walk into the fire</button></div>` : ''}
      ${o.s === 'freddy' && !o.m ? wardrobe(o) : ''}
      <h3>Position</h3><div class="h3-grid">${field('x', 'X · across', posX(o))}${field('y', 'Y · off floor', inch(o.y))}${field('z', 'Z · along', posZ(o))}</div>
      ${ARM(o) ? '' /* it turns on its arm */ : `<h3>Turn</h3><div class="h3-turn">${`<span class="h3-grid h3-deg"><input data-f="r" inputmode="text" autocomplete="off" value="${Math.round(o.r)}°" aria-label="Angle in degrees" title="Drag sideways to turn, or click to type"${o.dr ? ' disabled' : ''}></span>`}<button type="button" class="btn" data-turn="-15" aria-label="Turn left 15 degrees">${I('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/>')}</button><button type="button" class="btn" data-turn="90">90°</button><button type="button" class="btn" data-turn="15" aria-label="Turn right 15 degrees">${I('<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>')}</button>${(o.s === 'sectional' || o.s === 'patiosectional' || o.s === 'ldesk' || RECLINES.has(o.s)) && !o.m ? '<button type="button" class="btn" data-act="flip">Flip</button>' : ''}</div>`}`}
      ${PERSON(o) && !stuck ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.hp}" data-act="hp" title="On: they stay where they are and join in nothing"><span>Lock position</span><i></i></button>` : ''}
      ${STRUNG(o) ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${tied(sel)}" data-act="lk" title="Off: they can be moved and resized"><span>Locked in place</span><i></i></button>` : ''}
      ${o.s === 'shed' || o.s === 'tarp' ? `<h3>Transparency</h3><label class="h3-range"><input type="range" min="0" max="95" step="5" value="${o.t || 0}" aria-label="Transparency"><output>${o.t || 0}%</output></label>` : ''}
      ${o.m || o.s === 'freddy' ? '' : `<h3>${ARM(o) ? 'Mount color' : 'Color'}</h3>${colorRow('c', o.c, 'Color', o.s === 'joint' || o.s === 'joints' ? JOINTS : COLORS)}`}
      ${holds(o) ? `<h3>Holding</h3><div class="h3-turn h3-pose h3-hold">${OWN.map((q, i) => `<button type="button" class="btn" data-hold="${i}" aria-pressed="${i === +(o.jo || 0)}">${q ? q.n : 'Nothing'}</button>`).join('')}</div><div class="h3-paint${o.jo ? ' on' : ''}" data-kind="${o.jo || 0}"><div>${holdColors(o)}</div></div>` : ''}
      ${isLamp(v) ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!v.lo}" data-act="lamp"><span>${o.s === 'firepit' ? 'Fire lit' : o.s === 'hoop' ? 'LED strip on' : v.s === 'tv' ? 'Backlight on' : 'Light on'}</span><i></i></button>${o.s === 'firepit' ? '' : `<h3>Brightness</h3><label class="h3-range"><input type="range" data-dim min="5" max="100" step="5" value="${v.br || 100}" aria-label="Brightness"><output>${v.br || 100}%</output></label>${LEDDED(v) ? `<h3>${v.s === 'tv' ? 'Backlight color' : o.s === 'watertube' || o.s === 'rippler' ? 'Light color' : 'LED color'}</h3>${colorRow('jc', ledFor(v), 'LED color', LEDS)}` : ''}`}` : ''}
      ${o.s === 'watertube' && !o.m ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!o.rb}" data-act="rb" title="On: about as bright and wide as a real one. Off: brighter and wider"><span>Realistic ripples</span><i></i></button>${LOCKED.has(sel) || tied(sel) ? '' : tubeRow(o)}<h3>Casing</h3><div class="h3-turn h3-pose">${['Black fabric', 'Wood box', 'None'].map((n, i) => `<button type="button" class="btn" data-casing="${i}" aria-pressed="${i === +(o.cs || 0)}">${n}</button>`).join('')}</div>` : ''}
      ${o.s === 'frame' && !o.m ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.mu}" data-act="mu" title="LEDs behind white acrylic, moving to a beat"><span>Music lights</span><i></i></button>` : ''}
      ${o.s === 'frame' && !o.m && !tied(sel) && !LOCKED.has(sel) ? wayRow(o) : ''}
      ${isArt(o) ? artRow(o) : ''}
      ${isRippler(o) ? rippleRow(o) : ''}
      ${plays(v) ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!v.pj}" data-act="pj"><span>${v.s === 'tv' ? 'TV on' : 'Projector on'}</span><i></i></button>${v.s === 'tv' ? '' : `<p class="h3-shownote" role="status">${esc(showNote(sel))}</p>`}<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!show?.loud}" data-act="loud"><span>Sound</span><i></i></button><h3>Video</h3><label class="h3-yt"><span>YouTube link</span><input data-yt type="url" inputmode="url" autocomplete="off" enterkeyhint="go" placeholder="Playing The Room trailer" value="${v.yt ? 'https://youtu.be/' + v.yt : ''}"></label><div class="h3-turn"><button type="button" class="btn" data-act="yt0"${v.yt ? '' : ' hidden'}>Back to The Room trailer</button></div>` : ''}
      ${SWITCH(o) ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.f}" data-act="flag"><span>${SWITCH(o)}</span><i></i></button>` : ''}
      ${o.s === 'multigame' && !o.m ? `<h3>Game</h3><div class="h3-turn h3-pose">${['Foosball', 'Pool'].map((n, i) => `<button type="button" class="btn" data-game="${i}" aria-pressed="${i === +!!o.pl}" title="People near it play">${n}</button>`).join('')}</div>` : ''}
      ${o.s === 'plastic' && !o.m && o.w >= 40 && o.h >= 24 ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.bp}" data-act="bp" title="Sets up the cups. People near it play"><span>Beer pong</span><i></i></button>` : ''}
      ${PERSON(o) ? `<div class="h3-dance"${o.f ? ' hidden' : ''}><button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.da}" data-act="dance"><span>Dance</span><i></i></button><div class="h3-paint${o.da ? ' on' : ''}"><div><div class="h3-pose h3-fits">${DANCES.map((n, i) => `<button type="button" class="btn" data-dance="${i + 1}" aria-pressed="${i + 1 === o.da}">${n}</button>`).join('')}</div></div></div></div>` : ''}
      ${PERSON(o) && !o.m ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="false" data-act="bb" hidden><span>Play basketball</span><i></i></button>` : ''}
      ${RECLINES.has(o.s) && !o.m ? `<h3>Recline</h3>${seatMap(o)}<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${o.rc === maskOf(o)}" data-act="rc"><span>Recline every seat</span><i></i></button>` : ''}
      ${standable(o) ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${o.s === 'onend'}" data-act="stand" title="Stand it on one end to store it"><span>Stand on end</span><i></i></button>` : ''}
      ${drawersIn(o) ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.dw}" data-act="drawers"><span>Drawers open</span><i></i></button><p class="h3-shownote h3-stored" role="status"></p>` : ''}
      ${roomy(o) ? `<div class="h3-turn"><button type="button" class="btn" data-act="into">${I('<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>')} Look inside</button></div>` : ''}
      ${canSeat(o) ? ['fc', 'sc'].map((k) => `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o[k]}" data-act="${k}"><span>${k === 'fc' ? 'Fill with chairs' : 'Straighten chairs'}</span><i></i></button>`).join('') : ''}
      ${tableOf(sel) && !canSeat(o) ? '<div class="h3-turn"><button type="button" class="btn" data-act="lineup">Line up chairs</button></div>' : ''}
      ${seatOf(sel) ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!items[seatOf(sel)].un}" data-act="un"><span>Unlock chairs</span><i></i></button>` : ''}
      ${linkedTo(sel).length ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="true" data-act="link"><span>Moves with ${esc(linkedTo(sel).map((k) => items[k].n).join(', '))}</span><i></i></button>` : ''}
      ${o.b ? '' : `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.k}" data-act="keep"><span>Show when Furnished is off</span><i></i></button>`}
      ${stuck ? '' : `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.av}" data-act="av" title="The same one in every version: move it in one and it moves in all"><span>Lock for all versions</span><i></i></button>`}
      ${o.b || (isArt(o) && !o.i) ? '' : `<h3>Reference photos</h3>${gallery(photosOf(o.i), true)}`}
      ${o.u ? `<a class="btn h3-link" href="${esc(o.u)}" target="_blank" rel="noopener noreferrer">Open product page</a>` : ''}
      ${p ? '' : `<div class="h3-acts"><button type="button" class="btn" data-act="copy">Duplicate</button>${otherFloor(sel) ? `<button type="button" class="btn" data-act="floor">${otherFloor(sel)}</button>` : ''}${LOCKED.has(sel) || o.b ? '' : '<button type="button" class="btn" data-act="hold" title="Move to the holding zone, with what is on it">Hold</button>'}${LOCKED.has(sel) ? '' : '<button type="button" class="btn danger" data-act="del" title="Moves to the holding zone. Remove it there to get rid of it">Delete</button>'}</div>`}`, dir);
    outline();
  }
  const shows = (o, k) => ({ sold: () => inch(soldAs(o)), tv: () => inch(soldAs(items[tvOf(sel)] || { s: 'tv', w: 49, h: 28 })), h: () => inch(tallOf(o)), x: () => posX(o), z: () => posZ(o), r: () => `${Math.round(o.r) % 360}°` })[k]?.() ?? inch(o[k]);
  const showGap = () => { gapT = performance.now() + 1300; setTimeout(invalidate, 1350); }; // keeps the space around it showing for a moment
  const poseOf = (o) => ['stand', 'sit', 'lie', 'sit', 'lie'][o.f];
  const LEDS = ['#ffffff', '#ffb35c', '#ff3b30', '#ff7a1a', '#ffd60a', '#34d158', '#22d3ee', '#2f8bff', '#8b5cf6', '#ff4fa3'];
  const GLASS = ['#8fd0c8', '#3f7fb8', '#7a5cc0', '#d0588f', '#c4382a', '#e0893a', '#e3c23f', '#4f9a52', '#dfe7ea', '#2d2a2b'], holdColors = (o) => (OWN[o.jo] ? colorRow('jc', o.jc || OWN[o.jo].c, OWN[o.jo].n + ' color', +o.jo === 1 ? JOINTS : GLASS) : '');
  const COLORS = ['#f3f1ec', '#c9c2b4', '#8c8f86', '#474b55', '#1f2023', '#9a6b3f', '#c99c62', '#4f7a45', '#3d5a7c', '#b5483a'], colorRow = (k, v, name, l = COLORS) => `<div class="h3-colors">${l.map((c) => `<button type="button" data-${k}="${c}" style="background:${c}" aria-label="${name} ${c}"></button>`).join('')}<label class="h3-any" title="Any color"><input type="color" data-key="${k}" value="${esc(v)}" aria-label="${name}: any"></label></div>`;
  function wardrobe(o) { // Freddy's clothes: a whole outfit in one tap, or piece by piece
    const now = wearing(o); return `<h3>Hair</h3>${colorRow('hc', o.hc || HAIR, 'Hair color', HAIRS)}<h3>Outfit</h3><div class="h3-pose h3-fits">${OUTFITS.map((q, i) => `<button type="button" class="btn" data-fit="${i}" aria-pressed="${i === now.fit}">${q.n || q}</button>`).join('')}</div><h3>Top</h3><div class="h3-pose h3-fits">${TOPS.map((q, i) => `<button type="button" class="btn" data-top="${i}" aria-pressed="${i === now.top}">${q.n || q}</button>`).join('')}</div>${colorRow('c', o.c, 'Top color')}<h3>Bottoms</h3><div class="h3-pose h3-fits">${BOTTOMS.map((q, i) => `<button type="button" class="btn" data-bottom="${i}" aria-pressed="${i === now.bottom}">${q.n || q}</button>`).join('')}</div>${colorRow('bc', now.pants, 'Bottoms color')}<h3>Hat</h3><div class="h3-pose h3-fits">${HATS.map((q, i) => `<button type="button" class="btn" data-hat="${i}" aria-pressed="${i === (o.ha || 0)}">${q.n || q}</button>`).join('')}</div><button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${!!o.ve}" data-act="vest"><span>Hi-vis vest</span><i></i></button>`;
  }
  function hoopSwitch() { const b = body.querySelector('[data-act="bb"]'), c = b && sel && doers?.court(sel); if (!b) return; b.hidden = !c; b.setAttribute('aria-checked', !!c?.on); } // only next to a hoop or a basketball
  function danceBits() { const o = items[sel], b = body.querySelector('.h3-dance'); if (!b || !o) return; b.hidden = !!o.f; b.querySelector('[data-act]').setAttribute('aria-checked', !!o.da); b.querySelector('.h3-paint').classList.toggle('on', !!o.da); b.querySelectorAll('[data-dance]').forEach((q) => q.setAttribute('aria-pressed', +q.dataset.dance === o.da)); }
  function dance(ids, on) { flush(); for (const id of ids) if (!!items[id].da !== on) { items[id].da = on ? newDance() : ''; later(id); } flush(); }
  const dancers = () => [...group].filter((id) => PERSON(items[id]) && !items[id].f);
  function extras() { hoopSwitch(); danceBits(); // how it gets in, and what is in its drawers
    const o = sel && items[sel]; if (!o) return;
    { const p = body.querySelector('.h3-getin'), q = LOCKED.has(sel) || o.b || o.m || PERSON(o) || o.s === 'tarp' ? null : intoRoom(laidDown(o), whichRoom(o.x, o.z)); if (p) { p.textContent = q ? 'Getting it in: ' + q.text : ''; p.dataset.k = q?.k || ''; } }
    { const p = body.querySelector('.h3-stored'), l = p && inDrawersOf(sel).map((k) => items[k].n); if (p) p.textContent = l.length ? 'In the drawers: ' + l.join(', ') : o.dw ? 'Drag small things into an open drawer' : 'Click a drawer to open it'; }
  }
  function fields() { const o = sel && items[sel]; if (!o || panel.dataset.view !== 'edit') return; showFields(); showScale(); showWay(); showTv(); showArm(); showRipple(); showTube(document.activeElement?.matches?.('[data-tube]'));
    extras();
    if (RECLINES.has(o.s)) { const l = reclined(o); body.querySelectorAll('[data-seat]').forEach((b) => b.setAttribute('aria-pressed', !!l[b.dataset.seat])); body.querySelector('[data-act="rc"]')?.setAttribute('aria-checked', o.rc === maskOf(o)); }
    body.querySelector('[data-act="lamp"]')?.setAttribute('aria-checked', !items[scr()].lo); for (const k of ['fc', 'sc']) body.querySelector(`[data-act="${k}"]`)?.setAttribute('aria-checked', !!o[k]); body.querySelector('[data-act="un"]')?.setAttribute('aria-checked', !!items[seatOf(sel)]?.un); if (holds(o)) { body.querySelectorAll('[data-hold]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.hold === +(o.jo || 0))); const f = body.querySelector('.h3-paint'); if (f) { if (o.jo && f.dataset.kind !== String(o.jo)) { f.firstElementChild.innerHTML = holdColors(o); f.dataset.kind = o.jo; } f.classList.toggle('on', !!o.jo); f.inert = !o.jo; } const i = body.querySelector('.h3-any [data-key="jc"]'); if (i && o.jo && i !== document.activeElement) i.value = o.jc || OWN[o.jo].c; } if (LEDDED(items[scr()])) { const i = body.querySelector('.h3-any [data-key="jc"]'); if (i && i !== document.activeElement) i.value = ledFor(items[scr()]); } if (PERSON(o)) body.querySelectorAll('[data-pose]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pose === poseOf(o))); if (o.s === 'freddy') { const now = wearing(o); for (const [k, v] of [['fit', now.fit], ['top', now.top], ['bottom', now.bottom], ['hat', o.ha || 0]]) body.querySelectorAll(`[data-${k}]`).forEach((b) => b.setAttribute('aria-pressed', +b.dataset[k] === v)); body.querySelector('[data-act="vest"]')?.setAttribute('aria-checked', !!o.ve); for (const [k, v] of [['c', o.c], ['bc', now.pants], ['hc', o.hc || HAIR]]) { const i = body.querySelector(`.h3-any [data-key="${k}"]`); if (i && i !== document.activeElement) i.value = v; } } for (const [k, v] of [['sold', inch(soldAs(o))], ['w', inch(o.w)], ['d', inch(o.d)], ['h', inch(tallOf(o))], ['x', posX(o)], ['y', inch(o.y)], ['z', posZ(o)], ['r', Math.round(o.r) % 360 + '°']]) { const i = body.querySelector(`[data-f="${k}"]`); if (i && k === 'r') i.disabled = !!o.dr; if (i && i !== document.activeElement) i.value = v; } }
  function select(id, quiet) { // quiet: placed or dragged, so it is selected without opening its panel
    if (id && !(drag && pd.moved)) id = one(id);
    { const o = id && items[id]; if (o?.di && shutIn(o) && !looking()) slide(o.di, (items[o.di].dw || 0) | (1 << o.dn)); }
    if (id && items[id] && !here(items[id].x)) setFloor(items[id].x > SPLIT ? 'bottom' : 'top');
    if (pane) { pane = null; held(); if (id === null && !sel && !group.size) { showList(); if (small.matches) sheet(false); outline(); return; } }
    const view = panel.dataset.view; if (!group.size && id === sel && (quiet || (id === null) === (view !== 'edit'))) return; const was = sel || group.size; group.clear(); sel = id; held();
    if (id && quiet && view !== 'edit') { if (view !== 'list') showList(); if (small.matches) sheet(false); } else if (id) { showEdit(); if (small.matches) { sheet(true); reveal(items[id]); } } else if (was && ['edit', 'many'].includes(panel.dataset.view)) { showList(); if (small.matches) sheet(false); } outline(); }
  function selectMany(ids, quiet) {
    const list = [...new Set([...ids].map((id) => one(id)))].filter((id, i, l) => items[id] && shown(items[id]) && (l.length < 2 || !LOCKED.has(id))); if (list.length < 2) { select(list[0] || null); return; }
    const had = panel.dataset.view === 'many'; sel = null; group = new Set(list); held(); if (quiet && !had && panel.dataset.view !== 'edit') { if (panel.dataset.view !== 'list') showList(); if (small.matches) sheet(false); outline(); return; } showMany(had ? 0 : 1); if (small.matches) sheet(true); outline();
  }
  function showMany(dir) {
    $('.h3-hint').classList.remove('on'); panel.dataset.view = 'many';
    swap(`<div class="h3-head"><button type="button" class="btn icon" data-act="done" aria-label="Back to all objects">${I('<path d="m15 18-6-6 6-6"/>')}</button><h2>${group.size} objects</h2></div>${small.matches ? quickRow([['data-all="90"', 'Turn', TURN], ['data-act="copyMany"', 'Copy', COPY], ['data-act="holdMany"', 'Hold', HOLD], ['data-act="delMany" class="danger"', 'Delete', BIN]]) : ''}
      <p class="h3-tip">Drag any of them to move them all, the round handle to turn them as one, or the arrows to raise or lower them.${phone ? '' : ' Shift-click or Ctrl-click adds or removes one, here or in the objects list.'}</p><h3>Turn together</h3><div class="h3-turn"><button type="button" class="btn" data-all="-15" aria-label="Turn left 15 degrees">${I('<path d="M3 12a9 9 0 1 0 3-6.7"/><path d="M3 3v6h6"/>')}</button><button type="button" class="btn" data-all="90">90°</button><button type="button" class="btn" data-all="15" aria-label="Turn right 15 degrees">${I('<path d="M21 12a9 9 0 1 1-3-6.7"/><path d="M21 3v6h-6"/>')}</button></div>
      <h3>Up and down</h3><div class="h3-turn">${[-6, -1, 1, 6].map((v) => `<button type="button" class="btn" data-rise="${v}" aria-label="${v < 0 ? 'Down' : 'Up'} ${Math.abs(v)} inch${v % 6 ? '' : 'es'}">${v < 0 ? '↓' : '↑'} ${Math.abs(v)}″</button>`).join('')}</div>
      <button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${asOne(group)}" data-act="link"><span>Linked: always move together</span><i></i></button>
      ${dancers().length ? `<button type="button" class="h3-sw h3-kept" role="switch" aria-checked="${dancers().every((id) => items[id].da)}" data-act="danceall"><span>Dance</span><i></i></button>` : ''}
      ${small.matches ? '' : `<div class="h3-acts"><button type="button" class="btn" data-act="copyMany">Duplicate</button><button type="button" class="btn" data-act="holdMany" title="Move to the holding zone, with what is on them">Hold</button><button type="button" class="btn danger" data-act="delMany" title="Move to the holding zone. Remove them there to get rid of them">Delete</button></div>`}
      <div class="h3-picked">${[...group].map((id) => `<div class="h3-row"><button type="button" class="h3-pick" data-id="${esc(id)}"><i style="background:${esc(items[id].c)}"></i><span><b>${esc(items[id].n)}</b><small>${esc(roomOf(items[id]))}</small></span></button></div>`).join('')}</div>`, dir);
  }
  function turnMany(deg) { // around the middle of the group
    endSpin(); const g = bigBox(), set = wholeSet(), from = poses(); if (!g) return; const was = [...set.keys()].filter((id) => !fits(items[id])).length; if (turnSet(set, g, deg) > was) { turnSet(set, g, 0); outline(); api.toast('No room to turn them here: they would go through a wall'); return; } sync(); glide(from); for (const id of set.keys()) later(id); redrawShadow(); outline();
  }
  function pasteMany(list) {
    showAll();
    if (Object.keys(items).length + list.length > 250) { api.toast('That is the most objects this can hold (250)'); return; }
    const ids = list.map((q) => { const id = newId(); items[id] = { ...q, ...asNew(q), ft: '', b: 0, k: 0, x: clamp(q.x + 0.3, apt ? ALLR[0] : -5, apt ? ALLR[2] : 5), z: clamp(q.z + 0.3, -14, 14) }; if (q.dr) { unhook(items[id]); toWall(items[id]); } if (q.di) { leaveDrawer(items[id]); rest(items[id]); } return id; }); relink(ids); stayAll(ids); for (const id of ids) { const q = items[id]; if (PERSON(q) && q.f && q.y > 0.4 && !hostOf(q)) rise(q); } sync(); ids.forEach(later); flush(); selectMany(ids);
  }
  function relink(ids) { const to = new Map(); for (const id of ids) { const o = items[id], l = o.ln && ids.filter((k) => items[k].ln === o.ln).length; if (o.ln && !to.has(o.ln)) to.set(o.ln, l > 1 ? newId() : ''); } for (const id of ids) if (to.has(items[id].ln)) items[id].ln = to.get(items[id].ln); }
  function link(ids) { ids = [...ids].filter((id) => items[id] && !tied(id)); if (ids.length < 2) { api.toast('Locked things can’t be linked: unlock them first'); return; } flush(); const ln = newId(); for (const id of ids) { items[id].ln = ln; later(id); } flush(); again(); api.toast(`${ids.length} objects linked: they move together`, api.undo); }
  function unlink(ids) { const l = new Set([...ids].map((id) => items[id]?.ln).filter(Boolean)); if (!l.size) return; flush(); for (const id of Object.keys(items)) if (l.has(items[id].ln)) { items[id].ln = ''; later(id); } flush(); again(); api.toast('Unlinked', api.undo); }
  const again = () => { if (panel.dataset.view === 'edit' && sel) showEdit(0); else if (panel.dataset.view === 'many' && group.size) showMany(0); }, asOne = (ids) => { const ln = items[[...ids][0]]?.ln; return !!ln && [...ids].every((id) => items[id]?.ln === ln); };

  /* The right-click menu */
  let menuEl = null; function shutMenu() { const m = menuEl; if (!m) return; menuEl = null; m.style.pointerEvents = 'none'; m.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 110, easing: EASE, fill: 'forwards' }).onfinish = () => m.remove(); }
  function openMenu(e, list) { // [words, what it does, 'danger', 'note' or 'on' (the one picked), a page its link glyph opens]
    shutMenu(); const m = (menuEl = document.createElement('div')); m.className = 'h3-menu'; m.setAttribute('role', 'menu');
    for (const [t, fn, kind, href] of list) { const b = document.createElement(fn ? 'button' : 'p'); b.textContent = t; if (fn) { b.type = 'button'; b.setAttribute('role', 'menuitem'); b.className = kind || ''; b.addEventListener('click', () => { shutMenu(); fn(); }); } if (!href) { m.append(b); continue; } const row = document.createElement('div'), go = document.createElement('a'); row.className = 'h3-mrow'; go.href = href; go.target = '_blank'; go.rel = 'noopener noreferrer'; go.setAttribute('role', 'menuitem'); go.setAttribute('aria-label', `${t} on Amazon`); go.title = 'Open it on Amazon'; go.innerHTML = I('<path d="M14 4h6v6"/><path d="M20 4 10 14"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'); go.addEventListener('click', () => setTimeout(shutMenu)); row.append(b, go); m.append(row); }
    root.append(m); const w = m.offsetWidth, h = m.offsetHeight, x = Math.max(8, Math.min(e.clientX, innerWidth - w - 8)), y = e.clientY + h + 8 > innerHeight ? Math.max(8, e.clientY - h) : e.clientY; Object.assign(m.style, { left: x + 'px', top: y + 'px', transformOrigin: `${e.clientX - x}px ${e.clientY - y}px` });
    m.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 150, easing: EASE }); m.querySelector('button')?.focus({ preventScroll: true });
  }
  addEventListener('pointerdown', (e) => { if (menuEl && !menuEl.contains(e.target) && !(menuEl.dataset.walls && e.target.closest?.('.h3-wpick'))) shutMenu(); }, true);
  function wallMenu(b) { if (menuEl?.dataset.walls) { shutMenu(); return; } const r = b.getBoundingClientRect(); openMenu({ clientX: r.left, clientY: r.bottom + 6 }, Object.entries(WRAPS).map(([k, n]) => [`${n} · ${COSTS[k]}`, () => setWallKind(k), k === wallKind() ? 'on' : '', LINKS[k]])); menuEl.dataset.walls = 1; } addEventListener('blur', shutMenu); addEventListener('resize', shutMenu); addEventListener('wheel', shutMenu, { passive: true, capture: true });
  addEventListener('keydown', (e) => { if (!menuEl) return; if (e.key === 'Escape' || e.key === 'Tab') { e.preventDefault(); e.stopImmediatePropagation(); shutMenu(); return; } const l = [...menuEl.querySelectorAll('button, a')], i = l.indexOf(document.activeElement), d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); l[(i + d + l.length) % l.length].focus(); } e.stopImmediatePropagation(); }, true);
  { let at = null; // right-drag still slides the view: only a right click that stayed put opens it
    canvas.addEventListener('pointerdown', (e) => { at = e.pointerType === 'mouse' && e.button === 2 ? [e.clientX, e.clientY] : null; }, true);
    canvas.addEventListener('pointerup', (e) => { const p = at; if (e.button !== 2 || !p) return; at = null; if (Math.hypot(e.clientX - p[0], e.clientY - p[1]) > 5 || VIEW || trial || ruler || drag || carry) return;
      const h = hitItem(e); if (h && !group.has(h.id) && sel !== h.id) select(h.id, true); if (!h && !group.size) { if (pref.mode === 'walk') return; aim(e); let p = onPlane(YARD); if (!p || p.z > BACK) p = onPlane(0); roomMenu(e, p && roomAt(p.x, p.z, 0.1)?.id); return; } const ids = group.size ? [...group] : [sel]; if (!items[ids[0]] || LOCKED.has(ids[0])) return; const many = ids.length > 1, on = ids.some((id) => linkedTo(id).length);
      openMenu(e, [...(many && !asOne(ids) ? [['Link', () => link(ids)]] : []), ...(on ? [['Unlink', () => unlink(ids)]] : []), ...(!many && !on ? [['Shift-click more objects to link them']] : []), ...(ids.some((id) => PERSON(items[id]) && !items[id].f) ? [[ids.some((id) => items[id].da) ? 'Stop dancing' : 'Dance', () => { dance(ids.filter((id) => PERSON(items[id]) && !items[id].f), !ids.some((id) => items[id].da)); again(); }]] : []), ['Duplicate', () => (many ? pasteMany(both(ids).map((id) => items[id])) : copy())], ...(!many && otherFloor(ids[0]) ? [[otherFloor(ids[0]), () => toFloor(ids[0])]] : []), ...roomItem(roomAt(items[ids[0]].x, items[ids[0]].z, 0.1)?.id), ['Delete', () => (many ? removeMany() : remove(sel)), 'danger']]); }); }
  function removeMany() { const hard = [...group].filter((id) => items[id].b), soft = [...group].filter((id) => !items[id].b); if (!soft.length || trial) return removeHard(); if (!hard.length) return putAway(soft, '', true); group = new Set(hard); if (hard.length > 1) removeHard(); else if (hard.length) remove(hard[0]); putAway(soft, '', true); }
  function removeHard() { const ids = [...group]; if (ids.includes(into)) lookOut(); flush(); const l = ridersOf(ids), un = unfill(ids); for (const id of ids) { nudge(id); delete items[id]; delete pend[id]; } for (const k of l.keys()) sink(k); group.clear(); api.save(Object.fromEntries([...Object.entries(un), ...ids.map((id) => [id, START[id] ? 'x' : null]), ...[...l.keys()].map((k) => [k, pack(items[k])])])); sync(); held(); showList(); if (small.matches) sheet(false); outline(); api.toast(`${ids.length} objects deleted`, api.undo); }
  let clip = null; // Ctrl/Cmd+C, then V as many times as you like
  function reveal(o) { // phone: if the open sheet or the top buttons would cover it, bring it to the middle
    if (pref.mode === 'walk') return; v3.set(o.x, baseOf(o) + o.y * INCH, o.z).project(cam); const [x, y] = px(v3), [gx, gy] = liftGoal(), [t, b, right] = cover(), at = [x - gx + lift[0], y - gy + lift[1]]; if (at[1] < t + 70 || at[1] > lastH - b - 30 || at[0] < 40 || at[0] > lastW - right - 40) focusOn(o, true);
  }
  const placed = (id) => { select(id, true); const hit = clash(id), door = doorNote(id); if (hit) api.toast(`${items[id].n} overlaps ${hit}`); else if (door) api.toast(door); };
  function copy() { if (items[sel]) add({ ...withTv(sel), b: 0, ln: '' }); }
  const thumbs = new Map(); let snapR = null, snapT = 0, picN = 0, sight = null;
  function pics() { // small pictures of each template, drawn once by a second tiny renderer that is thrown away when idle. The ones you can see come first; the rest wait until the room stands still
    const todo = [...body.querySelectorAll('.h3-card')], run = ++picN; clearTimeout(snapT);
    const show = (el, src) => { const im = new Image(); im.src = src; im.alt = ''; im.draggable = false; el.firstChild.append(im); };
    const left = todo.filter((el) => { const src = thumbs.get(+el.dataset.t); if (src) show(el, src); return !src; });
    const seen = new Set(); sight?.disconnect(); sight = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) seen.add(e.target); else seen.delete(e.target); }); for (const el of left) sight.observe(el);
    const next = () => {
      if (run !== picN) return;
      const moving = Q.run || liveT || drag || pd.id !== null, first = left.findIndex((q) => seen.has(q)); if (left.length && first < 0 && moving) { if (snapR && performance.now() - snapR.t > 4000) { snapR.r.dispose(); snapR.r.forceContextLoss(); snapR = null; } setTimeout(next, 200); return; }
      const el = left.splice(Math.max(0, first), 1)[0]; if (!el) { sight.disconnect(); snapT = setTimeout(() => { snapR?.r.dispose(); snapR?.r.forceContextLoss(); snapR = null; }, 4000); return; }
      const t = ALL[+el.dataset.t];
      if (!snapR) { const q = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); q.setSize(168, 120, false); const s = new THREE.Scene(), l = new THREE.DirectionalLight('#fff', 2.2); l.position.set(-2, 4, 3); s.add(new THREE.HemisphereLight('#fff', '#998', 2), l); snapR = { r: q, s, c: new THREE.PerspectiveCamera(28, 1.4, 0.05, 50) }; }
      snapR.t = performance.now(); const g = buildShape(t.s, t.w, t.h, t.d, t.c, t.s === 'utensildrawer' ? 0.8 : undefined), m = new THREE.Mesh(g, itemMat); g.computeBoundingSphere(); const b = g.boundingSphere, { r: q, s, c } = snapR; s.add(m); c.position.set(b.center.x - b.radius * 1.9, b.center.y + b.radius * 1.7, b.center.z + b.radius * 3); c.lookAt(b.center); plain(() => q.render(s, c)); const src = q.domElement.toDataURL(); thumbs.set(+el.dataset.t, src); s.remove(m); g.dispose();
      show(el, src); sight.unobserve(el); seen.delete(el); setTimeout(next, moving ? 120 : seen.size ? 0 : phone ? 120 : 50);
    };
    setTimeout(next, ready ? 0 : 400);
  }
  /* Drag straight from the Objects panel into the room: a card adds a new one, a row moves the one that's there. With a finger, press and hold first (a quick swipe still scrolls, a tap still adds). */
  let hold = null, press = null, dropped = 0; const letUp = () => { clearTimeout(press?.t); press = null; };
  const pickUp = () => { const p = press; letUp(); if (!p || grabbed || !p.el.isConnected) return; hold = { ...p, long: true }; p.el.classList.add('lifted'); navigator.vibrate?.(12); };
  root.addEventListener('pointerdown', (e) => { const g = e.target.closest('.h3-holdgrip'), el = g ? g.nextElementSibling : e.target.closest('.h3-card, .h3-pick'), q = el?.dataset; if (!el || !(q.t || q.id || q.kept) || e.button || hold) return; const at = { el, x: e.clientX, y: e.clientY, pid: e.pointerId };
    if (e.pointerType === 'mouse' || g) { hold = at; return; }
    letUp(); if (!VIEW && e.isPrimary && !LOCKED.has(q.id)) press = { ...at, at: e.timeStamp, t: setTimeout(pickUp, 350) }; });
  for (const n of ['pointerdown', 'touchstart']) root.addEventListener(n, (e) => { if (carry?.long && e.pointerId !== hold?.pid) e.stopPropagation(); }, { capture: true, passive: true }); // a second finger does nothing while one is carrying
  root.addEventListener('contextmenu', (e) => { if (press || hold?.long) { e.preventDefault(); e.stopPropagation(); } }, true); // Android opens a menu on a long press
  addEventListener('pointermove', (e) => {
    if (press && e.pointerId === press.pid && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 8) e.timeStamp - press.at < 350 ? letUp() : pickUp(); // by the finger's own clock: a busy page fires the timer late
    if (!hold || e.pointerId !== hold.pid) return;
    if (!carry) {
      if (Math.hypot(e.clientX - hold.x, e.clientY - hold.y) < 7) return;
      const { t, id, kept: kid } = hold.el.dataset; if (LOCKED.has(id) || (kid && !kept[kid])) { hold = null; return; } if ((t || kid) && Object.keys(items).length >= 250) { hold = null; return; }
      showAll();
      root.classList.add('editing'); const ghost = document.createElement('div'); ghost.className = 'h3-ghost'; ghost.textContent = t ? ALL[+t].n : (kept[kid] || items[id]).n; document.body.append(ghost); document.body.classList.add('h3-carry');
      carry = { key: id ? facing(items[id])?.key || '' : '-', id: id || kid || newId(), kid, t: t && ALL[+t], was: id && { r: items[id].r, x: items[id].x, y: items[id].y, z: items[id].z, ...(PERSON(items[id]) ? { f: items[id].f, h: items[id].h, d: items[id].d } : {}) }, load: id ? goWith([id], false) : new Map(), ghost, long: hold.long };
    }
    const tuck = carry.long && small.matches, bar = tuck && inBox(dock, e);
    if (tuck || (carry.kid && !inBox(panel, e))) panel.classList.add('tucked'); // phone: the sheet steps aside so the whole room shows
    carry.ghost.style.transform = carry.long ? `translate(${e.clientX}px, ${e.clientY - 62}px) translateX(-50%)` : `translate(${e.clientX + 14}px, ${e.clientY + 10}px)`; // above a finger, beside a mouse
    const b = canvas.getBoundingClientRect(), over = e.clientX > b.left && e.clientX < b.right && e.clientY > b.top && e.clientY < b.bottom && !(tuck ? bar : inBox(panel, e)); carry.ghost.classList.toggle('in', over); carry.over = false; carry.tray = !carry.kid && !over && !items[carry.id]?.b && (tuck ? bar && !carry.t : inBox(holdBox, e)); holdBox.classList.toggle('over', carry.tray); if (tuck) { dock.classList.toggle('taking', bar); dock.classList.toggle('nope', !carry.tray && !carry.kid); } // the bar at the bottom: hold it, or change your mind
    if (!over) { putBack(); return; }
    aim(e); let p = onPlane(0); if (p && p.z < BACK - 0.06) p = onPlane(YARD); if (!p && into) p = new THREE.Vector3(items[into].x, 0, items[into].z); if (!p || p.distanceTo(cam.position) > 60) return;
    if (!items[carry.id]) { items[carry.id] = carry.kid ? { ...kept[carry.kid], hz: '' } : { b: 0, f: 0, u: '', m: '', r: 0, ...tpl(carry.t), k: 0 }; const o = items[carry.id]; if (o.di) leaveDrawer(o); if (o.dr) unhook(o); Object.assign(o, { ft: '', x: p.x, z: p.z }); sync(); }
    carry.over = true; const o = items[carry.id]; riding = new Set(PERSON(o) ? [] : [...carry.load.keys()].map((k) => items[k])); if (!(stows(o) || PERSON(o) || HANGS.has(o.s) || STACKS.has(o.s)) || !land(o, p.y)) { Object.assign(o, onSite(p.x, p.z)); } carry.raw = e.shiftKey; if (!carry.raw && ontoCart(carry.id, carry)) tweens.delete('face' + carry.id); else if (!carry.raw && !o.dr && !(PERSON(o) && o.f)) { if (!freed(o)) { settle(carry.id, carry); if (holders(o).some((q) => on(o, q))) lineUp(o, null); else if (HANGS.has(o.s) && o.y > 0.4) lineUp(o, null, o.r % 180 !== 0, o.r % 180 === 0); else snap(o, carry); } keepIn(o); fitWindow(o); lastFit(o, carry); } if (shapeKey(o) !== things.get(carry.id)?.key) sync(); place(carry.id); if (carry.load.size) follow(carry.was, o, carry.load); redrawShadow();
  });
  function putBack() { const o = items[carry.id]; if (!o) return; if (carry.was) { Object.assign(o, carry.was); follow(carry.was, o, carry.load); sync(); place(carry.id); redrawShadow(); } else { delete items[carry.id]; sync(); } }
  const roomItem = (id) => { if (!id || id === 'hall') return []; const r = id === 'kitchen' ? 'living' : id === 'all' ? '' : id; return [[`+ Version of ${r ? roomName(r) : 'the whole place'}`, () => showPlan('', r)]]; }, roomMenu = (e, id) => { const l = VIEW || trial ? [] : roomItem(id); if (l.length) openMenu(e, l); };
  root.addEventListener('contextmenu', (e) => { const b = e.target.closest?.('[data-room]'); if (!b || VIEW || pref.mode === 'walk') return; e.preventDefault(); roomMenu(e, b.dataset.room); }); // right-click a room, on its button or on its floor
  const planMenu = (e, id) => openMenu(e, [['Rename', () => planDo(id, 'rename')], ['Delete', () => planDo(id, 'drop'), 'danger']]);
  root.addEventListener('contextmenu', (e) => { const id = e.target.closest?.('.h3-plan')?.dataset.pid || e.target.closest?.('[data-ver]')?.dataset.ver; if (!id || id === '+' || VIEW || !api.plans()[id]) return; e.preventDefault(); planMenu(e, id); });
  holdBox.addEventListener('contextmenu', (e) => { const id = e.target.closest('.h3-row')?.dataset.hid; if (!id || !kept[id] || VIEW) return; e.preventDefault(); openMenu(e, [['Put back in the room', () => takeOut(id)], ['Remove', () => dropKept(id), 'danger']]); });
  const drop = (ok) => { letUp(); hold?.el.classList.remove('lifted'); hold = null; if (!carry) return; const c = carry; if (!ok || !c.over) putBack(); carry = null; held(); dropped = performance.now(); c.ghost.remove(); document.body.classList.remove('h3-carry'); holdBox.classList.remove('over'); panel.classList.remove('tucked'); dock.classList.remove('taking'); const open = c.kid && small.matches && pref.sheet; if (ok && c.tray) { if (!c.t) putAway([c.id]); else { const q = (room || ROOMS.find((r) => r.id === (OUT.has(c.t.s) ? 'yard' : 'living'))).r, o = { b: 0, f: 0, u: '', m: '', r: 0, ...tpl(c.t), k: 0, x: (q[0] + q[2]) / 2, z: (q[1] + q[3]) / 2, hz: '1' }; kept[c.id] = o; api.save({ [c.id]: pack(o) }); tray(); } } else if (ok && c.over && c.kid) { const was = kept[c.id], l = kidsOf(c.id), load = new Map(l.map((k) => [k, { ...kept[k], hz: '' }])); for (const [k, o] of load) { items[k] = { ...o }; delete kept[k]; } delete kept[c.id]; sync(); if (!c.raw || loose) makeRoom(c.id); follow(was, items[c.id], load); sync(); for (const k of [c.id, ...l]) later(k); flush(); placed(c.id); if (open && tops0().length) { sheet(true); reveal(items[c.id]); } } else if (ok && c.over) { const n = c.t && SEATS[c.t.n]; if (n) withSeats(c.id, n); else { const o = items[c.id], was = { ...o }, load = c.raw ? new Map() : ridersOf([c.id]); if (!c.raw || loose) makeRoom(c.id); follow(was, o, load); for (const k of [c.id, ...c.load.keys()]) later(k); if (!c.raw) takeTv(c.id); flush(); placed(c.id); } if (c.long && small.matches && sel && !group.size) select(sel); /* its strip, as after a tap */ } };
  const upped = (ok) => (e) => { if (press?.pid === e.pointerId) letUp(); if (hold?.pid === e.pointerId) drop(ok); }; addEventListener('pointerup', upped(true)); addEventListener('pointercancel', upped(false));
  const GUESS_H = { bed: 40, softbed: 43, sofa: 33, sectional: 33, consolesectional: 41, reclinesectional: 39, armchair: 33, patiosofa: 32, patiosectional: 33, patiochair: 32, chair: 34, table: 30, round: 30, desk: 29, rug: 0.5, dresser: 32, tv: 28, wallmirror: 36, roundmirror: 28 };
  function showOwn(pre = {}) {
    panel.dataset.view = 'own'; if (small.matches) { sheet(true); goStop(3); } // a form: all of it at once
    swap(`<div class="h3-head"><button type="button" class="btn icon" data-act="back" aria-label="Back to all objects">${I('<path d="m15 18-6-6 6-6"/>')}</button><h2>Your own object</h2></div><form class="h3-form" novalidate>
      <label class="wide"><span>Product link (optional)</span><span class="h3-url"><input name="u" type="url" placeholder="https://…" autocomplete="off"><button type="button" class="btn" data-act="lookup">Look up</button></span></label>
      <label class="wide"><span>Or paste the size from the page</span><input name="p" autocomplete="off" placeholder="84&quot;W x 38&quot;D x 33&quot;H"></label><p class="h3-msg" role="status"></p><div class="h3-got"></div>
      <label class="wide"><span>Name</span><input name="n" maxlength="60" autocomplete="off" placeholder="My couch, or 65 in TV"></label>
      <label class="wide"><span>Looks like</span><select name="s">${Object.entries(LOOKS).sort((a, b) => a[1].localeCompare(b[1])).map(([k, t]) => `<option value="${k}"${k === 'box' ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <div class="h3-grid"><label><span>Width</span><input name="w" autocomplete="off" placeholder="84″"></label><label><span>Depth</span><input name="d" autocomplete="off" placeholder="38″"></label><label><span>Height</span><input name="h" autocomplete="off" placeholder="33″"></label></div>
      <p class="h3-tip">Inches, or type 7'2" or 210 cm.</p><label class="h3-crow"><span>Color</span><input name="c" type="color" value="#8c8f86"></label><button class="btn primary" type="submit">Add to the room</button></form>`);
    got = []; showGot(); const f = body.querySelector('form'); f.c.addEventListener('input', () => { f.dataset.hue = '1'; }); for (const [k, v] of Object.entries(pre)) if (f[k]) f[k].value = v;
  }
  const say = (t, bad) => { const m = body.querySelector('.h3-msg'); if (m) { m.textContent = t; m.classList.toggle('bad', !!bad); } };
  let got = []; // photos for the object being added
  const showGot = () => { const g = body.querySelector('.h3-got'); if (g) g.innerHTML = `<label class="wide"><span>Reference photos</span></label>${gallery(got, true)}`; };
  async function mainColor(src) { // the product's own color: the most common one that isn't the backdrop
    const im = new Image(); im.src = src; await im.decode(); const c = document.createElement('canvas'), n = 72; c.width = c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#fff'; g.fillRect(0, 0, n, n); g.drawImage(im, 0, 0, n, n); const d = g.getImageData(0, 0, n, n).data, at = (x, y) => { const i = (y * n + x) * 4; return [d[i], d[i + 1], d[i + 2]]; };
    const back = [at(1, 1), at(n - 2, 1), at(1, n - 2), at(n - 2, n - 2)], bins = new Map(); let seen = 0;
    for (let y = 8; y < n - 8; y++) for (let x = 8; x < n - 8; x++) { const p = at(x, y); if (back.some((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < 34)) continue; seen++; const k = p.map((v) => v >> 5).join(), b = bins.get(k) || [0, 0, 0, 0]; b[0]++; for (let i = 0; i < 3; i++) b[i + 1] += p[i]; bins.set(k, b); }
    if (seen < 90) return ''; const b = [...bins.values()].sort((p, q) => q[0] - p[0])[0]; return '#' + [1, 2, 3].map((i) => Math.round(b[i] / b[0]).toString(16).padStart(2, '0')).join('');
  }
  async function jpeg(src) { // shrunk to 1000 pixels and under the size the site keeps
    const im = await createImageBitmap(src), k = Math.min(1, 1000 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k)); const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height);
    let blob; for (const q of [0.82, 0.6, 0.4]) { blob = await new Promise((f) => c.toBlob(f, 'image/jpeg', q)); if (blob.size < 390000) break; } return { blob, wide: im.width / im.height };
  }
  const keepPhoto = async (blob) => { const r = await fetch('/api/photo', { method: 'POST', headers: { 'content-type': 'image/jpeg' }, body: blob }), j = await r.json(); if (!r.ok) { api.toast(j.error || "Couldn't save the photo"); return ''; } return j.id; };
  async function hangPic(id, src) { // into the next empty frame; a single frame swaps the picture it had, and turns upright or sideways to match it
    const { blob, wide } = await jpeg(src), key = await keepPhoto(blob), o = items[id]; if (!key || !isArt(o)) return; const one = ART[o.s] === 1, patch = { pic: [...(one ? [] : picsOf(o)), key].slice(0, ART[o.s]).join(' ') };
    if (one && !tied(id) && Math.abs(Math.log(wide)) > 0.1 && Math.abs(Math.log(o.w / o.h)) > 0.05 && wide > 1 !== o.w > o.h) Object.assign(patch, turned(o));
    change(id, patch, true); if (sel === id && panel.dataset.view === 'edit') showEdit(0);
  }
  async function linkPic(b) {
    const id = sel, f = body.querySelector('[data-plink]'), u = f?.value.trim(); if (!u || b?.disabled) { f?.focus(); return; } if (!/^https?:\/\/\S+\.\S+/i.test(u)) { api.toast('Paste a full link, starting with https://'); return; } b.disabled = true; b.textContent = 'Adding';
    try { const r = await fetch('/api/picture', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: u.replace(/^http:/i, 'https:') }) }); if (!r.ok) { api.toast((await r.json().catch(() => ({}))).error || "Couldn't get that picture"); return; } await hangPic(id, await r.blob()); }
    catch { api.toast("Couldn't open that picture. Save it and use + Photo"); } finally { b.disabled = false; b.textContent = 'Add'; }
  }
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.matches?.('[data-plink]')) { e.preventDefault(); linkPic(body.querySelector('[data-act="plink"]')); } });
  const photoFile = $('.h3-photo');
  photoFile.addEventListener('change', async () => {
    const p = photoFile.files[0]; photoFile.value = ''; if (!p) return; const id = panel.dataset.view === 'edit' ? sel : '';
    try {
      if (photoFile.dataset.art) { if (id) await hangPic(id, p); return; }
      const { blob } = await jpeg(p), key = await keepPhoto(blob); if (!key) return; const link = '/api/photo/' + key; if (id) { if (items[id]) { change(id, { i: [...photosOf(items[id].i), link].slice(0, 4).join(' ') }, true); if (sel === id && panel.dataset.view === 'edit') showEdit(0); } }
      else { got = [...got, link].slice(0, 4); showGot(); const f = body.querySelector('.h3-form'), u = URL.createObjectURL(blob), col = await mainColor(u).catch(() => ''); URL.revokeObjectURL(u); if (col && f && !f.dataset.hue) f.c.value = col; }
    } catch { api.toast("Couldn't open that photo"); }
  });
  function fill(size, name) { const f = body.querySelector('.h3-form'); if (!f) return; if (name) { if (!f.n.value) f.n.value = name.slice(0, 60); if (f.s.value === 'box') f.s.value = Object.hasOwn(LOOKS, guessShape(name)) ? guessShape(name) : 'box'; } if (size) for (const k of ['w', 'd', 'h']) if (size[k] != null) f[k].value = size[k] + '″'; }
  async function lookup(btn) {
    const f = body.querySelector('.h3-form'), u = f.u.value.trim(); if (!/^https?:\/\/\S+\.\S+/i.test(u)) { say('Paste a full link, starting with https://', true); return; }
    btn.disabled = true; say('Reading the page…');
    try {
      const r = await fetch('/api/product', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ url: u.replace(/^http:/i, 'https:') }) }), j = await r.json();
      if (!f.isConnected) return; if (!r.ok) { say(j.error === 'bad link' ? "That link won't open. Paste the size instead." : j.error, true); return; } fill(j.size, j.name); if (j.photos?.length) { got = [...j.photos, ...got.filter((p) => p.startsWith('/api/'))].slice(0, 4); showGot(); if (j.pic && !f.dataset.hue) mainColor(j.pic).then((c) => { if (c && f.isConnected && !f.dataset.hue) f.c.value = c; }).catch(() => {}); }
      const miss = j.size && [['w', 'width'], ['d', 'depth'], ['h', 'height']].filter(([k]) => j.size[k] == null).map(([, t]) => t);
      if (j.size) say(miss.length ? `Found part of the size. Add the ${miss.join(' and ')}.` : j.size.sure ? 'Found the size. Check it, then add.' : 'Found a size, but check which number is which.', miss.length); else say('This store hides its sizes. Copy the size from the page and paste it above.', true);
    } catch { say("Couldn't reach that page. Paste the size instead.", true); } finally { btn.disabled = false; }
  }
  async function upload(f) {
    if (!f) return; if (!/\.glb$/i.test(f.name)) { api.toast('That needs to be a .glb file'); return; } if (f.size > 8e6) { api.toast('That file is over 8 MB. Try a lighter version'); return; }
    api.toast('Adding your 3D file…');
    try {
      const buf = await f.arrayBuffer(), m = await readModel(buf.slice(0)); if (m.tris > 400000) { api.toast('That model is too detailed to run smoothly (over 400,000 triangles)'); return; }
      const r = await fetch('/api/model', { method: 'POST', headers: { 'content-type': 'model/gltf-binary' }, body: buf }), j = await r.json(); if (!r.ok) { api.toast(j.error || "Couldn't save the file"); return; }
      models.set(j.id, Promise.resolve(m)); const big = Math.max(m.size.x, m.size.y, m.size.z), odd = big > 10 || big < 0.04, k = odd ? 36 / big : 1 / INCH, q = (v) => clamp(rnd(v * k, 4), 0.5, 400);
      add({ n: f.name.replace(/\.glb$/i, '').replace(/[_-]+/g, ' ').slice(0, 60) || 'My model', s: 'box', w: q(m.size.x), d: q(m.size.z), h: q(m.size.y), c: '#b9a078', m: j.id });
      api.toast(odd ? "Added, but the file's size looked wrong. Set the real size in the panel" : 'Added. Check the size in the panel');
    } catch { api.toast("Couldn't open that 3D file"); }
  }
  file.addEventListener('change', () => { upload(file.files[0]); file.value = ''; });
  root.addEventListener('click', (e) => { const b = e.target.closest('.h3-wpick'); if (b) wallMenu(b); });
  root.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b || performance.now() - dropped < 60) return; const d = b.dataset;
    if (d.dock) dockTap(d.dock); else if (small.matches && d.tool === 'sun' && pref.sun.on && (stop || optsOn)) { away(); showOpts(false); } // the sun is on, but behind the sheet: this brings it back
    else if (small.matches && d.tool && d.tool === (ruler ? 'ruler' : pref.hand ? 'hand' : '')) setTool('select'); // the same button again puts it down
    else if (d.tool === 'dims') { pref.dims = !pref.dims; savePref(); tools(); } else if (d.tool === 'clear') { rules = []; tools(); } else if (d.tool === 'sun') { if (small.matches) { away(); showOpts(false); } setSun(!pref.sun.on); } else if (d.tool === 'lamps') allLamps(); else if (d.tool) { if (small.matches && d.tool === 'ruler') { away(); showOpts(false); } setTool(d.tool); }
    else if (d.sun === 'fold') { pref.sunShut = !pref.sunShut; savePref(); foldSun(); } else if (d.sun) play(!playing); else if (d.day) { pref.sun.day = d.day; savePref(); shine(); sunHours(); } else if (d.sunat) { play(false); pref.sun.min = +d.sunat; savePref(); shine(); }
    else if (d.m) setMode(d.m); else if (d.room) { goRoom(d.room); if (beside && keyed) api.room?.(room?.id || 'all'); }
    else if (b.classList.contains('h3-around')) { pref.around = !pref.around; b.setAttribute('aria-checked', pref.around); savePref(); surround(); }
    else if (d.floor) setFloor(d.floor);
    else if (b.classList.contains('h3-tall')) { pref.tall = !pref.tall; b.setAttribute('aria-checked', pref.tall); savePref(); walls(); }
    else if (b.classList.contains('h3-tarp')) { flush(); setTarp(!pref.tarp); if (pref.tarp) guess(); }
    else if (b.classList.contains('h3-wtarp')) setWallTarp(!pref.wallTarp);
    else if (b.classList.contains('h3-full')) { flush(); setFull(!pref.full); }
    else if (d.unpic) { change(sel, { pic: picsOf(items[sel]).filter((_, i) => i !== +d.unpic).join(' ') }, true); showEdit(0); }
    else if (d.unphoto) { const n = +d.unphoto; if (panel.dataset.view === 'own') { got = got.filter((_, i) => i !== n); showGot(); } else { change(sel, { i: photosOf(items[sel].i).filter((_, i) => i !== n).join(' ') }, true); showEdit(0); } }
    else if (b.classList.contains('h3-fold-tab')) { if (beside) besideOpen = !besideOpen; else { pref.gone = !pref.gone; savePref(); } panelSize(); }
    else if (b.classList.contains('h3-grab')) { if (!grabbed) { if (stop === 1 || stop === 3) goStop(2); else if (quick()) goStop(1); else sheet(false); } }
    else if (d.id && (e.shiftKey || e.ctrlKey || e.metaKey) && !into) { const now = new Set(chosen()); if (!shown(items[d.id])) setFull(true); now.has(d.id) ? now.delete(d.id) : now.add(d.id); if (now.size === 1 && panel.dataset.view === 'list') select([...now][0], true); else selectMany(now, panel.dataset.view === 'list'); } // Shift: pick as many as you click
    else if (d.id) { const o = items[d.id]; if (!shown(o)) setFull(true); select(d.id); if (!small.matches) inSight(o); }
    else if (d.keep) { const o = items[d.keep]; const t = armTvOf(d.keep); if (t) { items[t].k = o.k ? 0 : 1; later(t); } change(d.keep, { k: o.k ? 0 : 1 }, true); marks(); }
    else if (d.kept) takeOut(d.kept); else if (d.unkeep) dropKept(d.unkeep);
    else if (d.sort) { pref.sort = d.sort; savePref(); results(!holdBox.contains(b)); tray(); }
    else if (d.shut) { const s = b.closest('.h3-sec'), on = s.classList.toggle('shut'); pref.shut[d.shut] = on; b.setAttribute('aria-expanded', !on); savePref(); }
    else if (d.plan) usePlan(d.plan);
    else if (d.planmenu) planMenu(e, d.planmenu);
    else if (d.ver) { if (d.ver === '+') showPlan('', verRoom()); else usePlan(d.ver); }
    else if (d.bare != null) { saving.bare = d.bare; body.querySelectorAll('[data-bare]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); counted(); }
    else if (d.cover != null) setCover(d.cover);
    else if (d.part != null) { saving.room = d.part; body.querySelectorAll('[data-part]').forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); }); counted(); }
    else if (d.all) turnMany(+d.all);
    else if (d.seat) recline(sel, (items[sel].rc || 0) ^ (1 << d.seat));
    else if (d.act === 'rc') recline(sel, items[sel].rc === maskOf(items[sel]) ? 0 : 15);
    else if (d.pose) setPose(d.pose);
    else if (d.fit) { change(sel, putOn(items[sel], 'outfit', +d.fit), true); settleIn(sel); fields(); }
    else if (d.top || d.bottom) { const p = putOn(items[sel], d.top ? 'top' : 'bottom', +(d.top || d.bottom)); if (Object.keys(p).length) { change(sel, p, true); settleIn(sel); fields(); } }
    else if (d.hat) { change(sel, { ha: +d.hat }, true); settleIn(sel); fields(); }
    else if (d.hold) { if (+d.hold !== +(items[sel].jo || 0)) change(sel, { jo: +d.hold || '', jc: '' }, true); fields(); }
    else if (d.jc) { change(scr(), { jc: d.jc }, true); fields(); }
    else if (d.act === 'burn') { if (burns?.on(sel)) burns.back(sel); else burns?.start(sel); burnField(); outline(); }
    else if (d.act === 'floor') toFloor(sel);
    else if (d.act === 'stand') standUp(sel);
    else if (d.act === 'hp') { change(sel, { hp: items[sel].hp ? '' : 1 }, true); again(); body.querySelector('[data-act="hp"]')?.focus({ preventScroll: true }); }
    else if (d.act === 'lk') { change(sel, { lk: tied(sel) ? 2 : '' }, true); again(); body.querySelector('[data-act="lk"]')?.focus({ preventScroll: true }); }
    else if (d.act === 'dance') { dance([sel], !items[sel].da); danceBits(); }
    else if (d.act === 'danceall') { const l = dancers(), on = !l.every((id) => items[id].da); dance(l, on); b.setAttribute('aria-checked', on); }
    else if (d.dance) { change(sel, { da: +d.dance }, true); danceBits(); }
    else if (d.act === 'bp') { change(sel, { bp: items[sel].bp ? '' : 1 }, true); b.setAttribute('aria-checked', !!items[sel].bp); }
    else if (d.act === 'bb') { change(sel, { bb: b.getAttribute('aria-checked') === 'true' ? 2 : 1 }, true); hoopSwitch(); }
    else if (d.act === 'link') { if (sel) unlink([sel]); else if (asOne(group)) unlink(group); else link(group); }
    else if (d.way) { const o = items[sel]; if (o.w !== o.h && +d.way !== +(o.w > o.h)) change(sel, turned(o), true); fields(); }
    else if (d.wave) { change(sel, { wp: +d.wave || '' }, true); showRipple(); }
    else if (d.ripper) { change(sel, { rp: +d.ripper || '' }, true); showRipple(); }
    else if (d.game) { change(sel, { pl: +d.game || '' }, true); body.querySelectorAll('[data-game]').forEach((q) => q.setAttribute('aria-pressed', q === b)); }
    else if (d.casing) { change(sel, { cs: +d.casing || '' }, true); body.querySelectorAll('[data-casing]').forEach((q) => q.setAttribute('aria-pressed', q === b)); }
    else if (d.act === 'rb') { change(sel, { rb: items[sel].rb ? '' : 1 }, true); b.setAttribute('aria-checked', !items[sel].rb); }
    else if (d.act === 'mu') { const o = items[sel], on = !o.mu; change(sel, { mu: on ? 1 : '', ...(o.c === (on ? '#b98a55' : '#2d1c15') ? { c: on ? '#2d1c15' : '#b98a55' } : {}) }, true); b.setAttribute('aria-checked', on); fields(); } // the light box has a dark frame, unless you gave it a color of your own
    else if (d.tv) setTv(sel, +d.tv);
    else if (d.swing) setArm(armOf(sel), d.swing === 'flat' ? { an: 0, ae: 0 } : { an: +d.swing, ae: 0 });
    else if (d.act === 'pj') runShow(scr(), !items[scr()].pj);
    else if (d.act === 'loud') { theShow().sound(!show.loud); showFields(); }
    else if (d.act === 'yt0') { change(scr(), { yt: '' }, true); showFields(); }
    else if (d.act === 'av') { lockAll(sel); b.setAttribute('aria-checked', !!items[sel].av); }
    else if (d.act === 'lamp') switchLamps([scr()], !!items[scr()].lo);
    else if (d.act === 'vest') { change(sel, { ve: items[sel].ve ? '' : 1 }, true); settleIn(sel); fields(); }
    else if (d.rise) liftMany(+d.rise);
    else if (d.turn) change(sel, { r: (items[sel].r + +d.turn + 360) % 360 }); else if (d.c || d.bc || d.hc) { change(sel, d.c ? { c: d.c } : d.bc ? { bc: d.bc } : { hc: d.hc }); if (items[sel].s === 'freddy') fields(); }
    else if (d.cat) { pref.cat = d.cat; const box = b.closest('.h3-catbox'); if (box) { box.classList.add('shut'); pref.shut.cats = true; box.querySelector('.h3-sh').setAttribute('aria-expanded', false); } savePref(); results(); if (query && body.querySelector('.h3-none')) { query = ''; body.querySelector('.h3-find').value = ''; results(); } } /* nothing in this filter matches the search: show the filter itself */ else if (d.t) { const had = e.shiftKey ? chosen() : [], id = add(tpl(ALL[+d.t])); if (id && had.length) selectMany([...had, id], true); } // Shift: one more for every click, and all of them stay selected
    else if (d.act) ({ zoom: () => { if (small.matches) focusOn(items[sel]); else zoomTo(items[sel]); }, fc: () => { tableSwitch(sel, 'fc'); b.setAttribute('aria-checked', !!items[sel]?.fc); }, sc: () => { tableSwitch(sel, 'sc'); b.setAttribute('aria-checked', !!items[sel]?.sc); }, drawers: () => slide(sel, items[sel].dw ? 0 : 2 ** drawersIn(items[sel]) - 1), savePlan: () => showPlan('', small.matches ? verRoom() : ''), more: () => goStop(stop === 1 ? 2 : 1), feedback: () => document.getElementById('fb-open')?.click(), done: () => (sel || group.size ? select(null) : showList()), back: () => showList(), own: () => showOwn(), file: () => file.click(), photo: () => { photoFile.dataset.art = ''; photoFile.click(); }, pic: () => { photoFile.dataset.art = 1; photoFile.click(); }, plink: () => linkPic(b), lookup: () => lookup(b), flip: () => change(sel, { f: items[sel].f ? 0 : 1 }), lineup: () => { const t = tableOf(sel); if (t) lineChairs(t); }, flag: () => flag(b), copy, copyMany: () => pasteMany(both(group).map((id) => items[id])), delMany: removeMany, del: () => remove(sel), hold: () => putAway([sel]), holdMany: () => putAway(group), holdAll: () => putAway(Object.keys(items).filter((k) => partOf(verRoom(), items[k])), room ? roomName(verRoom()) : 'the whole place'), backAll, reset,
      into: () => lookInto(sel), out: () => lookOut(), un: () => { const t = seatOf(sel); if (t) { unlockChairs(t); b.setAttribute('aria-checked', !!items[t].un); } }, keep: () => { const v = items[sel].k ? 0 : 1; b.setAttribute('aria-checked', !!v); if (!v && !pref.full) { pref.full = true; savePref(); $('.h3-full').setAttribute('aria-checked', true); } change(sel, { k: v }, true); } })[d.act]?.();
  });
  const tpl = ({ n, s, w, d, h, c, y, f, t }) => ({ n, s, w, d, h, c, y: apt ? apt.ceilY(s, y) : y, ...(f ? { f } : {}), ...(t ? { t } : {}) }); // f: starts open, t: see-through
  const chosen = () => (group.size ? [...group] : sel ? [sel] : []);
  function picked() { const l = new Set(chosen()); body.querySelectorAll('.h3-row > .h3-pick[data-id]').forEach((b) => { b.classList.toggle('on', l.has(b.dataset.id)); b.setAttribute('aria-pressed', l.has(b.dataset.id)); }); }
  function marks() { body.querySelectorAll('.h3-row').forEach((r) => { const id = r.querySelector('.h3-pick').dataset.id, o = items[id], k = r.querySelector('.h3-keep'); if (!o) return; r.classList.toggle('off', !shown(o)); k?.classList.toggle('on', !!o.k); k?.setAttribute('aria-pressed', !!o.k); }); }
  function reset() { if (!Object.values(api.get()).some((v) => v)) { api.toast('Nothing has been changed yet'); return; } flush(); const was = api.plans(), d = { all: { ...was } }; d.on = inUse(d.all);
    if (Object.keys(d.on).length) { if (d.on['']) bank(d, ''); else for (const r of Object.keys(d.on)) bank(d, r); d.all[USE] = JSON.stringify({ on: {} }); for (const [k, v] of Object.entries(d.all)) if (was[k] !== v) api.savePlan(k, v); } // the versions in use keep what they had, and none is in use any more
    api.save(Object.fromEntries(Object.keys(api.get()).map((k) => [k, null]))); items = readItems(); sync(); showList(0); verBar(); api.toast('Back to how it was', api.undo); }
  function inSight(o) { // picked from the list: the view stays put, unless it is out of the picture; then it slides over without zooming
    if (pref.mode === 'walk') return; v3.set(o.x, baseOf(o) + o.y * INCH, o.z).project(cam); if (Math.abs(v3.x) > 0.96 || Math.abs(v3.y) > 0.96 || v3.z > 1) focusOn(o, true); }
  function focusOn(o, keep) { if (pref.mode === 'walk') return; const t = new THREE.Vector3(o.x, 0, o.z), d = cam.position.clone().sub(ctl.target); if (d.length() > 9 && !keep) d.setLength(9); fly({ p: t.clone().add(d), t }); }
  function zoomTo(o) { // close enough to work on it, from the side you were already looking from
    if (pref.mode === 'walk') return; const t = new THREE.Vector3(o.x, baseOf(o) + (o.y + hOf(o) / 2) * INCH, o.z), d = cam.position.clone().sub(ctl.target); d.setLength(clamp(Math.max(o.w, o.d, o.h) * INCH * 3.4, 1.6, 9)); fly({ p: t.clone().add(d), t }, 520);
  }
  /* Scale: 100% is the size it has in the list of things to add, or else the size it had when this page first showed it. */
  const size0 = new Map(), asSold = (o) => SOLD.has(o.s) && !o.m, bulkOf = (o) => (PERSON(o) ? tallOf(o) : asSold(o) ? soldAs(o) : o.s === 'watertube' || o.s === 'rippler' ? Math.sqrt(o.w * o.d) : Math.cbrt(o.w * o.d * o.h)); // how low a tube hangs isn't its size
  function pctOf(id) { const o = items[id], t = !asSold(o) && !o.m && ALL.find((q) => q.s === o.s && q.n === o.n); if (!size0.has(id)) size0.set(id, bulkOf(o)); return Math.round((100 * bulkOf(o)) / (t ? bulkOf({ ...o, w: t.w, d: t.d, h: t.h, f: PERSON(o) ? 0 : o.f }) : size0.get(id))); }
  function tubeRow(o) { const q = tubeAt(o); return `<h3>Tube height</h3><label class="h3-range" title="Moves the tube. The lights stay where they are"><input type="range" data-tube min="${q.lo.toFixed(1)}" max="${q.hi.toFixed(1)}" step="0.1" value="${q.v.toFixed(1)}" aria-label="Tube height"><output class="h3-tubeup">${inch(Math.round(q.v))}</output></label><p class="h3-tubesay">${tubeSay(o)}</p>`; }
  function tubeSay(o) { const p = tubePlan(o), g = Math.round(p.gap / INCH), b = tubeLook(g).gain, spots = (p.hl * 0.6) / p.gap > 1; return `${g}″ below the lights. ` + (g === TUBE_GAP ? 'Move it to change the ripples.' : g < TUBE_GAP ? `About ${b.toFixed(1)}× as bright as at ${TUBE_GAP}″, with bigger lines.` : `About ${Math.round((1 - b) * 20) * 5}% dimmer than at ${TUBE_GAP}″, with smaller lines.`) + (spots ? ' Expect bright spots under the lights.' : ''); }
  /* The ripple projector's own settings */
  const RIP = { hang: ['How low it hangs', (o) => [8, Math.max(60, o.h), o.h, 0.5], (v) => inch(Math.round(v * 2) / 2)], rz: ['Ripple size', (o) => [60, 200, o.rz || 100, 5], (v) => v + '%'], rs: ['Ripple speed', (o) => [0, 200, o.rs === '' || o.rs === undefined ? 100 : o.rs, 5], (v) => (v ? v + '%' : 'Frozen')], away: ['Distance from the wall', () => { const q = ripples().track(sel); return q ? [q.lo, q.hi, q.v, 0.5] : null; }, (v) => `${(v / 12).toFixed(1)} ft`] };
  function rippleRow(o) {
    const fixed = LOCKED.has(sel) || tied(sel); return `<p class="h3-shownote h3-ripsay" role="status">${esc(ripples().say(sel))}</p><div class="h3-waves"${ripples().hasWave(sel) ? '' : ' hidden'}><h3>What it lights</h3><div class="h3-turn h3-pose">${['Just the wave', 'Whole picture'].map((n, i) => `<button type="button" class="btn" data-wave="${i}" aria-pressed="${i === +(o.wp || 0)}">${n}</button>`).join('')}</div></div><h3>Projector</h3><div class="h3-turn h3-pose">${['Cheap', 'Brighter'].map((n, i) => `<button type="button" class="btn" data-ripper="${i}" aria-pressed="${i === +(o.rp || 0)}">${n}</button>`).join('')}</div>`
      + ['away', 'hang', 'rz', 'rs'].filter((k) => !fixed || k[0] === 'r').map((k) => { const [n, range, text] = RIP[k], q = range(o) || [20, 144, 48, 0.5]; return `<h3>${n}</h3><label class="h3-range"><input type="range" data-rip="${k}" min="${q[0]}" max="${q[1]}" step="${q[3]}" value="${q[2]}" aria-label="${n}"${range(o) ? '' : ' disabled'}><output>${range(o) ? text(q[2]) : '–'}</output></label>`; }).join('');
  }
  function ripTo(i) { // a slider moved
    const o = items[sel], k = i.dataset.rip, v = +i.value; if (!isRippler(o)) return; if (k === 'away') { const q = ripples().track(sel); if (q) Object.assign(o, q.to(v)); } else if (k === 'hang') { const top = o.y + o.h; o.h = v; o.y = Math.max(0, Math.round((top - v) * 100) / 100); } else o[k] = v === 100 ? '' : v;
    sync(); later(sel); outline(); fields(); invalidate();
  }
  function showRipple() {
    const o = items[sel], n = body.querySelector('.h3-ripsay'); if (!n || !isRippler(o)) return; const t = ripples().say(sel); if (n.textContent !== t) n.textContent = t; body.querySelectorAll('[data-ripper]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.ripper === +(o.rp || 0))); body.querySelector('.h3-waves').hidden = !ripples().hasWave(sel); body.querySelectorAll('[data-wave]').forEach((b) => b.setAttribute('aria-pressed', +b.dataset.wave === +(o.wp || 0)));
    body.querySelectorAll('[data-rip]').forEach((i) => { const [, range, text] = RIP[i.dataset.rip], q = range(o), held = i === document.activeElement; i.disabled = !q; if (q && !held) { i.min = q[0]; i.max = q[1]; i.value = q[2]; } i.nextElementSibling.textContent = q ? text(held ? +i.value : +q[2]) : '–'; });
  }
  function showTube(moving) { const i = body.querySelector('[data-tube]'), o = items[sel]; if (!i || o?.s !== 'watertube') return; const q = tubeAt(o); if (!moving) { i.min = q.lo.toFixed(1); i.max = q.hi.toFixed(1); i.value = q.v.toFixed(1); } i.nextElementSibling.textContent = inch(Math.round(q.v)); body.querySelector('.h3-tubesay').textContent = tubeSay(o); }
  function showScale() { const i = body.querySelector('[data-scale]'); if (!i || !items[sel]) return; const v = pctOf(sel); if (scrub?.k !== 'scale') i.value = v; i.nextElementSibling.textContent = v + '%'; }
  function scaleTo(i) { // the slider moved: like dragging a number, on all three at once
    const o = items[sel]; if (!o) return; if (scrub && scrub.k !== 'scale') return; if (!scrub) { endGlides(); scrub = { i, k: 'scale', id: sel, pid: -1, on: true, was: { ...o }, from: pctOf(sel) }; } scrubTo(scrub, +i.value / scrub.from);
  }
  const scaled = () => { if (scrub?.k === 'scale') scrubEnd({ type: 'pointerup', pointerId: -1 }); };
  function sizeBy(o, k) { // k times as big, the same shape; what hangs from the ceiling stays up there
    if (PERSON(o)) return setTo(o, 'h', tallOf(o) * k); if (asSold(o)) return setTo(o, 'sold', Math.round(soldAs(o) * k * 2) / 2);
    const l = [o.w, o.d, o.h], g = clamp(k, Math.min(1, 0.1 / Math.min(...l)), Math.max(1, 400 / Math.max(...l))), r = (v) => Math.round(v * g * 100) / 100; return { w: r(o.w), d: r(o.d), h: r(o.h), ...(o.s === 'pendant' || o.s === 'ceillight' || o.s === 'watertube' || o.s === 'rippler' ? { y: Math.max(0, o.y + o.h - r(o.h)) } : {}) };
  }
  const setTo = (o, k, v) => { const q = setTo1(o, k, v), p = TV(o) && ('w' in q || 'h' in q || 'd' in q) && Object.values(items).find((t) => hungOn(o, t)); return p ? { ...q, ...mountOn({ ...o, ...q }, p) } : q; }; // a TV on a stand grows around the bracket
  const setTo1 = (o, k, v) => {
    if (k === 'scale') return sizeBy(o, v);
    if (k === 'r') return { r: ((Math.round(v) % 360) + 360) % 360 };
    if (k === 'sold') { const q = clamp(v, 15, 300), name = /^(TV|Projector screen|Monitor)( [\d.]+")?$/.exec(o.n); return { ...soldDims(q, o.s), d: o.d, ...(name ? { n: name[1] + ' ' + q + '"' } : {}) }; }
    return k === 'x' ? { x: clamp(X0 + v * INCH, apt ? ALLR[0] : -5, apt ? ALLR[2] : 5) } : k === 'z' ? { z: clamp(Z0 + v * INCH, -14, 14) } : k === 'y' ? { y: clamp(v, 0, 200) } : k === 'h' && PERSON(o) ? (([h, d]) => ({ h, d }))(bodySize(o.f, clamp(v, 12, 100))) : { [k]: clamp(v, 0.5, 400) };
  };
  const nameNow = () => { const n = body.querySelector('.h3-name'); if (n && sel && n !== document.activeElement) n.value = items[sel].n; };
  const valueOf = (o, k) => (k === 'x' ? (o.x - X0) / INCH : k === 'z' ? (o.z - Z0) / INCH : k === 'sold' ? soldAs(o) : k === 'h' ? tallOf(o) : o[k]);
  let scrub = null; // drag sideways on a number to change it; a plain click still types
  body.addEventListener('pointerdown', (e) => {
    const i = e.target.closest('input[data-f]'), [id, k] = via(i?.dataset.f), o = id && items[id]; if (!i || !o || k === 'n' || i.disabled || e.button || scrub || i === document.activeElement) return; endGlides();
    if (body.contains(document.activeElement)) document.activeElement.blur(); if (e.pointerType === 'mouse') e.preventDefault();
    scrub = { i, k, id, pid: e.pointerId, x: e.clientX, on: false, was: { ...o }, from: valueOf(o, k) }; i.setPointerCapture(e.pointerId);
  });
  body.addEventListener('pointermove', (e) => {
    const q = scrub; if (!q || e.pointerId !== q.pid) return; const dx = e.clientX - q.x, o = items[q.id], t = things.get(q.id); if (!o || !t || (!q.on && Math.abs(dx) < 4)) return;
    if (!q.on) { q.on = true; q.i.classList.add('go'); root.classList.add('scrubbing'); }
    let v = Math.round((q.from + dx * (e.shiftKey ? 1 : 0.25)) * 2) / 2; if (q.k === 'r') { v = q.from + dx * 0.5; if (!e.shiftKey && Math.abs(v - near45(v)) < 5) v = near45(v); } /* clicks onto every 45 degrees; Shift: any angle */ scrubTo(q, v);
  });
  function scrubTo(q, v) {
    const o = items[q.id], t = things.get(q.id); if (!o || !t) return; q.mates ??= matesOf(q.id); q.load ||= q.k === 'scale' || 'xyzhr'.includes(q.k) ? goWith([q.id]) : new Map(); Object.assign(o, setTo(q.was, q.k, v)); q.fit0 ??= fits(q.was); if (!stayIn(o) && q.fit0) Object.assign(o, q.ok || q.was); else if (!o.ln) q.ok = { ...o }; follow(q.was, o, q.load); if (o.ln) { if (dragsOut(o, q.load)) { Object.assign(o, q.ok || q.was); follow(q.was, o, q.load); } else q.ok = { ...o }; } place(q.id); if (TV(o) && armOf(q.id)) sync(); /* the arm follows a TV that grows */ mirror(q.id, q.mates); relevel(q.was, o, o.ln ? (q.own ||= ridersOf([q.id])) : q.load); t.obj.scale.set(o.w / q.was.w, o.h / q.was.h, o.d / q.was.d); if (!phone) renderer.shadowMap.needsUpdate = true; outline(); fields(); nameNow();
  }
  const scrubEnd = (e) => {
    const q = scrub; if (!q || e.pointerId !== q.pid) return; scrub = null; q.i.classList.remove('go'); root.classList.remove('scrubbing'); const o = items[q.id], t = things.get(q.id);
    if (!q.on) { if (e.type === 'pointerup' && e.pointerType === 'mouse') { q.i.focus(); q.i.select(); } return; } if (!o || !t) return;
    if (e.type === 'pointercancel') { Object.assign(o, q.was); mirror(q.id, q.mates); follow(q.was, o, q.load); } t.obj.scale.setScalar(1); sync(); outline(); fields(); nameNow(); redrawShadow(); if (e.type === 'pointerup') { later(q.id); keepMates(q.mates); q.load.forEach((_, k) => later(k)); flush(); }
  };
  body.addEventListener('keydown', (e) => { // up and down step the number (Shift: a foot, or 15 degrees), Esc leaves it as it was
    const i = e.target.closest?.('input[data-f]'), [id, k] = via(i?.dataset.f), o = id && items[id]; if (!o || !k) return;
    if (e.key === 'Escape') { i.value = k === 'n' ? o.n : ''; fields(); i.blur(); fields(); e.stopPropagation(); return; }
    if (k === 'n' || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const typed = k === 'r' ? parseFloat(i.value) : null, by = (e.key === 'ArrowUp' ? 1 : -1) * (e.shiftKey ? (k === 'r' ? 15 : 12) : 1);
    change(id, setTo(o, k, (Number.isFinite(typed) ? typed : Math.round(valueOf(o, k) * 4) / 4) + by)); nameNow(); if ('xzwd'.includes(k)) showGap(); outline(); i.value = shows(items[id], k); i.select();
  });
  body.addEventListener('pointerup', scrubEnd); body.addEventListener('pointercancel', scrubEnd);
  for (const n of ['pointerup', 'pointercancel', 'focusout', 'change']) body.addEventListener(n, (e) => { if (e.target.dataset && 'scale' in e.target.dataset) setTimeout(scaled); }); // let go of the slider
  body.addEventListener('change', (e) => {
    if ('yt' in e.target.dataset) { setVideo(e.target); return; }
    const [id, k] = via(e.target.dataset?.f), o = id && items[id];
    if (e.target.closest('.h3-any')) return;
    if (!k || !o) return;
    if (k === 'n') { change(sel, { n: e.target.value.trim().slice(0, 60) || o.n }); return; }
    const neg = /^\s*-/.test(e.target.value), v = k === 'r' ? parseFloat(e.target.value.replace(/^\s*-/, '')) : parseLen(e.target.value.replace(/^\s*-/, '')); e.target.blur();
    if (v != null && !Number.isNaN(v)) { change(id, setTo(o, k, neg && 'xyzr'.includes(k) ? -v : v)); nameNow(); }
    fields();
  });
  body.addEventListener('input', (e) => {
    if (e.target.classList.contains('h3-find')) { query = e.target.value.trim(); if (query && pref.cat !== 'All') { pref.cat = 'All'; savePref(); } results(false); return; } /* a search looks through everything; a filter picked afterwards narrows it */
    if (e.target.type === 'range' && sel) { if ('scale' in e.target.dataset) { scaleTo(e.target); return; } const o = items['dim' in e.target.dataset ? scr() : sel]; if ('rip' in e.target.dataset) { ripTo(e.target); return; } if ('arm' in e.target.dataset) { armHeld = e.target; setArm(armOf(sel), { [e.target.dataset.arm]: +e.target.value }, true); armHeld = null; return; } if ('tube' in e.target.dataset) { Object.assign(o, tubeAt(o).to(+e.target.value)); sync(); later(sel); outline(); fields(); redrawShadow(); invalidate(); return; } if ('dim' in e.target.dataset) { const v = +e.target.value; o.br = v < 100 ? v : ''; e.target.nextElementSibling.textContent = v + '%'; if (o.lo) { o.lo = ''; lampButton(); } sync(); later(scr()); fields(); invalidate(); return; } o.t = +e.target.value; e.target.nextElementSibling.textContent = o.t + '%'; clear(things.get(sel), o); later(sel); invalidate(); return; }
    if (e.target.closest('.h3-any') && sel) change(e.target.dataset.key === 'jc' ? scr() : sel, { [e.target.dataset.key || 'c']: e.target.value }); if (e.target.name === 'n' || e.target.name === 'p') { const f = e.target.form, q = readSold(e.target.value); if (q) { f.s.value = q.s; fill(q); say('Sold as ' + q.n + '″: really ' + q.w + '″ wide and ' + q.h + '″ tall.'); return; } }
    if (e.target.name === 'p') { const f = e.target.form, s = parseSize(e.target.value, f.s.value); if (s) { fill(s); say(s.sure ? 'Got it. Check the numbers, then add.' : 'Read as width × depth × height. Check the numbers.'); } } });
  body.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.dataset?.f) e.target.blur(); else if (e.key === 'Enter' && 'yt' in (e.target.dataset || {})) setVideo(e.target); });
  body.addEventListener('submit', (e) => {
    e.preventDefault(); const f = e.target, w = parseLen(f.w.value), d = parseLen(f.d.value), h = parseLen(f.h.value) ?? (f.s.value === 'ledge' ? 1.5 : GUESS_H[f.s.value]);
    if (!w || !d || !h) { say(`Fill in the ${[!w && 'width', !d && 'depth', !h && 'height'].filter(Boolean).join(' and ')} first`, true); return; }
    const u = f.u.value.trim().replace(/^http:/i, 'https:');
    add({ n: f.n.value.trim() || LOOKS[f.s.value].replace(/ \(.*/, ''), s: f.s.value, w: clamp(w, 0.5, 400), d: clamp(d, 0.5, 400), h: clamp(h, 0.5, 400), c: f.c.value, u: /^https:\/\/\S+$/.test(u) ? u : '', i: got.join(' '), y: { tv: 42, ledge: 54, jacket: 38, hoodie: 38, lights: 62, wallmirror: 42, roundmirror: 46 }[f.s.value] ?? (ALL.find((t) => t.s === f.s.value)?.y || 0) });
  });
  // phone: the sheet follows the finger, from its handle or from its content when there is nothing left to scroll, and goes on to where a flick was headed
  let grabbed = false;
  { const g = $('.h3-grab'); let s = null, q = null;
    const begin = (y, t) => { grabbed = false; s = { y, ly: y, t, v: 0, from: stopH(stop), on: false }; };
    const move = (y, t) => { const dy = y - s.y; if (!s.on) { if (Math.abs(dy) < 6) return; s.on = grabbed = true; panel.style.setProperty('--vis', s.from + 'px'); panel.classList.add('held'); } s.v = s.v * 0.4 + ((y - s.ly) / Math.max(1, t - s.t)) * 0.6; s.ly = y; s.t = t; const h = clamp(s.from - dy, 0, panel.offsetHeight); panel.style.setProperty('--vis', h + 'px'); if (h > s.from) panel.style.setProperty('--cut', panel.offsetHeight - h + 'px'); };
    const end = (t, off) => {
      const p = s; s = null; if (!p?.on) return; void panel.offsetHeight; panel.classList.remove('held'); dropped = performance.now(); setTimeout(() => { grabbed = false; }, 0); if (off) { goStop(stop); return; }
      const to = p.from - (p.ly - p.y) - (t - p.t > 90 ? 0 : p.v * 260), l = [...(quick() ? [1] : []), 2, 3]; if (to < stopH(l[0]) * 0.6) { if (sel || group.size) select(null); else goStop(0); return; } goStop(l.reduce((a, b) => (Math.abs(stopH(b) - to) < Math.abs(stopH(a) - to) ? b : a)));
    };
    g.addEventListener('pointerdown', (e) => { if (e.button || !small.matches || flat.matches) return; begin(e.clientY, e.timeStamp); g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', (e) => { if (s && !q) move(e.clientY, e.timeStamp); });
    g.addEventListener('pointerup', (e) => { if (!q) end(e.timeStamp); }); g.addEventListener('pointercancel', (e) => { if (!q) end(e.timeStamp, true); });
    body.addEventListener('touchstart', (e) => { const f = e.touches[0]; q = small.matches && !flat.matches && stop && e.touches.length === 1 && !e.target.closest('input[type="range"], .h3-holdgrip') ? { x: f.clientX, y: f.clientY, t: e.timeStamp } : null; }, { passive: true });
    body.addEventListener('touchmove', (e) => {
      if (hold?.long) { q = null; if (e.cancelable) e.preventDefault(); return; } // carrying something: no scrolling
      if (!q) return; const f = e.touches[0], dx = f.clientX - q.x, dy = f.clientY - q.y; if (!q.go) { if (!dx && !dy) return; if (Math.abs(dx) > Math.abs(dy) || !(stop === 1 || (dy > 0 && body.scrollTop <= 0)) || !e.cancelable) { q = null; return; } q.go = true; begin(q.y, q.t); }
      e.preventDefault(); move(f.clientY, e.timeStamp);
    }, { passive: false });
    let o0 = null; opts.addEventListener('touchstart', (e) => { o0 = flat.matches || e.touches.length > 1 ? null : { x: e.touches[0].clientX, y: e.touches[0].clientY, d: 0 }; }, { passive: true }); // Show: pull it down to put it away
    opts.addEventListener('touchmove', (e) => { if (!o0) return; const f = e.touches[0], dy = f.clientY - o0.y; if (!o0.d && (dy < 6 || Math.abs(f.clientX - o0.x) > dy)) return; if (e.cancelable) e.preventDefault(); o0.d = Math.max(1, dy); opts.style.transition = 'none'; opts.style.transform = `translateY(${o0.d}px)`; }, { passive: false });
    for (const n of ['touchend', 'touchcancel']) opts.addEventListener(n, () => { const d = o0?.d; o0 = null; if (!d) return; void opts.offsetHeight; opts.style.transition = opts.style.transform = ''; if (n === 'touchend' && d > 50) showOpts(false); });
    const lift1 = (off) => (e) => { const was = q?.go; q = null; if (was) end(e.timeStamp, off); }; body.addEventListener('touchend', lift1(false)); body.addEventListener('touchcancel', lift1(true));
    let back = 0; const types = (e) => small.matches && e.target.matches('input:not([type="range"]):not([type="color"]):not([type="file"])'); // typing: up out of the keyboard's way, and back down after
    body.addEventListener('focusin', (e) => { if (!types(e) || stop === 3 || !stop) return; back = stop; goStop(3); }); body.addEventListener('focusout', (e) => { if (!back || !types(e)) return; setTimeout(() => { if (body.contains(document.activeElement) && document.activeElement !== document.body && document.activeElement.matches('input')) return; const n = back; back = 0; if (stop === 3 && n) goStop(n); }, 120); });
  }

  /* ---------- Start ---------- */
  items = readItems(); $('.h3-full').setAttribute('aria-checked', pref.full); if (![...CATS, 'Here now', 'To add'].includes(pref.cat)) pref.cat = 'All'; fold(); tools(); showList(0); if (small.matches) goStop(pref.list && pref.mode !== 'walk' ? pref.stop || 2 : 0, true);
  resize(); setMode(['over', 'top', 'walk'].includes(pref.mode) ? pref.mode : 'over', true); lastView(); sync(); ready = true; verBar(); if (stop) goStop(stop, true); ui(true); chip(); if (pref.around) surround(); if (pref.sun.on) setSun(true);
  new ResizeObserver(resize).observe(stage); small.addEventListener('change', tray); dark.addEventListener('change', () => { paintBg(); invalidate(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) { flush(); keepView(); keys.clear(); } else invalidate(); }); addEventListener('pagehide', () => { flush(); keepView(); });
  $('.h3-load').animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: EASE }).onfinish = () => { $('.h3-load').hidden = true; };
  return {
    tryOn, show() { active = true; if (keyed) document.body.classList.toggle('h3walk', VIEW ? pref.mode === 'walk' || !!trial : looking()); /* the other apartment's tab may have left it on */ show?.awake(true); resize(); invalidate(); },
    scale: () => (ready ? scaleNow() : 0), setScale, state, same, goView, room(k) { if (!ready || trial) return; strayed = true; goRoom(k); }, // to the room like the one picked in another place
    view: () => { keepView(); return seen; },
    lamps(on) { const l = lampIds(); if (l.length && l.some(lampOn) !== on) switchLamps(l, on); },
    focus(on) { if (keyed === on) return; keyed = on; told = ready ? JSON.stringify(state()) : ''; if (on) document.body.classList.toggle('h3walk', VIEW ? pref.mode === 'walk' || !!trial : looking()); else { keys.clear(); stage.classList.toggle('hand', !ruler && pref.hand); } scaleWas = scaleNow() || scaleWas; },
    split(n) { // how many places are side by side. Three: each goes to View, and back to what it was with fewer (unless you picked another one meanwhile)
      const on = n > 1; if (beside !== on) { beside = on; besideOpen = false; panelSize(); } if (VIEW) return;
      if (n > 2 && !pref.was) { pref.was = pref.mode; if (pref.mode !== 'over') setMode('over'); else savePref(); }
      else if (n < 3 && pref.was) { const m = pref.was; pref.was = ''; if (pref.mode === 'over' && m !== 'over') setMode(m); else savePref(); }
    },
    hide() { show?.awake(false); flush(); keepView(); active = false; keys.clear(); cancelAnimationFrame(raf); raf = 0; },
    flush,
    refresh() { endSpin(); if (drag || carry || grip || scrub) return; const from = poses(), was = sel && items[sel] && pack(items[sel]); items = readItems(); if (sel && !items[sel]) { sel = null; held(); showList(); } sync(); glide(from); verBar(); if (group.size || pane) outline(); if (pane) paneMarks(); if (panel.dataset.view === 'edit') { if (pack(items[sel]) !== was && !(panel.contains(document.activeElement) && document.activeElement.matches('input:not([type="range"]), textarea, select'))) { const y = body.scrollTop, y2 = panel.scrollTop; showEdit(0); body.scrollTop = y; panel.scrollTop = y2; } else fields(); const n = body.querySelector('.h3-name'); if (n && n !== document.activeElement) n.value = items[sel].n; } else if (panel.dataset.view === 'list') results(false); }, // undo, redo
    debug: { batch: () => batch.now(), res: () => renderer.getPixelRatio(), area: areaNow, view: () => ({ home: home(), d: cam.position.distanceTo(ctl.target), t: ctl.target.toArray(), room: room?.id, strayed, strayT }), at: ([x, y]) => hitItem({ clientX: x, clientY: y, pointerType: 'mouse' })?.id, outlets: () => bolts.children.filter((s) => s.isSprite).map((s) => ({ ...s.userData.o, on: s.visible, plate: s.userData.plate.visible })), kept: () => kept, px: (p) => { cam.updateMatrixWorld(); const r = canvas.getBoundingClientRect(), q = new THREE.Vector3(...p).project(cam); return [r.left + ((q.x + 1) / 2) * r.width, r.top + ((1 - q.y) / 2) * r.height]; }, seen: (id) => !!things.get(id)?.on, trial: () => trial && { ...trial, n: trial.list.length }, burns: () => burns?.now() ?? [], eye: (p, t) => { tweens.delete('cam'); cam.position.set(...p); ctl.target.set(...t); ctl.update(); invalidate(); }, smokers: () => smokers?.now() ?? [], show: () => show?.now() ?? [], arcade: () => arcade?.now() ?? [], music: () => music?.now() ?? [], ripples: () => rippling?.now() || [], screens: () => frames?.now() || [], water: () => water?.now() ?? [], doers: () => doers?.now() ?? [], shift: (id) => doers?.shift(id), stages: () => doers?.stages() ?? [], nets: () => doers?.nets() ?? [], frames: () => stats.frames, wind: () => fenceWear?.wind.now(), hostOf: (id) => hostOf(items[id])?.n, sun: () => light, shine: (day, min) => { pref.sun.day = day; pref.sun.min = min; shine(); sunHours(); }, lookInto, fits: (id) => fits(items[id]), into: () => into, sides, ridersOf: (id) => [...ridersOf([id]).keys()], tight: () => tight.map((t) => [t.s.n, items[t.id]?.n, t.deg].join(' | ')), facing: (id) => facing(items[id]), groups, swing, rules: () => rules.map((m) => [m.a.toArray(), m.b.toArray(), ftHalf(m.a.distanceTo(m.b))]), project(x, y, z) { const p = V(x, y, z).project(cam), b = canvas.getBoundingClientRect(); return [b.left + ((p.x + 1) / 2) * b.width, b.top + ((1 - p.y) / 2) * b.height]; }, clash, select, stats, Q, cam, renderer, items: () => items, pose(x, y, z, yaw, pitch, fov) { tweens.delete('cam'); goal = null; cam.position.set(x, y, z); look.yaw = yaw; look.pitch = pitch; cam.fov = fov; cam.updateProjectionMatrix(); cam.rotation.set(pitch, yaw, 0); invalidate(); }, screen(id) { const o = items[id], p = new THREE.Vector3(o.x, baseOf(o) + (o.y + o.h * 0.6) * INCH, o.z).project(cam), b = canvas.getBoundingClientRect(); return [b.left + ((p.x + 1) / 2) * b.width, b.top + ((1 - p.y) / 2) * b.height]; } },
  };
}
