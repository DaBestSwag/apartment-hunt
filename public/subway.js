/* NYC subway lines + stations on any Leaflet map. Needs global L (Leaflet 1.9.4). */
(function () {
  'use strict';
  var inMobilePreview = window.parent !== window && new URLSearchParams(location.search).has('mobile-preview');
  var KEY = inMobilePreview ? 'ah.preview.subway' : 'ah.subway';
  var COLORS = { A: '#0039A6', C: '#0039A6', E: '#0039A6', B: '#FF6319', D: '#FF6319', F: '#FF6319', M: '#FF6319',
    G: '#6CBE45', J: '#996633', Z: '#996633', L: '#A7A9AC', N: '#FCCC0A', Q: '#FCCC0A', R: '#FCCC0A', W: '#FCCC0A',
    '1': '#EE352E', '2': '#EE352E', '3': '#EE352E', '4': '#00933C', '5': '#00933C', '6': '#00933C',
    '7': '#B933AD', S: '#808183' };
  var DARK_TEXT = { N: 1, Q: 1, R: 1, W: 1 };
  var ICON = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="3" width="14" height="14" rx="4"/><path d="M5 11h14M9 21l2-4M15 21l-2-4"/><circle cx="9" cy="14" r=".6"/><circle cx="15" cy="14" r=".6"/></svg>';

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function on() { try { return localStorage.getItem(KEY) !== '0'; } catch (e) { return true; } }
  function save(v) { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch (e) { /* ignore */ } }

  function label(s) {
    var b = (s.routes || []).map(function (r) {
      return '<span class="sw-b' + (DARK_TEXT[r] ? ' dk' : '') + '" style="background:' + (COLORS[r] || '#808183') + '">' + esc(r) + '</span>';
    }).join('');
    return '<span class="sw-bs" title="' + esc(s.name) + '">' + b + '</span>'; // route bullets only, no station name text
  }

  function setup(map, data) {
    if (!data || !data.lines || !data.stations) return;
    var pane = map.createPane('subway');
    pane.style.zIndex = 350;
    pane.style.pointerEvents = 'none';
    var group = L.layerGroup();
    var canvas = L.svg({ pane: 'subway' }); // SVG so station circles can take pointer events per element

    data.lines.forEach(function (ln) {
      var c = ln.coords; if (!c || c.length < 2) return;
      L.polyline(c, { pane: 'subway', renderer: canvas, color: '#0b0b0d', weight: 7, opacity: 0.55, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(group);
    });
    data.lines.forEach(function (ln) {
      var c = ln.coords; if (!c || c.length < 2) return;
      L.polyline(c, { pane: 'subway', renderer: canvas, color: ln.color || '#808183', weight: 4, opacity: 1, lineCap: 'round', lineJoin: 'round', interactive: false }).addTo(group);
    });
    data.stations.forEach(function (s) {
      var m = L.circleMarker([s.lat, s.lng], { pane: 'subway', renderer: canvas, radius: 4.5, color: '#1c1c1e', weight: 2, fillColor: '#fff', fillOpacity: 1, interactive: false }); // not tappable: a tap near a pin must never land on a station
      m.bindTooltip(label(s), { permanent: true, direction: 'right', offset: [7, 0], className: 'sw-tip', opacity: 1, interactive: false });
      m.addTo(group);
    });

    var container = map.getContainer();
    function zoomClass() { container.classList.toggle('sw-labels', map.getZoom() >= 15); }
    map.on('zoomend', zoomClass); zoomClass();

    var ctl = L.control({ position: 'topleft' });
    var btn;
    ctl.onAdd = function () {
      var box = L.DomUtil.create('div', 'leaflet-bar sw-ctl');
      btn = L.DomUtil.create('button', 'sw-btn', box);
      btn.type = 'button';
      btn.innerHTML = ICON; // icon only; the name is in title / aria-label
      btn.setAttribute('aria-label', 'Subway lines');
      btn.title = 'Toggle subway lines';
      L.DomEvent.disableClickPropagation(box);
      L.DomEvent.on(btn, 'click', function () { apply(!on(), true); });
      return box;
    };
    ctl.addTo(map);

    var hideTimer;
    function apply(v, persist) {
      if (persist) save(v);
      if (btn) { btn.classList.toggle('on', v); btn.setAttribute('aria-pressed', v ? 'true' : 'false'); }
      clearTimeout(hideTimer);
      if (v) {
        if (!map.hasLayer(group)) map.addLayer(group);
        pane.style.pointerEvents = 'none';
        requestAnimationFrame(function () { pane.style.opacity = 1; });
      } else {
        pane.style.opacity = 0;
        hideTimer = setTimeout(function () { if (!on()) map.removeLayer(group); }, 220);
      }
    }
    pane.style.transition = 'opacity .2s ease-out';
    pane.style.opacity = on() ? 1 : 0;
    apply(on(), false);

    if (data.source && map.attributionControl) map.attributionControl.addAttribution(esc(data.source));
  }

  L.Map.addInitHook(function () {
    var map = this;
    try {
      fetch('data/subway.json').then(function (r) { return r.ok ? r.json() : null; }).then(function (data) {
        if (!data) return;
        window.subwayData = data;
        setup(map, data);
      }).catch(function () { /* no subway data: do nothing */ });
    } catch (e) { /* ignore */ }
  });
})();
