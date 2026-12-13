import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONTS } from '../theme';
import { Crosshair } from '../components/Crosshair';
import { TPV1Stage3D, type DiscFinish3D } from '../components/TPV1Stage3D';

interface CalloutItem {
  idx: string;
  title: string;
  subtitle: string;
  copy: string;
  specs: [string, string][];
  finish: DiscFinish3D;
  camPos: [number, number, number];
  camTarget: [number, number, number];
  camLabel: string;
  driftDir: [number, number, number];
}

const CALLOUTS: CalloutItem[] = [
  {
    idx: '01',
    title: 'QUARTZ DIRECT-DRIVE',
    subtitle: 'OPTICAL PHASE-LOCKED PLATTER',
    copy: 'Coreless brushless stator delivers 4.5 kg·cm starting torque with 0.03% WRMS rotational lock across interchangeable micro-grooved pressings.',
    specs: [
      ['TORQUE', '4.5 KG·CM'],
      ['STABILITY', '0.03% WRMS'],
      ['SPEEDS', '33.3 / 45 RPM'],
    ],
    finish: 'SILVER',
    camPos: [-0.35, 6.2, 2.35],
    camTarget: [-0.72, 0.44, 0.05],
    camLabel: 'TOP // PLATTER',
    driftDir: [0.35, -0.15, 0.25],
  },
  {
    idx: '02',
    title: 'CARBON-ALU TONEARM',
    subtitle: '2-STAGE HYDRAULIC GIMBAL',
    copy: 'Straight machined tubular wand with calibrated counterweight and 22° angled safety-orange cartridge tracks grooves cleanly with zero chatter.',
    specs: [
      ['TRACKING', '1.80 GRAMS'],
      ['AZIMUTH', '±0.5° LOCK'],
      ['CUEING', '2-STAGE LIFT'],
    ],
    finish: 'ORANGE',
    camPos: [2.65, 1.62, 2.55],
    camTarget: [0.05, 0.54, 0.26],
    camLabel: 'MACRO // STYLUS',
    driftDir: [-0.28, 0.12, 0.22],
  },
  {
    idx: '03',
    title: 'DECOUPLED OLED DECK',
    subtitle: 'AIR-GAPPED CONTROL MODULE',
    copy: 'Recessed 128×64 high-contrast OLED instrument paired with tactile recessed keycaps, metallic bat toggles, and a conductive-plastic linear gain fader.',
    specs: [
      ['DISPLAY', '128×64 OLED'],
      ['TRAVEL', '1.3MM SWITCH'],
      ['REFRESH', '60 FPS FFT'],
    ],
    finish: 'CHARCOAL',
    camPos: [3.65, 2.58, 2.7],
    camTarget: [1.5, 0.5, -0.04],
    camLabel: 'CLOSE // MODULE B',
    driftDir: [-0.25, -0.12, 0.3],
  },
  {
    idx: '04',
    title: 'SORBOTHANE ISOLATION',
    subtitle: 'CNC 6061-T6 BILLET CHASSIS',
    copy: '4.20 kg solid anodized aluminum halves ride on four viscoelastic Sorbothane feet, suppressing sub-20 Hz surface resonance at the source.',
    specs: [
      ['TOTAL MASS', '4.20 KG'],
      ['TOLERANCE', '±0.02 MM CNC'],
      ['ISOLATION', 'SUB-20 HZ'],
    ],
    finish: 'SILVER',
    camPos: [5.5, 1.42, 4.85],
    camTarget: [0.04, 0.28, 0.0],
    camLabel: 'HERO // ISOLATION',
    driftDir: [-0.55, 0.18, 0.3],
  },
];

const FINISHES: { name: DiscFinish3D; swatch: string }[] = [
  { name: 'SILVER', swatch: '#D2D5D9' },
  { name: 'ORANGE', swatch: '#FF4D1A' },
  { name: 'CHARCOAL', swatch: '#17191D' },
];

function lerpVec3(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ];
}

/**
 * Scene 03 (Frames 330–540, local 0–210):
 * Live deterministic 3D TP-V1 smoothly orbiting across all 4 hardware subsystems
 * while cycling SILVER -> ORANGE -> CHARCOAL -> SILVER finishes with physical disc swaps.
 */
export const Scene03Anatomy: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;

  const fadeIn = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [198, 210], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // 4 equal 52-frame chapters inside 210 frames
  const stepDur = 52;
  const activeStep = Math.min(3, Math.floor(frame / stepDur));
  const localStepFrame = frame - activeStep * stepDur;
  const prevStep = Math.max(0, activeStep - 1);

  const stepSpring = spring({
    frame: localStepFrame,
    fps,
    config: { damping: 20, stiffness: 145 },
  });

  const activeCallout = CALLOUTS[activeStep];
  const prevCallout = activeStep === 0 ? CALLOUTS[0] : CALLOUTS[prevStep];

  // Smooth spring camera interpolation + gentle chapter orbital drift
  const chapterDrift = interpolate(localStepFrame, [0, stepDur], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const basePos = lerpVec3(prevCallout.camPos, activeCallout.camPos, stepSpring);
  const baseTarget = lerpVec3(prevCallout.camTarget, activeCallout.camTarget, stepSpring);

  // Pull camera back slightly on vertical 9:16 card so hardware stays framed cleanly
  const distScale = isVertical ? 1.08 : 1.0;
  const cameraPos: [number, number, number] = [
    baseTarget[0] + (basePos[0] - baseTarget[0] + activeCallout.driftDir[0] * chapterDrift) * distScale,
    baseTarget[1] + (basePos[1] - baseTarget[1] + activeCallout.driftDir[1] * chapterDrift) * distScale,
    baseTarget[2] + (basePos[2] - baseTarget[2] + activeCallout.driftDir[2] * chapterDrift) * distScale,
  ];
  const cameraTarget: [number, number, number] = baseTarget;

  // Compute live spherical azimuth / elevation angles for HUD telemetry
  const dx = cameraPos[0] - cameraTarget[0];
  const dy = cameraPos[1] - cameraTarget[1];
  const dz = cameraPos[2] - cameraTarget[2];
  const horizDist = Math.hypot(dx, dz) || 0.001;
  const azDeg = Math.round((((Math.atan2(dx, dz) * 180) / Math.PI) + 360) % 360);
  const elDeg = Math.round((Math.atan2(dy, horizDist) * 180) / Math.PI);

  // Physical vinyl drop-in swap animation at the start of steps 1, 2, and 3
  const swapLift =
    activeStep > 0
      ? interpolate(localStepFrame, [0, 14], [0.55, 0], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.out(Easing.cubic),
        })
      : 0;

  // Keep tonearm safely parked while disc seats, then cue cleanly onto groove
  const tonearmProgress =
    activeStep > 0
      ? interpolate(localStepFrame, [10, 26], [0, 1], {
          extrapolateLeft: 'clamp',
          extrapolateRight: 'clamp',
          easing: Easing.inOut(Easing.cubic),
        })
      : 1;

  const platterAngle = frame * 0.058;

  // Exact integer canvas dimensions matching the 3D panel container
  const stageWidth = isVertical ? width - 112 - 2 : 916;
  const stageHeight = isVertical ? 820 : 708;

  // Reticle bracket subtle lock pulse on chapter entry
  const reticleScale = 1 + (1 - stepSpring) * 0.14;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.lightSurface,
        color: COLORS.obsidian,
        opacity: Math.min(fadeIn, fadeOut),
        paddingTop: isVertical ? 128 : 120,
        paddingBottom: isVertical ? 112 : 108,
        paddingLeft: isVertical ? 56 : 84,
        paddingRight: isVertical ? 56 : 84,
        display: 'flex',
        flexDirection: isVertical ? 'column' : 'row',
        gap: isVertical ? 28 : 48,
        alignItems: 'center',
      }}
    >
      {/* Left / Top Live 3D Hardware Inspection Viewport + Swiss HUD Reticle */}
      <div
        style={{
          width: isVertical ? '100%' : stageWidth + 2,
          flexShrink: 0,
          backgroundColor: COLORS.lightCard,
          border: `1px solid ${COLORS.lightBorder}`,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <Crosshair color={COLORS.primary} style={{ left: -8, top: -8, zIndex: 10 }} />
        <Crosshair color={COLORS.primary} style={{ right: -8, bottom: -8, zIndex: 10 }} />

        {/* Viewport Top Telemetry Header */}
        <div
          style={{
            height: 44,
            padding: '0 20px',
            borderBottom: `1px solid ${COLORS.lightBorder}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONTS.mono,
            fontSize: 13,
            fontWeight: 600,
            letterSpacing: '0.12em',
            color: COLORS.metadata,
          }}
        >
          <span>LIVE 3D STAGE // PIN {activeCallout.idx}</span>
          <span style={{ color: COLORS.primary }}>FINISH: {activeCallout.finish}</span>
        </div>

        {/* Deterministic 3D Turntable Canvas */}
        <div
          style={{
            width: stageWidth,
            height: stageHeight,
            position: 'relative',
            overflow: 'hidden',
            backgroundColor: COLORS.lightSurface,
          }}
        >
          <TPV1Stage3D
            width={stageWidth}
            height={stageHeight}
            frame={frame + 330}
            darkMode={false}
            backgroundColor={COLORS.lightSurface}
            platterAngle={platterAngle}
            tonearmProgress={tonearmProgress}
            finish={activeCallout.finish}
            swapLift={swapLift}
            rpm={activeStep === 1 ? 45 : 33}
            crackleOn={true}
            volume={0.78}
            oledMode="AUDIO"
            cameraPos={cameraPos}
            cameraTarget={cameraTarget}
            fov={34}
          />

          {/* Swiss Technical HUD Overlay (Crosshair Reticle + Live Camera Readout) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              pointerEvents: 'none',
            }}
          >
            {/* Subtle Center Optical Framing Brackets */}
            <div
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                width: 180,
                height: 180,
                transform: `translate(-50%, -50%) scale(${reticleScale})`,
                opacity: 0.85,
              }}
            >
              {/* Top-left bracket */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  top: 0,
                  width: 22,
                  height: 22,
                  borderTop: `2px solid ${COLORS.primary}`,
                  borderLeft: `2px solid ${COLORS.primary}`,
                }}
              />
              {/* Top-right bracket */}
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  top: 0,
                  width: 22,
                  height: 22,
                  borderTop: `2px solid ${COLORS.primary}`,
                  borderRight: `2px solid ${COLORS.primary}`,
                }}
              />
              {/* Bottom-left bracket */}
              <div
                style={{
                  position: 'absolute',
                  left: 0,
                  bottom: 0,
                  width: 22,
                  height: 22,
                  borderBottom: `2px solid ${COLORS.primary}`,
                  borderLeft: `2px solid ${COLORS.primary}`,
                }}
              />
              {/* Bottom-right bracket */}
              <div
                style={{
                  position: 'absolute',
                  right: 0,
                  bottom: 0,
                  width: 22,
                  height: 22,
                  borderBottom: `2px solid ${COLORS.primary}`,
                  borderRight: `2px solid ${COLORS.primary}`,
                }}
              />
              {/* Center target badge */}
              <div
                style={{
                  position: 'absolute',
                  right: -8,
                  top: -28,
                  backgroundColor: COLORS.primary,
                  color: COLORS.obsidian,
                  fontFamily: FONTS.mono,
                  fontSize: 11,
                  fontWeight: 700,
                  padding: '3px 8px',
                  letterSpacing: '0.1em',
                }}
              >
                PIN {activeCallout.idx}
              </div>
            </div>

            {/* Bottom-Left Live Camera Coordinates */}
            <div
              style={{
                position: 'absolute',
                left: 16,
                bottom: 16,
                padding: '7px 12px',
                backgroundColor: 'rgba(18, 19, 21, 0.88)',
                color: COLORS.onObsidian,
                fontFamily: FONTS.mono,
                fontSize: 12,
                fontWeight: 600,
                letterSpacing: '0.12em',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              CAM {String(azDeg).padStart(3, '0')}° / {String(elDeg).padStart(2, '0')}°
            </div>

            {/* Bottom-Right Active Camera Preset Badge */}
            <div
              style={{
                position: 'absolute',
                right: 16,
                bottom: 16,
                padding: '7px 12px',
                backgroundColor: 'rgba(245, 245, 243, 0.92)',
                border: `1px solid ${COLORS.lightBorder}`,
                color: COLORS.obsidian,
                fontFamily: FONTS.mono,
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: '0.12em',
              }}
            >
              {activeCallout.camLabel}
            </div>
          </div>
        </div>
      </div>

      {/* Right / Bottom Active Subsystem Spec Card + Finish Chips */}
      <div
        style={{
          flex: 1,
          width: isVertical ? '100%' : 'auto',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: isVertical ? 'center' : 'space-between',
          gap: isVertical ? 28 : 28,
        }}
      >
        {/* 4-Step Index Pill Bar */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(4, 1fr)',
            border: `1px solid ${COLORS.lightBorder}`,
          }}
        >
          {CALLOUTS.map((item, idx) => {
            const isAct = idx === activeStep;
            return (
              <div
                key={item.idx}
                style={{
                  padding: '12px 10px',
                  borderRight: idx < 3 ? `1px solid ${COLORS.lightBorder}` : 'none',
                  backgroundColor: isAct ? COLORS.obsidian : COLORS.lightCard,
                  color: isAct ? COLORS.primary : COLORS.metadata,
                  fontFamily: FONTS.mono,
                  fontSize: 13,
                  fontWeight: 700,
                  textAlign: 'center',
                  letterSpacing: '0.1em',
                }}
              >
                {item.idx} // {item.title.split(' ')[0]}
              </div>
            );
          })}
        </div>

        {/* Active Callout Knowledge Card */}
        <div
          style={{
            backgroundColor: COLORS.lightCard,
            border: `1px solid ${COLORS.lightBorder}`,
            borderLeft: `4px solid ${COLORS.primary}`,
            padding: isVertical ? 32 : 36,
            display: 'flex',
            flexDirection: 'column',
            gap: 20,
            transform: `translateY(${(1 - stepSpring) * 14}px)`,
            opacity: interpolate(localStepFrame, [0, 8], [0.4, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            }),
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.12em',
              color: COLORS.primary,
            }}
          >
            {activeCallout.idx} // {activeCallout.subtitle}
          </span>

          <h2
            style={{
              margin: 0,
              fontFamily: FONTS.display,
              fontSize: isVertical ? 46 : 50,
              lineHeight: 1.02,
              fontWeight: 700,
              letterSpacing: '-0.03em',
            }}
          >
            {activeCallout.title}
          </h2>

          <p
            style={{
              margin: 0,
              fontFamily: FONTS.body,
              fontSize: isVertical ? 22 : 20,
              lineHeight: 1.5,
              color: '#454745',
            }}
          >
            {activeCallout.copy}
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              border: `1px solid ${COLORS.lightBorder}`,
              backgroundColor: COLORS.lightSurface,
            }}
          >
            {activeCallout.specs.map(([k, v], i) => (
              <div
                key={k}
                style={{
                  padding: '14px 16px',
                  borderRight: i < 2 ? `1px solid ${COLORS.lightBorder}` : 'none',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4,
                }}
              >
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 11,
                    letterSpacing: '0.12em',
                    color: COLORS.metadata,
                  }}
                >
                  {k}
                </span>
                <span
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {v}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Platter Finish Selector Chips (SILVER / ORANGE / CHARCOAL) */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            border: `1px solid ${COLORS.lightBorder}`,
            backgroundColor: COLORS.lightCard,
            padding: '14px 20px',
          }}
        >
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: '0.12em',
              color: COLORS.metadata,
            }}
          >
            PHYSICAL VINYL SWAP
          </span>
          <div style={{ display: 'flex', gap: 10 }}>
            {FINISHES.map((f) => {
              const isSelected = f.name === activeCallout.finish;
              return (
                <div
                  key={f.name}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 8,
                    padding: '8px 14px',
                    border: `1px solid ${isSelected ? COLORS.obsidian : COLORS.lightBorder}`,
                    backgroundColor: isSelected ? COLORS.obsidian : COLORS.lightSurface,
                    color: isSelected ? COLORS.onObsidian : COLORS.obsidian,
                    fontFamily: FONTS.mono,
                    fontSize: 13,
                    fontWeight: 700,
                    letterSpacing: '0.1em',
                  }}
                >
                  <div
                    style={{
                      width: 12,
                      height: 12,
                      backgroundColor: f.swatch,
                      border: `1px solid ${COLORS.metadata}`,
                    }}
                  />
                  <span>{f.name}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
