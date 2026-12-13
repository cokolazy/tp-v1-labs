import { useRef } from 'react';
import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import { useTurntableStore } from '../../store/useTurntableStore';
import { ScrambleText } from './ScrambleText';

const TICKER_ITEMS = [
  'CNC 6061-T6 BILLET',
  '0.03% WRMS QUARTZ LOCK',
  'DECOUPLED DUAL-CHASSIS',
  '32-BIT / 96K RIAA DSP',
  '3-BAND ANALOG EQ',
  'SORBOTHANE ISOLATION',
  'ZURICH LAB-09',
];

const MANIFESTO_PARAGRAPH =
  'TP-V1 separates kinetic vinyl playback from control electronics across a milled 6.5mm air-gap seam. By mechanically isolating the coreless direct-drive platter from tactile switchgear and OLED telemetry, structural motor resonance never reaches the stylus.';

const MANIFESTO_WORDS = MANIFESTO_PARAGRAPH.split(' ');

interface ScrollWordProps {
  word: string;
  progress: MotionValue<number>;
  range: [number, number];
  accent?: boolean;
}

function ScrollWord({ word, progress, range, accent = false }: ScrollWordProps) {
  const opacity = useTransform(progress, range, [0.18, 1]);

  return (
    <motion.span
      style={{ opacity }}
      className={`inline-block mr-[0.28em] will-change-[opacity] ${
        accent ? 'text-primary' : ''
      }`}
    >
      {word}
    </motion.span>
  );
}

const ACCENT_WORDS = new Set(['TP-V1', '6.5mm', 'direct-drive', 'OLED', 'stylus.']);

export function ManifestoSection() {
  const openFilmModal = useTurntableStore((s) => s.openFilmModal);
  const manifestoRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: manifestoRef,
    offset: ['start 0.85', 'end 0.45'],
  });

  return (
    <section
      id="manifesto"
      aria-label="Design manifesto and hardware philosophy"
      className="section-contain scroll-mt-[64px] border-b border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface"
    >
      {/* 1px-Bordered Infinite Telemetry Marquee Strip (pauses on hover) */}
      <div
        className="marquee-wrapper w-full overflow-hidden border-b border-light-border dark:border-dark-border bg-obsidian text-on-obsidian py-2.5 select-none"
        aria-label="Hardware telemetry highlights"
      >
        <div className="marquee-track">
          {[0, 1].map((dup) => (
            <div key={dup} className="flex items-center shrink-0" aria-hidden={dup === 1}>
              {TICKER_ITEMS.map((item) => (
                <span
                  key={`${dup}-${item}`}
                  className="inline-flex items-center gap-gutter-md px-gutter-lg font-label text-label-sm uppercase tracking-[0.14em] whitespace-nowrap"
                >
                  <span className="w-1.5 h-1.5 bg-primary inline-block shrink-0" />
                  <span>{item}</span>
                  <span className="text-metadata">//</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Editorial Manifesto Split Grid */}
      <div
        ref={manifestoRef}
        className="grid grid-cols-1 lg:grid-cols-12 items-stretch divide-y lg:divide-y-0 lg:divide-x divide-light-border dark:divide-dark-border"
      >
        {/* Left Metadata & Philosophy Index Column */}
        <div className="lg:col-span-3 p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg relative bg-light-surface-card dark:bg-dark-surface-card">
          <span
            className="crosshair-corner hidden lg:block -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted"
            aria-hidden="true"
          />
          <span
            className="crosshair-corner hidden lg:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted"
            aria-hidden="true"
          />

          <div className="flex flex-col gap-gutter-sm">
            <span className="self-start font-label text-label-sm uppercase bg-obsidian text-primary px-2 py-0.5">
              <ScrambleText text="[01 // ARCHITECTURE]" trigger="hover-view" durationMs={280} />
            </span>
            <h2 className="font-headline text-headline-md uppercase text-light-on-surface dark:text-dark-on-surface">
              ACOUSTIC ISOLATION BY FORM
            </h2>
          </div>

          <div className="flex flex-col gap-gutter-xs border-t border-light-border dark:border-dark-border pt-gutter-md">
            <div className="flex items-center justify-between font-label text-label-sm uppercase">
              <span className="text-metadata dark:text-dark-on-surface-muted">MODULAR GAP</span>
              <span className="tabular-nums text-light-on-surface dark:text-dark-on-surface">
                6.50 MM
              </span>
            </div>
            <div className="flex items-center justify-between font-label text-label-sm uppercase">
              <span className="text-metadata dark:text-dark-on-surface-muted">CNC TOLERANCE</span>
              <span className="tabular-nums text-primary">±0.02 MM</span>
            </div>
            <div className="flex items-center justify-between font-label text-label-sm uppercase">
              <span className="text-metadata dark:text-dark-on-surface-muted">DAMPING FLOOR</span>
              <span className="tabular-nums text-light-on-surface dark:text-dark-on-surface">
                SUB-20 HZ
              </span>
            </div>

            <button
              id="btn-manifesto-film"
              type="button"
              onClick={openFilmModal}
              className="group chamfer-cta relative overflow-hidden mt-gutter-sm w-full min-h-[44px] px-gutter-md bg-obsidian text-on-obsidian inline-flex items-center justify-between gap-gutter-xs uppercase focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary"
            >
              <span className="kinetic-curtain bg-primary" aria-hidden="true" />
              <span className="relative z-10 font-label text-[10px] tracking-[0.12em] text-secondary group-hover:text-on-primary transition-colors">
                00:35 REEL
              </span>
              <span className="roll-slot relative z-10 h-[16px] font-label text-label-md whitespace-nowrap">
                <span className="roll-primary">WATCH FILM ↗</span>
                <span className="roll-secondary text-on-primary" aria-hidden="true">
                  WATCH FILM ↗
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Right Scroll-Linked Word-Reveal Editorial Manifesto */}
        <div className="lg:col-span-9 p-gutter-lg sm:p-gutter-xl lg:py-section lg:px-12 flex flex-col justify-between gap-gutter-xl">
          <p className="font-display text-[26px] leading-[34px] sm:text-[34px] sm:leading-[44px] lg:text-[42px] lg:leading-[52px] tracking-[-0.03em] font-bold text-light-on-surface dark:text-dark-on-surface">
            {MANIFESTO_WORDS.map((word, idx) => {
              const start = idx / MANIFESTO_WORDS.length;
              const end = Math.min(1, start + 1 / Math.max(8, MANIFESTO_WORDS.length * 0.45));
              return (
                <ScrollWord
                  key={`${word}-${idx}`}
                  word={word}
                  progress={scrollYProgress}
                  range={[start, end]}
                  accent={ACCENT_WORDS.has(word)}
                />
              );
            })}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md border-t border-light-border dark:border-dark-border pt-gutter-lg">
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-primary">
                01 // MASS-DAMPED
              </span>
              <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Solid 6061-T6 aluminum halves eliminate hollow cabinet ringing under high gain.
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-primary">
                02 // TACTILE FIRST
              </span>
              <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Mechanical bat toggles, recessed switches, and linear fader travel mirror physical gear.
              </p>
            </div>
            <div className="flex flex-col gap-1">
              <span className="font-label text-label-sm uppercase text-primary">
                03 // ZERO LATENCY
              </span>
              <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
                Real-time Web Audio RIAA modeling, 3-band EQ, and 60 FPS OLED telemetry run natively.
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
