'use strict';
/* Whether a piece of state land is generally open to hunting. Used by state-land.js for the "Huntable only" option.
   Checked December 2026 against: the DNR's natural area list (dnr.state.mn.us/snas/rules.html), state park hunting page
   (dnr.state.mn.us/state-parks/hunting.html) and Minnesota Rules 6230.0200 for wildlife areas. Recheck each summer,
   before the fall seasons. Aquatic area uses are read live from the DNR. When unsure, a place gets the more cautious answer. */
window.HUNTING = (() => {
  // ok: shown by "Huntable only". short: on the list. long: on the place's own page.
  const STATUS = {
    open: { ok: true, short: '', long: 'Generally open to hunting in season' },
    limits: { ok: true, short: 'hunting limits', long: 'Open to hunting, with limits' },
    part: { ok: true, short: 'partly open', long: 'Partly open to hunting' },
    pass: { ok: true, short: 'needs validation', long: 'Open to hunters with a validation' },
    permit: { ok: true, short: 'permit hunts only', long: 'Special hunts by permit only' },
    check: { ok: false, short: 'check hunting rules', long: 'Hunting rules not confirmed' },
    closed: { ok: false, short: 'closed to hunting', long: 'Not generally open to hunting' },
  };
  // Natural areas the DNR lists as open: all hunting, all hunting on a peatland, deer only, or waterfowl (fowl) only.
  // A third entry names the only unit that is open. Any natural area that isn't here is treated as closed.
  const SNA = {
    SNA02037: ['deer', "only by archery"],   // Avon Hills Forest
    SNA02067: ['deer'],   // Brownsville Bluff
    SNA02034: ['deer', "only by archery"],   // Cedar Mountain
    SNA02028: ['deer', "only by archery"],   // Chisholm Point Island
    SNA00955: ['deer', '', 'Bicentennial'],   // Felton Prairie
    SNA01084: ['deer', "only by archery"],   // Gully Fen
    SNA01013: ['deer', "only muzzleloader by permit through Jay Cooke State Park; changes each year"],   // Hemlock Ravine
    SNA00966: ['deer'],   // Iron Springs Bog
    SNA00958: ['deer', "firearms only, including muzzleloader season; changes each year"],   // Itasca Wilderness Sanctuary
    SNA01037: ['deer', "only by permit through Great River Bluffs State Park; changes each year"],   // King's and Queen's Bluffs
    SNA01094: ['deer', "only select units of site, see map for details"],   // Lake Alexander Woods
    SNA02065: ['deer', "only by archery"],   // Lawrence Creek
    SNA01017: ['deer', "only by archery and firearm on specific dates, see regulations; changes each year"],   // Moose Mountain
    SNA01062: ['deer', "only muzzleloader by permit through Nerstrand Big Woods State Park; changes each year"],   // Prairie Creek Woods
    SNA01067: ['deer', "only antlerless"],   // Prairie Smoke Dunes
    SNA01099: ['deer', "either sex by permit; changes each year"],   // Zumbro Falls Woods
    SNA01078: ['fowl'],   // Big Island
    SNA01007: ['fowl'],   // Pine and Curry Island
    SNA02069: ['all'],   // Antelope Valley
    SNA02066: ['all'],   // Badoura Jack Pine Woodland
    SNA01035: ['all'],   // Black Lake Bog
    SNA02059: ['all'],   // Boltuck-Rice Forever Wild
    SNA01014: ['all'],   // Caldwell Brook Cedar Swamp
    SNA01030: ['all'],   // Cannon River Turtle Preserve
    SNA02062: ['all'],   // Cedar Rock
    SNA02049: ['all'],   // Dinner Creek
    SNA02045: ['all'],   // Franconia Bluffs
    SNA01068: ['all'],   // Gustafson's Camp
    SNA01047: ['all'],   // Hovland Woods
    SNA01056: ['all'],   // Joseph A. Tauer Prairie
    SNA02056: ['all'],   // La Salle Lake
    SNA01023: ['all'],   // Ladies Tresses Swamp
    SNA02046: ['all'],   // Lester Lake
    SNA02054: ['all'],   // Little Too Much Lake
    SNA01063: ['all'],   // Lost 40
    SNA01070: ['all', "only deer hunting allowed within Scherer Conservation Unit"],   // Lutsen
    SNA01033: ['all'],   // McGregor Marsh
    SNA02060: ['all'],   // Mille Lacs Moraine
    SNA02070: ['all'],   // Mississippi Oxbow
    SNA01059: ['all', "only on unit north of Highway 16"],   // Mound Prairie
    SNA02026: ['all'],   // Mound Spring Prairie
    SNA02032: ['all'],   // Myhr Creek Ridge
    SNA02055: ['all'],   // Potato Lake
    SNA01026: ['all'],   // Prairie Coteau
    SNA00001: ['all'],   // River Warren Outcrops
    SNA01058: ['all'],   // Rushford Sand Barrens
    SNA00989: ['all'],   // Santee Prairie
    SNA00999: ['all', "only by archery"],   // Savage Fen
    SNA02018: ['all', "only by archery"],   // Seminary Fen
    SNA01042: ['all'],   // Spring Beauty Northern Hardwoods
    SNA02038: ['all'],   // St. Wendel Tamarack Bog
    SNA01065: ['all'],   // Two Rivers Aspen Parkland
    SNA01039: ['all'],   // Uncas Dunes
    SNA01048: ['all'],   // Wabu Woods
    SNA02063: ['all'],   // Watrous Island
    SNA01024: ['all'],   // Yellow Bank Hills
    SNA02002: ['peat'],   // East Rat Root River Peatland
    SNA02001: ['peat', "except no waterfowl hunting on Hole in the Bog Lake, which is a waterfowl refuge"],   // Hole in the Bog Peatland
    SNA01072: ['peat', "Non-toxic ammunition is required on portions of site"],   // Lost Lake Peatland
    SNA02003: ['peat'],   // Lost River Peatland
    SNA02004: ['peat'],   // Luxemberg Peatland
    SNA01073: ['peat'],   // Mulligan Lake Peatland
    SNA02005: ['peat'],   // Myrtle Lake Peatland
    SNA02007: ['peat'],   // Norris Camp Peatland
    SNA01098: ['peat'],   // North Black River Peatland
    SNA02008: ['peat'],   // Pine Creek Peatland
    SNA02009: ['peat'],   // Red Lake Peatland
    SNA02010: ['peat', "Non-toxic ammunition is required on portions of site"],   // Sand Lake Peatland
    SNA02011: ['peat'],   // South Black River Peatland
    SNA02012: ['peat'],   // Sprague Creek Peatland
    SNA02014: ['peat'],   // West Rat Root River Peatland
    SNA02015: ['peat'],   // Winter Road Lake Peatland
  };
  const SNA_KIND = { all: 'The DNR lists it for all hunting', peat: 'The DNR lists it for all hunting', deer: 'Deer hunting only', fowl: 'Waterfowl hunting only' };
  // Wildlife areas with their own rules. Others are open, or get "limits" when the DNR's notes mention any.
  const WMA = Object.assign(Object.create(null), Object.fromEntries(['01035', '01717', '01142', '01192', '01264', '01484', '01361', '00833', '01370', '01723', '00793'].map(c => ['WMA' + c, ['closed', 'Closed to all hunting.']])), {
    WMA01526: ['closed', 'Closed, apart from special youth hunts and hunts for people with disabilities.'],                       // Sand Prairie
    WMA01710: ['closed', 'Not open for general hunting. It has special hunts for people with disabilities.'],                     // Becklin Homestead
    WMA00625: ['closed', 'The DNR says there is currently no public hunting access.'],                                            // Kertsonville
    WMA01178: ['part', 'The part north and east of Highway 61 is closed to all hunting.'],                                        // Perched Valley
    WMA01272: ['limits', 'Open only for waterfowl, during the waterfowl season.'],                                                // Gold Portage
    WMA01583: ['limits', 'Archery deer hunting only. Closed to firearms hunting and trapping.'],                                  // Bass Brook
    WMA01588: ['limits', 'Closed to firearms hunting and trapping.'],                                                             // Schrafel
    WMA01261: ['limits', 'Closed to firearms hunting. Open to archery and trapping.'],                                            // Mentel
    WMA01874: ['limits', 'Archery deer hunting only.'],                                                                           // St. Michael Meadows
    WMA01205: ['limits', 'Archery in posted areas, and shotguns with BBB or smaller shot in posted areas during small game season.'],  // Bayport
    WMA00985: ['limits', 'Archery in posted areas, and shotguns with BBB or smaller shot in posted areas during small game season.'],  // Hastings
    WMA00984: ['limits', 'No waterfowl or firearms deer hunting.'],                                                               // Gordon W. Yeager
    WMA01444: ['limits', 'Closed to waterfowl hunting.'],                                                                         // Eastside
    WMA02080: ['limits', 'Closed to firearms deer hunting.'],                                                                     // Bruce J. Schwartz
  });
  // State parks that held special permit hunts in fall 2026.
  const key = s => String(s || '').toLowerCase().replace(/[^a-z]/g, '');
  const PARKS = new Set(['Afton', 'Banning', 'Beaver Creek Valley', 'Big Stone Lake', 'Blue Mounds', 'Buffalo River', 'Camden', 'Cascade River', 'Crow Wing', 'Forestville/Mystery Cave', 'Franz Jevne', 'Frontenac', 'Glacial Lakes', 'Gooseberry Falls', 'Great River Bluffs', 'Hayes Lake', 'Itasca', 'Jay Cooke', 'Judge C.R. Magney', 'Kilen Woods', 'Lake Bemidji', 'Lake Bronson', 'Lake Carlos', 'Lake Louise', 'Lake Maria', 'Lake Shetek', 'Lake Vermilion-Soudan Underground Mine', 'Maplewood', 'McCarthy Beach', 'Minneopa', 'Minnesota Valley', 'Myre-Big Island', 'Nerstrand Big Woods', 'Old Mill', 'Rice Lake', 'Sakatah Lake', 'Savanna Portage', 'Scenic', 'Schoolcraft', 'Sibley', 'Split Rock Lighthouse', 'St. Croix', 'Tettegouche', 'Whitewater', 'Wild River', "William O'Brien", 'Zippel Bay'].map(key));
  // A sentence in the DNR's notes that is about hunting or entry, and takes something away.
  const LIMIT = s => s.split(/(?<=[.!?*;])\s+/).some(t => /hunt|firearm|shotgun|slug|archery|trespass|sanctuary|refuge|closed to (all|the public)/i.test(t) && /\b(clos(ed|es|ure)|no|not|only|prohibit(ed|s)?|restrict(ed|ions?)|limited|refuge|sanctuary|lottery|permit)\b/i.test(t));

  // place: from state-land.js. uses: DNR use types for an aquatic area, or undefined if not known. parksKnown: the open park areas loaded.
  function of(o, uses, parksKnown) { const code = String(o.code || '').trim().slice(0, 8), is = (s, note = '') => ({ ...STATUS[s], id: s, note });
    if (o.k === 'wma') { const w = WMA[code]; if (w) return is(w[0], w[0] === 'limits' && LIMIT(o.limits || '') ? '' : w[1]); return o.refuge || LIMIT(o.limits || '') ? is('limits') : is('open'); }
    if (o.k === 'forest') return is('open', 'State game refuges inside a state forest are closed unless the DNR lists them as open.');
    if (o.k === 'other') return is('open');
    if (o.k === 'wia') return is('pass');
    if (o.k === 'sna') { if (!code) return is('check'); const s = SNA[code]; if (!s || (s[2] && s[2] !== o.unitName)) return is('closed', 'It isn’t on the DNR’s list of natural areas open to hunting.');
      const note = `${SNA_KIND[s[0]]}${s[1] ? ', ' + s[1] : ''}.${s[0] === 'peat' ? '' : ' Firearm hunters must use non-toxic ammunition.'}`; return is(/by permit/.test(s[1]) ? 'permit' : s[0] === 'deer' || s[0] === 'fowl' || s[1] ? 'limits' : 'open', note); }
    if (o.k === 'ama') { if (!uses) return is('check'); const open = uses.includes('General Use'), more = uses.filter(u => u !== 'General Use'); return !uses.length ? is('check') : !open ? is(uses.some(u => /^general/i.test(u)) ? 'check' : 'closed', `The DNR lists it as ${uses.join(' and ').toLowerCase()}.`) : more.length ? is('part', `The DNR lists part for general use, which includes hunting, and part as ${more.join(' and ').toLowerCase()}.`) : is('open', 'The DNR lists it for general use, which includes hunting.'); }
    if (o.open) return /archery/i.test(o.open.about) ? is('limits') : is('part'); if (!parksKnown) return is('check');
    return PARKS.has(key(o.unitName)) ? is('permit', 'It had special permit hunts in fall 2026. Dates and permits change each year.') : is('closed'); }
  return { of };
})();
