/* Every file the app loads, in order. The page and the offline copy (sw.js) both read this list.
   To add a feature: put its file in features/, add it here, and raise the version by one.
   Raise the version after changing any file, so phones pick up the new copy. */
self.APP_FILES = {
  version: 14,
  styles: ['vendor/maplibre-gl.css', 'app.css', 'features/pins.css', 'features/fishing.css', 'features/navigate.css', 'features/find-trails.css', 'features/iphone.css', 'features/lake-surveys.css', 'features/lures.css', 'features/spots.css', 'features/rules.css'],
  scripts: [
    'vendor/maplibre-gl.js', 'config.js', 'registry.js', 'features/counties.js', 'app.js',
    'features/iphone.js', 'features/pins.js', 'features/measure.js',
    'features/tracks.js', 'features/navigate-math.js', 'features/navigate.js',
    'features/find-trails.js', 'features/hunt-status.js', 'features/state-land.js', 'features/spots-math.js', 'features/spots-data.js', 'features/ice.js', 'features/lake-surveys.js', 'features/lures.js', 'features/lake-finder.js', 'features/spots.js', 'features/spring-runs.js',
    'features/rules-data.js', 'features/rules.js',
    'vendor/suncalc.js', 'fishing.js', 'features/fishing-panel.js',
  ],
  other: ['manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'data/lakes.json'],
};
