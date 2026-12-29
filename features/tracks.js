'use strict';
/* Recording, showing and exporting tracks. Not wrapped in { } so other files can use rec, showTrack and gpx. */
let rec, recSave = 0;
const drawTrack = t => map.getSource('track')?.setData({ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: t ? t.segs.filter(s => s.length > 1).map(s => s.map(p => [p[0], p[1]])) : [] } });
const saveTrack = () => rec && put('tracks', rec.id, rec).catch(() => say('Couldn’t save the track. Phone storage may be full.'));
function recUi() { $('bTrack').classList.toggle('rec', !!rec); $('bTrack').lastChild.textContent = rec ? trackMiles(rec.segs).toFixed(1) + ' mi' : 'Record'; }
function addPoint() { if (!rec || !fix || fix.acc > 60) return; if (rec.gap || !rec.segs.length) { rec.segs.push([]); rec.gap = false; } const s = rec.segs.at(-1), l = s.at(-1); if (l && miles(l, fix.at) < 0.003) return;
  s.push([...fix.at, fix.t]); drawTrack(rec); recUi(); if (Date.now() - recSave > 10000) { recSave = Date.now(); saveTrack(); } }
async function resumeTrack() { const open_ = (await all('tracks')).find(t => t.live); if (!open_) return; rec = open_; rec.gap = true; drawTrack(rec); recUi(); if (startGps()) setMode('follow'); say('Still recording your track'); }
async function toggleTrack() { held = 0; if (!rec) { if (!startGps()) return; rec = { id: newId(), t: Date.now(), name: new Date().toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }), segs: [], live: true }; setMode('follow'); await saveTrack(); recUi(); drawTrack(rec); say('Recording. Keep the app open on screen.', 7000); return; }
  const t = rec; t.live = false; delete t.gap; await saveTrack(); rec = null; recUi(); showTrack(t); }
function showTrack(t) { drawTrack(t); const pts = t.segs.flat(); if (pts.length > 1) map.fitBounds(boxOf({ coordinates: pts.map(p => [p[0], p[1]]) }), { padding: 70, maxZoom: 16 });
  open(el('h2', { textContent: t.name }), el('p', { textContent: trackMiles(t.segs).toFixed(2) + ' miles' + (pts.length > 1 ? ' in ' + Math.max(1, Math.round((pts.at(-1)[2] - pts[0][2]) / 60000)) + ' min' : '') }), el('div', { className: 'btns' }, btn('Export GPX', () => saveFile(t.name.replace(/[^\w]+/g, '-') + '.gpx', gpx(t), 'application/gpx+xml')), ...App.actions('track', t), btn('Hide', () => { drawTrack(rec); shut(); }), btn('Delete', async () => { await del('tracks', t.id); drawTrack(rec); shut(); open(el('h2', { textContent: 'Track deleted' }), el('div', { className: 'btns' }, btn('Undo', async () => { await put('tracks', t.id, t); showTrack(t); }, 'go'))); }, 'del'))); }
const xml = s => s.replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
const gpx = t => `<?xml version="1.0"?><gpx version="1.1" creator="Land, Lake &amp; Trail" xmlns="http://www.topografix.com/GPX/1/1"><trk><name>${xml(t.name)}</name>${t.segs.map(s => '<trkseg>' + s.map(p => `<trkpt lat="${p[1]}" lon="${p[0]}"><time>${new Date(p[2]).toISOString()}</time></trkpt>`).join('') + '</trkseg>').join('')}</trk></gpx>`;

App.isRecording = () => !!rec;
App.tool({ id: 'bTrack', label: 'Record', title: 'Record track', bar: true, order: 30, icon: '<circle cx="12" cy="12" r="8"/><circle class="dot" cx="12" cy="12" r="4"/>', run: toggleTrack });
App.on('ready', resumeTrack);
App.on('fix', addPoint);
App.on('hide', () => { if (rec) { rec.gap = true; saveTrack(); } });
const trackList = async () => (await all('tracks')).filter(t => !t.live).sort((a, b) => b.t - a.t);
App.saved(200, async () => { const tracks = await trackList(); return [el('h3', { textContent: 'Tracks' }), ...(tracks.length ? tracks.map(t => savedRow(t.name, trackMiles(t.segs).toFixed(1) + ' miles', () => { setMode(watch != null ? 'on' : 'off'); showTrack(t); })) : [el('p', { className: 'mute', textContent: 'Tap Record before you head out.' })])]; });
App.backup('tracks', { get: trackList, set: async list => { for (const t of list) await put('tracks', t.id, t); } });
