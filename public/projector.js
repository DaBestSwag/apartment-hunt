// "Projector" tab: projectors under $1,000 for the backyard and a dark room, how far back each one sits and if it is bright enough for the screen you choose.
// Stars and projectors added by hand are in the site's shared edits as edits.projector: { "s:<id>": '1' or '0' (text, the Worker refuses numbers; nothing saved yet = STARRED below), "p:<id>": JSON text of a projector (null = deleted) }.
// How you look at it (sort, screen size, string lights) stays on this device.
// The built-in list comes from research done on CHECKED. To update one, change it here.
const CHECKED = 'December 27, 2026', MAX = 1000;
const eb = (q) => 'https://www.ebay.com/sch/i.html?_nkw=' + q, fb = (q) => 'https://www.facebook.com/marketplace/nyc/search/?query=' + q, bh = (p) => 'https://www.bhphotovideo.com/c/product/' + p, az = (p) => 'https://www.amazon.com/dp/' + p, cl = (p) => 'https://www.craigslist.org/view/d/' + p, pc = (p) => 'https://www.projectorcentral.com/' + p;
// k: short or long throw. p: lowest price seen (0 = not checked), pt: what that price is. d: feet back for a 150″ picture, nearest and farthest.
// l: lumens the bars go by (movie mode when it was tested), lt: where that number is from, claim: 1 = the maker's number, not a test. col: color, con: contrast.
// buy: [store and price, link, 1 = the page was opened and the price was right on CHECKED]. src: [name, link] of where the numbers are from.
const LIST = [
  { id: 'gt1080', k: 'short', n: 'Optoma GT1080HDR', y: 2019, best: 'Backyard, close up', p: 749, pt: 'New, at B&H', d: [5.4], l: 3400, lt: '3,400 to 3,500 in reviews, not clear how they tested', col: 'Not found', con: '50,000:1, maker’s number', note: 'Used ones go for $470 to $599, but on December 27 the only one on eBay was $579 and marked “issues”.',
    buy: [['B&H $749', bh('1506441-REG/optoma_technology_gt1080hdr_busting_gaming_projector.html'), 1], ['ProjectorScreen $799', 'https://www.projectorscreen.com/products/optoma-gt1080hdr-hd-1080p-short-throw-home-entertainment-projector-with-3800-lumens', 1], ['Amazon $799', az('B07W62S2SJ')], ['eBay, watch for a used one', eb('optoma+gt1080hdr')], ['Facebook', fb('optoma%20gt1080hdr')]],
    src: [['Specs', pc('optoma-gt1080hdr.htm')], ['Review', 'https://hometechnologyreview.com/optoma-gt1080hdr-gaming-projector-review/'], ['Against the GT2000HDR', 'https://gagadget.com/en/423934-optoma-gt1080hdr-vs-gt2000hdr/']] },
  { id: 'gt2000', k: 'short', n: 'Optoma GT2000HDR', y: 2023, p: 809, pt: 'Used. New from $950', d: [5.4], l: 3500, claim: 1, lt: 'Maker’s number', col: 'Not found', con: '300,000:1, maker’s number', note: 'Laser, so there’s no bulb to replace. Worth it only at $1,000 or less. The $809 seller has just 2 ratings.',
    buy: [['Amazon $920 to $1,050', az('B0C5BBCXRK')], ['eBay, used $809, new $950', eb('optoma+gt2000hdr&LH_BIN=1&_sop=15&_udlo=400'), 1]], src: [['Specs', pc('optoma-gt2000hdr.htm')], ['Price history', 'https://trackpin.co/p/B0C5BBCXRK']] },
  { id: 'gt1090', k: 'short', n: 'Optoma GT1090HDR', y: 2020, p: 900, pt: 'Used, on Craigslist', d: [5.4], l: 2110, lt: 'Tested, Cinema mode. 3,662 at most', col: 'Not found. Colors are only 38% as bright as white', con: '1,800:1, maker’s number', note: 'Laser, so there’s no bulb to replace. The Craigslist one comes with no remote or cables.',
    buy: [['Craigslist, Brooklyn $900', cl('brooklyn-optoma-gt1090hdr-projector-no/gmHwYeRwQCCQrEN2mUVg82'), 1], ['eBay, used $1,100', eb('optoma+gt1090hdr&LH_BIN=1&_sop=15'), 1], ['Facebook', fb('optoma%20gt1090hdr')]], src: [['Specs', pc('optoma-gt1090hdr.htm')], ['Lab test', pc('Optoma-GT1090HDR-Short-Throw-Projector-Review.htm')]] },
  { id: 'formovie', k: 'short', n: 'Formovie Theater', y: 2022, best: 'Color, on a flat, tight screen', p: 899, pt: 'Open box', d: [1.6], l: 2068, lt: 'Tested, Movie mode. 2,650 at most', col: 'Rec.709 100% (Premium model), P3 99%. Another test found 75% of Rec.709 until a color setting is switched on', con: '2,170 to 3,330:1', note: 'Needs a perfectly flat screen, so it’s not a good fit outdoors.',
    buy: [['ProjectorScreen, open box $899', 'https://www.projectorscreen.com/products/formovie-theater-4k-ultra-short-throw-projector-triple-laser-ust-with-dolby-vision-laser-tv-open-box', 1]], src: [['Specs', pc('formovie-theater.htm')], ['Brightness test', 'https://www.projectorreviews.com/formovie/formovie-theater-ultra-short-throw-4k-projector-review/'], ['Premium model test', pc('Formovie-Theater-Premium-Laser-TV-Projector-Review.htm')], ['Color test', 'https://truthful.reviews/formovie-theatre-4k-ust-projector-review']] },
  { id: 'th671', k: 'short', n: 'BenQ TH671ST', y: 2017, p: 582, pt: 'Used, plus $73 shipping', d: [7.5, 9], l: 2638, lt: 'Tested', col: 'Rec.709 92%, maker’s number. P3 not found', con: '10,000:1, maker’s number', note: 'The ones under $500 on eBay are broken and sold for parts.', buy: [['eBay, used from $582', eb('benq+th671st&LH_BIN=1&_sop=15&_udlo=300&LH_ItemCondition=3000'), 1]], src: [['Specs', pc('benq-th671st.htm')], ['Lab test', pc('BenQ-TH671ST-Review.htm')]] },
  { id: 'ht2150', k: 'short', n: 'BenQ HT2150ST', y: 2016, p: 405, pt: 'Used, up to $515', d: [7.5, 9], l: 1600, lt: 'Tested', col: 'Rec.709 96%, maker’s number. P3 not found', con: '15,000:1, maker’s number', note: 'One with 193 hours on it was $515.', buy: [['eBay, used $405 to $515', eb('benq+ht2150st&LH_BIN=1&_sop=15&_udlo=200'), 1]], src: [['Specs', pc('benq-ht2150st.htm')]] },
  { id: 'vava', k: 'short', n: 'VAVA 4K', y: 2019, p: 650, pt: 'Used, plus $110 shipping', d: [2.5], l: 1097, lt: 'Tested', col: 'Rec.709 85 to 133%, P3 87 to 90%, tests disagree', con: '752 to 2,500:1', note: 'The Craigslist one comes with a screen, and the ad doesn’t say which model it is. Some sources say 2020 for the year.',
    buy: [['Craigslist, Astoria $800 with a screen', cl('astoria-brand-new-sealed-vava-4k-ultra/6bBn8AWTjjsJr8okvWguFv'), 1], ['eBay, used from $650', eb('vava+4k+projector&LH_BIN=1&_sop=15&_udlo=400&LH_ItemCondition=3000'), 1]], src: [['Brightness test', 'https://www.projectorreviews.com/vava/vava-4k-uhd-laser-tv-the-ust-projector-for-the-family-summary/'], ['Color test', 'https://www.soundandvision.com/content/vava-va-lt002-4k-laser-dlp-projector-review-test-bench'], ['Contrast test', 'https://www.avforums.com/reviews/vava-va-lt002-ust-4k-laser-projector-review.18586/']] },
  { id: 'e980', k: 'long', n: 'Epson Home Cinema 980', y: 2025, best: 'Backyard, 13 to 16 ft back', p: 750, pt: 'New. Sale ends December 27, then $850', d: [13.2, 15.8], l: 4000, claim: 1, lt: 'Maker’s number (ISO)', col: 'Not found', con: '16,000:1, maker’s number',
    buy: [['Best Buy $750', 'https://www.bestbuy.com/product/epson-home-cinema-980-3lcd-1080p-projector-white/JJG9Q2P22G/sku/6634708', 1], ['B&H $750', bh('1908983-REG/epson_v11hb63020_home_cinema_980_4000_lumen.html'), 1], ['Amazon $850', az('B0FHT7MZW2')]], src: [['Epson’s announcement', 'https://news.epson.com/news/hybrid-business-home-projectors']] },
  { id: 'hd30', k: 'long', n: 'Optoma HD30LV', y: 2023, p: 445, pt: 'Used. New $679', d: [16.3, 18.1], l: 4500, claim: 1, lt: 'Maker’s number', col: 'Not found', con: '22,000:1, maker’s number', buy: [['eBay, used $445', eb('optoma+hd30lv&LH_BIN=1&_sop=15'), 1], ['B&H $679', bh('1792358-REG/optoma_technology_hd30lv_450_lumen_full_hd.html'), 1]], src: [['Specs', pc('Optoma-HD30LV.htm')]] },
  { id: 'e2350', k: 'long', n: 'Epson Home Cinema 2350', y: 2022, p: 700, pt: 'Used, plus $225 shipping', d: [14.4, 23.4], l: 2000, lt: 'Tested, 2,000 to 2,875', col: 'Rec.709 about 92%, P3 about 73%', con: 'About 1,500:1, from a weak source', buy: [['eBay, used from $700', eb('epson+home+cinema+2350&LH_BIN=1&_sop=15&_udlo=300'), 1]], src: [['Epson’s announcement', 'https://news.epson.com/news/home-cinema-2350-smart-gaming-projector'], ['Contrast', 'https://projectorvault.com/epson-home-cinema-2350-review']] },
  { id: 'e3800', k: 'long', n: 'Epson Home Cinema 3800', y: 2020, p: 871, pt: 'Used, plus $66 shipping', d: [14.4, 23.4], l: 2300, lt: 'Tested, 2,300 to 2,912', col: 'Rec.709 about 100%, P3 70 to 78%, sources disagree', con: '1,700 to 2,050:1. One lab got 11,287:1', note: 'Be careful with the “new” one at $678: that seller has 1 rating, and others ask $1,250 or more.', buy: [['eBay, used from $871', eb('epson+home+cinema+3800&LH_BIN=1&_sop=15&_udlo=500&LH_ItemCondition=3000'), 1]], src: [['Lab test', pc('Epson-Home-Cinema-3800-Projector-Review.htm')], ['Second lab', 'https://www.soundandvision.com/content/epson-home-cinema-3800-4k-lcd-projector-review'], ['Year', 'https://www.gadgetreview.com/epson-home-cinema-3800-review']] },
  { id: 'e5040', k: 'long', n: 'Epson Home Cinema 5040UB', y: 2016, best: 'Dark room', p: 795, pt: 'Used, plus $67 shipping', d: [14.7, 30.9], l: 2401, lt: 'Tested, Bright Cinema. 3,527 at most', col: 'Rec.709 100%, P3 100% by the maker’s number. The full P3 mode is much dimmer', con: '1,000,000:1, maker’s number', note: 'The $850 one has an almost new bulb, ships free and has free 30-day returns, the seller says. Ask how many hours are on the bulb. Cheaper ones are for parts, pickup only, or have a tint.',
    buy: [['eBay, $850 with low lamp hours', 'https://www.ebay.com/itm/138016730281', 1], ['eBay, all used', eb('epson+5040ub&LH_BIN=1&_sop=15&_udlo=400&_udhi=1000'), 1], ['Facebook', fb('epson%205040ub')]], src: [['Epson’s announcement', 'https://news.epson.com/news/worlds-first-3lcd-projectors-with-4k-uhd-signal-input-and-hdr'], ['Epson’s page', 'https://epson.com/For-Home/Projectors/Home-Cinema/Home-Cinema-5040UB-3LCD-Projector-with-4K-Enhancement-and-HDR/p/V11H713020']] },
  { id: 'ht2050', k: 'long', n: 'BenQ HT2050A', y: 2018, p: 449, pt: 'Unused, on Craigslist', d: [12.5, 16.3], l: 1840, lt: 'Tested, roughly', col: 'Rec.709 95%, P3 not found', con: '1,310 to 2,090:1', buy: [['Craigslist, New York $449', cl('new-york-benq-ht2050a-1080p-home/794n6AbBKt7Kb22cvr34Dc'), 1], ['eBay, used', eb('benq+ht2050a&_sop=12')]], src: [['Specs', pc('benq-ht2050a.htm')], ['Color', 'https://www.gadgetreview.com/benq-ht2050a-review']] },
  { id: 'n1s', k: 'long', n: 'JMGO N1S 4K', y: 2025, p: 629, pt: 'New, was $629 to $749', d: [13], l: 1100, claim: 1, lt: 'Maker’s number (ISO)', col: 'P3 151%, maker’s number. Rec.709 not found', con: '1,767:1', note: 'A newer version is rated 1,700 lumens. It was $729 on December 9.', buy: [['Amazon search', 'https://www.amazon.com/s?k=JMGO+N1S+4K'], ['Amazon, newer version $729', az('B0GTVL7V12')]], src: [['Specs', pc('jmgo-n1s_4k.htm')], ['Contrast', 'https://www.thesmarthomehookup.com/']] },
];
const STARRED = ['gt1080', 'formovie', 'e980', 'e5040'];
const KINDS = { short: 'Short throw: sits close to the screen', long: 'Long throw: sits farther back' };
const GONE = [['Over $1,000', 'Epson LS800, XGIMI AURA 3 Max, Hisense L9Q, Optoma UHD35STx, Epson QB1000 and Epson L210SF.']];
const SIZES = [100, 120, 139, 150], LEVELS = ['Too dim', 'A bit dim', 'Enough', 'Plenty'];
/* Lumens a plain white screen this big needs after dark, least and comfortable. String lights take 1.65 to 2 times as much (an estimate). From projectorscreen.com's outdoor guide: 2,000 at 150″, and it goes by the screen's area. */
export function need(size, lights) { const dark = 2000 * (size / 150) ** 2; return lights ? [dark * 1.65, dark * 2] : [dark, dark * 1.65]; }
export function level(lumens, size, lights) { const [least, good] = need(size, lights); return lumens >= good ? 3 : lumens >= least ? 2 : lumens >= least * 0.8 ? 1 : 0; }

const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const EASE = 'cubic-bezier(.2,.8,.2,1)', count = (v) => Math.round(v).toLocaleString('en-US'), money = (v) => '$' + count(v);
const read = (v) => { try { const o = JSON.parse(v); return o && typeof o === 'object' ? o : null; } catch { return null; } };
const link = (u) => (/^https:\/\//i.test(u || '') ? u : ''), num = (v) => (Number.isFinite(+v) && +v > 0 ? +v : 0);
const feet = (d, size) => { const f = d.map((x) => { const v = x * size / 150; return v < 10 ? Math.round(v * 10) / 10 : Math.round(v); }); return f.length > 1 && f[0] !== f[1] ? `${f[0]} to ${f[1]} ft` : `${f[0]} ft`; };
const CHEVRON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>';

export function mount(root, api) {
  const old = api.store.get('projector', {}), pref = { size: SIZES.includes(old.size) ? old.size : 150, lights: old.lights !== false, sort: ['star', 'price', 'bright', 'near'].includes(old.sort) ? old.sort : 'star' };
  const section = (id, title, html) => { const shut = !!api.shut(id); return `<section><div class="section-head"><button class="collapse" type="button" data-collapse="${id}" aria-label="Collapse or expand ${title}" aria-expanded="${!shut}">${CHEVRON}</button><h2>${title} <span class="badge"></span></h2></div><div class="collapsible" data-collapsible="${id}" data-open="${!shut}"><div class="inner">${html}</div></div></section>`; };
  const fld = (label, k, more = 'inputmode="decimal" maxlength="7"') => `<label class="fld"><span>${label}</span><input name="${k}" autocomplete="off" ${more}></label>`;
  root.innerHTML = `<div class="wifi proj">
    <div class="wifi-head"><p class="wifi-sum" role="status"></p><button type="button" class="btn primary" data-add>+ Add projector</button></div>
    <div class="wifi-tools">
      <div class="wifi-ctl"><span id="proj-l-sort">Sort by</span><select class="fsel" data-sort aria-labelledby="proj-l-sort"><option value="star">Starred first</option><option value="price">Lowest price</option><option value="bright">Brightest</option><option value="near">Closest to the screen</option></select></div>
      <div class="wifi-ctl wifi-spot"><span id="proj-l-size">Screen size</span><div class="seg" data-sizes style="--n:${SIZES.length}" role="group" aria-labelledby="proj-l-size"><span class="ind"></span>${SIZES.map((s) => `<button type="button" data-size="${s}">${s}″</button>`).join('')}</div></div>
      <div class="wifi-ctl"><span id="proj-l-sw">Backyard at night</span><div class="chips" role="group" aria-labelledby="proj-l-sw"><button type="button" class="chip-btn" data-lights>String lights on</button></div></div>
      <p class="proj-need" role="status"></p></div>
    ${Object.entries(KINDS).map(([k, t]) => section('proj-' + k, t, `<div class="wifi-cols proj-cols" aria-hidden="true"><span></span><span>Projector</span><span>Lowest price</span><span>Distance back</span><span>Brightness, lumens</span><span>Bright enough?</span><span></span></div><div class="wifi-rows" data-list="${k}"></div>`)).join('')}
    ${section('proj-gone', 'Ruled out', `<div class="wifi-rows">${GONE.map(([n, t]) => `<article class="wifi-row wifi-no"><h3>${n}</h3><p>${t}</p></article>`).join('')}</div>`)}
    <p class="wifi-note">From research on ${CHECKED}. Prices on buy links marked “checked” were seen in the store that day. The others, Amazon included, came from search results. Used ones sell fast, so look before you buy. Most eBay, Amazon search and Facebook links open a search, not one item. Distances are worked out from each maker’s specs: use the maker’s own calculator before mounting anything. The bars go by a plain white screen with string lights kept off it, and what string lights add is an estimate. ISO lumens and tested ANSI lumens aren’t the same thing, and a maker’s number often reads higher than a test. A brighter screen (1.3 gain) adds about 30%. At 200″ with string lights, nothing under $1,000 with good color turned up.</p></div>
    <dialog class="edlg" aria-labelledby="proj-dt"><form novalidate><div class="edit-head"><h2 id="proj-dt">Add a projector</h2></div><div class="edit-body">${fld('Name', 'n', 'maxlength="60" placeholder="Epson Home Cinema 2250"')}${fld('Buy link', 'u', 'type="url" maxlength="600" placeholder="https://"')}
      <label class="fld"><span>Kind</span><select class="fsel" name="k"><option value="short">Short throw</option><option value="long">Long throw</option></select></label><div class="trio">${fld('Price $', 'p')}${fld('Year', 'y', 'inputmode="numeric" maxlength="4"')}${fld('Lumens', 'l')}</div>${fld('Feet back for a 150″ screen', 'd')}<p class="err" role="status"></p></div>
      <div class="edit-foot"><span class="grow"></span><button type="button" class="btn" data-close>Cancel</button><button type="submit" class="btn primary">Add</button></div></form></dialog>`;
  const $ = (s, r = root) => r.querySelector(s), dlg = $('dialog'), rows = new Map();

  const all = () => [...LIST, ...Object.entries(api.get()).filter(([k]) => k.startsWith('p:')).map(([id, v]) => { const o = read(v); return o && { id, own: 1, k: KINDS[o.k] ? o.k : 'long', n: String(o.n || 'Projector'), y: num(o.y), p: num(o.p), pt: 'Added by hand', d: num(o.d) ? [num(o.d)] : null, l: num(o.l), claim: 1, lt: 'Added by hand', buy: link(o.u) ? [['See it', link(o.u)]] : [], src: [] }; }).filter(Boolean)];
  const starred = (p) => { const v = api.get()['s:' + p.id]; return v == null ? STARRED.includes(p.id) : v === '1'; };
  const cell = (k, label, big = '', small = '') => `<p class="wifi-cell" data-c="${k}"><span>${label}</span><b>${big}</b><small>${small}</small></p>`;
  const out = (t, u, cls = '') => `<a ${cls} href="${esc(u)}" target="_blank" rel="noopener">${t}</a>`;
  function build(p) {
    const e = document.createElement('article'), d = 'proj-d-' + p.id, open = api.shut(d) === false, price = p.p ? money(p.p) : 'Not checked'; e.className = 'wifi-row proj-row'; e.dataset.id = p.id;
    const facts = p.own ? [] : [['Color', p.col], ['Contrast', p.con]];
    e.innerHTML = `<button type="button" class="wifi-pick" data-star aria-label="Star ${esc(p.n)}"><svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2-5.5-2.9-5.5 2.9 1-6.2L3 9.6l6.2-.9z"/></svg></button>
      <div class="proj-name"><h3>${esc(p.n)}</h3><small>${[p.y || 'Year not listed', p.best && `<b>${esc(p.best)}</b>`].filter(Boolean).join(' · ')}</small></div>
      ${cell('price', 'Lowest price', p.buy[0] ? out(price, p.buy[0][1], `aria-label="${esc(`${p.n}, ${price}, open the store page`)}"`) : price, p.p > MAX ? `Over ${money(MAX)}` : esc(p.pt))}${cell('dist', 'Distance back')}${cell('lum', 'Brightness, lumens', p.l ? count(p.l) : 'Not listed', esc(p.lt))}
      <p class="wifi-cell" data-c="fit"><span>Bright enough?</span><b class="wifi-sig"><i aria-hidden="true"><em></em><em></em><em></em></i><u></u></b><small></small></p>
      <button class="collapse" type="button" data-collapse="${esc(d)}" aria-label="Details of ${esc(p.n)}" aria-expanded="${open}">${CHEVRON}</button>
      <div class="collapsible wifi-more" data-collapsible="${esc(d)}" data-open="${open}"><div class="inner">${p.note ? `<p>${esc(p.note)}</p>` : ''}${facts.length ? `<dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>` : ''}
        <div class="wifi-links">${p.buy.map(([t, u, ok]) => out(esc(t) + (ok ? ' <small>checked</small>' : ''), u, 'class="btn"')).join('')}${p.own ? '<button type="button" class="btn danger" data-del>Delete</button>' : ''}</div>${p.src.length ? `<p class="proj-src">Numbers from: ${p.src.map(([t, u]) => out(esc(t), u)).join(', ')}</p>` : ''}</div></div>`;
    if (p.p > MAX) e.dataset.over = '';
    return e;
  }
  /* Rows stay in place and only their numbers change, so bars and order glide. */
  function draw(first = false) {
    const list = all(), far = 1e9, near = (p) => (p.d ? p.d[0] : far), { size, lights } = pref;
    const by = { star: (a, b) => starred(b) - starred(a), price: (a, b) => (a.p || far) - (b.p || far), bright: (a, b) => b.l - a.l, near: (a, b) => near(a) - near(b) }[pref.sort];
    const was = new Map([...rows].map(([id, e]) => [id, e.getBoundingClientRect().top]));
    for (const [id, e] of rows) if (!list.some((p) => p.id === id)) { e.remove(); rows.delete(id); }
    for (const k of Object.keys(KINDS)) {
      const box = $(`[data-list="${k}"]`), mine = list.filter((p) => p.k === k).sort((a, b) => by(a, b) || (a.p || far) - (b.p || far));
      mine.forEach((p, i) => {
        let e = rows.get(p.id); if (!e) { e = build(p); rows.set(p.id, e); }
        if (box.children[i] !== e) box.insertBefore(e, box.children[i] || null);
        const on = starred(p), n = level(p.l, size, lights), sig = $('[data-c="fit"] b', e);
        e.classList.toggle('on', on); $('[data-star]', e).setAttribute('aria-pressed', on);
        $('[data-c="dist"] b', e).textContent = p.d ? feet(p.d, size) : 'Not listed'; $('[data-c="dist"] small', e).textContent = `For a ${size}″ picture`;
        sig.dataset.n = p.l ? n : 0; $('u', sig).textContent = p.l ? LEVELS[n] : 'Not known';
        $('[data-c="fit"] small', e).textContent = !p.l ? '' : lights && n < 2 && level(p.l, size, false) > 1 ? 'Enough with lights off' : p.claim ? 'If that number is right' : '';
      });
      $(`[data-collapse="proj-${k}"] + h2 .badge`).textContent = mine.length;
    }
    if (!first) for (const [id, e] of rows) { const y = was.get(id), d = y === undefined ? 0 : y - e.getBoundingClientRect().top; if (y === undefined) e.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: EASE }); else if (Math.abs(d) > 1) e.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320, easing: EASE }); }
    const stars = list.filter(starred), [least, good] = need(size, lights);
    $('.wifi-sum').innerHTML = stars.length ? `<b>${stars.length} starred</b><span>${stars.map((p) => esc(p.n)).join(', ')}</span>` : '<b>Nothing starred</b><span>Tap a star to keep one on your list</span>';
    $('.proj-need').textContent = `A ${size}″ screen ${lights ? 'with string lights on' : 'after dark, no lights,'} needs about ${count(Math.round(least / 10) * 10)}${lights ? ` to ${count(Math.round(good / 10) * 10)}` : ''} lumens.`;
    $('[data-collapse="proj-gone"] + h2 .badge').textContent = 6;
    const sw = $('[data-lights]'), seg = $('[data-sizes]'); sw.classList.toggle('on', lights); sw.setAttribute('aria-pressed', lights); $('[data-sort]').value = pref.sort;
    seg.style.setProperty('--i', SIZES.indexOf(size)); for (const b of seg.querySelectorAll('button')) { const on = +b.dataset.size === size; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }
  }
  const set = (k, v) => { pref[k] = v; api.store.set('projector', pref); draw(); };
  const close = () => { if (!dlg.open || dlg.classList.contains('closing')) return; dlg.classList.add('closing'); setTimeout(() => { dlg.classList.remove('closing'); dlg.close(); }, 200); };

  root.addEventListener('click', (e) => {
    if (e.target === dlg || e.target.closest('[data-close]')) return close();
    const b = e.target.closest('button'); if (!b || b.closest('dialog')) return; const d = b.dataset, id = b.closest('[data-id]')?.dataset.id;
    if ('lights' in d) set('lights', !pref.lights); else if (d.size) set('size', +d.size);
    else if ('add' in d) { $('form').reset(); $('.err').textContent = ''; dlg.showModal(); }
    else if ('star' in d) { const p = all().find((x) => x.id === id); if (!p) return; api.save({ ['s:' + id]: starred(p) ? '0' : '1' }); draw(); $('svg', b).animate([{ transform: 'scale(.6)' }, { transform: 'scale(1.2)' }, { transform: 'none' }], { duration: 300, easing: EASE }); }
    else if ('del' in d) { api.save({ [id]: null }); draw(); api.toast('Projector deleted', api.undo); }
  });
  root.addEventListener('change', (e) => { if ('sort' in e.target.dataset) set('sort', e.target.value); });
  dlg.addEventListener('cancel', (e) => { e.preventDefault(); close(); });
  $('form').addEventListener('submit', (e) => {
    e.preventDefault(); const f = new FormData(e.target), v = (k) => String(f.get(k) || '').trim(), n = (k) => num(v(k).replace(/[$,]/g, '')), err = (m, k) => { $('.err').textContent = m; $(`[name="${k}"]`, dlg).focus(); };
    if (!v('n')) return err('Give it a name.', 'n'); if (!link(v('u'))) return err('Add a buy link that starts with https://', 'u'); if (!n('p')) return err('Add the price.', 'p');
    api.save({ ['p:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6)]: JSON.stringify({ n: v('n'), u: v('u'), k: v('k'), p: n('p'), y: n('y'), l: n('l'), d: n('d') }) });
    close(); draw(); api.toast('Projector added', api.undo);
  });
  draw(true);
  return { refresh: () => draw() };
}
