/* The Fish button and its panel. Uses the helpers in app.js and the scoring in fishing.js. */
// Where the forecast is for. Normally it follows the map: your GPS dot if it's on screen, otherwise the middle of the map.
// 'gps' and 'home' (Cass Lake) hold it there until changed. The choice is remembered on this phone.
let fishMode = pref('fishMode', { m: 'map' }).m, fishFrom, fishOpen;
const fishRound = at => ({ lon: +at[0].toFixed(2), lat: +at[1].toFixed(2) });
function fishLake(at) { const c = map.project(at), names = rendered([[c.x - 60, c.y - 60], [c.x + 60, c.y + 60]], { layers: ['depth'] }).map(f => clean(f.properties.lake)).filter(Boolean); return names[0] && (/lake|reservoir|pond|flowage/i.test(names[0]) ? names[0] : names[0] + ' Lake'); }
function fishWhere() { const c = map.getCenter(), mid = [c.lng, c.lat], seen = fix && map.getBounds().contains(fix.at), at = fishMode === 'gps' && fix ? fix.at : fishMode === 'home' ? null : seen ? fix.at : mid; fishFrom = at;
  if (!at) { FISHING.setPlace({}); return 'Stays here until you change it'; }
  const county = COUNTIES.at(at), lake = map.getBounds().contains(at) && fishLake(at); FISHING.setPlace({ ...fishRound(at), place: join([lake, county && county + ' County'], ', ') || `${at[1].toFixed(2)}, ${at[0].toFixed(2)}` });
  return (at === mid ? fishMode === 'gps' ? 'No GPS yet, so using the middle of the map' : 'Middle of the map' : 'Your location') + `, ${at[1].toFixed(2)}, ${at[0].toFixed(2)}`; }
function fishBar(sub) { const pick = (m, t) => { const b = btn(t, () => { if (m === 'gps' && !fix && !startGps()) return; if (m === 'gps' && !fix) say('Looking for GPS…'); fishMode = m; keep('fishMode', { m }); fishPanel(); }); b.setAttribute('aria-pressed', fishMode === m); return b; };
  const picks = el('div', { className: 'btns', hidden: true }, pick('map', 'Follow the map'), pick('gps', 'My location'), pick('home', 'Cass Lake')), bar = el('button', { className: 'fish-bar', onclick: () => { picks.hidden = !picks.hidden; bar.setAttribute('aria-expanded', !picks.hidden); } });
  bar.setAttribute('aria-expanded', 'false'); bar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 22s7-7.2 7-12.500A7 7 0 0 0 5 9.500C5 14.8 12 22 12 22z"/><circle cx="12" cy="9.5" r="2.5"/></svg>';
  bar.append(el('span', {}, el('b', { textContent: FISHING.spot().place }), el('small', { textContent: sub })), el('u', { textContent: 'Change' })); return el('div', {}, bar, picks); }
// While the panel is open, keep up with the map (or a first GPS fix) once it has moved to different weather.
function fishFollow() { if (!fishOpen?.isConnected || $('sheet').hidden || fishMode === 'home') return; const was = fishFrom, old = FISHING.spot(), keepPlace = { lat: old.lat, lon: old.lon, place: old.place }; fishWhere(); if (was && fishFrom && miles(was, fishFrom) > 3) fishPanel(); else { fishFrom = was; FISHING.setPlace(keepPlace); } }
map.on('moveend', fishFollow); App.on('fix', fishFollow);
async function fishForecast() { const where = FISHING.spot().lat + ',' + FISHING.spot().lon, was = pref('fish', {}), old = (was.where || FISHING.home.lat + ',' + FISHING.home.lon) === where ? was : {}; if (old.data && Date.now() - old.t < 30 * 60e3) return old;
  try { const r = await fetch(FISHING.url(), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const data = await r.json(); FISHING.hours(data); const now = { t: Date.now(), data, where }; keep('fish', now); return now; }
  catch (e) { if (old.data) return { ...old, stale: true }; throw e; } }
// Phone alerts: the browser makes a private code for this phone, which goes into the alert job's PUSH_SUBSCRIPTIONS secret once.
async function fishAlerts(box) { const note = t => el('p', { className: 'mute', textContent: t }), reg = await navigator.serviceWorker?.getRegistration();
  if (!reg?.pushManager || !('Notification' in window)) return box.replaceChildren(note(!IOS ? 'This browser can’t receive alerts. Open the app in Chrome on your phone.' : isInstalled() ? 'Alerts need iOS 16.4 or newer. Update this iPhone in Settings, General, Software Update.' : 'On an iPhone, alerts only work from the Home Screen app. Tap More, then Add to Home, for the steps.'));
  const sub = await reg.pushManager.getSubscription(), code = s => { const t = el('textarea', { readOnly: true, rows: 3, value: JSON.stringify(s), ariaLabel: 'Alert code' });
    return [note(IOS ? 'This phone is ready. One more step: copy this code and send it to the person who shared this app with you, so they can add your phone.' : 'This phone is ready. The first time, copy this code, open GitHub, and save it as a secret named PUSH_SUBSCRIPTIONS.'), t, el('div', { className: 'btns' }, btn('Copy code', async () => { try { await navigator.clipboard.writeText(t.value); say('Code copied'); } catch { t.select(); } }, 'go'), IOS ? '' : el('a', { className: 'b', href: 'https://github.com/GabrielSchwinghammer/Maps/settings/secrets/actions/new', target: '_blank', rel: 'noopener', textContent: 'Open GitHub', style: 'color:inherit;text-decoration:none' }), btn('Test buzz', () => { reg.active?.postMessage('test-alert'); say(IOS ? 'Test sent. Nothing? Check Settings, Notifications, Land & Lake, and that Focus is off.' : 'Test sent. No buzz? Turn on vibration for this app’s notifications in Android settings.', 9000); }), btn('Turn off on this phone', async () => { await s.unsubscribe(); fishAlerts(box); }))]; };
  if (sub) return box.replaceChildren(...code(sub));
  box.replaceChildren(note(`Get a notification when a prime time is about ${Math.round(FISHING.leadMinutes / 30) / 2} hours away or already under way, even with the app closed. Nothing is sent from 10 PM to 5 AM.`), el('div', { className: 'btns' }, btn('Turn on alerts', async () => {
    if (await Notification.requestPermission() !== 'granted') return box.replaceChildren(note(IOS ? 'Notifications are blocked. Open iPhone Settings, Notifications, Land & Lake and turn them on, then try again.' : 'Notifications are blocked. Allow them for this app in your browser’s site settings, then try again.'));
    try { const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: FISHING.pushKey }); box.replaceChildren(...code(s)); } catch { box.replaceChildren(note('Couldn’t turn on alerts. Check your signal and try again.')); } }, 'go'))); }
// The parts both charts share: hours along the bottom, a reading above, and a marker that follows a finger or mouse.
function fishChart(title, label, pts, at, lo, hi, ticks, T0, draw, words, cls = '') { const F = FISHING, W = 340, Ht = 150, L = 38, R = 6, T = 10, B = 20, t0 = pts[0].t, t1 = pts.at(-1).t + T0;
  const n = (tag, at, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
  const x = a => L + (a - t0) / (t1 - t0) * (W - L - R), y = a => T + (hi - a) / (hi - lo) * (Ht - T - B), svg = n('svg', { viewBox: `0 0 ${W} ${Ht}`, class: 'baro', role: 'img', 'aria-label': label });
  for (const [v, text] of ticks) svg.append(n('line', { x1: L, x2: W - R, y1: y(v), y2: y(v), class: 'grid' }), n('text', { x: L - 5, y: y(v) + 4, 'text-anchor': 'end' }, text));
  for (const h of pts) if (F.hourOf(h.t) === 12) svg.append(n('text', { x: Math.min(W - 16, Math.max(L + 14, x(h.t))), y: Ht - 4, 'text-anchor': 'middle' }, F.local(h.t, { weekday: 'short' }))); else if (F.hourOf(h.t) === 0) svg.append(n('line', { x1: x(h.t), x2: x(h.t), y1: T, y2: Ht - B, class: 'grid' }));
  const dot = draw(svg, n, x, y), cross = n('line', { y1: T, y2: Ht - B, class: 'cross' }), mark = n('circle', { r: 4.5, class: 'mark' }), read = el('p', { className: 'baro-read' }); svg.append(cross, mark);
  const show = i => { const h = pts[i], cx = x(h.t + T0 / 2); cross.setAttribute('x1', cx); cross.setAttribute('x2', cx); mark.setAttribute('cx', cx); mark.setAttribute('cy', y(dot(h))); read.textContent = (i === at ? 'Now' : F.local(h.t, { weekday: 'short', hour: 'numeric' }) + (i > at ? ' forecast' : '')) + ': ' + words(h); }; show(at);
  const move = e => { const r = svg.getBoundingClientRect(), a = t0 + ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (t1 - t0); show(Math.max(0, Math.min(pts.length - 1, Math.round((a - T0 / 2 - t0) / 36e5)))); };
  svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', () => show(at));
  return el('div', { className: cls }, el('h3', { textContent: title }), read, svg); }
// Fishing quality, one bar an hour. Prime hours are the dark bars that reach the dashed line.
function scoreChart(list) { const F = FISHING, pts = list.slice(0, 72); if (pts.length < 8) return null; const best = pts.reduce((a, h) => h.score > a.score ? h : a);
  return fishChart(`Fishing quality, next ${Math.round(pts.length / 24)} days`, `Hourly fishing score for the next ${Math.round(pts.length / 24)} days. Best is ${best.score}, ${F.local(best.t, { weekday: 'long', hour: 'numeric' })}. The times are listed below.`, pts, 0, 0, 100, [[0, '0'], [50, '50'], [F.prime, 'Prime'], [100, '100']], 36e5,
    (svg, n, x, y) => { const w = x(pts[1].t) - x(pts[0].t) - 1; for (const h of pts) if (h.score > 0) svg.append(n('rect', { x: (x(h.t) + .5).toFixed(1), width: w.toFixed(1), y: y(h.score).toFixed(1), height: (y(0) - y(h.score)).toFixed(1), rx: 1, class: h.score >= F.prime ? 'bar prime' : 'bar' })); svg.append(n('line', { x1: x(pts[0].t), x2: x(pts.at(-1).t + 36e5), y1: y(F.prime), y2: y(F.prime), class: 'goal' })); return h => h.score; },
    h => `${h.score}, ${F.word(h.score).toLowerCase()} (${h.why.slice(0, 2).join(', ')})`, 'fish-score'); }
// BaroTrack's barograph: 48 hours of measured trend, then 24 hours of forecast (dashed).
function barograph(all, t) { const F = FISHING, pts = all.filter(h => h.t >= t - 48 * 36e5 && h.t <= t + 24 * 36e5); if (pts.length < 8) return null;
  const step = 0.1, v = pts.map(h => h.inHg), lo = Math.floor((Math.min(...v) - 0.02) / step) * step, hi = Math.max(lo + 0.3, Math.ceil((Math.max(...v) + 0.02) / step) * step), at = pts.findLastIndex(h => h.t <= t), ticks = []; for (let i = 0; lo + i * step <= hi + 1e-6; i += hi - lo > 0.65 ? 2 : 1) ticks.push([lo + i * step, (lo + i * step).toFixed(1)]);
  return fishChart('Pressure, 48 hours back and 24 ahead', `Pressure over the last 48 hours and next 24. Now ${pts[at].inHg.toFixed(2)} inches, ${F.trend(pts[at])}.`, pts, at, lo, hi, ticks, 0,
    (svg, n, x, y) => { const path = a => a.map((h, i) => (i ? 'L' : 'M') + x(h.t).toFixed(1) + ' ' + y(h.inHg).toFixed(1)).join(''); svg.append(n('path', { d: path(pts.slice(0, at + 1)), class: 'line' }), n('path', { d: path(pts.slice(at)), class: 'line next' })); return h => h.inHg; },
    h => `${h.inHg.toFixed(2)} inHg, ${F.trend(h)}`); }
let fishTurn = 0;
// With a lake, this is the When tab of that lake's panel. Without one, it is the forecast for wherever the location bar says.
async function fishPanel(lake) { const my = ++fishTurn, wait = el('p', { textContent: 'Checking the weather…' }); let top, bar;
  if (lake) { FISHING.setPlace({ ...fishRound(lake.at), place: lake.name }); bar = null; top = () => App.lakeHead(lake, 'when'); fishOpen = null; }
  else { bar = fishBar(fishWhere()); const title = fishOpen = el('h2', { textContent: 'Fishing conditions' }); top = () => [title, bar]; }
  setPick(); open(...top(), wait);
  // If the panel was closed or replaced while waiting, leave whatever is showing alone.
  const showing = () => my === fishTurn && wait.isConnected && !$('sheet').hidden;
  // Ice or open water comes from the DNR's ice dates for this lake and its neighbors.
  const spot = FISHING.spot(), ice = await App.ice([spot.lon, spot.lat], lake?.dow); if (!showing()) return; spot.frozen = ice.ice;
  let got; try { got = await fishForecast(); } catch { if (showing()) open(...top(), el('p', { textContent: 'Couldn’t get the weather. Try again when you have signal.' })); return; }
  if (!showing()) return;
  const F = FISHING, t = Date.now(), all = F.hours(got.data), list = all.filter(h => h.t + 36e5 > t), now = list[0]; if (!now || now.t > t) return open(...top(), el('p', { textContent: 'The saved forecast is too old. Try again when you have signal.' }));
  const cap = s => s && s[0].toUpperCase() + s.slice(1), day = x => { const d = F.local(x, { weekday: 'long' }); return d === F.local(t, { weekday: 'long' }) ? 'Today' : d === F.local(t + DAY, { weekday: 'long' }) ? 'Tomorrow' : d; };
  const win = (min, max) => F.windows(list, min).slice(0, max).map(w => el('div', { className: 'row' }, el('span', {}, `${day(w.start)}, ${w.start <= t ? 'now' : F.clock(w.start)} to ${F.clock(w.end)}`, el('small', { textContent: cap(w.best.why.slice(0, 3).join(', ')) })), el('b', { textContent: w.best.score })));
  const prime = win(F.prime, 5), good = prime.length ? [] : win(F.good, 4);
  const alerts = el('div'); fishAlerts(alerts);
  const next = F.windows(list, F.prime)[0] || F.windows(list, F.good)[0], brief = () => [...(lake ? App.lakeHead(lake, 'when') : []), el('p', { className: 'fish-now' }, el('b', { textContent: now.score }), ` ${F.word(now.score)} right now`), el('p', { className: 'mute', textContent: F.spot().place + (got.stale ? `. No signal, forecast from ${F.local(got.t, { weekday: 'short', hour: 'numeric' })}` : '') }),
    el('p', {}, el('b', { textContent: !next ? 'No good times soon' : `Next ${next.best.score >= F.prime ? 'prime' : 'good'} time: ` }), next ? `${day(next.start)}, ${next.start <= t ? 'now' : F.clock(next.start)} to ${F.clock(next.end)}` : ''), el('p', { className: 'mute', textContent: `Pressure ${F.trend(now)}, wind ${Math.round(now.wind)} mph` })];
  panel({ brief }, ...top(), el('p', { className: 'fish-now' }, el('b', { textContent: now.score }), ` ${F.word(now.score)} right now`), el('p', { textContent: cap(now.why.slice(0, 4).join(', ')) }),
    got.stale && el('p', { className: 'mute', textContent: `No signal. Using the forecast from ${F.local(got.t, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.` }),
    App.springRuns.now(), scoreChart(list),
    facts([['Pressure', `${now.inHg.toFixed(2)} inHg, ${F.trend(now)}`], ...[3, 12, 24].map(n => { const was = all.find(h => h.t === now.t - n * 36e5), d = was && now.inHg - was.inHg; return [`${n}-hour change`, was && (d > 0 ? '+' : '') + d.toFixed(2) + ' inHg']; }), ['Wind', `${Math.round(now.wind)} mph, gusts ${Math.round(now.gust)}`], ['Air', `${Math.round(now.temp)}°F`], ['Clouds', `${Math.round(now.cloud)}%`]]), barograph(all, t),
    el('h3', { textContent: prime.length || !good.length ? 'Next prime times' : 'No prime times soon. Next good times' }), ...(prime.length ? prime : good.length ? good : [el('p', { className: 'mute', textContent: 'Nothing stands out in the next few days.' })]),
    el('h3', { textContent: 'Alerts' }), el('p', { className: 'mute', textContent: `Alerts are always for ${F.home.place}${fishMode === 'home' && !lake ? '' : ', not the place at the top of this panel'}.` }), alerts,
    el('p', { className: 'mute', style: 'margin-top:14px', textContent: `Scores run 0 to 100 from pressure trend, sunrise and sunset, moon periods, wind and clouds. They’re a rule of thumb, not a promise. ${F.prime} or more is prime.` }),
    now.ice && el('p', { className: 'mute', textContent: `Scored for ice fishing. ${ice.text} That doesn’t mean the ice is safe, so measure thickness yourself.` }),
    el('div', { className: 'btns' }, btn('Find a lake', () => App.findLake()), lake ? btn('Forecast for another place', () => fishPanel()) : null, App.springRuns.link()),
    el('p', { className: 'mute' }, 'Check DNR season dates and limits. Weather by ', el('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener', textContent: 'Open-Meteo' }), '.')); }
App.tool({ id: 'bFish', label: 'Fish', title: 'Fishing conditions', bar: true, order: 35, icon: '<path d="M2 12c4-6 11-7 16-1l4-4v10l-4-4c-5 6-12 5-16-1z"/><circle cx="7.5" cy="11" r=".6"/>', run: () => { const lake = fishMode === 'map' && fishLakeHere(); if (lake) lake.open('when'); else fishPanel(); } });
App.lakeTab({ id: 'when', label: 'When', order: 5, run: fishPanel });
// The lake in the middle of the map, or close to it.
function fishLakeHere() { const c = map.project(map.getCenter()); for (const r of [0, 35, 70]) for (let a = 0; a < (r ? 8 : 1); a++) { const p = [c.x + r * Math.cos(a * Math.PI / 4), c.y + r * Math.sin(a * Math.PI / 4)], g = map.unproject(p), l = App.lakeAt?.(p, [g.lng, g.lat]); if (l) return l; } }
