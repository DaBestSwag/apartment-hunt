// The browser part of scripts/BUY-SCAN.md (steps 1-5): searches, photo sheets and listing pages. Runs on Evan's Mac only.
// READ-ONLY on Facebook: it opens pages, scrolls, closes a "Push notifications request" notice and opens "See more" in a description.
// Nothing in here can message, save or follow, and nothing here writes to the site.
//   node scripts/buy-browse.mjs saved   only Evan's saved page (about a minute) -> .feedback-cache/buy-scan/saved.json, for the same merge
//   node scripts/buy-browse.mjs scan [--only=coffee,desk] [--pages=60]   -> .feedback-cache/buy-scan/run.json (the file for `buy-finds.mjs merge`) and pages.txt (page texts, to check the sizes)
// One tab in the texts-bot Facebook window (fb-profile), one page at a time. Pauses while messenger-sync.js runs. An interrupted scan carries on where it was if started again within 3 hours.
// Exit code 3 = login page, CAPTCHA or "going too fast": the run is over, tell Evan, don't retry.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATS } from '../public/buy.js';
import { START, LOCKED } from '../public/h3d-items.js';
import { place } from './buy-finds.mjs';

const SITE = 'https://apartment-hunt.evanhaacke.workers.dev', ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), DIR = join(ROOT, '.feedback-cache', 'buy-scan'), BOT = join(homedir(), 'texts-bot');
const opt = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=')[1] ?? d, COLS = 14, PER = 112, SHEETS = 9, WANT = 110;
const PROGRESS = join(DIR, 'progress.json'), log = (...a) => console.log(new Date().toLocaleTimeString('en-US', { hour12: false }), ...a);
const BAD = /captcha|security check|temporarily blocked|going too fast|unusual activity|confirm (it['’]s you|you['’]re human)|misusing this feature/i;
const GONE = /This listing isn['’]t available anymore|This listing is no longer available|This content isn['’]t available/i;
class Blocked extends Error {}
const read = (v) => { try { const o = typeof v === 'string' && v ? JSON.parse(v) : null; return o && typeof o === 'object' ? o : null; } catch { return null; } };
const json = async (p) => { const r = await fetch(SITE + p, { signal: AbortSignal.timeout(30_000) }); if (!r.ok) throw new Error(`${p} answered ${r.status}`); return r.json(); };
const keep = (o) => { fs.writeFileSync(PROGRESS + '.tmp', JSON.stringify(o)); fs.renameSync(PROGRESS + '.tmp', PROGRESS); };

/* The searches live in BUY-SCAN.md only. */
function searches() {
  const md = fs.readFileSync(join(ROOT, 'scripts', 'BUY-SCAN.md'), 'utf8'), line = md.split(/^## Searches.*$/m)[1]?.split('\n').find((l) => l.includes(' · '));
  const l = (line || '').trim().replace(/\.$/, '').split(' · ').map((s) => { const i = s.indexOf(':'); return { cat: s.slice(0, i).trim(), q: s.slice(i + 1).trim() }; });
  if (l.length < 10 || l.some((s) => !s.cat || !s.q)) throw new Error('could not read the searches in BUY-SCAN.md');
  return l;
}
/* Groups where Evan owns (have / bought / skip) every thing in the 3D model: not searched. A group with nothing in the model is still searched. */
function owned({ edits }) {
  const all = { ...START }, buy = edits.buy || {}, by = new Map();
  for (const [id, v] of Object.entries(edits.h3d || {})) { if (LOCKED.has(id)) continue; if (v === 'x') delete all[id]; else { const o = read(v); if (o) all[id] = o; } }
  const same = new Map(); for (const [id, o] of Object.entries(all)) { if (o.b || LOCKED.has(id) || !(o.w > 0 && o.d > 0)) continue; const k = [o.n, o.s, o.w, o.d, o.h].join('|'); if (!same.has(k)) same.set(k, { o, ids: [] }); same.get(k).ids.push(id); }
  for (const { o, ids } of same.values()) { const c = CATS.find(([, , f]) => f(o))?.[0]; if (!c) continue; const s = ids.map((id) => read(buy['g:' + id])).find(Boolean)?.s; if (!by.has(c)) by.set(c, []); by.get(c).push(['have', 'bought', 'skip'].includes(s)); }
  return new Set([...by].filter(([, l]) => l.every(Boolean)).map(([c]) => c));
}
const GROUPS = { outsofa: ['outsofa', 'outsectional'], outsectional: ['outsofa', 'outsectional'], plasticside: ['outcoffee'], steeltable: ['kitchencart'], arcade1up: ['arcade'] }; // searches whose finds land in other groups

const syncing = () => { try { execFileSync('pgrep', ['-f', '(^|/)node messenger-sync\\.js']); return true; } catch { return false; } };
const BLANK = Buffer.from('R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7', 'base64');
const within = (job, ms) => { let t; return Promise.race([job, new Promise((_, no) => { t = setTimeout(() => no(new Error(`took over ${ms / 1000} s`)), ms); })]).finally(() => clearTimeout(t)); };
const shut = (x) => (x ? within(x.close(), 10_000).catch(() => {}) : null);
const nap = (ms) => new Promise((ok) => setTimeout(ok, ms));
/* step(page, item) for each item. No pictures (the window's memory guard closes it at 3 GB) and a fresh tab every 12 pages; if the window is closed under us, wait a minute and go on. */
let pictures = false;
async function browse(items, step) {
  if (fs.existsSync(join(BOT, '.login-pause'))) throw new Blocked('Evan is signing in to the Facebook window right now');
  const { connect, setWindow } = await import(join(BOT, 'messenger-browser.js')), left = [...items], failed = [];
  for (let round = 0, tries = 0; left.length && round < 12; round++) {
    if (round) await nap(45_000);
    let browser, page;
    try {
      const c = await connect(); browser = c.browser;
      for (let n = 0; left.length; n++) {
        while (syncing()) { await shut(page); page = null; await nap(15_000); }
        if (!page || n % 12 === 0) {
          await shut(page); page = await c.ctx.newPage();
          await page.route('**/*', (r) => { // a blank picture, not an error: pages that keep asking again for a blocked picture can eat all the memory
            const k = r.request().resourceType(); return (k === 'image' && !pictures ? r.fulfill({ contentType: 'image/gif', body: BLANK }) : ['media', 'font'].includes(k) ? r.abort() : r.continue()).catch(() => {});
          });
          await setWindow(page, 'minimized'); await page.setViewportSize({ width: 1400, height: 1200 });
        }
        await within(step(page, left[0]), 150_000); left.shift(); tries = 0; await nap(3000 + Math.random() * 3000);
      }
    } catch (e) {
      if (e instanceof Blocked) throw e;
      log(`  page trouble: ${e.message.split('\n')[0]} (${left.length} left)`); if (++tries >= 3) { failed.push(left.shift()); tries = 0; }
    } finally { await shut(page); await shut(browser); }
  }
  return [...failed, ...left];
}
async function visit(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 }); await page.waitForTimeout(4000);
  const text = await page.innerText('body'), bad = text.slice(0, 1500).match(BAD);
  if (bad || /\/login|checkpoint/.test(page.url()) || await page.locator('input[name="pass"]').count()) throw new Blocked(bad?.[0] || 'Facebook shows a login page');
  const note = page.getByRole('dialog').filter({ hasText: 'Push notifications request' }).getByRole('button', { name: 'Close', exact: true });
  if (await note.count()) await note.first().click({ timeout: 3000 }).catch(() => {});
  return text;
}

const WIDE = new Set(['arcade', 'arcade1up']); // searched within 50 miles, everything else within 25
async function searchOne(page, s, done) {
  const [radius, says] = WIDE.has(s.cat) ? [81, 'Within 50 mi'] : [40, 'Within 25 mi'];
  const text = await visit(page, `https://www.facebook.com/marketplace/nyc/search?query=${encodeURIComponent(s.q)}&radius=${radius}`);
  if (!text.includes(says)) throw new Error(`the page does not say "${says}"`);
  const cards = new Map(); let still = 0;
  for (let i = 0; i < 25 && cards.size < WANT && still < 4; i++) {
    const before = cards.size;
    for (const [no, t, img] of await page.$$eval('a[href*="/marketplace/item/"]', (as) => as.map((a) => [a.href.match(/item\/(\d+)/)?.[1], a.innerText, a.querySelector('img')?.src || '']))) if (no && t.trim() && !cards.has(no)) cards.set(no, { t, img });
    still = cards.size === before ? still + 1 : 0;
    await page.mouse.move(800, 700); await page.mouse.wheel(0, 2500); await page.waitForTimeout(1800);
  }
  if (!cards.size) throw new Error('no cards');
  const l = lines(cards); done[s.cat] = l; log(`${s.cat}: ${cards.size} cards, ${l.length} kept`);
}
function lines(cards) {
  const l = [];
  for (const [no, { t, img }] of cards) {
    const p = t.split('\n').map((x) => x.trim()).filter((x) => x && !/^just listed$/i.test(x)); if (/partner listing|sponsored/i.test(t) || /ships to you/i.test(p.at(-1) || '')) continue;
    let i = 0; while (i < 2 && /^(free$|[$€£]\s?[\d,.]+$)/i.test(p[i] || '')) i++; if (!i || p.length < i + 2) continue;
    l.push({ no, img, line: `${no}|${p[0].replace(/~/g, '-')}~${p.slice(i, -1).join(' ').replace(/~/g, '-')}~${p.at(-1).replace(/~/g, '-')}` });
  }
  return l;
}
/* What Evan saved on Facebook, read to the end of the page. Reading only: nothing gets saved or unsaved. */
async function savedOnes(page, st) {
  await visit(page, 'https://www.facebook.com/marketplace/you/saved'); const cards = new Map(); let still = 0;
  for (let i = 0; i < 60 && still < 5; i++) {
    const before = cards.size;
    for (const [no, t, img] of await page.$$eval('a[href*="/marketplace/item/"]', (as) => as.map((a) => [a.href.match(/item\/(\d+)/)?.[1], a.innerText, a.querySelector('img')?.src || '']))) if (no && t.trim() && !cards.has(no)) cards.set(no, { t, img });
    still = cards.size === before ? still + 1 : 0; await page.mouse.move(800, 700); await page.mouse.wheel(0, 2500); await page.waitForTimeout(1500);
  }
  if (!cards.size) throw new Error('no saved listings on the page');
  st.saved = [...cards.keys()]; st.done.saved = lines(cards); log(`saved on Facebook: ${cards.size}, ${st.done.saved.length} still for sale`);
}
async function savedOnly() {
  fs.mkdirSync(DIR, { recursive: true }); const live = await json('/api/buy-finds'), st = { done: {} };
  const bad = await browse(['saved'], (page) => savedOnes(page, st)); if (bad.length) throw new Error('the saved page could not be read');
  const s = await sheets(['saved'], st.done, live.list), out = join(DIR, 'saved.json');
  fs.writeFileSync(out, JSON.stringify({ searches: s.searches, saved: st.saved }, null, 1)); log(`next: node scripts/buy-finds.mjs merge ${out} --dry`);
}

/* Photo sheets: squares of 100 px, 14 across. Returns the merge file's `searches`. */
async function sheets(cats, done, list) {
  const at = new Map(list.map((f) => [f.no, f])), queued = new Set(), queue = [], plain = [];
  for (const cat of cats) {
    const rest = [];
    for (const x of done[cat] || []) {
      const title = x.line.split('~')[1], fresh = (!at.has(x.no) || !at.get(x.no).i) && !queued.has(x.no) && x.img && place(cat, title);
      if (fresh && queue.length < PER * SHEETS) { queued.add(x.no); queue.push({ ...x, cat }); } else if (!queued.has(x.no)) rest.push(x.line);
    }
    if (rest.length) plain.push({ cat, items: rest });
  }
  const parts = Array.from({ length: Math.ceil(queue.length / PER) }, (_, i) => ({ i, l: queue.slice(i * PER, (i + 1) * PER) })), out = []; let blank = 0;
  pictures = true;
  const lost = await browse(parts, async (page, { i, l }) => {
    const rows = Math.ceil(l.length / COLS);
    await page.goto('about:blank'); await page.setContent(`<style>*{margin:0}body{width:1400px;display:grid;grid-template-columns:repeat(14,100px);grid-auto-rows:100px;background:#ddd}img{width:100px;height:100px;object-fit:cover;display:block}</style>${l.map((x) => `<img referrerpolicy="no-referrer" src="${x.img.replace(/"/g, '&quot;')}">`).join('')}`, { waitUntil: 'domcontentloaded' });
    await page.waitForFunction(() => [...document.images].every((m) => m.complete), null, { timeout: 60_000 }).catch(() => {});
    const ok = await page.$$eval('img', (m) => m.map((x) => x.complete && x.naturalWidth > 0)), jpg = join(DIR, `sheet-${i}.jpg`);
    for (const quality of [80, 65, 50, 35]) { await page.screenshot({ path: jpg, type: 'jpeg', quality, scale: 'css', clip: { x: 0, y: 0, width: 1400, height: rows * 100 } }); if (fs.statSync(jpg).size < 390_000) break; }
    l.forEach((x, k) => { // the photo's place counts, so one that didn't load leaves a gap ("-") and its listing goes in without a photo
      let s = out.at(-1); if (!s || s.jpg !== jpg || s.cat !== x.cat) out.push(s = { cat: x.cat, jpg, cols: COLS, rows, from: k, items: [] });
      s.items.push(ok[k] ? x.line : '-'); if (!ok[k]) { blank++; plain.push({ cat: x.cat, items: [x.line] }); }
    });
    log(`photo sheet ${i + 1} of ${parts.length}: ${ok.filter(Boolean).length} of ${l.length} photos, ${Math.round(fs.statSync(jpg).size / 1024)} KB`);
  });
  pictures = false;
  for (const { l } of lost) for (const x of l) { blank++; plain.push({ cat: x.cat, items: [x.line] }); }
  return { searches: [...out, ...plain], photos: queue.length - blank, blank };
}

/* First guess at length x depth in inches; whoever runs the scan checks it against pages.txt. */
export function guess(text) {
  const t = text.replace(/[”″“]|''/g, '"').replace(/[×✕]/g, 'x').replace(/(\d+)\s*(?:ft|feet|foot|')\s*(\d{1,2})\s*(?:"|in\b|inch)/gi, (_, f, i) => `${+f * 12 + +i} in`), N = '(\\d{1,3}(?:\\.\\d+)?)', U = '\\s*(cm|"|in(?:ch(?:es)?)?\\b\\.?)?', L = '\\s*\\(?([WLDH])?(?:idth|ength|epth|eight|igh|ong|eep|ide)?\\)?';
  const fix = (v, u) => Math.round((/cm/i.test(u || '') ? v / 2.54 : +v) * 10) / 10, two = (a, b) => (a >= 5 && b >= 5 && a <= 200 && b <= 200 ? { w: Math.max(a, b), d: Math.min(a, b) } : {});
  const m = t.match(new RegExp(`${N}${U}${L}\\s*(?:x|by|\\*)\\s*${N}${U}${L}(?:\\s*(?:x|by|\\*)\\s*${N}${U}${L})?`, 'i'));
  if (m) {
    const unit = m[8] || m[5] || m[2], v = [[m[1], m[2] || unit, m[3]], [m[4], m[5] || unit, m[6]], [m[7], m[8] || unit, m[9]]].filter((x) => x[0]).map(([a, u, l]) => [fix(a, u), (l || '').toUpperCase()]);
    const flat = v.filter(([, l]) => l !== 'H'), order = t.slice(Math.max(0, m.index - 45), m.index).match(/\(?([WLDH])\s*x\s*([WLDH])(?:\s*x\s*([WLDH]))?\)?/i);
    const use = order ? v.filter((_, i) => (order[i + 1] || '').toUpperCase() !== 'H') : flat; if (use.length >= 2) return two(use[0][0], use[1][0]);
  }
  const one = (re) => { const k = t.match(new RegExp(`\\b(?:${re})\\b[^\\d\\n]{0,12}${N}${U}`, 'i')) || t.match(new RegExp(`${N}${U}\\s*(?:${re})\\b`, 'i')); return k && k[2] ? fix(k[1], k[2]) : 0; };
  const tag = (l) => { const k = t.match(new RegExp(`(?:^|[\\s,/(])${l}\\s*[:=]\\s*${N}${U}`, 'i')); return k ? fix(k[1], k[2]) : 0; }, sides = [tag('L'), tag('W'), tag('D')].filter((v) => v >= 5 && v <= 200).sort((a, b) => b - a); if (sides.length > 1) return { w: sides[0], d: sides[1] };
  const w = one('width|wide|length|long'), d = one('depth|deep'); return w >= 5 && w <= 200 ? { w, ...(d >= 5 && d <= 200 ? { d } : {}) } : {};
}
async function pageOne(page, no, pages, texts) {
  let t = await visit(page, `https://www.facebook.com/marketplace/item/${no}/`);
  const more = page.getByRole('button', { name: 'See more', exact: true }).filter({ visible: true });
  if (await more.count()) { await more.first().click({ timeout: 3000 }).catch(() => {}); await page.waitForTimeout(600); t = await page.innerText('body'); }
  const from = t.indexOf('Buy and sell groups'), main = t.slice(from < 0 ? 0 : from + 19).split(/\nSeller information|\nSeller details|\nToday['’]s picks/)[0].trim();
  if (GONE.test(t) || /(^|\n)Sold(\n| ·)/.test(main)) { pages.push({ no, gone: true }); texts.push(`## ${no} GONE\n${GONE.test(t) ? t.match(GONE)[0] : main.slice(0, 200)}`); return; }
  if (!page.url().includes(no) || !/\nDetails\n/.test(main)) { texts.push(`## ${no} UNCLEAR (not counted)\n${main.slice(0, 200)}`); log(`  ${no}: page not recognised, left alone`); return; }
  const center = (await page.content()).match(/static_map\.php\?[^"']*?center=(-?[\d.]+)%2C(-?[\d.]+)/), town = main.match(/([^\n]+?) · Location is approximate/)?.[1] || '', desc = main.split('\nDetails\n')[0].split('\n')[0] + '\n' + main.split('\nDetails\n').slice(1).join('\n'), g = guess(desc);
  pages.push({ no, ...g, a: town, ...(center ? { lat: +center[1], lng: +center[2] } : {}) });
  texts.push(`## ${no} | guess ${g.w ? `${g.w} x ${g.d || '?'}` : 'none'} | ${town}\n${desc.replace(/\n+/g, ' / ').slice(0, 700)}`);
}

async function scan() {
  fs.mkdirSync(DIR, { recursive: true });
  let st = null; try { st = JSON.parse(fs.readFileSync(PROGRESS, 'utf8')); if (Date.now() - st.t > 3 * 3600e3 || st.over) st = null; } catch { /* no scan to carry on */ }
  st ||= { t: Date.now(), done: {}, pages: [], texts: [] };
  const only = opt('only', '').split(',').filter(Boolean), [state, live] = await Promise.all([json('/api/state'), json('/api/buy-finds')]), has = owned(state.data);
  if (live.list.length < 1000 && !process.argv.includes('--small')) throw new Error(`the site has only ${live.list.length} saved listings; expected about 3,000`);
  const all = searches().filter((s) => !only.length || only.includes(s.cat)), run = all.filter((s) => !(GROUPS[s.cat] || [s.cat]).every((c) => has.has(c)));
  log(`${live.list.length} saved listings, ${run.length} searches${all.length > run.length ? `, skipped (already owned): ${all.filter((s) => !run.includes(s)).map((s) => s.cat).join(', ')}` : ''}`);
  const badSearch = await browse(run.filter((s) => !st.done[s.cat]), async (page, s) => { await searchOne(page, s, st.done); keep(st); });
  if (!st.saved) { await browse(['saved'], (page) => savedOnes(page, st)); keep(st); }
  if (!st.sheets) { st.sheets = await sheets([...run.map((s) => s.cat), 'saved'], st.done, live.list); keep(st); }
  const seen = [...new Set(Object.entries(st.done).filter(([k]) => k !== 'saved').flatMap(([, l]) => l).map((x) => x.no))], shown = new Set(seen), old = (a, b) => (a.page || 0) - (b.page || 0) || (a.seen || 0) - (b.seen || 0), up = live.list.filter((f) => !f.gone);
  const marked = Object.entries(state.data.edits.buy || {}).filter(([k, v]) => /^l:m\d+$/.test(k) && ['pick', 'sent', 'reply', 'pickup'].includes(read(v)?.s)).map(([k]) => k.slice(3)), kept = (st.saved || []).filter((no) => !up.find((f) => f.no === no)?.page).slice(0, 25); // saved ones never opened yet: for their size and place
  st.open ||= [...new Set([...marked, ...kept, ...up.filter((f) => !shown.has(f.no)).sort(old).map((f) => f.no), ...up.sort(old).slice(0, 40).map((f) => f.no)])].slice(0, Math.min(60, +opt('pages', 60)));
  const read1 = new Set(st.texts.map((x) => x.match(/^## (\d+)/)[1]));
  const badPage = await browse(st.open.filter((no) => !read1.has(no)), async (page, no) => { await pageOne(page, no, st.pages, st.texts); keep(st); });
  fs.writeFileSync(join(DIR, 'run.json'), JSON.stringify({ searches: st.sheets.searches, seen, saved: st.saved, pages: st.pages }, null, 1)); fs.writeFileSync(join(DIR, 'pages.txt'), st.texts.join('\n\n')); st.over = true; keep(st);
  log(`searches ${Object.keys(st.done).length} of ${run.length}${badSearch.length ? `, failed: ${badSearch.map((s) => s.cat).join(', ')}` : ''}; ${seen.length} listings seen; photos ${st.sheets.photos}${st.sheets.blank ? `, ${st.sheets.blank} did not load` : ''}`);
  log(`pages opened ${st.texts.length}: ${st.pages.filter((p) => p.gone).length} gone, ${st.pages.filter((p) => p.w).length} with a size, ${st.texts.length - st.pages.length} unclear, ${badPage.length} failed; marked by Evan: ${marked.length}`);
  log(`next: check sizes in ${join(DIR, 'pages.txt')}, then node scripts/buy-finds.mjs merge ${join(DIR, 'run.json')} --dry`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  try { if (process.argv[2] === 'scan') await scan(); else if (process.argv[2] === 'saved') await savedOnly(); else { console.log('scan or saved'); process.exitCode = 1; } } catch (e) { console.error(e instanceof Blocked ? `STOPPED, Facebook needs Evan: ${e.message}` : `failed: ${e.message}`); process.exitCode = e instanceof Blocked ? 3 : 1; }
  process.exit();
}
