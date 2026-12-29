'use strict';
/* Makes data/lakes.json, the list behind "Find a lake": every Minnesota lake with a DNR depth map, scored for each fish and season.
   Run about once a year, or after changing features/spots-data.js or features/spots-math.js:
     node scripts/lake-scores.js <folder for downloads>
   It asks the DNR for about 1,800 surveys, four at a time, which takes several minutes. Finished downloads in the folder are reused,
   so use an empty folder to get fresh ones. Then raise `version` in files.js. */
const fs = require('fs'), path = require('path'), D = require('../features/spots-data.js'), M = require('../features/spots-math.js');
const dir = process.argv[2]; if (!dir) throw new Error('Give a folder for the downloads'); fs.mkdirSync(path.join(dir, 's'), { recursive: true });
const R = 'https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/', FINDER = 'https://maps.dnr.state.mn.us/cgi-bin/lakefinder/detail.cgi?type=lake_survey&id=';
const json = async u => { for (let k = 0; ; k++) try { const r = await fetch(u, { signal: AbortSignal.timeout(60000) }); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); if (j.error) throw new Error(j.error.message); return j; } catch (e) { if (k > 3) throw e; await new Promise(r => setTimeout(r, 3000)); } };
const kept = async (name, make) => { const f = path.join(dir, name); if (!fs.existsSync(f)) fs.writeFileSync(f, JSON.stringify(await make())); return JSON.parse(fs.readFileSync(f)); };
async function rows(layer, fields, extra = {}) { const out = []; for (;;) { const j = await json(`${R}${layer}/query?` + new URLSearchParams({ where: '1=1', outFields: fields, outSR: 4326, geometryPrecision: 5, orderByFields: 'objectid', resultOffset: out.length, resultRecordCount: 1000, f: 'geojson', ...extra })); out.push(...j.features); if (!j.features.length) return out; } }
// UTM zone 15 to longitude and latitude, near enough for a dot on the map.
function lonLat(x, y) { const a = 6378137, e = .00669438, k = .9996, q = e / (1 - e), m = y / k / (a * (1 - e / 4 - 3 * e * e / 64)), e1 = (1 - Math.sqrt(1 - e)) / (1 + Math.sqrt(1 - e));
  const p = m + (1.5 * e1 - 27 / 32 * e1 ** 3) * Math.sin(2 * m) + 21 / 16 * e1 ** 2 * Math.sin(4 * m) + 151 / 96 * e1 ** 3 * Math.sin(6 * m), s = Math.sin(p), c = Math.cos(p), t = Math.tan(p), n = a / Math.sqrt(1 - e * s * s), r = a * (1 - e) / (1 - e * s * s) ** 1.5, T = t * t, C = q * c * c, d = (x - 500000) / (n * k);
  const lat = p - n * t / r * (d * d / 2 - (5 + 3 * T + 10 * C - 4 * C * C - 9 * q) * d ** 4 / 24), lon = (d - (1 + 2 * T + C) * d ** 3 / 6 + (5 - 2 * C + 28 * T) * d ** 5 / 120) / c; return [+(lon * 180 / Math.PI - 93).toFixed(4), +(lat * 180 / Math.PI).toFixed(4)]; }

(async () => {
  const lakes = await kept('lakes.json', async () => (await rows('env_lakes_surveyed_by_mndnr/MapServer/0', 'fw_id,dowlknum,pw_basin_name,acres,cty_name,center_utm_x,center_utm_y', { returnGeometry: false })).map(f => f.properties));
  const access = await kept('access.json', async () => (await rows('struc_water_access_sites/MapServer/0', 'dow_lake_id,launch_type')).map(f => f.properties));
  const depth = await kept('depth.json', async () => { const d = {}; for (const f of await rows('water_lake_bathymetry/MapServer/0', 'dowlknum,abs_depth', { maxAllowableOffset: .00004 })) if (f.geometry) for (const c of f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates) (d[f.properties.dowlknum] ||= []).push({ d: Math.abs(f.properties.abs_depth || 0), c }); return d; });
  const ramp = new Map(); for (const a of access) if (a.dow_lake_id) { const k = a.dow_lake_id.slice(0, 6), v = a.launch_type === 'Trailer Launch' ? 2 : 1; ramp.set(k, Math.max(v, ramp.get(k) || 0)); }
  const todo = [...new Map(lakes.filter(l => depth[l.dowlknum]).map(l => [l.dowlknum, l])).values()].sort((a, b) => a.dowlknum < b.dowlknum ? -1 : 1), fish = Object.keys(D.FISH), when = Object.keys(D.WHEN), out = []; let next = 0, skipped = 0;
  const work = async () => { while (next < todo.length) { const l = todo[next++], j = await kept(`s/${l.dowlknum}.json`, () => json(FINDER + l.dowlknum)), r = j.result || {}, g = M.grid(depth[l.dowlknum], 120000); if (!g) { skipped++; continue; }
    const surveys = (r.surveys || []).map(s => ({ date: s.surveyDate, standard: s.surveyType === 'Standard Survey', fish: (s.fishCatchSummaries || []).filter(c => c.totalCatch > 0) })).sort((a, b) => a.date < b.date ? 1 : -1), h = D.health(surveys, Date.now());
    // Two digits for each fish and season. 00 means it isn't suggested: never caught in a survey here, or not fished on ice.
    const s = fish.map(f => when.map(w => { if (!D.FISH[f][w] || (h.year && !h.seen[f])) return '00'; const v = D.lakeScore(M.find(g, D.wants(f, w, +r.averageWaterClarity || 0)).spots.map(p => M.score(p.shape, h.fish[f]))); return String(Math.min(99, v)).padStart(2, '0'); }).join('')).join('');
    const n = (l.pw_basin_name || '').trim(); out.push([l.dowlknum, !n ? 'Unnamed lake' : /\blake\b|\(/i.test(n) ? n : n + ' Lake', (l.cty_name || '').trim(), Math.round(l.acres), ...lonLat(l.center_utm_x, l.center_utm_y), ramp.get(l.dowlknum.slice(0, 6)) || 0, h.year || 0, s]); } };
  await Promise.all([work(), work(), work(), work()]); out.sort((a, b) => a[0] < b[0] ? -1 : 1);
  const file = path.join(__dirname, '../data/lakes.json'); fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `{"made":"${new Date().toISOString().slice(0, 10)}","fish":${JSON.stringify(fish)},"when":${JSON.stringify(when)},"lakes":[\n${out.map(l => JSON.stringify(l)).join(',\n')}\n]}\n`);
  console.log(`${out.length} lakes written, ${skipped} without enough depth detail`);
})();
