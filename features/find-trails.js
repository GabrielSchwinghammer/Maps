'use strict';
/* Trail finder: one list of every DNR and Forest Service trail in the state, with search, filters and
   distance, plus dots and names on the map when it's zoomed out. The list is made from a light copy of
   the trail lines, kept on the phone ('kv' store) so it opens with no signal. Full detail loads per trail. */
{
  // Minnesota. The Forest Service covers the whole country, so its box stops short of Michigan.
  const AREA = { ohv: [-97.3, 43.4, -89.3, 49.5], fstrail: [-97.3, 43.4, -90.2, 49.5] }, KEY = 'finder-', SIMPLE = 0.0004, GAP_MI = 5, JOIN_FT = 60, PAGE = 40;
  // Only the columns config.js uses for these sources, plus the two shown here. Keeps the download small.
  const COLS = { ohv: 'objectid,trail_name,segment_name,atv_class_1,atv_class_2,off_highway_motorcycle,off_road_vehicle,surface_type,trail_width,miles,web_site',
    fstrail: 'objectid,name,id,seasonal,atv,atv_datesopen,motorcycle,motorcycle_datesopen' };
  const FROM = { ohv: 'DNR trails', fstrail: 'Forest Service trails' };
  const USES = { ATV: ['Class 1 ATV', 'ATV'], 'Class 2 ATV': ['Class 2 ATV'], Motorcycle: ['Motorcycle'], 'Off-road vehicle': ['Off-road vehicle'] };
  const yes = v => /^(x|y|yes|open|true|1)\b/i.test(clean(v));
  const tidy = s => { s = clean(s).replace(/\s*(\(2A\)\s*)?MS\d+\.\d+$/, '').replace(/(\w)\(/g, '$1 ('); return s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s/(-])([a-z])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(atv|ohv|ohm|orv)\b/gi, m => m.toUpperCase()) : s; };
  const linesOf = g => g.type === 'LineString' ? [g.coordinates] : g.type === 'MultiLineString' ? g.coordinates : [];

  /* ---------- the list ---------- */
  let trails = null, byId = new Map(), missing = [], loading = null, arrived = null;
  async function part(s) { const k = KEY + s.id, old = await get('kv', k).catch(() => null);
    if (old && (!navigator.onLine || Date.now() - old.t < CONFIG.refreshDays * DAY)) return old.list;
    try { const raw = await download({ ...s, fields: COLS[s.id] || s.fields, simplify: SIMPLE }, AREA[s.id] || AREA.ohv);
      const list = raw.filter(f => f.geometry).map(f => { const p = s.map(f.properties), info = Object.fromEntries(p.info), segs = linesOf(f.geometry).filter(l => l.length > 1).map(l => l.map(c => [+c[0].toFixed(5), +c[1].toFixed(5)]));
        return { id: p.id, s: s.id, src: p.src, name: tidy(p.name), num: s.id === 'fstrail' && !clean(f.properties.name), segs, mi: +f.properties.miles || trackMiles(segs), uses: Object.keys(USES).filter(u => USES[u].some(n => yes(info[n]))), web: clean(f.properties.web_site), open: (clean(info.ATV || info.Motorcycle).match(/\d\d\/.*/) || [''])[0].replace(/,(?=\d)/g, ', ') }; }).filter(x => x.segs.length);
      await put('kv', k, { t: Date.now(), list }).catch(() => {}); return list;
    } catch (e) { if (old) return old.list; throw e; } }

  // One trail is many pieces with the same name. Pieces far apart that share a name are different trails.
  const near = (a, b) => { const y = GAP_MI / 69, x = GAP_MI / 46; return a[0] - x < b[2] && a[2] + x > b[0] && a[1] - y < b[3] && a[3] + y > b[1]; };
  const joinBox = (a, b) => [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[2], b[2]), Math.max(a[3], b[3])];
  function group(parts) { const names = new Map();
    for (const p of parts) { if (!p.name) continue; const k = p.s + '|' + p.name.toLowerCase(); let g = { name: p.num ? 'Forest trail ' + p.name : p.name, num: p.num, s: p.s, src: p.src, parts: [p], box: boxOf({ coordinates: p.segs }) };
      const rest = []; for (const o of names.get(k) || []) if (near(o.box, g.box)) g = { ...o, parts: o.parts.concat(g.parts), box: joinBox(o.box, g.box) }; else rest.push(o); names.set(k, [...rest, g]); }
    return [...names.values()].flat().map(g => { const segs = g.parts.flatMap(p => p.segs), long = segs.reduce((a, b) => b.length > a.length ? b : a);
      const mi = g.parts.reduce((t, p) => t + p.mi, 0);
      return { name: g.name, num: g.num, s: g.s, src: g.src, box: g.box, segs, ids: new Set(g.parts.map(p => p.id)), key: g.parts[0].id, mi, open: new Set(g.parts.map(p => p.open)).size === 1 ? g.parts[0].open : '', dot: long[long.length >> 1], web: g.parts.find(p => /^https?:\/\//i.test(p.web))?.web,
        uses: Object.fromEntries(Object.keys(USES).map(u => [u, g.parts.filter(p => p.uses.includes(u)).reduce((t, p) => t + p.mi, 0)]).filter(([, m]) => m).map(([u, m]) => [u, m > mi * 0.99])) }; }); }

  function load() { if (trails && !missing.length) return Promise.resolve(trails);
    // Each server's trails appear as they arrive, so a slow one doesn't hold up the other.
    return loading ||= (async () => { const bad = [], got = new Map(); await Promise.all(CONFIG.trails.map(async s => { try { got.set(s.id, await part(s)); } catch { bad.push(FROM[s.id] || s.id); return; }
        const parts = [...got.values()].flat(); if (!parts.length) return; trails = group(parts); byId = new Map(trails.flatMap(t => [...t.ids].map(i => [i, t]))); mark(parts); arrived?.(); }));
      missing = bad; return trails; })().finally(() => loading = null); }

  /* ---------- on the map ---------- */
  const fc = features => ({ type: 'FeatureCollection', features });
  const mark = parts => map.getSource('trailmarks')?.setData(fc([
    { type: 'Feature', properties: { k: 'line' }, geometry: { type: 'MultiLineString', coordinates: parts.flatMap(p => p.segs) } },
    ...(trails || []).filter(t => !t.num).map(t => ({ type: 'Feature', properties: { k: 'dot', key: t.key, lbl: t.name, rank: -t.mi }, geometry: { type: 'Point', coordinates: t.dot } })) ]));
  const farOut = () => map.getZoom() < 9.5 && layers.trails && layers.trailmarks;
  let triedAt = 0; const loadIfFar = () => { if (farOut() && (!trails || missing.length) && Date.now() - triedAt > 60000) { triedAt = Date.now(); load(); } };
  const isLine = ['==', ['get', 'k'], 'line'], isDot = ['==', ['get', 'k'], 'dot'], round = { 'line-cap': 'round', 'line-join': 'round' }, blank = () => ({ type: 'geojson', data: fc([]) });
  App.layer({ id: 'trailmarks', order: 31, label: 'Trail names', sub: 'Dots and names when zoomed out', color: LINE.trails, needs: 'trails', sources: { trailmarks: blank() }, show: loadIfFar, layers: [
    { id: 'trailmarks-c', type: 'line', source: 'trailmarks', maxzoom: 9.5, filter: isLine, paint: { 'line-color': '#3a1500', 'line-width': 4 }, layout: round },
    { id: 'trailmarks-l', type: 'line', source: 'trailmarks', maxzoom: 9.5, filter: isLine, paint: { 'line-color': LINE.trails, 'line-width': 2.2 }, layout: round },
    { id: 'trailmarks-d', type: 'circle', source: 'trailmarks', maxzoom: 12, filter: isDot, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 5, 3.5, 9, 6], 'circle-color': LINE.trails, 'circle-stroke-color': '#fff', 'circle-stroke-width': 2 } },
    { id: 'trailmarks-n', type: 'symbol', source: 'trailmarks', minzoom: 6, maxzoom: 13, filter: isDot, layout: { 'icon-image': ['concat', 'o|', ['get', 'lbl']], 'icon-anchor': 'bottom', 'icon-offset': [0, -7], 'icon-padding': 6, 'symbol-sort-key': ['get', 'rank'] } } ] });
  App.on('ready', () => { map.addSource('found', blank()); const top = ['trailmarks-d', 'depth-n'].find(id => map.getLayer(id));
    map.addLayer({ id: 'found', type: 'line', source: 'found', paint: { 'line-color': '#fff', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 7, 15, 13], 'line-opacity': 0.9 }, layout: round }, top);
    // Drawn over the trail layers, so the chosen trail shows even if its layer is off or still loading.
    map.addLayer({ id: 'found-l', type: 'line', source: 'found', paint: { 'line-color': '#e0208a', 'line-width': ['interpolate', ['linear'], ['zoom'], 6, 3, 15, 5] }, layout: round }, top);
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
  // A trail as junctions (nodes) and the pieces between them (edges). pieces: [{ id, s: [[lng, lat], ...] }].
  function network(pieces) { const nodes = [], cellOf = p => [Math.round(p[1] / 0.0003), Math.round(p[0] / 0.0003)], grid = new Map(), seen = new Set(), edges = [];
    const node = p => { const [y, x] = cellOf(p); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const n of grid.get((y + i) + ',' + (x + j)) || []) if (GuideMath.feet(nodes[n].p, p) <= JOIN_FT) return n;
      const n = nodes.push({ p, e: [] }) - 1, k = y + ',' + x; grid.set(k, [...(grid.get(k) || []), n]); return n; };
    for (const { id, s } of pieces) { const a = node(s[0]), b = node(s.at(-1)), mi = trackMiles([s]), k = [Math.min(a, b), Math.max(a, b), mi.toFixed(2)].join(); if (seen.has(k) || (a === b && mi * 5280 <= JOIN_FT)) continue; seen.add(k); const e = { id, s, a, b, mi }; edges.push(e); nodes[a].e.push(e); nodes[b].e.push(e); }
    return { nodes, edges }; }
  const other = (e, n) => e.a === n ? e.b : e.a, facingOut = (e, n) => e.a === n ? e.s : [...e.s].reverse();
  // Walks from one end while there is only one way to go.
  function walk(net, at, first) { const used = new Set(), out = []; let e = first; while (e && !used.has(e)) { used.add(e); out.push(facingOut(e, at)); at = other(e, at); const n = net.nodes[at].e; e = n.length === 2 ? n.find(x => !used.has(x)) : null; } return { out, used, end: at }; }
  // The stretch between forks that holds one tapped piece.
  function stretch(net, id) { const e = net.edges.find(x => x.id === id); if (!e) return null; const back = walk(net, e.b, e), last = [...back.used].at(-1); return walk(net, back.end, last).out; }
  // Quickest way from one junction to all others it connects to.
  function reach(net, from) { const d = new Map([[from, 0]]), via = new Map(), todo = new Set([from]); while (todo.size) { let n = -1, m = Infinity; for (const x of todo) if (d.get(x) < m) { m = d.get(x); n = x; } todo.delete(n);
      for (const e of net.nodes[n].e) { const o = other(e, n), v = m + e.mi; if (v < (d.get(o) ?? Infinity)) { d.set(o, v); via.set(o, [e, n]); todo.add(o); } } }
    let far = from; for (const [n, v] of d) if (v > d.get(far)) far = n; return { far, mi: d.get(far), via, d }; }
  /* One way along the trail. If it never forks, that is all of it. Otherwise it is the longest direct way from
     one end to another, offered only when that covers a good share of the trail. */
  function mainRoute(net) { if (!net.edges.length) return null; const total = net.edges.reduce((t, e) => t + e.mi, 0);
    if (net.nodes.every(n => n.e.length <= 2)) { const i = Math.max(0, net.nodes.findIndex(n => n.e.length === 1)), w = walk(net, i, net.nodes[i].e[0]); if (w.used.size === net.edges.length) return { segs: w.out, mi: total, all: true }; }
    let best = null; const done = new Set(); net.nodes.forEach((_, i) => { if (done.has(i)) return; let r = reach(net, i), from = i; for (const n of r.d.keys()) done.add(n);
      for (let k = 0; k < 4; k++) { const q = reach(net, r.far); if (q.mi <= r.mi && k) break; from = r.far; r = q; } if (!best || r.mi > best.mi) best = { ...r, from }; });
    if (!best || best.mi < total * 0.4) return null; const segs = []; for (let n = best.far; n !== best.from;) { const [e, p] = best.via.get(n); segs.unshift(facingOut(e, p)); n = p; } return { segs, mi: best.mi, all: best.mi > total * 0.97 }; }
  const milesText = m => m.toFixed(m < 10 ? 1 : 0);

  /* ---------- one trail ---------- */
  // Full-detail lines for the squares the trail passes through. They are kept, so the trail then works with no signal.
  async function detail(t) { const s = CONFIG.trails.find(x => x.id === t.s), cells = new Map(); t.segs.forEach(l => l.forEach(p => { const c = [GROUPS.trails.z, tx2(p[0], GROUPS.trails.z), ty2(p[1], GROUPS.trails.z)]; cells.set(c.join('/'), c); }));
    const got = new Map(); let whole = true; await pool([...cells.values()], 4, async c => { const f = await cell(s, c).catch(() => null); if (!f) { whole = false; return; } f.forEach(x => t.ids.has(x.properties.id) && got.set(x.properties.id, x)); });
    return whole && got.size === t.ids.size ? [...got.values()].flatMap(f => linesOf(f.geometry).filter(l => l.length > 1).map(s => ({ id: f.properties.id, s }))) : null; }
  function frame(box) { setMode(watch != null ? 'on' : 'off'); const r = $('sheet').hidden ? null : $('sheet').getBoundingClientRect(), side = innerWidth >= 700, h = $('map').clientHeight, top = $('here').hidden ? 60 : $('here').getBoundingClientRect().bottom + 24;
    const sheetTop = r ? sheetEdge() : h;
    map.fitBounds(box, { padding: side ? { top, bottom: 50, left: (r ? r.right : 0) + 40, right: 80 } : { top, bottom: Math.min(h - sheetTop + 30, h - top - 60), left: 40, right: 70 }, maxZoom: 15 }); }
  const away = (t, from) => { const mi = nearest(t.segs, from).mi; return mi < 0.1 ? 'right here' : mi.toFixed(mi < 10 ? 1 : 0) + ' mi'; };
  async function showTrail(t, listed) { shown = t; setPick(); highlight(t.segs); const follow = el('div', {}, el('p', { className: 'mute', textContent: 'Loading the full trail…' })), here = fix?.at;
    const spot = here ? nearest(t.segs, here).at : t.dot;
    const go = first => el('div', { className: 'btns' }, first, here && btn('Guide me to it', () => Guide.to(nearest(shownSegs, fix.at).at, t.name), first ? '' : 'go'), directions(spot)); let shownSegs = t.segs, followIt = null;
    const web = t.web && el('a', { href: t.web, target: '_blank', rel: 'noopener', textContent: 'Trail web page, with maps and closures' });
    const head = () => [el('h2', { textContent: t.name }), el('p', { textContent: [`About ${t.mi.toFixed(t.mi < 10 ? 1 : 0)} miles`, here && `${away(t, here)}${nearest(t.segs, here).mi < 0.1 ? '' : ' from you'}`].filter(Boolean).join(', ') })];
    panel({ brief: () => { const b = go(followIt?.()); if (listed) b.append(btn('Back to list', finder)); return [...head(), b]; } }, listed && btn('Back to list', finder, 'mini-back'), ...head(), el('p', { className: 'mute', textContent: t.src }),
      facts([...Object.entries(t.uses).map(([u, every]) => [u, every ? 'Yes' : 'Some sections']), ['Open dates', t.open]]), go(), follow, web && el('p', {}, web), el('p', { className: 'mute', textContent: 'Check posted signs. Seasonal and temporary closures may not show here.' }));
    frame(t.box);
    const pieces = await detail(t); if (shown !== t) return; if (pieces) highlight(shownSegs = pieces.map(x => x.s)); if (!follow.isConnected) return;
    const route = pieces && mainRoute(network(pieces)), flip = route && Guide.nearEnd(route.segs), run = back => Guide.along(route.segs, t.name, back);
    if (route) { followIt = () => btn(route.all ? 'Follow' : 'Follow main route', () => run(flip), 'go'); redrawBrief(); }
    follow.replaceChildren(...(route ? [el('div', { className: 'btns' }, btn(route.all ? 'Follow this trail' : `Follow main route (${milesText(route.mi)} mi)`, () => run(flip), 'go'), btn('Other direction', () => run(!flip))), !route.all && el('p', { className: 'mute', textContent: 'This trail has side branches or gaps. The main route is the longest way through. To follow a branch, tap it on the map.' })].filter(Boolean)
      : [el('p', { className: 'mute', textContent: pieces ? 'This trail has many branches, so there’s no single route. Tap a section on the map to follow that part.' : 'The full trail didn’t load, so it can’t be followed yet. Try again with signal.' })])); }

  // From a trail tapped on the map: follow that section, or see all of the trail it belongs to.
  // The map only draws a clipped piece of a line, so the whole one comes from the loaded data.
  const wholeLine = id => { for (const [k, f] of mem) if (CONFIG.trails.some(s => k.startsWith(s.id + '/'))) { const x = f.find(y => y.properties.id === id); if (x) return linesOf(x.geometry).filter(l => l.length > 1); } return null; };
  App.action('line', i => { const p = i.feature.properties; if (p.kind !== 'trail' || !wholeLine(p.id)) return null;
    // The state splits trails into very short pieces, so follow on to the next fork.
    return btn('Follow this section', async () => { say('Working out the section…', 0); await load(); const t = byId.get(p.id), pieces = (t && await detail(t)) || wholeLine(p.id).map(s => ({ id: p.id, s })), way = stretch(network(pieces), p.id) || wholeLine(p.id); say(''); Guide.along(way, t?.name || tidy(p.name) || 'this trail', Guide.nearEnd(way)); }); });
  App.action('line', i => { const p = i.feature.properties; if (p.kind !== 'trail' || !clean(p.name)) return null; return btn('See whole trail', async () => { say('Finding the whole trail…', 0); await load(); const t = byId.get(p.id); if (t) { say(''); showTrail(t); } else say('Couldn’t load the trail list. Try again with signal.'); }); });

  /* ---------- the list panel ---------- */
  const want = pref('finder', { use: '', sort: 'me' }); let words = '', count = PAGE;
  async function finder() { clear(); const body = el('div'), box = el('input', { type: 'text', id: 'fq', value: words, placeholder: 'Search by name', autocomplete: 'off', ariaLabel: 'Search trails by name', oninput: () => { words = box.value; count = PAGE; draw(); } });
    const chips = el('div', { className: 'btns chips', role: 'group', ariaLabel: 'Open to' }), sorts = { ...(fix ? { me: 'Nearest to me' } : {}), map: 'Nearest to map center', long: 'Longest', name: 'A to Z' };
    const by = () => sorts[want.sort] ? want.sort : 'map', sort = el('select', { id: 'fs', ariaLabel: 'Sort trails', onchange: () => { want.sort = sort.value; keep('finder', want); count = PAGE; draw(); } }, ...Object.entries(sorts).map(([k, v]) => el('option', { value: k, textContent: v }))); sort.value = by();
    const paint = () => chips.replaceChildren(...['', ...Object.keys(USES)].map(u => el('button', { className: 'chip', textContent: u || 'All', ariaPressed: String(want.use === u), onclick: () => { want.use = u; keep('finder', want); count = PAGE; paint(); draw(); } }))); paint();
    function draw() { if (!trails) return; const c = map.getCenter(), from = by() !== 'map' && fix ? fix.at : [c.lng, c.lat], q = words.toLowerCase().split(/\s+/).filter(Boolean);
      const list = trails.filter(t => (!t.num || /\d/.test(words)) && (!want.use || want.use in t.uses) && q.every(w => t.name.toLowerCase().includes(w))).map(t => ({ t, d: nearest(t.segs, from).mi }));
      list.sort((a, b) => by() === 'long' ? b.t.mi - a.t.mi : by() === 'name' ? a.t.name.localeCompare(b.t.name, 'en', { numeric: true }) : a.d - b.d);
      const whose = from === fix?.at ? ' from you' : ' from map center';
      body.replaceChildren(...[missing.length && el('p', { className: 'mute', textContent: `Couldn’t reach ${missing.join(' or ')}, so those aren’t listed. Open this again to retry.` }),
        el('div', { className: 'found-n' }, el('span', { className: 'mute', textContent: list.length === 1 ? '1 trail' : list.length + ' trails' }), list.length > 0 && el('button', { className: 'mini', textContent: 'Show all on map', onclick: () => { if (!layers.trails || !layers.trailmarks) { layers.trails = layers.trailmarks = true; keep('layers', layers); applyLayers(); } shut(); frame(list.map(x => x.t.box).reduce(joinBox)); } })),
        ...list.slice(0, count).map(({ t, d }) => el('button', { className: 'trail-row', onclick: () => showTrail(t, true) }, el('span', {}, t.name, el('small', { textContent: [`${t.mi.toFixed(t.mi < 10 ? 1 : 0)} mi long`, ...Object.keys(t.uses)].join(', ') })), el('span', { className: 'trail-d', title: 'Distance' + whose, textContent: d < 0.1 ? 'Here' : d.toFixed(d < 10 ? 1 : 0) + ' mi' }))),
        list.length > count && btn('Show more', () => { count += PAGE; draw(); }), !list.length && el('p', { textContent: 'No trails match. Try fewer letters, or All. For a numbered Forest Service trail, search its number.' }), list.length > 0 && el('p', { className: 'mute', textContent: `Distances are straight line${whose}. For numbered Forest Service trails, search the number.` })].filter(Boolean)); redrawBrief(); }
    // Short size: the closest few, whatever the full list is sorted by.
    let failed = false; const brief = () => { const c = map.getCenter(), from = fix ? fix.at : [c.lng, c.lat]; if (!trails || loading) return failed ? [el('h2', { textContent: 'Trails' }), el('p', { textContent: 'The trail list didn’t load.' }), btn('Try again', finder)] : [el('h2', { textContent: 'Trails' }), el('p', { textContent: 'Getting the trail list…' })];
      const near = trails.filter(t => !t.num && (!want.use || want.use in t.uses)).map(t => ({ t, d: nearest(t.segs, from).mi })).sort((a, b) => a.d - b.d).slice(0, missing.length ? 2 : 3);
      return [el('h2', { textContent: `${want.use || 'Trails'} near ${fix ? 'you' : 'map center'}` }), ...near.map(({ t, d }) => el('button', { className: 'trail-row', onclick: () => showTrail(t, true) }, el('span', {}, t.name, el('small', { textContent: `${t.mi.toFixed(t.mi < 10 ? 1 : 0)} mi long` })), el('span', { className: 'trail-d', textContent: d < 0.1 ? 'Here' : d.toFixed(d < 10 ? 1 : 0) + ' mi' }))), missing.length > 0 && el('p', { className: 'mute', textContent: `Couldn’t reach ${missing.join(' or ')}, so closer trails may be missing.` }), !near.length && el('p', { textContent: 'No trails match. Swipe up to change the filter.' })]; };
    panel({ brief, live: true }, el('h2', { textContent: 'Find a trail', className: 'find-h' }), box, chips, sort, body);
    if (!trails || missing.length) { if (!trails) body.replaceChildren(el('p', { textContent: 'Getting the trail list. The first time takes a little longer.' })); else draw(); arrived = () => body.isConnected && draw(); await load(); if (!body.isConnected) return; if (!trails) { body.replaceChildren(el('p', { textContent: navigator.onLine ? 'Couldn’t reach the trail servers.' : 'The trail list isn’t saved on this phone yet. Open it once with signal.' }), btn('Try again', finder)); failed = true; redrawBrief(); return; } }
    draw(); }
  App.tool({ id: 'bTrails', label: 'Trails', title: 'Find a trail', bar: true, order: 15, icon: '<circle cx="6" cy="19" r="2.500"/><circle cx="18" cy="5" r="2.500"/><path d="M8.500 19H15a3.500 3.500 0 0 0 0-7H9a3.500 3.500 0 0 1 0-7h6.500"/>', run: finder });
  // Shared with the state land finder.
  App.find = { frame, nearest, near, joinBox, tidy };
}
