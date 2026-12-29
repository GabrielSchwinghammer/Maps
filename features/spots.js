'use strict';
/* "Where to fish": numbered spots on a lake for the fish you pick, on ice or open water. Opened from a lake's panel.
   Depth lines come from the DNR for the whole lake at once and are kept on the phone. features/spots-math.js picks the places;
   this file holds what each fish tends to like, and the words. The depths are common fishing advice, not measurements. Edit freely. */
{
  /* ---------- parts of the season ---------- */
  // from: first day (month-day). mid: a day in the middle, for features that want a date.
  const WHEN = { early: { label: 'Early ice', ice: true, from: '12-01', mid: '12-20' }, mid: { label: 'Midwinter', ice: true, from: '01-11', mid: '01-31' }, late: { label: 'Late ice', ice: true, from: '02-21', mid: '03-20' },
    spring: { label: 'Spring', from: '04-21', mid: '05-18' }, summer: { label: 'Summer', from: '06-16', mid: '07-31' }, fall: { label: 'Fall', from: '09-16', mid: '10-20' } };
  const today = () => { const d = new Date(), k = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    return k >= '12-01' || k < '01-11' ? 'early' : Object.keys(WHEN).filter(w => w !== 'early' && WHEN[w].from <= k).at(-1); };
  const midDate = w => { const y = new Date().getFullYear(); return w === today() ? new Date() : new Date(`${y}-${WHEN[w].mid}T12:00:00`); };

  /* ---------- what each fish likes ---------- */
  // How much each kind of place suits, 0 to 1.
  const EDGE = { hump: 1, point: .95, turn: .7, break: .75, slope: .35, flat: .25, hole: .25 };       // structure next to deep water
  const WEED = { hump: .75, point: .9, turn: .95, break: .8, slope: .6, flat: .75, hole: .1 };        // around the weed edge
  const BAY = { hump: .2, point: .5, turn: 1, break: .4, slope: .7, flat: .9, hole: .1 };             // shallow, protected water
  const DEEP = { hump: .5, point: .5, turn: .6, break: .4, slope: .4, flat: .65, hole: 1 };           // out over the basin
  const ROAM = { hump: .9, point: .7, turn: .6, break: .6, slope: .45, flat: .9, hole: .5 };          // flats and the edges of humps
  // Per season: [depth to start, best from, best to, depth to stop, in feet], then the places liked.
  // `codes` are the DNR survey's fish codes. `ice: false` leaves a fish out of ice fishing. `weeds` ties its depths to how clear the water is.
  const FISH = {
    walleye: { name: 'Walleye', codes: 'WAE WAS SAR', clarity: true, early: [[6, 10, 18, 28], EDGE], mid: [[14, 20, 32, 42], EDGE], late: [[10, 16, 28, 38], EDGE], spring: [[3, 6, 15, 22], EDGE], summer: [[10, 15, 28, 38], EDGE], fall: [[12, 18, 32, 45], EDGE],
      tipIce: 'Walleyes feed on edges at dawn and dusk, so start on the shallow side then and slide deeper in the middle of the day.', tip: 'Walleyes move up shallow at dawn, dusk and on windy or cloudy days, and slide down the edge in bright sun.' },
    pike: { name: 'Northern pike', codes: 'NOP SIP', weeds: true, early: [[2, 5, 12, 18], WEED], mid: [[4, 7, 16, 25], WEED], late: [[2, 4, 10, 16], BAY], spring: [[2, 3, 8, 14], BAY], summer: [[5, 8, 18, 28], WEED], fall: [[5, 9, 20, 30], WEED],
      tipIce: 'Set tip-ups at a few depths, from the weeds down the drop-off.', tip: 'Work along weed edges. Bigger pike often go deeper and cooler in midsummer.' },
    perch: { name: 'Yellow perch', codes: 'YEP', early: [[4, 8, 18, 28], WEED], mid: [[14, 20, 36, 46], ROAM], late: [[4, 8, 20, 30], ROAM], spring: [[2, 4, 12, 18], BAY], summer: [[7, 12, 25, 35], ROAM], fall: [[8, 15, 30, 40], ROAM],
      tipIce: 'Perch roam in schools near bottom, so keep moving until you find them.', tip: 'Perch stay close to bottom in schools. If you catch one, stay put.' },
    crappie: { name: 'Crappie', codes: 'BLC WHC CRP HCR', early: [[7, 12, 28, 38], DEEP], mid: [[14, 20, 36, 48], DEEP], late: [[5, 10, 25, 35], DEEP], spring: [[1, 3, 8, 13], BAY], summer: [[6, 10, 20, 28], WEED], fall: [[12, 20, 35, 45], DEEP],
      tipIce: 'Crappies often hang well above the bottom, so check the whole water column.', tip: 'In spring look for reeds and wood in warm bays. Later they hang off weed edges, often above the bottom.' },
    bluegill: { name: 'Sunfish and bluegill', codes: 'BLG PMK HSF GSF SUN LES', weeds: true, early: [[2, 6, 13, 20], WEED], mid: [[8, 13, 27, 34], DEEP], late: [[2, 5, 12, 20], BAY], spring: [[1, 2, 7, 11], BAY], summer: [[4, 7, 16, 23], WEED], fall: [[6, 11, 22, 30], WEED],
      tipIce: 'Look for weeds that are still green. As they die back, sunfish move out toward deeper water.', tip: 'Smaller sunfish stay shallow. Bigger ones are often out at the deep weed edge.' },
    bass: { name: 'Largemouth bass', codes: 'LMB', weeds: true, early: [[3, 6, 14, 22], WEED], mid: [[6, 10, 20, 28], WEED], late: [[3, 6, 15, 22], WEED], spring: [[1, 2, 8, 13], BAY], summer: [[3, 6, 16, 23], WEED], fall: [[4, 8, 18, 26], WEED],
      tipIce: 'Bass bite slowly under ice. Small baits near green weeds work best.', tip: 'Weeds, docks and reeds matter as much as depth. The depth map can’t show those.' },
    smallmouth: { name: 'Smallmouth bass', codes: 'SMB', early: [[12, 20, 35, 45], EDGE], mid: [[15, 24, 38, 48], EDGE], late: [[12, 20, 35, 45], EDGE], spring: [[2, 4, 12, 18], EDGE], summer: [[5, 9, 22, 32], EDGE], fall: [[10, 16, 32, 42], EDGE],
      tipIce: 'Smallmouth bunch up deep and barely move in winter.', tip: 'Smallmouth like rock and gravel. If the bottom here is mud, try the next spot.' },
    muskie: { name: 'Muskie', codes: 'MUE TME', ice: false, weeds: true, spring: [[2, 5, 13, 20], WEED], summer: [[4, 8, 18, 30], { ...WEED, hump: 1, point: 1 }], fall: [[6, 12, 28, 40], EDGE],
      tip: 'Low light and wind help. In fall, work the steeper edges close to deep water.' },
    laketrout: { name: 'Lake trout', codes: 'LAT SPT', early: [[25, 35, 65, 100], EDGE], mid: [[28, 40, 90, 130], EDGE], late: [[25, 35, 80, 120], EDGE], spring: [[5, 10, 35, 60], EDGE], summer: [[35, 50, 90, 130], EDGE], fall: [[10, 20, 50, 80], EDGE],
      tipIce: 'Lake trout use the whole water column, so fish from the bottom right up to the ice.', tip: 'They need cold water, so they’re deep in summer and can be shallow in spring.' },
    trout: { name: 'Stream trout', codes: 'RBT BNT BKT TIT', early: [[2, 5, 15, 25], WEED], mid: [[4, 8, 22, 32], WEED], late: [[2, 5, 18, 28], WEED], spring: [[2, 5, 15, 25], WEED], summer: [[12, 18, 35, 50], EDGE], fall: [[3, 6, 18, 30], WEED],
      tipIce: 'Trout cruise close to shore under ice, often just below it.', tip: 'Trout cruise. Early and late they’re near shore; in summer they go down to cooler water.' },
    whitefish: { name: 'Tullibee and whitefish', codes: 'TLC CIS LKW', early: [[22, 30, 50, 65], DEEP], mid: [[30, 48, 80, 100], DEEP], late: [[25, 38, 62, 80], DEEP], spring: [[10, 20, 50, 70], DEEP], summer: [[28, 38, 65, 90], DEEP], fall: [[5, 12, 40, 60], EDGE],
      tipIce: 'They school over deep water and hang well above the bottom.', tip: 'They need cold water with oxygen, so they hang over deep water in summer.' },
    eelpout: { name: 'Eelpout (burbot)', codes: 'BUB', early: [[18, 25, 50, 75], EDGE], mid: [[16, 24, 50, 75], EDGE], late: [[8, 14, 40, 60], EDGE], spring: [[25, 35, 70, 100], DEEP], summer: [[35, 45, 90, 130], DEEP], fall: [[25, 35, 65, 90], EDGE],
      tipIce: 'Eelpout feed after dark, right on the bottom. They come shallower late in winter.', tip: 'They hold in the deepest, coldest water once it warms up.' },
    catfish: { name: 'Catfish', codes: 'CCF FCF', early: [[12, 18, 40, 60], DEEP], mid: [[14, 20, 45, 65], DEEP], late: [[12, 18, 40, 60], DEEP], spring: [[2, 4, 14, 22], BAY], summer: [[4, 8, 20, 30], ROAM], fall: [[8, 14, 30, 45], DEEP],
      tipIce: 'Winter catfish pack into the deepest holes and hardly move.', tip: 'After dark they come up on flats to feed.' } };
  // Weeds and light reach deeper in clear water, so those fish do too. 10 ft is a middling lake; clear is how far down the DNR's disk could be seen.
  function wants(fish, when, clear) { const [range, like] = FISH[fish][when]; const m = clear > 0 && (FISH[fish].weeds || FISH[fish].clarity) ? Math.max(.75, Math.min(1.3, 1 + (clear - 10) * .03)) : 1; return { range: range.map(v => v * m), like }; }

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

  /* ---------- the score ---------- */
  // How good the place is for this fish, 0 to 100, on one scale for every lake: the shape of the bottom and how the fish did in the DNR's nets.
  // It says nothing about today. That is the Fish score on the When tab.
  const scoreWord = n => n >= 75 ? 'great' : n >= 60 ? 'good' : n >= 40 ? 'fair' : 'poor';
  function health(info, seenBefore) { const all = (info?.surveys || []).filter(s => s.fish.length), s = all.find(s => s.standard) || all[0], age = s ? (Date.now() - Date.parse(s.date)) / (365.25 * DAY) : null, out = {};
    for (const [k, f] of Object.entries(FISH)) { const mine = (s?.fish || []).filter(c => f.codes.split(' ').includes(c.species)), nets = [];
      // One net per kind of fish, the one that catches it best. Bass and muskie rarely end up in nets, so they count as caught but not rated.
      for (const code of new Set(mine.map(c => c.species))) { const best = App.bestNet(code), usual = mine.filter(c => c.species === code && /^Standard (gill|trap) nets$/.test(c.gear) && +(c.quartileCount || '').split('-')[1] > 0), c = best !== 0 && (usual.find(c => c.gear === best) || usual[0]), [lo, hi] = c ? c.quartileCount.split('-').map(Number) : [0, 0]; nets.push({ rate: c ? +c.CPUE || 0 : 0, lo, hi }); }
      const netted = nets.filter(x => x.hi > 0); out[k] = SpotMath.doing(netted.length ? netted : nets.length ? nets : seenBefore[k] ? [{ rate: 0, lo: 1, hi: 2 }] : [], age); }
    return { fish: out, year: s ? new Date(s.date).getUTCFullYear() : null, old: age > 10 }; }
  const rough = () => !now.health.year ? 'There’s no DNR fish survey for this lake, so scores are rough.' : now.health.old ? `The last full fish survey was in ${now.health.year}, so scores are less certain.` : '';
  const rated = found => { found.spots.forEach(s => { s.score = SpotMath.score(s.shape, now.health.fish[now.fish]); }); return found; };

  /* ---------- near one place ---------- */
  const NEAR = 400;   // metres, about a quarter mile
  const way = (a, b) => { const k = Math.cos(a[1] * Math.PI / 180); return compass((Math.atan2((b[0] - a[0]) * k, b[1] - a[1]) * 180 / Math.PI + 360) % 360); };
  const far = mi => mi < .38 ? (Math.max(50, Math.round(mi * 5280 / 50) * 50)).toLocaleString('en-US') + ' ft' : mi.toFixed(1) + ' mi';
  const fromHere = s => { const d = miles(now.near.at, s.at); return d * 5280 < 60 ? 'Right where you picked' : `${far(d)} ${way(now.near.at, s.at)} of ${now.near.gps ? 'you' : 'where you tapped'}`; };
  // at is where they tapped or stand. On land, such as at a house, the nearest water within half a mile is used.
  function goNear(at, gps) { const w = SpotMath.toWater(now.grid, at, gps ? 800 : 60); if (!w) { if (gps) say(`You’re too far from ${now.lake.name} for that. Tap the lake where you’d like to fish.`, 7000); return false; }
    now.near = { at, water: w, gps }; now.box = null; list(true); return true; }
  const watching = () => now?.found && now.view?.isConnected && !$('sheet').hidden;
  App.tap(60, ({ at }) => watching() && goNear(at, false));

  /* ---------- on the map ---------- */
  let now = null, turnNo = 0;   // the lake being shown: { lake, grid, year, info, fish, when, found, marks }
  const wipe = () => { now?.marks.forEach(m => m.remove()); now?.ring?.remove(); if (now) { now.marks = []; now.ring = null; } };
  function clear() { wipe(); now = null; turnNo++; shut(); }
  function mark(s, i) { const e = el('button', { className: 'spot', textContent: i + 1, ariaLabel: `Spot ${i + 1}: ${title(s)}, score ${s.score}` });
    e.onclick = ev => { ev.stopPropagation(); if (window.mapTool) window.mapTool.tap(s.at); else showSpot(i); }; return new maplibregl.Marker({ element: e }).setLngLat(s.at).addTo(map); }
  // Opens a sheet; where panels have a short size, brief() is what shows there.
  const show = (brief, ...kids) => window.panel ? window.panel({ brief }, ...kids) : open(...kids);
  // Room for the sheet: beside the map on wide screens, over the bottom of it on phones. Call these after the sheet is open.
  const wide = () => innerWidth >= 700, covered = () => wide() ? 0 : Math.max(0, map.getContainer().getBoundingClientRect().bottom - (window.sheetEdge ? sheetEdge() : $('sheet').getBoundingClientRect().top));
  function frame(at) { if (!at.length) return; const b = at.reduce((b, p) => b.extend(p), new maplibregl.LngLatBounds(at[0], at[0])); setMode(watch != null ? 'on' : 'off');
    map.fitBounds(b, { padding: wide() ? { top: 100, bottom: 60, left: 440, right: 60 } : { top: 45, bottom: covered() + 28, left: 36, right: 60 }, maxZoom: 14.5, duration: 700 }); }
  function showSpot(i) { const s = now.found.spots[i], f = FISH[now.fish], name = `${f.name} spot ${i + 1}, ${now.lake.name}`, pick = n => { now.marks.forEach((m, k) => m.getElement().classList.toggle('on', k === n)); };
    pick(i); setPick(); setMode(watch != null ? 'on' : 'off'); const go = () => window.Guide ? btn('Guide me', () => Guide.to(s.at, name), 'go') : null;
    const rate = () => el('p', { className: 'sp-rate' }, 'Spot score ', el('b', { textContent: s.score }), ` out of 100, ${scoreWord(s.score)}`), where = now.near && fromHere(s), head = now.view = el('h2', { textContent: `${i + 1}. ${title(s)}` });
    show(() => [el('h2', { textContent: `${i + 1}. ${title(s)}` }), rate(), el('p', { textContent: where || why(s) }), el('div', { className: 'btns' }, go(), btn('All spots', () => list()))],
      head, rate(), el('p', { className: 'mute', textContent: join([now.lake.name, f.name + ', ' + WHEN[now.when].label.toLowerCase(), !now.near?.gps && fix && distance(miles(fix.at, s.at)) + ' from you'], ' · ') }), where && el('p', { textContent: where + '.' }), el('p', { textContent: why(s) }), rough() && el('p', { className: 'mute', textContent: rough() }),
      el('div', { className: 'btns' }, go(), btn('Save as pin', () => placePin({ at: s.at, name, note: `${title(s)}. ${WHEN[now.when].label}. Suggested from the depth map.` })), btn('All spots', () => list())),
      s.depth >= 28 && deepNote(), WHEN[now.when].ice && iceNote());
    map.easeTo({ center: s.at, zoom: Math.max(14, map.getZoom()), offset: wide() ? [200, 0] : [0, -Math.round(covered() / 2)] }); }
  const iceNote = () => el('p', { className: 'sp-ice', textContent: 'This app can’t tell if ice is safe. Check the thickness yourself as you go.' });
  const deepNote = () => el('p', { className: 'mute', textContent: 'Fish pulled up from about 30 ft or deeper often don’t survive release, so plan to keep what you catch.' });

  /* ---------- the panel ---------- */
  const opts = (kids, value, onchange, label) => { const s = el('select', { className: 'fs-pick', ariaLabel: label, onchange: () => onchange(s.value) }, ...kids); s.value = value; return s; };
  const opt = ([value, textContent]) => el('option', { value, textContent });
  const head = lake => App.lakeHead(lake, 'spots');
  async function start(lake) { wipe(); const my = ++turnNo, body = el('p', { textContent: 'Getting the lake’s depth map…' }); setPick(); open(...head(lake), body);
    const alive = () => my === turnNo && body.isConnected && !$('sheet').hidden;
    let d, info; try { [d, info] = await Promise.all([depths(lake.dow), lake.surveys().catch(() => null)]); }
    catch { if (alive()) body.replaceWith(el('p', { textContent: navigator.onLine ? 'Couldn’t reach the DNR’s depth maps.' : 'This lake’s depth map isn’t saved on this phone yet. Open this once with signal.' }), btn('Try again', () => start(lake))); return; }
    if (!alive()) return; body.textContent = 'Working out spots…'; await new Promise(r => setTimeout(r, 30)); if (!alive()) return;
    const grid = SpotMath.grid(d.lines); if (!grid) { now = null; body.textContent = d.lines.length ? 'The DNR’s depth map for this lake doesn’t have enough detail to suggest spots.' : 'The DNR hasn’t mapped the depths of this lake, so there’s nothing to suggest spots from.'; return; }
    const saw = new Map(); for (const s of (info?.surveys || []).slice().reverse()) { const r = {}; for (const c of s.fish) r[c.species] = Math.max(r[c.species] || 0, +c.CPUE || 0); for (const k in r) saw.set(k, r[k] || saw.get(k) || .01); }   // the newest catch rate wins
    const rate = Object.fromEntries(Object.entries(FISH).map(([k, f]) => [k, Math.max(0, ...f.codes.split(' ').map(c => saw.get(c) || 0))]));
    const p = pref('spots', {}); now = { lake, grid, year: d.year, rate, health: health(info, rate), clear: info?.clear, when: today(), fish: p.fish, marks: [] };
    if (!FISH[now.fish] || (saw.size && !rate[now.fish])) now.fish = rate.walleye || !saw.size ? 'walleye' : Object.keys(FISH).sort((a, b) => rate[b] - rate[a])[0];
    if (WHEN[now.when].ice && FISH[now.fish].ice === false) now.fish = 'walleye';
    list(true); }
  async function list(redo) { if (!now) return; const my = ++turnNo, { lake, grid, rate } = now, W = WHEN[now.when], here = Object.keys(FISH).filter(k => !W.ice || FISH[k].ice !== false), known = here.filter(k => rate[k] > 0).sort((a, b) => rate[b] - rate[a]), other = here.filter(k => !rate[k]);
    const name = k => opt([k, FISH[k].name]), change = (k, v) => { now[k] = v; now.box = now.whole = null; if (WHEN[now.when].ice && FISH[now.fish].ice === false) now.fish = 'walleye'; keep('spots', { fish: now.fish, when: now.when }); list(true); };
    const fish = opts(known.length ? [el('optgroup', { label: 'Caught in DNR surveys here' }, ...known.map(name)), other.length && el('optgroup', { label: 'Not in the surveys' }, ...other.map(name))].filter(Boolean) : other.map(name), now.fish, v => change('fish', v), 'Fish');
    const mode = el('div', { className: 'btns sp-mode' }, ...[[true, 'Ice fishing'], [false, 'Open water']].map(([ice, label]) => { const b = btn(label, () => { if (!!W.ice !== ice) change('when', !!WHEN[today()].ice === ice ? today() : ice ? 'mid' : 'summer'); }); b.setAttribute('aria-pressed', !!W.ice === ice); return b; }));
    const when = opts(Object.entries(WHEN).filter(([, w]) => !!w.ice === !!W.ice).map(([k, w]) => opt([k, w.label + (k === today() ? ' (now)' : '')])), now.when, v => change('when', v), 'Part of the season');
    if (redo) { wipe(); let wind = null;
      if (!W.ice && now.when === today() && navigator.onLine) { if (now.wind === undefined) { const lakeNow = now, w = await windAt(lake.at).catch(() => null); lakeNow.wind = w; if (my !== turnNo || $('sheet').hidden) return; } wind = now.wind; }
      const want = { ...wants(now.fish, now.when, now.clear), wind }; now.windUsed = wind; now.better = false;
      if (now.near) { now.whole ||= rated(SpotMath.find(grid, want)); now.found = rated(SpotMath.find(grid, { ...want, near: { at: now.near.water, m: NEAR } }, 4));
        // Nothing much close by: add the closest place that is clearly better.
        const top = now.found.spots[0]?.score || 0; if (top < 45) { const b = now.whole.spots.filter(s => s.score >= top + 10).sort((p, q) => miles(now.near.at, p.at) - miles(now.near.at, q.at))[0]; if (b) { now.found.spots.push({ ...b, far: true }); now.better = true; } }
        now.ring = new maplibregl.Marker({ element: el('div', { className: 'sp-here' }) }).setLngLat(now.near.at).addTo(map); }
      else now.found = rated(SpotMath.find(grid, { ...want, box: now.box }));
      now.marks = now.found.spots.map(mark); }
    now.marks.forEach(m => m.getElement().classList.remove('on'));
    const f = FISH[now.fish], { spots, range, shifted } = now.found, lure = window.Lures?.has(now.fish) ? Lures.view(now.fish, { ice: !!W.ice, date: midDate(now.when) }) : null, w = now.windUsed;
    const view = () => { const b = map.getBounds(); now.box = [b.getWest(), b.getSouth(), b.getEast(), b.getNorth()]; list(true); };
    const row = (s, i) => el('button', { className: 'sp-row', onclick: () => showSpot(i) }, el('b', { textContent: i + 1 }), el('span', {}, title(s), now.near ? el('small', { className: 'sp-way', textContent: (s.far ? 'Closest better spot: ' : '') + fromHere(s) }) : null, el('small', { textContent: why(s) })), el('em', { className: 'sp-score', ariaLabel: `Score ${s.score} out of 100` }, String(s.score), el('small', { textContent: scoreWord(s.score) })));
    const close = spots.filter(s => !s.far), whole = () => btn('Whole lake', () => { now.near = now.box = null; list(true); }), nearMe = () => btn('Near me', () => { if (!fix) { if (startGps()) say('Looking for GPS. Try again in a moment.', 6000); return; } goNear(fix.at, true); });
    const intro = now.near ? (now.near.gps ? 'Best places in the water closest to you.' : 'Best places within a quarter mile of where you tapped.') + (now.better ? ' Nothing close by stands out, so the closest better spot is listed too.' : !close.length ? ' Nothing here suits this fish. Tap another part of the lake.' : close[0].score < 45 ? ' Nothing close by stands out.' : '') : 'Tap anywhere on the lake to see the best places near there.';
    now.view = mode;
    show(() => [...head(lake), el('p', { className: 'mute', textContent: `${f.name}, ${W.label.toLowerCase()}. ${now.near ? now.better ? 'Nothing close by stands out.' : 'Near ' + (now.near.gps ? 'you.' : 'where you tapped.') : 'Tap the lake for spots near there.'}` }), W.ice && el('p', { className: 'mute sp-safe', textContent: 'This app can’t tell if ice is safe. Check it yourself.' }), ...(spots.length ? spots.slice(0, 3).map(row) : [el('p', { textContent: 'Nothing stands out for this fish here.' })])],
      ...head(lake), mode, el('div', { className: 'sp-pick' }, fish, when),
      W.ice && iceNote(), el('p', { textContent: intro }), el('div', { className: 'btns' }, nearMe(), now.near ? whole() : null),
      shifted && spots.length ? el('p', { textContent: `This lake is shallower than ${f.name.toLowerCase()} usually like at this time, so these are around its deepest water.` }) : !spots.length && !now.near ? el('p', { textContent: 'Nothing stands out for this fish ' + (now.box ? 'in this part of the lake.' : 'here.') }) : null,
      ...spots.map(row), rough() && el('p', { className: 'mute', textContent: rough() }),
      el('p', { className: 'sp-tip', textContent: (shifted ? '' : `At this time, look around ${Math.round(range[1])} to ${ft(range[2])} deep. `) + (W.ice ? f.tipIce : f.tip) }), w && w.mph >= 6 && el('p', { className: 'mute', textContent: `Wind now: ${Math.round(w.mph)} mph from the ${compass(w.from)}.` }),
      lure && el('details', {}, el('summary', { textContent: 'What to use' }), lure),
      el('div', { className: 'btns' }, grid.acres > 3000 && !now.near ? btn(now.box ? 'Whole lake' : 'Only the area on screen', () => { if (now.box) { now.box = null; list(true); } else view(); }) : null, btn('Clear spots', clear)),
      el('p', { className: 'mute', textContent: 'Spot scores run 0 to 100 on the same scale for every lake. They combine the shape of the bottom with how this fish did in the DNR’s nets. They don’t change with the weather. For that, see When.' }),
      el('p', { className: 'mute', textContent: `These are educated guesses from the shape of the lake bottom and the usual habits of ${f.name.toLowerCase()}. The DNR’s surveys show what lives in the lake, not where it was caught.${now.year ? ` The depth map dates from ${now.year}, so check depths when you get there.` : ''}` }),
      el('p', { className: 'mute' }, 'Seasons and limits differ by fish and lake. ', el('a', { href: 'https://www.dnr.state.mn.us/regulations/fishing/index.html', target: '_blank', rel: 'noopener', textContent: 'DNR fishing rules' })));
    if (redo) frame([...spots.map(s => s.at), ...(now.near ? [now.near.at] : [])]); }

  App.lakeTab({ id: 'spots', label: 'Where', order: 20, run: lake => now?.found && now.lake.dow === lake.dow ? list() : start(lake) });
  App.tool({ id: 'bSpots', label: 'Fish spots', order: 36, icon: '<path d="M12 21s6-6.200 6-11a6 6 0 0 0-12 0c0 4.800 6 11 6 11z"/><path d="M8.500 10c1.800-2.200 4-2.200 5.500 0l1.500-1v2l-1.500-1c-1.500 2.200-3.700 2.200-5.500 0z"/>',
    run: () => { if (now?.found) return list(); const m = map.getCenter(), c = map.project(m), lake = App.lakeAt?.(c, [m.lng, m.lat]); if (lake) start(lake); else say('Zoom in and tap a lake, then tap Where.', 7000); } });
}
