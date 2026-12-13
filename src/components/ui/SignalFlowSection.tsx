import { useTurntableStore } from '../../store/useTurntableStore';
import { ScrambleText } from './ScrambleText';

function fmtSignedDb(v: number): string {
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`;
}

export function SignalFlowSection() {
  const isPlaying = useTurntableStore((s) => s.isPlaying);
  const deckPhase = useTurntableStore((s) => s.deckPhase);
  const rpm = useTurntableStore((s) => s.rpm);
  const crackleOn = useTurntableStore((s) => s.crackleOn);
  const eq = useTurntableStore((s) => s.eq);
  const volume = useTurntableStore((s) => s.volume);
  const tracks = useTurntableStore((s) => s.tracks);
  const activeTrackIdx = useTurntableStore((s) => s.activeTrackIdx);

  const activeTrack = tracks[activeTrackIdx] ?? tracks[0];
  const isSignalLive = isPlaying || deckPhase === 'PLAYING' || deckPhase === 'CUEING';
  const eqSculpted = eq.low !== 0 || eq.mid !== 0 || eq.high !== 0;
  const gainPct = Math.round(volume * 100);

  const stages = [
    {
      idx: '01',
      name: 'STYLUS PICKUP',
      primary: `${rpm === 33 ? '33.3' : '45.0'} RPM`,
      secondary: `CRACKLE ${crackleOn ? 'ON' : 'OFF'}`,
      detail: activeTrack.title,
      highlight: isSignalLive,
    },
    {
      idx: '02',
      name: 'RIAA WARMTH',
      primary: '+3.0 dB',
      secondary: '150 HZ SHELF',
      detail: 'LPF 13.8 KHZ ROLLOFF',
      highlight: isSignalLive,
    },
    {
      idx: '03',
      name: '3-BAND ANALOG EQ',
      primary: `${fmtSignedDb(eq.low)} / ${fmtSignedDb(eq.mid)} / ${fmtSignedDb(eq.high)}`,
      secondary: eqSculpted ? 'CUSTOM CURVE (dB)' : 'UNITY FLAT (dB)',
      detail: '120HZ · 1.2KHZ · 6.5KHZ',
      highlight: eqSculpted || isSignalLive,
    },
    {
      idx: '04',
      name: 'MASTER GAIN',
      primary: `${gainPct}%`,
      secondary: 'RAMPED VCA STAGE',
      detail: 'ZERO-POP 25MS SLEW',
      highlight: isSignalLive,
    },
    {
      idx: '05',
      name: 'DSP OUTPUT',
      primary: isSignalLive ? 'LIVE BUS' : 'STANDBY',
      secondary: '32-BIT / 96K FLOAT',
      detail: '16-BAND LOG FFT TAP',
      highlight: isSignalLive,
    },
  ];

  return (
    <section
      id="signal"
      aria-label="Live acoustic signal path"
      className="section-contain scroll-mt-[64px] border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"
    >
      {/* Header */}
      <div className="px-gutter-md sm:px-gutter-xl py-gutter-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-gutter-sm">
        <div className="flex items-center gap-gutter-sm">
          <span className="font-label text-label-sm uppercase bg-obsidian text-primary px-1.5 py-0.5">
            [04 // SIGNAL PATH]
          </span>
          <h2 className="font-headline text-headline-md uppercase text-light-on-surface dark:text-dark-on-surface">
            LIVE ACOUSTIC DSP CHAIN
          </h2>
        </div>

        <div className="inline-flex items-center gap-gutter-sm">
          <span
            className={`w-2 h-2 inline-block ${
              isSignalLive ? 'bg-primary status-pulse' : 'bg-metadata'
            }`}
            aria-hidden="true"
          />
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
            <ScrambleText
              text={isSignalLive ? 'SIGNAL ACTIVE // STREAMING' : 'BUS IDLE // READY'}
              trigger="change"
              durationMs={240}
            />
          </span>
        </div>
      </div>

      {/* Desktop Animated Horizontal Trace Bus Bar */}
      <div
        className="hidden lg:block px-gutter-xl py-3 border-b border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card"
        aria-hidden="true"
      >
        <svg viewBox="0 0 1000 28" className="w-full h-7 text-light-border dark:text-dark-border" fill="none">
          {/* Base architectural trace */}
          <line x1="100" y1="14" x2="900" y2="14" stroke="currentColor" strokeWidth={1.5} />
          {/* Animated #FF4D1A live signal pulse overlay */}
          <line
            x1="100"
            y1="14"
            x2="900"
            y2="14"
            stroke="#FF4D1A"
            strokeWidth={2}
            strokeOpacity={isSignalLive ? 1 : 0.25}
            className={isSignalLive ? 'signal-trace-active' : ''}
          />
          {/* Node junction markers aligned to 5 equal columns (10%, 30%, 50%, 70%, 90%) */}
          {[100, 300, 500, 700, 900].map((cx, idx) => (
            <g key={cx}>
              <rect
                x={cx - 5}
                y={9}
                width="10"
                height="10"
                fill={isSignalLive ? '#FF4D1A' : '#121315'}
                stroke="#FF4D1A"
                strokeWidth={1}
              />
              {idx < 4 && (
                <polygon
                  points={`${cx + 104},14 ${cx + 96},10 ${cx + 96},18`}
                  fill={isSignalLive ? '#FF4D1A' : 'currentColor'}
                />
              )}
            </g>
          ))}
        </svg>
      </div>

      {/* 5-Stage Connected Hardware Nodes */}
      <div className="grid grid-cols-1 lg:grid-cols-5 items-stretch divide-y lg:divide-y-0 lg:divide-x divide-light-border dark:divide-dark-border">
        {stages.map((stage, idx) => (
          <article
            key={stage.idx}
            className="relative p-gutter-lg bg-light-surface-card dark:bg-dark-surface-card flex flex-col justify-between gap-gutter-md"
          >
            {idx < 4 && (
              <span
                className="crosshair-corner hidden lg:block -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
                aria-hidden="true"
              />
            )}

            <header className="flex items-center justify-between gap-gutter-xs border-b border-light-border dark:border-dark-border pb-gutter-xs">
              <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
                {stage.idx} // {stage.name}
              </span>
              <span
                className={`w-2 h-2 inline-block shrink-0 ${
                  stage.highlight ? 'bg-primary' : 'bg-light-border dark:bg-dark-border'
                }`}
                aria-hidden="true"
              />
            </header>

            <div className="flex flex-col gap-1">
              <p className="font-metric text-[20px] leading-[24px] font-bold tabular-nums text-light-on-surface-card dark:text-dark-on-surface-card">
                {stage.primary}
              </p>
              <span className="font-label text-[10px] tracking-[0.12em] uppercase text-primary">
                {stage.secondary}
              </span>
            </div>

            {/* Stage 04 Live Gain Bar / Subtle Bus Meter */}
            {stage.idx === '04' ? (
              <div className="flex flex-col gap-1">
                <div className="w-full h-1.5 bg-light-border dark:bg-dark-border overflow-hidden">
                  <div
                    className="h-full bg-primary transition-[width] duration-100"
                    style={{ width: `${gainPct}%` }}
                  />
                </div>
                <span className="font-label text-[10px] tracking-[0.1em] uppercase text-metadata dark:text-dark-on-surface-muted truncate">
                  {stage.detail}
                </span>
              </div>
            ) : (
              <span className="font-label text-[10px] tracking-[0.1em] uppercase text-metadata dark:text-dark-on-surface-muted truncate">
                {stage.detail}
              </span>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
