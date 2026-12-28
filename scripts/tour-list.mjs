// Tours to request: every P1/P2/P3 listing not inquired yet, read from the live site. Removed and off-market ones are
// included and flagged (removed / offMarket), since Evan wants those messaged too when the listing still has a form.
// Read-only. Prints JSON: [{ id, pri, address, price, se, zillow, removed, offMarket }]. se = StreetEasy page (or null), zillow = Zillow page (or null).
// Used by the "send tours" routine (scripts/TOURS.md). Usage: node scripts/tour-list.mjs
const B = 'https://apartment-hunt.evanhaacke.workers.dev';
const get = async (p, d) => { try { const r = await fetch(B + p, { cache: 'no-store' }); return r.ok ? await (/\.csv$/.test(p) ? r.text() : r.json()) : d; } catch { return d; } };

// Same address matching as the site (public/app.js addrKey), so "1505 Gates Ave APT 1R" = "1505 Gates Avenue #1R".
const ADDR_SUF = { avenue: 'ave', av: 'ave', street: 'st', place: 'pl', road: 'rd', boulevard: 'blvd', drive: 'dr', court: 'ct', lane: 'ln' };
const addrKey = (a) => String(a || '').toLowerCase().split(',')[0].replace(/\b(apt|apartment|unit)\b\.?|#/g, ' # ').replace(/[^a-z0-9# ]/g, ' ')
  .split(/\s+/).filter(Boolean).map((w) => ADDR_SUF[w] || w).join(' ').replace(/ # /g, '#').replace(/#\s*$/, '');

function parseCSV(t) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (q) { if (c === '"' && t[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && t[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows;
}

const [state, csv, added, bot, all, manny, inq, seLinks, seData, status, mike] = await Promise.all([
  get('/api/state', {}), get('/data/listings.csv', ''), get('/api/listings', []), get('/api/bot', []), get('/api/bot-all', []),
  get('/api/manny', []), get('/api/inquired', []), get('/api/se-links', {}), get('/data/streeteasy.json', {}), get('/api/status', {}), get('/api/mike', []),
]);
const edits = (state.data || state).edits || {};
const inquired = new Set((Array.isArray(inq) ? inq : []).map((q) => addrKey(q.address)));

// Every listing the site knows, by id: { address, price, link }.
const known = {};
const rows = parseCSV(csv), h = {};
(rows[0] || []).forEach((n, i) => { const k = n.trim().toLowerCase(); if (!(k in h)) h[k] = i; });
for (const r of rows.slice(1)) {
  const link = (r[h.link] || '').trim(); if (!link) continue;
  const id = link.match(/(\d+)_zpid/)?.[1] || link;
  known[id] ||= { address: (r[h.address] || '').trim(), price: (r[h.price] || '').trim(), link };
}
for (const r of Array.isArray(added) ? added : []) known[r.id] ||= { address: r.address, price: r.price, link: r.url };
for (const b of [...(Array.isArray(bot) ? bot : []), ...(Array.isArray(all) ? all : []), ...(Array.isArray(manny) ? manny : []).map((b) => ({ ...b, id: 'rn' + b.id })), ...(Array.isArray(mike) ? mike : []).map((b) => ({ ...b, id: 'nk' + b.id }))]) {
  const id = String(b.zpid || b.id || ''); if (id) known[id] ||= { address: b.address, price: b.price, link: b.link };
}

const out = [];
for (const [id, e] of Object.entries(edits)) {
  if (!/^P[123]$/.test(e.pri || '')) continue;
  if (e.sold === 'Yes') continue; // Evan marked it sold on the site
  const k = known[id] || {};
  const isSe = id.startsWith('se:');
  const address = e.address || k.address || (isSe ? id.slice(3).split('/').slice(2).join(' ') : '');
  const zpid = /^\d+$/.test(id) ? id : '';
  const s = zpid && status[zpid]?.s;
  const offMarket = !!(s && !/^(FOR_RENT|FOR_SALE|UNKNOWN)$/.test(s)) || /off.?market|rented/i.test(e.price || k.price || '');
  if (address && inquired.has(addrKey(address))) continue; // already messaged
  const sePath = isSe ? id.slice(3) : seLinks[zpid] !== 'none' && (seLinks[zpid] || seData[zpid]?.path);
  out.push({
    id, pri: e.pri, address, price: e.price || k.price || '', removed: e.dismissed === true, offMarket,
    se: sePath && /^\/building\//.test(sePath) ? 'https://streeteasy.com' + sePath : null,
    zillow: zpid ? `https://www.zillow.com/homedetails/${zpid}_zpid/` : /zillow\.com/.test(k.link || '') ? k.link : null,
  });
}
out.sort((a, b) => a.pri.localeCompare(b.pri));
console.log(JSON.stringify(out, null, 1));
