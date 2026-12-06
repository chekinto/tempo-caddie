# Cadence Links — Golf Tour Tempo Playlist Sync

Cadence Links is an offline-capable Progressive Web App (PWA) that automatically analyzes songs you add from your device and syncs them into **3:1 Full Swing** or **2:1 Short Game** golf Tour Tempo playlists.

## Features

- **Automatic 3:1 vs. 2:1 Category Sync**: Uses Web Audio DSP (dual-band bass/transient onset envelope, ±0.02 BPM phase-folded comb refinement, and duple vs. triple meter detection) to route each song to `3:1 Full Swing` or `2:1 Short Game`.
- **Bar-Locked Tour Tempo Cues**: Sample-accurate Web Audio scheduler plays Takeaway, Top of Backswing, and Impact cues locked to Bar Beat 1 of the track.
- **Standard Tour Tempo Presets (30 fps)**:
  - **3:1 Long Game**: `18/6`, `21/7`, `24/8`, `27/9`, `30/10`
  - **2:1 Short Game**: `14/7`, `16/8`, `18/9`, `20/10`, `22/11`
- **Live Calibration & Mix**: Includes `Follow Song BPM` vs. `Lock to Preset Speed`, rest-bar cadence (`Continuous`, `1 Bar`, `2 Bars`, `4 Bars`), `Set Bar 1 Here`, `Shift 1 Beat`, `Tap BPM`, `1/2x` / `2x`, and independent Song / Cue volume sliders.
- **100% Local & Offline Ready**: Audio files and analyzed metadata persist locally in IndexedDB, and the app installs as a standalone PWA for driving range and practice green use without internet access.

## Running Locally

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Building for Production

```bash
npm run build
npm run preview
```

The production bundle in `dist/` is fully static and can be deployed to Vercel, Netlify, GitHub Pages, or Cloudflare Pages.
