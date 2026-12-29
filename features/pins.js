'use strict';
/* Pins: drop one, move it into place, then set it. Saved as { id, name, note, at: [lon, lat], t }.
   Not wrapped in { } because other files use showPin, placePin, drawPin, startTool, stopTool and toolBar. */
const marks = new Map();
const PIN_SVG = '<svg viewBox="0 0 24 30"><path d="M12 29S22 18 22 11A10 10 0 0 0 2 11c0 7 10 18 10 18z"/><circle cx="12" cy="11" r="3.5" fill="#fff"/></svg>';

/* ---------- map tools: one thing at a time takes over map taps, with a bar at the bottom ---------- */
// window.mapTool is null, or { tap(at, pin), end() } while a tool such as placing or measuring is on.
window.mapTool = null;
function startTool(tool) { window.mapTool?.end(); shut(); window.mapTool = tool; document.body.classList.add('tooling'); }
function stopTool() { window.mapTool = null; document.body.classList.remove('tooling'); $('tool')?.remove(); }
function toolBar(title, sub, ...buttons) { let bar = $('tool'); if (!bar) { bar = el('section', { id: 'tool', className: 'tool', ariaLabel: 'Map tool' }); document.body.append(bar); }
  bar.replaceChildren(el('b', { textContent: title }), el('p', { className: 'mute', textContent: sub }), el('div', { className: 'btns' }, ...buttons.filter(Boolean))); }
App.tap(10, ({ at }) => { if (!window.mapTool) return false; window.mapTool.tap(at); return true; });
addEventListener('keydown', e => { if (e.key === 'Escape') window.mapTool?.end(); });
const feet = mi => Math.round(mi * 5280).toLocaleString('en-US') + ' ft';
const distance = mi => mi * 5280 < 1000 ? feet(mi) : mi.toFixed(2) + ' mi';

/* ---------- saved pins ---------- */
function drawPin(p) { marks.get(p.id)?.remove(); const e = el('button', { className: 'pin', ariaLabel: p.name, style: 'border:0;background:none;padding:0' }); e.innerHTML = PIN_SVG;
  e.onclick = ev => { ev.stopPropagation(); if (window.mapTool) window.mapTool.tap(p.at, p); else showPin(p); }; marks.set(p.id, new maplibregl.Marker({ element: e, anchor: 'bottom' }).setLngLat(p.at).addTo(map)); }
async function loadPins() { (await all('pins')).forEach(drawPin); }
async function savePin(p) { try { await put('pins', p.id, p); drawPin(p); return true; } catch { say('Couldn’t save the pin. Phone storage may be full.'); return false; } }
function showPin(p) { const head = () => [el('h2', { textContent: p.name }), p.note && el('p', { className: 'note', textContent: p.note }), el('p', { className: 'mute', textContent: join([`${p.at[1].toFixed(5)}, ${p.at[0].toFixed(5)}`, fix && distance(miles(fix.at, p.at)) + ' from you'], ' · ') })],
    buttons = () => [...App.actions('pin', p), btn('Edit', () => editPin(p)), btn('Move', () => placePin(p)), directions(p.at)];
  panel({ brief: () => [...head(), el('div', { className: 'btns' }, ...buttons())] }, ...head(), el('div', { className: 'btns' }, ...buttons(), btn('Delete', () => deletePin(p), 'del'))); }
async function deletePin(p) { await del('pins', p.id); marks.get(p.id)?.remove(); marks.delete(p.id);
  open(el('h2', { textContent: 'Pin deleted' }), el('div', { className: 'btns' }, btn('Undo', async () => { if (await savePin(p)) shut(); }, 'go'))); }
function editPin(p, isNew) { const n = el('input', { type: 'text', id: 'pn', value: isNew && p.name === 'Pin' ? '' : p.name, placeholder: 'Deer stand, boat landing…' }), t = el('textarea', { id: 'pt', rows: 3, value: p.note || '' });
  panel({ short: false }, el('h2', { textContent: isNew ? 'Pin saved' : 'Edit pin' }), isNew && el('p', { className: 'mute', textContent: 'Add a name or note, or close this to leave it as is.' }), el('label', { htmlFor: 'pn', textContent: 'Name' }), n, el('label', { htmlFor: 'pt', textContent: 'Note' }), t,
    el('div', { className: 'btns' }, btn('Save', async () => { if (await savePin({ ...p, name: n.value.trim() || 'Pin', note: t.value.trim() })) { shut(); say('Pin saved'); } }, 'go'), isNew && btn('Delete', () => deletePin(p), 'del'))); }

/* ---------- placing: the pin stays loose until it is set ---------- */
// p is a saved pin being moved, or { at, name?, note? } for a new one.
let loose;
function placePin(p) { const e = el('div', { className: 'loose' }); e.innerHTML = PIN_SVG + '<i><svg viewBox="0 0 24 24"><path d="M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3"/></svg></i>'; e.onclick = ev => ev.stopPropagation();
  const marker = new maplibregl.Marker({ element: e, anchor: 'top', offset: [0, -48], draggable: true });
  const end = () => { marker.remove(); loose = null; holding = null; map.dragPan.enable(); if (p.id) marks.get(p.id)?.getElement().style.removeProperty('visibility'); stopTool(); };
  const set = async () => { const at = loose.at; const q = { note: '', t: Date.now(), ...p, id: p.id || newId(), name: p.name || 'Pin', at }; if (!await savePin(q)) return; end(); if (p.id) { showPin(q); say('Pin moved'); } else editPin(q, true); };
  const tell = () => { const f = layers.parcels && parcelAt(loose.at);
    toolBar(p.id ? 'Move ' + p.name : 'New pin', join([f && f.properties.lbl, fix && distance(miles(fix.at, loose.at)) + ' from you', 'Drag the handle, or tap the map'], ' · '),
      btn('Set pin here', set, 'go'), fix && btn('My location', () => { loose.move(fix.at); map.easeTo({ center: fix.at }); }), btn('Cancel', end)); };
  startTool({ tap: at => loose.move(at), end });
  if (p.id) marks.get(p.id)?.getElement().style.setProperty('visibility', 'hidden');
  loose = { at: p.at, move(at) { this.at = at; marker.setLngLat(at); tell(); } };
  marker.setLngLat(p.at).addTo(map).on('drag', () => { const l = marker.getLngLat(); loose.at = [l.lng, l.lat]; tell(); }); tell(); }

/* ---------- press and hold: drops a loose pin, and keeps hold of it until the finger lifts ---------- */
let press, touch = null, holding = null;
const LIFT = 56; // how far above the finger the pin tip rides once it is being moved, so it stays visible
const stopPress = () => clearTimeout(press), onMarker = e => e.originalEvent.target.closest?.('.maplibregl-marker');
function drop(e, finger) { stopPress(); if (window.mapTool || holding) return; placePin({ at: [e.lngLat.lng, e.lngLat.lat] }); if (finger) { holding = finger; map.dragPan.disable(); navigator.vibrate?.(15); } }
map.on('contextmenu', e => { if (!onMarker(e)) drop(e, touch); });
map.on('touchstart', e => { stopPress(); if (e.points.length !== 1 || onMarker(e)) { touch = holding = null; return; } touch = e.point; press = setTimeout(() => drop(e, touch), 650); });
map.on('touchmove', e => { stopPress(); if (!holding || !loose) return; const far = holding.dist(e.point); if (far < 6) return; const l = map.unproject([e.point.x, e.point.y - Math.min(LIFT, far)]); loose.move([l.lng, l.lat]); });
['touchend', 'touchcancel'].forEach(k => map.on(k, () => { stopPress(); touch = null; if (holding) { holding = null; map.dragPan.enable(); } }));
map.on('movestart', stopPress);

/* ---------- where pins appear in the rest of the app ---------- */
App.on('ready', loadPins);
App.tool({ id: 'bPin', label: 'Pin', title: 'Drop a pin', bar: true, order: 20, icon: '<path d="M12 22s7-7.2 7-12.500A7 7 0 0 0 5 9.500C5 14.8 12 22 12 22z"/><circle cx="12" cy="9.5" r="2.5"/>', run: () => { const c = map.getCenter(); placePin({ at: mode === 'follow' && fix ? fix.at : [c.lng, c.lat] }); } });
App.action('parcel', ({ at, feature }) => { const p = feature.properties; return btn('Save as pin', () => placePin({ at, name: p.lbl || 'Parcel ' + clean(p.pin), note: join(['Parcel ' + clean(p.pin), join(p.addr)], '\n') }), 'go'); });
const pinList = async () => (await all('pins')).sort((a, b) => b.t - a.t);
App.saved(100, async () => { const pins = await pinList(); return [el('h3', { textContent: 'Pins' }), ...(pins.length ? pins.map(p => savedRow(p.name, clean(p.note).slice(0, 60), () => { map.flyTo({ center: p.at, zoom: Math.max(15, map.getZoom()) }); setMode(watch != null ? 'on' : 'off'); showPin(p); })) : [el('p', { className: 'mute', textContent: 'Tap Pin, or press and hold the map, to drop one.' })])]; });
App.backup('pins', { get: pinList, set: async list => { for (const p of list) { await put('pins', p.id, p); drawPin(p); } } });
