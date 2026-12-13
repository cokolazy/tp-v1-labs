import React from 'react';
import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from 'remotion';
import { COLORS, FONTS } from '../theme';
import { Crosshair } from '../components/Crosshair';

const MANIFESTO_WORDS = [
  'DECOUPLED',
  'ACOUSTIC',
  'ISOLATION',
  'ACROSS',
  'A',
  'MILLED',
  '6.5MM',
  'SEAM.',
  'KINETIC',
  'DIRECT-DRIVE',
  'PLAYBACK',
  'NEVER',
  'REACHES',
  'THE',
  'CONTROL',
  'CONSOLE.',
];

const ACCENT_SET = new Set(['6.5MM', 'SEAM.', 'DIRECT-DRIVE', 'CONSOLE.']);

const SPEC_PILLS = [
  { label: 'BILLET TOLERANCE', value: '±0.02MM CNC 6061-T6' },
  { label: 'QUARTZ STABILITY', value: '0.03% WRMS' },
  { label: 'MODULAR GAP', value: '6.50MM AIR SEAM' },
];

/**
 * Scene 02 (Frames 120–330, local 0–210):
 * Kinetic manifesto typography paired with an animated top-down orthographic SVG blueprint
 * splitting into Module A (Platter Deck) + Module B (Control Console).
 */
export const Scene02Architecture: React.FC = () => {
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

  // Blueprint split spring (frames 46 -> 115)
  const splitSpring = spring({
    frame: frame - 46,
    fps,
    config: { damping: 18, stiffness: 120 },
  });
  const splitPx = splitSpring * 34;

  // Continuous slow platter groove rotation
  const platterRot = frame * 1.4;

  const badgeSpring = spring({
    frame: frame - 88,
    fps,
    config: { damping: 20, stiffness: 160 },
  });

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.lightSurface,
        color: COLORS.obsidian,
        opacity: Math.min(fadeIn, fadeOut),
        paddingTop: isVertical ? 128 : 120,
        paddingBottom: isVertical ? 112 : 108,
        paddingLeft: isVertical ? 60 : 88,
        paddingRight: isVertical ? 60 : 88,
        display: 'flex',
        flexDirection: isVertical ? 'column' : 'row',
        gap: isVertical ? 40 : 56,
        alignItems: 'center',
        justifyContent: 'space-between',
      }}
    >
      {/* Left / Top Editorial Manifesto Column */}
      <div
        style={{
          flex: isVertical ? 'none' : 1.05,
          width: isVertical ? '100%' : 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: isVertical ? 24 : 30,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 15,
              fontWeight: 700,
              letterSpacing: '0.12em',
              backgroundColor: COLORS.obsidian,
              color: COLORS.primary,
              padding: '6px 12px',
            }}
          >
            [01 // ARCHITECTURE]
          </span>
          <span
            style={{
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 600,
              letterSpacing: '0.12em',
              color: COLORS.metadata,
            }}
          >
            TWO-PART MODULAR CHASSIS
          </span>
        </div>

        {/* Kinetic Word-by-Word Reveal Manifesto */}
        <p
          style={{
            margin: 0,
            fontFamily: FONTS.display,
            fontSize: isVertical ? 46 : 54,
            lineHeight: 1.08,
            fontWeight: 700,
            letterSpacing: '-0.03em',
          }}
        >
          {MANIFESTO_WORDS.map((word, idx) => {
            const wordStart = 8 + idx * 4.5;
            const wordOpacity = interpolate(frame, [wordStart, wordStart + 14], [0.16, 1], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            const wordY = interpolate(frame, [wordStart, wordStart + 14], [10, 0], {
              extrapolateLeft: 'clamp',
              extrapolateRight: 'clamp',
            });
            return (
              <span
                key={`${word}-${idx}`}
                style={{
                  display: 'inline-block',
                  marginRight: '0.26em',
                  opacity: wordOpacity,
                  transform: `translateY(${wordY}px)`,
                  color: ACCENT_SET.has(word) ? COLORS.primary : COLORS.obsidian,
                }}
              >
                {word}
              </span>
            );
          })}
        </p>

        {/* Precision Spec Strip */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            border: `1px solid ${COLORS.lightBorder}`,
            backgroundColor: COLORS.lightCard,
            opacity: badgeSpring,
            transform: `translateY(${(1 - badgeSpring) * 18}px)`,
          }}
        >
          {SPEC_PILLS.map((pill, i) => (
            <div
              key={pill.label}
              style={{
                padding: isVertical ? '18px 16px' : '18px 20px',
                borderRight: i < 2 ? `1px solid ${COLORS.lightBorder}` : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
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
                {pill.label}
              </span>
              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: isVertical ? 16 : 17,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: i === 1 ? COLORS.primary : COLORS.obsidian,
                }}
              >
                {pill.value}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Right / Bottom Animated Orthographic Blueprint Splitting into Two Modules */}
      <div
        style={{
          flex: isVertical ? 1 : 0.95,
          width: isVertical ? '100%' : 'auto',
          backgroundColor: COLORS.lightCard,
          border: `1px solid ${COLORS.lightBorder}`,
          padding: isVertical ? 32 : 36,
          position: 'relative',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          gap: 18,
        }}
      >
        <Crosshair color={COLORS.metadata} style={{ left: -8, top: -8 }} />
        <Crosshair color={COLORS.metadata} style={{ right: -8, top: -8 }} />
        <Crosshair color={COLORS.metadata} style={{ left: -8, bottom: -8 }} />
        <Crosshair color={COLORS.metadata} style={{ right: -8, bottom: -8 }} />

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontFamily: FONTS.mono,
            fontSize: 13,
            letterSpacing: '0.12em',
            color: COLORS.metadata,
          }}
        >
          <span>ORTHOGRAPHIC SPLIT // TOP PLAN</span>
          <span style={{ color: COLORS.primary, fontVariantNumeric: 'tabular-nums' }}>
            SEAM: {(splitSpring * 6.5).toFixed(2)} MM
          </span>
        </div>

        <svg viewBox="0 0 600 400" style={{ width: '100%', height: 'auto' }} fill="none">
          {/* Background Datum Hairlines */}
          <line x1="20" y1="200" x2="580" y2="200" stroke={COLORS.lightBorder} strokeDasharray="4 4" />
          <line x1="398" y1="24" x2="398" y2="376" stroke={COLORS.primary} strokeOpacity={0.35} />

          {/* Dowel Coupling Pins Revealed Inside Split */}
          <g opacity={splitSpring}>
            <rect x="372" y="106" width="54" height="8" fill={COLORS.metadata} />
            <rect x="372" y="286" width="54" height="8" fill={COLORS.metadata} />
            <text
              x="399"
              y="204"
              textAnchor="middle"
              fill={COLORS.primary}
              fontSize="11"
              fontWeight="700"
              fontFamily={FONTS.mono}
            >
              6.5MM
            </text>
          </g>

          {/* MODULE A: PLATTER & TONEARM DECK (slides left) */}
          <g transform={`translate(${-splitPx}, 0)`}>
            <rect
              x="56"
              y="48"
              width="332"
              height="304"
              fill="#E5E6E4"
              stroke={COLORS.obsidian}
              strokeWidth="2"
            />
            <rect x="60" y="352" width="324" height="8" fill={COLORS.primary} />

            {/* Rotating Concentric Vinyl Platter */}
            <g transform={`rotate(${platterRot} 202 200)`}>
              <circle cx="202" cy="200" r="122" fill={COLORS.obsidian} />
              <circle cx="202" cy="200" r="112" fill={COLORS.lightCard} />
              <circle cx="202" cy="200" r="96" stroke={COLORS.aluminum} strokeWidth="1.2" strokeDasharray="6 4" />
              <circle cx="202" cy="200" r="76" stroke={COLORS.aluminum} strokeWidth="1" />
              <circle cx="202" cy="200" r="54" stroke={COLORS.aluminum} strokeWidth="1" strokeDasharray="4 4" />
              <circle cx="202" cy="200" r="40" fill={COLORS.obsidian} />
              <circle cx="202" cy="200" r="28" stroke={COLORS.primary} strokeWidth="2.5" />
              <circle cx="202" cy="200" r="6" fill={COLORS.primary} />
            </g>

            {/* Front-Left Cue Cap */}
            <circle cx="88" cy="316" r="15" fill={COLORS.primary} />

            {/* Machined Straight Tonearm */}
            <circle cx="344" cy="108" r="24" fill={COLORS.obsidian} />
            <line x1="344" y1="108" x2="302" y2="274" stroke={COLORS.obsidian} strokeWidth="6" />
            <line x1="307" y1="262" x2="288" y2="296" stroke={COLORS.primary} strokeWidth="10" />

            <text
              x="72"
              y="34"
              fill={COLORS.obsidian}
              fontSize="12"
              fontWeight="700"
              fontFamily={FONTS.mono}
            >
              MODULE A // PLATTER DECK
            </text>
          </g>

          {/* MODULE B: CONTROL CONSOLE (slides right) */}
          <g transform={`translate(${splitPx}, 0)`}>
            <rect
              x="404"
              y="48"
              width="124"
              height="304"
              fill="#E5E6E4"
              stroke={COLORS.obsidian}
              strokeWidth="2"
            />
            {/* Signature #FF4D1A Right & Bottom Edge Trim */}
            <rect x="528" y="56" width="12" height="288" fill={COLORS.primary} />
            <rect x="408" y="352" width="118" height="8" fill={COLORS.primary} />

            {/* Mini OLED Screen */}
            <rect x="420" y="70" width="92" height="68" fill={COLORS.obsidian} />
            {[0, 1, 2, 3, 4, 5, 6].map((b) => {
              const barH = 14 + Math.abs(Math.sin(frame * 0.14 + b * 0.9)) * 32;
              return (
                <rect
                  key={`b-${b}`}
                  x={429 + b * 11}
                  y={128 - barH}
                  width="7"
                  height={barH}
                  fill={COLORS.primary}
                />
              );
            })}

            {/* 4 Recessed Function Keycaps */}
            {[0, 1, 2, 3].map((k) => (
              <rect
                key={`k-${k}`}
                x={420 + k * 24}
                y={160}
                width="20"
                height="34"
                fill={k === 0 ? COLORS.obsidian : COLORS.lightCard}
                stroke={COLORS.obsidian}
                strokeWidth="1.5"
              />
            ))}
            <circle cx="430" cy="177" r="4" fill={COLORS.primary} />

            {/* Bat Toggles + Transport + Orange Gain Fader */}
            <circle cx="436" cy="226" r="8" fill={COLORS.obsidian} />
            <circle cx="468" cy="226" r="8" fill={COLORS.obsidian} />
            <rect x="420" y="264" width="28" height="32" fill={COLORS.obsidian} />
            <rect x="454" y="264" width="28" height="32" fill={COLORS.lightCard} stroke={COLORS.obsidian} strokeWidth="1.5" />
            <rect x="498" y="216" width="8" height="84" fill={COLORS.obsidian} />
            <rect x="490" y="242" width="24" height="16" fill={COLORS.primary} />

            <text
              x="404"
              y="34"
              fill={COLORS.primary}
              fontSize="12"
              fontWeight="700"
              fontFamily={FONTS.mono}
            >
              MODULE B // DSP
            </text>
          </g>
        </svg>
      </div>
    </AbsoluteFill>
  );
};
