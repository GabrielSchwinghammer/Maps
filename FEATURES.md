# Adding a feature to Land, Lake & Trail

A feature is one file in `features/`, plus one line in `files.js`. You should not need to edit
`app.js`, `index.html` or `sw.js`.

1. Create `features/my-feature.js`. Wrap it in `{ ... }` so its names can't clash with other files.
2. Add it to `scripts` in `files.js` (and any CSS file to `styles`), and raise `version` by one.
   The page and the offline copy both read that list.

```js
{
  App.tool({ id: 'bHello', label: 'Hello', order: 50, icon: '<circle cx="12" cy="12" r="8"/>',
    run: () => open(el('h2', { textContent: 'Hello' })) });
}
```

| Call | What it does |
|---|---|
| `App.tool({id, label, icon, order, bar, run})` | Adds a button and returns it. It goes in the More menu, which scrolls. `bar: true` asks for the bottom bar, which holds seven plus More (all taken). `icon` is the inside of a 24x24 SVG. |
| `App.layer({id, label, sub, color, fill, on, order, needs, sources, layers, data, show})` | Adds a row to Layers and remembers on/off. `sources` and `layers` are MapLibre ones; give a layer `before: 'trails-c'` to place it under another (left out, it goes under the depth numbers and owner names). `data: {srcs, z, min}` loads ArcGIS sources in map squares, like those in config.js, and makes them part of offline downloads; its source is named after `id`. `show()` runs when the layer is on at start and each time it is switched on. |
| `App.on('ready', fn)` | The map can take sources and layers. Runs at once if it already can. |
| `App.on('fix', fn)` | Each GPS position: `{at: [lng, lat], acc, mph, heading, t}`. `acc` is metres; `mph` and `heading` can be null. |
| `App.on('layers', fn)` | A layer was switched on or off. |
| `App.on('hide', fn)`, `App.on('online', fn)` | The app went to the background; signal came back. |
| `App.tap(order, fn)` | Map taps, lowest order first. `fn({at, point, box, event})` returns true if it used the tap. Built in: trails and roads 100, lakes 150, property 200, depth 300, land 400. Use 10 while a mode such as measuring is active, 50 for your own map items. |
| `App.action(kind, fn)` | Adds a button to a details sheet. `kind` is `pin`, `parcel`, `line` (trail or road), `track`, `lake` (a button), `lakeinfo` (a section in the lake's Rules tab, same item as `lake`) or `land` (a section on a state land sheet; the item is `{at, place}`). `fn(item)` returns an element or null. `item.at` is `[lng, lat]`; pins and tracks are the saved record itself (a track has `segs`, no `at`), the others have `feature`. |
| `App.saved(order, fn)` | Adds a section to Saved. `fn` returns an array of elements and can be async. Pins 100, tracks 200, backup 900. |
| `App.backup(key, {get, set})` | Adds `key` to Export and Restore. `get()` returns the data, `set(data)` puts it back. A key missing from an old backup is skipped. |

A `lake` item is `{at, dow, name, acres, county, surveys()}`; `dow` is the DNR lake number and `surveys()` gets its fish surveys.
The lake panel has tabs. `App.lakeTab({id, label, order, run(lake)})` adds one (When 5, Where 20, Fish 25, Rules 30); its panel should start
with `...App.lakeHead(lake, id)` (name, any rules warning, tabs). Only the open tab is marked. Don't give other buttons near tabs the green `go` look.
`App.lakeAt(point, at)` gives the same for a point on the screen.

Panels: on phones a panel opens short, over about the bottom third. Swiping up shows all of it, and the size is
remembered for each button. `open(...elements)` shows a panel whose short size is just its top, so put the most
useful thing first. `panel({ brief, short, live, id }, ...elements)` says more: `brief` is a function returning the
elements for the short size (up to about 180 px, `.btns` rows scroll sideways there); `short: false` always opens
full, for forms and things to read; `live: true` runs `brief` again when the map moves. Call `redrawBrief()` when its
data changes. `id` names the remembered size and is rarely needed: buttons and map taps set their own. Use
`sheetEdge()` for the height where the map stops being visible. Wide screens show a side panel, always full.

Helpers from `app.js`: `open(...elements)`, `panel(...)`, `shut()`, `el`, `btn`, `facts`, `say`, `get/put/del/all`
(phone storage), `pref/keep` (settings), `map`, `fix`, `miles`, `setMode`, `startGps`, `saveFile`.

The trail finder (`features/find-trails.js`) groups every trail in `CONFIG.trails` by name. A new trail
source there shows up in the list by itself; add its box to `AREA` and its columns to `COLS`.

iPhone: `IOS` is true on iPhones and iPads, and `isInstalled()` says if the app was opened from its icon. iPhones
have no vibration, ask before sharing the compass, and save files through the share sheet (`saveFile` does
this). Ask for permissions straight from a tap.

State land (`features/state-land.js`) reads `CONFIG.stateland`. It downloads the whole state once and keeps it, so the
list and the map colors work with no signal. A new kind of land needs a source there and an entry in `KINDS`. `features/hunt-status.js` decides
what "Huntable only" shows, and its lists need a yearly check. Keep the
rules text general and link to the DNR: hunting rules change and differ between places.

Best fishing areas (`features/spots.js`): the Where tab and the layer of the same name color lakes from green (best on that lake) to red
(worst). Each fish's depths and favorite kinds of places, by season, are in `features/spots-data.js`. The places are rated from the DNR's depth
lines in `features/spots-math.js`. Neither has page code, so both run in Node. Spot and lake scores are 0 to 100 on one scale for every
lake and leave out the weather, which is the When tab's score; keep the two apart. They are rules of thumb, so keep the wording that way,
and never suggest that ice is safe. Fish ids match `features/lures.js`.

Find a lake (`features/lake-finder.js`) reads `data/lakes.json`, which `scripts/lake-scores.js` makes. Run that script after changing
`spots-data.js` or `spots-math.js`, and about once a year for new surveys. `App.lakeItem({dow, name, acres, county}, at).open('spots')` opens a lake.

Ice or open water: `await App.ice(at, dow)` gives `{ice, text}` from the DNR's reported freeze-over and ice-out dates. It is about which
fishing to suggest, never about safety. Nobody publishes ice thickness. Spring runs are in `features/spring-runs.js`.

Seasons and limits (`features/rules.js`, dates in `features/rules-data.js`): these are legal rules. Each set has a last day and
is hidden after it. Update fishing every March 1 and hunting every August from the DNR pages named at the top of
`rules-data.js`. Special rules by lake, invasive species, launches and deer areas come live from the DNR.

Rules that protect saved data: keep the database name `northwoods`, its version and its four
stores. Add optional fields to pins and tracks; never rename or remove one. Keep the backup's
`app: 'northwoods'`.
