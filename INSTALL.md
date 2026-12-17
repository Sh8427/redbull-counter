# Red Bull Counter — Install Guide (Prototype)

A full-screen, installable web app (PWA) for tracking energy-drink cans, with
caffeine stats, history, and selectable flavors. This guide covers running it
and installing it on a phone for the demo.

---

## 1. Start the app (on the PC)

The app is served by a tiny no-cache Python server (`serve.py`).

```bash
python serve.py
```

You should see:

```
Red Bull Counter serving (no-cache) on http://localhost:5599/
```

Leave this window open while demoing. Stop it with `Ctrl + C`.

- On the PC, open: **http://localhost:5599/**
- From a phone on the **same Wi-Fi**, open: **http://<PC-IP>:5599/**
  (find your PC IP with `ipconfig`)

> First load after an update: hard-refresh once (**Ctrl + Shift + R**) so the
> service worker picks up the newest files.

---

## 2. Install on a phone

### iPhone / iPad (Safari) — works over Wi-Fi, no extra setup
1. Open **Safari** and go to `http://<PC-IP>:5599/`
2. Tap the **Share** button.
3. Tap **Add to Home Screen** → **Add**.
4. Launch it from the new icon — it opens **full-screen**, no browser bars.

### Android (Chrome) — needs HTTPS for a true install
Over local Wi-Fi (`http://…`), Chrome only adds a shortcut, not a real installed
app, because Android requires **HTTPS** to install a PWA. Two options:

**Option A — Quick HTTPS tunnel (recommended for the demo).**
With `serve.py` running, in a second terminal:

```bash
cloudflared tunnel --url http://localhost:5599
```

It prints a `https://<random>.trycloudflare.com` URL. Open that on the phone in
Chrome → menu **⋮** → **Install app / Add to Home screen**. Launches full-screen.

(`ngrok http 5599` does the same if you already use ngrok.)

**Option B — Just view it.** Open the LAN URL in Chrome to demo it in the
browser without installing.

---

## 3. What's inside

| File | Purpose |
|------|---------|
| `index.html` | The whole app (UI + logic, single file). |
| `can-3d.js` | 3D can web component (Three.js + FBX models). |
| `manifest.webmanifest` | App name, icons, standalone display. |
| `sw.js` | Service worker — offline support + installability. |
| `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` | App icons. |
| `serve.py` | Local no-cache dev server (port 5599). |
| `*.fbx`, `*.jpeg`, `*.png`, `redbull_open.mp3` | 3D models, textures, sound. |

Data (your counts, history, flavors) is stored **on the device** in the browser —
no account or login required.

---

## 4. Notes for going to the App Store / Play Store (later)

- **Trademark:** the prototype uses the Red Bull name, logo, and can artwork.
  Store submission requires **written authorization from Red Bull** (or a
  rebrand to a generic energy-drink app). This is the one hard gate.
- **Packaging:** once authorized, this PWA wraps into native store builds with
  **Capacitor** — Android `.aab` and iOS (via Xcode on a Mac). All the current
  work (full-screen, manifest, icons, service worker) is reused as-is.
- **Login:** not needed for v1. Add optional cloud sign-in only if you later
  want backup or cross-device sync.

---

## Troubleshooting

- **Changes not showing?** Hard-refresh (**Ctrl + Shift + R**). If it persists,
  open the browser dev tools → Application → Service Workers → Unregister, then
  reload.
- **Phone can't reach the PC?** Make sure both are on the same Wi-Fi and the PC
  firewall allows Python on port 5599.
- **3D can not loading on an old phone?** It falls back to the Original can and
  shows a small notice; the counter still works.
