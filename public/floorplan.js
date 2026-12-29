// Floor plan renderer: plain SVG strings, no dependencies. Plans are in feet, axis-aligned rectangles, origin top-left.
// Colours come from CSS variables (--fp-*, see styles.css) so the same SVG works in light and dark mode.
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const KINDS = ['living', 'bedroom', 'kitchen', 'bath', 'dining', 'hall', 'closet', 'laundry', 'basement', 'yard', 'patio', 'other'];
const n1 = (n) => String(Math.round(n * 10) / 10);
const R = (n) => Math.round(n * 100) / 100;
const dimsText = (r) => `${n1(r.w)}′ × ${n1(r.d)}′`;
const sqft = (rooms) => { // the floor they cover together: where two are drawn over each other it counts once
  const cuts = (a, b) => [...new Set(rooms.flatMap((r) => [r[a], r[a] + r[b]]))].sort((p, q) => p - q), xs = cuts('x', 'w'), ys = cuts('y', 'd'); let s = 0;
  for (let i = 1; i < xs.length; i++) for (let j = 1; j < ys.length; j++) { const x = (xs[i] + xs[i - 1]) / 2, y = (ys[j] + ys[j - 1]) / 2; if (rooms.some((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.d)) s += (xs[i] - xs[i - 1]) * (ys[j] - ys[j - 1]); }
  return Math.round(s);
};
// "Rest of building" / neighbour blocks are drawn for context (kind other, not photographed) and don't count toward the unit; nor does a yard or laundry that isn't its own.
const mine = (rooms) => rooms.filter((r) => !(r.kind === 'other' && r.seen === false && /building|unit|lobby|neighbo/i.test(r.name || '')) && !/not the unit|not part of (the )?unit|not private\)|other unit|^shared laundry/i.test(r.name || ''));
/* Indoor and outdoor floor space, in square feet. */
export function planArea(plan) {
  const a = { in: 0, out: 0 }; for (const p of planPanels(plan)) a[p.outdoor ? 'out' : 'in'] += sqft(mine(p.rooms)); return a;
}
const CH = 0.56; // average glyph width as a share of font size
const dimsW = (t) => [...t].reduce((s, c) => s + (c === '′' || c === ' ' || c === '.' ? 0.28 : 0.57), 0); // the size's real width: its marks are narrow
const ok = (r) => ['x', 'y', 'w', 'd'].every((k) => Number.isFinite(r?.[k])) && r.w > 0 && r.d > 0;

/* One panel per floor, plus one for the outdoor spaces. Each is drawn as its own labelled drawing. */
export function planPanels(plan) {
  const floors = plan.floors || [];
  const panels = floors.map((f, i) => ({ id: 'f' + i, title: f.label || `Floor ${i + 1}`, rooms: (f.rooms || []).filter(ok), doors: f.doors || [], windows: f.windows || [], context: [], outdoor: false }));
  const out = (plan.outdoor || []).filter(ok);
  if (out.length) {
    const mi = Math.max(0, floors.findIndex((f) => f.level === 0)), main = panels[mi];
    panels.push({ id: 'out', title: 'Outdoor', rooms: out, doors: [], windows: [], context: main?.rooms || [], ctxTitle: main?.title, outdoor: true });
  }
  return panels;
}

/* "Main floor 720 sq ft · Basement 300 sq ft · Backyard 360 sq ft" */
export function planSummary(plan) {
  return planPanels(plan).map((p) => ({ ...p, rooms: mine(p.rooms) })).filter((p) => p.rooms.length)
    .map((p) => `${p.outdoor && p.rooms.length === 1 ? p.rooms[0].name : p.title} ${sqft(p.rooms).toLocaleString('en-US')} sq ft`).join(' · ');
}

function bounds(rooms) {
  const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
  for (const r of rooms) { b.x0 = Math.min(b.x0, r.x); b.y0 = Math.min(b.y0, r.y); b.x1 = Math.max(b.x1, r.x + r.w); b.y1 = Math.max(b.y1, r.y + r.d); }
  if (!rooms.length) return { x0: 0, y0: 0, x1: 10, y1: 10, w: 10, h: 10 };
  return { ...b, w: b.x1 - b.x0, h: b.y1 - b.y0 };
}

// lines of text, one under the other, in the middle of the room
function put(r, rows) {
  let y = r.y + r.d / 2 - rows.reduce((a, x) => a + x.f * 1.22, 0) / 2;
  return rows.map((x) => { const t = `<text class="${x.c}" x="${R(r.x + r.w / 2)}" y="${R(y + x.f * 0.92)}" font-size="${R(x.f)}">${esc(x.t)}</text>`; y += x.f * 1.22; return t; }).join('');
}

/* Name + size centred in the room: shrink, then wrap to two lines, then drop the extras, then give up (the title tooltip still names it).
   A bedroom keeps its size: the text gets smaller instead. */
function labelSvg(r, fs, sw) {
  const pad = sw * 3, iw = r.w - pad * 2, ih = r.d - pad * 2;
  if (iw <= 0 || ih <= 0) return '';
  const name = String(r.name || ''), dim = dimsText(r), sub = r.seen === false ? '(not photographed)' : '';
  const opts = [[name]];
  const w = name.split(' ');
  if (w.length > 1) {
    let best = null;
    for (let i = 1; i < w.length; i++) {
      const a = w.slice(0, i).join(' '), b = w.slice(i).join(' '), m = Math.max(a.length, b.length);
      if (!best || m < best.m) best = { m, l: [a, b] };
    }
    opts.push(best.l);
  }
  if (r.kind === 'bedroom') {
    let best = null;
    const short = name.replace(/\s*\([^)]*\)/g, '').trim(), sw2 = short.split(' '), at = Math.ceil(sw2.length / 2); // tight: without its note in brackets (hovering still shows it)
    for (const lines of short && short !== name ? [...opts, [short], ...(sw2.length > 1 ? [[sw2.slice(0, at).join(' '), sw2.slice(at).join(' ')]] : [])] : opts) {
      const rowsAt = (f) => [...lines.map((t) => ({ t, f, c: 'fp-name fp-bed' })), { t: dim, f: Math.min(f * 0.85, iw / dimsW(dim)), c: 'fp-dim fp-bed' }], tall = (l) => l.reduce((a, x) => a + x.f * 1.22, 0);
      let f = Math.min(fs, iw / (Math.max(...lines.map((t) => t.length)) * CH)); while (f > fs * 0.45 && tall(rowsAt(f)) > ih) f *= 0.96;
      const l = rowsAt(f); if (tall(l) <= ih && l.at(-1).f >= fs * 0.36 && f >= fs * 0.45 && (!best || f > best.f * 1.05)) best = { f, l, tall };
    }
    if (best) { const s2 = sub && { t: sub, f: Math.min(best.f * 0.68, iw / (sub.length * CH)), c: 'fp-dim' }; if (s2 && s2.f >= fs * 0.42 && best.tall([...best.l, s2]) <= ih) best.l.push(s2); return put(r, best.l); }
    const only = Math.min(fs * 0.8, iw / dimsW(dim), ih / 1.22); if (only >= fs * 0.36) return put(r, [{ t: dim, f: only, c: 'fp-dim fp-bed' }]); // too small for its name: just the size
  }
  for (const lines of opts) {
    const f = Math.min(fs, iw / (Math.max(...lines.map((t) => t.length)) * CH));
    if (f < fs * 0.62) continue;
    const fd = f * 0.8, rows = lines.map((t) => ({ t, f, c: 'fp-name' }));
    if (dim.length * fd * CH <= iw) rows.push({ t: dim, f: fd, c: 'fp-dim' });
    if (sub && sub.length * fd * 0.85 * CH <= iw) rows.push({ t: sub, f: fd * 0.85, c: 'fp-dim' });
    const H = () => rows.reduce((a, x) => a + x.f * 1.22, 0);
    while (rows.length > lines.length && H() > ih) rows.pop();
    if (H() > ih) continue;
    return put(r, rows);
  }
  return '';
}

const inRoom = (rooms, px, py) => rooms.some((r) => px > r.x && px < r.x + r.w && py > r.y && py < r.y + r.d);

function doorSvg(d, rooms, sw) {
  const { x, y, len: L } = d, h = d.dir === 'h';
  if (![x, y, L].every(Number.isFinite)) return '';
  const ex = h ? x + L : x, ey = h ? y : y + L;
  const gap = `<line class="fp-gap" x1="${x}" y1="${y}" x2="${ex}" y2="${ey}" stroke-width="${R(sw * 2.4)}"/>`;
  if (d.open) return gap; // an opening with no door
  if (L > 4) return gap + sliding(x, y, ex, ey, h, sw, 'fp-door'); // wide opening = sliding / patio door
  const mx = h ? x + L / 2 : x, my = h ? y : y + L / 2, o = 0.8;
  const s = (h ? inRoom(rooms, mx, my + o) : inRoom(rooms, mx + o, my)) ? 1 : (h ? inRoom(rooms, mx, my - o) : inRoom(rooms, mx - o, my)) ? -1 : 1;
  const tx = h ? x : x + s * L, ty = h ? y + s * L : y; // leaf tip when the door is open
  const sweep = h ? (s > 0 ? 1 : 0) : (s > 0 ? 0 : 1);
  return `${gap}<path class="fp-door" fill="none" stroke-width="${R(sw * 0.45)}" d="M${x} ${y}L${tx} ${ty}M${ex} ${ey}A${L} ${L} 0 0 ${sweep} ${tx} ${ty}"/>`;
}
function sliding(x, y, ex, ey, h, sw, cls) {
  const o = sw * 0.55;
  return h ? `<line class="${cls}" x1="${x}" y1="${y - o}" x2="${ex}" y2="${ey - o}" stroke-width="${R(sw * 0.38)}"/><line class="${cls}" x1="${x}" y1="${y + o}" x2="${ex}" y2="${ey + o}" stroke-width="${R(sw * 0.38)}"/>`
    : `<line class="${cls}" x1="${x - o}" y1="${y}" x2="${ex - o}" y2="${ey}" stroke-width="${R(sw * 0.38)}"/><line class="${cls}" x1="${x + o}" y1="${y}" x2="${ex + o}" y2="${ey}" stroke-width="${R(sw * 0.38)}"/>`;
}
function windowSvg(d, sw) {
  const { x, y, len: L } = d, h = d.dir === 'h';
  if (![x, y, L].every(Number.isFinite)) return '';
  const ex = h ? x + L : x, ey = h ? y : y + L;
  return `<line class="fp-gap" x1="${x}" y1="${y}" x2="${ex}" y2="${ey}" stroke-width="${R(sw * 2.4)}"/>` + sliding(x, y, ex, ey, h, sw, 'fp-win');
}

/* Everything for one panel, in plan coordinates. u = reference length (ft) that sizes text and strokes. */
function drawPanel(p, u, ctx) {
  const fs = u * 0.032, sw = u * 0.007;
  let s = '';
  if (ctx) for (const r of p.context) s += `<rect class="fp-ctx" x="${r.x}" y="${r.y}" width="${r.w}" height="${r.d}" stroke-width="${R(sw * 0.7)}"/>`;
  for (const r of p.rooms) {
    const k = KINDS.includes(r.kind) ? r.kind : 'other', un = r.seen === false, ph = (r.photos || []).filter(Number.isInteger), o = p.outdoor || r._out;
    s += `<g class="fp-room k-${k}${un ? ' unseen' : ''}${o ? ' out' : ''}${ph.length ? ' has-ph' : ''}"${ph.length ? ` data-ph="${ph.join(',')}" role="button" tabindex="0" aria-label="${esc(r.name)}: show photos"` : ''}>`
      + `<title>${esc(r.name)} · ${dimsText(r)}${un ? ' · not photographed' : ''}</title>`
      + `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.d}" stroke-width="${R(o ? sw * 0.7 : sw)}"${un ? ` stroke-dasharray="${R(sw * 3)} ${R(sw * 2.2)}"` : ''}/></g>`;
  }
  s += '<g class="fp-fix">' + p.doors.map((d) => doorSvg(d, p.rooms, sw)).join('') + p.windows.map((w) => windowSvg(w, sw)).join('') + '</g>';
  s += '<g class="fp-labels">' + p.rooms.map((r) => labelSvg(r, fs, sw) + '').join('') + '</g>';
  return s;
}

function scaleBar(x, y, u, caption, w) {
  const fs = u * 0.032, ft = u <= 24 ? 5 : u <= 70 ? 10 : 20, t = fs * 0.4;
  return `<g class="fp-scale"><path d="M${x} ${y - t}V${y + t}M${x} ${y}H${x + ft}M${x + ft} ${y - t}V${y + t}" fill="none" stroke-width="${R(u * 0.004)}"/>`
    + `<text x="${R(x + ft + fs * 0.5)}" y="${R(y + fs * 0.35)}" font-size="${R(fs * 0.85)}">${ft} ft</text>`
    + (caption ? `<text class="end" x="${R(x)}" y="${R(y + fs * 1.9)}" font-size="${R(fs * 0.8)}" text-anchor="start">${esc(caption)}</text>` : '') + '</g>';
}

const svgOpen = (vb, label) => `<svg class="fp-svg" xmlns="http://www.w3.org/2000/svg" viewBox="${vb.map(R).join(' ')}" preserveAspectRatio="xMidYMid meet" role="img" aria-label="${esc(label)}">`;

function svgPanel(p) {
  const bb = bounds([...p.rooms, ...p.context]), u = Math.max(bb.w, bb.h), pad = u * 0.05, cap = p.context.length && p.ctxTitle ? `Faint outline: ${p.ctxTitle}` : '', bar = u * 0.032 * (cap ? 4.2 : 2.8);
  return svgOpen([bb.x0 - pad, bb.y0 - pad, bb.w + pad * 2, bb.h + pad * 2 + bar], p.title)
    + drawPanel(p, u, true) + scaleBar(bb.x0, bb.y1 + pad * 0.9, u, cap, bb.w) + '</svg>';
}

/* All panels side by side in one image, each with its own title (carousel slide, lightbox).
   The yard is drawn attached to the main floor (same coordinates), so you can see where it sits. */
function svgOverview(all, stack) {
  const out = all.find((p) => p.outdoor), mainIdx = all.findIndex((p) => !p.outdoor && p.rooms.length && out && p.title === out.ctxTitle);
  const yardWord = out && (out.rooms.length === 1 && out.rooms[0].kind === 'patio' ? 'Patio' : 'Yard');
  const panels = mainIdx < 0 ? all : all.filter((p) => p !== out).map((p, i) => i === mainIdx
    ? { ...p, title: `${p.title} + ${yardWord}`, rooms: [...p.rooms, ...out.rooms.map((r) => ({ ...r, _out: true }))] } : p);
  let live = panels.filter((p) => p.rooms.length);
  if (!live.length) return '';
  let bbs = live.map((p) => bounds(p.rooms));
  if (stack) return svgStacked(live, bbs);
  // Brooklyn units are long and narrow: on a wide screen, turn tall drawings sideways (front of the building on the right)
  // so rooms are big enough to label.
  if (bbs.reduce((a, b) => a + b.w, 0) < Math.max(...bbs.map((b) => b.h)) * 0.9) { live = live.map(rotate); bbs = live.map((p) => bounds(p.rooms)); }
  const sumW = bbs.reduce((a, b) => a + b.w, 0), maxH = Math.max(...bbs.map((b) => b.h));
  const u = Math.max(sumW, maxH * 1.1), fs = Math.min(u, 70) * 0.032, th = fs * 2.2, pad = u * 0.04, gap = Math.max(u * 0.06, fs * 2);
  const colW = live.map((p, i) => Math.max(bbs[i].w, p.title.length * fs * 1.1 * CH)); // room for each title so they never overlap
  const W = colW.reduce((a, b) => a + b, 0) + gap * (live.length - 1);
  let ox = 0, g = '';
  live.forEach((p, i) => {
    const b = bbs[i];
    g += `<text class="fp-title" x="${R(ox)}" y="${R(fs * 1.2)}" font-size="${R(fs * 1.1)}">${esc(p.title)}</text><g transform="translate(${R(ox - b.x0)} ${R(th - b.y0)})">${drawPanel(p, Math.min(u, 70), false)}</g>`;
    ox += colW[i] + gap;
  });
  return svgOpen([-pad, -pad, W + pad * 2, th + maxH + pad * 2 + fs * 2.6], 'Floor plan') + g + scaleBar(0, th + maxH + pad * 0.9, Math.min(u, 70), '', W) + '</svg>';
}

/* Quarter turn: what was at the top (front) ends up on the right, the yard (back) on the left. */
function rotate(p) {
  const H = bounds(p.rooms).y1;
  const rr = (r) => ({ ...r, x: H - (r.y + r.d), y: r.x, w: r.d, d: r.w });
  const seg = (s) => (s.dir === 'h' ? { ...s, x: H - s.y, y: s.x, dir: 'v' } : { ...s, x: H - (s.y + s.len), y: s.x, dir: 'h' });
  return { ...p, rooms: p.rooms.map(rr), context: p.context.map(rr), doors: p.doors.map(seg), windows: p.windows.map(seg) };
}

/* Narrow screens: same drawings, one under the other, all sized by the widest one, so labels stay as big as a single floor's. */
function svgStacked(live, bbs) {
  const W = Math.max(...bbs.map((b) => b.w)), u = Math.max(W, 12), fs = u * 0.032, th = fs * 2.2, pad = u * 0.04, gap = u * 0.08;
  let oy = 0, g = '';
  live.forEach((p, i) => {
    const b = bbs[i], ox = (W - b.w) / 2;
    g += `<text class="fp-title" x="0" y="${R(oy + fs * 1.2)}" font-size="${R(fs * 1.1)}">${esc(p.title)}</text><g transform="translate(${R(ox - b.x0)} ${R(oy + th - b.y0)})">${drawPanel(p, u, false)}</g>`;
    oy += th + b.h + gap;
  });
  const H = oy - gap;
  return svgOpen([-pad, -pad, W + pad * 2, H + pad * 2 + fs * 2.6], 'Floor plan') + g + scaleBar(0, H + pad * 0.9, u, '', W) + '</svg>';
}

/* renderPlan(plan) -> every floor and the outdoor area side by side (stack = true: one under the other);
   renderPlan(plan, panelId) -> one panel (ids from planPanels). */
export function renderPlan(plan, panelId, stack = false) {
  const panels = planPanels(plan);
  if (panelId == null) return svgOverview(panels, stack);
  const p = panels.find((x) => x.id === panelId) || panels[0];
  return p ? svgPanel(p) : '';
}
