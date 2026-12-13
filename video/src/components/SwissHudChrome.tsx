import React from 'react';
import { AbsoluteFill, interpolate, useCurrentFrame, useVideoConfig } from 'remotion';
import { COLORS, FONTS, SCENE_RANGES, TOTAL_FRAMES, formatTimecode } from '../theme';
import { Crosshair } from './Crosshair';

/**
 * Persistent Swiss-industrial 1px frame chrome rendered across Scenes 2–5 (frames 120–900).
 * Displays TP-V1 // PRODUCT BRIEF, active chapter badge, live SMPTE timecode, and bottom #FF4D1A progress bar.
 */
export const SwissHudChrome: React.FC = () => {
  const globalFrame = useCurrentFrame() + SCENE_RANGES.architecture.from;
  const { width, height, fps } = useVideoConfig();
  const isVertical = height > width;

  // Determine whether Scene 05 (dark obsidian OLED showcase) is active so chrome adapts polarity smoothly
  const isDarkScene = globalFrame >= SCENE_RANGES.oled.from;
  const borderColor = isDarkScene ? COLORS.darkBorder : COLORS.lightBorder;
  const textColor = isDarkScene ? COLORS.onObsidian : COLORS.obsidian;
  const mutedColor = isDarkScene ? '#9DA0A6' : COLORS.metadata;
  const barBg = isDarkScene ? 'rgba(18, 19, 21, 0.88)' : 'rgba(236, 236, 233, 0.88)';

  const pad = isVertical ? 36 : 44;
  const topBarH = isVertical ? 64 : 56;

  // Fade chrome cleanly in at Scene 02 start and out at Scene 05 end
  const opacity = interpolate(
    globalFrame,
    [120, 134, 886, 900],
    [0, 1, 1, 0],
    { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }
  );

  const chapterLabel =
    globalFrame < SCENE_RANGES.anatomy.from
      ? '02 / 06 // ARCHITECTURE'
      : globalFrame < SCENE_RANGES.signal.from
        ? '03 / 06 // ANATOMY'
        : globalFrame < SCENE_RANGES.oled.from
          ? '04 / 06 // DSP SIGNAL PATH'
          : '05 / 06 // DUAL-MODE OLED';

  const progressPct = Math.min(100, Math.max(0, (globalFrame / TOTAL_FRAMES) * 100));

  return (
    <AbsoluteFill style={{ pointerEvents: 'none', opacity }}>
      {/* Outer 1px Perimeter Frame */}
      <div
        style={{
          position: 'absolute',
          inset: pad,
          border: `1px solid ${borderColor}`,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
        }}
      >
        {/* 4-Corner Crosshairs */}
        <Crosshair style={{ left: -8, top: -8 }} color={COLORS.primary} />
        <Crosshair style={{ right: -8, top: -8 }} color={COLORS.primary} />
        <Crosshair style={{ left: -8, bottom: -8 }} color={COLORS.primary} />
        <Crosshair style={{ right: -8, bottom: -8 }} color={COLORS.primary} />

        {/* Top Telemetry Strip */}
        <div
          style={{
            height: topBarH,
            borderBottom: `1px solid ${borderColor}`,
            backgroundColor: barBg,
            padding: '0 24px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            fontFamily: FONTS.mono,
            fontSize: isVertical ? 15 : 14,
            fontWeight: 600,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: textColor,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 10, height: 10, backgroundColor: COLORS.primary }} />
            <span>TP-V1 // PRODUCT BRIEF</span>
          </div>

          {!isVertical && (
            <span style={{ color: mutedColor, fontSize: 13 }}>{chapterLabel}</span>
          )}

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              fontVariantNumeric: 'tabular-nums',
            }}
          >
            <span style={{ color: COLORS.primary }}>{formatTimecode(globalFrame, fps)}</span>
            <span style={{ color: mutedColor }}>LAB-09</span>
          </div>
        </div>

        {/* Bottom Progress Rail */}
        <div
          style={{
            backgroundColor: barBg,
            borderTop: `1px solid ${borderColor}`,
          }}
        >
          <div
            style={{
              padding: '10px 24px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              fontFamily: FONTS.mono,
              fontSize: 12,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color: mutedColor,
            }}
          >
            <span>{isVertical ? chapterLabel : 'ZURICH · 47.3769° N, 8.5417° E'}</span>
            <span style={{ fontVariantNumeric: 'tabular-nums', color: textColor }}>
              {String(Math.round(progressPct)).padStart(3, '0')}%
            </span>
          </div>
          <div style={{ width: '100%', height: 3, backgroundColor: borderColor }}>
            <div
              style={{
                width: `${progressPct}%`,
                height: '100%',
                backgroundColor: COLORS.primary,
              }}
            />
          </div>
        </div>
      </div>
    </AbsoluteFill>
  );
};
