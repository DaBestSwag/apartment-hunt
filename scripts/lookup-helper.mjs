// Reads Zillow listings for the site's Add form. Zillow blocks Cloudflare's servers but not a home connection, so this runs on
// Evan's PC and Mac: every few seconds it asks the site for pasted links (GET /api/lookup-queue), reads each public listing page,
// and sends back price, beds, baths, address, description, photos and coordinates (PUT /api/lookup/<id>).
// StreetEasy blocks scripts, so a StreetEasy link is looked up as the same address + unit on Zillow (same company, same listings).
// Run: node scripts/lookup-helper.mjs   (token in ~/.apartment-hunt-lookup-token or AH_LOOKUP_TOKEN; same value as the worker's LOOKUP_TOKEN secret)
import { readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { amenitiesFrom } from './amenities.mjs';

const SITE = process.env.AH_SITE || 'https://apartment-hunt.evanhaacke.workers.dev';
const TOKEN = (process.env.AH_LOOKUP_TOKEN || readFileSync(join(homedir(), '.apartment-hunt-lookup-token'), 'utf8')).trim();
const auth = { authorization: `Bearer ${TOKEN}` };
const EVERY = 4000; // ms between checks (each check is one storage read on the site; the free plan allows 100,000 a day)
const log = (...a) => console.log(new Date().toISOString(), ...a);
const isOffStatus = (s) => !/^(FOR_RENT|FOR_SALE|UNKNOWN)$/.test(s);
const STATUS_EVERY = 6 * 3600 * 1000; // re-check every listing's Zillow status this often (off market -> red X on the map)

export const readZillow = (zpid) => readZillowUrl(`https://www.zillow.com/homedetails/${zpid}_zpid/`);
// StreetEasy /building/<number-street-...-borough>/<unit>  ->  Zillow's address search, which jumps straight to that unit's page.
export function zillowUrlForStreetEasy(seUrl) {
  const m = new URL(seUrl).pathname.match(/^\/building\/([\w-]+)\/([\w-]+)$/);
  if (!m) return null; // a bare building or a /rental/<number> link has no unit address to search for
  const words = m[1].split('-'), boroughs = ['brooklyn', 'queens', 'manhattan', 'bronx', 'ridgewood', 'staten'];
  const b = words.findIndex((w) => boroughs.includes(w));
  const street = b > 0 ? words.slice(0, b) : words, place = b > 0 ? words.slice(b) : ['brooklyn'];
  return `https://www.zillow.com/homes/${[...street, m[2], ...place, 'ny'].join('-')}_rb/`;
}
export async function readStreetEasy(seUrl) {
  const z = zillowUrlForStreetEasy(seUrl);
  if (!z) return { error: 'That StreetEasy link has no unit address to look up' };
  const out = await readZillowUrl(z);
  return out.error === 'not a single listing' ? { error: "Couldn't find this apartment on Zillow" } : out;
}
export async function readZillowUrl(url) {
  const r = await fetch(url, { redirect: 'follow', signal: AbortSignal.timeout(20000), headers: {
    'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    accept: 'text/html,application/xhtml+xml', 'accept-language': 'en-US,en;q=0.9' } });
  if (!r.ok) return { error: `Zillow answered ${r.status}` };
  const zpid = r.url.match(/(\d+)_zpid/)?.[1];
  if (!zpid) return { error: 'not a single listing' }; // an address search that didn't land on one unit
  const html = await r.text();
  const raw = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  if (!raw) return { error: /captcha|press & hold/i.test(html) ? 'Zillow asked for a robot check' : 'Zillow page had no listing data' };
  const c = JSON.parse(raw).props?.pageProps?.componentProps?.gdpClientCache;
  const p = c && Object.values(typeof c === 'string' ? JSON.parse(c) : c).find((v) => v?.property)?.property;
  if (!p) return { error: 'Zillow page had no listing data' };
  const a = p.address || {};
  return {
    zpid, address: [a.streetAddress, a.city && `${a.city}, ${a.state || ''} ${a.zipcode || ''}`.trim()].filter(Boolean).join(', '),
    price: p.price ?? null, beds: p.bedrooms ?? null, baths: p.bathrooms ?? null, desc: p.description || '',
    ...amenitiesFrom({ appliances: p.resoFacts?.appliances, laundry: p.resoFacts?.laundryFeatures, desc: p.description }),
    lat: p.latitude ?? null, lng: p.longitude ?? null, status: p.homeStatus || '',
    photos: (p.responsivePhotos || p.originalPhotos || []).map((x) => (x.key || x.url || '').match(/[a-f0-9]{32}/)?.[0]).filter(Boolean),
  };
}

async function tick() {
  const q = await (await fetch(`${SITE}/api/lookup-queue`, { headers: auth, signal: AbortSignal.timeout(10000) })).json();
  if (!Array.isArray(q)) throw new Error(q?.error || 'bad queue');
  for (const { id, url } of q) {
    let out;
    try { out = /^\d+$/.test(id) ? await readZillow(id) : await readStreetEasy(url); } catch (e) { out = { error: `Could not reach Zillow (${e.message})` }; }
    log(id, out.error || `${out.address} $${out.price} ${out.beds}bd ${out.baths}ba, ${out.photos.length} photos`);
    await fetch(`${SITE}/api/lookup/${encodeURIComponent(id)}`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(out) });
  }
}

// Every listing on the site (sheet, added through the form, bot finds): is it still for rent on Zillow?
async function checkStatuses() {
  const get = async (p) => { const r = await fetch(SITE + p, { signal: AbortSignal.timeout(20000) }); if (!r.ok) throw new Error(`${p} answered ${r.status}`); return p.endsWith('.csv') ? r.text() : r.json(); };
  const [csv, added, bot, old] = await Promise.all([get('/data/listings.csv'), get('/api/listings'), get('/api/bot'), get('/api/status')]);
  const ids = new Set([...csv.matchAll(/(\d+)_zpid/g)].map((m) => m[1]));
  for (const r of added) {
    if (/^\d+$/.test(r.id)) ids.add(r.id);
    else { try { const lk = await get(`/api/lookup/${encodeURIComponent(r.id)}`); if (lk.zpid) ids.add(lk.zpid); } catch { /* no lookup yet */ } }
  }
  for (const b of bot) if (/^\d+$/.test(String(b.zpid))) ids.add(String(b.zpid));
  const out = {};
  for (const id of ids) {
    let s = '';
    try { const r = await readZillow(id); s = r.status || ''; if (r.error) log('status', id, r.error); } catch (e) { log('status', id, e.message); }
    const prev = old[id] || {}, now = Date.now();
    if (!s) { out[id] = old[id] || { s: 'UNKNOWN', t: now }; } // a failed read keeps the last answer
    else if (isOffStatus(s)) out[id] = { s, t: now, off: prev.off || now, ...(prev.back ? { back: prev.back } : {}) };
    else if (s === 'UNKNOWN') out[id] = { ...prev, s, t: now };
    // off -> for rent again: back = when that off-market spell began (the site restores it once per return if removed). Not "now": the PC and
    // the Mac both run this check, and two different times for one return would restore a re-removed listing a second time.
    else out[id] = { s, t: now, ...(prev.off ? { back: prev.off } : prev.back ? { back: prev.back } : {}) };
    await new Promise((ok) => setTimeout(ok, 1500)); // gentle: one page every 1.5 s
  }
  const r = await fetch(`${SITE}/api/status`, { method: 'PUT', headers: { ...auth, 'content-type': 'application/json' }, body: JSON.stringify(out) });
  const off = Object.entries(out).filter(([, v]) => isOffStatus(v.s)).map(([k]) => k);
  const back = Object.entries(out).filter(([k, v]) => v.back && v.back !== old[k]?.back).map(([k]) => k);
  log(`status check: ${ids.size} listings, ${off.length} off market${off.length ? ' (' + off.join(', ') + ')' : ''}, ${back.length} back on market${back.length ? ' (' + back.join(', ') + ')' : ''}, saved ${r.status}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) { // run directly (not imported)
  log('lookup helper started for', SITE);
  let lastStatus = 0;
  for (;;) {
    try { await tick(); } catch (e) { log('check failed:', e.message); }
    if (Date.now() - lastStatus > STATUS_EVERY) { lastStatus = Date.now(); checkStatuses().catch((e) => log('status check failed:', e.message)); }
    await new Promise((r) => setTimeout(r, EVERY));
  }
}
