import type { MouseEvent } from 'react';
import { scrollToSection } from '../../hooks/useLenisScroll';

const FOOTER_LINKS = [
  { href: '#stage', label: '01 STAGE' },
  { href: '#anatomy', label: '02 ANATOMY' },
  { href: '#specs', label: '03 SPECS' },
  { href: '#archive', label: '04 ARCHIVE' },
  { href: '#datasheet', label: '05 DATASHEET' },
] as const;

const SHORTCUTS = [
  { key: 'SPACE', action: 'PLAY / STOP' },
  { key: '1 / 2 / 3', action: 'CAM PRESET' },
  { key: '← / →', action: 'PREV / NEXT' },
  { key: 'R', action: '33 / 45 RPM' },
  { key: 'C', action: 'CRACKLE' },
  { key: 'F', action: 'FOCUS OLED' },
] as const;

export function MegaFooter() {
  const handleJump = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    e.preventDefault();
    scrollToSection(href);
  };

  return (
    <footer className="section-contain bg-light-surface dark:bg-dark-surface border-t border-light-border dark:border-dark-border flex flex-col">
      {/* 3-Column Swiss Structural Utility Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 divide-y lg:divide-y-0 lg:divide-x divide-light-border dark:divide-dark-border border-b border-light-border dark:border-dark-border">
        {/* Col 1: Indexed Navigation */}
        <div className="lg:col-span-4 p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md">
          <span className="font-label text-label-sm uppercase text-primary">
            01 // INDEXED SECTIONS
          </span>
          <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-2 gap-gutter-xs">
            {FOOTER_LINKS.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  onClick={(e) => handleJump(e, item.href)}
                  className="min-h-[44px] inline-flex items-center font-label text-label-sm uppercase text-light-on-surface dark:text-dark-on-surface hover:text-primary transition-colors duration-switch-snap"
                >
                  {item.label}
                </a>
              </li>
            ))}
          </ul>
        </div>

        {/* Col 2: Keyboard Shortcut Legend */}
        <div className="lg:col-span-4 p-gutter-lg sm:p-gutter-xl flex flex-col gap-gutter-md">
          <span className="font-label text-label-sm uppercase text-primary">
            02 // DECK SHORTCUTS
          </span>
          <div className="grid grid-cols-2 gap-x-gutter-md gap-y-gutter-xs">
            {SHORTCUTS.map((s) => (
              <div
                key={s.key}
                className="flex items-center justify-between gap-2 border-b border-light-border/60 dark:border-dark-border/60 py-1.5"
              >
                <kbd className="font-label text-[10px] tracking-[0.08em] uppercase bg-obsidian text-primary px-1.5 py-0.5 shrink-0">
                  {s.key}
                </kbd>
                <span className="font-label text-[10px] tracking-[0.1em] uppercase text-metadata dark:text-dark-on-surface-muted truncate">
                  {s.action}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Col 3: Zurich Lab Coordinates & Return to Top */}
        <div className="lg:col-span-4 p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-primary">
              03 // ACOUSTIC LABORATORY
            </span>
            <p className="font-label text-label-md uppercase tabular-nums text-light-on-surface dark:text-dark-on-surface">
              47.3769° N, 8.5417° E // ZURICH
            </p>
            <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Precision browser audio instrument engineered with React Three Fiber, Web Audio DSP,
              and physical studio lookdev.
            </p>
          </div>

          <div className="flex items-center justify-between gap-gutter-sm pt-gutter-xs">
            <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted tabular-nums">
              LAB-09 // REV 2.4 · V3.0
            </span>
            <button
              type="button"
              onClick={() => scrollToSection('#stage')}
              className="group relative overflow-hidden min-h-[44px] px-gutter-md bg-light-surface-card dark:bg-dark-surface-card border border-light-border dark:border-dark-border font-label text-label-sm uppercase text-light-on-surface dark:text-dark-on-surface focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="kinetic-curtain bg-obsidian" aria-hidden="true" />
              <span className="roll-slot relative z-10 h-[16px]">
                <span className="roll-primary">TOP ↑</span>
                <span className="roll-secondary text-on-obsidian" aria-hidden="true">
                  TOP ↑
                </span>
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Oversized Swiss Display Wordmark Strip */}
      <div className="px-gutter-md sm:px-gutter-xl py-gutter-lg sm:py-gutter-xl flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-sm overflow-hidden">
        <div className="flex items-center gap-gutter-md min-w-0">
          <span
            className="w-4 h-4 sm:w-6 sm:h-6 bg-primary inline-block shrink-0"
            aria-hidden="true"
          />
          <p className="font-display text-[36px] sm:text-[64px] lg:text-[88px] xl:text-[108px] leading-[0.95] tracking-[-0.04em] font-bold uppercase text-light-on-surface dark:text-dark-on-surface whitespace-nowrap">
            TP-V1 // LABS
          </p>
        </div>
        <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted shrink-0">
          PRECISION AUDIO HARDWARE
        </span>
      </div>
    </footer>
  );
}
