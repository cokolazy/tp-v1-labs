import React from 'react';
import {
  AbsoluteFill,
  Easing,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { CHAMFER_CLIP, COLORS, FONTS } from '../theme';
import { Crosshair } from '../components/Crosshair';
import { TPV1Stage3D } from '../components/TPV1Stage3D';

/**
 * Scene 06 (Frames 900–1050, local 0–150):
 * Dark-mode Swiss end-card (#121315) backed by a rim-lit angled 3D TP-V1 hero silhouette
 * with oversized TP-V1 display typography, spec strip, UNIT #0042, and tp-v1-labs.vercel.app.
 */
export const Scene06Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;

  const fadeIn = interpolate(frame, [0, 14], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const titleSpring = spring({
    frame: frame - 8,
    fps,
    config: { damping: 20, stiffness: 165 },
  });

  const ruleScale = interpolate(frame, [16, 42], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.cubic),
  });

  const ctaSpring = spring({
    frame: frame - 32,
    fps,
    config: { damping: 18, stiffness: 170 },
  });

  // Dramatic slow rim-lit hero camera sweep across the dark-mode 3D turntable
  const orbitT = interpolate(frame, [0, 150], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.out(Easing.quad),
  });
  const azimuthDeg = interpolate(orbitT, [0, 1], [52, 30]);
  const elevationDeg = interpolate(orbitT, [0, 1], [isVertical ? 22 : 16, isVertical ? 26 : 21]);
  const azRad = (azimuthDeg * Math.PI) / 180;
  const elRad = (elevationDeg * Math.PI) / 180;

  const radius = isVertical ? 12.6 : 7.55;
  const cameraFov = isVertical ? 44 : 33;
  const cameraTarget: [number, number, number] = isVertical ? [0.0, 0.55, 0.0] : [0.05, 0.42, 0.0];
  const cameraPos: [number, number, number] = [
    cameraTarget[0] + radius * Math.cos(elRad) * Math.sin(azRad),
    cameraTarget[1] + radius * Math.sin(elRad),
    cameraTarget[2] + radius * Math.cos(elRad) * Math.cos(azRad),
  ];

  const pad = isVertical ? 48 : 64;

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.darkSurface,
        color: COLORS.onObsidian,
        opacity: fadeIn,
      }}
    >
      {/* Full-Bleed Dark-Mode Rim-Lit 3D TP-V1 Hero Backdrop */}
      <AbsoluteFill>
        <TPV1Stage3D
          width={width}
          height={height}
          frame={frame + 900}
          darkMode={true}
          backgroundColor={COLORS.darkSurface}
          platterAngle={frame * 0.048}
          tonearmProgress={1}
          finish="CHARCOAL"
          rpm={33}
          crackleOn={true}
          volume={0.72}
          oledMode="FOCUS"
          focusCountdown="25:00"
          cameraPos={cameraPos}
          cameraTarget={cameraTarget}
          fov={cameraFov}
        />
        {/* Calibrated Obsidian Vignette for High-Contrast Editorial End-Card Typography */}
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse at 50% 48%, rgba(18, 19, 21, 0.72) 0%, rgba(18, 19, 21, 0.42) 55%, rgba(18, 19, 21, 0.78) 100%)',
            pointerEvents: 'none',
          }}
        />
      </AbsoluteFill>

      {/* Full-Frame 1px Dark Swiss Drafting Border */}
      <div
        style={{
          position: 'absolute',
          inset: pad,
          border: `1px solid ${COLORS.darkBorder}`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={titleSpring * 90}
          style={{ left: -11, top: -11 }}
        />
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={titleSpring * 90}
          style={{ right: -11, top: -11 }}
        />
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={titleSpring * 90}
          style={{ left: -11, bottom: -11 }}
        />
        <Crosshair
          size={21}
          color={COLORS.primary}
          rotationDeg={titleSpring * 90}
          style={{ right: -11, bottom: -11 }}
        />

        {/* Top End-Card Status Header */}
        <div
          style={{
            padding: '20px 32px',
            borderBottom: `1px solid ${COLORS.darkBorder}`,
            backgroundColor: 'rgba(18, 19, 21, 0.58)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONTS.mono,
            fontSize: 14,
            fontWeight: 600,
            letterSpacing: '0.14em',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 12, height: 12, backgroundColor: COLORS.primary }} />
            <span>TP-V1 // LABS</span>
          </div>
          <span style={{ color: COLORS.primary, fontVariantNumeric: 'tabular-nums' }}>
            BATCH-01 // UNIT #0042
          </span>
        </div>

        {/* Center Hero Wordmark + Spec Strip + Chamfered Live URL Plate */}
        <div
          style={{
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: isVertical ? '0 40px' : '0 80px',
            textAlign: 'center',
          }}
        >
          <div style={{ overflow: 'hidden' }}>
            <h1
              style={{
                margin: 0,
                fontFamily: FONTS.display,
                fontSize: isVertical ? 168 : 210,
                lineHeight: 0.9,
                fontWeight: 700,
                letterSpacing: '-0.05em',
                color: COLORS.onObsidian,
                textShadow: '0 10px 36px rgba(0, 0, 0, 0.55)',
                transform: `translateY(${(1 - titleSpring) * 110}%)`,
              }}
            >
              TP-V1
            </h1>
          </div>

          <div
            style={{
              width: isVertical ? 640 : 860,
              height: 4,
              backgroundColor: COLORS.primary,
              margin: '32px 0',
              transform: `scaleX(${ruleScale})`,
            }}
          />

          <p
            style={{
              margin: 0,
              fontFamily: FONTS.mono,
              fontSize: isVertical ? 22 : 24,
              fontWeight: 600,
              letterSpacing: '0.18em',
              color: COLORS.onObsidian,
              textShadow: '0 2px 12px rgba(0, 0, 0, 0.65)',
              opacity: ctaSpring,
              transform: `translateY(${(1 - ctaSpring) * 16}px)`,
            }}
          >
            WEB AUDIO DSP · 3D PBR · FOCUS OLED
          </p>

          {/* Serialized Badge + Chamfered Live URL Plate */}
          <div
            style={{
              marginTop: 48,
              display: 'flex',
              flexDirection: isVertical ? 'column' : 'row',
              alignItems: 'center',
              gap: 20,
              opacity: ctaSpring,
              transform: `translateY(${(1 - ctaSpring) * 20}px)`,
            }}
          >
            <div
              style={{
                padding: '18px 28px',
                border: `1px solid ${COLORS.darkBorder}`,
                backgroundColor: 'rgba(26, 28, 30, 0.92)',
                fontFamily: FONTS.mono,
                fontSize: 18,
                fontWeight: 700,
                letterSpacing: '0.14em',
                fontVariantNumeric: 'tabular-nums',
                color: COLORS.onObsidian,
              }}
            >
              UNIT <span style={{ color: COLORS.primary }}>#0042</span>
            </div>

            <div
              style={{
                padding: '18px 36px',
                backgroundColor: COLORS.primary,
                color: COLORS.obsidian,
                clipPath: CHAMFER_CLIP,
                fontFamily: FONTS.mono,
                fontSize: 20,
                fontWeight: 700,
                letterSpacing: '0.1em',
              }}
            >
              tp-v1-labs.vercel.app ↗
            </div>
          </div>
        </div>

        {/* Bottom Zurich Coordinates Strip */}
        <div
          style={{
            padding: '18px 32px',
            borderTop: `1px solid ${COLORS.darkBorder}`,
            backgroundColor: 'rgba(18, 19, 21, 0.58)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONTS.mono,
            fontSize: 13,
            letterSpacing: '0.12em',
            color: '#B5B8BE',
          }}
        >
          <span>PRECISION AUDIO HARDWARE // REV 2.4</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            47.3769° N, 8.5417° E // ZURICH
          </span>
        </div>
      </div>
    </AbsoluteFill>
  );
};
