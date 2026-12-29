'use strict';
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const DAY = 864e5;

/* ---------- storage: IndexedDB for data, Cache API for map images ---------- */
const dbp = new Promise((ok, no) => { const r = indexedDB.open('northwoods', 1);
  r.onupgradeneeded = () => ['cells', 'pins', 'tracks', 'kv'].forEach(s => r.result.createObjectStore(s));
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (s, mode, fn) => { const db = await dbp; return new Promise((ok, no) => { const t = db.transaction(s, mode), q = fn(t.objectStore(s)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
const get = (s, k) => tx(s, 'readonly', o => o.get(k)), put = (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)), del = (s, k) => tx(s, 'readwrite', o => o.delete(k)), all = s => tx(s, 'readonly', o => o.getAll());

const tileCache = 'caches' in window ? caches.open('tiles').catch(() => null) : Promise.resolve(null);
async function tile(url, signal) {
  const c = await tileCache, hit = c && await c.match(url); if (hit) return hit.arrayBuffer();
  const limit = AbortSignal.timeout(20000), r = await fetch(url, { signal: signal && AbortSignal.any ? AbortSignal.any([signal, limit]) : limit }); if (!r.ok) throw new Error('Map image ' + r.status);
  if (c) await c.put(url, r.clone()).catch(() => {}); return r.arrayBuffer();
}
maplibregl.addProtocol('saved', async (p, ac) => ({ data: await tile(p.url.replace('saved://', 'https://'), ac.signal) }));

/* ---------- small helpers ---------- */
const clean = v => v == null || v === false ? '' : String(v).replace(/\s+/g, ' ').trim();
const join = (a, s = ' ') => (a || []).map(clean).filter(Boolean).join(s);
const money = v => +v > 0 ? '$' + Math.round(v).toLocaleString('en-US') : '';
const day = v => { if (!v) return ''; const d = typeof v === 'number' ? new Date(v) : new Date(clean(v)); return isNaN(d) ? clean(v) : d.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' }); };
const miles = (a, b) => { const r = Math.PI / 180, h = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2; return 7917.5 * Math.asin(Math.sqrt(h)); };
const trackMiles = segs => segs.reduce((t, s) => t + s.reduce((u, p, i) => i ? u + miles(s[i - 1], p) : 0, 0), 0);
// hold: keep a location message on screen instead of letting map loading messages replace it.
let statusT, held = 0; const say = (m, ms = 5000, hold) => { if (!hold && Date.now() < held) return; held = hold ? Date.now() + ms : 0; clearTimeout(statusT); $('status').textContent = m; $('status').hidden = !m; if (m && ms) statusT = setTimeout(() => $('status').hidden = true, ms); };

const tx2 = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
const ty2 = (lat, z) => { const s = Math.sin(lat * Math.PI / 180); return Math.floor((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 2 ** z); };
const tlon = (x, z) => x / 2 ** z * 360 - 180, tlat = (y, z) => Math.atan(Math.sinh(Math.PI * (1 - 2 * y / 2 ** z))) * 180 / Math.PI;
function cellsFor([w, s, e, n], z) { const out = []; for (let x = tx2(w, z); x <= tx2(e, z); x++) for (let y = ty2(n, z); y <= ty2(s, z); y++) out.push([z, x, y]); return out; }
const cellBox = ([z, x, y]) => [tlon(x, z), tlat(y + 1, z), tlon(x + 1, z), tlat(y, z)];
const hits = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
function inside(pt, g) { const ring = (p, r) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i][1] > p[1]) !== (r[j][1] > p[1]) && p[0] < (r[j][0] - r[i][0]) * (p[1] - r[i][1]) / (r[j][1] - r[i][1]) + r[i][0]) c = !c; return c; };
  const polys = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : []; return polys.some(p => ring(pt, p[0]) && !p.slice(1).some(h => ring(pt, h))); }

/* ---------- live data, fetched in map squares and kept on the phone ---------- */
function queryUrl(src, box, offset = 0) { const u = new URL(src.url + '/query');
  const q = { where: src.where || '1=1', outFields: src.fields, outSR: 4326, geometryPrecision: 6, resultOffset: offset, f: 'geojson' };
  if (box) Object.assign(q, { geometry: box.map(n => n.toFixed(6)).join(','), geometryType: 'esriGeometryEnvelope', inSR: 4326, spatialRel: 'esriSpatialRelIntersects' });
  if (src.simplify) q.maxAllowableOffset = src.simplify;
  for (const k in q) u.searchParams.set(k, q[k]); return u.href; }
async function download(src, box) { let out = [];
  for (let page = 0; page < 20; page++) {
    const r = await fetch(queryUrl(src, box, out.length), { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const j = await r.json(); if (j.error || !j.features) throw new Error(j.error?.message || 'Unexpected reply');
    out = out.concat(j.features); if (!(j.exceededTransferLimit || j.properties?.exceededTransferLimit) || !j.features.length) return out;
  } throw new Error('Too much data in one square'); }

const GROUPS = {
  parcels: { srcs: CONFIG.parcels, z: 14, min: 13 }, trails: { srcs: CONFIG.trails, z: 10, min: 8.5 },
  roads: { srcs: CONFIG.roads, z: 10, min: 9.5 }, land: { srcs: CONFIG.land, z: 10, min: 8.5 },
};
const mem = new Map(), pending = new Map(), failed = new Map();
async function cell(src, c, force) { const key = src.id + '/' + c.join('/');
  if (!force && mem.has(key)) return mem.get(key); if (pending.has(key)) return pending.get(key);
  if (!force && failed.get(key) > Date.now()) return null;
  const job = (async () => { const old = await get('cells', key).catch(() => null);
    if (old && (!navigator.onLine || Date.now() - old.t < CONFIG.refreshDays * DAY)) { mem.set(key, old.f); return old.f; }
    try { const f = (await download(src, cellBox(c))).filter(x => x.geometry).map(x => ({ type: 'Feature', geometry: x.geometry, properties: src.map(x.properties) }));
      mem.set(key, f); failed.delete(key); await put('cells', key, { t: Date.now(), f }).catch(() => say('Phone storage is full. New map data is not being saved.')); return f;
    } catch (e) { if (old) { mem.set(key, old.f); return old.f; } failed.set(key, Date.now() + 30000); throw e; } })().finally(() => pending.delete(key));
  pending.set(key, job); return job; }

const seen = { parcels: new Map() };
function finish(group, f) { const p = f.properties; if (group === 'parcels') { p.owner = clean(p.owner); p.lbl = p.owner || 'No owner listed'; f.box ||= boxOf(f.geometry); } return f; }
function boxOf(g) { let b = [180, 90, -180, -90]; (function w(a) { if (typeof a[0] === 'number') { b = [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[0]), Math.max(b[3], a[1])]; } else a.forEach(w); })(g.coordinates); return b; }

// Hand a layer new data only after its last batch has finished drawing; swapping mid-draw breaks taps.
const queue = {};
function setData(id, data) { const q = queue[id] ||= { busy: false, next: null }; if (q.busy) { q.next = data; return; } q.busy = true;
  const s = map.getSource(id), t0 = Date.now(); s.setData(data);
  const wait = () => { if (!map.isSourceLoaded(id) && Date.now() - t0 < 4000) return setTimeout(wait, 60); q.busy = false; if (q.next) { const n = q.next; q.next = null; setData(id, n); } }; setTimeout(wait, 60); }

let turn = 0;
async function refresh() { const my = ++turn, b = map.getBounds(), box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], bad = new Set(); let waiting = 0;
  const tell = () => { if (my !== turn) return; if (waiting) say('Loading map data…', 0); else if (bad.size) say(navigator.onLine ? 'Couldn’t reach ' + [...bad].join(', ') + '. Move the map to try again.' : 'No signal. This area isn’t saved: ' + [...bad].join(', ') + '.', 8000); else if (layers.parcels && map.getZoom() < GROUPS.parcels.min) say('Zoom in to see property lines', 2500); else say(''); };
  const labels = { ohv: 'DNR trails', fstrail: 'Forest Service trails', sfr: 'state forest roads', fsr: 'national forest roads', padus: 'public land' };
  await Promise.all(Object.entries(GROUPS).map(async ([g, G]) => { const src = map.getSource(g); if (!src || !layers[g] || map.getZoom() < G.min) return;
    const got = new Map(); let last = 0;
    const paint = () => { if (my !== turn) return; last = Date.now(); if (g === 'parcels') { seen.parcels = got; } setData(g, { type: 'FeatureCollection', features: [...got.values()] }); };
    await Promise.all(cellsFor(box, G.z).flatMap(c => G.srcs.filter(s => !s.bbox || hits(s.bbox, cellBox(c))).map(async s => { waiting++; tell();
      try { const f = await cell(s, c); if (f) f.forEach(x => got.set(x.properties.id, finish(g, x))); else bad.add(s.name || labels[s.id]); } catch { bad.add(s.name || labels[s.id]); }
      waiting--; if (Date.now() - last > 400) paint(); }))); paint(); })); tell(); }

const depthSrc = { id: 'depth', url: CONFIG.lakes.url, fields: 'abs_depth,lake_name', simplify: 0.00002, where: `dowlknum IN (${CONFIG.lakes.ids.map(i => `'${i}'`).join(',')})` };
let depthData;
async function loadDepth() { if (depthData) return depthData; const k = 'depth/' + CONFIG.lakes.ids.join(), old = await get('cells', k).catch(() => null);
  if (old) return depthData = old.f; const f = (await download(depthSrc)).filter(x => x.geometry).map(x => ({ type: 'Feature', geometry: x.geometry, properties: { d: Math.abs(+x.properties.abs_depth), lake: x.properties.lake_name } }));
  await put('cells', k, { t: Date.now(), f }).catch(() => {}); return depthData = f; }
async function showDepth() { try { map.getSource('depth').setData({ type: 'FeatureCollection', features: await loadDepth() }); } catch { say('Couldn’t load lake depths. They’ll load next time you have signal.'); } }

/* ---------- map ---------- */
const pref = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const layers = pref('layers', { parcels: true, owners: true, trails: true, roads: true, land: true, depth: true }), ui = pref('ui', { base: 'imagery', center: CONFIG.home.center, zoom: CONFIG.home.zoom });
const empty = { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, src = () => structuredClone(empty);
const LINE = { trails: '#ff7a1a', roads: '#ffe08a' }, LAND = ['match', ['get', 'mt'], 'FED', '#4d9f45', 'STAT', '#3a86c8', 'LOC', '#b07cc6', '#8a8f55'];
const text = () => ({ 'icon-allow-overlap': false, 'icon-padding': 4 });
const map = new maplibregl.Map({ container: 'map', center: ui.center, zoom: ui.zoom, maxZoom: 19, attributionControl: false, dragRotate: true, style: { version: 8,
  sources: { ...Object.fromEntries(Object.entries(CONFIG.basemaps).map(([k, b]) => [k, { type: 'raster', tiles: [b.url.replace('https://', 'saved://')], tileSize: 256, maxzoom: 16, attribution: 'USGS' }])),
    land: src(), parcels: src(), roads: src(), trails: src(), depth: src(), track: src(), acc: src(), pick: src() },
  layers: [ { id: 'bg', type: 'background', paint: { 'background-color': '#dcdcca' } },
    ...Object.keys(CONFIG.basemaps).map(k => ({ id: 'base-' + k, type: 'raster', source: k, layout: { visibility: ui.base === k ? 'visible' : 'none' } })),
    { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': LAND, 'fill-opacity': 0.28 } },
    { id: 'parcels-hit', type: 'fill', source: 'parcels', minzoom: 13, paint: { 'fill-opacity': 0 } },
    { id: 'depth', type: 'line', source: 'depth', minzoom: 10, paint: { 'line-color': ['interpolate', ['linear'], ['get', 'd'], 0, '#d9f6ff', 15, '#74d4f7', 40, '#3b9cf0', 120, '#a48bff'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 15, 1.8] } },
    { id: 'parcels', type: 'line', source: 'parcels', minzoom: 13, paint: { 'line-color': '#ffdf3d', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.7, 17, 2.4] } },
    { id: 'pick', type: 'line', source: 'pick', paint: { 'line-color': '#fff', 'line-width': 4 } },
    { id: 'roads-c', type: 'line', source: 'roads', paint: { 'line-color': '#3b2c10', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2, 15, 7] }, layout: { 'line-cap': 'round' } },
    { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': LINE.roads, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 15, 4] }, layout: { 'line-cap': 'round' } },
    { id: 'trails-c', type: 'line', source: 'trails', paint: { 'line-color': '#3a1500', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2.6, 15, 7] }, layout: { 'line-cap': 'round' } },
    { id: 'trails', type: 'line', source: 'trails', paint: { 'line-color': LINE.trails, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.4, 15, 4] }, layout: { 'line-cap': 'round' } },
    { id: 'acc', type: 'fill', source: 'acc', paint: { 'fill-color': '#1467d8', 'fill-opacity': 0.15 } },
    { id: 'track', type: 'line', source: 'track', paint: { 'line-color': '#ff4fa3', 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } },
    { id: 'depth-n', type: 'symbol', source: 'depth', minzoom: 12, filter: ['>', ['get', 'd'], 0], layout: { 'symbol-placement': 'line', 'symbol-spacing': 220, 'icon-image': ['concat', 'd|', ['to-string', ['get', 'd']]], 'icon-rotation-alignment': 'viewport', ...text() } },
    { id: 'owners', type: 'symbol', source: 'parcels', minzoom: 14.5, layout: { 'icon-image': ['concat', 'o|', ['get', 'lbl']], ...text() } } ] } });
window.map = map;
map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: 'MnGeo, MN DNR, Beltrami and Hubbard counties, US Forest Service, PAD-US' }), 'bottom-left');
map.addControl(new maplibregl.ScaleControl({ unit: 'imperial' }), 'bottom-left');
map.addControl(new maplibregl.NavigationControl({ showZoom: false }), 'top-right');

// Labels are drawn on the phone, so they work with no signal and need no font server.
map.on('styleimagemissing', e => { const [k, ...r] = e.id.split('|'), t = r.join('|'); if (!t || map.hasImage(e.id)) return; const s = 2, px = k === 'd' ? 13 : 12;
  const c = document.createElement('canvas'), g = c.getContext('2d'), font = `600 ${px * s}px system-ui,Roboto,sans-serif`; g.font = font;
  const lines = []; let cur = ''; for (const w of t.split(' ')) { if (cur && (cur + ' ' + w).length > 18) { lines.push(cur); cur = w; } else cur = cur ? cur + ' ' + w : w; } lines.push(cur); if (lines.length > 3) { lines.length = 3; lines[2] += '…'; }
  c.width = Math.ceil(Math.max(...lines.map(l => g.measureText(l).width))) + 8 * s; c.height = lines.length * (px + 2) * s + 6 * s;
  g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 3.5 * s; g.strokeStyle = k === 'd' ? '#06304d' : '#17231d'; g.fillStyle = k === 'd' ? '#dff6ff' : '#fff';
  lines.forEach((l, i) => { const y = (3 + (i + .5) * (px + 2)) * s; g.strokeText(l, c.width / 2, y); g.fillText(l, c.width / 2, y); });
  map.addImage(e.id, g.getImageData(0, 0, c.width, c.height), { pixelRatio: s }); });

const PARTS = { parcels: ['parcels', 'parcels-hit'], owners: ['owners'], trails: ['trails', 'trails-c'], roads: ['roads', 'roads-c'], land: ['land'], depth: ['depth', 'depth-n'] };
function applyLayers() { for (const k in PARTS) PARTS[k].forEach(id => map.setLayoutProperty(id, 'visibility', layers[k] && (k !== 'owners' || layers.parcels) ? 'visible' : 'none')); for (const k in CONFIG.basemaps) map.setLayoutProperty('base-' + k, 'visibility', ui.base === k ? 'visible' : 'none'); }
let moveT; map.on('moveend', () => { clearTimeout(moveT); moveT = setTimeout(refresh, 250); const c = map.getCenter(); ui.center = [c.lng, c.lat]; ui.zoom = map.getZoom(); keep('ui', ui); });
// 'style.load', not 'load': 'load' waits for every map image, which may never arrive on weak signal.
map.once('style.load', () => { applyLayers(); refresh(); if (layers.depth) showDepth(); loadPins(); resumeTrack(); });
map.on('error', () => {});
map.once('idle', () => { const a = document.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); });
addEventListener('online', () => { failed.clear(); whereAmI(); refresh(); if (layers.depth) showDepth(); });

/* ---------- bottom sheet ---------- */
const setPick = f => map.getSource('pick')?.setData({ type: 'FeatureCollection', features: f ? [f] : [] });
function open(...kids) { $('sheetBody').replaceChildren(...kids.filter(Boolean)); $('sheet').hidden = false; $('sheet').scrollTop = 0; }
function shut() { $('sheet').hidden = true; setPick(); }
$('close').onclick = shut; addEventListener('keydown', e => e.key === 'Escape' && shut());
const btn = (t, fn, cls = '') => el('button', { className: 'b ' + cls, textContent: t, onclick: fn });
const facts = rows => { const d = el('dl'); rows.forEach(([k, v]) => { v = clean(v); if (v && v !== '0') d.append(el('dt', { textContent: k }), el('dd', { textContent: v })); }); return d; };
const directions = ([x, y]) => el('a', { className: 'b', href: `https://www.google.com/maps/dir/?api=1&destination=${y.toFixed(6)},${x.toFixed(6)}`, target: '_blank', rel: 'noopener', textContent: 'Directions', style: 'color:inherit;text-decoration:none' });

const parcelAt = pt => { for (const f of seen.parcels.values()) { const b = f.box; if (pt[0] >= b[0] && pt[0] <= b[2] && pt[1] >= b[1] && pt[1] <= b[3] && inside(pt, f.geometry)) return f; } };
function showParcel(f, pt) { const p = f.properties; setPick(f);
  open(el('h2', { textContent: p.lbl }), clean(p.owner2) && el('p', { textContent: clean(p.owner2) }), el('p', { className: 'mute', textContent: join([p.acres > 0 && (+p.acres).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' acres', clean(p.county) + ' County'], ', ') }),
    facts([['Property address', join(p.addr)], ['Mailing address', join(p.mail, ', ')], ['Parcel ID', p.pin], [`Est. value${p.year > 0 ? ' ' + p.year : ''}`, money(p.total)], ['Land', money(p.land)], ['Buildings', money(p.bldg)], ['Last sale', join([money(p.sale), day(p.saleDate)], ', ')], ['Use', p.use], ['Sec-Twp-Rng', join(p.str, '-')], ['Legal', p.legal]]),
    el('div', { className: 'btns' }, btn('Save as pin', () => editPin({ at: pt, name: p.lbl, note: join(['Parcel ' + clean(p.pin), join(p.addr)], '\n') }), 'go'), directions(pt)),
    el('p', { className: 'mute', textContent: 'From county tax records. Lines are approximate, not a survey.' })); }
const MANAGER = { FED: 'Federal', STAT: 'State', LOC: 'County or city', TRIB: 'Tribal', NGO: 'Private conservation', PVT: 'Private', DIST: 'Special district', JNT: 'Joint' }, ACCESS = { OA: 'Open', RA: 'Restricted', XA: 'Closed', UK: 'Unknown' };
// The map library can throw if a tap lands while data is being swapped in.
const rendered = (...a) => { try { return map.queryRenderedFeatures(...a); } catch { return []; } };
map.on('click', e => { const pt = [e.lngLat.lng, e.lngLat.lat], q = [[e.point.x - 12, e.point.y - 12], [e.point.x + 12, e.point.y + 12]];
  const line = rendered(q, { layers: ['trails', 'roads'] })[0];
  if (line) { const p = line.properties, info = typeof p.info === 'string' ? JSON.parse(p.info) : p.info; setPick({ type: 'Feature', geometry: line.geometry, properties: {} });
    return open(el('h2', { textContent: clean(p.name) || 'Unnamed ' + p.kind }), el('p', { className: 'mute', textContent: p.src }), facts(info), el('p', { className: 'mute', textContent: 'Check posted signs. Seasonal and temporary closures may not show here.' }), layers.parcels && parcelAt(pt) ? btn('Who owns this land?', () => showParcel(parcelAt(pt), pt)) : null); }
  const parcel = layers.parcels && map.getZoom() >= 13 && parcelAt(pt); if (parcel) return showParcel(parcel, pt);
  const dep = layers.depth && rendered(q, { layers: ['depth'] })[0]; if (dep) return open(el('h2', { textContent: dep.properties.d + ' ft' }), el('p', { textContent: clean(dep.properties.lake) + ' Lake depth contour' }), el('p', { className: 'mute', textContent: 'From DNR lake surveys. Water levels change, so don’t navigate by this alone.' }));
  const land = layers.land && rendered(e.point, { layers: ['land'] })[0]; if (land) { const p = land.properties; return open(el('h2', { textContent: clean(p.name) || 'Public or protected land' }), facts([['Managed by', MANAGER[p.mt] || p.mt], ['Agency', p.manager], ['Public access', ACCESS[p.access] || p.access]])); }
  shut(); });
let press; const stopPress = () => clearTimeout(press);
map.on('contextmenu', e => { stopPress(); editPin({ at: [e.lngLat.lng, e.lngLat.lat] }); });
map.on('touchstart', e => { stopPress(); if (e.points.length === 1) press = setTimeout(() => editPin({ at: [e.lngLat.lng, e.lngLat.lat] }), 650); });
['touchend', 'touchmove', 'touchcancel', 'movestart'].forEach(k => map.on(k, stopPress));

/* ---------- layers panel ---------- */
$('bLayers').onclick = () => { const row = (k, t, sub, color, fill) => { const i = el('input', { type: 'checkbox', checked: layers[k], onchange: () => { layers[k] = i.checked; keep('layers', layers); applyLayers(); refresh(); if (k === 'depth' && i.checked) showDepth(); } });
    const s = el('i', { className: 'key' + (fill ? ' fill' : '') }); s.style.cssText = fill ? 'background:' + color : 'border-color:' + color; return el('label', { className: 'row' }, s, el('span', {}, t, el('small', { textContent: sub })), i); };
  const bases = el('div', { className: 'btns' }); const draw = () => bases.replaceChildren(...Object.entries(CONFIG.basemaps).map(([k, b]) => { const x = btn(b.label, () => { ui.base = k; keep('ui', ui); applyLayers(); draw(); }); x.setAttribute('aria-pressed', ui.base === k); return x; })); draw();
  open(el('h2', { textContent: 'Layers' }), bases, row('parcels', 'Property lines', 'Zoom in to see them', '#d9b400'), row('owners', 'Owner names', 'Zoom in further', '#17231d'), row('trails', 'Off-road trails', 'DNR and Forest Service', LINE.trails), row('roads', 'Forest roads', 'State and national forest', '#c9a227'), row('land', 'Public land', 'Green federal, blue state, purple local', '#4d9f45', true), row('depth', 'Lake depth', 'Little Wolf and Cass Lake, in feet', '#3b9cf0')); };

/* ---------- GPS ---------- */
let watch, fix, mode = 'off', meEl, me, wake;
function setMode(m) { mode = m; $('bGps').dataset.m = m; if (m !== 'off') awake(); }
async function awake() { try { if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (mode !== 'off' || rec)) awake(); if (document.hidden && rec) { rec.gap = true; saveTrack(); } });
function startGps() { if (watch != null) return true; if (!navigator.geolocation || !isSecureContext) { say('Location needs the app’s https:// address to work.', 8000); return false; }
  // A quick rough position first, because satellites can take a while (or never answer indoors). Not used while recording.
  navigator.geolocation.getCurrentPosition(p => { if (!fix && !rec) onFix(p); }, () => {}, { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 });
  watch = navigator.geolocation.watchPosition(onFix, gpsError, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }); return true; }
function gpsError(e) { if (e.code === 1) { say('Location is blocked. Allow it for this app in your browser’s site settings, and check that location is on for this device.', 15000, true); navigator.geolocation.clearWatch(watch); watch = null; setMode('off'); }
  else if (fix) say('Lost GPS. Looking for it again…');
  else if (e.code === 2) say('This device isn’t giving a location. Check that location is turned on in its settings.', 15000, true);
  else say('Still looking for GPS. It works best outdoors with a clear view of the sky.', 15000, true); }
// Once location has been allowed, show the dot as soon as the app opens. Before that, point to the button.
navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (watch != null || rec) return; if (p.state === 'granted') { if (startGps()) { mode = 'on'; $('bGps').dataset.m = mode; } } else if (p.state === 'prompt') say('Tap the round target button to show where you are.', 10000, true); }).catch(() => {});
function onFix(p) { const c = p.coords, at = [c.longitude, c.latitude]; const first = !fix; if (first && held) { held = 0; say(''); } fix = { at, acc: c.accuracy, mph: c.speed == null ? null : c.speed * 2.23694, t: p.timestamp };
  if (!me) { meEl = el('div', { className: 'me' }); me = new maplibregl.Marker({ element: meEl, rotationAlignment: 'map' }).setLngLat(at).addTo(map); } me.setLngLat(at);
  if (c.heading != null && !isNaN(c.heading) && c.speed > 0.7) { meEl.classList.add('h'); me.setRotation(c.heading); } else meEl.classList.remove('h');
  const r = c.accuracy / 111320, ring = [...Array(41)].map((_, i) => [at[0] + r * Math.cos(i * Math.PI / 20) / Math.cos(at[1] * Math.PI / 180), at[1] + r * Math.sin(i * Math.PI / 20)]); map.getSource('acc')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } });
  $('speed').hidden = fix.mph == null; if (fix.mph != null) $('speed').firstChild.textContent = Math.round(fix.mph);
  if (mode === 'follow') map.easeTo({ center: at, zoom: first ? Math.max(map.getZoom(), 15) : map.getZoom(), duration: 700 }, { auto: true });
  whereAmI(); addPoint(); }
$('bGps').onclick = () => { held = 0; if (!startGps()) return; setMode('follow'); if (fix) map.easeTo({ center: fix.at, zoom: Math.max(map.getZoom(), 15) }); else say('Looking for GPS…'); };
map.on('dragstart', () => { if (mode === 'follow') setMode('on'); });
// Looks up the parcel under the GPS dot itself, so panning the map elsewhere doesn't change it.
let hereF, hereBusy, hereAgain;
async function whereAmI() { if (!fix) return; if (hereBusy) { hereAgain = true; return; } hereBusy = true;
  try { const at = fix.at, c = [14, tx2(at[0], 14), ty2(at[1], 14)]; let miss = false; hereF = null;
    for (const s of CONFIG.parcels) { if (hereF || !hits(s.bbox, [...at, ...at])) continue; const f = await cell(s, c).catch(() => null); if (!f) { miss = true; continue; } hereF = f.find(x => { finish('parcels', x); const b = x.box; return at[0] >= b[0] && at[0] <= b[2] && at[1] >= b[1] && at[1] <= b[3] && inside(at, x.geometry); }); }
    const p = hereF?.properties; $('here').hidden = false;
    $('hereName').textContent = p ? p.lbl : miss ? 'Property data not loaded' : 'No parcel here';
    $('hereSub').textContent = p ? join([p.acres > 0 && (+p.acres).toFixed(1) + ' acres', fix.acc > 15 && `GPS within ${Math.round(fix.acc * 3.281)} ft`], ', ') : miss ? 'Needs signal, or save this area ahead of time' : 'Likely a road or water';
  } finally { hereBusy = false; if (hereAgain) { hereAgain = false; whereAmI(); } } }
$('here').onclick = () => hereF && showParcel(hereF, fix.at);

/* ---------- pins ---------- */
const marks = new Map(), newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
function drawPin(p) { marks.get(p.id)?.remove(); const e = el('button', { className: 'pin', ariaLabel: p.name, style: 'border:0;background:none;padding:0' }); e.innerHTML = '<svg viewBox="0 0 24 30"><path d="M12 29S22 18 22 11A10 10 0 0 0 2 11c0 7 10 18 10 18z"/><circle cx="12" cy="11" r="3.5" fill="#fff"/></svg>';
  e.onclick = ev => { ev.stopPropagation(); showPin(p); }; marks.set(p.id, new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat(p.at).addTo(map)); }
async function loadPins() { (await all('pins')).forEach(drawPin); }
function showPin(p) { open(el('h2', { textContent: p.name }), el('p', { textContent: p.note || '', style: 'white-space:pre-wrap' }), el('p', { className: 'mute', textContent: `${p.at[1].toFixed(5)}, ${p.at[0].toFixed(5)}` }), el('div', { className: 'btns' }, btn('Edit', () => editPin(p)), directions(p.at), btn('Delete', async () => { await del('pins', p.id); marks.get(p.id)?.remove(); marks.delete(p.id); shut(); const u = btn('Undo', async () => { await put('pins', p.id, p); drawPin(p); shut(); }, 'go'); open(el('h2', { textContent: 'Pin deleted' }), el('div', { className: 'btns' }, u)); }, 'del'))); }
function editPin(p) { const n = el('input', { type: 'text', id: 'pn', value: p.name || '', placeholder: 'Deer stand, boat landing…' }), t = el('textarea', { id: 'pt', rows: 3, value: p.note || '' });
  open(el('h2', { textContent: p.id ? 'Edit pin' : 'New pin' }), el('label', { htmlFor: 'pn', textContent: 'Name' }), n, el('label', { htmlFor: 'pt', textContent: 'Note' }), t, el('div', { className: 'btns' }, btn('Save pin', async () => { const q = { ...p, id: p.id || newId(), name: n.value.trim() || 'Pin', note: t.value.trim(), t: p.t || Date.now() }; try { await put('pins', q.id, q); drawPin(q); shut(); say('Pin saved'); } catch { say('Couldn’t save the pin. Phone storage may be full.'); } }, 'go'))); }
$('bPin').onclick = () => { const c = map.getCenter(); editPin({ at: mode === 'follow' && fix ? fix.at : [c.lng, c.lat] }); };

/* ---------- track recording ---------- */
let rec, recSave = 0;
const drawTrack = t => map.getSource('track')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: t ? t.segs.filter(s => s.length > 1).map(s => s.map(p => [p[0], p[1]])) : [] } });
const saveTrack = () => rec && put('tracks', rec.id, rec).catch(() => say('Couldn’t save the track. Phone storage may be full.'));
function recUi() { $('bTrack').classList.toggle('rec', !!rec); $('bTrack').lastChild.textContent = rec ? trackMiles(rec.segs).toFixed(1) + ' mi' : 'Record'; }
function addPoint() { if (!rec || !fix || fix.acc > 60) return; if (rec.gap || !rec.segs.length) { rec.segs.push([]); rec.gap = false; } const s = rec.segs.at(-1), l = s.at(-1); if (l && miles(l, fix.at) < 0.003) return;
  s.push([...fix.at, fix.t]); drawTrack(rec); recUi(); if (Date.now() - recSave > 10000) { recSave = Date.now(); saveTrack(); } }
async function resumeTrack() { const open_ = (await all('tracks')).find(t => t.live); if (!open_) return; rec = open_; rec.gap = true; drawTrack(rec); recUi(); if (startGps()) setMode('follow'); say('Still recording your track'); }
$('bTrack').onclick = async () => { held = 0; if (!rec) { if (!startGps()) return; rec = { id: newId(), t: Date.now(), name: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), segs: [], live: true }; setMode('follow'); await saveTrack(); recUi(); drawTrack(rec); say('Recording. Keep the app open on screen.', 7000); return; }
  const t = rec; t.live = false; delete t.gap; await saveTrack(); rec = null; recUi(); showTrack(t); };
function showTrack(t) { drawTrack(t); const pts = t.segs.flat(); if (pts.length > 1) map.fitBounds(boxOf({ coordinates: pts.map(p => [p[0], p[1]]) }), { padding: 70, maxZoom: 16 });
  open(el('h2', { textContent: t.name }), el('p', { textContent: trackMiles(t.segs).toFixed(2) + ' miles' + (pts.length > 1 ? ' in ' + Math.max(1, Math.round((pts.at(-1)[2] - pts[0][2]) / 60000)) + ' min' : '') }), el('div', { className: 'btns' }, btn('Export GPX', () => saveFile(t.name.replace(/[^\w]+/g, '-') + '.gpx', gpx(t), 'application/gpx+xml')), btn('Hide', () => { drawTrack(rec); shut(); }), btn('Delete', async () => { await del('tracks', t.id); drawTrack(rec); shut(); open(el('h2', { textContent: 'Track deleted' }), el('div', { className: 'btns' }, btn('Undo', async () => { await put('tracks', t.id, t); showTrack(t); }, 'go'))); }, 'del'))); }
const xml = s => s.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const gpx = t => `<?xml version="1.0"?><gpx version="1.1" creator="Land, Lake &amp; Trail" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${xml(t.name)}</name>${t.segs.map(s => '<trkseg>' + s.map(p => `<trkpt lat="${p[1]}" lon="${p[0]}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('') + '</trkseg>').join('')}</trk></gpx>`;
function saveFile(name, data, type) { const a = el('a', { href: URL.createObjectURL(new Blob([data], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

/* ---------- offline areas, saved list, backup ---------- */
async function pool(jobs, n, fn) { let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < jobs.length) await fn(jobs[i++]); })); }
function areaJobs() { const b = map.getBounds(), box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], jobs = [], base = CONFIG.basemaps[ui.base].url;
  for (let z = 9; z <= 16; z++) cellsFor(box, z).forEach(([, x, y]) => jobs.push(() => tile(base.replace('{z}', z).replace('{x}', x).replace('{y}', y))));
  const images = jobs.length; for (const g in GROUPS) cellsFor(box, GROUPS[g].z).forEach(c => GROUPS[g].srcs.forEach(s => { if (!s.bbox || hits(s.bbox, cellBox(c))) jobs.push(() => cell(s, c).then(f => { if (!f) throw 0; if (g === 'parcels' && mem.size > 400) mem.delete(s.id + '/' + c.join('/')); })); }));
  jobs.push(loadDepth); return { jobs, images }; }
function saveArea() { const { jobs, images } = areaJobs(), big = images > 4000; let stop = false;
  const bar = el('progress', { max: jobs.length, value: 0 }), note = el('p', { className: 'mute', textContent: big ? 'That’s too much for one download. Zoom in and try again.' : `Saves the ${CONFIG.basemaps[ui.base].label.toLowerCase()} map, property lines, trails and land for what’s on screen, about ${Math.max(1, Math.round(images * 0.02))} MB of map images plus property data.` });
  const go = btn('Download this view', async () => { go.remove(); bar.hidden = false; let bad = 0; navigator.storage?.persist?.(); await awake(); await pool(jobs, 6, async j => { if (stop) return; try { await j(); } catch { bad++; } bar.value++; });
    note.textContent = stop ? 'Stopped. What downloaded is saved.' : bad ? `Saved, but ${bad} of ${jobs.length} pieces didn’t download. Run it again to fill them in.` : 'Saved. This area works with no signal.'; end.textContent = 'Done'; }, 'go'), end = btn('Cancel', () => { stop = true; shut(); });
  bar.hidden = true; if (big) go.hidden = true; open(el('h2', { textContent: 'Save for offline' }), note, bar, el('div', { className: 'btns' }, go, end)); }
$('bMore').onclick = async () => { const pins = (await all('pins')).sort((a, b) => b.t - a.t), tracks = (await all('tracks')).filter(t => !t.live).sort((a, b) => b.t - a.t), est = await navigator.storage?.estimate?.().catch(() => null);
  const row = (t, sub, fn) => el('div', { className: 'row' }, el('span', {}, t, el('small', { textContent: sub })), el('button', { className: 'mini', textContent: 'Show', onclick: fn }));
  const file = el('input', { type: 'file', accept: '.json', hidden: true, onchange: async () => { try { const d = JSON.parse(await file.files[0].text()); if (d.app !== 'northwoods') throw 0; for (const p of d.pins) { await put('pins', p.id, p); drawPin(p); } for (const t of d.tracks) await put('tracks', t.id, t); shut(); say(`Restored ${d.pins.length} pins and ${d.tracks.length} tracks`); } catch { say('That isn’t a backup file from this app.'); } } });
  open(el('h2', { textContent: 'Saved' }), el('div', { className: 'btns' }, btn('Save this view for offline', saveArea, 'go')), est && el('p', { className: 'mute', textContent: `${Math.round(est.usage / 1e6)} MB used on this phone` }),
    el('h3', { textContent: 'Pins' }), ...(pins.length ? pins.map(p => row(p.name, clean(p.note).slice(0, 60), () => { map.flyTo({ center: p.at, zoom: Math.max(15, map.getZoom()) }); setMode(watch != null ? 'on' : 'off'); showPin(p); })) : [el('p', { className: 'mute', textContent: 'Press and hold the map to drop one.' })]),
    el('h3', { textContent: 'Tracks' }), ...(tracks.length ? tracks.map(t => row(t.name, trackMiles(t.segs).toFixed(1) + ' miles', () => { setMode(watch != null ? 'on' : 'off'); showTrack(t); })) : [el('p', { className: 'mute', textContent: 'Tap Record before you head out.' })]),
    el('h3', { textContent: 'Backup' }), el('p', { className: 'mute', textContent: 'Pins and tracks live only on this phone. Export a copy now and then.' }), el('div', { className: 'btns' }, btn('Export', () => saveFile('northwoods-backup.json', JSON.stringify({ app: 'northwoods', pins, tracks }), 'application/json')), btn('Restore', () => file.click()), file)); };

if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js').catch(() => {});
