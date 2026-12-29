/* "Guide me": points the way to a pin, a tapped place, or along a saved trail. Works with no signal.
   It is straight-line guidance (or along your own trail), not road directions. */
window.Guide = (() => {
  const G = GuideMath, KEY = 'guide', OFF_FT = 100, HERE_FT = 100;
  let goal = null, line = null, along = null, wasOff = false, arrived = false, compass = null, compassAt = 0;
  const save = () => { try { goal ? localStorage.setItem(KEY, JSON.stringify(goal)) : localStorage.removeItem(KEY); } catch {} };
  // iPhones can't vibrate from a web app, so they beep instead. Sound and the compass both have to be switched on by a tap.
  let audio;
  const beep = ms => { if (!audio) return; let t = 0; const on = () => [].concat(ms).forEach((d, i) => { if (i % 2 === 0) { const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + t / 1000; o.frequency.value = 880; g.gain.value = 0.5; o.connect(g).connect(audio.destination); o.start(at); o.stop(at + d / 1000); } t += d; }); audio.state === 'running' ? on() : audio.resume().then(on).catch(() => {}); };
  const buzz = ms => { try { IOS ? beep(ms) : navigator.vibrate?.(ms); } catch {} };
  function iosTap() { if (!IOS) return; try { audio ||= new AudioContext(); audio.resume().catch(() => {}); } catch {}
    try { window.DeviceOrientationEvent?.requestPermission?.().catch(iosLater); } catch {} }
  const iosLater = () => addEventListener('click', iosTap, { once: true });   // it wasn't counted as a tap, so ask at the next one

  const arrow = el('div', { className: 'g-arrow', ariaHidden: 'true' }); arrow.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 2 20 21l-8-4.500L4 21z"/></svg>';
  const big = el('b'), small = el('span'), name = el('span', { className: 'g-name' });
  const stop = el('button', { className: 'g-stop', textContent: 'Stop', onclick: () => end() });
  const card = el('section', { className: 'guide', hidden: true, ariaLabel: 'Guidance' }, arrow, el('div', { className: 'g-text' }, name, big, small), stop); document.body.append(card);
  const live = el('div', { className: 'g-live' }); live.setAttribute('role', 'status'); document.body.append(live);

  // Which way the user faces: GPS course while moving, the phone's compass while standing.
  addEventListener('deviceorientationabsolute', e => { if (!goal || e.alpha == null) return; compass = (360 - e.alpha + (screen.orientation?.angle || 0)) % 360; const now = Date.now(); if (now - compassAt > 150) { compassAt = now; turnArrow(); } });
  if (IOS) addEventListener('deviceorientation', e => { const h = e.webkitCompassHeading; if (!goal || h == null || isNaN(h) || e.webkitCompassAccuracy < 0) return; compass = (h + (screen.orientation?.angle ?? window.orientation ?? 0) + 360) % 360; const now = Date.now(); if (now - compassAt > 150) { compassAt = now; turnArrow(); } });
  let aim = null;
  function facing() { if (fix?.heading != null && !isNaN(fix.heading) && fix.mph > 1.5) return fix.heading; if (compass != null && Date.now() - compassAt < 5000) return compass; return map.getBearing(); }
  function turnArrow() { arrow.hidden = aim == null; if (aim != null) arrow.style.transform = `rotate(${Math.round(aim - facing())}deg)`; }
  map.on('rotate', () => goal && turnArrow());

  const drawTo = to => map.getSource('guide')?.setData({ type: 'FeatureCollection', features: goal ? [
    ...(line ? [{ type: 'Feature', properties: { k: 'route' }, geometry: { type: 'LineString', coordinates: line.pts } }] : []),
    ...(to && fix ? [{ type: 'Feature', properties: { k: 'to' }, geometry: { type: 'LineString', coordinates: [fix.at, to] } }] : []),
    { type: 'Feature', properties: { k: 'end' }, geometry: { type: 'Point', coordinates: goal.at } } ] : [] });

  const eta = ft => { if (!(fix.mph > 1.5)) return ''; const m = Math.round(ft / 5280 / fix.mph * 60); return m < 1 ? 'under 1 min' : m < 60 ? `about ${m} min` : `about ${Math.floor(m / 60)} hr ${m % 60} min`; };
  function update() { if (!goal) return; card.hidden = false; place();
    name.textContent = (goal.trail ? 'Following ' : 'To ') + goal.name;
    if (!fix) { aim = null; turnArrow(); big.textContent = 'Looking for GPS…'; small.textContent = ''; drawTo(); return; }
    const near = Math.max(HERE_FT, Math.min(fix.acc * 3.281, 200)); let to = goal.at, left;
    if (line) { const l = G.locate(line, fix.at, along), offAt = Math.max(OFF_FT, fix.acc * 3.281 * 1.5), off = l.off > offAt; left = line.total - l.along;
      if (off) { to = l.at; aim = G.bearing(fix.at, to); big.textContent = `${G.dist(l.off)} off trail`; small.textContent = `Trail is ${G.cardinal(aim)}`;
        if (!wasOff && along != null) { buzz([200, 100, 200]); live.textContent = 'You have left the trail'; } wasOff = true; turnArrow(); drawTo(to); return; }
      if (wasOff) live.textContent = 'Back on the trail'; wasOff = false; along = l.along; to = null; aim = G.bearing(fix.at, G.pointAt(line, l.along + 150)); }
    else { left = G.feet(fix.at, goal.at); aim = G.bearing(fix.at, goal.at); }
    if (left <= near) { if (!arrived) { arrived = true; buzz(400); live.textContent = 'You are there'; } big.textContent = line ? 'End of the trail' : 'You’re there'; small.textContent = G.dist(left) + (line ? ' left' : ' away'); }
    else { if (left > near * 2) arrived = false; big.textContent = G.dist(left) + (line ? ' left' : ''); small.textContent = [line ? '' : G.cardinal(aim) + ', straight line', eta(left)].filter(Boolean).join(', '); }
    turnArrow(); drawTo(to); }

  const inset = () => parseFloat(getComputedStyle(document.querySelector('.rail')).getPropertyValue('scroll-margin-top')) || 0;   // height of a notch, set in app.css
  // Sits under the "You are on" card, whatever height that is.
  function place() { const h = $('here'); card.style.top = (h && !h.hidden ? h.getBoundingClientRect().bottom + 8 : 10 + inset()) + 'px'; document.body.classList.add('guiding'); document.body.style.setProperty('--guide-end', card.getBoundingClientRect().bottom + 'px'); }
  new ResizeObserver(() => goal && place()).observe($('here')); addEventListener('resize', () => goal && place());

  function begin(g) { goal = g; line = g.trail ? G.route(g.trail, g.reverse) : null; if (line && line.pts.length < 2) line = null; if (line) goal.at = line.pts.at(-1); along = null; wasOff = arrived = false; save(); update(); }
  function start(g) { iosTap(); if (!startGps()) return; begin(g); shut(); setMode('follow'); if (fix) map.easeTo({ center: fix.at, zoom: Math.max(map.getZoom(), 14) }); }
  function end() { goal = line = aim = null; save(); card.hidden = true; live.textContent = ''; document.body.classList.remove('guiding'); drawTo(); }

  return {
    update, end, active: () => !!goal,
    to: (at, title) => start({ at: [at[0], at[1]], name: title || 'this spot' }),
    // Follow a trail from whichever end the user picked.
    along: (segs, title, reverse) => start({ trail: segs.map(s => s.map(p => [p[0], p[1]])), name: title, reverse: !!reverse }),
    nearEnd: segs => { const p = segs.flat(); return !!fix && p.length > 1 && G.feet(fix.at, p.at(-1)) < G.feet(fix.at, p[0]); },
    layers: [
      { id: 'guide-route', type: 'line', source: 'guide', filter: ['==', ['get', 'k'], 'route'], paint: { 'line-color': '#fff', 'line-width': 15, 'line-opacity': 0.6 }, layout: { 'line-cap': 'round', 'line-join': 'round' } },
      { id: 'guide-to', type: 'line', source: 'guide', filter: ['==', ['get', 'k'], 'to'], paint: { 'line-color': '#fff', 'line-width': 3, 'line-dasharray': [2, 1.5] } },
      { id: 'guide-end', type: 'circle', source: 'guide', filter: ['==', ['get', 'k'], 'end'], paint: { 'circle-radius': 8, 'circle-color': '#fff', 'circle-stroke-color': '#17231d', 'circle-stroke-width': 4 } } ],
    // Picks guidance back up if the app was closed part way.
    resume() { let g; try { g = JSON.parse(localStorage.getItem(KEY)); } catch {} if (g?.at && g.name) { if (startGps()) { begin(g); setMode('follow'); if (IOS) iosLater(); } } },
  };
})();

{ const none = () => ({ type: 'geojson', data: { type: 'FeatureCollection', features: [] } });
  App.on('ready', () => { map.addSource('guide', none()); Guide.layers.forEach((l, i) => map.addLayer(l, i ? undefined : map.getLayer('mytrails-c') ? 'mytrails-c' : undefined)); Guide.resume(); });
  App.on('fix', () => Guide.update());
  App.action('pin', p => btn('Guide me', () => Guide.to(p.at, p.name), 'go'));
  App.action('track', t => t.segs.flat().length > 1 && btn('Follow from start', () => Guide.along(t.segs, t.name), 'go'));
  App.action('track', t => t.segs.flat().length > 1 && btn('Follow from end', () => Guide.along(t.segs, t.name, true), 'go'));
  App.tool({ id: 'bBack', label: 'Back to start', order: 60, icon: '<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 0 12h-3"/>', run: () => { if (rec && trackMiles(rec.segs) > 0) Guide.along(rec.segs, 'your way back', true); else say('Tap Record when you set out. Then this leads you back the way you came.', 8000); } });
  App.action('line', i => btn('Guide me here', () => Guide.to(i.at, clean(i.feature.properties.name)), 'go')); }
