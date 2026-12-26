# 🌱 Sprout Valley

A blocky, Roblox-style 3D farming game built with Three.js — grow crops, harvest, watch the live market, complete quests, and install it as a home-screen app (PWA).

## ▶️ Play

Deployed with Vercel — or run locally:

```bash
# any static server works
npx serve .
# or
python3 -m http.server 8080
```

Then open `http://localhost:8080`.

## 🎮 Features

- **3D blocky garden** — studs, fences, raised plots, pond, trees (Three.js)
- **Day/night cycle** with sun, moon, stars & fireflies
- **9 crops** from Carrot (10 🪙) to Golden Rose (5,000 🪙), unlocked by level
- **Live market** — prices shift every minute; sell high!
- **Quests** — rotating objectives with coin rewards
- **Weather** — rain halves grow time, sunshine doubles mutation chance
- **Mutations** — 8% of crops mutate for 2x value
- **PWA** — "Add to Home Screen" plays fullscreen like a native app; works offline

## 🚀 Deploy to Vercel

`vercel.json` is included. Either:

1. Push this repo to GitHub and import it in [Vercel](https://vercel.com/new), or
2. Use the CLI:

```bash
npm i -g vercel
vercel
```

## 📁 Files

| File | Purpose |
|---|---|
| `index.html` | The whole game (inline JS/CSS, Three.js from CDN) |
| `manifest.json` | PWA manifest (name, icons, landscape orientation) |
| `sw.js` | Service worker — app-shell + CDN caching for offline play |
| `icon-192.png` / `icon-512.png` | App icons |
| `vercel.json` | Vercel deployment config (clean URLs, SW headers, SPA rewrite) |

Your save lives in the browser's `localStorage` (`sprout-valley-save`).
