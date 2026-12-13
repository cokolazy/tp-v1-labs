import { useEffect, useState, type ReactNode } from 'react';
import {
  formatCountdown,
  formatTime,
  useTurntableStore,
  type CameraPreset,
  type FocusPhase,
  type OledMode,
} from '../../store/useTurntableStore';
import { exportPressingCard } from '../../utils/PressingCardExporter';
import { ScrambleText } from './ScrambleText';

const CAMERA_PRESETS: CameraPreset[] = ['HERO', 'TOP', 'STYLUS'];
const OLED_MODES: OledMode[] = ['AUDIO', 'FOCUS'];
const FOCUS_PRESETS: { phase: FocusPhase; label: string }[] = [
  { phase: 'FOCUS', label: '25:00 FOCUS' },
  { phase: 'BREAK', label: '05:00 BREAK' },
];

interface HeroStageHUDProps {
  children?: ReactNode;
}

export function HeroStageHUD({ children }: HeroStageHUDProps) {
  const deckPhase = useTurntableStore((s) => s.deckPhase);
  const rpm = useTurntableStore((s) => s.rpm);
  const finish = useTurntableStore((s) => s.finish);
  const isSwappingVinyl = useTurntableStore((s) => s.isSwappingVinyl);
  const exploded = useTurntableStore((s) => s.exploded);
  const exportToast = useTurntableStore((s) => s.exportToast);
  const cameraPreset = useTurntableStore((s) => s.cameraPreset);
  const cameraAzimuth = useTurntableStore((s) => s.cameraAzimuth);
  const cameraElevation = useTurntableStore((s) => s.cameraElevation);
  const tracks = useTurntableStore((s) => s.tracks);
  const activeTrackIdx = useTurntableStore((s) => s.activeTrackIdx);
  const elapsedSec = useTurntableStore((s) => s.elapsedSec);
  const spectrumBins = useTurntableStore((s) => s.spectrumBins);

  const oledMode = useTurntableStore((s) => s.oledMode);
  const focusPhase = useTurntableStore((s) => s.focusPhase);
  const focusSessionCount = useTurntableStore((s) => s.focusSessionCount);
  const focusTotalSec = useTurntableStore((s) => s.focusTotalSec);
  const focusRemainingSec = useTurntableStore((s) => s.focusRemainingSec);
  const focusRunning = useTurntableStore((s) => s.focusRunning);
  const autoStopOnFocusEnd = useTurntableStore((s) => s.autoStopOnFocusEnd);

  const setCameraPreset = useTurntableStore((s) => s.setCameraPreset);
  const toggleExploded = useTurntableStore((s) => s.toggleExploded);
  const openFilmModal = useTurntableStore((s) => s.openFilmModal);
  const setOledMode = useTurntableStore((s) => s.setOledMode);
  const setFocusPreset = useTurntableStore((s) => s.setFocusPreset);
  const toggleFocusTimer = useTurntableStore((s) => s.toggleFocusTimer);
  const resetFocusTimer = useTurntableStore((s) => s.resetFocusTimer);
  const toggleAutoStopOnFocusEnd = useTurntableStore((s) => s.toggleAutoStopOnFocusEnd);

  const [toastLabel, setToastLabel] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);

  useEffect(() => {
    if (!exportToast) return;
    setToastLabel(exportToast.label);
    const id = window.setTimeout(() => setToastLabel(null), 2600);
    return () => window.clearTimeout(id);
  }, [exportToast]);

  const handleExportCard = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      await exportPressingCard();
    } finally {
      setIsExporting(false);
    }
  };

  const activeTrack = tracks[activeTrackIdx] ?? tracks[0];
  const channelLabel =
    activeTrack.source === 'local'
      ? 'LOCAL'
      : `CH-${String(activeTrackIdx + 1).padStart(2, '0')}`;

  const oledStatusText = exploded
    ? 'EXPLODED // 7 LAYERS'
    : isSwappingVinyl
      ? 'SWAPPING VINYL DISC'
      : deckPhase === 'PLAYING'
        ? 'DSP ACTIVE // PLAYING'
        : deckPhase === 'CUEING'
          ? 'CUEING STYLUS // SPIN-UP'
          : deckPhase === 'RETURNING'
            ? 'ARM RETURN // BRAKING'
            : 'READY // STANDBY';

  const platterStatusText = exploded
    ? 'EXPLODED VIEW'
    : isSwappingVinyl
      ? 'SWAPPING DISC'
      : deckPhase === 'PLAYING'
        ? 'PLATTER LOCKED'
        : deckPhase === 'CUEING'
          ? 'PLATTER SPIN-UP'
          : deckPhase === 'RETURNING'
            ? 'PLATTER COAST'
            : 'DECK STANDBY';

  const focusProgressPct =
    focusTotalSec > 0
      ? Math.min(100, Math.max(0, ((focusTotalSec - focusRemainingSec) / focusTotalSec) * 100))
      : 0;
  const sessionTag = `${focusPhase} // ${String(focusSessionCount).padStart(2, '0')}`;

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

          {/* Top-Right: Live Camera Telemetry + Watch Film CTA + Camera Presets & Explode Toggle */}
          <div className="pointer-events-auto flex flex-col items-start sm:items-end gap-gutter-sm shrink-0">
            <div className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm">
              <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border px-gutter-md min-h-[44px] inline-flex items-center gap-gutter-sm">
                <span className="w-1.5 h-1.5 bg-primary inline-block" aria-hidden="true" />
                <span
                  id="cam-telemetry"
                  className="font-label text-label-md uppercase tabular-nums text-light-on-surface-card dark:text-dark-on-surface-card"
                >
                  CAM {cameraAzimuth}° / {cameraElevation}°
                </span>
              </div>

              <button
                id="btn-export-card"
                type="button"
                disabled={isExporting}
                onClick={() => void handleExportCard()}
                title="Export 1080×1350 Pressing Card PNG"
                className="group relative overflow-hidden min-h-[44px] px-3 bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card border border-light-border dark:border-dark-border inline-flex items-center justify-center gap-1.5 uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary disabled:opacity-60"
              >
                <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
                <span className="roll-slot relative z-10 h-[16px] font-label text-label-sm sm:text-label-md whitespace-nowrap">
                  <span className="roll-primary">
                    {isExporting ? 'EXPORTING...' : 'EXPORT CARD ↗'}
                  </span>
                  <span className="roll-secondary text-on-obsidian" aria-hidden="true">
                    {isExporting ? 'EXPORTING...' : 'EXPORT CARD ↗'}
                  </span>
                </span>
              </button>

              <button
                id="btn-watch-film"
                type="button"
                onClick={openFilmModal}
                className="group chamfer-cta relative overflow-hidden min-h-[44px] px-3 sm:px-gutter-md bg-obsidian text-on-obsidian inline-flex items-center justify-center gap-1.5 uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
              >
                <span className="kinetic-curtain bg-primary" aria-hidden="true" />
                <span
                  className="relative z-10 w-1.5 h-1.5 bg-primary group-hover:bg-on-primary inline-block shrink-0 transition-colors"
                  aria-hidden="true"
                />
                <span className="roll-slot relative z-10 h-[16px] font-label text-label-md whitespace-nowrap">
                  <span className="roll-primary">WATCH FILM ↗</span>
                  <span className="roll-secondary text-on-primary" aria-hidden="true">
                    WATCH FILM ↗
                  </span>
                </span>
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-xs sm:gap-gutter-sm">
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

              <button
                id="btn-explode"
                type="button"
                aria-pressed={exploded}
                title="Toggle 3D Exploded View (E)"
                onClick={toggleExploded}
                className={`group relative overflow-hidden min-h-[44px] px-3 sm:px-gutter-md border inline-flex items-center justify-center gap-1.5 uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                  exploded
                    ? 'bg-primary text-on-primary border-primary'
                    : 'bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card border-light-border dark:border-dark-border'
                }`}
              >
                <span
                  className={`kinetic-curtain ${exploded ? 'bg-obsidian' : 'bg-obsidian'}`}
                  aria-hidden="true"
                />
                <span
                  className={`relative z-10 w-1.5 h-1.5 inline-block shrink-0 ${
                    exploded ? 'bg-on-primary group-hover:bg-primary' : 'bg-primary'
                  }`}
                  aria-hidden="true"
                />
                <span className="roll-slot relative z-10 h-[16px] font-label text-label-md whitespace-nowrap">
                  <span className="roll-primary">EXPLODE</span>
                  <span
                    className={`roll-secondary ${
                      exploded ? 'text-primary' : 'text-on-obsidian'
                    }`}
                    aria-hidden="true"
                  >
                    EXPLODE
                  </span>
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Bottom HUD Row */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-gutter-md lg:gap-gutter-lg mt-auto">
          {/* Bottom-Left: Compact #121315 Dark OLED Card (AUDIO <-> FOCUS Pomodoro Mode) */}
          <article className="pointer-events-auto bg-obsidian text-on-obsidian border border-obsidian dark:border-dark-border p-gutter-md w-full sm:w-[360px] flex flex-col gap-gutter-sm">
            {/* Top Mode Switcher Strip */}
            <header className="flex items-center justify-between gap-gutter-xs border-b border-dark-border pb-gutter-xs">
              <div className="inline-flex items-center gap-gutter-xs min-w-0">
                <span
                  id="oled-live-dot"
                  className={`w-2 h-2 bg-primary inline-block shrink-0 ${
                    (oledMode === 'AUDIO' && (deckPhase === 'PLAYING' || deckPhase === 'CUEING')) ||
                    (oledMode === 'FOCUS' && focusRunning)
                      ? 'status-pulse'
                      : ''
                  }`}
                  aria-hidden="true"
                />
                <h2
                  id="oled-status-label"
                  className="font-label text-label-sm uppercase text-primary truncate"
                >
                  <ScrambleText
                    text={oledMode === 'FOCUS' ? sessionTag : oledStatusText}
                    trigger="change"
                    durationMs={240}
                  />
                </h2>
              </div>

              <div
                className="inline-flex border border-dark-border divide-x divide-dark-border shrink-0"
                role="group"
                aria-label="OLED display mode"
              >
                {OLED_MODES.map((mode) => {
                  const active = oledMode === mode;
                  return (
                    <button
                      key={mode}
                      id={`btn-oled-${mode.toLowerCase()}`}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setOledMode(mode)}
                      className={`px-2 py-1 font-label text-[10px] tracking-[0.12em] uppercase transition-colors duration-switch-snap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                        active
                          ? 'bg-primary text-on-primary font-semibold'
                          : 'bg-dark-surface-card text-secondary hover:text-on-obsidian'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                })}
              </div>
            </header>

            {oledMode === 'AUDIO' ? (
              <>
                {/* AUDIO MODE: 16-Bar FFT Spectrum + Track Meta */}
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

                <div className="flex items-end justify-between gap-gutter-sm min-w-0">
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
                  <span
                    id="oled-timer"
                    className="font-label text-label-sm uppercase tabular-nums text-secondary shrink-0"
                  >
                    {formatTime(elapsedSec)} /{' '}
                    {activeTrack.durationSec > 0 ? formatTime(activeTrack.durationSec) : '--:--'}
                  </span>
                </div>
              </>
            ) : (
              <>
                {/* FOCUS MODE: Integrated Deep-Work Pomodoro OLED */}
                <div className="flex items-center justify-between gap-gutter-sm">
                  <span
                    id="focus-countdown"
                    className="font-metric text-[34px] leading-[36px] tracking-[-0.02em] font-bold tabular-nums text-on-obsidian"
                  >
                    {formatCountdown(focusRemainingSec)}
                  </span>

                  <div
                    className="inline-flex border border-dark-border divide-x divide-dark-border shrink-0"
                    role="group"
                    aria-label="Focus session preset"
                  >
                    {FOCUS_PRESETS.map((preset) => {
                      const active = focusPhase === preset.phase;
                      return (
                        <button
                          key={preset.phase}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setFocusPreset(preset.phase)}
                          className={`min-h-[36px] px-2 font-label text-[10px] tracking-[0.08em] uppercase transition-colors duration-switch-snap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                            active
                              ? 'bg-dark-surface-muted text-primary'
                              : 'bg-dark-surface-card text-secondary hover:text-on-obsidian'
                          }`}
                        >
                          <span className="sm:hidden">{preset.phase === 'FOCUS' ? '25M' : '05M'}</span>
                          <span className="hidden sm:inline">{preset.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Focus Progress Bar */}
                <div className="w-full h-1.5 bg-dark-surface-card border border-dark-border overflow-hidden">
                  <div
                    className="h-full bg-primary transition-[width] duration-200 ease-out"
                    style={{ width: `${focusProgressPct}%` }}
                  />
                </div>

                {/* Pomodoro Controls + Auto-Stop Deck Toggle */}
                <div className="flex items-center justify-between gap-gutter-xs">
                  <div className="inline-flex items-center gap-gutter-xs">
                    <button
                      id="btn-focus-toggle"
                      type="button"
                      onClick={toggleFocusTimer}
                      className={`min-h-[44px] px-3 border font-label text-label-sm uppercase transition-colors duration-switch-snap focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary ${
                        focusRunning
                          ? 'bg-dark-surface-muted text-primary border-primary'
                          : 'bg-primary text-on-primary border-primary hover:bg-on-obsidian hover:text-obsidian hover:border-on-obsidian'
                      }`}
                    >
                      {focusRunning ? 'PAUSE' : 'START'}
                    </button>
                    <button
                      id="btn-focus-reset"
                      type="button"
                      onClick={resetFocusTimer}
                      className="min-h-[44px] px-2.5 bg-dark-surface-card text-secondary border border-dark-border font-label text-label-sm uppercase transition-colors duration-switch-snap hover:text-on-obsidian hover:border-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                    >
                      RESET
                    </button>
                  </div>

                  <button
                    id="btn-focus-autostop"
                    type="button"
                    aria-pressed={autoStopOnFocusEnd}
                    onClick={toggleAutoStopOnFocusEnd}
                    className="min-h-[44px] px-2 bg-dark-surface-card border border-dark-border font-label text-[10px] tracking-[0.08em] uppercase inline-flex items-center gap-1.5 transition-colors duration-switch-snap hover:border-secondary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="text-secondary">AUTO-STOP</span>
                    <span className={autoStopOnFocusEnd ? 'text-primary' : 'text-metadata'}>
                      {autoStopOnFocusEnd ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              </>
            )}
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
            {toastLabel && (
              <div
                id="export-toast-pill"
                role="status"
                aria-live="polite"
                className="bg-obsidian text-on-obsidian border border-primary px-gutter-md py-gutter-xs inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase"
              >
                <span className="w-2 h-2 bg-primary inline-block status-pulse" aria-hidden="true" />
                <span className="text-primary">{toastLabel}</span>
              </div>
            )}
            <div className="bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border px-gutter-md py-gutter-xs sm:py-gutter-sm flex flex-col items-start lg:items-end gap-0.5">
              <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
                [SCRUB VINYL] · [CLICK GROOVE / DRAG ARM TO SEEK] · [DRAG BG TO ORBIT]
              </span>
              <span className="hidden sm:inline font-label text-[10px] tracking-[0.11em] uppercase text-metadata/80 dark:text-dark-on-surface-muted/80">
                [SPACE] PLAY/STOP · [←/→] TRACK · [1-3] CAM · [E] EXPLODE · [D] COVER · [F] FOCUS · [R] RPM · [C] CRACKLE
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
