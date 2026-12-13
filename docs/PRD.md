# Product Requirements Document (PRD): TP-V1 // LABS

| Field | Specification |
| :--- | :--- |
| **Product Name** | **TP-V1 // LABS** — Interactive 3D Modular Vinyl Turntable & Native Web Audio Instrument |
| **Document Version** | **v5.0** (Photorealistic Studio Hardware Release) |
| **Release Date** | December 14, 2026 |
| **Status** | Production Build Verified (`tsc --noEmit && vite build` — `0` errors) |
| **Core Stack** | React 18, TypeScript 5.6, Three.js / R3F / Drei / Postprocessing (`N8AO`, `Bloom`, `SMAA`), Blender 5.3.1 (Draco GLB), Web Audio API, Zustand (`persist`), Tailwind CSS, Framer Motion, Lenis, Remotion 4 |

---

## 1. Executive Summary & Product Vision

**TP-V1 // LABS** is a Swiss-industrial interactive 3D hardware instrument and browser-native vinyl audio laboratory inspired by Dieter Rams (Braun) and Teenage Engineering. It fuses CNC-modeled **Blender 5.3.1** anodized 6061-T6 aluminum hardware, real-time WebGL studio lookdev, a zero-asset native **Web Audio DSP** chain, tactile mechanical playability, and modular magnetic hardware extensions into a single cohesive web experience.

### Core Product Objectives
1. **Tactile Analog Listening Utility:** Deliver a distraction-free browser turntable supporting offline-synthesized ambient tracks and multi-file local `.mp3` / `.wav` playback (with embedded ID3v2 album art pressing labels), direct vinyl scrubbing, manual needle drop, real `33.3 ↔ 45.0 RPM` pitch ramping, 3-band analog EQ, and hardware-coupled DSP modules.
2. **Photorealistic Industrial 3D Flagship:** Demonstrate end-to-end creative engineering from procedural Blender 5.3.1 CAD modeling and Draco GLB compression (`747.1 KB` total) to 2048px auto-inverting silkscreens, radial brushed metal anisotropy, negative-fill studio lighting, real-time crevice AO (`<N8AO>`), and interactive 7-layer Exploded View anatomy.
3. **Production Performance Discipline:** Maintain responsive desktop/mobile framing and 60–120 FPS page scrolling by pausing off-screen WebGL/OLED work at 0% GPU via `IntersectionObserver`, capping DPR at `[1, 1.5]`, isolating layout recalculations with CSS containment, and debouncing `<ContactShadows>` re-bakes.

---

## 2. Target Personas

| Persona | Profile | Primary Need | Value Delivered by TP-V1 v5.0 |
| :--- | :--- | :--- | :--- |
| **Deep-Work Listener** | Designers, engineers, and creative workers playing ambient music or local MP3s while working. | Calm, ad-free desktop audio companion with tactile focus utilities. | Drag-and-drop MP3 queue with auto ID3 cover art on the spinning LP, analog crackle/tube warmth, and synchronized 3D + HTML OLED Pomodoro timer. |
| **Industrial & Audio Enthusiast** | Hardware collectors and Braun / Teenage Engineering fans. | Inspect mechanical precision, materials, internal hardware, and modular configurations. | 7-layer 3D Exploded View (`E`) revealing 12-coil stator & DSP PCB, chassis colorways, hinged acrylic dust cover (`D`), and magnetic `TP-P1` / `TP-S1` extensions. |
| **Creative Tech Lead / Recruiter** | Engineering managers, design directors, and agency clients. | Proof of production craft across 3D CAD, WebGL shaders, audio DSP, motion, and runtime performance. | Sub-750 KB Draco GLB pipeline, zero-error TypeScript architecture, off-screen WebGL sleep, Remotion 4 product film integration, and exportable `1080×1350` Pressing Cards. |

---

## 3. v5.0 System Architecture & Asset Pipeline

### 3.1 Blender 5.3.1 MCP Draco GLB Pipeline
All three modular hardware assets are generated deterministically via Python (`blender/scripts/`) in **Blender 5.3.1** (avoiding deprecated `mesh.use_auto_smooth`; using polygon smooth shading + 3–4 segment `Bevel` + `WeightedNormal`) and exported with Draco compression (`export_yup=True`, `export_apply=True`):

| Asset | Export Path | Draco Size | Source File | Key Animated / Interactive Nodes |
| :--- | :--- | :---: | :--- | :--- |
| **TP-V1 Main Deck** | `public/models/tp-v1.glb` | `490.4 KB` | `blender/tp-v1.blend` | `TP_V1_Root`, `feet_sorbothane`, `chassis_bottom`, `internal_motor_stator`, `internal_pcb_dsp`, `chassis_top_deck`, `chassis_console`, `orange_trim`, `sub_platter_group`, `vinyl_disc_group`, `tonearm_pivot_y`, `tonearm_pivot_z`, `cartridge_orange`, `oled_screen_mesh`, `oled_cover_glass`, `btn_*` (7), `switch_rpm`, `switch_crackle`, `fader_knob` |
| **TP-P1 Tube Preamp** | `public/models/tp-p1-tube.glb` | `127.1 KB` | `blender/tp-v1-modules.blend` | `TP_P1_Root`, `p1_chassis`, `p1_trim`, `p1_feet`, `tube_glass_l`, `tube_glass_r`, `tube_filament_l`, `tube_filament_r`, `p1_gain_dial` |
| **TP-S1 Mini Monitor** | `public/models/tp-s1-monitor.glb` | `129.6 KB` | `blender/tp-v1-modules.blend` | `TP_S1_Root`, `s1_chassis`, `s1_trim`, `s1_feet`, `s1_woofer_cone` |
| **Total Payload** | `public/models/*.glb` | **`747.1 KB`** | — | Target `< 1.5 MB` exceeded by >50%; `?model=procedural` fallback preserved |

### 3.2 v5.0 Photorealism & Studio Lookdev Specifications
- **Micro-Geometry Detail:**
  - Tonearm & gimbal: 48-flute knurled `counterweight` with laser-etched tracking collar, `gimbal_yoke` bearing cap screws, knurled anti-skate dial, curved hydraulic cueing lift bar + silicone pad.
  - Cartridge: `cartridge_orange` with 2 countersunk M2 top hex bolts, recessed matte generator body + brushed aluminum shield plate, tapered metallic cantilever + collar + micro diamond stylus, and 4 color-coded R/W/G/B headshell lead wires tucking into the bayonet collar.
  - Controls & modules: Anodized OLED/fader bezels, flush `oled_cover_glass` (`MAT_Cover_Glass`, `+0.003` above `oled_screen_mesh`), concave ergonomic finger-dish keycaps, 48-flute knurled `record_clamp`, 6-ribbed `fader_knob`, counterbore catchlight M3 hex bolts with dark Allen sockets, knurled `p1_gain_dial` with turned crown grooves, and concentric `TP-S1` acoustic grooves + micro-ribbed `s1_woofer_cone`.
- **Material & Texture Systems (`proceduralMaps.ts`):**
  - `CHASSIS_PBR_PRESETS`: Single source of truth shared across `GlbTurntableAdapter`, `TP_V1_Model`, and `ModularAccessories` with uniform triplanar box UVs (`scale = 0.35`) and calibrated bead-blasted anodized micro-roughness (`0.34–0.44`).
  - `createRadialBrushedMetalTextures()`: Lathe-turned radial bump, roughness, and circular tangent `anisotropyMap` (`anisotropy: 0.65`) applied to `MAT_Aluminum_Anodized` and `MAT_Stainless_Steel` primitives on `sub_platter`, `spindle_pin`, `record_clamp`, `p1_gain_dial`, and `TP-S1` machined hardware.
  - `MAT_Cover_Glass`: Glossy physical glass (`transparent: true`, `opacity: 0.14`, `roughness: 0.03`, `clearcoat: 1`, `reflectivity: 1`, `depthWrite: false`, `castShadow: false`).
  - **2048px Auto-Inverting Swiss Silkscreens:** Flush non-raycastable decal planes (`y = 0.4815`, `polygonOffset`, `anisotropy = 16`) over left deck, right console (`REC`, `MODE`, `SCAN`, `FM`, `PLAY`, `STOP`, `33 / 45 RPM`, `CRACKLE`, calibrated `−8% · 0 · +8%` ruler, `TP-V1 // ZURICH LAB-09`), `TP-P1`, and `TP-S1`. Ink automatically switches between `#141517` (`SILVER`/`ORANGE`) and `#E5E6E4` (`OBSIDIAN`).
- **Studio Lighting & Post-Processing (`StudioLighting.tsx`, `PostEffects.tsx`):**
  - `<Environment resolution={512} frames={1}>` featuring an overhead architectural key softbox strip, left/right CNC bevel rim highlight strips, rear hairline strip, and **dark negative-fill side cards** (`#040507`) to carve photographic metallic contrast.
  - Primary directional key light with tight-bounded `2048×2048` shadow maps covering both turntable and docked modules.
  - `<EffectComposer multisampling={0}>` running `halfRes` `<N8AO>` (`aoSamples={12}`, `denoiseSamples={4}`, `aoRadius={0.32}`, `distanceFalloff={0.8}`, `intensity` `1.6` light / `2.1` dark), selective `<Bloom>`, `<SMAA>`, and `ACES_FILMIC` `<ToneMapping>`.

---

## 4. Functional Feature Matrix (v1.0 → v5.0)

| Subsystem | Implemented Capabilities | Acceptance Criteria |
| :--- | :--- | :--- |
| **1. Interactive 3D Exploded View (`E`)** | Triggered from HUD `EXPLODE`, key `E`, or `#anatomy` `EXPLODE IN 3D ↗`. Safely parks tonearm before vertical Y-separation across 7 hardware layers (`feet_sorbothane` `-0.28` through `vinyl_disc_group` `+1.04`, including `oled_cover_glass` and silkscreens at `+0.46`). | Dashed `#FF4D1A` alignment hairlines and 5 Swiss `<Html>` pins fade in cleanly; `CameraRig` pulls back smoothly; platter scrubbing disables while exploded; toggling off restores exact rest positions. |
| **2. Remotion Product Film Modal** | `ProductFilmModal.tsx` (`WATCH FILM ↗` in HUD/Manifesto) playing `public/video/tp-v1-intro.mp4` (`00:35`, `16:9`) generated by standalone Remotion 4 workspace (`video/`). | Opening automatically pauses turntable playback; `ESC` / backdrop cleanly closes; graceful technical notice renders if MP4 is absent. |
| **3. Direct Platter Scrubbing & Needle Drop** | Pointer-drag on `vinyl_disc_group` rotates LP manually, modulates `AudioEngine` playback rate/timestamp, and mixes velocity-reactive scratch foley (`FoleyEngine`). Click on groove or horizontal drag on `tonearm_tube`/`cartridge_orange` seeks timestamp (`0%–100%`). | `OrbitControls` locks during hardware drag and always re-enables on `pointerup` / `pointercancel` / `blur`; release recovers smoothly to nominal `33.3` or `45.0` RPM inertia. |
| **4. ID3v2 Cover Art & 5 Collector Pressings** | Zero-dependency client-side ID3v2 parser (`src/audio/id3Parser.ts`) extracts `TIT2`, `TPE1`, and `APIC` artwork onto circular 3D center labels (`CanvasTexture` with curved monospace title/BPM ring & `#FF4D1A` catalog badge). 5 finishes: `SILVER`, `ORANGE`, `CHARCOAL`, translucent `CLEAR` acrylic (`ior: 1.49`), and `#FF4D1A` `SPLATTER`. | Physical disc-swap animation safely parks tonearm, lifts and ejects LP, swaps pressing, and settles with damped bounce; clear acrylic reveals strobe dots without dark shadow occlusion. |
| **5. Pressing Card PNG Exporter (`EXPORT CARD ↗`)** | Synchronous WebGL snapshot (`gl.setRenderTarget(null); gl.render(scene, camera)`) composited onto `1080×1350` Swiss-industrial PNG (`PressingCardExporter.ts`). | Downloads `tp-v1-pressing-card.png` with telemetry header, framed 3D stage snapshot, track metadata, active colorway, docked module, pressing finish, RPM, EQ curve, tracklist preview, and HUD toast. |
| **6. Modular Hardware Configurator (`CONFIG`)** | Collapsible Swiss drawer (`ConfiguratorDrawer.tsx`, persisted in `tp-v1-labs-prefs`): 3 chassis colorways (`SILVER`/`OBSIDIAN`/`ORANGE`), hinged acrylic dust cover (`D` or 3D click, `0° ↔ 58°` spring hinge, auto-opens on Explode), and magnetic right-dock extensions (`NONE`, `TP-P1`, `TP-S1`). | Damped slide-in animation + neodymium magnetic snap foley; `CameraRig` auto-reframes (`+17%` distance, `+0.72` target X); `TP-P1` engages asymmetric `WaveShaperNode` 2nd-order tube harmonics (`+1.5 dB` @ `250 Hz`) + audio-reactive filaments; `TP-S1` engages nearfield filter (`85 Hz` HPF + `3.2 kHz` lift) + FFT-reactive `s1_woofer_cone` excursion. |
| **7. Core Audio DSP, Foley & Focus OLED** | 3 offline-synthesized ambient tracks + multi-file `.mp3`/`.wav` queue + RIAA warmth + 3-band EQ (`120 Hz` / `1.2 kHz` / `6.5 kHz`, `±12 dB`) + `33/45 RPM` pitch ramp + procedural foley SFX + synchronized 3D & HTML OLED (`AUDIO` 16-band FFT ↔ `FOCUS` Pomodoro timer). | Zero-asset immediate playback; all preferences persist cleanly in `localStorage` with zero theme flash on reload. |

---

## 5. Performance, Rendering & Non-Functional Requirements

| Category | Requirement & Implementation | Verification Target |
| :--- | :--- | :--- |
| **Off-Screen GPU Pause** | `IntersectionObserver` (`threshold: 0.01`, `rootMargin: '120px 0px'`) on `#stage` toggles `<Canvas frameloop={isStageVisible ? 'always' : 'demand'}>`, pausing WebGL, `<N8AO>`, `<Bloom>`, `useFrame`, 2D `OledTexture` redraws, and 20Hz HUD FFT state updates when scrolled to lower sections. | **0% GPU load** while viewing `#anatomy`, `#specs`, `#signal`, `#archive`, and `#datasheet`; instant resume on scroll-up; audio & Focus timer continue uninterrupted. |
| **Pixel Ratio & Scroll Containment** | `<Canvas dpr={[1, 1.5]}>` caps high-DPI shader fill; CSS `contain: layout style` isolates lower sections (`#manifesto`, `#specs`, `#signal`, `#archive`, `#datasheet`, `footer`, `#anatomy` cards), with sticky-safe `contain: style` on `#anatomy` and sticky `TopNavBar`. Reservation modal mounted outside contained `<section>`. | Locked **60–120 FPS** page scrolling without sticky breakage or modal clipping. |
| **Shadow Integrity** | `<ContactShadows>` (`far={0.62}`, `resolution={512}`) tracks a `650ms` debounced `shadowBakeKey` over `theme`, `activeModule`, `dustCoverInstalled`, `dustCoverOpen`, `exploded`, `sceneReady`, and `shadowSyncNonce`; hides during transitions and while `exploded === true`. Inactive docked modules strictly unmount. `castShadow={false}` enforced on `oled_cover_glass`, acrylic dust cover hood, `tube_glass_l/r`, and `tube_filament_l/r`. | Zero mid-slide ghost floor shadows and zero opaque rectangular shadows from glass/acrylic components. |
| **Asset & Memory Hygiene** | Combined Draco GLB payload `747.1 KB` (`< 1.5 MB`). All Three.js materials, `CanvasTexture` instances, Web Audio nodes, object URLs, and timers dispose cleanly on unmount/change. | `0` TypeScript errors, `0` Vite build errors, no WebGL/audio memory leaks. |
| **Accessibility & Responsiveness** | WCAG AA contrast across Light (`#121315` on `#ECECE9`) and Dark (`#F5F5F3` on `#121315`) modes, `>= 44×44px` touch targets, `#FF4D1A` focus rings, keyboard navigation (`Space`, `1-3`, `←/→`, `E`, `D`, `F`, `R`, `C`, `Esc`), and `375px` mobile zero-overflow framing. | Full desktop (`1440px+`) and mobile (`375px`) parity. |

---

## 6. Release Version History

| Version | Milestone | Key Shipped Deliverables |
| :--- | :--- | :--- |
| **v1.0** | Core Showcase & Audio Lab | Procedural beveled 3D turntable, 3 offline ambient tracks + local MP3 upload, mechanical foley, 3D OLED FFT, Lenis scroll, kinetic Swiss UI. |
| **v2.0** | Deep-Work Utility & Tactile DSP | 3-band analog EQ drawer, physical vinyl swap animation, synchronized 3D + HTML OLED Pomodoro Focus Timer, multi-file queue, `localStorage` persistence, Draco GLB adapter. |
| **v3.0** | Technical Architecture & Film | Manifesto marquee, sticky orthographic `#anatomy` blueprint, live 5-stage `#signal` DSP chain, tabbed `#datasheet` + Batch-01 modal, Remotion 4 product film workspace (`video/`). |
| **v3.5** | Blender 5.3.1 GLB & Exploded View | Production Draco `tp-v1.glb` built via Blender 5.3.1 MCP, 7-layer Interactive 3D Exploded View (`E`) with 12-coil stator & DSP PCB, integrated `ProductFilmModal`. |
| **v4.0** | Tactile Playability & Pressing Studio | Direct platter scrubbing & groove needle drop / tonearm drag seek, zero-dep ID3v2 cover-art center labels, `CLEAR` & `SPLATTER` pressings, `1080×1350` Pressing Card PNG exporter. |
| **v4.5** | Modular Hardware Configurator | Chassis colorways (`SILVER`/`OBSIDIAN`/`ORANGE`), hinged acrylic dust cover (`D`), Blender-authored Draco `tp-p1-tube.glb` & `tp-s1-monitor.glb` magnetic extensions with real Web Audio DSP and shared `CHASSIS_PBR_PRESETS`. |
| **v5.0** | **Photorealistic Studio Hardware & Perf** | Blender micro-geometry pass (`747.1 KB` total), flush `oled_cover_glass`, 2048px auto-inverting silkscreens, radial brushed anisotropy, negative-fill studio lighting, tuned `<N8AO>`, off-screen `IntersectionObserver` WebGL/OLED pause, CSS containment, and `650ms` debounced `<ContactShadows>` settle re-bake. |

---

## 7. Out-of-Scope (Deferred Beyond v5.0)
- Cloud user accounts, authentication, or remote playlist persistence.
- Commercial third-party music streaming API integration (Spotify / Apple Music).
- Real-time client-side WAV/MP3 stem bounce or vinyl-effect audio export.
- Multi-user synchronized listening rooms.
