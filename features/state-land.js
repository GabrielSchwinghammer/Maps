'use strict';
/* State land: DNR wildlife areas, forests, natural areas, parks and walk-in hunting land, colored on the map by type,
   with a list to search. The whole state is a small download (about 1.5 MB), kept on the phone in the 'kv' store.
   Whether a place is generally open to hunting comes from hunt-status.js. It is a guide, so every place links to the DNR. */
{
  const { frame, nearest, near, joinBox, tidy } = App.find, KEY = 'stateland-', PAGE = 40;
  const HUNT = 'https://www.dnr.state.mn.us/regulations/hunting/index.html';
  const KINDS = {
    wma: { chip: 'Wildlife areas', one: 'Wildlife management area', color: '#ffc21a', rule: 'Wildlife management areas are generally open to hunting in season, except where signs or special rules say otherwise.', link: ['WMA rules', 'https://www.dnr.state.mn.us/wmas/wma-rules.html'] },
    forest: { chip: 'State forests', one: 'State forest', color: '#2f9bff', rule: 'State forests are generally open to hunting in season, apart from a few closed portions. Private land can sit inside a forest, so check property lines.', link: ['State forest rules', 'https://www.dnr.state.mn.us/state-forests/rules.html'] },
    other: { chip: 'Other forest land', one: 'State forestry land', color: '#8fd0ff', rule: 'State land run by DNR Forestry, outside the named forests. Some of it is school trust land, where hunting is generally allowed unless access is restricted. There may be no public road to it.', link: ['School trust land recreation', 'https://mn.gov/school-trust-lands/lands/recreation'] },
    wia: { chip: 'Walk-in (private)', one: 'Walk-In Access, private land', color: '#ffffff', rule: 'Private land the owner opens to walk-in hunters, usually September 1 to May 31. Everyone needs a Walk-In Access validation. Sites change each year, so check the DNR’s current map before you go.', link: ['Walk-In Access rules and sites', 'https://www.dnr.state.mn.us/walkin/index.html'] },
    sna: { chip: 'Natural areas', one: 'Scientific and natural area', color: '#ff6ad5', rule: 'Hunting rules are different at each natural area. Some are closed, and some allow only certain hunting. Look this one up on the DNR’s list first.', link: ['Which natural areas allow hunting', 'https://www.dnr.state.mn.us/snas/rules.html#hunting'] },
    ama: { chip: 'Aquatic areas', one: 'Aquatic management area', color: '#2ed3bd', rule: 'Only some aquatic management areas allow hunting. Check the signs or ask the DNR about this one first.', link: ['Aquatic area uses', 'https://www.dnr.state.mn.us/amas'] },
    park: { chip: 'State parks', one: 'State park', color: '#ff5f57', rule: 'Most state parks are closed to hunting, apart from special hunts that need a permit.', link: ['Hunting in state parks', 'https://www.dnr.state.mn.us/state-parks/hunting.html'] },
  };
  const MAIN = ['wma', 'forest', 'units', 'wia'];
  const FROM = { wma: 'wildlife areas', forest: 'state forests', units: 'natural areas and parks', wia: 'walk-in land', open: 'park hunting areas', lots: 'WMA parking', uses: 'aquatic area rules' };
  const polysOf = g => g.type === 'Polygon' ? [g.coordinates] : g.coordinates, fc = features => ({ type: 'FeatureCollection', features });
  const inBox = (p, b) => p[0] >= b[0] && p[0] <= b[2] && p[1] >= b[1] && p[1] <= b[3];
  const acresText = a => a >= 1 ? Math.round(a).toLocaleString('en-US') + (Math.round(a) === 1 ? ' acre' : ' acres') : a > 0 ? 'Under 1 acre' : '';

  /* ---------- the list ---------- */
  let places = null, dist = { from: null, d: new Map() }, missing = [], loading = null, arrived = null;
  async function listOf(url) { const r = await fetch(url, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('HTTP ' + r.status); return (await r.json()).result; }
  async function part(s) { const k = KEY + s.id, old = await get('kv', k).catch(() => null);
    if (old && (!navigator.onLine || (Date.now() - old.t < CONFIG.refreshDays * DAY && old.rev === s.rev))) return old.list;
    try { const list = s.json ? (await listOf(s.json)).map(s.map) : (await download(s)).filter(f => f.geometry).map(f => ({ ...s.map(f.properties), g: f.geometry }));
      if (!list.length) throw new Error('Empty list');
      await put('kv', k, { t: Date.now(), rev: s.rev, list }).catch(() => {}); return list;
    } catch (e) { if (old) return old.list; throw e; } }

  // A point well inside a shape: the middle of the widest stretch across the largest piece. The center can fall outside.
  function middle(g) { const big = polysOf(g).map(p => [p, boxOf({ coordinates: p })]).reduce((a, b) => (b[1][2] - b[1][0]) * (b[1][3] - b[1][1]) > (a[1][2] - a[1][0]) * (a[1][3] - a[1][1]) ? b : a), y = (big[1][1] + big[1][3]) / 2 + 1e-7, xs = [];
    for (const r of big[0]) for (let i = 1; i < r.length; i++) { const [a, b] = [r[i - 1], r[i]]; if ((a[1] > y) !== (b[1] > y)) xs.push(a[0] + (y - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b); let best = [big[0][0][0][0], big[0][0][0][0]]; for (let i = 1; i < xs.length; i += 2) if (xs[i] - xs[i - 1] > best[1] - best[0]) best = [xs[i - 1], xs[i]];
    return best[0] === best[1] ? big[0][0][0] : [(best[0] + best[1]) / 2, y]; }
  // Big places cross county lines, so look at points all around the edge. The county with the most comes first.
  function countiesOf(o) { const n = new Map(), add = p => { const c = COUNTIES.at(p); if (c) n.set(c, (n.get(c) || 0) + 1); }; add(o.dot); if (o.acres > 1000) { const all = o.segs.flat(), step = Math.max(1, Math.ceil(all.length / 60)); for (let i = 0; i < all.length; i += step) add(all[i]); }
    // One stray point is usually just the rough county outline.
    return [...n].filter(([, k]) => k > 1 || n.size === 1).sort((a, b) => b[1] - a[1]).map(([c]) => c); }
  const countyText = o => o.county + (o.counties.length > 1 ? ' counties' : ' County');
  // Several shapes with one name close together are one place, except the unnamed forestry parcels.
  function build(got) { const lots = new Map(), byName = new Map(), out = [];
    for (const l of got.get('lots') || []) lots.set(l.code, [...(lots.get(l.code) || []), l.g.coordinates]);
    for (const s of MAIN) for (const p of got.get(s) || []) { const box = boxOf(p.g), key = p.k + '|' + clean(p.name).toLowerCase(), old = p.k !== 'other' && (byName.get(key) || []).find(o => near(o.box, box));
      if (old) { if (old.sizes.has(+p.acres)) continue; old.sizes.add(+p.acres); old.acres += +p.acres || 0; old.code ||= p.code; old.box = joinBox(old.box, box); old.g = { type: 'MultiPolygon', coordinates: [...polysOf(old.g), ...polysOf(p.g)] }; old.blocked &&= p.blocked; continue; }
      const o = { ...p, i: 0, acres: +p.acres || 0, sizes: new Set([+p.acres]), box, lots: (p.code && lots.get(p.code)) || [] }; out.push(o); if (p.k !== 'other') byName.set(key, [...(byName.get(key) || []), o]); }
    const uses = new Map((got.get('uses') || []).map(u => [u.code, u.uses])), first = s => clean(s).toLowerCase().split(/[\s/]/)[0];
    for (const h of got.get('open') || []) { const b = boxOf(h.g), o = out.find(x => x.k === 'park' && first(x.name) === first(h.name) && hits(x.box, b)); if (o) o.open = h; }
    out.forEach((o, i) => { o.i = i; o.dot = middle(o.g); o.segs = polysOf(o.g).flat(); o.counties = countiesOf(o); o.county = o.counties.length > 2 ? `${o.counties[0]} and ${o.counties.length - 1} other` : o.counties.join(' and '); o.kind = o.k === 'park' && o.unit ? o.unit.charAt(0) + o.unit.slice(1).toLowerCase() : KINDS[o.k].one;
      for (const f of ['limits', 'about', 'access']) if (/<\w/.test(o[f] || '')) o[f] = new DOMParser().parseFromString(o[f], 'text/html').body.textContent;
      o.unitName = clean(o.name); o.code = clean(o.code); o.hunt = HUNTING.of(o, uses.get(o.code), got.has('open'));
      o.name = o.k === 'other' ? 'State forest land' : tidy(o.name) + (o.k === 'forest' ? ' State Forest' : o.k === 'sna' ? ' SNA' : o.k === 'park' ? ' ' + o.unit : '');
      o.find = [o.name, o.kind, o.k === 'forest' || o.k === 'other' ? 'woods' : '', ...o.counties.map(c => c + ' county'), o.town, ...(o.game || [])].join(' ').toLowerCase(); });
    return out; }
  function load() { if (places && !loading && !missing.length) return Promise.resolve(places);
    return loading ||= (async () => { const bad = [], got = new Map(); let left = CONFIG.stateland.length;
      // Show each kind as it arrives, so one slow reply doesn't hold up the rest.
      const show = () => { places = build(got); dist = { from: null, d: new Map() }; draw(got.get('open') || []); arrived?.(); };
      await Promise.all(CONFIG.stateland.map(async s => { try { got.set(s.id, await part(s)); } catch { bad.push(s.id); return; } left--; if (left && MAIN.includes(s.id)) show(); }));
      if (MAIN.some(k => got.has(k))) show(); missing = bad; arrived?.(); return places; })().finally(() => loading = null); }

  /* ---------- on the map ---------- */
  const pick = pref('landfinder', { k: '', sort: 'me', hunt: false });
  // "Huntable only" covers the list and the map.
  const wanted = o => !pick.hunt || o.hunt.ok;
  const showWanted = () => { const h = ['==', ['get', 'hunt'], true]; for (const id of ['stateland-f', 'stateland-l']) if (map.getLayer(id)) map.setFilter(id, pick.hunt ? h : null); if (map.getLayer('stateland-n')) map.setFilter('stateland-n', pick.hunt ? ['all', isName, h] : isName); };
  const draw = open => { map.getSource('stateland')?.setData(fc(places.map(o => ({ type: 'Feature', properties: { k: o.k, hunt: o.hunt.ok }, geometry: o.g }))));
    map.getSource('statemarks')?.setData(fc([...places.filter(o => o.k !== 'other').map(o => ({ type: 'Feature', properties: { i: o.i, hunt: o.hunt.ok, lbl: o.name, rank: -o.acres }, geometry: { type: 'Point', coordinates: o.dot } })),
      ...open.map(h => ({ type: 'Feature', properties: { open: 1 }, geometry: h.g }))])); };
  const blank = () => ({ type: 'geojson', data: fc([]) }), color = ['match', ['get', 'k'], ...Object.entries(KINDS).flatMap(([k, v]) => [k, v.color]), '#2f9bff'], isName = ['has', 'lbl'], isOpen = ['has', 'open'];
  let triedAt = 0; const want = () => { if (layers.stateland && (!places || missing.length) && Date.now() - triedAt > 60000) { triedAt = Date.now(); load(); } };
  App.layer({ id: 'stateland', order: 45, label: 'State land', sub: 'Color shows the type. Colors and filters are under Land', color: KINDS.wma.color, fill: true, sources: { stateland: { ...blank(), tolerance: 0.5 }, statemarks: blank() }, show: want, layers: [
    { id: 'stateland-f', type: 'fill', source: 'stateland', before: 'parcels-hit', paint: { 'fill-color': color, 'fill-opacity': ['interpolate', ['linear'], ['zoom'], 6, 0.6, 11, 0.38, 15, 0.22] } },
    { id: 'stateland-l', type: 'line', source: 'stateland', before: 'parcels-hit', minzoom: 8, paint: { 'line-color': color, 'line-width': ['interpolate', ['linear'], ['zoom'], 8, 0.6, 14, 2.6] } },
    { id: 'stateland-o', type: 'line', source: 'statemarks', before: 'parcels-hit', minzoom: 9, filter: isOpen, paint: { 'line-color': '#fff', 'line-width': 2.5, 'line-dasharray': [2, 1.5] } },
    { id: 'stateland-n', type: 'symbol', source: 'statemarks', minzoom: 9.5, maxzoom: 15, filter: isName, layout: { 'icon-image': ['concat', 'o|', ['get', 'lbl']], 'icon-padding': 8, 'symbol-sort-key': ['get', 'rank'] } } ] });
  // The older public land layer also has state land, in one blue. Fade that part while this layer shows, so the colors stay true.
  let faded = null; const fade = () => { const on = !!(layers.stateland && places); if (on === faded || !map.getLayer('land')) return; faded = on; map.setPaintProperty('land', 'fill-opacity', on ? ['match', ['get', 'mt'], 'STAT', 0.08, 0.28] : 0.28); };
  App.on('ready', () => { map.on('moveend', want); map.on('styledata', fade); showWanted(); });
  App.on('online', want);
  const placeAt = (p, ok = () => true) => places?.filter(o => ok(o) && inBox(p, o.box) && inside(p, o.g)).sort((a, b) => a.acres - b.acres)[0];
  App.tap(350, ({ at }) => { const o = layers.stateland && placeAt(at, wanted); if (!o) return false; showPlace(o, false, at); return true; });
  App.action('parcel', i => { const o = placeAt(i.at); return o ? btn(o.k === 'wia' ? 'Walk-in hunting info' : 'State land info', () => showPlace(o, false, i.at)) : null; });

  /* ---------- one place ---------- */
  const off = (o, p) => inBox(p, o.box) && inside(p, o.g) ? 0 : nearest(o.segs, p).mi, milesText = m => m < 0.1 ? 'Here' : m.toFixed(m < 10 ? 1 : 0) + ' mi';
  const link = ([t, href]) => el('p', {}, el('a', { href, target: '_blank', rel: 'noopener', textContent: t }));
  function showPlace(o, listed, at = o.dot) { const K = KINDS[o.k], H = o.hunt, here = fix?.at, d = here && off(o, here), from = here || o.dot;
    const lot = o.lots.length ? o.lots.reduce((a, b) => miles(from, b) < miles(from, a) ? b : a) : null, spot = lot || (here && d ? nearest(o.segs, here).at : o.dot), about = clean(o.about), web = /^https?:\/\//i.test(o.web || '') ? o.web.replace(/^http:/, 'https:') : '';
    const head = () => [el('h2', { textContent: o.name }), el('p', { textContent: [acresText(o.acres), o.county && countyText(o), here && (d < 0.1 ? 'right here' : milesText(d) + ' from you')].filter(Boolean).join(', ') })], go = () => el('div', { className: 'btns' }, here && btn(lot ? 'Guide me to parking' : 'Guide me to it', () => Guide.to(spot, o.name), 'go'), directions(spot));
    // The short size has no room for the rules, so it always says where they are.
    const rules = () => el('p', { className: 'warn', textContent: `${H.long}.${o.refuge || o.blocked ? ' Entry is limited.' : ''} Swipe up for the rules.` });
    panel({ brief: () => { const b = go(); if (listed) b.append(btn('Back to list', finder)); return [...head(), rules(), b]; } }, listed && btn('Back to list', finder, 'mini-back'), ...head(), el('p', { className: 'mute', textContent: o.kind }),
      el('p', { className: H.ok ? 'hunt' : 'hunt no' }, el('b', { textContent: H.long + '.' }), H.note ? ' ' + H.note : null),
      o.refuge && el('p', { className: 'warn', textContent: 'All or part of this is a wildlife sanctuary, which can be closed to everyone for part of the year.' }), clean(o.limits) && el('p', { className: 'warn', textContent: clean(o.limits) }), o.blocked && el('p', { className: 'warn', textContent: 'The DNR lists no way in without crossing someone else’s land.' }),
      // The general rule for this type, unless the line above already says something more exact.
      o.open ? el('p', { textContent: `The open part has a dashed line on the map: ${clean(o.open.about).toLowerCase()}, about ${acresText(o.open.acres)}. The rest is closed apart from special hunts that need a permit.` }) : (['park', 'wia', 'other'].includes(o.k) || H.id === 'check' || (H.id === 'open' && !['sna', 'ama'].includes(o.k))) && el('p', { textContent: K.rule }), link(K.link), ...App.actions('land', { at, place: o }),
      go(),
      el('p', { className: 'mute', textContent: lot ? 'Directions go to a DNR parking lot.' : d === 0 || !here ? 'Directions go to a point inside it, which may not be on a road.' : 'Directions go to the closest edge, which may not be on a road or a public way in.' }),
      facts([['DNR lists it for', (o.game || []).join(', ')], ['Nearest town', o.town], ['Getting there', o.way], ['Access', o.access], ['Notes', about], ['Contact', o.contact]]),
      web && link(['DNR page for this place', web]), link(['Current hunting regulations', HUNT]), el('p', { className: 'mute', textContent: 'Boundaries are approximate. Check seasons, licenses and posted signs before you hunt.' }));
    setPick({ type: 'Feature', properties: {}, geometry: o.g }); frame(o.box); }

  /* ---------- the list panel ---------- */
  let words = '', count = PAGE;
  async function finder() { setPick(); const body = el('div'), box = el('input', { type: 'text', id: 'lq', value: words, placeholder: 'Name, county, town or game', autocomplete: 'off', ariaLabel: 'Search state land', oninput: () => { words = box.value; count = PAGE; list(); } });
    const chips = el('div', { className: 'btns chips', role: 'group', ariaLabel: 'Type of land' }), sorts = { ...(fix ? { me: 'Nearest to me' } : {}), map: 'Nearest to map center', big: 'Largest', name: 'A to Z' };
    const by = () => sorts[pick.sort] ? pick.sort : 'map', sort = el('select', { id: 'ls', ariaLabel: 'Sort state land', onchange: () => { pick.sort = sort.value; keep('landfinder', pick); count = PAGE; list(); } }, ...Object.entries(sorts).map(([k, v]) => el('option', { value: k, textContent: v }))); sort.value = by();
    const paint = () => chips.replaceChildren(...['', ...Object.keys(KINDS)].map(k => { const c = el('button', { className: 'chip', ariaPressed: String(pick.k === k), onclick: () => { pick.k = k; keep('landfinder', pick); count = PAGE; paint(); list(); } }, k ? el('i') : null, k ? KINDS[k].chip : 'All'); if (k) c.firstChild.style.background = KINDS[k].color; return c; })); paint();
    const hunt = el('input', { type: 'checkbox', id: 'lh', checked: pick.hunt, onchange: () => { pick.hunt = hunt.checked; keep('landfinder', pick); count = PAGE; showWanted(); list(); } });
    const huntRow = el('label', { className: 'row hunt-row' }, el('span', {}, 'Huntable only', el('small', { textContent: 'Open to hunting at least in part, or by permit. Changes the map too.' })), hunt);
    function list() { if (!places) return; const c = map.getCenter(), mine = by() !== 'map' && fix, from = mine ? fix.at : [c.lng, c.lat], q = words.toLowerCase().split(/[\s,]+/).filter(Boolean), whose = mine ? ' from you' : ' from map center';
      if (from.join() !== dist.from) dist = { from: from.join(), d: new Map() }; const far = o => { if (!dist.d.has(o.i)) dist.d.set(o.i, off(o, from)); return dist.d.get(o.i); };
      const found = places.filter(o => wanted(o) && (pick.k ? o.k === pick.k : o.k !== 'other') && q.every(w => o.find.includes(w)));
      found.sort((a, b) => by() === 'big' ? b.acres - a.acres : by() === 'name' ? a.name.localeCompare(b.name, 'en', { numeric: true }) : far(a) - far(b));
      body.replaceChildren(...[missing.length && el('p', { className: 'mute', textContent: `Couldn’t reach the DNR for ${missing.map(m => FROM[m]).join(', ')}. Open this again to retry.` }),
        el('div', { className: 'found-n' }, el('span', { className: 'mute', textContent: found.length.toLocaleString('en-US') + (found.length === 1 ? ' place' : ' places') }), found.length > 0 && el('button', { className: 'mini', textContent: 'Show all on map', onclick: () => { if (!layers.stateland) { layers.stateland = true; keep('layers', layers); applyLayers(); } shut(); frame(found.map(o => o.box).reduce(joinBox)); } })),
        ...found.slice(0, count).map(o => el('button', { className: 'trail-row', onclick: () => showPlace(o, true) }, el('span', {}, o.name, el('small', { textContent: [o.kind, acresText(o.acres), o.county && countyText(o), o.hunt.short].filter(Boolean).join(', ') })), el('span', { className: 'trail-d', title: 'Distance' + whose, textContent: milesText(far(o)) }))),
        found.length > count && btn('Show more', () => { count += PAGE; list(); }), !found.length && el('p', { textContent: `Nothing matches. Try fewer words, or All${pick.hunt ? ', or turn off Huntable only' : ''}.` }),
        el('p', { className: 'mute', textContent: `Distances are straight line${whose}.${pick.k ? '' : ' Smaller state parcels without a name are under Other forest land.'} ${pick.hunt ? 'Huntable is a guide from DNR lists. Seasons, closures and posted signs still apply, so tap a place for its rules.' : 'Being listed here doesn’t mean a place is open to hunting. Tap one for its rules.'}` })].filter(Boolean)); redrawBrief(); }
    // Short size: the closest few, whatever the full list is sorted by.
    let failed = false; const brief = () => { const title = t => el('h2', { textContent: t }); if (!places || loading) return failed ? [title('State land'), el('p', { textContent: 'The state land list didn’t load.' }), btn('Try again', finder)] : [title('State land'), el('p', { textContent: 'Getting the state land list…' })];
      const c = map.getCenter(), from = fix ? fix.at : [c.lng, c.lat], close = places.filter(o => !wanted(o) ? false : pick.k ? o.k === pick.k : o.k !== 'other').map(o => ({ o, d: off(o, from) })).sort((a, b) => a.d - b.d).slice(0, missing.length ? 2 : 3);
      return [title(`${pick.k ? KINDS[pick.k].chip : 'State land'}${pick.hunt ? ' to hunt' : ''} near ${fix ? 'you' : 'map center'}`), ...close.map(({ o, d }) => el('button', { className: 'trail-row', onclick: () => showPlace(o, true) }, el('span', {}, o.name, el('small', { textContent: [o.kind, acresText(o.acres), o.hunt.short].filter(Boolean).join(', ') })), el('span', { className: 'trail-d', textContent: milesText(d) }))), missing.length > 0 && el('p', { className: 'mute', textContent: 'Some state land didn’t load, so closer places may be missing.' })]; };
    panel({ brief, live: true }, el('h2', { textContent: 'Find state land', className: 'find-h' }), box, huntRow, chips, sort, body);
    // Still loading counts too: the first kinds may be here while the rest are on their way.
    if (!places || loading || missing.length) { if (!places) body.replaceChildren(el('p', { textContent: 'Getting the state land list. The first time takes a little longer.' })); else list(); arrived = () => body.isConnected && list(); await load(); if (!body.isConnected) return;
      if (!places) { body.replaceChildren(el('p', { textContent: navigator.onLine ? 'Couldn’t reach the DNR’s map server.' : 'The state land list isn’t saved on this phone yet. Open it once with signal.' }), btn('Try again', finder)); failed = true; redrawBrief(); return; } }
    list(); }
  App.tool({ id: 'bLand', label: 'Land', title: 'Find state land', bar: true, order: 17, icon: '<path d="M8 3 3.500 10H6l-3.500 6h11L10 10h2.500zM8 16v5M17 9l-2.500 4H16l-2 3.500h7.500L19 13h1.500zM17.500 16.500V21"/>', run: finder });
}
