'use strict';
/* Spring runs: when fish head up rivers to spawn. It stays out of the way: a line in the Fish panel from mid March to early June, and
   a small button at the bottom the rest of the year. The water temperature is a guess from the past week's air temperature, which small
   rivers follow closely in spring. Walleye 42 to 50 °F and smelt in the upper 40s are the DNR's numbers; the rest are common knowledge. */
{
  const SHORE = [-91.67, 47.02];   // Two Harbors, for the Lake Superior runs
  // temp: water in °F when it starts and when it's about over. from and to: the usual dates, month-day.
  const RUNS = [
    { name: 'Northern pike', temp: [36, 46], from: '03-25', to: '04-25', where: 'Small creeks, ditches and flooded grass off lakes, as soon as the ice opens.', law: 'Pike season is closed on most inland waters until the May opener.' },
    { name: 'Walleye', temp: [42, 50], from: '04-05', to: '05-05', where: 'Rocky, moving water: rapids, river inlets and below dams, mostly after dark.', law: 'Walleye season is closed on most inland waters until the May opener. Some border rivers stay open.' },
    { name: 'Suckers', temp: [45, 58], from: '04-15', to: '05-15', where: 'Gravel riffles in creeks and small rivers, busiest from dusk into the night.', law: 'Some streams are closed to all fishing during the run.' },
    { name: 'Steelhead', shore: true, temp: [38, 52], from: '04-10', to: '05-25', where: 'North Shore rivers below the first big falls, best as the water comes up after rain or snowmelt.', law: 'Wild steelhead, the ones with the small fin on the back still there, have to go back.' },
    { name: 'Smelt', shore: true, temp: [42, 50], from: '04-20', to: '05-12', where: 'North Shore river mouths and Park Point in Duluth, at night with a dip net.', law: 'The DNR lists rivers closed to smelting: French, Sucker, Little Sucker, Silver, Encampment and Crow.' } ];
  const key = d => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), nice = k => new Date(`2000-${k}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const shift = (k, n) => { const d = new Date(`2001-${k}T12:00:00`); d.setDate(d.getDate() + n); return key(d); };
  const inSeason = () => { const k = key(new Date()); return k >= '03-15' && k < '06-05'; };
  async function water([lon, lat]) { const r = await fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(1)}&longitude=${lon.toFixed(1)}&daily=temperature_2m_mean&temperature_unit=fahrenheit&timezone=America%2FChicago&past_days=7&forecast_days=7`, { signal: AbortSignal.timeout(9000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
    const t = (await r.json()).daily.temperature_2m_mean.filter(v => v != null), avg = a => Math.max(32, a.reduce((x, y) => x + y, 0) / a.length); if (t.length < 12) throw new Error('No temperatures'); return { now: avg(t.slice(0, 7)), next: avg(t.slice(-7)) }; }
  // Dates keep a warm spell in March from calling a run that never starts that early.
  function state(r, w) { const k = key(new Date()); if (k < shift(r.from, -14)) return 'Not yet'; if (k > shift(r.to, 14)) return 'Over for the year'; if (!w) return k < r.from ? 'Usually soon' : k <= r.to ? 'Usually about now' : 'Usually winding down';
    if (w.now > r.temp[1]) return 'Probably winding down'; if (w.now >= r.temp[0]) return 'Good chance it’s on now'; return w.next >= r.temp[0] ? 'Could start within a week' : 'Water’s still too cold'; }
  async function run() { const c = map.getCenter(), here = fix ? fix.at : [c.lng, c.lat], on = inSeason(), body = el('div'); setPick();
    const row = (r, w) => el('div', { className: 'fs-fish' }, el('div', { className: 'fs-top' }, el('b', { textContent: r.name }), on ? el('span', { className: 'fs-tag', textContent: state(r, w) }) : null), el('div', { textContent: `Usually ${nice(r.from)} to ${nice(r.to)}, with the water around ${r.temp[0]} to ${r.temp[1]}°F.` }), el('div', { textContent: r.where }), el('div', { className: 'mute', textContent: r.law }));
    const draw = (a, b) => body.replaceChildren(...RUNS.map(r => row(r, r.shore ? b : a)), el('p', { className: 'mute', textContent: a ? `River water near ${fix ? 'you' : 'the middle of the map'} is probably around ${Math.round(a.now)}°F, and ${b ? `on the North Shore around ${Math.round(b.now)}°F` : 'the North Shore couldn’t be checked'}. That’s a guess from the past week’s air temperature, so bring a thermometer.` : 'Runs start with the water temperature, so an early or late spring moves these dates by a week or two. Southern Minnesota goes first.' }));
    draw(); panel({ short: false }, el('h2', { textContent: 'Spring runs' }), el('p', { textContent: 'In spring, fish leave lakes and head up rivers to spawn. Each run lasts a week or two.' }), body,
      el('p', { className: 'warn', textContent: 'Many streams close in spring to protect these fish, and dates change. Check before you go.' }), el('p', {}, el('a', { href: 'https://www.dnr.state.mn.us/regulations/fishing/fishing-seasonal-closures.html', target: '_blank', rel: 'noopener', textContent: 'DNR list of closed streams' })), el('p', {}, el('a', { href: 'https://www.dnr.state.mn.us/areas/fisheries/lakesuperior/lake-superior-fishing-reports.html', target: '_blank', rel: 'noopener', textContent: 'North Shore stream reports, weekly in spring' })));
    if (on) { const [a, b] = await Promise.all([water(here).catch(() => null), water(SHORE).catch(() => null)]); if (body.isConnected) draw(a, b); } }
  // link: the small button at the bottom of the Fish panel. now: the line near the top, only in spring.
  App.springRuns = { run, link: () => inSeason() ? null : btn('Spring runs', run),
    now: () => { if (!inSeason()) return null; const k = key(new Date()), on = RUNS.filter(r => k >= r.from && k <= r.to).map(r => r.name.toLowerCase()); return el('button', { className: 'mini', textContent: on.length > 2 ? 'Spring runs on rivers: about now' : on.length ? `Spring runs: ${on.join(' and ')} about now` : 'Spring runs on rivers', onclick: run }); } };
}
