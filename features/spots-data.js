'use strict';
/* What each fish tends to like, by season, and how well it is doing in a lake. No map or page code: the app, the lake list and
   scripts/lake-scores.js (which makes data/lakes.json) all read this, so their scores agree. After changing anything here or in
   spots-math.js, run that script again. The depths are common fishing advice, not measurements. */
(function (root) {
  const DAY = 864e5, SpotMath = typeof require === 'function' && typeof module === 'object' ? require('./spots-math.js') : root.SpotMath;
  /* ---------- parts of the season ---------- */
  // from: first day (month-day). mid: a day in the middle, for features that want a date.
  const WHEN = { early: { label: 'Early ice', ice: true, from: '12-01', mid: '12-20' }, mid: { label: 'Midwinter', ice: true, from: '01-11', mid: '01-31' }, late: { label: 'Late ice', ice: true, from: '02-21', mid: '03-20' },
    spring: { label: 'Spring', from: '04-21', mid: '05-18' }, summer: { label: 'Summer', from: '06-16', mid: '07-31' }, fall: { label: 'Fall', from: '09-16', mid: '10-20' } };
  // The part of the season on a date, on ice or not. `ice` comes from features/ice.js.
  const season = (d, ice) => { const k = String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    if (ice) return k >= '08-01' || k < WHEN.mid.from ? 'early' : k < WHEN.late.from ? 'mid' : 'late';
    return k < WHEN.summer.from ? 'spring' : k < WHEN.fall.from ? 'summer' : 'fall'; };

  /* ---------- what each fish likes ---------- */
  // How much each kind of place suits, 0 to 1.
  const EDGE = { hump: 1, point: .95, turn: .7, break: .75, slope: .35, flat: .25, hole: .25 };       // structure next to deep water
  const WEED = { hump: .75, point: .9, turn: .95, break: .8, slope: .6, flat: .75, hole: .1 };        // around the weed edge
  const BAY = { hump: .2, point: .5, turn: 1, break: .4, slope: .7, flat: .9, hole: .1 };             // shallow, protected water
  const DEEP = { hump: .5, point: .5, turn: .6, break: .4, slope: .4, flat: .65, hole: 1 };           // out over the basin
  const ROAM = { hump: .9, point: .7, turn: .6, break: .6, slope: .45, flat: .9, hole: .5 };          // flats and the edges of humps
  // Per season: [depth to start, best from, best to, depth to stop, in feet], then the places liked.
  // `codes` are the DNR survey's fish codes. `ice: false` leaves a fish out of ice fishing. `weeds` ties its depths to how clear the water is.
  const FISH = {
    walleye: { name: 'Walleye', codes: 'WAE WAS SAR', clarity: true, early: [[6, 10, 18, 28], EDGE], mid: [[14, 20, 32, 42], EDGE], late: [[10, 16, 28, 38], EDGE], spring: [[3, 6, 15, 22], EDGE], summer: [[10, 15, 28, 38], EDGE], fall: [[12, 18, 32, 45], EDGE],
      tipIce: 'Walleyes feed on edges at dawn and dusk, so start on the shallow side then and slide deeper in the middle of the day.', tip: 'Walleyes move up shallow at dawn, dusk and on windy or cloudy days, and slide down the edge in bright sun.' },
    pike: { name: 'Northern pike', codes: 'NOP SIP', weeds: true, early: [[2, 5, 12, 18], WEED], mid: [[4, 7, 16, 25], WEED], late: [[2, 4, 10, 16], BAY], spring: [[2, 3, 8, 14], BAY], summer: [[5, 8, 18, 28], WEED], fall: [[5, 9, 20, 30], WEED],
      tipIce: 'Set tip-ups at a few depths, from the weeds down the drop-off.', tip: 'Work along weed edges. Bigger pike often go deeper and cooler in midsummer.' },
    perch: { name: 'Yellow perch', codes: 'YEP', early: [[4, 8, 18, 28], WEED], mid: [[14, 20, 36, 46], ROAM], late: [[4, 8, 20, 30], ROAM], spring: [[2, 4, 12, 18], BAY], summer: [[7, 12, 25, 35], ROAM], fall: [[8, 15, 30, 40], ROAM],
      tipIce: 'Perch roam in schools near bottom, so keep moving until you find them.', tip: 'Perch stay close to bottom in schools. If you catch one, stay put.' },
    crappie: { name: 'Crappie', codes: 'BLC WHC CRP HCR', early: [[7, 12, 28, 38], DEEP], mid: [[14, 20, 36, 48], DEEP], late: [[5, 10, 25, 35], DEEP], spring: [[1, 3, 8, 13], BAY], summer: [[6, 10, 20, 28], WEED], fall: [[12, 20, 35, 45], DEEP],
      tipIce: 'Crappies often hang well above the bottom, so check the whole water column.', tip: 'In spring look for reeds and wood in warm bays. Later they hang off weed edges, often above the bottom.' },
    bluegill: { name: 'Sunfish and bluegill', codes: 'BLG PMK HSF GSF SUN LES', weeds: true, early: [[2, 6, 13, 20], WEED], mid: [[8, 13, 27, 34], DEEP], late: [[2, 5, 12, 20], BAY], spring: [[1, 2, 7, 11], BAY], summer: [[4, 7, 16, 23], WEED], fall: [[6, 11, 22, 30], WEED],
      tipIce: 'Look for weeds that are still green. As they die back, sunfish move out toward deeper water.', tip: 'Smaller sunfish stay shallow. Bigger ones are often out at the deep weed edge.' },
    bass: { name: 'Largemouth bass', codes: 'LMB', weeds: true, early: [[3, 6, 14, 22], WEED], mid: [[6, 10, 20, 28], WEED], late: [[3, 6, 15, 22], WEED], spring: [[1, 2, 8, 13], BAY], summer: [[3, 6, 16, 23], WEED], fall: [[4, 8, 18, 26], WEED],
      tipIce: 'Bass bite slowly under ice. Small baits near green weeds work best.', tip: 'Weeds, docks and reeds matter as much as depth. The depth map can’t show those.' },
    smallmouth: { name: 'Smallmouth bass', codes: 'SMB', early: [[12, 20, 35, 45], EDGE], mid: [[15, 24, 38, 48], EDGE], late: [[12, 20, 35, 45], EDGE], spring: [[2, 4, 12, 18], EDGE], summer: [[5, 9, 22, 32], EDGE], fall: [[10, 16, 32, 42], EDGE],
      tipIce: 'Smallmouth bunch up deep and barely move in winter.', tip: 'Smallmouth like rock and gravel. If the bottom here is mud, try the next spot.' },
    muskie: { name: 'Muskie', codes: 'MUE TME', ice: false, weeds: true, spring: [[2, 5, 13, 20], WEED], summer: [[4, 8, 18, 30], { ...WEED, hump: 1, point: 1 }], fall: [[6, 12, 28, 40], EDGE],
      tip: 'Low light and wind help. In fall, work the steeper edges close to deep water.' },
    laketrout: { name: 'Lake trout', codes: 'LAT SPT', early: [[25, 35, 65, 100], EDGE], mid: [[28, 40, 90, 130], EDGE], late: [[25, 35, 80, 120], EDGE], spring: [[5, 10, 35, 60], EDGE], summer: [[35, 50, 90, 130], EDGE], fall: [[10, 20, 50, 80], EDGE],
      tipIce: 'Lake trout use the whole water column, so fish from the bottom right up to the ice.', tip: 'They need cold water, so they’re deep in summer and can be shallow in spring.' },
    trout: { name: 'Stream trout', codes: 'RBT BNT BKT TIT', early: [[2, 5, 15, 25], WEED], mid: [[4, 8, 22, 32], WEED], late: [[2, 5, 18, 28], WEED], spring: [[2, 5, 15, 25], WEED], summer: [[12, 18, 35, 50], EDGE], fall: [[3, 6, 18, 30], WEED],
      tipIce: 'Trout cruise close to shore under ice, often just below it.', tip: 'Trout cruise. Early and late they’re near shore; in summer they go down to cooler water.' },
    whitefish: { name: 'Tullibee and whitefish', codes: 'TLC CIS LKW', early: [[22, 30, 50, 65], DEEP], mid: [[30, 48, 80, 100], DEEP], late: [[25, 38, 62, 80], DEEP], spring: [[10, 20, 50, 70], DEEP], summer: [[28, 38, 65, 90], DEEP], fall: [[5, 12, 40, 60], EDGE],
      tipIce: 'They school over deep water and hang well above the bottom.', tip: 'They need cold water with oxygen, so they hang over deep water in summer.' },
    eelpout: { name: 'Eelpout (burbot)', codes: 'BUB', early: [[18, 25, 50, 75], EDGE], mid: [[16, 24, 50, 75], EDGE], late: [[8, 14, 40, 60], EDGE], spring: [[25, 35, 70, 100], DEEP], summer: [[35, 45, 90, 130], DEEP], fall: [[25, 35, 65, 90], EDGE],
      tipIce: 'Eelpout feed after dark, right on the bottom. They come shallower late in winter.', tip: 'They hold in the deepest, coldest water once it warms up.' },
    catfish: { name: 'Catfish', codes: 'CCF FCF', early: [[12, 18, 40, 60], DEEP], mid: [[14, 20, 45, 65], DEEP], late: [[12, 18, 40, 60], DEEP], spring: [[2, 4, 14, 22], BAY], summer: [[4, 8, 20, 30], ROAM], fall: [[8, 14, 30, 45], DEEP],
      tipIce: 'Winter catfish pack into the deepest holes and hardly move.', tip: 'After dark they come up on flats to feed.' } };
  // Weeds and light reach deeper in clear water, so those fish do too. 10 ft is a middling lake; clear is how far down the DNR's disk could be seen.
  function wants(fish, when, clear) { const [range, like] = FISH[fish][when]; const m = clear > 0 && (FISH[fish].weeds || FISH[fish].clarity) ? Math.max(.75, Math.min(1.3, 1 + (clear - 10) * .03)) : 1; return { range: range.map(v => v * m), like }; }

  // Fish people go after, in the order shown, each with the net that catches it best.
  const G = 'Standard gill nets', T = 'Standard trap nets', NETS = { WAE: G, SAR: G, NOP: G, YEP: G, BLC: T, WHC: T, BLG: T, PMK: T, HSF: T, LAT: G, LKW: G, TLC: G, RBT: G, BNT: G, BKT: G, CCF: G, WHB: G, RKB: T, MUE: 0, TME: 0, LMB: 0, SMB: 0 };

  /* ---------- how a fish is doing ---------- */
  // surveys: newest first, each { date, standard, fish: [the DNR's catch rows] }. Gives 0 to 1 for each fish.
  function health(surveys, t) { const all = (surveys || []).filter(s => s.fish.length), s = all.find(s => s.standard) || all[0], age = s ? (t - Date.parse(s.date)) / (365.25 * DAY) : null, fish = {}, seen = {};
    for (const [k, f] of Object.entries(FISH)) { const codes = f.codes.split(' '), mine = (s?.fish || []).filter(c => codes.includes(c.species)), nets = []; seen[k] = all.some(x => x.fish.some(c => codes.includes(c.species)));
      // One net per kind of fish, the one that catches it best. Bass and muskie rarely end up in nets, so they count as caught but not rated.
      for (const code of new Set(mine.map(c => c.species))) { const best = NETS[code], usual = mine.filter(c => c.species === code && /^Standard (gill|trap) nets$/.test(c.gear) && +(c.quartileCount || '').split('-')[1] > 0), c = best !== 0 && (usual.find(c => c.gear === best) || usual[0]), [lo, hi] = c ? c.quartileCount.split('-').map(Number) : [0, 0]; nets.push({ rate: c ? +c.CPUE || 0 : 0, lo, hi }); }
      const netted = nets.filter(x => x.hi > 0); fish[k] = SpotMath.doing(netted.length ? netted : nets.length ? nets : seen[k] ? [{ rate: 0, lo: 1, hi: 2 }] : [], age); }
    return { fish, seen, year: s ? new Date(s.date).getUTCFullYear() : null, old: age > 10 }; }
  // One number for a whole lake: the average of its three best spots.
  const lakeScore = scores => scores.length ? Math.round(scores.slice().sort((a, b) => b - a).slice(0, 3).reduce((t, x) => t + x, 0) / Math.min(3, scores.length)) : 0;

  root.SpotData = { WHEN, FISH, NETS, season, wants, health, lakeScore };
  if (typeof module === 'object' && module.exports) module.exports = root.SpotData;
})(typeof window === 'object' ? window : globalThis);
