// Can a piece of furniture get into 14 Harrison? Shared by the 14 Harrison 3D tab and 14H Buy. Inches everywhere, no three.js.
// Door openings are the ones measured for the 3D model. The building's hallway was never measured: 48 in wide is a guess, so a turn out of it is never a plain no.
const DOORS = { entry: ['the front door', 33.9, 79.9], evan: ['Evan’s Room door', 29.5, 78], yard: ['the back door', 29.1, 78], open: ['the opening past the kitchen', 32.7, 82.7], freddy: ['Freddy’s Room door', 30.3, 80], bath: ['the bathroom door', 24, 95] };
const ROUTES = { hall: [], living: ['entry'], evan: ['entry', 'evan'], yard: ['entry', 'evan', 'yard'], freddy: ['entry', 'open', 'freddy'], bath: ['entry', 'open', 'bath'] }, HALL = 48, SNUG = 2;
export const roomAt = (x, z) => (z < -3.9 ? 'yard' : z < -1.85 ? 'evan' : x < 0.95 ? 'hall' : z < -0.19 ? 'evan' : z > 9.57 ? 'freddy' : z > 7.56 && x > 2.1 ? 'bath' : 'living');
const SEATS = /^(sofa|sectional|consolesectional|reclinesectional|patiosofa|patiosectional|armchair|patiochair|lounge)$/, PIECES = /sectional$/;
const APART = { bed: 'Taken apart', softbed: 'Taken apart', bunk: 'Taken apart', table: 'With its legs off', round: 'With its legs off', desk: 'With its legs off', ldesk: 'Taken apart', deskset: 'Taken apart', foosball: 'With its legs off', pool: 'Taken apart', pingpong: 'Folded', hoop: 'In parts', shed: 'In parts', picnic: 'Taken apart', firepit: '' };
/* The longest piece t thick that gets around a square corner from a passage a wide into one b wide. */
export function turn(a, b, t) { let best = 1e9; for (let q = 0.02; q < Math.PI / 2 - 0.01; q += 0.01) { const s = Math.sin(q), c = Math.cos(q); best = Math.min(best, (a * c + b * s - t) / (s * c)); } return Math.max(0, best); }
/* o: { s, w, d, h }, room: from roomAt. unsure: what was not in a listing and had to be assumed. Gives { k: yes | near | no | ask, text }, or null when it is too small to matter. */
export function intoRoom(o, room, unsure = []) {
  const doors = (ROUTES[room] || []).map((k) => DOORS[k]); let { w, d, h } = o; if (!doors.length || !(w > 0 && d > 0 && h > 0)) return null;
  let how = APART[o.s] || ''; const whole = [w, d, h].sort((a, b) => a - b); if (whole[0] <= 8 || (whole[0] <= 20 && whole[1] <= 30 && whole[2] <= 72)) return null;
  if (PIECES.test(o.s)) { how = 'In its pieces'; w = Math.max(w, d) * 0.65; d = Math.min(d, 36); } else if (how) h = /^(bed|softbed|bunk|shed|hoop)$/.test(o.s) ? 14 : Math.min(h, 16);
  const dims = [w, d, h].sort((a, b) => a - b), [thin, mid, long] = dims, soft = SEATS.test(o.s);
  const spare = doors.map(([n, a, b]) => ({ n, by: Math.min(a - thin, b - mid) })).sort((a, b) => a.by - b.by)[0], by = Math.round(Math.abs(spare.by) * 2) / 2;
  const [, W, H] = DOORS.entry, bend = long > HALL && Math.max(turn(HALL, W, thin), turn(HALL, H, mid)) < long;
  const lead = how ? how + ', it' : 'It'; let k, text;
  if (spare.by < 0 && spare.by >= -3 && soft) { k = 'near'; text = `${lead} is ${by || 0.5} in too big for ${spare.n} as it stands. It may go with the feet off, or hooked around the frame`; }
  else if (spare.by < 0) { k = 'no'; text = `${lead} ${unsure.length ? 'is probably' : 'is'} ${by || 0.5} in too big for ${spare.n}`; }
  else if (spare.by < SNUG || bend) { k = 'near'; text = spare.by < SNUG ? `${lead} only just fits ${spare.n}, ${by} in to spare. Measure both` : `${lead} fits the doors, but the turn out of the hallway is tight. Measure the hallway`; }
  else { k = 'yes'; text = `${lead} fits every door. ${spare.n[0].toUpperCase() + spare.n.slice(1)} is the tightest, ${by} in to spare`; }
  if (unsure.length && k !== 'no') { text = `${k === 'yes' ? 'Should fit every door' : `Could be tight at ${spare.n}`}${how ? ` ${how[0].toLowerCase() + how.slice(1)}` : ''}. The ad gives no ${unsure.join(' or ')}`; k = 'ask'; }
  if (room === 'yard') text += k === 'no' ? '. That is the way through Evan’s Room; ask if the yard has another way in' : '. Goes through Evan’s Room';
  return { k, text: text + '.' };
}
