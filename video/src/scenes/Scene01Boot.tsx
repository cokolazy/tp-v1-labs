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
import { TPV1Stage3D } from '../components/TPV1Stage3D';

/**
 * Scene 01 (Frames 0–120):
 * Phase A (0–68): 1px hairline grid draw-in + 000% -> 100% monospace boot telemetry card.
 * Phase B (52–120): Real 3D TP-V1 Turntable emerging with slow Hero camera orbit and
 * deterministic tonearm cue drop beneath the kinetic "TP-V1 // LABS" title reveal.
 */
export const Scene01Boot: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;

  // 1. Hairline grid draw-in (frames 0 -> 26)
  const gridDraw = interpolate(frame, [0, 26], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const crosshairSpring = spring({
    frame: frame - 8,
    fps,
    config: { damping: 18, stiffness: 220 },
  });

  // 2. Monospace boot percentage 000% -> 100% (frames 8 -> 56)
  const bootProgress = interpolate(frame, [8, 56], [0, 100], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  const pctStr = String(Math.round(bootProgress)).padStart(3, '0');

  const bootStatus =
    bootProgress < 35
      ? 'MOUNTING 6061-T6 BILLET CHASSIS'
      : bootProgress < 75
        ? 'CALIBRATING QUARTZ DIRECT-DRIVE'
        : bootProgress < 100
          ? 'SYNCING 32-BIT WEB AUDIO DSP'
          : 'OPTICAL PHASE LOCK COMPLETE';

  // Boot card transitions out cleanly (frames 56 -> 66)
  const bootOpacity = interpolate(frame, [56, 66], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const bootTranslateY = interpolate(frame, [56, 66], [0, -28], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // 3. 3D Stage emergence & deterministic Hero camera orbit (frames 52 -> 120)
  const stageOpacity = interpolate(frame, [54, 68], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const orbitT = interpolate(frame, [54, 120], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });
  const azimuthDeg = interpolate(orbitT, [0, 1], [48, 26]);
  const elevationDeg = interpolate(orbitT, [0, 1], [27, 20]);
  const azRad = (azimuthDeg * Math.PI) / 180;
  const elRad = (elevationDeg * Math.PI) / 180;

  // Vertical 9:16 pulls back with wider FOV so full 4.6-unit chassis clears frame edges
  const radius = isVertical ? 13.4 : 8.35;
  const cameraFov = isVertical ? 45 : 32;
  const cameraTarget: [number, number, number] = isVertical ? [0, 1.35, 0] : [0, 0.78, 0];
  const cameraPos: [number, number, number] = [
    cameraTarget[0] + radius * Math.cos(elRad) * Math.sin(azRad),
    cameraTarget[1] + radius * Math.sin(elRad),
    cameraTarget[2] + radius * Math.cos(elRad) * Math.cos(azRad),
  ];

  // Tonearm cues smoothly from U-cradle onto the spinning vinyl groove
  const tonearmProgress = interpolate(frame, [62, 108], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });
  const platterAngle = Math.max(0, frame - 52) * 0.056;

  // Soften inner drafting lines once 3D hardware emerges
  const innerGridOpacity = interpolate(frame, [54, 68], [0.65, 0.22], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // 4. Kinetic title reveal (frames 62 -> 112)
  const titleSpring = spring({
    frame: frame - 62,
    fps,
    config: { damping: 20, stiffness: 180 },
  });
  const subSpring = spring({
    frame: frame - 72,
    fps,
    config: { damping: 22, stiffness: 160 },
  });
  const accentRuleScale = interpolate(frame, [68, 90], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  // Clean handoff fade (frames 112 -> 120)
  const exitOpacity = interpolate(frame, [112, 120], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const pad = isVertical ? 48 : 64;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.lightSurface,
        color: COLORS.obsidian,
        opacity: exitOpacity,
      }}
    >
      {/* Full-Bleed Real 3D TP-V1 Hardware Reveal (Frames 52 -> 120) */}
      {frame >= 52 && (
        <AbsoluteFill style={{ opacity: stageOpacity }}>
          <TPV1Stage3D
            width={width}
            height={height}
            frame={frame}
            darkMode={false}
            backgroundColor={COLORS.lightSurface}
            platterAngle={platterAngle}
            tonearmProgress={tonearmProgress}
            finish="SILVER"
            rpm={33}
            crackleOn={true}
            volume={0.8}
            oledMode="AUDIO"
            cameraPos={cameraPos}
            cameraTarget={cameraTarget}
            fov={cameraFov}
          />
          {/* Subtle top studio wash to guarantee crisp headline legibility */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              background: isVertical
                ? 'linear-gradient(180deg, rgba(236,236,233,0.92) 0%, rgba(236,236,233,0.55) 28%, rgba(236,236,233,0) 48%)'
                : 'linear-gradient(180deg, rgba(236,236,233,0.9) 0%, rgba(236,236,233,0.45) 30%, rgba(236,236,233,0) 52%)',
              pointerEvents: 'none',
            }}
          />
        </AbsoluteFill>
      )}

      {/* Animated 1px Architectural Drafting Grid */}
      <div
        style={{
          position: 'absolute',
          inset: pad,
          border: `1px solid ${COLORS.lightBorder}`,
          opacity: gridDraw,
          pointerEvents: 'none',
        }}
      >
        {[0.25, 0.5, 0.75].map((ratio, idx) => (
          <div
            key={`v-${idx}`}
            style={{
              position: 'absolute',
              left: `${ratio * 100}%`,
              top: 0,
              width: 1,
              height: '100%',
              backgroundColor: COLORS.lightBorder,
              transform: `scaleY(${gridDraw})`,
              transformOrigin: 'top',
              opacity: innerGridOpacity,
            }}
          />
        ))}
        {[0.25, 0.5, 0.75].map((ratio, idx) => (
          <div
            key={`h-${idx}`}
            style={{
              position: 'absolute',
              top: `${ratio * 100}%`,
              left: 0,
              height: 1,
              width: '100%',
              backgroundColor: COLORS.lightBorder,
              transform: `scaleX(${gridDraw})`,
              transformOrigin: 'left',
              opacity: innerGridOpacity,
            }}
          />
        ))}

        {/* #FF4D1A Corner Crosshairs */}
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={crosshairSpring * 90}
          style={{ left: -11, top: -11, opacity: crosshairSpring }}
        />
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={crosshairSpring * 90}
          style={{ right: -11, top: -11, opacity: crosshairSpring }}
        />
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={crosshairSpring * 90}
          style={{ left: -11, bottom: -11, opacity: crosshairSpring }}
        />
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={crosshairSpring * 90}
          style={{ right: -11, bottom: -11, opacity: crosshairSpring }}
        />
      </div>

      {/* Phase A: Technical Boot Telemetry Module (Frames 0 -> 68) */}
      {frame < 68 && (
        <AbsoluteFill
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            opacity: bootOpacity,
            transform: `translateY(${bootTranslateY}px)`,
          }}
        >
          <div
            style={{
              width: isVertical ? 820 : 760,
              backgroundColor: COLORS.lightCard,
              border: `1px solid ${COLORS.lightBorder}`,
              padding: isVertical ? 48 : 44,
              position: 'relative',
              display: 'flex',
              flexDirection: 'column',
              gap: 28,
            }}
          >
            <Crosshair color={COLORS.primary} style={{ left: -8, top: -8 }} />
            <Crosshair color={COLORS.primary} style={{ right: -8, top: -8 }} />
            <Crosshair color={COLORS.primary} style={{ left: -8, bottom: -8 }} />
            <Crosshair color={COLORS.primary} style={{ right: -8, bottom: -8 }} />

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderBottom: `1px solid ${COLORS.lightBorder}`,
                paddingBottom: 16,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 12, height: 12, backgroundColor: COLORS.primary }} />
                <span
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: 22,
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                  }}
                >
                  TP-V1 // LABS
                </span>
              </div>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 14,
                  fontWeight: 600,
                  letterSpacing: '0.12em',
                  backgroundColor: COLORS.obsidian,
                  color: COLORS.primary,
                  padding: '6px 12px',
                }}
              >
                [SYS // BOOT]
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'baseline',
                  justifyContent: 'space-between',
                  fontFamily: FONTS.mono,
                }}
              >
                <span
                  style={{
                    fontSize: isVertical ? 18 : 17,
                    fontWeight: 600,
                    letterSpacing: '0.1em',
                  }}
                >
                  INITIALIZING TP-V1 ACOUSTIC LAB...
                </span>
                <span
                  style={{
                    fontSize: 34,
                    fontWeight: 700,
                    color: COLORS.primary,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {pctStr}%
                </span>
              </div>

              <div
                style={{
                  width: '100%',
                  height: 4,
                  backgroundColor: COLORS.lightBorder,
                }}
              >
                <div
                  style={{
                    width: `${bootProgress}%`,
                    height: '100%',
                    backgroundColor: COLORS.primary,
                  }}
                />
              </div>
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                fontFamily: FONTS.mono,
                fontSize: 13,
                letterSpacing: '0.12em',
                color: COLORS.metadata,
                borderTop: `1px solid ${COLORS.lightBorder}`,
                paddingTop: 14,
              }}
            >
              <span>{bootStatus}</span>
              <span>LAB-09 // REV 2.4</span>
            </div>
          </div>
        </AbsoluteFill>
      )}

      {/* Phase B: Kinetic Title Reveal Framed Above Live 3D Hardware (Frames 60 -> 120) */}
      {frame >= 60 && (
        <AbsoluteFill
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'space-between',
            paddingTop: isVertical ? 156 : 104,
            paddingBottom: isVertical ? 110 : 94,
            paddingLeft: pad + 32,
            paddingRight: pad + 32,
            textAlign: 'center',
            pointerEvents: 'none',
          }}
        >
          {/* Upper Kinetic Title Lockup */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 16,
                marginBottom: isVertical ? 24 : 16,
                opacity: titleSpring,
                transform: `translateY(${(1 - titleSpring) * 16}px)`,
              }}
            >
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: isVertical ? 17 : 15,
                  fontWeight: 700,
                  letterSpacing: '0.14em',
                  backgroundColor: COLORS.obsidian,
                  color: COLORS.primary,
                  padding: '6px 14px',
                }}
              >
                [SYS // 01]
              </span>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: isVertical ? 17 : 15,
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  color: COLORS.metadata,
                }}
              >
                ZURICH ACOUSTIC LAB-09 · V2.0
              </span>
            </div>

            <div style={{ overflow: 'hidden', padding: '2px 0' }}>
              <h1
                style={{
                  margin: 0,
                  fontFamily: FONTS.display,
                  fontSize: isVertical ? 96 : 112,
                  lineHeight: 0.94,
                  fontWeight: 700,
                  letterSpacing: '-0.04em',
                  color: COLORS.obsidian,
                  transform: `translateY(${(1 - titleSpring) * 115}%)`,
                }}
              >
                TP-V1 <span style={{ color: COLORS.primary }}>//</span> LABS
              </h1>
            </div>

            <div
              style={{
                width: isVertical ? 600 : 720,
                height: 3,
                backgroundColor: COLORS.primary,
                margin: isVertical ? '22px 0' : '16px 0',
                transform: `scaleX(${accentRuleScale})`,
              }}
            />

            <div style={{ overflow: 'hidden' }}>
              <p
                style={{
                  margin: 0,
                  fontFamily: FONTS.mono,
                  fontSize: isVertical ? 25 : 24,
                  fontWeight: 600,
                  letterSpacing: '0.18em',
                  color: COLORS.obsidian,
                  transform: `translateY(${(1 - subSpring) * 110}%)`,
                }}
              >
                MODULAR VINYL TURNTABLE
              </p>
            </div>
          </div>

          {/* Bottom Stage Live 3D Camera & Stylus Telemetry Strip */}
          <div
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: FONTS.mono,
              fontSize: 13,
              fontWeight: 600,
              letterSpacing: '0.14em',
              fontVariantNumeric: 'tabular-nums',
              opacity: subSpring,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 10,
                padding: '8px 14px',
                backgroundColor: COLORS.lightCard,
                border: `1px solid ${COLORS.lightBorder}`,
              }}
            >
              <div style={{ width: 8, height: 8, backgroundColor: COLORS.primary }} />
              <span>
                {tonearmProgress > 0.92
                  ? '33.3 RPM // STYLUS LOCKED'
                  : '33.3 RPM // CUEING TONEARM'}
              </span>
            </div>

            <div
              style={{
                padding: '8px 14px',
                backgroundColor: COLORS.obsidian,
                color: COLORS.onObsidian,
              }}
            >
              CAM {String(Math.round(azimuthDeg)).padStart(2, '0')}° /{' '}
              {String(Math.round(elevationDeg)).padStart(2, '0')}°
            </div>
          </div>
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};
