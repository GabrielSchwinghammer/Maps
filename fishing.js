/* Fishing conditions: turns an hourly forecast into a 0-100 score. Used by the app and by the alert job
   (scripts/fishing-alert.js), so both always agree. The weights are rules of thumb, not proven science; edit freely. */
(function (root) {
  'use strict';
  const SunCalc = typeof require === 'function' ? require('./vendor/suncalc.js') : root.SunCalc;
  const F = {
    lat: 47.385, lon: -94.615, place: 'Cass Lake and Little Wolf Lake', tz: 'America/Chicago',
    prime: 80, good: 65,            // alerts go out for "prime" hours only
    quiet: [22, 5],                 // no alerts from 10 PM to 5 AM
    leadMinutes: 90,                // how far ahead of a prime window to alert
    ice: ['12-01', '04-20'],        // calendar guess at ice season. It says nothing about whether ice is safe.
    frozen: null,                   // the app sets this from the DNR's ice dates; the alert job leaves it alone
    pushKey: 'BAAGJJd7MAcWOb-ZsX4ORT8YOInvCJikc7GOw3XgHAY1uWqIvg1L-ltO67FmUNc1s120JStaPxNgNbxobZYjpGU',   // public half of the alert key; the private half is a GitHub secret
  };
  const H = 3600e3, MIN = 60e3;
  const url = () => 'https://api.open-meteo.com/v1/forecast?latitude=' + F.lat + '&longitude=' + F.lon +
    '&hourly=temperature_2m,precipitation,weather_code,cloud_cover,pressure_msl,wind_speed_10m,wind_gusts_10m' +
    '&temperature_unit=fahrenheit&wind_speed_unit=mph&precipitation_unit=inch&timeformat=unixtime&timezone=GMT&past_days=2&forecast_days=4';
  const local = (t, o) => new Date(t).toLocaleString('en-US', { timeZone: F.tz, ...o });
  const hourOf = t => +local(t, { hour: 'numeric', hourCycle: 'h23' });
  const clock = t => local(t, { hour: 'numeric', minute: '2-digit' }).replace(':00', '');
  const iceSeason = t => { if (F.frozen != null) return F.frozen; const p = new Intl.DateTimeFormat('en-US', { timeZone: F.tz, month: '2-digit', day: '2-digit' }).formatToParts(t), g = k => p.find(x => x.type === k).value, d = g('month') + '-' + g('day'); return d >= F.ice[0] || d <= F.ice[1]; };

  // Moon overhead or underfoot (major) and moonrise or moonset (minor), found by stepping through its altitude.
  function moonEvents(from, to) { const out = [], step = 10 * MIN, alt = t => SunCalc.getMoonPosition(new Date(t), F.lat, F.lon).altitude;
    let a = alt(from - step), b = alt(from);
    for (let t = from; t <= to; t += step) { const c = alt(t + step);
      if ((b >= a && b > c) || (b <= a && b < c)) out.push({ t, major: true }); if ((b < 0) !== (c < 0)) out.push({ t: t + step / 2, major: false }); a = b; b = c; }
    return out; }
  function sunEvents(from, to) { const out = []; for (let t = from - 24 * H; t <= to + 24 * H; t += 24 * H) { const s = SunCalc.getTimes(new Date(t), F.lat, F.lon); out.push({ t: +s.sunrise, up: true }, { t: +s.sunset, up: false }); } return out; }

  function hours(forecast) { const h = forecast && forecast.hourly; if (!h || !Array.isArray(h.time) || !Array.isArray(h.pressure_msl)) throw new Error('Unexpected weather reply');
    const T = h.time.map(x => x * 1000), P = h.pressure_msl, moon = moonEvents(T[0], T.at(-1) + H), sun = sunEvents(T[0], T.at(-1)), near = (list, t) => Math.min(...list.map(e => Math.abs(e.t - t))) / MIN;
    const storm = i => h.weather_code[i] >= 95;
    return T.map((t, i) => { if (i < 3 || [P[i], P[i - 3], h.wind_speed_10m[i], h.temperature_2m[i]].some(v => v == null)) return null;
      const mid = t + H / 2, d3 = P[i] - P[i - 3], wind = h.wind_speed_10m[i], gust = h.wind_gusts_10m[i] ?? wind, temp = h.temperature_2m[i], cloud = h.cloud_cover[i], rain = h.precipitation[i], ice = iceSeason(t), why = []; let s = 40, cap = 100;
      const add = (n, text) => { s += n; if (text) why.push([n, text]); };
      // BaroTrack's bands: the standard 3-hour pressure tendency, in hPa.
      if (d3 <= -3) add(10, 'pressure falling rapidly'); else if (d3 <= -1.6) add(20, 'falling pressure'); else if (d3 <= -0.6) add(15, 'slowly falling pressure'); else if (d3 < 0.6) add(10, 'steady pressure'); else if (d3 < 1.6) add(-5, 'rising pressure'); else add(-15, 'pressure rising fast');
      const rise = near(sun.filter(e => e.up), mid), set = near(sun.filter(e => !e.up), mid), low = Math.min(rise, set), at = rise < set ? 'sunrise' : 'sunset';
      if (low <= 60) add(20, at); else if (low <= 120) add(10, 'near ' + at);
      if (near(moon.filter(e => e.major), mid) <= 60) add(15, 'major moon period'); else if (near(moon.filter(e => !e.major), mid) <= 45) add(8, 'minor moon period');
      if (cloud >= 60) add(6, 'cloudy');
      if (ice) { if (wind > 20) add(-10, 'strong wind'); if (temp < -10) add(-10, 'bitter cold'); }
      else { if (wind >= 5 && wind <= 15) add(8, 'light chop'); else if (wind > 20) add(-15, 'strong wind'); if (wind > 25) cap = 30; }
      if (gust > 35) { cap = 30; why.push([-50, 'dangerous gusts']); }
      if (rain > 0.1) add(-8, 'heavy precipitation');
      if (storm(i - 1) || storm(i) || storm(i + 1)) { cap = 0; why.push([-99, 'thunderstorms']); }
      return { t, score: Math.max(0, Math.min(cap, Math.round(s))), why: why.sort((a, b) => Math.abs(b[0]) - Math.abs(a[0])).map(w => w[1]), wind, gust, temp, cloud, ice, inHg: P[i] * 0.02953, d3 }; }).filter(Boolean); }

  function windows(list, min = F.prime) { const out = []; for (const h of list) { if (h.score < min) continue; const w = out.at(-1); if (w && w.end === h.t) { w.end += H; if (h.score > w.best.score) w.best = h; } else out.push({ start: h.t, end: h.t + H, best: h }); } return out; }
  const awakeAt = t => { const h = hourOf(t); return h >= F.quiet[1] && h < F.quiet[0]; };
  // The prime window worth telling someone about right now, if any.
  const due = (list, now) => awakeAt(now) ? windows(list).find(w => w.start - now <= F.leadMinutes * MIN && w.end - now >= 30 * MIN) : undefined;
  const trend = h => h.d3 <= -3 ? 'falling rapidly' : h.d3 <= -1.6 ? 'falling' : h.d3 <= -0.6 ? 'falling slowly' : h.d3 < 0.6 ? 'steady' : 'rising';
  const word = s => s >= F.prime ? 'Prime' : s >= F.good ? 'Good' : s >= 45 ? 'Fair' : 'Slow';
  // The app can look at another spot. The alert job never calls this, so alerts stay on the place above.
  const home = { lat: F.lat, lon: F.lon, place: F.place, frozen: null }, setPlace = p => Object.assign(F, home, p);
  root.FISHING = { ...F, home, setPlace, spot: () => F, url, hours, windows, due, trend, word, clock, local, hourOf, moonEvents, sunEvents };
  if (typeof module === 'object' && module.exports) module.exports = root.FISHING;
})(typeof window === 'object' ? window : globalThis);
