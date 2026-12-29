'use strict';
/* Trail finder: one list of every DNR and Forest Service trail in the state, with search, filters and
   distance, plus dots and names on the map when it's zoomed out. The list is made from a light copy of
   the trail lines, kept on the phone ('kv' store) so it opens with no signal. Full detail loads per trail. */
{
  const AREA = [-97.3, 43.4, -89.3, 49.5], KEY = 'finder-', SIMPLE = 0.0004, GAP_MI = 5, JOIN_FT = 60, PAGE = 40;
  // Only the columns config.js uses for these sources, plus the two shown here. Keeps the download small.
  const COLS = { ohv: 'objectid,trail_name,segment_name,atv_class_1,atv_class_2,off_highway_motorcycle,off_road_vehicle,surface_type,trail_width,miles,web_site',
    fstrail: 'objectid,name,id,seasonal,atv,atv_datesopen,motorcycle,motorcycle_datesopen' };
  const FROM = { ohv: 'DNR trails', fstrail: 'Forest Service trails' };
  const USES = { ATV: ['Class 1 ATV', 'ATV'], 'Class 2 ATV': ['Class 2 ATV'], Motorcycle: ['Motorcycle'], 'Off-road vehicle': ['Off-road vehicle'] };
  const yes = v => /^(y|yes|open|true|1)\b/i.test(clean(v));
  const tidy = s => { s = clean(s); return s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()) : s; };
  const linesOf = g => g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];

  /* ---------- the list ---------- */
  let trails = null, byId = new Map(), missing = [], loading = null;
  async function part(s) { const k = KEY + s.id, old = await get('kv', k).catch(() => null);
    if (old && (!navigator.onLine || Date.now() - old.t < CONFIG.refreshDays * DAY)) return old.list;
    try { const raw = await download({ ...s, fields: COLS[s.id] || s.fields, simplify: SIMPLE }, AREA);
      const list = raw.filter(f => f.geometry).map(f => { const p = s.map(f.properties), info = Object.fromEntries(p.info), segs = linesOf(f.geometry).filter(l => l.length > 1).map(l => l.map(c => [+c[0].toFixed(5), +c[1].toFixed(5)]));
        return { id: p.id, s: s.id, src: p.src, name: tidy(p.name), segs, mi: +f.properties.miles || trackMiles(segs), uses: Object.keys(USES).filter(u => USES[u].some(n => yes(info[n]))), web: clean(f.properties.web_site) }; }).filter(x => x.segs.length);
      await put('kv', k, { t: Date.now(), list }).catch(() => {}); return list;
    } catch (e) { if (old) return old.list; throw e; } }

  // One trail is many pieces with the same name. Pieces far apart that share a name are different trails.
  const near = (a, b) => { const y = GAP_MI / 69, x = GAP_MI / 46; return a[0] - x < b[2] && a[2] + x > b[0] && a[1] - y < b[3] && a[3] + y > b[1]; };
  const joinBox = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  function group(parts) { const names = new Map();
    for (const p of parts) { if (!p.name) continue; const k = p.s + '|' + p.name.toLowerCase(); let g = { name: p.name, s: p.s, src: p.src, parts: [p], box: boxOf({ coordinates: p.segs }) };
      const rest = []; for (const o of names.get(k) || []) if (near(o.box, g.box)) g = { ...o, parts: o.parts.concat(g.parts), box: joinBox(o.box, g.box) }; else rest.push(o); names.set(k, [...rest, g]); }
    return [...names.values()].flat().map(g => { const n = g.parts.length, segs = g.parts.flatMap(p => p.segs), long = segs.reduce((a, b) => b.length > a.length ? b : a);
      return { name: g.name, s: g.s, src: g.src, box: g.box, segs, ids: new Set(g.parts.map(p => p.id)), key: g.parts[0].id, mi: g.parts.reduce((t, p) => t + p.mi, 0), dot: long[long.length >> 1], web: g.parts.find(p => /^https?:\/\//i.test(p.web))?.web,
        uses: Object.fromEntries(Object.keys(USES).map(u => [u, g.parts.filter(p => p.uses.includes(u)).length]).filter(([, c]) => c).map(([u, c]) => [u, c === n])) }; }); }

  function load() { if (trails && !missing.length) return Promise.resolve(trails);
    return loading ||= (async () => { missing = []; const got = await Promise.all(CONFIG.trails.map(s => part(s).catch(() => { missing.push(FROM[s.id] || s.id); return []; }))), parts = got.flat();
      trails = parts.length ? group(parts) : null; byId = new Map((trails || []).flatMap(t => [...t.ids].map(i => [i, t]))); mark(parts); return trails; })().finally(() => loading = null); }

  /* ---------- on the map ---------- */
  const fc = features => ({ type: 'FeatureCollection', features });
  const mark = parts => map.getSource('trailmarks')?.setData(fc([
    { type: 'Feature', properties: { k: 'line' }, geometry: { type: 'MultiLineString', coordinates: parts.flatMap(p => p.segs) } },
    ...(trails || []).map(t => ({ type: 'Feature', properties: { k: 'dot', key: t.key, lbl: t.name, rank: -t.mi }, geometry: { type: 'Point', coordinates: t.dot } })) ]));
  const farOut = () => map.getZoom() < 9.5 && layers.trails && layers.trailmarks;
  let triedAt = 0; const loadIfFar = () => { if (farOut() && (!trails || missing.length) && Date.now() - triedAt > 60000) { triedAt = Date.now(); load(); } };
  const isLine = ['==', ['get', 'k'], 'line'], isDot = ['==', ['get', 'k'], 'dot'], round = { 'line-cap': 'round', 'line-join': 'round' }, blank = () => ({ type: 'geojson', data: fc([]) });
  App.layer({ id: 'trailmarks', order: 31, label: 'Trail names', sub: 'Dots and names when zoomed out', color: LINE.trails, needs: 'trails', sources: { trailmarks: blank() }, show: loadIfFar, layers: [
    { id: 'trailmarks-c', type: 'line', source: 'trailmarks', maxzoom: 9.5, filter: isLine, paint: { 'line-color': '#3a1500', 'line-width': 4 }, layout: round },
    { id: 'trailmarks-l', type: 'line', source: 'trailmarks', maxzoom: 9.5, filter: isLine, paint: { 'line-color': LINE.trails, 'line-width': 2.2 }, layout: round },
    { id: 'trailmarks-d', type: 'circle', source: 'trailmarks', maxzoom: 12, filter: isDot, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 3.5, 9, 6], 'circle-color': LINE.trails, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
    { id: 'trailmarks-n', type: 'symbol', source: 'trailmarks', minzoom: 6, maxzoom: 13, filter: isDot, layout: { 'icon-image': ['concat', 'o|', ['get', 'lbl']], 'icon-anchor': 'bottom', 'icon-offset': [0, -7], 'icon-padding': 6, 'symbol-sort-key': ['get', 'rank'] } } ] });
  App.on('ready', () => { map.addSource('found', blank());
    map.addLayer({ id: 'found', type: 'line', source: 'found', paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 7, 15, 13], 'line-opacity': 0.9 }, layout: round }, map.getLayer('trails-c') ? 'trails-c' : undefined);
    // Drawn over the white band, so the chosen trail shows even if its layer is off or still loading.
    map.addLayer({ id: 'found-l', type: 'line', source: 'found', paint: { 'line-color': '#e0208a', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3, 15, 5] }, layout: round }, map.getLayer('acc') ? 'acc' : undefined);
    map.on('moveend', loadIfFar); });
  let shown = null;
  const highlight = segs => map.getSource('found')?.setData(fc(segs ? [{ type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: segs } }] : []));
  const clear = () => { shown = null; highlight(); };
  // Tapping elsewhere lets go of the chosen trail, unless it is being used for guidance.
  App.tap(5, () => { if (shown && !Guide.active()) clear(); return false; });
  App.tap(90, ({ box }) => { const hit = rendered(box, { layers: ['trailmarks-d', 'trailmarks-n'].filter(id => map.getLayer(id)) })[0], t = hit && byId.get(hit.properties.key); if (!t) return false; showTrail(t); return true; });

  /* ---------- distance and routes ---------- */
  function nearest(segs, p) { const kx = 69.05 * Math.cos(p[1] * Math.PI / 180), ky = 69.05; let best = Infinity, at = null;
    for (const s of segs) for (let i = 1; i < s.length; i++) { const a = s[i - 1], b = s[i], ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * ky, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * ky, L = dx * dx + dy * dy, t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0, d = Math.hypot(ax + t * dx, ay + t * dy);
      if (d < best) { best = d; at = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; } } return { mi: best, at }; }
  // Puts a trail's pieces in travel order. Returns null if it forks or has gaps, because then there is no single way along it.
  function inOrder(segs) { const nodes = [], node = p => { let i = nodes.findIndex(n => GuideMath.feet(n.p, p) <= JOIN_FT); if (i < 0) i = nodes.push({ p, e: [] }) - 1; return i; }, seen = new Set(), edges = [];
    for (const s of segs) { const a = node(s[0]), b = node(s.at(-1)), len = trackMiles([s]), id = [Math.min(a, b), Math.max(a, b), len.toFixed(2)].join(); if (seen.has(id) || (a === b && len * 5280 <= JOIN_FT)) continue; seen.add(id); const e = { s, a, b }; edges.push(e); nodes[a].e.push(e); nodes[b].e.push(e); }
    if (!edges.length || nodes.some(n => n.e.length > 2)) return null;
    let at = nodes.findIndex(n => n.e.length === 1); if (at < 0) at = edges[0].a; const used = new Set(), out = [];
    for (;;) { const e = nodes[at].e.find(x => !used.has(x)); if (!e) break; used.add(e); const fwd = e.a === at; out.push(fwd ? e.s : [...e.s].reverse()); at = fwd ? e.b : e.a; }
    return used.size === edges.length ? out : null; }
  const followButtons = (segs, name) => { const route = inOrder(segs); if (!route) return null; const flip = Guide.nearEnd(route);
    return [btn('Follow this trail', () => Guide.along(route, name, flip), 'go'), btn('Follow it the other way', () => Guide.along(route, name, !flip))]; };

  /* ---------- one trail ---------- */
  // Full-detail lines for the squares the trail passes through. They are kept, so the trail then works with no signal.
  async function detail(t) { const s = CONFIG.trails.find(x => x.id === t.s), cells = new Map(); t.segs.forEach(l => l.forEach(p => { const c = [GROUPS.trails.z, tx2(p[0], GROUPS.trails.z), ty2(p[1], GROUPS.trails.z)]; cells.set(c.join('/'), c); }));
    const got = new Map(); let whole = true; await pool([...cells.values()], 4, async c => { const f = await cell(s, c).catch(() => null); if (!f) { whole = false; return; } f.forEach(x => t.ids.has(x.properties.id) && got.set(x.properties.id, x)); });
    return whole && got.size === t.ids.size ? [...got.values()].flatMap(f => linesOf(f.geometry)).filter(l => l.length > 1) : null; }
  function frame(box) { setMode(watch != null ? 'on' : 'off'); const r = $('sheet').getBoundingClientRect(), side = innerWidth >= 700, h = $('map').clientHeight, top = 90;
    map.fitBounds(box, { padding: side ? { top, bottom: 50, left: r.right + 40, right: 80 } : { top, bottom: Math.min(Math.max(30, h - r.top + 30), h - top - 90), left: 40, right: 70 }, maxZoom: 15 }); }
  const away = (t, from) => { const mi = nearest(t.segs, from).mi; return mi < 0.1 ? 'right here' : mi.toFixed(mi < 10 ? 1 : 0) + ' mi'; };
  async function showTrail(t, listed) { shown = t; setPick(); highlight(t.segs); const follow = el('div', {}, el('p', { className: 'mute', textContent: 'Loading the full trail…' })), here = fix?.at;
    const spot = here ? nearest(t.segs, here).at : t.dot;
    const go = el('div', { className: 'btns' }, here && btn('Guide me to it', () => Guide.to(nearest(shownSegs, fix.at).at, t.name), 'go'), directions(spot)); let shownSegs = t.segs;
    const web = t.web && el('a', { href: t.web, target: '_blank', rel: 'noopener', textContent: 'Trail web page, with maps and closures' });
    open(listed && btn('Back to list', finder, 'mini-back'), el('h2', { textContent: t.name }), el('p', { textContent: [`About ${t.mi.toFixed(t.mi < 10 ? 1 : 0)} miles`, here && `${away(t, here)}${nearest(t.segs, here).mi < 0.1 ? '' : ' from you'}`].filter(Boolean).join(', ') }), el('p', { className: 'mute', textContent: t.src }),
      facts(Object.entries(t.uses).map(([u, every]) => [u, every ? 'Yes' : 'Some sections'])), go, follow, web && el('p', {}, web), el('p', { className: 'mute', textContent: 'Check posted signs. Seasonal and temporary closures may not show here.' }));
    frame(t.box);
    const segs = await detail(t); if (shown !== t) return; if (segs) highlight(shownSegs = segs); if (!follow.isConnected) return;
    const b = segs && followButtons(segs, t.name);
    follow.replaceChildren(b ? el('div', { className: 'btns' }, ...b) : el('p', { className: 'mute', textContent: segs ? 'This trail has forks or gaps, so there’s no single route to follow. Tap one section on the map to follow just that part.' : 'The full trail didn’t load, so it can’t be followed yet. Try again with signal.' })); }

  // From a trail tapped on the map: follow that section, or see all of the trail it belongs to.
  // The map only draws a clipped piece of a line, so the whole one comes from the loaded data.
  const wholeLine = id => { for (const [k, f] of mem) if (CONFIG.trails.some(s => k.startsWith(s.id + '/'))) { const x = f.find(y => y.properties.id === id); if (x) return linesOf(x.geometry).filter(l => l.length > 1); } return null; };
  App.action('line', i => { const p = i.feature.properties; if (p.kind !== 'trail') return null; const segs = wholeLine(p.id), route = segs && inOrder(segs); return route && btn('Follow this section', () => Guide.along(route, tidy(p.name) || 'this trail', Guide.nearEnd(route))); });
  App.action('line', i => { const p = i.feature.properties; if (p.kind !== 'trail' || !clean(p.name)) return null; return btn('See whole trail', async () => { say('Finding the whole trail…', 0); await load(); const t = byId.get(p.id); if (t) { say(''); showTrail(t); } else say('Couldn’t load the trail list. Try again with signal.'); }); });

  /* ---------- the list panel ---------- */
  const want = pref('finder', { use: '', sort: 'me' }); let words = '', count = PAGE;
  async function finder() { clear(); const body = el('div'), box = el('input', { type: 'text', id: 'fq', value: words, placeholder: 'Search by name', autocomplete: 'off', ariaLabel: 'Search trails by name', oninput: () => { words = box.value; count = PAGE; draw(); } });
    const chips = el('div', { className: 'btns chips', role: 'group', ariaLabel: 'Open to' }), sorts = { ...(fix ? { me: 'Nearest to me' } : {}), map: 'Nearest to map center', long: 'Longest', name: 'A to Z' };
    const by = () => sorts[want.sort] ? want.sort : 'map', sort = el('select', { id: 'fs', ariaLabel: 'Sort trails', onchange: () => { want.sort = sort.value; keep('finder', want); count = PAGE; draw(); } }, ...Object.entries(sorts).map(([k, v]) => el('option', { value: k, textContent: v }))); sort.value = by();
    const paint = () => chips.replaceChildren(...['', ...Object.keys(USES)].map(u => el('button', { className: 'chip', textContent: u || 'All', ariaPressed: String(want.use === u), onclick: () => { want.use = u; keep('finder', want); count = PAGE; paint(); draw(); } }))); paint();
    function draw() { if (!trails) return; const c = map.getCenter(), from = by() !== 'map' && fix ? fix.at : [c.lng, c.lat], q = words.toLowerCase().split(/\s+/).filter(Boolean);
      const list = trails.filter(t => (!want.use || want.use in t.uses) && q.every(w => t.name.toLowerCase().includes(w))).map(t => ({ t, d: nearest(t.segs, from).mi }));
      list.sort((a, b) => by() === 'long' ? b.t.mi - a.t.mi : by() === 'name' ? a.t.name.localeCompare(b.t.name, 'en', { numeric: true }) : a.d - b.d);
      const whose = from === fix?.at ? ' from you' : ' from map center';
      body.replaceChildren(...[missing.length && el('p', { className: 'mute', textContent: `Couldn’t reach ${missing.join(' or ')}, so those aren’t listed. Open this again to retry.` }),
        el('div', { className: 'found-n' }, el('span', { className: 'mute', textContent: list.length === 1 ? '1 trail' : list.length + ' trails' }), list.length > 0 && el('button', { className: 'mini', textContent: 'Show all on map', onclick: () => { if (!layers.trails || !layers.trailmarks) { layers.trails = layers.trailmarks = true; keep('layers', layers); applyLayers(); } frame(list.map(x => x.t.box).reduce(joinBox)); } })),
        ...list.slice(0, count).map(({ t, d }) => el('button', { className: 'trail-row', onclick: () => showTrail(t, true) }, el('span', {}, t.name, el('small', { textContent: [`${t.mi.toFixed(t.mi < 10 ? 1 : 0)} mi long`, ...Object.keys(t.uses)].join(', ') })), el('span', { className: 'trail-d', title: 'Distance' + whose, textContent: d < 0.1 ? 'Here' : d.toFixed(d < 10 ? 1 : 0) + ' mi' }))),
        list.length > count && btn('Show more', () => { count += PAGE; draw(); }), !list.length && el('p', { textContent: 'No trails match. Try fewer letters, or All.' }), list.length > 0 && el('p', { className: 'mute', textContent: `Distances are straight line${whose}.` })].filter(Boolean)); }
    open(el('h2', { textContent: 'Find a trail', className: 'find-h' }), box, chips, sort, body);
    if (!trails || missing.length) { if (!trails) body.replaceChildren(el('p', { textContent: 'Getting the trail list. The first time takes a little longer.' })); else draw(); await load(); if (!body.isConnected) return; if (!trails) { body.replaceChildren(el('p', { textContent: navigator.onLine ? 'Couldn’t reach the trail servers.' : 'The trail list isn’t saved on this phone yet. Open it once with signal.' }), btn('Try again', finder)); return; } }
    draw(); }
  App.tool({ id: 'bTrails', label: 'Trails', title: 'Find a trail', bar: true, order: 15, icon: '<circle cx="6" cy="19" r="2.500"/><circle cx="18" cy="5" r="2.500"/><path d="M8.500 19H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.500"/>', run: finder });
}
