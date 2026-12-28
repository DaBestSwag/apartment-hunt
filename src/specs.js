/* Projector figures read from a product page's plain text and product data. Only what the page says: 0 or '' when it doesn't. */
const first = (s, ...res) => { for (const re of res) { const m = re.exec(s); if (m) return m[1]; } return ''; };
const n = (v) => +String(v).replace(/,/g, '') || 0;
const within = (v, lo, hi) => (v >= lo && v <= hi ? v : 0);

export function readSpecs(text, data = '') {
  const t = String(text).slice(0, 300000);
  const price = within(n(first(data, /"(?:price|lowPrice)"\s*:\s*"?\$?([\d,]+(?:\.\d+)?)/)), 20, 100000);
  const ansi = first(t, /([\d][\d,]{2,5})\s*ANSI/i, /ANSI\s*(?:lumens?|brightness)\s*(?:of\s*|:\s*)?([\d][\d,]{2,5})/i);
  const iso = first(t, /([\d][\d,]{2,5})\s*ISO\s*(?:21118\s*)?lumens?/i, /ISO\s*lumens?\s*:?\s*([\d][\d,]{2,5})/i);
  const any = first(t, /([\d][\d,]{2,5})\s*(?:lumens?|lm\b)/i);
  const l = within(n(ansi || iso || any), 50, 20000);
  const con = first(t, /contrast(?:\s*ratio)?[^0-9]{0,30}([\d][\d,]{2,9})\s*:\s*1/i, /([\d][\d,]{2,9})\s*:\s*1\s*(?:\w+\s*)?contrast/i);
  const native = first(t, /native\s*(?:resolution)?[^0-9A-Za-z]{0,6}(?:of\s*)?(4K|2160p|1080p|1200p|720p|800p|480p|3840\s*[x×]\s*2160|1920\s*[x×]\s*1080|1280\s*[x×]\s*720|1280\s*[x×]\s*800|854\s*[x×]\s*480)/i,
    /(4K|1080p|1200p|720p|3840\s*[x×]\s*2160|1920\s*[x×]\s*1080|1280\s*[x×]\s*720)\s*native/i);
  const res = native || first(t, /resolution[^0-9]{0,20}(3840\s*[x×]\s*2160|1920\s*[x×]\s*1080|1280\s*[x×]\s*720|1280\s*[x×]\s*800)/i, /\b(4K(?![\s-]*(?:support|input|compatib|decod|upscal|signal))|1080p|720p)\b/i);
  const word = { '3840x2160': '4K', '2160p': '4K', '1920x1080': '1080p', '1280x720': '720p', '1280x800': '800p', '854x480': '480p' }, key = res.replace(/\s|×/g, (c) => (c === '×' ? 'x' : '')).toLowerCase();
  const ratio = within(parseFloat(first(t, /throw\s*ratio[^0-9]{0,20}(\d(?:\.\d{1,3})?)/i)), 0.15, 3);
  // Only the plain statements: anything vaguer stays blank.
  const shift = /(?:motori[sz]ed|powered|electric)\s*(?:vertical\s*|horizontal\s*)?lens[- ]shift/i.test(t) ? 'motor' : /manual\s*(?:vertical\s*|horizontal\s*)?lens[- ]shift/i.test(t) ? 'manual' : '';
  const zm = /(?:motori[sz]ed|powered|electric)\s*(?:optical\s*)?zoom/i.test(t) ? 'motor' : /manual\s*(?:optical\s*)?zoom/i.test(t) ? 'manual' : /digital\s*zoom/i.test(t) && !/optical\s*zoom/i.test(t) ? 'digital' : '';
  const fz = /auto(?:matic)?[- ]?focus/i.test(t) ? 'auto' : /(?:motori[sz]ed|electric|electronic)\s*focus/i.test(t) ? 'motor' : /manual\s*focus/i.test(t) ? 'manual' : '';
  const ks = /auto(?:matic)?[- ]?(?:vertical\s*|horizontal\s*)?keystone/i.test(t) ? 'auto' : /manual\s*(?:vertical\s*|horizontal\s*)?keystone/i.test(t) ? 'manual' : '';
  return {
    price, ls: shift, zm, fz, ks, l, lk: !l ? '' : ansi ? 'ansi' : iso ? 'iso' : 'plain',
    con: con ? `${n(con).toLocaleString('en-US')}:1` : '', res: word[key] || (key === '4k' ? '4K' : key),
    bulb: /triple[- ]laser|RGB\s*(?:pure\s*)?laser/i.test(t) ? 'Triple laser' : /laser\s*(?:light|projector|phosphor|source)/i.test(t) ? 'Laser' : /\bLED\s*(?:light|projector|source|lamp)/i.test(t) ? 'LED' : /lamp\s*(?:life|hours|replacement)|UHP\s*lamp/i.test(t) ? 'Lamp' : '',
    r7: within(n(first(t, /(\d{2,3})\s*%\s*(?:of\s*)?(?:the\s*)?(?:Rec\.?\s*709|sRGB)/i)), 30, 150),
    p3: within(n(first(t, /(\d{2,3})\s*%\s*(?:of\s*)?(?:the\s*)?(?:DCI[- ]?)?P3/i)), 30, 150),
    d: ratio ? Math.round(ratio * 10.89 * 10) / 10 : 0, // feet back for a 150″ 16:9 screen (10.9 ft wide)
  };
}
