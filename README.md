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

- **3D blocky garden** — studs, raised plots, pond, trees (Three.js)
- **You are the farmer** — blocky avatar you walk with WASD/arrows (or virtual joystick on phones); the camera follows you across a large open world
- **Land expansion** — start with 4 plots, claim up to 20 with escalating coin prices
- **Day/night cycle** with sun, moon, stars & fireflies
- **9 crops** from Carrot (10 🪙) to Golden Rose (5,000 🪙), unlocked by level
- **Live market** — prices shift every minute; sell high!
- **Quests** — rotating objectives with coin rewards
- **Weather events (9)** — rain, sunshine, thunderstorm, rainbow, frost, gale, bee swarm, sandstorm & blood moon; each speeds growth and/or grants a specific mutation to your crops
- **Stackable mutations (10)** — Wet 2x, Chilled 2x, Moonlit 2x, Windstruck 2x, Pollinated 3x, Sandy 3x, Shocked 4x, Sparkling 5x, Gilded 20x, Prismatic 50x — up to 3 per crop, multipliers stack
- **Pet eggs** — Garden, Rare & Mythic eggs hatch random pets (including egg-only Bee, Owl & Dragon); pet cap raised to 5
- **Gear** — Growth Tonic (instant -30s), Mutation Spray (apply a random mutation), Lucky Charm (2x mutations for 60s)
- **Mutation Dex** — track every mutation you've discovered in the GEAR tab
- **Sprinklers** 💦 — auto-water a plot every 2s so crops never wait (Basic & Golden tiers)
- **Pets** 🐾 — adopt up to 3 farm animals that boost mutation chance, sell prices & growth
- **PWA** — "Add to Home Screen" plays fullscreen like a native app; works offline

## 🚀 Deploy to Vercel

`vercel.json` is included. Either:

1. Push this repo to GitHub and import it in [Vercel](https://vercel.com/new), or
2. Use the CLI:

```bash
npm i -g vercel
vercel
```

## 📁 Project Structure

```
├── index.html              # Main game page (markup only)
├── css/
│   └── style.css           # All styles
├── js/
│   ├── 01-data.js          # Crops, constants, quest templates
│   ├── 02-state.js         # Game state, helpers, save/load
│   ├── 03-audio-market.js  # WebAudio SFX, XP, quests, market
│   ├── 04-scene.js         # Three.js scene, renderer, camera, lights
│   ├── 05-plots-crops.js   # Plot meshes, crop meshes, animations
│   ├── 06-logic.js         # Planting, harvesting, weather, day/night
│   ├── 07-ui.js            # HUD, panels, input handlers
│   ├── 09-pets-sprinklers.js # Sprinkler & pet meshes, buying, behavior
│   ├── 10-player.js       # Player avatar, movement, joystick, land expansion
│   ├── 11-eggs-gear.js    # Pet eggs hatching, gear buying & using
│   └── 08-app.js           # Orientation, start menu, PWA, boot
├── manifest.json           # PWA manifest (name, icons, orientation)
├── sw.js                   # Service worker — app-shell + CDN cache
├── icon-192.png            # App icon (small)
├── icon-512.png            # App icon (large)
├── vercel.json             # Vercel deployment config
└── README.md               # This file
```

Your save lives in the browser's `localStorage` (`sprout-valley-save`).
