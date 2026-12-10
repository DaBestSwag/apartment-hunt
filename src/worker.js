// Apartment Hunt worker: serves the static site, adds sync.js to the page, and stores the shared edits.
// GET /api/state  -> { data, ts } (anyone with the link can read; the site is public anyway)
// PUT /api/state  -> needs header X-Edit-Key matching the EDIT_KEY secret
// GET /api/bot    -> the daily scan's listings (KV key "bot"), [] if none
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    // Bot-found listings: written once a day by the scan (wrangler kv key put bot ...), read-only here.
    if (url.pathname === '/api/bot') return req.method === 'GET' ? json((await env.STATE.get('bot', 'json')) || []) : json({ error: 'method' }, 405);
    // Floor plans for bot finds (KV key "fp:<zpid>", written by the scan); 204 when there's none, so the page logs no errors.
    const fp = url.pathname.match(/^\/api\/fp\/(\d+)$/);
    if (fp) { const v = await env.STATE.get('fp:' + fp[1]); return v ? new Response(v, { headers: { 'content-type': 'application/json', 'cache-control': 'no-cache' } }) : new Response(null, { status: 204 }); }
    if (url.pathname === '/api/state') {
      if (req.method === 'GET') return json((await env.STATE.get('state', 'json')) || { data: null, ts: 0 });
      if (req.method === 'PUT') {
        if (!env.EDIT_KEY || req.headers.get('x-edit-key') !== env.EDIT_KEY) return json({ error: 'locked' }, 403);
        let body;
        try { body = await req.json(); } catch { return json({ error: 'bad json' }, 400); }
        if (!body || !body.data || typeof body.data !== 'object' || Array.isArray(body.data) || !Number.isFinite(body.ts)) return json({ error: 'bad shape' }, 400);
        if (JSON.stringify(body).length > 1_000_000) return json({ error: 'too big' }, 413);
        // Keep the previous copy so a bad write can be undone by hand.
        try {
          const prev = await env.STATE.get('state');
          const next = JSON.stringify({ data: body.data, ts: body.ts });
          if (prev && prev.slice(0, prev.lastIndexOf(',"ts":')) === next.slice(0, next.lastIndexOf(',"ts":'))) return json({ ok: true, ts: body.ts }); // nothing changed: don't spend writes or lose the backup
          if (prev) await env.STATE.put('state.prev', prev);
          await env.STATE.put('state', next);
          return json({ ok: true, ts: body.ts });
        } catch { return json({ error: 'storage' }, 503); } // e.g. the daily write limit: the browser keeps its copy and retries
      }
      return json({ error: 'method' }, 405);
    }
    const res = await env.ASSETS.fetch(req);
    if (!(res.headers.get('content-type') || '').includes('text/html')) return res;
    return new HTMLRewriter().on('head', { element(e) { e.append('<script src="sync.js"></script>', { html: true }); } }).transform(res);
  },
};
