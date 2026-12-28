/* "22 Starr 3D" tab: the model from starr3d.js filling the page, with a floor switch. View only for now.
   api: store (remembers the floor), setSeg (moves the switch). start / stop: draw only while the tab is open. */
import { mount as model } from './starr3d.js';

const FLOORS = [['main', 'Main floor'], ['low', 'Lower level'], ['yard', 'Backyard']];

export function mount(el, { store, setSeg }) {
  el.innerHTML = `<div class="starr">
    <header class="starr-head"><div class="starr-name"><h2>22 Starr St #1B</h2><span>From the 3D scan and video of Dec 28</span></div>
      <nav class="seg starr-floors" role="tablist" aria-label="Floor" style="--n:${FLOORS.length}"><span class="ind"></span>${FLOORS.map(([v, n]) => `<button type="button" role="tab" data-v="${v}">${n}</button>`).join('')}</nav></header>
    <div class="j3-stage starr-stage"></div>
  </div>`;
  const seg = el.querySelector('.starr-floors'); let floor = store.get('starrfloor', 'main'); if (!FLOORS.some(([v]) => v === floor)) floor = 'main';
  setSeg(seg, 'v', floor);
  const m = model(el.querySelector('.starr-stage'), { view: floor });
  seg.addEventListener('click', (e) => { const v = e.target.closest('button[data-v]')?.dataset.v; if (!v) return; store.set('starrfloor', v); setSeg(seg, 'v', v); m.show(v); });
  return { start: m.start, stop: m.stop };
}
