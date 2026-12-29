/* The Fish button and its panel. Uses the helpers in app.js and the scoring in fishing.js. */
// Where the forecast is for: Cass Lake unless another spot was picked. Remembered on this phone.
let fishAt = pref('fishAt', {}); FISHING.setPlace(fishAt.lat ? fishAt : {});
function fishPlace(p) { fishAt = p; keep('fishAt', p); FISHING.setPlace(p); fishPanel(); }
function fishName(at, extra) { const c = COUNTIES.at(at); return join([extra, c && c + ' County'], ', ') || 'Outside Minnesota'; }
function fishPicks() { const spot = (lon, lat, place) => fishPlace({ lat: +lat.toFixed(3), lon: +lon.toFixed(3), place });
  return el('div', { className: 'btns' }, btn('Cass Lake', () => fishPlace({})),
    btn('Where I am', () => { if (!fix) { startGps(); return say('Looking for GPS. Try again in a moment.'); } spot(...fix.at, fishName(fix.at, 'Where you were')); }),
    btn('Middle of map', () => { const m = map.getCenter(), c = map.project(m), near = rendered([[c.x - 60, c.y - 60], [c.x + 60, c.y + 60]], { layers: ['depth'] })[0]; spot(m.lng, m.lat, fishName([m.lng, m.lat], clean(near?.properties.lake) || 'Spot on the map')); })); }
async function fishForecast() { const where = FISHING.spot().lat + ',' + FISHING.spot().lon, was = pref('fish', {}), old = (was.where || FISHING.home.lat + ',' + FISHING.home.lon) === where ? was : {}; if (old.data && Date.now() - old.t < 30 * 60e3) return old;
  try { const r = await fetch(FISHING.url(), { signal: AbortSignal.timeout(15000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const data = await r.json(); FISHING.hours(data); const now = { t: Date.now(), data, where }; keep('fish', now); return now; }
  catch (e) { if (old.data) return { ...old, stale: true }; throw e; } }
// Phone alerts: the browser makes a private code for this phone, which goes into the alert job's PUSH_SUBSCRIPTIONS secret once.
async function fishAlerts(box) { const note = t => el('p', { className: 'mute', textContent: t }), reg = await navigator.serviceWorker?.getRegistration();
  if (!reg?.pushManager || !('Notification' in window)) return box.replaceChildren(note('This browser can’t receive alerts. Open the app in Chrome on your phone.'));
  const sub = await reg.pushManager.getSubscription(), code = s => { const t = el('textarea', { readOnly: true, rows: 3, value: JSON.stringify(s), ariaLabel: 'Alert code' });
    return [note('This phone is ready. The first time, copy this code, open GitHub, and save it as a secret named PUSH_SUBSCRIPTIONS.'), t, el('div', { className: 'btns' }, btn('Copy code', async () => { try { await navigator.clipboard.writeText(t.value); say('Code copied'); } catch { t.select(); } }, 'go'), el('a', { className: 'b', href: 'https://github.com/GabrielSchwinghammer/Maps/settings/secrets/actions/new', target: '_blank', rel: 'noopener', textContent: 'Open GitHub', style: 'color:inherit;text-decoration:none' }), btn('Test buzz', () => { reg.active?.postMessage('test-alert'); say('Test sent. No buzz? Turn on vibration for this app’s notifications in Android settings.', 9000); }), btn('Turn off on this phone', async () => { await s.unsubscribe(); fishAlerts(box); }))]; };
  if (sub) return box.replaceChildren(...code(sub));
  box.replaceChildren(note(`Get a notification when a prime time is about ${Math.round(FISHING.leadMinutes / 30) / 2} hours away or already under way, even with the app closed. Nothing is sent from 10 PM to 5 AM.`), el('div', { className: 'btns' }, btn('Turn on alerts', async () => {
    if (await Notification.requestPermission() !== 'granted') return box.replaceChildren(note('Notifications are blocked. Allow them for this app in your browser’s site settings, then try again.'));
    try { const s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: FISHING.pushKey }); box.replaceChildren(...code(s)); } catch { box.replaceChildren(note('Couldn’t turn on alerts. Check your signal and try again.')); } }, 'go'))); }
// BaroTrack's barograph: 48 hours of measured trend, then 24 hours of forecast (dashed). Slide a finger along it to read values.
function barograph(all, t) { const F = FISHING, pts = all.filter(h => h.t >= t - 48 * 36e5 && h.t <= t + 24 * 36e5); if (pts.length < 8) return null;
  const W = 340, Ht = 150, L = 38, R = 6, T = 10, B = 20, t0 = pts[0].t, t1 = pts.at(-1).t, step = 0.1, v = pts.map(h => h.inHg), lo = Math.floor((Math.min(...v) - 0.02) / step) * step, hi = Math.max(lo + 0.3, Math.ceil((Math.max(...v) + 0.02) / step) * step);
  const x = a => L + (a - t0) / (t1 - t0) * (W - L - R), y = a => T + (hi - a) / (hi - lo) * (Ht - T - B), n = (tag, at, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in at) e.setAttribute(k, at[k]); if (text != null) e.textContent = text; return e; };
  const svg = n('svg', { viewBox: `0 0 ${W} ${Ht}`, class: 'baro', role: 'img', 'aria-label': `Pressure over the last 48 hours and next 24. Now ${pts.findLast(h => h.t <= t).inHg.toFixed(2)} inches, ${F.trend(pts.findLast(h => h.t <= t))}.` });
  const every = hi - lo > 0.65 ? 2 : 1; for (let i = 0; lo + i * step <= hi + 1e-6; i += every) { const g = lo + i * step; svg.append(n('line', { x1: L, x2: W - R, y1: y(g), y2: y(g), class: 'grid' }), n('text', { x: L - 5, y: y(g) + 4, 'text-anchor': 'end' }, g.toFixed(1))); }
  for (const h of pts) if (F.hourOf(h.t) === 12) svg.append(n('text', { x: Math.min(W - 16, Math.max(L + 14, x(h.t))), y: Ht - 4, 'text-anchor': 'middle' }, F.local(h.t, { weekday: 'short' }))); else if (F.hourOf(h.t) === 0) svg.append(n('line', { x1: x(h.t), x2: x(h.t), y1: T, y2: Ht - B, class: 'grid' }));
  const at = pts.findLastIndex(h => h.t <= t), path = a => a.map((h, i) => (i ? 'L' : 'M') + x(h.t).toFixed(1) + ' ' + y(h.inHg).toFixed(1)).join('');
  svg.append(n('path', { d: path(pts.slice(0, at + 1)), class: 'line' }), n('path', { d: path(pts.slice(at)), class: 'line next' }));
  const cross = n('line', { y1: T, y2: Ht - B, class: 'cross' }), dot = n('circle', { r: 4.5, class: 'mark' }), read = el('p', { className: 'baro-read' }); svg.append(cross, dot);
  const show = i => { const h = pts[i]; cross.setAttribute('x1', x(h.t)); cross.setAttribute('x2', x(h.t)); dot.setAttribute('cx', x(h.t)); dot.setAttribute('cy', y(h.inHg)); read.textContent = (i === at ? 'Now' : F.local(h.t, { weekday: 'short', hour: 'numeric' }) + (i > at ? ' forecast' : '')) + `: ${h.inHg.toFixed(2)} inHg, ${F.trend(h)}`; }; show(at);
  const move = e => { const r = svg.getBoundingClientRect(), a = t0 + ((e.clientX - r.left) / r.width * W - L) / (W - L - R) * (t1 - t0); show(Math.max(0, Math.min(pts.length - 1, Math.round((a - t0) / 36e5)))); };
  svg.addEventListener('pointerdown', move); svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', () => show(at));
  return el('div', {}, el('h3', { textContent: 'Pressure, 48 hours back and 24 ahead' }), read, svg); }
let fishTurn = 0;
async function fishPanel() { const my = ++fishTurn, title = el('h2', { textContent: 'Fishing conditions' }), wait = el('p', { textContent: 'Checking the weather…' }); setPick(); open(title, wait);
  // If the panel was closed or replaced while waiting, leave whatever is showing alone.
  const showing = () => my === fishTurn && wait.isConnected && !$('sheet').hidden;
  let got; try { got = await fishForecast(); } catch { if (showing()) open(title, el('p', { textContent: 'Couldn’t get the weather. Try again when you have signal.' }), fishPicks()); return; }
  if (!showing()) return;
  const F = FISHING, t = Date.now(), all = F.hours(got.data), list = all.filter(h => h.t + 36e5 > t), now = list[0]; if (!now || now.t > t) return open(title, el('p', { textContent: 'The saved forecast is too old. Try again when you have signal.' }));
  const cap = s => s && s[0].toUpperCase() + s.slice(1), day = x => { const d = F.local(x, { weekday: 'long' }); return d === F.local(t, { weekday: 'long' }) ? 'Today' : d === F.local(t + DAY, { weekday: 'long' }) ? 'Tomorrow' : d; };
  const win = (min, max) => F.windows(list, min).slice(0, max).map(w => el('div', { className: 'row' }, el('span', {}, `${day(w.start)}, ${w.start <= t ? 'now' : F.clock(w.start)} to ${F.clock(w.end)}`, el('small', { textContent: cap(w.best.why.slice(0, 3).join(', ')) })), el('b', { textContent: w.best.score })));
  const prime = win(F.prime, 5), good = prime.length ? [] : win(F.good, 4);
  const alerts = el('div'); fishAlerts(alerts);
  open(title, el('p', { className: 'mute', textContent: F.spot().place }), fishPicks(), el('p', { className: 'fish-now' }, el('b', { textContent: now.score }), ` ${F.word(now.score)} right now`), el('p', { textContent: cap(now.why.slice(0, 4).join(', ')) }),
    got.stale && el('p', { className: 'mute', textContent: `No signal. Using the forecast from ${F.local(got.t, { weekday: 'short', hour: 'numeric', minute: '2-digit' })}.` }),
    facts([['Pressure', `${now.inHg.toFixed(2)} inHg, ${F.trend(now)}`], ...[3, 12, 24].map(n => { const was = all.find(h => h.t === now.t - n * 36e5), d = was && now.inHg - was.inHg; return [`${n}-hour change`, was && (d > 0 ? '+' : '') + d.toFixed(2) + ' inHg']; }), ['Wind', `${Math.round(now.wind)} mph, gusts ${Math.round(now.gust)}`], ['Air', `${Math.round(now.temp)}°F`], ['Clouds', `${Math.round(now.cloud)}%`]]), barograph(all, t),
    el('h3', { textContent: prime.length || !good.length ? 'Next prime times' : 'No prime times soon. Next good times' }), ...(prime.length ? prime : good.length ? good : [el('p', { className: 'mute', textContent: 'Nothing stands out in the next few days.' })]),
    el('h3', { textContent: 'Alerts' }), el('p', { className: 'mute', textContent: `Alerts are always for ${F.home.place}.` }), alerts,
    el('p', { className: 'mute', style: 'margin-top:14px', textContent: `Scores run 0 to 100 from pressure trend, sunrise and sunset, moon periods, wind and clouds. They’re a rule of thumb, not a promise. ${F.prime} or more is prime.` }),
    now.ice && el('p', { className: 'mute', textContent: 'This doesn’t check ice. Measure thickness yourself before going out.' }),
    el('p', { className: 'mute' }, 'Check DNR season dates and limits. Weather by ', el('a', { href: 'https://open-meteo.com/', target: '_blank', rel: 'noopener', textContent: 'Open-Meteo' }), '.')); }
App.tool({ id: 'bFish', label: 'Fish', title: 'Fishing conditions', bar: true, order: 35, icon: '<path d="M2 12c4-6 11-7 16-1l4-4v10l-4-4c-5 6-12 5-16-1z"/><circle cx="7.5" cy="11" r=".6"/>', run: fishPanel });
