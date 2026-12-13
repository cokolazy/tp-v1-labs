import { useEffect, useState } from 'react';
import { useTurntableStore } from '../../store/useTurntableStore';

const BOOT_FALLBACK_MS = 3500;

export function Preloader() {
  const sceneReady = useTurntableStore((s) => s.sceneReady);
  const [progress, setProgress] = useState(0);
  const [exiting, setExiting] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [fallbackReady, setFallbackReady] = useState(false);

  const isReady = sceneReady || fallbackReady;

  // Safety fallback so headless/slow WebGL environments never hang on boot
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setFallbackReady(true);
    }, BOOT_FALLBACK_MS);
    return () => window.clearTimeout(timer);
  }, []);

  // Crisp stepped progress ramp (000% -> 088% while mounting, -> 100% once sceneReady)
  useEffect(() => {
    if (dismissed) return;

    const interval = window.setInterval(() => {
      setProgress((prev) => {
        if (isReady) {
          return prev >= 100 ? 100 : Math.min(100, prev + 8);
        }
        if (prev >= 88) return 88;
        const step = prev < 45 ? 7 : prev < 75 ? 4 : 2;
        return Math.min(88, prev + step);
      });
    }, 32);

    return () => window.clearInterval(interval);
  }, [isReady, dismissed]);

  // Smooth fade-out and unmount after hitting 100%
  useEffect(() => {
    if (progress < 100 || !isReady) return;

    const fadeTimer = window.setTimeout(() => {
      setExiting(true);
    }, 160);

    const removeTimer = window.setTimeout(() => {
      setDismissed(true);
    }, 480);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, [progress, isReady]);

  if (dismissed) return null;

  const formattedPct = String(progress).padStart(3, '0');
  const stageLabel =
    progress < 36
      ? 'MOUNTING WEBGL CONTEXT'
      : progress < 72
        ? 'BAKING 6061 PBR & GROOVE MAPS'
        : progress < 100
          ? 'CALIBRATING STUDIO SOFTBOXES'
          : 'OPTICAL PHASE LOCK COMPLETE';

  return (
    <div
      id="tp-preloader"
      role="status"
      aria-live="polite"
      aria-label={`Loading TP-V1 Acoustic Lab ${formattedPct} percent`}
      className={`fixed inset-0 z-50 bg-light-surface dark:bg-dark-surface text-light-on-surface dark:text-dark-on-surface flex items-center justify-center p-gutter-md sm:p-gutter-xl transition-opacity duration-300 ease-camera-orbit ${
        exiting ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Background drafting hairlines (full-bleed edge-to-edge) */}
      <div
        className="pointer-events-none absolute inset-0 w-full grid grid-cols-12 opacity-40"
        aria-hidden="true"
      >
        <div className="col-span-3 border-r border-light-border dark:border-dark-border h-full" />
        <div className="col-span-6 border-r border-light-border dark:border-dark-border h-full" />
        <div className="col-span-3 h-full" />
      </div>

      {/* Centered Swiss-Industrial Boot Module */}
      <div className="relative z-10 w-full max-w-[540px] bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-lg">
        {/* 4-Corner "+" Crosshairs */}
        <span
          className="crosshair-corner -left-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
          aria-hidden="true"
        />
        <span
          className="crosshair-corner -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
          aria-hidden="true"
        />
        <span
          className="crosshair-corner -left-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
          aria-hidden="true"
        />
        <span
          className="crosshair-corner -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
          aria-hidden="true"
        />

        {/* Header Row */}
        <div className="flex items-center justify-between gap-gutter-sm border-b border-light-border dark:border-dark-border pb-gutter-sm">
          <div className="inline-flex items-center gap-gutter-sm">
            <span className="w-2.5 h-2.5 bg-primary inline-block status-pulse" aria-hidden="true" />
            <span className="font-display text-title-sm uppercase tracking-tight">
              TP-V1 // LABS
            </span>
          </div>
          <span className="font-label text-label-sm uppercase bg-obsidian text-primary px-1.5 py-0.5">
            [SYS // BOOT]
          </span>
        </div>

        {/* Main Monospace Telemetry + 2px Safety Orange Progress Bar */}
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <p className="font-label text-label-sm sm:text-label-md uppercase text-light-on-surface-card dark:text-dark-on-surface-card">
              INITIALIZING TP-V1 ACOUSTIC LAB...
            </p>
            <span className="font-label text-label-md sm:text-label-lg uppercase tabular-nums text-primary shrink-0">
              {formattedPct}%
            </span>
          </div>

          <div className="w-full h-[2px] bg-light-border dark:bg-dark-border overflow-hidden">
            <div
              className="h-full bg-primary transition-[width] duration-75 ease-out"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {/* Sub-stage Hardware Diagnostic Line */}
        <div className="flex flex-wrap items-center justify-between gap-gutter-xs border-t border-light-border dark:border-dark-border pt-gutter-sm">
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
            {stageLabel}
          </span>
          <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
            LAB-09 // REV 2.4
          </span>
        </div>
      </div>
    </div>
  );
}
