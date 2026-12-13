# SPEC.md — TP-V1 LABS (Interactive 3D Modular Vinyl Turntable)

## 1. Project Overview
Build **TP-V1 LABS**, a production-ready interactive 3D modular vinyl turntable showcase and web audio player combining:
- **Hardware Industrial Design:** Dieter Rams / Teenage Engineering-inspired two-part anodized aluminum modular turntable (`TP-V1`) with safety orange (`#FF4D1A`) edge trim, silver micro-grooved vinyl platter, straight articulated tonearm, tactile keycaps, mini toggle switches, linear fader, and a real-time 3D OLED display.
- **UI/UX Architecture:** Swiss-industrial technical laboratory layout from `docs/reference/tp_v1_labs_design_system.md` and `docs/reference/code.html` featuring exposed `1px` hairline grids, `+` crosshair markers, sharp `0px` corners, 45° chamfered primary CTAs, and `Light / Dark` mode parity.

---

## 2. Tech Stack
- **Core:** Vite + React 18 + TypeScript
- **3D Engine:** `three`, `@react-three/fiber`, `@react-three/drei`, `@react-three/postprocessing`, `postprocessing`
- **State Management:** `zustand` (single source of truth synced between 3D meshes and HTML HUD)
- **Styling:** Tailwind CSS (configured via `tailwind.config.ts` using exact tokens from `tp_v1_labs_design_system.md`)
- **Audio:** Native Web Audio API (`AudioContext`, `AnalyserNode`, `BiquadFilterNode`, generative ambient synth + local `.mp3`/`.wav` loader + procedural mechanical foley SFX)

---

## 3. Folder Structure
```text
tp-v1-labs/
├── docs/reference/
│   ├── tp_v1_labs_design_system.md
│   └── code.html
├── public/
│   └── models/                     # Optional slot for future Blender .glb swap
├── src/
│   ├── store/
│   │   └── useTurntableStore.ts    # Zustand global state
│   ├── audio/
│   │   ├── AudioEngine.ts          # Playback, 33/45 RPM pitch, AnalyserNode, MP3 loader
│   │   └── FoleyEngine.ts          # Tactile keycap clicks, toggle snaps, stylus drop, vinyl crackle
│   ├── components/
│   │   ├── scene/
│   │   │   ├── TurntableCanvas.tsx # R3F <Canvas>, ACESFilmic, CameraRig, OrbitControls
│   │   │   ├── StudioLighting.tsx  # <Environment> + <Lightformer> softboxes + <ContactShadows>
│   │   │   ├── PostEffects.tsx     # Subtle <N8AO> + selective <Bloom> for OLED/LED
│   │   │   ├── TP_V1_Model.tsx     # Beveled modular chassis, platter, tonearm, physical controls
│   │   │   └── OledTexture.ts      # Offscreen CanvasTexture updated in useFrame
│   │   └── ui/
│   │       ├── TopNavBar.tsx       # Responsive sticky 64px bar + mobile drawer
│   │       ├── HeroStageHUD.tsx    # 4-corner pointer-events-none HUD + live camera telemetry
│   │       ├── ControlStrip.tsx    # Docked hardware rail synced with 3D controls
│   │       ├── SpecsBento.tsx      # 3-column 1px hairline bento grid with "+" crosshairs
│   │       ├── TracklistTable.tsx  # Archive playlist + local file dropzone empty state
│   │       └── Preloader.tsx       # Technical monospace loading bar (000% -> 100%)
│   ├── index.css                   # Fonts, .chamfer-cta, .crosshair-corner, .hw-fader
│   ├── App.tsx
│   └── main.tsx
└── tailwind.config.ts