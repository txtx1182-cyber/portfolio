# Ayush Kalyan Raut — AI & Data Science Portfolio

Personal engineering portfolio for **Ayush Kalyan Raut**, Second-Year Artificial Intelligence and Data Science Engineering Student at **JSPM's JSCOE, Hadapsar, SPPU**.

Built as a cinematic, minimal dark-canvas showcase with interactive Three.js / React Three Fiber sequences, scroll-driven camera choreography, real NASA Mars elevation data, and accessible editorial typography.

- **GitHub:** [github.com/txtx1182-cyber](https://github.com/txtx1182-cyber)
- **Email:** [txtx1182@gmail.com](mailto:txtx1182@gmail.com)

---

## Featured Interactive 3D Sequences

1. **EODOSS / RESQ** *(Disaster-response coordination for floods and cyclones)*
   - Four-stage orbital sequence (`Orbit → Approach → Cyclone → Response`) featuring a procedural Earth globe with night-side city lights, dusk limb scattering, a detailed orbiting observation satellite, two-layer cyclone clouds, nadir observation swath lines, and coastal response markers.
   - Treated strictly as an **illustrative visualization**, not live meteorological data.
   - Live Demo: [eodoss-1.onrender.com](https://eodoss-1.onrender.com) · Repo: [txtx1182-cyber/EODOSS](https://github.com/txtx1182-cyber/EODOSS)

2. **Martian Expedition Intelligence** *(Mars mapping & expedition planning)*
   - Orbital approach transitioning into a **real 3D elevation mesh** decoded client-side from **NASA MGS MOLA 128ppd MEGDR** data (`18°–19°N, 77°–78°E`, `MEGT44N000HB.IMG`, −2907 m to −1402 m), slope-aware shading, anti-aliased contours, and verified `T1`–`T9` traverse waypoints.
   - Live Demo: [martian-expedition-intelligence.onrender.com](https://martian-expedition-intelligence.onrender.com/) · Repo: [txtx1182-cyber/martian-expedition-intelligence](https://github.com/txtx1182-cyber/martian-expedition-intelligence)

3. **Kepler Exoplanet Classifier** *(Applied ML for exoplanet candidates)*
   - Animated host star with solar granulation and coronal glow, edge-on exoplanet transit, and a live **synchronized photometric light-curve readout** (illustrative transit model — no fabricated accuracy scores).
   - Repo: [txtx1182-cyber/kepler_exoplanet_classifier](https://github.com/txtx1182-cyber/kepler_exoplanet_classifier)

Also includes a lighter **Project Archive** (`MAGIC Gamma Telescope Analysis`, `LISS-IV + SAR`, `NHAA`, `Study Buddies`), a separate **R&D Log** (`Project GREY`, `JARVIS / ULTRON`, `Cyberdeck`, `CubeSat Research`), and an **About & Stack** section with contact links.

---

## Tech Stack

- **UI & Build:** React 18, Vite 5, modular CSS
- **3D & Post-Processing:** Three.js, React Three Fiber, Drei, `EffectComposer` / `UnrealBloomPass` / `OutputPass` (ACESFilmic tone mapping on desktop; bypassed on mobile for performance)
- **Icons:** Lucide React
- **Typography:** Space Grotesk, IBM Plex Sans, IBM Plex Mono (Google Fonts, `display=swap`)

---

## Local Development

```bash
npm install
npm run dev
```

Build for production and preview locally:

```bash
npm run build
npm run preview
```

---

## Editing Content

All editable portfolio data — profile identity, contact links, featured sequences, archive items, R&D entries, skills, and asset attributions — lives in a single file:

```text
src/data/portfolioData.js
```

No environment variables or API keys are required.

---

## Performance & Accessibility

- Lazy-loaded 3D sequence chunks (`IntersectionObserver` mounting only near viewport).
- Offscreen and hidden-tab render pausing (`frameloop="never"`).
- Capped device pixel ratio and desktop-only bloom post-processing.
- Scroll choreography with keyboard-accessible chapter tabs, **Explore / Resume** free-camera toggle, and **Skip to case study** links.
- Static SVG / imagery fallbacks when WebGL is unavailable or `prefers-reduced-motion: reduce` is enabled.

---

## Deployment on Render (Static Site)

This repository includes a ready-to-use `render.yaml` Blueprint and `public/_redirects`.

1. Push this directory as its own GitHub repository.
2. In Render, select **New + → Static Site** and connect the repository.
3. Configure:
   - **Build Command:** `npm install && npm run build`
   - **Publish Directory:** `dist`
4. Render serves `index.html` with SPA fallback rewrite (`/* → /index.html`).

---

## Asset & Data Sources

- **Jezero Crater 3D Elevation Mesh:** NASA MGS MOLA 128ppd MEGDR (`MEGT44N000HB.IMG`, PDS3 `MGS-M-MOLA-5-MEGDR-L3-V1.0`), bundled locally at `public/data/molaJezero128ppd.json`.
- **Jezero Delta Orbital Plate:** Project asset from the Martian Expedition Intelligence project (`public/images/martian-delta.jpg`).
- **Earth, Mars, Jupiter, Saturn, Rings & Milky Way Maps:** [Solar System Scope Textures](https://www.solarsystemscope.com/textures/) (2K equirectangular, **CC BY 4.0**, derived from NASA planetary imagery), bundled locally under `public/textures/`.
- **Observation Satellite, Cyclone Overlay & Kepler Star:** Self-contained procedural WebGL geometry, GLSL shaders, and canvas textures generated client-side (cyclonic storm is strictly illustrative).
