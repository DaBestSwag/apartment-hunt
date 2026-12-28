/* "22 Starr 3D" tab: the model from starr3d.js filling the page, with a floor switch and furniture (starr-furniture.js).
   api: store (remembers the floor), setSeg (moves the switch), toast, undo, get / save (the furniture in the shared edits). start / stop: draw only while the tab is open. */
import { mount as model } from './starr3d.js';
import { furnish } from './starr-furniture.js';

const FLOORS = [['main', 'Main floor'], ['low', 'Lower level'], ['yard', 'Backyard']];

export function mount(el, api) {
  const { store, setSeg } = api;
  el.innerHTML = `<div class="starr">
    <header class="starr-head"><div class="starr-name"><h2>22 Starr St #1B</h2><span>From the 3D scan and video of Dec 28</span></div>
      <nav class="seg starr-floors" role="tablist" aria-label="Floor" style="--n:${FLOORS.length}"><span class="ind"></span>${FLOORS.map(([v, n]) => `<button type="button" role="tab" data-v="${v}">${n}</button>`).join('')}</nav></header>
    <div class="starr-main"><div class="j3-stage starr-stage"><div class="sf-dock"></div></div><aside class="sf-panel" aria-label="Furniture"></aside></div>
  </div>`;
  const $ = (s) => el.querySelector(s), seg = $('.starr-floors'); let floor = store.get('starrfloor', 'main'); if (!FLOORS.some(([v]) => v === floor)) floor = 'main';
  setSeg(seg, 'v', floor);
  const m = model($('.starr-stage'), { view: floor }), go = (v) => { store.set('starrfloor', v); setSeg(seg, 'v', v); m.show(v); f.floorChanged(); };
  const f = furnish({ model: m, stage: $('.starr-stage'), panel: $('.sf-panel'), dock: $('.sf-dock'), api, goFloor: go });
  seg.addEventListener('click', (e) => { const v = e.target.closest('button[data-v]')?.dataset.v; if (v) go(v); });
  return { start: m.start, stop: m.stop, refresh: f.refresh, debug: f.debug };
}
