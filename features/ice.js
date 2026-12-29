'use strict';
/* Ice fishing or open water, for a lake and the date. The DNR's climate office posts the day each lake froze over and opened up,
   reported by volunteers, for about 440 lakes. A lake that isn't on the list goes by its nearest neighbors.
   This is only about which kind of fishing to suggest. There is no public record of ice thickness (the DNR doesn't measure it),
   so nothing here may ever be worded as if the ice is safe. */
{
  const URLS = { in: 'https://maps.dnr.state.mn.us/cgi-bin/climatology/ice_in_by_year.cgi?year=', out: 'https://maps.dnr.state.mn.us/cgi-bin/climatology/ice_out_by_year.cgi?year=' };
  const md = d => String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'), nice = k => new Date(`2000-${k.slice(-5)}T12:00:00`).toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
  const order = k => (k = k.slice(-5)) < '08-01' ? '1' + k : '0' + k;   // so January comes after December
  const ask = async (kind, year) => { const r = await fetch(URLS[kind] + year, { signal: AbortSignal.timeout(7000) }), j = await r.json(); return j.results || []; };
  const memo = {};
  // { lakes: [[number, lon, lat, usual month-day, this season's date or '']] }, looked up at most once a day.
  function dates(kind, year) { return memo[kind + year] ||= (async () => { const k = 'icedates-' + kind, old = await get('kv', k).catch(() => null); if (old && old.year === year && (!navigator.onLine || Date.now() - old.t < DAY)) return old.lakes;
    try { const [usual, now] = await Promise.all([ask(kind, ''), ask(kind, year)]), seen = new Map(now.map(x => [x.id, x[`ice_${kind}_date`] || ''])), lakes = usual.map(x => [x.id, +x.lon, +x.lat, (x[`ice_${kind}_median_since_1950`] || '').slice(5), seen.get(x.id) || '']); if (!lakes.length) throw new Error('No ice dates');
      await put('kv', k, { t: Date.now(), year, lakes }).catch(() => {}); return lakes; } catch (e) { delete memo[kind + year]; if (old) return old.lakes.map(l => old.year === year ? l : [...l.slice(0, 4), '']); throw e; } })(); }
  // Gives { ice: true or false, text: why }. Never fails: with no dates to go on it uses the calendar.
  App.ice = async (at, dow, d = new Date()) => { const k = md(d), y = d.getFullYear(); if (k >= '05-25' && k < '10-15') return { ice: false, text: 'It’s open water season.' };
    const freezing = k >= '10-15' || k < '02-10', kind = freezing ? 'in' : 'out', iso = `${y}-${k}`;
    try { const list = await dates(kind, freezing && k < '08-01' ? y - 1 : y), mine = dow && list.find(l => l[0] === String(dow)), near = list.map(l => ({ l, mi: miles(at, [l[1], l[2]]) })).sort((a, b) => a.mi - b.mi).slice(0, 7).map(x => x.l), done = l => l[4] && l[4] <= iso;
      if (mine && done(mine)) return freezing ? { ice: true, text: `The DNR has this lake freezing over on ${nice(mine[4])}.` } : { ice: false, text: `The DNR has the ice going out here on ${nice(mine[4])}.` };
      const told = near.filter(done).length; if (told >= 3) return { ice: freezing, text: freezing ? 'Nearby lakes have been reported frozen over this season.' : 'The ice has been reported out on nearby lakes.' };
      const days = (mine?.[3] ? [mine] : near).map(l => l[3]).filter(Boolean).sort((a, b) => order(a) < order(b) ? -1 : 1), usual = days[days.length >> 1]; if (!usual) throw new Error('No usual date');
      const past = order(k) >= order(usual), ice = freezing ? past : !past;
      return { ice, text: mine?.[3] ? (freezing ? `This lake usually freezes over around ${nice(usual)}.` : `The ice usually goes out here around ${nice(usual)}.`) : freezing ? `Lakes around here usually freeze over around ${nice(usual)}.` : `The ice usually goes out around here near ${nice(usual)}.` };
    } catch { const ice = k >= '12-01' || k < '04-20'; return { ice, text: ice ? 'Set for ice fishing by the date.' : 'Set for open water by the date.' }; } };
}
