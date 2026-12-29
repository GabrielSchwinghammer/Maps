'use strict';
/* The Where tab: colors a lake from green (best on that lake) to red (worst) for the fish you pick, with the five best places
   numbered. "Best fishing areas" in Layers colors every lake on screen the same way. Depth lines come from the DNR for the whole lake
   at once and are kept on the phone. features/spots-math.js rates the places and features/spots-data.js holds what each fish likes;
   this file draws it and holds the words. */
{
  const { WHEN, FISH, wants } = SpotData;
  const midDate = w => w === now.auto ? new Date() : new Date(`${new Date().getFullYear()}-${WHEN[w].mid}T12:00:00`);

  /* ---------- the lake's depth lines, kept on the phone ---------- */
  const WATER = CONFIG.depth[0].url;
  async function depths(dow) { const k = 'lakedepth-' + dow, old = await get('kv', k).catch(() => null); if (old && (!navigator.onLine || Date.now() - old.t < CONFIG.refreshDays * DAY)) return old;
    try { const id = String(dow).replace(/\D/g, ''), src = where => ({ url: WATER, fields: 'abs_depth', simplify: 0.00003, where });
      let where = `dowlknum='${id}'`, f = await download(src(where)); if (!f.length) f = await download(src(where = `dowlknum LIKE '${id.slice(0, 6)}%'`));   // big lakes can be mapped in parts
      const lines = f.filter(x => x.geometry).flatMap(x => (x.geometry.type === 'LineString' ? [x.geometry.coordinates] : x.geometry.coordinates).map(c => ({ d: Math.abs(+x.properties.abs_depth) || 0, c })));
      const year = lines.length ? await mapped(where).catch(() => null) : null, d = { t: Date.now(), lines, year }; await put('kv', k, d).catch(() => {}); return d;
    } catch (e) { if (old) return old; throw e; } }
  async function mapped(where) { const u = new URL(WATER.replace(/\d+$/, '2') + '/query'); u.search = new URLSearchParams({ where, outFields: 'fldw_end', returnGeometry: false, f: 'json' });
    const j = await (await fetch(u, { signal: AbortSignal.timeout(10000) })).json(), y = (j.features || []).map(x => +(/(\d{4})\s*$/.exec(x.attributes.fldw_end || '') || [])[1]).filter(y => y > 1850); return y.length ? Math.min(...y) : null; }
  // Wind only matters on open water, and only for today.
  async function windAt([lon, lat]) { const u = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lon.toFixed(2)}&current=wind_speed_10m,wind_direction_10m&wind_speed_unit=mph`;
    const c = (await (await fetch(u, { signal: AbortSignal.timeout(6000) })).json()).current; return c && c.wind_direction_10m != null ? { from: c.wind_direction_10m, mph: c.wind_speed_10m } : null; }
  const COMPASS = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'], compass = a => COMPASS[Math.round(a / 45) % 8];

  /* ---------- words ---------- */
  const ft = v => Math.max(1, Math.round(v)) + ' ft';
  const KIND = { hump: 'Underwater hump', point: 'Point or bar', turn: 'Inside turn', break: 'Drop-off', hole: 'Deep hole', flat: 'Flat', slope: 'Gentle slope' };
  const title = s => `${KIND[s.kind]}, about ${ft(s.depth)}`;
  function why(s) { const t = { hump: () => `The bottom comes up to about ${ft(s.top)} here, with water at least ${ft(s.around)} deep between it and shore. Fish move up onto humps to feed.`,
      point: () => `Shallower bottom sticks out toward water about ${ft(s.most)} deep. Fish follow edges like this and gather near the tip.`,
      turn: () => `The drop-off bends in toward shore here, between about ${ft(s.least)} and ${ft(s.most)}. Moving fish bunch up in the corner.`,
      break: () => `The bottom falls about ${ft(s.slope)} in every 100 ft across, so fish can change depth without going far.`,
      hole: () => `One of the deeper pockets, about ${ft(s.depth)}, with shallower water around it. Fish gather over basins like this.`,
      flat: () => `A wide, even area of about ${ft(s.depth)}. Schools roam and feed over flats, so move around.`,
      slope: () => `An easy slope at a good depth, from about ${ft(s.least)} to ${ft(s.most)}. Nothing special in its shape, so try it after the others.` }[s.kind]();
    return t + (s.windy ? ' The wind is pushing toward this shore today, which often brings food in.' : ''); }

  const scoreWord = n => n >= 75 ? 'great' : n >= 60 ? 'good' : n >= 40 ? 'fair' : 'poor';
  const rough = () => !now.health.year ? 'There’s no DNR fish survey for this lake, so scores are rough.' : now.health.old ? `The last full fish survey was in ${now.health.year}, so scores are less certain.` : '';

  /* ---------- the colors ---------- */
  const STOPS = [[0, 190, 32, 28], [.3, 236, 116, 34], [.55, 250, 214, 60], [.78, 128, 196, 62], [1, 8, 128, 56]];
  const LUT = Array.from({ length: 256 }, (_, i) => { const v = i / 255, k = Math.max(1, STOPS.findIndex(s => s[0] >= v)), a = STOPS[k - 1], b = STOPS[k], t = (v - a[0]) / (b[0] - a[0]); return [1, 2, 3].map(j => Math.round(a[j] + (b[j] - a[j]) * t)); });
  // A picture of the lake and the corners to pin it to. Rows are spaced the way the web map spaces them, so the shore lines up.
  function picture(g, want) { const heat = SpotMath.heat(g, want), { W, H } = g, c = el('canvas', { width: W, height: H }), x = c.getContext('2d'), img = x.createImageData(W, H), a = g.at(0), b = g.at(W * H - 1), hx = (b[0] - a[0]) / (W - 1) / 2, hy = (a[1] - b[1]) / (H - 1) / 2;
    const w = a[0] - hx, e = b[0] + hx, n = a[1] + hy, s = b[1] - hy, my = lat => Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)), N = my(n), S = my(s);
    for (let r = 0; r < H; r++) { const lat = (2 * Math.atan(Math.exp(N - (r + .5) / H * (N - S))) - Math.PI / 2) * 180 / Math.PI, y = Math.max(0, Math.min(H - 1, Math.floor((n - lat) / (2 * hy)))); for (let q = 0; q < W; q++) { const v = heat(q, y); if (v < 0) continue; const o = (r * W + q) * 4, [R, G, B] = LUT[Math.round(v * 255)]; img.data[o] = R; img.data[o + 1] = G; img.data[o + 2] = B; img.data[o + 3] = 255; } }
    x.putImageData(img, 0, 0); return { url: c.toDataURL(), coordinates: [[w, n], [e, n], [e, s], [w, s]] }; }
  const MOST = 10, MIN_ZOOM = 10.5, shown = new Map(), made = new Map(), failed = new Set();   // shown: lake number to what is drawn; made: recent pictures
  function unpaint(dow) { const id = 'heat-' + dow; if (map.getLayer(id)) map.removeLayer(id); if (map.getSource(id)) map.removeSource(id); shown.delete(dow); }
  function paint(dow, key, pic) { if (shown.get(dow) === key) return; const id = 'heat-' + dow, src = map.getSource(id); if (src) src.updateImage(pic); else { map.addSource(id, { type: 'image', ...pic });
      map.addLayer({ id, type: 'raster', source: id, paint: { 'raster-opacity': .62, 'raster-fade-duration': 0 } }, map.getLayer('parcels-hit') ? 'parcels-hit' : undefined); } shown.set(dow, key); }
  function keepPic(key, pic) { made.delete(key); made.set(key, pic); if (made.size > 14) made.delete(made.keys().next().value); return pic; }
  const picks = async at => now ? { fish: now.fish, when: now.when } : { fish: FISH[pref('spots', {}).fish] ? pref('spots', {}).fish : 'walleye', when: SpotData.season(new Date(), (await App.ice(at)).ice) };
  let job = 0;
  async function color() { const my = ++job; if (!map.getStyle()) return; const c = map.getCenter(), p = await picks([c.lng, c.lat]); if (my !== job) return;
    if (WHEN[p.when].ice && FISH[p.fish].ice === false) p.fish = 'walleye';
    const near = layers.fishheat && map.getZoom() >= MIN_ZOOM ? [...new Map(rendered({ layers: ['fishlakes-f'] }).map(f => [f.properties.dow, f.properties])).values()].filter(l => l.dow && l.dow !== now?.lake.dow).sort((a, b) => b.acres - a.acres).slice(0, MOST) : [];
    const want = new Set(near.map(l => l.dow)); if (now?.grid) want.add(now.lake.dow); for (const d of [...shown.keys()]) if (!want.has(d) && !(layers.fishheat && map.getZoom() < MIN_ZOOM)) unpaint(d); if (!layers.fishheat) for (const d of [...shown.keys()]) if (d !== now?.lake.dow) unpaint(d);
    if (now?.grid) { const key = [now.lake.dow, p.fish, p.when].join('|'); paint(now.lake.dow, key, made.get(key) || keepPic(key, picture(now.grid, wants(p.fish, p.when, now.clear)))); }
    legend(p);
    for (const l of near) { const key = [l.dow, p.fish, p.when].join('|'); let pic = made.get(key); if (failed.has(l.dow)) continue;
      if (!pic) { let d, info; try { [d, info] = await Promise.all([depths(l.dow), App.lakeSurveys(l.dow).catch(() => null)]); } catch { failed.add(l.dow); continue; } if (my !== job) return;
        const h = SpotData.health(info?.surveys, Date.now()), g = !(h.year && !h.seen[p.fish]) && SpotMath.grid(d.lines, 100000); pic = keepPic(key, g ? picture(g, wants(p.fish, p.when, info?.clear)) : { none: true }); await new Promise(r => setTimeout(r, 15)); if (my !== job) return; }
      if (pic.none) unpaint(l.dow); else paint(l.dow, key, pic); legend(p); } }
  const colorSafe = () => color().catch(e => console.error('Fishing colors:', e));
  // A small key on the map. Tapping it opens the Where tab, to change the fish.
  const chip = el('button', { id: 'heatKey', className: 'heat-key', hidden: true, onclick: () => openHere() });
  function legend(p) { chip.hidden = !shown.size; if (!shown.size) return; chip.replaceChildren(el('b', { textContent: `${FISH[p.fish].name}, ${WHEN[p.when].label.toLowerCase()}` }), el('span', {}, 'Worst', el('i'), 'Best')); }
  App.layer({ id: 'fishheat', order: 64, on: false, label: 'Best fishing areas', sub: 'Zoom in on lakes. Green is best on each lake, red is worst', color: 'linear-gradient(90deg,#be201c,#fad63c,#088038)', fill: true,
    // It finds the lakes on screen through the lake outlines, so those have to be on too.
    show: () => { if (!layers.fishlakes) { layers.fishlakes = true; keep('layers', layers); App.applyLayers(); refresh(); } } });
  const everywhere = on => { layers.fishheat = on; keep('layers', layers); if (on && !layers.fishlakes) { layers.fishlakes = true; keep('layers', layers); App.applyLayers(); refresh(); } colorSafe(); };
  let soon; const later = () => { clearTimeout(soon); soon = setTimeout(() => (layers.fishheat || shown.size) && colorSafe(), 350); };
  App.on('ready', () => { document.body.append(chip); map.on('moveend', later); map.on('sourcedata', e => { if (e.sourceId === 'fishlakes' && layers.fishheat && e.isSourceLoaded) later(); }); later(); });
  App.on('layers', later); App.on('online', () => { failed.clear(); later(); });

  /* ---------- on the map ---------- */
  let now = null, turnNo = 0;   // the lake being shown: { lake, grid, year, health, fish, when, auto, found, marks }
  const wipe = () => { now?.marks.forEach(m => m.remove()); if (now) now.marks = []; };
  function clear() { wipe(); now = null; turnNo++; shut(); colorSafe(); }
  // Taps on the lake do nothing while its Where tab is open, so looking around the colors doesn't switch panels.
  App.tap(60, ({ at, point }) => !!now?.found && !!now.view?.isConnected && !$('sheet').hidden && App.lakeAt(point, at)?.dow === now.lake.dow);
  function mark(s, i) { const e = el('button', { className: 'spot', textContent: i + 1, ariaLabel: `Spot ${i + 1}: ${title(s)}, score ${s.score}` });
    e.onclick = ev => { ev.stopPropagation(); if (window.mapTool) window.mapTool.tap(s.at); else showSpot(i); }; return new maplibregl.Marker({ element: e }).setLngLat(s.at).addTo(map); }
  // Opens a sheet; where panels have a short size, brief() is what shows there.
  const show = (brief, ...kids) => window.panel ? window.panel({ brief }, ...kids) : open(...kids);
  // Room for the sheet: beside the map on wide screens, over the bottom of it on phones. Call these after the sheet is open.
  const wide = () => innerWidth >= 700, covered = () => wide() ? 0 : Math.max(0, map.getContainer().getBoundingClientRect().bottom - (window.sheetEdge ? sheetEdge() : $('sheet').getBoundingClientRect().top));
  function frame(at) { if (!at.length) return; const b = at.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(at[0], at[0])); setMode(watch != null ? 'on' : 'off');
    map.fitBounds(b, { padding: wide() ? { top: 100, bottom: 60, left: 440, right: 60 } : { top: 76, bottom: covered() + 24, left: 24, right: 24 }, maxZoom: 14.5, duration: 700 }); }
  function showSpot(i) { const s = now.found.spots[i], f = FISH[now.fish], name = `${f.name} spot ${i + 1}, ${now.lake.name}`, pick = n => { now.marks.forEach((m, k) => m.getElement().classList.toggle('on', k === n)); };
    pick(i); setPick(); setMode(watch != null ? 'on' : 'off'); const go = () => window.Guide ? btn('Guide me', () => Guide.to(s.at, name), 'go') : null;
    const rate = () => el('p', { className: 'sp-rate' }, 'Spot score ', el('b', { textContent: s.score }), ` out of 100, ${scoreWord(s.score)}`), head = now.view = el('h2', { textContent: `${i + 1}. ${title(s)}` });
    show(() => [el('h2', { textContent: `${i + 1}. ${title(s)}` }), rate(), el('p', { textContent: why(s) }), el('div', { className: 'btns' }, go(), btn('All spots', () => list()))],
      head, rate(), el('p', { className: 'mute', textContent: join([now.lake.name, f.name + ', ' + WHEN[now.when].label.toLowerCase(), fix && distance(miles(fix.at, s.at)) + ' from you'], ' · ') }), el('p', { textContent: why(s) }), rough() && el('p', { className: 'mute', textContent: rough() }),
      el('div', { className: 'btns' }, go(), btn('Save as pin', () => placePin({ at: s.at, name, note: `${title(s)}. ${WHEN[now.when].label}. Suggested from the depth map.` })), btn('All spots', () => list())),
      s.depth >= 28 && deepNote(), WHEN[now.when].ice && iceNote());
    map.easeTo({ center: s.at, zoom: Math.max(14, map.getZoom()), offset: wide() ? [200, 0] : [0, -Math.round(covered() / 2)] }); }
  const iceNote = () => el('p', { className: 'sp-ice', textContent: 'This app can’t tell if ice is safe. Check the thickness yourself as you go.' });
  const deepNote = () => el('p', { className: 'mute', textContent: 'Fish pulled up from about 30 ft or deeper often don’t survive release, so plan to keep what you catch.' });

  /* ---------- the panel ---------- */
  const opts = (kids, value, onchange, label) => { const s = el('select', { className: 'fs-pick', ariaLabel: label, onchange: () => onchange(s.value) }, ...kids); s.value = value; return s; };
  const opt = ([value, textContent]) => el('option', { value, textContent });
  const head = lake => App.lakeHead(lake, 'spots');
  async function start(lake) { wipe(); now = null; const my = ++turnNo, body = el('p', { textContent: 'Getting the lake’s depth map…' }); setPick(); open(...head(lake), body);
    const alive = () => my === turnNo && body.isConnected && !$('sheet').hidden;
    let d, info, ice, index; try { [d, info, ice, index] = await Promise.all([depths(lake.dow), lake.surveys().catch(() => null), App.ice(lake.at, lake.dow), App.lakeList().catch(() => null)]); }
    catch { if (alive()) body.replaceWith(el('p', { textContent: navigator.onLine ? 'Couldn’t reach the DNR’s depth maps.' : 'This lake’s depth map isn’t saved on this phone yet. Open this once with signal.' }), btn('Try again', () => start(lake))); return; }
    if (!alive()) return; body.textContent = 'Working out the best areas…'; await new Promise(r => setTimeout(r, 30)); if (!alive()) return;
    const grid = SpotMath.grid(d.lines); if (!grid) { body.textContent = d.lines.length ? 'The DNR’s depth map for this lake doesn’t have enough detail to rate it.' : 'The DNR hasn’t mapped the depths of this lake, so there’s nothing to rate it from.'; return; }
    const health = SpotData.health(info?.surveys, Date.now()), any = Object.values(health.seen).some(Boolean), auto = SpotData.season(new Date(), ice.ice), fits = k => (!any || health.seen[k]) && !(ice.ice && FISH[k].ice === false);
    now = { lake, grid, year: d.year, health, index, ice, auto, clear: info?.clear, when: auto, fish: pref('spots', {}).fish, marks: [] };
    if (!FISH[now.fish] || !fits(now.fish)) now.fish = fits('walleye') ? 'walleye' : Object.keys(FISH).filter(fits).sort((a, b) => health.fish[b] - health.fish[a])[0] || 'walleye';
    list(true); }
  async function list(redo) { if (!now) return; const my = ++turnNo, { lake, grid, health } = now, W = WHEN[now.when], here = Object.keys(FISH).filter(k => !W.ice || FISH[k].ice !== false), known = here.filter(k => health.seen[k]).sort((a, b) => health.fish[b] - health.fish[a]), other = here.filter(k => !health.seen[k]);
    const name = k => opt([k, FISH[k].name]), change = (k, v) => { now[k] = v; if (WHEN[now.when].ice && FISH[now.fish].ice === false) now.fish = 'walleye'; keep('spots', { fish: now.fish }); list(true); };
    const fish = opts(known.length ? [el('optgroup', { label: 'Caught in DNR surveys here' }, ...known.map(name)), other.length && el('optgroup', { label: 'Not in the surveys' }, ...other.map(name))].filter(Boolean) : other.map(name), now.fish, v => change('fish', v), 'Fish');
    const part = ice => el('optgroup', { label: ice ? 'Ice fishing' : 'Open water' }, ...Object.entries(WHEN).filter(([, w]) => !!w.ice === ice).map(([k, w]) => opt([k, w.label + (k === now.auto ? ' (now)' : '')])));
    const when = opts(W.ice ? [part(true), part(false)] : [part(false), part(true)], now.when, v => change('when', v), 'Part of the season');
    if (redo) { wipe(); let wind = null;
      if (!W.ice && now.when === now.auto && navigator.onLine) { if (now.wind === undefined) { const lakeNow = now, w = await windAt(lake.at).catch(() => null); lakeNow.wind = w; if (my !== turnNo || $('sheet').hidden) return; } wind = now.wind; }
      now.windUsed = wind; now.found = SpotMath.find(grid, { ...wants(now.fish, now.when, now.clear), wind }, 5); now.found.spots.forEach(s => { s.score = SpotMath.score(s.shape, health.fish[now.fish]); }); now.marks = now.found.spots.map(mark); colorSafe(); }
    now.marks.forEach(m => m.getElement().classList.remove('on'));
    const f = FISH[now.fish], { spots, range, shifted } = now.found, lure = window.Lures?.has(now.fish) ? Lures.view(now.fish, { ice: !!W.ice, date: midDate(now.when) }) : null, w = now.windUsed;
    const row = (s, i) => el('button', { className: 'sp-row', onclick: () => showSpot(i) }, el('b', { textContent: i + 1 }), el('span', {}, title(s), el('small', { textContent: why(s) })), el('em', { className: 'sp-score', ariaLabel: `Score ${s.score} out of 100` }, String(s.score), el('small', { textContent: scoreWord(s.score) })));
    // The same number Find a lake sorts by. Worked out here only when the lake isn't in that list.
    const whole = now.index?.score(lake.dow, now.fish, now.when) || SpotData.lakeScore(spots.map(s => s.score)), auto = now.when === now.auto, key = 'Green is the best of this lake, red is the worst.';
    const all = btn('Color every lake', () => { everywhere(!layers.fishheat); all.setAttribute('aria-pressed', !!layers.fishheat); }); all.setAttribute('aria-pressed', !!layers.fishheat);
    now.view = fish;
    show(() => [...head(lake), el('p', { className: 'mute', textContent: `${f.name}, ${W.label.toLowerCase()}. Greenest water is best.` }), W.ice && el('p', { className: 'mute sp-safe', textContent: 'This app can’t tell if ice is safe. Check it yourself.' }), ...(spots.length ? spots.slice(0, 3).map(row) : [el('p', { textContent: 'Nothing stands out for this fish here.' })])],
      ...head(lake), el('div', { className: 'sp-pick' }, fish, when), el('p', { className: 'mute', textContent: auto ? now.ice.text : `You picked ${W.label.toLowerCase()}. ${now.ice.text}` }),
      W.ice && iceNote(), el('p', {}, el('b', { textContent: `Lake score ${whole}, ${scoreWord(whole)}. ` }), key + ' Find the part you like and head for the greenest water there.'),
      shifted && spots.length ? el('p', { textContent: `This lake is shallower than ${f.name.toLowerCase()} usually like at this time, so the best areas are around its deepest water.` }) : null,
      spots.length ? el('h3', { textContent: 'Best spots' }) : el('p', { textContent: 'Nothing stands out for this fish here.' }),
      ...spots.map(row), rough() && el('p', { className: 'mute', textContent: rough() }),
      el('p', { className: 'sp-tip', textContent: (shifted ? '' : `At this time, look around ${Math.round(range[1])} to ${ft(range[2])} deep. `) + (W.ice ? f.tipIce : f.tip) }), w && w.mph >= 6 && el('p', { className: 'mute', textContent: `Wind now: ${Math.round(w.mph)} mph from the ${compass(w.from)}.` }),
      lure && el('details', {}, el('summary', { textContent: 'What to use' }), lure),
      el('div', { className: 'btns' }, all, btn('Find a lake', () => App.findLake()), btn('Clear colors', () => { everywhere(false); clear(); })),
      el('p', { className: 'mute', textContent: 'Colors compare places within one lake. Scores run 0 to 100 on the same scale for every lake, from the shape of the bottom and how this fish did in the DNR’s nets. Neither changes with the weather. For that, see When.' }),
      el('p', { className: 'mute', textContent: `These are educated guesses from the shape of the lake bottom and the usual habits of ${f.name.toLowerCase()}. The DNR’s surveys show what lives in the lake, not where it was caught.${now.year ? ` The depth map dates from ${now.year}, so check depths when you get there.` : ''}` }),
      el('p', { className: 'mute' }, 'Seasons and limits differ by fish and lake. ', el('a', { href: 'https://www.dnr.state.mn.us/regulations/fishing/index.html', target: '_blank', rel: 'noopener', textContent: 'DNR fishing rules' })));
    if (redo && !now.framed) fit(); }
  // Shows the whole lake in the room the panel leaves. When the panel is slid up or down it fits again, unless the map was moved by hand.
  function fit() { const g = now.grid; now.framed = true; frame([g.at(2 * g.W + 2), g.at((g.H - 2) * g.W - 3)]); }
  map.on('movestart', e => { if (e.originalEvent && now) now.moved = true; });
  let sized; new ResizeObserver(() => { clearTimeout(sized); sized = setTimeout(() => { if (now?.framed && !now.moved && now.view?.tagName === 'SELECT' && now.view.isConnected && !$('sheet').hidden) fit(); }, 300); }).observe($('sheet'));

  function openHere() { if (now?.found) return list(); const m = map.getCenter(), c = map.project(m); let lake = App.lakeAt?.(c, [m.lng, m.lat]);
    // Otherwise the biggest colored lake on screen.
    if (!lake) { const f = rendered({ layers: ['fishlakes-f'] }).filter(f => shown.has(f.properties.dow)).sort((a, b) => b.properties.acres - a.properties.acres)[0]; if (f) lake = App.lakeItem(f.properties, [m.lng, m.lat]); }
    if (lake) start(lake); else say('Zoom in and tap a lake, then tap Where.', 7000); }
  App.lakeTab({ id: 'spots', label: 'Where', order: 20, run: lake => now?.found && now.lake.dow === lake.dow ? list() : start(lake) });
  App.tool({ id: 'bSpots', label: 'Fish spots', order: 36, icon: '<path d="M12 21s6-6.200 6-11a6 6 0 0 0-12 0c0 4.800 6 11 6 11z"/><path d="M8.500 10c1.800-2.200 4-2.200 5.500 0l1.500-1v2l-1.500-1c-1.500 2.200-3.700 2.200-5.500 0z"/>',
    run: openHere });
}
