/* Adding by link: a name straight from the address, the same model if it's already on the list, then whatever the page itself says. */

/* A readable name from a link alone, so the row can appear at once. '' when the address has no words. */
export function nameFromUrl(url) {
  let u; try { u = new URL(url); } catch { return ''; }
  const parts = u.pathname.split('/').map((s) => { try { return decodeURIComponent(s); } catch { return s; } }), dp = parts.indexOf('dp');
  const words = (s) => s.replace(/\.(?:html?|aspx|php)$/i, '').split(/[-_+\s]+/).filter((w) => (/[a-z]/i.test(w) || /^\d{2,4}$/.test(w)) && !/^[0-9a-f]{10,}$/i.test(w) && !/^\d{5,}/.test(w));
  const best = dp > 0 ? words(parts[dp - 1]) : parts.map(words).reduce((a, b) => (b.length > a.length ? b : a), []);
  if (best.length < 2 || !best.some((w) => /[a-z]{2}/i.test(w))) return '';
  return best.map((w) => (w === w.toLowerCase() ? (/\d/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)) : w)).join(' ').slice(0, 60).trim();
}

const tokens = (s) => String(s).toLowerCase().match(/[a-z0-9]+/g) || [];
const VARIANT = /^(?:pro|max|plus|ultra|se|mini|air|lite|ii|iii|gen\d?|s|x)$/;
/* The listed projector a name is clearly about, or null. A "Pro" or "Max" never takes the plain model's figures. */
export function sameModel(name, known) {
  const t = tokens(name); let best = null, score = 0;
  for (const p of known) {
    const [brand, ...core] = tokens(p.n); if (!core.length || !t.includes(brand)) continue;
    const ends = (i) => !VARIANT.test(t[i] || '');
    const whole = core.join('').length >= 3 && t.some((_, i) => core.every((w, j) => t[i + j] === w) && ends(i + core.length));
    const code = core.some((w) => w.length >= 5 && /[a-z]/.test(w) && /\d/.test(w) && !/^\d+(?:p|k|hz|lm)$/.test(w) && t.some((x, i) => x === w && ends(i + 1)));
    const s = whole ? 100 + core.join('').length : code ? core.join('').length : 0;
    if (s > score) { best = p; score = s; }
  }
  return best;
}

/* The saved row once the page has been read. Only blanks are filled: what was typed by hand stays. res: the /api/product answer, or null. */
export function filled(row, res, known) {
  const o = { ...row }, s = res?.specs || {}; delete o.w;
  if (o.an && res?.name && (/^New (?:projector|screen)$/.test(o.n) || (/\d/.test(res.name) && res.name.includes(' ')))) o.n = res.name.slice(0, 80);
  delete o.an;
  const like = o.t ? null : sameModel(o.n, known) || sameModel(nameFromUrl(o.u), known);
  if (!o.p && s.price) o.p = s.price;
  if (!o.t && !like) { // a listed model uses the list's figures, so what a row holds beyond them was typed by hand
    if (!o.l && s.l) { o.l = s.l; o.lk = s.lk; }
    for (const [to, from] of [['con', 'con'], ['res', 'res'], ['bulb', 'bulb'], ['r7', 'r7'], ['p3', 'p3'], ['d', 'd'], ['ls', 'ls'], ['zm', 'zm'], ['fz', 'fz'], ['ks', 'ks']]) if (!o[to] && s[from]) o[to] = s[from];
  }
  if (like) o.like = like.id;
  o.got = like ? 'like' : res?.read && (s.price || s.l || s.con || s.res || (o.t && res.name)) ? 'page' : 'no';
  return o;
}
