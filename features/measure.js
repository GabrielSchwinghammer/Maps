'use strict';
/* Measure: tap pins or the map to add points. Tap the first point again to close the shape and get acres. */
{
function acres(pts) { const r = Math.PI / 180, R = 6371008.8, k = Math.cos(pts.reduce((s, p) => s + p[1], 0) / pts.length * r), [ox, oy] = pts[0];
  const xy = pts.map(p => [(p[0] - ox) * r * R * k, (p[1] - oy) * r * R]); return Math.abs(xy.reduce((s, p, i) => { const q = xy[(i + 1) % xy.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2 / 4046.8564; }
function measureLayers() { if (map.getSource('measure')) return true; if (!map.getSource('pick')) return false; map.addSource('measure', src());
  map.addLayer({ id: 'measure-fill', type: 'fill', source: 'measure', filter: ['==', ['geometry-type'], 'Polygon'], paint: { 'fill-color': '#fff', 'fill-opacity': 0.2 } });
  map.addLayer({ id: 'measure-c', type: 'line', source: 'measure', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#17231d', 'line-width': 6 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
  map.addLayer({ id: 'measure', type: 'line', source: 'measure', filter: ['==', ['geometry-type'], 'LineString'], paint: { 'line-color': '#fff', 'line-width': 3 }, layout: { 'line-cap': 'round', 'line-join': 'round' } });
  map.addLayer({ id: 'measure-n', type: 'symbol', source: 'measure', filter: ['==', ['geometry-type'], 'Point'], layout: { 'icon-image': ['concat', 'o|', ['get', 'lbl']], 'icon-allow-overlap': true } }); return true; }
function startMeasure(first) { if (!measureLayers()) return say('The map is still loading. Try again in a moment.');
  const pts = []; let closed = false;
  const end = () => { pts.forEach(p => p.marker.remove()); map.getSource('measure').setData(empty.data); stopTool(); };
  const draw = () => { const at = pts.map(p => p.at), path = closed ? [...at, at[0]] : at, features = [], add = (type, coordinates, lbl) => features.push({ type: 'Feature', properties: { lbl }, geometry: { type, coordinates } }); let total = 0;
    if (closed) add('Polygon', [path]); if (path.length > 1) add('LineString', path);
    path.slice(1).forEach((b, i) => { const a = path[i], d = miles(a, b); total += d; add('Point', [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], distance(d)); });
    map.getSource('measure').setData({ type: 'FeatureCollection', features });
    const names = pts.length === 2 && pts.every(p => p.name) ? pts[0].name + ' to ' + pts[1].name : '';
    toolBar(pts.length < 2 ? 'Measure' : closed ? acres(at).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' acres, ' + distance(total) + ' around' : distance(total) + (total * 5280 >= 1000 && total < 2 ? ` (${feet(total)})` : ''),
      !pts.length ? 'Tap a pin or anywhere on the map to start.' : pts.length === 1 ? `From ${pts[0].name || 'your first point'}. Tap a pin or the map for the next point.` : closed ? 'Drag any point to adjust.' : join([names, pts.length > 2 ? 'Tap the first point to close the shape and get acres' : 'Tap to add more, or drag a point to adjust'], ' · '),
      pts.length && btn('Undo', () => { if (closed) closed = false; else pts.pop().marker.remove(); draw(); }), fix && !closed && btn('My location', () => add_(fix.at, { name: 'your location' })), btn('Done', end, 'go')); };
  const add_ = (at, from) => { if (closed) return; const e = el('div', { className: 'mdot' }), p = { at, name: from?.name }; let dragged = 0;
    p.marker = new maplibregl.Marker({ element: e, draggable: true }).setLngLat(at).addTo(map).on('drag', () => { const l = p.marker.getLngLat(); p.at = [l.lng, l.lat]; p.name = ''; dragged = Date.now(); draw(); });
    e.onclick = ev => { ev.stopPropagation(); if (Date.now() - dragged > 300 && p === pts[0] && pts.length > 2 && !closed) { closed = true; draw(); } };
    pts.push(p); draw(); };
  startTool({ tap: add_, end }); if (first) add_(first.at, first); else draw(); }
App.action('pin', p => btn('Measure from here', () => startMeasure(p)));
App.tool({ id: 'bMeasure', label: 'Measure', title: 'Measure distance or acres', order: 50, icon: '<path d="M2 15.500 15.500 2 22 8.500 8.500 22zM6 11.500l2.500 2.500M9.500 8l3 3M13 4.500l2.500 2.500"/>', run: () => startMeasure() });
}
