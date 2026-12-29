// Several places side by side in the 3D tab: drag a place from the row under the tabs onto the view (or press Split), up to three across.
// app.js decides which places are open and mounts them; this file is the dragging, the bar above each place, and Lock scale.
const X = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const LIKE = [['yard', 'yard', 'yard', 'yard'], ['yard', 'yard', 'porch', 'deck'], ['yard', 'patio', 'yard', 'yard'], ['living', 'living', 'living', 'living'], ['living', 'rec', 'living', 'living'], ['kitchen', 'living', 'cook', 'cook'],
  ['bath', 'bathroom', 'bath', 'bath'], ['bath', 'halfbath', 'bath', 'bath'], ['back', 'bed1', 'bed1', 'bed2'], ['front', 'bed2', 'bed2', 'bed1'], ['', 'entry', 'entry', '']].map(([h3d, starr, menahan, stockholm]) => ({ h3d, starr, menahan, stockholm })); // room ids, a new place gets a column
export const most = () => (innerWidth >= 1400 ? 3 : innerWidth > 860 ? 2 : 1); // a place needs about 420px

/* o: names {id: name}, open() the places on screen left to right, focus() the one the keyboard goes to, set(ids, focus) opens exactly these, use(id) gives one the keyboard, of(id) its 3D view, store */
export function splitView(main, nav, o) {
  const heads = {}, sec = (id) => main.querySelector('#view-' + id);
  for (const id of Object.keys(o.names)) {
    const h = (heads[id] = document.createElement('div')); h.className = 'pane-head'; h.hidden = true; h.dataset.v = id;
    h.innerHTML = `<b title="Drag to move it">${o.names[id]}</b><button type="button" aria-label="Close ${o.names[id]}" title="Close ${o.names[id]}">${X}</button>`;
    h.querySelector('button').addEventListener('click', () => close(id)); main.append(h);
    for (const [el, t] of [[sec(id), 'pointerdown'], [sec(id), 'wheel'], [sec(id), 'focusin'], [h, 'pointerdown']]) el.addEventListener(t, (e) => { if (!e.target.closest?.('.pane-head button')) o.use(id); }, { capture: true, passive: true });
  }
  const foot = document.createElement('div'); foot.className = 'pane-foot'; foot.hidden = true;
  foot.innerHTML = `<button type="button" class="lockscale" role="switch" title="Zooming one place zooms the others to the same scale, so sizes can be compared"><span>Lock scale</span><i></i></button>`; main.append(foot);
  const sw = foot.firstChild, add = nav.parentElement.querySelector('.split-add');
  let locked = !!o.store.get('lockscale', false), before = null;

  const match = (s, from, glide) => { for (const id of o.open()) if (id !== from) o.of(id)?.setScale(s, glide); };
  const lead = (glide) => { const f = o.focus(), s = o.of(f)?.scale(); if (locked && o.open().length > 1 && s) match(s, f, glide); };
  const scaled = (id, s) => { if (locked && id === o.focus() && o.open().length > 1) match(s, id); };
  // The buttons go together: pressed in one, the others follow. A place that joins takes on how the ones already there are set (not the lights: switching those is saved for everyone).
  const others = (id) => o.open().filter((x) => x !== id).map(o.of).filter(Boolean), same = (id, s) => { for (const p of others(id)) p.same(s); }, lamps = (id, on) => { for (const p of others(id)) p.lamps(on); };
  const join = (id) => { const f = o.focus(), from = (f !== id && o.of(f)) || others(id)[0]; if (from) o.of(id)?.same(from.state()); };
  // A room picked in one takes the others to the one like it: the biggest bedroom with the biggest, and so on. Nothing like it there: that place stays put.
  const go = (id, k) => { const row = k !== 'all' && LIKE.find((r) => r[id] === k), was = []; if (k !== 'all' && !row) return was; for (const x of o.open()) { const to = row ? row[x] : 'all', p = o.of(x); if (x === id || !to || !p) continue; was.push({ id: x, view: p.view() }); p.room(to); } return was; };
  const showLock = () => sw.setAttribute('aria-checked', locked); showLock();
  sw.addEventListener('click', () => { locked = !locked; o.store.set('lockscale', locked); showLock(); lead(true); });

  function close(id) { const l = o.open(), i = l.indexOf(id), rest = l.filter((x) => x !== id); if (rest.length) o.set(rest, id === o.focus() ? rest[Math.min(i, rest.length - 1)] : o.focus()); }
  add.addEventListener('click', () => { const l = o.open(), next = Object.keys(o.names).find((id) => !l.includes(id)); if (!next || l.length >= most()) return; const i = l.indexOf(o.focus()) + 1; o.set([...l.slice(0, i), next, ...l.slice(i)], next); });

  /* before(): where everything stands. lay(): put the places in their columns, and slide them there. */
  const note = () => { before = new Map(o.names && Object.keys(o.names).filter((id) => !sec(id).hidden).map((id) => [id, sec(id).getBoundingClientRect().left])); };
  function lay(first) {
    const l = o.open(), many = l.length > 1;
    document.body.classList.toggle('split', many); main.style.setProperty('--panes', l.length || 1); foot.hidden = !many;
    for (const id of Object.keys(o.names)) { const i = l.indexOf(id), s = sec(id), h = heads[id]; h.hidden = !many || i < 0; for (const el of [s, h]) el.style.gridColumn = many && i >= 0 ? i + 1 : ''; if (i >= 0) o.of(id)?.split(l.length); }
    if (before && !first && (many || before.size > 1)) for (const id of l) for (const el of [sec(id), heads[id]]) {
      if (el.hidden) continue; const was = before.get(id), now = el.getBoundingClientRect().left;
      if (was == null) el.animate([{ opacity: 0, transform: 'scale(.97)' }, { opacity: 1, transform: 'none' }], { duration: 280, easing: EASE });
      else if (Math.abs(was - now) > 1) el.animate([{ transform: `translateX(${was - now}px)` }, { transform: 'none' }], { duration: 320, easing: EASE });
    }
    if (before && many) for (const id of l) if (!before.has(id)) join(id);
    before = null; mark(); requestAnimationFrame(() => lead(true));
  }
  function mark() { // which place has the keyboard, and which others are open
    const l = o.open(), f = o.focus(); for (const id of Object.keys(heads)) heads[id].classList.toggle('on', id === f);
    for (const a of nav.querySelectorAll('a')) a.classList.toggle('open', l.length > 1 && l.includes(a.dataset.v));
    add.disabled = l.length >= Math.min(most(), Object.keys(o.names).length);
  }

  /* Drag a place: from the row under the tabs, or by the bar above it */
  const slot = document.createElement('div'); slot.className = 'pane-slot'; slot.hidden = true; slot.innerHTML = '<span></span>'; document.body.append(slot);
  let d = null;
  function plan(x, y) { // where it would land: [the new row of places, column, columns]
    const r = main.getBoundingClientRect(), l = o.open(); if (!l.length || x < r.left || x > r.right || y < r.top || y > innerHeight) return null;
    const rest = l.filter((id) => id !== d.id), u = Math.min(0.999, (x - r.left) / r.width);
    // Two open: a side replaces the place there, the middle makes three
    if (!l.includes(d.id) && l.length > 1 && (l.length >= most() || Math.abs(u - 0.5) > 0.14)) { const i = Math.floor(u * l.length); return [l.map((id, k) => (k === i ? d.id : id)), i, l.length, `Replace ${o.names[l[i]]}`]; }
    if (!rest.length) return null; const n = rest.length + 1, i = Math.floor(u * n); return [[...rest.slice(0, i), d.id, ...rest.slice(i)], i, n, o.names[d.id]];
  }
  function show(p) {
    d.ghost.classList.toggle('no', !p); if (!p) { slot.classList.remove('on'); return; }
    const r = main.getBoundingClientRect(), cs = getComputedStyle(main), a = parseFloat(cs.paddingLeft), b = parseFloat(cs.paddingRight), t = parseFloat(cs.paddingTop), gap = 14, w = (r.width - a - b - gap * (p[2] - 1)) / p[2];
    if (!slot.classList.contains('on')) slot.style.transition = 'none'; slot.hidden = false;
    Object.assign(slot.style, { left: r.left + a + p[1] * (w + gap) + 'px', width: w + 'px', top: r.top + t + 'px', height: innerHeight - r.top - t - 12 + 'px' }); slot.firstChild.textContent = p[3];
    slot.offsetWidth; slot.style.transition = ''; slot.classList.add('on');
  }
  function end(ok) {
    if (!d) return; const { on, ghost, at } = d, p = ok && on && at; removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); removeEventListener('keydown', esc, true);
    const id = d.id; d = null; if (!on) return;
    ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 140 }).onfinish = () => ghost.remove(); slot.classList.remove('on'); document.body.classList.remove('pane-drag');
    const eat = (e) => { e.preventDefault(); e.stopImmediatePropagation(); }; addEventListener('click', eat, { capture: true, once: true }); setTimeout(() => removeEventListener('click', eat, true), 60); // the click that ends a drag isn't a click on the tab
    if (p && p[0].join() !== o.open().join()) o.set(p[0], id);
  }
  const move = (e) => {
    if (e.pointerId !== d?.pid) return;
    if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; d.on = true; d.ghost = document.createElement('div'); d.ghost.className = 'pane-ghost'; d.ghost.textContent = o.names[d.id]; document.body.append(d.ghost); document.body.classList.add('pane-drag'); }
    d.ghost.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`; d.at = plan(e.clientX, e.clientY); show(d.at);
  }, up = (e) => { if (e.pointerId === d?.pid) end(true); }, cancel = (e) => { if (e.pointerId === d?.pid) end(false); }, esc = (e) => { if (e.key === 'Escape' && d?.on) { e.preventDefault(); e.stopImmediatePropagation(); end(false); } };
  const lift = (e, id) => { if (e.button || d || most() < 2 || e.ctrlKey || e.metaKey || e.shiftKey) return; d = { id, pid: e.pointerId, x: e.clientX, y: e.clientY }; addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', cancel); addEventListener('keydown', esc, true); };
  nav.addEventListener('pointerdown', (e) => { const a = e.target.closest('a'); if (a) lift(e, a.dataset.v); });
  for (const id of Object.keys(heads)) heads[id].addEventListener('pointerdown', (e) => { if (!e.target.closest('button')) lift(e, id); });
  return { note, lay, mark, scaled, lead, same, lamps, join, go };
}
