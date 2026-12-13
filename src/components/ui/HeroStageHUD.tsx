import type { ReactNode } from 'react';
import {
  formatTime,
  useTurntableStore,
  type CameraPreset,
} from '../../store/useTurntableStore';
import { ScrambleText } from './ScrambleText';

const CAMERA_PRESETS: CameraPreset[] = ['HERO', 'TOP', 'STYLUS'];

interface HeroStageHUDProps {
  children?: ReactNode;
}

export function HeroStageHUD({ children }: HeroStageHUDProps) {
  const deckPhase = useTurntableStore((s) => s.deckPhase);
  const rpm = useTurntableStore((s) => s.rpm);
  const finish = useTurntableStore((s) => s.finish);
  const cameraPreset = useTurntableStore((s) => s.cameraPreset);
  const cameraAzimuth = useTurntableStore((s) => s.cameraAzimuth);
  const cameraElevation = useTurntableStore((s) => s.cameraElevation);
  const tracks = useTurntableStore((s) => s.tracks);
  const activeTrackIdx = useTurntableStore((s) => s.activeTrackIdx);
  const elapsedSec = useTurntableStore((s) => s.elapsedSec);
  const spectrumBins = useTurntableStore((s) => s.spectrumBins);
  const setCameraPreset = useTurntableStore((s) => s.setCameraPreset);

  const activeTrack = tracks[activeTrackIdx] ?? tracks[0];
  const channelLabel =
    activeTrack.source === 'local'
      ? 'LOCAL'
      : `CH-${String(activeTrackIdx + 1).padStart(2, '0')}`;

  const oledStatusText =
    deckPhase === 'PLAYING'
      ? 'DSP ACTIVE // PLAYING'
      : deckPhase === 'CUEING'
        ? 'CUEING STYLUS // SPIN-UP'
        : deckPhase === 'RETURNING'
          ? 'ARM RETURN // BRAKING'
          : 'READY // STANDBY';

  const platterStatusText =
    deckPhase === 'PLAYING'
      ? 'PLATTER LOCKED'
      : deckPhase === 'CUEING'
        ? 'PLATTER SPIN-UP'
        : deckPhase === 'RETURNING'
          ? 'PLATTER COAST'
          : 'DECK STANDBY';

  return (
    <section
      id="stage"
      className="scroll-mt-[64px] relative flex-1 min-h-[620px] sm:min-h-[660px] lg:min-h-0 bg-light-surface dark:bg-dark-surface border-b border-light-border dark:border-dark-border overflow-hidden"
    >
      {/* Subtle architectural hairlines (floats above studio backdrop, below HUD text) */}
      <div
        className="pointer-events-none absolute inset-0 hidden lg:grid grid-cols-12 opacity-40 z-[5]"
        aria-hidden="true"
      >
        <div className="col-span-3 border-r border-light-border dark:border-dark-border h-full" />
        <div className="col-span-6 border-r border-light-border dark:border-dark-border h-full" />
        <div className="col-span-3 h-full" />
      </div>

      {/* Full-bleed 3D WebGL Canvas Slot */}
      <div id="turntable-canvas-slot" className="absolute inset-0 z-0">
        {children}
      </div>

      {/* 4-Corner HUD Overlay (strictly pointer-events-none on wrapper) */}
      <div className="pointer-events-none relative z-10 h-full min-h-[620px] sm:min-h-[660px] lg:min-h-0 p-gutter-md sm:p-gutter-lg lg:p-gutter-xl flex flex-col justify-between gap-gutter-md lg:gap-gutter-lg">
        {/* Top HUD Row */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-gutter-md lg:gap-gutter-lg">
          {/* Top-Left: Oversized Display Title + Monospace Subtitle */}
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <div className="flex flex-wrap items-center gap-gutter-sm">
              <span className="font-label text-label-sm uppercase bg-obsidian text-primary px-1.5 py-0.5">
                [SYS // 01]
              </span>
              <span
                id="stage-finish-readout"
                className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted"
              >
                <ScrambleText text={`FINISH: ${finish}`} trigger="change" durationMs={260} />
              </span>
            </div>
            <h1 className="font-display text-display-xl-mobile md:text-display-xl uppercase text-light-on-surface dark:text-dark-on-surface">
              TP-V1
            </h1>
            <p className="font-label text-label-sm sm:text-label-md uppercase text-metadata dark:text-dark-on-surface-muted">
              MODULAR ANALOG INTERFACE // REV 2.4
            </p>
          </div>

          {/* Top-Right: Live Camera Angle Telemetry + 3 Tactile Kinetic Segmented Buttons */}
          <div className="pointer-events-auto flex flex-col items-start sm:items-end gap-gutter-sm shrink-0">
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border px-gutter-md py-gutter-xs inline-flex items-center gap-gutter-sm">
              <span className="w-1.5 h-1.5 bg-primary inline-block" aria-hidden="true" />
              <span
                id="cam-telemetry"
                className="font-label text-label-md uppercase tabular-nums text-light-on-surface-card dark:text-dark-on-surface-card"
              >
                CAM {cameraAzimuth}° / {cameraElevation}°
              </span>
            </div>

            <div
              className="inline-flex border border-light-border dark:border-dark-border bg-light-surface-card dark:bg-dark-surface-card divide-x divide-light-border dark:divide-dark-border"
              role="group"
              aria-label="Camera angle presets"
            >
              {CAMERA_PRESETS.map((preset) => {
                const active = cameraPreset === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCameraPreset(preset)}
                    className={`group relative overflow-hidden min-h-[44px] px-3 sm:px-gutter-md inline-flex items-center justify-center uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                      active
                        ? 'bg-obsidian text-on-obsidian'
                        : 'bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card'
                    }`}
                  >
                    <span
                      className={`kinetic-curtain ${active ? 'bg-primary' : 'bg-obsidian'}`}
                      aria-hidden="true"
                    />
                    <span className="roll-slot relative z-10 h-[16px] font-label text-label-md">
                      <span className="roll-primary">{preset}</span>
                      <span
                        className={`roll-secondary ${
                          active ? 'text-on-primary' : 'text-on-obsidian'
                        }`}
                        aria-hidden="true"
                      >
                        {preset}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom HUD Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md lg:gap-gutter-lg mt-auto">
          {/* Bottom-Left: Compact #121315 Dark OLED Now Playing Card */}
          <article className="pointer-events-auto bg-obsidian text-on-obsidian border border-obsidian dark:border-dark-border p-gutter-md w-full sm:w-[348px] flex flex-col gap-gutter-sm">
            <header className="flex items-center justify-between gap-gutter-sm">
              <div className="inline-flex items-center gap-gutter-xs min-w-0">
                <span
                  id="oled-live-dot"
                  className={`w-2 h-2 bg-primary inline-block shrink-0 ${
                    deckPhase === 'PLAYING' || deckPhase === 'CUEING' ? 'status-pulse' : ''
                  }`}
                  aria-hidden="true"
                />
                <h2
                  id="oled-status-label"
                  className="font-label text-label-sm uppercase text-primary truncate"
                >
                  <ScrambleText text={oledStatusText} trigger="change" durationMs={260} />
                </h2>
              </div>
              <span
                id="oled-timer"
                className="font-label text-label-sm uppercase tabular-nums text-secondary shrink-0"
              >
                {formatTime(elapsedSec)} /{' '}
                {activeTrack.durationSec > 0 ? formatTime(activeTrack.durationSec) : '--:--'}
              </span>
            </header>

            {/* Orange Real-Time Audio Spectrum Visualizer */}
            <div
              id="spectrum-visualizer"
              className="h-10 bg-dark-surface-card border border-dark-border px-gutter-xs flex items-end justify-between gap-1 py-1"
              aria-hidden="true"
            >
              {spectrumBins.map((val, idx) => (
                <div
                  key={idx}
                  className="w-full bg-primary transition-all duration-75"
                  style={{ height: `${Math.max(12, Math.min(100, Math.round(val * 100)))}%` }}
                />
              ))}
            </div>

            <div className="flex flex-col gap-0.5 min-w-0">
              <p
                id="oled-track-title"
                className="font-title text-title-sm text-on-obsidian truncate"
              >
                {activeTrack.title}
              </p>
              <p
                id="oled-track-meta"
                className="font-label text-label-sm uppercase text-secondary tabular-nums"
              >
                {activeTrack.bpm} BPM // {rpm} RPM // {channelLabel}
              </p>
            </div>
          </article>

          {/* Bottom-Right: Deck Status + Interaction & Keyboard Shortcut Hints */}
          <div className="flex flex-col items-start lg:items-end gap-gutter-xs sm:gap-gutter-sm">
            <span
              id="chassis-state-pill"
              className="bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border px-gutter-md py-gutter-xs font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums"
            >
              <ScrambleText
                text={`${platterStatusText} // ${rpm === 33 ? '33.3' : '45.0'} RPM`}
                trigger="change"
                durationMs={240}
              />
            </span>
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border px-gutter-md py-gutter-xs sm:py-gutter-sm flex flex-col items-start lg:items-end gap-0.5">
              <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
                [CLICK CHASSIS TO PLAY] · [DRAG TO ORBIT]
              </span>
              <span className="hidden sm:inline font-label text-[10px] tracking-[0.11em] uppercase text-metadata/80 dark:text-dark-on-surface-muted/80">
                [SPACE] PLAY/STOP · [←/→] TRACK · [1-3] CAM · [R] RPM · [C] CRACKLE
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
