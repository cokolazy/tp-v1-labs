# TP-V1 // LABS

**Interactive 3D Modular Vinyl Turntable & Native Web Audio Instrument (v2.0)**

[![Live Demo](https://img.shields.io/badge/LIVE_DEMO-tp--v1--labs.vercel.app-FF4D1A?style=flat-square&labelColor=121315)](https://tp-v1-labs.vercel.app)
[![React 18](https://img.shields.io/badge/React-18-ECECE9?style=flat-square&logo=react&logoColor=121315&labelColor=121315&color=ECECE9)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-ECECE9?style=flat-square&logo=typescript&logoColor=121315&labelColor=121315&color=ECECE9)](https://www.typescriptlang.org)
[![Three.js / R3F](https://img.shields.io/badge/Three.js-R3F_%2B_Drei-ECECE9?style=flat-square&logo=threedotjs&logoColor=121315&labelColor=121315&color=ECECE9)](https://docs.pmnd.rs/react-three-fiber)
[![Web Audio API](https://img.shields.io/badge/Audio-Web_Audio_DSP-FF4D1A?style=flat-square&labelColor=121315)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
[![Zustand](https://img.shields.io/badge/State-Zustand_Persist-ECECE9?style=flat-square&labelColor=121315)](https://zustand-demo.pmnd.rs)
[![Tailwind CSS](https://img.shields.io/badge/Style-Tailwind_CSS-ECECE9?style=flat-square&logo=tailwindcss&logoColor=121315&labelColor=121315&color=ECECE9)](https://tailwindcss.com)
[![Framer Motion](https://img.shields.io/badge/Motion-Framer_Motion_%2B_Lenis-ECECE9?style=flat-square&labelColor=121315)](https://www.framer.com/motion)

> Dieter Rams / Teenage Engineering-inspired anodized aluminum modular turntable engineered as a zero-dependency-audio browser instrument with real-time WebGL lookdev, native Web Audio DSP, tactile mechanical foley, and an integrated deep-work OLED Pomodoro timer.

![TP-V1 LABS Showcase](./public/og-preview.png)

> **Launch Note:** `public/og-preview.png` currently ships with a generated `1200×630` Swiss-industrial schematic card so OpenGraph and Twitter cards resolve cleanly without 404s. Before public launch, replace `public/og-preview.png` with a live `1200×630` desktop screenshot of the running 3D stage (and update `og:url` in `index.html` to your production domain).

---

## Key Engineering Highlights (v2.0)

### 1. Procedural PBR 3D Hardware & Studio Lookdev
- **Two-Part Modular Chassis:** Beveled `RoundedBox` anodized 6061 aluminum modules separated by a recessed dark interlocking seam with coupling pins, CNC Torx fasteners, `#FF4D1A` right/bottom edge trims, and Sorbothane isolation feet.
- **Procedural PBR & Silkscreen Maps:** Runtime-generated `CanvasTexture` sets for bead-blasted aluminum micro-grain (`bumpMap` + `roughnessMap`), `1024×1024` concentric radial micro-grooved vinyl discs with tangent-space `anisotropyMap` across `SILVER`, `ORANGE`, and `CHARCOAL` finishes, plus crisp silkscreen decals (`RECORD`, `MODE`, `SCAN`, `FM`, `GAIN` dB scale).
- **Studio Lighting & Optimized Post-Processing:** Dynamic `<Environment>` with rectangular `<Lightformer>` softboxes and single-frame baked `<ContactShadows>` synced to Light/Dark mode, paired with `halfRes` `<N8AO>` (`aoSamples={8}`, `denoiseSamples={4}`), selective `<Bloom>` for emissive OLED/LED targets, `<SMAA>`, and `ACES_FILMIC` tone mapping (`dpr={[1, 1.5]}`).
- **Draco `.glb` Swap Architecture:** Build-time detected `GlbTurntableAdapter` configured for Draco-compressed `public/models/tp-v1.glb` with zero-404 fallback to the procedural `TP_V1_Model`.

### 2. Native Web Audio DSP & Mechanical Foley Engine
- **Zero-Asset Generative Playback:** Three stereo ambient tracks (*01. Analog Horizon*, *02. Kyoto Concrete*, *03. Midnight Tape*) synthesized offline via `OfflineAudioContext` and pre-warmed during tonearm cueing for zero-latency needle drops.
- **Multi-File Local Queue & Auto-Advance:** Multi-file `.mp3` / `.wav` upload via `UPLOAD MP3 ↗`, the physical 3D `FM` keycap, the archive dropzone, or a full-viewport window drag-and-drop overlay—complete with `decodeAudioData` duration extraction, automatic track advancing, and object URL / `AudioBuffer` memory cleanup on track removal.
- **Real Analog DSP Signal Chain:** Modeled RIAA warmth shelf → 3-band `BiquadFilterNode` Equalizer (`LOW` lowshelf @ `120 Hz`, `MID` peaking @ `1200 Hz` `Q=1.0`, `HIGH` highshelf @ `6500 Hz`, `-12` to `+12 dB`, collapsible drawer + `FLAT` reset) → analog high-rolloff lowpass → pop-free ramped master `GainNode` → 16-band logarithmic `AnalyserNode` FFT. Toggling `33 / 45 RPM` smoothly ramps real `playbackRate` (`1.0×` ↔ `1.35×`).
- **Procedural Foley SFX:** Synthesized mechanical keycap clicks, dual-transient metallic bat-toggle snaps, stylus needle drop/lift, vinyl surface crackle loop, paper-sleeve slide + platter thud during disc swaps, and a warm Fmaj7 analog studio chime on focus completion.

### 3. Physical Mechanics & Deep-Work Utility
- **3-Stage Damped Tonearm State Machine:** Enforces strict vertical lift clearance, horizontal swing to lead-in groove / rest cradle, and clamped hydraulic drop (`LIFTING` → `SWINGING` → `DROPPING` / `SEATING`) synchronized with platter spin-up/coast-down inertia and clamped 3D keycap travel.
- **Physical Vinyl Swap Animation:** Switching disc finishes safely parks the tonearm off the platter, lifts the LP off the center spindle, slides it out to reveal the felt slipmat, inserts the new pressing, and drops it with a damped settle bounce before resuming playback.
- **Synchronized 3D + HTML OLED Focus Timer:** Toggle between `AUDIO` (live 16-band FFT) and `FOCUS` (`25:00 FOCUS` / `05:00 BREAK` Pomodoro countdown with optional `AUTO-STOP`) mirrored in real time across the physical 3D `CanvasTexture` OLED screen and the HTML HUD card.
- **Zero-Flash Preference Persistence:** Zustand `persist` middleware (`tp-v1-labs-prefs`) saves theme, disc finish, RPM, crackle, gain, 3-band EQ, camera preset, and focus auto-stop, paired with a synchronous pre-paint theme script in `index.html`.

### 4. Swiss-Industrial Kinetic UI
- Full-bleed `100vh` desktop framing with exposed `1px` structural hairlines, `+` intersection crosshairs, `0px` corners, and 45° chamfered CTAs.
- Lenis smooth inertia scroll (excluding `#turntable-canvas-slot` so `OrbitControls` stays conflict-free), Framer Motion `layoutId` ScrollSpy navigation bar, scramble-decode telemetry, dual-layer vertical-roll / curtain-wipe buttons, animated Bento wireframes, and verified `375px` mobile parity (`>= 44px` touch targets, zero horizontal overflow).

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Stop turntable (triggers full tonearm cue or return) |
| `1` / `2` / `3` | Camera presets (`HERO` / `TOP` / `STYLUS`) |
| `←` / `→` or `[` / `]` | Previous / Next track |
| `R` | Toggle `33.3` / `45.0` RPM (`1.0×` ↔ `1.35×` pitch ramp) |
| `C` | Toggle analog vinyl surface crackle |
| `F` | Toggle OLED display mode (`AUDIO` ↔ `FOCUS` Pomodoro) |

---

## Architecture

```text
tpv1/
├── public/
│   ├── favicon.svg                    # 32×32 geometric Swiss-industrial turntable icon
│   ├── og-preview.png                 # 1200×630 OpenGraph / Twitter preview card
│   └── models/                        # Optional slot for Draco-compressed tp-v1.glb
├── src/
│   ├── audio/
│   │   ├── AudioEngine.ts             # Offline synth, MP3/WAV decoder, 3-band EQ, FFT
│   │   ├── FoleyEngine.ts             # Keycap, toggle, stylus, crackle, sleeve & chime SFX
│   │   └── useAudioSync.ts            # 60 FPS FFT sampling, auto-advance & Focus timer tick
│   ├── components/
│   │   ├── scene/
│   │   │   ├── TurntableCanvas.tsx    # R3F <Canvas>, ACESFilmic, damped OrbitControls & CameraRig
│   │   │   ├── GlbTurntableAdapter.tsx# Optional Draco GLB loader w/ procedural fallback
│   │   │   ├── TP_V1_Model.tsx        # Modular chassis, vinyl swap, tonearm & 3D controls
│   │   │   ├── StudioLighting.tsx     # <Environment>, <Lightformer> softboxes & <ContactShadows>
│   │   │   ├── PostEffects.tsx        # halfRes <N8AO>, selective <Bloom>, <SMAA>, <ToneMapping>
│   │   │   ├── OledTexture.ts         # Offscreen 2D CanvasTexture (AUDIO FFT + FOCUS Pomodoro)
│   │   │   └── proceduralMaps.ts      # 6061 aluminum, radial vinyl grooves & silkscreen decals
│   │   └── ui/
│   │       ├── TopNavBar.tsx          # Sticky 64px bar, ScrollSpy indicator & mobile drawer
│   │       ├── HeroStageHUD.tsx       # 4-corner pointer-events-none HUD + AUDIO/FOCUS OLED
│   │       ├── ControlStrip.tsx       # Docked transport rail + collapsible 3-band DSP EQ drawer
│   │       ├── SpecsBento.tsx         # Staggered telemetry bento + count-up + animated SVGs
│   │       ├── TracklistTable.tsx     # Archive + removable multi-file local audio queue
│   │       ├── GlobalDropOverlay.tsx  # Full-viewport Swiss drag-and-drop audio ingest overlay
│   │       ├── ScrambleText.tsx       # Monospace character decode micro-interaction
│   │       └── Preloader.tsx          # Technical 000% -> 100% WebGL boot overlay
│   ├── hooks/
│   │   ├── useLenisScroll.ts          # Inertia smooth scrolling (OrbitControls-safe)
│   │   ├── useScrollSpy.ts            # Dynamic section tracking for TopNavBar
│   │   └── useKeyboardShortcuts.ts    # Global deck shortcuts
│   ├── store/
│   │   └── useTurntableStore.ts       # Persisted Zustand state & 2-way hardware/UI actions
│   ├── App.tsx
│   └── index.css
├── index.html                         # SEO/OG tags, favicon & zero-flash theme script
├── tailwind.config.ts                 # Design system tokens (colors, typography, motion)
└── vite.config.ts                     # Vendor manualChunks & build-time GLB detection
```

---

## Local Development

```bash
# 1. Install dependencies
npm install

# 2. Start local Vite dev server
npm run dev

# 3. Type-check and build production bundle
npm run build

# 4. Preview production build locally
npm run preview
```

### Swapping in a Custom Blender `.glb` Model

`GlbTurntableAdapter` automatically detects a custom Draco-compressed asset at build/dev start with zero 404 overhead when absent:

1. Export your Blender turntable asset with Draco compression to `public/models/tp-v1.glb`.
2. Name animated scene nodes `Platter`, `TonearmYaw` (or `TonearmPivot`), `TonearmPitch` (or `TonearmArm`), and `OledScreen` to bind automatically to platter inertia, tonearm kinematics, and the live `CanvasTexture` OLED display.
3. Restart `npm run dev` or rebuild via `npm run build` (or force-test at runtime using `/?model=glb`). Any load error automatically falls back to the procedural `TP_V1_Model`.
