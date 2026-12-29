'use strict';
/* Dropping, editing and listing pins. Not wrapped in { } because other files use showPin, editPin and drawPin. */
const marks = new Map();
function drawPin(p) { marks.get(p.id)?.remove(); const e = el('button', { className: 'pin', ariaLabel: p.name, style: 'border:0;background:none;padding:0' }); e.innerHTML = '<svg viewBox="0 0 24 30"><path d="M12 29S22 18 22 11A10 10 0 0 0 2 11c0 7 10 18 10 18z"/><circle cx="12" cy="11" r="3.5" fill="#fff"/></svg>';
  e.onclick = ev => { ev.stopPropagation(); showPin(p); }; marks.set(p.id, new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat(p.at).addTo(map)); }
async function loadPins() { (await all('pins')).forEach(drawPin); }
function showPin(p) { open(el('h2', { textContent: p.name }), el('p', { textContent: p.note || '', style: 'white-space:pre-wrap' }), el('p', { className: 'mute', textContent: `${p.at[1].toFixed(5)}, ${p.at[0].toFixed(5)}` }), el('div', { className: 'btns' }, btn('Edit', () => editPin(p)), directions(p.at), ...App.actions('pin', p), btn('Delete', async () => { await del('pins', p.id); marks.get(p.id)?.remove(); marks.delete(p.id); shut(); const u = btn('Undo', async () => { await put('pins', p.id, p); drawPin(p); shut(); }, 'go'); open(el('h2', { textContent: 'Pin deleted' }), el('div', { className: 'btns' }, u)); }, 'del'))); }
function editPin(p) { const n = el('input', { type: 'text', id: 'pn', value: p.name || '', placeholder: 'Deer stand, boat landing…' }), t = el('textarea', { id: 'pt', rows: 3, value: p.note || '' });
  open(el('h2', { textContent: p.id ? 'Edit pin' : 'New pin' }), el('label', { htmlFor: 'pn', textContent: 'Name' }), n, el('label', { htmlFor: 'pt', textContent: 'Note' }), t, el('div', { className: 'btns' }, btn('Save pin', async () => { const q = { ...p, id: p.id || newId(), name: n.value.trim() || 'Pin', note: t.value.trim(), t: p.t || Date.now() }; try { await put('pins', q.id, q); drawPin(q); shut(); say('Pin saved'); } catch { say('Couldn’t save the pin. Phone storage may be full.'); } }, 'go'))); }
let press; const stopPress = () => clearTimeout(press);
map.on('contextmenu', e => { stopPress(); editPin({ at: [e.lngLat.lng, e.lngLat.lat] }); });
map.on('touchstart', e => { stopPress(); if (e.points.length === 1) press = setTimeout(() => editPin({ at: [e.lngLat.lng, e.lngLat.lat] }), 650); });
['touchend', 'touchmove', 'touchcancel', 'movestart'].forEach(k => map.on(k, stopPress));

App.on('ready', loadPins);
App.tool({ id: 'bPin', label: 'Pin', title: 'Drop a pin', bar: true, order: 20, icon: '<path d="M12 22s7-7.2 7-12.500A7 7 0 0 0 5 9.500C5 14.8 12 22 12 22z"/><circle cx="12" cy="9.5" r="2.5"/>', run: () => { const c = map.getCenter(); editPin({ at: mode === 'follow' && fix ? fix.at : [c.lng, c.lat] }); } });
App.action('parcel', ({ at, feature }) => { const p = feature.properties; return btn('Save as pin', () => editPin({ at, name: p.lbl, note: join(['Parcel ' + clean(p.pin), join(p.addr)], '\n') }), 'go'); });
const pinList = async () => (await all('pins')).sort((a, b) => b.t - a.t);
App.saved(100, async () => { const pins = await pinList(); return [el('h3', { textContent: 'Pins' }), ...(pins.length ? pins.map(p => savedRow(p.name, clean(p.note).slice(0, 60), () => { map.flyTo({ center: p.at, zoom: Math.max(15, map.getZoom()) }); setMode(watch != null ? 'on' : 'off'); showPin(p); })) : [el('p', { className: 'mute', textContent: 'Press and hold the map to drop one.' })])]; });
App.backup('pins', { get: pinList, set: async list => { for (const p of list) { await put('pins', p.id, p); drawPin(p); } } });
