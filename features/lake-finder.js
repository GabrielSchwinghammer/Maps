'use strict';
/* Find a lake: every lake with a DNR depth map and fish survey, best first for the fish you pick. The scores were worked out ahead of
   time by scripts/lake-scores.js and ship with the app in data/lakes.json, so the list opens at once and works with no signal. */
{
  const { FISH, WHEN } = SpotData, PAGE = 25; let loading;
  App.lakeList = () => loading ||= (async () => { const r = await fetch('data/lakes.json'); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(), F = j.fish, W = j.when;
    const lakes = j.lakes.map(([dow, name, county, acres, lon, lat, access, year, s]) => ({ dow, name, county, acres, at: [lon, lat], access, year, s })), by = new Map(lakes.map(l => [l.dow, l]));
    const of = (l, fish, when) => { const o = (F.indexOf(fish) * W.length + W.indexOf(when)) * 2; return +l.s.slice(o, o + 2) || 0; };
    return { lakes, of, score: (dow, fish, when) => { const l = by.get(String(dow)); return l && l.year ? of(l, fish, when) : 0; } }; })().catch(e => { loading = null; throw e; });
  const word = n => n >= 75 ? 'great' : n >= 60 ? 'good' : n >= 40 ? 'fair' : 'poor', hue = n => n >= 75 ? '#08703a' : n >= 60 ? '#4c7d1e' : n >= 40 ? '#9a6200' : '#b3261e';
  const want = pref('lakefinder', { fish: '', mi: 25, access: true }); let dots = [], count = PAGE;
  const undot = () => { dots.forEach(m => m.remove()); dots = []; };
  App.findLake = async function () { undot(); count = PAGE; const body = el('div', {}, el('p', { textContent: 'Getting the lake list…' })), title = () => el('h2', { textContent: 'Find a lake' }); setPick(); open(title(), body);
    const c = map.getCenter(), from = fix ? fix.at : [c.lng, c.lat]; let L, ice; try { [L, ice] = await Promise.all([App.lakeList(), App.ice(from)]); } catch { if (body.isConnected) body.replaceChildren(el('p', { textContent: 'Couldn’t load the lake list. Try again with signal.' }), btn('Try again', App.findLake)); return; }
    if (!body.isConnected || $('sheet').hidden) return; const when = SpotData.season(new Date(), ice.ice), able = Object.keys(FISH).filter(k => !ice.ice || FISH[k].ice !== false); if (want.fish && !able.includes(want.fish)) want.fish = '';
    const pick = (label, list, k) => { const s = el('select', { className: 'fs-pick', ariaLabel: label, onchange: () => { want[k] = k === 'mi' ? +s.value : s.value; keep('lakefinder', want); count = PAGE; draw(); } }, ...list.map(([value, textContent]) => el('option', { value, textContent }))); s.value = want[k]; return s; };
    const ramp = btn('Public access only', () => { want.access = !want.access; ramp.setAttribute('aria-pressed', want.access); keep('lakefinder', want); count = PAGE; draw(); }); ramp.setAttribute('aria-pressed', !!want.access);
    let list = [];
    const find = () => { list = L.lakes.filter(l => l.year && (!want.access || l.access)).map(l => { const mi = miles(from, l.at); if (want.mi && mi > want.mi) return null; let fish = want.fish, n = 0; if (fish) n = L.of(l, fish, when); else for (const k of able) { const v = L.of(l, k, when); if (v > n) { n = v; fish = k; } } return n ? { l, mi, fish, n } : null; }).filter(Boolean).sort((a, b) => b.n - a.n || a.mi - b.mi); };
    const go = r => { undot(); keep('spots', { fish: r.fish }); App.lakeItem({ dow: r.l.dow, name: r.l.name, acres: r.l.acres, county: r.l.county }, r.l.at).open('spots'); };
    const row = r => el('button', { className: 'trail-row', onclick: () => go(r) }, el('span', {}, r.l.name, el('small', { textContent: [`${r.mi.toFixed(r.mi < 10 ? 1 : 0)} mi`, r.l.county + ' County', r.l.acres.toLocaleString('en-US') + ' acres', !want.fish && 'best for ' + FISH[r.fish].name.toLowerCase(), new Date().getFullYear() - r.l.year > 10 && `last survey ${r.l.year}`].filter(Boolean).join(', ') })), el('em', { className: 'sp-score', ariaLabel: `Lake score ${r.n} out of 100` }, String(r.n), el('small', { textContent: word(r.n) })));
    const showAll = () => { undot(); shut(); const top = list.slice(0, 25); dots = top.map(r => { const e = el('button', { className: 'lf-dot', textContent: r.n, ariaLabel: `${r.l.name}, score ${r.n}` }); e.style.background = hue(r.n); e.onclick = ev => { ev.stopPropagation(); go(r); }; return new maplibregl.Marker({ element: e }).setLngLat(r.l.at).addTo(map); }).reverse();
      App.find.frame(top.map(r => [...r.l.at, ...r.l.at]).reduce(App.find.joinBox)); say('Tap a number to open that lake. Opening Find a lake again clears them.', 7000); };
    const whose = fix ? 'from you' : 'from the middle of the map', out = el('div');
    const none = () => el('p', { textContent: 'No lakes match. Try a longer distance or another fish.' });
    function draw() { find(); out.replaceChildren(...[list.length > 0 && el('div', { className: 'found-n' }, el('span', { className: 'mute', textContent: `${list.length.toLocaleString('en-US')} ${list.length === 1 ? 'lake' : 'lakes'}, best first` }), el('button', { className: 'mini', textContent: 'Show on map', onclick: showAll })), ...list.slice(0, count).map(row), list.length > count && btn('Show more', () => { count += PAGE; draw(); }), !list.length && none()].filter(Boolean)); redrawBrief(); }
    find();
    panel({ brief: () => [title(), el('p', { className: 'mute', textContent: `${want.fish ? FISH[want.fish].name : 'Any fish'}, ${WHEN[when].label.toLowerCase()}, ${want.mi ? `within ${want.mi} miles` : 'all of Minnesota'}. Swipe up to change.` }), ...(list.length ? list.slice(0, 3).map(row) : [none()])] }, title(),
      el('div', { className: 'sp-pick' }, pick('Fish', [['', 'Any fish'], ...able.map(k => [k, FISH[k].name])], 'fish'), pick('Distance', [[10, 'Within 10 miles'], [25, 'Within 25 miles'], [50, 'Within 50 miles'], [100, 'Within 100 miles'], [0, 'All of Minnesota']], 'mi')), el('div', { className: 'btns' }, ramp),
      el('p', { className: 'mute', textContent: `Scored for ${WHEN[when].label.toLowerCase()}. ${ice.text}${ice.ice ? ' That doesn’t mean the ice is safe.' : ''}` }), out,
      el('p', { className: 'mute', textContent: `A lake’s score is the average of its three best spots, from the shape of the bottom and how the fish did in the DNR’s nets. It’s an educated guess and leaves out the weather. Distances are straight line ${whose}. Lakes the DNR hasn’t both mapped and surveyed aren’t listed.` }),
      el('p', { className: 'mute', textContent: 'Public access means the state lists a launch on the lake. Some lakes are on reservations or have their own limits, so check the lake’s Rules tab.' })); draw(); };
  App.tool({ id: 'bLakes', label: 'Find a lake', order: 34, icon: '<circle cx="10.500" cy="10.500" r="7.500"/><path d="M16 16l5 5M6.500 10.500c2-2.600 4.500-2.600 6.200 0l1.800-1.200v2.400l-1.800-1.200c-1.700 2.600-4.200 2.600-6.200 0z"/>', run: () => App.findLake() });
}
