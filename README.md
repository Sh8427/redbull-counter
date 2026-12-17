# Red Bull Counter

An installable web app (PWA) for tracking energy-drink cans, with a live 3D can, caffeine stats, daily history and
selectable flavors. It works offline and keeps all data on the device, so no account is needed.

**Live demo:** https://sh8427.github.io/redbull-counter/

![Walkthrough](walkthrough.gif)

## Features

- Tap to log a can, with an opening sound and an animated 3D can rendered with Three.js from FBX models
- Ten flavors, each with its own label texture and colour theme
- Caffeine stats with level colours, daily history and a streak counter
- Offline support through a service worker, and installable to the home screen on iOS and Android
- All data stored locally in the browser (`localStorage`)

## Screenshots

| Home | Flavors | Stats | Log |
|------|---------|-------|-----|
| ![Home](shots/home.png) | ![Flavors](shots/flavors.png) | ![Stats](shots/stats.png) | ![Log](shots/log.png) |

## Tech stack

- HTML, CSS and vanilla JavaScript (single-page app in `index.html`)
- Three.js 0.160 with `FBXLoader` for the 3D can (`can-3d.js`, a web component)
- Web App Manifest and Service Worker (PWA)
- Python for the local no-cache dev server (`serve.py`)

## Run locally

```bash
python serve.py
# open http://localhost:5599/
```

See [INSTALL.md](INSTALL.md) for installing it on a phone.

## Project structure

| File | Purpose |
|------|---------|
| `index.html` | The app: UI, state and logic |
| `can-3d.js` | 3D can web component |
| `sw.js` | Service worker for offline use |
| `manifest.webmanifest` | App name, icons and standalone display |
| `flavors/` | Flavor label textures |
| `*.fbx`, `*.jpeg`, `*.mp3` | 3D models, textures and sound |

## Note

This is a personal, non-commercial project. Red Bull and the can artwork are trademarks of Red Bull GmbH, and this
project is not affiliated with or endorsed by Red Bull.
