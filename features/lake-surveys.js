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
  /* ---------- in plain words. Fixed rules on the DNR's numbers, nothing is guessed or written by AI ---------- */
  // Fish people go after, in the order shown, each with the net that catches it best.
  const G = 'Standard gill nets', T = 'Standard trap nets', MAIN = { WAE: G, SAR: G, NOP: G, YEP: G, BLC: T, WHC: T, BLG: T, PMK: T, HSF: T, LAT: G, LKW: G, TLC: G, RBT: G, BNT: G, BKT: G, CCF: G, WHB: G, RKB: T, MUE: 0, TME: 0, LMB: 0, SMB: 0 };
  App.bestNet = code => MAIN[code];   // so spot scores judge a fish by the same net
  const PLAIN = { up: 'More than usual', same: 'About normal', down: 'Fewer than usual', none: '' };
  const list = a => a.length < 2 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1], low = n => /^(Chinook)/.test(n) ? n : n.charAt(0).toLowerCase() + n.slice(1);
  function plain(s) { return Object.keys(MAIN).map(code => { const all = s.fish.filter(c => c.species === code); if (!all.length) return null;
    const nets = all.filter(c => NETS[c.gear]), usual = c => c && range(c.quartileCount)[1] >= 0 && +c.CPUE >= 0, other = [G, T].find(g => g !== MAIN[code]), of = g => nets.find(c => c.gear === g);
    const c = usual(of(MAIN[code])) ? of(MAIN[code]) : usual(of(other)) ? of(other) : of(MAIN[code]) || of(other), poor = !MAIN[code], sum = l => l.reduce((t, x) => t + +x.totalCatch, 0), [lo, hi] = usual(c) ? range(c.quartileCount) : [];
    const z = stats(s.sizes[code]), mixed = sum(all) - sum(nets) > 0.2 * sum(all), n = sum(all);
    const how = poor || !usual(c) ? 'none' : +c.CPUE > hi ? 'up' : +c.CPUE < lo ? 'down' : 'same';
    const size = [z && z.total >= 8 && !mixed && z.lo < z.hi && `Common size ${z.a === z.b ? z.a : z.a + ' to ' + z.b} inches`, z && !(z.total >= 8 && !mixed && z.a === z.hi && z.lo < z.hi) && (z.total === 1 ? `it was ${z.hi} inches` : `biggest ${z.hi} inches`), mixed && c && +c.averageWeight >= 0.1 && `averaged ${nice(c.averageWeight)} lb in the nets`].filter(Boolean).join(', ');
    return { code, name: FISH.get(code).name, how, poor, few: n < 8 ? `Only ${n} caught` : '', size: size.charAt(0).toUpperCase() + size.slice(1) }; }).filter(Boolean); }
  function summary(s, fish) { const when = new Date(s.date + 'T00:00:00Z').toLocaleDateString('en-US', { timeZone: 'UTC', month: 'long', year: 'numeric' }), names = how => list(fish.filter(f => f.how === how).slice(0, 3).map(f => low(f.name)));
    const up = names('up'), same = names('same'), down = names('down'), years = Math.floor((Date.now() - new Date(s.date)) / (365.25 * DAY));
    const said = [up && 'more ' + up, same && 'a normal amount of ' + same, down && 'fewer ' + down].filter(Boolean);
    return [`The DNR checked this lake in ${when}.`, said.length ? `Compared with similar lakes, they found ${said.length < 2 ? said[0] : said.slice(0, -1).join('; ') + (said.length > 2 ? '; and ' : ', and ') + said[said.length - 1]}.` : fish.length ? 'There’s nothing to compare the catch with, so this only shows what was caught.' : 'None of the main game fish were counted.', years >= 8 ? `That was ${years} years ago, so it may have changed.` : ''].filter(Boolean).join(' '); }
  const plainRow = f => el('div', { className: 'fs-fish' }, el('div', { className: 'fs-top' }, el('b', { textContent: f.name }), PLAIN[f.how] ? el('span', { className: 'fs-tag fs-' + f.how, textContent: PLAIN[f.how] }) : null),
    [f.few, f.size].some(Boolean) ? el('div', { textContent: [f.few, f.size].filter(Boolean).join('. ') + '.' }) : null);
  // One bar per kind of fish, longest first: how many the nets caught in all. Every bar has its number, so there is no scale.
  function graph(s) { const n = new Map(); s.fish.filter(c => NETS[c.gear]).forEach(c => n.set(c.species, (n.get(c.species) || 0) + +c.totalCatch)); const all = [...n].sort((a, b) => b[1] - a[1]); if (all.length < 2) return null;
    const top = all.length > 9 ? all.slice(0, 8) : all, rest = all.slice(top.length).reduce((t, x) => t + x[1], 0), rows = top.map(([c, v]) => [FISH.get(c)?.name || c, v]); if (rest) rows.push([`${all.length - top.length} other kinds`, rest]);
    const max = Math.max(...rows.map(r => r[1]));
    return el('div', { className: 'fs-graph' }, el('h3', { textContent: 'Fish caught in the nets' }), el('div', { className: 'fs-bars' }, ...rows.flatMap(([name, v]) => { const bar = el('i', { ariaHidden: 'true' }); bar.style.width = v / max * 100 + '%'; return [el('span', { textContent: name }), el('div', {}, bar), el('b', { textContent: v.toLocaleString('en-US') })]; }))); }
  const HELP = [['How it works', 'The DNR sets nets in the lake, counts and measures what they catch, then compares that with similar lakes in Minnesota.'], ['More than usual', 'The nets caught more of that fish than in most similar lakes. It’s a good sign, but not a promise they’re biting.'], ['About normal', 'The catch was in the middle range for similar lakes.'], ['Fewer than usual', 'The nets caught less of that fish than in most similar lakes.'], ['Common size', 'About half of the fish they measured were in this range. The rest were smaller or bigger.'], ['Gill net', 'A wall of mesh that fish swim into and get stuck in. Best for walleye, pike and perch.'], ['Trap net', 'A net set out from shore that leads fish into a holding pen. Best for sunfish and crappie.'], ['Per net', 'The average number of that fish in each net. It shows how common the fish is, not how many live in the lake.']];
  const help = () => HELP.map(([k, v]) => el('p', {}, el('b', { textContent: k + ': ' }), v));

  /* ---------- the numbers behind it ---------- */
  // Smallest, largest and the middle half of the fish measured. The DNR pools lengths from all gear, and trawls, seines and
  // electrofishing take mostly young fish, so the middle half is left out when those are a fair share (`mixed`).
  function stats(l) { const c = (l?.fishCount || []).map(([i, n]) => [+i, +n]).filter(x => x[1] > 0).sort((a, b) => a[0] - b[0]), total = c.reduce((t, x) => t + x[1], 0); if (!total) return null;
    const at = q => { let t = 0; for (const [i, n] of c) if ((t += n) >= q * total) return i; }; return { total, lo: c[0][0], hi: c[c.length - 1][0], a: at(.25), b: at(.75) }; }
  function sizes(l, mixed) { const z = stats(l); if (!z) return ''; const { total, lo, hi, a, b } = z;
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
    if (!rows.length) return [el('p', { className: 'fs-sum', textContent: text.length ? 'The DNR posted notes for this one, but no fish counts.' : 'The DNR hasn’t posted results for this one.' }), more('DNR notes', text, true)].filter(Boolean);
    const fish = plain(s);
    return [el('p', { className: 'fs-sum', textContent: summary(s, fish) }), graph(s), fish.length && el('h3', { textContent: 'Compared with similar lakes' }), ...fish.map(plainRow), fish.some(f => f.poor) && el('p', { className: 'fs-note', textContent: `Nets often miss ${list(fish.filter(f => f.poor).map(f => low(f.name)))}, so the lake may have more than this shows.` }), more('What do these words mean?', help()),
      more('All the numbers', [el('p', { className: 'mute', textContent: s.kind + (set ? ', ' + set + ' set' : '') + '. “Usual” is the DNR’s normal range for similar lakes.' }), ...game.map(r => fishRow(r, s)), ...rest.map(r => fishRow(r, s))], !fish.length), more('DNR notes', text)].filter(Boolean); }

  const nameOf = p => { const n = clean(p.name); return !n ? 'Unnamed lake' : /\blake\b|\(/i.test(n) ? n : n + ' Lake'; };
  // What other features get when they add a button to a lake's panel. App.lakeAt gives the same for a point on the screen.
  const item = (p, at, depth) => ({ open(tab) { const t = tabs.find(t => t.id === tab); if (t.run.own) showLake(p, at, depth, tab, this); else t.run(this); }, at, dow: p.dow, name: nameOf(p), acres: p.acres, county: clean(p.county), surveys: () => load(p.dow) });
  App.lakeAt = (point, at) => { const l = rendered(point, { layers: ['fishlakes-f'] }).sort((a, b) => a.properties.acres - b.properties.acres)[0]; return l && item(l.properties, at); };
  // Tabs across the lake panel. The one being shown is underlined; the rest are plain. App.lakeTab adds one, and its run(lake) opens a
  // panel that starts with ...App.lakeHead(lake, id).
  const tabs = []; App.lakeTab = t => { tabs.push(t); tabs.sort((a, b) => a.order - b.order); };
  // Name, any rules warning, then the tabs. The rules are fetched as soon as a lake is opened, so they are saved for offline use.
  App.lakeHead = (lake, now) => { lake.rules ||= App.actions('lakeinfo', lake); const warn = el('button', { className: 'fs-warn', hidden: true, onclick: () => lake.open('rules') });
    if (now !== 'rules') { const R = window.Rules, land = R?.reservation?.(lake.at) || '', red = land.startsWith('Red Lake'), tell = own => { warn.textContent = red ? 'Red Lake Reservation: closed or by permission only. See Rules.' : land ? `${land.replace(/ Reservation$/, '')} Reservation${own ? ', and this lake has its own limits' : ''}. See Rules.` : own ? 'This lake has its own limits. See Rules.' : ''; warn.hidden = !warn.textContent; };
      tell(lake.own); if (R?.loadLake && lake.own == null) R.loadLake(String(lake.dow || '')).then(d => { if (d?.special?.length) { lake.own = true; tell(true); } }).catch(() => {}); }
    return [el('h2', { textContent: lake.name }), warn, el('nav', { className: 'fs-tabs', ariaLabel: 'About this lake' }, ...tabs.map(t => { const b = el('button', { textContent: t.label, onclick: () => { if (t.id === now) $('sheet').scrollTop = 0; else t.run(lake); } }); if (t.id === now) b.setAttribute('aria-current', 'page'); return b; }))]; };
  const own = id => Object.assign(lake => lake.open(id), { own: true });   // shown by this file
  App.lakeTab({ id: 'fish', label: 'Fish', order: 25, run: own('fish') });
  App.lakeTab({ id: 'rules', label: 'Rules', order: 30, run: own('rules') });
  // Ahead of property (200) and depth lines (300): lake parcels would otherwise take every tap. Both stay one tap away.
  App.tap(150, ({ at, point, box }) => { if (!layers.fishlakes) return false;
    const lake = rendered(point, { layers: ['fishlakes-f'] }).sort((a, b) => a.properties.acres - b.properties.acres)[0]; if (!lake) return false;
    const line = layers.depth && rendered(box, { layers: ['depth'] })[0];
    showLake(lake.properties, at, line && line.properties.d); return true; });

  function showLake(p, at, depth, tab = 'fish', lake = item(p, at, depth)) { const head = () => App.lakeHead(lake, tab); if (tab === 'rules') { setPick(); const top = head(); return open(...top, ...(lake.rules.length ? lake.rules : [el('p', { textContent: 'No rules to show for this lake.' })])); }
    const body = el('div'), about = el('p', { className: 'mute' }), name = nameOf(p), parcel = layers.parcels && map.getZoom() >= 13 && parcelAt(at);
    const size = [Math.round(p.acres).toLocaleString('en-US') + ' acres', clean(p.county) && clean(p.county) + ' County']; about.textContent = size.filter(Boolean).join(', ');
    // Buttons other features add for this spot, such as state land. The pin button there names the parcel, so the lake has its own.
    const extra = App.actions('parcel', { at, feature: parcel || { properties: {} } }).filter(b => b.textContent !== 'Save as pin');
    // The short panel shows just the name and the plain summary. Older versions of the panel have no short form.
    let gist = 'Getting fish surveys…'; const brief = () => [...head(), el('p', { className: 'fs-sum', textContent: gist })], tell = t => { gist = t; if (body.isConnected) window.redrawBrief?.(); }, slide = (...kids) => window.panel ? panel({ brief }, ...kids) : open(...kids);
    setPick(); slide(...head(), about, depth > 0 && el('p', { textContent: `Depth line where you tapped: ${depth} ft` }),
      el('div', { className: 'btns' }, ...App.actions('lake', lake), parcel ? btn('Property here', () => showParcel(parcel, at)) : null, ...extra, btn('Save as pin', () => placePin({ at, name, note: '' }))), body,
      el('p', {}, el('a', { href: DNR + encodeURIComponent(p.dow), target: '_blank', rel: 'noopener', textContent: 'This lake on the DNR site' })));
    const fill = async () => { tell('Getting fish surveys…'); body.replaceChildren(el('p', { textContent: 'Getting fish surveys…' })); let d;
      try { d = await load(p.dow); } catch { tell(navigator.onLine ? 'Couldn’t reach the DNR’s survey site.' : 'This lake’s surveys aren’t saved on this phone yet. Open the lake once with signal.'); body.replaceChildren(el('p', { textContent: gist }), btn('Try again', fill)); return; }
      about.textContent = [...size, d.deep && d.deep + ' ft deep', d.clear && 'clear to ' + nice(d.clear) + ' ft'].filter(Boolean).join(', ');
      if (!d.surveys.length) { tell('The DNR has no fish surveys posted for this lake.'); body.replaceChildren(el('h3', { textContent: 'Fish surveys' }), el('p', { textContent: gist })); return; }
      // Start on the latest full netting. Newer targeted checks often have no catch, so they are in the list instead.
      const first = d.surveys.find(s => s.standard && s.fish.length) || d.surveys.find(s => s.fish.length) || d.surveys[0], out = el('div');
      const show = s => { const kids = survey(s); out.replaceChildren(...kids); tell(kids[0].textContent); }, pick = el('select', { ariaLabel: 'Survey date', className: 'fs-pick', onchange: () => show(d.surveys[pick.value]) }, ...d.surveys.map((s, i) => el('option', { value: i, textContent: day(s.date) + (s.fish.length ? '' : ' (notes only)') })));
      pick.value = d.surveys.indexOf(first); show(first); body.replaceChildren(el('h3', { textContent: d.surveys.length === 1 ? 'Fish survey' : `Fish surveys (${d.surveys.length})` }), pick, out); };
    fill(); }
}
