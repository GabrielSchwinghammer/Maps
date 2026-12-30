/* Everything you are likely to want to change lives in this file. */
const GDRS = 'https://enterprise.gisdata.mn.gov/aghost/rest/services/';
const DNR = GDRS + 'us_mn_state_dnr/';
const USGS = 'https://basemap.nationalmap.gov/arcgis/rest/services/';
const USFS = 'https://apps.fs.usda.gov/arcx/rest/services/EDW/EDW_MVUM_01/MapServer/';

window.CONFIG = {
  home: { center: [-94.615, 47.385], zoom: 12.5 },   // Cass Lake
  refreshDays: 60,                                    // re-download saved data older than this

  basemaps: {
    imagery: { label: 'Satellite', url: USGS + 'USGSImageryOnly/MapServer/tile/{z}/{y}/{x}' },
    topo:    { label: 'Topo',      url: USGS + 'USGSTopo/MapServer/tile/{z}/{y}/{x}' },
  },

  // Sharper aerial photos used once the satellite map is zoomed in, from the state's image server.
  // Later layers draw over earlier ones: 1 ft statewide (summer 2023), then 9 in Beltrami County (spring 2023).
  // Outside Minnesota the normal satellite map shows.
  closeup: { url: 'https://imageserver.gisdata.mn.gov/cgi-bin/wmsll', layers: 'fsa2023,belt23',
    bbox: [-97.3, 43.4, -89.4, 49.5], fromZoom: 15 },

  // Property data. bbox = [west, south, east, north]; a source is only asked inside its box.
  // map() turns each county's own column names into one common set.
  parcels: [
    { id: 'state', name: 'the state property file', bbox: [-97.3, 43.4, -89.4, 49.5],
      url: GDRS + 'us_mn_state_mngeo/plan_parcels_open/FeatureServer/0',
      where: "co_name IS NULL OR co_name<>'Cass'",   // Cass comes from the county itself, below
      rev: 3,   // raise when where, fields or map() change, so phones replace what they saved with the old ones
      fields: 'objectid,county_pin,co_name,owner_name,owner_more,tax_name,tax_add_l1,tax_add_l2,tax_add_l3,anumber,st_pre_dir,st_name,st_pos_typ,st_pos_dir,own_add_l1,own_add_l2,own_add_l3,acres_poly,acres_deed,emv_land,emv_bldg,emv_total,tax_year,sale_date,sale_value,useclass1,abb_legal,section,township,range',
      map: p => ({ id: 's' + p.objectid, pin: p.county_pin, county: p.co_name, ...(has(p.owner_name) ? { owner: p.owner_name, owner2: p.owner_more, mail: [p.own_add_l1, p.own_add_l2, p.own_add_l3] }
          // Some counties leave the owner blank and only list who gets the tax bill.
          : { owner: p.tax_name, taxpayer: has(p.tax_name), mail: [p.tax_add_l1, p.tax_add_l2, p.tax_add_l3] }),
        addr: [p.anumber, p.st_pre_dir, p.st_name, p.st_pos_typ, p.st_pos_dir],
        acres: p.acres_deed || p.acres_poly, land: p.emv_land, bldg: p.emv_bldg, total: p.emv_total, year: p.tax_year,
        saleDate: p.sale_date, sale: p.sale_value, use: p.useclass1, legal: p.abb_legal, str: [p.section, p.township, p.range] }) },
    { id: 'hubbard', name: 'Hubbard County', bbox: [-95.2, 46.78, -94.6, 47.43],
      url: 'https://gis.co.hubbard.mn.us/arcgis/rest/services/OpenData/Hubbard_County_Tax_Parcels/FeatureServer/0',
      fields: 'OBJECTID_1,hubbgis_GIS_Parcels_PIN,hubbgis_GIS_Parcels_Acres,PYPYEAR,PYACRES,PINAME1,PINAME2,PIADRLN1,PIADRLN2,PICITY,PISTATE,PIZIPCD6,PAADRLN1,PACITY,PLSECTN,PLTWNSHP,PLRANGE,LGDSC,PGDSC,Class1,AVEVLA,AVEVBL,EMVTOT,SALE_DATE,SALE_PRICE',
      map: p => ({ id: 'h' + p.OBJECTID_1, pin: p.hubbgis_GIS_Parcels_PIN, county: 'Hubbard', owner: p.PINAME1, owner2: p.PINAME2,
        addr: [p.PAADRLN1, p.PACITY], mail: [p.PIADRLN1, p.PIADRLN2, [p.PICITY, p.PISTATE, p.PIZIPCD6].filter(Boolean).join(' ')],
        acres: p.PYACRES || p.hubbgis_GIS_Parcels_Acres, land: p.AVEVLA, bldg: p.AVEVBL, total: p.EMVTOT, year: p.PYPYEAR,
        saleDate: p.SALE_DATE, sale: p.SALE_PRICE, use: p.PGDSC || p.Class1, legal: p.LGDSC, str: [p.PLSECTN, p.PLTWNSHP, p.PLRANGE] }) },
    // Straight from the county's tax records, because the state's copy lags behind on owner names.
    // If the county's server can't be reached, the state's copy of Cass is used until the next day.
    { id: 'cass', name: 'Cass County', bbox: [-94.81, 46.26, -93.69, 47.61], backup: { from: 'state', where: "co_name='Cass'" },
      url: 'https://cassweb.casscountymn.gov/arcgis/rest/services/Surveyor_BaseMap/MapServer/10',
      fields: 'OBJECTID,APPRCL,OWNAME,OWADR1,OWADR2,OWADR3,OWADR4,OWZIP5,PHYSADDR,PHYSCITY,APSECT,APTOWN,APRANG,LEGAL,APDEED,TPCLS1,TPYEAR,TPLAND,TPBLDG,ESTTOTVAL,SHAPE.STArea()',
      // The county renumbers OBJECTID when it reloads its records, so parcels are told apart by number and size.
      map: p => ({ id: 'c' + (p.APPRCL || '') + '/' + Math.round(p['SHAPE.STArea()'] || 0), pin: p.APPRCL, county: 'Cass', owner: p.OWNAME,
        addr: [p.PHYSADDR, p.PHYSCITY], mail: [p.OWADR1, p.OWADR2, p.OWADR3, p.OWADR4],
        acres: p.APDEED, land: p.TPLAND, bldg: p.TPBLDG, total: p.ESTTOTVAL, year: p.TPYEAR,
        use: p.TPCLS1, legal: p.LEGAL, str: [p.APSECT, p.APTOWN, p.APRANG] }) },
    { id: 'beltrami', name: 'Beltrami County', bbox: [-95.65, 47.38, -94.38, 48.6],
      url: 'https://arcgis.co.beltrami.mn.us/arcgis/rest/services/BeltramiData/BeltramiOpenData/MapServer/2',
      fields: 'OBJECTID,PIN,OWNERNAME1,OWNERNAME2,OWNER1_ADD,OWNER1_ADD3,OWNER_CITY,OWNER_ST,OWNER_ZIP,LEGAL_DESC,PROP_ADD1,PROP_CITY,ACRES_DEED,ACRES_POLY,TOWNSHIP,RANGE,SECTION,USE1_DESC,PARCEL_YR,EMV_LAND,EMV_BLDG,EMV_TTL,SALE_DATE,SALE_VALUE',
      map: p => ({ id: 'b' + p.OBJECTID, pin: p.PIN, county: 'Beltrami', owner: p.OWNERNAME1, owner2: p.OWNERNAME2,
        addr: [p.PROP_ADD1, p.PROP_CITY], mail: [p.OWNER1_ADD, p.OWNER1_ADD3, [p.OWNER_CITY, p.OWNER_ST, p.OWNER_ZIP].filter(Boolean).join(' ')],
        acres: p.ACRES_DEED || p.ACRES_POLY, land: p.EMV_LAND, bldg: p.EMV_BLDG, total: p.EMV_TTL, year: p.PARCEL_YR,
        saleDate: p.SALE_DATE, sale: p.SALE_VALUE, use: p.USE1_DESC, legal: p.LEGAL_DESC, str: [p.SECTION, p.TOWNSHIP, p.RANGE] }) },
  ],

  // Gaps in the property data, checked against the state file 2026-12-29. Used to explain blank areas.
  // To add a county: give it an entry in parcels above and take it off the list here.
  counties: {
    noLines: ['Blue Earth', 'Brown', 'Cottonwood', 'Faribault', 'Freeborn', 'Goodhue', 'Kanabec', 'Kandiyohi', 'Kittson', 'Le Sueur', 'Lincoln', 'Mahnomen', 'Martin',
      'Meeker', 'Nicollet', 'Nobles', 'Pine', 'Redwood', 'Rock', 'Roseau', 'Sibley', 'Swift', 'Todd', 'Wadena', 'Watonwan'],
    noNames: ['Fillmore', 'Houston', 'Norman', 'Rice', 'Stearns', 'Waseca'],
    dense: ['Hennepin', 'Ramsey'], denseZoom: 14.3,   // wait until closer in before loading lots here
  },

  trails: [
    { id: 'ohv', url: GDRS + 'us_mn_state_dnr/trans_ohv_trails_mn/FeatureServer/0', fields: '*',
      map: p => ({ id: 'o' + p.objectid, kind: 'trail', name: p.trail_name || p.segment_name, src: 'MN DNR trail',
        info: [['Class 1 ATV', yes(p.atv_class_1)], ['Class 2 ATV', yes(p.atv_class_2)], ['Motorcycle', yes(p.off_highway_motorcycle)], ['Off-road vehicle', yes(p.off_road_vehicle)], ['Surface', p.surface_type], ['Width', p.trail_width]] }) },
    { id: 'fstrail', url: USFS + '2', fields: '*',
      map: p => ({ id: 't' + p.objectid, kind: 'trail', name: p.name || p.id, src: 'Forest Service trail',
        info: [['Season', p.seasonal], ['ATV', dates(p.atv, p.atv_datesopen)], ['Motorcycle', dates(p.motorcycle, p.motorcycle_datesopen)]] }) },
  ],
  roads: [
    { id: 'sfr', url: GDRS + 'us_mn_state_dnr/trans_state_forest_roads/FeatureServer/0', fields: '*',
      map: p => ({ id: 'r' + p.objectid, kind: 'road', name: p.road_name || p.road_num, src: 'State forest road',
        info: [['Class', p.road_class], ['Forest', p.forest_area]] }) },
    { id: 'fsr', url: USFS + '1', fields: '*',
      map: p => ({ id: 'f' + p.objectid, kind: 'road', name: [p.id, p.name].filter(Boolean).join(' '), src: 'National forest road',
        info: [['Season', p.seasonal], ['Truck', dates(p.truck, p.truck_datesopen)], ['High clearance', dates(p.highclearancevehicle, p.highclearancevehicle_datesopen)], ['ATV', dates(p.atv, p.atv_datesopen)], ['Surface', p.surfacetype]] }) },
  ],
  land: [
    { id: 'padus', url: 'https://services.arcgis.com/v01gqwM5QqNysAAi/arcgis/rest/services/Fee_Managers_PADUS/FeatureServer/0',
      fields: 'OBJECTID,Mang_Type,Mang_Name,Unit_Nm,Loc_Nm,Pub_Access', simplify: 0.00005,
      where: "Mang_Type <> 'TRIB'",   // source draws whole reservations as one shape, which is not ownership
      map: p => ({ id: 'p' + p.OBJECTID, mt: p.Mang_Type, name: p.Unit_Nm || p.Loc_Nm, access: p.Pub_Access, manager: p.Mang_Name }) },
  ],

  // State land for hunting and exploring, from the DNR. Loaded for the whole state at once and kept on the phone.
  // k is the type; its name, color and rules text are in features/state-land.js.
  stateland: [
    { id: 'wma', url: DNR + 'bdry_dnr_wildlife_mgmt_areas_pub/FeatureServer/0', simplify: 0.0001,
      fields: 'objectid,uniqueid,name,nearest_town,directions_from_nearest_town,special_restrictions,general_access_notes,comments,is_wildlife_sanctuary,gis_area_acres,deer,bear,moose,small_game,forest_upland_birds,sharptail_grouse,pheasants,waterfowl,turkey,doves',
      map: p => ({ k: 'wma', name: p.name, acres: p.gis_area_acres, code: p.uniqueid, town: p.nearest_town, way: p.directions_from_nearest_town, access: p.general_access_notes, limits: p.special_restrictions, about: p.comments, refuge: p.is_wildlife_sanctuary === 1,
        game: Object.entries({ deer: 'Deer', bear: 'Bear', moose: 'Moose', small_game: 'Small game', forest_upland_birds: 'Forest birds', sharptail_grouse: 'Sharp-tailed grouse', pheasants: 'Pheasants', waterfowl: 'Waterfowl', turkey: 'Turkey', doves: 'Doves' }).filter(([c]) => p[c] === 1).map(([, n]) => n) }) },
    // Units on land the state doesn't own (tribal, federal, county, private) are left out.
    ...[['forest', "unit_type IN ('State Forest','Other Forest Land')"], ['units', "unit_type IN ('Scientific and Natural Area','State Park','State Recreation Area','Aquatic Management Area')"]].map(([id, where]) => ({
      id, url: DNR + 'bdry_dnr_managed_areas/FeatureServer/3', simplify: 0.0001,
      where: `${where} AND (administrator IS NULL OR administrator NOT IN ('Private Ownership','Bureau of Indian Affairs','Bureau of Land Management','County','The Nature Conservancy','U.S. Government','U.S. Forest Service','National Park Service'))`,
      fields: 'objectid,unit_name,unit_type,pgrm_project,access_wo_trespass,point_of_contact,web_link1,gis_acres', rev: 2,
      map: p => ({ k: { 'State Forest': 'forest', 'Other Forest Land': 'other', 'Scientific and Natural Area': 'sna', 'Aquatic Management Area': 'ama' }[p.unit_type] || 'park', name: p.unit_name, unit: p.unit_type, code: p.pgrm_project, acres: p.gis_acres, blocked: p.access_wo_trespass === 'NO', contact: p.point_of_contact, web: p.web_link1 }) })),
    { id: 'wia', url: DNR + 'bdry_dnr_walk_in_access_sites/FeatureServer/0', fields: 'objectid,map_title,acres,usernotes', simplify: 0.0001,
      map: p => ({ k: 'wia', name: p.map_title, acres: p.acres, about: p.usernotes }) },
    // Parts of state parks the law opens to hunting, and WMA parking lots. Extra detail for the places above.
    { id: 'open', url: DNR + 'bdry_dnr_leg_hunting_prk_pub/FeatureServer/0', fields: 'objectid,unit_name,method,acres', simplify: 0.0001,
      map: p => ({ k: 'open', name: p.unit_name, acres: p.acres, about: p.method }) },
    { id: 'lots', url: DNR + 'struc_dnr_wld_mgmt_areas_pub/FeatureServer/0', where: "facility_subgroup = 'Parking Lot'", fields: 'objectid,bduniqueid',
      map: p => ({ k: 'lot', code: p.bduniqueid }) },
    // What each aquatic area may be used for. This one is the DNR's own list, not a map layer.
    { id: 'uses', json: 'https://maps.dnr.state.mn.us/cgi-bin/compass/feature_list.cgi?type=ama', map: a => ({ k: 'uses', code: a.id, uses: a.use_types || [] }) },
  ],

  // Depth contours for every lake the DNR has mapped, loaded for the area on screen.
  depth: [
    { id: 'depth', name: 'lake depths', url: GDRS + 'us_mn_state_dnr/water_lake_bathymetry/MapServer/0',
      fields: 'objectid,abs_depth,lake_name', simplify: 0.00002,
      map: p => ({ id: 'd' + p.objectid, d: Math.abs(+p.abs_depth), lake: p.lake_name }) },
  ],
};
function has(v) { return !!String(v ?? '').trim(); }
function dates(v, d) { return v ? v + (d && d !== '01/01-12/31' ? ' ' + d : '') : null; }
// The DNR marks an allowed use with an X.
function yes(v) { return /^[xy]/i.test(v || '') ? 'Yes' : v; }
