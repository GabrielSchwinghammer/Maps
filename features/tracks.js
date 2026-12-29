'use strict';
/* Recording, naming, showing and exporting your own trails. Saved in the 'tracks' store.
   Optional fields: note, color, hidden. Not wrapped in { } so other files can use rec, showTrack and gpx. */
let rec, recSave = 0;
const drawTrack = t => map.getSource('track')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: t ? t.segs.filter(s => s.length > 1).map(s => s.map(p => [p[0], p[1]])) : [] } });
const saveTrack = () => rec && put('tracks', rec.id, rec).catch(() => say('Couldn’t save the track. Phone storage may be full.'));
function recUi() { $('bTrack').classList.toggle('rec', !!rec); $('bTrack').lastChild.textContent = rec ? trackMiles(rec.segs).toFixed(1) + ' mi' : 'Record'; }
function addPoint() { if (!rec || !fix || fix.acc > 60) return; if (rec.gap || !rec.segs.length) { rec.segs.push([]); rec.gap = false; } const s = rec.segs.at(-1), l = s.at(-1); if (l && miles(l, fix.at) < 0.003) return;
  s.push([...fix.at, fix.t]); drawTrack(rec); recUi(); if (Date.now() - recSave > 10000) { recSave = Date.now(); saveTrack(); } }
async function resumeTrack() { const open_ = (await all('tracks')).find(t => t.live); if (!open_) return; rec = open_; rec.gap = true; drawTrack(rec); recUi(); if (startGps()) setMode('follow'); say('Still recording your track'); }
async function toggleTrack() { held = 0; if (!rec) { if (!startGps()) return; rec = { id: newId(), t: Date.now(), name: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), segs: [], live: true }; setMode('follow'); await saveTrack(); recUi(); drawTrack(rec); say('Recording. Keep the app open on screen.', 7000); return; }
  const t = rec; t.live = false; delete t.gap; await saveTrack(); rec = null; recUi(); drawTrack();
  if (t.segs.flat().length < 2) { await del('tracks', t.id); shut(); say('Nothing was recorded, because you didn’t move.', 7000); return; }
  await drawTrails(); editTrack(t, true); }

const TRAIL_COLORS = { Pink: '#ff4fa3', Yellow: '#ffd21f', Red: '#ff3b30', Green: '#35d07f', Blue: '#4aa8ff' };
const trailLine = t => ({ type: 'Feature', properties: { id: t.id, lbl: t.name, color: t.color || TRAIL_COLORS.Pink }, geometry: { type: 'MultiLineString', coordinates: t.segs.filter(s => s.length > 1).map(s => s.map(p => [p[0], p[1]])) } });
const trackList = async () => (await all('tracks')).filter(t => !t.live).sort((a, b) => b.t - a.t);
async function drawTrails() { const list = await trackList(); map.getSource('mytrails')?.setData({ type: 'FeatureCollection', features: list.filter(t => !t.hidden).map(trailLine) }); }
const storeTrack = async t => { await put('tracks', t.id, t); await drawTrails(); };

function editTrack(t, fresh) { let color = t.color || TRAIL_COLORS.Pink;
  const n = el('input', { type: 'text', id: 'tn', value: fresh ? '' : t.name, placeholder: fresh ? t.name : 'Ridge loop, back way to camp…' }), note = el('textarea', { id: 'tt', rows: 3, value: t.note || '' });
  const dots = el('div', { className: 'btns', role: 'group', ariaLabel: 'Color' }), paint = () => dots.replaceChildren(...Object.entries(TRAIL_COLORS).map(([k, c]) => { const b = el('button', { className: 'swatch', ariaLabel: k, ariaPressed: String(c === color), onclick: () => { color = c; paint(); } }); b.style.background = c; return b; })); paint();
  panel({ short: false }, el('h2', { textContent: fresh ? 'Name this trail' : 'Edit trail' }), fresh && el('p', { className: 'mute', textContent: `${trackMiles(t.segs).toFixed(2)} miles, already kept on this phone.` }),
    el('label', { htmlFor: 'tn', textContent: 'Name' }), n, el('label', { htmlFor: 'tt', textContent: 'Note' }), note, dots,
    el('div', { className: 'btns' }, btn('Save trail', async () => { const q = { ...t, name: n.value.trim() || t.name, note: note.value.trim(), color }; try { await storeTrack(q); showTrack(q); say('Trail saved'); } catch { say('Couldn’t save the trail. Phone storage may be full.'); } }, 'go'), ...(fresh ? [btn('Delete', () => removeTrack(t), 'del')] : []))); }
async function removeTrack(t) { await del('tracks', t.id); await drawTrails(); shut(); open(el('h2', { textContent: 'Trail deleted' }), el('div', { className: 'btns' }, btn('Undo', async () => { await storeTrack(t); showTrack(t); }, 'go'))); }
function showTrack(t, stay) { const pts = t.segs.flat(), min = pts.length > 1 ? Math.round((pts.at(-1)[2] - pts[0][2]) / 60000) : 0; setPick(trailLine(t));
  if (pts.length > 1 && !stay) map.fitBounds(boxOf({ coordinates: pts.map(p => [p[0], p[1]]) }), { padding: 70, maxZoom: 16 });
  const head = () => [el('h2', { textContent: t.name }), el('p', { textContent: trackMiles(t.segs).toFixed(2) + ' miles' + (min > 0 ? ' in ' + min + ' min' : '') }), t.note && el('p', { className: 'note', textContent: t.note })];
  panel({ brief: () => [...head(), el('div', { className: 'btns' }, ...App.actions('track', t))] }, ...head(),
    el('div', { className: 'btns' }, ...App.actions('track', t)),
    el('div', { className: 'btns' }, btn('Edit', () => editTrack(t)), btn(t.hidden ? 'Show on map' : 'Hide from map', async () => { const q = { ...t, hidden: !t.hidden }; await storeTrack(q); showTrack(q, true); }), btn('Export GPX', () => saveFile(t.name.replace(/[^\w]+/g, '-') + '.gpx', gpx(t), 'application/gpx+xml')), btn('Delete', () => removeTrack(t), 'del'))); }
const xml = s => s.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const gpx = t => `<?xml version="1.0"?><gpx version="1.1" creator="Land, Lake &amp; Trail" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${xml(t.name)}</name>${t.segs.map(s => '<trkseg>' + s.map(p => `<trkpt lat="${p[1]}" lon="${p[0]}">${p[2] ? `<time>${new Date(p[2]).toISOString()}</time>` : ''}</trkpt>`).join('') + '</trkseg>').join('')}</trk></gpx>`;

App.isRecording = () => !!rec;
App.tool({ id: 'bTrack', label: 'Record', title: 'Record track', bar: true, order: 30, icon: '<circle cx="12" cy="12" r="8"/><circle class="dot" cx="12" cy="12" r="4"/>', run: toggleTrack });
App.layer({ id: 'mytrails', order: 25, label: 'My trails', sub: 'The ones you recorded', color: TRAIL_COLORS.Pink, on: true, sources: { mytrails: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } } }, layers: [
  { id: 'mytrails-c', type: 'line', source: 'mytrails', before: 'acc', paint: { 'line-color': '#2b0a1b', 'line-width': 7 }, layout: { 'line-cap': 'round', 'line-join': 'round' } },
  { id: 'mytrails-l', type: 'line', source: 'mytrails', before: 'acc', paint: { 'line-color': ['get', 'color'], 'line-width': 4 }, layout: { 'line-cap': 'round', 'line-join': 'round' } },
  { id: 'mytrails-n', type: 'symbol', source: 'mytrails', minzoom: 12, layout: { 'symbol-placement': 'line-center', 'icon-image': ['concat', 'o|', ['get', 'lbl']], 'icon-rotation-alignment': 'viewport' } }], show: drawTrails });
App.tap(50, ({ box }) => { const hit = layers.mytrails && rendered(box, { layers: ['mytrails-l'] })[0]; if (!hit) return false; get('tracks', hit.properties.id).then(t => t && showTrack(t, true)); return true; });
App.on('ready', resumeTrack);
App.on('fix', addPoint);
App.on('hide', () => { if (rec) { rec.gap = true; saveTrack(); } });
App.saved(200, async () => { const tracks = await trackList(); return [el('h3', { textContent: 'My trails' }), ...(tracks.length ? tracks.map(t => savedRow(t.name, trackMiles(t.segs).toFixed(1) + ' miles', () => { setMode(watch != null ? 'on' : 'off'); showTrack(t); })) : [el('p', { className: 'mute', textContent: 'Tap Record before you head out.' })])]; });
App.backup('tracks', { get: trackList, set: async list => { for (const t of list) await put('tracks', t.id, t); await drawTrails(); } });
