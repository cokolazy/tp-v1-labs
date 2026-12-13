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

function fmtDb(v: number): string {
  const rounded = Math.round(v * 2) / 2;
  return `${rounded > 0 ? '+' : ''}${rounded.toFixed(1)} dB`;
}

/**
 * Scene 04 (Frames 540–750, local 0–210):
 * Animated 5-node DSP schematic (STYLUS -> RIAA WARMTH -> 3-BAND EQ -> MASTER GAIN -> OUTPUT)
 * with traveling #FF4D1A SVG signal pulses, animated LOW/MID/HIGH dB faders, and 33/45 RPM + CRACKLE badges.
 */
export const Scene04SignalPath: React.FC = () => {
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

  // Live animated EQ sweeps (-12..+12 dB)
  const lowDb = interpolate(frame, [20, 75, 140, 190], [0, 5.5, 3.5, 4.5], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const midDb = interpolate(frame, [30, 90, 150, 195], [0, -2.5, 1.5, -1.5], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });
  const highDb = interpolate(frame, [40, 100, 160, 195], [0, 3.5, 6.0, 4.0], {
    extrapolateLeft: 'clamp',
    extrapolateRight: 'clamp',
  });

  const gainPct = Math.round(
    interpolate(frame, [10, 80, 150, 200], [72, 84, 78, 86], {
      extrapolateLeft: 'clamp',
      extrapolateRight: 'clamp',
    })
  );

  // Mid-scene RPM toggle demonstration (33.3 -> 45.0 RPM at frame 105)
  const is45Rpm = frame >= 105;
  const pitchRatio = is45Rpm ? '1.35×' : '1.00×';

  const nodes = [
    {
      idx: '01',
      title: 'STYLUS',
      metric: is45Rpm ? '45.0 RPM' : '33.3 RPM',
      sub: `PITCH ${pitchRatio}`,
    },
    {
      idx: '02',
      title: 'RIAA WARMTH',
      metric: '+3.0 dB',
      sub: '150 HZ SHELF',
    },
    {
      idx: '03',
      title: '3-BAND EQ',
      metric: 'ACTIVE',
      sub: '120 / 1.2K / 6.5K',
    },
    {
      idx: '04',
      title: 'MASTER GAIN',
      metric: `${gainPct}%`,
      sub: '25MS SLEW VCA',
    },
    {
      idx: '05',
      title: 'OUTPUT',
      metric: '32-BIT / 96K',
      sub: '16-BAND FFT BUS',
    },
  ];

  // Dynamic EQ response curve SVG points reacting to animated low/mid/high dB
  const eqY = (db: number) => 60 - db * 3.2;
  const curvePath = `M 20 ${eqY(lowDb)} C 120 ${eqY(lowDb)}, 170 ${eqY(
    lowDb * 0.4 + midDb * 0.6
  )}, 260 ${eqY(midDb)} C 350 ${eqY(midDb)}, 400 ${eqY(highDb * 0.8)}, 500 ${eqY(
    highDb
  )} L 560 ${eqY(highDb * 0.9)}`;

  // Traveling signal pulse offset
  const dashOffset = -(frame * 4.5);
  const packetX1 = 100 + ((frame * 11) % 800);
  const packetX2 = 100 + (((frame * 11) + 400) % 800);

  const eqBands = [
    { label: 'LOW', freq: '120 HZ', val: lowDb },
    { label: 'MID', freq: '1.2 KHZ', val: midDb },
    { label: 'HIGH', freq: '6.5 KHZ', val: highDb },
  ];

  return (
    <AbsoluteFill
      style={{
        backgroundColor: COLORS.lightSurface,
        color: COLORS.obsidian,
        opacity: Math.min(fadeIn, fadeOut),
        paddingTop: isVertical ? 128 : 118,
        paddingBottom: isVertical ? 112 : 104,
        paddingLeft: isVertical ? 56 : 84,
        paddingRight: isVertical ? 56 : 84,
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        gap: isVertical ? 28 : 26,
      }}
    >
      {/* Header + Live Hardware Status Badges */}
      <div
        style={{
          display: 'flex',
          flexDirection: isVertical ? 'column' : 'row',
          alignItems: isVertical ? 'flex-start' : 'center',
          justifyContent: 'space-between',
          gap: 18,
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span
            style={{
              alignSelf: 'flex-start',
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.12em',
              backgroundColor: COLORS.obsidian,
              color: COLORS.primary,
              padding: '5px 12px',
            }}
          >
            [04 // NATIVE WEB AUDIO DSP]
          </span>
          <h2
            style={{
              margin: 0,
              fontFamily: FONTS.display,
              fontSize: isVertical ? 48 : 54,
              lineHeight: 1,
              fontWeight: 700,
              letterSpacing: '-0.03em',
            }}
          >
            ACOUSTIC SIGNAL PATH
          </h2>
        </div>

        {/* Live 33/45 RPM + CRACKLE Status Badges */}
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              border: `1px solid ${COLORS.lightBorder}`,
              backgroundColor: COLORS.lightCard,
              padding: '10px 16px',
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.1em',
            }}
          >
            <span style={{ color: COLORS.metadata }}>RPM</span>
            <span
              style={{
                backgroundColor: is45Rpm ? COLORS.primary : COLORS.obsidian,
                color: is45Rpm ? COLORS.obsidian : COLORS.primary,
                padding: '4px 10px',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {is45Rpm ? '45' : '33'}
            </span>
          </div>

          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 12,
              border: `1px solid ${COLORS.lightBorder}`,
              backgroundColor: COLORS.lightCard,
              padding: '10px 16px',
              fontFamily: FONTS.mono,
              fontSize: 14,
              fontWeight: 700,
              letterSpacing: '0.1em',
            }}
          >
            <span style={{ color: COLORS.metadata }}>CRACKLE</span>
            <span
              style={{
                backgroundColor: COLORS.obsidian,
                color: COLORS.primary,
                padding: '4px 10px',
              }}
            >
              ON
            </span>
          </div>
        </div>
      </div>

      {/* Animated SVG Signal Bus Trace */}
      <div
        style={{
          border: `1px solid ${COLORS.lightBorder}`,
          backgroundColor: COLORS.lightCard,
          padding: '10px 20px',
        }}
      >
        <svg viewBox="0 0 1000 36" style={{ width: '100%', height: 32 }} fill="none">
          <line x1="100" y1="18" x2="900" y2="18" stroke={COLORS.lightBorder} strokeWidth="2" />
          <line
            x1="100"
            y1="18"
            x2="900"
            y2="18"
            stroke={COLORS.primary}
            strokeWidth="2.5"
            strokeDasharray="14 10"
            strokeDashoffset={dashOffset}
          />
          {/* Traveling High-Energy Signal Packets */}
          <rect x={packetX1 - 12} y="13" width="24" height="10" fill={COLORS.primary} />
          <rect x={packetX2 - 12} y="13" width="24" height="10" fill={COLORS.primary} />
          {[100, 300, 500, 700, 900].map((cx) => (
            <rect
              key={cx}
              x={cx - 6}
              y="12"
              width="12"
              height="12"
              fill={COLORS.obsidian}
              stroke={COLORS.primary}
              strokeWidth="2"
            />
          ))}
        </svg>
      </div>

      {/* 5 Connected DSP Stage Blocks */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isVertical ? 'repeat(2, 1fr)' : 'repeat(5, 1fr)',
          border: `1px solid ${COLORS.lightBorder}`,
          backgroundColor: COLORS.lightCard,
        }}
      >
        {nodes.map((node, i) => {
          const s = spring({
            frame: frame - (8 + i * 6),
            fps,
            config: { damping: 18, stiffness: 170 },
          });
          const isLastOddVertical = isVertical && i === 4;
          return (
            <div
              key={node.idx}
              style={{
                gridColumn: isLastOddVertical ? '1 / -1' : 'auto',
                padding: isVertical ? '20px 22px' : '24px 22px',
                borderRight: !isVertical && i < 4 ? `1px solid ${COLORS.lightBorder}` : 'none',
                borderBottom: isVertical && i < 4 ? `1px solid ${COLORS.lightBorder}` : 'none',
                borderLeft: isVertical && i % 2 === 1 ? `1px solid ${COLORS.lightBorder}` : 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
                opacity: s,
                transform: `translateY(${(1 - s) * 16}px)`,
                position: 'relative',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  fontFamily: FONTS.mono,
                  fontSize: 12,
                  letterSpacing: '0.12em',
                  color: COLORS.metadata,
                }}
              >
                <span>
                  {node.idx} // {node.title}
                </span>
                <div style={{ width: 8, height: 8, backgroundColor: COLORS.primary }} />
              </div>

              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: isVertical ? 24 : 26,
                  fontWeight: 700,
                  fontVariantNumeric: 'tabular-nums',
                  color: node.idx === '03' ? COLORS.primary : COLORS.obsidian,
                }}
              >
                {node.metric}
              </span>

              <span
                style={{
                  fontFamily: FONTS.mono,
                  fontSize: 11,
                  letterSpacing: '0.1em',
                  color: COLORS.metadata,
                }}
              >
                {node.sub}
              </span>
            </div>
          );
        })}
      </div>

      {/* Bottom 3-Band Analog EQ Console + Real-Time Flexing Frequency Curve */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: isVertical ? '1fr' : '1.35fr 1fr',
          border: `1px solid ${COLORS.lightBorder}`,
          backgroundColor: COLORS.lightCard,
          position: 'relative',
        }}
      >
        <Crosshair color={COLORS.primary} style={{ left: -8, top: -8 }} />
        <Crosshair color={COLORS.primary} style={{ right: -8, bottom: -8 }} />

        {/* 3 Animated Hardware EQ Faders */}
        <div
          style={{
            padding: isVertical ? '26px 26px' : '26px 32px',
            borderRight: isVertical ? 'none' : `1px solid ${COLORS.lightBorder}`,
            borderBottom: isVertical ? `1px solid ${COLORS.lightBorder}` : 'none',
            display: 'flex',
            flexDirection: 'column',
            gap: 18,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: FONTS.mono,
              fontSize: 13,
              fontWeight: 700,
              letterSpacing: '0.12em',
            }}
          >
            <span>3-BAND BIQUAD EQUALIZER (-12 TO +12 dB)</span>
            <span style={{ color: COLORS.primary }}>LIVE RAMP</span>
          </div>

          {eqBands.map((band) => {
            const pct = ((band.val + 12) / 24) * 100;
            return (
              <div
                key={band.label}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 20,
                }}
              >
                <div style={{ width: 96, display: 'flex', flexDirection: 'column' }}>
                  <span style={{ fontFamily: FONTS.mono, fontSize: 14, fontWeight: 700 }}>
                    {band.label}
                  </span>
                  <span style={{ fontFamily: FONTS.mono, fontSize: 11, color: COLORS.metadata }}>
                    {band.freq}
                  </span>
                </div>

                {/* Swiss Hardware Linear Fader Track + Sharp #FF4D1A Thumb */}
                <div
                  style={{
                    flex: 1,
                    height: 30,
                    position: 'relative',
                    display: 'flex',
                    alignItems: 'center',
                  }}
                >
                  <div
                    style={{
                      width: '100%',
                      height: 4,
                      backgroundColor: COLORS.lightBorder,
                    }}
                  />
                  {/* Center 0 dB Tick */}
                  <div
                    style={{
                      position: 'absolute',
                      left: '50%',
                      width: 2,
                      height: 16,
                      backgroundColor: COLORS.metadata,
                    }}
                  />
                  {/* Orange Gain Fill from 0 dB */}
                  <div
                    style={{
                      position: 'absolute',
                      left: pct >= 50 ? '50%' : `${pct}%`,
                      width: `${Math.abs(pct - 50)}%`,
                      height: 4,
                      backgroundColor: COLORS.primary,
                    }}
                  />
                  {/* Hardware Rectangular Fader Thumb */}
                  <div
                    style={{
                      position: 'absolute',
                      left: `calc(${pct}% - 8px)`,
                      width: 16,
                      height: 28,
                      backgroundColor: COLORS.primary,
                      border: `1.5px solid ${COLORS.obsidian}`,
                    }}
                  />
                </div>

                <span
                  style={{
                    width: 84,
                    textAlign: 'right',
                    fontFamily: FONTS.mono,
                    fontSize: 15,
                    fontWeight: 700,
                    fontVariantNumeric: 'tabular-nums',
                    color: COLORS.primary,
                  }}
                >
                  {fmtDb(band.val)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Live Flexing Frequency Response Plot */}
        <div
          style={{
            backgroundColor: COLORS.obsidian,
            color: COLORS.onObsidian,
            padding: '22px 26px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            gap: 10,
          }}
        >
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontFamily: FONTS.mono,
              fontSize: 12,
              letterSpacing: '0.12em',
              color: COLORS.aluminum,
            }}
          >
            <span>RIAA + EQ TRANSFER CURVE</span>
            <span style={{ color: COLORS.primary }}>20 HZ — 20 KHZ</span>
          </div>

          <svg viewBox="0 0 580 120" style={{ width: '100%', height: isVertical ? 140 : 126 }} fill="none">
            <line x1="20" y1="60" x2="560" y2="60" stroke={COLORS.darkBorder} strokeDasharray="4 4" />
            <line x1="20" y1="24" x2="560" y2="24" stroke={COLORS.darkBorder} strokeOpacity={0.5} />
            <line x1="20" y1="96" x2="560" y2="96" stroke={COLORS.darkBorder} strokeOpacity={0.5} />
            <path d={curvePath} stroke={COLORS.primary} strokeWidth="3.5" />
            <circle cx="90" cy={eqY(lowDb)} r="5" fill={COLORS.primary} />
            <circle cx="260" cy={eqY(midDb)} r="5" fill={COLORS.primary} />
            <circle cx="480" cy={eqY(highDb)} r="5" fill={COLORS.primary} />
          </svg>
        </div>
      </div>
    </AbsoluteFill>
  );
};
