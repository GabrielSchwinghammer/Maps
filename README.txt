LAND, LAKE & TRAIL

What this is: a map app for Android that runs in Chrome and installs to the home screen.
It needs to be served from an https:// address (GitHub Pages, Netlify, or your NAS with a
certificate). GPS does not work from a plain file or an http:// address.

Try it on a computer: open a terminal in this folder, run  python -m http.server 8000
and go to http://localhost:8000

On the phone: open the https address in Chrome, then menu > Add to Home screen.

Customize: config.js holds the start location, data sources, base maps and lakes.
To add a lake, put its 8-digit DNR lake number in lakes.ids.
After changing any file, raise the version number in files.js by one.

Add a feature: see FEATURES.md.

Pins and tracks stay on the phone. Use Saved > Export for a backup.
