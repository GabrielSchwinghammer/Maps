'use strict';
/* Works out likely fishing spots from a lake's depth lines. No map or page code, so it can be tested on its own.
   SpotMath.grid(lines) turns depth lines into a grid of depths; SpotMath.find(grid, want) picks spots from it.
   These are rules of thumb about where fish hold. Nothing here knows where fish were actually caught. */
(function (root) {
  const RAD = Math.PI / 180, FT = 3.28084;

  /* ---------- depth lines to a grid of depths, in feet ---------- */
  // lines: [{ d: feet, c: [[lon, lat], ...] }]. The shore and islands are the lines at 0 ft, which are closed loops.
  function grid(lines, maxCells = 420000) {
    const shore = lines.filter(l => l.d === 0 && l.c.length > 3); if (!shore.length || !lines.some(l => l.d > 0)) return null;
    let w = 180, s = 90, e = -180, n = -90; for (const l of shore) for (const [x, y] of l.c) { if (x < w) w = x; if (x > e) e = x; if (y < s) s = y; if (y > n) n = y; }
    const kx = 111320 * Math.cos((s + n) / 2 * RAD), ky = 110950, size = Math.max(8, Math.sqrt((e - w) * kx * (n - s) * ky / maxCells)), W = Math.ceil((e - w) * kx / size) + 5, H = Math.ceil((n - s) * ky / size) + 5;
    const X = lon => (lon - w) * kx / size + 2, Y = lat => (n - lat) * ky / size + 2, at = i => [w + (i % W - 1.5) * size / kx, n - ((i / W | 0) - 1.5) * size / ky];
    // Water is inside an odd number of shore loops, so islands come out as land.
    const water = new Uint8Array(W * H), cross = Array.from({ length: H }, () => []);
    for (const l of shore) for (let i = 0, j = l.c.length - 1; i < l.c.length; j = i++) { const ax = X(l.c[j][0]), ay = Y(l.c[j][1]), bx = X(l.c[i][0]), by = Y(l.c[i][1]);
      for (let r = Math.max(0, Math.ceil(Math.min(ay, by) - .5)); r + .5 < Math.max(ay, by) && r < H; r++) cross[r].push(ax + (r + .5 - ay) / (by - ay) * (bx - ax)); }
    cross.forEach((xs, r) => { xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let c = Math.max(0, Math.ceil(xs[k] - .5)); c + .5 < xs[k + 1] && c < W; c++) water[r * W + c] = 1; });
    // Cells a depth line passes through keep that depth. The rest are filled in smoothly between them.
    const sum = new Float32Array(W * H), hit = new Uint8Array(W * H);
    for (const l of lines) if (l.d > 0) for (let i = 1; i < l.c.length; i++) { const ax = X(l.c[i - 1][0]), ay = Y(l.c[i - 1][1]), bx = X(l.c[i][0]), by = Y(l.c[i][1]), m = Math.max(1, Math.ceil(Math.hypot(bx - ax, by - ay) * 1.5));
      for (let k = 0; k <= m; k++) { const q = (ay + (by - ay) * k / m | 0) * W + (ax + (bx - ax) * k / m | 0); if (water[q] && hit[q] < 200) { sum[q] += l.d; hit[q]++; } } }
    const known = new Float32Array(W * H).fill(-1); let deep = 0, cells = 0;
    for (let q = 0; q < known.length; q++) if (!water[q]) known[q] = 0; else { cells++; if (hit[q]) known[q] = sum[q] / hit[q]; }
    for (const l of lines) deep = Math.max(deep, l.d);
    if (cells < 40) return null;
    return { W, H, size, at, cellAt: ([lon, lat]) => [Math.round(X(lon) - .5), Math.round(Y(lat) - .5)], water, depth: fill(known, W, H), deep, cells, acres: cells * size * size / 4046.86 };
  }
  // Smooth fill between known cells: solve a small copy first, then use it as the starting guess for the full one.
  function fill(known, W, H) { const out = new Float32Array(W * H);
    if (W > 24 && H > 24) { const w = W + 1 >> 1, h = H + 1 >> 1, t = new Float32Array(w * h), n = new Uint8Array(w * h);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = known[y * W + x]; if (k >= 0) { const q = (y >> 1) * w + (x >> 1); t[q] += k; n[q]++; } }
      for (let q = 0; q < t.length; q++) t[q] = n[q] ? t[q] / n[q] : -1; const small = fill(t, w, h);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = small[(y >> 1) * w + (x >> 1)]; }
    for (let q = 0; q < out.length; q++) if (known[q] >= 0) out[q] = known[q];
    for (let k = 0; k < 24; k++) for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const q = y * W + x; if (known[q] < 0) { const v = (out[q - 1] + out[q + 1] + out[q - W] + out[q + W]) / 4; out[q] += 1.5 * (v - out[q]); } }
    return out; }

  /* ---------- the shape of the bottom ---------- */
  // Visits cells in order of depth from the starting ones, noting the worst depth met on the way to each. Used both ways round:
  // from shore it shows how deep you must go to reach a hump, and from the deepest water how shallow to reach another hole.
  function flood(g, starts, cost) { const { W, water } = g, N = Math.ceil(g.deep) + 2, best = new Int16Array(water.length).fill(-1), q = Array.from({ length: N }, () => []);
    for (const s of starts) { const c = Math.max(0, Math.min(N - 1, cost(s))); if (best[s] < 0) { best[s] = c; q[c].push(s); } }
    for (let c = 0; c < N; c++) for (let k = 0; k < q[c].length; k++) { const p = q[c][k]; for (const d of [-1, 1, -W, W, -W - 1, -W + 1, W - 1, W + 1]) { const t = p + d; if (!water[t] || best[t] >= 0) continue; const v = Math.max(c, Math.min(N - 1, Math.max(0, cost(t)))); best[t] = v; q[v].push(t); } }
    return best; }
  function shape(g) { if (g.shape) return g.shape; const { W, water, depth, deep } = g, edge = [], N = water.length; let low = 0;
    for (let i = 0; i < N; i++) if (water[i]) { if (!water[i - 1] || !water[i + 1] || !water[i - W] || !water[i + W]) edge.push(i); if (depth[i] > depth[low]) low = i; }
    const fromShore = flood(g, edge, i => Math.round(depth[i])), fromDeep = flood(g, [low], i => Math.round(deep - depth[i]));
    // Rings of cells to compare each spot with: about 80 and 160 m out, wider on big lakes.
    const R = Math.max(3, Math.min(400, Math.max(110, Math.sqrt(g.acres) * 2.2)) / g.size), ring = []; for (const f of [.5, 1]) for (let a = 0; a < 16; a++) ring.push([Math.round(Math.cos(a * Math.PI / 8) * R * f), Math.round(Math.sin(a * Math.PI / 8) * R * f)]);
    return g.shape = { fromShore, fromDeep, ring: [...new Set(ring.map(([x, y]) => y * W + x))], low, reach: Math.ceil(R) }; }
  function look(g, i) { const s = shape(g), { W, water, depth } = g, d = depth[i], x = i % W, y = i / W | 0; let up = 0, down = 0, land = 0, most = d, least = d, n = 0;
    for (const o of s.ring) { const q = i + o, qx = q % W; if (q < 0 || q >= depth.length || Math.abs(qx - x) > s.reach) { land++; up++; n++; continue; } const v = water[q] ? depth[q] : 0; if (!water[q]) land++; n++; if (v < d - .75) up++; else if (v > d + .75) down++; else { up += .5; down += .5; } if (v > most) most = v; if (v < least) least = v; }
    const slope = Math.hypot(depth[i + 1] - depth[i - 1], depth[i + W] - depth[i - W]) / (2 * g.size * FT) * 100;   // feet of drop per 100 ft
    const rise = s.fromShore[i] - d, pocket = d - (g.deep - s.fromDeep[i]);
    return { i, d, slope, most, least, up: up / n, land: land / n, x, y, rise, around: s.fromShore[i], pocket }; }
  // What kind of place it is, from strongest to weakest.
  function kind(p, deep) { const relief = Math.max(4, Math.min(6, deep * .08));
    if (p.rise >= relief && p.up <= .4) return 'hump';
    if (p.up >= .8 && (p.pocket >= relief || p.d >= deep * .85)) return 'hole';
    if (p.up <= .36 && p.most - p.d >= relief) return 'point';
    if (p.up >= .64 && p.up < .8 && p.slope >= 1.5 && p.most - p.least >= relief) return 'turn';
    if (p.slope >= 2.5) return 'break';
    if (p.most - p.least <= Math.max(3, p.d * .2) && p.land < .1) return 'flat';
    return 'slope'; }

  /* ---------- picking spots ---------- */
  // want: { range: [least, best from, best to, most] in feet, like: { hump, point, turn, break, hole, flat, slope: 0 to 1 }, wind: { from: degrees, mph } }
  function rater(g, want) { let [a, b, c, e] = want.range, shifted = false;
    // Too shallow a lake for the usual depth: look in the deepest part of what there is.
    if (g.deep < b) { shifted = true; e = c = g.deep + 1; b = g.deep * .75; a = g.deep * .5; }
    const fit = d => d < a || d > e ? 0 : d < b ? .35 + .65 * (d - a) / Math.max(.1, b - a) : d <= c ? 1 : .35 + .65 * (e - d) / Math.max(.1, e - c);
    // How good one place is, before any wind. Null where the depth is wrong for the fish.
    const rate = i => { const f = fit(g.depth[i]); if (!f) return null;
      const p = look(g, i), k = kind(p, g.deep), like = want.like[k] ?? .2; let s = f * like;
      s *= 1 + Math.min(.25, p.slope / 40) * (k === 'flat' || k === 'hole' ? 0 : 1);                                // sharper edges first
      if (k === 'hump') s *= 1 + Math.min(.2, p.rise / 100); if (k === 'point') s *= 1 + (.36 - p.up) * .6; if (k === 'hole') s *= 1 + Math.min(.2, p.pocket / 100);
      return { ...p, kind: k, base: s }; };
    return { rate, shifted, range: [a, b, c, e] }; }
  function find(g, want, count = 8) { const { W, water } = g; shape(g); const { rate, shifted, range } = rater(g, want);
    const step = Math.max(1, Math.round(25 / g.size)), list = []; let area = 0;
    for (let y = 2; y < g.H - 2; y += step) for (let x = 2; x < W - 2; x += step) { const i = y * W + x; if (!water[i]) continue; area += step * step; const p = rate(i); if (!p) continue;
      let s = p.base; if (want.wind && windward(g, i, want.wind)) { s *= 1.15; p.windy = true; }
      list.push({ ...p, score: s }); }
    // Best first, spread out so they cover the lake, and not all the same kind when others are nearly as good.
    list.sort((p, q) => q.score - p.score); const gap = Math.max(150, Math.min(2500, Math.sqrt(area) * g.size * .15)) / g.size, out = [], used = {};
    while (out.length < count) { let best, top = 0; for (const p of list) { if (p.score <= top) break; if (out.some(o => Math.hypot(o.x - p.x, o.y - p.y) < gap)) continue; const s = p.score * .88 ** (used[p.kind] || 0); if (s > top) { top = s; best = p; } }
      if (!best || top < .12) break; used[best.kind] = (used[best.kind] || 0) + 1; out.push(best); }
    out.sort((p, q) => q.base - p.base);   // strongest first, before any help from today's wind
    return { shifted, range, spots: out.map(p => ({ at: g.at(p.i), kind: p.kind, depth: p.d, top: p.kind === 'hump' ? crest(g, p) : null, around: p.around, most: p.most, least: p.least, slope: p.slope, windy: !!p.windy, shape: Math.min(1, p.base / 1.6) * (shifted ? .7 : 1) })) }; }
  // Every part of the lake rated from 0 (worst on this lake) to 1 (best on this lake), for coloring the map. -1 is land.
  // Rated on a coarser set of points, smoothed so nearby places blend, then stretched so each lake uses the whole range.
  function heat(g, want, most = 60000) { const { W, H, water } = g; shape(g); const { rate } = rater(g, want), st = Math.max(1, Math.ceil(Math.sqrt(g.cells / most))), w = Math.ceil(W / st), h = Math.ceil(H / st);
    let v = new Float32Array(w * h), n = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const X = Math.min(W - 3, x * st + (st >> 1)), i = Math.min(H - 3, y * st + (st >> 1)) * W + X; if (!water[i]) continue; n[y * w + x] = 1; v[y * w + x] = rate(i)?.base || 0; }
    const R = Math.max(1, Math.round(35 / (g.size * st)));
    for (let k = 0; k < 2; k++) for (const [d, len, step, rows] of [[1, w, w, h], [w, h, 1, w]]) { const V = new Float32Array(w * h), N = new Float32Array(w * h);
      for (let r = 0; r < rows; r++) { let a = 0, b = 0; const o = r * step; for (let c = -R; c < len; c++) { if (c + R < len) { a += v[o + (c + R) * d]; b += n[o + (c + R) * d]; } if (c - R - 1 >= 0) { a -= v[o + (c - R - 1) * d]; b -= n[o + (c - R - 1) * d]; } if (c >= 0) { V[o + c * d] = a; N[o + c * d] = b; } } }
      v = V; n = N; }
    const all = []; for (let q = 0; q < v.length; q++) { v[q] = n[q] > .5 ? v[q] / n[q] : -1; if (v[q] >= 0) all.push(v[q]); } all.sort((a, b) => a - b); const lo = all[0] || 0, hi = all[Math.floor(all.length * .985)] || 0;
    // Half by value and half by rank, so a lake with a few great places still shows which of the rest are better.
    const rank = x => { let a = 0, b = all.length; while (a < b) { const c = a + b >> 1; if (all[c] < x) a = c + 1; else b = c; } return a / all.length; };
    for (let q = 0; q < v.length; q++) if (v[q] >= 0) v[q] = hi > lo ? Math.min(1, .65 * (v[q] - lo) / (hi - lo) + .35 * rank(v[q])) : .5;
    const at = (x, y) => { let a = 0, b = 0; const X = (x + .5) / st - .5, Y = (y + .5) / st - .5, x0 = Math.floor(X), y0 = Math.floor(Y); for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const p = x0 + i, q = y0 + j; if (p < 0 || q < 0 || p >= w || q >= h) continue; const u = v[q * w + p]; if (u < 0) continue; const k = (i ? X - x0 : 1 - X + x0) * (j ? Y - y0 : 1 - Y + y0) + 1e-6; a += u * k; b += k; } return b ? a / b : 0; };
    return (x, y) => water[y * W + x] ? at(x, y) : -1; }
  // The shallowest depth on the same hump.
  function crest(g, p) { const f = shape(g).fromShore, seen = new Set([p.i]), todo = [p.i]; let top = p.d; while (todo.length && seen.size < 20000) { const q = todo.pop(); top = Math.min(top, g.depth[q]); for (const d of [-1, 1, -g.W, g.W]) { const t = q + d; if (g.water[t] && !seen.has(t) && f[t] === p.around && g.depth[t] < p.around - 1) { seen.add(t); todo.push(t); } } } return top; }
  // True on shallow sides the wind is pushing water toward: land close downwind, and a long stretch of open water upwind.
  function windward(g, i, { from, mph }) { if (!(mph >= 6)) return false; const dx = Math.sin(from * RAD), dy = -Math.cos(from * RAD), x = i % g.W, y = i / g.W | 0;
    const run = (sx, sy, max) => { for (let m = 0; m < max; m += g.size) { const X = Math.round(x + sx * m / g.size), Y = Math.round(y + sy * m / g.size); if (X < 0 || Y < 0 || X >= g.W || Y >= g.H || !g.water[Y * g.W + X]) return m; } return max; };
    return run(-dx, -dy, 300) < 300 && run(dx, dy, 1000) >= 1000; }

  /* ---------- the 0 to 100 score ---------- */
  // How well a fish is doing in a lake, 0 to 1, from the DNR's nets: its catch against the usual range for similar lakes.
  // `catches`: [{ rate, lo, hi }] from the newest survey that netted; empty when the fish wasn't caught. `age` in years, or null for no survey.
  function doing(catches, age) { if (age == null) return .45;
    const one = ({ rate: n, lo, hi }) => !(hi > 0) ? .5 : n < lo ? .2 + .25 * n / lo : n <= hi ? .45 + .3 * (n - lo) / Math.max(.01, hi - lo) : .75 + .25 * Math.min(1, (n - hi) / hi);
    const v = catches.length ? Math.max(...catches.map(one)) : .08; return age > 10 && catches.length ? .5 + (v - .5) * .6 : v; }   // an old survey counts for less
  // Multiplied, so a great shape can't make up for a fish that isn't there, and the reverse. The same scale is used on every lake.
  const score = (shape, fish) => Math.round(100 * shape ** .8 * fish ** .5);

  root.SpotMath = { heat, doing, score, grid, find, look, kind, shape };
  if (typeof module === 'object' && module.exports) module.exports = root.SpotMath;
})(typeof window === 'object' ? window : globalThis);
