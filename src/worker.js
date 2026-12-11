import { addedListing } from '../public/listing-source.js';

// Apartment Hunt worker: serves the static site, adds sync.js to the page, and stores listings and edits.
// GET /api/state  -> { data, ts } (anyone with the link can read; the site is public anyway)
// PUT /api/state  -> saves shared listing edits and places
// GET /api/bot    -> the daily scan's listings (KV key "bot"), [] if none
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
};
const editValue = (value, field) => {
  if (value === null) return true;
  if (Object.hasOwn(choices, field)) return choices[field].includes(value);
  if (['reviewed', 'mine', 'dismissed'].includes(field)) return typeof value === 'boolean';
  return isText(value);
};
const mapPlace = (p) => record(p, () => true) && (p.gone === true
  || (isText(p.name) && isText(p.addr) && ['friend', 'bar', 'club', 'food', 'other'].includes(p.type)
    && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90 && Number.isFinite(p.lng) && Math.abs(p.lng) <= 180));
const checks = {
  edits: (edits) => record(edits, (fields) => record(fields, editValue)),
  board: (board) => record(board, (columns) => record(columns, (ids) => Array.isArray(ids) && ids.every(isText))),
  places: (places) => record(places, mapPlace),
};

async function listings(req, env) {
  if (req.method === 'GET') {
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
    return json(result);
  }
  if (req.method !== 'POST') return json({ error: 'method' }, 405);
  if (!hasJson(req)) return json({ error: 'Send a JSON listing.' }, 415);
  let listing;
  try { listing = addedListing(await req.json()); } catch { /* invalid JSON */ }
  if (!listing) return json({ error: 'Enter a supported listing link and address.' }, 400);
  const key = listingsPrefix + listing.id;
  if (await env.STATE.get(key)) return json({ error: 'This listing is already saved.' }, 409);
  await env.STATE.put(key, JSON.stringify(listing));
  return json(listing, 201);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/api/listings') {
      try { return await listings(req, env); } catch { return json({ error: 'Cloudflare could not load or save the listings. Try again.' }, 503); }
    }
    // Bot-found listings: written once a day by the scan (wrangler kv key put bot ...), read-only here.
    if (url.pathname === '/api/bot') return req.method === 'GET' ? json((await env.STATE.get('bot', 'json')) || []) : json({ error: 'method' }, 405);
    // Floor plans for bot finds (KV key "fp:<zpid>", written by the scan); 204 when there's none, so the page logs no errors.
    const fp = url.pathname.match(/^\/api\/fp\/(\d+)$/);
    if (fp) { const v = await env.STATE.get('fp:' + fp[1]); return v ? new Response(v, { headers: { 'content-type': 'application/json', 'cache-control': 'no-cache' } }) : new Response(null, { status: 204 }); }
    if (url.pathname === '/api/state') {
      if (req.method === 'GET') return json((await env.STATE.get('state', 'json')) || { data: null, ts: 0 });
      if (req.method === 'PUT') {
        if (!hasJson(req)) return json({ error: 'Send JSON edits.' }, 415);
        let body;
        try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
        // All three parts every time (an empty save would wipe the others); base = the server ts the device built on.
        const base = body?.base;
        if (!record(body?.data, (value, name) => Object.hasOwn(checks, name) && checks[name](value)) || !Object.keys(checks).every((k) => k in body.data)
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
          if (old?.data && JSON.stringify(old.data) === JSON.stringify(body.data)) return json({ ok: true, ts: old.ts }); // nothing changed: don't spend writes or lose the backup
          const ts = Math.max(Date.now(), (Number.isFinite(old?.ts) ? old.ts : 0) + 1); // the server's clock, never a device's
          if (prev) await env.STATE.put('state.prev', prev);
          await env.STATE.put('state', JSON.stringify({ data: body.data, ts }));
          return json({ ok: true, ts });
        } catch { return json({ error: 'storage' }, 503); } // e.g. the daily write limit: the browser keeps its copy and retries
      }
      return json({ error: 'method' }, 405);
    }
    const res = await env.ASSETS.fetch(req);
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    return new HTMLRewriter().on('head', { element(e) { e.append('<script src="sync.js"></script>', { html: true }); } }).transform(res);
  },
};
