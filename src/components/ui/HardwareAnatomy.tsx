import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { useTurntableStore, type CameraPreset } from '../../store/useTurntableStore';
import { scrollToSection } from '../../hooks/useLenisScroll';
import { ScrambleText } from './ScrambleText';

interface AnatomyModule {
  id: string;
  idx: string;
  title: string;
  subtitle: string;
  description: string;
  specs: { label: string; value: string }[];
  preset: CameraPreset;
  pin: { x: number; y: number };
  calloutLabel: string;
}

const ANATOMY_MODULES: AnatomyModule[] = [
  {
    id: 'platter',
    idx: '01',
    title: '01 // QUARTZ DIRECT-DRIVE PLATTER',
    subtitle: 'OPTICAL PHASE-LOCKED MOTOR ASSEMBLY',
    description:
      'A high-mass machined aluminum sub-platter driven by a coreless brushless stator maintains 0.03% WRMS speed stability. Interchangeable anisotropic micro-grooved pressings seat over a damped felt slipmat and precision stainless spindle.',
    specs: [
      { label: 'STARTING TORQUE', value: '4.5 KG·CM' },
      { label: 'CNC FLATNESS', value: '±0.02 MM' },
      { label: 'SPEED LOCK', value: '33.3 / 45.0 RPM' },
    ],
    preset: 'TOP',
    pin: { x: 162, y: 174 },
    calloutLabel: 'VIEW A // PLATTER AXIS',
  },
  {
    id: 'tonearm',
    idx: '02',
    title: '02 // STRAIGHT CARBON-ALU TONEARM',
    subtitle: '2-STAGE HYDRAULIC GIMBAL MECHANISM',
    description:
      'Machined straight tubular arm wand anchored to a low-friction dual-bearing gimbal turret. A calibrated counterweight barrel and 22° angled safety-orange headshell deliver clean groove tracking with damped lift, swing, and landing kinematics.',
    specs: [
      { label: 'TRACKING FORCE', value: '1.80 G' },
      { label: 'AZIMUTH LOCK', value: '±0.5°' },
      { label: 'CUEING LIFT', value: 'HYDRAULIC 2-STAGE' },
    ],
    preset: 'STYLUS',
    pin: { x: 274, y: 122 },
    calloutLabel: 'VIEW A // GIMBAL & STYLUS',
  },
  {
    id: 'oled-deck',
    idx: '03',
    title: '03 // DECOUPLED OLED CONTROL DECK',
    subtitle: 'AIR-GAPPED TACTILE DSP INTERFACE',
    description:
      'Isolated across a 6.5mm structural gap, Module B houses a recessed high-contrast OLED instrument display (live 16-band FFT + Pomodoro focus timer), crisp mechanical keycaps, chrome bat-handle toggles, and a conductive-plastic linear gain fader.',
    specs: [
      { label: 'INSTRUMENT DISPLAY', value: '128×64 OLED' },
      { label: 'SWITCH TRAVEL', value: '1.3 MM TACTILE' },
      { label: 'TELEMETRY RATE', value: '60 FPS LIVE' },
    ],
    preset: 'HERO',
    pin: { x: 392, y: 146 },
    calloutLabel: 'VIEW A // MODULE B DSP',
  },
  {
    id: 'chassis',
    idx: '04',
    title: '04 // SORBOTHANE ISOLATION CHASSIS',
    subtitle: '6061-T6 BILLET + ELASTOMER DAMPING',
    description:
      'Dual CNC-milled aerospace aluminum halves sit atop a safety-orange anodized sub-chassis reveal and four viscoelastic Sorbothane isolation feet, attenuating surface-borne sub-20Hz desk vibration before it couples into the cartridge.',
    specs: [
      { label: 'CHASSIS MASS', value: '4.20 KG' },
      { label: 'ALLOY GRADE', value: '6061-T6 ALU' },
      { label: 'ISOLATION CUTOFF', value: '< 20 HZ' },
    ],
    preset: 'HERO',
    pin: { x: 242, y: 378 },
    calloutLabel: 'VIEW B // ISOLATION BASE',
  },
];

export function HardwareAnatomy() {
  const setCameraPreset = useTurntableStore((s) => s.setCameraPreset);
  const setExploded = useTurntableStore((s) => s.setExploded);
  const [activeIdx, setActiveIdx] = useState(0);
  const cardRefs = useRef<(HTMLElement | null)[]>([]);
  const manualLockUntilRef = useRef(0);

  const activeModule = ANATOMY_MODULES[activeIdx];

  // Auto-select subsystem card as user scrolls through right column
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (performance.now() < manualLockUntilRef.current) return;
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible.length === 0) return;
        const idxAttr = visible[0].target.getAttribute('data-anatomy-idx');
        if (idxAttr !== null) {
          setActiveIdx(Number(idxAttr));
        }
      },
      {
        rootMargin: '-28% 0px -42% 0px',
        threshold: [0.2, 0.5, 0.75],
      }
    );

    cardRefs.current.forEach((node) => {
      if (node) observer.observe(node);
    });

    return () => observer.disconnect();
  }, []);

  const handleSelect = (idx: number) => {
    manualLockUntilRef.current = performance.now() + 700;
    setActiveIdx(idx);
  };

  const handleInspect3D = (preset: CameraPreset) => {
    setCameraPreset(preset);
    scrollToSection('#stage');
  };

  const handleExplodeIn3D = () => {
    setExploded(true);
    scrollToSection('#stage');
  };

  return (
    <section
      id="anatomy"
      aria-label="Interactive hardware anatomy"
      className="section-contain-style scroll-mt-[64px] border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"
    >
      {/* Section Header */}
      <div className="px-gutter-md sm:px-gutter-xl py-gutter-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="font-label text-label-sm uppercase bg-obsidian text-primary px-1.5 py-0.5">
            [02 // ANATOMY]
          </span>
          <h2 className="font-headline text-headline-md uppercase text-light-on-surface dark:text-dark-on-surface">
            HARDWARE BLUEPRINT
          </h2>
        </div>
        <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
          <ScrambleText
            text="ORTHOGRAPHIC SCHEMATIC // 04 SUBSYSTEMS"
            trigger="hover-view"
            durationMs={300}
          />
        </span>
      </div>

      {/* Sticky Split-Screen Grid (No overflow-hidden so lg:sticky works reliably) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 items-start divide-y lg:divide-y-0 lg:divide-x divide-light-border dark:divide-dark-border">
        {/* Left Sticky Blueprint Column */}
        <div className="lg:col-span-6 lg:sticky lg:top-[64px] bg-light-surface-card dark:bg-dark-surface-card p-gutter-md sm:p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm border-b border-light-border dark:border-dark-border pb-gutter-sm">
            <span className="font-label text-label-sm uppercase text-primary tabular-nums">
              <ScrambleText text={activeModule.calloutLabel} trigger="change" durationMs={220} />
            </span>
            <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
              SCALE 1:4 // REV 2.4
            </span>
          </div>

          {/* High-Precision Dual Orthographic Technical Schematic (Top + Elevation) */}
          <div className="relative border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface p-gutter-sm sm:p-gutter-md">
            <span
              className="crosshair-corner -left-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
              aria-hidden="true"
            />
            <span
              className="crosshair-corner -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
              aria-hidden="true"
            />
            <span
              className="crosshair-corner -left-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
              aria-hidden="true"
            />
            <span
              className="crosshair-corner -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
              aria-hidden="true"
            />

            <svg
              viewBox="0 0 480 436"
              className="w-full h-auto text-light-on-surface dark:text-dark-on-surface select-none"
              fill="none"
              role="img"
              aria-label="TP-V1 top and front orthographic schematic with interactive callout pins"
            >
              {/* Drafting Grid Hairlines */}
              <g stroke="currentColor" strokeOpacity={0.1} strokeWidth={1}>
                <line x1="24" y1="30" x2="456" y2="30" />
                <line x1="24" y1="174" x2="456" y2="174" strokeDasharray="4 4" />
                <line x1="24" y1="312" x2="456" y2="312" />
                <line x1="162" y1="20" x2="162" y2="418" strokeDasharray="4 4" />
                <line x1="336" y1="20" x2="336" y2="418" />
              </g>

              {/* VIEW A: TOP ORTHOGRAPHIC PLAN */}
              <text
                x="32"
                y="22"
                fill="currentColor"
                fillOpacity={0.55}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="1.2"
              >
                VIEW A // TOP PLAN — 460 × 320 MM
              </text>

              {/* Module A Chassis Outline */}
              <rect
                x="34"
                y="46"
                width="292"
                height="252"
                stroke="currentColor"
                strokeWidth={1.5}
              />
              {/* Dark Modular Seam Gap */}
              <rect
                x="326"
                y="52"
                width="10"
                height="240"
                fill="currentColor"
                fillOpacity={0.15}
                stroke="currentColor"
                strokeWidth={1}
              />
              {/* Module B Control Deck Outline */}
              <rect
                x="336"
                y="46"
                width="104"
                height="252"
                stroke="currentColor"
                strokeWidth={1.5}
              />
              {/* Safety-Orange Right Edge Trim */}
              <rect
                x="440"
                y="54"
                width="8"
                height="236"
                fill="#FF4D1A"
                fillOpacity={activeIdx === 3 ? 0.95 : 0.65}
              />

              {/* Platter & Concentric Grooves */}
              <circle
                cx="162"
                cy="174"
                r="102"
                stroke={activeIdx === 0 ? '#FF4D1A' : 'currentColor'}
                strokeWidth={activeIdx === 0 ? 1.8 : 1.2}
              />
              <circle cx="162" cy="174" r="88" stroke="currentColor" strokeOpacity={0.35} strokeDasharray="3 3" />
              <circle cx="162" cy="174" r="68" stroke="currentColor" strokeOpacity={0.25} />
              <circle cx="162" cy="174" r="36" stroke="currentColor" strokeWidth={1.1} />
              <circle cx="162" cy="174" r="13" stroke="#FF4D1A" strokeWidth={1.3} />
              <circle cx="162" cy="174" r="3" fill="#FF4D1A" />

              {/* Front-left Cue Cap */}
              <circle cx="62" cy="268" r="12" stroke="#FF4D1A" strokeWidth={1.2} />

              {/* Straight Tonearm & Gimbal Turret */}
              <circle
                cx="284"
                cy="98"
                r="22"
                stroke={activeIdx === 1 ? '#FF4D1A' : 'currentColor'}
                strokeWidth={activeIdx === 1 ? 1.8 : 1.2}
              />
              <rect x="278" y="64" width="12" height="16" stroke="currentColor" strokeWidth={1} />
              <line
                x1="284"
                y1="98"
                x2="250"
                y2="232"
                stroke={activeIdx === 1 ? '#FF4D1A' : 'currentColor'}
                strokeWidth={2.5}
              />
              <line x1="254" y1="222" x2="239" y2="248" stroke="#FF4D1A" strokeWidth={4} />

              {/* Module B: OLED + 4 Keycaps + Toggles + Fader */}
              <rect
                x="348"
                y="64"
                width="80"
                height="56"
                fill="currentColor"
                fillOpacity={0.08}
                stroke={activeIdx === 2 ? '#FF4D1A' : 'currentColor'}
                strokeWidth={activeIdx === 2 ? 1.8 : 1.2}
              />
              {/* Mini OLED Bars */}
              {[0, 1, 2, 3, 4, 5].map((b) => (
                <rect
                  key={`ob-${b}`}
                  x={356 + b * 11}
                  y={104 - (12 + ((b * 7) % 20))}
                  width="7"
                  height={12 + ((b * 7) % 20)}
                  fill="#FF4D1A"
                  fillOpacity={0.85}
                />
              ))}
              {/* 4 Function Keycaps */}
              {[0, 1, 2, 3].map((k) => (
                <rect
                  key={`fk-${k}`}
                  x={348 + k * 21}
                  y="138"
                  width="17"
                  height="26"
                  stroke="currentColor"
                  strokeWidth={1}
                />
              ))}
              {/* Toggles & Transport */}
              <circle cx="362" cy="196" r="6" stroke="currentColor" strokeWidth={1.1} />
              <circle cx="388" cy="196" r="6" stroke="currentColor" strokeWidth={1.1} />
              <rect x="348" y="232" width="24" height="24" stroke="currentColor" strokeWidth={1.1} />
              <rect x="376" y="232" width="24" height="24" stroke="currentColor" strokeWidth={1.1} />
              {/* Gain Fader Track */}
              <line x1="418" y1="184" x2="418" y2="262" stroke="currentColor" strokeWidth={2} />
              <rect x="409" y="206" width="18" height="12" fill="#FF4D1A" />

              {/* VIEW B: FRONT ELEVATION SECTION */}
              <text
                x="32"
                y="332"
                fill="currentColor"
                fillOpacity={0.55}
                fontSize="9"
                fontFamily="JetBrains Mono, monospace"
                letterSpacing="1.2"
              >
                VIEW B // FRONT ELEVATION — 42 MM PROFILE
              </text>

              {/* Platter & Tonearm Profile Silhouette */}
              <rect x="64" y="346" width="196" height="10" stroke="currentColor" strokeWidth={1.1} />
              <rect x="152" y="338" width="20" height="8" stroke="currentColor" strokeWidth={1} />
              <line x1="274" y1="342" x2="294" y2="342" stroke="#FF4D1A" strokeWidth={2} />

              {/* Two-Part Aluminum Slabs in Elevation */}
              <rect
                x="34"
                y="356"
                width="292"
                height="30"
                stroke={activeIdx === 3 ? '#FF4D1A' : 'currentColor'}
                strokeWidth={activeIdx === 3 ? 1.8 : 1.4}
              />
              <rect
                x="336"
                y="356"
                width="104"
                height="30"
                stroke={activeIdx === 3 ? '#FF4D1A' : 'currentColor'}
                strokeWidth={activeIdx === 3 ? 1.8 : 1.4}
              />
              {/* Orange Base & Right Edge Trim in Elevation */}
              <rect x="38" y="386" width="402" height="6" fill="#FF4D1A" />
              <rect x="440" y="360" width="8" height="24" fill="#FF4D1A" />

              {/* Sorbothane Isolation Feet */}
              <rect x="64" y="392" width="32" height="10" fill="currentColor" fillOpacity={0.75} />
              <rect x="382" y="392" width="32" height="10" fill="currentColor" fillOpacity={0.75} />
              {/* Reference Floor Datum Line */}
              <line x1="20" y1="402" x2="460" y2="402" stroke="currentColor" strokeOpacity={0.35} />

              {/* Spring-Animated Active Target Crosshair Reticle */}
              <motion.g
                initial={false}
                animate={{ x: activeModule.pin.x, y: activeModule.pin.y }}
                transition={{ type: 'spring', stiffness: 260, damping: 26 }}
                className="pointer-events-none"
              >
                <circle cx="0" cy="0" r="24" stroke="#FF4D1A" strokeWidth={1.2} strokeDasharray="4 3" />
                <line x1="-32" y1="0" x2="-16" y2="0" stroke="#FF4D1A" strokeWidth={1.2} />
                <line x1="16" y1="0" x2="32" y2="0" stroke="#FF4D1A" strokeWidth={1.2} />
                <line x1="0" y1="-32" x2="0" y2="-16" stroke="#FF4D1A" strokeWidth={1.2} />
                <line x1="0" y1="16" x2="0" y2="32" stroke="#FF4D1A" strokeWidth={1.2} />
              </motion.g>

              {/* Interactive Numbered Callout Pins (01 - 04) */}
              {ANATOMY_MODULES.map((mod, idx) => {
                const isActive = idx === activeIdx;
                return (
                  <g
                    key={mod.id}
                    transform={`translate(${mod.pin.x}, ${mod.pin.y})`}
                    onClick={() => handleSelect(idx)}
                    className="cursor-pointer"
                    role="button"
                    tabIndex={0}
                    aria-label={`Highlight ${mod.title}`}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleSelect(idx);
                      }
                    }}
                  >
                    <circle
                      cx="0"
                      cy="0"
                      r={isActive ? 13 : 11}
                      fill={isActive ? '#FF4D1A' : '#121315'}
                      stroke={isActive ? '#121315' : '#FF4D1A'}
                      strokeWidth={1.5}
                    />
                    <text
                      x="0"
                      y="3.5"
                      textAnchor="middle"
                      fill={isActive ? '#121315' : '#F5F5F3'}
                      fontSize="9"
                      fontWeight="700"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {mod.idx}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Active Subsystem Quick Selector Strip */}
          <div className="grid grid-cols-4 border border-light-border dark:border-dark-border divide-x divide-light-border dark:divide-dark-border">
            {ANATOMY_MODULES.map((mod, idx) => {
              const active = idx === activeIdx;
              return (
                <button
                  key={mod.id}
                  type="button"
                  onClick={() => handleSelect(idx)}
                  aria-pressed={active}
                  className={`min-h-[44px] font-label text-label-sm uppercase tabular-nums transition-colors duration-switch-snap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                    active
                      ? 'bg-obsidian text-primary'
                      : 'bg-light-surface dark:bg-dark-surface text-metadata dark:text-dark-on-surface-muted hover:bg-light-surface-muted dark:hover:bg-dark-surface-muted'
                  }`}
                >
                  PIN {mod.idx}
                </button>
              );
            })}
          </div>

          {/* Direct 3D Exploded View Launch CTA */}
          <button
            id="btn-anatomy-explode"
            type="button"
            onClick={handleExplodeIn3D}
            className="group chamfer-cta relative overflow-hidden w-full min-h-[48px] px-gutter-md bg-primary text-on-primary inline-flex items-center justify-between gap-gutter-sm uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-obsidian"
          >
            <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
            <span className="relative z-10 font-label text-label-sm tracking-[0.12em] text-on-primary/80 group-hover:text-secondary transition-colors">
              7-LAYER INTERNAL HARDWARE VIEW
            </span>
            <span className="roll-slot relative z-10 h-[18px] font-label text-label-md whitespace-nowrap">
              <span className="roll-primary">EXPLODE IN 3D ↗</span>
              <span className="roll-secondary text-primary" aria-hidden="true">
                EXPLODE IN 3D ↗
              </span>
            </span>
          </button>
        </div>

        {/* Right Scrolling Product Knowledge Cards Column */}
        <div className="section-contain lg:col-span-6 divide-y divide-light-border dark:divide-dark-border">
          {ANATOMY_MODULES.map((mod, idx) => {
            const isActive = idx === activeIdx;
            return (
              <article
                key={mod.id}
                ref={(el) => {
                  cardRefs.current[idx] = el;
                }}
                data-anatomy-idx={idx}
                onClick={() => handleSelect(idx)}
                className={`group relative p-gutter-lg sm:p-gutter-xl lg:py-10 cursor-pointer transition-colors duration-camera-orbit flex flex-col gap-gutter-md ${
                  isActive
                    ? 'bg-light-surface-card dark:bg-dark-surface-card'
                    : 'bg-light-surface dark:bg-dark-surface hover:bg-light-surface-card/70 dark:hover:bg-dark-surface-card/70'
                }`}
              >
                {/* Left Active Accent Hairline */}
                <span
                  className={`pointer-events-none absolute left-0 top-0 bottom-0 w-[3px] bg-primary transition-transform duration-camera-orbit origin-top ${
                    isActive ? 'scale-y-100' : 'scale-y-0 group-hover:scale-y-50'
                  }`}
                  aria-hidden="true"
                />

                <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm uppercase text-primary">
                    {mod.subtitle}
                  </span>
                  <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
                    CAM PRESET: {mod.preset}
                  </span>
                </header>

                <h3 className="font-display text-headline-md uppercase text-light-on-surface dark:text-dark-on-surface">
                  <ScrambleText text={mod.title} trigger="view" durationMs={260} />
                </h3>

                <p className="font-body text-body-md sm:text-body-lg text-light-on-surface-muted dark:text-dark-on-surface-muted">
                  {mod.description}
                </p>

                {/* Tolerance Spec Strip */}
                <div className="grid grid-cols-1 sm:grid-cols-3 border border-light-border dark:border-dark-border divide-y sm:divide-y-0 sm:divide-x divide-light-border dark:divide-dark-border bg-light-surface dark:bg-dark-surface">
                  {mod.specs.map((spec) => (
                    <div key={spec.label} className="p-gutter-sm sm:p-gutter-md flex flex-col gap-0.5">
                      <span className="font-label text-[10px] tracking-[0.12em] uppercase text-metadata dark:text-dark-on-surface-muted">
                        {spec.label}
                      </span>
                      <span className="font-label text-label-md uppercase tabular-nums text-light-on-surface dark:text-dark-on-surface">
                        {spec.value}
                      </span>
                    </div>
                  ))}
                </div>

                <div className="pt-gutter-xs flex items-center justify-between gap-gutter-sm">
                  <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
                    {isActive ? 'LOCKED ON SCHEMATIC' : 'CLICK TO FOCUS PIN'}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleInspect3D(mod.preset);
                    }}
                    className="group/btn relative overflow-hidden min-h-[44px] px-gutter-md bg-obsidian text-on-obsidian border border-obsidian font-label text-label-sm uppercase inline-flex items-center justify-center focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span
                      className="pointer-events-none absolute inset-0 bg-primary translate-y-full transition-transform duration-[220ms] ease-camera-orbit group-hover/btn:translate-y-0"
                      aria-hidden="true"
                    />
                    <span className="relative z-10 transition-colors duration-[220ms] group-hover/btn:text-on-primary">
                      INSPECT IN 3D ↗
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
