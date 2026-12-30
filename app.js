'use strict';
// On weak signal an old saved page can load this newer file once. Reload to pick up the matching page.
if (!window.App && !sessionStorage.getItem('reloaded')) { sessionStorage.setItem('reloaded', '1'); location.reload(); }
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(k => k != null)); return n; };
const DAY = 864e5;
// iPhones and iPads (which call themselves Macs) need a few things done differently, whichever browser they use.
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

/* ---------- storage: IndexedDB for data, Cache API for map images ---------- */
const openDb = () => new Promise((ok, no) => { const r = indexedDB.open('northwoods', 1);
  r.onupgradeneeded = () => ['cells', 'pins', 'tracks', 'kv'].forEach(s => r.result.createObjectStore(s));
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
let dbp = openDb();
const txOnce = async (s, mode, fn) => { const db = await dbp; return new Promise((ok, no) => { const t = db.transaction(s, mode), q = fn(t.objectStore(s)); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => no(t.error); }); };
// iPhones can drop the storage connection while the app is in the background. Open it again and retry once.
const tx = (...a) => { const used = dbp; return txOnce(...a).catch(e => { if (!['InvalidStateError', 'UnknownError'].includes(e?.name)) throw e; if (dbp === used) { used.then(d => d.close()).catch(() => {}); dbp = openDb(); } return txOnce(...a); }); };
const get = (s, k) => tx(s, 'readonly', o => o.get(k)), put = (s, k, v) => tx(s, 'readwrite', o => o.put(v, k)), del = (s, k) => tx(s, 'readwrite', o => o.delete(k)), all = s => tx(s, 'readonly', o => o.getAll());

const tileCache = 'caches' in window ? caches.open('tiles').catch(() => null) : Promise.resolve(null);
async function tile(url, signal) {
  const c = await tileCache, hit = c && await c.match(url); if (hit) return hit.arrayBuffer();
  const limit = AbortSignal.timeout(20000), r = await fetch(url, { signal: signal && AbortSignal.any ? AbortSignal.any([signal, limit]) : limit }); if (!r.ok) throw new Error('Map image ' + r.status);
  if (c) await c.put(url, r.clone()).catch(() => {}); return r.arrayBuffer();
}
maplibregl.addProtocol('saved', async (p, ac) => ({ data: await tile(p.url.replace('saved://', 'https://'), ac.signal) }));

// Close-up photos: the state server cuts any square we ask for. 512 px per square keeps them sharp on phone screens.
const CLOSE = CONFIG.closeup, CLOSE_Z = [CLOSE.fromZoom + 1, 18];
function closeUrl(z, x, y) { const R = 20037508.342789, s = 2 * R / 2 ** z, b = [x * s - R, R - (y + 1) * s, (x + 1) * s - R, R - y * s].map(n => n.toFixed(3));
  return `${CLOSE.url}?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=${CLOSE.layers}&STYLES=&CRS=EPSG:3857&BBOX=${b}&WIDTH=512&HEIGHT=512&FORMAT=image/jpeg`; }
// The photos are plain white past the state line. Squares outside Minnesota are skipped, and white is made see-through in
// squares on the line, so the normal satellite map shows there instead.
async function seeThrough(data) { try { const im = await createImageBitmap(new Blob([data])), c = el('canvas', { width: im.width, height: im.height }), g = c.getContext('2d'); g.drawImage(im, 0, 0);
  const px = g.getImageData(0, 0, c.width, c.height), d = px.data; for (let i = 0; i < d.length; i += 4) if (d[i] > 248 && d[i + 1] > 248 && d[i + 2] > 248) d[i + 3] = 0; g.putImageData(px, 0, 0);
  return await (await new Promise(ok => c.toBlob(ok, 'image/png'))).arrayBuffer(); } catch { return data; } }
const photoAt = c => COUNTIES.covers(cellBox(c)), CLEAR = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGBgAAAABQABpfZFQAAAAABJRU5ErkJggg=='), c => c.charCodeAt(0));
maplibregl.addProtocol('closeup', async (p, ac) => { const c = p.url.replace('closeup://', '').split('/').map(Number); const at = photoAt(c); if (!at) return { data: CLEAR.slice().buffer }; const data = await tile(closeUrl(...c), ac.signal); return { data: at === 'edge' ? await seeThrough(data) : data }; });

/* ---------- small helpers ---------- */
const clean = v => v == null || v === false ? '' : String(v).replace(/\s+/g, ' ').trim();
const join = (a, s = ' ') => (a || []).map(clean).filter(Boolean).join(s);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
async function saveFile(name, data, type) {
  // From an iPhone's Home Screen a plain download can open a page with no way back, so use the share sheet (Save to Files, Messages…).
  if (IOS) { const files = [new File([data], name, { type })]; if (navigator.canShare?.({ files })) try { return await navigator.share({ files }); } catch (e) { if (e.name === 'AbortError') return; } }
  const a = el('a', { href: URL.createObjectURL(new Blob([data], { type })), download: name }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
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
  depth: { srcs: CONFIG.depth, z: 12, min: 11 },
};
const mem = new Map(), pending = new Map(), failed = new Map();
const down = new Map();   // sources that just failed, so the rest of the screen goes straight to their backup
async function fetchCell(src, c, haveOld) { const box = cellBox(c), get = async s => (await download(s, box)).filter(x => x.geometry).map(x => ({ type: 'Feature', geometry: x.geometry, properties: s.map(x.properties) }));
  const spare = src.backup && { ...CONFIG.parcels.find(s => s.id === src.backup.from), where: src.backup.where };
  try { if (spare && down.get(src.id) > Date.now()) throw new Error(src.name + ' is not answering'); return { f: await get(src) }; }
  catch (e) { if (!spare || haveOld || !navigator.onLine) throw e; if (!(down.get(src.id) > Date.now())) down.set(src.id, Date.now() + 300000); return { f: await get(spare), late: true }; } }
async function cell(src, c, force) { const key = src.id + '/' + c.join('/');
  if (!force && mem.has(key)) return mem.get(key); if (pending.has(key)) return pending.get(key);
  if (!force && failed.get(key) > Date.now()) return null;
  const job = (async () => { const old = await get('cells', key).catch(() => null);
    if (old && (!navigator.onLine || (Date.now() - old.t < CONFIG.refreshDays * DAY && old.rev === src.rev))) { mem.set(key, old.f); return old.f; }
    try { const { f, late } = await fetchCell(src, c, old && old.rev === src.rev);
      // Backup data is kept, but asked for again after a day.
      mem.set(key, f); failed.delete(key); await put('cells', key, { t: Date.now() - (late ? (CONFIG.refreshDays - 1) * DAY : 0), rev: src.rev, f }).catch(() => say('Phone storage is full. New map data is not being saved.')); return f;
    } catch (e) { if (old) { mem.set(key, old.f); return old.f; } failed.set(key, Date.now() + 30000); throw e; } })().finally(() => pending.delete(key));
  pending.set(key, job); return job; }

const seen = { parcels: new Map() };
function finish(group, f) { const p = f.properties; if (group === 'parcels') { p.owner = clean(p.owner); p.lbl = p.owner || (CONFIG.counties.noNames.includes(clean(p.county)) ? '' : 'No owner listed'); f.box ||= boxOf(f.geometry); } return f; }
function boxOf(g) { let b = [180, 90, -180, -90]; (function w(a) { if (typeof a[0] === 'number') { b = [Math.min(b[0], a[0]), Math.min(b[1], a[1]), Math.max(b[2], a[0]), Math.max(b[3], a[1])]; } else a.forEach(w); })(g.coordinates); return b; }

// Hand a layer new data only after its last batch has finished drawing; swapping mid-draw breaks taps.
const queue = {};
function setData(id, data) { const q = queue[id] ||= { busy: false, next: null }; if (q.busy) { q.next = data; return; } q.busy = true;
  const s = map.getSource(id), t0 = Date.now(); s.setData(data);
  const wait = () => { if (!map.isSourceLoaded(id) && Date.now() - t0 < 4000) return setTimeout(wait, 60); q.busy = false; if (q.next) { const n = q.next; q.next = null; setData(id, n); } }; setTimeout(wait, 60); }

// Explain blank areas once each time the map moves into a county with no property lines or no names.
const noLines = at => { const c = COUNTIES.at(at); return CONFIG.counties.noLines.includes(c) ? c : ''; };
// Minneapolis and St. Paul have so many small lots that a phone struggles with a whole screen of them zoomed out.
const minFor = g => g === 'parcels' && CONFIG.counties.dense.includes(COUNTIES.at(map.getCenter().toArray())) ? CONFIG.counties.denseZoom : GROUPS[g].min;
let gapSeen; function gapNote() { if (!layers.parcels) return ''; const m = map.getCenter(), at = [m.lng, m.lat], c = COUNTIES.at(at); if (c === gapSeen) return ''; gapSeen = c;
  return noLines(at) ? `${c} County’s property lines aren’t in the state’s free data.` : CONFIG.counties.noNames.includes(c) ? `${c} County shares property lines but not owner names.` : ''; }

let turn = 0;
async function refresh() { const my = ++turn, b = map.getBounds(), box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], bad = new Set(); let waiting = 0;
  const tell = () => { if (my !== turn) return; if (waiting) say('Loading map data…', 0); else if (bad.size) say(navigator.onLine ? 'Couldn’t reach ' + [...bad].join(', ') + '. Move the map to try again.' : 'No signal. This area isn’t saved: ' + [...bad].join(', ') + '.', 8000); else if (layers.parcels && map.getZoom() < minFor('parcels')) say('Zoom in to see property lines', 2500); else say(gapNote(), 8000); };
  const labels = { ohv: 'DNR trails', fstrail: 'Forest Service trails', sfr: 'state forest roads', fsr: 'national forest roads', padus: 'public land' };
  await Promise.all(Object.entries(GROUPS).map(async ([g, G]) => { const src = map.getSource(g); if (!src || !layers[g] || map.getZoom() < minFor(g)) return;
    const got = new Map(); let last = 0;
    const paint = () => { if (my !== turn) return; last = Date.now(); if (g === 'parcels') { seen.parcels = got; } setData(g, { type: 'FeatureCollection', features: [...got.values()] }); };
    await Promise.all(cellsFor(box, G.z).flatMap(c => G.srcs.filter(s => !s.bbox || hits(s.bbox, cellBox(c))).map(async s => { waiting++; tell();
      try { const f = await cell(s, c); if (f) f.forEach(x => got.set(x.properties.id, finish(g, x))); else bad.add(s.name || labels[s.id]); } catch { bad.add(s.name || labels[s.id]); }
      waiting--; if (Date.now() - last > 400) paint(); }))); paint(); })); tell(); }

/* ---------- map ---------- */
const pref = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k) || '{}') }; } catch { return d; } }, keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const layers = pref('layers', { parcels: true, owners: true, trails: true, roads: true, land: true, depth: true }), ui = pref('ui', { base: 'imagery', center: CONFIG.home.center, zoom: CONFIG.home.zoom });
const empty = { type: 'geojson', data: { type: 'FeatureCollection', features: [] } }, src = () => structuredClone(empty);
const LINE = { trails: '#ff7a1a', roads: '#ffe08a' }, LAND = ['match', ['get', 'mt'], 'FED', '#4d9f45', 'STAT', '#3a86c8', 'LOC', '#b07cc6', '#8a8f55'];
const text = () => ({ 'icon-allow-overlap': false, 'icon-padding': 4 });
const map = new maplibregl.Map({ container: 'map', center: ui.center, zoom: ui.zoom, maxZoom: 19, attributionControl: false, dragRotate: true, style: { version: 8,
  sources: { ...Object.fromEntries(Object.entries(CONFIG.basemaps).map(([k, b]) => [k, { type: 'raster', tiles: [b.url.replace('https://', 'saved://')], tileSize: b.tileSize || 256, maxzoom: b.maxzoom || 16, attribution: b.attribution || 'USGS' }])),
    closeup: { type: 'raster', tiles: ['closeup://{z}/{x}/{y}'], tileSize: 256, minzoom: CLOSE_Z[0], maxzoom: CLOSE_Z[1], bounds: CLOSE.bbox },
    land: src(), parcels: src(), roads: src(), trails: src(), depth: src(), track: src(), acc: src(), pick: src() },
  layers: [ { id: 'bg', type: 'background', paint: { 'background-color': '#dcdcca' } },
    ...Object.keys(CONFIG.basemaps).map(k => ({ id: 'base-' + k, type: 'raster', source: k, layout: { visibility: ui.base === k ? 'visible' : 'none' } })),
    { id: 'closeup', type: 'raster', source: 'closeup', minzoom: CLOSE.fromZoom, layout: { visibility: ui.base === 'imagery' ? 'visible' : 'none' } },
    { id: 'land', type: 'fill', source: 'land', paint: { 'fill-color': LAND, 'fill-opacity': 0.28 } },
    { id: 'parcels-hit', type: 'fill', source: 'parcels', minzoom: 13, paint: { 'fill-opacity': 0 } },
    { id: 'depth', type: 'line', source: 'depth', minzoom: 11, paint: { 'line-color': ['interpolate', ['linear'], ['get', 'd'], 0, '#d9f6ff', 15, '#74d4f7', 40, '#3b9cf0', 120, '#a48bff'], 'line-width': ['interpolate', ['linear'], ['zoom'], 11, 0.6, 15, 1.8] } },
    { id: 'parcels', type: 'line', source: 'parcels', minzoom: 13, paint: { 'line-color': '#ffdf3d', 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 0.7, 17, 2.4] } },
    { id: 'pick', type: 'line', source: 'pick', paint: { 'line-color': '#fff', 'line-width': 4 } },
    { id: 'roads-c', type: 'line', source: 'roads', paint: { 'line-color': '#3b2c10', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2, 15, 7] }, layout: { 'line-cap': 'round' } },
    { id: 'roads', type: 'line', source: 'roads', paint: { 'line-color': LINE.roads, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1, 15, 4] }, layout: { 'line-cap': 'round' } },
    { id: 'trails-c', type: 'line', source: 'trails', paint: { 'line-color': '#3a1500', 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 2.6, 15, 7] }, layout: { 'line-cap': 'round' } },
    { id: 'trails', type: 'line', source: 'trails', paint: { 'line-color': LINE.trails, 'line-width': ['interpolate', ['linear'], ['zoom'], 9, 1.4, 15, 4] }, layout: { 'line-cap': 'round' } },
    { id: 'acc', type: 'fill', source: 'acc', paint: { 'fill-color': '#1467d8', 'fill-opacity': 0.15 } },
    { id: 'track', type: 'line', source: 'track', paint: { 'line-color': '#ff4fa3', 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } },
    { id: 'depth-n', type: 'symbol', source: 'depth', minzoom: 12, filter: ['>', ['get', 'd'], 0], layout: { 'symbol-placement': 'line', 'symbol-spacing': 220, 'icon-image': ['concat', 'd|', ['to-string', ['get', 'd']]], 'icon-rotation-alignment': 'viewport', ...text() } },
    { id: 'owners', type: 'symbol', source: 'parcels', minzoom: 14.5, filter: ['!=', ['get', 'lbl'], ''], layout: { 'icon-image': ['concat', 'o|', ['get', 'lbl']], ...text() } } ] } });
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

function applyLayers() { App.applyLayers(); for (const k in CONFIG.basemaps) map.setLayoutProperty('base-' + k, 'visibility', ui.base === k ? 'visible' : 'none'); map.setLayoutProperty('closeup', 'visibility', ui.base === 'imagery' ? 'visible' : 'none'); }
let moveT; map.on('moveend', () => { clearTimeout(moveT); moveT = setTimeout(refresh, 250); const c = map.getCenter(); ui.center = [c.lng, c.lat]; ui.zoom = map.getZoom(); keep('ui', ui); });
// 'style.load', not 'load': 'load' waits for every map image, which may never arrive on weak signal.
map.once('style.load', () => { App.start(); applyLayers(); refresh(); });
map.on('error', () => {});
map.once('idle', () => { const a = document.querySelector('.maplibregl-ctrl-attrib'); a?.classList.remove('maplibregl-compact-show'); a?.removeAttribute('open'); });
addEventListener('online', () => { failed.clear(); whereAmI(); refresh(); App.showLayers(); App.emit('online'); });

/* ---------- bottom sheet: short over about the bottom third, or full. On wide screens it is a side panel, always full ---------- */
const setPick = f => map.getSource('pick')?.setData({ type: 'FeatureCollection', features: f ? [f] : [] });
// sizes: the size last chosen for each button. nextPanel: the button or map tap about to open a panel.
const sizes = pref('sheet', {}), wide = matchMedia('(min-width:700px)'), calm = matchMedia('(prefers-reduced-motion:reduce)');
let sheet = null, nextPanel = null;
const isFull = () => wide.matches || sheet.size === 'full';
const shortMax = () => Math.round(Math.min(300, Math.max(210, innerHeight * 0.36 - $('rail').offsetHeight)));
function open(...kids) { panel({}, ...kids); }
// brief() returns the elements for the short size. Without it, the short size shows the top of the full panel.
function panel({ id, brief, short = true, live }, ...kids) { const s = $('sheet'), was = s.hidden ? null : sheet; id ||= nextPanel || was?.id || 'tap'; nextPanel = null;
  sheet = { id, brief, short, live, size: !short ? 'full' : was?.id === id && was.short ? was.size : sizes[id] || 'short' };
  $('sheetBody').replaceChildren(...kids.filter(Boolean)); s.hidden = false; sizeSheet(); s.scrollTop = 0;
  if (!was && !wide.matches && !calm.matches) s.animate([{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 180, easing: 'ease-out' }); }
function sizeSheet() { const s = $('sheet'), full = isFull(); let kids = [];
  if (!full && sheet.brief) try { kids = (sheet.brief() || []).filter(Boolean); } catch (e) { console.error('Short panel problem:', e); }
  $('sheetBrief').replaceChildren(...kids); s.classList.toggle('full', full); s.classList.toggle('brief', kids.length > 0); s.style.setProperty('--short', shortMax() + 'px');
  $('grip').setAttribute('aria-label', full ? 'Show less' : 'Show more'); }
// Function declarations, so features can check for window.panel and window.redrawBrief.
function redrawBrief() { if (sheet && !$('sheet').hidden && sheet.brief && !isFull()) sizeSheet(); }
// Changes the size with a slide, starting from the height it is showing now.
function resizeTo(size, chosen, from = $('sheet').offsetHeight) { const s = $('sheet'); sheet.size = size; if (chosen) { sizes[sheet.id] = size; keep('sheet', sizes); } sizeSheet(); if (size === 'short') s.scrollTop = 0;
  if (!calm.matches && !wide.matches) s.animate([{ height: from + 'px', maxHeight: 'none' }, { height: s.offsetHeight + 'px', maxHeight: 'none' }], { duration: 180, easing: 'ease-out' }); }
const canGrow = () => $('sheet').classList.contains('brief') || $('sheet').scrollHeight > $('sheet').clientHeight + 4;
// Where the map stops being visible. A full panel can still grow as its contents load, so its tallest is used.
function sheetEdge() { const s = $('sheet'), end = innerHeight - $('rail').offsetHeight; return s.hidden || wide.matches ? end : isFull() ? Math.min(s.offsetTop, end - innerHeight * 0.68) : s.offsetTop; }
function shut() { $('sheet').hidden = true; setPick(); }
$('grip').onclick = () => { if (!isFull()) { if (canGrow()) resizeTo('full', true); } else if (sheet.short && $('sheet').offsetHeight > shortMax()) resizeTo('short', true); else shut(); };
// Typing needs the room, but that doesn't count as choosing the full size.
$('sheetBody').addEventListener('focusin', e => { if (!isFull() && e.target.matches('input[type=text],textarea')) resizeTo('full'); });
$('sheet').addEventListener('wheel', e => { if (!isFull() && e.deltaY > 0 && canGrow()) resizeTo('full', true); }, { passive: true });
wide.addEventListener('change', () => { if (sheet) sizeSheet(); }); addEventListener('resize', () => $('sheet').style.setProperty('--short', shortMax() + 'px'));
map.on('moveend', () => { if (sheet?.live) redrawBrief(); });
new ResizeObserver(() => { const h = $('sheet').offsetHeight; document.body.classList.toggle('sheeted', h > 0); document.body.style.setProperty('--sheet', h + 'px'); }).observe($('sheet'));

/* Swiping. Short: up opens it fully, down closes it. Full: it scrolls as usual, and pulling down from the top (or
   the grip) makes it short, or closes it if pulled most of the way. Sideways swipes are left to the contents. */
{ const s = $('sheet'); let d = null;
  const release = () => { s.classList.remove('dragging'); s.style.height = s.style.transform = ''; };
  s.addEventListener('touchstart', e => { if (d?.on) { release(); sizeSheet(); } d = null; if (e.touches.length > 1 || wide.matches) return; const t = e.touches[0];
    d = { x: t.clientX, y: t.clientY, at: t.clientY, t: e.timeStamp, v: 0, full: isFull(), grip: e.target === $('grip') || !!e.target.closest('.close'), box: e.target.closest('textarea,select'), h: s.offsetHeight }; }, { passive: true });
  s.addEventListener('touchmove', e => { if (!d) return; const t = e.touches[0], dy = t.clientY - d.y, dx = t.clientX - d.x;
    if (!d.on) { if (Math.hypot(dx, dy) < 4) return; if (Math.abs(dx) > Math.abs(dy) || !e.cancelable || (d.full && !d.grip && (dy < 0 || s.scrollTop > 0 || d.box))) { d = null; return; }
      d.on = true; d.grow = !d.full && canGrow(); d.base = Math.min(d.h, shortMax()); s.classList.add('dragging'); }
    e.preventDefault(); if (e.timeStamp > d.t) d.v = d.v * 0.4 + (t.clientY - d.at) / (e.timeStamp - d.t) * 0.6; d.at = t.clientY; d.t = e.timeStamp; d.dy = dy;
    if (dy < 0 && d.grow && !d.max) { s.style.height = ''; s.classList.remove('brief', 'dragging'); s.classList.add('full'); d.max = s.offsetHeight; s.classList.add('dragging'); }
    const h = Math.min(d.h - dy, d.max || d.h); s.style.height = Math.max(h, d.base) + 'px'; s.style.transform = h < d.base ? `translateY(${d.base - h}px)` : ''; }, { passive: false });
  const end = e => { const g = d; d = null; if (!g?.on) return; const shown = s.offsetHeight, fast = e.timeStamp - g.t < 80 ? g.v : 0, stop = e.type === 'touchcancel'; release();
    const down = !stop && (g.dy > 50 || (fast > 0.4 && g.dy > 0)), up = !stop && (g.dy < -40 || (fast < -0.4 && g.dy < 0));
    if (!g.full) return down ? shut() : up && g.grow ? resizeTo('full', true, shown) : resizeTo('short', false, shown);
    if (down && (!sheet.short || g.h <= g.base || g.h - g.dy < g.base * 0.6)) shut(); else resizeTo(down ? 'short' : 'full', down, shown); };
  s.addEventListener('touchend', end); s.addEventListener('touchcancel', end); }
$('close').onclick = shut; addEventListener('keydown', e => e.key === 'Escape' && shut());
const btn = (t, fn, cls = '') => el('button', { className: 'b ' + cls, textContent: t, onclick: fn });
const facts = rows => { const d = el('dl'); rows.forEach(([k, v]) => { v = clean(v); if (v && v !== '0') d.append(el('dt', { textContent: k }), el('dd', { textContent: v })); }); return d; };
const directions = ([x, y]) => el('a', { className: 'b', href: IOS ? `https://maps.apple.com/?daddr=${y.toFixed(6)},${x.toFixed(6)}` : `https://www.google.com/maps/dir/?api=1&destination=${y.toFixed(6)},${x.toFixed(6)}`, target: '_blank', rel: 'noopener', textContent: 'Directions', style: 'color:inherit;text-decoration:none' });

const parcelAt = pt => { for (const f of seen.parcels.values()) { const b = f.box; if (pt[0] >= b[0] && pt[0] <= b[2] && pt[1] >= b[1] && pt[1] <= b[3] && inside(pt, f.geometry)) return f; } };
function showParcel(f, pt) { const p = f.properties; setPick(f);
  const title = () => el('h2', { textContent: p.lbl || 'Owner not shared' }), size = () => el('p', { className: 'mute', textContent: join([p.acres > 0 && (+p.acres).toLocaleString('en-US', { maximumFractionDigits: 2 }) + ' acres', clean(p.county) + ' County', p.taxpayer && 'taxpayer'], ', ') }), buttons = () => el('div', { className: 'btns' }, ...App.actions('parcel', { at: pt, feature: f }), directions(pt));
  panel({ brief: () => [title(), size(), join(p.addr) && el('p', { textContent: join(p.addr) }), buttons()] },
    title(), !p.lbl && el('p', { textContent: `${clean(p.county)} County leaves owner names out of the state’s free data.` }), p.taxpayer && el('p', { className: 'mute', textContent: 'Taxpayer. This county doesn’t list the owner here, and it’s usually the same person.' }), clean(p.owner2) && el('p', { textContent: clean(p.owner2) }), size(),
    facts([['Property address', join(p.addr)], ['Mailing address', join(p.mail, ', ')], ['Parcel ID', p.pin], [`Est. value${p.year > 0 ? ' ' + p.year : ''}`, money(p.total)], ['Land', money(p.land)], ['Buildings', money(p.bldg)], ['Last sale', join([money(p.sale), day(p.saleDate)], ', ')], ['Use', p.use], ['Sec-Twp-Rng', join(p.str, '-')], ['Legal', p.legal]]),
    buttons(),
    el('p', { className: 'mute', textContent: 'From county tax records. Lines are approximate, not a survey.' })); }
const MANAGER = { FED: 'Federal', STAT: 'State', LOC: 'County or city', TRIB: 'Tribal', NGO: 'Private conservation', PVT: 'Private', DIST: 'Special district', JNT: 'Joint' }, ACCESS = { OA: 'Open', RA: 'Restricted', XA: 'Closed', UK: 'Unknown' };
// The map library can throw if a tap lands while data is being swapped in.
const rendered = (...a) => { try { return map.queryRenderedFeatures(...a); } catch { return []; } };
// Each kind of thing on the map gets its own tap handler; the lowest number is asked first.
map.on('click', e => { const { x, y } = e.point; if (!App.tapped({ at: [e.lngLat.lng, e.lngLat.lat], point: e.point, box: [[x - 12, y - 12], [x + 12, y + 12]], event: e })) shut();
  // Keep the spot that was tapped in sight above a short panel, unless the tap already moved the map.
  else if (!$('sheet').hidden && !isFull() && !map.isMoving() && y > sheetEdge() - 40) map.panBy([0, y - sheetEdge() + 90]); });
App.tap(100, ({ at, box }) => { const line = rendered(box, { layers: ['trails', 'roads'] })[0]; if (!line) return false;
  const p = line.properties, info = typeof p.info === 'string' ? JSON.parse(p.info) : p.info, more = App.actions('line', { at, feature: line }), title = () => el('h2', { textContent: clean(p.name) || 'Unnamed ' + p.kind }); setPick({ type: 'Feature', geometry: line.geometry, properties: {} });
  panel({ brief: more.length ? () => [title(), el('p', { className: 'mute', textContent: p.src }), el('div', { className: 'btns' }, ...App.actions('line', { at, feature: line }))] : null }, title(), el('p', { className: 'mute', textContent: p.src }), facts(info), more.length && el('div', { className: 'btns' }, ...more), el('p', { className: 'mute', textContent: 'Check posted signs. Seasonal and temporary closures may not show here.' }), layers.parcels && parcelAt(at) ? btn('Who owns this land?', () => showParcel(parcelAt(at), at)) : null); return true; });
App.tap(200, ({ at }) => { const parcel = layers.parcels && map.getZoom() >= 13 && parcelAt(at); if (!parcel) return false; showParcel(parcel, at); return true; });
App.tap(300, ({ box }) => { const dep = layers.depth && rendered(box, { layers: ['depth'] })[0]; if (!dep) return false;
  open(el('h2', { textContent: dep.properties.d + ' ft' }), el('p', { textContent: clean(dep.properties.lake) + ' Lake depth contour' }), el('p', { className: 'mute', textContent: 'From DNR lake surveys. Water levels change, so don’t navigate by this alone.' })); return true; });
App.tap(400, ({ point }) => { const land = layers.land && rendered(point, { layers: ['land'] })[0]; if (!land) return false; const p = land.properties;
  open(el('h2', { textContent: clean(p.name) || 'Public or protected land' }), facts([['Managed by', MANAGER[p.mt] || p.mt], ['Agency', p.manager], ['Public access', ACCESS[p.access] || p.access]])); return true; });

App.tap(450, ({ at }) => { const c = layers.parcels && map.getZoom() >= 13 && noLines(at); if (!c) return false;
  open(el('h2', { textContent: c + ' County' }), el('p', { textContent: 'Property lines and owner names for this county aren’t in the state’s free data, so they don’t show here yet.' })); return true; });

/* ---------- layers panel ---------- */
App.layer({ id: 'parcels', order: 10, label: 'Property lines', sub: 'Zoom in to see them', color: '#d9b400', layers: ['parcels', 'parcels-hit'] });
App.layer({ id: 'owners', order: 20, label: 'Owner names', sub: 'Zoom in further', color: '#17231d', layers: ['owners'], needs: 'parcels' });
App.layer({ id: 'trails', order: 30, label: 'Off-road trails', sub: 'DNR and Forest Service', color: LINE.trails, layers: ['trails', 'trails-c'] });
App.layer({ id: 'roads', order: 40, label: 'Forest roads', sub: 'State and national forest', color: '#c9a227', layers: ['roads', 'roads-c'] });
App.layer({ id: 'land', order: 50, label: 'Public land', sub: 'Green federal, blue state, purple local', color: '#4d9f45', fill: true, layers: ['land'] });
App.layer({ id: 'depth', order: 60, label: 'Lake depth', sub: 'Lakes the DNR has mapped, in feet', color: '#3b9cf0', layers: ['depth', 'depth-n'] });
function layersPanel() { const bases = el('div', { className: 'btns' }), short = el('div', { className: 'btns' }), rows = App.layerRows();
  const draw = () => [bases, short].forEach(b => b.replaceChildren(...Object.entries(CONFIG.basemaps).map(([k, b]) => { const x = btn(b.label, () => { ui.base = k; keep('ui', ui); applyLayers(); draw(); }); x.setAttribute('aria-pressed', ui.base === k); return x; }))); draw();
  // The short size has a button for each switch in the full list, and pressing one flips that switch.
  const chip = r => { const box = r.querySelector('input'), i = el('i'), b = el('button', { className: 'chip', ariaPressed: String(box.checked), onclick: () => { box.click(); b.setAttribute('aria-pressed', box.checked); } }, i, r.querySelector('span').firstChild.textContent); i.style.background = r.querySelector('.key').style.borderColor || r.querySelector('.key').style.background; return b; };
  panel({ brief: () => [el('h2', { textContent: 'Layers' }), short, el('div', { className: 'chips2' }, ...rows.map(chip))] }, el('h2', { textContent: 'Layers' }), bases, ...rows); }
App.tool({ id: 'bLayers', label: 'Layers', bar: true, order: 10, icon: '<path d="M12 3 2 8.500l10 5.5 10-5.500zM3 13l9 5 9-5M3 17l9 5 9-5"/>', run: layersPanel });

/* ---------- GPS ---------- */
let watch, fix, mode = 'off', meEl, me, wake;
function setMode(m) { mode = m; $('bGps').dataset.m = m; if (m !== 'off') awake(); }
async function awake() { try { if (!wake || wake.released) wake = await navigator.wakeLock?.request('screen'); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden && (mode !== 'off' || App.isRecording())) awake(); if (document.hidden) App.emit('hide');
  // iPhones can stop sending positions after the app has been in the background, so ask afresh.
  else if (IOS && watch != null) { navigator.geolocation.clearWatch(watch); watchGps(); } });
const watchGps = () => { watch = navigator.geolocation.watchPosition(onFix, gpsError, { enableHighAccuracy: true, maximumAge: 1000, timeout: 20000 }); };
function startGps() { if (watch != null) return true; if (!navigator.geolocation || !isSecureContext) { say('Location needs the app’s https:// address to work.', 8000); return false; }
  // A quick rough position first, because satellites can take a while (or never answer indoors). Not used while recording.
  navigator.geolocation.getCurrentPosition(p => { if (!fix && !App.isRecording()) onFix(p); }, () => {}, { enableHighAccuracy: false, maximumAge: 60000, timeout: 15000 });
  watchGps(); return true; }
function gpsError(e) { if (e.code === 1) { say(IOS ? 'Location is blocked. In iPhone Settings, open Privacy & Security, Location Services, Safari Websites and choose While Using. Then close and reopen this app.' : 'Location is blocked. Allow it for this app in your browser’s site settings, and check that location is on for this device.', 15000, true); navigator.geolocation.clearWatch(watch); watch = null; setMode('off'); }
  else if (fix) say('Lost GPS. Looking for it again…');
  else if (e.code === 2) say('This device isn’t giving a location. Check that location is turned on in its settings.', 15000, true);
  else say('Still looking for GPS. It works best outdoors with a clear view of the sky.', 15000, true); }
// Once location has been allowed, show the dot as soon as the app opens. Before that, point to the button.
navigator.permissions?.query({ name: 'geolocation' }).then(p => { if (watch != null || App.isRecording()) return; if (p.state === 'granted' || (IOS && p.state === 'prompt' && pref('gps', {}).used)) { if (startGps()) { mode = 'on'; $('bGps').dataset.m = mode; } } else if (p.state === 'prompt') say('Tap the round target button to show where you are.', 10000, true); }).catch(() => {});
function onFix(p) { const c = p.coords, at = [c.longitude, c.latitude]; const first = !fix; if (first && held) { held = 0; say(''); } if (first && IOS) keep('gps', { used: true }); fix = { at, acc: c.accuracy, mph: c.speed == null ? null : c.speed * 2.23694, heading: c.heading == null || isNaN(c.heading) ? null : c.heading, t: p.timestamp };
  if (!me) { meEl = el('div', { className: 'me' }); me = new maplibregl.Marker({ element: meEl, rotationAlignment: 'map' }).setLngLat(at).addTo(map); } me.setLngLat(at);
  if (c.heading != null && !isNaN(c.heading) && c.speed > 0.7) { meEl.classList.add('h'); me.setRotation(c.heading); } else meEl.classList.remove('h');
  const r = c.accuracy / 111320, ring = [...Array(41)].map((_, i) => [at[0] + r * Math.cos(i * Math.PI / 20) / Math.cos(at[1] * Math.PI / 180), at[1] + r * Math.sin(i * Math.PI / 20)]); map.getSource('acc')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [ring] } });
  $('speed').hidden = fix.mph == null; if (fix.mph != null) $('speed').firstChild.textContent = Math.round(fix.mph);
  if (mode === 'follow') map.easeTo({ center: at, zoom: first ? Math.max(map.getZoom(), 15) : map.getZoom(), duration: 700 }, { auto: true });
  whereAmI(); App.emit('fix', fix); }
$('bGps').onclick = () => { held = 0; if (!startGps()) return; setMode('follow'); if (fix) map.easeTo({ center: fix.at, zoom: Math.max(map.getZoom(), 15) }); else say('Looking for GPS…'); };
map.on('dragstart', () => { if (mode === 'follow') setMode('on'); });
// Looks up the parcel under the GPS dot itself, so panning the map elsewhere doesn't change it.
let hereF, hereBusy, hereAgain;
async function whereAmI() { if (!fix) return; if (hereBusy) { hereAgain = true; return; } hereBusy = true;
  try { const at = fix.at, c = [14, tx2(at[0], 14), ty2(at[1], 14)]; let miss = false; hereF = null;
    for (const s of CONFIG.parcels) { if (hereF || !hits(s.bbox, [...at, ...at])) continue; const f = await cell(s, c).catch(() => null); if (!f) { miss = true; continue; } hereF = f.find(x => { finish('parcels', x); const b = x.box; return at[0] >= b[0] && at[0] <= b[2] && at[1] >= b[1] && at[1] <= b[3] && inside(at, x.geometry); }); }
    const p = hereF?.properties, gap = noLines(at); $('here').hidden = false;
    $('hereName').textContent = p ? p.lbl || 'Owner not shared' : gap ? gap + ' County' : miss ? 'Property data not loaded' : 'No parcel here';
    $('hereSub').textContent = p ? join([p.acres > 0 && (+p.acres).toFixed(1) + ' acres', fix.acc > 15 && `GPS within ${Math.round(fix.acc * 3.281)} ft`], ', ') : gap ? 'No free property lines here' : miss ? 'Needs signal, or save this area ahead of time' : 'Likely a road or water';
  } finally { hereBusy = false; if (hereAgain) { hereAgain = false; whereAmI(); } } }
$('here').onclick = () => hereF && showParcel(hereF, fix.at);

/* ---------- offline areas, saved list, backup ---------- */
async function pool(jobs, n, fn) { let i = 0; await Promise.all([...Array(n)].map(async () => { while (i < jobs.length) await fn(jobs[i++]); })); }
function areaJobs() { const b = map.getBounds(), box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()], jobs = [], base = CONFIG.basemaps[ui.base].url;
  for (let z = 9; z <= 16; z++) cellsFor(box, z).forEach(([, x, y]) => jobs.push(() => tile(base.replace('{z}', z).replace('{x}', x).replace('{y}', y))));
  // Close-up squares are added a zoom level at a time while the download stays a reasonable size.
  const images = jobs.length; let close = 0, closeTo = 0;
  if (ui.base === 'imagery' && hits(box, CLOSE.bbox)) for (let z = CLOSE_Z[0]; z <= CLOSE_Z[1]; z++) { const c = cellsFor(box, z).filter(photoAt); if (close + c.length > 1500) break;
    c.forEach(([, x, y]) => jobs.push(() => tile(closeUrl(z, x, y)))); close += c.length; closeTo = z; }
  for (const g in GROUPS) cellsFor(box, GROUPS[g].z).forEach(c => GROUPS[g].srcs.forEach(s => { if (!s.bbox || hits(s.bbox, cellBox(c))) jobs.push(() => cell(s, c).then(f => { if (!f) throw 0; if (g === 'parcels' && mem.size > 400) mem.delete(s.id + '/' + c.join('/')); })); }));
  return { jobs, images, close, full: closeTo === CLOSE_Z[1] }; }
function saveArea() { const { jobs, images, close, full } = areaJobs(), big = images > 4000; let stop = false;
  const bar = el('progress', { max: jobs.length, value: 0 }), note = el('p', { className: 'mute', textContent: big ? 'That’s too much for one download. Zoom in and try again.' : `Saves the ${CONFIG.basemaps[ui.base].label.toLowerCase()} map, property lines, trails and land for what’s on screen, about ${Math.max(1, Math.round(images * 0.02 + close * 0.04))} MB of map images plus property data.${ui.base !== 'imagery' ? '' : full ? ' Includes the sharpest close-up photos.' : ' To include the sharpest close-up photos, zoom in and save a smaller area.'}` });
  const go = btn('Download this view', async () => { go.remove(); bar.hidden = false; let bad = 0; navigator.storage?.persist?.(); await awake(); await pool(jobs, 6, async j => { if (stop) return; try { await j(); } catch { bad++; } bar.value++; });
    note.textContent = stop ? 'Stopped. What downloaded is saved.' : bad ? `Saved, but ${bad} of ${jobs.length} pieces didn’t download. Run it again to fill them in.` : 'Saved. This area works with no signal.'; end.textContent = 'Done'; }, 'go'), end = btn('Cancel', () => { stop = true; shut(); });
  bar.hidden = true; if (big) go.hidden = true; panel({ short: false }, el('h2', { textContent: 'Save for offline' }), note, bar, el('div', { className: 'btns' }, go, end)); }
async function savedPanel() { const est = await navigator.storage?.estimate?.().catch(() => null), sections = await App.savedSections();
  open(el('h2', { textContent: 'Saved' }), el('div', { className: 'btns' }, btn('Save this view for offline', saveArea, 'go')), est && el('p', { className: 'mute', textContent: `${Math.round(est.usage / 1e6)} MB used on this phone` }), ...sections); }
App.tool({ id: 'bMore', label: 'Saved', title: 'Saved places and offline maps', bar: true, order: 40, icon: '<path d="M12 3v12m-5-5 5 5 5-5M4 20h16"/>', run: savedPanel });
const savedRow = (t, sub, fn) => el('div', { className: 'row' }, el('span', {}, t, el('small', { textContent: sub })), el('button', { className: 'mini', textContent: 'Show', onclick: fn }));
App.saved(900, () => { const file = el('input', { type: 'file', accept: '.json', hidden: true, onchange: async () => { try { const d = JSON.parse(await file.files[0].text()); if (d.app !== 'northwoods') throw 0; const done = await App.restore(d); shut(); say('Restored ' + done.join(' and ')); } catch { say('That isn’t a backup file from this app.'); } } });
  return [el('h3', { textContent: 'Backup' }), el('p', { className: 'mute', textContent: 'Pins and tracks live only on this phone. Export a copy now and then.' }), el('div', { className: 'btns' }, btn('Export', async () => { try { saveFile('northwoods-backup.json', JSON.stringify({ app: 'northwoods', ...await App.collect() }), 'application/json'); } catch { say('Couldn’t read everything for the backup, so no file was made.'); } }), btn('Restore', () => file.click()), file)]; });

if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
