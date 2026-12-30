import { addedListing, listingSource } from '../public/listing-source.js';
import { parseSize, parsePage, guessShape } from '../public/h3d-size.js';
import { readSpecs } from './specs.js';

// Apt.ai worker: serves the static site, adds sync.js to the page, and stores listings and edits.
// GET /api/state  -> { data, ts } (anyone with the link can read; the site is public anyway); ?ts=N -> { same, ts } when unchanged
// PUT /api/state  -> saves shared listing edits and places
// GET /api/bot    -> the daily scan's listings (KV key "bot"), [] if none; /api/bot-all -> every match, unjudged (KV "bot.all"); /api/manny -> rennit.nyc listings (KV "manny"); /api/mike -> Mike's Nooklyn listings (KV "mike")
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const listingsPrefix = 'listing:';
const hasJson = (req) => req.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json';
const isText = (value) => typeof value === 'string';
const record = (value, validValue) => value != null && typeof value === 'object' && !Array.isArray(value)
  && Object.entries(value).every(([name, item]) => !['__proto__', 'constructor', 'prototype'].includes(name) && validValue(item, name));
const choices = {
  yard: ['', 'Yes', 'No', 'Maybe'], basement: ['', 'Yes', 'No', 'Maybe'],
  pri: ['', 'P1', 'P2', 'P3', 'P4'],
  ysize: ['', 'Big', 'Med', 'Mid', 'Small', 'N/A'],
  bsize: ['', 'Big', 'Med', 'Mid', 'Small', 'N/A'],
  lsize: ['', 'Big', 'Med', 'Mid', 'Small', 'N/A'],
  dw: ['', 'Yes', 'No'], wd: ['', 'Yes', 'No'], inq: ['', 'Yes', 'No'], // inq: right-click "Inquired" override
};
const editValue = (value, field) => {
  if (value === null) return true;
  if (Object.hasOwn(choices, field)) return choices[field].includes(value);
  if (['reviewed', 'mine', 'dismissed'].includes(field)) return typeof value === 'boolean';
  if (field === 'vq') return record(value, (v, k) => /^[a-z]{1,12}$/.test(k) && isText(v) && v.length <= 2000); // visit question answers (bold/bullet marks included)
  return isText(value);
};
const mapPlace = (p) => record(p, () => true) && (p.gone === true
  || (isText(p.name) && isText(p.addr) && ['friend', 'bar', 'club', 'food', 'other'].includes(p.type)
    && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 && Number.isFinite(p.lng) && Math.abs(p.lng) <= 180));
const checks = {
  edits: (edits) => record(edits, (fields) => record(fields, editValue)),
  board: (board) => record(board, (columns) => record(columns, (ids) => Array.isArray(ids) && ids.every(isText))),
  places: (places) => record(places, mapPlace),
  seen: (seen) => record(seen, (v) => v === 1 || v === null), // bot finds looked at: { zpid: 1 }
};

// Every added listing, read from KV "listing:<id>" keys. Slow (a KV list, and lists are capped per day), so only used to
// (re)build the "listings" index key, which page loads read in one go.
async function scanListings(env) {
  const result = [];
  let cursor;
  do {
    const page = await env.STATE.list({ prefix: listingsPrefix, cursor, limit: 100 });
    if (page.keys.length) {
      const records = await env.STATE.get(page.keys.map(({ name }) => name), 'json');
      result.push(...[...records.values()].filter(Boolean));
    }
    cursor = page.list_complete ? undefined : page.cursor;
  } while (cursor);
  return result;
}
const listingsIndex = async (env) => {
  const idx = await env.STATE.get('listings', 'json');
  if (Array.isArray(idx)) return idx;
  const all = await scanListings(env);
  await env.STATE.put('listings', JSON.stringify(all));
  return all;
};
async function listings(req, env) {
  if (req.method === 'GET') return json(await listingsIndex(env));
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!hasJson(req)) return json({ error: 'Send a JSON listing.' }, 415);
  let listing;
  try { listing = addedListing(await req.json()); } catch { /* invalid JSON */ }
  if (!listing) return json({ error: 'Enter a supported listing link and address.' }, 400);
  const key = listingsPrefix + listing.id;
  if (await env.STATE.get(key)) return json({ error: 'This listing is already saved.' }, 409);
  await env.STATE.put(key, JSON.stringify(listing));
  // Index = what it held + every listing: key (heals one lost when two adds raced) + this one (KV lists lag a little).
  const byIdx = new Map([...(await listingsIndex(env)), ...(await scanListings(env)), listing].map((l) => [l.id, l]));
  await env.STATE.put('listings', JSON.stringify([...byIdx.values()]));
  return json(listing, 201);
}

/* Link lookups. Zillow blocks Cloudflare's servers, so the Add form asks Evan's own computer to read the listing:
   POST /api/lookup {url}          -> queues the listing (KV "lk:<id>" + list "lk.queue"); a fresh earlier result comes straight back.
                                      <id> = Zillow ID, or "se:<path>" for a StreetEasy link (the helper finds the same unit on Zillow)
   GET  /api/lookup/<id>           -> { state: 'pending' | 'done' | 'none', ...details } (the form polls this; id URL-encoded)
   GET  /api/lookup-queue          -> pending IDs, for the helper (scripts/lookup-helper.mjs), Bearer LOOKUP_TOKEN
   PUT  /api/lookup/<id>           -> the helper's result, Bearer LOOKUP_TOKEN */
const DAY = 86400000;
const lookupId = (id) => /^\d{1,20}$/.test(id) || /^se:\/(?:building\/[\w-]+(?:\/[\w-]+)?|(?:rental|sale)\/\d+)$/.test(id);
// A home computer's helper: the PC's password (secret LOOKUP_TOKEN), or a password whose SHA-256 fingerprint is listed in HELPER_HASHES
// (wrangler.jsonc vars, comma-separated). A fingerprint can sit in the repo safely; the Mac keeps its own password and never sends it.
const bearer = (req) => (req.headers.get('authorization') || '').match(/^Bearer (\S{20,200})$/)?.[1];
const hashList = (v) => String(v || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
const sha256 = async (s) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))].map((x) => x.toString(16).padStart(2, '0')).join('');
const keyIn = async (t, hashes) => !!t && hashes.length > 0 && hashes.includes(await sha256(t));
async function helperOk(req, env) {
  const t = bearer(req);
  if (t && env.LOOKUP_TOKEN && t === env.LOOKUP_TOKEN) return true;
  return keyIn(t, hashList(env.HELPER_HASHES));
}
/* Feedback for the Mac's feedback watcher (scripts/feedbackWatch.mjs reads KV with wrangler). Open to anyone (Evan's choice, like NBA Scores):
   the watcher's runs treat each note as a request about the site only. At most FB_PER_DAY notes a day (KV feedback-rate:<date>) so nobody can flood it.
   KV feedback:<id> = { id, text, createdAt, done, context?, hasScreenshot }, feedback-shot:<id> = JPEG data URL, feedback-rev = bumped on every new note.
   POST /api/feedback { text, screenshot?, context? } */
const SHOT = /^data:image\/(jpeg|png);base64,[A-Za-z0-9+/]+=*$/;
const FB_PER_DAY = 40;
async function feedback(req, env, url) {
  if (url.pathname !== '/api/feedback') return json({ error: 'not found' }, 404);
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!hasJson(req)) return json({ error: 'Send JSON.' }, 415);
  if (+(req.headers.get('content-length') || 0) > 2_200_000) return json({ error: 'too big' }, 413);
  const raw = await req.text();
  if (raw.length > 2_200_000) return json({ error: 'too big' }, 413);
  let b;
  try { b = JSON.parse(raw); } catch { return json({ error: 'bad json' }, 400); }
  const text = typeof b?.text === 'string' ? b.text.trim() : '';
  if (!text || text.length > 4000) return json({ error: 'Write a note (up to 4000 characters).' }, 400);
  const shot = b.screenshot == null ? null : b.screenshot;
  if (shot !== null && (typeof shot !== 'string' || shot.length > 2_000_000 || !SHOT.test(shot))) return json({ error: 'bad screenshot' }, 400);
  const context = b.context && typeof b.context === 'object' && !Array.isArray(b.context) && JSON.stringify(b.context).length <= 2000 ? b.context : undefined;
  const rateKey = 'feedback-rate:' + new Date().toISOString().slice(0, 10), sent = +(await env.STATE.get(rateKey)) || 0;
  if (sent >= FB_PER_DAY) return json({ error: 'Too many notes today. Try again tomorrow.' }, 429);
  await env.STATE.put(rateKey, String(sent + 1), { expirationTtl: 2 * 86400 });
  const id = `${Date.now()}-${[...crypto.getRandomValues(new Uint8Array(6))].map((x) => 'abcdefghijklmnopqrstuvwxyz0123456789'[x % 36]).join('')}`;
  if (shot) await env.STATE.put('feedback-shot:' + id, shot);
  await env.STATE.put('feedback:' + id, JSON.stringify({ id, text, createdAt: new Date().toISOString(), done: false, context, hasScreenshot: !!shot }));
  await env.STATE.put('feedback-rev', String(Date.now()));
  return json({ ok: true, id });
}
/* 14 Harrison 3D tab.
   POST /api/product { url } -> { name, size } read from a product page (sizes only; never the page itself). Many stores block this: the form then asks for the size text.
   POST /api/model (a .glb, up to 8 MB, 20 a day) -> { id }; GET /api/model/<id> -> the file (KV "model:<id>", id = fingerprint of the file, so a repeat upload costs nothing) */
const MODEL_MAX = 8_000_000, MODELS_PER_DAY = 20, LINKS_PER_DAY = 60;
const publicHost = (u) => u.protocol === 'https:' && !u.port && !u.username && !u.password && /^(?:[a-z0-9-]+\.)+[a-z]{2,24}$/i.test(u.hostname) && !/\.(?:local|internal|localhost|test|lan|home|corp)$/i.test(u.hostname);
async function readBytes(res, max) { // stop reading at max bytes
  const parts = []; let n = 0;
  const reader = res.body.getReader();
  while (n < max) { const { done, value } = await reader.read(); if (done) break; parts.push(value); n += value.length; }
  reader.cancel().catch(() => {});
  return new Blob(parts).arrayBuffer();
}
const readCapped = async (res, max) => new TextDecoder().decode(await readBytes(res, max));
/* Photos a product page offers for link previews: share tags first, then its product data. Only plain https addresses on public sites. */
function pagePhotos(html, data, base) {
  const raw = [...html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url|:url)?|twitter:image(?::src)?)["'][^>]*>/gi)].map((m) => /content=(?:"([^"]+)"|'([^']+)')/i.exec(m[0])).map((m) => m?.[1] || m?.[2]);
  for (const m of data.matchAll(/"image"\s*:\s*(\[[^\]]{1,6000}\]|"[^"]{1,900}")/g)) for (const q of m[1].matchAll(/"((?:https?:)?\\?\/\\?\/[^"]{4,900})"/g)) raw.push(q[1].replace(/\\\//g, '/'));
  const out = []; for (const v of raw) { let u; try { u = new URL(String(v).replace(/&amp;/g, '&'), base); } catch { continue; } if (u.protocol === 'http:') u.protocol = 'https:'; if (publicHost(u) && u.href.length <= 400 && !/\.svg(?:$|\?)|logo|placeholder|\/(?:undefined|null)$/i.test(u.href) && !out.some((o) => o.split('?')[0] === u.href.split('?')[0])) out.push(u.href); if (out.length === 4) break; }
  return out;
}
const PICTURE = /^image\/(?:jpeg|png|webp|gif|avif)$/, typeOf = (r) => (r.headers.get('content-type') || '').split(';')[0].toLowerCase();
async function capped(r, max) { // the body, or null when it is over max bytes
  if (+(r.headers.get('content-length') || 0) > max) return null; const b = await readBytes(r, max + 1); return b.byteLength > max ? null : b;
}
/* A picture from a link, for wall art: the link is the picture itself, or a page that offers one for link previews. The browser shrinks it and saves its own copy. */
const PICTURE_MAX = 10_000_000;
async function picture(req, env) {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!hasJson(req)) return json({ error: 'Send JSON.' }, 415);
  let u; try { u = new URL(String((await req.json())?.url).slice(0, 2000)); if (/(^|\.)google\.[a-z.]+$/i.test(u.hostname) && u.searchParams.get('imgurl')) u = new URL(u.searchParams.get('imgurl')); } catch { return json({ error: "That link won't open" }, 400); }
  if (!publicHost(u)) return json({ error: "That link won't open" }, 400);
  const rate = 'product-rate:' + new Date().toISOString().slice(0, 10), n = +(await env.STATE.get(rate)) || 0;
  if (n >= LINKS_PER_DAY) return json({ error: 'Too many links today. Use + Photo instead' }, 429);
  await env.STATE.put(rate, String(n + 1), { expirationTtl: 2 * 86400 });
  const get = async (u) => { for (let hop = 0; hop < 5; hop++) { if (!publicHost(u)) return null; const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(9000), headers: { accept: 'image/jpeg,image/png,image/webp,text/html;q=0.8,*/*;q=0.5', 'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)' } }), to = r.status >= 300 && r.status < 400 && r.headers.get('location'); if (!to) return r.ok && r.body ? { r, u } : null; u = new URL(to, u); } return null; };
  const send = async (r) => { const b = await capped(r, PICTURE_MAX); return b ? new Response(b, { headers: { 'content-type': typeOf(r), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } }) : json({ error: 'That picture is over 10 MB' }, 413); };
  try {
    const a = await get(u); if (a && PICTURE.test(typeOf(a.r))) return await send(a.r);
    if (a && /html/.test(typeOf(a.r))) for (const p of pagePhotos(await readCapped(a.r, 1_500_000), '', a.u)) { const q = await get(new URL(p)).catch(() => null); if (q && PICTURE.test(typeOf(q.r))) return await send(q.r); }
  } catch { /* blocked or slow */ }
  return json({ error: "That site won't share its picture. Save it and use + Photo" }, 422);
}
async function photoData(link) { // the first photo itself, so the browser can read its color
  try {
    let u = new URL(link);
    for (let hop = 0; hop < 3; hop++) {
      if (!publicHost(u)) return ''; const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(6000), headers: { accept: 'image/jpeg,image/png,image/webp', 'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)' } });
      const to = r.status >= 300 && r.status < 400 && r.headers.get('location'); if (to) { u = new URL(to, u); continue; }
      const type = (r.headers.get('content-type') || '').split(';')[0].toLowerCase(); if (!r.ok || !/^image\/(?:jpeg|png|webp)$/.test(type) || +(r.headers.get('content-length') || 0) > 2_000_000) return '';
      const b = new Uint8Array(await readBytes(r, 2_000_001)); if (b.length > 2_000_000) return ''; let t = ''; for (let i = 0; i < b.length; i += 8192) t += String.fromCharCode(...b.subarray(i, i + 8192)); return `data:${type};base64,${btoa(t)}`;
    }
  } catch { /* no photo to read */ } return '';
}
async function product(req, env) {
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!hasJson(req)) return json({ error: 'Send JSON.' }, 415);
  let u, specs; try { const sent = await req.json(); specs = !!sent?.specs; u = new URL(String(sent?.url).slice(0, 2000)); } catch { return json({ error: 'bad link' }, 400); }
  if (!publicHost(u)) return json({ error: 'bad link' }, 400);
  const rate = 'product-rate:' + new Date().toISOString().slice(0, 10), n = +(await env.STATE.get(rate)) || 0;
  if (n >= LINKS_PER_DAY) return json({ error: 'Too many links today. Paste the size instead.' }, 429);
  await env.STATE.put(rate, String(n + 1), { expirationTtl: 2 * 86400 });
  let html = '';
  try {
    for (let hop = 0; hop < 5; hop++) {
      if (!publicHost(u)) return json({ error: 'bad link' }, 400);
      const r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(9000), headers: { accept: 'text/html', 'accept-language': 'en-US,en', 'user-agent': 'Mozilla/5.0 (compatible; LinkPreview/1.0)' } });
      const to = r.status >= 300 && r.status < 400 && r.headers.get('location');
      if (to) { u = new URL(to, u); continue; }
      if (r.ok && r.body && /html/i.test(r.headers.get('content-type') || '')) html = await readCapped(r, 1_500_000);
      break;
    }
  } catch { /* blocked or slow: no size */ }
  const plain = (s) => s.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&(?:quot|#34);/g, '"').replace(/&(?:#39|#x27|apos);/g, "'").replace(/\s+/g, ' ').trim();
  const og = /<meta[^>]+(?:property|name)=["']og:title["'][^>]*content=(?:"([^"]{1,300})"|'([^']{1,300})')/i.exec(html), title = /<title[^>]*>([^<]{1,300})/i.exec(html);
  let name = plain(og?.[1] || og?.[2] || title?.[1] || '').split(/\s+[|\u2013\u2014-]\s+/)[0].slice(0, 60);
  if (/^(?:access denied|just a moment|robot|attention required|page not found|sorry)/i.test(name)) { name = ''; html = ''; }
  const text = plain(html.replace(/<(script|style|svg)\b(?![^>]*json)[\s\S]*?<\/\1>/gi, ' '));
  const data = [...html.matchAll(/<script[^>]+json[^>]*>([\s\S]{1,400000}?)<\/script>/gi)].map((m) => m[1]).join(' ').slice(0, 600000);
  if (specs) { // a projector or screen link: the page's own name and figures, nothing more
    const full = plain(og?.[1] || og?.[2] || title?.[1] || '').replace(/^Amazon\.com\s*:\s*/i, '').split(/\s+[|\u2013\u2014]\s+|\s+:\s+/)[0].slice(0, 120);
    const meta = /<meta[^>]+(?:product|og):price:amount["'][^>]*content=["']([\d.,]+)/i.exec(html)?.[1];
    return json({ name: html ? full : '', read: !!html, specs: html ? readSpecs(text, (meta ? `"price":"${meta}" ` : '') + data) : null });
  }
  const type = guessShape(name), photos = pagePhotos(html, data, u), pic = photos.length ? await photoData(photos[0]) : '';
  return json({ name, photos, pic, size: html ? parseSize(name, type) || parsePage(text, type) || parsePage(data, type) : null });
}
async function models(req, env, url) {
  const id = url.pathname.slice('/api/model/'.length);
  if (req.method === 'GET' && /^[a-f0-9]{24}$/.test(id)) {
    const f = await env.STATE.get('model:' + id, 'arrayBuffer');
    return f ? new Response(f, { headers: { 'content-type': 'model/gltf-binary', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : json({ error: 'not found' }, 404);
  }
  if (url.pathname !== '/api/model') return json({ error: 'not found' }, 404);
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if ((req.headers.get('content-type') || '').split(';')[0] !== 'model/gltf-binary') return json({ error: 'Send a .glb file.' }, 415);
  if (+(req.headers.get('content-length') || 0) > MODEL_MAX) return json({ error: 'That file is over 8 MB.' }, 413);
  const buf = await req.arrayBuffer(), dv = new DataView(buf);
  if (buf.byteLength > MODEL_MAX) return json({ error: 'That file is over 8 MB.' }, 413);
  if (buf.byteLength < 20 || dv.getUint32(0, true) !== 0x46546c67 || dv.getUint32(4, true) !== 2 || dv.getUint32(8, true) !== buf.byteLength) return json({ error: "That isn't a working .glb file." }, 400);
  const key = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
  if (await env.STATE.get('model:' + key, 'stream')) return json({ id: key });
  const rate = 'model-rate:' + new Date().toISOString().slice(0, 10), n = +(await env.STATE.get(rate)) || 0;
  if (n >= MODELS_PER_DAY) return json({ error: 'Too many 3D files today. Try again tomorrow.' }, 429);
  await env.STATE.put(rate, String(n + 1), { expirationTtl: 2 * 86400 });
  await env.STATE.put('model:' + key, buf);
  return json({ id: key }, 201);
}
const PHOTO_MAX = 400_000, PHOTOS_PER_DAY = 40;
async function photos(req, env, url) { // reference photos someone adds by hand, shrunk by the browser first
  const id = url.pathname.slice('/api/photo/'.length);
  if (req.method === 'GET' && /^[a-f0-9]{24}$/.test(id)) {
    const f = await env.STATE.get('photo:' + id, 'arrayBuffer');
    return f ? new Response(f, { headers: { 'content-type': 'image/jpeg', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' } }) : json({ error: 'not found' }, 404);
  }
  if (url.pathname !== '/api/photo') return json({ error: 'not found' }, 404);
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if ((req.headers.get('content-type') || '').split(';')[0] !== 'image/jpeg') return json({ error: 'Send a photo.' }, 415);
  if (+(req.headers.get('content-length') || 0) > PHOTO_MAX) return json({ error: 'That photo is too big.' }, 413);
  const buf = await req.arrayBuffer(), b = new Uint8Array(buf);
  if (b.length > PHOTO_MAX) return json({ error: 'That photo is too big.' }, 413);
  if (b.length < 100 || b[0] !== 0xff || b[1] !== 0xd8 || b[2] !== 0xff) return json({ error: "That isn't a working photo." }, 400);
  const key = [...new Uint8Array(await crypto.subtle.digest('SHA-256', buf))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
  if (await env.STATE.get('photo:' + key, 'stream')) return json({ id: key });
  const rate = 'photo-rate:' + new Date().toISOString().slice(0, 10), n = +(await env.STATE.get(rate)) || 0;
  if (n >= PHOTOS_PER_DAY) return json({ error: 'Too many photos today. Try again tomorrow.' }, 429);
  await env.STATE.put(rate, String(n + 1), { expirationTtl: 2 * 86400 });
  await env.STATE.put('photo:' + key, buf);
  return json({ id: key }, 201);
}
/* Walkthrough videos: GET /api/video/<id>. Put in KV by scripts/putVideo.mjs, cut into pieces ("video:<id>" = { size, piece }, "video:<id>:<n>"), so skipping around only reads what is watched. Safari won't play a video without byte ranges. */
async function video(req, env, url) {
  const id = url.pathname.slice('/api/video/'.length); if (!/^[a-f0-9]{24}$/.test(id)) return json({ error: 'not found' }, 404);
  if (req.method !== 'GET' && req.method !== 'HEAD') return json({ error: 'method' }, 405);
  const key = 'video:' + id, m = await env.STATE.get(key, { type: 'json', cacheTtl: 86400 }); if (!m) return json({ error: 'not found' }, 404);
  const headers = { 'content-type': 'video/mp4', 'accept-ranges': 'bytes', 'cache-control': 'public, max-age=31536000, immutable', 'x-content-type-options': 'nosniff' };
  const r = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get('range') || ''), part = !!r && !!(r[1] || r[2]); let from = 0, to = m.size - 1;
  if (part) { if (r[1]) { from = +r[1]; if (r[2]) to = Math.min(to, +r[2]); } else from = Math.max(0, m.size - +r[2]); }
  if (from > to) return new Response(null, { status: 416, headers: { 'content-range': `bytes */${m.size}` } });
  if (part) headers['content-range'] = `bytes ${from}-${to}/${m.size}`;
  const status = part ? 206 : 200, len = to - from + 1; if (req.method === 'HEAD') return new Response(null, { status, headers: { ...headers, 'content-length': String(len) } });
  let at = from; const out = new FixedLengthStream(len);
  new ReadableStream({ async pull(c) {
    if (at > to) return c.close();
    const n = Math.floor(at / m.piece), b = await env.STATE.get(`${key}:${n}`, { type: 'arrayBuffer', cacheTtl: 86400 }); if (!b) throw new Error('missing piece');
    const s = at - n * m.piece, e = Math.min(b.byteLength, s + to - at + 1); at += e - s; c.enqueue(new Uint8Array(b, s, e - s));
  } }, { highWaterMark: 0 }).pipeTo(out.writable).catch(() => {}); // they closed it or skipped ahead
  return new Response(out.readable, { status, headers });
}
async function lookups(req, env, url) {
  const queue = async () => ((await env.STATE.get('lk.queue', 'json')) || []).filter((q) => Date.now() - q.t < 120000); // a request nobody took in 2 minutes is dropped
  if (url.pathname === '/api/lookup-queue') {
    if (!(await helperOk(req, env))) return json({ error: 'auth' }, 401);
    return json(await queue());
  }
  if (url.pathname === '/api/lookup' && req.method === 'POST') {
    let body; try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
    const src = listingSource(body?.url);
    if (!src) return json({ error: 'Only Zillow and StreetEasy links can be looked up.' }, 400);
    const have = await env.STATE.get('lk:' + src.id, 'json');
    if (have?.state === 'done' && !have.error && Date.now() - have.t < DAY) return json(have); // a failed read is tried again
    const q = (await queue()).filter((x) => x.id !== src.id);
    q.push({ id: src.id, url: src.url, t: Date.now() });
    await env.STATE.put('lk.queue', JSON.stringify(q.slice(-20)));
    // Details already read stay under the pending mark: an added listing's photos and pin come from here.
    await env.STATE.put('lk:' + src.id, JSON.stringify({ ...(have?.zpid ? have : {}), state: 'pending', t: Date.now() }), have?.zpid ? undefined : { expirationTtl: 30 * 86400 });
    return json({ state: 'pending', id: src.id });
  }
  let id = null;
  try { id = decodeURIComponent(url.pathname.slice('/api/lookup/'.length)); } catch { /* bad escape */ }
  if (!id || !lookupId(id)) return json({ error: 'not found' }, 404);
  const m = [null, id];
  if (req.method === 'GET') return json((await env.STATE.get('lk:' + m[1], 'json')) || { state: 'none' });
  if (req.method !== 'PUT') return json({ error: 'method' }, 405);
  if (!(await helperOk(req, env))) return json({ error: 'auth' }, 401);
  let r; try { r = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
  const s = (v, n) => (typeof v === 'string' ? v.slice(0, n) : ''), num = (v) => (Number.isFinite(v) ? v : null);
  const amen = (a) => (a && (a.v === 'Yes' || a.v === 'No') && typeof a.why === 'string' && a.why.length <= 140 ? { v: a.v, why: a.why } : undefined);
  const out = r?.error ? { state: 'done', error: s(r.error, 200), t: Date.now() } : {
    state: 'done', zpid: /^\d{1,20}$/.test(String(r?.zpid)) ? String(r.zpid) : /^\d+$/.test(m[1]) ? m[1] : '', address: s(r?.address, 240), price: num(r?.price), beds: num(r?.beds), baths: num(r?.baths), desc: s(r?.desc, 6000),
    lat: num(r?.lat), lng: num(r?.lng), status: s(r?.status, 40), photos: Array.isArray(r?.photos) ? r.photos.filter((h) => /^[a-f0-9]{32}$/.test(h)).slice(0, 80) : [], dw: amen(r?.dw), wd: amen(r?.wd), t: Date.now() };
  const was = out.error ? await env.STATE.get('lk:' + m[1], 'json') : null;
  // Details that were read are kept for good; a failed read never replaces them (t: 0 = old, so the next paste reads it again).
  await env.STATE.put('lk:' + m[1], JSON.stringify(was?.zpid ? { ...was, state: 'done', t: 0 } : out), out.error && !was?.zpid ? { expirationTtl: 30 * 86400 } : undefined);
  await env.STATE.put('lk.queue', JSON.stringify((await queue()).filter((x) => x.id !== m[1])));
  return json({ ok: true });
}

// Every tab's own link (PATHS in public/app.js; also run_worker_first in wrangler.jsonc).
const TAB_PATHS = ['/map', '/list', '/inquiries', '/14-harrison-3d', '/22-starr-3d', '/250-menahan-3d', '/253-stockholm-3d', '/14h-buy', '/wifi', '/projector'];

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // Zillow status of every listing ({ "<zpid>": { s: "OFF_MARKET", t } }), checked about once a day by the lookup helper: off-market ones get a red X.
    if (url.pathname === '/api/status') {
      if (req.method === 'GET') return json((await env.STATE.get('status', 'json')) || {});
      if (req.method !== 'PUT') return json({ error: 'method' }, 405);
      if (!(await helperOk(req, env))) return json({ error: 'auth' }, 401);
      let b; try { b = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
      if (!record(b, (v, k) => /^\d{1,20}$/.test(k) && record(v, () => true) && isText(v.s) && v.s.length <= 40 && Number.isFinite(v.t))) return json({ error: 'bad shape' }, 400);
      try { await env.STATE.put('status', JSON.stringify(b)); } catch { return json({ error: 'storage' }, 503); }
      return json({ ok: true });
    }
    if (url.pathname === '/api/lookup' || url.pathname === '/api/lookup-queue' || url.pathname.startsWith('/api/lookup/')) {
      try { return await lookups(req, env, url); } catch { return json({ error: 'storage' }, 503); }
    }
    if (url.pathname === '/api/picture') {
      try { return await picture(req, env); } catch { return json({ error: "That link won't open" }, 400); }
    }
    if (url.pathname === '/api/product') {
      try { return await product(req, env); } catch { return json({ error: 'Could not look that up right now. Paste the size instead.' }, 503); }
    }
    if (url.pathname === '/api/model' || url.pathname.startsWith('/api/model/')) {
      try { return await models(req, env, url); } catch { return json({ error: 'Cloudflare could not save the file. Try again.' }, 503); }
    }
    if (url.pathname === '/api/photo' || url.pathname.startsWith('/api/photo/')) {
      try { return await photos(req, env, url); } catch { return json({ error: 'Cloudflare could not save the photo. Try again.' }, 503); }
    }
    if (url.pathname.startsWith('/api/video/')) {
      try { return await video(req, env, url); } catch { return json({ error: 'storage' }, 503); }
    }
    if (url.pathname === '/api/feedback' || url.pathname.startsWith('/api/feedback/')) {
      try { return await feedback(req, env, url); } catch { return json({ error: 'Cloudflare could not save the note. Try again.' }, 503); }
    }
    if (url.pathname === '/api/listings') {
      try { return await listings(req, env); } catch { return json({ error: 'Cloudflare could not load or save the listings. Try again.' }, 503); }
    }
    // Bot-found listings: written once a day by the scan (wrangler kv key put bot ...), read-only here.
    if (url.pathname === '/api/bot') return req.method === 'GET' ? json((await env.STATE.get('bot', 'json')) || []) : json({ error: 'method' }, 405);
    // Every match of the same search, unjudged (KV "bot.all", replaced by each scan): the map's Bot all tab.
    if (url.pathname === '/api/bot-all') return req.method === 'GET' ? json((await env.STATE.get('bot.all', 'json')) || []) : json({ error: 'method' }, 405);
    // Every rennit.nyc listing (KV "manny", replaced daily by scripts/manny-scan.mjs): the map's Manny tab.
    // Units Evan has sent an inquiry about (KV "inquired": [{ address, date, site }]), from confirmation emails; written by the daily scan.
    if (url.pathname === '/api/inquired') return req.method === 'GET' ? json((await env.STATE.get('inquired', 'json')) || []) : json({ error: 'method' }, 405);
    // Replies to those inquiries (KV "replies": [{ address, from, date, via: 'email'|'text', text, site }]), written by a separate job.
    if (url.pathname === '/api/replies') return req.method === 'GET' ? json((await env.STATE.get('replies', 'json')) || []) : json({ error: 'method' }, 405);
    if (url.pathname === '/api/proj-research') return req.method === 'GET' ? json((await env.STATE.get('proj.research', 'json')) || {}) : json({ error: 'method' }, 405); // written by scripts/projectorResearch.mjs on the Mac
    // 14H Buy: Marketplace listings the furniture search found (KV "buy.finds", written by scripts/buy-finds.mjs), read-only here.
    if (url.pathname === '/api/buy-finds') return req.method === 'GET' ? json((await env.STATE.get('buy.finds', 'json')) || { sheets: [], list: [] }) : json({ error: 'method' }, 405);
    // Mike's Nooklyn profile and collections, still for rent (KV "mike", replaced daily by scripts/mike-scan.mjs): the map's Mike tab.
    if (url.pathname === '/api/mike') return req.method === 'GET' ? json((await env.STATE.get('mike', 'json')) || []) : json({ error: 'method' }, 405);
    if (url.pathname === '/api/manny') return req.method === 'GET' ? json((await env.STATE.get('manny', 'json')) || []) : json({ error: 'method' }, 405);
    // StreetEasy page per Zillow ID, found by the daily scan (KV "se.links"): { zpid: "/building/<slug>/<unit>" | "none" }.
    if (url.pathname === '/api/se-links') return req.method === 'GET' ? json((await env.STATE.get('se.links', 'json')) || {}) : json({ error: 'method' }, 405);
    // Floor plans for bot finds (KV key "fp:<zpid>", written by the scan); 204 when there's none, so the page logs no errors.
    const fp = url.pathname.match(/^\/api\/fp\/(\d+|se-[a-z0-9-]{1,120})$/);
    if (fp) { const v = await env.STATE.get('fp:' + fp[1]); return v ? new Response(v, { headers: { 'content-type': 'application/json', 'cache-control': 'no-cache' } }) : new Response(null, { status: 204 }); }
    if (url.pathname === '/api/state') {
      if (req.method === 'GET') {
        const st = (await env.STATE.get('state', 'json')) || { data: null, ts: 0 };
        // ?ts=<the copy this device already has>: unchanged -> just the ts (the 30-second check then moves ~40 bytes, not the whole copy)
        const have = url.searchParams.get('ts');
        return have && st.data && have === String(st.ts) ? json({ same: true, ts: st.ts }) : json(st);
      }
      if (req.method === 'PUT') {
        if (!hasJson(req)) return json({ error: 'Send JSON edits.' }, 415);
        let body;
        try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
        // All three parts every time (an empty save would wipe the others); base = the server ts the device built on.
        const base = body?.base;
        if (!record(body?.data, (value, name) => Object.hasOwn(checks, name) && checks[name](value)) || !['edits', 'board', 'places'].every((k) => k in body.data) // seen is optional: a tab still on the old page doesn't send it
          || !(base === null || base === undefined || Number.isFinite(base))) {
          return json({ error: 'bad shape' }, 400);
        }
        if (JSON.stringify(body).length > 1_000_000) return json({ error: 'too big' }, 413);
        // Keep the previous copy so a bad write can be undone by hand.
        try {
          const prev = await env.STATE.get('state');
          const old = prev ? JSON.parse(prev) : null;
          // Built on an older copy than the one stored: refuse, the device merges and retries. (KV has no atomic
          // compare-and-set, so two saves in the same instant can still race; this closes the usual gap of seconds to hours.)
          if (old?.data && base !== old.ts) return json({ error: 'stale', ts: old.ts }, 409);
          if (!('seen' in body.data) && old?.data?.seen) body.data.seen = old.data.seen; // a tab on the old page doesn't send seen: keep it
          if (old?.data && JSON.stringify(old.data) === JSON.stringify(body.data)) return json({ ok: true, ts: old.ts }); // nothing changed: don't spend writes or lose the backup
          const ts = Math.max(Date.now(), (Number.isFinite(old?.ts) ? old.ts : 0) + 1); // the server's clock, never a device's
          if (prev) await env.STATE.put('state.prev', prev);
          await env.STATE.put('state', JSON.stringify({ data: body.data, ts }));
          return json({ ok: true, ts });
        } catch { return json({ error: 'storage' }, 503); } // e.g. the daily write limit: the browser keeps its copy and retries
      }
      return json({ error: 'method' }, 405);
    }
    const tab = url.pathname.replace(/\/$/, ''), isTab = TAB_PATHS.includes(tab);
    if (isTab && tab !== url.pathname) return Response.redirect(url.origin + tab + url.search, 301); // the page's files load relative to the top folder
    const res = await env.ASSETS.fetch(isTab ? new Request(new URL('/', url), req) : req); // each tab's own link serves the same page
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    return new HTMLRewriter().on('head', { element(e) { e.append('<script src="sync.js"></script>', { html: true }); } }).transform(res);
  },
};
