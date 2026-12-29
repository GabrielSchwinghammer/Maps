'use strict';
/* Where features plug in. FEATURES.md explains each call. Loaded before app.js.
   A feature that fails is logged and skipped, so it can't take the map down with it. */
window.App = (() => {
  const BAR = 7;   // buttons on the bottom bar, besides More
  const tools = [], rows = [], taps = [], actions = [], saved = [], backups = new Map(), handlers = {};
  let started = false, grid;
  const oops = (what, e) => console.error('Feature problem in ' + what + ':', e);
  const attempt = (what, fn) => { try { const r = fn(); if (r && r.catch) r.catch(e => oops(what, e)); return r; } catch (e) { oops(what, e); } };
  const insert = (list, item) => { item.order ??= 500; list.push(item); list.sort((a, b) => a.order - b.order); };

  /* events */
  const on = (name, fn) => { (handlers[name] ||= []).push(fn); if (name === 'ready' && started) attempt('ready', fn); };
  const emit = (name, data) => (handlers[name] || []).forEach(fn => attempt(name, () => fn(data)));

  /* buttons: the first few that ask for the bar get it, and the rest go in More */
  const icon = body => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
  const more = el_('bAll', 'More', icon('<circle cx="5" cy="12" r="1.500"/><circle cx="12" cy="12" r="1.500"/><circle cx="19" cy="12" r="1.500"/>'));
  function el_(id, label, svg, title) { const b = document.createElement('button'), s = document.createElement('span'); b.id = id; b.innerHTML = svg; s.textContent = label; b.append(s); if (title) b.setAttribute('aria-label', title); return b; }
  const extras = () => { const bar = tools.filter(t => t.bar).slice(0, BAR); return { bar, rest: tools.filter(t => !bar.includes(t)) }; };
  function drawBar() { const { bar, rest } = extras(); $('rail').replaceChildren(...bar.map(t => t.button), ...(rest.length ? [more] : [])); if (grid?.isConnected) grid.replaceChildren(...rest.map(t => t.button)); }
  more.onclick = () => { grid = el('div', { className: 'tools' }, ...extras().rest.map(t => t.button)); setPick(); panel({ id: 'bAll', short: false }, el('h2', { textContent: 'More' }), grid); };
  function tool(t) { t.button = el_(t.id, t.label, icon(t.icon || '<circle cx="12" cy="12" r="8"/>'), t.title);
    t.button.onclick = async () => { if (grid?.contains(t.button)) shut(); nextPanel = t.id; try { await t.run(); } catch (e) { oops(t.label, e); say('Something went wrong with ' + t.label + '. Try again.'); } finally { if (nextPanel === t.id) nextPanel = null; } };
    insert(tools, t); drawBar(); return t.button; }

  /* layers */
  const ids = L => (L.layers || []).map(x => typeof x === 'string' ? x : x.id);
  const visible = L => layers[L.id] && (!L.needs || layers[L.needs]);
  function addToMap(L) { attempt(L.label, () => {
    for (const [k, s] of Object.entries(L.sources || {})) if (!map.getSource(k)) map.addSource(k, s);
    if (L.data && !map.getSource(L.id)) map.addSource(L.id, { type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
    for (const x of L.layers || []) if (typeof x !== 'string' && !map.getLayer(x.id)) { const { before = 'depth-n', ...spec } = x; map.addLayer(spec, map.getLayer(before) ? before : undefined); } }); }
  const applyLayers = () => rows.forEach(L => ids(L).forEach(id => { if (map.getLayer(id)) map.setLayoutProperty(id, 'visibility', visible(L) ? 'visible' : 'none'); }));
  const showLayers = () => rows.forEach(L => { if (layers[L.id] && L.show) attempt(L.label, L.show); });
  function layer(L) { layers[L.id] ??= L.on !== false; if (L.data) GROUPS[L.id] = L.data; insert(rows, L);
    if (started) { addToMap(L); applyLayers(); if (layers[L.id]) { if (L.show) attempt(L.label, L.show); if (L.data) refresh(); } } }
  const layerRows = () => rows.map(L => { const key = el('i', { className: 'key' + (L.fill ? ' fill' : '') }); key.style.cssText = (L.fill ? 'background:' : 'border-color:') + (L.color || '#17231d');
    const box = el('input', { type: 'checkbox', checked: layers[L.id], onchange: () => { layers[L.id] = box.checked; keep('layers', layers); applyLayers(); refresh(); emit('layers'); if (box.checked && L.show) attempt(L.label, L.show); } });
    return el('label', { className: 'row' }, key, el('span', {}, L.label, L.sub ? el('small', { textContent: L.sub }) : null), box); });

  /* taps, buttons on details sheets, sections in Saved, backup */
  const tap = (order, fn) => insert(taps, { order, fn });
  const tapped = t => { nextPanel = 'tap'; const used = taps.some(x => { try { return x.fn(t) === true; } catch (e) { oops('a map tap', e); return false; } }); nextPanel = null; return used; };
  const action = (kind, fn) => actions.push({ kind, fn });
  const forItem = (kind, item) => actions.filter(a => a.kind === kind).map(a => attempt(kind + ' button', () => a.fn(item))).filter(Boolean);
  const section = (order, fn) => insert(saved, { order, fn });
  const savedSections = async () => (await Promise.all(saved.map(async s => { try { return await s.fn(); } catch (e) { oops('Saved', e); return []; } }))).flat().filter(Boolean);
  const backup = (key, io) => backups.set(key, io);
  // A backup with something missing is worse than none, so a failure here stops the export.
  const collect = async () => { const out = {}; for (const [k, io] of backups) out[k] = await io.get(); return out; };
  const restore = async d => { const done = []; for (const [k, io] of backups) if (d[k] != null) { await io.set(d[k]); done.push(Array.isArray(d[k]) ? d[k].length + ' ' + k : k); } if (!done.length) throw new Error('Nothing to restore'); return done; };

  function start() { if (started) return; started = true; rows.forEach(addToMap); showLayers(); emit('ready'); }
  return { tool, layer, on, tap, action, saved: section, backup, isRecording: () => false,
    // used by app.js
    emit, start, applyLayers, showLayers, layerRows, tapped, actions: forItem, savedSections, collect, restore };
})();
