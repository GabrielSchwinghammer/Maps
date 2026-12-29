'use strict';
/* Tap a lake to see its DNR fish surveys. Lake outlines come from the state's map server in map squares like the
   other layers. Each lake's surveys come from the DNR's LakeFinder when tapped, and are then kept on the phone in 'kv'. */
{
  const DNR = 'https://www.dnr.state.mn.us/lakefind/lake.html?id=';
  const SRC = { id: 'fishlakes', name: 'lake outlines', simplify: 0.00003,
    url: 'https://enterprise.gisdata.mn.gov/aghost/rest/services/us_mn_state_dnr/env_lakes_surveyed_by_mndnr/MapServer/0',
    fields: 'fw_id,dowlknum,pw_basin_name,acres,cty_name',
    map: p => ({ id: 'l' + p.fw_id, fw: p.fw_id, dow: p.dowlknum, name: p.pw_basin_name, acres: p.acres, county: p.cty_name }) };
  App.layer({ id: 'fishlakes', order: 65, label: 'Fish surveys', sub: 'Tap an outlined lake to see them', color: '#7fe3ff', data: { srcs: [SRC], z: 10, min: 10 }, layers: [
    { id: 'fishlakes-f', type: 'fill', source: 'fishlakes', before: 'parcels-hit', minzoom: 10, paint: { 'fill-opacity': 0 } },
    { id: 'fishlakes-l', type: 'line', source: 'fishlakes', before: 'parcels-hit', minzoom: 10, paint: { 'line-color': '#7fe3ff', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, 0.8, 15, 2] } } ] });

  // LakeFinder's own three-letter fish codes, each followed by the name. Game fish are listed first in a survey.
  const GAME = "BKTbrook trout|BLCblack crappie|BLGbluegill|BNTbrown trout|CCFchannel catfish|CHSChinook salmon|COScoho salmon|CRPcrappie|FCFflathead catfish|GSFgreen sunfish|HCRhybrid crappie|HSFhybrid sunfish|KOKkokanee|LATlake trout|LESnorthern sunfish|LKSlake sturgeon|LMBlargemouth bass|MUEmuskellunge|NOPnorthern pike|OSSorangespotted sunfish|PAHpaddlefish|PKSpink salmon|PMKpumpkinseed|RBTrainbow trout|RKBrock bass|SARsauger|SIPnorthern pike (silver phase)|SLSshovelnose sturgeon|SMBsmallmouth bass|SPTsplake|SUNsunfish|TITtiger trout|TMEtiger muskellunge|WAEwalleye|WAMwarmouth|WASwalleye/sauger|WHBwhite bass|WHCwhite crappie|WHPwhite perch|YEPyellow perch|YLByellow bass";
  const OTHER = "ABLAmerican brook lamprey|ALGalligator gar|ALWalewife|AMEAmerican eel|ARCArctic char|ARGArctic grayling|ASVAtlantic silverside|ATSAtlantic salmon|BCFblue catfish|BCSblackchin shiner|BDDbanded darter|BDSbanded sculpin|BFCblackfin cisco|BHCbighead carp|BHMbullhead minnow|BIBbigmouth buffalo|BKBblack buffalo|BKFbanded killifish|BKSbrook silverside|BLBblack bullhead|BLDbluntnose darter|BLHbullheads|BLSblue sucker|BLTbloater|BMSbigmouth shiner|BNDwestern blacknose dace|BNMbluntnose minnow|BNSblacknose shiner|BOFbowfin (dogfish)|BRBbrown bullhead|BRHblack redhorse|BRMbrassy minnow|BSDblackside darter|BSFbanded sunfish|BSSbluespotted sunfish|BSTbrook stickleback|BUBburbot|CAPcommon carp|CHLchestnut lamprey|CIScisco species|CMScarmine shiner|CNMcentral mudminnow|CPScarpsucker|CRCcreek chub|CRDcrystal darter|CSHcommon shiner|CSRcentral stoneroller|DARdarters|DSFdollar sunfish|DWSdeepwater sculpin|EMSemerald shiner|FHMfathead minnow|FLCflathead chub|FLGFlorida gar|FNDfinescale dace|FRDfreshwater drum|FSTfourspine stickleback|FTDfantail darter|GAPgrass carp|GHSghost shiner|GISgizzard shad|GLDgilt darter|GLRgolden redhorse|GOEgoldeye|GOFgoldfish|GOSgolden shiner|GRCgravel chub|GRRgreater redhorse|HFShighfin carpsucker|HHChornyhead chub|ILAlamprey ammocoete|IODIowa darter|JNDJohnny darter|KICkiyi|LCPleather carp|LEDleast darter|LGPlogperch|LKClake chub|LKWlake whitefish|LNDlongnose dace|LNGlongnose gar|LNSlongnose sucker|LSRlargescale stoneroller|MCPmirror carp|MDDmud darter|MMSmimic shiner|MOEmooneye|MTSmottled sculpin|NBLnorthern brook lamprey|NHSnorthern hog sucker|NPCNipigon cisco|NPS No particular species|NRDnorthern redbelly dace|NSTninespine stickleback|OTMminnows|OTSsuckers|OZMOzark minnow|PGMpugnose minnow|PGSpugnose shiner|PGWpygmy whitefish|PIRred breasted pirahna|PLSpallid shiner|PRDnorthern pearl dace|PRPpirate perch|PTMplains topminnow|QBSquillback|RBDrainbow darter|RBSrainbow smelt|RCSriver carpsucker|RDSred shiner|RDWround whitefish|RESredfin shiner|RFSrosyface shiner|RGBround goby|RHSredhorse|RIRriver ruffe|RRHriver redhorse|RSDredside dace|RVDriver darter|RVSriver shiner|SABsmallmouth buffalo|SBLsouthern brook lamprey|SCTsiscowet|SCUsculpin|SDMslender madtom|SDSsand shiner|SELsea lamprey|SFSspotfin shiner|SHCshoal chub|SHDslenderhead darter|SHIshiners|SHRshorthead redhorse|SHSspoonhead sculpin|SICsilver carp|SILsilver lamprey|SJCshortjaw cisco|SKJskipjack herring|SKMsuckermouth minnow|SLCsilver chub|SLMMississippi silvery minnow|SLRsilver redhorse|SMSslimy sculpin|SMTspeckled madtom|SNCshortnose cisco|SNGshortnose gar|SPCspeckled chub|SPGspotted gar|SPOspottail shiner|SPSspotted sucker|SRDsouthern redbelly dace|STBstriped bass|STCstonecat|STMstarhead topminnow|TILblue tilapia|TKSTopeka shiner|TLCtullibee (cisco)|TNGtubenose goby|TPMtadpole madtom|TRPtrout-perch|TSTthreespine stickleback|UK1unknown fish one|UK2unknown fish two|UK3unknown fish three|UK4unknown fish four|UK5unknown fish five|UK6unknown fish six|UK7unknown fish seven|UK8unknown fish eight|UK9unknown fish nine|WDSweed shiner|WSDwestern sand darter|WTSwhite sucker|YEByellow bullhead";
  const FISH = new Map([[GAME, 1], [OTHER, 0]].flatMap(([s, game]) => s.split('|').map(f => [f.slice(0, 3), { name: f.charAt(3).toUpperCase() + f.slice(4), game }])));
  const NETS = { 'Standard gill nets': 'Gill nets', 'Standard trap nets': 'Trap nets' };

  /* ---------- getting a lake's surveys ---------- */
  const API = 'https://maps.dnr.state.mn.us/cgi-bin/lakefinder/detail.cgi?type=lake_survey&id=', NONE = { surveys: [] };
  async function load(dow) { const k = 'lakesurvey-' + dow, old = await get('kv', k).catch(() => null);
    if (old && (!navigator.onLine || Date.now() - old.t < CONFIG.refreshDays * DAY)) return old;
    try { const r = await fetch(API + encodeURIComponent(dow), { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error('HTTP ' + r.status);
      const j = await r.json(); if (!j.result && !/not available/i.test(j.message || '')) throw new Error(j.message || 'Unexpected reply');
      const { surveys = [], maxDepthFeet: deep, averageWaterClarity: clear } = j.result || NONE;
      const d = { t: Date.now(), deep: +deep || 0, clear: +clear || 0, surveys: (surveys || []).map(s => ({ date: s.surveyDate, kind: s.surveySubType || s.surveyType, standard: s.surveyType === 'Standard Survey', notes: s.narrative || '',
        fish: (s.fishCatchSummaries || []).filter(c => c.totalCatch > 0), sizes: s.lengths || {} })).sort((a, b) => a.date < b.date ? 1 : -1) };
      await put('kv', k, d).catch(() => {}); return d;
    } catch (e) { if (old) return old; throw e; } }

  /* ---------- one survey ---------- */
  const nice = n => +n >= 10 ? String(Math.round(n)) : String(+(+n).toFixed(1)), range = s => (s || '').split('-').map(Number);
  // Smallest, largest and the middle half of the fish measured. The DNR pools lengths from all gear, and trawls, seines and
  // electrofishing take mostly young fish, so the middle half is left out when those are a fair share (`mixed`).
  function sizes(l, mixed) { const c = (l?.fishCount || []).map(([i, n]) => [+i, +n]).filter(x => x[1] > 0).sort((a, b) => a[0] - b[0]), total = c.reduce((t, x) => t + x[1], 0); if (!total) return '';
    const at = q => { let t = 0; for (const [i, n] of c) if ((t += n) >= q * total) return i; }, lo = c[0][0], hi = c[c.length - 1][0], a = at(.25), b = at(.75);
    return (lo === hi ? lo + ' in' : `${lo} to ${hi} in`) + (total >= 8 && hi > lo && !mixed ? `, about half were ${a === b ? a : a + ' to ' + b} in` : '') + ` (${total.toLocaleString('en-US')} measured${mixed ? ', including small fish from other gear' : ''})`; }
  function netLine(c) { const [lo, hi] = range(c.quartileCount), n = +c.CPUE, usual = hi >= 0;
    return el('div', {}, `${NETS[c.gear]}: ` + (n >= 0 ? `${n < 0.1 ? 'under 0.1' : nice(n)} per net` : c.totalCatch + ' caught'), usual && n >= 0 ? el('span', { className: n > hi ? 'fs-up' : n < lo ? 'fs-down' : 'mute' }, ` ${n > hi ? 'above' : n < lo ? 'below' : 'within'} usual (${lo} to ${hi})`) : null, +c.averageWeight >= 0.1 ? `, average ${nice(c.averageWeight)} lb` : ''); }
  function fishRow([code, list], s) { const other = list.filter(c => !NETS[c.gear]), sum = l => l.reduce((t, c) => t + +c.totalCatch, 0), size = sizes(s.sizes[code], sum(other) > 0.2 * sum(list));
    return el('div', { className: 'fs-fish' }, el('b', { textContent: FISH.get(code)?.name || code }), ...list.filter(c => NETS[c.gear]).sort((a, b) => a.gear < b.gear ? -1 : 1).map(netLine),
      other.length ? el('div', { textContent: 'Also: ' + other.map(c => `${(+c.totalCatch).toLocaleString('en-US')} by ${c.gear.toLowerCase()}`).join(', ') }) : null, size ? el('div', { textContent: 'Length: ' + size }) : null); }
  // The notes arrive as a web page fragment. Only its words are used.
  function notes(html) { const d = new DOMParser().parseFromString(html.replace(/<br\s*\/?>\s*<br\s*\/?>|<\/p>/gi, '\n\n'), 'text/html');
    return d.body.textContent.split(/\n\s*\n/).map(clean).filter(Boolean).map(t => el('p', { textContent: t })); }
  const more = (title, kids, isOpen) => kids.length ? el('details', { open: !!isOpen }, el('summary', { textContent: title }), ...kids) : null;
  function survey(s) { const by = new Map(); s.fish.forEach(c => by.set(c.species, [...(by.get(c.species) || []), c]));
    const best = l => Math.max(0, ...l.filter(c => NETS[c.gear]).map(c => +c.CPUE)), rows = [...by].sort((a, b) => best(b[1]) - best(a[1])), game = rows.filter(r => FISH.get(r[0])?.game), rest = rows.filter(r => !FISH.get(r[0])?.game);
    const text = notes(s.notes), set = Object.keys(NETS).map(g => { const c = s.fish.find(c => c.gear === g); return c && `${Math.round(c.gearCount)} ${NETS[g].toLowerCase()}`; }).filter(Boolean).join(' and ');
    return [el('p', { className: 'mute', textContent: s.kind + (set ? ', ' + set + ' set' : '') }), !rows.length && el('p', { textContent: text.length ? 'No catch numbers were posted for this one, only notes.' : 'The DNR hasn’t posted results for this one.' }),
      ...game.map(r => fishRow(r, s)), more(`Other fish (${rest.length})`, rest.map(r => fishRow(r, s)), !game.length), more('DNR notes', text, !rows.length),
      set && el('p', { className: 'mute', textContent: '“Usual” is the DNR’s normal range for similar lakes. Gill nets do best on walleye, pike and perch; trap nets on sunfish and crappie.' })].filter(Boolean); }

  const nameOf = p => { const n = clean(p.name); return !n ? 'Unnamed lake' : /\blake\b|\(/i.test(n) ? n : n + ' Lake'; };
  // What other features get when they add a button to a lake's panel. App.lakeAt gives the same for a point on the screen.
  const item = (p, at) => ({ at, dow: p.dow, name: nameOf(p), acres: p.acres, county: clean(p.county), surveys: () => load(p.dow) });
  App.lakeAt = (point, at) => { const l = rendered(point, { layers: ['fishlakes-f'] }).sort((a, b) => a.properties.acres - b.properties.acres)[0]; return l && item(l.properties, at); };
  // Ahead of property (200) and depth lines (300): lake parcels would otherwise take every tap. Both stay one tap away.
  App.tap(150, ({ at, point, box }) => { if (!layers.fishlakes) return false;
    const lake = rendered(point, { layers: ['fishlakes-f'] }).sort((a, b) => a.properties.acres - b.properties.acres)[0]; if (!lake) return false;
    const line = layers.depth && rendered(box, { layers: ['depth'] })[0];
    showLake(lake.properties, at, line && line.properties.d); return true; });

  function showLake(p, at, depth) { const body = el('div'), about = el('p', { className: 'mute' }), name = nameOf(p), parcel = layers.parcels && map.getZoom() >= 13 && parcelAt(at);
    const size = [Math.round(p.acres).toLocaleString('en-US') + ' acres', clean(p.county) && clean(p.county) + ' County']; about.textContent = size.filter(Boolean).join(', ');
    // Buttons other features add for this spot, such as state land. The pin button there names the parcel, so the lake has its own.
    const extra = App.actions('parcel', { at, feature: parcel || { properties: {} } }).filter(b => b.textContent !== 'Save as pin');
    setPick(); open(el('h2', { textContent: name }), about, depth > 0 && el('p', { textContent: `Depth line where you tapped: ${depth} ft` }),
      el('div', { className: 'btns' }, ...App.actions('lake', item(p, at)), parcel ? btn('Property here', () => showParcel(parcel, at)) : null, ...extra, btn('Save as pin', () => placePin({ at, name, note: '' }))), ...App.actions('lakeinfo', item(p, at)), body,
      el('p', {}, el('a', { href: DNR + encodeURIComponent(p.dow), target: '_blank', rel: 'noopener', textContent: 'This lake on the DNR site' })));
    const fill = async () => { body.replaceChildren(el('p', { textContent: 'Getting fish surveys…' })); let d;
      try { d = await load(p.dow); } catch { body.replaceChildren(el('p', { textContent: navigator.onLine ? 'Couldn’t reach the DNR’s survey site.' : 'This lake’s surveys aren’t saved on this phone yet. Open the lake once with signal.' }), btn('Try again', fill)); return; }
      about.textContent = [...size, d.deep && d.deep + ' ft deep', d.clear && 'clear to ' + nice(d.clear) + ' ft'].filter(Boolean).join(', ');
      if (!d.surveys.length) { body.replaceChildren(el('h3', { textContent: 'Fish surveys' }), el('p', { textContent: 'The DNR has no fish surveys posted for this lake.' })); return; }
      // Start on the latest full netting. Newer targeted checks often have no catch, so they are in the list instead.
      const first = d.surveys.find(s => s.standard && s.fish.length) || d.surveys.find(s => s.fish.length) || d.surveys[0], out = el('div');
      const show = s => out.replaceChildren(...survey(s)), pick = el('select', { ariaLabel: 'Survey date', className: 'fs-pick', onchange: () => show(d.surveys[pick.value]) }, ...d.surveys.map((s, i) => el('option', { value: i, textContent: day(s.date) + (s.fish.length ? '' : ' (notes only)') })));
      pick.value = d.surveys.indexOf(first); show(first); body.replaceChildren(el('h3', { textContent: d.surveys.length === 1 ? 'Fish survey' : `Fish surveys (${d.surveys.length})` }), pick, out); };
    fill(); }
}
