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

/**
 * Scene 05 (Frames 750–900, local 0–150):
 * High-contrast #121315 OLED showcase morphing smoothly from a 16-bar animated audio
 * spectrum analyzer (ANALOG HORIZON) into FOCUS // 25:00 Pomodoro countdown mode.
 */
export const Scene05OledDualMode: React.FC = () => {
  const frame = useCurrentFrame();
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;

  const fadeIn = interpolate(frame, [0, 12], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const fadeOut = interpolate(frame, [138, 150], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Morph transition centered around frame 72 -> 86
  const isFocusPhase = frame >= 76;
  const morphWipe = interpolate(frame, [68, 84], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
    easing: Easing.inOut(Easing.cubic),
  });

  const audioViewOpacity = interpolate(frame, [66, 76], [1, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const focusViewOpacity = interpolate(frame, [76, 88], [0, 1], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  // Scanline sweep passing across OLED bezel during morph
  const scanlineOpacity = interpolate(frame, [66, 76, 86], [0, 0.9, 0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const scanlineX = morphWipe * 100;

  const cardScale = spring({
    frame,
    fps,
    config: { damping: 20, stiffness: 150 },
  });

  // Deterministic advancing timers
  const audioSec = 84 + Math.floor(frame / 30);
  const audioTimer = `01:${String(audioSec - 60).padStart(2, '0')} / 04:12`;

  const focusElapsed = Math.max(0, Math.floor((frame - 78) / 24));
  const focusRemSec = 1500 - focusElapsed;
  const fm = Math.floor(focusRemSec / 60);
  const fs = focusRemSec % 60;
  const focusCountdown = `${String(fm).padStart(2, '0')}:${String(fs).padStart(2, '0')}`;
  const focusBarPct = interpolate(frame, [76, 146], [4, 38], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.darkSurface,
        color: COLORS.onObsidian,
        opacity: Math.min(fadeIn, fadeOut),
        paddingTop: isVertical ? 140 : 120,
        paddingBottom: isVertical ? 120 : 108,
        paddingLeft: isVertical ? 56 : 96,
        paddingRight: isVertical ? 56 : 96,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: isVertical ? 36 : 32,
      }}
    >
      {/* Top Editorial Label */}
      <div style={{ textAlign: 'center', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span
          style={{
            alignSelf: 'center',
            fontFamily: FONTS.mono,
            fontSize: 14,
            fontWeight: 700,
            letterSpacing: '0.14em',
            color: COLORS.primary,
            border: `1px solid ${COLORS.darkBorder}`,
            padding: '6px 14px',
          }}
        >
          [05 // DUAL-MODE OLED INSTRUMENTATION]
        </span>
        <h2
          style={{
            margin: 0,
            fontFamily: FONTS.display,
            fontSize: isVertical ? 52 : 58,
            lineHeight: 1.02,
            fontWeight: 700,
            letterSpacing: '-0.03em',
          }}
        >
          {isFocusPhase ? 'DEEP-WORK FOCUS OLED' : 'LIVE 16-BAND FFT TELEMETRY'}
        </h2>
      </div>

      {/* Physical Recessed Matte Obsidian OLED Showcase Frame */}
      <div
        style={{
          width: isVertical ? '100%' : 1120,
          backgroundColor: '#0A0B0D',
          border: `2px solid ${COLORS.darkBorder}`,
          padding: isVertical ? 36 : 44,
          position: 'relative',
          transform: `scale(${0.94 + cardScale * 0.06})`,
          boxShadow: '0 0 80px rgba(255, 77, 26, 0.14)',
        }}
      >
        <Crosshair size={21} color={COLORS.primary} style={{ left: -11, top: -11 }} />
        <Crosshair size={21} color={COLORS.primary} style={{ right: -11, top: -11 }} />
        <Crosshair size={21} color={COLORS.primary} style={{ left: -11, bottom: -11 }} />
        <Crosshair size={21} color={COLORS.primary} style={{ right: -11, bottom: -11 }} />

        {/* Orange Mode-Morph Scanline Sweep */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            bottom: 0,
            left: `${scanlineX}%`,
            width: 4,
            backgroundColor: COLORS.primary,
            boxShadow: '0 0 24px #FF4D1A',
            opacity: scanlineOpacity,
            pointerEvents: 'none',
            zIndex: 20,
          }}
        />

        {/* OLED Inner Header Bar + AUDIO / FOCUS Mode Toggle */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            borderBottom: `1px solid ${COLORS.darkBorder}`,
            paddingBottom: 20,
            marginBottom: 28,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 14, height: 14, backgroundColor: COLORS.primary }} />
            <span
              style={{
                fontFamily: FONTS.mono,
                fontSize: isVertical ? 20 : 22,
                fontWeight: 700,
                letterSpacing: '0.12em',
                color: COLORS.primary,
              }}
            >
              {isFocusPhase ? 'FOCUS // 01' : 'DSP ACTIVE // PLAYING'}
            </span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              border: `1px solid ${COLORS.darkBorder}`,
            }}
          >
            <span
              style={{
                padding: '8px 18px',
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: '0.12em',
                backgroundColor: !isFocusPhase ? COLORS.primary : COLORS.darkCard,
                color: !isFocusPhase ? COLORS.obsidian : COLORS.aluminum,
              }}
            >
              AUDIO
            </span>
            <span
              style={{
                padding: '8px 18px',
                fontFamily: FONTS.mono,
                fontSize: 15,
                fontWeight: 700,
                letterSpacing: '0.12em',
                borderLeft: `1px solid ${COLORS.darkBorder}`,
                backgroundColor: isFocusPhase ? COLORS.primary : COLORS.darkCard,
                color: isFocusPhase ? COLORS.obsidian : COLORS.aluminum,
              }}
            >
              FOCUS
            </span>
          </div>
        </div>

        {/* Dynamic Morphed Content Viewport */}
        <div style={{ position: 'relative', height: isVertical ? 380 : 320 }}>
          {/* LAYER A: 16-Bar Animated Audio Spectrum Analyzer */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: audioViewOpacity,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                height: isVertical ? 230 : 196,
                backgroundColor: COLORS.darkCard,
                border: `1px solid ${COLORS.darkBorder}`,
                padding: '16px 20px',
                display: 'flex',
                alignItems: 'flex-end',
                gap: isVertical ? 8 : 12,
              }}
            >
              {Array.from({ length: 16 }, (_, idx) => {
                const wave =
                  0.22 +
                  0.38 * Math.abs(Math.sin(frame * 0.16 + idx * 0.55)) +
                  0.36 * Math.abs(Math.cos(frame * 0.11 - idx * 0.35));
                const barPct = Math.min(96, Math.max(14, Math.round(wave * 100)));
                return (
                  <div
                    key={`bar-${idx}`}
                    style={{
                      flex: 1,
                      height: `${barPct}%`,
                      backgroundColor: COLORS.primary,
                      position: 'relative',
                    }}
                  >
                    <div
                      style={{
                        position: 'absolute',
                        top: -6,
                        left: 0,
                        right: 0,
                        height: 3,
                        backgroundColor: '#FFE0D4',
                      }}
                    />
                  </div>
                );
              })}
            </div>

            <div
              style={{
                display: 'flex',
                alignItems: 'flex-end',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <div
                  style={{
                    fontFamily: FONTS.display,
                    fontSize: isVertical ? 40 : 44,
                    fontWeight: 700,
                    letterSpacing: '-0.02em',
                  }}
                >
                  ANALOG HORIZON
                </div>
                <div
                  style={{
                    fontFamily: FONTS.mono,
                    fontSize: 16,
                    letterSpacing: '0.12em',
                    color: COLORS.aluminum,
                    marginTop: 4,
                  }}
                >
                  92 BPM // 33.3 RPM // CH-01 · GAIN 78%
                </div>
              </div>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 22,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: COLORS.primary,
                }}
              >
                {audioTimer}
              </span>
            </div>
          </div>

          {/* LAYER B: FOCUS // 25:00 Pomodoro Countdown View */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              opacity: focusViewOpacity,
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'space-between',
            }}
          >
            <div
              style={{
                flex: 1,
                backgroundColor: COLORS.darkCard,
                border: `1px solid ${COLORS.primary}`,
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 14,
              }}
            >
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: isVertical ? 118 : 136,
                  lineHeight: 0.95,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  letterSpacing: '-0.03em',
                  color: COLORS.onObsidian,
                }}
              >
                {focusCountdown}
              </span>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 15,
                  fontWeight: 600,
                  letterSpacing: '0.14em',
                  color: COLORS.primary,
                }}
              >
                25:00 FOCUS · 05:00 BREAK · AUTO-STOP DECK ON
              </span>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 22 }}>
              <div
                style={{
                  width: '100%',
                  height: 10,
                  backgroundColor: COLORS.darkCard,
                  border: `1px solid ${COLORS.darkBorder}`,
                }}
              >
                <div
                  style={{
                    width: `${focusBarPct}%`,
                    height: '100%',
                    backgroundColor: COLORS.primary,
                  }}
                />
              </div>
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontFamily: FONTS.mono,
                  fontSize: 14,
                  letterSpacing: '0.12em',
                  color: COLORS.aluminum,
                }}
              >
                <span>SYNCHRONIZED 3D + HUD POMODORO</span>
                <span style={{ color: COLORS.primary }}>SHORTCUT: [F]</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
