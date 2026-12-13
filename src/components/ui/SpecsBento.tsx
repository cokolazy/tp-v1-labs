import { useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';
import { ScrambleText } from './ScrambleText';

interface AnimatedMetricProps {
  kind: 'wrms' | 'mass' | 'dsp';
}

function AnimatedMetric({ kind }: AnimatedMetricProps) {
  const ref = useRef<HTMLParagraphElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.35 });
  const [text, setText] = useState(
    kind === 'wrms' ? '0.03% WRMS' : kind === 'mass' ? '4.20 KG' : '32-BIT / 96K'
  );

  useEffect(() => {
    if (!inView) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const duration = 760;
    const start = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      // Fast Swiss exponential ease-out
      const ease = 1 - Math.pow(1 - t, 3);

      if (kind === 'wrms') {
        setText(`${(0.03 * ease).toFixed(2)}% WRMS`);
      } else if (kind === 'mass') {
        setText(`${(4.2 * ease).toFixed(2)} KG`);
      } else {
        const bits = Math.round(32 * ease);
        const khz = Math.round(96 * ease);
        setText(`${String(bits).padStart(2, '0')}-BIT / ${String(khz).padStart(2, '0')}K`);
      }

      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        setText(kind === 'wrms' ? '0.03% WRMS' : kind === 'mass' ? '4.20 KG' : '32-BIT / 96K');
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [inView, kind]);

  return (
    <p
      ref={ref}
      className="font-metric text-metric-lg-mobile lg:text-metric-lg tabular-nums text-light-on-surface-card dark:text-dark-on-surface-card"
    >
      {text}
    </p>
  );
}

const cardVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: (i: number) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.42,
      delay: i * 0.1,
      ease: [0.16, 1, 0.3, 1] as const,
    },
  }),
};

export function SpecsBento() {
  const [hoverSignals, setHoverSignals] = useState([0, 0, 0]);

  const pulseCard = (idx: number) => {
    setHoverSignals((prev) => prev.map((v, i) => (i === idx ? v + 1 : v)));
  };

  return (
    <section id="specs" className="section-contain scroll-mt-[64px] border-b border-light-border dark:border-dark-border">
      <div className="px-gutter-md sm:px-gutter-xl py-gutter-lg border-b border-light-border dark:border-dark-border flex flex-wrap items-center justify-between gap-gutter-sm bg-light-surface dark:bg-dark-surface">
        <h2 className="font-headline text-headline-md uppercase text-light-on-surface dark:text-dark-on-surface">
          ENGINEERING TELEMETRY
        </h2>
        <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted">
          <ScrambleText text="SPEC SHEET // 03 MODULES" trigger="hover-view" durationMs={320} />
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 items-stretch divide-y lg:divide-y-0 lg:divide-x divide-light-border dark:divide-dark-border">
        {/* Card 01: DIRECT DRIVE */}
        <motion.article
          custom={0}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={cardVariants}
          onMouseEnter={() => pulseCard(0)}
          className="group relative bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg h-full transition-colors duration-camera-orbit hover:bg-light-surface dark:hover:bg-dark-surface-muted/40"
        >
          {/* Top Safety Orange Progress Accent Sweep */}
          <span
            className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-primary scale-x-0 origin-left transition-transform duration-300 ease-camera-orbit group-hover:scale-x-100 z-20"
            aria-hidden="true"
          />

          <span
            className="crosshair-corner hidden lg:block -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted group-hover:rotate-90 group-hover:text-primary"
            aria-hidden="true"
          />
          <span
            className="crosshair-corner hidden lg:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted group-hover:rotate-90 group-hover:text-primary"
            aria-hidden="true"
          />

          <header className="flex items-center justify-between gap-gutter-sm border-b border-light-border dark:border-dark-border pb-gutter-sm">
            <h3 className="font-label text-label-md uppercase text-metadata dark:text-dark-on-surface-muted group-hover:text-light-on-surface dark:group-hover:text-dark-on-surface transition-colors duration-switch-snap">
              <ScrambleText
                text="01 // DIRECT DRIVE"
                trigger="view"
                externalSignal={hoverSignals[0]}
                durationMs={280}
              />
            </h3>
            <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase text-light-on-surface-card dark:text-dark-on-surface-card shrink-0">
              <span className="w-1.5 h-1.5 bg-primary inline-block" aria-hidden="true" />
              QUARTZ LOCK
            </span>
          </header>

          {/* Animated Wireframe Vector Diagram: Rotating Concentric Platter & Stator */}
          <div className="py-gutter-sm flex items-center justify-center border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface transition-colors duration-camera-orbit group-hover:border-primary/50">
            <svg
              viewBox="0 0 240 110"
              className="w-full h-24 text-light-on-surface dark:text-dark-on-surface"
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              aria-hidden="true"
            >
              <circle cx="120" cy="55" r="44" strokeDasharray="3 3" className="svg-orbit-cw" />
              <circle cx="120" cy="55" r="32" strokeDasharray="16 6" className="svg-orbit-ccw" />
              <circle cx="120" cy="55" r="14" stroke="#FF4D1A" strokeWidth={1.5} />
              <circle cx="120" cy="55" r="3" fill="#FF4D1A" stroke="none" />
              <line x1="60" y1="55" x2="180" y2="55" strokeOpacity={0.35} />
              <line x1="120" y1="5" x2="120" y2="105" strokeOpacity={0.35} />
            </svg>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <AnimatedMetric kind="wrms" />
            <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Coreless brushless stator with optical phase feedback eliminates cogging and maintains
              4.5 kg·cm starting torque.
            </p>
          </div>
        </motion.article>

        {/* Card 02: ANODIZED 6061 ALU */}
        <motion.article
          custom={1}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={cardVariants}
          onMouseEnter={() => pulseCard(1)}
          className="group relative bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg h-full transition-colors duration-camera-orbit hover:bg-light-surface dark:hover:bg-dark-surface-muted/40"
        >
          <span
            className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-primary scale-x-0 origin-left transition-transform duration-300 ease-camera-orbit group-hover:scale-x-100 z-20"
            aria-hidden="true"
          />

          <span
            className="crosshair-corner hidden lg:block -right-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted group-hover:rotate-90 group-hover:text-primary"
            aria-hidden="true"
          />
          <span
            className="crosshair-corner hidden lg:block -right-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted group-hover:rotate-90 group-hover:text-primary"
            aria-hidden="true"
          />

          <header className="flex items-center justify-between gap-gutter-sm border-b border-light-border dark:border-dark-border pb-gutter-sm">
            <h3 className="font-label text-label-md uppercase text-metadata dark:text-dark-on-surface-muted group-hover:text-light-on-surface dark:group-hover:text-dark-on-surface transition-colors duration-switch-snap">
              <ScrambleText
                text="02 // ANODIZED 6061 ALU"
                trigger="view"
                externalSignal={hoverSignals[1]}
                durationMs={280}
              />
            </h3>
            <span className="font-label text-label-sm uppercase text-metadata dark:text-dark-on-surface-muted shrink-0">
              CNC BILLET
            </span>
          </header>

          {/* Animated Wireframe Vector Diagram: Isometric Chassis Billet Highlight */}
          <div className="py-gutter-sm flex items-center justify-center border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface transition-colors duration-camera-orbit group-hover:border-primary/50">
            <svg
              viewBox="0 0 240 110"
              className="w-full h-24 text-light-on-surface dark:text-dark-on-surface"
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              aria-hidden="true"
            >
              <polygon
                points="45,40 120,18 195,40 120,62"
                className="transition-transform duration-300 ease-camera-orbit group-hover:-translate-y-[2px]"
              />
              <polygon points="45,62 120,84 195,62" strokeOpacity={0.45} />
              <line x1="45" y1="40" x2="45" y2="62" />
              <line x1="120" y1="62" x2="120" y2="84" />
              <line x1="195" y1="40" x2="195" y2="62" />
              <rect
                x="148"
                y="34"
                width="16"
                height="8"
                stroke="#FF4D1A"
                strokeWidth={1.5}
                className="svg-billet-pulse"
              />
            </svg>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <AnimatedMetric kind="mass" />
            <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Milled from solid aerospace-grade aluminum billet with Sorbothane isolation feet for
              sub-20Hz resonance damping.
            </p>
          </div>
        </motion.article>

        {/* Card 03: WEB AUDIO DSP */}
        <motion.article
          custom={2}
          initial="hidden"
          whileInView="visible"
          viewport={{ once: true, amount: 0.2 }}
          variants={cardVariants}
          onMouseEnter={() => pulseCard(2)}
          className="group relative bg-light-surface-card dark:bg-dark-surface-card text-light-on-surface-card dark:text-dark-on-surface-card p-gutter-lg sm:p-gutter-xl flex flex-col justify-between gap-gutter-lg h-full transition-colors duration-camera-orbit hover:bg-light-surface dark:hover:bg-dark-surface-muted/40"
        >
          <span
            className="pointer-events-none absolute top-0 left-0 right-0 h-[2px] bg-primary scale-x-0 origin-left transition-transform duration-300 ease-camera-orbit group-hover:scale-x-100 z-20"
            aria-hidden="true"
          />

          <span
            className="crosshair-corner hidden lg:block -left-[6px] -top-[6px] text-metadata dark:text-dark-on-surface-muted group-hover:rotate-90 group-hover:text-primary"
            aria-hidden="true"
          />
          <span
            className="crosshair-corner hidden lg:block -left-[6px] -bottom-[6px] text-metadata dark:text-dark-on-surface-muted group-hover:rotate-90 group-hover:text-primary"
            aria-hidden="true"
          />

          <header className="flex items-center justify-between gap-gutter-sm border-b border-light-border dark:border-dark-border pb-gutter-sm">
            <h3 className="font-label text-label-md uppercase text-metadata dark:text-dark-on-surface-muted group-hover:text-light-on-surface dark:group-hover:text-dark-on-surface transition-colors duration-switch-snap">
              <ScrambleText
                text="03 // WEB AUDIO DSP"
                trigger="view"
                externalSignal={hoverSignals[2]}
                durationMs={280}
              />
            </h3>
            <span className="inline-flex items-center gap-gutter-xs font-label text-label-sm uppercase text-light-on-surface-card dark:text-dark-on-surface-card shrink-0">
              <span className="w-1.5 h-1.5 bg-primary inline-block" aria-hidden="true" />
              RIAA ENGINE
            </span>
          </header>

          {/* Animated Wireframe Vector Diagram: Oscillating RIAA Signal Waveform */}
          <div className="py-gutter-sm flex items-center justify-center border border-light-border dark:border-dark-border bg-light-surface dark:bg-dark-surface transition-colors duration-camera-orbit group-hover:border-primary/50">
            <svg
              viewBox="0 0 240 110"
              className="w-full h-24 text-light-on-surface dark:text-dark-on-surface"
              fill="none"
              stroke="currentColor"
              strokeWidth={1}
              aria-hidden="true"
            >
              <line
                x1="20"
                y1="55"
                x2="220"
                y2="55"
                strokeOpacity={0.35}
                strokeDasharray="2 2"
              />
              <polyline
                points="20,55 44,55 56,28 68,82 80,40 92,70 104,18 116,92 128,32 140,78 152,46 164,64 176,55 220,55"
                stroke="#FF4D1A"
                strokeWidth={1.5}
                className="svg-wave-oscillate"
              />
              <rect
                x="96"
                y="14"
                width="48"
                height="82"
                strokeOpacity={0.35}
                className="transition-opacity duration-200 group-hover:stroke-primary"
              />
            </svg>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <AnimatedMetric kind="dsp" />
            <p className="font-body text-body-md text-light-on-surface-muted dark:text-dark-on-surface-muted">
              Real-time browser synthesis with modeled RIAA pre-amp curve, pitch-linked RPM scaling,
              and analog surface crackle.
            </p>
          </div>
        </motion.article>
      </div>
    </section>
  );
}
