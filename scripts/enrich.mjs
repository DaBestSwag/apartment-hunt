// Build-time enrichment: read current listing IDs, then save Zillow photos and coordinates.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { amenitiesFrom } from './amenities.mjs';

const LISTINGS = new URL('../public/data/listings.csv', import.meta.url);
const ADDITIONS = 'https://apartment-hunt.evanhaacke.workers.dev/api/listings';
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'data', 'extra.json');
const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Minimal CSV parser (quotes, escaped quotes, CRLF)
function parseCSV(text) {
  const rows = [];
  let row = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
      } else cell += c;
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

async function fetchListing(zpid) {
  const res = await fetch(`https://www.zillow.com/homedetails/${zpid}_zpid/`, {
    headers: { 'User-Agent': UA, 'Accept-Language': 'en-US,en;q=0.9', Accept: 'text/html,application/xhtml+xml' },
  });
  if (!res.ok) throw new Error('HTTP ' + res.status);
  const html = await res.text();
  const m = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) throw new Error('no __NEXT_DATA__');
  const data = JSON.parse(m[1]);
  let cache = data?.props?.pageProps?.componentProps?.gdpClientCache;
  if (typeof cache === 'string') cache = JSON.parse(cache);
  const prop = cache && Object.values(cache)[0]?.property;
  if (!prop) throw new Error('no property');
  const json = JSON.stringify(prop.responsivePhotos || []);
  const photos = [...new Set([...json.matchAll(/fp\/([a-f0-9]{32})-/g)].map((x) => x[1]))];
  const out = { photos, lat: prop.latitude, lng: prop.longitude };
  if (prop.homeStatus) out.status = prop.homeStatus;
  // AI / virtual-staging warning: the listing text admits it, or Zillow marks a photo as digitally altered.
  const desc = String(prop.description || '');
  const hit = desc.match(/[^.!?\n]*(\bAI\b|artificial intelligence|virtual(?:ly)?[ -]?stag\w*|digitally (?:altered|enhanced|staged)|render(?:ed|ing)s?\b)[^.!?\n]*/i);
  const altered = (json.match(/"digitallyAltered":"?(true|yes)"?/gi) || []).length;
  if (hit) out.ai = { why: `Listing says: "${hit[0].trim().slice(0, 140)}"` };
  else if (altered) out.ai = { why: `Zillow marks ${altered} photo${altered > 1 ? 's' : ''} as digitally altered` };
  // Shared yard: only when the listing says so outright (most yards here are private, so no mention = private).
  const sh = desc.match(/[^.!?\n]*\b(shared|common|communal)\s+(back\s?yard|yard|garden|outdoor|patio|courtyard|terrace)[^.!?\n]*|[^.!?\n]*\b(back\s?yard|yard|garden|patio)\s+(is\s+)?shared[^.!?\n]*/i);
  if (sh) out.shared = { why: `Listing says: "${sh[0].trim().slice(0, 140)}"` };
  const am = amenitiesFrom({ appliances: prop.resoFacts?.appliances, laundry: prop.resoFacts?.laundryFeatures, desc });
  if (am.dw) out.dw = am.dw;
  if (am.wd) out.wd = am.wd;
  return out;
}

const response = await fetch(ADDITIONS);
if (!response.ok) throw new Error(`Cloudflare listings HTTP ${response.status}`);
const added = await response.json();
const csv = await readFile(LISTINGS, 'utf8');
const rows = parseCSV(csv);
const hdr = rows[0].map((h) => h.trim().toLowerCase());
const li = hdr.indexOf('link');
const links = [...rows.slice(1).map((r) => r[li] || ''), ...added.map((item) => item.url)];
const zpids = [...new Set(links.map((link) => link.match(/(\d+)_zpid/)?.[1]).filter(Boolean))];

let extra = {};
try { extra = JSON.parse(await readFile(OUT, 'utf8')); } catch {}
let ok = 0, failed = [];
for (const [i, z] of zpids.entries()) {
  if (i) await sleep(1000);
  let res;
  for (let attempt = 0; attempt < 2 && !res; attempt++) {
    try { res = await fetchListing(z); } catch (e) {
      if (attempt) failed.push(`${z} (${e.message})`); else await sleep(1500);
    }
  }
  // Keep hand-added photos from other sources ("outside") across re-runs.
  if (res) { if (extra[z]?.outside) res.outside = extra[z].outside; extra[z] = res; ok++; console.log(`ok ${z} photos=${res.photos.length}`); }
}
extra._generated = new Date().toISOString();
await mkdir(dirname(OUT), { recursive: true });
await writeFile(OUT, JSON.stringify(extra, null, 1));
console.log(`Done: ${ok} ok, ${failed.length} failed of ${zpids.length}`);
if (failed.length) console.log('Failed:', failed.join(', '));
