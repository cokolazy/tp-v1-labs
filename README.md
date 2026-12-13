# TP-V1 // LABS

**Interactive 3D Modular Vinyl Turntable & Native Web Audio Instrument — v5.0 Studio Hardware Release**

[![Release](https://img.shields.io/badge/RELEASE-v5.0_STUDIO-FF4D1A?style=flat-square&labelColor=121315)](./docs/PRD.md)
[![Blender 5.3.1](https://img.shields.io/badge/Blender-5.3.1_Draco_GLB_(747.1_KB)-ECECE9?style=flat-square&labelColor=121315&color=ECECE9)](./blender/scripts)
[![React 18](https://img.shields.io/badge/React-18-ECECE9?style=flat-square&logo=react&logoColor=121315&labelColor=121315&color=ECECE9)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.6-ECECE9?style=flat-square&logo=typescript&logoColor=121315&labelColor=121315&color=ECECE9)](https://www.typescriptlang.org)
[![Three.js / R3F](https://img.shields.io/badge/Three.js-R3F_%2B_Drei_%2B_N8AO-ECECE9?style=flat-square&logo=threedotjs&logoColor=121315&labelColor=121315&color=ECECE9)](https://docs.pmnd.rs/react-three-fiber)
[![Web Audio API](https://img.shields.io/badge/Audio-Web_Audio_DSP_%2B_ID3v2-FF4D1A?style=flat-square&labelColor=121315)](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)
[![Remotion 4](https://img.shields.io/badge/Film-Remotion_4-ECECE9?style=flat-square&labelColor=121315&color=ECECE9)](./video)
[![Tailwind CSS](https://img.shields.io/badge/Style-Tailwind_CSS-ECECE9?style=flat-square&logo=tailwindcss&logoColor=121315&labelColor=121315&color=ECECE9)](https://tailwindcss.com)

> Dieter Rams / Braun and Teenage Engineering-inspired anodized 6061-T6 aluminum modular turntable engineered as a photorealistic browser hardware instrument — built end-to-end with Blender 5.3.1 Draco GLB CAD assets, real-time WebGL PBR lookdev, native Web Audio DSP, mechanical foley, ID3v2 custom pressings, and magnetic hardware extensions.

![TP-V1 LABS Showcase](./public/og-preview.png)

---

## Release v5.0 Engineering Highlights

### 1. Blender 5.3.1 MCP Draco GLB Pipeline (`747.1 KB` Total)
All 3D hardware assets are procedurally modeled in **Blender 5.3.1** (using smooth shading + 3–4 segment CNC `Bevel` + `WeightedNormal`, avoiding deprecated `mesh.use_auto_smooth`) and exported with Google Draco mesh compression (`+Y Up`, applied transforms, preserved exact node hierarchy and pivot origins):

| Asset | File Path | Size | Hierarchy / Animated Nodes |
| :--- | :--- | :---: | :--- |
| **TP-V1 Main Deck** | `public/models/tp-v1.glb` | `490.4 KB` | 33 nodes — `TP_V1_Root`, `feet_sorbothane`, `chassis_bottom`, `internal_motor_stator`, `internal_pcb_dsp`, `chassis_top_deck`, `chassis_console`, `orange_trim`, `sub_platter_group`, `vinyl_disc_group`, `tonearm_pivot_y`, `tonearm_pivot_z`, `cartridge_orange`, `oled_screen_mesh`, `oled_cover_glass`, 7 keycaps, 2 toggles, `fader_knob` |
| **TP-P1 Tube Preamp** | `public/models/tp-p1-tube.glb` | `127.1 KB` | 9 nodes — `TP_P1_Root`, `p1_chassis`, `p1_trim`, `p1_feet`, `tube_glass_l/r`, `tube_filament_l/r`, `p1_gain_dial` |
| **TP-S1 Mini Monitor** | `public/models/tp-s1-monitor.glb` | `129.6 KB` | 5 nodes — `TP_S1_Root`, `s1_chassis`, `s1_trim`, `s1_feet`, `s1_woofer_cone` |
| **Combined Payload** | `public/models/*.glb` | **`747.1 KB`** | Well under `< 1.5 MB` target (`?model=procedural` fallback preserved cleanly) |

Reproducible Blender source scenes (`blender/tp-v1.blend`, `blender/tp-v1-modules.blend`) and Python generators (`blender/scripts/*.py`) ship directly in the repository.

### 2. v5.0 Photorealism, Silkscreens & Studio Lookdev
- **CNC Micro-Geometry:** 48-flute knurled `counterweight` with laser-etched tracking collar, machined `gimbal_yoke` with visible Allen bearing cap screws, knurled anti-skate dial, curved hydraulic cueing lift bar with silicone rest pad, detailed `cartridge_orange` (top M2 hex bolts, recessed black generator body + shield plate, metallic cantilever, micro diamond stylus, and 4 color-coded R/W/G/B headshell lead wires), anodized OLED/fader bezels, flush `oled_cover_glass` (`MAT_Cover_Glass`), concave finger-dish keycaps, 48-flute knurled `record_clamp`, 6-ribbed `fader_knob`, counterbore catchlight M3 hex bolts, and concentric `TP-S1` acoustic grooves + micro-ribbed `s1_woofer_cone`.
- **2048px Auto-Inverting Swiss Silkscreens:** Runtime-generated `CanvasTexture` (`anisotropy = 16`, `polygonOffset`) legend planes over the left deck, right console (`REC`, `MODE`, `SCAN`, `FM`, `PLAY`, `STOP`, `33 / 45 RPM`, `CRACKLE`, calibrated `−8% · 0 · +8%` fader ruler, `TP-V1 // ZURICH LAB-09`), `TP-P1` radial gain scale, and `TP-S1` nearfield level scale. Ink automatically inverts (`#141517` dark ink on `SILVER` / `ORANGE`, `#E5E6E4` light ink on `OBSIDIAN`).
- **Physical PBR & Radial Anisotropy:** Shared `CHASSIS_PBR_PRESETS` + uniform world-density triplanar box UVs (`0.35`) with calibrated `0.34–0.44` bead-blasted micro-roughness ensure 1:1 anodized billet parity between the main deck and docked modules. Radial lathe-turned brushed metal maps (`anisotropy: 0.65`) drive spinning circular specular highlights on `sub_platter`, `spindle_pin`, `record_clamp`, `p1_gain_dial`, and machined steel hardware.
- **High-Contrast Studio Lighting & Crevice AO:** `512` `<Environment>` with overhead architectural key softbox strip, CNC bevel rim strips, and dark negative-fill side cards; `2048×2048` tight-bounded directional shadows; `<EffectComposer>` with `halfRes` `<N8AO>` (`aoSamples={12}`, `aoRadius={0.32}`, `distanceFalloff={0.8}`, `intensity` `1.6` light / `2.1` dark), selective `<Bloom>`, `<SMAA>`, and `ACES_FILMIC` tone mapping.

### 3. Interactive 3D Exploded View & Remotion Product Film
- **7-Layer Exploded View (`E`):** Triggered from the HUD `EXPLODE` button, keyboard `E`, or `EXPLODE IN 3D ↗` inside `#anatomy`. Enforces a tonearm park safety interlock before smoothly separating `feet_sorbothane` (`-0.28`), `chassis_bottom` (`-0.10`), `internal_motor_stator` (12 radial copper coils) & `internal_pcb_dsp` (`+0.22`), upper decks/controls/`oled_cover_glass`/silkscreens (`+0.46`), `tonearm_pivot_y` (`+0.68`), `sub_platter_group` (`+0.74`), and `vinyl_disc_group` (`+1.04`) — complete with `#FF4D1A` dashed alignment axes, Swiss `<Html>` callout pins, camera pullback framing, and pneumatic slide foley.
- **Remotion Product Film Modal (`WATCH FILM ↗`):** Swiss `1px`-bordered `#121315` cinema modal (`TP-V1 // PRODUCT FILM (00:35)`) playing `public/video/tp-v1-intro.mp4` (`ESC`/backdrop close, automatic turntable audio pause, graceful missing-media fallback). Source Remotion 4 compositions live in `video/`.

### 4. Tactile Playability, Custom Pressing Studio & Card Exporter
- **Direct Platter Scrubbing & Needle Drop:** Drag directly on `vinyl_disc_group` (locks `OrbitControls`) to spin and scrub audio playback rate with live vinyl scratch friction foley and smooth RPM inertia recovery. Click directly on the vinyl groove surface (or drag `tonearm_tube` / `cartridge_orange` horizontally) to drop the stylus and seek track timestamp across outer-to-inner radius (`0%–100%`).
- **Zero-Dependency ID3v2 Album Art & 5 Collector Pressings:** Built-in client-side ID3v2 parser (`src/audio/id3Parser.ts`) extracts `TIT2`, `TPE1`, and `APIC` cover art from uploaded `.mp3` files to render circular 3D center labels with curved monospace typography and catalog stamps. Supports 5 pressings with physical disc-swap animation: `SILVER`, `ORANGE`, `CHARCOAL`, translucent `CLEAR` acrylic (`transmission: 0.86`, `ior: 1.49`), and centrifugal `#FF4D1A` `SPLATTER`.
- **1080×1350 Pressing Card PNG Exporter (`EXPORT CARD ↗`):** Performs a clean synchronous WebGL render capture (`gl.setRenderTarget(null); gl.render(scene, camera)`) and composites a Swiss-industrial `1080×1350` collector card featuring telemetry header, framed 3D stage snapshot, track metadata, colorway, docked module, pressing finish, RPM, EQ curve, and tracklist preview.

### 5. Modular Hardware Configurator & Live Web Audio DSP
Open the collapsible `CONFIG` drawer in the docked control rail (persisted in `tp-v1-labs-prefs`):
- **Chassis Colorways:** Real-time switching across `RAW SILVER` (`#E5E6E4`), `OBSIDIAN` (`#1A1C20`), and `SAFETY ORANGE` (`#FF4D1A`) with matched edge trims and auto-inverted silkscreen ink.
- **Hinged Acrylic Dust Cover (`D`):** Beveled clear acrylic hood (`transmission: 0.92`, `ior: 1.49`, `castShadow={false}`) on machined rear hinges animating smoothly `0° ↔ 58°` on click or `D` keypress, auto-opening during Exploded View, paired with damped acrylic hinge foley.
- **Magnetic Right-Dock Extensions:** Slide in with damped neodymium snap foley and auto-reframe the camera (`+17%` pull-back, `+0.72` target X) while engaging real Web Audio DSP coloration:
  - **`TP-P1` Vacuum Tube Preamp:** Engages asymmetric 4× oversampled `WaveShaperNode` 2nd-order tube harmonics + `+1.5 dB` low-mid warmth at `250 Hz`; audio-reactive `#FF6A1A` filaments and volume-synced knurled gain dial.
  - **`TP-S1` Nearfield Mini Monitor:** Engages focused studio monitor profile (`85 Hz` high-pass + `+3.2 kHz` presence lift); live low-frequency FFT drives axial excursion on `s1_woofer_cone`.
  - **`NONE`:** Clean transparent DSP bypass.

### 6. Native Web Audio Engine & Performance Architecture
- **Zero-Asset Playback + Local Queue:** 3 stereo ambient tracks synthesized offline via `OfflineAudioContext`, multi-file `.mp3`/`.wav` ingest (button, 3D `FM` keycap, dropzone, global drag overlay), RIAA warmth shelf, 3-band analog EQ (`120 Hz` / `1.2 kHz` / `6.5 kHz`, `±12 dB`), real `33.3 ↔ 45.0 RPM` (`1.0× ↔ 1.35×`) pitch ramp, 16-band logarithmic FFT, synthesized mechanical foley, and synchronized 3D + HTML OLED `AUDIO` / `FOCUS` Pomodoro timer.
- **Off-Screen Zero-GPU Scroll & Clean Shadows:**
  - `IntersectionObserver` (`threshold: 0.01`, `rootMargin: '120px 0px'`) on `#stage` switches `<Canvas frameloop={isStageVisible ? 'always' : 'demand'}>`, pausing WebGL, `<N8AO>`, `<Bloom>`, `useFrame`, 2D `OledTexture` redraws, and 20Hz HUD FFT state updates at **0% GPU** when scrolled down to lower sections.
  - `<Canvas dpr={[1, 1.5]}>` pixel-ratio budget + CSS `contain: layout style` across lower sections (`contain: style` on sticky `#anatomy` and sticky nav) keep page scrolling locked at 60–120 FPS.
  - `650ms` debounced `<ContactShadows>` settle re-bake (`far={0.62}`, hidden during slide/hinge/explode transitions and while `exploded === true`), strict unmounting of inactive docked modules, and `castShadow={false}` on all glass/acrylic meshes eliminate mid-slide ghost shadows.

---

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Stop turntable (triggers full tonearm cue or return) |
| `1` / `2` / `3` | Camera presets (`HERO` / `TOP` / `STYLUS`) |
| `←` / `→` or `[` / `]` | Previous / Next track |
| `E` | Toggle 7-layer Interactive 3D Exploded View |
| `D` | Open / Close hinged acrylic dust cover |
| `F` | Toggle OLED display mode (`AUDIO` FFT ↔ `FOCUS` Pomodoro) |
| `R` | Toggle `33.3` / `45.0` RPM (`1.0×` ↔ `1.35×` real pitch ramp) |
| `C` | Toggle analog vinyl surface crackle |
| `Esc` | Close active Product Film or Reservation modal |

---

## Repository Architecture

```text
tpv1/
├── blender/
│   ├── tp-v1.blend                     # Blender 5.3.1 source scene (main TP-V1 deck)
│   ├── tp-v1-modules.blend             # Blender 5.3.1 source scene (TP-P1 & TP-S1 modules)
│   └── scripts/
│       ├── build_tpv1.py               # Procedural CNC CAD builder for TP-V1 (33 nodes)
│       ├── export_tpv1.py              # Draco GLB exporter -> public/models/tp-v1.glb
│       ├── build_modules.py            # Procedural CNC CAD builder for TP-P1 & TP-S1
│       └── export_modules.py           # Draco GLB exporters -> tp-p1-tube.glb & tp-s1-monitor.glb
├── docs/
│   ├── PRD.md                          # Complete v5.0 Product Requirements Document
│   └── reference/                      # Swiss-industrial design system & HTML spec
├── public/
│   ├── favicon.svg                     # Geometric Swiss-industrial turntable icon
│   ├── og-preview.png                  # 1200×630 OpenGraph / Twitter preview card
│   ├── models/
│   │   ├── tp-v1.glb                   # 490.4 KB Draco GLB main deck
│   │   ├── tp-p1-tube.glb              # 127.1 KB Draco GLB vacuum tube preamp
│   │   └── tp-s1-monitor.glb           # 129.6 KB Draco GLB minimalist nearfield monitor
│   └── video/
│       └── tp-v1-intro.mp4             # Rendered 35s Remotion product film
├── src/
│   ├── audio/
│   │   ├── AudioEngine.ts              # Offline synth, MP3/WAV decoder, 3-band EQ, module DSP, scrub, FFT
│   │   ├── FoleyEngine.ts              # Keycap, toggle, stylus, crackle, scratch, pneumatic, snap & hinge SFX
│   │   ├── id3Parser.ts                # Zero-dependency ID3v2 parser (TIT2, TPE1, APIC cover art)
│   │   └── useAudioSync.ts             # Visibility-aware FFT bridge & Pomodoro countdown tick
│   ├── components/
│   │   ├── scene/
│   │   │   ├── TurntableCanvas.tsx     # IntersectionObserver frameloop, DPR [1,1.5], CameraRig & SnapshotBridge
│   │   │   ├── GlbTurntableAdapter.tsx # Draco GLB rig, Exploded View, scrub/seek, ID3 labels, cover glass & decals
│   │   │   ├── ModularAccessories.tsx  # Hinged acrylic dust cover + TP-P1 / TP-S1 Draco GLB side dock
│   │   │   ├── TP_V1_Model.tsx         # Procedural Three.js fallback (?model=procedural)
│   │   │   ├── StudioLighting.tsx      # 512 negative-fill <Environment>, 2048 shadows & debounced <ContactShadows>
│   │   │   ├── PostEffects.tsx         # halfRes <N8AO>, selective <Bloom>, <SMAA>, ACES_FILMIC
│   │   │   ├── OledTexture.ts          # 2D CanvasTexture controller (AUDIO FFT + FOCUS Pomodoro)
│   │   │   └── proceduralMaps.ts       # Shared CHASSIS_PBR_PRESETS, radial brushed anisotropy, splatter & 2048px silkscreens
│   │   └── ui/
│   │       ├── TopNavBar.tsx           # Sticky 64px bar, ScrollSpy indicator & mobile drawer
│   │       ├── HeroStageHUD.tsx        # 4-corner HUD, AUDIO/FOCUS OLED, EXPLODE, WATCH FILM & EXPORT CARD
│   │       ├── ControlStrip.tsx        # Docked transport rail, 5 pressings, 3-band EQ & CONFIG trigger
│   │       ├── ConfiguratorDrawer.tsx  # Live chassis colorway, dust cover & magnetic dock DSP selector
│   │       ├── ManifestoSection.tsx    # Telemetry marquee + scroll-linked design manifesto
│   │       ├── HardwareAnatomy.tsx     # Sticky orthographic schematic + EXPLODE IN 3D launcher
│   │       ├── SpecsBento.tsx          # Staggered telemetry bento + count-up + animated SVGs
│   │       ├── SignalFlowSection.tsx   # Live 5-stage Web Audio DSP chain readout
│   │       ├── TracklistTable.tsx      # Archive + removable multi-file local audio queue
│   │       ├── DatasheetSection.tsx    # Tabbed full spec matrix + Batch-01 reservation modal
│   │       ├── ProductFilmModal.tsx    # 16:9 Remotion product film modal w/ auto-pause
│   │       ├── GlobalDropOverlay.tsx   # Full-viewport Swiss drag-and-drop audio ingest overlay
│   │       ├── MegaFooter.tsx          # Indexed footer, shortcut legend & Zurich Lab-09 coordinates
│   │       ├── ScrambleText.tsx        # Monospace character decode micro-interaction
│   │       └── Preloader.tsx           # Technical 000% -> 100% WebGL boot overlay
│   ├── hooks/
│   │   ├── useLenisScroll.ts           # Smooth inertia scrolling (OrbitControls-safe)
│   │   ├── useScrollSpy.ts             # Active section tracking for TopNavBar
│   │   └── useKeyboardShortcuts.ts     # Global hardware shortcuts (Space, 1-3, E, D, F, R, C, arrows)
│   ├── store/
│   │   └── useTurntableStore.ts        # Persisted Zustand state & 2-way hardware/UI actions
│   ├── utils/
│   │   └── PressingCardExporter.ts     # 1080×1350 Swiss-industrial PNG pressing card compositor
│   ├── App.tsx
│   └── index.css
├── video/                              # Standalone Remotion 4 product film project
├── index.html                          # SEO/OG metadata & zero-flash theme script
├── tailwind.config.ts                  # Swiss-industrial design tokens
└── vite.config.ts                      # Vendor manualChunks & build-time GLB detection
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

### Runtime Query Flags
- Default (`/`): Loads Draco-compressed Blender GLB hardware (`public/models/tp-v1.glb`, `tp-p1-tube.glb`, `tp-s1-monitor.glb`).
- `/?model=procedural`: Forces the built-in procedural Three.js `TP_V1_Model` fallback for side-by-side comparison.

### Rendering the Product Film (`video/`)

```bash
cd video
npm install
npm run generate:audio
npm run render
# Copy video/out/tp-v1-intro.mp4 -> public/video/tp-v1-intro.mp4
```

### Rebuilding Blender 5.3.1 GLB Assets (`blender/scripts/`)
Open Blender `5.3.1` (with glTF 2.0 + Draco enabled) and run in order:
1. `blender/scripts/build_tpv1.py` → `blender/scripts/export_tpv1.py` (saves `blender/tp-v1.blend`, exports `public/models/tp-v1.glb`).
2. `blender/scripts/build_modules.py` → `blender/scripts/export_modules.py` (saves `blender/tp-v1-modules.blend`, exports `public/models/tp-p1-tube.glb` and `public/models/tp-s1-monitor.glb`).
