'use strict';
/* Distance and direction math for guidance. No map or page code here, so it can be tested on its own.
   Points are [lon, lat, ...]. Distances are in feet. */
const GuideMath = (() => {
  const R = Math.PI / 180, FT_LAT = 364567, CARD = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  const feet = (a, b) => { const h = Math.sin((b[1] - a[1]) * R / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin((b[0] - a[0]) * R / 2) ** 2; return 41804400 * Math.asin(Math.min(1, Math.sqrt(h))); };
  const bearing = (a, b) => { const dl = (b[0] - a[0]) * R, y = Math.sin(dl) * Math.cos(b[1] * R), x = Math.cos(a[1] * R) * Math.sin(b[1] * R) - Math.sin(a[1] * R) * Math.cos(b[1] * R) * Math.cos(dl); return (Math.atan2(y, x) / R + 360) % 360; };
  const cardinal = deg => CARD[Math.round(deg / 45) % 8];
  const dist = ft => ft < 1000 ? Math.round(ft / 10) * 10 + ' ft' : (ft / 5280).toFixed(ft < 52800 ? 1 : 0) + ' mi';

  // Turns recorded pieces into one line with the running distance at each point.
  function route(segs, reverse) { let pts = segs.flat().map(p => [p[0], p[1]]); if (reverse) pts.reverse();
    pts = pts.filter((p, i) => !i || p[0] !== pts[i - 1][0] || p[1] !== pts[i - 1][1]);
    const at = [0]; for (let i = 1; i < pts.length; i++) at.push(at[i - 1] + feet(pts[i - 1], pts[i])); return { pts, at, total: at.at(-1) || 0 }; }
  function pointAt(r, d) { if (d <= 0) return r.pts[0]; if (d >= r.total) return r.pts.at(-1); let i = r.at.findIndex(x => x >= d); const t = (d - r.at[i - 1]) / (r.at[i] - r.at[i - 1]), a = r.pts[i - 1], b = r.pts[i]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }

  /* Where am I along the route? Loops and out-and-back trails pass the same spot twice, so of the places
     nearly as close as the closest one, take the one nearest to where we last were (or the earliest). */
  function locate(r, p, last, slack = 60) { const kx = FT_LAT * Math.cos(p[1] * R), c = [];
    for (let i = 1; i < r.pts.length; i++) { const a = r.pts[i - 1], b = r.pts[i], ax = (a[0] - p[0]) * kx, ay = (a[1] - p[1]) * FT_LAT, dx = (b[0] - a[0]) * kx, dy = (b[1] - a[1]) * FT_LAT, L = dx * dx + dy * dy;
      const t = L ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / L)) : 0; c.push({ off: Math.hypot(ax + t * dx, ay + t * dy), along: r.at[i - 1] + t * (r.at[i] - r.at[i - 1]), at: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t] }); }
    if (!c.length) return null; const min = Math.min(...c.map(x => x.off)), near = c.filter(x => x.off <= min + slack);
    // Going forward is favored, which settles ties just after turning around at the end of an out-and-back.
    const want = last ?? 0; let best = near[0], bs = Infinity; for (const x of near) { const d = x.along - want, s = (d < 0 ? -3 * d : d) + 4 * (x.off - min); if (s < bs) { bs = s; best = x; } } return best; }
  return { feet, bearing, cardinal, dist, route, pointAt, locate };
})();
if (typeof module !== 'undefined') module.exports = GuideMath;
