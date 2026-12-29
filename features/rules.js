'use strict';
/* Seasons, limits and other things to know before fishing or hunting at a spot.
   Lakes: statewide limits come from rules-data.js, and the lake's own rules, fish and invasive species come live from the DNR's LakeFinder.
   Land: deer dates and limits come live from the DNR's permit area map, and other seasons from rules-data.js.
   These are legal rules. Never show a limit past the end of its season year, and never guess: say it isn't known and link to the DNR. */
{
  const GIS = 'https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/', FINDER = 'https://maps.dnr.state.mn.us/cgi-bin/lakefinder/search.cgi?context=desktop&id=', SITE = 'https://www.dnr.state.mn.us/';
  const { fish: FISH, hunt: HUNT, lines: LINES, tribal: TRIBAL } = RULES, WEEK = 7 * DAY;
  const p = (t, className = '') => el('p', { className, textContent: t }), link = (t, href) => el('a', { href, target: '_blank', rel: 'noopener', textContent: t }), links = (...l) => el('p', { className: 'rl-links' }, ...l.map(([t, u]) => link(t, u)));
  const more = (title, kids) => el('details', {}, el('summary', { textContent: title }), ...kids.filter(Boolean));

  /* ---------- dates: plain yyyy-mm-dd in Minnesota time ---------- */
  const iso = t => new Date(t).toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }), today = () => iso(Date.now());
  const nice = d => new Date(d + 'T12:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'short', day: 'numeric', ...(d.slice(0, 4) === today().slice(0, 4) ? {} : { year: 'numeric' }) });
  // One line for a list of seasons: open now, opens later, or over.
  function when(seasons) { const t = today(); if (seasons === 'all') return { open: true, text: 'Open all year' }; const s = seasons.filter(Array.isArray).sort((a, b) => a[0] < b[0] ? -1 : 1), now = s.filter(x => x[0] <= t && x[1] >= t).sort((a, b) => a[1] < b[1] ? 1 : -1)[0], next = s.find(x => x[0] > t);
    return now ? { open: true, text: 'Open to ' + nice(now[1]) } : next ? { open: false, text: `Closed, opens ${nice(next[0])}` } : { open: false, text: s.length ? 'Closed, ended ' + nice(s.at(-1)[1]) : 'No open season' }; }
  const row = (name, seasons, ...lines) => { const w = seasons && when(seasons); return el('div', { className: 'rl-row' }, el('b', { textContent: name }), w ? el('span', { className: w.open ? 'rl-open' : 'rl-shut', textContent: w.text }) : null, ...lines.filter(Boolean).map(l => typeof l === 'string' ? el('div', { textContent: l }) : l)); };
  const current = set => today() >= set.from && today() <= set.to;
  const ended = (set, what, href) => [p(`The ${set.label} ${what} ended ${nice(set.to)}, so they’re hidden here. This app doesn’t have the new ones yet.`, 'warn'), links(['Current rules on the DNR site', href])];

  /* ---------- where a spot is ---------- */
  // Which side of a zone line a spot is on, and if it is close enough to the line that both sides should be shown.
  function side(name, at, byLat) { const { near, pts } = LINES[name], K = [69.17 * Math.cos(at[1] * Math.PI / 180), 69.05], a = byLat ? 1 : 0; let d = 1e9;
    for (let i = 1; i < pts.length; i++) { const [ax, ay, bx, by] = [0, 1].flatMap(k => pts[i - 1 + k].map((v, j) => (v - at[j]) * K[j])), L = (bx - ax) ** 2 + (by - ay) ** 2, t = Math.max(0, Math.min(1, -(ax * (bx - ax) + ay * (by - ay)) / L)); d = Math.min(d, Math.hypot(ax + t * (bx - ax), ay + t * (by - ay))); }
    const v = at[a], i = Math.max(1, Math.min(pts.length - 1, pts.findIndex(q => q[a] >= v) < 0 ? pts.length - 1 : pts.findIndex(q => q[a] >= v))), [q, r] = [pts[i - 1], pts[i]], f = Math.max(0, Math.min(1, (v - q[a]) / (r[a] - q[a]))), on = q[1 - a] + f * (r[1 - a] - q[1 - a]);
    return { past: at[1 - a] > on, near: d < near }; }   // past: north of an east-west line, or east of Highway 53
  function fishZones(at) { const e = side('h53', at, true), s = side('pike', at), ne = e.past && at[1] > 46.77; return { pike: [...((ne || e.near) ? ['ne'] : []), ...((!ne || e.near) && (s.past || s.near) ? ['nc'] : []), ...(!s.past || s.near ? ['s'] : [])], bass: e.near ? ['bn', 'bs'] : [ne ? 'bn' : 'bs'] }; }
  function duckZones(at) { const n = side('duckN', at), s = side('duckS', at); return [...(n.past || n.near ? ['N'] : []), ...((!n.past || n.near) && (s.past || s.near) ? ['C'] : []), ...(!s.past || s.near ? ['S'] : [])]; }
  const ZONE = { ne: 'Northeast zone', nc: 'North-central zone', s: 'Southern zone', bn: 'Northeast bass zone', bs: 'Rest of the state', bwca: 'Lakes entirely in the Boundary Waters', out: 'Lakes outside or partly outside the Boundary Waters', N: 'North zone', C: 'Central zone', S: 'South zone' };
  const reservation = at => TRIBAL.find(r => inside(at, r.g))?.n;

  /* The state's published rules for reservations are thin, so say what is known and who to ask. */
  function tribalNote(at, fishing) { const n = reservation(at); if (!n) return null; const red = n.startsWith('Red Lake'), leech = n.startsWith('Leech Lake');
    if (red) return el('div', { className: 'warn' }, el('b', { textContent: 'Red Lake Reservation. ' }), fishing ? 'Red Lake waters inside the reservation are closed to people who aren’t band members, unless the tribal council gives special permission.' : 'Don’t hunt here unless the Red Lake Nation has given you permission. State seasons and licenses don’t give you the right to.');
    return el('div', { className: 'warn' }, el('b', { textContent: `Inside the ${n}. ` }), `The state rules below are for people using a state license. The band sets its own rules for members${fishing ? '' : ', and tribal land needs its permission'}. Questions: ${leech ? 'Leech Lake Resource Management, 218-335-7400.' : 'ask the band.'} `, leech ? link('Leech Lake licenses', 'https://www.llojibwe.org/drm/license/fishinglicense.html') : null); }

  /* ---------- lakes ---------- */
  const words = html => { const d = new DOMParser().parseFromString(String(html).replace(/<li>/gi, ' • ').replace(/<br\s*\/?>/gi, ' '), 'text/html'); return clean(d.body.textContent); };
  async function finder(dow) { const r = await fetch(FINDER + encodeURIComponent(dow), { signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (j.status !== 'OK' && !('results' in j)) throw new Error(j.message || 'Unexpected reply');
    return (j.results || []).find(x => x.id === dow) || null; }
  async function launches(dow) { const u = new URL(GIS + 'struc_water_access_sites/FeatureServer/0/query'); Object.entries({ where: `dow_lake_id LIKE '${dow.slice(0, 6)}%'`, outFields: 'access_name,administrator,launch_type,ramp_surface,trailer_parking_spaces_non_ada,directions,alerts', outSR: 4326, geometryPrecision: 5, f: 'geojson' }).forEach(([k, v]) => u.searchParams.set(k, v));
    const r = await fetch(u.href, { signal: AbortSignal.timeout(25000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (!j.features) throw new Error('Unexpected reply');
    return j.features.filter(f => f.geometry).map(f => ({ at: f.geometry.coordinates, ...f.properties })); }
  // Bays and basins have their own numbers. Rules and launches are sometimes listed only under the whole lake's number, which ends in 00.
  async function loadLake(dow) { if (!/^\d{8}$/.test(dow)) return { t: Date.now(), found: false, special: [] }; const k = 'lakerules-' + dow, old = await get('kv', k).catch(() => null);
    if (old && (!navigator.onLine || (Date.now() - old.t < WEEK && old.season === today().slice(0, 7)))) return old;
    try { const whole = dow.slice(0, 6) + '00', [a, b, l] = await Promise.all([finder(dow), whole === dow ? null : finder(whole), launches(dow).catch(() => old?.launches || null)]);
      const has = a?.specialFishingRegs?.length ? a : b, d = { t: Date.now(), season: today().slice(0, 7), found: !!(a || b), border: a?.border || b?.border || '', launches: l,
        fish: [...new Set([a, b].flatMap(x => (x?.fishSpecies || []).flatMap(s => s.split(',').map(clean))).filter(Boolean))], pests: [...new Set([a, b].flatMap(x => x?.invasiveSpecies || []))],
        special: (has?.specialFishingRegs || []).map(s => ({ where: words(s.location || ''), regs: s.regs.map(r => ({ fish: (r.species || []).filter(Boolean), text: words(r.text) })) })), whole: has === b && !!b };
      await put('kv', k, d).catch(() => {}); return d;
    } catch (e) { if (old) return old; throw e; } }

  // The DNR sometimes leaves last season's dates on a lake's rule. If its dates have all passed and began before this season year, the rule isn't current.
  // One that ended earlier this season year is still shown, since its own words say when it applied.
  function over(text) { const all = [...text.matchAll(/(\bthrough|\bto|\buntil|-|–)?\s*([A-Z][a-z]{2})[a-z]*\.? (\d{1,2}), (\d{4})/g)].map(m => ({ end: !!m[1], d: `${m[4]}-${String(MONTH.indexOf(m[2].toLowerCase()) + 1).padStart(2, '0')}-${m[3].padStart(2, '0')}` })).sort((a, b) => a.d < b.d ? -1 : 1), last = all.at(-1); const start = today() <= FISH.to ? FISH.from : FISH.to;
    return last?.end && last.d < today() && all[0].d < start ? last.d : ''; }

  // Our limit rows, and the LakeFinder fish names each one covers.
  const COVERS = [[/walleye|sauger/i, /walleye|sauger/], [/northern pike/i, /northern pike/], [/tiger/i, /tiger muskellunge/], [/^muskellunge/i, /^muskellunge/], [/largemouth/i, /largemouth/], [/smallmouth/i, /smallmouth/], [/crappie/i, /crappie/], [/sunfish/i, /sunfish|bluegill|pumpkinseed|warmouth/], [/rock bass/i, /rock bass/], [/white bass|white and yellow bass/i, /white bass|yellow bass/], [/channel catfish/i, /channel catfish/], [/flathead/i, /flathead/], [/^perch|yellow perch/i, /yellow perch/], [/whitefish/i, /whitefish/], [/cisco|tullibee/i, /cisco|tullibee/], [/burbot/i, /burbot/], [/bullhead/i, /bullhead/], [/lake trout/i, /lake trout/], [/brook, brown|stream trout/i, /brook trout|brown trout|rainbow trout|splake/], [/sturgeon/i, /sturgeon/], [/^gar\b/i, /\bgar\b/], [/smelt/i, /smelt/], [/bowfin|carp/i, /bowfin|carp|buffalo|sucker|redhorse|drum/], [/eel/i, /american eel/], [/paddlefish/i, /paddlefish/]];
  const lives = (name, list) => COVERS.some(([ours, theirs]) => ours.test(name) && list.some(f => theirs.test(f)));
  const same = (a, b) => COVERS.some(([ours]) => ours.test(a) && ours.test(b));
  const FIRST = [/walleye/i, /northern/i, /muskellunge/i, /largemouth/i, /smallmouth/i, /crappie/i, /sunfish/i, /perch/i];
  const rank = n => { const i = FIRST.findIndex(r => r.test(n)); return i < 0 ? 99 : i; };

  // Rows for the same fish and area become one entry with several seasons.
  function fishRows(list, special, split) { const by = new Map(); list.forEach(r => { const k = r[1] + '|' + r[0] + '|' + (r[4] || ''); by.set(k, [...(by.get(k) || []), r]); }); const t = today();
    return [...by.values()].map(l => { const [z, name, , , where] = l[0], live = l.filter(r => r[2] === 'all' || (Array.isArray(r[2]) && r[2][1] >= t)), show = live.length ? live : l.slice(-1), own = special.some(s => s.regs.some(r => !over(r.text) && r.fish.some(f => same(f, name))));
      const limits = [...new Set(show.map(r => (show.length > 1 && r[2] !== 'all' && new Set(show.map(x => String(x[2]))).size > 1 ? `${nice(r[2][0])} to ${nice(r[2][1])}: ` : '') + r[3]))];
      // Catch and release isn't an open season to someone who wants to keep fish.
      const keep = l.filter(r => !/^catch-and-release/i.test(r[3])), seasons = l.some(r => r[2] === 'all') ? 'all' : keep.map(r => r[2]), w = seasons === 'all' ? null : when(seasons), free = l.find(r => /^catch-and-release/i.test(r[3]) && (r[2] === 'all' || (r[2][0] <= t && r[2][1] >= t)));
      return { rank: rank(name), n: el('div', { className: 'rl-row' }, el('b', { textContent: name }), free && !w?.open ? el('span', { className: 'rl-shut', textContent: 'Catch and release only' + (free[2] === 'all' ? '' : ' to ' + nice(free[2][1])) }) : el('span', { className: (seasons === 'all' || w.open) ? 'rl-open' : 'rl-shut', textContent: seasons === 'all' ? 'Open all year' : w.text }),
        (z !== 'bs' || split) && (ZONE[z] || where) ? el('div', { className: 'mute', textContent: ZONE[z] || where }) : null, own ? el('div', { className: 'rl-own', textContent: 'This lake has its own rule, listed above. It wins where the two differ.' }) : null, ...limits.map(x => el('div', { textContent: x }))) }; }).sort((a, b) => a.rank - b.rank).map(x => x.n); }

  function lakeLimits(d, at, item) { const name = item.name.replace(/ lake$/i, '').replace(/\s*\(.*\)/, ''), z = fishZones(at); let near = false;
    if (d.border) { const all = FISH.border[d.border] || [], mine = r => !r[4] || /^all waters/i.test(r[4]) || r[4].toLowerCase().includes(name.toLowerCase());
      const list = all.filter(r => mine(r) || (/^all except listed/i.test(r[4]) && !all.some(o => o !== r && o[1] === r[1] && !/^all /i.test(o[4] || '') && mine(o)))), rows = list.length > 3 && d.border !== 'wi' ? list : all;
      return [p('This is a border water with its own seasons and limits, shown here. If you fish the other side, check that state’s or province’s rules too.'), ...fishRows(rows, d.special)]; }
    const zone = r => !r[0] || (r[0] === 'ne' || r[0] === 'nc' || r[0] === 's' ? z.pike : r[0][0] === 'b' && r[0] !== 'bwca' ? z.bass : ['bwca', 'out']).includes(r[0]);
    if (item.county === 'St. Louis' && /^(pelican|ash)$/i.test(name)) z.bass = ['bn']; near = z.pike.length > 1 || z.bass.length > 1;
    const all = [...FISH.inland, ...FISH.trout].filter(zone), here = d.fish.length ? all.filter(r => lives(r[1], d.fish)) : all.filter(r => rank(r[1]) < 99), rest = all.filter(r => !here.includes(r));
    return [near && p('This lake is close to a line between two zones, so both are shown. Check the DNR’s zone map to see which side it’s on.', 'warn'), !d.fish.length && p('The DNR lists no fish for this lake, so these are the common ones.', 'mute'), ...fishRows(here, d.special, near), rest.length ? more('Fish not listed for this lake', fishRows(rest, d.special, near)) : null].filter(Boolean); }

  const launch = l => el('div', { className: 'rl-row' }, el('b', { textContent: clean(l.access_name).replace(/ Public Water Access Site$/i, '') }), el('div', { textContent: [clean(l.launch_type), clean(l.ramp_surface).toLowerCase(), +l.trailer_parking_spaces_non_ada ? l.trailer_parking_spaces_non_ada + ' trailer spots' : '', clean(l.administrator)].filter(x => x && !/^(none|unknown)$/i.test(x)).join(', ') }), clean(l.alerts) ? el('div', { className: 'warn', textContent: clean(l.alerts) }) : null, clean(l.directions) ? el('div', { className: 'mute', textContent: clean(l.directions) }) : null, el('div', { className: 'btns' }, directions(l.at)));

  App.action('lakeinfo', item => { const body = el('div'), box = el('section', { className: 'rl' }, el('h3', { textContent: 'Fishing rules' }), body), FISHREGS = SITE + 'regulations/fishing/index.html';
    const fill = async () => { body.replaceChildren(p('Getting this lake’s rules…')); let d = null; const dow = String(item.dow || ''); try { d = await loadLake(dow); } catch {}
      const note = tribalNote(item.at, true), out = [note], ok = current(FISH), stale = d && d.t < Date.parse(FISH.from) || d && !ok && iso(d.t) <= FISH.to;
      if (note && reservation(item.at).startsWith('Red Lake')) { body.replaceChildren(note, links(['Red Lake rules on the DNR site', FISHREGS])); return; }
      if (dow === '16000100') { body.replaceChildren(p('Lake Superior has its own seasons and limits, which this app doesn’t carry.'), links(['Lake Superior fishing rules', SITE + 'fishing/regs.html?topic=superior&section=limits'])); return; }
      if (!d || !d.found || stale) out.push(p(!d || stale ? 'Couldn’t check if this lake has its own special limits. Don’t rely on the statewide limits alone until you’ve checked.' : 'The DNR’s lake pages don’t list this one, so this app can’t tell if it has its own rules.', 'warn'), !d || stale ? btn('Try again', fill) : null);
      else if (d.special.length) out.push(el('div', { className: 'rl-special' }, el('b', { textContent: 'Special rules on this lake' }), ...d.special.flatMap(s => [s.where && s.where.length <= 70 && el('div', { className: 'mute', textContent: s.where }), ...s.regs.map(r => { const old = over(r.text); return el('div', {}, r.fish.length ? el('b', { textContent: r.fish.join(' and ') + ': ' }) : null, old ? `The DNR’s rule for this lake has dates that ended ${nice(old)}, so it isn’t shown. Check the DNR for the current one.` : r.text); }), s.where.length > 70 && more('Where these rules apply', [p(s.where)])]).filter(Boolean)));
      else out.push(p('No special limits listed for this lake. ' + (d.border ? 'Border water limits apply.' : 'Statewide limits apply.')));
      const info = d || { special: [], fish: [], border: '', pests: [], launches: null };
      if (!ok) out.push(...ended(FISH, 'fishing seasons and limits', FISHREGS));
      else out.push(more('Seasons and limits by fish', lakeLimits(info, item.at, item)));
      out.push(more('License, lines and hours', [p('Everyone 16 to 89 who lives in Minnesota needs a fishing license. Visitors need one too, except those 15 and younger with a licensed parent or guardian.'), p('Trout lakes: most people 18 to 64 also need a trout stamp, can use one line only, and can fish from an hour before sunrise to 11 p.m.'), !info.border && p('Other lakes: one line in open water, two through the ice.'), links(['Buy a license', SITE + 'licenses/online-sales.html'], ['License rules', SITE + 'fishing/regs.html?topic=general&section=requirements'], ['Spring spawning closures', SITE + 'regulations/fishing/fishing-seasonal-closures.html'])]));
      if (info.launches) out.push(info.launches.length ? more(`Boat launches (${info.launches.length})`, info.launches.map(launch)) : p('No public boat launch listed for this lake.'));
      if (d?.found) out.push(more(d.pests.length ? `Invasive species (${d.pests.length}) and eating fish` : 'Invasive species and eating fish', [p(d.pests.length ? 'Found here: ' + d.pests.join(', ') + '.' : 'None listed for this lake.'), p('Before you leave any lake: clean off plants, drain all water with the plug out, and put unwanted bait in the trash.'), links(['How much fish is safe to eat from here', SITE + 'lakefind/fca/report.html?downum=' + dow])]));
      out.push(el('p', { className: 'mute' }, `${ok ? `Limits are for ${nice(FISH.from)} to ${nice(FISH.to)}. ` : ''}${d ? `Lake rules checked ${nice(iso(d.t))}. ` : ''}`, link('Official DNR fishing rules', FISHREGS)));
      body.replaceChildren(...out.filter(Boolean)); };
    fill(); return box; });

  /* ---------- hunting areas, kept on the phone for the whole state ---------- */
  const AREAS = { deer: { url: GIS + 'bdry_deer_permit_areas/FeatureServer/0', fields: 'dpa,designatio,archery,firearma,firearmb,youth,earlyantle,muzzleload,lateseason,specialreg,disemgmt,disesamp,effperiod', simplify: 0.0005 }, bear: { url: GIS + 'bdry_bear_permit_areas/FeatureServer/0', fields: 'bmu_label', simplify: 0.0005 }, fur: { url: GIS + 'bdry_north_south_furbearer_zones/FeatureServer/0', fields: 'name', simplify: 0.001 } };
  const held = {}, MONTH = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  // "July 2026 - June 2027" gives the last day of June 2027.
  const lastDay = s => { const m = /([A-Za-z]{3})[a-z]*\.? (\d{4})\s*$/.exec(clean(s)), i = m && MONTH.indexOf(m[1].toLowerCase()); return m && i >= 0 ? new Date(Date.UTC(+m[2], i + 1, 0)).toISOString().slice(0, 10) : ''; };
  const deerCurrent = f => today() <= lastDay(f.properties.effperiod);
  function area(k) { return held[k] ||= (async () => { const key = 'huntareas-' + k, old = await get('kv', key).catch(() => null), good = old && (k !== 'deer' || old.f.some(deerCurrent));
    if (old && (!navigator.onLine || (good && Date.now() - old.t < 30 * DAY) || Date.now() - old.t < DAY)) return old;
    try { const f = (await download(AREAS[k])).filter(x => x.geometry); if (!f.length) throw new Error('Empty list'); f.forEach(x => x.box = boxOf(x.geometry)); const d = { t: Date.now(), f }; await put('kv', key, d).catch(() => {}); return d; } catch (e) { if (old) return old; throw e; } })().catch(e => { delete held[k]; throw e; }); }
  // The area at a spot, and any other within about 500 feet, since outlines are slightly rounded.
  function find(d, at) { const hit = q => d.f.find(f => q[0] >= f.box[0] && q[0] <= f.box[2] && q[1] >= f.box[1] && q[1] <= f.box[3] && inside(q, f.geometry)), main = hit(at), x = .002, y = .0014; return { main, next: [...new Set([[x, 0], [-x, 0], [0, y], [0, -y]].map(([a, b]) => hit([at[0] + a, at[1] + b])).filter(f => f && f !== main))] }; }

  // "Nov. 7 to Nov. 22, 2026". Anything else, such as a missing year, is not turned into dates.
  function span(s) { const m = /^([A-Za-z]{3})[a-z]*\.? (\d+) to ([A-Za-z]{3})[a-z]*\.? (\d+), (\d{4})$/.exec(clean(s)); if (!m) return null; const mo = x => String(MONTH.indexOf(x.toLowerCase()) + 1).padStart(2, '0'), d = (a, b) => `${m[5]}-${mo(a)}-${b.padStart(2, '0')}`; return [d(m[1], m[2]), d(m[3], m[4])]; }
  const none = s => !clean(s) || /^n\/a$/i.test(clean(s));
  function bag(t) { const m = /\((\d+)\)/.exec(t), s = clean(t).replace(/\s*\(\d+\)/, '');
    return /bucks only/i.test(s) ? 'One deer, and it must be a legal buck (an antler at least 3 inches long).' : /lottery/i.test(s) ? `One deer. In the firearm and muzzleloader seasons it must be a legal buck, unless you drew an antlerless permit for this area${m ? ` (${(+m[1]).toLocaleString('en-US')} offered)` : ''}. Archery and youth hunters can take either sex.` : /either sex/i.test(s) ? 'One deer, buck or doe.' : /^(two|three|five)-deer/i.test(s) ? `Up to ${s.split('-')[0].toLowerCase()} deer. ` + (/^five/i.test(s) ? 'How many can be bucks depends on the area, so check the DNR.' : 'Only one can be a buck. Extra deer need bonus permits.') : s; }
  function deer(f) { const d = f.properties; if (!deerCurrent(f)) return [p(`The DNR’s map still shows rules for ${clean(d.effperiod) || 'an earlier year'}, so deer seasons and limits are hidden.`, 'warn')];
    const S = [['Archery', d.archery], ['Youth', d.youth], ['Early antlerless', d.earlyantle], ['Firearms', d.firearma], ['Late southeast firearms', d.firearmb], ['Muzzleloader', d.muzzleload], ['Late CWD hunt', d.lateseason]].filter(x => !none(x[1])), notes = [d.disemgmt, d.disesamp].map(clean).filter(x => x && !/^optional/i.test(x)), special = none(d.specialreg) ? '' : clean(d.specialreg);
    return [p('Limit: ' + bag(d.designatio)), p('Statewide, no more than five deer a year.'), ...S.map(([n, s]) => { const w = span(s); return row(n, w && [w], w ? `${nice(w[0])} to ${nice(w[1])}` : `The DNR’s map says “${clean(s)}”, but not clearly enough to trust. Check the DNR’s deer page.`); }), ...notes.map(x => p(x + '.')), special && p(special)].filter(Boolean); }

  const clock = t => new Date(t).toLocaleTimeString('en-US', { timeZone: 'America/Chicago', hour: 'numeric', minute: '2-digit' });
  function hours(at) { const s = SunCalc.getTimes(new Date(), at[1], at[0]), h = 18e5; if (isNaN(s.sunrise)) return []; const a = clock(+s.sunrise - h), b = clock(+s.sunset), c = clock(+s.sunset + h);
    return [facts([['Deer and bear', `${a} to ${c}`], ['Small game, turkey, ducks and geese', `${a} to ${b}`], ['Pheasant', `9:00 AM to ${b}`]]), p('Worked out for this spot today, and could be a minute or two off the DNR’s table. Most hunting runs from half an hour before sunrise to sunset. Deer and bear run half an hour past sunset. Early teal starts at sunrise. Coyotes and night raccoon hunting have other rules.', 'mute')]; }

  const others = (zones, fur) => HUNT.list.filter(h => (!h.z || zones.includes(h.z)) && (!h.f || !fur || h.f === fur));
  const huntRow = (h, tag) => row(h.n + (tag ? `, ${tag}` : ''), h.s === 'all' ? 'all' : h.s.map(x => x.slice(0, 2)), h.s === 'all' ? null : h.s.map(x => `${x[2] ? x[2] + ': ' : ''}${nice(x[0])} to ${nice(x[1])}`).join('; '), h.k === 'duck' ? HUNT.duck + ' ' + HUNT.scaup[h.z] : h.k === 'goose' ? HUNT.goose : h.lim);

  // One section with everything about hunting at a spot.
  function hunting(at) { const body = el('div'), REGS = SITE + 'regulations/hunting/index.html';
    const fill = async () => { body.replaceChildren(p('Getting the hunting areas for this spot…')); const [D, B, F] = await Promise.all(['deer', 'bear', 'fur'].map(k => area(k).then(d => ({ ...find(d, at), t: d.t }), () => null))), ok = current(HUNT), out = [tribalNote(at, false)]; if (reservation(at)?.startsWith('Red Lake')) { body.replaceChildren(out[0], links(['Official DNR hunting rules', REGS])); return; }
      const dm = D?.main, bm = B?.main, bl = clean(bm?.properties.bmu_label), fur = /^(North|South)/.exec(clean(F?.main?.properties.name))?.[1], zones = duckZones(at);
      const bearArea = !bm ? '' : /^\d/.test(bl) ? 'bear area ' + bl : /no quota/i.test(bl) ? 'bear no-quota area' : '';
      if (!D || !B) out.push(p('Couldn’t reach the DNR’s map of permit areas.', 'warn'), btn('Try again', fill));
      else out.push(p([dm ? 'Deer permit area ' + dm.properties.dpa : 'No deer permit area found', bearArea].filter(Boolean).join(', ') + '.', 'rl-area'));
      const next = [...(D?.next || []).map(f => 'deer area ' + f.properties.dpa), ...(B?.next || []).map(f => /^\d/.test(f.properties.bmu_label) ? 'bear area ' + f.properties.bmu_label : clean(f.properties.bmu_label))]; if (next.length) out.push(p(`Very close to the line with ${next.join(' and ')}. Check which side you’re on.`, 'warn'));
      if (ok) { const list = others(zones, fur), open = list.filter(h => when(h.s === 'all' ? 'all' : h.s).open), deerOpen = dm && deerCurrent(dm) ? [['archery', dm.properties.archery], ['youth', dm.properties.youth], ['antlerless', dm.properties.earlyantle], ['firearms', dm.properties.firearma], ['firearms', dm.properties.firearmb], ['muzzleloader', dm.properties.muzzleload], ['CWD hunt', dm.properties.lateseason]].filter(x => { const w = span(x[1]); return w && when([w]).open; }).map(x => x[0]) : [];
        const names = [...(deerOpen.length ? [`deer (${deerOpen.join(', ')})`] : []), ...(bearArea && when(HUNT.bear.s).open ? ['bear'] : []), ...new Set(open.map(h => h.n.startsWith('Hungarian') ? h.n : h.n.charAt(0).toLowerCase() + h.n.slice(1)))];
        out.push(p('In season today: ' + (names.length ? names.join('; ') : 'nothing listed here') + '.')); }
      if (dm) out.push(more('Deer', deer(dm)));
      if (ok) { if (bearArea) out.push(more('Bear', [row('Bear', HUNT.bear.s, `${nice(HUNT.bear.s[0][0])} to ${nice(HUNT.bear.s[0][1])}`, HUNT.bear.lim), p(/^\d/.test(bl) ? 'This area has a set number of licenses, given out by lottery each spring.' : 'Licenses here are sold without a lottery.')]));
        const list = others(zones, fur), split = zones.length > 1, tag = h => h.z && split ? ZONE[h.z] : h.f && !fur ? h.f + ' furbearer zone' : '', rows = list.map(h => [when(h.s === 'all' ? 'all' : h.s).open, h]).sort((a, b) => b[0] - a[0]).map(([, h]) => huntRow(h, tag(h)));
        out.push(more('Small game, birds and furbearers', [split && p('This spot is near a waterfowl zone line, so both zones are shown. Check the DNR’s zone map.', 'warn'), ...rows, p(`Ducks and geese: this is the ${zones.map(z => ZONE[z]).join(' or ')}.`, 'mute')])); }
      else out.push(...ended(HUNT, 'hunting seasons and limits', REGS));
      out.push(more('Shooting hours today', hours(at)));
      out.push(more('License and blaze orange', [p('Deer, bear and turkey each need their own license. Small game needs a small game license at 16 and older. Coyotes don’t need one.'), p('Stamps: pheasant and state waterfowl stamps for most hunters 18 to 64, and a federal duck stamp for waterfowl at 16 and older.'), p('Any firearms or muzzleloader deer season: everyone hunting or trapping, with few exceptions, wears a blaze orange or pink cap and outer layer above the waist.'), p('Small game the rest of the year: at least one blaze orange or pink piece above the waist. Turkey, ducks, geese and other migratory birds, raccoons and predators are exempt.'), p('Ground blinds on public land need blaze orange on them for deer.'), p('Private land: ask first, posted or not.'), links(['Buy a license', SITE + 'licenses/online-sales.html'], ['License rules', SITE + 'licenses/hunting/index.html'])]));
      out.push(el('p', { className: 'mute' }, `${ok ? `Seasons are for ${HUNT.label}. ` : ''}${D ? `Permit areas checked ${nice(iso(D.t))}. ` : ''}Counties, cities, refuges and posted land can have their own rules. `, link('Official DNR hunting rules', REGS)));
      body.replaceChildren(...out.filter(Boolean)); };
    fill(); return body; }
  App.action('land', i => i.place?.hunt?.id === 'closed' ? null : el('section', { className: 'rl' }, el('h3', { textContent: 'Hunting rules here' }), hunting(i.at)));
  const show = (...kids) => typeof panel === 'function' ? panel({ short: false }, ...kids) : open(...kids);   // full height, once panels can slide
  App.action('parcel', i => btn('Hunting rules', () => { setPick(); show(el('h2', { textContent: 'Hunting rules here' }), p('The app can’t tell you if this land is open to hunting. On private land you need the owner’s OK.', 'mute'), el('section', { className: 'rl' }, hunting(i.at))); }));

  window.Rules = { fishZones, duckZones, reservation, when, span, bag, lastDay, loadLake, over };   // for tests
}
