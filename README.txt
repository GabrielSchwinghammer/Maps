LAND, LAKE & TRAIL

What this is: a map app that installs to the home screen, from Chrome on Android or Safari on
iPhone (iOS 16.4 or newer is best).
It needs to be served from an https:// address (GitHub Pages, Netlify, or your NAS with a
certificate). GPS does not work from a plain file or an http:// address.

Try it on a computer: open a terminal in this folder, run  python -m http.server 8000
and go to http://localhost:8000

On Android: open the https address in Chrome, then menu > Add to Home screen.
On iPhone: open it in Safari, then Share > Add to Home Screen. features/iphone.js has the parts
that are only for iPhone.

Customize: config.js holds the start location, data sources, base maps and lake depths.
After changing any file, raise the version number in files.js by one.

Add a feature: see FEATURES.md.

Pins and tracks stay on the phone. Use Saved > Export for a backup.
