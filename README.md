# Skyhoof

![Skyhoof](public/banner.png)

A gentle 3-lane runner for small and big kids, with two looks:

- **Heaven Mode**: a white unicorn with a rainbow mane, tail and horn, with a little girl riding it, gallops along a rainbow road collecting ⭐ stars.
- **Hell Mode**: a centaur runs along a burning lava road collecting 🔥 flames.

The game is the same in both modes:

| You see | Heaven | Hell | What to do |
|---|---|---|---|
| Fence | wooden fence | iron fence | jump ⬆ |
| Low gate | candy-striped gate | stone gate | slide ⬇ |
| Something to jump onto | cloud | grey smoke | jump ⬆ onto it and run on top |
| Hole in the road | rainbow is cut | lava road is cut | run onto a springboard for a giant jump |
| Danger during the giant jump | giant sweet pea plant | lava eruption | change lane ⬅ ➡ in the air |

Each level is a short run that ends at a finish gate. You have 3 hearts per level, and a bump costs one heart. Levels get faster and bring in one new thing at a time: clouds from level 1, low gates from level 2, holes with springboards from level 3 and plants/lava from level 4. Progress and the best ⭐ / 🔥 per level are saved on the device.

## Controls
- **Phone / tablet:** swipe left or right to change lane, swipe up (or tap) to jump, swipe down to slide.
- **Fire TV / Android TV remote, keyboard:** the arrow keys do the same. In menus, the arrows move between the buttons and OK/Enter presses one. Back pauses the game.

## Install the app (Android phone, Fire TV Stick)
Every push to `main` builds the app on GitHub. The whole game is inside the app, so it needs no internet.

**APK link:** https://github.com/amo-said/skyhoof/releases/download/apk/skyhoof.apk

- **Android phone:** open the link and allow installing from your browser when asked.
- **Fire TV Stick:**
  1. Install the free **Downloader** app.
  2. Settings › My Fire TV › Developer options › Install unknown apps: turn on Downloader.
  3. In Downloader, type the APK link above (or a short code made for it at go.aftvnews.com).

**Web version** (if GitHub Pages is on): https://amo-said.github.io/skyhoof/

### Signing key
The repo secrets `SH_KEYSTORE_BASE64` and `SH_KEYSTORE_PASSWORD` hold the key kept locally in `android-signing/`. That folder is never committed, so keep a backup of it. Without the secrets, each build uses a throw-away key, and a newer APK will then only install after the old one is uninstalled.

## Develop
```
npm install
npm run dev
```
Open http://localhost:5180. Add `?level=4` or `?mode=hell&level=5` to jump straight into a level.

- `src/game.js`: runner physics, collisions, camera
- `src/level.js`: level layout (same level number gives the same course)
- `src/themes.js`: Heaven and Hell looks (road, obstacles, backgrounds)
- `src/characters.js`: the unicorn with its rider, and the centaur
- `src/audio.js`: synthesised sounds and music (no audio files)
- `src/main.js`: menus, saving, swipe and remote controls
- `android/`: the app that wraps the game (WebView, minSdk 22 so it runs on Fire OS 6)
- `tools/make-icons.ps1`: redraws the app icon and TV banner
