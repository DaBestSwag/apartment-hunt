// Builds public/data/subway.json (NYC subway lines + stations near the listings).
// Usage: node scripts/subway.mjs
import { writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const BBOX = { s: 40.67, w: -73.96, n: 40.725, e: -73.88 };
const LINES_URL = 'https://data.ny.gov/resource/s692-irgq.json?$limit=100';
const STATIONS_URL = 'https://data.ny.gov/resource/39hk-dx4f.json?$limit=1000';
const SOURCE = 'Subway data: MTA / NYC Open Data (data.ny.gov)';

const COLORS = {
  A: '#0039A6', C: '#0039A6', E: '#0039A6',
  B: '#FF6319', D: '#FF6319', F: '#FF6319', M: '#FF6319',
  G: '#6CBE45', J: '#996633', Z: '#996633', L: '#A7A9AC',
  N: '#FCCC0A', Q: '#FCCC0A', R: '#FCCC0A', W: '#FCCC0A',
  1: '#EE352E', 2: '#EE352E', 3: '#EE352E',
  4: '#00933C', 5: '#00933C', 6: '#00933C',
  7: '#B933AD', S: '#808183',
};
const colorOf = (r) => COLORS[r[0]] || '#808183';
const inBox = (lng, lat) => lat >= BBOX.s && lat <= BBOX.n && lng >= BBOX.w && lng <= BBOX.e;
const r5 = (x) => Math.round(x * 1e5) / 1e5;

async function getJson(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`${res.status} ${url}`);
  return res.json();
}

// Douglas-Peucker on [lat,lng] points
function simplify(pts, eps) {
  if (pts.length < 3) return pts;
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack = [[0, pts.length - 1]];
  while (stack.length) {
    const [a, b] = stack.pop();
    let max = 0, idx = -1;
    const [ay, ax] = pts[a], [by, bx] = pts[b];
    const dx = bx - ax, dy = by - ay, len = Math.hypot(dx, dy) || 1e-12;
    for (let i = a + 1; i < b; i++) {
      const d = Math.abs(dy * (pts[i][1] - ax) - dx * (pts[i][0] - ay)) / len;
      if (d > max) { max = d; idx = i; }
    }
    if (max > eps) { keep[idx] = 1; stack.push([a, idx], [idx, b]); }
  }
  return pts.filter((_, i) => keep[i]);
}

const dedupeConsecutive = (p) => p.filter((x, i) => !i || x[0] !== p[i - 1][0] || x[1] !== p[i - 1][1]);
const segKey = (a, b) => (a[0] < b[0] || (a[0] === b[0] && a[1] < b[1]) ? `${a}|${b}` : `${b}|${a}`);

function buildLines(rows) {
  // 1. clipped runs per service row
  const runs = []; // {route, color, pts}
  for (const row of rows) {
    const route = String(row.service).replace(/ Peak$/, '').trim();
    if (!/^[A-Z0-9]$/.test(route) || route === 'S') continue;
    const g = row.geometry;
    if (!g) continue;
    const parts = g.type === 'MultiLineString' ? g.coordinates : [g.coordinates];
    for (const part of parts) {
      const pts = part.map(([lng, lat]) => [lat, lng]); // raw: dedupe needs exact vertices
      let cur = [];
      for (let i = 0; i < pts.length; i++) {
        const [lat, lng] = pts[i];
        const inside = inBox(lng, lat);
        const nextIn = i + 1 < pts.length && inBox(pts[i + 1][1], pts[i + 1][0]);
        const prevIn = i > 0 && inBox(pts[i - 1][1], pts[i - 1][0]);
        if (inside || nextIn || prevIn) {
          cur.push(pts[i]);
        } else if (cur.length) { runs.push({ route, color: colorOf(route), pts: cur }); cur = []; }
      }
      if (cur.length) runs.push({ route, color: colorOf(route), pts: cur });
    }
  }
  // 2. per color, dedupe segments shared by several routes (J/Z, etc.) and union their route labels
  const segs = new Map(); // color -> Map(key -> {owner, routes:Set})
  runs.forEach((run, ri) => {
    const m = segs.get(run.color) || segs.set(run.color, new Map()).get(run.color);
    for (let i = 0; i + 1 < run.pts.length; i++) {
      const k = segKey(run.pts[i], run.pts[i + 1]);
      const s = m.get(k) || m.set(k, { owner: ri, routes: new Set() }).get(k);
      s.routes.add(run.route);
    }
  });
  // 3. emit runs, breaking where ownership/labels change
  const out = [];
  runs.forEach((run, ri) => {
    const m = segs.get(run.color);
    let cur = null, label = null;
    const flush = () => { if (cur && cur.length > 1) out.push({ routes: label, color: run.color, pts: cur }); cur = null; };
    for (let i = 0; i + 1 < run.pts.length; i++) {
      const s = m.get(segKey(run.pts[i], run.pts[i + 1]));
      if (s.owner !== ri) { flush(); continue; }
      const l = [...s.routes].sort().join(' ');
      if (cur && l !== label) flush();
      if (!cur) { cur = [run.pts[i]]; label = l; }
      cur.push(run.pts[i + 1]);
    }
    flush();
  });
  return out.map((o) => ({ routes: o.routes, color: o.color, coords: dedupeConsecutive(simplify(o.pts, 0.00002).map(([a, b]) => [r5(a), r5(b)])) }));
}

function haversine(a, b) {
  const R = 6371000, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

function buildStations(rows) {
  const items = rows
    .map((r) => ({
      name: r.stop_name, lat: +r.gtfs_latitude, lng: +r.gtfs_longitude,
      routes: String(r.daytime_routes || '').split(/\s+/).filter(Boolean), complex: r.complex_id,
    }))
    .filter((s) => inBox(s.lng, s.lat) && s.routes.length);
  const merged = [];
  for (const s of items) {
    // merge by complex id, or same name within ~150 m
    const m = merged.find((x) => (s.complex != null && x.complex === s.complex) || (x.name === s.name && haversine(x, s) < 150));
    if (!m) { merged.push({ ...s, n: 1, names: [s.name] }); continue; }
    m.routes = [...new Set([...m.routes, ...s.routes])];
    m.lat = (m.lat * m.n + s.lat) / (m.n + 1); m.lng = (m.lng * m.n + s.lng) / (m.n + 1); m.n++;
    if (!m.names.includes(s.name)) m.names.push(s.name);
  }
  return merged
    .map((m) => ({ name: m.names.join(' / '), routes: m.routes.sort(), lat: r5(m.lat), lng: r5(m.lng) }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

const [lineRows, stationRows] = await Promise.all([getJson(LINES_URL), getJson(STATIONS_URL)]);
// J and Z (etc.) are digitised twice with slightly different vertices: merge near-identical same-colour lines
const near = (p, q) => Math.abs(p[0] - q[0]) < 0.0005 && Math.abs(p[1] - q[1]) < 0.0005;
const lines = [];
for (const l of buildLines(lineRows)) {
  const twin = lines.find((o) => o.color === l.color && Math.abs(o.coords.length - l.coords.length) <= 3
    && near(o.coords[0], l.coords[0]) && near(o.coords.at(-1), l.coords.at(-1)));
  if (twin) twin.routes = [...new Set([...twin.routes.split(' '), ...l.routes.split(' ')])].sort().join(' ');
  else lines.push(l);
}
const stations = buildStations(stationRows);
const out = { generated: new Date().toISOString(), source: SOURCE, lines, stations };
const file = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'subway.json');
await mkdir(dirname(file), { recursive: true });
const text = JSON.stringify(out);
await writeFile(file, text);
console.log(`wrote ${file}: ${(text.length / 1024).toFixed(1)} KB, ${lines.length} line segments, ${stations.length} stations`);
for (const s of stations) console.log(`${s.name}\t${s.routes.join(' ')}\t${s.lat},${s.lng}`);
