// Hard measurements per listing: NYC PLUTO tax-lot data + Zillow facts + largest photo URLs.
// Output: public/data/anchors.json  (run: node scripts/anchors.mjs [zpid ...])
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const EXTRA = join(ROOT, 'public', 'data', 'extra.json');
const OUT = join(ROOT, 'public', 'data', 'anchors.json');
const LISTINGS = new URL('../public/data/listings.csv', import.meta.url);
const ADDITIONS = 'https://apartment-hunt.evanhaacke.workers.dev/api/listings';
const PLUTO = 'https://data.cityofnewyork.us/resource/64uk-42ks.json';
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += c;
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

const SUFFIX = new Set(['ST', 'STREET', 'AVE', 'AVENUE', 'PL', 'PLACE', 'RD', 'ROAD', 'BLVD', 'BOULEVARD', 'CT', 'COURT', 'LN', 'LANE', 'DR', 'DRIVE', 'TER', 'TERRACE', 'PKWY', 'PARKWAY']);
const km = (a, b, c, d) => {
  const R = 6371000, rad = Math.PI / 180;
  const x = (d - b) * rad * Math.cos(((a + c) / 2) * rad), y = (c - a) * rad;
  return R * Math.hypot(x, y);
};
const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };

async function soql(params) {
  const url = PLUTO + '?' + new URLSearchParams(params);
  for (let a = 0; a < 3; a++) {
    const r = await fetch(url);
    if (r.ok) return r.json();
    await sleep(1000);
  }
  throw new Error('PLUTO query failed ' + url);
}

function plutoRow(r) {
  const lotdepth = num(r.lotdepth), bldgdepth = num(r.bldgdepth);
  return {
    bbl: String(r.bbl).replace(/\.0+$/, ''),
    address: r.address,
    lotfront: num(r.lotfront), lotdepth,
    bldgfront: num(r.bldgfront), bldgdepth,
    numfloors: num(r.numfloors), unitsres: num(r.unitsres),
    bldgarea: num(r.bldgarea), lotarea: num(r.lotarea),
    yearbuilt: num(r.yearbuilt), bldgclass: r.bldgclass,
    numbldgs: num(r.numbldgs), lottype: r.lottype, zonedist1: r.zonedist1,
    yardDepthFt: lotdepth && bldgdepth ? Math.round((lotdepth - bldgdepth) * 10) / 10 : null,
    _lat: num(r.latitude), _lng: num(r.longitude),
  };
}

async function findPluto(address, lat, lng) {
  const street = address.split(',')[0].replace(/#.*$/, '').replace(/\s+(Apt|Unit|Fl|Floor)\b.*$/i, '').trim().toUpperCase();
  const zip = address.match(/\b(\d{5})\b/)?.[1];
  const m = street.match(/^([\d-]+)\s+(.+)$/);
  let how = null, rows = [];
  if (m) {
    const words = m[2].split(/\s+/);
    if (words.length > 1 && SUFFIX.has(words[words.length - 1])) words.pop();
    const name = words.join(' ').replace(/'/g, "''");
    const where = `upper(address) like '${m[1]} ${name}%'` + (zip ? ` AND zipcode='${zip}'` : '');
    rows = await soql({ $where: where, $limit: '20' });
    if (rows.length) how = 'address';
  }
  if (!rows.length && lat && lng) {
    const d = 0.0006; // ~65 m box, then filter to 40 m
    rows = await soql({
      $where: `latitude between '${lat - d}' and '${lat + d}' AND longitude between '${lng - d}' and '${lng + d}'`,
      $limit: '50',
    });
    rows = rows.filter((r) => km(lat, lng, +r.latitude, +r.longitude) <= 40);
    if (rows.length) how = 'latlng';
  }
  if (!rows.length) return null;
  const parsed = rows.map(plutoRow);
  if (lat && lng) parsed.sort((a, b) => km(lat, lng, a._lat, a._lng) - km(lat, lng, b._lat, b._lng));
  const best = parsed[0];
  const distM = lat && lng ? Math.round(km(lat, lng, best._lat, best._lng)) : null;
  delete best._lat; delete best._lng;
  return { ...best, matchedBy: how, candidates: parsed.length, distM };
}

async function fetchZillow(zpid, photoHashes) {
  const res = await fetch(`https://www.zillow.com/homedetails/${zpid}_zpid/`, {
    headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Accept: 'text/html,application/xhtml+xml' },
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const html = await res.text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no __NEXT_DATA__');
  let cache = JSON.parse(m[1])?.props?.pageProps?.componentProps?.gdpClientCache;
  if (typeof cache === 'string') cache = JSON.parse(cache);
  const prop = cache && Object.values(cache)[0]?.property;
  if (!prop) throw new Error('no property');
  const rf = prop.resoFacts || {};
  const zillow = {
    livingArea: prop.livingArea ?? null,
    livingAreaValue: prop.livingAreaValue ?? null,
    rooms: rf.rooms ?? null,
    roomTypes: rf.roomTypes ?? null,
    basement: rf.basement ?? null,
    stories: rf.stories ?? null,
    levels: rf.levels ?? null,
    lotSize: rf.lotSize ?? prop.lotSize ?? null,
    description: String(prop.description || '').slice(0, 600),
  };
  // largest jpeg per photo hash
  const best = new Map();
  for (const p of prop.responsivePhotos || []) {
    const srcs = p?.mixedSources?.jpeg || [];
    const big = srcs.reduce((a, b) => (!a || (b.width || 0) > (a.width || 0) ? b : a), null);
    const h = big?.url?.match(/fp\/([a-f0-9]{32})-/)?.[1];
    if (h && !best.has(h)) best.set(h, big.url);
  }
  const bigPhotos = photoHashes.map((h) => best.get(h)).filter(Boolean);
  return { zillow, bigPhotos };
}

// Bot mode: node scripts/anchors.mjs --bot <out.json>  -> lot data for the daily scan's finds (live /api/bot), written to <out.json>.
// No Zillow page fetches: the 1536px photo URLs come straight from the photo hashes the scan saved.
if (process.argv[2] === '--bot') {
  const outFile = process.argv[3];
  if (!outFile) throw new Error('usage: node scripts/anchors.mjs --bot <out.json>');
  const bots = await (await fetch('https://apartment-hunt.evanhaacke.workers.dev/api/bot')).json();
  const res = {};
  for (const [i, b] of bots.entries()) {
    if (i) await sleep(600);
    const rec = { address: b.address, zillow: { description: b.why || '' }, beds: b.beds, baths: b.baths,
      bigPhotos: (b.photos || []).map((h) => (/^https:\/\//.test(h) ? h : `https://photos.zillowstatic.com/fp/${h}-uncropped_scaled_within_1536_1152.jpg`)) }; // a StreetEasy-only find saves full URLs
    try { rec.pluto = await findPluto(b.address || '', +b.lat, +b.lng); } catch (err) { rec.pluto = null; rec.plutoError = err.message; }
    res[b.zpid] = rec;
    console.log(`${b.zpid} ${b.address} pluto=${rec.pluto ? rec.pluto.matchedBy + '/' + rec.pluto.candidates + ' ' + rec.pluto.distM + 'm' : 'MISS'} photos=${rec.bigPhotos.length}`);
  }
  // Listings Evan added with the Add form: photos, description and position come from the home computer's lookup (/api/lookup/<id>).
  const site = 'https://apartment-hunt.evanhaacke.workers.dev';
  for (const a of await (await fetch(`${site}/api/listings`)).json()) {
    const lk = await (await fetch(`${site}/api/lookup/${encodeURIComponent(a.id)}`)).json().catch(() => ({}));
    if (!lk.zpid || !lk.photos?.length || res[lk.zpid]) continue;
    await sleep(600);
    const rec = { added: true, address: lk.address || a.address, zillow: { description: lk.desc || '' }, beds: lk.beds, baths: lk.baths,
      photos: lk.photos, bigPhotos: lk.photos.map((h) => `https://photos.zillowstatic.com/fp/${h}-uncropped_scaled_within_1536_1152.jpg`) };
    try { rec.pluto = await findPluto(rec.address || '', +lk.lat, +lk.lng); } catch (err) { rec.pluto = null; rec.plutoError = err.message; }
    res[lk.zpid] = rec;
    console.log(`${lk.zpid} ${rec.address} (added) pluto=${rec.pluto ? rec.pluto.matchedBy + '/' + rec.pluto.candidates + ' ' + rec.pluto.distM + 'm' : 'MISS'} photos=${rec.bigPhotos.length}`);
  }
  await writeFile(outFile, JSON.stringify(res, null, 1));
  console.log('wrote', outFile);
  process.exit(0);
}

const extra = JSON.parse(await readFile(EXTRA, 'utf8'));
const csvRows = parseCSV(await readFile(LISTINGS, 'utf8'));
const hdr = csvRows[0].map((h) => h.trim().toLowerCase());
const li = hdr.indexOf('link'), ai = hdr.indexOf('address');
const addrByZpid = {};
for (const r of csvRows.slice(1)) {
  const z = (r[li] || '').match(/(\d+)_zpid/)?.[1];
  if (z) addrByZpid[z] = (r[ai] || '').trim();
}
const response = await fetch(ADDITIONS);
if (!response.ok) throw new Error(`Cloudflare listings HTTP ${response.status}`);
for (const listing of await response.json()) if (/^\d+$/.test(listing.id)) addrByZpid[listing.id] = listing.address;
let zpids = Object.keys(extra).filter((k) => /^\d+$/.test(k));
if (process.argv.length > 2) zpids = process.argv.slice(2);

let out = {};
try { out = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
for (const [i, z] of zpids.entries()) {
  const e = extra[z] || {};
  const address = addrByZpid[z] || '';
  const rec = { address };
  try { rec.pluto = address ? await findPluto(address, e.lat, e.lng) : null; }
  catch (err) { rec.pluto = null; rec.plutoError = err.message; }
  if (i) await sleep(1000 + Math.random() * 1000);
  try {
    let r;
    try { r = await fetchZillow(z, e.photos || []); } catch { await sleep(2000); r = await fetchZillow(z, e.photos || []); }
    rec.zillow = r.zillow; rec.bigPhotos = r.bigPhotos;
  } catch (err) { rec.zillow = null; rec.bigPhotos = []; rec.zillowError = err.message; }
  out[z] = rec;
  console.log(`${z} ${address} pluto=${rec.pluto ? rec.pluto.matchedBy + '/' + rec.pluto.candidates : 'MISS'} area=${rec.zillow?.livingArea ?? '-'} photos=${rec.bigPhotos.length}${rec.zillowError ? ' ZERR ' + rec.zillowError : ''}`);
}
await writeFile(OUT, JSON.stringify(out, null, 1));
console.log('wrote', OUT);
